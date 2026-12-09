// Progress › Overview: status sentence, the 60-day heatmap, streak with rest tokens, this week vs last,
// hours by track and per week, milestones, checkpoints, core projects, totals, and the share card.
// Public mode shows the same screen over labelled sample data (day 17 of a run).
import { useEffect, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link, useRouter } from '../../app/router.tsx';
import { Badge, Button, Card, Checkbox, DayGrid, Icon, PageHeader, ProgressBar, Ring, buttonClass } from '../../ui/index.ts';
import { money } from '../../lib/plan.ts';
import { dsaCount, isDone } from '../../lib/store.ts';
import { GridLegend, HoursByTrack, HoursPerWeek } from './charts.tsx';
import { ProgressNav, fmtDate, useProgress } from './common.tsx';
import { fmtHours, plural, rowsOf, spendEntries, type ProgressModel } from './model.ts';
import { ShareDialog } from './ShareDialog.tsx';
import { SAMPLE_DAY } from './sample.ts';

export function ProgressScreen() {
  const hub = useHub();
  const { search, setSearch } = useRouter();
  const { model: m, sample, items } = useProgress();
  const [share, setShare] = useState(false);
  useEffect(() => { if (search.get('share') === '1') setShare(true); }, [search]);
  const closeShare = () => { setShare(false); if (search.has('share')) setSearch({ share: null }); };
  const { data, plan } = hub;
  const week = m.retroDue;
  const reviewWeek = week ?? (m.phase.number ? m.phase : m.prevPhase?.number ? m.prevPhase : undefined);
  // "Start a new run" (Today's finish screen) writes plan:shift.* rows with run: true.
  const runs = sample ? 0 : Object.entries(items).filter(([k, v]) => k.startsWith('plan:shift.') && (v as { run?: boolean } | null)?.run).length;

  return (
    <div className="stack-lg prog">
      <ProgressNav />
      <PageHeader eyebrow={sample ? 'Reflect · Sample' : runs ? `Reflect · Run ${runs + 1}` : 'Reflect'} title="Progress" lede={m.sentence}
        actions={<>
          <Button icon="share" onClick={() => setShare(true)}>Share your progress</Button>
          {!sample && reviewWeek && !week && (
            <Link to={{ name: 'retro', week: reviewWeek.id }} className={buttonClass('ghost')}><Icon name="rotate" />Weekly review</Link>
          )}
        </>} />

      {sample && (
        <Card variant="sunken" className="prog-sample" aria-label="About this sample">
          <Badge tone="info">Sample</Badge>
          <p>This is what Progress looks like on <b>day {SAMPLE_DAY}</b> of a run: made-up data, real charts. Every number below comes from ticking blocks, logging time and writing a line a day.</p>
          <Button variant="primary" onClick={() => hub.actions.startDemo({ onboarding: true })}>Try it free</Button>
        </Card>
      )}

      {week && !sample && (
        <Card className="prog-retro-banner" as="section" aria-labelledby="prog-retro-h">
          <span className="prog-retro-icon" aria-hidden="true"><Icon name="rotate" size={20} /></span>
          <div>
            <h2 id="prog-retro-h" className="h4">Week {week.number} review · about 10 minutes</h2>
            <p className="muted">Look back at the numbers, write a few lines, rate your project and pick next week's focus.</p>
          </div>
          <Link to={{ name: 'retro', week: week.id }} className={buttonClass('signal')}>Start review<Icon name="arrow-right" /></Link>
        </Card>
      )}

      <div className="prog-top">
        <Card as="section" className="prog-days" aria-labelledby="prog-days-h">
          <div className="prog-card-head">
            <h2 id="prog-days-h" className="h3">Your {m.days} days</h2>
            <span className="eyebrow">Fig. 1 — {m.days} days · {plan.phases.filter((p) => p.number).length} weeks</span>
          </div>
          <div className="prog-days-body">
            <DayGrid cells={m.cells} startDow={plan.dowOf(1)} cell={28} gap={6} weekdays
              label={`Your ${m.days} days, one square per day`}
              summary={`${m.streak.activeDays} active ${m.streak.activeDays === 1 ? 'day' : 'days'} · ${m.cpDone} of ${m.checkpoints.length} checkpoints`}
              onSelect={sample ? undefined : (d) => hub.actions.navigate({ name: 'today', day: d })} />
            <div className="prog-days-side">
              <Ring value={m.pct} size={96} label={`${Math.round(m.pct * 100)}% of blocks done`}>{Math.round(m.pct * 100)}%</Ring>
              <dl className="prog-dl">
                <div><dt>Blocks done</dt><dd className="num">{m.blocksDone} <span className="subtle">/ {m.blocksTotal}</span></dd></div>
                <div><dt>Hours logged</dt><dd className="num">{fmtHours(m.hoursTotal)} <span className="subtle">/ {m.targetTotal} h</span></dd></div>
                {m.nextCp && <div><dt>Next checkpoint</dt><dd>Day {m.nextCp.day} <span className="subtle">· {cpWhen(m.nextCp.day, m.dayIndex)}</span></dd></div>}
              </dl>
            </div>
          </div>
          <GridLegend rest={!!plan.race} />
          {!sample && <p className="hint">Select a day to open it.</p>}
        </Card>

        <div className="prog-side">
          <StreakCard m={m} />
          <WeekCompare m={m} />
        </div>
      </div>

      <div className="prog-row">
        <Card as="section" aria-labelledby="prog-hours-h" className="stack">
          <div className="prog-card-head">
            <h2 id="prog-hours-h" className="h3">Hours by track</h2>
            <span className="eyebrow">Fig. 2</span>
          </div>
          <HoursByTrack m={m} />
          <p className="hint">{data.copy.weekly_hours}</p>
        </Card>
        <Card as="section" aria-labelledby="prog-weeks-h" className="stack">
          <div className="prog-card-head">
            <h2 id="prog-weeks-h" className="h3">Hours per week</h2>
            <span className="eyebrow">Fig. 3</span>
          </div>
          <HoursPerWeek m={m} />
        </Card>
      </div>

      <div className="prog-row">
        <Milestones m={m} />
        <div className="stack-lg">
          <Checkpoints m={m} sample={sample} />
          <Projects m={m} />
        </div>
      </div>

      <Totals m={m} items={items} />

      <ShareDialog open={share} onClose={closeShare} model={m} sample={sample} />
    </div>
  );
}

