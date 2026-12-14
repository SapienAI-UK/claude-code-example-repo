---
name: explore-options
description: Build several design or implementation options for one Gapwatch feature side by side. Starts one subagent per option in parallel, each in its own git worktree, then runs each option on its own dev server port for the user to compare. Use when the user asks to explore, prototype, compare or "try both" options for a feature, page or component.
argument-hint: <feature or page> [number of options, default 2]
---

# Explore options

Turn one feature into N working options (default 2) that the user can preview next to each other. The orchestrating session (you) plans the options and sets up the previews. The subagents only build.

## 1. Pin down the options

- If the user already described the options, use them as given.
- Otherwise read what the feature touches and propose N clearly different options (different layout or approach, not small tweaks), each with a one-line rationale, a small ASCII sketch and a cost. Recommend one. For anything user-facing, load the `brand-guidelines` skill first and keep every option on brand.
- Also list fixes that **every** option needs (for example brand drift in the current code). Each brief includes them, so the options differ only where they're meant to.
- Ask the user to confirm the options before building, unless they've already asked you to build them.

## 2. Collect uncommitted work before spawning

A worktree starts from `HEAD`, so uncommitted work is **missing** from it. Subagents often can't run git against the main checkout. So run this yourself, in the main checkout, before spawning:

```bash
git status --porcelain -- src drizzle
```

Paste the resulting list of paths into each brief as files to copy from the main checkout into the worktree. Leave out `.claude/`, `plans/` and stray scratch files the feature doesn't need (for example an unrelated `src/new.ts`). Flag anything unclear to the user. If nothing is uncommitted, say so in the brief.

## 3. Spawn the builders in parallel

Start every subagent in **one message**:

- `isolation: "worktree"`, `subagent_type: "general-purpose"`
- `model`: what the user asked for, otherwise `sonnet`
- Permission mode: subagents inherit this session's mode. There is no per-agent setting, so tell the user which mode they'll run in.

Each brief must stand alone and contain:

1. **Setup:** copy the listed files from `<main checkout absolute path>` into the same paths in the worktree (`cp -R`, creating folders) and change nothing in the main checkout. Then copy `.env.local`, run `npm install` and run `npm run db:migrate`.
2. **Read first:** `AGENTS.md`, the relevant skill references (`.claude/skills/brand-guidelines/…` for UI), the feature's files, and any existing component to reuse.
3. **This option:** the sketch, the behaviour, and which existing components to reuse or extract (without changing other pages' look).
4. **Shared fixes:** the list from step 1, word for word in every brief.
5. **Constraints:** presentation or approach only. Don't change auth (`requireRole`/`requirePageRole`), API contracts or queries unless the option needs it. Don't start a dev server, commit or push.
6. **Verify:** run `npm run lint`, `npm test` and `npm run build`, and fix anything the option broke.
7. **Report:** the worktree's absolute path and branch, the files changed, what the result looks like, check results (failures stated plainly), and any deviations from the brief.

Then end your turn. You're notified as each one finishes. Don't poll and don't predict results.

## 4. Check and preview

When all builders have reported:

1. **Spot-check each worktree yourself.** Don't take the report on trust: look for stray hex values outside `:root`, unintended changes to other pages, and `package-lock.json` churn.
2. **Add one entry per option to `.claude/launch.json`**, each on its own port starting at 3001, then call `preview_start` for each:
   ```json
   { "name": "<feature>-option-a", "runtimeExecutable": "npm",
     "runtimeArgs": ["--prefix", ".claude/worktrees/<agent-worktree>", "run", "dev", "--", "-p", "3001"],
     "port": 3001 }
   ```
3. **Seed data.** Each worktree has a fresh, empty database. If the feature needs data, use the app's own admin UI in each tab (for example `/admin` → "Generate demo data"). If a state only shows after an action (such as a confirmed incident), do that action in each tab so every option shows the same state.
4. **Navigate each tab to the feature's own page**, not `/`. A preview that opens on the home page looks as though "nothing changed". Take a screenshot of each.
5. If the user starts clicking in the pane, stop driving it.

## 5. Hand over

Give the user a table with each option's URL and what to look for, the check results, anything not verified, and anything outside the worktrees that you changed (such as `launch.json`). Point out other pages that have the same problems the options fixed, but don't fix them.

Then ask which option to bring into the main checkout. Copy only that option's changed files, and only when the user says so. Don't merge or commit unless they ask. Leave the other worktrees for the user to remove.
