import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareSvg, type ShareCell } from './share.ts';

const grid: ShareCell[] = Array.from({ length: 60 }, (_, i) => (i < 2 ? { level: 4 } : i === 2 ? { level: 0, state: 'today' } : { level: 0, state: 'future' }));
const base = { appName: 'Learning Hub', site: 'learn.example', theme: 'light' as const, day: 3, days: 60, week: 'Week 1 · LLMs',
  pct: 4.6, hours: { learn: 3, build: 2, interview: 1 }, hoursTarget: 145, streak: 3, best: 3, checkpoints: [0, 7] as [number, number], mastered: [2, 60] as [number, number], grid };

test('share card: escapes text, one cell per day, marks today', () => {
  const svg = shareSvg({ ...base, name: '<A & B>' });
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('&#60;A &#38; B&#62;'));
  assert.equal((svg.match(/stroke-width="2"/g) ?? []).length, 1, 'today outlined once');
  assert.equal((svg.match(/fill="#2232c0"/g) ?? []).length, 2 + 1, 'two full days + the ramp key');
  assert.ok(svg.includes('Day 3') && svg.includes('5%') && svg.includes('of 145 h planned'));
});
test('share card: dark palette and no name line when unnamed', () => {
  const svg = shareSvg({ ...base, theme: 'dark', startDow: 3 });
  assert.ok(svg.includes('#0a0d18'));
  assert.ok(!svg.includes('undefined'));
});
