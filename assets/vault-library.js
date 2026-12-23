import { types, stages, filterVault, thumbnail, bookCover, detectProvider, isDueForReview } from './vault-data.js';
import { siteIcon } from './link-preview.js';

const formats = { article: 'Articles', video: 'Videos', book: 'Books', document: 'Documents', note: 'Notes', link: 'Links' };
const states = { '': 'All', favorite: 'Starred', active: 'In progress', review: 'Due for review', finished: 'Finished' };
const hasProgress = i => ['article', 'video', 'book', 'document'].includes(i.type);

export function libraryHTML(icon, button) {
  return `<section id="pv-card" class="pd-tile" aria-label="Personal vault">
    <header>
      <h2>${icon('vault')}My vault <span id="pv-count"></span></h2>
      <div class="pv-head-acts">
        <button type="button" id="pv-due-pill" class="pv-due-pill" data-v="shelf-tab" data-tab="review" hidden></button>
        <button type="button" class="desk-action pv-drive-btn" data-v="drive" title="Connect Google Drive folder or batch import">${icon('cloud')} Drive</button>
        <button type="button" data-v="browse" class="desk-action">View all ${icon('right')}</button>
      </div>
    </header>
    <div id="pv-tabs" class="pv-tabs" role="tablist" aria-label="Vault quick views" hidden>
      <button type="button" role="tab" data-v="shelf-tab" data-tab="featured" aria-selected="true">Featured</button>
      <button type="button" role="tab" data-v="shelf-tab" data-tab="active" aria-selected="false">Reading</button>
      <button type="button" role="tab" data-v="shelf-tab" data-tab="document" aria-selected="false">Docs &amp; Drive</button>
      <button type="button" role="tab" data-v="shelf-tab" data-tab="review" aria-selected="false">Review</button>
    </div>
    <div id="pv-shelf"></div>
    <form id="pv-capture">
      ${icon('link')}<input type="text" maxlength="4096" autocomplete="off" placeholder="Paste link, Drive file, DOI, ISBN or #tagged note…" aria-label="New vault item">
      <button type="submit" class="pd-primary">Save</button>
    </form>
  </section>
  <dialog id="pv-library" aria-labelledby="pv-heading">
    <header>
      <h2 id="pv-heading">My vault</h2>
      <div class="pv-search">${icon('search')}<input type="search" id="pv-find" placeholder="Search titles, #tags, highlights, notes…" aria-label="Search your vault"></div>
      <div class="pv-lib-ctrls">
        <select id="pv-sort" aria-label="Sort vault items" title="Sort order">
          <option value="default">Starred &amp; newest</option>
          <option value="newest">Newest first</option>
          <option value="title">Title A–Z</option>
          <option value="review">Due for review</option>
        </select>
        <button type="button" id="pv-view-toggle" class="pd-round" data-v="view-mode" aria-label="Toggle compact list view" title="Switch Grid / List view">${icon('list')}</button>
      </div>
      ${button('cancel', 'x', 'Close')}
    </header>
    <div class="pv-browser">
      <nav id="pv-nav" aria-label="Vault collections"></nav>
      <section class="pv-panel" aria-label="Saved items">
        <div id="pv-state" role="group" aria-label="Reading status">${Object.entries(states).map(([value, label]) => `<button data-v="stage" data-value="${value}">${label}</button>`).join('')}</div>
        <p id="pv-library-error" class="pd-error" role="alert" hidden></p>
        <div id="pv-collection" tabindex="0" aria-label="Vault results"></div>
      </section>
    </div>
    <footer>
      <button type="button" data-v="cloud" title="Sync Google Drive folder, batch paste URLs, or import Markdown">${icon('cloud')} <span>Google Drive &amp; Batch</span></button>
      <button type="button" data-v="import">Import bookmarks</button>
      <button type="button" data-v="export" aria-label="Export matching items as Markdown" title="Download the visible items as a Markdown file">${icon('down')}<span><span class="pv-export-verb">Export </span>Markdown</span></button>
      <button type="button" data-v="new" class="pd-primary">Save item</button>
    </footer>
  </dialog>`;
}

