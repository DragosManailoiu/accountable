// npm run check: every check in turn, then a summary. One failure doesn't stop the rest,
// so a single run shows everything that needs fixing. npm run check:quick leaves out the
// end-to-end tests.

import { performance } from "node:perf_hooks";

import { checks } from "./checks.mjs";
import { runSync, setup } from "./setup.mjs";

setup();

const quick = process.argv.includes("--quick");
const startedAt = performance.now();
const results = [];

for (const check of checks({ quick })) {
  console.log(`\n=== ${check.name} ===`);
  const began = performance.now();
  const run = runSync(check.command, check.args, { cwd: check.cwd });
  const missing = run.error?.code === "ENOENT";
  if (missing) console.error(`${check.command} isn't installed. ${check.help ?? ""}`.trim());
  results.push({ name: check.name, passed: run.status === 0 && !run.error, ms: performance.now() - began });
}

const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;
const width = Math.max(...results.map((result) => result.name.length));
console.log("\nSummary");
for (const result of results) {
  console.log(`  ${result.name.padEnd(width)}  ${result.passed ? "passed" : "FAILED"}  ${seconds(result.ms).padStart(7)}`);
}

const failed = results.filter((result) => !result.passed);
const elapsed = seconds(performance.now() - startedAt);
if (failed.length === 0) {
  console.log(`\nAll ${results.length} checks passed in ${elapsed}.`);
  process.exit(0);
}
console.log(`\nFailed: ${failed.map((result) => result.name).join("; ")}. ${results.length - failed.length} of ${results.length} passed in ${elapsed}.`);
process.exit(1);
