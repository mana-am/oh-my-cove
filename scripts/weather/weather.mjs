// Weather / 天气: a widget with the weather now and the next days, from Apple Weather.
// Run it once (▶) where you want the weather for, then add the "Cove Script" widget and choose "weather".
// Cove draws it again about every hour (iOS decides when). Run it again after moving to another city.
//
// Your place is asked for once and kept in settings.json on this device, because a widget cannot ask in the background.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, pim } from 'cove';

const HERE = fileURLToPath(import.meta.url);
const SETTINGS_FILE = new URL('./settings.json', import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

let place;
try { place = JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')); } catch {}

if (context.source !== 'widget') {
  if (!await pim.location.requestPermission()) {
    console.log(say('没有定位权限，不知道要查哪里的天气。可以在 设置 › Cove › 位置 里打开。', 'Without your location there is no place to look up. Allow it in Settings › Cove › Location.'));
    process.exit(1);
  }
  const here = await pim.location.getCurrent({ accuracy: 'kilometer' });
  // Two decimals are about a kilometer: enough for the weather.
  const latitude = Math.round(here.latitude * 100) / 100, longitude = Math.round(here.longitude * 100) / 100;
  const address = await pim.location.reverseGeocode({ latitude, longitude }).catch(() => null);
  place = { latitude, longitude, name: address?.district || address?.city || address?.name || '' };
  writeFileSync(SETTINGS_FILE, JSON.stringify(place, null, 2) + '\n');
}
if (!place) process.exit(1);

const at = { latitude: place.latitude, longitude: place.longitude };
const [now, { days }] = await Promise.all([pim.weather.getCurrent(at), pim.weather.getDaily({ ...at, days: 6 })]);

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const fahrenheit = /[_-](US|LR|MM|BS|BZ|KY|PW)\b/i.test(locale);
const degrees = (celsius) => `${Math.round(fahrenheit ? celsius * 1.8 + 32 : celsius)}°`;
const filled = (name) => /^(wind|snowflake|tornado|hurricane|thermometer)/.test(name) || name.endsWith('.fill') ? name : `${name}.fill`;
const color = now.isDaylight === false ? 'linear:top-bottom:#0F1B3D,#33457A' : /rain|drizzle|storm|snow|sleet|hail/i.test(now.condition) ? 'linear:top-bottom:#4A5F7C,#8296AE' : /cloud|fog|haze|smoke/i.test(now.condition) ? 'linear:top-bottom:#5D86B5,#9BB8D3' : 'linear:top-bottom:#2E7FE0,#7CC0F5';

const today = days[0];
const white = (value, size, props) => text(value, { size, color: 'white', lineLimit: 1, minimumScaleFactor: 0.7, ...props });
const icon = (name, size) => symbol(filled(name), size, 'white', { symbolRenderingMode: 'multicolor' });
// Apple asks that its name stands beside its data.
const source = white('\uF8FF Weather', 9, { opacity: 0.6 });
const range = say('最高 {0} 最低 {1}', 'H {0} L {1}', degrees(today.highTemperature), degrees(today.lowTemperature));
const rain = today.precipitationChance >= 0.2 && say('降水 {0}%', 'Rain {0}%', Math.round(today.precipitationChance * 100));

const main = stack('vstack', { alignment: 'leading', spacing: 1, ...fill }, [
  stack('hstack', { spacing: 4 }, [white(place.name || say('天气', 'Weather'), 14, { weight: 'semibold' }), spacer, icon(now.symbolName, 18)]),
  white(degrees(now.temperature), 46, { weight: 'light', design: 'rounded' }),
  spacer,
  white(now.description || now.condition, 13, { weight: 'medium' }),
  white(range, 12, { opacity: 0.85 }),
  source,
]);
const weekday = (date, i) => i === 0 ? say('今天', 'Today') : new Date(date).toLocaleDateString(tag, { weekday: 'short' });
const low = Math.min(...days.map((d) => d.lowTemperature)), high = Math.max(...days.map((d) => d.highTemperature));
const row = (BAR) => (day, i) => stack('hstack', { spacing: BAR > 100 ? 12 : 6 }, [
  white(weekday(day.date, i), 12, { weight: 'medium', width: 34, frameAlignment: 'leading' }),
  stack('hstack', { width: 20 }, [icon(day.symbolName, 12)]),
  white(degrees(day.lowTemperature), 12, { opacity: 0.7, width: 26, frameAlignment: 'trailing' }),
  // Where this day lies between the coldest and the warmest of the week.
  stack('zstack', { alignment: 'leading', width: BAR, height: 4 }, [
    { type: 'shape', kind: 'capsule', fill: '#00000026', width: BAR, height: 4 },
    { type: 'shape', kind: 'capsule', fill: '#FFD76A', height: 4, width: Math.max(4, (day.highTemperature - day.lowTemperature) / (high - low || 1) * BAR), offsetX: (day.lowTemperature - low) / (high - low || 1) * BAR },
  ]),
  white(degrees(day.highTemperature), 12, { weight: 'medium', width: 26, frameAlignment: 'trailing' }),
]);

await extension.widget.set({
  id: 'weather',
  spec: {
    containerBackground: color,
    small: main,
    medium: stack('hstack', { spacing: 14, ...fill }, [main, stack('vstack', { spacing: 6.5 }, days.slice(0, 6).map(row(54)))]),
    large: stack('vstack', { spacing: 14, ...fill }, [main, { type: 'divider' }, stack('vstack', { spacing: 13 }, days.slice(0, 6).map(row(150)))]),
    accessoryInline: text(`${degrees(now.temperature)} ${now.description || now.condition}`),
    accessoryCircular: { type: 'gauge', value: now.temperature, min: Math.min(today.lowTemperature, now.temperature), max: Math.max(today.highTemperature, now.temperature + 0.1), currentValueLabel: degrees(now.temperature), minLabel: degrees(today.lowTemperature), maxLabel: degrees(today.highTemperature), gaugeStyle: 'circular' },
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [
      stack('hstack', { spacing: 5 }, [symbol(filled(now.symbolName), 15), text(degrees(now.temperature), { size: 20, weight: 'bold', design: 'rounded' })]), text(range, { size: 12 }), text(rain || now.description || now.condition, { size: 12, lineLimit: 1 }),
    ]),
  },
  refresh: { script: HERE, minutes: 60 },
});

if (context.source !== 'widget') {
  console.log(`${place.name}  ${degrees(now.temperature)}  ${now.description || now.condition}  ${range}`);
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “weather”。', 'then touch and hold the widget › Edit Widget and choose "weather".'));
}
