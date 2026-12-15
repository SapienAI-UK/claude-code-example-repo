# 17a · Incidents (30d) column

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (R12, R13, R14, R15)
**Split:** vertical slice
**Depends on:** nothing. **Blocks:** 17b, 17c.

## Goal

The live board has an "Incidents (30d)" column showing how many separate disruption episodes each line had in the last 30 days. The server calculates it from stored snapshots.

## Context

- Relevant code: `src/db/queries/status.ts`, `src/db/queries/demo.ts` (`visibleRows`), `src/lib/tfl/severity.ts` (`isDisrupted`, `NON_DISRUPTED_SEVERITIES`), `src/app/api/status/route.ts`, `src/app/page.tsx`, `src/app/LiveBoard.tsx`, `src/app/board.module.css`
- Conventions: `AGENTS.md`, `src/db/AGENTS.md`, `docs/database.md` (in-memory database tests), `.claude/rules/web-ui.md`
- Demo data has about 30 days × 720 polls per line. Count in SQL (for example with a `LAG` window function over `polled_at` per line) rather than loading the rows into JavaScript.

## Requirements

- Add a new query in `src/db/queries/`, for example `getIncidentCounts(now, db = getDb())`.
  - It returns the episode count per line for snapshots with `polled_at` at or after `now − 30 days`. These are UTC ISO strings, as stored.
  - It respects `visibleRows`, so demo and live data aren't mixed.
- An episode is a run of consecutive disrupted snapshots (`isDisrupted`) for one line.
  - A new episode starts when the previous snapshot in the window wasn't disrupted, or when there is no previous snapshot in the window.
  - An episode already running when the window starts counts as one.
- `/api/status` and the page's initial data both return each row with an `incidents30d` number. Use a shared row type, not a change to `Snapshot`.
  - The route keeps `requireRole("viewer")` as its first step.
  - The page keeps `requirePageRole("viewer")`.
- `LiveBoard` gets a fifth column, "Incidents (30d)".
  - It's resizable like the others, and the minimum width applies.
  - Numbers use the `en-GB` locale, are right-aligned and use tabular figures.
  - A line with no snapshots in the window shows `0`.
- No schema change and no migration.

## Acceptance criteria

- [ ] AC1: The board shows an "Incidents (30d)" column header with a resize handle, and every row has a whole-number count formatted in `en-GB`.
- [ ] AC2: The `lines` array from `/api/status` gives each line an `incidents30d` number, and it matches the value shown on the board.
- [ ] AC3: `/api/status` still returns 401 when signed out, because `requireRole("viewer")` is unchanged.
- [ ] AC4: Episode counting is correct:
  - 5 consecutive disrupted snapshots count 1;
  - two disrupted runs separated by a good-service snapshot count 2;
  - snapshots older than 30 days are ignored;
  - a line with no snapshots in the window counts 0.
- [ ] AC5: An episode already running at the window's start counts as 1.
- [ ] AC6: The count ignores rows from the other data source: synthetic rows in live mode, and real rows in demo mode.
- [ ] AC7: The query has Vitest tests using an in-memory database that cover AC4 to AC6.
- [ ] AC8: The new column is right-aligned with tabular figures, and its header follows the existing table style.

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC2 AC4`.

1. **AC1, AC2** (Playwright):
   - Sign in as admin, generate demo data at `/admin` and switch demo mode on, then go to `/`.
   - Expect an "Incidents (30d)" header, and a number in that column on every row, with at least one row above 0.
   - Then go to `/api/status` in the same session and expect every line to have `incidents30d` equal to the value on the board.
2. **AC4** (command): `npx vitest run src/db/queries/incidents.test.ts`. Expect it to pass, with named tests for "5 consecutive = 1", "two runs = 2", "older than 30 days ignored" and "no snapshots = 0".

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- The line stripe (17b) and filters (17c)
- Sorting
- Any change to the snapshot schema or the polling interval

## Try it

> Implement specs/17-board-columns/tickets/17a-incidents-30d-column.md
> /verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC2 AC4
