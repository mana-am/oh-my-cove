// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en) => CHINESE ? zh : en;
const NIGHT = 'linear:top-bottom:#0B1026,#1B2450,#33376B';
const DAY = 86400000;
const rad = Math.PI / 180;

/** The angle between moon and sun in degrees: 0 is new, 90 first quarter, 180 full (Meeus, chapter 47, main terms). */
function elongation(date) {
  const T = (date.getTime() / DAY + 2440587.5 - 2451545) / 36525;
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, N = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const sin = (x) => Math.sin(x * rad);
  const moon = 6.289 * sin(N) + 1.274 * sin(2 * D - N) + 0.658 * sin(2 * D) + 0.214 * sin(2 * N) - 0.186 * sin(M) - 0.114 * sin(2 * F);
  const sun = 1.915 * sin(M) + 0.02 * sin(2 * M);
  return (((D + moon - sun) % 360) + 360) % 360;
}

/** The next moment the angle reaches `target`, to the minute. */
function next(target, from) {
  const behind = (time) => ((elongation(new Date(time)) - target + 540) % 360) - 180;
  let low = from.getTime();
  while (!(behind(low) < 0 && behind(low + DAY / 2) >= 0)) low += DAY / 2;
  let high = low + DAY / 2;
  while (high - low > 60000) { const middle = (low + high) / 2; if (behind(middle) < 0) low = middle; else high = middle; }
  return new Date(high);
}

const NAMES = [['新月', 'New Moon'], ['蛾眉月', 'Waxing Crescent'], ['上弦月', 'First Quarter'], ['盈凸月', 'Waxing Gibbous'], ['满月', 'Full Moon'], ['亏凸月', 'Waning Gibbous'], ['下弦月', 'Last Quarter'], ['残月', 'Waning Crescent']];
function nameOf(angle) {
  // The four main phases last about a day; the others fill the time between.
  const quarter = Math.round(angle / 90) % 4;
  const off = Math.abs(((angle - quarter * 90 + 540) % 360) - 180);
  const place = off < 7 ? quarter * 2 : Math.floor(angle / 90) * 2 + 1;
  return say(...NAMES[place]);
}

/** The lit part as a many-sided shape: one edge is the moon's rim, the other the shadow's edge. */
function moon(angle, size) {
  const r = size / 2, steps = 48;
  const waxing = angle < 180, k = Math.cos(angle * rad);
  const at = (x, y) => `${(r + x).toFixed(2)} ${(r + y).toFixed(2)}`;
  const points = [];
  for (let i = 0; i <= steps; i++) { const t = -Math.PI / 2 + Math.PI * i / steps; points.push(at((waxing ? 1 : -1) * r * Math.cos(t), r * Math.sin(t))); }
  for (let i = steps; i >= 0; i--) { const t = -Math.PI / 2 + Math.PI * i / steps; points.push(at((waxing ? 1 : -1) * k * r * Math.cos(t), r * Math.sin(t))); }
  const box = { width: size, height: size };
  // Seas, as flat grey spots: only a hint of them.
  const seas = [[-0.3, -0.35, 0.26], [0.2, -0.4, 0.17], [-0.42, 0.08, 0.2], [0.34, -0.05, 0.15], [-0.1, 0.46, 0.13], [0.12, 0.12, 0.1]];
  return stack('zstack', { ...box, shadowColor: '#FFF3C466', shadowRadius: size * 0.08 }, [
    { type: 'shape', kind: 'circle', fill: '#2A3158', ...box },
    { type: 'path', d: `M${points.join('L')}Z`, fill: '#FFF6DA', ...box },
    ...seas.map(([x, y, s]) => ({ type: 'shape', kind: 'circle', fill: '#8A7F6426', width: s * size, height: s * size, offsetX: x * r, offsetY: y * r })),
  ]);
}

const dateText = (d) => CHINESE ? `${d.getMonth() + 1}月${d.getDate()}日` : `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getDate()}`;

function layout(now, family) {
  const angle = elongation(now);
  const lit = Math.round((1 - Math.cos(angle * rad)) / 2 * 100);
  const name = nameOf(angle);
  const litText = say(`亮面 ${lit}%`, `${lit}% lit`);
  if (family === 'accessoryInline') return { node: text(`${name} · ${lit}%`) };
  if (family === 'accessoryCircular') return { node: { type: 'gauge', value: lit, min: 0, max: 100, label: say('月', 'Moon'), currentValueLabel: `${lit}%`, gaugeStyle: 'circularCapacity' } };
  const full = next(180, now), fresh = next(0, now);
  const fullText = say(`${dateText(full)} 满月`, `Full on ${dateText(full)}`);
  if (family === 'accessoryRectangular') return { node: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(name, { size: 16, weight: 'bold' }), text(litText, { size: 12 }), text(fullText, { size: 12 })]) };

  const white = (value, size, opacity, props) => text(value, { size, color: 'white', opacity, lineLimit: 1, minimumScaleFactor: 0.7, ...props });
  if (family === 'small') return { node: stack('vstack', { spacing: 8, ...fill, frameAlignment: 'center' }, [moon(angle, 84), stack('vstack', { spacing: 1 }, [white(name, 15, 1, { weight: 'semibold' }), white(litText, 11, 0.7)])]), containerBackground: NIGHT };
  const side = family === 'medium' ? 'leading' : 'center';
  const facts = stack('vstack', { alignment: side, spacing: 5, maxWidth: 'infinity', frameAlignment: side }, [
    white(name, 22, 1, { weight: 'bold' }), white(litText, 13, 0.75),
    stack('vstack', { alignment: side, spacing: 3, paddingTop: 6 }, [white(fullText, 12, 0.9), white(say(`${dateText(fresh)} 新月`, `New on ${dateText(fresh)}`), 12, 0.9)]),
  ]);
  if (family === 'medium') return { node: stack('hstack', { spacing: 22, ...fill, frameAlignment: 'center' }, [moon(angle, 118), facts]), containerBackground: NIGHT };
  const week = Array.from({ length: 7 }, (_, i) => new Date(now.getTime() + (i + 1) * DAY));
  return { node: stack('vstack', { spacing: 16, ...fill, frameAlignment: 'center' }, [moon(angle, 150), facts, stack('hstack', { spacing: 14 }, week.map((d) => stack('vstack', { spacing: 5 }, [moon(elongation(d), 30), white(d.getDate(), 11, 0.7)])))]), containerBackground: NIGHT };
}

function renderWidget(family) {
  const now = new Date();
  const entries = Array.from({ length: 8 }, (_, i) => { const at = new Date(now.getTime() + (i + 1) * 3 * 3600000); return { afterSeconds: (at - now) / 1000, ...layout(at, family) }; });
  return { ...layout(now, family), entries, refreshInterval: 720 };
}
