// QR Code / 生成二维码: turns text, a link or your Wi-Fi into a QR code that others can scan.
// Run it (▶), choose what to make, then save or share the picture. It is made on your device; nothing is sent.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { data, device, media, ui } from 'cove';
import { qrPicture } from './qr.js';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

const kind = await ui.pickFromList({
  title: say('做什么二维码？', 'What is it for?'),
  items: [{ title: say('文字或链接', 'Text or a Link'), image: 'link' }, { title: 'Wi-Fi', subtitle: say('客人扫一下就能连上', 'Guests scan it to join'), image: 'wifi' }],
});
if (kind === null) process.exit(0);

let text;
if (kind === 0) {
  const copied = await data.clipboard.hasText() ? (await data.clipboard.read()) ?? '' : '';
  text = await ui.prompt({ title: say('二维码里写什么？', 'What should it say?'), fields: [{ placeholder: 'https://', text: copied.length <= 500 ? copied : '' }] });
} else {
  const answer = await ui.prompt({ title: say('你家的 Wi-Fi', 'Your Wi-Fi'), message: say('拿到二维码的人就能连上你的网络。', 'Anyone with the code can join your network.'), fields: [{ placeholder: say('名称', 'Name') }, { placeholder: say('密码（没有就留空）', 'Password (empty if none)'), secure: true }] });
  // These signs have a meaning of their own in a Wi-Fi code.
  const plain = (value) => value.replace(/([\\;,:"])/g, '\\$1');
  if (answer?.[0]) text = `WIFI:T:${answer[1] ? 'WPA' : 'nopass'};S:${plain(answer[0])};${answer[1] ? `P:${plain(answer[1])};` : ''};`;
}
if (!text?.trim()) process.exit(0);

let picture;
try { picture = qrPicture(text.trim()); } catch {
  await ui.toast({ text: say('太长了，放不进二维码', 'That is too long for a QR code'), style: 'warning' });
  process.exit(0);
}
const path = fileURLToPath(new URL('./qr-code.png', import.meta.url));
writeFileSync(path, picture);
await ui.quickLook({ path });
const next = await ui.alert({ title: say('二维码做好了', 'Your QR code is ready'), actions: [say('存到相册', 'Save to Photos'), say('分享', 'Share'), say('关闭', 'Close')] });
if (next === 0 && await media.photoLibrary.save({ path })) await ui.toast({ text: say('存好了', 'Saved'), style: 'success' });
if (next === 1) await device.shareSheet.share({ paths: [path] });
