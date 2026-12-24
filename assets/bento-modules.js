import { addDays, dateOf, keyOf, monday } from './planner-dates.js';
import { safeLink } from './planner-settings.js';

const validDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && keyOf(dateOf(d)) === d;
const todayKey = () => keyOf(new Date());
// "24 Dec", with the year only when it differs from the current one by more than a few months.
const niceDay = day => {
  if (!validDay(day)) return '';
  const far = Math.abs(dateOf(day) - dateOf(todayKey())) > 200 * 86400000;
  return dateOf(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(far && { year: 'numeric' }) });
};

/* ============================================================================
   1. PROCEDURAL WEB AUDIO FOCUS SOUNDSCAPES (100% OFFLINE, ZERO EXTERNAL MEDIA)
   ============================================================================ */
export const SOUNDSCAPES = {
  off: 'Silence',
  brown: 'Brown noise',
  rain: 'Soft rain',
  drone: 'Warm drone',
};

export function createSoundscape() {
  let ctx = null, master = null, nodes = [], active = 'off', volume = 0.24;

  const stopNodes = () => {
    for (const n of nodes) {
      try { n.stop?.(); } catch {}
      try { n.disconnect?.(); } catch {}
    }
    nodes = [];
  };

  function ensure() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume?.().catch(() => {});
    return ctx;
  }

  function play(mode) {
    active = Object.hasOwn(SOUNDSCAPES, mode) ? mode : 'off';
    stopNodes();
    if (active === 'off') return active;
    const ac = ensure();
    if (!ac) return 'off';

    if (active === 'brown' || active === 'rain') {
      const len = ac.sampleRate * 3;
      const buf = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) {
        const out = buf.getChannelData(c);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = active === 'brown' ? (last + 0.02 * w) / 1.02 : 0.88 * last + 0.12 * w;
          out[i] = last * (active === 'brown' ? 3.2 : 1.9);
        }
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = active === 'brown' ? 'lowpass' : 'bandpass';
      filter.frequency.value = active === 'brown' ? 320 : 1050;
      filter.Q.value = active === 'brown' ? 0.7 : 0.45;
      src.connect(filter);
      filter.connect(master);
      src.start();
      nodes = [src, filter];
    } else if (active === 'drone') {
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.connect(master);
      nodes = [filter];
      for (const freq of [110, 164.81, 220]) {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        g.gain.value = freq === 110 ? 0.22 : 0.11;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        nodes.push(osc, g);
      }
    }
    return active;
  }

  return {
    play,
    setVolume(v) {
      const n = Number(v);
      if (!Number.isFinite(n)) return;
      volume = Math.max(0.02, Math.min(0.8, n));
      if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
    },
    dispose() {
      stopNodes();
      active = 'off';
      if (ctx) { ctx.close?.().catch(() => {}); ctx = null; master = null; }
    },
    get current() { return active; },
  };
}

/* ============================================================================
   2. PURE DATA MODELS & COMPUTATIONS (TESTABLE IN NODE WITHOUT DOM)
   ============================================================================ */
export const HABIT_COLORS = ['#3d5284', '#2f6f5e', '#a66828', '#8f475e', '#65508f', '#3d7047'];
export const MOODS = [
  { value: 5, label: 'Energized', symbol: '✦' },
  { value: 4, label: 'Focused', symbol: '◉' },
  { value: 3, label: 'Calm', symbol: '◐' },
  { value: 2, label: 'Tired', symbol: '◔' },
  { value: 1, label: 'Stretched', symbol: '◌' },
];

export function daysRemaining(targetDate, fromDay = todayKey()) {
  if (!validDay(targetDate) || !validDay(fromDay)) return null;
  return Math.round((dateOf(targetDate).getTime() - dateOf(fromDay).getTime()) / 86400000);
}

export function goalProgress(g) {
  const list = Array.isArray(g?.milestones) ? g.milestones : [];
  if (list.length) return Math.round((list.filter(m => m?.done).length / list.length) * 100);
  const n = Number(g?.progress);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
}

export function goalFrom(data = {}) {
  const title = String(data.title || '').trim().slice(0, 120);
  if (!title) throw new Error('Enter a goal title.');
  const milestones = Array.isArray(data.milestones)
    ? data.milestones
        .map(m => ({ text: String(m?.text || '').trim().slice(0, 120), done: m?.done === true }))
        .filter(m => m.text)
        .slice(0, 20)
    : [];
  const raw = Number(data.progress);
  const progress = milestones.length
    ? Math.round((milestones.filter(m => m.done).length / milestones.length) * 100)
    : Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : 0;
  return {
    kind: 'goal',
    title,
    category: String(data.category || '').trim().slice(0, 40),
    targetDate: validDay(data.targetDate) ? data.targetDate : '',
    progress,
    milestones,
    pinned: data.pinned === true,
    completed: data.completed === true || progress >= 100,
    notes: String(data.notes || '').trim().slice(0, 2000),
    updatedAt: Date.now(),
  };
}

export function habitFrom(data = {}) {
  const title = String(data.title || '').trim().slice(0, 80);
  if (!title) throw new Error('Enter a habit name.');
  const completions = [...new Set((Array.isArray(data.completions) ? data.completions : []).filter(validDay))].sort();
  const color = typeof data.color === 'string' && /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : HABIT_COLORS[0];
  return {
    kind: 'habit',
    title,
    category: String(data.category || '').trim().slice(0, 32),
    color,
    completions,
    archived: data.archived === true,
  };
}

