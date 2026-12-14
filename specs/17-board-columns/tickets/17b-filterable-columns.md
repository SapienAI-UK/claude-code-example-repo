# 17B · Filterable columns

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (requirement B)
**Depends on:** 17A (resizable columns) must be done first. The filter controls sit in the headers beside the resize handles.
**Also touches:** the Incidents (30d) filter needs the column from 17D. Build the other filters first and add that one when 17D lands.

## Goal

Users can narrow the live board by filtering on each column.

## Context

- Relevant code: `src/app/LiveBoard.tsx`, `src/app/board.module.css`
- UI conventions: `.claude/rules/web-ui.md` (every form control has a label)

## Requirements

- Each column has a filter control in the header area, placed so it does not interfere with the resize handle:
  - Line and Details: text input (case-insensitive "contains")
  - Mode and Status: dropdown built from the values present in the data
  - Incidents (30d): minimum-number input
- Filters combine with AND.
- Filtering is client-side on the already-loaded lines and survives the 60-second auto-refresh.
- Filters are not persisted across reloads.
- When nothing matches, show "No lines match these filters" and a way to clear them.

## Acceptance criteria

- [ ] B1: Clicking or typing in a filter control does not start a resize
- [ ] B2: Line and Details text filters narrow rows case-insensitively
- [ ] B3: Mode and Status dropdowns list only values present in the data and filter correctly
- [ ] B4: The Incidents (30d) minimum filter hides lines below the number entered (once 17D is in)
- [ ] B5: Several filters combine with AND
- [ ] B6: The empty state appears when nothing matches, and its clear action restores all rows
- [ ] B7: Active filters are still applied after the 60-second refresh
- [ ] B8: Every filter control has an accessible label
- [ ] B9: Reloading the page clears the filters
- [ ] B10: `npm test`, `npm run lint` and `npm run build` pass

## Out of scope

- Sorting
- Persisting filters
- Filtering on pages other than the live board

## Try it

> Implement specs/17-board-columns/tickets/17b-filterable-columns.md (17A is already done)
