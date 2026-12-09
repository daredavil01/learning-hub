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

test('roadmap milestones: checks from progress, merged with the ladder', async () => {
  const { loadRoadmap } = await import('./roadmap.ts');
  const { createPlan } = await import('./plan.ts');
  const { allAchieved, factsFrom, checkProgress } = await import('./milestones.ts');
  const data = loadRoadmap();
  const plan = createPlan(data, { startDate: '2026-09-28', skipRace: false });
  const at = { at: '2026-10-01T10:00:00Z' };
  const items: Record<string, unknown> = { 'task:d1-0': at, 'checkpoint:day-07-hub-live': at, 'dsa:arrays': 5, 'quiz:w1.a': { ...at, score: 4, max: 4, mode: 'full' } };
  for (const r of data.resources.filter((x) => x.week === 'w1')) items[`resource:${r.id}`] = at;
  const ids = allAchieved({ data, plan, items, planDay: 8, streakBest: 3, hours: 2 }).map((m) => m.id);
  for (const id of ['first-step', 'week-1-reading', 'hub-live', 'quiz-ace', 'first-task', 'streak-3', 'quiz-w1', 'quiz-w1-perfect']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('cp-day-07-hub-live'), 'checkpoint celebrated once (as hub-live)');
  assert.ok(!ids.includes('streak-7') && !ids.includes('dsa-25'));
  const { facts } = factsFrom({ data, plan, items, planDay: 8, streakBest: 3, hours: 2 });
  assert.deepEqual(checkProgress({ type: 'dsa_done', count: 25 }, facts), [5, 25]);
  assert.deepEqual(checkProgress({ type: 'all', of: [{ type: 'checkpoint', id: 'day-60-ready' }, { type: 'stars_written', count: 8 }] }, facts), [0, 2]);
});
