import { test } from 'node:test';
import assert from 'node:assert/strict';
import { achieved, toCelebrate, type Snapshot } from './milestones.ts';

const base: Snapshot = { planDay: 10, days: 60, tasksDone: 12, reviews: 120, quizzesPassed: ['w1'], perfectQuizzes: [], streakBest: 8, hours: 26,
  checkpointsDone: [{ id: 'day-07-hub-live', title: 'Hub live' }], weeksComplete: [{ id: 'w1', label: 'Week 1' }], projectsShipped: [], mastered: 3, retros: 1 };
test('achieved: ladders and per-item milestones', () => {
  const ids = achieved(base).map((m) => m.id);
  for (const id of ['first-task', 'streak-3', 'streak-7', 'hours-25', 'reviews-100', 'cp-day-07-hub-live', 'week-w1', 'quiz-w1']) assert.ok(ids.includes(id), id);
  for (const id of ['streak-14', 'hours-50', 'halfway', 'finish']) assert.ok(!ids.includes(id), id);
  assert.ok(achieved({ ...base, planDay: 30 }).some((m) => m.id === 'halfway'));
});
test('first run records silently; later runs show one dialog and up to three toasts', () => {
  const all = achieved(base);
  assert.equal(toCelebrate(all, new Set(), false).dialog, undefined);
  assert.deepEqual(toCelebrate(all, new Set(), false).toasts, []);
  assert.equal(toCelebrate(all, new Set(), false).record.length, all.length);
  const r = toCelebrate(all, new Set(['first-task']), true);
  assert.equal(r.dialog?.id, 'streak-7');
  assert.equal(r.toasts.length, 3);
  assert.equal(r.record.length, all.length - 1);
  const none = toCelebrate(all, new Set(all.map((m) => m.id)), true);
  assert.equal(none.dialog, undefined);
  assert.deepEqual(none.toasts, []);
});