export function currentStreak(completions = [], today = todayKey()) {
  const set = new Set(completions);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (set.has(cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function bestStreak(completions = []) {
  const sorted = [...new Set(completions.filter(validDay))].sort();
  let best = 0, run = 0, prev = '';
  for (const day of sorted) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    if (run > best) best = run;
    prev = day;
  }
  return best;
}

export function heatmapMatrix(habits, weeks = 12, endDay = todayKey()) {
  const totalDays = weeks * 7;
  const startDay = addDays(endDay, -(totalDays - 1));
  const counts = new Map();
  for (const h of habits) for (const d of h.completions) counts.set(d, (counts.get(d) || 0) + 1);
  const maxH = Math.max(1, habits.length);
  return Array.from({ length: totalDays }, (_, i) => {
    const day = addDays(startDay, i);
    const done = counts.get(day) || 0;
    const r = done / maxH;
    const level = done === 0 ? 0 : r <= 0.25 ? 1 : r <= 0.5 ? 2 : r <= 0.75 ? 3 : 4;
    return { day, done, total: habits.length, level, col: Math.floor(i / 7), row: i % 7 };
  });
}

export function radarFrom(data = {}) {
  const title = String(data.title || '').trim().slice(0, 100);
  if (!title) throw new Error('Enter a title.');
  const amount = Number(data.amount);
  const cycle = ['once', 'monthly', 'quarterly', 'yearly'].includes(data.cycle) ? data.cycle : 'monthly';
  const currency = ['INR', 'USD', 'EUR', 'GBP'].includes(String(data.currency || 'INR').toUpperCase())
    ? String(data.currency || 'INR').toUpperCase()
    : 'INR';
  return {
    kind: 'admin_item',
    title,
    category: String(data.category || '').trim().slice(0, 32),
    dueDate: validDay(data.dueDate) ? data.dueDate : '',
    cycle,
    amount: Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) / 100 : 0,
    currency,
    url: data.url ? safeLink(data.url) : '',
    notes: String(data.notes || '').trim().slice(0, 500),
    paid: data.paid === true,
  };
}

export function advanceDueDate(day, cycle) {
  if (!validDay(day) || cycle === 'once') return day;
  const d = dateOf(day);
  if (cycle === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (cycle === 'quarterly') d.setMonth(d.getMonth() + 3);
  else if (cycle === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return keyOf(d);
}

export function monthlyBurnINR(items = []) {
  return items
    .filter(i => !i.paid && i.currency === 'INR' && i.amount > 0)
    .reduce((sum, i) => {
      if (i.cycle === 'monthly') return sum + i.amount;
      if (i.cycle === 'quarterly') return sum + i.amount / 3;
      if (i.cycle === 'yearly') return sum + i.amount / 12;
      return sum;
    }, 0);
}

const WMO_TEXT = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Snow', 80: 'Rain showers',
  81: 'Heavy showers', 95: 'Thunderstorm',
};
export const wmoLabel = code => WMO_TEXT[code] || 'Fair';

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function computePulse({ rows = [], habits = [], goals = [], focusLogs = [], today = todayKey() }) {
  const todayTasks = rows.filter(r => r.kind === 'task' && r.date === today);
  const doneTasks = todayTasks.filter(r => r.done).length;
  const doneHabits = habits.filter(h => h.completions.includes(today)).length;
  const focusToday = focusLogs.filter(f => f.date === today).reduce((s, f) => s + (Number(f.minutes) || 0), 0);

  const parts = [];
  if (todayTasks.length) parts.push(doneTasks / todayTasks.length);
  if (habits.length) parts.push(doneHabits / habits.length);
  if (focusToday > 0 || !parts.length) parts.push(Math.min(1, focusToday / 90));
  const score = parts.length ? Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100) : 0;

  const spark = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const tDone = rows.filter(r => r.kind === 'task' && r.date === day && r.done).length;
    const hDone = habits.filter(h => h.completions.includes(day)).length;
    const fMin = focusLogs.filter(f => f.date === day).reduce((s, f) => s + (Number(f.minutes) || 0), 0);
    return { day, label: DAY_LETTERS[dateOf(day).getDay()], value: tDone * 15 + hDone * 20 + fMin };
  });

  return {
    score,
    tasksOpen: todayTasks.length - doneTasks,
    tasksDone: doneTasks,
    habitsDone: doneHabits,
    habitsTotal: habits.length,
    focusToday,
    activeGoals: goals.filter(g => !g.completed).length,
    spark,
  };
}

export function sanitizeBackup(records = []) {
  // Never export encrypted Private IDs or malformed records.
  const allowed = new Set([
    'task', 'event', 'reminder', 'note', 'vault', 'goal', 'habit',
    'journal', 'admin_item', 'focus_log',
  ]);
  return records
    .filter(r => r && (r.id === 'preferences' || allowed.has(r.kind)))
    .map(({ id, ...rest }) => (id === 'preferences' ? { id, ...rest } : rest));
}

export function journalMarkdown(entries = []) {
  const moodLabel = v => MOODS.find(m => m.value === v)?.label || 'Unset';
  const blocks = entries.map(e => [
    `## ${e.date} · ${moodLabel(e.mood)}`,
    e.highlight ? `**Highlight:** ${e.highlight}` : '',
    e.learning ? `**Learned / Gratitude:** ${e.learning}` : '',
    e.tomorrow ? `**Tomorrow's focus:** ${e.tomorrow}` : '',
  ].filter(Boolean).join('\n\n'));
  return ['# Daily Reflections', ...blocks].join('\n\n---\n\n') + '\n';
}

/* ============================================================================
   3. BENTO MARKUP FOR CLEAN TILES & DIALOGS (NO TOP FILTERS)
   ============================================================================ */
export function pulseTileHTML() {
  return `<section id="ps-card" class="pd-tile" aria-labelledby="ps-heading">
    <header><h2 id="ps-heading">Life pulse</h2><span id="ps-badge" class="bento-pill">Today</span></header>
    <div id="ps-body"></div>
  </section>`;
}

export function weatherTileHTML() {
  return `<section id="wx-card" class="pd-tile" aria-labelledby="wx-heading">
    <header><h2 id="wx-heading">Weather</h2><button type="button" class="desk-action" data-wx="config">Set city</button></header>
    <div id="wx-body"></div>
  </section>`;
}

export function habitsTileHTML() {
  return `<section id="hb-card" class="pd-tile" aria-labelledby="hb-heading">
    <header>
      <h2 id="hb-heading">Habits &amp; consistency <span id="hb-summary"></span></h2>
      <div class="desk-tools">
        <span id="hb-rate" class="bento-pill" hidden></span>
        <button type="button" class="desk-action" data-hb="new">Add habit</button>
      </div>
    </header>
    <div class="hb-split">
      <div id="hb-list"></div>
      <div id="hb-heatmap" aria-label="12-week habit consistency heatmap"></div>
    </div>
    <p id="hb-error" class="pd-error" role="alert" hidden></p>
  </section>`;
}

export function goalsTileHTML() {
  return `<section id="gl-card" class="pd-tile" aria-labelledby="gl-heading">
    <header><h2 id="gl-heading">Goals &amp; countdowns <span id="gl-count"></span></h2>
      <button type="button" class="desk-action" data-gl="new">Add goal</button></header>
    <div id="gl-list"></div>
    <p id="gl-error" class="pd-error" role="alert" hidden></p>
  </section>`;
}

