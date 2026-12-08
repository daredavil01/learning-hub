// STUB (foundation): Overview: status sentence, streak, heatmap, hours by track, milestones. The Progress agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function ProgressScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Reflect"} title={"Progress"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Overview: status sentence, streak, heatmap, hours by track, milestones.</EmptyState>
    </div>
  );
}
