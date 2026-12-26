// JAP-44: what happens in the Commander-in-Chief's Office, the School Halls, on the Academy Scoreboards and in the
// Collegiate Stadium of the Military College. Started from game/college.js init.
import * as THREE from 'three';
import { Builder } from '../world/kit.js';
import { SUITE, OFFICE, HALLS, STAD, buildSuite, CMD, CMD_HALLS, paintCommandNation } from '../world/collegeoffice.js';
import { uniformLook, seriesLine } from './academies.js';
import * as RB from './ribbons.js';
// JAP-100: military staff always wear the ribbons their branch, rank and years have earned
const staffRibbons = (L, svc, seed, rank) => RB.dress(L, svc, RB.serviceRack(svc, seed, { rank, kind: 'officer', instructor: true }), { rank });
import { rng, hashStr, sleep, dateOf, bus } from '../util.js';

let SU = null, VISIT = null, PEOPLE = [], OUTP = null, RUNNERS = [], INFO = null;
const FIRST = { f: ['Anna', 'Johanna', 'Marit', 'Lies', 'Clara', 'Hanna', 'Sofie', 'Femke', 'Eva', 'Ida', 'Roos', 'Mira'], m: ['Pieter', 'Jan', 'Willem', 'Hendrik', 'Joris', 'Maarten', 'Thomas', 'Daniel', 'Kees', 'Ruben', 'Samuel', 'Arend', 'Teun', 'Lucas', 'Bram', 'Elias', 'Frans', 'Gerrit'] };
const SURN = ['de Wit', 'van Dam', 'Brouwer', 'Hendriks', 'Jansen', 'de Groot', 'Visser', 'Bos', 'Kuiper', 'Hoek', 'Schouten', 'van Rijn', 'Mol', 'Verhoef', 'Dekker', 'Blom', 'Hasbrouck', 'Ten Broeck', 'Roosa', 'Elmendorf', 'DuBois', 'Bevier', 'LeFevre', 'Schoonmaker'];
const nameOf = (seed, fem) => (fem ? FIRST.f : FIRST.m)[hashStr('cf' + seed) % (fem ? FIRST.f : FIRST.m).length] + ' ' + SURN[hashStr('cs' + seed) % SURN.length];
const tfmt = (sec) => Math.floor(sec / 60) + ':' + (sec % 60).toFixed(1).padStart(4, '0');
// whoever holds the Sovereign office: never a hardcoded person
const isSovereign = (G) => { const s = G.career?.s; return !!s && (s.office === 'sov' || !!G.isHead); };   // the same test as the Admiralty: the sovereign's own office, wherever it is held
const headT = (G) => G.headTitle || 'Sovereign';

export function coOf(G) {
  const s = G.career.s;
  return (s.collegeOffice ||= { stad: { g: 0, a: 0, log: [] }, visits: 0 });
}

