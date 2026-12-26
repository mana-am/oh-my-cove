// Today / 今天要做: a widget with the rest of today's events and the reminders that are due.
// Run it once (▶) and allow your calendars and reminders, then add the "Cove Script" widget and choose "agenda".
// Tap a circle in the widget to finish a reminder. Cove draws it again about every 30 minutes (iOS decides when).
// Nothing leaves your device.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { context, device, extension, pim } from 'cove';

const HERE = fileURLToPath(import.meta.url);

// Chinese and English are written here; the other languages are in languages.json, found by their English text.
const { locale = 'en' } = await device.deviceInfo.getInfo();
const tag = locale.replaceAll('_', '-').replace(/@.*/, ''), code = tag.split('-')[0], chinese = code === 'zh';
const language = chinese ? (/Hant|TW|HK|MO/.test(tag) ? 'zh-Hant' : 'zh') : code === 'pt' ? (tag.includes('PT') ? 'pt-PT' : 'pt-BR') : code;
const texts = JSON.parse(readFileSync(new URL('./languages.json', import.meta.url), 'utf8'))[language] ?? {};
const say = (zh, en, ...values) => (texts[en] ?? (chinese ? zh : en)).replace(/\{(\d)\}/g, (_, i) => values[i]);

// The circle of a reminder runs this script with "done" and the reminder's id.
const [action, id] = process.argv.slice(2);
if (action === 'done' && id) await pim.reminders.updateReminder({ id, completed: true }).catch((error) => console.log(String(error.message ?? error)));

const quiet = context.source === 'widget';
const allowed = quiet ? [true, true] : [await pim.calendar.requestAccess(), await pim.reminders.requestAccess()];
if (!allowed[0] && !allowed[1]) {
  console.log(say('日历和提醒事项都没有允许，没有东西可以显示。可以在 设置 › Cove 里打开。', 'Neither calendars nor reminders are allowed, so there is nothing to show. Allow them in Settings › Cove.'));
  process.exit(1);
}

const now = new Date();
const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
const [events, reminders] = await Promise.all([
  allowed[0] ? pim.calendar.getEvents({ startDate: start.toISOString(), endDate: end.toISOString(), limit: 50 }).catch(() => []) : [],
  allowed[1] ? pim.reminders.getReminders({ completed: false, dueBefore: end.toISOString(), limit: 20 }).catch(() => []) : [],
]);

const text = (value, props) => ({ type: 'text', text: String(value), ...props });
const symbol = (name, size, color, props) => ({ type: 'symbol', name, size, color, ...props });
const stack = (type, props, children) => ({ type, ...props, children: children.filter(Boolean) });
const spacer = { type: 'spacer', minLength: 0 };
const fill = { maxWidth: 'infinity', maxHeight: 'infinity', frameAlignment: 'topLeading' };

const BLUE = '#2563EB|#7AA7FF', ORANGE = '#EA7317|#FFA656';
const time = (value) => new Date(value).toLocaleTimeString(tag, { hour: 'numeric', minute: '2-digit', hour12: chinese ? false : undefined });
const coming = events.filter((event) => event.allDay || new Date(event.endDate) > now);
const items = [
  ...coming.map((event) => ({ title: event.title, when: event.allDay ? say('全天', 'All day') : time(event.startDate), order: event.allDay ? 0 : +new Date(event.startDate), event })),
  ...reminders.filter((item) => item.dueDate).map((item) => {
    // A date without a time is a day here, not midnight in London.
    const due = new Date(item.hasDueTime ? item.dueDate : `${item.dueDate.slice(0, 10)}T00:00`);
    return { title: item.title, when: due < start ? say('过期', 'Late') : item.hasDueTime ? time(due) : say('今天', 'Today'), late: due < start, order: due < start ? 1 : item.hasDueTime ? +due : 2, reminder: item };
  }),
].sort((a, b) => a.order - b.order);

