// The logic behind the coding agent's hooks in .claude/hooks/. It lives here so Vitest tests it
// with the rest of scripts/. Node built-ins only.

import { spawn } from "node:child_process";
import { isAbsolute, relative, resolve, sep } from "node:path";

/** The file name at the end of a path, which on Windows can arrive with backslashes. */
function fileName(filePath) {
  return String(filePath).split(/[\\/]/).pop().toLowerCase();
}

/**
 * Is this a file of secrets? .env, and .env.local and the like, which .gitignore also hides.
 * .env.example holds no secrets and is committed, so it stays editable. Windows ignores case,
 * a trailing dot or space, and an ":stream" suffix, so ".ENV." and ".env::$DATA" are .env too.
 */
export function isEnvFile(filePath) {
  const name = fileName(filePath)
    .replace(/:.*$/, "")
    .replace(/[. ]+$/, "");
  return name === ".env" || (name.startsWith(".env.") && name !== ".env.example");
}

/**
 * The first .env file a shell command names, or undefined. It can't tell a write from a read, and
 * doesn't need to, because the agent shouldn't read .env either. A script that builds the name
 * without writing it out gets past this, so it's a guard against slips, not a lock.
 */
function envFileInCommand(command) {
  const words = String(command ?? "").match(/[^\s"'<>|;&()=,]*\.env[^\s"'<>|;&()=,]*/gi) ?? [];
  return words.find(isEnvFile);
}

/** The reason to refuse a PreToolUse call to an editing or shell tool, or null to let it through. */
export function envEditProblem(toolInput) {
  const target =
    [toolInput?.file_path, toolInput?.notebook_path].find((path) => path && isEnvFile(path)) ??
    envFileInCommand(toolInput?.command);
  if (!target) return null;
  return `Blocked: ${target} holds the real secrets, and the project owner edits it by hand. Don't edit it. Put a placeholder in .env.example if the setting needs documenting.`;
}

// The reviewer only reads history, so it gets an allowlist instead of a list of what to refuse: a
// list of refusals always leaves another way to the file, such as `cat .e*` or `node -e`. Branch
// is left out because `git branch name` creates one.
const REVIEWER_COMMAND = /^(?:git (?:diff|log|show|status|blame|ls-files|rev-parse)|ls)(?:\s|$)/;
// Chaining, redirects, substitution, wildcards and backslashes. Each lets a command reach a file
// without writing its name out.
const SHELL_SYNTAX = /[;&|<>`$()\\*?[\]{}\r\n]/;
// Git options that read or write a file outside the repository's history.
const GIT_FILE_OPTION = /(?:^|\s)(?:--no-index|--output(?:=|\s|$)|--ext-diff|--open-files-in-pager|-O)/;

function reviewerBashProblem(command) {
  const text = String(command ?? "").trim();
  if (!REVIEWER_COMMAND.test(text)) {
    return "Blocked: the reviewer may only run git diff, log, show, status, blame, ls-files and rev-parse, and ls. Use the Grep tool to search.";
  }
  if (SHELL_SYNTAX.test(text)) {
    return "Blocked: the reviewer's commands are plain. No chaining, redirects, substitution, wildcards or backslashes.";
  }
  if (GIT_FILE_OPTION.test(text)) {
    return "Blocked: that git option reads or writes a file outside the repository's history.";
  }
  // Quotes can split a name (.e""nv) and a colon joins a revision to a path (HEAD:.env), so look
  // for it again without them. Backslashes are already refused, so no Windows drive letter is lost.
  const target = envFileInCommand(text.replace(/["']/g, "").replace(/:/g, " "));
  return target ? `Blocked: ${target} holds the real secrets. The reviewer never reads it.` : null;
}

/** Could this glob match a file of secrets? Ripgrep lets an explicit glob override .gitignore. */
function globCouldMatchEnv(glob) {
  return String(glob)
    .split(/\s+/)
    .filter(Boolean)
    .some((part) => {
      const source = part
        .replace(/[.+^$()|[\]\\]/g, "\\$&")
        .replace(/\*+/g, ".*")
        .replace(/\?/g, ".")
        .replace(/\{/g, "(?:")
        .replace(/\}/g, ")")
        .replace(/,/g, "|");
      const pattern = new RegExp(`^(?:.*/)?(?:${source})$`, "i");
      return pattern.test(".env") || pattern.test(".env.local");
    });
}

// Glob only returns file names, so it can't leak what is inside .env and isn't guarded.
function reviewerSearchProblem(toolInput) {
  const target = [toolInput?.file_path, toolInput?.path].find((path) => path && isEnvFile(path));
  if (target) return `Blocked: ${target} holds the real secrets. The reviewer never reads it.`;
  if (toolInput?.glob && globCouldMatchEnv(toolInput.glob)) {
    return `Blocked: the glob ${toolInput.glob} would search the file of secrets. Name the files you want.`;
  }
  return null;
}

const SCREENSHOT_FOLDER = ".playwright-mcp";

/**
 * Playwright tools write the file named in `filename` relative to the project root. Every such file
 * has to land in .playwright-mcp/, which git ignores. A screenshot with no filename goes to a
 * default folder the hook can't check, so it needs one.
 */
function playwrightFileProblem(toolName, toolInput, root) {
  const filename = toolInput?.filename;
  if (!filename) {
    return toolName.endsWith("browser_take_screenshot")
      ? `Blocked: save the screenshot in ${SCREENSHOT_FOLDER}/ by passing a filename such as "${SCREENSHOT_FOLDER}/home-light.png".`
      : null;
  }
  const inside = relative(resolve(root, SCREENSHOT_FOLDER), resolve(root, String(filename)));
  const escapes = inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside);
  if (inside && !escapes) return null;
  return `Blocked: ${filename} is outside ${SCREENSHOT_FOLDER}/. Save it as "${SCREENSHOT_FOLDER}/<name>".`;
}

/**
 * The reason to refuse a subagent's PreToolUse call, or null to let it through. `agent` names the
 * guard, which the agent's own frontmatter picks, so the guards apply to that agent alone. An
 * agent with no guard is refused rather than let through.
 */
export function subagentToolProblem(agent, event, root) {
  const toolName = String(event?.tool_name ?? "");
  const toolInput = event?.tool_input;
  if (agent === "reviewer") {
    if (toolName === "Bash") return reviewerBashProblem(toolInput?.command);
    return toolName === "Read" || toolName === "Grep" ? reviewerSearchProblem(toolInput) : null;
  }
  if (agent === "ui-check") return playwrightFileProblem(toolName, toolInput, root);
  return `Blocked: no guard is defined for the agent "${agent}".`;
}

const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;
const SECTION_LENGTH = 4000;

/** The part of a section worth showing: its end, where tools put their findings. */
function tail(text) {
  const trimmed = text.trim();
  return trimmed.length > SECTION_LENGTH ? `...${trimmed.slice(-SECTION_LENGTH)}` : trimmed;
}

/**
 * What to send back to the agent when npm run check:quick fails: the summary, then the output
 * of each failed check, so the agent sees what to fix without the passing checks' noise.
 */
export function failureReason(output) {
  const text = output.replace(ANSI, "");
  const parts = text.split(/^=== (.+) ===$/m);
  // split puts each captured name between the text before it and after it.
  const sections = new Map();
  for (let index = 1; index < parts.length; index += 2) sections.set(parts[index], parts[index + 1] ?? "");

  const summary = summaryOf(text);
  const failed = [...sections.keys()].filter((name) => new RegExp(`^\\s+${escape(name)}\\s+FAILED`, "m").test(summary));
  const details = failed.map((name) => `--- ${name} ---\n${tail(sections.get(name))}`);

  return [
    "npm run check:quick failed. Fix what it found, without weakening any rule, and don't stop until it passes.",
    "",
    ...(details.length > 0 ? [...details, ""] : [`--- the end of the output ---\n${tail(text)}`, ""]),
    summary.startsWith("Summary") ? summary : "",
  ]
    .join("\n")
    .trim();
}

/** From "Summary" to its "Failed: ..." line. What follows is stderr, which the hook appends, and which is noise. */
function summaryOf(text) {
  const start = text.lastIndexOf("\nSummary");
  if (start === -1) return "";
  const failedLine = text.indexOf("\nFailed:", start);
  const end = failedLine === -1 ? -1 : text.indexOf("\n", failedLine + 1);
  return text.slice(start + 1, end === -1 ? undefined : end).trim();
}

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * What the Stop hook should answer: null lets the agent stop, and an object blocks it once.
 * stopHookActive is true when the agent is already continuing because this hook blocked it,
 * and then it always lets the agent stop, so a check that can't pass can't loop forever.
 */
export function stopDecision({ stopHookActive, passed, output }) {
  if (stopHookActive || passed) return null;
  return { decision: "block", reason: failureReason(output) };
}

const NOTIFICATION_LENGTH = 160;

// Windows only shows toasts for an app in the Start menu, so use the registered Windows PowerShell
// one; an invented app id is accepted by the API and then silently dropped by the shell.
const WINDOWS_TOAST_SCRIPT = `
$ErrorActionPreference = 'Stop'
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null
$template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
$texts = $template.GetElementsByTagName('text')
$texts.Item(0).AppendChild($template.CreateTextNode($env:NOTIFY_TITLE)) > $null
$texts.Item(1).AppendChild($template.CreateTextNode($env:NOTIFY_BODY)) > $null
$toast = [Windows.UI.Notifications.ToastNotification]::new($template)
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('${String.raw`{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe`}').Show($toast)
`.trim();

function projectName(cwd) {
  return String(cwd ?? "")
    .split(/[\\/]/)
    .filter(Boolean)
    .pop() ?? "Accountable";
}

function previewMessage(message) {
  const text = String(message ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "Finished responding.";
  return text.length > NOTIFICATION_LENGTH ? `${text.slice(0, NOTIFICATION_LENGTH - 1)}…` : text;
}

/** The title and body for the desktop notification shown when the agent stops. */
export function completionNotice(event) {
  return {
    title: `Claude Code - ${projectName(event?.cwd)}`,
    body: previewMessage(event?.last_assistant_message),
  };
}

function appleScriptString(text) {
  return `"${String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/**
 * How to show a desktop notification on this platform, or null when there's no native command.
 * Windows gets the text in environment variables so no quote or newline can break the script.
 */
export function notificationCommand({ platform = process.platform, title, body }) {
  if (platform === "win32") {
    return {
      command: "powershell.exe",
      args: [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-WindowStyle",
        "Hidden",
        "-Command",
        WINDOWS_TOAST_SCRIPT,
      ],
      env: { NOTIFY_TITLE: title, NOTIFY_BODY: body },
    };
  }
  if (platform === "darwin") {
    const script = `display notification ${appleScriptString(body)} with title ${appleScriptString(title)}`;
    return { command: "osascript", args: ["-e", script] };
  }
  if (platform === "linux") {
    return { command: "notify-send", args: [title, body] };
  }
  return null;
}

const NOTIFICATION_WAIT_MS = 10_000;

/**
 * Show the notification and report a failure instead of hiding it. The returned promise settles
 * when the notifier exits, or after a short cap, so the caller can wait before exiting: on Windows
 * the toast was observed to be dropped when it was detached or the hook exited right after the
 * spawn.
 */
export function notifyPromptComplete(event, platform = process.platform) {
  const spec = notificationCommand({ platform, ...completionNotice(event) });
  if (!spec) return Promise.resolve();
  return new Promise((resolve) => {
    const child = spawn(spec.command, spec.args, {
      env: { ...process.env, ...spec.env },
      stdio: "ignore",
      windowsHide: true,
    });
    const timer = setTimeout(() => {
      child.kill();
      resolve();
    }, NOTIFICATION_WAIT_MS);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    child.once("error", (error) => {
      console.error(`Desktop notification failed: ${error.message}`);
      done();
    });
    child.once("close", done);
  });
}
