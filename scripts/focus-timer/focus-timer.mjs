// Focus Timer / 专注计时: counts down on the Lock Screen and in the Dynamic Island, and tells you when time is up.
// Run it (▶) and choose how long. You can leave Cove and lock the iPhone: iOS keeps counting.
// Run it again while it counts to stop early. Asks to send notifications, for the message at the end.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const STATE_FILE = new URL('./timer.json', import.meta.url);
const NOTICE = 'focus-timer';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

let running;
try { running = JSON.parse(readFileSync(STATE_FILE, 'utf8')); } catch {}
if (running) {
  const left = Math.ceil((new Date(running.end) - Date.now()) / 60000);
  if (left > 0) {
    const answer = await ui.alert({ title: say('还有 {0} 分钟', '{0} min left', left), message: running.what, actions: [say('继续专注', 'Keep Going'), say('提前结束', 'Stop Now')] });
    if (answer !== 1) process.exit(0);
    await extension.notification.remove({ id: NOTICE });
  }
  await extension.liveActivity.end({ id: running.id, dismiss: 'now' }).catch(() => {}); // It may be gone already.
  rmSync(STATE_FILE, { force: true });
  if (left > 0) { console.log(say('已经停了。', 'Stopped.')); process.exit(0); }
}

const lengths = [25, 45, 60, 15, 5];
const picked = await ui.pickFromList({
  title: say('专注多久？', 'How long?'),
  items: lengths.map((n) => ({ title: say('{0} 分钟', '{0} minutes', n), subtitle: n === 25 ? say('番茄钟', 'Pomodoro') : n === 5 ? say('休息一下', 'A short break') : '', image: n === 5 ? 'cup.and.saucer' : 'timer' })),
});
if (picked === null) process.exit(0);
const minutes = lengths[picked];
const rest = minutes === 5;
const what = rest ? say('休息', 'Break') : say('专注', 'Focus');
const end = new Date(Date.now() + minutes * 60000).toISOString();

const allowed = await extension.notification.requestPermission();
if (allowed) {
  await extension.notification.send({
    id: NOTICE, date: end,
    title: rest ? say('休息结束', 'Break is over') : say('时间到，歇一会儿', 'Time for a break'),
    body: rest ? say('准备好就继续吧。', 'Carry on when you are ready.') : say('专注了 {0} 分钟。', 'You focused for {0} minutes.', minutes),
  });
}
let id;
try {
  id = await extension.liveActivity.start({ title: what, detail: say('{0} 分钟', '{0} minutes', minutes), icon: rest ? 'cup.and.saucer.fill' : 'timer', color: rest ? '#35B37E' : '#F2603C', endDate: end });
} catch (error) {
  console.log(say('锁屏倒计时没能显示：', 'The Lock Screen countdown could not be shown:'), String(error.message ?? error));
}
if (id) writeFileSync(STATE_FILE, JSON.stringify({ id, end, what }) + '\n');
await device.haptics.notification({ type: 'success' });
console.log(allowed ? say('开始了，{0} 分钟后提醒你。锁上手机也行。', 'Started: {0} minutes. You can lock your iPhone.', minutes)
  : say('开始了，{0} 分钟后结束（没有允许通知，到点不会提醒）。锁上手机也行。', 'Started: {0} minutes (notifications are off, so there is no message at the end). You can lock your iPhone.', minutes));
