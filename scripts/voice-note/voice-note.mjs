// Voice Note / 说话记事: say what is on your mind and it is written down with the time.
// Run it (▶) and speak for up to a minute; it stops two seconds after you do. The notes are in notes.md beside this file.
// iOS may send the sound to Apple to turn it into text; Cove sends it nowhere else.
import { appendFileSync } from 'node:fs';
import { data, device, media, ui } from 'cove';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

if (!await media.speech.requestPermission()) {
  await ui.toast({ text: say('没有允许语音识别', 'Speech recognition is not allowed'), description: say('可以在 设置 › Cove 里打开。', 'Allow it in Settings › Cove.'), style: 'warning' });
  process.exit(0);
}
await device.haptics.impact({ style: 'medium' });
await ui.showHUD({ status: 'progress', title: say('请说…', 'Speak now…'), message: say('说完停两秒就好', 'Pause for two seconds to finish'), icon: 'mic.fill' });
let heard = '';
try { heard = (await media.speech.listen({ duration: 60 })).trim(); } finally { await ui.hideHUD(); }
if (!heard) { await ui.toast({ text: say('没有听到声音', 'Nothing was heard'), style: 'warning' }); process.exit(0); }

const text = (await ui.prompt({ title: say('记下来？', 'Keep this?'), fields: [{ text: heard }], okTitle: say('记下', 'Keep') }))?.trim();
if (!text) process.exit(0);
const when = new Date().toLocaleString(chinese ? 'zh-CN' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
appendFileSync(new URL('./notes.md', import.meta.url), `- **${when}** ${text}\n`);
await data.clipboard.write({ text });
await device.haptics.notification({ type: 'success' });
await ui.toast({ text: say('记好了，也拷贝了一份', 'Kept, and copied'), style: 'success' });
console.log(text);
