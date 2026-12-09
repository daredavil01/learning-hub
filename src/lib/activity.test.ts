import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, eventsFrom, dayScores, streak } from './activity.ts';

const IST = { timeZone: 'Asia/Kolkata' };
const at = (day: string, hh = '10') => `${day}T${hh}:00:00+05:30`;
test('dayKey: local zone with a 4 am rollover', () => {
  assert.equal(dayKey('2026-12-08T20:00:00Z', IST), '2026-12-08'); // 01:30 IST on the 9th → still the 8th
  assert.equal(dayKey('2026-12-08T23:00:00Z', IST), '2026-12-09'); // 04:30 IST
  assert.equal(dayKey('2026-12-08T20:00:00Z', { ...IST, rolloverHour: 0 }), '2026-12-09');
});
test('eventsFrom: weights, legacy fallbacks, exclusions', () => {
  const legacy = (d: number) => (d === 3 ? '2026-09-30' : undefined);
  const ev = eventsFrom({
    'task:d3-0': true, // legacy → plan date of day 3
    'task:d4-1': { at: at('2026-10-01') },
    'task:d5-0': { at: at('2026-10-02'), skipped: true },
    'resource:r1': true, // legacy without date: ignored
    'resource:r2': { at: at('2026-10-01') },
    'hours:abc': { track: 'build', h: 0.25, day: 4, at: at('2026-10-01') },
    'hours:old': { track: 'learn', h: 2, day: 3 },
    'note:3': 'short',
    'note:4': { text: 'x'.repeat(50), at: at('2026-10-01') },
    'card:q:rag': { h: [[at('2026-10-01'), 3], [at('2026-10-02'), 4]] },
    'dsa:arrays': { n: 2, at: at('2026-10-02'), log: [[at('2026-10-02'), 1], [at('2026-10-02'), 1], [at('2026-10-02'), -1], [at('2026-10-02'), 1]] },
    'setting:start_date': '2026-09-28', 'spend:s1': { amt: 1, at: at('2026-10-01') }, 'milestone:m': { at: at('2026-10-01') },
  }, legacy);
  const s = dayScores(ev, IST);
  assert.equal(s.get('2026-09-30'), 1 + 1 + 0.5); // legacy task + legacy hours + short note
  assert.equal(s.get('2026-10-01'), 1 + 1 + 1 + 1 + 0.2); // task, resource, hours, note, one review
  assert.equal(s.get('2026-10-02'), 0.2 + 3); // skipped task does not count; 3 DSA increments
});
const scores = (o: Record<string, number>) => new Map(Object.entries(o));
test('streak: consecutive days, today pending does not break', () => {
  const st = streak(scores({ '2026-12-05': 1, '2026-12-06': 2, '2026-12-07': 1 }), '2026-12-08');
  assert.equal(st.current, 3);
  assert.equal(st.todayActive, false);
  assert.equal(st.atRisk, true);
  assert.equal(st.status.get('2026-12-08'), 'pending');
});
test('streak: below-threshold day is a miss; starting freeze covers one', () => {
  const st = streak(scores({ '2026-12-01': 1, '2026-12-02': 0.4, '2026-12-03': 1 }), '2026-12-03');
  assert.equal(st.status.get('2026-12-02'), 'frozen');
  assert.equal(st.current, 2);
  assert.equal(st.freezes, 0);
});
test('streak: two misses with one freeze resets', () => {
  const st = streak(scores({ '2026-12-01': 1, '2026-12-04': 1 }), '2026-12-04');
  assert.equal(st.status.get('2026-12-02'), 'frozen');
  assert.equal(st.status.get('2026-12-03'), 'missed');
  assert.equal(st.current, 1);
  assert.equal(st.best, 1);
});
test('streak: neutral rest and race days neither count nor break', () => {
  const st = streak(scores({ '2026-11-20': 1, '2026-11-23': 1 }), '2026-11-23', new Set(['2026-11-21', '2026-11-22']), { freezeStart: 0 });
  assert.equal(st.current, 2);
  assert.equal(st.status.get('2026-11-21'), 'neutral');
});
test('streak: freezes are earned every 7 active days and capped', () => {
  const o: Record<string, number> = {};
  for (let d = 1; d <= 21; d++) o[`2026-11-${String(d).padStart(2, '0')}`] = 1;
  const st = streak(scores(o), '2026-11-21', new Set(), { freezeStart: 0, freezeCap: 2 });
  assert.equal(st.current, 21);
  assert.equal(st.freezes, 2);
  assert.equal(st.best, 21);
  assert.equal(st.activeDays, 21);
});
test('streak: best survives a reset; empty history is zero', () => {
  const st = streak(scores({ '2026-11-01': 1, '2026-11-02': 1, '2026-11-03': 1, '2026-11-10': 1 }), '2026-11-10', new Set(), { freezeStart: 0 });
  assert.equal(st.best, 3);
  assert.equal(st.current, 1);
  assert.equal(streak(new Map(), '2026-11-10').current, 0);
});

test('planActivity: legacy days map to plan dates, rest days are neutral', async () => {
  const { planActivity, heatLevel } = await import('./activity.ts');
  const dateOf = (d: number) => `2026-10-${String(d).padStart(2, '0')}`;
  const r = planActivity({ 'task:d1-0': true, 'task:d2-0': true, 'task:d4-0': true }, { days: 60, dateOf, neutralDays: [3], today: '2026-10-04' });
  assert.equal(r.streak.current, 3);
  assert.equal(r.streak.status.get('2026-10-03'), 'neutral');
  assert.deepEqual([0, 0.5, 1, 3, 5].map(heatLevel), [0, 1, 2, 3, 4]);
});
