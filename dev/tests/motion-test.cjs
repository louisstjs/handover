const { chromium } = require('playwright');
const U = process.env.APP_URL || 'http://127.0.0.1:8792/';
let fails = 0;
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' | ' + x : '')); if (!c) fails++; };
const RM = process.env.RM === '1';
(async () => {
  const b = await chromium.launch();
  for (const width of [390, 600]) {
    const ctx = await b.newContext({ viewport: { width, height: 844 }, reducedMotion: RM ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => (window.__csp = window.__csp || []).push(e.violatedDirective)));
    const W = `[${width}${RM ? ' reduced' : ''}] `;
    const txt = (s) => p.textContent(s);
    const running = () => p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && !(a.effect.getTiming().duration <= 1)).length);
    const idle = async (n) => { await p.waitForTimeout(n); return running(); };
    const ghosts = async () => (await p.$$('body > .ghost')).length;
    await p.goto(U); await p.waitForTimeout(500); await p.click('#signInBtn'); await p.waitForTimeout(400); await p.click('[data-me="p1"]'); await p.waitForTimeout(400); await p.waitForSelector('#toast', { state: 'hidden', timeout: 12000 });
    ok(W + 'no animations on first load', (await idle(50)) === 0);
    // screen changes
    await p.click('[data-go="todo"]');
    const n1 = await p.evaluate(() => document.getAnimations().length);
    ok(W + 'section enter animates only when motion allowed', RM ? n1 === 0 : n1 >= 2, String(n1));
    ok(W + 'DOM updated synchronously', (await txt('h1')) === 'To do');
    ok(W + 'settles', (await idle(400)) === 0);
    for (let i = 0; i < 3; i++) { await p.click('.back'); await p.click('[data-go="todo"]'); }
    ok(W + 'rapid nav ends on To do with title focused', (await txt('h1')) === 'To do' && (await p.evaluate(() => document.activeElement.id === 'title')));
    await p.waitForTimeout(400);
    await p.click('[data-done="t1"]');
    if (!RM) {
      ok(W + 'tick shows filled button and pressed state at once', await p.evaluate(() => { const x = document.querySelector('[data-done="t1"]'); return x.classList.contains('ticked') && x.getAttribute('aria-pressed') === 'true'; }));
      ok(W + 'count unchanged during hold', (await txt('.progress b')) === '2 of 6 done');
      await p.waitForTimeout(450); await p.click('[data-done="t1"]'); await p.waitForTimeout(1000);
      ok(W + 'second tap cancels', (await txt('.progress b')) === '2 of 6 done' && !(await p.evaluate(() => document.querySelector('[data-done="t1"]').classList.contains('ticked'))));
      ok(W + 'no toast after cancel', !(await p.isVisible('#toast')));
      await p.click('[data-done="t1"]'); await p.waitForTimeout(150); await p.click('[data-done="t1"]'); await p.waitForTimeout(1000);
      ok(W + 'accidental double tap (<400ms) still ticks', (await txt('.progress b')) === '3 of 6 done');
      await p.waitForTimeout(300);
      ok(W + 'ghost gone after settle', (await ghosts()) === 0 && (await running()) === 0);
      await p.click('[data-done="t2"]'); await p.waitForTimeout(500); await p.click('[data-done="t3"]');
      ok(W + 'ticking a second row commits the first', (await txt('.progress b')) === '4 of 6 done');
      await p.click('.back'); await p.waitForTimeout(300);
      ok(W + 'leaving the screen commits the held row', (await p.textContent('[data-go="todo"] small')) === '1 job left · 5 done');
      await p.click('[data-go="todo"]'); await p.waitForTimeout(300);
      await p.click('[data-done="t4"]'); await p.waitForTimeout(900); await p.click('#undoBtn'); await p.waitForTimeout(50);
      ok(W + 'undo mid-animation restores and clears ghosts', (await txt('.progress b')) === '5 of 6 done' && (await ghosts()) === 0);
      ok(W + 'restored row outlined', await p.evaluate(() => document.querySelector('[data-done="t4"]').closest('li').classList.contains('restored')));
      await p.waitForTimeout(1100);
      ok(W + 'outline removed', !(await p.evaluate(() => document.querySelector('.restored'))));
    } else {
      ok(W + 'reduced: tick commits at once, no hold', (await txt('.progress b')) === '3 of 6 done');
      ok(W + 'reduced: no running animations', (await idle(5)) === 0);
      await p.click('#undoBtn');
      ok(W + 'reduced: restored row outlined statically', await p.evaluate(() => { const li = document.querySelector('.restored'); return !!li && getComputedStyle(li, '::after').opacity === '1'; }));
    }
    /* Wait out the 400ms quick-second-tap guard started by the last tick (under reduced motion it starts at the tap), so Put back is not ignored */
    await p.waitForTimeout(450); await p.click('#doneGrp summary'); await p.waitForTimeout(300);
    const before = await txt('.progress b');
    await p.click('#doneGrp [data-undone]');
    ok(W + 'put back changes count at once', (await txt('.progress b')) !== before);
    ok(W + 'put back row outlined', await p.evaluate(() => !!document.querySelector('li.restored')));
    await p.waitForTimeout(500);
    ok(W + 'no ghost left', (await ghosts()) === 0);
    // sheet: escape mid-open then reopen
    await p.click('#dock [data-add]'); await p.waitForTimeout(80); await p.keyboard.press('Escape'); await p.waitForTimeout(80);
    await p.click('#dock [data-add]'); await p.waitForTimeout(450);
    ok(W + 'sheet reopens after interrupted close', await p.evaluate(() => { const s = document.getElementById('sheet'); return s.classList.contains('on') && getComputedStyle(s).transform === 'none'; }));
    const g = await p.$eval('#grab', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.mouse.move(g.x, g.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300);
    ok(W + 'tap on grab does not close', await p.evaluate(() => document.getElementById('sheet').classList.contains('on')));
    await p.mouse.move(g.x, g.y); await p.mouse.down();
    for (let i = 1; i <= 10; i++) { await p.mouse.move(g.x, g.y + i * 6); await p.waitForTimeout(30); }
    const mid = await p.evaluate(() => [document.getElementById('sheet').style.transform, getComputedStyle(document.getElementById('scrim')).opacity]);
    ok(W + 'sheet follows finger, scrim fades in step', mid[0] === 'translateY(60px)' && Number(mid[1]) < 1, JSON.stringify(mid));
    await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(400);
    ok(W + 'slow short drag springs back', await p.evaluate(() => { const s = document.getElementById('sheet'); return s.classList.contains('on') && getComputedStyle(s).transform === 'none' && !s.style.transform; }));
    await p.mouse.move(g.x, g.y); await p.mouse.down(); await p.mouse.move(g.x, g.y - 300, { steps: 5 }); await p.waitForTimeout(40);
    const up = await p.evaluate(() => document.getElementById('sheet').style.transform);
    await p.mouse.up(); await p.waitForTimeout(400);
    ok(W + 'pull up gives at most 16px', /translateY\(-[\d.]+px\)/.test(up) && Number(up.match(/-([\d.]+)/)[1]) <= 16, up);
    await p.mouse.move(g.x, g.y); await p.mouse.down(); await p.mouse.move(g.x, g.y + 40, { steps: 2 }); await p.mouse.up(); await p.waitForTimeout(400);
    ok(W + 'flick closes', !(await p.evaluate(() => document.getElementById('sheet').classList.contains('on'))) && (await txt('h1')) === 'To do');
    // mark sorted
    await p.click('.back'); await p.waitForTimeout(300); await p.click('[data-go="issues"]'); await p.waitForTimeout(300);
    const n = (await p.$$('.view .issue')).length;
    await p.click('[data-sort="i4"]'); await p.waitForTimeout(RM ? 50 : 1000);
    ok(W + 'mark sorted removes the issue', (await p.$$('.view .issue')).length === n - 1);
    if (!RM) {
      const r0 = await p.$eval('[data-sort="i1"]', (x) => { const r = x.closest('li').getBoundingClientRect(); return [r.left, r.top, r.width]; });
      await p.waitForTimeout(400); await p.click('[data-sort="i1"]');
      await p.waitForFunction(() => !!document.querySelector('body > .ghost'), null, { polling: 'raf', timeout: 2000 });
      const gr = await p.evaluate(() => { const r = document.querySelector('body > .ghost').getBoundingClientRect(); return [r.left, r.top, r.width]; });
      ok(W + 'urgent issue ghost sits exactly where the row was', gr.every((v, i) => Math.abs(v - r0[i]) < 1), JSON.stringify([r0, gr]));
      await p.waitForTimeout(600);
    }
    await p.waitForTimeout(400);
    ok(W + 'everything settles', (await running()) === 0 && (await ghosts()) === 0);
    const h1 = await p.$eval('#toast', (e) => e.offsetHeight); await p.click('#undoBtn'); await p.waitForTimeout(50);
    ok(W + 'toast keeps height when Undo goes', (await p.$eval('#toast', (e) => e.offsetHeight)) === h1, String(h1));
    if (!RM) {
      const q = await ctx.newPage(); await q.goto(U); await q.waitForTimeout(300); await q.click('#signInBtn'); await q.waitForTimeout(400); await q.click('[data-me="p1"]'); await q.waitForTimeout(400); await q.click('[data-go="todo"]'); await q.waitForTimeout(400);
      // a tap landing where the next row's button was, just after the hold commits, is ignored
      const btns = await q.$$eval('#view > .list [data-done]', (bs) => bs.map((x) => { const r = x.getBoundingClientRect(); return [x.dataset.done, r.x + r.width / 2, r.y + r.height / 2]; }));
      const cnt0 = await q.textContent('.progress b');
      await q.click(`[data-done="${btns[0][0]}"]`);
      await q.waitForFunction((c) => document.querySelector('.progress b').textContent !== c, cnt0, { polling: 'raf' });
      await q.waitForTimeout(100); await q.mouse.click(btns[1][1], btns[1][2]); await q.waitForTimeout(1000);
      ok(W + 'tap under the finger just after commit is ignored', !(await q.evaluate(() => !!document.querySelector('.ticked'))) && (await q.$$('#view > .list [data-done]')).length === btns.length - 1, await q.textContent('.progress b'));
            await q.close();
    }
    // Safety checks: enters like any screen, OK changes at once (no hold), nothing left moving
    await p.waitForTimeout(450); await p.click('.back'); await p.waitForTimeout(300);
    await p.click('[data-go="safety"]');
    const ns = await p.evaluate(() => document.getAnimations().length);
    ok(W + 'Safety checks enter animates only when motion allowed, and never #view itself', (RM ? ns === 0 : ns >= 2) && (await p.evaluate(() => document.getElementById('view').getAnimations().length)) === 0, String(ns));
    ok(W + 'Safety checks settles', (await idle(400)) === 0);
    await p.click('[data-ok="walk:walkways"]');
    ok(W + 'OK is marked at once, no hold', (await p.getAttribute('[data-ok="walk:walkways"]', 'aria-pressed')) === 'true');
    ok(W + 'settles after OK, no ghosts', (await idle(400)) === 0 && (await ghosts()) === 0);
    await p.click('[data-problem="walk:spills"]'); await p.waitForTimeout(450);
    ok(W + 'Problem opens the Add issue sheet', await p.evaluate(() => document.getElementById('sheet').classList.contains('on')));
    await p.click('#f-save'); await p.waitForTimeout(450);
    ok(W + 'back on Safety checks, settled, and taps reach the screen', (await txt('h1')) === 'Safety checks' && (await idle(100)) === 0 && (await p.evaluate(() => getComputedStyle(document.getElementById('view')).interactivity !== 'inert')));
    await p.click('[data-ok="walk:cables"]');
    ok(W + 'a tap after the sheet closes works', (await p.getAttribute('[data-ok="walk:cables"]', 'aria-pressed')) === 'true');
    ok(W + 'no CSP violations', (await p.evaluate(() => (window.__csp || []).length)) === 0, JSON.stringify(await p.evaluate(() => window.__csp)));
    ok(W + 'no console errors', errs.length === 0, JSON.stringify(errs));
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exitCode = fails ? 1 : 0;
})();
