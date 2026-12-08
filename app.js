'use strict';
/* Handover practice app.
   All data is made up and lives in memory only: nothing is stored on the device or sent anywhere.
   Every piece of typed text goes through esc() before it reaches innerHTML. */

const FLOORS = [
  { id: 'g', name: 'Ground floor', teams: ['Beauty', 'Accessories'] },
  { id: '1', name: '1st floor', teams: ['Haberdashery', 'Nursery'] },
  { id: '2', name: '2nd floor', teams: ['Linens', 'Cookshop'] },
  { id: '3', name: '3rd floor', teams: ['Technology', 'Furniture'] },
];
const COLOURS = ['#2563eb', '#059669', '#db2777', '#7c3aed', '#ca8a04', '#ea580c', '#0d9488', '#65a30d', '#dc2626', '#525252'];
const COLOUR_NAMES = ['Blue', 'Green', 'Pink', 'Purple', 'Mustard', 'Orange', 'Teal', 'Lime', 'Red', 'Grey'];
const SEVS = ['High', 'Medium', 'Low'];
const ROLES = { TL: 'Team leader', TM: 'Team manager', Partner: 'Partner' };
const ICON = {
  board: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  todo: '<path d="M10 6h11M10 12h11M10 18h11"/><path d="m3 6 2 2 3-3M3 12l2 2 3-3"/>',
  who: '<circle cx="9" cy="8" r="4"/><path d="M1 20a8 8 0 0 1 16 0"/><path d="M17 3.5a4 4 0 0 1 0 8M20 14a7 7 0 0 1 3 6"/>',
  issue: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17.2v.1"/>',
  recall: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
  check: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m9 12 2 2 4-4"/>',
  move: '<path d="M4 12h14M13 6l6 6-6 6"/>',
  other: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.1M12 12h.1M16 12h.1"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
};
const TYPES = {
  hazard: { label: 'Hazard', icon: 'issue' },
  recall: { label: 'Recall', icon: 'recall' },
  inspection: { label: 'Inspection', icon: 'check' },
  move: { label: 'Staff move', icon: 'move' },
  other: { label: 'Other', icon: 'other' },
};
const TYPE_ORDER = Object.keys(TYPES);
const SECTIONS = {
  board: { title: 'Bridge board', icon: 'board', help: 'Today’s key messages for your floor.', add: 'message' },
  todo: { title: 'To do', icon: 'todo', help: 'Jobs for your team. Tap Done when finished.', add: 'job' },
  who: { title: 'Who’s in', icon: 'who', help: 'Shows in or out only. Never add reasons.' },
  issues: { title: 'Floor issues', icon: 'issue', help: 'Hazards, recalls, moves and checks on this floor.', add: 'issue' },
};
/* A nudge, not a filter: it asks once before saving text that looks like health information. */
const HEALTH = /\b(sick\w*|ill|illness\w*|unwell|poorly|stress\w*|hospital\w*|a&e|doctor\w*|gp|nurse|pregnan\w*|maternity|miscarr\w*|migraine\w*|covid|flu|virus|surgery|surgeries|mental|anxi\w*|depress\w*|panic|injur\w*|medic\w*|period\w*|cancer|chemo\w*|bereave\w*|funeral|therap\w*|counsell\w*|disab\w*|dentist|fit note)\b/i;

