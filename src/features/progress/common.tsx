// Shared bits for the Progress screens: the sub-navigation and the model hook (real or sample data).
import { useMemo } from 'react';
import { useHub } from '../../app/hub.tsx';
import { SubNav } from '../../app/router.tsx';
import { progressModel } from './model.ts';
import { sampleProgress } from './sample.ts';

export function ProgressNav() {
  return (
    <SubNav label="Progress" items={[
      { to: { name: 'progress' }, label: 'Overview' },
      { to: { name: 'log' }, label: 'Log' },
      { to: { name: 'budget' }, label: 'Budget' },
    ]} />
  );
}

/** The progress model over the learner's items, or over sample data in public mode. */
export function useProgress() {
  const { data, plan, items, now, mode } = useHub();
  const sample = mode === 'public';
  const src = useMemo(() => (sample ? sampleProgress(data, plan) : { items, now }), [sample, data, plan, items, now]);
  const model = useMemo(() => progressModel({ data, plan, items: src.items, now: src.now }), [data, plan, src]);
  return { model, sample, items: src.items };
}

export const fmtDate = (iso: string | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  iso ? new Intl.DateTimeFormat('en-GB', opts).format(new Date(iso)) : '';
