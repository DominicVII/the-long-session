// JAP-109: scheduled all-day classes in the side classrooms.
//  - The Military College School Halls (Strategy Hall, Engineering & Artillery Hall, Constitutional & History Hall,
//    the senior Strategy Hall) in the Command Building.
//  - The Naval Academy lecture halls (Navigation & Seamanship, Naval History & Strategy).
//  - The Esopus University lecture halls (Law, History, Political Economy, Natural Philosophy).
// Each room keeps its own daily timetable. During a teaching period the room is live on its own: the instructor at the
// lectern, the students in their seats, the board showing the period's subject, and teaching lines spoken in the room.
// Sitting in any free seat of a live room joins that room's current class (the lesson panel, questions to the room and
// to you, the board filling as it goes); standing up or Esc leaves quietly and the class carries on.
import { dateOf, hashStr, bus } from '../util.js';
import { V3, headOf, paintChalk, runLesson, lessonOn } from './lessonrun.js';
import { lectureFor } from './lecture.js';

// ------------------------------------------------------------------ the daily timetable
// [start hour, end hour, period name]
export const PERIODS = {
  weekday: [[7.75, 9, 'First period'], [9, 10, 'Second period'], [10, 11, 'Third period'], [11, 12, 'Fourth period'],
    [13, 14, 'Fifth period'], [14, 15, 'Sixth period'], [15, 16, 'Seventh period'], [16, 17, 'Eighth period'], [17, 18, 'Evening seminar']],
  saturday: [[8, 9, 'Saturday first period'], [9, 10, 'Saturday second period'], [10, 11, 'Saturday third period'], [11, 12, 'Saturday fourth period']],
  sunday: [],
};
const BREAKS = [[6, 7.75, 'Morning formation, colours and breakfast: classes begin at a quarter to eight.'], [12, 13, 'The dinner hour: the students are in the mess. Classes resume at one.']];

export function hourOf(G) { const m = G?.clock?.minute ?? G?.career?.s?.minute ?? 0; return (((m % 1440) + 1440) % 1440) / 60; }
export function dayKind(G) {
  const dt = dateOf(G?.career?.s?.day ?? 1);
  if (dt.holiday) return { kind: 'holiday', dt };
  if (dt.weekday === 'Sunday') return { kind: 'sunday', dt };
  if (dt.weekday === 'Saturday') return { kind: 'saturday', dt };
  return { kind: 'weekday', dt };
}
// the period index for a room at this moment, or -1 with the reason
export function periodNow(G) {
  const { kind, dt } = dayKind(G), h = hourOf(G);
  if (kind === 'holiday') return { i: -1, why: (dt.holiday?.name || 'A holiday') + ': no classes today.' };
  if (kind === 'sunday') return { i: -1, why: 'Sunday: no classes; the halls are quiet.' };
  const P = PERIODS[kind];
  for (let i = 0; i < P.length; i++) if (h >= P[i][0] && h < P[i][1]) return { i, kind, name: P[i][2], start: P[i][0], end: P[i][1] };
  for (const [a, b, why] of BREAKS) if (h >= a && h < b && kind === 'weekday') return { i: -1, why };
  if (h >= 12 && h < 13) return { i: -1, why: 'The dinner hour: classes resume at one on weekdays.' };
  if (kind === 'saturday' && h >= 12) return { i: -1, why: 'Saturday classes end at noon.' };
  return { i: -1, why: h < 7.75 ? 'Classes begin at a quarter to eight.' : 'Classes are over for the day; the evening belongs to prep and quarters.' };
}
const hm = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60); const hh = H > 12 ? H - 12 : H; return hh + ':' + String(M).padStart(2, '0') + (H >= 12 ? ' PM' : ' AM'); };

