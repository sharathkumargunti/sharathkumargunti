#!/usr/bin/env node
// Builds the deployable site into dist/. Runs inside the GitHub Action just before
// every deploy (on push, every 6 hours, and when you press "Deploy" in the admin
// panel). It never changes your Firestore data.
//
// What it does:
//   1. copies the static files (pages, fonts, images, vendor libraries, sw.js)
//   2. fingerprints every CSS and JS file so it can be cached for a year
//   3. renders one real page per essay, with its own metadata and social card
//   4. fills the SSR markers in the pages, the icon sprite and the build stamp
//   5. writes notes-index.json, search-index.json, sitemap.xml and rss.xml
//
// If anything goes wrong it exits non-zero, so the deploy step never runs and the
// live site keeps its previous version.

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { firebaseConfig, SITE } from '../assets/firebase-config.js';
import { spriteFor } from '../assets/icons.js';
import {
  ESSAY_PATH, esc, stripHtml, toMs, toIso, tagsOf, readingMinutes, makeExcerpt, bylineDate, slugify,
  assignSlugs, addHeadingIds, tocMarkup, purifyHook, jsonForScript, noteCardMarkup, articleMarkup,
  relatedNotes, latestRowsMarkup, socialLinksMarkup, personSchema, ogImageFor, formatDate,
} from '../assets/util.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');

/* ------------------------------------------------------------------ */
/* Firestore REST                                                      */
/* ------------------------------------------------------------------ */

export function decodeValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
  if ('mapValue' in v) {
    return Object.fromEntries(
      Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decodeValue(x)])
    );
  }
  return null;
}

export function decodeDocument(d) {
  const fields = Object.fromEntries(
    Object.entries(d.fields || {}).map(([k, v]) => [k, decodeValue(v)])
  );
  return { id: String(d.name).split('/').pop(), ...fields, createTime: d.createTime, updateTime: d.updateTime };
}

export async function fetchCollection(name, {
  projectId, apiKey, base = 'https://firestore.googleapis.com', referer, fetchImpl = fetch,
} = {}) {
  const docs = [];
  let pageToken = '';
  do {
    const url = new URL(`${base}/v1/projects/${projectId}/databases/(default)/documents/${name}`);
    url.searchParams.set('pageSize', '100');
    if (apiKey) url.searchParams.set('key', apiKey);
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const res = await fetchImpl(url, { headers: referer ? { Referer: referer } : {} });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 400);
      let hint = '';
      if (res.status === 403) {
        hint = '\n  Hint: the "notes" collection must allow public reads in firestore.rules, and if you restricted ' +
          'the API key by HTTP referrer, the site address must be on its list.';
      }
      throw new Error(`Firestore answered ${res.status} for "${name}": ${body}${hint}`);
    }
    const json = await res.json();
    for (const d of json.documents || []) docs.push(decodeDocument(d));
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return docs;
}

/* ------------------------------------------------------------------ */
/* Notes -> page models                                                */
/* ------------------------------------------------------------------ */

export function prepareNotes(rawNotes, render) {
  const slugs = assignSlugs(rawNotes);
  const prepared = rawNotes.map((n) => {
    const html = render(String(n.content ?? ''));
    const { html: bodyHtml, headings } = addHeadingIds(html);
    const plain = stripHtml(html);
    const manual = String(n.excerpt ?? '').trim();
    return {
      id: n.id,
      slug: slugs.get(n.id),
      title: String(n.title ?? '').trim() || 'Untitled',
      tags: tagsOf(n),
      createdAt: toIso(n.createdAt) || toIso(n.createTime),
      updatedAt: toIso(n.updatedAt),
      excerpt: manual || makeExcerpt(plain, 240),
      mins: readingMinutes(plain),
      bodyHtml,
      headings,
      plain,
      previousSlugs: Array.isArray(n.previousSlugs) ? n.previousSlugs.map(slugify).filter(Boolean) : [],
    };
  });
  prepared.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt) || a.slug.localeCompare(b.slug));
  return prepared;
}

