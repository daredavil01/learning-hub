// A week's build details: tickable steps (`task:build-{weekId}-{i}`), the core project with its
// deliverables (`deliverable:{projectId}-{i}`) and references. Used in the build drawer and in Focus mode.
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Checkbox, Icon, ProgressBar } from '../../ui/index.ts';
import type { Week } from '../../lib/roadmap.ts';

export const stepId = (week: string, i: number) => `build-${week}-${i}`;
export const hasBuildDetails = (w: Week) => !!(w.build_steps?.length || w.project || w.build_links?.length);

export function BuildDetails({ week, compact }: { week: Week; compact?: boolean }) {
  const { data, isOn, actions } = useHub();
  const steps = week.build_steps ?? [];
  const project = week.project ? data.projects.find((p) => p.id === week.project) : undefined;
  const done = steps.filter((_, i) => isOn('task', stepId(week.id, i))).length;
  const delivered = project ? data.deliverables.filter((_, i) => isOn('deliverable', `${project.id}-${i}`)).length : 0;

  return (
    <div className="today-build" data-track="build">
      {steps.length > 0 && (
        <section className="today-build-sec" aria-label={`Build steps${week.number ? `, week ${week.number}` : ''}`}>
          <div className="today-build-head">
            <span className="today-label">Build steps{week.number ? ` · W${week.number}` : ''}</span>
            <span className="num muted">{done}/{steps.length}</span>
          </div>
          <ProgressBar value={done / steps.length} size="sm" track="build" label={`${done} of ${steps.length} build steps done`} />
          <ol className="list-plain today-steps">
            {steps.map((s, i) => {
              const id = stepId(week.id, i);
              return (
                <li key={id}>
                  <Checkbox checked={isOn('task', id)} onChange={(on) => actions.toggle('task', id, on)} track="build"
                    label={<><span className="today-step-n num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{s}</>} />
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {project && !compact && (
        <section className="today-build-sec" aria-label={`Project: Core ${project.number}`}>
          <div className="today-build-head">
            <span className="today-label">Core {project.number} · {project.title}</span>
            <span className="num muted">{delivered}/{data.deliverables.length}</span>
          </div>
          <p className="today-build-sum">{project.summary}</p>
          <div className="today-chips" role="group" aria-label="Deliverables">
            {data.deliverables.map((d, i) => {
              const id = `${project.id}-${i}`;
              const on = isOn('deliverable', id);
              return (
                <button key={id} type="button" className="chip today-deliv" aria-pressed={on} onClick={() => actions.toggle('deliverable', id, !on)}>
                  {on && <Icon name="check" size={13} />}{d}
                </button>
              );
            })}
          </div>
          <Link className="link-btn today-more" to={{ name: 'project', id: project.id }}>Open project <Icon name="arrow-right" size={14} /></Link>
        </section>
      )}
      {!!week.build_links?.length && (
        <section className="today-build-sec" aria-label="References">
          <span className="today-label">References</span>
          <ul className="list-plain today-chips">
            {week.build_links.map((l) => (
              <li key={l.url}><a className="chip chip-outline chip-plain today-ref" href={l.url} target="_blank" rel="noopener">{l.label}<Icon name="arrow-up-right" size={12} /></a></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