const cpWhen = (day: number, now: number) => (day === now ? 'today' : day > now ? `in ${plural(day - now, 'day')}` : 'open');

function StreakCard({ m }: { m: ProgressModel }) {
  const s = m.streak;
  const cap = 2;
  let note: string;
  if (!s.activeDays) note = 'Tick a block or log 15 minutes to start one.';
  else if (s.todayActive) note = 'Today counts. Nice.';
  else if (s.atRisk) note = 'One block or 15 minutes today keeps it going.';
  else if (s.current === 0) note = 'Every streak starts with one day. Today works.';
  else note = 'Rest and race days never break it.';
  return (
    <Card as="section" aria-labelledby="prog-streak-h" className="prog-streak">
      <h2 id="prog-streak-h" className="eyebrow">Streak</h2>
      <div className="prog-streak-main">
        <Icon name="flame" size={28} />
        <span className="prog-big num">{s.current}</span>
        <span className="muted">{s.current === 1 ? 'day' : 'days'}<br /><span className="subtle">best {s.best}</span></span>
      </div>
      <p className="prog-streak-note">{note}</p>
      <div className="prog-tokens">
        <span className="prog-token-cells" aria-hidden="true">
          {Array.from({ length: cap }, (_, i) => <span key={i} className={i < s.freezes ? 'is-on' : ''} />)}
        </span>
        <span className="small"><b>{plural(s.freezes, 'rest token')}</b> banked: a quiet day uses one instead of breaking your streak. You earn one every 7 active days.</span>
      </div>
    </Card>
  );
}

