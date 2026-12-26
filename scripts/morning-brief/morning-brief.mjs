// Morning Brief / 早安播报: reads you the weather and today's plans aloud.
// Run it (▶) while you get dressed. It asks for your location (for the weather), calendars and reminders; say no to
// any of them and it leaves that part out. Only Apple Weather gets your place, to about a kilometer.
import { device, media, pim } from 'cove';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

const now = new Date();
const time = (value) => new Date(value).toLocaleTimeString(chinese ? 'zh-CN' : 'en-US', { hour: 'numeric', minute: '2-digit' });
const day = now.toLocaleDateString(chinese ? 'zh-CN' : 'en-US', { month: 'long', day: 'numeric', weekday: 'long' });
const hour = now.getHours();
const hello = hour < 11 ? say('早上好', 'Good morning') : hour < 18 ? say('你好', 'Hello') : say('晚上好', 'Good evening');
const lines = [say(`${hello}，今天是${day}。`, `${hello}. It is ${day}.`)];

/** One part of the brief; without permission or network it is left out and the rest goes on. */
async function part(name, work) {
  try { lines.push(...(await work()).filter(Boolean)); } catch (error) { console.log(say(`${name}这次没有读到。`, `${name} could not be read this time.`), String(error.message ?? error)); }
}

await part(say('天气', 'The weather'), async () => {
  if (!await pim.location.requestPermission()) return [];
  const here = await pim.location.getCurrent({ accuracy: 'kilometer' });
  const at = { latitude: Math.round(here.latitude * 100) / 100, longitude: Math.round(here.longitude * 100) / 100 };
  const [current, { days: [today] }] = await Promise.all([pim.weather.getCurrent(at), pim.weather.getDaily({ ...at, days: 1 })]);
  const fahrenheit = /[_-]US\b/i.test(locale), degrees = (c) => Math.round(fahrenheit ? c * 1.8 + 32 : c);
  return [
    say(`现在${current.description}，${degrees(current.temperature)} 度，今天最高 ${degrees(today.highTemperature)} 度，最低 ${degrees(today.lowTemperature)} 度。`, `It is ${degrees(current.temperature)} degrees and ${current.description.toLowerCase()}, with a high of ${degrees(today.highTemperature)} and a low of ${degrees(today.lowTemperature)}.`),
    today.precipitationChance >= 0.4 && say(`下雨的可能性有百分之 ${Math.round(today.precipitationChance * 100)}，记得带伞。`, `There is a ${Math.round(today.precipitationChance * 100)} percent chance of rain, so take an umbrella.`),
    today.highTemperature - today.lowTemperature >= 12 && say('早晚温差大，多带件衣服。', 'It cools down a lot later, so take a jacket.'),
  ];
});

const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
await part(say('日历', 'Your calendar'), async () => {
  if (!await pim.calendar.requestAccess()) return [];
  const events = (await pim.calendar.getEvents({ startDate: now.toISOString(), endDate: end.toISOString(), limit: 20 })).filter((event) => event.allDay || new Date(event.startDate) >= now);
  if (!events.length) return [say('今天后面没有日程。', 'There is nothing else on your calendar today.')];
  return [say(`今天还有 ${events.length} 个日程。`, `You have ${events.length} ${events.length === 1 ? 'event' : 'events'} today.`), ...events.slice(0, 6).map((event) => event.allDay ? say(`全天，${event.title}。`, `All day: ${event.title}.`) : say(`${time(event.startDate)}，${event.title}。`, `At ${time(event.startDate)}: ${event.title}.`))];
});
await part(say('提醒事项', 'Your reminders'), async () => {
  if (!await pim.reminders.requestAccess()) return [];
  const due = await pim.reminders.getReminders({ completed: false, dueBefore: end.toISOString(), limit: 10 });
  return due.length ? [say(`别忘了：${due.slice(0, 5).map((item) => item.title).join('，')}。`, `Do not forget: ${due.slice(0, 5).map((item) => item.title).join(', ')}.`)] : [];
});
lines.push(say('祝你今天顺利。', 'Have a good day.'));

console.log(lines.join('\n'));
// Apple asks that its name stands beside its weather.
console.log(say('天气数据来自 Apple Weather。', 'Weather from Apple Weather.'));
await media.tts.speak({ text: lines.join('\n'), language: chinese ? 'zh-CN' : 'en-US' });
await device.haptics.impact({ style: 'light' });
