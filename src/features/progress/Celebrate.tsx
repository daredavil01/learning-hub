// Milestone celebration host, mounted once by the shell. After progress has loaded (never during the load),
// it evaluates every milestone (roadmap `milestones` + the generic ladder in src/lib/milestones.ts), records
// new ones as `milestone:{id}` → { at } once, and celebrates: at most one dialog (big ones) plus up to three
// toasts. The first run for a learner (`setting:milestones_init` absent) records what is already earned
// silently. settings.celebrate: on = dialog + confetti · quiet = dialog, no confetti · off = toasts only.
// Confetti is skipped under prefers-reduced-motion.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Button, Dialog, Icon, LogoMark, type IconName } from '../../ui/index.ts';
import { stamp, type Kind } from '../../lib/store.ts';
import { toCelebrate, type Milestone } from '../../lib/milestones.ts';
import { progressModel } from './model.ts';

const familyIcon = (id: string): IconName =>
  id.startsWith('streak') ? 'flame' : id.startsWith('hours') ? 'clock' : id.startsWith('week') ? 'calendar'
    : id.startsWith('quiz') ? 'check-circle' : id.startsWith('project') || id.endsWith('shipped') ? 'hammer'
      : id.startsWith('cp-') || id === 'hub-live' || id === 'eval-baseline' ? 'flag' : 'trophy';

export function Celebrate() {
  const hub = useHub();
  const { data, plan, items, now, ready, mode, settings } = hub;
  const [dialog, setDialog] = useState<(Milestone & { context?: string }) | null>(null);
  const handled = useRef(new Set<string>());
  const prevMode = useRef(mode);
  const pendingToasts = useRef<(() => void) | null>(null);

  // Switching storage (demo ↔ account) starts over: the new item map has its own records.
  if (prevMode.current !== mode) { prevMode.current = mode; handled.current.clear(); }

  const model = useMemo(() => (mode === 'public' || !ready ? null : progressModel({ data, plan, items, now })), [mode, ready, data, plan, items, now]);

  useEffect(() => {
    if (!model) return;
    const recorded = new Set([...Object.keys(items).filter((k) => k.startsWith('milestone:')).map((k) => k.slice(10)), ...handled.current]);
    const initialised = !!items['setting:milestones_init'];
    const r = toCelebrate(model.nowMet, recorded, initialised);
    if (!r.record.length && initialised) return;
    for (const m of r.record) handled.current.add(m.id);
    // Silent backfill is marked, so Progress does not show today's date as the day it was earned.
    const rows: [Kind, string, unknown][] = r.record.map((m) => ['milestone', m.id, initialised ? stamp() : stamp({ backfill: true })]);
    if (!initialised) rows.push(['setting', 'milestones_init', stamp()]);
    hub.actions.setMany(rows);
    if (!initialised) return;

    const big = settings.celebrate === 'off' ? undefined : r.dialog;
    const toasts = settings.celebrate === 'off' && r.dialog ? [r.dialog, ...r.toasts].slice(0, 3) : r.toasts;
    if (big) {
      const rm = data.milestones.find((x) => x.id === big.id);
      setDialog({ ...big, context: rm?.condition ?? contextFor(big, model) });
      if (settings.celebrate === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(confetti, 80);
    }
    // Toasts would sit under the modal's backdrop, so they wait until the dialog closes.
    const show = () => { for (const t of toasts) hub.actions.toast(`Milestone: ${t.title}`, { tone: 'success', action: { label: 'See all', run: () => hub.actions.navigate({ name: 'progress' }) } }); };
    if (big) pendingToasts.current = show; else show();
  }, [model]);

  if (!dialog) return null;
  const close = () => {
    setDialog(null);
    const t = pendingToasts.current;
    pendingToasts.current = null;
    if (t) setTimeout(t, 250);
  };
  return (
    <Dialog open onClose={close} size="sm" title={dialog.title} hideTitle className="prog-cele" initialFocus=".prog-cele-go">
      <div className="prog-cele-body">
        <div className="prog-cele-badge" aria-hidden="true">
          <LogoMark size={56} />
          <span className="prog-cele-family"><Icon name={familyIcon(dialog.id)} size={22} /></span>
        </div>
        <p className="eyebrow">Milestone</p>
        <h2 className="prog-cele-title">{dialog.title}</h2>
        {dialog.context && <p className="muted">{dialog.context}</p>}
        <div className="prog-cele-actions">
          <Button onClick={() => { close(); hub.actions.navigate('/progress?share=1'); }} icon="share">Share card</Button>
          <Button variant="primary" onClick={close} className="prog-cele-go">Keep going</Button>
        </div>
      </div>
    </Dialog>
  );
}

function contextFor(m: Milestone, model: ReturnType<typeof progressModel>): string | undefined {
  if (m.id.startsWith('week-')) return `Day ${model.today} of ${model.days}. Every block of the week resolved and most of them done.`;
  if (m.id === 'halfway') return `${model.blocksDone} blocks and ${Math.round(model.hoursTotal)} hours so far.`;
  if (m.id.startsWith('cp-')) return `Checkpoint ${model.cpDone} of ${model.checkpoints.length}.`;
  return undefined;
}

// ~60 lines of confetti: one fixed canvas, 120 particles, gravity + drag, 1.6 s, token colours, then removed.
function confetti() {
  const canvas = document.createElement('canvas');
  canvas.className = 'prog-confetti';
  canvas.setAttribute('aria-hidden', 'true');
  // A manual popover sits in the top layer above the (modal) milestone dialog opened just before it.
  canvas.setAttribute('popover', 'manual');
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  document.body.append(canvas);
  try { canvas.showPopover(); } catch { /* no popover support: plain fixed canvas */ }
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  ctx.scale(dpr, dpr);
  // Resolve light-dark() token colours through a probe element.
  const probe = document.createElement('span');
  document.body.append(probe);
  const colors = ['--c-learn', '--c-build', '--c-interview', '--c-brand', '--c-volt'].map((v) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; });
  probe.remove();
  const W = innerWidth, H = innerHeight;
  const parts = Array.from({ length: 120 }, (_, i) => {
    const fromLeft = i % 2 === 0;
    const a = (fromLeft ? -1 : -Math.PI) + (fromLeft ? 1 : -1) * (Math.random() * 0.7 + 0.25);
    const sp = 9 + Math.random() * 9;
    return { x: fromLeft ? 0 : W, y: H * 0.7, vx: Math.cos(a) * sp * (fromLeft ? 1 : 1), vy: Math.sin(a) * sp - 4 * Math.random(), r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 5, h: 8 + Math.random() * 6, c: colors[i % colors.length] };
  });
  const start = performance.now();
  const frame = (t: number) => {
    const k = (t - start) / 1600;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.38; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
      ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
      ctx.restore();
    }
    if (k < 1) requestAnimationFrame(frame); else canvas.remove();
  };
  requestAnimationFrame(frame);
}
