// Writing studio (adminwithpassword.html). Sign in, write, publish, manage essays and read messages.
import { firebaseConfig, SITE } from "/assets/firebase-config.js";
import { ESSAY_PATH, esc, slugify, baseSlug, assignSlugs, tagsOf, makeExcerpt, wrapTables } from "/assets/util.js";
import { icon } from "/assets/icons.js";

// One Firebase version for the whole site (see assets/firebase-config.js)
const FB = `https://www.gstatic.com/firebasejs/${SITE.firebaseVersion}`;
const { initializeApp } = await import(`${FB}/firebase-app.js`);
const { getFirestore, collection, doc, addDoc, setDoc, getDocs, updateDoc, deleteDoc, query, orderBy, limit, writeBatch, arrayUnion, serverTimestamp } = await import(`${FB}/firebase-firestore.js`);
const { getAuth, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut } = await import(`${FB}/firebase-auth.js`);

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const DEFAULT_TAGS = ['UPSC CSE', 'Geopolitics', 'Defense', 'Economy', 'AI & Tech', 'Personal'];
const KEY = 'admin-draft';
let slugTouched = false; // true once the link was typed by hand (or loaded from a saved essay)

/* ---------- helpers ---------- */
const $ = (id) => document.getElementById(id);
const td = (t) => (t && t.toDate) ? t.toDate() : (t ? new Date(t) : null);
const fmt = (t) => {
  const d = td(t);
  return (d && !isNaN(d)) ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};
const ago = (t) => {
  const d = td(t);
  if (!d || isNaN(d)) return '';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'Just now';
  if (s >= 604800) return fmt(t) || '';
  const [div, unit] = s < 3600 ? [60, 'm'] : s < 86400 ? [3600, 'h'] : [86400, 'd'];
  return `${Math.floor(s / div)}${unit} ago`;
};

const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const paras = (s) => s.trim() ? s.trim().split(/\n\s*\n/).filter(Boolean).length : 0;
const mins = (s) => Math.max(1, Math.round(words(s) / 200));
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const num = (n) => Number(n || 0).toLocaleString('en-IN');

const libsReady = () => typeof marked !== 'undefined' && typeof DOMPurify !== 'undefined';
const snippetCache = new Map();
const cleanSnippet = (md) => {
  if (!md) return '';
  if (snippetCache.has(md)) return snippetCache.get(md);
  if (!libsReady()) return String(md).replace(/[#*_`>\[\]()-]/g, ' ').replace(/\s+/g, ' ').trim();
  const html = DOMPurify.sanitize(marked.parse(String(md)));
  // DOMParser documents are inert: unlike a detached <div>, they never fetch images
  const text = (new DOMParser().parseFromString(html, 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim();
  snippetCache.set(md, text);
  return text;
};

const toast = (m, k = '', a = null) => {
  const d = document.createElement('div');
  d.className = 'toast ' + (k === 'error' ? 'error' : 'success');
  d.insertAdjacentHTML('afterbegin', icon(k === 'error' ? 'alert' : 'check-circle'));
  const s = document.createElement('span');
  s.textContent = m;
  d.append(s);
  if (a) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-action';
    b.textContent = a.label;
    b.onclick = () => { d.remove(); a.fn(); };
    d.append(b);
  }
  $('toast-container').append(d);
  setTimeout(() => d.remove(), a ? 8000 : 4000);
};

const dlg = $('dlg');
const ask = (o) => new Promise((res) => {
  const fs = o.fields ? o.fields : [];
  $('dt').textContent = o.title;
  $('dp').textContent = o.text ? o.text : '';
  $('dp').hidden = !o.text;
  $('df').innerHTML = fs.map((f) => `<input class="input" id="f-${f.id}" type="${f.type || 'text'}" placeholder="${esc(f.label)}" aria-label="${esc(f.label)}" value="${esc(f.value || '')}" autocomplete="off">`).join('');
  const y = $('dyes');
  y.innerHTML = o.ok ? o.ok : 'OK';
  y.className = 'btn btn-sm ' + (o.danger ? 'btn-danger' : 'btn-primary');
  dlg.onclose = () => {
    if (dlg.returnValue === 'ok') {
      res(Object.fromEntries(fs.map((f) => [f.id, $('f-' + f.id).value.trim()])));
    } else res(null);
  };
  dlg.returnValue = '';
  dlg.showModal();
});
$('dno').onclick = () => dlg.close();

const errMsg = (e) => {
  if (e && e.code === 'permission-denied') return 'Access denied. Check the Firestore rules.';
  return e && e.message ? e.message : 'Something went wrong.';
};

const view = (slug) => ({ label: 'View', fn: () => open(ESSAY_PATH + '/' + encodeURIComponent(slug), '_blank', 'noopener') });

const download = (filename, text, type) => {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/* ---------- multi-tag selector ---------- */
let availableTags = [...DEFAULT_TAGS];
let selectedTags = [DEFAULT_TAGS[0]];

function renderTagPills() {
  const box = $('tag-pills');
  box.innerHTML = availableTags.map((t) => {
    const on = selectedTags.includes(t);
    return `<button type="button" class="tag-pill ${on ? 'active' : ''}" aria-pressed="${on}" data-tag-pill="${esc(t)}">${esc(t)}</button>`;
  }).join('');
}

function setTagsSelection(tagsArr) {
  const clean = (Array.isArray(tagsArr) ? tagsArr : [tagsArr]).map((t) => String(t || '').trim()).filter(Boolean);
  clean.forEach((t) => { if (!availableTags.includes(t)) availableTags.push(t); });
  selectedTags = clean.length > 0 ? clean : [DEFAULT_TAGS[0]];
  renderTagPills();
}

$('tag-pills').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tag-pill]');
  if (!btn) return;
  const t = btn.dataset.tagPill;
  if (selectedTags.includes(t)) {
    if (selectedTags.length > 1) selectedTags = selectedTags.filter((x) => x !== t);
  } else {
    selectedTags.push(t);
  }
  renderTagPills();
  mark();
});

$('add-tag-btn').onclick = async () => {
  const r = await ask({ title: 'Add a custom topic', text: 'Enter a topic name for this essay.', ok: 'Add topic', fields: [{ id: 't', label: 'Topic name (for example, Anthropology)' }] });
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
const paintTheme = () => {
  const dark = root.classList.contains('dark-mode');
  themeBtn.setAttribute('aria-pressed', String(dark));
  const meta = $('theme-color-meta');
  if (meta) meta.setAttribute('content', dark ? '#111113' : '#FCE5CD');
};
themeBtn.onclick = () => {
  const dark = root.classList.toggle('dark-mode');
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) { /* private mode */ }
  paintTheme();
};
paintTheme();

const loginErr = { 'auth/too-many-requests': 'Too many attempts. Wait a minute.', 'auth/invalid-email': 'That email address is not valid.', 'auth/user-disabled': 'This account is disabled.' };
const badLogin = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'];

$('auth').onsubmit = async (e) => {
  e.preventDefault();
  const b = $('login'); const m = $('lerr');
  m.hidden = true; b.disabled = true; b.textContent = 'Logging in...';
  try {
    await signInWithEmailAndPassword(auth, $('email').value.trim(), $('pass').value);
  } catch (x) {
    m.textContent = loginErr[x.code] ? loginErr[x.code] : (badLogin.includes(x.code) ? 'Wrong email or password.' : 'Login failed.');
    m.hidden = false;
  } finally {
    b.disabled = false; b.textContent = 'Log in';
  }
};

$('eye').onclick = () => {
  const p = $('pass');
  const show = p.type === 'password';
  p.type = show ? 'text' : 'password';
  $('eye').innerHTML = icon(show ? 'eye-off' : 'eye');
  $('eye').setAttribute('aria-pressed', String(show));
  $('eye').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
};

$('forgot').onclick = async () => {
  const emailInput = $('email').value.trim();
  if (!emailInput) return toast('Enter your email first, then tap Forgot password.', 'error');
  try {
    await sendPasswordResetEmail(auth, emailInput);
    toast('Reset link sent to your inbox.');
  } catch (x) {
    toast(loginErr[x.code] ? loginErr[x.code] : 'Could not send the reset link.', 'error');
  }
};

$('logout').onclick = async () => {
  if (dirty) {
    const confirmation = await ask({ title: 'Log out?', text: 'Unsaved changes will be lost.', ok: 'Log out', danger: true });
    if (!confirmation) return;
  }
  signOut(auth);
};

/* ---------- tabs ---------- */
const TABS = ['studio', 'write', 'notes', 'msgs'];
const tabBtns = document.querySelectorAll('[data-tab]');
const showTab = (n) => {
  tabBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === n)));
  TABS.forEach((t) => { $('t-' + t).hidden = t !== n; });
  if (n === 'studio') renderStudio();
  if (n === 'write') resizeTa();
};
tabBtns.forEach((b) => { b.onclick = () => { showTab(b.dataset.tab); window.scrollTo({ top: 0 }); }; });

