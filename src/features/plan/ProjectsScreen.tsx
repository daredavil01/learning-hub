// Plan › Projects: the four core projects with progress, the README template and the background
// (existing projects and idea verdicts, collapsed).
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Icon, ProgressBar } from '../../ui/index.ts';
import { currentDay, isPersonal, pct, projectProgress, weeksLabel } from './model.ts';
import { Background, ReadmeCard } from './projectParts.tsx';
import { PlanNav } from './parts.tsx';

export function ProjectsScreen() {
  const hub = useHub();
  const { data, plan } = hub;
  const personal = isPersonal(hub);
  const cur = currentDay(hub);
  const curProject = cur ? plan.phaseOf(cur).project : undefined;

  return (
    <div className="stack-lg plan">
      <PlanNav />
      <header className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">Plan · {data.projects.length} core projects</p>
          <h1>Projects</h1>
          <p className="lede">{data.copy.projects_intro}</p>
        </div>
      </header>

      <ol className="plan-projects list-plain">
        {data.projects.map((p) => {
          const pr = projectProgress(hub, p);
          const isNow = curProject === p.id;
          return (
            <li key={p.id} className={`card plan-proj ${isNow ? 'is-current' : ''}`}>
              <div className="plan-proj-top">
                <span className="plan-proj-n" aria-hidden="true">{p.number}</span>
                <div className="plan-proj-meta">
                  <p className="eyebrow">Core {p.number} · {weeksLabel(p.weeks)}{isNow && <span className="badge badge-info">Now</span>}</p>
                  <h2 className="plan-proj-title"><Link to={{ name: 'project', id: p.id }} className="plan-stretch">{p.title}</Link></h2>
                </div>
              </div>
              <p className="plan-proj-sum">{p.summary}</p>
              <p className="plan-proj-proves"><span className="eyebrow">Proves</span>{p.proves}</p>
              <dl className="plan-proj-bars">
                <div><dt>Build steps</dt><dd className="num">{personal ? `${pr.steps.done}/${pr.steps.total}` : pr.steps.total}</dd>
                  {personal && <dd className="plan-stat-bar"><ProgressBar value={pct(pr.steps)} label={`Core ${p.number} build steps`} track="build" size="sm" /></dd>}</div>
                <div><dt>Deliverables</dt><dd className="num">{personal ? `${pr.deliverables.done}/${pr.deliverables.total}` : pr.deliverables.total}</dd>
                  {personal && <dd className="plan-stat-bar"><ProgressBar value={pct(pr.deliverables)} label={`Core ${p.number} deliverables`} track="build" size="sm" /></dd>}</div>
                {pr.rubric && <div><dt>Rubric</dt><dd className="num">{personal ? `${pr.rated.length}/${pr.rubric.criteria.length} rated` : `${pr.rubric.criteria.length} criteria`}</dd>
                  {personal && <dd className="plan-stat-bar"><ProgressBar value={pr.rated.length / pr.rubric.criteria.length} label={`Core ${p.number} rubric criteria rated`} size="sm" /></dd>}</div>}
              </dl>
              <span className="plan-proj-go" aria-hidden="true">Open project<Icon name="arrow-right" size={14} /></span>
            </li>
          );
        })}
      </ol>

      <div className="plan-two">
        <ReadmeCard />
        <Background />
      </div>
    </div>
  );
}
