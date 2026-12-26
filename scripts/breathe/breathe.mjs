// Breathe / 呼吸练习: a circle to breathe with, for a minute of calm.
// Run it (▶), choose a rhythm and follow the circle; the iPhone taps when it is time to change. No internet is used.
import { device, ui } from 'cove';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

await ui.showWebApp({ path: './index.html', title: say('呼吸练习', 'Breathe'), backgroundColor: '#0F2A33' });
