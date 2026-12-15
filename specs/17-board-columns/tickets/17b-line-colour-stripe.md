# 17b · TfL line colour stripe

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (C1–C4)
**Split:** vertical slice (UI only)
**Depends on:** nothing. **Blocks:** 17c.

## Goal

Every row on the live board shows a narrow stripe in its line's TfL colour next to the line name, clearly separate from status styling, and the status badge shows an icon, a label and a status colour.

## Context

- Relevant code: `src/app/globals.css` (`:root` token block), `src/app/board.module.css` (the existing `.disrupted` rows use an inset `box-shadow` on the first cell as a status-coloured left bar), `src/app/LiveBoard.tsx`, `src/app/components/StatusBadge.tsx` and `StatusBadge.module.css`
- Brand: load the `brand-guidelines` skill first. Line colours are in `references/tokens.md` ("TfL line colours"); badge icons are in the status palette table and `references/components.md`.
- `StatusBadge` currently shows only a label and a colour; it has no icon yet.
- Conventions: `AGENTS.md`, `.claude/rules/web-ui.md`

## Requirements

- Add `--gw-line-<id>` tokens to the `:root` block of `globals.css` for all 19 lines in the brand table (TfL ids: `bakerloo`, `central`, `circle`, `district`, `hammersmith-city`, `jubilee`, `metropolitan`, `northern`, `piccadilly`, `victoria`, `waterloo-city`, `dlr`, `elizabeth`, `liberty`, `lioness`, `mildmay`, `suffragette`, `weaver`, `windrush`), plus `--gw-line-unknown: var(--gw-border)`.
- One mapping from TfL line id to token (for example `lineColourVar(lineId)` in `src/app/lineColours.ts`); unknown ids return the fallback token.
- The stripe is its own element in the Line cell, with `aria-hidden="true"`, coloured by `var(--gw-line-…)`. It does not reuse or replace the `.disrupted` status bar, which keeps working as now.
- `StatusBadge` shows the brand icon for each status category before the label: ✓ good, ! in triangle minor, !! in triangle severe, ⊘ suspended, ☾ closed. Inline SVG with `currentColor`, `aria-hidden="true"`; no icon library.
- Line colours are never used in status styling. Every colour this ticket adds is a token in the `:root` block; it adds no raw hex anywhere else.

## Acceptance criteria

- [x] AC1: Each row has a stripe in its line's TfL colour, taken from a `--gw-line-*` token
- [x] AC2: An unknown line id gets the neutral fallback token
- [x] AC3: This ticket adds no raw hex value outside the `:root` token block in `globals.css`
- [x] AC4: Disrupted rows keep their status background and status-coloured left bar alongside the stripe
- [x] AC5: Every status badge shows an icon, its label and its status colour; the icon is hidden from assistive technology
- [x] AC6: The stripe is hidden from assistive technology and the line name still identifies the row
- [x] AC7: Line colours appear only in the stripe, never in status styling

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC4 AC2`.

1. **AC1, AC4** (Playwright): sign in as viewer with demo data showing, go to `/`, choose a row with a non-good status badge; with `browser_evaluate`, expect its stripe element's computed background colour to equal the computed value of that line's `--gw-line-*` token, and its row to still have the disrupted background and left bar; the badge shows an icon and a label. Take one screenshot of the board.
2. **AC2** (command): `npx vitest run src/app/lineColours.test.ts`; expect the "unknown line uses the neutral token" test to pass. (Every demo line has a known colour, so the fallback cannot be shown in the browser.)

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Fetching line colours from the TfL API
- Moving the existing raw hex in `globals.css` element styles and `trends.module.css` onto brand tokens
- Line identifiers on `/trends`, `/incidents` or `/admin`
- The Incidents column (17a) and filters (17c)

## Try it

> Implement specs/17-board-columns/tickets/17b-line-colour-stripe.md
> /verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC4 AC2
