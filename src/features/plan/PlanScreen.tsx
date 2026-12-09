// Plan › Path: the 60-day journey as a vertical path of week stations, with checkpoint flags between them,
// per-week progress and track mix, and the 60-day grid as an overview. Public: the curriculum; workspace:
// the same with progress overlaid and the current week marked.
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import type { Week } from '../../lib/roadmap.ts';
import { Button, buttonClass, DayGrid, Icon, ProgressBar, Ring, type DayCell } from '../../ui/index.ts';
import { blocksIn, checkpointsIn, currentDay, dayRange, flagState, isPersonal, pct, resourcesOf, stepsOf, trackMinutes, weekName } from './model.ts';
import { CheckpointFlag, DaysRow, PlanNav, TrackMix } from './parts.tsx';

export function PlanScreen() {
  const hub = useHub();
  const { data, plan, settings, actions } = hub;
  const personal = isPersonal(hub);
  const cur = currentDay(hub);
  const curWeek = cur ? plan.phaseOf(cur) : null;
  const totalH = data.meta.hours.learn + data.meta.hours.build + data.meta.hours.interview;
  const last = plan.days;
  const all = blocksIn(hub, 1, last);
  const cpDone = data.checkpoints.filter((c) => hub.isOn('checkpoint', c.id)).length;
  const numbered = plan.phases.filter((p) => p.number).length;
  const customStart = settings.startDate !== data.meta.start_date;

  const cells: DayCell[] = Array.from({ length: last }, (_, i) => {
    const d = i + 1;
    const n = plan.tasksByDay[d].length;
    const k = hub.dayDone(d);
    const cp = data.checkpoints.find((c) => c.day === d);
    const base = `Day ${d}, ${plan.fmtLong(d)}${cp ? `, checkpoint: ${cp.title}` : ''}`;
    if (!n) return { day: d, state: 'rest', checkpoint: !!cp, label: `${base}, ${plan.isRaceDay(d) ? 'race day' : 'rest day'}` };
    if (d === cur) return { day: d, state: 'today', checkpoint: !!cp, label: `${base}, today` };
    if (!personal || (cur !== null && d > cur) || (cur === null && hub.dayIndex < d)) return { day: d, state: 'future', checkpoint: !!cp, label: base };
    const level = (k === 0 ? 0 : Math.max(1, Math.min(4, Math.round((k / n) * 4)))) as DayCell['level'];
    return { day: d, level, checkpoint: !!cp, state: k === 0 ? 'missed' : 'done', label: `${base}, ${k} of ${n} blocks done` };
  });
  const weekLabels = Array.from({ length: Math.ceil((plan.dowOf(1) + last) / 7) }, (_, i) => `${i + 1}`);

  return (
    <div className="stack-lg plan">
      <PlanNav />
      <header className="page-head plan-path-head">
        <div className="page-head-text">
          <p className="eyebrow">The plan · {plan.days} days · {numbered} weeks</p>
          <h1>{data.meta.title}</h1>
          <p className="lede">
            {plan.fmtFull(1).replace(/^\w+, /, '')} – {plan.fmtFull(last).replace(/^\w+, /, '')} · about {totalH} hours · Learn, Build and Interview every week
          </p>
          {personal && (
            <p className="plan-started">
              <Icon name="calendar" size={14} /> {hub.status === 'before' ? 'Starts' : 'Started'} {plan.fmtFull(1)}
              {customStart ? '' : ' (plan default)'} · <button type="button" className="link-btn" onClick={() => actions.open('settings')}>Change</button>
            </p>
          )}
        </div>
        <div className="page-head-actions">
          {personal
            ? curWeek && <Link to={{ name: 'week', week: curWeek.id }} className={buttonClass('primary')}>This week<Icon name="arrow-right" /></Link>
            : <Button variant="primary" onClick={() => actions.startDemo({ onboarding: true })}>Try it free</Button>}
        </div>
      </header>

      <section className="plan-overview card" aria-label="Overview">
        <div className="plan-overview-grid">
          <figure className="plan-fig">
            <DayGrid cells={cells} startDow={plan.dowOf(1)} size="md" weekdays weekLabels={weekLabels}
              label={`The ${last} days of the plan`} onSelect={(d) => actions.navigate({ name: 'today', day: d })} selected={undefined} />
            <figcaption className="eyebrow">Fig. 1 — {last} days · {numbered} weeks · circles are checkpoints</figcaption>
          </figure>
          <dl className="plan-stats">
            {personal ? (
              <>
                <div><dt>Blocks done</dt><dd className="num">{all.done}<span className="subtle">/{all.total}</span></dd><dd className="plan-stat-bar"><ProgressBar value={pct(all)} label="All blocks" size="sm" /></dd></div>
                <div><dt>Checkpoints</dt><dd className="num">{cpDone}<span className="subtle">/{data.checkpoints.length}</span></dd><dd className="plan-stat-bar"><ProgressBar value={cpDone / data.checkpoints.length} label="Checkpoints done" size="sm" track="build" /></dd></div>
                <div><dt>{hub.status === 'during' ? 'Today' : hub.status === 'before' ? 'Starts in' : 'Finished'}</dt>
                  <dd className="num">{hub.status === 'during' ? `Day ${hub.today}` : hub.status === 'before' ? `${plan.startsIn(hub.now)} d` : `Day ${last}`}</dd></div>
              </>
            ) : (
              <>
                <div><dt>Weeks</dt><dd className="num">{numbered}</dd></div>
                <div><dt>Projects</dt><dd className="num">{data.projects.length}</dd></div>
                <div><dt>Resources</dt><dd className="num">{data.resources.length}</dd></div>
                <div><dt>Checkpoints</dt><dd className="num">{data.checkpoints.length}</dd></div>
              </>
            )}
            <div className="plan-stats-wide">
              <dt>Hours by track</dt>
              <dd><TrackMix minutes={{ learn: data.meta.hours.learn * 60, build: data.meta.hours.build * 60, interview: data.meta.hours.interview * 60 }} /></dd>
            </div>
          </dl>
        </div>
      </section>

      <section aria-labelledby="path-h" className="stack">
        <div className="row-between">
          <h2 id="path-h" className="h3">The path</h2>
          <p className="plan-legend subtle" aria-hidden="true">
            {personal && <span><i className="plan-node-mini" data-state="done" /> Done</span>}
            {personal && <span><i className="plan-node-mini" data-state="current" /> You are here</span>}
            <span><i className="plan-node-mini" data-state="upcoming" /> Ahead</span>
            <span><Icon name="flag" size={12} /> Checkpoint</span>
          </p>
        </div>
        <ol className="plan-path list-plain">
          {plan.phases.map((w, i) => <Station key={w.id} w={w} last={i === plan.phases.length - 1} />)}
        </ol>
      </section>
    </div>
  );
}

