// JAP-44: what happens in the Commander-in-Chief's Office, the School Halls, on the Academy Scoreboards and in the
// Collegiate Stadium of the Military College. Started from game/college.js init.
import * as THREE from 'three';
import { Builder } from '../world/kit.js';
import { SUITE, OFFICE, HALLS, STAD, buildSuite, CMD, CMD_HALLS, paintCommandNation } from '../world/collegeoffice.js';
import { uniformLook, seriesLine } from './academies.js';
import { cadetLook } from './dressorder.js';
import { rng, hashStr, sleep, dateOf, bus } from '../util.js';
import { staffFor, staffLookFor, scheduleAt, rosterOf, houseOf, hallClassYear } from './academyservice.js';
import { pickCitizens } from './paradeplan.js';
import { makeAthlete } from './jerseys.js';

let SU = null, VISIT = null, PEOPLE = [], OUTP = null, RUNNERS = [], INFO = null;
// Everyone here is a named person of the world: the instructors and the duty officer are citizens on the academy
// service's staff record (game/academyservice.js), the cadets and midshipmen are students on the service's rolls, and the
// crowd at the collegiate match is the students and the townspeople who came to watch.
const surnameOf = (nm) => String(nm || '').trim().split(/\s+/).slice(-1)[0];
const busyNames = (G) => new Set([G.seed?.you?.name, ...(G.cast?.list || []).map((q) => q.name)].filter(Boolean));
// students on a roll beyond the first twenty-four, whom the service never brings out itself (it brings out the first
// twenty-four of each roll on their timetable), so that they can run the course or play the match without being in two places
function reserveOf(G, acad, busy, n) {
  let roll = []; try { roll = rosterOf(G, acad); } catch (e) { /* the service is not up yet */ }
  const out = [];
  for (const st of roll.slice(24)) { if (out.length >= n) break; if (!busy.has(st.name)) { busy.add(st.name); out.push(st); } }
  return out;
}
const tfmt = (sec) => Math.floor(sec / 60) + ':' + (sec % 60).toFixed(1).padStart(4, '0');
// whoever holds the Sovereign office: never a hardcoded person
const isSovereign = (G) => !!G.isHead;
const headT = (G) => G.headTitle || 'Sovereign';

export function coOf(G) {
  const s = G.career.s;
  return (s.collegeOffice ||= { stad: { g: 0, a: 0, log: [] }, visits: 0 });
}

const HOUSES = ['Orange', 'Lion', 'Eagle', 'Laurel'];
export function records(G) {
  const s = G.career.s, day = s.day;
  // the students on the rolls, cadets with their house; each run and each card is the student's own aptitude on the day
  let col = [], nav = [];
  try { col = rosterOf(G, 'college'); nav = rosterOf(G, 'naval'); } catch (e) { /* the service is not up yet */ }
  const cadets = col.map((st) => ({ st, name: 'Cadet ' + st.name, house: houseOf(st) }));
  const mids = nav.map((st) => ({ st, name: 'Midshipman ' + st.name, house: '' }));
  const run = (st) => { const r = rng('assault:' + day + ':' + st.id); return Math.max(88, 158 - (st.apt?.assault ?? 0.6) * 62 + (r() - 0.5) * 12); };
  const card = (st) => { const r = rng('marks:' + day + ':' + st.id); return Math.max(20, Math.min(50, Math.round(28 + (st.apt?.marks ?? 0.6) * 24 + (r() - 0.5) * 6))); };
  const times = [...cadets, ...mids].map((p) => ({ ...p, t: run(p.st) }));
  if (s.college?.course?.best) times.push({ name: G.seed.you.name + ' (you)', house: '', t: s.college.course.best, you: true });
  times.sort((a, b) => a.t - b.t);
  const marks = [...cadets, ...mids].map((p) => ({ ...p, score: card(p.st) })).sort((a, b) => b.score - a.score);
  // the house standings: the ribbons its cadets have won, and the day's points on the square
  const rh = rng('houses:' + day);
  const houses = HOUSES.map((n) => ({ n, pts: 80 + cadets.filter((c) => c.house === n).reduce((t, c) => t + (c.st.ribbons?.length || 0) * 10, 0) + Math.round(rh() * 20) })).sort((a, b) => b.pts - a.pts);
  return { times: times.slice(0, 8), marks: marks.slice(0, 6), houses };
}

