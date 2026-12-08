// Page header: eyebrow (mono caps), the page's one <h1>, a lede and optional actions on the right.
// The router focuses this h1 after client-side navigation, so every screen should render one.
//
// <PageHeader eyebrow="Week 3 · Days 15–21" title="RAG core" lede="…" actions={<Button …/>} />
import type { ReactNode } from 'react';

export function PageHeader({ eyebrow, title, lede, actions, children }: { eyebrow?: ReactNode; title: ReactNode; lede?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="page-head-text">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
        {children}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}
