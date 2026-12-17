import { SITE } from "/assets/firebase-config.js";
import { exportMarkdown, importMarkdown, formatRange } from "/assets/markdown.js";
import { icon, illustration, publicTags, ESSAY_PATH, esc, slugify, baseSlug, assignSlugs, optimizeCloudinaryUrl } from "/assets/util.js";
import { SPRITE } from "/assets/icons.js";

const ADMIN_SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" class="icon-sprite" width="0" height="0" aria-hidden="true" focusable="false">
  <symbol id="i-eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></symbol>
  <symbol id="i-eye-slash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></symbol>
  <symbol id="i-mail-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6Z"/><path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10"/></symbol>
  <symbol id="i-external-link" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></symbol>
  <symbol id="i-log-out" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></symbol>
  <symbol id="i-x-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></symbol>
  <symbol id="i-tags" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5 6.3 6.3a2.4 2.4 0 0 1 0 3.4L17 19"/><path d="M9.586 5.586A2 2 0 0 0 8.172 5H3a1 1 0 0 0-1 1v5.172a2 2 0 0 0 .586 1.414L8.29 18.29a2.426 2.426 0 0 0 3.42 0l3.58-3.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="6.5" cy="9.5" r=".5" fill="currentColor"/></symbol>
  <symbol id="i-bold" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/></symbol>
  <symbol id="i-italic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/></symbol>
  <symbol id="i-quote" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/></symbol>
  <symbol id="i-list-ul" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></symbol>
  <symbol id="i-list-ol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="10" x2="21" y1="6" y2="6"/><line x1="10" x2="21" y1="12" y2="12"/><line x1="10" x2="21" y1="18" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></symbol>
  <symbol id="i-image" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></symbol>
  <symbol id="i-table" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/></symbol>
  <symbol id="i-code" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></symbol>
  <symbol id="i-minus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></symbol>
  <symbol id="i-file-import" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6"/><path d="m9 15 3-3 3 3"/></symbol>
  <symbol id="i-file-export" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M12 12v6"/><path d="m15 15-3 3-3-3"/></symbol>
  <symbol id="i-maximize" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/></symbol>
  <symbol id="i-minimize" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/></symbol>
  <symbol id="i-columns" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/></symbol>
  <symbol id="i-save" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/></symbol>
  <symbol id="i-rocket" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></symbol>
  <symbol id="i-gear" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></symbol>
  <symbol id="i-book-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></symbol>
  <symbol id="i-inbox" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></symbol>
  <symbol id="i-check-double" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/></symbol>
  <symbol id="i-edit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/></symbol>
  <symbol id="i-more-horizontal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></symbol>
  <symbol id="i-trash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></symbol>
  <symbol id="i-folder-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/></symbol>
