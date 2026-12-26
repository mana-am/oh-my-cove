// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const say = (zh, en, ...values) => (LANGUAGE.texts[en] ?? (LANGUAGE.chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);
const PAPER = '#FBF6EC|#1E1A15', RED = '#B3322B|#F0776C', INK = '#2B2622|#F3EDE2', SOFT = '#8B7F70|#A89C8B';
const DAY = 86400000;

// Written differently in Hong Kong, Macau and Taiwan.
const han = /Hant|TW|HK|MO/.test(LANGUAGE.tag) ? (value) => value.replace(/[腊闰龙马鸡猪]/g, (c) => ({ 腊: '臘', 闰: '閏', 龙: '龍', 马: '馬', 鸡: '雞', 猪: '豬' })[c]) : (value) => value;
const MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const DIGITS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const ANIMALS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
const YEARS = [say('', 'Year of the Rat'), say('', 'Year of the Ox'), say('', 'Year of the Tiger'), say('', 'Year of the Rabbit'), say('', 'Year of the Dragon'), say('', 'Year of the Snake'), say('', 'Year of the Horse'), say('', 'Year of the Goat'), say('', 'Year of the Monkey'), say('', 'Year of the Rooster'), say('', 'Year of the Dog'), say('', 'Year of the Pig')];
const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const TERMS = [say('春分', 'Spring Equinox'), say('清明', 'Clear and Bright'), say('谷雨', 'Grain Rain'), say('立夏', 'Start of Summer'), say('小满', 'Grain Full'), say('芒种', 'Grain in Ear'), say('夏至', 'Summer Solstice'), say('小暑', 'Minor Heat'), say('大暑', 'Major Heat'), say('立秋', 'Start of Autumn'), say('处暑', 'End of Heat'), say('白露', 'White Dew'), say('秋分', 'Autumn Equinox'), say('寒露', 'Cold Dew'), say('霜降', 'Frost Descent'), say('立冬', 'Start of Winter'), say('小雪', 'Minor Snow'), say('大雪', 'Major Snow'), say('冬至', 'Winter Solstice'), say('小寒', 'Minor Cold'), say('大寒', 'Major Cold'), say('立春', 'Start of Spring'), say('雨水', 'Rain Water'), say('惊蛰', 'Awakening of Insects')];
const FESTIVALS = { '1-1': say('春节', 'Spring Festival'), '1-15': say('元宵节', 'Lantern Festival'), '5-5': say('端午节', 'Dragon Boat'), '7-7': say('七夕', 'Qixi'), '7-15': say('中元节', 'Ghost Festival'), '8-15': say('中秋节', 'Mid-Autumn'), '9-9': say('重阳节', 'Double Ninth'), '12-8': say('腊八', 'Laba') };

// The system knows the Chinese calendar. A leap month is written with "bis" or 闰.
const chineseCalendar = new Intl.DateTimeFormat('en-u-ca-chinese', { year: 'numeric', month: 'numeric', day: 'numeric' });
function lunar(date) {
  const parts = Object.fromEntries(chineseCalendar.formatToParts(date).map((p) => [p.type, p.value]));
  const month = parseInt(parts.month, 10);
  return { year: parseInt(parts.relatedYear ?? parts.year, 10), month, day: parseInt(parts.day, 10), leap: !/^\d+$/.test(parts.month) };
}
const dayName = (n) => n === 10 ? '初十' : n === 20 ? '二十' : n === 30 ? '三十' : ['初', '十', '廿'][Math.floor(n / 10)] + DIGITS[(n % 10) - 1];
const monthName = (l) => han(`${l.leap ? '闰' : ''}${MONTHS[l.month - 1]}月`);

/** The sun's place on its yearly circle in degrees; a solar term begins at every 15th degree. */
function sun(time) {
  const T = (time / DAY + 2440587.5 - 2451545) / 36525, rad = Math.PI / 180;
  const M = (357.52911 + 35999.05029 * T) * rad;
  const centre = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const wobble = (125.04 - 1934.136 * T) * rad;
  return (((280.46646 + 36000.76983 * T + centre - 0.00569 - 0.00478 * Math.sin(wobble)) % 360) + 360) % 360;
}
const CHINA = 8 * 3600000; // Terms are dated by China's clock.
const startOf = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - CHINA;
/** The solar term that begins on this day, if one does. */
function termOf(date) {
  const start = startOf(date), a = Math.floor(sun(start) / 15), b = Math.floor(sun(start + DAY) / 15);
  return a === b ? undefined : TERMS[b % 24];
}
function festivalOf(date) {
  const l = lunar(date);
  if (l.leap) return undefined;
  const tomorrow = lunar(new Date(date.getTime() + DAY));
  if (tomorrow.month === 1 && tomorrow.day === 1) return say('除夕', 'New Year’s Eve');
  return FESTIVALS[`${l.month}-${l.day}`];
}
const noon = (date, plus) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + plus, 12);
function upcoming(now, find) {
  for (let i = 1; i < 400; i++) { const found = find(noon(now, i)); if (found) return { name: found, days: i }; }
}

