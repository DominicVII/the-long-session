// Fort Steadfast, Esopus Navy Yard & Air Force Academy garrisons:
// - Driven by each officer/sailor's real simulated state (game/mil_ops.js): daily schedule rhythm (Reveille, PT, Chow,
//   Training, Duty, Retreat, Taps), Navy 4-hour Watch Bill with Dog Watches, Deck-Division duties, Sea/Shore rotation,
//   morale/fatigue/welfare, organic injuries, earned leave, UCMJ Article 15 / Captain's Mast discipline, and TIG/TIS
//   promotion boards feeding into C-1..C-4 Unit Readiness and National Defense.
// - Perf: reuses spawned NPCs in-place across schedule transitions (no hourly rig teardown/respawn) and throttles
//   far-post AI/state sync by distance.
import { serviceLook } from '../actors/uniform_service.js';
import { el } from '../util.js';
import { randomLook } from '../actors/rig.js';
import { UNITS, BASE_NAME, NAVY_YARD_NAME, AIR_BASE_NAME, ensurePostings } from './commands.js';
import { FORT, BLOCKS } from '../world/fortsteadfast.js';
import { AF } from '../world/afacademy.js';
import { earnedRack, rackStripes } from './ribbons.js';
import { serviceOf } from './academyservice.js';
import {
  ensureMilOps, stepMemberDay, memberBrief, dailyScheduleBlock,
  unitReadiness, nationalDefenseReadiness, watchBillFor, wharfOps,
  NAVY_RATINGS, formatNavalRate,
} from './mil_ops.js';

const ribbonsFor = (G, st) => rackStripes(earnedRack(G, st.name, { veteran: true, branch: st.acad === 'naval' ? 'navy' : st.acad === 'air' ? 'air' : 'army', officer: true }));

const LIVE = { fort: new Map(), navy: new Map(), air: new Map() };
const LAST_SYNC = { fort: 0, navy: 0, air: 0 };
const OFF = { Lieutenant: 12, Captain: 13, Major: 14, 'Lieutenant Colonel': 15, Colonel: 16, Ensign: 11, 'Lieutenant (jg)': 12, 'Lieutenant Commander': 14, Commander: 15 };
const ARMY_RANKS = ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'];
const NAVY_RANKS = ['Ensign', 'Lieutenant (jg)', 'Lieutenant', 'Lieutenant Commander', 'Commander', 'Captain'];
const AIR_RANKS = ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'];
const NAVY_UNIT_KEYS = ['raider', 'marine', 'sub', 'line_navy'];
const FORT_UNIT_KEYS = ['ranger', 'sf', 'airborne', 'sapper', 'pathfinder', 'line_army'];
const AIR_UNIT_KEYS = ['line_air', 'pathfinder'];
const SERVICE_PREFIX = /^(?:(?:Cadet|Cdt\.?|Midshipman|Second Lieutenant|First Lieutenant|Lieutenant Junior Grade|Lieutenant Commander|Lieutenant Colonel|Lieutenant General|Lieutenant|Ensign|Captain|Major|Colonel|Brigadier General|Private First Class|Private|Lance Corporal|Corporal|Staff Sergeant|Sergeant Major|Master Sergeant|Sergeant|Petty Officer Third Class|Petty Officer Second Class|Petty Officer First Class|Chief Petty Officer|Senior Chief Petty Officer|Master Chief Petty Officer|Seaman Recruit|Seaman Apprentice|Seaman)\s+)+/i;
export const serviceName = (name) => String(name || '').replace(SERVICE_PREFIX, '').trim();

function ensureRoll(G) {
  if (!G?.career?.s) return [];
  try { serviceOf(G); } catch (e) { /* */ }
  try { ensurePostings(G, G.career.s.day || 1); } catch (e) { /* */ }
  try { ensureMilOps(G); } catch (e) { /* */ }
  return G.career.s.acadService?.students || [];
}

