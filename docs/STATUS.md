The MVP is built and its automated tests pass. `docs/spec.md` describes the product and its design, `docs/TECH_STACK.md` has the stack, and the MVP's intent and build plan are in `docs/changes/mvp/`. Stage 6 is complete.

## Build progress

- **Phase 1, a shell that runs:** done.
- **Phase 2, database, rules and sample data:** done.
- **Phase 3, the API:** done. At the 1,000 contacts, 500 deals and 5,000 activities limit, the dashboard's data arrives in about 22ms against a 200ms limit.
- **Phase 4, tables and forms:** done.
- **Phase 5, record pages and timelines:** done.
- **Phase 6, pipeline:** done. The first board used `@dnd-kit/sortable` and had a 241ms task at the limits, so it now has one draggable and a droppable per column, and slides the cards apart itself. The longest task while dragging into a 240-card column is about 70ms to 180ms, against the project owner's limit of about 250ms. `@dnd-kit/sortable` is gone and the spec says why.
- **Phase 7, dashboard:** done. It was checked against the mockup at both sizes with sample data, an empty database and data at the limits.
- **Phase 8, finish the build:** done.

## Dark mode (branch `dark-mode`)

The plan is `docs/changes/dark-mode/plan.md`. Progress by phase:

- **Phase 1, baseline and spikes:** done. A throwaway Playwright script, kept outside the repo, dumped the computed colors of every element on 26 screens at 1440 by 900 and 1280 by 720, from a second worktree of the starting commit. That's 52 dumps and screenshots, with the sample data and with an empty database. Spikes: Tailwind's plain `@theme { --color-page: var(--c-page) }` keeps `bg-page` working and still leaves `var(--color-page)` for the charts to read. A `<link rel="stylesheet">` to `tokens.css` in `index.html` holds the first paint in development, which a stylesheet imported by the app's script doesn't. Sonner 2's light message colors are `#fff`, `#171717` and `#ededed`, and the page confirms them. Spec corrections made: tokens live in `tokens.css`, On bright and On deep text tokens, message and shadow tokens, and the screenshot names.
- **Phase 2, colors become tokens:** done. `frontend/src/tokens.css` holds every color and shadow, and `styles.css` maps Tailwind's names onto them. No color is typed anywhere else, and a new test in `layout.test.ts` keeps it that way. The light mode computed styles match the Phase 1 baseline on all 52 dumps. The one difference is that `<html>` now has the page color, where it was transparent over a white canvas, so the canvas matches the mode.

- **Phase 3, dark mode behind the toggle:** done. `tokens.css` has the dark values under `:root[data-theme="dark"]`, and `contrast.test.ts` reads it and checks every pair in the spec for both modes, and that the light values equal what they were before. An inline script in `index.html` sets the saved mode before first paint. `lib/useColorMode.ts` follows the `data-theme` attribute with `useSyncExternalStore`. `ColorModeToggle` sits after the date in `Shell`, and `Toaster` takes the mode and the message tokens. In light mode the computed styles still match the Phase 1 baseline on all 52 dumps, apart from the toggle itself and `color-scheme`. A walk of every screen in dark mode found nothing still light.
- **Phase 4, look at it and tune:** done, with one pass by eye over the dark captures of every screen at both sizes: the dashboard with each chart hovered, the pipeline, a drag in progress, the add dialog with its picker, the delete dialog, a message, a record page, the Contacts filter and the empty dashboard. No value needed to change. The weak spots named in the spec still look as expected and are for the project owner to judge: panels at 1.29:1 against the page, the dialog edge against the dimmed page, late cards at 1.25:1 against a normal card (the Late chip and the tint together still mark them), and the dragged card's shadow on black, which can't be seen on a black column slot. After the tuning pass the light mode computed styles still match the baseline.
- **Phase 5, end-to-end tests:** done. `e2e/theme.spec.ts` has 26 tests covering the plan's list. To check they can fail, two bugs were put in on purpose: Sea Mist text on the bright fills (the contrast walk caught it, with 1.30:1 on Sea Green) and no inline script (four tests caught it). Both were taken out again.

- **Phase 6, finish:** the four screenshots are saved in `docs/changes/dark-mode/`, at 1440 by 900, from the sample data. `docs/STANDARDS.md` has the colors rule.

### What changed outside the plan's list

