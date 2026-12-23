import { cleanPreview, linkTitle, youtubeId } from './link-preview.js';
import { safeLink } from './planner-settings.js';

export const types = {
  article: 'Article',
  video: 'Video',
  book: 'Book',
  document: 'Document',
  note: 'Note',
  link: 'Link',
};
export const stages = { saved: 'Saved', active: 'In progress', finished: 'Finished' };

export { youtubeId };

export function thumbnail(value) {
  const id = youtubeId(value);
  return id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : '';
}

export function bookCover(value) {
  const code = String(value || '').replace(/[\s-]/g, '').toUpperCase();
  return /^(?:\d{9}[\dX]|97[89]\d{10})$/.test(code)
    ? 'https://covers.openlibrary.org/b/isbn/' + code + '-M.jpg?default=false'
    : '';
}

export function parseTags(raw) {
  const arr = Array.isArray(raw)
    ? raw
    : String(raw || '').split(/[\s,]+/);
  const clean = arr
    .map(t => String(t || '').replace(/^#+/, '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24))
    .filter(Boolean);
  return [...new Set(clean)].slice(0, 8);
}

export function parseHighlights(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    const text = typeof item === 'string' ? item.trim() : String(item?.text || '').trim();
    if (!text) continue;
    out.push({
      text: text.slice(0, 600),
      at: Number.isFinite(Number(item?.at)) ? Number(item.at) : Date.now(),
    });
    if (out.length >= 30) break;
  }
  return out;
}

export function isDueForReview(item, now = Date.now()) {
  const at = Number(item?.reviewAt);
  return Number.isFinite(at) && at > 0 && at <= now;
}

export function nextReviewAt(days, now = Date.now()) {
  const n = Number(days);
  return Number.isFinite(n) && n > 0 && n <= 365 ? now + Math.round(n * 86400000) : 0;
}

/**
 * Recognizes cloud storage, document, video, academic, and image providers from a URL
 * without making any network calls. Provides opt-in embed URLs for the inline reader.
 */
export function detectProvider(value) {
  if (!value) return { key: 'none', label: '', embedUrl: '', fileId: '', canEmbed: false };
  const yt = youtubeId(value);
  if (yt) {
    return {
      key: 'youtube',
      label: 'YouTube',
      fileId: yt,
      embedUrl: 'https://www.youtube-nocookie.com/embed/' + yt + '?rel=0',
      canEmbed: true,
    };
  }
  let url;
  try { url = new URL(value); } catch { return { key: 'web', label: '', embedUrl: '', fileId: '', canEmbed: false }; }
  if (!['https:', 'http:'].includes(url.protocol)) {
    return { key: 'web', label: '', embedUrl: '', fileId: '', canEmbed: false };
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname;

  if (host === 'drive.google.com') {
    const fileMatch = path.match(/^\/file\/d\/([A-Za-z0-9_-]{10,})/) ||
      (path === '/open' && url.searchParams.get('id') && [null, url.searchParams.get('id')]);
    if (fileMatch && /^[A-Za-z0-9_-]{10,}$/.test(fileMatch[1])) {
      return {
        key: 'gdrive',
        label: 'Google Drive',
        fileId: fileMatch[1],
        embedUrl: 'https://drive.google.com/file/d/' + fileMatch[1] + '/preview',
        canEmbed: true,
      };
    }
    const folderMatch = path.match(/^\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]{10,})/);
    if (folderMatch) {
      return { key: 'gdrive', label: 'Drive Folder', fileId: folderMatch[1], embedUrl: '', canEmbed: false };
    }
    return { key: 'gdrive', label: 'Google Drive', fileId: '', embedUrl: '', canEmbed: false };
  }

  if (host === 'docs.google.com') {
    const m = path.match(/^\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]{10,})/);
    if (m) {
      const map = {
        document: { key: 'gdocs', label: 'Google Docs', embed: `https://docs.google.com/document/d/${m[2]}/preview` },
        spreadsheets: { key: 'gsheets', label: 'Google Sheets', embed: `https://docs.google.com/spreadsheets/d/${m[2]}/preview` },
        presentation: { key: 'gslides', label: 'Google Slides', embed: `https://docs.google.com/presentation/d/${m[2]}/preview` },
      };
      const info = map[m[1]];
      return { key: info.key, label: info.label, fileId: m[2], embedUrl: info.embed, canEmbed: true };
    }
  }

  if (/\.pdf$/i.test(path)) {
    return { key: 'pdf', label: 'PDF', fileId: '', embedUrl: url.href, canEmbed: false };
  }

  if (/^res\.cloudinary\.com$/i.test(host) || /\.(png|jpe?g|webp|gif|svg)$/i.test(path)) {
    return {
      key: /^res\.cloudinary\.com$/i.test(host) ? 'cloudinary' : 'image',
      label: /^res\.cloudinary\.com$/i.test(host) ? 'Cloudinary' : 'Image',
      fileId: '',
      embedUrl: url.href,
      canEmbed: true,
    };
  }

  if (host === 'github.com') return { key: 'github', label: 'GitHub', fileId: '', embedUrl: '', canEmbed: false };
  if (host.endsWith('.wikipedia.org')) return { key: 'wikipedia', label: 'Wikipedia', fileId: '', embedUrl: '', canEmbed: false };
  if (host === 'arxiv.org') return { key: 'arxiv', label: 'arXiv', fileId: '', embedUrl: '', canEmbed: false };
  if (host === 'doi.org' || host === 'dx.doi.org') return { key: 'doi', label: 'DOI Paper', fileId: '', embedUrl: '', canEmbed: false };
  if (host === 'dropbox.com' || host.endsWith('.dropbox.com')) return { key: 'dropbox', label: 'Dropbox', fileId: '', embedUrl: '', canEmbed: false };
  if (host === 'onedrive.live.com' || host === '1drv.ms') return { key: 'onedrive', label: 'OneDrive', fileId: '', embedUrl: '', canEmbed: false };
  if (host === 'notion.so' || host === 'notion.site') return { key: 'notion', label: 'Notion', fileId: '', embedUrl: '', canEmbed: false };

  return { key: 'web', label: '', embedUrl: '', fileId: '', canEmbed: false };
}

