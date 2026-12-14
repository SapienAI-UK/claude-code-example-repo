# 17a · Incidents (30d) column

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (D)
**Split:** vertical slice
**Depends on:** nothing. **Blocks:** 17c.

## Goal

The live board shows how many separate disruption episodes each line has had in the last 30 days.

## Context

- Relevant code: `src/db/schema.ts` (`statusSnapshots`), `src/db/queries/status.ts` (`getLatestStatuses`), `src/lib/tfl/severity.ts` (`isDisrupted`), `src/app/api/status/route.ts`, `src/app/page.tsx`, `src/app/LiveBoard.tsx`
- Conventions: `AGENTS.md`, `src/db/AGENTS.md`, `docs/database.md`; delegate the query tests to the `test-engineer` agent

## Requirements

- A new query in `src/db/queries/` counts episodes per line from stored snapshots over a 30-day window, using UTC timestamps as stored. An episode is a run of consecutive snapshots where `isDisrupted` is true; a new one starts when the previous snapshot was not disrupted.
- The query takes the optional `db` argument like the other queries, and filters live and demo (synthetic) data the same way `getLatestStatuses` does.
- `/api/status` and the page's initial data return the count with each row. The route keeps `requireRole("viewer")`; the page keeps `requirePageRole("viewer")`.
- A new "Incidents (30d)" column on the live board, numbers formatted with the `en-GB` locale, with its own resize handle and default width.
- No schema change. The count is sortable-ready, but sorting is not required.

## Acceptance criteria

- [ ] AC1: The board shows an "Incidents (30d)" column with an `en-GB` formatted count in every row
- [ ] AC2: The count is the number of episodes: 5 consecutive disrupted snapshots count 1; two separate disrupted runs count 2; snapshots older than 30 days are ignored; a line with no snapshots shows 0
- [ ] AC3: The incident count query has unit tests using an in-memory database covering every case in AC2
- [ ] AC4: `/api/status` still requires a signed-in role and includes the count on each line
- [ ] AC5: The board's first render (from the page's initial data) shows counts without waiting for a refresh

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC2 AC3`.

1. **AC1** (Playwright): sign in as admin, generate demo data on `/admin`, go to `http://localhost:3000/`; expect an "Incidents (30d)" header, a number in every row, and at least one disrupted line with a count of 1 or more.
2. **AC2, AC3** (command): `npm test -- incidents`; expect the four episode cases (consecutive run, two runs, older than 30 days, no snapshots) to pass.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Sorting columns
- Filters, including the Incidents minimum filter (17c)
- The line colour stripe (17b)
- Any change to the snapshot schema or the polling interval

## Try it

> Implement specs/17-board-columns/tickets/17a-incidents-30d-column.md
> /verification specs/17-board-columns/tickets/17a-incidents-30d-column.md AC1 AC2 AC3
