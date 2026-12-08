// STUB (foundation): Library: searchable resources (filters in the URL), costs, 2026 changes. The Plan agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function LibraryScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Plan"} title={"Library"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Library: searchable resources (filters in the URL), costs, 2026 changes.</EmptyState>
    </div>
  );
}
