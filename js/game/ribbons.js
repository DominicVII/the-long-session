// Ribbons, and the dress of the three services.
//
// The Republic keeps three services: the Army, whose officers are made at the Military College on the River Road; the
// Navy, whose officers come up through the Naval Academy at the river mouth; and the Air Service, the youngest, which
// sends its navigators to teach at the College. Each dresses apart:
//   the Army     olive, crimson tabs on the collar, gold buttons, a crimson cap band;
//   the Navy     dark blue, gold buttons, gold lace rings on the cuff by rank, a white-topped cap (midshipmen wear white
//                patches on the collar instead of lace);
//   the Air Service  blue-grey, black tie and cap band, silver buttons, and silver wings over the ribbons once earned.
//
// A ribbon is earned, then worn over the left breast above the pocket, in rows of three, the most senior at the top.
// A cadet's rack grows through the term as the College examines each course in turn; an officer's tells the years and
// the postings behind it. Nothing here changes what anyone can do: it is what they have done, worn where it is seen.
import { rng, hashStr, el } from '../util.js';
import { UNIFORMS } from './academies.js';
import { termOf } from './terms.js';
import { uniformService, SERVICE_CLOTH } from '../actors/uniform_service.js';

export const SERVICES = {
  army: { k: 'army', code: 1, name: 'the Army', school: 'college', coat: UNIFORMS.college.coat, greatcoat: UNIFORMS.college.greatcoat, facing: UNIFORMS.college.facing, shirt: UNIFORMS.college.shirt, tie: UNIFORMS.college.tie, band: UNIFORMS.college.facing, top: null },
  navy: { k: 'navy', code: 2, name: 'the Navy', school: 'naval', coat: UNIFORMS.naval.coat, greatcoat: UNIFORMS.naval.greatcoat, facing: UNIFORMS.naval.facing, shirt: UNIFORMS.naval.shirt, tie: UNIFORMS.naval.tie, band: 0x0b1020, top: 0xf2f0ea },
  air: { k: 'air', code: 3, name: 'the Air Service', school: null, coat: 0x4b5a6e, greatcoat: 0x3a4555, facing: 0x8d99a8, shirt: 0xdde4ec, tie: 0x161a22, band: 0x161a22, top: null },
};

// the colours the ribbons are woven from
const CR = 0x8c1c2a, GD = 0xd2a640, WH = 0xf1eee4, BK = 0x15161a, GN = 0x2c5e36, NV = 0x16264a, RD = 0xb3262c, BF = 0xc9b27e, BR = 0x6a4524,
  OL = 0x55613a, OR = 0xd0782a, TL = 0x1f6f78, SK = 0x7fb2d8, SL = 0x4b5a6e, SV = 0xb9c0c8, PU = 0x4e2a6a, BL = 0x2c5c9a, GY = 0x8a8f96, DR = 0x5a1620;

