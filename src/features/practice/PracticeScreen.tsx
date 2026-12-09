// Practice overview: today's review queue, this week's self-check, stories, DSA, mocks, and what 2026 loops look like.
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { reviewStreak, starOf } from './deck.ts';
import { Badge, Card, Icon, PageHeader, ProgressBar, Ring } from '../../ui/index.ts';
import { dsaTotals } from './DsaScreen.tsx';
import { QuizWeekStrip, useQuizData } from './QuizScreen.tsx';
import { fmtKey, PracticeNav, useDeck, weekLabel } from './shared.tsx';
import { dayKey } from '../../lib/activity.ts';
import { PASS } from '../../lib/quiz.ts';

export function PracticeScreen() {
  const hub = useHub();
  const quizWeeks = [...new Set(hub.data.quizzes.map((q) => q.week))];
  const current = hub.plan.phaseOf(hub.today);
  const thisQuiz = quizWeeks.includes(current?.id) ? current.id : quizWeeks[0];

  return (
    <div className="stack-lg pr-page">
      <PageHeader eyebrow="Drill" title="Practice" lede={hub.data.copy.interview_intro} />
      <PracticeNav />
      <div className="pr-ov-top">
        <ReviewHero />
        <QuizCard week={thisQuiz} isCurrent={thisQuiz === current?.id} />
      </div>
      <div className="pr-ov-tiles">
        <StoriesTile />
        <DsaTile />
        <MocksTile />
      </div>
      <section className="stack" aria-labelledby="pr-ov-quizzes">
        <div className="row-between">
          <h2 className="h3" id="pr-ov-quizzes">Weekly self-checks</h2>
          <span className="subtle">Best score · {Math.round(PASS * 100)}% passes</span>
        </div>
        <p className="muted">{hub.data.copy.quiz_intro}</p>
        <QuizWeekStrip weeks={quizWeeks} />
      </section>
      <section className="pr-loops card bg-grid" aria-labelledby="pr-ov-loops">
        <p className="eyebrow">Fig. 1 · Interview loops</p>
        <h2 className="h3" id="pr-ov-loops">What 2026 loops look like</h2>
        <ul className="pr-loops-list">
          {hub.data.interview_loops.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>
    </div>
  );
}

function ReviewHero() {
  const hub = useHub();
  const { deck, summary, today } = useDeck();
  const streak = reviewStreak(hub.items, today, (iso) => dayKey(iso));
  const personal = hub.mode !== 'public' && hub.ready;
  const n = summary.queue.length;
  const total = deck.filter((c) => c.kind !== 'x').length;
  return (
    <Card as="section" className="pr-hero" aria-labelledby="pr-hero-title" track="interview">
      <div className="pr-hero-head">
        <p className="eyebrow" id="pr-hero-title">Review · spaced repetition</p>
        {personal && streak.current > 0 && <span className={`pr-streak ${streak.today ? 'is-on' : ''}`}><Icon name="flame" size={16} /><span className="num">{streak.current}</span> day{streak.current === 1 ? '' : 's'}{!streak.today && <span className="subtle"> · review today to keep it</span>}</span>}
      </div>
      {personal ? (
        n ? (
          <>
            <p className="pr-idle-big">
              <span className="num pr-idle-n">{summary.due.length}</span><span className="pr-idle-unit">due today</span>
              <span className="num pr-idle-n pr-idle-n-2">{summary.fresh.length}</span><span className="pr-idle-unit">new</span>
            </p>
            <p className="muted">About {Math.max(1, Math.round((n * 20) / 60))} min · interview questions, concepts and your stories.</p>
            <div><Link to="/practice/review?start=1" className="btn btn-signal btn-lg"><Icon name="play" size={16} />Start review</Link></div>
          </>
        ) : (
          <>
            <p className="pr-idle-title"><Icon name="check-circle" size={22} /> All caught up</p>
            <p className="muted">{summary.next ? <>Next review <strong>{fmtKey(summary.next.date)}</strong> · {summary.next.count} card{summary.next.count === 1 ? '' : 's'}.</> : 'Cards unlock as the weeks start.'}</p>
            <div><Link to={{ name: 'review' }} className="btn btn-secondary">Open review</Link></div>
          </>
        )
      ) : (
        <>
          <p className="pr-idle-big"><span className="num pr-idle-n">{total}</span><span className="pr-idle-unit">cards in the deck</span></p>
          <p className="muted">Interview questions and concepts unlock in the week they are taught, five new a day. Your STAR stories and missed self-check questions join them.</p>
          <div><Link to={{ name: 'review' }} className="btn btn-signal btn-lg"><Icon name="play" size={16} />{hub.mode === 'public' ? 'Try a card' : 'Open review'}</Link></div>
        </>
      )}
      {personal && (
        <ProgressBar value={(summary.mastery.mastered + summary.mastery.learning * 0.5) / Math.max(1, summary.mastery.new + summary.mastery.learning + summary.mastery.mastered + summary.mastery.overdue)}
          label={`${summary.mastery.mastered} mastered, ${summary.mastery.learning} learning, ${summary.mastery.new} new`} size="sm" track="interview" />
      )}
      {personal && <p className="subtle num pr-hero-foot">{summary.mastery.mastered} mastered · {summary.mastery.learning + summary.mastery.overdue} learning · {summary.mastery.new} new · {summary.locked} unlock later</p>}
    </Card>
  );
}

function QuizCard({ week, isCurrent }: { week: string; isCurrent: boolean }) {
  const hub = useHub();
  const { items, attempts, status } = useQuizData(week);
  const w = hub.data.weeks.find((x) => x.id === week);
  return (
    <Card as="section" className="pr-qcard-ov" aria-labelledby="pr-ov-quiz">
      <p className="eyebrow">{isCurrent ? 'This week’s self-check' : 'First self-check'}</p>
      <div className="pr-qcard-ov-body">
        <div className="stack-sm">
          <h2 className="h3" id="pr-ov-quiz">{weekLabel(hub.data, week)}: {w?.title}</h2>
          <p className="muted">{items.length} questions · {status.passed ? 'passed' : attempts.length ? `best ${Math.round(status.best * 100)}%` : 'not tried yet'}</p>
        </div>
        <Ring value={status.best} size={64} label={attempts.length ? `Best ${Math.round(status.best * 100)} percent` : 'Not tried'} track="learn">{attempts.length ? `${Math.round(status.best * 100)}` : '–'}</Ring>
      </div>
      <div className="row">
        <Link to={{ name: 'quiz', week }} className="btn btn-primary">{attempts.length ? 'Open self-check' : 'Start self-check'}</Link>
        {status.missed.length > 0 && <Badge tone="warn">{status.missed.length} to retry</Badge>}
      </div>
    </Card>
  );
}

function StoriesTile() {
  const hub = useHub();
  const written = hub.data.stars.filter((s) => starOf(hub.get('star', s.id))).length;
  return (
    <Link to={{ name: 'stories' }} className="card pr-tile card-interactive">
      <span className="pr-tile-head"><Icon name="mic" size={18} /><span className="h4">STAR stories</span><Icon name="arrow-right" size={16} /></span>
      <span className="pr-tile-num"><span className="num">{written}</span><span className="subtle num"> / {hub.data.stars.length}</span></span>
      <span className="pr-tile-cells" aria-hidden="true">
        {hub.data.stars.map((s) => <span key={s.id} className={`pr-fill-cell ${starOf(hub.get('star', s.id)) ? 'is-on' : ''}`} />)}
      </span>
      <span className="subtle">written · drillable as cards</span>
    </Link>
  );
}

function DsaTile() {
  const hub = useHub();
  const { done, target } = dsaTotals(hub);
  return (
    <Link to={{ name: 'dsa' }} className="card pr-tile card-interactive">
      <span className="pr-tile-head"><Icon name="grid" size={18} /><span className="h4">DSA</span><Icon name="arrow-right" size={16} /></span>
      <span className="pr-tile-num"><span className="num">{done}</span><span className="subtle num"> / {target}</span></span>
      <ProgressBar value={done / target} label={`${done} of ${target} problems`} size="sm" track="interview" />
      <span className="subtle">problems · {hub.data.dsa.length} topics</span>
    </Link>
  );
}

function MocksTile() {
  const hub = useHub();
  const done = hub.data.mocks.filter((m) => hub.isOn('mock', m.id)).length;
  const next = hub.data.mocks.find((m) => !hub.isOn('mock', m.id));
  return (
    <Link to={{ name: 'mocks' }} className="card pr-tile card-interactive">
      <span className="pr-tile-head"><Icon name="target" size={18} /><span className="h4">Mock interviews</span><Icon name="arrow-right" size={16} /></span>
      <span className="pr-tile-num"><span className="num">{done}</span><span className="subtle num"> / {hub.data.mocks.length}</span></span>
      <span className="pr-tile-cells" aria-hidden="true">
        {hub.data.mocks.map((m) => <span key={m.id} className={`pr-fill-cell ${hub.isOn('mock', m.id) ? 'is-on' : ''}`} />)}
      </span>
      <span className="subtle">{next ? `Next: ${next.title} · ${next.when}` : 'All four done'}</span>
    </Link>
  );
}

