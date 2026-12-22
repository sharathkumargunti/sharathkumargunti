// Bundled locally with the admin tools. No hosted icon, QR or bookmark service.
import { parse } from 'parse5';
import qr from 'qrcode-generator';
import {
  siGoogledrive, siGmail, siYoutube, siGithub, siGooglecalendar, siGoogledocs,
  siGoogle, siNotion, siGooglesheets, siGooglescholar, siTelegram, siSpotify, siWhatsapp,
  siX, siInternetarchive, siGooglenews, siFigma, siWikipedia, siDuolingo, siKhanacademy,
  siOpenai, siReddit, siGooglegemini, siStackoverflow, siCoursera, siObsidian, siDropbox,
  siGitlab, siGoogletasks, siMedium, siSubstack, siArxiv, siDiscord, siZotero, siMastodon
} from 'simple-icons';

const icons={
  'drive.google.com':siGoogledrive, 'mail.google.com':siGmail,'gmail.com':siGmail,
  'youtube.com':siYoutube, 'youtu.be':siYoutube, 'm.youtube.com':siYoutube,
  'github.com':siGithub,'google.com':siGoogle,'calendar.google.com':siGooglecalendar,
  'docs.google.com':siGoogledocs,'sheets.google.com':siGooglesheets,'scholar.google.com':siGooglescholar,
  'notion.so':siNotion,'notion.com':siNotion,'telegram.org':siTelegram,'web.telegram.org':siTelegram,
  'open.spotify.com':siSpotify,'spotify.com':siSpotify,'web.whatsapp.com':siWhatsapp,
  'x.com':siX,'archive.org':siInternetarchive,'news.google.com':siGooglenews,
  'figma.com':siFigma,'wikipedia.org':siWikipedia,'duolingo.com':siDuolingo,
  'khanacademy.org':siKhanacademy,'openai.com':siOpenai,'chatgpt.com':siOpenai,
  'reddit.com':siReddit,'gemini.google.com':siGooglegemini,'stackoverflow.com':siStackoverflow,
  'coursera.org':siCoursera,'obsidian.md':siObsidian,'dropbox.com':siDropbox,'gitlab.com':siGitlab,
  'tasks.google.com':siGoogletasks,'medium.com':siMedium,'substack.com':siSubstack,'arxiv.org':siArxiv,
  'discord.com':siDiscord,'zotero.org':siZotero,'mastodon.social':siMastodon,
};
export function brand(url){
  const host=url.hostname.replace(/^www\./,'');
  if(host==='docs.google.com' && url.pathname.startsWith('/spreadsheets/')) return siGooglesheets;
  if(host.endsWith('.wikipedia.org')) return siWikipedia;
  return Object.hasOwn(icons,host) ? icons[host] : null;
}
export function phoneCode(link){
  const url=new URL(link);
  if(!['https:','http:'].includes(url.protocol) || url.username || url.password || url.href.length>1900)
    throw new Error('Choose a shorter web address for the QR code.');
  const code=qr(0,'M');
  code.addData(url.href,'Byte');
  code.make();
  return code.createDataURL(6,24);
}

// Parse the Netscape bookmark file as data. Never mount imported markup or load its icons.
export function bookmarks(source,existing=[]){
  if(!source || source.length>4*1024*1024) throw new Error('Choose an HTML bookmarks export up to 4 MB.');
  const seen=new Set(existing), result=[];
  const stack=[{node:parse(source),folder:''}];
  let heading='',duplicates=0,skipped=0;
  function label(node) {
    const text=[], queue=[node];
    while(queue.length) {
      const part=queue.pop();
      if(part.nodeName==='#text') text.push(part.value);
      for(let i=(part.childNodes?.length||0)-1;i>=0;i--) queue.push(part.childNodes[i]);
    }
    return text.join('').replace(/\s+/g,' ').trim();
  }
  while(stack.length){
    const entry=stack.pop(),node=entry.node;
    let folder=entry.folder;
    if(node.tagName==='h3') heading=label(node).slice(0,40);
    if(node.tagName==='dl'){folder=heading||folder;heading='';}
    if(node.tagName==='a'){
      heading='';
      try {
        const url=new URL(node.attrs.find(a=>a.name==='href')?.value);
        if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>4096){
          skipped++;continue;
        }
        if(seen.has(url.href)){duplicates++;continue;}
        seen.add(url.href);
        result.push({title:(label(node)||url.hostname).slice(0,160),url:url.href,group:folder});
      } catch {skipped++;}
    }
    for(let i=(node.childNodes?.length||0)-1;i>=0;i--)stack.push({node:node.childNodes[i],folder});
  }
  return {result,skipped,duplicates};
}