// Each: its name, the service that gives it (or every service), how it is earned, and its stripes from edge to edge.
// p is precedence: the higher, the nearer the top of the rack.
export const RIBBONS = {
  // the Military College
  col_entry: { t: 'The College ribbon', svc: 'army', p: 10, why: 'Entered the Military College as a cadet', s: [CR, CR, CR, GD, CR, CR, CR] },
  col_maps: { t: 'Map and Compass', svc: 'army', p: 12, why: 'Passed the College\u2019s examination in map reading', s: [GN, GN, WH, GN, WH, GN, GN] },
  col_aid: { t: 'Field Dressing', svc: 'army', p: 12, why: 'Passed the College\u2019s examination in field first aid', s: [WH, WH, RD, RD, RD, WH, WH] },
  col_nav: { t: 'Navigation', svc: 'army', p: 12, why: 'Passed the College\u2019s examination in navigation', s: [NV, NV, WH, GD, WH, NV, NV] },
  col_supply: { t: 'Supply and Movement', svc: 'army', p: 12, why: 'Passed the College\u2019s examination in supply and movement', s: [BF, BF, BR, BF, BR, BF, BF] },
  col_orders: { t: 'Orders and Command', svc: 'army', p: 13, why: 'Passed the College\u2019s examination in orders and command', s: [BK, CR, CR, CR, CR, CR, BK] },
  col_course: { t: 'The Assault Course', svc: 'army', p: 14, why: 'Ran the College\u2019s assault course inside the standard time', s: [OL, OR, OL, OL, OL, OR, OL] },
  col_conduct: { t: 'Good Conduct', svc: 'army', p: 11, why: 'A year at the College without a mark against', s: [CR, CR, WH, BK, WH, CR, CR] },
  col_drill: { t: 'The Drill Prize', svc: 'army', p: 16, why: 'The best-drilled cadet of a term', s: [GD, GD, CR, GD, GD] },
  col_grad: { t: 'The Commission', svc: 'army', p: 20, why: 'Passed out of the Military College with a commission', s: [CR, GD, GD, GD, CR] },
  // the Naval Academy
  nav_entry: { t: 'The Academy ribbon', svc: 'navy', p: 10, why: 'Entered the Naval Academy as a midshipman', s: [NV, NV, NV, GD, NV, NV, NV] },
  nav_cruise: { t: 'The Summer Cruise', svc: 'navy', p: 13, why: 'Made the Academy\u2019s summer cruise', s: [TL, WH, TL, WH, TL] },
  nav_seaman: { t: 'Seamanship', svc: 'navy', p: 12, why: 'Passed the Academy\u2019s examination in seamanship', s: [NV, WH, WH, WH, NV] },
  nav_gunnery: { t: 'Gunnery', svc: 'navy', p: 12, why: 'Passed the Academy\u2019s examination in gunnery', s: [BK, RD, BK, RD, BK] },
  nav_swim: { t: 'The Swimming Test', svc: 'navy', p: 11, why: 'Swam the Academy\u2019s mile in the river', s: [SK, SK, WH, SK, SK] },
  nav_grad: { t: 'The Academy Commission', svc: 'navy', p: 20, why: 'Passed out of the Naval Academy with a commission', s: [NV, GD, GD, GD, NV] },
  // the Air Service
  air_entry: { t: 'The Air Cadet ribbon', svc: 'air', p: 10, why: 'Entered the Air Service as a cadet', s: [SL, SL, SK, SL, SL] },
  air_solo: { t: 'First Solo', svc: 'air', p: 13, why: 'Flew alone for the first time', s: [SK, WH, SK, WH, SK] },
  air_nav: { t: 'Air Navigation', svc: 'air', p: 14, why: 'Passed the Air Service\u2019s navigation course', s: [SL, SV, NV, SV, SL] },
  air_survey: { t: 'Survey Flight', svc: 'air', p: 22, why: 'Flew the survey of the river country', s: [SL, OR, SL] },
  // service, in any of the three
  svc_merit: { t: 'Distinguished Service', svc: 'all', p: 60, why: 'Singled out for command in the field', s: [WH, GD, GD, GD, WH] },
  svc_wound: { t: 'Wounded in Service', svc: 'all', p: 50, why: 'Wounded in the Republic\u2019s service', s: [BK, CR, CR, CR, BK] },
  svc_frontier: { t: 'Frontier Service', svc: 'all', p: 40, why: 'Served on the frontier', s: [GN, BK, GD, BK, GN] },
  svc_isles: { t: 'The Salt Isles Patrol', svc: 'navy', p: 38, why: 'Served on the patrol off the Salt Isles', s: [NV, TL, WH, TL, NV] },
  svc_harbor: { t: 'Harbor Defence', svc: 'navy', p: 36, why: 'Served in the harbor defences', s: [NV, GY, NV] },
  svc_flood: { t: 'Flood Service', svc: 'all', p: 34, why: 'Relief on the river in a flood year', s: [BL, BR, BL, BR, BL] },
  svc_jubilee: { t: 'The Founding Jubilee', svc: 'all', p: 30, why: 'On parade at the Republic\u2019s jubilee', s: [PU, GD, PU] },
  svc_instr: { t: 'Instructor', svc: 'all', p: 26, why: 'Taught at a school of the services', s: [WH, BK, WH, BK, WH] },
  // won in the field, by what was done there (js/ui/fieldplay.js)
  war_campaign: { t: 'Campaign Service', svc: 'all', p: 44, why: 'Took the field in a battle of the Republic', s: [OL, CR, BK, CR, OL] },
  war_marks: { t: 'Marksman in the Field', svc: 'all', p: 46, why: 'Ten aimed hits or more in one battle, half or better of shots fired', s: [BK, WH, BK, WH, BK] },
  war_valor: { t: 'The Valour Cross', svc: 'all', p: 70, why: 'Five of the enemy brought down in one battle', s: [CR, GD, CR, GD, CR] },
  war_victory: { t: 'Victory in the Field', svc: 'all', p: 48, why: 'On the field when the Republic carried the day', s: [GD, CR, WH, CR, GD] },
  svc_long: { t: 'Long Service', svc: 'all', p: 24, why: 'Ten years with the colours', s: [DR, WH, DR, DR, DR, WH, DR] },
  // earned on the square, the range and the track, by anyone in any service, over days of trials (js/ui/servicetrials.js
  // for the player; military.js review() for everyone else): never in one sitting
  insp_dress: { t: 'Dress Inspection', svc: 'all', p: 18, why: 'Passed three formal dress inspections on three days without a gig', s: [NV, WH, GD, GD, GD, WH, NV] },
  insp_honor: { t: 'Honor Guard', svc: 'all', p: 23, why: 'Ten faultless dress inspections: fit to stand the Honor Guard', s: [WH, GD, WH, NV, WH, GD, WH] },
  range_sharp: { t: 'Sharpshooter', svc: 'all', p: 19, why: 'Qualified sharpshooter on the range: 70 of 100 or better', s: [GN, BK, WH, BK, GN] },
  range_expert: { t: 'Expert Marksman', svc: 'all', p: 21, why: 'Qualified expert on the range: 85 of 100 or better', s: [BK, GD, WH, GD, BK] },
  pt_test: { t: 'Physical Fitness', svc: 'all', p: 17, why: 'Passed the physical fitness test on two separate days', s: [RD, WH, RD, WH, RD] },
  pt_excel: { t: 'Fitness Excellence', svc: 'all', p: 20, why: 'Scored 270 of 300 or better on the physical fitness test', s: [RD, GD, WH, GD, RD] },
};
// State ribbons: each state of the Republic gives its own, to a member of any service from that state who has stood
// twenty-five clean watches. Its stripes are the state's own, worked out from its name, so every state's ribbon differs
// and is the same every time. Registered on first use (a saved key 'st_<Name_Of_State>' rebuilds itself).
const SPAL = [CR, GD, WH, BK, GN, NV, RD, BF, OL, OR, TL, SK, PU, BL, DR];
export function stateRibbonKey(state) {
  const nm = String(state || '').trim(); if (!nm) return null;
  const k = 'st_' + nm.replace(/\s+/g, '_');
  if (!RIBBONS[k]) {
    const h = hashStr('state-ribbon:' + nm), a = SPAL[h % SPAL.length], b = SPAL[(h >>> 4) % SPAL.length] === a ? WH : SPAL[(h >>> 4) % SPAL.length], c = SPAL[(h >>> 8) % SPAL.length] === b ? GD : SPAL[(h >>> 8) % SPAL.length];
    RIBBONS[k] = { t: 'State Service of ' + nm, svc: 'all', p: 28, why: 'Commended by the state of ' + nm + ' for twenty-five clean watches', s: [a, b, c, b, a], state: nm };
  }
  return k;
}
export function ensureRibbon(k) { if (typeof k === 'string' && !RIBBONS[k] && k.startsWith('st_')) stateRibbonKey(k.slice(3).replace(/_/g, ' ')); return RIBBONS[k] || null; }
// the College's five courses, examined in turn through every term (the hour each is taught: see college.js)
export const COURSE = { maps: 'col_maps', aid: 'col_aid', nav: 'col_nav', supply: 'col_supply', orders: 'col_orders' };
const COURSE_ORDER = ['maps', 'aid', 'nav', 'supply', 'orders'];
const TERM_IN_YEAR = { autumn: 0, spring: 1, summer: 2 };   // the College's year begins in the autumn

