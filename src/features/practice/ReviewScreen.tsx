// STUB (foundation): FSRS review queue (questions, concepts, stories). The Practice agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function ReviewScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Practice"} title={"Review"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">FSRS review queue (questions, concepts, stories).</EmptyState>
    </div>
  );
}
