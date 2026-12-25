// JAP-106: emergent street crime and autonomous real-citizen street police patrols.
// Hardship in the town (town_condition.js) drives desperation, and desperation produces street crime: pickpocketing,
// vandalism, disturbances. Each incident leaves a visible mark in the street (a dropped purse and scattered coins, a
// smashed crate and paint on a wall, an overturned stall) and stays there, unchecked, until a funded patrol deals with it.
// The officers are real named citizens of the world roster (G.seed.npcs). How many can be deployed depends on what the
// village, town and county actually fund (local_gov.js policeFunding). Officers work real shifts (day, late, night),
// walk beats along the streets on their own, decide for themselves what to attend to, enforce the ordinances their
// councils have enacted (local_gov.js) and traffic infractions, and hold emergent conversations with the citizens they
// meet, in words from the offline generative speech engine when it is present. Each officer learns from outcomes:
// what they handled, what they missed, and how citizens answered them changes how they act next time.
// State lives in G.career.s.streetPolice (compact, capped).
import { rng, clamp, bus } from '../util.js';

const S = (G) => G?.career?.s;
const r3 = (x) => Math.round(x * 1000) / 1000;
const hash = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const minuteOf = (G) => (((G.clock?.minute ?? 600) % 1440) + 1440) % 1440;

// beats: loops of points on the Esopus streets (east bank Front Street, west bank Water Street and the north side)
const BEATS = [
  [[1136, 7], [1190, 7], [1250, 7], [1300, 7], [1300, -7], [1250, -7], [1190, -7], [1136, -7]],
  [[905, 57], [950, 57], [1000, 57], [1045, 57], [1045, 43], [1000, 43], [950, 43], [905, 43]],
  [[905, -43], [940, -43], [975, -43], [975, -57], [940, -57], [905, -57]],
  [[1140, 57], [1200, 57], [1260, 57], [1310, 57], [1310, 43], [1260, 43], [1200, 43], [1140, 43]],
];
const SHIFTS = { day: [6, 14], late: [14, 22], night: [22, 30] };
const KINDS = {
  pickpocket: { w: 0.45, label: 'a purse snatched' },
  vandalism: { w: 0.3, label: 'a shop front vandalised' },
  disturbance: { w: 0.25, label: 'a disturbance in the street' },
};
const MAX_OFFICERS = 8;

async function pool(G) {
  try { const LG = await import('./local_gov.js'); return LG.citizenPool(G); } catch (e) {
    return (G?.seed?.npcs || []).filter((c) => c?.name && c.name !== G.seed?.you?.name);
  }
}
async function funding(G) { try { const LG = await import('./local_gov.js'); return LG.policeFunding(G); } catch (e) { return 1; } }
async function ordinances(G) {
  try { const LG = await import('./local_gov.js'); return LG.chainFor(G).flatMap((p) => (p.ordinances || []).map((o) => ({ ...o, by: p.name }))); } catch (e) { return []; }
}

export function streetPoliceOf(G) {
  const s = S(G); if (!s) return null;
  if (!s.streetPolice || s.streetPolice.v !== 1) s.streetPolice = { v: 1, day: s.day || 1, officers: [], incidents: [], talks: [], unchecked: 0, resolved: 0, nextId: 1, hourMark: -1 };
  return s.streetPolice;
}

// officers are real citizens; the roster is fixed once chosen so the same people keep the same beats and learn over time
async function ensureOfficers(G, SP) {
  if (SP.officers.length >= MAX_OFFICERS) return;
  const P = await pool(G); if (!P.length) return;
  const capitol = new Set((S(G).police?.officers || []).map((o) => o.name));
  const cand = P.filter((c) => !capitol.has(c.name) && !SP.officers.some((o) => o.name === c.name));
  const start = hash('streetpolice' + (S(G).day || 1)) % Math.max(1, cand.length);
  const shifts = ['day', 'late', 'night'];
  for (let i = 0; SP.officers.length < MAX_OFFICERS && i < cand.length; i++) {
    const c = cand[(start + i * 11) % cand.length]; if (SP.officers.some((o) => o.name === c.name)) continue;
    const k = SP.officers.length, h = hash(c.name);
    SP.officers.push({ name: c.name, rank: k === 0 ? 'Sergeant' : 'Constable', shift: shifts[k % 3], beat: k % BEATS.length, badge: 2000 + (h % 7000),
      duty: r3(0.45 + (h % 40) / 100), nerve: r3(0.35 + ((h >> 3) % 50) / 100), mercy: r3(0.3 + ((h >> 6) % 60) / 100), fatigue: 0, handled: 0, missed: 0, wp: 0 });
  }
}

