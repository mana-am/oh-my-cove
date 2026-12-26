// Expenses / 随手记账: note what you spend in a few seconds, and see today and this month on the Home Screen.
// Run it (▶) to add an expense. Add the "Cove Script" widget and choose "expenses" to see the totals; tap it to add.
// Asks for no permission and uses no internet. Everything is in expenses.csv beside this file: open it in Numbers or Excel.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, ui } from 'cove';

const HERE = fileURLToPath(import.meta.url);
const FILE = new URL('./expenses.csv', import.meta.url);

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

const CATEGORIES = [['fork.knife', '吃饭', 'Food'], ['cart.fill', '购物', 'Shopping'], ['tram.fill', '交通', 'Transport'], ['house.fill', '住房', 'Home'], ['gamecontroller.fill', '娱乐', 'Fun'], ['cross.case.fill', '医疗', 'Health'], ['ellipsis.circle.fill', '其他', 'Other']];
const pad = (n) => String(n).padStart(2, '0');
const now = new Date(), day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
if (!existsSync(FILE)) writeFileSync(FILE, '\uFEFFdate,amount,category,note\n'); // The mark at the start lets Excel read Chinese.

if (context.source !== 'widget') {
  const answer = await ui.prompt({ title: say('花了多少？', 'How much?'), fields: [{ placeholder: say('金额', 'Amount'), keyboard: 'decimal' }, { placeholder: say('备注（可以不填）', 'Note (optional)') }] });
  const amount = Math.round(Number((answer?.[0] ?? '').replace(',', '.')) * 100) / 100;
  if (answer && amount > 0) {
    const picked = await ui.pickFromList({ title: say('花在哪？', 'What for?'), items: CATEGORIES.map(([image, zh, en]) => ({ title: say(zh, en), image })) });
    if (picked !== null) {
      // Quotes around the note, and no formula signs at its start, so that a spreadsheet shows it as text.
      const note = answer[1].trim().replace(/^[=+@-]+/, '').replaceAll('"', '""').replace(/\s+/g, ' ');
      appendFileSync(FILE, `${day},${amount.toFixed(2)},${CATEGORIES[picked][2]},"${note}"\n`);
      await ui.toast({ text: say(`记好了：${amount.toFixed(2)}`, `Noted: ${amount.toFixed(2)}`), style: 'success' });
    }
  } else if (answer) {
    await ui.toast({ text: say('金额要写成数字', 'The amount must be a number'), style: 'warning' });
  }
}

const entries = readFileSync(FILE, 'utf8').split('\n').slice(1).flatMap((line) => {
  const [, date, amount, category] = /^(\d{4}-\d\d-\d\d),([\d.]+),(\w+)/.exec(line) ?? [];
  return date ? [{ date, amount: Number(amount), category }] : [];
});
const sum = (list) => list.reduce((total, entry) => total + entry.amount, 0);
const month = entries.filter((entry) => entry.date.startsWith(day.slice(0, 7))), today = month.filter((entry) => entry.date === day);
const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: n < 1000 && n % 1 ? 2 : 0, maximumFractionDigits: n < 1000 ? 2 : 0 });
const groups = CATEGORIES.map(([icon, zh, en]) => ({ icon, name: say(zh, en), total: sum(month.filter((entry) => entry.category === en)) })).filter((group) => group.total).sort((a, b) => b.total - a.total);

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const BLUE = '#2F6FDE|#7DB0FF';
// Tapping the widget runs this script; the link names it from Cove's folder.
const add = `cove://run?script=${encodeURIComponent(HERE.replace(/^.*\/Documents\//, ''))}`;
const main = stack('vstack', { alignment: 'leading', spacing: 1, ...fill }, [
  stack('hstack', { spacing: 5 }, [text(say('今天花了', 'Today'), { size: 13, weight: 'semibold' }), spacer, symbol('plus.circle.fill', 20, BLUE)]),
  text(money(sum(today)), { size: 34, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.5, privacySensitive: true }), spacer,
  text(say('这个月', 'This month'), { size: 11, color: 'secondary' }), text(money(sum(month)), { size: 17, weight: 'semibold', design: 'rounded', color: BLUE, lineLimit: 1, privacySensitive: true }),
]);
const rows = (most, width) => stack('vstack', { spacing: 8, maxWidth: 'infinity' }, groups.length ? groups.slice(0, most).map((group) => stack('hstack', { spacing: 7 }, [
  symbol(group.icon, 11, BLUE, { width: 16 }), text(group.name, { size: 12, lineLimit: 1, width: 52, frameAlignment: 'leading', minimumScaleFactor: 0.7 }),
  stack('zstack', { alignment: 'leading', width, height: 6 }, [{ type: 'shape', kind: 'capsule', fill: '#2F6FDE22|#7DB0FF2E', width, height: 6 }, { type: 'shape', kind: 'capsule', fill: BLUE, width: Math.max(6, group.total / groups[0].total * width), height: 6 }]),
  spacer, text(money(group.total), { size: 11, color: 'secondary', lineLimit: 1, fixedSize: true, privacySensitive: true }),
])) : [text(say('这个月还没有记录', 'Nothing this month yet'), { size: 12, color: 'secondary' })]);

await extension.widget.set({
  id: 'expenses',
  spec: {
    containerBackground: '#FFFFFF|#1C1C1E', url: add,
    small: main, medium: stack('hstack', { spacing: 18, ...fill }, [main, rows(5, 34)]), large: stack('vstack', { spacing: 16, ...fill }, [main, { type: 'divider' }, rows(7, 170)]),
    accessoryInline: text(say(`今天 ${money(sum(today))}`, `Today ${money(sum(today))}`)),
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(say(`今天 ${money(sum(today))}`, `Today ${money(sum(today))}`), { size: 17, weight: 'bold', privacySensitive: true }), text(say(`这个月 ${money(sum(month))}`, `This month ${money(sum(month))}`), { size: 13, privacySensitive: true })]),
  },
  refresh: { script: HERE, minutes: 180 },
});
if (context.source !== 'widget') console.log(say(`今天 ${money(sum(today))}，这个月 ${money(sum(month))}`, `Today ${money(sum(today))}, this month ${money(sum(month))}`));