// These files can be opened in Markdown tools (Obsidian, Logseq, Markor). Never include IDs or tasks.
export function vaultMarkdown(items) {
  const groups = new Map();
  const literal = value => String(value || '').replace(/[\\\x60*_{}\[\]()<>#+.!|~$-]/g, '\\$&');
  for (const i of items) {
    if (!['vault', 'note'].includes(i.kind)) continue;
    const group = i.group || 'Uncategorized';
    if (!groups.has(group)) groups.set(group, []);
    const label = literal(i.title).replace(/\s+/g, ' ');
    const url = i.url?.replace(/</g, '%3C').replace(/>/g, '%3E');
    const title = url ? `[${label}](<${url}>)` : label;
    const tagStr = Array.isArray(i.tags) && i.tags.length
      ? i.tags.map(t => '#' + String(t).replace(/[^a-z0-9_-]/gi, '')).filter(t => t.length > 1).join(' ')
      : '';
    const info = [types[i.type], i.favorite ? 'Starred' : '', hasProgress(i) ? stages[i.stage] : '', i.isbn ? 'ISBN ' + i.isbn : '', i.date].filter(Boolean);
    const metaLine = [literal(info.join(' · ')), tagStr].filter(Boolean).join(' · ');
    const note = i.details?.split(/\r?\n/).map(line => '> ' + literal(line)).join('\n');
    const highlights = Array.isArray(i.highlights) && i.highlights.length
      ? i.highlights.map(h => '- ' + literal(h.text).replace(/\s+/g, ' ')).join('\n')
      : '';
    groups.get(group).push(['### ' + title, metaLine, literal(i.preview?.summary), note, highlights].filter(Boolean).join('\n\n'));
  }
  return ['# My vault', ...[...groups].flatMap(([label, sections]) => ['## ' + literal(label).replace(/\s+/g, ' '), ...sections])].join('\n\n') + '\n';
}

function download(items) {
  const url = URL.createObjectURL(new Blob([vaultMarkdown(items)], { type: 'text/markdown;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'my-vault.md';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function setupLibrary({ get, icon, esc, tools, items, listen }) {
  const library = get('library'), nav = get('nav'), list = get('collection'), search = get('find');
  const sortEl = get('sort'), viewBtn = get('view-toggle');
  let scope = { type: '', category: '', stage: '', tag: '' };
  let shelfTab = 'featured';
  let listMode = false;
  const filtersNow = () => ({ ...scope, query: search.value, sort: sortEl?.value || 'default' });
  const img = src => `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}" alt="">`;
  const source = i => {
    try { return i.url ? new URL(i.url).hostname.replace(/^www\./, '') : ''; } catch { return ''; }
  };

  function art(i, loadIcon = true) {
    const youtube = thumbnail(i.url);
    const prov = detectProvider(i.url);
    const directImg = (prov.key === 'cloudinary' || prov.key === 'image') ? prov.embedUrl : '';
    const src = youtube || i.preview?.image || directImg || (i.type === 'book' && bookCover(i.isbn));
    const letter = esc(i.title?.trim().slice(0, 1).toUpperCase() || 'B');
    let fallback = icon(i.type);
    if (i.type === 'book') fallback = `<b class="pv-binding"><span>${letter}</span></b>`;
    else if (i.type === 'note' || i.type === 'document') fallback = `<b class="pv-paper">${icon(i.type)}</b>`;
    else if (i.type === 'link' && loadIcon && i.url && !src) fallback = siteIcon(i.url, esc, tools);
    else if (i.type === 'video') fallback = '';
    const provBadge = prov.label && prov.key !== 'youtube'
      ? `<span class="pv-prov-badge pv-prov-${esc(prov.key)}">${esc(prov.label)}</span>`
      : '';
    return `<span class="pv-cover cover-${i.type}" aria-hidden="true">
      <span class="pv-art">${fallback}</span>${src ? img(src) : ''}
      ${i.type === 'video' ? `<i>${icon('play')}</i>` : ''}
      ${provBadge}
    </span>`;
  }

  function tile(i, full = false) {
    const title = esc(i.title), id = esc(i.id);
    const target = i.url
      ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer"`
      : `<button type="button" data-v="${i.kind === 'note' ? 'edit' : 'read'}" data-id="${id}"`;
    const byline = ['video', 'book'].includes(i.type) ? i.preview?.summary : '';
    const meta = [byline || source(i) || i.date, i.group].filter(Boolean).join(' · ')
      || (i.isbn ? 'ISBN ' + i.isbn : stages[i.stage]);
    const summary = i.preview?.summary || i.details;
    const due = isDueForReview(i);
    const label = due ? 'Review due' : i.stage === 'finished' ? 'Finished' : i.stage === 'active' ? 'In progress' : '';
    const star = i.kind === 'note' ? i.important : i.favorite;
    const editTitle = esc('Edit ' + i.title);
    const hlCount = Array.isArray(i.highlights) ? i.highlights.length : 0;
    const tagChips = Array.isArray(i.tags) && i.tags.length
      ? `<span class="pv-chips">${i.tags.slice(0, 3).map(t => `<span>#${esc(t)}</span>`).join('')}${hlCount ? `<span class="pv-hl-chip">${hlCount} ★</span>` : ''}</span>`
      : (hlCount ? `<span class="pv-chips"><span class="pv-hl-chip">${hlCount} highlight${hlCount === 1 ? '' : 's'}</span></span>` : '');

    return `<article class="pv-row ${due ? 'is-review-due' : ''}" data-type="${i.type}">
      ${target} class="pv-main" aria-label="${i.url ? 'Open' : 'Read'} ${title}" title="${title}">
        ${art(i)}
        <span class="pv-caption">
          <span class="pv-format">${icon(i.type)}${types[i.type]}${label ? `<span class="${due ? 'is-due' : ''}">· ${label}</span>` : ''}</span>
          <strong>${title}</strong><small>${esc(meta)}</small>
          ${summary && summary !== byline ? `<span class="pv-summary">${esc(summary)}</span>` : ''}
          ${tagChips}
        </span>
      ${i.url ? '</a>' : '</button>'}
      <button type="button" class="pv-pin" data-v="star" data-id="${id}" aria-pressed="${!!star}" title="${star ? 'Unstar' : 'Star'}" aria-label="${star ? 'Unstar' : 'Star'} ${title}">${icon('star')}</button>
      <div class="pv-controls">
        ${i.kind === 'vault' ? `<button type="button" data-v="read" data-id="${id}" class="pv-read" title="Read, preview & highlights" aria-label="Read ${title}">${icon('eye')}</button>` : ''}
        ${full && hasProgress(i) ? `<button type="button" class="pv-mark" data-v="finish" data-id="${id}" data-done="${i.stage === 'finished'}"
          title="${i.stage === 'finished' ? 'Mark unfinished' : 'Mark finished'}" aria-label="${i.stage === 'finished' ? 'Mark unfinished' : 'Mark finished'} ${title}">${icon('check')}</button>` : ''}
        <button type="button" data-v="edit" data-id="${id}" class="pv-edit" title="${editTitle}" aria-label="${editTitle}">${icon('pen')}</button>
      </div>
    </article>`;
  }

  function paintCard() {
    const all = items();
    const dueCount = all.filter(i => isDueForReview(i)).length;
    get('count').textContent = all.length || '';

    const duePill = get('due-pill');
    if (duePill) {
      duePill.hidden = !dueCount;
      duePill.textContent = `${dueCount} to review`;
    }

    const tabsEl = get('tabs');
    if (tabsEl) {
      tabsEl.hidden = all.length < 2;
      for (const btn of tabsEl.querySelectorAll('[data-tab]')) {
        btn.setAttribute('aria-selected', String(btn.dataset.tab === shelfTab));
      }
    }

    let sorted;
    if (shelfTab === 'active') sorted = filterVault(all, { stage: 'active' });
    else if (shelfTab === 'document') sorted = filterVault(all, { type: 'document' });
    else if (shelfTab === 'review') sorted = filterVault(all, { stage: 'review', sort: 'review' });
    else sorted = filterVault(all);

    const shelf = get('shelf');
    if (!all.length) {
      shelf.dataset.count = '0';
      shelf.innerHTML = `<div class="pv-empty">
        <div class="pv-empty-art" aria-hidden="true"><i>${icon('book')}</i><i>${icon('video')}</i><i>${icon('document')}</i></div>
        <strong>Your knowledge vault</strong><p>Save links, Drive PDFs, books, YouTube lectures, DOIs, or #tagged notes.</p>
        <div class="pv-empty-acts">
          <button type="button" class="desk-action" data-v="book">Find a book</button>
          <button type="button" class="desk-action" data-v="drive">Sync Google Drive</button>
          ${tools?.bookmarks ? '<button type="button" class="desk-action" data-v="import">Import bookmarks</button>' : ''}
        </div>
      </div>`;
      return;
    }

    if (!sorted.length) {
      shelf.dataset.count = '0';
      const emptyLabel = shelfTab === 'active' ? 'No items currently in progress.'
        : shelfTab === 'document' ? 'No documents or Drive files saved yet.'
        : 'All caught up — nothing due for review.';
      shelf.innerHTML = `<div class="pv-empty pv-empty-compact">
        <p>${emptyLabel}</p>
        <button type="button" class="desk-action" data-v="shelf-tab" data-tab="featured">Show featured items</button>
      </div>`;
      return;
    }

    shelf.dataset.count = String(Math.min(sorted.length, 3));
    shelf.innerHTML = sorted.slice(0, 3).map(i => tile(i)).join('');
  }

  function paintNav() {
    const all = items(), counts = new Map(), groups = new Map(), tagCounts = new Map();
    for (const i of all) {
      counts.set(i.type, (counts.get(i.type) || 0) + 1);
      if (i.group) groups.set(i.group, (groups.get(i.group) || 0) + 1);
      if (Array.isArray(i.tags)) {
        for (const t of i.tags) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      }
    }
    const entry = (field, value, label, glyph, count) => {
      const active = value ? scope[field] === value : !scope.type && !scope.category && !scope.tag;
      return `<button type="button" data-v="${field}" data-value="${esc(value)}" aria-pressed="${active}" title="${esc(label)}">
        ${icon(glyph)}<span>${esc(label)}</span><small>${count}</small></button>`;
    };
    nav.innerHTML = entry('type', '', 'Everything', 'grid', all.length)
      + Object.entries(formats).map(([key, label]) => entry('type', key, label, key, counts.get(key) || 0)).join('')
      + (groups.size ? '<h3>Collections</h3>' : '')
      + [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([label, n]) => entry('category', label, label, 'folder', n)).join('')
      + (tagCounts.size ? '<h3>Tags</h3>' : '')
      + [...tagCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 16)
          .map(([t, n]) => entry('tag', t, '#' + t, 'tag', n)).join('');
  }

  function paintLibrary() {
    if (scope.category && !items().some(i => i.group === scope.category)) scope.category = '';
    if (scope.tag && !items().some(i => Array.isArray(i.tags) && i.tags.includes(scope.tag))) scope.tag = '';
    const navTop = nav.scrollTop, navLeft = nav.scrollLeft;
    paintNav();
    nav.scrollTop = navTop;
    nav.scrollLeft = navLeft;
    for (const b of get('state').children) b.setAttribute('aria-pressed', String(b.dataset.value === scope.stage));
    list.classList.toggle('is-list', listMode);
    if (viewBtn) viewBtn.innerHTML = icon(listMode ? 'grid' : 'list');
    const filtered = filterVault(items(), filtersNow());
    const exportButton = library.querySelector('[data-v=export]');
    exportButton.disabled = !filtered.length;
    exportButton.title = `Download ${filtered.length} visible item${filtered.length === 1 ? '' : 's'} as Markdown`;
    list.innerHTML = filtered.map(i => tile(i, true)).join('') || `<div class="pv-none">
      <p>${items().length ? 'No matching items.' : 'Nothing saved here yet.'}</p>
      ${items().length ? '<button type="button" data-v="clear" class="desk-action">Show all items</button>' : ''}</div>`;
  }

  function setFilter(filter = {}) {
    search.value = filter.query || '';
    scope = {
      type: Object.hasOwn(formats, filter.type) ? filter.type : '',
      category: filter.category || '',
      tag: filter.tag || '',
      stage: Object.hasOwn(states, filter.stage) ? filter.stage : '',
    };
    if (sortEl && filter.sort) sortEl.value = filter.sort;
    paintLibrary();
    list.scrollTop = 0;
  }

  function browse(filter = {}) {
    get('library-error').hidden = true;
    setFilter(filter);
    library.showModal();
    list.scrollTop = filter.top || 0;
    nav.scrollTop = filter.navTop || 0;
    nav.scrollLeft = filter.navLeft || 0;
  }

  function filter(field, value) {
    if (field === 'clear') setFilter();
    else if (field === 'stage') setFilter({ ...filtersNow(), stage: value });
    else setFilter({ [field]: value });
    const active = [...library.querySelectorAll('[data-v]')].find(n => n.dataset.v === field && n.dataset.value === value);
    active?.focus({ preventScroll: true });
  }

  function setShelfTab(tab) {
    shelfTab = ['featured', 'active', 'document', 'review'].includes(tab) ? tab : 'featured';
    paintCard();
  }

  function toggleViewMode() {
    listMode = !listMode;
    paintLibrary();
  }

  listen(search, 'input', () => { paintLibrary(); list.scrollTop = 0; });
  if (sortEl) listen(sortEl, 'change', () => { paintLibrary(); list.scrollTop = 0; });

  return {
    paintCard,
    paintLibrary,
    art,
    browse,
    filter,
    filtersNow,
    reset: setFilter,
    setShelfTab,
    toggleViewMode,
    snapshot: () => ({ ...filtersNow(), top: list.scrollTop, navTop: nav.scrollTop, navLeft: nav.scrollLeft }),
    exportVisible: () => download(filterVault(items(), filtersNow())),
  };
}