/* ---------- editor ---------- */
const ta = $('content');
const pv = $('preview');
let cur = null, dirty = false, timer, previewTimer;

const isSplit = () => $('workspace').classList.contains('split');

const resizeTa = () => {
  if (isSplit()) { ta.style.height = ''; return; }
  const scrollPos = window.scrollY;
  ta.style.height = 'auto';
  ta.style.height = Math.max(520, ta.scrollHeight + 4) + 'px';
  window.scrollTo({ top: scrollPos, behavior: 'instant' });
};
ta.addEventListener('input', resizeTa);

const setPreviewButton = (label, ico) => { $('prev').innerHTML = `${icon(ico)}<span>${label}</span>`; };

window.addEventListener('resize', () => {
  if (!pv.hidden) {
    const w = $('workspace');
    if (window.innerWidth >= 900) {
      ta.hidden = false;
      w.classList.add('split');
      setPreviewButton('Close', 'eye-off');
    } else {
      ta.hidden = true;
      w.classList.remove('split');
      setPreviewButton('Edit', 'edit');
    }
  }
  resizeTa();
});

// Proportional scroll sync in split preview
ta.addEventListener('scroll', () => {
  if (pv.hidden || !isSplit()) return;
  const maxTa = ta.scrollHeight - ta.clientHeight;
  const maxPv = pv.scrollHeight - pv.clientHeight;
  if (maxTa > 0 && maxPv > 0) pv.scrollTop = (ta.scrollTop / maxTa) * maxPv;
});

// Live outline of ## and ### headings for quick cursor jumping
function updateOutlineMenu() {
  const menu = $('outline-menu');
  const lines = ta.value.split('\n');
  let pos = 0;
  const items = [];
  lines.forEach((line) => {
    const m = line.match(/^(#{2,3})\s+(.+)$/);
    if (m) items.push({ level: m[1].length, text: m[2].trim(), index: pos });
    pos += line.length + 1;
  });
  if (items.length === 0) {
    menu.innerHTML = '<div class="outline-empty">Add ## headings to build an outline</div>';
    return;
  }
  menu.innerHTML = items.map((it) =>
    `<button type="button" class="${it.level === 3 ? 'h3-item' : ''}" data-jump="${it.index}">${esc(it.text)}</button>`
  ).join('');
}

// The menu floats above the toolbar's scroll area, so place it by hand: under its button,
// or above it when there is more room there (the toolbar can sit low on a short screen)
$('outline-dropdown').addEventListener('toggle', () => {
  const dd = $('outline-dropdown');
  if (!dd.open) return;
  const r = dd.querySelector('summary').getBoundingClientRect();
  const m = $('outline-menu');
  const below = window.innerHeight - r.bottom - 16;
  const above = r.top - 16;
  const placeBelow = below >= Math.min(240, above);
  const room = Math.max(120, (placeBelow ? below : above) - 8);
  m.style.maxHeight = `${Math.min(room, window.innerHeight * 0.6)}px`;
  const height = m.offsetHeight;
  m.style.top = `${Math.round(placeBelow ? r.bottom + 8 : Math.max(8, r.top - 8 - height))}px`;
  m.style.left = `${Math.round(Math.max(16, Math.min(r.left, window.innerWidth - m.offsetWidth - 16)))}px`;
});

$('outline-menu').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-jump]');
  if (!btn) return;
  const idx = parseInt(btn.dataset.jump, 10);
  $('outline-dropdown').removeAttribute('open');
  ta.focus();
  ta.setSelectionRange(idx, idx);
  const ratio = idx / Math.max(1, ta.value.length);
  if (isSplit()) {
    ta.scrollTop = ratio * ta.scrollHeight;
  } else {
    const rect = ta.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + rect.top + (ratio * ta.scrollHeight) - 160, behavior: 'smooth' });
  }
});

// The preview uses the same typography as the public essay pages
const updatePreview = () => {
  if (pv.hidden) return;
  if (!libsReady()) { pv.innerHTML = '<p class="muted">The preview library could not be loaded. Check your connection and reload.</p>'; return; }
  const d = formData();
  const displayTitle = d.title ? d.title : 'Untitled essay';
  const displayContent = ta.value ? ta.value : '*Start writing to see your live preview.*';
  const tagsHTML = d.tags.length ? `<div class="article-tags-row">${d.tags.map((t) => `<span class="article-tag">${esc(t)}</span>`).join('')}</div>` : '';
  const body = wrapTables(DOMPurify.sanitize(marked.parse(displayContent)));
  pv.innerHTML = `${tagsHTML}<h1 class="article-title">${esc(displayTitle)}</h1><div class="note-body">${body}</div>`;
  if (typeof hljs !== 'undefined') pv.querySelectorAll('pre code').forEach((b) => hljs.highlightElement(b));
};

