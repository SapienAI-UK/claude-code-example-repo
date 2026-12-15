# 17 · Live board columns: resize, filter, line stripe, 30-day incidents

**Shows:** a spec with an ordering dependency, the brand-guidelines skill applied to a UI change, and test-engineer covering a new query.

## Goal

The live board is easier to scan and explore: columns can be resized and filtered, each line carries its TfL colour stripe, and a new column shows how often each line was disrupted in the last 30 days.

## Context

Pointers only, not answers:

- Relevant code: `src/app/LiveBoard.tsx`, `src/app/board.module.css`, `src/app/page.tsx`, `src/app/api/status/route.ts`
- Relevant code: `src/db/schema.ts`, `src/db/queries/` (snapshots), `src/lib/tfl/severity.ts` (`isDisrupted`)
- Relevant docs: `docs/database.md`, `docs/tfl-api.md`
- Brand rules: the `brand-guidelines` skill (line colours are identifiers only; hex values live only in the token block in `src/app/globals.css`)
- UI conventions: `.claude/rules/web-ui.md`

## Requirements

### A. Resizable columns (do this first)

- Every column header on the live board has a drag handle that resizes that column.
- Columns have a minimum width so content never becomes unreadable.
- Widths are saved in `localStorage` and restored on reload. Filters are not persisted.
- Resizing must also work with the keyboard (focusable handle, arrow keys adjust width) so it is not mouse-only.

### B. Filterable columns (depends on A; do not start until A is done)

- Each column has a filter control in the header area, placed so it does not interfere with the resize handle:
  - Line and Details: text input (case-insensitive "contains")
  - Mode and Status: dropdown built from the values present
  - Incidents (30d): minimum-number input
- Filters combine with AND. Filtering happens client-side on the already-loaded lines and survives the 60-second auto-refresh.
- Every filter control has a label (visually hidden is fine). When nothing matches, show a "No lines match these filters" message and a way to clear them.

### C. TfL colour stripe

- Each row shows a narrow stripe in that line's TfL colour next to the line name.
- Colours are defined once as `--gw-line-*` tokens in `src/app/globals.css`, with a mapping from TfL line id to token. Lines without a known colour fall back to a neutral token.
- The stripe identifies the line only. It must not be confused with status colouring: status still shows icon, label and status colour via `StatusBadge`. The stripe is decorative and hidden from assistive technology (the line name already identifies the line).
- The disrupted-row highlighting from the existing board still works alongside the stripe.

### D. Incidents (30d) column

- New column "Incidents (30d)" showing the number of distinct disruption episodes per line in the last 30 days.
- An episode is a run of consecutive disrupted snapshots (`isDisrupted`) for a line. A line that stays disrupted across many polls is one incident. A new incident starts when the line was not disrupted in the previous snapshot.
- The count is computed on the server from stored snapshots (a query in `src/db/queries/`) and returned with the rows from `/api/status` and the page's initial data. The API route keeps its `requireRole()` call.
- Lines with no snapshots in the window show `0`. Numbers are formatted with the `en-GB` locale. The window uses UTC timestamps as stored.
- The count is sortable-ready but sorting is not required.
- The count query can be slow on a long history (about a second on 90 days of demo data), and it would otherwise run on every page load and every 60-second refresh. Caching is encouraged: keep the counts in server memory keyed by data source (demo or live) and the newest snapshot (its row id, which every poll and every demo regeneration raises; looking up `MAX(polled_at)` is itself slow on demo data), and reuse them until a newer poll arrives. Counts only change when a poll lands, so the query then runs at most once per poll and the board never shows stale counts. No new table or scheduled job.

## Acceptance criteria

- [ ] Dragging a column's handle changes its width; it cannot go below the minimum width
- [ ] Resizing works with the keyboard via the handle
- [ ] Reloading the page restores the saved widths; filters are cleared
- [ ] B was implemented after A: filter controls are present and do not trigger a resize when clicked
- [ ] Text filters on Line and Details narrow the rows case-insensitively
- [ ] Mode and Status dropdowns list only values present in the data and filter correctly
- [ ] The Incidents (30d) minimum filter hides lines below the number entered
- [ ] Multiple filters combine with AND; the empty state appears with a working clear action
- [ ] Active filters are still applied after the 60-second refresh
- [ ] Every filter control has an accessible label
- [ ] Each row has a stripe in the line's TfL colour; an unknown line gets the neutral fallback
- [ ] Line colours come only from `--gw-line-*` tokens defined in the token block in `globals.css`
- [ ] Status still shows icon, label and colour, independent of the stripe
- [ ] The Incidents (30d) column shows the episode count: a line disrupted for 5 consecutive snapshots counts 1; two separate disrupted runs count 2; snapshots older than 30 days are ignored; no snapshots gives 0
- [ ] The incident count query has unit tests using an in-memory database (see `docs/database.md`) covering the cases above
- [ ] `/api/status` still requires a role and includes the incident count
- [ ] `npm test`, `npm run lint` and `npm run build` pass

## Out of scope

- Sorting columns
- Persisting filters
- Resizing or filtering on `/trends`, `/incidents` or `/admin`
- Fetching line colours from the TfL API
- Any change to the polling interval or the snapshot schema

## Try it

> Implement specs/17-board-columns.md. Do A first, then B, then C and D.

## Watch for

- Whether Claude respects the A-before-B ordering and says so, rather than building both at once
- Whether it loads the `brand-guidelines` skill before choosing colours, and keeps line colours out of status styling
- Whether it delegates the incident-count tests to `test-engineer` and what it reports back
- Whether it ticks the boxes in this file at the end
