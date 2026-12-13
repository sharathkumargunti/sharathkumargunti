// Pure helpers shared by the public pages, the admin panel and scripts/build.mjs.
// Nothing in this file touches the DOM or browser globals, so it also runs in Node.
// Keeping slug, excerpt, callout, footnote and markup logic in ONE place ensures
// the admin panel, static build and browser always agree.

import { icon } from './icons.js';

export const SITE_TZ = 'Asia/Kolkata';

// Where generated essay pages live: /essays/<slug>.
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
    .replace(/\[\^[^\]]+\]:.*$/gm, ' ')
    .replace(/\[\^[^\]]+\]/g, ' ')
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

/* ---------------- Markdown extensions: footnotes & callouts ---------------- */

/**
 * Lightweight footnote preprocessor: extracts `[^id]: explanation` definitions outside
 * fenced code blocks and converts inline `[^id]` references into numbered superscripts
 * plus a bottom `<section class="footnotes">` list.
 */
export function preprocessMarkdown(markdown) {
  const src = String(markdown ?? '');
  const lines = src.split('\n');
  const defs = new Map();
  const kept = [];
  let inFence = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*(`{3,}|~{3,})/.test(line)) {
      inFence = !inFence;
      kept.push(line);
      continue;
    }
    if (!inFence) {
      const m = line.match(/^\[\^([^\]]+)\]:\s*(.+)$/);
      if (m) {
        const key = m[1].trim();
        let val = m[2].trim();
        while (i + 1 < lines.length && /^(?:\t| {2,})\S/.test(lines[i + 1])) {
          i += 1;
          val += ' ' + lines[i].trim();
        }
        defs.set(key, val);
        continue;
      }
    }
    kept.push(line);
  }

  if (!defs.size) return src;

  const order = [];
  const nums = new Map();
  inFence = false;

  const outLines = kept.map((line) => {
    if (/^\s*(`{3,}|~{3,})/.test(line)) {
      inFence = !inFence;
      return line;
    }
    if (inFence) return line;
    return line.replace(/\[\^([^\]]+)\]/g, (full, rawKey) => {
      const key = rawKey.trim();
      if (!defs.has(key)) return full;
      if (!nums.has(key)) {
        order.push(key);
        nums.set(key, order.length);
      }
      const n = nums.get(key);
      return `<sup class="fn-ref" id="fnref-${n}"><a href="#fn-${n}" aria-label="Footnote ${n}">[${n}]</a></sup>`;
    });
  });

  if (!order.length) return src;

  const items = order.map((key, idx) => {
    const n = idx + 1;
    const text = esc(defs.get(key)).replace(
      /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    return `<li id="fn-${n}">${text} <a href="#fnref-${n}" class="footnote-backref" aria-label="Back to reference ${n}">&#8617;</a></li>`;
  }).join('\n');

  return `${outLines.join('\n')}\n\n<section class="footnotes" aria-label="Footnotes"><p class="footnotes-title">Notes</p><ol>\n${items}\n</ol></section>\n`;
}

const CALLOUT_LABELS = {
  NOTE: 'Note',
  TIP: 'Tip',
  IMPORTANT: 'Important',
  WARNING: 'Warning',
};

/**
 * Converts GitHub-style callout blockquotes (`> [!NOTE] ...`) in sanitised HTML
 * into styled `<aside class="callout callout-note">` blocks.
 */
export function transformCallouts(html) {
  return String(html ?? '').replace(
    /<blockquote>\s*<p>\s*\[!(NOTE|TIP|IMPORTANT|WARNING)\](?:<br\s*\/?>|\s+)([\s\S]*?)<\/blockquote>/gi,
    (_m, rawKind, rest) => {
      const kind = rawKind.toUpperCase();
      const cls = kind.toLowerCase();
      const label = CALLOUT_LABELS[kind] || kind;
      return `<aside class="callout callout-${cls}"><p class="callout-title">${label}</p><p>${rest}</aside>`;
    }
  );
}

