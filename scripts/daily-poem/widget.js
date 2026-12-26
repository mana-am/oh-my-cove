// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// daily-poem.mjs puts two lines above this code: POEMS (the lines) and LANGUAGE.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const LOOKS = [
  { background: 'linear:top-bottom:#F7F1E6|#23201B,#EADFCB|#171511', ink: '#33291F|#F2E8D8', seal: '#A63A2E|#E58A7E' },
  { background: 'linear:top-bottom:#EAF1EE|#18211F,#CFE0DA|#101716', ink: '#1F332E|#DDEDE7', seal: '#2F7D67|#7FCDB6' },
  { background: 'linear:top-bottom:#EDEFF7|#1A1C28,#D3D9EC|#11131C', ink: '#262C47|#DFE4F6', seal: '#4A5BA8|#A3B2F2' },
];

/** A different poem every day, in an order that goes through all of them before one comes back. */
function poemOf(date) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  let step = 17;
  const share = (a, b) => b ? share(b, a % b) : a;
  while (share(step, POEMS.length) !== 1) step++;
  return { lines: POEMS[day * step % POEMS.length], look: LOOKS[day % LOOKS.length] };
}

function layout(date, family) {
  const { lines: [first, second, author, title], look } = poemOf(date);
  if (family === 'accessoryInline') return { node: text(LANGUAGE.chinese ? `${first}，${second}` : first) };
  if (family === 'accessoryCircular') return { node: stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, symbol('text.quote', 20)]) };
  if (family === 'accessoryRectangular') return { node: stack('vstack', { alignment: 'leading', spacing: 2, maxWidth: 'infinity', frameAlignment: 'leading' }, [first, second].map((line) => text(line, { size: 14, weight: 'medium', design: 'serif', lineLimit: 1, minimumScaleFactor: 0.6 }))) };
  const line = (value, size, limit) => text(value, { size, weight: 'medium', design: 'serif', color: look.ink, lineLimit: limit, minimumScaleFactor: 0.6 });
  const source = stack('hstack', { spacing: 5 }, [
    text(author, { size: 11, weight: 'semibold', color: look.seal, lineLimit: 1, minimumScaleFactor: 0.7 }),
    family !== 'small' && text(LANGUAGE.chinese ? `《${title}》` : title, { size: 11, color: look.ink, opacity: 0.6, lineLimit: 1 }),
  ]);

  // Chinese is set in upright columns, read from right to left, as in old books.
  const upright = LANGUAGE.chinese && family !== 'large';
  if (upright) {
    const longest = Math.max(first.length, second.length);
    const most = family === 'small' ? 6 : 7;
    const size = family === 'small' ? 17 : longest > 5 ? 16 : 21;
    const columns = [first, second].flatMap((value) => value.length <= most ? [value] : [value.slice(0, value.length > 7 ? Math.ceil(value.length / 2) : 4), value.slice(value.length > 7 ? Math.ceil(value.length / 2) : 4)]);
    const column = (value) => stack('vstack', { spacing: 0 }, [...value].map((c) => text(c, { size, weight: 'medium', design: 'serif', color: look.ink })));
    const verse = stack('hstack', { alignment: 'top', spacing: family === 'small' ? 7 : 16 }, columns.reverse().map(column));
    return { node: family === 'small'
      ? stack('zstack', { alignment: 'topTrailing', ...fill, frameAlignment: 'topTrailing' }, [verse, stack('vstack', { alignment: 'leading', ...fill, frameAlignment: 'bottomLeading' }, [spacer, source])])
      : stack('hstack', { spacing: 16, ...fill }, [stack('vstack', { alignment: 'leading', ...fill, frameAlignment: 'bottomLeading' }, [spacer, source]), verse]), containerBackground: look.background };
  }
  const size = { small: 16, medium: 21, large: 28 }[family] ?? 28;
  return { node: stack('vstack', { alignment: 'leading', spacing: size / 3, ...fill }, [family !== 'small' && spacer, line(first, size, 3), line(second, size, 3), spacer, source]), containerBackground: look.background };
}

function renderWidget(family) {
  const now = new Date();
  const entries = Array.from({ length: 7 }, (_, i) => { const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1); return { afterSeconds: Math.ceil((day - now) / 1000), ...layout(day, family) }; });
  return { ...layout(now, family), entries, refreshInterval: 720 };
}