</svg>`;
document.body.insertAdjacentHTML("afterbegin", SPRITE + ADMIN_SPRITE);


const adapter = await import('./studio-adapter.js').then(module => module.default).catch(error => {
  document.getElementById('boot').innerHTML = '<p>Could not connect to the writing studio. Check your connection and <a href="/adminwithpassword">try again</a>.</p>';
  throw error;
});
const { local, auth, db, getDoc, collection, doc, addDoc, setDoc, getDocs, updateDoc, deleteDoc,
  query, orderBy, limit, writeBatch, arrayUnion, serverTimestamp,
  signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut } = adapter;
const DEFAULT_TAGS = ['UPSC CSE','History','Geopolitics','Defense','Economy','Polity','Science & Tech','AI & Tech','Personal'];
let slugTouched = false; // true once the link was typed by hand (or loaded from a saved essay)

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const td = t => (t && t.toDate) ? t.toDate() : (t ? new Date(t) : null);
const fmt = t => {
  const d = td(t);
  return (d && !isNaN(d)) ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};
const ago = t => {
  const d = td(t);
  if (!d || isNaN(d)) return '';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'Just now';
  if (s >= 604800) return fmt(t) || '';
  const [div, unit] = s < 3600 ? [60, 'm'] : s < 86400 ? [3600, 'h'] : [86400, 'd'];
  return `${Math.floor(s / div)}${unit} ago`;
};

const words = s => s.trim().split(/\s+/).filter(Boolean).length;
const mins = s => Math.max(1, Math.round(words(s) / 200));

const snippetCache = new Map();
const cleanSnippet = md => {
  if (!md) return '';
  if (snippetCache.has(md)) return snippetCache.get(md);
  const html = DOMPurify.sanitize(marked.parse(String(md)));
  // DOMParser documents are inert: unlike a detached <div>, they never fetch images
  const text = (new DOMParser().parseFromString(html, 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim();
  snippetCache.set(md, text);
  return text;
};

const toast = (m, k = '', a = null) => {
  const d = document.createElement('div');
  d.className = 'toast ' + k;
  d.innerHTML = k === 'error' ? '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-x-circle"></use></svg> ' : '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-check-circle"></use></svg> ';
  d.append(m);
  if (a) {
    const b = document.createElement('button');
    b.textContent = a.label;
    b.onclick = () => { d.remove(); a.fn(); };
    d.append(b);
  }
  $('toasts').append(d);
  setTimeout(() => d.remove(), a ? 8000 : 4000);
};

const dlg = $('dlg');
const ask = o => new Promise(res => {
  const fs = o.fields ? o.fields : [];
  $('dt').textContent = o.title;
  $('dp').textContent = o.text ? o.text : '';
  $('df').innerHTML = fs.map(f => `<input id="f-${f.id}" type="${f.type || 'text'}" placeholder="${esc(f.label)}" aria-label="${esc(f.label)}" value="${esc(f.value || '')}" autocomplete="off">`).join('');
  const y = $('dyes');
  y.textContent = o.ok || 'OK';
  y.className = o.danger ? 'danger' : 'primary';
  dlg.onclose = () => {
    if (dlg.returnValue === 'ok') {
      res(Object.fromEntries(fs.map(f => [f.id, $('f-' + f.id).value.trim()])));
    } else res(null);
  };
  dlg.returnValue = '';
  dlg.showModal();
});
$('dno').onclick = () => dlg.close();

const errMsg = e => {
  if (e && e.code === 'permission-denied') return 'Access Denied. Check Firebase Rules.';
  return e && e.message ? e.message : 'Something went wrong.';
};

const view = slug => local ? null : ({ label: 'View', fn: () => open(ESSAY_PATH + '/' + encodeURIComponent(slug), '_blank', 'noopener') });

/* ---------- multi-tag selector ---------- */
let availableTags = [...DEFAULT_TAGS];
let selectedTags = [DEFAULT_TAGS[0]];

function renderTagPills() {
  const box = $('tag-pills');
  box.innerHTML = availableTags.map(t => {
    const isAct = selectedTags.includes(t);
    return `<button type="button" class="tag-pill ${isAct ? 'active' : ''}" aria-pressed="${isAct}" data-tag-pill="${esc(t)}">${esc(t)}</button>`;
  }).join('');
}

function setTagsSelection(tagsArr) {
  const clean = (Array.isArray(tagsArr) ? tagsArr : [tagsArr]).map(t => String(t || '').trim()).filter(Boolean);
  clean.forEach(t => {
    if (!availableTags.includes(t)) availableTags.push(t);
  });
  selectedTags = clean.length > 0 ? clean : [DEFAULT_TAGS[0]];
  renderTagPills();
}

$('tag-pills').addEventListener('click', e => {
  const btn = e.target.closest('[data-tag-pill]');
  if (!btn) return;
  const t = btn.dataset.tagPill;
  if (selectedTags.includes(t)) {
    if (selectedTags.length > 1) selectedTags = selectedTags.filter(x => x !== t);
  } else {
    selectedTags.push(t);
  }
  renderTagPills();
  mark();
});

$('add-tag-btn').onclick = async () => {
  const r = await ask({ title: 'Add Custom Topic', text: 'Enter a topic name for this essay:', ok: 'Add Topic', fields: [{ id: 't', label: 'Topic name (e.g., Anthropology)' }] });
  if (!r || !r.t) return;
  const clean = r.t.trim();
  if (!availableTags.includes(clean)) availableTags.push(clean);
  if (!selectedTags.includes(clean)) selectedTags.push(clean);
  renderTagPills();
  mark();
};

renderTagPills();

/* ---------- theme + login ---------- */
const root = document.documentElement;
const themeBtn = $('theme-toggle');
const paint = () => {
  const isDark = root.classList.contains('dark-mode');
  const useEl = themeBtn.querySelector('use');
  if (useEl) useEl.setAttribute('href', isDark ? '#i-sun' : '#i-moon');
  themeBtn.style.color = isDark ? '#FFD700' : '';
};
themeBtn.onclick = () => {
  const isDark = root.classList.toggle('dark-mode');
  try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch (e) {}
  paint();
};
paint();

const loginErr = {'auth/too-many-requests':'Too many attempts. Wait a minute.','auth/invalid-email':'Invalid email.','auth/user-disabled':'Account disabled.'};
const badLogin = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'];

$('auth').onsubmit = async e => {
  e.preventDefault();
  const b = $('login'); const m = $('lerr');
  m.hidden = true; b.disabled = true; b.textContent = 'Logging in...';
  try {
    await signInWithEmailAndPassword(auth, $('email').value.trim(), $('pass').value);
  } catch (x) {
    m.textContent = loginErr[x.code] ? loginErr[x.code] : (badLogin.includes(x.code) ? 'Wrong credentials.' : 'Login failed.');
    m.hidden = false;
  } finally {
    b.disabled = false; b.textContent = 'Sign in';
  }
};

$('eye').onclick = () => {
  const p = $('pass');
  const s = p.type === 'password';
  p.type = s ? 'text' : 'password';
  $('eye').innerHTML = s ? '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-eye-slash"></use></svg>' : '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-eye"></use></svg>';
};

$('forgot').onclick = async () => {
  const emailInput = $('email').value.trim();
  if (!emailInput) return toast('Enter email first, then tap Forgot password.', 'error');
  try {
    await sendPasswordResetEmail(auth, emailInput);
    toast('Reset link sent to inbox.');
  } catch (x) {
    toast(loginErr[x.code] ? loginErr[x.code] : 'Failed to send reset link.', 'error');
  }
};

$('logout').onclick = async () => {
  if (dirty) {
    const confirmation = await ask({ title: 'Log out?', text: 'A local recovery copy will remain on this device.', ok: 'Log out', danger: true });
    if (!confirmation) return;
  }
  if (dirty) backup();
  await signOut(auth);
};

/* ---------- tabs ---------- */
const tabs = document.querySelectorAll('[data-tab]');
const showTab = n => {
  tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === n));
  ['write', 'notes', 'msgs'].forEach(t => { $('t-' + t).hidden = t !== n; });
};
tabs.forEach(b => { b.onclick = () => showTab(b.dataset.tab); });

/* ---------- manuscript ---------- */
const ta = $('content');
const title = $('title');
const pv = $('preview');
const narrow = matchMedia('(max-width: 767px)');
let cur = null, dirty = false, timer, previewTimer, goal = 0, revision = 0;
let owner = '', lastVersion = 0, busy = false;
const formData = () => {
  const tags = selectedTags.length ? [...selectedTags] : [DEFAULT_TAGS[0]];
  return { art: $('art').value, title: title.value.trim(), content: ta.value, tag: tags[0], tags,
    slug: $('slug').value.trim(), excerpt: $('excerpt').value.trim() };
};

function sizeTitle() {
  if (!title.clientWidth || CSS.supports('field-sizing', 'content')) return;
  title.style.height = 'auto';
  title.style.height = title.scrollHeight + 'px';
}
window.addEventListener('resize', sizeTitle);
title.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ta.focus(); }
});
function showArt() {
  const note = { ...formData(), id:cur?.id };
  const src = '/assets/art/' + illustration({ ...note, tags:publicTags(note) }) + '.webp';
  if ($('art-sample').getAttribute('src') !== src) $('art-sample').src = src;
}
function count() {
  const w = words(ta.value.replace(/^(?:#{1,6}|[-*>]|\d+\.)\s+/gm, ''));
  $('count').textContent = `${w.toLocaleString()} ${w === 1 ? 'word' : 'words'} · ${Math.max(1, Math.round(w / 200))} min read`;
  showArt();
  $('limit').textContent = `${$('excerpt').value.length}/240`;
  $('goal').textContent = goal ? `${Math.floor(w / goal * 100)}% of ${goal.toLocaleString()} words` : 'Set word goal';
  $('goal-meter').hidden = !goal;
  $('goal-meter').max = goal || 1;
  $('goal-meter').value = w;
  sizeTitle();
}

$('goal').onclick = async () => {
  const result = await ask({ title:'Word goal', text:'Set a target for this essay. Leave empty to remove it.',
    fields:[{id:'goal',type:'number',label:'Words',value:goal}],ok:'Apply' });
  if (!result) return;
  const next = Number(result.goal);
  if (!Number.isSafeInteger(next) || next < 0) return toast('Choose a positive whole number.', 'error');
  goal = next;
  count();
  backup();
};

function outline() {
  const items = [];
  let fenced = false, index = 0;
  for (const line of ta.value.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const h = !fenced && line.match(/^(#{2,3})\s+(.+)/);
    if (h) items.push(`<button class="${h[1].length === 3 ? 'h3-item' : ''}" data-jump="${index}">${esc(h[2])}</button>`);
    index += line.length + 1;
  }
  $('outline-menu').innerHTML = items.join('') || '<div class="outline-empty">Use ## and ### for section headings.</div>';
}
function selectRange(start, end = start) {
  if (ta.parentElement.hidden) preview(false);
  ta.focus();
  ta.setSelectionRange(start, end);
  // Measure wrapped lines with a matching textarea, independent of document length.
  const mirror = ta.cloneNode();
  mirror.removeAttribute('id');
  const style = getComputedStyle(ta);
  mirror.style.cssText = 'position:fixed;visibility:hidden;height:0;min-height:0;top:0;border:0';
  for (const k of ['font','padding','lineHeight','letterSpacing','tabSize']) mirror.style[k] = style[k];
  mirror.style.width = ta.clientWidth + 'px';
  mirror.value = ta.value.slice(0, start) + '.';
  document.body.append(mirror);
  ta.scrollTop = mirror.scrollHeight - parseFloat(style.paddingBottom) - ta.clientHeight * .35;
  mirror.remove();
  ta.scrollIntoView({ block: 'nearest' });
}
$('outline-menu').onclick = e => {
  const button = e.target.closest('[data-jump]');
  if (button) selectRange(+button.dataset.jump);
};

function refreshPreview() {
  if (pv.hidden) return;
  const data = formData();
  const body = DOMPurify.sanitize(marked.parse(ta.value || '*Start writing to see your preview.*'), {
    USE_PROFILES: { html:true }, FORBID_TAGS:['style','form','input','button','textarea','select'],
    FORBID_ATTR:['style','id','name']
  });
  pv.innerHTML = `<div class="atags">${data.tags.map(t => `<span class="atag">${esc(t)}</span>`).join('')}</div>
    <h1 class="atitle">${esc(data.title || 'Untitled essay')}</h1><div class="nbody">${body}</div>`;
  pv.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
}
function preview(open) {
  pv.hidden = !open;
  ta.parentElement.hidden = open && narrow.matches;
  $('workspace').classList.toggle('split', open && !narrow.matches);
  $('prev').setAttribute('aria-pressed', open);
  $('prev').innerHTML = open ? icon('edit') + (narrow.matches ? ' Edit' : ' Close preview') : icon('columns') + ' Preview';
  $('tool').hidden = ta.parentElement.hidden;
  if (ta.parentElement.hidden) $('find-panel').hidden = true;
  sizeTitle();
  refreshPreview();
}
narrow.addEventListener('change', () => preview(!pv.hidden));
$('prev').onclick = () => preview(pv.hidden);
ta.addEventListener('scroll', () => {
  const distance = ta.scrollHeight - ta.clientHeight;
  if (!pv.hidden && distance > 0) pv.scrollTop = (ta.scrollTop / distance) * (pv.scrollHeight - pv.clientHeight);
});
function toggleZen(on) {
  document.body.classList.toggle('zen-mode', on);
  $('zen').innerHTML = on ? icon('minimize') + ' Exit focus' : icon('maximize') + ' Focus';
  $('zen').setAttribute('aria-pressed', on);
  sizeTitle();
  if (!ta.parentElement.hidden) ta.focus();
}
$('zen').onclick = () => toggleZen(!document.body.classList.contains('zen-mode'));

/* ---------- local recovery and bounded snapshots ---------- */
const recoveryKey = () => 'studio:recovery:' + owner;
const versionsKey = () => 'studio:history:' + owner;
function readLocal(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function wipeLocal() {
  clearTimeout(timer);
  if (owner) try { localStorage.removeItem(recoveryKey()); } catch { /* storage disabled */ }
}
function snapshot() {
  if (!owner || !(ta.value || title.value)) return;
  const list = readLocal(versionsKey(), []);
  const item = { ...formData(), cur, goal, slugTouched, time:Date.now() };
  if (list[0]?.art === item.art && list[0]?.title === item.title && list[0]?.content === item.content &&
      list[0]?.slug === item.slug && list[0]?.excerpt === item.excerpt && String(list[0]?.tags) === String(item.tags)) return;
  const versions = [item, ...list.slice(0, 5)];
  while (versions.length) {
    try { localStorage.setItem(versionsKey(), JSON.stringify(versions)); lastVersion = item.time; return; }
    catch { versions.pop(); }
  }
}
function backup() {
  if (!owner) return;
  clearTimeout(timer);
  try {
    localStorage.setItem(recoveryKey(), JSON.stringify({ ...formData(), cur, goal, slugTouched }));
    $('auto').textContent = 'Saved on this device';
    if (Date.now() - lastVersion >= 60000) snapshot();
  } catch { $('auto').textContent = 'Local storage unavailable · export a copy'; }
}
const mark = () => {
  dirty = true;
  revision++;
  count();
  $('auto').textContent = 'Editing…';
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => { outline(); refreshPreview(); }, 180);
  clearTimeout(timer);
  timer = setTimeout(backup, 450);
};
title.addEventListener('input', () => {
  if (title.value.includes('\n')) title.value = title.value.replace(/\n/g, ' ');
  if (!slugTouched) $('slug').value = slugify(title.value);
  mark();
});
$('slug').oninput = () => { slugTouched = !!$('slug').value; mark(); };
ta.addEventListener('input', mark);
$('excerpt').oninput = mark;
$('art').onchange = mark;
addEventListener('pagehide', () => { if (dirty) backup(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && dirty) backup(); });
addEventListener('beforeunload', e => {
  if (dirty || busy) { if (dirty) backup(); e.preventDefault(); e.returnValue = ''; }
});

function editing(coll, id) {
  cur = { coll, id };
  showArt();
  $('editing').hidden = false;
  $('editing-label').textContent = coll === 'notes' ? 'Published essay' : 'Draft';
  $('pub').innerHTML = coll === 'notes' ? icon('retry') + ' Update' : icon('send') + ' Publish';
  $('draft').hidden = coll === 'notes';
}
function reset() {
  revision++;
  cur = null; dirty = false; goal = 0; lastVersion = 0;
  clearTimeout(previewTimer);
  wipeLocal();
  preview(false);
  title.value = ''; ta.value = ''; setTagsSelection([DEFAULT_TAGS[0]]); $('auto').textContent = '';
  $('art').value = ''; $('slug').value = ''; $('excerpt').value = ''; slugTouched = false;
  $('editing').hidden = true; $('pub').innerHTML = icon('send') + ' Publish'; $('draft').hidden = false;
  $('find-panel').hidden = true;
  count(); outline();
}
function populate(d) {
  title.value = d.title || '';
  ta.value = d.content || '';
  setTagsSelection(d.tags?.length ? d.tags : d.tag);
  goal = d.goal || 0;
  $('art').value = d.art || '';
  $('excerpt').value = d.excerpt || '';
  slugTouched = d.slugTouched ?? !!d.slug;
  $('slug').value = d.slug || slugify(title.value);
  count(); outline();
}
function restoreLocal() {
  const legacy = !adapter.local && readLocal('admin-draft');
  const d = readLocal(recoveryKey()) || legacy;
  if (!d || dirty || cur) return;
  populate(d);
  const target = d.cur;
  if (target && data[target.coll]?.some(x => x.id === target.id)) editing(target.coll, target.id);
  dirty = true;
  backup();
  if (d === legacy && readLocal(recoveryKey())) localStorage.removeItem('admin-draft');
  toast(target && !cur ? 'Original unavailable. Recovered as a new essay.' : 'Recovered your local changes.');
}
async function replaceEditor() {
  if (busy) return false;
  if (dirty && !await ask({ title:'Replace your work?', text:'Unsaved changes in the editor will be replaced. Export a copy first if needed.', ok:'Replace', danger:true })) return false;
  if (dirty) snapshot();
  reset();
  return true;
}
$('clear-btn').onclick = $('cancel-edit').onclick = async () => { if (await replaceEditor()) title.focus(); };
$('history').onclick = () => {
  const versions = readLocal(versionsKey(), []);
  const modal = document.createElement('dialog');
  modal.innerHTML = '<h2>Version history</h2><p class="meta">Up to six recent versions are kept in this browser. Restore a version as a new essay.</p><div class="stack"></div><div class="acts end"><button id="forget">Clear history</button><button id="dismiss">Close</button></div>';
  for (const d of versions) {
    const button = document.createElement('button');
    button.className = 'version';
    button.innerHTML = `<strong>${esc(d.title || 'Untitled essay')}</strong><span class="meta">${esc(new Date(d.time).toLocaleString())} · ${words(d.content)} words</span><span>${esc(d.content.slice(0,85))}</span>`;
    button.onclick = async () => {
      modal.close();
      if (!await replaceEditor()) return;
      populate(d); mark(); toast('Restored as a new essay.');
    };
    modal.querySelector('.stack').append(button);
  }
  if (!versions.length) modal.querySelector('.stack').textContent = 'No versions yet.';
  modal.querySelector('#dismiss').onclick = () => modal.close();
  modal.querySelector('#forget').onclick = async () => {
    if (await ask({ title:'Clear local history?',text:'Your current work and saved drafts will remain.',ok:'Clear',danger:true })) {
      localStorage.removeItem(versionsKey()); modal.close();
    }
  };
  modal.onclose = () => modal.remove();
  document.body.append(modal);
  modal.showModal();
};

/* ---------- native text editing ---------- */
function insert(text, start = ta.selectionStart, end = ta.selectionEnd, from = text.length, to = from) {
  ta.focus(); ta.setSelectionRange(start, end);
  const old = revision;
  const done = document.execCommand(text ? 'insertText' : 'delete', false, text);
  if (!done && old === revision) ta.setRangeText(text, start, end, 'end');
  if (old === revision) mark();
  ta.setSelectionRange(start + from, start + to);
}
function wrap(pattern) {
  const m = formatRange(ta.value, ta.selectionStart, ta.selectionEnd, pattern);
  insert(m.text, m.start, m.end, m.from, m.to);
}
$('tool').onclick = e => {
  const button = e.target.closest('button[data-md]');
  if (button) wrap(button.dataset.md);
};
for (const cmd of ['undo','redo']) $(cmd).onclick = () => { ta.focus(); document.execCommand(cmd); };
$('hr-btn').onclick = () => insert('\n\n---\n\n');
$('tbl').onclick = () => insert('\n\n| Column 1 | Column 2 |\n| --- | --- |\n| Point | Analysis |\n\n');
$('img').onclick = async () => {
  const r = await ask({ title:'Insert image', text:'Use a secure image URL or a file in the repository.',
    ok:'Insert', fields:[{id:'u',label:'Image address'}, {id:'a',label:'Alt description'}] });
  if (!r) return;
  const url = optimizeCloudinaryUrl(r.u.replace(/\s/g,'%20'));
  if (!/^(https:\/\/|\/(?!\/))/.test(url)) return toast('Use an https:// address or a local /path.', 'error');
  insert(`\n\n![${r.a || 'image'}](${url})\n\n`);
};
ta.addEventListener('paste', e => {
  const clip = e.clipboardData.getData('text').trim();
  if (!/^https?:\/\/\S+$/i.test(clip)) return;
  const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
  if (sel) {
    e.preventDefault(); insert(`[${sel}](${clip})`);
  } else if (/^https:\/\/res\.cloudinary\.com\/.+\/image\/upload\/|\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(clip)) {
    e.preventDefault(); insert(`\n\n![image](${optimizeCloudinaryUrl(clip)})\n\n`);
  }
});
const SHORT = { b:'**|**', i:'*|*', k:'[|](https://)' };
ta.addEventListener('keydown', e => {
  if (e.isComposing) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && SHORT[k]) { e.preventDefault(); return wrap(SHORT[k]); }
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || ta.selectionStart !== ta.selectionEnd) return;
  const p = ta.selectionStart, ls = ta.value.lastIndexOf('\n', p - 1) + 1;
  const m = ta.value.slice(ls, p).match(/^(\s*)(?:([-*])|(\d+)\.)\s+(.*)$/);
  if (!m) return;
  e.preventDefault();
  if (m[4]) insert('\n' + m[1] + (m[2] || (Number(m[3]) + 1) + '.') + ' ');
  else insert('', ls, p);
});

/* ---------- find, replace, keyboard help ---------- */
const find = $('find-text');
function findNext(start = ta.selectionEnd) {
  const term = find.value;
  if (!term) return;
  const hits = ta.value.split(term).length - 1;
  let i = ta.value.indexOf(term, start);
  if (i < 0) i = ta.value.indexOf(term);
  $('matches').textContent = hits + (hits === 1 ? ' match' : ' matches');
  if (i >= 0) selectRange(i, i + term.length);
}
function openFind() {
  if (ta.parentElement.hidden) preview(false);
  $('find-panel').hidden = false;
  find.value = ta.value.slice(ta.selectionStart, ta.selectionEnd);
  $('matches').textContent = '';
  find.focus(); find.select();
}
$('find-open').onclick = openFind;
$('find-close').onclick = () => { $('find-panel').hidden = true; ta.focus(); };
find.onkeydown = e => { if (e.key === 'Enter') findNext(); };
find.oninput = () => { $('matches').textContent = ''; };
$('find-next').onclick = () => findNext();
$('replace').onclick = () => {
  if (!find.value) return;
  if (ta.value.slice(ta.selectionStart, ta.selectionEnd) === find.value) insert($('replacement').value);
  findNext();
};
$('replace-all').onclick = async () => {
  if (!find.value) return;
  const pieces = ta.value.split(find.value);
  if (pieces.length === 1) return findNext();
  if (await ask({title:'Replace all matches?', text:`Replace ${pieces.length-1} occurrences of “${find.value}” in the essay body.`,ok:'Replace all'})) {
    snapshot(); insert(pieces.join($('replacement').value), 0, ta.value.length);
    $('matches').textContent = 'Replaced';
  }
};
$('help').onclick = () => ask({
  title:'Writing shortcuts',
  text:'Use Ctrl or ⌘ on Mac.\n\nB  ·  Bold\nI  ·  Italic\nK  ·  Link\nShift + F  ·  Find and replace\nS  ·  Save draft or review an update\nEnter  ·  Review for publishing\n\nEsc closes Find or exits focus mode. Paste a URL over selected text to create a link.',
  ok:'Done'
});
$('imp').onclick = () => $('mdfile').click();
$('mdfile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const d = importMarkdown(await file.text());
    if (!await replaceEditor()) return;
    populate(d); mark(); toast('Markdown imported as a new essay.');
  } catch { toast('Could not read that file.', 'error'); }
};
$('exp').onclick = () => {
  const d = formData();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([exportMarkdown(d)], {type:'text/markdown'}));
  a.download = (slugify(d.slug || d.title) || 'draft') + '.md';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

// Every essay and draft needs a link nobody else uses
// The address a published essay really has: the same rule the site build uses (older essays keep the clean slug)
let effMap = new Map();
const slugFor = (n, coll) => coll === 'drafts' ? (slugify(n.slug) || baseSlug(n)) : (effMap.get(n.id) || baseSlug(n));

function uniqueSlug(wanted, exceptId) {
  const used = new Set(['index']);
  data.notes.forEach(n => { if (n.id !== exceptId) used.add(slugFor(n, 'notes')); });
  data.drafts.forEach(n => { if (n.id !== exceptId && slugify(n.slug)) used.add(slugify(n.slug)); });
  let s = wanted, i = 2;
  while (used.has(s)) s = `${wanted}-${i++}`;
  return s;
}

async function save(kind) {
  if (busy || dlg.open || !owner || !auth.currentUser) return;
  const d = formData();
  if (kind === 'pub') d.content = d.content.trim();
  if (!(d.title || d.content.trim())) return toast('Write something first.', 'error');
  if (kind === 'pub' && (!d.title || !d.content)) return toast('Add a title and content before publishing.', 'error');

  const wanted = slugify(d.slug) || slugify(d.title) || (kind === 'draft' ? '' : 'essay');
  d.slug = wanted ? uniqueSlug(wanted, cur ? cur.id : null) : '';
  if (kind === 'pub') {
    const review = await ask({
      title: cur?.coll === 'notes' ? 'Review your update' : 'Ready to publish?',
      text: [d.title, d.tags.join(' · ') + '  •  ' + mins(d.content) + ' min read', ESSAY_PATH + '/' + d.slug,
        d.excerpt || cleanSnippet(d.content).slice(0, 180), '',
        local ? 'Preview only. This saves a test entry in this tab.' : 'The essay will be public in Firestore immediately. The website updates on the next successful GitHub build.'].join('\n'),
      ok: local ? 'Test publish' : cur?.coll === 'notes' ? 'Update essay' : 'Publish essay'
    });
    if (!review || !owner) return;
  }
  $('slug').value = d.slug;
  if (d.slug !== wanted) toast(`That link was already used, so this one is ${ESSAY_PATH}/${d.slug}`);

  const savingRevision = revision;
  const savingOwner = owner;
  busy = true;
  snapshot();
  const btns = [$('pub'), $('draft'), $('logout')]; btns.forEach(b => { b.disabled = true; });
  try {
    const t = serverTimestamp();
    if (kind === 'draft') {
      let id = (cur && cur.coll === 'drafts') ? cur.id : null;
      if (id) await updateDoc(doc(db, 'drafts', id), { ...d, updatedAt: t });
      else { const ref = await addDoc(collection(db, 'drafts'), { ...d, updatedAt: t }); id = ref.id; }
      if (savingOwner !== owner) return;
      editing('drafts', id);
      if (revision === savingRevision) {
        dirty = false; wipeLocal(); $('auto').textContent = local ? 'Saved in this tab' : 'Saved to drafts';
      } else backup();
      toast('Draft saved.');
    } else {
      if (cur && cur.coll === 'notes') {
        // Update in place. If the link changed, remember the old one so old links keep working.
        const old = data.notes.find(x => x.id === cur.id);
        const patch = { ...d, updatedAt: t };
        const oldSlug = old ? slugFor(old, 'notes') : '';
        if (oldSlug && oldSlug !== d.slug) patch.previousSlugs = arrayUnion(oldSlug);
        await updateDoc(doc(db, 'notes', cur.id), patch);
        toast('Essay updated.', '', view(d.slug));
      } else if (cur && cur.coll === 'drafts') {
        // Publish a draft under the SAME id, and keep its original date if it was published before
        const draft = data.drafts.find(x => x.id === cur.id) || {};
        const carry = { ...draft }; delete carry.id;
        const prevList = Array.isArray(draft.previousSlugs) ? [...draft.previousSlugs] : [];
        const oldDraftSlug = slugify(draft.slug);
        if (draft.createdAt && oldDraftSlug && oldDraftSlug !== d.slug && !prevList.includes(oldDraftSlug)) {
          prevList.push(oldDraftSlug);
        }
        if (prevList.length) carry.previousSlugs = prevList;
        const batch = writeBatch(db);
        batch.set(doc(db, 'notes', cur.id), { ...carry, ...d, createdAt: draft.createdAt || t, updatedAt: t });
        batch.delete(doc(db, 'drafts', cur.id));
        await batch.commit();
        toast('Published!', '', view(d.slug));
      } else {
        await addDoc(collection(db, 'notes'), { ...d, createdAt: t });
        toast('Published!', '', view(d.slug));
      }
      if (savingOwner !== owner) return;
      if (revision === savingRevision) reset();
      else {
        cur = null; $('editing').hidden = true; $('draft').hidden = false;
        $('pub').innerHTML = icon('send') + ' Publish';
        backup();
        toast('You kept typing. Your newer changes are here as a separate local copy.');
      }
      autoDeploy();
    }
    loadNotes();
  } catch (e) { toast(errMsg(e), 'error'); } 
  finally { busy = false; btns.forEach(b => { b.disabled = false; }); }
}

$('pub').onclick = () => save('pub');
$('draft').onclick = () => save('draft');

addEventListener('keydown', e => {
  if ($('app').hidden || $('t-write').hidden || document.querySelector('dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
    e.preventDefault(); openFind(); return;
  }
  if (e.key === 'Escape' && !$('find-panel').hidden) { $('find-close').click(); return; }
  if (e.key === 'Escape' && document.body.classList.contains('zen-mode') && !dlg.open) {
    toggleZen(false);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (!dlg.open && !$('app').hidden && !$('t-write').hidden) { e.preventDefault(); save('pub'); }
  }
  let k = e.key ? e.key.toLowerCase() : '';
  if ((e.ctrlKey || e.metaKey) && k === 's') {
    if (!$('app').hidden && !$('t-write').hidden) { e.preventDefault(); save((cur && cur.coll === 'notes') ? 'pub' : 'draft'); }
  }
});

/* ---------- notes + drafts list ---------- */
const data = { drafts: [], notes: [] };
const fail = {};

async function loadNotes() {
  const r = await Promise.allSettled([
    getDocs(query(collection(db, 'drafts'), orderBy('updatedAt', 'desc'))),
    getDocs(query(collection(db, 'notes'), orderBy('createdAt', 'desc')))
  ]);
  ['drafts', 'notes'].forEach((c, i) => {
    if (r[i].status === 'rejected') { fail[c] = errMsg(r[i].reason); data[c] = []; } 
    else { fail[c] = ''; data[c] = r[i].value.docs.map(s => { const d = s.data(); d.id = s.id; return d; }); }
  });
  effMap = assignSlugs(data.notes);
  renderLists();
}

const tagsOf = n => {
  const list = Array.isArray(n.tags) && n.tags.length ? n.tags : (n.tag ? [n.tag] : []);
  return [...new Set(list.map(t => String(t || '').trim()).filter(Boolean))];
};

const row = (n, c) => {
  const id = esc(n.id); const isNote = c === 'notes';
  const whenStr = isNote ? fmt(n.createdAt) : ('Edited ' + (ago(n.updatedAt) || 'just now'));
  const plain = cleanSnippet(n.content || '');
  
  const chips = tagsOf(n).map(t => `<span class="item-tag">${esc(t)}</span>`).join('');
  const menu = isNote 
    ? `<details class="dropdown">
         <summary title="More options"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-more-horizontal"></use></svg></summary>
         <div class="dropdown-menu">
           <button type="button" data-act="link" data-id="${id}"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-link"></use></svg> Copy Link</button>
           <button type="button" data-act="clone" data-coll="notes" data-id="${id}"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-copy"></use></svg> Duplicate to Draft</button>
           <button type="button" data-act="unpub" data-id="${id}"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-eye-slash"></use></svg> Unpublish</button>
           <button type="button" class="danger" data-act="del" data-coll="notes" data-id="${id}"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-trash"></use></svg> Delete Essay</button>
         </div>
       </details>`
    : `<details class="dropdown">
         <summary title="More options"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-more-horizontal"></use></svg></summary>
         <div class="dropdown-menu">
           <button type="button" data-act="clone" data-coll="drafts" data-id="${id}"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-copy"></use></svg> Duplicate Draft</button>
           <button type="button" class="danger" data-act="del" data-coll="drafts" data-id="${id}"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-trash"></use></svg> Delete Draft</button>
         </div>
       </details>`;

  return `<div class="item-card ${isNote ? '' : 'draft'}">
    <div class="item-head">
      <h3 class="item-title">${esc(n.title || 'Untitled')}</h3>
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">${chips}</div>
    </div>
    <p class="item-preview">${esc(plain)}</p>
    <div class="item-acts">
      <span class="meta">${esc(whenStr)} &bull; ${mins(n.content || '')} min</span>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" class="icon-btn" data-act="edit" data-coll="${c}" data-id="${id}" title="Edit"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-edit"></use></svg></button>
        ${isNote && !local ? `<a class="icon-btn" href="${ESSAY_PATH}/${encodeURIComponent(slugFor(n, 'notes'))}" target="_blank" rel="noopener" title="View Live"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-external-link"></use></svg></a>` : ''}
        ${menu}
      </div>
    </div>
  </div>`;
};

function renderLists() {
  const q = $('q').value ? $('q').value.trim().toLowerCase() : '';
  const tf = $('tf').value;
  const allUniqueTags = [...new Set(data.drafts.flatMap(tagsOf).concat(data.notes.flatMap(tagsOf)))].sort();
  
  allUniqueTags.forEach(t => { if (!availableTags.includes(t)) availableTags.push(t); });
  renderTagPills();

  $('tf').innerHTML = '<option value="">All Categories</option>' + allUniqueTags.map(t => `<option>${esc(t)}</option>`).join('');
  $('tf').value = allUniqueTags.includes(tf) ? tf : '';
  
  const active = Boolean(q || $('tf').value);
  
  ['drafts', 'notes'].forEach(c => {
    const box = document.getElementById(c === 'notes' ? 'published' : 'drafts');
    const list = data[c].filter(n => {
      const matchQ = q ? [n.title, n.content, tagsOf(n).join(' ')].join(' ').toLowerCase().includes(q) : true;
      const matchTf = $('tf').value ? tagsOf(n).includes($('tf').value) : true;
      return matchQ && matchTf;
    });
    
    if (fail[c]) box.innerHTML = `<div class="empty"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-alert"></use></svg><p>${esc(fail[c])}</p></div>`;
    else if (list.length > 0) box.innerHTML = list.map(n => row(n, c)).join('');
    else {
      const msg = active ? 'No matches found.' : (c === 'drafts' ? 'No drafts pending.' : 'No essays published yet.');
      box.innerHTML = `<div class="empty"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-folder-open"></use></svg><p>${msg}</p></div>`;
    }
  });
  
  $('dcount').textContent = data.drafts.length ? `(${data.drafts.length})` : '';
  $('pcount').textContent = data.notes.length ? `(${data.notes.length})` : '';
  if (local) document.querySelectorAll('[data-act="link"]').forEach(b => { b.hidden = true; });
  $('ncount').hidden = data.notes.length === 0;
  $('ncount').textContent = data.notes.length;
}

