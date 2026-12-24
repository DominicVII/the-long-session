// JAP-57: what happens in the Sovereign Supreme Admiral's Office at the Naval Academy. Started from game/college.js init.
// Whoever holds the Sovereign's office (the head of state) exercises Supreme Admiral authority here and outranks the
// Commodore by default. No person is hardcoded: the office is checked, never a name.
import { Builder } from '../world/kit.js';
import { SUITE, VEST, DOOR, CHAIR, buildNavalSuite } from '../world/navaloffice.js';
import { uniformLook, navalOf } from './academies.js';
import { sleep, hashStr } from '../util.js';

let SU = null, VISIT = null, PEOPLE = [];
const isSovereign = (G) => { const s = G.career?.s; return !!s && (s.office === 'sov' || !!G.isHead); };
const headT = (G) => G.headTitle || 'Sovereign';
const commodore = (G) => { try { const N = navalOf(G); return N.superintendent.rank + ' ' + N.superintendent.name; } catch (e) { return 'the Commodore'; } };

export function noOf(G) {
  const s = G.career.s;
  return (s.navalOffice ||= { visits: 0, orders: [], reviews: 0, inspections: 0, briefings: 0 });
}

export function initNavalOffice(G) {
  if (G._noInit) return; G._noInit = true;
  const D = G.director;
  if (D && !D._noHook) { D._noHook = 1; const prev = D.use.bind(D); D.use = async (sp) => { if (sp && typeof sp.kind === 'string' && sp.kind.startsWith('no:')) return useSpot(G, sp); return prev(sp); }; }
  (G.tickers ||= []).push((dt) => { try { tick(G, dt); } catch (e) { if (!G._noWarn) { G._noWarn = 1; console.warn('naval office', e); } } });
}
async function useSpot(G, sp) {
  switch (sp.kind) {
    case 'no:door': return enterOffice(G);
    case 'no:exit': return exitOffice(G);
    case 'no:desk': case 'no:desk2': return deskScene(G);
    case 'no:chart': return chartScene(G);
    case 'no:regalia': return regaliaScene(G);
  }
}
const suite = (G) => (SU ||= buildNavalSuite(G, Builder));
const OUT = () => ({ x: DOOR.porch - 2.2, y: 0.1, z: DOOR.z });

async function enterOffice(G) {
  const S = suite(G);
  await G.ui.fade(true, 380);
  VISIT = { out: OUT() };
  noOf(G).visits++;
  G.teleport(S.entry.x, S.entry.y, S.entry.z, S.entry.yaw);
  spawnPeople(G);
  await sleep(250); await G.ui.fade(false, 450);
  G.ui.toast("The Sovereign Supreme Admiral's Office at the Naval Academy. The Admiral's desk stands at the far end beneath the VII crest; the chart table is to the left.", 6000);
}
async function exitOffice(G) {
  await G.ui.fade(true, 350);
  const o = VISIT?.out || OUT(); VISIT = null;
  despawnPeople(G);
  if (G.player.state === 'seat') G.player.stand();
  G.teleport(o.x, o.y, o.z, -Math.PI / 2);
  await sleep(200); await G.ui.fade(false, 400);
}

function spawnPeople(G) {
  despawnPeople(G);
  const seed = 91555, fem = hashStr('noflag') % 3 === 0, x = SUITE.x + 3.4, zz = VEST.z0 - 2.6;
  try {
    const n = G.cast.spawn({ id: 'no:flag', name: flagName(seed, fem), title: "Flag lieutenant, the Supreme Admiral's Office, the Naval Academy", role: 'public', seed, look: uniformLook('naval', seed, fem, { age: 0.3, officer: true }), party: 'IND', x, y: 0, z: zz });
    n.college = 'naval'; n.call = 'Lieutenant ' + n.name.split(' ').slice(-1)[0]; n.doing = 'on duty'; n.script = { type: 'spot', key: 'no:flag', x, y: 0, z: zz, yaw: -Math.PI / 2 }; n.placeAt(n.script); PEOPLE.push(n);
  } catch (e) { console.warn('naval office flag lieutenant', e); }
}
const FN = ['Anneke', 'Caleb', 'Dirk', 'Evert', 'Floris', 'Hendrik', 'Jacob', 'Marit', 'Pieter', 'Sanne'], LN = ['Van Alst', 'Brouwer', 'Hasbrouck', 'Kuiper', 'Roosa', 'Ten Broeck', 'Winslow', 'De Witt'];
const flagName = (seed, fem) => FN[(hashStr('nof' + seed) + (fem ? 3 : 0)) % FN.length] + ' ' + LN[hashStr('nol' + seed) % LN.length];
function despawnPeople(G) { for (const n of PEOPLE) { try { G.cast.remove(n); } catch (e) { /* */ } } PEOPLE = []; }
let _chk = 0;
function tick(G, dt) {
  if (!G.career?.s || !G.player) return;
  _chk -= dt; if (_chk > 0) return; _chk = 1.5;
  const p = G.player.body.pos;
  if (VISIT && Math.hypot(p.x - SUITE.x, p.z - SUITE.z) > 90) { VISIT = null; despawnPeople(G); }
  for (const n of PEOPLE) { if (!n.cscript) n.cscript = n.script; if (n.cscript && (n.script !== n.cscript || n.state === 'gone')) { n.script = n.cscript; try { n.placeAt(n.cscript); } catch (e) { /* */ } } }
}

