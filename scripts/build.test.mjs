// Run with:  npm test      (no extra packages needed)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  slugify, assignSlugs, addHeadingIds, tocMarkup, stripHtml, esc, makeExcerpt, jsonForScript, purifyHook,
  highlightText, tagCounts, topicsMarkup, homeWritingMarkup, neighborsOf, pagerMarkup, bylineParts, bylineDate,
  noteCardMarkup, siteHeaderMarkup, siteFooterMarkup, socialGridMarkup, recentListMarkup, latestWidgetMarkup, statsMarkup, searchTriggerMarkup, articleMarkup, wrapTables,
} from '../assets/util.js';
import { icon, ICON_NAMES } from '../assets/icons.js';
import { SITE } from '../assets/firebase-config.js';
import {
  decodeDocument, prepareNotes, buildSitemap, buildRss, absolutizeHtml, injectMarker, renderEssayPage, build, fetchCollection,
} from './build.mjs';

const fakeRender = (md) => md.split('\n\n')
  .map((p) => (p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p)}</p>`)).join('');

test('slugify', () => {
  assert.equal(slugify("India's Rafale deal: what next?"), 'indias-rafale-deal-what-next');
  assert.equal(slugify('  Café & Crème  '), 'cafe-and-creme');
  assert.equal(slugify('తెలంగాణ'), '');
});

test('assignSlugs: unique, deterministic, oldest keeps the clean slug', () => {
  const notes = [
    { id: 'b2', title: 'Same title', createdAt: '2026-02-01T00:00:00Z' },
    { id: 'a1', title: 'Same title', createdAt: '2026-01-01T00:00:00Z' },
    { id: 'c3', title: 'Index', createdAt: '2026-03-01T00:00:00Z' },
    { id: 'XyZ123456', title: '', createdAt: '2026-04-01T00:00:00Z' },
    { id: 'd4', title: 'Whatever', slug: 'My Custom Slug!', createdAt: '2026-05-01T00:00:00Z' },
  ];
  const m = assignSlugs(notes);
  assert.equal(m.get('a1'), 'same-title');
  assert.equal(m.get('b2'), 'same-title-2');
  assert.equal(m.get('c3'), 'index-2'); // "index" is reserved
  assert.equal(m.get('XyZ123456'), 'note-xyz123');
  assert.equal(m.get('d4'), 'my-custom-slug');
});

test('addHeadingIds + toc', () => {
  const { html, headings } = addHeadingIds('<h2>Main</h2><p>x</p><h3 id="old">Why? Why?</h3><h2>Main</h2>');
  assert.deepEqual(headings.map((h) => h.id), ['section-main', 'why-why', 'section-main-2']);
  assert.match(html, /<h3 id="why-why">/);
  assert.equal(tocMarkup(headings.slice(0, 2)), '');
  assert.match(tocMarkup(headings), /href="#why-why"/);
});

test('stripHtml / esc / makeExcerpt', () => {
  assert.equal(stripHtml('<p>A &amp; B&nbsp;<b>C</b></p><script>x()</script>'), 'A & B C');
  assert.equal(esc(`"'<>&`), '&#34;&#39;&#60;&#62;&#38;');
  const long = 'word '.repeat(100);
  assert.ok(makeExcerpt(long, 50).length <= 51);
  assert.match(makeExcerpt(long, 50), /…$/);
  assert.equal(jsonForScript({ a: '</script>' }), '{"a":"\\u003c/script>"}');
});

test('decodeDocument handles Firestore REST value types', () => {
  const d = decodeDocument({
    name: 'projects/p/databases/(default)/documents/notes/abc123',
    fields: {
      title: { stringValue: 'T' }, n: { integerValue: '5' }, ok: { booleanValue: true },
      createdAt: { timestampValue: '2026-01-02T03:04:05Z' },
      tags: { arrayValue: { values: [{ stringValue: 'x' }, { stringValue: 'y' }] } },
      empty: { arrayValue: {} },
    },
    createTime: '2026-01-02T03:04:05Z',
  });
  assert.equal(d.id, 'abc123');
  assert.deepEqual(d.tags, ['x', 'y']);
  assert.deepEqual(d.empty, []);
  assert.equal(d.n, 5);
});

