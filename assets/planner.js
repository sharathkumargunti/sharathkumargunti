import { siteIcon } from './link-preview.js';
import { daySummary, duration, minutesOf, nextUp, ribbonLayout } from './today.js';
import { focusHTML, setupFocus } from './focus.js';
import { vaultHTML, setupVault } from './vault.js';
import { idsHTML, setupIds } from './private-ids.js';
import { resourceFrom, types as vaultTypes, youtubeId } from './vault-data.js';
import { finished, overview, resolveSource, searchAll, views } from './dashboard.js';
import { safeLink, preferencesFrom, settingsHTML, setupSettings } from './planner-settings.js';
import { downloadCalendar, importHTML, setupImport } from './planner-transfer.js';
import { keyOf, dateOf, addDays, monday, monthStart, alarmAt, stamp, occurrences } from './planner-dates.js';
import {
  pulseTileHTML, weatherTileHTML, habitsTileHTML,
  goalsTileHTML, journalTileHTML, radarTileHTML, extraDialogsHTML, setupBentoSuite,
} from './bento-modules.js';

const paths = {
  cloud:'M7 19a5 5 0 1 1-.6-10 6 6 0 0 1 11.8.5A4.8 4.8 0 0 1 18 19Z',
  headphones:'M4 15v-3a8 8 0 0 1 16 0v3M4 13h4v7H6q-2 0-2-2ZM20 13h-4v7h2q2 0 2-2Z',
  code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 4 10 20',
  grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  send:'M12 19V5m-6 6 6-6 6 6',
  folder:'M3 6q0-2 2-2h4l3 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM3 10h18',
  expand:'M14 4h6v6M4 14v6h6M20 4l-6 6M4 20l6-6',
  vault:'M4 8v12h16V8M3 4h18v4H3zM10 12h4',
  article:'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h4',
  document:'M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h5',
  book:'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14',
  video:'M2 5h20v14H2zM10 9l5 3-5 3Z',
  link:'m10 13 4-4M8 8l-3 3a5 5 0 0 0 7 7l2-2M16 16l3-3a5 5 0 0 0-7-7l-2 2',
  timer:'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0M10 2h4m-2 4V2m6 6 2-2m-8 8 3-3',
  reset:'M4 11a8 8 0 1 1 1 6M4 5v6h6',
  play:'M7 4 20 12 7 20Z',pause:'M8 5v14M16 5v14',
  shield:'M12 2c2 2 5 3 8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5c3 0 6-1 8-3Zm-3 10 2 2 4-4',
  id:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM14 10h5m-5 4h4m-8-4a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM5 16c0-3 6-3 6 0',
  pen: 'm4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
  mail: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 7l9 6 9-6',
  chevron: 'm6 9 6 6 6-6',
  sliders: 'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4h4v4H8zM14 10h4v4h-4zM6 16h4v4H6z',
  external: 'M7 17 17 7M8 7h9v9',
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
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-4a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm0-4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  flame: 'M12 3q5 5 5 10a5 5 0 1 1-10 0q0-3 2-6 1 2 3 2-1-3 0-6Z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  tag: 'M12 2H2v10l9.3 9.3a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4ZM7 7h.01',
};
const icon = name => `<svg class="pd-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.grid}"/></svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
const kinds = { task:'Task', event:'Event', reminder:'Reminder', note:'Note' };
const validDay = day => typeof day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && keyOf(dateOf(day))===day;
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

function editorHTML() {
  return `<dialog id="pd-edit" aria-labelledby="pd-edit-title">
    <form id="pd-form">
      <header><h2 id="pd-edit-title">New item</h2>${button('cancel','x','Close')}</header>
      <div class="pd-fields">
        <label>Type<select name="kind">${Object.entries(kinds).map(([v,k])=>`<option value="${v}">${k}</option>`).join('')}</select></label>
        <label>Category<input name="group" placeholder="Optional" maxlength="40" autocomplete="off"></label>
        <label class="pd-span">Title<input name="title" autocomplete="off" required maxlength="160" autofocus></label>
        <label>Date<input type="date" name="date" min="1900-01-01" max="9999-12-31" required></label>
        <label id="pd-all-day" class="pd-span"><input type="checkbox" name="allDay"> All day</label>
        <label id="pd-time">Time<input type="time" name="time"></label>
        <label id="pd-end">End time<input type="time" name="end"></label>
        <label id="pd-lead">Remind me<select name="lead"><option value="-1">No alert</option><option value="0">At the start</option><option value="10">10 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option></select></label>
        <label id="pd-important">Keep in view<select name="important"><option value="0">On this day</option><option value="1">Starred</option></select></label>
        <label id="pd-repeat">Repeat<select name="repeat"><option value="once">Once</option><option value="daily">Daily for 7 days</option><option value="weekly">Weekly for 4 weeks</option><option value="custom">Custom days</option></select></label>
        <label class="pd-span" id="pd-offsets" hidden>Repeat after this many days<input name="offsets" placeholder="For example, 1, 7, 30" maxlength="180"></label>
        <p class="pd-span pd-small" id="pd-copy-help" hidden>Includes this date. Each copy can be changed or deleted separately.</p>
        <label class="pd-span">Details<textarea name="details" rows="3" maxlength="5000" placeholder="Add a note, location or link"></textarea></label>
      </div>
      <div id="pd-source" hidden></div>
      <div id="pd-from-note" hidden>
        <button type="button" data-pd="follow">Create task</button>
        <button type="button" data-pd="draft">Copy to Write</button>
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
  const vaultMarkup = vaultHTML(icon, button);
  const idsMarkup = idsHTML(icon, button);
  return `<div id="pd-wait" role="status">Loading your dashboard…</div>
    <p class="pd-error" id="pd-error" role="alert" hidden></p>
    <div id="pd-body" hidden>
      <div id="pd-due" role="status"></div>
      <div class="pd-bento">
        <section id="pd-hero" class="pd-tile pd-top" aria-labelledby="pd-title">
          <div class="hero-head">
            <div class="hero-greet">
              <h1 id="pd-title"></h1>
              <p id="pd-summary"></p>
            </div>
            <div class="pd-when">
              <button type="button" data-pd="month" title="Open calendar">${icon('calendar')}<span id="pd-date" aria-live="polite"></span></button>
              <button type="button" data-pd="today" id="pd-today" hidden>Back to today</button>
            </div>
          </div>
          <div id="pd-ribbon"></div>
          <div id="pd-next"></div>
        </section>
        <section class="pd-tile" id="pd-plan">
          <header><h2>My day</h2>
            <div class="pd-filters">
              <select id="pd-mode" aria-label="Plan view">${Object.entries(views).map(([value,name])=>`<option value="${value}">${name}</option>`).join('')}</select>
              <button class="desk-action" data-pd="expand-plan">Full plan</button>
            </div>
          </header>
          <div class="desk-week">
            ${button('prev','left','Previous week')}
            <div id="pd-week" role="group" aria-label="Select a day"></div>
            ${button('next','right','Next week')}
          </div>
          <div id="pd-list" tabindex="0" aria-label="Your plans"></div>
          <p id="pd-plan-error" class="pd-error" role="alert" hidden></p>
          <form id="pd-quick" aria-label="Quick add">
            <select name="type" aria-label="What to add"><option value="task">Task</option><option value="note">Note</option><option value="event">Event</option><option value="reminder">Reminder</option></select>
            <input name="quick" aria-label="Quick entry" autocomplete="off" maxlength="160" placeholder="Add a task…">
            <button type="button" data-pd="details" title="Add details, a date or an alert">Details</button>
            <button class="pd-primary" type="submit" aria-label="Add">${icon('plus')}</button>
          </form>
        </section>
        ${focusHTML(icon,button)}
        ${pulseTileHTML()}
        ${weatherTileHTML()}
        ${habitsTileHTML()}
        ${goalsTileHTML()}
        ${journalTileHTML()}
        <section class="pd-tile" id="desk-jot">
          <header><h2>Quick note</h2><button class="desk-action" data-pd="notes">Saved notes</button></header>
          <textarea id="pd-jot" rows="3" maxlength="5000" placeholder="What’s on your mind?" aria-label="Quick note"></textarea>
          <footer><button data-pd="jot-task">Make task</button>
            <button id="pd-jot-save" data-pd="jot-save">Save note</button></footer>
        </section>
        ${vaultMarkup}
        ${radarTileHTML()}
        <section id="desk-shortcuts" class="pd-tile">
          <header><h2>Shortcuts</h2><button class="desk-action" data-pd="links-edit" aria-label="Edit shortcuts">Edit</button></header>
          <nav id="pd-links" aria-label="Shortcuts"></nav>
        </section>
        <section id="pd-carry" class="pd-tile">
          <header><h2>Writing &amp; inbox</h2></header>
          <div id="pd-current"></div>
        </section>
        ${idsMarkup}
      </div>
      <div class="pd-bottom"><span id="pd-status">Private</span>
        <div class="pd-bottom-acts">
          <button type="button" data-bk="open" title="Export JSON or Markdown backup">Backup</button>
          <button data-pd="browse" aria-label="Search everything" aria-keyshortcuts="Control+k Meta+k">Search everything <kbd>⌘ K</kbd></button>
        </div>
      </div>
    </div>
    <dialog id="pd-expanded" aria-label="Expanded plan"><header><h2>My day</h2>${button('cancel','x','Close')}</header></dialog>
    <dialog id="pd-calendar" aria-label="Choose a day">
      <header>${button('back-month','left','Previous month')}<h2 id="pd-month"></h2>${button('forward-month','right','Next month')}</header>
      <div id="pd-grid"></div>
      <div class="pd-week-jump">${button('prev','left','Previous week')}<button data-pd="today">Today</button>${button('next','right','Next week')}</div>
      <footer>
        <button data-pd="import">Import .ics</button>
        <button data-pd="export-month" title="Download events in this month">Export month</button>
        <button data-pd="cancel">Close</button>
      </footer>
    </dialog>
    <dialog id="pd-search" aria-label="Search everything">
      <header><h2>Search everything</h2>${button('cancel','x','Close')}</header>
      <input id="pd-query" type="search" placeholder="Goals, habits, renewals, vault, plans, writing…" aria-label="Search everything">
      <div id="pd-results"></div>
    </dialog>
    <dialog id="pd-message" aria-labelledby="pd-sender">
      <header><h2 id="pd-sender"></h2>${button('cancel','x','Close')}</header>
      <div id="pd-received" class="pd-small"></div>
      <p id="pd-message-body"></p>
      <p role="alert" class="pd-error" hidden></p>
      <footer><button data-pd="read"></button><button data-pd="follow" class="pd-primary">Follow up</button></footer>
    </dialog>
    ${settingsHTML(button)}
    ${importHTML(button)}
    ${editorHTML()}
    ${extraDialogsHTML(icon, button)}`;
}

