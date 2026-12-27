// Fort Steadfast's garrison: who is posted there (game/commands.js), the duty board by the Headquarters door that lists
// them, and the people themselves on the post while anyone is near: the graduates posted to its commands, in field
// dress with their own name tapes, tabs and ribbons. Mornings they fall in on the parade ground by command; the rest of
// the day they are at their own block, the motor pool or the range by their command's work. Nobody is invented: every
// soldier here is a graduate of the academies whose record put them here.
import { el } from '../util.js';
import { randomLook } from '../actors/rig.js';
import { UNITS, BASE_NAME } from './commands.js';
import { FORT, BLOCKS } from '../world/fortsteadfast.js';
import { earnedRack, rackStripes } from './ribbons.js';
const ribbonsFor = (G, st) => rackStripes(earnedRack(G, st.name, { veteran: true, branch: st.acad === 'naval' ? 'navy' : 'army', officer: true }));

const LIVE = [];
const OFF = { Lieutenant: 12, Captain: 13, Major: 14, 'Lieutenant Colonel': 15, Colonel: 16, Ensign: 11, 'Lieutenant (jg)': 12, 'Lieutenant Commander': 14, Commander: 15 };
const ARMY_RANKS = ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'];
const NAVY_RANKS = ['Ensign', 'Lieutenant (jg)', 'Lieutenant', 'Lieutenant Commander', 'Commander', 'Captain'];
const SERVICE_PREFIX = /^(?:(?:Cadet|Cdt\.?|Midshipman|Second Lieutenant|First Lieutenant|Lieutenant Junior Grade|Lieutenant Commander|Lieutenant Colonel|Lieutenant General|Lieutenant|Ensign|Captain|Major|Colonel|Brigadier General|Private First Class|Private|Lance Corporal|Corporal|Staff Sergeant|Sergeant Major|Master Sergeant|Sergeant|Petty Officer Third Class|Petty Officer Second Class|Petty Officer First Class|Chief Petty Officer|Senior Chief Petty Officer|Master Chief Petty Officer|Seaman Recruit|Seaman Apprentice|Seaman)\s+)+/i;
export const serviceName = (name) => String(name || '').replace(SERVICE_PREFIX, '').trim();
export function posted(G) {
  return (G.career?.s?.acadService?.students || []).filter((st) => st.status !== 'student' && st.path?.k === 'career' && st.unit && UNITS[st.unit.k]?.where === BASE_NAME);
}
export function commandingRoster(G, branch = 'army') {
  const ranks = branch === 'navy' ? NAVY_RANKS : ARMY_RANKS;
  return posted(G)
    .filter((st) => UNITS[st.unit.k]?.b === branch && ranks.includes(st.rank))
    .map((st) => ({ ...st, displayName: serviceName(st.name) }))
    .filter((st) => st.displayName)
    .sort((a, b) => ranks.indexOf(b.rank) - ranks.indexOf(a.rank) || (a.path.since || 0) - (b.path.since || 0) || a.displayName.localeCompare(b.displayName));
}
// where a soldier is at this hour: on parade in the morning, then about their command's work
function placeOf(st, i, h) {
  const b = BLOCKS.find((x) => x.k === st.unit.k) || BLOCKS[BLOCKS.length - 1];
  if (h >= 7 && h < 8.5) {   // morning parade: each command a file, in order of the blocks
    const file = Math.max(0, BLOCKS.findIndex((x) => x.k === st.unit.k)), rank = i % 6, P = FORT.parade;
    return { x: P.x0 + 8 + file * 9, z: P.z0 + 8 + rank * 2.2, yaw: 0, doing: 'on morning parade with the ' + st.unit.n };
  }
  const k = (i * 7 + h * 3) % 4 | 0;
  if (k === 0 && (st.unit.k === 'ranger' || st.unit.k === 'marine' || st.unit.k === 'sf' || st.unit.k === 'raider')) { const R = FORT.range; return { x: R.x0 + 4 + (i % 12) * 5, z: R.z0 + 3.2, yaw: 0, doing: 'on the rifle range' }; }
  if (k === 1 && (st.unit.k === 'sapper' || st.unit.k === 'airborne' || st.unit.k === 'line_army')) { const M = FORT.motor; return { x: M.x0 + 4 + (i % 5) * 8, z: M.z1 - 6.8, yaw: Math.PI, doing: 'at the motor pool' }; }
  return { x: (b.x0 + b.x1) / 2 - 3 + (i % 4) * 2, z: b.z0 - 3.5 - (i % 3) * 0.9, yaw: Math.PI, doing: 'at the ' + st.unit.n + ' block' };
}
function lookFor(G, st) {
  const citizen = (G.seed?.npcs || []).find((p) => serviceName(p?.name) === serviceName(st.name) && Array.isArray(p.look));
  const L = citizen ? citizen.look.slice() : randomLook(st.seed || 1, { fem: !!st.fem });
  const navy = st.acad === 'naval';
  L[29] = 11; L[22] = 0; L[25] = null; L[26] = null; L[27] = 0; L[28] = null; L[30] = 0; L[31] = 0; L[34] = 0; L[35] = 0; L[36] = 1;
  L[33] = navy ? 21 : 0; L[37] = navy ? 0 : (OFF[st.rank] || 12);
  try { L[32] = ribbonsFor(G, st); } catch (e) { L[32] = []; }
  return L;
}
function clear(G) { for (const n of LIVE.splice(0)) { try { G.cast.remove(n); } catch (e) { /* */ } } }
function sync(G) {
  const p = G.player?.body?.pos; if (!p || !G.cast?.spawn) return;
  const near = p.x > FORT.x0 - 60 && p.x < FORT.x1 + 60 && p.z > FORT.z0 - 50 && p.z < FORT.z1 + 50;
  const h = ((G.clock?.minute ?? 0) % 1440) / 60, day = h >= 6 && h < 21;
  if (!near || !day) { if (LIVE.length) clear(G); return; }
  const want = posted(G).slice(0, 18), key = want.map((s) => s.id).join(',') + '|' + (h >= 7 && h < 8.5 ? 'p' : Math.floor(h));
  if (G._fortKey === key && LIVE.length) return;
  G._fortKey = key; clear(G);
  want.forEach((st, i) => {
    const at = placeOf(st, i, h);
    const name = serviceName(st.name);
    let n; try { n = G.cast.spawn({ id: 'fort:' + st.id, name, title: `${st.rank} \u00b7 ${st.unit.n}`, role: 'public', seed: st.seed, look: lookFor(G, st), party: 'IND', x: at.x, y: 0.05, z: at.z, yaw: at.yaw, tie: 0x2a2c22 }); } catch (e) { return; }
    if (!n) return;
    n.dressLock = true; n.keepDoing = true;
    n.doing = at.doing; n.call = st.rank + ' ' + name.split(' ').slice(-1)[0];
    n.script = { type: 'spot', key: 'fort:' + st.id + ':' + key, x: at.x, y: n.pos.y, z: at.z, yaw: at.yaw };
    LIVE.push(n);
  });
}
export function startGarrison(G) {
  setInterval(() => { try { if (G.running !== false) sync(G); } catch (e) { console.warn('garrison', e); } }, 4000);
}