const count = () => {
  const w = words(ta.value);
  const p = paras(ta.value);
  $('count').textContent = `${plural(w, 'word')}, ${plural(p, 'paragraph')}, ${mins(ta.value)} min read`;
};

/* How the link will look when shared (title, summary and address as a reader will see them) */
const updateLinkPreview = () => {
  if (!$('linkprev').open) return;
  const d = formData();
  const slug = slugify(d.slug) || slugify(d.title) || 'essay';
  $('sc-domain').textContent = new URL(SITE.url).hostname;
  $('sc-title').textContent = d.title || 'Untitled essay';
  const auto = makeExcerpt(cleanSnippet(d.content), 158);
  $('sc-desc').textContent = d.excerpt ? makeExcerpt(d.excerpt, 158) : (auto || 'Your summary appears here.');
  $('sc-url').textContent = `${SITE.url}${ESSAY_PATH}/${slug}`;
};
$('linkprev').addEventListener('toggle', updateLinkPreview);

const wipeLocal = () => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };

const mark = () => {
  dirty = true;
  count();
  updateOutlineMenu();
  $('auto').textContent = 'Unsaved changes';
  resizeTa();
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => { updatePreview(); updateLinkPreview(); }, 220);
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (cur) return;
    const d = formData();
    try {
      if (d.title || d.content) {
        localStorage.setItem(KEY, JSON.stringify(d));
        const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        $('auto').textContent = `Autosaved on this device at ${nowStr}`;
      } else {
        wipeLocal();
        $('auto').textContent = '';
      }
    } catch (e) { /* ignore */ }
  }, 500);
};

['title', 'content', 'excerpt'].forEach((id) => { $(id).addEventListener('input', mark); });
$('title').addEventListener('input', () => { if (!slugTouched) $('slug').value = slugify($('title').value); });
$('slug').addEventListener('input', () => { slugTouched = true; mark(); });
$('title').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ta.focus(); }
});

function restoreLocal() {
  if (dirty || cur) return;
  try {
    const rawData = localStorage.getItem(KEY);
    if (!rawData) return;
    const d = JSON.parse(rawData);
    if (!d || (!d.title && !d.content)) return;
    $('title').value = d.title ? d.title : '';
    ta.value = d.content ? d.content : '';
    setTagsSelection(d.tags && d.tags.length ? d.tags : (d.tag ? [d.tag] : [DEFAULT_TAGS[0]]));
    $('excerpt').value = d.excerpt || '';
    slugTouched = !!d.slug; $('slug').value = d.slug || slugify(d.title || '');
    dirty = true; count(); updateOutlineMenu(); resizeTa();
    toast('Restored your unsaved local draft.');
    showTab('write');
  } catch (e) { /* ignore */ }
}
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

const wrap = (m) => {
  const parts = m.split('|');
  const s = ta.selectionStart; const x = ta.selectionEnd;
  let text = ta.value.slice(s, x); if (!text) text = 'text';
  ta.setRangeText(parts[0] + text + parts[1], s, x, 'select');
  ta.focus(); mark();
};

$('tool').onclick = (e) => {
  const btn = e.target.closest('button[data-md]');
  if (btn) wrap(btn.dataset.md);
};

$('hr-btn').onclick = () => {
  ta.setRangeText('\n\n---\n\n', ta.selectionStart, ta.selectionEnd, 'end');
  ta.focus(); mark();
};

// Smart paste: pasting a URL while text is selected turns it into [text](url)
ta.addEventListener('paste', (e) => {
  const s = ta.selectionStart, x = ta.selectionEnd;
  if (s === x) return;
  const clip = (e.clipboardData || window.clipboardData).getData('text').trim();
  if (/^https?:\/\/\S+$/i.test(clip)) {
    e.preventDefault();
    const sel = ta.value.slice(s, x);
    ta.setRangeText(`[${sel}](${clip})`, s, x, 'end');
    mark();
  }
});

const SHORT = { b: '**|**', i: '*|*', k: '[|](https://)' };
ta.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') { e.preventDefault(); return wrap('  |'); }
  const k = e.key ? e.key.toLowerCase() : '';
  if ((e.ctrlKey || e.metaKey) && SHORT[k]) { e.preventDefault(); return wrap(SHORT[k]); }

  if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || ta.selectionStart !== ta.selectionEnd) return;
  const p = ta.selectionStart, ls = ta.value.lastIndexOf('\n', p - 1) + 1;
  const mMatch = ta.value.slice(ls, p).match(/^(\s*)(?:([-*])|(\d+)\.)\s+(.*)$/);
  if (!mMatch) return;
  e.preventDefault();
  if (mMatch[4]) {
    const bullet = mMatch[2] ? mMatch[2] : (parseInt(mMatch[3], 10) + 1) + '.';
    ta.setRangeText('\n' + mMatch[1] + bullet + ' ', p, p, 'end');
  } else ta.setRangeText('', ls, p, 'end');
  mark();
});

// Image by address (the free Firebase plan has no file storage)
$('img').onclick = async () => {
  const r = await ask({ title: 'Insert image', text: 'Paste a web address, or a path on your site such as /images/x.jpg.', ok: 'Insert', fields: [{ id: 'u', label: 'Image address' }, { id: 'a', label: 'Alt description' }] });
  if (!r) return;
  const url = r.u ? r.u.replace(/\s/g, '%20') : '';
  if (!/^(https:\/\/|\/)/.test(url)) return toast('The address must start with https:// or /', 'error');
  ta.setRangeText(`\n\n![${r.a ? r.a : 'image'}](${url})\n\n`, ta.selectionStart, ta.selectionEnd, 'end');
  ta.focus(); mark();
};

// Zen + split preview
const toggleZen = (forceState) => {
  const isZen = typeof forceState === 'boolean' ? document.body.classList.toggle('zen-mode', forceState) : document.body.classList.toggle('zen-mode');
  $('zen').innerHTML = `${icon(isZen ? 'minimize' : 'maximize')}<span>${isZen ? 'Exit Zen' : 'Zen'}</span>`;
  setTimeout(resizeTa, 200);
};
$('zen').onclick = () => toggleZen();

$('prev').onclick = () => {
  const w = $('workspace');
  const isDesktop = window.innerWidth >= 900;
  pv.hidden = !pv.hidden;
  if (isDesktop) {
    ta.hidden = false;
    if (pv.hidden) { w.classList.remove('split'); setPreviewButton('Preview', 'columns'); }
    else { w.classList.add('split'); setPreviewButton('Close', 'eye-off'); }
  } else {
    ta.hidden = !pv.hidden; w.classList.remove('split');
    if (pv.hidden) setPreviewButton('Preview', 'eye'); else setPreviewButton('Edit', 'edit');
  }
  resizeTa();
  if (!pv.hidden) updatePreview();
};

