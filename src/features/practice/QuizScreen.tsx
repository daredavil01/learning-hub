// STUB (foundation): Weekly self-check: 70% to pass; missed questions become cards. The Practice agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function QuizScreen({ week }: { week: string }) {
  const { data } = useHub();
  const w = data.weeks.find((x) => x.id === week);
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Practice"} title={w ? `Self-check · ${w.number ? `Week ${w.number}` : w.title}` : "Self-check not found"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Weekly self-check: 70% to pass; missed questions become cards.</EmptyState>
    </div>
  );
}
