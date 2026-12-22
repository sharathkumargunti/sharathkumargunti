import { siteIcon } from './link-preview.js';
export function safeLink(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
    return url.href;
  } catch { return ''; }
}

export const categoriesOf = value => [...new Set(value.split(/[,\n]/).map(s=>s.trim()).filter(Boolean))];

export function preferencesFrom(doc) {
  const text = value => typeof value === 'string' ? value : '';
  return {
    name:text(doc?.name).slice(0,40),
    categories:Array.isArray(doc?.categories) ? doc.categories.map(text).filter(Boolean) : [],
    links:Array.isArray(doc?.links) ? doc.links.map(l=>({label:text(l?.label),url:safeLink(l?.url)}))
      .filter(l=>l.label && l.url).slice(0,8) : [],
  };
}

export function settingsHTML(button) {
  return `<dialog id="pd-settings" aria-labelledby="pd-settings-title">
    <form autocomplete="off">
      <header><h2 id="pd-settings-title">Edit shortcuts</h2>${button('cancel','x','Close')}</header>
      <p class="pd-small">Paste a link to add a shortcut. Use the arrows to change the order, or edit its label.</p>
      <div id="pd-links-editor"></div>
      <button type="button" data-pd="add-link">Add shortcut</button>
      <p class="pd-error" role="alert" hidden></p>
      <footer><button type="button" data-pd="cancel">Cancel</button><button type="submit" class="pd-primary">Save changes</button></footer>
    </form>
  </dialog>`;
}

export function setupSettings({get, listen, button, save, store, error,esc}) {
  const settings = get('settings');
  const form = settings.querySelector('form');
  const links = get('links-editor');
  const message = form.querySelector('.pd-error');
  const add = form.querySelector('[data-pd="add-link"]');
  let saving = false,previous;
  function syncOrder(){
    const rows=[...links.children];
    rows.forEach((row,n)=>{
      row.querySelector('[data-pd=link-up]').disabled=!n;
      row.querySelector('[data-pd=link-down]').disabled=n===rows.length-1;
    });
    add.disabled=rows.length>=8;
  }
  function addLink(link = {}) {
    if (links.childElementCount >= 8) return;
    const row = document.createElement('div');
    row.className = 'pd-link-row';
    row.innerHTML = `<span class="link-logo"></span><div class="link-fields">
      <input aria-label="Website address" placeholder="https://…" maxlength="2048" inputmode="url">
      <input aria-label="Shortcut name" maxlength="32" placeholder="Name"></div>
      <div class="link-order">${button('link-up','left','Move earlier') + button('link-down','right','Move later')}</div>
      ${button('remove-link','x','Remove shortcut')}`;
    const [address,label]=row.querySelectorAll('input');
    address.value=link.url || '';
    label.value=link.label || '';

    const preview=()=>{
      const url=normalize(address.value);
      row.querySelector('.link-logo').innerHTML=siteIcon(url,esc,store.linkTools);
      label.placeholder=suggest(url)||'Name';
    };
    address.addEventListener('change',preview);
    address.addEventListener('input',e=>{if(e.inputType==='insertFromPaste')preview();});
    preview();
    links.append(row);
    syncOrder();
    return address;
  }
  function suggest(value){
    if(!value) return '';
    const url=new URL(value);
    const domain=url.hostname.replace(/^www\./,'').split('.')[0] || url.hostname;
    return (store.linkTools?.brand?.(url)?.title || domain[0].toUpperCase()+domain.slice(1)).slice(0,32);
  }
  function normalize(value){
    const text=value.trim();
    return safeLink(/^[\w.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(text)?'https://'+text:text);
  }
  function open(value) {
    previous={name:value.name || '',categories:Array.isArray(value.categories)?value.categories:[]};
    links.replaceChildren();
    add.disabled = false;
    for (const link of value.links) addLink(link);
    error('', message);
    settings.showModal();
  }
  function snapshot() {
    return {
      ...previous,
      links:[...links.children].map(row=>({label:row.querySelectorAll('input')[1].value,url:row.querySelector('input').value})),
    };
  }
  listen(add,'click',()=>addLink()?.focus());
  listen(links,'click',e=>{
    const control=e.target.closest('[data-pd]');
    if(!control)return;
    const row=control.closest('.pd-link-row');
    if(control.dataset.pd==='link-up' && row.previousElementSibling) links.insertBefore(row,row.previousElementSibling);
    if(control.dataset.pd==='link-down' && row.nextElementSibling) links.insertBefore(row.nextElementSibling,row);
    if(control.dataset.pd==='remove-link') { row.remove(); add.focus(); }
    syncOrder();
    if(row.isConnected) row.querySelector('input').focus();
  });
  listen(settings, 'cancel', e=>{ if (saving) e.preventDefault(); });
  listen(form,'submit',async e=>{
    e.preventDefault();
    if (saving) return;
    const data = snapshot();
    const linksToSave = [];
    for (const link of data.links) {
      if (!link.label.trim() && !link.url.trim()) continue;
      const url = normalize(link.url);
      const label = link.label.trim() || suggest(url);
      if (!label || !url) return error('Enter a valid http or https address without credentials for each shortcut.',message);
      linksToSave.push({label,url});
    }
    saving = true;
    const controls = [...form.elements].filter(el=>!el.disabled);
    controls.forEach(el=>{el.disabled=true;});
    const ok = await save(()=>store.preferences({...previous,links:linksToSave}),message);
    controls.forEach(el=>{el.disabled=false;});
    saving = false;
    if (ok) settings.close();
  });
  return {open,snapshot};
}
