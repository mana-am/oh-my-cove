// Morning Brief / 早安播报: reads you the weather and today's plans aloud.
// Run it (▶) while you get dressed. It asks for your location (for the weather), calendars and reminders; say no to
// any of them and it leaves that part out. Only Apple Weather gets your place, to about a kilometer.
import { readFileSync } from 'node:fs';
import { device, media, pim } from 'cove';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

const now = new Date();
const time = (value) => new Date(value).toLocaleTimeString(tag, { hour: 'numeric', minute: '2-digit' });
const day = now.toLocaleDateString(tag, { month: 'long', day: 'numeric', weekday: 'long' });
const hour = now.getHours();
const hello = hour < 11 ? say('早上好', 'Good morning') : hour < 18 ? say('你好', 'Hello') : say('晚上好', 'Good evening');
const lines = [say('{0}，今天是{1}。', '{0}. It is {1}.', hello, day)];

/** One part of the brief; without permission or network it is left out and the rest goes on. */
async function part(name, work) {
  try { lines.push(...(await work()).filter(Boolean)); } catch (error) { console.log(say('{0}这次没有读到。', '{0} could not be read this time.', name), String(error.message ?? error)); }
}

await part(say('天气', 'The weather'), async () => {
  if (!await pim.location.requestPermission()) return [];
  const here = await pim.location.getCurrent({ accuracy: 'kilometer' });
  const at = { latitude: Math.round(here.latitude * 100) / 100, longitude: Math.round(here.longitude * 100) / 100 };
  const [current, { days: [today] }] = await Promise.all([pim.weather.getCurrent(at), pim.weather.getDaily({ ...at, days: 1 })]);
  const fahrenheit = /[_-]US\b/i.test(locale), degrees = (c) => Math.round(fahrenheit ? c * 1.8 + 32 : c);
  return [
    say('现在{1}，{0} 度，今天最高 {2} 度，最低 {3} 度。', 'It is {0} degrees and {1}, with a high of {2} and a low of {3}.', degrees(current.temperature), code === 'en' ? current.description.toLowerCase() : current.description, degrees(today.highTemperature), degrees(today.lowTemperature)),
    today.precipitationChance >= 0.4 && say('下雨的可能性有百分之 {0}，记得带伞。', 'There is a {0} percent chance of rain, so take an umbrella.', Math.round(today.precipitationChance * 100)),
    today.highTemperature - today.lowTemperature >= 12 && say('早晚温差大，多带件衣服。', 'It cools down a lot later, so take a jacket.'),
  ];
});

const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
await part(say('日历', 'Your calendar'), async () => {
  if (!await pim.calendar.requestAccess()) return [];
  const events = (await pim.calendar.getEvents({ startDate: now.toISOString(), endDate: end.toISOString(), limit: 20 })).filter((event) => event.allDay || new Date(event.startDate) >= now);
  if (!events.length) return [say('今天后面没有日程。', 'There is nothing else on your calendar today.')];
  return [events.length === 1 ? say('今天还有 1 个日程。', 'You have 1 event today.') : say('今天还有 {0} 个日程。', 'You have {0} events today.', events.length), ...events.slice(0, 6).map((event) => event.allDay ? say('全天，{0}。', 'All day: {0}.', event.title) : say('{0}，{1}。', 'At {0}: {1}.', time(event.startDate), event.title))];
});
await part(say('提醒事项', 'Your reminders'), async () => {
  if (!await pim.reminders.requestAccess()) return [];
  const due = await pim.reminders.getReminders({ completed: false, dueBefore: end.toISOString(), limit: 10 });
  return due.length ? [say('别忘了：{0}。', 'Do not forget: {0}.', due.slice(0, 5).map((item) => item.title).join(chinese ? '，' : ', '))] : [];
});
lines.push(say('祝你今天顺利。', 'Have a good day.'));

console.log(lines.join('\n'));
// Apple asks that its name stands beside its weather.
console.log(say('天气数据来自 Apple Weather。', 'Weather from Apple Weather.'));
await media.tts.speak({ text: lines.join('\n'), language: tag });
await device.haptics.impact({ style: 'light' });
