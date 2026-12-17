# Handover (practice version)

A shift handover app for team leaders and managers on a shop floor, built as an installable web app (PWA).

## Status

**This is a practice prototype, not the real product.** Every person and entry in it is made up. Nothing you type is
saved on the phone or sent anywhere: it lives in the page's memory and is gone when the app closes. Do not enter real
names, health details or customer details.

A real version, with sign-in through the work account, a reviewed backend and stored data, has been designed but not
built. See [What the real version needs](#what-the-real-version-needs).

## What it does

- **Home** shows the service lead for this hour, then Bridge board, To do, Who's in and Floor issues, with one Hand over
  button. Until the day's safety checks are done they take the red card at the top.
- **Bridge board**: today's messages, plus one photo or PDF of the physical board per floor or team per day.
- **To do**: jobs for the team. Done, Put back, and a progress bar.
- **Who's in**: in or out only, never reasons.
- **Floor issues**: hazards, recalls, inspections and staff moves, urgent ones first.
- **Safety checks**: the daily safety walk and fire checks for the floor, plus the weekly fire alarm test.
  A Problem becomes an ordinary floor issue.
- **Hand over**: a summary of what the next shift will see first.

Every change can be undone once from the message that confirms it.

## Run it locally

The app is plain HTML, CSS and JavaScript with no build step and no runtime dependencies. Serve the repository root
over http (the service worker does not run from `file://`):

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Test and lint

All tooling lives in `dev/`. It is never loaded by the app and never cached by the service worker.

```sh
cd dev
npm ci
npx playwright install chromium
npm run check
```

`npm run check` runs, in order, and stops at the first failure (non-zero exit):

| Script | What it checks |
|---|---|
| `npm run lint` | ESLint on `app.js` and `sw.js` (bans storage, network calls, HTML parsing sinks and string timers) and Stylelint on `app.css` |
| `npm run csp` | The Content Security Policy in `index.html` is exactly the approved one, with no inline scripts, styles or event handlers |
| `npm run smoke` | Opens the app in Chromium and walks the main screens. Fails on any CSP violation, console error, request to another site, or use of browser storage |
| `npm test` | The two browser test suites (`dev/tests/mvp-test.cjs` and `dev/tests/motion-test.cjs`), each with reduced motion off and on |

The tests serve the repository on a free local port, pin the clock, and need nothing else running. Set `SHOTS_DIR` to
keep the screenshots they take. A full run takes about five minutes.

Where `.github/workflows/ci.yml` is present, GitHub runs the same checks, plus a secrets scan, on every push and pull
request. Without it, run `npm run check` before each release.

## Security model

- **Strict Content Security Policy** (in a `<meta>` tag, because GitHub Pages cannot send headers):

  ```
  default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:;
  manifest-src 'self'; worker-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'
  ```

  Only this site's own files, plus a photo you pick on this phone (a `blob:` URL), can load. There is no inline script
  or style. `connect-src 'none'` blocks `fetch`, XMLHttpRequest, WebSockets and beacons from the page even if code
  tried (it does not cover navigation or opening a new tab).
  A meta policy covers the page only: it does not cover the service worker, and it cannot set `frame-ancestors`.
- **No network calls and no storage.** The app has none, and the policy also blocks the page from making any. Nothing
  is written to cookies, localStorage, sessionStorage or IndexedDB. ESLint and the smoke check both enforce this.
- **Escaping.** Every piece of typed text, file name and value from the app's state goes through `esc()` before it is
  put into HTML. Selectors built from attribute values use `CSS.escape`.
- **Framing.** Because Pages cannot send `frame-ancestors` or `X-Frame-Options`, a copy framed by another site hides
  itself and cannot be clicked.
- **Uploads.** Only photos and PDFs, up to 10 MB. The type is checked in code (the file picker's `accept` is only a
  hint). A PDF opens with its type pinned and `noopener`, so it is never treated as a web page.
- **Service worker.** Network first. It stores only the app's own fixed list of files, never anything typed or
  uploaded, never another site's files, and a request with a query string cannot replace a stored file.
- **No third-party code.** The font is bundled. The robots meta tag keeps the practice site out of search engines.

## Data handling

- All data is made up and held in memory only.
- Sign out, closing the app, or reloading clears everything. Reset puts back the made-up examples.
- A board photo or PDF stays in memory as the file the phone gave. Its temporary `blob:` URL is revoked when the file
  is replaced or removed, on Reset, on Sign out and at the start of a new day.
- A nudge asks once before saving text that looks like health information. It is advice in the browser, not a filter.

## Accessibility and motion

The target is WCAG 2.2 AA: keyboard and screen-reader use, visible focus that is never hidden under the message bar,
44px or larger targets, text contrast of at least 4.5:1, and Windows high contrast mode. With "reduce motion" turned on,
everything changes at once and nothing waits.

## Releasing

1. Change `CACHE` in `sw.js` (for example `handover-v8` to `handover-v9`) so installed copies take the new files
   together, and update the cache name in `dev/tests/mvp-test.cjs`.
2. Add a line to `CHANGELOG.md`.
3. Run `cd dev && npm run check`.
4. Tag the release to match the cache version, for example `v9`.

## Files

| File | What it does |
|---|---|
| `index.html` | The page and its Content Security Policy |
| `app.js` | All behaviour |
| `app.css` | All styles, with the colour and motion tokens at the top |
| `sw.js` | Keeps a copy of the app's own files so it opens with no signal |
| `manifest.webmanifest`, `icon.svg`, `icon-*.png`, `apple-touch-icon.png` | Let phones install it as a full-screen app |
| `cabin.woff2`, `OFL.txt` | The Cabin font, bundled so no font service sees a visit (SIL Open Font Licence 1.1) |
| `.nojekyll` | Tells GitHub Pages to serve the files exactly as stored |
| `dev/` | Tests, linters and checks (development only, see above) |
| `.github/workflows/ci.yml` | Runs the checks on GitHub (optional) |
| `CHANGELOG.md` | What changed in each release |

The app's files sit at the top level on purpose: that is what GitHub Pages serves.

## What the real version needs

This build has no backend, accounts or stored data, by design. Before any real data goes in, the real version needs:

- A reviewed backend, sign-in with the work account, encryption at rest and in transit, audit logs, data-retention
  rules and a data-protection impact assessment
- Server-side checks: text length, upload type by content (not name), size limits and malware scanning
- A dedicated web address and real response headers: the same policy plus `frame-ancestors 'none'`, Trusted Types and
  reporting, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`,
  `Cross-Origin-Opener-Policy`, and a policy on the service worker too
- A way back that does not depend on the 10-second Undo for actions such as Mark sorted (for example, reopen)
- Code split into modules with types (TypeScript or checked JSDoc), an auto-escaping template helper or DOM rendering,
  and a store with per-action undo
- Font sizes in `rem` so phone text-size settings apply, and a manual VoiceOver and TalkBack pass
- Tests moved to `@playwright/test` without fixed waits, branch protection that requires CI, and automated dependency
  updates for `dev/`

## Licence

No licence has been chosen for the app's code yet, so all rights are reserved. The Cabin font is licensed separately
under the SIL Open Font Licence 1.1 (see `OFL.txt`).