$('q').oninput = renderLists;
$('tf').onchange = renderLists;

/* ---------- one-click deploy (GitHub Actions) ----------
   The public site (essay pages, sitemap, RSS) is rebuilt by a GitHub Action. This button, and
   the automatic run after publishing, ask GitHub to start it. The repository name and token
   are stored in THIS browser only (localStorage); they are never written to Firestore or the site. */
const DEP = { repo: 'deploy-repo', token: 'deploy-token', auto: 'deploy-auto', workflow: 'firebase-hosting-merge.yml' };
const dget = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const dset = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} };
const REPO_RE = /^[\w.-]+\/[\w.-]+$/;
const deployReady = () => REPO_RE.test(dget(DEP.repo)) && dget(DEP.token).length > 20;

async function triggerDeploy(quiet) {
  if (local) return false;
  if (!deployReady()) { if (!quiet) toast('Set up one-click deploy first (gear icon).', 'error'); return false; }
  const repo = dget(DEP.repo);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${DEP.workflow}/dispatches`, {
      method: 'POST',
      headers: { 'Accept': 'application/vnd.github+json', 'Authorization': `Bearer ${dget(DEP.token)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main' })
    });
    if (res.ok) {
      toast('Deploy started. The public site updates in about 2 minutes.', '', { label: 'Watch', fn: () => open(`https://github.com/${repo}/actions`, '_blank', 'noopener') });
      return true;
    }
    const why = res.status === 401 ? 'GitHub rejected the token. It may have expired.'
      : res.status === 403 ? 'The token is missing the "Actions: Read and write" permission for this repository.'
      : res.status === 404 ? 'Repository or workflow not found. Check the owner/name.'
      : res.status === 422 ? 'The workflow cannot be started by hand. Is workflow_dispatch in firebase-hosting-merge.yml?'
      : `GitHub answered ${res.status}.`;
    toast('Deploy did not start. ' + why, 'error');
  } catch (e) { toast('Could not reach GitHub. Check your connection.', 'error'); }
  return false;
}
const autoDeploy = () => { if (!local && dget(DEP.auto) !== 'no') triggerDeploy(true); };

