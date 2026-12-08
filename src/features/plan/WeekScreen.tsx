// STUB (foundation): Week page: objectives, why, outcome, days, build steps, resources, quiz entry. The Plan agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function WeekScreen({ week }: { week: string }) {
  const { data } = useHub();
  const w = data.weeks.find((x) => x.id === week);
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={w ? `Days ${w.start}–${w.end}` : ""} title={w ? (w.number ? `Week ${w.number}: ${w.title}` : w.title) : "Week not found"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Week page: objectives, why, outcome, days, build steps, resources, quiz entry.</EmptyState>
    </div>
  );
}
