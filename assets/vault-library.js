import {types,stages,filterVault,thumbnail,bookCover} from './vault-data.js';
import {siteIcon} from './link-preview.js';

const formats={article:'Articles',video:'Videos',book:'Books',document:'Documents',note:'Notes',link:'Links'};
const states={'':'All',favorite:'Starred',active:'In progress',finished:'Finished'};
const hasProgress=i=>['article','video','book'].includes(i.type);

export function libraryHTML(icon,button){
  return `<section id="pv-card" class="pd-tile" aria-label="Personal vault">
    <header><h2>My vault <span id="pv-count"></span></h2>
      <button data-v="browse" class="desk-action">View all ${icon('right')}</button>
    </header>
    <div id="pv-shelf"></div>
    <form id="pv-capture">
      ${icon('link')}<input type="text" maxlength="4096" autocomplete="off" placeholder="Paste a link, DOI or note…" aria-label="New vault item">
      <button type="submit" class="pd-primary">Save</button>
    </form>
  </section>
  <dialog id="pv-library" aria-labelledby="pv-heading">
    <header>
      <h2 id="pv-heading">My vault</h2>
      <div class="pv-search">${icon('search')}<input type="search" id="pv-find" placeholder="Search your vault…" aria-label="Search your vault"></div>
      ${button('cancel','x','Close')}
    </header>
    <div class="pv-browser">
      <nav id="pv-nav" aria-label="Vault collections"></nav>
      <section class="pv-panel" aria-label="Saved items">
        <div id="pv-state" role="group" aria-label="Reading status">${Object.entries(states).map(([value,label])=>`<button data-v="stage" data-value="${value}">${label}</button>`).join('')}</div>
        <p id="pv-library-error" class="pd-error" role="alert" hidden></p>
        <div id="pv-collection" tabindex="0" aria-label="Vault results"></div>
      </section>
    </div>
    <footer>
      <button data-v="import">Import bookmarks</button>
      <button data-v="export" aria-label="Export matching items as Markdown" title="Download the visible items as a Markdown file">${icon('down')}<span><span class="pv-export-verb">Export </span>Markdown</span></button>
      <button data-v="new" class="pd-primary">Save item</button>
    </footer>
  </dialog>`;
}

