# Improve the harness

Run this at Deploy, after the review fixes and before the merge. Leave the commits to the project owner.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Also look at what the checks let through: anything found by hand or by the person while every check was green.
2. Look for repeats in the "Harness improvements" log in `docs/STATUS.md`, and in the review sections there. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. A mistake seen for the first time isn't acted on yet. It goes in the log.
3. Remove anything out of date. Check each "still open" claim against the code or git before keeping it, and take out any line that was only there to trigger a test.
4. Add this round to the log in `docs/STATUS.md`: what you changed, and each mistake seen once. The log is the only way the next round can tell that a mistake has happened twice.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
