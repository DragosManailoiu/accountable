import { describe, expect, it } from "vitest";

import {
  completionNotice,
  envEditProblem,
  failureReason,
  isEnvFile,
  notificationCommand,
  stopDecision,
} from "./agent-hooks.mjs";

describe("isEnvFile", () => {
  it.each([
    "/repo/.env",
    "C:\\repo\\.env",
    ".env",
    "C:\\repo\\.ENV",
    "/repo/.env.local",
    "/repo/.env.production",
    "C:\\repo\\.env.",
    "C:\\repo\\.env::$DATA",
  ])("treats %s as the secrets file", (filePath) => {
    expect(isEnvFile(filePath)).toBe(true);
  });

  it.each(["/repo/.env.example", "/repo/.environment", "/repo/env.ts", "/repo/docs/.envrc", "/repo/dotenv/readme.md"])(
    "leaves %s alone",
    (filePath) => {
      expect(isEnvFile(filePath)).toBe(false);
    },
  );
});

describe("envEditProblem", () => {
  it("refuses an edit to .env and says why", () => {
    expect(envEditProblem({ file_path: "C:\\repo\\.env", old_string: "a", new_string: "b" })).toContain("real secrets");
  });

  it("refuses a notebook path too", () => {
    expect(envEditProblem({ notebook_path: "/repo/.env" })).not.toBeNull();
  });

  it.each([
    'echo "KEY=1" >> .env',
    "sed -i s/a/b/ backend/.env",
    "Set-Content -Path C:\\repo\\.env -Value x",
    "Add-Content .env.local 'x'",
    "cp .env.example .env",
    "printf x>.env",
    "cat ./.env",
    // .gitignore hides every .env.* except .env.example, so a copy of the example can hold secrets.
    "cp .env.example .env.example.bak",
  ])("refuses the shell command %s", (command) => {
    expect(envEditProblem({ command })).toContain("real secrets");
  });

  it.each([
    "npm run check:quick",
    "git add .gitignore",
    "grep -rn dotenv backend",
    "uv add python-dotenv",
    "node scripts/env.mjs",
    "ls .environment",
  ])("lets the shell command %s through", (command) => {
    expect(envEditProblem({ command })).toBeNull();
  });

  it("lets any other edit through", () => {
    expect(envEditProblem({ file_path: "/repo/backend/accountable/db.py" })).toBeNull();
    expect(envEditProblem({})).toBeNull();
    expect(envEditProblem(undefined)).toBeNull();
  });
});

const failedRun = `
=== Prettier, frontend ===
All matched files use Prettier code style!

=== ESLint, frontend ===
/repo/frontend/src/App.tsx
  3:7  error  'unused' is assigned a value but never used  @typescript-eslint/no-unused-vars

=== ty, backend ===
All checks passed!

Summary
  Prettier, frontend        passed     0.4s
  ESLint, frontend          FAILED     2.1s
  ty, backend               passed     0.2s

Failed: ESLint, frontend. 2 of 3 passed in 2.7s.
`;

describe("failureReason", () => {
  it("shows the failed check's output and the summary, and leaves out the passing checks", () => {
    const reason = failureReason(failedRun);
    expect(reason).toContain("--- ESLint, frontend ---");
    expect(reason).toContain("no-unused-vars");
    expect(reason).toContain("ESLint, frontend          FAILED");
    expect(reason).not.toContain("All matched files use Prettier code style");
    expect(reason).not.toContain("--- ty, backend ---");
  });

  it("tells the agent not to weaken a rule", () => {
    expect(failureReason(failedRun)).toContain("without weakening any rule");
  });

  it("ends at the summary, leaving out the stderr noise the hook appends after it", () => {
    const reason = failureReason(`${failedRun}\n3:42PM INF no leaks found\n`);
    expect(reason.endsWith("2 of 3 passed in 2.7s.")).toBe(true);
    expect(reason).not.toContain("no leaks found");
  });

  it("strips terminal colors", () => {
    expect(failureReason(failedRun.replace("error", "\u001b[31merror\u001b[0m"))).not.toContain("\u001b");
  });

  it("falls back to the end of the output when no check is named, such as when npm itself fails", () => {
    const reason = failureReason("npm error missing script: check:quick");
    expect(reason).toContain("the end of the output");
    expect(reason).toContain("missing script");
  });

  it("keeps a very long failure to its end, where the findings are", () => {
    const output = `=== ty, backend ===\n${"noise\n".repeat(5000)}the real finding\n\nSummary\n  ty, backend  FAILED  1.0s\n`;
    const reason = failureReason(output);
    expect(reason).toContain("the real finding");
    expect(reason.length).toBeLessThan(6000);
  });
});

describe("stopDecision", () => {
  it("lets the agent stop when the checks pass", () => {
    expect(stopDecision({ stopHookActive: false, passed: true, output: "" })).toBeNull();
  });

  it("blocks once, with the failure as the reason, when they fail", () => {
    const decision = stopDecision({ stopHookActive: false, passed: false, output: failedRun });
    expect(decision.decision).toBe("block");
    expect(decision.reason).toContain("ESLint, frontend");
  });

  it("lets the agent stop when it was already sent back once, so it can't loop forever", () => {
    expect(stopDecision({ stopHookActive: true, passed: false, output: failedRun })).toBeNull();
  });
});

describe("completionNotice", () => {
  it("names the project and shows a short one-line preview of a long, multi-line reply", () => {
    const notice = completionNotice({
      cwd: "C:\\Users\\me\\accountable",
      last_assistant_message: `First line.\n\n${"detail ".repeat(40)}the end.`,
    });
    expect(notice.title).toBe("Claude Code - accountable");
    expect(notice.body).not.toContain("\n");
    expect(notice.body).toContain("First line. detail");
    expect(notice.body.length).toBe(160);
    expect(notice.body.endsWith("…")).toBe(true);
  });

  it("falls back to a short message when the reply is empty", () => {
    expect(completionNotice({ cwd: "/repo/accountable" }).body).toBe("Finished responding.");
  });
});

describe("notificationCommand", () => {
  it("uses a Windows toast and passes the text through environment variables", () => {
    const command = notificationCommand({
      platform: "win32",
      title: 'Claude Code - "accountable"',
      body: "Done; $(not a command)",
    });
    expect(command.command).toBe("powershell.exe");
    expect(command.args).toContain("-Command");
    expect(command.env.NOTIFY_TITLE).toBe('Claude Code - "accountable"');
    expect(command.env.NOTIFY_BODY).toBe("Done; $(not a command)");
    expect(command.args.join(" ")).not.toContain("Done;");
  });

  it("escapes quotes for macOS notifications", () => {
    const command = notificationCommand({
      platform: "darwin",
      title: 'Claude Code - "accountable"',
      body: 'Finished "the job"',
    });
    expect(command.command).toBe("osascript");
    expect(command.args).toEqual([
      "-e",
      'display notification "Finished \\"the job\\"" with title "Claude Code - \\"accountable\\""',
    ]);
  });

  it("uses notify-send on Linux", () => {
    expect(
      notificationCommand({ platform: "linux", title: "Claude Code - accountable", body: "Done." }),
    ).toEqual({
      command: "notify-send",
      args: ["Claude Code - accountable", "Done."],
    });
  });

  it("does nothing on a platform without a notification command", () => {
    expect(notificationCommand({ platform: "freebsd", title: "x", body: "y" })).toBeNull();
  });
});