async function configureDeploy() {
  const r = await ask({
    title: 'One-click deploy',
    text: 'Needs the GitHub repository and a fine-grained token with "Actions: Read and write" on that one repository. Both stay in this browser only. Leave the repository empty to remove them.',
    ok: 'Save',
    fields: [
      { id: 'repo', label: 'GitHub repository (owner/name)', value: dget(DEP.repo) },
      { id: 'token', label: dget(DEP.token) ? 'GitHub token (empty keeps the saved one)' : 'GitHub token', type: 'password' },
      { id: 'auto', label: 'Deploy automatically after publishing? (yes or no)', value: dget(DEP.auto) || 'yes' }
    ]
  });
  if (!r) return;
  if (!r.repo) { dset(DEP.repo, ''); dset(DEP.token, ''); dset(DEP.auto, ''); toast('One-click deploy removed.'); return; }
  if (!REPO_RE.test(r.repo)) return toast('The repository must look like owner/name.', 'error');
  dset(DEP.repo, r.repo);
  if (r.token) dset(DEP.token, r.token);
  dset(DEP.auto, /^n/i.test(r.auto) ? 'no' : 'yes');
  toast(deployReady() ? 'Saved. Use "Deploy site" to try it.' : 'Saved, but a token is still needed.');
}

$('deploy-cfg').onclick = configureDeploy;
$('deploy-btn').onclick = async () => {
  if (!deployReady()) { await configureDeploy(); if (!deployReady()) return; }
  triggerDeploy(false);
};

