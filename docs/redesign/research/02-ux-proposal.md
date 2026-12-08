# Learning Hub redesign: UX structure and flows

Status: proposal for review. Scope: information architecture, flows, interaction patterns, wireframes, accessibility. Visual identity is handled separately; nothing here assumes a palette or typeface.

Inputs read: `CLAUDE.md`, `docs/plan.md`, `src/components/App.tsx` (`NAV_GROUPS`, `NAV_TOP`, `hub`), all 14 screens in `src/components/screens/`, `src/lib/plan.ts`, `src/lib/store.ts`, `data/roadmap.yaml` (8 phases + race, 55 resources: 30 Must / 19 Recommended / 6 Optional, 7 checkpoints, 4 core projects × 4 deliverables, 12 flashcards, 8 DSA topics, 4 mocks, 8 STAR slots, 9 cost lines, 10 ecosystem entries).

---

## 0. The diagnosis in five lines

1. **14 pages, 5 groups, 4 in the header.** The header shows `Today / Dashboard / Plan / Resources`; Projects, the track that carries 65 of 145 hours, is two clicks deep in a footer or menu sheet.
2. **The same data appears on 3–4 screens with different controls.** Week resources are on Today (side panel), Plan (week panel) and Resources; hours are on Today and Dashboard; checkpoints on Today, Plan, Dashboard and Checkpoints. The learner cannot tell which screen is "the" place.
3. **The plan is rigid.** A missed day simply stays grey. There is no carry-over, no reschedule other than editing the start date in Settings, no "skip". The streak breaks on one missed day. This is the main reason a 60-day self-study plan dies around day 10–15.
4. **Flashcards are not spaced.** Ratings `again / good / easy` are stored but never schedule anything; the deck is a carousel. STAR stories, the thing most likely to be asked, are never drilled at all.
5. **Visitors land on the learner's Today screen** ("Day 1 of 60", a sign-in banner). Nothing explains the plan, shows its shape, or says how to fork it until the About page, which is in the footer.

---

## 1. Personas and jobs-to-be-done

| # | Persona | Context | Primary job ("When…, I want to…, so I can…") | What they need first | What fails today |
|---|---|---|---|---|---|
| P1 | **Visitor** (engineer moving into AI, arrived from LinkedIn/Substack/HN) | Desktop or phone, 2–5 minutes, no account, skeptical | When I see "AI Architect in 60 days", I want to judge in one screen whether it is credible and fits my time, so I can decide to try it or move on. | Outcome, time cost (≈145 h, ~17 h/week), budget ($20/month), the 8-week shape, one real sample day, who made it | Lands on someone's Day N; About is in the footer; no overview of all 8 weeks on one screen |
| P2 | **Forker** (wants their own copy for a different goal or a team cohort) | Desktop, GitHub open in another tab | When I like the structure, I want to see exactly which file to edit and what breaks if I get it wrong, so I can ship my own hub in an afternoon. | "Make it yours" guide: what is content (`roadmap.yaml`) vs code, schema at a glance, Supabase optional, deploy button | Fork instructions live in About text; no schema reference; ids-never-change rule is invisible |
| P3 | **Daily learner, desktop** (the owner, and anyone who adopts the plan) | Evenings 2 h weekdays, 3–4 h weekends, keyboard-first, has many tabs | When I sit down, I want to know in 5 seconds what to do now and get into it, so I spend 2 hours learning, not planning. | Today's blocks in order, one-key start, focus timer that logs hours, capture box, nothing else above the fold | Today is good but busy: 5 side panels; logging time is 3 separate quick-add rows; no keyboard |
| P4 | **Learner on phone** | Commute, queue, lunch; 3–15 minutes; one thumb; patchy network | When I have 10 minutes away from my desk, I want to review cards, tick a resource I read, or jot what I learned, so the gaps count. | Due cards, capture, tick-off; reachable bottom nav; works offline | Menu sheet with 14 links; side panels stack under a long task list; writes fail and revert when offline |
| P5 | **Learner who fell behind** (most learners by week 3) | Missed 2–10 days: illness, work crunch, the race | When I come back after missing days, I want an honest, non-shaming way to get back on track, so I don't quit. | One clear choice: shift the plan, carry over, or drop optional work; see the new end date and checkpoint dates before committing | Grey squares, a broken streak, and the only fix is in Settings (start date) with no preview |

Secondary: **interviewer / recruiter** viewing the learner's public progress (later; see backlog "public read-only progress page"). Designed for but not built in v1.

### Design principles derived from the jobs

1. **One place per thing.** Every object (task, resource, card, story, project, checkpoint) has one home screen; everywhere else is a link or a compact echo of it.
2. **Today answers "what now?" in one glance; everything else is one keystroke away.** (Things 3 Today, Linear "My issues".)
3. **The plan bends, it does not break.** Carry over, shift, skip, freeze. (Sunsama rollover, Duolingo streak freeze.)
4. **Public = the curriculum; private = your progress on it.** The Plan is identical for everyone and is the public face; Today, Practice and Progress are the workspace.
5. **Try before account.** Demo mode is the default way in, not a link inside a sign-in dialog.

---

## 2. Research: patterns worth stealing (and how they map here)

| Product | Pattern | Use in Learning Hub |
|---|---|---|
| **Duolingo** | Streak + **streak freeze** (can hold up to two). Duolingo reports learners at a 7-day streak are far more likely to return next day, and that allowing two freezes raised DAU without more skipped lessons; cites research that a little "slack" motivates more than rigid rules. | Streak counts *days with ≥1 block or ≥1 card review*. Two "rest tokens" per week (earned, auto-applied). Planned rest/race days never break a streak. |
| **Duolingo / Brilliant** | A **path**: one linear visual, current node highlighted, the next action is a single big button. | Plan › Path: 8 weeks as a vertical path; the current day pulses; "Continue: Day 17" is the primary button. |
| **Brilliant** | Short lessons, interactive first, explanation after. | Flashcard flow: answer out loud *first*, then reveal; same for STAR story drills. |
| **Khan Academy** | **Mastery levels** per skill (attempted, familiar, proficient, mastered) and a "course challenge" to skip ahead. | Card states: New → Learning → Familiar → Solid (derived from scheduler stability). "Test out" of a week's interview card set. |
| **Exercism** | **Learning mode vs practice mode**: concepts unlock in order by default, a setting unlocks everything. | Default: Today shows *only* today's blocks. "Free roam" setting shows the whole week's blocks as a checklist for people who prefer to batch. |
| **roadmap.sh** | Roadmap as a clickable map; each node opens a **side drawer** with explanation and resources; nodes can be marked done / in progress / skipped; progress bar on top. | Plan week view: click a day or resource → drawer, not a page change. Resource states: To do / Reading / Done / Skipped. |
| **Boot.dev** | Visible XP and chapter progress; "you are here" in a long course; gamified but terse. | Progress hero: one number for the whole plan ("41% · Day 24 of 60 · on track"), not six KPI tiles. |
| **Things 3** | **Today** list with a lower **"This Evening"** section; **Quick Entry** from anywhere; **Magic Plus** button to add anywhere; Upcoming as a calendar list. | Today split into "Now" (the next block) and "Later today"; global quick capture (`C` / floating `+`); Plan › Path "Upcoming" list view. |
| **Linear** | `⌘K` command menu for every page and action; **G-then-X** navigation chords; `?` lists shortcuts; "My issues" = a personal filter over shared data. | Same model: Plan is shared data; Today/Practice/Progress are personal filters over it. `⌘K`, `G T`, `G P`, `?`. |
| **Sunsama** | **Guided daily planning** (review yesterday → pick today → defer → order) and **shutdown ritual** (each unfinished task: reschedule or remove; summary of the day); incomplete tasks roll over automatically or by prompt. | Daily close (≤30 s) and the Weekly review flow (§3.5) are Sunsama rituals scaled down. Unfinished blocks roll into "Carried over" with a cap. |
| **Streaks (iOS)** | Max 12 habits; habits can be "N times per week" rather than daily; big one-tap tiles. | DSA is "2 sessions per week" (Tue/Thu by default but any day counts). Capture is a habit tile, not a task. |
| **Anki / FSRS / RemNote** | Again/Hard/Good/Easy; schedule to a **desired retention** (≈0.9 default); "Again" = lapse, "Hard" is a *pass*; reviews due shown as one number; RemNote turns notes into cards inline. | 12 questions + 8 STAR stories become one deck with due dates (FSRS via `ts-fsrs`, desired retention 0.9, max interval clamped to the interview date). "Make a card" from any capture line (later). |
| **Personal dashboards (Exist, GitHub contributions, Strava)** | One headline, a heat-map calendar, weekly summary with comparison to last week; detail on demand. | Progress › Overview: headline status + 60-day heat map + "this week vs last week". KPI tiles move below the fold. |

