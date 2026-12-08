// STUB (foundation): onboarding after "Try it free". The shell opens it when overlay === 'onboarding'.
// The Landing agent replaces this with the 3-step flow (start date, hours per day, race) from spec §5.
// Contract: call onDone() when finished or skipped; this stub writes setting:onboarded and setting:start_date.
import { useHub } from '../../app/hub.tsx';
import { toIso } from '../../lib/plan.ts';
import { Button, Dialog } from '../../ui/index.ts';

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { actions } = useHub();
  const finish = (start?: string) => {
    if (start) actions.setSetting('start_date', start);
    actions.setSetting('onboarded', true);
    onDone();
    actions.navigate({ name: 'today' });
  };
  return (
    <Dialog open onClose={() => finish()} title="When do you start?" description="Day 1 of the plan. You can change it any time in Settings."
      footer={<Button variant="ghost" onClick={() => finish()}>Skip</Button>}>
      <div className="stack-sm">
        <Button variant="primary" onClick={() => finish(toIso(new Date()))}>Start today</Button>
      </div>
    </Dialog>
  );
}
