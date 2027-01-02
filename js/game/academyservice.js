// Real service at the two academies: the Military College and the rival Naval Academy down the River Road.
// - Live rosters of real named students (cadets, midshipmen), each with class year, branch, family lineage and the
//   ribbons they have earned. Nothing on a uniform is decorative: every ribbon comes from a tracked competition
//   (marksmanship, assault course, tactics, seamanship, drill and endurance) or a real deployment.
// - A real daily schedule: morning colours and the evening ceremonial parade (cutlasses drawn, ribbon dress), lectures,
//   drills on the ranges and courses, mess, and off-duty liberty when students walk out into Esopus like everyone else.
//   The old perpetual drill loop on the College square is held to the ceremonial hours (see game/college.js).
// - Competitions are scored weekly from each student's aptitude, lineage and form; ribbons go to the best.
// - Graduates commission, deploy on the Republic's missions (tied to the wars and tensions in geopolitics.js) and come
//   home decorated veterans, who may later stand for office, sit in Congress or join the benefactors' roll.
// - Generational legacy: the child of a decorated combat veteran, a former Commodore or Commandant carries weight in
//   the ranks. The same rules apply to every student, and to the player if the player has served.
// - Boot Camp graduations and medal and ribbon pinning ceremonies, attendable at both campuses; whoever holds the
//   Sovereign's or a command authority may pin the ribbons personally.
import * as THREE from 'three';
import { rng, hashStr, dateOf, el, bus } from '../util.js';
import { uniformLook, navalOf, UNIFORMS } from './academies.js';
import * as DO from './dressorder.js';
import { COLLEGE } from '../world/college.js';
import { NAVAL } from '../world/navalcampus.js';
import { pickCitizens, cadetFields } from './paradeplan.js';
import { ensureWorldCitizens } from './stadiumlife.js';
import { HOUSES } from '../world/collegehalls.js';
import { CMD_HALLS } from '../world/collegeoffice.js';
import { randomLook } from '../actors/rig.js';
import { packedService, serviceLook, clearForeignService } from '../actors/uniform_service.js';
import { INST_DEF } from './institutions.js';
import { assignUnit, ensurePostings, UNITS, BASE_NAME, NAVY_YARD_NAME, AIR_BASE_NAME } from './commands.js';

const FIRST_M = ['Anneke', 'Caleb', 'Dirk', 'Evert', 'Floris', 'Gerrit', 'Hendrik', 'Jacob', 'Karel', 'Lucas', 'Maarten', 'Niels', 'Owen', 'Pieter', 'Rutger', 'Sander', 'Teunis', 'Willem', 'Jonas', 'Bram'];
const FIRST_F = ['Adriaantje', 'Brecht', 'Catrijn', 'Delia', 'Elsje', 'Femke', 'Geertje', 'Hester', 'Ilse', 'Jannetje', 'Katrijn', 'Lijsbet', 'Marit', 'Neeltje', 'Ruth', 'Sanne', 'Tamsin', 'Willemijn'];
const LAST = ['Van Alst', 'Brouwer', 'Coffin', 'Delaney', 'Hasbrouck', 'Kuiper', 'Lowell', 'Merritt', 'Ostrander', 'Roosa', 'Schoonmaker', 'Ten Broeck', 'Thayer', 'Winslow', 'Bogardus', 'De Witt', 'Elmendorf', 'Kip', 'Persen', 'Van Gaasbeek', 'Du Bois', 'Krom', 'Slegt', 'Wynkoop'];

export const COMPETITIONS = {
  marks: { name: 'Marksmanship', ribbon: 'Marksman\u2019s Ribbon', col: 0x2e6b3a },
  assault: { name: 'Assault Course', ribbon: 'Assault Course Ribbon', col: 0x7a1f2b },
  tactics: { name: 'Tactics', ribbon: 'Tactics Ribbon', col: 0x3b3f8f },
  seamanship: { name: 'Seamanship', ribbon: 'Seamanship Ribbon', col: 0x1f4a8a },
  drill: { name: 'Drill and Endurance', ribbon: 'Drill and Endurance Ribbon', col: 0xb08a3a },
};
export const SERVICE_RIBBONS = {
  deploy: { name: 'Deployment Ribbon', col: 0x5a4a2a },
  campaign: { name: 'Campaign Ribbon', col: 0x8a2a2a },
  combat: { name: 'Combat Action Ribbon', col: 0xc9a14a },
  valor: { name: 'Ribbon for Gallantry', col: 0xd8d8e8 },
};
const LEGACY = {
  veteran: { label: 'child of a decorated combat veteran', w: 0.8 },
  commodore: { label: 'child of a former Commodore', w: 1.0 },
  commandant: { label: 'child of a former Commandant', w: 1.0 },
  officer: { label: 'child of a serving officer', w: 0.45 },
};

const seedNo = (G) => G.seed?.from?.seedNo ?? 0;
const pick = (arr, h) => arr[h % arr.length];

// ------------------------------------------------------------------ state and rosters
export function serviceOf(G) {
  const s = G.career.s;
  const A = (s.acadService ||= { v: 1, students: [], veterans: [], comps: [], ceremonies: [], deployments: [], lastWeek: null, lastDay: null, pinned: [], bootClass: 0 });
  if (!A.students.length) seedRosters(G, A);
  ensureGarrisonSeeded(G, A);
  namesakes(G, A);
  lineageSurnames(G, A);
  return A;
}
// 20261231a: read parents from G.genealogy.familyOf(G, id) first, with MARS's student-surname fallback.
// A "child of" entry names the student's own parent, so the parent carries the family surname from genealogy or the roll.
function surnameFromName(name) {
  return String(name || '').trim().split(/\s+/).slice(1).filter((w) => !/^[A-Z]\.$/.test(w)).join(' ');
}
function lineageSurnames(G, A) {
  const RANKS = /^child of (Colour Sergeant|Sergeant|Lieutenant|Captain|Major|Commodore|Commandant) (.+?)(, decorated for gallantry|, retired)?$/;
  const famOf = G?.genealogy?.familyOf;
  for (const st of A.students) {
    if (!st.lineage || !st.lineageName) continue;
    const m = RANKS.exec(st.lineageName);
    if (!m) continue;
    let sur = '';
    if (typeof famOf === 'function') {
      try {
        const fam = famOf(G, st.citizenId || ('cit_acad_' + st.id)) || famOf(G, st.id) || famOf(G, st.name);
        const parentName = fam?.father?.name || fam?.mother?.name || fam?.parents?.[0]?.name || '';
        sur = surnameFromName(parentName) || (fam?.surname ? String(fam.surname).trim() : '');
      } catch (_) { /* fall back to roll surname */ }
    }
    if (!sur) sur = surnameFromName(st.name);
    if (!sur || m[2] === sur) continue;
    st.lineageName = 'child of ' + m[1] + ' ' + sur + (m[3] || '');
  }
}

// two people on the rolls, or a cadet and a citizen of the town, never answer to the same name: a later namesake is
// entered on the roll with a middle initial, as rolls tell namesakes apart. A student's own entry in the world roster
// (game/academylife.js registers each one there, id cit_acad_...) is that student, not a namesake; a bursary scholar is
// the citizen they were before they enrolled, and keeps their name. Checked again whenever the roll or the citizenry
// changes size.
let _nsA = null, _nsK = '';
function namesakes(G, A) {
  const npcs = G.seed?.npcs || [], k = A.students.length + ':' + npcs.length;
  if (A === _nsA && k === _nsK) return;
  _nsA = A; _nsK = k;
  const taken = new Set();
  for (const x of npcs) if (x?.name && !String(x.id || '').startsWith('cit_acad_')) taken.add(x.name);
  for (const p of G.seed?.people || []) { const nm = p?.name || p?.n; if (nm) taken.add(nm); }
  if (G.seed?.you?.name) taken.add(G.seed.you.name);
  const mine = new Set();
  for (const st of A.students) if (st.bursary) mine.add(st.name);
  for (const st of A.students) {
    if (st.bursary) continue;
    if (!taken.has(st.name) && !mine.has(st.name)) { mine.add(st.name); continue; }
    const parts = String(st.name).trim().split(/\s+/), first = parts[0], rest = parts.slice(1).filter((w) => !/^[A-Z]\.$/.test(w)).join(' ');
    let nm = st.name;
    for (let j = 0; j < 26 && (taken.has(nm) || mine.has(nm)); j++) nm = first + ' ' + String.fromCharCode(65 + ((hashStr('mi:' + st.id) + j) % 26)) + '. ' + rest;
    st.name = nm; mine.add(nm);
  }
}
function makeStudent(G, acad, k, year) {
  const key = acad + ':' + k + ':' + seedNo(G), r = rng('svc:' + key);
  const fem = r() < 0.3;
  const famName = pick(LAST, hashStr('l' + key));
  const name = pick(fem ? FIRST_F : FIRST_M, hashStr('f' + key)) + ' ' + famName;
  const lr = r();
  let lineage = null;
  if (lr < 0.08) lineage = acad === 'naval' ? 'commodore' : 'commandant';
  else if (lr < 0.22) lineage = 'veteran';
  else if (lr < 0.34) lineage = 'officer';
  const apt = {};
  for (const c of Object.keys(COMPETITIONS)) apt[c] = 0.35 + r() * 0.55;
  const parentSur = famName;   // the parent shares the student's family name (Van Alst, Ten Broeck and all)
  const parentRank = lineage === 'veteran' ? pick(['Sergeant', 'Lieutenant', 'Captain', 'Colour Sergeant'], hashStr('r' + key)) : lineage === 'officer' ? pick(['Captain', 'Major', 'Lieutenant'], hashStr('r' + key)) : lineage === 'commodore' ? 'Commodore' : 'Commandant';
  return { id: 'svc:' + acad + ':' + k, acad, k, name, fem, seed: 700000 + (hashStr(key) % 90000), year, branch: acad === 'naval' ? 'Navy' : acad === 'air' ? 'Air Force' : 'Army',
    lineage, lineageName: lineage ? 'child of ' + parentRank + ' ' + parentSur + (lineage === 'veteran' ? ', decorated for gallantry' : lineage === 'officer' ? '' : ', retired') : null,
    apt, ribbons: [], comps: [], deployments: [], status: 'student', commissioned: null, office: null };
}
function seedRosters(G, A) {
  const s = G.career.s;
  for (const acad of ['college', 'naval', 'air']) for (let k = 0; k < 30; k++) A.students.push(makeStudent(G, acad, k, 1 + (k % 3)));
  const sch = s.college?.scholar; if (sch?.name) { const st = A.students.find((x) => x.acad === 'college' && x.k === 3); if (st) { st.name = sch.name; st.bursary = true; } }
  const N = (() => { try { return navalOf(G); } catch (e) { return null; } })();
  if (N?.scholar?.name) { const st = A.students.find((x) => x.acad === 'naval' && x.k === 4); if (st) { st.name = N.scholar.name; st.bursary = true; } }
  const today = s.day;
  for (let w = 16; w >= 1; w--) runCompetitions(G, A, today - w * 7, true);
  for (let d = today - 180; d < today; d += 20) graduateAndDeploy(G, A, d, true);
  for (let d = today - 180; d < today; d++) returnVeterans(G, A, d, true);
  for (let d = Math.ceil((today - 19) / 7) * 7; d < today; d += 7) if (d > 0) runCompetitions(G, A, d, true);
  ensurePostings(G, today);
  A.lastDay = today;
}
// Backfill active postings on older saves so Fort Steadfast, Esopus Navy Yard, and the Air Force Academy never start empty.
function ensureGarrisonSeeded(G, A) {
  if ((A.postingsV | 0) >= 2) return;
  const today = G.career?.s?.day || 1;
  if (!A.students.some((x) => x.acad === 'air')) {
    for (let k = 0; k < 30; k++) A.students.push(makeStudent(G, 'air', k, 1 + (k % 3)));
  }
  ensurePostings(G, today);
  const countAt = (where) => A.students.filter((st) => st.status !== 'student' && st.path?.k === 'career' && st.unit && UNITS[st.unit.k]?.where === where).length;
  const needs = [
    ['college', BASE_NAME, 8],
    ['naval', NAVY_YARD_NAME, 8],
    ['air', AIR_BASE_NAME, 4],
  ];
  for (const [acad, where, target] of needs) {
    let have = countAt(where);
    if (have >= target) continue;
    // First convert any unassigned veterans of this academy who have no path yet
    for (const st of A.students) {
      if (have >= target) break;
      if (st.acad === acad && st.status === 'veteran' && !st.path) {
        st.path = { k: 'career', since: Math.max(1, today - 30), why: 'called to active posting', where: '', rankAt: st.rank };
        const u = assignUnit(G, st, today, true);
        st.path.where = u.n + ', ' + u.where;
        have = countAt(where);
      }
    }
    // Deterministically commission historical senior graduates if still below floor
    const ks = A.students.filter((x) => x.acad === acad).map((x) => x.k);
    let nextK = (ks.length ? Math.max(...ks) : 0) + 1;
    let safety = 0;
    while (have < target && safety++ < 20) {
      const st = makeStudent(G, acad, nextK++, 3);
      const commDay = Math.max(1, today - 60 - safety * 18);
      st.commissioned = commDay;
      st.status = 'veteran';
      const ladder = LADDER[acad] || LADDER.college;
      st.rank = ladder[Math.min(ladder.length - 1, hashStr('rk:' + st.id) % 3)];
      st.ribbons.push({ id: 'deploy', day: commDay + 30, why: 'Completed first active posting', pinned: true });
      st.path = { k: 'career', since: commDay + 30, why: 'commissioned from the ' + (acad === 'naval' ? 'Naval Academy' : acad === 'air' ? 'Air Force Academy' : 'Military College'), where: '', rankAt: st.rank };
      A.students.push(st);
      const u = assignUnit(G, st, commDay + 30, true);
      st.path.where = u.n + ', ' + u.where;
      have = countAt(where);
    }
  }
  ensurePostings(G, today);
  A.postingsV = 2;
}
export const rosterOf = (G, acad) => serviceOf(G).students.filter((x) => x.acad === acad && x.status === 'student');
// the house of the College a cadet is entered in: by turns, as each comes on the roll (Orange, Lion, Eagle, Laurel;
// named over the doors of the barracks, with a table each in the mess: world/collegehalls.js)
export const houseIndex = (st) => (((st?.k ?? 0) % 4) + 4) % 4;
export const houseOf = (st) => HOUSES[houseIndex(st)].n;
export const legacyWeight = (st) => (st?.lineage ? LEGACY[st.lineage].w : 0);
export function ribbonName(id) { return COMPETITIONS[id]?.ribbon || SERVICE_RIBBONS[id]?.name || id; }
export function ribbonCol(id) { return COMPETITIONS[id]?.col || SERVICE_RIBBONS[id]?.col || 0x888888; }

