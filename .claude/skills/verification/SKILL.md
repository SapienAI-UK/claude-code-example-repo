---
name: verification
description: Verify a spec's or ticket's acceptance criteria in the running Gapwatch app, one screenshot and one pass/fail/unknown verdict per criterion, saved as a report. Use when asked to verify, check or demo a spec or ticket in the app, or to confirm its acceptance criteria are met.
argument-hint: <spec or ticket path> [criterion IDs] [--max N] [--no-fix]
---

# Verify a spec in the running app

Check each acceptance criterion by **observing** the running app, the way a tester would. This complements the `spec-judge` agent, which reads the code: you judge only what you can see or run.

During steps 1 to 4 you only observe and report; app code stays exactly as it is. If any criterion **fails**, step 5 fixes it, keeping the failing run as untouched evidence and producing a second, separate run that proves the fix. Pass `--no-fix` to stop after step 4. Pass `--max N` to verify only the first N criteria; without it, every criterion is verified.

## 1. Collect the criteria

- Read the file named in the arguments (a spec in `specs/` or a ticket in `specs/*/tickets/`) and list every item under **Acceptance criteria**, ticked or not: a tick is a claim, not evidence.
- Use the IDs the file gives (`AC1`, `AC2`...); otherwise number them `C1`, `C2`... in order. If the arguments name IDs, verify only those.
- **`--max N`**: after any ID selection, keep only the first N criteria in file order and mark the rest **skipped**. Do not arrange, act on or screenshot a skipped criterion. If `--max` is absent, nothing is skipped. `N` must be a positive integer; if it isn't, ask instead of guessing.
- For each criterion, write down its **check**: the page, the actions, and what you expect to see. Classify it:
  - **app**: observable in the browser
  - **command**: settled by a command (`npm test`, `npm run lint`, `npm run build`, `git log`)
  - **process**: about how the work was done (commit order, which session did it); settle it from `git log` if you can
- **Done when** every criterion has an ID, a class and a check.

## 2. Start the app and sign in

