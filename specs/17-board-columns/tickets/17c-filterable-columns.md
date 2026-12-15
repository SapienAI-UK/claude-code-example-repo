# 17c · Filterable columns

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (B1–B3, and A's "filters are not persisted")
**Split:** vertical slice (client UI)
**Depends on:** 17a, 17b. **Blocks:** nothing.

## Goal

Every column on the live board can be filtered client-side. Filters combine with AND, survive the 60-second refresh, and are cleared on reload.

## Context

- Relevant code: `src/app/LiveBoard.tsx`, `src/app/board.module.css`, `src/app/useColumnWidths.ts`
- Conventions: `AGENTS.md`, `.claude/rules/web-ui.md`. There is no React testing library, so the filter logic lives in a pure function that Vitest can test

## Requirements

- A filter control under each header label, placed so it doesn't overlap or trigger the resize handle:
  - Line and Details: text input, case-insensitive "contains"
  - Mode and Status: `<select>` with "All" plus the distinct values present in the loaded lines (Status uses `statusDescription`)
  - Incidents (30d): number input for the minimum count
- A pure `filterLines(lines, filters)` function with Vitest tests. Filter state is held apart from `lines`, so the 60-second refresh (`setLines`) doesn't reset it. Filters are not saved to `localStorage` or anywhere else.
- Every control has a `<label>` (visually hidden is fine).
- When no lines match, show "No lines match these filters" and a "Clear filters" button that resets every control.

## Acceptance criteria

- [ ] AC1: Each of the five columns has a filter control, and clicking or typing in one doesn't change any column width
- [ ] AC2: The Line and Details text filters narrow rows case-insensitively
- [ ] AC3: The Mode and Status dropdowns list only values present in the data and filter correctly
- [ ] AC4: The Incidents (30d) minimum hides lines below the number entered
- [ ] AC5: Filters combine with AND; when nothing matches, the empty state appears and "Clear filters" brings back all rows
- [ ] AC6: Active filters still apply after the 60-second refresh
- [ ] AC7: Every filter control has an accessible label
- [ ] AC8: Reloading clears the filters but restores saved column widths
- [ ] AC9: Unit tests for `filterLines` cover AC2–AC5

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17c-filterable-columns.md AC4 AC5 AC1 AC7`.

1. **AC4, AC5** (Playwright): sign in as admin with demo data on and go to `/`. Set Mode to `tube` and the Incidents (30d) minimum to `1`; expect only tube lines with a count of 1 or more. Then also type `zzzz` in the Line filter; expect "No lines match these filters". Click "Clear filters"; expect every line back and every control reset.
2. **AC1, AC7** (Playwright): snapshot the table header; expect five labelled controls (Line, Mode, Status, Details, Incidents (30d)). Record the `<col>` widths, click and type in each control, then expect the widths to be unchanged.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Incidents (30d) column and query (17a)
- Line colour stripe and status icon (17b)
- Sorting columns
- Persisting filters
- Filtering on `/trends`, `/incidents` or `/admin`

## Try it

> Implement specs/17-board-columns/tickets/17c-filterable-columns.md
> /verification specs/17-board-columns/tickets/17c-filterable-columns.md AC4 AC5 AC1 AC7