// ------------------------------------------------------------------ competitions: ribbons are earned, never given
function runCompetitions(G, A, day, quiet = false) {
  for (const acad of ['college', 'naval', 'air']) {
    const events = acad === 'naval' ? ['marks', 'seamanship', 'tactics', 'drill', 'assault'] : ['marks', 'assault', 'tactics', 'drill'];
    const ev = events[((Math.floor(day / 7) % events.length) + events.length) % events.length];   // the weeks before day 1 of a new world count back too
    const roll = A.students.filter((x) => x.acad === acad && x.status === 'student');
    const scored = roll.map((st) => {
      const r = rng('comp:' + st.id + ':' + day + ':' + ev);
      const score = st.apt[ev] * 70 + legacyWeight(st) * 12 + r() * 22 + st.year * 1.5;
      return { st, score: Math.round(score * 10) / 10 };
    }).sort((a, b) => b.score - a.score);
    if (!scored.length) continue;
    A.comps.unshift({ day, acad, ev, winner: scored[0].st.id, top: scored.slice(0, 5).map((x) => ({ id: x.st.id, name: x.st.name, score: x.score })) }); if (A.comps.length > 60) A.comps.length = 60;
    scored.forEach((x, i) => { x.st.comps.unshift({ day, ev, place: i + 1, score: x.score }); if (x.st.comps.length > 12) x.st.comps.length = 12; });
    const winners = [scored[0], ...(scored[1] && scored[0].score - scored[1].score < 1 ? [scored[1]] : [])];
    for (const w of winners) if (!w.st.ribbons.some((rb) => rb.id === ev)) {
      w.st.ribbons.push({ id: ev, day, why: 'Won the ' + COMPETITIONS[ev].name + ' competition, ' + w.score + ' points', pinned: false });
      A.ceremonies.push({ kind: 'pin', acad, day: day + 2, ids: [w.st.id], ribbon: ev, done: false });
    }
    if (!quiet) G.career.wire?.(scored[0].st.name + ' wins the ' + COMPETITIONS[ev].name + ' at the ' + (acad === 'naval' ? 'Naval Academy' : 'Military College') + ' with ' + scored[0].score, acad === 'naval' ? 'The Naval Academy Gazette' : 'The College Gazette');
  }
}

// ------------------------------------------------------------------ graduation, commissioning, deployments, veterans
function warsNow(G) {
  const g = G.career.s.geo; if (!g?.war) return [];
  return g.war.filter((w) => w.a === 'us' || w.b === 'us').map((w) => (w.a === 'us' ? w.b : w.a));
}
function nationName(G, k) { return G.career.s.geo?.n?.[k]?.name || k; }
function graduateAndDeploy(G, A, day, quiet = false) {
  const wars = warsNow(G);
  for (const acad of ['college', 'naval', 'air']) {
    const seniors = A.students.filter((x) => x.acad === acad && x.status === 'student' && x.year === 3);
    seniors.sort((a, b) => merit(b) - merit(a));
    const out = seniors.slice(0, 3);
    for (const st of out) {
      st.commissioned = day; st.rank = acad === 'naval' ? 'Ensign' : 'Lieutenant';
      const foe = wars.length ? wars[Math.floor(rng('dep:' + st.id + day)() * wars.length)] : null;
      st.status = 'deployed';
      const mission = foe ? 'the war with ' + nationName(G, foe) : pick(['river patrol on the Kill', 'the northern frontier posts', 'escort duty with the river fleet', 'the coastal survey'], hashStr('m' + st.id + day));
      st.deployments.push({ day, mission, foe, back: day + 30, done: false });
      A.deployments.unshift({ id: st.id, name: st.name, acad, day, mission }); if (A.deployments.length > 40) A.deployments.length = 40;
      if (!quiet) G.career.log?.(st.rank + ' ' + st.name + ', passed out of the ' + (acad === 'naval' ? 'Naval Academy' : 'Military College') + ', is commissioned and deployed to ' + mission + '.', 'town');
    }
    for (const st of A.students.filter((x) => x.acad === acad && x.status === 'student')) if (st.year < 3) st.year++;
    const ks = A.students.filter((x) => x.acad === acad).map((x) => x.k);
    const k0 = (ks.length ? Math.max(...ks) : 0) + 1;
    for (let j = 0; j < out.length; j++) A.students.push(makeStudent(G, acad, k0 + j, 1));
  }
  A.bootClass++;
  A.ceremonies.push({ kind: 'boot', acad: 'naval', day: day + 1, done: false });
  A.ceremonies.push({ kind: 'boot', acad: 'college', day: day + 1, done: false });
  if (A.ceremonies.length > 80) A.ceremonies.splice(0, A.ceremonies.length - 80);
}
function merit(st) { return st.ribbons.length * 10 + legacyWeight(st) * 5 + Object.values(st.apt).reduce((a, b) => a + b, 0); }
function returnVeterans(G, A, day, quiet = false) {
  for (const st of A.students) {
    if (st.status !== 'deployed') continue;
    const d = st.deployments[st.deployments.length - 1]; if (!d || d.done || day < d.back) continue;
    d.done = true; st.status = 'veteran';
    const r = rng('vet:' + st.id + d.day);
    const add = (id, why) => { if (!st.ribbons.some((x) => x.id === id)) st.ribbons.push({ id, day, why, pinned: false }); };
    add('deploy', 'Deployed to ' + d.mission);
    if (d.foe) { add('campaign', 'Served in ' + d.mission); if (r() < 0.55 + legacyWeight(st) * 0.2) add('combat', 'Under fire in ' + d.mission); if (r() < 0.12 + legacyWeight(st) * 0.15) add('valor', 'Gallantry in ' + d.mission); }
    choosePath(G, st, day, quiet);
    A.veterans.unshift({ id: st.id, name: st.name, acad: st.acad, day, ribbons: st.ribbons.map((x) => x.id), office: st.office });
    A.ceremonies.push({ kind: 'pin', acad: st.acad, day: day + 3, ids: [st.id], ribbon: st.ribbons[st.ribbons.length - 1].id, done: false, veterans: true });
    if (!quiet) G.career.log?.(st.rank + ' ' + st.name + ' returns from ' + d.mission + ' a veteran, with ' + st.ribbons.length + ' ribbon' + (st.ribbons.length > 1 ? 's' : '') + '.', 'town');
  }
}
// ------------------------------------------------------------------ what a graduate does with their life
// Back from their first posting, every graduate weighs what to do next from their own record, and chooses: stay in the
// service (and rise in it), stand for Congress, go into civil life in the trade their gifts fit, or go back to teach at
// the academy. The weighing is theirs and is shown with the choice: their family's service, the ribbons they came home
// with (under fire, gallantry), and what they were best at. They keep weighing: each year they look again, and a
// career officer may resign for civil life, a veteran in trade may stand for Congress when a seat comes up.
// They dress as their life is: the serving officer in uniform; everyone else in their own clothes, putting on the
// uniform of their service, with their ribbons and the rank they held, for the occasions a veteran wears it.
export const PATHS = {
  career: { t: 'In the service', dress: 'uniform' },
  congress: { t: 'Standing for Congress', dress: 'civilian' },
  member: { t: 'Member of Congress', dress: 'civilian' },
  trade: { t: 'Civil life', dress: 'civilian' },
  instructor: { t: 'Lecturer', dress: 'uniform' },
  ta: { t: 'Teaching assistant', dress: 'uniform' },
};
const TRADES = { marks: 'a gunsmith\u2019s shop in Esopus', seamanship: 'a pilot on the river', tactics: 'the law, as a clerk to a judge', drill: 'the constabulary', assault: 'building, as a contractor' };
const LADDER = { naval: ['Ensign', 'Lieutenant (jg)', 'Lieutenant', 'Lieutenant Commander', 'Commander', 'Captain'], college: ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'], air: ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'] };
export function weighPath(st) {
  const has = (id) => st.ribbons.some((r) => r.id === id), lw = legacyWeight(st), a = st.apt || {}, fam = ['officer', 'commandant', 'commodore'].includes(st.lineage);
  const best = Object.entries(a).sort((x, y) => y[1] - x[1])[0] || ['drill', 0.5];
  const W = {
    career: { v: 0.68 + lw * 0.4 + (has('combat') ? 0.25 : 0) + (a.tactics || 0) * 0.3 + (a.drill || 0) * 0.2, why: [lw > 0.5 && 'a family of the service', has('combat') && 'came home from under fire', (a.tactics || 0) > 0.75 && 'a head for tactics'] },
    congress: { v: 0.3 + (has('valor') ? 0.6 : 0) + (has('combat') ? 0.2 : 0) + (fam ? 0.25 : 0) + (a.tactics || 0) * 0.35, why: [has('valor') && 'a name for gallantry the voters know', fam && 'a family name in public life', has('combat') && 'served under fire'] },
    instructor: { v: 0.42 + (best[1] > 0.75 ? 0.45 : 0) + Math.min(3, st.comps?.length || 0) * 0.05, why: [best[1] > 0.8 && 'the best in their class at ' + (COMPETITIONS[best[0]]?.name || best[0]).toLowerCase(), (st.comps?.length || 0) >= 3 && 'won competitions'] },
    trade: { v: 0.55 + (1 - lw) * 0.3 + (has('combat') ? -0.1 : 0.1), why: [lw < 0.3 && 'no family call to the service', !has('combat') && 'a quiet posting', 'a trade that fits: ' + TRADES[best[0]]] },
  };
  for (const k of Object.keys(W)) { W[k].v += (hashStr(k + st.id) % 100) / 2000; W[k].why = W[k].why.filter(Boolean); }
  return { W, best: best[0] };
}
function choosePath(G, st, day, quiet = false, from = null) {
  const { W, best } = weighPath(st);
  // teaching is won, not given: every school has so many lecturers' and assistants' posts, and the graduate who wants to
  // teach competes for them on their record against whoever holds them now (seekPost). Losing, they take their next choice.
  const opts = Object.keys(W).filter((k) => k !== from && !(from === 'instructor' && k === 'ta')).sort((x, y) => W[y].v - W[x].v);
  let k = opts[0], post = null;
  if (k === 'instructor') { post = seekPost(G, st, day, quiet); if (!post) k = opts[1]; }
  if (post) { const why0 = W.instructor.why.length ? W.instructor.why.join('; ') : 'a gift for teaching'; st.path = { k: post.k, since: day, why: why0 + (post.won ? '; won the post from ' + post.won : ''), where: post.name, school: post.id, mil: post.mil, rankAt: st.rank }; st.office = PATHS[post.k].t + ', ' + post.name; if (!quiet) G.career.log?.(st.rank + ' ' + st.name + ' is appointed ' + PATHS[post.k].t.toLowerCase() + ' at ' + post.name + (post.won ? ', in place of ' + post.won : '') + '.', 'town'); return; }
  const why = W[k].why.length ? W[k].why.join('; ') : 'their own preference';
  const where = k === 'trade' ? TRADES[best] : k === 'congress' ? 'a seat at the next election' : 'the ' + (st.acad === 'naval' ? 'Navy' : st.acad === 'air' ? 'Air Force' : 'Army');
  st.path = { k, since: day, why, where, rankAt: st.rank, weighed: Object.fromEntries(Object.entries(W).map(([q, w]) => [q, Math.round(w.v * 100) / 100])) };
  st.office = k === 'congress' ? 'stood for office' : k === 'trade' ? 'civil life: ' + where : PATHS[k].t;
  if (k === 'career') { const u = assignUnit(G, st, day, quiet); st.path.where = u.n + ', ' + u.where; }   // the command they win a place in, on their record
  if (!quiet) G.career.log?.(st.rank + ' ' + st.name + ' chooses: ' + PATHS[k].t.toLowerCase() + (k === 'trade' ? ', ' + where : '') + ' (' + why + ').', 'town');
}
// ---------------------------------------------------------------- teaching posts at every school, open to competition
// The academies and the colleges alike: three lecturers' and four assistants' posts at an academy, two and three at a
// college, for the academies' graduates. A candidate is weighed on their record (their best subject, competitions
// won, ribbons); a post held is kept unless a candidate is plainly better (the holder's standing counts for something).
const TPOSTS = (inst) => (inst.kind === 'academy' ? { instructor: 3, ta: 4 } : { instructor: 2, ta: 3 });
export const teachScore = (st) => { const a = Object.values(st.apt || {}); return (a.length ? Math.max(...a) : 0.5) + Math.min(4, st.comps?.length || 0) * 0.04 + Math.min(4, st.ribbons?.length || 0) * 0.02 + (st.path?.k === 'instructor' || st.path?.k === 'ta' ? Math.min(0.12, ((G0day(st) - (st.path.since || 0)) / 365) * 0.03) : 0); };
const G0day = (st) => st._day || 0;
export const SCHOOLS = INST_DEF.filter((x) => x.kind === 'academy' || x.kind === 'college').map((x) => ({ id: x.id, name: x.name, kind: x.kind, mil: x.kind === 'academy' }));
function seekPost(G, st, day, quiet, only = null) {
  const L = G.career.s.acadService?.students || [], own = st.acad === 'naval' ? 'nav' : 'mil';
  for (const x of L) x._day = day;
  const order = [...SCHOOLS].sort((a, b) => (b.id === own) - (a.id === own) || (b.mil - a.mil) || (hashStr(st.id + a.id) % 97) - (hashStr(st.id + b.id) % 97));
  const mine = teachScore(st);
  for (const k of only ? [only] : ['instructor', 'ta']) for (const sc of order) {
    const holders = L.filter((x) => x !== st && x.path?.k === k && x.path.school === sc.id);
    if (holders.length < TPOSTS(sc)[k]) return { k, id: sc.id, name: sc.name, mil: sc.mil };
    const weak = holders.sort((a, b) => teachScore(a) - teachScore(b))[0];
    if (weak && mine > teachScore(weak) + 0.06) {
      const was = weak.rank + ' ' + weak.name;
      if (!quiet) G.career.log?.(weak.name + ' loses the ' + PATHS[k].t.toLowerCase() + '\u2019s post at ' + sc.name + ' to a stronger candidate.', 'town');
      weak.path = null; choosePath(G, weak, day, quiet, 'instructor');
      return { k, id: sc.id, name: sc.name, mil: sc.mil, won: was };
    }
  }
  return null;
}
export function teachingPosts(G) {
  const L = G.career.s.acadService?.students || [];
  return SCHOOLS.map((sc) => ({ ...sc, posts: TPOSTS(sc), lect: L.filter((x) => x.path?.k === 'instructor' && x.path.school === sc.id), ta: L.filter((x) => x.path?.k === 'ta' && x.path.school === sc.id) }));
}
// a year at a time, each graduate's life goes on along the path they chose, and they weigh it again
function pathStep(G, st, day, quiet = false) {
  const P = st.path; if (!P) return;
  const yrs = Math.floor((day - P.since) / 365), L = LADDER[st.acad] || LADDER.college;
  if (P.k === 'ta' && yrs >= 1 && (P.tried || 0) < yrs) {   // an assistant tries each year for a lecturer's post, anywhere
    P.tried = yrs; const post = seekPost(G, st, day, quiet, 'instructor');
    if (post) { st.path = { ...P, k: 'instructor', since: day, where: post.name, school: post.id, mil: post.mil, why: P.why + '; promoted lecturer on merit' + (post.won ? ' over ' + post.won : '') }; st.office = 'Lecturer, ' + post.name; if (!quiet) G.career.log?.(st.name + ' is made a lecturer at ' + post.name + '.', 'town'); }
  }
  if (P.k === 'career' || P.k === 'instructor' || P.k === 'ta') {
    const step = Math.min(L.length - 1, Math.max(L.indexOf(P.rankAt), 0) + Math.floor((day - P.since) / 240));   // a step every eight months of service
    if (L[step] && st.rank !== L[step]) { st.rank = L[step]; if (!quiet) G.career.log?.(st.name + ' is promoted ' + st.rank + ', ' + (st.acad === 'naval' ? 'the Navy' : 'the Army') + '.', 'town'); }
    if (P.k === 'career' && !st.unit) { const u = assignUnit(G, st, day, quiet); P.where = u.n + ', ' + u.where; }
    if (P.k === 'career' && yrs >= 1 && (P.sel || 0) < yrs && UNITS[st.unit?.k]?.line) { P.sel = yrs; const u = assignUnit(G, st, day, quiet); P.where = u.n + ', ' + u.where; }   // a line officer tries each year for a tabbed command
    if (P.k === 'career' && yrs >= 4 && !P.re4) { P.re4 = true; const { W } = weighPath(st); if (W.trade.v > W.career.v + 0.1) { P.leftAs = st.rank; choosePath(G, st, day, quiet, 'career'); } }
  } else if (P.k === 'congress') {
    const e = G.career.s.election;
    if (e?.day && day >= e.day && P.since < e.day && !P.stood) {
      P.stood = e.day; const { W } = weighPath(st);
      if (W.congress.v >= 1.05) { P.k = 'member'; P.since = day; st.office = 'elected to Congress'; if (!quiet) G.career.log?.(st.rank + ' (ret.) ' + st.name + ', a graduate of the ' + (st.acad === 'naval' ? 'Naval Academy' : 'Military College') + ', is elected to Congress.', 'town'); }
      else { if (!quiet) G.career.log?.(st.name + ' loses the race for a seat, and goes into civil life.', 'town'); choosePath(G, st, day, quiet, 'congress'); }
    }
  } else if (P.k === 'trade' && yrs >= 2 && !P.re2) {
    P.re2 = true; const { W } = weighPath(st);
    if (W.congress.v > W.trade.v) { st.path = { ...P, k: 'congress', since: day, why: 'a veteran in trade with a name the district knows' }; st.office = 'stood for office'; if (!quiet) G.career.log?.(st.name + ', veteran, stands for Congress.', 'town'); }
  }
}
export function advanceDays(G) {
  const A = serviceOf(G), day = G.career.s.day;
  if (A.lastDay == null) A.lastDay = day;
  if (day - A.lastDay > 400) A.lastDay = day - 400;
  for (let d = A.lastDay + 1; d <= day; d++) {
    if (d % 7 === 0) runCompetitions(G, A, d);
    if (d % 60 === 0) graduateAndDeploy(G, A, d);
    returnVeterans(G, A, d);
    if (d % 30 === 0) for (const st of A.students) if (st.status === 'veteran') { if (!st.path) choosePath(G, st, d, true); pathStep(G, st, d, day - d > 3); }
  }
  A.lastDay = Math.max(A.lastDay, day);
}

