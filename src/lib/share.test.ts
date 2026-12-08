import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareSvg } from './share.ts';

test('share card: escapes text, one cell per day, marks today', () => {
  const svg = shareSvg({ appName: 'Learning Hub', site: 'learn.example', name: '<A & B>', theme: 'light', day: 3, days: 60, week: 'Week 1 · LLMs',
    pct: 4.6, hours: { learn: 3, build: 2, interview: 1 }, hoursTarget: 180, streak: 3, best: 3, checkpoints: [0, 7], mastered: [2, 60],
    grid: Array.from({ length: 60 }, (_, i) => (i < 2 ? 'done' : i === 2 ? 'part' : 'future')) });
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('&#60;A &#38; B&#62;'));
  assert.equal((svg.match(/rx="6"/g) ?? []).length, 60);
  assert.equal((svg.match(/stroke-width="2"/g) ?? []).length, 1);
  assert.ok(svg.includes('Day 3 of 60') && svg.includes('5%'));
});
