import { test } from 'node:test';
import assert from 'node:assert/strict';
import { review, retrievability, intervalFor, buildQueue, preview, fromLegacy, mastery, addDays, daysBetween, W, type CardState } from './srs.ts';

const AT = '2026-12-08T09:00:00.000Z';
test('retrievability is 0.9 at t = S and interval inverts it', () => {
  assert.ok(Math.abs(retrievability(10, 10) - 0.9) < 1e-9);
  assert.ok(Math.abs(intervalFor(10, 0.9) - 10) < 1e-9);
  assert.ok(intervalFor(10, 0.8) > 10);
});
test('date helpers', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
});
test('new card: initial stability per grade and due dates', () => {
  const g = review(undefined, 3, '2026-12-08', AT);
  assert.equal(g.s, Math.round(W[2] * 100) / 100);
  assert.equal(g.due, '2026-12-12'); // round(3.71) = 4
  assert.equal(review(undefined, 1, '2026-12-08', AT).due, '2026-12-08'); // again: today
  assert.equal(review(undefined, 4, '2026-12-08', AT).due, '2026-12-22'); // 13.8 → 14
  assert.equal(g.reps, 1);
  assert.deepEqual(g.h, [[AT, 3]]);
});
test('difficulty starts higher for Again and stays in 1..10', () => {
  assert.ok(review(undefined, 1, '2026-12-08', AT).d > review(undefined, 4, '2026-12-08', AT).d);
  let c: CardState | undefined;
  for (let i = 0; i < 20; i++) c = review(c, 1, '2026-12-08', AT);
  assert.ok(c!.d <= 10 && c!.d >= 1);
});
test('Good on time grows stability; Easy grows more; Hard less', () => {
  const c = review(undefined, 3, '2026-12-08', AT);
  const day = c.due;
  const [h, g, e] = ([2, 3, 4] as const).map((x) => review(c, x, day, AT).s);
  assert.ok(h < g && g < e, `${h} ${g} ${e}`);
  assert.ok(g > c.s * 2);
});
test('Again after a gap is a lapse, stability shrinks, due today', () => {
  const c = review(review(undefined, 3, '2026-12-01', AT), 3, '2026-12-05', AT);
  const l = review(c, 1, '2026-12-20', AT);
  assert.equal(l.lapses, 1);
  assert.ok(l.s < c.s);
  assert.equal(l.due, '2026-12-20');
});
test('same-day re-review does not inflate stability', () => {
  const c = review(undefined, 3, '2026-12-08', AT);
  const again = review(c, 3, '2026-12-08', AT);
  assert.equal(again.s, c.s);
});
test('max interval cap', () => {
  let c: CardState | undefined;
  let day = '2026-01-01';
  for (let i = 0; i < 12; i++) { c = review(c, 4, day, AT, { maxInterval: 30 }); day = c.due; }
  assert.equal(daysBetween(c!.last, c!.due), 30);
});
test('history is capped', () => {
  let c: CardState | undefined;
  for (let i = 0; i < 40; i++) c = review(c, 3, '2026-12-08', `t${i}`);
  assert.equal(c!.h.length, 32);
  assert.equal(c!.h.at(-1)![0], 't39');
});
test('preview gives four increasing intervals for a new card', () => {
  const p = preview(undefined, '2026-12-08');
  assert.deepEqual(p, [0, 1, 4, 14]);
});
test('queue: due first by lowest retrievability, then new up to the limit, locked excluded', () => {
  const today = '2026-12-10';
  const a = review(undefined, 3, '2026-12-01', '2026-12-01T10:00:00Z'); // due 12-05, 9 days elapsed
  const b = review(undefined, 3, '2026-12-06', '2026-12-06T10:00:00Z'); // due 12-10, 4 days
  const notDue = review(undefined, 4, '2026-12-09', '2026-12-09T10:00:00Z');
  const cards = [
    { id: 'b', state: b, unlocked: true, order: 0 },
    { id: 'a', state: a, unlocked: true, order: 1 },
    { id: 'nd', state: notDue, unlocked: true, order: 2 },
    { id: 'n1', unlocked: true, order: 5 }, { id: 'n0', unlocked: true, order: 4 },
    { id: 'n2', unlocked: true, order: 6 }, { id: 'lock', unlocked: false, order: 3 },
  ];
  const q = buildQueue(cards, today, { newPerDay: 2 });
  assert.deepEqual(q.due, ['a', 'b']);
  assert.deepEqual(q.fresh, ['n0', 'n1']);
});
test('queue: new cards first seen today count against the limit', () => {
  const today = '2026-12-10';
  const seen = review(undefined, 1, today, '2026-12-10T08:00:00Z');
  const q = buildQueue([{ id: 's', state: seen, unlocked: true, order: 0 }, { id: 'n', unlocked: true, order: 1 }, { id: 'm', unlocked: true, order: 2 }], today, { newPerDay: 2 });
  assert.deepEqual(q.due, ['s']);
  assert.deepEqual(q.fresh, ['n']);
});
test('legacy ratings and mastery', () => {
  assert.equal(fromLegacy('good', '2026-12-08', AT)!.due, '2026-12-12');
  assert.equal(fromLegacy(true, '2026-12-08', AT), undefined);
  assert.equal(mastery(undefined, '2026-12-08'), 'new');
  assert.equal(mastery({ ...fromLegacy('easy', '2026-12-08', AT)!, s: 30 }, '2026-12-08'), 'mastered');
});
