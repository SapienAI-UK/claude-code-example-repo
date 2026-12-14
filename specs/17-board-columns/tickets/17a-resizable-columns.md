# 17A · Resizable columns

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (requirement A)
**Depends on:** nothing. **Blocks:** 17B.

## Goal

Users can drag column borders on the live board to resize columns, and their widths are remembered.

## Context

- Relevant code: `src/app/LiveBoard.tsx`, `src/app/board.module.css`
- UI conventions: `.claude/rules/web-ui.md` (plain CSS, CSS modules, no inline styles except data-driven values such as a column width)

## Requirements

- Every column header on the live board has a drag handle that resizes that column.
- Columns have a minimum width so content never becomes unreadable.
- Widths are saved in `localStorage` and restored on reload.
- Resizing works from the keyboard: the handle is focusable and arrow keys adjust the width.

## Acceptance criteria

- [x] A1: Dragging a column's handle changes its width
- [x] A2: A column cannot be resized below the minimum width
- [x] A3: The handle is keyboard-focusable and arrow keys resize the column
- [x] A4: Reloading the page restores the saved widths
- [x] A5: `npm test`, `npm run lint` and `npm run build` pass

## Out of scope

- Filters, the stripe and the incident count (tickets 17B, 17C, 17D)
- Resizing on any page other than the live board

## Try it

> Implement specs/17-board-columns/tickets/17a-resizable-columns.md
