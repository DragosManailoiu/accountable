// Scans the staged changes for secrets. It's what the pre-commit hook runs, and it finds
// gitleaks the same way npm run check does, so an editor's stale PATH doesn't break it.

import { gitleaksCommand } from "./checks.mjs";
import { runSync } from "./setup.mjs";

const run = runSync(gitleaksCommand(), ["git", "--staged", "--no-banner", "--redact"]);
if (run.error) {
  console.error(
    "gitleaks isn't installed. Install it from https://github.com/gitleaks/gitleaks#installing and try again.",
  );
}
process.exit(run.status === 0 && !run.error ? 0 : 1);