export const summaryOf = (n) => ({
  id: n.id, slug: n.slug, title: n.title, excerpt: n.excerpt, tags: n.tags,
  createdAt: n.createdAt, updatedAt: n.updatedAt, mins: n.mins,
});

/* ------------------------------------------------------------------ */
/* Asset fingerprinting                                                */
/* ------------------------------------------------------------------ */

const ASSET_RE = /\/assets\/([\w.-]+\.(?:css|js))/g;

const shortHash = (text) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 10);

function rewriteAssetRefs(text, map) {
  return text.replace(ASSET_RE, (whole, name) => (map.has(name) ? `/assets/${map.get(name)}` : whole));
}

/**
 * Fingerprints every top-level CSS/JS file in assets/.
 *
 * A file's hash depends on its own bytes, and those bytes contain the hashed
 * names of the files it imports, so this iterates until the names stop changing.
 * A stale hash here would mean a cached module importing a file that no longer
 * exists, which is exactly the bug fingerprints are meant to prevent.
 */
export async function hashAssets(assetsDir, outAssetsDir, { copy = true } = {}) {
  const entries = await fs.readdir(assetsDir, { withFileTypes: true });
  const names = entries
    .filter((e) => e.isFile() && /\.(css|js)$/.test(e.name))
    .map((e) => e.name)
    .sort();

  const contents = new Map();
  for (const n of names) contents.set(n, await fs.readFile(path.join(assetsDir, n), 'utf8'));

  let map = new Map(names.map((n) => [n, n]));
  for (let i = 0; i < 10; i += 1) {
    const next = new Map();
    for (const n of names) {
      const rewritten = rewriteAssetRefs(contents.get(n), map);
      next.set(n, n.replace(/\.(css|js)$/, `.${shortHash(rewritten)}.$1`));
    }
    const stable = names.every((n) => map.get(n) === next.get(n));
    map = next;
    if (stable) break;
  }

  if (copy) {
    await fs.mkdir(outAssetsDir, { recursive: true });
    for (const n of names) {
      const body = rewriteAssetRefs(contents.get(n), map);
      await fs.writeFile(path.join(outAssetsDir, map.get(n)), body);
    }
  }
  return map;
}

/* ------------------------------------------------------------------ */
/* Icons per page                                                      */
/* ------------------------------------------------------------------ */

// Icons the page's JavaScript injects after load, which a scan of the HTML
// cannot see. Kept per page so the sprite stays small.
const RUNTIME_ICONS = {
  'index.html': ['alert', 'check-circle', 'x-circle', 'loader', 'send', 'arrow-right', 'bookmark'],
  'notes.html': ['search', 'alert', 'retry', 'x-circle', 'check-circle', 'arrow-right', 'bookmark',
    'bookmark-solid', 'copy', 'link', 'share', 'printer', 'x', 'whatsapp', 'telegram', 'pen', 'loader', 'arrow-left'],
  essay: ['bookmark', 'bookmark-solid', 'copy', 'link', 'share', 'printer', 'x', 'whatsapp', 'telegram',
    'check-circle', 'alert', 'arrow-right', 'arrow-left', 'loader'],
  'about.html': [],
  'privacy.html': [],
};

