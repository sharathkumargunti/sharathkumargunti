import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {thumbnail, bookCover, youtubeId, resourceFrom, resourcesOf, filterVault, sealId, unsealId} from '../assets/vault-data.js';
import {initialClock, readClock, stepClock} from '../assets/focus.js';
import {mountPlanner} from '../assets/planner.js';

test('YouTube thumbnails use a fixed HTTPS host and a validated video ID',()=>{
  const id = 'abcdefgh_01';
  for(const url of [
    'https://www.youtube.com/watch?v='+id+'&list=course',
    'https://m.youtube.com/watch?list=course&v='+id,
    'https://youtu.be/'+id+'?t=3',
    'https://youtube-nocookie.com/embed/'+id,
    'https://www.youtube.com/shorts/'+id,
    'https://youtube.com/live/'+id,
  ]) {
    assert.equal(youtubeId(url),id);
    assert.equal(thumbnail(url),'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg');
  }
  for(const url of ['javascript:alert(1)','https://evil.example/watch?v='+id,'https://youtube.com.example.org/watch?v='+id,
    'https://youtube.com@other.test/watch?v='+id,'https://youtu.be/short','https://youtube.com/watch?v=../../secret'])
    assert.equal(thumbnail(url),'');
});

test('vault accepts notes and books without URLs, validates URLs and filters reading status',()=>{
  assert.throws(()=>resourceFrom({type:'article',title:'A'}));
  assert.throws(()=>resourceFrom({type:'link',url:'data:text/plain,hello'}));
  assert.throws(()=>resourceFrom({type:'document',url:'https://user:pass@example.org/'}));
  const book=resourceFrom({type:'book',title:'New book',group:' Reading ',stage:'active'});
  const note=resourceFrom({type:'note',title:'Remember',details:'New ideas',favorite:true});
  const article=resourceFrom({type:'article',url:'https://example.com/news',stage:'finished'});
  assert.equal(article.title,'example.com');
  const all=resourcesOf([book,note,article,{kind:'vault',type:'article',title:'unsafe',url:'javascript:alert(1)'},{kind:'identifier'}]);
  assert.equal(all.length,3);
  assert.equal(filterVault(all)[0].title,'Remember');
  assert.equal(filterVault(all,{type:'book',stage:'active',category:'Reading'})[0].title,'New book');
  assert.equal(filterVault(all,{stage:'favorite',query:'ideas new'}).length,1);
  assert.equal(filterVault(all,{stage:'finished'}).length,1);
});

test('ID number is sealed before storage and unlocks only with the original owner, label and passphrase',async()=>{
  const secret='Synthetic-00012', pass='test words for owner';
  const sealed=await sealId('user','Library',secret,pass);
  assert.equal(JSON.stringify(sealed).includes(secret),false);
  assert.equal(JSON.stringify(sealed).includes(pass),false);
  assert.equal(await unsealId('user',sealed,pass),secret);
  await assert.rejects(unsealId('user',sealed,'another pass'));
  await assert.rejects(unsealId('other',sealed,pass));
  await assert.rejects(unsealId('user',{...sealed,title:'Another label'},pass));
  await assert.rejects(sealId('user','Library',secret,'short'));
});

test('focus, break and stopwatch use elapsed time across pauses and reloads',()=>{
  let state=initialClock();
  assert.equal(readClock(state).label,'25:00');
  state=stepClock(state,'toggle',5000);
  state=initialClock(JSON.parse(JSON.stringify(state)));
  assert.equal(readClock(state,65000).label,'24:00');
  state=stepClock(state,'toggle',65000);
  assert.equal(readClock(state,600000).label,'24:00');
  state=stepClock(state,'toggle',700000);
  state=stepClock(state,'finish',700000+1440000);
  assert.equal(state.mode,'rest');
  assert.equal(state.since,0);
  assert.equal(readClock(state).label,'05:00');
  state=stepClock(state,'toggle',3000000);
  state=stepClock(state,'finish',3300000);
  assert.equal(state.mode,'focus');
  state=stepClock(state,'watch');
  state=stepClock(state,'toggle',1000);
  assert.equal(readClock(state,3662000).label,'01:01:01');
  assert.equal(readClock(stepClock(state,'reset')).label,'00:00');
});

