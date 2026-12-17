'use strict';
/* GitHub Pages cannot send frame-ancestors or X-Frame-Options, so a copy framed by another site hides itself
   and cannot be clicked (clickjacking). At the top level nothing changes. */
if (window.top !== window.self) document.documentElement.hidden = true;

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
const GREY = COLOURS[9];
const COLOUR_NAMES = ['Blue', 'Green', 'Pink', 'Purple', 'Mustard', 'Orange', 'Teal', 'Lime', 'Red', 'Grey'];
const SEVS = ['High', 'Medium', 'Low'];
/* A new hazard starts as High; anything else as Medium, until the person picks */
const defaultSev = (type) => (type === 'hazard' ? 'High' : 'Medium');
const ROLES = { TL: 'Team leader', TM: 'Team manager', Partner: 'Partner' };
/* Service lead: each hour one team leader or manager on the floor is the person to go to. Practice rota runs 7am to 10pm. */
const OPEN_H = 7;
const CLOSE_H = 22;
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
  safety: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  doc: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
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
  safety: { title: 'Safety checks', icon: 'safety', help: 'Today’s checks for the whole floor. Mark each one OK or Problem. A problem goes on Floor issues.' },
};
/* Safety checks: one walk and one set of fire checks per floor per day, plus the fire alarm test once a week.
   Problem never makes a second list: it opens Add issue, already filled in, so it becomes an ordinary floor issue.
   The text filled in is checked against HEALTH in the tests, so it never sets off the health warning. */
const CHECKS = {
  walk: {
    title: 'Daily safety walk', short: 'Safety walk', doneBtn: 'Walk done',
    items: [
      { k: 'walkways', t: 'Walkways clear', s: 'No boxes, stock or trolleys in the aisles', where: 'Walkways', problem: 'Walkway blocked' },
      { k: 'cables', t: 'No trailing cables', s: 'Round tills, displays and cleaning kit', where: 'Tills', problem: 'Trailing cable' },
      { k: 'spills', t: 'Spills cleaned up', s: 'Floors dry, wet floor signs out if needed', where: 'Shop floor', problem: 'Spill on the floor' },
      { k: 'stock', t: 'Stock stacked safely', s: 'Nothing leaning or stacked too high', where: 'Stockroom', problem: 'Stock stacked unsafely' },
      { k: 'lights', t: 'Lighting working', s: 'No dark corners or flickering lights', where: 'Shop floor', problem: 'Lights not working' },
    ],
  },
  fire: {
    title: 'Fire checks', short: 'Fire checks', doneBtn: 'Fire checks done',
    items: [
      { k: 'exits', t: 'Fire exits clear and unlocked', s: 'And the way to them is clear', where: 'Fire exits', problem: 'Fire exit blocked or locked' },
      { k: 'doors', t: 'Fire doors closed', s: 'Not wedged or propped open', where: 'Fire doors', problem: 'Fire door wedged open' },
      { k: 'extinguishers', t: 'Extinguishers in place', s: 'On their stands, nothing in front', where: 'Extinguishers', problem: 'Extinguisher missing or blocked' },
      { k: 'callpoints', t: 'Call points clear', s: 'Nothing in front of the red alarm boxes', where: 'Call points', problem: 'Call point blocked' },
    ],
  },
};
/* Once a week, shown with the fire checks. Not doing it is a missed check, not a hazard. */
const ALARM = {
  k: 'alarm', t: 'Fire alarm test done', s: 'Once a week. Stays marked until Monday.',
  where: 'Whole floor', problem: 'Weekly fire alarm test not done', type: 'inspection',
};
/* Bridge board upload: one photo or PDF per floor or team per day, held in memory only */
const MAX_MB = 10;
const MAX_FILE = MAX_MB * 1024 * 1024;
const PHOTO = /^image\/(jpeg|png|webp|gif|heic|heif|avif)$/;
const PDF = 'application/pdf';
/* The most anyone can type in one job, message or issue (the real version enforces it on the server too) */
const MAX_TEXT = 500;
/* A nudge, not a filter: it asks once before saving text that looks like health information. */
const HEALTH = /\b(sick\w*|ill|illness\w*|unwell|poorly|stress\w*|hospital\w*|a&e|doctor\w*|gp|nurse|pregnan\w*|maternity|miscarr\w*|migraine\w*|covid|flu|virus|surgery|surgeries|mental|anxi\w*|depress\w*|panic|injur\w*|medic\w*|period\w*|cancer|chemo\w*|bereave\w*|funeral|therap\w*|counsell\w*|disab\w*|dentist|fit note)\b/i;

/* One entry per floor per hour, taking turns through that floor's team leaders and managers */
function rota(leads) {
  const r = {};
  for (const [floor, ids] of Object.entries(leads)) {
    r[floor] = [];
    for (let h = OPEN_H; h < CLOSE_H; h++) r[floor].push({ h, by: ids[(h - OPEN_H) % ids.length] });
  }
  return r;
}

/* Days and weeks for the checks and the board. The weekly alarm test is keyed by that week's Monday. */
const dayKey = (t = Date.now()) => new Date(t).toDateString();
const weekKey = (t = Date.now()) => {
  const d = new Date(t);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toDateString();
};
/* The day a check record belongs to: the alarm test is weekly, the rest daily */
const recDay = (kind) => (kind === 'alarm' ? weekKey() : dayKey());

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
      { id: 'i1', floor: '2', team: 'Linens', type: 'hazard', where: 'By the towel wall',
        text: 'Wet floor from a leaking display vase. Sign is out.', by: 'p2', at: at(8, 20), open: true, sev: 'High' },
      { id: 'i2', floor: '2', team: '', type: 'recall', where: 'Cookshop and Linens',
        text: 'Electric blanket, one batch. Take off sale, ask your team leader for the list.', by: 'p5', at: at(7, 50), open: true, sev: 'High' },
      { id: 'i3', floor: '2', team: '', type: 'inspection', where: 'Whole floor',
        text: 'Fire door check at 2pm. Keep exits clear.', by: 'p5', at: at(7, 55), open: true, sev: 'Medium' },
      { id: 'i4', floor: '2', team: 'Linens', type: 'move', where: 'Linens to Cookshop',
        text: 'Grace helping Cookshop 12–2.', by: 'p1', at: at(8, 5), open: true, sev: 'Low' },
      { id: 'i5', floor: '1', team: 'Haberdashery', type: 'hazard', where: 'Workshop doorway',
        text: 'Loose carpet edge. Taped, maintenance called.', by: 'p8', at: at(8, 15), open: true, sev: 'Medium' },
    ],
    /* Safety checks: { id, floor, kind: walk | fire | alarm, day (the Monday for alarm), marks: { item: ok | problem }, done: { by, at } | null }.
       "done.by" is the one name kept, as "completed by". Marks keep no names. */
    checks: [
      {
        id: 'c1', floor: '1', kind: 'walk', day: dayKey(),
        marks: Object.fromEntries(CHECKS.walk.items.map((x) => [x.k, 'ok'])), done: { by: 'p8', at: at(9, 15) },
      },
    ],
    /* Today's bridge board: { id, floor, team, day, file (the File itself, never a URL), name, size, type, by, at } */
    uploads: [],
    rota: rota({ g: ['p12'], 1: ['p8'], 2: ['p5', 'p1', 'p7'], 3: ['p14'] }),
  };
}

