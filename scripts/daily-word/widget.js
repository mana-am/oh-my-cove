// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// daily-word.mjs puts two lines above this code: WORDS (the list) and CHINESE (the language).

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

function wordOf(date) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const share = (a, b) => b ? share(b, a % b) : a;
  let step = 11;
  while (share(step, WORDS.length) !== 1) step++;
  return WORDS[day * step % WORDS.length];
}

function layout(date, family) {
  const [word, sound, meaning, sentence, translation] = wordOf(date);
  if (family === 'accessoryInline') return { node: text(`${word} · ${meaning}`) };
  if (family === 'accessoryCircular') return { node: stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, text(CHINESE ? 'Aa' : '字', { size: 20, weight: 'bold', design: 'serif' })]) };
  if (family === 'accessoryRectangular') return { node: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(word, { size: 17, weight: 'bold', design: 'serif', lineLimit: 1, minimumScaleFactor: 0.6 }), text(meaning, { size: 12, lineLimit: 2 })]) };
  const small = family === 'small', INK = '#2A2140|#EFEAFB', ACCENT = '#6D4AC9|#B9A2FF';
  const head = [
    text(word, { size: small ? 23 : 32, weight: 'bold', design: 'serif', color: INK, lineLimit: 1, minimumScaleFactor: 0.45 }),
    text(sound, { size: small ? 11 : 13, color: ACCENT, lineLimit: 1, minimumScaleFactor: 0.7 }),
  ];
  const node = small
    ? stack('vstack', { alignment: 'leading', spacing: 3, ...fill }, [...head, spacer, text(meaning, { size: 14, weight: 'medium', color: INK, lineLimit: 3 })])
    : stack('vstack', { alignment: 'leading', spacing: 4, ...fill }, [
        stack('hstack', { alignment: 'firstTextBaseline', spacing: 10 }, head), text(meaning, { size: 16, weight: 'medium', color: INK, lineLimit: 2 }), spacer,
        text(sentence, { size: family === 'large' ? 20 : 14, design: 'serif', color: INK, lineLimit: 3 }), text(translation, { size: family === 'large' ? 15 : 12, color: INK, opacity: 0.65, lineLimit: 3 }),
      ]);
  return { node, containerBackground: 'linear:top-bottom:#F6F2FF|#221C33,#E6DCFF|#16121F' };
}

function renderWidget(family) {
  const now = new Date();
  const entries = Array.from({ length: 7 }, (_, i) => { const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1); return { afterSeconds: Math.ceil((day - now) / 1000), ...layout(day, family) }; });
  return { ...layout(now, family), entries, refreshInterval: 720 };
}
