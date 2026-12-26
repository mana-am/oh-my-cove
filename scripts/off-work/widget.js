// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// off-work.mjs puts two lines above this code: SETTINGS (your hours) and LANGUAGE.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const WORKDAYS = [1, 2, 3, 4, 5]; // Monday to Friday
const PAID_DAYS = 21.75; // working days in a month, on average
const at = (day, clock) => { const [h, m] = clock.split(':').map(Number); return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m); };

function layout(now, family) {
  const start = at(now, SETTINGS.start), end = at(now, SETTINGS.end);
  const workday = WORKDAYS.includes(now.getDay());
  const state = !workday ? 'free' : now < start ? 'before' : now < end ? 'work' : 'done';
  const share = state === 'work' ? (now - start) / (end - start) : state === 'done' ? 1 : 0;
  const title = { free: say('今天休息', 'Day off'), before: say('还没上班', 'Not yet'), work: say('离下班', 'Off work in'), done: say('下班啦', 'Off work!') }[state];
  const icon = { free: 'cup.and.saucer.fill', before: 'sunrise.fill', work: 'figure.walk.departure', done: 'party.popper.fill' }[state];
  const earned = SETTINGS.pay && workday ? SETTINGS.pay / PAID_DAYS * share : 0;
  const money = SETTINGS.pay > 0 && workday && say('今天赚了 {0} 元', 'Earned today: {0}', earned.toFixed(0));
  const line = { free: say('好好歇着', 'Enjoy it'), before: say('{0} 开始', 'Starts at {0}', SETTINGS.start), work: say('{0} 下班', 'Until {0}', SETTINGS.end), done: say('明天的事明天再说', 'Tomorrow can wait') }[state];
  // iOS counts this one down by itself, second by second.
  const countdown = (size, props) => ({ type: 'date', date: now.toISOString(), style: 'timer', until: end.toISOString(), size, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.5, multilineTextAlignment: 'leading', ...props });

  if (family === 'accessoryInline') return { node: text(state === 'work' ? line : title) };
  if (family === 'accessoryCircular') return { node: { type: 'gauge', value: Math.round(share * 100), min: 0, max: 100, label: say('下班', 'Work'), currentValueLabel: `${Math.round(share * 100)}%`, gaugeStyle: 'circularCapacity' } };
  if (family === 'accessoryRectangular') return { node: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(title, { size: 13 }), state === 'work' ? countdown(20) : text(line, { size: 16, weight: 'bold' }), { type: 'progress', value: Math.round(share * 100), total: 100 }]) };

  const width = family === 'small' ? 138 : 332;
  const bar = stack('zstack', { alignment: 'leading', width, height: 10 }, [
    { type: 'shape', kind: 'capsule', fill: '#FFFFFF40', width, height: 10 }, share > 0 && { type: 'shape', kind: 'capsule', fill: '#FFFFFF', width: Math.max(10, width * share), height: 10 }]);
  const node = stack('vstack', { alignment: 'leading', spacing: 3, ...fill }, [
    stack('hstack', { spacing: 6 }, [text(title, { size: 14, weight: 'semibold', color: 'white', opacity: 0.9 }), spacer, symbol(icon, 17, 'white')]), spacer,
    state === 'work' ? countdown(family === 'small' ? 31 : 44, { color: 'white' }) : text(line, { size: family === 'small' ? 20 : 30, weight: 'bold', color: 'white', lineLimit: 2, minimumScaleFactor: 0.7 }),
    state === 'work' && text(family === 'small' ? money || line : [line, money].filter(Boolean).join(' · '), { size: 12, color: 'white', opacity: 0.85, lineLimit: 1 }),
    state !== 'work' && money && text(money, { size: 12, color: 'white', opacity: 0.85, lineLimit: 1 }),
    { ...bar, paddingTop: 6 },
  ]);
  const containerBackground = { free: 'linear:topLeading-bottomTrailing:#43C59E,#1E8E6E', before: 'linear:topLeading-bottomTrailing:#7C8DB5,#4A5A85', work: 'linear:topLeading-bottomTrailing:#FF9A62,#E2533A', done: 'linear:topLeading-bottomTrailing:#A56BF5,#6B3FD0' }[state];
  return { node, containerBackground };
}

function renderWidget(family) {
  const now = new Date();
  // The bar moves every ten minutes, and the page changes right at the start, at the end and at midnight.
  const times = Array.from({ length: 36 }, (_, i) => now.getTime() + (i + 1) * 600000);
  for (const day of [0, 1]) { const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day); times.push(+date, +at(date, SETTINGS.start), +at(date, SETTINGS.end)); }
  const entries = times.filter((time) => time > +now).sort((a, b) => a - b).map((time) => ({ afterSeconds: Math.ceil((time - now) / 1000), ...layout(new Date(time), family) }));
  return { ...layout(now, family), entries, refreshInterval: 240 };
}
