// Translate / 随手翻译: translates the text you copied and copies the result. Needs iOS 26.
// Copy some text, then run this (▶). The translation is done on your device, also without the internet.
import { readFileSync } from 'node:fs';
import { ai, data, device, ui } from 'cove';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

const LANGUAGES = ['zh-Hans', 'en', 'ja', 'ko', 'fr', 'de', 'es', 'it', 'pt-BR', 'ru', 'th', 'vi'];
const names = new Intl.DisplayNames([tag], { type: 'language' });

let text = await data.clipboard.hasText() ? (await data.clipboard.read())?.trim() : '';
if (!text) text = (await ui.prompt({ title: say('翻译什么？', 'What to translate?'), fields: [{ placeholder: say('输入或粘贴文字', 'Type or paste some text') }] }))?.trim();
if (!text) process.exit(0);

// Text in your own language is translated into another one, anything else into yours.
const letters = [...text.matchAll(/\p{L}/gu)].length || 1;
const kana = /[\u3040-\u30ff]/.test(text), isChinese = !kana && [...text.matchAll(/\p{Script=Han}/gu)].length / letters > 0.3;
const own = chinese ? isChinese : code === 'en' && /^[\x00-\x7f\s\p{P}]*$/u.test(text);
let target = chinese ? (language === 'zh' ? 'zh-Hans' : 'zh-Hant') : language;
if (own) {
  const others = LANGUAGES.filter((name) => name !== target);
  const picked = await ui.pickFromList({ title: say('翻译成什么？', 'Into which language?'), items: others.map((name) => names.of(name)) });
  if (picked === null) process.exit(0);
  target = others[picked];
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