let S = seed();
/* Practice sign-in: you pick a made-up person. No names, passwords or codes are asked for, and nothing is kept. */
let signedIn = false;
const $ = (id) => document.getElementById(id);
const focusTitle = () => $('title').focus({ preventScroll: true });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (k, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const person = (id) => S.people.find((p) => p.id === id) ?? { name: 'Someone', c: GREY };
const me = () => person(S.me);
const floorName = (id) => FLOORS.find((f) => f.id === id)?.name ?? '';
const scopeName = () => `${floorName(S.floor)} · ${S.team || 'All teams'}`;
const time = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dot = (p) => `<span class="dot" data-c="${esc(p.c)}" aria-hidden="true"></span>`;
const by = (id, extra) => { const p = person(id); return `<span class="by">${dot(p)}${esc(p.name)}${extra ? ' · ' + esc(extra) : ''}</span>`; };
const clock = (h) => `${h % 12 || 12}${h < 12 || h === 24 ? 'am' : 'pm'}`;
const leadNow = () => {
  const h = new Date().getHours();
  return (S.rota[S.floor] ?? []).find((x) => x.h === h) ?? null;
};
const leadName = (l) => `${esc(person(l.by).name)}${l.by === S.me ? ' (you)' : ''}`;
const leadLine = () => { const l = leadNow(); return l ? `Service lead until ${clock(l.h + 1)}: ${dot(person(l.by))}${leadName(l)}` : 'No service lead now'; };
const tellLead = (l) => (l.by === S.me ? 'You are the service lead.' : `Tell ${dot(person(l.by))}${esc(person(l.by).name)}, service lead.`);
/* Who may mark whom: Partners only themselves; team leaders and managers anyone on their own floor */
const canMark = (p) => p.id === S.me || (['TL', 'TM'].includes(me().role) && p.floor === me().floor);
const inScope = (x) => x.floor === S.floor && (!x.team || !S.team || x.team === S.team);
const isUrgent = (i) => i.open && i.sev === 'High' && (i.type === 'hazard' || i.type === 'recall');
const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');
/* Colours sit in data attributes and are applied here, so the page needs no inline styles (strict CSP). */
const paint = (root) => {
  for (const el of root.querySelectorAll('[data-c]')) el.style.setProperty('--c', el.dataset.c);
  for (const el of root.querySelectorAll('[data-p]')) el.style.setProperty('--p', el.dataset.p);
};

/* Open issues: urgent first, then by kind, then by urgency, then newest first */
const issueOrder = (a, b) => Number(isUrgent(b)) - Number(isUrgent(a))
  || TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)
  || SEVS.indexOf(a.sev) - SEVS.indexOf(b.sev)
  || b.at - a.at;
/* Only today's messages and today's done jobs: an app left open overnight starts the new day clean */
const isToday = (t) => dayKey(t) === dayKey();
function scoped() {
  const board = S.board.filter((m) => inScope(m) && isToday(m.at)).sort((a, b) => b.at - a.at);
  const todos = S.todos.filter((t) => inScope(t) && (!t.done || isToday(t.done.at)));
  const open = todos.filter((t) => !t.done);
  const done = todos.filter((t) => t.done);
  const people = S.people.filter(inScope);
  const ins = people.filter((p) => p.status === 'in').length;
  const issues = S.issues.filter((i) => inScope(i) && i.open).sort(issueOrder);
  return { board, todos, open, done, people, ins, issues, urgent: issues.filter(isUrgent) };
}

/* ---------- Safety checks ---------- */

/* Checks belong to the whole floor, so every team on the floor sees the same record */
const checkRec = (kind) => S.checks.find((c) => c.floor === S.floor && c.kind === kind && c.day === recDay(kind)) ?? null;
const isDone = (kind) => !!checkRec(kind)?.done;
/* Called only inside change(), so making the record can be undone too */
function needRec(kind) {
  let r = checkRec(kind);
  if (!r) {
    r = { id: uid(), floor: S.floor, kind, day: recDay(kind), marks: {}, done: null };
    S.checks.push(r);
  }
  return r;
}
/* Like Who's in: you do the checks only for your own floor; other floors are shown, not changed */
const canCheck = () => me().floor === S.floor;
const markOf = (kind, k) => checkRec(kind)?.marks[k] ?? '';
const itemOf = (kind, k) => (kind === 'alarm' ? ALARM : CHECKS[kind].items.find((x) => x.k === k));
/* How many still need OK or Problem; the fire checks include this week's alarm test */
const checksLeft = (kind) => CHECKS[kind].items.filter((x) => !markOf(kind, x.k)).length + (kind === 'fire' && !markOf('alarm', 'alarm') ? 1 : 0);
const checkLine = (kind) => {
  const done = checkRec(kind)?.done;
  return done ? `${kind === 'walk' ? 'Walk' : 'Fire checks'} done at ${time(done.at)}` : `${CHECKS[kind].short}: not done today`;
};
let nudge = null;

/* ---------- Bridge board upload ----------
   The file is kept in memory only, as the File the phone gave us. Its object URL lives outside S (undo
   restores S from a copy), is made when the board is drawn and revoked as soon as the upload leaves S:
   on Replace, Remove, Reset, Sign out, a new day, or Undo of an add. Every upload has a new id, so the URL is
   kept by id: an Undo of something else keeps it. Undo of a Remove or Replace brings the old id back and makes a new URL. */
const fileUrls = new Map();
function fileUrl(u) {
  const had = fileUrls.get(u.id);
  if (had) return had.url;
  /* A PDF is opened with its type pinned, so the browser never treats it as a web page */
  const url = URL.createObjectURL(u.type === PDF ? new Blob([u.file], { type: PDF }) : u.file);
  fileUrls.set(u.id, { url });
  return url;
}
/* Called on every redraw: frees the URL of any upload no longer in S */
function dropUrls() {
  for (const [id, had] of fileUrls) {
    if (!S.uploads.some((u) => u.id === id)) {
      URL.revokeObjectURL(had.url);
      fileUrls.delete(id);
    }
  }
}
/* A new day: yesterday's board files leave memory (the next redraw frees their URLs). Messages and done jobs
   from earlier days stay in S, so Undo still works, but only today's are shown. */
function rollDay() {
  const today = dayKey();
  if (S.uploads.some((u) => u.day !== today)) S.uploads = S.uploads.filter((u) => u.day === today);
}
/* One board per floor or team per day: All teams has its own */
const todayBoard = () => S.uploads.find((u) => u.floor === S.floor && u.team === S.team && u.day === dayKey()) ?? null;
const size = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
let boardMsg = '';

/* ---------- Screens ---------- */

/* Small builders for markup used in many places. They take markup, not text: escape anything typed with esc() first. */
const CHEV = svg('chev', 'i chev');
const words = (title, line) => `<span class="txt"><b>${title}</b><small>${line}</small></span>`;
/* A row that opens or does something: extra class, attributes, a leading icon or dot, its words, and a chevron unless chev is false */
const rowBtn = ({ cls = '', attrs, lead = '', title, line, chev = true }) =>
  `<button class="row${cls}" type="button" ${attrs}>${lead}${words(title, line)}${chev ? CHEV : ''}</button>`;
/* A two-way switch (In / Out, OK / Problem) and its buttons */
const segBtn = (attrs, on, label) => `<button type="button" ${attrs} aria-pressed="${on}">${label}</button>`;
const seg = (name, ...btns) => `<span class="seg" role="group" aria-label="${name}">${btns.join('')}</span>`;

function bandSignIn() {
  return '<h1 id="title" tabindex="-1">Handover</h1>';
}
function signInView() {
  return '<p class="intro">In the real app you’ll sign in with your work account.</p>' +
    '<p class="help">This practice version lets you pick a made-up team leader or manager instead.</p>';
}
function bandHome() {
  const changeBtn = '<button class="btn" type="button" id="changeBtn" aria-label="Change floor or team">Change</button>';
  return `<p class="kicker">Handover</p><div class="line"><h1 id="title" tabindex="-1">${esc(scopeName())}</h1>${changeBtn}</div>`;
}
function bandSection(sec) {
  return `<button class="back" type="button" data-go="home">${svg('back')}Home</button>` +
    `<div class="line"><h1 id="title" tabindex="-1">${sec.title}</h1><span class="where">${esc(scopeName())}</span></div>`;
}

