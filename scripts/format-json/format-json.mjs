// Format JSON / 整理 JSON: checks the JSON you copied, lays it out neatly and copies it back.
// Copy some JSON, then run this (▶). When something is wrong it shows the line and column. Nothing is sent.
import { readFileSync } from 'node:fs';
import { data, device, ui } from 'cove';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

const text = (await data.clipboard.read())?.replace(/^\uFEFF/, '').trim();
if (!text) { await ui.toast({ text: say('剪贴板里没有文字', 'There is no text on the clipboard'), style: 'warning' }); process.exit(0); }

/** Where the first mistake is, found by reading ever longer beginnings of the text. */
function mistake(source, error) {
  const place = Number(/position (\d+)/.exec(error.message)?.[1] ?? source.length);
  const before = source.slice(0, place).split('\n');
  return { line: before.length, column: before.at(-1).length + 1, near: source.slice(Math.max(0, place - 20), place + 20).replace(/\s+/g, ' ') };
}

let value;
try {
  value = JSON.parse(text);
} catch (error) {
  const { line, column, near } = mistake(text, error);
  console.log(error.message);
  await ui.alert({ title: say('第 {0} 行第 {1} 个字符有问题', 'A mistake at line {0}, column {1}', line, column), message: `… ${near} …\n\n${say('常见的原因：多了一个逗号，用了单引号，或者名字没加引号。', 'Often it is an extra comma, single quotes, or a name without quotes.')}`, actions: [say('好', 'OK')] });
  process.exit(0);
}

// Numbers such as 12345678901234567890 are too long for JavaScript and would change without a word.
const changed = [...text.replace(/"(?:\\.|[^"\\])*"/g, '""').matchAll(/-?\d{16,}(?![\d.eE])/g)].some(([number]) => String(BigInt(number)) !== String(Number(number)) || !Number.isSafeInteger(Number(number)));
if (changed && await ui.alert({ title: say('里面有很长的数字', 'It has very long numbers'), message: say('整理以后，超过 16 位的数字末尾可能会变。', 'Numbers with more than 16 digits may end differently afterwards.'), actions: [say('还是整理', 'Go On'), say('算了', 'Stop')] }) !== 0) process.exit(0);

const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((key) => [key, sorted(v[key])])) : v;
const ways = [[say('排整齐', 'Neat'), () => JSON.stringify(value, null, 2)], [say('排整齐，名字按字母顺序', 'Neat, Names in Order'), () => JSON.stringify(sorted(value), null, 2)], [say('压成一行', 'On One Line'), () => JSON.stringify(value)]];
const count = Array.isArray(value) ? say('{0} 项', '{0} items', value.length) : value && typeof value === 'object' ? say('{0} 个名字', '{0} names', Object.keys(value).length) : typeof value;
const picked = await ui.pickFromList({ title: say('格式正确 · {0}', 'Valid · {0}', count), items: ways.map(([title]) => title) });
if (picked === null) process.exit(0);
const result = ways[picked][1]();
await data.clipboard.write({ text: result });
await device.haptics.notification({ type: 'success' });
await ui.toast({ text: say('整理好，已经拷贝', 'Done and copied'), style: 'success' });
console.log(result.length > 20000 ? result.slice(0, 20000) + '\n…' : result);
