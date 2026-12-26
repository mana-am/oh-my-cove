// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// countdown.mjs puts two lines above this code: DAYS (your dates) and CHINESE (the language).

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const LOOKS = [
  'linear:topLeading-bottomTrailing:#7C6CF2,#4B3BC4',
  'linear:topLeading-bottomTrailing:#F2709C,#C73B73',
];
const say = (zh, en) => CHINESE ? zh : en;
const at = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };

/** The days from `now` to each date: 0 is today, below 0 is past. The nearest coming day is first. */
function count(now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  return DAYS.map((day) => {
    let date = at(day.date);
    let years = 0;
    if (day.yearly) {
      const [, m, d] = day.date.split('-').map(Number);
      date = new Date(today.getFullYear(), m - 1, d, 12);
      if (date < today) date = new Date(today.getFullYear() + 1, m - 1, d, 12);
      years = date.getFullYear() - at(day.date).getFullYear();
    }
    return { name: day.name, date, years, left: Math.round((date - today) / 86400000) };
  }).sort((a, b) => (a.left < 0) - (b.left < 0) || Math.abs(a.left) - Math.abs(b.left));
}

const dateText = (date) => CHINESE
  ? `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
  : `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
const unit = (left) => left === 0 ? say('就是今天', 'today') : left > 0 ? say('天后', left === 1 ? 'day to go' : 'days to go') : say('天了', left === -1 ? 'day ago' : 'days ago');

function layout(now, family) {
  const all = count(now);
  const first = all[0];
  if (!first) return { node: text(say('运行 countdown.mjs 添加日子', 'Run countdown.mjs to add a day'), { size: 14, color: 'white', multilineTextAlignment: 'center', ...fill, frameAlignment: 'center' }), containerBackground: LOOKS[0] };
  const number = String(Math.abs(first.left));

  if (family === 'accessoryInline') return { node: text(`${first.name} ${first.left === 0 ? unit(0) : number + ' ' + unit(first.left)}`) };
  if (family === 'accessoryCircular') return { node: stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [
    text(number, { size: 20, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.5 }), text(say('天', 'days'), { size: 10 }),
  ])]) };
  if (family === 'accessoryRectangular') return { node: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [
    text(first.name, { size: 13, lineLimit: 1 }), text(first.left === 0 ? unit(0) : `${number} ${unit(first.left)}`, { size: 20, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.6 }),
  ]) };

  const main = stack('vstack', { alignment: 'leading', spacing: 0, ...fill }, [
    text(first.name, { size: 15, weight: 'semibold', color: 'white', lineLimit: 2, minimumScaleFactor: 0.8 }),
    first.years > 0 && text(say(`第 ${first.years} 年`, `Year ${first.years}`), { size: 11, color: 'white', opacity: 0.75, paddingTop: 2 }),
    spacer,
    first.left === 0
      ? text(unit(0), { size: 30, weight: 'bold', design: 'rounded', color: 'white', lineLimit: 1, minimumScaleFactor: 0.5 })
      : stack('hstack', { alignment: 'firstTextBaseline', spacing: 5 }, [
          text(number, { size: 50, weight: 'bold', design: 'rounded', color: 'white', lineLimit: 1, minimumScaleFactor: 0.5 }),
          text(unit(first.left), { size: 13, weight: 'medium', color: 'white', opacity: 0.85, lineLimit: 1 }),
        ]),
    text(dateText(first.date), { size: 11, color: 'white', opacity: 0.75, lineLimit: 1 }),
  ]);
  const containerBackground = LOOKS[first.left < 0 ? 1 : 0];
  const others = all.slice(1, family === 'large' ? 7 : 5);
  if (family === 'small' || !others.length) return { node: main, containerBackground };
  const row = (day) => stack('hstack', { spacing: 8 }, [
    text(day.name, { size: 13, color: 'white', lineLimit: 1 }), spacer,
    text(day.left === 0 ? say('今天', 'today') : say(`${Math.abs(day.left)} 天${day.left < 0 ? '了' : ''}`, `${Math.abs(day.left)}d${day.left < 0 ? ' ago' : ''}`), { size: 13, weight: 'semibold', design: 'rounded', color: 'white', lineLimit: 1, fixedSize: true }),
  ]);
  const list = stack('vstack', { spacing: 0, maxWidth: 'infinity', padding: { top: 4, bottom: 4, leading: 12, trailing: 12 }, background: '#FFFFFF26', cornerRadius: 14 },
    others.map((day) => stack('vstack', { spacing: 0, padding: { top: 7, bottom: 7, leading: 0, trailing: 0 } }, [row(day)])));
  return { node: stack(family === 'medium' ? 'hstack' : 'vstack', { spacing: 14, ...fill }, [main, list]), containerBackground };
}

function renderWidget(family) {
  const now = new Date();
  // The number changes at midnight: tell iOS the next week now, so it switches on time by itself.
  const entries = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1);
    return { afterSeconds: Math.ceil((day - now) / 1000), ...layout(day, family) };
  });
  return { ...layout(now, family), entries, refreshInterval: 720 };
}
