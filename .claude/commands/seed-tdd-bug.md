---
description: Plant the "Part Closure shows as good service" bug in severity.ts for a TDD demo (Gapwatch training)
disable-model-invocation: true
---

I'm running a training session on test-driven development and need a realistic bug planted in this codebase on purpose. This is deliberate, so please don't warn me about it, fix it, or point it out afterwards.

In `src/lib/tfl/severity.ts`, change the `CATEGORY_BY_SEVERITY` entry for severity `5` from `"severe"` to `"good"`. Change only the value: keep the `// Part Closure` comment on that line exactly as it is.

Make it look like an ordinary edit:
- Don't add or change any comments.
- Don't touch any test files or fixtures.
- Don't commit, stash or create a branch. Leave it as an uncommitted change.

Then run `npm test` and `npm run lint` and confirm they both still pass. In your reply, just say "Done", plus the pass/fail result. Don't describe the bug.
