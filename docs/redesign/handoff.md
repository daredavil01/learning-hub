# v1 redesign: code map and handoff

The state of the code after v1 (foundation, five feature builds, integration + QA, 9 Dec 2026). Read `spec.md` first; this file says what exists and how to plug into it. Open work is in the backlog in `docs/plan.md`.

During the build each feature agent edited only `src/features/<area>/` and filed shared-file requests; all of them were resolved in integration (see `docs/changelog.md`). Keep the split: feature code in its folder, shared changes in `src/app`, `src/ui`, `src/lib`, `src/styles`, `data/roadmap.yaml`, `supabase/`.

## What exists

| Area | Files | Notes |
| --- | --- | --- |
| Pages | `src/pages/**` | One Astro page per URL in spec §2 + `404.astro`. Each renders `src/layouts/Base.astro` with a `route`. Dynamic pages use `getStaticPaths` from `roadmap.yaml` (`today/d1…d60`, every week, every project, quiz weeks = weeks with `quizzes`, retro weeks = numbered weeks). `build.format: 'file'` → `/plan/w3` is `plan/w3.html`. |
| Layout | `src/layouts/Base.astro` | Head (title from `titleFor`, description, canonical, OG), Fontsource imports, `tokens.css` + `app.css`, pre-paint script (theme, `data-workspace`, `/` → `/today` for workspace users), the island `<App client:load route builtAt>`. Public pages are server-rendered in **public mode**. |
| Data | `virtual:roadmap` (Vite plugin in `astro.config.mjs`) | `import data from 'virtual:roadmap'` gives the validated `Roadmap` (loaded through `loadRoadmap`, so a bad YAML fails the build). One JS chunk shared by every page. |
| Island | `src/app/App.tsx` | `ToastProvider` → `RouterProvider` → `HubProvider` → `Shell`. |
| Router | `src/lib/router.ts` (pure, tested), `src/app/router.tsx` | `Route` union, `parse`, `format`, `sectionOf`, `pageName`/`titleFor`, `redirectFromHash`. Client: `useRouter()`, `<Link>`, `<SubNav>`. |
| Routes | `src/app/routes.tsx` | Route → screen. Imports **only** from `src/features/*/index.ts`. Do not rename exported screens or change their props. |
| Shell | `src/app/Shell.tsx` | Skip link; header (workspace: logo · Today · Plan · Practice · Progress · Search ⌘K · Capture C · avatar; public: logo · Plan · About · Fork · Sign in · Try it free); footer; mobile top bar + bottom bar (Today, Plan, **+**, Practice, Progress); avatar menu (identity, theme, Settings, shortcuts, view public site, save to account, sign out); mounts every overlay plus `<Celebrate/>` and `<Onboarding/>`. |
| Hub | `src/app/hub.tsx` | Context + actions (below). |
| Auth | `src/app/auth/AuthDialogs.tsx` | Sign in / sign up / forgot (Supabase email + password, PKCE, unchanged logic), reset password (`PASSWORD_RECOVERY`), **Track this?** gate, demo → account **import** dialog. |
| Settings | `src/app/settings/SettingsSheet.tsx`, `HelpSheet.tsx` | Start date, Start today, plan default, include race days, display name, celebrations (on/quiet/off), single-key shortcuts, theme, account. `?` sheet lists global + feature shortcuts. |
| Palette | `src/app/palette/*` | ⌘K / Ctrl K / `/`. ARIA combobox, fuzzy search (`src/lib/fuzzy.ts`), recents (`localStorage ai60-palette-recent`), quick syntax `d23`, `45m build`, `$2 openai`. Registry merges `actions` + `shortcuts` from every `src/features/*/actions.ts`. |
| Capture | `src/app/capture/Capture.tsx`, `src/lib/capture.ts` | `C` / mobile `+` / palette. Parses `45m build`, `1.5h learn`, `$2.40 openai note`, `stuck: …`, else a note line on the current day. Live preview chip; toast with Undo. |
| Shortcuts | `src/app/shortcuts.ts` | Global: ⌘K, `/`, `C`, `?`, `G` then `T` Today · `P` Plan · `R` Practice · `S` Progress · `W` this week · `L` library · `J` projects. `useShortcut()` for screens. Single keys respect the setting, text fields and open dialogs. |
| UI | `src/ui/*` (barrel `src/ui/index.ts`) | Primitives below. |
| Styles | `src/styles/tokens.css` (Signal Grid, from `docs/redesign/assets/tokens.css`; track colours retuned in QA, check with `node docs/redesign/assets/check-contrast.mjs`), `src/styles/app.css` (shell + primitives) | Feature CSS: `src/features/<area>/styles.css`, imported by the feature's `index.ts`. |
| Lib | `src/lib/*.ts` + tests | `plan`, `roadmap`, `store`, `router`, `capture`, `srs`, `activity`, `quiz` (+ `fromRoadmap` adapter), `fuzzy`, `conceptmap`, `milestones`, `share`, `catchup`, `text` (`fill`). `npm test` runs these and `src/features/**/*.test.ts` (`node --test` strips types on Node 22.18+/24). |
| Content | `data/roadmap.yaml` | v1 content merged (week_guides, quizzes, glossary, concepts, rubric_levels, rubrics, reviews, milestones, 28 questions appended → 40). New `blocks` (daily block templates read by `plan.ts`) and `copy` (all screen copy: `copy.landing`, `copy.onboarding`, `copy.about`, `copy.today`, Practice intros, `mock_scorecard`). `questions[].week` and `ecosystem[].weeks` are optional, reference-checked. |
| DB | `supabase/migrations/0002_v1_kinds.sql`, `supabase/tests/rls_check.sql` | New kinds `card, quiz, retro, milestone, plan, rubric, project`; value-shape checks for them. **Not applied to prod yet** (backlog in `docs/plan.md`). |

