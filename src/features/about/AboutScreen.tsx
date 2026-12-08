// STUB (foundation): What the plan is, the creator, licences. The About agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function AboutScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={data.meta.title} title={"About"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">What the plan is, the creator, licences.</EmptyState>
    </div>
  );
}
