#!/usr/bin/env node
/**
 * PreToolUse hook on Bash: `git push` may only update `feature/*` branches, and
 * `gh pr create` may only open a pull request whose head is a `feature/*` branch.
 *
 * The branch a command acts on is often implicit (a bare `git push`, `HEAD`, or no
 * `--head`), so the hook asks git for the current branch of the directory the
 * command runs in: `git -C <dir>`, a leading `cd <dir> &&`, or the session's cwd.
 * When the target can't be worked out, the call is denied: this guard fails closed.
 *
 * Not covered: pull requests created through `gh api` or the GitHub web UI.
 */
import { execFileSync } from "node:child_process";
import { isAbsolute, resolve } from "node:path";

const FEATURE = /^feature\/[\w.\/-]+$/;

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

let event;
try {
  event = JSON.parse(raw);
} catch {
  process.exit(0);
}

const command = event.tool_input?.command;
if (typeof command !== "string") process.exit(0);
if (!/\bgit\b[\s\S]*\bpush\b|\bgh\b[\s\S]*\bpr\b[\s\S]*\bcreate\b/.test(command)) process.exit(0);

function deny(reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `Blocked by .claude/hooks/feature-branch-only.mjs: ${reason}`,
      },
    }),
  );
  process.exit(0);
}

/** Splits a command line into segments (on ; && || | and newlines) of shell-like words. */
function segments(line) {
  const out = [];
  let words = [];
  let word = "";
  let inWord = false;
  let quote = null;
  const endWord = () => {
    if (inWord) words.push(word);
    word = "";
    inWord = false;
  };
  const endSegment = () => {
    endWord();
    if (words.length) out.push(words);
    words = [];
  };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === "\\" && quote === '"' && i + 1 < line.length) word += line[++i];
      else word += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      inWord = true;
    } else if (c === "\\" && i + 1 < line.length) {
      word += line[++i];
      inWord = true;
    } else if (c === ";" || c === "\n" || c === "|" || c === "&" || c === "(" || c === ")" || c === "{" || c === "}") {
      if ((c === "|" || c === "&") && line[i + 1] === c) i++;
      endSegment();
    } else if (/\s/.test(c)) {
      endWord();
    } else {
      word += c;
      inWord = true;
    }
  }
  if (quote) return null;
  endSegment();
  return out;
}

function currentBranch(dir) {
  try {
    return execFileSync("git", ["-C", dir, "symbolic-ref", "--short", "-q", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function requireFeature(branch, what) {
  const name = branch.replace(/^refs\/heads\//, "");
  if (!name) deny(`could not tell which branch ${what}; name a feature/* branch explicitly.`);
  if (!FEATURE.test(name)) deny(`${what} '${name}', which is not a feature/* branch.`);
}

// Options of `git push` that take a separate value, so the value isn't read as a refspec.
const PUSH_VALUE_OPTS = new Set(["--repo", "--receive-pack", "--exec", "--push-option", "-o", "--recurse-submodules"]);
// Options of `git` itself (before the subcommand) that take a separate value.
const GIT_VALUE_OPTS = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);

function checkGitPush(args, dir) {
  const refspecs = [];
  let positional = 0;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--all" || a === "--mirror" || a === "--tags" || a === "--branches") {
      deny(`git push ${a} pushes more than one feature branch.`);
    }
    if (PUSH_VALUE_OPTS.has(a)) {
      i++;
      continue;
    }
    if (a.startsWith("-")) continue;
    positional++;
    if (positional === 1) continue; // the remote
    refspecs.push(a);
  }
  if (refspecs.length === 0) {
    requireFeature(currentBranch(dir), "a bare git push would update");
    return;
  }
  for (const spec of refspecs) {
    const cleaned = spec.replace(/^\+/, "");
    const dst = cleaned.includes(":") ? cleaned.slice(cleaned.indexOf(":") + 1) : cleaned;
    if (dst.startsWith("refs/tags/")) deny(`git push would update tag '${dst}'.`);
    const target = dst === "HEAD" || dst === "@" ? currentBranch(dir) : dst;
    requireFeature(target, "git push would update");
  }
}

function checkPrCreate(args, dir) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    let head = null;
    if (a === "--head" || a === "-H") head = args[i + 1] ?? "";
    else if (a.startsWith("--head=")) head = a.slice("--head=".length);
    if (head !== null) {
      requireFeature(head.includes(":") ? head.slice(head.indexOf(":") + 1) : head, "the pull request's head is");
      return;
    }
  }
  requireFeature(currentBranch(dir), "the pull request's head (the current branch) is");
}

// The parser can't evaluate `$(...)` or backticks, so a command that really pushes or
// creates a PR must not contain any. Text that only mentions a push (an echo, a heredoc
// line, a commit message) is not a push command and isn't affected.
const SUBSTITUTION = /\$\(|`/.test(command);
function rejectSubstitution() {
  if (SUBSTITUTION) {
    deny("command substitution in a push or PR create can't be checked; run it with the branch named directly.");
  }
}

const parsed = segments(command);
if (!parsed) deny("could not parse the command (unbalanced quotes).");

let dir = event.cwd || process.cwd();
for (const words of parsed) {
  const [cmd, ...rest] = words;
  if (cmd === "cd") {
    const to = rest[0] ?? process.env.HOME ?? dir;
    dir = isAbsolute(to) ? to : resolve(dir, to);
    continue;
  }
  if (cmd === "git") {
    let gitDir = dir;
    let i = 0;
    for (; i < rest.length && rest[i].startsWith("-"); i++) {
      if (rest[i] === "-C") gitDir = resolve(gitDir, rest[i + 1] ?? "");
      if (GIT_VALUE_OPTS.has(rest[i])) i++;
    }
    if (rest[i] === "push") {
      rejectSubstitution();
      checkGitPush(rest.slice(i + 1), gitDir);
    }
    continue;
  }
  if (cmd === "gh") {
    const sub = rest.filter((w) => !w.startsWith("-"));
    if (sub[0] === "pr" && sub[1] === "create") {
      rejectSubstitution();
      checkPrCreate(rest, dir);
    }
  }
}

// A push or PR hidden where this parser can't see it (in a subshell, a script or eval) is denied.
for (const words of parsed) {
  if (["bash", "sh", "zsh", "eval", "xargs", "env", "command", "exec"].includes(words[0])) {
    if (/\bpush\b|\bpr\s+create\b/.test(words.join(" "))) {
      deny(`'${words[0]}' wraps a push or PR create that this hook can't check; run it directly.`);
    }
  }
}

process.exit(0);