export function allPosted(G) {
  return ensureRoll(G).filter((st) => st && st.status !== 'student' && st.path?.k === 'career' && st.unit && UNITS[st.unit.k]);
}
export function postedAt(G, where = BASE_NAME) {
  return allPosted(G).filter((st) => UNITS[st.unit.k]?.where === where);
}
export function posted(G) {
  return postedAt(G, BASE_NAME);
}
export function navyPosted(G) {
  return postedAt(G, NAVY_YARD_NAME);
}
export function airPosted(G) {
  return postedAt(G, AIR_BASE_NAME);
}
export function commandingRoster(G, branch = 'army') {
  const ranks = branch === 'navy' ? NAVY_RANKS : branch === 'air' ? AIR_RANKS : ARMY_RANKS;
  return allPosted(G)
    .filter((st) => UNITS[st.unit.k]?.b === branch && ranks.includes(st.rank))
    .map((st) => ({ ...st, displayName: serviceName(st.name) }))
    .filter((st) => st.displayName)
    .sort((a, b) => ranks.indexOf(b.rank) - ranks.indexOf(a.rank) || (a.path.since || 0) - (b.path.since || 0) || a.displayName.localeCompare(b.displayName));
}

// Organic Fort Steadfast placement driven by member state & daily schedule rhythm
function placeFort(st, i, h, day, brief) {
  const area = brief?.area || (day ? 'quarters' : 'watch');
  if (!day || area === 'watch') {
    const gx = FORT.gx || 470, z0 = FORT.z0 || 40;
    const spots = [
      { x: gx - 4.2, z: z0 + 3.2, yaw: Math.PI },
      { x: gx + 4.2, z: z0 + 3.2, yaw: Math.PI },
      { x: (FORT.hq.x0 + FORT.hq.x1) / 2 - 2.5, z: FORT.hq.z0 - 2.5, yaw: Math.PI },
      { x: (FORT.hq.x0 + FORT.hq.x1) / 2 + 2.5, z: FORT.hq.z0 - 2.5, yaw: Math.PI },
    ];
    const s = spots[i % spots.length];
    return { ...s, doing: brief?.doing || ('on guard watch at ' + BASE_NAME) };
  }
  const b = BLOCKS.find((x) => x.k === st.unit.k) || BLOCKS[BLOCKS.length - 1];
  if (area === 'parade') {
    const file = Math.max(0, BLOCKS.findIndex((x) => x.k === st.unit.k)), rank = i % 6, P = FORT.parade;
    return { x: P.x0 + 8 + file * 9, z: P.z0 + 8 + rank * 2.2, yaw: 0, doing: brief?.doing || ('on parade with ' + st.unit.n) };
  }
  if (area === 'range') {
    const R = FORT.range;
    return { x: R.x0 + 4 + (i % 12) * 5, z: R.z0 + 3.2, yaw: 0, doing: brief?.doing || 'on the rifle range' };
  }
  if (area === 'motor') {
    const M = FORT.motor;
    return { x: M.x0 + 4 + (i % 5) * 8, z: M.z1 - 6.8, yaw: Math.PI, doing: brief?.doing || 'at the motor pool' };
  }
  if (area === 'hq') {
    return { x: (FORT.hq.x0 + FORT.hq.x1) / 2 - 5 + (i % 5) * 2.5, z: FORT.hq.z0 - 3.0, yaw: Math.PI, doing: brief?.doing || 'at Post Headquarters' };
  }
  return { x: (b.x0 + b.x1) / 2 - 3 + (i % 4) * 2, z: b.z0 - 3.5 - (i % 3) * 0.9, yaw: Math.PI, doing: brief?.doing || ('at the ' + st.unit.n + ' block') };
}

