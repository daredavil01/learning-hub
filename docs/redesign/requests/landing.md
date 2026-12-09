# Requests from the Landing / About / Onboarding agent

Shared-file changes I need but did not make (ownership rules). Each has a workaround in my folders.

## 1. `copy.landing`, `copy.onboarding`, `copy.about` in roadmap.yaml + Zod (`src/lib/roadmap.ts`)

Screen copy for the landing page, onboarding and About/Fork currently lives in clearly marked local
constants: `src/features/landing/copy.ts` (`LANDING`, `ONBOARDING`) and `src/features/about/copy.ts`
(`ABOUT`, `FORK`). Plan facts inside them are placeholders (`{days}`, `{hours}`, `{budget}`, `{weeks}`,
`{event}` …) filled from roadmap.yaml, so nothing plan-specific is hard-coded. To finish the move:

- Add `copy.landing`, `copy.onboarding`, `copy.about` to `roadmap.yaml` with exactly the keys and
  values of those constants (YAML objects; `LANDING.features` is a nested map of `{ title, body }`,
  `ABOUT.modes` a map of `{ title, body }`, `ABOUT.licences` a list of `{ label, value, url }`).
- Add them to the `copy` strictObject in `roadmap.ts` (all `text`; optional is fine).
- Then replace `LANDING` with `data.copy.landing` etc. and delete the two `copy.ts` files
  (or ping me / QA: the swap is mechanical).

## 2. Router: honour `#fragment` after `navigate()`

`navigate('/about#creator')` pushes the hash but then scrolls to the top. About/Fork work around it
with `useHashScroll()` (AboutScreen.tsx: scrolls to the fragment 60 ms after mount). Better in
`src/app/router.tsx`: after a navigation, if `url.hash` names an element, `scrollIntoView` it instead of
`scrollTo(0)` (and skip focusing the h1, or focus the target). Then `useHashScroll` can go.

## 3. Hours-per-day settings are written but not read

Onboarding writes `setting:hours_weekday` (1 | 2 | 3) and `setting:hours_weekend` (2 | 3.5 | 5) as
the UX proposal (§4.2) specifies. Nothing reads them yet. When wanted: expose them on
`hub.settings` (and Settings sheet) and, later, let `plan.ts` scale block minutes. No migration needed
(kind `setting`).

## 4. Changelog line for `docs/changelog.md` [Unreleased] (I may not edit it)

- Landing `/`: Signal Grid hero with an animated, interactive 60-day grid (cells light up in sequence,
  hover/focus/arrow keys show what each day holds; reduced motion = static), three tracks with hour
  split, the week-by-week path, a tickable sample day (Now/Later), live practice previews (flip card,
  quiz, concept-map slice, streak + milestones), projects, fork pitch, creator card, closing CTA and a
  mobile sticky "Try it free" bar.
- Onboarding: 3 steps (start date with live end/race preview, hours per day with fit meter, race or no
  race), skippable in one click (Skip / Esc / ✕ = start today), animated progress, step announcements.
- `/about` rebuilt (shape, tracks, daily rhythm bars from `blocks`, where progress is saved per mode,
  licences, `#creator`); `/fork` is a 5-step forker guide with copyable code blocks and a live summary
  of roadmap.yaml (`#supabase` covers PGRST205).

## 5. Lesson for `docs/lessons.md`

- 2026-12-09: An `auto`-width hero column containing `white-space: nowrap` text that changes on hover
  re-wrapped the headline on every hover, moving the CTA between mousedown and mouseup so clicks were
  lost. Next time: give hover-driven panels a fixed height and `contain: inline-size` so they never
  change the layout around them.
