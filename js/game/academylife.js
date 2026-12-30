// Academy life at the two service academies: the Military College (Army) and the Naval Academy (Navy and Marines).
//
//  1. Registration, grades and meaning. Every cadet and midshipman on the service roll (game/academyservice.js) is tied to a
//     real named citizen of the world roster (G.seed.npcs) and carries a persistent enrollment record: academy, class year
//     (1-4), day enrolled, per-course grades, GPA, standing, major and the personal calling that brought them there.
//     The player registers and studies on exactly the same system.
//  2. The campus is home. While enrolled, a student's residence is the campus barracks; the residence is given back (to
//     their posting or base) when they graduate.
//  3. Graduation Day, once an academic year, and whenever the player asks to hold or watch it: a cinematic ceremony in which
//     each graduate walks up, takes the diploma and commission, shakes the presiding leader's hand and announces where
//     they are going, then receives the O-1 commission in the chosen branch, specialty or MOS.
//  4. Branch matrix: Naval Academy -> Navy (fleet specialties or Navy special operations) or Marines (Corps specialties or
//     Marine special operations); Military College -> Army, by special operations or by MOS.
//  5. A set curriculum calendar: academic year, terms, weeks, the daily periods, labs, drills, midterms, finals, field
//     exercises and Graduation Day.
//
// The save keeps only s.academyLife: compact per-student arrays and small scalars. Grades, GPA, callings, calendars and
// postings are derived or rebuilt on load.
import * as THREE from 'three';
import { rng, hashStr, dateOf, el, bus } from '../util.js';
import { COLLEGE } from '../world/college.js';
import { NAVAL } from '../world/navalcampus.js';

export const YEAR_LEN = 60;          // one academic year, in days (the service roll passes out a class every sixty days)
export const TERMS = 3, TERM_LEN = 20;
const GRAD_HOUR = 10;                // Graduation Day ceremony at 10:00
const MAX_CLASS = 14;                // graduates shown walking the stage in one ceremony

// ------------------------------------------------------------------ academies, courses, majors
export const ACAD = {
  military_college: { svc: 'college', name: 'Military College', short: 'the Military College', who: 'Cadet', whoPl: 'cadets', home: 'the cadet barracks of the Military College', years: ['Plebe', 'Yearling', 'Second Class', 'First Class'] },
  naval_academy: { svc: 'naval', name: 'Naval Academy', short: 'the Naval Academy', who: 'Midshipman', whoPl: 'midshipmen', home: 'the midshipmen\u2019s quarters of the Naval Academy', years: ['Plebe (Fourth Class)', 'Youngster (Third Class)', 'Second Class', 'First Class'] },
};
const ACADS = ['military_college', 'naval_academy'];
const acadOfSvc = (svc) => (svc === 'naval' ? 'naval_academy' : 'military_college');
export const COURSES = {
  military_college: [
    { k: 'tac', t: 'Strategy & Tactics', kind: 'class' }, { k: 'lead', t: 'Leadership & Ethics', kind: 'class' },
    { k: 'eng', t: 'Military Engineering', kind: 'lab' }, { k: 'pt', t: 'Physical Readiness', kind: 'pt' },
    { k: 'law', t: 'Constitutional Law', kind: 'class' }, { k: 'hist', t: 'Military History', kind: 'class' },
  ],
  naval_academy: [
    { k: 'tac', t: 'Strategy & Tactics', kind: 'class' }, { k: 'lead', t: 'Leadership & Ethics', kind: 'class' },
    { k: 'nav', t: 'Navigation & Seamanship', kind: 'lab' }, { k: 'pt', t: 'Physical Readiness', kind: 'pt' },
    { k: 'law', t: 'Constitutional Law', kind: 'class' }, { k: 'hist', t: 'Naval History', kind: 'class' },
  ],
};
export const MAJORS = {
  military_college: ['Military Strategy', 'Civil & Military Engineering', 'International Affairs & Law', 'Leadership & Command', 'Military History'],
  naval_academy: ['Naval Architecture & Engineering', 'Oceanography & Navigation', 'Political Science & Law', 'Cyber & Signals', 'History'],
};
// personal callings: why they are here. w shifts the branch choice (spec ops, marines, engineering, ...)
const CALLINGS = [
  { t: 'to carry on a family tradition of service', w: {} },
  { t: 'to lead in special operations one day', w: { spec: 3 } },
  { t: 'to master engineering and build for the Republic', w: { eng: 3 } },
  { t: 'a calling to defend the Republic', w: {} },
  { t: 'to earn a commission and lead soldiers', w: { line: 2 } },
  { t: 'to serve at sea, as their people always have', w: { navy: 3 } },
  { t: 'to wear the eagle, globe and anchor of the Marines', w: { marines: 4 } },
  { t: 'to fly', w: { fly: 3 } },
  { t: 'to serve the Republic in public life after the service', w: { law: 2 } },
  { t: 'to prove that discipline can make something of them', w: {} },
  { t: 'to see the world from the deck of a ship', w: { navy: 2 } },
  { t: 'to learn command under pressure', w: { spec: 1, line: 1 } },
];

// ------------------------------------------------------------------ branch, special operations and MOS matrix
export const BRANCHES = {
  navy: { name: 'Navy', base: 'a fleet posting', groups: {
    line: { name: 'Fleet & Line', items: [['SWO', 'Surface Warfare, the river and coastal fleet'], ['AVN', 'Naval Aviation'], ['SUB', 'Submarines'], ['ENG', 'Naval Engineering'], ['INTEL', 'Naval Intelligence'], ['SUP', 'Supply Corps']] },
    spec: { name: 'Navy Special Operations', items: [['NSW', 'Naval Special Warfare (SEALs)'], ['EOD', 'Combat Divers & Explosive Ordnance Disposal']] },
  } },
  marines: { name: 'Marine Corps', base: 'a Marine posting', groups: {
    line: { name: 'Corps Specialties', items: [['MINF', 'Marine Infantry'], ['MAVN', 'Marine Aviation'], ['MARM', 'Marine Armor & Artillery'], ['MLOG', 'Marine Logistics'], ['MINT', 'Marine Intelligence']] },
    spec: { name: 'Marine Special Operations', items: [['RAID', 'Marine Raiders'], ['RECON', 'Force Recon']] },
  } },
  army: { name: 'Army', base: 'an Army post', groups: {
    spec: { name: 'Army Special Operations', items: [['RGR', 'Army Rangers'], ['SF', 'Special Forces (Green Berets)'], ['ABN', 'Airborne Reconnaissance'], ['SOAR', 'Special Operations Aviation']] },
    mos: { name: 'Army MOS', items: [['11A', '11A Infantry'], ['12A', '12A Combat Engineering'], ['13A', '13A Field Artillery'], ['19A', '19A Armor'], ['15A', '15A Aviation'], ['25A', '25A Signal'], ['31A', '31A Military Police'], ['35A', '35A Military Intelligence'], ['60A', '60A Medical Corps'], ['90A', '90A Logistics / Quartermaster']] },
  } },
};
export const branchesFor = (acad) => (acad === 'naval_academy' ? ['navy', 'marines'] : ['army']);
const itemOf = (branch, code) => { const B = BRANCHES[branch]; if (!B) return null; for (const g of Object.keys(B.groups)) { const it = B.groups[g].items.find((x) => x[0] === code); if (it) return { branch, group: g, code, name: it[1], spec: g === 'spec' }; } return null; };
const SPEC_GPA = 3.2, SPEC_PT = 3.3, SPEC_LEAD = 3.0;

// ------------------------------------------------------------------ compact state
// rec[id] = [acad(0 college,1 naval), classYear, enrolledDay, seedMix, major, calling, g0..g5 (grade x20), att, citizenIndex, status(0 enrolled,1 graduated), branch, code, gradDay, flags]
const R = { A: 0, Y: 1, D: 2, S: 3, M: 4, C: 5, G0: 6, ATT: 12, CIT: 13, ST: 14, BR: 15, CODE: 16, GD: 17, F: 18 };
const BRC = ['', 'army', 'navy', 'marines'];
const SEEN = new WeakSet();
const num = (v, d, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };

export function lifeOf(G) {
  const s = G.career.s;
  let L = s.academyLife;
  if (!L || typeof L !== 'object') L = s.academyLife = {};
  if (SEEN.has(L)) return L;
  L.v = 1;
  L.epoch = num(L.epoch, 1, 1, 1e7);
  L.lastDay = num(L.lastDay, s.day || 1, 1, 1e7);
  L.rec = L.rec && typeof L.rec === 'object' ? L.rec : {};
  for (const id of Object.keys(L.rec)) { const r = L.rec[id]; if (!Array.isArray(r) || r.length < 19) { delete L.rec[id]; continue; } }
  L.you = Array.isArray(L.you) && L.you.length >= 19 ? L.you : null;
  L.player = L.player && typeof L.player === 'object' ? L.player : {};   // { home0, job0 } residence kept while enrolled
  repairPrematureRankedGraduation(G, L);
  L.grads = Array.isArray(L.grads) ? L.grads.slice(-24) : [];           // recent graduating classes: [acad, day, count, [names...up to 3]]
  L.held = L.held && typeof L.held === 'object' ? L.held : {};           // ceremonies already held: acad -> academic year index
  L.notice = num(L.notice, 0, 0, 1e7);
  SEEN.add(L);
  try { settleRanked(G, L); } catch (e) { console.warn('academy: ranked player', e); }
  return L;
}

// academic calendar from the epoch (day 1 of the world unless moved)
export function academicYearIndex(G, day = G.career.s.day) { const L = lifeOf(G); return Math.max(0, Math.floor((day - L.epoch) / YEAR_LEN)); }
export function dayOfYear(G, day = G.career.s.day) { const L = lifeOf(G); return (((day - L.epoch) % YEAR_LEN) + YEAR_LEN) % YEAR_LEN + 1; }
export const GRAD_DOY = YEAR_LEN;   // Graduation Day is the last day of the academic year
export function nextGraduationDay(G) { const L = lifeOf(G), d = G.career.s.day, k = dayOfYear(G, d); return d + (GRAD_DOY - k); }
const termOf = (doy) => Math.min(TERMS, Math.floor((doy - 1) / TERM_LEN) + 1);
const weekOf = (doy) => Math.floor((doy - 1) / 7) + 1;

