// Plan › Week: why, objectives, outcome, days, the three tracks, build steps, project, resources,
// 2026 callouts, quiz entry, weekly review, prev/next. Public pages are the full curriculum.
import { useMemo } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { buttonClass, Checkbox, Icon, ProgressBar, Ring } from '../../ui/index.ts';
import {
  blocksIn, checkpointsIn, currentDay, dayRange, deliverableId, ecosystemByWeek, isPersonal, pct, PRIORITIES, PRIORITY_LABEL,
  resourcesOf, stepId, stepsOf, trackMinutes, weekName, weeksLabel, weekTitle,
} from './model.ts';
import { CheckpointFlag, DaysRow, NotFoundState, PlanNav, ResourceItem, Section, TrackMix } from './parts.tsx';

export function WeekScreen({ week }: { week: string }) {
  const hub = useHub();
  const { data, plan, actions } = hub;
  const ecoMap = useMemo(() => ecosystemByWeek(data), [data]);
  const idx = data.weeks.findIndex((x) => x.id === week);
  const w = data.weeks[idx];
  if (!w) {
    return (
      <div className="stack-lg plan">
        <PlanNav />
        <header className="page-head"><div className="page-head-text"><p className="eyebrow">Plan</p><h1>Week not found</h1></div></header>
        <NotFoundState what={`There is no week "${week}" in this plan.`} back={<Link to={{ name: 'plan' }} className={buttonClass('primary')}>See all weeks</Link>} />
      </div>
    );
  }
  const prev = data.weeks[idx - 1];
  const next = data.weeks[idx + 1];
  const guide = data.week_guides?.[w.id];
  const personal = isPersonal(hub);
  const cur = currentDay(hub);
  const isCur = cur !== null && cur >= w.start && cur <= w.end;
  const blocks = blocksIn(hub, w.start, w.end);
  const steps = w.build_steps ?? [];
  const sDone = stepsOf(hub, w);
  const project = data.projects.find((p) => p.id === w.project);
  const res = resourcesOf(data, w.id);
  const resDone = res.filter((r) => hub.isOn('resource', r.id)).length;
  const cps = checkpointsIn(data, w.start, w.end);
  const eco = ecoMap.get(w.id) ?? [];
  const quizN = data.quizzes.filter((q) => q.week === w.id).length;
  const terms = data.glossary.filter((g) => g.week === w.id);
  const skipped = w.race && hub.settings.skipRace;
  const dates = `${plan.fmtLong(w.start)} – ${plan.fmtLong(w.end)}`;

  return (
    <div className="stack-lg plan plan-weekpage">
      <PlanNav />
      <header className="page-head plan-week-hero">
        <div className="page-head-text">
          <Link to={{ name: 'plan' }} className="plan-back"><Icon name="arrow-left" size={14} />The path</Link>
          <p className="eyebrow">
            {weekName(w)} · {dayRange(w.start, w.end)} · {dates}
            {isCur && <span className="badge badge-signal plan-here">This week · Day {cur}</span>}
          </p>
          <h1>{w.title}</h1>
          {guide && <p className="lede">{guide.why}</p>}
          {skipped && <p className="plan-note"><Icon name="info" size={14} />Race days are off in your settings, so these days belong to {prev ? weekName(prev) : 'the week before'}.</p>}
        </div>
        {personal && blocks.total > 0 && (hub.dayIndex >= w.start || blocks.done > 0) && (
          <div className="plan-week-ring">
            <Ring value={pct(blocks)} size={88} label={`${blocks.done} of ${blocks.total} blocks done this week`}><span className="plan-ring-big">{Math.round(pct(blocks) * 100)}%</span></Ring>
            <span className="subtle num">{blocks.done}/{blocks.total} blocks</span>
          </div>
        )}
      </header>

      <Section title="Days" id="wk-days" aside={<span className="subtle plan-hint">Each day opens in Today</span>}>
        <DaysRow week={w} />
      </Section>

      <div className="plan-week-layout">
        <div className="plan-week-main stack-lg">
          {!w.race && <section aria-labelledby="wk-tracks" className="plan-section">
            <h2 className="visually-hidden" id="wk-tracks">The three tracks</h2>
            <div className="plan-trackcards">
              <div className="plan-trackcard" data-track="learn"><p className="plan-trackcard-k"><span className="plan-dot" />Learn</p><p>{w.learn}</p></div>
              <div className="plan-trackcard" data-track="build"><p className="plan-trackcard-k"><span className="plan-dot" />Build</p><p>{w.build}</p>{w.build_sub && <p className="plan-trackcard-sub">{w.build_sub}</p>}</div>
              <div className="plan-trackcard" data-track="interview"><p className="plan-trackcard-k"><span className="plan-dot" />Interview</p><p>{w.interview}</p>{w.dsa && <p className="plan-trackcard-sub">DSA: {w.dsa}</p>}</div>
            </div>
            <TrackMix minutes={trackMinutes(plan, w.start, w.end)} />
          </section>}

          {guide && (
            <Section title="By the end of the week" id="wk-obj">
              <ol className="plan-objectives list-plain">
                {guide.objectives.map((o, i) => <li key={i}><span className="plan-obj-n num">{String(i + 1).padStart(2, '0')}</span><span>{o}</span></li>)}
              </ol>
              <div className="plan-outcome"><span className="plan-outcome-k"><Icon name="target" size={16} />Outcome</span><p>{guide.outcome}</p></div>
            </Section>
          )}

          {steps.length > 0 && (
            <Section title="Build steps" id="wk-steps" aside={<span className="num subtle">{personal ? `${sDone.done}/${sDone.total} done` : `${steps.length} steps`}</span>}>
              <div className="card plan-steps-card" data-track="build">
                {personal && <ProgressBar value={pct(sDone)} label="Build steps done" track="build" size="sm" />}
                <ol className="plan-steps list-plain">
                  {steps.map((s, i) => {
                    const id = stepId(w.id, i);
                    return (
                      <li key={id}>
                        <Checkbox checked={hub.isOn('task', id)} onChange={() => actions.toggle('task', id)} track="build"
                          label={<><span className="plan-step-n num">{i + 1}</span>{s}</>} />
                      </li>
                    );
                  })}
                </ol>
                {!!w.build_links?.length && (
                  <p className="plan-links"><span className="eyebrow">References</span>
                    {w.build_links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener" className="plan-linkchip">{l.label}<Icon name="arrow-up-right" size={12} /></a>)}
                  </p>
                )}
              </div>
            </Section>
          )}

          {res.length > 0 && (
            <Section title="Resources" id="wk-res"
              aside={<Link to={`/plan/library?week=${w.id}`} className="plan-more">{personal ? `${resDone}/${res.length} done · ` : ''}Open in library<Icon name="arrow-right" size={14} /></Link>}>
              <div className="stack">
                {PRIORITIES.map((p) => {
                  const list = res.filter((r) => r.priority === p);
                  if (!list.length) return null;
                  return (
                    <div key={p} className="card card-pad-sm plan-resgroup">
                      <h3 className="plan-resgroup-h eyebrow">{PRIORITY_LABEL[p]} · {list.length}</h3>
                      <ul className="list-plain">{list.map((r) => <ResourceItem key={r.id} r={r} />)}</ul>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}

          {eco.length > 0 && (
            <Section title="What changed in 2026" id="wk-eco" aside={<Link to="/plan/library?view=changes" className="plan-more">All changes<Icon name="arrow-right" size={14} /></Link>}>
              <ul className="list-plain plan-eco-list">
                {eco.map((e) => (
                  <li key={e.title} className="plan-eco">
                    <span className="plan-eco-k"><Icon name="zap" size={14} />{e.tag} · {e.date}</span>
                    {e.url ? <a href={e.url} target="_blank" rel="noopener" className="plan-eco-t">{e.title}</a> : <span className="plan-eco-t">{e.title}</span>}
                    <span className="muted">{e.meaning}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="plan-week-aside stack">
          {cps.map((c) => <CheckpointFlag key={c.id} c={c} />)}

          {project && (
            <div className="card plan-aside-card" data-track="build">
              <p className="eyebrow">Project · {weeksLabel(project.weeks)}</p>
              <h2 className="h4"><Link to={{ name: 'project', id: project.id }}>Core {project.number}: {project.title}</Link></h2>
              <p className="muted plan-small">{project.summary}</p>
              <ul className="list-plain plan-deliv" aria-label="Deliverables">
                {data.deliverables.map((d, i) => {
                  const id = deliverableId(project.id, i);
                  return <li key={id}><Checkbox checked={hub.isOn('deliverable', id)} onChange={() => actions.toggle('deliverable', id)} label={d} track="build" /></li>;
                })}
              </ul>
              <Link to={{ name: 'project', id: project.id }} className={buttonClass('secondary', 'sm')}>Project page<Icon name="arrow-right" /></Link>
            </div>
          )}

          {(quizN > 0 || w.number) && (
            <div className="card plan-aside-card">
              <p className="eyebrow">Check yourself</p>
              {quizN > 0 && (
                <Link to={{ name: 'quiz', week: w.id }} className="plan-cta">
                  <span className="plan-cta-icon" data-track="interview"><Icon name="target" size={18} /></span>
                  <span><strong>{weekName(w)} quiz</strong><span className="subtle">{quizN} questions · pass at 70%</span></span>
                  <Icon name="chevron-right" size={16} />
                </Link>
              )}
              {w.number && (
                <Link to={{ name: 'retro', week: w.id }} className="plan-cta">
                  <span className="plan-cta-icon" data-track="learn"><Icon name="rotate" size={18} /></span>
                  <span><strong>Weekly review</strong><span className="subtle">Look back, rate, set next week's focus</span></span>
                  <Icon name="chevron-right" size={16} />
                </Link>
              )}
            </div>
          )}

          {terms.length > 0 && (
            <div className="card plan-aside-card">
              <p className="eyebrow">Terms this week · {terms.length}</p>
              <ul className="list-plain plan-terms">
                {terms.map((t) => <li key={t.id}><Link to={`/plan/concepts?view=list&term=${t.id}`} className="plan-term">{t.term}</Link></li>)}
              </ul>
              <Link to="/plan/concepts" className="plan-more">Concept map<Icon name="arrow-right" size={14} /></Link>
            </div>
          )}
        </aside>
      </div>

      <nav className="plan-prevnext" aria-label="Other weeks">
        {prev ? (
          <Link to={{ name: 'week', week: prev.id }} className="plan-pn">
            <span className="eyebrow"><Icon name="arrow-left" size={12} /> Previous</span><span className="plan-pn-t">{weekTitle(prev)}</span>
          </Link>
        ) : <span />}
        {next ? (
          <Link to={{ name: 'week', week: next.id }} className="plan-pn plan-pn-next">
            <span className="eyebrow">Next <Icon name="arrow-right" size={12} /></span><span className="plan-pn-t">{weekTitle(next)}</span>
          </Link>
        ) : <span />}
      </nav>
    </div>
  );
}
