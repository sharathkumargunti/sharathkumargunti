// Pure helpers shared by the public pages, the admin panel and scripts/build.mjs.
// Nothing in this file touches the DOM or browser globals, so it also runs in Node.
// Keeping slug, excerpt and markup logic in ONE place means the admin panel, the
// static build and the browser can never disagree about a note's URL or card.

export const SITE_TZ = 'Asia/Kolkata';

// Where the generated essay pages live: /essays/<slug>.
export const ESSAY_PATH = '/essays';

export const DEFAULT_INTEREST_TAGS = ['UPSC CSE', 'Geopolitics', 'AI & Tech', 'Defense', 'Economy'];

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Escape for HTML text AND attribute values (quotes included). */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
}

export function decodeEntities(s) {
  return String(s ?? '').replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const hex = e[1] === 'x' || e[1] === 'X';
      const cp = hex ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(cp); } catch { return m; }
    }
    const v = NAMED[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}

/** Plain text from (already sanitised) HTML. */
export function stripHtml(html) {
  return decodeEntities(
    String(html ?? '')
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
  ).replace(/\s+/g, ' ').trim();
}

/** Rough plain text from Markdown (cheap fallback; the build uses real HTML). */
export function roughPlainFromMarkdown(md) {
  return String(md ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/^[\s>#*+-]+/gm, ' ')
    .replace(/[*_`~|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(s) {
  return String(s ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['\u2019`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** Adds f_auto,q_auto optimization to Cloudinary upload URLs if not already present. */
export function optimizeCloudinaryUrl(url) {
  const s = String(url ?? '').trim();
  const re = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)([^/]+\/)?(.*)$/i;
  const m = s.match(re);
  if (!m) return s;
  const prefix = m[1];
  const seg = m[2] || '';
  const rest = m[3] || '';
  if (/(^|,)(f_auto|q_auto)(,|$)/.test(seg.replace(/\/$/, ''))) return s;
  return `${prefix}f_auto,q_auto/${seg}${rest}`;
}

/** Milliseconds from an ISO string, Date, number or Firestore Timestamp. */
export function toMs(t) {
  if (!t) return 0;
  if (typeof t.toDate === 'function') return t.toDate().getTime();
  const ms = new Date(t).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export function toIso(t) {
  const ms = toMs(t);
  return ms ? new Date(ms).toISOString() : '';
}

export function tagsOf(n) {
  const list = Array.isArray(n.tags) && n.tags.length ? n.tags : (n.tag ? [n.tag] : []);
  return [...new Set(list.map((t) => String(t ?? '').trim()).filter(Boolean))];
}

export function readingMinutes(text) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function makeExcerpt(text, max = 240) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-\u2013\u2014]+$/, '') + '\u2026';
}

export function formatDate(t) {
  const ms = toMs(t);
  if (!ms) return '';
  return new Date(ms).toLocaleDateString('en-IN', {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: SITE_TZ,
  });
}

export function bylineDate(createdAt, updatedAt, mins) {
  const c = formatDate(createdAt);
  const u = formatDate(updatedAt);
  let part = c || u || '';
  if (c && u && c !== u) part = `${c} (Updated ${u})`;
  return part ? `${part} \u2022 ${mins} min read` : `${mins} min read`;
}

/* ---------------- slugs ---------------- */

const RESERVED_SLUGS = new Set(['index']);

/** Slug for one note: its own `slug` field, else the title, else a short id. */
export function baseSlug(note) {
  const own = slugify(note.slug);
  if (own) return own;
  const fromTitle = slugify(note.title);
  if (fromTitle) return fromTitle;
  return 'note-' + String(note.id || '').slice(0, 6).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Unique slug per note (Map id -> slug). Deterministic: the oldest note keeps the
 * clean slug, later duplicates get -2, -3 ...
 */
export function assignSlugs(notes) {
  const order = [...notes].sort(
    (a, b) => (toMs(a.createdAt) - toMs(b.createdAt)) || String(a.id).localeCompare(String(b.id))
  );
  const used = new Set(RESERVED_SLUGS);
  const map = new Map();
  for (const n of order) {
    const s = baseSlug(n);
    let out = s;
    let i = 2;
    while (used.has(out)) out = `${s}-${i++}`;
    used.add(out);
    map.set(n.id, out);
  }
  return map;
}

/* ---------------- article HTML helpers (string based, no DOM) ---------------- */

const RESERVED_IDS = new Set([
  'main', 'article-title', 'article-body', 'lightbox', 'lightbox-img', 'toast-container',
  'progress-bar', 'progress-container', 'main-nav', 'back-link', 'notes-list', 'read-next-grid',
  'rn-title', 'toc-title', 'save-at-top', 'copy-link-btn', 'bookmark-btn', 'scroll-top', 'dark-mode-toggle',
]);

/** Adds stable, readable ids to h2/h3 and returns them for a table of contents. */
export function addHeadingIds(html) {
  const used = new Set();
  const headings = [];
  let n = 0;
  const out = String(html ?? '').replace(
    /<h([23])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi,
    (_m, lvl, attrs, inner) => {
      n += 1;
      const text = stripHtml(inner);
      let base = slugify(text) || `section-${n}`;
      if (RESERVED_IDS.has(base)) base = `section-${base}`;
      let id = base;
      let k = 2;
      while (used.has(id)) id = `${base}-${k++}`;
      used.add(id);
      headings.push({ level: Number(lvl), id, text });
      const clean = (attrs || '').replace(/\sid\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, '');
      return `<h${lvl}${clean} id="${id}">${inner}</h${lvl}>`;
    }
  );
  return { html: out, headings };
}

export function tocMarkup(headings) {
  if (!headings || headings.length <= 2) return '';
  const items = headings
    .map((h) => `<li${h.level === 3 ? ' class="toc-h3"' : ''}><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`)
    .join('');
  return `<nav class="toc-card" aria-labelledby="toc-title"><details><summary class="toc-title" id="toc-title">Table of contents</summary><ul>${items}</ul></details></nav>`;
}

/**
 * DOMPurify `afterSanitizeAttributes` hook: external links open in a new tab and
 * every image loads lazily. Works on browser and jsdom nodes (no globals used).
 */
export function purifyHook(node, siteHost = '') {
  const name = String(node && node.nodeName || '').toUpperCase();
  if (name === 'A') {
    const href = node.getAttribute('href');
    if (href && /^https?:\/\//i.test(href)) {
      let host = '';
      try { host = new URL(href).hostname; } catch { /* ignore */ }
      if (host && host !== siteHost) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }
  } else if (name === 'IMG') {
    node.setAttribute('loading', 'lazy');
    node.setAttribute('decoding', 'async');
  }
}

/** JSON that is safe to place inside <script type="application/json">. */
export function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/* ---------------- shared markup ---------------- */

/** One icon from the inline sprite that every page carries. Pure string, no DOM. */
export function icon(name, className = '') {
  const cls = className ? `ic ${className}` : 'ic';
  return `<svg class="${cls}" width="24" height="24" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
}

/** Note summary shape used everywhere: {id, slug, href?, title, excerpt, tags, createdAt, updatedAt, mins} */
export function noteCardMarkup(n, { featured = false, index = 0, animate = true } = {}) {
  const href = n.href || `${ESSAY_PATH}/${n.slug}`;
  const tag = n.tags?.at(-1) || '';
  const cDate = formatDate(n.createdAt);
  const uDate = formatDate(n.updatedAt);
  const primaryDate = cDate || uDate;
  const showUpdated = Boolean(cDate && uDate && cDate !== uDate);
  const excerpt = String(n.excerpt || '').trim();
  const idx = Math.min(Math.max(0, Number(index) || 0), 8);
  const cls = `note-card${featured ? ' featured' : ''}${animate ? ' animate-in' : ''}`;
  const style = animate ? ` style="--i:${idx}"` : '';
  return (
    `<a href="${esc(href)}" class="${cls}" data-id="${esc(n.id)}"${style}>` +
    (featured ? `<img class="cover ${illustration(n)}" src="/assets/art/${illustration(n)}.webp" alt="">` : '' ) +
    `<div class="note-card-top"><div class="note-meta"><span class="note-date">${primaryDate ? esc(primaryDate) + ' &bull; ' : ''}${esc(n.mins)} min read</span>` +
    `<div class="note-badges">${showUpdated ? `<span class="note-updated">Updated ${esc(uDate)}</span>` : ''}` +
    `${tag ? `<span class="note-tag-badge">${esc(tag)}</span>` : ''}</div></div>` +
    `<h3>${esc(n.title || 'Untitled')}</h3></div>` +
    `${excerpt ? `<p class="note-preview">${esc(excerpt)}</p>` : ''}</a>`
  );
}

/** Topic filter pills shared between scripts/build.mjs and assets/notes.js. */
export function filterBarMarkup(notes, savedIds = [], activeFilter = 'all') {
  const counts = Object.create(null);
  notes.forEach((n) => tagsOf(n).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
  const tags = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  const savedSet = new Set(savedIds);
  const savedCount = notes.filter((n) => savedSet.has(n.id)).length;
  const norm = String(activeFilter || 'all').trim().toLowerCase();

  const pill = (filter, labelHtml, count) => {
    const on = filter.toLowerCase() === norm;
    return `<button type="button" class="filter-tag${on ? ' active' : ''}" data-filter="${esc(filter)}" aria-pressed="${on}">${labelHtml} <span class="pill-count"${filter === 'saved' ? ' id="saved-pill-count"' : ''}>${count}</span></button>`;
  };

  let html =
    `<div class="filter-group">` +
    pill('all', 'All Topics', notes.length) +
    pill('saved', `${icon('bookmark')} Saved`, savedCount) +
    `</div>`;
  if (tags.length) {
    html += `<div class="filter-divider"></div><div class="filter-group">` +
      tags.map((t) => pill(t, esc(t), counts[t])).join('') +
      `</div>`;
  }
  return html;
}

/** Home page Interest tags derived from published notes (with default fallback). */
export function interestTagsMarkup(notes) {
  const counts = Object.create(null);
  (notes || []).forEach((n) => tagsOf(n).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
  const sorted = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  const list = sorted.length ? sorted.slice(0, 8) : [...DEFAULT_INTEREST_TAGS];
  const order = ['UPSC CSE', 'History', 'Polity', 'Geopolitics', 'Science & Tech', 'Defense', 'Economy'];
  list.sort((a,b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  return list.map(topicLink).join('');
}

/** Link used inside the home page "Latest essay" widget. */
export function latestWidgetMarkup(n) {
  return `<a class="latest-link" href="${esc(n.href || ESSAY_PATH + '/' + n.slug)}">
    <span class="latest-label">${icon('feather')} Latest essay</span>
    <span class="jump">${icon('diagonal')}</span>
    <strong class="latest-title">${esc(n.title || 'Untitled')}</strong>
    ${noteDetails(n)}
    <img class="feature-art ${illustration(n)}" src="/assets/art/${illustration(n)}.webp" alt="">
  </a>`;
}

export function relatedNotes(all, current, count = 2) {
  const mine = new Set(current.tags || []);
  const overlap = (n) => (n.tags || []).filter((t) => mine.has(t)).length;
  return all
    .filter((n) => n.id !== current.id)
    .sort((a, b) => overlap(b) - overlap(a) || toMs(b.createdAt) - toMs(a.createdAt))
    .slice(0, count);
}

/** The article block used by the static essay pages and the in-browser reader. */
export function articleMarkup({ id, title, tags = [], dateLine, bodyHtml, tocHtml = '', related = [] }) {
  const tagRow = tags.length
    ? `<div class="article-tags-row">${tags
        .map((t) => `<a class="article-tag" href="/notes?tag=${encodeURIComponent(t)}" title="All essays tagged ${esc(t)}">${esc(t)}</a>`)
        .join('')}</div>`
    : '';
  const rel = related.length
    ? `<section class="read-next-section" aria-labelledby="rn-title">` +
      `<h2 class="read-next-title" id="rn-title">${icon('layers')} Keep reading</h2>` +
      `<div class="notes-grid" id="read-next-grid">${related
        .map((n, i) => noteCardMarkup(n, { index: i, animate: true }))
        .join('')}</div></section>`
    : '';
  return (
    `<article class="article" data-note-id="${esc(id)}" data-title="${esc(title)}">` +
    tagRow +
    `<h1 class="article-title" id="article-title" tabindex="-1">${esc(title)}</h1>` +
    `<div class="author-byline"><img src="/profile_photo.jpg" alt="Sharath Kumar Gunti" class="author-pic" width="52" height="52" loading="lazy" decoding="async">` +
    `<div class="author-info"><p class="author-name">Sharath Kumar Gunti</p><p class="author-date">${esc(dateLine)}</p></div></div>` +
    tocHtml +
    `<div class="note-body" id="article-body">${bodyHtml}</div>` +
    `<div class="share-section"><span class="share-title">Enjoyed this essay?</span><div class="share-buttons">` +
    `<button type="button" class="share-btn" id="bookmark-btn" aria-pressed="false" aria-label="Save for later" title="Save for later">${icon('bookmark')}</button>` +
    `<div class="share-divider" aria-hidden="true"></div>` +
    `<button type="button" class="share-btn" id="copy-link-btn" aria-label="Copy link" title="Copy link">${icon('link')}</button>` +
    `<button type="button" class="share-btn" id="share-x-btn" aria-label="Share on X" title="Share on X">${icon('x')}</button>` +
    `<button type="button" class="share-btn" id="share-wa-btn" aria-label="Share on WhatsApp" title="Share on WhatsApp">${icon('whatsapp')}</button>` +
    `<button type="button" class="share-btn" id="share-tg-btn" aria-label="Share on Telegram" title="Share on Telegram">${icon('telegram')}</button>` +
    `<button type="button" class="share-btn" id="share-native-btn" aria-label="Share" title="Share" hidden>${icon('share')}</button>` +
    `</div></div>` +
    rel +
    `</article>`
  );
}

// Additional subjects for older entries filed only under UPSC. These affect
// discovery on the public site. The original documents stay untouched.
const subjects = new Map([
  ['ClY569gCDkvIYWnQgGEg', 'Geopolitics'],
  ['r4eUqJbYqUhJTI0kj5AC', 'History'],
  ['nuPlSSx2C448Gv80JcMN', 'History'],
  ['L8DVtWQ0riRqcQFgATGm', 'History'],
  ['bgv57ZIkMWWoVCIc0gFM', 'Science & Tech'],
  ['pp69uIV1PwWykrr8BoYo', 'Polity'],
  ['geVFfONPHdmRIJM7eIBf', 'Economy'],
  ['q2nH9eI48B9rqFSOfzC4', 'Geopolitics'],
]);

export function publicTags(note) {
  const tags = tagsOf(note);
  const subject = subjects.get(note.id);
  if (subject && tags.every(t => ['UPSC CSE', 'Defense'].includes(t))) tags.push(subject);
  return tags;
}

const glyphs = {
  'upsc cse': ['book', 'blue'],
  'geopolitics': ['globe', 'jade'],
  'history': ['temple', 'clay'],
  'defense': ['shield', 'gray'],
  'economy': ['chart', 'gold'],
  'polity': ['scale', 'violet'],
  'science & tech': ['atom', 'blue'],
  'ai & tech': ['atom', 'blue'],
};

function topicLink(t) {
  const [glyph, tone] = (Object.hasOwn(glyphs, t.toLowerCase()) && glyphs[t.toLowerCase()]) || ['layers', 'jade'];
  return `<a href="/notes?tag=${encodeURIComponent(t)}" class="tag ${tone}">${icon(glyph)}${esc(t)}</a>`;
}

export const illustrations = ['maritime','history','exam','tree','night','hills'];

export function illustration(n) {
  if (illustrations.includes(n.art)) return n.art;
  if (n.id === 'ClY569gCDkvIYWnQgGEg') return 'maritime';
  if (n.id === 'nuPlSSx2C448Gv80JcMN') return 'tree';
  if (tagsOf(n).includes('History')) return 'history';
  return 'exam';
}

function noteDetails(n) {
  const date = formatDate(n.createdAt || n.updatedAt);
  return `<span class="note-details">${date ? esc(date) + '<b>·</b>' : ''}${esc(n.mins)} min read</span>`;
}

export function recentMarkup(notes) {
  return notes.slice(1, 4).map(n => `
    <a class="recent-link" href="${esc(n.href || ESSAY_PATH + '/' + n.slug)}">
      <img src="/assets/art/${illustration(n)}.webp" width="82" height="68" alt="">
      <span><strong>${esc(n.title || 'Untitled')}</strong>${noteDetails(n)}</span>
      ${icon('diagonal')}
    </a>`).join('');
}

export function masthead(current) {
  const reader = current === 'essay';
  const links = [['/', 'Home'], ['/notes', 'Notes'], ['/about', 'About'], ['/#contact', 'Contact']];
  return `<nav class="top-nav" id="main-nav" aria-label="Site">
    <div class="nav-inner">
      <a class="monogram" href="/" aria-label="Sharath Kumar Gunti home">SKG<span>.</span></a>
      ${reader ? `<a href="/notes" class="back-link" id="back-link">${icon('arrow-left')} All notes</a>` :
      `<div class="nav-links">${links.map(([path, label]) =>
        `<a href="${path}"${current === path ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</div>`}
      <div class="nav-tools">
        <button type="button" class="theme-toggle" id="dark-mode-toggle" aria-label="Switch to dark theme" aria-pressed="false" title="Toggle theme">${icon('sun','ic-sun')}${icon('moon','ic-moon')}</button>
      </div>
    </div>
  </nav>`;
}

export function footer() {
  return `<footer class="site-footer">
    <small>© <span data-year></span> Sharath Kumar Gunti</small>
    <nav aria-label="Footer">
      <a href="/notes?tag=saved">${icon('bookmark')} Saved</a>
      <a href="/privacy">Privacy</a>
      <a href="/rss.xml">${icon('rss')} RSS</a>
    </nav>
  </footer>`;
}
