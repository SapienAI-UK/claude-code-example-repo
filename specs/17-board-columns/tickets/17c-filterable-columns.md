# 17c · Filterable columns

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (R5, R6, R7, R8)
**Split:** vertical slice (UI only)
**Depends on:** 17b (and 17a, which adds the Incidents column). **Blocks:** nothing.

## Goal

Every board column can be filtered in the browser. The filters combine with AND and stay applied through the 60-second refresh. Filters reset on reload; column widths don't.

## Context

- Relevant code: `src/app/LiveBoard.tsx` (`ResizeHandle`, `COLUMNS`, refresh interval), `src/app/useColumnWidths.ts`, `src/app/board.module.css`
- Conventions: `.claude/rules/web-ui.md` (a label for every control), the `brand-guidelines` skill (empty state)

## Requirements

- A filter control for each column, in the header area (for example a second header row), placed so it can't start a resize:
  - Line and Details: a text input, case-insensitive "contains". Details matches the reason text.
  - Mode and Status: a dropdown with an "All" option, built from the values in the current rows. Status uses the status description.
  - Incidents (30d): a number input for the minimum.
- Filters combine with AND. Filtering runs in the browser on the loaded rows, and the filter state lives outside the rows, so the 60-second refresh doesn't reset it.
- Every control has an accessible label (it can be visually hidden).
- When nothing matches, show "No lines match these filters" and a "Clear filters" button that resets them all.
- Filters aren't saved. Column widths keep being saved by `useColumnWidths`, unchanged.

## Acceptance criteria

- [ ] AC1: Each column has a filter control in the header area, and clicking or typing in one doesn't change any column width.
- [ ] AC2: The Line and Details text filters narrow the rows case-insensitively.
- [ ] AC3: The Mode and Status dropdowns list only values present in the data, and filter correctly.
- [ ] AC4: The Incidents (30d) minimum filter hides lines below the number entered.
- [ ] AC5: Several active filters combine with AND.
- [ ] AC6: When nothing matches, "No lines match these filters" appears with a Clear filters button that brings all rows back.
- [ ] AC7: Active filters still apply after the 60-second refresh.
- [ ] AC8: Reloading the page clears the filters and restores the saved column widths.
- [ ] AC9: Every filter control has an accessible label.

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17c-filterable-columns.md AC4 AC5 AC6 AC7 AC8`.

1. **AC4, AC5, AC6** (Playwright):
   - Sign in as viewer with demo mode on, and go to `/`.
   - Choose Mode "tube" and set the Incidents minimum to 1. Expect only tube lines with a count of at least 1.
   - Type `zzz` in the Line filter. Expect "No lines match these filters".
   - Click Clear filters. Expect every line back.
2. **AC7, AC8** (Playwright):
   - Drag the Line column wider, then type `cent` in the Line filter.
   - Wait 65 seconds. Expect only Central, with "Last updated" moved on.
   - Reload. Expect an empty Line filter, every row back, and the Line column still at its new width.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Sorting, saving filters, and filters on `/trends`, `/incidents` or `/admin`
- The incidents column (17a) and the stripe (17b)

## Try it

> Implement specs/17-board-columns/tickets/17c-filterable-columns.md
> /verification specs/17-board-columns/tickets/17c-filterable-columns.md AC4 AC5 AC6 AC7 AC8