function iconsFor(html, pageKey) {
  const found = [...html.matchAll(/#i-([a-z0-9-]+)/g)].map((m) => m[1]);
  const extra = RUNTIME_ICONS[pageKey] || [];
  return [...new Set([...found, ...extra])];
}

/* ------------------------------------------------------------------ */
/* Page templates                                                      */
/* ------------------------------------------------------------------ */

const THEME_INIT = `<script>
(function () {
  try {
    var t = localStorage.getItem('theme');
    var dark = t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark-mode');
  } catch (e) {}
})();
</script>`;

const FOOTER = (site) => `<footer class="site-footer">
  <p>&copy; <span data-year>${new Date().getFullYear()}</span> ${esc(site.name)}</p>
  <nav aria-label="Footer">
    <a href="/">Home</a>
    <a href="/notes">Notes</a>
    <a href="/about">About</a>
    <a href="/rss.xml">RSS</a>
    <a href="/privacy">Privacy</a>
    <a href="/#contact">Contact</a>
  </nav>
  <p class="site-version"><!--SSR:VERSION-->v dev<!--/SSR:VERSION--></p>
</footer>`;

export function renderEssayPage(note, summaries, site = SITE, { ogSlugs = new Set() } = {}) {
  const url = `${site.url}${ESSAY_PATH}/${note.slug}`;
  const desc = makeExcerpt(note.excerpt, 158);
  const modified = note.updatedAt || note.createdAt;
  const og = ogImageFor(note.tags, site, ogSlugs);
  const article = articleMarkup({
    id: note.id,
    title: note.title,
    tags: note.tags,
    dateLine: bylineDate(note.createdAt, note.updatedAt, note.mins),
    bodyHtml: note.bodyHtml,
    tocHtml: tocMarkup(note.headings),
    related: relatedNotes(summaries, note),
  });

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: note.title,
        description: desc,
        image: [og.url],
        ...(note.createdAt ? { datePublished: note.createdAt } : {}),
        ...(modified ? { dateModified: modified } : {}),
        author: { '@type': 'Person', name: site.name, url: `${site.url}/` },
        publisher: { '@type': 'Person', name: site.name, url: `${site.url}/` },
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        ...(note.tags.length ? { keywords: note.tags.join(', '), articleSection: note.tags[0] } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${site.url}/` },
          { '@type': 'ListItem', position: 2, name: 'Notes', item: `${site.url}/notes` },
          { '@type': 'ListItem', position: 3, name: note.title, item: url },
        ],
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(note.title)} | ${esc(site.name)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#FCE5CD" id="theme-color-meta">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="application/rss+xml" title="Notes &amp; Essays | ${esc(site.name)}" href="/rss.xml">
<link rel="preload" href="/assets/fonts/lora.woff2" as="font" type="font/woff2" crossorigin>

<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="${esc(note.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(og.url)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(og.alt)}">
${note.createdAt ? `<meta property="article:published_time" content="${esc(note.createdAt)}">\n` : ''}${modified ? `<meta property="article:modified_time" content="${esc(modified)}">\n` : ''}<meta property="article:author" content="${esc(site.url)}/">
${note.tags.map((t) => `<meta property="article:tag" content="${esc(t)}">`).join('\n')}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(note.title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(og.url)}">
<meta name="twitter:image:alt" content="${esc(og.alt)}">
<script type="application/ld+json">${jsonForScript(ld)}</script>

${THEME_INIT}

<link rel="modulepreload" href="/assets/essay.js">
<link rel="modulepreload" href="/assets/article.js">
<link rel="stylesheet" href="/assets/fonts.css">
<link rel="stylesheet" href="/assets/tokens.css">
<link rel="stylesheet" href="/assets/base.css">
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/print.css" media="print">
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<!--SSR:ICONS--><!--/SSR:ICONS-->
<div id="progress-container" aria-hidden="true"><div id="progress-bar"></div></div>
<nav class="top-nav" id="main-nav" aria-label="Site">
  <a href="/notes" class="back-link" id="back-link"><svg class="ic" width="24" height="24" aria-hidden="true" focusable="false"><use href="#i-arrow-left"></use></svg> <span id="back-text">All Notes</span></a>
  <button type="button" class="theme-toggle" id="dark-mode-toggle" aria-label="Switch to dark theme" aria-pressed="false" title="Toggle theme"><svg class="ic ic-sun" width="24" height="24" aria-hidden="true" focusable="false"><use href="#i-sun"></use></svg><svg class="ic ic-moon" width="24" height="24" aria-hidden="true" focusable="false"><use href="#i-moon"></use></svg></button>
</nav>
<div id="lightbox" class="lightbox-overlay" role="dialog" aria-modal="true" aria-label="Image viewer" aria-hidden="true" tabindex="-1"><img id="lightbox-img" class="lightbox-img" alt=""></div>
<button type="button" id="scroll-top" class="scroll-top-btn" aria-label="Scroll to top"><svg class="ic" width="24" height="24" aria-hidden="true" focusable="false"><use href="#i-arrow-up"></use></svg></button>
<main id="main">
<div class="reading-wrapper">
${article}
</div>
</main>
${FOOTER(site)}
<div id="toast-container" role="status" aria-live="polite"></div>
<script type="module" src="/assets/essay.js"></script>
</body>
</html>
`;
}

export function renderRedirectPage(toSlug, site = SITE) {
  const to = `${ESSAY_PATH}/${toSlug}`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Redirecting</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(site.url + to)}">
<meta http-equiv="refresh" content="0; url=${esc(to)}">
</head><body><p>This essay has a new address: <a href="${esc(to)}">${esc(site.url + to)}</a></p>
<script>location.replace(${JSON.stringify(to)});</script></body></html>
`;
}

/* ------------------------------------------------------------------ */
/* Sitemap, RSS, marker injection                                      */
/* ------------------------------------------------------------------ */

export function buildSitemap(notes, site = SITE) {
  const day = (iso) => (iso ? iso.slice(0, 10) : '');
  const newest = notes.reduce((m, n) => Math.max(m, toMs(n.updatedAt || n.createdAt)), 0);
  const newestDay = newest ? new Date(newest).toISOString().slice(0, 10) : '';
  const urls = [
    { loc: `${site.url}/`, lastmod: newestDay },
    { loc: `${site.url}/notes`, lastmod: newestDay },
    { loc: `${site.url}/about`, lastmod: '' },
    { loc: `${site.url}/privacy`, lastmod: '' },
    ...notes.map((n) => ({ loc: `${site.url}${ESSAY_PATH}/${n.slug}`, lastmod: day(n.updatedAt || n.createdAt) })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url>\n    <loc>${esc(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}\n  </url>`).join('\n') +
    `\n</urlset>\n`;
}

const xmlEsc = (s) => esc(String(s ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ''));

export function buildRss(notes, site = SITE, now = new Date()) {
  const items = notes.slice(0, 30).map((n) => {
    const link = `${site.url}${ESSAY_PATH}/${n.slug}`;
    const body = String(n.bodyHtml || '').replace(/]]>/g, ']]&gt;');
    return [
      '    <item>',
      `      <title>${xmlEsc(n.title)}</title>`,
      `      <link>${esc(link)}</link>`,
      `      <guid isPermaLink="true">${esc(link)}</guid>`,
      n.createdAt ? `      <pubDate>${new Date(n.createdAt).toUTCString()}</pubDate>` : null,
      `      <description>${xmlEsc(n.excerpt)}</description>`,
      body ? `      <content:encoded><![CDATA[${body}]]></content:encoded>` : null,
      `      <dc:creator>${xmlEsc(site.name)}</dc:creator>`,
      ...n.tags.map((t) => `      <category>${xmlEsc(t)}</category>`),
      '    </item>',
    ].filter(Boolean).join('\n');
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Notes &amp; Essays | ${xmlEsc(site.name)}</title>
    <link>${esc(site.url)}/notes</link>
    <atom:link href="${esc(site.url)}/rss.xml" rel="self" type="application/rss+xml"/>
    <description>Deep dives into UPSC CSE topics, geopolitics, Indian defense, the economy and AI.</description>
    <language>en-in</language>
    <lastBuildDate>${now.toUTCString()}</lastBuildDate>
${items.join('\n')}
  </channel>
</rss>
`;
}

/** Replaces what sits between <!--SSR:NAME--> and <!--/SSR:NAME--> (markers are kept). */
export function injectMarker(html, name, content) {
  const re = new RegExp(`(<!--SSR:${name}-->)[\\s\\S]*?(<!--\\/SSR:${name}-->)`);
  if (!re.test(html)) throw new Error(`Marker <!--SSR:${name}--> was not found. Was it removed from the page?`);
  return html.replace(re, (_m, open, close) => open + content + close);
}

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */

const PAGES = ['index.html', 'notes.html', 'about.html', 'privacy.html', '404.html', 'offline.html', 'adminwithpassword.html'];

const COPY_FILES = [
  'favicon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'profile-132.webp', 'profile-264.webp', 'profile-396.webp', 'profile-264.jpg',
  'site.webmanifest', 'robots.txt', 'sw.js', 'googlefee425d75b6a786f.html',
];

const COPY_DIRS = ['assets', 'og'];

async function copyDir(from, to, skip = () => false) {
  await fs.mkdir(to, { recursive: true });
  for (const e of await fs.readdir(from, { withFileTypes: true })) {
    const src = path.join(from, e.name);
    const dst = path.join(to, e.name);
    if (skip(e.name)) continue;
    if (e.isDirectory()) await copyDir(src, dst);
    else await fs.copyFile(src, dst);
  }
}

export async function build({ root = ROOT, out = null, rawNotes, render, site = SITE, now = new Date() } = {}) {
  const dist = out || path.join(root, 'dist');
  const notes = prepareNotes(rawNotes, render);
  if (!notes.length && !process.env.ALLOW_EMPTY) {
    throw new Error('Firestore returned no notes. Refusing to publish an empty site. ' +
      '(Set ALLOW_EMPTY=1 if that is really what you want.)');
  }
  const summaries = notes.map(summaryOf);

  // 1. a clean output folder
  await fs.rm(dist, { recursive: true, force: true });
  await fs.mkdir(dist, { recursive: true });

  // 2. static files
  for (const f of COPY_FILES) {
    try { await fs.copyFile(path.join(root, f), path.join(dist, f)); } catch { /* optional file */ }
  }
  for (const d of COPY_DIRS) {
    await copyDir(path.join(root, d), path.join(dist, d), (name) => /\.(css|js)$/.test(name) && d === 'assets');
  }

  // 3. fingerprinted CSS and JS
  const assetMap = await hashAssets(path.join(root, 'assets'), path.join(dist, 'assets'));

  // 4. social cards that exist on disk
  const ogSlugs = new Set(
    (await fs.readdir(path.join(root, 'og')))
      .filter((f) => /^og-.+\.png$/.test(f))
      .map((f) => f.replace(/^og-/, '').replace(/\.png$/, ''))
  );

  // 5. the build stamp: date plus a short hash of what went into the build
  const stampSource = [
    ...assetMap.values(),
    ...notes.map((n) => `${n.slug}:${n.updatedAt || n.createdAt}`),
    now.toISOString(),
  ].join('|');
  const buildId = shortHash(stampSource).slice(0, 7);
  const stampDay = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const stamp = `v${stampDay} &middot; ${buildId}`;

  // 6. essays
  const essaysDir = path.join(dist, ESSAY_PATH.slice(1));
  await fs.mkdir(essaysDir, { recursive: true });
  for (const n of notes) {
    let html = renderEssayPage(n, summaries, site, { ogSlugs });
    html = injectMarker(html, 'ICONS', spriteFor(iconsFor(html, 'essay')));
    html = injectMarker(html, 'VERSION', stamp);
    await fs.writeFile(path.join(essaysDir, `${n.slug}.html`), rewriteAssetRefs(html, assetMap));
  }

  // Old addresses of renamed essays keep working
  const taken = new Set(notes.map((n) => n.slug));
  let redirects = 0;
  for (const n of notes) {
    for (const old of n.previousSlugs) {
      if (taken.has(old)) continue;
      taken.add(old);
      await fs.writeFile(path.join(essaysDir, `${old}.html`), renderRedirectPage(n.slug, site));
      redirects += 1;
    }
  }

  // 7. data files
  const builtAt = now.toISOString();
  await fs.writeFile(path.join(dist, 'notes-index.json'), JSON.stringify({ builtAt, notes: summaries }));
  await fs.writeFile(
    path.join(dist, 'search-index.json'),
    JSON.stringify(Object.fromEntries(notes.map((n) => [n.slug, n.plain.slice(0, 2000)])))
  );
  await fs.writeFile(path.join(dist, 'sitemap.xml'), buildSitemap(notes, site));
  await fs.writeFile(path.join(dist, 'rss.xml'), buildRss(notes, site, now));

  // 8. the service worker, versioned so a deploy clears the old cache
  try {
    const sw = await fs.readFile(path.join(root, 'sw.js'), 'utf8');
    await fs.writeFile(path.join(dist, 'sw.js'), sw.replaceAll('__VERSION__', buildId));
  } catch { /* offline support is optional */ }

  // 9. the pages
  const socials = socialLinksMarkup(site);
  const homeSchema = `<script type="application/ld+json">${jsonForScript({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${site.url}/#website`,
        url: `${site.url}/`,
        name: site.name,
        description: site.role,
        inLanguage: 'en-IN',
      },
      personSchema(site),
    ],
  })}</script>`;

  const aboutSchema = `<script type="application/ld+json">${jsonForScript({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: personSchema(site),
    url: `${site.url}/about`,
  })}</script>`;

  const recent = summaries.slice(0, 4)
    .map((n) => `<a href="${esc(`${ESSAY_PATH}/${n.slug}`)}">${esc(n.title)}</a>`)
    .join('');

  const fills = {
    'index.html': (html) => {
      html = injectMarker(html, 'LATEST', latestRowsMarkup(summaries, 3));
      html = injectMarker(html, 'SOCIALS', socials);
      html = injectMarker(html, 'SCHEMA', homeSchema);
      html = injectMarker(html, 'HOME', `<script type="application/json" id="ssr-home">${jsonForScript({
        builtAt, buildId, ids: summaries.map((n) => n.id),
      })}</script>`);
      return html;
    },
    'about.html': (html) => injectMarker(injectMarker(html, 'SOCIALS', socials), 'SCHEMA', aboutSchema),
    'notes.html': (html) => {
      html = injectMarker(html, 'NOTES', summaries
        .map((n, i) => noteCardMarkup(n, { featured: i === 0, delay: 0, animate: false })).join(''));
      html = html.replace('id="notes-list" aria-busy="true"', 'id="notes-list" aria-busy="false"');
      html = injectMarker(html, 'NOTESJSON',
        `<script type="application/json" id="ssr-notes">${jsonForScript(summaries)}</script>`);
      return html;
    },
    '404.html': (html) => (recent ? injectMarker(html, 'RECENT', `<ul>${recent}</ul>`) : html),
    'privacy.html': (html) => html,
    'offline.html': (html) => html,
    'adminwithpassword.html': (html) => html,
  };

  for (const page of PAGES) {
    let html = await fs.readFile(path.join(root, page), 'utf8');
    if (fills[page]) html = fills[page](html);
    if (html.includes('<!--SSR:VERSION-->')) html = injectMarker(html, 'VERSION', stamp);
    if (html.includes('<!--SSR:ICONS-->')) html = injectMarker(html, 'ICONS', spriteFor(iconsFor(html, page)));
    html = rewriteAssetRefs(html, assetMap);
    await fs.writeFile(path.join(dist, page), html);
  }

  return {
    count: notes.length,
    redirects,
    builtAt,
    buildId,
    stamp,
    slugs: notes.map((n) => n.slug),
    assets: Object.fromEntries(assetMap),
    dist,
  };
}

/* ------------------------------------------------------------------ */
/* Markdown -> sanitised HTML (same libraries as the browser reader)   */
/* ------------------------------------------------------------------ */

export async function createRenderer(site = SITE) {
  const [{ marked }, { JSDOM }, { default: createDOMPurify }] = await Promise.all([
    import('marked'), import('jsdom'), import('dompurify'),
  ]);
  const DOMPurify = createDOMPurify(new JSDOM('').window);
  const siteHost = new URL(site.url).hostname;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => purifyHook(node, siteHost));
  return (markdown) => DOMPurify.sanitize(marked.parse(String(markdown ?? '')));
}

/* ------------------------------------------------------------------ */
/* Fixtures: build the real site without Firestore                     */
/* ------------------------------------------------------------------ */

const FIXTURES = [
  {
    id: 'fix1',
    title: 'The Rafale deal and the shape of Indian procurement',
    tags: ['Defense', 'Geopolitics'],
    createdAt: '2026-11-02T06:00:00Z',
    updatedAt: '2026-11-09T06:00:00Z',
    content: `## Why the paperwork matters