function layout(now, family) {
  const today = noon(now, 0), l = lunar(today);
  const special = festivalOf(today) ?? termOf(today);
  const lunarText = LANGUAGE.chinese ? `${monthName(l)}${dayName(l.day)}` : l.leap ? say('', 'Month {0} (leap), day {1}', l.month, l.day) : say('', 'Month {0}, day {1}', l.month, l.day);
  const animal = (l.year - 4) % 12;
  const yearText = LANGUAGE.chinese ? `${STEMS[(l.year - 4) % 10]}${BRANCHES[animal]}年 · ${han(ANIMALS[animal])}` : YEARS[animal];
  const week = today.toLocaleDateString(LANGUAGE.tag, { weekday: LANGUAGE.chinese ? 'short' : 'long' });
  if (family === 'accessoryInline') return { node: text(special ? `${lunarText} · ${special}` : `${lunarText} · ${week}`) };
  if (family === 'accessoryCircular') return { node: stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [text(LANGUAGE.chinese ? monthName(l) : `M${l.month}`, { size: 11 }), text(LANGUAGE.chinese ? dayName(l.day) : l.day, { size: 15, weight: 'bold' })])]) };

  const term = upcoming(now, termOf), festival = upcoming(now, festivalOf);
  const inDays = (item) => item.days === 1 ? say('明天{0}', '{0} tomorrow', item.name) : say('{1} 天后{0}', '{0} in {1} days', item.name, item.days);
  if (family === 'accessoryRectangular') return { node: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [text(lunarText, { size: 17, weight: 'bold', lineLimit: 1, minimumScaleFactor: 0.6 }), text(yearText, { size: 12 }), text(inDays(term.days < festival.days ? term : festival), { size: 12, lineLimit: 1 })]) };

  const main = stack('vstack', { alignment: 'leading', spacing: 1, ...fill }, [
    stack('hstack', { spacing: 4 }, [text(LANGUAGE.chinese ? `${today.getMonth() + 1}月 ${week}` : week, { size: 12, weight: 'semibold', color: RED }), spacer, special && text(special, { size: 11, weight: 'semibold', color: '#FFFFFF', lineLimit: 1, minimumScaleFactor: 0.6, padding: { top: 2, bottom: 2, leading: 6, trailing: 6 }, background: '#B3322B', cornerRadius: 6 })]),
    text(today.getDate(), { size: 46, weight: 'bold', design: 'serif', color: INK }),
    spacer,
    text(lunarText, { size: LANGUAGE.chinese ? 19 : 15, weight: 'semibold', design: 'serif', color: INK, lineLimit: 1, minimumScaleFactor: 0.7 }),
    text(yearText, { size: 11, color: SOFT, lineLimit: 1 }),
  ]);
  if (family === 'small') return { node: main, containerBackground: PAPER };

  // The month beside it: every day with its lunar name, or the term or festival it is.
  const big = family === 'large', width = big ? 46 : 27;
  const first = new Date(today.getFullYear(), today.getMonth(), 1, 12);
  const lead = (first.getDay() + 6) % 7, length = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const cell = (n) => {
    if (n < 1 || n > length) return { type: 'spacer', ...{ minLength: width } };
    const date = new Date(today.getFullYear(), today.getMonth(), n, 12), here = n === today.getDate();
    const name = festivalOf(date) ?? termOf(date), d = lunar(date);
    return stack('vstack', { spacing: 0, width, height: big ? 40 : 19, background: here ? '#B3322B' : '#00000000', cornerRadius: big ? 9 : 6 }, [
      text(n, { size: big ? 16 : 11, weight: here ? 'bold' : 'medium', design: 'rounded', color: here ? '#FFFFFF' : name && !big ? RED : INK }),
      big && text(name ? LANGUAGE.chinese ? name.slice(0, 3) : '•' : LANGUAGE.chinese ? (d.day === 1 ? monthName(d) : dayName(d.day)) : d.day === 1 ? `M${d.month}` : d.day, { size: 9, color: here ? '#FFFFFF' : name ? RED : SOFT, lineLimit: 1, minimumScaleFactor: 0.7 }),
    ]);
  };
  const rows = Math.ceil((lead + length) / 7);
  const month = stack('vstack', { spacing: big ? 3 : 1 }, [
    stack('hstack', { spacing: 1 }, Array.from({ length: 7 }, (_, i) => new Date(2024, 0, i + 1, 12).toLocaleDateString(LANGUAGE.tag, { weekday: 'narrow' })).map((w) => text(w, { size: big ? 11 : 9, color: SOFT, width }))),
    ...Array.from({ length: rows }, (_, r) => stack('hstack', { spacing: 1 }, Array.from({ length: 7 }, (_, c) => { const n = r * 7 + c - lead + 1; return n < 1 || n > length ? text('', { width, height: big ? 40 : 19 }) : cell(n); }))),
  ]);
  if (!big) return { node: stack('hstack', { spacing: 10, ...fill }, [main, month]), containerBackground: PAPER };
  const heading = stack('hstack', { alignment: 'firstTextBaseline', spacing: 8 }, [
    text(say('{0}月{1}日', '{0}/{1}', today.getMonth() + 1, today.getDate()), { size: 24, weight: 'bold', design: 'serif', color: INK }),
    text(lunarText, { size: 14, color: RED, lineLimit: 1 }), spacer, text(yearText, { size: 12, color: SOFT }),
  ]);
  return { node: stack('vstack', { spacing: 8, ...fill }, [heading, month, spacer, stack('hstack', { spacing: 12 }, [text(inDays(term), { size: 12, color: SOFT }), text(inDays(festival), { size: 12, color: SOFT }), spacer])]), containerBackground: PAPER };
}

function renderWidget(family) {
  const now = new Date();
  const entries = Array.from({ length: 3 }, (_, i) => { const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1); return { afterSeconds: Math.ceil((day - now) / 1000), ...layout(day, family) }; });
  return { ...layout(now, family), entries, refreshInterval: 720 };
}
