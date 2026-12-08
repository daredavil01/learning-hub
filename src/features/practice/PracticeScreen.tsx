// STUB (foundation): Practice overview: due cards, this week’s self-check, stories, DSA, mocks. The Practice agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function PracticeScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Drill"} title={"Practice"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Practice overview: due cards, this week’s self-check, stories, DSA, mocks.</EmptyState>
    </div>
  );
}
