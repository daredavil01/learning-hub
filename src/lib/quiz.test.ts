import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreItem, scoreAttempt, quizStatus, type QuizItem, type Attempt } from './quiz.ts';

const items: QuizItem[] = [
  { id: 's', type: 'single', q: 'q', options: ['a', 'b'], answer: 1 },
  { id: 'm', type: 'multi', q: 'q', options: ['a', 'b', 'c', 'd'], answer: [0, 2] },
  { id: 'r', type: 'recall', q: 'q', points: ['p'] },
];
test('item scoring', () => {
  assert.equal(scoreItem(items[0], { pick: [1] }), 1);
  assert.equal(scoreItem(items[0], { pick: [0, 1] }), 0);
  assert.equal(scoreItem(items[1], { pick: [0, 2] }), 1);
  assert.equal(scoreItem(items[1], { pick: [0] }), 0.5);
  assert.equal(scoreItem(items[1], { pick: [0, 1] }), 0);
  assert.equal(scoreItem(items[1], { pick: [0, 1, 2, 3] }), 0);
  assert.equal(scoreItem(items[2], { self: 0.5 }), 0.5);
  assert.equal(scoreItem(items[2], undefined), 0);
});
test('attempt score and pass mark', () => {
  const r = scoreAttempt(items, { s: { pick: [1] }, m: { pick: [0, 2] }, r: { self: 0.5 } });
  assert.equal(r.score, 2.5);
  assert.equal(r.passed, true);
  assert.deepEqual(r.missed, ['r']);
  assert.equal(scoreAttempt(items, { s: { pick: [1] } }).passed, false);
});
test('status: retry clears misses, best counts full attempts only', () => {
  const a1: Attempt = { at: '2026-10-04T10:00:00Z', mode: 'full', items: ['s', 'm', 'r'], answers: { s: { pick: [0] }, m: { pick: [0, 2] }, r: { self: 1 } }, score: 2, max: 3 };
  const a2: Attempt = { at: '2026-10-05T10:00:00Z', mode: 'retry', items: ['s'], answers: { s: { pick: [1] } }, score: 1, max: 1 };
  const st = quizStatus(items, [a2, a1]);
  assert.deepEqual(st.missed, []);
  assert.ok(Math.abs(st.best - 2 / 3) < 1e-9);
  assert.equal(st.passed, false);
  assert.equal(quizStatus(items, []).untried.length, 3);
});

test('roadmap quizzes adapt to scorable items', async () => {
  const { fromRoadmap } = await import('./quiz.ts');
  const { loadRoadmap } = await import('./roadmap.ts');
  const qs = loadRoadmap().quizzes.map(fromRoadmap);
  assert.ok(qs.length > 0);
  const choice = qs.find((q) => q.type === 'single')!;
  assert.equal(scoreItem(choice, { pick: [(choice as { answer: number }).answer] }), 1);
  assert.equal(qs.filter((q) => q.type === 'recall').every((q) => q.type === 'recall' && q.points.length === 1), true);
});
