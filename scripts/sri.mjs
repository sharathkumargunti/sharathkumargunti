#!/usr/bin/env node
// Computes verified SHA-384 Subresource Integrity (SRI) hashes for the pinned
// third-party CDN assets in adminwithpassword.html and assets/site.js, and writes
// them in place. Run once locally whenever you upgrade a pinned library version:
//
//   npm run sri

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LIBS } from '../assets/site.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXTRA_ADMIN_URLS = [
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css',
];

async function sha384(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} while fetching ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return 'sha384-' + crypto.createHash('sha384').update(buf).digest('base64');
}

async function main() {
  const urls = [...new Set([...Object.values(LIBS), ...EXTRA_ADMIN_URLS])];
  const hashes = new Map();
  for (const url of urls) {
    process.stdout.write(`Hashing ${url} ... `);
    const h = await sha384(url);
    hashes.set(url, h);
    console.log('ok');
  }

  // 1. Update LIB_INTEGRITY in assets/site.js
  const siteJsPath = path.join(ROOT, 'assets', 'site.js');
  let siteJs = await fs.readFile(siteJsPath, 'utf8');
  const entries = Object.entries(LIBS)
    .map(([k, u]) => `  ${k}: "${hashes.get(u)}",`)
    .join('\n');
  siteJs = siteJs.replace(
    /export const LIB_INTEGRITY = \{[\s\S]*?\};/,
    `export const LIB_INTEGRITY = {\n${entries}\n};`
  );
  await fs.writeFile(siteJsPath, siteJs);

  // 2. Update <link> and <script> CDN tags in adminwithpassword.html
  const adminPath = path.join(ROOT, 'adminwithpassword.html');
  let admin = await fs.readFile(adminPath, 'utf8');
  for (const [url, integrity] of hashes) {
    const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    admin = admin.replace(
      new RegExp(`(<(?:link|script)[^>]+(?:href|src)="${escaped}")(?:\\s+integrity="[^"]*")?(?:\\s+crossorigin="[^"]*")?([^>]*>)`, 'g'),
      `$1 integrity="${integrity}" crossorigin="anonymous"$2`
    );
  }
  await fs.writeFile(adminPath, admin);
  console.log('\nUpdated assets/site.js and adminwithpassword.html with verified SHA-384 SRI hashes.');
}

main().catch((err) => {
  console.error('\nSRI update failed:', err.message);
  process.exit(1);
});