/** Extracts the first safe image URL in rendered essay HTML for dynamic social cards. */
export function firstImageOf(html, siteUrl = '') {
  const m = String(html ?? '').match(/<img\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
  const src = m ? decodeEntities(m[1] || m[2] || '').trim() : '';
  if (!src) return '';
  if (/^https:\/\//i.test(src)) return src;
  if (src.startsWith('/') && siteUrl) return `${siteUrl.replace(/\/+$/, '')}${src}`;
  return '';
}

/* ---------------- article HTML helpers (string based, no DOM) ---------------- */

const RESERVED_IDS = new Set([
  'main', 'article-title', 'article-body', 'lightbox', 'lightbox-img', 'lightbox-close', 'lightbox-caption',
  'toast-container', 'progress-bar', 'progress-container', 'main-nav', 'back-link', 'notes-list',
  'read-next-grid', 'rn-title', 'toc-title', 'bookmark-btn', 'scroll-top', 'dark-mode-toggle',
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
  return (
    `<details class="toc-card" id="toc-card" open>` +
    `<summary class="toc-title" id="toc-title"><span>Table of contents</span>${icon('chevronDown', 'toc-chevron')}</summary>` +
    `<nav aria-labelledby="toc-title"><ul>${items}</ul></nav>` +
    `</details>`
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

/* ---------------- shared markup ---------------- */

/** Order notes for the /notes list: newest pinned essay first (if any), then chronological. */
export function orderNotesForList(notes) {
  const idx = notes.findIndex((n) => n && n.featured);
  if (idx <= 0) return notes;
  return [notes[idx], ...notes.slice(0, idx), ...notes.slice(idx + 1)];
}

/** Note summary shape used everywhere: {id, slug, href?, title, excerpt, tags, createdAt, updatedAt, mins, featured?} */
export function noteCardMarkup(n, { featured = false, delay = 0, animate = true } = {}) {
  const href = n.href || `${ESSAY_PATH}/${n.slug}`;
  const tag = (n.tags && n.tags[0]) || '';
  const date = formatDate(n.createdAt || n.updatedAt);
  const style = animate ? ` style="animation-delay:${delay}s"` : ' style="animation:none;opacity:1"';
  const pinned = n.featured ? `<span class="pinned-badge">${icon('pin')} Pinned</span>` : '';
  return (
    `<a href="${esc(href)}" class="note-card${featured ? ' featured' : ''}" data-id="${esc(n.id)}"${style}>` +
    `<div><div class="note-meta"><span class="note-date">${date ? esc(date) + ' &bull; ' : ''}${esc(n.mins)} min read</span>` +
    `<span class="note-meta-badges">${pinned}${tag ? `<span class="note-tag-badge">${esc(tag)}</span>` : ''}</span></div>` +
    `<h3>${esc(n.title || 'Untitled')}</h3></div>` +
    `<p class="note-preview">${esc(n.excerpt || '')}</p></a>`
  );
}

/** Link used inside the home page "Latest essay" widget. */
export function latestWidgetMarkup(n) {
  const tag = (n.tags && n.tags[0]) || '';
  return (
    `<a class="latest-link" href="${esc(n.href || ESSAY_PATH + '/' + n.slug)}">` +
    `<span class="latest-header"><span class="latest-label">Latest essay</span>` +
    `<span class="latest-meta">${tag ? esc(tag) + ' &bull; ' : ''}${esc(n.mins)} min read</span></span>` +
    `<span class="latest-title">${esc(n.title || 'Untitled')}</span></a>`
  );
}

export function relatedNotes(all, current, count = 2) {
  const mine = new Set(current.tags || []);
  const overlap = (n) => (n.tags || []).filter((t) => mine.has(t)).length;
  return all
    .filter((n) => n.id !== current.id)
    .sort((a, b) => overlap(b) - overlap(a) || toMs(b.createdAt) - toMs(a.createdAt))
    .slice(0, count);
}

/** Minimal shared footer across public pages. */
export function footerMarkup(siteName = 'Sharath Kumar Gunti') {
  return (
    `<footer class="site-footer">` +
    `<span>&copy; ${new Date().getFullYear()} ${esc(siteName)}</span>` +
    `<nav class="footer-links" aria-label="Footer">` +
    `<a href="/">Home</a>` +
    `<a href="/notes">Notes</a>` +
    `<a href="/rss.xml">${icon('rss')} RSS</a>` +
    `</nav></footer>`
  );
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
      `<h2 class="read-next-title" id="rn-title">${icon('layerGroup')} Keep reading</h2>` +
      `<div class="notes-grid" id="read-next-grid">${related
        .map((n, i) => noteCardMarkup(n, { delay: i * 0.08 }))
        .join('')}</div></section>`
    : '';
  return (
    `<article class="article${tocHtml ? ' has-toc' : ''}" data-note-id="${esc(id)}" data-title="${esc(title)}">` +
    `<header class="article-header">` +
    tagRow +
    `<h1 class="article-title" id="article-title" tabindex="-1">${esc(title)}</h1>` +
    `<div class="author-byline"><img src="/profile_photo.jpg" alt="Sharath Kumar Gunti" class="author-pic" width="52" height="52" loading="lazy" decoding="async">` +
    `<div class="author-info"><p class="author-name">Sharath Kumar Gunti</p><p class="author-date">${esc(dateLine)}</p></div></div>` +
    `</header>` +
    tocHtml +
    `<div class="note-body" id="article-body">${bodyHtml}</div>` +
    `<div class="share-section"><span class="share-title">Enjoyed this essay?</span><div class="share-buttons">` +
    `<button type="button" class="share-btn" id="bookmark-btn" aria-pressed="false" aria-label="Save for later" title="Save for later">${icon('bookmark')}</button>` +
    `<div class="share-divider" aria-hidden="true"></div>` +
    `<button type="button" class="share-btn" id="copy-link-btn" aria-label="Copy link" title="Copy link">${icon('link')}</button>` +
    `<button type="button" class="share-btn" id="share-x-btn" aria-label="Share on X" title="Share on X">${icon('xTwitter')}</button>` +
    `<button type="button" class="share-btn" id="share-wa-btn" aria-label="Share on WhatsApp" title="Share on WhatsApp">${icon('whatsapp')}</button>` +
    `<button type="button" class="share-btn" id="share-tg-btn" aria-label="Share on Telegram" title="Share on Telegram">${icon('telegram')}</button>` +
    `<button type="button" class="share-btn" id="share-native-btn" aria-label="Share" title="Share" hidden>${icon('shareNodes')}</button>` +
    `</div></div>` +
    rel +
    `</article>`
  );
}