// ------------------------------------------------------------------ citizens: every student is a real named citizen
function citizens(G) {
  G.seed ||= {};
  if (!Array.isArray(G.seed.npcs)) G.seed.npcs = [];
  return G.seed.npcs;
}
function citizenFor(G, name, seed, fem) {
  const C = citizens(G);
  let i = C.findIndex((c) => c && c.name === name);
  if (i < 0) { C.push({ id: 'cit_acad_' + (hashStr(name) % 1e6), name, age: 18 + (hashStr('age' + name) % 5), role: 'Student', citizen: true, realRoster: true, seed }); i = C.length - 1; }
  return i;
}
const citizenAt = (G, i) => (G.seed?.npcs || [])[i] || null;

// ------------------------------------------------------------------ enrollment records
function svcStudents(G) {
  const A = G.career.s.acadService;
  return A && Array.isArray(A.students) ? A.students : [];
}
function newRecord(G, acad, year, day, key, name, fem, seed) {
  const r = new Array(19).fill(0);
  r[R.A] = acad === 'naval_academy' ? 1 : 0;
  r[R.Y] = year; r[R.D] = day; r[R.S] = hashStr('al:' + key) % 100000;
  const mj = MAJORS[acad]; r[R.M] = hashStr('maj' + key) % mj.length;
  let c = hashStr('call' + key) % CALLINGS.length;
  if (acad === 'military_college' && /sea|ship/.test(CALLINGS[c].t)) c = 3;
  r[R.C] = c;
  // opening marks: aptitude carried from the service roll, spread across courses
  const rr = rng('grades:' + key);
  for (let g = 0; g < 6; g++) r[R.G0 + g] = Math.round((2.1 + rr() * 1.7) * 20);
  r[R.ATT] = 0; r[R.CIT] = citizenFor(G, name, seed, fem); r[R.ST] = 0; r[R.BR] = 0; r[R.CODE] = 0; r[R.GD] = 0; r[R.F] = 0;
  return r;
}
const recAcad = (r) => (r[R.A] ? 'naval_academy' : 'military_college');

// keep records in step with the service roll: new students get records, and a class that the roll passes out
// (every sixty days) is graduated through the same ceremony rules, silently if nobody watched
export function syncRecords(G) {
  const L = lifeOf(G), day = G.career.s.day || 1, S = svcStudents(G);
  if (!S.length) return L;
  const live = new Set();
  for (const st of S) {
    if (st.status !== 'student') continue;
    live.add(st.id);
    let r = L.rec[st.id];
    if (!r) {
      const year = st.year >= 3 ? 4 : st.year === 2 ? 2 + ((st.k | 0) % 2) : 1;
      r = L.rec[st.id] = newRecord(G, acadOfSvc(st.acad), year, Math.max(1, day - (year - 1) * YEAR_LEN - (hashStr(st.id) % 20)), st.id, st.name, st.fem, st.seed);
    } else if (r[R.ST] === 0) { r[R.F] &= ~1; r[R.Y] = st.year >= 3 ? 4 : st.year === 2 ? 2 + ((st.k | 0) % 2) : 1; }
    else if (r[R.ST] === 1 && st.year <= 1) {   // the same roll slot filled by a new first-year intake
      L.rec[st.id] = newRecord(G, acadOfSvc(st.acad), 1, day, st.id + ':' + day, st.name, st.fem, st.seed);
    }
    const c = citizenAt(G, r[R.CIT]); if (!c || c.name !== st.name) r[R.CIT] = citizenFor(G, st.name, st.seed, st.fem);
  }
  // records whose student has left the roll (passed out): kept enrolled, marked pending, until Graduation Day,
  // so the cinematic ceremony can still call them to the stage
  for (const id of Object.keys(L.rec)) {
    const r = L.rec[id];
    if (r[R.ST] === 0 && !live.has(id)) { r[R.F] |= 1; r[R.Y] = 4; }
  }
  applyHomes(G);
  return L;
}

// ------------------------------------------------------------------ grades
const gradeOf = (r, i) => r[R.G0 + i] / 20;
export function gpaOf(r) { let t = 0; for (let i = 0; i < 6; i++) t += gradeOf(r, i); return Math.round((t / 6) * 100) / 100; }
export const letterOf = (g) => (g >= 3.85 ? 'A' : g >= 3.5 ? 'A-' : g >= 3.15 ? 'B+' : g >= 2.85 ? 'B' : g >= 2.5 ? 'B-' : g >= 2.15 ? 'C+' : g >= 1.85 ? 'C' : g >= 1.5 ? 'C-' : g >= 1.0 ? 'D' : 'F');
export function standingOf(r) { const g = gpaOf(r); return g >= 3.5 ? 'Honors' : g >= 2.0 ? 'Good Standing' : 'Probation'; }
const courseIdx = (acad, k) => COURSES[acad].findIndex((c) => c.k === k);

// a day of study moves every mark a little: attendance, the week's events on the calendar, aptitude
function studyDay(G, day) {
  const L = lifeOf(G), doy = dayOfYear(G, day), ev = calendarEvent(doy), wd = dateOf(day).weekday;
  if (wd === 'Sunday') return;
  const all = Object.entries(L.rec).filter(([, r]) => r[R.ST] === 0);
  if (L.you && L.you[R.ST] === 0) all.push(['you', L.you]);
  for (const [id, r] of all) {
    const acad = recAcad(r), rr = rng('study:' + id + ':' + day);
    const attended = id === 'you' ? (L.player.attDay === day ? L.player.attN || 0 : 0) : 3 + Math.floor(rr() * 3);
    if (id !== 'you') r[R.ATT] = Math.min(9999, r[R.ATT] + attended);
    for (let i = 0; i < 6; i++) {
      const c = COURSES[acad][i];
      let d = (attended / 5 - 0.62) * 1.2 + (rr() - 0.5) * 1.4;
      if (c.kind === 'pt' && (wd === 'Saturday' || ev === 'drill')) d += (rr() - 0.35) * 1.2;
      if (ev === 'midterm' || ev === 'final') d += (rr() - 0.45) * 3.2;       // examinations weigh more
      if (ev === 'field' && (c.kind === 'lab' || c.k === 'tac')) d += (rr() - 0.4) * 2.0;
      if (id === 'you' && !attended) d -= 0.8;                                   // missing class costs the player marks
      r[R.G0 + i] = Math.round(Math.max(0, Math.min(80, r[R.G0 + i] + d)));
    }
  }
}

// class years advance at the end of each academic year, after Graduation Day
function advanceYears(G) {
  const L = lifeOf(G);
  // cadets and midshipmen follow the class year of the service roll (synced above); only the player advances here
  if (L.you && L.you[R.ST] === 0 && L.you[R.Y] < 4) L.you[R.Y]++;
}

// ------------------------------------------------------------------ campus is home
function applyHomes(G) {
  const L = lifeOf(G), S = svcStudents(G), byId = new Map(S.map((x) => [x.id, x]));
  for (const [id, r] of Object.entries(L.rec)) {
    const c = citizenAt(G, r[R.CIT]); if (!c) continue;
    const acad = recAcad(r);
    if (r[R.ST] === 0) {
      if (c.home0 === undefined) c.home0 = c.home ?? null;
      c.home = ACAD[acad].home; c.residence = 'campus'; c.academy = acad;
      c.role = (acad === 'naval_academy' ? 'Midshipman' : 'Cadet') + ', ' + ACAD[acad].name + ', ' + ACAD[acad].years[r[R.Y] - 1];
    } else if (c.residence === 'campus') {
      const p = postingOf(r);
      c.home = p ? p.base : (c.home0 ?? 'Esopus'); c.residence = 'posting';
      if (p) c.role = p.rank + ', ' + p.branchName + ', ' + p.item.name;
    }
    void byId;
  }
  // the player: the same residence rule, the old residence kept in the save and given back on graduation
  const you = G.seed?.you;
  if (you && L.you) {
    if (L.you[R.ST] === 0) { if (L.player.home0 === undefined) L.player.home0 = you.residence ?? null; you.residence = ACAD[recAcad(L.you)].home; }
    else if (L.player.home0 !== undefined) { if (L.player.home0 == null) delete you.residence; else you.residence = L.player.home0; delete L.player.home0; }
  }
}

// ------------------------------------------------------------------ branch choice
function attrs(G, id, r) {
  const st = svcStudents(G).find((x) => x.id === id);
  const apt = st?.apt || {};
  const phys = id === 'you' ? gradeOf(r, 3) / 4 : Math.max(gradeOf(r, 3) / 4, apt.assault ?? 0.5, apt.endur ?? 0.5);
  const lead = id === 'you' ? gradeOf(r, 1) / 4 : Math.max(gradeOf(r, 1) / 4, apt.drill ?? 0.5);
  return { phys, lead, ribbons: st?.ribbons?.length || 0 };
}
export function specOpsEligible(G, id, r) { const a = attrs(G, id, r); return gpaOf(r) >= SPEC_GPA && gradeOf(r, 3) >= SPEC_PT && gradeOf(r, 1) >= SPEC_LEAD && a.phys >= 0.6; }

// returns { branch, code }
export function choosePosting(G, id, r, pick = null) {
  const acad = recAcad(r), call = CALLINGS[r[R.C]] || CALLINGS[0], major = MAJORS[acad][r[R.M]] || '';
  const ok = specOpsEligible(G, id, r), rr = rng('post:' + id + ':' + r[R.D]);
  if (pick && pick.branch && pick.code) {
    const it = itemOf(pick.branch, pick.code);
    if (it && branchesFor(acad).includes(pick.branch) && (!it.spec || ok)) return { branch: pick.branch, code: pick.code };
  }
  let branch;
  if (acad === 'military_college') branch = 'army';
  else {
    let marines = 0.3 + (call.w.marines || 0) * 0.15;
    branch = rr() < Math.min(0.85, marines) ? 'marines' : 'navy';
  }
  const B = BRANCHES[branch];
  const wantsSpec = (call.w.spec || 0) > 0 || rr() < 0.22;
  if (wantsSpec && ok) { const its = B.groups.spec.items; return { branch, code: its[Math.floor(rr() * its.length)][0] }; }
  const gk = branch === 'army' ? 'mos' : 'line', its = B.groups[gk].items;
  const score = (it) => {
    let s = rr() * 2;
    const n = it[1];
    if ((call.w.eng || /Engineer/.test(major)) && /Engineer/.test(n)) s += 3;
    if (call.w.fly && /Aviation/.test(n)) s += 3;
    if (call.w.law && /Intelligence|Police|Signal/.test(n)) s += 1.5;
    if ((call.w.line || 0) && /Infantry/.test(n)) s += 2;
    if (/Cyber/.test(major) && /Signal|Intelligence/.test(n)) s += 2;
    return s;
  };
  return { branch, code: its.map((it) => [it, score(it)]).sort((a, b) => b[1] - a[1])[0][0][0] };
}

