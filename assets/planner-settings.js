// No service is contacted until the owner follows a saved link.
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
      <header><h2 id="pd-settings-title">Customize dashboard</h2>${button('cancel','x','Close')}</header>
      <div class="pd-fields">
        <label class="pd-span">Name in greeting<input name="nickname" maxlength="40" placeholder="Optional"></label>
        <label class="pd-span">Favorite categories<input name="categories" maxlength="800" placeholder="Separate with commas"></label>
      </div>
      <p class="pd-small">These stay in your filter alongside categories used on your items.</p>
      <div class="pd-link-heading"><h3>Shortcuts</h3><button type="button" data-pd="add-link">Add link</button></div>
      <p class="pd-small">Pin your apps, documents or websites. Avoid links with access tokens.</p>
      <div id="pd-links-editor"></div>
      <p class="pd-error" role="alert" hidden></p>
      <footer><button type="button" data-pd="cancel">Cancel</button><button type="submit" class="pd-primary">Save changes</button></footer>
    </form>
  </dialog>`;
}

export function setupSettings({get, listen, button, save, store, error}) {
  const settings = get('settings');
  const form = settings.querySelector('form');
  const links = get('links-editor');
  const message = form.querySelector('.pd-error');
  const add = form.querySelector('[data-pd="add-link"]');
  let saving = false;
  function addLink(link = {}) {
    if (links.childElementCount >= 8) return;
    const row = document.createElement('div');
    row.className = 'pd-link-row';
    row.innerHTML = `<input aria-label="Shortcut name" placeholder="Name" maxlength="32">
      <input type="url" aria-label="Website address" placeholder="https://…" maxlength="2048">
      ${button('remove-link','x','Remove shortcut')}`;
    row.children[0].value = link.label || '';
    row.children[1].value = link.url || '';
    links.append(row);
    add.disabled = links.childElementCount >= 8;
    return row;
  }
  function open(value) {
    form.elements.nickname.value = value.name;
    form.elements.categories.value = Array.isArray(value.categories) ? value.categories.join(', ') : value.categories;
    links.replaceChildren();
    add.disabled = false;
    for (const link of value.links) addLink(link);
    error('', message);
    settings.showModal();
  }
  function snapshot() {
    return {
      name:form.elements.nickname.value,
      categories:form.elements.categories.value,
      links:[...links.children].map(row=>({label:row.children[0].value,url:row.children[1].value})),
    };
  }
  listen(add,'click',()=>addLink()?.firstElementChild.focus());
  listen(links,'click',e=>{
    const remove = e.target.closest('[data-pd="remove-link"]');
    if (!remove) return;
    remove.parentElement.remove();
    add.disabled = false;
    add.focus();
  });
  listen(settings, 'cancel', e=>{ if (saving) e.preventDefault(); });
  listen(form,'submit',async e=>{
    e.preventDefault();
    if (saving) return;
    const data = snapshot();
    const categories = categoriesOf(data.categories);
    if (categories.some(cat=>cat.length>40)) return error('Keep category names to 40 characters or fewer.',message);
    const linksToSave = [];
    for (const link of data.links) {
      const label = link.label.trim();
      if (!label && !link.url) continue;
      const url = safeLink(link.url);
      if (!label || !url) return error('Each shortcut needs a name and a valid http or https address without credentials.',message);
      linksToSave.push({label,url});
    }
    saving = true;
    const controls = [...form.elements].filter(el=>!el.disabled);
    controls.forEach(el=>{el.disabled=true;});
    const ok = await save(()=>store.preferences({name:data.name.trim(),categories,links:linksToSave}),message);
    controls.forEach(el=>{el.disabled=false;});
    saving = false;
    if (ok) settings.close();
  });
  return {open,snapshot};
}
