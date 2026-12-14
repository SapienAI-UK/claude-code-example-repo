# 17a · Incidents (30d) column

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (D1–D5)
**Split:** vertical slice
**Depends on:** nothing. **Blocks:** 17c.

## Goal

The live board has an "Incidents (30d)" column showing how many separate disruption episodes each line had in the last 30 days, computed on the server from stored snapshots.

## Context

- Relevant code: `src/db/queries/status.ts` (`getLatestStatuses`), `src/app/api/status/route.ts`, `src/app/page.tsx`, `src/app/LiveBoard.tsx` (`COLUMNS`, `DEFAULT_WIDTHS`), `src/lib/tfl/severity.ts` (`isDisrupted`, `NON_DISRUPTED_SEVERITIES`), `src/db/queries/demo.ts` (`visibleRows`)
- `findEpisodes()` in `src/lib/incidents/match.ts` skips runs already in progress at the start of its window, so it does not match the counting rule below: write a dedicated query.
- 30 days of snapshots is around 400k rows. Count in SQL (for example `LAG` over `polledAt` per line) rather than loading every row into JavaScript.
- Conventions: `AGENTS.md`, `src/db/AGENTS.md`, `.claude/rules/web-ui.md`, `docs/database.md` (testing with an in-memory database)

## Requirements

- A new query in `src/db/queries/` returns the incident count per line. An incident is a run of consecutive disrupted snapshots (`isDisrupted`). A new incident starts when the line's previous snapshot inside the window was not disrupted, or at the line's first snapshot in the window (a run already in progress when the window opens counts as one).
- The query takes `now` as a parameter (window: `polledAt >= now − 30 days`, compared as the stored UTC ISO strings) and applies `visibleRows()`, so demo and live data stay separate.
- Every row returned by `/api/status` and passed to the page as initial data carries `incidents30d: number`. Lines with no snapshots in the window get `0`.
- The route keeps `requireRole("viewer")` before any work; the page keeps `requirePageRole("viewer")`.
- A new resizable column "Incidents (30d)" is added to `COLUMNS` and `DEFAULT_WIDTHS`. Saved four-column widths fall back to the defaults once, which `useColumnWidths` already handles.
- Counts are formatted with `toLocaleString("en-GB")` and use `font-variant-numeric: tabular-nums`.
- No schema change and no migration.

## Acceptance criteria

- [ ] AC1: The board has a resizable "Incidents (30d)" column showing a whole number in every row
- [ ] AC2: A line disrupted for 5 consecutive snapshots counts 1; two separate disrupted runs count 2
- [ ] AC3: Snapshots older than 30 days are ignored; a line with no snapshots in the window counts 0
- [ ] AC4: The query has Vitest tests on an in-memory database covering AC2, AC3 and a run already disrupted at the window start
- [ ] AC5: `/api/status` returns `incidents30d` on every line and still answers 401 without a session
- [ ] AC6: Counts are formatted with the `en-GB` locale
- [ ] AC7: In demo mode the counts use only demo rows; in live mode only live rows

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC5 AC3`.

1. **AC1, AC5** (Playwright): sign in as viewer, go to `/`; expect an "Incidents (30d)" column header and a number in every row. Then run `fetch('/api/status').then(r => r.json())` with `browser_evaluate`; expect every entry in `lines` to have a numeric `incidents30d` equal to that line's value in the table.
2. **AC3** (command): `npx vitest run src/db/queries/incidents.test.ts`; expect it to pass, including the "ignores snapshots older than 30 days" and "no snapshots gives 0" tests.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Filtering on the column (17c)
- Sorting
- Any change to the snapshot schema or polling interval

## Try it

> Implement specs/17-board-columns/tickets/17a-incidents-30d-column.md
> /verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC5 AC3