function seed() {
  const P = (id, name, role, floor, team, c, status) => ({ id, name, role, floor, team, c: COLOURS[c], status });
  const at = (h, m) => { const t = new Date(); t.setHours(h, m, 0, 0); return t.getTime(); };
  return {
    view: 'home', doneOpen: false, me: 'p1', floor: '2', team: 'Linens',
    people: [
      P('p1', 'Priya S', 'TL', '2', 'Linens', 0, 'in'),
      P('p2', 'Sam O', 'Partner', '2', 'Linens', 1, 'in'),
      P('p3', 'Grace W', 'Partner', '2', 'Linens', 2, 'in'),
      P('p4', 'Tomasz K', 'Partner', '2', 'Linens', 3, 'out'),
      P('p5', 'Ade B', 'TM', '2', 'Linens', 4, 'in'),
      P('p6', 'Lucy M', 'Partner', '2', 'Cookshop', 5, 'in'),
      P('p7', 'Imran H', 'TL', '2', 'Cookshop', 6, 'in'),
      P('p8', 'Joan D', 'TL', '1', 'Haberdashery', 7, 'in'),
      P('p9', 'Mei L', 'Partner', '1', 'Haberdashery', 8, 'out'),
      P('p10', 'Ollie R', 'Partner', '1', 'Haberdashery', 9, 'in'),
      P('p11', 'Nia E', 'Partner', '1', 'Nursery', 1, 'in'),
      P('p12', 'Dev P', 'TM', 'g', 'Beauty', 2, 'in'),
      P('p13', 'Rosa F', 'Partner', 'g', 'Beauty', 3, 'in'),
      P('p14', 'Kwame A', 'TL', '3', 'Technology', 0, 'in'),
    ],
    board: [
      { id: 'b1', floor: '2', team: '', text: 'Winter bedding event starts today. Duvet table by the escalator must be full by 10.', by: 'p5', at: at(7, 45) },
      { id: 'b2', floor: '2', team: 'Linens', text: 'Delivery of 40 towel bales at 11. Two people to the dock please.', by: 'p1', at: at(8, 10) },
      { id: 'b3', floor: '1', team: '', text: 'Sewing class in the workshop 2–4pm. Keep the aisle to it clear.', by: 'p8', at: at(8, 0) },
    ],
    todos: [
      { id: 't1', floor: '2', team: 'Linens', text: 'Fill the duvet table for the event', by: 'p5', done: null },
      { id: 't2', floor: '2', team: 'Linens', text: 'Re-fold the towel wall, bay 4', by: 'p1', done: null },
      { id: 't3', floor: '2', team: 'Linens', text: 'Price-check pillows against the new tickets', by: 'p3', done: null },
      { id: 't4', floor: '2', team: 'Linens', text: 'Customer order 4471 to collection point', by: 'p2', done: null },
      { id: 't5', floor: '2', team: 'Linens', text: 'Tidy the stockroom after last night’s delivery', by: 'p1', done: { by: 'p2', at: at(8, 30) } },
      { id: 't6', floor: '2', team: 'Linens', text: 'Swap the window display sign', by: 'p5', done: { by: 'p3', at: at(8, 40) } },
      { id: 't7', floor: '2', team: 'Cookshop', text: 'Restock the pan wall', by: 'p7', done: null },
      { id: 't8', floor: '1', team: 'Haberdashery', text: 'Wind back the ribbon reels', by: 'p8', done: null },
      { id: 't9', floor: '1', team: 'Haberdashery', text: 'Count the button stock', by: 'p10', done: null },
    ],
    issues: [
      { id: 'i1', floor: '2', team: 'Linens', type: 'hazard', where: 'By the towel wall', text: 'Wet floor from a leaking display vase. Sign is out.', by: 'p2', at: at(8, 20), open: true, sev: 'High' },
      { id: 'i2', floor: '2', team: '', type: 'recall', where: 'Cookshop and Linens', text: 'Electric blanket, one batch. Take off sale, ask your TL for the list.', by: 'p5', at: at(7, 50), open: true, sev: 'High' },
      { id: 'i3', floor: '2', team: '', type: 'inspection', where: 'Whole floor', text: 'Fire door check at 2pm. Keep exits clear.', by: 'p5', at: at(7, 55), open: true, sev: 'Medium' },
      { id: 'i4', floor: '2', team: 'Linens', type: 'move', where: 'Linens to Cookshop', text: 'Grace helping Cookshop 12–2.', by: 'p1', at: at(8, 5), open: true, sev: 'Low' },
      { id: 'i5', floor: '1', team: 'Haberdashery', type: 'hazard', where: 'Workshop doorway', text: 'Loose carpet edge. Taped, maintenance called.', by: 'p8', at: at(8, 15), open: true, sev: 'Medium' },
    ],
  };
}