// ------------------------------------------------------------------ the daily schedule
// Reveille at six; PT before breakfast (not on Sundays or holy days); morning colours; lectures, or drill on a Saturday;
// dinner at noon; drill and the evening parade on weekdays; walking out until supper at six; then evening prep in the
// Library from Monday to Thursday (Friday and Saturday evenings are free) and back in quarters by half past nine. On
// Sundays and holy days, chapel in the morning and dinner in the mess after it, then liberty, back for supper.
export function scheduleAt(G, minute = G.clock?.minute ?? G.career.s.minute) {
  const m = ((minute % 1440) + 1440) % 1440, h = m / 60, dt = dateOf(G.career.s.day), sun = dt.weekday === 'Sunday', sat = dt.weekday === 'Saturday', fri = dt.weekday === 'Friday', hol = !!dt.holiday;
  let k, label;
  if (h < 6) { k = 'quarters'; label = 'asleep in quarters'; }
  else if (h < 6 + 40 / 60 && !sun && !hol) { k = 'pt'; label = 'at physical training on the square, in PT kit'; }
  else if (h < 7) { k = 'mess'; label = 'at breakfast in the mess'; }
  else if (h < 7.75) { k = 'colours'; label = 'at morning colours: ceremonial march, cutlasses drawn, ribbon dress'; }
  else if (sun || hol) {
    if (h < 12) { k = 'chapel'; label = 'at chapel'; }
    else if (h < 13) { k = 'mess'; label = sun ? 'at Sunday dinner in the mess' : 'at dinner in the mess'; }
    else if (h >= 18 && h < 19) { k = 'mess'; label = 'at supper in the mess'; }
    else if (h < 21.5) { k = 'liberty'; label = sun ? 'on Sunday liberty in town' : 'on holiday liberty in town'; }
    else { k = 'quarters'; label = 'back in quarters'; }
  }
  else if (h < 12) { k = sat ? 'drill' : 'lecture'; label = sat ? 'at Saturday drill on the square and the ranges' : 'at lectures'; }
  else if (h < 13) { k = 'mess'; label = 'at dinner in the mess'; }
  else if (h < 15.5 && !sat) { k = 'drill'; label = 'at drills on the ranges and courses'; }
  else if (h < 16.5 && !sat) { k = 'parade'; label = 'on the evening ceremonial parade: cutlasses drawn, ribbon dress'; }
  else if (h < 18) { k = 'liberty'; label = sat ? 'on Saturday liberty in Esopus' : 'walking out in Esopus'; }
  else if (h < 19) { k = 'mess'; label = 'at supper in the mess'; }
  else if (!sat && !fri) {
    if (h < 21.25) { k = 'prep'; label = 'at evening prep in the Library, under the orderly officer'; }
    else { k = 'quarters'; label = 'back in quarters after prep'; }
  }
  else if (h < 21.5) { k = 'liberty'; label = 'on liberty in Esopus'; }
  else { k = 'quarters'; label = 'back in quarters'; }
  return { k, label, h, ceremonial: k === 'colours' || k === 'parade', sun, sat };
}
export function ceremonialNow(G) { try { return scheduleAt(G).ceremonial; } catch (e) { return true; } }