export function postingOf(r) {
  const branch = BRC[r[R.BR]]; if (!branch) return null;
  const it = itemOf(branch, r[R.CODE]); if (!it) return null;
  const acad = recAcad(r);
  const rank = branch === 'navy' ? 'Ensign' : 'Second Lieutenant';
  const base = it.spec ? (branch === 'army' ? 'the special operations training base' : branch === 'navy' ? 'the naval special warfare base' : 'the Marine special operations base') : branch === 'army' ? 'an Army post' : branch === 'navy' ? 'the fleet' : 'a Marine base';
  void acad;
  return { branch, branchName: BRANCHES[branch].name, item: it, rank, grade: 'O-1', base, group: BRANCHES[branch].groups[it.group].name };
}

function announceText(G, id, r, name) {
  const p = postingOf(r), acad = recAcad(r), who = ACAD[acad].who;
  if (!p) return '';
  const into = p.branch === 'marines' ? 'commissioning into the Marine Corps' : 'commissioning into the ' + p.branchName;
  return who + ' ' + name + ' \u2014 ' + into + ', ' + p.item.name + (p.item.spec ? ' Special Operations' : '') + '!';
}

// someone who already holds their rank (an officer's commission, the head of state, the school's own command) does not
// sit the course again: their record reads as completed, every mark full, graduated and commissioned. A grade already
// held above O-1 is kept (commissionO1 only sets O-1 for someone not yet on the officers' track).
function alreadyRanked(G) {
  const s = G.career.s, M = s.military?.you;
  return s.office === 'sov' || !!G.isHead || !!s.acadService?.playerCommand || !!(M && M.track === 'off' && (M.g || 0) >= 1);
}
// Older builds immediately marked an already commissioned head of state as a
// perfect graduate on registration. Restore that fresh enrollment to first year
// once, then let the normal calendar carry it through all four academic years.
function repairPrematureRankedGraduation(G, L) {
  const r = L.you;
  if (!r || L.player.voluntary || r[R.ST] !== 1 || !alreadyRanked(G)) return;
  const enrolled = r[R.D] | 0, graduated = r[R.GD] | 0;
  if (!enrolled || !graduated || graduated - enrolled >= YEAR_LEN || r[R.Y] !== 4) return;
  if (![0, 1, 2, 3, 4, 5].every((i) => r[R.G0 + i] >= 80)) return;
  const acad = recAcad(r), day = Math.max(1, enrolled), name = G.seed?.you?.name || 'You';
  const fresh = newRecord(G, acad, 1, day, 'you:full-course:' + name + ':' + day, name, false, 1);
  for (let i = 0; i < 6; i++) fresh[R.G0 + i] = 50;
  fresh[R.C] = r[R.C]; fresh[R.M] = r[R.M]; fresh[R.CIT] = -1;
  L.you = fresh;
  L.player.voluntary = true; L.player.enrolledAt = day;
  delete L.player.attDay; delete L.player.attN; delete L.player.attKeys;
  G.career.log?.('The Registrar corrected an early automatic graduation. Your full course begins again in the first year.', 'town');
}
function settleRanked(G, L) {
  const r = L.you; if (!r || L.player?.voluntary || !alreadyRanked(G)) return;
  if (r[R.ST] === 1 && r[R.G0] === 80) return;
  for (let i = 0; i < 6; i++) r[R.G0 + i] = 80;   // 4.0 in every course
  if (r[R.ST] !== 1) { graduateRecord(G, 'you', r, G.career.s.day); try { applyHomes(G); } catch (e) { /* */ } }
}
// graduate one record: choose posting, commission O-1, release the campus residence
function graduateRecord(G, id, r, day, pick) {
  if (r[R.ST] === 1) return;
  const ch = choosePosting(G, id, r, pick);
  r[R.ST] = 1; r[R.BR] = Math.max(1, BRC.indexOf(ch.branch)); r[R.CODE] = ch.code; r[R.GD] = day; r[R.Y] = 4;
  commissionO1(G, id, r, day);
  if (id === 'you') {
    if (G.career.s.academyLife?.player) G.career.s.academyLife.player.voluntary = false;
    import('./alma.js').then((m) => m.registerAlma?.(G, recAcad(r), { status: 'graduated', degree: 'BS', day })).catch(() => {});
  }
}
// the officer-school rule: a commission comes only on graduating the academy. O-1 in the service record.
function commissionO1(G, id, r, day) {
  const p = postingOf(r); if (!p) return;
  try {
    const s = G.career.s;
    if (id === 'you') {
      const M = s.military;
      if (M && typeof M === 'object') {
        const svc = p.branch === 'army' ? 'army' : 'navy';
        if (!M.you) M.you = { n: G.seed?.you?.name || 'You', svc, track: 'off', g: 1, joined: day, since: day, watches: 0, clean: 0, wc: 0, handled: 0, sec: 0, age: num(G.seed?.you?.age, 22, 17, 80), tr: {}, ribbons: [], commend: [], hist: [] };
        if (M.you.track !== 'off') { M.you.track = 'off'; M.you.g = 1; M.you.since = day; }
        M.you.svc = svc; M.you.tr ||= {}; M.you.tr.academy ||= day;
        M.you.branch = p.branch; M.you.mos = p.item.code;
      }
      s.academyGrad = { acad: recAcad(r), day, branch: p.branch, code: p.item.code, grade: 'O-1' };
    }
    const c = id === 'you' ? null : citizenAt(G, r[R.CIT]);
    if (c) { c.commission = { grade: 'O-1', rank: p.rank, branch: p.branch, code: p.item.code, day }; }
    const st = svcStudents(G).find((x) => x.id === id);
    if (st) { st.branch = p.branchName; st.mos = p.item.code; st.commissionGrade = 'O-1'; st.rank = st.rank || p.rank; }
  } catch (e) { console.warn('academy commission', e); }
}

// ------------------------------------------------------------------ curriculum calendar
const PERIODS = [
  [360, 390, 'Reveille and barracks inspection', 'barracks'], [390, 420, 'Physical training', 'pt'], [420, 450, 'Breakfast in the mess', 'mess'],
  [450, 480, 'Morning colours', 'colours'], [480, 540, 'First period', 'p'], [540, 600, 'Second period', 'p'], [600, 660, 'Third period', 'p'],
  [660, 720, 'Fourth period', 'p'], [720, 780, 'Dinner in the mess', 'mess'], [780, 930, 'Afternoon', 'a'], [930, 990, 'Evening ceremonial parade', 'parade'],
  [990, 1110, 'Library and study hall', 'study'], [1110, 1170, 'Supper in the mess', 'mess'], [1170, 1290, 'Evening study in barracks', 'study'], [1290, 1440, 'Lights out in barracks', 'barracks'],
];
// the subject of a class period: fixed by weekday and period, rotating by term
function subjectAt(acad, wdIdx, period, term) {
  const C = COURSES[acad];
  return C[(wdIdx * 2 + period + term) % C.length];
}
export function calendarEvent(doy) {
  if (doy === GRAD_DOY) return 'graduation';
  const t = termOf(doy), inTerm = ((doy - 1) % TERM_LEN) + 1;
  if (inTerm === 10 || inTerm === 11) return 'midterm';
  if (inTerm === 19 || inTerm === 20) return t === TERMS ? 'final' : 'final';
  if (inTerm === 14 && t === 2) return 'field';
  if (inTerm === 7 && t === 3) return 'field';
  return null;
}
export const EVENT_NAME = { midterm: 'Midterm examinations', final: 'Final examinations', field: 'Field exercise', graduation: 'Graduation Day' };

// the daily timetable for a day, by academy and class year
export function daySchedule(G, acad, classYear = 1, day = G.career.s.day) {
  const doy = dayOfYear(G, day), dt = dateOf(day), wd = dt.weekday, term = termOf(doy), ev = calendarEvent(doy);
  const wi = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].indexOf(wd);
  const out = [];
  for (const [a, b, label, k] of PERIODS) {
    let t = label, subj = null;
    if (k === 'p') {
      const p = Math.round((a - 480) / 60);
      if (ev === 'graduation') t = 'Graduation Day ceremony';
      else if (wd === 'Sunday') t = a < 600 ? 'Chapel' : 'Personal time';
      else if (ev === 'field') t = 'Field exercise: ' + (acad === 'naval_academy' ? 'seamanship and navigation under way' : 'tactics and land navigation in the field');
      else if (wd === 'Saturday') t = 'Saturday drill on the square and the ranges', subj = 'Drill';
      else if (ev === 'midterm' || ev === 'final') { subj = COURSES[acad][(p + term + (ev === 'final' ? 2 : 0)) % 6].t; t = EVENT_NAME[ev] + ': ' + subj; }
      else if (ev === 'field') t = 'Field exercise: ' + (acad === 'naval_academy' ? 'seamanship and navigation under way' : 'tactics and land navigation in the field');
      else { const c = subjectAt(acad, wi, p, term); subj = c.t; t = c.t + (c.kind === 'lab' ? ' (laboratory)' : c.kind === 'pt' ? '' : ' (lecture)'); }
    } else if (k === 'a') {
      if (ev === 'graduation') t = 'Graduation Day: the class passes out';
      else if (wd === 'Sunday') t = 'Sunday liberty';
      else if (wd === 'Saturday') t = 'Athletics and company drill';
      else if (ev === 'field') t = 'Field exercise continues';
      else { const c = COURSES[acad][(wi + term + classYear) % 6]; t = c.kind === 'lab' || c.k === 'nav' || c.k === 'eng' ? c.t + ' laboratory' : 'Drill and practical exercises: ' + c.t; subj = c.t; }
    } else if (k === 'study' && (ev === 'midterm' || ev === 'final')) t = label + ' (examination preparation)';
    out.push({ from: a, to: b, t, subj, k });
  }
  return { day, doy, term, week: weekOf(doy), weekday: wd, event: ev, periods: out, date: dt.text };
}

