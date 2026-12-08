// STUB (foundation): Concept map and glossary. The Plan agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { EmptyState, PageHeader } from '../../ui/index.ts';

export function ConceptsScreen() {
  const { data } = useHub();
  return (
    <div className="stack-lg">
      <PageHeader eyebrow={"Plan"} title={"Concepts"} />
      <EmptyState icon="sparkles" title="Being rebuilt for v1">Concept map and glossary.</EmptyState>
    </div>
  );
}
