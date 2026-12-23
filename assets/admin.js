import { firebaseConfig, SITE } from "/assets/firebase-config.js";
import { ESSAY_PATH, esc, slugify, baseSlug, assignSlugs, optimizeCloudinaryUrl } from "/assets/util.js";
import { SPRITE } from "/assets/icons.js";
import { createEditorHistory } from "/assets/editor-history.js";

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


// One Firebase version for the whole site (see assets/firebase-config.js)
const FB = `https://www.gstatic.com/firebasejs/${SITE.firebaseVersion}`;
const { initializeApp } = await import(`${FB}/firebase-app.js`);
const { getFirestore, onSnapshot, collection, doc, addDoc, setDoc, getDocs, updateDoc, deleteDoc, query, orderBy, limit, writeBatch, arrayUnion, serverTimestamp } = await import(`${FB}/firebase-firestore.js`);
const { getAuth, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut } = await import(`${FB}/firebase-auth.js`);

const app = initializeApp(firebaseConfig);

const db = getFirestore(app);
const auth = getAuth(app);

const DEFAULT_TAGS = ['General'];
const KEY = 'admin-draft';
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
const paras = s => s.trim() ? s.trim().split(/\n\s*\n/).filter(Boolean).length : 0;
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
  y.innerHTML = o.ok ? o.ok : 'OK';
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

const view = slug => ({ label: 'View', fn: () => open(ESSAY_PATH + '/' + encodeURIComponent(slug), '_blank', 'noopener') });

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
  themeBtn.querySelector('span').textContent = isDark ? 'Light mode' : 'Dark mode';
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
    b.disabled = false; b.textContent = 'Log in';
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
    const confirmation = await ask({ title: 'Log out?', text: 'Unsaved changes will be lost.', ok: 'Log out', danger: true });
    if (!confirmation) return;
  }
  await planner?.lockIds();
  await signOut(auth);
};

// Keep secondary actions out of the row of section tabs on narrow screens.
const more = $('nav-more');
const actions = $('nav-actions');
const menuOpen = () => more.getAttribute('aria-expanded') === 'true';
function closeActions(focus = false) {
  more.setAttribute('aria-expanded', 'false');
  if (focus) more.focus({preventScroll:true});
}
more.onclick = () => more.setAttribute('aria-expanded', String(!menuOpen()));
document.addEventListener('click', e => {
  if (menuOpen() && !more.contains(e.target)) closeActions(actions.contains(e.target));
});
document.addEventListener('focusin', e => {
  if (!more.contains(e.target) && !actions.contains(e.target)) closeActions();
});
document.addEventListener('keydown', e => {
  if (menuOpen() && e.key === 'Escape') closeActions(true);
});
matchMedia('(max-width:790px)').addEventListener('change', () => closeActions());

/* ---------- tabs ---------- */
const tabs = document.querySelectorAll('.nav-tabs [data-tab]');
const scrollPositions = new Map();
let currentTab = 'write';
function showTab(name, { fresh = false } = {}) {
  if (!fresh && currentTab === name) return;
  if (!fresh) scrollPositions.set(currentTab, window.scrollY);
  for (const tab of tabs) {
    const active = tab.dataset.tab === name;
    tab.setAttribute('aria-pressed', String(active));
    $(tab.getAttribute('aria-controls')).hidden = !active;
  }
  currentTab = name;
  try { history.replaceState({ section:name, owner:auth.currentUser?.uid }, ''); } catch {}
  if (name === 'write') layoutEditor();
  if (name === 'planner') planner?.refresh();
  window.scrollTo({ top: fresh ? 0 : scrollPositions.get(name) || 0, behavior: 'instant' });
}
tabs.forEach(tab => { tab.onclick = () => showTab(tab.dataset.tab); });

/* ---------- editor ---------- */
const ta = $('content');
const pv = $('preview');
const host = $('visual');
const workspace = $('workspace');
const modeButton = $('editor-mode');
let visual, rich = false;
let sourceSnapshot;
const focusBody = () => rich ? visual.focus() : ta.focus();
let cur = null, dirty = false, timer, previewTimer;