## Hub API (`useHub()` from `src/app/hub.tsx`)

```ts
const hub = useHub();
hub.data: Roadmap                 // validated roadmap.yaml
hub.mode: 'public' | 'demo' | 'user'
hub.ready: boolean                // progress finished loading (true at once in public mode)
hub.user: User | null             // Supabase user in 'user' mode
hub.items: Record<string, unknown>// flat map `${kind}:${itemId}` → value
hub.settings: { startDate, skipRace, displayName, celebrate: 'on'|'quiet'|'off', shortcuts: boolean, onboarded: boolean,
                 hoursWeekday: number | null, hoursWeekend: number | null }   // startDate: saved, else today (fresh), else meta
hub.plan: Plan                    // createPlan(data, settings): phases, phaseOf, dateOf, dowOf, fmtD/fmtLong/fmtFull,
                                  // isRestDay, isRaceDay, label, dayFor, dayIndex, status, startsIn, tasksByDay, days, race
hub.now: Date                     // refreshed each minute and on focus (first render = build time, for hydration)
hub.today: number                 // plan day for now, clamped 1..days
hub.dayIndex: number              // unclamped (< 1 before start, > days after the end)
hub.status: 'before' | 'during' | 'after'
hub.theme: 'light' | 'dark' | 'system'
hub.route: Route                  // same as useRouter().route
hub.overlay: Overlay | null       // which global overlay is open
hub.get(kind, id): unknown
hub.isOn(kind, id): boolean       // isDone(): accepts v0 `true` and v1 `{ at }`; `{ skipped }` / `{ reading }` are not done
hub.list<T>(kind): [id, T][]      // all rows of a kind, sorted by id
hub.hoursByTrack: { learn, build, interview }   hub.hoursTotal: number
hub.dayDone(day): number          // blocks ticked on a plan day

hub.actions:
  navigate(to: Route | string, { replace?, scroll? })   // '/about#creator' scrolls to + focuses the target
  set(kind, id, value, { revert? = true })      // upsert; reverted + error toast if the store rejects it
  remove(kind, id)
  setMany(rows: [kind, id, value][])
  removeMany(rows: [kind, id][])                // one store call (bulk Undo)
  toggle(kind, id, on?)                         // writes stamp() = { at: ISO } or removes the row
  setNote(day, text)                            // string value; empty removes; never reverted
  appendNote(day, line)
  addHours(track, hours, { day?, src? }) → id   // { track, h, day, at, src? }, append-only
  addSpend({ prov, amt, note?, day? }) → id     // { prov, amt, note, day, at }, append-only
  setDsa(id, n)                                 // number value (0 removes); readers use dsaCount()
  setSetting(name, value | undefined)           // kind 'setting'
  setTheme('light' | 'dark' | 'system')         // per device (localStorage ai60-theme)
  requireWorkspace(fn)                          // public: "Track this?" then runs fn after demo/sign-in
  startDemo({ onboarding?, then? })
  signOut()
  open(overlay) / close({ keepPending? })       // 'signin' | 'settings' | 'palette' | 'capture' | 'help' | 'onboarding' | …
  openCapture(prefill?)
  toast(message, { tone?: 'info'|'success'|'error', action?: { label, run }, duration? })   // top layer; shows above open modals
```

