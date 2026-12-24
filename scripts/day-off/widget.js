// The widget itself. It runs inside the widget, without opening Cove, each time iOS redraws it.
// day-off.mjs puts two lines above this code: SETTINGS (your answers) and CALENDAR (the holidays, saved for when
// the device is offline).

const CALENDAR_URL = 'https://calendars.icloud.com/holidays/cn_zh.ics';
const NOON = 12;

const LOOKS = {
  work: { symbol: 'briefcase.fill', background: 'linear:topLeading-bottomTrailing:#5B8DEF,#3A5BC7' },
  makeup: { symbol: 'alarm.fill', background: 'linear:topLeading-bottomTrailing:#F0785A,#C8413B' },
  off: { symbol: 'cup.and.saucer.fill', background: 'linear:topLeading-bottomTrailing:#43C59E,#1E8E6E' },
  holiday: { symbol: 'sun.max.fill', background: 'linear:topLeading-bottomTrailing:#FFB454,#F0803C' },
};

const TEXT = {
  zh: {
    today: '今天', tomorrow: '明天',
    work: '上班', makeup: '补班', off: '休息', holiday: '放假',
    week: ['日', '一', '二', '三', '四', '五', '六'],
    date: (d) => `${d.getMonth() + 1}月${d.getDate()}日 周${TEXT.zh.week[d.getDay()]}`,
    until: (name, days) => days === 1 ? `明天开始放${name}假` : `再过 ${days} 天放${name}假`,
    left: (name, days) => days === 1 ? `${name}假期最后一天` : `${name}假期还有 ${days} 天`,
    makeupFor: (name) => `${name}调休`,
    none: '暂无放假安排',
  },
  en: {
    today: 'Today', tomorrow: 'Tomorrow',
    work: 'Work', makeup: 'Make-up', off: 'Day off', holiday: 'Holiday',
    week: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    date: (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ', ' +
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate(),
    until: (name, days) => days === 1 ? `${name} starts tomorrow` : `${name} in ${days} days`,
    left: (name, days) => days === 1 ? `Last day of ${name}` : `${name}: ${days} days left`,
    makeupFor: (name) => `Make-up for ${name}`,
    none: 'No holiday announced',
  },
};

const ENGLISH_NAMES = {
  元旦: 'New Year', 春节: 'Spring Festival', 清明: 'Qingming', 清明节: 'Qingming', 劳动节: 'Labor Day',
  端午节: 'Dragon Boat', 中秋节: 'Mid-Autumn', 国庆节: 'National Day',
};

// Days are written as 2026-12-31. Noon avoids trouble where clocks change at midnight.
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dateOf = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, NOON); };
const addDays = (key, n) => { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); };
const daysBetween = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 86400000);

/** Apple's calendar → { days: { '2026-01-01': ['off', '元旦'], '2026-01-04': ['work', '元旦'] }, holidays: [{ name, start, days }] } */
function parseCalendar(text) {
  const days = {};
  const holidays = [];
  const events = text.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1);
  for (const event of events) {
    const kind = /^X-APPLE-SPECIAL-DAY:(WORK-HOLIDAY|ALTERNATE-WORKDAY)/m.exec(event)?.[1];
    const start = /^DTSTART[^:\n]*:(\d{4})(\d\d)(\d\d)/m.exec(event);
    if (!kind || !start) continue;
    const name = (/^SUMMARY[^:\n]*:(.*)$/m.exec(event)?.[1] ?? '').trim().replace(/（[^）]*）$/, '');
    const first = start.slice(1).join('-');
    const end = /^DTEND[^:\n]*:(\d{4})(\d\d)(\d\d)/m.exec(event); // the day after the last one
    const count = end ? Math.max(1, daysBetween(first, end.slice(1).join('-'))) : 1;
    for (let i = 0; i < count; i++) days[addDays(first, i)] = [kind === 'WORK-HOLIDAY' ? 'off' : 'work', name];
    if (kind === 'WORK-HOLIDAY') holidays.push({ name, start: first, days: count });
  }
  holidays.sort((a, b) => a.start.localeCompare(b.start));
  return { days, holidays };
}

/** What kind of day it is: work, makeup, off or holiday, with the holiday's name. */
function describe(key, calendar, settings) {
  const own = settings.days?.[key];
  if (own === 'work' || own === 'off') return { kind: own };
  const special = settings.holidays === false ? undefined : calendar.days[key];
  if (special) return { kind: special[0] === 'off' ? 'holiday' : 'makeup', name: special[1] };
  const weekday = dateOf(key).getDay();
  if (weekday === 0) return { kind: 'off' };
  if (weekday === 6) {
    if (settings.pattern === 'single') return { kind: 'work' };
    if (settings.pattern === 'alternate') {
      const weeks = Math.round(daysBetween(settings.workingSaturday, key) / 7);
      return { kind: weeks % 2 === 0 ? 'work' : 'off' };
    }
    return { kind: 'off' };
  }
  return { kind: 'work' };
}

function outlook(key, today, day, calendar, settings, t) {
  const nameOf = (name) => t === TEXT.en ? ENGLISH_NAMES[name] ?? name : name;
  if (settings.holidays === false) return '';
  const current = calendar.holidays.find((h) => key >= h.start && key < addDays(h.start, h.days));
  if (current) return t.left(nameOf(current.name), current.days - daysBetween(current.start, key));
  if (day.kind === 'makeup') return t.makeupFor(nameOf(day.name));
  const next = calendar.holidays.find((h) => h.start > key);
  return next ? t.until(nameOf(next.name), daysBetween(today, next.start)) : t.none;
}

