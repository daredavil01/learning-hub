// 404 (shell-owned).
import { Link } from './router.tsx';
import { EmptyState, PageHeader } from '../ui/index.ts';

export function NotFound() {
  return (
    <div className="stack-lg">
      <PageHeader eyebrow="404" title="Page not found" lede="That page does not exist, or it moved in the v1 redesign." />
      <EmptyState icon="plan" title="Try one of these" action={<Link className="btn btn-primary" to={{ name: 'today' }}>Go to Today</Link>}>
        <p>The <Link to={{ name: 'plan' }}>plan</Link>, the <Link to={{ name: 'library' }}>library</Link>, or press ⌘K to search.</p>
      </EmptyState>
    </div>
  );
}