// the whole academic year as terms and weeks, with the dated events
export function yearCalendar(G, acad, yearIndex = academicYearIndex(G)) {
  const L = lifeOf(G), start = L.epoch + yearIndex * YEAR_LEN, terms = [];
  for (let t = 1; t <= TERMS; t++) {
    const weeks = [];
    for (let d = (t - 1) * TERM_LEN + 1; d <= t * TERM_LEN; d++) {
      const w = Math.floor(((d - 1) % TERM_LEN) / 7), day = start + d - 1, ev = calendarEvent(d);
      (weeks[w] ||= { week: weekOf(d), days: [] }).days.push({ doy: d, day, weekday: dateOf(day).weekday, event: ev, date: dateOf(day).short });
    }
    const exams = [];
    for (let d = (t - 1) * TERM_LEN + 1; d <= t * TERM_LEN; d++) { const ev = calendarEvent(d); if (ev) exams.push({ doy: d, day: start + d - 1, event: ev, date: dateOf(start + d - 1).text }); }
    terms.push({ term: t, name: ['Autumn Term', 'Winter Term', 'Spring Term'][t - 1], from: start + (t - 1) * TERM_LEN, to: start + t * TERM_LEN - 1, weeks, events: exams });
  }
  return { acad, yearIndex, start, end: start + YEAR_LEN - 1, terms, graduation: { day: start + GRAD_DOY - 1, date: dateOf(start + GRAD_DOY - 1).text } };
}

// ------------------------------------------------------------------ player registration and attendance
export function playerEnroll(G, acad) {
  const L = lifeOf(G), day = G.career.s.day;
  if (!ACAD[acad]) return { ok: false, text: 'No such academy.' };
  if (L.you && L.you[R.ST] === 0) return { ok: false, text: 'You are already enrolled at ' + ACAD[recAcad(L.you)].short + '.' };
  const r = newRecord(G, acad, 1, day, 'you:' + (G.seed?.you?.name || '') + ':' + day, G.seed?.you?.name || 'You', false, 1);
  for (let i = 0; i < 6; i++) r[R.G0 + i] = 50;   // a fair start, earned up by attending
  r[R.CIT] = -1;
  L.you = r; L.player.voluntary = true; L.player.enrolledAt = day; applyHomes(G);
  import('./alma.js').then((m) => m.registerAlma?.(G, acad, { status: 'enrolled', day })).catch(() => {});
  G.career.log?.('You registered at ' + ACAD[acad].short + ' as a ' + ACAD[acad].who + ', ' + ACAD[acad].years[0] + '.', 'town');
  return { ok: true, text: 'You are registered at ' + ACAD[acad].short + '. The campus is your home until you graduate.' };
}
export function playerSetCalling(G, idx) { const L = lifeOf(G); if (L.you && CALLINGS[idx]) L.you[R.C] = idx; }
export function playerSetMajor(G, idx) { const L = lifeOf(G); if (L.you && MAJORS[recAcad(L.you)][idx]) L.you[R.M] = idx; }
export function playerAttend(G) {
  const L = lifeOf(G), day = G.career.s.day;
  if (!L.you || L.you[R.ST] !== 0) return { ok: false, text: 'You are not enrolled.' };
  const acad = recAcad(L.you), sch = daySchedule(G, acad, L.you[R.Y], day), m = ((G.clock?.minute ?? 480) % 1440 + 1440) % 1440;
  const p = sch.periods.find((x) => m >= x.from && m < x.to);
  if (!p || !(p.k === 'p' || p.k === 'a' || p.k === 'pt')) return { ok: false, text: 'There is no class, drill or laboratory at this hour. Now: ' + (p ? p.t : 'night') + '.' };
  if (L.player.attDay !== day) { L.player.attDay = day; L.player.attN = 0; L.player.attKeys = []; }
  const key = p.from;
  if (L.player.attKeys.includes(key)) return { ok: false, text: 'You have already attended this period.' };
  L.player.attKeys.push(key); L.player.attN++; L.you[R.ATT] = Math.min(9999, L.you[R.ATT] + 1);
  if (p.subj) { const i = COURSES[acad].findIndex((c) => c.t === p.subj); if (i >= 0) L.you[R.G0 + i] = Math.min(80, L.you[R.G0 + i] + 2); }
  else if (p.k === 'pt') L.you[R.G0 + 3] = Math.min(80, L.you[R.G0 + 3] + 2);
  return { ok: true, text: 'You attended: ' + p.t + '.' };
}
export function playerChoices(G) {
  const L = lifeOf(G); if (!L.you) return [];
  const acad = recAcad(L.you), ok = specOpsEligible(G, 'you', L.you), out = [];
  for (const b of branchesFor(acad)) for (const g of Object.keys(BRANCHES[b].groups)) for (const [code, name] of BRANCHES[b].groups[g].items) out.push({ branch: b, code, name, group: BRANCHES[b].groups[g].name, locked: g === 'spec' && !ok });
  return out;
}

// ------------------------------------------------------------------ views of a student
function nameOfRec(G, id, r) { if (id === 'you') return G.seed?.you?.name || 'You'; return svcStudents(G).find((x) => x.id === id)?.name || citizenAt(G, r[R.CIT])?.name || id; }
export function studentView(G, id) {
  const L = lifeOf(G), r = id === 'you' ? L.you : L.rec[id]; if (!r) return null;
  const acad = recAcad(r), c = id === 'you' ? null : citizenAt(G, r[R.CIT]);
  return {
    id, name: nameOfRec(G, id, r), academy: acad, academyName: ACAD[acad].name, title: ACAD[acad].who, classYear: r[R.Y], className: ACAD[acad].years[r[R.Y] - 1],
    enrolledDay: r[R.D], gpa: gpaOf(r), standing: standingOf(r), major: MAJORS[acad][r[R.M]], calling: CALLINGS[r[R.C]]?.t, attended: r[R.ATT],
    courses: COURSES[acad].map((co, i) => ({ course: co.t, grade: Math.round(gradeOf(r, i) * 100) / 100, letter: letterOf(gradeOf(r, i)) })),
    home: r[R.ST] === 0 ? ACAD[acad].home : (c?.home || postingOf(r)?.base), status: r[R.ST] === 0 ? 'enrolled' : 'graduated',
    citizen: c ? { id: c.id, name: c.name } : null, posting: r[R.ST] === 1 ? postingOf(r) : null, gradDay: r[R.GD] || null,
    specOpsEligible: specOpsEligible(G, id, r),
  };
}
export function roster(G, acad) {
  const L = lifeOf(G);
  const out = Object.entries(L.rec).filter(([, r]) => r[R.ST] === 0 && recAcad(r) === acad).map(([id]) => studentView(G, id));
  if (L.you && L.you[R.ST] === 0 && recAcad(L.you) === acad) out.push(studentView(G, 'you'));
  return out.sort((a, b) => b.classYear - a.classYear || b.gpa - a.gpa);
}
function recordByName(G, name) {
  const L = lifeOf(G);
  if (name && name === G.seed?.you?.name && L.you) return 'you';
  const st = svcStudents(G).find((x) => x.name === name && L.rec[x.id]);
  return st ? st.id : null;
}

// ------------------------------------------------------------------ days
function daily(G, day) {
  const L = lifeOf(G);
  syncRecords(G);
  studyDay(G, day);
  const doy = dayOfYear(G, day);
  if (doy === 1 && day > L.epoch) {
    // the day after Graduation Day: a class whose ceremony was not held is graduated and commissioned by the same rules
    const gd = day - 1, yi = academicYearIndex(G, gd);
    for (const acad of ACADS) if (L.held[acad] !== yi) graduateClass(G, acad, gd, null, true);
    for (const [id, r] of Object.entries(L.rec)) if (r[R.ST] === 0 && (r[R.F] & 1)) graduateRecord(G, id, r, gd, null);
    if (L.you && L.you[R.ST] === 0 && L.you[R.Y] >= 4 && L.held[recAcad(L.you)] === yi) graduateRecord(G, 'you', L.you, gd, null);
    advanceYears(G);
  }
  if (doy === GRAD_DOY) {
    L.notice = day;
  } else if (doy === GRAD_DOY - 3 && L.notice !== day) {
    L.notice = day;
    try { bus.emit('notify', { from: 'The Academy Registrar', text: 'Graduation Day is in three days, ' + dateOf(day + 3).text + '. The First Classes of the Military College and the Naval Academy will be commissioned.' }); } catch (e) { }
  }
  L.lastDay = Math.max(L.lastDay, day);
  applyHomes(G);
}
function catchUp(G) {
  const L = lifeOf(G), day = G.career.s.day || 1;
  syncRecords(G);
  if (day - L.lastDay > 120) L.lastDay = day - 120;
  for (let d = L.lastDay + 1; d <= day; d++) daily(G, d);
}

// graduate the current First Class of an academy (records with class year 4; if none, the senior class)
export function graduatingClass(G, acad) {
  const L = lifeOf(G);
  let ids = Object.entries(L.rec).filter(([, r]) => r[R.ST] === 0 && recAcad(r) === acad && (r[R.F] & 1)).map(([id]) => id);
  if (!ids.length && !Object.values(L.rec).some((r) => r[R.F] & 1)) ids = Object.entries(L.rec).filter(([, r]) => r[R.ST] === 0 && recAcad(r) === acad && r[R.Y] >= 4).map(([id]) => id);
  if (!ids.length && !Object.values(L.rec).some((r) => r[R.F] & 1)) { const top = Math.max(0, ...Object.values(L.rec).filter((r) => r[R.ST] === 0 && recAcad(r) === acad).map((r) => r[R.Y])); ids = Object.entries(L.rec).filter(([, r]) => r[R.ST] === 0 && recAcad(r) === acad && r[R.Y] === top).map(([id]) => id); }
  if (L.you && L.you[R.ST] === 0 && recAcad(L.you) === acad && L.you[R.Y] >= 4) ids.push('you');
  return ids.sort((a, b) => gpaOf(a === 'you' ? L.you : L.rec[a]) - gpaOf(b === 'you' ? L.you : L.rec[b])).reverse();
}
export function graduateClass(G, acad, day = G.career.s.day, picks = null, quiet = false) {
  const L = lifeOf(G), ids = graduatingClass(G, acad), names = [];
  for (const id of ids) {
    const r = id === 'you' ? L.you : L.rec[id];
    if (id === 'you' && !(picks && picks.you)) continue;   // the player chooses; if they did not, they graduate when they choose at the ceremony
    graduateRecord(G, id, r, day, picks ? picks[id] : null);
    names.push(nameOfRec(G, id, r));
  }
  L.held[acad] = academicYearIndex(G, day);
  L.grads.push([acad === 'naval_academy' ? 1 : 0, day, names.length, names.slice(0, 3)]); if (L.grads.length > 24) L.grads.shift();
  applyHomes(G);
  if (!quiet && names.length) G.career.log?.(names.length + ' ' + ACAD[acad].whoPl + ' graduated from ' + ACAD[acad].short + ' and were commissioned.', 'town');
  return names;
}

