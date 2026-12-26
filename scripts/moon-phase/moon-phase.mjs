// Moon Phase / 今晚月亮: a widget that draws tonight's moon.
// Run it once (▶), then add the "Cove Script" widget and choose "moon-phase".
// Asks for no permission and uses no internet: the phase is worked out from the date.
import { readFileSync } from 'node:fs';
import { device, extension } from 'cove';

const widgetCode = readFileSync(new URL('./widget.js', import.meta.url), 'utf8');

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

await extension.widget.setModule({ id: 'moon-phase', code: `const CHINESE = ${chinese};\n${widgetCode}` });

console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
console.log(say('再长按小组件 › 编辑小组件，选 “moon-phase”。', 'then touch and hold the widget › Edit Widget and choose "moon-phase".'));
