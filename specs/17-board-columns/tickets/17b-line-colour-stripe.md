# 17b · TfL line colour stripe

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (R9, R10, R11)
**Split:** vertical slice (UI only; its dependency on 17a is the shared files, `LiveBoard.tsx` and `board.module.css`)
**Depends on:** 17a. **Blocks:** 17c.

## Goal

Every row on the board has a 4px stripe in the line's TfL colour next to the line name. The colours come from `--gw-line-*` tokens. Status stays clearly separate, shown by a badge with an icon, a label and the status colour.

## Context

- Relevant code: `src/app/globals.css` (token block), `src/app/LiveBoard.tsx`, `src/app/board.module.css`, `src/app/components/StatusBadge.tsx` and `StatusBadge.module.css`
- Conventions:
  - load the `brand-guidelines` skill first: `references/tokens.md` has the line colour table, and `references/components.md` covers the line identifier and the status badge
  - `.claude/rules/web-ui.md`

## Requirements

- Add one `--gw-line-<tfl-line-id>` token for each line in the brand table (tube, DLR, Elizabeth line and the six Overground lines). Add them to the existing token block only.
  - Add `--gw-line-unknown`, set to `var(--gw-border)`.
- Add a single mapping from TfL line id to token, for example `lineColourVar(lineId)` in `src/lib/tfl/lineColours.ts`. Unknown ids get `--gw-line-unknown`.
- The stripe is a 4px element inside the Line cell, just before the name, with `aria-hidden="true"`.
  - Its colour is set inline as `var(--gw-line-…)`. That's allowed because it's a data-driven value.
- The disrupted-row bar in the status colour stays on the row edge, separate from the line stripe (leave a gap between them), and the disrupted-row background still works.
- `StatusBadge` gains a decorative inline SVG icon (`aria-hidden`, `currentColor`) for each category, as in the brand palette (✓, ! triangle, !! triangle, ⊘, ☾). The label and colour stay. The badge has no icon today, so this ticket builds it.
- Line colours never appear in status styling.

## Acceptance criteria

- [ ] AC1: Every board row has a stripe in its line's TfL colour, and it's hidden from assistive technology.
- [ ] AC2: An unknown line id maps to `--gw-line-unknown`, which is the neutral fallback.
- [ ] AC3: Line colours are defined only as `--gw-line-*` tokens in the `globals.css` token block. No line colour hex appears anywhere else, and the change adds no new raw hex outside the token block.
- [ ] AC4: A disrupted row still shows its status-coloured edge bar and tinted background alongside the line stripe, and the two can be told apart.
- [ ] AC5: Every status badge shows an icon, a label and its status colour, whatever the line colour is.
- [ ] AC6: The badge icon is `aria-hidden`, and the label carries the meaning.
- [ ] AC7: Every token the mapping uses is defined in `globals.css`.

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC4 AC2 AC3`.

1. **AC1, AC4** (Playwright):
   - Sign in as viewer with demo mode on, and go to `/`.
   - Expect each row to have an `aria-hidden` stripe before the line name, and the Central row's stripe computed colour to equal the computed value of `--gw-line-central`.
   - Expect a disrupted row to show both the status edge bar and the line stripe, plus a badge with an icon and a label. Take a screenshot.
2. **AC2, AC3** (command): `npx vitest run src/lib/tfl/lineColours.test.ts`. Expect it to pass, with tests that:
   - an unknown id gives `--gw-line-unknown`;
   - every mapped token is declared in the token block of `globals.css`;
   - no line colour hex appears outside it.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- The incidents column (17a) and filters (17c)
- Fetching line colours from TfL
- Removing raw hex that's already in `globals.css` or `trends.module.css`

## Try it

> Implement specs/17-board-columns/tickets/17b-line-colour-stripe.md
> /verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC4 AC2 AC3