Every write action is already gated: in public mode it opens **Track this?** and runs after the visitor picks the demo or signs in (the v0 "lost first click" bug is gone). Do not add your own sign-in walls.

Store helpers (`src/lib/store.ts`): `isDone`, `doneAt`, `noteText`, `dsaCount`, `stamp(extra)`, `newId()`, `itemKey`, `splitKey`, `KINDS`.

Router (`src/app/router.tsx`): `useRouter() → { route, search: URLSearchParams, navigate, setSearch(params), href(to) }`, `<Link to={route|string}>`, `<SubNav label items={[{ to, label, match? }]}>`. Use `setSearch` for filters (library `?week=w3&type=docs`), so they are linkable.

## UI primitives (`src/ui/index.ts`)

Props are documented at the top of each file.

| Component | Use |
| --- | --- |
| `Icon name size label?` | Lucide-style set (~70 icons: destinations, arrows, actions, tracks, states). `ICON_NAMES` lists them. |
| `Button variant size icon iconEnd label` / `buttonClass()` | primary · secondary · ghost · **signal** (volt, one per view) · danger; sm/md/lg; icon-only needs `label`. Style a `<Link>` with `buttonClass`. |
| `Card as track variant pad interactive` | Surface; `track` adds the left stripe and sets `--track`. |
| `Chip track tone plain icon onClick pressed`, `TrackChip`, `Badge tone` | Track chips always carry a text label. |
| `Checkbox checked onChange label hideLabel description track size` | Native input, ≥ 24 px target, track-coloured. |
| `ProgressBar value label track segments size`, `Ring value size label track` | 0…1 values; segmented bar for 8 weeks. |
| `Dialog` / `Sheet open onClose title hideTitle description footer size dismissible initialFocus` | Native `<dialog>` modal: inert page, Esc, focus return. Sheet `side="right" | "bottom"` (right becomes bottom on phones). |
| `Tabs tabs value onChange label` | ARIA tabs for in-page panels. Page sub-nav is `SubNav` (router). |
| `EmptyState icon title action` | Written empty states on the blueprint grid. |
| `useToast()` | Toasts (host mounted by the shell). |
| `DayGrid cells startDow onSelect selected size label summary weekdays weekLabels` | **The signature 60-day grid.** Cells `{ day, level 0–4, state: future/missed/today/rest/done, checkpoint, label }`; roving tabindex, arrow keys. |
| `Kbd`, `Keys keys sequence`, `mod()` | Key caps. |
| `NoteBox value onSave label` | Debounced textarea (600 ms + flush on unmount) with "Saved". |
| `PageHeader eyebrow title lede actions` | Renders the page's `<h1>` (the router focuses it after navigation). |
| `LogoMark size`, `Logo height` | Mark; mark + outlined wordmark (currentColor). |