// Reading font or monospace in the editor (remembered on this device)
const setMono = (on) => {
  $('workspace').dataset.mono = on ? '1' : '0';
  $('font-toggle').setAttribute('aria-pressed', String(on));
  try { localStorage.setItem('admin-mono', on ? '1' : '0'); } catch (e) { /* ignore */ }
  resizeTa();
};
$('font-toggle').onclick = () => setMono($('workspace').dataset.mono !== '1');
try { setMono(localStorage.getItem('admin-mono') === '1'); } catch (e) { setMono(false); }

$('tbl').onclick = () => { ta.setRangeText('\n\n| Column 1 | Column 2 |\n| --- | --- |\n| Point | Analysis |\n\n', ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); mark(); };

$('imp').onclick = () => $('mdfile').click();
$('mdfile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    let t = await f.text();
    const h = t.match(/^#[ \t]+(.+)\r?\n+/);
    if (h && !$('title').value.trim()) {
      $('title').value = h[1].trim();
      if (!slugTouched) $('slug').value = slugify($('title').value);
      t = t.slice(h[0].length);
    }
    ta.value = t; mark(); resizeTa(); toast('Markdown loaded.');
  } catch (err) { toast('Could not read that file.', 'error'); }
};

$('exp').onclick = () => {
  const d = formData();
  const title = d.title ? d.title : 'Untitled draft';
  let text = `# ${title}\n`;
  if (d.tags.length > 0) text += `Tags: ${d.tags.join(', ')}\n`;
  text += `\n${d.content}`;
  download(`${title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.md`, text, 'text/markdown');
};

const formData = () => {
  const tags = selectedTags.length ? [...selectedTags] : [DEFAULT_TAGS[0]];
  return { title: $('title').value.trim(), content: ta.value, tag: tags[0], tags, slug: $('slug').value.trim(), excerpt: $('excerpt').value.trim() };
};

const editing = (coll, id, titleStr) => {
  cur = { coll, id }; $('editing').hidden = false;
  $('editing-label').innerHTML = `${icon('edit')} Editing ${coll === 'notes' ? 'published essay' : 'draft'}: <strong>${esc(titleStr)}</strong>`;
  $('pub').innerHTML = coll === 'notes' ? `${icon('refresh')} Update essay` : `${icon('send')} Publish`;
  $('draft').hidden = coll === 'notes';
};

function reset() {
  cur = null; dirty = false; clearTimeout(timer); wipeLocal();
  pv.hidden = true; ta.hidden = false; $('workspace').classList.remove('split'); setPreviewButton('Preview', 'columns');
  $('title').value = ''; ta.value = ''; setTagsSelection([DEFAULT_TAGS[0]]); $('auto').textContent = '';
  $('slug').value = ''; $('excerpt').value = ''; slugTouched = false;
  $('editing').hidden = true; $('pub').innerHTML = `${icon('send')} Publish`; $('draft').hidden = false;
  count(); updateOutlineMenu(); resizeTa(); updateLinkPreview();
}

$('clear-btn').onclick = async () => {
  if (dirty || $('title').value || ta.value) {
    const c = await ask({ title: 'Clear the editor?', text: 'The text in the editor will be cleared.', ok: 'Clear', danger: true });
    if (!c) return;
  }
  reset();
};

$('cancel-edit').onclick = async () => {
  if (dirty) { const c = await ask({ title: 'Discard edits?', text: 'Your changes will be lost.', ok: 'Discard', danger: true }); if (!c) return; }
  reset();
};

// Every essay and draft needs a link nobody else uses.
// The address a published essay really has: the same rule the site build uses (older essays keep the clean slug)
let effMap = new Map();
const slugFor = (n, coll) => coll === 'drafts' ? (slugify(n.slug) || baseSlug(n)) : (effMap.get(n.id) || baseSlug(n));

function uniqueSlug(wanted, exceptId) {
  const used = new Set(['index']);
  data.notes.forEach((n) => { if (n.id !== exceptId) used.add(slugFor(n, 'notes')); });
  data.drafts.forEach((n) => { if (n.id !== exceptId && slugify(n.slug)) used.add(slugify(n.slug)); });
  let s = wanted, i = 2;
  while (used.has(s)) s = `${wanted}-${i++}`;
  return s;
}