// how many officers the funding pays for
export function deployedCount(fund) { return clamp(Math.floor(fund * 4 + 0.001), 0, MAX_OFFICERS); }
function onShift(G, o) {
  const h = minuteOf(G) / 60, [a, b] = SHIFTS[o.shift];
  return (h >= a && h < b) || (b > 24 && h + 24 >= a && h + 24 < b);
}
export async function activeOfficers(G) {
  const SP = streetPoliceOf(G); if (!SP) return [];
  const n = deployedCount(await funding(G));
  return SP.officers.slice(0, n).filter((o) => onShift(G, o));
}

// ------------------------------------------------------------------ crime
function hardship(G) { return S(G).townCondition?.towns?.Esopus?.hardship ?? 0.3; }
const SPOTS = [[1150, 3], [1200, -4], [1260, 4], [1295, -3], [930, 52], [990, 48], [1035, 53], [915, -48], [960, -52], [1180, 50], [1250, 46]];

function maybeCrime(G, SP, coverage, hour) {
  const s = S(G), hd = hardship(G);
  const desperation = clamp((hd - 0.35) / 0.5, 0, 1);
  const night = hour >= 21 || hour < 5;
  const r = rng('crime:' + s.day + ':' + hour);
  const p = (0.015 + desperation * 0.16) * (night ? 1.35 : 1) * (1 - coverage * 0.55);
  if (r() > p) return null;
  let x = r(), kind = 'disturbance';
  for (const [k, d] of Object.entries(KINDS)) { if (x < d.w) { kind = k; break; } x -= d.w; }
  if (night && kind === 'pickpocket' && r() < 0.4) kind = 'disturbance';
  const [px, pz] = SPOTS[Math.floor(r() * SPOTS.length)];
  const inc = { id: SP.nextId++, d: s.day, h: hour, kind, x: r3(px + (r() - 0.5) * 6), z: r3(pz + (r() - 0.5) * 3), resolved: 0, seen: coverage > 0 ? 1 : 0 };
  SP.incidents.unshift(inc);
  if (SP.incidents.length > 40) SP.incidents.length = 40;
  return inc;
}

// an officer decides, from their own duty, nerve, fatigue and what they have learned, whether to attend and how
function officerResponds(G, o, inc, ords) {
  const r = rng('resp:' + o.name + ':' + inc.id + ':' + S(G).day);
  const learned = clamp((o.handled - o.missed) / 20, -0.3, 0.3);
  const backed = ords.some((x) => x.k === 'patrol' || (inc.kind === 'disturbance' && x.k === 'quiet'));
  const will = o.duty + learned + o.nerve * 0.2 - o.fatigue * 0.4 + (backed ? 0.12 : 0) + (r() - 0.5) * 0.3;
  if (will < 0.45) return null;
  const action = inc.kind === 'pickpocket' ? (o.nerve > 0.55 && r() < 0.6 ? 'gave chase and recovered the purse' : 'took the complaint and searched the street')
    : inc.kind === 'vandalism' ? (o.mercy > 0.6 ? 'found the youths who did it and made them scrub it off' : 'wrote it up and warned the street')
    : (o.mercy > 0.5 ? 'talked the crowd down' : 'cleared the street and moved them on');
  return action;
}

export async function hourTick(G) {
  const SP = streetPoliceOf(G); if (!SP) return;
  const s = S(G), hour = Math.floor(minuteOf(G) / 60), mark = s.day * 24 + hour;
  if (SP.hourMark === mark) return; SP.hourMark = mark;
  await ensureOfficers(G, SP);
  const active = await activeOfficers(G);
  const coverage = clamp(active.length / 3, 0, 1);
  const ords = await ordinances(G);
  maybeCrime(G, SP, coverage, hour);
  // open incidents: an officer on shift near the beat may attend; otherwise they stay visible and unchecked
  for (const inc of SP.incidents) {
    if (inc.resolved) continue;
    let done = false;
    for (const o of active) {
      const act = officerResponds(G, o, inc, ords);
      if (act) { inc.resolved = 1; inc.by = o.name; inc.act = act; inc.rd = s.day; o.handled++; o.duty = r3(clamp(o.duty + 0.01, 0.1, 0.98)); done = true; SP.resolved++; break; }
      o.missed++;
    }
    if (!done && s.day - inc.d >= 6) { inc.resolved = 2; inc.act = 'never answered; the street dealt with it itself'; }   // fades after days, still counted as unchecked
  }
  for (const o of SP.officers) { o.fatigue = r3(clamp(o.fatigue + (active.includes(o) ? 0.03 : -0.05), 0, 1)); }
  // traffic: officers on shift enforce the speed ordinances; recorded as citizen stops, not the player's fines
  if (active.length && (ords.some((x) => x.k === 'carts') || rng('traf:' + mark)() < 0.3)) {
    const r = rng('traf2:' + mark);
    if (r() < 0.25 * active.length) { const o = active[Math.floor(r() * active.length)]; SP.talks.unshift({ d: s.day, h: hour, a: o.name, b: 'a carter', t: 'stopped for speed', k: 'traffic' }); }
  }
  if (SP.talks.length > 30) SP.talks.length = 30;
  const open = SP.incidents.filter((i) => !i.resolved).length;
  SP.unchecked = r3(clamp(open / 6, 0, 1) * (1 - coverage * 0.5));
  dressCrime(G).catch(() => { });
}