// ------------------------------------------------------------------ ceremonies
// the standing calendar: pinning ceremonies every week (two days after the weekly competitions are judged),
// Boot Camp graduations the day after each passing-out (every sixty days). Posted ahead, so there is always a next one.
export function ensureCeremonies(G) {
  const A = serviceOf(G), day = G.career.s.day;
  for (const acad of ['college', 'naval']) {
    let pin = null, boot = null;
    for (let d = day; d <= day + 70 && !(pin && boot); d++) {
      if (!pin && (d - 2) % 7 === 0 && d - 2 > 0) pin = d;
      if (!boot && (d - 1) % 60 === 0 && d - 1 > 0) boot = d;
    }
    if (pin && !A.ceremonies.some((c) => c.acad === acad && c.kind === 'pin' && c.day === pin)) A.ceremonies.push({ kind: 'pin', acad, day: pin, ids: [], scheduled: true, done: false });
    if (boot && !A.ceremonies.some((c) => c.acad === acad && c.kind === 'boot' && c.day === boot)) A.ceremonies.push({ kind: 'boot', acad, day: boot, scheduled: true, done: false });
  }
  return A;
}
export function nextCeremonies(G, acad, kind = null) {
  const A = ensureCeremonies(G), day = G.career.s.day;
  return A.ceremonies.filter((c) => (!acad || c.acad === acad) && (!kind || c.kind === kind) && c.day >= day).sort((a, b) => a.day - b.day).slice(0, 6);
}
export function ceremonyToday(G, acad, kind) {
  const A = ensureCeremonies(G), day = G.career.s.day;
  return A.ceremonies.find((c) => c.acad === acad && c.kind === kind && c.day === day) || null;
}
function ceremonyDate(G, d) { try { const t = dateOf(d); return t.text + ' (day ' + d + ')'; } catch (e) { return 'day ' + d; } }
function ceremonyPlace(acad, kind) {
  if (kind === 'boot') return acad === 'naval' ? 'the Boot Camp reviewing stand, east of the parade square at the Naval Academy' : 'the parade ground before the Hall of the Military College';
  return acad === 'naval' ? 'the saluting base on the portico steps of the Academic Hall, Naval Academy' : 'the saluting base on the steps of the Hall, Military College';
}
// down the line in person: each cadet with an earned ribbon steps out, you pin it and shake his hand, the next one comes up
async function pinDownTheLine(G, acad, pending) {
  const who = acad === 'naval' ? 'Midshipman' : 'Cadet';
  try {
    for (const st of pending) {
      const rb = st.ribbons.filter((x) => !x.pinned); if (!rb.length) continue;
      const title = st.status === 'veteran' && st.rank ? st.rank : who;
      const i = await G.ui.say({ name: title + ' ' + st.name, role: rb.map((x) => ribbonName(x.id)).join(', '), line: 'Steps out of the rank, comes to attention before you and salutes. Earned: ' + rb.map((x) => ribbonName(x.id) + ' (' + x.why + ')').join('; ') + '.',
        choices: [{ t: 'Pin the ribbon on his tunic and shake his hand' }, { t: 'Pass to the next' }, { t: 'That is all for today' }] });
      if (i === 2 || i == null || i < 0) break;
      if (i === 0 && pinRibbon(G, st.id)) G.ui.toast?.('You pinned ' + rb.map((x) => ribbonName(x.id)).join(', ') + ' on ' + st.name + '.', 'gold', 3500);
    }
  } finally {
    try { G.ui?.endTalk?.(); } catch (e) { /* */ }
  }
  G.ui.toast?.('The ' + (acad === 'naval' ? 'midshipmen' : 'cadets') + ' return to the ranks.', 2500);
}
export function canPin(G) { const s = G.career.s; return s.office === 'sov' || !!G.isHead || !!s.acadService?.playerCommand; }
export function pinRibbon(G, id) {
  const A = serviceOf(G), st = A.students.find((x) => x.id === id); if (!st || !canPin(G)) return false;
  let n = 0; for (const rb of st.ribbons) if (!rb.pinned) { rb.pinned = true; rb.pinnedBy = G.seed?.you?.name || 'you'; rb.pinnedDay = G.career.s.day; n++; }
  if (n) { A.pinned.push({ id, day: G.career.s.day }); G.career.log?.('You pinned ' + n + ' earned ribbon' + (n > 1 ? 's' : '') + ' on ' + st.name + ' at the ' + (st.acad === 'naval' ? 'Naval Academy' : 'Military College') + '.', 'town'); }
  return n > 0;
}
function ceremonySheet(G, acad, kind) {
  const A = ensureCeremonies(G), nm = acad === 'naval' ? 'Naval Academy' : 'Military College', day = G.career.s.day;
  const who = acad === 'naval' ? 'midshipmen' : 'cadets';
  const label = kind === 'boot' ? 'Boot Camp graduation' : 'pinning ceremony';
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, nm), el('h2', null, kind === 'boot' ? 'Boot Camp Graduation' : 'Medal and Ribbon Pinning Ceremony'));
    const today = ceremonyToday(G, acad, kind);
    const next = nextCeremonies(G, acad, kind)[0];
    const box = el('div', { style: { border: '1px solid #bfb393', padding: '8px 12px', margin: '8px 0' } });
    if (today) box.append(el('p', null, el('b', null, 'Today: '), 'the ' + label + ' is held today, ' + ceremonyDate(G, day) + ', at ' + ceremonyPlace(acad, kind) + '. The ' + who + ' are drawn up in formation in ribbon dress.'));
    else if (next) box.append(el('p', null, el('b', null, 'Next ' + label + ': '), ceremonyDate(G, next.day) + ', in ' + (next.day - day) + ' day' + (next.day - day === 1 ? '' : 's') + ', at ' + ceremonyPlace(acad, kind) + '.'));
    if (kind === 'boot') {
      const recruits = A.students.filter((x) => x.acad === acad && x.status === 'student' && x.year === 1).slice(0, 10);
      box.append(el('b', null, 'Passing out in formation'));
      const ul = el('ul'); for (const r of recruits) ul.append(el('li', null, 'Recruit ' + r.name + (r.lineage ? ' · ' + r.lineageName : ''))); box.append(ul);
    } else {
      const pending = A.students.filter((x) => x.acad === acad && x.ribbons.some((rb) => !rb.pinned));
      box.append(el('b', null, 'To be pinned'));
      if (!pending.length) box.append(el('p', null, 'Every earned ribbon has been pinned; new ribbons are earned at the weekly competitions and on deployment.'));
      const ul = el('ul');
      for (const st of pending.slice(0, 12)) ul.append(el('li', null, (st.status === 'veteran' && st.rank ? st.rank + ' ' : '') + st.name + ' · ' + st.ribbons.filter((x) => !x.pinned).map((x) => ribbonName(x.id)).join(', ')));
      box.append(ul);
    }
    const attend = el('button', { class: 'btn', onclick: () => {
      const d = today ? day : next?.day;
      A.attending ||= []; A.attending.push({ acad, kind, day: d, on: day });
      G.career.log?.('You will attend the ' + label + ' at the ' + nm + ' on ' + ceremonyDate(G, d) + '.', 'town');
      done('attend'); G.ui.toast?.((today ? 'You are attending the ' + label + ' today' : 'You will attend the ' + label + ' on ' + ceremonyDate(G, d)) + ', at ' + ceremonyPlace(acad, kind) + '.', 6000);
    } }, today ? 'Attend the ' + label : 'Attend the next ' + label);
    const live3d = el('button', { class: 'btn primary', onclick: () => { done('live3d'); import('./ribbonceremony.js').then((m) => m.runCeremony(G, acad, kind)).catch((e) => console.warn('ceremony3d', e)); } }, kind === 'boot' ? 'Launch live 3D Boot Camp graduation' : 'Launch live 3D pinning ceremony');
    box.append(el('div', { class: 'acts' }, live3d, attend));
    doc.append(box);
    if (kind === 'boot') {
      doc.append(el('p', null, 'The oath is taken before the reviewing stand, the class marches past, and the caps go up.'));
    } else {
      const pending = A.students.filter((x) => x.acad === acad && x.ribbons.some((rb) => !rb.pinned));
      doc.append(el('h3', null, 'Earned ribbons waiting to be pinned'));
      if (!pending.length) doc.append(el('p', null, 'Every earned ribbon has been pinned.'));
      if (pending.length && canPin(G)) doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => { done('line'); pinDownTheLine(G, acad, pending); } }, 'Step down the line and pin them yourself')));
      for (const st of pending.slice(0, 12)) {
        const rb = st.ribbons.filter((x) => !x.pinned);
        const row = el('div', { style: { margin: '6px 0' } }, el('b', null, (st.status === 'veteran' ? st.rank + ' ' : '') + st.name), ' · ' + rb.map((x) => ribbonName(x.id) + ' (' + x.why + ')').join('; '));
        if (canPin(G)) row.append(el('button', { class: 'btn', style: { marginLeft: '8px' }, onclick: () => { pinRibbon(G, st.id); done('pinned'); ceremonySheet(G, acad, kind); } }, 'Pin it yourself'));
        doc.append(row);
      }
      if (!canPin(G)) doc.append(el('p', null, 'The ' + (acad === 'naval' ? 'Commodore' : 'Commandant') + ' pins the ribbons; you watch from the stand.'));
    }
    const later = nextCeremonies(G, acad, kind).slice(1, 4);
    if (later.length) doc.append(el('p', { style: { opacity: 0.8 } }, 'After that: ' + later.map((c) => ceremonyDate(G, c.day)).join('; ') + '.'));
    doc.append(el('h3', null, 'Recent competitions'));
    const ul = el('ul'); for (const c of A.comps.filter((c) => c.acad === acad).slice(0, 5)) ul.append(el('li', null, 'Day ' + c.day + ': ' + COMPETITIONS[c.ev].name + ' · won by ' + c.top[0].name + ' (' + c.top[0].score + ')')); doc.append(ul);
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}
// The Register of Service, kept in each academy's library: every graduate the academy has passed out, in full, with
// where they are now. Written from the records themselves (the students' list), so it is always current and never lost:
// commission, ribbons and what each was won for, deployments, the commands served in and the tab worn, the path chosen
// after the first posting and why, the rank reached, and the post or seat or trade they hold today.
export function registerSheet(G, acad) {
  const A = serviceOf(G), nm = acad === 'naval' ? 'Naval Academy' : 'Military College';
  const grads = A.students.filter((x) => x.acad === acad && x.status !== 'student').sort((a, b) => (a.commissioned ?? 1e9) - (b.commissioned ?? 1e9) || String(a.name).localeCompare(b.name));
  const onRoll = A.students.filter((x) => x.acad === acad && x.status === 'student').length;
  const d = (n) => { try { return n == null ? '' : dateOf(n).text || String(n); } catch (e) { return 'day ' + n; } };
  const nowOf = (st) => { const P = st.path; if (!P) return st.status === 'deployed' ? 'on first deployment' + (st.deployments?.slice(-1)[0]?.mission ? ': ' + st.deployments.slice(-1)[0].mission : '') : 'awaiting a posting';
    if (P.k === 'career') return (st.unit ? st.unit.n + ', ' + st.unit.where : 'serving') + ' (' + (st.acad === 'naval' ? 'the Navy' : 'the Army') + ')';
    if (P.k === 'instructor') return 'Lecturer, ' + P.where; if (P.k === 'ta') return 'Teaching assistant, ' + P.where;
    if (P.k === 'member') return 'Member of Congress'; if (P.k === 'congress') return 'standing for Congress';
    return 'civil life: ' + (P.where || 'a trade'); };
  const tally = {}; for (const st of grads) { const k = st.path?.k || 'posting'; tally[k] = (tally[k] || 0) + 1; }
  const word = { career: 'serving', instructor: 'lecturing', ta: 'assisting', member: 'in Congress', congress: 'standing for Congress', trade: 'in civil life', posting: 'on first posting' };
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, nm + ' \u00b7 the Library'), el('h2', null, 'The Register of Service'));
    doc.append(el('p', null, `Every graduate of the ${nm}, from their commission to where they are today. ${grads.length} passed out; ${onRoll} on the roll now.` + (grads.length ? ' ' + Object.entries(tally).map(([k, n]) => n + ' ' + (word[k] || k)).join(', ') + '.' : '')));
    if (!grads.length) doc.append(el('p', null, 'No class has yet passed out. The first names will be entered at the next commissioning.'));
    const box = el('div', { style: { maxHeight: '58vh', overflowY: 'auto' } });
    for (const st of grads) {
      const U = st.unit && UNITS[st.unit.k];
      const e = el('div', { style: { borderTop: '1px solid rgba(0,0,0,0.18)', padding: '8px 0' } });
      e.append(el('div', { style: { fontWeight: '600' } }, `${st.rank || ''} ${st.name}`.trim() + (U?.tab ? ' \u00b7 ' + U.tab[0] + ' tab' : '')));
      e.append(el('div', { style: { fontSize: '13px' } }, 'Now: ' + nowOf(st) + '.'));
      const lines = [];
      lines.push('Commissioned ' + (st.commissioned != null ? d(st.commissioned) : '\u2014') + (st.lineageName ? '; ' + st.lineageName : '') + (st.bursary ? '; on a bursary' : ''));
      if (st.ribbons?.length) lines.push('Ribbons: ' + st.ribbons.map((r) => ribbonName(r.id || r) + (r.day != null ? ' (' + d(r.day) + ')' : '')).join(', '));
      if (st.comps?.length) { const cn = {}; for (const c of st.comps) { const nm = COMPETITIONS[c.ev || c]?.name || c.ev || c; cn[nm] = (cn[nm] || 0) + 1; } lines.push('Competitions won: ' + Object.entries(cn).map(([nm, k]) => k > 1 ? nm + ' ×' + k : nm).join(', ')); }
      if (st.deployments?.length) lines.push('Deployments: ' + st.deployments.map((x) => (x.mission || 'a deployment') + (x.foe ? ' against ' + x.foe : '') + ' (' + d(x.day) + ')').join('; '));
      if (st.unit) lines.push('Command: ' + st.unit.n + ', ' + st.unit.where + (st.unit.why ? ' \u2014 ' + (UNITS[st.unit.k]?.tab ? 'selected for ' : '') + st.unit.why : '') + (st.unit.hist?.length ? '; before that ' + st.unit.hist.map((x) => x.n).join(', ') : '') + (st.unit.lost ? '; lost a place in ' + (UNITS[st.unit.lost]?.n || st.unit.lost) + ' to a stronger candidate' : ''));
      if (st.path) lines.push('Chose ' + (PATHS[st.path.k]?.t || st.path.k).toLowerCase() + ' (' + d(st.path.since) + '): ' + (st.path.why || '') + (st.path.leftAs ? '; left the service as ' + st.path.leftAs : ''));
      for (const l of lines) e.append(el('div', { style: { fontSize: '13px', opacity: '0.85' } }, l + '.'));
      box.append(e);
    }
    doc.append(box, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}
function rollSheet(G, acad) {
  const A = serviceOf(G), nm = acad === 'naval' ? 'Naval Academy' : 'Military College', sch = scheduleAt(G);
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, nm), el('h2', null, 'Roll and service records'));
    doc.append(el('p', null, 'Now: ' + sch.label + '.'));
    const t = el('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '14px' } });
    for (const st of A.students.filter((x) => x.acad === acad).slice(0, 40)) {
      t.append(el('tr', null, el('td', null, st.name), el('td', null, st.status === 'student' ? 'Year ' + st.year : st.status), el('td', null, st.lineageName || ''), el('td', null, st.ribbons.map((r) => ribbonName(r.id)).join(', ') || '\u2014')));
    }
    doc.append(t);
    const vet = A.veterans.filter((v) => v.acad === acad).slice(0, 6);
    if (vet.length) { doc.append(el('h3', null, 'Returned veterans')); const ul = el('ul'); for (const v of vet) ul.append(el('li', null, v.name + ' \u00b7 ' + v.ribbons.map(ribbonName).join(', ') + (v.office ? ' \u00b7 ' + v.office : ''))); doc.append(ul); }
    if (isSovereign(G)) doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => { done(null); sovereignSheet(G, acad); } }, 'Supreme Command (Sovereign)')));
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => { done(null); ceremonySheet(G, acad, 'pin'); } }, 'Pinning ceremony'), el('button', { class: 'btn', onclick: () => { done(null); ceremonySheet(G, acad, 'boot'); } }, 'Boot Camp graduation'), el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}
export function useSpot(G, sp) {
  // one press opens the sheet once: a held button or a second tap while it is opening or just after it closed does nothing
  const now = performance.now(); if (G.ui?.busy || now - (G._acadSpotT || 0) < 1500) return; G._acadSpotT = now;
  if (sp.sheet === 'orders') return ordersSheet(G);
  if (sp.sheet === 'meal') return messMeal(G);
  if (sp.sheet === 'register') return registerSheet(G, sp.acad || 'college');
  if (sp.sheet === 'garrison') return import('./garrison.js').then((m) => m.garrisonSheet(G));
  if (sp.sheet === 'navyyard') return import('./garrison.js').then((m) => m.navyYardSheet(G));
  const acad = sp.acad || (String(sp.kind).startsWith('naval') ? 'naval' : 'college');
  if (sp.kind === 'acadboot' || sp.kind === 'navalgrad') return ceremonySheet(G, acad, 'boot');
  if (sp.kind === 'acadpin' || sp.kind === 'navalpin') return ceremonySheet(G, acad, 'pin');
  return rollSheet(G, acad);
}

// the Cadets' Mess: the meal of the hour from the servery, once a sitting, on the day's bill of fare
const MESS_FARE = {
  breakfast: [['porridge with brown sugar', 'fried eggs and bacon', 'toast and marmalade', 'black coffee'], ['oatmeal and cream', 'sausages and beans', 'rye bread and butter', 'tea'], ['kippers', 'scrambled eggs', 'hot rolls', 'coffee with milk']],
  lunch: [['pea soup', 'roast pork with apple', 'boiled potatoes', 'cabbage'], ['beef broth', 'stewed mutton', 'carrots and turnips', 'bread'], ['fish chowder', 'meat pie', 'green beans', 'rice pudding']],
  dinner: [['roast beef', 'Yorkshire pudding', 'roast potatoes and gravy', 'apple tart'], ['chicken and dumplings', 'peas', 'bread and butter', 'stewed plums'], ['ham with mustard', 'mashed potatoes', 'red cabbage', 'custard']],
};
function mealNow(G) { const h = ((G.clock?.minute ?? 0) % 1440) / 60; return h >= 6.25 && h < 8 ? 'breakfast' : h >= 11.9 && h < 13.6 ? 'lunch' : h >= 17.9 && h < 19.6 ? 'dinner' : null; }
function messMeal(G) {
  const s = G.career?.s; if (!s) return;
  const m = mealNow(G);
  if (!m) { G.ui?.toast?.('The servery is closed. The mess serves breakfast at 6:15, lunch at noon and dinner at six.', '', 3200); return; }
  const day = s.day | 0, key = day + ':' + m;
  if (s._messAte === key) { G.ui?.toast?.('You have had your ' + m + '. The steward will not serve a second plate.', '', 2800); return; }
  s._messAte = key;
  const menu = MESS_FARE[m][hashStr("fare" + day + m) % MESS_FARE[m].length];
  G._energy?.meal?.();
  G.ui?.toast?.('The mess ' + m + ': ' + menu.join(', ') + '. You eat among the cadets and feel it.', 'gold', 4200);
}

