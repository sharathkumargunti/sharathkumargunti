import { keyOf, dateOf, addDays, monday, monthStart, alarmAt, stamp, exportCalendar, occurrences } from './planner-dates.js';

const paths = {
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', check: 'm5 12 4 4 10-10',
  left: 'm15 6-6 6 6 6', right: 'm9 6 6 6-6 6',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M8 14h2m4 0h2M8 17h2',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  task: 'M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h10M8 11l4 4 9-10',
  bell: 'M5 10a7 7 0 1 1 14 0c0 4 2 5 2 7H3c0-2 2-3 2-7Zm5 10q2 2 4 0',
  note: 'M4 5q0-2 2-2h12q2 0 2 2v10l-6 6H6q-2 0-2-2ZM14 21v-6h6M8 8h8m-8 4h4',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3L7.5 14 3 9.6l6.2-.9Z',
  down: 'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',
  lock: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
};
const icon = name => `<svg class="pd-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
const kinds = { task:'Task', event:'Event', reminder:'Reminder', note:'Note' };
const groups = ['Study', 'Work', 'Personal', 'Health'];
const papers = [
  'Prelims GS', 'CSAT', 'Mains GS I', 'Mains GS II', 'Mains GS III', 'Mains GS IV',
  'Essay', 'Optional I', 'Optional II', 'Language', 'Current affairs', 'Interview',
];
const today = () => keyOf(new Date());
const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const format = (key, options) => dateOf(key).toLocaleDateString('en-GB', options);
const longDate = key => format(key, { weekday:'long', day:'numeric', month:'long', year:'numeric' });
const shortDate = key => format(key, { day:'numeric', month:'short' });
const clock = time => {
  const [h,m] = time.split(':');
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'am' : 'pm'}`;
};
const byTime = (a,b) => (a.date + a.time).localeCompare(b.date + b.time) || a.title.localeCompare(b.title);
const button = (action, name, label) => `<button type="button" class="pd-round" data-pd="${action}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
const blank = (kind, text) => `<button type="button" class="pd-empty" data-pd="new-${kind}">${icon('plus')}${text}</button>`;
const category = i => `<span class="pd-label pd-c${groups.indexOf(i.group)}">${esc(i.paper || i.group)}</span>`;
const inputOptions = arr => arr.map(s=>`<option>${s}</option>`).join('');

function editorHTML() {
  return `<dialog id="pd-edit" aria-labelledby="pd-edit-title">
    <form id="pd-form">
      <header><h2 id="pd-edit-title">New item</h2>${button('cancel','x','Close')}</header>
      <div class="pd-fields">
        <label>Type<select name="kind">${Object.entries(kinds).map(([v,k])=>`<option value="${v}">${k}</option>`).join('')}</select></label>
        <label>Category<select name="group">${inputOptions(groups)}</select></label>
        <label class="pd-span" id="pd-paper" hidden>UPSC paper<select name="paper"><option value="">General study</option>${inputOptions(papers)}</select></label>
        <label class="pd-span">Title<input name="title" autocomplete="off" required maxlength="160" autofocus></label>
        <label>Date<input type="date" name="date" min="1900-01-01" max="9999-12-31" required></label>
        <label id="pd-time">Time<input type="time" name="time"></label>
        <label id="pd-end">End time<input type="time" name="end"></label>
        <label id="pd-lead">Remind me<select name="lead"><option value="-1">No alert</option><option value="0">At the start</option><option value="10">10 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option></select></label>
        <label id="pd-important">Priority<select name="important"><option value="0">Normal</option><option value="1">Important</option></select></label>
        <label id="pd-repeat">Repeat<select name="repeat"><option value="once">Once</option><option value="daily">Daily for 7 days</option><option value="weekly">Weekly for 4 weeks</option><option value="revision" hidden>Revision · 1, 7, 30 days</option></select></label>
        <p class="pd-span pd-small" id="pd-copy-help" hidden>Includes this date. Each copy can be changed or deleted separately.</p>
        <label class="pd-span">Details<textarea name="details" rows="3" maxlength="5000" placeholder="Add a note, location or link"></textarea></label>
      </div>
      <p class="pd-small" id="pd-help">Alerts appear while the admin panel is open. Times follow your device.</p>
      <p class="pd-error" role="alert" hidden></p>
      <footer><button type="button" class="pd-danger" data-pd="delete">Delete</button>
      <button type="button" data-pd="export" title="Download calendar file" aria-label="Download calendar file">${icon('down')} .ics</button>
      <button class="pd-primary" type="submit">Save</button></footer>
    </form>
  </dialog>`;
}

function shell() {
  return `<div id="pd-wait" role="status">Loading your dashboard…</div>
    <p class="pd-error" id="pd-error" role="alert" hidden></p>
    <div id="pd-body" hidden>
      <div class="pd-top">
        <div><h1 id="pd-title"></h1><div class="pd-sub">
          <p id="pd-date" aria-live="polite"></p>
          <select id="pd-scope" aria-label="Filter planner by UPSC paper">
            <option value="">Everything</option><option value="study">All study</option>
            <optgroup label="UPSC papers">${inputOptions(papers)}</optgroup>
          </select>
        </div></div>
        <div class="pd-actions">
          ${button('browse','search','Search all items')}
          <button data-pd="month">${icon('calendar')} Calendar</button>
          <button data-pd="new-task" class="pd-primary">${icon('plus')} New item</button>
        </div>
      </div>
      <div class="pd-box pd-weekbar">
        ${button('prev','left','Previous week')}
        <div id="pd-week" aria-label="Week"></div>
        ${button('next','right','Next week')}
        <button data-pd="today">Today</button>
      </div>
      <div id="pd-due" role="status"></div>
      <div class="pd-columns">
        <div class="pd-stack">
          <section class="pd-box pd-schedule">
            <header><h2>${icon('clock')} Schedule <span id="pd-hours"></span></h2>${button('new-event','plus','Add event')}</header>
            <div id="pd-events"></div>
          </section>
          <section class="pd-box pd-notebook">
            <header><h2>${icon('note')} Daily notes</h2>${button('new-note','plus','Add note')}</header>
            <div id="pd-notes"></div>
          </section>
        </div>
        <div class="pd-stack">
          <section class="pd-box pd-tasks">
            <header><h2>${icon('task')} Tasks <span id="pd-progress"></span></h2>
            <select id="pd-mode" aria-label="Task list"><option value="day">This day</option><option value="open">All open</option><option value="past">Overdue</option></select></header>
            <progress id="pd-bar" aria-label="Tasks completed"></progress>
            <div id="pd-list"></div>
            <form id="pd-quick">${icon('plus')}<input name="quick" aria-label="Quick task" autocomplete="off" maxlength="160" required placeholder="Add a task…"><button type="submit">Add</button></form>
          </section>
          <section class="pd-box pd-reminders">
            <header><h2>${icon('bell')} Reminders</h2>${button('new-reminder','plus','Add reminder')}</header>
            <div id="pd-alarms"></div>
          </section>
        </div>
      </div>
      <div class="pd-bottom"><span>${icon('lock')} <span id="pd-status">Private</span></span><button data-pd="browse">All items ${icon('right')}</button></div>
    </div>
    <dialog id="pd-calendar" aria-label="Choose a day">
      <header>${button('back-month','left','Previous month')}<h2 id="pd-month"></h2>${button('forward-month','right','Next month')}</header>
      <div id="pd-grid"></div>
      <footer><button data-pd="today">Today</button><button data-pd="cancel">Close</button></footer>
    </dialog>
    <dialog id="pd-search" aria-label="All items">
      <header><h2>All items</h2>${button('cancel','x','Close')}</header>
      <input id="pd-query" type="search" placeholder="Search titles and details" aria-label="Search titles and details">
      <div id="pd-results"></div>
    </dialog>
    ${editorHTML()}`;
}

// Bind to the current admin session. The returned cleanup removes all private UI and listeners.
export function mountPlanner(root, store) {
  root.innerHTML = shell();
  const $ = selector => root.querySelector(selector);
  const get = id => $('#pd-' + id);
  const form = get('form');
  const field = key => form.elements.namedItem(key);
  const dialog = get('edit');
  let selected = today(), lastDay = selected, month = monthStart(selected);
  let rows = [], editing, alive = true, ready = false, writing = false;
  let lastDue = '', lastTick = '', pending = 0, connected = true;
  const find = id => rows.find(item => item.id === id);
  const scope = get('scope');
  const includes = i => !scope.value || (i.group === 'Study' && (scope.value === 'study' || i.paper === scope.value));
  const defaultsForScope = () => ({
    group: scope.value ? 'Study' : 'Personal',
    paper: papers.includes(scope.value) ? scope.value : '',
  });
  const items = type => rows.filter(i => includes(i) && i.kind === type && i.date === selected);
  const minute = () => Math.floor(Date.now()/60000);
  const listeners = new AbortController();
  const listen = (node, event, fn) => node.addEventListener(event, fn, {signal:listeners.signal});
  const error = (msg, el = get('error')) => {
    el.textContent = msg;
    el.hidden = !msg;
  };
  function status() {
    get('status').textContent = !connected ? 'Waiting for a connection…' : pending ? 'Saving…' : (store.label || 'Private · Synced with your account');
  }
  async function save(fn, where) {
    if (!connected) {
      error('Reconnect to save your changes.', where);
      return false;
    }
    pending++;
    status();
    error('', where);
    try {
      await fn();
      return alive;
    } catch {
      if (alive) error('Could not save. Check your connection and access, then try again.', where);
      return false;
    } finally {
      pending--;
      if (alive) status();
    }
  }

  function dateButton(key, weekly) {
    const day = dateOf(key);
    const count = rows.filter(i => includes(i) && i.date === key && !i.done && !(i.kind==='reminder' && i.dismissed)).length;
    const outside = !weekly && key.slice(0,7) !== month.slice(0,7);
    return `<button data-pd="pick" data-day="${key}" aria-label="${longDate(key)}, ${count} items" aria-pressed="${key === selected}"
      ${key === today() ? 'aria-current="date"' : ''} class="${outside?'pd-outside':''}">
      ${weekly ? `<span>${days[(day.getDay()+6)%7]}</span>` : ''}<b>${day.getDate()}</b><i class="${count ? 'pd-dot':''}"></i></button>`;
  }
  function paintMonth() {
    get('month').textContent = format(month, {month:'long',year:'numeric'});
    const start = monday(month);
    get('grid').innerHTML = days.map(d=>`<span>${d}</span>`).join('') +
      Array.from({length:42},(_,i)=>dateButton(addDays(start,i),false)).join('');
  }
  function paintSearch() {
    const q = get('query').value.trim().toLowerCase();
    const results = rows.filter(i=>[i.title,i.details,i.group,i.paper,kinds[i.kind],i.date].join(' ').toLowerCase().includes(q));
    get('results').innerHTML = results.map(i=>`<button data-pd="edit" data-id="${esc(i.id)}">
      ${icon(i.kind==='event'?'calendar':i.kind==='reminder'?'bell':i.kind)}
      <span><strong>${esc(i.title)}</strong><small>${longDate(i.date)} ${i.time?clock(i.time):''}${i.done || (i.kind==='reminder' && i.dismissed)?' · Done':''}</small></span>
    </button>`).join('') || '<p class="pd-empty-text">No items found.</p>';
  }

  function paintTasks() {
    const mode = get('mode').value;
    const tasks = rows.filter(i=>includes(i) && i.kind==='task' && (mode==='day' ? i.date === selected : !i.done && (mode==='open' || i.date < today())));
    tasks.sort((a,b)=>Number(a.done)-Number(b.done) || Number(b.important)-Number(a.important) || byTime(a,b));
    const done = tasks.filter(i=>i.done).length;
    get('progress').textContent = mode==='day' ? `${done}/${tasks.length}` : tasks.length;
    get('bar').hidden = mode!=='day' || !tasks.length;
    get('bar').max = tasks.length || 1;
    get('bar').value = done;
    get('list').innerHTML = tasks.map(i=>{
      const label = [i.paper && i.paper !== scope.value ? esc(i.paper) : '',mode!=='day'?shortDate(i.date):'',i.time?clock(i.time):''].filter(Boolean).join(' · ');
      return `<div class="pd-task ${i.done?'pd-done':''}">
        <button class="pd-check" data-pd="check" data-id="${esc(i.id)}" role="checkbox" aria-checked="${i.done}" aria-label="${esc(i.title)}"><span>${i.done?icon('check'):''}</span></button>
        <button class="pd-taskname" data-pd="edit" data-id="${esc(i.id)}"><span>${esc(i.title)}</span>
        ${label?`<small class="${i.date<today()&&!i.done?'pd-late':''}">${label}</small>`:''}</button>
        <button data-pd="star" data-id="${esc(i.id)}" class="pd-star ${i.important?'pd-starred':''}" aria-label="${i.important?'Unmark':'Mark'} important · ${esc(i.title)}">${icon('star')}</button>
      </div>`;
    }).join('') || `<p class="pd-empty-text">${mode==='past'?'Nothing overdue.':mode==='open'?'All caught up.':'No tasks planned.'}</p>`;
    get('quick').hidden = mode!=='day';
  }

  function paintAlarms() {
    const active = rows.filter(i=>Number.isFinite(alarmAt(i))).sort((a,b)=>alarmAt(a)-alarmAt(b));
    const due = active.filter(i=>alarmAt(i)<=Date.now());
    // Keep due alerts visible while browsing another paper.
    const next = active.slice(due.length).filter(i=>includes(i) && (selected===today() || keyOf(new Date(alarmAt(i)))===selected));
    const limit = selected===today()?Math.max(4,next.filter(i=>keyOf(new Date(alarmAt(i)))===selected).length):next.length;
    const signature = due.map(i=>i.id + '/' + alarmAt(i)).join('|');
    if (lastDue !== signature) {
      store.alert?.(due.length, due.length>0);
      lastDue = signature;
    }
    const when = i => {
      const d = new Date(alarmAt(i));
      const key = keyOf(d);
      const day = key===today() ? 'Today' : key===addDays(today(),1)?'Tomorrow':shortDate(key);
      return day+' · '+clock(d.toTimeString().slice(0,5));
    };
    get('due').innerHTML = due.map(i=>`<div class="pd-alert" data-entry="${esc(i.id)}">
      ${icon('bell')}<button data-pd="edit" data-id="${esc(i.id)}"><strong>${esc(i.title)}</strong><small>${when(i)}</small></button>
      <button data-pd="snooze" data-id="${esc(i.id)}">Snooze 10 min</button>
      <button data-pd="dismiss" data-id="${esc(i.id)}">${i.kind==='reminder'?'Done':'Dismiss'}</button>
    </div>`).join('');
    get('alarms').innerHTML = next.slice(0,limit).map(i=>`<button class="pd-alarm" data-pd="edit" data-id="${esc(i.id)}">
       <i class="pd-c${groups.indexOf(i.group)}"></i><span><strong>${esc(i.title)}</strong><small>${i.snooze?'Snoozed · ':''}${when(i)}</small></span>${icon('right')}</button>`).join('')
      + (next.length>limit ? '<button data-pd="browse">All items</button>':'') || blank('reminder','Set a reminder');
  }
  function paint() {
    const now = new Date();
    const focus = document.activeElement;
    const restore = focus && root.contains(focus) && focus.dataset.pd ? [focus.dataset.pd,focus.dataset.id,focus.dataset.day] : null;
    const greeting = now.getHours()<12?'morning':now.getHours()<17?'afternoon':'evening';
    get('title').textContent = selected===today() ? 'Good '+greeting+', Sharath' : format(selected,{weekday:'long'});
    get('date').textContent = selected===today()?longDate(selected):format(selected,{day:'numeric',month:'long',year:'numeric'});
    get('week').innerHTML = days.map((_,i)=>dateButton(addDays(monday(selected),i),true)).join('');
    const events = items('event');
    const minutes = events.reduce((s,i)=>s+(stamp(i.date,i.end)-stamp(i.date,i.time))/60000,0);
    get('hours').textContent = minutes ? [Math.floor(minutes/60)?Math.floor(minutes/60)+'h':'',minutes%60?minutes%60+'m':''].filter(Boolean).join(' ') : '';
    get('events').innerHTML = events.map(i=>{
      const current = stamp(i.date,i.time)<=now && stamp(i.date,i.end)>now;
      return `<button class="pd-event pd-c${groups.indexOf(i.group)}" data-pd="edit" data-id="${esc(i.id)}">
        <span class="pd-time">${clock(i.time)}<small>${clock(i.end)}</small></span>
        <span class="pd-block"><span><strong>${esc(i.title)}</strong>
          ${i.details?`<small>${esc(i.details)}</small>`:''}</span>
          ${current?'<span class="pd-live">Now</span>':''}${category(i)}</span>
      </button>`;
    }).join('') || blank('event','Schedule your first event');
    get('notes').innerHTML = items('note').map(i=>`<button class="pd-memo" data-pd="edit" data-id="${esc(i.id)}"><strong>${esc(i.title)}</strong><small>${esc(i.details)}</small></button>`).join('') || blank('note','Jot down an idea');
    paintTasks();
    paintAlarms();
    if (get('search').open) paintSearch();
    if (get('calendar').open) paintMonth();
    if (restore && !focus.isConnected) {
      const match = [...root.querySelectorAll('[data-pd]')].find(b=>b.dataset.pd===restore[0] && b.dataset.id===restore[1] && b.dataset.day===restore[2]);
      match?.focus({preventScroll:true});
    }
  }

  function selectDay(day) {
    selected = day;
    get('mode').value = 'day';
    paint();
  }
  function configure() {
    const kind = field('kind').value;
    const event = kind==='event', reminder = kind==='reminder';
    const timed = kind!=='note' && Boolean(field('time').value);
    const study = field('group').value === 'Study';
    get('paper').hidden = !study;
    get('repeat').hidden = Boolean(editing) || kind==='note';
    const revision = field('repeat').querySelector('[value="revision"]');
    revision.hidden = revision.disabled = !study || kind!=='task';
    if (revision.hidden && field('repeat').value === 'revision') field('repeat').value = 'once';
    get('copy-help').textContent = field('repeat').value === 'revision'
      ? 'Adds this task and independent reviews 1, 7 and 30 days later.'
      : 'Includes this date. Each copy can be changed or deleted separately.';
    get('copy-help').hidden = get('repeat').hidden || field('repeat').value==='once';
    get('time').hidden = kind==='note';
    get('end').hidden = !event;
    get('important').hidden = kind!=='task';
    get('lead').hidden = !timed || reminder;
    get('help').hidden = kind==='note';
    field('time').required = event || reminder;
    field('end').required = event;
    form.querySelector('[data-pd=export]').hidden = !timed || !editing;
    form.querySelector('[data-pd=delete]').hidden = !editing;
    form.querySelector('[type=submit]').textContent = editing?'Save changes':'Add '+kinds[kind].toLowerCase();
    get('edit-title').textContent = (editing?'Edit ':'New ')+kinds[kind].toLowerCase();
  }
  function openEditor(kind, item) {
    if (writing) return;
    editing = item;
    form.reset();
    const defaults = {kind, date:selected, time:kind==='event'||kind==='reminder'?'09:00':'', end:'10:00', group:'Personal'};
    if (!item) Object.assign(defaults, defaultsForScope());
    for (const [name,value] of Object.entries({...defaults,...item})) {
      const el = field(name);
      if (el && el.tagName) el.value = name==='important'?Number(value):value;
    }
    error('',form.querySelector('.pd-error'));
    configure();
    dialog.showModal();
  }
  function readForm() {
    const v = name => field(name).value.trim();
    const kind = v('kind'), date = v('date');
    const time = kind==='note'?'':v('time'), end = kind==='event'?v('end'):'';
    const title = v('title');
    if (!title) throw new Error('Add a title.');
    if (end && (end<=time || stamp(date,end)<=stamp(date,time))) throw new Error('Choose an end after the start on the same day.');
    const lead = kind==='reminder'?0:time?Number(v('lead')):-1;
    const same = editing?.kind===kind && editing.date===date && editing.time===time && editing.lead===lead;
    return {kind, title, date, time, end, lead, details:v('details'), group:v('group'),
      paper:v('group')==='Study'?v('paper'):'',
      important:kind==='task' && v('important')==='1',
      done:kind==='task' && editing?.kind==='task' ? editing.done : false,
      dismissed:same?editing.dismissed:false, snooze:same?editing.snooze:0};
  }
  async function commit(remove = false) {
    if (writing) return;
    const message = form.querySelector('.pd-error');
    let entry;
    if (!remove) {
      try { entry=readForm(); } catch(e) { error(e.message,message); return; }
    } else if (!editing || !confirm('Delete this item?')) return;
    const id = editing?.id;
    writing = true;
    const inputs = [...form.elements];
    inputs.forEach(el=>{el.disabled=true;});
    form.querySelector('[type=submit]').textContent='Saving…';
    const ok = await save(()=>remove ? store.remove(id) : id ? store.change(id,entry) : store.create(occurrences(entry, entry.kind==='note'?'once':field('repeat').value)),message);
    inputs.forEach(el=>{el.disabled=false;});
    writing = false;
    if (alive) configure();
    if (ok) {
      dialog.close();
      if (entry) {
        if (!includes(entry)) scope.value = '';
        selectDay(entry.date);
      }
    }
  }
  listen(scope,'change',paint);
  listen(field('group'),'change',configure);
  listen(field('kind'),'change',configure);
  listen(field('repeat'),'change',configure);
  listen(field('time'),'input',configure);
  listen(form,'submit',e=>{e.preventDefault();commit();});
  listen(dialog,'cancel',e=>{ if (writing && connected) e.preventDefault(); });
  listen(get('query'),'input',paintSearch);
  listen(get('mode'),'change',paintTasks);
  listen(get('quick'),'submit',async e=>{
    e.preventDefault();
    const input = get('quick').elements.quick;
    const title = input.value.trim();
    if (!title || input.disabled) return;
    input.disabled=true;
    const ok = await save(()=>store.create([{kind:'task', date:selected, title, ...defaultsForScope(), details:'',
      time:'',end:'',lead:-1,snooze:0,important:false,done:false,dismissed:false}]));
    if (ok) input.value='';
    input.disabled=false;
    if (alive) input.focus();
  });

  listen(root,'click',async e=>{
    const b = e.target.closest('[data-pd]');
    if (!b || b.disabled) return;
    const action = b.dataset.pd;
    if (action.startsWith('new-')) { openEditor(action.slice(4)); return; }
    const item = find(b.dataset.id);
    switch (action) {
      case 'cancel': b.closest('dialog').close(); return;
      case 'delete': commit(true); return;
      case 'export': {
        if (!form.reportValidity()) return;
        try {
          const data = exportCalendar({...readForm(),id:editing.id});
          const a = document.createElement('a');
          a.download = 'planner-'+field('date').value+'.ics';
          a.href = URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));
          a.click();
          setTimeout(()=>URL.revokeObjectURL(a.href), 5000);
        } catch(err) { error(err.message,form.querySelector('.pd-error')); }
        return;
      }
      case 'browse':
        get('query').value='';
        paintSearch();
        get('search').showModal();
        get('query').focus();
        return;
      case 'month':
        month = monthStart(selected);
        paintMonth();
        get('calendar').showModal();
        get('grid').querySelector('[aria-pressed=true]').focus();
        return;
      case 'back-month': case 'forward-month':
        month = monthStart(month,action==='back-month'?-1:1);
        paintMonth();
        return;
      case 'prev': case 'next': selectDay(addDays(selected,action==='prev'?-7:7)); return;
      case 'pick': case 'today':
        get('calendar').close();
        selectDay(action==='pick'?b.dataset.day:today());
        get('week').querySelector('[aria-pressed=true]').focus({preventScroll:true});
        return;
      case 'edit':
        if (!item) return;
        get('search').close();
        openEditor(item.kind,item);
        return;
    }
    if (!item) return;
    const patch = {
      check:{done:!item.done}, star:{important:!item.important},
      snooze:{snooze:Date.now()+600000}, dismiss:{dismissed:true,snooze:0},
    }[action];
    if (patch) {
      b.disabled=true;
      await save(()=>store.change(item.id,patch));
      b.disabled=false;
    }
  });

  function tick() {
    if (!alive || !ready) return;
    if (lastTick===minute()) {
      // Snoozes can expire between minute boundaries.
      const due = rows.filter(i=>alarmAt(i)<=Date.now()).sort((a,b)=>alarmAt(a)-alarmAt(b));
      if (due.map(i=>i.id + '/' + alarmAt(i)).join('|') !== lastDue) paintAlarms();
      return;
    }
    lastTick=minute();
    const day = today();
    if (selected===lastDay) selected=day;
    lastDay=day;
    paint();
  }
  const timer = setInterval(tick, 5000);
  listen(document,'visibilitychange',tick);
  const stop = store.listen(next=>{
    if (!alive) return;
    rows = next.filter(i=>Object.hasOwn(kinds,i.kind) && typeof i.title==='string' &&
      /^\d{4}-\d\d-\d\d$/.test(i.date) && [i.time,i.end].every(t=>t==='' || /^\d\d:\d\d$/.test(t))).sort(byTime);
    ready=true;
    lastTick=minute();
    get('wait').hidden=true;
    get('body').hidden=false;
    status();
    paint();
  },()=>{
    if (!alive) return;
    ready=false;
    rows=[];
    root.querySelectorAll('dialog[open]').forEach(d=>d.close());
    get('body').hidden=true;
    get('wait').hidden=true;
    store.alert?.(0,false);
    error('Dashboard unavailable. Check your admin access and the private planner rules, then reload.');
  }, online=>{
    if (!alive) return;
    connected = online;
    get('wait').textContent = online ? 'Loading your dashboard…' : 'Waiting for a connection to confirm access…';
    status();
  });
  return () => {
    alive=false;
    stop?.();
    clearInterval(timer);
    listeners.abort();
    store.alert?.(0,false);
    root.querySelectorAll('dialog[open]').forEach(d=>d.close());
    root.replaceChildren();
  };
}