export function detectCapture(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) return null;

  const tags = [];
  const stripped = raw.replace(/(?:^|\s)#([a-zA-Z][a-zA-Z0-9_-]{0,23})(?=\s|$)/g, (_, t) => {
    tags.push(t.toLowerCase());
    return '';
  }).trim();

  const text = stripped || raw;
  const cleanTags = parseTags(tags);

  const isbnClean = text.replace(/[\s-]/g, '').toUpperCase();
  if (/^(?:\d{9}[\dX]|97[89]\d{10})$/.test(isbnClean)) {
    return { type: 'book', isbn: isbnClean, title: '', url: '', tags: cleanTags };
  }

  const doiId = text.replace(/^doi:\s*/i, '');
  if (/^10\.\d{4,9}\/[^\s?#]+$/i.test(doiId)) {
    return { type: 'article', url: 'https://doi.org/' + doiId, tags: cleanTags };
  }

  const candidateUrl = !/\s/.test(text)
    ? safeLink(/^[\w.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(text) ? 'https://' + text : text)
    : '';
  if (candidateUrl) {
    const prov = detectProvider(candidateUrl);
    let type = 'link';
    if (prov.key === 'youtube') type = 'video';
    else if (['gdrive', 'gdocs', 'gsheets', 'gslides', 'pdf', 'dropbox', 'onedrive'].includes(prov.key)) type = 'document';
    else if (['doi', 'arxiv', 'wikipedia'].includes(prov.key)) type = 'article';
    return { type, url: candidateUrl, tags: cleanTags };
  }

  const firstLine = text.split(/\r?\n/)[0].slice(0, 160);
  const rest = text.slice(firstLine.length).trim();
  return { type: 'note', title: firstLine, details: rest, url: '', tags: cleanTags };
}

export function resourceFrom(data) {
  const type = Object.hasOwn(types, data.type) ? data.type : 'link';
  const url = data.url ? safeLink(data.url) : '';
  if ((data.url && !url) || (!url && !['note', 'book'].includes(type)))
    throw new Error('Enter an http or https link without embedded credentials.');
  if (url.length > 4096) throw new Error('Use a shorter link.');
  const isbn = type === 'book' ? String(data.isbn || '').trim() : '';
  if (isbn && !bookCover(isbn)) throw new Error('Use a 10 or 13 digit ISBN.');
  const name = data.title?.trim();
  if (!name && !url) throw new Error('Enter a title.');
  const preview = cleanPreview(data.preview, url);
  const title = name || preview?.title || (youtubeId(url) ? 'YouTube · ' + youtubeId(url) : linkTitle(url));
  const tags = parseTags(data.tags);
  const highlights = parseHighlights(data.highlights);
  const reviewAt = Number.isFinite(Number(data.reviewAt)) && Number(data.reviewAt) > 0 ? Number(data.reviewAt) : 0;
  return {
    kind: 'vault',
    type,
    title: title.slice(0, 160),
    url,
    isbn,
    preview,
    group: (data.group || '').trim().slice(0, 40),
    details: (data.details || '').trim().slice(0, 10000),
    stage: Object.hasOwn(stages, data.stage) ? data.stage : 'saved',
    favorite: data.favorite === true,
    tags,
    highlights,
    reviewAt,
  };
}

export function resourcesOf(records) {
  const result = [];
  for (const row of records) {
    if (row.kind !== 'vault' || typeof row.title !== 'string') continue;
    try {
      result.push({ ...resourceFrom(row), id: row.id, savedAt: Number(row.savedAt) || 0 });
    } catch { /* Never render an invalid stored URL as a clickable link. */ }
  }
  return result;
}

export function filterVault(items, { type = '', category = '', stage = '', tag = '', query = '', sort = 'default', now = Date.now() } = {}) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtered = items.filter(i => {
    if (type && i.type !== type) return false;
    if (category && i.group !== category) return false;
    if (tag && !(Array.isArray(i.tags) && i.tags.includes(tag))) return false;
    if (stage === 'favorite') {
      if (!i.favorite) return false;
    } else if (stage === 'review') {
      if (!isDueForReview(i, now)) return false;
    } else if (stage && i.stage !== stage) {
      return false;
    }
    if (!terms.length) return true;
    const hlText = Array.isArray(i.highlights) ? i.highlights.map(h => h.text).join(' ') : '';
    const tagText = Array.isArray(i.tags) ? i.tags.map(t => '#' + t + ' ' + t).join(' ') : '';
    const prov = detectProvider(i.url).label;
    const text = [i.title, i.group, i.details, i.url, i.isbn, i.preview?.summary, types[i.type], tagText, hlText, prov].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });

  if (sort === 'newest') {
    return filtered.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0) || a.title.localeCompare(b.title));
  }
  if (sort === 'title') {
    return filtered.sort((a, b) => a.title.localeCompare(b.title));
  }
  if (sort === 'review') {
    return filtered.sort((a, b) => Number(isDueForReview(b, now)) - Number(isDueForReview(a, now)) || (a.reviewAt || Infinity) - (b.reviewAt || Infinity));
  }
  return filtered.sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.savedAt || 0) - (a.savedAt || 0) || a.title.localeCompare(b.title));
}