// ------------------------------------------------------------------ people: real named students on their schedules
const LIVE = { college: [], naval: [], key: '' };
const TOWN = [[905, -14.5], [936, -14.5], [966, 14.5], [990, -14.5], [1010, 14.5], [1024, -60], [944, 14.5], [1060, -14.5]];
function campusSpots(acad, phase, i) {
  if (acad === 'college') {
    const S = COLLEGE.sq;
    if (phase === 'drill') { const r = i % 3, j = Math.floor(i / 3), c = j % 8, w = Math.floor(j / 8);   // each cadet a post of their own: no two on one spot
      if (r === 0) return { x: COLLEGE.x0 + 6 + c * 3.2, z: -179.5 - w * 2.4, yaw: Math.PI }; if (r === 1) return { x: 590 + c * 7.5, z: -171.5 + w * 1.6, yaw: Math.PI }; return { x: 600 + c * 4.5, z: S.z1 - 4 - w * 2, yaw: 0 }; }
    if (phase === 'lecture') return { x: 584 + (i % 10) * 6.5, z: -166, yaw: 0 };
    if (phase === 'mess') return { x: i % 2 ? 662.5 : 567.5, z: -90 - (i % 5) * 8, yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2 };
    if (phase === 'chapel') return { x: 600 + (i % 6) * 6, z: -134.5, yaw: 0 };
    if (phase === 'pt') return ptStart(S, i);
    return { x: S.x0 + 4 + (i % 7) * 10, z: S.z0 + 4 + (i % 3) * 5, yaw: 0 };
  }
  const S = NAVAL.sq;
  if (phase === 'drill') { if (i % 2) return { x: NAVAL.range.x0 + 4 + (i % 8) * 3.4, z: NAVAL.range.z1 - 1.5, yaw: Math.PI }; return { x: NAVAL.seamanship.x0 + 3 + (i % 7) * 4.5, z: NAVAL.seamanship.z1 - 3, yaw: Math.PI }; }
  if (phase === 'lecture') return { x: NAVAL.hall.x0 + 4 + (i % 10) * 6, z: NAVAL.hall.z1 + 8, yaw: 0 };
  if (phase === 'mess') return { x: NAVAL.commodore.x1 + 2, z: -146 + (i % 8) * 5, yaw: -Math.PI / 2 };
  if (phase === 'chapel') return { x: NAVAL.gx - 8 + (i % 6) * 3, z: NAVAL.hall.z1 + 7, yaw: 0 };
  if (phase === 'pt') return ptStart(S, i);
  return { x: S.x0 + 4 + (i % 7) * 8, z: S.z0 + 4 + (i % 3) * 5, yaw: 0 };
}
// physical training: laps of the square three metres in from its edge, in a column of twos, at a steady run
const PT_V = 3.0, PT_GAP = 1.7;
function ptLoop(S) {
  const x0 = S.x0 + 3, x1 = S.x1 - 3, z0 = S.z0 + 3, z1 = S.z1 - 3, w = x1 - x0, d = z1 - z0, L = 2 * (w + d);
  return { L, at: (s) => { s = ((s % L) + L) % L;
    if (s < w) return { x: x0 + s, z: z0, tx: 1, tz: 0 }; s -= w;
    if (s < d) return { x: x1, z: z0 + s, tx: 0, tz: 1 }; s -= d;
    if (s < w) return { x: x1 - s, z: z1, tx: -1, tz: 0 }; s -= w;
    return { x: x0, z: z1 - s, tx: 0, tz: -1 }; } };
}
function ptStart(S, i) { const P = ptLoop(S).at(-Math.floor(i / 2) * PT_GAP); return { x: P.x - P.tz * (i % 2) * 0.9, z: P.z + P.tx * (i % 2) * 0.9, yaw: Math.atan2(P.tx, P.tz) }; }
function ptRun(S, i) {
  const loop = ptLoop(S);
  return (n, dt) => {
    n._ptS = (n._ptS ?? -Math.floor(i / 2) * PT_GAP) + PT_V * Math.min(dt, 0.1);
    const P = loop.at(n._ptS), lane = (i % 2) * 0.9;
    n.pos.x = P.x - P.tz * lane; n.pos.z = P.z + P.tx * lane;
    n.yaw = Math.atan2(P.tx, P.tz); n.vel.set(P.tx * PT_V, 0, P.tz * PT_V);
  };
}
function formation(acad, i) {
  const rank = Math.floor(i / 6), file = i % 6;
  if (acad === 'college') return { x: 600 + file * 6, z: -112 + rank * 2.2, yaw: 0 };
  return { x: NAVAL.gx - 15 + file * 6, z: -134 + rank * 2.2, yaw: 0 };
}
function clearLive(G) {
  for (const a of ['college', 'naval']) { for (const n of LIVE[a]) { undress(n); try { G.cast.remove(n); } catch (e) { /* */ } } LIVE[a] = []; }
  LIVE.key = '';
}
function spawnLive(G, acad, phase) {
  if (phase === 'prep' && acad === 'naval') return;   // the Naval Academy keeps evening prep in its quarters
  let roll = rosterOf(G, acad).slice(0, 24);
  if (phase === 'colours' || phase === 'parade') {
    const vets = serviceOf(G).students.filter((x) => x.acad === acad && (x.status === 'veteran' || x.status === 'deployed') && x.ribbons.length).slice(0, 6);
    roll = [...roll.slice(0, 24 - vets.length), ...vets];
  }
  const pews = chapelSeats(G, acad, phase) || hallSeats(G, acad, phase, roll), sch = scheduleAt(G);
  roll.forEach((st, i) => {
    let p; const seat = pews?.[i] || null;
    if (seat) p = { x: seat.x, z: seat.z, yaw: seat.yaw };
    else if (phase === 'liberty') { const t = TOWN[(i * 3 + (acad === 'naval' ? 1 : 0)) % TOWN.length]; p = { x: t[0] + ((i % 3) - 1) * 1.1, z: t[1] + (Math.floor(i / 8) - 1) * 0.9, yaw: Math.PI }; }
    else if (phase === 'colours' || phase === 'parade') p = formation(acad, i);
    else p = campusSpots(acad, phase, i);
    // the order of dress of the hour (dressorder.js): greatcoats for a parade in the wet, where they are issued
    // (in the chapel: full dress whatever the weather outside, and caps off)
    const wet = !seat && (G.sky?.w?.rain || 0) > 0.2, coats = acad === 'naval' || !!G.career.s.college?.coats;
    let order = DO.orderFor(phase, { wet, coats });
    // on the assault course itself: PT kit, not drill order (one runs the walls and the ditch in vest and shorts)
    { const K = COLLEGE.course; if (acad !== 'naval' && phase === 'drill' && K && p && p.x >= K.x0 && p.x <= K.x1 && p.z >= K.z0 && p.z <= K.z1) order = 'pt'; }
    const look = DO.cadetLook(acad, st.seed, st.fem, order, { day: G.career.s.day, cap: !seat && phase !== 'lecture' && phase !== 'mess' });
    let n;
    try { n = G.cast.spawn({ id: 'acadsvc:' + st.id, name: st.name, title: (acad === 'naval' ? 'Midshipman, Naval Academy' : 'Cadet, Military College') + ', year ' + st.year + (acad === 'college' ? ', ' + houseOf(st) + ' House' : ''), role: 'public', seed: st.seed, look, party: 'IND', x: p.x, y: phase === 'liberty' ? 0.15 : 0.05, z: p.z, tie: 0x1a1a1a }); } catch (e) { console.warn('acad spawn', e); return; }
    n.acadService = st.id; n.keepDoing = true; n.call = (acad === 'naval' ? 'Midshipman ' : 'Cadet ') + st.name.split(' ').slice(-1)[0];
    n.doing = sch.label + (seat && phase === 'mess' ? ', at the ' + houseOf(st) + ' House table' : '') + (seat?.hall && phase === 'lecture' ? ', in ' + seat.hall + ' of ' + (seat.hallWhere || 'the Command Building') : ''); n.script = seat ? { type: 'seat', key: 'acadsvc:' + st.id + ':' + phase, seat } : { type: 'spot', key: 'acadsvc:' + st.id + ':' + phase, x: p.x, y: n.pos.y, z: p.z, yaw: p.yaw }; n.placeAt(n.script);
    n.dressOrder = order;
    if (phase === 'pt') { n.state = 'drill'; n.drill = ptRun(acad === 'college' ? COLLEGE.sq : NAVAL.sq, i); n.noTalk = true; }
    if (acad === 'naval' && phase === 'lecture' && seat?.classRoom) { n._classRoom = seat.classRoom; n._classRole = 'pupil'; }
    LIVE[acad].push(n);
  });
  if (acad === 'naval' && phase === 'lecture') { try { spawnNavalInstructors(G); } catch (e) { console.warn('naval instructors', e); } }
  if (acad === 'college' && phase === 'chapel') spawnChaplain(G);
  if (acad === 'college') { try { spawnHallStaff(G, phase); } catch (e) { console.warn('college staff', e); } }
}
// at meals in the mess hall (world/collegehalls.js) each cadet takes the next free place at their own house's table,
// the tables filled from the high table's end; at evening prep the Library's long tables fill first, then the desks
function hallSeats(G, acad, phase, roll) {
  if (acad === 'naval') return phase === 'lecture' ? navalLectureSeats(G, roll) : null;
  if (acad !== 'college') return null;
  if (phase === 'mess') {
    const T = G.city?.collegeMess?.tables; if (!T?.length) return null;
    const free = T.map((t) => t.filter((s) => !s.taken)), used = [0, 0, 0, 0];
    return roll.map((st) => { const h = houseIndex(st); return free[h]?.[used[h]++] || null; });
  }
  if (phase === 'prep') { const S = G.city?.collegeLibrary?.seats; return S?.length ? S.filter((s) => !s.taken) : null; }
  if (phase === 'lecture') return lectureSeats(roll);
  return null;
}
// at lectures the cadets fill the School Halls of the Command Building (world/collegeoffice.js) by seniority: the most
// junior in the Constitutional & History Hall, then Engineering & Artillery, the Strategy Hall, and the most senior in
// the senior Strategy Hall, an even share in each, so that no instructor lectures to an empty hall while another
// overflows. Seniority is the class year as the Registrar counts it (game/academylife.js), then the order of enrolment.
export const YEAR_HALL = { 1: 'const', 2: 'eng', 3: 'strategy', 4: 'strategy2' };
export const classYearOf = (st) => (st?.year >= 3 ? 4 : st?.year === 2 ? 2 + ((st.k | 0) % 2) : 1);
// the class year most of a School Hall's cadets are in at lectures: the same even split by seniority as lectureSeats
export function hallClassYear(G, key) {
  const halls = ['const', 'eng', 'strategy', 'strategy2'], h = halls.indexOf(key);
  let roll = []; try { roll = rosterOf(G, 'college').slice(0, 24); } catch (e) { return 0; }
  if (h < 0 || !roll.length) return 0;
  const ys = roll.map((st) => ({ y: classYearOf(st), k: st?.k | 0 })).sort((a, b) => a.y - b.y || a.k - b.k).map((x) => x.y);
  const per = Math.ceil(ys.length / halls.length), mine = ys.slice(h * per, (h + 1) * per);
  if (!mine.length) return 0;
  const n = {}; for (const y of mine) n[y] = (n[y] || 0) + 1;
  return +Object.keys(n).sort((a, b) => n[b] - n[a] || a - b)[0];
}
// at the Naval Academy the midshipmen go into the two lecture halls of the Academic Hall (world/navalcampus.js): the
// junior classes to Seamanship, west, and the senior to Engineering, east, an even share in each
function navalLectureSeats(G, roll) {
  const NH = G.city?.navalCampusHalls || {}, halls = [['ahw', 'the Seamanship Lecture Hall'], ['ahe', 'the Engineering Lecture Hall']].filter(([k]) => NH[k]?.seats?.length);
  if (!halls.length) return null;
  const free = halls.map(([k, nm]) => NH[k].seats.filter((q) => !q.taken).map((q) => { q.hall = nm; q.hallWhere = 'the Academic Hall'; q.classRoom ||= 'na:' + k; return q; }));
  const ranked = roll.map((st, i) => ({ i, y: classYearOf(st), k: st?.k | 0 })).sort((a, b) => a.y - b.y || a.k - b.k);
  const per = Math.max(1, Math.ceil(roll.length / halls.length)), out = roll.map(() => null);
  ranked.forEach((r, j) => { const h0 = Math.min(halls.length - 1, Math.floor(j / per)); for (let t = 0; t < halls.length; t++) { const f = free[(h0 + t) % halls.length]; if (f.length) { out[r.i] = f.shift(); break; } } });
  return out;
}
function lectureSeats(roll) {
  const free = {};
  for (const H of CMD_HALLS) { free[H.key] = (H.seats || []).filter((q) => !q.taken); for (const q of free[H.key]) q.hall = H.key === 'strategy2' ? 'the Military Intelligence Hall' : 'the ' + H.name; }
  const halls = ['const', 'eng', 'strategy', 'strategy2'].filter((k) => free[k]?.length);
  if (!halls.length) return null;
  const ranked = roll.map((st, i) => ({ i, y: classYearOf(st), k: st?.k | 0 })).sort((a, b) => a.y - b.y || a.k - b.k);
  const per = Math.max(1, Math.ceil(roll.length / halls.length)), out = roll.map(() => null);
  ranked.forEach((r, j) => {
    const h0 = Math.min(halls.length - 1, Math.floor(j / per));
    for (let t = 0; t < halls.length; t++) { const f = free[halls[(h0 + t) % halls.length]]; if (f.length) { out[r.i] = f.shift(); break; } }
  });
  return out;
}
// Sunday chapel at the College (world/collegechapel.js): the cadets in the pews, filled from the front and from the
// aisle outward, a place either side by turns; without the chapel, the old places outside the barracks
function chapelSeats(G, acad, phase) {
  if (acad !== 'college' || phase !== 'chapel') return null;
  const seats = G.city?.collegeChapel?.seats;
  return seats?.length ? seats.filter((s) => !s.taken) : null;
}
// the chaplain takes the service at the lectern: a named citizen of the world roster, chosen the first Sunday and the
// College's chaplain from then on, in an officer's full dress with no sword. If the chaplain is about elsewhere in the
// world that morning, another citizen reads the service in their place.
// an instructor at the lectern of each lecture hall of the Naval Academy's Academic Hall: named citizens on the staff
// roll (NAVAL_HALL_POSTS), in the Navy's service dress, and the man or woman any visitor who sits in is taught by
function spawnNavalInstructors(G) {
  const S = staffRoll(G), NH = G.city?.navalCampusHalls || {};
  const busy = new Set([G.seed?.you?.name, ...(G.cast.list || []).map((q) => q.name)].filter(Boolean));
  for (const [k, P] of Object.entries(NAVAL_HALL_POSTS)) {
    const h = NH[k], lec = h?.lectern; if (!lec) continue;
    const who = onDuty(G, 'na:' + k, S.navalHalls?.[k], busy, P); if (!who) continue;
    const c = who.c, seed = hashStr('cit:' + c.name) % 100000, fem = Array.isArray(c.look) ? !!c.look[6] : false;
    const front = h.front || 'w', off = { w: [0.75, 0], e: [-0.75, 0], n: [0, 0.75], s: [0, -0.75] }[front] || [0, 0], yaw = { w: Math.PI / 2, e: -Math.PI / 2, n: 0, s: Math.PI }[front] || 0;
    const x = lec.x + off[0], z = lec.z + off[1];
    const look = DO.staffLook('naval', seed, fem, 'service', { base: Array.isArray(c.look) ? cadetFields(c.look, UNIFORMS.naval) : null, years: c.age, rank: P.grade, cap: false });
    let n; try { n = G.cast.spawn({ id: 'acadsvc:na:' + k, name: c.name, title: who.standIn ? P.title.replace(/^Instructor/, 'Instructor (standing in)') : P.title, role: 'public', seed, look, party: c.party || 'IND', x, y: 0.42, z }); } catch (e) { continue; }
    if (!n) continue;
    busy.add(c.name); n.keepDoing = true;
    n.call = P.rank + ' ' + surnameOf(c.name); n.doing = 'teaching midshipmen in the ' + (k === 'ahw' ? 'Seamanship' : 'Engineering') + ' Lecture Hall' + (who.standIn && who.for ? ', standing in for ' + who.for : '');
    n._classRoom = 'na:' + k; n._classRole = 'instr';
    n.script = { type: 'spot', key: 'acadsvc:na:' + k, x, y: 0.42, z, yaw }; n.placeAt(n.script);
    n.dressOrder = 'service';
    LIVE.naval.push(n);
  }
}
function spawnChaplain(G) {
  const L = G.city?.collegeChapel?.lectern; if (!L || !G.cast) return;
  const A = serviceOf(G);
  try { ensureWorldCitizens(G); } catch (e) { /* the roster as it stands */ }
  const npcs = G.seed?.npcs || [], busy = new Set([G.seed?.you?.name, ...(G.cast.list || []).map((q) => q.name)].filter(Boolean));
  let c = A.chaplain ? npcs.find((x) => x?.name === A.chaplain) : null;
  if (!c || busy.has(c.name)) {
    c = pickCitizens(npcs.filter((x) => x?.citizen && Number.isFinite(x.age) && x.age >= 35), 1, { key: 'college:chaplain', exclude: busy })[0];
    if (!c) return;
    if (!A.chaplain) A.chaplain = c.name;
  }
  const fem = Array.isArray(c.look) ? !!c.look[6] : false, seed = hashStr('cit:' + c.name) % 100000;
  const base = Array.isArray(c.look) ? cadetFields(c.look, UNIFORMS.college) : null;
  const look = DO.staffLook('college', seed, fem, 'full', { base, years: c.age, rank: 2, cap: false });
  let n;
  try { n = G.cast.spawn({ id: 'acadsvc:chaplain', name: c.name, title: 'Chaplain to the Military College', role: 'public', seed, look, party: c.party || 'IND', x: L.x, y: L.y, z: L.z, tie: 0x1a1a1a }); } catch (e) { console.warn('chaplain', e); return; }
  if (!n) return;
  n.call = 'Chaplain ' + c.name.split(' ').slice(-1)[0];
  n.doing = 'taking the service in the College chapel'; n.keepDoing = true;
  n.script = { type: 'spot', key: 'acadsvc:chaplain:chapel', x: L.x, y: L.y, z: L.z, yaw: L.yaw }; n.placeAt(n.script);
  n.dressOrder = 'full';
  LIVE.college.push(n);
}