// ------------------------------------------------------------------ the rooms and what each teaches, period by period
// topics: one per weekday period (9); Saturday uses the first four.
const R = (id, inst, name, who, rank, subjects) => ({ id, inst, name, who, rank, subjects });
export const ROOMS = [
  R('mc:strategy', 'mc', 'Strategy Hall', 'cadets', 'Major', [
    ['Map reading and terrain', 'Contours, grid references and the lie of the ground'],
    ['The defence in depth', 'Hold the river crossings; reserves behind the ridge'],
    ['Reconnaissance and screening', 'Cavalry screens, patrols and reports'],
    ['The attack: feint and main effort', 'Feint on the left, strike on the right'],
    ['Fire and movement', 'Bounding by sections under covering fire'],
    ['The war game on the sand table', 'Orders, moves and the umpire\u2019s ruling'],
    ['Night operations', 'Forming up, signals and keeping direction'],
    ['Tactics of the combined arms', 'Infantry, guns and horse working together'],
    ['Seminar: battles studied', 'Why the ridge was held, and what it cost']]),
  R('mc:eng', 'mc', 'Engineering & Artillery Hall', 'cadets', 'Captain', [
    ['Surveying and levelling', 'The theodolite, the chain and the level'],
    ['Pontoon bridges', 'Load, current and the spacing of the boats'],
    ['Field fortification', 'The redan, the parapet and the ditch'],
    ['The guns: range and elevation', 'Charge, elevation and the fall of shot'],
    ['Roads and field works', 'Corduroy roads, gabions and fascines'],
    ['Demolition and sapping', 'Charges, fuses and the sap head'],
    ['Siege approaches', 'Parallels, batteries and the breach'],
    ['Ballistics and fuses', 'Time fuses, percussion and trajectory'],
    ['Seminar: the engineer\u2019s reckoning', 'Materials, time and the men to do it']]),
  R('mc:const', 'mc', 'Constitutional & History Hall', 'cadets', 'Professor', [
    ['The Constitution of the Republic', 'The articles, and what each one settles'],
    ['The Congresses of the Republic', 'How the chambers are chosen and sit'],
    ['How a bill becomes law', 'Reading, committee, vote and assent'],
    ['The separation of powers', 'The Congress, the executive and the courts'],
    ['The oath of the officer', 'Duty to the Constitution before any person'],
    ['Military history: the river campaigns', 'Supply, crossings and winter quarters'],
    ['Civil authority and the army', 'The soldier under the law of the land'],
    ['Records and evidence', 'Records are kept: cite them'],
    ['Seminar: constitutional cases', 'Argument from the record']]),
  R('mc:strategy2', 'mc', 'Military Intelligence Hall', 'cadets', 'Colonel', [
    ['The intelligence cycle', 'Direction, collection, analysis and dissemination'],
    ['Sources and their grading', 'Reliability, credibility and corroboration'],
    ['Reconnaissance and observation', 'Posts, patterns and the log'],
    ['Interrogation and the law', 'Prisoners, their rights and their papers'],
    ['Codes and ciphers', 'Substitution, transposition and the key'],
    ['Order of battle', 'Units, strength and commanders'],
    ['Deception', 'Making the enemy act wrongly'],
    ['Counter-intelligence', 'Need to know, and the careless word'],
    ['Seminar: the intelligence estimate', 'Capabilities, courses of action, and honesty'],
  ]),
  R('na:nav', 'na', 'Navigation & Seamanship Hall', 'midshipmen', 'Lieutenant', [
    ['Dead reckoning', 'Course, speed and the log'],
    ['The sextant sight', 'Altitude, index error and the horizon'],
    ['Chart work', 'Bearings, fixes and the dangers marked'],
    ['The tides and currents', 'Springs, neaps and the set of the stream'],
    ['Knots and splices', 'The bowline, the clove hitch and the eye splice'],
    ['Handling of ships', 'Coming alongside, anchoring and the watch'],
    ['Signals and flags', 'The flag hoist and the lamp'],
    ['Coastal pilotage', 'Lights, buoys and leading marks'],
    ['Seminar: a passage planned', 'From harbour to harbour on the chart']]),
  R('na:hist', 'na', 'Naval History & Strategy Hall', 'midshipmen', 'Commander', [
    ['Sea power', 'Why fleets decide the trade of nations'],
    ['The blockade', 'Closing a coast and holding the line'],
    ['Fleet actions', 'The line of battle and breaking it'],
    ['Convoy and escort', 'Protecting the merchantmen'],
    ['Naval gunnery in history', 'Broadside, range and rate of fire'],
    ['Amphibious landings', 'Boats, beaches and the covering ships'],
    ['The age of steam', 'Engines, coal and the new fleets'],
    ['Naval law and custom', 'Prize, neutrality and the flag'],
    ['Seminar: fleet actions studied', 'Essay due Friday']]),
  R('na:ahw', 'na', 'The Seamanship Lecture Hall', 'midshipmen', 'Lieutenant Commander', [
    ['The rules of the road', 'Who gives way, and why'],
    ['Lights and shapes', 'Reading a ship by night and by day'],
    ['Sound signals in fog', 'The whistle, the bell and the gong'],
    ['Ground tackle', 'Anchors, cables and holding ground'],
    ['Heavy weather', 'Heaving to, running before it, and the sea anchor'],
    ['Boatwork', 'The cutter, the whaler and the falls'],
    ['Man overboard', 'The turn, the lookout and the recovery'],
    ['The officer of the watch', 'The log, the standing orders and the captain called'],
    ['Seminar: a night passage', 'Lights met and passed in the Channel']]),
  R('na:ahe', 'na', 'The Engineering Lecture Hall', 'midshipmen', 'Engineer Commander', [
    ['Boilers and the steam cycle', 'Fire, water, steam and work'],
    ['Hull stability', 'Weight, buoyancy and the metacentre'],
    ['The reciprocating engine', 'Cylinders, valves and the crank'],
    ['Coal and stokehold', 'Firing, trimming and the bunkers'],
    ['Pumps and the bilge', 'Keeping the sea out'],
    ['Damage control', 'Shoring, patching and counter-flooding'],
    ['The propeller', 'Pitch, slip and the shaft'],
    ['Engine-room watchkeeping', 'Gauges, logs and the telegraph'],
    ['Seminar: a breakdown at sea', 'Diagnose it and get under way']]),
  R('uni:law', 'uni', 'Lecture Hall of Law', 'students', 'Professor', [
    ['Sources of law', 'Constitution, statute, custom and precedent'],
    ['The separation of powers', 'Who makes, applies and judges the law'],
    ['Precedent', 'Stare decisis and distinguishing a case'],
    ['Statute and interpretation', 'Reading the words the Congress passed'],
    ['Contracts', 'Offer, acceptance and consideration'],
    ['Torts', 'Duty, breach and damage'],
    ['Criminal law', 'Act, intent and the burden of proof'],
    ['Procedure and evidence', 'Pleadings, witnesses and the record'],
    ['Seminar: moot argument', 'Counsel for and against']]),
  R('uni:hist', 'uni', 'Lecture Hall of History', 'students', 'Professor', [
    ['The founding', 'The colonies, the charter and the break'],
    ['The first Congress', 'Who sat, and what it first decided'],
    ['The Charter debates', 'The arguments for and against'],
    ['The river towns', 'Trade, mills and the growth of Esopus'],
    ['Wars of the Republic', 'Causes, campaigns and settlements'],
    ['Reform and the franchise', 'Who could vote, and how it widened'],
    ['Industry and labour', 'The mills, the railways and the unions'],
    ['Historiography', 'Sources, bias and the historian\u2019s craft'],
    ['Seminar: reading the sources', 'Reading for next week']]),
  R('uni:econ', 'uni', 'Lecture Hall of Political Economy', 'students', 'Professor', [
    ['Prices and the grain trade', 'Supply, demand and the market day'],
    ['The treasury and the debt', 'Revenue, bonds and interest'],
    ['Supply and demand', 'Curves, shifts and equilibrium'],
    ['Money and banking', 'Coin, notes and credit'],
    ['Trade and tariffs', 'Advantage, duties and the ports'],
    ['Labour and wages', 'Work, skill and the wage'],
    ['Land and rent', 'The rent of land and its uses'],
    ['Public finance', 'Taxes, spending and the budget'],
    ['Seminar: problem set', 'Problems worked on the board']]),
  R('uni:nat', 'uni', 'Lecture Hall of Natural Philosophy', 'students', 'Professor', [
    ['Motion and force', 'Velocity, acceleration and the laws of motion'],
    ['Light and lenses', 'Refraction, focus and the image'],
    ['Heat and engines', 'Expansion, steam and work'],
    ['Electricity and magnetism', 'Charge, current and the compass'],
    ['Chemistry of the air', 'Gases, combustion and respiration'],
    ['Astronomy', 'The planets, the moon and the seasons'],
    ['Mechanics of fluids', 'Pressure, buoyancy and flow'],
    ['The laboratory method', 'Measurement, error and repetition'],
    ['Seminar: laboratory review', 'Laboratory on Thursday']]),
  R('cath:theology', 'cath', 'Theology and Moral Philosophy Hall', 'Catholic College students', 'Professor of Theology', [
    ['Faith and reason', 'How observation, argument and belief meet'], ['Reading Scripture', 'Context, genre and careful interpretation'], ['Natural law and conscience', 'Principles, cases and the limits of authority'], ['Justice and the common good', 'Duties to neighbours and the Republic'], ['Religious liberty', 'Conscience, civic order and equal rights'], ['Ethics of public service', 'Means, ends and responsibility'], ['Seminar: a difficult choice', 'A case argued from more than one principle']]),
  R('cath:history', 'cath', 'Church and Republic History Hall', 'Catholic College students', 'Professor of History', [
    ['The first communities', 'Parishes, schools and mutual aid'], ['The founding generation', 'Religious conviction and civic argument'], ['Education and the common good', 'The growth of colleges and public schools'], ['Conscience in public life', 'Disagreement, rights and institutions'], ['Reading primary sources', 'Authorship, purpose and historical context'], ['Reform and service', 'Care for the poor and civic responsibility'], ['Seminar: the local archive', 'Build a claim from evidence']]),
  R('cath:literature', 'cath', 'Literature and Rhetoric Hall', 'Catholic College students', 'Professor of Letters', [
    ['Close reading', 'Voice, image and structure'], ['Rhetoric and evidence', 'A claim supported by reasons'], ['Literature and moral choice', 'Character, consequence and judgment'], ['The essay workshop', 'Thesis, paragraphs and revision'], ['Speech and listening', 'Address an audience and answer fairly'], ['Research and citation', 'Trace a source and credit it accurately'], ['Seminar: defend an interpretation', 'Use a passage as evidence']]),
  R('cath:science', 'cath', 'Natural Philosophy and Science Hall', 'Catholic College students', 'Professor of Natural Philosophy', [
    ['Observation and measurement', 'Units, uncertainty and repeatable notes'], ['Motion and force', 'Prediction tested against measurement'], ['Life and environment', 'Systems, evidence and stewardship'], ['Light and matter', 'Models, limits and observation'], ['Laboratory method', 'Controls, records and honest results'], ['Science and public decisions', 'Evidence, uncertainty and responsibility'], ['Seminar: explain the result', 'Separate what was measured from what is inferred']]),
];
export const roomById = (id) => ROOMS.find((r) => r.id === id) || null;