- `e2e/quality.spec.ts`: the keyboard test presses Tab one more time on each screen (19, 17 and 11), because the toggle joins the top bar's Tab order.
- `e2e/helpers.ts`: a Windows fix that isn't part of dark mode. The tests that start a copy of the app with `scripts/dev.mjs` stopped it with `child.kill`, which on Windows ends the script without running its handler, so its Vite and uvicorn servers stayed up and kept their ports. The next test then failed with "Port 5300 is in use", and 5 tests failed on every run. `stopTree` now ends the whole process tree with `taskkill /T` on Windows, and keeps `child.kill` elsewhere. It also stops a copy that didn't start. Mac and Linux behave as before and weren't tried. One run after the fix failed a single test with `ERR_NO_BUFFER_SPACE` (a Windows network error, not an app error), and the next run passed in full.
- Spec corrections, as the plan said: colors live in `tokens.css`, On bright and On deep tokens, message and shadow tokens, and the screenshot names.
- `<html>` now has the page color, so the canvas behind the page matches the mode. It's the only computed style in light mode that differs from before, apart from `color-scheme`.

### Left for later

- A second tab isn't updated when the mode changes in another. It follows on its next reload.
- The saved choice is per address, so `localhost` and `127.0.0.1` each keep their own.

## Claude Code harness

- **Desktop notifications:** when Claude Code finishes responding in this repo, the Stop hook shows a desktop notification with the project name and a short preview of the final message. It fires only when the hook lets the agent stop: after `npm run check:quick` passes, or on the retry after a failed check, which is let go without running the checks again. A failed check that sends the agent back doesn't notify. It uses a Windows toast, macOS Notification Center or Linux `notify-send` depending on the platform.
- **Windows toast timing:** the hook waits for the notifier to exit, up to 10 seconds, before it ends. On Windows the toast didn't show when the notifier was detached, or when the hook exited right after starting it. Checked by hand on Windows only. macOS and Linux weren't tried.

## Harness improvements

One entry per run of `docs/IMPROVE.md`, newest first. "Seen once" lists mistakes that haven't repeated yet, so the next round can tell when one has.

### dark-mode

- **Changed:** `AGENTS.md` now says that a change the tests can't see, such as a hook, is run for real and confirmed by the project owner before it counts as finished. The toast passed all 1,379 tests and showed nothing, and the first two reviews found bugs that their tests didn't see either. The third review's "still open" item about uncommitted fixes is marked fixed, checked against `HEAD`. `docs/IMPROVE.md` now has this log, so a repeat can be counted.
- **Seen once:**
  - A line meant as a temporary test, "delete once seen", was left in this file.
  - New code passed `npm run check:quick` with no test: `notifyPromptComplete` and its 10-second cap.
  - A fix made a test prove less: on Windows `stopTree` force-kills the tree, so "Ctrl+C stops both servers" no longer shows that a graceful stop works.

## Compared with the chosen mockup

The app was compared with `docs/mockups/4-chosen-design.html` using Playwright, at 1440 by 900 and 1280 by 720, with the sample data seeded for the mockup's date of Oct 31, 2026. The Pipeline matches the mockup exactly. The Dashboard's layout, figures and charts match to within a pixel, and its Recent activity list holds different entries, because the mockup's are examples. Organizations, Contacts and Deals aren't in the mockup, and use the same shell, colors and type.

## Review findings

The `mvp` branch was reviewed against `main` using `docs/REVIEW.md`. `npm test` passed at the time (657 tests), so none of these were caught by a test. Each was reproduced on a throwaway copy of the app. All of them are now fixed, with tests.

### Important

1. **Other local pages could reach the data.** Vite's default CORS setting trusts localhost origins, so a page on another local port could read and change every record through `/api`, and download `data/accountable.db` through `/@fs/`. Outside websites were still blocked. (Spec: Security) Fixed: CORS is off in Vite, and it serves only `frontend/` and the packages.
2. **Show more blanked the timeline at 500 entries.** The list asked for a growing `limit`, the API caps `limit` at 500, and the 422 that followed emptied the list. (A5) Fixed: timelines load a page at a time, and a failed Show more keeps what's showing.
3. **Changing the stage overwrote a typed close date.** Moving between open stages cleared it when adding a deal and put back the saved date when editing one. (S1, F8) Fixed.
4. **Deleting the only row on the last page left an empty table with no paging.** The page number stayed in the address, so a refresh didn't help. (T5) Fixed: an address past the end moves to the last page.
5. **Overlapping moves lost their messages.** Only the latest move showed its message, and a failed first move said nothing. (P4, P8) Fixed: the messages run for every move, even after leaving the board.
6. **A failed read showed a blank page with no message.** This covered the dashboard, the tables, the pipeline, the record pages and the timelines. Fixed: each says so and offers Try again. (N6)

