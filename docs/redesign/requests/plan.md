# Requests from the Plan feature (src/features/plan)

Changes the Plan screens need in files the Plan agent does not own. Each has a workaround in place, so nothing is blocked.

## 1. `ecosystem[].weeks` in roadmap.yaml (roadmap.ts schema)

**Want:** an optional `weeks: [w5, w8]` field on each `ecosystem` entry (`z.array(slug).optional()`, checked against week ids), so week pages show the 2026 changes that matter to them.

**Workaround now:** `ecosystemByWeek()` in `src/features/plan/model.ts` matches the distinctive names in each entry's title (MCP, OWASP, Langfuse, LiteLLM …) against each week's text, counting a name only if it appears in at most two weeks. It gets every current entry right except TensorZero (no week mentions it). Once the field exists, read it first and keep the heuristic as the fallback.

## 2. "Reading" state for resources (store.ts)

**Want:** `isDone()` to treat `{ reading: true }` (and `{ skipped: true }`, as today) as not done, so a resource can be `resource:{id}` → `{ at, reading: true }` and the library can offer To do · Reading · Done on one row.

**Workaround now:** reading is a list of resource ids in `setting:library_reading` (string[]). `readingSet()` / `useReading()` in the plan feature are the only readers. If the store change lands, migrate the list into `resource` rows once and drop the setting.

## 3. Changelog (docs/changelog.md, [Unreleased])

Suggested lines (not added by the Plan agent, to stay inside its paths):

- Plan › Path: the 60 days as a vertical path of week stations with checkpoint flags (done · due · in N days · needs attention, tickable), per-week progress ring, track mix, day tiles to Today, the 60-day grid overview and hours by track. Race and final days included; the current week is marked only in a workspace.
- Plan › Week (`/plan/w3`): why, objectives, outcome, day tiles, the three tracks, build steps with ticks and references, the week's resources by priority, 2026 changes for the week, checkpoint, project with deliverables, quiz and weekly review entry, terms of the week, previous/next.
- Plan › Projects and project pages: progress per project, inline-editable repo / demo / result (`project:{id}.{field}`), build steps from every week of the project, deliverables, rubric self-assessment (`rubric:{projectId}.{criterionId}` → `{ at, level }`), README checklist with Copy as Markdown (includes your links), background collapsed.
- Plan › Library: search and week / type / priority / status filters in the URL, list or cards (no tables on phones), done and reading toggles, 2026 changes timeline with kind filter and week links, costs.
- Plan › Concepts: SVG concept map by week with prerequisite highlighting, keyboard navigation and a detail panel; glossary by week or A–Z, which is the small-screen view.
- Palette: weeks, projects, every resource (open or mark done), glossary terms, concept map, library views. `conceptmap.ts` gains `neighbour()` for arrow keys (tested).