// the scheduled class of a room right now (or at a given period), null when nothing is scheduled
export function classAt(G, roomId, per = periodNow(G)) {
  const room = roomById(roomId); if (!room || per.i < 0) return null;
  const idx = per.i;
  const [topic, point] = room.subjects[idx % room.subjects.length];
  return { room, period: per, topic, point, start: per.start, end: per.end, time: hm(per.start) + ' \u2013 ' + hm(per.end), instructor: room.rank };
}
export function timetableOf(roomId, kind = 'weekday') {
  const room = roomById(roomId); if (!room) return [];
  return PERIODS[kind].map((p, i) => ({ period: p[2], start: p[0], end: p[1], time: hm(p[0]) + ' \u2013 ' + hm(p[1]), topic: room.subjects[i % room.subjects.length][0] }));
}

// ------------------------------------------------------------------ live state
// A player can begin a second career without reloading the page. Keep room actors,
// lesson clocks and seat registration with that career instead of sharing them.
const LIVE = new WeakMap();   // game -> Map(room id -> { instr, pupils: [], board, key, spawned: [] })
const TAGGED = new WeakSet();
const CLOCKS = new WeakMap();
function liveFor(G) { let m = LIVE.get(G); if (!m) { m = new Map(); LIVE.set(G, m); } return m; }
function clockFor(G) { let c = CLOCKS.get(G); if (!c) { c = { acc: 0, say: 0 }; CLOCKS.set(G, c); } return c; }
// JAP-111: the offline generative lexicon engine (generative_speech.js, JAP-88). Loaded once; lines are generated only
// when someone actually speaks (every ~14 s in the room you are in, or when a lesson opens), never per frame.
let GS = null, _gsTried = false;
function lexicon() { if (!_gsTried) { _gsTried = true; import('./generative_speech.js').then((m) => { GS = m; }).catch(() => { GS = null; }); } return GS; }
const DOM_OF = { mc: 'mil', na: 'mil', uni: 'sci' };
const FIRST = ['Anna', 'Johanna', 'Marit', 'Clara', 'Hanna', 'Sofie', 'Eva', 'Ida', 'Pieter', 'Jan', 'Willem', 'Hendrik', 'Joris', 'Thomas', 'Daniel', 'Lucas', 'Bram', 'Elias'];
const SURN = ['de Wit', 'van Dam', 'Brouwer', 'Hendriks', 'Jansen', 'de Groot', 'Visser', 'Bos', 'Kuiper', 'Schouten', 'van Rijn', 'Dekker', 'Hasbrouck', 'Roosa', 'DuBois', 'LeFevre'];
const nm = (seed) => FIRST[hashStr('jf' + seed) % FIRST.length] + ' ' + SURN[hashStr('js' + seed) % SURN.length];
// an emergent, location-aware line from the speaker, kept on the period's subject; falls back to the curriculum line
export function emergentLine(G, n, c, fallback, said = null) {
  const m = lexicon(); if (!m || !n || !c) return fallback;
  try {
    const o = { domain: DOM_OF[c.room.inst] || 'mil' };
    const g = said ? m.replyTo(G, n, said, o) : m.ambient(G, n, o);
    if (!g || g.length < 3 || g === fallback) return fallback;
    // the curriculum point leads (the lesson stays on its subject); the generated, location-aware words follow
    const lead = String(fallback).trim();
    return (/[.!?]$/.test(lead) ? lead : lead + '.') + ' ' + g;
  } catch (e) { return fallback; }
}

