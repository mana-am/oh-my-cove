// Exchange Rate / 汇率: a widget with today's rate and the last 30 days, from the European Central Bank's daily rates.
// Run it once (▶) and choose two currencies, then add the "Cove Script" widget and choose "exchange-rate".
// Run it again to change them. Asks for no permission. It only sends the two currency codes.
import { readFileSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const SETTINGS_FILE = new URL('./settings.json', import.meta.url);
const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

const CODES = ['USD', 'CNY', 'EUR', 'JPY', 'HKD', 'GBP', 'KRW', 'SGD', 'THB', 'AUD', 'CAD', 'CHF', 'NZD', 'MYR', 'INR', 'IDR', 'PHP', 'TRY', 'BRL', 'MXN', 'SEK', 'NOK', 'DKK', 'PLN', 'ZAR'];
const names = new Intl.DisplayNames([chinese ? 'zh-Hans' : 'en'], { type: 'currency' });

let saved = {};
try { saved = JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')); } catch {}
const settings = { from: 'USD', to: chinese ? 'CNY' : 'EUR', ...saved };

for (const [key, title] of [['from', say('从哪种钱？', 'From which currency?')], ['to', say('换成哪种钱？', 'To which currency?')]]) {
  const codes = key === 'to' ? CODES.filter((code) => code !== settings.from) : CODES;
  const place = codes.indexOf(settings[key]);
  const picked = await ui.pickFromList({ title, items: codes.map((code) => ({ title: names.of(code) ?? code, subtitle: code })), selected: place < 0 ? [] : [place], searchable: true });
  if (picked === null) { console.log(say('没有改动。', 'Nothing changed.')); process.exit(0); }
  settings[key] = codes[picked];
}

writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2) + '\n');
await extension.widget.setModule({ id: 'exchange-rate', code: `const SETTINGS = ${JSON.stringify({ ...settings, chinese })};\n${widgetCode}` });
console.log(`${settings.from} → ${settings.to}`);

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “exchange-rate”。', 'then touch and hold the widget › Edit Widget and choose "exchange-rate".'));
