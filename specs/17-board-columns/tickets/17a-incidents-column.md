# 17a · Incidents (30d) column

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (D1–D6)
**Split:** vertical slice
**Depends on:** nothing. **Blocks:** 17b, 17c.

## Goal

The live board has an "Incidents (30d)" column showing each line's count of disruption episodes in the last 30 days, computed on the server from stored snapshots and cached per poll.

## Context

- Relevant code: `src/db/queries/status.ts`, `src/db/queries/demo.ts` (`visibleRows`), `src/lib/tfl/severity.ts` (`isDisrupted`, `NON_DISRUPTED_SEVERITIES`), `src/app/api/status/route.ts`, `src/app/page.tsx`, `src/app/LiveBoard.tsx`, `src/app/useColumnWidths.ts`
- Conventions: `AGENTS.md`, `src/db/AGENTS.md`, `docs/database.md` (testing with an in-memory database), `.claude/rules/web-ui.md`

## Requirements

- A query in `src/db/queries/` (for example `incidents.ts`) that takes an optional `db` argument (defaulting to `getDb()`) and returns the episode count per `lineId` over visible rows (demo or live) whose `polledAt` is at or after now − 30 days. Compare the stored UTC ISO strings.
- An episode is a disrupted snapshot (`isDisrupted`) whose previous snapshot for that line *within the window* was not disrupted. A line whose first snapshot in the window is disrupted starts an episode there.
- Counts are cached in server memory, keyed by data source (demo or live) and the newest visible snapshot's `id`, and reused until either changes. Don't key on `MAX(polled_at)` (slow on demo data). No new table, no scheduled job, no schema change (so no migration).
- One shared helper builds the board rows (snapshot plus `incidents30d`) for both `src/app/page.tsx` and `/api/status`, so both return the same shape.
- `/api/status` keeps `requireRole("viewer")` as its first call, before any work. The page keeps `requirePageRole("viewer")`.
- `LiveBoard` gets a fifth column, "Incidents (30d)", after Details. Numbers are formatted with `toLocaleString("en-GB")` and use `font-variant-numeric: tabular-nums`. The column has a resize handle, keyboard resizing and the minimum width, like the other columns.

## Acceptance criteria

- [x] AC1: The board shows an "Incidents (30d)" column, and every row shows a whole number formatted with the en-GB locale
- [x] AC2: A line disrupted for 5 consecutive snapshots counts 1
- [x] AC3: Two disrupted runs separated by a non-disrupted snapshot count 2
- [x] AC4: Snapshots older than 30 days are ignored
- [x] AC5: A line with no snapshots in the window shows 0
- [x] AC6: Only rows from the current data source are counted (demo rows don't affect live counts, and the reverse)
- [x] AC7: Unit tests using an in-memory database (`src/db/queries/incidents.test.ts`) cover AC2–AC6 and the cache: a repeat call with no new snapshot reuses the counts without re-running the count query, and a new snapshot or a data-source switch gives fresh counts
- [x] AC8: `/api/status` still returns 401 when signed out, and each line in its response includes `incidents30d`
- [x] AC9: The first page render already shows the counts, without waiting for the 60-second refresh
- [ ] AC10: The new column resizes by drag and by keyboard and cannot go below the minimum width
- [x] AC11: Widths saved for the old 4-column board are ignored without an error, and the board falls back to the default widths

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17a-incidents-column.md AC1 AC9 AC2 AC3 AC4 AC5 AC6 AC7`.

1. **AC1, AC9** (Playwright): sign in as admin. On `/admin`, generate demo data if demo mode isn't on, then go to `/`. Expect the "Incidents (30d)" header on first load, a whole number in every row, and at least one row above 0.
2. **AC2–AC7** (command): `npx vitest run src/db/queries/incidents.test.ts`; expect all tests to pass.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Line colour stripe and status icon (17b)
- Filters, including the Incidents (30d) minimum filter (17c)
- Sorting columns
- Any change to the polling interval or the snapshot schema

## Try it

> Implement specs/17-board-columns/tickets/17a-incidents-column.md
> /verification specs/17-board-columns/tickets/17a-incidents-column.md AC1 AC9 AC2 AC3 AC4 AC5 AC6 AC7
