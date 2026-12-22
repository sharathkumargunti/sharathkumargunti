// Local ESM bundle for the admin page. No editor scripts are loaded by readers.
import { copyFile, readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));

export async function buildEditor() {
  const { build } = await import('esbuild');
  const bundle = await build({
    absWorkingDir: root, bundle: true, format: 'esm', platform: 'browser',
    target: 'es2022', minify: true, metafile: true, write: false,
    stdin: {
      resolveDir: root,
      contents: [
        "export { Editor } from '@tiptap/core'",
        "export { Selection } from '@tiptap/pm/state'",
        "export { StarterKit } from '@tiptap/starter-kit'",
        "export { Markdown } from '@tiptap/markdown'",
        "export { Image } from '@tiptap/extension-image'",
        "export { TableKit } from '@tiptap/extension-table'",
      ].join('\n'),
    },
  });

  const desk = await build({
    absWorkingDir:root,entryPoints:['scripts/desk-tools.mjs'],bundle:true,format:'esm',platform:'browser',
    target:'es2022',minify:true,metafile:true,write:false,
  });

  // Ship attribution alongside the code, including transitive dependencies.
  const packages = new Set();
  for (const file of Object.keys({...bundle.metafile.inputs,...desk.metafile.inputs})) {
    const dir = file.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0];
    if (dir) packages.add(dir);
  }
  const licenses = [];
  for (const dir of [...packages].sort()) {
    const { name, version, license } = JSON.parse(await readFile(path.join(root, dir, 'package.json')));
    let notice;
    for (const file of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license', 'LICENSE-MIT']) {
      try { notice = await readFile(path.join(root, dir, file), 'utf8'); break; }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    if(name==='qrcode-generator' && !notice){
      const mit=await readFile(path.join(root,'node_modules/parse5/LICENSE'),'utf8');
      notice='Copyright (c) 2009 Kazuhiko Arase\n\n'+mit.slice(mit.indexOf('Permission is hereby granted'));
    }
    licenses.push(name + ' ' + version + ' (' + license + ')\n' + (notice || ''));
  }
  const dest = path.join(root, 'assets/vendor');
  await mkdir(dest, { recursive: true });
  // Keep the iCalendar parser local and load it only inside the import worker.
  await writeFile(path.join(dest,'desk-tools.js'),'// Licenses in writing-licenses.txt\n'+desk.outputFiles[0].text);
  const calendar = path.join(root, 'node_modules/ical.js');
  await copyFile(path.join(calendar, 'dist/ical.min.js'), path.join(dest, 'ical.js'));
  await copyFile(path.join(calendar, 'LICENSE'), path.join(dest, 'ical-license.txt'));
  await writeFile(path.join(dest, 'writing.js'), '// Licenses in writing-licenses.txt\n' + bundle.outputFiles[0].text);
  await writeFile(path.join(dest, 'writing-licenses.txt'), licenses.join('\n\n'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildEditor();
