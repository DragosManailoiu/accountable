// Stop hook: when the agent finishes a turn, run npm run check:quick. If it fails, block the stop
// once and send the failure back, so the agent fixes it. The second time, it lets the agent stop.
// Once the agent is allowed to stop, show a desktop notification that the prompt completed.
// Claude Code passes the event as JSON on stdin, and reads {"decision": "block", ...} from stdout.

import { readFileSync } from "node:fs";

import { notifyPromptComplete, stopDecision } from "../../scripts/agent-hooks.mjs";
import { ROOT, runSync } from "../../scripts/setup.mjs";

const event = JSON.parse(readFileSync(0, "utf8") || "{}");

// A turn that was already sent back once is let go without running the checks again.
if (event.stop_hook_active) {
  await notifyPromptComplete(event);
  process.exit(0);
}

const run = runSync("npm", ["run", "check:quick"], {
  cwd: ROOT,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, NO_COLOR: "1" },
});

const decision = stopDecision({
  stopHookActive: false,
  passed: run.status === 0 && !run.error,
  output: `${run.stdout ?? ""}\n${run.stderr ?? ""}${run.error ? `\n${run.error.message}` : ""}`,
});
if (decision) process.stdout.write(JSON.stringify(decision));
else await notifyPromptComplete(event);
process.exit(0);
