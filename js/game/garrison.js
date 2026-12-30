// Fort Steadfast & Esopus Navy Yard garrisons: who is posted at each installation (game/commands.js), the duty boards
// by each Headquarters door that list them, and the serving officers on post while anyone is near: graduates posted to
// their commands in field/service dress with their own name tapes, shoulder tabs and earned ribbons. Mornings they fall
// in on parade by command; the rest of the day they are at their barracks block, motor pool, range, piers or yard HQ;
// at night a four-officer Watch and Gate Guard holds the post. Nobody is invented: every officer here is a graduate of
// the service academies whose record put them on the roll.
import { el } from '../util.js';
import { randomLook } from '../actors/rig.js';
import { UNITS, BASE_NAME, NAVY_YARD_NAME, AIR_BASE_NAME, ensurePostings } from './commands.js';
import { FORT, BLOCKS } from '../world/fortsteadfast.js';
import { earnedRack, rackStripes } from './ribbons.js';
import { serviceOf } from './academyservice.js';

const ribbonsFor = (G, st) => rackStripes(earnedRack(G, st.name, { veteran: true, branch: st.acad === 'naval' ? 'navy' : st.acad === 'air' ? 'air' : 'army', officer: true }));

const LIVE = { fort: [], navy: [] };
const OFF = { Lieutenant: 12, Captain: 13, Major: 14, 'Lieutenant Colonel': 15, Colonel: 16, Ensign: 11, 'Lieutenant (jg)': 12, 'Lieutenant Commander': 14, Commander: 15 };
const ARMY_RANKS = ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'];
const NAVY_RANKS = ['Ensign', 'Lieutenant (jg)', 'Lieutenant', 'Lieutenant Commander', 'Commander', 'Captain'];
const AIR_RANKS = ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'];
const NAVY_UNIT_KEYS = ['raider', 'marine', 'sub', 'line_navy'];
const FORT_UNIT_KEYS = ['ranger', 'sf', 'airborne', 'sapper', 'pathfinder', 'line_army'];
const SERVICE_PREFIX = /^(?:(?:Cadet|Cdt\.?|Midshipman|Second Lieutenant|First Lieutenant|Lieutenant Junior Grade|Lieutenant Commander|Lieutenant Colonel|Lieutenant General|Lieutenant|Ensign|Captain|Major|Colonel|Brigadier General|Private First Class|Private|Lance Corporal|Corporal|Staff Sergeant|Sergeant Major|Master Sergeant|Sergeant|Petty Officer Third Class|Petty Officer Second Class|Petty Officer First Class|Chief Petty Officer|Senior Chief Petty Officer|Master Chief Petty Officer|Seaman Recruit|Seaman Apprentice|Seaman)\s+)+/i;
export const serviceName = (name) => String(name || '').replace(SERVICE_PREFIX, '').trim();

