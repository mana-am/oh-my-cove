// World Clock / 世界时间: a widget with the time in up to four cities, and whether it is day or night there.
// Run it once (▶) and choose the cities, then add the "Cove Script" widget and choose "world-clock".
// Asks for no permission and uses no internet.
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

// Add a city: its name (say() takes it in Chinese and English) and its time zone.
const CITIES = [
  [say('北京', 'Beijing'), 'Asia/Shanghai'], [say('香港', 'Hong Kong'), 'Asia/Hong_Kong'], [say('东京', 'Tokyo'), 'Asia/Tokyo'], [say('首尔', 'Seoul'), 'Asia/Seoul'], [say('新加坡', 'Singapore'), 'Asia/Singapore'],
  [say('曼谷', 'Bangkok'), 'Asia/Bangkok'], [say('孟买', 'Mumbai'), 'Asia/Kolkata'], [say('迪拜', 'Dubai'), 'Asia/Dubai'], [say('莫斯科', 'Moscow'), 'Europe/Moscow'], [say('伊斯坦布尔', 'Istanbul'), 'Europe/Istanbul'],
  [say('巴黎', 'Paris'), 'Europe/Paris'], [say('柏林', 'Berlin'), 'Europe/Berlin'], [say('伦敦', 'London'), 'Europe/London'], [say('开罗', 'Cairo'), 'Africa/Cairo'], [say('圣保罗', 'São Paulo'), 'America/Sao_Paulo'],
  [say('纽约', 'New York'), 'America/New_York'], [say('多伦多', 'Toronto'), 'America/Toronto'], [say('芝加哥', 'Chicago'), 'America/Chicago'], [say('丹佛', 'Denver'), 'America/Denver'], [say('旧金山', 'San Francisco'), 'America/Los_Angeles'],
  [say('温哥华', 'Vancouver'), 'America/Vancouver'], [say('夏威夷', 'Honolulu'), 'Pacific/Honolulu'], [say('悉尼', 'Sydney'), 'Australia/Sydney'], [say('奥克兰', 'Auckland'), 'Pacific/Auckland'],
];
let zones = ['America/Los_Angeles', 'America/New_York', 'Europe/London', 'Asia/Tokyo'];
try { zones = JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')).zones; } catch {}

const picked = await ui.pickFromList({
  title: say('选城市（最多四个）', 'Choose up to four cities'), multiple: true, searchable: true,
  items: CITIES.map(([name]) => name), selected: CITIES.flatMap(([, zone], i) => zones.includes(zone) ? [i] : []),
});
if (picked === null || !picked.length) { console.log(say('没有改动。', 'Nothing changed.')); process.exit(0); }
const cities = picked.slice(0, 4).map((i) => CITIES[i]);
if (picked.length > 4) console.log(say('只放得下前四个。', 'Only the first four fit.'));
writeFileSync(SETTINGS_FILE, JSON.stringify({ zones: cities.map(([, zone]) => zone) }, null, 2) + '\n');
await extension.widget.setModule({ id: 'world-clock', code: `const CITIES = ${JSON.stringify(cities.map(([name, zone]) => ({ name, zone })))};\nconst LANGUAGE = ${JSON.stringify({ tag, chinese, texts })};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “world-clock”。', 'then touch and hold the widget › Edit Widget and choose "world-clock".'));
