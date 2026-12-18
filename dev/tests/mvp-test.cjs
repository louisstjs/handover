const { chromium } = require('playwright');
const U = process.env.APP_URL || 'http://127.0.0.1:8792/';
const RM = process.env.RM === '1';
const HOLD = RM ? 100 : 1000;
const out = require('node:path').join(process.env.SHOTS_DIR || require('node:os').tmpdir(), 'handover-shots') + '/';
let fails = 0;
const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' | ' + extra : '')); if (!cond) fails++; };
const txt = (p, s) => p.textContent(s);
/* Practice sign-in: pick a made-up person (Priya S, team leader, 2nd floor Linens unless told otherwise) */
const signIn = async (pg, id = 'p1') => { await pg.click('#signInBtn'); await pg.waitForTimeout(350); await pg.click(`[data-me="${id}"]`); await pg.waitForTimeout(350); };
(async () => {
  const b = await chromium.launch();
  /* Pin the clock: the service lead depends on the hour. 1:30pm is Ade B on the 2nd floor. */
  const at = (h, m) => { const t = new Date(); t.setHours(h, m, 0, 0); return t; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: RM ? 'reduce' : 'no-preference' });
  await ctx.clock.setFixedTime(at(13, 30));
  const p = await ctx.newPage();
  const errs = [], foreign = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('request', (r) => { if (!r.url().startsWith(U)) foreign.push(r.url()); });
  await p.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI)));
  await p.goto(U); await p.waitForTimeout(800);
  ok('landmarks: banner and screen inside one main, actions in a named region', await p.evaluate(() => {
    const m = document.querySelectorAll('main'), v = document.getElementById('view'), d = document.getElementById('dock');
    return m.length === 1 && m[0].contains(document.querySelector('.app > main > .practice')) && m[0].contains(v) && v.tagName === 'DIV' && d.getAttribute('role') === 'region' && d.getAttribute('aria-label') === 'Actions';
  }));
  ok('not framed: the app shows', await p.evaluate(() => !document.documentElement.hidden && getComputedStyle(document.documentElement).display !== 'none'));
  ok('starts at practice sign-in', (await txt(p, 'h1')) === 'Handover' && (await txt(p, '#signInBtn')) === 'Sign in (practice)' && (await p.textContent('.view')).includes('In the real app you’ll sign in with your work account.'));
  await p.click('#signInBtn'); await p.waitForTimeout(350);
  ok('sign-in sheet lists only team leaders and managers, and asks for nothing typed', (await txt(p, '#sheetTitle')) === 'Who are you today?' && (await p.$$('[data-me]')).length === 6 && (await p.$$('#sheet input, #sheet textarea')).length === 0);
  await p.click('[data-me="p1"]'); await p.waitForTimeout(350);
  // home
  ok('home title shows floor and team', (await txt(p, 'h1')) === '2nd floor · Linens');
  ok('safety checks take the red card first thing', (await txt(p, '.row.urgent.safety b')) === 'Safety checks not done' && (await p.$$('.row.urgent')).length === 1);
  ok('urgent issues stay visible in red on the Floor issues row', (await txt(p, '.row.hot[data-go="issues"] small')) === '2 need action now · 4 open', await txt(p, '[data-go="issues"] small'));
  ok('service lead row names a team leader or manager', (await txt(p, '#leadBtn b')) === 'Service lead until 2pm: Ade B' , await txt(p, '#leadBtn b'));
  ok('four section rows while the checks are due (Safety checks is the card above)', (await p.$$('.view > .list:not(.minor) > li')).length === 4);
  ok('CSP is the approved policy with blob: added to img-src only', (await p.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content')) === "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; manifest-src 'self'; worker-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'");
  ok('home To do line', (await p.textContent('[data-go="todo"] small')) === '4 jobs left · 2 done');
  ok('one filled button on home', (await p.$$('.btn.primary')).length === 1);
  ok('practice line once on screen', (await p.$$('body > .app .practice')).length === 1);
  ok('install hint hidden on non-iPhone browser', !(await p.isVisible('#install')));
  ok('font is Cabin', await p.evaluate(async () => { await document.fonts.ready; return document.fonts.check('17px Cabin'); }));
  ok('dots coloured', (await p.$eval('.minor .dot', (e) => getComputedStyle(e).backgroundColor)) !== 'rgba(0, 0, 0, 0)');
  ok('closed sheet is hidden and inert', await p.evaluate(() => { const s = document.getElementById('sheet'); return s.inert && getComputedStyle(s).visibility === 'hidden'; }));
  await p.screenshot({ path: out + 'n1-home.png' });
  // to do
  await p.click('[data-go="todo"]'); await p.waitForTimeout(300);
  ok('To do screen', (await txt(p, 'h1')) === 'To do' && (await txt(p, '.progress b')) === '2 of 6 done');
  ok('focus moves to title', await p.evaluate(() => document.activeElement.id === 'title'));
  await p.screenshot({ path: out + 'n2-todo.png' });
  await p.click('[data-done="t1"]'); await p.waitForTimeout(HOLD); ok('tick job', (await txt(p, '.progress b')) === '3 of 6 done');
  ok('undo visible on change toast', await p.isVisible('#undoBtn'));
  await p.click('#undoBtn'); await p.waitForTimeout(200);
  ok('undo restores', (await txt(p, '.progress b')) === '2 of 6 done');
  ok('undo hidden on "Undone." toast', !(await p.isVisible('#undoBtn')));
  ok('still on To do after undo', (await txt(p, 'h1')) === 'To do');
  await p.waitForTimeout(400); await p.click('#doneGrp summary'); await p.click('[data-undone="t5"]'); await p.waitForTimeout(200);
  ok('done group stays open and undo-done works', (await p.$eval('#doneGrp', (e) => e.open)) && (await txt(p, '.progress b')) === '1 of 6 done', (await p.$eval('#doneGrp', (e) => e.open)) + ' ' + (await txt(p, '.progress b')));
  // add job from section
  await p.click('#dock [data-add="job"]'); await p.waitForTimeout(400);
  await p.click('#f-save'); ok('empty error', await p.isVisible('#f-err'));
  await p.fill('#f-text', 'Cover for someone off sick'); await p.click('#f-save');
  ok('health warning', await p.isVisible('#f-warn'));
  ok('warning announced', (await txt(p, '#f-live')).startsWith('This may be health'));
  await p.fill('#f-text', '<img src=x onerror=alert(1)> restock bay 2'); await p.click('#f-save'); await p.waitForTimeout(400);
  ok('typed HTML shown as text', await p.evaluate(() => !document.querySelector('.view img') && document.querySelector('.view').textContent.includes('<img')));
  ok('sheet body cleared after close', await p.evaluate(() => new Promise((r) => setTimeout(() => r(document.getElementById('sheetBody').innerHTML === ''), 400))));
  // back to home with the back button (browser history)
  await p.goBack(); await p.waitForTimeout(300);
  ok('back returns Home', (await txt(p, 'h1')) === '2nd floor · Linens');
  // add picker -> issue
  await p.click('#dock [data-add="pick"]'); await p.waitForTimeout(400);
  await p.screenshot({ path: out + 'n3-add.png' });
  await p.click('[data-pick="issue"]'); await p.waitForTimeout(400);
  await p.click('[data-type="recall"]'); await p.click('[data-sev="High"]'); await p.click('[data-where="2"]');
  await p.fill('#f-text', 'Kettle batch 22, off sale'); await p.click('#f-save'); await p.waitForTimeout(400);
  ok('issue added and Floor issues opened', (await txt(p, 'h1')) === 'Floor issues' && (await p.textContent('.view')).includes('Kettle batch 22'));
  ok('new high recall is urgent with chosen place', await p.evaluate(() => [...document.querySelectorAll('.issue.urgent')].some((li) => li.textContent.includes('Kettle') && li.textContent.includes('Fitting rooms'))));
  await p.screenshot({ path: out + 'n4-issues.png' });
  // who's in
  await p.click('.back'); await p.waitForTimeout(300); await p.click('[data-go="who"]'); await p.waitForTimeout(300);
  await p.click('[data-out="p2"]'); ok('mark out', (await p.getAttribute('[data-out="p2"]', 'aria-pressed')) === 'true');
  await p.screenshot({ path: out + 'n5-who.png' });
  await p.click('.back'); await p.waitForTimeout(300);
  ok('home Who line updated', (await p.textContent('[data-go="who"] small')) === '3 of 5 in');
  // filter: quick taps + cancel race
  await p.click('#changeBtn'); await p.waitForTimeout(300);
  await p.click('[data-floor="1"]'); await p.click('[data-team="Haberdashery"]'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok('cancel within pause keeps old filter', (await txt(p, 'h1')) === '2nd floor · Linens');
  await p.click('#changeBtn'); await p.waitForTimeout(300);
  await p.click('[data-floor="1"]'); await p.click('[data-team="Haberdashery"]'); await p.waitForTimeout(600);
  ok('filter applies', (await txt(p, 'h1')) === '1st floor · Haberdashery');
  await p.click('[data-go="who"]'); await p.waitForTimeout(300);
  ok('other floor: status shown as a word, no switch', !(await p.$('[data-in="p8"]')) && (await txt(p, '.row .state')) === 'In' && (await p.textContent('.view')).includes('You can only mark people on the 2nd floor.'));
  await p.goBack(); await p.waitForTimeout(300);
  // job under All teams keeps no team
  await p.click('#changeBtn'); await p.waitForTimeout(300); await p.click('[data-team=""]'); await p.waitForTimeout(600);
  await p.click('#dock [data-add="pick"]'); await p.waitForTimeout(300); await p.click('[data-pick="job"]'); await p.waitForTimeout(300);
  await p.fill('#f-text', 'Floor-wide job'); await p.click('#f-save'); await p.waitForTimeout(300);
  await p.goBack(); await p.waitForTimeout(200); await p.click('#changeBtn'); await p.waitForTimeout(300); await p.click('[data-team="Nursery"]'); await p.waitForTimeout(600);
  await p.click('[data-go="todo"]'); await p.waitForTimeout(200);
  ok('All-teams job shows for every team on that floor', (await p.textContent('.view')).includes('Floor-wide job'));
  await p.goBack(); await p.waitForTimeout(200);
  // colour + hand over
  await p.click('#meBtn'); await p.waitForTimeout(300); await p.click('[data-c="#db2777"]'); await p.click('#f-save'); await p.waitForTimeout(300);
  ok('colour updated', (await p.$eval('.minor .dot', (e) => getComputedStyle(e).backgroundColor)) === 'rgb(219, 39, 119)');
  await p.click('#handBtn'); await p.waitForTimeout(400);
  ok('toast hidden while sheet open', !(await p.isVisible('#toast')));
  await p.screenshot({ path: out + 'n6-summary.png' });
  await p.click('#f-save'); await p.waitForTimeout(300);
  ok('handed over toast without Undo', (await txt(p, '#toastText')).startsWith('Handed over') && !(await p.isVisible('#undoBtn')));
  ok('no storage', await p.evaluate(async () => localStorage.length === 0 && sessionStorage.length === 0 && document.cookie === '' && (await indexedDB.databases()).length === 0));
  // service worker + offline
  await p.evaluate(() => navigator.serviceWorker.ready);
  const cached = await p.evaluate(async () => (await caches.keys()).join(',') + ' :: ' + (await (await caches.open('handover-v9')).keys()).map((r) => new URL(r.url).pathname).join(','));
  ok('cache holds only app files', !cached.includes('?') && cached.startsWith('handover-v9 ::') && !cached.includes('blob') && cached.includes('/app.js'), cached);
  await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(800);
  ok('opens offline (at sign-in)', (await txt(p, 'h1')) === 'Handover');
  const appErrs = errs.slice();
  const n0 = await p.evaluate(() => (window.__csp || []).length);
  ok('no CSP violations from the app itself', n0 === 0, JSON.stringify(await p.evaluate(() => window.__csp || [])));
  ok('page cannot make network requests (connect-src none)', await p.evaluate(async () => { try { await fetch('index.html'); return false; } catch { return true; } }));
  ok('offline: missing file is an error, not the page', (await p.evaluate(async () => { const i = new Image(); i.src = 'nope.png'; return new Promise((r) => { i.onload = () => r(false); i.onerror = () => r(true); }); })));
  await ctx.setOffline(false);
  ok('no requests to other sites', foreign.length === 0, foreign.join(','));
  ok('no errors from the app (before deliberate probes)', appErrs.length === 0, JSON.stringify(appErrs));
  // second-review fixes
  const rc = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: RM ? 'reduce' : 'no-preference' });
  await rc.clock.setFixedTime(at(13, 30));
  const r = await rc.newPage();
  const rErr = []; r.on('pageerror', (e) => rErr.push(e.message));
  await r.goto(U); await r.waitForTimeout(400); await signIn(r);
  await r.click('#dock [data-add="pick"]'); await r.waitForTimeout(300);
  await r.goBack(); await r.waitForTimeout(400);
  ok('Back closes an open sheet and stays in the app', !(await r.evaluate(() => document.getElementById('sheet').classList.contains('on'))) && r.url() === U && (await txt(r, 'h1')) === '2nd floor · Linens');
  await r.click('[data-go="who"]'); await r.waitForTimeout(300);
  ok('the browser tab names the screen', (await r.title()) === 'Who’s in · Handover');
  ok('Who\'s in labels you', (await r.textContent('.view')).includes('Priya S (you)'));
  await r.focus('[data-out="p3"]'); await r.keyboard.press('Enter'); await r.waitForTimeout(HOLD);
  ok('focus stays on the pressed In/Out button', await r.evaluate(() => document.activeElement.matches('[data-out="p3"]')));
  await r.goBack(); await r.waitForTimeout(300); await r.click('[data-go="todo"]'); await r.waitForTimeout(300);
  await r.focus('[data-done="t1"]'); await r.keyboard.press('Enter'); await r.waitForTimeout(HOLD);
  ok('focus lands on the title when the button is gone', await r.evaluate(() => document.activeElement.id === 'title'));
  await r.waitForTimeout(500); await r.click('[data-done="t2"]'); await r.click('[data-done="t3"]', { force: true }).catch(() => {}); await r.waitForTimeout(HOLD);
  ok('quick second tap ignored', (await txt(r, '.progress b')) === '4 of 6 done', await txt(r, '.progress b'));
  await r.reload(); await r.waitForTimeout(500);
  ok('reload starts again at sign-in (nothing is kept)', (await txt(r, 'h1')) === 'Handover');
  await signIn(r);
  ok('signing in goes Home', (await txt(r, 'h1')) === '2nd floor · Linens');
  await r.goBack(); await r.waitForTimeout(300);
  ok('Back from Home after sign-in does not return to sign-in', (await txt(r, 'h1')) === '2nd floor · Linens');
  await r.click('#resetBtn'); await r.waitForTimeout(200); await r.click('#undoBtn'); await r.waitForTimeout(200);
  ok('reset can be undone', (await txt(r, 'h1')) === '2nd floor · Linens' && (await r.textContent('[data-go="todo"] small')) === '4 jobs left · 2 done');
  await r.click('#resetBtn'); await r.waitForTimeout(200); await r.click('[data-go="todo"]'); await r.waitForTimeout(300); await r.click('#undoBtn'); await r.waitForTimeout(200);
  ok('Undo of Reset keeps you on the screen you are on, in step with Back', (await txt(r, 'h1')) === 'To do' && (await r.evaluate(() => history.state.view)) === 'todo');
  await r.goBack(); await r.waitForTimeout(300);
  ok('and one Back then returns Home with the data put back', (await txt(r, 'h1')) === '2nd floor · Linens' && (await r.textContent('[data-go="todo"] small')) === '4 jobs left · 2 done');
  await r.click('#dock [data-add="pick"]'); await r.waitForTimeout(300); await r.click('[data-pick="issue"]'); await r.waitForTimeout(300);
  await r.click('[data-sev="Low"]'); await r.click('[data-type="recall"]');
  ok('chosen urgency kept when type changes', (await r.getAttribute('[data-sev="Low"]', 'aria-pressed')) === 'true');
  ok('the text box takes at most 500 characters', (await r.getAttribute('#f-text', 'maxlength')) === '500');
  ok('option groups are named by their labels, and the tick is not read out', (await r.getByRole('group', { name: 'How urgent?' }).getByRole('button', { name: 'Low', exact: true, pressed: true }).count()) === 1 && (await r.getByRole('group', { name: 'What kind?' }).getByRole('button').count()) === 5 && (await r.getByRole('group', { name: 'Where?' }).count()) === 1);
  await r.click('#f-save'); await r.waitForTimeout(100);
  ok('an empty save marks the text box invalid and ties the error to it', (await r.getAttribute('#f-text', 'aria-invalid')) === 'true' && (await r.getAttribute('#f-text', 'aria-describedby')) === 'f-prompt f-err');
  await r.fill('#f-text', 'x');
  ok('typing clears the error from the text box', (await r.getAttribute('#f-text', 'aria-invalid')) === null && (await r.getAttribute('#f-text', 'aria-describedby')) === 'f-prompt');
  await r.fill('#f-text', 'off sick'); await r.click('#f-save');
  ok('the health warning is tied to the text box', (await r.getAttribute('#f-text', 'aria-describedby')) === 'f-prompt f-warn');
  await r.fill('#f-text', 'Box left on stairs');
  ok('editing clears the health warning', !(await r.isVisible('#f-warn')));
  await r.click('#f-save'); await r.waitForTimeout(400);
  ok('save from Home picker opens Floor issues', (await txt(r, 'h1')) === 'Floor issues');
  await r.goBack(); await r.waitForTimeout(300);
  ok('one Back from there returns Home', (await txt(r, 'h1')) === '2nd floor · Linens');
  await r.click('#handBtn'); await r.waitForTimeout(300);
  ok('Hand over sheet focuses its title, not the Hand over button', await r.evaluate(() => document.activeElement.id === 'sheetTitle'));
  await r.keyboard.press('Escape'); await r.waitForTimeout(300);
  ok('focus returns to Hand over after closing', await r.evaluate(() => document.activeElement.id === 'handBtn'));
  await r.click('#leadBtn'); await r.waitForTimeout(300);
  ok('service lead row opens the rota', (await txt(r, '#sheetTitle')) === 'Service lead today' && (await r.$$('.rota li')).length === 15);
  await r.keyboard.press('Escape'); await r.waitForTimeout(300);
  ok('focus returns to the service lead row', await r.evaluate(() => document.activeElement.id === 'leadBtn'));
  await r.click('#signOutBtn'); await r.waitForTimeout(300);
  ok('Sign out returns to sign-in without Undo', (await txt(r, 'h1')) === 'Handover' && !(await r.isVisible('#undoBtn')));
  await signIn(r, 'p5');
  ok('a team manager starts on All teams with fresh data', (await txt(r, 'h1')) === '2nd floor · All teams' && (await r.textContent('#meBtn small')) === 'Ade B · Team manager');
  ok('no errors in second-review checks', rErr.length === 0, JSON.stringify(rErr));
  // iPhone browser tab: hint shows; installed: hidden
  /* Service lead at other hours: you, and nobody */
  for (const [h, line, small, urgentEnd] of [[14, 'Service lead until 3pm: Priya S (you)', 'Others tell you first. Tap for the rota.', 'You are the service lead.'], [23, 'No service lead now', 'Next lead from 7am. Tap for the rota.', 'Cookshop and Linens']]) {
    const lc = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: RM ? 'reduce' : 'no-preference' }); await lc.clock.setFixedTime(at(h, 30));
    const l = await lc.newPage(); await l.goto(U); await l.waitForTimeout(300); await signIn(l);
    ok(`service lead at ${h}:30`, (await txt(l, '#leadBtn b')) === line && (await txt(l, '#leadBtn small')) === small  && urgentEnd, await txt(l, '#leadBtn'));
    await lc.close();
  }
  const lc = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: RM ? 'reduce' : 'no-preference' }); await lc.clock.setFixedTime(at(21, 30));
  const l9 = await lc.newPage(); await l9.goto(U); await l9.waitForTimeout(300); await signIn(l9); await l9.click('#leadBtn'); await l9.waitForTimeout(400);
  ok('late hour: Now row visible above the pinned Close bar, page behind not scrolled', await l9.evaluate(() => { const n = document.querySelector('.rota .now').getBoundingClientRect(); const bar = document.querySelector('#sheet .actions').getBoundingClientRect(); return n.bottom <= bar.top + 1 && n.top >= 0 && window.scrollY === 0; }));
  await lc.close();
  /* Left open overnight: yesterday's messages, done jobs and board file are not shown the next day */
  {
    const nc = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: RM ? 'reduce' : 'no-preference' }); await nc.clock.setFixedTime(at(23, 30));
    const n = await nc.newPage(); await n.goto(U); await n.waitForTimeout(300); await signIn(n);
    await n.click('[data-go="board"]'); await n.waitForTimeout(300);
    const dot = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8DwnwEIGBkZGBgYAAA3BQIA7MJ3AAAAAElFTkSuQmCC', 'base64');
    await n.setInputFiles('#boardFile', { name: 'board.png', mimeType: 'image/png', buffer: dot }); await n.waitForTimeout(300);
    ok('overnight: board added late in the day', !!(await n.$('#boardImg')));
    await n.click('[data-go="home"]'); await n.waitForTimeout(300);
    const tomorrow = at(0, 30); tomorrow.setDate(tomorrow.getDate() + 1); await nc.clock.setFixedTime(tomorrow);
    await n.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await n.waitForTimeout(300);
    ok('overnight: next day shows no old messages or done jobs', (await txt(n, '[data-go="board"] small')) === 'No messages yet' && (await txt(n, '[data-go="todo"] small')) === '4 jobs left · 0 done', await txt(n, '[data-go="todo"] small'));
    ok('overnight: yesterday\'s board file is gone and its URL freed', await n.evaluate(() => S.uploads.length === 0 && fileUrls.size === 0));
    await nc.close();
  }
  /* Focus is never hidden under the toast (WCAG 2.4.11): Safety checks at 320 wide, marked by keyboard */
  {
    const tc = await b.newContext({ viewport: { width: 320, height: 640 }, reducedMotion: RM ? 'reduce' : 'no-preference' }); await tc.clock.setFixedTime(at(13, 30));
    const t = await tc.newPage(); await t.goto(U); await t.waitForTimeout(300); await signIn(t);
    await t.click('[data-go="safety"]'); await t.waitForTimeout(400);
    await t.focus('[data-ok="walk:walkways"]'); await t.keyboard.press('Enter'); await t.waitForTimeout(400);
    ok('screen readers hear that Undo is there', (await txt(t, '#toastText')) === 'Walkways clear: OK.' && (await txt(t, '#toast [role="status"]')) === 'Walkways clear: OK. Undo available.');
    const covered = [];
    for (let n = 0; n < 8; n++) {
      await t.keyboard.press('Tab'); await t.waitForTimeout(150);
      covered.push(await t.evaluate(() => {
        const toast = document.getElementById('toast');
        if (!toast.classList.contains('on')) return -1;
        const a = document.activeElement.getBoundingClientRect(), r = toast.getBoundingClientRect();
        const w = Math.max(0, Math.min(a.right, r.right) - Math.max(a.left, r.left)), h = Math.max(0, Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top));
        return Math.round((100 * w * h) / (a.width * a.height));
      }));
    }
    ok('the toast never covers the focused control (percent covered per Tab)', covered.every((x) => x === 0), covered.join(','));
    await t.click('#undoBtn'); await t.waitForTimeout(300);
    ok('"Undone." says nothing about Undo', (await txt(t, '#toast [role="status"]')) === 'Undone.');
    await tc.close();
  }
  /* Windows high contrast (forced colours): controls keep borders, the chosen option shows, swatches keep their colour */
  {
    const hc = await b.newContext({ viewport: { width: 390, height: 844 }, forcedColors: 'active', reducedMotion: RM ? 'reduce' : 'no-preference' }); await hc.clock.setFixedTime(at(13, 30));
    const h = await hc.newPage(); await h.goto(U); await h.waitForTimeout(300); await signIn(h);
    await h.click('#meBtn'); await h.waitForTimeout(400);
    ok('forced colours: buttons get a real border', await h.evaluate(() => getComputedStyle(document.querySelector('#sheet .btn')).borderTopStyle === 'solid' && getComputedStyle(document.querySelector('#sheet .btn')).borderTopWidth === '2px'));
    ok('forced colours: colour swatches stay visible in their colours, in a group named Colours', (await h.getByRole('group', { name: 'Colours' }).count()) === 1 && (await h.evaluate(() => { const sw = document.querySelector('.swatch[aria-label="Blue"]'); return getComputedStyle(sw).forcedColorAdjust === 'none' && getComputedStyle(sw).backgroundColor === 'rgb(37, 99, 235)'; })));
    await h.keyboard.press('Escape'); await h.waitForTimeout(300); await h.click('[data-go="who"]'); await h.waitForTimeout(400);
    ok('forced colours: the chosen In/Out shows as Highlight', await h.evaluate(() => { const on = document.querySelector('.seg button[aria-pressed="true"]'), off = document.querySelector('.seg button[aria-pressed="false"]'); return getComputedStyle(on).forcedColorAdjust === 'none' && getComputedStyle(on).backgroundColor !== getComputedStyle(off).backgroundColor; }));
    await hc.close();
  }
  /* Framed by another site: Pages can't send frame-ancestors, so the app hides itself and takes no clicks */
  {
    const fc = await b.newContext({ viewport: { width: 390, height: 844 } });
    const f = await fc.newPage(); await f.setContent(`<iframe src="${U}" width="390" height="700"></iframe>`); await f.waitForTimeout(800);
    const fr = f.frames().find((x) => x.url().startsWith(U));
    ok('framed by another page: the app hides itself and takes no clicks', !!fr && (await fr.evaluate(() => document.documentElement.hidden && getComputedStyle(document.documentElement).display === 'none' && document.elementFromPoint(100, 100) === null)));
    await fc.close();
  }
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: RM ? 'reduce' : 'no-preference' });
  const s1 = await c2.newPage(); await s1.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: false }));
  await s1.goto(U); await s1.waitForTimeout(400); ok('hint shows in iPhone Safari tab', await s1.isVisible('#install'));
  await s1.screenshot({ path: out + 'n0-safari.png' });
  const s2 = await c2.newPage(); await s2.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await s2.goto(U); await s2.waitForTimeout(400); ok('hint hidden when installed', !(await s2.isVisible('#install')));
  for (const w of [320, 768]) { const q = await (await b.newContext({ viewport: { width: w, height: 700 }, reducedMotion: RM ? 'reduce' : 'no-preference' })).newPage(); await q.goto(U); await q.waitForTimeout(300); ok(`no sideways scroll at ${w}px`, (await q.evaluate(() => document.documentElement.scrollWidth)) <= w); }
  // ---------- Safety checks and Bridge board upload (compliance branch) ----------
  {
    const shots = require('node:path').join(process.env.SHOTS_DIR || require('node:os').tmpdir(), 'handover-shots') + '/';
    /* Made-up board picture and a tiny PDF, made before the test page so that page stays in front */
    const png = await (async () => { const q = await (await b.newContext({ viewport: { width: 800, height: 600 } })).newPage(); await q.setContent('<body style="margin:0;background:#f4f4f2;font:28px sans-serif;padding:32px;color:#222"><div style="border:6px solid #999;height:520px;padding:24px;background:#fff"><b>Bridge board · 2nd floor</b><p>Winter bedding event today</p><p>Delivery 11:00, two to dock</p><p>Fire door check 2pm</p><p>Sales focus: duvets, towels</p></div></body>'); const buf = await q.screenshot({ type: 'png' }); await q.context().close(); return buf; })();
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 144]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
    const cc = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: RM ? 'reduce' : 'no-preference' });
    await cc.clock.setFixedTime(at(13, 30));
    const c = await cc.newPage();
    const cErr = [], cForeign = [];
    c.on('pageerror', (e) => cErr.push(e.message));
    c.on('console', (m) => m.type() === 'error' && cErr.push(m.text()));
    c.on('request', (r) => { if (!r.url().startsWith(U) && !r.url().startsWith('blob:' + U)) cForeign.push(r.url()); });
    await c.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI));
      /* Record every object URL made and revoked */
      window.__made = []; window.__revoked = [];
      const mk = URL.createObjectURL.bind(URL), rv = URL.revokeObjectURL.bind(URL);
      URL.createObjectURL = (o) => { const u = mk(o); window.__made.push(u); return u; };
      URL.revokeObjectURL = (u) => { window.__revoked.push(u); rv(u); };
    });
    const T = (s) => c.textContent(s);
    const W = RM ? 150 : 450;
    const shot = async (name, full = false) => { await c.waitForTimeout(RM ? 300 : 700); await c.screenshot({ path: shots + name + (RM ? '-rm' : '') + '.png', fullPage: full }); };
    await c.goto(U); await c.waitForTimeout(400); await signIn(c);
    // Home status
    ok('C home: Safety checks row says not done today', (await T('[data-go="safety"] b')) === 'Safety checks not done' && (await T('[data-go="safety"] small')) === 'Safety walk: 5 checks leftFire checks: 5 checks leftDo these first thing.', await T('[data-go="safety"] small'));
    ok('C prefilled problem words never set off the health warning', await c.evaluate(() => [...CHECKS.walk.items, ...CHECKS.fire.items, ALARM].every((x) => !HEALTH.test(x.problem) && !HEALTH.test(x.t))));
    await c.evaluate(() => { document.getElementById('toast').classList.remove('on'); document.querySelector('[data-go="safety"]').scrollIntoView({ block: 'center' }); }); await shot('c1-home');
    await c.evaluate(() => window.scrollTo(0, 0));
    await c.click('[data-go="safety"]'); await c.waitForTimeout(300);
    ok('C Safety checks screen with walk and fire lists', (await T('h1')) === 'Safety checks' && (await c.$$('[data-ok^="walk:"]')).length === 5 && (await c.$$('[data-ok^="fire:"]')).length === 4 && (await c.$$('[data-ok="alarm:alarm"]')).length === 1);
    ok('C both lists start not done', (await c.$$eval('.status b', (els) => els.map((e) => e.textContent))).join('|') === 'Not done today|Not done today');
    ok('C no names shown before anything is completed (no per-person tallies)', !(await T('.view')).includes('Priya'));
    await shot('c2-safety-start');
    await c.click('[data-finish="walk"]'); await c.waitForTimeout(100);
    ok('C Walk done with nothing marked asks for the rest, plainly', (await T('.finish .err')) === 'Mark the 5 checks still left first.');
    await c.click('[data-ok="walk:walkways"]'); await c.waitForTimeout(100);
    ok('C OK marks the check and clears the nudge', (await c.getAttribute('[data-ok="walk:walkways"]', 'aria-pressed')) === 'true' && !(await c.$('.finish .err')) && (await T('#toastText')) === 'Walkways clear: OK.');
    ok('C focus stays on the pressed OK', await c.evaluate(() => document.activeElement.matches('[data-ok="walk:walkways"]')));
    await c.click('#undoBtn'); await c.waitForTimeout(100);
    ok('C undo takes the OK back', (await c.getAttribute('[data-ok="walk:walkways"]', 'aria-pressed')) === 'false');
    for (const k of ['walkways', 'cables', 'spills', 'stock']) { await c.click(`[data-ok="walk:${k}"]`); await c.waitForTimeout(60); }
    // Problem -> Cancel leaves it unmarked
    const nIssues = (await c.evaluate(() => S.issues.length));
    await c.click('[data-problem="walk:lights"]'); await c.waitForTimeout(400);
    ok('C Problem opens Add issue, filled in: Hazard, place from the walk, words', (await T('#sheetTitle')) === 'Add an issue' && (await c.getAttribute('[data-type="hazard"]', 'aria-pressed')) === 'true' && (await c.getAttribute('[data-where="0"]', 'aria-pressed')) === 'true' && (await T('[data-where="0"]')) === 'Shop floor' && (await c.inputValue('#f-text')) === 'Lights not working' && (await c.getAttribute('[data-sev="High"]', 'aria-pressed')) === 'true');
    ok('C problem sheet says it is for the whole floor', (await T('#sheetBody .help')).includes('whole 2nd floor'));
    await shot('c3-problem-sheet');
    await c.click('#sheet [data-close]'); await c.waitForTimeout(400);
    ok('C Cancel leaves the check unmarked and adds nothing', (await c.getAttribute('[data-problem="walk:lights"]', 'aria-pressed')) === 'false' && (await c.evaluate(() => S.issues.length)) === nIssues && (await T('h1')) === 'Safety checks');
    // Problem -> Save
    await c.click('[data-problem="walk:lights"]'); await c.waitForTimeout(400); await c.click('#f-save'); await c.waitForTimeout(450);
    ok('C saving returns to Safety checks with the check marked Problem', (await T('h1')) === 'Safety checks' && (await c.getAttribute('[data-problem="walk:lights"]', 'aria-pressed')) === 'true' && (await c.evaluate(() => document.querySelector('[data-problem="walk:lights"]').closest('li').textContent.includes('Problem: on Floor issues'))));
    ok('C the problem is an ordinary floor issue, for the whole floor', await c.evaluate(() => { const i = S.issues[0]; return i.type === 'hazard' && i.where === 'Shop floor' && i.text === 'Lights not working' && i.team === '' && i.floor === '2' && i.open && i.sev === 'High'; }) && (await c.evaluate(() => S.issues.length)) === nIssues + 1);
    ok('C one toast for both', (await T('#toastText')) === 'Problem added to Floor issues.');
    await shot('c4-safety-problem');
    await c.click('#undoBtn'); await c.waitForTimeout(150);
    ok('C one Undo takes back the issue and the mark', (await c.evaluate(() => S.issues.length)) === nIssues && (await c.getAttribute('[data-problem="walk:lights"]', 'aria-pressed')) === 'false');
    await c.waitForTimeout(W); await c.click('[data-problem="walk:lights"]'); await c.waitForTimeout(400); await c.click('#f-save'); await c.waitForTimeout(450);
    // Finish the walk
    await c.click('[data-finish="walk"]'); await c.waitForTimeout(150);
    ok('C Walk done shows the time and one completed-by name', (await c.$$eval('.status b', (e) => e[0].textContent)) === 'Walk done at 13:30' && (await c.$$eval('.status', (e) => e[0].textContent)).includes('Priya S') && (await c.$$eval('.status', (e) => e[0].textContent)).includes('Completed by') && (await T('#toastText')) === 'Safety walk done at 13:30.');
    ok('C a finished walk is shown, not changed', (await c.$$('[data-ok^="walk:"]')).length === 0 && !(await c.$('[data-finish="walk"]')));
    // Fire checks with the weekly alarm test
    for (const k of ['exits', 'doors', 'extinguishers', 'callpoints']) { await c.click(`[data-ok="fire:${k}"]`); await c.waitForTimeout(60); }
    await c.click('[data-finish="fire"]'); await c.waitForTimeout(100);
    ok('C fire checks need the weekly alarm test too', (await T('.finish .err')) === 'Mark the 1 check still left first.');
    await c.click('[data-problem="alarm:alarm"]'); await c.waitForTimeout(400);
    ok('C missed alarm test is filled in as an Inspection, Medium, whole floor', (await c.getAttribute('[data-type="inspection"]', 'aria-pressed')) === 'true' && (await c.getAttribute('[data-sev="Medium"]', 'aria-pressed')) === 'true' && (await T('[data-where="0"]')) === 'Whole floor' && (await c.inputValue('#f-text')) === 'Weekly fire alarm test not done');
    await c.click('[data-type="hazard"]'); await c.click('[data-type="inspection"]'); await c.click('#f-save'); await c.waitForTimeout(450);
    await c.click('[data-finish="fire"]'); await c.waitForTimeout(150);
    ok('C fire checks done', (await c.$$eval('.status b', (e) => e[1].textContent)) === 'Fire checks done at 13:30');
    await shot('c5-safety-done');
    await shot('c5-safety-done-full', true);
    await c.goBack(); await c.waitForTimeout(300);
    ok('C Home shows walk and fire checks done', (await T('[data-go="safety"] small')) === 'Walk done at 13:30Fire checks done at 13:30');
    ok('C the Lights problem now shows on the urgent line', (await T('.row.urgent b')) === '3 issues need action now');
    ok('C checks done: the red card is urgent issues again, naming the service lead', (await c.$$('.row.urgent.safety')).length === 0 && (await T('.row.urgent small')).endsWith('Tell Ade B, service lead.') && (await c.$$('.row.hot')).length === 0 && (await c.$$('.view > .list:not(.minor) > li')).length === 5, await T('.row.urgent small'));
    await c.evaluate(() => { document.getElementById('toast').classList.remove('on'); document.querySelector('[data-go="safety"]').scrollIntoView({ block: 'center' }); }); await shot('c10-home-done');
    await c.evaluate(() => window.scrollTo(0, 0));
    // Same floor, other team: same record. Other floor: shown, not changed.
    await c.click('#changeBtn'); await c.waitForTimeout(300); await c.click('[data-team="Cookshop"]'); await c.waitForTimeout(600);
    ok('C safety status is the floor’s: same for Cookshop', (await T('[data-go="safety"] small')) === 'Walk done at 13:30Fire checks done at 13:30');
    await c.click('#changeBtn'); await c.waitForTimeout(300); await c.click('[data-floor="1"]'); await c.click('[data-team="Haberdashery"]'); await c.waitForTimeout(600);
    ok('C another floor has its own status', (await T('[data-go="safety"] small')) === 'Walk done at 09:15Fire checks: 5 checks leftDo these first thing.' && (await c.$$('.row.urgent.safety')).length === 1);
    await c.click('[data-go="safety"]'); await c.waitForTimeout(300);
    ok('C another floor: no OK/Problem buttons, a plain note', (await c.$$('[data-ok], [data-problem], [data-finish]')).length === 0 && (await T('.view')).includes('You can only do checks for the 2nd floor.'));
    await c.goBack(); await c.waitForTimeout(300);
    await c.click('#changeBtn'); await c.waitForTimeout(300); await c.click('[data-floor="2"]'); await c.click('[data-team="Linens"]'); await c.waitForTimeout(600);
    await c.click('#handBtn'); await c.waitForTimeout(400);
    ok('C Hand over includes the safety status', (await T('#sheetBody')).includes('Walk done at 13:30') && (await T('#sheetBody')).includes('Fire checks done at 13:30'));
    await c.keyboard.press('Escape'); await c.waitForTimeout(350);

    // ---------- Bridge board upload ----------
    await c.click('[data-go="board"]'); await c.waitForTimeout(300);
    ok('C after sheets and screen changes, the screen is not left inert (taps reach it)', await c.evaluate(() => getComputedStyle(document.getElementById('view')).interactivity !== 'inert' && document.elementsFromPoint(200, document.getElementById('boardAdd').getBoundingClientRect().top + 10).some((e) => e.id === 'boardAdd')));
    ok('C Bridge board: Add today’s board and the standing line', (await T('#boardAdd')) === 'Add today’s board' && (await T('.upload .keep')).startsWith('Practice only: the file stays on this phone and is gone when you close the app.'));
    ok('C file input takes photos and PDFs, no forced camera', (await c.getAttribute('#boardFile', 'accept')) === 'image/*,application/pdf' && (await c.getAttribute('#boardFile', 'capture')) === null);
    ok('C still one filled button on the Bridge board screen', (await c.$$('.btn.primary')).length === 1);
    await shot('c6-board-empty');
    // too big, wrong type, empty
    await c.setInputFiles('#boardFile', { name: 'huge.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) }); await c.waitForTimeout(150);
    ok('C over 10 MB: plain message, nothing added', (await T('#boardErr')) === 'That file is 10.0 MB. The most it can be is 10 MB. Try a smaller photo or file.' && !!(await c.$('#boardAdd')) && (await c.evaluate(() => S.uploads.length)) === 0, await T('#boardErr'));
    await shot('c7-board-too-big');
    await c.setInputFiles('#boardFile', { name: 'page.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') }); await c.waitForTimeout(150);
    ok('C SVG or web page refused', (await T('#boardErr')) === 'Only a photo or a PDF can be added.' && (await c.evaluate(() => S.uploads.length)) === 0);
    // PNG
    await c.setInputFiles('#boardFile', { name: 'board.png', mimeType: 'image/png', buffer: png }); await c.waitForTimeout(300);
    const u1 = await c.getAttribute('#boardImg', 'src');
    ok('C photo shows as a preview from a blob: URL', !!u1 && u1.startsWith('blob:' + U) && (await c.evaluate(() => { const i = document.getElementById('boardImg'); return i.complete && i.naturalWidth > 0; })) && (await T('#toastText')) === 'Board added.' && !(await c.$('#boardErr')));
    ok('C preview is allowed by the CSP', (await c.evaluate(() => (window.__csp || []).length)) === 0, JSON.stringify(await c.evaluate(() => window.__csp)));
    await shot('c8-board-photo');
    // Replace with a PDF whose name holds HTML
    const nm = 'Board <img src=x onerror=alert(1)>.pdf';
    await c.setInputFiles('#boardFile', { name: nm, mimeType: 'application/pdf', buffer: pdf }); await c.waitForTimeout(300);
    ok('C PDF shows as a row with name, size and Open, never inline', (await T('.file b')) === nm && (await T('.file small')) === 'PDF · 1 KB' && !(await c.$('.upload img, .upload iframe, .upload embed, .upload object')) && (await T('#toastText')) === 'Board replaced.');
    ok('C Replace revoked the photo URL', await c.evaluate((u) => window.__revoked.includes(u), u1));
    await shot('c9-board-pdf');
    /* Headless Chromium has no PDF viewer, so it hands a PDF tab over as a download. Either way the blob URL must be what opens. */
    const opened = [];
    const watch = (q) => { q.on('download', (d) => { opened.push('download ' + d.url()); d.cancel().catch(() => {}); }); q.on('framenavigated', (f) => { if (f === q.mainFrame() && f.url()) opened.push('tab ' + f.url()); }); };
    watch(c); cc.on('page', watch);
    ok('C a PDF gets no object URL until Open is tapped', !(await c.evaluate(() => fileUrls.has(todayBoard().id))));
    await c.click('#boardOpen'); await c.waitForTimeout(1500);
    const u2 = await c.evaluate(() => fileUrls.get(todayBoard().id).url);
    ok('C Open opens the PDF blob URL in a new tab (headless: as a download)', opened.length > 0 && opened.every((x) => x.endsWith(u2)), opened.join(','));
    for (const q of cc.pages()) if (q !== c) await q.close().catch(() => {});
    await c.bringToFront();
    await c.click('#undoBtn'); await c.waitForTimeout(200);
    const u3 = await c.getAttribute('#boardImg', 'src');
    ok('C Undo of Replace brings the photo back with a new URL and revokes the PDF one', !!u3 && u3 !== u1 && (await c.evaluate((u) => window.__revoked.includes(u), u2)) && (await c.evaluate(() => { const i = document.getElementById('boardImg'); return i.complete && i.naturalWidth > 0; })));
    await c.waitForTimeout(W); await c.click('#boardRemove'); await c.waitForTimeout(200);
    ok('C Remove clears the board and revokes its URL', !!(await c.$('#boardAdd')) && (await c.evaluate((u) => window.__revoked.includes(u), u3)) && (await T('#toastText')) === 'Board removed.');
    await c.click('#undoBtn'); await c.waitForTimeout(200);
    const u4 = await c.getAttribute('#boardImg', 'src');
    ok('C Undo of Remove puts it back', !!u4 && u4 !== u3);
    await c.click('#dock [data-add]'); await c.waitForTimeout(300); await c.fill('#f-text', 'Board test message'); await c.click('#f-save'); await c.waitForTimeout(400);
    await c.click('#undoBtn'); await c.waitForTimeout(200);
    ok('C Undo of something else keeps the board photo URL', (await c.getAttribute('#boardImg', 'src')) === u4 && !(await c.textContent('#view')).includes('Board test message'));
    // One board per floor/team per day
    await c.goBack(); await c.waitForTimeout(300); await c.click('#changeBtn'); await c.waitForTimeout(300); await c.click('[data-team="Cookshop"]'); await c.waitForTimeout(600);
    await c.click('[data-go="board"]'); await c.waitForTimeout(300);
    ok('C another team has its own board', !!(await c.$('#boardAdd')) && !(await c.$('#boardImg')));
    await c.goBack(); await c.waitForTimeout(300); await c.click('#changeBtn'); await c.waitForTimeout(300); await c.click('[data-team="Linens"]'); await c.waitForTimeout(600);
    await c.click('[data-go="board"]'); await c.waitForTimeout(300);
    ok('C Linens board still there', (await c.getAttribute('#boardImg', 'src')) === u4);
    await c.goBack(); await c.waitForTimeout(300);
    // Reset and Sign out revoke
    await c.click('#resetBtn'); await c.waitForTimeout(200);
    ok('C Reset revokes the board URL', await c.evaluate((u) => window.__revoked.includes(u), u4));
    await c.click('#undoBtn'); await c.waitForTimeout(200);
    ok('C Undo of Reset brings the board back', await c.evaluate(() => S.uploads.length === 1 && fileUrls.size === 0));
    await c.click('#signOutBtn'); await c.waitForTimeout(300);
    ok('C Sign out: board gone, every object URL revoked', await c.evaluate(() => S.uploads.length === 0 && fileUrls.size === 0 && window.__made.every((u) => window.__revoked.includes(u))), JSON.stringify(await c.evaluate(() => [window.__made.length, window.__revoked.length])));
    ok('C no storage after uploads', await c.evaluate(async () => localStorage.length === 0 && sessionStorage.length === 0 && document.cookie === '' && (await indexedDB.databases()).length === 0));
    await c.evaluate(() => navigator.serviceWorker.ready);
    const cc2 = await c.evaluate(async () => { const out = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(new URL(r.url).pathname); return out; });
    const appFiles = ['/', '/index.html', '/app.css', '/app.js', '/manifest.webmanifest', '/cabin.woff2', '/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png'];
    ok('C cache holds only app files after uploads', cc2.every((x) => appFiles.includes(x)), cc2.join(','));
    ok('C no requests to other sites', cForeign.length === 0, cForeign.join(','));
    ok('C no CSP violations', (await c.evaluate(() => (window.__csp || []).length)) === 0, JSON.stringify(await c.evaluate(() => window.__csp)));
    ok('C no errors', cErr.length === 0, JSON.stringify(cErr));
    await cc.close();
  }
  /* Laptop width: the bottom bar, the sheet and the toast line up with the phone-width column */
  {
    const wc = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const w = await wc.newPage(); await w.goto(U); await w.waitForTimeout(300); await signIn(w);
    await w.click('[data-go="todo"]'); await w.waitForTimeout(300);
    await w.click('[data-done="t1"]'); await w.waitForTimeout(HOLD + 200);
    const edges = async (s) => { const r = await w.locator(s).boundingBox(); return [Math.round(r.x), Math.round(r.x + r.width)]; };
    const col = await edges('#view'), dock = await edges('#dock'), toast = await edges('#toast');
    ok('W laptop: bottom bar lines up with the app column', col.join() === dock.join(), JSON.stringify([col, dock]));
    ok('W laptop: message sits inside the column, 12px in', toast[0] === col[0] + 12 && toast[1] === col[1] - 12, JSON.stringify(toast));
    await w.click('#dock [data-add="job"]'); await w.waitForTimeout(400);
    const sheet = await edges('#sheet');
    ok('W laptop: sheet lines up with the app column', col.join() === sheet.join(), JSON.stringify([col, sheet]));
    await wc.close();
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exitCode = fails ? 1 : 0;
})();