A defence deal is not one decision. It is a stack of them, each with its own
veto player, and the shape of the final contract tells you who won.

## Offsets

The offset clause is where the industrial policy lives.

| Year | Signed |
| --- | --- |
| 2016 | 36 aircraft |
| 2025 | 26 aircraft |

> An offset that is never enforced is a discount with extra steps.

\`\`\`js
const deal = { aircraft: 36, offset: 0.5 };
\`\`\`
`,
  },
  {
    id: 'fix2',
    title: 'What the budget actually says about defence manufacturing',
    tags: ['Economy', 'Defense'],
    createdAt: '2026-10-14T06:00:00Z',
    content: `## The headline number

Capital outlay is the line that matters, not the total.

## Where it goes

Most of it is committed years in advance, which is why a new announcement takes
three budgets to show up as a factory.
`,
  },
  {
    id: 'fix3',
    title: 'AI in Indian governance: three quiet experiments',
    tags: ['AI & Tech'],
    createdAt: '2026-09-20T06:00:00Z',
    content: `## The pattern

Every successful deployment starts with a boring back-office task.

## What to watch

Procurement rules, not model quality, decide whether any of this ships.
`,
  },
];

async function main() {
  const fixtures = process.argv.includes('--fixtures') || process.env.BUILD_FIXTURES === '1';
  let rawNotes;
  if (fixtures) {
    rawNotes = FIXTURES;
    console.log(`Building with ${rawNotes.length} fixture essays (no Firestore call).`);
  } else {
    const projectId = process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId;
    const apiKey = process.env.FIREBASE_API_KEY || firebaseConfig.apiKey;
    const base = process.env.FIRESTORE_REST_BASE || 'https://firestore.googleapis.com';
    console.log(`Reading notes from Firestore project "${projectId}" ...`);
    rawNotes = await fetchCollection('notes', { projectId, apiKey, base, referer: `${SITE.url}/` });
    console.log(`  ${rawNotes.length} note(s) found`);
  }

  const render = await createRenderer();
  const result = await build({ rawNotes, render });

  console.log(`Built ${result.count} essay page(s)` + (result.redirects ? ` and ${result.redirects} redirect(s)` : '') +
    ` into dist/ (build ${result.buildId}):`);
  result.slugs.forEach((s) => console.log(`  ${ESSAY_PATH}/${s}`));
  console.log('Fingerprinted assets:');
  for (const [from, to] of Object.entries(result.assets)) console.log(`  ${from} -> ${to}`);
  console.log('Wrote notes-index.json, search-index.json, sitemap.xml, rss.xml and filled every page.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    const msg = err && err.message ? err.message : String(err);
    console.error(`\nSite build failed: ${msg}`);
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=Site build failed::${msg.split('\n')[0]}`);
    process.exit(1);
  });
}