// Organic Esopus Navy Yard placement driven by 4-hour Watch Bill, Deck Division, and vessel ops
function placeNavy(Y, st, i, h, day, brief) {
  const cx = (Y.x0 + Y.x1) / 2, cz = (Y.z0 + Y.z1) / 2;
  const gx = Y.gate?.x ?? Y.gx ?? cx, gz = Y.gate?.z ?? Y.z0;
  const hq = Y.hq || { x0: cx - 14, x1: cx + 14, z0: cz - 8, z1: cz + 8 };
  const pier = Y.pier || Y.dock || { x0: Y.x0 + 14, x1: Y.x1 - 14, z0: Y.z1 - 26, z1: Y.z1 - 6 };
  const parade = Y.parade || { x0: cx - 22, x1: cx + 22, z0: Y.z0 + 18, z1: Y.z0 + 42 };
  const area = brief?.area || (day ? 'pier' : 'watch');
  if (!day || area === 'watch') {
    const spots = [
      { x: gx - 3.8, z: gz + 3.2, yaw: Math.PI },
      { x: gx + 3.8, z: gz + 3.2, yaw: Math.PI },
      { x: (hq.x0 + hq.x1) / 2 - 2.2, z: hq.z0 - 2.4, yaw: Math.PI },
      { x: (pier.x0 + pier.x1) / 2, z: pier.z0 + 3, yaw: 0 },
    ];
    const s = spots[i % spots.length];
    return { ...s, doing: brief?.doing || ('on watch at ' + NAVY_YARD_NAME) };
  }
  if (area === 'parade') {
    const file = Math.max(0, NAVY_UNIT_KEYS.indexOf(st.unit.k)), rank = i % 5;
    return { x: parade.x0 + 6 + file * 8, z: parade.z0 + 6 + rank * 2.2, yaw: 0, doing: brief?.doing || ('at morning quarters with ' + st.unit.n) };
  }
  const blocks = Array.isArray(Y.blocks) ? Y.blocks : [];
  const b = blocks.find((x) => x.k === st.unit.k);
  if (area === 'pier' || area === 'drydock') {
    return { x: pier.x0 + 6 + (i % 6) * 6, z: pier.z0 + 4 + (i % 2) * 3, yaw: 0, doing: brief?.doing || ('on wharf duty for ' + st.unit.n) };
  }
  if (area === 'quarters' && b) {
    return { x: (b.x0 + b.x1) / 2 - 2 + (i % 3) * 2, z: b.z0 - 2.8, yaw: Math.PI, doing: brief?.doing || ('at ' + st.unit.n + ' quarters') };
  }
  return { x: (hq.x0 + hq.x1) / 2 - 6 + (i % 5) * 3, z: hq.z0 - 3.2 - (i % 2) * 1.4, yaw: Math.PI, doing: brief?.doing || ('on yard duty with ' + st.unit.n) };
}

// Organic Air Force Academy placement driven by Cadet Wing / 1st Air Wing daily schedule
function placeAir(A, st, i, h, day, brief) {
  const gx = A.gx || 773, cz = (A.z0 + A.z1) / 2;
  const area = brief?.area || (day ? 'parade' : 'watch');
  if (!day || area === 'watch') {
    const spots = [
      { x: gx - 3.5, z: A.z1 - 15.5, yaw: Math.PI },
      { x: gx + 3.5, z: A.z1 - 15.5, yaw: Math.PI },
      { x: A.x1 - 20, z: cz - 3, yaw: -Math.PI / 2 },
      { x: A.x1 - 20, z: cz + 3, yaw: -Math.PI / 2 },
    ];
    const s = spots[i % spots.length];
    return { ...s, doing: brief?.doing || 'on Wing Staff Duty at Air Force Academy' };
  }
  if (area === 'parade') {
    return { x: A.x0 + 14 + (i % 5) * 6, z: cz - 8 + Math.floor(i / 5) * 4, yaw: 0, doing: brief?.doing || 'in Air Force Academy formation' };
  }
  if (area === 'hq') {
    return { x: A.x1 - 21, z: cz - 8 + (i % 5) * 4, yaw: -Math.PI / 2, doing: brief?.doing || 'at Air Force Academy Headquarters' };
  }
  return { x: gx - 12 + (i % 6) * 4.5, z: A.z0 + 16, yaw: 0, doing: brief?.doing || 'at the Cadet Wing' };
}

function lookFor(G, st) {
  const citizen = (G.seed?.npcs || []).find((p) => serviceName(p?.name) === serviceName(st.name) && Array.isArray(p.look));
  const L = citizen ? citizen.look.slice() : randomLook(st.seed || 1, { fem: !!st.fem });
  const navy = st.acad === 'naval' || UNITS[st.unit?.k]?.b === 'navy';
  const air = st.acad === 'air' || UNITS[st.unit?.k]?.b === 'air';
  L[29] = 11; L[22] = 0; L[25] = null; L[26] = null; L[27] = 0; L[28] = null; L[30] = 0; L[31] = 0; L[34] = 0; L[35] = 0; L[36] = 1;
  L[33] = navy ? 21 : air ? 31 : 0; L[37] = navy ? 0 : (OFF[st.rank] || 12);
  try { L[32] = ribbonsFor(G, st); } catch (e) { L[32] = []; }
  if (navy) return serviceLook(L, 'navy', 1);
  if (air) return serviceLook(L, 'air', 1);
  return L;
}

