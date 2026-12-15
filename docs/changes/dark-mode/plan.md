# Plan: dark mode

This plan turns `docs/changes/dark-mode/intent.md` and `docs/spec.md` into build work: which files change, in what order, what could go wrong and how we'll know it works. IDs such as L1 and Q2 are the spec's requirements. The intent wins over the spec and the spec wins over this plan, apart from the spec corrections listed under [Existing files](#existing-files), which Phase 1 makes to the spec itself.

A fresh session builds from this plan, so it says what that session needs beyond the intent and the spec. The spec's token table is the list of dark colors and ratios. This plan doesn't repeat it.

This change is frontend only. Nothing in `backend/`, `shared/`, `scripts/` or the database changes, and no package is added.

## Files that change

### Existing files

| File | Change |
|---|---|
| `docs/spec.md` | Corrections, made in Phase 1 (below) |
| `docs/STANDARDS.md` | A new frontend rule: colors are tokens, never typed in a component, enforced by `layout.test.ts` |
| `docs/STATUS.md` | Updated after each phase, and at the end with the dark mode notes |
| `frontend/index.html` | A blocking `<link>` to `tokens.css`, and a small inline script before it that sets the mode |
| `frontend/src/styles.css` | `@theme` maps Tailwind's color, shadow and radius names onto the tokens. The component classes (`.btn-*`, `.input`, `.tick`, `.link`) use tokens only, and the literal `#fff` in `.btn-danger` goes |
| `frontend/src/components/Shell.tsx` | Adds the toggle after the date. `Toaster` gets the mode and its colors from the message tokens. The current-section pill takes `text-on-bright` |
| `frontend/src/components/Chip.tsx` | The three bright tones take `text-on-bright`, the two deep tones `text-on-deep`, and `midnight` becomes `won` |
| `frontend/src/components/ConfirmDelete.tsx`, `FormDialog.tsx` | The overlay uses the Dim token, and the box uses the dialog shadow token |
| `frontend/src/components/RecordPicker.tsx`, `crm/charts/ChartTooltip.tsx` | The shadows become tokens |
| `frontend/src/components/ConnectionMessage.tsx` | `text-white` becomes `text-on-deep` |
| `frontend/src/crm/StageChip.tsx` | Won uses the `won` tone |
| `frontend/src/crm/Timeline.tsx` | The type icons take `text-on-bright` and `text-on-deep` |
| `frontend/src/crm/board/Column.tsx` | The column heads use the new text tokens and the Won fill. The drop slot uses the Drop slot token |
| `frontend/src/crm/board/DealCard.tsx` | The drag shadow becomes the lift shadow token |
| `frontend/src/crm/charts/stageColors.ts` | Won uses the Won fill and its text. The three bright stages use `on-bright`, and the two deep ones `on-deep`. It's the one place `PipelineBand` and `SalesFunnel` read stage colors from |
| `frontend/src/crm/charts/RevenueChart.tsx` | The line, cursor and dot use Chart mark. The area uses Revenue area. The dot's ring uses the Panel token |
| `frontend/src/crm/charts/DealsWonChart.tsx` | The bars use Chart mark and Chart mark, so far |
| `frontend/src/crm/charts/SalesFunnel.tsx` | The leader line uses Soft line. Stage text uses the stage text tokens |
| `frontend/src/crm/pages/Dashboard.tsx` | The two scrollbar colors use Soft line |
| `frontend/src/crm/pages/Contacts.tsx` | The selected status filter takes `text-on-bright` |
| `frontend/src/layout.test.ts` | A new rule: no color values outside `tokens.css` (see Proof) |
| `frontend/src/components/Shell.test.tsx` | The toggle tests (see Proof) |

If a test or file outside this list asserts a color, the build session updates it and says so in `docs/STATUS.md`. The existing end-to-end color checks in `e2e/pipeline.spec.ts` (lines 37 to 49, 507 and 514) are light mode values and must pass untouched, because they're part of the proof of L3.

**Spec corrections, made in Phase 1.** Writing this plan found four gaps in the spec, so they're fixed first:

1. **Where the tokens live.** The spec says `styles.css`. They live in a new `frontend/src/tokens.css`, linked from `index.html` so the browser waits for it before painting. `styles.css` is loaded by the app's script, so in development the page would paint before it and flash. The same words, "defined once for each mode, and nowhere else", now name `tokens.css`. The Frontend note on color mode and the Testing paragraph change to match.
2. **Two text tokens are missing.** In dark mode Ink is Sea Mist, so the text on Sea Green, Marigold and Coral can't use Ink, since Sea Mist on Sea Green is 1.30:1. The spec's pairs table already says "Midnight" for these, but the token table has no token for it. Add **On bright** (Midnight in both modes: text on Sea Green, Marigold, Coral) and **On deep** (white in both modes: text on Cerulean, Raspberry and the two chip colors).
3. **Message tokens, and the shadows.** Sonner's own light colors (checked in its stylesheet: `#fff` background, a gray border and near-black text) differ from the brand's, so to keep light mode exactly as it is (L3), add **Message background, text and border** tokens that equal Sonner's current light values, with the dark values taken from Panel, Ink and Soft line. The four shadows (dialog, picker, drag lift, tooltip) also become tokens, as the spec already says in words. Dark shadow values are black at a higher opacity, and are judged by eye.
4. **The checked-in screenshot names.** The spec says screenshots live in `docs/changes/dark-mode/`. Name them: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.

### New files

| File | What it holds |
|---|---|
| `frontend/src/tokens.css` | Every color and shadow value, for both modes: `:root` for light and `:root[data-theme="dark"]` for dark, plus `html { background; color-scheme }`. It's the only file with a color value in it |
| `frontend/src/lib/useColorMode.ts` | The storage key, the two valid values, reading and writing the saved mode inside try blocks, and the hook that returns the mode and a `toggle` |
| `frontend/src/components/ColorModeToggle.tsx` | The icon button: lucide's `Moon` in light and `Sun` in dark, with its screen reader label |
| `frontend/src/lib/useColorMode.test.ts` | See Proof |
| `frontend/src/contrast.test.ts` | See Proof |
| `e2e/theme.spec.ts` | See Proof |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | The screenshots from success criterion 3, at 1440 by 900 |

The mode lives in the `data-theme` attribute on `<html>`, and `useColorMode` follows it with `useSyncExternalStore`. This keeps the inline script, the hook and the CSS reading one thing, and a test can set it directly.

## Order of work

Every phase ends with `npm run check:quick` passing and a line added to `docs/STATUS.md`. `npm test` also runs at the end of Phases 2, 3 and 5. Phases 1 and 2 change nothing a person can see, so that light mode can be shown unchanged before dark exists.

### Phase 1: baseline and spikes

1. **Take the light mode baseline** before touching any code. Check out the current commit in a second worktree, start it with the sample data seeded for a fixed date, and run a throwaway Playwright script (kept out of the repo) over every screen at 1440 by 900 and 1280 by 720: the five sections, an organization, a contact and a deal page, an open Add dialog, an open delete dialog, an open picker, a message, the empty states (empty database), the Pipeline mid-drag and the dashboard with the cursor on each chart. For each, save a dump of the computed `color`, `background-color`, `fill`, `stroke`, `box-shadow`, `text-decoration-color` and `scrollbar-color` of every element, and a screenshot. Phase 2 and Phase 4 compare against this.
2. **Spike three unknowns**, each a few minutes in a scratch copy, before any real work depends on them:
   - Does Tailwind 4.3's `@theme inline { --color-page: var(--c-page) }` produce `bg-page`, and does `var(--color-page)` still resolve in a chart's `fill="var(--color-ink)"` attribute? If not, charts read the raw token names (`var(--c-ink)`) and the spec says so.
   - Does Vite, in dev and in a build, handle a `<link rel="stylesheet" href="/src/tokens.css">` in `index.html`, and does the page paint with tokens applied before `main.tsx` runs?
   - What exactly are Sonner 2's light `--normal-bg`, `--normal-text` and `--normal-border` values, resolved to colors? Read them from `node_modules/sonner/dist/styles.css` and from the page.
3. **Make the spec corrections** listed above, and re-run Prettier only on the lines changed (the file as a whole isn't Prettier-clean, so don't reformat it).

### Phase 2: colors become tokens, light mode unchanged

1. Write `tokens.css` with the **light** values only, which are today's, and the names from the spec's table plus On bright, On deep, the message tokens and the shadow tokens. Link it from `index.html`. Map the names in `styles.css`.
2. Replace every typed color in the code with a token, using the file list above. After this phase `grep` finds no `#rrggbb`, `rgb(`, `rgba(`, `text-white` or `bg-white` outside `tokens.css`.
3. Add the layout test that fails if one comes back (see Proof).
4. Re-run the Phase 1 script on this code and compare with the baseline. The two must match exactly. Fix any difference here, in the token values, never by loosening the comparison.

At this point `npm test` passes with no dark mode in the product.

### Phase 3: dark mode, behind the toggle

1. Add the dark values to `tokens.css`. Add `contrast.test.ts` first, with the spec's pairs, so a bad value fails straight away.
2. Add the inline script to `index.html`: read `accountable-theme` in a try block, accept only `light` or `dark`, set `data-theme` and `color-scheme` on `<html>`, and do nothing at all if anything throws. It goes before the `tokens.css` link and before any module.
3. Write `useColorMode.ts` and its tests, then `ColorModeToggle.tsx`, then put the toggle in `Shell.tsx` after the date. Give `Toaster` the mode and its message tokens.
4. Walk every screen in dark mode in a real browser, and make the first pass of fixes for anything light that's left (L4). Charts and the pipeline mid-drag are the likeliest places.

### Phase 4: look at it, and tune

1. Run the by-hand pass from the spec's Testing section in dark mode, at both sizes: every section, every dialog, a message, an empty table, the board mid-drag, and the dashboard with each chart hovered.
2. Compare each dark screen with its light twin, and check the pieces the spec flags: the dialog edge, the late card tint, the dragged card's shadow, the funnel's pill and the "so far" bar.
3. If a value needs to change, change it in `tokens.css`, the spec's token table and `contrast.test.ts` together, and note why in `docs/STATUS.md`. The dark palette is arithmetic until someone has seen it, so expect some change here.
4. Re-run the Phase 1 script in light mode, and compare with the baseline again. Light mode must still match.

### Phase 5: end-to-end tests

Write `e2e/theme.spec.ts` (see Proof). Run `npm test` at 1 worker and at the default, because the new tests rely on a fresh browser context.

### Phase 6: finish

1. Take the four screenshots from success criterion 3, from the seeded database, and save them in `docs/changes/dark-mode/`.
2. Add the STANDARDS rule. Make the final `docs/STATUS.md` entry: what shipped, the list of spec corrections, anything left for later.
3. Run `npm run check` from the project root, and fix what it finds without weakening a rule.
4. Deploy, as `AGENTS.md` says: after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Risks

Most damaging first. Where a risk says "to check", it hasn't been confirmed yet, and the phase named is where it will be.

1. **Text on the bright fills goes unreadable.** Ink turns into Sea Mist in dark mode, so every `text-ink` on a bright fill would be Sea Mist on Sea Green at 1.30:1. Seven places do this today: the three bright chip tones, the three bright column heads, the three bright timeline icons, the current-section pill, the selected status filter, `.btn-primary`, and the stage colors in `stageColors.ts` (which also feed the pipeline band and the funnel). The pill and the filter get their text color by inheriting Ink, so they have no `text-ink` to search for, and the `grep` has to look for bright fills as well. The On bright and On deep tokens fix them, and Phase 2 hunts for all of them with `grep`. The end-to-end contrast walk is the backstop. Phases 2 and 5.
2. **Light mode changes without anyone meaning it.** Swapping classes for tokens can shift a color a little: Tailwind turns `bg-ink/40` into a `color-mix`, Sonner has its own light palette, and the shadows are typed values. So Phase 2 changes no look on purpose and is proved against the Phase 1 baseline by computed styles, not by eye, with the existing `rgb(...)` end-to-end checks as a second guard. Phases 1, 2 and 4.
3. **The Tailwind and Vite mechanics may not work as hoped.** Whether `@theme inline` keeps a usable `var(--color-*)` for charts, and whether Vite applies a linked stylesheet before the app's script, are both unchecked, and the plan's structure depends on them. The Phase 1 spikes settle both. If a spike fails, the fallback is in the spike's own line: charts read raw token names, and for the flash, `tokens.css` is inlined into `index.html`'s `<style>`. In that case the spec's token paragraph says so. Phase 1.
4. **A flash of the wrong mode.** Without the blocking link and the inline script, a saved dark choice would paint light first. The end-to-end test holds the app's script back, so it checks the first paint, not the last. Phases 3 and 5.
5. **Blocked storage breaks the page.** In some browsers, merely reading `localStorage` throws, not just writing to it. Every access goes inside a try block, in the inline script and in the hook, and the end-to-end test makes both throw and checks the console (Q2). Standards say never to swallow an error, so each empty-looking catch carries a comment saying why it's safe. Phases 3 and 5.
6. **The inline script and the hook drift apart.** The script can't import the hook's key and valid values, so there are two copies. A unit test reads `index.html` and checks the storage key and both values match the hook's. Phase 3.
7. **Charts redraw, or keep light colors.** Charts read `var(--...)` in SVG attributes, so a mode change should repaint without React doing anything. If a chart ends up with a color in a prop, a switch re-renders it and Recharts plays the draw-in again (L6). The end-to-end test marks the line's DOM node before the switch and checks it's the same one after. Phases 3 and 5.
8. **The dark palette is unseen.** Its values come from arithmetic. The weakest spots are the ones the spec names: panels at 1.29:1 against the page, a faint dialog edge, late cards at 1.25:1 against a normal card, and a dragged card's shadow on black. None of this is a code risk. It's a judgment, and it belongs to the project owner, so Phase 4 shows them screenshots before any more tuning than the obvious. Phase 4.
9. **The contrast walk finds problems in light mode too.** The end-to-end check runs over HTML text in both modes. If it finds a light mode pair that already misses 4.5:1 and isn't one of the spec's two exceptions, L3 says light mode must not change. Report it to the project owner and don't fix it here. The walk covers HTML text only. SVG text in charts sits on fills the browser can't report, so charts are covered by the token pairs in `contrast.test.ts` and by eye. Phases 4 and 5.
10. **Row hover and selection are faint in dark mode.** They use Page on Panel, which is 1.29:1, the same panel-on-page gap the brand accepts. Check it by eye with a table of 50 rows. Phase 4.
11. **The device's own setting leaks in.** Playwright's Chrome starts in light, so a test that never sets a dark device setting wouldn't notice the app obeying it. One test sets the device to dark and expects light. Phase 5.
12. **Library knowledge is out of date.** Tailwind 4.3, Sonner 2's style variables and Radix's overlay markup are all recent, so check the installed package before relying on memory. All phases.
13. **A second tab isn't updated.** Switching in one tab leaves another tab as it was until it's reloaded. The spec doesn't ask for syncing, so this plan doesn't add it, and it's the first thing to add if it's wanted.

## Proof

`npm test` runs the type check, then everything below, and fails if anything fails. The spec's Testing table links each requirement to these files. There are no backend changes, so no new backend tests, and the existing ones must still pass.

### Unit tests: frontend (Vitest)

| File | What it proves | Requirements |
|---|---|---|
| `contrast.test.ts` | Reads `tokens.css` and works out each pair in the spec's two token tables, for light and dark: Ink on Panel, Page, Late tint, Drop slot and Revenue area; Muted ink on Panel, Page and Late tint; On bright on Primary, Marigold, Coral and Won fill; On deep on the two small chip colors; Sea Green text and Marigold text on Panel and Page. Each must reach 4.5:1, and the focus ring 3:1. White on the exact Cerulean and Raspberry fills is checked to equal the known 3.96 and 3.62, so the exception can't quietly grow. Both modes define exactly the same set of tokens. Light mode values equal the ones the spec listed before this change, so a typo in a light token fails here | L3, L5 |
| `lib/useColorMode.test.ts` | The default is light. A saved `dark` gives dark, and anything else gives light. Toggling sets `data-theme`, `color-scheme` and the saved value. A storage that throws on read or write still toggles for that visit and throws nothing. The hook follows an attribute changed from outside. `index.html`'s inline script uses the same key and values as the hook | L2, L7 |
| `components/Shell.test.tsx` | The toggle is in the top bar after the date, is a button with the label "Switch to dark mode", and the label becomes "Switch to light mode" after a click. The icon changes. It's reachable on the "no longer exists" page too. The existing tests for the sections and the date still pass | L1 |
| `crm/charts/Charts.test.tsx` | The stage colors for Won are the Won fill and its text token, and the others keep their fills. The deals-won chart's current month uses the so far token. No chart carries a color value in its props | L4 |
| `layout.test.ts` | A new rule, in the style of the existing ones: no file under `src/` other than `tokens.css` holds `#rgb`, `#rrggbb`, `rgb(`, `rgba(`, `hsl(`, `text-white`, `bg-white` or a `dark:` variant. Tests are exempt | L3, L4 |

### End-to-end tests (Playwright Test)

Every test uses the installed Chrome, and fails on any console error it didn't name in advance and on any request outside the computer, as the shared fixture does. Each test gets a fresh browser context, so nothing is saved from one to the next.

**`e2e/theme.spec.ts`**

- The app opens in light with no saved choice, the toggle is in the top bar after the date, and its label says "Switch to dark mode" (L1, L2)
- Clicking the toggle turns the page dark, and the label and icon change. Clicking again turns it back (L1)
- The success-criterion test: the choice holds after a reload, and again on every one of the five sections and on a record page opened directly from its address (L2)
- A fresh browser starts in light, even after another one chose dark (L2)
- A saved value that isn't `light` or `dark` opens in light, and no console error appears (L2)
- With the device set to dark, the app is still light. After switching to dark and reloading with the device set to light, it's still dark (the spec's "Not in the product yet" list and the call made in the design about the device setting)
- With the app's script held back, the first paint of a saved dark choice already has a dark page and `data-theme="dark"`: no flash (L2)
- With storage that throws on every read and write, the toggle still works, nothing shows on screen, and the console stays clean (L7)
- The toggle works on the "This page no longer exists" screen, on a connection-lost screen and on a failed-read screen (L1)
- In dark mode, on every section with sample data, on a record page and on an emptied database: every piece of HTML text reaches 4.5:1 against the first opaque background behind it, except the two named white-on-fill pairs and disabled controls. The same walk runs in light mode as a guard, and anything it finds there is reported, not fixed (L4, L5)
- In dark mode, an open form dialog, a delete dialog, a picker and a message have the dark panel color, and the overlay is the Dim token's color (L4)
- Switching with the toggle keeps a table's search, sort and page, a scrolled panel's position and an open dialog's typed text exactly as they were, and the address doesn't change (L6)
- Switching on the dashboard keeps the same revenue line element in the page, so the draw-in doesn't play again (L6)
- The Won column, Won chip and funnel segment are Sea Mist with Midnight text in dark mode, and Midnight with Sea Mist text in light. The other five stages have the same fill in both modes (L4)

The existing end-to-end tests keep running in light mode, including the color checks in `e2e/pipeline.spec.ts`, and must pass without edits. `e2e/quality.spec.ts`'s keyboard test covers the toggle's focus ring, since the toggle joins the top bar's Tab order, so its count of presses may need raising, and the build session says so in `docs/STATUS.md` if it does.

### By hand

The agent uses the app in dark and light at 1440 by 900 and 1280 by 720, as the spec's Testing section describes, and compares the screenshots saved in `docs/changes/dark-mode/` with the light baseline. The project owner then looks at the dark mode themselves and has the final say, particularly on the points in risk 8.
