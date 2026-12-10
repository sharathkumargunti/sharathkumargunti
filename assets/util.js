// Pure helpers shared by the public pages, the admin panel and scripts/build.mjs.
// Nothing in this file touches the DOM or browser globals, so it also runs in Node.
// Keeping slug, excerpt and markup logic in ONE place means the admin panel, the
// static build and the browser can never disagree about a note's URL or card.

import { icon } from './icons.js';

export const SITE_TZ = 'Asia/Kolkata';

// Where the generated essay pages live: /essays/<slug>. (Not under /notes/, because /notes is the
// list page and a folder with the same name as a page can confuse static hosting.)
export const ESSAY_PATH = '/essays';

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

export function isoDay(t) {
  const iso = toIso(t);
  return iso ? iso.slice(0, 10) : '';
}

/** Structured byline: {published, publishedIso, updated, mins}. `updated` is '' when it equals the publish day. */
export function bylineParts(createdAt, updatedAt, mins) {
  const c = formatDate(createdAt);
  const u = formatDate(updatedAt);
  return {
    published: c || u || '',
    publishedIso: isoDay(createdAt || updatedAt),
    updated: c && u && c !== u ? u : '',
    mins,
  };
}

/** One-line byline (plain text), e.g. for places that cannot take structured data. */
export function bylineDate(createdAt, updatedAt, mins) {
  const b = bylineParts(createdAt, updatedAt, mins);
  const date = b.updated ? `${b.published} (Updated ${b.updated})` : b.published;
  return date ? `${date}, ${mins} min read` : `${mins} min read`;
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
  'rn-title', 'toc-title', 'bookmark-btn', 'scroll-top', 'dark-mode-toggle', 'toc', 'hello', 'year',
  'text-size-btn', 'reader-menu', 'print-btn', 'size-down', 'size-up', 'size-value', 'copy-link-btn',
  'share-x-btn', 'share-wa-btn', 'share-tg-btn', 'share-native-btn', 'site-header', 'grid-view', 'single-note',
  'filter-bar', 'note-search', 'results-meta', 'cta-title',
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
  return { html: wrapTables(out), headings };
}

/** Puts every table in a scroll box, so a wide table scrolls by itself and a narrow one still fills the column. */
export function wrapTables(html) {
  return String(html ?? '')
    .replace(/<table(?=[\s>])/gi, '<div class="table-wrap"><table')
    .replace(/<\/table>/gi, '</table></div>');
}

