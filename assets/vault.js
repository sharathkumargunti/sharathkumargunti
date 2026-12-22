import {fetchPreview,previewRequest,siteIcon,linkTitle,cleanPreview} from './link-preview.js';
import {transferHTML,setupTransfer} from './vault-transfer.js';
import {safeLink} from './planner-settings.js';
import {bookCover, types, stages, resourceFrom, resourcesOf, filterVault, thumbnail, youtubeId} from './vault-data.js';

const options = entries => Object.entries(entries).map(([key,label])=>`<option value="${key}">${label}</option>`).join('');
const filters = {article:'Articles',video:'Videos',book:'Books',document:'Docs',note:'Notes',link:'Links'};
const sourceName = item=>item.url ? new URL(item.url).hostname.replace(/^www\./,'') : '';

export function vaultHTML(icon,button) {
  return `<section id="pv-card" class="pd-tile" aria-label="Personal vault">
    <header><h2>My vault <span id="pv-count"></span></h2>
      <button data-v="browse" class="desk-action">View all</button>
    </header>
    <div id="pv-shelf"><div id="pv-featured"></div><div id="pv-recent"></div></div>
    <form id="pv-capture">
      <input type="text" maxlength="4096" autocomplete="off" placeholder="Paste a link or write a note…" aria-label="New vault item">
      <button type="submit" class="pd-primary">Save</button>
    </form>
  </section>
  <dialog id="pv-library" aria-labelledby="pv-heading">
    <header><h2 id="pv-heading">My vault</h2>${button('cancel','x','Close')}</header>
    <input type="search" id="pv-find" placeholder="Search titles, categories, notes and links…" aria-label="Search the vault">
    <div class="pv-filters">
      <select id="pv-kind" aria-label="Item type"><option value="">All types</option>${options(filters)}</select>
      <select id="pv-state" aria-label="Reading status"><option value="">All statuses</option><option value="favorite">Starred</option>${options(stages)}</select>
    </div>
    <p id="pv-library-error" class="pd-error" role="alert" hidden></p><div id="pv-collection"></div>
    <footer><button data-v="import">Import bookmarks</button><button data-v="new" class="pd-primary">Save item</button></footer>
  </dialog>
  ${transferHTML(button)}
  <dialog id="pv-edit" aria-labelledby="pv-title">
    <form id="pv-form" autocomplete="off">
      <header><h2 id="pv-title">Save to vault</h2>${button('cancel','x','Close')}</header>
      <div class="pd-fields">
        <label class="pd-span" id="pv-address">Link<input name="url" inputmode="url" autocapitalize="off" spellcheck="false" maxlength="4096" placeholder="Paste a URL or YouTube link" autocomplete="off"></label>
        <div class="pd-span" id="pv-preview" hidden></div>
        <div class="pd-span" id="pv-enrich" hidden>
          <small id="pv-disclosure"></small>
          <button data-v="enrich" type="button">Get preview</button>
        </div>
        <label>Type<select name="type">${options(types)}</select></label>
        <label>Category<input name="group" maxlength="40" placeholder="Optional"></label>
        <label id="pv-isbn" class="pd-span" hidden>ISBN · optional cover from Open Library<input name="isbn" maxlength="26" placeholder="10 or 13 digits">
        <small>Adding an ISBN requests the cover from Open Library.</small></label>
        <label class="pd-span">Title<input name="title" maxlength="160" placeholder="Give it a name"></label>
        <label class="pd-span">Notes<textarea name="details" rows="3" maxlength="10000" placeholder="What would you like to remember?"></textarea></label>
        <label id="pv-progress">Status<select name="stage">${options(stages)}</select></label>
        <label class="pv-favorite"><input type="checkbox" name="favorite">Starred</label>
      </div>
      <div id="pv-tools" hidden>
        <a id="pv-open" target="_blank" rel="noopener noreferrer">Open ${icon('external')}</a>
        <button type="button" data-v="qr">QR code</button>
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
  const library=get('library'), editor=get('edit'), form=get('form'), capture=get('capture');
  const field=name=>form.elements.namedItem(name);
  const alert=form.querySelector('.pd-error');
  let afterSave,items=[],editing,saving=false,previousType='article',metadata=null,request;
  const tools=store.linkTools;
  const transfer=setupTransfer({get,listen,items:()=>items,tools,store,save,error,esc,completed:()=>library.close()});
  library.querySelector('[data-v=import]').hidden=!tools?.bookmarks;
  const find=id=>items.find(i=>i.id===id);
  const img=src=>`<img loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}" alt="">`;
  const cleanUrl=value=>{
    const text=value.trim();
    return safeLink(/^[\w.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(text)?'https://'+text:text);
  };
  function art(i,loadIcon=true){
    const youtube=thumbnail(i.url);
    const book=i.type==='book' && bookCover(i.isbn);
    const src=youtube || book || i.preview?.image;
    const glyph=loadIcon && i.url && !src?siteIcon(i.url,esc,tools):icon(i.type);
    return `<span class="pv-cover cover-${i.type}" aria-hidden="true">
      <span class="pv-art">${glyph}</span>
      ${src?img(src):''}${youtube?`<i>${icon('play')}</i>`:''}
    </span>`;
  }
  function row(i,featured=false,inLibrary=false){
    const id=esc(i.id),title=esc(i.title);
    const meta=[sourceName(i)||types[i.type],i.group,i.stage!=='saved'?stages[i.stage]:''].filter(Boolean);
    const summary=i.preview?.summary||i.details;
    const text=`<span class="pv-caption"><strong>${i.favorite?icon('star'):''}${title}</strong>
      <small>${esc(meta.join(' · '))}</small>
      ${featured && summary?`<span class="pv-summary">${esc(summary)}</span>`:''}</span>`;
    const content=art(i)+text;
    const main=i.url ? `<a class="pv-main" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer" title="Open ${title}">${content}</a>`
      : `<button class="pv-main" type="button" data-v="edit" data-id="${id}">${content}</button>`;
    const reading=['article','book','video'].includes(i.type);
    return `<div class="${featured?'pv-feature':'pv-row'}">${main}
      ${inLibrary && reading?`<button class="pv-mark" data-v="finish" data-id="${id}" data-done="${i.stage==='finished'}"
        title="${i.stage==='finished'?'Mark unfinished':'Mark finished'}" aria-label="${i.stage==='finished'?'Mark unfinished':'Mark finished'} · ${title}">${icon('check')}</button>`:''}
      <button data-v="edit" data-id="${id}" class="pv-edit" title="Edit ${title}" aria-label="Edit ${title}">${icon('pen')}</button></div>`;
  }
  function paintCard(){
    const visible=filterVault(items);
    get('count').textContent=visible.length||'';
    const main=visible[0];
    get('featured').innerHTML=main?row(main,true):
      `<div class="pv-empty"><div class="pv-empty-art" aria-hidden="true"><i>${icon('book')}</i><i>${icon('video')}</i><i>${icon('document')}</i></div>
       <strong>Your personal library</strong><p>Keep links, articles, videos, books and documents here.</p>
       ${tools?.bookmarks?'<button class="desk-action" data-v="import">Import browser bookmarks</button>':''}</div>`;
    get('recent').innerHTML=visible.slice(1,4).map(i=>row(i)).join('');
  }
  const filtersNow=()=>({type:get('kind').value,stage:get('state').value,query:get('find').value});
  function paintLibrary() {
    const filtered=filterVault(items,filtersNow());
    get('collection').innerHTML=filtered.map(i=>row(i,false,true)).join('') || '<p class="pd-empty-text">No matches in the vault.</p>';
  }
  function browse(filter={}) {
    get('find').value=filter.query || '';
    for (const [key,value] of [['kind',filter.type],['state',filter.stage]]) {
      get(key).value=value || '';
      if (get(key).selectedIndex<0) get(key).value='';
    }
    paintLibrary();
    library.showModal();
  }
  function update(records,notes) {
    const plannerNotes=notes.map(i=>({...i,type:'note',stage:'saved',url:'',favorite:!!i.important,savedAt:Date.parse(i.date+'T00:00:00')}));
    items=[...resourcesOf(records),...plannerNotes];
    if(library.open) paintLibrary();
  }
  function abortLookup(){
    request?.abort();
    request=undefined;
    get('enrich').querySelector('button').disabled=false;
  }
  function configure(loadIcon=true){
    const kind=field('type').value, optional=['note','book'].includes(kind);
    field('url').required=!optional;
    field('title').required=optional;
    field('url').placeholder=optional?'Optional link':'Paste a URL or YouTube link';
    get('progress').hidden=!['book','article','video'].includes(kind);
    get('isbn').hidden=kind!=='book';
    const preview=get('preview'), url=cleanUrl(field('url').value);
    if(metadata?.url!==url) metadata=null;
    const isbn=kind==='book'?field('isbn').value:'';
    const youtube=!!youtubeId(url);
    const source=url && !youtube && !bookCover(isbn) && previewRequest(url);
    get('enrich').hidden=!source;
    if(source){
      get('disclosure').textContent=source.source==='Microlink'?
        'For public pages only. Get preview sends this address to Microlink without the query or fragment. '+source.page:
        'Get a title and image directly from '+source.source+'.';
      get('enrich').querySelector('button').textContent=metadata?'Refresh preview':'Get preview';
    }
    preview.hidden=!url&&!bookCover(isbn);
    const heading=metadata?.title || (youtube?'YouTube video':url?linkTitle(url):'Open Library');
    const summary=metadata?.summary || (url?new URL(url).hostname:'Cover by ISBN');
    preview.innerHTML=preview.hidden?'':art({url,type:kind,preview:metadata,isbn},loadIcon)+
      `<div><strong>${esc(heading)}</strong><small>${esc(summary)}</small></div>`;
    get('tools').querySelector('[data-v=qr]').hidden=!(tools?.phoneCode && editing?.url);
    get('tools').hidden=!editing;
    get('tools').querySelector('[data-v=draft]').hidden=kind!=='note';
    form.querySelector('[data-v=remove]').hidden=!editing;
    get('open').hidden=!editing?.url;
    get('open').href=editing?.url || '';
  }
  function open(item,draft,callback) {
    if(saving) return;
    if(item?.kind==='note') { library.close(); onNote(item.id); return; }
    abortLookup();
    editing=item;
    afterSave=callback;
    const defaults={type:library.open?get('kind').value||'link':'link',group:'',stage:'saved'};
    const data={...defaults,...item,...draft};
    metadata=cleanPreview(data.preview,data.url);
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
    data.url=cleanUrl(data.url)||data.url.trim();
    data.favorite=field('favorite').checked;
    data.preview=metadata;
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
    abortLookup();
    saving=true;
    const inputs=[...form.elements];
    inputs.forEach(el=>{el.disabled=true;});
    const ok=await save(()=>remove?store.remove(id):id?store.change(id,item):store.create([item]),alert);
    inputs.forEach(el=>{el.disabled=false;});
    saving=false;
    if(ok){
      editor.close();
      if(!remove && afterSave) afterSave();
      if(!remove && library.open && !filterVault([item],filtersNow()).length){
        get('find').value=get('kind').value=get('state').value='';
        paintLibrary();
      }
      paintCard();
    }
  }
  const captureInput=capture.querySelector('input');
  function clearCapture(){captureInput.value='';}
  listen(capture,'submit',e=>{
    e.preventDefault();
    const text=captureInput.value.trim(),url=cleanUrl(text);
    if(url) open(null,{type:youtubeId(url)?'video':'link',url},clearCapture);
    else if(text) open(null,{type:'note',title:text.slice(0,160),details:text.slice(160)},clearCapture);
    else open();
  });
  listen(editor,'close',abortLookup);
  async function enrich(){
    abortLookup();
    const url=cleanUrl(field('url').value);
    const job=request=new AbortController();
    const timeout=setTimeout(()=>job.abort(),8500);
    const trigger=get('enrich').querySelector('button');
    trigger.disabled=true;trigger.textContent='Loading…';error('',alert);
    try{
      const data=await fetchPreview(url,job.signal);
      if(request!==job || url!==cleanUrl(field('url').value) || !editor.open)return;
      if(data.title && (!field('title').value || field('title').value===linkTitle(url) || field('title').value===metadata?.title)) field('title').value=data.title;
      metadata=data;
    }catch{
      if(request===job) error('The preview could not load. You can still save this link.',alert);
    }finally{
      clearTimeout(timeout);
      if(request===job){abortLookup();configure();}
    }
  }
  listen(form,'submit',e=>{ e.preventDefault(); submit(); });
  listen(editor,'cancel',e=>{ if(saving) e.preventDefault(); });
  listen(field('type'),'change',()=>{previousType=field('type').value; configure();});
  listen(field('url'),'change',()=>{
    const url=cleanUrl(field('url').value);
    if(url)field('url').value=url;
    configure();
  });
  listen(field('url'),'input',event=>{
    abortLookup();
    error('',alert);
    if(youtubeId(cleanUrl(field('url').value))) field('type').value='video';
    else if(!editing && field('type').value==='video') field('type').value=previousType;
    // Wait for paste or change before contacting a partly typed hostname.
    configure(event.inputType==='insertFromPaste');
  });
  listen(field('isbn'),'input',()=>configure());
  listen(get('find'),'input',paintLibrary);
  for(const filter of ['kind','state']) listen(get(filter),'change',paintLibrary);
  listen(root,'click',async e=>{
    const b=e.target.closest('[data-v]');
    if(!b || b.disabled || saving) return;
    const i=find(b.dataset.id);
    switch(b.dataset.v) {
      case 'import': transfer.open();return;
      case 'enrich': enrich();return;
      case 'qr':
        if(editing?.url!==cleanUrl(field('url').value)) return error('Save the changed link first.',alert);
        try{transfer.phone(editing);}catch{error('This link is too long for a readable QR code.',alert);}
        return;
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
        if(Object.keys(values).some(k=>k==='preview'?JSON.stringify(values.preview)!==JSON.stringify(editing.preview):values[k]!==editing[k]))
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
    const view={quick:captureInput.value,importing:get('import').open};
    if(library.open) view.library={...filtersNow(),top:get('collection').scrollTop};
    if(editor.open && !saving) view.editor={id:editing?.id,draft:read(),fromJot:!!afterSave && afterSave!==clearCapture,fromCapture:afterSave===clearCapture};
    return view;
  }
  function restore(view,visible,clearJot){
    if(!view) return;
    captureInput.value=view.quick||'';

    paintCard();
    if(!visible) return;
    if(view.library){browse(view.library);get('collection').scrollTop=view.library.top || 0;}
    if(view.importing)transfer.open();
    if(view.editor && (!view.editor.id || find(view.editor.id))) open(find(view.editor.id),view.editor.draft,view.editor.fromJot?clearJot:view.editor.fromCapture?clearCapture:null);
  }
  return {update,snapshot,restore,paintCard,
    dispose(){abortLookup();transfer.dispose();},
    browseNotes(){browse({type:'note'});},
    capture(data,done){open(null,data,done);},
    openById(id){const i=find(id);if(i)open(i);},
    resources:()=>items.filter(i=>i.kind==='vault')};
}
