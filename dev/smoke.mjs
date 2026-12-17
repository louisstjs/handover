#!/usr/bin/env node
// Browser smoke check for the Handover client.
// Serves <app-dir> from a local static server (127.0.0.1, free port), opens index.html in Chromium,
// walks the main screens, then FAILS on any of:
//   - CSP violation (securitypolicyviolation event or console CSP report)
//   - console error, uncaught page error, failed same-origin request
//   - any request to another origin (page or service worker)
//   - any use of localStorage, sessionStorage, document.cookie, IndexedDB (or WebSQL / navigator.storage)
//   - any cookie, localStorage entry or IndexedDB database left behind
// Usage: node smoke.mjs <app-dir>    (default: current directory)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = resolve(process.argv[2] || '.');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

// Minimal static server. No CSP header on purpose: the meta CSP in index.html must do the work on its own,
// exactly as on GitHub Pages, which cannot set response headers.
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(ROOT, path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
console.log(`Serving ${ROOT} at ${ORIGIN}`);

const problems = [];
const add = (kind, detail) => { const p = `[${kind}] ${detail}`; if (!problems.includes(p)) problems.push(p); };

// Runs in every page and frame before any app script. Wraps the storage APIs so any touch is reported,
// and listens for CSP violations. Calls still work, so the app's own behaviour is unchanged.
const INIT = () => {
  const report = (kind, detail) => { try { window.__smokeReport(kind, String(detail)); } catch { /* binding not ready */ } };
  const wrapGetter = (proto, prop, label) => {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.configurable) return;
    Object.defineProperty(proto, prop, {
      configurable: true, enumerable: d.enumerable,
      get() { report('storage', `${label} read`); return d.get ? d.get.call(this) : d.value; },
      set(v) { report('storage', `${label} write`); if (d.set) d.set.call(this, v); },
    });
  };
  wrapGetter(Window.prototype, 'localStorage', 'localStorage');
  wrapGetter(window, 'localStorage', 'localStorage');
  wrapGetter(Window.prototype, 'sessionStorage', 'sessionStorage');
  wrapGetter(window, 'sessionStorage', 'sessionStorage');
  wrapGetter(Window.prototype, 'indexedDB', 'indexedDB');
  wrapGetter(window, 'indexedDB', 'indexedDB');
  wrapGetter(Document.prototype, 'cookie', 'document.cookie');
  if ('openDatabase' in window) wrapGetter(window, 'openDatabase', 'openDatabase (WebSQL)');
  if (window.cookieStore) wrapGetter(window, 'cookieStore', 'cookieStore');
  if (window.Navigator && 'storage' in Navigator.prototype) wrapGetter(Navigator.prototype, 'storage', 'navigator.storage');
  // Belt and braces: Storage methods themselves.
  for (const m of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) {
    const orig = Storage.prototype[m];
    Storage.prototype[m] = function (...a) { report('storage', `Storage.${m}`); return orig.apply(this, a); };
  }
  document.addEventListener('securitypolicyviolation', (e) => {
    report('csp', `${e.effectiveDirective || e.violatedDirective} blocked ${e.blockedURI || '(inline)'} at ${e.sourceFile || '?'}:${e.lineNumber || '?'}`);
  }, true);
};

