import { alarmAt, keyOf } from './planner-dates.js';

export const views = {
  day:'Overview', pinned:'Starred', open:'Open tasks', past:'Overdue', notes:'Personal notes', done:'Completed',
};

export const finished = item => item.kind === 'task' ? item.done : item.kind === 'reminder' && item.dismissed;
const openTask = item => item.kind==='task' && !item.done;
const byDate = (a,b) => (a.date+a.time).localeCompare(b.date+b.time);
const priority = (a,b) => Number(!!b.important)-Number(!!a.important) || byDate(a,b);

// Bring forward unfinished work once, even when it's starred, late and has an alarm.
export function overview({rows, studio, selected, scope='', mode='day', now=Date.now()}) {
  const today = keyOf(new Date(now));
  const due = rows.filter(i=>alarmAt(i)<=now).sort((a,b)=>alarmAt(a)-alarmAt(b));
  const seen = new Set(due);
  const available = rows.filter(i=>(!scope || i.group===scope) && !seen.has(i));
  const sections = [];
  function include(key, items, more) {
    const list = items.filter(i=>!seen.has(i));
    for (const i of list) seen.add(i);
    if (list.length) sections.push({key, items:list, more});
  }
  if (mode!=='day') {
    const filters = {
      open:openTask, past:i=>openTask(i) && i.date<today,
      pinned:i=>i.important && !finished(i), notes:i=>i.kind==='note', done:finished,
    };
    const items = available.filter(filters[mode]);
    include(mode,items.sort(['notes','done'].includes(mode) ? (a,b)=>byDate(b,a) : priority));
    return {due, sections};
  }
  const here = selected===today;
  const work = [];
  if (!scope) {
    const writing = studio.find(i=>i.kind==='editor') || studio.find(i=>i.kind==='draft');
    if (writing) work.push(writing);
  }
  const pinned = available.filter(i=>i.important && !finished(i)).sort(byDate);
  const late = here ? available.filter(i=>openTask(i) && i.date<today && !i.important).sort(byDate) : [];
  const unread = scope ? [] : studio.filter(i=>i.kind==='message' && !i.read);
  work.push(...pinned, ...unread.slice(0,2), ...late.slice(0,3));
  include('focus',work,{messages:unread.length-2, late:late.length-3});
  const day = available.filter(i=>i.date===selected && !finished(i));
  include('day',day.sort((a,b)=>Number(!a.time)-Number(!b.time) || byDate(a,b)));
  include('finished',available.filter(i=>i.date===selected && finished(i)));
  if (here) {
    const next = available.filter(i=>!seen.has(i) && !finished(i) && i.kind!=='note' && i.date>today).sort(byDate);
    // Keep a run of repeats from occupying every upcoming slot. The full list keeps all copies.
    const series = new Set([...seen].filter(i=>!finished(i)).map(i=>i.series).filter(Boolean));
    const upcoming = [];
    for (const item of next) {
      if (item.series && series.has(item.series)) continue;
      if (item.series) series.add(item.series);
      upcoming.push(item);
      if (upcoming.length===3) break;
    }
    include('next',upcoming);
  }
  return {due, sections};
}

// Personal follow-ups point back to their source. Never copy message or writing bodies into a task.
export function resolveSource(ref, entries) {
  if (!ref) return;
  const exact = entries.find(i=>i.kind===ref.kind && i.id===ref.id);
  if (exact) return exact;
  if (ref.kind==='draft') return entries.find(i=>i.kind==='published' && i.id===ref.id);
}

export function searchAll(query, rows, studio, links) {
  const current = studio.find(i=>i.kind==='editor')?.original;
  const sources = studio.filter(i=>!(current && current.id===i.id &&
    ((current.coll==='drafts' && i.kind==='draft') || (current.coll==='notes' && i.kind==='published'))));
  const all = [...sources,...links.map(l=>({kind:'link', title:l.label, url:l.url})),...rows];
  const terms = query.trim().toLowerCase().split(/\s+/);
  return all.filter(i=>{
    const title = i.kind==='message' ? 'inbox' : i.kind==='editor' ? 'writing' : i.kind;
    const text = [title,i.title,i.details,i.group,i.date,i.url,i.isbn,i.type].join(' ').toLowerCase();
    return terms.every(term=>text.includes(term));
  });
}