function clearSlot(G, slot) {
  const map = LIVE[slot];
  for (const n of map.values()) { try { G.cast.remove(n); } catch (e) { /* */ } }
  map.clear();
}

// Distance-throttled, in-place-reusing garrison sync (eliminates hourly rig churn & far-NPC AI overhead)
function syncPost(G, slot, bounds, list, placeFn, prefix, h, day, nowMs) {
  const p = G.player?.body?.pos;
  if (!p || !G.cast?.spawn || !bounds) return;
  const cx = (bounds.x0 + bounds.x1) * 0.5, cz = (bounds.z0 + bounds.z1) * 0.5;
  const dx = Math.max(0, Math.abs(p.x - cx) - (bounds.x1 - bounds.x0) * 0.5);
  const dz = Math.max(0, Math.abs(p.z - cz) - (bounds.z1 - bounds.z0) * 0.5);
  const edgeDist = Math.hypot(dx, dz);

  // Far culling: despawn beyond 165m and skip all per-officer updates
  if (edgeDist > 165) {
    if (LIVE[slot].size) clearSlot(G, slot);
    return;
  }
  // Adaptive AI throttle: 3s when inside/adjacent (<70m), 9s when mid-range (70..165m)
  const interval = edgeDist < 70 ? 3000 : 9000;
  if (nowMs - LAST_SYNC[slot] < interval && LIVE[slot].size) return;
  LAST_SYNC[slot] = nowMs;

  const M = ensureMilOps(G);
  const gDay = G.career?.s?.day || 1;
  const wx = G.sky?.wKey || 'clear';

  // Filter out officers genuinely away on earned leave or hospitalized in sick bay
  const active = [];
  for (const st of list) {
    const brief = memberBrief(M, st, gDay, h, wx);
    if (brief.area === 'away' || brief.rec?.status === 'sick_bay') continue;
    active.push({ st, brief });
    if (active.length >= (day ? 16 : 4)) break;
  }

  const map = LIVE[slot];
  const wantIds = new Set(active.map((a) => String(a.st.id)));
  for (const [id, npc] of map.entries()) {
    if (!wantIds.has(id)) {
      try { G.cast.remove(npc); } catch (e) { /* */ }
      map.delete(id);
    }
  }

  const phaseKey = day ? (Math.floor(h * 2) / 2) : 'night';
  active.forEach(({ st, brief }, i) => {
    const id = String(st.id);
    const at = placeFn(st, i, h, day, brief);
    const name = serviceName(st.name);
    const existing = map.get(id);
    if (existing && !existing.gone) {
      // Reuse rig in-place — zero geometry rebuild!
      existing.doing = at.doing;
      existing.title = st.rank + ' \u00b7 ' + st.unit.n;
      existing.call = st.rank + ' ' + name.split(' ').slice(-1)[0];
      existing.script = { type: 'spot', key: prefix + ':' + id + ':' + phaseKey, x: at.x, y: existing.pos?.y ?? 0.05, z: at.z, yaw: at.yaw };
      return;
    }
    let n;
    try {
      n = G.cast.spawn({
        id: prefix + ':' + id, name,
        title: st.rank + ' \u00b7 ' + st.unit.n,
        role: 'public', seed: st.seed, look: lookFor(G, st), party: 'IND',
        x: at.x, y: 0.05, z: at.z, yaw: at.yaw, tie: 0x2a2c22,
      });
    } catch (e) { return; }
    if (!n) return;
    n.dressLock = true; n.keepDoing = true;
    n.doing = at.doing; n.call = st.rank + ' ' + name.split(' ').slice(-1)[0];
    n.script = { type: 'spot', key: prefix + ':' + id + ':' + phaseKey, x: at.x, y: n.pos.y, z: at.z, yaw: at.yaw };
    map.set(id, n);
  });
}

