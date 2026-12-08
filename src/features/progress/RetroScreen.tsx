// STUB (foundation): Weekly review: look back, reflect, rubric, next week focus. The Progress agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function RetroScreen({ week }: { week: string }) {
  const { data } = useHub();
  const w = data.weeks.find((x) => x.id === week);
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Progress"} title={w ? `Weekly review · ${w.number ? `Week ${w.number}` : w.title}` : "Week not found"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Weekly review: look back, reflect, rubric, next week focus.</EmptyState>
    </div>
  );
}
