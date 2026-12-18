import test from 'node:test';
import assert from 'node:assert/strict';
import { readPositions, readingProgress, trackReading, RESUME_HASH } from '../assets/reading.js';

// Simulate page navigation with the same storage but a new viewport for each visit.
function reader(t, hash = '') {
  let stored;
  const nav = { style: {}, classList: { add() {} } };
  const globals = {
    window: Object.assign(new EventTarget(), {
      innerHeight: 800, scrollY: 0, scrollTo({ top }) { this.scrollY = top; },
    }),
    document: Object.assign(new EventTarget(), {
      documentElement: { scrollHeight: 4000 }, getElementById: () => nav,
      fonts: { ready: Promise.resolve() },
    }),
    location: { hash, pathname: '/essays/example', search: '' },
    history: { replaceState() { location.hash = ''; } },
    localStorage: { getItem: () => stored, setItem: (_, value) => { stored = value; } },
  };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const rect = (top, height) => ({
    getBoundingClientRect: () => ({ top: top - window.scrollY, bottom: top + height - window.scrollY, height }),
  });
  return {
    ...rect(320, 2280), classList: { add() {} }, querySelectorAll: () => [],
    children: [rect(320, 900), rect(1220, 400), rect(1620, 980)],
  };
}

test('leaving immediately saves progress, and finishing clears only this essay', (t) => {
  const body = reader(t);
  localStorage.setItem('readingPositions', '[{"id":"other","progress":0.2}]');
  trackReading(body, 'example');
  assert.equal(readingProgress(body), 0);
  window.scrollY = 1200;
  window.dispatchEvent(new Event('scroll'));
  window.dispatchEvent(new Event('pagehide'));
  assert.equal(readingProgress(body), 0.5);
  assert.deepEqual(readPositions()[0], { id: 'example', progress: 0.5, index: 1, offset: 0.25, count: 3 });
  window.scrollY = 2300;
  window.dispatchEvent(new Event('scroll'));
  window.dispatchEvent(new Event('pagehide'));
  assert.deepEqual(readPositions(), [{ id: 'other', progress: 0.2 }]);
});

test('resume uses the saved paragraph after text reflows and consumes the fragment', async (t) => {
  const body = reader(t, RESUME_HASH);
  localStorage.setItem('readingPositions', '[{"id":"example","progress":0.4,"index":1,"offset":0.25,"count":3}]');
  trackReading(body, 'example');
  await document.fonts.ready;
  assert.equal(window.scrollY, 1200);
  assert.equal(location.hash, '');
});

test('invalid storage is ignored and a section link takes priority', (t) => {
  const body = reader(t, '#section');
  localStorage.setItem('readingPositions', 'invalid');
  assert.deepEqual(readPositions(), []);
  localStorage.setItem('readingPositions', '[null,{"id":"done","progress":1},{"id":"example","progress":0.4}]');
  trackReading(body, 'example');
  assert.equal(location.hash, '#section');
  assert.equal(window.scrollY, 0);
  assert.deepEqual(readPositions(), [{ id: 'example', progress: 0.4 }]);
});