// tag every side-classroom seat so sitting in it reaches this module, and register the lecture-hall seats
// (they were never added to any seat list the sit prompt searches, so they could not be sat in at all)
// tag every side-classroom seat so sitting in it reaches this module, and register the lecture-hall seats
// (they were never added to any seat list the sit prompt searches, so they could not be sat in at all)
function lectureHalls(G) {
  const c = G.city?.showcase || {}, out = [];
  for (const [k, h] of Object.entries(c.naval?.halls || {})) if (h?.seats) out.push({ id: 'na:' + k, h });
  // the Academic Hall on the naval campus (Seamanship west, Engineering east)
  for (const [k, h] of Object.entries(G.city?.navalCampusHalls || {})) if (h?.seats) out.push({ id: 'na:' + k, h });
  for (const [k, h] of Object.entries(c.uni?.halls || {})) if (h?.seats) out.push({ id: 'uni:' + k, h });
  for (const [k, h] of Object.entries(c.catholic?.halls || {})) if (h?.seats) out.push({ id: 'cath:' + k, h });
  return out;
}

export function tagSeats(G) {
  if (TAGGED.has(G)) return true;
  let ok = true;
  const halls = G.city?.collegeCommandBuilding?.halls;
  const B = G.B;
  if (halls && B) {
    const rooms = new Set(halls.map((k) => 'co:' + k));
    for (const L of [B.seats || [], B.autoSeats || []]) for (const s of L) if (rooms.has(s.room)) { s.lecture = 'sideclass'; s.classRoom = 'mc:' + s.room.slice(3); }
  } else ok = false;
  const LH = lectureHalls(G);
  if (LH.length) {
    const ex = (G.extraSeats ||= []);
    const LIVE = liveFor(G);
    for (const { id, h } of LH) for (const s of h.seats) { s.lecture = 'sideclass'; s.classRoom = id; if (!ex.includes(s)) ex.push(s); const L = LIVE.get(id) || {}; L.board = h.board; LIVE.set(id, L); }
  } else ok = false;
  const boards = G.city?.collegeHallBoards;
  if (boards) { const LIVE = liveFor(G); for (const [k, b] of Object.entries(boards)) { const L = LIVE.get('mc:' + k) || {}; L.board = b; LIVE.set('mc:' + k, L); } }
  if (ok) TAGGED.add(G);
  return ok;
}

function peopleIn(G, roomId) {
  const instr = [], pupils = [];
  for (const n of G.cast?.list || []) {
    if (!n || n.state === 'gone') continue;
    if (n._classRoom !== roomId && !n._sideRoom) continue;
    if (n._classRoom === roomId) (n._classRole === 'instr' ? instr : pupils).push(n);
  }
  return { instr: instr[0] || null, pupils };
}
// Military College side rooms: the Command Building spawns its instructors (co:instrN) and cadets (co:cadetN_i) itself.
const MC_INDEX = { 'mc:strategy': 0, 'mc:eng': 1, 'mc:const': 2, 'mc:strategy2': 3 };
function mcPeople(G, roomId) {
  const hi = MC_INDEX[roomId]; let instr = null; const pupils = [];
  for (const n of G.cast?.list || []) {
    if (!n || typeof n.id !== 'string') continue;
    if (n.id === 'co:instr' + hi) instr = n;
    else if (n.id.startsWith('co:cadet' + hi + '_')) pupils.push(n);
  }
  return { instr, pupils };
}

