# 17c · Filterable columns

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (B1–B3)
**Split:** vertical slice (UI only)
**Depends on:** 17a, 17b. **Blocks:** nothing.

## Goal

Every column on the live board can be filtered client-side; filters combine with AND, survive the 60-second refresh, and are not persisted.

## Context

- Relevant code: `src/app/LiveBoard.tsx` (`ResizeHandle` is absolutely positioned over the full height of each header cell; `setLines` replaces the rows every 60 seconds), `src/app/board.module.css`, `src/app/useColumnWidths.ts`
- Resizable columns (spec part A) are already built. Putting the filters in a second header row keeps them clear of the resize handles.
- The Incidents (30d) column comes from 17a; the line stripe and badge icons from 17b.
- Conventions: `AGENTS.md`, `.claude/rules/web-ui.md` (every form control has a label)

## Requirements

- Line and Details: text inputs, case-insensitive "contains".
- Mode and Status: dropdowns whose options are built from the values present in the loaded rows, plus an "All" option.
- Incidents (30d): a minimum-number input.
- Filters combine with AND. Filter state lives only in React state (not `localStorage`, not the URL) and is applied to whatever rows are loaded, so it still applies after the 60-second refresh.
- Every control has a `<label>` (visually hidden is fine).
- When no rows match, show "No lines match these filters" and a "Clear filters" button that resets every filter.
- Filter controls must not start a resize when clicked or typed in.

## Acceptance criteria

- [ ] AC1: Clicking or typing in any filter control does not change any column width (the handles' `aria-valuenow` is unchanged)
- [ ] AC2: The Line and Details text filters narrow the rows case-insensitively
- [ ] AC3: The Mode and Status dropdowns list only values present in the data and filter correctly
- [ ] AC4: The Incidents (30d) minimum hides lines below the number entered
- [ ] AC5: Multiple filters combine with AND
- [ ] AC6: When nothing matches, "No lines match these filters" appears and "Clear filters" brings every row back
- [ ] AC7: Every filter control has an accessible label
- [ ] AC8: Active filters are still applied after the 60-second refresh
- [ ] AC9: Reloading the page clears the filters and keeps the saved column widths
- [ ] AC10: Filtered rows keep their line stripe, status badge and disrupted-row styling

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17c-filterable-columns.md AC2 AC6 AC8`.

1. **AC2, AC6** (Playwright): sign in as viewer with demo data showing, go to `/`, type `CIRC` in the Line filter; expect only the Circle row. Then choose `dlr` in the Mode filter; expect "No lines match these filters". Click "Clear filters"; expect every line back.
2. **AC8** (Playwright): go to `/`, type `circ` in the Line filter, wait 65 seconds until a `/api/status` request has completed; expect the filter still reads `circ` and only Circle is shown.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Sorting columns
- Persisting filters
- Filtering on `/trends`, `/incidents` or `/admin`

## Try it

> Implement specs/17-board-columns/tickets/17c-filterable-columns.md
> /verification specs/17-board-columns/tickets/17c-filterable-columns.md AC2 AC6 AC8
