// Sunrise & Sunset / 日出日落: a widget with today's sunrise, sunset and golden hour where you are.
// Run it once (▶) where you are, then add the "Cove Script" widget and choose "sun-times".
// Your place is asked for once and kept on this device. The times are worked out here, without the internet.
import { readFileSync, writeFileSync } from 'node:fs';
import { device, extension, pim } from 'cove';

const SETTINGS_FILE = new URL('./settings.json', import.meta.url);
const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

if (!await pim.location.requestPermission()) {
  console.log(say('没有定位权限，算不出日出日落。可以在 设置 › Cove › 位置 里打开。', 'Without your location there is no sunrise to work out. Allow it in Settings › Cove › Location.'));
  process.exit(1);
}
const here = await pim.location.getCurrent({ accuracy: 'kilometer' });
const place = { latitude: Math.round(here.latitude * 100) / 100, longitude: Math.round(here.longitude * 100) / 100 };
writeFileSync(SETTINGS_FILE, JSON.stringify(place, null, 2) + '\n');
await extension.widget.setModule({ id: 'sun-times', code: `const PLACE = ${JSON.stringify(place)};\nconst LANGUAGE = ${JSON.stringify({ tag, chinese, texts })};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “sun-times”。', 'then touch and hold the widget › Edit Widget and choose "sun-times".'));