const resizeTa = () => {
  if (ta.hidden) return;
  if ($('workspace').classList.contains('split')) {
    ta.style.height = 'auto';
    return;
  }
  const scrollPos = window.scrollY;
  ta.style.height = 'auto';
  ta.style.height = Math.max(540, ta.scrollHeight + 4) + 'px';
  window.scrollTo({ top: scrollPos, behavior: 'instant' });
};
function layoutEditor() {
  const split = !pv.hidden && window.innerWidth >= 768;
  const previewOnly = !pv.hidden && !split;
  ta.hidden = rich || previewOnly;
  host.hidden = !rich || previewOnly;
  workspace.classList.toggle('split', split);
  workspace.classList.toggle('preview-only', previewOnly);
  const icon = pv.hidden ? 'columns' : split ? 'eye-slash' : 'edit';
  const label = pv.hidden ? 'Preview' : split ? 'Close' : 'Edit';
  $('prev').innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"></use></svg> ${label}`;
  resizeTa();
}
window.addEventListener('resize', layoutEditor);
for (const pane of [ta, host]) {
  pane.addEventListener('scroll', () => {
    if (!workspace.classList.contains('split') || pane.hidden) return;
    const range = pane.scrollHeight - pane.clientHeight;
    if (range > 0) pv.scrollTop = pane.scrollTop / range * (pv.scrollHeight - pv.clientHeight);
  });
}

function setMode(enabled) {
  rich = enabled;
  if (rich) visual.paint();
  else {
    for (const el of $('tool').querySelectorAll('[data-format], #hr-btn, #img')) {
      el.removeAttribute('aria-pressed');
      el.disabled = false;
    }
    $('table-tools').hidden = true;
    $('tbl').hidden = false;
  }
  modeButton.querySelector('span').textContent = rich ? 'Edit Markdown' : 'Visual editor';
  modeButton.querySelector('use').setAttribute('href', rich ? '#i-code' : '#i-edit');
  layoutEditor();
}

// Keep the original source untouched until a visual edit actually changes it.
function loadBody(markdown, doc) {
  ta.value = markdown;
  sourceSnapshot = null;
  if (!rich) return;
  try {
    visual.load(markdown, doc);
  } catch (error) {
    console.warn('Could not parse this document in the visual editor.', error);
    setMode(false);
    toast('Opened in Markdown to preserve the original text.', 'error');
  }
}

modeButton.onclick = () => {
  if (rich) {
    sourceSnapshot = { text: ta.value, caret: visual.selection() };
    setMode(false);
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(0, 0);
    ta.scrollTop = 0;
  } else {
    setMode(true);
    if (sourceSnapshot?.text === ta.value) visual.restore(sourceSnapshot.caret);
    else {
      loadBody(ta.value);
      focusBody();
    }
    sourceSnapshot = null;
  }
  count();
  updateOutlineMenu();
};

