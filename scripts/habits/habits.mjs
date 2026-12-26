// Habits / 每日打卡: a widget to tick off up to four habits a day, with the last seven days of each.
// Run it once (▶) and name your habits, then add the "Cove Script" widget and choose "habits".
// Tap a circle in the widget to tick a habit; tap again to take it back. Run this again to change the names.
// Asks for no permission and uses no internet: everything is in habits.json beside this file.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, ui } from 'cove';

const HERE = fileURLToPath(import.meta.url);
const STATE_FILE = new URL('./habits.json', import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

const keyOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => { const now = new Date(); return keyOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12)); };
const today = daysAgo(0);

let habits = []; // [{ name, days: ['2026-12-25', ...] }]
try { habits = JSON.parse(readFileSync(STATE_FILE, 'utf8')); } catch {}
const save = () => writeFileSync(STATE_FILE, JSON.stringify(habits, null, 2) + '\n');

// A circle in the widget runs this script with "tick" and the habit's place in the list.
const [action, place] = process.argv.slice(2);
if (action === 'tick' && habits[place]) {
  const habit = habits[place];
  habit.days = habit.days.includes(today) ? habit.days.filter((day) => day !== today) : [...habit.days, today].slice(-400);
  save();
} else if (context.source !== 'widget') {
  const examples = [say('喝够水', 'Drink water'), say('运动 20 分钟', 'Move for 20 minutes'), say('看几页书', 'Read a few pages'), say('早点睡', 'Sleep early')];
  const names = await ui.prompt({
    title: say('想坚持什么？', 'Which habits?'),
    message: say('最多四个，不用的留空。', 'Up to four. Leave the others empty.'),
    fields: examples.map((example, i) => ({ placeholder: example, text: habits[i]?.name ?? (habits.length ? '' : example) })),
  });
  if (names) {
    // A habit that keeps its name keeps its days.
    habits = names.map((name) => name.trim().slice(0, 30)).filter(Boolean).map((name) => habits.find((habit) => habit.name === name) ?? { name, days: [] });
    save();
  }
}

/** Days in a row up to today, or up to yesterday while today is still open. */
function streak(habit) {
  let n = habit.days.includes(today) ? 0 : 1, count = 0;
  while (habit.days.includes(daysAgo(n))) { n++; count++; }
  return count;
}

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const COLORS = ['#F0668A', '#F59E2E', '#35B37E', '#4C8DF6'];
const finished = habits.filter((habit) => habit.days.includes(today)).length;
const circle = (habit, i, size) => {
  const ticked = habit.days.includes(today);
  return { type: 'button', script: HERE, args: ['tick', String(i)], accessibilityLabel: `${habit.name}${ticked ? say('，已完成', ', done') : ''}`, children: [symbol(ticked ? 'checkmark.circle.fill' : 'circle', size, COLORS[i])] };
};
const week = (habit, i) => stack('hstack', { spacing: 4 }, Array.from({ length: 7 }, (_, d) => ({ type: 'shape', kind: 'circle', fill: habit.days.includes(daysAgo(6 - d)) ? COLORS[i] : '#8E8E9333', width: 9, height: 9 })));
const small = stack('vstack', { alignment: 'leading', spacing: 0, ...fill }, habits.flatMap((habit, i) => [
  i > 0 && spacer, stack('hstack', { spacing: 8 }, [circle(habit, i, 24), text(habit.name, { size: 13, weight: 'medium', lineLimit: 1, minimumScaleFactor: 0.7 }), spacer]),
]));
const wide = (gap) => stack('vstack', { alignment: 'leading', spacing: 0, ...fill }, habits.flatMap((habit, i) => [
  i > 0 && gap, stack('hstack', { spacing: 10 }, [
    circle(habit, i, 24), text(habit.name, { size: 14, weight: 'medium', lineLimit: 1, minimumScaleFactor: 0.8 }), spacer, week(habit, i),
    stack('hstack', { spacing: 2, width: 40, frameAlignment: 'trailing' }, [symbol('flame.fill', 10, streak(habit) ? COLORS[i] : 'secondary'), text(streak(habit), { size: 12, weight: 'semibold', design: 'rounded', color: 'secondary' })]),
  ]),
]));
const empty = text(say('运行 habits.mjs 写下你想坚持的事', 'Run habits.mjs to name your habits'), { size: 13, color: 'secondary', multilineTextAlignment: 'center', ...fill, frameAlignment: 'center' });

await extension.widget.set({
  id: 'habits',
  spec: {
    containerBackground: '#FFFFFF|#1C1C1E',
    small: habits.length ? small : empty,
    medium: habits.length ? wide(spacer) : empty,
    large: habits.length ? wide(spacer) : empty,
    accessoryInline: text(say('打卡 {0}/{1}', 'Habits {0}/{1}', finished, habits.length)),
    accessoryCircular: { type: 'gauge', value: finished, min: 0, max: Math.max(1, habits.length), label: say('打卡', 'Habits'), currentValueLabel: `${finished}/${habits.length}`, gaugeStyle: 'circularCapacity' },
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 2, maxWidth: 'infinity', frameAlignment: 'leading' }, habits.slice(0, 3).map((habit) => stack('hstack', { spacing: 5 }, [symbol(habit.days.includes(today) ? 'checkmark.circle.fill' : 'circle', 13), text(habit.name, { size: 13, lineLimit: 1 })]))),
  },
  refresh: { script: HERE, minutes: 60 },
});

if (context.source !== 'widget') {
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “habits”。', 'then touch and hold the widget › Edit Widget and choose "habits".'));
}
