// A small QR code maker: text in, PNG picture out. Byte mode, error correction M, versions 1 to 20.
// Written from the QR code standard, ISO/IEC 18004.
import { crc32, deflateSync } from 'node:zlib';

// For each version: check bytes in a block, blocks of the first size, their data bytes, blocks one byte longer.
const BLOCKS = [[10, 1, 16, 0], [16, 1, 28, 0], [26, 1, 44, 0], [18, 2, 32, 0], [24, 2, 43, 0], [16, 4, 27, 0], [18, 4, 31, 0], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1],
  [30, 1, 50, 4], [22, 6, 36, 2], [22, 8, 37, 1], [24, 4, 40, 5], [24, 5, 41, 5], [28, 7, 45, 3], [28, 10, 46, 1], [26, 9, 43, 4], [26, 3, 44, 11], [26, 3, 41, 13]];

// Arithmetic with bytes, as the error correction needs it.
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x > 127 ? 0x11d : 0); }
const times = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;

function checkBytes(block, count) {
  let generator = [1];
  for (let i = 0; i < count; i++) {
    const next = new Array(generator.length + 1).fill(0);
    generator.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= times(g, EXP[i]); });
    generator = next;
  }
  const rest = [...block, ...new Array(count).fill(0)];
  for (let i = 0; i < block.length; i++) { const factor = rest[i]; if (factor) generator.forEach((g, j) => { rest[i + j] ^= times(g, factor); }); }
  return rest.slice(block.length);
}

/** The version and all bytes, data and check bytes interleaved. */
function encode(text) {
  const bytes = new TextEncoder().encode(text);
  const place = BLOCKS.findIndex(([, a, size, b], i) => a * size + b * (size + 1) >= bytes.length + (i < 9 ? 2 : 3));
  if (place < 0) throw new RangeError('too long');
  const [checks, a, size, b] = BLOCKS[place], capacity = a * size + b * (size + 1);
  const bits = [];
  const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push(value >> i & 1); };
  push(4, 4); push(bytes.length, place < 9 ? 8 : 16); for (const byte of bytes) push(byte, 8);
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);
  const blocks = [];
  for (let i = 0, at = 0; i < a + b; i++) { const length = size + (i >= a ? 1 : 0); blocks.push(data.slice(at, at + length)); at += length; }
  const codes = blocks.map((block) => checkBytes(block, checks)), out = [];
  for (let i = 0; i <= size; i++) for (const block of blocks) if (i < block.length) out.push(block[i]);
  for (let i = 0; i < checks; i++) for (const code of codes) out.push(code[i]);
  return { version: place + 1, bytes: out };
}

const remainder = (value, divisor, shift) => { let rest = value << shift; const top = 32 - Math.clz32(divisor); while (32 - Math.clz32(rest) >= top) rest ^= divisor << (32 - Math.clz32(rest) - top); return rest; };
const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];

/** The code as rows of 0 and 1. */
export function qrMatrix(text) {
  const { version, bytes } = encode(text), n = version * 4 + 17;
  const cells = Array.from({ length: n }, () => new Array(n).fill(null)); // null: still free for data
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) cells[r][c] = v ? 1 : 0; };
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) {
    const ring = Math.max(Math.abs(i - 3), Math.abs(j - 3)); set(r + i, c + j, ring !== 2 && ring !== 4);
  }
  if (version > 1) {
    const count = Math.floor(version / 7) + 2, step = Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
    const places = [6, ...Array.from({ length: count - 1 }, (_, i) => n - 7 - (count - 2 - i) * step)];
    for (const r of places) for (const c of places) if (cells[r][c] === null) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  }
  for (let i = 8; i < n - 8; i++) { cells[6][i] ??= (i + 1) % 2; cells[i][6] ??= (i + 1) % 2; }
  const format = (mask) => {
    const bits = (mask << 10 | remainder(mask, 0x537, 10)) ^ 0x5412; // Level M is 00.
    for (let i = 0; i < 15; i++) {
      const v = bits >> i & 1;
      if (i < 6) set(i, 8, v); else if (i < 8) set(i + 1, 8, v); else if (i === 8) set(8, 7, v); else set(8, 14 - i, v);
      if (i < 8) set(8, n - 1 - i, v); else set(n - 15 + i, 8, v);
    }
    set(n - 8, 8, 1);
  };
  format(0);
  if (version > 6) { const bits = version << 12 | remainder(version, 0x1f25, 12); for (let i = 0; i < 18; i++) { const v = bits >> i & 1, a = Math.floor(i / 3), b = n - 11 + i % 3; set(a, b, v); set(b, a, v); } }
  const free = [];
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) { if (right === 6) right--; for (let i = 0; i < n; i++) for (const c of [right, right - 1]) { const r = up ? n - 1 - i : i; if (cells[r][c] === null) free.push([r, c]); } }
  let best;
  for (let mask = 0; mask < 8; mask++) {
    free.forEach(([r, c], i) => { cells[r][c] = (bytes[i >> 3] >> (7 - i % 8) & 1) ^ (MASKS[mask](r, c) === 0 ? 1 : 0); });
    format(mask);
    const score = penalty(cells);
    if (!best || score < best.score) best = { score, cells: cells.map((row) => [...row]) };
  }
  return best.cells;
}

/** How hard a pattern is to read: long runs, blocks, false corners and uneven black and white count against it. */
function penalty(cells) {
  const n = cells.length;
  let score = 0, dark = 0;
  for (const lines of [cells, cells.map((_, c) => cells.map((row) => row[c]))]) for (const line of lines) {
    for (const run of line.join('').match(/0+|1+/g)) if (run.length > 4) score += run.length - 2;
    score += 40 * ((`0000${line.join('')}0000`.match(/(?=1011101)(?:(?<=0000)|(?=10111010000))/g) ?? []).length);
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { dark += cells[r][c]; if (r && c && cells[r][c] === cells[r - 1][c] && cells[r][c] === cells[r][c - 1] && cells[r][c] === cells[r - 1][c - 1]) score += 3; }
  return score + Math.floor(Math.abs(dark / n / n * 20 - 10)) * 10;
}

/** The code as a PNG, black on white with the quiet edge that scanners need. */
export function qrPicture(text, least = 900) {
  const cells = qrMatrix(text), n = cells.length + 8, scale = Math.ceil(least / n), side = n * scale;
  const rows = [];
  for (let y = 0; y < side; y++) {
    const row = Buffer.alloc(side + 1, 255), line = cells[Math.floor(y / scale) - 4];
    row[0] = 0;
    if (line) for (let x = 0; x < side; x++) if (line[Math.floor(x / scale) - 4]) row[x + 1] = 0;
    rows.push(row);
  }
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(side); head.writeUInt32BE(side, 4); head[8] = 8; // 8 bits of grey
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
