// The commands behind npm run check and npm run format, so both name each tool once.
// Node built-ins only, like setup.mjs.

import { readdirSync } from "node:fs";
import path from "node:path";

import { ROOT, runSync } from "./setup.mjs";

const node = process.execPath;
const bin = (...parts) => path.join(ROOT, "node_modules", ...parts);

const prettier = bin("prettier", "bin", "prettier.cjs");
const eslint = bin("eslint", "bin", "eslint.js");
// TypeScript 7 lives in @typescript/native. The "typescript" package is 6.x, which typescript-eslint needs.
const tsc = bin("@typescript", "native", "bin", "tsc");

const GITLEAKS_HELP = "Install it from https://github.com/gitleaks/gitleaks#installing and try again.";

/**
 * Where gitleaks is. winget adds it to the PATH, but a terminal inside an editor keeps the
 * PATH the editor started with, so it can't see a program installed since. Look in winget's
 * own folder too, so that doesn't make the check fail.
 */
export function gitleaksCommand(platform = process.platform, env = process.env) {
  if (runSync("gitleaks", ["version"], { stdio: "ignore" }).status === 0) return "gitleaks";
  if (platform !== "win32" || !env.LOCALAPPDATA) return "gitleaks";
  const packages = path.join(env.LOCALAPPDATA, "Microsoft", "WinGet", "Packages");
  try {
    const folder = readdirSync(packages).find((name) => name.startsWith("Gitleaks.Gitleaks_"));
    return folder ? path.join(packages, folder, "gitleaks.exe") : "gitleaks";
  } catch {
    // No winget folder, so gitleaks isn't installed that way. The check reports it as missing.
    return "gitleaks";
  }
}

/** Each check is { name, command, args, cwd?, help? }. All of them must pass. */
export function checks({ quick }) {
  const gitleaks = gitleaksCommand();
  return [
    { name: "Prettier, frontend", command: node, args: [prettier, "--check", "frontend"] },
    {
      name: "ESLint, frontend",
      command: node,
      args: [eslint, ".", "--max-warnings", "0"],
      cwd: path.join(ROOT, "frontend"),
    },
    { name: "ruff format, backend", command: "uv", args: ["run", "--no-sync", "ruff", "format", "--check", "backend"] },
    { name: "ruff check, backend", command: "uv", args: ["run", "--no-sync", "ruff", "check", "backend"] },
    { name: "tsc, frontend", command: node, args: [tsc, "--noEmit", "-p", "frontend"] },
    { name: "ty, backend", command: "uv", args: ["run", "--no-sync", "ty", "check", "backend"] },
    {
      name: "gitleaks, files",
      command: gitleaks,
      args: ["dir", ".", "--no-banner", "--redact"],
      help: GITLEAKS_HELP,
    },
    {
      name: "gitleaks, history",
      command: gitleaks,
      args: ["git", ".", "--no-banner", "--redact"],
      help: GITLEAKS_HELP,
    },
    {
      name: quick ? "Unit tests, 80% coverage" : "All tests, 80% unit test coverage",
      command: node,
      args: ["scripts/test.mjs", "--coverage", ...(quick ? ["--quick"] : [])],
    },
  ];
}

/** What npm run format runs. */
export function formatters() {
  return [
    { name: "Prettier, frontend", command: node, args: [prettier, "--write", "frontend"] },
    { name: "ruff format, backend", command: "uv", args: ["run", "--no-sync", "ruff", "format", "backend"] },
  ];
}
