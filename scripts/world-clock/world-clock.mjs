// World Clock / 世界时间: a widget with the time in up to four cities, and whether it is day or night there.
// Run it once (▶) and choose the cities, then add the "Cove Script" widget and choose "world-clock".
// Asks for no permission and uses no internet.
import { readFileSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const SETTINGS_FILE = new URL('./settings.json', import.meta.url);
const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

// Add a city: its name in Chinese and English, and its time zone.
const CITIES = [
  ['北京', 'Beijing', 'Asia/Shanghai'], ['香港', 'Hong Kong', 'Asia/Hong_Kong'], ['东京', 'Tokyo', 'Asia/Tokyo'], ['首尔', 'Seoul', 'Asia/Seoul'], ['新加坡', 'Singapore', 'Asia/Singapore'],
  ['曼谷', 'Bangkok', 'Asia/Bangkok'], ['孟买', 'Mumbai', 'Asia/Kolkata'], ['迪拜', 'Dubai', 'Asia/Dubai'], ['莫斯科', 'Moscow', 'Europe/Moscow'], ['伊斯坦布尔', 'Istanbul', 'Europe/Istanbul'],
  ['巴黎', 'Paris', 'Europe/Paris'], ['柏林', 'Berlin', 'Europe/Berlin'], ['伦敦', 'London', 'Europe/London'], ['开罗', 'Cairo', 'Africa/Cairo'], ['圣保罗', 'São Paulo', 'America/Sao_Paulo'],
  ['纽约', 'New York', 'America/New_York'], ['多伦多', 'Toronto', 'America/Toronto'], ['芝加哥', 'Chicago', 'America/Chicago'], ['丹佛', 'Denver', 'America/Denver'], ['旧金山', 'San Francisco', 'America/Los_Angeles'],
  ['温哥华', 'Vancouver', 'America/Vancouver'], ['夏威夷', 'Honolulu', 'Pacific/Honolulu'], ['悉尼', 'Sydney', 'Australia/Sydney'], ['奥克兰', 'Auckland', 'Pacific/Auckland'],
];
let zones = ['America/Los_Angeles', 'America/New_York', 'Europe/London', 'Asia/Tokyo'];
try { zones = JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')).zones; } catch {}

const picked = await ui.pickFromList({
  title: say('选城市（最多四个）', 'Choose up to four cities'), multiple: true, searchable: true,
  items: CITIES.map(([zh, en]) => ({ title: say(zh, en), subtitle: say(en, '') })), selected: CITIES.flatMap(([, , zone], i) => zones.includes(zone) ? [i] : []),
});
if (picked === null || !picked.length) { console.log(say('没有改动。', 'Nothing changed.')); process.exit(0); }
const cities = picked.slice(0, 4).map((i) => CITIES[i]);
if (picked.length > 4) console.log(say('只放得下前四个。', 'Only the first four fit.'));
writeFileSync(SETTINGS_FILE, JSON.stringify({ zones: cities.map(([, , zone]) => zone) }, null, 2) + '\n');
await extension.widget.setModule({ id: 'world-clock', code: `const CITIES = ${JSON.stringify(cities.map(([zh, en, zone]) => ({ name: say(zh, en), zone })))};\nconst CHINESE = ${chinese};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “world-clock”。', 'then touch and hold the widget › Edit Widget and choose "world-clock".'));
