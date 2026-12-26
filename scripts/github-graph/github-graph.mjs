// GitHub Graph / GitHub 贡献图: a widget with anyone's public contribution graph and streak.
// Run it once (▶) and enter a GitHub name, then add the "Cove Script" widget and choose "github-graph".
// Run it again to change the name. No sign-in and no token: it reads the graph everyone can see on the profile page.
import { readFileSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const SETTINGS_FILE = new URL('./settings.json', import.meta.url);
const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

let user = '';
try { user = JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')).user ?? ''; } catch {}

const answer = await ui.prompt({ title: say('GitHub 用户名', 'GitHub name'), fields: [{ placeholder: 'octocat', text: user }] });
if (answer === null) process.exit(0);
user = answer.trim().replace(/^@/, '');
if (!/^[A-Za-z0-9-]{1,39}$/.test(user)) {
  console.log(say('这不像 GitHub 用户名。只有字母、数字和短横线。', 'That is not a GitHub name: only letters, digits and dashes.'));
  process.exit(1);
}

writeFileSync(SETTINGS_FILE, JSON.stringify({ user }, null, 2) + '\n');
await extension.widget.setModule({ id: 'github-graph', code: `const SETTINGS = ${JSON.stringify({ user })};\nconst LANGUAGE = ${JSON.stringify({ tag, chinese, texts })};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “github-graph”。', 'then touch and hold the widget › Edit Widget and choose "github-graph".'));
