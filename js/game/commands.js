// Commands, tabs and name tapes: where every serving man and woman is posted, and what they wear to show it.
// - UNITS: the commands a graduate can be posted to, by branch. The tabbed commands (Rangers, Airborne, Special Forces,
//   Sappers, Sea Raiders, Submariners, Fleet Marines, Pathfinders) take only those who meet their standard on their
//   academy record, and only so many: a stronger candidate takes the place of the weakest holder, as with the teaching
//   posts. Everyone else goes to the line command of their branch.
// - assignUnit(G, st): post a graduate on their record (no dice: their best events, their ribbons, a hash for ties).
// - unitOf(G, name, branch): the command a person serves in now (a graduate's record, else the posting kept for them).
// - installIdentity(G): stamps a uniformed look with the wearer's surname (the name tape, look[38]) and their command
//   (the shoulder tab and patch, look[39]) so the rig can draw them; called for every person's figure as it is built.
import { IDENT } from '../actors/rig.js';

export const BASE_NAME = 'Fort Steadfast';
export const NAVY_YARD_NAME = 'Esopus Navy Yard';
export const AIR_BASE_NAME = 'Air Force Academy';
const h = (s) => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
const A = (st, k) => st.apt?.[k] ?? 0.5;
const has = (st, id) => (st.ribbons || []).some((r) => (r.id || r) === id);

// tab: the arc over the shoulder seam [text, ground, letters]; patch: the command's own badge [field, device]
export const UNITS = {
  ranger: { b: 'army', n: '1st Ranger Battalion', tab: ['RANGER', 0x111111, 0xe0b84a], patch: [0x111111, 0xe0b84a], where: BASE_NAME, cap: 6, std: 0.8,
    score: (st) => (A(st, 'marks') + A(st, 'assault')) / 2 + (has(st, 'combat') ? 0.08 : 0) + (has(st, 'valor') ? 0.1 : 0), why: 'marksmanship and the assault course' },
  sf: { b: 'army', n: '3rd Special Forces Group', tab: ['SPECIAL FORCES', 0x111111, 0xe0b84a], patch: [0x2a4a7a, 0xe0b84a], where: BASE_NAME, cap: 4, std: 0.82,
    score: (st) => (A(st, 'tactics') + A(st, 'marks')) / 2 + (has(st, 'campaign') ? 0.08 : 0) + (has(st, 'combat') ? 0.05 : 0), why: 'tactics and marksmanship' },
  airborne: { b: 'army', n: 'The Sky Brigade', tab: ['AIRBORNE', 0x1f3a6e, 0xf2f0e6], patch: [0x1f3a6e, 0xf2f0e6], where: BASE_NAME, cap: 8, std: 0.76,
    score: (st) => (A(st, 'assault') + A(st, 'drill')) / 2 + (has(st, 'deploy') ? 0.05 : 0), why: 'the assault course and endurance' },
  sapper: { b: 'army', n: 'The River Engineers', tab: ['SAPPER', 0x8a1c22, 0xf2f0e6], patch: [0x8a1c22, 0xf2f0e6], where: BASE_NAME, cap: 6, std: 0.74,
    score: (st) => (A(st, 'tactics') + A(st, 'drill')) / 2, why: 'tactics and endurance' },
  line_army: { b: 'army', n: '1st River Division', tab: null, patch: [0x7a1f2b, 0xf2f0e6], where: BASE_NAME, line: true },
  raider: { b: 'navy', n: 'Sea Raider Teams', tab: ['SEA RAIDER', 0x0f1a2e, 0xe0b84a], patch: [0x0f1a2e, 0xe0b84a], where: NAVY_YARD_NAME, cap: 5, std: 0.8,
    score: (st) => (A(st, 'seamanship') + A(st, 'assault')) / 2 + (has(st, 'combat') ? 0.08 : 0), why: 'seamanship and the assault course' },
  marine: { b: 'navy', n: 'The Fleet Marines', tab: ['FLEET MARINE', 0x7a1f2b, 0xe0b84a], patch: [0x7a1f2b, 0xe0b84a], where: NAVY_YARD_NAME, cap: 8, std: 0.75,
    score: (st) => (A(st, 'marks') + A(st, 'drill')) / 2 + (has(st, 'deploy') ? 0.04 : 0), why: 'marksmanship and drill' },
  sub: { b: 'navy', n: 'The Submarine Service', tab: ['SUBMARINE', 0x0f1a2e, 0xc4c9d0], patch: [0x0f1a2e, 0xc4c9d0], where: NAVY_YARD_NAME, cap: 6, std: 0.77,
    score: (st) => (A(st, 'seamanship') + A(st, 'tactics')) / 2, why: 'seamanship and tactics' },
  line_navy: { b: 'navy', n: 'The Home Fleet', tab: null, patch: [0x1f3a6e, 0xe0b84a], where: NAVY_YARD_NAME, line: true },
  pathfinder: { b: 'air', n: 'The Pathfinder Wing', tab: ['PATHFINDER', 0x2a3240, 0xe0b84a], patch: [0x2a3240, 0xe0b84a], where: BASE_NAME, cap: 5, std: 0.78,
    score: (st) => (A(st, 'tactics') + A(st, 'marks')) / 2, why: 'tactics and marksmanship' },
  line_air: { b: 'air', n: '1st Air Wing', tab: null, patch: [0x4a5a72, 0xf2f0e6], where: AIR_BASE_NAME, line: true },
  ghq: { b: 'any', n: 'General Headquarters', tab: ['HEADQUARTERS', 0x111111, 0xe0b84a], patch: [0x7a1f2b, 0xe0b84a], where: 'the Capitol' },
  faculty: { b: 'any', n: 'Academy faculty', tab: ['INSTRUCTOR', 0x2a2a2a, 0xe0b84a], patch: [0x3a2a14, 0xe0b84a], where: 'the academies' },
};
const branchOfAcad = (st) => (st.acad === 'naval' ? 'navy' : st.acad === 'air' ? 'air' : 'army');

