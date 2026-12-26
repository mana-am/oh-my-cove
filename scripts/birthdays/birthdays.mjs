// Birthdays / 生日提醒: a widget with the next birthdays from your contacts, and a message on the day.
// Run it once (▶) and allow your contacts, then add the "Cove Script" widget and choose "birthdays".
// Cove draws it again about every six hours (iOS decides when). Your contacts stay on your device.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, pim, ui } from 'cove';

const HERE = fileURLToPath(import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

const quiet = context.source === 'widget';
if (!quiet && !await pim.contacts.requestAccess()) {
  console.log(say('没有允许通讯录，看不到生日。可以在 设置 › Cove › 通讯录 里打开。', 'Without your contacts there are no birthdays to show. Allow them in Settings › Cove › Contacts.'));
  process.exit(1);
}

const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
const people = (await pim.contacts.getContacts()).flatMap((person) => {
  const [, year, month, day] = /^(?:(\d{4})|-)-(\d\d)-(\d\d)$/.exec(person.birthday ?? '') ?? [];
  if (!month) return [];
  let next = new Date(today.getFullYear(), month - 1, day, 12);
  if (next < today) next = new Date(today.getFullYear() + 1, month - 1, day, 12);
  // Some address books write 1604 when the year is not known.
  const age = year > 1604 ? next.getFullYear() - year : undefined;
  return [{ id: person.id, name: person.name || person.nickname, next, age, left: Math.round((next - today) / 86400000) }];
}).sort((a, b) => a.left - b.left);

if (!quiet && people.length) {
  const answer = await ui.alert({ title: say('生日当天提醒你吗？', 'A message on the day?'), message: say('最近的 10 个生日，当天早上 9 点。', 'For the next 10 birthdays, at 9 in the morning.'), actions: [say('提醒我', 'Yes, Please'), say('不用', 'No, Thanks')] });
  if (answer !== null) for (const { id } of await extension.notification.getPending()) if (id.startsWith('birthday-')) await extension.notification.remove({ id });
  if (answer === 0 && await extension.notification.requestPermission()) {
    for (const person of people.slice(0, 10)) {
      const at = new Date(person.next.getFullYear(), person.next.getMonth(), person.next.getDate(), 9);
      if (at > now) await extension.notification.send({ id: `birthday-${person.id}`, date: at.toISOString(), title: say('今天是{0}的生日', 'It is {0}’s birthday', person.name), body: say('记得说声生日快乐。', 'Say happy birthday.') });
    }
  }
}

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const PINK = '#D9467A|#FF8FB3';
const date = (d) => d.toLocaleDateString(tag, { month: 'short', day: 'numeric' });
const when = (left) => left === 0 ? say('今天', 'Today') : left === 1 ? say('明天', 'Tomorrow') : say('{0} 天后', 'in {0} days', left);
const first = people[0];
const ageText = (person) => person.age ? say('{0} 岁', 'turns {0}', person.age) : '';
const row = (person) => stack('hstack', { spacing: 8, maxWidth: 'infinity' }, [
  stack('zstack', { width: 26, height: 26 }, [{ type: 'shape', kind: 'circle', fill: '#D9467A22|#FF8FB333' }, text([...person.name][0] ?? '?', { size: 13, weight: 'semibold', color: PINK })]),
  stack('vstack', { alignment: 'leading', spacing: 0 }, [text(person.name, { size: 13, weight: 'medium', lineLimit: 1, privacySensitive: true }), text([date(person.next), ageText(person)].filter(Boolean).join(' · '), { size: 10, color: 'secondary', lineLimit: 1 })]),
  spacer, text(when(person.left), { size: 12, weight: 'semibold', color: person.left < 8 ? PINK : 'secondary', lineLimit: 1, fixedSize: true }),
]);
const empty = text(say('通讯录里还没有生日。在联系人里加上，再运行一次。', 'No birthdays in your contacts yet. Add some, then run this again.'), { size: 13, color: 'secondary', multilineTextAlignment: 'center', ...fill, frameAlignment: 'center' });
const small = first && stack('vstack', { alignment: 'leading', spacing: 2, ...fill }, [
  symbol('birthday.cake.fill', 24, PINK), spacer,
  text(first.name, { size: 18, weight: 'bold', lineLimit: 1, minimumScaleFactor: 0.7, privacySensitive: true }),
  text(when(first.left), { size: 14, weight: 'semibold', color: PINK }),
  text([date(first.next), ageText(first)].filter(Boolean).join(' · '), { size: 11, color: 'secondary', lineLimit: 1 }),
]);
const list = (most) => stack('vstack', { alignment: 'leading', spacing: 9, ...fill }, people.slice(0, most).map(row));

await extension.widget.set({
  id: 'birthdays',
  spec: {
    containerBackground: '#FFF5F8|#22181C',
    small: small ?? empty, medium: first ? list(4) : empty, large: first ? list(9) : empty,
    accessoryInline: text(first ? `${first.name} ${when(first.left)}` : say('没有生日', 'No birthdays')),
    accessoryCircular: stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [symbol('birthday.cake.fill', 14), text(first ? first.left : '–', { size: 16, weight: 'bold', design: 'rounded' })])]),
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 2, maxWidth: 'infinity', frameAlignment: 'leading' }, people.slice(0, 3).map((person) => text(`${person.name} · ${when(person.left)}`, { size: 13, lineLimit: 1, privacySensitive: true }))),
  },
  refresh: { script: HERE, minutes: 360 },
});
if (!quiet) {
  for (const person of people.slice(0, 10)) console.log(`${when(person.left)}  ${person.name}`);
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “birthdays”。', 'then touch and hold the widget › Edit Widget and choose "birthdays".'));
}
