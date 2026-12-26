// Breathe / 呼吸练习: a circle to breathe with, for a minute of calm.
// Run it (▶), choose a rhythm and follow the circle; the iPhone taps when it is time to change. No internet is used.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { device, ui } from 'cove';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

await ui.showWebApp({ path: fileURLToPath(new URL('./index.html', import.meta.url)), title: say('呼吸练习', 'Breathe'), backgroundColor: '#0F2A33' });
