---
name: split-spec
description: Split a spec into implementable tickets, choosing between vertical slices (tracer bullets through database, API and UI) and layer-by-layer tickets, with dependencies, full acceptance criteria, and at most two verification steps (Playwright or a command) per ticket. Drafts the tickets in chat, then writes and commits them only after the user approves. Use when asked to split, break down, slice or ticket a spec.
argument-hint: <spec path>
allowed-tools: Bash(git add specs/*) Bash(git commit -m *) Bash(git status *)
---

# Split a spec into tickets

Turn one spec into a small set of tickets that the `implement` skill can build and the `verification` skill can check. You **draft first and write nothing** until the user approves the draft in chat.

## 1. Read the spec and the code it touches

- Read the spec named in the arguments (for example `specs/17-board-columns.md`). The **spec number** is the leading number of its file name (`17`).
- List every requirement and acceptance criterion. Give each an ID if the spec doesn't (`R1`, `R2`...).
- For each requirement, find which layers it touches, by reading the code (not guessing):
  - **database**: `src/db/schema.ts`, `src/db/queries*`, migrations (see `src/db/AGENTS.md`)
  - **API**: `src/app/api/*/route.ts`, `src/lib/**`
  - **UI**: pages and components in `src/app/`, CSS modules
- Note shared files: two requirements that edit the same file are a dependency or a conflict risk.
- **Done when** every requirement has its layers and the files it touches.

## 2. Choose the split: slices or layers

Decide once for the whole spec (or per group of requirements, if the spec clearly has two kinds of work), and write down why.

**Vertical slices (default).** Each ticket is a tracer bullet: one thin piece of user-visible behaviour, end to end through database → API → UI, demoable on its own. Choose this when:

- requirements are independent features a user can see separately;
- each slice touches a few files per layer;
- an early slice proves the path end to end, so later slices just widen it.

**Layer tickets.** Each ticket owns one layer or one cross-cutting change (for example "schema + migration", then "query and API", then "UI"). Choose this when:

- there is a **wide refactor**: a rename, a schema change many features read, a new shared abstraction, a change that touches many files across the codebase. Do the refactor as its own ticket(s) first, behaviour unchanged, and build features on top;
- one layer must exist before anything can be shown (a migration every slice needs);
- slicing would make several tickets edit the same files at once.

A mix is fine and common: a foundation/refactor ticket first, then vertical slices that depend on it. Say which tickets are which.

## 3. Draft the tickets

Rules for every ticket:

- **Split for the work, not for the checks.** Decide ticket boundaries in step 2 only. Never split or merge a ticket to fit the verification limit below.
- **Complete acceptance criteria.** List every criterion the ticket needs to be done, as many as that takes, each observable and testable. Every spec criterion the ticket covers appears in it, reworded if needed. Number them `AC1`, `AC2`...
- **At most 2 verification steps per ticket.** Pick the one or two criteria that best show the ticket works (usually its main user-visible behaviour, then its riskiest rule) and write a verification step for each. Other criteria get no step; they are checked by tests, review or the `spec-judge` agent. A step may cover two criteria when one observation proves both. Each step names its method:
  - **Playwright** (preferred for anything a user can see): the page, the action, what should appear. Written so the `verification` skill can follow it with `mcp__playwright__*` tools (navigate, click, snapshot, screenshot).
  - **Command**: for something with nothing to see (a migration, a query, a refactor with no behaviour change): the exact command and expected result, e.g. a named Vitest test passing.
- **Every verification step must be observable with what the app can actually be put into**: the UI, demo data from `/admin`, a reload, or a command. Before writing a Playwright step, check (in the demo data generator and the code) that the state it needs exists. If it needs data the demo doesn't produce (a line outside a mapping, a count over 1,000, a 30-day-old snapshot), don't make it a Playwright step: use a command step with a named Vitest test, or leave the criterion unverified and say in the draft which test covers it.
- **Check each criterion's assumptions against the code.** A criterion that says something "still" works, "keeps" a feature or "stays" a certain way assumes that thing exists today: confirm it does. If it doesn't (a badge "keeps its icon" when there is no icon), either make building it a requirement of the ticket or raise it in the draft as a question, so the builder never has to invent it.
- `npm test`, `npm run lint` and `npm run build` passing is the **definition of done** for every ticket. It goes in its own section, not in the acceptance criteria.
- A layer ticket with no UI still gets a verification step: a test, or an API call made through the browser with the signed-in session.
- List **Depends on** and **Blocks** for every ticket, using ticket IDs. A ticket with no dependencies says `nothing`. No cycles.
- Respect `AGENTS.md`: API tickets say the route calls `requireRole()` with its minimum role; page tickets say `requirePageRole()`; schema tickets say to run `npm run db:generate -- --name <change>`.
- Every spec requirement maps to exactly one ticket. Anything you leave out goes in the draft's "Not covered" line with a reason.

Ticket IDs are the spec number plus a letter, in build order: `17a`, `17b`, `17c`.

## 4. Show the draft and wait for approval

Post the draft in chat, not to files:

1. **Split decision**: slices, layers or mixed, and the reason in two or three sentences. If there is a wide refactor, name it.
2. **Dependency graph**: one line per ticket, e.g. `17a → 17b, 17c` (17a blocks 17b and 17c), and which tickets can run in parallel.
3. **Table**: ID, title, layers touched, depends on, criteria count, verified criteria (IDs).
4. **Each ticket in full**, in the format in step 5.
5. **Not covered**: spec items left out, with why (or "none").

Then ask: "Write and commit these tickets to `specs/<spec name>/tickets/`?" and **stop**. Revise on feedback and show the changed tickets again. Write files only after a clear yes in chat.

## 5. Write the tickets (after approval only)

- Folder: `specs/<spec file name without .md>/tickets/` (for `specs/17-board-columns.md`, that is `specs/17-board-columns/tickets/`).
- File name: `<ticket id>-<short-slug>.md`, prefixed with the spec number through the ID, e.g. `17a-resizable-columns.md`.
- If the folder already holds tickets, list them and ask whether to replace or add alongside before writing anything.
- One file per ticket, in this format (the `implement` skill reads the **Depends on** / **Blocks** line; the `verification` skill is pointed at the verified criteria by ID, so it runs only those steps):

```markdown
# <ID> · <Title>

**Parent spec:** [specs/<spec>.md](../../<spec>.md) (<requirement IDs>)
**Split:** <vertical slice | layer: database | layer: API | layer: UI | refactor>
**Depends on:** <ticket IDs or nothing>. **Blocks:** <ticket IDs or nothing>.

## Goal

One or two sentences: what is true when this ticket is done.

## Context

- Relevant code: `src/...`
- Conventions: `AGENTS.md`, `.claude/rules/...`, `docs/...` as relevant

## Requirements

- What must be true, including the auth rule for any route or page it adds

## Acceptance criteria

- [ ] AC1: <observable outcome>
- [ ] AC2: <observable outcome>
- [ ] AC3: <observable outcome>
- ... as many as the ticket needs

## Verification

At most two steps. Run with `/verification specs/<spec>/tickets/<file>.md <IDs>`.

1. **<AC ID(s)>** (Playwright): sign in as <viewer|admin>, go to `<url>`, <action>; expect <what is visible>.
2. **<AC ID(s)>** (command): `<command>`; expect <result>.

## Definition of done

`npm test`, `npm run lint` and `npm run build` pass.

## Out of scope

- Work owned by other tickets (name them)

## Try it

> Implement specs/<spec>/tickets/<file>.md
> /verification specs/<spec>/tickets/<file>.md <verified AC IDs>
```

- Do not edit the spec itself.

## 6. Commit the tickets

The user's yes in step 4 covers this commit: don't ask again.

- Stage **only the ticket files you just wrote**, by path: `git add specs/<spec>/tickets/<file>.md ...`. Never `git add .` or `-A`, and never stage anything else, even if other files are modified.
- Commit on the current branch with `git commit -m "<message>"`. The message is `Add tickets for spec <NN>: <ids and short titles>` on the first line, then one line per ticket with its split type and dependencies. End it with the attribution line the session gives for commits, if any.
- Run `git status --porcelain -- specs/<spec>/tickets/` and confirm it prints nothing. If the commit is denied or fails (a hook, a permission rule), don't retry it another way: say so and leave the files written but uncommitted.
- Don't push.
- Report the files, the commit hash and branch, and suggest the next step: `/implement specs/<spec>/tickets/` (which needs the tickets committed).
