// PreToolUse hook: refuses any edit to .env, which holds the real secrets. Exit code 2 denies the
// call, and Claude Code shows the agent what's on stderr.

import { readFileSync } from "node:fs";

import { envEditProblem } from "../../scripts/agent-hooks.mjs";

let event;
try {
  event = JSON.parse(readFileSync(0, "utf8"));
} catch {
  // A hook that can't read its input can't tell what's being edited, so it refuses.
  console.error("Blocked: the .env guard couldn't read the tool call.");
  process.exit(2);
}

const problem = envEditProblem(event.tool_input);
if (problem) {
  console.error(problem);
  process.exit(2);
}
process.exit(0);
