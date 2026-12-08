import { test } from 'node:test';
import assert from 'node:assert/strict';
import { format, normalisePath, pageName, parse, redirectFromHash, sectionOf, titleFor, type Route } from './router.ts';

test('every route round-trips through format and parse', () => {
  const routes: Route[] = [
    { name: 'landing' }, { name: 'today' }, { name: 'today', day: 17 }, { name: 'plan' }, { name: 'week', week: 'w3' },
    { name: 'projects' }, { name: 'project', id: 'core-1' }, { name: 'library' }, { name: 'concepts' },
    { name: 'practice' }, { name: 'review' }, { name: 'quiz', week: 'w3' }, { name: 'stories' }, { name: 'dsa' },
    { name: 'mocks' }, { name: 'progress' }, { name: 'log' }, { name: 'retro', week: 'w3' }, { name: 'budget' },
    { name: 'about' }, { name: 'fork' },
  ];
  for (const r of routes) assert.deepEqual(parse(format(r)), r, format(r));
});

test('paths are normalised', () => {
  assert.equal(normalisePath('/plan/w3/'), '/plan/w3');
  assert.equal(normalisePath('/plan/w3.html'), '/plan/w3');
  assert.equal(normalisePath('/today/index.html'), '/today');
  assert.equal(normalisePath('/index.html'), '/');
  assert.equal(normalisePath('/plan/library?week=w3#x'), '/plan/library');
  assert.deepEqual(parse('/plan/projects/'), { name: 'projects' });
  assert.deepEqual(parse('/nope/at/all'), { name: 'notFound', path: '/nope/at/all' });
  assert.deepEqual(parse('/today/dx'), { name: 'notFound', path: '/today/dx' });
});

test('v0 hash routes redirect', () => {
  assert.equal(redirectFromHash('#/today'), '/today');
  assert.equal(redirectFromHash('#/journal'), '/progress/log');
  assert.equal(redirectFromHash('#/stars'), '/practice/stories');
  assert.equal(redirectFromHash('#/creator'), '/about#creator');
  assert.equal(redirectFromHash('#creator'), null); // in-page anchor, not a v0 route
  assert.equal(redirectFromHash('#main'), null);
  assert.equal(redirectFromHash(''), null);
});

test('sections and titles', () => {
  assert.equal(sectionOf({ name: 'quiz', week: 'w1' }), 'practice');
  assert.equal(sectionOf({ name: 'budget' }), 'progress');
  assert.equal(sectionOf({ name: 'project', id: 'core-1' }), 'plan');
  const L = { appName: 'Learning Hub', week: (id: string) => (id === 'w3' ? 'Week 3' : undefined) };
  assert.equal(titleFor({ name: 'landing' }, L), 'Learning Hub');
  assert.equal(titleFor({ name: 'week', week: 'w3' }, L), 'Week 3 · Learning Hub');
  assert.equal(pageName({ name: 'today', day: 4 }), 'Day 4');
});
