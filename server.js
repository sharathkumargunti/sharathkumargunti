import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const app = express();

// Block direct HTTP access to server/build/config files (mirrors firebase.json ignore list)
const BLOCKED_EXACT = new Set([
  '/server.js',
  '/firebase.json',
  '/firestore.rules',
  '/package.json',
  '/package-lock.json',
  '/README.md',
  '/LICENSE',
]);

app.use((req, res, next) => {
  const p = req.path;
  if (
    BLOCKED_EXACT.has(p) ||
    p.startsWith('/scripts/') ||
    p === '/scripts' ||
    p.startsWith('/node_modules/') ||
    p === '/node_modules' ||
    p.split('/').some((seg) => seg.startsWith('.'))
  ) {
    return sendNotFound(res);
  }
  next();
});

// Redirects from firebase.json
app.get('/essays', (_req, res) => {
  res.redirect(301, '/notes');
});

// Remove trailing slash (except root), matching firebase.json trailingSlashBehavior: "REMOVE"
app.use((req, res, next) => {
  if (req.path.length > 1 && req.path.endsWith('/')) {
    const query = req.url.slice(req.path.length);
    return res.redirect(301, req.path.slice(0, -1) + query);
  }
  next();
});

// Serve static files with clean URLs (e.g. /notes -> notes.html, /essays/slug -> essays/slug.html)
app.use(
  express.static(ROOT, {
    extensions: ['html'],
    dotfiles: 'deny',
    index: 'index.html',
  })
);

function sendNotFound(res) {
  const notFoundPage = path.join(ROOT, '404.html');
  if (fs.existsSync(notFoundPage)) {
    return res.status(404).sendFile(notFoundPage);
  }
  return res.status(404).send('Not Found');
}

app.use((_req, res) => {
  sendNotFound(res);
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
