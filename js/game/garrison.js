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
const SHIFTS = ['00:00\u201306:00', '06:00\u201312:00', '12:00\u201318:00', '18:00\u201324:00'];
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
export function guardRoster(G, minute = G.clock?.minute ?? 0) {
  const P = posted(G);
  if (!P.length) return [];
  const m = ((minute % 1440) + 1440) % 1440, shift = Math.floor(m / 360), day = G.career?.s?.day || 1;
  const start = ((day * 4 + shift) * 2) % P.length, count = Math.min(2, P.length), guards = [];
  for (let i = 0; i < count; i++) guards.push(P[(start + i) % P.length]);
  return guards;
}
// where a soldier is at this hour: on parade in the morning, then about their command's work
function placeOf(st, i, h, guardIndex = -1, shift = 0) {
  if (guardIndex >= 0) return { x: FORT.gx + (guardIndex ? 3.5 : -3.5), z: FORT.z0 + 1.2, yaw: Math.PI, doing: 'on the ' + SHIFTS[shift] + ' gate watch', guard: true };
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
  const minute = ((G.clock?.minute ?? 0) % 1440 + 1440) % 1440, h = minute / 60, day = h >= 6 && h < 21;
  if (!near) { if (LIVE.length) clear(G); return; }
  const roster = posted(G), guards = guardRoster(G, minute), guardIds = new Set(guards.map((st) => st.id));
  const regular = day ? roster.slice(0, 18).filter((st) => !guardIds.has(st.id)) : [];
  const shift = Math.floor(minute / 360);
  const want = [
    ...regular.map((st, i) => ({ st, at: placeOf(st, i, h) })),
    ...guards.map((st, i) => ({ st, at: placeOf(st, i, h, i, shift) })),
  ];
  const key = want.map((x) => x.st.id).join(',') + '|' + (G.career?.s?.day || 1) + ':' + shift + ':' + (day ? Math.floor(h) : 'night');
  if (G._fortKey === key && (LIVE.length || !want.length)) return;
  G._fortKey = key; clear(G);
  want.forEach(({ st, at }) => {
    const name = serviceName(st.name);
    let n; try { n = G.cast.spawn({ id: 'fort:' + st.id, name, title: `${st.rank} \u00b7 ${st.unit.n}${at.guard ? ' \u00b7 Gate Guard' : ''}`, role: 'public', seed: st.seed, look: lookFor(G, st), party: 'IND', x: at.x, y: 0.05, z: at.z, yaw: at.yaw, tie: 0x2a2c22 }); } catch (e) { return; }
    if (!n) return;
    n.dressLock = true; n.keepDoing = true;
    n.doing = at.doing; n.call = st.rank + ' ' + name.split(' ').slice(-1)[0];
    if (at.guard) n.guardShift = shift;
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
  const minute = ((G.clock?.minute ?? 0) % 1440 + 1440) % 1440, guards = guardRoster(G, minute), shift = Math.floor(minute / 360);
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 Post Headquarters'), el('h2', null, 'The duty board'));
    doc.append(el('p', null, `${P.length} officers of the academies posted here.` + (away.length ? ` ${away.length} more serve away from the post.` : '') + ' Places in the tabbed commands are won on the record and lost to stronger candidates.'));
    doc.append(el('h3', null, 'Gate watch \u00b7 ' + SHIFTS[shift]));
    doc.append(el('p', null, guards.length ? guards.map((st) => `${st.rank} ${serviceName(st.name)} \u00b7 ${st.unit.n}`).join('; ') : 'No officers are posted to the gate watch.'));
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

export function barracksSheet(G, unitKey) {
  const U = UNITS[unitKey], P = posted(G).filter((st) => st.unit.k === unitKey);
  const minute = ((G.clock?.minute ?? 0) % 1440 + 1440) % 1440, h = minute / 60;
  const routine = h < 6 ? 'lights out in quarters' : h < 7 ? 'breakfast and morning muster' : h < 8.5 ? 'morning parade' : h < 17 ? 'training, duty and instruction' : h < 21 ? 'evening meal and liberty' : 'back in quarters';
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 ' + (U?.n || 'Barracks')), el('h2', null, 'Quarter roll'));
    doc.append(el('p', null, 'Current routine: ' + routine + '. ' + P.length + ' academy graduates are assigned to this command.'));
    if (!P.length) doc.append(el('p', null, 'No officers are currently posted to these quarters.'));
    else {
      const ul = el('ul');
      for (const st of P) ul.append(el('li', null, `${st.rank} ${serviceName(st.name)} \u2014 ${st.path?.where || st.unit.where}${st.ribbons?.length ? '; earned ' + st.ribbons.map((r) => r.id).join(', ') : ''}`));
      doc.append(ul);
    }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}

const MOTOR_CHECK = [
  { q: 'Before starting a cold lorry, what is the first safe check?', a: ['Start it at once so the engine warms while you inspect.', 'Walk around it and check for leaks, loose gear and people in the path.', 'Sound the horn and assume the bay is clear.'], correct: 1 },
  { q: 'The brake pedal feels soft during the test. What do you do?', a: ['Drive slowly and ask the passenger to watch the brakes.', 'Pump the pedal and dispatch it without recording the defect.', 'Report the fault and keep the vehicle out of service.'], correct: 2 },
  { q: 'A loaded lorry is ready to leave the post. What must be checked?', a: ['The load is secured and within capacity; the route and crew are briefed.', 'The load is pushed to the rear so it unloads faster.', 'The driver can leave without a route if the engine runs.'], correct: 0 },
  { q: 'A tyre is visibly damaged but still inflated. What is the correct action?', a: ['Use it for a short trip and check again afterward.', 'Mark the vehicle unserviceable until the tyre is examined and repaired.', 'Add more air and leave the defect off the log.'], correct: 1 },
];
export async function motorPoolTrial(G) {
  if (G._motorPoolTrial) return;
  G._motorPoolTrial = true;
  try {
    const start = await G.ui.say({ name: 'Motor-pool instructor', role: BASE_NAME, line: 'A vehicle is not ready because it starts. Make the inspection, protect the crew and record defects before dispatch.', choices: [{ t: 'Take the driver inspection' }, { t: 'Not now' }] });
    G.ui.endTalk();
    if (start !== 0) return;
    let score = 0;
    for (const q of MOTOR_CHECK) {
      const answer = await G.ui.say({ name: 'Motor-pool instructor', role: 'Driver inspection', line: q.q, choices: q.a.map((t) => ({ t })) });
      G.ui.endTalk();
      if (!Number.isInteger(answer) || answer < 0 || answer >= q.a.length) return;
      if (answer === q.correct) score++;
    }
    const s = G.career.s, F = (s.fortService ||= {}), R = (F.motor ||= { attempts: 0, best: 0, qualified: false, history: [] });
    R.attempts++; R.best = Math.max(R.best, score); R.last = { day: s.day | 0, vehicle: ((s.day - 1) % 8) + 1, score, total: MOTOR_CHECK.length };
    if (score >= 3 && !R.qualified) { R.qualified = true; R.qualifiedDay = s.day | 0; }
    R.history.unshift(R.last); if (R.history.length > 20) R.history.length = 20;
    G.career.log?.(`Completed the Fort Steadfast driver inspection: ${score} of ${MOTOR_CHECK.length}.`, 'town');
    G.ui.toast?.(`${score} of ${MOTOR_CHECK.length} on the driver inspection.${R.qualified ? ' Driver qualification recorded.' : ' Three correct answers are required to qualify.'}`, 5000);
  } finally { G.ui.endTalk(); G._motorPoolTrial = false; }
}

export function motorPoolSheet(G) {
  const P = posted(G), drivers = P.filter((st) => ['sapper', 'airborne', 'line_army'].includes(st.unit.k));
  const record = G.career?.s?.fortService?.motor;
  const day = G.career?.s?.day | 0, inspected = record?.last?.day === day ? record.last : null;
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 Motor Pool'), el('h2', null, 'Dispatch and inspection'));
    doc.append(el('p', null, 'Eight lorries are assigned to the post. The driver checks the vehicle, brakes, tyres and load before it leaves the yard.'));
    doc.append(el('h3', null, 'Drivers and mechanics'));
    if (drivers.length) {
      const ul = el('ul'); for (const st of drivers) ul.append(el('li', null, `${st.rank} ${serviceName(st.name)} \u00b7 ${st.unit.n}`)); doc.append(ul);
    } else doc.append(el('p', null, 'No drivers or mechanics are posted here today.'));
    doc.append(el('p', null, inspected ? `Today's inspection: Lorry ${inspected.vehicle}, ${inspected.score}/${inspected.total}.` : 'No inspection has been entered for today.'));
    if (record) doc.append(el('p', null, `${record.attempts || 0} inspections \u00b7 best ${record.best || 0}/${MOTOR_CHECK.length}${record.qualified ? ' \u00b7 driver qualification earned' : ''}.`));
    doc.append(el('div', { class: 'acts' },
      el('button', { class: 'btn primary', onclick: () => { done(null); motorPoolTrial(G); } }, 'Take driver inspection'),
      el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}
