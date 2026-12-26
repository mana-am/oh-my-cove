// Expenses / 随手记账: note what you spend in a few seconds, and see today and this month on the Home Screen.
// Run it (▶) to add an expense. Add the "Cove Script" widget and choose "expenses" to see the totals; tap it to add.
// Asks for no permission and uses no internet. Everything is in expenses.csv beside this file: open it in Numbers or Excel.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, ui } from 'cove';

const HERE = fileURLToPath(import.meta.url);
const FILE = new URL('./expenses.csv', import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

// Symbol, name in the table, name on the screen.
const CATEGORIES = [['fork.knife', 'Food', say('吃饭', 'Food')], ['cart.fill', 'Shopping', say('购物', 'Shopping')], ['tram.fill', 'Transport', say('交通', 'Transport')], ['house.fill', 'Home', say('住房', 'Home')], ['gamecontroller.fill', 'Fun', say('娱乐', 'Fun')], ['cross.case.fill', 'Health', say('医疗', 'Health')], ['ellipsis.circle.fill', 'Other', say('其他', 'Other')]];
const pad = (n) => String(n).padStart(2, '0');
const now = new Date(), day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
if (!existsSync(FILE)) writeFileSync(FILE, '\uFEFFdate,amount,category,note\n'); // The mark at the start lets Excel read Chinese.

if (context.source !== 'widget') {
  const answer = await ui.prompt({ title: say('花了多少？', 'How much?'), fields: [{ placeholder: say('金额', 'Amount'), keyboard: 'decimal' }, { placeholder: say('备注（可以不填）', 'Note (optional)') }] });
  const amount = Math.round(Number((answer?.[0] ?? '').replace(',', '.')) * 100) / 100;
  if (answer && amount > 0) {
    const picked = await ui.pickFromList({ title: say('花在哪？', 'What for?'), items: CATEGORIES.map(([image, , title]) => ({ title, image })) });
    if (picked !== null) {
      // Quotes around the note, and no formula signs at its start, so that a spreadsheet shows it as text.
      const note = answer[1].trim().replace(/^[=+@-]+/, '').replaceAll('"', '""').replace(/\s+/g, ' ');
      appendFileSync(FILE, `${day},${amount.toFixed(2)},${CATEGORIES[picked][1]},"${note}"\n`);
      await ui.toast({ text: say('记好了：{0}', 'Noted: {0}', amount.toFixed(2)), style: 'success' });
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
const money = (n) => n.toLocaleString(tag, { minimumFractionDigits: n < 1000 && n % 1 ? 2 : 0, maximumFractionDigits: n < 1000 ? 2 : 0 });
const groups = CATEGORIES.map(([icon, key, name]) => ({ icon, name, total: sum(month.filter((entry) => entry.category === key)) })).filter((group) => group.total).sort((a, b) => b.total - a.total);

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
    accessoryInline: text(say('今天 {0}', 'Today {0}', money(sum(today)))),
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(say('今天 {0}', 'Today {0}', money(sum(today))), { size: 17, weight: 'bold', privacySensitive: true }), text(say('这个月 {0}', 'This month {0}', money(sum(month))), { size: 13, privacySensitive: true })]),
  },
  refresh: { script: HERE, minutes: 180 },
});
if (context.source !== 'widget') console.log(say('今天 {0}，这个月 {1}', 'Today {0}, this month {1}', money(sum(today)), money(sum(month))));