// Build Live Section Outline Menu for quick cursor jumping
function updateOutlineMenu() {
  const menu = $('outline-menu');
  let pos = 0;
  const items = rich ? visual.headings() : [];

  if (!rich) ta.value.split('\n').forEach(line => {
    const m = line.match(/^(#{2,3})\s+(.+)$/);
    if (m) {
      items.push({ level: m[1].length, text: m[2].trim(), index: pos });
    }
    pos += line.length + 1;
  });

  if (items.length === 0) {
    menu.innerHTML = `<div class="outline-empty">Add a heading to build an outline</div>`;
    return;
  }

  menu.innerHTML = items.map(it => 
    `<button type="button" class="${it.level === 3 ? 'h3-item' : ''}" data-jump="${it.index}">${esc(it.text)}</button>`
  ).join('');
}

$('outline-menu').addEventListener('click', e => {
  const btn = e.target.closest('[data-jump]');
  if (!btn) return;
  const idx = parseInt(btn.dataset.jump, 10);
  $('outline-dropdown').removeAttribute('open');
  if (workspace.classList.contains('preview-only')) {
    const index = Array.from(btn.parentElement.children).indexOf(btn);
    const heading = pv.querySelectorAll('.nbody h2, .nbody h3')[index];
    if (heading) pv.scrollTop += heading.getBoundingClientRect().top - pv.getBoundingClientRect().top - 20;
    return;
  }
  if (rich) return visual.jump(idx);
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(idx, idx);
  const ratio = idx / Math.max(1, ta.value.length);
  if ($('workspace').classList.contains('split')) {
    ta.scrollTop = ratio * ta.scrollHeight;
  } else {
    const rect = ta.getBoundingClientRect();
    const offset = document.querySelector('.app-nav').offsetHeight + $('tool').offsetHeight;
    window.scrollTo({ top: window.scrollY + rect.top + (ratio * ta.scrollHeight) - offset, behavior: 'smooth' });
  }
});

const updatePreview = () => {
  if (pv.hidden) return;
  const d = formData();
  const displayTitle = d.title ? d.title : 'Untitled Essay';
  const displayContent = ta.value ? ta.value : '*Start writing to see your live preview...*';
  const tagsHTML = d.tags.length ? `<div class="atags">${d.tags.map(t => `<span class="atag">${esc(t)}</span>`).join('')}</div>` : '';
  
  const html = DOMPurify.sanitize(marked.parse(displayContent));
  pv.innerHTML = `${tagsHTML}<h1 class="atitle">${esc(displayTitle)}</h1><div class="nbody">${html}</div>`;
  if (typeof hljs !== 'undefined') {
    pv.querySelectorAll('pre code').forEach(b => hljs.highlightElement(b));
  }
};

const count = () => {
  const text = rich ? visual.text() : ta.value;
  const w = words(text);
  const p = paras(text);
  $('count').textContent = `${w} ${w === 1 ? 'word' : 'words'} • ${Math.max(1, Math.round(w / 200))} min read`;
  $('count').title = `${p} ${p === 1 ? 'paragraph' : 'paragraphs'}`;
};

const wipeLocal = () => { try { localStorage.removeItem(KEY); } catch (e) {} };

// Preserve raw field values (including whitespace) and automatic link generation.
const fields = ['title', 'slug', 'excerpt', 'content'];
const editorState = () => ({
  title: $('title').value, slug: $('slug').value, slugTouched,
  excerpt: $('excerpt').value, content: ta.value, tags: [...selectedTags],
  visualDoc: rich ? visual.doc : null,
});
const selection = el => ({
  id: el.id, start: el.selectionStart, end: el.selectionEnd, direction: el.selectionDirection, scrollTop: el.scrollTop,
});
const edits = createEditorHistory(editorState());
function syncHistory() {
  $('undo').disabled = !edits.canUndo;
  $('redo').disabled = !edits.canRedo;
  dirty = edits.dirty;
}

function refreshEditor() {
  syncHistory();
  count();
  updateOutlineMenu();
  $('auto').textContent = dirty ? '• Unsaved' : '';
  $('auto').title = '';
  resizeTa();
  clearTimeout(previewTimer);
  previewTimer = setTimeout(updatePreview, 220);
  clearTimeout(timer);
  if (cur) return;
  if (!dirty) return wipeLocal();
  timer = setTimeout(() => {
    const d = formData();
    try {
      if (d.title || d.content) {
        localStorage.setItem(KEY, JSON.stringify({ ...d, slugTouched }));
        $('auto').textContent = '• Saved locally';
        $('auto').title = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      } else {
        wipeLocal();
        $('auto').textContent = '';
      }
    } catch (e) {}
  }, 500);
}

function mark(from, type, to = from && selection($(from.id))) {
  if (edits.record(editorState(), from, to, type)) refreshEditor();
}

function moveHistory(redo) {
  const result = edits.move(redo);
  if (!result) return;
  const { state, selection: caret } = result;
  for (const id of fields) {
    if (id === 'content') {
      if (ta.value !== state.content || (rich && state.visualDoc && visual.doc !== state.visualDoc)) {
        loadBody(state.content, state.visualDoc);
      }
    } else if ($(id).value !== state[id]) $(id).value = state[id];
  }
  slugTouched = state.slugTouched;
  setTagsSelection(state.tags);
  refreshEditor();
  if (caret?.id === host.id && !host.hidden) {
    visual.restore(caret);
  } else if (caret && !$(caret.id).hidden) {
    const el = $(caret.id);
    el.focus({ preventScroll: true });
    el.setSelectionRange(caret.start, caret.end, caret.direction);
    el.scrollTop = caret.scrollTop;
  }
}

$('undo').onclick = () => moveHistory(false);
$('redo').onclick = () => moveHistory(true);
for (const id of fields) {
  const el = $(id);
  let before;
  el.addEventListener('beforeinput', e => {
    if (e.cancelable && (e.inputType === 'historyUndo' || e.inputType === 'historyRedo')) {
      e.preventDefault();
      moveHistory(e.inputType === 'historyRedo');
      return;
    }
    before = selection(el);
  });
  el.addEventListener('input', e => {
    if (id === 'title' && !slugTouched) $('slug').value = slugify(el.value);
    if (id === 'slug') slugTouched = true;
    mark(before || selection(el), e.inputType);
    before = null;
  });
}
$('title').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); focusBody(); }
});

