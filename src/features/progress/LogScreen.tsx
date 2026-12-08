// STUB (foundation): Log timeline of captures and weekly notes. The Progress agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function LogScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Progress"} title={"Log"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Log timeline of captures and weekly notes.</EmptyState>
    </div>
  );
}