// the selection: the best command the graduate meets the standard of, a place won from the weakest holder if all are filled
export function assignUnit(G, st, day = 0, quiet = true) {
  const L = G.career?.s?.acadService?.students || [], b = branchOfAcad(st);
  const cands = Object.entries(UNITS).filter(([, u]) => u.b === b && u.score).map(([k, u]) => [k, u, u.score(st)]).filter((x) => x[2] >= x[1].std)
    .sort((x, y) => y[2] - x[2] || (h(st.id + x[0]) % 97) - (h(st.id + y[0]) % 97));
  for (const [k, u, sc] of cands) {
    const holders = L.filter((x) => x !== st && x.unit?.k === k);
    if (holders.length < u.cap) return post(G, st, k, day, sc, null, quiet);
    const weak = holders.sort((p, q) => UNITS[k].score(p) - UNITS[k].score(q))[0];
    if (sc > UNITS[k].score(weak) + 0.03) { post(G, weak, 'line_' + b, day, 0, null, quiet); weak.unit.lost = k; return post(G, st, k, day, sc, weak.name, quiet); }
  }
  return post(G, st, 'line_' + b, day, 0, null, quiet);
}
function post(G, st, k, day, sc, won, quiet) {
  const u = UNITS[k];
  st.unit = { k, n: u.n, where: u.where, since: day, why: u.why ? u.why + (won ? '; took the place of ' + won : '') : 'posted to the line', hist: [...(st.unit?.hist || []), ...(st.unit && st.unit.k !== k ? [{ k: st.unit.k, n: st.unit.n, to: day }] : [])] };
  if (!quiet && u.tab) G.career?.log?.(`${st.rank || ''} ${st.name} earns the ${u.tab[0].toLowerCase()} tab: posted to the ${u.n}, ${u.where}.`.replace(/^ /, ''), 'town');
  return st.unit;
}


// Ensure every commissioned career graduate has a valid, up-to-date unit posting (backfills older saves cleanly).
export function ensurePostings(G, day = G?.career?.s?.day || 1) {
  const L = G?.career?.s?.acadService?.students;
  if (!Array.isArray(L) || !L.length) return 0;
  let fixed = 0;
  for (const st of L) {
    if (!st || st.status === 'student' || st.path?.k !== 'career') continue;
    const u = st.unit && UNITS[st.unit.k];
    if (!u) {
      const nu = assignUnit(G, st, day, true);
      if (st.path) st.path.where = nu.n + ', ' + nu.where;
      fixed++;
    } else if (st.unit.where !== u.where || st.unit.n !== u.n) {
      st.unit.where = u.where;
      st.unit.n = u.n;
      if (st.path) st.path.where = u.n + ', ' + u.where;
      fixed++;
    }
  }
  return fixed;
}

// where a person serves now: their graduate record if they have one, else the posting kept for them by name
const byName = new WeakMap();
function gradIndex(G) {
  const L = G.career?.s?.acadService?.students || [];
  let e = byName.get(L); if (e && e.n === L.length) return e.m;
  const m = new Map(); for (const st of L) if (st.name) m.set(st.name, st); byName.set(L, { n: L.length, m }); return m;
}
export function unitOf(G, name, branch, tier = 0) {
  if (!name) return null;
  const st = gradIndex(G).get(name);
  if (st) {
    if (st.status === 'student') return null;   // a cadet wears no command's tab until posted
    if (st.path?.k === 'instructor' || st.path?.k === 'ta') return { k: 'faculty', n: (st.path.where || 'Academy') + ' faculty', where: st.path.where };
    if (st.unit) return st.unit;
    return null;
  }
  const s = G.career?.s; if (!s) return null;
  const keep = (s.unitsKept ||= {});
  if (keep[name]) return { k: keep[name], ...UNITS[keep[name]] };
  const k = tier >= 4 ? 'ghq' : branch === 'navy' ? 'line_navy' : branch === 'air' ? 'line_air' : 'line_army';
  keep[name] = k; return { k, ...UNITS[k] };
}

// which branch a uniformed look belongs to (null when it is not a service uniform)
export function branchOfLook(l) {
  const u = l?.[29] | 0, svcK = Math.floor((l?.[33] | 0) / 10);
  if (u === 4 || u === 11) return 'army';
  if (u >= 1 && u <= 3) return 'navy';
  if (svcK === 1) return 'army'; if (svcK === 2) return 'navy'; if (svcK === 3) return 'air';
  return null;
}
export const surnameOf = (name) => String(name || '').replace(/\s*\(.*\)$/, '').trim().split(/\s+/).pop().toUpperCase().replace(/[^A-Z\-']/g, '').slice(0, 11);

export function installIdentity(G) {
  IDENT.of = (look, name) => {
    const b = branchOfLook(look); if (!b || !name) return look;
    const tier = (look[37] | 0) >= 20 ? 5 : 0;
    const u = (() => { try { return unitOf(G, name, b, tier); } catch (e) { return null; } })();
    const U = u && UNITS[u.k];
    const sur = surnameOf(name), id = U ? [U.tab ? U.tab[0] : '', U.tab?.[1] ?? 0, U.tab?.[2] ?? 0, U.patch[0], U.patch[1]] : null;
    if (look[38] === sur && JSON.stringify(look[39] ?? null) === JSON.stringify(id)) return look;
    const l = look.slice(); l[38] = sur; l[39] = id; return l;
  };
}
