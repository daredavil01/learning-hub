// Written empty states (never a blank panel). Sits on the blueprint grid motif.
//
// <EmptyState icon="inbox" title="Nothing logged yet" action={<Button …/>}>One line a day is enough.</EmptyState>
import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon.tsx';

export function EmptyState({ icon = 'inbox', title, children, action, compact }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={`empty bg-grid ${compact ? 'empty-compact' : ''}`}>
      <span className="empty-icon"><Icon name={icon} size={22} /></span>
      <p className="empty-title">{title}</p>
      {children && <div className="empty-body">{children}</div>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}
