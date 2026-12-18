# Changelog

Each release changes `CACHE` in `sw.js`, so installed copies take the new files together.

## v9

**Fixed**
- On a laptop or other wide screen, pop-up sheets and messages spread across the whole window while the app stayed phone-width. They now line up with the app column, and the bottom button bar, which sat 40px right of centre, does too. Phones held upright are unchanged.

## v8

Senior-developer review fixes. Nothing new to learn: the screens look and work as before, except where listed.

**Fixed**
- Undo after "Reset practice data" kept the old screen, so the next Back press did nothing.
- Messages and done jobs from an earlier day showed as "today" when the app was left open overnight.
- The board photo reloaded after an Undo of something unrelated.
- On Safety checks the message bar at the bottom could cover the buttons keyboard focus had moved to.

**Accessibility**
- Screen readers hear "Undo available." after a message that has Undo. Messages with Undo stay 10 seconds (was 8),
  and stay while the pointer is over them.
- Windows high contrast mode: buttons have borders, the chosen option shows, and the colour swatches no longer vanish.
- Option groups are named by their labels; the tick on a chosen option is no longer read out.
- Text box errors are tied to the box; an empty save marks it invalid.
- Page landmarks cover the practice banner and the action buttons; the browser tab names the screen.
- Darker example text in the text box, and a faint edge on the colour swatches.

**Security**
- A copy framed by another site hides itself and cannot be clicked.
- Every value from the app's state is escaped, not only typed text; selectors use `CSS.escape`.
- The text box takes at most 500 characters.
- The service worker no longer lets a request with a query string replace a stored file.

**Code and tooling**
- Tests, linters, the CSP check and a browser smoke check now live in `dev/`, with `npm run check`, plus an optional
  GitHub Actions workflow. Failing checks exit non-zero.
- `app.js`: modern guards (`?.`, `??`), named constants, small markup helpers instead of very long template lines, and
  a table of named actions instead of one large click handler.
- `app.css`: colour tokens, no duplicate rules, media queries last.
- `.nojekyll`, `.editorconfig`, `.gitignore`, this changelog and a full README.

## v7
Safety checks take the red card on Home until done; urgent issues show in red on Floor issues meanwhile.

## v6
Safety checks and the Bridge board photo or PDF upload; fixed taps freezing after screen changes.

## v5
Icons and font at top-level paths, so the files work when uploaded through GitHub's web page.

## Earlier
v1 to v4: the first practice versions, including the offline copy (service worker), the split icon and style tidy-ups.