### Nits

1. **Bad addresses:** `/deals/abc` and very large ids showed a blank page, a very large id was a 500 from the backend, and an unknown address showed React Router's developer error page with no top bar. (N4, Q2) Fixed.
2. **Invisible save error:** an error on a field the form doesn't show, such as logging an activity on a deal that has since been deleted, showed nothing. Fixed: it shows as a message.
3. **The dashboard's won links used a text search for "won"**, so an open deal called "Wonderland rollout" appeared among the wins. (H2) Fixed: they filter on the stage.
4. **The activity delete dialog didn't name the activity.** (D1) Fixed.
5. **`components/Shell.tsx` imported from `crm/`**, which the plan's layout rules don't allow. Fixed, and a test now enforces the rule.

### Found while testing the same ideas elsewhere

Applying each failure above to other features turned up these, all fixed:

- **A failed read looked like real data:** the Pipeline showed $0 totals and Contacts showed zero counts.
- **Forms hid failed reads:** the contact form offered "No organizations match" and an Add button, the deal form's button did nothing, and a delete dialog stayed on "Checking what's linked" for good.
- **Input the backend couldn't store crashed it with a 500:** text with no valid encoding in any text field, and an activity time at the very start or end of the calendar.
- **The When box dropped the seconds:** an activity logged just now sorted below things that happened moments earlier, and any edit quietly moved its time.
- **A double click sent twice:** in Chrome, an instant double click logged an activity twice, and sent a delete twice, which could leave the dialog open with an error. Saving an organization, contact or deal was already safe.

### What the tests now cover

`backend/tests/test_every_route.py` takes the list of routes from the app, so a new route gets its checks automatically. `e2e/security.spec.ts` goes through the Vite address, because the old security tests only reached the backend. `e2e/failures.spec.ts` runs each failure across every screen it applies to.

That brought `npm test` to 1,291 tests. The new ones were also run against the code as it was before the fixes: 123 backend, 64 frontend and 54 end-to-end tests fail there. The rest pass on both, because they guard behavior that was already right.

## Second review

A second review of the `mvp` branch against `main` using `docs/REVIEW.md` found these, with all 1,291 tests passing. Each was reproduced in Chrome or with a test before the fix, and all are now fixed, with tests.

### Important

1. **A failed refresh said nothing.** A screen only reported a failed read if it had nothing to show, so the dashboard could keep showing $84,500 with $184,500 on the server. A test asserted this on all 11 screens, which is why nothing caught it. (N6) Fixed: the screen keeps what it has, says "Couldn't refresh this, so it may be out of date" and offers Try again.
2. **Two failed moves could leave a card in the wrong place.** Each failure put back a copy of the whole board, and the later copy still held the earlier move. With the backend gone, a card stayed in Won under a message saying it was back, with the wrong board total. Ticks did the same. (P4) Fixed: the board shows what the server has confirmed plus the moves still on their way, and a failed tick puts back only its own follow-up.
3. **The first load could stay blank.** Any good reply cleared the connection message without reading again what had failed, which left no message and no Try again. (N5) Fixed: whichever reply shows the connection is back, what failed is read again.
4. **Ids were reused.** Deleting the newest record freed its id for the next one, so an old address opened a different record. (N4) Fixed: the `0002` migration rebuilds every table so ids are never reused, and `data/accountable.db` picks this up by itself at the next start, keeping every row. Migrations now run in one transaction with foreign keys off, because rebuilding a table with them on deletes linked activities and blanks links.

### Nits

1. **Ticks could flicker back:** two quick ticks read everything again after the first, which brought the second back for a moment. Fixed: it reads once, after the last.
2. **Empty-looking picker:** while its list loaded, the contact form said "No organizations match" and offered Add. Fixed: the form waits, as the deal form does.
3. **Timeline paging:** a change in another window could repeat or skip an entry on Show more. Fixed: each entry shows once, and the timeline reads again if the list moved.
4. **Website checks disagreed:** the browser passed `http:example.com` and the backend refused it. Fixed: both now run the same cases from `shared/website-cases.json`.
5. **Raw SQL:** the check constraint was a SQL string. Fixed: it's a SQLAlchemy expression, and a test now enforces that.