function homeView(d) {
  const todoLine = !d.todos.length ? 'No jobs yet' : !d.open.length ? 'All done' : `${plural(d.open.length, 'job')} left · ${d.done.length} done`;
  /* Safety checks come first in the day: until both are done they take the red card at the top,
     and urgent issues show in red on the Floor issues row instead. Once done, the row sits in the list. */
  const checksDue = !isDone('walk') || !isDone('fire');
  const hot = checksDue && d.urgent.length > 0;
  const issuesLine = hot
    ? `${plural(d.urgent.length, 'needs', 'need')} action now · ${d.issues.length} open`
    : d.issues.length ? `${d.issues.length} open` : 'None open';
  const rows = [
    ['board', d.board.length ? `${plural(d.board.length, 'message')} today` : 'No messages yet'],
    ['todo', todoLine],
    ['who', d.people.length ? `${d.ins} of ${d.people.length} in` : 'No one added yet'],
    ['issues', issuesLine],
  ];
  if (!checksDue) rows.push(['safety', `${checkLine('walk')}<br>${checkLine('fire')}`]);
  const l = leadNow();
  const leadHint = !l ? `Next lead from ${clock(OPEN_H)}. Tap for the rota.`
    : l.by === S.me ? 'Others tell you first. Tap for the rota.'
    : 'Tell them first if something is urgent. Tap for the rota.';
  const lead = rowBtn({ cls: ' lead', attrs: 'id="leadBtn"', title: leadLine(), line: leadHint });
  const dueLine = (k) => (isDone(k) ? checkLine(k) : `${CHECKS[k].short}: ${plural(checksLeft(k), 'check')} left`);
  const urgentLines = () => {
    const lines = d.urgent.slice(0, 2).map((i) => `${TYPES[i.type].label} · ${esc(i.where)}`);
    if (d.urgent.length > 2) lines.push(`and ${d.urgent.length - 2} more`);
    if (l) lines.push(tellLead(l));
    return lines.join('<br>');
  };
  const urgent = checksDue
    ? rowBtn({ cls: ' urgent safety', attrs: 'data-go="safety"', lead: svg(SECTIONS.safety.icon), title: 'Safety checks not done',
      line: `${dueLine('walk')}<br>${dueLine('fire')}<br>Do these first thing.` })
    : d.urgent.length
    ? rowBtn({ cls: ' urgent', attrs: 'data-go="issues"', lead: svg('issue'),
      title: `${plural(d.urgent.length, 'issue needs', 'issues need')} action now`, line: urgentLines() })
    : '';
  const main = rows.map(([k, line]) =>
    rowBtn({ cls: hot && k === 'issues' ? ' hot' : '', attrs: `data-go="${k}"`, lead: svg(SECTIONS[k].icon), title: SECTIONS[k].title, line }));
  const minor = [
    rowBtn({ attrs: 'id="meBtn"', lead: dot(me()), title: 'Your colour', line: `${esc(me().name)} · ${ROLES[me().role]}` }),
    rowBtn({ attrs: 'id="resetBtn"', title: 'Reset practice data', line: 'Puts back the made-up examples', chev: false }),
    rowBtn({ attrs: 'id="signOutBtn"', title: 'Sign out', line: 'Also clears the practice data', chev: false }),
  ];
  const list = (cls, items) => `<ul class="${cls}">${items.map((r) => `<li>${r}</li>`).join('')}</ul>`;
  return lead + urgent + list('list', main) + list('list minor', minor);
}

function boardUpload() {
  const u = todayBoard();
  const err = boardMsg ? `<p class="err on" id="boardErr" role="alert">${esc(boardMsg)}</p>` : '';
  const keep = '<p class="keep">Practice only: the file stays on this phone and is gone when you close the app. ' +
    'Don’t photograph names or customer details.</p>';
  if (!u) {
    return '<div class="upload"><button class="btn wide big" type="button" id="boardAdd">Add today’s board</button>' +
      `<p class="prompt">Take a photo of the board, or pick a photo or PDF. Up to ${MAX_MB} MB.</p>${err}${keep}</div>`;
  }
  const shown = u.type === PDF
    ? `<div class="file">${svg('doc')}${words(esc(u.name), `PDF · ${size(u.size)}`)}` +
      `<button class="btn" type="button" id="boardOpen" aria-label="Open ${esc(u.name)}">Open</button></div>`
    : `<img class="board-img" id="boardImg" src="${esc(fileUrl(u))}" alt="Photo of today’s bridge board">`;
  const pair = '<div class="pair"><button class="btn" type="button" id="boardReplace">Replace</button>' +
    '<button class="btn" type="button" id="boardRemove">Remove</button></div>';
  return `<div class="upload"><span class="lbl">Today’s board</span>${shown}${by(u.by, `added at ${time(u.at)}`)}${pair}${err}${keep}</div>`;
}

function boardView(d) {
  return boardUpload() + '<h2 class="sub">Messages</h2>' + (d.board.length
    ? `<ul class="list">${d.board.map((m) => `<li class="msg"><p>${esc(m.text)}</p>${by(m.by, time(m.at))}</li>`).join('')}</ul>`
    : '<p class="empty">No messages yet today.</p>');
}

function todoView(d) {
  const share = d.todos.length ? d.done.length / d.todos.length : 0;
  const bar = `<span class="bar" aria-hidden="true"><i data-p="${share}"></i></span>`;
  const head = d.todos.length ? `<div class="progress"><b class="num">${d.done.length} of ${d.todos.length} done</b>${bar}</div>` : '';
  const openRow = (t) => `<li class="row"><span class="txt"><b>${esc(t.text)}</b>${by(t.by)}</span>` +
    `<button class="btn go" type="button" data-done="${esc(t.id)}" aria-label="Done: ${esc(t.text)}">Done</button></li>`;
  const doneRow = (t) => `<li class="row"><span class="txt"><b>${esc(t.text)}</b>${by(t.done.by, `done at ${time(t.done.at)}`)}</span>` +
    `<button class="btn" type="button" data-undone="${esc(t.id)}" aria-label="Put back: ${esc(t.text)}">Put back</button></li>`;
  const open = d.open.length
    ? `<ul class="list">${d.open.map(openRow).join('')}</ul>`
    : `<p class="empty">${d.todos.length ? 'No jobs left.' : 'No jobs yet.'}</p>`;
  const done = d.done.length
    ? `<details class="done" id="doneGrp"${S.doneOpen ? ' open' : ''}><summary>Done today (${d.done.length})${CHEV}</summary>` +
      `<ul class="list">${d.done.map(doneRow).join('')}</ul></details>`
    : '';
  return head + open + done;
}

function whoView(d) {
  const inOut = (p) => (canMark(p)
    ? seg(esc(p.name), segBtn(`data-in="${esc(p.id)}"`, p.status === 'in', 'In'), segBtn(`data-out="${esc(p.id)}"`, p.status === 'out', 'Out'))
    : `<span class="state">${p.status === 'in' ? 'In' : 'Out'}</span>`);
  const limit = me().role === 'Partner' ? 'You can mark only yourself in or out.' : `You can only mark people on the ${esc(floorName(me().floor))}.`;
  const note = d.people.some((p) => !canMark(p)) ? `<p class="help">${limit}</p>` : '';
  const row = (p) => `<li class="row">${words(`${dot(p)}${esc(p.name)}${p.id === S.me ? ' (you)' : ''}`, `${ROLES[p.role]} · ${esc(p.team)}`)}${inOut(p)}</li>`;
  return d.people.length ? `${note}<ul class="list">${d.people.map(row).join('')}</ul>` : '<p class="empty">No one added for this team yet.</p>';
}

function issueItem(i) {
  const T = TYPES[i.type];
  const urgent = isUrgent(i);
  const l = urgent && leadNow();
  return `<li class="issue${urgent ? ' urgent' : ''}">` +
    `<div class="top"><span class="kind">${svg(T.icon)}${T.label}</span>` +
    `<span class="sev">${esc(i.sev)}</span><span class="place">${esc(i.where)}</span></div>` +
    `<p>${esc(i.text)}</p>${l ? `<span class="go-to">${tellLead(l)}</span>` : ''}` +
    `<div class="foot">${by(i.by, time(i.at))}<button class="btn" type="button" data-sort="${esc(i.id)}">Mark sorted</button></div></li>`;
}
function issuesView(d) {
  return d.issues.length
    ? `<ul class="list">${d.issues.map(issueItem).join('')}</ul>`
    : '<p class="empty">No issues on this floor. Spot one? Tap Add issue.</p>';
}

