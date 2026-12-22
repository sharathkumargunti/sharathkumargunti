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
export function previewRequest(value) {
  const url=publicSite(value);
  if(!url || url.href.length>2048) return null;
  const host=url.hostname.replace(/^www\./,'');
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
export async function fetchPreview(url,signal){
  const req=previewRequest(url);
  if(!req)throw new Error('Preview unavailable');
  const response=await fetch(req.address,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('Preview unavailable');
  const json=await response.json();
  let data;
  if(req.source==='GitHub')data={title:json.full_name,summary:json.description,image:'https://opengraph.githubassets.com/vault/'+req.path};
  else if(req.source==='Wikipedia')data={title:json.title,summary:json.extract,image:json.thumbnail?.source};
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