function WeekCompare({ m }: { m: ProgressModel }) {
  // Mid-week, compare with the same number of days of last week, not with all of it.
  const into = m.status === 'during' ? m.today - m.phase.start + 1 : undefined;
  const cur = m.weekStats(m.phase.id, into);
  const prev = m.prevPhase ? m.weekStats(m.prevPhase.id, into) : undefined;
  if (!cur) return null;
  const h = (w: typeof cur) => w.hours.learn + w.hours.build + w.hours.interview;
  const rows: [string, string, number, number | undefined][] = [
    ['Blocks', `${cur.blocks[0]}/${cur.blocks[1]}`, cur.blocks[0], prev?.blocks[0]],
    ['Hours', fmtHours(h(cur)), h(cur), prev ? h(prev) : undefined],
    ['Card reviews', String(cur.reviews), cur.reviews, prev?.reviews],
    ['Active days', String(cur.activeDays), cur.activeDays, prev?.activeDays],
  ];
  return (
    <Card as="section" aria-labelledby="prog-week-h" className="prog-week">
      <h2 id="prog-week-h" className="eyebrow">{m.phase.number ? `Week ${m.phase.number}` : m.phase.title}{prev ? ' vs last week' : ''}</h2>
      {prev && into && into < m.phase.end - m.phase.start + 1 && <p className="hint">First {plural(into, 'day')} of each week</p>}
      <dl className="prog-stats">
        {rows.map(([label, value, a, b]) => {
          const d = b === undefined ? undefined : Math.round((a - b) * 10) / 10;
          return (
            <div key={label}>
              <dt>{label}</dt>
              <dd><span className="num prog-stat-v">{value}</span>
                {d !== undefined && d !== 0 && <span className={`num prog-delta ${d > 0 ? 'is-up' : ''}`}>{d > 0 ? `+${d}` : `−${Math.abs(d)}`}<span className="visually-hidden"> vs last week</span></span>}
              </dd>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}

function Milestones({ m }: { m: ProgressModel }) {
  const [all, setAll] = useState(false);
  const earned = m.roadmapMilestones.filter((x) => x.earned);
  const next = m.roadmapMilestones.filter((x) => !x.earned);
  const shownNext = all ? next : next.slice(0, 3);
  return (
    <Card as="section" aria-labelledby="prog-ms-h" className="stack">
      <div className="prog-card-head">
        <h2 id="prog-ms-h" className="h3">Milestones</h2>
        <span className="num subtle">{earned.length}/{m.roadmapMilestones.length}</span>
      </div>
      {shownNext.length > 0 && <h3 className="eyebrow prog-ms-sub">Up next</h3>}
      <ul className="list-plain prog-ms">
        {shownNext.map((x, i) => (
          <li key={x.id} className="prog-ms-row">
            <span className="prog-ms-icon is-next" aria-hidden="true"><Icon name={i === 0 ? 'target' : 'circle'} size={18} /></span>
            <div className="prog-ms-body">
              <b>{x.title}</b>
              <span className="subtle small prog-block">{x.condition}</span>
              {x.need > 1 && <ProgressBar size="sm" value={x.have / x.need} label={`${x.title}: ${x.have} of ${x.need}`} />}
            </div>
            <span className="small subtle num">{x.need > 1 ? `${x.have}/${x.need}` : ''}</span>
          </li>
        ))}
      </ul>
      {next.length > 3 && <button type="button" className="link-btn prog-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${next.length} still ahead`}</button>}
      {earned.length > 0 && (
        <>
          <h3 className="eyebrow prog-ms-sub">Earned</h3>
          <ul className="list-plain prog-earned">
            {earned.map((x) => (
              <li key={x.id} title={x.condition}>
                <span className="prog-ms-icon" aria-hidden="true"><Icon name="trophy" size={16} /></span>
                <b>{x.title}</b>
                <span className="small subtle num">{x.at && !x.backfill ? fmtDate(x.at) : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {m.extraEarned.length > 0 && (
        <div className="prog-badges">
          <span className="eyebrow">Also earned</span>
          <ul className="list-plain row">
            {m.extraEarned.map((x) => <li key={x.id}><Badge tone="info">{x.title}</Badge></li>)}
          </ul>
        </div>
      )}
    </Card>
  );
}

function Checkpoints({ m, sample }: { m: ProgressModel; sample: boolean }) {
  const hub = useHub();
  return (
    <Card as="section" aria-labelledby="prog-cp-h" className="stack">
      <div className="prog-card-head">
        <h2 id="prog-cp-h" className="h3">Checkpoints</h2>
        <span className="num subtle">{m.cpDone}/{m.checkpoints.length}</span>
      </div>
      <ul className="list-plain prog-cps">
        {m.checkpoints.map((c) => (
          <li key={c.id} className={`prog-cp${c.done ? ' is-done' : ''}`}>
            <span className="num prog-cp-day">D{c.day}</span>
            {sample
              ? <span className="prog-cp-title">{c.done && <Icon name="check-circle" label="Done" />} {c.title}</span>
              : <Checkbox checked={c.done} onChange={() => hub.actions.toggle('checkpoint', c.id)} label={c.title} />}
            <span className="small subtle">{c.done ? (c.at ? fmtDate(c.at) : 'Done') : cpWhen(c.day, m.dayIndex)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Projects({ m }: { m: ProgressModel }) {
  return (
    <Card as="section" aria-labelledby="prog-pr-h" className="stack">
      <div className="prog-card-head">
        <h2 id="prog-pr-h" className="h3">Core projects</h2>
        <Link to={{ name: 'projects' }} className="small">All projects</Link>
      </div>
      <ul className="list-plain prog-projects">
        {m.projects.map((p) => (
          <li key={p.id}>
            <span className="prog-pnum num" aria-hidden="true">{p.number}</span>
            <div className="prog-pbody">
              <Link to={{ name: 'project', id: p.id }} className="prog-ptitle">{p.title}</Link>
              <ProgressBar size="sm" track="build" value={p.done / p.of} label={`${p.title}: ${p.done} of ${p.of} deliverables`} />
            </div>
            <span className="small subtle num">{p.done}/{p.of}{p.criteria ? ` · rubric ${p.rated}/${p.criteria}` : ''}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Totals({ m, items }: { m: ProgressModel; items: Record<string, unknown> }) {
  const { data } = useHub();
  const res = data.resources.filter((r) => isDone(items[`resource:${r.id}`])).length;
  const must = data.resources.filter((r) => r.priority === 'must');
  const mustDone = must.filter((r) => isDone(items[`resource:${r.id}`])).length;
  const dsa = rowsOf(items, 'dsa').reduce((a, [, v]) => a + dsaCount(v), 0);
  const dsaTarget = data.dsa.reduce((a, d) => a + d.target, 0);
  const month = m.todayKey.slice(0, 7);
  const spend = spendEntries(items).filter((e) => (e.at ? e.at.slice(0, 7) : m.iso(e.day || 1).slice(0, 7)) === month).reduce((a, e) => a + e.amt, 0);
  const tiles: [string, string, string, string?][] = [
    ['Resources', `${res}/${data.resources.length}`, `Must ${mustDone}/${must.length}`],
    ['DSA problems', `${dsa}`, `of ${dsaTarget} planned`],
    ['Card reviews', `${m.snapshot.reviews}`, `${m.snapshot.mastered} mastered`],
    ['Spend this month', money(spend), `of ${money(data.meta.budget_cap_usd)} cap`, 'budget'],
  ];
  return (
    <section aria-labelledby="prog-totals-h" className="stack-sm">
      <h2 id="prog-totals-h" className="eyebrow">Totals</h2>
      <dl className="prog-tiles">
        {tiles.map(([l, v, sub, to]) => (
          <div key={l} className="card card-pad-sm prog-tile">
            <dt>{to ? <Link to={{ name: 'budget' }}>{l}</Link> : l}</dt>
            <dd><span className="num prog-tile-v">{v}</span><span className="small subtle">{sub}</span></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