let S = seed();
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (k, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const person = (id) => S.people.find((p) => p.id === id) || { name: 'Someone', c: '#525252' };
const me = () => person(S.me);
const floorName = (id) => (FLOORS.find((f) => f.id === id) || {}).name || '';
const scopeName = () => `${floorName(S.floor)} · ${S.team || 'All teams'}`;
const time = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dot = (p) => `<span class="dot" data-c="${esc(p.c)}" aria-hidden="true"></span>`;
const by = (id, extra) => { const p = person(id); return `<span class="by">${dot(p)}${esc(p.name)}${extra ? ' · ' + esc(extra) : ''}</span>`; };
const inScope = (x) => x.floor === S.floor && (!x.team || !S.team || x.team === S.team);
const isUrgent = (i) => i.open && i.sev === 'High' && (i.type === 'hazard' || i.type === 'recall');
const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');
/* Colours sit in data attributes and are applied here, so the page needs no inline styles (strict CSP). */
const paint = (root) => {
  for (const el of root.querySelectorAll('[data-c]')) el.style.setProperty('--c', el.dataset.c);
  for (const el of root.querySelectorAll('[data-p]')) el.style.setProperty('--p', el.dataset.p);
};

function scoped() {
  const board = S.board.filter(inScope).sort((a, b) => b.at - a.at);
  const todos = S.todos.filter(inScope);
  const open = todos.filter((t) => !t.done);
  const done = todos.filter((t) => t.done);
  const people = S.people.filter(inScope);
  const ins = people.filter((p) => p.status === 'in').length;
  const issues = S.issues.filter((i) => inScope(i) && i.open)
    .sort((a, b) => Number(isUrgent(b)) - Number(isUrgent(a)) || TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || SEVS.indexOf(a.sev) - SEVS.indexOf(b.sev) || b.at - a.at);
  return { board, todos, open, done, people, ins, issues, urgent: issues.filter(isUrgent) };
}

/* ---------- Screens ---------- */

function bandHome() {
  return `<p class="kicker">Handover</p><div class="line"><h1 id="title" tabindex="-1">${esc(scopeName())}</h1><button class="btn" type="button" id="changeBtn">Change</button></div>`;
}
function bandSection(sec) {
  return `<button class="back" type="button" data-go="home">${svg('back')}Home</button><div class="line"><h1 id="title" tabindex="-1">${sec.title}</h1><span class="where">${esc(scopeName())}</span></div>`;
}

function homeView(d) {
  const todoLine = !d.todos.length ? 'No jobs yet' : !d.open.length ? 'All done' : `${plural(d.open.length, 'job')} left · ${d.done.length} done`;
  const rows = [
    ['board', d.board.length ? `${plural(d.board.length, 'message')} today` : 'No messages yet'],
    ['todo', todoLine],
    ['who', d.people.length ? `${d.ins} of ${d.people.length} in` : 'No one added yet'],
    ['issues', d.issues.length ? `${d.issues.length} open` : 'None open'],
  ];
  const urgent = d.urgent.length
    ? `<button class="row urgent" type="button" data-go="issues">${svg('issue')}<span class="txt"><b>${d.urgent.length === 1 ? '1 needs action now' : `${d.urgent.length} need action now`}</b><small>${d.urgent.slice(0, 2).map((i) => `${TYPES[i.type].label} · ${esc(i.where)}`).join('<br>')}${d.urgent.length > 2 ? `<br>and ${d.urgent.length - 2} more` : ''}</small></span>${svg('chev', 'i chev')}</button>`
    : '';
  return `${urgent}<ul class="list">${rows.map(([k, line]) => `<li><button class="row" type="button" data-go="${k}">${svg(SECTIONS[k].icon)}<span class="txt"><b>${SECTIONS[k].title}</b><small>${line}</small></span>${svg('chev', 'i chev')}</button></li>`).join('')}</ul>
  <ul class="list minor"><li><button class="row" type="button" id="meBtn">${dot(me())}<span class="txt"><b>You: ${esc(me().name)}</b></span>${svg('chev', 'i chev')}</button></li><li><button class="row" type="button" id="resetBtn"><span class="txt"><b>Reset practice data</b></span></button></li></ul>`;
}

function boardView(d) {
  return d.board.length
    ? `<ul class="list">${d.board.map((m) => `<li class="msg"><p>${esc(m.text)}</p>${by(m.by, time(m.at))}</li>`).join('')}</ul>`
    : '<p class="empty">No messages yet today.</p>';
}

function todoView(d) {
  const share = d.todos.length ? d.done.length / d.todos.length : 0;
  const head = d.todos.length ? `<div class="progress"><b class="num">${d.done.length} of ${d.todos.length} done</b><span class="bar" aria-hidden="true"><i data-p="${share}"></i></span></div>` : '';
  const open = d.open.length
    ? `<ul class="list">${d.open.map((t) => `<li class="row"><span class="txt"><b>${esc(t.text)}</b>${by(t.by)}</span><button class="btn go" type="button" data-done="${t.id}" aria-label="Done: ${esc(t.text)}">Done</button></li>`).join('')}</ul>`
    : `<p class="empty">${d.todos.length ? 'No jobs left. Nice work.' : 'No jobs yet.'}</p>`;
  const done = d.done.length
    ? `<details class="done" id="doneGrp"${S.doneOpen ? ' open' : ''}><summary>Done today (${d.done.length})${svg('chev', 'i chev')}</summary><ul class="list">${d.done.map((t) => `<li class="row"><span class="txt"><b>${esc(t.text)}</b>${by(t.done.by, `done at ${time(t.done.at)}`)}</span><button class="btn" type="button" data-undone="${t.id}" aria-label="Put back: ${esc(t.text)}">Put back</button></li>`).join('')}</ul></details>`
    : '';
  return head + open + done;
}

function whoView(d) {
  return d.people.length
    ? `<ul class="list">${d.people.map((p) => `<li class="row"><span class="txt"><b>${dot(p)}${esc(p.name)}</b><small>${ROLES[p.role]} · ${esc(p.team)}</small></span><span class="seg" role="group" aria-label="${esc(p.name)}"><button type="button" data-in="${p.id}" aria-pressed="${p.status === 'in'}">In</button><button type="button" data-out="${p.id}" aria-pressed="${p.status === 'out'}">Out</button></span></li>`).join('')}</ul>`
    : '<p class="empty">No one added for this team yet.</p>';
}

function issuesView(d) {
  return d.issues.length
    ? `<ul class="list">${d.issues.map((i) => { const T = TYPES[i.type]; return `<li class="issue${isUrgent(i) ? ' urgent' : ''}"><div class="top"><span class="kind">${svg(T.icon)}${T.label}</span><span class="sev">${i.sev}</span><span class="place">${esc(i.where)}</span></div><p>${esc(i.text)}</p><div class="foot">${by(i.by, time(i.at))}<button class="btn" type="button" data-sort="${i.id}">Mark sorted</button></div></li>`; }).join('')}</ul>`
    : '<p class="empty">No issues on this floor. Spot one? Tap Add issue.</p>';
}

const VIEWS = { board: boardView, todo: todoView, who: whoView, issues: issuesView };

/* Redraw the screen, keeping keyboard and screen-reader focus on the same control where it still exists. */
const FOCUS_KEYS = ['data-go', 'data-add', 'data-done', 'data-undone', 'data-in', 'data-out', 'data-sort'];
const onScreen = (el) => !!el && el !== document.body && ($('app').contains(el) || $('dock').contains(el));
function focusKey(el) {
  if (!onScreen(el)) return null;
  if (el.id) return `#${el.id}`;
  const k = FOCUS_KEYS.find((a) => el.hasAttribute(a));
  return k ? `[${k}="${el.getAttribute(k)}"]` : null;
}
const refocus = (key) => { const el = key && document.querySelector(key); (el || $('title')).focus({ preventScroll: true }); };

function render() {
  const had = document.activeElement;
  const key = onScreen(had) ? focusKey(had) || '#title' : null;
  const d = scoped();
  const sec = SECTIONS[S.view];
  $('band').innerHTML = sec ? bandSection(sec) : bandHome();
  $('view').innerHTML = sec ? `<p class="help">${sec.help}</p>${VIEWS[S.view](d)}` : homeView(d);
  $('dock').innerHTML = !sec
    ? '<button class="btn add" type="button" data-add="pick">+ Add</button><button class="btn primary" type="button" id="handBtn">Hand over</button>'
    : sec.add ? `<button class="btn primary" type="button" data-add="${sec.add}">+ Add ${sec.add}</button>` : '';
  paint(document);
  if (key && !had.isConnected) refocus(key);
}

/* Screens and sheets use in-app history, so Android's back button closes a sheet or returns Home
   instead of leaving the app. The address shown never changes. */
const hist = () => history.state || {};
function go(view, { push = true } = {}) {
  if (view === S.view) return;
  S.view = view;
  if (push) history.pushState({ view }, '');
  render();
  window.scrollTo(0, 0);
  $('title').focus({ preventScroll: true });
}
window.addEventListener('popstate', () => {
  if (sheetOpen()) closeSheet({ fromHistory: true });
  go(hist().view || 'home', { push: false });
});
function goHome() { if (hist().view && hist().view !== 'home') history.back(); else go('home', { push: false }); }

/* ---------- Toast with Undo: 8 seconds, held while focused ---------- */

let toastTimer = null;
let undoFn = null;
function toast(text, undo) {
  /* Clear first so the same message twice in a row is announced again */
  $('toastText').textContent = '';
  requestAnimationFrame(() => { $('toastText').textContent = text; });
  undoFn = undo || null;
  $('undoBtn').hidden = !undo;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 8000);
}
function hideToast(force) {
  clearTimeout(toastTimer);
  if (!force && $('toast').contains(document.activeElement)) { toastTimer = setTimeout(hideToast, 2000); return; }
  $('toast').classList.remove('on');
  undoFn = null;
}
$('undoBtn').addEventListener('click', () => {
  if (!undoFn) return;
  undoFn();
  render();
  toast('Undone.');
  $('title').focus({ preventScroll: true });
});
const snap = () => structuredClone(S);
/* Every change can be undone once. Undo keeps you on the screen you are on. */
function change(fn, msg) {
  const before = snap();
  fn();
  render();
  toast(msg, () => { S = { ...before, view: S.view, doneOpen: S.doneOpen }; });
}

