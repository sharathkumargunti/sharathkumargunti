import test from 'node:test';
import assert from 'node:assert/strict';
import { keyOf, dateOf, addDays, monday, monthStart, stamp, alarmAt, exportCalendar, occurrences } from '../assets/planner-dates.js';

import { preferencesFrom, categoriesOf, safeLink } from '../assets/planner-settings.js';
import { parseCalendar, uniqueEvents } from '../assets/planner-ical.js';
import ICAL from 'ical.js';

import { JSDOM } from 'jsdom';
import { mountPlanner } from '../assets/planner.js';

test('planner uses local days, Monday weeks and month boundaries', () => {
  assert.equal(keyOf(dateOf('2026-01-01')), '2026-01-01');
  assert.equal(monday('2026-01-04'), '2025-12-29');
  assert.equal(monday('2026-01-05'), '2026-01-05');
  assert.equal(monthStart('2028-01-31', 1), '2028-02-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
});
test('repeated entries are separate, including across year and leap day', () => {
  const task = {date:'2027-12-29', title:'Plan'};
  const weekly = occurrences(task, 'weekly');
  assert.equal(weekly.length,4);
  assert.equal(weekly.at(-1).date,'2028-01-19');
  weekly[0].title='New';
  assert.equal(weekly[1].title,'Plan');
  const days=occurrences({date:'2028-02-27'},'daily');
  assert.equal(days[2].date,'2028-02-29');
  assert.equal(days[6].date,'2028-03-04');
  assert.deepEqual(occurrences(task,'once'),[task]);
});
test('reminders honour lead time, snoozes and completion', () => {
  const item={time:'00:15',date:'2026-01-01',lead:30};
  assert.equal(alarmAt(item),stamp('2025-12-31','23:45'));
  assert.equal(alarmAt({...item,snooze:12345}),12345);
  for(const change of [{done:true},{dismissed:true},{time:''},{lead:-1}]) {
    assert.equal(alarmAt({...item,...change}),Infinity);
  }
});
test('calendar exports fold long Unicode lines and escape user text', () => {
  const item={time:'10:00',end:'11:00',date:'2026-01-02',lead:10,id:'sample',
    title:'Start, read; prepare',details:'New\nline '+ '✓'.repeat(40)};
  const output=exportCalendar(item);
  assert.match(output,/SUMMARY:Start\\, read\\; prepare/);
  assert.ok(output.includes('DESCRIPTION:New\\nline'));
  assert.ok(output.includes('TRIGGER:-PT10M'));
  assert.ok(output.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert.ok(!exportCalendar({...item,lead:-1}).includes('VALARM'));
});

test('custom dates are ordered, independent, and bounded', () => {
  const task = { kind:'task', group:'Project', title:'Review', date:'2028-02-28' };
  const items = occurrences(task, 'custom','7, 1, 7, 30');
  assert.deepEqual(items.map(i=>i.date), ['2028-02-28','2028-02-29','2028-03-06','2028-03-29']);
  assert.deepEqual(items[0],task);
  assert.ok(items.every(i=>i.group==='Project' && i.title==='Review'));
  for (const bad of ['', '0','1, -2','3660', '1.2','1, ', '2,'.repeat(31)+'4'])
    assert.throws(()=>occurrences(task, 'custom',bad));
});
test('no default categories or links, only valid browser shortcuts', () => {
  assert.deepEqual(preferencesFrom(null),{name:'',categories:[],links:[]});
  assert.deepEqual(categoriesOf('Home, Work, Home,, '),['Home','Work']);
  assert.equal(safeLink('https://example.org/docs?q=1'),'https://example.org/docs?q=1');
  for (const bad of ['javascript:alert(1)','data:text/html,hi','//example.com','https://a:b@example.org','ftp://example.org'])
    assert.equal(safeLink(bad),'');
  assert.deepEqual(preferencesFrom({links:[null,{label:'Test',url:'data:text/html,hi'}]}).links,[]);
});
test('single-day and all-day calendar events round trip, duplicate imports are ignored', () => {
  const base = {kind:'event',date:'2027-04-11',lead:-1,title:'Meeting, part 1',details:'Line\nbreak '+ '✓'.repeat(40)};
  const timed = {...base,time:'13:45',end:'15:00',id:'a'};
  const day = {...base,time:'',end:'',id:'b'};
  const {events,skipped} = parseCalendar(ICAL,exportCalendar([timed,day]));
  assert.equal(skipped,0);
  assert.equal(events.length,2);
  assert.equal(events[0].time,timed.time);
  assert.equal(events[0].end,timed.end);
  assert.equal(events[0].date,timed.date);
  assert.equal(events[0].details,base.details);
  assert.equal(events[1].time,'');
  assert.equal(events[1].date,day.date);
  assert.deepEqual(uniqueEvents(events,[timed,day]),[]);
  assert.deepEqual(uniqueEvents([...events,...events],[]),events);
});
test('unsupported entries are skipped and IANA time zones without VTIMEZONE resolve', () => {
  const entry = body => 'BEGIN:VEVENT\r\nSUMMARY:Hello\r\n'+body+'\r\nEND:VEVENT\r\n';
  const source = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'
    +entry('DTSTART;VALUE=DATE:20280612\r\nRRULE:FREQ=DAILY')
    +entry('DTSTART;VALUE=DATE:20280612\r\nDTEND;VALUE=DATE:20280614')
    +entry('DTSTART;VALUE=DATE:20280612\r\nSTATUS:CANCELLED')
    +entry('DTSTART;TZID=Unknown/Place:20280612T110000\r\nDURATION:PT10M')
    +entry('DTSTART;TZID=Asia/Kolkata:20280612T110000\r\nDURATION:PT10M')
    +'END:VCALENDAR';
  const {events,skipped} = parseCalendar(ICAL,source);
  assert.equal(skipped,4);
  assert.equal(events.length,1);
  assert.equal(stamp(events[0].date,events[0].time),Date.parse('2028-06-12T05:30Z'));
  assert.throws(()=>parseCalendar(ICAL,'not a calendar'));
});

test('dashboard restores its view only after account data arrives and clears it on disposal', t => {
  const {window} = new JSDOM('<section id="planner"></section>');
  window.scrollTo = () => {};
  window.HTMLDialogElement.prototype.showModal = function () { this.open=true; };
  window.HTMLDialogElement.prototype.close = function () { this.open=false; };
  t.after(()=>window.close());
  for (const key of ['window','document','Option','AbortController']) {
    const original = Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value:window[key],configurable:true});
    t.after(()=>original ? Object.defineProperty(globalThis,key,original) : delete globalThis[key]);
  }
  const root = document.querySelector('#planner');
  const get = id=>root.querySelector('#pd-'+id);
  let sync;
  const store = {listen(next) { sync = next; }};
  let mounted = mountPlanner(root,store);
  t.after(()=>mounted.dispose());
  sync([]);
  assert.equal(get('scope'),null);
  assert.ok(!get('links').querySelector('a'));
  assert.equal(root.querySelectorAll('[data-pd=links-edit]').length,1);
  assert.doesNotMatch(get('title').textContent,/,/);
  const data = [
    {id:'preferences',name:'Test',categories:['Planning'],links:[]},
    {id:'old',title:'Sample',kind:'task',date:'2029-02-10',group:'Old',paper:'Legacy',time:'',end:''},
  ];
  sync(data);
  assert.equal(get('categories'),null);
  assert.equal(root.querySelector('#pd-form [name=group]').hasAttribute('list'),false);
  get('mode').value = 'open';
  root.querySelector('[data-pd="month"]').click();
  root.querySelector('[data-pd="forward-month"]').click();
  const month = get('month').textContent;
  const view = mounted.snapshot();
  mounted.dispose();
  assert.equal(root.childElementCount,0);
  mounted = mountPlanner(root,store,view);
  assert.equal(get('calendar').open,false);
  sync(data);
  assert.equal(get('calendar').open,true);
  assert.equal(get('month').textContent,month);
  assert.equal(get('mode').value,'open');
  assert.equal(get('scope'),null);
  assert.match(get('list').textContent,/Sample/);
});

