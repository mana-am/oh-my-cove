// Translate / 随手翻译: translates the text you copied and copies the result. Needs iOS 26.
// Copy some text, then run this (▶). The translation is done on your device, also without the internet.
import { ai, data, device, ui } from 'cove';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

const LANGUAGES = [['zh-Hans', '简体中文', 'Chinese'], ['en', '英语', 'English'], ['ja', '日语', 'Japanese'], ['ko', '韩语', 'Korean'], ['fr', '法语', 'French'], ['de', '德语', 'German'], ['es', '西班牙语', 'Spanish'], ['it', '意大利语', 'Italian'], ['pt-BR', '葡萄牙语', 'Portuguese'], ['ru', '俄语', 'Russian'], ['th', '泰语', 'Thai'], ['vi', '越南语', 'Vietnamese']];

let text = await data.clipboard.hasText() ? (await data.clipboard.read())?.trim() : '';
if (!text) text = (await ui.prompt({ title: say('翻译什么？', 'What to translate?'), fields: [{ placeholder: say('输入或粘贴文字', 'Type or paste some text') }] }))?.trim();
if (!text) process.exit(0);

// Text in your own language is translated into another one, anything else into yours.
const letters = [...text.matchAll(/\p{L}/gu)].length || 1;
const kana = /[\u3040-\u30ff]/.test(text), isChinese = !kana && [...text.matchAll(/\p{Script=Han}/gu)].length / letters > 0.3;
const own = isChinese === chinese && (chinese || /^[\x00-\x7f\s\p{P}]*$/u.test(text));
let target = chinese ? 'zh-Hans' : 'en';
if (own) {
  const others = LANGUAGES.filter(([code]) => code !== target);
  const picked = await ui.pickFromList({ title: say('翻译成什么？', 'Into which language?'), items: others.map(([, zh, en]) => say(zh, en)) });
  if (picked === null) process.exit(0);
  target = others[picked][0];
}

const source = isChinese ? 'zh-Hans' : kana ? 'ja' : own ? 'en' : undefined;
let result;
await ui.showHUD({ status: 'progress', title: say('正在翻译…', 'Translating…') });
try {
  result = await ai.translate.translate({ text, target, source });
} catch (error) {
  await ui.hideHUD();
  // The languages are not on this device yet: iOS offers to download them.
  if (source && await ai.translate.prepare({ source, target }).catch(() => null) === 'installed') result = await ai.translate.translate({ text, target, source });
  else {
    await ui.alert({ title: say('这次没有翻译成', 'Not translated'), message: say('需要 iOS 26，还要先下载语言：设置 › App › 翻译 › 下载的语言。', 'This needs iOS 26 and the languages on your device: Settings › Apps › Translate › Downloaded Languages.') + `\n\n${error.message ?? error}`, actions: [say('好', 'OK')] });
    process.exit(0);
  }
} finally {
  await ui.hideHUD();
}

console.log(`${text}\n\n${result}`);
await data.clipboard.write({ text: result });
await device.haptics.notification({ type: 'success' });
await ui.alert({ title: say('译文已经拷贝', 'The translation is copied'), message: result.length > 800 ? result.slice(0, 800) + '…' : result, actions: [say('好', 'OK')] });