/** The layout for one moment and one widget size. */
function layout(now, family, calendar, settings) {
  const t = TEXT[settings.language] ?? TEXT.en;
  const today = keyOf(now);
  // In the morning the question is about today, from noon on about tomorrow.
  const showsToday = now.getHours() < NOON;
  const key = showsToday ? today : addDays(today, 1);
  const day = describe(key, calendar, settings);
  const look = LOOKS[day.kind];
  const when = showsToday ? t.today : t.tomorrow;
  const answer = t[day.kind];
  const line = outlook(key, today, day, calendar, settings, t);
  const text = (value, props) => ({ type: 'text', text: value, ...props });
  const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });

  if (family === 'accessoryInline') return { node: text(`${when}${settings.language === 'zh' ? '' : ': '}${answer}`) };
  if (family === 'accessoryCircular') {
    return { node: stack('zstack', {}, [
      { type: 'accessoryWidgetBackground' },
      stack('vstack', { spacing: 1 }, [
        { type: 'symbol', name: look.symbol, size: 16 },
        text(answer, { size: 12, weight: 'semibold', lineLimit: 1, minimumScaleFactor: 0.6 }),
      ]),
    ]) };
  }
  if (family === 'accessoryRectangular') {
    return { node: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, [
      text(`${when} · ${t.date(dateOf(key))}`, { size: 12, color: 'secondary', lineLimit: 1, minimumScaleFactor: 0.7 }),
      stack('hstack', { spacing: 5 }, [
        { type: 'symbol', name: look.symbol, size: 16 },
        text(answer, { size: 20, weight: 'bold', design: 'rounded', lineLimit: 1 }),
      ]),
      line && text(line, { size: 12, lineLimit: 1, minimumScaleFactor: 0.7 }),
    ]) };
  }

  const main = stack('vstack', { alignment: 'leading', spacing: 2, maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'leading' }, [
    stack('hstack', { spacing: 6 }, [
      text(when, { size: 15, weight: 'semibold', color: 'white' }),
      { type: 'spacer', minLength: 0 },
      { type: 'symbol', name: look.symbol, size: 18, color: 'white', opacity: 0.85 },
    ]),
    text(t.date(dateOf(key)), { size: 12, color: 'white', opacity: 0.8, lineLimit: 1, minimumScaleFactor: 0.8 }),
    { type: 'spacer', minLength: 0 },
    text(answer, { size: 38, weight: 'bold', design: 'rounded', color: 'white', lineLimit: 1, minimumScaleFactor: 0.5 }),
    line && text(line, { size: 12, weight: 'medium', color: 'white', opacity: 0.9, lineLimit: 2, minimumScaleFactor: 0.8 }),
  ]);
  if (family === 'small') return { node: main, containerBackground: look.background };

  // Medium and larger: two weeks beside (or under) the answer, starting on Monday.
  const monday = addDays(today, -((dateOf(today).getDay() + 6) % 7));
  const weeks = family === 'medium' ? 2 : 4;
  const size = family === 'medium' ? 22 : 38;
  const cell = (k) => {
    const kind = describe(k, calendar, settings).kind;
    const rest = kind === 'off' || kind === 'holiday';
    return stack('zstack', { width: size, height: size, opacity: k < today ? 0.45 : 1 }, [
      { type: 'shape', kind: 'circle', fill: rest ? '#FFFFFF' : kind === 'makeup' ? '#00000040' : '#FFFFFF00',
        stroke: k === key ? '#FFFFFF' : '#FFFFFF00', strokeWidth: 1.5 },
      text(String(dateOf(k).getDate()), { size: size / 2, weight: k === key ? 'bold' : 'medium', color: rest ? '#1F2937' : 'white' }),
    ]);
  };
  const month = stack('vstack', { spacing: 5 }, [
    stack('hstack', { spacing: 1 }, [1, 2, 3, 4, 5, 6, 0].map((d) => text(t.week[d], { size: family === 'medium' ? 10 : 13, color: 'white', opacity: 0.7, width: size }))),
    ...Array.from({ length: weeks }, (_, w) => stack('hstack', { spacing: 1 }, Array.from({ length: 7 }, (_, d) => cell(addDays(monday, w * 7 + d))))),
  ]);
  const node = family === 'medium'
    ? stack('hstack', { spacing: 12, maxWidth: 'infinity', maxHeight: 'infinity' }, [main, month])
    : stack('vstack', { spacing: 16, maxWidth: 'infinity', maxHeight: 'infinity' }, [main, month]);
  return { node, containerBackground: look.background };
}

async function loadCalendar() {
  try {
    const answer = await fetch(CALENDAR_URL);
    const fresh = answer.ok ? parseCalendar(await answer.text()) : undefined;
    if (fresh?.holidays.length) return fresh;
  } catch {}
  return CALENDAR;
}

async function renderWidget(family) {
  const calendar = SETTINGS.holidays === false ? { days: {}, holidays: [] } : await loadCalendar();
  const now = new Date();
  // The answer changes at midnight and at noon: tell iOS the next three days now, so it switches on time by itself.
  const entries = [];
  for (let i = 0; i <= 3; i++) {
    for (const hour of [0, NOON]) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour);
      const afterSeconds = (at - now) / 1000;
      if (afterSeconds > 0) entries.push({ afterSeconds: Math.ceil(afterSeconds), ...layout(at, family, calendar, SETTINGS) });
    }
  }
  return { ...layout(now, family, calendar, SETTINGS), entries, refreshInterval: 60 };
}
