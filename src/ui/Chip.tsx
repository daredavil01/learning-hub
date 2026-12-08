// Chips (pill, track-coloured, with a square "cell" dot) and badges (small mono caps labels).
//
// <Chip track="learn">Learn</Chip>              track colour + dot (text label always present: never colour alone)
// <Chip tone="neutral" | "outline" plain>       neutral grey / outlined; `plain` hides the dot
// <Chip onClick={…} pressed={on}>Filter</Chip>  becomes a toggle <button aria-pressed>
// <Badge tone="success" | "warn" | "danger" | "info" | "signal">Done</Badge>
import type { ReactNode } from 'react';
import type { Track } from '../lib/plan.ts';
import { Icon, type IconName } from './Icon.tsx';

type ChipProps = {
  track?: Track;
  tone?: 'track' | 'neutral' | 'outline';
  plain?: boolean;
  icon?: IconName;
  pressed?: boolean;
  onClick?: () => void;
  title?: string;
  className?: string;
  children: ReactNode;
};

export function Chip({ track, tone = 'track', plain, icon, pressed, onClick, title, className = '', children }: ChipProps) {
  const cls = ['chip', tone !== 'track' && `chip-${tone}`, (plain || icon) && 'chip-plain', className].filter(Boolean).join(' ');
  const body = <>{icon && <Icon name={icon} size={14} />}{children}</>;
  if (onClick) {
    return <button type="button" className={cls} data-track={track} aria-pressed={pressed} onClick={onClick} title={title}>{body}</button>;
  }
  return <span className={cls} data-track={track} title={title}>{body}</span>;
}

export function Badge({ tone, children, className = '' }: { tone?: 'success' | 'warn' | 'danger' | 'info' | 'signal'; children: ReactNode; className?: string }) {
  return <span className={['badge', tone && `badge-${tone}`, className].filter(Boolean).join(' ')}>{children}</span>;
}

/** Track label chip with the right words: Learn / Build / Interview. */
export const TRACK_LABEL: Record<Track, string> = { learn: 'Learn', build: 'Build', interview: 'Interview' };
export function TrackChip({ track, children }: { track: Track; children?: ReactNode }) {
  return <Chip track={track}>{children ?? TRACK_LABEL[track]}</Chip>;
}