// ------------------------------------------------------------------ the presiding leader
function leaderOf(G) {
  const ht = G.headTitle || 'First Consul';
  const nm = G.isHead ? G.seed?.you?.name : (G.career?.s?.headName || G.seed?.nation?.head || G.seed?.head?.name);
  return { title: ht, name: nm || 'the ' + ht, player: !!G.isHead };
}

// ------------------------------------------------------------------ cinematic graduation
const CER = { on: false, nodes: [], leader: null, skip: false, overlay: null };
const stageOf = (acad) => {
  if (acad === 'military_college') { const S = COLLEGE.sq, cx = (S.x0 + S.x1) / 2; return { cx, sz: S.z0 + 9, front: 1, y: 0.05 }; }
  const S = NAVAL.sq, cx = (S.x0 + S.x1) / 2; return { cx, sz: S.z0 + 9, front: 1, y: 0.05 };
};
function subtitle(text, who) { try { bus.emit('bark', { name: who || '', text }); } catch (e) { } }
function speak(text) {
  try { if (typeof window !== 'undefined' && window.speechSynthesis && typeof SpeechSynthesisUtterance === 'function') { const u = new SpeechSynthesisUtterance(text.replace(/[\u2014]/g, ',')); u.rate = 0.98; u.pitch = 1.0; window.speechSynthesis.speak(u); } } catch (e) { }
}
// JAP-112: the live graduation layer (drill hold, interaction, first-person POV), loaded with the academy life
let GL = null;
function shot(G, pos, look, fov = 50) { try { if (GL?.playerPov?.()) return; G.camRig._resume = G.camRig._resume || 'third'; G.camRig.setShot({ pos: new THREE.Vector3(pos.x, pos.y, pos.z), look: new THREE.Vector3(look.x, look.y, look.z) , fov }, 1.0); } catch (e) { } }
function unshot(G) { try { if (G.camRig?.mode === 'shot') G.camRig.clearShot(0.8); } catch (e) { } }
const wait = (ms) => new Promise((res) => { const t0 = performance.now(); const f = () => { if (CER.skip || performance.now() - t0 >= ms) res(); else setTimeout(f, 80); }; f(); });

function overlay(text, sub) {
  try {
    if (!CER.overlay) {
      const d = document.createElement('div');
      d.id = 'acadlife-cine';
      d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:60;pointer-events:none;font-family:Georgia,serif;color:#f6ecd2;text-align:center;padding:18px 12px 26px;background:linear-gradient(transparent,rgba(0,0,0,.72));text-shadow:0 2px 6px #000';
      const bars = ['top', 'bottom'].map((p) => { const b = document.createElement('div'); b.style.cssText = 'position:fixed;left:0;right:0;' + p + ':0;height:8vh;background:#000;z-index:59;pointer-events:none'; document.body.append(b); return b; });
      d._bars = bars; document.body.append(d); CER.overlay = d;
    }
    CER.overlay.replaceChildren();
    const a = document.createElement('div'); a.style.cssText = 'font-size:22px;letter-spacing:.04em'; a.textContent = text || '';
    const b = document.createElement('div'); b.style.cssText = 'font-size:14px;opacity:.85;margin-top:4px'; b.textContent = sub || '';
    CER.overlay.append(a, b);
  } catch (e) { }
}
function clearOverlay() { try { if (CER.overlay) { for (const b of CER.overlay._bars || []) b.remove(); CER.overlay.remove(); CER.overlay = null; } } catch (e) { } }

async function dressFor(acad) {
  try { const DO = await import('./dressorder.js'); return (seed, fem, officer) => DO.cadetLook(ACAD[acad].svc, seed, fem, 'dress', { cap: true, officer }); } catch (e) { return () => null; }
}

