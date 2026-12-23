import { resourceFrom, youtubeId, detectCapture, parseTags } from './vault-data.js';

const DRIVE_CFG_KEY = 'vault-gdrive-cfg';

export function transferHTML(button) {
  return `<dialog id="pv-import" aria-labelledby="pv-import-title">
    <header><h2 id="pv-import-title">Import bookmarks</h2>${button('cancel', 'x', 'Close')}</header>
    <p class="pd-small">Choose your browser’s bookmarks HTML export, up to 4 MB. It stays on this device. Folder names become categories. Only the links you check will be saved.</p>
    <input id="pv-file" type="file" accept="text/html,.htm,.html" aria-label="Bookmark file">
    <p class="pd-small" id="pv-import-status" role="status"></p>
    <div id="pv-choices"></div>
    <p id="pv-import-error" class="pd-error" role="alert" hidden></p>
    <footer><button data-pd="cancel">Cancel</button><button id="pv-commit" class="pd-primary" disabled>Import</button></footer>
  </dialog>
  <dialog id="pv-phone" aria-labelledby="pv-phone-title">
    <header><h2 id="pv-phone-title">Open on phone</h2>${button('cancel', 'x', 'Close')}</header>
    <figure id="pv-code"></figure>
    <p class="pd-small">Scan with your phone’s camera. The QR code is made on this device and includes the full link.</p>
  </dialog>
  <dialog id="pv-cloud" aria-labelledby="pv-cloud-title">
    <header><h2 id="pv-cloud-title">Cloud &amp; Batch Import</h2>${button('cancel', 'x', 'Close')}</header>
    <div class="pv-cloud-tabs" role="tablist" aria-label="Import sources">
      <button type="button" role="tab" data-vc="tab" data-panel="drive" aria-selected="true">Google Drive</button>
      <button type="button" role="tab" data-vc="tab" data-panel="batch" aria-selected="false">Batch URLs</button>
      <button type="button" role="tab" data-vc="tab" data-panel="files" aria-selected="false">Markdown / JSON</button>
    </div>

    <div id="pv-cloud-batch" class="pv-cloud-pane">
      <p class="pd-small">Paste up to 50 links, Google Drive files, DOIs, or YouTube URLs (one per line). Duplicates already in your vault are skipped automatically.</p>
      <textarea id="pv-batch-input" rows="5" maxlength="40000" placeholder="https://drive.google.com/file/d/...&#10;https://youtu.be/...&#10;https://example.org/article"></textarea>
      <div class="pd-fields" style="margin-top:10px">
        <label>Collection (optional)<input id="pv-batch-group" maxlength="40" placeholder="e.g. UPSC Polity"></label>
        <label>Tags (optional)<input id="pv-batch-tags" maxlength="100" placeholder="e.g. #polity #gs2"></label>
      </div>
      <p id="pv-batch-status" class="pd-small" role="status"></p>
      <p id="pv-batch-error" class="pd-error" role="alert" hidden></p>
      <footer>
        <button type="button" data-pd="cancel">Close</button>
        <button type="button" id="pv-batch-save" data-vc="batch-save" class="pd-primary">Import links</button>
      </footer>
    </div>

    <div id="pv-cloud-drive" class="pv-cloud-pane" hidden>
      <p class="pd-small">Connect a free Google Drive folder directly from your browser (read-only). Only file links &amp; titles are stored in your vault; your actual PDFs and Docs stay safely in Drive. (Tip: for single files without setup, just paste any Drive link straight into the Vault bar.)</p>
      <div class="pd-fields">
        <label class="pd-span">Google OAuth Client ID (saved in this browser only)
          <input id="pv-drive-client" autocomplete="off" spellcheck="false" placeholder="123456789-xxxx.apps.googleusercontent.com">
        </label>
        <label>Drive folder name (optional)
          <input id="pv-drive-folder" maxlength="60" placeholder="e.g. Vault (blank = recent files)">
        </label>
        <label>Save into Collection
          <input id="pv-drive-group" maxlength="40" placeholder="e.g. Drive PDFs">
        </label>
      </div>
      <details class="pv-drive-help">
        <summary>How to get a free Google OAuth Client ID (2 mins)</summary>
        <ol>
          <li>Open Google Cloud Console → <b>APIs &amp; Services → Library</b> and enable <b>Google Drive API</b>.</li>
          <li>Go to <b>Credentials → Create Credentials → OAuth client ID → Web application</b>.</li>
          <li>Add <code>https://sharathkumargunti.web.app</code> under <b>Authorized JavaScript origins</b>, then paste the Client ID above.</li>
        </ol>
      </details>
      <div class="pv-drive-bar">
        <button type="button" id="pv-drive-connect" data-vc="drive-connect" class="pd-primary">Connect &amp; list files</button>
        <button type="button" data-vc="drive-forget">Clear saved ID</button>
      </div>
      <p id="pv-drive-status" class="pd-small" role="status"></p>
      <div id="pv-drive-list"></div>
      <p id="pv-drive-error" class="pd-error" role="alert" hidden></p>
      <footer>
        <button type="button" data-pd="cancel">Close</button>
        <button type="button" id="pv-drive-import" data-vc="drive-import" class="pd-primary" disabled>Import selected</button>
      </footer>
    </div>

    <div id="pv-cloud-files" class="pv-cloud-pane" hidden>
      <p class="pd-small">Import local Markdown notes (<code>.md</code> / <code>.txt</code>) directly into your vault, or export a full portable JSON copy of your vault (excluding encrypted Private IDs).</p>
      <div class="pv-file-actions">
        <label class="pv-file-pick">
          <span>Import Markdown notes (.md / .txt)</span>
          <input id="pv-md-files" type="file" accept=".md,.txt,text/markdown,text/plain" multiple>
        </label>
        <button type="button" data-vc="export-json" class="pd-primary">Download Vault JSON</button>
      </div>
      <p id="pv-files-status" class="pd-small" role="status"></p>
      <p id="pv-files-error" class="pd-error" role="alert" hidden></p>
      <footer><button type="button" data-pd="cancel">Close</button></footer>
    </div>
  </dialog>`;
}

