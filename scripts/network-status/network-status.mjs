// Network Status / 网络状态: a widget with your public IP, its region, the response time, and which services answer.
// Run it once (▶), then add the "Cove Script" widget and choose "network-status". Its button checks again without
// opening Cove, and Cove also checks about every 30 minutes (iOS decides when). Asks for no permission.
//
// "Reachable" means the service's server answered. It does not mean your account or region may use it.
import { fileURLToPath } from 'node:url';
import { context, device, extension } from 'cove';

// Change this list as you like: a name and an https address. The widget has room for six.
const SERVICES = [
  ['ChatGPT', 'https://chatgpt.com/cdn-cgi/trace'],
  ['Claude', 'https://claude.ai/cdn-cgi/trace'],
  ['Google', 'https://www.google.com/generate_204'],
  ['YouTube', 'https://www.youtube.com/generate_204'],
  ['GitHub', 'https://github.com/robots.txt'],
];
const SHOW_IP = true; // false hides the IP address in the widget
const TIMEOUT = 8000;

const HERE = fileURLToPath(import.meta.url);
const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

/** The milliseconds until the address answered (its text too), or null when it did not. */
async function ask(url) {
  const started = performance.now();
  try {
    const answer = await fetch(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT) });
    const text = await answer.text();
    return { ms: Math.round(performance.now() - started), text, ok: answer.status < 500 };
  } catch {
    return null;
  }
}

const [trace, ...answers] = await Promise.all([ask('https://www.cloudflare.com/cdn-cgi/trace'), ...SERVICES.map(([, url]) => ask(url))]);
const field = (name) => trace?.text.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1];
const ip = field('ip');
const code = field('loc');
let region = '';
if (/^[A-Z]{2}$/.test(code ?? '') && code !== 'XX') {
  region = code;
  try { region = new Intl.DisplayNames([chinese ? 'zh-Hans' : 'en'], { type: 'region' }).of(code) ?? code; } catch {}
}
const services = SERVICES.map(([name], i) => ({ name, ms: answers[i]?.ok ? answers[i].ms : null }));
const reached = services.filter((service) => service.ms !== null).length;
const online = !!trace || reached > 0;
const checkedAt = new Date().toISOString();

const GREEN = '#1F9D57|#4ADE80';
const RED = '#D64545|#F87171';
const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color) => ({ type: 'symbol', name, size, color });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const title = stack('hstack', { spacing: 5 }, [
  symbol(online ? 'checkmark.circle.fill' : 'xmark.circle.fill', 14, online ? GREEN : RED),
  text(online ? say('已联网', 'Online') : say('没有网络', 'Offline'), { size: 13, weight: 'semibold' }),
  spacer,
  { type: 'button', script: HERE, accessibilityLabel: say('重新检测', 'Check again'), children: [symbol('arrow.clockwise', 14, 'secondary')] },
]);
const address = stack('vstack', { alignment: 'leading', spacing: 1 }, [
  text(region || say('地区未知', 'Unknown region'), { size: 20, weight: 'bold', design: 'rounded', lineLimit: 1, minimumScaleFactor: 0.6 }),
  SHOW_IP && ip && text(ip, { size: 11, color: 'secondary', design: 'monospaced', lineLimit: 1, minimumScaleFactor: 0.5, privacySensitive: true }),
]);
const row = ({ name, ms }) => stack('hstack', { spacing: 6 }, [
  symbol(ms === null ? 'xmark.circle.fill' : 'checkmark.circle.fill', 12, ms === null ? RED : GREEN),
  text(name, { size: 13, weight: 'medium', lineLimit: 1 }),
  spacer,
  text(ms === null ? say('连不上', 'No answer') : `${ms} ms`, { size: 11, color: 'secondary', lineLimit: 1 }),
]);
const time = stack('hstack', { spacing: 3 }, [
  text(say('检测于', 'Checked'), { size: 10, color: 'secondary' }),
  { type: 'date', date: checkedAt, style: 'time', font: 'caption2', color: 'secondary' },
]);
const summary = text(say(`${reached}/${services.length} 个能连上`, `${reached} of ${services.length} reachable`), { size: 12, weight: 'medium' });
const speed = trace && text(say(`响应 ${trace.ms} ms`, `Response ${trace.ms} ms`), { size: 12, color: 'secondary' });

await extension.widget.set({
  id: 'network-status',
  spec: {
    containerBackground: '#FFFFFF|#1C1C1E',
    small: stack('vstack', { alignment: 'leading', spacing: 4, ...fill }, [title, spacer, address, summary, speed, time]),
    medium: stack('hstack', { spacing: 16, ...fill }, [
      stack('vstack', { alignment: 'leading', spacing: 4, ...fill }, [title, spacer, address, speed, time]),
      stack('vstack', { spacing: 7, maxWidth: 'infinity' }, services.slice(0, 6).map(row)),
    ]),
    large: stack('vstack', { alignment: 'leading', spacing: 12, ...fill }, [title, address, speed, { type: 'divider' }, ...services.slice(0, 6).map(row), spacer, time]),
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [
      text(region || say('网络状态', 'Network'), { size: 15, weight: 'bold', lineLimit: 1 }), summary, speed,
    ]),
    accessoryCircular: { type: 'gauge', value: reached, min: 0, max: services.length, label: say('网络', 'Net'), currentValueLabel: String(reached), gaugeStyle: 'circularCapacity' },
    accessoryInline: text(`${region || say('网络', 'Network')} · ${reached}/${services.length}`),
  },
  refresh: { script: HERE, minutes: 30 },
});

if (context.source !== 'widget') {
  console.log(`${region || say('地区未知', 'Unknown region')}  ${ip ?? ''}`);
  for (const { name, ms } of services) console.log(`${ms === null ? '✗' : '✓'} ${name}  ${ms === null ? say('连不上', 'no answer') : `${ms} ms`}`);
  console.log('');
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “network-status”。', 'then touch and hold the widget › Edit Widget and choose "network-status".'));
}
