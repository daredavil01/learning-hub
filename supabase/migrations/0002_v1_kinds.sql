-- v1 progress kinds: spaced-repetition cards, quiz attempts, weekly retros, milestones, plan changes,
-- rubric self-ratings and project links. Same table, same RLS policies (they are not kind-specific).
--
-- 0001 declared the kind check inline, so Postgres named it progress_kind_check. Confirm before applying:
--   select conname from pg_constraint where conrelid = 'public.progress'::regclass;
-- No item_id character constraint here: existing and planned ids fit in 1..100 chars, which 0001 checks.

alter table public.progress drop constraint progress_kind_check;
alter table public.progress add constraint progress_kind_check check (kind in (
  'task', 'resource', 'checkpoint', 'deliverable', 'mock', 'dsa',
  'flashcard', 'note', 'star', 'spend', 'hours', 'setting',
  'card', 'quiz', 'retro', 'milestone', 'plan', 'rubric', 'project'
));

-- Value shape guards for the new kinds only (old kinds keep accepting what they always did).
--   card       q:{questionId} | c:{conceptId} | s:{starId}  → FSRS CardState { s, d, due, ... }
--   quiz       {weekId}.{newId}                             → attempt { at, score, answers, ... }
--   retro      week id                                      → { at, answers, rating, ... }
--   milestone  milestone id                                 → { at }
--   plan       shift.{newId} | catchup.{YYYY-MM-DD}         → { at, ... }
--   rubric     {projectId}.{criterionId}                    → { at, level }
--   project    {projectId}.{repo|demo|result}               → string
alter table public.progress add constraint progress_value_shape check (
  case kind
    when 'card' then jsonb_typeof(value) = 'object' and value ? 's' and value ? 'd' and value ? 'due'
    when 'quiz' then jsonb_typeof(value) = 'object' and value ? 'at' and value ? 'score'
    when 'retro' then jsonb_typeof(value) = 'object' and value ? 'at'
    when 'milestone' then jsonb_typeof(value) = 'object' and value ? 'at'
    when 'plan' then jsonb_typeof(value) = 'object' and value ? 'at'
    when 'rubric' then jsonb_typeof(value) = 'object' and value ? 'at' and value ? 'level'
    when 'project' then jsonb_typeof(value) = 'string'
    else true
  end
);
