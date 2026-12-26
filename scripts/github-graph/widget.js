// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// github-graph.mjs puts two lines above this code: SETTINGS (the GitHub name) and LANGUAGE.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const COLORS = ['#EBEDF0|#FFFFFF14', '#9BE9A8|#0E4429', '#40C463|#006D32', '#30A14E|#26A641', '#216E39|#39D353'];

async function load() {
  const answer = await fetch(`https://github.com/users/${SETTINGS.user}/contributions`);
  if (answer.status === 404) return { missing: true };
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  const page = await answer.text();
  const days = [];
  for (const [cell] of page.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
    const date = /data-date="(\d{4}-\d\d-\d\d)"/.exec(cell)?.[1];
    if (date) days.push({ date, level: Math.min(4, Number(/data-level="(\d)"/.exec(cell)?.[1] ?? 0)) });
  }
  days.sort((a, b) => a.date < b.date ? -1 : 1);
  const total = /([\d,]+)\s+contributions?\s+in the last year/.exec(page)?.[1];
  return { days, total };
}

/** Days in a row with a contribution. Today may still be empty. */
function streak(days) {
  let i = days.length - 1, count = 0;
  if (i >= 0 && days[i].level === 0) i--;
  for (; i >= 0 && days[i].level > 0; i--) count++;
  return count;
}

/** The last weeks as columns of squares, one path for each of the five greens. */
function graph(days, weeks, cell) {
  const weekday = new Date(days[days.length - 1].date + 'T12:00:00').getDay(); // 0 is Sunday, the top row
  const shown = days.slice(-((weeks - 1) * 7 + weekday + 1));
  const side = +(cell * 0.8).toFixed(2);
  const paths = ['', '', '', '', ''];
  shown.forEach((day, i) => { paths[day.level] += `M${(Math.floor(i / 7) * cell).toFixed(2)} ${(i % 7 * cell).toFixed(2)}h${side}v${side}h-${side}Z`; });
  const size = { width: +(weeks * cell - cell * 0.2).toFixed(1), height: +(7 * cell - cell * 0.2).toFixed(1) };
  return stack('zstack', size, paths.map((d, level) => d && { type: 'path', d, fill: COLORS[level], ...size }));
}

async function renderWidget(family) {
  const containerBackground = '#FFFFFF|#0D1117';
  let data;
  try { data = await load(); } catch {}
  if (!data?.days?.length) {
    const message = data?.missing ? say('没有叫 {0} 的用户', 'There is no user {0}', SETTINGS.user) : say('现在读不到 GitHub，稍后会再试。', 'GitHub could not be read. It will try again.');
    return { node: family.startsWith('accessory') ? text(message, { size: 12 }) : stack('vstack', { alignment: 'leading', spacing: 4, ...fill }, [text(SETTINGS.user, { size: 13, weight: 'semibold' }), spacer, text(message, { size: 12, color: 'secondary' })]), containerBackground, refreshInterval: 30 };
  }
  const row = streak(data.days);
  const rowText = row ? say('连续 {0} 天', '{0}-day streak', row) : say('今天开始吧', 'Start today');
  const name = text(SETTINGS.user, { size: 13, weight: 'semibold', lineLimit: 1, minimumScaleFactor: 0.7 });
  const flame = stack('hstack', { spacing: 3 }, [symbol('flame.fill', 11, row ? '#F97316' : 'secondary'), text(rowText, { size: 11, weight: 'medium', color: 'secondary', lineLimit: 1 })]);

  let node;
  if (family === 'accessoryInline') node = text(`GitHub · ${rowText}`);
  else if (family === 'accessoryCircular') node = stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [symbol('flame.fill', 14), text(row, { size: 16, weight: 'bold', design: 'rounded' })])]);
  else if (family === 'accessoryRectangular') node = stack('vstack', { alignment: 'leading', spacing: 2, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(rowText, { size: 13, weight: 'bold' }), stack('hstack', { spacing: 3 }, data.days.slice(-14).map((day) => ({ type: 'shape', kind: 'roundedRect', cornerRadius: 2, fill: '#FFFFFF', width: 8, height: 14, opacity: 0.2 + day.level * 0.2 })))]);
  else if (family === 'small') node = stack('vstack', { alignment: 'leading', spacing: 4, ...fill }, [name, flame, spacer, graph(data.days, 10, 14)]);
  else {
    const total = data.total && text(say('一年 {0} 次', '{0} in a year', data.total), { size: 11, color: 'secondary', lineLimit: 1 });
    const heading = stack('hstack', { spacing: 8 }, [name, flame, spacer, total]);
    node = family === 'medium'
      ? stack('vstack', { alignment: 'leading', spacing: 8, ...fill }, [heading, spacer, graph(data.days, 21, 15.9)])
      : stack('vstack', { alignment: 'leading', spacing: 14, ...fill }, [heading, graph(data.days, 21, 15.9), graph(data.days.slice(0, -147), 21, 15.9), spacer]);
  }
  return { node, containerBackground, url: `https://github.com/${SETTINGS.user}`, refreshInterval: 120 };
}