function walkTo(n, x, z, yaw, key) { try { n.setGoal({ type: 'spot', key, x, y: n.pos.y, z, yaw }); } catch (e) { n.pos.set(x, n.pos.y, z); } }
// JAP-112: stuck guard. If the graduate makes no progress for 2.2 s (or 9 s in all), they are set down at the podium,
// so a graduate can never stall mid-walk.
async function arrive(n, x, z, maxMs) {
  const t0 = performance.now(), st = {};
  while (!CER.skip && performance.now() - t0 < maxMs && Math.hypot(n.pos.x - x, n.pos.z - z) > 0.6) {
    try { GL?.guardWalk?.(n, x, z, st); } catch (e) { /* */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!CER.skip && Math.hypot(n.pos.x - x, n.pos.z - z) > 0.6) { n.pos.x = x; n.pos.z = z; try { n.vel?.set?.(0, 0, 0); } catch (e) { /* */ } }
}
// a beat that ends early when the player performs the matching action (Confer / Receive / Lead Cap Toss)
async function waitAct(ms) { const t0 = performance.now(); while (!CER.skip && performance.now() - t0 < ms) { if (GL?.takeAdvance?.()) return; await new Promise((r) => setTimeout(r, 80)); } }

export async function graduationCeremony(G, acad, opt = {}) {
  if (CER.on) return { ok: false, text: 'A graduation is already under way.' };
  const L = lifeOf(G); syncRecords(G);
  const ids = graduatingClass(G, acad);
  if (!ids.length) return { ok: false, text: 'No class is ready to graduate at ' + ACAD[acad].short + '.' };
  CER.on = true; CER.skip = false; CER.nodes = [];
  // JAP-112: hold the drill squads off the grounds, open the graduation actions, allow first person
  try { GL = GL || await import('./graduation_live.js'); } catch (e) { GL = null; }
  const day = G.career.s.day, st = stageOf(acad), lead = leaderOf(G), A = ACAD[acad];
  const picks = {};
  const back = { x: G.player.body.pos.x, y: G.player.body.pos.y, z: G.player.body.pos.z, yaw: G.player.yaw };
  const skipBtn = (() => { try { const b = document.createElement('button'); b.textContent = 'Skip ceremony'; b.style.cssText = 'position:fixed;right:14px;top:10vh;z-index:61;padding:6px 10px;background:#1b1a17;color:#f1ead8;border:1px solid #c9a24a;border-radius:4px;cursor:pointer'; b.onclick = () => { CER.skip = true; }; document.body.append(b); return b; } catch (e) { return null; } })();
  try {
    try { G.ui?.closeAll?.(); G.phone?.close?.(); } catch (e) { }
    G.teleport(st.cx + 9, st.y + 0.1, st.sz + 22 * st.front, Math.PI);
    try {
      const seat = { x: st.cx + 9, y: st.y + 0.46, foot: st.y, z: st.sz + 22 * st.front, yaw: Math.PI, kind: 'bench', id: 'grad:seat:' + acad };
      GL?.beginGraduation?.(G, acad, { presiding: !!lead.player, lead, seat, dais: { x: st.cx, y: st.y, z: st.sz - 1.2, yaw: 0 } });
    } catch (e) { console.warn('graduation live begin', e); }
    const look = await dressFor(acad);
    // the sound of it (game/ceremonysound.js): the stands murmuring, the band playing the class in, a fanfare to open
    let SND = null;
    try { const m = await import('./ceremonysound.js'); SND = m.ceremonySound(G, { key: 'grad:' + acad + ':' + day, x: st.cx, z: st.sz + 10 * st.front, reach: 170, loud: 1.1 }).start(); CER.snd = SND; (G.tickers ||= []).push(CER.sndTick = () => SND?.tick()); SND.fanfare(); setTimeout(() => SND?.applause(1, 4), 2600); } catch (e) { SND = null; }
    // the presiding leader at the podium
    const lx = st.cx, lz = st.sz;
    if (!lead.player) {
      try { const n = G.cast.spawn({ id: 'acadlife:leader', name: lead.name, title: lead.title + ', presiding', role: 'public', seed: 424242, look: look(77, false, true) || undefined, x: lx, y: st.y, z: lz, tie: 0x1a1a1a }); n.placeAt({ type: 'spot', key: 'acadlife:leader', x: lx, y: st.y, z: lz, yaw: 0 }); CER.leader = n; } catch (e) { }
    } else G.teleport(lx, st.y + 0.1, lz, 0);
    // the graduates, in order of merit, waiting to the side of the stage
    const S = svcStudents(G);
    const grads = ids.slice(0, MAX_CLASS).map((id, i) => {
      const r = id === 'you' ? L.you : L.rec[id], s = S.find((x) => x.id === id);
      const name = nameOfRec(G, id, r);
      let n = null;
      if (id !== 'you') { try { n = G.cast.spawn({ id: 'acadlife:grad:' + id, name, title: A.who + ', First Class, graduating', role: 'public', seed: s?.seed ?? 5000 + i, look: look(s?.seed ?? 5000 + i, !!s?.fem, false) || undefined, x: st.cx - 14, y: st.y, z: lz + 3 + i * 1.2, tie: 0x1a1a1a }); n.placeAt({ type: 'spot', key: 'acadlife:w' + i, x: st.cx - 14, y: st.y, z: lz + 3 + i * 1.2, yaw: Math.PI / 2 }); CER.nodes.push(n); } catch (e) { } }
      return { id, r, name, n };
    });
    try { GL?.noteGraduates?.(grads, CER.leader); } catch (e) { /* */ }
    // shot 1: the stage, wide
    shot(G, { x: st.cx, y: 7.5, z: lz + 26 }, { x: st.cx, y: 1.2, z: lz }, 58);
    overlay('Graduation Day \u00b7 ' + A.name, dateOf(day).text + ' \u00b7 presiding: ' + lead.title + ' ' + (lead.player ? G.seed?.you?.name || '' : lead.name));
    subtitle('The First Class of ' + A.short + ' is called forward.', 'The Adjutant');
    await wait(4200);
    for (let i = 0; i < grads.length && !CER.skip; i++) {
      const g = grads[i];
      // shot 2: the walk-up
      shot(G, { x: st.cx + 5.5, y: 2.2, z: lz + 6.5 }, { x: st.cx - 1, y: 1.3, z: lz + 1 }, 46);
      try { GL?.setPhase?.('walk', { grad: g }); } catch (e) { /* */ }
      try { SND?.bandOn(false); SND?.hush(); SND?.drumroll(2.6); } catch (e) { /* */ }
      if (g.n) { GL?.markWalk?.(g.n, true); walkTo(g.n, lx + 1.1, lz + 0.9, Math.PI, 'acadlife:pod' + i); await arrive(g.n, lx + 1.1, lz + 0.9, 7000); GL?.markWalk?.(g.n, false); }
      else if (g.id === 'you') G.teleport(lx + 1.1, st.y + 0.1, lz + 0.9, Math.PI);
      overlay(A.who + ' ' + g.name, 'receives the diploma and the commission papers');
      try { bus.emit('sfx', 'stamp'); } catch (e) { }
      try { GL?.setPhase?.('podium', { grad: g }); } catch (e) { /* */ }
      await waitAct(g.id === 'you' ? 1600 : 4200);   // JAP-112: Confer / Receive Diploma & Commission moves it on
      // the player's own choice of branch and specialty, at the podium
      if (g.id === 'you') {
        const pick = await playerPickPosting(G, acad);
        if (pick) picks.you = pick;
      }
      if (g.r[R.ST] === 0) graduateRecord(G, g.id, g.r, day, g.id === 'you' ? picks.you || null : null);
      // shot 3: the handshake
      shot(G, { x: st.cx - 3.2, y: 1.9, z: lz + 3.2 }, { x: st.cx + 0.4, y: 1.4, z: lz + 0.3 }, 40);
      try { CER.leader?.speak?.(2); g.n?.speak?.(2); } catch (e) { }
      overlay(A.who + ' ' + g.name, 'shakes the hand of ' + lead.title + ' ' + (lead.player ? G.seed?.you?.name || '' : lead.name));
      await wait(1500);
      // the announcement, out loud
      const line = announceText(G, g.id, g.r, g.name);
      subtitle(line, 'The Adjutant'); speak(line);
      try { bus.emit('sfx', 'cheer'); SND?.murmur(0.7); SND?.cheer(0.8 + 0.4 * (i === 0) + 0.5 * (g.id === 'you')); SND?.applause(1.1, 4); } catch (e) { }
      overlay('\u201c' + line + '\u201d', postingOf(g.r) ? 'Commissioned ' + postingOf(g.r).rank + ' (O-1) \u00b7 ' + postingOf(g.r).group : '');
      await wait(3400);
      if (g.n) walkTo(g.n, st.cx + 14, lz + 4 + i * 1.1, -Math.PI / 2, 'acadlife:off' + i);
      try { SND?.bandOn(true); SND?.murmur(0.5); } catch (e) { /* */ }
    }
    // any graduate beyond those staged is commissioned by the same rules
    if (ids.includes('you') && L.you[R.ST] === 0 && !picks.you) { CER.skip = false; picks.you = (await playerPickPosting(G, acad)) || undefined; }
    for (const id of ids) { const r = id === 'you' ? L.you : L.rec[id]; if (r[R.ST] === 0) graduateRecord(G, id, r, day, id === 'you' ? picks.you || null : null); }
    // shot 4: applause and the hats
    shot(G, { x: st.cx, y: 9, z: lz + 30 }, { x: st.cx, y: 1.5, z: lz }, 62);
    try { bus.emit('sfx', 'cheer'); } catch (e) { }
    try { SND?.bandOn(true); SND?.cheer(1.6); SND?.applause(1.4, 8); SND?.salute(21); setTimeout(() => SND?.bells(4), 9000); } catch (e) { /* */ }
    overlay('Hats in the air!', 'The class of ' + A.name + ' is commissioned');
    try { GL?.setPhase?.('toss'); } catch (e) { /* */ }
    await waitAct(6000);   // JAP-112: Lead Cap Toss
    L.held[acad] = academicYearIndex(G, day);
    const done = ids.filter((id) => (id === 'you' ? L.you : L.rec[id])[R.ST] === 1).map((id) => nameOfRec(G, id, id === 'you' ? L.you : L.rec[id]));
    L.grads.push([acad === 'naval_academy' ? 1 : 0, day, done.length, done.slice(0, 3)]); if (L.grads.length > 24) L.grads.shift();
    G.career.log?.('Graduation Day at ' + A.short + ': ' + done.length + ' commissioned as officers (O-1), each announcing their posting.', 'town');
    G.career.wire?.('Graduation Day at ' + A.short + ': ' + done.length + ' new officers commissioned.', A.svc === 'naval' ? 'The Naval Academy Gazette' : 'The College Gazette');
  } catch (e) { console.warn('graduation ceremony', e); }
  finally {
    for (const n of CER.nodes) { try { G.cast.remove(n); } catch (e) { } }
    if (CER.leader) { try { G.cast.remove(CER.leader); } catch (e) { } }
    CER.nodes = []; CER.leader = null; CER.on = false;
    try { const h = CER.snd, tk = CER.sndTick; CER.snd = null; if (h) { h.murmur(0.4); setTimeout(() => { h.stop(); const i = (G.tickers || []).indexOf(tk); if (i >= 0) G.tickers.splice(i, 1); }, 40000); } } catch (e) { /* */ }
    try { skipBtn?.remove(); } catch (e) { }
    clearOverlay(); unshot(G);
    try { GL?.endGraduation?.(G); } catch (e) { /* */ }   // JAP-112: release the drill squads, offer congratulations
    try { window.speechSynthesis?.cancel(); } catch (e) { }
    applyHomes(G);
    if (!lead.player) { try { G.teleport(back.x, back.y, back.z, back.yaw); } catch (e) { } }
  }
  return { ok: true };
}

async function playerPickPosting(G, acad) {
  const ch = playerChoices(G).filter((c) => !c.locked);
  try {
    const i = await G.ui.say({ name: 'The Adjutant', role: 'Your commission', line: 'Where are you going? Name your branch and specialty, and it will be announced.', choices: ch.map((c) => ({ t: BRANCHES[c.branch].name + ' \u00b7 ' + c.name, d: c.group })) });
    G.ui.endTalk();
    return ch[i] ? { branch: ch[i].branch, code: ch[i].code } : null;
  } catch (e) { return null; }
}

// ------------------------------------------------------------------ registrar / curriculum UI
const fmtH = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const btn = (t, f) => el('button', { class: 'btn small', onclick: f }, t);
export function registrarSheet(G, acad = 'military_college', tab = 'roster') {
  const L = lifeOf(G); syncRecords(G);
  return G.ui.sheet((doc, done) => {
    const A = ACAD[acad], day = G.career.s.day;
    doc.append(el('div', { class: 'kick' }, 'Academy Registrar'), el('h2', null, A.name));
    const nav = el('div', { class: 'acts' });
    for (const a of ACADS) nav.append(btn(ACAD[a].name, () => { done(null); registrarSheet(G, a, tab); }));
    for (const [k, t] of [['roster', 'Roster & grades'], ['calendar', 'Curriculum calendar'], ['today', 'Today\u2019s periods'], ['branches', 'Branches & MOS'], ['you', 'Your registration'], ['grads', 'Graduates']]) nav.append(btn(t, () => { done(null); registrarSheet(G, acad, k); }));
    doc.append(nav);
    // JAP-112: Full-Schedule Stay Mode from the registrar sheet, for whichever academy tab is open
    { const stayA = acad === 'naval_academy' ? 'naval' : 'military', sv = G.career.s.academyStayMode, onHere = stayA === 'naval' ? sv === 'naval' : (sv === 1 || sv === true || sv === 'military');
      const sb = btn((onHere ? '\u2611 ' : '\u2610 ') + (stayA === 'naval' ? 'Follow Naval Academy Schedule' : 'Follow Academy Schedule') + ' \u00b7 Academy Residence Mode', () => { done(null); import('./academy_stay.js').then((m) => m.openStaySheet(G, stayA)).catch((e) => console.warn('academy stay', e)); });
      doc.append(sb); }
    const gd = nextGraduationDay(G);
    doc.append(el('p', { class: 'note' }, 'Academic year ' + (academicYearIndex(G) + 1) + ', day ' + dayOfYear(G) + ' of ' + YEAR_LEN + ' \u00b7 Term ' + termOf(dayOfYear(G)) + ', week ' + weekOf(dayOfYear(G)) + ' \u00b7 Graduation Day: ' + dateOf(gd).text + (gd === day ? ' (today)' : '')));
    if (tab === 'roster') {
      const rows = roster(G, acad);
      doc.append(el('p', null, rows.length + ' ' + A.whoPl + ' enrolled. Each is a named citizen of the Republic, living on campus until graduation.'));
      for (const v of rows) {
        const box = el('details', { class: 'item', style: { padding: '6px 0' } });
        box.append(el('summary', { style: { cursor: 'pointer' } }, A.who + ' ' + v.name + ' \u00b7 ' + v.className + ' \u00b7 GPA ' + v.gpa.toFixed(2) + ' \u00b7 ' + v.standing));
        box.append(el('div', { class: 'm' }, 'Major: ' + v.major + ' \u00b7 Enrolled day ' + v.enrolledDay + ' \u00b7 Home: ' + v.home));
        box.append(el('div', null, 'Why they are here: ' + v.calling + '.'));
        for (const c of v.courses) box.append(el('div', { style: { fontSize: '12.5px' } }, c.course + ': ' + c.letter + ' (' + c.grade.toFixed(2) + ')'));
        box.append(el('div', { class: 'm' }, v.specOpsEligible ? 'Qualified to volunteer for special operations.' : 'Special operations needs GPA ' + SPEC_GPA + ', Physical Readiness ' + SPEC_PT + ' and Leadership ' + SPEC_LEAD + '.'));
        doc.append(box);
      }
    } else if (tab === 'calendar') {
      const Y = yearCalendar(G, acad);
      doc.append(el('p', null, 'The set curriculum: three terms of twenty days. Class periods by subject, laboratories, drill and physical training; midterms mid-term, finals at the end of each term; field exercises; Graduation Day on the last day.'));
      for (const t of Y.terms) {
        doc.append(el('h3', null, t.name + ' \u00b7 ' + dateOf(t.from).short + ' \u2013 ' + dateOf(t.to).short));
        for (const e of t.events) doc.append(el('div', { style: { fontSize: '12.5px', color: e.event === 'graduation' ? '#b8860b' : 'inherit' } }, EVENT_NAME[e.event] + ': ' + e.date));
        for (const w of t.weeks) doc.append(el('div', { class: 'm', style: { fontSize: '12px' } }, 'Week ' + w.week + ': ' + w.days.map((d) => d.date + (d.event ? ' [' + EVENT_NAME[d.event] + ']' : '') + (d.day === day ? ' (today)' : '')).join(' \u00b7 ')));
      }
      doc.append(el('h3', null, 'Courses of instruction'));
      for (const c of COURSES[acad]) doc.append(el('div', { style: { fontSize: '12.5px' } }, c.t + (c.kind === 'lab' ? ' \u2014 laboratory' : c.kind === 'pt' ? ' \u2014 physical training' : ' \u2014 lecture')));
    } else if (tab === 'today') {
      const yr = L.you && L.you[R.ST] === 0 && recAcad(L.you) === acad ? L.you[R.Y] : 1;
      const S = daySchedule(G, acad, yr, day);
      doc.append(el('p', null, S.date + ' \u00b7 Term ' + S.term + ', week ' + S.week + (S.event ? ' \u00b7 ' + EVENT_NAME[S.event] : '')));
      for (const p of S.periods) doc.append(el('div', { style: { fontSize: '12.5px', padding: '2px 0', borderBottom: '1px solid rgba(0,0,0,.06)' } }, fmtH(p.from) + '\u2013' + fmtH(p.to) + '  ' + p.t));
    } else if (tab === 'branches') {
      for (const b of branchesFor(acad)) {
        doc.append(el('h3', null, BRANCHES[b].name));
        for (const g of Object.keys(BRANCHES[b].groups)) doc.append(el('div', { style: { fontSize: '12.5px' } }, el('b', null, BRANCHES[b].groups[g].name + ': '), BRANCHES[b].groups[g].items.map((x) => x[1]).join(', ')));
      }
      doc.append(el('p', { class: 'note' }, acad === 'naval_academy' ? 'Naval Academy graduates choose the Navy or the Marines; both offer special operations.' : 'Military College graduates are commissioned in the Army, by special operations or by MOS.'));
    } else if (tab === 'you') {
      if (!L.you || L.you[R.ST] !== 0) {
        if (L.you && L.you[R.ST] === 1) { const v = studentView(G, 'you'); doc.append(el('p', null, 'You graduated on day ' + v.gradDay + (v.posting ? ': ' + v.posting.rank + ' (O-1), ' + v.posting.branchName + ', ' + v.posting.item.name : '') + '.')); }
        doc.append(el('p', null, 'Register at either academy. You attend classes, earn grades and a GPA, live on campus, and graduate on the same rules as every cadet and midshipman.'));
        for (const a of ACADS) doc.append(btn('Register at ' + ACAD[a].name, () => { const r = playerEnroll(G, a); G.ui.toast(r.text); done(null); registrarSheet(G, a, 'you'); }));
      } else {
        const v = studentView(G, 'you');
        doc.append(el('p', null, v.title + ' ' + v.name + ' \u00b7 ' + v.academyName + ' \u00b7 ' + v.className + ' \u00b7 GPA ' + v.gpa.toFixed(2) + ' \u00b7 ' + v.standing + ' \u00b7 residence: ' + v.home));
        for (const c of v.courses) doc.append(el('div', { style: { fontSize: '12.5px' } }, c.course + ': ' + c.letter + ' (' + c.grade.toFixed(2) + ')'));
        doc.append(el('div', { class: 'm' }, 'Major: ' + v.major + ' \u00b7 Your calling: ' + v.calling));
        const acts = el('div', { class: 'acts' });
        acts.append(btn('Attend this period', () => { const r = playerAttend(G); G.ui.toast(r.text); done(null); registrarSheet(G, acad, 'you'); }));
        acts.append(btn('Change major', () => { playerSetMajor(G, (L.you[R.M] + 1) % MAJORS[recAcad(L.you)].length); done(null); registrarSheet(G, acad, 'you'); }));
        acts.append(btn('Change calling', () => { playerSetCalling(G, (L.you[R.C] + 1) % CALLINGS.length); done(null); registrarSheet(G, acad, 'you'); }));
        doc.append(acts);
        if (L.you[R.Y] >= 4) doc.append(el('p', { class: 'note' }, 'You are First Class. On Graduation Day you walk the stage and choose your branch and specialty.'));
      }
    } else if (tab === 'grads') {
      const rows = Object.entries(L.rec).filter(([, r]) => r[R.ST] === 1 && recAcad(r) === acad).map(([id]) => studentView(G, id)).sort((a, b) => (b.gradDay || 0) - (a.gradDay || 0)).slice(0, 40);
      if (L.you && L.you[R.ST] === 1 && recAcad(L.you) === acad) rows.unshift(studentView(G, 'you'));
      if (!rows.length) doc.append(el('p', null, 'No graduates recorded yet.'));
      for (const v of rows) doc.append(el('div', { class: 'item', style: { fontSize: '12.5px' } }, v.name + ' \u00b7 day ' + v.gradDay + ' \u00b7 ' + (v.posting ? v.posting.rank + ' (O-1), ' + v.posting.branchName + ', ' + v.posting.item.name + ' \u00b7 ' + v.posting.group : '') + ' \u00b7 GPA ' + v.gpa.toFixed(2)));
    }
    const foot = el('div', { class: 'acts' });
    const canHold = gd === day || graduatingClass(G, acad).length > 0;
    if (canHold) foot.append(btn((G.isHead ? 'Preside over' : 'Attend') + ' Graduation Day at ' + A.name, () => { done(null); graduationCeremony(G, acad); }));
    foot.append(el('button', { class: 'btn', onclick: () => done(null) }, 'Close'));
    doc.append(foot);
  });
}

// ------------------------------------------------------------------ talking to a cadet or midshipman
export async function studentScene(G, n, id) {
  syncRecords(G);
  const v = studentView(G, id); if (!v) return false;
  const ui = G.ui;
  let line = v.status === 'enrolled'
    ? '\u201c' + v.title + ' ' + v.name + ', ' + v.className + ' at ' + v.academyName + '. I came ' + v.calling + '.\u201d'
    : '\u201cI graduated from ' + v.academyName + (v.posting ? ' and was commissioned ' + v.posting.rank + ' in the ' + v.posting.branchName + ', ' + v.posting.item.name : '') + '.\u201d';
  try {
    for (let k = 0; k < 5; k++) {
      const ch = [{ t: 'How are your studies?', k: 'g' }, { t: 'Why did you come here?', k: 'w' }, { t: 'Where do you live?', k: 'h' }, { t: 'Where will you go after graduation?', k: 'a' }, { t: 'The Academy Registrar', k: 'r' }, { t: 'Carry on', k: 'b' }];
      const i = await ui.say({ name: n.name, role: v.title + ', ' + v.academyName + ' \u00b7 ' + v.className, line, choices: ch });
      const key = ch[i]?.k;
      if (!key || key === 'b') break;
      if (key === 'g') line = '\u201cGPA ' + v.gpa.toFixed(2) + ', ' + v.standing + '. ' + v.courses.map((c) => c.course + ' ' + c.letter).join(', ') + '. My major is ' + v.major + '.\u201d';
      if (key === 'w') line = '\u201cI came ' + v.calling + '. That is what keeps me at the books after lights out.\u201d';
      if (key === 'h') line = v.status === 'enrolled' ? '\u201cHere, in ' + v.home + '. The campus is home until I graduate.\u201d' : '\u201cNow at ' + v.home + '.\u201d';
      if (key === 'a') { const L = lifeOf(G), r = L.rec[id]; const ch2 = r && r[R.ST] === 0 ? choosePosting(G, id, r) : null; const it = ch2 ? itemOf(ch2.branch, ch2.code) : null; line = it ? '\u201cIf my marks hold, I hope for the ' + BRANCHES[ch2.branch].name + ': ' + it.name + '.\u201d' : '\u201cWherever the Republic needs me.\u201d'; }
      if (key === 'r') { ui.endTalk(); await registrarSheet(G, v.academy, 'roster'); return true; }
    }
  } finally { ui.endTalk(); }
  return true;
}


// phone app: the Academy Registrar, curriculum calendar and Graduation Day, inside the phone body
export function registrarView(G, b, rerender, view = null) {
  const L = lifeOf(G); syncRecords(G);
  view ||= G._alView || { acad: 'military_college', tab: 'roster' }; G._alView = view;
  const go = (v) => { G._alView = { ...view, ...v }; rerender?.(); };
  const acad = view.acad, A = ACAD[acad], day = G.career.s.day;
  const row = (txt, style = '') => b.append(el('div', { style: 'font-size:12.5px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.06);' + style }, txt));
  const bar = (items) => { const d = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', margin: '6px 0' } }); for (const [t, f, on] of items) d.append(el('button', { class: 'btn small', style: on ? { outline: '1px solid var(--gold)' } : {}, onclick: f }, t)); b.append(d); };
  b.append(el('h3', null, 'Academy Registrar \u00b7 ' + A.name));
  // JAP-111: Military Academy Full-Schedule Stay Mode, open to cadets, those intending to enrol, officers and the head of state
  // JAP-112: Full-Schedule Stay Mode on both tabs (Military College and Naval Academy)
  { const stayA = acad === 'naval_academy' ? 'naval' : 'military', sv = G.career.s.academyStayMode, onHere = stayA === 'naval' ? sv === 'naval' : (sv === 1 || sv === true || sv === 'military');
    b.append(el('button', { class: 'btn small', style: { margin: '4px 0' }, onclick: () => import('./academy_stay.js').then((m) => m.openStaySheet(G, stayA)).catch((e) => console.warn('academy stay', e)) }, (onHere ? '\u2611 ' : '\u2610 ') + (stayA === 'naval' ? 'Follow Naval Academy Schedule' : 'Follow Academy Schedule') + ' \u00b7 Academy Residence Mode')); }
  bar(ACADS.map((a) => [ACAD[a].name, () => go({ acad: a }), a === acad]));
  bar([['Roster & grades', 'roster'], ['Curriculum', 'calendar'], ['Today', 'today'], ['Branches & MOS', 'branches'], ['You', 'you'], ['Graduates', 'grads']].map(([t, k]) => [t, () => go({ tab: k }), view.tab === k]));
  const doy = dayOfYear(G), gd = nextGraduationDay(G);
  row('Academic year ' + (academicYearIndex(G) + 1) + ' \u00b7 day ' + doy + ' of ' + YEAR_LEN + ' \u00b7 Term ' + termOf(doy) + ', week ' + weekOf(doy) + ' \u00b7 Graduation Day ' + dateOf(gd).text + (gd === day ? ' (today)' : ''), 'color:var(--gold)');
  if (view.tab === 'roster') {
    const rows = roster(G, acad);
    row(rows.length + ' ' + A.whoPl + ' enrolled \u2014 each a named citizen, living on campus until graduation.');
    for (const v of rows) {
      const d = el('details', { style: { padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } });
      d.append(el('summary', { style: { cursor: 'pointer', fontSize: '12.5px' } }, v.title + ' ' + v.name + ' \u00b7 ' + v.className + ' \u00b7 GPA ' + v.gpa.toFixed(2) + ' \u00b7 ' + v.standing));
      d.append(el('div', { style: { fontSize: '12px', opacity: .85 } }, 'Major: ' + v.major + ' \u00b7 Home: ' + v.home + ' \u00b7 Enrolled day ' + v.enrolledDay));
      d.append(el('div', { style: { fontSize: '12px', fontStyle: 'italic' } }, 'Why they are here: ' + v.calling + '.'));
      for (const c of v.courses) d.append(el('div', { style: { fontSize: '12px' } }, c.course + ': ' + c.letter + ' (' + c.grade.toFixed(2) + ')'));
      d.append(el('div', { style: { fontSize: '11.5px', opacity: .75 } }, v.specOpsEligible ? 'Qualified to volunteer for special operations.' : 'Special operations needs GPA ' + SPEC_GPA + '+, Physical Readiness ' + SPEC_PT + '+, Leadership ' + SPEC_LEAD + '+.'));
      b.append(d);
    }
  } else if (view.tab === 'calendar') {
    const Y = yearCalendar(G, acad);
    row('Set curriculum: three terms of twenty days; class periods by subject, laboratories, drill and PT; midterms mid-term, finals at each term\u2019s end; field exercises; Graduation Day.');
    for (const t of Y.terms) {
      b.append(el('div', { style: { fontWeight: 600, marginTop: '8px', fontSize: '13px' } }, t.name + ' \u00b7 ' + dateOf(t.from).short + ' \u2013 ' + dateOf(t.to).short));
      for (const e of t.events) row((e.event === 'graduation' ? '\u2605 ' : '\u25aa ') + EVENT_NAME[e.event] + ': ' + e.date, e.event === 'graduation' ? 'color:var(--gold)' : '');
      for (const w of t.weeks) row('Week ' + w.week + ': ' + w.days.map((d) => d.date + (d.event ? ' [' + EVENT_NAME[d.event] + ']' : '') + (d.day === day ? ' (today)' : '')).join(' \u00b7 '), 'opacity:.85');
    }
    b.append(el('div', { style: { fontWeight: 600, marginTop: '8px', fontSize: '13px' } }, 'Courses of instruction'));
    for (const c of COURSES[acad]) row(c.t + (c.kind === 'lab' ? ' \u2014 laboratory' : c.kind === 'pt' ? ' \u2014 physical training' : ' \u2014 lecture'));
  } else if (view.tab === 'today') {
    const yr = L.you && L.you[R.ST] === 0 && recAcad(L.you) === acad ? L.you[R.Y] : (view.year || 1);
    bar([1, 2, 3, 4].map((y) => [A.years[y - 1], () => go({ year: y }), y === yr]));
    const S = daySchedule(G, acad, yr, view.day || day);
    row(S.date + ' \u00b7 Term ' + S.term + ', week ' + S.week + (S.event ? ' \u00b7 ' + EVENT_NAME[S.event] : ''), 'color:var(--gold)');
    for (const p of S.periods) row(fmtH(p.from) + '\u2013' + fmtH(p.to) + '  ' + p.t);
  } else if (view.tab === 'branches') {
    for (const br of branchesFor(acad)) {
      b.append(el('div', { style: { fontWeight: 600, marginTop: '8px', fontSize: '13px' } }, BRANCHES[br].name));
      for (const g of Object.keys(BRANCHES[br].groups)) row(BRANCHES[br].groups[g].name + ': ' + BRANCHES[br].groups[g].items.map((x) => x[1]).join(', '));
    }
    row(acad === 'naval_academy' ? 'Naval Academy graduates choose the Navy or the Marines; both offer special operations.' : 'Military College graduates are commissioned in the Army, by special operations or by MOS.', 'opacity:.8');
  } else if (view.tab === 'you') {
    if (!L.you || L.you[R.ST] !== 0) {
      if (L.you && L.you[R.ST] === 1) { const v = studentView(G, 'you'); row('You graduated on day ' + v.gradDay + (v.posting ? ': ' + v.posting.rank + ' (O-1), ' + v.posting.branchName + ', ' + v.posting.item.name : '') + '.'); }
      row('Register at either academy: attend classes, earn grades and a GPA, live on campus and graduate on the same rules as every cadet and midshipman.');
      bar(ACADS.map((a) => ['Register at ' + ACAD[a].name, () => { const r = playerEnroll(G, a); G.ui?.toast?.(r.text); go({ acad: a }); }, false]));
    } else {
      const v = studentView(G, 'you');
      row(v.title + ' ' + v.name + ' \u00b7 ' + v.academyName + ' \u00b7 ' + v.className + ' \u00b7 GPA ' + v.gpa.toFixed(2) + ' \u00b7 ' + v.standing);
      row('Residence: ' + v.home + ' \u00b7 Major: ' + v.major + ' \u00b7 Your calling: ' + v.calling);
      for (const c of v.courses) row(c.course + ': ' + c.letter + ' (' + c.grade.toFixed(2) + ')');
      bar([['Attend this period', () => { const r = playerAttend(G); G.ui?.toast?.(r.text); go({}); }, false], ['Change major', () => { playerSetMajor(G, (L.you[R.M] + 1) % MAJORS[recAcad(L.you)].length); go({}); }, false], ['Change calling', () => { playerSetCalling(G, (L.you[R.C] + 1) % CALLINGS.length); go({}); }, false]]);
      if (L.you[R.Y] >= 4) row('You are First Class. On Graduation Day you walk the stage and choose your branch and specialty.', 'color:var(--gold)');
    }
  } else if (view.tab === 'grads') {
    const rows = Object.entries(L.rec).filter(([, r]) => r[R.ST] === 1 && recAcad(r) === acad).map(([id]) => studentView(G, id)).sort((a, c) => (c.gradDay || 0) - (a.gradDay || 0)).slice(0, 40);
    if (L.you && L.you[R.ST] === 1 && recAcad(L.you) === acad) rows.unshift(studentView(G, 'you'));
    if (!rows.length) row('No graduates recorded yet.');
    for (const v of rows) row(v.name + ' \u00b7 day ' + v.gradDay + (v.posting ? ' \u00b7 ' + v.posting.rank + ' (O-1), ' + v.posting.branchName + ', ' + v.posting.item.name + ' \u00b7 ' + v.posting.group : '') + ' \u00b7 GPA ' + v.gpa.toFixed(2));
  }
  if (graduatingClass(G, acad).length) bar([[(G.isHead ? 'Preside over' : 'Attend / watch') + ' Graduation Day at ' + A.name, () => { try { G.phone?.close?.(); } catch (e) { } graduationCeremony(G, acad); }, false]]);
}

// ------------------------------------------------------------------ wiring
let started = false;
export function initAcademyLife(G) {
  if (started) return; started = true;
  try { lifeOf(G); catchUp(G); } catch (e) { console.warn('academylife', e); }
  let last = 0, seenDay = G.career?.s?.day;
  (G.tickers ||= []).push(() => {
    const now = performance.now(); if (now - last < 2000) return; last = now;
    try {
      if (!G.career?.s) return;
      if (G.career.s.day !== seenDay) { seenDay = G.career.s.day; catchUp(G); }
      else if (G.career.s.acadService?.students?.length && !Object.keys(lifeOf(G).rec).length) syncRecords(G);
      hookTalk(G);
    } catch (e) { console.warn('academylife tick', e); }
  });
  bus.on('newday', () => { try { catchUp(G); inviteGraduation(G); } catch (e) { console.warn('academylife day', e); } });
  G.academyLife = {
    lifeOf: () => lifeOf(G), roster: (a) => roster(G, a), student: (id) => studentView(G, id), registrar: (a, t) => registrarSheet(G, a, t),
    calendar: (a) => yearCalendar(G, a), today: (a, y) => daySchedule(G, a, y), graduation: (a) => graduationCeremony(G, a),
    enroll: (a) => playerEnroll(G, a), attend: () => playerAttend(G), nextGraduationDay: () => nextGraduationDay(G), branches: BRANCHES,
  };
  hookDirector(G);
}
function inviteGraduation(G) {
  const day = G.career.s.day; if (dayOfYear(G, day) !== GRAD_DOY) return;
  bus.emit('notify', { from: 'The Academy Registrar', text: 'Graduation Day today at the Military College and the Naval Academy. Open the Academy Registrar on your phone to ' + (G.isHead ? 'preside over' : 'attend') + ' the ceremony.' });
}
// the service roll boards (acadroll / navalboard) also open the registrar: wrap director.use without changing director.js
function hookDirector(G) {
  const D = G.director; if (!D || D._alHook) return; D._alHook = 1;
  const prev = D.use.bind(D);
  D.use = async (sp) => {
    if (sp && (sp.kind === 'acadroll' || sp.kind === 'navalboard') && sp.registrar) return registrarSheet(G, sp.kind === 'navalboard' ? 'naval_academy' : 'military_college');
    return prev(sp);
  };
}
// talking to a live cadet or midshipman shows their record: wrap the college talk once it is loaded
function hookTalk(G) {
  for (const n of G.cast?.list || []) {
    if (n.acadService && !n._alTalk) {
      n._alTalk = 1;
      const id = n.acadService;
      n.academyLifeId = id;
    }
  }
}
export function talkTargetId(G, n) {
  if (!n) return null;
  if (n.acadService) { syncRecords(G); return lifeOf(G).rec[n.acadService] ? n.acadService : null; }
  return recordByName(G, n.name);
}
export const _cer = CER;