let gsiPromise = null;
function loadGsi() {
  if (globalThis.google?.accounts?.oauth2) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { gsiPromise = null; reject(new Error('Could not load Google Identity script.')); };
      document.head.appendChild(s);
    });
  }
  return gsiPromise;
}

export function setupTransfer({ get, listen, tools, items, store, save, error, esc, completed }) {
  const file = get('file'), dialog = get('import'), status = get('import-status'), button = get('commit'), choices = get('choices');
  const message = get('import-error');
  const cloudDlg = get('cloud');
  let candidates = [], revision = 0, busy = false;
  let driveFiles = [], driveBusy = false;

  const selected = () => [...choices.querySelectorAll('input:checked')].map(el => candidates[Number(el.value)]);
  function count() {
    const n = selected().length;
    button.disabled = busy || !n || n > 100;
    button.textContent = n > 100 ? 'Select up to 100' : n ? 'Import ' + n : 'Import';
  }
  function clear() {
    revision++;
    choices.replaceChildren();
    candidates = [];
    status.textContent = '';
    error('', message);
    count();
  }
  function open() {
    if (!tools || busy) return;
    clear();
    file.value = '';
    dialog.showModal();
  }

  listen(choices, 'change', count);
  listen(file, 'change', async () => {
    clear();
    const input = file.files[0], token = revision;
    if (!input) return;
    if (input.size > 4 * 1024 * 1024) return error('Use a file up to 4 MB.', message);
    try {
      const html = await input.text();
      if (token !== revision || !dialog.open) return;
      const { result, skipped, duplicates } = tools.bookmarks(html, items().map(i => i.url));
      candidates = result.slice(0, 1000);
      status.textContent = `${result.length} new · ${duplicates} already saved or repeated · ${skipped} unsupported` +
        (result.length > 1000 ? ' · Showing the first 1,000.' : '');
      choices.innerHTML = candidates.map((item, n) => `<label><input type="checkbox" value="${n}">
        <span><strong>${esc(item.title)}</strong><small>${esc([item.group, new URL(item.url).hostname].filter(Boolean).join(' · '))}</small></span></label>`).join('');
    } catch { error('This file could not be read. Choose a browser bookmarks export.', message); }
  });

  listen(button, 'click', async () => {
    if (busy) return;
    const existing = new Set(items().map(i => i.url));
    const list = selected().filter(i => !existing.has(i.url));
    if (!list.length || list.length > 100) return error('Select 1 to 100 new links.', message);
    const now = Date.now();
    const records = list.map((i, n) => ({ ...resourceFrom({ ...i, type: youtubeId(i.url) ? 'video' : 'link' }), savedAt: now - n }));
    busy = file.disabled = true;
    count();
    for (const el of dialog.querySelectorAll('button,input')) el.disabled = true;
    const ok = await save(() => store.create(records), message);
    for (const el of dialog.querySelectorAll('button,input')) el.disabled = false;
    busy = false;
    count();
    if (ok) {
      dialog.close(); completed();
      store.notify?.(list.length === 1 ? 'One bookmark saved.' : list.length + ' bookmarks saved.');
    }
  });

  listen(dialog, 'cancel', e => { if (busy) e.preventDefault(); });
  listen(dialog, 'close', () => { clear(); file.value = ''; });
  listen(get('phone'), 'close', () => get('code').replaceChildren());

  function phone(item) {
    const data = tools.phoneCode(item.url);
    const img = document.createElement('img');
    img.src = data; img.alt = 'QR code for ' + item.title;
    const caption = document.createElement('figcaption');
    caption.textContent = item.title + ' · ' + new URL(item.url).hostname;
    get('code').replaceChildren(img, caption);
    get('phone').showModal();
  }

  function setCloudTab(name) {
    for (const btn of cloudDlg.querySelectorAll('[data-vc=tab]')) {
      btn.setAttribute('aria-selected', String(btn.dataset.panel === name));
    }
    for (const pane of ['batch', 'drive', 'files']) {
      get('cloud-' + pane).hidden = pane !== name;
    }
  }

  function openCloud(tab = 'drive') {
    if (!cloudDlg) return;
    setCloudTab(tab);
    error('', get('batch-error'));
    error('', get('drive-error'));
    error('', get('files-error'));
    get('batch-status').textContent = '';
    get('files-status').textContent = '';
    try {
      const saved = JSON.parse(window.localStorage.getItem(DRIVE_CFG_KEY) || '{}');
      get('drive-client').value = saved.clientId || '';
      get('drive-folder').value = saved.folder || '';
      get('drive-group').value = saved.group || 'Drive';
    } catch {}
    cloudDlg.showModal();
  }

  function updateDriveCount() {
    const n = get('drive-list').querySelectorAll('input:checked').length;
    const btn = get('drive-import');
    btn.disabled = driveBusy || !n || n > 100;
    btn.textContent = n ? `Import ${n} file${n === 1 ? '' : 's'}` : 'Import selected';
  }

  listen(get('drive-list'), 'change', updateDriveCount);

  listen(get('md-files'), 'change', async e => {
    const files = [...(e.target.files || [])].slice(0, 25);
    e.target.value = '';
    if (!files.length) return;
    error('', get('files-error'));
    const statusEl = get('files-status');
    statusEl.textContent = `Reading ${files.length} file${files.length === 1 ? '' : 's'}…`;
    const records = [];
    const now = Date.now();
    for (const [idx, f] of files.entries()) {
      if (f.size > 512 * 1024) continue;
      let text = await f.text();
      let title = f.name.replace(/\.(md|txt)$/i, '');
      let tags = [];
      const h = text.match(/^#[ \t]+(.+)\r?\n(?:Tags:[ \t]+(.+)\r?\n)?(?:\r?\n)*/);
      if (h) {
        title = h[1].trim() || title;
        if (h[2]) tags = parseTags(h[2]);
        text = text.slice(h[0].length);
      }
      try {
        records.push({ ...resourceFrom({ type: 'note', title, details: text.trim(), tags, group: 'Imported Notes' }), savedAt: now - idx });
      } catch {}
    }
    if (!records.length) return error('No valid Markdown or text notes found (max 512 KB per file).', get('files-error'));
    const ok = await save(() => store.create(records), get('files-error'));
    if (ok) {
      statusEl.textContent = `Imported ${records.length} note${records.length === 1 ? '' : 's'} into your vault.`;
      store.notify?.(`${records.length} note${records.length === 1 ? '' : 's'} saved to vault.`);
    }
  });

  listen(cloudDlg, 'click', async e => {
    const btn = e.target.closest('[data-vc]');
    if (!btn || btn.disabled) return;
    const act = btn.dataset.vc;

    if (act === 'tab') {
      setCloudTab(btn.dataset.panel);
      return;
    }

    if (act === 'batch-save') {
      const lines = get('batch-input').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 50);
      if (!lines.length) return error('Paste at least one link or DOI above.', get('batch-error'));
      const group = get('batch-group').value.trim().slice(0, 40);
      const extraTags = parseTags(get('batch-tags').value);
      const existing = new Set(items().map(i => i.url).filter(Boolean));
      const records = [];
      let skipped = 0, dupes = 0;
      const now = Date.now();
      for (const [idx, line] of lines.entries()) {
        const cap = detectCapture(line);
        if (!cap || !cap.url) { skipped++; continue; }
        if (existing.has(cap.url)) { dupes++; continue; }
        existing.add(cap.url);
        try {
          records.push({
            ...resourceFrom({
              type: cap.type,
              url: cap.url,
              group,
              tags: [...new Set([...cap.tags, ...extraTags])],
            }),
            savedAt: now - idx,
          });
        } catch { skipped++; }
      }
      if (!records.length) {
        return error(`No new valid links found (${dupes} already saved, ${skipped} skipped).`, get('batch-error'));
      }
      btn.disabled = true;
      const ok = await save(() => store.create(records), get('batch-error'));
      btn.disabled = false;
      if (ok) {
        get('batch-input').value = '';
        get('batch-status').textContent = `Saved ${records.length} item${records.length === 1 ? '' : 's'}${dupes ? ` · ${dupes} already in vault` : ''}.`;
        store.notify?.(`${records.length} item${records.length === 1 ? '' : 's'} imported to vault.`);
      }
      return;
    }

    if (act === 'drive-forget') {
      try { window.localStorage.removeItem(DRIVE_CFG_KEY); } catch {}
      get('drive-client').value = '';
      get('drive-folder').value = '';
      get('drive-list').replaceChildren();
      get('drive-status').textContent = 'Cleared saved Google Drive settings.';
      updateDriveCount();
      return;
    }

    if (act === 'drive-connect') {
      const clientId = get('drive-client').value.trim();
      const folderName = get('drive-folder').value.trim();
      const group = get('drive-group').value.trim() || folderName || 'Drive';
      if (!clientId) return error('Enter your Google OAuth Client ID first.', get('drive-error'));
      try { window.localStorage.setItem(DRIVE_CFG_KEY, JSON.stringify({ clientId, folder: folderName, group })); } catch {}
      error('', get('drive-error'));
      const dStatus = get('drive-status');
      dStatus.textContent = 'Connecting to Google Drive…';
      driveBusy = btn.disabled = true;
      try {
        await loadGsi();
        const token = await new Promise((resolve, reject) => {
          const client = globalThis.google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: 'https://www.googleapis.com/auth/drive.readonly',
            callback: resp => resp?.access_token ? resolve(resp.access_token) : reject(new Error(resp?.error || 'Authorization cancelled.')),
          });
          client.requestAccessToken();
        });
        const headers = { Authorization: 'Bearer ' + token };
        let q = "trashed = false and mimeType != 'application/vnd.google-apps.folder'";
        if (folderName) {
          const fq = `trashed = false and mimeType = 'application/vnd.google-apps.folder' and name = '${folderName.replace(/'/g, "\\'")}'`;
          const fRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=files(id,name)&pageSize=5&q=' + encodeURIComponent(fq), { headers });
          const fJson = await fRes.json();
          const folder = fJson.files?.[0];
          if (!folder) throw new Error(`Folder "${folderName}" not found in Google Drive.`);
          q = `'${folder.id}' in parents and ` + q;
        }
        const listRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=50&q=' + encodeURIComponent(q), { headers });
        if (!listRes.ok) throw new Error('Google Drive API returned ' + listRes.status);
        const listJson = await listRes.json();
        const existing = new Set(items().map(i => i.url).filter(Boolean));
        driveFiles = (listJson.files || []).filter(f => f.webViewLink && !existing.has(f.webViewLink));
        const dupes = (listJson.files || []).length - driveFiles.length;
        dStatus.textContent = `${driveFiles.length} new file${driveFiles.length === 1 ? '' : 's'} found${dupes ? ` · ${dupes} already in vault` : ''}.`;
        get('drive-list').innerHTML = driveFiles.map((f, n) => `<label><input type="checkbox" value="${n}" checked>
          <span><strong>${esc(f.name)}</strong><small>${esc(f.mimeType.replace('application/vnd.google-apps.', 'Google '))}</small></span></label>`).join('');
      } catch (err) {
        error(err?.message || 'Could not connect to Google Drive.', get('drive-error'));
        dStatus.textContent = '';
      } finally {
        driveBusy = btn.disabled = false;
        updateDriveCount();
      }
      return;
    }

    if (act === 'drive-import') {
      const checked = [...get('drive-list').querySelectorAll('input:checked')].map(el => driveFiles[Number(el.value)]).filter(Boolean);
      if (!checked.length) return;
      const group = get('drive-group').value.trim() || get('drive-folder').value.trim() || 'Drive';
      const now = Date.now();
      const records = checked.map((f, idx) => ({
        ...resourceFrom({ type: 'document', title: f.name, url: f.webViewLink, group, tags: ['drive'] }),
        savedAt: now - idx,
      }));
      driveBusy = btn.disabled = true;
      const ok = await save(() => store.create(records), get('drive-error'));
      driveBusy = false;
      if (ok) {
        get('drive-list').replaceChildren();
        driveFiles = [];
        get('drive-status').textContent = `Synced ${records.length} Drive file${records.length === 1 ? '' : 's'} into "${group}".`;
        store.notify?.(`${records.length} Google Drive file${records.length === 1 ? '' : 's'} added to vault.`);
      }
      updateDriveCount();
      return;
    }

    if (act === 'export-json') {
      const clean = items().filter(i => i.kind === 'vault').map(({ id, ...rest }) => rest);
      const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), items: clean }, null, 2)], { type: 'application/json;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'my-vault-backup.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  });

  return { open, openCloud, phone, dispose: () => { revision++; candidates = []; driveFiles = []; } };
}