CSS utilities in `app.css`: `wrap`, `stack-sm|stack|stack-lg|stack-xl`, `row`, `row-between`, `grid-2`, `grid-3`, `list-plain`, `h3`, `h4`, `lede`, `hero-title`, `hide-sm`, `hide-md`, `link-btn`, `switch`, `segmented`. Tokens (`tokens.css`): `.btn*`, `.input/.select/.textarea`, `.check`, `.card`, `.chip`, `.badge`, `.progress`, `.ring`, `.daygrid/.day`, `.bg-grid`, `.eyebrow`, `.display`, `.num`, `.muted`, `.subtle`, `.visually-hidden`, `[data-track]`.

## Conventions for feature agents

1. **Screens** are exported from your `index.ts` with the exact names and props `routes.tsx` uses (comments in each `index.ts`). Add more internal components freely.
2. **One `<h1>` per screen**, ideally via `PageHeader`. Headings in order.
3. **No plan text in components.** Read `data` (`copy`, `about`, `week_guides`, …). If content is missing, add it to `roadmap.yaml` and the Zod schema in `roadmap.ts` and mention it in your report.
4. **ids never change.** New kinds' item ids follow spec §4: `card` `q:{id}`/`c:{id}`/`s:{id}`; `quiz` `{weekId}.{newId}`; `retro` week id; `milestone` id; `plan` `shift.{newId}`/`catchup.{date}`; `rubric` `{projectId}.{criterionId}` → `{ at, level }`; `project` `{projectId}.{repo|demo|result}` → string. The DB checks value shapes for these kinds (see migration).
5. **Writes** go through `hub.actions`; toggles via `toggle` (writes `{ at }`); read with `isOn`/`isDone`, `noteText`, `dsaCount`. Hours and spend are append-only; Undo within the toast removes the entry.
6. **Public mode renders real content** (it is the pre-rendered HTML): show the plan, sample states, never an empty shell. Check `hub.mode` for personal bits; `hub.ready` before showing "nothing done yet" copy.
7. **Unknown ids** (`/plan/w99` via a 404 fallback or a stale link) must render a "not found" state, not crash.
8. **Palette**: add commands in your `actions.ts` (`PaletteProvider = (hub) => Command[]`; ids unique, e.g. `res:{id}`, `card:due`); set `suggested: true` for at most 1–2 contextual ones. Export `shortcuts: ShortcutHelp[]` for keys you add with `useShortcut`.
9. **Styling**: tokens only (no raw hex), no inline styles except computed values; scope classes with a feature prefix (`today-…`, `plan-…`). Volt (`--c-volt`, `.btn-signal`) is rationed to one "now" element per view. Track colour via `data-track`.
10. **A11y floor**: 24 px targets (44 px primary on mobile), labels on fields, real buttons/links, `prefers-reduced-motion`, nothing by colour alone.
11. Pure logic goes in `src/lib` with tests, or in a feature folder with a `*.test.ts` next to it (`npm test` runs both).
12. Update `docs/changelog.md` [Unreleased] for your area.
13. Sub-navigation (`PlanNav`, `PracticeNav`, `ProgressNav`) goes above the page header.
14. Cross-feature reuse goes through the other feature's `index.ts` (Today uses Practice's `useDeck()` for the review count; Progress exports `ShareDialog`, `useProgress`).

## Per-feature scope (all shipped in v1)

Kept as the record of what each feature carries over from v0; every item below is built.