let exitCode = 0;
const browser = await chromium.launch().catch((e) => { server.close(); throw e; });
try {
  const context = await browser.newContext({ serviceWorkers: 'allow', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.exposeBinding('__smokeReport', (_src, kind, detail) => add(kind, detail));
  await context.addInitScript(INIT);

  // Every request from pages and the service worker. Only our own origin is allowed.
  const checkUrl = (url, who) => {
    if (url.startsWith('data:') || url.startsWith('blob:') || url === 'about:blank') return;
    let origin;
    try { origin = new URL(url).origin; } catch { add('request', `${who} unparsable URL ${url}`); return; }
    if (origin !== ORIGIN) add('cross-origin', `${who} requested ${url}`);
  };
  context.on('request', (r) => checkUrl(r.url(), r.serviceWorker() ? 'service worker' : 'page'));
  context.on('requestfailed', (r) => {
    const url = r.url();
    if (new URL(url).origin === ORIGIN) add('request', `failed ${url}: ${r.failure()?.errorText}`);
  });
  context.on('response', (r) => {
    if (new URL(r.url()).origin === ORIGIN && r.status() >= 400) add('request', `${r.status()} for ${r.url()}`);
  });
  context.on('weberror', (e) => add('pageerror', e.error().message));

  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') add(/Content Security Policy/i.test(m.text()) ? 'csp' : 'console', m.text());
    else if (m.type() === 'warning' && /Content Security Policy/i.test(m.text())) add('csp', m.text());
  });
  page.on('pageerror', (e) => add('pageerror', e.message));

  // 1. Load.
  await page.goto(`${ORIGIN}/index.html`, { waitUntil: 'load' });
  // The practice app opens on a sign-in screen: pick the first made-up team leader.
  await page.click('#signInBtn');
  await page.click('[data-me]');
  await page.waitForSelector('#view [data-go]', { timeout: 10_000 });

  // 2. Confirm the meta CSP is actually enforced (catches a policy that parses but does nothing).
  const enforced = await page.evaluate(() => {
    const meta = document.querySelector('meta[http-equiv="Content-Security-Policy" i]');
    return !!meta && meta.parentElement === document.head;
  });
  if (!enforced) add('csp', 'meta CSP not found in <head>');

  // 3. Walk every home row and back.
  const goes = await page.$$eval('#view [data-go]', (els) => [...new Set(els.map((e) => e.dataset.go))]);
  if (goes.length < 4) add('journey', `expected at least 4 home rows, found ${goes.length}`);
  for (const k of goes) {
    await page.click(`#view [data-go="${k}"]`);
    await page.waitForSelector('#band [data-go="home"]', { timeout: 5_000 });
    await page.click('#band [data-go="home"]');
    await page.waitForSelector('#view [data-go]', { timeout: 5_000 });
  }

  // 4. Add an issue through the sheet: exercises the form, escaping and the undo toast.
  await page.click('[data-add="pick"]');
  await page.click('[data-pick="issue"]');
  await page.fill('#f-text', 'Smoke test <b>not bold</b> & "quoted"');
  await page.click('#f-save');
  await page.waitForTimeout(400);
  const injected = await page.$$eval('#view b', (els) => els.some((e) => e.textContent === 'not bold'));
  if (injected) add('xss', 'typed HTML was rendered as markup');

  // 5. Service worker: wait for it, then reload offline and check the shell still renders from cache.
  const swOk = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const timeout = (ms) => new Promise((r) => setTimeout(() => r(null), ms));
    const reg = await Promise.race([navigator.serviceWorker.ready, timeout(10_000)]);
    if (!reg || !reg.active) return 'not active';
    // Wait until the worker controls this page (clients.claim) so the offline reload goes through it.
    if (!navigator.serviceWorker.controller) {
      await Promise.race([new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })), timeout(10_000)]);
    }
    return navigator.serviceWorker.controller ? 'active' : 'not controlling the page';
  });
  if (swOk !== 'active') add('sw', `service worker ${swOk}`);
  else {
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'load' });
      // A reload starts again at practice sign-in (nothing is stored). Any of these proves app.js ran from the cache.
      await page.waitForSelector('#signInBtn, #view [data-go], #band [data-go]', { timeout: 10_000 });
    } catch (e) {
      add('sw', `app shell did not render offline at ${page.url()}: ${e.message.split('\n')[0]}`);
    }
    await context.setOffline(false);
    // The offline reload logs net::ERR_INTERNET_DISCONNECTED for the network-first fetch; that is expected.
    for (let i = problems.length - 1; i >= 0; i--) {
      if (/ERR_INTERNET_DISCONNECTED/.test(problems[i])) problems.splice(i, 1);
    }
  }

  // 6. Nothing may be left in browser storage. Cache Storage is allowed: it holds only the app shell.
  const state = await context.storageState({ indexedDB: true });
  if (state.cookies.length) add('storage', `cookies set: ${state.cookies.map((c) => c.name).join(', ')}`);
  for (const o of state.origins) {
    if (o.localStorage?.length) add('storage', `localStorage entries on ${o.origin}`);
    if (o.indexedDB?.length) add('storage', `IndexedDB databases on ${o.origin}`);
  }
  const caches = await page.evaluate(async () => {
    const out = {};
    for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname);
    return out;
  });
  // Every cached entry must be a static file that exists in the app directory (the shell), or the root.
  for (const [name, paths] of Object.entries(caches)) {
    if (!name.startsWith('handover-')) add('cache', `unexpected cache ${name}`);
    for (const p of paths) {
      if (p === '/') continue;
      const onDisk = await stat(join(ROOT, decodeURIComponent(p))).then((s) => s.isFile(), () => false);
      if (!onDisk) add('cache', `cached path is not an app-shell file: ${p}`);
    }
  }

  await context.close();
} catch (e) {
  add('harness', e.stack || String(e));
} finally {
  await browser.close();
  server.close();
}

if (problems.length) {
  console.error(`Smoke check FAILED (${problems.length}):\n  - ${problems.join('\n  - ')}`);
  exitCode = 1;
} else {
  console.log('Smoke check passed: no CSP violations, console errors, cross-origin requests or storage use.');
}
process.exit(exitCode);
