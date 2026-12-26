// Lunar Calendar / 农历: a widget with today's date in the Chinese calendar, the next solar term and festival.
// Run it once (▶), then add the "Cove Script" widget and choose "lunar-calendar".
// Asks for no permission and uses no internet: everything is worked out on the device.
import { readFileSync } from 'node:fs';
import { device, extension } from 'cove';

const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

await extension.widget.setModule({ id: 'lunar-calendar', code: `const LANGUAGE = ${JSON.stringify({ tag, chinese, texts })};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “lunar-calendar”。', 'then touch and hold the widget › Edit Widget and choose "lunar-calendar".'));