// Bind to the current admin session. The returned cleanup removes all private UI and listeners.
export function mountPlanner(root, store, resume) {
  root.innerHTML = shell();
  const $ = selector => root.querySelector(selector);
  const get = id => $('#pd-' + id);
  const form = get('form');
  const field = key => form.elements.namedItem(key);
  const dialog = get('edit');
  let selected = today(), lastDay = selected, month = monthStart(selected);
  let studio = [], source, messageId, showFinished = true, fromQuick = false;
  let rows = [], editing, alive = true, ready = false, writing = false;
  let lastDue = '', lastTick = '', pending = 0, connected = true;
  const find = id => rows.find(item => item.id === id);
  let shortcutSignature;
  let preferences = preferencesFrom(null);
  const monthEvents = () => rows.filter(i=>i.kind==='event' && i.date.slice(0,7)===month.slice(0,7));
  function paintPreferences() {
    const links = get('links');
    const signature=JSON.stringify(preferences.links);
    if(signature===shortcutSignature) return;
    shortcutSignature=signature;
    links.innerHTML=preferences.links.map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" title="${esc(l.label)}">
      ${siteIcon(l.url,esc,store.linkTools)}<span>${esc(l.label)}</span></a>`).join('')
      || '<p>Pin the sites you open most. Choose Edit to add one.</p>';
  }
  const minute = () => Math.floor(Date.now()/60000);
  const listeners = new AbortController();
  const listen = (node, event, fn, capture=false) => node.addEventListener(event, fn, {signal:listeners.signal,capture});
  const error = (msg, el = get('error')) => {
    if (!el) return;
    el.textContent = msg;
    el.hidden = !msg;
  };
  function status() {
    get('status').textContent = !connected ? 'Waiting for a connection…' : pending ? 'Saving…' : (store.label || 'Private items synced');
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

  listen(root,'error',event=>{
    const image=event.target;
    if(image.matches?.('.site-icon img,.pv-cover img,.pv-preview-art img')) image.remove();
  },true);
  const tools = {get, listen, button, save, store, error, root, icon, esc};
  const focusTimer = setupFocus(tools);
  const ids = setupIds(tools);
  const vault = setupVault({...tools,
    onNote(id) { const item=find(id); if(item) openEditor(item.kind,item); },
    onFocus:item=>focusTimer.start(item),
    onPlan:followUp,
  });
  const suite = setupBentoSuite({...tools, onFocus:item=>focusTimer.start(item)});
  const settings = setupSettings(tools);
  const transfer = setupImport({...tools, rows:()=>rows, category:()=>'', selectDay});

  function dateButton(key) {
    const day = dateOf(key);
    const count = rows.filter(i => i.date === key && !i.done && !(i.kind==='reminder' && i.dismissed)).length;
    const outside = key.slice(0,7) !== month.slice(0,7);
    return `<button data-pd="pick" data-day="${key}" aria-label="${longDate(key)}, ${count} items" aria-pressed="${key === selected}"
      ${key === today() ? 'aria-current="date"' : ''} class="${outside?'pd-outside':''}">
      <b>${day.getDate()}</b><i class="${count ? 'pd-dot':''}"></i></button>`;
  }
  function paintMonth() {
    get('calendar').querySelector('[data-pd=export-month]').disabled = !monthEvents().length;
    get('month').textContent = format(month, {month:'long',year:'numeric'});
    const start = monday(month);
    get('grid').innerHTML = days.map(d=>`<span>${d}</span>`).join('') +
      Array.from({length:42},(_,i)=>dateButton(addDays(start,i))).join('');
  }
  const kindIcon = {
    vault:'vault',identifier:'shield',draft:'pen',editor:'pen',published:'pen',
    message:'mail',task:'task',event:'calendar',note:'note',reminder:'bell',link:'external',
    goal:'target',habit:'flame',admin_item:'clock',
  };
  const kindLabel = {
    ...kinds, vault:'Vault',identifier:'Private ID', draft:'Draft', editor:'Writing',
    published:'Published', message:'Inbox', link:'Shortcut',
    goal:'Goal', habit:'Habit', admin_item:'Renewal / Bill',
  };
  const actionOf = i => {
    if (i.kind==='vault') return 'resource';
    if (i.kind==='identifier') return 'lookup';
    if (i.kind==='message') return 'message';
    if (['editor','draft','published'].includes(i.kind)) return 'write';
    if (['goal','habit','admin_item'].includes(i.kind)) return 'bento-item';
    return 'edit';
  };
  const sourceOf = ref => ref && resolveSource(ref,ref.kind==='vault'?vault.resources():ref.kind==='note'?rows:studio);
  const findSource = (kind,id) => (kind==='note'?rows:studio).find(i=>i.kind===kind && i.id===id);
  const attrs = i => `data-id="${esc(i.id)}" data-kind="${esc(i.kind)}"`;
  function paintSearch() {
    const results = searchAll(
      get('query').value,
      [...rows,...vault.resources(),...ids.labels(),...suite.searchable()],
      studio,
      preferences.links
    );
    get('results').innerHTML = results.map(i=>{
      const line = [vaultTypes[i.type] || kindLabel[i.kind],i.date ? longDate(i.date) : i.meta,i.time ? clock(i.time) : '',finished(i)?'Done':''].filter(Boolean);
      const label = `${icon(kindIcon[i.kind] || 'grid')}<span><strong>${esc(i.title)}</strong><small>${esc(line.join(' · '))}</small></span>`;
      return i.kind==='link' ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${label}</a>`
        : `<button data-pd="${actionOf(i)}" ${attrs(i)}>${label}</button>`;
    }).join('') || '<p class="pd-empty-text">No matches.</p>';
  }
  const dayLabel = day => day===today() ? 'Today' : day===addDays(today(),1) ? 'Tomorrow' : shortDate(day);
  function rowHTML(i,section) {
    const task = i.kind==='task', done = finished(i);
    const current = i.kind==='event' && !!i.time && stamp(i.date,i.time)<=Date.now() && stamp(i.date,i.end)>Date.now();
    const late = task && !done && i.date<today();
    const linked = sourceOf(i.source);
    const action = actionOf(i);
    const meta = [];
    let preview = '';
    if (action==='write') meta.push(i.kind==='editor' ? 'In Write' : 'Draft',i.meta);
    if (action==='message') { meta.push('Unread',i.meta); preview=i.details; }
    if (i.date) {
      if (late) meta.push('Overdue');
      if (i.date!==selected || !['day','finished'].includes(section) && i.date!==today()) meta.push(dayLabel(i.date));
      if (i.snooze && !done) {
        const snooze = new Date(i.snooze);
        meta.push('Snoozed until '+dayLabel(keyOf(snooze))+' '+clock(snooze.toTimeString().slice(0,5)));
      } else if (i.time) meta.push(clock(i.time)+(i.end?' – '+clock(i.end):''));
      else if (i.kind==='event') meta.push('All day');
      if (linked) {
        const label=linked.kind==='vault' ? vaultTypes[linked.type] : kindLabel[linked.kind];
        meta.push(i.title.endsWith(linked.title) ? label : label+' · '+linked.title);
      }
      if (i.group) meta.push(i.group);
      if (!done && (i.kind==='note'||i.kind==='event')) preview=i.details;
    }
    const description = [...meta,preview].filter(Boolean).map(part=>`<span>${esc(part)}</span>`).join(' ');
    const marker = task ? `<button class="pd-check" data-pd="check" ${attrs(i)} role="checkbox" aria-checked="${!!done}" aria-label="${esc(i.title)}"><span>${done?icon('check'):''}</span></button>`
      : `<span class="pd-mark" aria-hidden="true">${icon(kindIcon[i.kind])}</span>`;
    let option = '';
    if (task && done) {
      option = `<button class="pd-remove-task" data-pd="remove-task" ${attrs(i)}
        aria-label="Delete completed task ${esc(i.title)}">Delete</button>`;
    } else if (task || i.kind==='note') {
      option = `<button class="pd-star ${i.important?'pd-starred':''}" data-pd="star" ${attrs(i)}
        title="${i.important?'Remove star':'Keep in view'}" aria-label="${i.important?'Unstar':'Star'} ${esc(i.title)}">${icon('star')}</button>`;
    }
    return `<div class="pd-row pd-${i.kind} ${done?'pd-done':''} ${current?'pd-now':''}">
      ${marker}
      <button class="pd-main" data-pd="${action}" ${attrs(i)}>
        <span class="pd-copy"><strong>${esc(i.title)}</strong>${current?'<em>Now</em>':''}
        ${description?`<small class="${late?'pd-late':''}">${description}</small>`:''}</span>
        ${action==='write'?`<span class="pd-go">Continue ${icon('right')}</span>`:action==='message'?`<span class="pd-go">Read ${icon('right')}</span>`:''}
      </button>
      ${task && !done?`<button data-pd="start-focus" ${attrs(i)} class="pd-start-focus" aria-label="Focus on ${esc(i.title)}" title="Start focus timer">${icon('play')}</button>`:''}
      ${option}
    </div>`;
  }

  function paintList() {
    const mode = get('mode').value;
    const {sections,due} = overview({rows,studio:[],selected,mode});
    const ongoing = studio.find(i=>i.kind==='editor') || studio.find(i=>i.kind==='draft');
    const messages = studio.filter(i=>i.kind==='message' && !i.read);
    const active = [ongoing,...messages.slice(0,2)].filter(Boolean);
    get('carry').hidden=false;
    get('current').innerHTML=active.map(i=>rowHTML(i,'focus')).join('')+
      (messages.length>2?'<div class="pd-more"><button data-pd="unread">View all unread</button></div>':'');
    if(!active.length) get('current').innerHTML='<p class="pd-small">No unread messages or drafts.</p><button class="desk-write" data-pd="start-write">Open Write '+icon('right')+'</button>';
    paintAlarms(due);
    const names = {...views, focus:'Starred & overdue', day:dayLabel(selected), next:'Coming up', finished:'Completed'};
    get('list').innerHTML = sections.map(({key,items,more})=>{
      const contents = items.map(item=>rowHTML(item,key)).join('');
      if (key==='finished') return `<details id="pd-finished" ${showFinished?'open':''}><summary>Completed (${items.length})</summary>${contents}</details>`;
      const extra = [];
      if (more?.late>0) extra.push(`<button data-pd="late">View all overdue</button>`);
      const minutes = items.filter(i=>i.kind==='event' && i.time).reduce((n,i)=>n+(stamp(i.date,i.end)-stamp(i.date,i.time))/60000,0);
      const duration = key==='day' && minutes ? [Math.floor(minutes/60)?Math.floor(minutes/60)+'h':'',minutes%60?minutes%60+'m':''].filter(Boolean).join(' ') : '';
      return `<section class="pd-section"><h2>${esc(names[key])}${duration?`<span id="pd-hours">${duration} scheduled</span>`:''}</h2>
        ${contents}${extra.length?`<div class="pd-more">${extra.join('')}</div>`:''}</section>`;
    }).join('');
    if (!sections.length && !due.length) {
      const empty = mode!=='day' ? 'Nothing in this view.'
        : selected!==today() ? 'Nothing planned for this day.' : 'Your day is clear.';
      get('list').innerHTML = `<div class="pd-empty"><strong>${empty}</strong>
        ${mode==='day' && selected===today()?'':'<button data-pd="reset">Back to today</button>'}</div>`;
    }
  }

  function paintAlarms(due) {
    const signature = due.map(i=>i.id + '/' + alarmAt(i)).join('|');
    if (lastDue !== signature) {
      store.alert?.(due.length, due.length>0);
      lastDue = signature;
    }
    get('due').innerHTML = due.map(i=>{
      const d = new Date(alarmAt(i));
      const when = dayLabel(keyOf(d))+' at '+clock(d.toTimeString().slice(0,5));
      return `<div class="pd-alert">
        ${icon('bell')}<button data-pd="edit" ${attrs(i)}><strong>${esc(i.title)}</strong><small>${when}</small></button>
        <button data-pd="snooze" ${attrs(i)}>Snooze 10 min</button>
        <button data-pd="dismiss" ${attrs(i)}>${i.kind==='reminder'?'Done':'Dismiss'}</button>
      </div>`;
    }).join('');
  }

  const hourLabel = minutes => `${Math.floor(minutes/60)%12 || 12} ${minutes%1440<720?'am':'pm'}`;
  const timeText = minutes => clock(`${String(Math.floor(minutes/60)%24).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`);
  function paintHero() {
    const isToday = selected===today();
    const current = new Date();
    const now = isToday ? current.getHours()*60+current.getMinutes() : null;
    const day = rows.filter(i=>i.date===selected);
    const open = day.filter(i=>!finished(i));
    const upcoming = i => !isToday || !i.time || minutesOf(i.end && i.kind==='event' ? i.end : i.time) >= now;
    const habit = suite.summary();
    get('summary').textContent = daySummary({
      tasks: open.filter(i=>i.kind==='task').length,
      events: open.filter(i=>i.kind==='event' && upcoming(i)).length,
      reminders: open.filter(i=>i.kind==='reminder').length,
      done: day.filter(finished).length,
      late: isToday ? rows.filter(i=>i.kind==='task' && !i.done && i.date<selected).length : 0,
      habitsDone: habit.habitsDone, habitsTotal: habit.habitsTotal, focus: habit.focusToday,
      isToday, when: dayLabel(selected)==='Tomorrow' ? 'tomorrow' : `on ${format(selected,{weekday:'long'})}, ${format(selected,{day:'numeric',month:'long'})}`,
    });

    const plan = ribbonLayout(day.filter(i=>!(i.kind==='reminder' && i.dismissed))
      .map(i=>({id:i.id,kind:i.kind,title:i.title,time:i.time,end:i.end,done:!!finished(i)})), now);
    const describe = i => `${kinds[i.kind]}: ${i.title}, ${timeText(i.start)}${i.span?' to '+timeText(i.stop):''}${i.done?', done':''}`;
    const marks = plan.items.map(i=>`<button type="button" class="rb-item rb-${i.kind} ${i.span?'rb-span':'rb-point'} ${i.past?'is-past':''} ${i.done?'is-done':''}"
      data-pd="peek" data-id="${esc(i.id)}" data-kind="${i.kind}" style="--x:${i.left.toFixed(3)}%;--w:${i.width.toFixed(3)}%;--lane:${i.lane}"
      title="${esc(describe(i))}" aria-label="${esc(describe(i))}">${i.span?`<span>${esc(i.title)}</span>`:''}</button>`).join('');
    get('ribbon').innerHTML = `<div class="rb" role="group" aria-label="Timeline for ${isToday?'today':esc(longDate(selected))}">
      <div class="rb-track" style="--lanes:${plan.lanes}">
        ${plan.ticks.map(t=>`<i class="rb-grid" style="--x:${t.left.toFixed(3)}%" aria-hidden="true"></i>`).join('')}
        ${plan.now===null?'':`<i class="rb-elapsed" style="--x:${plan.now.toFixed(3)}%" aria-hidden="true"></i>`}
        ${marks}
        ${plan.now===null?'':`<i class="rb-now" style="--x:${plan.now.toFixed(3)}%" aria-hidden="true"></i>`}
      </div>
      <div class="rb-scale" aria-hidden="true">${plan.ticks.map(t=>`<span class="${t.left<4?'is-start':t.left>96?'is-end':''}" style="--x:${t.left.toFixed(3)}%">${hourLabel(t.at)}</span>`).join('')}</div>
    </div>`;

    const next = isToday ? nextUp(plan.items, now) : plan.items.find(i=>!i.done);
    const after = next ? plan.items.filter(i=>i!==next && !i.done && i.start>=next.start && (!isToday || i.start>=now)).slice(0,2) : [];
    const untimed = open.filter(i=>!i.time && i.kind!=='note').length;
    const chip = (i, lead) => {
      const running = isToday && i.span && i.start<=now && now<i.stop;
      const note = !lead ? '' : running ? `ends in ${duration(i.stop-now)}` : !isToday ? '' : i.start-now<1 ? 'now' : `in ${duration(i.start-now)}`;
      return `<button type="button" class="rb-chip rb-${i.kind} ${lead?'is-lead':''}" data-pd="peek" data-id="${esc(i.id)}" data-kind="${i.kind}">
        <b>${running?'Now':timeText(i.start)}</b><span>${esc(i.title)}</span>${note?`<small>${note}</small>`:''}</button>`;
    };
    const anytime = untimed ? `<span class="rb-anytime">${untimed} ${next?'more ':''}without a time</span>` : '';
    get('next').innerHTML = next
      ? chip(next,true) + after.map(i=>chip(i)).join('') + anytime
      : `${plan.items.length ? '<p class="rb-empty">Nothing else is timed.</p>' : ''}
         <button type="button" class="rb-add" data-pd="add-event">${icon('plus')} Add an event</button>${anytime}`;
  }

  function paint() {
    const focus = document.activeElement;
    const restore = focus && root.contains(focus) && focus.dataset.pd ? focus.dataset : null;
    const hour = new Date().getHours();
    const greeting = hour<12?'morning':hour<17?'afternoon':'evening';
    get('title').textContent='Good '+greeting+(store.firstName?', '+store.firstName:'');
    get('date').textContent = longDate(selected);
    get('today').hidden = selected===today();
    studio = store.studio?.() || [];
    const start=monday(selected);
    const counts=new Map();
    for(const r of rows) if(!finished(r)) counts.set(r.date,(counts.get(r.date)||0)+1);
    get('week').innerHTML=days.map((name,n)=>{
      const key=addDays(start,n), count=counts.get(key)||0;
      return `<button data-pd="pick" data-day="${key}" aria-pressed="${key===selected}" ${key===today()?'aria-current="date"':''}
        aria-label="${longDate(key)}, ${count} items"><span>${name}</span><b>${dateOf(key).getDate()}</b><i data-busy="${!!count}"></i></button>`;
    }).join('');
    paintList();
    paintHero();
    if (get('search').open) paintSearch();
    if (get('calendar').open) paintMonth();
    if (get('message').open) paintMessage();
    if (dialog.open) paintSource();
    if (restore && !focus.isConnected) {
      const same = [...root.querySelectorAll('[data-pd]')].filter(b=>['pd','id','kind','day'].every(k=>b.dataset[k]===restore[k]));
      (same.find(b=>b.classList[0]===focus.classList[0]) || same[0])?.focus({preventScroll:true});
    }
  }

  function paintMessage() {
    const message = findSource('message',messageId);
    get('sender').textContent = message?.title || 'Inbox';
    get('received').textContent = message?.meta || '';
    get('message-body').textContent = message?.details || 'This message is unavailable.';
    const read = $('[data-pd="read"]');
    read.textContent = message?.read ? 'Mark unread' : 'Mark read';
    read.disabled = !message;
    get('message').querySelector('[data-pd="follow"]').disabled = !message;
  }

  function openMessage(id) {
    messageId = id;
    error('',get('message').querySelector('.pd-error'));
    paintMessage();
    get('message').showModal();
  }

  function paintSource() {
    const box = get('source');
    box.hidden = !source;
    if (!source) return;
    const origin = sourceOf(source);
    if (!origin) {
      box.textContent='The original item is unavailable.';
      return;
    }
    const label = origin.kind==='vault' ? vaultTypes[origin.type] : kindLabel[origin.kind];
    const title = esc(origin.title);
    const link = origin.kind==='vault' && origin.url
      ? `<a href="${esc(origin.url)}" target="_blank" rel="noopener noreferrer">${title}${icon('external')}</a>`
      : title;
    box.innerHTML = `<strong>${label} · ${link}</strong>${origin.details?`<p>${esc(origin.details)}</p>`:''}`;
  }

  function followUp(item) {
    if (!item) return;
    const prefix = item.kind==='message'?'Follow up with ':item.kind==='vault'
      ? ({article:'Read ',book:'Read ',video:'Watch '}[item.type] || 'Review ') : '';
    const title = prefix+item.title;
    openEditor('task',null,{title:title.slice(0,160), group:item.group || ''}, {kind:item.kind,id:item.id});
    field('title').select();
  }

  function configureQuick() {
    const type = get('quick').elements.type.value;
    const quick = get('quick').elements.quick;
    quick.placeholder = {task:'Add a task…',note:'Add a note…',event:'Event title…',reminder:'Remind me…'}[type];
    const more = type==='event' || type==='reminder';
    get('quick').querySelector('[data-pd=details]').hidden = more;
    const submit = get('quick').querySelector('[type=submit]');
    submit.title=more?'Set time':'Add';
    submit.setAttribute('aria-label', more?'Set time':'Add '+type);
  }

  function selectDay(day) {
    selected = day;
    get('mode').value = 'day';
    get('list').scrollTop=0;
    suite.setDay(day);
    paint();
  }
  function configure() {
    const kind = field('kind').value;
    const event = kind==='event', reminder = kind==='reminder';
    const allDay = event && field('allDay').checked;
    const timed = !allDay && kind!=='note' && Boolean(field('time').value);
    get('repeat').hidden = Boolean(editing) || kind==='note';
    get('offsets').hidden = get('repeat').hidden || field('repeat').value!=='custom';
    field('offsets').required = !get('offsets').hidden;
    get('copy-help').hidden = get('repeat').hidden || field('repeat').value==='once';
    get('all-day').hidden = !event;
    get('time').hidden = kind==='note' || allDay;
    get('end').hidden = !event || allDay;
    get('important').hidden = kind!=='task' && kind!=='note';
    get('from-note').hidden = editing?.kind!=='note' || kind!=='note';
    get('lead').hidden = !timed || reminder;
    get('help').hidden = kind==='note';
    field('time').required = (event && !allDay) || reminder;
    field('end').required = event && !allDay;
    form.querySelector('[data-pd=export]').hidden = (!timed && !allDay) || !editing;
    form.querySelector('[data-pd=delete]').hidden = !editing;
    form.querySelector('[type=submit]').textContent = editing?'Save changes':'Add '+kinds[kind].toLowerCase();
    get('edit-title').textContent = (editing?'Edit ':'New ')+kinds[kind].toLowerCase();
  }
  function openEditor(kind, item, draft, ref, quick = false) {
    if (writing) return;
    editing = item;
    source = ref || item?.source;
    fromQuick = quick;
    form.reset();
    const defaults = {kind, date:selected, time:kind==='event'||kind==='reminder'?'09:00':'', end:'10:00', group:''};
    const values = {...defaults,...item};
    values.important = values.important ? '1' : '0';
    values.allDay = values.kind==='event' && !values.time;
    Object.assign(values,draft);
    for (const el of form.elements) {
      if (!el.name || !Object.hasOwn(values,el.name)) continue;
      if (el.type==='checkbox') el.checked = !!values[el.name];
      else el.value = values[el.name];
    }
    error('',form.querySelector('.pd-error'));
    configure();
    paintSource();
    dialog.showModal();
  }
  function readForm() {
    const v = name => field(name).value.trim();
    const kind = v('kind'), date = v('date');
    const allDay = kind==='event' && field('allDay').checked;
    const time = kind==='note'||allDay?'':v('time'), end = kind==='event'&&!allDay?v('end'):'';
    const title = v('title');
    if (!title) throw new Error('Add a title.');
    if (end && (end<=time || stamp(date,end)<=stamp(date,time))) throw new Error('Choose an end after the start on the same day.');
    const lead = kind==='reminder'?0:time?Number(v('lead')):-1;
    const same = editing?.kind===kind && editing.date===date && editing.time===time && editing.lead===lead;
    return {kind, title, date, time, end, lead, details:v('details'), group:v('group'),
      ...(editing?.paper ? {paper:''} : {}),
      ...(source ? {source} : {}),
      important:(kind==='task' || kind==='note') && v('important')==='1',
      done:kind==='task' && editing?.kind==='task' ? editing.done : false,
      dismissed:same?editing.dismissed:false, snooze:same?editing.snooze:0};
  }
  async function commit(remove = false) {
    if (writing) return;
    const message = form.querySelector('.pd-error');
    let entry, copies;
    if (!remove) {
      try {
        entry=readForm();
        if (!editing) {
          copies = occurrences(entry, entry.kind==='note'?'once':field('repeat').value, field('offsets').value);
          if (copies.length>1) {
            const series = crypto.randomUUID();
            copies.forEach(copy=>{copy.series=series;});
          }
        }
      } catch(e) { error(e.message,message); return; }
    } else if (!editing || !confirm('Delete this item?')) return;
    const id = editing?.id;
    writing = true;
    const inputs = [...form.elements];
    inputs.forEach(el=>{el.disabled=true;});
    form.querySelector('[type=submit]').textContent='Saving…';
    const ok = await save(()=>remove ? store.remove(id) : id ? store.change(id,entry) : store.create(copies),message);
    inputs.forEach(el=>{el.disabled=false;});
    writing = false;
    if (alive) configure();
    if (ok) {
      if (fromQuick==='jot') clearJot();
      else if (fromQuick) get('quick').elements.quick.value = '';
      dialog.close();
      if (entry) {
        selectDay(entry.date);
      }
    }
  }
  if(!/Mac|iPhone|iPad/.test(window.navigator.platform||'')) $('.pd-bottom kbd').textContent='Ctrl K';
  const expanded=get('expanded'),plan=get('plan'),grid=$('.pd-bento');
  function expandPlan() {
    expanded.append(plan);
    expanded.showModal();
  }
  listen(expanded,'close',()=>grid.insertBefore(plan,$('#fc-card')));
  const jot=get('jot'), jotKey='studio-jot:'+store.owner;
  function persistJot(){
    if(!store.owner || store.demo) return;
    try {
      if(jot.value) window.sessionStorage.setItem(jotKey,jot.value);
      else window.sessionStorage.removeItem(jotKey);
    } catch {}
  }
  function updateJot() {
    const text=jot.value.trim(), link=!!safeLink(text) && !/\s/.test(text);
    get('jot-save').textContent=link?'Save link':'Save note';
    get('jot-save').disabled=!text;
    $('[data-pd=jot-task]').disabled=!text;
  }
  async function captureJot(task) {
    if(jot.disabled) return;
    const text=jot.value.trim();
    if(!text) return jot.focus();
    const title=text.split('\n')[0].slice(0,160),group='';
    const details=text.slice(title.length).trim();
    if(task){
      openEditor('task',null,{title,details,group},null,'jot');
    } else if(safeLink(text) && !/\s/.test(text)){
      vault.capture({url:text,type:youtubeId(text)?'video':'link',group},clearJot);
    } else {
      jot.disabled=true;
      const ok=await save(()=>store.create([{...resourceFrom({type:'note',title,details,group}),savedAt:Date.now()}]));
      jot.disabled=false;
      if(ok) { clearJot(); store.notify?.('Note saved to the vault.'); }
    }
  }
  function clearJot(){jot.value='';persistJot();updateJot();}
  listen(jot,'input',()=>{persistJot();updateJot();});
  listen(jot,'keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();captureJot(false);}});
  listen(document,'keydown',e=>{
    if(root.hidden || !ready || $('dialog[open]') || !(e.metaKey||e.ctrlKey) || e.key.toLowerCase()!=='k') return;
    e.preventDefault();
    $('.pd-bottom [data-pd=browse]').click();
  });
  updateJot();

  listen(field('allDay'),'change',configure);
  listen(field('kind'),'change',configure);
  listen(field('repeat'),'change',configure);
  listen(field('time'),'input',configure);
  listen(form,'submit',e=>{e.preventDefault();commit();});
  listen(dialog,'cancel',e=>{ if (writing && connected) e.preventDefault(); });
  listen(get('query'),'input',paintSearch);
  listen(get('mode'),'change',paint);
  configureQuick();
  listen(get('quick').elements.type,'change',configureQuick);
  // The finished group is re-rendered as data changes. Save its state on user toggles only.
  listen(get('list'),'click',e=>{
    if (e.target.closest('#pd-finished summary')) showFinished = !get('finished').open;
  });
  function captureDetails() {
    const fields = get('quick').elements;
    openEditor(fields.type.value,null,{title:fields.quick.value.trim()},null,true);
  }
  listen(get('quick'),'submit',async e=>{
    e.preventDefault();
    const input = get('quick').elements.quick;
    const kind = get('quick').elements.type.value;
    const title = input.value.trim();
    if (input.disabled) return;
    if (!title || !['task','note'].includes(kind)) return captureDetails();
    input.disabled=true;
    const ok = await save(()=>store.create([{kind, date:selected, title, group:'', details:'',
      time:'',end:'',lead:-1,snooze:0,important:false,done:false,dismissed:false}]));
    if (ok) {
      input.value='';
      get('mode').value='day';
      paint();
    }
    input.disabled=false;
    if (alive) input.focus();
  });

  listen(root,'click',async e=>{
    const b = e.target.closest('[data-pd]');
    if (!b || b.disabled) return;
    const action = b.dataset.pd;
    const item = find(b.dataset.id);
    switch (action) {
      case 'cancel': b.closest('dialog').close(); return;
      case 'start-focus': if (item && focusTimer.start(item) && expanded.open) expanded.close(); return;
      case 'resource': get('search').close(); vault.openById(b.dataset.id); return;
      case 'lookup': get('search').close(); ids.open(b.dataset.id); return;
      case 'bento-item': get('search').close(); suite.openById(b.dataset.kind, b.dataset.id); return;
      case 'expand-plan': expandPlan(); return;
      case 'links-edit': settings.open(preferences); if(!preferences.links.length)get('settings').querySelector('[data-pd=add-link]').click(); return;
      case 'notes': vault.browseNotes(); return;
      case 'jot-save': case 'jot-task': captureJot(action==='jot-task'); return;
      case 'start-write': store.openWriting?.({kind:'editor'}); return;
      case 'details': captureDetails(); return;
      case 'add-event': openEditor('event',null,{},null); return;
      case 'unread': store.openInbox?.(); return;
      case 'late': get('mode').value='past'; paint(); return;
      case 'reset': selectDay(today()); return;
      case 'write': {
        const writing = findSource(b.dataset.kind,b.dataset.id);
        if (writing) { get('search').close(); store.openWriting?.(writing); }
        return;
      }
      case 'message': get('search').close(); openMessage(b.dataset.id); return;
      case 'read': {
        const message = findSource('message',messageId);
        if (!message) return;
        const box = get('message'), alert = box.querySelector('.pd-error');
        b.disabled=true;
        try {
          await store.setRead(message,!message.read);
          if (alive && message.id===messageId) box.close();
        } catch { if (alive) error('Could not update the message. Please try again.',alert); }
        finally { b.disabled=false; }
        return;
      }
      case 'draft': case 'follow': {
        if (dialog.open) {
          if (editing?.kind!=='note') return;
          if (field('title').value!==editing.title || field('details').value!==editing.details ||
              field('date').value!==editing.date || field('group').value!==editing.group ||
              (field('important').value==='1')!==!!editing.important) {
            return error('Save your changes before continuing.',form.querySelector('.pd-error'));
          }
          if (action==='draft') {
            if (await store.startDraft(editing)) dialog.close();
          } else {
            dialog.close();
            followUp(editing);
          }
        } else {
          get('message').close();
          followUp(findSource('message',messageId));
        }
        return;
      }
      case 'remove-task': {
        if (item?.kind!=='task' || !item.done) return;
        const description=`“${item.title}” · ${longDate(item.date)}\nOnly this task will be removed.`;
        const approved=store.confirmTaskDelete ? await store.confirmTaskDelete(description)
          : window.confirm('Delete completed task?\n'+description);
        if (!approved || !alive) return;
        const current=find(item.id);
        const message=get('plan-error');
        if (!current?.done || current.kind!=='task' || current.title!==item.title || current.date!==item.date)
          return error('This task changed. Review it before deleting.',message);
        b.disabled=true;
        const ok=await save(()=>store.remove(item.id),message);
        if (ok) {
          store.notify?.('Completed task deleted.');
          (get('list').querySelector('.pd-remove-task') || get('list')).focus({preventScroll:true});
        } else b.disabled=false;
        return;
      }
      case 'delete': commit(true); return;
      case 'export': {
        if (!form.reportValidity()) return;
        try {
          downloadCalendar({...readForm(),id:editing.id},field('date').value);
        } catch(err) { error(err.message,form.querySelector('.pd-error')); }
        return;
      }
      case 'import':
        get('calendar').close();
        transfer.open();
        return;
      case 'export-month': downloadCalendar(monthEvents(),month.slice(0,7)); return;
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
      case 'prev': case 'next':
        selectDay(addDays(selected,action==='prev'?-7:7));
        month = monthStart(selected);
        paintMonth();
        return;
      case 'pick': case 'today':
        get('calendar').close();
        selectDay(action==='pick'?b.dataset.day:today());
        get('week').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
        return;
      case 'edit': case 'peek':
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
      if (patch.done) showFinished=true;
      const success=await save(()=>store.change(item.id,patch),get('plan-error'));
      if(success && patch.done) {
        const list=get('list');
        const row=[...list.querySelectorAll('.pd-done .pd-check')].find(el=>el.dataset.id===item.id);
        if(row) {
          const bounds=list.getBoundingClientRect(),rect=row.getBoundingClientRect();
          if (rect.bottom>bounds.bottom) list.scrollTop+=rect.bottom-bounds.bottom+5;
          else if (rect.top<bounds.top) list.scrollTop-=bounds.top-rect.top+5;
        }
      }
      b.disabled=false;
    }
  });

  function tick() {
    if (!alive || !ready) return;
    if (lastTick===minute()) {
      // Snoozes can expire between minute boundaries.
      const due = rows.filter(i=>alarmAt(i)<=Date.now()).sort((a,b)=>alarmAt(a)-alarmAt(b));
      if (due.map(i=>i.id + '/' + alarmAt(i)).join('|') !== lastDue) paint();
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
    const first = !ready;
    preferences = preferencesFrom(next.find(row=>row.id==='preferences'));
    rows = next.filter(i=>Object.hasOwn(kinds,i.kind) && typeof i.title==='string' &&
      validDay(i.date) && [i.time,i.end].every(t=>t==='' || /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))
      // Preserve labels on entries created by older versions.
      .map(i=>({...i,group:String(i.paper || i.group || '')})).sort(byTime);
    ids.update(next);
    vault.update(next,rows.filter(i=>i.kind==='note'));
    suite.update(next, rows, selected);
    paintPreferences();
    focusTimer.update([...rows.filter(i=>i.kind==='task' && !i.done),...suite.focusTargets(),...vault.resources()]);
    if(first && !resume) {
      try { if(store.owner && !store.demo) jot.value=window.sessionStorage.getItem(jotKey)||''; } catch {}
      updateJot();
    }
    if (first && resume) {
      if (validDay(resume.day)) selected = resume.day;
      if (Object.hasOwn(views,resume.mode)) get('mode').value = resume.mode;
      if (Object.hasOwn(kinds,resume.quickType)) get('quick').elements.type.value = resume.quickType;
      showFinished = resume.showFinished !== false;
      configureQuick();
      get('quick').elements.quick.value = resume.quick || '';
      jot.value=resume.jot||'';
      updateJot();
    }
    vault.paintCard();
    ready=true;
    lastTick=minute();
    get('wait').hidden=true;
    get('body').hidden=false;
    status();
    paint();
    if (first && resume) {
      vault.restore(resume.vault,!root.hidden,clearJot);
      get('list').scrollTop=resume.planScroll||0;
      if (!root.hidden) restorePanel(resume);
    }
    resume = null;
  },()=>{
    if (!alive) return;
    ready=false;
    rows=[];
    clearJot();
    ids.lock();
    vault.dispose();
    focusTimer.dispose();
    suite.dispose();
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
  function snapshot() {
    if (!ready) return resume;
    const panel = $('dialog[open]:not(#pd-expanded)') || $('dialog[open]');
    const view = {
      expanded:expanded.open,vault:vault.snapshot(),jot:jot.value,planScroll:get('list').scrollTop,
      day:selected, month, mode:get('mode').value,
      quick:get('quick').elements.quick.value, quickType:get('quick').elements.type.value, showFinished,
      panel:panel?.id, scroll:window.scrollY, panelScroll:panel?.scrollTop,
    };
    if (panel===get('message')) view.messageId = messageId;
    if (panel?.id==='id-dialog') view.lockedId=ids.activeId();
    if (panel===get('search')) {
      view.query = get('query').value;
      view.resultsScroll = get('results').scrollTop;
    } else if (panel===dialog && !writing) {
      view.id = editing?.id;
      view.source = source;
      view.fromQuick = fromQuick;
      view.draft = Object.fromEntries([...form.elements].filter(el=>el.name)
        .map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]));
    } else if (panel===get('settings')) view.settings = settings.snapshot();
    return view;
  }
  function restorePanel(view) {
    if(view.expanded) expandPlan();
    if (view.panel==='id-dialog') {
      if(!view.lockedId) root.querySelector('[data-pd=id-add]').click();
    }
    else if (view.panel==='fc-settings') root.querySelector('[data-pd=timer-config]').click();
    else if (view.panel==='pd-message' && view.messageId) openMessage(view.messageId);
    else if (view.panel==='pd-calendar') {
      month = validDay(view.month) ? monthStart(view.month) : monthStart(selected);
      paintMonth();
      get('calendar').showModal();
    } else if (view.panel==='pd-search') {
      get('query').value = view.query || '';
      paintSearch();
      get('search').showModal();
      get('results').scrollTop = view.resultsScroll || 0;
    } else if (view.panel==='pd-edit' && view.draft && (!view.id || find(view.id))) {
      openEditor(view.draft.kind,find(view.id),view.draft,view.source,view.fromQuick);
    } else if (view.panel==='pd-settings') settings.open(view.settings || preferences);
    else if (view.panel==='pd-import') transfer.open();
    const panel = $('dialog[open]:not(#pd-expanded)') || $('dialog[open]');
    if (panel) panel.scrollTop = view.panelScroll || 0;
    window.scrollTo({top:view.scroll || 0,behavior:'instant'});
  }
  function dispose() {
    alive=false;
    clearJot();
    ids.dispose();
    vault.dispose();
    focusTimer.dispose();
    suite.dispose();
    transfer.stop();
    stop?.();
    clearInterval(timer);
    listeners.abort();
    store.alert?.(0,false);
    root.querySelectorAll('dialog[open]').forEach(d=>d.close());
    root.replaceChildren();
  }
  return {dispose,snapshot,lockIds:ids.lock,refresh() { if (alive && ready) paint(); }};
}