async function spawnLecturePeople(G, id, h) {
  const LIVE = liveFor(G);
  const L = LIVE.get(id) || {}; LIVE.set(id, L);
  if (L.spawned || !G.cast) return;
  L.spawned = [];
  // the room already has its own people for the hour (the Naval Academy's instructor and midshipmen, game/academyservice.js)
  if ((G.cast.list || []).some((n) => n && n._classRoom === id && n._classRole === 'instr' && n.state !== 'gone')) return;
  const room = roomById(id); if (!room) return;
  let uniformLook = null; try { uniformLook = (await import('./academies.js')).uniformLook; } catch (e) { /* */ }
  const lec = h.lectern || {}, front = h.front || 'w';
  const off = { w: [0.75, 0], e: [-0.75, 0], n: [0, 0.75], s: [0, -0.75] }[front], yaw = { w: Math.PI / 2, e: -Math.PI / 2, n: 0, s: Math.PI }[front];
  const seed = 91000 + (hashStr(id) % 900), fem = hashStr('if' + id) % 3 === 0, name = nm(seed);
  try {
    const t = G.cast.spawn({ id: 'jap109:instr:' + id, name, title: 'Instructor, ' + room.name + (room.inst === 'na' ? ', the Naval Academy' : room.inst === 'cath' ? ', St. Brigid Catholic College' : ', Esopus University'), role: 'public', seed, look: uniformLook && room.inst === 'na' ? uniformLook('naval', seed, fem, { cap: false }) : undefined, party: 'IND', x: lec.x + off[0], y: 0.42, z: lec.z + off[1], yaw });
    t.script = { type: 'spot', key: t.id, x: lec.x + off[0], y: 0.42, z: lec.z + off[1], yaw }; t.placeAt(t.script);
    t._classRoom = id; t._classRole = 'instr'; t._sideRoom = 1; t.call = room.rank + ' ' + name.split(' ').slice(-1)[0]; t.doing = 'teaching';
    L.spawned.push(t);
  } catch (e) { console.warn('side class instructor', e); }
  (h.seats || []).forEach((seat, i) => {
    if (i % 4 === 3 || seat.taken) return;   // leave free seats for a visitor
    const sd = 92000 + (hashStr(id + ':' + i) % 5000), f2 = hashStr('sf' + sd) % 3 === 0, sn = nm(sd);
    try {
      const k = G.cast.spawn({ id: 'jap109:stud:' + id + ':' + i, name: sn, title: (room.inst === 'na' ? 'A midshipman of the Naval Academy, in ' : room.inst === 'cath' ? 'A student of St. Brigid Catholic College, in ' : 'A student of Esopus University, in ') + room.name, role: 'public', seed: sd, look: uniformLook && room.inst === 'na' ? uniformLook('naval', sd, f2, {}) : undefined, party: 'IND', x: seat.x, y: seat.foot ?? 0, z: seat.z });
      const g = { type: 'seat', key: k.id, seat }; k.script = g; k.placeAt(g);
      k._classRoom = id; k._classRole = 'pupil'; k._sideRoom = 1; k.call = (room.inst === 'na' ? 'Midshipman ' : '') + sn.split(' ').slice(-1)[0]; k.doing = 'in class';
      L.spawned.push(k);
    } catch (e) { /* */ }
  });
}
// JAP-111: guaranteed instructor. The Command Building spawns its side-room instructors only while you are near it, and
// only from the moment its module has run; if a seat is taken in an active period before that, the room gets its own
// instructor at the lectern (same id as the Command Building's, so it is never doubled).
const MC_HALL = { strategy: [655.6, 669.6, -167.45, -156.05], eng: [655.6, 669.6, -155.75, -144.6], const: [675.2, 689.2, -167.45, -156.05], strategy2: [675.2, 689.2, -155.75, -144.6] };
function lecternOf(G, key) {
  const hi = MC_INDEX['mc:' + key];
  try { const H = G.city?.collegeCommandBuilding?.hallDefs?.[hi]; if (H?.front && Number.isFinite(H.front.x)) return H.front; } catch (e) { /* */ }
  const h = MC_HALL[key]; if (!h) return null;
  const west = h[0] < 672, zc = (h[2] + h[3]) / 2;
  // lectern stands by the board on the wall away from the corridor; the corridor is x 669.9-674.9
  return west ? { x: h[0] + 1.2, z: zc + 2.0, yaw: Math.PI / 2 } : { x: h[1] - 1.2, z: zc + 2.0, yaw: -Math.PI / 2 };
}
export function ensureInstructor(G, id) {
  if (!id || !id.startsWith('mc:') || !G.cast?.spawn) return null;
  const hi = MC_INDEX[id]; if (hi == null) return null;
  const want = 'co:instr' + hi;
  let n = G.cast.byId?.get?.(want) || null;
  if (!n) for (const x of G.cast.list || []) if (x && x.id === want) { n = x; break; }
  if (n) {
    if (n.state === 'gone' || n.shown === false) { const f = lecternOf(G, id.slice(3)); try { n.show?.(true); if (f) { n.script = { type: 'spot', key: want, x: f.x, y: 0.65, z: f.z, yaw: f.yaw }; n.placeAt(n.script); } } catch (e) { /* */ } }
    n._classRoom = id; n._classRole = 'instr';
    return n;
  }
  const f = lecternOf(G, id.slice(3)); if (!f) return null;
  const room = roomById(id), seed = 81000 + hi * 7, name = nm(seed);
  try {
    n = G.cast.spawn({ id: want, name, title: 'Instructor, ' + room.name + ', the Military College', role: 'public', seed, party: 'IND', x: f.x, y: 0.65, z: f.z, yaw: f.yaw });
    n.college = 'instructor'; n.call = room.rank + ' ' + name.split(' ').slice(-1)[0]; n.doing = 'teaching';
    n.script = { type: 'spot', key: want, x: f.x, y: 0.65, z: f.z, yaw: f.yaw }; n.placeAt(n.script);
    n.cscript = n.script; n._classRoom = id; n._classRole = 'instr'; n._jap111Fallback = 1;
    const LIVE = liveFor(G), L = LIVE.get(id) || {}; (L.spawned ||= []).push(n); LIVE.set(id, L);
    return n;
  } catch (e) { console.warn('side class instructor fallback', e); return null; }
}