function paintScore(T, G, key) {
  const R = records(G), x = T.cx, w = T.w, h = T.h, dt = dateOf(G.career.s.day);
  x.fillStyle = '#0b0f14'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#d4af37'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
  x.fillStyle = '#f3e3b0'; x.textAlign = 'left'; x.font = '700 40px Georgia, serif';
  x.fillText(key === 'course' ? 'ASSAULT COURSE \u00b7 TIMED RUNS' : 'ACADEMY \u00b7 HOUSE STANDINGS', 30, 62);
  x.font = 'italic 24px Georgia, serif'; x.fillStyle = '#c9b98a'; x.textAlign = 'right'; x.fillText(dt.weekday + ' ' + dt.dom + ' ' + dt.month, w - 30, 60);
  const col = (x0, title, rows, val, cw) => {
    x.textAlign = 'left'; x.fillStyle = '#e8721c'; x.font = '700 28px Georgia, serif'; x.fillText(title, x0, 112);
    x.font = '26px Georgia, serif';
    rows.forEach((rw, i) => { x.fillStyle = rw.you ? '#ffd24a' : i === 0 ? '#f3e3b0' : '#e6e0d0'; x.fillText((i + 1) + '. ' + rw.name, x0, 156 + i * 58); x.textAlign = 'right'; x.fillText(val(rw), x0 + cw, 156 + i * 58); x.textAlign = 'left';
      if (rw.house) { x.fillStyle = '#8f9bb0'; x.font = '20px Georgia, serif'; x.fillText('House ' + rw.house, x0 + 26, 178 + i * 58); x.font = '26px Georgia, serif'; } });
  };
  if (key === 'course') { col(30, 'OBSTACLE TIMES', R.times, (r) => tfmt(r.t), 450); col(540, 'MARKSMANSHIP /50', R.marks.slice(0, 6), (r) => String(r.score), 440); }
  else {
    col(30, 'HOUSE STANDINGS', R.houses.map((hh) => ({ name: 'House ' + hh.n, pts: hh.pts })), (r) => r.pts + ' pts', 420);
    col(540, 'COURSE LEADERS', R.times.slice(0, 5), (r) => tfmt(r.t), 440);
    x.fillStyle = '#c9b98a'; x.font = 'italic 22px Georgia, serif'; x.fillText('Marksmanship best: ' + R.marks[0].name + ' \u00b7 ' + R.marks[0].score + '/50', 540, 540);
  }
  T.tex.needsUpdate = true;
}

function paintStad(T, G, M) {
  const x = T.cx, w = T.w, h = T.h, c = coOf(G);
  x.fillStyle = '#0b0f14'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d4af37'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
  x.fillStyle = '#f3e3b0'; x.textAlign = 'center'; x.font = '700 40px Georgia, serif'; x.fillText('COLLEGIATE PONG \u00b7 THE ACADEMIES', w / 2, 60);
  x.fillStyle = '#d8607a'; x.font = '700 46px Georgia, serif'; x.fillText('GENERALS', w * 0.25, 140);
  x.fillStyle = '#7fa6e8'; x.fillText('ADMIRALS', w * 0.75, 140);
  x.fillStyle = '#ffffff'; x.font = '700 120px Georgia, serif'; x.fillText(String(M.sg), w * 0.25, 280); x.fillText(String(M.sa), w * 0.75, 280);
  x.fillStyle = '#c9b98a'; x.font = '30px Georgia, serif'; x.fillText('SETS  ' + M.setg + ' \u2013 ' + M.seta, w / 2, 230);
  x.font = 'italic 26px Georgia, serif'; x.fillText(M.line || '', w / 2, 350);
  x.font = '24px Georgia, serif'; x.fillStyle = '#e6e0d0';
  x.fillText('Season at this stadium: Generals ' + c.stad.g + ' \u00b7 Admirals ' + c.stad.a, w / 2, 410);
  try { x.fillText(seriesLine(G), w / 2, 450); } catch (e) { /* */ }
  x.fillStyle = '#8f9bb0'; x.font = '22px Georgia, serif';
  if (M.gen.length) x.fillText('Generals: ' + M.gen.map((p) => p.name.replace('Cadet ', '')).join(', '), w / 2, 500);
  if (M.adm.length) x.fillText('Admirals: ' + M.adm.map((p) => p.name.replace('Midshipman ', '')).join(', '), w / 2, 532);
  T.tex.needsUpdate = true;
}

export function initCollegeOffice(G, info) {
  INFO = info; if (G._coInit) return; G._coInit = true;
  const D = G.director;
  if (D && !D._coHook) { D._coHook = 1; const prev = D.use.bind(D); D.use = async (sp) => { if (sp && typeof sp.kind === 'string' && sp.kind.startsWith('co:')) return useSpot(G, sp); return prev(sp); }; }
  (G.tickers ||= []).push((dt) => { try { tick(G, dt); } catch (e) { if (!G._coWarn) { G._coWarn = 1; console.warn('college office', e); } } });
  try { paintAll(G); } catch (e) { console.warn('college boards', e); }
  // the Command Building's banners and plaques bear the nation's own name from the start (they are seen through its open doors)
  try { paintCommandNation(G.city, G.seed?.nation?.name || ''); } catch (e) { console.warn('command building banners', e); }
}
const boardsOf = (G) => INFO?.boards || G.city?.collegeBoards || [];
const stadBoardOf = (G) => INFO?.stadBoard || G.city?.collegeStadBoard;
function paintAll(G) { for (const b of boardsOf(G)) paintScore(b.T, G, b.key); }

