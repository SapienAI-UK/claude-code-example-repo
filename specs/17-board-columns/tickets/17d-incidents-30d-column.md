# 17D · Incidents (30d) column

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (requirement D)
**Depends on:** nothing. Unblocks the Incidents filter in 17B.

## Goal

The live board shows how many separate disruptions each line had in the last 30 days.

## Context

- Relevant code: `src/app/LiveBoard.tsx`, `src/app/page.tsx`, `src/app/api/status/route.ts`
- Relevant code: `src/db/schema.ts`, `src/db/queries/`, `src/lib/tfl/severity.ts` (`isDisrupted`)
- Relevant docs: `docs/database.md` (query patterns, testing with an in-memory database)

## Requirements

- New column "Incidents (30d)": the number of distinct disruption episodes per line in the last 30 days.
- An episode is a run of consecutive disrupted snapshots (`isDisrupted`) for a line. A new incident starts when the line was not disrupted in the previous snapshot.
- The count is computed on the server from stored snapshots, in a query under `src/db/queries/`, and returned with the rows from `/api/status` and the page's initial data.
- `/api/status` keeps its `requireRole()` call.
- Lines with no snapshots in the window show `0`. Numbers use the `en-GB` locale. Stored times are UTC.

## Acceptance criteria

- [ ] D1: A line disrupted for 5 consecutive snapshots counts as 1 incident
- [ ] D2: Two separate disrupted runs count as 2
- [ ] D3: Snapshots older than 30 days are ignored
- [ ] D4: A line with no snapshots shows 0
- [ ] D5: The query has unit tests against an in-memory database covering D1 to D4
- [ ] D6: `/api/status` still requires a role and includes the incident count
- [ ] D7: The live board shows the Incidents (30d) column with the right numbers
- [ ] D8: `npm test`, `npm run lint` and `npm run build` pass

## Out of scope

- Sorting by the column
- Changes to the snapshot schema or polling interval
- Counting incidents on other pages

## Try it

> Implement specs/17-board-columns/tickets/17d-incidents-30d-column.md