/* ---------- Sheets ---------- */

let returnKey = null;
let pending = null;
const sheetOpen = () => $('sheet').classList.contains('on');
function openSheet(html) {
  if (!sheetOpen()) {
    returnKey = focusKey(document.activeElement);
    history.pushState({ view: S.view, sheet: true }, '');
  }
  hideToast(true);
  $('sheetBody').innerHTML = html;
  paint($('sheetBody'));
  $('sheet').inert = false;
  $('sheet').classList.add('on');
  $('scrim').classList.add('on');
  $('app').inert = true;
  $('dock').inert = true;
  setTimeout(() => ($('sheet').querySelector('textarea, [data-first]') || $('sheetTitle')).focus({ preventScroll: true }), 60);
}
/* next: the screen to show after saving. Without it, closing returns to where the sheet was opened. */
function closeSheet({ fromHistory = false, next = null } = {}) {
  if (!sheetOpen()) return;
  clearTimeout(pending);
  pending = null;
  $('app').inert = false;
  $('dock').inert = false;
  $('sheet').inert = true;
  $('sheet').classList.remove('on');
  $('scrim').classList.remove('on');
  setTimeout(() => { if (!sheetOpen()) $('sheetBody').innerHTML = ''; }, 320);
  if (!fromHistory && hist().sheet) {
    if (next && next !== S.view) { history.replaceState({ view: next }, ''); go(next, { push: false }); return; }
    history.back();
  }
  refocus(returnKey);
}
$('sheet').inert = true;
$('scrim').addEventListener('click', () => closeSheet());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
$('sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });
/* Swipe the sheet down by its handle to close it */
{
  let y0 = null;
  const sh = $('sheet');
  $('grab').addEventListener('pointerdown', (e) => { y0 = e.clientY; sh.classList.add('drag'); $('grab').setPointerCapture(e.pointerId); });
  $('grab').addEventListener('pointermove', (e) => { if (y0 !== null) sh.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  const end = (e) => { if (y0 === null) return; const dy = e.clientY - y0; y0 = null; sh.classList.remove('drag'); sh.style.transform = ''; if (dy > 80) closeSheet(); };
  $('grab').addEventListener('pointerup', end);
  $('grab').addEventListener('pointercancel', end);
}

const pressGroup = (el) => { for (const b of el.parentElement.querySelectorAll('[aria-pressed]')) b.setAttribute('aria-pressed', String(b === el)); };
const textField = (label, example, what) => `<label class="lbl" for="f-text">${label}</label><textarea id="f-text" placeholder="${example}" spellcheck="false" autocomplete="off" aria-describedby="f-prompt"></textarea><p class="prompt" id="f-prompt">Never write why someone is off or moved, or anything about health.</p><p class="warn" id="f-warn">This may be health information. Remove it, or tap Save again to keep it without names.</p><p class="err" id="f-err">Please type what the ${what} is.</p><p class="sr" id="f-live" aria-live="assertive"></p>`;
const saveRow = (label = 'Save') => `<div class="actions"><button class="btn primary wide big" type="button" id="f-save">${label}</button><button class="btn wide big" type="button" data-close>Cancel</button></div>`;
function readText(onOk) {
  if (!sheetOpen()) return;
  const ta = $('f-text');
  const v = ta.value.trim();
  const say = (el, on) => { $(el).classList.toggle('on', on); if (on) $('f-live').textContent = $(el).textContent; };
  say('f-err', !v);
  if (!v) { ta.focus(); return; }
  if (HEALTH.test(v) && ta.dataset.warned !== v) { ta.dataset.warned = v; say('f-warn', true); ta.focus(); return; }
  onOk(v);
}
/* Editing the text clears old warnings */
document.addEventListener('input', (e) => { if (e.target.id === 'f-text') { $('f-err').classList.remove('on'); if (e.target.value.trim() !== e.target.dataset.warned) $('f-warn').classList.remove('on'); } });
function onSave(fn) { $('f-save').addEventListener('click', () => { if (sheetOpen()) fn(); }); }

function addPicker() {
  const opt = (k, icon, title, line) => `<li><button class="row" type="button" data-pick="${k}"${k === 'issue' ? ' data-first' : ''}>${svg(icon)}<span class="txt"><b>${title}</b><small>${line}</small></span>${svg('chev', 'i chev')}</button></li>`;
  openSheet(`<h2 id="sheetTitle" tabindex="-1">What do you want to add?</h2><ul class="list">${opt('issue', 'issue', 'An issue', 'Hazard, recall, check, move')}${opt('job', 'todo', 'A job', 'For your team’s list')}${opt('message', 'board', 'A message', 'For the Bridge board')}</ul><div class="actions"><button class="btn wide big" type="button" data-close>Cancel</button></div>`);
  $('sheetBody').querySelector('.list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (b) ADD[b.dataset.pick]();
  });
}

function filterSheet() {
  let f = S.floor;
  let t = S.team;
  const teamsHtml = () => `<button class="opt" type="button" data-team="" aria-pressed="${!t}">All teams</button>` + FLOORS.find((x) => x.id === f).teams.map((n) => `<button class="opt" type="button" data-team="${esc(n)}" aria-pressed="${t === n}">${esc(n)}</button>`).join('');
  openSheet(`<h2 id="sheetTitle" tabindex="-1">What do you want to see?</h2><p class="help">Pick your floor, then tap your team to apply it.</p><span class="lbl">Floor</span><div class="opts" id="o-floor">${FLOORS.map((x) => `<button class="opt" type="button" data-floor="${x.id}" aria-pressed="${x.id === f}"${x.id === f ? ' data-first' : ''}>${esc(x.name)}</button>`).join('')}</div><span class="lbl">Team</span><div class="opts" id="o-team">${teamsHtml()}</div><div class="actions"><button class="btn wide big" type="button" data-close>Cancel</button></div>`);
  $('o-floor').addEventListener('click', (e) => {
    const b = e.target.closest('[data-floor]');
    if (!b || pending) return;
    f = b.dataset.floor;
    pressGroup(b);
    if (!FLOORS.find((x) => x.id === f).teams.includes(t)) t = '';
    $('o-team').innerHTML = teamsHtml();
  });
  $('o-team').addEventListener('click', (e) => {
    const b = e.target.closest('[data-team]');
    if (!b || pending) return;
    t = b.dataset.team;
    pressGroup(b);
    /* A short pause so the tick is seen before the sheet closes */
    pending = setTimeout(() => {
      pending = null;
      closeSheet();
      change(() => { S.floor = f; S.team = t; }, `Now showing ${floorName(f)} · ${t || 'All teams'}.`);
    }, 180);
  });
}

function issueSheet() {
  let type = 'hazard';
  let sev = 'High';
  let sevTouched = false;
  const areas = [S.team ? `${S.team} area` : floorName(S.floor), 'Stockroom', 'Fitting rooms', 'Escalator', 'Tills'];
  let where = areas[0];
  const sevs = () => SEVS.map((x) => `<button class="opt" type="button" data-sev="${x}" aria-pressed="${x === sev}">${x}</button>`).join('');
  openSheet(`<h2 id="sheetTitle" tabindex="-1">Add an issue</h2><p class="help">${esc(scopeName())}</p><span class="lbl">What kind?</span><div class="opts" id="o-type">${TYPE_ORDER.map((k) => `<button class="opt" type="button" data-type="${k}" aria-pressed="${k === type}">${TYPES[k].label}</button>`).join('')}</div><span class="lbl">Where?</span><div class="opts" id="o-where">${areas.map((a, n) => `<button class="opt" type="button" data-where="${n}" aria-pressed="${n === 0}">${esc(a)}</button>`).join('')}</div><span class="lbl">How urgent?</span><div class="opts" id="o-sev">${sevs()}</div>${textField('What is it?', 'e.g. Spill by the towel wall', 'issue')}${saveRow()}`);
  $('o-type').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) { type = b.dataset.type; pressGroup(b); if (!sevTouched) { sev = type === 'hazard' ? 'High' : 'Medium'; $('o-sev').innerHTML = sevs(); } } });
  $('o-where').addEventListener('click', (e) => { const b = e.target.closest('[data-where]'); if (b) { where = areas[Number(b.dataset.where)]; pressGroup(b); } });
  $('o-sev').addEventListener('click', (e) => { const b = e.target.closest('[data-sev]'); if (b) { sev = b.dataset.sev; sevTouched = true; pressGroup(b); } });
  onSave(() => readText((v) => {
    change(() => S.issues.unshift({ id: uid(), floor: S.floor, team: S.team, type, where, sev, text: v, by: S.me, at: Date.now(), open: true }), `${TYPES[type].label} added.`);
    closeSheet({ next: 'issues' });
  }));
}

