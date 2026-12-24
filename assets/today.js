// Layout and wording for the dashboard's Today card.
// No DOM and no network, so every rule here can be tested in Node.
export const minutesOf = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const DAY = 24 * 60;
const POINT = 30; // an entry with no length still reserves half an hour, so neighbours don't collide
const EARLIEST = 6 * 60, LATEST = 23 * 60;

// Place one day's timed entries on an hour scale. Events with an end time are spans; the rest are points.
// `now` is minutes after midnight, or null when the card shows another day.
export function ribbonLayout(entries = [], now = null) {
  const timed = entries.filter(e => e.time).map(e => {
    const start = minutesOf(e.time);
    const span = e.kind === 'event' && !!e.end && minutesOf(e.end) > start;
    return { ...e, start, stop: span ? minutesOf(e.end) : start, span };
  }).sort((a, b) => a.start - b.start || a.stop - b.stop);

  const clock = now === null ? [] : [now];
  const first = Math.min(EARLIEST, ...timed.map(e => e.start), ...clock);
  const last = Math.max(LATEST, ...timed.map(e => Math.max(e.stop, e.start + POINT)), ...clock);
  const from = Math.floor(first / 60) * 60;
  const to = Math.min(DAY, Math.ceil(last / 60) * 60);
  const percent = minutes => (minutes - from) / (to - from) * 100;

  const lanes = []; // the minute at which each lane becomes free
  const items = timed.map(e => {
    let lane = lanes.findIndex(free => free <= e.start);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = Math.max(e.stop, e.start + POINT);
    return {
      ...e,
      lane,
      left: percent(e.start),
      width: e.span ? percent(e.stop) - percent(e.start) : 0,
      past: now !== null && (e.span ? e.stop <= now : e.start < now),
    };
  });

  const ticks = [];
  for (let at = Math.ceil(from / 180) * 180; at <= to; at += 180) ticks.push({ at, left: percent(at) });

  return { from, to, lanes: Math.max(1, lanes.length), items, ticks, now: now === null ? null : percent(now) };
}

// The entry to point at: whatever is running now, otherwise the next one to start.
export function nextUp(items, now) {
  const open = items.filter(i => !i.done);
  return open.find(i => i.span && i.start <= now && now < i.stop) || open.find(i => i.start >= now) || null;
}

export function duration(minutes) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return [h ? h + ' h' : '', m || !h ? m + ' min' : ''].filter(Boolean).join(' ');
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const sentenceList = parts => parts.length < 2
  ? parts.join('')
  : parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1);

// A short plain-English read of the day.
export function daySummary({
  tasks = 0, events = 0, reminders = 0, done = 0, late = 0,
  habitsDone = 0, habitsTotal = 0, focus = 0, isToday = true, when = 'on this day',
} = {}) {
  const items = [
    tasks && plural(tasks, 'task'),
    events && plural(events, 'event'),
    reminders && plural(reminders, 'reminder'),
  ].filter(Boolean);
  const sentences = [];
  // `when` carries its own preposition: "tomorrow", "on Friday, 25 December".
  if (items.length) sentences.push(`${sentenceList(items)} ${isToday ? 'left today' : when}.`);
  else if (!isToday) sentences.push(`Nothing planned ${when}.`);
  else sentences.push(done ? 'Everything planned for today is done.' : 'Nothing is planned for today yet.');
  if (late) sentences.push(`${plural(late, 'task')} overdue.`);
  if (isToday) {
    const progress = [
      habitsTotal && `${habitsDone} of ${plural(habitsTotal, 'habit')} checked in`,
      focus && `${duration(focus)} of focus logged`,
    ].filter(Boolean);
    if (progress.length) sentences.push(sentenceList(progress) + '.');
  }
  return sentences.join(' ');
}
