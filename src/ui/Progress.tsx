// Progress visuals. Values are 0…1. Colour follows --track (wrap in data-track or pass `track`).
//
// <ProgressBar value={0.4} label="Week 3: 40% done" />                  8px pill, role="progressbar"
// <ProgressBar value={x} segments={8} track="build" label=… />          drafted segments (e.g. 8 weeks)
// <Ring value={0.62} size={44} label="62% of blocks done">62%</Ring>    ring with centred content
import type { CSSProperties, ReactNode } from 'react';
import type { Track } from '../lib/plan.ts';

const clamp = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

export function ProgressBar({ value, label, track, segments, size = 'md', className = '' }: { value: number; label: string; track?: Track; segments?: number; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const v = clamp(value);
  const style = { '--value': `${v * 100}%`, ...(segments ? { '--segments': segments } : {}) } as CSSProperties;
  return (
    <div className={`progress progress-${size} ${segments ? 'progress-segmented' : ''} ${className}`} data-track={track} role="progressbar"
      aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} style={style}>
      <span />
    </div>
  );
}

export function Ring({ value, size = 44, stroke, label, track, children, className = '' }: { value: number; size?: number; stroke?: number; label: string; track?: Track; children?: ReactNode; className?: string }) {
  const v = clamp(value);
  return (
    <span className={`ring-wrap ${className}`} data-track={track} role="img" aria-label={label} style={{ width: size, height: size }}>
      <svg className="ring" viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" style={{ '--value': v, '--ring-stroke': stroke ?? (size >= 44 ? 4 : 3.2) } as CSSProperties}>
        <circle className="ring-track" cx="18" cy="18" r="15.9155" />
        <circle className="ring-value" cx="18" cy="18" r="15.9155" />
      </svg>
      {children != null && <span className="ring-center num" aria-hidden="true">{children}</span>}
    </span>
  );
}
