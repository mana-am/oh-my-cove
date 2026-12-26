// Water / 喝水: a widget that counts the glasses you drink today. Tap + in the widget for each one.
// Run it once (▶) and choose your goal, then add the "Cove Script" widget and choose "water".
// Asks for no permission and uses no internet: the count is in water.json beside this file.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, ui } from 'cove';

const HERE = fileURLToPath(import.meta.url);
const STATE_FILE = new URL('./water.json', import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
let state = {};
try { state = JSON.parse(readFileSync(STATE_FILE, 'utf8')); } catch {}
let { goal = 8, day, glasses = 0 } = state;
if (day !== today) glasses = 0;

// The buttons in the widget run this script with "+1" or "-1".
const step = Number(process.argv[2]);
if (step === 1 || step === -1) {
  glasses = Math.max(0, Math.min(99, glasses + step));
} else if (context.source !== 'widget') {
  const goals = [4, 5, 6, 7, 8, 9, 10, 12];
  const picked = await ui.pickFromList({ title: say('每天喝几杯？', 'How many glasses a day?'), items: goals.map((n) => say('{0} 杯', '{0} glasses', n)), selected: [Math.max(0, goals.indexOf(goal))] });
  if (picked !== null) goal = goals[picked];
}
writeFileSync(STATE_FILE, JSON.stringify({ goal, day: today, glasses }) + '\n');

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const BLUE = '#1C7ED6|#5EB1FF';
const full = glasses >= goal;
const button = (name, change, size, label) => ({ type: 'button', script: HERE, args: [String(change)], accessibilityLabel: label, children: [symbol(name, size, change > 0 ? BLUE : '#1C7ED688|#5EB1FF88')] });
const line = text(full ? say('今天喝够了', 'Goal reached') : say('还差 {0} 杯', '{0} to go', goal - glasses), { size: 12, color: 'secondary', lineLimit: 1 });
const number = stack('hstack', { alignment: 'firstTextBaseline', spacing: 3 }, [text(glasses, { size: 40, weight: 'bold', design: 'rounded', color: BLUE }), text(`/ ${goal}`, { size: 16, weight: 'semibold', design: 'rounded', color: 'secondary' })]);
const plus = button('plus.circle.fill', 1, 34, say('加一杯', 'One more glass')), minus = button('minus.circle', -1, 20, say('减一杯', 'One glass less'));

// A drop for every glass, in rows of at most six.
const each = goal <= 4 ? goal : Math.ceil(goal / 2);
const drops = stack('vstack', { alignment: 'leading', spacing: 8 }, Array.from({ length: Math.ceil(goal / each) }, (_, r) => stack('hstack', { spacing: 7 },
  Array.from({ length: Math.min(each, goal - r * each) }, (_, c) => symbol(r * each + c < glasses ? 'drop.fill' : 'drop', 22, r * each + c < glasses ? BLUE : '#1C7ED655|#5EB1FF55')))));

const wide = stack('hstack', { spacing: 18, ...fill }, [
  stack('vstack', { alignment: 'leading', spacing: 2, maxHeight: 'infinity', frameAlignment: 'topLeading' }, [text(say('今天喝水', 'Water today'), { size: 13, weight: 'semibold' }), spacer, number, line]),
  spacer, stack('vstack', { alignment: 'trailing', spacing: 0, maxHeight: 'infinity' }, [drops, spacer, stack('hstack', { spacing: 14 }, [glasses > 0 && minus, plus])]),
]);

await extension.widget.set({
  id: 'water',
  spec: {
    containerBackground: 'linear:top-bottom:#F2F9FF|#0E1B2A,#D6ECFF|#0A131E',
    small: stack('vstack', { alignment: 'leading', spacing: 2, ...fill }, [
      stack('hstack', { spacing: 5 }, [symbol(full ? 'checkmark.circle.fill' : 'drop.fill', 15, BLUE), text(say('喝水', 'Water'), { size: 13, weight: 'semibold' }), spacer]),
      spacer, number, stack('hstack', { spacing: 8 }, [line, spacer, glasses > 0 && minus, plus]),
    ]),
    medium: wide,
    large: wide,
    accessoryInline: text(say('喝水 {0}/{1} 杯', 'Water {0}/{1}', glasses, goal)),
    accessoryCircular: { type: 'gauge', value: Math.min(glasses, goal), min: 0, max: goal, label: say('水', 'Water'), currentValueLabel: String(glasses), gaugeStyle: 'circularCapacity' },
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 3, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(say('喝水 {0}/{1}', 'Water {0}/{1}', glasses, goal), { size: 15, weight: 'bold' }), { type: 'progress', value: Math.min(glasses, goal), total: goal }, line]),
  },
  refresh: { script: HERE, minutes: 60 },
});

if (context.source !== 'widget') {
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “water”。', 'then touch and hold the widget › Edit Widget and choose "water".'));
}