test('essay page: metadata is present and hostile titles are escaped', () => {
  const notes = prepareNotes([{
    id: 'n1', title: 'A "quoted" <b>title</b> & more', tags: ['AI & Tech'], createdAt: '2026-01-02T03:04:05Z',
    content: '## Part one\n\nHello world.\n\n## Part two\n\nMore.\n\n## Part three\n\nEnd.',
  }], fakeRender);
  const page = renderEssayPage(notes[0], notes.map((n) => ({ ...n })));
  assert.match(page, /<link rel="canonical" href="https:\/\/sharathkumargunti\.web\.app\/essays\/a-quoted-b-title-b-and-more">/);
  assert.match(page, /property="og:title" content="A &#34;quoted&#34; &#60;b&#62;title&#60;\/b&#62; &#38; more"/);
  assert.match(page, /<nav class="toc" id="toc"/);
  assert.match(page, /<script type="module" src="\/assets\/essay\.js">/);
  assert.match(page, /"@type":"BreadcrumbList"/);
  assert.match(page, /<script type="speculationrules">\{"prefetch"/);
  assert.match(page, /id="header-title"/);
  assert.match(page, /data-open-palette/);
  assert.match(page, /<p class="print-source">Read online: https:\/\/sharathkumargunti\.web\.app\/essays\//);
  assert.ok(!page.includes('<b>title</b>'));
  assert.ok(!page.includes('font-awesome'), 'no icon font any more');
});

test('injectMarker keeps markers and tolerates $ in content', () => {
  const html = 'a<!--SSR:X-->old<!--/SSR:X-->b';
  assert.equal(injectMarker(html, 'X', 'cost $& $1'), 'a<!--SSR:X-->cost $& $1<!--/SSR:X-->b');
  assert.throws(() => injectMarker(html, 'NOPE', ''), /NOPE/);
});

test('sitemap and rss escape special characters and strip XML control chars', () => {
  const notes = prepareNotes([{
    id: 'n1', title: 'Tom &\x00\x08 Jerry', createdAt: '2026-01-02T03:04:05Z', content: 'Hi\x1F there',
  }], fakeRender);
  assert.match(buildSitemap(notes), /<loc>https:\/\/sharathkumargunti\.web\.app\/essays\/tom-and-jerry<\/loc>/);
  const rss = buildRss(notes);
  assert.match(rss, /<title>Tom &#38; Jerry<\/title>/);
  assert.match(rss, /<description>Hi there<\/description>/);
  assert.match(rss, /<content:encoded><!\[CDATA\[<p>Hi there<\/p>\]\]><\/content:encoded>/);
  assert.ok(!/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(rss));
});

test('rss full content: links become absolute and ]]> cannot break out of CDATA', () => {
  assert.equal(
    absolutizeHtml('<a href="/notes">n</a><img src="/a.png"><a href="//cdn.x/y">c</a><a href="https://z/">z</a>', 'https://s.example'),
    '<a href="https://s.example/notes">n</a><img src="https://s.example/a.png"><a href="//cdn.x/y">c</a><a href="https://z/">z</a>'
  );
  // Attribute values can hold a raw "]]>" even in sanitised HTML, so the feed must split the CDATA section there
  const rss = buildRss([{ slug: 's', title: 'T', excerpt: 'e', tags: [], createdAt: '2026-01-02T03:04:05Z', bodyHtml: '<a title="]]>">x</a>' }]);
  assert.ok(!rss.includes('title="]]>"'));
  assert.match(rss, /title="\]\]\]\]><!\[CDATA\[>"/);
});

test('purifyHook: external links open in a new tab, images are lazy', () => {
  const mk = (name, attrs) => ({ nodeName: name, attrs: { ...attrs }, getAttribute(k) { return this.attrs[k] ?? null; }, setAttribute(k, v) { this.attrs[k] = v; } });
  const ext = mk('A', { href: 'https://example.com/x' });
  const own = mk('A', { href: 'https://sharathkumargunti.web.app/notes' });
  const img = mk('IMG', { src: '/a.png' });
  purifyHook(ext, 'sharathkumargunti.web.app');
  purifyHook(own, 'sharathkumargunti.web.app');
  purifyHook(img, 'sharathkumargunti.web.app');
  assert.equal(ext.attrs.target, '_blank');
  assert.equal(ext.attrs.rel, 'noopener noreferrer');
  assert.equal(own.attrs.target, undefined);
  assert.equal(img.attrs.loading, 'lazy');
});

test('fetchCollection pages through results and explains 403', async () => {
  const pages = [
    { documents: [{ name: 'x/notes/a', fields: {} }], nextPageToken: 't1' },
    { documents: [{ name: 'x/notes/b', fields: {} }] },
  ];
  const seen = [];
  const ok = await fetchCollection('notes', {
    projectId: 'p', apiKey: 'k', referer: 'https://r/',
    fetchImpl: async (url, opts) => { seen.push({ url: String(url), referer: opts.headers.Referer }); return { ok: true, json: async () => pages.shift() }; },
  });
  assert.deepEqual(ok.map((d) => d.id), ['a', 'b']);
  assert.match(seen[1].url, /pageToken=t1/);
  assert.equal(seen[0].referer, 'https://r/');
  await assert.rejects(
    fetchCollection('notes', { projectId: 'p', fetchImpl: async () => ({ ok: false, status: 403, text: async () => 'denied' }) }),
    /403[\s\S]*Hint/
  );
});

test('build writes pages, indexes and fills the markers; refuses an empty site', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'site-'));
  await fs.writeFile(path.join(root, 'notes.html'), '<div id="notes-list" aria-busy="true"><!--SSR:NOTES-->x<!--/SSR:NOTES--></div><!--SSR:NOTESJSON--><script type="application/json" id="ssr-notes">[]</script><!--/SSR:NOTESJSON-->');
  await fs.writeFile(path.join(root, 'index.html'), '<!--SSR:SOCIALS-->x<!--/SSR:SOCIALS--><!--SSR:COUNT-->x<!--/SSR:COUNT--><!--SSR:LATEST-->x<!--/SSR:LATEST--><!--SSR:RECENT-->x<!--/SSR:RECENT--><!--SSR:TOPICS-->x<!--/SSR:TOPICS--><!--SSR:FOOTER-->x<!--/SSR:FOOTER--><!--SSR:HOME--><script type="application/json" id="ssr-home">null</script><!--/SSR:HOME-->');
  await fs.writeFile(path.join(root, '404.html'), '<!--SSR:FOOTER-->x<!--/SSR:FOOTER-->');
  const raw = [
    { id: 'n1', title: 'First essay', tags: ['AI'], createdAt: '2026-01-01T00:00:00Z', content: 'One.' },
    { id: 'n2', title: 'Second essay', slug: 'second', previousSlugs: ['old-second'], tags: ['AI'], createdAt: '2026-02-01T00:00:00Z', content: 'Two.' },
  ];
  const r = await build({ root, rawNotes: raw, render: fakeRender });
  assert.deepEqual(r.slugs, ['second', 'first-essay']);
  assert.equal(r.redirects, 1);
  assert.match(await fs.readFile(path.join(root, 'essays', 'old-second.html'), 'utf8'), /url=\/essays\/second/);
  const idx = JSON.parse(await fs.readFile(path.join(root, 'notes-index.json'), 'utf8'));
  assert.equal(idx.notes[0].slug, 'second');
  const home = await fs.readFile(path.join(root, 'index.html'), 'utf8');
  assert.match(home, /class="latest-link" href="\/essays\/second"/);
  assert.match(home, /<script type="application\/json" id="ssr-home">\{"builtAt":"[^"]+","ids":\["n2","n1"\]\}<\/script>/);
  assert.match(home, /<!--SSR:COUNT-->All 2 essays<!--\/SSR:COUNT-->/);
  assert.match(home, /<a class="topic" href="\/notes\?tag=AI">AI<span class="count">2<\/span><\/a>/);
  assert.match(home, /<!--SSR:RECENT--><ol class="ledger"><li><a href="\/essays\/first-essay">/); // the older essay; the newest is in the latest card
  assert.match(home, /id="social-row"[^>]*>(<li><a class="social-btn" href="https:[^>]+>)/);
  assert.match(home, /<footer class="site-footer">/);
  assert.match(await fs.readFile(path.join(root, '404.html'), 'utf8'), /<footer class="site-footer">/);
  const essay = await fs.readFile(path.join(root, 'essays', 'first-essay.html'), 'utf8');
  assert.match(essay, /class="pager"/);
  assert.match(essay, /class="next" href="\/essays\/second"/); // the newer essay is linked from the older one
  const rss = await fs.readFile(path.join(root, 'rss.xml'), 'utf8');
  assert.match(rss, /<content:encoded>/);
  const notesHtml = await fs.readFile(path.join(root, 'notes.html'), 'utf8');
  assert.match(notesHtml, /id="notes-list" aria-busy="false"/);
  assert.match(notesHtml, /id="ssr-notes">\[\{"id":"n2"/);
  assert.match(notesHtml, /class="note-card featured"/);
  await assert.rejects(build({ root, rawNotes: [], render: fakeRender }), /empty site/);
  await fs.rm(root, { recursive: true, force: true });
});

const sample = (over = {}) => ({
  id: 'a', slug: 'a-slug', title: 'Alpha <one>', excerpt: 'About alpha & beta', tags: ['Defense', 'Economy'],
  createdAt: '2026-11-24T10:00:00Z', updatedAt: '2026-11-26T10:00:00Z', mins: 6, ...over,
});

test('highlightText escapes first, then marks every term (case-insensitive)', () => {
  assert.equal(highlightText('Alpha <b> & beta', ['alpha', 'BETA']), '<mark>Alpha</mark> &#60;b&#62; &#38; <mark>beta</mark>');
  assert.equal(highlightText('a.b (c)', ['.', '(']), 'a<mark>.</mark>b <mark>(</mark>c)');
  assert.equal(highlightText('<x>', []), '&#60;x&#62;');
});

test('noteCardMarkup: structured meta, escaped text, optional highlight', () => {
  const html = noteCardMarkup(sample(), { featured: true, terms: ['alpha'] });
  assert.match(html, /^<a href="\/essays\/a-slug" class="note-card featured" data-id="a">/);
  assert.match(html, /<time class="note-date" datetime="2026-11-24">24 Nov 2026<\/time>/);
  assert.match(html, /<span class="chip note-tag-badge">Defense<\/span>/);
  assert.match(html, /<mark>Alpha<\/mark> &#60;one&#62;/);
  assert.ok(!html.includes('&bull;'), 'no joined meta strings');
});

test('byline: structured parts and plain fallback', () => {
  assert.deepEqual(bylineParts('2026-11-24T10:00:00Z', '2026-11-26T10:00:00Z', 6),
    { published: '24 Nov 2026', publishedIso: '2026-11-24', updated: '26 Nov 2026', mins: 6 });
  assert.equal(bylineParts('2026-11-24T10:00:00Z', '2026-11-24T18:00:00Z', 6).updated, '');
  assert.equal(bylineDate('2026-11-24T10:00:00Z', '2026-11-26T10:00:00Z', 6), '24 Nov 2026 (Updated 26 Nov 2026), 6 min read');
});

test('tagCounts, topicsMarkup and homeWritingMarkup', () => {
  const list = [sample(), sample({ id: 'b', slug: 'b', title: 'Beta', tags: ['Economy'], createdAt: '2026-11-01T00:00:00Z' })];
  assert.deepEqual(tagCounts(list), [{ name: 'Economy', count: 2 }, { name: 'Defense', count: 1 }]);
  const topics = topicsMarkup(list);
  assert.match(topics, /href="\/notes\?tag=Economy">Economy<span class="count">2<\/span>/);
  assert.ok(!topics.includes('UPSC CSE'), 'defaults with no essays are hidden once data exists');
  assert.match(topics, /id="saved-topic-item" hidden/);
  assert.match(topicsMarkup([]), /UPSC CSE/); // before the first build the defaults show
  const w = homeWritingMarkup(list);
  assert.match(w, /^<a class="latest-link" href="\/essays\/a-slug">/);
  assert.match(w, /<ol class="ledger"><li><a href="\/essays\/b">/);
  assert.match(homeWritingMarkup([]), /latest-empty/);
});

test('neighbours and pager link older and newer essays', () => {
  const list = [sample({ id: '3', slug: 'c' }), sample({ id: '2', slug: 'b' }), sample({ id: '1', slug: 'a' })];
  const mid = neighborsOf(list, '2');
  assert.equal(mid.newer.slug, 'c');
  assert.equal(mid.older.slug, 'a');
  assert.equal(neighborsOf(list, '3').newer, null);
  assert.deepEqual(neighborsOf(list, 'zzz'), { newer: null, older: null });
  const html = pagerMarkup(mid);
  assert.match(html, /class="prev" href="\/essays\/a"/);
  assert.match(html, /class="next" href="\/essays\/c"/);
  assert.equal(pagerMarkup({}), '');
});

test('site chrome: header marks the current page, footer and social buttons come from the config', () => {
  const h = siteHeaderMarkup({ current: 'notes', reader: true });
  assert.match(h, /<a href="\/notes" aria-current="page">Notes<\/a>/);
  assert.match(h, /id="text-size-btn"/);
  assert.match(h, /id="reader-menu"/);
  assert.ok(!/id="text-size-btn"[^>]*hidden/.test(h));
  assert.match(siteHeaderMarkup({ reader: 'hidden' }), /id="text-size-btn"[^>]*hidden/);
  assert.ok(!siteHeaderMarkup({}).includes('text-size-btn'));
  const f = siteFooterMarkup({ year: 2031 });
  assert.match(f, /<span class="year">2031<\/span>/);
  assert.match(f, /href="\/rss\.xml"/);
  const grid = socialGridMarkup(SITE.socials);
  for (const s of SITE.socials) assert.ok(grid.includes(`href="${s.url}"`), s.name);
  assert.equal((grid.match(/class="social-btn"/g) || []).length, SITE.socials.length);
});

test('article markup carries the controls the scripts rely on', () => {
  const html = articleMarkup({ id: 'a', title: 'T', tags: ['x'], byline: bylineParts('2026-01-01T00:00:00Z', '', 3), bodyHtml: '<p>b</p>', url: 'https://u/' });
  for (const id of ['article-title', 'article-body', 'bookmark-btn', 'copy-link-btn', 'share-x-btn', 'share-wa-btn', 'share-tg-btn', 'share-native-btn', 'back-link']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /<span>3 min read<\/span>/);
  assert.match(html, /<a class="btn btn-primary" href="\/#hello">Write to me<\/a>/);
});

test('every social icon named in the config exists', () => {
  for (const s of SITE.socials) assert.ok(ICON_NAMES.includes(s.icon), `${s.name}: unknown icon "${s.icon}"`);
  assert.equal(icon('does-not-exist'), '');
  assert.match(icon('sun', { cls: 'i-sun' }), /^<svg class="i i-sun"[^>]*aria-hidden="true"/);
  assert.match(icon('check', { label: 'Done' }), /role="img" aria-label="Done"/);
});

test('tables are wrapped in a scroll box, once, and headings still get ids', () => {
  assert.equal(wrapTables('<table><tr><td>x</td></tr></table>'), '<div class="table-wrap"><table><tr><td>x</td></tr></table></div>');
  assert.equal(wrapTables('<p>no tables</p>'), '<p>no tables</p>');
  assert.equal(wrapTables('<TABLE class="a"></TABLE>'), '<div class="table-wrap"><table class="a"></table></div>');
  const { html, headings } = addHeadingIds('<h2>Data</h2><table><tr><td>1</td></tr></table>');
  assert.match(html, /<h2 id="data">Data<\/h2><div class="table-wrap"><table>/);
  assert.equal(headings.length, 1);
});

test('recent list shows up to four essays and a friendly line when there are none', () => {
  const list = Array.from({ length: 6 }, (_, i) => sample({ id: String(i), slug: `s${i}`, title: `T${i}` }));
  assert.equal((recentListMarkup(list).match(/<li>/g) || []).length, 4);
  assert.match(recentListMarkup([]), /class="quiet"/);
  assert.match(latestWidgetMarkup(list[0]), /^<a class="latest-link" href="\/essays\/s0">/);
});

test('topics summary line and the search button', () => {
  const list = [sample(), sample({ id: 'b', slug: 'b', tags: ['Economy'], mins: 4 })];
  assert.match(statsMarkup(list), /<strong>2<\/strong> essays across <strong>2<\/strong> topics, about <strong>10<\/strong> min of reading\./);
  assert.match(statsMarkup([sample()]), /<strong>1<\/strong> essay across <strong>2<\/strong> topics/);
  assert.equal(statsMarkup([]), '');
  const btn = searchTriggerMarkup();
  assert.match(btn, /^<button type="button" class="search-trigger" data-open-palette aria-label="Search"/);
  assert.match(btn, /<kbd data-kbd>/);
  assert.match(siteHeaderMarkup({ current: 'notes' }), /data-open-palette/);
  assert.ok(!siteHeaderMarkup({}).includes('header-title'));
  assert.match(siteHeaderMarkup({ reader: true }), /id="header-title"/);
});