export function journalTileHTML() {
  return `<section id="jr-card" class="pd-tile" aria-labelledby="jr-heading">
    <header>
      <h2 id="jr-heading">Daily reflection <span id="jr-day-label"></span></h2>
      <button type="button" class="desk-action" data-jr="history">History</button>
    </header>
    <div class="jr-moods" role="group" aria-label="Mood and energy">
      ${MOODS.map(m => `<button type="button" class="jr-mood" data-jr="mood" data-value="${m.value}" aria-pressed="false" title="${m.label}"><span aria-hidden="true">${m.symbol}</span><small>${m.label}</small></button>`).join('')}
    </div>
    <form id="jr-form" autocomplete="off">
      <textarea name="highlight" rows="1" maxlength="600" enterkeyhint="done" placeholder="Win or highlight of the day…" aria-label="Highlight"></textarea>
      <textarea name="learning" rows="1" maxlength="600" enterkeyhint="done" placeholder="Key learning or gratitude…" aria-label="Learning"></textarea>
      <textarea name="tomorrow" rows="1" maxlength="300" enterkeyhint="done" placeholder="Tomorrow's #1 priority…" aria-label="Tomorrow priority"></textarea>
      <div class="jr-foot">
        <span id="jr-state" class="pd-small" role="status"></span>
        <button type="submit" class="desk-action jr-save-btn">Save check-in</button>
      </div>
      <p id="jr-error" class="pd-error" role="alert" hidden></p>
    </form>
  </section>`;
}

export function radarTileHTML() {
  return `<section id="ad-card" class="pd-tile" aria-labelledby="ad-heading">
    <header><h2 id="ad-heading">Renewals &amp; bills</h2>
      <button type="button" class="desk-action" data-ad="new">Add item</button></header>
    <p id="ad-burn" hidden></p>
    <div id="ad-list"></div>
    <p id="ad-error" class="pd-error" role="alert" hidden></p>
  </section>`;
}

export function extraDialogsHTML(icon, button) {
  return `
  <dialog id="gl-dialog" aria-labelledby="gl-dialog-title">
    <form id="gl-form" autocomplete="off">
      <header><h2 id="gl-dialog-title">New goal</h2>${button('cancel', 'x', 'Close')}</header>
      <div class="pd-fields">
        <label class="pd-span">Goal or milestone<input name="title" required maxlength="120" placeholder="e.g. Complete Modern History revision"></label>
        <label>Category<input name="category" maxlength="40" placeholder="Exam, Project, Health…"></label>
        <label>Target date<input type="date" name="targetDate" min="1900-01-01" max="9999-12-31"></label>
        <label class="pd-span">Progress (<span id="gl-pct-val">0</span>%)<input type="range" name="progress" min="0" max="100" step="5" value="0"></label>
        <label class="pd-span">Milestones (one per line, optional — overrides slider)<textarea name="milestonesText" rows="3" maxlength="2000" placeholder="Read core chapters&#10;Solve previous year papers&#10;Write summary notes"></textarea></label>
        <label class="pd-span">Notes<textarea name="notes" rows="2" maxlength="2000" placeholder="Key strategy or next milestone"></textarea></label>
        <label class="pv-favorite"><input type="checkbox" name="pinned">Pin to top</label>
        <label class="pv-favorite"><input type="checkbox" name="completed">Mark achieved</label>
      </div>
      <p class="pd-error" role="alert" hidden></p>
      <footer>
        <button type="button" class="pd-danger" data-gl="delete">Delete</button>
        <button type="button" data-pd="cancel">Cancel</button>
        <button type="submit" class="pd-primary">Save goal</button>
      </footer>
    </form>
  </dialog>

  <dialog id="hb-dialog" aria-labelledby="hb-dialog-title">
    <form id="hb-form" autocomplete="off">
      <header><h2 id="hb-dialog-title">New habit</h2>${button('cancel', 'x', 'Close')}</header>
      <div class="pd-fields">
        <label class="pd-span">Habit name<input name="title" required maxlength="80" placeholder="e.g. Daily current affairs, 30m walk"></label>
        <label class="pd-span">Category<input name="category" maxlength="32" placeholder="Study, Health, Craft…"></label>
        <div class="pd-span hb-colors" role="radiogroup" aria-label="Habit accent color">
          ${HABIT_COLORS.map((c, i) => `<label class="hb-swatch"><input type="radio" name="color" value="${c}" ${i === 0 ? 'checked' : ''}><i style="background:${c}"></i></label>`).join('')}
        </div>
      </div>
      <p class="pd-error" role="alert" hidden></p>
      <footer>
        <button type="button" class="pd-danger" data-hb="delete">Delete</button>
        <button type="button" data-pd="cancel">Cancel</button>
        <button type="submit" class="pd-primary">Save habit</button>
      </footer>
    </form>
  </dialog>

  <dialog id="ad-dialog" aria-labelledby="ad-dialog-title">
    <form id="ad-form" autocomplete="off">
      <header><h2 id="ad-dialog-title">New renewal or bill</h2>${button('cancel', 'x', 'Close')}</header>
      <div class="pd-fields">
        <label class="pd-span">Title<input name="title" required maxlength="100" placeholder="e.g. Domain renewal, Hostel rent, Wi-Fi"></label>
        <label>Amount<input type="number" name="amount" min="0" step="0.01" placeholder="0"></label>
        <label>Currency<select name="currency"><option value="INR">INR (₹)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option><option value="GBP">GBP (£)</option></select></label>
        <label>Cycle<select name="cycle"><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option><option value="once">One-time</option></select></label>
        <label>Next due date<input type="date" name="dueDate" min="1900-01-01" max="9999-12-31"></label>
        <label class="pd-span">Portal link (optional)<input name="url" inputmode="url" placeholder="https://…"></label>
        <label class="pd-span">Notes<input name="notes" maxlength="500" placeholder="Account info or reminder note"></label>
        <label class="pv-favorite"><input type="checkbox" name="paid">Settled / paid</label>
      </div>
      <p class="pd-error" role="alert" hidden></p>
      <footer>
        <button type="button" class="pd-danger" data-ad="delete">Delete</button>
        <button type="button" data-pd="cancel">Cancel</button>
        <button type="submit" class="pd-primary">Save</button>
      </footer>
    </form>
  </dialog>

  <dialog id="jr-history" aria-labelledby="jr-history-title">
    <header><h2 id="jr-history-title">Reflection archive</h2>${button('cancel', 'x', 'Close')}</header>
    <div id="jr-archive"></div>
    <footer>
      <button type="button" data-jr="export" title="Download all reflections as Markdown">${icon('down')} Export Markdown</button>
      <button type="button" data-pd="cancel" class="pd-primary">Close</button>
    </footer>
  </dialog>

  <dialog id="wx-dialog" aria-labelledby="wx-dialog-title">
    <form id="wx-form" autocomplete="off">
      <header><h2 id="wx-dialog-title">Local weather (Open-Meteo)</h2>${button('cancel', 'x', 'Close')}</header>
      <p class="pd-small">Search your city via Open-Meteo's open-source geocoder. No API key or GPS permission required. Saved in this browser only.</p>
      <div class="wx-search-row">
        <input name="city" placeholder="e.g. Hyderabad, Bengaluru, Pune" maxlength="80" required>
        <button type="submit" class="pd-primary">Search</button>
      </div>
      <p id="wx-status" class="pd-small" role="status"></p>
      <div id="wx-matches"></div>
      <footer>
        <button type="button" class="pd-danger" data-wx="clear">Clear city</button>
        <button type="button" data-pd="cancel">Close</button>
      </footer>
    </form>
  </dialog>

  <dialog id="bk-dialog" aria-labelledby="bk-title">
    <header><h2 id="bk-title">Export backup</h2>${button('cancel', 'x', 'Close')}</header>
    <p class="pd-small">Download a portable copy of your personal workspace as JSON or Markdown. Encrypted Private IDs are always excluded.</p>
    <div class="bk-actions">
      <button type="button" data-bk="json" class="pd-primary">${icon('down')} Export JSON</button>
      <button type="button" data-bk="md">${icon('down')} Export Markdown</button>
    </div>
    <footer><button type="button" data-pd="cancel">Close</button></footer>
  </dialog>`;
}