// ------------------------------------------------------------------ emergent interactions with citizens
let speech = null, speechTried = false;
async function words(G, officer, citizen, topic) {
  if (!speechTried) { speechTried = true; try { speech = await import('./generative_speech.js'); } catch (e) { speech = null; } }
  if (speech?.generate) { try { const t = speech.generate(G, { name: officer.name, title: officer.rank + ' of the street patrol' }, { intent: 'banter', topic, place: 'the street in Esopus' }); if (t) return t; } catch (e) { } }
  return null;   // no canned line: if the generative engine is absent, the exchange is recorded without quoted words
}
async function meetCitizen(G) {
  const SP = streetPoliceOf(G); if (!SP) return;
  const active = await activeOfficers(G); if (!active.length) return;
  const list = (G.cast?.list || []).filter((n) => n && n.state !== 'gone' && n.name && !n.streetOfficer && !/^(a|an|the)\b/i.test(n.name));
  if (!list.length) return;
  const o = active[Math.floor(Math.random() * active.length)];
  const on = bodies.get(o.name); if (!on) return;
  let best = null, bd = 7;
  for (const n of list) { const d = Math.hypot((n.x ?? 1e9) - on.x, (n.z ?? 1e9) - on.z); if (d < bd) { bd = d; best = n; } }
  if (!best) return;
  const open = SP.incidents.filter((i) => !i.resolved);
  const topic = open.length ? 'law' : hardship(G) > 0.5 ? 'eco' : 'civ';
  // the officer chooses what the meeting is for, from their own temper and the street around them
  const purpose = open.length && o.duty > 0.5 ? 'asked what they saw of ' + KINDS[open[0].kind].label : hardship(G) > 0.55 && o.mercy > 0.45 ? 'asked how they were getting by' : 'passed the time on the beat';
  const said = await words(G, o, best, topic);
  SP.talks.unshift({ d: S(G).day, h: Math.floor(minuteOf(G) / 60), a: o.name, b: best.name, t: purpose, k: 'talk', ...(said ? { said: String(said).slice(0, 160) } : {}) });
  if (SP.talks.length > 30) SP.talks.length = 30;
  o.mercy = r3(clamp(o.mercy + (purpose.startsWith('asked how') ? 0.005 : 0), 0, 1));
  try { G.cast?.bark?.(best, 'pass'); } catch (e) { }
}

// ------------------------------------------------------------------ bodies in the world
const bodies = new Map();   // officer name -> NPC
function dressOfficer(c) {
  const L = Array.isArray(c?.look) ? c.look.slice() : null;
  if (!L) return undefined;
  L[1] = 0x1d2636;   // dark police blue coat
  return L;
}
async function syncBodies(G) {
  if (!G.cast?.spawn) return;
  const SP = streetPoliceOf(G); if (!SP) return;
  const active = new Set((await activeOfficers(G)).map((o) => o.name));
  const P = await pool(G);
  for (const o of SP.officers) {
    const have = bodies.get(o.name);
    if (active.has(o.name) && !have) {
      const c = P.find((x) => x.name === o.name) || { name: o.name };
      const beat = BEATS[o.beat], [x, z] = beat[o.wp % beat.length];
      try {
        const n = G.cast.spawn({ id: 'streetpolice:' + o.name, name: o.name, title: o.rank + ', Esopus street patrol', role: 'public', seed: 960000 + (hash(o.name) % 30000), look: dressOfficer(c), x, y: 0.03, z });
        n.streetOfficer = true; n.call = o.rank + ' ' + o.name.split(/\s+/).slice(-1)[0];
        n.script = { type: 'spot', key: 'sp:' + o.name, x, y: 0.03, z, yaw: 0 }; n.placeAt?.(n.script);
        bodies.set(o.name, n);
      } catch (e) { }
    } else if (!active.has(o.name) && have) {
      try { G.cast.remove(have); } catch (e) { }
      bodies.delete(o.name);
    }
  }
}
// patrol: each officer walks their beat, but turns toward an open incident on their beat when they choose to
function patrolStep(G) {
  const SP = streetPoliceOf(G); if (!SP) return;
  for (const o of SP.officers) {
    const n = bodies.get(o.name); if (!n) continue;
    const beat = BEATS[o.beat];
    const open = SP.incidents.find((i) => !i.resolved && Math.hypot(i.x - n.x, i.z - n.z) < 90);
    let tx, tz;
    if (open && o.duty > 0.4) { tx = open.x + 1.2; tz = open.z + 0.8; }
    else { if (Math.hypot(beat[o.wp % beat.length][0] - n.x, beat[o.wp % beat.length][1] - n.z) < 2.5) o.wp = (o.wp + 1) % beat.length; [tx, tz] = beat[o.wp % beat.length]; }
    n.script = { type: 'spot', key: 'sp:' + o.name + ':' + Math.round(tx) + ':' + Math.round(tz), x: tx, y: 0.03, z: tz, yaw: 0 };
    try { n.setGoal?.(n.script); } catch (e) { }
  }
}