function Station({ w, last }: { w: Week; last: boolean }) {
  const hub = useHub();
  const { plan, data } = hub;
  const personal = isPersonal(hub);
  const cur = currentDay(hub);
  const isCur = cur !== null && cur >= w.start && cur <= w.end;
  const blocks = blocksIn(hub, w.start, w.end);
  const steps = stepsOf(hub, w);
  const res = resourcesOf(data, w.id);
  const resDone = res.filter((r) => hub.isOn('resource', r.id)).length;
  const cps = checkpointsIn(data, w.start, w.end);
  const project = data.projects.find((p) => p.id === w.project);
  const quizN = data.quizzes.filter((q) => q.week === w.id).length;
  const past = personal && hub.dayIndex > w.end;
  const complete = personal && blocks.total > 0 && blocks.done >= blocks.total;
  const state = w.race ? 'race' : isCur ? 'current' : complete || (past && pct(blocks) >= 0.6) ? 'done' : 'upcoming';
  const flagsNeedAttention = cps.some((c) => flagState(hub, c) === 'attention');
  const dates = `${plan.fmtD(w.start)} – ${plan.fmtD(w.end)}`;

  if (w.race) {
    return (
      <li className="plan-station plan-station-race" data-state={state}>
        <div className="plan-rail" aria-hidden="true"><span className="plan-node"><Icon name="footprints" size={18} /></span>{!last && <span className="plan-line" />}</div>
        <div className="plan-race card card-sunken">
          <div>
            <p className="eyebrow">{dayRange(w.start, w.end)} · {dates}</p>
            <h3 className="h4"><Link to={{ name: 'week', week: w.id }}>{w.title}</Link></h3>
            <p className="muted plan-race-sub">{w.learn} · {w.interview}</p>
          </div>
          <DaysRow week={w} size="sm" />
        </div>
      </li>
    );
  }

  return (
    <li className="plan-station" data-state={state} aria-current={isCur ? 'step' : undefined}>
      <div className="plan-rail" aria-hidden="true">
        <span className="plan-node">{state === 'done' ? <Icon name="check" size={18} /> : <span className="num">{w.number ?? <Icon name="trophy" size={16} />}</span>}</span>
        {!last && <span className="plan-line" />}
      </div>
      <div className="plan-station-body">
        <article className={`plan-week card ${isCur ? 'is-current' : ''}`} aria-labelledby={`st-${w.id}`}>
          <div className="plan-week-top">
            <div className="plan-week-head">
              <p className="eyebrow">
                {weekName(w)} · {dayRange(w.start, w.end)} · {dates}
                {isCur && <span className="badge badge-signal plan-here">You are here · Day {cur}</span>}
              </p>
              <h3 className="plan-week-title" id={`st-${w.id}`}><Link to={{ name: 'week', week: w.id }}>{w.title}</Link></h3>
            </div>
            {personal && blocks.total > 0 && (hub.dayIndex >= w.start || blocks.done > 0) && (
              <Ring value={pct(blocks)} size={48} label={`${weekName(w)}: ${blocks.done} of ${blocks.total} blocks done`}>{Math.round(pct(blocks) * 100)}%</Ring>
            )}
          </div>
          <dl className="plan-tracks">
            <div data-track="learn"><dt>Learn</dt><dd>{w.learn}</dd></div>
            <div data-track="build"><dt>Build</dt><dd>{w.build}</dd></div>
            <div data-track="interview"><dt>Interview</dt><dd>{w.interview}</dd></div>
          </dl>
          <div className="plan-week-mid">
            <DaysRow week={w} size="sm" />
            <TrackMix minutes={trackMinutes(plan, w.start, w.end)} compact />
          </div>
          <ul className="plan-week-foot list-plain">
            {project && <li><Link to={{ name: 'project', id: project.id }} className="plan-foot-link"><Icon name="hammer" size={14} />Core {project.number}</Link></li>}
            {steps.total > 0 && <li><Icon name="list" size={14} /><span className="num">{personal ? `${steps.done}/${steps.total}` : steps.total}</span> build steps</li>}
            {res.length > 0 && <li><Icon name="book" size={14} /><span className="num">{personal ? `${resDone}/${res.length}` : res.length}</span> resources</li>}
            {quizN > 0 && <li><Icon name="target" size={14} /><span><span className="num">{quizN}</span>-question quiz</span></li>}
            {flagsNeedAttention && <li className="plan-foot-warn"><Icon name="flag" size={14} />Checkpoint needs attention</li>}
            <li className="plan-foot-open"><Link to={{ name: 'week', week: w.id }} className={buttonClass('ghost', 'sm')}>Open {w.number ? 'week' : 'days'}<Icon name="arrow-right" /></Link></li>
          </ul>
        </article>
        {cps.length > 0 && (
          <ul className="plan-flags list-plain" aria-label={`Checkpoints in ${weekName(w)}`}>
            {cps.map((c) => <li key={c.id}><CheckpointFlag c={c} /></li>)}
          </ul>
        )}
      </div>
    </li>
  );
}
