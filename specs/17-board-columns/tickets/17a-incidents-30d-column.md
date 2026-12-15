# 17a · Incidents (30d) column

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (D)
**Split:** vertical slice
**Depends on:** nothing. **Blocks:** 17c.

## Goal

The live board has an "Incidents (30d)" column showing how many distinct disruption episodes each line had in the last 30 days, computed on the server and returned with every row.

## Context

- Relevant code: `src/db/queries/status.ts` (`getLatestStatuses`, `visibleRows`), `src/db/queries/trends.ts` (30-day window and disrupted CASE pattern), `src/lib/tfl/severity.ts` (`isDisrupted`, `NON_DISRUPTED_SEVERITIES`)
- Relevant code: `src/app/api/status/route.ts`, `src/app/page.tsx`, `src/app/LiveBoard.tsx`, `src/app/useColumnWidths.ts`
- Conventions: `AGENTS.md`, `src/db/AGENTS.md`, `docs/database.md` (testing with an in-memory database), `.claude/rules/web-ui.md`

## Requirements

- A new query in `src/db/queries/` (for example `incidentCounts.ts`) counts episodes per line in the last 30 days. It takes `db: Db = getDb()` as its last parameter and binds every value (no `sql.raw()` with input).
- An episode is a run of consecutive disrupted snapshots (`isDisrupted`) for one line, ordered by `polled_at`. A new episode starts when the line's previous in-window snapshot was not disrupted, or when its first in-window snapshot is disrupted.
- The query reads only the rows for the current data source (demo or live), as the board does. The window compares UTC ISO-8601 strings as stored.
- `/api/status` and the page's initial data return every row with its count. The route keeps `requireRole("viewer")` before any work; the page keeps `requirePageRole("viewer")`.
- The client component gets the count only through `/api/status` and the page's props, never by importing database code.
- The new column is added to `COLUMNS` and `DEFAULT_WIDTHS` and is resizable like the others. Saved four-column widths no longer match and fall back to the defaults once; that is acceptable.
- No change to the snapshot schema, so no migration.

## Acceptance criteria

- [ ] AC1: The board shows an "Incidents (30d)" column with a number for every line, formatted with the `en-GB` locale
- [ ] AC2: A line disrupted for 5 consecutive snapshots counts 1; two separate disrupted runs count 2
- [ ] AC3: Snapshots older than 30 days are ignored, and a line with no snapshots in the window shows `0`
- [ ] AC4: The count query has Vitest tests using an in-memory database covering AC2 and AC3
- [ ] AC5: `/api/status` still returns 401 when signed out, and when signed in includes the count on every line
- [ ] AC6: The count is still shown after the 60-second auto-refresh
- [ ] AC7: The new column has a resize handle that works with the mouse and the keyboard, like the other columns

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC3`.

1. **AC1** (Playwright): sign in as admin, generate demo data on `/admin`, go to `/`; expect an "Incidents (30d)" column header and a whole number in that column on every row, at least one of them above 0 (the demo covers 90 days).
2. **AC3** (command): `npx vitest run src/db/queries/incidentCounts.test.ts`; expect the tests for the 30-day cutoff and for a line with no snapshots in the window to pass, alongside the AC2 cases.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Sorting columns
- Filtering, including the Incidents (30d) minimum filter (17c)
- The line colour stripe and status icon (17b)

## Try it

> Implement specs/17-board-columns/tickets/17a-incidents-30d-column.md
> /verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC3