// The small widget has room for the title or a word like "Today", not for both.
const row = (narrow) => (item) => stack('hstack', { spacing: 8, maxWidth: 'infinity', frameAlignment: 'leading' }, [
  item.reminder
    ? { type: 'button', script: HERE, args: ['done', item.reminder.id], accessibilityLabel: say('完成 {0}', 'Finish {0}', item.title), children: [symbol('circle', 15, item.late ? '#D64545|#F87171' : ORANGE)] }
    : stack('hstack', { width: 15 }, [{ type: 'shape', kind: 'capsule', fill: BLUE, width: 3.5, height: 15 }]),
  text(item.title, { size: 13, weight: 'medium', lineLimit: 1, privacySensitive: true }),
  spacer,
  !(narrow && item.reminder && !item.reminder.hasDueTime) && text(narrow ? item.when.replace(/:00(?= )/, '') : item.when, { size: narrow ? 10 : 11, color: item.late ? '#D64545|#F87171' : 'secondary', lineLimit: 1, fixedSize: true }),
]);
const weekday = now.toLocaleDateString(tag, { weekday: chinese ? 'short' : 'long' });
const count = items.length ? items.length === 1 ? say('1 件事', '1 thing') : say('{0} 件事', '{0} things', items.length) : say('没有安排', 'All clear');
const empty = stack('vstack', { spacing: 5, ...fill, frameAlignment: 'center' }, [symbol('checkmark.circle.fill', 26, '#1F9D57|#4ADE80'), text(say('今天没事了', 'Nothing left today'), { size: 13, color: 'secondary' })]);
const list = (most, narrow) => !items.length ? empty : stack('vstack', { alignment: 'leading', spacing: 8, ...fill }, [
  ...items.slice(0, items.length > most ? most - 1 : most).map(row(narrow)),
  items.length > most && text(say('还有 {0} 件', '{0} more', items.length - most + 1), { size: 11, color: 'secondary', paddingLeading: 23 }),
]);
const date = stack('vstack', { alignment: 'leading', spacing: 0 }, [
  text(weekday, { size: 12, weight: 'semibold', color: '#D64545|#F87171' }),
  text(now.getDate(), { size: 38, weight: 'semibold', design: 'rounded' }),
]);
const next = items.find((item) => item.event && !item.event.allDay) ?? items[0];

await extension.widget.set({
  id: 'agenda',
  spec: {
    containerBackground: '#FFFFFF|#1C1C1E',
    small: stack('vstack', { alignment: 'leading', spacing: 7, ...fill }, [
      stack('hstack', { alignment: 'firstTextBaseline', spacing: 5 }, [text(now.getDate(), { size: 22, weight: 'bold', design: 'rounded' }), text(weekday, { size: 12, weight: 'semibold', color: '#D64545|#F87171' }), spacer]), list(4, true),
    ]),
    medium: stack('hstack', { spacing: 18, ...fill }, [stack('vstack', { alignment: 'leading', ...{ maxHeight: 'infinity', frameAlignment: 'topLeading', width: 74 } }, [date, spacer, text(count, { size: 12, color: 'secondary' })]), list(5)]),
    large: stack('vstack', { alignment: 'leading', spacing: 12, ...fill }, [stack('hstack', { alignment: 'bottom' }, [date, spacer, text(count, { size: 12, color: 'secondary' })]), list(11)]),
    accessoryInline: text(next ? `${next.when} ${next.title}` : count),
    accessoryCircular: stack('zstack', {}, [{ type: 'accessoryWidgetBackground' }, stack('vstack', { spacing: 0 }, [symbol('checklist', 13), text(items.length, { size: 17, weight: 'bold', design: 'rounded' })])]),
    accessoryRectangular: stack('vstack', { alignment: 'leading', spacing: 1, maxWidth: 'infinity', frameAlignment: 'leading' }, next ? items.slice(0, 3).map((item) => text(`${item.when} ${item.title}`, { size: 13, weight: item === next ? 'bold' : 'regular', lineLimit: 1, privacySensitive: true })) : [text(count, { size: 15, weight: 'bold' })]),
  },
  refresh: { script: HERE, minutes: 30 },
});

if (!quiet) {
  for (const item of items) console.log(`${item.when}  ${item.title}`);
  console.log(count);
  console.log(say('做好了。回到桌面，长按空白处 › 编辑 › 添加小组件 › Cove › “Cove Script”，', 'Done. Touch and hold the Home Screen › Edit › Add Widget › Cove › "Cove Script",'));
  console.log(say('再长按小组件 › 编辑小组件，选 “agenda”。', 'then touch and hold the widget › Edit Widget and choose "agenda".'));
}
