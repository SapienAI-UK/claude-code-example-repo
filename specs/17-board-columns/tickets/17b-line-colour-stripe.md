# 17b · Line colour stripe and status icon

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (C)
**Split:** vertical slice
**Depends on:** nothing. **Blocks:** nothing.

## Goal

Each row on the live board shows a narrow stripe in the line's TfL colour next to the line name, and the status badge shows an icon, a label and a status colour, so the stripe is never mistaken for status.

## Context

- Relevant code: `src/app/globals.css` (token block), `src/app/LiveBoard.tsx`, `src/app/board.module.css`, `src/app/components/StatusBadge.tsx`, `src/app/components/StatusBadge.module.css`
- Conventions: the `brand-guidelines` skill (load it before choosing colours), `.claude/rules/web-ui.md`, `src/lib/tfl/AGENTS.md` (`line_id` is the stable key)

## Requirements

- Add `--gw-line-<id>` tokens for every line in the default modes (the 11 tube lines, DLR, Elizabeth line, and the Overground lines liberty, lioness, mildmay, suffragette, weaver and windrush), plus `--gw-line-neutral`, only in the `:root` token block of `globals.css`.
- One mapping from TfL `line_id` to token; an id it doesn't know gets the neutral token.
- The stripe is decorative (`aria-hidden="true"`). The line's colour reaches it through a CSS variable or class, never a hex value outside the token block.
- The stripe is visually distinct from the existing disrupted-row bar (`.disrupted > td:first-child` box-shadow), and both stay visible together.
- `StatusBadge` gets an icon per status category (today it has only a label and colour; the brand guidelines require an icon). The icon is decorative because the label carries the meaning; label and colour are unchanged.

## Acceptance criteria

- [ ] AC1: Each row shows a stripe in its line's `--gw-line-*` colour next to the line name
- [ ] AC2: An unknown line id gets the neutral fallback token
- [ ] AC3: Line colour hex values appear only in the token block in `globals.css` (none in CSS modules or TSX)
- [ ] AC4: Every status badge shows an icon, a label and its status colour, independent of the stripe
- [ ] AC5: The stripe is hidden from assistive technology
- [ ] AC6: Disrupted rows still show their background and left-edge highlight alongside the stripe
- [ ] AC7: Line colours are not used for any status styling

## Verification

At most two steps. Run with `/verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC4 AC3`.

1. **AC1 + AC4** (Playwright): sign in as viewer with demo data active, go to `/`; expect a coloured stripe in each Line cell whose computed colour matches `--gw-line-<id>` for that row, and a disrupted row (the demo always has some in its last hour) showing both its stripe and a badge with an icon and a label. Take a screenshot.
2. **AC3** (command): `grep -rnE "#[0-9a-fA-F]{3,6}" src/app --include=*.module.css --include=*.tsx`; expect no line colour hex values. Also `npx vitest run src/app/lineColours.test.ts` (the mapping test); expect it to pass, including the AC2 fallback case.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- The Incidents (30d) column (17a)
- Filters (17c)
- Fetching line colours from the TfL API

## Try it

> Implement specs/17-board-columns/tickets/17b-line-colour-stripe.md
> /verification specs/17-board-columns/tickets/17b-line-colour-stripe.md AC1 AC4 AC3
