import {fetchPreview,previewRequest,doiLink,searchBooks,linkTitle,cleanPreview} from './link-preview.js';
import {libraryHTML,setupLibrary} from './vault-library.js';
import {transferHTML,setupTransfer} from './vault-transfer.js';
import {safeLink} from './planner-settings.js';
import {bookCover, types, stages, resourceFrom, resourcesOf, filterVault, youtubeId} from './vault-data.js';

const options = entries => Object.entries(entries).map(([key,label])=>`<option value="${key}">${label}</option>`).join('');

export function vaultHTML(icon,button) {
  return `${libraryHTML(icon,button)}
  <dialog id="pv-books" aria-labelledby="pv-books-title">
    <header><h2 id="pv-books-title">Find a book</h2>${button('cancel','x','Close')}</header>
    <form id="pv-search-books">
      <input type="search" placeholder="Title, author or ISBN" aria-label="Title, author or ISBN" maxlength="160" required>
      <button type="submit" class="pd-primary">Search</button>
    </form>
    <p class="pd-small" id="pv-books-status" role="status">Search sends these words to Open Library.</p>
    <div id="pv-matches"></div>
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
        <label>Collection<input name="group" maxlength="40" placeholder="Optional"></label>
        <div id="pv-isbn" class="pd-span" hidden>
          <label>ISBN · optional<input name="isbn" maxlength="26" placeholder="10 or 13 digits"></label>
          <button type="button" data-v="search-books">${icon('search')} Find a book</button>
          <small>Search by title or use an ISBN for an Open Library cover.</small>
        </div>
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
  const shelf=setupLibrary({get,icon,esc,tools,items:()=>items,listen});
  const {art,paintLibrary,paintCard,browse,filtersNow}=shelf;
  const cleanUrl=value=>{
    const text=value.trim();
    return safeLink(doiLink(text)) || safeLink(/^[\w.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(text)?'https://'+text:text);
  };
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
    const source=url && kind!=='book' && previewRequest(url);
    get('enrich').hidden=!source;
    if(source){
      get('disclosure').textContent=source.source==='Microlink'?
        'For public pages only. Get preview sends this address to Microlink without the query or fragment. '+source.page:
        source.source==='YouTube'?'Get the title and channel from YouTube using the video ID.':
        source.source==='Crossref'?'Get publication details from Crossref using the DOI.':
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
    const scope=library.open?filtersNow():{};
    const defaults={type:scope.type || 'link',group:scope.category || '',stage:'saved'};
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
      if(!remove && !id && !library.open && items.filter(i=>i.favorite).length>=3 && !item.favorite)
        store.notify?.('Saved to your vault. Choose View all to see it.');
      if(!remove && library.open && !filterVault([item],filtersNow()).length){
        shelf.reset();
      }
      paintCard();
    }
  }
  const captureInput=capture.querySelector('input');
  function clearCapture(){captureInput.value='';}
  listen(capture,'submit',e=>{
    e.preventDefault();
    const text=captureInput.value.trim(),url=cleanUrl(text);
    if(url) open(null,{type:youtubeId(url)?'video':previewRequest(url)?.source==='Crossref'?'article':'link',url},clearCapture);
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
      if(data.title && (!field('title').value || field('title').value===linkTitle(url) || field('title').value==='YouTube · '+youtubeId(url) || field('title').value===metadata?.title)) field('title').value=data.title;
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
  listen(field('type'),'change',()=>{abortLookup();previousType=field('type').value; configure();});
  listen(field('url'),'change',()=>{
    const url=cleanUrl(field('url').value);
    if(url)field('url').value=url;
    configure();
  });
  listen(field('url'),'input',event=>{
    abortLookup();
    error('',alert);
    const url=cleanUrl(field('url').value);
    if(youtubeId(url)) field('type').value='video';
    else if(previewRequest(url)?.source==='Crossref')field('type').value='article';
    else if(!editing && field('type').value==='video') field('type').value=previousType;
    // Wait for paste or change before contacting a partly typed hostname.
    configure(event.inputType==='insertFromPaste');
  });
  listen(field('isbn'),'input',()=>{metadata=null;configure();});
  const books=get('books'),bookForm=get('search-books'),bookText=bookForm.querySelector('input');
  const bookStatus=get('books-status'),matches=get('matches');
  let results=[],bookRequest;
  function findBook(query) {
    bookText.value=query ?? (field('isbn').value || field('title').value);
    bookStatus.textContent='Search sends these words to Open Library.';
    matches.replaceChildren();
    books.showModal();
    bookText.focus();
  }
  function stopSearch(){
    bookRequest?.abort();
    bookRequest=undefined;
    bookForm.querySelector('button').disabled=false;
    results=[];
    matches.replaceChildren();
  }
  listen(books,'close',stopSearch);
  listen(bookText,'input',()=>{stopSearch();bookStatus.textContent='Search sends these words to Open Library.';});
  listen(bookForm,'submit',async e=>{
    e.preventDefault();
    if(!bookText.value.trim())return;
    stopSearch();
    const job=bookRequest=new AbortController();
    const timeout=setTimeout(()=>job.abort(),10000);
    bookStatus.textContent='Searching Open Library…';
    bookForm.querySelector('button').disabled=true;
    try {
      const data=await searchBooks(bookText.value,job.signal);
      if(job!==bookRequest || !books.open)return;
      results=data;
      bookStatus.textContent=results.length?'Select a book to fill the title and cover. Your notes and custom link stay in place.':'No matches. Try another title or ISBN.';
      matches.innerHTML=results.map((v,n)=>`<button data-v="pick-book" data-index="${n}">
        ${art({type:'book',title:v.title,preview:v})}<span><strong>${esc(v.title)}</strong><small>${esc(v.summary)}</small></span>
        ${icon('right')}</button>`).join('');
    }catch {if(job===bookRequest)bookStatus.textContent='Could not reach Open Library. Try again or enter the book manually.';}
    finally{
      clearTimeout(timeout);
      if(job===bookRequest)bookForm.querySelector('button').disabled=false;
    }
  });
  function useBook(book){
    if(!book)return;
    abortLookup();
    const current=cleanUrl(field('url').value);
    const url=current && !current.startsWith('https://openlibrary.org/works/') ? current : book.url;
    field('url').value=url;
    field('title').value=book.title;
    field('isbn').value=book.isbn;
    metadata=cleanPreview({...book,url},url);
    books.close();
    configure();
    field('title').focus();
  }
  listen(root,'click',async e=>{
    const b=e.target.closest('[data-v]');
    if(!b || b.disabled || saving) return;
    const i=find(b.dataset.id);
    switch(b.dataset.v) {
      case 'type': case 'category': case 'stage': case 'clear': shelf.filter(b.dataset.v,b.dataset.value);return;
      case 'export': shelf.exportVisible();return;
      case 'book': open(null,{type:'book'});findBook();return;
      case 'search-books': findBook();return;
      case 'pick-book': useBook(results[Number(b.dataset.index)]);return;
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
      case 'star':
        if(!i)return;
        b.disabled=true;
        await save(()=>store.change(i.id,i.kind==='note'?{important:!i.important}:{favorite:!i.favorite}),
          library.open?get('library-error'):undefined);
        b.disabled=false;
        return;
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
    if(library.open) view.library=shelf.snapshot();
    if(books.open) view.bookQuery=bookText.value;
    if(editor.open && !saving) view.editor={id:editing?.id,draft:read(),fromJot:!!afterSave && afterSave!==clearCapture,fromCapture:afterSave===clearCapture};
    return view;
  }
  function restore(view,visible,clearJot){
    if(!view) return;
    captureInput.value=view.quick||'';

    paintCard();
    if(!visible) return;
    if(view.library) browse(view.library);
    if(view.importing)transfer.open();
    if(view.editor && (!view.editor.id || find(view.editor.id))) open(find(view.editor.id),view.editor.draft,view.editor.fromJot?clearJot:view.editor.fromCapture?clearCapture:null);
    if(editor.open && typeof view.bookQuery==='string')findBook(view.bookQuery);
  }
  return {update,snapshot,restore,paintCard,
    dispose(){abortLookup();stopSearch();transfer.dispose();},
    browseNotes(){browse({type:'note'});},
    capture(data,done){open(null,data,done);},
    openById(id){const i=find(id);if(i)open(i);},
    resources:()=>items.filter(i=>i.kind==='vault')};
}