async function useSpot(G, sp) {
  switch (sp.kind) {
    // JAP-58: the Command Building is a real walk-in building; these only place you at its open front doors (no fade, no off-map suite)
    case 'co:officeDoor': case 'co:hallsDoor': return enterSuite(G, 'office');
    case 'co:exit': return exitSuite(G);
    case 'co:desk': return deskScene(G);
    case 'co:war': return warScene(G);
    case 'co:board': return boardScene(G, sp.key);
    case 'co:stad': return stadScene(G);
  }
}

const suite = (G) => (SU ||= buildSuite(G, Builder));

async function enterSuite(G, which) {
  // stand just inside the Command Building's front doors, on its floor
  const to = CMD.entry;
  G.teleport(to.x, to.y, to.z, to.yaw);
  spawnSuitePeople(G);
  paintHallBoards(G);
  G.ui.toast("The Command Building of the Military College: the School Halls corridor, two halls on each side. At its north end are the Adjutant's office on the left and, on the right, the Anteroom, where the duty officer keeps the door of the Commander-in-Chief's Office. The doors open as you come to them.", 7000);
}
async function exitSuite(G) {
  G.teleport(CMD.front.x, CMD.front.y, CMD.front.z, CMD.front.yaw);
}

// ------------------------------------------------------------------ Sovereign duties at the imperial desk: the Capitol desk's own business, no penalty
async function deskScene(G) {
  const s = G.career.s, HT = headT(G);
  if (!isSovereign(G)) {
    await G.ui.say({ name: "The Commander-in-Chief's Desk", role: 'The Military College', line: 'This is the desk of the Commander-in-Chief, ' + HT + ' ' + (s.headName || '') + '. The duty officer keeps it for whoever holds that office.', choices: [{ t: 'Very well.' }] });
    G.ui.endTalk(); return;
  }
  for (;;) {
    const pick = await G.ui.sheet((doc, done) => {
      const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
      doc.append(el('div', 'kick', "The Commander-in-Chief's Desk \u00b7 the Military College"), el('h2', null, s.desk.length ? (s.desk.length > 1 ? s.desk.length + ' acts wait for your hand.' : 'The ' + s.desk[0].title + ' waits for your hand.') : 'The imperial desk is clear.'));
      doc.append(el('p', 'note', 'Every duty of the ' + HT + "'s office can be done from this desk, with the same force as from the desk at the Capitol. Only meetings that must be held in person on the Capitol floor stay there."));
      const col = el('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:14px';
      const row = (t, sub, k, primary) => { const b = el('button', 'btn' + (primary ? ' primary' : ''), t); b.type = 'button'; b.style.textAlign = 'left'; b.append(el('div', 'note', sub)); b.onclick = () => done(k); col.append(b); };
      if (s.desk.length) row('Read and sign or veto: ' + s.desk[0].title, 'The text, the votes it passed by, and what each choice does.', 'sign', true);
      // JAP-58: bill signing at the Commander-in-Chief's Desk, the same signing desk as the Capitol Executive Wing
      row('Sign pending bills · Review & sign legislation', s.desk.length ? (s.desk.length + (s.desk.length > 1 ? ' acts' : ' act') + ' passed by the chambers wait for your signature or veto: ' + s.desk.map((a) => a.title).slice(0, 3).join('; ')) : 'Nothing waits on your signature right now. Open the signing desk to see the bills before the chambers.', 'signbills', false);
      row('The business of the office', 'Your cabinet and its nominations, the High Court, clemency, a treaty, a call to a foreign capital, your party called in.', 'exec', !s.desk.length);
      row('Decrees, orders and war', 'Executive orders, a request for war, the report on the state of the Union.', 'orders');
      row('Convene a Cabinet Meeting', 'Gather your cabinet, the same meeting as in the Capitol Cabinet Room.', 'cabinetmeet');
      row('Hold a Press Briefing', 'Take questions from the press corps.', 'pressbrief');
      row('Cabinet cables', 'The direct lines to the cabinet and the realms.', 'cables');
      row('War-room orders', 'The situation table: the realms, and what can be ordered.', 'war');
      row('The ceremonies of state', 'The State of the Union, the State Balls and the Military Parades.', 'ceremonies');
      row('Read the bills', 'The ' + (s.bill?.title || 'bills before the chambers') + '.', 'bills');
      row('Wake the desk computer', 'Inbox, bills, schedule, the wire, polls, money, the parties, your staff, the lore, the statute book and your journal.', 'pc');
      row('Read the Academy Scoreboard returns', 'Obstacle times, marksmanship and house standings.', 'board');
      row('Stand up', 'Back to the office.', 'stand');
      doc.append(col);
    });
    if (!pick || pick === 'stand') return;
    try {
      if (pick === 'signbills') { const SC = await import('./scenes.js'); if (s.desk.length) { while (s.desk.length) { const r = await SC.actSheet(G, s.desk[0]); if (!r) break; } if (!s.desk.length) G.career.done?.('desk'); } else { G.ui.toast('No act waits for your signature. The bills before the chambers are on the desk computer.', 4500); await SC.deskComputer(G, 'bills'); } }
      else if (pick === 'sign') { const SC = await import('./scenes.js'); while (s.desk.length) { const r = await SC.actSheet(G, s.desk[0]); if (!r) break; } if (!s.desk.length) G.career.done?.('desk'); }
      else if (pick === 'exec') { const m = await import('./executive.js'); await m.execDesk(G); }
      else if (pick === 'orders') { const m = await import('./offices.js'); await m.officesSheet(G, 'mine'); }
      else if (pick === 'cabinetmeet') { const SC = await import('./scenes.js'); await SC.cabinetScene(G, G.career.goal?.('cabinet')?.done ? { again: true } : {}); }
      else if (pick === 'pressbrief') { const SC = await import('./scenes.js'); await SC.presserScene(G); }
      else if (pick === 'cables') { const m = await import('./sitroom.js'); await m.directLines(G); }
      else if (pick === 'war') { const m = await import('./sitroom.js'); await m.situationTable(G); }
      else if (pick === 'ceremonies') { const m = await import('./ceremonies.js'); await m.deskCeremonies(G); }
      else if (pick === 'bills') { const m = await import('./scenes.js'); await m.deskComputer(G, 'bills'); }
      else if (pick === 'pc') { const m = await import('./scenes.js'); await m.deskComputer(G, 'inbox'); }
      else if (pick === 'board') await boardScene(G, 'parade');
    } catch (e) { console.warn('college desk', e); }
  }
}
async function warScene(G) {
  if (!isSovereign(G)) { G.ui.toast('The war-map table of the Commander-in-Chief. The duty officer: "Orders from this table are the ' + headT(G) + '\'s to give."', 5000); return; }
  // the Strategy Hall war table opens the real-time Army War Table
  const m = await import('../ui/warboard.js'); await m.openWarBoard(G, 'army');
}
async function boardScene(G, key) {
  const R = records(G);
  await G.ui.say({ name: 'Academy Scoreboard', role: 'The Military College', line: 'Obstacle times: ' + R.times.slice(0, 5).map((r, i) => (i + 1) + '. ' + r.name + ' ' + tfmt(r.t)).join('; ') + '.\nMarksmanship: ' + R.marks.slice(0, 3).map((r) => r.name + ' ' + r.score + '/50').join('; ') + '.\nHouse standings: ' + R.houses.map((h) => 'House ' + h.n + ' ' + h.pts).join(', ') + '.', choices: [{ t: 'Step back.' }] });
  G.ui.endTalk();
}

// ------------------------------------------------------------------ people in the suite
const HALL_LESSON = {
  strategy: ['STRATEGY: THE DEFENCE IN DEPTH', '1. Hold the river crossings', '2. Reserves behind the ridge', '3. Feint on the left, strike right', 'War game at 1500 on the sand table'],
  strategy2: ['CAMPAIGNS: SUPPLY AND MARCH', 'An army marches on its stomach', 'Lines of communication', 'The winter quarters problem'],
  const: ['CONSTITUTIONAL HISTORY', 'The Congresses of the Republic', 'How a bill becomes law', 'The oath of the officer', 'Records are kept: cite them'],
  eng: ['ENGINEERING & ARTILLERY', 'Pontoon bridges: load and current', 'Field fortification: the redan', 'The guns: range, elevation, charge', 'Demolition and sapping'],
};
// the School Halls teach while the College is at lectures by its timetable (game/academyservice.js scheduleAt): weekday mornings
function inClass(G) { try { return scheduleAt(G).k === 'lecture'; } catch (e) { return false; } }

function paintHallBoards(G) {
  const boards = SU?.boards || G.city?.collegeHallBoards; if (!boards) return; const dt = dateOf(G.career.s.day);
  for (const Hh of CMD_HALLS) { const BD = boards[Hh.key]; if (!BD) continue; const x = BD.cx;
    x.fillStyle = '#1f2d26'; x.fillRect(0, 0, BD.w, BD.h); x.strokeStyle = '#6b4a2a'; x.lineWidth = 18; x.strokeRect(9, 9, BD.w - 18, BD.h - 18);
    x.fillStyle = '#f1efe4'; x.textAlign = 'left';
    HALL_LESSON[Hh.key].forEach((t, i) => { x.font = i ? '34px Georgia, serif' : '700 44px Georgia, serif'; x.fillText(t, 50, 80 + i * 76); });
    x.font = 'italic 24px Georgia, serif'; x.textAlign = 'right'; x.fillText(dt.weekday + ' ' + dt.dom + ' ' + dt.month, BD.w - 40, BD.h - 30);
    BD.tex.needsUpdate = true; }
}
// the class each School Hall teaches, from the most junior to the most senior: the class most of its cadets are in today
// (game/academyservice.js seats the cadets by seniority across the halls at lectures), or the hall's own if none are
const HALL_CLASS = { const: 'the plebes', eng: 'the yearlings', strategy: 'the second class', strategy2: 'the first class' };
const CLASS_OF_YEAR = { 1: 'the plebes', 2: 'the yearlings', 3: 'the second class', 4: 'the first class' };
function spawnSuitePeople(G) {
  despawnSuitePeople(G);
  const busy = busyNames(G), lect = inClass(G);
  // each hall's own instructor at the lectern while the College is at lectures; the cadets are the service's, at their desks
  CMD_HALLS.forEach((Hh, hi) => {
    if (!Hh.seats || !Hh.front || !lect) return;
    const who = staffFor(G, Hh.key, busy); if (!who) return;
    const c = who.c, P = who.post, seed = hashStr('cit:' + c.name) % 100000, f = Hh.front; busy.add(c.name);
    const t = G.cast.spawn({ id: 'co:instr' + hi, name: c.name, title: P.title + (who.standIn ? ' (standing in)' : '') + ', the Military College', role: 'public', seed, look: staffLookFor(Hh.key, c, seed), party: c.party || 'IND', x: f.x, y: CMD.fy + CMD.dais, z: f.z });
    t.college = 'instructor'; t.keepDoing = true; t.call = P.rank + ' ' + surnameOf(c.name);
    t.doing = 'teaching ' + (CLASS_OF_YEAR[hallClassYear(G, Hh.key)] || HALL_CLASS[Hh.key] || 'the class') + (who.standIn && who.holder ? ', standing in for ' + who.holder : '');
    t.script = { type: 'spot', key: 'co:instr' + hi, x: f.x, y: CMD.fy + CMD.dais, z: f.z, yaw: f.yaw }; t.placeAt(t.script); PEOPLE.push(t);
  });
  // the duty desk in the Anteroom is kept by the orderly officer of the day, facing whoever comes in from the School Halls
  { const who = staffFor(G, 'duty', busy), ds = G.city?.collegeCommandBuilding?.dutySeat, D = CMD.duty, x = ds?.x ?? D.x, z = ds?.z ?? D.z;
    if (who) {
      const c = who.c, seed = hashStr('cit:' + c.name) % 100000; busy.add(c.name);
      const n = G.cast.spawn({ id: 'co:duty', name: c.name, title: 'Orderly Officer of the day' + (who.standIn ? ' (standing in)' : '') + ', the Military College', role: 'public', seed, look: staffLookFor('duty', c, seed), party: c.party || 'IND', x, y: CMD.fy, z });
      n.college = 'duty'; n.keepDoing = true; n.call = 'Captain ' + surnameOf(c.name);
      n.doing = "keeping the duty desk of the Commander-in-Chief's Office" + (who.standIn && who.holder ? ', standing in for ' + who.holder : '');
      if (ds && ds.taken !== 'you') { ds.taken = null; n.script = { type: 'seat', key: 'co:duty', seat: ds }; }
      else n.script = { type: 'spot', key: 'co:duty', x: D.x, y: CMD.fy, z: D.z + 1.05, yaw: D.yaw };   // the chair is taken: standing by the desk
      n.placeAt(n.script); PEOPLE.push(n);
    } }
}
function despawnSuitePeople(G) { for (const n of PEOPLE) { try { if (n.seat) n.seat.taken = null; G.cast.remove(n); } catch (e) { /* */ } } PEOPLE = []; }

// ------------------------------------------------------------------ outdoors
const LOOP = () => { const zN = -174, zS = -226, xE = 663, xW = 567; return [{ x: xW + 2, z: zN }, { x: xE, z: zN }, { x: xE, z: zS }, { x: xW, z: zS }, { x: xW + 2, z: zN }]; };
function spawnOutside(G) {
  OUTP = { people: [], match: null };
  const L = LOOP();
  reserveOf(G, 'college', busyNames(G), 3).forEach((st, i) => { const seed = st.seed, fem = !!st.fem, nm = st.name, p0 = L[0];
    const n = G.cast.spawn({ id: 'co:runner' + i, name: nm, title: 'Cadet, Military College, year ' + st.year + ', ' + houseOf(st) + ' House, on the assault course', role: 'public', seed, look: cadetLook('college', seed, fem, 'drill', { day: G.career.s.day }) /* drill order: the square, the ranges and the assault course */, party: 'IND', x: p0.x - i * 1.2, y: 0, z: p0.z + i * 0.8 });
    n.college = 'cadet'; n.acadStudent = st.id; n.call = 'Cadet ' + surnameOf(nm); n.doing = 'running the assault course';
    n.script = { type: 'spot', key: n.id, x: n.pos.x, y: 0, z: n.pos.z, yaw: Math.PI / 2 }; n.placeAt(n.script);
    OUTP.people.push(n); RUNNERS.push({ n, seg: 0, u: i * 0.08, v: 4.2 + i * 0.5 });
  });
}
function despawnOutside(G) { if (!OUTP) return; for (const n of [...OUTP.people, ...(OUTP.match?.people || []), ...(OUTP.match?.crowd || [])]) { try { G.cast.remove(n); } catch (e) { /* */ } try { if (n.paddle) G.scene.remove(n.paddle); if (n.fig) G.scene.remove(n.fig.group); } catch (e) { /* */ } } if (OUTP.match?.ball) G.scene.remove(OUTP.match.ball); OUTP = null; RUNNERS = []; }

function runnerTick(G, dt) {
  const L = LOOP();
  for (const r of RUNNERS) {
    const a = L[r.seg], b = L[r.seg + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    r.u += r.v * dt / len;
    if (r.u >= 1) { r.u -= 1; r.seg = (r.seg + 1) % (L.length - 1); }
    const a2 = L[r.seg], b2 = L[r.seg + 1];
    const x = a2.x + (b2.x - a2.x) * r.u, z = a2.z + (b2.z - a2.z) * r.u, yaw = Math.atan2(b2.x - a2.x, b2.z - a2.z), sl = Math.hypot(b2.x - a2.x, b2.z - a2.z) || 1;
    r.n.pos.set(x, 0.04, z); r.n.yaw = yaw; if (r.n.rig?.root) r.n.rig.root.position.set(x, 0.04, z);
    // (moved by the course, not by a path of its own: its legs go by how fast it goes)
    r.n.vel.set((b2.x - a2.x) / sl * r.v, 0, (b2.z - a2.z) / sl * r.v);
    if (r.n.state !== 'drill' && r.n.state !== 'gone') { r.n.state = 'drill'; r.n.path = null; r.n.drill = null; }
  }
}

// cadets in dress crimson and midshipmen in whites, each under the academy's cover
function coveredLook(acad, seed, fem) { const L = uniformLook(acad, seed, fem, { cap: true, white: acad === 'naval' }); L[22] = 1; L[29] = acad === 'naval' ? 1 : 7; L[35] = 0; return L; }
function spawnMatch(G) {
  const T = STAD, day = G.career.s.day, M = OUTP.match = { people: [], crowd: [], sg: 0, sa: 0, setg: 0, seta: 0, t: 0, gen: [], adm: [], line: '' };
  const busy = busyNames(G), team = { g: reserveOf(G, 'college', busy, 2), a: reserveOf(G, 'naval', busy, 2) };
  const mk = (side, i, x, z) => { const st = team[side][i]; if (!st) return null; const acad = side === 'g' ? 'college' : 'naval', seed = st.seed, fem = !!st.fem, nm = st.name;
    const n = G.cast.spawn({ id: 'co:' + side + i, name: nm, title: side === 'g' ? 'Military College Generals, collegiate pong' : 'Naval Academy Admirals, collegiate pong', role: 'public', seed, look: uniformLook(acad, seed, fem, { white: side === 'a' }), party: 'IND', x, y: 0.06, z });
    n.college = side === 'g' ? 'cadet' : 'midshipman'; n.acadStudent = st.id; n.call = (side === 'g' ? 'Cadet ' : 'Midshipman ') + surnameOf(nm); n.doing = 'playing collegiate pong'; n.script = { type: 'spot', key: n.id, x, y: 0.06, z, yaw: side === 'g' ? Math.PI / 2 : -Math.PI / 2 }; n.placeAt(n.script);
    // on court in the academy's athletic kit (crest, name and number), racket in hand: the athlete figure stands in for
    // the cadet in service dress while the match is on, and moves with them
    try { const f = makeAthlete({ acad }, { name: nm }, seed); f.group.position.set(x, 0.06, z); f.group.rotation.y = n.script.yaw; G.scene.add(f.group); n.fig = f; } catch (e) { console.warn('collegiate kit', e); }
    if (!n.fig) { const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16), new THREE.MeshStandardMaterial({ color: side === 'g' ? 0x9b2335 : 0x1f3a6e })); pad.rotation.x = Math.PI / 2; G.scene.add(pad); n.paddle = pad; }
    n.coHome = { x, y: 0.06, z }; M.people.push(n); (side === 'g' ? M.gen : M.adm).push({ n, name: n.name, base: z }); return n; };
  mk('g', 0, T.cx - 8.5, T.cz); mk('g', 1, T.cx - 6.5, T.cz + 2.5);
  mk('a', 0, T.cx + 8.5, T.cz); mk('a', 1, T.cx + 6.5, T.cz - 2.5);
  // the crowd: the rest of the two rolls' reserve in their academies' dress, each on their own side, then townspeople
  // of the world roster in their own clothes
  const fans = { g: reserveOf(G, 'college', busy, 7), a: reserveOf(G, 'naval', busy, 7) };
  let town = [];
  try { town = pickCitizens(G.seed?.npcs || [], 14, { key: 'collegiate-crowd:' + day, exclude: busy }).filter((c) => Array.isArray(c.look)); } catch (e) { /* the roster as it stands */ }
  for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(i / 4) % 4, st = (side < 0 ? fans.g : fans.a).shift(), c = st ? null : town.shift();
    if (!st && !c) continue;
    const x = T.cx + side * (T.cw + 4.5 + row * 1.1), z = T.cz - 14 + ((i * 2.3) % 28), y = 0.92 + row * 0.55;
    const seed = st ? st.seed : hashStr('cit:' + c.name) % 100000, nm = st ? st.name : c.name;
    const look = st ? coveredLook(side < 0 ? 'college' : 'naval', seed, !!st.fem) : c.look.slice();
    const n = G.cast.spawn({ id: 'co:spec' + i, name: nm, title: st ? (side < 0 ? 'Cadet, Military College' : 'Midshipman, Naval Academy') + ', watching the collegiate match' : 'Watching the collegiate match', role: 'public', seed, look, party: c?.party || 'IND', x, y, z });
    if (st) { n.acadStudent = st.id; n.call = (side < 0 ? 'Cadet ' : 'Midshipman ') + surnameOf(nm); }
    busy.add(nm); n.college = 'spectator'; n.doing = 'watching'; n.script = { type: 'spot', key: n.id, x, y, z, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 }; n.placeAt(n.script); n.coHome = { x, y, z }; M.crowd.push(n); }
  M.ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff4c0, emissive: 0x554400 })); G.scene.add(M.ball);
  M.line = M.gen.map((p) => p.name).join(' & ') + ' v ' + M.adm.map((p) => p.name).join(' & ');
}
function matchTick(G, dt) {
  const M = OUTP.match, T = STAD; if (!M) return;
  for (const n of [...M.people, ...M.crowd]) { const h = n.coHome; if (!h) continue; if (n.script !== n.cscript && n.cscript) n.script = n.cscript; const player = M.people.includes(n); if (!Number.isFinite(n.pos.x) || !Number.isFinite(n.pos.z) || Math.abs(n.pos.x - h.x) > 0.5 || Math.abs(n.pos.z - h.z) > (player ? 3.5 : 0.5)) { n.pos.set(h.x, h.y, h.z); n.state = 'idle'; } n.pos.y = h.y; }
  M.t += dt; const per = 1.3, ph = (M.t % per) / per, leg = Math.floor(M.t / per), dir = leg % 2 ? 1 : -1;
  const zg = Math.sin(leg * 1.7) * 3.2, za = Math.cos(leg * 1.3) * 3.2;
  const x0 = dir > 0 ? T.cx - 8.5 : T.cx + 8.5, x1 = 2 * T.cx - x0, z0 = T.cz + (dir > 0 ? zg : za), z1 = T.cz + (dir > 0 ? za : zg);
  M.ball.position.set(x0 + (x1 - x0) * ph, 0.95 + Math.sin(ph * Math.PI) * 1.1, z0 + (z1 - z0) * ph);
  // each player faces across the table and steps sideways to the ball, on their own legs (the side-step: see anim.js)
  const mv = (p, tz) => { const n = p.n, z0 = n.pos.z; n.pos.z += (tz - n.pos.z) * Math.min(1, dt * 3);
    if (n.state !== 'drill' && n.state !== 'gone') { n.state = 'drill'; n.path = null; n.drill = null; }
    n.vel.set(0, 0, (n.pos.z - z0) / Math.max(dt, 1e-3)); n.yaw = n.coHome.x < T.cx ? Math.PI / 2 : -Math.PI / 2;
    if (n.paddle && !n.paddle.userData.held) n.paddle.position.set(n.pos.x + (n.pos.x < T.cx ? 0.5 : -0.5), 1.05, n.pos.z);
    if (n.fig) { if (n.rig) n.rig.mesh.visible = false; n.fig.group.position.set(n.pos.x, 0.06, n.pos.z); n.fig.group.rotation.y = n.yaw; n.fig.update(M.t, 'play', M.ball.position); } };
  // stay on the court: sideways steps of a couple of metres about each player's own spot
  M.gen.forEach((p) => mv(p, p.n.coHome.z + zg * 0.5));
  M.adm.forEach((p) => mv(p, p.n.coHome.z + za * 0.5));
  if (leg !== M.leg) { M.leg = leg; if (leg % 3 === 0) { const gWins = (hashStr('pt' + leg + ':' + G.career.s.day) % 100) < 52; if (gWins) M.sg++; else M.sa++;
      if ((M.sg >= 11 && M.sg - M.sa >= 2) || (M.sa >= 11 && M.sa - M.sg >= 2)) { const c = coOf(G); if (M.sg > M.sa) M.setg++; else M.seta++; M.sg = 0; M.sa = 0;
        if (M.setg === 2 || M.seta === 2) { if (M.setg > M.seta) c.stad.g++; else c.stad.a++; c.stad.log.unshift({ d: G.career.s.day, g: M.setg, a: M.seta }); c.stad.log = c.stad.log.slice(0, 10); M.setg = 0; M.seta = 0; } } } }
  M.paint = (M.paint || 0) - dt; if (M.paint <= 0) { M.paint = 0.5; const SB = stadBoardOf(G); if (SB) paintStad(SB, G, M); }
}


