import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backlog, pace, carryOver, catchupDay, suggestShift, type T, type CatchupIn } from './catchup.ts';

const day = (d: number): T[] => [
  { id: `d${d}-0`, kind: 'learn', min: 50 }, { id: `d${d}-1`, kind: 'build', min: 55 }, { id: `d${d}-3`, kind: 'capture', min: 15 },
];
const tasksByDay = [[], ...Array.from({ length: 10 }, (_, i) => day(i + 1))];
const mk = (done: string[], touched: number[], today = 6, neutral: number[] = []): CatchupIn => ({
  tasksByDay, today, resolved: (id) => done.includes(id), touched: (d) => touched.includes(d), neutral: (d) => neutral.includes(d),
});

test('backlog skips capture, neutral days and today', () => {
  const b = backlog(mk(['d1-0', 'd1-1', 'd2-0'], [], 4, [3]));
  assert.deepEqual(b.map((t) => t.id), ['d2-1']);
});
test('pace counts every past block', () => {
  const p = pace(mk(['d1-0', 'd1-1', 'd1-3'], [1], 3));
  assert.equal(p.expected, 6);
  assert.equal(p.behind, 3);
  assert.equal(p.missedMin, 105);
  assert.equal(p.status, 'slightly-behind');
});
test('carry-over: oldest first within budget', () => {
  assert.deepEqual(carryOver(mk(['d1-0'], [], 4), 2, 120).map((t) => t.id), ['d1-1', 'd2-0']);
  assert.deepEqual(carryOver(mk([], [], 4), 2, 60).map((t) => t.id), ['d1-0']); // d1-1 would overflow; nothing smaller follows
  assert.deepEqual(carryOver(mk(['d1-0'], [], 4)).map((t) => t.id), ['d1-1']); // default 90 min
});
test('catch-up day: build first, budget respected', () => {
  const c = catchupDay(mk([], [], 4), 180);
  assert.deepEqual(c.tasks.map((t) => t.id), ['d1-1', 'd2-1', 'd3-1']);
  assert.equal(c.minutes, 165);
  assert.equal(c.left, 3);
});
test('shift: run of untouched days, skips neutral, capped, off when race ahead', () => {
  const base = { raceAhead: false, shiftedSoFar: 0 };
  assert.equal(suggestShift({ ...mk([], [1, 2], 6), ...base }), 3);
  assert.equal(suggestShift({ ...mk([], [1, 2, 4], 6), ...base }), 0); // one missed day: carry-over is enough
  assert.equal(suggestShift({ ...mk([], [1], 6, [4]), ...base }), 3);
  assert.equal(suggestShift({ ...mk([], [1, 2], 6), raceAhead: true, shiftedSoFar: 0 }), 0);
  assert.equal(suggestShift({ ...mk([], [1, 2], 6), raceAhead: false, shiftedSoFar: 13 }), 1);
});
test('days behind, last touched and the recommended option', async () => {
  const { daysBehind, lastTouched, recommend } = await import('./catchup.ts');
  assert.equal(daysBehind(0), 0);
  assert.equal(daysBehind(20), 1);
  assert.equal(daysBehind(210), 2);
  assert.equal(lastTouched(mk([], [1, 2], 6)), 2);
  assert.equal(lastTouched(mk([], [1], 6, [5])), 1);
  assert.equal(lastTouched(mk([], [], 6)), 0);
  assert.equal(recommend({ ...mk([], [1, 2], 6), shift: 3 }), 'catchup');
  assert.equal(recommend({ ...mk([], [1, 2], 6), shift: 4 }), 'shift');
  assert.equal(recommend({ ...mk(['d1-0', 'd1-1', 'd2-0', 'd2-1', 'd3-0', 'd3-1', 'd4-0'], [1, 2, 3, 4], 5), shift: 0 }), 'carry');
});
