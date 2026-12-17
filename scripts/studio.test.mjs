import test from 'node:test';
import assert from 'node:assert/strict';
import { exportMarkdown, importMarkdown, formatRange } from '../assets/markdown.js';
import { tagsOf, recentMarkup } from '../assets/util.js';
import { parseFrontmatter } from './build.mjs';

test('Markdown exported in the studio can be edited again or built in content/', () => {
  const manuscript = {
    title: 'The "first" line — ₹5', excerpt: 'First line\nSecond.', tags: ['one, two', 'India'],
    slug: 'first', content: '## First\n\nText **bold**\n\n',
  };
  const md = exportMarkdown(manuscript);
  assert.deepEqual(importMarkdown(md), manuscript);
  assert.equal(parseFrontmatter(md).meta.title, manuscript.title);
  assert.equal(parseFrontmatter(md).body, manuscript.content);
});

test('legacy exports import the title and topics without leaking the tags line', () => {
  assert.deepEqual(importMarkdown('# Hello\nTags: Test, History\n\nMy words'), {
    title: 'Hello', tags: ['Test', 'History'], slug: '', excerpt: '', content: 'My words',
  });
});

test('formatting selects only the words and handles multiple list lines', () => {
  assert.deepEqual(formatRange('a word', 2, 6, '**|**'), { start:2, end:6, text:'**word**', from:2, to:6 });
  assert.equal(formatRange('one\ntwo', 0, 7, '\n1. |').text, '1. one\n2. two');
  const link = formatRange('link', 0, 4, '[|](https://)');
  assert.equal(link.text.slice(link.from, link.to), 'https://');
});

test('topics come only from the author, including legacy single tags', () => {
  assert.deepEqual(tagsOf({ title: 'An afternoon in June' }), []);
  assert.deepEqual(tagsOf({ tag: 'Short stories' }), ['Short stories']);
  assert.deepEqual(tagsOf({ tag: 'Legacy', tags: [' New ', 'New', '', 'Photography'] }), ['New', 'Photography']);
});

test('home shows the newest three titles safely without choosing a theme from them', () => {
  const note = { title: '<img onerror="x">', slug: 'example', mins: 1, tags: ['Example topic'] };
  const html = recentMarkup([note, ...['two', 'three', 'four'].map(slug => ({ ...note, slug }))]);
  assert.doesNotMatch(html, /<img|Example topic|essays\/four/);
  assert.match(html, /&#60;img/);
  assert.match(html, /href="\/essays\/example"/);
  assert.equal(html.match(/class="recent-link"/g).length, 3);
});
