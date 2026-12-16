// PreToolUse hook that a subagent's own frontmatter turns on, so it guards that agent alone. The
// agent's name arrives as the first argument. Exit code 2 denies the call, and Claude Code shows
// the agent what's on stderr.

import { readFileSync } from "node:fs";

import { subagentToolProblem } from "../../scripts/agent-hooks.mjs";

let event;
try {
  event = JSON.parse(readFileSync(0, "utf8"));
} catch {
  // A hook that can't read its input can't tell what the agent is doing, so it refuses.
  console.error("Blocked: the subagent guard couldn't read the tool call.");
  process.exit(2);
}

const root = process.env.CLAUDE_PROJECT_DIR ?? event.cwd ?? process.cwd();
const problem = subagentToolProblem(process.argv[2], event, root);
if (problem) {
  console.error(problem);
  process.exit(2);
}
process.exit(0);
