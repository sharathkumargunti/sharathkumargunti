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

// iCalendar export including optional alerts.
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
const calDate = day => day.replaceAll('-', '');
function eventLines(item) {
  const start = stamp(item.date, item.time);
  const end = item.end ? stamp(item.date, item.end) : start + 15 * 60000;
  const dates = item.time ? ['DTSTART:' + utc(start), 'DTEND:' + utc(end)]
    : ['DTSTART;VALUE=DATE:' + calDate(item.date), 'DTEND;VALUE=DATE:' + calDate(addDays(item.date,1))];
  const lines = ['BEGIN:VEVENT','UID:' + escapeText(item.id) + '@planner.local','DTSTAMP:' + utc(Date.now()),
    ...dates,'SUMMARY:' + escapeText(item.title), 'DESCRIPTION:' + escapeText(item.details)];
  if (Number.isFinite(alarmAt(item))) {
    lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:' + escapeText(item.title),
      item.snooze ? 'TRIGGER;VALUE=DATE-TIME:' + utc(item.snooze) : 'TRIGGER:-PT' + item.lead + 'M',
      'END:VALARM');
  }
  return [...lines,'END:VEVENT'];
}

export function exportCalendar(items) {
  const events = Array.isArray(items) ? items : [items];
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Personal dashboard//Planner//EN',
    ...events.flatMap(eventLines),'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

// Repeats are independent so editing or removing one never changes other dates.
export function occurrences(item, repeat, offsets = '') {
  let days = [0];
  if (repeat === 'custom') {
    const values = offsets.split(',').map(s=>s.trim());
    if (values.length>30 || values.some(s=>!/^\d{1,4}$/.test(s) || Number(s)<1 || Number(s)>3650))
      throw new Error('Enter up to 30 day offsets between 1 and 3650, separated by commas.');
    days.push(...new Set(values.map(Number).sort((a,b)=>a-b)));
  } else if (repeat === 'daily') days = [0,1,2,3,4,5,6];
  else if (repeat === 'weekly') days = [0,7,14,21];
  return days.map(delta=>{
    const date = addDays(item.date,delta);
    if (date.length !== 10) throw new Error('Choose an earlier date for these repeats.');
    return {...item,date};
  });
}
