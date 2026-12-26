// GitHub Graph / GitHub 贡献图: a widget with anyone's public contribution graph and streak.
// Run it once (▶) and enter a GitHub name, then add the "Cove Script" widget and choose "github-graph".
// Run it again to change the name. No sign-in and no token: it reads the graph everyone can see on the profile page.
import { readFileSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const SETTINGS_FILE = new URL('./settings.json', import.meta.url);
const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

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
await extension.widget.setModule({ id: 'github-graph', code: `const SETTINGS = ${JSON.stringify({ user, chinese })};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “github-graph”。', 'then touch and hold the widget › Edit Widget and choose "github-graph".'));