const byP = (a, b) => (RIBBONS[b].p - RIBBONS[a].p) || a.localeCompare(b);
export const ribbon = (k) => ensureRibbon(k);
export const sortRack = (ks) => [...new Set(ks.filter((k) => ensureRibbon(k)))].sort(byP);

// ------------------------------------------------------------------ a cadet's rack, as the term has it today
// Year (1 to 3) from the cadet's seed. Each course is examined at its week of the term, and a cadet passes it at the
// first sitting or a later one; once passed, the ribbon is worn for good.
export function cadetYear(seed, day = 1) { const T = termOf(Math.max(1, day | 0)), ay = T.k === 'autumn' ? T.year : T.year - 1; return 1 + ((ay + hashStr('yr' + seed)) % 3); }
export function examWeek(subj, weeks) { const i = Math.max(0, COURSE_ORDER.indexOf(subj)); return Math.max(1, Math.ceil(((i + 1) / COURSE_ORDER.length) * Math.max(5, weeks))); }
export function cadetRack(day, seed, o = {}) {
  const T = termOf(Math.max(1, day | 0)), yr = o.year || cadetYear(seed, day), intake = (T.k === 'autumn' ? T.year : T.year - 1) - (yr - 1), r = rng('rack:' + seed + ':' + intake);
  const served = (yr - 1) * 3 + (TERM_IN_YEAR[T.k] ?? 0);     // whole terms before this one
  const out = ['col_entry'];
  const sits = COURSE_ORDER.map(() => r()), rCourse = r(), rConduct = r(), rDrill = r();
  COURSE_ORDER.forEach((subj, i) => {
    // the sitting at which this cadet passes: mostly the first, sometimes the second, now and then the third
    const x = sits[i], sit = x < 0.78 ? 0 : x < 0.95 ? 1 : 2;
    const wk = examWeek(subj, T.weeks);   // examined in that week; the passes are read out on its Friday and worn from then
    if (served > sit || (served === sit && (T.week > wk || (T.week === wk && T.part >= 5)))) out.push(COURSE[subj]);
  });
  if (served >= 1 && rCourse < 0.7) out.push('col_course');
  if (yr >= 2 && rConduct < 0.75) out.push('col_conduct');
  if (served >= 1 && rDrill < 0.07) out.push('col_drill');
  return sortRack(out);
}
// the examination results read out on a Friday: of the cadets in the room, who passed this course today, and how many
// sat it and must sit it again next term (none, on any other day)
export function results(day, seeds, subj) {
  const T = termOf(Math.max(1, day | 0)); if (T.part !== 5 || T.week !== examWeek(subj, T.weeks)) return null;
  const k = COURSE[subj], had = (sd) => cadetRack(day - 1, sd).includes(k), has = (sd) => cadetRack(day, sd).includes(k);
  const sat = seeds.filter((sd) => !had(sd)), passed = sat.filter(has);
  return { ribbon: RIBBONS[k].t, passed, again: sat.length - passed.length };
}

