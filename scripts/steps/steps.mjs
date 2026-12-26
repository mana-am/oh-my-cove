// Steps / 今天走了多少: a widget with today's steps, your goal and the last seven days, from the Health app.
// Run it once (▶), allow Steps and choose a goal, then add the "Cove Script" widget and choose "steps".
// Cove draws it again about every 30 minutes (iOS decides when). Nothing leaves your device.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, pim, ui } from 'cove';

const HERE = fileURLToPath(import.meta.url);
const SETTINGS_FILE = new URL('./settings.json', import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

let { goal = 8000 } = (() => { try { return JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')); } catch { return {}; } })();
const quiet = context.source === 'widget';
if (!quiet) {
  await pim.health.requestAccess({ read: ['steps'] });
  const goals = [5000, 6000, 8000, 10000, 12000, 15000];
  const picked = await ui.pickFromList({ title: say('每天走多少步？', 'How many steps a day?'), items: goals.map((n) => n.toLocaleString(tag)), selected: [Math.max(0, goals.indexOf(goal))] });
  if (picked !== null) goal = goals[picked];
  writeFileSync(SETTINGS_FILE, JSON.stringify({ goal }) + '\n');
}

const now = new Date();
const start = (n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
const days = await Promise.all([6, 5, 4, 3, 2, 1, 0].map(async (n) => {
  const answer = await pim.health.querySteps({ startDate: start(n).toISOString(), endDate: (n ? start(n - 1) : now).toISOString() });
  return { date: start(n), steps: Math.round(answer.value ?? 0) };
}));
// Health is locked while the iPhone is: all zeros then. Keep the last widget instead of showing nothing.
if (quiet && days.every((day) => !day.steps)) process.exit(0);
const today = days[6].steps;
const average = Math.round(days.reduce((sum, day) => sum + day.steps, 0) / 7);

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const GREEN = '#1FA35C|#4ADE80', PALE = '#1FA35C33|#4ADE8038';
const share = Math.min(1, today / goal);
const count = (n) => n.toLocaleString(tag);
const left = today >= goal ? say('今天达标了', 'Goal reached') : say('还差 {0} 步', '{0} to go', count(goal - today));
/** A bar that fills from the left. */
const bar = (width) => stack('zstack', { alignment: 'leading', width, height: 8 }, [
  { type: 'shape', kind: 'capsule', fill: PALE, width, height: 8 }, { type: 'shape', kind: 'capsule', fill: GREEN, width: Math.max(8, width * share), height: 8 }]);
const main = (width) => stack('vstack', { alignment: 'leading', spacing: 3, ...fill }, [
  stack('hstack', { spacing: 5 }, [symbol('figure.walk', 15, GREEN), text(say('步数', 'Steps'), { size: 13, weight: 'semibold' }), spacer]),
  spacer, text(count(today), { size: 34, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.6 }),
  text(left, { size: 12, color: 'secondary', lineLimit: 1 }), { ...bar(width), paddingTop: 5 },
]);
const top = Math.max(goal, ...days.map((day) => day.steps));
const chart = (height, width) => stack('hstack', { alignment: 'bottom', spacing: 7 }, days.map((day, i) => stack('vstack', { spacing: 4 }, [
  { type: 'shape', kind: 'roundedRect', cornerRadius: 4, fill: day.steps >= goal ? GREEN : i === 6 ? '#1FA35C99|#4ADE8099' : PALE, width, height: Math.max(4, day.steps / top * height) },
  text(day.date.toLocaleDateString(tag, { weekday: 'narrow' }), { size: 10, weight: i === 6 ? 'bold' : 'regular', color: 'secondary' }),
])));
const note = text(say('七天平均 {0}', '7-day average {0}', count(average)), { size: 11, color: 'secondary', lineLimit: 1 });

await extension.widget.set({
  id: 'steps',
  spec: {
    containerBackground: '#FFFFFF|#1C1C1E',
    small: main(138),
    medium: stack('hstack', { spacing: 18, ...fill }, [main(130), stack('vstack', { alignment: 'trailing', spacing: 6, maxHeight: 'infinity', frameAlignment: 'bottom' }, [note, spacer, chart(84, 17)])]),
    large: stack('vstack', { alignment: 'leading', spacing: 18, ...fill }, [main(332), note, chart(130, 38)]),
    accessoryInline: text(say('{0} 步', '{0} steps', count(today))),
    accessoryCircular: { type: 'gauge', value: Math.min(today, goal), min: 0, max: goal, label: say('步', 'Steps'), currentValueLabel: today >= 1000 ? `${(today / 1000).toFixed(1)}k` : String(today), gaugeStyle: 'circularCapacity' },
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 2, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(count(today), { size: 20, weight: 'bold', design: 'rounded' }), { type: 'progress', value: Math.min(today, goal), total: goal }, text(left, { size: 12 })]),
  },
  refresh: { script: HERE, minutes: 30 },
});
if (!quiet) {
  if (!today) console.log(say('还没读到步数。可以在 健康 › 共享 › App › Cove 里看看有没有允许。', 'No steps yet. Check that Cove may read them in Health › Sharing › Apps › Cove.'));
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “steps”。', 'then touch and hold the widget › Edit Widget and choose "steps".'));
}