function restoreLocal() {
  if (dirty || cur) return;
  try {
    const rawData = localStorage.getItem(KEY);
    if (!rawData) return;
    const d = JSON.parse(rawData);
    if (!d || (!d.title && !d.content)) return;
    $('title').value = d.title ? d.title : '';
    loadBody(d.content || '');
    setTagsSelection(d.tags && d.tags.length ? d.tags : (d.tag ? [d.tag] : [DEFAULT_TAGS[0]]));
    $('excerpt').value = d.excerpt || '';
    slugTouched = d.slugTouched ?? !!d.slug; $('slug').value = d.slug || slugify(d.title || '');
    edits.reset(editorState(), true);
    syncHistory(); count(); updateOutlineMenu(); resizeTa(); toast('Restored unsaved local draft.');
  } catch (e) {}
}
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; }});

// setRangeText does not dispatch input. Record each formatting action as a single edit.
function replaceText(text, start = ta.selectionStart, end = ta.selectionEnd, mode = 'end') {
  const from = selection(ta);
  ta.setRangeText(text, start, end, mode);
  ta.focus({ preventScroll: true });
  mark(from);
}

const wrap = m => {
  const parts = m.split('|');
  const s = ta.selectionStart; const x = ta.selectionEnd;
  let text = ta.value.slice(s, x); if (!text) text = 'text';
  replaceText(parts[0] + text + parts[1], s, x, 'select');
};

// Preserve the current selection while a formatting button is pressed.
$('tool').addEventListener('mousedown', e => {
  if (rich && e.target.closest('.format-tools button, #undo, #redo')) e.preventDefault();
});
$('tool').onclick = e => {
  if (e.target.closest('#more-tools button')) $('more-tools').open = false;
  const btn = e.target.closest('button[data-format], button[data-table]');
  if (!btn) return;
  if (rich) visual.command(btn.dataset.format || btn.dataset.table);
  else if (btn.dataset.md) wrap(btn.dataset.md);
};

$('hr-btn').onclick = () => rich ? visual.command('divider') : replaceText('\n\n---\n\n');

// Smart Paste: Pasting a URL over selected text makes [text](url); pasting a standalone image URL embeds ![image](url)
ta.addEventListener('paste', e => {
  const s = ta.selectionStart, x = ta.selectionEnd;
  const clip = (e.clipboardData || window.clipboardData).getData('text').trim();
  if (!/^https?:\/\/\S+$/i.test(clip)) return;
  if (s !== x) {
    e.preventDefault();
    const sel = ta.value.slice(s, x);
    replaceText(`[${sel}](${clip})`);
    return;
  }
  const isImageUrl = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(clip)
    || /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(clip);
  if (isImageUrl) {
    e.preventDefault();
    const optUrl = optimizeCloudinaryUrl(clip);
    replaceText(`\n\n![image](${optUrl})\n\n`);
    toast('Image embedded.');
  }
});

const SHORT = { b: '**|**', i: '*|*', k: '[|](https://)' };
ta.addEventListener('keydown', e => {
  if (e.key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    return replaceText('  ' + ta.value.slice(ta.selectionStart, ta.selectionEnd));
  }
  let k = e.key ? e.key.toLowerCase() : '';
  if ((e.ctrlKey || e.metaKey) && SHORT[k]) { e.preventDefault(); return wrap(SHORT[k]); }
  
  if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || ta.selectionStart !== ta.selectionEnd) return;
  const p = ta.selectionStart, ls = ta.value.lastIndexOf('\n', p - 1) + 1;
  const mMatch = ta.value.slice(ls, p).match(/^(\s*)(?:([-*])|(\d+)\.)\s+(.*)$/);
  if (!mMatch) return;
  e.preventDefault();
  if (mMatch[4]) {
    let bullet = mMatch[2] ? mMatch[2] : (parseInt(mMatch[3], 10) + 1) + '.';
    replaceText('\n' + mMatch[1] + bullet + ' ');
  } else replaceText('', ls, p);
});

// Image Upload
$('img').onclick = async () => {
  const r = await ask({ title: 'Insert image', text: 'Paste web address or local path (/images/x.jpg)', ok: 'Insert', fields: [{id: 'u', label: 'Image address'}, {id: 'a', label: 'Alt description'}] });
  if (!r) return;
  let url = r.u ? optimizeCloudinaryUrl(r.u.replace(/\s/g, '%20')) : '';
  if (!/^(https:\/\/|\/)/.test(url)) return toast('Address must start with https:// or /', 'error');
  if (rich) visual.image(url, r.a || 'image');
  else replaceText(`\n\n![${r.a ? r.a : 'image'}](${url})\n\n`);
};

// Zen & Split Preview
const toggleZen = (forceState) => {
  const b = document.body;
  const isZen = typeof forceState === 'boolean' ? b.classList.toggle('zen-mode', forceState) : b.classList.toggle('zen-mode');
  $('zen').innerHTML = isZen ? '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-minimize"></use></svg> Exit Zen' : '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-maximize"></use></svg> Zen';
  setTimeout(resizeTa, 200);
};
$('zen').onclick = () => toggleZen();

