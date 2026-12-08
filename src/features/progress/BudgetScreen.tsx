// STUB (foundation): Spend log against the monthly cap. The Progress agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function BudgetScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Progress"} title={"Budget"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Spend log against the monthly cap.</EmptyState>
    </div>
  );
}