// ------------------------------------------------------------------ the College's staff: the mess, the Library, the orderly officer
// The mess steward, the librarian and six officers of the College (who take the duty of orderly officer by turns, a day
// each, and dine at the high table and sit over evening prep that day) are named citizens of the world roster, chosen
// once and kept on in the service's record. If one of them is about elsewhere in the world when they are wanted, another
// citizen stands in for them.
const OFFICERS = 6;
const surnameOf = (nm) => String(nm || '').split(' ').slice(-1)[0];
const citizenNamed = (G, name) => (name ? (G.seed?.npcs || []).find((x) => x?.name === name) : null) || null;
const adultsOf = (G, lo, hi) => (G.seed?.npcs || []).filter((x) => x?.citizen && Number.isFinite(x.age) && x.age >= lo && x.age <= hi);
function staffRoll(G) {
  const A = serviceOf(G), S = (A.staff ||= {});
  if (!S.halls || typeof S.halls !== 'object') S.halls = {};
  if (!S.navalHalls || typeof S.navalHalls !== 'object') S.navalHalls = {};
  if (S.steward && S.librarian && S.officers?.length && HALL_KEYS.every((k) => S.halls[k]) && S.flagLt && S.adjutant && S.navalHalls.ahw && S.navalHalls.ahe) return S;
  try { ensureWorldCitizens(G); } catch (e) { /* the roster as it stands */ }
  const taken = new Set([G.seed?.you?.name, A.chaplain, S.steward, S.librarian, ...(S.officers || []), ...Object.values(S.halls), S.flagLt, S.adjutant, ...Object.values(S.navalHalls)].filter(Boolean));
  const one = (key, P) => { const c = pickFit(G, P, key, taken); if (c) taken.add(c.name); return c?.name || null; };
  if (!S.steward) S.steward = one('college:steward', POSTS.steward);
  if (!S.librarian) S.librarian = one('college:librarian', POSTS.librarian);
  if (!S.officers?.length) { S.officers = pickCitizens(adultsOf(G, 27, 55), OFFICERS, { key: 'college:officers', exclude: taken }).map((c) => c.name); for (const nm of S.officers) taken.add(nm); }
  // later posts are filled after the first ones, so a roll already made keeps everyone on it
  for (const k of HALL_KEYS) if (!S.halls[k]) S.halls[k] = one('college:hall:' + k, HALL_POSTS[k]);
  if (!S.flagLt) S.flagLt = one('naval:flaglt', POSTS.flag);
  if (!S.adjutant) S.adjutant = one('college:adjutant', POSTS.adjutant);
  for (const k of Object.keys(NAVAL_HALL_POSTS)) if (!S.navalHalls[k]) S.navalHalls[k] = one('naval:hall:' + k, NAVAL_HALL_POSTS[k]);
  return S;
}
// a citizen for a civilian post, from those whose own trade fits it when there are any (a baker or a shopkeeper for the
// mess, a teacher, a bookkeeper, a clerk or a printer for the Library), otherwise from any of the right age
function pickFit(G, P, key, exclude) {
  const pool = adultsOf(G, P.lo, P.hi), fit = P.trades ? pool.filter((x) => P.trades.includes(x.role)) : [];
  return (fit.length && pickCitizens(fit, 1, { key, exclude })[0]) || pickCitizens(pool, 1, { key, exclude })[0] || null;
}
// the orderly officer of the day, by the roster
export function orderlyOfficer(G, day = G.career.s.day) { const O = staffRoll(G).officers || []; return O.length ? O[((day % O.length) + O.length) % O.length] : null; }
// the person who takes a post now: its holder, or a citizen standing in for them if they are about elsewhere
function onDuty(G, post, name, busy, P = POSTS[post]) {
  const c = citizenNamed(G, name);
  if (c && !busy.has(c.name)) return { c, standIn: false };
  const sub = pickFit(G, P, 'college:' + post + ':' + G.career.s.day, new Set([...busy, ...staffNames(G)]));
  return sub ? { c: sub, standIn: true, for: name } : null;
}
const staffNames = (G) => { const A = serviceOf(G), S = A.staff || {}; return [A.chaplain, S.steward, S.librarian, ...(S.officers || []), ...Object.values(S.halls || {}), S.flagLt, S.adjutant, ...Object.values(S.navalHalls || {})].filter(Boolean); };
// The Command Building's School Halls each have an instructor of their own, an officer of the College; the duty desk in
// the Commander-in-Chief's anteroom is kept by the orderly officer of the day; and the Supreme Admiral's office at the
// Naval Academy's Admiralty has its flag lieutenant. All of them are named citizens of the world roster, chosen once and
// kept on the service's record like the rest of the staff. An instructor is chosen, when there are any, from the
// citizens whose own trade suits the hall: an engineer's trade for Engineering & Artillery, the law, the press or the
// schoolroom for Constitutional & History.
export const HALL_KEYS = ['strategy', 'eng', 'const', 'strategy2'];
export const HALL_POSTS = {
  strategy: { title: 'Instructor in Strategy and Tactics', rank: 'Major', grade: 2, lo: 32, hi: 58 },
  eng: { title: 'Instructor in Engineering and Artillery', rank: 'Captain', grade: 1, lo: 30, hi: 58, trades: ['Mason', 'Millwright', 'Machinist', 'Shipwright', 'Carpenter'] },
  const: { title: 'Instructor in Constitutional History', rank: 'Captain', grade: 1, lo: 30, hi: 62, trades: ['Lawyer', 'Teacher', 'Journalist'] },
  strategy2: { title: 'Instructor in Military Intelligence', rank: 'Major', grade: 2, lo: 40, hi: 62 },
};
// who keeps a post at the Command Building or the Admiralty now, for the buildings' own spawners (game/collegeoffice.js,
// game/navaloffice.js): { c: the citizen, holder: the post's own holder, standIn, post: its title, rank and grade }.
// busy: the names already out in the world, so that nobody is in two places at once.
export function staffFor(G, post, busy = new Set()) {
  const S = staffRoll(G);
  let holder, P;
  if (post === 'duty') { holder = orderlyOfficer(G); P = { ...POSTS.orderly, rank: 'Captain', grade: 1 }; }
  else if (post === 'flag') { holder = S.flagLt; P = POSTS.flag; }
  else if (HALL_POSTS[post]) { holder = S.halls[post]; P = HALL_POSTS[post]; }
  else return null;
  const who = onDuty(G, post, holder, busy, P);
  return who ? { c: who.c, holder, standIn: who.standIn, post: P } : null;
}
// a member of staff in their service's dress, on their own face and figure: the College's for its officers, the Navy's
// for the flag lieutenant
export function staffLookFor(post, c, seed) {
  const fem = Array.isArray(c.look) ? !!c.look[6] : false, acad = post === 'flag' ? 'naval' : 'college';
  const grade = post === 'flag' ? 1 : HALL_POSTS[post]?.grade ?? 1;
  return DO.staffLook(acad, seed, fem, 'service', { base: Array.isArray(c.look) ? cadetFields(c.look, UNIFORMS[acad]) : null, years: c.age, rank: grade, cap: false });
}
// a steward's white mess jacket over dark trousers, a white shirt and a black tie, on the citizen's own face and figure
function messJacket(c, seed) {
  const L = Array.isArray(c.look) ? c.look.slice() : randomLook(seed);
  L[1] = 0xf1eee6; L[2] = 0xfbfbf8; L[20] = 0x17171b; L[29] = 0; L[22] = 0; L[25] = null; L[26] = null; L[27] = 0; L[28] = null; L[30] = 0; L[32] = []; L[33] = 0; L[34] = 0;
  if (L[6]) L[19] = 2; else L[11] = 1;
  return L;
}
function staffLookOf(post, c, seed) {
  const fem = Array.isArray(c.look) ? !!c.look[6] : false;
  if (post === 'orderly') return DO.staffLook('college', seed, fem, 'service', { base: Array.isArray(c.look) ? cadetFields(c.look, UNIFORMS.college) : null, years: c.age, rank: 1, cap: false });
  if (post === 'steward') return messJacket(c, seed);
  if (post === 'adjutant') return DO.staffLook('college', seed, fem, 'service', { base: Array.isArray(c.look) ? cadetFields(c.look, UNIFORMS.college) : null, years: c.age, rank: 2, cap: false });
  return Array.isArray(c.look) ? c.look.slice() : randomLook(seed);   // the librarian, in their own clothes
}
const POSTS = {
  steward: { title: 'Mess Steward of the Military College', doing: 'serving at the servery in the Cadets\u2019 Mess', lo: 30, hi: 64, trades: ['Baker', 'Shopkeeper'] },
  orderly: { title: 'Orderly Officer of the Military College', lo: 27, hi: 55 },
  librarian: { title: 'Librarian of the Military College', doing: 'at the issue desk in the College Library', lo: 30, hi: 65, trades: ['Teacher', 'Bookkeeper', 'Clerk', 'Printer'] },
  flag: { title: 'Flag Lieutenant to the Supreme Admiral, the Naval Academy', rank: 'Lieutenant', grade: 1, lo: 24, hi: 38 },
  adjutant: { title: 'Adjutant of the Military College', doing: 'at the desk in the Adjutant\u2019s Office, on the business of the College', rank: 'Major', grade: 2, lo: 32, hi: 58, trades: ['Clerk', 'Bookkeeper', 'Lawyer'] },
};
// the two lecture halls of the Naval Academy's Academic Hall, each with an instructor of the Navy's own
export const NAVAL_HALL_POSTS = {
  ahw: { title: 'Instructor in Seamanship, the Naval Academy', rank: 'Lieutenant Commander', grade: 2, lo: 30, hi: 58, trades: ['Shipwright', 'Fisherman', 'Sailor', 'Boatman'] },
  ahe: { title: 'Instructor in Marine Engineering, the Naval Academy', rank: 'Engineer Commander', grade: 2, lo: 30, hi: 60, trades: ['Machinist', 'Millwright', 'Shipwright', 'Smith'] },
};
function spawnHallStaff(G, phase) {
  if (!G.cast) return;
  const S = staffRoll(G), M = G.city?.collegeMess, Lb = G.city?.collegeLibrary, dt = dateOf(G.career.s.day);
  const busy = new Set([G.seed?.you?.name, ...(G.cast.list || []).map((q) => q.name)].filter(Boolean));
  const put = (post, holder, at, doing) => {
    const P = POSTS[post], who = onDuty(G, post, holder, busy); if (!who) return;
    const c = who.c, seed = hashStr('cit:' + c.name) % 100000, x = at.seat?.x ?? at.x, z = at.seat?.z ?? at.z, y = at.seat ? at.seat.y : at.y;
    let n;
    try { n = G.cast.spawn({ id: 'acadsvc:' + post, name: c.name, title: who.standIn ? P.title.replace(/^(\S+ ?\S*) of/, '$1 (standing in) of') : P.title, role: 'public', seed, look: staffLookOf(post, c, seed), party: c.party || 'IND', x, y, z, tie: 0x1a1a1a }); } catch (e) { console.warn('college staff ' + post, e); return; }
    if (!n) return;
    busy.add(c.name); n.keepDoing = true;
    n.call = post === 'orderly' ? 'Captain ' + surnameOf(c.name) : post === 'adjutant' ? 'Major ' + surnameOf(c.name) : c.name;
    n.doing = (doing || P.doing) + (who.standIn && who.for ? ', standing in for ' + who.for : '');
    n.script = at.seat ? { type: 'seat', key: 'acadsvc:' + post + ':' + phase, seat: at.seat } : { type: 'spot', key: 'acadsvc:' + post + ':' + phase, x, y, z, yaw: at.yaw };
    n.placeAt(n.script);
    if (post === 'orderly' || post === 'adjutant') n.dressOrder = 'service';
    if (post === 'adjutant') n.college = 'adjutant';   // game/college.js talk(): the Adjutant's own business
    LIVE.college.push(n);
  };
  if (phase === 'mess' && M) {
    if (M.steward) put('steward', S.steward, M.steward);
    const seat = (M.high || []).find((q) => !q.taken);
    if (seat) put('orderly', orderlyOfficer(G), { seat }, 'dining at the high table as orderly officer of the day');
  }
  if (phase === 'prep' && Lb?.duty) put('orderly', orderlyOfficer(G), Lb.duty, 'taking evening prep in the Library as orderly officer of the day');
  // the Library keeps the College's working hours: open through the working day and for evening prep; shut on Sundays and
  // holy days, at meals, and on the free evenings (Friday and Saturday)
  const hr = scheduleAt(G).h;
  // the Adjutant keeps office hours at the Command Building: through lectures, drill and parade, and into the late
  // afternoon; not on Sundays or holy days
  { const adj = G.city?.collegeCommandBuilding?.adjSeat;
    if (adj && adj.taken !== 'you' && !dt.holiday && dt.weekday !== 'Sunday' && (['lecture', 'drill', 'parade'].includes(phase) || (phase === 'liberty' && hr < 17.5))) put('adjutant', S.adjutant, { seat: adj }); }
  if (Lb?.desk && !dt.holiday && dt.weekday !== 'Sunday' && (['lecture', 'drill', 'parade', 'prep'].includes(phase) || (phase === 'liberty' && hr < 18))) put('librarian', S.librarian, Lb.desk);
}