$('prev').onclick = () => {
  pv.hidden = !pv.hidden;
  layoutEditor();
  if (!pv.hidden) updatePreview();
};

$('tbl').onclick = () => rich ? visual.command('table') :
  replaceText('\n\n| Column 1 | Column 2 |\n| --- | --- |\n| Point | Analysis |\n\n');

$('imp').onclick = () => $('mdfile').click();
$('mdfile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    let t = await f.text();
    const from = rich ? visual.selection() : selection(ta);
    // Read the title and optional topic line produced by our Markdown exporter.
    const h = t.match(/^#[ \t]+(.+)\r?\n(?:Tags:[ \t]+(.+)\r?\n(?=\r?\n))?(?:\r?\n)*/);
    if (h && !$('title').value.trim()) {
      $('title').value = h[1].trim();
      if (!slugTouched) $('slug').value = slugify($('title').value);
      if (h[2]) setTagsSelection(h[2].split(','));
      t = t.slice(h[0].length);
    }
    loadBody(t);
    mark(from, null, rich ? visual.selection() : selection(ta));
    toast('Markdown loaded.');
  } catch (err) { toast('Failed to read file.', 'error'); }
};

$('exp').onclick = () => {
  const d = formData();
  let title = d.title ? d.title : 'Untitled Draft';
  let text = `# ${title}\n`;
  if (d.tags.length > 0) text += `Tags: ${d.tags.join(', ')}\n`;
  text += `\n${d.content}`;
  const blob = new Blob([text], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.md`;
  a.click(); URL.revokeObjectURL(a.href);
};

const formData = () => {
  const tags = selectedTags.length ? [...selectedTags] : [DEFAULT_TAGS[0]];
  return { title: $('title').value.trim(), content: ta.value, tag: tags[0], tags, slug: $('slug').value.trim(), excerpt: $('excerpt').value.trim() };
};

const editing = (coll, id, titleStr) => {
  cur = { coll: coll, id: id }; $('editing').hidden = false;
  $('editing-label').innerHTML = `<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-edit"></use></svg> Editing ${coll === 'notes' ? 'published essay' : 'draft'}: <strong>${esc(titleStr)}</strong>`;
  $('pub').innerHTML = coll === 'notes' ? '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-retry"></use></svg> Update Essay' : '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-send"></use></svg> Publish';
  $('draft').hidden = coll === 'notes';
};

function reset({ keepLocal = false } = {}) {
  cur = null; clearTimeout(timer); clearTimeout(previewTimer);
  if (!keepLocal) wipeLocal();
  pv.replaceChildren();
  pv.hidden = true;
  if (visual) setMode(true);
  else layoutEditor();
  $('title').value = ''; loadBody(''); setTagsSelection([DEFAULT_TAGS[0]]); $('auto').textContent = '';
  $('slug').value = ''; $('excerpt').value = ''; slugTouched = false;
  $('editing').hidden = true; $('pub').innerHTML = '<svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-send"></use></svg> Publish'; $('draft').hidden = false;
  edits.reset(editorState());
  syncHistory(); count(); updateOutlineMenu(); resizeTa();
}

$('clear-btn').onclick = async () => {
  if (dirty || $('title').value || ta.value) {
    const c = await ask({ title: 'Clear editor?', text: 'Current text in the editor will be cleared.', ok: 'Clear', danger: true });
    if (!c) return;
  }
  reset();
};

$('cancel-edit').onclick = async () => {
  if (dirty) { const c = await ask({ title: 'Discard edits?', text: 'Changes will be lost.', ok: 'Discard', danger: true }); if (!c) return; }
  reset();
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
  if ($('pub').disabled) return;
  const d = formData(); d.content = d.content.trim();
  if (!d.title || !d.content) return toast('Add a title and content first.', 'error');

  const wanted = slugify(d.slug) || slugify(d.title) || 'essay';
  d.slug = uniqueSlug(wanted, cur ? cur.id : null);
  if ($('slug').value !== d.slug) {
    const from = selection($('slug'));
    $('slug').value = d.slug;
    mark(from);
  }
  if (d.slug !== wanted) toast(`That link was already used, so this one is ${ESSAY_PATH}/${d.slug}`);

  const btns = [$('pub'), $('draft')]; btns.forEach(b => { b.disabled = true; });
  try {
    const t = serverTimestamp();
    if (kind === 'draft') {
      const snapshot = editorState();
      let id = (cur && cur.coll === 'drafts') ? cur.id : null;
      if (id) await updateDoc(doc(db, 'drafts', id), { ...d, updatedAt: t });
      else { const ref = await addDoc(collection(db, 'drafts'), { ...d, updatedAt: t }); id = ref.id; }
      edits.markSaved(snapshot);
      syncHistory(); clearTimeout(timer); wipeLocal();
      $('auto').textContent = dirty ? '• Unsaved' : '• Saved to Drafts';
      editing('drafts', id, d.title); toast('Draft saved.');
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
      reset();
      autoDeploy();
    }
    loadNotes();
  } catch (e) { toast(errMsg(e), 'error'); } 
  finally { btns.forEach(b => { b.disabled = false; }); }
}

$('pub').onclick = () => save('pub');
$('draft').onclick = () => save('draft');

addEventListener('keydown', e => {
  if (dlg.open || $('app').hidden || $('t-write').hidden || e.isComposing) return;
  const menu = document.querySelector('.tool details[open]');
  if (e.key === 'Escape' && menu) {
    menu.open = false;
    menu.querySelector('summary').focus({ preventScroll: true });
    return;
  }
  if (e.key === 'Escape' && document.body.classList.contains('zen-mode')) {
    toggleZen(false);
    return;
  }
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented) return;
  const key = e.key.toLowerCase();
  if (!['z', 'y', 'enter', 's'].includes(key)) return;
  e.preventDefault();
  if (key === 'z' || key === 'y') moveHistory(key === 'y' || e.shiftKey);
  else save(key === 'enter' || cur?.coll === 'notes' ? 'pub' : 'draft');
});

