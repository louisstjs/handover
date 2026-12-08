# Handover (practice version)

A shift handover app for the shop floor. Home shows four rows (Bridge board, To do, Who's in, Floor issues) and one Hand over button; each row opens its own screen. Open it on a phone and add it to the Home Screen: it then opens full screen like an app, with no browser bar.

**This is a practice prototype.** Every name and entry is made up. Nothing you type is saved on the phone or sent anywhere: it lives in memory and is gone when the app closes. Do not enter real details.

## Files

| File | What it does |
|---|---|
| `index.html` | The screen. Strict content security policy: only this site's own files can load. |
| `app.js` | All behaviour. No network calls (blocked by the policy too), no storage. |
| `app.css` | All styles. |
| `sw.js` | Keeps a copy of the app's own files so it opens with no signal. It stores nothing typed into the app. |
| `manifest.webmanifest`, the `icon-*` files and `apple-touch-icon.png` | Let phones install it as a full-screen app. |
| `cabin.woff2`, `OFL.txt` | Cabin, bundled so no font service sees a visit (SIL Open Font Licence, see `OFL.txt`). |

## Security scope

This build has no backend, accounts or stored data, by design. A real version needs a reviewed backend, sign-in, encryption, data-retention rules and a data-protection impact assessment before any real data goes in.