### Landing + About/Fork + Onboarding (`src/features/landing`, `src/features/about`)
- [x] Landing `/` (public only): hero with the live 60-day `DayGrid`, three tracks with hours (`meta.hours`), 8-week path, "Try it free" (`actions.startDemo({ onboarding: true })`), forker pitch, creator card. Was: v0 had no landing (visitors hit Today).
- [x] Onboarding (`Onboarding.tsx`, opened by the shell when `overlay === 'onboarding'`): 3 steps (start date today / next Monday / pick; hours per day; race or no race → `skip_race`), skippable in one click, "Step n of 3" announced; write `setting:onboarded`; then `/today`.
- [x] About `/about`: v0 About (intro, constraints, three tracks, daily rhythm using `copy.weekday_label/weekend_label`, where progress is saved per mode, licence line) + Created by (`author` bio + links, anchor `#creator`, the `/about#creator` redirect target) + existing projects / idea verdicts (`existing_projects`, `ideas`) if not shown on Plan.
- [x] Fork `/fork`: how to fork (edit `roadmap.yaml`, deploy static `dist/`, optional Supabase: migrations 0001 + 0002, env vars, `#supabase` anchor for the PGRST205 message), licences, link-only rule.
- [x] Ask my learnings (v0 fake chat) is **removed**; keep it out (spec). Mention in About that it is planned.

