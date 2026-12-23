// Never pass credentials, a query string, a local address or a non-HTTPS origin to preview services.
export function publicSite(value) {
  try {
    const u=new URL(value);
    if(u.username || u.password || u.port || u.protocol!=='https:' ||
      !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname) ||
      /(?:^|\.)(?:localhost|internal|invalid|local|lan|home|arpa|corp|example|onion|test)$/i.test(u.hostname)) return null;
    return u;
  } catch { return null; }
}

export function siteIcon(value,esc,tools) {
  const url=publicSite(value);
  const match=url && tools?.brand?.(url);
  const initial=url?.hostname.replace(/^www\./,'')[0]?.toUpperCase()||'↗';
  if(match) return `<span class="site-icon brand" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#${match.hex}"><path d="${match.path}"/></svg></span>`;
  const src=url?`<img loading="lazy" referrerpolicy="no-referrer" src="${esc(url.origin)}/favicon.ico" alt="">`:'';
  return `<span class="site-icon" aria-hidden="true"><span>${esc(initial)}</span>${src}</span>`;
}
export function youtubeId(value) {
  let url;
  try { url=new URL(value); } catch { return ''; }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) return '';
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

// A standalone DOI can be captured like a normal article link.
export function doiLink(value) {
  const id=value.trim().replace(/^doi:\s*/i,'');
  return /^10\.\d{4,9}\/[^\s?#]+$/i.test(id) ? 'https://doi.org/'+id : '';
}
export function previewRequest(value) {
  const url=publicSite(value);
  if(!url || url.href.length>2048) return null;
  const host=url.hostname.replace(/^www\./,'');
  const video=youtubeId(value);
  if(video) {
    const canonical='https://www.youtube.com/watch?v='+video;
    return {source:'YouTube',address:'https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(canonical)};
  }
  if(host==='doi.org' || host==='dx.doi.org') {
    let id;
    try { id=decodeURIComponent(url.pathname.slice(1)); } catch { return null; }
    if(!doiLink(id)) return null;
    return {source:'Crossref',address:'https://api.crossref.org/works/'+encodeURIComponent(id)};
  }
  const repo=host==='github.com' && url.pathname.match(/^\/([A-Za-z0-9-]+)\/([\w.-]+)\/?$/);
  if(repo && !['.','..'].includes(repo[2])) {
    const path=repo[1]+'/'+repo[2];
    return {source:'GitHub',address:'https://api.github.com/repos/'+path,path};
  }
  if(/^[a-z-]+\.wikipedia\.org$/.test(host) && /^\/wiki\/[^/]+$/.test(url.pathname)){
    return {source:'Wikipedia',address:url.origin+'/api/rest_v1/page/summary/'+url.pathname.slice(6)};
  }
  if(/(^|\.)(google\.com|googleusercontent\.com|dropbox\.com|live\.com|sharepoint\.com|notion\.so|icloud\.com|youtube\.com|youtu\.be)$/.test(host) ||
     /\/(?:share|token|auth|oauth|login|invite|private|reset|account|download|s|d)(?:\/|$)/i.test(url.pathname))return null;
  const page=url.origin+url.pathname;
  return {source:'Microlink',page,address:'https://api.microlink.io/?url='+encodeURIComponent(page)};
}
const plain=(v,size)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,size):'';
export function cleanPreview(data,link){
  if(!data || !link || data.url!==link || !publicSite(link)) return null;
  const image=plain(data.image,2048);
  return {url:link,title:plain(data.title,160),summary:plain(data.summary,260),image:publicSite(image)?.href||''};
}
async function getJson(address,signal){
  const response=await fetch(address,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('Preview unavailable');
  return response.json();
}

// Only the text entered into the dedicated book search is sent to Open Library.
export async function searchBooks(text,signal) {
  const query=text.trim().slice(0,160);
  if(!query)return [];
  const code=query.replace(/[ -]/g,'').toUpperCase();
  const isbn=/^(?:\d{9}[\dX]|97[89]\d{10})$/.test(code);
  const params=new URLSearchParams({[isbn?'isbn':'q']:isbn?code:query,fields:'key,title,author_name,first_publish_year,cover_i',limit:'5'});
  const json=await getJson('https://openlibrary.org/search.json?'+params,signal);
  if(!Array.isArray(json.docs))throw new Error('Search unavailable');
  return json.docs.slice(0,5).flatMap(book=>{
    if(!/^\/works\/OL\d+W$/.test(book?.key) || !plain(book.title,160))return [];
    const author=Array.isArray(book.author_name)?book.author_name.slice(0,2).map(name=>plain(name,80)).filter(Boolean).join(', '):'';
    const year=Number.isInteger(book.first_publish_year)?book.first_publish_year:'';
    const image=Number.isSafeInteger(book.cover_i) && book.cover_i>0 ? 'https://covers.openlibrary.org/b/id/'+book.cover_i+'-M.jpg?default=false':'';
    const url='https://openlibrary.org'+book.key;
    return [{...cleanPreview({title:book.title,url,image,summary:[author,year].filter(Boolean).join(' · ')},url),isbn:isbn?code:''}];
  });
}

export async function fetchPreview(url,signal){
  const req=previewRequest(url);
  if(!req)throw new Error('Preview unavailable');
  const json=await getJson(req.address,signal);
  let data;
  if(req.source==='GitHub')data={title:json.full_name,summary:json.description,image:'https://opengraph.githubassets.com/vault/'+req.path};
  else if(req.source==='Wikipedia')data={title:json.title,summary:json.extract,image:json.thumbnail?.source};
  else if(req.source==='YouTube')data={title:json.title,summary:json.author_name};
  else if(req.source==='Crossref') {
    const paper=json.message;
    const author=paper?.author?.[0];
    const by=author?.name || [author?.given,author?.family].filter(Boolean).join(' ');
    const year=paper?.issued?.['date-parts']?.[0]?.[0];
    data={title:paper?.title?.[0],summary:[by,paper?.['container-title']?.[0],year].filter(Boolean).join(' · ')};
  }
  else if(json.status==='success' && json.data)data={title:json.data.title,summary:json.data.description,image:json.data.image?.url};
  const result=cleanPreview({...data,url},url);
  if(!result || !(result.title||result.summary||result.image)) throw new Error('No preview available');
  return result;
}

export function linkTitle(value){
  const url=new URL(value),site=url.hostname.replace(/^www\./,'');
  const tail=url.pathname.split('/').filter(Boolean).pop()||'';
  let name;
  try {name=decodeURIComponent(tail).replace(/\.(html?|aspx?|pdf)$/i,'').replace(/[-_]+/g,' ').trim();}catch{}
  return name && name.length>2 && name.length<90 && !/^[0-9a-f]{12,}$/i.test(name) && !/^\S{22,}$/.test(name)
    ?name[0].toUpperCase()+name.slice(1):site;
}
