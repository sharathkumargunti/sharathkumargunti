import test from 'node:test';
import assert from 'node:assert/strict';
import {
  daysRemaining, goalFrom, goalProgress, habitFrom, currentStreak, bestStreak,
  heatmapMatrix, radarFrom, advanceDueDate, monthlyBurnINR, computePulse,
  sanitizeBackup, journalMarkdown, wmoLabel,
} from '../assets/bento-modules.js';

test('goals compute countdowns and milestone-driven progress accurately', () => {
  assert.equal(daysRemaining('2027-04-11', '2027-04-01'), 10);
  assert.equal(daysRemaining('2027-03-31', '2027-04-01'), -1);
  assert.equal(daysRemaining('invalid', '2027-04-01'), null);

  const g = goalFrom({
    title: 'Modern History Revision',
    category: 'UPSC',
    targetDate: '2027-05-01',
    milestones: [{ text: 'Spectrum', done: true }, { text: 'PYQs', done: false }],
  });
  assert.equal(g.progress, 50);
  assert.equal(goalProgress(g), 50);
  assert.equal(g.completed, false);
  assert.throws(() => goalFrom({ title: '   ' }));
});

test('habits compute active streak, best streak, and 12-week heatmap cells', () => {
  const h = habitFrom({
    title: 'Current affairs',
    completions: ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-10', 'bad-date'],
  });
  assert.equal(h.completions.length, 4);
  assert.equal(currentStreak(h.completions, '2026-12-22'), 3);
  assert.equal(currentStreak(h.completions, '2026-12-23'), 3);
  assert.equal(bestStreak(h.completions), 3);

  const matrix = heatmapMatrix([h], 12, '2026-12-23');
  assert.equal(matrix.length, 84);
  assert.equal(matrix.find(c => c.day === '2026-12-22').level, 4);
  assert.equal(matrix.find(c => c.day === '2026-12-23').level, 0);
});

test('renewals radar advances cycles and computes monthly INR burn', () => {
  assert.equal(advanceDueDate('2026-12-15', 'monthly'), '2027-01-15');
  assert.equal(advanceDueDate('2026-12-15', 'quarterly'), '2027-03-15');
  assert.equal(advanceDueDate('2026-12-15', 'yearly'), '2027-12-15');
  assert.equal(advanceDueDate('2026-12-15', 'once'), '2026-12-15');

  const items = [
    radarFrom({ title: 'Rent', amount: 8000, currency: 'INR', cycle: 'monthly' }),
    radarFrom({ title: 'Domain', amount: 1200, currency: 'INR', cycle: 'yearly' }),
    radarFrom({ title: 'Paid bill', amount: 500, currency: 'INR', cycle: 'monthly', paid: true }),
    radarFrom({ title: 'USD tool', amount: 20, currency: 'USD', cycle: 'monthly' }),
  ];
  assert.equal(Math.round(monthlyBurnINR(items)), 8100);
});

test('life pulse telemetry and backup sanitization exclude encrypted Private IDs', () => {
  const pulse = computePulse({
    today: '2026-12-23',
    rows: [
      { kind: 'task', date: '2026-12-23', done: true },
      { kind: 'task', date: '2026-12-23', done: false },
    ],
    habits: [{ completions: ['2026-12-23'] }],
    goals: [{ completed: false }, { completed: true }],
    focusLogs: [{ date: '2026-12-23', minutes: 45 }],
  });
  assert.equal(pulse.tasksDone, 1);
  assert.equal(pulse.tasksOpen, 1);
  assert.equal(pulse.habitsDone, 1);
  assert.equal(pulse.focusToday, 45);
  assert.equal(pulse.activeGoals, 1);
  assert.equal(pulse.score, 67);
  assert.equal(pulse.spark.length, 7);

  const safe = sanitizeBackup([
    { id: 'preferences', links: [] },
    { id: '1', kind: 'goal', title: 'Exam' },
    { id: '2', kind: 'identifier', title: 'Secret ID', sealed: { v: 1, data: 'abc' } },
    { id: '3', kind: 'unknown', title: 'Ignore' },
  ]);
  assert.equal(safe.length, 2);
  assert.ok(!JSON.stringify(safe).includes('Secret ID'));
  assert.match(journalMarkdown([{ date: '2026-12-23', mood: 4, highlight: 'Shipped dashboard' }]), /Focused/);
  assert.equal(wmoLabel(0), 'Clear sky');
});
