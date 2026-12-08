// Native checkbox, restyled (.check). Hit area ≥ 24×24 px; colour follows the track (`data-track`).
//
// <Checkbox checked={done} onChange={(on) => …} label="Mark 'Hybrid search' done" hideLabel track="build" />
// <Checkbox checked label="Read the paper" description="50 min · Must" />   visible label + hint line
//
// The label is the accessible name: write it as an action on a named item ("Mark '…' done") when hidden.
import { useId, type ReactNode } from 'react';
import type { Track } from '../lib/plan.ts';

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hideLabel?: boolean;
  description?: ReactNode;
  track?: Track;
  disabled?: boolean;
  size?: 'md' | 'lg';
  className?: string;
};

export function Checkbox({ checked, onChange, label, hideLabel, description, track, disabled, size = 'md', className = '' }: Props) {
  const id = useId();
  return (
    <label className={`checkbox checkbox-${size} ${hideLabel ? 'checkbox-bare' : ''} ${className}`} data-track={track} htmlFor={id}>
      <input id={id} type="checkbox" className="check" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)}
        aria-describedby={description ? `${id}-d` : undefined} />
      <span className={hideLabel ? 'visually-hidden' : 'checkbox-text'}>
        <span className="checkbox-label">{label}</span>
        {description && !hideLabel && <span id={`${id}-d`} className="checkbox-desc">{description}</span>}
      </span>
    </label>
  );
}
