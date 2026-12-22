import {bookCover, types, stages, resourceFrom, resourcesOf, filterVault, thumbnail, youtubeId} from './vault-data.js';

const options = entries => Object.entries(entries).map(([key,label])=>`<option value="${key}">${label}</option>`).join('');
const filters = {article:'Articles',video:'Videos',book:'Books',document:'Docs',note:'Notes',link:'Links'};
const sourceName = item=>item.url ? new URL(item.url).hostname.replace(/^www\./,'') : '';

export function vaultHTML(icon,button) {
  return `<section id="pv-card" class="pd-tile" aria-label="Personal vault">
    <header><h2>${icon('vault')} My vault <span id="pv-count"></span></h2>
      <div class="pv-actions">
      <button data-v="browse" class="pv-text">View all ${icon('right')}</button></div>
    </header>
    <div id="pv-tabs" role="group" aria-label="Vault filters">
      ${Object.entries({'':'All',...filters}).map(([key,label])=>`<button data-v="filter" data-type="${key}">${label}</button>`).join('')}
    </div>
    <div id="pv-featured"></div>
    <div id="pv-recent"></div>
  </section>
  <dialog id="pv-library" aria-labelledby="pv-heading">
    <header><h2 id="pv-heading">Vault</h2><div class="pv-actions"><button data-v="new" class="pd-primary">${icon('plus')} Save</button>${button('cancel','x','Close')}</div></header>
    <input type="search" id="pv-find" placeholder="Search titles, categories, notes and links…" aria-label="Search the vault">
    <div class="pv-filters">
      <select id="pv-kind" aria-label="Item type"><option value="">All types</option>${options(filters)}</select>
      <select id="pv-group" aria-label="Filter categories"></select>
      <select id="pv-state" aria-label="Reading status"><option value="">All statuses</option><option value="favorite">Starred</option>${options(stages)}</select>
    </div>
    <p id="pv-library-error" class="pd-error" role="alert" hidden></p><div id="pv-collection"></div>
  </dialog>
  <dialog id="pv-edit" aria-labelledby="pv-title">
    <form id="pv-form" autocomplete="off">
      <header><h2 id="pv-title">Save to vault</h2>${button('cancel','x','Close')}</header>
      <div class="pd-fields">
        <label class="pd-span" id="pv-address">Link<input name="url" type="url" maxlength="4096" placeholder="Paste a URL or YouTube link" autocomplete="off"></label>
        <div class="pd-span" id="pv-preview" hidden></div>
        <label>Type<select name="type">${options(types)}</select></label>
        <label>Category<input name="group" list="pv-categories" maxlength="40" placeholder="Choose or create"></label>
        <datalist id="pv-categories"></datalist>
        <label id="pv-isbn" class="pd-span" hidden>ISBN · optional cover from Open Library<input name="isbn" maxlength="26" placeholder="10 or 13 digits">
        <small>Adding an ISBN requests the cover from Open Library.</small></label>
        <label class="pd-span">Title<input name="title" maxlength="160" placeholder="Give it a name"></label>
        <label class="pd-span">Notes<textarea name="details" rows="3" maxlength="10000" placeholder="What would you like to remember?"></textarea></label>
        <label id="pv-progress">Status<select name="stage">${options(stages)}</select></label>
        <label class="pv-favorite"><input type="checkbox" name="favorite">Starred</label>
      </div>
      <div id="pv-tools" hidden>
        <a id="pv-open" target="_blank" rel="noopener noreferrer">Open ${icon('external')}</a>
        <button type="button" data-v="timer">${icon('timer')} Focus</button>
        <button type="button" data-v="plan">${icon('task')} Create task</button>
        <button type="button" data-v="draft">Copy to Write</button>
      </div>
      <p role="alert" class="pd-error" hidden></p>
      <footer><button type="button" class="pd-danger" data-v="remove">Delete</button>
      <button type="button" data-pd="cancel">Cancel</button><button type="submit" class="pd-primary">Save</button></footer>
    </form>
  </dialog>`;
}

