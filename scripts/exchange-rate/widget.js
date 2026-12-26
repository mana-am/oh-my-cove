// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// exchange-rate.mjs puts two lines above this code: SETTINGS (the two currencies) and LANGUAGE.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const UP = '#1F9D57|#4ADE80', DOWN = '#D64545|#F87171', INK = '#0F7B6C|#3CC9B2';

/** About five digits, however large or small the rate is. */
const digits = (value) => value >= 1000 ? value.toFixed(1) : value >= 100 ? value.toFixed(2) : value >= 1 ? value.toFixed(4) : value.toPrecision(4);

async function load() {
  const start = new Date(Date.now() - 31 * 86400000).toISOString().slice(0, 10);
  const answer = await fetch(`https://api.frankfurter.dev/v1/${start}..?base=${SETTINGS.from}&symbols=${SETTINGS.to}`);
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  const { rates } = await answer.json();
  return Object.keys(rates).sort().map((day) => ({ day, rate: rates[day][SETTINGS.to] })).filter((r) => r.rate > 0);
}

/** The rates as a line with a soft area under it. */
function line(points, width, height) {
  const values = points.map((p) => p.rate);
  const low = Math.min(...values), span = Math.max(...values) - low || 1;
  const at = values.map((v, i) => `${(i / Math.max(values.length - 1, 1) * width).toFixed(1)} ${(height - 3 - (v - low) / span * (height - 6)).toFixed(1)}`);
  const size = { width, height };
  return stack('zstack', size, [
    { type: 'path', d: `M0 ${height}L${at.join('L')}L${width} ${height}Z`, fill: '#0F7B6C24|#3CC9B22E', ...size },
    { type: 'path', d: `M${at.join('L')}`, stroke: INK, strokeWidth: 2, ...size },
  ]);
}

async function renderWidget(family) {
  const pair = `${SETTINGS.from} → ${SETTINGS.to}`;
  let points;
  try { points = await load(); } catch {}
  if (!points?.length) {
    if (family.startsWith('accessory')) return { node: text(say('读不到汇率', 'No rate'), { size: 13 }), refreshInterval: 30 };
    return { node: stack('vstack', { alignment: 'leading', spacing: 4, ...fill }, [text(pair, { size: 13, weight: 'semibold' }), spacer, text(say('现在读不到汇率，稍后会再试。', 'The rate could not be read. It will try again.'), { size: 12, color: 'secondary' })]), containerBackground: '#F4FBF9|#14201E', refreshInterval: 30 };
  }
  const last = points[points.length - 1], before = points[points.length - 2] ?? last;
  const change = (last.rate / before.rate - 1) * 100;
  const changeText = `${change >= 0 ? '+' : '−'}${Math.abs(change).toFixed(2)}%`;
  const color = Math.abs(change) < 0.005 ? 'secondary' : change > 0 ? UP : DOWN;

  let node;
  if (family === 'accessoryInline') node = text(`${SETTINGS.from} ${digits(last.rate)} ${SETTINGS.to}`);
  else if (family === 'accessoryCircular') node = stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [text(SETTINGS.from, { size: 10 }), text(digits(last.rate).slice(0, 5), { size: 14, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.6 })])]);
  else if (family === 'accessoryRectangular') node = stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(pair, { size: 12 }), text(digits(last.rate), { size: 22, weight: 'bold', design: 'rounded' }), text(changeText, { size: 12 })]);
  else {
    const small = family === 'small';
    const width = small ? 138 : 332;
    const heading = stack('hstack', { spacing: 6 }, [text(pair, { size: 13, weight: 'semibold', color: INK, lineLimit: 1 }), spacer, !small && text(say('近 30 天', '30 days'), { size: 11, color: 'secondary' })]);
    const rate = text(digits(last.rate), { size: small ? 28 : 34, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.6 });
    const details = stack('hstack', { spacing: 6 }, [text(changeText, { size: 12, weight: 'semibold', color }), text(last.day.slice(5).replace('-', '/'), { size: 11, color: 'secondary' })]);
    node = stack('vstack', { alignment: 'leading', spacing: 2, ...fill }, [heading, small ? rate : stack('hstack', { alignment: 'firstTextBaseline', spacing: 10 }, [rate, details]), small && details, spacer, line(points, width, family === 'large' ? 240 : small ? 44 : 62)]);
  }
  return { node, containerBackground: '#F4FBF9|#14201E', refreshInterval: 180 };
}
