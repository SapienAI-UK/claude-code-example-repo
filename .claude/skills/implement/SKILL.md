---
name: implement
description: Implement and verify a set of tickets end to end without stopping to ask, one git worktree per ticket, then report. Use when the user gives ticket files or a tickets folder and asks to implement, build or ship them and verify the result.
argument-hint: <ticket files or folder> [--max N] [--no-verify]
allowed-tools: Bash(git worktree *) Bash(git branch *) Bash(npm install) Bash(npm ci) Bash(npm test *) Bash(npm run *) Bash(cp *) Bash(ls *) mcp__playwright__*
---

# Implement and verify tickets

Take a set of tickets from "not started" to "implemented, checked and verified" in one run. The user has already said yes by invoking this skill: do not ask for confirmation between steps. Stop and ask only at the points listed under **Stop conditions**.

`allowed-tools` above pre-approves the routine commands while this skill is active. It cannot lift a deny rule or a hook. Anything denied (see **Stop conditions**) is a boundary, not an obstacle to route around.

## 1. Plan

- Read each ticket (a folder means every `*.md` in `tickets/`). For each, note its acceptance criteria, its "Depends on" and "Blocks" lines, and any task files beside it (`../tasks/<ticket id>-*.md`).
- Skip tickets whose criteria are already all ticked; say so.
- Order them: a ticket that depends on another waits for it. Independent tickets run in parallel. Split a ticket at a dependency if the ticket itself says to (for example "build the other filters first, add this one when D lands").
- Write the plan as one line per ticket in chat and go straight on.

## 2. One worktree per ticket

- Base every worktree on the **current branch**, not the default branch:
  `git worktree add -b claude/<ticket-id>-<slug> ../<repo>-<ticket-id> HEAD`
  A worktree cut from the default branch misses earlier work (an earlier ticket, the ticket files) and causes merge conflicts later.
- Tracked files only come across. Gitignored or untracked files the work needs (`.env.local`, `data/gapwatch.db`, an untracked skill) are not in the worktree: copy what you are allowed to with `cp`, and read untracked skills from the main checkout by absolute path. Never read or print `.env*` contents; the `protect-env` hook blocks it.
- Run `npm install` (or `npm ci`) in the worktree.
- Give each worktree its own dev-server port (3101, 3102, ...) so parallel runs don't collide. Start servers with the `PORT` environment variable and stop only the ones you started.
- Run independent tickets in parallel (one subagent or session per worktree, all in one message). A dependent ticket starts only after the ticket it needs is finished, and is built in that ticket's worktree (nothing is committed, so there is no branch to base on).

## 3. Implement (inside each worktree)

- Follow `AGENTS.md` and `.claude/rules/`. Implement only the ticket's scope, task by task, in the order the task files give. Honour "Out of scope".
- Use the project agents where the ticket calls for them (for example `test-engineer` for new query tests).
- Tick each acceptance criterion in the ticket file only when it is actually met.
- Run `npm test`, `npm run lint` and `npm run build`. Fix failures caused by your change; a failure that predates it is reported, not fixed.
- **Never run any git command that records or moves history**: no `git add`, `commit`, `merge`, `rebase`, `cherry-pick`, `stash`, `reset`, `push`, and no PRs. Leave all changes uncommitted in the worktree for the user to review. (`git worktree add` and `git branch` for setup are fine.)

## 4. Verify (skip with `--no-verify`)

- Run the `verification` skill against the ticket file, from the worktree and its own port. Pass `--max N` through if given; otherwise verify every criterion. Its step 5 may fix failures in scope; keep its before and after evidence.
- Sign-in comes from the app's local test accounts. If you cannot sign in without reading a protected file, do not look for another way in: mark every criterion that needs a session as **unknown** with "needs a signed-in session" and carry on with the rest.
- A criterion you could not observe is **unknown**, never **pass**.

## 5. Combine and report

- When all tickets are done, commit and merge nothing. Tell the user each worktree path and branch, that the changes are uncommitted, and which worktrees edit the same files and so will conflict when combined.
- Report one table: ticket, branch, tasks done, test/lint/build result, verification result (pass / fail / unknown counts), anything left undone. Link the verification reports.
- Say plainly what was not done, not verified, or failed.

## Stop conditions

Stop and ask the user only when:

- a hook or permission rule denies a step you need (do not retry it another way, do not edit the rule);
- two tickets contradict each other, or a ticket needs a product decision;
- the work would leave the tickets' scope (schema changes, polling interval, security settings);
- committing, combining the work, pushing, or opening a PR is the next step: this skill never does those.
