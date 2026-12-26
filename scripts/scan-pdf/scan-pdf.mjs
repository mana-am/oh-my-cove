// Scan to PDF / 扫描成 PDF: scans paper with the camera and makes one PDF of the pages.
// Run it (▶) and hold the camera over the page. The PDF is made on your device; nothing is sent.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { device, media, ui } from 'cove';

const { locale = 'en' } = await device.deviceInfo.getInfo();
const chinese = locale.toLowerCase().startsWith('zh');
const say = (zh, en) => chinese ? zh : en;

/** The width, height and number of colors of a JPEG, from its header. */
function jpegInfo(data) {
  for (let i = 2; i < data.length - 9;) {
    if (data[i] !== 0xff) throw new Error('not a JPEG');
    const marker = data[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: data.readUInt16BE(i + 5), width: data.readUInt16BE(i + 7), colors: data[i + 9] };
    i += 2 + data.readUInt16BE(i + 2);
  }
  throw new Error('not a JPEG');
}

/** A PDF with one picture on each page. The pictures go in as they are, so nothing gets blurrier. */
export function makePDF(pictures) {
  const parts = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')], places = [];
  let length = parts[0].length;
  const add = (...pieces) => { for (const piece of pieces) { const data = Buffer.isBuffer(piece) ? piece : Buffer.from(piece, 'latin1'); parts.push(data); length += data.length; } };
  const object = (number, ...pieces) => { places[number] = length; add(`${number} 0 obj\n`, ...pieces, '\nendobj\n'); };
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pictures.length} /Kids [${pictures.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  pictures.forEach((data, i) => {
    const { width, height, colors } = jpegInfo(data), n = 3 + i * 3;
    // As wide as A4; the height follows the picture.
    const w = 595, h = Math.round(w * height / width), draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`;
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${n + 1} 0 R /Resources << /XObject << /P ${n + 2} 0 R >> >> >>`);
    object(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(n + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /${colors === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>\nstream\n`, data, '\nendstream');
  });
  const start = length;
  add(`xref\n0 ${places.length}\n0000000000 65535 f \n`, ...places.slice(1).map((place) => `${String(place).padStart(10, '0')} 00000 n \n`), `trailer\n<< /Size ${places.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return Buffer.concat(parts);
}

const pages = await media.scan.document();
if (!pages?.length) process.exit(0);
const now = new Date(), pad = (n) => String(n).padStart(2, '0');
const suggested = say('扫描 ', 'Scan ') + `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}.${pad(now.getMinutes())}`;
const answer = await ui.prompt({ title: say('文件叫什么？', 'Name the file'), message: say(`${pages.length} 页`, pages.length === 1 ? '1 page' : `${pages.length} pages`), fields: [{ text: suggested, placeholder: suggested }] });
const name = (answer?.trim() || suggested).replace(/[/:\\]/g, '-').replace(/^\.+/, '').slice(0, 80) || suggested;

const folder = new URL('./scans/', import.meta.url);
mkdirSync(folder, { recursive: true });
const path = fileURLToPath(folder) + name + '.pdf';
writeFileSync(path, makePDF(pages.map((page) => readFileSync(page))));
for (const page of pages) rmSync(page, { force: true }); // The pages are in the PDF now.
console.log(path);
await ui.quickLook({ path });
const next = await ui.alert({ title: say('PDF 做好了', 'The PDF is ready'), message: say('已经存在 oh-my-cove/scan-pdf/scans 里。', 'It is in oh-my-cove/scan-pdf/scans.'), actions: [say('分享', 'Share'), say('完成', 'Done')] });
if (next === 0) await device.shareSheet.share({ paths: [path] });
