import test from 'node:test';
import assert from 'node:assert/strict';
import { keyOf, dateOf, addDays, monday, monthStart, stamp, alarmAt, exportCalendar, occurrences } from '../assets/planner-dates.js';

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
    title:'Study, read; prepare',details:'New\nline '+ '✓'.repeat(40)};
  const output=exportCalendar(item);
  assert.match(output,/SUMMARY:Study\\, read\\; prepare/);
  assert.ok(output.includes('DESCRIPTION:New\\nline'));
  assert.ok(output.includes('TRIGGER:-PT10M'));
  assert.ok(output.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert.ok(!exportCalendar({...item,lead:-1}).includes('VALARM'));
});

test('only a study task can add the three spaced reviews', () => {
  const task = { kind:'task', group:'Study', title:'Federalism', paper:'Mains GS II', date:'2028-02-28' };
  const items = occurrences(task, 'revision');
  assert.deepEqual(items.map(i=>i.date), ['2028-02-28','2028-02-29','2028-03-06','2028-03-29']);
  assert.deepEqual(items[0],task);
  assert.equal(items[2].paper,'Mains GS II');
  assert.equal(items[2].title,'Revise · Federalism');
  assert.equal(occurrences({...task,group:'Personal'},'revision').length,1);
  assert.equal(occurrences({...task,kind:'note'},'revision').length,1);
});
