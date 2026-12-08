// STUB (foundation): Path: the 8 weeks with milestones and your progress overlaid. The Plan agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Card, EmptyState, PageHeader } from '../../ui/index.ts';

export function PlanScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={`${data.meta.days} days · ${data.weeks.filter((w) => w.number).length} weeks`} title={"Plan"} />
      <Card>
      <ol className="list-plain stack-sm">
        {data.weeks.map((w) => (
          <li key={w.id}><Link to={{ name: 'week', week: w.id }}>{w.number ? `Week ${w.number}: ${w.title}` : w.title}</Link> <span className="hint num">days {w.start}–{w.end}</span></li>
        ))}
      </ol>
      </Card>
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Path: the 8 weeks with milestones and your progress overlaid.</EmptyState>
    </div>
  );
}
