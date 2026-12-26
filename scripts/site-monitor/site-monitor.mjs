// Site Monitor / 网站监控: a widget that watches your websites and tells you when one goes down.
// Run it once (▶) and enter the addresses, then add the "Cove Script" widget and choose "site-monitor".
// Cove checks again about every 15 minutes (iOS decides when, often later), so use it beside a real monitoring service.
// It connects only to the addresses you enter.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, ui } from 'cove';

const HERE = fileURLToPath(import.meta.url);
const STATE_FILE = new URL('./sites.json', import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

let sites = []; // [{ url, up, ms, since }]
try { sites = JSON.parse(readFileSync(STATE_FILE, 'utf8')); } catch {}
const quiet = context.source === 'widget' || process.argv[2] === 'check';
if (!quiet) {
  const answer = await ui.prompt({ title: say('盯着哪些网站？', 'Which websites?'), message: say('最多五个，不用的留空。', 'Up to five. Leave the others empty.'), fields: Array.from({ length: 5 }, (_, i) => ({ placeholder: 'example.com', text: sites[i]?.url.replace(/^https:\/\//, '').replace(/\/$/, '') ?? '', keyboard: 'url' })) });
  if (!answer) process.exit(0);
  const urls = answer.map((value) => value.trim()).filter(Boolean).flatMap((value) => {
    try { const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`); return url.hostname.includes('.') ? [url.href] : []; } catch { return []; }
  });
  sites = [...new Set(urls)].map((url) => sites.find((site) => site.url === url) ?? { url });
  if (sites.length) await extension.notification.requestPermission();
}

async function check(url) {
  const started = performance.now();
  try {
    const answer = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    await answer.body?.cancel();
    return { up: answer.status < 500, ms: Math.round(performance.now() - started), status: answer.status };
  } catch { return { up: false }; }
}
const name = (site) => new URL(site.url).hostname.replace(/^www\./, '');
const now = new Date().toISOString();
const answers = await Promise.all(sites.map(({ url }) => check(url)));
// When nothing answers at all, it is this device that is offline, not every website.
const offline = sites.length > 0 && answers.every((answer) => !answer.up) && !(await check('https://www.apple.com/library/test/success.html')).up;
if (!offline) {
  for (const [i, answer] of answers.entries()) {
    const site = sites[i], before = site.up;
    // One more try before saying that a website is down.
    const result = !answer.up && before !== false ? await check(site.url) : answer;
    if (result.up !== before) site.since = now;
    Object.assign(site, { up: result.up, ms: result.ms ?? null, status: result.status ?? null });
    if (quiet && before !== undefined && before !== result.up) {
      await extension.notification.send({ id: `site-${name(site)}`, title: result.up ? say('{0} 恢复了', '{0} is back', name(site)) : say('{0} 打不开了', '{0} is down', name(site)), body: result.status ? `HTTP ${result.status}` : say('没有回应', 'No answer'), url: site.url }).catch(() => {});
    }
  }
  writeFileSync(STATE_FILE, JSON.stringify(sites, null, 2) + '\n');
}

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const GREEN = '#1F9D57|#4ADE80', RED = '#D64545|#F87171';
const down = sites.filter((site) => site.up === false).length;
const good = !offline && !down;
const title = offline ? say('手机没有网络', 'You are offline') : !sites.length ? say('还没有网站', 'No websites') : down ? say('{0} 个打不开', '{0} down', down) : say('全部正常', 'All up');
const again = { type: 'button', script: HERE, args: ['check'], accessibilityLabel: say('重新检查', 'Check again'), children: [symbol('arrow.clockwise', 14, 'secondary')] };
const time = stack('hstack', { spacing: 3 }, [text(say('检查于', 'Checked'), { size: 10, color: 'secondary' }), { type: 'date', date: now, style: 'time', font: 'caption2', color: 'secondary' }]);
const row = (site) => stack('hstack', { spacing: 7 }, [
  { type: 'shape', kind: 'circle', fill: site.up ? GREEN : RED, width: 8, height: 8 }, text(name(site), { size: 13, weight: 'medium', lineLimit: 1, minimumScaleFactor: 0.8 }), spacer,
  text(site.up ? `${site.ms} ms` : site.status ? `HTTP ${site.status}` : say('没有回应', 'No answer'), { size: 11, color: site.up ? 'secondary' : RED, lineLimit: 1, fixedSize: true }),
]);
const head = stack('hstack', { spacing: 6 }, [symbol(good ? 'checkmark.circle.fill' : 'exclamationmark.triangle.fill', 15, good ? GREEN : RED), text(title, { size: 14, weight: 'semibold', lineLimit: 1 }), spacer, again]);
const wide = stack('vstack', { alignment: 'leading', spacing: 8, ...fill }, [head, ...sites.map(row), spacer]);

await extension.widget.set({
  id: 'site-monitor',
  spec: {
    containerBackground: '#FFFFFF|#1C1C1E',
    small: stack('vstack', { alignment: 'leading', spacing: 6, ...fill }, [stack('hstack', {}, [symbol(good ? 'checkmark.circle.fill' : 'exclamationmark.triangle.fill', 26, good ? GREEN : RED), spacer, again]), spacer, text(title, { size: 18, weight: 'bold', lineLimit: 1, minimumScaleFactor: 0.7 }), stack('hstack', { spacing: 5 }, sites.map((site) => ({ type: 'shape', kind: 'circle', fill: site.up ? GREEN : RED, width: 9, height: 9 }))), time]),
    medium: wide, large: stack('vstack', { alignment: 'leading', spacing: 8, ...fill }, [wide, time]),
    accessoryInline: text(title),
    accessoryCircular: { type: 'gauge', value: sites.length - down, min: 0, max: Math.max(1, sites.length), label: say('网站', 'Sites'), currentValueLabel: `${sites.length - down}/${sites.length}`, gaugeStyle: 'circularCapacity' },
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(title, { size: 16, weight: 'bold' }), ...sites.filter((site) => site.up === false).slice(0, 2).map((site) => text(name(site), { size: 12, lineLimit: 1 }))]),
  },
  refresh: { script: HERE, args: ['check'], minutes: 15 },
});
if (!quiet) {
  for (const site of sites) console.log(`${site.up ? '✓' : '✗'} ${name(site)}  ${site.up ? `${site.ms} ms` : site.status ?? ''}`);
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “site-monitor”。', 'then touch and hold the widget › Edit Widget and choose "site-monitor".'));
}
