// 2048: slide the tiles, add up equal ones, and get to 2048. Everything is in index.html beside this file.
// Run it (▶) to play. Your game and best score are kept on this device; it uses no internet.
import { device, ui } from 'cove';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

await ui.showWebApp({ path: './index.html', title: say('2048', '2048'), backgroundColor: '#1B1530' });
