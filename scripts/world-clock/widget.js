// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// world-clock.mjs puts two lines above this code: CITIES and LANGUAGE.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const HOUR = 3600000;

/** The clock on the wall in a city, as if it were UTC. */
function wall(date, zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(date).map((p) => [p.type, Number(p.value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

function layout(now, family) {
  const here = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  const cities = CITIES.map(({ name, zone }) => {
    const there = wall(now, zone), clock = new Date(there), hour = clock.getUTCHours(), difference = Math.round((there - here) / HOUR * 4) / 4;
    const days = Math.floor(there / (24 * HOUR)) - Math.floor(here / (24 * HOUR));
    return { name, time: `${hour}:${String(clock.getUTCMinutes()).padStart(2, '0')}`, day: hour >= 6 && hour < 18, difference: difference ? `${difference > 0 ? '+' : '−'}${Math.abs(difference)}${say(' 小时', 'h')}` : say('同时', 'same'), when: days > 0 ? say('明天', 'tomorrow') : days < 0 ? say('昨天', 'yesterday') : say('今天', 'today') };
  });
  const first = cities[0];
  if (family === 'accessoryInline') return text(cities.slice(0, 2).map((c) => `${c.name} ${c.time}`).join('  '));
  if (family === 'accessoryCircular') return stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [text(first.name, { size: 10, lineLimit: 1, minimumScaleFactor: 0.6 }), text(first.time, { size: 14, weight: 'bold', design: 'rounded' })])]);
  if (family === 'accessoryRectangular') return stack('vstack', { spacing: 1 }, cities.slice(0, 3).map((c) => stack('hstack', {}, [text(c.name, { size: 13, lineLimit: 1 }), spacer, text(c.time, { size: 14, weight: 'bold', design: 'rounded' })])));
  const icon = (c, size) => symbol(c.day ? 'sun.max.fill' : 'moon.fill', size, c.day ? '#FFC24B' : '#9FB1FF');
  if (family === 'small') return stack('vstack', { spacing: 0, ...fill }, cities.flatMap((c, i) => [i > 0 && spacer, stack('hstack', { spacing: 6 }, [icon(c, 11), text(c.name, { size: 13, color: '#FFFFFFD9', lineLimit: 1, minimumScaleFactor: 0.7 }), spacer, text(c.time, { size: 17, weight: 'semibold', design: 'rounded', color: 'white', lineLimit: 1, fixedSize: true })])]));
  const tile = (c) => stack('vstack', { alignment: 'leading', spacing: 0, maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'leading', padding: { top: 5, bottom: 5, leading: 12, trailing: 8 }, background: c.day ? '#FFFFFF24' : '#0000002E', cornerRadius: 14 }, [
    stack('hstack', { spacing: 5 }, [text(c.name, { size: 12, weight: 'medium', color: '#FFFFFFD9', lineLimit: 1 }), spacer, icon(c, 12)]),
    text(c.time, { size: family === 'large' ? 40 : 21, weight: 'semibold', design: 'rounded', color: 'white', lineLimit: 1 }),
    text(`${c.when} · ${c.difference}`, { size: 10, color: '#FFFFFFA6', lineLimit: 1 }),
  ]);
  const rows = [cities.slice(0, 2), cities.slice(2)].filter((row) => row.length);
  return stack('vstack', { spacing: 8, ...fill }, rows.map((row) => stack('hstack', { spacing: 8 }, row.map(tile))));
}

function renderWidget(family) {
  const containerBackground = 'linear:topLeading-bottomTrailing:#2C3E73,#161D3A';
  const now = new Date();
  // One picture for each of the next 60 minutes, so the clocks stay right by themselves.
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes() + 1);
  const entries = Array.from({ length: 60 }, (_, i) => { const at = new Date(next.getTime() + i * 60000); return { afterSeconds: Math.ceil((at - now) / 1000), node: layout(at, family), containerBackground }; });
  return { node: layout(now, family), containerBackground, entries, refreshInterval: 55 };
}
