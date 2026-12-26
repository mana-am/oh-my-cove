// White Noise / 白噪音: rain, waves, wind and more to work or fall asleep to, with a timer.
// Run it (▶), tap one or several sounds and set how loud each is. The sounds are made in index.html while you listen,
// so there is nothing to download and no internet is used.
import { device, ui } from 'cove';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

await ui.showWebApp({ path: './index.html', title: say('白噪音', 'White Noise'), backgroundColor: '#0E1A24' });