let _lastReadinessDay = -1;
function sync(G) {
  const h = ((G.clock?.minute ?? 0) % 1440) / 60, day = h >= 6 && h < 21;
  const nowMs = performance.now();
  const gDay = G.career?.s?.day || 1;
  if (gDay !== _lastReadinessDay) {
    _lastReadinessDay = gDay;
    try { nationalDefenseReadiness(G, allPosted(G)); } catch (e) { /* */ }
  }
  syncPost(G, 'fort', FORT, posted(G), placeFort, 'fort', h, day, nowMs);
  const Y = G.city?.navyYard;
  if (Y && Number.isFinite(Y.x0)) {
    syncPost(G, 'navy', Y, navyPosted(G), (st, i, hr, d, br) => placeNavy(Y, st, i, hr, d, br), 'navyyard', h, day, nowMs);
  }
  if (AF && Number.isFinite(AF.x0)) {
    syncPost(G, 'air', AF, airPosted(G), (st, i, hr, d, br) => placeAir(AF, st, i, hr, d, br), 'afacad', h, day, nowMs);
  }
}

export function startGarrison(G) {
  try { ensureRoll(G); } catch (e) { console.warn('garrison init', e); }
  setInterval(() => { try { if (G.running !== false) sync(G); } catch (e) { console.warn('garrison', e); } }, 3000);
}

function acadLabel(acad) {
  return acad === 'naval' ? 'Naval Academy' : acad === 'air' ? 'Air Force Academy' : 'Military College';
}

// Duty board by Fort Steadfast Post Headquarters
export function garrisonSheet(G) {
  const P = posted(G);
  const M = ensureMilOps(G);
  const day = G.career?.s?.day || 1;
  const h = ((G.clock?.minute ?? 0) % 1440) / 60;
  const wx = G.sky?.wKey || 'clear';
  const sched = dailyScheduleBlock('army', h);
  const def = nationalDefenseReadiness(G, allPosted(G));
  const by = {}; for (const st of P) (by[st.unit.k] ||= []).push(st);
  const away = allPosted(G).filter((st) => UNITS[st.unit.k]?.where !== BASE_NAME);
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 Post Headquarters'), el('h2', null, 'Post Duty Board & Readiness'));
    doc.append(el('p', null, 'Current schedule: ' + sched.label + ' \u00b7 National Defense Readiness: ' + def.cRating + ' (' + def.overall + '%)'));
    doc.append(el('p', null, P.length + ' officers posted here.' + (away.length ? ' ' + away.length + ' serve at ' + NAVY_YARD_NAME + ' and away posts.' : '') + ' Readiness, promotions, leave, injuries, and UCMJ discipline emerge organically from duty load and welfare.'));
    for (const k of FORT_UNIT_KEYS) {
      const U = UNITS[k], L = by[k] || [];
      if (!U) continue;
      const rep = def.unitReports[k] || unitReadiness(G, k, L);
      doc.append(el('h3', null, U.n + (U.tab ? ' \u00b7 ' + U.tab[0] + ' tab' : '') + ' — ' + rep.cRating + ' (' + rep.overall + '%, ' + rep.present + '/' + rep.count + ' present)'));
      if (!L.length) { doc.append(el('p', { style: { opacity: '0.7' } }, U.tab ? 'No one has yet met the standard: ' + U.why + '.' : 'No officers posted.')); continue; }
      const ul = el('ul');
      for (const st of L) {
        const br = memberBrief(M, st, day, h, wx);
        ul.append(el('li', null, st.rank + ' ' + serviceName(st.name) + ' (' + acadLabel(st.acad) + ') — ' + br.statusLine));
      }
      doc.append(ul);
    }
    if (M?.boardLog?.length) {
      doc.append(el('h3', null, 'Recent Promotion Boards (TIG/TIS)'));
      const ul = el('ul');
      for (const b of M.boardLog.slice(0, 5)) ul.append(el('li', null, 'Day ' + b.day + ': ' + serviceName(b.name) + ' — ' + b.result + ' (' + b.rank + ', score ' + b.score + ' vs cutoff ' + b.cutoff + ')'));
      doc.append(ul);
    }
    if (M?.ucmjLog?.length) {
      doc.append(el('h3', null, 'UCMJ / Article 15 Docket'));
      const ul = el('ul');
      for (const u of M.ucmjLog.slice(0, 5)) ul.append(el('li', null, 'Day ' + u.day + ': ' + serviceName(u.name) + ' (' + u.art + ' ' + u.title + ') — ' + u.penalty));
      doc.append(ul);
    }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}