/* ---------- messages inbox ---------- */
let msgs = [], onlyUnread = false, msgsLoadedAt = 0;

function renderMsgs() {
  const un = msgs.filter(m => !m.read).length;
  $('unread').hidden = (un === 0); $('unread').textContent = un; $('readall').hidden = (un === 0);
  document.title = (un > 0 ? `(${un}) ` : '') + 'Admin | Sharath Kumar Gunti';
  
  const shown = onlyUnread ? msgs.filter(m => !m.read) : msgs;
  
  if (shown.length > 0) {
    $('msgs').innerHTML = shown.map(m => {
      const dObj = td(m.timestamp);
      return `<div class="msg-card ${m.read ? '' : 'unread'}">
        <div class="msg-head">
          <div class="msg-name ${m.read ? '' : 'unread'}">${esc(m.name)}</div>
          <span class="meta" title="${dObj ? esc(dObj.toLocaleString('en-IN')) : ''}">${esc(ago(m.timestamp))}</span>
        </div>
        <div class="msg-body">${esc(m.message)}</div>
        <div class="msg-acts">
          <button type="button" class="btn sm" data-act="read" data-id="${esc(m.id)}" data-v="${m.read ? '0' : '1'}"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-check"></use></svg> ${m.read ? 'Mark unread' : 'Mark read'}</button>
          <button type="button" class="btn sm danger" data-act="mdel" data-id="${esc(m.id)}"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-trash"></use></svg> Delete</button>
        </div>
      </div>`;
    }).join('');
    if (msgs.length >= 100) $('msgs').insertAdjacentHTML('beforeend', '<p class="meta" style="text-align:center">Showing the latest 100 messages.</p>');
  } else {
    $('msgs').innerHTML = `<div class="empty"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-inbox"></use></svg><p>${onlyUnread ? 'You are all caught up!' : 'Inbox is empty.'}</p></div>`;
  }
}

