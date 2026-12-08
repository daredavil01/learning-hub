// STUB (foundation): STAR story bank with inline editor. The Practice agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function StoriesScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Practice"} title={"STAR stories"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">STAR story bank with inline editor.</EmptyState>
    </div>
  );
}