function jobSheet() {
  openSheet(`<h2 id="sheetTitle" tabindex="-1">Add a job</h2><p class="help">For ${esc(scopeName())}.</p>${textField('What needs doing?', 'e.g. Re-fold the towel wall', 'job')}${saveRow()}`);
  onSave(() => readText((v) => {
    change(() => S.todos.unshift({ id: uid(), floor: S.floor, team: S.team, text: v, by: S.me, done: null }), 'Job added.');
    closeSheet({ next: 'todo' });
  }));
}

function messageSheet() {
  openSheet(`<h2 id="sheetTitle" tabindex="-1">Add a message</h2><p class="help">For the Bridge board: ${esc(scopeName())}.</p>${textField('Message', 'e.g. Delivery at 11, two to the dock', 'message')}${saveRow()}`);
  onSave(() => readText((v) => {
    change(() => S.board.unshift({ id: uid(), floor: S.floor, team: S.team, text: v, by: S.me, at: Date.now() }), 'Message added.');
    closeSheet({ next: 'board' });
  }));
}

const ADD = { pick: addPicker, issue: issueSheet, job: jobSheet, message: messageSheet };

function meSheet() {
  let c = me().c;
  openSheet(`<h2 id="sheetTitle" tabindex="-1">Your colour</h2><p class="help">It shows beside your name on the jobs and notes you add.</p><div class="swatches" id="o-col">${COLOURS.map((x, n) => `<button class="swatch" type="button" data-c="${x}" aria-pressed="${x === c}" aria-label="${COLOUR_NAMES[n]}"${x === c ? ' data-first' : ''}></button>`).join('')}</div>${saveRow('Use this colour')}`);
  $('o-col').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { c = b.dataset.c; pressGroup(b); } });
  onSave(() => { closeSheet(); if (c !== me().c) change(() => { person(S.me).c = c; }, 'Your colour is updated.'); });
}

