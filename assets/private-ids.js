import { sealId, unsealId } from './vault-data.js';

export function idsHTML(icon,button) {
  return `<section class="pd-tile" id="id-card">
    <header><h2>${icon('shield')} Private IDs</h2>${button('id-add','plus','Add ID')}</header>
    <div id="id-list"></div>
  </section>
  <dialog id="id-dialog" aria-labelledby="id-heading">
    <form id="id-form" autocomplete="off">
      <header><h2 id="id-heading">Add ID</h2>${button('id-close','x','Close')}</header>
      <div class="pd-fields">
        <label class="pd-span" id="id-name">Label<input id="id-label" autocomplete="off" maxlength="80" placeholder="Library card"></label>
        <label class="pd-span" id="id-value">ID number<input type="password" id="id-number" autocomplete="new-password" maxlength="180" spellcheck="false"></label>
        <label class="pd-span">ID passphrase<input type="password" id="id-pass" autocomplete="new-password" required maxlength="256"></label>
        <label class="pd-span" id="id-confirmation">Confirm passphrase<input type="password" id="id-confirm" autocomplete="new-password" maxlength="256"></label>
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
  const get = name=>root.querySelector('#id-'+name);
  const form=get('form'), dialog=get('dialog'), alert=form.querySelector('.pd-error');
  let ids=[], current, generation=0, timeout, busy=false;
  function scrub() {
    generation++;
    clearTimeout(timeout);
    form.reset();
    for (const el of form.querySelectorAll('input')) el.value='';
    get('plain').textContent='';
    get('visible').hidden=true;
    form.hidden=false;
    get('submit').disabled=busy=false;
    error('',alert);
  }
  function close() {
    scrub();
    if (dialog.open) dialog.close();
    current=undefined;
  }
  function show(item,editing=false) {
    const previous=editing?get('plain').textContent:'';
    scrub();
    current=item;
    const unlock=!!item && !editing;
    get('heading').textContent=unlock?item.title:editing?'Edit ID':'Add ID';
    get('name').hidden=get('value').hidden=get('confirmation').hidden=unlock;
    get('number').required=get('label').required=get('confirm').required=!unlock;
    get('label').value=item?.title || '';
    get('number').value=previous;
    get('pass').minLength=unlock?1:12;
    get('instructions').textContent=unlock?'Enter the separate passphrase you used for this ID.':
      'Only the number is encrypted. Keep it out of the label. Use a separate passphrase of 12 or more characters. A lost passphrase cannot be recovered.';
    get('submit').textContent=unlock?'Unlock':'Save ID';
    form.querySelector('[data-pd=id-remove]').hidden=!unlock;
    if (!dialog.open) dialog.showModal();
    get(unlock?'pass':'label').focus();
  }
  function update(records) {
    ids=records.filter(r=>r.kind==='identifier' && typeof r.title==='string' && r.sealed?.v===1)
      .sort((a,b)=>a.title.localeCompare(b.title));
    if (current && !busy && !ids.some(i=>i.id===current.id && i.sealed.data===current.sealed.data)) close();
    get('list').innerHTML=ids.map(i=>`<button data-pd="id-open" data-id="${esc(i.id)}">
      ${icon('id')}<strong>${esc(i.title)}</strong><span aria-hidden="true">••••</span>${icon('lock')}</button>`).join('')
      || '<button class="id-empty" data-pd="id-add">Save an encrypted ID number</button>';
  }
  function open(id) {
    const item=ids.find(i=>i.id===id);
    if (item) show(item);
  }
  listen(form,'submit',async e=>{
    e.preventDefault();
    if (busy) return;
    if (!globalThis.crypto?.subtle || !store.owner) return error('Use this feature on a secure HTTPS connection.',alert);
    const token=generation;
    const pass=get('pass').value, label=get('label').value.trim();
    const unlock=get('value').hidden;
    if (!unlock && pass!==get('confirm').value) return error('The passphrases do not match.',alert);
    if (!unlock && (!get('number').value.trim() || !label || pass.trim().length<12))
      return error('Enter a label, a number and a passphrase of at least 12 characters.',alert);
    get('submit').disabled=busy=true;
    error('',alert);
    try {
      if (unlock) {
        const number=await unsealId(store.owner,current,pass);
        if (token!==generation || !dialog.open) return;
        get('pass').value='';
        form.hidden=true;
        get('visible').hidden=false;
        get('title').textContent=current.title;
        get('plain').textContent=number;
        get('feedback').textContent='This number hides in 30 seconds.';
        get('visible').querySelector('[data-pd=id-close]').focus();
        timeout=setTimeout(close,30000);
      } else {
        const record=await sealId(store.owner,label,get('number').value,pass);
        if (token!==generation || !dialog.open) return;
        const id=current?.id;
        const ok=await save(()=>id?store.change(id,record):store.create([record]),alert);
        if (ok && token===generation) close();
      }
    } catch {
      if (token===generation) error(unlock?'Could not unlock this ID. Check the passphrase.':'Encryption failed. Nothing was saved.',alert);
    } finally {
      if (token===generation) get('submit').disabled=busy=false;
    }
  });
  listen(root,'click',async e=>{
    const b=e.target.closest('[data-pd]');
    const action=b?.dataset.pd;
    if (!action?.startsWith('id-')) return;
    if (action==='id-close') return close();
    if (busy) return;
    if (action==='id-add') show();
    if (action==='id-open') open(b.dataset.id);
    if (action==='id-copy') {
      try {
        await navigator.clipboard.writeText(get('plain').textContent);
        get('feedback').textContent='Copied. The clipboard keeps a copy after this view closes.';
      } catch { get('feedback').textContent='Select the number to copy it manually.'; }
    }
    if (action==='id-edit') show(current,true);
    if (action==='id-remove' && current && confirm('Delete this encrypted ID permanently?')) {
      const id=current.id;
      busy=true;
      if (await save(()=>store.remove(id),alert)) close();
      busy=false;
    }
  });
  listen(dialog,'cancel',()=>scrub());
  listen(dialog,'close',()=>{if (!dialog.open) scrub();});
  listen(document,'visibilitychange',()=>{ if (document.hidden && dialog.open) close(); });
  listen(window,'blur',()=>{ if (dialog.open && !get('visible').hidden) close(); });
  listen(window,'pagehide',close);
  return {update, open, close, activeId:()=>current?.id, labels:()=>ids.map(({id,title})=>({id,title,kind:'identifier'}))};
}
