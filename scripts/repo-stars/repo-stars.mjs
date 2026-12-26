// Repo Stars / 仓库星标: a widget with the stars, forks and open issues of a GitHub repository.
// Run it once (▶) and enter a repository, then add the "Cove Script" widget and choose "repo-stars".
// Works for public repositories, without signing in. GitHub allows 60 questions an hour, and this asks one.
import { readFileSync, writeFileSync } from 'node:fs';
import { device, extension, ui } from 'cove';

const SETTINGS_FILE = new URL('./settings.json', import.meta.url);
const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

let repository = 'mana-am/cove';
try { repository = JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')).repository; } catch {}
const answer = await ui.prompt({ title: say('哪个仓库？', 'Which repository?'), fields: [{ placeholder: 'owner/name', text: repository, keyboard: 'url' }] });
if (answer === null) process.exit(0);
repository = answer.trim().replace(/^(https:\/\/)?github\.com\//, '').replace(/(\.git)?\/?$/, '');
if (!/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(repository)) {
  console.log(say('请写成 owner/name，比如 mana-am/cove。', 'Write it as owner/name, such as mana-am/cove.'));
  process.exit(1);
}
writeFileSync(SETTINGS_FILE, JSON.stringify({ repository }, null, 2) + '\n');
await extension.widget.setModule({ id: 'repo-stars', code: `const SETTINGS = ${JSON.stringify({ repository, chinese })};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “repo-stars”。', 'then touch and hold the widget › Edit Widget and choose "repo-stars".'));