const utf8 = new TextEncoder();
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
export function idMaterial(passphrase) {
  if (typeof passphrase !== 'string') throw new Error('Expected a passphrase.');
  return crypto.subtle.importKey('raw', utf8.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
}
async function idKey(passphrase, salt) {
  const material = typeof passphrase === 'string' ? await idMaterial(passphrase) : passphrase;
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const context = (owner, label) => utf8.encode(JSON.stringify(['private-id-v1', owner, label]));

export async function sealId(owner, label, number, passphrase) {
  if (!owner || !label || !number.trim()) throw new Error('Enter a label and ID number.');
  if (typeof passphrase === 'string' && passphrase.trim().length < 12) throw new Error('Use a passphrase with at least 12 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await idKey(passphrase, salt);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context(owner, label) }, key, utf8.encode(number.trim()));
  return { kind: 'identifier', title: label, sealed: { v: 1, salt: encode(salt), iv: encode(iv), data: encode(encrypted) } };
}
export async function unsealId(owner, item, passphrase) {
  const { v, salt, iv, data } = item.sealed;
  if (v !== 1) throw new Error('Unsupported version');
  const key = await idKey(passphrase, decode(salt));
  return new TextDecoder().decode(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decode(iv), additionalData: context(owner, item.title) }, key, decode(data)));
}
