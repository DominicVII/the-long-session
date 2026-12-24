// The academies' orders of dress: what a cadet of the Military College or a midshipman of the Naval Academy wears at
// each hour of the timetable (academyservice.js scheduleAt), as the Academy Uniform Code (academyshowcase.js) sets out.
//  - Full dress: for morning colours, the evening parade, Sunday chapel and the ceremonies. The College's is a crimson
//    tunic with a blue stand collar and cuffs, brass buttons, a white belt and white gloves; the Academy's is its blue
//    double-breasted reefer, or its whites in the summer term. In the wet a parade is taken in greatcoats over service
//    dress, where the greatcoats have been issued.
//  - Service dress: for lectures, the mess and walking out. The service tunic with its pockets, belt, shirt and tie,
//    the ribbons a cadet has earned over the left breast, and the peaked cap.
//  - Drill order: for the square, the ranges and the courses. The College's drab drill blouse and trousers, the web
//    belt with its buckle centred and the field cap; the Academy's working blues.
//  - PT kit: at first light. A white vest, shorts in the academy's colour, white socks and trainers.
//  - Greatcoats: the service's greatcoat, double-breasted and closed to the throat, its skirts to mid-thigh, over the
//    service dress trousers, with the service cap and brown leather gloves (rig.js look[29] 10).
// Each comes from the same look of the person (rig.js look[29] is the uniform drawn): nothing here is random.
import { uniformLook, UNIFORMS } from './academies.js';
import * as RB from './ribbons.js';
import { termOf } from './terms.js';

export const ORDERS = {
  full: { name: 'Full dress', when: 'Morning colours, the evening parade, Sunday chapel and the ceremonies' },
  service: { name: 'Service dress', when: 'Lectures, the mess, evening prep and walking out' },
  drill: { name: 'Drill order', when: 'Drill on the square, the ranges and the assault course' },
  pt: { name: 'PT kit', when: 'Physical training before breakfast' },
  coat: { name: 'Greatcoats', when: 'Any parade in the wet, once greatcoats are issued' },
};
// the order worn in each part of the day (the phases of scheduleAt)
const BY_PHASE = { pt: 'pt', colours: 'full', parade: 'full', chapel: 'full', drill: 'drill', lecture: 'service', mess: 'service', prep: 'service', liberty: 'service', quarters: 'service' };
export function orderFor(phase, o = {}) {
  const k = BY_PHASE[phase] || 'service';
  return k === 'full' && o.wet && o.coats ? 'coat' : k;
}
// the Naval Academy wears its whites in the summer term
export const summerTerm = (day) => { try { return termOf(Math.max(1, day | 0)).k === 'summer'; } catch (e) { return false; } };
// the colour of each academy's PT shorts
const SHORTS = { college: 0x7a1a24, naval: 0x14213d };

// the look a cadet is dressed on: their own, when o.base is a citizen's look already put in the academy's cloth
// (paradeplan.js cadetFields: their face, hair and figure kept), or else one drawn for them from the seed
function baseLook(acad, seed, fem, o = {}) {
  if (!o.base) return uniformLook(acad, seed, fem, o);
  const U = UNIFORMS[acad] || UNIFORMS.college, L = o.base.slice();
  L[1] = o.coat ? U.greatcoat : o.white && U.white ? U.white : U.coat; L[2] = U.shirt; L[10] = 0;
  L[22] = o.cap ? 1 : 0; L[23] = o.officer ? U.rank : U.facing; L[24] = U.coat;   // the cap: the service cloth's
  // hair dressed to regulation: worn up off the collar (a crop stays a crop), and no long hair on a man
  if (L[6]) { if (L[7] !== 3) L[7] = 2; L[19] = 2; } else if (L[7] === 4) L[7] = 0;
  // as old as the roll says they are (o.years), and no grey heads among the young
  if (Number.isFinite(o.years)) L[18] = Math.max(0, Math.min(0.9, (o.years - 18) / 62));
  if (L[18] < 0.3 && (L[3] === 0x6e6e6e || L[3] === 0xa8a8a8)) L[3] = [0x1a1410, 0x3a2a20, 0x5b3d26, 0x8a6a45][Math.abs(seed) % 4];
  return L;
}
// A cadet's (acad 'college') or midshipman's ('naval') look in an order of dress. o {day, rack (ribbon keys), rank,
// age, officer, base, years}: officers keep their rank's cap band; a rack is worn in service and full dress only.
export function cadetLook(acad, seed, fem, order = 'service', o = {}) {
  const svc = acad === 'naval' ? 'navy' : 'army', rack = o.rack || [], base = { age: o.age, officer: o.officer, base: o.base, years: o.years };
  if (order === 'pt') {
    const L = baseLook(acad, seed, fem, base);
    L[29] = 9; L[20] = SHORTS[acad] ?? SHORTS.college; L[22] = 0; L[35] = 1; L[30] = 0; L[32] = []; L[33] = 0;
    return L;
  }
  if (order === 'drill') {
    const L = RB.dress(baseLook(acad, seed, fem, { ...base, cap: true }), svc, [], { rank: o.rank });
    L[29] = acad === 'naval' ? 3 : 8; L[35] = 0;
    return L;
  }
  if (order === 'full') {
    const white = acad === 'naval' && summerTerm(o.day);
    const L = RB.dress(baseLook(acad, seed, fem, { ...base, cap: o.cap ?? true, white }), svc, rack, { rank: o.rank, white });
    L[29] = acad === 'naval' ? (white ? 1 : 2) : 7; L[35] = o.cap === false ? 1 : 0;   // bare-headed when asked (in chapel); the cap otherwise
    return L;
  }
  // service dress, or the greatcoat over it (no ribbons on a greatcoat)
  const coat = order === 'coat';
  const L = RB.dress(baseLook(acad, seed, fem, { ...base, cap: o.cap ?? true, coat }), svc, coat ? [] : rack, { rank: o.rank, coat });
  return coat ? greatcoat(L, svc) : L;
}
// the greatcoat over a look in service dress: look[29] 10, over the service's own trousers (look[20])
const greatcoat = (L, svc) => { L[20] = (RB.SERVICES[svc] || RB.SERVICES.army).coat; L[29] = 10; L[35] = 0; return L; };
// An officer or instructor of an academy in an order of dress, with the ribbons of their service (none on a
// greatcoat or in drill order). rank 1 junior, 2 field, 3 general or flag; 0 a sergeant or petty officer.
export function staffLook(acad, seed, fem, order = 'service', o = {}) {
  const svc = o.svc || (acad === 'naval' ? 'navy' : 'army'), rank = o.rank ?? 1;
  const rack = order === 'coat' || order === 'drill' || order === 'pt' ? [] : RB.serviceRack(svc, seed, { rank, kind: rank ? 'officer' : 'nco', instructor: true });
  if (svc === 'air') {
    const L = RB.dress(uniformLook('college', seed, fem, { age: o.age, officer: true, cap: o.cap ?? true, coat: order === 'coat' }), 'air', rack, { rank, coat: order === 'coat' });
    return order === 'coat' ? greatcoat(L, 'air') : L;
  }
  return cadetLook(acad, seed, fem, order, { ...o, officer: rank > 0 || o.officer, rack, rank });
}
