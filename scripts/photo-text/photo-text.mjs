// Text from a Photo / 图片取字: reads the text in a photo and copies it.
// Run it (▶). It takes the picture on the clipboard when there is one, or lets you choose a photo or use the camera.
// The text is read on your device; the picture is not sent anywhere.
import { rmSync } from 'node:fs';
import { data, device, media, ui } from 'cove';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

const sources = [];
if (await data.clipboard.hasImage()) sources.push({ title: say('刚拷贝的图片', 'The picture I copied'), image: 'doc.on.clipboard', get: () => data.clipboard.readImage() });
sources.push({ title: say('从相册选', 'Choose a photo'), image: 'photo.on.rectangle', get: async () => (await media.photoPicker.pickSingle({ type: 'image' }))?.path });
if (await media.camera.isAvailable()) sources.push({ title: say('拍一张', 'Take a photo'), image: 'camera', get: () => media.camera.takePhoto() });

const picked = await ui.pickFromList({ title: say('读哪张图片？', 'Which picture?'), items: sources.map(({ title, image }) => ({ title, image })) });
if (picked === null) process.exit(0);
const path = await sources[picked].get();
if (!path) process.exit(0);

await ui.showHUD({ status: 'progress', title: say('正在读…', 'Reading…') });
let text = '';
try {
  text = (await media.scan.text({ path })).text.trim();
} finally {
  await ui.hideHUD();
  rmSync(path, { force: true }); // Only Cove's own copy; your photo stays.
}
if (!text) {
  await ui.toast({ text: say('没有找到文字', 'No text found'), style: 'warning' });
  process.exit(0);
}

console.log(text);
const joined = text.replace(/([\u3400-\u9fff，、])\n(?=[\u3400-\u9fff])/g, '$1');
const actions = [say('拷贝', 'Copy'), ...(joined !== text ? [say('去掉换行再拷贝', 'Copy without Line Breaks')] : []), say('分享', 'Share')];
const choice = await ui.alert({ title: say(`读到 ${[...text.replace(/\s/g, '')].length} 个字`, `${text.split(/\s+/).length} words`), message: text.length > 300 ? text.slice(0, 300) + '…' : text, actions: [...actions, say('关闭', 'Close')] });
const chosen = actions[choice];
if (chosen === actions.at(-1)) {
  await device.shareSheet.share({ text });
} else if (chosen) {
  await data.clipboard.write({ text: choice === 0 ? text : joined });
  await ui.toast({ text: say('已经拷贝', 'Copied'), style: 'success' });
}
