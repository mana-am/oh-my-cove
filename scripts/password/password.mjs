// Password / 生成密码: makes a strong password and copies it. It is not kept anywhere.
// Run it (▶) and choose a kind. The letters come from the device's own source of chance, made for secrets.
import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { data, device, ui } from 'cove';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

// Without 0 O 1 l I, which are easily mistaken for each other.
const SMALL = 'abcdefghijkmnopqrstuvwxyz', LARGE = 'ABCDEFGHJKLMNPQRSTUVWXYZ', DIGITS = '23456789', SIGNS = '!@#$%&*-_=+?';
const WORDS = 'apple river cloud stone piano green tiger bread ocean lemon candle forest silver window garden rocket coffee monkey pencil island butter castle dragon flower guitar hammer jacket kitten ladder magnet needle orange pepper rabbit saddle temple velvet walnut yellow zipper anchor basket cactus desert engine falcon ginger harbor igloo jungle kettle lantern meadow noodle oyster parrot quartz ribbon sailor thunder umbrella violin whistle almond beacon copper donkey ember feather glacier honey indigo jasmine koala lagoon marble nutmeg olive pebble quill raven sunset tulip urchin voyage willow yogurt zebra acorn bamboo cherry daisy eagle fossil grape hazel ivory jigsaw kayak lilac mango nectar otter panda quiver radish salmon teapot unicorn vanilla waffle'.split(' ');
const from = (list) => list[randomInt(list.length)];
function mix(length, kinds) {
  // At least one of each kind, then shuffled so that nobody can guess where they are.
  const letters = [...kinds.map(from), ...Array.from({ length: length - kinds.length }, () => from(kinds.join('')))];
  for (let i = letters.length - 1; i > 0; i--) { const j = randomInt(i + 1); [letters[i], letters[j]] = [letters[j], letters[i]]; }
  return letters.join('');
}
const kinds = [
  [say('16 位，带符号', '16 Characters with Signs'), say('大多数网站都能用', 'Good for most websites'), () => mix(16, [SMALL, LARGE, DIGITS, SIGNS])],
  [say('24 位，带符号', '24 Characters with Signs'), say('给重要的账号', 'For important accounts'), () => mix(24, [SMALL, LARGE, DIGITS, SIGNS])],
  [say('16 位，只有字母和数字', '16 Letters and Digits'), say('网站不让用符号的时候', 'When a website refuses signs'), () => mix(16, [SMALL, LARGE, DIGITS])],
  [say('六个英文单词', 'Six Words'), say('要自己记、自己打的时候', 'Easier to remember and type'), () => Array.from({ length: 6 }, () => from(WORDS)).join('-') + from(DIGITS)],
  [say('6 位数字', 'Six Digits'), say('锁屏、门锁', 'For a lock'), () => String(randomInt(1000000)).padStart(6, '0')],
];
const picked = await ui.pickFromList({ title: say('要哪种密码？', 'Which kind?'), items: kinds.map(([title, subtitle]) => ({ title, subtitle })) });
if (picked === null) process.exit(0);

for (;;) {
  const password = kinds[picked][2]();
  const answer = await ui.alert({ title: password, message: say('只显示这一次，脚本不会保存。记得存进“密码”App。', 'Shown only now and not kept. Save it in the Passwords app.'), actions: [say('拷贝', 'Copy'), say('换一个', 'Another'), say('关闭', 'Close')] });
  if (answer === 1) continue;
  if (answer === 0) {
    await data.clipboard.write({ text: password });
    await device.haptics.notification({ type: 'success' });
    await ui.toast({ text: say('已经拷贝', 'Copied'), style: 'success' });
  }
  break;
}