// ------------------------------------------------------------------ the Admiral's desk
function sitAtDesk(G) {
  try { if (!(G.player.state === 'seat' && G.player.seat === CHAIR)) { G.teleport(CHAIR.x, CHAIR.foot, CHAIR.z, CHAIR.yaw); G.player.sitOn(CHAIR); } } catch (e) { console.warn('naval office seat', e); }
}
async function refuse(G, what) {
  const s = G.career.s;
  await G.ui.say({ name: what, role: 'The Naval Academy', line: 'This is the office of the Sovereign Supreme Admiral, ' + headT(G) + ' ' + (s.headName || '') + '. The flag lieutenant keeps it for whoever holds that office. The Commodore commands the Academy; the Supreme Admiral commands the Commodore.', choices: [{ t: 'Very well.' }] });
  G.ui.endTalk();
}
function sheetRows(doc, rows) {
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  const col = el('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:14px';
  for (const [t, sub, k, primary] of rows) { const b = el('button', 'btn' + (primary ? ' primary' : ''), t); b.type = 'button'; b.style.textAlign = 'left'; if (sub) b.append(el('div', 'note', sub)); b.onclick = () => b._done(k); col.append(b); b._done = col._done; }
  doc.append(col);
}
async function menu(G, kick, title, note, rows) {
  return G.ui.sheet((doc, done) => {
    const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
    doc.append(el('div', 'kick', kick), el('h2', null, title));
    if (note) doc.append(el('p', 'note', note));
    sheetRows(Object.assign(doc, {}), rows.map((r) => r));
    for (const b of doc.querySelectorAll('button')) b._done = done;
  });
}
async function deskScene(G) {
  const s = G.career.s, HT = headT(G);
  if (!isSovereign(G)) return refuse(G, "The Supreme Admiral's Desk");
  sitAtDesk(G);
  for (;;) {
    const c = noOf(G);
    const pick = await menu(G, "The Supreme Admiral's Desk \u00b7 the Naval Academy", 'The desk of the Sovereign Supreme Admiral, ' + HT + '.',
      'As ' + HT + ' you outrank ' + commodore(G) + ', Commodore of the Naval Academy, by right of office. Fleet orders, inspection and the business of the realm can all be done from this desk.',
      [
        ['Fleet review and inspection orders', 'Order a fleet review on the basin, an inspection of the midshipmen, or a parade of the squadron.', 'fleet', true],
        ['The Commodore\u2019s briefing', 'The state of the Naval Academy and its roll, from ' + commodore(G) + '.', 'brief'],
        ['The Seven-Star Admiral dress uniform', 'Change at the regalia stand: Navy Dress with seven-star shoulder plates and the VII ribbon.', 'dress'],
        ['The business of the office', 'Your cabinet and its nominations, the High Court, clemency, treaties and your party.', 'exec'],
        ['Decrees, orders and war', 'Executive orders, a request for war, the report on the state of the Union.', 'orders'],
        ['Cabinet cables', 'The direct lines to the cabinet and the realms.', 'cables'],
        ['War-room orders', 'The situation table: the realms, and what can be ordered.', 'war'],
        ['Stand up', 'Back to the office.', 'stand'],
      ]);
    if (!pick || pick === 'stand') break;
    try {
      if (pick === 'fleet') await chartScene(G, true);
      else if (pick === 'brief') await briefing(G);
      else if (pick === 'dress') await regaliaScene(G);
      else if (pick === 'exec') { const m = await import('./executive.js'); await m.execDesk(G); }
      else if (pick === 'orders') { const m = await import('./offices.js'); await m.officesSheet(G, 'mine'); }
      else if (pick === 'cables') { const m = await import('./sitroom.js'); await m.directLines(G); }
      else if (pick === 'war') { const m = await import('./sitroom.js'); await m.situationTable(G); }
    } catch (e) { console.warn('naval office desk', e); }
  }
  if (G.player.state === 'seat' && G.player.seat === CHAIR) G.player.stand();
}

const FLEET_ORDERS = [
  ['Order a fleet review on the basin', 'The squadron dresses ship and passes the wharf in review.', 'review'],
  ['Inspect the midshipmen', "The midshipmen parade by divisions for the Supreme Admiral's inspection.", 'inspect'],
  ['Squadron to sea stations', 'The river squadron puts to sea stations and reports readiness.', 'sea'],
  ['Dress ship for a state occasion', 'Signal flags from stem to stern across the squadron.', 'dressship'],
  ['Recall the squadron to harbour', 'All ships return to the basin and moor.', 'recall'],
];
async function chartScene(G, fromDesk = false) {
  if (!isSovereign(G)) { G.ui.toast('The nautical chart table of the Supreme Admiral. The flag lieutenant: "Orders from this table are the ' + headT(G) + '\'s to give."', 5000); return; }
  const c = noOf(G);
  for (;;) {
    const recent = c.orders.slice(0, 4).map((o) => 'Day ' + o.day + ': ' + o.order).join(' \u00b7 ');
    const pick = await menu(G, 'The nautical chart table \u00b7 the Naval Academy', 'Fleet review and inspection orders',
      'Sea routes are marked in red and blue, with the squadron\u2019s models on the chart. ' + (recent ? 'Recent orders: ' + recent : 'No orders have been given from this table yet.'),
      [...FLEET_ORDERS.map(([t, sub, k]) => [t, sub, k]), ['Close', fromDesk ? 'Back to the desk.' : 'Back to the office.', 'close']]);
    if (!pick || pick === 'close') return;
    const o = FLEET_ORDERS.find((f) => f[2] === pick); if (!o) return;
    c.orders.unshift({ order: o[0], day: G.career.s.day }); c.orders.length = Math.min(c.orders.length, 20);
    if (pick === 'review') c.reviews++; if (pick === 'inspect') c.inspections++;
    try { G.career.log?.('The ' + headT(G) + ', as Sovereign Supreme Admiral, gave the order at the Naval Academy: ' + o[0] + '.', 'town'); } catch (e) { /* */ }
    await G.ui.say({ name: 'The flag lieutenant', role: "The Supreme Admiral's Office", line: '\u201cAye, Supreme Admiral. ' + o[0] + '. The signal is made to ' + commodore(G) + ' and the squadron.\u201d ' + o[1], choices: [{ t: 'Very good.' }] });
    G.ui.endTalk();
  }
}
async function briefing(G) {
  const c = noOf(G); c.briefings++;
  let N = null; try { N = navalOf(G); } catch (e) { /* */ }
  let svc = '';
  try { const A = G.career.s.acadService; if (A?.students) { const m = A.students.filter((x) => x.acad === 'naval' && x.status === 'student'); if (m.length) svc = ' On the service roll, ' + m.length + ' midshipmen are in training.'; } } catch (e) { /* */ }
  const line = commodore(G) + ' reports: the Naval Academy has ' + (N ? N.roll : 'its full') + ' midshipmen on the roll' + (N?.scholar && !N.scholar.done ? ', including Midshipman ' + N.scholar.name + ' on your bursary' : '') + '.' + svc
    + (N?.series ? ' In the Pong Classic against the Military College the series stands Generals ' + N.series.college + ', Admirals ' + N.series.naval + '.' : '')
    + ' The cutters lie at the wharf, the seamanship ground is rigged for sail drill, and the squadron awaits the Supreme Admiral\u2019s orders. Fleet reviews ordered: ' + c.reviews + '; inspections: ' + c.inspections + '.';
  await G.ui.say({ name: commodore(G), role: "Commodore of the Naval Academy \u00b7 briefing the Supreme Admiral", line, choices: [{ t: 'Thank you, Commodore.' }] });
  G.ui.endTalk();
}

// ------------------------------------------------------------------ the uniform and regalia stand
async function dressSvc(G) { const m = await import('./academyservice.js'); try { m.init(G); } catch (e) { /* */ } return m; }
async function regaliaScene(G) {
  const HT = headT(G);
  if (!isSovereign(G)) {
    await G.ui.say({ name: 'The uniform and regalia stand', role: 'The Naval Academy', line: 'The Seven-Star Admiral dress uniform of the Sovereign Supreme Admiral hangs here: navy coat, seven-star shoulder plates, seven gold cuff lines and the VII Supreme Command Ribbon. It is kept for whoever holds the office of ' + HT + '.', choices: [{ t: 'Very well.' }] });
    G.ui.endTalk(); return;
  }
  let A = null;
  try { await dressSvc(G); A = G.career.s.acadService; } catch (e) { /* */ }
  if (!A) { G.ui.toast('The regalia stand is not ready.', 3000); return; }
  const wearing = A.sovDress === 'navy';
  const pick = await menu(G, 'The uniform and regalia stand \u00b7 the Naval Academy', wearing ? 'You are wearing the Seven-Star Admiral dress uniform.' : 'The Seven-Star Admiral dress uniform',
    'Navy Dress: seven-star shoulder plates, seven gold cuff lines, and the VII Supreme Command Ribbon.',
    wearing ? [['Change back to civilian dress', '', 'civ', true], ['Leave it', '', 'close']] : [['Put on the Seven-Star Admiral dress uniform', 'Navy Dress.', 'navy', true], ['Leave it', '', 'close']]);
  if (pick === 'navy') { A.sovDress = 'navy'; G.ui.toast('You put on the Seven-Star Admiral dress uniform: seven-star shoulder plates and the VII Supreme Command Ribbon.', 5000); }
  else if (pick === 'civ') { A.sovDress = null; G.ui.toast('You change back to civilian dress.', 3500); }
}
export const _no = () => ({ SU, VISIT, PEOPLE });
