// Photo Sticker / 照片变贴纸: cuts out the person, pet or thing in a photo and gives it a white edge, like a sticker.
// Run it (▶) and choose a photo or take one. It works on your device; the photo is not sent anywhere.
import { readFileSync } from 'node:fs';
import { data, device, media, ui } from 'cove';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

if (!await media.sticker.isAvailable()) {
  await ui.toast({ text: say('这台设备做不了贴纸', 'This device cannot make stickers'), style: 'warning' });
  process.exit(0);
}
const EDGES = [[say('白色', 'White'), '#FFFFFF'], [say('黑色', 'Black'), '#111111'], [say('黄色', 'Yellow'), '#FFD54A'], [say('粉色', 'Pink'), '#FF8FB3'], [say('不要描边', 'No Edge'), null]];
const picked = await ui.pickFromList({ title: say('描边用什么颜色？', 'Which color for the edge?'), items: EDGES.map(([title, color]) => ({ title, image: color ? 'circle.fill' : 'circle.dashed' })), selected: [0] });
if (picked === null) process.exit(0);
const color = EDGES[picked][1];
const sticker = await media.sticker.create(color ? { strokeColor: color } : { strokeWidth: 0 });
if (!sticker) { console.log(say('没有做成。换一张主体清楚的照片试试。', 'No sticker was made. Try a photo with one clear subject.')); process.exit(0); }

const actions = [say('拷贝', 'Copy'), say('存到相册', 'Save to Photos'), say('分享', 'Share')];
const next = await ui.alert({ title: say('贴纸做好了', 'Your sticker is ready'), message: say('拷贝以后，可以直接粘贴到聊天里。', 'Copy it and paste it into a chat.'), actions: [...actions, say('关闭', 'Close')] });
if (next === 0) await data.clipboard.writeImage({ path: sticker.path });
if (next === 1) await media.photoLibrary.save({ path: sticker.path });
if (next === 2) await device.shareSheet.share({ paths: [sticker.path] });
if (next === 0 || next === 1) await ui.toast({ text: next ? say('存好了', 'Saved') : say('已经拷贝', 'Copied'), style: 'success' });
console.log(sticker.path);