test('overview combines writing, inbox, notes and plans without repeating items', async () => {
  const {overview}=await import('../assets/dashboard.js');
  const selected = '2028-07-14', now = stamp(selected,'12:00');
  const task = {kind:'task',date:'2028-07-13',time:'',lead:-1,done:false};
  const star = {...task,important:true,title:'Carry forward'};
  const alarm = {...task,important:true,title:'Call',time:'09:00',lead:0};
  const event = {...task,kind:'event',date:selected,time:'13:00'};
  const done = {...task,date:selected,done:true};
  const next = {...task,date:'2028-07-16',kind:'reminder',time:'09:30',lead:0};
  const note = {...task,kind:'note',important:true,title:'Checklist'};
  const draft = {kind:'draft'}, editor = {kind:'editor'}, message = {kind:'message',read:false};
  const result = overview({rows:[alarm,star,done,event,next,note],studio:[draft,editor,message],selected,now});
  assert.deepEqual(result.due,[alarm]);
  assert.deepEqual(result.sections.map(s=>s.key),['focus','day','finished','next']);
  assert.deepEqual(result.sections[0].items,[editor,star,note,message]);
  const flat = [...result.due,...result.sections.flatMap(s=>s.items)];
  assert.equal(flat.length,new Set(flat).size);
  assert.deepEqual(result.sections[3].items,[next]);
});

