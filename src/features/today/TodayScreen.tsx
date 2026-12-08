// STUB (foundation): Today. The Today feature agent replaces this. See docs/redesign/handoff.md › Today.
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Button, Icon, Card, Checkbox, Chip, EmptyState, PageHeader, ProgressBar, TRACK_LABEL } from '../../ui/index.ts';
import { fmtMin } from '../../lib/plan.ts';

export function TodayScreen({ day: routeDay }: { day?: number }) {
  const { plan, today, status, isOn, dayDone, actions } = useHub();
  const day = Math.max(1, Math.min(plan.days, routeDay ?? today));
  const phase = plan.phaseOf(day);
  const tasks = plan.tasksByDay[day];
  const done = dayDone(day);
  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow={<>Day {day} of {plan.days} · {plan.fmtLong(day)}</>}
        title={day === today && status === 'during' ? 'Today' : `Day ${day}`}
        lede={plan.label(phase)}
        actions={
          <div className="row">
            <Link className="btn btn-secondary btn-icon" aria-label="Previous day" to={{ name: 'today', day: Math.max(1, day - 1) }}><Icon name="chevron-left" /></Link>
            <Link className="btn btn-secondary btn-icon" aria-label="Next day" to={{ name: 'today', day: Math.min(plan.days, day + 1) }}><Icon name="chevron-right" /></Link>
          </div>
        }
      />
      {tasks.length ? (
        <Card>
          <div className="row-between">
            <h2 className="h3">Blocks</h2>
            <span className="num muted">{done} / {tasks.length}</span>
          </div>
          <ProgressBar value={done / tasks.length} label={`${done} of ${tasks.length} blocks done`} />
          <ul className="list-plain stack-sm" style={{ marginTop: 16 }}>
            {tasks.map((t) => (
              <li key={t.id} className="row" data-track={t.hours}>
                <Checkbox checked={isOn('task', t.id)} onChange={(on) => actions.toggle('task', t.id, on)} track={t.hours}
                  label={t.title} description={`${fmtMin(t.min)}${t.sub ? ` · ${t.sub}` : ''}`} />
                <Chip track={t.hours}>{t.kind === 'capture' ? 'Capture' : TRACK_LABEL[t.hours]}</Chip>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState icon="footprints" title={plan.isRaceDay(day) ? 'Race day' : 'Rest day'}>No blocks today.</EmptyState>
      )}
      <div className="row">
        <Button icon="plus" onClick={() => actions.openCapture()}>Capture</Button>
      </div>
    </div>
  );
}