// the duty board by the Headquarters door: every command on the post and who serves in it
export function garrisonSheet(G) {
  const P = posted(G);
  const by = {}; for (const st of P) (by[st.unit.k] ||= []).push(st);
  const away = (G.career?.s?.acadService?.students || []).filter((st) => st.path?.k === 'career' && st.unit && UNITS[st.unit.k]?.where !== BASE_NAME);
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 Post Headquarters'), el('h2', null, 'The duty board'));
    doc.append(el('p', null, `${P.length} officers of the academies posted here.` + (away.length ? ` ${away.length} more serve away from the post.` : '') + ' Places in the tabbed commands are won on the record and lost to stronger candidates.'));
    for (const b of BLOCKS) {
      const U = UNITS[b.k], L = by[b.k] || [];
      doc.append(el('h3', null, U.n + (U.tab ? ' \u00b7 ' + U.tab[0] + ' tab' : '') + ` (${L.length}${U.cap ? ' of ' + U.cap + ' places' : ''})`));
      if (!L.length) { doc.append(el('p', { style: { opacity: '0.7' } }, U.tab ? 'No one has yet met the standard: ' + U.why + '.' : 'No officers posted.')); continue; }
      const ul = el('ul'); for (const st of L) ul.append(el('li', null, `${st.rank} ${serviceName(st.name)} (${st.acad === 'naval' ? 'Naval Academy' : 'Military College'}) \u2014 ${st.unit.why}`)); doc.append(ul);
    }
    if (away.length) { doc.append(el('h3', null, 'Serving elsewhere')); const ul = el('ul'); for (const st of away) ul.append(el('li', null, `${st.rank} ${st.name}: ${st.unit.n}, ${st.unit.where}`)); doc.append(ul); }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}
