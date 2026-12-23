import { idMaterial, sealId, unsealId } from './vault-data.js';

// A non-extractable Web Crypto key can be structured-cloned by IndexedDB.
// Never serialize credentials into the view state, web storage or Firestore.
function deviceKey(owner, operation, key) {
  return new Promise((resolve,reject)=>{
    const request=window.indexedDB.open('studio-id-devices',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('keys');
    request.onerror=request.onblocked=()=>reject(new Error('Device storage unavailable.'));
    request.onsuccess=()=>{
      const db=request.result;
      try {
        const tx=db.transaction('keys',operation==='get'?'readonly':'readwrite');
        const keys=tx.objectStore('keys');
        const result=operation==='get'?keys.get(owner):operation==='put'?keys.put(key,owner):keys.delete(owner);
        tx.oncomplete=()=>resolve(result.result);
        tx.onabort=()=>reject(tx.error);
      } catch(err){ reject(err); }
      finally {db.close();}
    };
  });
}

export function idsHTML(icon,button) {
  return `<section class="pd-tile" id="id-card">
    <header><h2>${icon('shield')}Private IDs</h2>
      <div class="desk-tools"><button type="button" id="id-lock" data-pd="id-lock" hidden>${icon('lock')} Lock</button>
      <button class="desk-action" data-pd="id-add">${icon('plus')}Add ID</button></div></header>
    <div id="id-list"></div>
    <p id="id-status" role="status" class="pd-small" hidden></p>
  </section>
  <dialog id="id-dialog" aria-labelledby="id-heading">
    <form id="id-form" autocomplete="off">
      <header><h2 id="id-heading">Add ID</h2>${button('id-close','x','Close')}</header>
      <div class="pd-fields">
        <label class="pd-span" id="id-name">Label<input id="id-label" autocomplete="off" maxlength="80" placeholder="Library card"></label>
        <label class="pd-span" id="id-value">ID number<input type="password" id="id-number" autocomplete="new-password" maxlength="180" spellcheck="false"></label>
        <label class="pd-span" id="id-password"><span id="id-prompt"></span><input type="password" id="id-pass" autocomplete="current-password" maxlength="256"></label>
        <label class="pd-span" id="id-confirmation">Confirm passphrase<input type="password" id="id-confirm" autocomplete="new-password" maxlength="256"></label>
        <label class="pd-span" id="id-trust"><input type="checkbox" id="id-remember">Remember on this device</label>
      </div>
      <p class="pd-small" id="id-instructions"></p>
      <p class="pd-error" role="alert" hidden></p>
      <footer><button type="button" class="pd-danger" data-pd="id-remove">Delete ID</button>
        <button type="button" data-pd="id-close">Cancel</button><button id="id-submit" class="pd-primary">Save</button></footer>
    </form>
    <div id="id-visible" hidden>
      <header><h2 id="id-title"></h2>${button('id-close','x','Hide number')}</header>
      <output id="id-plain"></output>
      <p id="id-feedback" class="pd-small" role="status"></p>
      <footer><button data-pd="id-edit">Edit</button><button data-pd="id-copy">Copy</button><button data-pd="id-close" class="pd-primary">Hide</button></footer>
    </div>
  </dialog>`;
}

export function setupIds({root, listen, store, save, error, esc, icon}) {
  const get=name=>root.querySelector('#id-'+name);
  const form=get('form'),dialog=get('dialog'),alert=form.querySelector('.pd-error');
  const owner=store.owner;
  let ids=[],current,timeout,busy=false,mode,sequence=0;
  let material,remembered=false,loaded=false,deviceOp=Promise.resolve(),channel;
  const notice=text=>{
    get('status').textContent=text;
    get('status').hidden=!text;
  };
  let storage=false;
  try {
    storage=!!(owner && window.indexedDB && !store.demo);
    if(storage && window.BroadcastChannel) channel=new window.BroadcastChannel('studio-lock-'+owner);
  } catch { /* Session unlock still works without device storage. */ }
  function scrub() {
    ++sequence;
    clearTimeout(timeout);
    form.reset();
    for (const el of form.querySelectorAll('input:not([type=checkbox])')) el.value='';
    get('plain').textContent='';
    get('visible').hidden=true;
    form.hidden=false;
    get('submit').disabled=busy=false;
    error('',alert);
  }
  function close() {
    scrub();
    if(dialog.open) dialog.close();
    current=undefined;
  }
  function activate(key,permanent=false) {
    material=key;
    remembered=permanent;
    get('lock').hidden=!key;
    get('lock').title=remembered?'Lock and forget this device':'Lock private IDs';
    notice('');
  }
  function forgetMemory(){
    close();
    activate(null);
    dialog.setAttribute('aria-labelledby','id-heading');
  }
  function lock() {
    forgetMemory();
    if(channel) channel.postMessage('lock');
    if(!storage) return;
    deviceOp=deviceOp.then(()=>deviceKey(owner,'delete')).catch(()=>{
      const msg='Could not clear the device key. Clear site data on this device.';
      if(root.isConnected && get('status')) notice(msg);
      store.notify?.(msg);
    });
    return deviceOp;
  }
  if(channel) listen(channel,'message',event=>{if(event.data==='lock')forgetMemory();});
  function remember(key) {
    if(!storage) return;
    deviceOp=deviceOp.then(()=>deviceKey(owner,'put',key)).catch(()=>{
      if(material===key) {
        activate(key,false);
        notice('Unlocked for this page. The browser could not remember the key.');
      }
    });
  }
  function reveal(number) {
    scrub();
    mode='visible';
    form.hidden=true;
    get('visible').hidden=false;
    dialog.setAttribute('aria-labelledby','id-title');
    get('title').textContent=current.title;
    get('plain').textContent=number;
    get('feedback').textContent='Hidden in 30 seconds. '+(remembered?'Lock to forget this device.':'You can reopen without typing until you lock or reload.');
    if(!dialog.open) dialog.showModal();
    get('visible').querySelector('[data-pd=id-close]').focus();
    timeout=setTimeout(close,30000);
  }
  function show(item,action) {
    const previous=action==='edit'?get('plain').textContent:'';
    scrub();
    current=item; mode=action;
    const unlock=mode==='unlock', migrate=mode==='migrate', entry=mode==='edit'||mode==='add';
    const setup=!ids.length && !material, ask=!material || migrate;
    dialog.setAttribute('aria-labelledby','id-heading');
    get('heading').textContent=entry?(item?'Edit ID':'Add ID'):item.title;
    get('name').hidden=get('value').hidden=!entry;
    get('number').required=get('label').required=entry;
    get('label').value=item?.title || '';
    get('number').value=previous;
    get('password').hidden=!ask;
    get('pass').required=ask;
    get('prompt').textContent=setup?'Set one passphrase for your IDs':migrate?'Original passphrase for this ID':'Unlock private IDs';
    get('confirmation').hidden=!setup;
    get('confirm').required=setup;
    get('trust').hidden=!ask || migrate || !storage;
    get('pass').minLength=setup?12:1;
    get('pass').autocomplete=setup?'new-password':'current-password';
    let help=entry?'Only the number is encrypted. Keep sensitive details out of the label. ':'';
    if(setup) help+='Use at least 12 characters. There is no passphrase recovery. ';
    if(migrate) help='This ID uses a different passphrase. Unlock it once to move it to your current ID passphrase.';
    else if(ask){
      if(entry && !setup) help+='Use the passphrase for “'+ids[0].title+'”. ';
      help+=storage?'Remember only on a private device. Lock or sign out to forget it.':'One unlock lasts until you lock, reload or sign out.';
    } else help+='Your current ID passphrase will be used.';
    get('instructions').textContent=help;
    get('submit').textContent=unlock?'Unlock':migrate?'Unlock & update':'Save ID';
    form.querySelector('[data-pd=id-remove]').hidden=!item;
    if(!dialog.open) dialog.showModal();
    get(entry?'label':'pass').focus();
  }
  function update(records) {
    ids=records.filter(r=>r.kind==='identifier' && typeof r.title==='string' && r.sealed?.v===1)
      .sort((a,b)=>a.title.localeCompare(b.title));
    if(current && !busy && !ids.some(i=>i.id===current.id && i.sealed.data===current.sealed.data)) close();
    get('list').innerHTML=ids.map(i=>`<button data-pd="id-open" data-id="${esc(i.id)}">
      ${icon('id')}<strong>${esc(i.title)}</strong><span aria-hidden="true">••••</span>${icon('right')}</button>`).join('')
      || '<p class="pd-small">Keep your ID numbers encrypted and ready to copy.</p>';
    if(loaded && !busy && material && !ids.length) lock();
    if(!loaded && storage && ids.length){
      const token=sequence;
      deviceOp=deviceKey(owner,'get').then(key=>{
        if(key?.type==='secret' && key.algorithm?.name==='PBKDF2' && !key.extractable && sequence===token && !material) activate(key,true);
      }).catch(()=>{storage=false;});
    }
    loaded=true;
  }
  async function open(id) {
    const item=ids.find(i=>i.id===id);
    if(!item || busy) return;
    const token=sequence;
    if(storage) await deviceOp;
    if(sequence!==token || !ids.some(i=>i.id===item.id && i.sealed.data===item.sealed.data)) return;
    if(!material) return show(item,'unlock');
    busy=true;
    current=item;
    try {
      const number=await unsealId(owner,item,material);
      if(token===sequence && document.visibilityState!=='hidden') reveal(number);
    } catch {
      if(token===sequence) show(item,'migrate');
    } finally {if(token===sequence) busy=false;}
  }
  listen(form,'submit',async e=>{
    e.preventDefault();
    if (busy) return;
    if (!globalThis.crypto?.subtle || !owner) return error('Use this feature on a secure HTTPS connection.',alert);
    const token=sequence, label=get('label').value.trim(),pass=get('pass').value;
    const setup=!get('confirmation').hidden, persist=storage && get('remember').checked;
    const entry=mode==='edit'||mode==='add', migrate=mode==='migrate';
    if(setup && pass!==get('confirm').value) return error('The passphrases do not match.',alert);
    if(setup && pass.trim().length<12) return error('Choose at least 12 characters.',alert);
    if(entry && (!get('number').value.trim() || !label)) return error('Enter a label and an ID number.',alert);
    get('submit').disabled=busy=true;
    error('',alert);
    try {
      const key=material || await idMaterial(pass);
      if(token!==sequence) return;
      if(entry && !material && ids.length) await unsealId(owner,ids[0],key);
      if(token!==sequence) return;
      const number=entry?get('number').value:await unsealId(owner,current,migrate?pass:key);
      if(token!==sequence || !dialog.open) return;
      if(entry || migrate){
        const id=current?.id;
        const record=await sealId(owner,label,number,key);
        if(token!==sequence) return;
        const ok=await save(()=>id?store.change(id,record):store.create([record]),alert);
        if(!ok || token!==sequence) return;
      }
      if(!material){
        activate(key,persist);
        if(persist) remember(key);
      }
      if(entry) close();
      else reveal(number);
    } catch {
      if(token===sequence) error(!setup?'Could not unlock. Check the passphrase.':'Could not encrypt this ID. Nothing was saved.',alert);
    } finally {
      if(token===sequence) get('submit').disabled=busy=false;
    }
  });
  listen(root,'click',async e=>{
    const b=e.target.closest('[data-pd]');
    const action=b?.dataset.pd;
    if (!action?.startsWith('id-')) return;
    if (action==='id-close') return close();
    if (action==='id-lock') return lock();
    if (busy) return;
    if (action==='id-add') {
      const token=sequence;
      if(storage) await deviceOp;
      if(token===sequence) show(undefined,'add');
    }
    if (action==='id-open') open(b.dataset.id);
    if (action==='id-copy') {
      try {
        await navigator.clipboard.writeText(get('plain').textContent);
        get('feedback').textContent='Copied. The clipboard keeps a copy after this view closes.';
      } catch { get('feedback').textContent='Select the number to copy it manually.'; }
    }
    if (action==='id-edit') show(current,'edit');
    if (action==='id-remove' && current && confirm('Delete this encrypted ID permanently?')) {
      const id=current.id;
      busy=true;
      if(await save(()=>store.remove(id),alert)){
        close();
        if(!ids.length) lock();
      }
      busy=false;
    }
  });
  listen(dialog,'cancel',scrub);
  listen(dialog,'close',()=>{if(!dialog.open) scrub();});
  listen(document,'visibilitychange',()=>{if(document.hidden && (dialog.open || busy)) close();});
  listen(window,'blur',()=>{if(mode==='visible'||(!dialog.open && busy)) close();});
  listen(window,'pagehide',forgetMemory);
  return {update,open,close,lock,dispose(){lock();channel?.close();},activeId:()=>current?.id,labels:()=>ids.map(({id,title})=>({id,title,kind:'identifier'}))};
}