Three smaller points from the same review are fixed too:

- **Stale error:** adding a contact from the deal form filled in the organization but left "Choose an organization" showing.
- **A card moved above itself:** an API call that moved a card across columns with itself as the place left it unplaced, tied with another card. It now goes to the end. The app can't send this.
- **The spec's file tree** now lists `test-plan.mjs`, `test-report.mjs` and `test-servers.mjs`.

`npm test` now runs 1,352 tests.

## Third review

A third review of the `mvp` branch against `main` using `docs/REVIEW.md` found these, with all 1,352 tests passing.

### Important

1. **"Today" froze in an open tab.** The top bar's date and the Late and Overdue chips read the clock once while drawing. A tab left open overnight kept yesterday's date until a full reload, and a deal due yesterday didn't show as late on the Pipeline. Reproduced in Chrome by moving the clock past midnight. (T8, P6) Fixed: `lib/useToday.ts` checks the clock every minute and whenever the window is used again, because timers stop while a laptop sleeps. The dashboard reads its figures again when the day changes, because the backend works them out for one day. The 16 new tests were also run against the code before the fix, and all but the one guarding against needless reads fail there.
2. **The fixes from the first two reviews aren't committed.** `frontend/vite.config.ts` at the last commit has neither `cors: false` nor `fs.allow`, and the `0002` migration isn't tracked, so merging the branch as committed would bring those problems back. Fixed: both are committed now. `vite.config.ts` at `HEAD` has `cors: false` and `fs.allow`, and the `0002` migration is tracked.

### Nits

Both still open:

1. **Clear search also clears the filter:** with a status or stage filter on, it drops the filter as well as the search, though T7 only mentions the search. A test asserts this for the won list, so it's deliberate, but the spec doesn't say so.
2. **SQLite handling outside `db.py`:** `crm/timeline.py` works around SQLite returning union columns as text, and the plan keeps SQLite-specific code in `db.py`. It's harmless today.

`npm test` now runs 1,368 tests.

## Running Accountable

This runs on your own computer, and nothing you enter leaves it.

### Install two things, once

1. **Node**, version 24 or later: get the LTS installer from <https://nodejs.org>.
2. **uv**: follow the steps at <https://docs.astral.sh/uv/getting-started/installation/>.

You'll also need Google Chrome, which is the one browser Accountable is tested with.

### Start it

Open a terminal in this folder and run:

```
npm run dev
```

The first time, this downloads what Accountable needs, so it takes a few minutes and needs an internet connection. After that it starts in seconds and works with no connection at all. When it's ready it prints an address:

```
Accountable is running at http://localhost:5173
```

Open that address in Chrome. Keep the terminal window open while you use Accountable.

If it says a port is in use, Accountable is probably already running in another window.

### Stop it

Click on the terminal window and press Ctrl+C.

### Start again from the sample data, or start with your own

Accountable comes with made-up sample data so you can look around.

- `npm run seed` replaces everything with fresh sample data.
- `npm run empty` removes everything, so you can type in your own records.

Both tell you what will be lost and only go ahead if you type `yes`. Both are safe with the app running: refresh the browser to see the result.

### Back up your data

Everything lives in one file, `data/accountable.db`. Copy that file somewhere safe to back it up. There's no undo, and nothing is backed up for you, so if the file is lost or this folder is deleted, your records go with it.

### Not yet proven

Accountable has only been run on a Mac. It's built to work the same on Windows and Linux, but nobody has tried it there yet. Safari and Firefox may work, but only Chrome is checked.

## Running the tests

`npm test` runs the type check and every test: backend, frontend and end-to-end. It takes about two minutes on a 10-core Mac, and ends with a short summary. It keeps going if one part fails, names what failed at the end, and exits with an error. A leftover `.only` in a test also counts as a failure, because it would quietly skip other tests. It uses its own temporary databases, so it never touches your data.

The end-to-end tests run side by side, using a number of workers chosen from your computer's cores and memory, so a smaller computer runs fewer at once and takes longer. To set the number yourself, for example while the computer is busy, run `ACCOUNTABLE_TEST_WORKERS=2 npm test`. The speed tests always run last and alone, so their timings are fair.