async function loadMsgs() {
  try {
    const s = await getDocs(query(collection(db, 'messages'), orderBy('timestamp', 'desc'), limit(100)));
    msgs = s.docs.map(d => { const m = d.data(); m.id = d.id; return m; });
    msgsLoadedAt = Date.now();
    renderMsgs();
  } catch (e) { $('msgs').innerHTML = `<div class="empty"><p>${esc(errMsg(e))}</p></div>`; }
}

$('readall').onclick = async () => {
  const unread = msgs.filter(m => !m.read);
  if (!unread.length) return;
  try {
    const batch = writeBatch(db);
    unread.forEach(m => batch.update(doc(db, 'messages', m.id), { read: true }));
    await batch.commit();
    loadMsgs();
  } catch (e) { toast(errMsg(e), 'error'); }
};
$('unonly').onclick = () => {
  onlyUnread = !onlyUnread;
  $('unonly').setAttribute('aria-pressed', onlyUnread);
  renderMsgs();
};
$('refresh').onclick = loadMsgs;
addEventListener('visibilitychange', () => { if (!document.hidden && auth.currentUser && Date.now() - msgsLoadedAt > 60000) loadMsgs(); });

/* ---------- list actions ---------- */
document.addEventListener('click', async e => {
  document.querySelectorAll('.dropdown[open], .outline-dropdown[open]').forEach(d => {
    if (!d.contains(e.target)) d.removeAttribute('open');
  });
  
  const b = e.target.closest('[data-act]'); if (!b) return;
  const dropdownParent = b.closest('.dropdown');
  if (dropdownParent) dropdownParent.removeAttribute('open');
  
  if (busy || !owner) return;
  const act = b.dataset.act, coll = b.dataset.coll, id = b.dataset.id;
  if (cur?.id === id && dirty && (act === 'del' || act === 'unpub')) {
    return toast('Save or close your changes in Write first.', 'error');
  }
  try {
    if (act === 'edit') {
      const n = data[coll].find(x => x.id === id); if (!n) return;
      if (!await replaceEditor()) return;
      showTab('write');
      const slug = coll === 'drafts' && !n.slug ? '' : slugFor(n, coll);
      populate({ ...n, slug, slugTouched:!!slug });
      editing(coll, id);
      window.scrollTo({ top:0, behavior:'instant' });
      ta.scrollTop = 0;
    } else if (act === 'clone') {
      const n = data[coll].find(x => x.id === id); if (!n) return;
      const cloneObj = {
        title: `${n.title || 'Untitled'} (Copy)`,
        art:n.art || '',
        excerpt:n.excerpt || '',
        content: n.content || '',
        tag: tagsOf(n)[0] || DEFAULT_TAGS[0],
        tags: tagsOf(n),
        updatedAt: serverTimestamp()
      };
      await addDoc(collection(db, 'drafts'), cloneObj);
      toast('Cloned to Drafts.');
      loadNotes();
    } else if (act === 'del') {
      const n = data[coll].find(x => x.id === id); if (!n) return;
      const c = await ask({ title: coll === 'notes' ? 'Delete published essay?' : 'Delete draft?', text: coll === 'notes' ? 'It will be removed from your public site.' : '', ok: 'Delete', danger: true });
      if (!c) return;
      await deleteDoc(doc(db, coll, id)); if (cur && cur.id === id) reset();
      if (coll === 'notes') autoDeploy();
      const saved = Object.assign({}, n); delete saved.id;
      toast('Deleted.', '', { label: 'Undo', fn: async () => { try { await setDoc(doc(db, coll, id), saved); toast('Restored.'); loadNotes(); if (coll === 'notes') autoDeploy(); } catch (x) { toast(errMsg(x), 'error'); } } });
      loadNotes();
    } else if (act === 'unpub') {
      const n = data.notes.find(x => x.id === id); if (!n) return;
      const c = await ask({ title: 'Unpublish essay?', text: 'It will move back to Drafts.', ok: 'Unpublish' }); if (!c) return;
      // Same id, and the original date is kept (so publishing again restores the same link and date)
      const dObj = Object.assign({}, n); delete dObj.id; dObj.updatedAt = serverTimestamp(); dObj.slug = slugFor(n, 'notes');
      const batch = writeBatch(db);
      batch.set(doc(db, 'drafts', id), dObj);
      batch.delete(doc(db, 'notes', id));
      await batch.commit();
      if (cur && cur.id === id) reset(); toast('Unpublished to Drafts.'); loadNotes(); autoDeploy();
    } else if (act === 'link') {
      try { const n = data.notes.find(x => x.id === id); await navigator.clipboard.writeText(`${SITE.url}${ESSAY_PATH}/${encodeURIComponent(n ? slugFor(n, 'notes') : id)}`); toast('Link copied.'); } 
      catch (err) { toast('Failed to copy.', 'error'); }
    } else if (act === 'read') {
      await updateDoc(doc(db, 'messages', id), { read: b.dataset.v === '1' }); loadMsgs();
    } else if (act === 'mdel') {
      const c = await ask({ title: 'Delete message?', text: 'Cannot be undone.', ok: 'Delete', danger: true }); if (!c) return;
      await deleteDoc(doc(db, 'messages', id)); toast('Deleted.'); loadMsgs();
    }
  } catch (x) { toast(errMsg(x), 'error'); }
});