// ------------------------------------------------------------------ an officer's or a soldier's rack
// kind: 'officer' (rank 1 junior, 2 field, 3 general or flag), 'nco', 'private'. years of service from the seed if not given.
export function serviceRack(svc, seed, o = {}) {
  const r = rng('svc:' + svc + ':' + seed), rank = o.rank ?? 1, kind = o.kind || 'officer';
  const years = o.years ?? (kind === 'private' ? 1 + Math.floor(r() * 5) : kind === 'nco' ? 9 + Math.floor(r() * 16) : rank >= 3 ? 24 + Math.floor(r() * 10) : rank === 2 ? 14 + Math.floor(r() * 9) : 6 + Math.floor(r() * 9));
  const out = [];
  if (kind === 'officer') {
    // a commission means the school's course was completed: its entry and graduation ribbons, and what every graduate
    // did to pass (the summer cruise, the first solo). Nothing else is assumed: the rest comes from the record (o.earned)
    if (svc === 'army') out.push('col_entry', 'col_grad');
    if (svc === 'navy') out.push('nav_entry', 'nav_grad', 'nav_cruise');
    if (svc === 'air') out.push('air_entry', 'air_solo', 'air_nav');
  }
  // only what this person's own years and post show: long service, and the instructor's ribbon for those who teach.
  // Campaign, wound and merit ribbons come from deeds on the record (o.earned), never from a roll of the dice.
  if (years >= 10) out.push('svc_long');
  if (o.instructor) out.push('svc_instr');
  for (const k of o.earned || []) if (RIBBONS[k] && !out.includes(k)) out.push(k);
  return sortRack(out);
}

