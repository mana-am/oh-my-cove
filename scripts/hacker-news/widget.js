// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const ORANGE = '#E8590C|#FF8A3D';

async function load() {
  const answer = await fetch('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=20');
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  const { hits } = await answer.json();
  return hits.filter((hit) => hit.title).sort((a, b) => b.points - a.points)
    .map((hit) => ({ title: hit.title, points: hit.points ?? 0, comments: hit.num_comments ?? 0, link: `https://news.ycombinator.com/item?id=${encodeURIComponent(hit.objectID)}` }));
}

async function renderWidget(family) {
  const containerBackground = '#FFF9F3|#1C1713';
  let stories;
  try { stories = await load(); } catch {}
  if (!stories?.length) {
    const message = text(say('现在读不到新闻，稍后会再试。', 'The stories could not be read. It will try again.'), { size: 12, color: 'secondary' });
    return { node: family.startsWith('accessory') ? message : stack('vstack', fill, [message]), containerBackground, refreshInterval: 30 };
  }
  const first = stories[0];
  const badge = stack('zstack', { width: 18, height: 18 }, [{ type: 'shape', kind: 'roundedRect', cornerRadius: 4, fill: '#FF6600' }, text('Y', { size: 12, weight: 'bold', color: 'white' })]);
  const numbers = (story) => stack('hstack', { spacing: 3 }, [symbol('arrow.up', 9, ORANGE), text(story.points, { size: 11, weight: 'semibold', color: ORANGE }), symbol('bubble.right', 9, 'secondary', { paddingLeading: 4 }), text(story.comments, { size: 11, color: 'secondary' })]);

  let node, url = first.link;
  if (family === 'accessoryInline') node = text(first.title);
  else if (family === 'accessoryCircular') node = stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [text('HN', { size: 11, weight: 'bold' }), text(first.points, { size: 15, weight: 'bold', design: 'rounded' })])]);
  else if (family === 'accessoryRectangular') node = text(first.title, { size: 13, weight: 'medium', lineLimit: 3, maxWidth: 'infinity', frameAlignment: 'leading' });
  else if (family === 'small') node = stack('vstack', { alignment: 'leading', spacing: 6, ...fill }, [badge, text(first.title, { size: 14, weight: 'semibold', lineLimit: 5, minimumScaleFactor: 0.85 }), spacer, numbers(first)]);
  else {
    const row = (story) => ({ type: 'link', url: story.link, children: [stack('hstack', { spacing: 10, maxWidth: 'infinity', frameAlignment: 'leading' }, [
      text(story.points, { size: 12, weight: 'bold', design: 'rounded', color: ORANGE, width: 32, frameAlignment: 'trailing', lineLimit: 1, minimumScaleFactor: 0.7 }),
      text(story.title, { size: 13, color: 'primary', lineLimit: family === 'large' ? 2 : 1, multilineTextAlignment: 'leading' }),
    ])] });
    const heading = stack('hstack', { spacing: 6 }, [badge, text('Hacker News', { size: 13, weight: 'bold' }), spacer, text(say('首页热门', 'Front page'), { size: 11, color: 'secondary' })]);
    node = stack('vstack', { alignment: 'leading', spacing: family === 'large' ? 11 : 6, ...fill }, [heading, ...stories.slice(0, family === 'large' ? 9 : 5).map(row), spacer]);
    url = 'https://news.ycombinator.com';
  }
  return { node, containerBackground, url, refreshInterval: 60 };
}