function setShown(list, on) { for (const n of list) { if (!n) continue; n._classHide = !on; if (!on && n.shown) n.show?.(false); } }

function boardLines(c, dt) {
  return [c.topic.toUpperCase(), c.point, 'Period: ' + c.period.name + ', ' + c.time, 'Questions at the end of the hour'];
}
function paintRoom(G, id, c, dt, on) {
  const LIVE = liveFor(G);
  const L = LIVE.get(id); if (!L?.board?.cx) return;
  const key = id + ':' + (on ? c.period.i + ':' + c.period.kind : 'off') + ':' + dt.dom + dt.month;
  if (L.painted === key) return; L.painted = key;
  const date = dt.weekday + ' ' + dt.dom + ' ' + dt.month;
  if (on) paintChalk(L.board, boardLines(c, dt).slice(1), boardLines(c, dt)[0], date, { rows: 4, size: 32 });
  else paintChalk(L.board, ['Next class: ' + hm(PERIODS.weekday[0][0]), roomById(id).name], 'NO CLASS AT THIS HOUR', date, { rows: 4, size: 32 });
}

const LINES = [
  (c, t) => t + ': ' + c.topic + '. ' + c.point + '.',
  (c, t) => t + ': Look at the board. ' + c.point + '. Write that down.',
  (c, t) => t + ': Who can tell me the heart of ' + c.topic.toLowerCase() + '?',
  (c, t) => t + ': Good. Now, the next point of ' + c.topic.toLowerCase() + '.',
];

function tick(G, dt) {
  const clock = clockFor(G); clock.acc += dt; if (clock.acc < 0.5) return; clock.acc = 0;
  if (!TAGGED.has(G) && !tagSeats(G)) return;
  const LIVE = liveFor(G);
  const per = periodNow(G), on = per.i >= 0, { dt: date } = dayKind(G);
  const p = G.player?.body?.pos;
  for (const room of ROOMS) {
    const id = room.id, c = on ? classAt(G, id, per) : null;
    if (id.startsWith('mc:')) {
      // the Command Building owns these people; keep them in step with the side-room timetable
      const { instr, pupils } = mcPeople(G, id);
      let ins = instr;
      if (on && (!ins || ins.state === 'gone') && p && Math.hypot(p.x - 672, p.z + 170) < 140) ins = ensureInstructor(G, id) || ins;   // JAP-111
      if (ins) { ins._classRoom = id; ins._classRole = 'instr'; ins.doing = on ? 'teaching ' + c.topic.toLowerCase() : 'between classes'; }
      for (const k of pupils) { k._classRoom = id; k._classRole = 'pupil'; }
    } else {
      const L = LIVE.get(id) || {}; LIVE.set(id, L);
      const h = lectureHalls(G).find((x) => x.id === id)?.h;
      if (h && p && Math.hypot(p.x - (h.R.x0 + h.R.x1) / 2, p.z - (h.R.z0 + h.R.z1) / 2) < 90) spawnLecturePeople(G, id, h);
      if (L.spawned) setShown(L.spawned, on);
    }
    paintRoom(G, id, c, date, on);
  }
  // ambient teaching: the instructor of the room you are in speaks to the class now and then
  clock.say += 0.5;
  if (on && clock.say >= 14 && p && !lessonOn()) {
    clock.say = 0;
    const here = roomAtPlayer(G);
    if (here) {
      const c = classAt(G, here, per), { instr } = here.startsWith('mc:') ? mcPeople(G, here) : peopleIn(G, here);
      if (c && instr && instr.shown !== false) {
        const base = LINES[hashStr(here + per.i + Math.floor(hourOf(G) * 60)) % LINES.length](c, instr.call || instr.name);
        const k = hashStr(here + per.i + Math.floor(hourOf(G) * 60));
        const pupils = (here.startsWith('mc:') ? mcPeople(G, here) : peopleIn(G, here)).pupils.filter((x) => x.shown !== false);
        const cadet = pupils.length && (k % 3 === 0) ? pupils[k % pupils.length] : null;
        const speaker = cadet || instr;
        const line = emergentLine(G, speaker, c, cadet ? (cadet.call || cadet.name) + ': ' + c.point + '.' : base, cadet ? 'Tell us about ' + c.topic.toLowerCase() + '.' : null);
        try { speaker.onAir ||= { look: null, talk: 0 }; speaker.onAir.talk = 3; G.voices?.say?.({ id: speaker.id, name: speaker.name, look: speaker.look }, line, {}); } catch (e) { /* */ }
        try { bus.emit('subtitle', { name: speaker.call || speaker.name, text: line }); } catch (e) { /* */ }
      }
    }
  }
}
function roomAtPlayer(G) {
  try { const p = G.player.body.pos, r = G.B?.roomAt?.(p.x, p.y + 0.6, p.z); const k = r?.key || '';
    if (k.startsWith('co:') && MC_INDEX['mc:' + k.slice(3)] != null) return 'mc:' + k.slice(3);
    if (/^(na|uni|cath):/.test(k) && roomById(k)) return k;
  } catch (e) { /* */ }
  return null;
}

