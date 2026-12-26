// Focus Timer / 专注计时: counts down on the Lock Screen and in the Dynamic Island, and tells you when time is up.
// Run it (▶) and choose how long. You can leave Cove and lock the iPhone: iOS keeps counting.
// Run it again while it counts to stop early. Asks to send notifications, for the message at the end.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const STATE_FILE = new URL('./timer.json', import.meta.url);
const NOTICE = 'focus-timer';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

let running;
try { running = JSON.parse(readFileSync(STATE_FILE, 'utf8')); } catch {}
if (running) {
  const left = Math.ceil((new Date(running.end) - Date.now()) / 60000);
  if (left > 0) {
    const answer = await ui.alert({ title: say(`还有 ${left} 分钟`, `${left} min left`), message: running.what, actions: [say('继续专注', 'Keep Going'), say('提前结束', 'Stop Now')] });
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
  items: lengths.map((n) => ({ title: say(`${n} 分钟`, `${n} minutes`), subtitle: n === 25 ? say('番茄钟', 'Pomodoro') : n === 5 ? say('休息一下', 'A short break') : '', image: n === 5 ? 'cup.and.saucer' : 'timer' })),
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
    body: rest ? say('准备好就继续吧。', 'Carry on when you are ready.') : say(`专注了 ${minutes} 分钟。`, `You focused for ${minutes} minutes.`),
  });
}
let id;
try {
  id = await extension.liveActivity.start({ title: what, detail: say(`${minutes} 分钟`, `${minutes} minutes`), icon: rest ? 'cup.and.saucer.fill' : 'timer', color: rest ? '#35B37E' : '#F2603C', endDate: end });
} catch (error) {
  console.log(say('锁屏倒计时没能显示：', 'The Lock Screen countdown could not be shown:'), String(error.message ?? error));
}
if (id) writeFileSync(STATE_FILE, JSON.stringify({ id, end, what }) + '\n');
await device.haptics.notification({ type: 'success' });
console.log(say(`开始了，${minutes} 分钟后${allowed ? '提醒你' : '结束（没有允许通知，到点不会提醒）'}。锁上手机也行。`, `Started: ${minutes} minutes${allowed ? '' : ' (notifications are off, so there is no message at the end)'}. You can lock your iPhone.`));
