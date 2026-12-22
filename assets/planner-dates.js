// Calendar days use local wall time, including across a change of daylight saving.
const pad = n => String(n).padStart(2, '0');
export const keyOf = d => [String(d.getFullYear()).padStart(4, '0'), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
export const dateOf = key => new Date(key + 'T12:00');
export function addDays(key, delta) {
  const d = dateOf(key);
  d.setDate(d.getDate() + delta);
  return keyOf(d);
}
export const monday = key => addDays(key, -((dateOf(key).getDay() + 6) % 7));
export function monthStart(key, step = 0) {
  const d = dateOf(key);
  d.setDate(1);
  d.setMonth(d.getMonth() + step);
  return keyOf(d);
}
export const stamp = (date, time) => new Date(date + 'T' + time).getTime();
export const alarmAt = item => {
  if (!item.time || item.done || item.dismissed || !(item.lead >= 0)) return Infinity;
  return item.snooze || stamp(item.date, item.time) - item.lead * 60000;
};

// iCalendar export for a single item, with an optional calendar alert.
const utc = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const escapeText = s => String(s).replace(/([\\,;])/g, '\\$1').replace(/\r\n|\r|\n/g, '\\n');
function fold(line) {
  let out = '', size = 0;
  const enc = new TextEncoder();
  for (const ch of line) {
    const bytes = enc.encode(ch).length;
    if (size + bytes > 75) { out += '\r\n '; size = 1; }
    out += ch;
    size += bytes;
  }
  return out;
}
export function exportCalendar(item) {
  const start = stamp(item.date, item.time);
  const end = item.end ? stamp(item.date, item.end) : start + 15 * 60000;
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Personal dashboard//Planner//EN',
    'BEGIN:VEVENT','UID:' + escapeText(item.id) + '@planner.local','DTSTAMP:' + utc(Date.now()),
    'DTSTART:' + utc(start),'DTEND:' + utc(end),'SUMMARY:' + escapeText(item.title),
    'DESCRIPTION:' + escapeText(item.details)];
  if (Number.isFinite(alarmAt(item))) {
    lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:' + escapeText(item.title),
      item.snooze ? 'TRIGGER;VALUE=DATE-TIME:' + utc(item.snooze) : 'TRIGGER:-PT' + item.lead + 'M',
      'END:VALARM');
  }
  return [...lines, 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

// A bounded set of independent entries keeps later edits and deletions local.
export function occurrences(item, repeat) {
  if (repeat === 'revision' && item.kind === 'task' && item.group === 'Study') {
    return [0, 1, 7, 30].map(days => ({
      ...item,
      date: addDays(item.date, days),
      title: days ? ('Revise · ' + item.title).slice(0, 160) : item.title,
    }));
  }
  const [count, step] = repeat === 'daily' ? [7,1] : repeat === 'weekly' ? [4,7] : [1,0];
  return Array.from({length:count}, (_, index)=>({...item,date:addDays(item.date,index*step)}));
}
