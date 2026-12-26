// Countdown / 倒数日: a widget that counts the days to (or since) the dates that matter to you.
// Run it once (▶) and add a date, then add the "Cove Script" widget and choose "countdown".
// Run it again to add or remove dates. Asks for no permission and uses no internet.
import { readFileSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const SETTINGS_FILE = new URL('./settings.json', import.meta.url);
const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

let days = [];
try { days = JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')).days ?? []; } catch {}

async function add() {
  const name = await ui.prompt({ title: say('什么日子？', 'What is the day?'), fields: [{ placeholder: say('比如：去海边', 'Trip to the sea') }] });
  if (!name?.trim()) return;
  const date = await ui.pickDate({ mode: 'date', title: name.trim() });
  if (!date) return;
  const yearly = await ui.alert({
    title: say('每年都算吗？', 'Every year?'),
    message: say('生日、纪念日选“每年”。', 'Choose Every Year for birthdays and anniversaries.'),
    actions: [say('只这一次', 'Just Once'), say('每年', 'Every Year')],
  });
  if (yearly === null) return;
  days.push({ name: name.trim().slice(0, 40), date, yearly: yearly === 1 });
}

if (!days.length) {
  await add();
} else {
  const choice = await ui.pickFromList({
    title: say('倒数日', 'Countdown'),
    items: [{ title: say('添加一个日子', 'Add a Day'), image: 'plus' }, ...days.map((day) => ({ title: day.name, subtitle: say('{0} · 点一下删除', '{0} · tap to remove', day.date), image: 'trash' }))],
  });
  if (choice === 0) await add();
  else if (choice !== null) days.splice(choice - 1, 1);
}

writeFileSync(SETTINGS_FILE, JSON.stringify({ days }, null, 2) + '\n');
await extension.widget.setModule({ id: 'countdown', code: `const DAYS = ${JSON.stringify(days)};\nconst LANGUAGE = ${JSON.stringify({ tag, chinese, texts })};\n${widgetCode}` });
for (const day of days) console.log(`${day.date}  ${day.name}`);

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “countdown”。', 'then touch and hold the widget › Edit Widget and choose "countdown".'));