// the cast sends anyone without a schedule of its own away; hold our people to their posts (as game/college.js does)
function holdPeople(list) {
  for (const n of list) { if (!n) continue;
    if (!n.cscript) n.cscript = n.script;
    if (n.cscript && (n.script !== n.cscript || n.state === 'gone')) { n.script = n.cscript; try { n.placeAt(n.cscript); } catch (e) { /* */ } }
    if (n.seat && n.state !== 'sit' && n.cscript?.type === 'seat') { try { n.placeAt(n.cscript); } catch (e) { /* */ } }
  }
}
let _chk = 0, _boardT = 0;
function tick(G, dt) {
  if (!G.career?.s || !G.player) return;
  _chk -= dt;
  const p = G.player.body.pos;
  if (_chk <= 0) { _chk = 1.5;
    const d = Math.hypot(p.x - 615, p.z + 200);
    if (d < 300 && !OUTP) spawnOutside(G); else if (d > 360 && OUTP) despawnOutside(G);
    if (G._sportsHoldCollege) { if (OUTP?.match) holdStadiumCourt(G); }
    else if (OUTP && !OUTP.match && Math.hypot(p.x - STAD.cx, p.z - STAD.cz) < 220) spawnMatch(G);
    // JAP-58: the aides, instructors and cadets live in the real on-campus Command Building; they are there whenever you come near
    const nearCmd = p.x > 630 && p.x < 712 && p.z > -222 && p.z < -124;
    const shift = inClass(G) + ':' + G.career.s.day;
    if (nearCmd && !VISIT) { VISIT = { out: CMD.front, which: 'campus', shift }; try { spawnSuitePeople(G); paintHallBoards(G); paintCommandNation(G.city, G.seed?.nation?.name || ''); } catch (e) { console.warn('command building people', e); } }
    else if (!nearCmd && VISIT) { VISIT = null; despawnSuitePeople(G); }
    else if (VISIT && VISIT.shift !== shift) { VISIT.shift = shift; try { spawnSuitePeople(G); paintHallBoards(G); } catch (e) { console.warn('command building people', e); } }
    // an old save left inside the former off-map suite is brought to the Command Building
    if (Math.hypot(p.x - SUITE.x, p.z - SUITE.z) < 80) G.teleport(CMD.entry.x, CMD.entry.y, CMD.entry.z, CMD.entry.yaw);
    holdPeople([...PEOPLE, ...(OUTP ? OUTP.people : []), ...(OUTP?.match ? [...OUTP.match.people, ...OUTP.match.crowd] : [])]);
    if (--_boardT <= 0) { _boardT = 10; paintAll(G); if (!OUTP?.match) { const SB = stadBoardOf(G); if (SB) paintStad(SB, G, { sg: 0, sa: 0, setg: 0, seta: 0, gen: [], adm: [], line: 'Next fixture: Generals v Admirals' }); } }
  }
  if (OUTP) { runnerTick(G, dt); if (G._sportsHoldCollege) { if (OUTP.match) holdStadiumCourt(G); } else matchTick(G, dt); }
}

