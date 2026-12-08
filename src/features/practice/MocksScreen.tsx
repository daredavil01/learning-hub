// STUB (foundation): Mock interviews. The Practice agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function MocksScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Practice"} title={"Mocks"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Mock interviews.</EmptyState>
    </div>
  );
}