async function save(kind) {
  if ($('pub').disabled) return;
  const d = formData(); d.content = d.content.trim();
  if (!d.title || !d.content) return toast('Add a title and some text first.', 'error');

  const wanted = slugify(d.slug) || slugify(d.title) || 'essay';
  d.slug = uniqueSlug(wanted, cur ? cur.id : null);
  $('slug').value = d.slug;
  if (d.slug !== wanted) toast(`That link was already used, so this one is ${ESSAY_PATH}/${d.slug}`);

  const btns = [$('pub'), $('draft')]; btns.forEach((b) => { b.disabled = true; });
  try {
    const t = serverTimestamp();
    if (kind === 'draft') {
      let id = (cur && cur.coll === 'drafts') ? cur.id : null;
      if (id) await updateDoc(doc(db, 'drafts', id), { ...d, updatedAt: t });
      else { const ref = await addDoc(collection(db, 'drafts'), { ...d, updatedAt: t }); id = ref.id; }
      dirty = false; clearTimeout(timer); wipeLocal(); $('auto').textContent = 'Saved to Drafts';
      editing('drafts', id, d.title); toast('Draft saved.');
    } else {
      if (cur && cur.coll === 'notes') {
        // Update in place. If the link changed, remember the old one so old links keep working.
        const old = data.notes.find((x) => x.id === cur.id);
        const patch = { ...d, updatedAt: t };
        const oldSlug = old ? slugFor(old, 'notes') : '';
        if (oldSlug && oldSlug !== d.slug) patch.previousSlugs = arrayUnion(oldSlug);
        await updateDoc(doc(db, 'notes', cur.id), patch);
        toast('Essay updated.', '', view(d.slug));
      } else if (cur && cur.coll === 'drafts') {
        // Publish a draft under the SAME id, and keep its original date if it was published before
        const draft = data.drafts.find((x) => x.id === cur.id) || {};
        const carry = { ...draft }; delete carry.id;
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
  finally { btns.forEach((b) => { b.disabled = false; }); }
}

$('pub').onclick = () => save('pub');
$('draft').onclick = () => save('draft');

/* ---------- notes + drafts list ---------- */
const data = { drafts: [], notes: [] };
const fail = {};

async function loadNotes() {
  const r = await Promise.allSettled([
    getDocs(query(collection(db, 'drafts'), orderBy('updatedAt', 'desc'))),
    getDocs(query(collection(db, 'notes'), orderBy('createdAt', 'desc'))),
  ]);
  ['drafts', 'notes'].forEach((c, i) => {
    if (r[i].status === 'rejected') { fail[c] = errMsg(r[i].reason); data[c] = []; }
    else { fail[c] = ''; data[c] = r[i].value.docs.map((s) => { const d = s.data(); d.id = s.id; return d; }); }
  });
  effMap = assignSlugs(data.notes);
  renderLists();
  renderStudio();
}

const menuBtn = (act, ico, label, attrs = '', cls = '') =>
  `<button type="button" class="${cls}" data-act="${act}" ${attrs}>${icon(ico)}<span>${label}</span></button>`;

const row = (n, c) => {
  const id = esc(n.id); const isNote = c === 'notes';
  const whenStr = isNote ? fmt(n.createdAt) : ('Edited ' + (ago(n.updatedAt) || 'just now'));
  const plain = cleanSnippet(n.content || '');
  const chips = tagsOf(n).map((t) => `<span class="chip">${esc(t)}</span>`).join('');
  const attrs = `data-coll="${c}" data-id="${id}"`;
  const menu = isNote
    ? `${menuBtn('link', 'link', 'Copy link', attrs)}${menuBtn('clone', 'copy', 'Duplicate to draft', attrs)}${menuBtn('unpub', 'eye-off', 'Unpublish', attrs)}${menuBtn('del', 'trash', 'Delete essay', attrs, 'danger')}`
    : `${menuBtn('clone', 'copy', 'Duplicate draft', attrs)}${menuBtn('del', 'trash', 'Delete draft', attrs, 'danger')}`;
  const live = isNote
    ? `<a class="icon-btn" href="${ESSAY_PATH}/${encodeURIComponent(slugFor(n, 'notes'))}" target="_blank" rel="noopener" title="View live" aria-label="View live">${icon('external')}</a>`
    : '';
  return `<article class="item ${isNote ? '' : 'is-draft'}">
    <div class="item-main">
      <h3 class="item-title">${esc(n.title || 'Untitled')}</h3>
      <p class="item-preview">${esc(plain)}</p>
      <div class="item-meta">${chips}<span class="meta">${esc(whenStr)}, ${mins(n.content || '')} min read</span></div>
    </div>
    <div class="item-acts">
      <button type="button" class="icon-btn" data-act="edit" ${attrs} title="Edit" aria-label="Edit">${icon('pen')}</button>
      ${live}
      <details class="dropdown">
        <summary class="icon-btn" title="More options" aria-label="More options">${icon('more')}</summary>
        <div class="dropdown-menu">${menu}</div>
      </details>
    </div>
  </article>`;
};

const emptyBlock = (ico, text) => `<div class="empty">${icon(ico)}<p>${esc(text)}</p></div>`;

function renderLists() {
  const q = $('q').value ? $('q').value.trim().toLowerCase() : '';
  const tf = $('tf').value;
  const allUniqueTags = [...new Set(data.drafts.flatMap(tagsOf).concat(data.notes.flatMap(tagsOf)))].sort();

  allUniqueTags.forEach((t) => { if (!availableTags.includes(t)) availableTags.push(t); });
  renderTagPills();

  $('tf').innerHTML = '<option value="">All topics</option>' + allUniqueTags.map((t) => `<option>${esc(t)}</option>`).join('');
  $('tf').value = allUniqueTags.includes(tf) ? tf : '';

  const active = Boolean(q || $('tf').value);

  ['drafts', 'notes'].forEach((c) => {
    const box = $(c === 'notes' ? 'published' : 'drafts');
    const list = data[c].filter((n) => {
      const matchQ = q ? [n.title, n.content, tagsOf(n).join(' ')].join(' ').toLowerCase().includes(q) : true;
      const matchTf = $('tf').value ? tagsOf(n).includes($('tf').value) : true;
      return matchQ && matchTf;
    });

    if (fail[c]) box.innerHTML = emptyBlock('alert', fail[c]);
    else if (list.length > 0) box.innerHTML = list.map((n) => row(n, c)).join('');
    else box.innerHTML = emptyBlock('folder', active ? 'No matches found.' : (c === 'drafts' ? 'No drafts pending.' : 'No essays published yet.'));
  });

  $('dcount').textContent = data.drafts.length ? `(${data.drafts.length})` : '';
  $('pcount').textContent = data.notes.length ? `(${data.notes.length})` : '';
  document.querySelectorAll('[data-count="notes"]').forEach((b) => { b.hidden = data.notes.length === 0; b.textContent = data.notes.length; });
}

$('q').oninput = renderLists;
$('tf').onchange = renderLists;

/* ---------- one-click deploy (GitHub Actions) ----------
   The public site (essay pages, sitemap, RSS) is rebuilt by a GitHub Action. The Deploy button, and
   the automatic run after publishing, ask GitHub to start it. The repository name and token
   are stored in THIS browser only (localStorage); they are never written to Firestore or the site. */
const DEP = { repo: 'deploy-repo', token: 'deploy-token', auto: 'deploy-auto', workflow: 'firebase-hosting-merge.yml' };
const dget = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const dset = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* ignore */ } };
const REPO_RE = /^[\w.-]+\/[\w.-]+$/;
const deployReady = () => REPO_RE.test(dget(DEP.repo)) && dget(DEP.token).length > 20;
const ghHeaders = () => ({ 'Accept': 'application/vnd.github+json', 'Authorization': `Bearer ${dget(DEP.token)}` });

let pollTimer = 0, polls = 0;

function paintDeploy(state, run) {
  const chip = $('deploy-chip');
  const line = $('deploy-line');
  if (!state) { chip.hidden = true; line.textContent = 'Deploy status appears here once one-click deploy is set up.'; return; }
  const when = run ? ago(run.updated_at || run.created_at) : '';
  const link = run ? run.html_url : `https://github.com/${dget(DEP.repo)}/actions`;
  const T = {
    building: { cls: 'is-building', ico: '', text: 'Deploying', long: 'A deploy is running. The public site updates in about two minutes.' },
    live: { cls: 'is-live', ico: 'check-circle', text: 'Site live', long: `The last deploy finished${when ? ' ' + when : ''}. The public site is up to date.` },
    failed: { cls: 'is-failed', ico: 'alert', text: 'Deploy failed', long: `The last deploy failed${when ? ' ' + when : ''}. Open the run on GitHub to see why.` },
    unknown: { cls: '', ico: 'info', text: 'Deploy status', long: 'Could not read the deploy status. The token may lack the "Actions: Read" permission.' },
  }[state];
  chip.hidden = false;
  chip.className = `deploy-chip ${T.cls}`;
  chip.innerHTML = `<a href="${esc(link)}" target="_blank" rel="noopener" title="${esc(T.long)}">${T.ico ? icon(T.ico) : '<span class="dot" aria-hidden="true"></span>'}<span>${T.text}</span></a>`;
  line.textContent = T.long;
}

async function refreshDeployStatus() {
  clearTimeout(pollTimer);
  if (!deployReady()) { paintDeploy(null); return; }
  try {
    const res = await fetch(`https://api.github.com/repos/${dget(DEP.repo)}/actions/workflows/${DEP.workflow}/runs?per_page=1`, { headers: ghHeaders() });
    if (!res.ok) { paintDeploy('unknown'); return; }
    const j = await res.json();
    const run = j.workflow_runs && j.workflow_runs[0];
    if (!run) { paintDeploy(null); return; }
    if (run.status !== 'completed') {
      paintDeploy('building', run);
      if (++polls < 45) pollTimer = setTimeout(refreshDeployStatus, 8000);
    } else {
      polls = 0;
      paintDeploy(run.conclusion === 'success' ? 'live' : 'failed', run);
    }
  } catch (e) { paintDeploy('unknown'); }
}

async function triggerDeploy(quiet) {
  if (!deployReady()) { if (!quiet) toast('Set up one-click deploy first (the sliders icon).', 'error'); return false; }
  const repo = dget(DEP.repo);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${DEP.workflow}/dispatches`, {
      method: 'POST',
      headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main' }),
    });
    if (res.status === 204) {
      toast('Deploy started. The public site updates in about 2 minutes.', '', { label: 'Watch', fn: () => open(`https://github.com/${repo}/actions`, '_blank', 'noopener') });
      polls = 0;
      paintDeploy('building');
      setTimeout(refreshDeployStatus, 5000);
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
      { id: 'auto', label: 'Deploy automatically after publishing? (yes or no)', value: dget(DEP.auto) || 'yes' },
    ],
  });
  if (!r) return;
  if (!r.repo) { dset(DEP.repo, ''); dset(DEP.token, ''); dset(DEP.auto, ''); toast('One-click deploy removed.'); refreshDeployStatus(); return; }
  if (!REPO_RE.test(r.repo)) return toast('The repository must look like owner/name.', 'error');
  dset(DEP.repo, r.repo);
  if (r.token) dset(DEP.token, r.token);
  dset(DEP.auto, /^n/i.test(r.auto) ? 'no' : 'yes');
  toast(deployReady() ? 'Saved. Use "Deploy site" to try it.' : 'Saved, but a token is still needed.');
  refreshDeployStatus();
}

