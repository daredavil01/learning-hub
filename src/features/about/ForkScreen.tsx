// STUB (foundation): How to fork: edit roadmap.yaml, deploy, optional Supabase. The About agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function ForkScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Fork"} title={"Make it yours"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">How to fork: edit roadmap.yaml, deploy, optional Supabase.</EmptyState>
    </div>
  );
}
