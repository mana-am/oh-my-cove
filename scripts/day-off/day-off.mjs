// Day Off? / 明天上班吗: a widget that says whether today or tomorrow is a workday.
// Run it once (▶), answer one or two questions, then add the "Cove Script" widget and choose "day-off".
// Run it again to change your answers. Asks for no permission; the holidays come from Apple's public calendar.
//
// Your own days: in settings.json, "days": { "2026-12-27": "work", "2026-12-28": "off" }, then run this again.
import { readFileSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const SETTINGS_FILE = new URL('./settings.json', import.meta.url);
const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

let saved = {};
try { saved = JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')); } catch {}

const { locale = '' } = await device.deviceInfo.getInfo();
const language = saved.language ?? (locale.toLowerCase().startsWith('zh') ? 'zh' : 'en');
const say = (zh, en) => language === 'zh' ? zh : en;
const settings = { pattern: 'double', holidays: true, days: {}, workingSaturday: undefined, ...saved, language };

const patterns = ['double', 'single', 'alternate'];
const pattern = await ui.pickFromList({
  title: say('你平时怎么休息？', 'When are you off?'),
  items: [
    { title: say('双休', 'Saturday and Sunday'), subtitle: say('周六、周日休息', '') },
    { title: say('单休', 'Sunday only'), subtitle: say('只有周日休息', '') },
    { title: say('大小周', 'Every other Saturday'), subtitle: say('隔一周的周六上班', '') },
  ],
  selected: [patterns.indexOf(settings.pattern)],
});
if (pattern === null) {
  console.log(say('没有改动。', 'Nothing changed.'));
  process.exit(0);
}
settings.pattern = patterns[pattern];

if (settings.pattern === 'alternate') {
  const saturday = new Date();
  saturday.setDate(saturday.getDate() + (6 - saturday.getDay()));
  const answer = await ui.alert({
    title: say('这周六上班吗？', 'Do you work this Saturday?'),
    actions: [say('上班', 'Yes'), say('休息', 'No')],
  });
  if (answer === null) process.exit(0);
  if (answer === 1) saturday.setDate(saturday.getDate() + 7);
  settings.workingSaturday = [saturday.getFullYear(), saturday.getMonth() + 1, saturday.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// The holidays go into the widget too, for when it is drawn offline.
let calendar = { days: {}, holidays: [] };
if (settings.holidays !== false) {
  try {
    const answer = await fetch('https://calendars.icloud.com/holidays/cn_zh.ics', { signal: AbortSignal.timeout(15000) });
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
    calendar = new Function(`${widgetCode}\nreturn parseCalendar;`)()(await answer.text());
  } catch (error) {
    console.log(say('现在读不到放假安排，小组件联网后会自己补上。', 'The holidays could not be read now; the widget gets them when it is online.'), String(error.message ?? error));
  }
}

writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2) + '\n');
await extension.widget.setModule({
  id: 'day-off',
  code: `const SETTINGS = ${JSON.stringify(settings)};\nconst CALENDAR = ${JSON.stringify(calendar)};\n${widgetCode}`,
});

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “day-off”。', 'then touch and hold the widget › Edit Widget and choose "day-off".'));
