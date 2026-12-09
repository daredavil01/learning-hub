// Plan › Project: brief, your links (inline editing), build steps from every week of the project,
// deliverables, rubric self-assessment, README checklist and background.
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { buttonClass, Checkbox, Icon, ProgressBar } from '../../ui/index.ts';
import { currentDay, deliverableId, isPersonal, pct, projectProgress, stepId, stepsOf, weekName, weeksLabel } from './model.ts';
import { NotFoundState, PlanNav, Section } from './parts.tsx';
import { Background, ProjectField, ReadmeCard, RubricGrid } from './projectParts.tsx';

export function ProjectScreen({ id }: { id: string }) {
  const hub = useHub();
  const { data, actions } = hub;
  const idx = data.projects.findIndex((x) => x.id === id);
  const p = data.projects[idx];
  if (!p) {
    return (
      <div className="stack-lg plan">
        <PlanNav />
        <header className="page-head"><div className="page-head-text"><p className="eyebrow">Projects</p><h1>Project not found</h1></div></header>
        <NotFoundState what={`There is no project "${id}" in this plan.`} back={<Link to={{ name: 'projects' }} className={buttonClass('primary')}>All projects</Link>} />
      </div>
    );
  }
  const personal = isPersonal(hub);
  const pr = projectProgress(hub, p);
  const cur = currentDay(hub);
  const openWeek = pr.weeks.find((w) => cur !== null && cur >= w.start && cur <= w.end)?.id
    ?? pr.weeks.find((w) => stepsOf(hub, w).done < stepsOf(hub, w).total)?.id ?? pr.weeks[0]?.id;
  const prev = data.projects[idx - 1], next = data.projects[idx + 1];

  return (
    <div className="stack-lg plan">
      <PlanNav />
      <header className="page-head plan-proj-hero">
        <div className="page-head-text">
          <Link to={{ name: 'projects' }} className="plan-back"><Icon name="arrow-left" size={14} />All projects</Link>
          <p className="eyebrow">Core {p.number} · {weeksLabel(p.weeks)}</p>
          <h1>{p.title}</h1>
          <p className="lede">{p.summary}</p>
        </div>
        <span className="plan-proj-bign" aria-hidden="true">{p.number}</span>
      </header>

      <div className="plan-proj-facts">
        <div className="plan-fact"><span className="eyebrow">Proves</span><p>{p.proves}</p></div>
        <div className="plan-fact"><span className="eyebrow">Study first</span><p>{p.study}</p></div>
        <dl className="plan-fact plan-fact-nums">
          <div><dt>Steps</dt><dd className="num">{personal ? `${pr.steps.done}/` : ''}{pr.steps.total}</dd></div>
          <div><dt>Deliverables</dt><dd className="num">{personal ? `${pr.deliverables.done}/` : ''}{pr.deliverables.total}</dd></div>
          {pr.rubric && <div><dt>Rated</dt><dd className="num">{personal ? `${pr.rated.length}/` : ''}{pr.rubric.criteria.length}</dd></div>}
        </dl>
      </div>

      <div className="plan-week-layout">
        <div className="stack-lg">
          <Section title="Your links" id="pj-links" aside={<span className="subtle plan-hint">Used in your README and STAR stories</span>}>
            <div className="card card-pad-sm plan-fields">
              <ProjectField projectId={p.id} field="repo" />
              <ProjectField projectId={p.id} field="demo" />
              <ProjectField projectId={p.id} field="result" />
            </div>
          </Section>

          {pr.weeks.length > 0 && (
            <Section title="Build steps" id="pj-steps" aside={<span className="num subtle">{personal ? `${pr.steps.done}/${pr.steps.total} done` : `${pr.steps.total} steps over ${pr.weeks.length} week${pr.weeks.length > 1 ? 's' : ''}`}</span>}>
              <div className="stack-sm">
                {pr.weeks.map((w) => {
                  const s = stepsOf(hub, w);
                  return (
                    <details key={w.id} className="card card-pad-sm plan-stepweek" open={w.id === openWeek} data-track="build">
                      <summary>
                        <span className="plan-stepweek-t"><span className="eyebrow">{weekName(w)}</span><span>{w.title}</span></span>
                        <span className="num subtle">{personal ? `${s.done}/${s.total}` : s.total}</span>
                        <Icon name="chevron-down" size={18} />
                      </summary>
                      {personal && <ProgressBar value={pct(s)} label={`${weekName(w)} build steps`} track="build" size="sm" />}
                      <ol className="plan-steps list-plain">
                        {(w.build_steps ?? []).map((step, i) => {
                          const sid = stepId(w.id, i);
                          return <li key={sid}><Checkbox checked={hub.isOn('task', sid)} onChange={() => actions.toggle('task', sid)} track="build" label={<><span className="plan-step-n num">{i + 1}</span>{step}</>} /></li>;
                        })}
                      </ol>
                      <Link to={{ name: 'week', week: w.id }} className="plan-more">Open {weekName(w).toLowerCase()}<Icon name="arrow-right" size={14} /></Link>
                    </details>
                  );
                })}
              </div>
            </Section>
          )}

          {pr.rubric && (
            <Section title="Rubric self-assessment" id="pj-rubric" aside={<span className="subtle plan-hint">Pick the level that is true today</span>}>
              <RubricGrid rubric={pr.rubric} />
            </Section>
          )}
        </div>

        <aside className="plan-week-aside stack">
          <div className="card plan-aside-card" data-track="build">
            <p className="eyebrow">Deliverables · {personal ? `${pr.deliverables.done}/` : ''}{pr.deliverables.total}</p>
            <ul className="list-plain plan-deliv">
              {data.deliverables.map((d, i) => {
                const did = deliverableId(p.id, i);
                return <li key={did}><Checkbox checked={hub.isOn('deliverable', did)} onChange={() => actions.toggle('deliverable', did)} label={d} track="build" /></li>;
              })}
            </ul>
          </div>
          <ReadmeCard project={p} />
          <Background project={p} />
        </aside>
      </div>

      <nav className="plan-prevnext" aria-label="Other projects">
        {prev ? <Link to={{ name: 'project', id: prev.id }} className="plan-pn"><span className="eyebrow"><Icon name="arrow-left" size={12} /> Core {prev.number}</span><span className="plan-pn-t">{prev.title}</span></Link> : <span />}
        {next ? <Link to={{ name: 'project', id: next.id }} className="plan-pn plan-pn-next"><span className="eyebrow">Core {next.number} <Icon name="arrow-right" size={12} /></span><span className="plan-pn-t">{next.title}</span></Link> : <span />}
      </nav>
    </div>
  );
}
