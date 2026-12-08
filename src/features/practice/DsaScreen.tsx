// STUB (foundation): DSA topic counters. The Practice agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function DsaScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Practice"} title={"DSA"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">DSA topic counters.</EmptyState>
    </div>
  );
}
