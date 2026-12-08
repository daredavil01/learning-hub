// STUB (foundation): Landing (signed out only). The Landing agent replaces this.
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Button, DayGrid, TRACK_LABEL, Card, Chip, type DayCell } from '../../ui/index.ts';

export function LandingScreen() {
  const { data, plan, actions } = useHub();
  const cpDays = new Set(data.checkpoints.map((c) => c.day));
  const cells: DayCell[] = Array.from({ length: plan.days }, (_, i) => {
    const d = i + 1;
    return { day: d, level: (d < 18 ? ((d * 7) % 4) + 1 : 0) as DayCell['level'], state: d === 18 ? 'today' : d > 18 ? 'future' : undefined, checkpoint: cpDays.has(d), label: `Day ${d}` };
  });
  return (
    <div className="stack-xl">
      <section className="landing-hero bg-grid">
        <div className="landing-hero-text">
          <p className="eyebrow">FIG. 1 — {plan.days} days · {data.weeks.filter((w) => w.number).length} weeks · 3 tracks</p>
          <h1 className="hero-title">{data.meta.title}</h1>
          <p className="lede">{data.about.intro}</p>
          <div className="row">
            <Button variant="signal" size="lg" iconEnd="arrow-right" onClick={() => actions.startDemo({ onboarding: true })}>Try it free</Button>
            <Link className="btn btn-secondary btn-lg" to={{ name: 'plan' }}>See the plan</Link>
          </div>
          <p className="hint">No account needed. Progress saves in this browser until you sign in.</p>
        </div>
        <DayGrid cells={cells} startDow={plan.dowOf(1)} size="lg" label="Sample progress across the 60 days" weekdays />
      </section>
      <section className="grid-3">
        {(['learn', 'build', 'interview'] as const).map((t) => (
          <Card key={t} track={t}>
            <Chip track={t}>{TRACK_LABEL[t]}</Chip>
            <p style={{ marginTop: 12 }}>{data.about.tracks[t]}</p>
            <p className="muted"><span className="num">{data.meta.hours[t]}</span> hours</p>
          </Card>
        ))}
      </section>
    </div>
  );
}