test('one dashboard handles category creation, lecture preview, reading, IDs and task focus',async t=>{
  const {window}=new JSDOM('<main></main>',{url:'https://example.test/adminwithpassword'});
  window.scrollTo=()=>{};
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  for(const name of ['window','document','Option','AbortController']) {
    const original=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value:window[name],configurable:true});
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name]);
  }
  const $=s=>document.querySelector(s);
  const click=sel=>$(sel).click();
  const fire=(sel,name)=>$(sel).dispatchEvent(new window.Event(name,{bubbles:true}));
  const input=(sel,value)=>{$(sel).value=value;fire(sel,'input');};
  async function until(fn){
    for(let n=0;n<200;n++){if(fn()) return;await new Promise(r=>setTimeout(r,20));}
    assert.fail('Expected dashboard state did not arrive');
  }
  let sync;
  const rows=[];
  const store={
    owner:'owner',
    listen(fn){sync=fn;sync(rows);},
    async create(items){for(const i of items) rows.push({...i,id:'sample-'+rows.length}); sync(rows);},
    async change(id,patch){Object.assign(rows.find(i=>i.id===id),patch);sync(rows);},
  };
  const mounted=mountPlanner($('main'),store);
  t.after(()=>{mounted.dispose();window.close();});
  click('.pd-top [data-v=new]');
  input('#pv-form [name=url]','https://youtu.be/abcdefgh_01');
  assert.equal($('#pv-form [name=type]').value,'video');
  assert.equal($('#pv-preview img').referrerPolicy || $('#pv-preview img').getAttribute('referrerpolicy'),'no-referrer');
  input('#pv-form [name=title]','Math & logic');
  input('#pv-form [name=group]','Courses');
  click('#pv-form [type=submit]');
  await until(()=>!$('#pv-edit').open);
  assert.equal($('#pd-scope option:last-child').value,'Courses');
  assert.equal($('.pv-feature strong').textContent,'Math & logic');
  click('[data-v=browse]');
  click('#pv-collection .pv-mark');
  await until(()=>rows[0].stage==='finished');
  click('#pv-library [data-pd=cancel]');
  click('.pv-feature .pv-edit');
  click('#pv-tools [data-v=timer]');
  assert.equal($('#fc-target').value,rows[0].id);
  assert.equal($('#fc-link').href,rows[0].url);
  assert.equal($('#fc-toggle').textContent,'Pause');
  click('#fc-toggle');
  input('#pd-quick input','Research');
  click('#pd-quick [type=submit]');
  await until(()=>rows.length===2);
  click('#id-card [data-pd=id-add]');
  input('#id-label','Reader card');
  input('#id-number','sample-only-56');
  input('#id-pass','sample identifier password');
  input('#id-confirm','sample identifier password');
  const safeState=JSON.stringify(mounted.snapshot());
  assert.ok(!safeState.includes('sample-only-56') && !safeState.includes('sample identifier password'));
  click('#id-submit');
  await until(()=>!$('#id-dialog').open);
  assert.ok(!JSON.stringify(rows).includes('sample-only-56'));
  assert.equal($('#id-lock').hidden,false);
  click('#id-list [data-pd=id-open]');
  await until(()=>!$('#id-visible').hidden);
  assert.equal($('#id-plain').textContent,'sample-only-56');
  window.dispatchEvent(new window.Event('blur'));
  assert.equal($('#id-plain').textContent,'');
  assert.equal($('#id-number').value,'');
  assert.equal($('#id-dialog').open,false);
  click('[data-pd=browse]');
  input('#pd-query','reader card');
  assert.equal($('#pd-results strong').textContent,'Reader card');
  input('#pd-query','sample-only-56');
  assert.equal($('#pd-results button'),null);
});

test('a planned lecture follows the saved URL on edits and keeps the task if the source is removed', async t=>{
  const {window}=new JSDOM('<main></main>',{url:'https://test.example/adminwithpassword'});
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  for(const name of ['window','document','Option','AbortController']) {
    const original=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value:window[name],configurable:true});
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name]);
  }
  const $=s=>document.querySelector(s);
  let sync;
  const lecture={id:'watch',...resourceFrom({type:'video',title:'Part one',group:'Watchlist',url:'https://youtu.be/abcdefgh_01'})};
  const rows=[lecture];
  const mounted=mountPlanner($('main'),{
    owner:'test',
    listen(fn){sync=fn;sync(rows);},
    async create(items){rows.push({...items[0],id:'plan'});sync(rows);},
  });
  t.after(()=>{mounted.dispose();window.close();});
  $('.pv-feature .pv-edit').click();
  $('#pv-tools [data-v=plan]').click();
  assert.ok(!$('#pv-edit').open && $('#pd-edit').open);
  assert.equal($('#pd-source a').href,lecture.url);
  assert.equal($('#pd-form [name=title]').value,'Watch Part one');
  assert.equal($('#pd-form [name=group]').value,'Watchlist');
  $('#pd-form [type=submit]').click();
  await new Promise(r=>setTimeout(r,0));
  assert.deepEqual(rows[1].source,{kind:'vault',id:'watch'});
  $('.pd-start-focus').click();
  assert.equal($('#fc-link').href,lecture.url);
  assert.ok(!JSON.stringify(rows[1]).includes('youtu.be'));
  lecture.url='https://youtu.be/abcdefgh_02';
  sync(rows);
  $('.pd-task .pd-main').click();
  assert.equal($('#pd-source a').href,lecture.url);
  rows.shift();
  sync(rows);
  assert.match($('#pd-source').textContent,/unavailable/);
  assert.equal($('#fc-link').hidden,true);
  assert.equal($('#pd-source a'),null);
  assert.equal($('#pd-form [name=title]').value,'Watch Part one');
});