$('deploy-cfg').onclick = configureDeploy;
const deployNow = async () => {
  if (!deployReady()) { await configureDeploy(); if (!deployReady()) return; }
  triggerDeploy(false);
};
$('deploy-btn').onclick = deployNow;

/* ---------- backup: everything in one file ---------- */
const plainVal = (v) => {
  if (v && typeof v.toDate === 'function') return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(plainVal);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plainVal(x)]));
  return v;
};

async function backupAll() {
  toast('Preparing your backup...');
  try {
    const out = {};
    for (const c of ['notes', 'drafts', 'messages']) {
      const snap = await getDocs(collection(db, c));
      out[c] = snap.docs.map((s) => ({ id: s.id, ...plainVal(s.data()) }));
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const payload = { exportedAt: new Date().toISOString(), site: SITE.url, counts: { notes: out.notes.length, drafts: out.drafts.length, messages: out.messages.length }, ...out };
    download(`sharath-site-backup-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json');
    toast(`Backup saved: ${plural(out.notes.length, 'essay')}, ${plural(out.drafts.length, 'draft')}, ${plural(out.messages.length, 'message')}.`);
  } catch (e) { toast(errMsg(e), 'error'); }
}
$('backup-btn').onclick = backupAll;

/* ---------- messages inbox ---------- */
let msgs = [], onlyUnread = false, msgQuery = '', msgsLoadedAt = 0;

const unreadCount = () => msgs.filter((m) => !m.read).length;

function paintUnread() {
  const un = unreadCount();
  document.querySelectorAll('[data-count="unread"]').forEach((b) => { b.hidden = un === 0; b.textContent = un; });
  $('readall').hidden = un === 0;
  document.title = (un > 0 ? `(${un}) ` : '') + 'Studio | Sharath Kumar Gunti';
}

function renderMsgs() {
  paintUnread();
  const q = msgQuery.trim().toLowerCase();
  const shown = msgs.filter((m) => (onlyUnread ? !m.read : true) && (!q || `${m.name} ${m.message}`.toLowerCase().includes(q)));

  if (shown.length > 0) {
    $('msgs').innerHTML = shown.map((m) => {
      const dObj = td(m.timestamp);
      return `<article class="msg ${m.read ? '' : 'unread'}">
        <div class="msg-head">
          <h3 class="msg-name">${m.read ? '' : '<span class="dot" aria-label="Unread"></span>'}${esc(m.name)}</h3>
          <span class="meta" title="${dObj ? esc(dObj.toLocaleString('en-IN')) : ''}">${esc(ago(m.timestamp))}</span>
        </div>
        <p class="msg-body">${esc(m.message)}</p>
        <div class="msg-acts">
          <button type="button" class="btn btn-ghost btn-sm" data-act="read" data-id="${esc(m.id)}" data-v="${m.read ? '0' : '1'}">${icon(m.read ? 'mail' : 'check')} ${m.read ? 'Mark unread' : 'Mark read'}</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="mcopy" data-id="${esc(m.id)}">${icon('copy')} Copy</button>
          <button type="button" class="btn btn-ghost btn-sm danger" data-act="mdel" data-id="${esc(m.id)}">${icon('trash')} Delete</button>
        </div>
      </article>`;
    }).join('');
    if (msgs.length >= 100) $('msgs').insertAdjacentHTML('beforeend', '<p class="meta center">Showing the latest 100 messages.</p>');
  } else {
    $('msgs').innerHTML = emptyBlock('inbox', msgQuery ? 'No messages match your search.' : (onlyUnread ? 'You are all caught up.' : 'The inbox is empty.'));
  }
}

async function loadMsgs() {
  try {
    const s = await getDocs(query(collection(db, 'messages'), orderBy('timestamp', 'desc'), limit(100)));
    msgs = s.docs.map((d) => { const m = d.data(); m.id = d.id; return m; });
    msgsLoadedAt = Date.now();
    renderMsgs();
    renderStudio();
  } catch (e) { $('msgs').innerHTML = emptyBlock('alert', errMsg(e)); }
}

$('readall').onclick = async () => {
  const unread = msgs.filter((m) => !m.read);
  if (!unread.length) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((m) => batch.update(doc(db, 'messages', m.id), { read: true }));
    await batch.commit();
    loadMsgs();
  } catch (e) { toast(errMsg(e), 'error'); }
};
$('unonly').onclick = () => {
  onlyUnread = !onlyUnread;
  $('unonly').setAttribute('aria-pressed', String(onlyUnread));
  renderMsgs();
};
$('mq').oninput = () => { msgQuery = $('mq').value; renderMsgs(); };
$('refresh').onclick = loadMsgs;
addEventListener('visibilitychange', () => { if (!document.hidden && auth.currentUser && Date.now() - msgsLoadedAt > 60000) loadMsgs(); });

$('msg-export').onclick = () => {
  if (!msgs.length) return toast('There are no messages to export.', 'error');
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [['Date', 'Name', 'Message', 'Read'].map(cell).join(',')].concat(
    msgs.map((m) => { const d = td(m.timestamp); return [d && !isNaN(d) ? d.toISOString() : '', m.name, m.message, m.read ? 'yes' : 'no'].map(cell).join(','); })
  );
  download(`messages-${new Date().toISOString().slice(0, 10)}.csv`, '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
};

/* ---------- studio overview ---------- */
const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? 'Still up?' : h < 12 ? 'Good morning.' : h < 17 ? 'Good afternoon.' : 'Good evening.';
};

function renderStudio() {
  if ($('t-studio').hidden && !data.notes.length && !data.drafts.length) return;
  $('greet').textContent = greeting();
  const un = unreadCount();
  const totalWords = data.notes.reduce((sum, n) => sum + words(n.content || ''), 0);
  $('fig-pub').textContent = num(data.notes.length);
  $('fig-drafts').textContent = num(data.drafts.length);
  $('fig-unread').textContent = num(un);
  $('fig-words').textContent = num(totalWords);
  $('studio-sub').textContent = un
    ? `You have ${plural(un, 'unread message')}.`
    : (data.notes.length ? `${plural(data.notes.length, 'essay')} published. Nothing waiting in the inbox.` : 'Your first essay starts on the Write tab.');

  const editorHasText = dirty || $('title').value.trim() || ta.value.trim();
  const draft = data.drafts[0];
  let cont;
  if (editorHasText) {
    const t = $('title').value.trim() || 'Untitled essay';
    cont = `<h3 class="continue-title">${esc(t)}</h3><p class="muted">${cur ? 'Open in the editor now.' : 'Unsaved text is waiting in the editor.'}</p>
      <button type="button" class="btn btn-primary btn-sm" data-do="write">${icon('pen')} Back to the editor</button>`;
  } else if (draft) {
    cont = `<h3 class="continue-title">${esc(draft.title || 'Untitled')}</h3>
      <p class="muted">Edited ${esc(ago(draft.updatedAt) || 'just now')}, ${plural(words(draft.content || ''), 'word')}.</p>
      <button type="button" class="btn btn-primary btn-sm" data-act="edit" data-coll="drafts" data-id="${esc(draft.id)}">${icon('pen')} Continue</button>`;
  } else {
    cont = `<p class="muted">No drafts waiting. Start something new.</p>
      <button type="button" class="btn btn-primary btn-sm" data-do="new">${icon('plus')} New essay</button>`;
  }
  $('continue-body').innerHTML = cont;

  const latest = msgs.slice(0, 3);
  $('latest-msgs').innerHTML = latest.length
    ? `<ul class="mini-msgs">${latest.map((m) => `<li><button type="button" data-do="inbox"><span class="mini-name">${m.read ? '' : '<span class="dot" aria-label="Unread"></span>'}${esc(m.name)}</span><span class="mini-text">${esc(makeExcerpt(m.message, 90))}</span><span class="meta">${esc(ago(m.timestamp))}</span></button></li>`).join('')}</ul>`
    : '<p class="muted">No messages yet.</p>';
}

/* ---------- opening an essay in the editor ---------- */
async function editItem(coll, id) {
  const n = data[coll].find((x) => x.id === id); if (!n) return;
  if (dirty) { const c = await ask({ title: 'Replace the editor?', text: 'Unsaved edits will be lost.', ok: 'Replace', danger: true }); if (!c) return; }
  reset();
  $('title').value = n.title || '';
  ta.value = n.content || '';
  setTagsSelection(tagsOf(n));
  $('excerpt').value = n.excerpt || '';
  $('slug').value = slugFor(n, coll); slugTouched = true;
  editing(coll, id, n.title || 'Untitled');
  count(); updateOutlineMenu(); showTab('write');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  resizeTa(); updateLinkPreview();
}

async function newEssay() {
  if (dirty) { const c = await ask({ title: 'Start a new essay?', text: 'Unsaved edits in the editor will be lost.', ok: 'Start new', danger: true }); if (!c) return; }
  reset();
  showTab('write');
  window.scrollTo({ top: 0 });
  $('title').focus();
}

/* ---------- list actions ---------- */
document.addEventListener('click', async (e) => {
  document.querySelectorAll('.dropdown[open], .outline-dropdown[open]').forEach((d) => {
    if (!d.contains(e.target)) d.removeAttribute('open');
  });

  const doBtn = e.target.closest('[data-do]');
  if (doBtn) {
    const what = doBtn.dataset.do;
    if (what === 'new') newEssay();
    else if (what === 'write') { showTab('write'); window.scrollTo({ top: 0 }); }
    else if (what === 'inbox') { showTab('msgs'); window.scrollTo({ top: 0 }); }
    else if (what === 'deploy') deployNow();
    else if (what === 'backup') backupAll();
    else if (what === 'keys') $('keys').showModal();
    return;
  }

  const b = e.target.closest('[data-act]'); if (!b) return;
  const dropdownParent = b.closest('.dropdown');
  if (dropdownParent) dropdownParent.removeAttribute('open');

  const act = b.dataset.act, coll = b.dataset.coll, id = b.dataset.id;
  try {
    if (act === 'edit') {
      await editItem(coll, id);
    } else if (act === 'clone') {
      const n = data[coll].find((x) => x.id === id); if (!n) return;
      const cloneObj = {
        title: `${n.title || 'Untitled'} (Copy)`,
        content: n.content || '',
        tag: tagsOf(n)[0] || DEFAULT_TAGS[0],
        tags: tagsOf(n),
        updatedAt: serverTimestamp(),
      };
      await addDoc(collection(db, 'drafts'), cloneObj);
      toast('Copied to Drafts.');
      loadNotes();
    } else if (act === 'del') {
      const n = data[coll].find((x) => x.id === id); if (!n) return;
      const c = await ask({ title: coll === 'notes' ? 'Delete published essay?' : 'Delete draft?', text: coll === 'notes' ? 'It will be removed from your public site.' : '', ok: 'Delete', danger: true });
      if (!c) return;
      await deleteDoc(doc(db, coll, id)); if (cur && cur.id === id) reset();
      if (coll === 'notes') autoDeploy();
      const saved = Object.assign({}, n); delete saved.id;
      toast('Deleted.', '', { label: 'Undo', fn: async () => { try { await setDoc(doc(db, coll, id), saved); toast('Restored.'); loadNotes(); if (coll === 'notes') autoDeploy(); } catch (x) { toast(errMsg(x), 'error'); } } });
      loadNotes();
    } else if (act === 'unpub') {
      const n = data.notes.find((x) => x.id === id); if (!n) return;
      const c = await ask({ title: 'Unpublish essay?', text: 'It will move back to Drafts.', ok: 'Unpublish' }); if (!c) return;
      // Same id, and the original date is kept (so publishing again restores the same link and date)
      const dObj = Object.assign({}, n); delete dObj.id; dObj.updatedAt = serverTimestamp(); dObj.slug = slugFor(n, 'notes');
      const batch = writeBatch(db);
      batch.set(doc(db, 'drafts', id), dObj);
      batch.delete(doc(db, 'notes', id));
      await batch.commit();
      if (cur && cur.id === id) reset(); toast('Unpublished to Drafts.'); loadNotes(); autoDeploy();
    } else if (act === 'link') {
      try { const n = data.notes.find((x) => x.id === id); await navigator.clipboard.writeText(`${SITE.url}${ESSAY_PATH}/${encodeURIComponent(n ? slugFor(n, 'notes') : id)}`); toast('Link copied.'); }
      catch (err) { toast('Could not copy.', 'error'); }
    } else if (act === 'read') {
      await updateDoc(doc(db, 'messages', id), { read: b.dataset.v === '1' }); loadMsgs();
    } else if (act === 'mcopy') {
      const m = msgs.find((x) => x.id === id); if (!m) return;
      try { await navigator.clipboard.writeText(`${m.name}: ${m.message}`); toast('Message copied.'); }
      catch (err) { toast('Could not copy.', 'error'); }
    } else if (act === 'mdel') {
      const c = await ask({ title: 'Delete message?', text: 'This cannot be undone.', ok: 'Delete', danger: true }); if (!c) return;
      await deleteDoc(doc(db, 'messages', id)); toast('Deleted.'); loadMsgs();
    }
  } catch (x) { toast(errMsg(x), 'error'); }
});

/* ---------- search and commands (Ctrl+K) ---------- */
const palette = $('palette'), palQ = $('pal-q'), palList = $('pal-list');
let palItems = [], palIndex = 0;

function paletteSource() {
  const actions = [
    { label: 'Go to Studio', ico: 'grid', keys: 'overview home dashboard', run: () => showTab('studio') },
    { label: 'New essay', ico: 'plus', keys: 'write start create', run: newEssay },
    { label: 'Go to Notes', ico: 'layers', keys: 'essays drafts published list', run: () => showTab('notes') },
    { label: 'Go to Inbox', ico: 'inbox', keys: 'messages visitors', run: () => showTab('msgs') },
    { label: 'Deploy site', ico: 'cloud-up', keys: 'publish rebuild github', run: deployNow },
    { label: 'Back up everything', ico: 'archive', keys: 'export download json', run: backupAll },
    { label: 'Toggle dark mode', ico: 'moon', keys: 'theme light', run: () => themeBtn.click() },
    { label: 'Keyboard shortcuts', ico: 'keyboard', keys: 'help keys', run: () => $('keys').showModal() },
    { label: 'Open the public site', ico: 'external', keys: 'view live', run: () => open('/', '_blank', 'noopener') },
    { label: 'Log out', ico: 'log-out', keys: 'sign out', run: () => $('logout').click() },
  ].map((a) => ({ ...a, sub: 'Command' }));
  const essays = [
    ...data.drafts.map((n) => ({ label: n.title || 'Untitled', sub: 'Draft', ico: 'file-text', keys: tagsOf(n).join(' '), run: () => editItem('drafts', n.id) })),
    ...data.notes.map((n) => ({ label: n.title || 'Untitled', sub: 'Published', ico: 'book-open', keys: tagsOf(n).join(' '), run: () => editItem('notes', n.id) })),
  ];
  return [...actions, ...essays];
}

function paintPalette() {
  const q = palQ.value.trim().toLowerCase();
  const all = paletteSource();
  palItems = (q ? all.filter((it) => `${it.label} ${it.keys} ${it.sub}`.toLowerCase().includes(q)) : all.slice(0, 10)).slice(0, 12);
  palIndex = Math.min(palIndex, Math.max(0, palItems.length - 1));
  palList.innerHTML = palItems.length
    ? palItems.map((it, i) => `<li role="option" id="pal-${i}" data-i="${i}" aria-selected="${i === palIndex}" class="${i === palIndex ? 'sel' : ''}">${icon(it.ico)}<span class="pal-label">${esc(it.label)}</span><span class="pal-sub">${esc(it.sub)}</span></li>`).join('')
    : '<li class="pal-none">Nothing matches.</li>';
  palQ.setAttribute('aria-activedescendant', palItems.length ? `pal-${palIndex}` : '');
}

function openPalette() {
  if (palette.open) return;
  palQ.value = ''; palIndex = 0; paintPalette();
  palette.showModal();
  palQ.focus();
}
function runPalette(i) {
  const it = palItems[i]; if (!it) return;
  palette.close();
  setTimeout(it.run, 30);
}
palQ.addEventListener('input', () => { palIndex = 0; paintPalette(); });
palQ.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); palIndex = Math.min(palItems.length - 1, palIndex + 1); paintPalette(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); palIndex = Math.max(0, palIndex - 1); paintPalette(); }
  else if (e.key === 'Enter') { e.preventDefault(); runPalette(palIndex); }
});
palList.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) runPalette(parseInt(li.dataset.i, 10)); });
palette.addEventListener('click', (e) => { if (e.target === palette) palette.close(); });
$('palette-btn').onclick = openPalette;

$('keys-close').onclick = () => $('keys').close();
$('keys').addEventListener('click', (e) => { if (e.target === $('keys')) $('keys').close(); });

/* ---------- global shortcuts ---------- */
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
const writing = () => !$('app').hidden && !$('t-write').hidden;
const anyDialog = () => dlg.open || palette.open || $('keys').open;

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('zen-mode') && !anyDialog()) {
    toggleZen(false);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (!anyDialog() && writing()) { e.preventDefault(); save('pub'); }
    return;
  }
  const k = e.key ? e.key.toLowerCase() : '';
  if ((e.ctrlKey || e.metaKey) && k === 's') {
    if (writing()) { e.preventDefault(); save((cur && cur.coll === 'notes') ? 'pub' : 'draft'); }
    return;
  }
  // In the editor Ctrl+K inserts a link, so the palette waits until focus is elsewhere
  if ((e.ctrlKey || e.metaKey) && k === 'k' && !$('app').hidden && document.activeElement !== ta) {
    e.preventDefault();
    if (palette.open) palette.close(); else if (!anyDialog()) openPalette();
    return;
  }
  if (e.key === '?' && !typing() && !anyDialog() && !$('app').hidden) {
    e.preventDefault();
    $('keys').showModal();
  }
});

/* ---------- start ---------- */
onAuthStateChanged(auth, (u) => {
  $('boot').hidden = true;
  $('auth').hidden = (u !== null); $('app').hidden = (u === null);
  if (u) { renderStudio(); loadNotes(); loadMsgs(); restoreLocal(); refreshDeployStatus(); }
  else $('pass').value = '';
});
count();
