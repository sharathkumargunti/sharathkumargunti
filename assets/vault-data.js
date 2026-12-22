import { cleanPreview,linkTitle } from './link-preview.js';
import { safeLink } from './planner-settings.js';

export const types = {
  article:'Article', video:'Video', book:'Book', document:'Document', note:'Note', link:'Link',
};
export const stages = {saved:'Saved', active:'In progress', finished:'Finished'};

export function youtubeId(value) {
  const clean = safeLink(value);
  if (!clean) return '';
  const url = new URL(clean);
  const host = url.hostname.toLowerCase().replace(/^www\./,'');
  const [part, path] = url.pathname.slice(1).split('/');
  let id;
  if (host==='youtu.be') id=part;
  else if (['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)) {
    if (part==='watch') id=url.searchParams.get('v');
    else if (['embed','shorts','live','v'].includes(part)) id=path;
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : '';
}

export function thumbnail(value) {
  const id = youtubeId(value);
  return id ? 'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg' : '';
}

export function bookCover(value) {
  const code=String(value || '').replace(/[\s-]/g,'').toUpperCase();
  return /^(?:\d{9}[\dX]|97[89]\d{10})$/.test(code)
    ? 'https://covers.openlibrary.org/b/isbn/'+code+'-M.jpg?default=false' : '';
}

export function resourceFrom(data) {
  const type = Object.hasOwn(types,data.type) ? data.type : 'link';
  const url = data.url ? safeLink(data.url) : '';
  if ((data.url && !url) || (!url && !['note','book'].includes(type)))
    throw new Error('Enter an http or https link without embedded credentials.');
  if (url.length>4096) throw new Error('Use a shorter link.');
  const isbn = type==='book'?String(data.isbn || '').trim():'';
  if(isbn && !bookCover(isbn)) throw new Error('Use a 10 or 13 digit ISBN.');
  const name = data.title?.trim();
  if (!name && !url) throw new Error('Enter a title.');
  const preview=cleanPreview(data.preview,url);
  const title = name || preview?.title || (youtubeId(url) ? 'YouTube · '+youtubeId(url) : linkTitle(url));
  return {kind:'vault',type,title:title.slice(0,160),url,isbn,preview,
    group:(data.group || '').trim().slice(0,40),details:(data.details || '').trim().slice(0,10000),
    stage:Object.hasOwn(stages,data.stage) ? data.stage : 'saved',favorite:data.favorite===true};
}

export function resourcesOf(records) {
  const result = [];
  for (const row of records) {
    if (row.kind!=='vault' || typeof row.title!=='string') continue;
    try {
      result.push({...resourceFrom(row), id:row.id, savedAt:Number(row.savedAt)||0});
    } catch { /* Never render an invalid stored URL as a clickable link. */ }
  }
  return result;
}

export function filterVault(items,{type='',category='',stage='',query=''}={}) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return items.filter(i=>{
    if (type && i.type!==type || category && i.group!==category) return false;
    if (stage==='favorite' ? !i.favorite : stage && i.stage!==stage) return false;
    const text = [i.title,i.group,i.details,i.url,i.isbn,i.preview?.summary,types[i.type]].join(' ').toLowerCase();
    return terms.every(term=>text.includes(term));
  }).sort((a,b)=>Number(b.favorite)-Number(a.favorite) || b.savedAt-a.savedAt || a.title.localeCompare(b.title));
}

// Only the number is encrypted. Labels and the random derivation parameters are public to the account.
const utf8 = new TextEncoder();
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = text => Uint8Array.from(atob(text),c=>c.charCodeAt(0));
export function idMaterial(passphrase) {
  if (typeof passphrase!=='string') throw new Error('Expected a passphrase.');
  return crypto.subtle.importKey('raw', utf8.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
}
async function idKey(passphrase, salt) {
  const material = typeof passphrase==='string' ? await idMaterial(passphrase) : passphrase;
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const context = (owner,label) => utf8.encode(JSON.stringify(['private-id-v1',owner,label]));

export async function sealId(owner,label,number,passphrase) {
  if (!owner || !label || !number.trim()) throw new Error('Enter a label and ID number.');
  if (typeof passphrase==='string' && passphrase.trim().length<12) throw new Error('Use a passphrase with at least 12 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await idKey(passphrase,salt);
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(owner,label)},key,utf8.encode(number.trim()));
  return {kind:'identifier', title:label, sealed:{v:1,salt:encode(salt),iv:encode(iv),data:encode(encrypted)}};
}
export async function unsealId(owner,item,passphrase) {
  const {v,salt,iv,data} = item.sealed;
  if (v!==1) throw new Error('Unsupported version');
  const key = await idKey(passphrase,decode(salt));
  return new TextDecoder().decode(await crypto.subtle.decrypt(
    {name:'AES-GCM',iv:decode(iv),additionalData:context(owner,item.title)},key,decode(data)));
}