export function initSideClasses(G) {
  if (G._jap109) return; G._jap109 = true;
  lexicon();   // JAP-111: have the offline lexicon ready before the first lesson
  (G.tickers ||= []).push((dt) => { try { tick(G, dt); } catch (e) { if (!G._jap109w) { G._jap109w = 1; console.warn('side classes', e); } } });
}

// ------------------------------------------------------------------ sitting in
const INST_NAME = { mc: 'the Military College', na: 'the Naval Academy', uni: 'Esopus University', cath: 'St. Brigid Catholic College' };
function lessonFor(c, day, G = null, instr = null) {
  // a whole period, not a single question: the subject is taken apart point by point (each part of the period's
  // heading), each part taught, turned over with the room, put to a pupil and now and then to you, then drawn together.
  const t = c.topic, pt = c.point, low = t.toLowerCase();
  const parts = pt.split(/,|;| and /).map((x) => x.trim()).filter((x) => x.length > 2);
  if (!parts.length) parts.push(pt);
  // the other subjects of this room give the wrong answers, so a wrong answer is still a real thing from the course
  const others = (c.room?.subjects || []).filter(([tt]) => tt !== t).flatMap(([, pp]) => pp.split(/,|;| and /).map((x) => x.trim()).filter((x) => x.length > 2));
  const pick = (k, n) => { const out = []; for (let i = 0; i < others.length && out.length < n; i++) { const o = others[(hashStr(t + k) + i * 7) % others.length]; if (!out.includes(o) && !parts.includes(o)) out.push(o); } while (out.length < n) out.push(['Whatever is quickest', 'Nothing until ordered', 'Luck'][out.length]); return out; };
  const say = (fb) => fb;   // the instructor teaches the period's matter; small talk stays out of the lesson
  const steps = [['T', say('Today, ' + low + '. ' + pt + '. We take it in ' + parts.length + ' part' + (parts.length > 1 ? 's' : '') + '.'), 0]];
  parts.forEach((part, k) => {
    const b = 1 + k;
    steps.push(['T', say('First of all, ' + part.toLowerCase() + ': what it is, and why ' + low + ' turns on it.'), b]);
    steps.push(['T', say('Take a case. Where does ' + part.toLowerCase() + ' decide the matter, and where does it not? Think it through before you write.'), b]);
    steps.push(['Q', 'Which of these belongs to ' + low + ' as we have it today?', [part, ...pick(k, 2)], part + ' is part of ' + low + '; the others belong to other weeks.', b]);
    steps.push(['T', say('Good. Now set ' + part.toLowerCase() + ' beside what came before' + (k ? ': ' + parts[k - 1].toLowerCase() + '.' : '.') + ' How do the two bear on each other?'), b]);
    if (k % 2 === 1 || parts.length === 1) steps.push(['Y', 'You, at the back: in ' + low + ', where does ' + part.toLowerCase() + ' come in?', [part, ...pick(k + 9, 2)], part + ', as on the board.', b]);
  });
  steps.push(['T', say('Draw it together: ' + parts.map((x) => x.toLowerCase()).join(', then ') + '. Hold each against a case of your own.'), parts.length + 1]);
  steps.push(['Q', 'To close: what was today\'s subject?', [t, ...pick(99, 2)], t + ': ' + pt + '.', parts.length + 1]);
  steps.push(['T', 'Questions, then, before the hour ends. Next time we go on from here.', parts.length + 2]);
  return { t, board: [t.toUpperCase(), ...parts, 'Draw it together', 'Questions'], steps };
}
function shotFor(G, room, instr, seat) {
  return (kind, who) => {
    const t = instr;
    if (kind === 'teacher' && t) { const h = headOf(t); return { pos: V3(h.x + 1.2, h.y + 0.2, h.z + 1.8), look: V3(h.x, h.y - 0.08, h.z), fov: 36 }; }
    if (kind === 'pupil' && who) { const h = headOf(who); return { pos: V3(h.x + 1.0, h.y + 0.3, h.z + 1.2), look: V3(h.x, h.y - 0.05, h.z), fov: 36 }; }
    if (t) { const h = headOf(t); const s = seat || t; return { pos: V3(s.x, (s.y ?? 1) + 1.4, s.z), look: V3(h.x, h.y - 0.2, h.z), fov: 58 }; }
    return null;
  };
}
let _enteringClass = false;
export async function sitSideClass(G, seat) {
  if (lessonOn() || _enteringClass) return;
  const id = seat?.classRoom; const room = roomById(id);
  if (!room) return;
  _enteringClass = true;
  try {
  tagSeats(G);
  const per = periodNow(G);
  if (per.i < 0) { G.ui.toast(room.name + ': ' + per.why + ' You sit a while.', 5000); return; }
  const c = classAt(G, id, per);
  let { instr, pupils } = id.startsWith('mc:') ? mcPeople(G, id) : peopleIn(G, id);
  if (id.startsWith('mc:') && !pupils.length) { try { G._spawnSuite?.(G); ({ instr, pupils } = mcPeople(G, id)); } catch (e) { /* */ } }   // a section is never taught to empty chairs
  if (id.startsWith('mc:') && (!instr || instr.state === 'gone')) instr = ensureInstructor(G, id) || instr;   // JAP-111: never stall on a missing instructor
  const LIVE = liveFor(G);
  if (!id.startsWith('mc:') && !(LIVE.get(id)?.spawned)) { const h = lectureHalls(G).find((x) => x.id === id)?.h; if (h) { await spawnLecturePeople(G, id, h); ({ instr, pupils } = peopleIn(G, id)); } }
  if (!id.startsWith('mc:') && (!instr || instr.state === 'gone')) { const L = LIVE.get(id); const f = L?.spawned?.find((x) => x._classRole === 'instr'); if (f) { try { f.show?.(true); if (f.state === 'gone' && f.script) f.placeAt(f.script); } catch (e) { /* */ } instr = f; } }
  if (instr && instr._classHide) setShown([instr, ...(LIVE.get(id)?.spawned || [])], true);
  if (!instr) { G.ui.toast(room.name + ': ' + c.topic + ' is on the timetable now, but the instructor has not come in yet.', 5000); return; }
  pupils = pupils.filter((k) => k !== instr && k.shown !== false);
  const dt = dateOf(G.career.s.day), date = dt.weekday + ' ' + dt.dom + ' ' + dt.month, lec = await lectureFor(G, { roomId: id, t: c.topic, pt: c.point, room: room.name, who: room.who, inst: INST_NAME[room.inst] || 'the school', instr, onWait: () => G.ui.toast((instr.call || instr.name) + ' gathers the notes for ' + c.topic.toLowerCase() + '\u2026', 4000) }), les = lec.les || lessonFor(c, G.career.s.day, G, instr);
  const L = LIVE.get(id) || {}; LIVE.set(id, L);
  const hr = hourOf(G);
  await runLesson(G, {
    title: room.name + ' \u00b7 ' + c.period.name + ' (' + c.time + ') \u00b7 ' + c.topic + (lec.live ? ' \u00b7 live lecture' : lec.notes ? ' \u00b7 from the lecture notes' : ''), les, teacher: instr, pupils, seat, eyes: true,
    paint: (lines) => { if (L.board?.cx) { paintChalk(L.board, lines.slice(1), room.name + ': ' + c.topic, date, { rows: 4, size: 32 }); L.painted = null; } },
    shot: shotFor(G, room, instr, seat), centre: V3(seat.x, (seat.y ?? 1) + 0.6, seat.z), key: 'side:' + id + ':' + per.i,
    open: ('Good ' + (hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening') + '. A visitor has joined us; carry on. ' + c.period.name + ': ' + c.topic.toLowerCase() + '.'),
    close: 'That is the period. ' + c.topic + ' continues next time. Thank you.',
    hands: 'Hands go up among the ' + room.who + '.', handsTag: 'The ' + room.who, yes: (w) => w + '?', callOf: (k) => k.call || k.name,
    good: (w, why) => 'Correct, ' + w + '. ' + why, notq: (w, why) => 'No, ' + w + '. ' + why, visitor: 'Our visitor.', youRight: 'Correct.', youWrong: 'Not quite.',
    chance: 0.78,
    section: (id.startsWith('mc:') || id.startsWith('na:')) ? { svc: id.startsWith('na:') ? 'navy' : 'army', no: id.startsWith('na:') ? `${3 + ((hashStr('sec:' + id) >>> 0) % 2)}${(hashStr('sec:' + id) >>> 3) % 9}${1 + (hashStr('sec:' + id) >>> 7) % 4}` : `${'ABCD'[(hashStr('sec:' + id) >>> 0) % 4]}-${1 + (hashStr('sec:' + id) >>> 4) % 6}`, leader: pupils[0] } : null,
    onEnd: (l) => { try { G.career.log('Sat in on ' + c.topic.toLowerCase() + ' in ' + room.name + (l.asked ? ' (' + l.right + ' of ' + l.asked + ' right)' : '') + '.', 'town'); } catch (e) { /* */ } if (!l.quiet) G.ui.toast(l.asked ? c.topic + ': ' + l.right + ' of ' + l.asked + ' right.' : 'You slip out; ' + c.topic.toLowerCase() + ' goes on without you.', 5000); },
  });
  } catch (e) {
    console.warn('sitSideClass', e);
    try { G.ui?.fade?.(false, 200); } catch (_) {}
    try { if (G.player?.state === 'locked') G.player.state = 'walk'; } catch (_) {}
  } finally {
    _enteringClass = false;
  }
}
export const _live = (G) => G ? liveFor(G) : new Map();
