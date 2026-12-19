import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditorHistory } from '../assets/editor-history.js';

const blank = { title: '', slug: '', slugTouched: false, tags: ['A'], excerpt: '', content: '' };
const at = (start, end = start, id = 'content') => ({ id, start, end });

test('adjacent typing is one step, separate from a pause and a formatting action', () => {
  const history = createEditorHistory(blank);
  history.record({ ...blank, content: 'a' }, at(0), at(1), 'insertText', 0);
  history.record({ ...blank, content: 'ab' }, at(1), at(2), 'insertText', 60);
  const text = { ...blank, content: 'abc' };
  history.record(text, at(2), at(3), 'insertText', 1200);
  history.record({ ...blank, content: '**abc**' }, at(0, 3), at(0, 7));
  assert.deepEqual(history.move(), { state: text, selection: at(0, 3) });
  assert.equal(history.move().state.content, 'ab');
  assert.equal(history.move().state, blank);
  assert.equal(history.move(), null);
  assert.equal(history.dirty, false);
  assert.equal(history.move(true).state.content, 'ab');
  assert.equal(history.move(true).state, text);
  assert.deepEqual(history.move(true).selection, at(0, 7));
  assert.equal(history.canRedo, false);
});

test('changes to other fields, selections and pasted text get separate steps', () => {
  const history = createEditorHistory(blank);
  const named = { ...blank, title: 'Test', slug: 'test' };
  history.record(named, at(0, 0, 'title'), at(4, 4, 'title'), 'insertText');
  const pasted = { ...named, content: 'text' };
  history.record(pasted, at(0), at(4), 'insertFromPaste');
  history.record({ ...pasted, content: 'edit' }, at(0, 4), at(4), 'insertText');
  assert.equal(history.move().state, pasted);
  assert.equal(history.move().state, named);
  assert.equal(history.record({ ...named, tags: ['A'] }), false);
  assert.equal(history.canRedo, true);
  history.record({ ...named, tags: ['A', 'B'] });
  assert.equal(history.canRedo, false);
  assert.equal(history.move().state, named);
  assert.equal(history.move().state, blank);
});

test('saving preserves history and opening a different document clears it', () => {
  const history = createEditorHistory(blank);
  const draft = { ...blank, content: 'draft' };
  history.record(draft, at(0), at(5), 'insertText');
  history.markSaved(draft);
  assert.equal(history.dirty, false);
  history.record({ ...draft, content: 'draft!' }, at(5), at(6), 'insertText');
  assert.equal(history.dirty, true);
  assert.equal(history.move().state, draft);
  assert.equal(history.dirty, false);
  history.reset({ ...blank, title: 'Other' });
  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, false);
  history.reset(draft, true);
  assert.equal(history.dirty, true);
  assert.equal(history.canUndo, false);
});

test('visual undo distinguishes structures with the same Markdown', () => {
  const paragraph = { eq(other) { return this === other; } };
  const before = { ...blank, visualDoc: paragraph };
  const after = { ...blank, visualDoc: { ...paragraph } };
  const history = createEditorHistory(before);
  assert.equal(history.record(after), true);
  assert.equal(history.move().state, before);
  assert.equal(history.move(true).state, after);
});

test('the history retains only the latest 100 steps', () => {
  const history = createEditorHistory(blank);
  for (let i = 1; i <= 105; i++) history.record({ ...blank, content: String(i) });
  for (let i = 104; i >= 5; i--) assert.equal(history.move().state.content, String(i));
  assert.equal(history.canUndo, false);
});