function checkRow(kind, x, can) {
  const got = markOf(kind, x.k);
  const id = esc(`${kind}:${x.k}`);
  const ctl = can
    ? seg(esc(x.t), segBtn(`data-ok="${id}"`, got === 'ok', 'OK'), segBtn(`class="bad" data-problem="${id}"`, got === 'problem', 'Problem'))
    : `<span class="state${got === 'problem' ? ' bad' : ''}">${got === 'ok' ? 'OK' : got === 'problem' ? 'Problem' : 'Not yet'}</span>`;
  return `<li class="row check">${words(x.t, got === 'problem' ? 'Problem: on Floor issues' : x.s)}${ctl}</li>`;
}

function checkBlock(kind, may) {
  const C = CHECKS[kind];
  const done = checkRec(kind)?.done;
  /* Once done, the marks are shown as words. Undo on the message puts it back. */
  const can = may && !done;
  const rows = C.items.map((x) => checkRow(kind, x, can));
  if (kind === 'fire') rows.push(checkRow('alarm', ALARM, can));
  const left = checksLeft(kind);
  const status = done
    ? `<div class="status done"><b>${checkLine(kind)}</b>` +
      `<span class="by">Completed by&nbsp;${dot(person(done.by))}${esc(person(done.by).name)}</span></div>`
    : `<div class="status"><b>Not done today</b><small>${left ? `${plural(left, 'check')} to mark` : `All marked. Tap ${C.doneBtn}.`}</small></div>`;
  const warn = nudge === kind && left ? `<p class="err on" role="alert">Mark the ${plural(left, 'check')} still left first.</p>` : '';
  const foot = can ? `<div class="finish"><button class="btn go wide big" type="button" data-finish="${esc(kind)}">${C.doneBtn}</button>${warn}</div>` : '';
  return `<h2 class="sub">${C.title}</h2>${status}<ul class="list">${rows.join('')}</ul>${foot}`;
}

function safetyView() {
  const may = canCheck();
  const note = may ? '' : `<p class="help">You can only do checks for the ${esc(floorName(me().floor))}. ` +
    `This shows how the ${esc(floorName(S.floor))} is doing.</p>`;
  return note + checkBlock('walk', may) + checkBlock('fire', may);
}

const VIEWS = { board: boardView, todo: todoView, who: whoView, issues: issuesView, safety: safetyView };

/* Row buttons that take a row off its list (Done, Put back, Mark sorted): a quick second tap is ignored and the row fades as it leaves */
const LEAVE_KEYS = ['data-done', 'data-undone', 'data-sort'];
const attrSel = (keys) => keys.map((k) => `[${k}]`).join(', ');
const LEAVE_SEL = attrSel(LEAVE_KEYS);
/* Redraw the screen, keeping keyboard and screen-reader focus on the same control where it still exists. */
const FOCUS_KEYS = ['data-go', 'data-add', ...LEAVE_KEYS, 'data-in', 'data-out', 'data-ok', 'data-problem', 'data-finish'];
const onScreen = (el) => !!el && el !== document.body && ($('app').contains(el) || $('dock').contains(el));
function focusKey(el) {
  if (!onScreen(el)) return null;
  if (el.id) return `#${el.id}`;
  const k = FOCUS_KEYS.find((a) => el.hasAttribute(a));
  return k ? `[${k}="${CSS.escape(el.getAttribute(k))}"]` : null;
}
const refocus = (key) => { const el = key && document.querySelector(key); (el || $('title')).focus({ preventScroll: true }); };

function render() {
  const had = document.activeElement;
  const key = onScreen(had) ? focusKey(had) || '#title' : null;
  dropUrls();
  const m = motionBefore();
  const d = scoped();
  const sec = signedIn && SECTIONS[S.view];
  $('band').innerHTML = !signedIn ? bandSignIn() : sec ? bandSection(sec) : bandHome();
  $('view').innerHTML = !signedIn ? signInView() : sec ? `<p class="help">${sec.help}</p>${VIEWS[S.view](d)}` : homeView(d);
  $('dock').innerHTML = !signedIn
    ? '<button class="btn primary" type="button" id="signInBtn">Sign in (practice)</button>'
    : !sec
    ? '<button class="btn add" type="button" data-add="pick">+ Add</button><button class="btn primary" type="button" id="handBtn">Hand over</button>'
    : sec.add ? `<button class="btn primary" type="button" data-add="${esc(sec.add)}">+ Add ${esc(sec.add)}</button>` : '';
  document.title = sec ? `${sec.title} · Handover` : 'Handover';
  paint(document);
  if (key && !had.isConnected) refocus(key);
  motionAfter(m);
}

/* Screens and sheets use in-app history, so Android's back button closes a sheet or returns Home
   instead of leaving the app. The address shown never changes. */
const hist = () => history.state ?? {};
function go(view, { push = true } = {}) {
  if (view === S.view) return;
  flushHold();
  S.view = view;
  boardMsg = '';
  nudge = null;
  if (push) history.pushState({ view }, '');
  render();
  window.scrollTo(0, 0);
  focusTitle();
  screenIn(view === 'home' ? -1 : 1);
}
window.addEventListener('popstate', () => {
  if (sheetOpen()) closeSheet({ fromHistory: true });
  go(hist().view || 'home', { push: false });
});
function goHome() { if (hist().view && hist().view !== 'home') history.back(); else go('home', { push: false }); }

/* ---------- Toast with Undo: 8 seconds, 10 with Undo, held while focused or while the pointer is on it ---------- */

const TOAST_MS = 8000;
const UNDO_TOAST_MS = 10000;
/* While held, it checks again this often */
const TOAST_HOLD_MS = 2000;
const canHover = matchMedia('(hover: hover)');
let toastTimer = null;
let undoFn = null;
function toast(text, undo) {
  /* Clear first so the same message twice in a row is announced again. Screen readers also hear when Undo is there. */
  $('toastText').textContent = '';
  $('toastHint').textContent = '';
  requestAnimationFrame(() => {
    $('toastText').textContent = text;
    $('toastHint').textContent = undo ? ' Undo available.' : '';
  });
  undoFn = undo ?? null;
  $('undoBtn').hidden = !undo;
  if ($('toast').classList.contains('on')) toastSwap();
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, undo ? UNDO_TOAST_MS : TOAST_MS);
}
const toastHeld = () => $('toast').contains(document.activeElement) || (!!undoFn && canHover.matches && $('toast').matches(':hover'));
function hideToast(force) {
  clearTimeout(toastTimer);
  if (!force && toastHeld()) {
    toastTimer = setTimeout(hideToast, TOAST_HOLD_MS);
    return;
  }
  $('toast').classList.remove('on');
  undoFn = null;
}
$('undoBtn').addEventListener('click', () => {
  if (!undoFn) return;
  bringingBack(null, () => {
    undoFn();
    render();
  });
  toast('Undone.');
  focusTitle();
});
const snap = () => structuredClone(S);
/* Every change can be undone once. Undo keeps you on the screen you are on, so the screen and Back stay in step. */
const restore = (before) => { S = { ...before, view: S.view, doneOpen: S.doneOpen }; };
/* hold: the Done or Mark sorted button tapped. The row then holds still for a moment before the change is made (see tick). */
function change(fn, msg, { hold = null } = {}) {
  if (hold) {
    tick(hold, () => change(fn, msg));
    return;
  }
  const before = snap();
  fn();
  render();
  toast(msg, () => restore(before));
}

/* ---------- Sheets ---------- */

