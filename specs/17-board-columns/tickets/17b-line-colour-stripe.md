# 17b · TfL line colour stripe

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (C)
**Split:** vertical slice
**Depends on:** 17a. **Blocks:** 17c.

## Goal

Every row on the live board carries a narrow stripe in its TfL line colour, set by `--gw-line-*` tokens and kept separate from status colouring.

## Context

- Relevant code: `src/app/globals.css` (token block), `src/app/LiveBoard.tsx`, `src/app/board.module.css`, `src/app/components/StatusBadge.tsx`, `src/app/components/StatusBadge.module.css`
- Conventions: load the `brand-guidelines` skill first (line colours in `references/tokens.md`, status icons in its status table, line identifier in `references/components.md`); `.claude/rules/web-ui.md`
- 17a runs first because it also edits the board's table markup; this ticket does not use anything 17a builds.

## Requirements

- One `--gw-line-<id>` token per line in the brand table, defined only in the `globals.css` token block, plus a neutral fallback token `--gw-line-unknown` with the `--gw-border` value.
- One mapping from TfL line id to token, in one place. Lines not in the mapping get the fallback.
- The stripe is an element inside the Line cell, before the line name, with `aria-hidden="true"`. It is not on the row's left edge: that place holds the disrupted rows' status accent bar, which stays as it is, together with the disrupted row background.
- `StatusBadge` gains the brand's status icon for each category, hidden from assistive technology (the label already states the status). Status colours do not change. The badge has no icon today, so building it is part of this ticket.

## Acceptance criteria

- [ ] AC1: Every row shows a stripe in that line's TfL colour next to the line name.
- [ ] AC2: A line id not in the mapping gets the neutral fallback (covered by a Vitest test of the mapping).
- [ ] AC3: Line colours come only from `--gw-line-*` tokens; no raw hex appears in `src/app` outside the token block in `globals.css`.
- [ ] AC4: The stripe has `aria-hidden="true"` and the line name remains the cell's accessible text.
- [ ] AC5: Disrupted rows still show their background and left-edge accent bar alongside the stripe.
- [ ] AC6: The status badge shows an icon, a label and the status colour, none of which depend on the line colour.
- [ ] AC7: Resizing still works on every column.

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC5 AC3`.

1. **AC1 + AC5** (Playwright): sign in as admin, load demo data from `/admin`, go to `/`, take a screenshot; expect a coloured stripe beside each line name (for example red on Central, if present), and disrupted rows still tinted with their left accent bar.
2. **AC3** (command): `grep -rnE '#[0-9a-fA-F]{3,8}\b' src/app --include=*.css --include=*.tsx`; expect matches only in the token block at the top of `src/app/globals.css`.

AC2 is checked by the mapping's Vitest test: demo data only uses lines from the configured modes, which are all mapped.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Stripes on `/trends`, `/incidents` or `/admin`
- Fetching line colours from the TfL API
- Filters (17c)

## Try it

> Implement specs/17-board-columns/tickets/17b-line-colour-stripe.md
> /verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC5 AC3
