# Requests from the Progress feature

Changes outside `src/features/progress/**` and `src/lib/{activity,milestones,share}.*` that the Progress agent needs or recommends. Nothing here is blocking: each has a workaround inside the feature folder.

## 1. Changelog lines (docs/changelog.md, `[Unreleased]`)

- Progress › Overview: status sentence, 60-day heatmap (activity + blocks), streak with rest tokens, this week vs last (same number of days), hours by track against the plan with an on-pace mark, hours per week (stacked columns, table view), milestones (earned / up next with progress), checkpoints, core projects, totals; labelled sample data in public mode.
- Share card: Signal Grid SVG (`src/lib/share.ts`) → PNG at 2×, with the Fontsource woff2 files inlined so the PNG uses the real fonts; light/dark, optional display name; download, copy image, native share on phones. Opened from Overview, milestone dialogs and the palette (`/progress?share=1`).
- Milestones: roadmap `milestones` checks are evaluated (`factsFrom`, `checkProgress`, `roadmapAchieved`) and merged with the generic ladder without duplicates; `Celebrate` records each once (silent, `backfill: true` on the first run), one dialog + up to 3 toasts (shown after the dialog closes), confetti per `settings.celebrate` and reduced motion.
- Progress › Log: every day so far (open and edit any past day), weekly reviews between weeks, filters (captures / stuck / reviews) and search, hours entries list with remove + Undo and a manual add form.
- Progress › Weekly review: 4 steps (look back, reflect with `reviews.weekly`, rubric self-rating, next week focus) → `retro:{weekId}` `{ at, answers, rating, focus, stats }` (no revert, device draft while typing); ticks the weekend review block.
- Progress › Budget: month spend vs cap (warn at 80 %), by provider, validated add form with messages, entries grouped by month with remove + Undo, cost table, risks.

## 2. Rubric value shape (Plan agent, Projects page)

Progress writes `rubric:{projectId}.{criterionId}` → `{ at, level }` where **`level` is the `rubric_levels` id string** (`'emerging' | 'developing' | 'proficient' | 'interview-ready'`). It also reads a 0-based number index. Please use the same shape on the project page so the two stay in step.

## 3. Toasts under a modal backdrop (src/ui/Toast.tsx or app.css)

The toast host is not in the top layer, so toasts raised while a `<dialog>` is open sit under its backdrop (dimmed and not clickable). Celebrate works around it by queueing its toasts until the milestone dialog closes. Suggested fix: render the toast region as a `popover="manual"` element (shown after any modal), or move it into the open dialog.

## 4. Share card from other features

`src/features/progress/index.ts` also exports `ShareDialog` and `useProgress` so Today's finish screen (day > 60) can open the same card: `const { model, sample } = useProgress(); <ShareDialog open onClose model={model} sample={sample} />`. Or simply navigate to `/progress?share=1`.

## 5. Optional: lessons.md entry

2026-12-09 · An SVG drawn into `<img>` (for canvas → PNG) cannot load web fonts. Import the woff2 files with Vite `?url`, fetch them once and inline them as base64 `@font-face` rules inside the SVG's `<style>`; same origin, so the canvas is not tainted. Variable fonts work with a `font-weight: 100 900` range.
