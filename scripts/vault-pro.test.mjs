import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectProvider, detectCapture, parseTags, parseHighlights,
  isDueForReview, nextReviewAt, resourceFrom, filterVault,
} from '../assets/vault-data.js';
import { vaultMarkdown } from '../assets/vault-library.js';

test('detectProvider identifies YouTube, Google Drive/Docs/Sheets/Slides, PDFs, Cloudinary, and GitHub', () => {
  const yt = detectProvider('https://youtu.be/abcdefgh_01?t=20');
  assert.equal(yt.key, 'youtube');
  assert.equal(yt.embedUrl, 'https://www.youtube-nocookie.com/embed/abcdefgh_01?rel=0');
  assert.equal(yt.canEmbed, true);

  const gd = detectProvider('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view?usp=sharing');
  assert.equal(gd.key, 'gdrive');
  assert.equal(gd.label, 'Google Drive');
  assert.equal(gd.embedUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/preview');
  assert.equal(gd.canEmbed, true);

  const gs = detectProvider('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrSt/edit');
  assert.equal(gs.key, 'gsheets');
  assert.equal(gs.label, 'Google Sheets');
  assert.equal(gs.canEmbed, true);

  assert.equal(detectProvider('https://example.org/files/report.pdf').key, 'pdf');
  assert.equal(detectProvider('https://res.cloudinary.com/demo/image/upload/v1/sample.jpg').key, 'cloudinary');
  assert.equal(detectProvider('https://github.com/owner/repo').key, 'github');
});

test('detectCapture extracts inline #tags and infers book ISBN, DOI, Drive document, YouTube video, or note', () => {
  const doc = detectCapture('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view #polity #gs2');
  assert.equal(doc.type, 'document');
  assert.deepEqual(doc.tags, ['polity', 'gs2']);

  const isbn = detectCapture('978-0-14-143951-8 #philosophy');
  assert.equal(isbn.type, 'book');
  assert.equal(isbn.isbn, '9780141439518');
  assert.deepEqual(isbn.tags, ['philosophy']);

  const doi = detectCapture('10.12345/journal.2026 #research');
  assert.equal(doi.type, 'article');
  assert.equal(doi.url, 'https://doi.org/10.12345/journal.2026');

  const note = detectCapture('Federalism note #polity\nCompare Article 246 and 7th Schedule.');
  assert.equal(note.type, 'note');
  assert.equal(note.title, 'Federalism note');
  assert.equal(note.details, 'Compare Article 246 and 7th Schedule.');
  assert.deepEqual(note.tags, ['polity']);
});

test('tags, highlights, spaced review filtering, sorting, and Markdown export work cleanly', () => {
  const now = 1_750_000_000_000;
  assert.deepEqual(parseTags('#Polity, gs2  #POLITY #'), ['polity', 'gs2']);
  assert.equal(parseHighlights(['First point', { text: 'Second point', at: now }]).length, 2);

  const due = resourceFrom({
    type: 'article',
    title: 'Election Commission Independence',
    url: 'https://example.org/cec',
    group: 'Polity',
    tags: ['polity', 'gs2'],
    highlights: [{ text: 'Selection committee composition matters.', at: now }],
    reviewAt: now - 1000,
  });
  const future = resourceFrom({
    type: 'book',
    title: 'Meditations',
    group: 'Philosophy',
    tags: ['stoicism'],
    reviewAt: nextReviewAt(7, now),
  });

  assert.equal(isDueForReview(due, now), true);
  assert.equal(isDueForReview(future, now), false);
  assert.equal(filterVault([due, future], { stage: 'review', now }).length, 1);
  assert.equal(filterVault([due, future], { tag: 'polity' })[0].title, 'Election Commission Independence');
  assert.equal(filterVault([due, future], { query: 'selection committee' })[0].title, 'Election Commission Independence');
  assert.equal(filterVault([due, future], { sort: 'title' })[0].title, 'Election Commission Independence');

  const md = vaultMarkdown([due, future]);
  assert.match(md, /#polity #gs2/);
  assert.match(md, /Selection committee composition matters/);
});
