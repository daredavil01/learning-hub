// STUB (foundation): Projects: the four core projects, deliverables and rubrics. The Plan agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Card, EmptyState, PageHeader } from '../../ui/index.ts';

export function ProjectsScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Plan"} title={"Projects"} />
      <Card>
      <ul className="list-plain stack-sm">
        {data.projects.map((p) => <li key={p.id}><Link to={{ name: 'project', id: p.id }}>{p.title}</Link></li>)}
      </ul>
      </Card>
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Projects: the four core projects, deliverables and rubrics.</EmptyState>
    </div>
  );
}
