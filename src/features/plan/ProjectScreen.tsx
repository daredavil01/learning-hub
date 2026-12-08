// STUB (foundation): Project page: brief, deliverables, rubric self-ratings, repo/demo/result links. The Plan agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function ProjectScreen({ id }: { id: string }) {
  const { data } = useHub();
  const p = data.projects.find((x) => x.id === id);
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={p ? `Core ${p.number} · weeks ${p.weeks}` : ""} title={p?.title ?? "Project not found"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Project page: brief, deliverables, rubric self-ratings, repo/demo/result links.</EmptyState>
    </div>
  );
}
