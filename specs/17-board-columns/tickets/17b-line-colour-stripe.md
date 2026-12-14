# 17b · TfL line colour stripe

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (C)
**Split:** layer: UI
**Depends on:** nothing. **Blocks:** nothing.

## Goal

Each row on the live board carries a narrow stripe in its line's TfL colour next to the line name, so lines are quicker to spot.

## Context

- Relevant code: `src/app/globals.css` (token block), `src/app/LiveBoard.tsx`, `src/app/board.module.css`, `src/app/components/StatusBadge.tsx`
- Conventions: load the `brand-guidelines` skill before choosing colours (line colours are identifiers only); `.claude/rules/web-ui.md`

## Requirements

- Line colours are defined once as `--gw-line-*` tokens in `src/app/globals.css`, with a mapping from TfL line id to token. Lines without a known colour fall back to a neutral token.
- The stripe identifies the line only and is never used for status. Status keeps its icon, label and colour via `StatusBadge`.
- The stripe is decorative and hidden from assistive technology.
- The existing disrupted-row highlighting keeps working alongside the stripe.

## Acceptance criteria

- [ ] AC1: Each row has a stripe in its line's TfL colour; a line without a known colour gets the neutral fallback
- [x] AC2: Line colours come from `--gw-line-*` tokens; no raw hex appears outside the token block in `globals.css`
- [x] AC3: Status still shows icon, label and colour via `StatusBadge`, independent of the stripe
- [x] AC4: The stripe has `aria-hidden="true"`
- [x] AC5: Disrupted rows are still highlighted alongside the stripe

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC2 AC3`.

1. **AC1, AC3** (Playwright): sign in as admin, generate demo data on `/admin`, go to `http://localhost:3000/`; with `browser_evaluate`, read the stripe's computed colour for Victoria and for a line not in the mapping; expect Victoria's `--gw-line-*` value and the neutral token's value. One screenshot shows stripes beside status badges with their icon and label.
2. **AC2** (command): `grep -rnE '#[0-9a-fA-F]{3,6}\b' src --include=*.css --include=*.tsx`; expect matches only inside the token block in `src/app/globals.css`.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Fetching line colours from the TfL API
- The Incidents (30d) column (17a) and filters (17c)
- The stripe on any page other than the live board

## Try it

> Implement specs/17-board-columns/tickets/17b-line-colour-stripe.md
> /verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC2 AC3
