// Hospitals, doctors and the medical school pipeline (pure simulation: no THREE, no DOM, no dice).
// The public health appropriation (the Treasury's "health" lever), the schools appropriation and tuition aid
// (school_finance.js), prices and wages, the docks and shipping that bring supplies, and the flood all feed one chain:
//   medical college cohort -> residency places -> residents -> doctors and surgeons; nurses straight to the wards
//   staff + beds + supplies + money -> who is admitted, who recovers -> public health, and each hospital's books
// Staff are named citizens of the world roster (G.seed.npcs), chosen by a hash of name and term. The save keeps only
// s.hospitals; a missing, partial or damaged record is rebuilt. It advances once a game day.
import { clamp, rng, dateOf } from '../util.js';
import { financeOf, HEALTH_BASE } from './school_finance.js';

export { HEALTH_BASE };
export const TERM = 30, RESIDENCY_TERMS = 3;
const HOME = 'Nieuw Oranje', MAX_CATCHUP = 60, BREAD_BASE = 2.3;
export const ROLE = { surgeon: 'Surgeon', doctor: 'Physician', resident: 'Resident physician', nurse: 'Nurse' };
const ROLES = Object.keys(ROLE);
const PAY = { surgeon: 18, doctor: 14, resident: 6, nurse: 5 };   // guilders a day, at an ordinary wage
const AILMENTS = ['river fever', 'a broken wrist', 'a chest cold that will not shift', 'a cut gone bad', 'a rupture, due for surgery', 'exhaustion', 'a scalded arm', 'pleurisy'];
const num = (v, d, lo = -1e12, hi = 1e12) => (Number.isFinite(v) ? clamp(v, lo, hi) : d);
const h01 = (k) => rng(k)();

const LISTS = new WeakMap();
export function hospitalList(G) {
  const seed = G.seed || {};
  let L = LISTS.get(seed);
  if (L) return L;
  L = [
    { id: 'esopus-general', name: 'Esopus General Hospital', st: HOME, control: 'public', teaching: true, beds: 160, posts: { surgeon: 3, doctor: 5, resident: 6, nurse: 10 }, wards: ['Surgical', 'Fever', 'Men\u2019s medical', 'Women\u2019s medical', 'Children\u2019s'] },
    { id: 'oranje-clinic', name: 'Nieuw Oranje County Clinic', st: HOME, control: 'public', beds: 16, posts: { surgeon: 0, doctor: 2, resident: 0, nurse: 3 }, wards: ['Day ward'] },
    { id: 'riverview', name: 'Riverview Private Clinic', st: HOME, control: 'private', beds: 24, posts: { surgeon: 1, doctor: 2, resident: 0, nurse: 3 }, wards: ['Private rooms'] },
  ];
  for (const s of seed.states || []) {
    if (!s?.n || s.n === HOME) continue;
    const teaching = s.n === 'Riverbend';
    L.push({ id: 'seat:' + s.n, name: s.n + ' General Hospital', st: s.n, control: 'public', teaching, beds: Math.round(16 + clamp(+s.pop || 2, 1, 10) * 8), posts: { surgeon: 1, doctor: 1, resident: teaching ? 3 : 1, nurse: 2 }, wards: ['General', 'Fever'] });
  }
  LISTS.set(seed, L);
  return L;
}

// ---------------------------------------------------------------- the roster
const family = (G) => String(G.seed?.you?.name || 'Dominic Z. Taylor').trim().split(/\s+/).pop().toLowerCase();
export function eligibleCitizens(G) {
  const fam = family(G);
  return (G.seed?.npcs || []).filter((c) => c && typeof c.name === 'string' && c.name && !c.name.toLowerCase().includes(fam) && !/taylor/i.test(c.name));
}
const ageFits = (c, role) => { const a = num(c.age, 35); return role === 'resident' ? a >= 24 && a <= 36 : role === 'nurse' ? a >= 21 && a <= 62 : a >= 30 && a <= 68; };
// the best-placed free citizen for a post: trade first (nurses), then their own state, then the hash
function recruit(pool, used, role, h, key) {
  let best = null, score = -1;
  for (const c of pool) {
    if (used.has(c.name) || !ageFits(c, role)) continue;
    const v = (role === 'nurse' && c.role === 'Nurse' ? 4 : 0) + (c.st === h.st ? 2 : 0) + h01(key + ':' + c.name);
    if (v > score) { score = v; best = c; }
  }
  if (best) used.add(best.name);
  return best;
}