async function stadScene(G) {
  const M = OUTP?.match, c = coOf(G);
  const line = M ? M.line + '. Sets ' + M.setg + '\u2013' + M.seta + ', game ' + M.sg + '\u2013' + M.sa + '.' : 'The court is being prepared.';
  await G.ui.say({ name: 'The Collegiate Stadium', role: 'Behind the Military College', line: 'The Military College Generals play the Naval Academy Admirals here. ' + line + ' Season at this stadium: Generals ' + c.stad.g + ', Admirals ' + c.stad.a + '.', choices: [{ t: 'Watch on.' }] });
  G.ui.endTalk();
}
export function holdStadiumCourt(G) {
  if (!OUTP?.match) return;
  const M = OUTP.match;
  for (const n of [...(M.people || []), ...(M.crowd || [])]) {
    try { G?.cast?.remove?.(n); } catch (e) { /* */ }
    try { if (n.paddle) G?.scene?.remove?.(n.paddle); if (n.fig) G?.scene?.remove?.(n.fig.group); } catch (e) { /* */ }
  }
  try { if (M.ball) G?.scene?.remove?.(M.ball); } catch (e) { /* */ }
  OUTP.match = null;
}
export const _co = () => ({ SU, VISIT, PEOPLE, OUTP, RUNNERS });
