import { addDays, keyOf } from './planner-dates.js';

// If a file names an IANA zone without embedding VTIMEZONE, resolve it with Intl.
// Do not silently treat a foreign time as local when its zone is unknown.
function instant(value, tzid) {
  if (!tzid || value.zone.tzid !== 'floating') return value.toJSDate();
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone:tzid, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23',
  });
  const wall = Date.UTC(value.year,value.month-1,value.day,value.hour,value.minute,value.second);
  let guess = wall;
  for (let attempt=0; attempt<3; attempt++) {
    const p = Object.fromEntries(fmt.formatToParts(guess).map(part=>[part.type,part.value]));
    const drift = wall-Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);
    if (!drift) return new Date(guess);
    guess += drift;
  }
  throw new Error('Invalid local time');
}

function convert(ICAL, component) {
  const event = new ICAL.Event(component, {exceptions:[]});
  if (event.isRecurring() || event.isRecurrenceException() ||
      component.getFirstPropertyValue('status') === 'CANCELLED') return;
  const title = (event.summary || '').trim();
  const start = event.startDate;
  if (!title || title.length > 160 || !start || start.year < 1900 || start.year > 9999) return;
  const details = [event.location,event.description].filter(Boolean).join('\n');
  if (details.length>5000) return;
  let date, time='', end='';
  if (start.isDate) {
    date = start.toString();
    if (!event.endDate.isDate || event.endDate.toString() !== addDays(date,1)) return;
  } else {
    const zone = key => component.getFirstProperty(key)?.getParameter('tzid');
    const from = instant(start,zone('dtstart'));
    let until;
    if (component.hasProperty('dtend')) {
      if (event.endDate.isDate) return;
      until = instant(event.endDate,zone('dtend'));
    } else {
      const seconds = event.duration.toSeconds();
      if (seconds <= 0) return;
      until = new Date(+from+seconds*1000);
    }
    date = keyOf(from);
    time = from.toTimeString().slice(0,5);
    end = until.toTimeString().slice(0,5);
    if (!Number.isFinite(+from) || !Number.isFinite(+until) || keyOf(until)!==date || end<=time) return;
  }
  return {kind:'event',date,time,end,title,details,lead:-1,snooze:0,important:false,done:false,dismissed:false};
}

export function parseCalendar(ICAL, text) {
  const calendar = new ICAL.Component(ICAL.parse(text.trim()));
  if (calendar.name!=='vcalendar' || calendar.getFirstPropertyValue('method')==='CANCEL')
    throw new Error('Expected a calendar export.');
  const events = [];
  const components = calendar.getAllSubcomponents('vevent');
  for (const component of components) {
    try {
      const item = convert(ICAL,component);
      if (item) events.push(item);
    } catch { /* Count unsupported events without discarding the rest of the calendar. */ }
  }
  return { events, skipped:components.length-events.length };
}

export function uniqueEvents(events, existing) {
  const signature = i=>JSON.stringify([i.date,i.time,i.end,i.title]);
  const seen = new Set(existing.filter(i=>i.kind==='event').map(signature));
  return events.filter(event=>{
    const key = signature(event);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
