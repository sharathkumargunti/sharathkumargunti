// Static preview of the built site, including Firebase Hosting's clean HTML URLs.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const { hosting } = JSON.parse(await readFile(root + 'firebase.json'));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
const port = Number(process.env.PORT || 3000);
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.replace(/^\/+|\/+$/g, '') || 'index';
    const name = resolve(root, file + (extname(file) ? '' : '.html'));
    const type = types[extname(name)];
    if (!type || !name.startsWith(root) || file.split(/[\\/]/).some(part => part.startsWith('.')) ||
        /^(node_modules|scripts|content)\//.test(file) || /^(firebase|package(-lock)?)\.json$/.test(file)) throw Error();
    // Preview never contacts production for writes, including the contact form.
    let body = await readFile(name);
    if (name === root + 'assets/studio-adapter.js') body = await readFile(root + 'scripts/preview-studio.js');
    if (name === root + 'assets/firebase.js') {
      body = `export async function getFirebase() {
        return { collection: () => null, serverTimestamp: Date.now, addDoc: () => new Promise(done => setTimeout(done, 900)) };
      }`;
    }
    if (name === root + 'index.html') {
      body = body.toString().replace('<body class="home">', '<body class="home" data-preview>')
        .replace('If you’d like a reply, include your email in the message.', 'Preview only. Try sending a message without delivering it.');
    }
    const admin = name === root + 'adminwithpassword.html';
    const headers = hosting.headers.find(h => admin ? h.source.includes('adminwithpassword') : h.source === '**');
    for (const { key, value } of headers.headers) res.setHeader(key, value);
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/html' });
    res.end(await readFile(root + '404.html'));
  }
}).listen(port, '0.0.0.0', () => console.log('Local site on port ' + port));
