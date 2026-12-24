import test from 'node:test';
import assert from 'node:assert/strict';
import { daySummary, duration, minutesOf, nextUp, ribbonLayout } from '../assets/today.js';

const at = minutesOf;
const event = (id, time, end = '', extra = {}) => ({ id, kind: 'event', time, end, done: false, ...extra });

test('the timeline runs 6 am to 11 pm and stretches for early or late entries', () => {
  const usual = ribbonLayout([], at('12:00'));
  assert.deepEqual([usual.from, usual.to], [at('06:00'), at('23:00')]);
  const wide = ribbonLayout([event('a', '04:30', '05:00'), event('b', '23:40')], null);
  assert.deepEqual([wide.from, wide.to], [at('04:00'), 24 * 60]);
});

test('timed entries are placed in order, overlaps take another lane and untimed ones are left out', () => {
  const plan = ribbonLayout([
    event('late', '15:00', '16:00'),
    event('first', '09:00', '11:00'),
    event('overlap', '10:00', '10:30'),
    { id: 'untimed', kind: 'task', time: '' },
  ], at('12:00'));
  assert.deepEqual(plan.items.map(i => [i.id, i.lane, i.past]), [['first', 0, true], ['overlap', 1, true], ['late', 0, false]]);
  assert.equal(plan.lanes, 2);
  assert.equal(plan.items[0].left, (at('09:00') - at('06:00')) / (17 * 60) * 100);
  assert.ok(plan.items[0].width > 0);
});

test('next up is what is running, otherwise the next open entry', () => {
  const { items } = ribbonLayout([event('done', '10:00', '11:00', { done: true }), event('now', '12:00', '13:00'), event('later', '18:00')], null);
  assert.equal(nextUp(items, at('12:30')).id, 'now');
  assert.equal(nextUp(items, at('13:00')).id, 'later');
  assert.equal(nextUp(items, at('19:00')), null);
});

test('the day is summed up in plain sentences', () => {
  assert.equal(duration(45), '45 min');
  assert.equal(duration(125), '2 h 5 min');
  assert.equal(daySummary({ tasks: 2, events: 1, late: 1, habitsDone: 1, habitsTotal: 3, focus: 60 }),
    '2 tasks and 1 event left today. 1 task overdue. 1 of 3 habits checked in and 1 h of focus logged.');
  assert.equal(daySummary({ done: 4 }), 'Everything planned for today is done.');
  assert.equal(daySummary(), 'Nothing is planned for today yet.');
  assert.equal(daySummary({ reminders: 1, isToday: false, when: 'tomorrow' }), '1 reminder tomorrow.');
  assert.equal(daySummary({ isToday: false, when: 'on Friday, 25 December' }), 'Nothing planned on Friday, 25 December.');
});
