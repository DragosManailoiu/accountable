// The logic behind the coding agent's hooks in .claude/hooks/. It lives here so Vitest tests it
// with the rest of scripts/. Node built-ins only.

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