// ------------------------------------------------------------------ the daily orders and the bill of fare
// The board by the mess door is painted each morning from the day's own timetable (scheduleAt), so what it says is
// what the cadets do; the fare is the mess's weekly round, names only.
const FARE = {
  Monday: ['Porridge, boiled eggs, toast and marmalade', 'Mutton broth; roast mutton, potatoes and greens; rice pudding', 'Cold meats, cheese and pickles; bread and butter'],
  Tuesday: ['Porridge, bacon and fried bread', 'Pea soup; beef stew and dumplings; treacle sponge', 'Toasted cheese; stewed apples'],
  Wednesday: ['Porridge, kippers and toast', 'Tomato soup; roast pork, apple sauce and potatoes; bread-and-butter pudding', 'Shepherd\u2019s pie; stewed plums'],
  Thursday: ['Porridge, sausages and eggs', 'Vegetable soup; steak and kidney pie, carrots and mash; jam roly-poly', 'Fish cakes and parsley sauce'],
  Friday: ['Porridge, boiled eggs and toast', 'Fish soup; baked cod, parsley sauce and potatoes; semolina and jam', 'Macaroni cheese; baked apples'],
  Saturday: ['Porridge, bacon and eggs', 'Oxtail soup; roast chicken, bread sauce and potatoes; fruit tart', 'Sandwiches, cake and tea'],
  Sunday: ['Porridge, eggs, bacon and fried bread', 'Roast beef, roast potatoes and greens; trifle', 'Cold ham, salad and bread'],
};
const BOARD_LINE = { pt: 'Physical training on the square', colours: 'Morning colours', lecture: 'Lectures', chapel: 'Divine service in the Chapel', parade: 'The evening parade', prep: 'Evening prep in the Library' };
function boardLine(sch) {
  if (sch.k === 'mess') return sch.h < 9 ? 'Breakfast in the mess' : sch.h < 15 ? 'Dinner in the mess' : 'Supper in the mess';
  if (sch.k === 'drill') return sch.sat ? 'Saturday drill: the square and the ranges' : 'Drill on the ranges and the assault course';
  if (sch.k === 'liberty') return !sch.sat && !sch.sun && sch.h < 18 ? 'Walking out' : 'Liberty in town';
  if (sch.k === 'quarters') return 'Back in quarters; lights out at ten';
  return BOARD_LINE[sch.k] || sch.label;
}
const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0');
export function dailyOrders(G) {
  const dt = dateOf(G.career.s.day), rows = [];
  let prev = null;
  for (let m = 360; m < 1440; m += 5) {
    const sch = scheduleAt(G, m), line = boardLine(sch);
    if (line === prev) continue;
    prev = line;
    const order = sch.k === 'quarters' ? '' : (DO.ORDERS[DO.orderFor(sch.k)]?.name || '');
    rows.push([hhmm(m), line, order]);
    if (sch.k === 'quarters') break;
  }
  const f = FARE[dt.weekday] || FARE.Monday, duty = orderlyOfficer(G);
  return { title: 'DAILY ORDERS', date: dt.text + (dt.holiday ? ' \u00b7 ' + dt.holiday : ''), duty: duty ? 'Orderly officer of the day: Captain ' + duty : '', rows, fare: [['Breakfast', f[0]], ['Dinner', f[1]], ['Supper', f[2]]] };
}
function paintOrders(G) {
  const b = G.city?.collegeMess?.board; if (!b || b.day === G.career.s.day) return;
  b.day = G.career.s.day;
  try { b.paint(dailyOrders(G)); } catch (e) { console.warn('daily orders', e); }
}
// the Adjutant at the desk in the Command Building: the business of the College, every answer from its own records (the
// day's orders, the Registrar's roll in game/academylife.js, the staff roll above); and a free conversation after
export async function adjutantScene(G, n) {
  const AL = await import('./academylife.js');
  const S = staffRoll(G), sch = scheduleAt(G), dt = dateOf(G.career.s.day), sur = surnameOf;
  let line = '\u201cGood ' + (sch.h < 12 ? 'morning' : 'afternoon') + '. The College is ' + sch.label + '. What can I do for you?\u201d';
  try {
    for (let g = 0; g < 10; g++) {
      const ch = [
        { t: 'The day\u2019s orders', d: 'The timetable, the order of dress and the bill of fare', k: 'orders' },
        { t: 'The state of the corps', d: 'The roll by class, honours and probation, from the Registrar', k: 'corps' },
        { t: 'Who is on duty today', d: 'The orderly officer, the instructors and the College staff', k: 'staff' },
        { t: 'Speak freely with the Adjutant', k: 'talk' },
        { t: 'Thank you, Major', k: 'bye' }];
      const r = await G.ui.say({ name: n.name, role: n.title, line, choices: ch });
      const k = ch[r]?.k; if (!k || k === 'bye') break;
      if (k === 'talk') { G.ui.endTalk?.(); const { talkTo } = await import('./talk.js'); return talkTo(G, n); }
      if (k === 'orders') { G.ui.endTalk?.(); await ordersSheet(G); line = '\u201cThe orders stand as posted by the mess door. Anything else?\u201d'; continue; }
      if (k === 'staff') {
        const ins = HALL_KEYS.map((h) => S.halls[h] && HALL_POSTS[h].rank + ' ' + S.halls[h] + ' (' + HALL_POSTS[h].title.replace(/^Instructor (in |to )?/, '').toLowerCase() + ')').filter(Boolean);
        const duty = orderlyOfficer(G);
        line = '\u201c' + (duty ? 'Captain ' + duty + ' is orderly officer today: the high table at meals' + (dt.weekday !== 'Friday' && dt.weekday !== 'Saturday' ? ' and evening prep in the Library' : '') + '. ' : '') + 'In the School Halls: ' + ins.join('; ') + '. ' + (S.steward ? S.steward + ' keeps the mess, ' : '') + (S.librarian ? S.librarian + ' the Library.' : '') + '\u201d';
        continue;
      }
      if (k === 'corps') {
        let ros = []; try { ros = AL.roster(G, 'military_college').filter((x) => x && x.id !== 'you'); } catch (e) { /* */ }
        if (!ros.length) { line = '\u201cThe Registrar has not sent the roll up today. Ask me again later.\u201d'; continue; }
        const byY = [1, 2, 3, 4].map((y) => ros.filter((x) => x.classYear === y).length), hon = ros.filter((x) => x.standing === 'Honors'), pro = ros.filter((x) => x.standing === 'Probation');
        const top = ros.slice().sort((a, b) => b.gpa - a.gpa)[0];
        line = '\u201c' + ros.length + ' cadets on the roll: ' + byY.map((c, i) => c + ' in ' + ['the first', 'the second', 'the third', 'the fourth'][i] + ' year').join(', ') + '. ' + (hon.length ? hon.length + ' on the honours list' : 'Nobody on the honours list yet') + (top ? '; Cadet ' + sur(top.name) + ' heads the College on ' + top.gpa.toFixed(2) : '') + '. ' + (pro.length ? pro.length + ' on probation: ' + pro.slice(0, 4).map((x) => 'Cadet ' + sur(x.name) + ' (' + x.gpa.toFixed(2) + ')').join(', ') + (pro.length > 4 ? ' and others' : '') + '. Their instructors report on them each week.' : 'Nobody is on probation this term.') + '\u201d';
        continue;
      }
    }
  } catch (e) { console.warn('adjutant', e); }
  G.ui.endTalk?.();
}
function ordersSheet(G) {
  const o = dailyOrders(G), S = staffRoll(G), sch = scheduleAt(G);
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, 'The Military College \u00b7 the Cadets\u2019 Mess'), el('h2', null, 'Daily orders'));
    doc.append(el('p', null, o.date + '. ' + (o.duty ? o.duty + '.' : '')), el('p', null, 'Now: ' + sch.label + '.'));
    const t = el('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '14px' } });
    for (const [tm, what, dress] of o.rows) t.append(el('tr', null, el('td', { style: { padding: '2px 8px 2px 0', whiteSpace: 'nowrap' } }, tm), el('td', null, what), el('td', { style: { fontStyle: 'italic', opacity: '0.8' } }, dress)));
    doc.append(t, el('h3', null, 'Bill of fare'));
    const ul = el('ul'); for (const [meal, dish] of o.fare) ul.append(el('li', null, meal + ': ' + dish)); doc.append(ul);
    doc.append(el('h3', null, 'The houses'), el('p', null, 'Cadets are entered in the four houses of the College by turns as they come on the roll: ' + HOUSES.map((h) => h.n).join(', ') + '. Each house has its own block door in the barracks and its own table in the mess.'));
    const who = [S.steward && 'Mess steward: ' + S.steward, S.librarian && 'Librarian: ' + S.librarian].filter(Boolean);
    if (who.length) doc.append(el('p', null, who.join(' \u00b7 ') + '.'));
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}

// ------------------------------------------------------------------ dress: ribbon dress and ceremonial cutlasses, attached to the body
const matCache = {};
const mat = (c, metal = 0.2) => (matCache[c + ':' + metal] ||= new THREE.MeshStandardMaterial({ color: c, roughness: metal > 0.5 ? 0.3 : 0.7, metalness: metal }));
function cutlass() {
  const g = new THREE.Group();
  for (let k = 0; k < 7; k++) { const a = k * 0.07; const seg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.03), mat(0xd8dde2, 0.9)); seg.position.set(0, -0.1 - k * 0.095, Math.sin(a) * k * 0.03); seg.rotation.x = -a; g.add(seg); }
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI), mat(0xc9a45c, 0.9)); guard.rotation.y = Math.PI / 2; guard.position.y = -0.02; g.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.1, 8), mat(0x2a1d12)); grip.position.y = 0.05; g.add(grip);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), mat(0xc9a45c, 0.9)); pommel.position.y = 0.11; g.add(pommel);
  return g;
}
function ribbonBar(ids) {
  const g = new THREE.Group();
  ids.slice(0, 6).forEach((id, i) => { const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.011, 0.006), mat(ribbonCol(id))); r.position.set((i % 3) * 0.032, -Math.floor(i / 3) * 0.013, 0); g.add(r); });
  return g;
}
function undress(n) { if (n._svcDress) { for (const o of n._svcDress.objs) o.parent?.remove(o); n._svcDress = null; } }
function dress(G, n, ceremonial) {
  const st = serviceOf(G).students.find((x) => x.id === n.acadService); if (!st) return;
  const rig = n.rig; if (!rig?.bones) return;
  const worn = rig.look?.service || null;
  const own = st.acad === 'naval' ? 'navy' : st.acad === 'air' ? 'air' : 'army';
  const matches = !worn || worn === own || (own === 'navy' && worn === 'marine');
  const key = ceremonial + ':' + st.ribbons.length + ':' + rig.bones.chest.id + ':' + worn;
  if (n._svcDress?.key === key) return;
  undress(n);
  const objs = [];
  if (matches && st.ribbons.length && n.dressOrder !== 'drill' && n.dressOrder !== 'pt') { const bar = ribbonBar(st.ribbons.map((r) => r.id)); bar.position.set(0.055, 0.13, 0.135); rig.bones.chest.add(bar); objs.push(bar); }
  if (ceremonial && matches) {
    const c = cutlass(); c.position.set(0.0, -0.06, 0.03); c.rotation.x = 0.1; rig.bones.handR.add(c); objs.push(c);
    const sc = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.7, 0.02), mat(0x141414)); sc.position.set(-0.2, -0.3, -0.02); sc.rotation.z = -0.25; rig.bones.hips.add(sc); objs.push(sc);
  }
  n._svcDress = { key, objs, service: worn }; rig._svcOwner = n;
}

