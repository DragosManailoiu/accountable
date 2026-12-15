# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them when you write code
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: how changes are reviewed
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge
- `docs/changes/<branch name>/`: each change has its own folder, named after its branch, with its `intent.md` and `plan.md`. Read only the current change's folder, and leave the other changes' folders alone. The MVP's is `docs/changes/mvp/`

Update `docs/STATUS.md` when you finish a piece of work

## Checks

Run `npm run check` from the project root before calling any work finished, and fix what it finds until it passes. Don't weaken a rule to make it pass. If a rule doesn't suit the project, ask the project owner first.

It runs every check below, keeps going if one fails, ends with a summary, and exits with an error if any of them failed:

- Prettier and ESLint for the frontend (the recommended TypeScript, React Hooks and accessibility rules)
- `ruff format` and `ruff check` for the backend
- A maximum cyclomatic complexity of 15 per function, from ESLint's `complexity` rule and ruff's `C901` rule
- `tsc` for the frontend and `ty` for the backend
- `gitleaks` over the files and the git history. The git-ignored `.env` is allowed
- `npm test`, with unit test coverage of at least 80% for the backend and the frontend

`npm run check:quick` runs the same checks without the end-to-end tests, which is enough while you work. `npm run format` fixes the formatting for both sides. Lint findings it can't fix are left for you.

`gitleaks` has to be installed: <https://github.com/gitleaks/gitleaks#installing>. The rest comes with `npm run dev` or `npm test`'s first-run setup.

Three hooks back this up:

- A git pre-commit hook (`lefthook.yml`, installed by `npm install`) formats the staged files, then runs lint, types and gitleaks on them. It skips the tests to stay quick. `git commit --no-verify` skips it, which is for the project owner to decide.
- A Stop hook (`.claude/hooks/check-on-stop.mjs`) runs `npm run check:quick` when you finish a turn. If it fails, it sends the failure back to you once. Fix it. It lets you stop on the next attempt, so it can't loop. When the agent is allowed to stop, the hook shows a desktop notification that the prompt completed.
- A PreToolUse hook (`.claude/hooks/block-env-edits.mjs`) blocks any edit to `.env`, which holds the real secrets. `.env.example` is fine to edit.

Passing checks don't prove a hook, a notification or anything else outside the browser and the API works. For a change like that, run the real thing and ask the project owner what they saw before calling it finished.

## Testing

`npm run check` includes `npm test`, which can also be run on its own. Fix failures until it passes.

It runs the type check, the backend unit tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright), ends with a summary, and exits with an error if any of them failed. It takes about two minutes on 10 cores, and uses its own temporary databases. It picks the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm test` sets it by hand.

Pytest and Playwright refuse to start on their own, because `npm test` is what sets up those databases.
