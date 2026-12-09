# Requests from the Today feature

None of these block Today; each is worked around inside `src/features/today/`.

1. **Copy for special states (roadmap.yaml `copy`).** The before-start, plan-complete, sample-day and catch-up
   screens use short UI strings written in the components ("days to go", "Plan complete", "Welcome back…").
   If these should be forkable content, add e.g. `copy.today_before`, `copy.today_finish`, `copy.today_sample`
   (+ Zod in `roadmap.ts`) and Today will read them.
2. **New runs as `plan` rows.** "Start a new run" writes `plan:shift.{newId}` → `{ at, from, to, days, run: true }`
   and sets `setting:start_date`. The streak and the 14-day shift cap ignore rows with `run: true`. Progress
   (Celebrate/Log) may want to read the same rows for a "Run 2" label. No migration needed (value has `at`).
3. **Skip ahead uses `setMany`.** The catch-up sheet's "Skip ahead" writes `task:{id}` → `{ at, skipped: true }`
   for every missed block in one `actions.setMany` call. A `removeMany` in the hub would make its Undo one store
   call instead of one per row.
4. **Settings › Plan history.** research/02 §4.4 puts shift undo in Settings. Today shows "Plan history" inside
   its catch-up sheet (undo of the shift that set the current start date). The settings sheet could list the
   same `plan:shift.*` rows.
5. **Due-card count.** Today counts stored `card:*` rows with `due <= today`. If Practice exports a
   `dueCount(hub)` helper (including new unlocked cards), Today would use it so the numbers match.
