#!/usr/bin/env node
/**
 * PreToolUse hook for the verifier subagent only (wired up in
 * .claude/agents/verifier.md). The verifier writes its report, but must not
 * change the code it is judging. So Write may only create files under a
 * verification/ folder, and Bash may only run read-only checks: a shell
 * command (`sed -i`, `echo >`) could otherwise change code without naming a
 * file the Write check sees.
 */

const REPORT_FILE = /(^|[\\/])verification[\\/]/;

const ALLOWED_COMMAND =
  /^\s*(npm (test|run (lint|build))|npx vitest run|git (diff|log|status|show)|grep|ls)(\s|$)/;

// Chaining, piping, redirection and substitution could smuggle a write in
// after an allowed command, and `--output` options write files too.
const UNSAFE = /[;&|<>`]|\$\(|--output/;

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

let event;
try {
  event = JSON.parse(raw);
} catch {
  process.exit(0);
}

function deny(reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

const command = event.tool_input?.command;
if (typeof command === "string") {
  if (ALLOWED_COMMAND.test(command) && !UNSAFE.test(command)) process.exit(0);
  deny(
    "verifier may only run read-only checks (`npm test`, `npm run lint`, `npm run build`, " +
      "`npx vitest run`, `grep`, `ls`, read-only git), one at a time, with no pipes or redirects. " +
      "Record what you observed instead of changing anything.",
  );
}

const filePath = event.tool_input?.file_path;
if (typeof filePath !== "string" || REPORT_FILE.test(filePath)) process.exit(0);

deny(
  `verifier may only write its report and evidence under verification/. ` +
    `${filePath} is outside it: report the failure instead of fixing it.`,
);