// visible marks of unchecked crime
const CV = { group: null, key: '', three: null };
export async function dressCrime(G) {
  if (!G?.scene || typeof document === 'undefined') return null;
  const SP = streetPoliceOf(G); if (!SP) return null;
  const open = SP.incidents.filter((i) => !i.resolved);
  const key = open.map((i) => i.id).join(',');
  if (CV.group && CV.key === key) return CV.group;
  const THREE = CV.three || (CV.three = await import('three'));
  if (CV.group) { G.scene.remove(CV.group); CV.group.traverse((o) => o.geometry?.dispose?.()); }
  const g = new THREE.Group(); g.name = 'jap106-street-crime';
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.85 });
  for (const i of open) {
    if (i.kind === 'pickpocket') {
      const purse = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.16), M(0x4a2c1a)); purse.position.set(i.x, 0.2, i.z); purse.rotation.y = i.id; g.add(purse);
      for (let k = 0; k < 4; k++) { const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 10), M(0xb08d3c, { r: 0.4 })); coin.position.set(i.x + 0.2 + k * 0.09, 0.18, i.z + ((k * 3) % 4) * 0.07 - 0.1); g.add(coin); }
    } else if (i.kind === 'vandalism') {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.5), M(0x7a6244)); crate.position.set(i.x, 0.28, i.z); crate.rotation.set(0.9, i.id * 0.7, 0.4); g.add(crate);
      const paint = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), M(0x8e2a2a)); paint.position.set(i.x, 1.3, i.z - 1.2); g.add(paint);
    } else {
      const stall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.8), M(0x6b5336)); stall.position.set(i.x, 0.35, i.z); stall.rotation.z = 1.1; g.add(stall);
      for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), M(0x9c3b2e)); f.position.set(i.x + 0.5 + k * 0.25, 0.22, i.z + 0.4 - k * 0.2); g.add(f); }
    }
  }
  G.scene.add(g); CV.group = g; CV.key = key;
  return g;
}

let started = false;
export function startStreetPolice(G) {
  if (!S(G)) return;
  const SP = streetPoliceOf(G);
  ensureOfficers(G, SP).catch(() => { });
  setTimeout(() => { hourTick(G).catch((e) => console.warn('street police', e)); syncBodies(G).catch(() => { }); }, 3000);
  if (started) return; started = true;
  let last = 0, lastPatrol = 0, lastMeet = 0;
  (G.tickers ||= []).push(() => {
    const t = performance.now();
    if (t - last > 4000) { last = t; hourTick(G).catch((e) => console.warn('street police', e)); syncBodies(G).catch(() => { }); }
    if (t - lastPatrol > 9000) { lastPatrol = t; try { patrolStep(G); } catch (e) { } }
    if (t - lastMeet > 25000) { lastMeet = t; meetCitizen(G).catch(() => { }); }
  });
  bus.on('newday', () => { for (const n of bodies.values()) { try { n.script = n.script || null; } catch (e) { } } });
}

export function streetPoliceSummary(G) {
  const SP = streetPoliceOf(G); if (!SP) return null;
  return { officers: SP.officers.map((o) => ({ name: o.name, rank: o.rank, shift: o.shift, handled: o.handled })), open: SP.incidents.filter((i) => !i.resolved).length, resolved: SP.resolved, unchecked: SP.unchecked };
}
