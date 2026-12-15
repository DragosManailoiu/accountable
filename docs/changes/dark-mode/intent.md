# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Dark palette:** the dark page is a deep navy derived from Midnight. The six stage colors keep their brand fills, so a stage looks the same in both modes. Anything that is Midnight today and would vanish on a dark page (the Won stage, the revenue line, the deals-won bars) switches to a lighter brand tone, such as Sea Mist, in dark mode only. The plan lists every dark token with its contrast ratio.
- **Remembering the choice:** it's saved in the browser's local storage, and applied before the first paint so light mode never flashes. There's no backend or database change.
- **Toggle:** an icon button at the far right of the top bar, beside today's date, with a label for screen readers. It's in the same place on every page.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
