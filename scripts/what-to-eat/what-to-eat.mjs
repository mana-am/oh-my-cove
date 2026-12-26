// What to Eat / 今天吃什么: a widget that decides for you. Tap the dice for another idea.
// Run it once (▶), then add the "Cove Script" widget and choose "what-to-eat". Run it again to change the list.
// Asks for no permission and uses no internet: the list is in menu.txt beside this file, one dish on each line.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { context, device, extension, ui } from 'cove';

const HERE = fileURLToPath(import.meta.url);
const MENU_FILE = new URL('./menu.txt', import.meta.url), LAST_FILE = new URL('./last.json', import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

// Different tables, different dishes: these are not translations of each other.
const EXAMPLES = [
  say('火锅', 'Pizza'), say('兰州拉面', 'Sushi'), say('黄焖鸡米饭', 'Tacos'), say('麻辣烫', 'Burger'), say('饺子', 'Ramen'), say('盖浇饭', 'Salad'), say('螺蛳粉', 'Curry'), say('寿司', 'Pasta'), say('汉堡', 'Dumplings'), say('披萨', 'Sandwich'), say('沙县小吃', 'Pho'), say('烤肉', 'Falafel'), say('酸菜鱼', 'Soup'), say('炒饭', 'Fried rice'), say('沙拉', 'Leftovers'), say('自己做饭', 'Cook something new'),
];
if (!existsSync(MENU_FILE)) writeFileSync(MENU_FILE, EXAMPLES.join('\n') + '\n');
const read = () => [...new Set(readFileSync(MENU_FILE, 'utf8').split('\n').map((line) => line.trim().slice(0, 30)).filter(Boolean))];
let menu = read();

if (context.source !== 'widget') {
  const answer = await ui.prompt({ title: say('加点什么到菜单里？', 'Add to the menu?'), message: say('现在有 {0} 样。想多加几样就用逗号隔开，不加直接点“好”。要删掉哪样，打开 menu.txt 改。', 'There are {0} ideas now. Separate several with commas, or leave it empty. To take one out, edit menu.txt.', menu.length), fields: [{ placeholder: say('比如：煲仔饭，冒菜', 'Such as: Bibimbap, Chili') }] });
  const added = (answer ?? '').split(/[,，、\n]/).map((dish) => dish.trim()).filter(Boolean);
  if (added.length) { writeFileSync(MENU_FILE, [...menu, ...added].join('\n') + '\n'); menu = read(); }
}
if (!menu.length) menu = EXAMPLES;

// Never the same dish twice in a row.
let last;
try { last = JSON.parse(readFileSync(LAST_FILE, 'utf8')); } catch {}
const choices = menu.filter((dish) => dish !== last);
const dish = choices.length ? choices[randomInt(choices.length)] : menu[0];
writeFileSync(LAST_FILE, JSON.stringify(dish) + '\n');

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const LOOKS = ['linear:topLeading-bottomTrailing:#FF8E53,#E8452C', 'linear:topLeading-bottomTrailing:#F7B733,#E8762C', 'linear:topLeading-bottomTrailing:#4CB8A4,#207A6B', 'linear:topLeading-bottomTrailing:#EE6C8A,#B93B66'];
const dice = (size, padded) => ({ type: 'button', script: HERE, accessibilityLabel: say('换一个', 'Another idea'), children: [padded
  ? stack('hstack', { spacing: 6, padding: { top: 9, bottom: 9, leading: 16, trailing: 16 }, background: '#FFFFFF33', cornerRadius: 20 }, [symbol('dice.fill', size, 'white'), text(say('换一个', 'Another'), { size: 14, weight: 'semibold', color: 'white' })])
  : symbol('dice.fill', size, 'white')] });
const question = text(say('今天吃什么？', 'What to eat?'), { size: 13, weight: 'semibold', color: 'white', opacity: 0.9, lineLimit: 1 });
const answer = (size) => text(dish, { size, weight: 'bold', design: 'rounded', color: 'white', lineLimit: 2, minimumScaleFactor: 0.5 });

await extension.widget.set({
  id: 'what-to-eat',
  spec: {
    containerBackground: LOOKS[menu.indexOf(dish) % LOOKS.length] ?? LOOKS[0],
    small: stack('vstack', { alignment: 'leading', spacing: 2, ...fill }, [question, spacer, answer(28), spacer, stack('hstack', {}, [spacer, dice(26)])]),
    medium: stack('vstack', { alignment: 'leading', spacing: 2, ...fill }, [question, spacer, answer(42), spacer, dice(17, true)]),
    accessoryInline: text(say('吃{0}', 'Eat: {0}', dish)),
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(say('今天吃', 'Today'), { size: 12 }), text(dish, { size: 20, weight: 'bold', lineLimit: 1, minimumScaleFactor: 0.6 })]),
  },
});
if (context.source !== 'widget') {
  console.log(say('今天就吃：{0}', 'Today: {0}', dish));
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “what-to-eat”。', 'then touch and hold the widget › Edit Widget and choose "what-to-eat".'));
}
