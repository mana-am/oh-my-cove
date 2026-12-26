// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// sun-times.mjs puts two lines above this code: PLACE and LANGUAGE.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const RAD = Math.PI / 180, DAY = 86400000;

/** When the sun stands `height` degrees above the horizon on this day, in the morning and evening (NOAA's method). */
function sun(date, height) {
  const noon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12) - PLACE.longitude / 360 * DAY;
  const T = (noon / DAY + 2440587.5 - 2451545) / 36525;
  const L = (280.46646 + 36000.76983 * T) * RAD, M = (357.52911 + 35999.05029 * T) * RAD, e = 0.016708634 - 0.000042037 * T;
  const centre = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const tilt = (23.439291 - 0.0130042 * T) * RAD, longitude = L + centre * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
  const y = Math.tan(tilt / 2) ** 2;
  const equation = 4 / RAD * (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - y * y / 2 * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M));
  const transit = noon - equation * 60000;
  const cosine = (Math.sin(height * RAD) - Math.sin(PLACE.latitude * RAD) * Math.sin(declination)) / (Math.cos(PLACE.latitude * RAD) * Math.cos(declination));
  if (Math.abs(cosine) > 1) return { transit: new Date(transit), always: cosine < 0 }; // The sun stays up or down all day.
  const half = Math.acos(cosine) / RAD / 360 * DAY;
  return { rise: new Date(transit - half), set: new Date(transit + half), transit: new Date(transit) };
}
const time = (d) => d ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : '–';
const span = (ms) => { const m = Math.round(ms / 60000); return say('{0} 小时 {1} 分', '{0} h {1} min', Math.floor(m / 60), m % 60); };

function layout(now, family) {
  const today = sun(now, -0.833), golden = sun(now, 6);
  if (!today.rise) {
    const message = today.always ? say('今天太阳不下山', 'The sun does not set today') : say('今天太阳不升起', 'The sun does not rise today');
    return { node: text(message, { size: 15, weight: 'semibold', ...(family.startsWith('accessory') ? {} : { color: 'white', ...fill, frameAlignment: 'center', multilineTextAlignment: 'center' }) }), containerBackground: 'linear:top-bottom:#1B2450,#5B4B8A' };
  }
  const up = now >= today.rise && now < today.set;
  const tomorrow = sun(new Date(now.getTime() + DAY), -0.833);
  const next = now < today.rise ? ['sunrise.fill', say('日出', 'Sunrise'), today.rise] : up ? ['sunset.fill', say('日落', 'Sunset'), today.set] : ['sunrise.fill', say('明天日出', 'Sunrise tomorrow'), tomorrow.rise];
  if (family === 'accessoryInline') return { node: text(`${next[1]} ${time(next[2])}`) };
  if (family === 'accessoryCircular') return { node: stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 1 }, [symbol(next[0], 16), text(time(next[2]), { size: 13, weight: 'bold', design: 'rounded' })])]) };
  if (family === 'accessoryRectangular') return { node: stack('vstack', { alignment: 'leading', spacing: 2, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(`${next[1]} ${time(next[2])}`, { size: 16, weight: 'bold' }), text(`${say('日出', 'Rise')} ${time(today.rise)} · ${say('日落', 'Set')} ${time(today.set)}`, { size: 12, lineLimit: 1, minimumScaleFactor: 0.7 })]) };

  const background = up ? 'linear:top-bottom:#3D7DD8,#F2B47A' : 'linear:top-bottom:#141B3F,#4A3B78';
  const white = (value, size, props) => text(value, { size, color: 'white', lineLimit: 1, minimumScaleFactor: 0.7, ...props });
  // The sun's way over the day, with the sun where it is now.
  const arc = (width, height) => {
    const at = (share) => [share * width, height - Math.sin(share * Math.PI) * (height - 10)];
    const line = Array.from({ length: 41 }, (_, i) => at(i / 40).map((n) => n.toFixed(1)).join(' ')).join('L');
    const share = Math.min(1, Math.max(0, (now - today.rise) / (today.set - today.rise))), [x, y] = at(share);
    return stack('zstack', { alignment: 'topLeading', width, height: height + 8 }, [
      { type: 'path', d: `M${line}`, stroke: '#FFFFFF73', strokeWidth: 2, width, height },
      { type: 'path', d: `M0 ${height}L${width} ${height}`, stroke: '#FFFFFF40', strokeWidth: 1, width, height },
      up && { type: 'shape', kind: 'circle', fill: '#FFE08A', width: 14, height: 14, offsetX: x - 7, offsetY: y - 7, shadowColor: '#FFE08A', shadowRadius: 6 },
    ]);
  };
  const main = stack('vstack', { alignment: 'leading', spacing: 1, ...fill }, [
    white(next[1], 13, { weight: 'semibold', opacity: 0.9 }), white(time(next[2]), 34, { weight: 'bold', design: 'rounded' }), spacer, family === 'small' && arc(138, 44), family !== 'small' && white(say('白天 {0}', 'Daylight {0}', span(today.set - today.rise)), 11, { opacity: 0.8 }),
  ]);
  if (family === 'small') return { node: main, containerBackground: background };
  const fact = (name, label, value) => stack('hstack', { spacing: 7 }, [symbol(name, 13, 'white', { width: 18 }), white(label, 12, { opacity: 0.85 }), spacer, white(value, 13, { weight: 'semibold', design: 'rounded' })]);
  const facts = stack('vstack', { spacing: 9, maxWidth: 'infinity' }, [
    fact('sunrise.fill', say('日出', 'Sunrise'), time(today.rise)), fact('sun.max.fill', say('正午', 'Solar noon'), time(today.transit)),
    fact('camera.fill', say('黄金时刻', 'Golden hour'), golden.set ? time(golden.set) : '–'), fact('sunset.fill', say('日落', 'Sunset'), time(today.set)),
  ]);
  return { node: family === 'medium' ? stack('hstack', { spacing: 18, ...fill }, [main, facts]) : stack('vstack', { spacing: 18, ...fill }, [main, arc(332, 110), facts]), containerBackground: background };
}

function renderWidget(family) {
  const now = new Date();
  const entries = Array.from({ length: 24 }, (_, i) => { const at = new Date(now.getTime() + (i + 1) * 1800000); return { afterSeconds: (i + 1) * 1800, ...layout(at, family) }; });
  return { ...layout(now, family), entries, refreshInterval: 360 };
}
