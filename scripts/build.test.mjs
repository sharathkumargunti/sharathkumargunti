// Run with:  npm test      (no extra packages needed)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  slugify, assignSlugs, addHeadingIds, tocMarkup, stripHtml, esc, makeExcerpt, jsonForScript,
  purifyHook, latestRowsMarkup, socialLinksMarkup, ogImageFor, shortDate,
} from '../assets/util.js';
import { spriteFor, ICON_NAMES } from '../assets/icons.js';
import { SITE } from '../assets/firebase-config.js';
import {
  decodeDocument, prepareNotes, buildSitemap, buildRss, injectMarker, renderEssayPage, build,
  hashAssets, fetchCollection,
} from './build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fakeRender = (md) => md.split('\n\n')
  .map((p) => (p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p)}</p>`)).join('');

const NOTE = {
  id: 'n1',
  title: 'A "quoted" <b>title</b> & more',
  tags: ['Geopolitics'],
  createdAt: '2026-01-02T03:04:05Z',
  content: '## Part one\n\nHello world.\n\n## Part two\n\nMore.\n\n## Part three\n\nEnd.',
};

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
  assert.equal(m.get('c3'), 'index-2');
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
  const notes = prepareNotes([NOTE], fakeRender);
  const page = renderEssayPage(notes[0], notes.map((n) => ({ ...n })));
  assert.match(page, /<link rel="canonical" href="https:\/\/sharathkumargunti\.web\.app\/essays\/a-quoted-b-title-b-and-more">/);
  assert.ok(!page.includes('<b>title</b>'), 'raw markup from the title must not survive');
  assert.match(page, /&#60;b&#62;title&#60;\/b&#62;/);
  assert.match(page, /<meta property="article:published_time" content="2026-01-02T03:04:05.000Z">/);
  assert.match(page, /application\/ld\+json/);
  assert.match(page, /"@type":"BreadcrumbList"/);
  assert.match(page, /"articleSection":"Geopolitics"/);
});

test('essay page: print stylesheet and print button are wired in', () => {
  const notes = prepareNotes([NOTE], fakeRender);
  const page = renderEssayPage(notes[0], notes.map((n) => ({ ...n })));
  assert.match(page, /<link rel="stylesheet" href="\/assets\/print\.css" media="print">/);
  assert.match(page, /id="print-btn"/);
});

test('social card follows the first tag, and falls back to the default', () => {
  const notes = prepareNotes([NOTE], fakeRender);
  const withTag = renderEssayPage(notes[0], notes.map((n) => ({ ...n })), SITE, {
    ogSlugs: new Set(['geopolitics']),
  });
  assert.match(withTag, /og:image" content="https:\/\/sharathkumargunti\.web\.app\/og\/og-geopolitics\.png"/);
  assert.match(withTag, /og:image:alt" content="Sharath Kumar Gunti: Geopolitics"/);

  const noTag = renderEssayPage(notes[0], notes.map((n) => ({ ...n })), SITE, { ogSlugs: new Set() });
  assert.match(noTag, /og:image" content="https:\/\/sharathkumargunti\.web\.app\/og\/og-default\.png"/);
});

test('sitemap lists the static pages as well as the essays', () => {
  const notes = prepareNotes([NOTE], fakeRender);
  const xml = buildSitemap(notes);
  assert.match(xml, /<loc>https:\/\/sharathkumargunti\.web\.app\/about<\/loc>/);
  assert.match(xml, /<loc>https:\/\/sharathkumargunti\.web\.app\/privacy<\/loc>/);
  assert.match(xml, /\/essays\/a-quoted-b-title-b-and-more<\/loc>/);
});

test('rss carries the full body so a reader can show it', () => {
  const notes = prepareNotes([NOTE], fakeRender);
  const xml = buildRss(notes);
  assert.match(xml, /<content:encoded><!\[CDATA\[/);
  assert.match(xml, /xmlns:content="http:\/\/purl\.org\/rss\/1\.0\/modules\/content\/"/);
  assert.match(xml, /<dc:creator>Sharath Kumar Gunti<\/dc:creator>/);
});

test('injectMarker keeps the markers and replaces what is between them', () => {
  const html = '<p><!--SSR:X-->old<!--/SSR:X--></p>';
  assert.equal(injectMarker(html, 'X', 'new'), '<p><!--SSR:X-->new<!--/SSR:X--></p>');
  assert.throws(() => injectMarker(html, 'MISSING', 'x'), /was not found/);
});

test('socials come from one config, and empty entries are skipped', () => {
  const html = socialLinksMarkup(SITE);
  assert.match(html, /x\.com\/sharath_gunti/);
  assert.match(html, /youtube\.com\/@rightone01/);
  // LinkedIn and GitHub are in the config with no url, so they must not appear.
  assert.ok(!html.includes('linkedin'), 'a social entry with no url must be left out');
  assert.ok(!html.includes('github'));

  const withLinkedIn = socialLinksMarkup({
    ...SITE,
    social: [...SITE.social.filter((s) => s.id !== 'linkedin'),
      { id: 'linkedin', label: 'LinkedIn', handle: '', url: 'https://www.linkedin.com/in/example' }],
  });
  assert.match(withLinkedIn, /linkedin\.com\/in\/example/);
});

test('the icon sprite can be trimmed to what a page uses', () => {
  const small = spriteFor(['sun', 'moon']);
  assert.ok(small.length < 2000, 'a two-icon sprite must be small');
  assert.match(small, /id="i-sun"/);
  assert.ok(!small.includes('id="i-instagram"'));
  assert.equal((spriteFor([]).match(/<symbol/g) || []).length, ICON_NAMES.length);
});

test('shortDate drops the year inside the current year', () => {
  const thisYear = new Date().toISOString();
  assert.ok(!/\d{4}/.test(shortDate(thisYear)), 'current-year dates should not repeat the year');
  assert.match(shortDate('2019-03-04T00:00:00Z'), /2019/);
});

test('hashAssets: names change with content and imports point at the hashed file', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hash-'));
  const out = path.join(dir, 'out');
  await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(dir, 'a.js'), 'import { b } from "/assets/b.js";\nexport const a = b;\n');
  await fs.writeFile(path.join(dir, 'b.js'), 'export const b = 1;\n');

  const map = await hashAssets(dir, out);
  const a = map.get('a.js');
  const b = map.get('b.js');
  assert.match(a, /^a\.[0-9a-f]{10}\.js$/);
  const written = await fs.readFile(path.join(out, a), 'utf8');
  assert.ok(written.includes(`/assets/${b}`), 'the import must point at the hashed name');

  // changing a dependency must change the importer's name too
  await fs.writeFile(path.join(dir, 'b.js'), 'export const b = 2;\n');
  const map2 = await hashAssets(dir, out);
  assert.notEqual(map2.get('b.js'), b);
  assert.notEqual(map2.get('a.js'), a, 'a file that imports a changed file must be renamed as well');
});

test('build: every page is written, assets are fingerprinted, nothing points at a third party', async () => {
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'site-'));
  const rawNotes = [NOTE, { ...NOTE, id: 'n2', title: 'Second', createdAt: '2026-02-02T00:00:00Z' }];
  const result = await build({ root: ROOT, out, rawNotes, render: fakeRender });

  assert.equal(result.count, 2);
  for (const page of ['index.html', 'notes.html', 'about.html', 'privacy.html', '404.html', 'offline.html']) {
    const html = await fs.readFile(path.join(out, page), 'utf8');
    assert.ok(html.length > 500, `${page} looks empty`);
    // no un-fingerprinted module or stylesheet references may survive
    assert.equal(html.match(/\/assets\/[a-z-]+\.(js|css)/g), null, `${page} still links an unhashed asset`);
    assert.equal(html.match(/fonts\.googleapis|cdnjs|jsdelivr/g), null, `${page} still reaches a third party`);
    assert.equal(html.match(/<!--SSR:[A-Z]+-->\s*<!--\/SSR:[A-Z]+-->/g), null, `${page} has an empty marker region`);
  }

  const index = await fs.readFile(path.join(out, 'index.html'), 'utf8');
  assert.match(index, /class="latest-row"/);
  assert.match(index, /x\.com\/sharath_gunti/);
  assert.match(index, /v\d{4}-\d{2}-\d{2} &middot; [0-9a-f]{7}/);
  assert.match(index, /"@type":"Person"/);
  assert.match(index, /profile-132\.webp/);

  const essay = await fs.readFile(path.join(out, 'essays', `${result.slugs[0]}.html`), 'utf8');
  assert.match(essay, /print\.[0-9a-f]{10}\.css/);
  assert.equal(essay.match(/<!--SSR:[A-Z]+-->\s*<!--\/SSR:[A-Z]+-->/g), null, 'essay page has an empty marker region');

  const sw = await fs.readFile(path.join(out, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('__VERSION__'), 'the service worker must be stamped with the build id');

  await fs.rm(out, { recursive: true, force: true });
});

test('build refuses to publish an empty site', async () => {
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'site-empty-'));
  await assert.rejects(
    () => build({ root: ROOT, out, rawNotes: [], render: fakeRender }),
    /Refusing to publish an empty site/,
  );
  await fs.rm(out, { recursive: true, force: true });
});

test('fetchCollection follows pagination and reports a readable error', async () => {
  const pages = [
    { documents: [{ name: 'notes/a', fields: { title: { stringValue: 'A' } } }], nextPageToken: 'p2' },
    { documents: [{ name: 'notes/b', fields: { title: { stringValue: 'B' } } }] },
  ];
  let call = 0;
  const docs = await fetchCollection('notes', {
    projectId: 'p', apiKey: 'k',
    fetchImpl: async () => ({ ok: true, json: async () => pages[call++] }),
  });
  assert.deepEqual(docs.map((d) => d.title), ['A', 'B']);

  await assert.rejects(
    () => fetchCollection('notes', { projectId: 'p', fetchImpl: async () => ({ ok: false, status: 403, text: async () => 'denied' }) }),
    /Firestore answered 403.*Hint/s,
  );
});