export function tocMarkup(headings) {
  if (!headings || headings.length <= 2) return '';
  const items = headings
    .map((h) => `<li${h.level === 3 ? ' class="toc-h3"' : ''}><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`)
    .join('');
  return (
    `<nav class="toc" id="toc" aria-label="On this page"><details open>` +
    `<summary><span>On this page</span>${icon('chevron-down')}</summary><ol>${items}</ol></details></nav>`
  );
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

/* ---------------- text helpers ---------------- */

const escapeRegExp = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Escapes `text` and wraps every case-insensitive match of any term in <mark>. */
export function highlightText(text, terms = []) {
  const t = String(text ?? '');
  const list = [...new Set((terms || []).map((x) => String(x ?? '').trim()).filter(Boolean))];
  if (!list.length) return esc(t);
  const re = new RegExp('(' + list.sort((a, b) => b.length - a.length).map(escapeRegExp).join('|') + ')', 'gi');
  return t.split(re).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join('');
}

/** [{name, count}] for every tag used by the given note summaries, most used first. */
export function tagCounts(list) {
  const counts = new Map();
  for (const n of list || []) for (const t of n.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/* ---------------- shared markup ---------------- */

const hrefOf = (n) => n.href || `${ESSAY_PATH}/${n.slug}`;
const dayOf = (n) => isoDay(n.createdAt || n.updatedAt);

/**
 * One essay card in the notes archive. Summary shape used everywhere:
 * {id, slug, href?, title, excerpt, tags, createdAt, updatedAt, mins}
 * `terms` highlights search words in the title and excerpt.
 */
export function noteCardMarkup(n, { featured = false, terms = [] } = {}) {
  const tag = (n.tags && n.tags[0]) || '';
  const date = formatDate(n.createdAt || n.updatedAt);
  return (
    `<a href="${esc(hrefOf(n))}" class="note-card${featured ? ' featured' : ''}" data-id="${esc(n.id)}">` +
    `<div class="note-meta">` +
    (tag ? `<span class="chip note-tag-badge">${esc(tag)}</span>` : '') +
    (date ? `<time class="note-date" datetime="${esc(dayOf(n))}">${esc(date)}</time>` : '') +
    `</div>` +
    `<h3 class="note-title">${highlightText(n.title || 'Untitled', terms)}</h3>` +
    `<p class="note-preview">${highlightText(n.excerpt || '', terms)}</p>` +
    `<div class="note-foot"><span class="note-read">${esc(n.mins)} min read</span><span class="go" aria-hidden="true">${icon('arrow-up-right')}</span></div></a>`
  );
}

/** Inside the "Latest essay" card on the home page. */
export function latestWidgetMarkup(n) {
  const tag = (n.tags && n.tags[0]) || '';
  const date = formatDate(n.createdAt || n.updatedAt);
  return (
    `<a class="latest-link" href="${esc(hrefOf(n))}">` +
    `<span class="latest-kicker">Latest essay</span>` +
    `<span class="latest-title">${esc(n.title || 'Untitled')}</span>` +
    (n.excerpt ? `<span class="latest-excerpt">${esc(n.excerpt)}</span>` : '') +
    `<span class="latest-foot"><span class="latest-meta">${tag ? `<span class="chip">${esc(tag)}</span>` : ''}` +
    `<span class="latest-when">` + (date ? `<time datetime="${esc(dayOf(n))}">${esc(date)}</time>` : '') +
    `<span>${esc(n.mins)} min read</span></span>` +
    `</span><span class="go" aria-hidden="true">${icon('arrow-up-right')}</span></span></a>`
  );
}

function ledgerRowMarkup(n) {
  const tag = (n.tags && n.tags[0]) || '';
  const date = formatDate(n.createdAt || n.updatedAt);
  return (
    `<li><a href="${esc(hrefOf(n))}">` +
    `<span class="ledger-title">${esc(n.title || 'Untitled')}</span>` +
    `<span class="ledger-meta">` +
    (date ? `<time class="ledger-date" datetime="${esc(dayOf(n))}">${esc(date)}</time>` : '') +
    (tag ? `<span class="chip ledger-tag">${esc(tag)}</span>` : '') +
    `<span class="go" aria-hidden="true">${icon('arrow-up-right')}</span></span></a></li>`
  );
}

/** Short list of essays for the "Recent notes" card. */
export function recentListMarkup(list, { max = 4 } = {}) {
  const rows = (list || []).slice(0, Math.max(0, max)).map(ledgerRowMarkup).join('');
  return rows ? `<ol class="ledger">${rows}</ol>` : '<p class="quiet">No other essays yet.</p>';
}

/** Latest essay plus a short list of the next ones (used when the page is filled in by script). */
export function homeWritingMarkup(list, { max = 5 } = {}) {
  if (!list || !list.length) return '<p class="latest-empty">Read essays on geopolitics, defense, and economics.</p>';
  const [first, ...rest] = list;
  const rows = rest.slice(0, Math.max(0, max - 1)).map(ledgerRowMarkup).join('');
  return latestWidgetMarkup(first) + (rows ? `<ol class="ledger">${rows}</ol>` : '');
}

export const DEFAULT_TOPICS = ['UPSC CSE', 'Geopolitics', 'AI & Tech', 'Defense', 'Economy'];

/** Topic tags for the home page. Counts come from the build; before the first build only the defaults show. */
export function topicsMarkup(list, defaults = DEFAULT_TOPICS) {
  const counts = new Map(tagCounts(list).map((t) => [t.name, t.count]));
  const built = counts.size > 0;
  const names = built
    ? [...defaults.filter((d) => counts.has(d)), ...[...counts.keys()].filter((k) => !defaults.includes(k))]
    : defaults;
  const items = names.map((name) => {
    const c = counts.get(name);
    return (
      `<li><a class="topic" href="/notes?tag=${encodeURIComponent(name)}">${esc(name)}` +
      (c ? `<span class="count">${c}</span>` : '') +
      `</a></li>`
    );
  });
  items.push(
    `<li id="saved-topic-item" hidden><a class="topic saved" href="/notes?tag=saved" id="saved-topic-pill">` +
    `${icon('bookmark')}<span id="saved-count-text">Saved</span></a></li>`
  );
  return `<ul class="topic-list" id="topic-list">${items.join('')}</ul>`;
}

/** One line under the topic tags: how much writing there is. */
export function statsMarkup(list) {
  const n = (list || []).length;
  if (!n) return '';
  const topics = tagCounts(list).length;
  const mins = list.reduce((sum, x) => sum + (Number(x.mins) || 0), 0);
  return `<p class="topics-stat"><strong>${n}</strong> ${n === 1 ? 'essay' : 'essays'} across <strong>${topics}</strong> ${topics === 1 ? 'topic' : 'topics'}, about <strong>${mins}</strong> min of reading.</p>`;
}

export function relatedNotes(all, current, count = 2) {
  const mine = new Set(current.tags || []);
  const overlap = (n) => (n.tags || []).filter((t) => mine.has(t)).length;
  return all
    .filter((n) => n.id !== current.id)
    .sort((a, b) => overlap(b) - overlap(a) || toMs(b.createdAt) - toMs(a.createdAt))
    .slice(0, count);
}

/** Older / newer neighbours of one note in a newest-first list. */
export function neighborsOf(sortedNewestFirst, id) {
  const i = sortedNewestFirst.findIndex((n) => n.id === id);
  if (i < 0) return { newer: null, older: null };
  return { newer: sortedNewestFirst[i - 1] || null, older: sortedNewestFirst[i + 1] || null };
}

export function pagerMarkup({ older = null, newer = null } = {}) {
  if (!older && !newer) return '';
  const link = (n, cls, dir) =>
    `<a class="${cls}" href="${esc(hrefOf(n))}"><span class="dir">${dir}</span><span class="t">${esc(n.title || 'Untitled')}</span></a>`;
  return (
    `<nav class="pager" aria-label="More essays">` +
    (older ? link(older, 'prev', `${icon('arrow-left')} Older essay`) : '') +
    (newer ? link(newer, 'next', `Newer essay ${icon('arrow-right')}`) : '') +
    `</nav>`
  );
}

/* ---------------- site chrome (header / footer) ---------------- */

export function readerMenuMarkup() {
  return (
    `<div class="reader-menu" id="reader-menu" role="dialog" aria-label="Reading settings" hidden>` +
    `<p class="rm-label" id="rm-size-label">Text size</p>` +
    `<div class="rm-sizes" role="group" aria-labelledby="rm-size-label">` +
    `<button type="button" class="btn btn-ghost btn-sm" id="size-down" aria-label="Smaller text">A&minus;</button>` +
    `<span class="rm-value" id="size-value" aria-live="polite">100%</span>` +
    `<button type="button" class="btn btn-ghost btn-sm" id="size-up" aria-label="Larger text">A+</button></div>` +
    `<button type="button" class="btn btn-ghost btn-sm rm-print" id="print-btn">${icon('printer')} Print or save as PDF</button>` +
    `</div>`
  );
}

/** The "Search" pill that opens the command palette (see assets/palette.js). */
export function searchTriggerMarkup() {
  return `<button type="button" class="search-trigger" data-open-palette aria-label="Search" title="Search (Ctrl K)">${icon('search')}<span class="st-label">Search</span><kbd data-kbd>Ctrl K</kbd></button>`;
}

/**
 * Top bar for the notes, essay and 404 pages. `current`: 'notes' marks that link.
 * `reader`: true = reading controls shown, 'hidden' = present but hidden (notes.html
 * shows them only while reading), false = none. The home page has no top bar.
 */
export function siteHeaderMarkup({ current = '', reader = false } = {}) {
  const readerBtn = reader
    ? `<button type="button" class="icon-btn" id="text-size-btn" aria-label="Reading settings" aria-expanded="false" aria-controls="reader-menu" title="Reading settings"${reader === 'hidden' ? ' hidden' : ''}>${icon('text-size')}</button>`
    : '';
  return (
    `<header class="site-header" id="main-nav">` +
    `<a class="brand" href="/" aria-label="Sharath Kumar Gunti, home"><img class="brand-avatar" src="/profile_photo.jpg" alt="" width="40" height="40"><span class="brand-name">Sharath Kumar Gunti</span></a>` +
    (reader ? `<span class="header-title" id="header-title" aria-hidden="true"></span>` : '') +
    `<div class="header-end">` +
    searchTriggerMarkup() +
    `<nav class="site-nav" aria-label="Main"><a href="/notes"${current === 'notes' ? ' aria-current="page"' : ''}>Notes</a></nav>` +
    `<div class="header-tools">${readerBtn}` +
    `<button type="button" class="icon-btn theme-toggle" id="dark-mode-toggle" aria-label="Dark mode" aria-pressed="false" title="Toggle theme">` +
    `${icon('sun', { cls: 'i-sun' })}${icon('moon', { cls: 'i-moon' })}</button></div></div>` +
    (reader ? readerMenuMarkup() : '') +
    `</header>`
  );
}

/** "Find me elsewhere" buttons. `socials`: [{id, name, handle, url, icon}] from SITE.socials. */
export function socialGridMarkup(socials = []) {
  const items = socials
    .map((s) =>
      `<li><a class="social-btn" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><span class="sb-icon">${icon(s.icon || s.id)}</span>` +
      `<span class="sb-text"><span class="sb-name">${esc(s.name)}</span><span class="sb-handle">${esc(s.handle || '')}</span></span>${icon('arrow-up-right', { cls: 'sb-go' })}</a></li>`)
    .join('');
  return `<ul class="social-grid" id="social-row" aria-label="Find me online">${items}</ul>`;
}

export function siteFooterMarkup({ year = new Date().getFullYear() } = {}) {
  return (
    `<footer class="site-footer"><div class="wrap"><div class="footer-row">` +
    `<span>&copy; <span class="year">${esc(year)}</span> Sharath Kumar Gunti</span>` +
    `<nav class="footer-links" aria-label="Footer"><a href="/">Home</a><a href="/notes">Notes</a><a href="/rss.xml">RSS</a><a href="#main">Back to top</a></nav>` +
    `</div></div></footer>`
  );
}

/* ---------------- the article block ---------------- */

/** Share and save buttons under every essay. */
function shareMarkup() {
  const btn = (id, label, ico, extra = '') =>
    `<button type="button" class="share-btn" id="${id}" aria-label="${label}" title="${label}"${extra}>${icon(ico)}</button>`;
  return (
    `<div class="share-section"><span class="share-title">Enjoyed this essay?</span><div class="share-buttons">` +
    `<button type="button" class="share-btn" id="bookmark-btn" aria-pressed="false" aria-label="Save for later" title="Save for later">${icon('bookmark')}</button>` +
    btn('copy-link-btn', 'Copy link', 'link') +
    btn('share-x-btn', 'Share on X', 'x-twitter') +
    btn('share-wa-btn', 'Share on WhatsApp', 'whatsapp') +
    btn('share-tg-btn', 'Share on Telegram', 'telegram') +
    btn('share-native-btn', 'Share', 'share', ' hidden') +
    `</div></div>`
  );
}

/**
 * The article for the static essay pages and the in-browser reader: the essay itself in one
 * white card, then (outside the card) older/newer links, related essays and a note to the author.
 * `byline` = bylineParts(...). `dateLine` is a plain-text fallback.
 */
export function articleMarkup({ id, title, tags = [], byline = null, dateLine = '', bodyHtml, tocHtml = '', related = [], older = null, newer = null, url = '' }) {
  const tagRow = tags.length
    ? `<div class="article-tags-row">${tags
        .map((t) => `<a class="article-tag" href="/notes?tag=${encodeURIComponent(t)}" title="All essays tagged ${esc(t)}">${esc(t)}</a>`)
        .join('')}</div>`
    : '';
  const when = byline
    ? (byline.published ? `<span><time datetime="${esc(byline.publishedIso)}">${esc(byline.published)}</time></span>` : '') +
      (byline.updated ? `<span>Updated ${esc(byline.updated)}</span>` : '') +
      `<span>${esc(byline.mins)} min read</span>`
    : `<span>${esc(dateLine)}</span>`;
  const rel = related.length
    ? `<section class="read-next-section" aria-labelledby="rn-title">` +
      `<h2 id="rn-title">Keep reading</h2>` +
      `<div class="notes-list" id="read-next-grid">${related.map((n) => noteCardMarkup(n)).join('')}</div></section>`
    : '';
  const card =
    `<article class="article" data-note-id="${esc(id)}" data-title="${esc(title)}">` +
    `<a class="back-link" id="back-link" href="/notes">${icon('arrow-left')}<span>All notes</span></a>` +
    tagRow +
    `<h1 class="article-title" id="article-title" tabindex="-1">${esc(title)}</h1>` +
    `<div class="author-byline"><img src="/profile_photo.jpg" alt="Sharath Kumar Gunti" class="author-pic" width="48" height="48" loading="lazy" decoding="async">` +
    `<div class="author-info"><p class="author-name">Sharath Kumar Gunti</p><p class="author-date">${when}</p></div></div>` +
    tocHtml +
    `<div class="note-body" id="article-body">${bodyHtml}</div>` +
    shareMarkup() +
    (url ? `<p class="print-source">Read online: ${esc(url)}</p>` : '') +
    `</article>`;
  const after =
    `<div class="after-article">` +
    pagerMarkup({ older, newer }) +
    rel +
    `<aside class="article-cta card" aria-labelledby="cta-title"><p id="cta-title">A question, or a mistake you spotted? I would like to hear it.</p>` +
    `<a class="btn btn-primary" href="/#hello">Write to me</a></aside>` +
    `</div>`;
  return card + after;
}