// Duty board by Esopus Navy Yard Command Headquarters (Watch Bill + Wharf Ops + Sea/Shore Rotation + Ratings)
export function navyYardSheet(G) {
  const P = navyPosted(G);
  const M = ensureMilOps(G);
  const day = G.career?.s?.day || 1;
  const h = ((G.clock?.minute ?? 0) % 1440) / 60;
  const wx = G.sky?.wKey || 'clear';
  const def = nationalDefenseReadiness(G, allPosted(G));
  const wb = watchBillFor(G, P, day, h);
  const navyUnits = NAVY_UNIT_KEYS.map((k) => def.unitReports[k]).filter(Boolean);
  const navyAvg = navyUnits.length ? Math.round(navyUnits.reduce((a, r) => a + r.overall, 0) / navyUnits.length) : 75;
  const wharf = wharfOps(G, day, h, wx, navyAvg);
  const by = {}; for (const st of P) (by[st.unit.k] ||= []).push(st);

  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, NAVY_YARD_NAME + ' \u00b7 Yard Command Quarterdeck'), el('h2', null, 'Navy Yard Watch Bill, Wharf Ops & Readiness'));
    doc.append(el('p', null, 'Current Watch: ' + wb.watch.name + ' (' + wb.watch.bells + ' bells) \u00b7 Deck Division: ' + wharf.deckDuty + ' \u00b7 Fleet Readiness: ' + navyAvg + '%'));

    doc.append(el('h3', null, 'Wharf & Vessel Operations'));
    const vul = el('ul');
    for (const v of wharf.vessels) vul.append(el('li', null, v.name + ' [' + v.berth + '] — ' + v.state));
    doc.append(vul);

    doc.append(el('h3', null, wb.watch.name + ' Watch Bill (OPNAVINST 3120.32D)'));
    const wul = el('ul');
    if (wb.assignments.length) {
      for (const a of wb.assignments) {
        const rd = a.rec?.dutyType === 'sea' ? 'Sea Tour' : 'Shore Tour';
        wul.append(el('li', null, a.station.code + ' (' + a.station.title + '): ' + a.member.rank + ' ' + serviceName(a.member.name) + ' [' + a.rate + ', ' + rd + ']'));
      }
    } else {
      wul.append(el('li', null, 'Quarterdeck duty section standing by.'));
    }
    doc.append(wul);

    for (const k of NAVY_UNIT_KEYS) {
      const U = UNITS[k], L = by[k] || [];
      if (!U) continue;
      const rep = def.unitReports[k] || unitReadiness(G, k, L);
      doc.append(el('h3', null, U.n + (U.tab ? ' \u00b7 ' + U.tab[0] + ' tab' : '') + ' — ' + rep.cRating + ' (' + rep.overall + '%, ' + rep.present + '/' + rep.count + ' present)'));
      if (!L.length) { doc.append(el('p', { style: { opacity: '0.7' } }, U.tab ? 'No one has yet met the standard: ' + U.why + '.' : 'No officers posted.')); continue; }
      const ul = el('ul');
      for (const st of L) {
        const br = memberBrief(M, st, day, h, wx);
        const rec = br.rec;
        const rateTag = rec?.rating ? formatNavalRate(6, rec.rating) + ' ' + (NAVY_RATINGS[rec.rating]?.name || '') : '';
        const rot = rec ? (rec.dutyType === 'sea' ? 'Sea Duty' : 'Shore Duty') + ', PRD Day ' + rec.prdDay : '';
        ul.append(el('li', null, st.rank + ' ' + serviceName(st.name) + (rateTag ? ' [' + rateTag + ']' : '') + ' (' + rot + ') — ' + br.statusLine));
      }
      doc.append(ul);
    }

    if (M?.rotationLog?.length) {
      doc.append(el('h3', null, 'Recent Sea-Shore Rotations (NAVPERS 1306-102)'));
      const rul = el('ul');
      for (const r of M.rotationLog.slice(0, 5)) rul.append(el('li', null, 'Day ' + r.day + ': ' + serviceName(r.name) + ' rotated to ' + r.to + ' (next PRD Day ' + r.nextPrd + ')'));
      doc.append(rul);
    }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}
