# Coding standards

How code is written in Accountable. `docs/REVIEW.md` checks every change against these, and a change that breaks one marked **(enforced)** also fails `npm test`.

## Structure

1. **Keep the sales CRM in `crm/`.** It holds everything specific to the CRM, on both the backend and the frontend, so a later business area gets a folder beside it. Only `main.py`, `cli.py` and the migrations name `crm/` in the backend.
2. **Shared code never depends on a business area.** `db.py` never imports `crm/`, and nothing in `frontend/src/components/` or `frontend/src/lib/` imports from `crm/`. **(enforced)** by `backend/tests/test_layout.py` and `frontend/src/layout.test.ts`.
3. **Prefer a mature library to custom code.** Don't hand-roll data tables, charts or drag and drop. A new dependency needs a reason in the change's `plan.md`.

## Backend (Python)

1. **No raw SQL.** Use SQLAlchemy Core.
2. **Change the schema only through an Alembic migration.** Never edit a table by hand or in `tables.py` alone, so later changes don't wipe real data.
3. **Validate at the edge.** Every request and response body has a Pydantic model in `schemas.py`. Routers check input and call the rules. They don't hold business logic.
4. **Business rules live in `rules.py`, not in routers.** One rule, one place.
5. **Type-hint every function signature.**

## Frontend (TypeScript)

1. **Avoid `any`.** Use a real type or `unknown` and narrow it. Where `any` is the honest answer, such as untyped JSON from the backend in `lib/api.ts`, keep it to one place and say why in a comment. TypeScript runs in `strict` mode, with unused locals and parameters as errors. **(enforced)** by the type check in `npm test`, which doesn't ban `any`.
2. **Only `lib/api.ts` calls `fetch`.** Every reply then gets the same error handling. **(enforced)** by `frontend/src/layout.test.ts`.
3. **Never pass a plain date to `new Date()`.** It reads the date as UTC and shows the wrong day. **(enforced)** by `frontend/src/layout.test.ts`.
4. **Every screen handles loading, empty and failed states.** A failed read says so and offers Try again. It never shows a blank page.
5. **One component per file**, named after the component. A component is a function, and its props have a named type.
6. **Colors are tokens.** A color value, such as `#06d6a0` or `rgba(...)`, and `text-white`, `bg-white` or a `dark:` variant, are written in `frontend/src/tokens.css` and nowhere else. Components use token names, so the light and dark modes can't drift apart. **(enforced)** by `frontend/src/layout.test.ts`, and the contrast of every pair of text and background by `frontend/src/contrast.test.ts`.

## Errors and data

1. **Never swallow an error.** Show it to the user, return it to the caller or log it with a reason. An empty `catch` is a bug.
2. **Don't invent ids or lose records.** Ids are never reused (migration 0002).
3. **Money is whole US dollars as integers**, never floats, and the display formats it.

## Tests

1. **Every change ships with tests.** A bug fix starts with a test that fails, then the fix.
2. **Test behavior, not implementation.** Assert what a user or an API caller sees. Don't assert how the code gets there.
3. **Name a test for what it proves**, such as `test_deleting_the_last_row_on_a_page_moves_back_a_page`.
4. **Never test against the real database.** The tests use their own temporary databases, which `npm test` sets up.
5. **`npm test` passes before any work is finished.**

## Style

1. **Comments say why, not what.** Don't leave commented-out code. Delete it, since git remembers.
2. **Names say what a thing is.** Write `expected_revenue`, not `er`. Use no abbreviations other than the common ones, such as `id` and `url`.
3. **Keep functions small enough to read on one screen.** Split one that does two things.
4. **No dead code.** Remove unused imports, files and branches in the change that stops using them.

## Security

1. **No secrets in the repo.** Keep them in `.env`, which is never committed or read by tooling.
2. **Don't expose personal data.** Don't put it in logs, error messages or URLs.
3. **Everything the browser sends is untrusted.** Check it on the backend even if the frontend already checked it.