// ------------------------------------------------------------------ tick
let _t = -1e9, _started = false;

// ------------------------------------------------------------------ Supreme Command: the Sovereign outranks the Commandant and the Commodore
export function isSovereign(G) { const s = G.career?.s; return !!s && (s.office === 'sov' || !!G.isHead); }
const SOV_DRESS = {
  navy: { name: 'Seven-Star Admiral', dress: 'Navy Dress', coat: 0x101a33 },
  army: { name: 'Seven-Star General', dress: 'Army Dress', coat: 0x2b3026 },
};
function starMesh(r = 0.011) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
  sh.closePath();
  return new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0xf1d27a, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide }));
}
let _sovDress = null;
function clearSovDress() { if (_sovDress) { for (const o of _sovDress.objs) o.parent?.remove(o); _sovDress = null; } }
function applySovDress(G) {
  const A = serviceOf(G), kind = A.sovDress, rig = G.player?.rig;
  // the Supreme Command pieces belong to one service's uniform and never ride on another's, or on civilian clothes
  if (!SOV_DRESS[kind] || !isSovereign(G) || !rig?.bones || rig.look?.service !== kind) { clearSovDress(); return; }
  if (_sovDress && _sovDress.kind === kind && _sovDress.rig === rig) return;
  clearSovDress();
  const objs = [], gold = mat(0xd4af37), D = SOV_DRESS[kind];
  // seven-star shoulder plates / epaulettes
  for (const side of ['L', 'R']) {
    const cl = rig.bones['clav' + side]; if (!cl) continue;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.018, 0.075), new THREE.MeshStandardMaterial({ color: D.coat, roughness: 0.6 }));
    plate.position.set(side === 'L' ? 0.075 : -0.075, 0.035, 0.0); cl.add(plate); objs.push(plate);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.006, 0.066), gold); board.position.set(0, 0.011, 0); plate.add(board);
    for (let i = 0; i < 7; i++) { const st = starMesh(0.0085); st.rotation.x = -Math.PI / 2; const col = i % 4, row = Math.floor(i / 4); st.position.set(-0.045 + col * 0.03, 0.015, row ? 0.016 : -0.012); plate.add(st); }
  }
  // seven gold wrist cuff lines on each sleeve: the admiral's Navy dress only
  for (const side of kind === 'navy' ? ['L', 'R'] : []) {
    const fa = rig.bones['foreArm' + side]; if (!fa) continue;
    for (let i = 0; i < 7; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.0045, 6, 18), gold); ring.rotation.x = Math.PI / 2; ring.position.set(0, -0.15 - i * 0.014, 0); fa.add(ring); objs.push(ring); }
  }
  // the VII Supreme Command Ribbon on the chest
  const ch = rig.bones.chest;
  if (ch) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.006), new THREE.MeshStandardMaterial({ color: 0x4b1d6b, roughness: 0.5 }));
    rib.position.set(-0.055, 0.13, 0.14); ch.add(rib); objs.push(rib);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.007), gold); rib.add(stripe);
    for (let i = 0; i < 3; i++) { const st = starMesh(0.004); st.position.set(-0.018 + i * 0.018, 0, 0.004); if (i === 1) st.position.x = 0.018; rib.add(st); }
  }
  _sovDress = { kind, rig, objs };
}
const SOV_CLOTH_FIELDS = [1, 2, 11, 19, 20, 22, 23, 24, 29, 31, 33, 35, 37, 39];
// Choosing a Sovereign's dress puts on that service's whole uniform, not an overlay on the uniform already worn.
export function selectSovereignDress(G, kind) {
  const A = serviceOf(G), s = G.career?.s;
  const base = s?.look?.length ? s.look : G.seed?.you?.look;
  if (!Array.isArray(base)) { A.sovDress = kind || null; applySovDress(G); return; }
  const current = packedService(base);
  let next = null;
  if (!kind) {
    A.sovDress = null;
    clearSovDress();
    const before = A.sovDressBefore;
    if (before) {
      next = base.slice();
      for (const i of SOV_CLOTH_FIELDS) if (Object.prototype.hasOwnProperty.call(before, i)) {
          const v = before[i];
          if (v == null) {
            if (i === 1 || i === 2) continue;
            if ([11, 29, 31, 33, 35, 37, 22].includes(i)) next[i] = i === 11 ? 1 : 0;
            else next[i] = null;
          } else next[i] = v;
        }
    } else if (current) {
      next = base.slice();
      next[1] = 0x23262b; next[2] = 0xe8e8e2; next[20] = 0x23262b;
      for (const i of [29, 31, 33, 37]) next[i] = 0;
      next[39] = null;
      if (next[22] === 1) { next[22] = 0; next[23] = null; next[24] = null; }
    }
    A.sovDressBefore = null;
  } else if (SOV_DRESS[kind]) {
    A.sovDress = kind;
    if (!current && !A.sovDressBefore) {
      A.sovDressBefore = Object.fromEntries(SOV_CLOTH_FIELDS.map((i) => [i, base[i] ?? null]));
    }
    if (current !== kind) {
      if (kind === 'navy') {
        next = serviceLook(base, 'navy', 3);
        next[29] = 2;   // Navy Officer Dress Blues
      } else {
        next = serviceLook(base, kind, 3);
      }
      next[37] = 0; next[39] = null;
      clearForeignService(next);
    }
  }
  if (next) {
    s.look = next;
    try { G.restyle?.(next); } catch (e) { console.warn('sovereign dress', e); }
  }
  applySovDress(G);
}

function sovereignSheet(G, acad) {
  const A = serviceOf(G), nm = acad === 'naval' ? 'Naval Academy' : 'Military College', head = acad === 'naval' ? 'Commodore' : 'Commandant';
  const who = acad === 'naval' ? 'midshipmen' : 'cadets';
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, nm), el('h2', null, 'Supreme Command'));
    if (!isSovereign(G)) { doc.append(el('p', null, 'Only the Sovereign holds Supreme Command over both academies.')); doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close'))); return; }
    A.sovCommand ||= {}; A.sovOrders ||= [];
    const inCmd = !!A.sovCommand[acad];
    doc.append(el('p', null, 'As Sovereign you outrank the ' + head + ' of the ' + nm + '. You may enter at any hour and act as ' + head + '.' + (inCmd ? ' You have taken command here.' : '')));
    const acts = el('div', { class: 'acts', style: { flexWrap: 'wrap' } });
    const btn = (t, f) => acts.append(el('button', { class: 'btn', onclick: f }, t));
    btn(inCmd ? 'In command as ' + head : 'Take command as ' + head, () => { A.sovCommand[acad] = G.career.s.day; G.career.log?.('The Sovereign took command of the ' + nm + ' as ' + head + '.', 'town'); done('command'); sovereignSheet(G, acad); });
    btn('Inspect the ' + who, () => {
      const live = (LIVE[acad] || []).slice().sort((a, b) => Math.hypot(a.pos.x - G.player.body.pos.x, a.pos.z - G.player.body.pos.z) - Math.hypot(b.pos.x - G.player.body.pos.x, b.pos.z - G.player.body.pos.z)).slice(0, 8);
      const S = serviceOf(G);
      A.sovInspect = live.map((n) => { const st = S.students.find((x) => x.id === n.acadService); return n.name + (st ? ' · ' + (st.status === 'student' ? 'Year ' + st.year : st.status) + ' · ' + (st.ribbons.length ? st.ribbons.map((r) => ribbonName(r.id)).join(', ') : 'no ribbons yet') : ''); });
      if (!A.sovInspect.length) A.sovInspect = S.students.filter((x) => x.acad === acad && x.status === 'student').slice(0, 8).map((st) => st.name + ' · Year ' + st.year + ' · ' + (st.ribbons.length ? st.ribbons.map((r) => ribbonName(r.id)).join(', ') : 'no ribbons yet'));
      done('inspect'); sovereignSheet(G, acad);
    });
    btn('Run the pinning ceremony', () => { A.sovRunning = { acad, kind: 'pin', day: G.career.s.day }; done('run'); import('./ribbonceremony.js').then((m) => m.runCeremony(G, acad, 'pin')).catch((e) => console.warn('ceremony3d', e)); });
    btn('Run the Boot Camp graduation', () => { A.sovRunning = { acad, kind: 'boot', day: G.career.s.day }; done('run'); import('./ribbonceremony.js').then((m) => m.runCeremony(G, acad, 'boot')).catch((e) => console.warn('ceremony3d', e)); });
    doc.append(acts);
    if (A.sovInspect?.length) { doc.append(el('h3', null, 'Inspection')); const ul = el('ul'); for (const l of A.sovInspect) ul.append(el('li', null, l)); doc.append(ul); }
    doc.append(el('h3', null, 'Academy orders'));
    const orders = el('div', { class: 'acts', style: { flexWrap: 'wrap' } });
    for (const o of ['Full dress inspection at colours', 'Extra cutlass drill on the parade square', 'Marksmanship competition this week', 'Liberty in town extended to ten']) orders.append(el('button', { class: 'btn', onclick: () => { A.sovOrders.unshift({ acad, order: o, day: G.career.s.day }); A.sovOrders.length = Math.min(A.sovOrders.length, 20); G.career.log?.('The Sovereign ordered at the ' + nm + ': ' + o + '.', 'town'); done('order'); sovereignSheet(G, acad); } }, o));
    doc.append(orders);
    const mine = A.sovOrders.filter((x) => x.acad === acad).slice(0, 5);
    if (mine.length) { const ul = el('ul'); for (const x of mine) ul.append(el('li', null, 'Day ' + x.day + ': ' + x.order)); doc.append(ul); }
    doc.append(el('h3', null, 'Sovereign Dress Uniform'));
    const dr = el('div', { class: 'acts', style: { flexWrap: 'wrap' } });
    const showing = A.sovDress && G.player?.rig?.look?.service === A.sovDress ? A.sovDress : null;
    for (const k of ['navy', 'army']) dr.append(el('button', { class: 'btn' + (showing === k ? ' primary' : ''), onclick: () => { selectSovereignDress(G, k); done('dress'); sovereignSheet(G, acad); } }, SOV_DRESS[k].name + ' (' + SOV_DRESS[k].dress + ')'));
    dr.append(el('button', { class: 'btn', onclick: () => { selectSovereignDress(G, null); done('dress'); sovereignSheet(G, acad); } }, 'Civilian dress'));
    doc.append(dr);
    doc.append(el('p', { style: { opacity: 0.8 } }, showing ? 'Wearing the ' + SOV_DRESS[showing].dress + ' of a ' + SOV_DRESS[showing].name + (showing === 'navy' ? ': seven-star shoulder plates, seven gold cuff lines, and the VII Supreme Command Ribbon.' : ': seven-star shoulder plates and the VII Supreme Command Ribbon.') : 'Seven-Star Admiral in Navy Dress, with seven gold cuff lines, or Seven-Star General in Army Dress: seven-star shoulder plates and the VII Supreme Command Ribbon.'));
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => { done(null); rollSheet(G, acad); } }, 'Back to the roll'), el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}

export function init(G) {
  if (_started) return; _started = true;
  try { serviceOf(G); } catch (e) { console.warn('academyservice', e); }
  G.academyService = { serviceOf: () => serviceOf(G), scheduleAt: (m) => scheduleAt(G, m), rosterOf: (a) => rosterOf(G, a), pinRibbon: (id) => pinRibbon(G, id), live: LIVE, canPin: () => canPin(G), isSovereign: () => isSovereign(G), sovereignSheet: (a) => sovereignSheet(G, a), syncSovDress: () => applySovDress(G), selectSovereignDress: (k) => selectSovereignDress(G, k), legacyWeight, nextCeremonies: (a) => nextCeremonies(G, a), useSpot: (sp) => useSpot(G, sp) };
  (G.tickers ||= []).push((dt) => { try { tick(G, dt); } catch (e) { console.warn('academyservice tick', e, e.stack); } });
}
function tick(G, dt) {
  if (!G.career?.s || !G.cast) return;
  const now = performance.now(); if (now - _t < 900) return; _t = now;
 advanceDays(G);
  const clk = G.city?.navalClock; if (clk) { const m = ((G.clock.minute % 1440) + 1440) % 1440; for (const f of clk) { f.h.rotation.z = -(((m / 60) % 12) / 12) * Math.PI * 2; f.m.rotation.z = -((m % 60) / 60) * Math.PI * 2; } }
  paintOrders(G);
  const sch = scheduleAt(G), p = G.player.body.pos;
  const near = Math.min(Math.hypot(p.x - COLLEGE.gx, p.z + 100), Math.hypot(p.x - NAVAL.gx, p.z + 120), Math.hypot(p.x - 980, p.z) - 60);
  const want = sch.k === 'quarters' || near > 420 ? '' : sch.k, day = G.career.s.day;
  // a new phase, or the same phase on another day (after the clock is moved on), brings the right people for it
  if (want !== LIVE.key || (want && LIVE.day !== day)) { clearLive(G); LIVE.key = want; LIVE.day = day; if (want) for (const a of ['college', 'naval']) spawnLive(G, a, want); }
  for (const a of ['college', 'naval']) for (const n of LIVE[a]) {
    if (n.cscript === undefined) n.cscript = n.script;
    if (n.script !== n.cscript && n.state === 'gone') { n.script = n.cscript; n.placeAt(n.cscript); }
    if (n.drill && n.state !== 'drill' && n.state !== 'gone' && !n.talking) { n.state = 'drill'; n.path = null; }   // PT: back to the run
    dress(G, n, sch.ceremonial);
  }
  try { applySovDress(G); } catch (e) { /* */ }
}
export const _live = LIVE;
