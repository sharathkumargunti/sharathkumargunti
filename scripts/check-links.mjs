#!/usr/bin/env node
// Fails the build if a page links to something that will not exist on the server.
// Runs after scripts/build.mjs, over dist/.
//
// It understands the hosting config: cleanUrls turns /notes into notes.html and
// a directory-less path into <path>.html, which is why a plain file-exists check
// would report false alarms.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

const INTERNAL = /^(?:\/(?!\/)|[a-z0-9._-]+\.html$)/i;

async function walk(dir) {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p));
    else out.push(p);
  }
  return out;
}

/** Where the host will look for a clean URL. */
function candidates(urlPath) {
  const clean = urlPath.split('?')[0].split('#')[0];
  if (clean === '/' || clean === '') return ['index.html'];
  const rel = clean.replace(/^\//, '').replace(/\/$/, '');
  return [rel, `${rel}.html`, path.join(rel, 'index.html')];
}

const files = await walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const problems = [];
let checked = 0;

for (const file of htmlFiles) {
  const html = await fs.readFile(file, 'utf8');
  const rel = path.relative(DIST, file);
  const refs = [
    ...html.matchAll(/\b(?:href|src|action)="([^"]+)"/g),
    ...html.matchAll(/content="https:\/\/sharathkumargunti\.web\.app([^"]*)"/g),
  ].map((m) => m[1]);

  for (const ref of refs) {
    if (!ref || ref.startsWith('#') || ref.startsWith('mailto:') || ref.startsWith('tel:') || ref.startsWith('data:')) continue;
    if (/^https?:\/\//.test(ref) && !ref.startsWith('https://sharathkumargunti.web.app')) continue;
    const asPath = ref.replace('https://sharathkumargunti.web.app', '');
    if (!INTERNAL.test(asPath)) continue;

    checked += 1;
    const found = await Promise.all(candidates(asPath).map(async (c) => {
      try { await fs.access(path.join(DIST, c)); return true; } catch { return false; }
    }));
    if (!found.some(Boolean)) problems.push(`${rel} -> ${ref}`);
  }
}

if (problems.length) {
  console.error(`\n${problems.length} broken internal link(s):`);
  for (const p of [...new Set(problems)]) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`Link check: ${checked} internal link(s) across ${htmlFiles.length} page(s), all resolve.`);