test('Open Library receives an ISBN only for valid book cover requests',()=>{
  assert.equal(bookCover('978-0-14-143951-8'),'https://covers.openlibrary.org/b/isbn/9780141439518-M.jpg?default=false');
  assert.equal(bookCover('0 8044 2957 X'),'https://covers.openlibrary.org/b/isbn/080442957X-M.jpg?default=false');
  assert.equal(bookCover('0000000000000'),'');
  assert.equal(bookCover('https://example.com/abcdefghij'),'');
  assert.throws(()=>resourceFrom({type:'book',title:'My book',isbn:'invalid'}));
  assert.equal(resourceFrom({type:'note',title:'Note',isbn:'0000000000'}).isbn,'');
});

function browserFixture(t,rows){
  const {window}=new JSDOM('<main></main>',{url:'https://example.test/adminwithpassword'});
  window.scrollTo=()=>{};
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  for(const name of ['window','document','Option','AbortController']) {
    const original=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value:window[name],configurable:true});
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name]);
  }
  const $=s=>document.querySelector(s);
  const click=s=>$(s).click();
  function set(s,value){
    $(s).value=value;
    $(s).dispatchEvent(new window.Event($(s).tagName==='SELECT'?'change':'input',{bubbles:true}));
  }
  async function until(ok){
    for(let i=0;i<250;i++){if(ok())return;await new Promise(r=>setTimeout(r,20));}
    assert.fail('Expected the dashboard to update');
  }
  let sync;
  const store={owner:'owner',listen(fn){sync=fn;fn(rows);},
    async change(id,patch){Object.assign(rows.find(i=>i.id===id),patch);sync(rows);},
    async create(items){for(const item of items)rows.push({...item,id:'sample-'+rows.length}); sync(rows);}};
  const app=mountPlanner($('main'),store);
  t.after(()=>{app.dispose();window.close();});
  return {$,click,set,until,app};
}

test('one category links the week, quick capture and vault while keeping independent resources private',async t=>{
  const rows=[{...resourceFrom({type:'note',title:'Resource',group:'Archive'}),id:'vault1'}];
  const {$,click,set,until,app}=browserFixture(t,rows);
  assert.equal(document.querySelectorAll('#pd-week [data-pd=pick]').length,7);
  const day=app.snapshot().day;
  click('.desk-week [data-pd=next]');
  assert.notEqual(app.snapshot().day,day);
  click('#pd-today');
  assert.equal(app.snapshot().day,day);
  set('#pd-quick input','Task with no group');
  click('#pd-quick button[type=submit]');
  await until(()=>!$('#pd-quick input').disabled);
  assert.ok($('.pd-task'));
  set('#pd-scope','Archive');
  assert.equal($('.pd-task'),null);
  set('#pd-jot','Call the library\nAsk about the opening hours');
  click('[data-pd=jot-task]');
  assert.equal($('#pd-form [name=group]').value,'Archive');
  assert.equal($('#pd-form [name=details]').value,'Ask about the opening hours');
  click('#pd-form button[type=submit]');
  await until(()=>!$('#pd-edit').open);
  assert.equal($('#pd-jot').value,'');
  assert.equal($('.pd-task strong').textContent,'Call the library');
  set('#pd-jot','A private note');
  click('#pd-jot-save');
  await until(()=>!$('#pd-jot').disabled);
  assert.equal(rows.at(-1).type,'note');
  assert.equal(rows.at(-1).group,'Archive');
  set('#pd-jot','https://youtu.be/abcdefgh_01');
  click('#pd-jot-save');
  assert.equal($('#pv-form [name=type]').value,'video');
  assert.equal($('#pv-form [name=group]').value,'Archive');
  click('#pv-edit [data-pd=cancel]');
  assert.equal(app.snapshot().jot,'https://youtu.be/abcdefgh_01');
});

test('existing IDs keep encryption and can adopt one unlock after confirming an older passphrase',async t=>{
  const pass='primary fictional phrase',old='old fictional phrase';
  const rows=[
    {id:'a',...await sealId('owner','First','SAMPLE-A',pass)},
    {id:'b',...await sealId('owner','Second','SAMPLE-B',old)}
  ];
  const {$,click,set,until,app}=browserFixture(t,rows);
  click('#id-list button[data-id=a]');
  set('#id-pass',pass);
  click('#id-submit');
  await until(()=>!$('#id-visible').hidden);
  click('#id-visible [data-pd=id-close]');
  click('#id-list button[data-id=b]');
  await until(()=>$('#id-dialog').open);
  assert.equal($('#id-submit').textContent,'Unlock & update');
  assert.equal(await unsealId('owner',rows[1],old),'SAMPLE-B');
  set('#id-pass',old);
  click('#id-submit');
  await until(()=>!$('#id-visible').hidden);
  assert.equal($('#id-plain').textContent,'SAMPLE-B');
  assert.equal(await unsealId('owner',rows[1],pass),'SAMPLE-B');
  await assert.rejects(unsealId('owner',rows[1],old));
  assert.ok(!JSON.stringify(app.snapshot()).includes('SAMPLE-B'));
  await app.lockIds();
  assert.equal($('#id-plain').textContent,'');
  click('#id-list button[data-id=b]');
  assert.equal($('#id-submit').textContent,'Unlock');
  assert.equal($('#id-pass').value,'');
});