/* Focus moves into a new sheet once it has started to slide in */
const SHEET_FOCUS_MS = 60;
let returnKey = null;
let pending = null;
const sheetOpen = () => $('sheet').classList.contains('on');
function openSheet(html) {
  flushHold();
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
  setTimeout(() => ($('sheet').querySelector('textarea, [data-first]') ?? $('sheetTitle')).focus({ preventScroll: true }), SHEET_FOCUS_MS);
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
  /* Emptied once the slide out has finished */
  setTimeout(() => { if (!sheetOpen()) $('sheetBody').innerHTML = ''; }, ms('--dur-slow') + 20);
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
/* Swipe the sheet down by its handle to close it. The sheet follows the finger and the scrim fades in step;
   pulling up gives a little and springs back. Let go past a third of the way (120px at most), or flick down, and it closes. */
{
  const sh = $('sheet');
  const sc = $('scrim');
  const grab = $('grab');
  /* Distances in px, speeds in px per ms (down is positive) */
  const MAX_PULL = 120; /* closes past a third of the sheet, or this far, whichever is less */
  const GIVE = 16; /* pulling up gives at most this much */
  const GIVE_EASE = 48;
  const FLICK_SPEED = 0.5; /* a flick down this fast closes it... */
  const FLICK_MIN = 16; /* ...once it has moved this far */
  const UP_SPEED = -0.1; /* moving up this fast at release keeps it open */
  const SAMPLE_MS = 100;
  let drag = null;
  const follow = () => {
    drag.raf = 0;
    sh.style.setProperty('transform', `translateY(${drag.y}px)`);
    sc.style.setProperty('opacity', String(Math.max(0, 1 - drag.y / drag.h)));
  };
  grab.addEventListener('pointerdown', (e) => {
    if (!sheetOpen() || drag) return;
    drag = { y0: e.clientY, y: 0, h: sh.offsetHeight || 1, raf: 0, trail: [[e.clientY, e.timeStamp]] };
    sh.classList.add('drag');
    sc.classList.add('drag');
    grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y0;
    drag.y = dy >= 0 ? dy : -GIVE * (1 - Math.exp(dy / GIVE_EASE));
    drag.trail.push([e.clientY, e.timeStamp]);
    if (drag.trail.length > 6) drag.trail.shift();
    if (!drag.raf) drag.raf = requestAnimationFrame(follow);
  });
  const end = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.raf);
    /* Speed over the last SAMPLE_MS */
    const recent = d.trail.filter(([, t]) => e.timeStamp - t < SAMPLE_MS);
    const [y1, t1] = recent[0] ?? [e.clientY, e.timeStamp];
    const v = (e.clientY - y1) / Math.max(16, e.timeStamp - t1);
    sh.classList.remove('drag');
    sc.classList.remove('drag');
    sh.style.removeProperty('transform');
    sc.style.removeProperty('opacity');
    const closes = d.y > Math.min(d.h / 3, MAX_PULL) || (v > FLICK_SPEED && d.y > FLICK_MIN);
    if (e.type !== 'pointerup' || d.y <= 0 || v < UP_SPEED || !closes) return;
    sh.classList.add('flick');
    sc.classList.add('flick');
    closeSheet();
    setTimeout(() => { sh.classList.remove('flick'); sc.classList.remove('flick'); }, ms('--dur-slow'));
  };
  grab.addEventListener('pointerup', end);
  grab.addEventListener('pointercancel', end);
}

const pressGroup = (el) => {
  for (const b of el.parentElement.querySelectorAll('[aria-pressed]')) b.setAttribute('aria-pressed', String(b === el));
};
/* Sheet markup used again and again: the title (focused when there is nothing better), options, and the button rows */
const sheetHead = (title, help) => `<h2 id="sheetTitle" tabindex="-1">${title}</h2>${help === undefined ? '' : `<p class="help">${help}</p>`}`;
const optBtn = (attrs, on, label, first = false) =>
  `<button class="opt" type="button" ${attrs} aria-pressed="${on}"${first ? ' data-first' : ''}>${label}</button>`;
/* A labelled set of options: the label names the group for screen readers */
const optGroup = (key, label, opts) =>
  `<span class="lbl" id="l-${key}">${label}</span><div class="opts" id="o-${key}" role="group" aria-labelledby="l-${key}">${opts}</div>`;
const cancelRow = (label = 'Cancel') => `<div class="actions"><button class="btn wide big" type="button" data-close>${label}</button></div>`;
const textField = (label, example, what) =>
  `<label class="lbl" for="f-text">${label}</label>` +
  `<textarea id="f-text" maxlength="${MAX_TEXT}" placeholder="${example}" spellcheck="false" autocomplete="off" aria-describedby="f-prompt"></textarea>` +
  '<p class="prompt" id="f-prompt">Never write why someone is off or moved, or anything about health.</p>' +
  '<p class="warn" id="f-warn">This may be health information. Take it out, or take out any names and tap Save again.</p>' +
  `<p class="err" id="f-err">Please type what the ${what} is.</p>` +
  '<p class="sr" id="f-live" aria-live="assertive"></p>';
/* Cancel left, main action right: the same order as Home's dock, and in thumb reach */
const saveRow = (label = 'Save') =>
  '<div class="actions pair"><button class="btn wide big" type="button" data-close>Cancel</button>' +
  `<button class="btn primary wide big" type="button" id="f-save">${label}</button></div>`;
/* The text box's description is its prompt plus whichever error or warning is showing, so it is read again on return */
function describe(ta) {
  const showing = ['f-err', 'f-warn'].filter((id) => $(id).classList.contains('on'));
  ta.setAttribute('aria-describedby', ['f-prompt', ...showing].join(' '));
}
function readText(onOk) {
  if (!sheetOpen()) return;
  const ta = $('f-text');
  const v = ta.value.trim();
  const say = (el, on) => {
    $(el).classList.toggle('on', on);
    if (on) $('f-live').textContent = $(el).textContent;
    describe(ta);
  };
  say('f-err', !v);
  if (v) ta.removeAttribute('aria-invalid'); else ta.setAttribute('aria-invalid', 'true');
  if (!v) {
    ta.focus();
    return;
  }
  if (HEALTH.test(v) && ta.dataset.warned !== v) {
    ta.dataset.warned = v;
    say('f-warn', true);
    ta.focus();
    return;
  }
  onOk(v);
}
/* Editing the text clears old warnings */
document.addEventListener('input', (e) => {
  const ta = e.target;
  if (ta.id !== 'f-text') return;
  $('f-err').classList.remove('on');
  ta.removeAttribute('aria-invalid');
  if (ta.value.trim() !== ta.dataset.warned) $('f-warn').classList.remove('on');
  describe(ta);
});
function onSave(fn) { $('f-save').addEventListener('click', () => { if (sheetOpen()) fn(); }); }

function addPicker() {
  const opt = (k, icon, title, line) => `<li>${rowBtn({ attrs: `data-pick="${k}"${k === 'issue' ? ' data-first' : ''}`, lead: svg(icon), title, line })}</li>`;
  const opts = opt('issue', 'issue', 'An issue', 'Hazard, recall, check, move') +
    opt('job', 'todo', 'A job', 'For your team’s list') +
    opt('message', 'board', 'A message', 'For the Bridge board');
  openSheet(`${sheetHead('What do you want to add?')}<ul class="list">${opts}</ul>${cancelRow()}`);
  $('sheetBody').querySelector('.list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (b) ADD[b.dataset.pick]();
  });
}

const PICK_PAUSE_MS = 180;
function filterSheet() {
  let f = S.floor;
  let t = S.team;
  const teamsHtml = () => optBtn('data-team=""', !t, 'All teams') +
    FLOORS.find((x) => x.id === f).teams.map((n) => optBtn(`data-team="${esc(n)}"`, t === n, esc(n))).join('');
  const floors = FLOORS.map((x) => optBtn(`data-floor="${esc(x.id)}"`, x.id === f, esc(x.name), x.id === f)).join('');
  openSheet(sheetHead('What do you want to see?', 'Pick your floor, then tap your team to apply it.') +
    optGroup('floor', 'Floor', floors) +
    optGroup('team', 'Team', teamsHtml()) +
    cancelRow());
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
    /* A short pause so the tick is seen before the sheet closes (with reduced motion too: nothing moves, it just waits) */
    pending = setTimeout(() => {
      pending = null;
      closeSheet();
      change(() => { S.floor = f; S.team = t; }, `Now showing ${floorName(f)} · ${t || 'All teams'}.`);
    }, PICK_PAUSE_MS);
  });
}