const HOUSES = ['Orange', 'Lion', 'Eagle', 'Laurel'];
export function records(G) {
  const s = G.career.s, day = s.day;
  const cadets = [];
  for (let i = 0; i < 10; i++) { const seed = 71000 + i * 29 + (day % 11) * 7, fem = hashStr('fx' + seed) % 4 === 0; cadets.push({ name: 'Cadet ' + nameOf(seed, fem), house: HOUSES[i % 4] }); }
  const mids = [];
  for (let i = 0; i < 4; i++) { const seed = 73000 + i * 31 + (day % 7) * 5; mids.push({ name: 'Midshipman ' + nameOf(seed, hashStr('mx' + seed) % 4 === 0), house: HOUSES[(i + 1) % 4] }); }
  const r = rng('assault:' + day);
  const times = [...cadets, ...mids].map((p) => ({ ...p, t: 96 + r() * 62 }));
  if (s.college?.course?.best) times.push({ name: G.seed.you.name + ' (you)', house: '', t: s.college.course.best, you: true });
  times.sort((a, b) => a.t - b.t);
  const rm = rng('marks:' + day);
  const marks = [...cadets.slice(0, 6), ...mids.slice(0, 2)].map((p) => ({ ...p, score: Math.round(38 + rm() * 12) })).sort((a, b) => b.score - a.score);
  const rh = rng('houses:' + day);
  const houses = HOUSES.map((n) => ({ n, pts: Math.round(90 + rh() * 60) })).sort((a, b) => b.pts - a.pts);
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
  G._spawnSuite = spawnSuitePeople;
  INFO = info; if (G._coInit) return; G._coInit = true;
  import('./intelhq.js').then((m) => m.initIntelHQ(G)).catch((e) => console.warn('intel hq', e));
  import('./classroom_schedule.js').then((m) => { SIDE = m; m.initSideClasses(G); }).catch((e) => console.warn('side classes', e));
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
    const i = await G.ui.say({ name: "The Commander-in-Chief's Desk", role: 'The Military College', line: 'This is the desk of the Commander-in-Chief, ' + HT + ' ' + (s.headName || '') + '. The duty officer will clear a corner of it for your own papers.', choices: [{ t: 'Work at my own desk here: my own office, mail and schedule' }, { t: 'Follow Academy Schedule \u00b7 Academy Residence Mode' }, { t: 'Very well.' }] });   // JAP-111
    G.ui.endTalk();
    if (i === 0) { const CA = await import('./careers.js'); await CA.officeDesk(G, { inPlace: true }); }   // the same desk as the player's own office
    if (i === 1) { const m = await import('./academy_stay.js'); await m.openStaySheet(G, 'military'); }   // JAP-112
    return;
  }
  for (;;) {
    const pick = await G.ui.sheet((doc, done) => {
      const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
      doc.append(el('div', 'kick', "The Commander-in-Chief's Desk \u00b7 the Military College"), el('h2', null, s.desk.length ? (s.desk.length > 1 ? s.desk.length + ' acts wait for your hand.' : 'The ' + s.desk[0].title + ' waits for your hand.') : 'The imperial desk is clear.'));
      doc.append(el('p', 'note', 'Every duty of the ' + HT + "'s office can be done from this desk, with the same force as from the desk at the Capitol. Only meetings that must be held in person on the Capitol floor stay there."));
      const col = el('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:14px';
      const row = (t, sub, k, primary) => { const b = el('button', 'btn' + (primary ? ' primary' : ''), t); b.type = 'button'; b.style.textAlign = 'left'; b.append(el('div', 'note', sub)); b.onclick = () => done(k); col.append(b); };
      row('Your desk \u00b7 the same as at the Capitol', 'Your own mail, schedule, staff and every duty of the office, exactly as at the Executive Wing desk.', 'capdesk', true);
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
      row('Follow Academy Schedule \u00b7 Academy Residence Mode', ((s.academyStayMode && s.academyStayMode !== 'naval') ? 'On: ' : 'Off: ') + 'live the whole Military College day, waking at the cadet quarters at 06:30. Only mandatory outside duties are raised.', 'academystay');   // JAP-111
      row('Stand up', 'Back to the office.', 'stand');
      doc.append(col);
    });
    if (!pick || pick === 'stand') return;
    try {
      if (pick === 'capdesk') { const SC = await import('./scenes.js'); await SC.deskScene(G, { inPlace: true }); }
      else if (pick === 'signbills') { const SC = await import('./scenes.js'); if (s.desk.length) { while (s.desk.length) { const r = await SC.actSheet(G, s.desk[0]); if (!r) break; } if (!s.desk.length) G.career.done?.('desk'); } else { G.ui.toast('No act waits for your signature. The bills before the chambers are on the desk computer.', 4500); await SC.deskComputer(G, 'bills'); } }
      else if (pick === 'sign') { const SC = await import('./scenes.js'); while (s.desk.length) { const r = await SC.actSheet(G, s.desk[0]); if (!r) break; } if (!s.desk.length) G.career.done?.('desk'); }
      else if (pick === 'exec') { const m = await import('./executive.js'); await m.execDesk(G); }
      else if (pick === 'orders') { const m = await import('./offices.js'); await m.officesSheet(G, 'mine'); }
      else if (pick === 'cabinetmeet') { const SC = await import('./scenes.js'); await SC.cabinetScene(G, { site: 'cmd' }); }   // round the war-map table, here
      else if (pick === 'pressbrief') { const SC = await import('./scenes.js'), pr = G.city?.academyExec?.mc?.press;
        if (!pr) await SC.presserScene(G);
        else {   // the College's own Press Room, and straight back to this office after: never the Capitol
          const p = G.player.body.pos, back = { x: p.x, y: p.y, z: p.z, yaw: G.player.yaw ?? 0 };
          try { await SC.presserScene(G, { venue: { lec: pr.lec, seats: pr.seats, pod: pr.pod, yaw: { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[pr.back], academy: 'mc' } }); }
          finally { try { await G.ui.fade?.(true, 200); if (G.player.state === 'seat') G.player.stand(); G.teleport(back.x, back.y, back.z, back.yaw); await G.ui.fade?.(false, 250); } catch (e) { /* */ } } } }
      else if (pick === 'cables') { const m = await import('./sitroom.js'); await m.directLines(G); }
      else if (pick === 'war') { const m = await import('./sitroom.js'); await m.situationTable(G); }
      else if (pick === 'ceremonies') { const m = await import('./ceremonies.js'); await m.deskCeremonies(G); }
      else if (pick === 'bills') { const m = await import('./scenes.js'); await m.deskComputer(G, 'bills'); }
      else if (pick === 'pc') { const m = await import('./scenes.js'); await m.deskComputer(G, 'inbox'); }
      else if (pick === 'board') await boardScene(G, 'parade');
      else if (pick === 'academystay') { const m = await import('./academy_stay.js'); await m.openStaySheet(G, 'military'); }   // JAP-111 (JAP-112: this desk is the Military College)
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
function hourNow(G) { return (((G.clock.minute % 1440) + 1440) % 1440) / 60; }
// JAP-109: the side classrooms follow the all-day side-room timetable (classroom_schedule.js): weekdays 7:45-12 and 1-6,
// Saturday mornings 8-12. Before, they only filled 9-12 and 1-4, and only as of the moment you came near.
function inClass(G, key) { const per = SIDE?.periodNow?.(G); if (per) return per.i >= 0; const dt = dateOf(G.career.s.day); if (dt.weekday === 'Sunday' || dt.holiday) return false; const h = Math.floor(hourNow(G)); if (h < 9 || h >= 16 || h === 12) return false; return dt.weekday !== 'Saturday' || h < 12; }
let SIDE = null, _sidePer = null;

function paintHallBoards(G) {
  const boards = SU?.boards || G.city?.collegeHallBoards; if (!boards) return; const dt = dateOf(G.career.s.day);
  for (const Hh of CMD_HALLS) { const BD = boards[Hh.key]; if (!BD) continue; const x = BD.cx;
    x.fillStyle = '#1f2d26'; x.fillRect(0, 0, BD.w, BD.h); x.strokeStyle = '#6b4a2a'; x.lineWidth = 18; x.strokeRect(9, 9, BD.w - 18, BD.h - 18);
    x.fillStyle = '#f1efe4'; x.textAlign = 'left';
    HALL_LESSON[Hh.key].forEach((t, i) => { x.font = i ? '34px Georgia, serif' : '700 44px Georgia, serif'; x.fillText(t, 50, 80 + i * 76); });
    x.font = 'italic 24px Georgia, serif'; x.textAlign = 'right'; x.fillText(dt.weekday + ' ' + dt.dom + ' ' + dt.month, BD.w - 40, BD.h - 30);
    BD.tex.needsUpdate = true; }
}
function spawnSuitePeople(G) {
  G._spawnSuite = spawnSuitePeople;   // classroom_schedule.js calls it when someone sits down before the building has filled
  despawnSuitePeople(G);
  // JAP-111: a fallback instructor placed by classroom_schedule.js (same id) is replaced by the Command Building's own
  try { for (const n of (G.cast?.list || []).slice()) if (n && n._jap111Fallback) G.cast.remove(n); } catch (e) { /* */ }
  const day = G.career.s.day;
  CMD_HALLS.forEach((Hh, hi) => {
    if (!Hh.seats || !inClass(G, Hh.key)) return;
    const tseed = 81000 + hi * 7, tfem = hi === 1, tn = nameOf(tseed, tfem);
    const f = Hh.front, t = G.cast.spawn({ id: 'co:instr' + hi, name: tn, title: 'Instructor, ' + Hh.name + ', the Military College', role: 'public', seed: tseed, look: staffRibbons(uniformLook('college', tseed, tfem, { age: 0.4, officer: true }), 'army', tseed, 2), party: 'IND', x: f.x, y: CMD.fy + CMD.dais, z: f.z });
    t.college = 'instructor'; t.call = 'Major ' + tn.split(' ').slice(-1)[0]; t.doing = 'teaching'; t.script = { type: 'spot', key: 'co:instr' + hi, x: f.x, y: CMD.fy + CMD.dais, z: f.z, yaw: f.yaw }; t.placeAt(t.script); PEOPLE.push(t);
    Hh.seats.forEach((seat, i) => { if ((hashStr('seat' + hi + i + day) % 5) === 0 || seat.taken === 'you') return; seat.taken = null;   // a chair you sit in stays yours
      const seed = 82000 + hi * 400 + i * 17 + (day % 5) * 3, fem = hashStr('cf' + seed) % 5 === 0, nm = nameOf(seed, fem);
      const k = G.cast.spawn({ id: 'co:cadet' + hi + '_' + i, name: nm, title: 'A cadet of the Military College, in the ' + Hh.name, role: 'public', seed, look: uniformLook('college', seed, fem, {}), party: 'IND', x: seat.x, y: CMD.fy, z: seat.z });
      k.college = 'cadet'; k.call = 'Cadet ' + nm.split(' ').slice(-1)[0]; k.doing = 'in class'; k.script = { type: 'seat', key: k.id, seat }; k.placeAt(k.script); PEOPLE.push(k); });
  });
  // the duty officer at the Anteroom desk, facing whoever comes in from the School Halls
  { const seed = 80555, nm = nameOf(seed, false), ds = G.city?.collegeCommandBuilding?.dutySeat, D = CMD.duty, x = ds?.x ?? D.x, z = ds?.z ?? D.z;
    const n = G.cast.spawn({ id: 'co:duty', name: nm, title: "Duty officer, the Commander-in-Chief's Office", role: 'public', seed, look: staffRibbons(uniformLook('college', seed, false, { age: 0.35, officer: true }), 'army', seed, 1), party: 'IND', x, y: CMD.fy, z });
    n.college = 'duty'; n.call = 'Captain ' + nm.split(' ').slice(-1)[0]; n.doing = 'on duty';
    if (ds && ds.taken !== 'you') { ds.taken = null; n.script = { type: 'seat', key: 'co:duty', seat: ds }; }
    else n.script = { type: 'spot', key: 'co:duty', x: D.x, y: CMD.fy, z: D.z + 1.05, yaw: D.yaw };   // the chair is taken: standing by the desk
    n.placeAt(n.script); PEOPLE.push(n); }
}
function despawnSuitePeople(G) { for (const n of PEOPLE) { try { if (n.seat) n.seat.taken = null; G.cast.remove(n); } catch (e) { /* */ } } PEOPLE = []; }

// ------------------------------------------------------------------ outdoors
const LOOP = () => { const zN = -174, zS = -226, xE = 663, xW = 567; return [{ x: xW + 2, z: zN }, { x: xE, z: zN }, { x: xE, z: zS }, { x: xW, z: zS }, { x: xW + 2, z: zN }]; };
function spawnOutside(G) {
  OUTP = { people: [], match: null };
  const L = LOOP();
  for (let i = 0; i < 3; i++) { const seed = 84000 + i * 23 + (G.career.s.day % 9), fem = i === 1, nm = nameOf(seed, fem), p0 = L[0];
    const n = G.cast.spawn({ id: 'co:runner' + i, name: nm, title: 'A cadet of the Military College, on the assault course', role: 'public', seed, look: uniformLook('college', seed, fem, {}), party: 'IND', x: p0.x - i * 1.2, y: 0, z: p0.z + i * 0.8 });
    n.college = 'cadet'; n.call = 'Cadet ' + nm.split(' ').slice(-1)[0]; n.doing = 'running the assault course';
    n.script = { type: 'spot', key: n.id, x: n.pos.x, y: 0, z: n.pos.z, yaw: Math.PI / 2 }; n.placeAt(n.script);
    OUTP.people.push(n); RUNNERS.push({ n, seg: 0, u: i * 0.08, v: 4.2 + i * 0.5 });
  }
}
function despawnOutside(G) { if (!OUTP) return; for (const n of [...OUTP.people, ...(OUTP.match?.people || []), ...(OUTP.match?.crowd || [])]) { try { G.cast.remove(n); } catch (e) { /* */ } try { if (n.paddle) G.scene.remove(n.paddle); } catch (e) { /* */ } } if (OUTP.match?.ball) G.scene.remove(OUTP.match.ball); OUTP = null; RUNNERS = []; }

function runnerTick(G, dt) {
  const L = LOOP();
  for (const r of RUNNERS) {
    const a = L[r.seg], b = L[r.seg + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    r.u += r.v * dt / len;
    if (r.u >= 1) { r.u -= 1; r.seg = (r.seg + 1) % (L.length - 1); }
    const a2 = L[r.seg], b2 = L[r.seg + 1];
    const x = a2.x + (b2.x - a2.x) * r.u, z = a2.z + (b2.z - a2.z) * r.u, yaw = Math.atan2(b2.x - a2.x, b2.z - a2.z);
    r.n.pos.set(x, 0.04, z); r.n.yaw = yaw; if (r.n.rig?.root) r.n.rig.root.position.set(x, 0.04, z);
    if (r.n.state !== 'walk') r.n.state = 'walk';
  }
}

// cadets in dress crimson and midshipmen in whites, each under the academy's cover
function coveredLook(acad, seed, fem) { const L = uniformLook(acad, seed, fem, { cap: true, white: acad === 'naval' }); L[22] = 1; L[29] = acad === 'naval' ? 1 : 7; L[35] = 0; return L; }
function spawnMatch(G) {
  const T = STAD, day = G.career.s.day, M = OUTP.match = { people: [], crowd: [], sg: 0, sa: 0, setg: 0, seta: 0, t: 0, gen: [], adm: [], line: '' };
  const mk = (side, i, x, z) => { const acad = side === 'g' ? 'college' : 'naval', seed = (side === 'g' ? 86000 : 87000) + i * 19 + (day % 6) * 11, fem = hashStr(side + seed) % 3 === 0, nm = nameOf(seed, fem);
    const n = G.cast.spawn({ id: 'co:' + side + i, name: (side === 'g' ? 'Cadet ' : 'Midshipman ') + nm, title: side === 'g' ? 'Military College Generals, collegiate pong' : 'Naval Academy Admirals, collegiate pong', role: 'public', seed, look: uniformLook(acad, seed, fem, { white: side === 'a' }), party: 'IND', x, y: 0.06, z });
    n.college = side === 'g' ? 'cadet' : 'midshipman'; n.doing = 'playing collegiate pong'; n.script = { type: 'spot', key: n.id, x, y: 0.06, z, yaw: side === 'g' ? Math.PI / 2 : -Math.PI / 2 }; n.placeAt(n.script);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16), new THREE.MeshStandardMaterial({ color: side === 'g' ? 0x9b2335 : 0x1f3a6e })); pad.rotation.x = Math.PI / 2; G.scene.add(pad); n.paddle = pad;
    n.coHome = { x, y: 0.06, z }; M.people.push(n); (side === 'g' ? M.gen : M.adm).push({ n, name: n.name, base: z }); return n; };
  mk('g', 0, T.cx - 8.5, T.cz); mk('g', 1, T.cx - 6.5, T.cz + 2.5);
  mk('a', 0, T.cx + 8.5, T.cz); mk('a', 1, T.cx + 6.5, T.cz - 2.5);
  for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(i / 4) % 4, seed = 88000 + i * 13 + (day % 4), fem = hashStr('sp' + seed) % 3 === 0, nm = nameOf(seed, fem);
    const x = T.cx + side * (T.cw + 4.5 + row * 1.1), z = T.cz - 14 + ((i * 2.3) % 28), y = 0.92 + row * 0.55;
    const n = G.cast.spawn({ id: 'co:spec' + i, name: (side < 0 ? 'Cadet ' : 'Midshipman ') + nm, title: 'Watching the collegiate match', role: 'public', seed, look: coveredLook(side < 0 ? 'college' : 'naval', seed, fem), party: 'IND', x, y, z });
    n.college = 'spectator'; n.doing = 'watching'; n.script = { type: 'spot', key: n.id, x, y, z, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 }; n.placeAt(n.script); n.coHome = { x, y, z }; M.crowd.push(n); }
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
  const mv = (p, tz) => { const n = p.n; n.pos.z += (tz - n.pos.z) * Math.min(1, dt * 3); if (n.paddle) n.paddle.position.set(n.pos.x + (n.pos.x < T.cx ? 0.5 : -0.5), 1.05, n.pos.z); };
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
    if (nearCmd && !VISIT) { VISIT = { out: CMD.front, which: 'campus' }; try { spawnSuitePeople(G); paintHallBoards(G); paintCommandNation(G.city, G.seed?.nation?.name || ''); } catch (e) { console.warn('command building people', e); } }
    else if (nearCmd && VISIT && SIDE) { const k = SIDE.periodNow(G); const kk = k.i + ':' + (k.kind || '') + ':' + G.career.s.day; if (_sidePer !== null && kk !== _sidePer) { try { spawnSuitePeople(G); } catch (e) { /* */ } } _sidePer = kk; }
    else if (!nearCmd && VISIT) { VISIT = null; despawnSuitePeople(G); }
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
    try { if (n.paddle) G?.scene?.remove?.(n.paddle); } catch (e) { /* */ }
  }
  try { if (M.ball) G?.scene?.remove?.(M.ball); } catch (e) { /* */ }
  OUTP.match = null;
}
export const _co = () => ({ SU, VISIT, PEOPLE, OUTP, RUNNERS });
