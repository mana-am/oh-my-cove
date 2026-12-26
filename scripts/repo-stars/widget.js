// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// repo-stars.mjs puts two lines above this code: SETTINGS (the repository) and LANGUAGE.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const GOLD = '#D99A00|#FFCB47';
const short = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e5 ? `${Math.round(n / 1e3)}k` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}k` : n.toLocaleString(LANGUAGE.tag);
function ago(date) {
  const hours = (Date.now() - new Date(date)) / 3600000;
  if (hours < 1) return say('刚刚', 'just now');
  if (hours < 24) return say('{0} 小时前', '{0}h ago', Math.floor(hours));
  return say('{0} 天前', '{0}d ago', Math.floor(hours / 24));
}

async function renderWidget(family) {
  const containerBackground = '#FFFFFF|#0D1117', url = `https://github.com/${SETTINGS.repository}`;
  const [owner, name] = SETTINGS.repository.split('/');
  let repo, missing;
  try {
    const answer = await fetch(`https://api.github.com/repos/${SETTINGS.repository}`);
    missing = answer.status === 404;
    if (answer.ok) repo = await answer.json();
  } catch {}
  if (!repo) {
    const message = missing ? say('找不到这个仓库，或者它不公开', 'There is no such public repository') : say('现在读不到 GitHub，稍后会再试。', 'GitHub could not be read. It will try again.');
    return { node: family.startsWith('accessory') ? text(message, { size: 12 }) : stack('vstack', { alignment: 'leading', spacing: 4, ...fill }, [text(name, { size: 14, weight: 'semibold', lineLimit: 1 }), spacer, text(message, { size: 12, color: 'secondary' })]), containerBackground, refreshInterval: 30 };
  }
  const stars = short(repo.stargazers_count);
  let node;
  if (family === 'accessoryInline') node = text(`★ ${stars} ${name}`);
  else if (family === 'accessoryCircular') node = stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [symbol('star.fill', 13), text(stars, { size: 14, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.6 })])]);
  else if (family === 'accessoryRectangular') node = stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(name, { size: 13, lineLimit: 1 }), text(`★ ${stars}`, { size: 21, weight: 'bold', design: 'rounded' })]);
  else {
    const small = family === 'small';
    const fact = (icon, value) => stack('hstack', { spacing: 4 }, [symbol(icon, 11, 'secondary'), text(value, { size: 12, weight: 'medium', lineLimit: 1 })]);
    const title = stack('vstack', { alignment: 'leading', spacing: 0 }, [text(owner, { size: 11, color: 'secondary', lineLimit: 1 }), text(name, { size: small ? 15 : 18, weight: 'bold', lineLimit: 1, minimumScaleFactor: 0.6 })]);
    const count = stack('hstack', { spacing: 6 }, [symbol('star.fill', small ? 20 : 26, GOLD), text(stars, { size: small ? 29 : 40, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.6 })]);
    const facts = stack('hstack', { spacing: small ? 10 : 16 }, [fact('tuningfork', short(repo.forks_count)), fact('smallcircle.filled.circle', short(repo.open_issues_count)), !small && fact('clock', ago(repo.pushed_at)), !small && repo.language && fact('chevron.left.forwardslash.chevron.right', repo.language)]);
    node = stack('vstack', { alignment: 'leading', spacing: 4, ...fill }, [title, !small && repo.description && text(repo.description, { size: 12, color: 'secondary', lineLimit: family === 'large' ? 5 : 1 }), spacer, count, facts]);
  }
  return { node, containerBackground, url, refreshInterval: 60 };
}