/* pre (from Safety checks): kind, place and text filled in, for the whole floor, and back to Safety checks
   after saving. pre.then runs inside the same change, so one Undo takes back both the issue and the mark. */
function issueSheet(pre = {}) {
  let type = pre.type ?? 'hazard';
  let sev = defaultSev(type);
  let sevTouched = false;
  const team = pre.where ? '' : S.team;
  const base = [team ? `${team} area` : floorName(S.floor), 'Stockroom', 'Fitting rooms', 'Escalator', 'Tills'];
  const areas = pre.where ? [pre.where, ...base.filter((a) => a !== pre.where)] : base;
  let where = areas[0];
  const sevs = () => SEVS.map((x) => optBtn(`data-sev="${x}"`, x === sev, x)).join('');
  const types = TYPE_ORDER.map((k) => optBtn(`data-type="${k}"`, k === type, TYPES[k].label)).join('');
  const places = areas.map((a, n) => optBtn(`data-where="${n}"`, n === 0, esc(a))).join('');
  openSheet(sheetHead('Add an issue', pre.help ? esc(pre.help) : `For ${esc(scopeName())}.`) +
    optGroup('type', 'What kind?', types) +
    optGroup('where', 'Where?', places) +
    optGroup('sev', 'How urgent?', sevs()) +
    textField('What is it?', 'e.g. Spill by the towel wall', 'issue') +
    saveRow());
  $('o-type').addEventListener('click', (e) => {
    const b = e.target.closest('[data-type]');
    if (!b) return;
    type = b.dataset.type;
    pressGroup(b);
    if (!sevTouched) {
      sev = defaultSev(type);
      $('o-sev').innerHTML = sevs();
    }
  });
  $('o-where').addEventListener('click', (e) => {
    const b = e.target.closest('[data-where]');
    if (!b) return;
    where = areas[Number(b.dataset.where)];
    pressGroup(b);
  });
  $('o-sev').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sev]');
    if (!b) return;
    sev = b.dataset.sev;
    sevTouched = true;
    pressGroup(b);
  });
  if (pre.text) $('f-text').value = pre.text;
  onSave(() => readText((v) => {
    change(() => {
      S.issues.unshift({ id: uid(), floor: S.floor, team, type, where, sev, text: v, by: S.me, at: Date.now(), open: true });
      pre.then?.();
    }, pre.msg ?? `${TYPES[type].label} added.`);
    closeSheet(pre.then ? {} : { next: 'issues' });
  }));
}

/* Problem on a check: the ordinary Add issue sheet, filled in. Cancel leaves the check unmarked. */
function problemSheet(kind, x) {
  issueSheet({
    type: x.type ?? 'hazard', where: x.where, text: x.problem,
    help: `${x.t}: problem. It goes on Floor issues for the whole ${floorName(S.floor)}. Change the words if you need to.`,
    msg: 'Problem added to Floor issues.',
    then: () => { needRec(kind).marks[x.k] = 'problem'; nudge = null; },
  });
}

function jobSheet() {
  openSheet(sheetHead('Add a job', `For ${esc(scopeName())}.`) + textField('What needs doing?', 'e.g. Re-fold the towel wall', 'job') + saveRow());
  onSave(() => readText((v) => {
    change(() => S.todos.unshift({ id: uid(), floor: S.floor, team: S.team, text: v, by: S.me, done: null }), 'Job added.');
    closeSheet({ next: 'todo' });
  }));
}

function messageSheet() {
  openSheet(sheetHead('Add a message', `For the Bridge board, ${esc(scopeName())}.`) +
    textField('Message', 'e.g. Delivery at 11, two to the dock', 'message') + saveRow());
  onSave(() => readText((v) => {
    change(() => S.board.unshift({ id: uid(), floor: S.floor, team: S.team, text: v, by: S.me, at: Date.now() }), 'Message added.');
    closeSheet({ next: 'board' });
  }));
}

const ADD = { pick: addPicker, issue: issueSheet, job: jobSheet, message: messageSheet };

function meSheet() {
  let c = me().c;
  const swatch = (x, n) => {
    const on = x === c;
    return `<button class="swatch" type="button" data-c="${esc(x)}" aria-pressed="${on}" aria-label="${COLOUR_NAMES[n]}"${on ? ' data-first' : ''}></button>`;
  };
  openSheet(sheetHead('Your colour', 'It shows beside your name on the jobs and notes you add.') +
    `<div class="swatches" id="o-col" role="group" aria-label="Colours">${COLOURS.map(swatch).join('')}</div>` +
    saveRow('Use this colour'));
  $('o-col').addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    c = b.dataset.c;
    pressGroup(b);
  });
  onSave(() => {
    closeSheet();
    if (c !== me().c) change(() => { person(S.me).c = c; }, 'Your colour is updated.');
  });
}

/* Pick who you are: only team leaders and managers take part in the pilot */
function signInSheet() {
  const leads = S.people.filter((p) => p.role === 'TL' || p.role === 'TM');
  const row = (p, n) => `<li>${rowBtn({
    attrs: `data-me="${esc(p.id)}"${n ? '' : ' data-first'}`, lead: dot(p), title: esc(p.name),
    line: `${ROLES[p.role]} · ${p.role === 'TM' ? 'All teams' : esc(p.team)}, ${esc(floorName(p.floor))}`,
  })}</li>`;
  openSheet(sheetHead('Who are you today?', 'Practice only. Everyone here is made up.') +
    `<ul class="list" id="o-me">${leads.map(row).join('')}</ul>` +
    cancelRow());
  $('o-me').addEventListener('click', (e) => {
    const b = e.target.closest('[data-me]');
    if (!b || !sheetOpen()) return;
    const p = person(b.dataset.me);
    closeSheet();
    /* Team managers run the whole floor, so they start on All teams */
    Object.assign(S, { me: p.id, floor: p.floor, team: p.role === 'TM' ? '' : p.team, view: 'home' });
    signedIn = true;
    render();
    toast(`Signed in as ${p.name}.`);
    focusTitle();
  });
}

function rotaSheet() {
  const h = new Date().getHours();
  const list = S.rota[S.floor] ?? [];
  const row = (x) => `<li${x.h === h ? ' class="now" aria-current="time"' : ''}>` +
    `<span class="num">${clock(x.h)} to ${clock(x.h + 1)}</span>${by(x.by)}${x.h === h ? '<b>Now</b>' : ''}</li>`;
  openSheet(sheetHead('Service lead today', `${esc(floorName(S.floor))}. Each hour one team leader or manager is the person to go to first.`) +
    `<ul class="sum rota">${list.map(row).join('') || '<li>No rota for this floor yet.</li>'}</ul>` +
    cancelRow('Close'));
  $('sheetBody').querySelector('.now')?.scrollIntoView({ block: 'nearest' });
}

function summarySheet() {
  const d = scoped();
  const sum = (items) => `<ul class="sum">${items.join('') || '<li>None.</li>'}</ul>`;
  const issue = (i) => (isUrgent(i)
    ? `<li class="urgent"><b>${TYPES[i.type].label}, needs action now:</b> ${esc(i.text)}</li>`
    : `<li><b>${TYPES[i.type].label}:</b> ${esc(i.text)}</li>`);
  openSheet(sheetHead('Hand over to the next shift', `${esc(scopeName())}. This is what they will see first.`) +
    `<span class="lbl">${plural(d.open.length, 'job')} still to do</span>${sum(d.open.map((t) => `<li>${esc(t.text)}</li>`))}` +
    `<span class="lbl">${plural(d.issues.length, 'open issue')}</span>${sum(d.issues.map(issue))}` +
    `<span class="lbl">Who’s in</span>${sum([`<li>${d.people.length ? `${d.ins} of ${d.people.length} in` : 'No one added yet'}</li>`])}` +
    `<span class="lbl">Safety checks</span>${sum([`<li>${checkLine('walk')}</li>`, `<li>${checkLine('fire')}</li>`])}` +
    saveRow('Hand over'));
  onSave(() => {
    closeSheet();
    toast('Handed over. Thank you. The next shift sees this first.');
  });
}