// ------------------------------------------------------------------ worn: the look carries the rack and the service
// look[32] the ribbons, each as its stripes; look[33] the service and rank (service code * 10 + rank: 0 cadet or
// rating, 1 junior officer, 2 field officer, 3 general or flag); the cap as each service wears it.
export function dress(look, svc, rack = [], o = {}) {
  const S = SERVICES[svc]; if (!S || !Array.isArray(look)) return look;
  const L = look.slice();
  const previous = uniformService(L[29], L[33]);
  // Service dress replaces another service's garment entirely. Academy callers set their own uniform afterwards.
  if (previous && previous !== svc) {
    if ((L[29] | 0) !== 10) L[29] = 0;
    L[39] = null;
    if (svc !== 'army' && L.length > 37) L[37] = 0;
    if (svc === 'army') {
      const S = SERVICE_CLOTH.army;
      L[1] = (L[29] | 0) === 10 || o.coat ? S.greatcoat : UNIFORMS.college.coat;
      L[2] = UNIFORMS.college.shirt;
      if (L[22] === 1) { L[23] = S.band; L[24] = UNIFORMS.college.coat; }
    }
    L[1] = svc === 'navy' && o.white ? UNIFORMS.naval.white : L[1];
    if (!o.white || svc !== 'navy') L[20] = svc === 'army' ? UNIFORMS.college.coat : SERVICE_CLOTH[svc].coat;
  }
  L[32] = sortRack(rack).map((k) => RIBBONS[k].s.slice());
  L[33] = S.code * 10 + Math.max(0, Math.min(3, o.rank ?? 0));
  if (svc !== 'army') {   // the Navy's and the Air Service's own cloth (the Army's is the College's, as academies.js has it)
    if (!o.white) L[1] = o.coat ? S.greatcoat : S.coat;
    L[2] = S.shirt;
    if (L[22] === 1) { L[23] = svc === 'navy' && (o.rank ?? 0) >= 1 ? 0xc9a14a : S.band; if (S.top) L[24] = S.top; }
  }
  return L;
}
// a full look for someone of a service, from scratch (for those who are not the College's own: a seconded officer,
// a visiting midshipman): start from the College's cut and dress it in the service's cloth
export function serviceLook(acadLook, svc, seed, fem, o = {}) {
  const base = acadLook(svc === 'navy' ? 'naval' : 'college', seed, fem, o);
  const rack = o.rack || (o.cadet ? (svc === 'army' ? cadetRack(o.day || 1, seed) : []) : serviceRack(svc, seed, o));
  return dress(base, svc, rack, o);
}

// ------------------------------------------------------------------ shown on a page: the bars as they are woven
export function bar(k, h = 12) {
  const R = RIBBONS[k]; if (!R) return null;
  const n = R.s.length, hex = (c) => '#' + c.toString(16).padStart(6, '0');
  const stops = R.s.map((c, i) => `${hex(c)} ${(i / n * 100).toFixed(2)}% ${((i + 1) / n * 100).toFixed(2)}%`).join(', ');
  return el('span', { title: `${R.t}: ${R.why}`, style: { display: 'inline-block', flex: '0 0 auto', width: Math.round(h * 3.2) + 'px', height: h + 'px', marginRight: '3px', borderRadius: '1px', boxShadow: '0 0 0 1px rgba(0,0,0,0.35)', background: `linear-gradient(90deg, ${stops})`, verticalAlign: 'middle' } });
}
export function rackView(ks, h = 12) {
  const row = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '3px', margin: '4px 0' } });
  for (const k of sortRack(ks)) row.append(bar(k, h));
  return row;
}
export function rackLines(ks) { return sortRack(ks).map((k) => `${RIBBONS[k].t}: ${RIBBONS[k].why.charAt(0).toLowerCase() + RIBBONS[k].why.slice(1)}.`); }

