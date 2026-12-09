// DSA topic counters: `dsa:{topicId}` number rows (setDsa; 0 removes), read with dsaCount.
import { useHub } from '../../app/hub.tsx';
import { dsaCount } from '../../lib/store.ts';
import { Badge, Button, Card, PageHeader, ProgressBar } from '../../ui/index.ts';
import { PracticeNav } from './shared.tsx';

export function dsaTotals(hub: ReturnType<typeof useHub>) {
  const target = hub.data.dsa.reduce((a, t) => a + t.target, 0);
  const done = hub.data.dsa.reduce((a, t) => a + Math.min(t.target, dsaCount(hub.get('dsa', t.id))), 0);
  return { target, done };
}

export function DsaScreen() {
  const hub = useHub();
  const { target, done } = dsaTotals(hub);
  const week = hub.plan.phaseOf(hub.today);
  const parts = (week?.dsa ?? '').toLowerCase().split(/\s+and\s+|,\s*/).filter(Boolean);
  const focus = (label: string) => parts.some((p) => label.toLowerCase().includes(p));
  const step = (id: string, max: number, delta: number) => {
    const n = Math.max(0, Math.min(max * 2, dsaCount(hub.get('dsa', id)) + delta));
    hub.actions.setDsa(id, n);
  };

  return (
    <div className="stack-lg pr-page">
      <PracticeNav />
      <PageHeader eyebrow="Practice · Coding rounds" title="DSA" lede={hub.data.copy.dsa_note}
        actions={<p className="pr-dsa-total"><span className="num pr-dsa-big">{done}</span><span className="num subtle"> / {target}</span><span className="subtle"> problems</span></p>} />
      <ProgressBar value={done / target} label={`${done} of ${target} problems solved`} size="lg" track="interview" />
      {week?.dsa && <p className="muted">This week ({week.short}): <strong>{week.dsa}</strong>.</p>}
      <ul className="pr-dsa list-plain">
        {hub.data.dsa.map((t) => {
          const n = dsaCount(hub.get('dsa', t.id));
          const full = n >= t.target;
          return (
            <li key={t.id}>
              <Card pad="sm" className={`pr-dsa-row ${full ? 'is-full' : ''} ${focus(t.label) ? 'is-focus' : ''}`} track="interview">
                <div className="pr-dsa-name">
                  <span className="pr-dsa-label">{t.label}</span>
                  {focus(t.label) && <Badge tone="signal">This week</Badge>}
                  {full && <Badge tone="success">Target met</Badge>}
                </div>
                <ProgressBar value={n / t.target} label={`${t.label}: ${n} of ${t.target}`} size="sm" track="interview" className="pr-dsa-bar" />
                <div className="pr-counter" role="group" aria-label={t.label}>
                  <Button size="sm" icon="minus" label={`${t.label}: one fewer`} onClick={() => step(t.id, t.target, -1)} disabled={n === 0} />
                  <output className="num pr-counter-n" aria-live="polite" aria-label={`${t.label}: ${n} of ${t.target}`}>{n}<span className="subtle">/{t.target}</span></output>
                  <Button size="sm" icon="plus" label={`${t.label}: one more`} onClick={() => step(t.id, t.target, 1)} />
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
