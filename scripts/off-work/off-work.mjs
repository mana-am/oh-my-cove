// Off Work / 几点下班: a widget that counts down to the end of your working day.
// Run it once (▶) and set your hours, then add the "Cove Script" widget and choose "off-work".
// If you give your monthly pay, it also shows what you have earned today. Everything stays on this device.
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

let settings = { start: '09:00', end: '18:00', pay: 0 };
try { settings = { ...settings, ...JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')) }; } catch {}

const answer = await ui.prompt({
  title: say('你几点上下班？', 'Your working hours'),
  message: say('月薪可以不填。填了就会显示今天赚了多少，只存在这台手机里。', 'Your monthly pay is optional. It stays on this device.'),
  fields: [{ placeholder: say('上班，比如 9:00', 'Start, such as 9:00'), text: settings.start }, { placeholder: say('下班，比如 18:00', 'End, such as 18:00'), text: settings.end }, { placeholder: say('月薪（可以不填）', 'Monthly pay (optional)'), text: settings.pay ? String(settings.pay) : '', keyboard: 'decimal' }],
});
if (!answer) process.exit(0);
const clock = (value) => { const [, h, m = '0'] = /^\s*(\d{1,2})(?:[:：.](\d{1,2}))?\s*$/.exec(value) ?? []; return h !== undefined && h < 24 && m < 60 ? `${h.padStart(2, '0')}:${m.padStart(2, '0')}` : undefined; };
const [start, end] = [clock(answer[0]), clock(answer[1])];
if (!start || !end || start >= end) {
  console.log(say('时间没看懂。请写成 9:00 这样，而且下班要比上班晚。', 'Those times did not work. Write them like 9:00, with the end after the start.'));
  process.exit(1);
}
settings = { start, end, pay: Math.max(0, Number(answer[2]) || 0) };
writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2) + '\n');
await extension.widget.setModule({ id: 'off-work', code: `const SETTINGS = ${JSON.stringify({ ...settings })};\nconst LANGUAGE = ${JSON.stringify({ tag, chinese, texts })};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “off-work”。', 'then touch and hold the widget › Edit Widget and choose "off-work".'));
