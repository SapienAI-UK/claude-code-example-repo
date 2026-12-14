---
name: brand-guidelines
description: Gapwatch brand guidelines (colours, type, spacing tokens, status badges, line identifiers, components and voice). Use when answering any question about Gapwatch branding or styling, and when building or changing anything user-facing (pages, components, CSS, charts, copy, slides or decks).
---

# Gapwatch brand guidelines

Gapwatch helps London commuters decide, at a glance, whether their journey is OK. Everything should feel **calm, clear and trustworthy**, like a good station announcement, not an alarm.

## Core rules (always apply)

1. **Status first.** The most important information on any screen is "is my line OK?" Make status scannable before anything else.
2. **Never colour alone.** Every status shows an icon **and** a text label as well as its colour. Users may be colour-blind, in bright sunlight, or on a greyscale e-reader.
3. **Status colours ≠ line colours.** The four status colours (plus neutral "closed") are only used for status. TfL line colours are only used to *identify* a line (a small stripe or dot), never to signal status.
4. **Contrast:** all text meets WCAG AA (4.5:1 for body text, 3:1 for large text and icons).
5. **Use the tokens.** All colours, radii and spacing come from the brand tokens (`--gw-*`). On the web, define them once as CSS custom properties and reference them everywhere else.
6. **Calm voice.** Plain British English, specific, no exclamation marks, no emoji, no jokes about delays.

## When to read the reference files

Open only the file the current task needs, when it needs it; don't read them all up front.

- Setting up or changing colours, type, spacing: [references/tokens.md](references/tokens.md) (has the exact values and the CSS to paste)
- Building status badges, line identifiers, tables, charts, header, empty states: [references/components.md](references/components.md)
- Writing any copy (status text, reasons, errors, buttons, empty states): [references/voice.md](references/voice.md)

## Quick checklist before you finish

- [ ] Every colour comes from the tokens (on the web: defined once, no stray `#` hex values elsewhere)
- [ ] Every status badge has an icon, a label, and a status colour
- [ ] Line colours appear only as identifiers
- [ ] Copy follows the voice guide
- [ ] Contrast checked for any new colour pairing
