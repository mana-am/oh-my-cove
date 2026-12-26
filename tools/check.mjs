// Checks every script folder, then makes index.json (what Cove reads) and the table in README.md.
//   node tools/check.mjs          fails when something is wrong or not up to date
//   node tools/check.mjs --write  updates index.json and README.md
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write');
const KINDS = ['widget', 'script', 'app'];
const CATEGORIES = { life: 'Everyday | 生活', productivity: 'Productivity | 效率', developer: 'Developer | 开发', fun: 'Fun | 趣味' };
const PERMISSIONS = ['calendar', 'reminders', 'contacts', 'photos', 'camera', 'microphone', 'speech', 'location', 'motion', 'health', 'bluetooth', 'notifications'];
const SOURCE = /\.(mjs|js|ts|tsx|jsx|py|sh|rb|php|json|md|txt|css|html)$/;
const MAX_FILE = 256 * 1024;
const MAX_FILES = 40;
const MAX_PICTURE = 400 * 1024;
const MAX_PICTURES = 6; // in each language
const FIELDS = ['version', 'updated', 'name', 'summary', 'about', 'usage', 'changes', 'author', 'icon', 'color', 'category', 'featured', 'main', 'kind', 'minimumCove', 'permissions', 'network'];
const SECRETS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\b(ghp|gho|ghs|ghu)_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/, 'a GitHub token'],
  [/\bsk-[A-Za-z0-9_-]{20,}/, 'an API key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS key'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'a Google key'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, 'a Slack token'],
  [/(password|passwd|secret|api_?key|token)["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i, 'what looks like a password or key'],
  [/\/Users\/(?!name\b|you\b)[A-Za-z0-9._-]+\//, 'a path with a user name'],
];

const problems = [];
const problem = (where, text) => problems.push(`${where}: ${text}`);

function files(folder, prefix = '') {
  return readdirSync(path.join(folder, prefix)).sort().flatMap((name) => {
    const relative = path.posix.join(prefix, name);
    if (name === '.DS_Store' || relative === 'settings.json') return [];
    const info = lstatSync(path.join(folder, relative));
    if (info.isSymbolicLink()) { problem(folder, `${relative} is a link`); return []; }
    return info.isDirectory() ? files(folder, relative) : [relative];
  });
}

const scripts = [];
for (const id of readdirSync(path.join(ROOT, 'scripts')).sort()) {
  if (id === '.DS_Store') continue;
  const folder = path.join(ROOT, 'scripts', id);
  const at = `scripts/${id}`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 40) problem(at, 'the folder name must be lowercase letters, digits and dashes');
  let info;
  try { info = JSON.parse(readFileSync(path.join(folder, 'script.json'), 'utf8')); } catch (error) { problem(at, `script.json: ${error.message}`); continue; }
  for (const key of Object.keys(info)) if (!FIELDS.includes(key)) problem(at, `script.json: unknown field ${key}`);
  if (!/^\d+\.\d+\.\d+$/.test(info.version ?? '')) problem(at, 'version must look like 1.0.0');
  for (const key of ['name', 'summary']) {
    const limit = key === 'name' ? 40 : 200;
    if (!info[key]?.en) problem(at, `${key}.en is missing`);
    for (const [language, text] of Object.entries(info[key] ?? {})) if (typeof text !== 'string' || !text.trim() || text.length > limit) problem(at, `${key}.${language} must be 1 to ${limit} characters`);
  }
  if (!/^\d{4}-\d\d-\d\d$/.test(info.updated ?? '')) problem(at, 'updated must be a day such as 2026-12-26');
  for (const key of ['about', 'changes']) for (const [language, text] of Object.entries(info[key] ?? {})) if (typeof text !== 'string' || !text.trim() || text.length > 800) problem(at, `${key}.${language} must be 1 to 800 characters`);
  for (const [language, steps] of Object.entries(info.usage ?? {})) if (!Array.isArray(steps) || !steps.length || steps.length > 6 || steps.some((step) => typeof step !== 'string' || !step.trim() || step.length > 200)) problem(at, `usage.${language} must be 1 to 6 steps of at most 200 characters`);
  for (const key of ['about', 'usage', 'changes']) if (info[key] && !info[key].en) problem(at, `${key}.en is missing`);
  if (!Object.hasOwn(CATEGORIES, info.category ?? '')) problem(at, `category must be one of ${Object.keys(CATEGORIES).join(', ')}`);
  if (info.featured !== undefined && info.featured !== true) problem(at, 'featured can only be true');
  if (!/^[A-Za-z0-9-]{1,39}$/.test(info.author ?? '')) problem(at, 'author must be a GitHub name');
  if (!/^[a-z0-9.]{1,60}$/.test(info.icon ?? '')) problem(at, 'icon must be an SF Symbol name');
  if (!/^#[0-9A-Fa-f]{6}$/.test(info.color ?? '')) problem(at, 'color must look like #2E9E6B');
  if (!KINDS.includes(info.kind)) problem(at, `kind must be one of ${KINDS.join(', ')}`);
  if (!/^\d+\.\d+(\.\d+)?$/.test(info.minimumCove ?? '')) problem(at, 'minimumCove must look like 2.60');
  if (!Array.isArray(info.permissions) || info.permissions.some((p) => !PERMISSIONS.includes(p))) problem(at, `permissions may hold ${PERMISSIONS.join(', ')}`);
  if (!Array.isArray(info.network) || info.network.some((h) => !/^[a-z0-9.-]+\.[a-z]+$/.test(h))) problem(at, 'network must be a list of server names');

  const all = files(folder);
  if (!all.includes('preview.png')) problem(at, 'preview.png is missing');
  if (!all.includes(info.main)) problem(at, `main: there is no ${info.main}`);
  // The terminal can be in any folder when a script is run from its page.
  else if (/\bpath:\s*['"`]\.{0,2}\/?[^/'"`]*['"`]/.test(readFileSync(path.join(folder, info.main), 'utf8'))) {
    problem(at, `${info.main}: give files next to the script as fileURLToPath(new URL('./name', import.meta.url)); './name' is looked for in the folder the terminal is in`);
  }
  // previews/en-1.jpg, previews/zh-1.jpg, ...: more pictures for the script's page.
  const pictures = all.filter((name) => name.startsWith('previews/'));
  const gallery = {};
  for (const name of pictures.sort()) {
    const language = /^previews\/([a-z]{2,3})-\d\.(png|jpg)$/.exec(name)?.[1];
    if (!language) { problem(at, `${name}: name pictures like previews/en-1.jpg`); continue; }
    const data = readFileSync(path.join(folder, name));
    const png = data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])), jpg = data[0] === 0xff && data[1] === 0xd8;
    if (name.endsWith('.png') ? !png : !jpg) problem(at, `${name} is not the kind of picture its name says`);
    if (data.length > MAX_PICTURE) problem(at, `${name} is larger than ${MAX_PICTURE / 1024} KB`);
    (gallery[language] ??= []).push({ path: name, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
  }
  for (const [language, list] of Object.entries(gallery)) if (list.length > MAX_PICTURES) problem(at, `more than ${MAX_PICTURES} pictures for ${language}`);
  if (pictures.length && !gallery.en) problem(at, 'previews: there are none for en');
  const shipped = all.filter((name) => !['script.json', 'preview.png', 'README.md'].includes(name) && !pictures.includes(name));
  if (shipped.length > MAX_FILES) problem(at, `more than ${MAX_FILES} files`);
  const list = shipped.map((name) => {
    const data = readFileSync(path.join(folder, name));
    if (!/^[A-Za-z0-9._/-]+$/.test(name)) problem(at, `${name}: use letters, digits, dots and dashes in file names`);
    if (!SOURCE.test(name)) problem(at, `${name}: only source and text files`);
    if (data.length > MAX_FILE) problem(at, `${name} is larger than ${MAX_FILE / 1024} KB`);
    const text = data.toString('utf8');
    if (text.includes('\uFFFD')) problem(at, `${name} is not UTF-8 text`);
    if (/\.(mjs|js|ts|tsx|jsx|py)$/.test(name) && text.split('\n').some((line) => line.length > 1000)) problem(at, `${name} has very long lines: minified code cannot be reviewed`);
    // Every server in the code is named in script.json, so people see it before they install.
    for (const [, host] of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) if (!(info.network ?? []).includes(host.toLowerCase())) problem(at, `${name} names ${host}, which is not in network`);
    return { path: name, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
  });
  for (const name of all.filter((n) => SOURCE.test(n))) {
    const text = readFileSync(path.join(folder, name), 'utf8');
    for (const [pattern, what] of SECRETS) if (pattern.test(text)) problem(at, `${name} has ${what}`);
  }
  // languages.json: { language: { English text: translation } }. Every {0} of the English must be there.
  if (all.includes('languages.json')) {
    let tables = {};
    try { tables = JSON.parse(readFileSync(path.join(folder, 'languages.json'), 'utf8')); } catch (error) { problem(at, `languages.json: ${error.message}`); }
    const holes = (value) => [...new Set(value.match(/\{\d\}/g) ?? [])].sort().join();
    for (const [language, table] of Object.entries(tables)) for (const [english, value] of Object.entries(table)) if (typeof value !== 'string' || holes(value) !== holes(english)) problem(at, `languages.json: ${language}: ${english}`);
  }
  const preview = all.includes('preview.png') ? readFileSync(path.join(folder, 'preview.png')) : Buffer.alloc(0);
  if (preview.length > 1024 * 1024) problem(at, 'preview.png is larger than 1 MB');
  scripts.push({ id, ...info, preview: { bytes: preview.length, sha256: createHash('sha256').update(preview).digest('hex') }, ...(pictures.length ? { gallery } : {}), files: list });
}

// The texts in other languages: text/<language>.json, { id: { name, summary, about, usage, changes } }.
const languages = {};
const textFolder = path.join(ROOT, 'text');
for (const name of existsSync(textFolder) ? readdirSync(textFolder).filter((n) => n !== '.DS_Store').sort() : []) {
  const at = `text/${name}`, language = /^([A-Za-z]{2,3}(-[A-Za-z]{2,4})?)\.json$/.exec(name)?.[1];
  if (!language) { problem(at, 'name it by its language, such as ja.json'); continue; }
  const data = readFileSync(path.join(textFolder, name));
  let words = {};
  try { words = JSON.parse(data); } catch (error) { problem(at, error.message); }
  for (const [id, fields] of Object.entries(words)) for (const [field, value] of Object.entries(fields)) {
    if (field === 'usage' ? !Array.isArray(value) || value.some((step) => typeof step !== 'string') : !['name', 'summary', 'about', 'changes'].includes(field) || typeof value !== 'string') problem(at, `${id}.${field} is not a text`);
  }
  languages[language] = { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
}

// The revision goes up with every change, so that an app knows an old copy of the list when it gets one.
const indexPath = path.join(ROOT, 'index.json');
let before = {};
try { before = JSON.parse(readFileSync(indexPath, 'utf8')); } catch {}
const changed = JSON.stringify([before.languages, before.scripts]) !== JSON.stringify([languages, scripts]);
const index = JSON.stringify({ schema: 1, revision: (before.revision ?? 0) + (changed || !before.revision ? 1 : 0), languages, scripts }, null, 2) + '\n';
const entry = (s) => [
  `### ${s.name.en}${s.name.zh ? ` | ${s.name.zh}` : ''}`, '',
  s.summary.en, '', ...(s.summary.zh ? [s.summary.zh, ''] : []),
  `<img src="scripts/${s.id}/preview.png" alt="${s.name.en}" width="420">`, '',
  `[Source · 源码](scripts/${s.id}) · ${s.version} · ${s.author}`, '',
].join('\n');
const table = Object.entries(CATEGORIES).map(([key, title]) => {
  const list = scripts.filter((s) => s.category === key);
  return list.length ? [`## ${title}`, '', ...list.map(entry)].join('\n') : '';
}).filter(Boolean).join('\n');
const readmePath = path.join(ROOT, 'README.md');
const readme = readFileSync(readmePath, 'utf8');
const nextReadme = readme.replace(/<!-- scripts:start -->[\s\S]*<!-- scripts:end -->/, () => `<!-- scripts:start -->\n${table}\n<!-- scripts:end -->`);
if (!problems.length) {
  if (WRITE) { writeFileSync(indexPath, index); writeFileSync(readmePath, nextReadme); }
  else if (!existsSync(indexPath) || readFileSync(indexPath, 'utf8') !== index || nextReadme !== readme) problem('index.json / README.md', 'not up to date: run node tools/check.mjs --write');
}
for (const text of problems) console.error(`✗ ${text}`);
if (problems.length) process.exit(1);
console.log(`✓ ${scripts.length} scripts`);
