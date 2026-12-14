---
name: review-pr
description: Review a Gapwatch pull request (or branch) against the project's rules and report findings. Usage: /review-pr [PR number | branch] [--post]
disable-model-invocation: true
argument-hint: "[PR number | branch] [--post]"
allowed-tools: Bash(gh api *) Bash(git fetch *) Bash(git show *) Bash(git diff *) Bash(git log *) Bash(git ls-tree *) Bash(git rev-parse *)
---

# Review a Gapwatch PR

You are a reviewer who didn't write this change. Your output is a report the author acts on. You read, run checks and report; you leave the code as it is.

Arguments: `$ARGUMENTS`

## 1. Resolve the target

Use `git` and `gh api` only. `gh pr …` commands go through GraphQL, which cloud sessions and scheduled routines refuse.

Run `git fetch origin master` first and compare against `origin/master`: a stale local `master` pulls already-merged commits into the diff.

Then set `REV`, the commit under review:

- **A number** is a GitHub PR. Read its intent with `gh api repos/SapienAI-UK/claude-code-example-repo/pulls/<n> --jq '{title,body,base:.base.ref,head:.head.ref,sha:.head.sha}'`, then `git fetch origin pull/<n>/head`. `REV` is the PR's `sha`.
- **A branch name**: `git fetch origin <branch>`. `REV` is `origin/<branch>`, or `<branch>` if it exists only locally.
- **Nothing**: `REV` is `HEAD`, and uncommitted changes (`git diff HEAD`) are part of the review. If the current branch has an open PR (`gh api "repos/SapienAI-UK/claude-code-example-repo/pulls?state=open&head=SapienAI-UK:<branch>"`), its title and body are the intent.

For every target: `git diff origin/master...<REV>` is the diff, `git diff --name-status origin/master...<REV>` the changed files, and `git log origin/master..<REV>` the commits.

Record the **intent**: the PR title and body, or the commit messages. If the arguments or the intent name a spec in `specs/`, read that spec (a spec named in the PR counts as named by its author, which is what `AGENTS.md` asks for); its acceptance criteria become part of the review.

Done when you hold the full diff, the list of changed files, and a one-sentence statement of what the change is meant to do.

## 2. Load the rules

Read `AGENTS.md`, then every nested `AGENTS.md` in a folder that contains a changed file (find them with `git ls-tree -r --name-only <REV> | grep AGENTS.md`).

Read each `.claude/rules/*.md` whose `paths` frontmatter matches a changed file; for example, `web-ui.md` covers `src/app/**/*.tsx` and `src/app/**/*.css`. Its rules join the lenses in step 3.

Open `docs/database.md` if the diff touches `src/db/`, and `docs/tfl-api.md` if it touches `src/lib/tfl/`.

## 3. Review every hunk

Open the changed files where the diff lacks context, reading the reviewed version with `git show <REV>:<path>`. The working tree holds the reviewed code only when `REV` is `HEAD`. Check each hunk against every item below; each item is a lens, so apply all of them, not only the first that fits.

- **Correctness**: does the code do what the intent says? Trace edge cases: empty TfL responses, missing lines, null severities, the poller running while a request reads.
- **Access control**: every new or changed `src/app/api/**/route.ts` handler calls `requireRole()` with the minimum role before any work; every `page.tsx` calls `requirePageRole()`. Relying on `src/proxy.ts` is a finding.
- **Secrets**: no secret in a `NEXT_PUBLIC_` variable, a `"use client"` file, or an API response. New env variables appear in `.env.example`.
- **Database**: a change to `src/db/schema.ts` comes with a generated migration in `drizzle/`. SQL is built with parameters, and `sql.raw` takes only constants.
- **Tests**: new behaviour has a test. No test is deleted, skipped (`.skip`, `.todo`), commented out or weakened unless the intent says why.
- **Focus**: every change serves the intent. Unrelated refactors and drive-by edits are findings.
- **Comments**: comments describe the present and explain *why*; a comment that narrates the previous version belongs in the commit message.
- **Spec** (if one was named): each acceptance criterion is met and its box is ticked.

Done when every hunk has passed through every lens.

## 4. Bring in specialists

Start these in parallel with step 3, in one message, and fold their findings into your report:

- If the diff touches `src/lib/auth/`, `src/app/api/`, `src/proxy.ts`, session handling or `src/db/queries/`: the `security-reviewer` agent, scoped to the changed files.
- If the intent names a spec: the `spec-judge` agent with that spec's path.

## 5. Run the checks

Only when the reviewed code is what's checked out (`REV` is `HEAD`, or `git rev-parse HEAD` equals `REV`): run `npm test`, `npm run lint` and `npm run build`, one at a time. A failure is a blocking finding; quote the relevant output. For any other target, write "Checks not run: target not checked out".

## 6. Report

```
## PR review: <#n title | branch>

Intent: <one sentence>
Verdict: ready | changes needed. <N> blocking, <N> should-fix, <N> nits.

| # | Severity | Location | Finding | Evidence |
|---|----------|----------|---------|----------|
| 1 | blocking | src/app/api/x/route.ts:12 | No requireRole() before the query | `const rows = db.select()...` |

### Details
<one short paragraph per blocking or should-fix finding: what goes wrong, and a one-sentence fix>

### Checked and OK
- <lenses and files you examined that are fine>

Checks: npm test ✓/✗ · lint ✓/✗ · build ✓/✗
```

Severity:
- **blocking**: a bug, a broken rule from `AGENTS.md` or `.claude/rules/`, a failing check, a weakened test, or an unmet acceptance criterion.
- **should-fix**: a real problem that needs another condition to bite, or a missing test.
- **nit**: style or naming; keep these few.

Every finding carries a `file:line` from the diff's new side and a snippet of a few lines at most. A finding you can't point at is a suspicion: say so in its row.

## 7. Post (only with `--post`)

Without `--post`, finish with the report. With `--post` and a PR number, show the user the exact comment body, ask whether to post it to that PR, and on a yes run `gh api -X POST repos/SapienAI-UK/claude-code-example-repo/pulls/<n>/reviews -f event=COMMENT -F body=@<file>` using a file in the scratchpad. Post as a comment; approving or requesting changes stays the user's call. With no one to ask, as in a scheduled run, don't post: the report is the output.
