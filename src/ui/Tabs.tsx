// ARIA tabs for in-page panels (arrow keys move, Home/End, automatic activation).
// For sub-navigation between pages (Plan: Path / Projects / Library) use <SubNav> from src/app/router.tsx.
//
// <Tabs label="Library view" value={tab} onChange={setTab}
//   tabs={[{ id: 'all', label: 'All' }, { id: 'changes', label: '2026 changes', count: 10 }]}>
//   {(id) => <Panel for={id} />}
// </Tabs>
import { useId, useRef, type ReactNode } from 'react';

type Tab = { id: string; label: ReactNode; count?: number };

export function Tabs({ tabs, value, onChange, label, children, className = '' }: { tabs: Tab[]; value: string; onChange: (id: string) => void; label: string; children?: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value);
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const t = tabs[(next + tabs.length) % tabs.length];
    onChange(t.id);
    list.current?.querySelector<HTMLElement>(`[data-tab="${t.id}"]`)?.focus();
  };
  return (
    <div className={`tabs ${className}`}>
      <div ref={list} role="tablist" aria-label={label} className="tabs-list" onKeyDown={onKey}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" data-tab={t.id} id={`${id}-${t.id}`} aria-selected={t.id === value}
            aria-controls={`${id}-p`} tabIndex={t.id === value ? 0 : -1} className="tab" onClick={() => onChange(t.id)}>
            {t.label}
            {t.count != null && <span className="tab-count num">{t.count}</span>}
          </button>
        ))}
      </div>
      {children && (
        <div role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-${value}`} className="tabs-panel" tabIndex={0}>
          {children(value)}
        </div>
      )}
    </div>
  );
}
