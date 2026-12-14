# 17c · Filterable columns

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (B)
**Split:** layer: UI
**Depends on:** 17a (the Incidents (30d) column). **Blocks:** nothing.

## Goal

Every column on the live board can be filtered, so users can narrow the board to the lines they care about.

## Context

- Relevant code: `src/app/LiveBoard.tsx` (including `ResizeHandle`), `src/app/useColumnWidths.ts`, `src/app/board.module.css`
- Conventions: `.claude/rules/web-ui.md`
- Resizable columns (spec requirement A) are already built; filters must sit alongside them without interfering.

## Requirements

- Each column has a filter control in the header area, placed so it does not interfere with the resize handle:
  - Line and Details: text input, case-insensitive "contains"
  - Mode and Status: dropdown built from the values present in the loaded rows
  - Incidents (30d): minimum-number input
- Filters combine with AND, run client-side on the already-loaded lines, and survive the 60-second auto-refresh.
- Filters are not persisted: a reload clears them (column widths are still restored).
- Every filter control has a label (visually hidden is fine).
- When nothing matches, show "No lines match these filters" and a way to clear them.

## Acceptance criteria

- [ ] AC1: Filter controls are present and clicking or typing in them does not trigger a resize
- [ ] AC2: Text filters on Line and Details narrow the rows case-insensitively
- [ ] AC3: Mode and Status dropdowns list only values present in the data and filter correctly
- [ ] AC4: The Incidents (30d) minimum filter hides lines below the number entered
- [ ] AC5: Multiple filters combine with AND; the empty state appears with a working clear action
- [ ] AC6: Active filters are still applied after the 60-second refresh
- [ ] AC7: Reloading the page clears filters while saved column widths are restored
- [ ] AC8: Every filter control has an accessible label

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17c-filterable-columns.md AC1 AC2 AC5`.

1. **AC1, AC2** (Playwright): sign in as viewer, go to `http://localhost:3000/`, snapshot to record the Line column's width; click the Line filter and type `VICT`; expect only the Victoria row and the Line column width unchanged.
2. **AC5** (Playwright): choose Mode `dlr` and type `zzz` in the Line filter; expect "No lines match these filters"; click the clear action; expect every line back and all filters empty.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Sorting columns
- Persisting filters
- Filtering on `/trends`, `/incidents` or `/admin`
- The Incidents (30d) query and column itself (17a) and the line stripe (17b)

## Try it

> Implement specs/17-board-columns/tickets/17c-filterable-columns.md
> /verification specs/17-board-columns/tickets/17c-filterable-columns.md AC1 AC2 AC5