/* ============================================================================
   4. CONTROLLER MOUNTING ALL PERSONAL BENTO TILES
   ============================================================================ */
export function setupBentoSuite({ root, listen, store, save, error, esc, icon, onFocus }) {
  const $ = s => root.querySelector(s);
  let allRecords = [], rows = [], goals = [], habits = [], journals = [], radar = [], focusLogs = [];
  let selectedDay = todayKey();
  let editingGoal = null, editingHabit = null, editingRadar = null;
  let journalMood = 0, journalDirty = false, wxAbort = null;
  let allGoals = false, allRadar = false;
  const GOALS_SHOWN = 3, RADAR_SHOWN = 5;
  const moreButton = (attr, open, total, noun) => total > 0
    ? `<button type="button" class="bento-more" ${attr}="more" aria-expanded="${open}">${open ? 'Show fewer' : `Show all ${total} ${noun}`}</button>` : '';

  const WX_KEY = 'bento-weather-city';
  const safeGet = k => { try { return window.localStorage.getItem(k); } catch { return null; } };
  const safeSet = (k, v) => { try { if (v === null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch {} };

  function paintPulse() {
    const p = computePulse({ rows, habits, goals, focusLogs });
    const r = 34, circ = 2 * Math.PI * r, dash = circ * (1 - p.score / 100);
    const maxV = Math.max(30, ...p.spark.map(s => s.value));
    const bars = p.spark.map((s, i) => {
      const h = Math.max(4, Math.round((s.value / maxV) * 26));
      return `<g><rect x="${i * 15}" y="${28 - h}" width="10" height="${h}" rx="3" class="${i === 6 ? 'ps-bar-today' : 'ps-bar'}"><title>${s.day}</title></rect>
        <text x="${i * 15 + 5}" y="39" text-anchor="middle" class="ps-day-lbl">${s.label}</text></g>`;
    }).join('');
    $('#ps-badge').textContent = p.score >= 80 ? 'Strong pace' : p.score >= 40 ? 'In motion' : 'Fresh start';
    $('#ps-body').innerHTML = `<div class="ps-grid">
      <div class="ps-ring-wrap">
        <svg viewBox="0 0 84 84" class="ps-ring" role="img" aria-label="Daily momentum ${p.score}%">
          <circle cx="42" cy="42" r="${r}" class="ps-ring-bg"/>
          <circle cx="42" cy="42" r="${r}" class="ps-ring-fg" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dash.toFixed(1)}"/>
        </svg>
        <div class="ps-ring-val"><strong>${p.score}%</strong></div>
      </div>
      <div class="ps-metrics">
        <div class="ps-stat"><b>${p.tasksDone}/${p.tasksDone + p.tasksOpen}</b><span>Tasks</span></div>
        <div class="ps-stat"><b>${p.habitsDone}/${p.habitsTotal}</b><span>Habits</span></div>
        <div class="ps-stat"><b>${p.focusToday}m</b><span>Focus</span></div>
        <div class="ps-stat"><b>${p.activeGoals}</b><span>Goals</span></div>
      </div>
    </div>
    <div class="ps-spark-row"><span>Last 7 days</span><svg viewBox="0 0 100 42" class="ps-spark" role="img" aria-label="Activity over the last seven days">${bars}</svg></div>`;
  }

  function paintGoals() {
    const active = goals.filter(g => !g.completed).length;
    $('#gl-count').textContent = goals.length ? `${active} active` : '';
    const el = $('#gl-list');
    if (!goals.length) {
      el.innerHTML = `<div class="bento-empty"><p>Track big exams, projects, and life milestones with live countdowns.</p><button type="button" class="desk-action" data-gl="new">Create your first goal</button></div>`;
      return;
    }
    el.innerHTML = goals.slice(0, allGoals ? goals.length : GOALS_SHOWN).map(g => {
      const pct = goalProgress(g), d = daysRemaining(g.targetDate), id = esc(g.id);
      const pill = g.completed ? '<span class="gl-badge gl-done">Achieved</span>'
        : d === null ? '' : d < 0 ? `<span class="gl-badge gl-late">${Math.abs(d)} ${d === -1 ? 'day' : 'days'} late</span>`
        : `<span class="gl-badge ${d <= 14 ? 'gl-urgent' : ''}" title="Target ${esc(niceDay(g.targetDate))}">${d === 0 ? 'Today' : `${d} ${d === 1 ? 'day' : 'days'} left`}</span>`;
      const steps = g.milestones.slice(0, 4).map((m, idx) =>
        `<button type="button" class="gl-step ${m.done ? 'is-done' : ''}" data-gl="step" data-id="${id}" data-idx="${idx}" aria-pressed="${m.done}"><span>${m.done ? '✓' : '○'}</span> ${esc(m.text)}</button>`
      ).join('');
      const nudge = !g.milestones.length && !g.completed
        ? `<button type="button" class="gl-nudge" data-gl="nudge" data-id="${id}" title="Add +10% progress" aria-label="Increase ${esc(g.title)} progress by 10%">+10%</button>`
        : '';
      return `<article class="gl-item ${g.completed ? 'is-completed' : ''}">
        <div class="gl-head">
          <button type="button" class="gl-title-btn" data-gl="edit" data-id="${id}"><strong>${esc(g.title)}</strong>${g.category ? `<span class="gl-cat">${esc(g.category)}</span>` : ''}</button>
          <div class="gl-meta">${pill}<button type="button" class="gl-play" data-gl="focus" data-id="${id}" title="Start focus timer" aria-label="Focus on ${esc(g.title)}">${icon('play')}</button></div>
        </div>
        <div class="gl-bar-row"><div class="gl-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><span class="gl-pct">${pct}%</span>${nudge}</div>
        ${steps ? `<div class="gl-steps">${steps}</div>` : ''}
      </article>`;
    }).join('') + moreButton('data-gl', allGoals, goals.length > GOALS_SHOWN ? goals.length : 0, 'goals');
  }

  function paintHabits() {
    const doneCount = habits.filter(h => h.completions.includes(selectedDay)).length;
    $('#hb-summary').textContent = habits.length ? `${doneCount}/${habits.length}` : '';

    // Calculate 7-day consistency rate across all habits
    const rateEl = $('#hb-rate');
    const last7 = Array.from({ length: 7 }, (_, i) => addDays(selectedDay, i - 6));
    if (habits.length) {
      const hits7 = habits.reduce((sum, h) => sum + last7.filter(d => h.completions.includes(d)).length, 0);
      const rate = Math.round((hits7 / (habits.length * 7)) * 100);
      rateEl.textContent = `${rate}% in 7 days`;
      rateEl.hidden = false;
    } else {
      rateEl.hidden = true;
    }

    const el = $('#hb-list');
    if (!habits.length) {
      el.innerHTML = `<div class="bento-empty"><p>Check in daily to build streaks and a 12-week consistency heatmap.</p><button type="button" class="desk-action" data-hb="new">Add your first habit</button></div>`;
      $('#hb-heatmap').replaceChildren();
      return;
    }

    el.innerHTML = habits.map(h => {
      const done = h.completions.includes(selectedDay);
      const streak = currentStreak(h.completions, selectedDay);
      const best = bestStreak(h.completions);
      const id = esc(h.id);
      const dots = last7.map(d => {
        const hit = h.completions.includes(d);
        return `<i class="hb-dot ${hit ? 'is-hit' : ''} ${d === selectedDay ? 'is-cur' : ''}" title="${d}: ${hit ? 'Done' : 'Missed'}"></i>`;
      }).join('');
      return `<div class="hb-row ${done ? 'is-done' : ''}" style="--hb-accent:${esc(h.color)}">
        <button type="button" class="hb-toggle" data-hb="toggle" data-id="${id}" aria-pressed="${done}" aria-label="Mark ${esc(h.title)} ${done ? 'incomplete' : 'complete'}">
          <span class="hb-box">${done ? icon('check') : ''}</span>
          <span class="hb-name"><strong>${esc(h.title)}</strong>${h.category ? `<small>${esc(h.category)}</small>` : ''}</span>
        </button>
        <span class="hb-dots" aria-hidden="true">${dots}</span>
        <span class="hb-streak" title="Current streak: ${streak}d · Best: ${best}d">${streak ? `${streak}d` : '—'}</span>
        <button type="button" class="hb-edit" data-hb="edit" data-id="${id}" aria-label="Edit ${esc(h.title)}">${icon('pen')}</button>
      </div>`;
    }).join('');

    paintHeatmap();
  }

  function paintHeatmap() {
    const today = todayKey(), firstMonday = addDays(monday(today), -77);
    const cells = heatmapMatrix(habits, 12, addDays(firstMonday, 83)).filter(c => c.day <= today);
    const total = cells.reduce((s, c) => s + c.done, 0);
    const size = 13, step = 16, left = 16, top = 17;
    const rects = cells.map(c =>
      `<rect x="${left + c.col * step}" y="${top + c.row * step}" width="${size}" height="${size}" rx="3" class="hm-l${c.level}${c.day === today ? ' hm-today' : ''}"><title>${niceDay(c.day)}: ${c.done} of ${c.total} habits</title></rect>`
    ).join('');
    const weekdays = [[0, 'M'], [2, 'W'], [4, 'F']]
      .map(([row, t]) => `<text x="0" y="${top + row * step + 10}" class="hm-lbl">${t}</text>`).join('');
    // Name each month above its first column; skip a sliver at the left edge that would collide.
    const starts = Array.from({ length: 12 }, (_, col) => ({ col, day: addDays(firstMonday, col * 7) }))
      .filter((w, i, all) => i === 0 || w.day.slice(0, 7) !== all[i - 1].day.slice(0, 7));
    if (starts.length > 1 && starts[1].col < 3) starts.shift();
    const months = starts.map(w =>
      `<text x="${left + w.col * step}" y="10" class="hm-lbl">${dateOf(w.day).toLocaleDateString('en-GB', { month: 'short' })}</text>`).join('');
    $('#hb-heatmap').innerHTML = `<div class="hm-wrap">
      <svg class="hm-svg" width="205" height="126" viewBox="0 0 205 126" role="img" aria-label="12-week consistency heatmap, ${total} check-ins">${months}${weekdays}${rects}</svg>
      <div class="hm-head"><span>${total} check-ins in 12 weeks</span><span class="hm-legend">Less <i class="hm-l0"></i><i class="hm-l1"></i><i class="hm-l2"></i><i class="hm-l3"></i><i class="hm-l4"></i> More</span></div>
    </div>`;
  }

  function paintJournal(force = false) {
    $('#jr-day-label').textContent = selectedDay === todayKey() ? 'Today' : niceDay(selectedDay);
    if (journalDirty && !force) return;
    const entry = journals.find(j => j.date === selectedDay);
    journalMood = entry?.mood || 0;
    const f = $('#jr-form');
    f.elements.highlight.value = entry?.highlight || '';
    f.elements.learning.value = entry?.learning || '';
    f.elements.tomorrow.value = entry?.tomorrow || '';
    $('#jr-state').textContent = entry ? 'Saved' : '';
    journalDirty = false;
    for (const b of root.querySelectorAll('.jr-mood')) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.value) === journalMood));
    }
  }

  function paintHistory() {
    const box = $('#jr-archive');
    if (!journals.length) {
      box.innerHTML = '<p class="pd-empty-text">No saved reflections yet.</p>';
      return;
    }
    box.innerHTML = journals.map(e => {
      const m = MOODS.find(x => x.value === e.mood);
      return `<article class="jr-arch-item">
        <div class="jr-arch-head"><strong>${esc(niceDay(e.date))}</strong>${m ? `<span>${m.symbol} ${m.label}</span>` : ''}</div>
        ${e.highlight ? `<p><b>Win:</b> ${esc(e.highlight)}</p>` : ''}
        ${e.learning ? `<p><b>Learned:</b> ${esc(e.learning)}</p>` : ''}
        ${e.tomorrow ? `<p><b>Next:</b> ${esc(e.tomorrow)}</p>` : ''}
      </article>`;
    }).join('');
  }

  function paintRadar() {
    const burn = Math.round(monthlyBurnINR(radar));
    $('#ad-burn').innerHTML = burn
      ? `<strong>₹${burn.toLocaleString('en-IN')}</strong><small>a month in recurring costs</small>` : '';
    $('#ad-burn').hidden = !burn;
    const el = $('#ad-list');
    if (!radar.length) {
      el.innerHTML = `<div class="bento-empty"><p>Track subscriptions, rent, bills, and document renewals in one place.</p><button type="button" class="desk-action" data-ad="new">Add first item</button></div>`;
      return;
    }
    const every = { monthly: 'monthly', quarterly: 'quarterly', yearly: 'yearly', once: 'one-off' };
    el.innerHTML = radar.slice(0, allRadar ? radar.length : RADAR_SHOWN).map(item => {
      const d = daysRemaining(item.dueDate), id = esc(item.id);
      const sym = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[item.currency] || '₹';
      const amt = item.amount ? `${sym}${item.amount.toLocaleString('en-IN')}` : '';
      const tag = item.paid ? '<span class="gl-badge gl-done">Paid</span>'
        : d === null ? '<span></span>' : d < 0 ? `<span class="gl-badge gl-late">${Math.abs(d)} ${d === -1 ? 'day' : 'days'} late</span>`
        : d <= 7 ? `<span class="gl-badge gl-urgent">${d === 0 ? 'Due today' : `In ${d} ${d === 1 ? 'day' : 'days'}`}</span>`
        : `<span class="ad-due">${esc(niceDay(item.dueDate))}</span>`;
      const linkBtn = item.url
        ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="ad-link" title="Open portal" aria-label="Open ${esc(item.title)} portal">${icon('external')}</a>`
        : '<span></span>';
      return `<div class="ad-row ${item.paid ? 'is-paid' : ''}">
        <button type="button" class="ad-main" data-ad="edit" data-id="${id}"><strong>${esc(item.title)}</strong><small>${esc([amt, every[item.cycle]].filter(Boolean).join(', '))}</small></button>
        ${tag}${linkBtn}
        ${!item.paid ? `<button type="button" class="ad-tick" data-ad="settle" data-id="${id}" title="${item.cycle === 'once' ? 'Mark paid' : 'Mark paid and move to the next due date'}" aria-label="Mark ${esc(item.title)} paid">${icon('check')}</button>` : '<span></span>'}
      </div>`;
    }).join('') + moreButton('data-ad', allRadar, radar.length > RADAR_SHOWN ? radar.length : 0, 'items');
  }

  async function paintWeather() {
    const box = $('#wx-body');
    if (!box) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const dayPct = Math.min(100, Math.max(0, Math.round(((now.getHours() * 60 + now.getMinutes() - 360) / 960) * 100)));
    let city = null;
    try { city = JSON.parse(safeGet(WX_KEY) || 'null'); } catch {}

    if (!city || !Number.isFinite(city.lat)) {
      box.innerHTML = `<div class="wx-clock"><strong>${timeStr}</strong><small>${dayPct}% of the waking day gone</small></div>
        <div class="gl-track"><i style="width:${dayPct}%"></i></div>
        <p class="pd-small">Set your city to see live weather from Open-Meteo.</p>`;
      return;
    }

    wxAbort?.abort();
    wxAbort = new AbortController();
    box.innerHTML = `<div class="wx-clock"><strong>${esc(city.name)}</strong><small>Loading the forecast…</small></div>`;
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`;
      const res = await fetch(url, { signal: wxAbort.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      const cur = data.current || {};
      const days = (data.daily?.time || []).map((d, i) => {
        const name = d === todayKey() ? 'Today' : validDay(d) ? dateOf(d).toLocaleDateString('en-GB', { weekday: 'short' }) : d;
        return `<div class="wx-day"><span>${name}</span><b>${Math.round(data.daily.temperature_2m_max[i])}°</b><small>${Math.round(data.daily.temperature_2m_min[i])}°</small></div>`;
      }).join('');
      box.innerHTML = `<div class="wx-now">
          <div class="wx-temp">${Math.round(cur.temperature_2m)}°</div>
          <div class="wx-where"><strong>${wmoLabel(cur.weather_code)}</strong><span class="wx-city">${esc(city.name)}</span></div>
        </div>
        <div class="wx-meta"><span>Feels like ${Math.round(cur.apparent_temperature)}°</span><span>Humidity ${cur.relative_humidity_2m}%</span></div>
        <div class="wx-days">${days}</div>`;
    } catch {
      if (!root.isConnected) return;
      box.innerHTML = `<div class="wx-clock"><strong>${esc(city.name)}</strong><small>Weather is unavailable right now.</small></div><div class="gl-track"><i style="width:${dayPct}%"></i></div>`;
    }
  }

  function openGoal(g = null) {
    editingGoal = g;
    const f = $('#gl-form');
    f.reset();
    error('', f.querySelector('.pd-error'));
    $('#gl-dialog-title').textContent = g ? 'Edit goal' : 'New goal';
    f.querySelector('[data-gl=delete]').hidden = !g;
    if (g) {
      f.elements.title.value = g.title;
      f.elements.category.value = g.category || '';
      f.elements.targetDate.value = g.targetDate || '';
      f.elements.progress.value = goalProgress(g);
      f.elements.milestonesText.value = g.milestones.map(m => (m.done ? '[x] ' : '') + m.text).join('\n');
      f.elements.notes.value = g.notes || '';
      f.elements.pinned.checked = !!g.pinned;
      f.elements.completed.checked = !!g.completed;
    }
    $('#gl-pct-val').textContent = f.elements.progress.value;
    $('#gl-dialog').showModal();
    f.elements.title.focus();
  }

  function openHabit(h = null) {
    editingHabit = h;
    const f = $('#hb-form');
    f.reset();
    error('', f.querySelector('.pd-error'));
    $('#hb-dialog-title').textContent = h ? 'Edit habit' : 'New habit';
    f.querySelector('[data-hb=delete]').hidden = !h;
    if (h) {
      f.elements.title.value = h.title;
      f.elements.category.value = h.category || '';
      const radio = f.querySelector(`input[name=color][value="${h.color}"]`);
      if (radio) radio.checked = true;
    }
    $('#hb-dialog').showModal();
    f.elements.title.focus();
  }

  function openRadar(item = null) {
    editingRadar = item;
    const f = $('#ad-form');
    f.reset();
    error('', f.querySelector('.pd-error'));
    $('#ad-dialog-title').textContent = item ? 'Edit renewal or bill' : 'New renewal or bill';
    f.querySelector('[data-ad=delete]').hidden = !item;
    if (item) {
      f.elements.title.value = item.title;
      f.elements.amount.value = item.amount || '';
      f.elements.currency.value = item.currency || 'INR';
      f.elements.cycle.value = item.cycle || 'monthly';
      f.elements.dueDate.value = item.dueDate || '';
      f.elements.url.value = item.url || '';
      f.elements.notes.value = item.notes || '';
      f.elements.paid.checked = !!item.paid;
    }
    $('#ad-dialog').showModal();
    f.elements.title.focus();
  }

  // Form submissions
  listen($('#gl-form').elements.progress, 'input', e => { $('#gl-pct-val').textContent = e.target.value; });
  listen($('#gl-form'), 'submit', async e => {
    e.preventDefault();
    const f = e.target, alert = f.querySelector('.pd-error');
    const milestones = f.elements.milestonesText.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
      .map(l => ({ done: /^\[[xX]\]\s*/.test(l), text: l.replace(/^\[[xX ]\]\s*/, '').trim() })).filter(m => m.text);
    try {
      const rec = goalFrom({
        title: f.elements.title.value, category: f.elements.category.value,
        targetDate: f.elements.targetDate.value, progress: Number(f.elements.progress.value),
        milestones, notes: f.elements.notes.value,
        pinned: f.elements.pinned.checked, completed: f.elements.completed.checked,
      });
      if (await save(() => editingGoal ? store.change(editingGoal.id, rec) : store.create([rec]), alert)) $('#gl-dialog').close();
    } catch (err) { error(err.message, alert); }
  });

  listen($('#hb-form'), 'submit', async e => {
    e.preventDefault();
    const f = e.target, alert = f.querySelector('.pd-error');
    try {
      const rec = habitFrom({
        title: f.elements.title.value, category: f.elements.category.value,
        color: f.elements.color.value, completions: editingHabit ? editingHabit.completions : [],
      });
      if (await save(() => editingHabit ? store.change(editingHabit.id, rec) : store.create([rec]), alert)) $('#hb-dialog').close();
    } catch (err) { error(err.message, alert); }
  });

  listen($('#ad-form'), 'submit', async e => {
    e.preventDefault();
    const f = e.target, alert = f.querySelector('.pd-error');
    try {
      const rec = radarFrom({
        title: f.elements.title.value, amount: f.elements.amount.value, currency: f.elements.currency.value,
        cycle: f.elements.cycle.value, dueDate: f.elements.dueDate.value, url: f.elements.url.value,
        notes: f.elements.notes.value, paid: f.elements.paid.checked,
      });
      if (await save(() => editingRadar ? store.change(editingRadar.id, rec) : store.create([rec]), alert)) $('#ad-dialog').close();
    } catch (err) { error(err.message, alert); }
  });

  listen($('#jr-form'), 'input', () => {
    journalDirty = true;
    $('#jr-state').textContent = 'Unsaved';
  });
  listen($('#jr-form'), 'keydown', e => {
    // Enter still saves, as it did when these were one-line fields; Shift+Enter starts a new line.
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    if (!e.ctrlKey && !e.metaKey && !e.target.matches('textarea')) return;
    e.preventDefault();
    $('#jr-form').requestSubmit();
  });
  listen($('#jr-form'), 'submit', async e => {
    e.preventDefault();
    const f = e.target;
    const rec = {
      kind: 'journal', date: selectedDay, mood: journalMood,
      highlight: f.elements.highlight.value.trim().slice(0, 600),
      learning: f.elements.learning.value.trim().slice(0, 600),
      tomorrow: f.elements.tomorrow.value.trim().slice(0, 300),
      updatedAt: Date.now(),
    };
    if (!rec.mood && !rec.highlight && !rec.learning && !rec.tomorrow) {
      $('#jr-state').textContent = 'Add a mood or note first.';
      return;
    }
    const ex = journals.find(j => j.date === selectedDay);
    $('#jr-state').textContent = 'Saving…';
    const ok = await save(() => ex ? store.change(ex.id, rec) : store.create([rec]), $('#jr-error'));
    if (ok) { journalDirty = false; $('#jr-state').textContent = 'Saved'; }
  });

  listen($('#wx-form'), 'submit', async e => {
    e.preventDefault();
    const q = e.target.elements.city.value.trim();
    if (!q) return;
    $('#wx-status').textContent = 'Searching Open-Meteo…';
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
      const data = await res.json();
      const hits = data.results || [];
      $('#wx-status').textContent = hits.length ? 'Select your city:' : 'No matching city found.';
      $('#wx-matches').innerHTML = hits.map(h =>
        `<button type="button" class="wx-pick" data-wx="pick" data-name="${esc(h.name)}" data-lat="${h.latitude}" data-lon="${h.longitude}">${esc(h.name)}, ${esc([h.admin1, h.country].filter(Boolean).join(', '))}</button>`
      ).join('');
    } catch { $('#wx-status').textContent = 'Could not reach Open-Meteo.'; }
  });

  listen(root, 'click', async e => {
    const gl = e.target.closest('[data-gl]');
    if (gl) {
      const act = gl.dataset.gl, g = goals.find(x => x.id === gl.dataset.id);
      if (act === 'new') openGoal(null);
      else if (act === 'more') { allGoals = !allGoals; paintGoals(); $('#gl-list [data-gl=more]')?.focus(); }
      else if (act === 'edit' && g) openGoal(g);
      else if (act === 'focus' && g) onFocus?.(g);
      else if (act === 'nudge' && g) {
        const nextPct = Math.min(100, goalProgress(g) + 10);
        await save(() => store.change(g.id, { progress: nextPct, completed: nextPct >= 100, updatedAt: Date.now() }), $('#gl-error'));
      } else if (act === 'step' && g) {
        const idx = Number(gl.dataset.idx);
        const next = g.milestones.map((m, i) => i === idx ? { ...m, done: !m.done } : m);
        const pct = Math.round((next.filter(m => m.done).length / next.length) * 100);
        await save(() => store.change(g.id, { milestones: next, progress: pct, completed: pct === 100, updatedAt: Date.now() }), $('#gl-error'));
      } else if (act === 'delete' && editingGoal && confirm('Delete this goal?')) {
        if (await save(() => store.remove(editingGoal.id), $('#gl-form .pd-error'))) $('#gl-dialog').close();
      }
      return;
    }

    const hb = e.target.closest('[data-hb]');
    if (hb) {
      const act = hb.dataset.hb, h = habits.find(x => x.id === hb.dataset.id);
      if (act === 'new') openHabit(null);
      else if (act === 'edit' && h) openHabit(h);
      else if (act === 'toggle' && h) {
        const has = h.completions.includes(selectedDay);
        const next = has ? h.completions.filter(d => d !== selectedDay) : [...h.completions, selectedDay].sort();
        await save(() => store.change(h.id, { completions: next }), $('#hb-error'));
      } else if (act === 'delete' && editingHabit && confirm('Delete this habit and its streak history?')) {
        if (await save(() => store.remove(editingHabit.id), $('#hb-form .pd-error'))) $('#hb-dialog').close();
      }
      return;
    }

    const ad = e.target.closest('[data-ad]');
    if (ad) {
      const act = ad.dataset.ad, item = radar.find(x => x.id === ad.dataset.id);
      if (act === 'new') openRadar(null);
      else if (act === 'more') { allRadar = !allRadar; paintRadar(); $('#ad-list [data-ad=more]')?.focus(); }
      else if (act === 'edit' && item) openRadar(item);
      else if (act === 'settle' && item) {
        const patch = item.cycle === 'once' ? { paid: true } : { dueDate: advanceDueDate(item.dueDate || todayKey(), item.cycle), paid: false };
        await save(() => store.change(item.id, patch), $('#ad-error'));
      } else if (act === 'delete' && editingRadar && confirm('Delete this renewal/bill?')) {
        if (await save(() => store.remove(editingRadar.id), $('#ad-form .pd-error'))) $('#ad-dialog').close();
      }
      return;
    }

    const jr = e.target.closest('[data-jr]');
    if (jr) {
      if (jr.dataset.jr === 'mood') {
        journalMood = journalMood === Number(jr.dataset.value) ? 0 : Number(jr.dataset.value);
        journalDirty = true;
        for (const b of root.querySelectorAll('.jr-mood')) b.setAttribute('aria-pressed', String(Number(b.dataset.value) === journalMood));
        $('#jr-state').textContent = 'Unsaved';
      } else if (jr.dataset.jr === 'history') {
        paintHistory();
        $('#jr-history').showModal();
      } else if (jr.dataset.jr === 'export') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([journalMarkdown(journals)], { type: 'text/markdown;charset=utf-8' }));
        a.download = `daily-reflections-${todayKey()}.md`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
      return;
    }

    const wx = e.target.closest('[data-wx]');
    if (wx) {
      if (wx.dataset.wx === 'config') {
        $('#wx-matches').replaceChildren();
        $('#wx-status').textContent = '';
        $('#wx-dialog').showModal();
        $('#wx-form input')?.focus();
      } else if (wx.dataset.wx === 'pick') {
        safeSet(WX_KEY, JSON.stringify({ name: wx.dataset.name, lat: Number(wx.dataset.lat), lon: Number(wx.dataset.lon) }));
        $('#wx-dialog').close();
        paintWeather();
      } else if (wx.dataset.wx === 'clear') {
        safeSet(WX_KEY, null);
        $('#wx-dialog').close();
        paintWeather();
      }
      return;
    }

    const bk = e.target.closest('[data-bk]');
    if (bk) {
      if (bk.dataset.bk === 'open') $('#bk-dialog').showModal();
      else if (bk.dataset.bk === 'json') {
        const clean = sanitizeBackup(allRecords);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), records: clean }, null, 2)], { type: 'application/json;charset=utf-8' }));
        a.download = `personal-dashboard-${todayKey()}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      } else if (bk.dataset.bk === 'md') {
        const md = [
          `# Personal Dashboard Digest (${todayKey()})`,
          '## Goals\n' + (goals.map(g => `- [${g.completed ? 'x' : ' '}] **${g.title}** (${goalProgress(g)}%${g.targetDate ? ` · target ${g.targetDate}` : ''})`).join('\n') || '_None_'),
          '## Habits\n' + (habits.map(h => `- **${h.title}** — ${currentStreak(h.completions)}d streak (best ${bestStreak(h.completions)}d)`).join('\n') || '_None_'),
          '## Renewals & Bills\n' + (radar.map(r => `- **${r.title}** · ${r.currency} ${r.amount} (${r.cycle})${r.dueDate ? ` · due ${r.dueDate}` : ''}`).join('\n') || '_None_'),
          journalMarkdown(journals.slice(0, 14)),
        ].join('\n\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
        a.download = `personal-digest-${todayKey()}.md`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
    }
  });

  paintWeather();

  return {
    update(records, planRows, day) {
      allRecords = records || [];
      rows = planRows || [];
      const dayChanged = Boolean(day && day !== selectedDay);
      if (day) selectedDay = day;
      const safeMap = (list, fn) => list.flatMap(r => { try { return [{ ...fn(r), id: r.id }]; } catch { return []; } });
      goals = safeMap(allRecords.filter(r => r?.kind === 'goal' && typeof r.title === 'string'), goalFrom)
        .sort((a, b) => Number(a.completed) - Number(b.completed) || Number(b.pinned) - Number(a.pinned) || (a.targetDate || '9999').localeCompare(b.targetDate || '9999'));
      habits = safeMap(allRecords.filter(r => r?.kind === 'habit' && typeof r.title === 'string' && !r.archived), habitFrom)
        .sort((a, b) => a.title.localeCompare(b.title));
      journals = allRecords.filter(r => r?.kind === 'journal' && validDay(r.date))
        .sort((a, b) => b.date.localeCompare(a.date));
      radar = safeMap(allRecords.filter(r => r?.kind === 'admin_item' && typeof r.title === 'string'), radarFrom)
        .sort((a, b) => Number(a.paid) - Number(b.paid) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
      focusLogs = allRecords.filter(r => r?.kind === 'focus_log' && validDay(r.date));

      paintPulse();
      paintGoals();
      paintHabits();
      paintJournal(dayChanged);
      paintRadar();
      if ($('#jr-history')?.open) paintHistory();
    },
    setDay(day) {
      selectedDay = day;
      paintHabits();
      paintJournal(true);
    },
    openById(kind, id) {
      if (kind === 'goal') { const g = goals.find(x => x.id === id); if (g) openGoal(g); }
      else if (kind === 'habit') { const h = habits.find(x => x.id === id); if (h) openHabit(h); }
      else if (kind === 'admin_item') { const r = radar.find(x => x.id === id); if (r) openRadar(r); }
    },
    searchable: () => [
      ...goals.map(g => ({ kind: 'goal', id: g.id, title: g.title, group: g.category, date: g.targetDate, details: g.notes })),
      ...habits.map(h => ({ kind: 'habit', id: h.id, title: h.title, group: h.category })),
      ...radar.map(r => ({ kind: 'admin_item', id: r.id, title: r.title, group: r.category, date: r.dueDate, details: r.notes })),
    ],
    focusTargets: () => goals.filter(g => !g.completed),
    summary() {
      const p = computePulse({ rows, habits, goals, focusLogs });
      return { habitsDone: p.habitsDone, habitsTotal: p.habitsTotal, focusToday: p.focusToday };
    },
    dispose() {
      wxAbort?.abort();
    },
  };
}
