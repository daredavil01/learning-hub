// Progress › Budget: spend this month against the monthly cap, add entries (validated, with a message),
// remove one (with Undo; spend is append-only, so a correction is remove + add), the cost table and risks.
import { useMemo, useState, type FormEvent } from 'react';
import { useHub } from '../../app/hub.tsx';
import { Button, Card, EmptyState, Icon, Kbd, PageHeader, ProgressBar } from '../../ui/index.ts';
import { money } from '../../lib/plan.ts';
import { ProgressNav, fmtDate } from './common.tsx';
import { spendEntries, type SpendEntry } from './model.ts';
import { dayKey } from '../../lib/activity.ts';
import { toIso } from '../../lib/plan.ts';

export function BudgetScreen() {
  const hub = useHub();
  const { data, items, actions, plan, now, today } = hub;
  const cap = data.meta.budget_cap_usd;
  const providers = data.copy.budget_providers;
  const [prov, setProv] = useState(providers[0]);
  const [amt, setAmt] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const entries = useMemo(() => spendEntries(items), [items]);
  const monthOf = (e: SpendEntry) => (e.at ? dayKey(e.at) : toIso(plan.dateOf(e.day || 1))).slice(0, 7);
  const thisMonth = dayKey(now).slice(0, 7);
  const monthLabel = (k: string) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date(`${k}-15T12:00:00`));
  const groups = useMemo(() => {
    const g = new Map<string, SpendEntry[]>();
    for (const e of entries) g.set(monthOf(e), [...(g.get(monthOf(e)) ?? []), e]);
    return [...g].sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries, plan]);
  const spent = (groups.find(([k]) => k === thisMonth)?.[1] ?? []).reduce((a, e) => a + e.amt, 0);
  const total = entries.reduce((a, e) => a + e.amt, 0);
  const ratio = spent / cap;
  const byProv = providers.map((p) => [p, entries.filter((e) => monthOf(e) === thisMonth && e.prov === p).reduce((a, e) => a + e.amt, 0)] as const).filter(([, v]) => v > 0);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const n = Number.parseFloat(amt.replace(/[$,\s]/g, ''));
    if (!amt.trim()) return setErr('Enter an amount in dollars, for example 2.40.');
    if (!Number.isFinite(n) || n <= 0) return setErr('The amount must be a number above zero, for example 2.40.');
    if (n >= 10_000) return setErr('That looks too big for one entry. Check the amount.');
    setErr('');
    const id = actions.addSpend({ prov, amt: n, note, day: today });
    setAmt(''); setNote('');
    actions.toast(`Logged ${money(n)} · ${prov}`, { tone: 'success', action: { label: 'Undo', run: () => actions.remove('spend', id) } });
  };
  const remove = (e: SpendEntry) => {
    const v = items[`spend:${e.id}`];
    actions.remove('spend', e.id);
    actions.toast(`Removed ${money(e.amt)} · ${e.prov}`, { action: { label: 'Undo', run: () => actions.set('spend', e.id, v) } });
  };

  return (
    <div className="stack-lg prog">
      <PageHeader eyebrow="Progress" title="Budget" lede={data.copy.budget_intro} />
      <ProgressNav />
      <div className="prog-budget">
        <div className="stack-lg">
          <Card as="section" aria-labelledby="prog-month-h" className="stack">
            <h2 id="prog-month-h" className="eyebrow">{monthLabel(thisMonth)}</h2>
            <div className="prog-money">
              <span className="num prog-big">{money(spent)}</span>
              <span className="muted">of {money(cap)} cap</span>
            </div>
            <ProgressBar size="lg" value={ratio} label={`${money(spent)} of ${money(cap)} this month`} className={ratio >= 0.8 ? 'prog-bar-warn' : ''} />
            <p className={`small ${ratio >= 0.8 ? 'prog-warn' : 'muted'}`}>
              {ratio >= 1 ? <><Icon name="alert" /> Over the cap by {money(spent - cap)}. Check the hard limits at each provider.</>
                : ratio >= 0.8 ? <><Icon name="alert" /> {money(cap - spent)} left this month. Worth a look at what is running.</>
                  : `${money(cap - spent)} left this month · ${money(total)} logged in all`}
            </p>
            {byProv.length > 0 && (
              <ul className="list-plain prog-prov">
                {byProv.map(([p, v]) => <li key={p}><span>{p}</span><span className="num">{money(v)}</span></li>)}
              </ul>
            )}
          </Card>

          <form className="card stack" onSubmit={add} noValidate aria-labelledby="prog-add-h">
            <h2 id="prog-add-h" className="h4">Log spend</h2>
            <div className="prog-spend-fields">
              <label className="field"><span className="label">Provider</span>
                <select className="select" value={prov} onChange={(e) => setProv(e.target.value)}>{providers.map((p) => <option key={p}>{p}</option>)}</select></label>
              <label className="field"><span className="label">Amount, $</span>
                <input className="input" inputMode="decimal" placeholder="2.40" value={amt} aria-invalid={err ? true : undefined} aria-describedby="prog-spend-err" onChange={(e) => setAmt(e.target.value)} /></label>
            </div>
            <label className="field"><span className="label">What for <span className="subtle">(optional)</span></span>
              <input className="input" maxLength={200} placeholder="e.g. contextual retrieval run" value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <p id="prog-spend-err" className="error-text" role="alert">{err}</p>
            <div className="row-between">
              <Button type="submit" variant="primary" icon="plus">Add entry</Button>
              <span className="hint">Or press <Kbd>C</Kbd> and type $2 openai</span>
            </div>
          </form>

          <section aria-labelledby="prog-entries-h" className="stack">
            <h2 id="prog-entries-h" className="h4">Entries</h2>
            {!entries.length ? (
              <EmptyState icon="dollar" title={`${money(0)} of ${money(cap)} this month`}>Cost logging starts in week 2. Log each top-up or invoice line here.</EmptyState>
            ) : groups.map(([k, list]) => (
              <div key={k} className="stack-sm">
                <div className="row-between"><span className="eyebrow">{monthLabel(k)}</span><span className="num small subtle">{money(list.reduce((a, e) => a + e.amt, 0))}</span></div>
                <ul className="list-plain prog-spend">
                  {list.map((e) => (
                    <li key={e.id}>
                      <b>{e.prov}</b>
                      <span className="muted prog-spend-note">{e.note || 'API usage'}</span>
                      <span className="small subtle">{e.at ? fmtDate(e.at) : e.day ? `Day ${e.day}` : ''}</span>
                      <span className="num prog-spend-amt">{money(e.amt)}</span>
                      <Button variant="ghost" size="sm" icon="trash" label={`Remove ${money(e.amt)} ${e.prov}`} onClick={() => remove(e)} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </div>

        <div className="stack-lg">
          <Card as="section" aria-labelledby="prog-costs-h" className="stack">
            <h2 id="prog-costs-h" className="h4">Where the money goes</h2>
            <table className="prog-costs">
              <thead><tr><th scope="col">Item</th><th scope="col">Cost</th><th scope="col">Note</th></tr></thead>
              <tbody>
                {data.costs.map((c) => <tr key={c.item}><th scope="row">{c.item}</th><td className="prog-cost">{c.cost}</td><td className="muted">{c.note}</td></tr>)}
              </tbody>
            </table>
          </Card>
          <Card as="section" aria-labelledby="prog-risk-h" variant="sunken" className="stack-sm">
            <h2 id="prog-risk-h" className="h4"><Icon name="alert" /> Biggest budget risks</h2>
            <p>{data.copy.budget_risks}</p>
            <p><b>{data.copy.budget_tip}</b></p>
          </Card>
        </div>
      </div>
    </div>
  );
}