function summarySheet() {
  const d = scoped();
  const out = d.people.filter((p) => p.status === 'out');
  openSheet(`<h2 id="sheetTitle" tabindex="-1">Hand over to the next shift</h2><p class="help">${esc(scopeName())}. This is what they will see first.</p><span class="lbl">${plural(d.open.length, 'job')} still to do</span><ul class="sum">${d.open.map((t) => `<li>${esc(t.text)}</li>`).join('') || '<li>None. Nice work.</li>'}</ul><span class="lbl">${plural(d.issues.length, 'open issue')}</span><ul class="sum">${d.issues.map((i) => `<li><b>${TYPES[i.type].label}:</b> ${esc(i.text)}</li>`).join('') || '<li>None.</li>'}</ul><span class="lbl">${out.length} out today</span>${saveRow('Hand over')}`);
  onSave(() => { closeSheet(); toast('Handed over. Thank you. The next shift sees this first.'); });
}

/* ---------- Taps ---------- */

let calmUntil = 0;
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('.sheet, .toast')) return;
  const el = (sel) => t.closest(sel);
  let b;
  if ((b = el('[data-go]'))) { if (b.dataset.go === 'home') goHome(); else go(b.dataset.go); return; }
  if ((b = el('[data-add]'))) { ADD[b.dataset.add](); return; }
  if (el('#changeBtn')) { filterSheet(); return; }
  if (el('#handBtn')) { summarySheet(); return; }
  if (el('#meBtn')) { meSheet(); return; }
  if (el('#resetBtn')) { const before = snap(); S = { ...seed(), view: S.view }; render(); toast('Practice data reset.', () => { S = before; }); return; }
  /* A quick second tap would land on the next row's button as the list redraws: ignore it */
  if (el('[data-done], [data-undone], [data-sort]')) {
    if (performance.now() < calmUntil) return;
    calmUntil = performance.now() + 400;
  }
  if ((b = el('[data-done]'))) { const id = b.dataset.done; change(() => { S.todos.find((x) => x.id === id).done = { by: S.me, at: Date.now() }; }, 'Job marked done.'); return; }
  if ((b = el('[data-undone]'))) { const id = b.dataset.undone; change(() => { S.todos.find((x) => x.id === id).done = null; }, 'Job back on the list.'); return; }
  if ((b = el('[data-in]'))) { const p = person(b.dataset.in); if (p.status !== 'in') change(() => { p.status = 'in'; }, `${p.name} marked in.`); return; }
  if ((b = el('[data-out]'))) { const p = person(b.dataset.out); if (p.status !== 'out') change(() => { p.status = 'out'; }, `${p.name} marked out.`); return; }
  if ((b = el('[data-sort]'))) { const id = b.dataset.sort; change(() => { S.issues.find((x) => x.id === id).open = false; }, 'Issue marked sorted.'); }
});
/* Remember whether "Done today" is open across redraws */
document.addEventListener('toggle', (e) => { if (e.target.id === 'doneGrp') S.doneOpen = e.target.open; }, true);

/* ---------- Start ---------- */

/* After a reload, stay on the screen you were on (sheets start closed) */
S.view = SECTIONS[hist().view] ? hist().view : 'home';
history.replaceState({ view: S.view }, '');
render();

/* Install hint: only in a browser tab on iPhone or iPad, never inside the installed app */
const ios = 'standalone' in navigator;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('install').hidden = !ios || installed;
$('installClose').addEventListener('click', () => { $('install').hidden = true; });

/* Offline: the service worker keeps a copy of this app's own files. It never stores anything typed. */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
