# 17b · Line colour stripe and status icon

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (C1–C4)
**Split:** vertical slice (UI)
**Depends on:** 17a. **Blocks:** 17c.

## Goal

Each row on the live board has a decorative stripe in the line's TfL colour next to the line name, and every status badge shows an icon, a label and its status colour.

## Context

- Relevant code: `src/app/globals.css` (token block at the top), `src/app/board.module.css`, `src/app/LiveBoard.tsx`, `src/app/components/StatusBadge.tsx`, `src/app/components/StatusBadge.module.css`
- Conventions: `AGENTS.md`, `.claude/rules/web-ui.md`. Load the `brand-guidelines` skill first: `references/tokens.md` has the TfL line colours and the status icons, `references/components.md` describes the badge and the line stripe

## Requirements

- Add `--gw-line-<lineId>` tokens to the token block in `src/app/globals.css` for the 19 lines in the brand table, named by TfL line id: `bakerloo`, `central`, `circle`, `district`, `hammersmith-city`, `jubilee`, `metropolitan`, `northern`, `piccadilly`, `victoria`, `waterloo-city`, `dlr`, `elizabeth`, `liberty`, `lioness`, `mildmay`, `suffragette`, `weaver`, `windrush`. Also add `--gw-line-unknown: var(--gw-border)` as the neutral fallback.
- A TypeScript mapping (for example `src/lib/tfl/lineColours.ts`) from TfL line id to `var(--gw-line-…)`, falling back to `var(--gw-line-unknown)`. It contains no hex values.
- A 4px stripe sits **inside the Line cell, next to the line name**, with `aria-hidden="true"`. It must not sit on the row's left edge, because disrupted rows already use an inset left accent bar there (`board.module.css`). An inline style is allowed for the data-driven `var()` value.
- **The spec assumes `StatusBadge` already has an icon, but it doesn't**, so this ticket adds one: a decorative icon per category (good ✓ check, minor ! in a triangle, severe !! in a triangle, suspended ⊘ no-entry, closed ☾ moon), drawn as inline SVG with `currentColor` and `aria-hidden="true"`. The label stays the meaning.

## Acceptance criteria

- [ ] AC1: Every row shows a stripe in its line's TfL colour next to the line name
- [ ] AC2: An unknown line id falls back to the neutral token (unit test, for example `src/lib/tfl/lineColours.test.ts`)
- [ ] AC3: Line colour hex values appear only in the token block in `src/app/globals.css`
- [ ] AC4: The stripe is hidden from assistive technology, and the line's accessible text is just its name
- [ ] AC5: Every status badge shows a category icon, its label and its status colour, and the icon is `aria-hidden`
- [ ] AC6: Disrupted rows keep their tinted background and left accent bar alongside the stripe
- [ ] AC7: Line tokens aren't used for status styling, and status tokens aren't used for the stripe

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17b-line-stripe-and-status-icon.md AC1 AC5 AC6`.

1. **AC1, AC5** (Playwright): sign in as admin with demo data on and go to `/`. Screenshot the board. Expect a coloured stripe beside each line name, and that evaluating the computed background colour of the Central row's stripe gives `rgb(227, 32, 23)`. Expect each status badge to show an icon and a label.
2. **AC6** (Playwright): on the same page, find a disrupted row (demo data always ends with an incident happening now). Expect its cells to have the tinted background, the first cell to have the inset left accent bar, and the stripe to still show.

AC2 has no step: demo data only includes lines that have a colour, so the `lineColours` unit test (run by `npm test`) covers it.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Incidents (30d) column (17a)
- Filters (17c)
- Line colours on `/trends`, `/incidents` or `/admin`
- Fetching line colours from the TfL API

## Try it

> Implement specs/17-board-columns/tickets/17b-line-stripe-and-status-icon.md
> /verification specs/17-board-columns/tickets/17b-line-stripe-and-status-icon.md AC1 AC5 AC6