### Today (`src/features/today`)
- [x] Day header: Day N of 60, date, phase label, pace chip (`catchup.ts pace`), checkpoint chip ("Checkpoint in 3 days"), prev/next day + back to today (`[` `]` `.`), `/today/d{n}`. Pre-start state ("Plan starts in N days", `status === 'before'`) and **finish screen** for `status === 'after'` (summary, share card, start a new run, keep practising).
- [x] Now block + Later blocks from `plan.tasksByDay[day]` with `Checkbox`; learn block links its resource (`task.url`); tick one click (`toggle('task', id)`).
- [x] Focus mode (port v0 `FocusMode`: wall-clock timer, pause/resume, +5 min, Mark done, Exit logs elapsed hours to the block's track; Esc; Space/D keys; capture field) → `addHours(track, h, { day, src: 'focus' })` + `toggle`.
- [x] Build block drawer: week `build_steps` (tickable `task:build-{weekId}-{i}`), core project + deliverables (`deliverable:{projectId}-{i}`), `build_links`; collapsed by default.
- [x] DSA block → link/increment Practice › DSA; interview blocks link to Practice.
- [x] Day capture (`note:{day}` via `NoteBox` / `setNote`), sample from `copy.log_sample` as empty state.
- [x] Log time manually (v0 +15m/+30m/+1h per track) → block menu or capture; show today's hours with undo.
- [x] Carried-over tasks + catch-up banner (carry over up to 2, catch-up day, shift start with preview + undo; `plan` kind rows) using `catchup.ts`.
- [x] Rest day / race day heroes (`copy.rest_day`, `copy.race_day` with `{event}`), with a capture prompt.
- [x] Today's learn resource tick (single tick path: ticking the learn block can also mark the resource).
- [x] Review card on Today (n due) → Practice › Review; weekly review banner on weekend days → Progress › Review.
- [x] Palette: next undone block, start focus, mark done; shortcuts J/K/X/F/N.

### Plan (`src/features/plan`)
- [x] Path `/plan`: weeks as an ordered list with milestones/checkpoints flags (v0 Checkpoints page folds in here: done/due, tick `checkpoint:{id}`, no "Overdue" walls), day row per week → `/today/d{n}`, progress overlay, race week. Start date inline ("Started … · change" → Settings/shift).
- [x] Week `/plan/w3`: `week_guides` (why, objectives, outcome), learn/build/interview lines, `dsa`, days, build steps (`task:build-{week}-{i}`), project + deliverables, `build_links`, week resources with ticks (`resource:{id}`), quiz entry → `/practice/quiz/w3`, 2026 ecosystem callouts where relevant.
- [x] Projects `/plan/projects` + `/plan/projects/core-1`: summary, proves, study, deliverables (`deliverable:{projectId}-{i}`), rubric self-ratings (`rubric:{projectId}.{criterionId}` → `{ at, level }` with `rubric_levels`), repo/demo/result links (`project:{id}.{field}`), README checklist (`readme_template`) with copy button, intro `copy.projects_intro`, existing projects + idea verdicts ("Background").
- [x] Library `/plan/library`: v0 Resources (search, week/type/priority filters **in the URL** via `setSearch`, table ↔ cards (cards below 640 px), done ticks, `why`, cost, time, priority, `verified_on`, `license: link-only` → link only), costs table (`costs`), "2026 changes" view (`ecosystem`, `?view=changes`, `copy.staying_current`). Default to the current week.
- [x] Concepts `/plan/concepts`: concept map (`concepts`, `conceptmap.ts` layout) + glossary list fallback (`glossary`).
- [x] `SubNav` Path · Projects · Library · Concepts. Palette: resources (`res:{id}`, open / toggle done), concepts.

### Practice (`src/features/practice`)
- [x] Overview `/practice`: due count, this week's self-check, stories, DSA, mocks; `interview_loops` ("What 2026 loops look like"), `copy.interview_intro`.
- [x] Review `/practice/review`: FSRS queue (`srs.ts`): cards `card:q:{questionId}` (40 questions), `card:c:{conceptId}`, `card:s:{starId}`; legacy `flashcard:*` ratings seed state via `fromLegacy`; new cards unlock by week, 5 new/day; Space reveal, 1–4 grades (name includes next interval), U undo, "All caught up" state, practise anyway.
- [x] Quiz `/practice/quiz/w3`: `quizzes` for the week via `fromRoadmap` + `scoreAttempt`/`quizStatus`; 70 % pass; attempts `quiz:{weekId}.{newId}` (append-only, value needs `at`, `score`); missed questions become cards.
- [x] Stories `/practice/stories`: 8 STAR slots (`stars`, samples, `copy.stars_intro`), inline editor (v0 StarEditor fields title, tags, S/T/A/R; `star:{id}`), samples don't count as written, drillable as cards.
- [x] DSA `/practice/dsa`: topic counters ± (`dsa:{id}` number, `setDsa`, `dsaCount`), total vs targets (50), `copy.dsa_note`.
- [x] Mocks `/practice/mocks`: tick `mock:{id}` (toggle), `when`.
- [x] `SubNav` Review · Stories · DSA · Mocks. Badge count for due cards (palette hint).

### Progress (`src/features/progress`)
- [x] Overview `/progress`: status sentence, streak with freezes (`activity.ts`), 60-day heatmap (`DayGrid` with levels from `dayScores`), hours by track vs `meta.hours` (v0 Dashboard + HoursRows; `copy.weekly_hours`), checkpoints/milestones list, core project bars, share card (`share.ts`, SVG → PNG). v0 Dashboard KPIs fold in here.
- [x] Log `/progress/log`: timeline of `note:{day}` captures (any past day, not only days with notes), weekly notes, retros, `Stuck:` lines; `copy.log_intro`, `copy.log_sample` empty state. Hours entries list with correct/reverse.
- [x] Weekly review `/progress/review/w3`: 4 steps (numbers, reflection prompts from `reviews.weekly`, rubric self-ratings for the week's project, next-week focus) → `retro:{weekId}` `{ at, answers, rating, … }` (no revert).
- [x] Budget `/progress/budget`: spend vs `meta.budget_cap_usd`, add (providers from `copy.budget_providers`, validate amount with an error message, not silently), list with remove, risks (`copy.budget_risks`, `copy.budget_tip`), `copy.budget_intro`.
- [x] `Celebrate.tsx` (mounted by the shell): milestones (`roadmap.milestones` checks per research/04 + `milestones.ts`), record `milestone:{id}` → `{ at }` once, dialog/confetti per `settings.celebrate` and reduced motion, toasts for small ones; `setting:milestones_init` silent first pass.
- [x] `SubNav` Overview · Log · Budget.

### Integration + QA (done)

Requests from the feature agents were resolved in shared files (copy into `roadmap.yaml`, `questions[].week`, `ecosystem[].weeks`, `removeMany`, reading state, toasts over modals, `#fragment` scrolling, shared review count, hours per day and plan history in Settings, run labels, test glob, track colours, default start date). Playwright + axe-core passed on every route; see `docs/plan.md` › Verification. Open items (migration 0002 on the live project, `{ at }` backfill, offline outbox, bundle size) are in the `docs/plan.md` backlog.