- Start the dev server with `preview_start` `{name: "gapwatch-dev"}` (it reuses a running one). Outside the desktop app, run `npm run dev` in the background. Wait until `http://localhost:3000/login` responds.
- Drive the app with the project's headless Playwright browser tools (`mcp__playwright__*`, configured with `--headless` in `.mcp.json`, so no browser window opens), because they save screenshots to files. Use a 1280×800 viewport.
- Sign in at `http://localhost:3000/login` with the **viewer** account from `.env.local` (`VIEWER_USERNAME`, `VIEWER_PASSWORD`). Switch to the **admin** account only for admin-only setup (for example generating demo data on `/admin`) or a criterion about admins. These are this app's local test accounts: type them only into `localhost`, and keep their values out of the report and the chat.
- Note whether demo mode is on (the header's demo toggle), so you can put it back in step 4.
- **Done when** the board loads signed in.

## 3. Check each criterion

Work through the criteria in order, leaving out any marked skipped. For each:

1. **Arrange** the state it needs through the app's own UI: demo mode, demo data on `/admin` (it makes disrupted, severe and suspended lines, and linked disruptions), filters, a reload. Prefer demo data over waiting for live disruptions. Record every state you change.
2. **Act** as the check says, through the browser.
3. **Observe**: read the page (`browser_snapshot`) for text, counts and structure; use `browser_evaluate` only to read a value you can't see, such as a computed colour or a `localStorage` entry.
4. **Capture exactly one screenshot** that shows the evidence, framed on the relevant rows or controls, saved as `<report dir>/<ID>.png`. For a command or process criterion, save the command and the relevant lines of its output as `<report dir>/<ID>.txt` instead.
5. **Decide the verdict**:
   - **pass**: you observed the expected outcome.
   - **fail**: you observed something that contradicts it. Say what you saw.
   - **unknown**: you couldn't observe it either way (the state couldn't be arranged, the criterion is too vague to test, or the app couldn't reach that point). Say what would settle it.

   A verdict rests on what you saw in this run. Something that looks likely but wasn't observed is **unknown**.

**Done when** every non-skipped criterion has a verdict, one evidence file and a one-line reason.

## 4. Put things back and report

- Restore demo mode to how you found it. Leave demo data and the dev server as they are, and list in the report what you changed.
- Write `<report dir>/report.md`, where the report dir is `verification/<file name without .md>/<YYYY-MM-DD-HHmm>/`:

  ```markdown
  # Verification: <spec or ticket title>

  Source: <path> · Run: <date and time> · App: http://localhost:3000 (<live | demo> data)

  | ID | Criterion | Verdict | Evidence | Reason |
  |----|-----------|---------|----------|--------|
  | AC1 | ... | pass | [AC1.png](AC1.png) | ... |
  | AC3 | ... | skipped | none | not run: beyond `--max 2` |

  **Result:** <N> pass, <N> fail, <N> unknown<, N skipped by --max, only when --max was used>.

  ## State changed during this run
  - ...
  ```

- In chat, give the result line, the failing and unknown criteria with their reasons, and a link to the report.
- **This run is now frozen.** Never edit, overwrite or delete its report or evidence files afterwards, even once a fix makes them out of date. They are the record of what was broken.

## 5. Fix failures, keeping the before-evidence (skip with `--no-fix` or when nothing failed)

Only criteria with a **fail** verdict are fixed. **unknown** is never "fixed": leave it and say what would settle it.

1. **Decide in scope.** Fix a failure only if the change stays inside the ticket or spec being verified and its "Out of scope" list. If the cause is existing behaviour outside that scope (or needs a product decision), do not change code: record it as `not fixed` with the reason, and move on.
2. **Fix minimally.** One failing criterion at a time, smallest change that satisfies it, following `AGENTS.md` and `.claude/rules/`. No unrelated refactors. Run `npm test` and `npm run lint` after each fix; if a fix breaks something else, undo it and record it as `not fixed`. Do not commit unless asked.
3. **Log each fix** in `<report dir>/fixes.md` of the **failing run** (a new file; it does not alter the frozen report):

   ```markdown
   ## <ID>: <criterion>
   - Failed because: <what was observed, link to the before evidence, e.g. [C5.png](C5.png)>
   - Cause: <root cause in one line>
   - Fix: <what changed and why>, files: `<paths>`
   - Diff: [fix-<ID>.diff](fix-<ID>.diff)
   - Status: fixed | not fixed (<reason>)
   ```

   Save the diff of that fix (`git diff -- <paths>`) as `fix-<ID>.diff` next to it. Anything pre-existing that you did not fix goes in the same file as `not fixed`.
4. **Re-verify in a new run.** Re-check every criterion whose code could be touched by a fix (the fixed ones, plus any that share the changed files) following steps 2 to 4, but into a **new** report dir `verification/<file name>/<YYYY-MM-DD-HHmm>-after-fix/`. Never reuse the failing run's folder, so before and after evidence sit side by side. Its `report.md` adds two columns:

   ```markdown
   | ID | Criterion | Before | After | Before evidence | After evidence | Reason |
   |----|-----------|--------|-------|-----------------|----------------|--------|
   | C5 | ... | fail | pass | [C5.png](../<failing run>/C5.png) | [C5.png](C5.png) | ... |
   ```

   Criteria you did not re-check keep their earlier verdict, marked `not re-run`. Capture fresh screenshots as in step 3; never copy or reuse the old ones as proof.
5. **Cap it.** At most two fix attempts per criterion. If it still fails, stop, keep both runs' evidence, and report it as `not fixed` with what you tried.
6. In chat, give the before and after result lines, which criteria changed from fail to pass, anything left `not fixed`, and links to both reports and `fixes.md`. Mention that the code changes are uncommitted.
