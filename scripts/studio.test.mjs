import test from 'node:test';
import assert from 'node:assert/strict';
import { exportMarkdown, importMarkdown, formatRange } from '../assets/markdown.js';
import { publicTags, recentMarkup, latestWidgetMarkup, interestTagsMarkup } from '../assets/util.js';
import { parseFrontmatter } from './build.mjs';

test('Markdown exported in the studio can be edited again or built in content/', () => {
  const manuscript = {
    art: 'history', title: 'The "first" line — ₹5', excerpt: 'First line\nSecond.', tags: ['one, two', 'India'],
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

test('older articles gain subjects only when they have generic topics', () => {
  const old = { id:'r4eUqJbYqUhJTI0kj5AC', tag:'UPSC CSE' };
  assert.deepEqual(publicTags(old), ['UPSC CSE','History']);
  assert.deepEqual(publicTags({ ...old, tags:['Custom'] }), ['Custom']);
});

test('homepage text is escaped, and the featured note is not repeated', () => {
  const essay = { title: '<img onerror="x">', slug:'essay', mins:1, tags:['constructor'] };
  const other = { ...essay, slug:'other' };
  assert.doesNotMatch(latestWidgetMarkup(essay), /<img onerror/);
  assert.doesNotMatch(recentMarkup([essay,other]), /href="\/essays\/essay"|<img onerror/);
  assert.match(recentMarkup([essay,other]), /href="\/essays\/other"/);
  assert.match(interestTagsMarkup([essay]), /tag=constructor/);
});
