import {resourceFrom,youtubeId} from './vault-data.js';

export function transferHTML(button){
  return `<dialog id="pv-import" aria-labelledby="pv-import-title">
    <header><h2 id="pv-import-title">Import bookmarks</h2>${button('cancel','x','Close')}</header>
    <p class="pd-small">Choose your browser’s bookmarks HTML export, up to 4 MB. It stays on this device. Folder names become categories. Only the links you check will be saved.</p>
    <input id="pv-file" type="file" accept="text/html,.htm,.html" aria-label="Bookmark file">
    <p class="pd-small" id="pv-import-status" role="status"></p>
    <div id="pv-choices"></div>
    <p id="pv-import-error" class="pd-error" role="alert" hidden></p>
    <footer><button data-pd="cancel">Cancel</button><button id="pv-commit" class="pd-primary" disabled>Import</button></footer>
  </dialog>
  <dialog id="pv-phone" aria-labelledby="pv-phone-title">
    <header><h2 id="pv-phone-title">Open on phone</h2>${button('cancel','x','Close')}</header>
    <figure id="pv-code"></figure>
    <p class="pd-small">Scan with your phone’s camera. The QR code is made on this device and includes the full link.</p>
  </dialog>`;
}

export function setupTransfer({get,listen,tools,items,store,save,error,esc,completed}){
  const file=get('file'),dialog=get('import'),status=get('import-status'),button=get('commit'),choices=get('choices');
  const message=get('import-error');
  let candidates=[],revision=0,busy=false;
  const selected=()=>[...choices.querySelectorAll('input:checked')].map(el=>candidates[Number(el.value)]);
  function count(){
    const n=selected().length;
    button.disabled=busy || !n || n>100;
    button.textContent=n>100?'Select up to 100':n?'Import '+n:'Import';
  }
  function clear(){
    revision++;
    choices.replaceChildren();
    candidates=[];
    status.textContent='';
    error('',message);
    count();
  }
  function open(){
    if(!tools || busy)return;
    clear();
    file.value='';
    dialog.showModal();
  }
  listen(choices,'change',count);
  listen(file,'change',async()=>{
    clear();
    const input=file.files[0],token=revision;
    if(!input)return;
    if(input.size>4*1024*1024)return error('Use a file up to 4 MB.',message);
    try{
      const html=await input.text();
      if(token!==revision||!dialog.open)return;
      const {result,skipped,duplicates}=tools.bookmarks(html,items().map(i=>i.url));
      candidates=result.slice(0,1000);
      status.textContent=`${result.length} new · ${duplicates} already saved or repeated · ${skipped} unsupported`+
        (result.length>1000?' · Showing the first 1,000.':'');
      choices.innerHTML=candidates.map((item,n)=>`<label><input type="checkbox" value="${n}">
        <span><strong>${esc(item.title)}</strong><small>${esc([item.group,new URL(item.url).hostname].filter(Boolean).join(' · '))}</small></span></label>`).join('');
    }catch{error('This file could not be read. Choose a browser bookmarks export.',message);}
  });
  listen(button,'click',async()=>{
    if(busy)return;
    const existing=new Set(items().map(i=>i.url));
    const list=selected().filter(i=>!existing.has(i.url));
    if(!list.length||list.length>100)return error('Select 1 to 100 new links.',message);
    const now=Date.now();
    const records=list.map((i,n)=>({...resourceFrom({...i,type:youtubeId(i.url)?'video':'link'}),savedAt:now-n}));
    busy=file.disabled=true;
    count();
    for(const el of dialog.querySelectorAll('button,input'))el.disabled=true;
    const ok=await save(()=>store.create(records),message);
    for(const el of dialog.querySelectorAll('button,input'))el.disabled=false;
    busy=false;
    count();
    if(ok){
      dialog.close();completed();
      store.notify?.(list.length===1?'One bookmark saved.':list.length+' bookmarks saved.');
    }
  });
  listen(dialog,'cancel',e=>{if(busy)e.preventDefault();});
  listen(dialog,'close',()=>{clear();file.value='';});
  listen(get('phone'),'close',()=>get('code').replaceChildren());
  function phone(item){
    const data=tools.phoneCode(item.url);
    const img=document.createElement('img');
    img.src=data;img.alt='QR code for '+item.title;
    const caption=document.createElement('figcaption');
    caption.textContent=item.title+' · '+new URL(item.url).hostname;
    get('code').replaceChildren(img,caption);
    get('phone').showModal();
  }
  return {open,phone,dispose:()=>{revision++;candidates=[];}};
}
