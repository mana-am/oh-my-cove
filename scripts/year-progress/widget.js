// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const BACKGROUND = 'linear:topLeading-bottomTrailing:#20242E,#12141A';
const ACCENT = '#FFB23F';

/** A dot with `sides` sides: the widget's path knows only straight lines, and nobody can tell. */
const dot = (x, y, r, sides) => 'M' + Array.from({ length: sides }, (_, i) => {
  const angle = (i + 0.5) / sides * 2 * Math.PI;
  return `${(x + r * Math.cos(angle)).toFixed(1)} ${(y + r * Math.sin(angle)).toFixed(1)}`;
}).join('L') + 'Z';

/** The year's days as dots in columns, from top to bottom: past, today and coming, as three paths. */
function dots(day, total, width, height, rows) {
  const columns = Math.ceil(total / rows);
  const step = Math.min(width / columns, height / rows);
  const paths = ['', '', ''];
  for (let i = 0; i < total; i++) {
    const x = (Math.floor(i / rows) + 0.5) * step, y = (i % rows + 0.5) * step;
    paths[i < day ? 0 : i === day ? 1 : 2] += dot(x, y, step * (i === day ? 0.46 : 0.34), step > 12 ? 14 : 8);
  }
  const size = { width: +(columns * step).toFixed(1), height: +(rows * step).toFixed(1) };
  return stack('zstack', size, [['#FFFFFFD9', 0], ['#FFFFFF2E', 2], [ACCENT, 1]].map(([color, i]) => paths[i] && { type: 'path', d: paths[i], fill: color, ...size }));
}

function layout(now, family) {
  const year = now.getFullYear();
  const day = Math.round((new Date(year, now.getMonth(), now.getDate(), 12) - new Date(year, 0, 1, 12)) / 86400000);
  const total = new Date(year, 1, 29).getMonth() === 1 ? 366 : 365;
  const percent = Math.floor((day + 1) / total * 100);
  const left = total - day - 1;
  const remaining = left ? say('还剩 {0} 天', '{0} {1} left', left, left === 1 ? 'day' : 'days') : say('最后一天', 'Last day');

  if (family === 'accessoryInline') return { node: text(`${year} · ${percent}% · ${remaining}`) };
  if (family === 'accessoryCircular') return { node: { type: 'gauge', value: percent, min: 0, max: 100, label: String(year), currentValueLabel: `${percent}%`, gaugeStyle: 'circularCapacity' } };
  if (family === 'accessoryRectangular') return { node: stack('vstack', { alignment: 'leading', spacing: 3, maxWidth: 'infinity', frameAlignment: 'leading' }, [
    text(`${year} · ${percent}%`, { size: 15, weight: 'bold' }), { type: 'progress', value: percent, total: 100 }, text(remaining, { size: 12 }),
  ]) };

  const heading = stack('hstack', { alignment: 'firstTextBaseline', spacing: 6 }, [
    text(year, { size: 15, weight: 'bold', design: 'rounded', color: 'white' }), spacer,
    text(`${percent}%`, { size: 15, weight: 'bold', design: 'rounded', color: ACCENT }),
  ]);
  const footer = text(remaining, { size: 11, color: '#FFFFFF99' });
  const grid = family === 'small' ? dots(day, total, 138, 90, 16) : family === 'medium' ? dots(day, total, 332, 90, 10) : dots(day, total, 332, 290, 19);
  return { node: stack('vstack', { alignment: 'leading', spacing: 7, ...fill }, [heading, spacer, grid, spacer, footer]), containerBackground: BACKGROUND };
}

function renderWidget(family) {
  const now = new Date();
  const entries = Array.from({ length: 3 }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1);
    return { afterSeconds: Math.ceil((day - now) / 1000), ...layout(day, family) };
  });
  return { ...layout(now, family), entries, refreshInterval: 720 };
}
