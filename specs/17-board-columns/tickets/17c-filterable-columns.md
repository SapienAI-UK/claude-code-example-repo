# 17c · Filterable columns

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (B)
**Split:** vertical slice
**Depends on:** 17b (spec part A, resizable columns, is already built in `7848d5c`). **Blocks:** nothing.

## Goal

Each live board column has a labelled filter; filters combine with AND, run on the lines already loaded, and survive the 60-second auto-refresh.

## Context

- Relevant code: `src/app/LiveBoard.tsx`, `src/app/board.module.css`, `src/app/useColumnWidths.ts`
- Conventions: `.claude/rules/web-ui.md` (every form control has a label), the `brand-guidelines` skill (empty states)

## Requirements

- Filter controls sit in the header area and do not overlap the resize handle; clicking or typing in a filter never starts a resize.
- Line and Details: text input, case-insensitive "contains".
- Mode and Status: dropdown built from the values present in the loaded lines, plus an "All" option.
- Incidents (30d): minimum-number input.
- Filters combine with AND, run client-side, and stay applied when the 60-second refresh replaces the rows.
- Filters are not persisted: a reload clears them. Column widths stay persisted.
- Every control has a label (visually hidden is fine).
- When nothing matches, show "No lines match these filters" and a button that clears all filters.

## Acceptance criteria

- [ ] AC1: Text filters on Line and Details narrow the rows case-insensitively.
- [ ] AC2: Mode and Status dropdowns list only values present in the data and filter correctly.
- [ ] AC3: The Incidents (30d) minimum filter hides lines below the number entered.
- [ ] AC4: Multiple filters combine with AND.
- [ ] AC5: When nothing matches, the empty-state message appears and its clear button brings all rows back.
- [ ] AC6: Clicking or typing in a filter control does not change any column's width.
- [ ] AC7: After a reload, saved widths are restored and every filter is empty.
- [ ] AC8: Active filters are still applied after the 60-second refresh.
- [ ] AC9: Every filter control has an accessible label.

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17c-filterable-columns.md AC1 AC6 AC7`.

1. **AC1 + AC6** (Playwright): sign in as viewer, go to `/`, note the column widths, type `CENTRAL` in the Line filter; expect only lines whose name contains "central" (any case) and the same column widths as before.
2. **AC7** (Playwright): resize the Line column with the keyboard, type into a filter, reload; expect the Line column at its new width and every filter empty.

AC8 is best covered by a Vitest test of the filter logic applied to replaced rows, since waiting 60 seconds in Playwright is slow; it gets no verification step.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Persisting filters
- Sorting columns
- Filters on `/trends`, `/incidents` or `/admin`

## Try it

> Implement specs/17-board-columns/tickets/17c-filterable-columns.md
> /verification specs/17-board-columns/tickets/17c-filterable-columns.md AC1 AC6 AC7