// ---------------------------------------------------------------- what the figures come from
export function conditions(G, day = G.career.s.day || 1) {
  const s = G.career.s, E = s.eco || {};
  const appro = num(E.health, HEALTH_BASE, 0, 1000), ratio = (appro + (G.career?.s?.giving?.healthFlow || 0)) / HEALTH_BASE;   // the state's money plus what givers put in the Hospitals' Fund (giving.js)
  const flood = num(+s.flood, 0, 0, 1), bread = num(+s.bread, BREAD_BASE, 0.1, 100);
  const cpi = num(E.cpi, 100, 20, 1000) / 100, wage = num(E.wage, 1, 0.2, 10), conf = num(E.conf, 0.5, 0, 1), unemp = num(E.unemp, 0.07, 0, 1);
  const trade = clamp((num(E.sec?.dock?.out, 1, 0, 3) + num(E.sec?.ship?.out, 1, 0, 3)) / 2, 0.3, 1.1);
  const winter = dateOf(day, G.seed?.clock?.year0 || 1812).season === 'winter';
  const illness = 0.14 * (1 + 1.2 * flood + 0.5 * Math.max(0, bread / BREAD_BASE - 1) + 1.5 * Math.max(0, unemp - 0.07) + (winter ? 0.15 : 0));
  return { day, appro, ratio, flood, bread, cpi, wage, conf, unemp, trade, winter, illness };
}
// the medical college's year: how many finish this term follows the appropriation, tuition and aid
export function cohortOf(G) {
  const F = financeOf(G), p = F.programs.find((x) => x.id === 'river');
  if (!p) return { doctors: 0, nurses: 0, places: 0, factors: { seats: 0, aid: 0, afford: 0, costs: 0 } };
  const seats = clamp(F.conditions.ratio, 0, 2.5) ** 0.7, afford = clamp(1.6 - 0.6 * p.averageNet / (430 * F.conditions.price), 0.4, 1.3), aid = 0.4 + 0.6 * p.aidFunded;
  const doctors = Math.max(0, Math.round(7 * (p.roll / 540) * p.costsMet * aid * seats * afford));
  return { doctors, nurses: Math.round(doctors * 1.3), places: p.teaching?.places || 0, factors: { seats, aid, afford, costs: p.costsMet } };
}

