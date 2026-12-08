// Keyboard shortcut sheet (?): global keys plus every feature's `shortcuts` export.
import { Keys, Sheet, mod } from '../../ui/index.ts';
import { useHub } from '../hub.tsx';
import { allShortcuts } from '../palette/registry.ts';

export function HelpSheet() {
  const { settings, actions } = useHub();
  const list = allShortcuts();
  const scopes = [...new Set(list.map((s) => s.scope))];
  return (
    <Sheet open onClose={() => actions.close()} title="Keyboard shortcuts" side="right"
      description={settings.shortcuts ? 'Single-key shortcuts work when you are not typing in a field.' : 'Single-key shortcuts are off (Settings). ⌘K / Ctrl K still works.'}>
      <div className="stack-lg">
        {scopes.map((scope) => (
          <section key={scope}>
            <h3 className="h4">{scope}</h3>
            <dl className="shortcut-list">
              {list.filter((s) => s.scope === scope).map((s) => (
                <div key={s.label + s.keys.join()} className="shortcut-row">
                  <dt>{s.label}</dt>
                  <dd><Keys keys={s.keys.map((k) => (k === '⌘' ? mod() : k))} sequence={s.sequence} /></dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