// These files can be opened in Markdown tools. Never include unselected data or ID records.
export function vaultMarkdown(items) {
  const groups=new Map();
  const literal=value=>String(value||'').replace(/[\\`*_{}\[\]()<>#+.!|~$-]/g,'\\$&');
  for (const i of items) {
    if (!['vault','note'].includes(i.kind))continue;
    const group=i.group||'Uncategorized';
    if(!groups.has(group))groups.set(group,[]);
    const label=literal(i.title).replace(/\s+/g,' ');
    const url=i.url?.replace(/</g,'%3C').replace(/>/g,'%3E');
    const title=url?`[${label}](<${url}>)`:label;
    const info=[types[i.type],i.favorite?'Starred':'',hasProgress(i)?stages[i.stage]:'',i.isbn?'ISBN '+i.isbn:'',i.date].filter(Boolean);
    const note=i.details?.split(/\r?\n/).map(line=>'> '+literal(line)).join('\n');
    groups.get(group).push(['### '+title,literal(info.join(' · ')),literal(i.preview?.summary),note].filter(Boolean).join('\n\n'));
  }
  return ['# My vault',...[...groups].flatMap(([label,sections])=>['## '+literal(label).replace(/\s+/g,' '),...sections])].join('\n\n')+'\n';
}

function download(items) {
  const url=URL.createObjectURL(new Blob([vaultMarkdown(items)],{type:'text/markdown;charset=utf-8'}));
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download='my-vault.md';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}

export function setupLibrary({get,icon,esc,tools,items,listen}) {
  const library=get('library'),nav=get('nav'),list=get('collection'),search=get('find');
  let scope={type:'',category:'',stage:''};
  const filtersNow=()=>({...scope,query:search.value});
  const img=src=>`<img loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}" alt="">`;
  const source=i=>i.url?new URL(i.url).hostname.replace(/^www\./,''):'';
  function art(i,loadIcon=true) {
    const youtube=thumbnail(i.url);
    const src=youtube || i.preview?.image || (i.type==='book' && bookCover(i.isbn));
    const letter=esc(i.title?.trim().slice(0,1).toUpperCase() || 'B');
    let fallback=icon(i.type);
    if(i.type==='book')fallback=`<b class="pv-binding"><span>${letter}</span></b>`;
    else if(i.type==='note' || i.type==='document')fallback=`<b class="pv-paper">${icon(i.type)}</b>`;
    else if(i.type==='link' && loadIcon && i.url && !src)fallback=siteIcon(i.url,esc,tools);
    else if(i.type==='video')fallback='';
    return `<span class="pv-cover cover-${i.type}" aria-hidden="true">
      <span class="pv-art">${fallback}</span>${src?img(src):''}
      ${i.type==='video'?`<i>${icon('play')}</i>`:''}
    </span>`;
  }

  function tile(i,full=false) {
    const title=esc(i.title),id=esc(i.id);
    const target=i.url?`<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer"`:`<button data-v="edit" data-id="${id}"`;
    const byline=['video','book'].includes(i.type)?i.preview?.summary:'';
    const meta=[byline||source(i)||i.date,i.group].filter(Boolean).join(' · ')
      || (i.isbn?'ISBN '+i.isbn:stages[i.stage]);
    const summary=i.preview?.summary||i.details;
    const label=i.stage==='finished'?'Finished':i.stage==='active'?'In progress':'';
    const star=i.kind==='note'?i.important:i.favorite;
    const editTitle=esc('Edit '+i.title);
    return `<article class="pv-row" data-type="${i.type}">
      ${target} class="pv-main" aria-label="${i.url?'Open':'Read'} ${title}" title="${title}">
        ${art(i)}
        <span class="pv-caption">
          <span class="pv-format">${icon(i.type)}${types[i.type]}${label?`<span>· ${label}</span>`:''}</span>
          <strong>${title}</strong><small>${esc(meta)}</small>
          ${summary && summary!==byline?`<span class="pv-summary">${esc(summary)}</span>`:''}
        </span>
      ${i.url?'</a>':'</button>'}
      <button class="pv-pin" data-v="star" data-id="${id}" aria-pressed="${!!star}" title="${star?'Unstar':'Star'}" aria-label="${star?'Unstar':'Star'} ${title}">${icon('star')}</button>
      <div class="pv-controls">
        ${full && hasProgress(i)?`<button class="pv-mark" data-v="finish" data-id="${id}" data-done="${i.stage==='finished'}"
          title="${i.stage==='finished'?'Mark unfinished':'Mark finished'}" aria-label="${i.stage==='finished'?'Mark unfinished':'Mark finished'} ${title}">${icon('check')}</button>`:''}
        <button data-v="edit" data-id="${id}" class="pv-edit" title="${editTitle}" aria-label="${editTitle}">${icon('pen')}</button>
      </div>
    </article>`;
  }
  function paintCard(){
    const sorted=filterVault(items());
    get('count').textContent=sorted.length||'';
    const shelf=get('shelf');
    shelf.dataset.count=Math.min(sorted.length,3);
    shelf.innerHTML=sorted.length?sorted.slice(0,3).map(i=>tile(i)).join(''):
      `<div class="pv-empty">
        <div class="pv-empty-art" aria-hidden="true"><i>${icon('book')}</i><i>${icon('video')}</i><i>${icon('document')}</i></div>
        <strong>Your personal library</strong><p>Save a link below or start with a book.</p>
        <div><button class="desk-action" data-v="book">Find a book</button>
          ${tools?.bookmarks?'<button class="desk-action" data-v="import">Import bookmarks</button>':''}</div>
      </div>`;
  }

  function paintNav(){
    const all=items(),counts=new Map(),groups=new Map();
    for (const i of all){
      counts.set(i.type,(counts.get(i.type)||0)+1);
      if(i.group)groups.set(i.group,(groups.get(i.group)||0)+1);
    }
    const entry=(field,value,label,glyph,count)=>{
      const active=value?scope[field]===value:!scope.type&&!scope.category;
      return `<button data-v="${field}" data-value="${esc(value)}" aria-pressed="${active}" title="${esc(label)}">
        ${icon(glyph)}<span>${esc(label)}</span><small>${count}</small></button>`;
    };
    nav.innerHTML=entry('type','','Everything','grid',all.length)
      +Object.entries(formats).map(([key,label])=>entry('type',key,label,key,counts.get(key)||0)).join('')
      +(groups.size?'<h3>Collections</h3>':'')
      +[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([label,n])=>entry('category',label,label,'folder',n)).join('');
  }
  function paintLibrary(){
    if(scope.category&&!items().some(i=>i.group===scope.category))scope.category='';
    const navTop=nav.scrollTop,navLeft=nav.scrollLeft;
    paintNav();
    nav.scrollTop=navTop;
    nav.scrollLeft=navLeft;
    for (const b of get('state').children) b.setAttribute('aria-pressed',b.dataset.value===scope.stage);
    const filtered=filterVault(items(),filtersNow());
    const exportButton=library.querySelector('[data-v=export]');
    exportButton.disabled=!filtered.length;
    exportButton.title=`Download ${filtered.length} visible item${filtered.length===1?'':'s'} as Markdown`;
    list.innerHTML=filtered.map(i=>tile(i,true)).join('') || `<div class="pv-none">
      <p>${items().length?'No matching items.':'Nothing saved here yet.'}</p>
      ${items().length?'<button data-v="clear" class="desk-action">Show all items</button>':''}</div>`;
  }
  function setFilter(filter={}){
    search.value=filter.query || '';
    scope={type:Object.hasOwn(formats,filter.type)?filter.type:'',category:filter.category||'',
      stage:Object.hasOwn(states,filter.stage)?filter.stage:''};
    paintLibrary();
    list.scrollTop=0;
  }
  function browse(filter={}){
    get('library-error').hidden=true;
    setFilter(filter);
    library.showModal();
    list.scrollTop=filter.top||0;
    nav.scrollTop=filter.navTop||0;
    nav.scrollLeft=filter.navLeft||0;
  }
  function filter(field,value){
    if(field==='clear')setFilter();
    else if(field==='stage')setFilter({...filtersNow(),stage:value});
    else setFilter({[field]:value});
    const active=[...library.querySelectorAll('[data-v]')].find(n=>n.dataset.v===field && n.dataset.value===value);
    active?.focus({preventScroll:true});
  }
  listen(search,'input',()=>{paintLibrary();list.scrollTop=0;});
  return {paintCard,paintLibrary,art,browse,filter,filtersNow,reset:setFilter,
    snapshot:()=>({...filtersNow(),top:list.scrollTop,navTop:nav.scrollTop,navLeft:nav.scrollLeft}),
    exportVisible:()=>download(filterVault(items(),filtersNow()))};
}