// ------------------------------------------------------------------ said aloud: a cadet on what they wear and what comes next, an officer reading their rack
const low = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const mid = (k) => RIBBONS[k].t.replace(/^The /, 'the ');
const ord = (n) => ['first', 'second', 'third'][n - 1] || 'third';
export function cadetSays(day, seed) {
  const T = termOf(Math.max(1, day | 0)), yr = cadetYear(seed, day), have = cadetRack(day, seed);
  const next = COURSE_ORDER.filter((s) => !have.includes(COURSE[s])).map((s) => ({ s, wk: examWeek(s, T.weeks) })).sort((a, b) => a.wk - b.wk)[0];
  const worn = have.filter((k) => k !== 'col_entry').map(mid);
  const nextLine = next ? (next.wk > T.week ? ` ${RIBBONS[COURSE[next.s]].t} is examined in week ${next.wk}; I mean to be wearing it after.` : ` ${RIBBONS[COURSE[next.s]].t} I sit again next term. I will have it then.`) : ' That is the lot, for the courses. The drill prize is the one everybody wants.';
  if (!worn.length) return `\u201cOnly the College ribbon, so far: we are all given it the day we are sworn in. I am a ${ord(yr)}-year.${nextLine}\u201d`;
  const list = worn.length > 1 ? worn.slice(0, -1).join(', ') + ' and ' + worn[worn.length - 1] : worn[0];
  return `\u201cThe College ribbon, which everyone has, then ${list}. I am a ${ord(yr)}-year; one comes with each examination you pass, and you wear it from the Friday.${nextLine}\u201d`;
}
export function officerSays(rack, svc) {
  const R = sortRack(rack); if (!R.length) return '\u201cNothing to speak of yet.\u201d';
  const parts = R.slice(0, 5).map((k) => `${RIBBONS[k].t}: ${low(RIBBONS[k].why)}`);
  const more = R.length > 5 ? ` The rest are the ${svc === 'navy' ? 'Academy' : svc === 'air' ? 'Service' : 'College'} and the courses, as every ${svc === 'navy' ? 'midshipman' : svc === 'air' ? 'air cadet' : 'cadet'} has them.` : '';
  return `\u201cFrom the top. ${parts.join('. ')}.${more} They are only ribbons. They tell you where someone has been, which is worth knowing before you take their advice.\u201d`;
}
// the legend, as the College posts it
export function legend(svc = 'army') {
  return Object.entries(RIBBONS).filter(([, R]) => R.svc === svc || R.svc === 'all').sort((a, b) => b[1].p - a[1].p).map(([k]) => k);
}

// ------------------------------------------------------------------ the player's own rack, as worn on any uniform
// Everything on the record, in whichever branch it was earned (the record keeps ribbons across a change of service and
// a discharge: military.js M.kept), with the commissioning school's entry and graduation ribbons for a graduate (the
// alma mater, or a veteran officer of the branch) and nothing that was not earned. Head of state's VII is the rig's own.
export function playerRack(G) {
  const s = G?.career?.s || {}, M = s.military || {}, out = [];
  for (const r of [...(M.you?.ribbons || []), ...(M.kept || [])]) if (r && typeof r.k === 'string') out.push(r.k);
  const alma = G?.seed?.you?.alma, ak = typeof alma === 'string' ? alma : alma?.k, sv = s.service || {};
  const grad = (b) => out.push(b === 'navy' ? 'nav_entry' : 'col_entry', b === 'navy' ? 'nav_grad' : 'col_grad');
  if (ak === 'naval') grad('navy'); else if (ak === 'college') grad('army');
  if (sv.officer && (sv.branch === 'navy' || sv.branch === 'army')) grad(sv.branch);
  return sortRack(out);
}
export const rackStripes = (ks) => sortRack(ks).map((k) => RIBBONS[k].s.slice());

// a citizen's earned rack, read from the record: the watch roster's own entry for them (military.js), the ribbons kept
// from earlier service, and, for a veteran officer or graduate, the commissioning school's entry and graduation. No record
// and no commission: no ribbons. The same rule as the player's (playerRack).
// the academies' own competition and service ribbons, as the ribbons of the rack
export const ACAD_RIBBON = { marks: 'range_expert', assault: 'col_course', tactics: 'col_maps', seamanship: 'nav_seaman', drill: 'col_drill', deploy: 'svc_frontier', campaign: 'war_campaign', combat: 'svc_merit', valor: 'war_valor' };
export function earnedRack(G, name, svc) {
  const M = G?.career?.s?.military || {}, out = [];
  const q = (M.people || []).find((p) => p && p.n === name);
  for (const r of q?.ribbons || []) if (r && typeof r.k === 'string') out.push(r.k);
  // a graduate of the academies wears what they won there and on their first posting
  const st = (G?.career?.s?.acadService?.students || []).find((x) => x && x.name === name && x.status !== 'student');
  for (const r of st?.ribbons || []) { const k = ACAD_RIBBON[r?.id]; if (k) out.push(k); }
  const b = svc?.branch || q?.svc || (st ? (st.acad === 'naval' ? 'navy' : 'army') : null), off = !!(svc?.officer || q?.track === 'off' || st?.commissioned);
  if (off && (b === 'navy' || b === 'army')) out.push(b === 'navy' ? 'nav_entry' : 'col_entry', b === 'navy' ? 'nav_grad' : 'col_grad');
  return sortRack(out);
}
