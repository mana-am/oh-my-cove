// Clean Link / 清理链接: takes the tracking codes out of the link you copied and puts the clean one back.
// Copy a link (or a message with a link in it), then run this (▶). Nothing is opened and nothing is sent.
import { readFileSync } from 'node:fs';
import { data, device, ui } from 'cove';

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

// Names that only follow you around. Anything else stays, because the page may need it.
const TRACKING = /^(utm_.+|spm|scm|pvid|fbclid|gclid|gbraid|wbraid|dclid|msclkid|yclid|twclid|ttclid|igshid|igsh|mc_cid|mc_eid|_hsenc|_hsmi|mkt_tok|vero_id|oly_(anon|enc)_id|share_(source|medium|plat|session_id|tag|times|from_module|token|id|link_id)|sharer_share_(time|id)|xsec_source|xhsshare|appuid|apptime|unique_k|from_spmid|spm_id_from|is_story_h5|bbid|ts_code|vd_source|si|ref_src|ref_url|_branch_.+)$/i;
// On these sites a few more names are for tracking only.
const MORE = [
  [/(^|\.)(taobao|tmall|jd)\.com$/, /^(ut_sk|sourceType|suid|shareurl|short_name|sp_tk|cpp|bxsign|tk|app|price|un|share_crt_v|un_site|ad_od|utparam|gx|cu)$/],
  [/(^|\.)bilibili\.com$/, /^(buvid|mid|plat_id|timestamp|up_id|from|seid|broadcast_type|is_room_feed)$/],
  [/(^|\.)(x|twitter)\.com$/, /^(s|t)$/],
  [/(^|\.)amazon\./, /^(ref_?|pd_rd_.+|pf_rd_.+|qid|sr|crid|sprefix|dib|dib_tag|psc|content-id|linkCode|tag|ascsubtag)$/],
];

export function clean(link) {
  const url = new URL(link);
  const more = MORE.filter(([site]) => site.test(url.hostname)).map(([, names]) => names);
  const removed = [...url.searchParams.keys()].filter((name) => TRACKING.test(name) || more.some((names) => names.test(name)));
  for (const name of removed) url.searchParams.delete(name);
  if (/(^|\.)amazon\./.test(url.hostname)) {
    const before = url.pathname;
    url.pathname = before.replace(/\/ref=[^/]*$/, '');
    if (url.pathname !== before) removed.push('ref');
  }
  // Untouched links come back letter for letter.
  return { link: removed.length ? url.href.replace(/\?$/, '') : link, removed };
}

const copied = await data.clipboard.read();
const LINK = /https?:\/\/[^\s<>"'“”‘’（）()【】，。！？、；]+/g;
const links = copied?.match(LINK) ?? [];
if (!links.length) {
  await ui.toast({ text: say('剪贴板里没有链接', 'There is no link on the clipboard'), description: say('先拷贝一个链接，再运行。', 'Copy a link first, then run this.'), style: 'warning' });
  process.exit(0);
}

let removed = [];
const text = copied.replace(LINK, (link) => {
  try { const result = clean(link); removed.push(...result.removed); return result.link; } catch { return link; }
});
removed = [...new Set(removed)];
if (!removed.length) {
  await ui.toast({ text: say('这个链接本来就很干净', 'This link is clean already'), style: 'success' });
} else {
  await data.clipboard.write({ text });
  await device.haptics.notification({ type: 'success' });
  await ui.toast({ text: say('干净的链接已经拷贝好了', 'The clean link is copied'), description: removed.length === 1 ? say('去掉了 1 个跟踪码', '1 tracking code removed') : say('去掉了 {0} 个跟踪码', '{0} tracking codes removed', removed.length), style: 'success' });
  console.log(text);
  console.log(say('去掉了：', 'Removed:'), removed.join(', '));
}
