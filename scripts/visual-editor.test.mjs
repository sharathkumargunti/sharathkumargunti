import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { marked } from 'marked';
import { buildEditor } from './build-editor.mjs';

test('the admin edits formatted blocks and saves Markdown for the public reader', async t => {
  await buildEditor();
  const html = await readFile(new URL('../adminwithpassword.html', import.meta.url), 'utf8');
  const { window } = new JSDOM(html);
  t.after(() => window.close());
  // JSDOM has no layout. Keep focus and scrolling out of the document tests.
  const globals = { window, document: window.document, navigator: window.navigator,
    getComputedStyle: window.getComputedStyle, requestAnimationFrame: () => 0 };
  for (const [name, value] of Object.entries(globals)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    });
  }
  const { createVisualEditor } = await import('../assets/visual-editor.js');
  const host = document.getElementById('visual');
  const toolbar = document.getElementById('tool');
  const changes = [];
  host.hidden = false;
  const editor = createVisualEditor({ host, toolbar, change: md => changes.push(md) });
  const source = ['## Start', 'A **bold** word and *italics*.', '### Next', '- One\n- Two',
    '> Quoted', '[Link](https://example.org)', '![Photo](/photo.png)', '```js\nconst n = 1;\n```',
    '| Item | Count |\n| --- | --- |\n| Fruit | 2 |'].join('\n\n');
  editor.load(source);
  assert.equal(changes.length, 0);
  assert.deepEqual(editor.headings().map(h => h.text), ['Start', 'Next']);
  assert.equal(host.querySelector('strong').textContent, 'bold');
  assert.equal(host.querySelector('em').textContent, 'italics');
  assert.equal(host.querySelectorAll('li').length, 2);
  assert.equal(host.querySelector('img').getAttribute('src'), '/photo.png');
  assert.equal(host.querySelector('td').textContent, 'Fruit');
  assert.equal(host.querySelector('pre code').textContent, 'const n = 1;');
  assert.equal(toolbar.querySelector('[data-format=h2]').getAttribute('aria-pressed'), 'true');

  const before = editor.doc;
  editor.command('h3');
  assert.equal(changes.length, 1);
  const reader = JSDOM.fragment(marked.parse(changes[0]));
  assert.equal(reader.querySelector('h3').textContent, 'Start');
  for (const selector of ['strong', 'em', 'blockquote', 'table', 'a', 'img', 'pre code', 'ul']) {
    assert.ok(reader.querySelector(selector), selector);
  }
  editor.load(source, before);
  assert.equal(changes.length, 1, 'undo should not create a second edit');
  assert.equal(host.querySelector('h2').textContent, 'Start');

  editor.load('Simple words');
  editor.restore({ position: { type: 'text', anchor: 1, head: 7 }, scrollTop: 0 });
  editor.command('bold');
  assert.equal(host.querySelector('strong').textContent, 'Simple');
  assert.equal(changes.at(-1), '**Simple** words');
  editor.command('italic');
  assert.equal(host.querySelector('em').textContent, 'Simple');
  assert.equal(changes.at(-1), '***Simple*** words');
  editor.load('');
  assert.equal(host.classList.contains('is-blank'), true);
  assert.equal(editor.text(), '');
});