/* ---------- notes + drafts list ---------- */
const data = { drafts: [], notes: [] };
const fail = {};

async function loadNotes() {
  const token = session;
  const r = await Promise.allSettled([
    getDocs(query(collection(db, 'drafts'), orderBy('updatedAt', 'desc'))),
    getDocs(query(collection(db, 'notes'), orderBy('createdAt', 'desc')))
  ]);
  if (token !== session) return;
  ['drafts', 'notes'].forEach((c, i) => {
    if (r[i].status === 'rejected') { fail[c] = errMsg(r[i].reason); data[c] = []; } 
    else { fail[c] = ''; data[c] = r[i].value.docs.map(s => { const d = s.data(); d.id = s.id; return d; }); }
  });
  effMap = assignSlugs(data.notes);
  renderLists();
  planner?.refresh();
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
        ${isNote ? `<a class="icon-btn" href="${ESSAY_PATH}/${encodeURIComponent(slugFor(n, 'notes'))}" target="_blank" rel="noopener" title="View Live"><svg class="ic" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-external-link"></use></svg></a>` : ''}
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
  if (!deployReady()) { if (!quiet) toast('Set up one-click deploy first (gear icon).', 'error'); return false; }
  const repo = dget(DEP.repo);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${DEP.workflow}/dispatches`, {
      method: 'POST',
      headers: { 'Accept': 'application/vnd.github+json', 'Authorization': `Bearer ${dget(DEP.token)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main' })
    });
    if (res.status === 204) {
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
const autoDeploy = () => { if (dget(DEP.auto) !== 'no') triggerDeploy(true); };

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
  $('unread').hidden = (un === 0); $('unread').textContent = un > 99 ? '99+' : un;
  $('unread').closest('button').setAttribute('aria-label', un ? 'Inbox, ' + un + ' unread' : 'Inbox'); $('readall').hidden = (un === 0);
  document.title = (un > 0 ? `(${un}) ` : '') + 'Writing Studio';
  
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
  const token = session;
  try {
    const s = await getDocs(query(collection(db, 'messages'), orderBy('timestamp', 'desc'), limit(100)));
    if (token !== session) return;
    msgs = s.docs.map(d => { const m = d.data(); m.id = d.id; return m; });
    msgsLoadedAt = Date.now();
    renderMsgs();
    planner?.refresh();
  } catch (e) { if (token !== session) return; $('msgs').innerHTML = `<div class="empty"><p>${esc(errMsg(e))}</p></div>`; }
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

// The dashboard and Notes share the same draft replacement guard.
async function openWriting(coll, id) {
  if (cur?.coll === coll && cur.id === id) return showTab('write');
  const token = session;
  const n = data[coll].find(x => x.id === id); if (!n) return;
  if (dirty) { const c = await ask({ title: 'Replace editor?', text: 'Unsaved edits will be lost.', ok: 'Replace', danger: true }); if (!c) return; }
  if (token !== session) return;
  reset();
  $('title').value = n.title || '';
  loadBody(n.content || '');
  setTagsSelection(tagsOf(n));
  $('excerpt').value = n.excerpt || '';
  $('slug').value = slugFor(n, coll); slugTouched = true;
  edits.reset(editorState());
  syncHistory();
  editing(coll, id, n.title || 'Untitled');
  count(); updateOutlineMenu(); showTab('write', { fresh: true });
  resizeTa();
}

/* ---------- list actions ---------- */
document.addEventListener('click', async e => {
  document.querySelectorAll('.dropdown[open], .outline-dropdown[open]').forEach(d => {
    if (!d.contains(e.target)) d.removeAttribute('open');
  });
  
  const b = e.target.closest('[data-act]'); if (!b) return;
  const dropdownParent = b.closest('.dropdown');
  if (dropdownParent) dropdownParent.removeAttribute('open');
  
  const act = b.dataset.act, coll = b.dataset.coll, id = b.dataset.id;
  try {
    if (act === 'edit') {
      await openWriting(coll, id);
    } else if (act === 'clone') {
      const n = data[coll].find(x => x.id === id); if (!n) return;
      const cloneObj = {
        title: `${n.title || 'Untitled'} (Copy)`,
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
// If an old or offline build lacks the editor bundle the Markdown workflow stays usable.
try {
  const { createVisualEditor } = await import('./visual-editor.js');
  visual = createVisualEditor({
    host, toolbar: $('tool'), ask, toast, undo: moveHistory,
    save: publish => save(publish || cur?.coll === 'notes' ? 'pub' : 'draft'),
    change(markdown, from, to, type) {
      ta.value = markdown;
      mark(from, type, to);
    },
  });
  modeButton.hidden = false;
  setMode(true);
  edits.reset(editorState());
} catch (error) {
  console.warn('Starting the Markdown editor because visual editing is unavailable.', error);
}

// Private dashboard entries live under the signed-in administrator's UID.
// Reuse the lists already fetched by this admin page. Keep writing bodies out of the dashboard.
function studioEntries() {
  const entries = [];
  if (cur || $('title').value.trim() || ta.value.trim()) {
    entries.push({ kind:'editor', id:'current', title:$('title').value.trim() || 'Untitled',
      meta:dirty ? 'Unsaved changes' : 'Open in Write', original:cur });
  }
  for (const coll of ['drafts','notes']) {
    for (const n of data[coll]) {
      entries.push({kind:coll==='drafts'?'draft':'published', id:n.id,
        title:n.title || 'Untitled', meta:ago(n.updatedAt || n.createdAt)});
    }
  }
  for (const m of msgs) {
    entries.push({kind:'message',id:m.id,title:m.name || 'Message',details:m.message,
      meta:ago(m.timestamp),read:!!m.read});
  }
  return entries;
}

let planner, pendingView;
function openPlanner(uid, mountPlanner, linkTools) {
  const items = collection(db, 'admins', uid, 'planner');
  return mountPlanner($('t-planner'), {
    owner: uid, linkTools, firstName:SITE.name?.trim().split(/\s+/)[0],
    notify: message=>toast(message),
    confirmTaskDelete: text=>ask({title:'Delete completed task?',text,ok:'Delete task',danger:true}),
    clock(value) {
      const tab=document.querySelector('[data-tab="planner"]');
      const time = tab.querySelector('.nav-time');
      time.hidden = !value;
      time.textContent = value;
      tab.title = value ? 'Dashboard · '+value : 'Dashboard';
    },
    studio: studioEntries,
    async startDraft(note) {
      const token = session;
      if (dirty && !await ask({title:'Replace editor?',text:'Unsaved changes in Write will be lost. Your private note will stay here.',ok:'Replace',danger:true})) return false;
      if (token!==session) return false;
      reset();
      $('title').value = note.title;
      $('slug').value = slugify(note.title);
      loadBody(note.details || '');
      mark(null,null,rich ? visual.selection() : selection(ta));
      showTab('write',{fresh:true});
      toast('Copied to Write. Your private note is unchanged.');
      return true;
    },
    openInbox() {
      onlyUnread = true;
      $('unonly').setAttribute('aria-pressed','true');
      renderMsgs();
      showTab('msgs');
    },
    openWriting(item) {
      if (!item || item.kind==='editor') return showTab('write');
      return openWriting(item.kind==='draft'?'drafts':'notes',item.id);
    },
    async setRead(item, read) {
      const token = session;
      await updateDoc(doc(db,'messages',item.id),{read});
      if (token !== session) return;
      const m = msgs.find(m=>m.id===item.id);
      if (m) m.read = read;
      renderMsgs();
      planner?.refresh();
    },
    listen(next, fail, connection) {
      return onSnapshot(items, { includeMetadataChanges: true }, snap => {
        // Do not show an earlier session's cache until the server verifies access.
        connection(!snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        next(snap.docs.map(d => ({ ...d.data(), id: d.id })));
      }, fail);
    },
    create: entries => {
      const batch = writeBatch(db);
      for (const entry of entries) batch.set(doc(items), entry);
      return batch.commit();
    },
    preferences: data => setDoc(doc(items, 'preferences'), data),
    change: (id, data) => updateDoc(doc(items, id), data),
    remove: id => deleteDoc(doc(items, id)),
    alert(count, changed) {
      const badge = $('due-count');
      badge.hidden = !count;
      badge.textContent = count > 99 ? '99+' : count || '';
      badge.closest('button').setAttribute('aria-label', count ? 'Dashboard, ' + count + ' due' : 'Dashboard');
      if (count && changed) {
        toast(count === 1 ? 'One reminder is due.' : count + ' reminders are due.');
      }
    },
  }, pendingView?.planner);
}

// Reload state stays in this tab. Never put private filters or drafts in a URL.
const viewKey = 'studio-reload';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
function saveView() {
  if (!auth.currentUser || $('app').hidden) return;
  try {
    sessionStorage.setItem(viewKey, JSON.stringify({
      owner:auth.currentUser.uid, section:currentTab, scroll:window.scrollY,
      planner:currentTab==='planner' ? planner?.snapshot() ?? pendingView?.planner : null,
      query:$('q').value, tag:$('tf').value, unread:onlyUnread,
    }));
  } catch { /* The active section can still be restored from history. */ }
}
addEventListener('pagehide', saveView);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveView(); });

function takeView(uid) {
  let saved;
  try {
    const raw = sessionStorage.getItem(viewKey);
    sessionStorage.removeItem(viewKey);
    if (raw) saved = JSON.parse(raw);
  } catch {}
  if (!uid || session !== 1 || performance.getEntriesByType('navigation')[0]?.type !== 'reload') return;
  const view = saved?.owner === uid ? saved : history.state;
  if (view?.owner === uid && [...tabs].some(tab=>tab.dataset.tab === view.section)) return view;
}

// A slow or unavailable planner must never block login or drafting.
let session = 0;
async function startPlanner(uid, token) {
  const region = $('t-planner');
  region.textContent = 'Loading your dashboard…';
  try {
    const [{mountPlanner}, linkTools] = await Promise.all([
      import('./planner.js'), import('./vendor/desk-tools.js').catch(()=>null),
    ]);
    if (token === session) planner = openPlanner(uid, mountPlanner, linkTools);
  } catch {
    if (token !== session) return;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Try again';
    retry.onclick = () => startPlanner(uid, token);
    region.replaceChildren('Dashboard unavailable. ', retry);
  }
}
onAuthStateChanged(auth, u => {
  ++session;
  planner?.dispose();
  planner = null;
  data.drafts = [];
  data.notes = [];
  msgs = [];
  msgsLoadedAt = 0;
  for (const container of ['drafts','published','msgs']) $(container).replaceChildren();
  closeActions();
  pendingView = takeView(u?.uid);
  if (!u) { try { history.replaceState(null, ''); } catch {} }
  scrollPositions.clear();
  if (!u && !$('app').hidden) reset({ keepLocal: true });
  $('boot').hidden = true;
  $('auth').hidden = (u !== null); $('app').hidden = (u === null);
  if (u) {
    const view = pendingView;
    const section = view?.section || 'write';
    const token = session;
    $('q').value = view?.query || '';
    onlyUnread = !!view?.unread;
    $('unonly').setAttribute('aria-pressed', String(onlyUnread));
    showTab(section, { fresh:true });
    const restoreScroll = name => {
      if (token === session && section === name && currentTab === name && view?.scroll)
        window.scrollTo({top:view.scroll, behavior:'instant'});
    };
    loadNotes().then(() => {
      if (token !== session) return;
      if (view?.tag && [...$('tf').options].some(o=>o.value===view.tag)) {
        $('tf').value = view.tag;
        renderLists();
      }
      restoreScroll('notes');
    });
    loadMsgs().then(()=>restoreScroll('msgs'));
    restoreLocal();
    restoreScroll('write');
    startPlanner(u.uid, session);
  } else {
    $('pass').value = '';
    $('t-planner').replaceChildren();
  }
});
count();