export function setupVault({root,listen,icon,esc,store,save,error,onNote,onFocus,onPlan}) {
  const get=name=>root.querySelector('#pv-'+name);
  const library=get('library'), editor=get('edit'), form=get('form'), category=root.querySelector('#pd-scope');
  const field=name=>form.elements.namedItem(name);
  const alert=form.querySelector('.pd-error');
  let afterSave, items=[], type='', editing, saving=false, previousType='article';
  const find=id=>items.find(i=>i.id===id);
  const typeButtons=[...get('tabs').querySelectorAll('button')];
  // Only the YouTube and Open Library image endpoints are used for previews.
  listen(root,'error',event=>{
    if(event.target.matches?.('.pv-cover img')) event.target.remove();
  },true);
  const art = url=>`<span class="pv-cover" data-shade="${youtubeId(url).charCodeAt(0)%3}">
    <span class="pv-provider">YouTube</span><img loading="lazy" referrerpolicy="no-referrer" src="${thumbnail(url)}" alt="">
    <i>${icon('play')}</i></span>`;
  function cover(i){
    const isbn=i.type==='book'?bookCover(i.isbn):'';
    const image=isbn?`<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${isbn}">`:'';
    return `<span class="pv-cover pv-print print-${i.type}" aria-hidden="true">
      <span><i>${icon(i.type)}</i><b>${esc(i.title.slice(0,44))}</b></span>${image}</span>`;
  }
  function row(i,featured=false) {
    const id=esc(i.id), title=esc(i.title);
    const label=featured?[i.group||types[i.type],i.stage!=='saved'?stages[i.stage]:sourceName(i)].filter(Boolean)
      :[i.group,sourceName(i),i.stage!=='saved'?stages[i.stage]:''].filter(Boolean);
    const meta=esc(label.join(' · ') || (i.details || types[i.type]));
    const thumb = thumbnail(i.url);
    const graphic=thumb ? art(i.url) : featured || (i.type==='book' && bookCover(i.isbn)) ? cover(i) : `<span class="pv-icon pv-${i.type}">${icon(i.type)}</span>`;
    const text=`<span class="pv-caption"><strong>${i.favorite?icon('star'):''}${title}</strong><small>${meta}</small></span>`;
    const main=i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer" title="Open ${title}">${graphic}${text}</a>`
      : `<button type="button" data-v="edit" data-id="${id}">${graphic}${text}</button>`;
    const reading=['article','book','video'].includes(i.type);
    return `<div class="${featured?'pv-feature':'pv-row'}">${main}
      ${(!featured || type) && reading ? `<button class="pv-mark" data-v="finish" data-id="${id}" data-done="${i.stage==='finished'}"
        title="${i.stage==='finished'?'Mark unfinished':'Mark finished'}" aria-label="${i.stage==='finished'?'Mark unfinished':'Mark finished'} · ${title}">${icon('check')}</button>`:''}
      <button data-v="edit" data-id="${id}" class="pv-edit" title="Edit ${title}" aria-label="Edit ${title}">${icon('pen')}</button></div>`;
  }
  function paintCard() {
    const visible=filterVault(items,{category:category.value,type});
    get('count').textContent=visible.length || '';
    for (const b of typeButtons) b.setAttribute('aria-pressed',String(b.dataset.type===type));
    const featured=visible.slice(0,4);
    const other=visible.slice(4,8);
    get('featured').innerHTML=featured.map(i=>row(i,true)).join('');
    get('recent').innerHTML=other.map(i=>row(i)).join('');
    if (!visible.length) {
      const first=!items.length && !type;
      get('recent').innerHTML=`<div class="pv-empty">${icon('vault')}
        <strong>${first?'Save something worth returning to':'Nothing saved here yet'}</strong>
        <p>${first?'Keep articles, lectures, books, notes and document links together.':'Add an item or choose another filter.'}</p>
        ${first?`<div class="pv-first"><button data-v="new">${icon('link')} Save a link</button>
          <button data-v="new" data-type="note">${icon('pen')} Write a note</button></div>`:
          `<button data-v="new">${icon('plus')} ${type?'Add '+types[type].toLowerCase():'Save to vault'}</button>`}</div>`;
    }
  }
  const filtersNow=()=>({type:get('kind').value,category:get('group').value,stage:get('state').value,query:get('find').value});
  function paintLibrary() {
    const filtered=filterVault(items,filtersNow());
    get('collection').innerHTML=filtered.map(i=>row(i)).join('') || '<p class="pd-empty-text">No matches in the vault.</p>';
  }
  function browse(filter={type,category:category.value}) {
    get('find').value=filter.query || '';
    for (const [key,value] of [['kind',filter.type],['group',filter.category],['state',filter.stage]]) {
      get(key).value=value || '';
      if (get(key).selectedIndex<0) get(key).value='';
    }
    paintLibrary();
    library.showModal();
  }
  function update(records,notes,categories) {
    const plannerNotes=notes.map(i=>({...i,type:'note',stage:'saved',url:'',favorite:!!i.important,savedAt:Date.parse(i.date+'T00:00:00')}));
    items=[...resourcesOf(records),...plannerNotes];
    const groups=[...new Set([...categories,...items.map(i=>i.group).filter(Boolean)])].sort();
    const menu=get('group'),current=menu.value;
    menu.replaceChildren(new Option('All categories',''),...groups.map(g=>new Option(g,g)));
    if(groups.includes(current)) menu.value=current;

    get('categories').replaceChildren(...groups.map(g=>new Option(g,g)));
    if(library.open) paintLibrary();
  }
  function configure() {
    const kind=field('type').value;
    const optional=['note','book'].includes(kind);
    field('url').required=!optional;
    field('title').required=optional;
    field('url').placeholder=optional?'Optional link':'Paste a URL or YouTube link';
    get('progress').hidden=!['book','article','video'].includes(kind);
    const preview=get('preview'), url=field('url').value;
    get('isbn').hidden=kind!=='book';
    const isbn=kind==='book'?field('isbn').value:'';
    preview.hidden=!thumbnail(url) && !bookCover(isbn);
    preview.innerHTML=preview.hidden?'':thumbnail(url)?art(url):cover({type:'book',title:'',isbn});
    get('tools').hidden=!editing;
    get('tools').querySelector('[data-v=draft]').hidden=kind!=='note';
    form.querySelector('[data-v=remove]').hidden=!editing;
    get('open').hidden=!editing?.url;
    get('open').href=editing?.url || '';
  }
  function open(item,draft,callback) {
    if(saving) return;
    if(item?.kind==='note') { library.close(); onNote(item.id); return; }
    editing=item;
    afterSave=callback;
    const defaults={type:library.open?get('kind').value||'article':type||'article',
      group:library.open?get('group').value:category.value,stage:'saved'};
    const data={...defaults,...item,...draft};
    form.reset();
    for(const key of ['type','group','url','title','details','stage','isbn']) field(key).value=data[key] || '';
    field('favorite').checked=!!data.favorite;
    previousType=field('type').value;
    get('title').textContent=item?'Edit vault item':'Save to vault';
    error('',alert);
    configure();
    editor.showModal();
    field(['book','note'].includes(data.type)?'title':'url').focus();
  }
  function read() {
    const data=Object.fromEntries(new window.FormData(form));
    data.favorite=field('favorite').checked;
    return data;
  }
  function closeAll() { editor.close(); library.close(); }
  async function submit(remove=false) {
    if(saving) return;
    const id=editing?.id;
    if(remove && (!id || !confirm('Remove this item from your vault?'))) return;
    let item;
    if(!remove) {
      try { item={...resourceFrom(read()),savedAt:Date.now()}; }
      catch(e){ error(e.message,alert); return; }
    }
    saving=true;
    const inputs=[...form.elements];
    inputs.forEach(el=>{el.disabled=true;});
    const ok=await save(()=>remove?store.remove(id):id?store.change(id,item):store.create([item]),alert);
    inputs.forEach(el=>{el.disabled=false;});
    saving=false;
    if(ok){
      editor.close();
      if(!remove && afterSave) afterSave();
      if(!remove && !library.open){
        if(type && type!==item.type) type='';
        if(category.value && category.value!==item.group) {
          category.value='';
          category.dispatchEvent(new window.Event('change'));
        }
        paintCard();
      }
    }
  }
  listen(form,'submit',e=>{ e.preventDefault(); submit(); });
  listen(editor,'cancel',e=>{ if(saving) e.preventDefault(); });
  listen(field('type'),'change',()=>{previousType=field('type').value; configure();});
  listen(field('url'),'input',()=>{
    if(youtubeId(field('url').value)) field('type').value='video';
    else if(!editing && field('type').value==='video') field('type').value=previousType;
    configure();
  });
  listen(field('isbn'),'input',configure);
  listen(get('find'),'input',paintLibrary);
  for(const filter of ['kind','group','state']) listen(get(filter),'change',paintLibrary);
  listen(root,'click',async e=>{
    const b=e.target.closest('[data-v]');
    if(!b || b.disabled || saving) return;
    const i=find(b.dataset.id);
    switch(b.dataset.v) {
      case 'filter': type=b.dataset.type; paintCard(); return;
      case 'browse': browse(); return;
      case 'new': open(null,b.dataset.type?{type:b.dataset.type}:null); return;
      case 'edit': if(i) open(i); return;
      case 'remove': submit(true); return;
      case 'finish':
        if (!i) return;
        b.disabled=true;
        await save(()=>store.change(i.id,{stage:i.stage==='finished'?'saved':'finished'}),library.open?get('library-error'):undefined);
        b.disabled=false;
        return;
      case 'draft': case 'timer': case 'plan':
        if(!editing) return;
        const values=read();
        if(Object.keys(values).some(k=>values[k]!==editing[k]))
          return error('Save your changes first.',alert);
        if(b.dataset.v==='plan') {
          closeAll();
          onPlan(editing);
        } else if(b.dataset.v==='timer') {
          if (onFocus(editing)!==false) closeAll();
        } else if(await store.startDraft(editing)) closeAll();
    }
  });
  function snapshot(){
    const view={type};
    if(library.open) view.library={...filtersNow(),top:get('collection').scrollTop};
    if(editor.open && !saving) view.editor={id:editing?.id,draft:read(),fromJot:!!afterSave};
    return view;
  }
  function restore(view,visible,clearJot){
    if(!view) return;
    type=Object.hasOwn(types,view.type)?view.type:'';

    paintCard();
    if(!visible) return;
    if(view.library){browse(view.library);get('collection').scrollTop=view.library.top || 0;}
    if(view.editor && (!view.editor.id || find(view.editor.id))) open(find(view.editor.id),view.editor.draft,view.editor.fromJot?clearJot:null);
  }
  return {update,snapshot,restore,paintCard,
    showType(value){type=value;paintCard();},
    browseNotes(){browse({type:'note',category:category.value});},
    capture(data,done){open(null,data,done);},
    openById(id){const i=find(id);if(i)open(i);},
    resources:()=>items.filter(i=>i.kind==='vault')};
}
