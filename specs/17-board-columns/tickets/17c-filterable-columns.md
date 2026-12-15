# 17c · Filterable columns

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (B)
**Split:** vertical slice (UI only)
**Depends on:** 17a. **Blocks:** nothing.

## Goal

Every column on the live board has a labelled filter. Filters combine with AND, run client-side on the loaded lines, survive the auto-refresh, and are not persisted.

## Context

- Relevant code: `src/app/LiveBoard.tsx` (header cells already hold the resize handles from requirement A), `src/app/board.module.css`
- Conventions: `.claude/rules/web-ui.md` (every form control has a label)

## Requirements

- Line and Details: text input, case-insensitive "contains" (Details matches `reason`).
- Mode and Status: dropdown with an "All" option plus only the values present in the loaded rows.
- Incidents (30d): minimum-number input.
- Filter controls sit in the header area apart from the resize handle; clicking or typing in them never starts a resize.
- Filters live in component state only (not `localStorage`), so a reload clears them.
- When no row matches, show "No lines match these filters" and a button that clears all filters.

## Acceptance criteria

- [ ] AC1: The Line and Details text filters narrow the rows case-insensitively
- [ ] AC2: The Mode and Status dropdowns list only values present in the data and filter correctly
- [ ] AC3: The Incidents (30d) minimum filter hides lines whose count is below the number entered
- [ ] AC4: Multiple filters combine with AND
- [ ] AC5: When nothing matches, the empty-state message appears and its clear action brings back all rows
- [ ] AC6: Clicking a filter control does not change any column's width
- [ ] AC7: Active filters are still applied after the 60-second refresh
- [ ] AC8: Every filter control has an accessible label
- [ ] AC9: Reloading the page clears the filters while saved column widths are restored

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17c-filterable-columns.md AC2 AC6 AC9 AC7`.

1. **AC2 + AC6 + AC9** (Playwright): sign in as viewer with demo data active, go to `/`; click each filter control and confirm no column width changes; open the Status dropdown and expect only statuses visible in the table, and picking one leaves only rows with that status; then resize a column with the keyboard and reload, and expect the width kept and the filters cleared.
2. **AC7** (Playwright): type a line name fragment into the Line filter, wait 65 seconds for the auto-refresh (watch for the `/api/status` request), and expect the table still filtered.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Computing the incident count (17a)
- The line colour stripe and status icon (17b)
- Sorting columns and persisting filters

## Try it

> Implement specs/17-board-columns/tickets/17c-filterable-columns.md
> /verification specs/17-board-columns/tickets/17c-filterable-columns.md AC2 AC6 AC9 AC7
