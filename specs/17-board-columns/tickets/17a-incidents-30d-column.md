# 17a · Incidents (30d) column

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (D)
**Split:** vertical slice
**Depends on:** nothing. **Blocks:** 17b.

## Goal

The live board has an "Incidents (30d)" column showing, for each line, how many separate disruption episodes it had in the last 30 days, counted on the server.

## Context

- Relevant code: `src/db/queries/status.ts`, `src/db/queries/trends.ts` (counts disruption in SQL with `NON_DISRUPTED_SEVERITIES`), `src/db/queries/demo.ts` (`visibleRows`), `src/lib/tfl/severity.ts` (`isDisrupted`), `src/app/api/status/route.ts`, `src/app/page.tsx`, `src/app/LiveBoard.tsx`, `src/app/useColumnWidths.ts`
- Conventions: `AGENTS.md`, `src/db/AGENTS.md`, `docs/database.md` (testing with an in-memory database), `.claude/rules/web-ui.md`

## Requirements

- A new query in `src/db/queries/` takes an optional `db` and `now` and returns the episode count per line for the 30 days before `now`:
  - It counts only the rows the app is showing (`visibleRows`), so demo mode counts demo rows.
  - An episode is a run of consecutive snapshots where `isDisrupted` is true. A new episode starts when the line was not disrupted in the previous snapshot inside the window.
  - If a line's first snapshot in the window is disrupted, that starts an episode.
  - The window compares the stored UTC `polled_at` strings.
- Count episodes in SQL (for example with `LAG` over each line's snapshots), not by loading every row into JavaScript: 30 days of demo data is about 400,000 rows.
- `/api/status` returns each line with its count and still calls `requireRole("viewer")` before doing any work. The page's initial data carries the same field; the page still calls `requirePageRole("viewer")`.
- The column shows the count formatted with the `en-GB` locale. A line with no snapshots in the window shows `0`.
- The new column gets a resize handle and a default width like the other columns. (Saved widths for four columns no longer match and fall back to the defaults; that is expected.)
- No schema change, so no migration.

## Acceptance criteria

- [ ] AC1: The board shows an "Incidents (30d)" column with a whole number in every row.
- [ ] AC2: A line disrupted for 5 consecutive snapshots counts 1; two separate disrupted runs count 2; snapshots older than 30 days are ignored; a line with no snapshots in the window counts 0.
- [ ] AC3: The query has Vitest tests using an in-memory database covering every case in AC2, plus demo rows being counted only in demo mode.
- [ ] AC4: `/api/status` still answers 401 without a session, and with a viewer session every line in its response includes the incident count.
- [ ] AC5: The count stays correct after the 60-second refresh (the refresh reads it from `/api/status`).
- [ ] AC6: Counts are formatted with the `en-GB` locale.
- [ ] AC7: The new column can be resized by dragging and with the keyboard, and does not go below the minimum width.

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC4`.

1. **AC1** (Playwright): sign in as admin, load demo data from `/admin`, go to `/`; expect an "Incidents (30d)" column header and a number in that column on every row.
2. **AC4** (Playwright): signed out, go to `/api/status`; expect 401. Sign in as viewer, go to `/api/status`; expect every entry in `lines` to carry the incident count as a number.

AC2 and AC3 are checked by the new query tests in `npm test`: the demo data cannot produce a line with no snapshots.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Sorting the column
- The Incidents (30d) filter (17c)
- The line colour stripe (17b)

## Try it

> Implement specs/17-board-columns/tickets/17a-incidents-30d-column.md
> /verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC4