// ---------------------------------------------------------------- the record
const blankBooks = () => ({ sup: 0.85, cash: 0, census: 0, demand: 0, admitted: 0, away: 0, recovered: 0, discharged: 0, rec: 0.85, inc: { appro: 0, fees: 0, gifts: 0 }, out: { wages: 0, upkeep: 0, supplies: 0 }, returned: 0 });
function cleanBooks(b) {
  const z = blankBooks(); if (!b || typeof b !== 'object') return z;
  for (const k of ['cash', 'census', 'demand', 'admitted', 'away', 'recovered', 'discharged', 'returned']) z[k] = num(b[k], z[k]);
  z.sup = num(b.sup, z.sup, 0, 1); z.rec = num(b.rec, z.rec, 0, 1); z.census = Math.max(0, z.census);
  for (const g of ['inc', 'out']) for (const k in z[g]) z[g][k] = num(b[g]?.[k], 0);
  return z;
}
const CHECKED = new WeakSet();
export function ensure(G) {
  const s = G.career.s, day = Math.max(1, Math.floor(num(s.day, 1)));
  let H = s.hospitals;
  if (H && typeof H === 'object' && CHECKED.has(H)) return H;
  const list = hospitalList(G), pool = eligibleCitizens(G);
  if (!H || typeof H !== 'object' || Array.isArray(H)) H = {};
  H.v = 1; H.day = Math.floor(num(H.day, day, 0, day)); H.term = Math.floor(num(H.term, Math.floor(H.day / TERM), 0, Math.floor(day / TERM)));
  H.health = num(H.health, 74, 0, 100); H.seen = num(H.seen, 0);
  const ids = new Set(list.map((h) => h.id)), names = new Set(), known = new Set(pool.map((c) => c.name));
  const had = Array.isArray(H.staff);
  H.staff = (had ? H.staff : []).filter((p) => p && typeof p.n === 'string' && ids.has(p.h) && ROLES.includes(p.r) && (!known.size || known.has(p.n)) && !names.has(p.n) && names.add(p.n));
  for (const p of H.staff) p.t = Math.floor(num(p.t, H.term, -100, H.term));
  const books = H.books && typeof H.books === 'object' ? H.books : {}, fresh = !H.books;
  H.books = {}; for (const h of list) { H.books[h.id] = cleanBooks(books[h.id]); if (fresh) H.books[h.id].census = Math.round(h.beds * 0.7); }
  H.hist = (Array.isArray(H.hist) ? H.hist : []).filter((r) => Array.isArray(r) && r.every(Number.isFinite)).slice(-60);
  H.log = (Array.isArray(H.log) ? H.log : []).filter((r) => r && typeof r.t === 'string').slice(0, 20);
  H.intake = H.intake && typeof H.intake === 'object' && Array.isArray(H.intake.names) ? H.intake : null;
  // first opening (or a lost staff list): the wards are manned as they would be, residents part-way through
  if (!H.staff.length && pool.length) {
    const used = new Set();
    for (const role of ROLES) for (const h of list) for (let i = 0; i < h.posts[role]; i++) {
      if (role === 'nurse' && i && i === h.posts.nurse - 1 && h.id !== 'riverview') continue;   // there is always a nurse's post going
      const c = recruit(pool, used, role, h, 'first:' + h.id + ':' + role + ':' + i);
      if (c) H.staff.push({ n: c.name, h: h.id, r: role, t: role === 'resident' ? H.term - (i % RESIDENCY_TERMS) : H.term - 1 });
    }
  }
  if (pool.length) CHECKED.add(H);
  s.hospitals = H;
  return H;
}

const note = (H, day, t) => { H.log.unshift({ d: day, t }); if (H.log.length > 20) H.log.length = 20; };
// the establishment the money will carry
export const postsFor = (h, role, ratio) => (h.posts[role] ? Math.max(0, Math.round(h.posts[role] * clamp(0.3 + 0.7 * ratio, 0.3, 1.5))) : 0);
const countRole = (H, id, role) => { let n = 0; for (const p of H.staff) if (p.h === id && p.r === role) n++; return n; };