/* ---------- Taps ---------- */

/* What each button does. One click listener looks the button up here: by its id, or by its data attribute. */
const findIn = (list, id) => list.find((x) => x.id === id);
const goTo = (view) => (view === 'home' ? goHome() : go(view));
/* Each change looks its item up inside change(): Done waits out a hold, and an Undo meanwhile replaces S */
function markDone(id, b) {
  change(() => { const job = findIn(S.todos, id); if (job) job.done = { by: S.me, at: Date.now() }; }, 'Job marked done.', { hold: b });
}
function putBack(id, b) {
  bringingBack(b.closest('li'), () => change(() => { const job = findIn(S.todos, id); if (job) job.done = null; }, 'Job back on the list.'));
}
function markSorted(id, b) {
  change(() => { const i = findIn(S.issues, id); if (i) i.open = false; }, 'Issue marked sorted.', { hold: b });
}
function markInOut(id, status) {
  const p = person(id);
  if (canMark(p) && p.status !== status) change(() => { p.status = status; }, `${p.name} marked ${status}.`);
}
/* value is "kind:item", e.g. "walk:cables". Problem opens Add issue, filled in; the mark is made when it is saved. */
function markCheck(value, as) {
  const [kind, k] = value.split(':');
  const x = itemOf(kind, k);
  if (!canCheck() || !x || markOf(kind, k) === as) return;
  if (as === 'problem') problemSheet(kind, x);
  else change(() => { needRec(kind).marks[k] = 'ok'; nudge = null; }, `${x.t}: OK.`);
}
function finishCheck(kind) {
  if (!canCheck()) return;
  if (checksLeft(kind)) {
    nudge = kind;
    render();
    return;
  }
  const now = Date.now();
  change(() => { needRec(kind).done = { by: S.me, at: now }; }, `${CHECKS[kind].short} done at ${time(now)}.`);
}
const pickBoardFile = () => $('boardFile').click();
function openBoard() {
  const u = todayBoard();
  if (u) window.open(fileUrl(u), '_blank', 'noopener');
}
function removeBoard() {
  const u = todayBoard();
  boardMsg = '';
  if (u) change(() => { S.uploads = S.uploads.filter((x) => x.id !== u.id); }, 'Board removed.');
}

const BY_ID = new Map(Object.entries({
  changeBtn: filterSheet, handBtn: summarySheet, meBtn: meSheet, leadBtn: rotaSheet,
  signInBtn: signInSheet, signOutBtn: signOut, resetBtn: resetData,
  boardAdd: pickBoardFile, boardReplace: pickBoardFile, boardOpen: openBoard, boardRemove: removeBoard,
}));
/* The action gets the attribute's value and the button */
const BY_DATA = [
  ['data-go', goTo],
  ['data-add', (what) => ADD[what]()],
  ['data-done', markDone],
  ['data-undone', putBack],
  ['data-sort', markSorted],
  ['data-in', (id) => markInOut(id, 'in')],
  ['data-out', (id) => markInOut(id, 'out')],
  ['data-ok', (value) => markCheck(value, 'ok')],
  ['data-problem', (value) => markCheck(value, 'problem')],
  ['data-finish', finishCheck],
];

/* After a list moves, taps on it are ignored this long, so a quick second tap can't land on the row that slid under the finger */
const TAP_GUARD_MS = 400;
let calmUntil = 0;
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('.sheet, .toast')) return;
  /* Opening "Done today" by a tap: its contents fade down into place */
  const fold = t.closest('#doneGrp summary');
  if (fold) {
    if (!fold.parentElement.open) fold.parentElement.classList.add('opening');
    return;
  }
  const byId = BY_ID.get(t.closest('button[id]')?.id);
  if (byId) {
    byId();
    return;
  }
  /* A quick second tap would land on the next row's button as the list redraws: ignore it */
  if (t.closest(LEAVE_SEL)) {
    if (performance.now() < calmUntil) return;
    calmUntil = performance.now() + TAP_GUARD_MS;
  }
  for (const [attr, act] of BY_DATA) {
    const b = t.closest(`[${attr}]`);
    if (b) {
      act(b.getAttribute(attr), b);
      return;
    }
  }
});

/* Sign out: back to the practice sign-in with fresh made-up data (nothing is kept) */
function signOut() {
  S = seed();
  signedIn = false;
  history.replaceState({ view: 'home' }, '');
  render();
  toast('Signed out. Practice data cleared.');
  focusTitle();
}
/* Reset: fresh made-up data, staying signed in as the same person on the same screen. Undo puts the old data back. */
function resetData() {
  const before = snap();
  S = { ...seed(), view: S.view, me: S.me, floor: S.floor, team: S.team };
  render();
  toast('Practice data reset.', () => restore(before));
}

/* The file input sits outside the screen (in index.html), so a redraw while the camera is open cannot lose the file.
   accept= is only a hint: the type and size are checked here. No capture attribute, so a PDF can be chosen too. */
$('boardFile').addEventListener('change', (e) => {
  const f = e.target.files?.[0];
  e.target.value = '';
  if (!f || !signedIn || S.view !== 'board') return;
  boardMsg = !PHOTO.test(f.type) && f.type !== PDF ? 'Only a photo or a PDF can be added.'
    : f.size > MAX_FILE ? `That file is ${size(f.size)}. The most it can be is ${MAX_MB} MB. Try a smaller photo or file.`
    : !f.size ? 'That file is empty. Try again.' : '';
  if (boardMsg) { render(); return; }
  const old = todayBoard();
  change(() => {
    if (old) S.uploads = S.uploads.filter((x) => x.id !== old.id);
    S.uploads.push({ id: uid(), floor: S.floor, team: S.team, day: dayKey(), file: f, name: f.name, size: f.size, type: f.type, by: S.me, at: Date.now() });
  }, old ? 'Board replaced.' : 'Board added.');
});
/* A photo the browser cannot show (some iPhone formats) gets a plain line instead of a broken picture */
document.addEventListener('error', (e) => {
  if (e.target.id !== 'boardImg') return;
  const p = document.createElement('p');
  p.className = 'err on';
  p.textContent = 'This photo can’t be shown on this phone. Tap Replace and take it with the camera.';
  e.target.replaceWith(p);
}, true);
/* Remember whether "Done today" is open across redraws */
document.addEventListener('toggle', (e) => { if (e.target.id === 'doneGrp') S.doneOpen = e.target.open; }, true);

/* ---------- Motion ----------
   Durations and easings come from the tokens at the top of app.css. State changes at once (only Done and
   Mark sorted wait out a short hold, see tick); motion only shows where things went.
   With reduced motion on, the motion does not run and Done and Mark sorted do not hold. */

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => calm.matches || !Element.prototype.animate;
const tokens = new Map();
const token = (n) => { if (!tokens.has(n)) tokens.set(n, getComputedStyle(document.documentElement).getPropertyValue(n).trim()); return tokens.get(n); };
const ms = (n) => parseFloat(token(n)) || 0;
const play = (el, frames, dur, ease, delay = 0) => el.animate(frames, { duration: ms(dur), easing: token(ease) || 'linear', delay });
const fadeIn = (el) => play(el, [{ opacity: 0 }, { opacity: 1 }], '--dur-fast', '--ease-out');
/* iOS shows :active on touch only when the page listens for touches */
document.addEventListener('touchstart', () => {}, { passive: true });

/* Moving between Home and a section: the new screen slides in a little from the side it lives on */
function screenIn(dir) {
  if (still() || getComputedStyle($('sheet')).visibility === 'visible') return;
  const from = (x) => [{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: 'none' }];
  /* The screen's own children move, never #view itself: they are new on every redraw. Animating the long-lived
     #view after a sheet had made the page inert left Chromium treating #view as still inert, so taps fell through. */
  for (const el of $('view').children) play(el, from(16 * dir), '--dur', '--ease-out');
  for (const el of $('band').children) play(el, from(8 * dir), '--dur', '--ease-out');
}

