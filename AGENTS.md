# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them when you write code
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: how changes are reviewed
- `docs/changes/<branch name>/`: each change has its own folder, named after its branch, with its `intent.md` and `plan.md`. Read only the current change's folder, and leave the other changes' folders alone. The MVP's is `docs/changes/mvp/`

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` from the project root before calling any work finished, and fix failures until it passes.

It runs the type check, the backend unit tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright), ends with a summary, and exits with an error if any of them failed. It takes about two minutes on 10 cores, and uses its own temporary databases. It picks the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm test` sets it by hand.

Pytest and Playwright refuse to start on their own, because `npm test` is what sets up those databases.