// ---------------------------------------------------------------- a term: leavers, promotions, the new cohort
function runTerm(G, H, term, day) {
  const list = hospitalList(G), pool = eligibleCitizens(G), C = conditions(G, day), coh = cohortOf(G);
  const gone = [];
  // 1. leavers: a few every term; more where money and supplies are short
  H.staff = H.staff.filter((p) => {
    if (p.r === 'resident') return true;
    const b = H.books[p.h];
    const chance = 0.025 + 0.2 * Math.max(0, 1 - C.ratio) + (b.cash < 0 ? 0.05 : 0) + 0.05 * Math.max(0, 0.6 - b.sup);
    if (h01('leave:' + p.n + ':' + term) >= chance) return true;
    gone.push(p.n); return false;
  });
  // 2. residents who have served their time take a post: at home first, else wherever one is open
  let promoted = 0, abroad = 0;
  for (const p of H.staff.slice()) {
    if (p.r !== 'resident' || term - p.t < RESIDENCY_TERMS) continue;
    const prefer = h01('surg:' + p.n) < 0.35 ? ['surgeon', 'doctor'] : ['doctor', 'surgeon'];
    let at = null, as = null;
    for (const h of [list.find((x) => x.id === p.h), ...list]) { for (const r of prefer) if (countRole(H, h.id, r) < postsFor(h, r, C.ratio)) { at = h; as = r; break; } if (at) break; }
    if (at) { p.h = at.id; p.r = as; p.t = term; promoted++; } else { H.staff.splice(H.staff.indexOf(p), 1); abroad++; }
  }
  // 3. the graduating class: doctors to the residency match, nurses straight to the wards
  const used = new Set(H.staff.map((p) => p.n));
  for (const n of gone) used.add(n);
  const names = [];
  const fill = (role, limit, why) => {
    let done = 0;
    // one post at a time, always to the hospital worst off for that role
    while (done < limit) {
      let pick = null, gap = 0;
      for (const h of list) { const want = postsFor(h, role, C.ratio); if (!want || (role === 'resident' && !h.teaching && h.st === HOME)) continue; const g = (want - countRole(H, h.id, role)) / want + h01(why + ':' + term + ':' + h.id) * 0.001; if (want > countRole(H, h.id, role) && g > gap) { gap = g; pick = h; } }
      if (!pick) break;
      const c = recruit(pool, used, role, pick, why + ':' + term + ':' + done);
      if (!c) break;
      H.staff.push({ n: c.name, h: pick.id, r: role, t: term }); names.push([c.name, pick.id, role]); done++;
    }
    return done;
  };
  let serving = 0; for (const p of H.staff) if (p.r === 'resident') serving++;
  const open = Math.max(0, coh.places - serving);
  const matched = fill('resident', Math.min(coh.doctors, open), 'match');
  const nurses = fill('nurse', coh.nurses, 'nurse');
  H.intake = { term, day, doctors: coh.doctors, nurseGrads: coh.nurses, places: coh.places, matched, unmatched: coh.doctors - matched, nurses, promoted, abroad, left: gone.length, names };
  note(H, day, 'The medical college sends out ' + coh.doctors + ' doctors and ' + coh.nurses + ' nurses: ' + matched + ' matched to residencies, ' + nurses + ' to the wards, ' + promoted + ' residents qualified, ' + gone.length + ' staff left.');
}