/* Toast replaced while showing: the text fades over instead of snapping */
function toastSwap() { if (!still()) fadeIn($('toastText')); }

/* Rows are known by what their button does and to which item, e.g. "data-done:t1" */
const ROW_KEYS = [...LEAVE_KEYS, 'data-in'];
const COUNTS = ['.row.urgent b', '.progress b', '#doneGrp summary'];
function keyed() {
  const out = new Map();
  for (const b of $('view').querySelectorAll(attrSel(ROW_KEYS))) {
    const k = ROW_KEYS.find((a) => b.hasAttribute(a));
    out.set(`${k}:${b.getAttribute(k)}`, b.closest('li'));
  }
  for (const sel of ['#doneGrp', '.progress', '.empty']) { const el = $('view').querySelector(sel); if (el) out.set(sel, el); }
  return out;
}
const yOf = (el) => { const r = el.getBoundingClientRect(); return r.height ? r.top : null; };
const known = (v) => v !== null && v !== undefined;

/* leaving: the row that is about to leave its list, so the redraw can fade it out where it was.
   restoring: the redraw brings a row back (Undo, Put back), so it is outlined once. Both are set only around that redraw. */
let leaving = null;
let restoring = false;
function bringingBack(li, fn) {
  restoring = true;
  leaving = li;
  try {
    fn();
  } finally {
    restoring = false;
    leaving = null;
  }
}

/* Before a redraw: note where every row is, so the redraw can be shown as movement */
function motionBefore() {
  for (const g of document.querySelectorAll('body > .ghost')) g.remove();
  const rows = keyed();
  const m = { view: S.view, keys: new Set(rows.keys()), counts: COUNTS.map((q) => $('view').querySelector(q)?.textContent) };
  if (still()) return m;
  m.tops = new Map([...rows].map(([k, el]) => [k, yOf(el)]));
  if (leaving && leaving.isConnected) m.leaving = { li: leaving, rect: leaving.getBoundingClientRect() };
  const bar = $('view').querySelector('.bar i');
  m.bar = bar?.dataset.p;
  return m;
}

/* After a redraw on the same screen: rows glide from where they were, new rows fade in,
   a row that left fades away underneath, the progress bar eases, changed counts fade over. */
function motionAfter(m) {
  const rows = keyed();
  const fresh = [...rows].filter(([k]) => !m.keys.has(k)).map(([, el]) => el).filter((el) => el.tagName === 'LI');
  const same = m.view === S.view;
  if (same && restoring) restored(fresh);
  if (held) holdAgain();
  if (!same || !m.tops) return;
  const moved = new Map();
  for (const [k, el] of rows) {
    const was = m.tops.get(k);
    const now = known(was) ? yOf(el) : null;
    if (known(now)) moved.set(el, was - now);
  }
  for (const [el, dy] of moved) {
    let up = el.parentElement;
    while (up && up !== $('view') && !moved.has(up)) up = up.parentElement;
    const rel = dy - (moved.get(up) ?? 0);
    if (Math.abs(rel) > 0.5) play(el, [{ transform: `translateY(${rel}px)` }, { transform: 'none' }], '--dur', '--ease-out');
  }
  if (m.keys.size) for (const el of fresh) fadeIn(el);
  COUNTS.forEach((q, n) => { const el = $('view').querySelector(q); if (el && known(m.counts[n]) && el.textContent !== m.counts[n]) fadeIn(el); });
  const bar = $('view').querySelector('.bar i');
  if (bar && known(m.bar) && bar.dataset.p !== m.bar) {
    play(bar, [{ transform: `scaleX(${m.bar})` }, { transform: `scaleX(${bar.dataset.p})` }], '--dur-slow', '--ease-out');
  }
  if (m.leaving && !m.leaving.li.isConnected) ghost(m.leaving);
  leaving = null;
}

/* The row that left is put back where it was, under the list, inert and without its hooks, and fades out */
function ghost({ li, rect }) {
  for (const b of li.querySelectorAll(LEAVE_SEL)) for (const k of ROW_KEYS) b.removeAttribute(k);
  li.classList.add('ghost');
  li.inert = true;
  li.setAttribute('aria-hidden', 'true');
  li.style.setProperty('--gx', `${rect.left + scrollX}px`);
  li.style.setProperty('--gy', `${rect.top + scrollY}px`);
  li.style.setProperty('--gw', `${rect.width}px`);
  document.body.append(li);
  play(li, [{ opacity: 1 }, { opacity: 0 }], '--dur-fast', '--ease-out').finished.then(() => li.remove(), () => li.remove());
}

/* After Undo or Put back: bring the restored row into view and outline it once. With reduced motion the outline
   does not fade; it simply goes after this long. */
const RESTORED_STILL_MS = 1500;
function restored(list) {
  /* Only when one row came back: after undoing a Reset or a filter change, outlining every row says nothing */
  if (list.length !== 1) return;
  const li = list[0];
  li.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  li.classList.add('restored');
  setTimeout(() => li.classList.remove('restored'), still() ? RESTORED_STILL_MS : ms('--hold') + ms('--dur-slow') + 50);
}

/* Done and Mark sorted: the button fills and the text is struck through at once. The row holds still,
   then leaves and the change is made. Tapping the same button again during the hold cancels it.
   Leaving the screen, opening a sheet or ticking another row finishes the hold straight away. */
let held = null;
const heldSel = (attr, id) => `[${attr}="${CSS.escape(id)}"]`;
const heldBtn = () => held && $('view').querySelector(heldSel(held.attr, held.id));
function mark(b, on, quiet) {
  const li = b.closest('li');
  b.classList.toggle('ticked', on);
  li.classList.toggle('ticked-row', on);
  li.classList.toggle('still', on && quiet);
  if (on) b.setAttribute('aria-pressed', 'true'); else b.removeAttribute('aria-pressed');
}
function tick(b, commit) {
  const attr = b.hasAttribute('data-done') ? 'data-done' : 'data-sort';
  const id = b.getAttribute(attr);
  if (held && held.attr === attr && held.id === id) { const live = heldBtn(); if (live) mark(live, false); clearTimeout(held.timer); held = null; return; }
  if (attr === 'data-done' && navigator.vibrate && !calm.matches) navigator.vibrate(10);
  if (still()) { commit(); return; }
  flushHold();
  const live = $('view').querySelector(heldSel(attr, id));
  if (!live) return;
  held = { attr, id, commit, timer: setTimeout(flushHold, ms('--dur') + ms('--hold')) };
  mark(live, true, false);
}
function flushHold() {
  if (!held) return;
  const h = held;
  held = null;
  clearTimeout(h.timer);
  const live = $('view').querySelector(heldSel(h.attr, h.id));
  leaving = live?.closest('li') ?? null;
  h.commit();
  leaving = null;
  /* The list moves now, not at the tap: ignore a tap that lands on the row that slides under the finger */
  calmUntil = performance.now() + TAP_GUARD_MS;
}
/* A redraw during the hold (say, In/Out or Undo of something else) keeps the ticked look; if the row has gone, the hold is dropped */
function holdAgain() {
  const b = heldBtn();
  if (b) mark(b, true, true); else { clearTimeout(held.timer); held = null; }
}

/* ---------- Start ---------- */

/* Every start, reload included, begins at sign-in: nothing is kept between visits. Sign-in is the root screen. */
history.replaceState({ view: 'home' }, '');
render();

/* Install hint: only in a browser tab on iPhone or iPad, never inside the installed app */
const ios = 'standalone' in navigator;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('install').hidden = !ios || installed;
$('installClose').addEventListener('click', () => { $('install').hidden = true; });

/* The service lead changes on the hour, and the day at midnight: redraw then, and whenever the app comes back on screen */
function onTheHour() {
  const t = new Date();
  setTimeout(() => {
    rollDay();
    render();
    onTheHour();
  }, (60 - t.getMinutes()) * 60000 - t.getSeconds() * 1000 + 500);
}
onTheHour();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  rollDay();
  render();
});

/* Offline: the service worker keeps a copy of this app's own files. It never stores anything typed. */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