function ensureRoll(G) {
  if (!G?.career?.s) return [];
  try { serviceOf(G); } catch (e) { /* */ }
  try { ensurePostings(G, G.career.s.day || 1); } catch (e) { /* */ }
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

// Where a Fort Steadfast officer stands at this hour (morning parade, command duties, or night watch)
function placeFort(st, i, h, day) {
  if (!day) {
    const gx = FORT.gx || 470, z0 = FORT.z0 || 40;
    const spots = [
      { x: gx - 4.2, z: z0 + 3.2, yaw: Math.PI, doing: 'on gate watch at ' + BASE_NAME },
      { x: gx + 4.2, z: z0 + 3.2, yaw: Math.PI, doing: 'on gate watch at ' + BASE_NAME },
      { x: (FORT.hq.x0 + FORT.hq.x1) / 2 - 2.5, z: FORT.hq.z0 - 2.5, yaw: Math.PI, doing: 'Watch Officer at Post Headquarters' },
      { x: (FORT.hq.x0 + FORT.hq.x1) / 2 + 2.5, z: FORT.hq.z0 - 2.5, yaw: Math.PI, doing: 'on night duty at Post Headquarters' },
    ];
    return spots[i % spots.length];
  }
  const b = BLOCKS.find((x) => x.k === st.unit.k) || BLOCKS[BLOCKS.length - 1];
  if (h >= 7 && h < 8.5) {
    const file = Math.max(0, BLOCKS.findIndex((x) => x.k === st.unit.k)), rank = i % 6, P = FORT.parade;
    return { x: P.x0 + 8 + file * 9, z: P.z0 + 8 + rank * 2.2, yaw: 0, doing: 'on morning parade with the ' + st.unit.n };
  }
  const k = (i * 7 + Math.floor(h) * 3) % 4;
  if (k === 0 && (st.unit.k === 'ranger' || st.unit.k === 'sf' || st.unit.k === 'pathfinder')) { const R = FORT.range; return { x: R.x0 + 4 + (i % 12) * 5, z: R.z0 + 3.2, yaw: 0, doing: 'on the rifle range' }; }
  if (k === 1 && (st.unit.k === 'sapper' || st.unit.k === 'airborne' || st.unit.k === 'line_army')) { const M = FORT.motor; return { x: M.x0 + 4 + (i % 5) * 8, z: M.z1 - 6.8, yaw: Math.PI, doing: 'at the motor pool' }; }
  return { x: (b.x0 + b.x1) / 2 - 3 + (i % 4) * 2, z: b.z0 - 3.5 - (i % 3) * 0.9, yaw: Math.PI, doing: 'at the ' + st.unit.n + ' block' };
}

// Where a Navy Yard officer stands at this hour (reads G.city.navyYard geometry dynamically when present)
function placeNavy(Y, st, i, h, day) {
  const cx = (Y.x0 + Y.x1) / 2, cz = (Y.z0 + Y.z1) / 2;
  const gx = Y.gate?.x ?? Y.gx ?? cx, gz = Y.gate?.z ?? Y.z0;
  const hq = Y.hq || { x0: cx - 14, x1: cx + 14, z0: cz - 8, z1: cz + 8 };
  const pier = Y.pier || Y.dock || { x0: Y.x0 + 14, x1: Y.x1 - 14, z0: Y.z1 - 26, z1: Y.z1 - 6 };
  const parade = Y.parade || { x0: cx - 22, x1: cx + 22, z0: Y.z0 + 18, z1: Y.z0 + 42 };
  if (!day) {
    const spots = [
      { x: gx - 3.8, z: gz + 3.2, yaw: Math.PI, doing: 'on gate watch at ' + NAVY_YARD_NAME },
      { x: gx + 3.8, z: gz + 3.2, yaw: Math.PI, doing: 'on gate watch at ' + NAVY_YARD_NAME },
      { x: (hq.x0 + hq.x1) / 2 - 2.2, z: hq.z0 - 2.4, yaw: Math.PI, doing: 'Officer of the Deck at Yard Headquarters' },
      { x: (pier.x0 + pier.x1) / 2, z: pier.z0 + 3, yaw: 0, doing: 'on pier watch at ' + NAVY_YARD_NAME },
    ];
    return spots[i % spots.length];
  }
  if (h >= 7 && h < 8.5) {
    const file = Math.max(0, NAVY_UNIT_KEYS.indexOf(st.unit.k)), rank = i % 5;
    return { x: parade.x0 + 6 + file * 8, z: parade.z0 + 6 + rank * 2.2, yaw: 0, doing: 'at morning quarters with ' + st.unit.n };
  }
  const blocks = Array.isArray(Y.blocks) ? Y.blocks : [];
  const b = blocks.find((x) => x.k === st.unit.k);
  const k = (i * 5 + Math.floor(h) * 3) % 3;
  if (k === 0) return { x: pier.x0 + 6 + (i % 6) * 6, z: pier.z0 + 4 + (i % 2) * 3, yaw: 0, doing: 'inspecting the piers for ' + st.unit.n };
  if (k === 1 && b) return { x: (b.x0 + b.x1) / 2 - 2 + (i % 3) * 2, z: b.z0 - 2.8, yaw: Math.PI, doing: 'at the ' + st.unit.n + ' quarters' };
  return { x: (hq.x0 + hq.x1) / 2 - 6 + (i % 5) * 3, z: hq.z0 - 3.2 - (i % 2) * 1.4, yaw: Math.PI, doing: 'on yard duty with ' + st.unit.n };
}

function lookFor(G, st) {
  const citizen = (G.seed?.npcs || []).find((p) => serviceName(p?.name) === serviceName(st.name) && Array.isArray(p.look));
  const L = citizen ? citizen.look.slice() : randomLook(st.seed || 1, { fem: !!st.fem });
  const navy = st.acad === 'naval' || UNITS[st.unit?.k]?.b === 'navy';
  const air = st.acad === 'air' || UNITS[st.unit?.k]?.b === 'air';
  L[29] = 11; L[22] = 0; L[25] = null; L[26] = null; L[27] = 0; L[28] = null; L[30] = 0; L[31] = 0; L[34] = 0; L[35] = 0; L[36] = 1;
  L[33] = navy ? 21 : air ? 31 : 0; L[37] = navy ? 0 : (OFF[st.rank] || 12);
  try { L[32] = ribbonsFor(G, st); } catch (e) { L[32] = []; }
  return L;
}

function clear(G, slot) { for (const n of LIVE[slot].splice(0)) { try { G.cast.remove(n); } catch (e) { /* */ } } }

function syncPost(G, slot, bounds, list, placeFn, prefix, h, day) {
  const p = G.player?.body?.pos; if (!p || !G.cast?.spawn || !bounds) return;
  const near = p.x > bounds.x0 - 65 && p.x < bounds.x1 + 65 && p.z > bounds.z0 - 55 && p.z < bounds.z1 + 55;
  if (!near) { if (LIVE[slot].length) clear(G, slot); return; }
  const want = list.slice(0, day ? 18 : 4);
  const key = want.map((s) => s.id).join(',') + '|' + (day ? (h >= 7 && h < 8.5 ? 'p' : Math.floor(h)) : 'n');
  if (G['_garrKey_' + slot] === key && LIVE[slot].length) return;
  G['_garrKey_' + slot] = key; clear(G, slot);
  want.forEach((st, i) => {
    const at = placeFn(st, i, h, day);
    const name = serviceName(st.name);
    let n;
    try {
      n = G.cast.spawn({ id: prefix + ':' + st.id, name, title: `${st.rank} \u00b7 ${st.unit.n}`, role: 'public', seed: st.seed, look: lookFor(G, st), party: 'IND', x: at.x, y: 0.05, z: at.z, yaw: at.yaw, tie: 0x2a2c22 });
    } catch (e) { return; }
    if (!n) return;
    n.dressLock = true; n.keepDoing = true;
    n.doing = at.doing; n.call = st.rank + ' ' + name.split(' ').slice(-1)[0];
    n.script = { type: 'spot', key: prefix + ':' + st.id + ':' + key, x: at.x, y: n.pos.y, z: at.z, yaw: at.yaw };
    LIVE[slot].push(n);
  });
}

function sync(G) {
  const h = ((G.clock?.minute ?? 0) % 1440) / 60, day = h >= 6 && h < 21;
  syncPost(G, 'fort', FORT, posted(G), placeFort, 'fort', h, day);
  const Y = G.city?.navyYard;
  if (Y && Number.isFinite(Y.x0)) {
    syncPost(G, 'navy', Y, navyPosted(G), (st, i, hr, d) => placeNavy(Y, st, i, hr, d), 'navyyard', h, day);
  }
}

export function startGarrison(G) {
  try { ensureRoll(G); } catch (e) { console.warn('garrison init', e); }
  setInterval(() => { try { if (G.running !== false) sync(G); } catch (e) { console.warn('garrison', e); } }, 4000);
}

function acadLabel(acad) {
  return acad === 'naval' ? 'Naval Academy' : acad === 'air' ? 'Air Force Academy' : 'Military College';
}

// Duty board by Fort Steadfast Post Headquarters
export function garrisonSheet(G) {
  const P = posted(G);
  const by = {}; for (const st of P) (by[st.unit.k] ||= []).push(st);
  const away = allPosted(G).filter((st) => UNITS[st.unit.k]?.where !== BASE_NAME);
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 Post Headquarters'), el('h2', null, 'The duty board'));
    doc.append(el('p', null, `${P.length} officers of the academies posted here.` + (away.length ? ` ${away.length} more serve at ${NAVY_YARD_NAME} and away posts.` : '') + ' Places in the tabbed commands are won on the record and lost to stronger candidates.'));
    for (const k of FORT_UNIT_KEYS) {
      const U = UNITS[k], L = by[k] || [];
      if (!U) continue;
      doc.append(el('h3', null, U.n + (U.tab ? ' \u00b7 ' + U.tab[0] + ' tab' : '') + ` (${L.length}${U.cap ? ' of ' + U.cap + ' places' : ''})`));
      if (!L.length) { doc.append(el('p', { style: { opacity: '0.7' } }, U.tab ? 'No one has yet met the standard: ' + U.why + '.' : 'No officers posted.')); continue; }
      const ul = el('ul'); for (const st of L) ul.append(el('li', null, `${st.rank} ${serviceName(st.name)} (${acadLabel(st.acad)}) \u2014 ${st.unit.why}`)); doc.append(ul);
    }
    if (away.length) { doc.append(el('h3', null, 'Serving elsewhere')); const ul = el('ul'); for (const st of away) ul.append(el('li', null, `${st.rank} ${serviceName(st.name)}: ${st.unit.n}, ${st.unit.where}`)); doc.append(ul); }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}

// Duty board by Esopus Navy Yard Command Headquarters
export function navyYardSheet(G) {
  const P = navyPosted(G);
  const by = {}; for (const st of P) (by[st.unit.k] ||= []).push(st);
  const fortN = posted(G).length;
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, NAVY_YARD_NAME + ' \u00b7 Yard Command Headquarters'), el('h2', null, 'The Navy Yard duty board'));
    doc.append(el('p', null, `${P.length} naval officers posted to ${NAVY_YARD_NAME}.` + (fortN ? ` ${fortN} officers serve at ${BASE_NAME}.` : '') + ' Places in Sea Raiders, Fleet Marines, and Submarines are won on the record.'));
    for (const k of NAVY_UNIT_KEYS) {
      const U = UNITS[k], L = by[k] || [];
      if (!U) continue;
      doc.append(el('h3', null, U.n + (U.tab ? ' \u00b7 ' + U.tab[0] + ' tab' : '') + ` (${L.length}${U.cap ? ' of ' + U.cap + ' places' : ''})`));
      if (!L.length) { doc.append(el('p', { style: { opacity: '0.7' } }, U.tab ? 'No one has yet met the standard: ' + U.why + '.' : 'No officers posted.')); continue; }
      const ul = el('ul'); for (const st of L) ul.append(el('li', null, `${st.rank} ${serviceName(st.name)} (${acadLabel(st.acad)}) \u2014 ${st.unit.why}`)); doc.append(ul);
    }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}