Sources: Duolingo blog on [streak habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit), [streak research](https://blog.duolingo.com/duolingo-streak-research/), [improving the streak](https://blog.duolingo.com/improving-the-streak); Sunsama help on [daily planning](https://help.sunsama.com/docs/daily-planning) and [evening planning / rollover](https://help.sunsama.com/docs/evening-daily-planning), [shutdown ritual](https://sunsama.com/blog/the-shutdown-ritual); Anki manual [scheduler](https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm) and [deck options / FSRS](https://docs.ankiweb.net/deck-options.html), [FSRS optimal retention](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-optimal-retention), [Expertium on FSRS](https://expertium.github.io/Algorithm.html); Exercism [unlocking exercises](https://exercism.org/docs/building/product/unlocking-exercises); Linear [navigating Linear](https://linear.app/enablement/guide/navigating-linear); Things 3 App Store listing (Magic Plus, This Evening, Quick Entry). Khan, Brilliant, Boot.dev, roadmap.sh and Streaks patterns are from product use, not cited documents; verify specifics before quoting them publicly.

---

## 3. Information architecture

### 3.1 Mental model: one map, three personal lenses

```
            ┌──────────────── PLAN (the map) ────────────────┐
            │ Same for everyone. Public. Lives in roadmap.yaml │
            │  Path (8 weeks, 60 days) · Projects · Library    │
            └─────────────────────────────────────────────────┘
                 ▲ "where am I on the map?"      ▲
   ┌─────────────┴───┐   ┌───────────────┐   ┌──┴──────────────┐
   │ TODAY  (do)     │   │ PRACTICE      │   │ PROGRESS        │
   │ what now, log,  │   │ (drill)       │   │ (reflect)       │
   │ capture         │   │ cards, STAR,  │   │ review, log,    │
   │                 │   │ DSA, mocks    │   │ hours, budget   │
   └─────────────────┘   └───────────────┘   └─────────────────┘
```

**Four primary destinations:** **Today · Plan · Practice · Progress.** Each is a verb: *do, see, drill, reflect*. Plan is content (shared, public); the other three are personal lenses over it.

Why not five with a separate "Projects"? Projects are curriculum (static briefs, deliverables, README template, weeks 2–8), so they belong to the map. They get first-class treatment inside Plan (its own tab and URL) and a persistent "current project" card on Today, which is where the build hours actually happen. Four fits a phone bottom bar with a centre capture button, and Hick's law favours four over five for a daily-use app.

Non-primary surfaces: **Landing** (signed-out `/`), **Settings** (sheet), **Command palette** (`⌘K`), **Quick capture** (`C` / `+`), **Focus mode** (full screen), **Weekly review** (guided flow), **Onboarding** (guided flow), **Make it yours** (forker guide page), **About / Created by** (one page).

### 3.2 URL scheme (drop hash routing)

Anything goes technically, so: Astro **pre-renders every public page as real HTML** (SEO, link previews, shareable deep links, works without JS), and the React workspace hydrates on top. Same URL for both audiences; signed-in users see their progress overlaid.

| URL | Public (signed out) | Workspace (demo or signed in) |
|---|---|---|
| `/` | Landing | Redirects to `/today` (remember last mode) |
| `/today`, `/today/d17` | Sample day with "Try this day" | Your day (or a past/future day) |
| `/plan` | Path overview (all 8 weeks) | Same + your progress |
| `/plan/w3` | Week page (static, indexable) | Same + ticks |
| `/plan/projects`, `/plan/projects/core-1` | Project briefs | Same + deliverables, your links |
| `/plan/library?week=w3&type=docs&prio=must` | Searchable library | Same + done state |
| `/practice`, `/practice/review`, `/practice/stories`, `/practice/dsa`, `/practice/mocks` | Deck preview, sample stories | Your queue |
| `/progress`, `/progress/log`, `/progress/review/w3`, `/progress/budget` | Explains what you'd see, with sample data | Yours |
| `/about`, `/fork` | About + creator; forker guide | Same |
| `/u/:handle` (later) | Read-only public progress | Toggle in Settings |

Hash URLs from v0 (`#/plan`, `#/journal`…) redirect client-side to the new paths for one release.

### 3.3 Mapping: every current page and feature to its new home

| Current page (group) | Feature | New home | Notes |
|---|---|---|---|
| Today (Plan) | Day N of 60, day pager | **Today** header | `[` / `]` change day; `.` back to today |
| Today | Task blocks, check, Focus | **Today** › block list | Next undone block expanded as "Now" |
| Today | Build details (steps, links) | **Today** › build block drawer; canonical in **Plan › Week** | Collapsed by default after first view |
| Today | Daily capture | **Today** › Capture (bottom) and global Quick capture | Same `note:{day}` item |
| Today | Log time (+15m/+30m/+1h × 3 tracks) | Focus mode logs automatically; manual via Quick capture (`45m build`) or block menu "Log time" | Removes 9 buttons from the page |
| Today | This week summary | **Today** › week strip (one line) → links to Plan › Week | |
| Today | Resources this week | **Plan › Week**; Today shows only today's learn resource | Removes duplicate |
| Today | Next checkpoint | **Today** header chip "Checkpoint in 3 days" | |
| Today | Rest day / race day hero | **Today** special states (kept) | |
| Dashboard (Plan) | KPI tiles | **Progress › Overview** (headline + 4 tiles) | Six tiles → one status sentence + four |
| Dashboard | 60-day grid | **Progress › Overview** heat map; also **Plan** path | |
| Dashboard | Hours by track | **Progress › Overview** | |
| Dashboard | Core project bars | **Plan › Projects** + Progress overview row | |
| Plan (Plan) | Weeks list + selected week | **Plan › Path** + **Plan › Week** page | Week becomes a URL, not a selection state |
| Plan | Days chips | **Plan › Week** day row → opens Today for that day | |
| Plan | Checkpoint strip | **Plan › Path** milestones (flags on the path) | |
| Checkpoints (Plan) | Timeline, done/due/overdue | **Plan › Path** milestones + **Progress › Overview** "Milestones" list | Page removed; `G M` / ⌘K "Checkpoints" jumps to the section |
| Resources (Learn and build) | Search, filters, table/cards, done | **Plan › Library** | Filters in URL; ⌘K searches it too |
| Projects (Learn and build) | 4 cores, deliverables | **Plan › Projects** + project page | Adds repo/demo links, eval numbers |
| Projects | README template | Project page › "README checklist" with copy button | |
| Projects | Existing projects, idea verdicts | Project page › "Background" (collapsed) and **About** | Low-frequency content |
| Daily log (Learn and build) | One note per day, list | **Progress › Log** (timeline of captures + weekly notes) | Same `note` items |
| Daily log | Sample entry | Empty state of Capture | |
| Budget (Learn and build) | Spend log vs $20 cap | **Progress › Budget**; add via Quick capture (`$2.40 openai`) | Cost table moves to **Plan › Library › Costs** (content) |
| Interview prep (Interview) | 12 flashcards | **Practice › Review** (spaced) | |
| Interview prep | DSA counters | **Practice › DSA** + Today's DSA block increments it | |
| Interview prep | Mocks | **Practice › Mocks** + Path milestones in week 8 | |
| Interview prep | "What 2026 loops look like" | **Practice** overview intro | |
| STAR stories (Interview) | 8 slots, samples, editor dialog | **Practice › Stories** (inline editor) + in Review deck | Stories become drillable cards |
| Ecosystem (Explore) | 2026 changes | **Plan › Library › "2026 changes"** filter + inline callouts on the relevant week (e.g. MCP spec on W5) | Shown where it matters |
| Ask my learnings (Explore) | Demo chat | **⌘K › "Ask"** mode (hidden until the real Worker ships) | Remove the "coming soon" page |
| About (About) | Intro, tracks, rhythm, fork | **Landing** sections + `/about` | |
| Created by (About) | Bio, links | `/about#creator` + landing footer card | |
| Header | Theme toggle, avatar, sign out | Avatar menu (desktop) / Progress › account (mobile) + ⌘K | |
| Settings dialog | Start date, Start today, skip race | **Settings** sheet; start date also in **Catch-up** flow | |
| Sign-in dialog | Email/password, demo | **Landing** "Try it" (demo, no form) + "Save progress" upgrade prompt | Demo → account import (backlog item) becomes required |
| Footer (14 links) | All pages | Footer: 4 destinations + About, Fork, GitHub, licence | |

**Result:** 14 pages → 4 destinations + landing + about/fork. Nav items a learner sees: 4 (was 4 visible + 10 hidden).

### 3.4 Public landing vs workspace, and switching

- **Signed out, first visit:** `/` = Landing. Header: logo · Plan · About · Fork · **[Try it free]** · Sign in.
- **"Try it" = instant demo.** One click creates a demo workspace in `localStorage`, opens the 3-question onboarding (§4.2), then Today. No email.
- **Upgrade from demo:** a quiet bar after the first ticked block ("Saved in this browser only. **Save to an account** to use it on your phone.") and in Settings. Creating an account **imports the demo rows** (backlog item, now required).
- **Signed in or demo:** `/` redirects to `/today`. Header: logo · Today · Plan · Practice · Progress · ⌘K · Capture · avatar.
- **Workspace → public:** avatar menu "View public site" opens `/` with `?public` (landing without redirect). Plan pages are already public; there is no separate "public mode" of the workspace.
- **Public → workspace:** any personal action (tick, capture, rate a card) on a public page opens a small popover: "Track this? **Try it (no account)** · Sign in". Not a full dialog, not a sign-in wall. The current `gateFocus` (typing opens sign-in) is replaced by this popover.
- Mode indicator always visible in the avatar: "Demo · this browser" or the email initials, plus sync status dot (§5.7).

---

## 4. Key flows (step by step, with click counts)

Counting rule: a click, tap or keystroke-command each count as 1 interaction; typing text counts as 0 extra beyond the field focus.

### 4.1 First visit → understand the plan → try it

| Step | Visitor sees / does | Interactions |
|---|---|---|
| 1 | Lands on `/`. Above the fold: one-line outcome, three facts (60 days · ~145 h · ≤$20/month), the 8-week path as a horizontal strip with week titles, primary **Try it free**, secondary **See the full plan**. | 0 |
| 2 | Scrolls: "A day in the plan" shows a real weekday (Day 9: 50 min learn, 55 min build, 15 min capture) as live, tickable sample blocks (ticks stay local, no prompt). | 0 (scroll) |
| 3 | Scrolls: 4 project cards ("what you'll ship"), interview prep preview (one flashcard, flippable), "Who made this", "Make it yours (fork)". | 0–1 |
| 4 | Clicks a week in the strip → `/plan/w3` week page. | 1 |
| 5 | Clicks **Try it free** (sticky on scroll and on every Plan page). | 1 |
| 6 | Onboarding (§4.2), 3 screens. | 3 |
| 7 | Lands on Today, Day 1 (or "starts in N days" preview of Day 1). | 0 |

**Understand:** 0 clicks (landing answers what/how long/how much/shape). **Try:** 1 click to start, 4 clicks to be on Today with a plan. Today it takes: banner "Sign in or try the demo" (1) → dialog "Continue as demo" (2) → Settings to set start date (3–5), with no overview on the way.

**Forker path:** Landing "Make it yours" → `/fork` (1). That page: (a) "Use this template" GitHub link, (b) a 4-step checklist (edit `meta` and `author`; edit `weeks`; keep ids stable; optional Supabase env vars), (c) a rendered schema summary generated from the Zod schema (field, type, required, example), (d) "Deploy to Cloudflare" steps, (e) `npm test` explains what fails. 2 clicks from landing to GitHub.

### 4.2 Onboarding (pick start date, goals, hours/day, race)

Three screens, each with one decision, a default pre-selected, and **Skip** on every screen (skip = defaults). Progress dots on top. All values editable later in Settings. Total ≤ 45 seconds.

```
Screen 1 · When do you start?
  ( ) Today — Tue 8 Dec          → Day 1 is today
  (•) Next Monday — 14 Dec       → recommended: weeks line up with Mon–Sun
  ( ) Pick a date [ 📅 ]
  "Ends on Fri 12 Feb · 7 checkpoints on the way"   ← live preview
                                         [Skip]  [Next]
Screen 2 · How much time do you have?
  Weekdays  [ 1 h ][•2 h ][ 3 h ]
  Weekends  [ 2 h ][•3–4 h ][ 5 h+ ]
  Preview: "≈17 h/week · 145 h total. Matches the plan."
       or: "≈10 h/week. Blocks shrink; Recommended resources become optional; finish in 60 days at ~60% depth, or stretch to 90 days."  [Keep 60] [Stretch to 90]
                                         [Back] [Next]
Screen 3 · Anything fixed in your calendar?
  The plan includes rest days 55–56 for the Khadakwasla Ultra.   (text from roadmap.yaml race.event)
  ( ) Keep them   (•) I don't have a race — use those days for the plan
  Focus (optional, multi):  [ ] Skip DSA (not interviewing at product cos.)  [ ] Extra interview prep
                                         [Back] [Start Day 1 →]
```

- Click count: **3 interactions** with defaults (Next, Next, Start), or **1** (Skip all → Today).
- The "race" screen only appears if `roadmap.yaml` has a `race: true` phase (forks without one get 2 screens).
- "Goals" are kept to things the plan can act on (DSA on/off, interview emphasis); asking for abstract goals adds friction without changing behaviour.
- Data: `setting:start_date`, `setting:skip_race` (exist); new `setting:hours_weekday`, `setting:hours_weekend`, `setting:skip_dsa`, `setting:pace` — new item ids under the existing `setting` kind, so no migration.
- `plan.ts` change: `tasksFor` scales block minutes by available hours (proportional, floor of 15 min) and, below 12 h/week, drops the second learn resource suggestion. "Stretch to 90" changes the day count used for dates only; task ids stay `d{day}-{index}` on plan days, so saved progress still matches.

### 4.3 Daily loop: open → see today → do → log → reflect (≤3 interactions)

The goal: the *bookkeeping* (ticking, logging hours, opening the capture) costs at most 3 interactions per day; the learning itself is outside the count.

| Step | What happens | Interactions |
|---|---|---|
| Open | App opens on Today (PWA icon on phone, pinned tab on desktop). "Now" card shows the next undone block with its resource link and a **Start** button. Carry-over (if any) is above it. | 0 |
| Do + log | **Start** (or `F`) opens Focus mode: timer, the resource, build steps. On **Done**, the block is ticked *and* the elapsed time is logged to the block's track in one action. Focus offers "Next block" so consecutive blocks chain. | 1 per block start (Done is part of the same session) → typically **1** for the first block, chained thereafter |
| Learned elsewhere | Did it without the timer? Tick the block's checkbox: a toast "Log 50 min to Learn? **Log** · Different" (planned minutes pre-filled). One tap. | 1–2 |
| Reflect | Capture box sits under the last block and auto-focuses when the final block is ticked, with three prompt chips: *Learned / Stuck / Next*. Typing autosaves. | **1** (focus) + typing |
| Close | When all blocks are done (or at 21:00 local if some aren't), a one-line "Close the day" bar: "2 of 3 done. Move *Build: hybrid search* to tomorrow? **Move** · **Skip** · **Leave**". | 1 (optional) |

**Minimum loop: Start → Done (chains) → capture = 3 interactions.** Compare today: tick (1) + 3 separate +time buttons per block (3+) + scroll to capture (1) = 5–8.

Rules:
- Ticking the last block fires a short, reduced-motion-aware celebration and shows tomorrow's first block ("Tomorrow: Contextual retrieval, 50 min").
- The streak increments on the first completed block or the first card review of the day.
- Weekend days show "Deep work" blocks with the same loop; Focus defaults to 45-min intervals with a break prompt for the 135-min build block.

### 4.4 Falling behind: detect → choose → preview → commit

**Detection (computed, never nagging):** a day "counts" if ≥1 block is done, a card was reviewed, or a capture exists. States:
- **On track:** 0 missed plan days in the last 7.
- **Slipping:** 1–2 missed days → unfinished blocks from those days appear in Today's **Carried over** section (max 2 shown, oldest first; the rest collapse into "+3 more from this week"). No banner.
- **Behind:** ≥3 missed days, or a checkpoint passed undone → Today shows one calm card at the top:

```
┌─────────────────────────────────────────────────────────────┐
│ Welcome back. You're 4 days behind plan (last active Thu).   │
│ Pick one — you can change it later:                          │
│  (•) Shift the plan by 4 days   Ends Tue 16 Feb (was Fri 12) │
│      Checkpoints move too. Race day stays fixed. ⓘ           │
│  ( ) Catch up this week   Carry 6 blocks; Recommended        │
│      resources for W3 marked Skipped; +40 min/day for 5 days │
│  ( ) Skip ahead   Mark days 15–18 as skipped; continue Day 19│
│                              [Preview changes]  [Not now]    │
└─────────────────────────────────────────────────────────────┘
```

| Step | Interactions |
|---|---|
| See the card on Today | 0 |
| Choose an option (default pre-selected by heuristic: ≤3 days → Catch up; 4–10 → Shift; >10 → Shift + drop Optional) | 0–1 |
| Preview: a before/after list of dates for the remaining weeks and checkpoints, and which items change state | 1 |
| Confirm | 1 |
| **Total** | **2–3** |

- **Shift** = writes `setting:start_date` forward by N (exists today, now with preview). If the race is kept and the shift would push study days past race day, the preview warns and offers "skip race" or "compress week 8".
- **Catch up** = carry-over + marks this week's non-Must resources `skipped` and adds a visible "+40 min" chip to the next 5 days' build block (no hidden changes).
- **Skip ahead** = marks the missed days' blocks `skipped` (not done). Skipped counts neither as done nor as missed in stats.
- **Streak:** each week grants 2 **rest tokens**, auto-applied to the first missed days, so a weekend off keeps the streak. Planned rest/race days never count. The streak card shows "3 rest tokens used this month", not a broken flame.
- **Undo:** every option is reversible from Settings › Plan history (a list of shifts with dates; undo restores the previous start date and clears `skipped` marks made by that action).
- Data: task value becomes `true | "skipped"` (jsonb, no migration); rest tokens are derived, not stored; plan history entries need a new kind `plan_event` → **new migration** (check constraint) per CLAUDE.md.

Entry points: the card on Today; ⌘K "Reschedule…"; Settings › Plan; Weekly review step 2.

### 4.5 Weekly review ritual (Sunday, ~10 minutes)

Today the plan has a 30-min "Weekly review" task on weekends with no structure. Make that block open a 5-step guided flow at `/progress/review/w3`. Each step is one screen, one decision; `Enter` advances.

| Step | Content | Interactions |
|---|---|---|
| 0 | Start from the Weekly review block on Today (or `G R`, or Sunday banner on Progress). | 1 |
| 1. Look back | Auto summary: blocks done 14/18, hours by track vs target, cards reviewed, streak, spend this week. "Compared with last week: +2.5 h build." Nothing to fill. | 1 (Next) |
| 2. Loose ends | Every unfinished block and Must resource of the week as a list with per-row **Carry / Skip / Drop** segmented control (default Carry for Must, Skip for others). "Apply defaults" button. | 1 (apply defaults) or per-row |
| 3. Checkpoint | If this week has a checkpoint: "Day 14: Eval set labelled; cost logging on" **Done / Not yet** + optional evidence link (repo, post). | 1 |
| 4. Write the note | Weekly note with 4 prompts pre-filled from captures: *Shipped · Learned · Stuck · Next week I will…*. Each prompt lists that week's capture lines tagged with it so writing is mostly editing. Autosaves to `note:week-w3`. | 1 (focus) + typing |
| 5. Look ahead | Next week's title, three tracks, Must resources, project milestone, and any 2026 ecosystem callout. "Pin" one resource to Monday. **Finish review**. | 1 |
| **Total** | | **6 interactions** + writing |

Weekly notes appear in Progress › Log interleaved with daily captures and are the natural source for the "Ask my learnings" index later.

### 4.6 Interview prep loop with spaced repetition

**Deck:** 12 design questions (`questions`) + 8 STAR prompts (`stars`) + optionally user cards (later). One deck, three filters: *Design · Stories · All*.

**Scheduler:** FSRS (e.g. `ts-fsrs`, MIT) with desired retention 0.9; four buttons Again/Hard/Good/Easy (Hard is a pass, Again a lapse, per Anki guidance). Two plan-specific constraints:
1. **Release schedule:** a card enters the deck in the week its topic is taught (map question → week in `roadmap.yaml`, e.g. `rag-10m-acl: w4`; new optional `week` field, default w1). Avoids reviewing agent safety in week 1.
2. **Deadline clamp:** no interval beyond the mock/interview date (day 57 by default); in the last 10 days, everything not "Solid" is due daily. Anki optimises lifetime retention; this plan optimises for a date.

**Daily presence:** Today shows "Review · 5 due · ~6 min" as a compact block (not a task; counts toward streak). On mobile it's the first card under "Now".

| Step | Interactions |
|---|---|
| Open review (Today chip, `G I`, or bottom-nav Practice) | 1 |
| Card: question; "Answer out loud first" + optional 60-s talk timer; **Reveal** (`Space`) | 1 |
| Outline points; for STAR cards your own S/T/A/R (or the sample with a "write yours" nudge) | 0 |
| Rate (`1`–`4`); next card shows. Button labels show the next interval ("Good · 4 d") | 1 |
| End: "5 reviewed · next due tomorrow (3)" + "Weakest: Semantic cache. **Open its resources**" | 0–1 |

**Per card: 2 interactions** (reveal, rate). A session of 5: 11.

Also in Practice:
- **Stories:** 8 slots as cards with a fill meter (S/T/A/R each 0/1) and a "has a number" check (the R must contain a digit; prompts say "Use real eval numbers from your projects"). Inline editing, no modal. Link a story to a project (core-1…4) so project numbers can be pulled in.
- **DSA:** 8 topics with targets; the Tue/Thu DSA block's Done adds +1 to the current week's topic automatically (with an "it was 3 problems" stepper). Streaks-style "2 sessions this week ✓".
- **Mocks:** 4 mocks as milestones with date, a scorecard after each (communication, design, cost, evals, safety; 1–4) and "turn weak spots into cards".
- Data: flashcard value changes from `'again'|'good'|'easy'` to `{ due, stability, difficulty, reps, lapses, last }` (jsonb; read old strings as "reviewed once"). Story review state can reuse `flashcard` with id `star-s1`. Mock scorecards: value on existing `mock` kind becomes an object. No migration needed unless user-created cards ship (new kind `card` → migration).

### 4.7 Project work flow

Entry points: Today's build block ("Core 1 · RAG v2 · step 3 of 7"), Plan › Projects, ⌘K "Core 1".

Project page `/plan/projects/core-1`:

```
Core 1 · "Ask Sanket" RAG v2           Weeks 2–4 · 9/17 steps · 2/4 deliverables
Proves: Taking RAG from demo to measured quality
[Repo URL ______] [Live demo ______]   ← your links, inline-editable
─ Build steps (all weeks, grouped by week; current week expanded) ───────
  W2 ▾ ☑ Map the current pipeline … ☐ Run v1 over the set …
  W3 ▸ 0/6     W4 ▸ 0/5
─ Results (your numbers) ─ accuracy · faithfulness · p95 latency · cost/query
  [before ___] [after ___]  → feeds STAR stories and the README checklist
─ Deliverables ─ ☐ README ☐ Architecture diagram ☐ Eval results ☐ Demo video
─ README checklist ─ 5 prompts from readme_template · [Copy as Markdown]
─ Study first ─ links into Library    ─ Background (existing projects, idea verdicts) ▸
```

| Step | Interactions |
|---|---|
| From Today, open project via build block title | 1 |
| Tick the step you finished (the next step is auto-focused) | 1 |
| Paste repo link / numbers (inline, autosave) | 1 |
| Tick deliverable | 1 |
| Copy README skeleton with numbers filled in | 1 |

Build steps today live under weeks (`build_steps`); the project page aggregates steps from all weeks whose `project` matches. Results and links are new item ids; they need a new kind (`project_field`) → **migration**.

### 4.8 Finding a resource

Three routes, fastest first:

1. **⌘K, type "rerank"** → results grouped *Resources · Weeks · Cards · Projects*; each resource row shows week, type, priority, done state. `Enter` opens the URL in a new tab; `⌘Enter` opens its drawer; `X` toggles done without leaving. **2 interactions** (open palette, Enter).
2. **From the week** (most common): Today's learn block links the resource directly (0 extra clicks); Plan › Week lists the week's resources grouped Must / Recommended / Optional.
3. **Library** `/plan/library`: search field focused on load (`/`), filter chips with counts (Week · Type · Priority · Status · Cost free/paid · "Verified ≤90 days"), default filter = current week + Must. List view by default on mobile, table on desktop (keep the view toggle). Clicking a row opens a **side drawer** (roadmap.sh pattern): why it matters, time, cost, verified date, licence note ("link-only"), which day it's scheduled, "Mark reading / done / skipped". **3 interactions** (Library, filter, open).

Filters live in the URL, so "W5 security docs" is a shareable link. Stale entries (`verified_on` older than 90 days or missing) get a "Recheck" badge in the drawer only, not in the list, to reduce noise.

---

## 5. Interaction patterns

### 5.1 Command palette (`⌘K` / `Ctrl K`, also a visible search button in the header and on mobile top bar)

Opens with an empty query showing **contextual suggestions** first (Linear/Raycast style), then sections when typing. Fuzzy match on titles and synonyms.

| Section | Items |
|---|---|
| **Suggested (empty query)** | Start next block (*Build: hybrid search*) · Review 5 due cards · Write today's capture · Open this week (W3) · Resume Core 1 |
| **Go to** | Today · Plan · Week 1–8 (by number or title: "W3", "RAG core") · Projects / Core 1–4 · Library · Practice · Review · Stories · DSA · Mocks · Progress · Log · Weekly review · Budget · Milestones · Settings · About · Make it yours |
| **Do** | Start focus · Mark next block done · Log time… (opens inline "45m build") · Add spend… · Quick capture… · Go to day… ("day 17", "yesterday", "next Monday") · Reschedule / catch up… · Start weekly review · Toggle dark mode · Toggle shortcuts · Export my data (JSON) · Sign out |
| **Search** | Resources (title, why) · Questions · Stories · Checkpoints · Your captures and weekly notes (signed-in only, client-side) · Ecosystem entries |
| **Ask** (feature-flagged) | "Ask the plan: …" → answer with source chips; replaces the Ask page when the Worker ships |

Behaviour: `↑↓` move, `Enter` run, `⌘Enter` alternate (open drawer / open in new tab), `Tab` cycles sections, `Esc` closes and restores focus. Recent items persist per device. Prefix filters: `>` actions only, `#` resources, `?` ask.

### 5.2 Keyboard shortcuts (`?` shows the sheet; all single-key shortcuts can be turned off in Settings, WCAG 2.1.4)

| Scope | Keys | Action |
|---|---|---|
| Global | `⌘K` / `Ctrl K` | Command palette |
| Global | `C` | Quick capture |
| Global | `G T` · `G P` · `G I` · `G O` | Today · Plan · Practice (Interview) · Progress (Overview) |
| Global | `G W` · `G L` · `G J` · `G R` | Current week · Library · Projects · Weekly review |
| Global | `/` | Focus search on Library, filter on lists |
| Global | `?` | Shortcut sheet |
| Today | `J` / `K` | Next / previous block |
| Today | `X` | Toggle selected block done |
| Today | `F` | Focus mode on selected block |
| Today | `[` / `]` / `.` | Previous day / next day / back to today |
| Today | `N` | Jump to capture |
| Focus mode | `Space` · `D` · `Esc` | Pause/resume · Done (tick + log) · Exit (asks to log time) |
| Review | `Space` · `1 2 3 4` · `E` · `U` | Reveal · Again/Hard/Good/Easy · Edit card or story · Undo last rating |
| Lists | `X` · `Enter` · `O` | Toggle done · open drawer · open link |
| Dialogs/drawers | `Esc` | Close, return focus to the trigger |

### 5.3 Quick capture (`C` on desktop, centre `+` on mobile bottom bar)

One input, smart parsing with a preview chip before Enter. Default destination is today's log.

| Typed | Parsed as | Preview chip |
|---|---|---|
| `contextual BM25 beat plain BM25 on multi-hop` | Append line to today's capture | "→ Day 17 log" |
| `45m build` / `1.5h learn` | Hours entry | "→ Log 45 min · Build" |
| `$2.40 openai embeddings` | Spend entry | "→ Spend $2.40 · OpenAI · 'embeddings'" (budget bar shows remaining) |
| `stuck: lychee rate limits` | Log line tagged Stuck | "→ Day 17 log · Stuck" (feeds weekly review step 4) |
| `done hybrid` | Ticks matching block of today | "→ Mark 'Build: hybrid search' done" |
| `card: When skip RAG? / Under ~200k tokens…` (later) | New flashcard | "→ New card · due tomorrow" |

After saving: toast "Saved to Day 17 log · **Undo**" (5 s). Hours and spend are append-only (convention), so Undo writes a reversing entry rather than deleting, or deletes only within the 5-s window before the write is flushed (preferred: the outbox holds writes for 5 s, so Undo cancels the write; see 5.7).

### 5.4 Inline editing

- Captures, weekly notes, STAR fields, project links and numbers: edit in place, autosave on pause (800 ms) and blur; "Saved" micro-status next to the field; no modal.
- STAR editor dialog → inline expandable card with four labelled fields and a "Show sample" toggle.
- Hours/spend entries in Progress: each row has a menu (Correct / Reverse). "Correct" writes a reversing entry + a new entry and shows both as one row with a "corrected" note.
- Start date: inline date in Plan header ("Started Mon 28 Sep · change") opens the Shift preview (§4.4), never a raw date change.

### 5.5 Progressive disclosure

| Level | What is visible | Example |
|---|---|---|
| 1. Glance | One status line + the next action | Today: "Day 17 · W3 RAG core · 1 of 3 done · Now: Hybrid search 55 min [Start]" |
| 2. Scan | Collapsed rows with key metadata | "Later today: DSA two pointers · 30 min", "Carried over (2)" |
| 3. Detail | Drawer / expanded row | Build steps, links, "why" for a resource, card outline |
| 4. Deep | Own page | Week page, project page, full library, full log |

Defaults: build details collapsed after the learner has expanded them once this week; "Background" sections collapsed; the 60-day heat map shows weeks as rows of 7 so it reads like a calendar.

### 5.6 Empty and special states (write them, don't leave blank panels)

| Where | State | Copy and action |
|---|---|---|
| Today | Before start date | "Day 1 is Mon 14 Dec (in 6 days). Preview Day 1 · Read week 1 · Start today instead" |
| Today | All done | "Day 17 done. 2 h 10 min logged. Tomorrow: *Contextual retrieval*, 50 min." + capture if empty |
| Today | Rest / race day | Keep current heroes; add "Log the race" capture prompt |
| Today | After day 60 | "Plan complete." Summary + "Make your hub public" + "Start a second pass (practice mode)" |
| Capture | Empty | Prompt chips + the current sample ("Learned: top-p cuts the long tail…") |
| Review | Nothing due | "All caught up. Next card due Thu. New cards unlock with week 4." + "Practice anyway" (cram, does not affect schedule) |
| Stories | Slot empty | The prompt + "Start from a project": pick Core 1 → S/T pre-filled from the project summary |
| Log | No entries | "Your captures land here. One line a day is enough." + sample |
| Budget | No spend | "$0 of $20 this month. Log spend with `C` then `$2 openai`." |
| Library | No results | "No match for 'graph db'. Clear filters (3) · Search all weeks" |
| Any | Offline | Neutral chip "Offline · changes saved on this device" (not an error banner) |
| Any | Supabase table missing (fork) | Keep the current specific message; link to `/fork#supabase` |

### 5.7 Offline and optimistic behaviour

- **PWA:** installable; service worker precaches the app shell, `roadmap.yaml`-derived JSON and fonts. All pages work offline in demo mode and signed-in mode (reads from a local mirror).
- **Local-first writes:** every write goes to an IndexedDB **outbox** and the in-memory state immediately (optimistic), then syncs. Rows are already one-per-item (`kind:item_id`), so per-row last-write-wins by `updated_at` is safe; append-only hours/spend never conflict.
- **Revert only on a real rejection**, not on network failure. Today's behaviour (revert on any failure) loses offline work. New rule: network errors → keep and retry with backoff; 4xx (RLS, validation) → revert that row and show a specific error with the item name ("Couldn't save 'Hybrid search' done: you were signed out. Sign in to retry.").
- **Sync status** in the avatar: ● Saved · ◐ Syncing 3 · ○ Offline (3 waiting). Click shows the queue.
- **Notes:** drafts stored locally on every keystroke; never lost; conflict (edited on two devices while offline) shows both versions with "Keep mine / Keep other / Merge" (rare; acceptable).
- **Undo window:** writes sit 5 s in the outbox before flushing so toasts can cancel them cleanly (consistent with the append-only rule).

### 5.8 Mobile navigation

```
┌──────────────────────────────────────┐
│ ◧ Learning Hub      Day 17   🔍  (SR)│  top bar: logo, day pill (tap = day picker), search(⌘K), avatar
├──────────────────────────────────────┤
│              … screen …              │
├──────────────────────────────────────┤
│  ◉ Today   ▦ Plan   (＋)   ◆ Practice  ▤ Progress │
└──────────────────────────────────────┘
```

- Bottom bar: 4 destinations + centre **capture** button. Labels always shown (no icon-only). Badge on Practice = due cards; dot on Today = carried-over items.
- Bar hides on scroll down, returns on scroll up; never hidden in Focus mode (Focus has its own controls). Respects `safe-area-inset-bottom`.
- Secondary navigation inside a destination = top segmented tabs (Plan: Path / Projects / Library; Practice: Review / Stories / DSA / Mocks; Progress: Overview / Log / Budget).
- Swipe left/right on Today changes day (with buttons as the accessible alternative, WCAG 2.5.1).
- Touch targets ≥ 44×44 px; the block checkbox hit area is the whole left gutter.

### 5.9 Other patterns

- **Drawers over page jumps** for resources, days and cards (keeps context; URL updates with `?item=` so it's linkable and Back closes it).
- **Toasts with Undo** for all destructive or bulk actions (skip, shift, clear filters).
- **Notifications (opt-in, PWA push or email digest, later):** one daily reminder at the user's chosen time *only if* nothing is done yet; one Sunday "weekly review" nudge. No streak-loss guilt copy.
- **Data ownership:** Settings › Export (JSON of all rows) and Delete account; fits "personal progress never goes in git".

---

## 6. Wireframes (desktop ≥1100 px and mobile 375 px)

Resource and task titles inside the wireframes are illustrative; real screens render them from `roadmap.yaml`.

### 6.1 Landing (signed out) — desktop

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ◧ Learning Hub          Plan   About   Make it yours        [Sign in] [Try it free] │
├──────────────────────────────────────────────────────────────────────────────┤
│  AI Architect in 60 days                                                      │
│  Interview-ready for senior AI roles: learn, build 4 real projects,           │
│  and drill the interview — in ~2 hours a day.                                 │
│  [ Try it free — no account ]   See the full plan →                           │
│                                                                              │
│  60 days     ~145 hours     4 shipped projects     ≤ $20/month               │
│                                                                              │
│  ── The 8 weeks ─────────────────────────────────────────────────────────── │
│  W1 LLMs + APIs → W2 Prompting, evals → W3 RAG core → W4 Advanced RAG        │
│  → W5 Agents, MCP, security → W6 Frameworks, tracing → W7 Data + AI platform │
│  → W8 LLMOps, cost → Rest + race (55–56) → Final days (57–60)                │
│  (each node: title, days, project badge; click → /plan/wN)                   │
├──────────────────────────────────────────────────────────────────────────────┤
│  A day in the plan (Day 9, Tuesday)                │  What you'll ship          │
│  ☐ Learn 50m  Anthropic prompt engineering guide  │  [1] Ask Sanket RAG v2    │
│  ☐ Build 25m  Core 1: label the eval set           │  [2] RunCoach AI v2       │
│  ☐ DSA 30m    Two pointers · 2–3 problems          │  [3] Research Desk        │
│  ☐ Capture 15m  What did you learn?                │  [4] LLM Gateway          │
│  (tickable sample, local only)                     │  Each: README, diagram,   │
│                                                    │  evals, 2-min demo        │
├──────────────────────────────────────────────────────────────────────────────┤
│  Interview prep that sticks: [flippable sample card]   Spaced review · 8 STAR stories · 4 mocks │
├──────────────────────────────────────────────────────────────────────────────┤
│  Who made this (photo, 2 lines, links)   │  Make it yours: fork, edit one YAML file, deploy → │
└──────────────────────────────────────────────────────────────────────────────┘
```

Landing — mobile: same order, single column; week strip becomes a vertical list of 8 rows (week, title, days); sticky bottom bar `[Try it free]`.

### 6.2 Today — desktop

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ ◧ Learning Hub   Today  Plan  Practice  Progress        [🔍 Search ⌘K] [＋ C] (SR●)│
├───────────────────────────────────────────────────────────────────────────────┤
│ ‹ Day 17 of 60 › Wed 14 Oct · W3 RAG core     🔥 12   ⚑ Checkpoint in 4 days   │
│ ▓▓▓▓▓▓░░░░ 1 of 3 done · 1 h 05 planned left                                   │
├──────────────────────────────────────────────────┬────────────────────────────┤
│ CARRIED OVER (1)                                 │ REVIEW                     │
│ ☐ Build · Rerank top-20 with a cross-encoder  ⋯  │ 5 cards due · ~6 min       │
│                                                  │ [Start review]  (R)        │
│ NOW                                              ├────────────────────────────┤
│ ┌──────────────────────────────────────────────┐ │ CORE 1 · RAG v2            │
│ │ Learn · 50 min                               │ │ Step 3 of 7 · Week 3       │
│ │ Supabase hybrid search (RRF)  ↗             │ │ ▓▓▓░░░░ 2/4 deliverables   │
│ │ Why: BM25 + vector fused in one SQL query   │ │ Open project →             │
│ │ [▶ Start focus  F]   ☐ Done   ⋯              │ ├────────────────────────────┤
│ └──────────────────────────────────────────────┘ │ THIS WEEK                  │
│ LATER TODAY                                      │ Learn  Chunking, hybrid…   │
│ ☐ Build · 55 min  Core 1: hybrid search + RRF ▸  │ Build  Core 1: RAG v2      │
│ ☐ Capture · 15 min                               │ Intv.  Caching, sharding   │
│                                                  │ Week page →                │
│ CAPTURE                                          ├────────────────────────────┤
│ [Learned] [Stuck] [Next]                         │ HOURS THIS WEEK            │
│ ┌──────────────────────────────────────────────┐ │ 9.5 / 17 h  L▓ B▓▓ I▓      │
│ │ …                                            │ │ (logged by Focus; + via C) │
│ └──────────────────────────────────────────────┘ │                            │
│ Saved · Day 17 log                               │                            │
└──────────────────────────────────────────────────┴────────────────────────────┘
```

Changes vs now: side column shrinks from 4 panels (log time ×9 buttons, this week, resources, checkpoint) to Review, Current project, This week (3 lines), Hours (read-only). Resources-this-week moves to the week page; the checkpoint moves to a header chip.

### 6.3 Today — mobile

```
┌─────────────────────────────┐
│ ◧  ‹ Day 17 ›  🔍  (SR●)    │
│ Wed 14 Oct · W3 RAG core    │
│ ▓▓▓░░░░ 1/3 · 🔥12 · ⚑ 4d   │
├─────────────────────────────┤
│ Welcome back… (only when    │
│ behind; one card, §4.4)     │
├─────────────────────────────┤
│ NOW                         │
│ Learn · 50 min              │
│ Supabase hybrid search ↗    │
│ [▶ Start]        [☐ Done]   │
├─────────────────────────────┤
│ 5 cards due · 6 min  [Review]│
├─────────────────────────────┤
│ LATER TODAY                 │
│ ☐ Build · 55m Hybrid + RRF ▸│
│ ☐ Capture · 15m             │
│ Carried over (1) ▸          │
├─────────────────────────────┤
│ CAPTURE  [Learned][Stuck]…  │
│ [__________________________]│
├─────────────────────────────┤
│ Core 1 · step 3/7 →         │
├─────────────────────────────┤
│ ◉Today ▦Plan (＋) ◆Practice ▤Progress │
└─────────────────────────────┘
```

### 6.4 Plan — Path (desktop)

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ Plan     [Path] [Projects] [Library]          Started Mon 28 Sep · change      │
│ 60 days · 28 Sep – 26 Nov · ~145 h · Learn, Build, Interview every week        │
├──────────────────────────────┬────────────────────────────────────────────────┤
│ PATH                          │ WEEK 3 · Days 15–21 · 12–18 Oct      [Open ↗] │
│ ●─ W1 How LLMs work      ✓    │ RAG core                                      │
│ │   ⚑ Day 7 Hub live ✓        │ Learn     Chunking, pgvector, hybrid BM25…    │
│ ●─ W2 Prompting, evals   ✓    │ Build     Core 1: RAG v2, measured vs v1      │
│ │   ⚑ Day 14 Evals ✓          │ Interview Load balancing, caching, sharding   │
│ ◉─ W3 RAG core  ← you, Day 17 │ ─ Days ─ [Mon15✓][Tue16✓][Wed17◐][Thu18]…     │
│ │                             │ ─ Build steps (Core 1) ─ 2/6 ▸                │
│ ○─ W4 Advanced RAG            │ ─ Must (4) ─ ☑ Pinecone chunking ☐ Contextual │
│ │   ⚑ Day 28 Core 1 live      │   retrieval ☐ Supabase hybrid ☐ …             │
│ ○─ W5 Agents, MCP   ⓘ 2026   │ ─ Recommended (3) ▸   Optional (1) ▸          │
│ ○─ W6 …                       │ ─ 2026 note ─ (if any)                        │
│ ○─ W7 …   ○─ W8 …             │ ─ Interview cards unlocked this week (2) ─    │
│ ◌─ Days 55–56 Rest + race     │                                               │
│ ○─ Final days  ⚑ Day 60    │                                               │
├──────────────────────────────┴────────────────────────────────────────────────┤
│ Toggle: [Path] [Calendar] — calendar = 60-day grid (Mon–Sun rows), same states │
└───────────────────────────────────────────────────────────────────────────────┘
```

Public visitors see the same screen without ticks and with "Try it" in the week panel. Mobile: Path is a single vertical list; tapping a week navigates to `/plan/w3` (full page, same sections stacked), not a split view.

### 6.5 Plan — Library (desktop) and mobile

```
Desktop
┌───────────────────────────────────────────────────────────────────────────────┐
│ Plan  [Path] [Projects] [Library]                                             │
│ [🔍 Search 55 resources  /]                                                    │
│ Week: [W3 ×]  Type: [All▾]  Priority: [Must ×]  Status: [Not done▾]  [2026 changes] [Costs] │
│ 4 results · clear filters                                     [Table|Cards]   │
│ ☐  Contextual Retrieval (Anthropic)   Essay  W3  Must  1 h  Free   ▸          │
│ ☐  Supabase hybrid search             Docs   W3  Must  1 h  Free   ▸          │
│ …                                                         ┌── drawer ───────┐ │
│                                                           │ Title ↗         │ │
│                                                           │ Why it matters  │ │
│                                                           │ 1 h · Free      │ │
│                                                           │ Scheduled Day 17│ │
│                                                           │ Verified 25 Sep │ │
│                                                           │ (To do|Reading| │ │
│                                                           │  Done|Skipped)  │ │
│                                                           └─────────────────┘ │
└───────────────────────────────────────────────────────────────────────────────┘
Mobile: search field, horizontally scrolling filter chips, card list (title, week·type·priority·time, check on the left), drawer = bottom sheet.
```

### 6.6 Plan — Project page (desktop); mobile stacks the same sections

See §4.7 layout. Header shows weeks, step progress, deliverable progress; left column steps/results/deliverables, right column "Study first" links, README checklist with Copy, Background (collapsed).

### 6.7 Practice — Review session (desktop and mobile)

```
Desktop
┌───────────────────────────────────────────────────────────────────────────────┐
│ Practice   [Review 5] [Stories 3/8] [DSA 21/50] [Mocks 0/4]                    │
├───────────────────────────────────────────────────────────────────────────────┤
│ Due today 5 · New 2 · Solid 4/20          Filter: [All] [Design] [Stories]    │
│ ┌───────────────────────────────────────────────────────────────────────────┐ │
│ │ DESIGN · card 2 of 5 · last seen 4 days ago                               │ │
│ │ Design RAG over 10M documents with per-user access control.               │ │
│ │                                                                           │ │
│ │ Answer out loud first.   [⏱ 60 s talk timer]                              │ │
│ │                          [ Reveal outline  Space ]                        │ │
│ └───────────────────────────────────────────────────────────────────────────┘ │
│  after reveal:  • ACLs as chunk metadata; filter inside the vector query …    │
│  [Again 1 · 10m] [Hard 2 · 1d] [Good 3 · 4d] [Easy 4 · 9d]                     │
│  Weakest topics: Semantic cache · Text-to-SQL → resources                      │
└───────────────────────────────────────────────────────────────────────────────┘
Mobile: card fills the screen; Reveal is a full-width bottom button; the four ratings are a 2×2 grid of large buttons at the bottom (thumb zone); progress "2/5" in the top bar.
```

Practice landing (no session running): "5 due · Start review" hero, then Stories grid (8 tiles with S/T/A/R fill dots and a "has number" check), DSA (8 rows with +/− and weekly "2 sessions" ring), Mocks (4 milestones with dates and scorecards), and the "What 2026 loops look like" note.

### 6.8 Progress — Overview (desktop) and mobile

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ Progress   [Overview] [Log] [Budget]                     [Start weekly review]│
├───────────────────────────────────────────────────────────────────────────────┤
│ Day 24 of 60 · 41% of blocks · On track (1 day carried) · ends Thu 26 Nov     │
│ ┌─────── 60 days (Mon–Sun rows) ───────┐  ┌──── This week vs last ─────────┐ │
│ │ W1 ■■■■■■■                           │  │ Blocks 14/18   (+3)             │ │
│ │ W2 ■■■◧■■■                           │  │ Hours  15.5 h  (+2.5)           │ │
│ │ W3 ■■◧□□□□  ⚑                        │  │ Cards  23 reviews               │ │
│ │ …  ◌ rest  ★ race                    │  │ Streak 12 · 1 rest token used   │ │
│ └──────────────────────────────────────┘  └────────────────────────────────┘ │
│ Hours by track  Learn 14/45  Build 22/65  Interview 6/35   (bars + numbers)    │
│ Milestones  ✓ D7 Hub live  ✓ D14 Evals  ○ D28 Core 1 live (in 4 d)  …         │
│ Projects    [1] ▓▓░░ 2/4   [2] ░░░░   [3] ░░░░   [4] ░░░░                     │
│ Resources 18/55 (Must 15/30) · Cards solid 4/20 · Spend $7.10 / $20           │
│ [Export my data]   [Make my progress public (later)]                          │
└───────────────────────────────────────────────────────────────────────────────┘
Mobile: headline sentence, heat map (7 columns), "This week vs last" as a 2×2 stat grid, then collapsible sections (Hours, Milestones, Projects, Totals).
```

Progress › Log: reverse-chronological timeline; each day shows capture text, blocks done, hours; weekly notes as larger cards; filter by tag (Learned/Stuck/Next) and search. Progress › Budget: month bar ($ of cap), entries list with Correct/Reverse, cost table link to Library › Costs.

### 6.9 Command palette and quick capture

```
┌──────────────────────────────────────────────────┐
│ 🔍 rerank_                                        │
├──────────────────────────────────────────────────┤
│ RESOURCES                                         │
│ ▸ Cohere Rerank docs      W4 · Docs · Must  ☐    │
│   Sentence-transformers cross-encoders  W3 …     │
│ WEEKS                                             │
│   W3 RAG core — "reranking"                       │
│ CARDS                                             │
│   Design RAG over 10M documents…                  │
│ ↵ open · ⌘↵ details · X done · esc close          │
└──────────────────────────────────────────────────┘
Quick capture: one-line input centred (desktop) / bottom sheet above keyboard (mobile), parse chip under it: "→ Log 45 min · Build".
```

### 6.10 Focus mode (full screen, both sizes)

Block title, resource link, timer (count-up with planned minutes as a ring), build steps checklist for build blocks, capture field at the bottom, buttons: Pause · Done (tick + log) · Exit. Mobile: keeps screen awake (Wake Lock API) with a visible toggle.

---

## 7. Accessibility requirements (WCAG 2.2 AA as the floor)

**Structure and semantics**
1. One `<h1>` per screen; headings in order; landmarks: `header`, `nav[aria-label="Main"]`, `main`, `footer`; bottom nav is a `nav[aria-label="Main"]` (only one rendered per breakpoint).
2. "Skip to main content" link first in tab order; also "Skip to Now" on Today.
3. Checkboxes are real `<input type="checkbox">` (or `role="checkbox"` with `aria-checked`) with labels that name the item: "Mark 'Contextual Retrieval' done". Tri-state resource status uses a radio group or a labelled select, not colour.
4. Current page: `aria-current="page"` on nav items; current day on grids `aria-current="date"`.
5. The 60-day heat map is a `<table>` (rows = weeks, columns = Mon–Sun) with each cell's accessible name "Day 17, Wed 14 Oct, 1 of 3 blocks done, checkpoint"; plus a text summary above it ("17 days done, 3 partial, 4 not started"). The path is an ordered list.
6. Charts (hours bars, budget bar) use `role="img"` with an `aria-label` that states the numbers, or are plain text with a decorative bar.

**Keyboard and focus**
7. Everything works by keyboard; visible focus indicator ≥ 2 px with ≥ 3:1 contrast (2.4.7, 2.4.11/2.4.13); focused elements are never hidden under the sticky header or bottom bar (2.4.11 Focus Not Obscured).
8. Single-character shortcuts can be turned off or remapped and only fire when focus is not in a text field (2.1.4).
9. Dialogs, drawers, palette and Focus mode trap focus, close on `Esc`, and return focus to the trigger. Drawers that are non-modal (resource details) do not trap focus.
10. Roving tabindex for lists of blocks/cards (`J/K` mirror arrow keys).

**Pointer and touch**
11. Targets ≥ 24×24 CSS px minimum (2.5.8), 44×44 for primary mobile controls; ratings buttons and bottom nav ≥ 48 px tall.
12. Every gesture has a button alternative: swipe between days ↔ ‹ › buttons (2.5.1); any drag (reordering carried-over blocks) has Move up/down menu items (2.5.7).

**Perception**
13. Text contrast ≥ 4.5:1 (body) / 3:1 (large, UI components, focus rings) in light and dark themes; checked by token-level tests in the design system.
14. Track identity (Learn/Build/Interview/Capture) never by colour alone: text label + icon/shape; heat-map states use pattern/shape (empty, half, full, dot for checkpoint) as well as colour.
15. Respect `prefers-reduced-motion` (no confetti, no pulsing current-day node; use static highlight) and `prefers-color-scheme` as the default theme.
16. Reflow at 320 px and 400% zoom with no horizontal scroll except the Library table (which switches to cards below 640 px).
17. Dates: visible short form ("Wed 14 Oct") with full form in accessible name; times as "50 minutes", not "50m", in accessible names.

**Status and time**
18. Save status, toasts and sync changes announced via a polite `aria-live` region ("Saved", "Offline, 3 changes waiting"); errors via `role="alert"` with the item named and the fix stated.
19. Toasts with Undo stay ≥ 5 s, pause on hover/focus, and Undo is also available from ⌘K "Undo last action" (2.2.1).
20. Focus timer: no auto-advance or time-out of user content; timer announcements only on start, pause, and done (not every second); a `<time>` element with accessible text.
21. Flashcard reveal button uses `aria-expanded` and moves focus to the revealed outline heading; rating buttons include the next interval in their name ("Good, next review in 4 days").

**Forms and auth**
22. Labels on every field (no placeholder-only); autosave fields announce "Saved"; sign-in supports password managers (`autocomplete="email"`, `current-password`, `new-password`) and shows/hides password with a button (3.3.8 Accessible Authentication: no cognitive tests).
23. Error messages next to the field, referenced by `aria-describedby`; onboarding steps announce "Step 2 of 3".

**Content**
24. `lang="en"` on `<html>`; external links say "opens in a new tab" (visually as ↗ with sr-only text).
25. Plain language at roughly grade 8 reading level for UI copy; no guilt language for missed days.

**Testing**
26. axe-core in CI on every pre-rendered page and on the hydrated Today/Practice screens (Playwright); manual pass each release with VoiceOver (iOS Safari, macOS) and NVDA (Firefox); keyboard-only walkthrough of flows 4.2–4.6.

---

## 8. Implementation notes that affect the data model (per CLAUDE.md conventions)

| Change | Storage | Migration? |
|---|---|---|
| Onboarding hours, pace, skip DSA | new ids under `setting` | No |
| Skipped blocks / resources | value `"skipped"` on `task` / `resource` | No (jsonb) |
| Resource "reading" state | value `"reading"` on `resource` | No |
| FSRS state for cards and stories | object value on `flashcard` (`star-s1` ids for stories) | No; read legacy strings |
| Mock scorecards | object value on `mock` | No |
| Weekly notes | `note:week-w3` | No |
| Plan history (shifts, catch-up actions, undo) | new kind `plan_event` | **Yes**: `Kind` + check constraint + `rls_check.sql` unchanged (same table) |
| Project links and result numbers | new kind `project_field` | **Yes** |
| User-created cards (later) | new kind `card` | **Yes** |
| Question release week | optional `week` on `questions` in `roadmap.yaml` + Zod | No (content) |
| Public progress page (later) | `setting:public_handle` + a view/RPC exposing only aggregates | Yes (view + policy) |

Routing moves from hash to path routes with Astro pre-rendering of Plan, Week, Project, Library and Landing; this is the biggest technical change and should land first so the visual redesign has stable URLs.

## 9. Suggested build order

1. Path routes + Landing + Plan (Path/Week/Projects/Library) pre-rendered: biggest win for visitors and forkers; `/fork` page.
2. Today simplification (Now / Later / Carried over, Focus logs time, capture prompts) + Quick capture + ⌘K.
3. Practice with FSRS + stories in the deck.
4. Progress (Overview, Log, Budget) + Weekly review flow.
5. Catch-up / reschedule flow + rest tokens (needs `plan_event` migration).
6. PWA offline outbox + sync status.
7. Onboarding pace scaling in `plan.ts` (with tests in `plan.test.ts`).

## 10. How we'll know it worked

- Visitor: % of landing visits that click "Try it" (target ≥ 8%); median time to first ticked block < 2 min.
- Daily learner: median interactions per day of bookkeeping ≤ 3; % of active days with a capture ≥ 60%.
- Fell behind: % of users with ≥3 missed days who return within 7 days and pick a catch-up option; day-30 retention.
- Practice: % of due cards reviewed within 1 day of due; STAR slots with a number in R by day 60.
- Accessibility: zero axe violations in CI; keyboard-only completion of every flow in §4.