// ---------------------------------------------------------------- a day on the wards
export function coverage(H, h) {
  const have = { surgeon: 0, doctor: 0, resident: 0, nurse: 0 };
  for (const p of H.staff) if (p.h === h.id) have[p.r]++;
  const med = h.posts.surgeon + h.posts.doctor + 0.6 * h.posts.resident, nur = h.posts.nurse;
  return { have, doctors: med ? clamp((have.surgeon + have.doctor + 0.6 * have.resident) / med, 0, 1.2) : 1, nurses: nur ? clamp(have.nurse / nur, 0, 1.2) : 1 };
}
function stepDay(G, H, day) {
  const term = Math.floor(day / TERM);
  if (term > H.term) { H.term = term; runTerm(G, H, term, day); }
  const list = hospitalList(G), C = conditions(G, day);
  let weight = 0; for (const h of list) weight += h.control === 'private' ? h.beds * 0.25 : h.beds;
  let demand = 0, admitted = 0, rec = 0, sup = 0, cov = 0, beds = 0;
  for (const h of list) {
    const b = H.books[h.id], v = coverage(H, h), pub = h.control === 'public';
    const want = Math.round(h.beds * C.illness * (0.9 + 0.2 * h01('ill:' + day + ':' + h.id)));
    // a ward bed is only a bed with a nurse to it and a doctor to sign it in
    const usable = Math.floor(h.beds * clamp(0.25 + 0.5 * Math.min(1, v.nurses) + 0.25 * Math.min(1, v.doctors), 0, 1));
    const leaving = Math.round(b.census / 6), staying = b.census - leaving;
    const adm = Math.max(0, Math.min(want, usable - staying));
    const census = staying + adm, occ = census / Math.max(1, h.beds);
    // money in: the appropriation by beds, fees (private rooms pay), gifts
    const appro = Math.round(C.appro * 1000 * (pub ? h.beds : h.beds * 0.25) / Math.max(1, weight));
    const fees = Math.round(census * (pub ? 3 : 52) * C.cpi);
    const gifts = Math.round(h.beds * 1.2 * clamp(C.conf / 0.5, 0.4, 1.6) * (1 - C.unemp));
    // money out: wages (named staff, and orderlies by the bed), upkeep, then supplies from what is left
    let wages = h.beds * 7; for (const r of ROLES) wages += v.have[r] * PAY[r];
    wages = Math.round(wages * C.wage);
    const upkeep = Math.round(h.beds * 8 * C.cpi), bill = census * 14 * C.cpi;
    const purse = appro + fees + gifts - wages - upkeep + Math.max(0, b.cash) / 10;
    const spent = Math.round(clamp(purse, 0, bill * 1.1));
    const reach = C.trade * (1 - 0.5 * C.flood) * (bill > 0 ? clamp(spent / bill, 0, 1.1) : 1);
    b.sup = clamp(b.sup + (clamp(reach, 0, 1) - b.sup) * 0.3, 0, 1);
    b.cash = b.cash + appro + fees + gifts - wages - upkeep - spent;
    const cap = 30 * (wages + upkeep);
    b.returned = b.cash > cap ? Math.round(b.cash - cap) : 0; if (b.cash > cap) b.cash = cap;
    b.cash = Math.round(Math.max(b.cash, -cap));
    b.inc.appro = appro; b.inc.fees = fees; b.inc.gifts = gifts; b.out.wages = wages; b.out.upkeep = upkeep; b.out.supplies = spent;
    b.rec = clamp(0.4 + 0.22 * Math.min(1, v.doctors) + 0.13 * Math.min(1, v.nurses) + 0.18 * b.sup - 0.35 * Math.max(0, occ - 0.88), 0.2, 0.97);
    b.census = census; b.demand = want; b.admitted = adm; b.away = want - adm; b.discharged = leaving; b.recovered = Math.round(leaving * b.rec);
    demand += want; admitted += adm; rec += b.rec * h.beds; sup += b.sup * h.beds; cov += (Math.min(1, v.doctors) + Math.min(1, v.nurses)) / 2 * h.beds; beds += h.beds;
  }
  const access = demand ? admitted / demand : 1, recovery = rec / Math.max(1, beds);
  const target = clamp(100 * (0.45 + 0.55 * access) * recovery - 10 * C.flood + 4, 0, 100);
  H.health = +(H.health + (target - H.health) * 0.15).toFixed(2);
  H.hist.push([day, H.health, +(cov / Math.max(1, beds)).toFixed(3), +recovery.toFixed(3), +(sup / Math.max(1, beds)).toFixed(3), +access.toFixed(3)]);
  if (H.hist.length > 60) H.hist.shift();
}

// cheap to call every frame: nothing happens (and nothing is allocated) until the day turns
export function tick(G) {
  const s = G.career.s, H = s.hospitals;
  if (H && H.day === s.day && CHECKED.has(H)) return false;
  advance(G); return true;
}
export function advance(G) {
  const H = ensure(G), day = Math.max(1, Math.floor(num(G.career.s.day, 1)));
  if (!(G.seed?.npcs || []).length) return H;
  if (!H.hist.length) { H.day = Math.max(0, Math.min(H.day, day) - 1); }
  if (H.day > day) H.day = day;
  if (day - H.day > MAX_CATCHUP) { H.day = day - MAX_CATCHUP; H.term = Math.floor(H.day / TERM); }
  while (H.day < day) stepDay(G, H, ++H.day);
  return H;
}

