// Voice Note / 说话记事: say what is on your mind and it is written down with the time.
// Run it (▶) and speak for up to a minute; it stops two seconds after you do. The notes are in notes.md beside this file.
// iOS may send the sound to Apple to turn it into text; Cove sends it nowhere else.
import { appendFileSync, readFileSync } from 'node:fs';
import { data, device, media, ui } from 'cove';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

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
const when = new Date().toLocaleString(tag, { dateStyle: 'medium', timeStyle: 'short' });
appendFileSync(new URL('./notes.md', import.meta.url), `- **${when}** ${text}\n`);
await data.clipboard.write({ text });
await device.haptics.notification({ type: 'success' });
await ui.toast({ text: say('记好了，也拷贝了一份', 'Kept, and copied'), style: 'success' });
console.log(text);