/* ---------- start ---------- */
if (local) {
  document.querySelector('.nav-title').textContent = 'Studio preview';
  for (const id of ['logout','deploy-btn','deploy-cfg']) $(id).hidden = true;
  document.querySelector('[data-tab="msgs"]').hidden = true;
  const banner = document.createElement('p');
  banner.className = 'preview-banner';
  banner.textContent = 'Private preview · Saved in this browser only. Nothing goes live.';
  $('app').prepend(banner);
}
onAuthStateChanged(auth, async u => {
  $('auth').hidden = !!u;
  $('app').hidden = true;
  if (!u) {
    if (owner && dirty) backup();
    owner = ''; availableTags = [...DEFAULT_TAGS]; reset();
    document.body.classList.remove('zen-mode');
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    data.notes = []; data.drafts = []; msgs = []; snippetCache.clear();
    for (const id of ['drafts','published','msgs']) $(id).replaceChildren();
    $('pass').value = '';
    $('boot').hidden = true;
    return;
  }
  try {
    const admin = await getDoc(doc(db, 'admins', u.uid));
    if (!admin.exists()) throw Error('This account does not have administrator access.');
    if (auth.currentUser?.uid !== u.uid) return;
    if (!window.marked || !window.DOMPurify) throw Error('Missing Markdown libraries. Run the site build before signing in.');
    await loadNotes();
    if (auth.currentUser?.uid !== u.uid) return;
    owner = u.uid;
    $('boot').hidden = true;
    $('app').hidden = false;
    showTab('write');
    $('pass').value = '';
    restoreLocal(); count(); outline(); loadMsgs();
  } catch (error) {
    $('lerr').textContent = errMsg(error);
    $('lerr').hidden = false;
    if (!local) await signOut(auth);
    else $('boot').textContent = errMsg(error);
  }
});