// ---------------------------------------------------------------- who is there now
// day shift 7 to 7: each role is split between the shifts, and a lone post holder is always on call
export function onDuty(G, id, minute = G.clock?.minute ?? 720) {
  const H = advance(G), m = ((minute % 1440) + 1440) % 1440, night = m < 420 || m >= 1140 ? 1 : 0, out = [];
  for (const role of ['surgeon', 'doctor', 'resident', 'nurse']) {
    const L = H.staff.filter((p) => p.h === id && p.r === role).sort((a, b) => (a.n < b.n ? -1 : 1));
    L.forEach((p, i) => { if (L.length === 1 || i % 2 === night) out.push(p); });
  }
  return out;
}
export function patientsOn(G, id, count = 3) {
  const H = advance(G), h = hospitalList(G).find((x) => x.id === id);
  if (!h) return [];
  const staff = new Set(H.staff.map((p) => p.n));
  return eligibleCitizens(G).filter((c) => !staff.has(c.name) && c.st === h.st).map((c) => [h01('bed:' + H.day + ':' + id + ':' + c.name), c]).sort((a, b) => a[0] - b[0])
    .slice(0, Math.min(count, H.books[id].census)).map(([v, c]) => ({ n: c.name, ail: AILMENTS[Math.floor(h01('ail:' + c.name + ':' + H.day) * AILMENTS.length)], ward: h.wards[Math.floor(v * 1000) % h.wards.length] }));
}

// the player's own visit: a check-up once a day. A public hospital turns nobody away for want of money.
export function feeFor(G, id) { const h = hospitalList(G).find((x) => x.id === id); return Math.round((h?.control === 'private' ? 60 : 5) * conditions(G).cpi); }
export function checkup(G, id) {
  const H = advance(G), s = G.career.s, h = hospitalList(G).find((x) => x.id === id), b = H.books[id];
  if (!h || !b) return { ok: false, text: 'There is nobody to see you here.' };
  if (H.seen === s.day) return { ok: false, text: 'You have been seen once today. Rest, drink water, and come back tomorrow if you are no better.' };
  const duty = onDuty(G, id), doc = duty.find((p) => p.r === 'doctor') || duty.find((p) => p.r === 'surgeon') || duty.find((p) => p.r === 'resident') || duty[0];
  if (!doc) return { ok: false, text: 'No one is on duty. The porter is very sorry.' };
  const fee = feeFor(G, id), cash = +s.cash || 0, paid = cash >= fee ? fee : h.control === 'public' ? 0 : -1;
  if (paid < 0) return { ok: false, text: 'The private clinic asks \u0192' + fee + ' in advance.' };
  const tired = num(+s.tired, 0, 0, 1), hunger = num(+s.hunger, 0, 0, 1), relief = +(0.35 * b.rec * (0.5 + 0.5 * b.sup)).toFixed(3);
  s.cash = +(cash - paid).toFixed(1); s.tired = +Math.max(0, tired - relief).toFixed(3); H.seen = s.day; b.cash += paid;
  const found = tired > 0.6 ? 'You are run down and short of sleep.' : hunger > 0.6 ? 'You have been missing meals.' : 'Your heart and chest are sound.';
  return { ok: true, fee: paid, relief, doctor: doc.n, text: doc.n + ', ' + ROLE[doc.r].toLowerCase() + ': \u201c' + found + ' ' + (b.sup < 0.5 ? 'I would give you a tonic if the dispensary had any.' : 'A tonic and a quiet half hour will set you right.') + '\u201d ' + (paid ? 'You pay \u0192' + paid + '.' : 'No charge.') };
}

export function summary(G) {
  const H = advance(G), last = H.hist[H.hist.length - 1] || [H.day, H.health, 0, 0, 0, 0];
  return { day: H.day, health: H.health, coverage: last[2], recovery: last[3], supplies: last[4], access: last[5], staff: H.staff.length, residents: H.staff.filter((p) => p.r === 'resident').length };
}
