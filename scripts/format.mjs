// npm run format: fixes the formatting of the frontend (Prettier) and the backend (ruff format).
// Lint findings need a person, so this leaves them to npm run check.

import { formatters } from "./checks.mjs";
import { runSync, setup } from "./setup.mjs";

setup();

let failed = false;
for (const formatter of formatters()) {
  console.log(`\n=== ${formatter.name} ===`);
  if (runSync(formatter.command, formatter.args).status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