test('filters honor private categories, and urgent alerts remain visible', async () => {
  const {overview}=await import('../assets/dashboard.js');
  const selected='2029-11-19', now=stamp(selected,'12:00');
  const first={kind:'task',date:'2029-11-18',time:'',group:'A'};
  const second={...first,group:'B'};
  const due={...second,kind:'reminder',time:'11:00',lead:0};
  const args={rows:[first,second,due],studio:[{kind:'message'}],selected,scope:'A',now};
  for(const mode of ['day','past','open']){
    const view=overview({...args,mode});
    assert.deepEqual(view.due,[due]);
    assert.deepEqual(view.sections.flatMap(s=>s.items),[first]);
  }
});

test('search connects inbox, shortcuts and writing titles without duplicating the open draft', async () => {
  const {searchAll,resolveSource}=await import('../assets/dashboard.js');
  const message={kind:'message',id:'1',title:'Sam',details:'Shared book list'};
  const draft={kind:'draft',id:'2',title:'Books to read'};
  const current={kind:'editor',title:'Books to read',original:{coll:'drafts',id:'2'}};
  const note={kind:'note',id:'1',title:'Book list'};
  const links=[{label:'Book club',url:'https://example.org/'}];
  const hits=searchAll('book',[note],[message,draft,current],links);
  assert.deepEqual(hits.map(i=>i.kind),['message','editor','link','note']);
  assert.deepEqual(searchAll('sam list',[note],[message],links),[message]);
  assert.equal(resolveSource({kind:'message',id:'1'},[note,message]),message);
  assert.equal(resolveSource({kind:'message',id:'1'},[note]),undefined);
});

test('a repeating task uses one overview slot while each date remains actionable in Open tasks', async () => {
  const {overview} = await import('../assets/dashboard.js');
  const selected='2028-11-20', now=stamp(selected,'10:00');
  const repeat=occurrences({kind:'task',title:'Practice',date:selected,time:'',series:'sample'},'daily');
  const next={kind:'task',title:'A separate task',date:'2028-11-28',time:''};
  const args={rows:[...repeat,next],studio:[],selected,now};
  const list=mode=>overview({...args,mode}).sections.flatMap(s=>s.items);
  assert.deepEqual(list('day'),[repeat[0],next]);
  assert.equal(list('open').length,8);
  repeat[0].done=true;
  assert.deepEqual(list('day'),[repeat[0],repeat[1],next]);
});

test('completed tasks offer a named Delete action without deleting the linked book or other occurrences',async t=>{
  const {window}=new JSDOM('<main></main>',{url:'https://example.test/adminwithpassword'});
  window.scrollTo=()=>{};
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  t.after(()=>window.close());
  for(const name of ['window','document','Option','AbortController']) {
    const original=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value:window[name],configurable:true});
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name]);
  }
  const today=keyOf(new Date());
  const task={kind:'task',date:today,time:'',end:'',series:'week',lead:-1,done:false,source:{kind:'vault',id:'book'}};
  let data=[{...task,id:'one',title:'Read chapter one'},
    {...task,id:'two',date:addDays(today,1),title:'Read chapter two'},
    {kind:'vault',type:'book',id:'book',title:'My book',group:'Library'}];
  let update,approved=false,request;
  const store={
    listen(cb){update=cb;cb(data);},
    change(id,patch){Object.assign(data.find(i=>i.id===id),patch);update(data);},
    confirmTaskDelete(text){request=text;return approved;},
    remove(id){data=data.filter(i=>i.id!==id);update(data);}
  };
  const $=sel=>document.querySelector(sel);
  const app=mountPlanner($('main'),store);
  t.after(()=>app.dispose());
  const click=async sel=>{$(sel).click();await new Promise(r=>setTimeout(r,1));};
  assert.equal($('.pd-remove-task'),null);
  await click('.pd-check[data-id=one]');
  assert.equal($('#pd-finished').open,true);
  assert.equal($('.pd-remove-task').textContent,'Delete');
  await click('.pd-remove-task');
  assert.match(request,/Read chapter one/);
  assert.equal(data.length,3);
  await click('.pd-check[data-id=one]');
  assert.equal($('.pd-remove-task'),null);
  await click('.pd-check[data-id=one]');
  approved=true;
  await click('.pd-remove-task');
  assert.deepEqual(data.map(i=>i.id),['two','book']);
  assert.equal($('.pd-remove-task'),null);
  assert.match($('#pv-shelf').textContent,/My book/);
  await click('#pv-shelf .pv-pin');
  assert.equal(data[1].favorite,true);
  await click('#pv-card [data-v=browse]');
  await click('#pv-nav [data-v=category]');
  await click('#pv-state [data-value=favorite]');
  const view=app.snapshot().vault.library;
  assert.equal(view.category,'Library');
  assert.equal(view.stage,'favorite');
  assert.equal($('#pv-collection strong').textContent,'My book');
});

