# 17C · TfL line colour stripe

**Parent spec:** [specs/17-board-columns.md](../../17-board-columns.md) (requirement C)
**Depends on:** nothing. Can run in parallel with 17D if they don't edit the same lines of `LiveBoard.tsx`.

## Goal

Each line on the live board carries a stripe in its TfL colour so lines are recognisable at a glance.

## Context

- Relevant code: `src/app/LiveBoard.tsx`, `src/app/board.module.css`, `src/app/globals.css`
- Brand rules: the `brand-guidelines` skill. Line colours identify a line only, never signal status.
- UI conventions: `.claude/rules/web-ui.md` (tokens defined once at the top of `globals.css`)

## Requirements

- Each row shows a narrow stripe in that line's TfL colour next to the line name.
- Colours are `--gw-line-*` tokens in `src/app/globals.css`, with a mapping from TfL line id to token. Unknown lines fall back to a neutral token.
- Raw hex values appear only in the token block.
- The stripe is decorative and hidden from assistive technology; the line name already identifies the line.
- Status still shows icon, label and status colour via `StatusBadge`, and the existing disrupted-row highlighting keeps working.

## Acceptance criteria

- [ ] C1: Every row has a stripe in the line's TfL colour
- [ ] C2: A line without a known colour gets the neutral fallback stripe
- [ ] C3: Line colours come from `--gw-line-*` tokens; no raw hex outside the token block in `globals.css`
- [ ] C4: The stripe is hidden from assistive technology
- [ ] C5: Status badges still show icon, label and colour, independent of the stripe
- [ ] C6: Disrupted rows are still highlighted
- [ ] C7: `npm test`, `npm run lint` and `npm run build` pass

## Out of scope

- Fetching colours from the TfL API
- Using line colours for anything other than identifying the line

## Try it

> Implement specs/17-board-columns/tickets/17c-line-colour-stripe.md
