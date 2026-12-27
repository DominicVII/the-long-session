// Real-time war simulation for the Situation Room board: second-by-second, unit-by-unit.
// Army: discrete divisions, brigades, batteries and air wings spawned from each nation's actual forcesOf(G, k),
// moving on a continuous 1000x640 battlefield (ridges, a river with fords, a rail junction, supply depots). Every
// position, shot, casualty, morale break and rout follows from the state: speed by arm and terrain, weapon range,
// line of fire, firepower, training, doctrine, supply, cover, entrenchment and flanking angle.
// Navy: discrete battleships, cruisers, destroyers, submarines and naval air wings from each nation's n.nav and n.air,
// on an open-ocean / strait chart with islands and shoals, wind and sea state, broadside arcs, crossing the T,
// torpedoes, flooding and fire. Nothing here animates on its own: every motion is the simulation's own state.
import { forcesOf, boardList } from './wargames.js';
import { nameOf, geoOf } from './geopolitics.js';
import { rng as seededRng } from '../util.js';
import { commandingRoster } from './garrison.js';

export const WORLD_W = 1000, WORLD_H = 640;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const angDiff = (a, b) => Math.abs(wrap(a - b));
function mulberry(seed) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function noise(x, y, s = 0) { const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); }; const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

// ------------------------------------------------------------------ which two nations meet on the table
export function pickSides(G, mode = 'army', a, b) {
  let A = a, B = b;
  if (!A || !B) {
    let list = []; try { list = boardList(G); } catch (e) { }
    const war = list.find((e) => e.kind === 'war' && (!A || e.T.a === A || e.T.b === A));
    const e = war || list[0];
    if (e) { const T = e.T || null, R = e.res; A = A || (T ? T.a : R?.final?.[0]); B = B || (T ? T.b : R?.final?.[1]); }
  }
  A = A || 'us';
  if (!B || B === A) { try { const g = geoOf(G); B = Object.keys(g.n).find((k) => k !== A && !g.n[k].dead) || 'north'; } catch (e) { B = 'north'; } }
  if (A !== 'us' && B === 'us') { const t = A; A = B; B = t; }
  const nm = (k) => { try { return nameOf(G, k); } catch (e) { return k; } };
  return { a: A, b: B, names: [nm(A), nm(B)], mode };
}
function safeForces(G, k) {
  try { const F = forcesOf(G, k); if (F && F.n) return F; } catch (e) { }
  return { k, n: { inf: 6, arm: 2, art: 3, nav: 2, air: 2 }, reserve: 2, training: 55, doctrine: 50, school: 'combined-arms', readiness: 55 };
}
const MEN = { inf: 12000, arm: 3500, art: 1800, nav: 2200, air: 1400 };

// ================================================================== ARMY
export const ARMY_CLASS = {
  inf: { name: 'Infantry division', speed: 11, range: 62, rate: 1.1, power: 1.0, figs: 24 },
  arm: { name: 'Armoured brigade', speed: 24, range: 96, rate: 2.4, power: 2.6, figs: 6 },
  art: { name: 'Artillery battery', speed: 6, range: 310, rate: 4.2, power: 2.2, figs: 8 },
  air: { name: 'Air wing', speed: 95, range: 46, rate: 2.0, power: 1.8, figs: 4 },
};
export const ARMY_ORDERS = [
  ['advance', 'Line Advance'], ['hold', 'Hold & Entrench'], ['flankN', 'Flank North'], ['flankS', 'Flank South'],
  ['concArt', 'Concentrate Artillery'], ['reserves', 'Commit Reserves'],
];

export function armyTerrain(seed = 1) {
  const riverY = (x) => 236 + Math.sin(x * 0.011) * 26 + Math.sin(x * 0.027 + 1.3) * 9;
  const T = {
    seed, riverY, riverHalf: 9,
    fords: [318, 706].map((x) => ({ x, y: riverY(x), r: 24 })),
    ridges: [{ x: 520, y: 112, rx: 250, ry: 52, h: 34, name: 'North ridge' }, { x: 470, y: 556, rx: 230, ry: 50, h: 30, name: 'Southern hills' }, { x: 585, y: 400, rx: 90, ry: 40, h: 16, name: 'East knoll' }],
    rail: { x: 500, y: 452, name: 'Rail junction' },
    depots: [{ side: 0, x: 92, y: 440, name: 'West supply depot' }, { side: 1, x: 908, y: 200, name: 'East supply depot' }],
  };
  T.elev = (x, y) => {
    let h = noise(x / 150, y / 150, seed) * 9 + noise(x / 55, y / 55, seed + 3) * 3;
    for (const r of T.ridges) { const d = ((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2; if (d < 1.6) h += r.h * Math.exp(-d * 1.6); }
    const dr = Math.abs(y - riverY(x)); if (dr < 26) h -= (1 - dr / 26) * 7;
    return h;
  };
  T.inRiver = (x, y) => Math.abs(y - riverY(x)) < T.riverHalf && !T.fords.some((f) => Math.abs(x - f.x) < f.r);
  T.onRidge = (x, y) => T.ridges.some((r) => ((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2 < 1);
  T.kind = (x, y) => T.inRiver(x, y) ? 'river' : T.onRidge(x, y) ? 'ridge' : Math.abs(x - T.rail.x) < 40 && Math.abs(y - T.rail.y) < 40 ? 'rail' : 'plain';
  return T;
}
// line of fire: a ridge between shooter and target taller than both ends blocks direct fire (artillery is indirect)
function losClear(T, ax, ay, bx, by) {
  const ha = T.elev(ax, ay) + 2, hb = T.elev(bx, by) + 2;
  for (let i = 1; i < 14; i++) { const t = i / 14, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (T.elev(x, y) > ha + (hb - ha) * t + 7) return false; }
  return true;
}

function splitCount(n, cap) { n = Math.max(0, Math.round(n || 0)); if (n <= cap) return { c: n, each: 1 }; return { c: cap, each: n / cap }; }

export function createArmySim(G, o = {}) {
  const S0 = pickSides(G, 'army', o.a, o.b);
  const seed = o.seed ?? (hashStr(S0.a + '|' + S0.b + '|' + (G?.career?.s?.day ?? 1)) % 100000);
  const rnd = mulberry(seed + 17);
  const F = [safeForces(G, S0.a), safeForces(G, S0.b)];
  const sim = {
    kind: 'army', a: S0.a, b: S0.b, names: S0.names, seed, rnd, t: 0, terrain: armyTerrain(seed % 97), units: [], shots: [], bursts: [], fallen: [],
    log: [], over: false, winner: null, orders: ['advance', 'advance'], concArt: [0, 0], reservesIn: [false, false],
    side: F.map((f, i) => ({ k: i ? S0.b : S0.a, F: f, cas: 0, start: 0, reserve: Math.max(0, Math.round(f.reserve || 0)), supply: 90, morale: Math.round(55 + (f.readiness || 50) * 0.35),
      q: (0.55 + (f.training || 50) / 250 + (f.doctrine || 50) / 300) })),
    stats: { shots: 0, hits: 0, flankHits: 0, artyShots: 0, routs: 0, moved: 0 },
  };
  // Field reports use officers who actually hold a service post; empty slots stay unnamed rather than inventing a rank.
  const commandSide = S0.a === 'us' ? 0 : S0.b === 'us' ? 1 : -1;
  const commandRoster = commandSide < 0 ? [] : commandingRoster(G, 'army');
  let commanderAt = 0;
  const T = sim.terrain;
  for (let s = 0; s < 2; s++) {
    const f = F[s], dir = s === 0 ? 1 : -1, baseX = s === 0 ? 330 : 670;
    const plan = [['inf', 12], ['arm', 6], ['art', 6], ['air', 4]];
    for (const [t, cap] of plan) {
      const n0 = t === 'inf' ? Math.max(1, f.n.inf || 0) : (f.n[t] || 0);
      const { c, each } = splitCount(n0, cap);
      // a deployment as a staff would draw it: two lines of infantry on a 360 m front (the second covering the gaps
      // of the first), the armour massed on one flank as the main effort, the guns grouped behind the centre, aircraft in the rear
      const front = Math.ceil(c * 0.65), main = sim.side[s].mainFlank ??= (rnd() < 0.5 ? -1 : 1);
      for (let j = 0; j < c; j++) {
        let x = baseX, y = 320;
        if (t === 'inf') {
          const first = j < front, k = first ? j : j - front, n = first ? front : c - front, step = 360 / Math.max(1, n);
          y = 140 + step * (k + 0.5); if (!first) { x -= dir * 45; y += step * 0.5 * (k % 2 ? 1 : -1) * 0.5; }
        }
        if (t === 'arm') { const r = Math.floor(j / 2), q = j % 2; x -= dir * (30 + r * 22); y = 320 + main * 150 + (q - 0.5) * 34; }
        if (t === 'art') { x -= dir * 110; y = 320 + (j - (c - 1) / 2) * 32; }
        if (t === 'air') { x -= dir * 170; y = 320 + (j - (c - 1) / 2) * 50; }
        const men = Math.round(MEN[t] * each);
        const u = mkArmyUnit(sim, s, t, x, y, men, j, each);
        if (s === commandSide && commanderAt < commandRoster.length) {
          const officer = commandRoster[commanderAt++];
          u.co = `${officer.rank} ${officer.displayName}`; u.commanderId = officer.id;
        }
        sim.units.push(u);
        sim.side[s].start += men;
      }
    }
  }
  armyLog(sim, 'The armies of ' + sim.names[0] + ' and ' + sim.names[1] + ' deploy on the field: ' + F.map((f, i) => sim.names[i] + ' ' + (f.n.inf || 0) + ' inf. div., ' + (f.n.arm || 0) + ' arm. bde., ' + (f.n.art || 0) + ' art. bty., ' + (f.n.air || 0) + ' air wings').join('; ') + '.');
  return sim;
}
function mkArmyUnit(sim, s, t, x, y, men, j, each) {
  const C = ARMY_CLASS[t];
  return { id: s + '-' + t + '-' + j, side: s, t, x, y, px: x, py: y, vx: 0, vy: 0, heading: s === 0 ? 0 : Math.PI,
    targetX: x, targetY: y, men, maxMen: men, figs: each, morale: sim.side[s].morale, supply: 90, range: C.range, fireCooldown: sim.rnd() * C.rate,
    state: 'advancing', order: 'advance', entrenched: 0, reserve: false, airPhase: 0, airTX: x, airTY: y, target: null, flankHitT: -9, lastFire: -9, label: C.name + (each > 1.01 ? ' (\u00d7' + (Math.round(each * 10) / 10) + ')' : '') };
}
function armyLog(sim, t) { sim.log.unshift({ t: fmtT(sim.t), m: t }); if (sim.log.length > 60) sim.log.length = 60; (sim.hist ||= []).push({ s: sim.t, t: fmtT(sim.t), m: t, cas: [sim.side?.[0]?.cas || 0, sim.side?.[1]?.cas || 0] }); if (sim.hist.length > 600) sim.hist.shift(); }
const fmtT = (t) => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const alive = (u) => u.state !== 'destroyed';
const fighting = (u) => u.state !== 'destroyed' && u.state !== 'routing';

// the formation's own commander: inside the army's plan, each one reads his own corner of the field and acts on it.
// He turns to meet a blow on his flank, pulls a shattered formation back to cover before it breaks, takes the high
// ground in front of him when it is free, runs down an enemy that is breaking, and (in armour) goes for the guns.
function unitCO(sim, u, best, bd) {
  if (u.t === 'air') return null;
  const T = sim.terrain, dir = u.side === 0 ? 1 : -1, tell = (what, k) => {
    if (u.coK === k && sim.t - (u.coT || -99) < 45) return;
    u.coK = k; u.coT = sim.t;
    const unit = u.label.toLowerCase() + ' of ' + sim.names[u.side];
    armyLog(sim, u.co ? u.co + ', with the ' + unit + ', ' + what : 'The officer commanding the ' + unit + ' ' + what);
  };
  // a blow on the flank: wheel and face it
  if (u.t !== 'art' && u.flankHitT > 0 && sim.t - u.flankHitT < 5 && best) { tell('wheels the formation round to face the attack on its flank.', 'wheel'); return { x: u.x + (best.x - u.x) * 0.05, y: u.y + (best.y - u.y) * 0.05 }; }
  // shattered but not yet broken: back to cover before it goes
  const left = u.men / Math.max(1, u.maxMen);
  if (left < 0.45 && u.morale < 45 && T.kind(u.x, u.y) !== 'ridge') { const r = T.ridges.filter((q) => (q.x - u.x) * dir < 20).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0]; if (r && Math.hypot(r.x - u.x, r.y - u.y) < 260) { tell('pulls what is left of it back to the cover of the ' + r.name.toLowerCase() + ' before it breaks.', 'cover'); return { x: r.x - dir * 20, y: r.y }; } }
  // an enemy breaking in front of him: after it
  if (u.t !== 'art' && best && best.state === 'routing' && bd < u.range * 1.8 && u.morale > 55) { tell('sees the enemy breaking and goes after it.', 'pursue'); return { x: best.x, y: best.y }; }
  // armour: the guns are the prize
  if (u.t === 'arm' && u.men / u.maxMen > 0.5) { const g = sim.units.filter((e) => e.side !== u.side && alive(e) && e.t === 'art').sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0]; if (g && Math.hypot(g.x - u.x, g.y - u.y) < 260) { tell('drives for the enemy guns.', 'guns'); u.target = g; return { x: g.x, y: g.y }; } }
  // infantry on open ground with free high ground just ahead: take it
  if (u.t === 'inf' && (u.fieldOrder || sim.orders[u.side]) !== 'hold' && T.kind(u.x, u.y) === 'plain') { const r = T.ridges.find((q) => (q.x - u.x) * dir > 0 && Math.hypot(q.x - u.x, q.y - u.y) < 140 && !sim.units.some((e) => e.side !== u.side && alive(e) && T.onRidge(e.x, e.y) && Math.hypot(e.x - q.x, e.y - q.y) < q.rx)); if (r) { tell('takes the ' + r.name.toLowerCase() + ' ahead while it is empty.', 'ridge'); return { x: r.x, y: r.y }; } }
  return null;
}
function armyObjective(sim, u) {
  const T = sim.terrain, dir = u.side === 0 ? 1 : -1, ord = u.fieldOrder || sim.orders[u.side];
  // nearest enemy ground unit (air counts too for air)
  let best = null, bd = Infinity;
  for (const e of sim.units) { if (e.side === u.side || !alive(e)) continue; if (u.t !== 'air' && e.t === 'air') continue; const d = dist(u.x, u.y, e.x, e.y) * (e.state === 'routing' ? 1.4 : 1); if (d < bd) { bd = d; best = e; } }
  u.target = best;
  if (u.state === 'routing') { const D = T.depots[u.side]; return { x: D.x - dir * 30, y: D.y + (u.y > 320 ? 40 : -40), run: true }; }
  if (u.fieldOrder === 'hold') return { x: u.holdX ?? u.x, y: u.holdY ?? u.y };
  { const g = unitCO(sim, u, best, bd); if (g) return g; }
  if (ord === 'hold') return { x: u.holdX ?? u.x, y: u.holdY ?? u.y };
  let tx = best ? best.x : 500 + dir * 0, ty = best ? best.y : u.y;
  if (u.t === 'art') { // stand off at ~70% of range from the nearest enemy
    if (best && bd < u.range * 0.55) { tx = u.x - dir * 60; ty = u.y; }
    else if (best) { const want = u.range * 0.72; tx = best.x - dir * want; ty = best.y; if (Math.abs(best.x - u.x) > want * 0.85 && Math.abs(best.x - u.x) < want * 1.15) { tx = u.x; ty = u.y + (best.y - u.y) * 0.2; } }
    return { x: tx, y: ty };
  }
  if ((ord === 'flankN' || ord === 'flankS') && u.t !== 'air') {
    const edge = ord === 'flankN' ? 58 : WORLD_H - 58;
    const enemyFront = best ? best.x : 500;
    const behind = (u.side === 0 ? u.x > enemyFront + 20 : u.x < enemyFront - 20);
    if (!behind && Math.abs(u.y - edge) > 30) return { x: u.x + dir * 40, y: edge };
    if (!behind) return { x: enemyFront + dir * 90, y: edge + (ord === 'flankN' ? 20 : -20) };
    return { x: best ? best.x : u.x, y: best ? best.y : u.y };
  }
  if (u.t === 'air') return { x: tx, y: ty };
  // river: head for the nearest ford unless already across or lined up with one
  const ry = T.riverY(u.x), across = (u.y - ry) * (ty - ry) > 0;
  if (!across && Math.abs(ty - u.y) > 5) {
    const onFord = T.fords.some((f) => Math.abs(u.x - f.x) < f.r * 0.7);
    if (!onFord && Math.abs(u.y - ry) < 120) { const f = T.fords.reduce((p, q) => (Math.abs(q.x - u.x) + Math.abs(q.y - ty) * 0.5 < Math.abs(p.x - u.x) + Math.abs(p.y - ty) * 0.5 ? q : p)); return { x: f.x, y: f.y + (u.y < ry ? -22 : 22) }; }
  }
  // stop at fighting distance when engaged with a target in range (infantry holds and fires; armour closes to crush)
  if (best && u.state === 'engaged' && u.t === 'inf' && bd < u.range * 0.8) return { x: u.x, y: u.y };
  if (best && u.state === 'engaged' && u.t === 'arm' && bd < 26) return { x: u.x, y: u.y };
  return { x: tx, y: ty };
}

function moveArmy(sim, u, dt) {
  const T = sim.terrain, C = ARMY_CLASS[u.t];
  const o = armyObjective(sim, u); u.targetX = o.x; u.targetY = o.y;
  let dx = o.x - u.x, dy = o.y - u.y; const d = Math.hypot(dx, dy);
  let sp = C.speed * (0.55 + u.supply / 220) * (u.men / u.maxMen > 0.5 ? 1 : 0.85);
  if (u.state === 'routing') sp *= 1.35;
  if (u.t !== 'air') {
    const k = T.kind(u.x, u.y);
    if (k === 'ridge') sp *= u.t === 'arm' ? 0.45 : u.t === 'art' ? 0.5 : 0.75;
    if (k === 'river') sp *= u.t === 'arm' ? 0.3 : 0.45;
    if (k === 'rail') sp *= 1.12;
    // slope against the direction of travel
    if (d > 1) { const h0 = T.elev(u.x, u.y), h1 = T.elev(u.x + dx / d * 8, u.y + dy / d * 8); if (h1 - h0 > 0.8) sp *= u.t === 'arm' ? 0.7 : 0.85; }
    if (u.entrenched > 0.3 && (u.fieldOrder || sim.orders[u.side]) === 'hold') sp = 0;
  }
  let wx = 0, wy = 0;
  if (d > 2) { wx = dx / d * sp; wy = dy / d * sp; }
  // separation: units of the same side keep their frontage
  if (u.t !== 'air') for (const v of sim.units) { if (v === u || v.side !== u.side || !alive(v) || v.t === 'air') continue; const dd = dist(u.x, u.y, v.x, v.y); if (dd < 30 && dd > 0.01) { const f = (30 - dd) / 30 * 9; wx += (u.x - v.x) / dd * f; wy += (u.y - v.y) / dd * f; } }
  // steer gradually (velocity approaches the wanted velocity)
  const k = Math.min(1, dt * (u.t === 'air' ? 1.6 : 3.2));
  u.vx += (wx - u.vx) * k; u.vy += (wy - u.vy) * k;
  const nx = clamp(u.x + u.vx * dt, 18, WORLD_W - 18), ny = clamp(u.y + u.vy * dt, 18, WORLD_H - 18);
  sim.stats.moved += Math.hypot(nx - u.x, ny - u.y);
  u.px = u.x; u.py = u.y; u.x = nx; u.y = ny;
  if (Math.hypot(u.vx, u.vy) > 0.6 && u.state !== 'engaged') u.heading = Math.atan2(u.vy, u.vx);
  else if (u.target && alive(u.target)) u.heading = Math.atan2(u.target.y - u.y, u.target.x - u.x);
}

// a soldier on foot (the player, or anyone who takes the field) hits a man of an enemy formation: one casualty, by the
// same rules as every other loss, and a little of that formation's nerve with it
export function soldierHit(sim, tgt, byLabel) { return hurt(sim, tgt, 1, 0.08, byLabel ? { label: byLabel } : null, false); }
function hurt(sim, tgt, cas, moraleLoss, by, flank) {
  if (!alive(tgt)) return 0;
  cas = Math.min(tgt.men, Math.max(0, cas));
  tgt.men -= cas; sim.side[tgt.side].cas += cas;
  tgt.morale = clamp(tgt.morale - moraleLoss, 0, 100);
  if (cas >= 1) { const n = Math.max(1, Math.round(cas / Math.max(1, tgt.maxMen) * (tgt.t === 'arm' ? 6 : 24) * 3)); for (let i = 0; i < Math.min(n, 3); i++) sim.fallen.push({ x: tgt.x + (sim.rnd() - 0.5) * 26, y: tgt.y + (sim.rnd() - 0.5) * 20, side: tgt.side, t: tgt.t, born: sim.t }); if (sim.fallen.length > 900) sim.fallen.splice(0, sim.fallen.length - 900); }
  if (flank) { tgt.flankHitT = sim.t; sim.stats.flankHits++; }
  if (tgt.men <= tgt.maxMen * 0.08) { tgt.state = 'destroyed'; tgt.men = Math.max(0, tgt.men); armyLog(sim, tgt.label + ' of ' + sim.names[tgt.side] + ' is destroyed' + (by ? ' by ' + by.label : '') + '.'); }
  return cas;
}

// angle of attack relative to the target's facing: 0 = frontal, >60 deg flank, >120 deg rear
export function attackAspect(tgt, fromX, fromY) { const a = Math.atan2(fromY - tgt.y, fromX - tgt.x); const d = angDiff(a, tgt.heading); return d < Math.PI / 3 ? 'front' : d < Math.PI * 2 / 3 ? 'flank' : 'rear'; }

function armyFire(sim, u, dt) {
  u.fireCooldown -= dt;
  if (!fighting(u) || u.fireCooldown > 0) return;
  const T = sim.terrain, C = ARMY_CLASS[u.t];
  let best = null, bs = -Infinity, bd = 0;
  for (const e of sim.units) {
    if (e.side === u.side || !alive(e)) continue;
    if (e.t === 'air') continue; // aircraft are struck only by the opposing air wings, handled in airCombat
    if (u.t === 'air' && e.t === 'air') continue;
    const d = dist(u.x, u.y, e.x, e.y); if (d > u.range) continue;
    if (u.t !== 'art' && u.t !== 'air' && !losClear(T, u.x, u.y, e.x, e.y)) continue;
    let sc = (1 - d / u.range) * 2 + (1 - e.men / e.maxMen) * 0.8 + (e.state === 'routing' ? 0.6 : 0);
    if (u.t === 'art') { if (e.t === 'art') sc += 1.2; if (sim.concArt[u.side] > 0) { const c = sim.concTarget; if (c && dist(c.x, c.y, e.x, e.y) < 90) sc += 3; } }
    const asp = attackAspect(e, u.x, u.y); if (asp !== 'front') sc += 0.7;
    if (sc > bs) { bs = sc; best = e; bd = d; }
  }
  if (!best) { if (u.state === 'engaged' || u.state === 'shelling' || u.state === 'flanking') u.state = 'advancing'; return; }
  u.fireCooldown = C.rate * (0.85 + sim.rnd() * 0.3);
  u.lastFire = sim.t; u.target = best;
  const side = sim.side[u.side], e = best;
  const asp = e.t === 'air' ? 'front' : attackAspect(e, u.x, u.y);
  const flankMul = asp === 'rear' ? 1.9 : asp === 'flank' ? 1.45 : 1;
  const strength = u.men / u.maxMen;
  const supplyF = 0.35 + u.supply / 155;
  const moraleF = 0.5 + u.morale / 200;
  const k = T.kind(e.x, e.y);
  let cover = k === 'ridge' ? 0.62 : k === 'river' ? 1.35 : 1;
  // the ground decides: fire up a slope tells less, fire down it more; men wading a river shoot badly; armour on the
  // plain is at its best, in the river and on the ridges it is slow and exposed
  const ku = T.kind(u.x, u.y), dh = (T.elev(u.x, u.y)) - (T.elev(e.x, e.y));
  cover *= Math.max(0.7, Math.min(1.3, 1 + dh / 80));
  if (ku === 'river') cover *= 0.6;
  if (u.t === 'arm') cover *= ku === 'plain' ? 1.15 : ku === 'ridge' ? 0.8 : ku === 'river' ? 0.5 : 1;
  if (e.entrenched > 0) cover *= 1 - 0.45 * e.entrenched;
  if (e.t === 'arm' && u.t === 'inf') cover *= 0.55;
  if (e.t === 'art') cover *= 1.1;
  const rangeF = 1 - 0.45 * (bd / u.range);
  let acc = 0.55 + side.F.training / 250;
  if (u.t === 'art') acc *= 1 - 0.25 * Math.min(1, (sim.seaGust || 0));
  const hit = sim.rnd() < clamp(acc * rangeF + 0.15, 0.2, 0.95);
  sim.stats.shots++; if (u.t === 'art') sim.stats.artyShots++;
  const ord = u.fieldOrder || sim.orders[u.side];
  u.state = u.t === 'art' ? 'shelling' : (ord === 'flankN' || ord === 'flankS') && asp !== 'front' ? 'flanking' : 'engaged';
  u.heading = Math.atan2(e.y - u.y, e.x - u.x);
  // projectile record for the display: from muzzle to impact point (a miss lands beside the target)
  const miss = hit ? 0 : 10 + sim.rnd() * 22, ma = sim.rnd() * Math.PI * 2;
  const ix = e.x + Math.cos(ma) * miss, iy = e.y + Math.sin(ma) * miss;
  const flight = u.t === 'art' ? 1.6 + bd / 260 : u.t === 'air' ? 0.5 : Math.max(0.06, bd / 700);
  sim.shots.push({ kind: u.t === 'art' ? 'shell' : u.t === 'air' ? 'bomb' : u.t === 'arm' ? 'tank' : 'rifle', side: u.side, x0: u.x, y0: u.y, x1: ix, y1: iy, t0: sim.t, dur: flight, hit, by: u.id });
  if (sim.shots.length > 400) sim.shots.splice(0, sim.shots.length - 400);
  if (!hit) return;
  sim.stats.hits++;
  const base = C.power * 34 * (0.6 + strength * 0.4);
  const cas = base * side.q * supplyF * moraleF * cover * rangeF * flankMul * (0.8 + sim.rnd() * 0.4) * (e.state === 'routing' ? 1.3 : 1);
  const before = e.men;
  hurt(sim, e, cas, (cas / e.maxMen) * 100 * (asp === 'front' ? 1.1 : asp === 'flank' ? 1.9 : 2.6) + (u.t === 'art' ? 0.8 : 0), u, asp !== 'front');
  if (asp !== 'front' && before > 0 && sim.rnd() < 0.08) armyLog(sim, u.label + ' of ' + sim.names[u.side] + ' takes ' + e.label + ' of ' + sim.names[e.side] + ' in the ' + asp + '.');
  // counter-battery: artillery under fire from guns that can see the flash
  if (u.t === 'art' && alive(u)) for (const g of sim.units) { if (g.side === u.side || g.t !== 'art' || !fighting(g) || dist(g.x, g.y, u.x, u.y) > g.range) continue; if (sim.rnd() < 0.35) { const c = ARMY_CLASS.art.power * 9 * sim.side[g.side].q * (g.men / g.maxMen); hurt(sim, u, c, c / u.maxMen * 60, g, false); sim.shots.push({ kind: 'shell', side: g.side, x0: g.x, y0: g.y, x1: u.x + (sim.rnd() - 0.5) * 12, y1: u.y + (sim.rnd() - 0.5) * 12, t0: sim.t, dur: 1.8, hit: true, by: g.id, cb: true }); } break; }
}


function airCombat(sim, dt) {
  for (const u of sim.units) {
    if (u.t !== 'air' || !alive(u)) continue;
    u.dogT = (u.dogT || 0) - dt; if (u.dogT > 0) continue;
    let foe = null, bd = 70; for (const e of sim.units) { if (e.side === u.side || e.t !== 'air' || !alive(e)) continue; const d = dist(u.x, u.y, e.x, e.y); if (d < bd) { bd = d; foe = e; } }
    if (!foe) continue;
    u.dogT = 1.5;
    const hit = sim.rnd() < 0.45 + sim.side[u.side].q * 0.2; sim.stats.shots++;
    sim.shots.push({ kind: 'tracer', side: u.side, x0: u.x, y0: u.y, x1: foe.x, y1: foe.y, t0: sim.t, dur: 0.25, hit, by: u.id });
    if (hit) { sim.stats.hits++; const cas = 40 * sim.side[u.side].q * (u.men / u.maxMen) * (0.7 + sim.rnd() * 0.6); hurt(sim, foe, cas, cas / foe.maxMen * 80, u, false); }
  }
}

function armyMoraleSupply(sim, u, dt) {
  const T = sim.terrain, S = sim.side[u.side];
  // supply: distance to own depot, and whether the route is cut by nearby enemies
  const D = T.depots[u.side]; let sd = dist(u.x, u.y, D.x, D.y);
  let cut = 0; for (const e of sim.units) { if (e.side === u.side || !fighting(e) || e.t === 'air') continue; const dp = segDist(e.x, e.y, u.x, u.y, D.x, D.y); if (dp < 45) cut += 0.25; }
  const railBonus = T.kind(u.x, u.y) === 'rail' ? 8 : 0;
  const want = clamp(100 - sd / 14 + railBonus - cut * 30, 10, 100);
  u.supply += (want - u.supply) * Math.min(1, dt * 0.08);
  if (u.supply < 30) u.morale -= dt * 0.6;
  // morale recovers slowly out of contact, faster entrenched or near the depot
  if (sim.t - u.lastHitCheck > 0) { }
  const inContact = u.target && alive(u.target) && dist(u.x, u.y, u.target.x, u.target.y) < u.range * 1.1;
  if (!inContact && u.state !== 'destroyed') u.morale += dt * (0.35 + (u.entrenched > 0.5 ? 0.3 : 0) + (sd < 120 ? 0.3 : 0));
  // losses weigh on morale
  u.morale = clamp(u.morale - Math.max(0, (1 - u.men / u.maxMen) - (u.lossSeen || 0)) * 28, 0, 100); u.lossSeen = 1 - u.men / u.maxMen;
  u.morale = clamp(u.morale, 0, 100);
  if ((u.fieldOrder || sim.orders[u.side]) === 'hold' && u.t !== 'air' && u.state !== 'routing') u.entrenched = Math.min(1, u.entrenched + dt / 12); else u.entrenched = Math.max(0, u.entrenched - dt / 4);
  if (u.state !== 'routing' && u.state !== 'destroyed' && u.t !== 'air' && (u.morale < 24 || u.men < u.maxMen * 0.3)) { u.state = 'routing'; u.entrenched = 0; sim.stats.routs++; armyLog(sim, u.label + ' of ' + sim.names[u.side] + ' breaks and routs toward its depot.'); }
  if (u.state === 'routing') { if (u.morale > 45 && u.men > u.maxMen * 0.35) { u.state = 'advancing'; armyLog(sim, u.label + ' of ' + sim.names[u.side] + ' rallies.'); } if (sd < 70) u.morale = Math.min(100, u.morale + dt * 2.5); if (u.x < 22 || u.x > WORLD_W - 22) { u.state = 'destroyed'; armyLog(sim, u.label + ' of ' + sim.names[u.side] + ' leaves the field.'); } }
}
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1; const t = clamp(((px - ax) * vx + (py - ay) * vy) / L, 0, 1); return Math.hypot(px - (ax + vx * t), py - (ay + vy * t)); }

export function armyOrder(sim, side, key, options = {}) {
  if (key === 'reserves') {
    if (sim.reservesIn[side]) return false;
    const n = sim.side[side].reserve; if (n <= 0) { armyLog(sim, sim.names[side] + ' has no reserve to commit.'); return false; }
    sim.reservesIn[side] = true;
    const { c, each } = splitCount(n, 4), dir = side === 0 ? 1 : -1;
    for (let j = 0; j < c; j++) { const u = mkArmyUnit(sim, side, 'inf', side === 0 ? 40 : 960, 200 + j * 80, Math.round(MEN.inf * each), j, each); u.reserve = true; u.id = side + '-res-' + j; u.morale = Math.min(100, u.morale + 8); sim.units.push(u); sim.side[side].start += u.men; }
    armyLog(sim, sim.names[side] + ' commits its reserve: ' + n + ' fresh infantry division' + (n === 1 ? '' : 's') + '.');
    return true;
  }
  if (key === 'concArt') {
    // concentrate on the enemy ground unit nearest the centre of the enemy mass
    let cx = 0, cy = 0, n = 0; for (const e of sim.units) if (e.side !== side && alive(e) && e.t !== 'air') { cx += e.x; cy += e.y; n++; }
    if (n) { cx /= n; cy /= n; let best = null, bd = Infinity; for (const e of sim.units) if (e.side !== side && alive(e) && e.t !== 'air') { const d = dist(cx, cy, e.x, e.y); if (d < bd) { bd = d; best = e; } } sim.concTarget = best ? { x: best.x, y: best.y, id: best.id } : null; }
    sim.concArt[side] = 45; armyLog(sim, sim.names[side] + ' concentrates its artillery on the enemy centre.'); return true;
  }
  if (['advance', 'hold', 'flankN', 'flankS'].includes(key)) {
    if (options.clearLocal) for (const u of sim.units) if (u.side === side) u.fieldOrder = null;
    sim.orders[side] = key;
    if (key === 'hold') for (const u of sim.units) if (u.side === side) { u.holdX = u.x; u.holdY = u.y; }
    armyLog(sim, sim.names[side] + ' orders: ' + (ARMY_ORDERS.find((o) => o[0] === key)?.[1] || key) + '.');
    return true;
  }
  return false;
}

export function armyUnitOrder(sim, unitId, key, byLabel = '') {
  if (sim?.kind !== 'army' || !['advance', 'hold', 'flankN', 'flankS'].includes(key)) return false;
  const u = sim.units?.find((x) => x.id === unitId);
  if (!u || u.t === 'air' || u.state === 'destroyed' || u.state === 'routing') return false;
  u.fieldOrder = key;
  if (key === 'hold') { u.holdX = u.x; u.holdY = u.y; }
  const label = ARMY_ORDERS.find((o) => o[0] === key)?.[1] || key;
  armyLog(sim, (byLabel ? byLabel + ' orders ' : 'The local commander orders ') + u.label.toLowerCase() + ' of ' + sim.names[u.side] + ': ' + label.toLowerCase() + '.');
  return true;
}
// the commanders: each side is fought by a commander who reads the field as an officer would. They plan in phases:
// first the guns prepare the ground, then the line goes in where the ground favours it; a side that holds the high
// ground and is outgunned stays on it and makes the enemy come up; a side that cannot cross the river in strength
// under fire shifts its weight to the ford the enemy has left thinnest; a flank that is collapsing gets the reserve;
// a side whose supply is failing stops attacking. Side 0 is commanded the same way until a person gives it an order.
function commander(sim, s) {
  const T = sim.terrain, me = sim.units.filter((u) => u.side === s && alive(u)), en = sim.units.filter((u) => u.side !== s && alive(u));
  if (!me.length || !en.length) return;
  const S = sim.side[s], E = sim.side[1 - s], ord = sim.orders[s], plan = (sim.plan ||= [{}, {}])[s];
  const pw = (L) => L.reduce((a, u) => a + u.men * (u.t === 'arm' ? 2.2 : u.t === 'art' ? 1.4 : u.t === 'air' ? 1.2 : 1) * (0.5 + u.morale / 200), 0);
  const ratio = pw(me) / Math.max(1, pw(en));
  const ground = me.filter((u) => u.t !== 'air'), enG = en.filter((u) => u.t !== 'air');
  const share = (L, f) => L.length ? L.filter(f).length / L.length : 0;
  const myRidge = share(ground, (u) => T.onRidge(u.x, u.y)), enRidge = share(enG, (u) => T.onRidge(u.x, u.y));
  const myWet = share(ground, (u) => T.inRiver(u.x, u.y));
  const north = (L) => L.filter((u) => u.y < 320).reduce((a, u) => a + u.men, 0), south = (L) => L.filter((u) => u.y >= 320).reduce((a, u) => a + u.men, 0);
  const rout = me.filter((u) => u.state === 'routing').length;
  const say = (why) => { plan.why = why; plan.t = sim.t; };
  const give = (k, why) => { if (sim.orders[s] === k && k !== 'concArt' && k !== 'reserves') return false; if (armyOrder(sim, s, k)) { say(why); armyLog(sim, sim.names[s] + '\u2019s commander: ' + why); return true; } return false; };
  // a collapsing line gets the reserve
  if (rout >= Math.max(2, me.length * 0.25) && !sim.reservesIn[s]) { give('reserves', 'the line is giving way; the reserve goes in to hold it.'); return; }
  // no shells and no bread: stop attacking
  if (S.supply < 30 && ord !== 'hold') { give('hold', 'supply is failing; the army digs in rather than attack on empty limbers.'); return; }
  // phase one: the guns prepare the ground before anyone moves on a defended line
  if (!plan.prepped && sim.t > 4) { plan.prepped = true; if (sim.concArt[s] <= 0) give('concArt', 'the guns open first, on the centre of the enemy mass, before the infantry is asked to cross open ground.'); return; }
  // outgunned on high ground: stay there and make them climb
  if (ratio < 0.85 && myRidge > 0.35) { if (ord !== 'hold') give('hold', 'outnumbered but on the high ground: it holds the ridge and lets the enemy come up the slope into its fire.'); return; }
  // heavily outgunned anywhere: entrench
  if (ratio < 0.7 && sim.t > 20) { if (ord !== 'hold') give('hold', 'too weak to attack; it entrenches and makes the enemy pay for every metre.'); return; }
  // stuck in the river under fire: shift to the ford the enemy holds thinnest
  if (myWet > 0.25 && sim.t - (plan.ford || -99) > 30) { plan.ford = sim.t; const n = north(enG), so = south(enG); give(n < so ? 'flankN' : 'flankS', 'its men are caught in the river; it shifts the weight to the ' + (n < so ? 'northern' : 'southern') + ' ford, where the enemy is thinnest.'); return; }
  // enemy dug in on the ridge: don't go up the front of it, go round the side it has left weak
  if (enRidge > 0.4 && (ord === 'advance' || ord === 'hold') && ratio >= 0.85 && sim.t - (plan.turn || -99) > 40) { plan.turn = sim.t; const n = north(enG), so = south(enG); give(n < so ? 'flankN' : 'flankS', 'the enemy holds the high ground; rather than climb into it, it turns the ' + (n < so ? 'northern' : 'southern') + ' end of the line, where the enemy has fewer men.'); return; }
  // the advantage: press it
  if (ratio > 1.25 && ord === 'hold' && sim.t > 15) { give('advance', 'it has the stronger army now; it leaves the trenches and presses home.'); return; }
  // a flank attack that has stalled (heavy losses, no gain) is called off for a general advance
  if ((ord === 'flankN' || ord === 'flankS') && sim.t - (plan.t || 0) > 60 && S.cas > E.cas * 1.15) { give('advance', 'the flank attack has stalled and cost more than it took; the whole line goes forward together instead.'); return; }
  // the opening move once the guns have spoken
  if (!plan.moved && sim.t > 12) { plan.moved = true; if (ratio >= 1) give('advance', 'with the stronger hand, it advances on a broad front.'); else give('hold', 'weaker on paper, it waits on good ground for the enemy to come to it.'); return; }
  // the guns: whenever they have fallen silent they are laid again on the enemy centre (no reason given each time;
  // that is routine, not a change of plan)
  if (sim.concArt[s] <= 0 && sim.t - (plan.gun || 0) > 60 && ord !== 'hold') { plan.gun = sim.t; armyOrder(sim, s, 'concArt'); }
}
function armyAI(sim, dt) {
  sim.aiT = (sim.aiT || 0) + dt; if (sim.aiT < 5) return; sim.aiT = 0;
  if (!sim.human1) commander(sim, 1);
  if (!sim.human0) commander(sim, 0);
}
export function stepArmySim(sim, dt) {
  if (!(dt > 0)) return sim;
  dt = Math.min(dt, 0.25);
  if (sim.over) { sim.t += dt; return sim; }
  sim.t += dt;
  for (let s = 0; s < 2; s++) if (sim.concArt[s] > 0) { sim.concArt[s] -= dt; if (sim.concTarget && sim.concArt[s] > 0) { const c = sim.units.find((u) => u.id === sim.concTarget.id); if (c && alive(c)) { sim.concTarget.x = c.x; sim.concTarget.y = c.y; } } }
  armyAI(sim, dt);
  for (const u of sim.units) { if (!alive(u)) continue; moveArmy(sim, u, dt); }
  for (const u of sim.units) { if (!alive(u)) continue; armyFire(sim, u, dt); }
  airCombat(sim, dt);
  for (const u of sim.units) { if (!alive(u)) continue; armyMoraleSupply(sim, u, dt); }
  for (let s = 0; s < 2; s++) { const L = sim.units.filter((u) => u.side === s && alive(u)); sim.side[s].supply = L.length ? L.reduce((a, u) => a + u.supply, 0) / L.length : 0; sim.side[s].morale = L.length ? L.reduce((a, u) => a + u.morale, 0) / L.length : 0; }
  const left = [0, 1].map((s) => sim.units.filter((u) => u.side === s && fighting(u) && u.t !== 'air').length);
  // an army is beaten when it breaks, not only when the last man falls: under a quarter of its men still in the fight,
  // or its spirit gone (average morale under 20) once the fight has run a few minutes
  if (sim.t > 5 && !sim.over) for (let s = 0; s < 2; s++) {
    if (left[s] === 0) continue;
    const U = sim.units.filter((u) => u.side === s && u.t !== 'air'), men = U.reduce((a, u) => a + (fighting(u) ? u.men : 0), 0), max = U.reduce((a, u) => a + u.maxMen, 0) || 1;
    if (men / max < 0.25 || (sim.t > 180 && sim.side[s].morale < 20)) { left[s] = 0; armyLog(sim, 'The army of ' + sim.names[s] + (men / max < 0.25 ? ' is spent: too few men left to hold a line.' : ' breaks: its regiments will not stand again.')); }
  }
  // night falls on a fight neither side can finish: after 25 minutes the army with more men and more heart holds the field
  if (sim.t > 1500 && left[0] && left[1] && !sim.over) {
    const str = [0, 1].map((s) => sim.units.filter((u) => u.side === s && fighting(u) && u.t !== 'air').reduce((a, u) => a + u.men, 0) * (0.5 + sim.side[s].morale / 100));
    const r = str[0] / Math.max(1, str[1]);
    if (r > 1.15) left[1] = 0; else if (r < 1 / 1.15) left[0] = 0; else { left[0] = left[1] = 0; }
    armyLog(sim, 'Dusk ends the fighting.');
  }
  if (sim.t > 5 && (left[0] === 0 || left[1] === 0)) { sim.over = true; sim.winner = left[0] === 0 && left[1] === 0 ? null : left[0] === 0 ? 1 : 0; armyLog(sim, sim.winner == null ? 'Both armies are spent.' : 'The army of ' + sim.names[sim.winner] + ' holds the field.'); }
  return sim;
}
export function armySummary(sim) {
  return [0, 1].map((s) => { const L = sim.units.filter((u) => u.side === s); return { name: sim.names[s], units: L.length, intact: L.filter((u) => fighting(u)).length, routing: L.filter((u) => u.state === 'routing').length, destroyed: L.filter((u) => u.state === 'destroyed').length, men: Math.round(L.reduce((a, u) => a + u.men, 0)), casualties: Math.round(sim.side[s].cas), morale: Math.round(sim.side[s].morale), supply: Math.round(sim.side[s].supply), reserve: sim.reservesIn[s] ? 0 : sim.side[s].reserve }; });
}

// ================================================================== NAVY
export const SHIP_CLASS = {
  BB: { name: 'Battleship', len: 30, beam: 6.2, kn: 21, turn: 0.045, hullPts: 100, crew: 1500, gunRange: 250, torpRange: 0, armour: 1.0, power: 3.2, crewFigs: 14 },
  CA: { name: 'Heavy cruiser', len: 24, beam: 4.8, kn: 30, turn: 0.075, hullPts: 70, crew: 900, gunRange: 205, torpRange: 95, armour: 0.7, power: 2.0, crewFigs: 11 },
  DD: { name: 'Destroyer', len: 16, beam: 3.0, kn: 36, turn: 0.14, hullPts: 38, crew: 300, gunRange: 140, torpRange: 120, armour: 0.35, power: 0.8, crewFigs: 7 },
  SS: { name: 'Submarine', len: 13, beam: 2.4, kn: 16, turn: 0.1, hullPts: 26, crew: 60, gunRange: 0, torpRange: 105, armour: 0.3, power: 0, crewFigs: 0 },
  CV: { name: 'Carrier', len: 32, beam: 7.5, kn: 28, turn: 0.04, hullPts: 80, crew: 1800, gunRange: 60, torpRange: 0, armour: 0.6, power: 0.3, crewFigs: 16 },
  AIR: { name: 'Naval air wing', len: 6, beam: 6, kn: 150, turn: 0.5, hullPts: 20, crew: 40, gunRange: 40, torpRange: 60, armour: 0.1, power: 1.4, crewFigs: 0 },
};
export const NAVAL_ORDERS = [
  ['line', 'Line of Battle'], ['crossT', 'Cross the T'], ['torpRun', 'Destroyer Torpedo Run'], ['screen', 'Screen & Escort'], ['blockade', 'Blockade Strait'], ['break', 'Break Contact'],
];
const KN = 0.62; // world units per second per knot (chart scale)

export function navalChart(seed = 1) {
  const C = {
    seed,
    islands: [{ x: 470, y: 150, r: 46, name: 'North Isle' }, { x: 545, y: 500, r: 54, name: 'South Isle' }, { x: 250, y: 520, r: 26, name: 'West Cay' }],
    shoals: [{ x: 560, y: 322, r: 40, name: 'Middle Shoal' }, { x: 420, y: 300, r: 24, name: 'West Bank' }, { x: 700, y: 420, r: 22, name: 'East Bank' }],
    strait: { x0: 470, x1: 560, y0: 196, y1: 446, name: 'The Strait' },
    lane: [{ x: 30, y: 330 }, { x: 300, y: 318 }, { x: 520, y: 262 }, { x: 720, y: 300 }, { x: 970, y: 290 }],
    ports: [{ side: 0, x: 50, y: 330, name: 'Westport roads' }, { side: 1, x: 950, y: 300, name: 'East Quay roads' }],
  };
  C.blocked = (x, y, pad = 0) => C.islands.some((i) => dist(x, y, i.x, i.y) < i.r + pad) || C.shoals.some((i) => dist(x, y, i.x, i.y) < i.r + pad);
  C.aground = (x, y, pad = 0) => C.islands.some((i) => dist(x, y, i.x, i.y) < i.r + pad);
  return C;
}

export function createNavalSim(G, o = {}) {
  const S0 = pickSides(G, 'naval', o.a, o.b);
  const seed = o.seed ?? (hashStr('n:' + S0.a + '|' + S0.b + '|' + (G?.career?.s?.day ?? 1)) % 100000);
  const rnd = mulberry(seed + 31);
  const F = [safeForces(G, S0.a), safeForces(G, S0.b)];
  const windDir = rnd() * Math.PI * 2;
  const sim = {
    kind: 'naval', a: S0.a, b: S0.b, names: S0.names, seed, rnd, t: 0, chart: navalChart(seed % 89), ships: [], shots: [], torps: [], splashes: [], log: [],
    wind: { dir: windDir, kn: 6 + rnd() * 16 }, sea: 0, orders: ['line', 'line'], over: false, winner: null, blockade: [false, false],
    side: F.map((f, i) => ({ k: i ? S0.b : S0.a, F: f, cas: 0, lost: 0, morale: Math.round(55 + (f.readiness || 50) * 0.35), q: 0.55 + (f.training || 50) / 250 + (f.doctrine || 50) / 300 })),
    stats: { salvoes: 0, hits: 0, broadsideHits: 0, bowOnHits: 0, crossT: 0, torpsFired: 0, torpHits: 0, moved: 0, sunk: 0 },
  };
  sim.sea = clamp(sim.wind.kn / 5, 1, 7);
  for (let s = 0; s < 2; s++) {
    const f = F[s], nav = Math.max(1, f.n.nav || 0), air = f.n.air || 0;
    const comp = [];
    const bb = Math.max(nav >= 2 ? 1 : 0, Math.round(nav * 0.34)), ca = Math.max(1, Math.round(nav * 0.5)), dd = Math.max(2, Math.round(nav * 0.9)), ss = Math.max(nav >= 3 ? 1 : 0, Math.round(nav * 0.25));
    for (let i = 0; i < Math.min(bb, 3); i++) comp.push('BB');
    for (let i = 0; i < Math.min(ca, 4); i++) comp.push('CA');
    for (let i = 0; i < Math.min(dd, 6); i++) comp.push('DD');
    for (let i = 0; i < Math.min(ss, 3); i++) comp.push('SS');
    if (air >= 2) comp.push('CV');
    const wings = Math.min(air, 3); for (let i = 0; i < wings; i++) comp.push('AIR');
    const dir = s === 0 ? 1 : -1, bx = s === 0 ? 170 : 830;
    const cnt = {};
    comp.forEach((t, j) => {
      const k = cnt[t] = (cnt[t] ?? -1) + 1;
      let x = bx, y = 320;
      if (t === 'BB') { x = bx; y = 262 + k * 46; }
      if (t === 'CA') { x = bx; y = 372 + k * 46; }
      if (t === 'DD') { x = bx + dir * 55; y = 170 + k * 62; }
      if (t === 'SS') { x = bx + dir * 130; y = 236 + k * 70; }
      if (t === 'CV') { x = bx - dir * 70; y = 330; }
      if (t === 'AIR') { x = bx - dir * 40; y = 120 + k * 200; }
      sim.ships.push(mkShip(sim, s, t, x, clamp(y, 40, 600), k));
    });
  }
  navalLog(sim, 'The fleets of ' + sim.names[0] + ' and ' + sim.names[1] + ' put to sea. Wind ' + Math.round(sim.wind.kn) + ' kn from ' + compass(sim.wind.dir + Math.PI) + ', sea state ' + Math.round(sim.sea) + '.');
  return sim;
}
function compass(a) { const d = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][Math.round(d / (Math.PI / 4)) % 8]; }
function mkShip(sim, s, t, x, y, k) {
  const C = SHIP_CLASS[t];
  return { id: s + '-' + t + '-' + k, side: s, t, x, y, px: x, py: y, heading: s === 0 ? 0 : Math.PI, wantHeading: s === 0 ? 0 : Math.PI, speed: C.kn * 0.6, wantSpeed: C.kn * 0.8, turnRate: C.turn,
    hull: 100, crew: C.crew, maxCrew: C.crew, morale: sim.side[s].morale, gunRange: C.gunRange, torpRange: C.torpRange, torpCooldown: 4 + sim.rnd() * 6, torps: t === 'DD' ? 8 : t === 'SS' ? 6 : t === 'CA' ? 4 : t === 'AIR' ? 2 : 0,
    fireCooldown: sim.rnd() * 3, flooding: 0, onFire: 0, state: 'cruising', target: null, submerged: t === 'SS', turret: s === 0 ? Math.PI / 2 : -Math.PI / 2, rudder: 0, label: C.name, lastHit: -9, sinkT: 0, list: 0 };
}
function navalLog(sim, t) { sim.log.unshift({ t: fmtT(sim.t), m: t }); if (sim.log.length > 60) sim.log.length = 60; }
const afloat = (u) => u.state !== 'sunk' && u.state !== 'sinking';

// broadside factor: 1 when the target bears abeam (full turrets), low when it bears ahead or astern
export function broadsideFactor(ship, tx, ty) { const b = angDiff(Math.atan2(ty - ship.y, tx - ship.x), ship.heading); const off = Math.abs(Math.sin(b)); return 0.3 + 0.7 * Math.pow(off, 0.7); }
// target profile: a ship seen bow-on or stern-on presents a narrow target; seen broadside, a long one
export function profileFactor(target, fx, fy) { const b = angDiff(Math.atan2(fy - target.y, fx - target.x), target.heading); return 0.55 + 0.45 * Math.abs(Math.sin(b)); }

function steerClear(sim, u, h) {
  // look ahead along the heading; if land or shoal lies there, turn toward the clearer side
  const C = sim.chart; if (u.t === 'AIR') return h;
  const look = 40 + u.speed * KN * 3;
  const probe = (hh) => { for (let d = 12; d <= look; d += 10) { const x = u.x + Math.cos(hh) * d, y = u.y + Math.sin(hh) * d; if (C.blocked(x, y, u.t === 'SS' ? 4 : 10)) return false; if (x < 12 || x > WORLD_W - 12 || y < 12 || y > WORLD_H - 12) return false; } return true; };
  if (probe(h)) return h;
  for (let a = 0.2; a <= Math.PI; a += 0.2) { if (probe(h + a)) return h + a; if (probe(h - a)) return h - a; }
  return h + Math.PI;
}

function nearestEnemy(sim, u, filter) { let best = null, bd = Infinity; for (const e of sim.ships) { if (e.side === u.side || !afloat(e)) continue; if (filter && !filter(e)) continue; const d = dist(u.x, u.y, e.x, e.y); if (d < bd) { bd = d; best = e; } } return best; }
function capital(e) { return e.t === 'BB' || e.t === 'CV' || e.t === 'CA'; }

function navalObjective(sim, u) {
  const ord = sim.orders[u.side], dir = u.side === 0 ? 1 : -1, C = sim.chart;
  if (ord === 'break') return { x: u.side === 0 ? 20 : 980, y: u.y, spd: 1 };
  const foe = nearestEnemy(sim, u, (e) => e.t !== 'AIR');
  u.target = foe;
  if (u.t === 'AIR') { const tg = nearestEnemy(sim, u, (e) => capital(e)) || foe; return tg ? { x: tg.x, y: tg.y, spd: 1, air: true } : { x: u.x + dir * 100, y: u.y, spd: 1 }; }
  if (ord === 'blockade') { const P = C.lane[u.side === 0 ? 3 : 1]; const k = sim.ships.filter((v) => v.side === u.side).indexOf(u); return { x: P.x + (k % 3 - 1) * 30, y: clamp(P.y + (k - 3) * 34, 40, 600), spd: foe && dist(u.x, u.y, foe.x, foe.y) < 260 ? 0.7 : 0.9 }; }
  if (!foe) return { x: u.x + dir * 100, y: u.y, spd: 0.8 };
  const d = dist(u.x, u.y, foe.x, foe.y), bear = Math.atan2(foe.y - u.y, foe.x - u.x);
  if (u.t === 'SS') { // stalk the nearest capital, approach submerged, fire inside torpedo range, then withdraw
    const tg = nearestEnemy(sim, u, capital) || foe; const dd = dist(u.x, u.y, tg.x, tg.y);
    if (u.torps <= 0 || (u.lastTorp != null && sim.t - u.lastTorp < 25 && dd < u.torpRange)) return { x: u.x - Math.cos(Math.atan2(tg.y - u.y, tg.x - u.x)) * 120, y: u.y - Math.sin(Math.atan2(tg.y - u.y, tg.x - u.x)) * 120, spd: 0.9 };
    // intercept ahead of the target's track
    return { x: tg.x + Math.cos(tg.heading) * tg.speed * KN * 6, y: tg.y + Math.sin(tg.heading) * tg.speed * KN * 6, spd: 1 };
  }
  if (u.t === 'DD' && (ord === 'torpRun' || (u.state === 'torpedo_run'))) {
    if (u.torps > 0) { u.state = 'torpedo_run'; return { x: foe.x + Math.cos(foe.heading) * foe.speed * KN * 4, y: foe.y + Math.sin(foe.heading) * foe.speed * KN * 4, spd: 1 }; }
    return { x: u.x - Math.cos(bear) * 150, y: u.y - Math.sin(bear) * 150 + 40, spd: 1 };
  }
  if (ord === 'screen' || u.state === 'screening') {
    u.state = 'screening';
    const vip = sim.ships.find((v) => v.side === u.side && afloat(v) && (v.t === 'CV')) || sim.ships.find((v) => v.side === u.side && afloat(v) && v.t === 'BB');
    if (vip && vip !== u && (u.t === 'DD' || u.t === 'CA')) { const fb = Math.atan2(foe.y - vip.y, foe.x - vip.x); return { x: vip.x + Math.cos(fb) * 70, y: vip.y + Math.sin(fb) * 70, spd: 0.85 }; }
  }
  if (u.t === 'CV') { // carriers stay back behind their screen
    const want = 330; if (d < want) return { x: u.x - Math.cos(bear) * 120, y: u.y - Math.sin(bear) * 120, spd: 0.9 }; return { x: u.x + Math.cos(bear) * 30, y: u.y + Math.sin(bear) * 30, spd: 0.6 };
  }
  if (ord === 'crossT' && (u.t === 'BB' || u.t === 'CA')) {
    // run ahead of the enemy van and turn across its bows: aim for a point ahead of the enemy line's course
    const lead = nearestEnemy(sim, u, (e) => e.t === 'BB' || e.t === 'CA') || foe;
    const ahead = { x: lead.x + Math.cos(lead.heading) * 150, y: lead.y + Math.sin(lead.heading) * 150 };
    const dA = dist(u.x, u.y, ahead.x, ahead.y);
    if (dA > 70) return { x: ahead.x, y: ahead.y, spd: 1 };
    // in position: steer perpendicular to the enemy's course so our broadside bears on its bow
    const perp = lead.heading + Math.PI / 2 * (Math.sin(u.heading - lead.heading) >= 0 ? 1 : -1);
    return { heading: perp, spd: 0.8 };
  }
  // line of battle: close to gun range, then turn to present the broadside, keeping station in line
  const want = u.gunRange * 0.62;
  if (d > want * 1.1) return { x: foe.x, y: foe.y, spd: 0.9 };
  const side = Math.sin(u.heading - bear) >= 0 ? 1 : -1;
  let h = bear + side * Math.PI / 2;
  // keep the line: match neighbours' heading loosely
  return { heading: h, spd: d < want * 0.6 ? 0.55 : 0.75 };
}

function moveShip(sim, u, dt) {
  const C = SHIP_CLASS[u.t];
  const o = navalObjective(sim, u);
  let h = o.heading != null ? o.heading : Math.atan2(o.y - u.y, o.x - u.x);
  if (o.heading == null && dist(u.x, u.y, o.x, o.y) < 6 && u.t !== 'AIR') h = u.heading;
  h = steerClear(sim, u, h);
  u.wantHeading = h;
  const dh = wrap(h - u.heading), maxTurn = u.turnRate * dt * (0.5 + 0.5 * clamp(u.speed / (C.kn * 0.5), 0.2, 1.2));
  const turn = clamp(dh, -maxTurn, maxTurn); u.rudder = clamp(dh / 0.6, -1, 1);
  u.heading = wrap(u.heading + turn);
  // speed: throttle toward wanted, sea state slows, damage slows, hard turns bleed speed
  let want = C.kn * (o.spd ?? 0.8) * (u.hull / 100 > 0.5 ? 1 : 0.6 + 0.4 * u.hull / 50);
  if (u.t !== 'AIR') want *= 1 - Math.max(0, sim.sea - 3) * 0.05;
  if (u.flooding > 0) want *= 1 - Math.min(0.5, u.flooding / 120);
  u.speed += (want - u.speed) * Math.min(1, dt * (u.t === 'DD' ? 0.5 : 0.25));
  // wind and current drift (small, real): leeway downwind
  const v = u.speed * KN;
  let nx = u.x + Math.cos(u.heading) * v * dt, ny = u.y + Math.sin(u.heading) * v * dt;
  if (u.t !== 'AIR' && u.t !== 'SS') { nx += Math.cos(sim.wind.dir) * sim.wind.kn * 0.012 * dt; ny += Math.sin(sim.wind.dir) * sim.wind.kn * 0.012 * dt; }
  if (u.t !== 'AIR' && sim.chart.aground(nx, ny, 6)) { u.hull = Math.max(0, u.hull - 3 * dt); if (!u.agroundLogged) { u.agroundLogged = true; navalLog(sim, u.label + ' of ' + sim.names[u.side] + ' runs aground and works off.'); } u.speed *= 0.5; nx = u.x; ny = u.y; u.heading = wrap(u.heading + Math.PI * 0.5 * dt); }
  nx = clamp(nx, 8, WORLD_W - 8); ny = clamp(ny, 8, WORLD_H - 8);
  sim.stats.moved += Math.hypot(nx - u.x, ny - u.y);
  u.px = u.x; u.py = u.y; u.x = nx; u.y = ny;
}

function shipHurt(sim, tgt, hullDmg, crewCas, cause, by) {
  if (!afloat(tgt)) return;
  tgt.hull = Math.max(0, tgt.hull - hullDmg); tgt.lastHit = sim.t;
  crewCas = Math.min(tgt.crew, crewCas); tgt.crew -= crewCas; sim.side[tgt.side].cas += crewCas;
  tgt.morale = clamp(tgt.morale - hullDmg * 0.25 - crewCas / tgt.maxCrew * 30, 0, 100);
  if (cause === 'shell' && sim.rnd() < 0.22) tgt.onFire = Math.min(100, tgt.onFire + 25 + sim.rnd() * 30);
  if (cause === 'torpedo') tgt.flooding = Math.min(100, tgt.flooding + 22 + sim.rnd() * 20);
  if (cause === 'bomb') { if (sim.rnd() < 0.4) tgt.onFire = Math.min(100, tgt.onFire + 30); if (sim.rnd() < 0.3) tgt.flooding = Math.min(100, tgt.flooding + 15); }
  if (tgt.hull <= 0 || tgt.flooding >= 100) { tgt.state = 'sinking'; tgt.sinkT = 0; sim.stats.sunk++; sim.side[tgt.side].lost++; navalLog(sim, tgt.label + ' ' + tgt.id.slice(2).toUpperCase() + ' of ' + sim.names[tgt.side] + ' is sinking' + (by ? ', hit by ' + by.label + ' of ' + sim.names[by.side] : '') + '.'); }
}

function navalGunnery(sim, u, dt) {
  u.fireCooldown -= dt;
  if (!afloat(u) || u.fireCooldown > 0 || u.gunRange <= 0) return;
  if (sim.orders[u.side] === 'break') return;
  let best = null, bs = -Infinity, bd = 0;
  for (const e of sim.ships) {
    if (e.side === u.side || !afloat(e) || e.t === 'SS' || e.t === 'AIR') continue;
    const d = dist(u.x, u.y, e.x, e.y); if (d > u.gunRange) continue;
    // islands block gunfire
    if (sim.chart.islands.some((i) => segDist(i.x, i.y, u.x, u.y, e.x, e.y) < i.r)) continue;
    const bsF = u.t === 'AIR' ? 1 : broadsideFactor(u, e.x, e.y);
    let sc = bsF * 2 + (1 - d / u.gunRange) + (1 - e.hull / 100) * 0.6 + (capital(e) ? 0.5 : 0);
    if (sc > bs) { bs = sc; best = e; bd = d; }
  }
  if (!best) return;
  const e = best, C = SHIP_CLASS[u.t];
  u.fireCooldown = (u.t === 'DD' ? 2.2 : u.t === 'AIR' ? 5 : 3.6) * (0.85 + sim.rnd() * 0.3);
  u.turret = Math.atan2(e.y - u.y, e.x - u.x);
  if (u.state === 'cruising') u.state = 'engaging';
  const broad = u.t === 'AIR' ? 1 : broadsideFactor(u, e.x, e.y), prof = profileFactor(e, u.x, u.y);
  // crossing the T: we fire broadside at an enemy whose bow or stern points at us
  const eb = angDiff(Math.atan2(u.y - e.y, u.x - e.x), e.heading);
  const crossed = u.t !== 'AIR' && broad > 0.85 && Math.abs(Math.sin(eb)) < 0.5 && broadsideFactor(e, u.x, u.y) < 0.7;
  const seaPen = 1 - Math.max(0, sim.sea - 2) * 0.06;
  const acc = clamp((0.16 + sim.side[u.side].q * 0.2) * (1 - 0.55 * bd / u.gunRange) * broad * prof * seaPen * (0.6 + u.crew / u.maxCrew * 0.4) + (crossed ? 0.12 : 0), 0.04, 0.85);
  const salvo = u.t === 'AIR' ? 2 : u.t === 'BB' ? 8 : u.t === 'CA' ? 6 : 4;
  sim.stats.salvoes++;
  for (let i = 0; i < salvo; i++) {
    const hit = sim.rnd() < acc;
    const spread = hit ? 3 : 12 + sim.rnd() * 26, ma = sim.rnd() * Math.PI * 2;
    // lead the target
    const flight = 0.8 + bd / 150;
    const lx = e.x + Math.cos(e.heading) * e.speed * KN * flight, ly = e.y + Math.sin(e.heading) * e.speed * KN * flight;
    sim.shots.push({ kind: u.t === 'AIR' ? 'bomb' : 'salvo', side: u.side, x0: u.x, y0: u.y, x1: lx + Math.cos(ma) * spread * (hit ? 1 : 1), y1: ly + Math.sin(ma) * spread, t0: sim.t + i * 0.05, dur: flight, hit, by: u.id });
    if (!hit) continue;
    sim.stats.hits++; if (broad > 0.85) sim.stats.broadsideHits++; if (prof < 0.75) sim.stats.bowOnHits++; if (crossed) sim.stats.crossT++;
    const dmg = C.power * (u.t === 'AIR' ? 2.4 : 1.0) * sim.side[u.side].q / SHIP_CLASS[e.t].armour * (0.7 + sim.rnd() * 0.6) * (crossed ? 1.25 : 1);
    shipHurt(sim, e, dmg, dmg * e.maxCrew / 100 * 0.9, u.t === 'AIR' ? 'bomb' : 'shell', u);
    if (crossed && sim.rnd() < 0.2) navalLog(sim, u.label + ' of ' + sim.names[u.side] + ' crosses the T of ' + e.label + ' of ' + sim.names[e.side] + '.');
  }
  if (sim.shots.length > 600) sim.shots.splice(0, sim.shots.length - 600);
}

function navalTorpedoes(sim, u, dt) {
  u.torpCooldown -= dt;
  if (!afloat(u) || u.torpRange <= 0 || u.torps <= 0 || u.torpCooldown > 0) return;
  if (sim.orders[u.side] === 'break') return;
  const canShoot = u.t === 'DD' ? (sim.orders[u.side] === 'torpRun' || u.state === 'torpedo_run' || true) : true;
  if (!canShoot) return;
  let best = null, bd = Infinity;
  for (const e of sim.ships) { if (e.side === u.side || !afloat(e) || e.t === 'AIR' || e.t === 'SS') continue; if (u.t === 'DD' && e.t === 'DD') continue; const d = dist(u.x, u.y, e.x, e.y); if (d < bd && d <= u.torpRange) { bd = d; best = e; } }
  if (!best) return;
  // destroyers not ordered to a torpedo run hold torpedoes until close
  if (u.t === 'DD' && sim.orders[u.side] !== 'torpRun' && bd > u.torpRange * 0.6) return;
  const e = best, torpSpeed = 42 * KN;
  // firing solution: lead the target
  const flight = bd / torpSpeed; const lx = e.x + Math.cos(e.heading) * e.speed * KN * flight, ly = e.y + Math.sin(e.heading) * e.speed * KN * flight;
  const base = Math.atan2(ly - u.y, lx - u.x);
  const n = Math.min(u.torps, u.t === 'DD' ? 4 : u.t === 'SS' ? 2 : u.t === 'AIR' ? 1 : 2);
  for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.045; sim.torps.push({ side: u.side, by: u.id, x: u.x, y: u.y, heading: a, speed: torpSpeed, life: u.torpRange / torpSpeed * 1.25, air: u.t === 'AIR' }); }
  u.torps -= n; u.torpCooldown = u.t === 'SS' ? 30 : 22; u.lastTorp = sim.t; sim.stats.torpsFired += n;
  if (u.t === 'DD') u.state = 'torpedo_run';
  navalLog(sim, u.label + ' of ' + sim.names[u.side] + ' launches ' + n + ' torpedo' + (n === 1 ? '' : 'es') + ' at ' + e.label + ' of ' + sim.names[e.side] + '.');
}
function stepTorps(sim, dt) {
  for (const p of sim.torps) {
    if (p.dead) continue;
    p.x += Math.cos(p.heading) * p.speed * dt; p.y += Math.sin(p.heading) * p.speed * dt; p.life -= dt;
    if (p.life <= 0 || sim.chart.aground(p.x, p.y, 0)) { p.dead = true; continue; }
    for (const e of sim.ships) {
      if (e.side === p.side || !afloat(e) || e.t === 'AIR') continue;
      const C = SHIP_CLASS[e.t];
      // hit if within the hull outline (ellipse along heading)
      const dx = p.x - e.x, dy = p.y - e.y, lx = dx * Math.cos(e.heading) + dy * Math.sin(e.heading), ly = -dx * Math.sin(e.heading) + dy * Math.cos(e.heading);
      if ((lx / (C.len * 0.55)) ** 2 + (ly / (C.beam * 0.9 + 2)) ** 2 <= 1) {
        p.dead = true; sim.stats.torpHits++;
        const by = sim.ships.find((s) => s.id === p.by);
        const dmg = (p.air ? 8 : 13) / SHIP_CLASS[e.t].armour * (0.75 + sim.rnd() * 0.5);
        sim.splashes.push({ x: p.x, y: p.y, t0: sim.t, big: true });
        shipHurt(sim, e, dmg, dmg * e.maxCrew / 100 * 1.2, 'torpedo', by);
        navalLog(sim, 'Torpedo hit on ' + e.label + ' of ' + sim.names[e.side] + ' (hull ' + Math.round(e.hull) + '%).');
        break;
      }
    }
  }
  sim.torps = sim.torps.filter((p) => !p.dead);
}

function shipCondition(sim, u, dt) {
  if (u.state === 'sinking') { u.sinkT += dt; u.list = Math.min(1, u.sinkT / 14); const lost = Math.min(u.crew, u.maxCrew * 0.01 * dt * 3); u.crew -= lost; sim.side[u.side].cas += lost; if (u.sinkT > 16) { u.state = 'sunk'; navalLog(sim, u.label + ' of ' + sim.names[u.side] + ' goes down.'); } return; }
  if (u.state === 'sunk') return;
  if (u.onFire > 0) { const d = u.onFire * 0.012 * dt; u.hull = Math.max(0, u.hull - d); const c = Math.min(u.crew, u.maxCrew * 0.0008 * u.onFire / 10 * dt * 10); u.crew -= c; sim.side[u.side].cas += c; u.onFire = Math.max(0, u.onFire - dt * (3 + sim.side[u.side].q * 3)); }
  if (u.flooding > 0) { u.hull = Math.max(0, u.hull - u.flooding * 0.01 * dt); u.flooding = Math.max(0, u.flooding - dt * (1.2 + sim.side[u.side].q)); }
  if ((u.hull <= 0) && afloat(u)) { u.state = 'sinking'; u.sinkT = 0; sim.stats.sunk++; sim.side[u.side].lost++; }
  if (sim.t - u.lastHit > 12) u.morale = Math.min(100, u.morale + dt * 0.4);
  if (u.morale < 20 && afloat(u) && u.state !== 'withdrawing' && u.t !== 'AIR') { u.state = 'withdrawing'; navalLog(sim, u.label + ' of ' + sim.names[u.side] + ' loses heart and falls out of line.'); }
}

export function navalOrder(sim, side, key) {
  if (!NAVAL_ORDERS.some((o) => o[0] === key)) return false;
  sim.orders[side] = key; sim.blockade[side] = key === 'blockade';
  for (const u of sim.ships) if (u.side === side && afloat(u) && u.state !== 'withdrawing') { if (key === 'torpRun' && u.t === 'DD') u.state = 'torpedo_run'; else if (key === 'screen') u.state = 'screening'; else if (u.state === 'torpedo_run' || u.state === 'screening') u.state = 'cruising'; }
  navalLog(sim, sim.names[side] + ' signals: ' + NAVAL_ORDERS.find((o) => o[0] === key)[1] + '.');
  return true;
}
function navalAI(sim, dt) {
  sim.aiT = (sim.aiT || 0) + dt; if (sim.aiT < 8) return; sim.aiT = 0;
  const s = 1, dd = sim.ships.filter((u) => u.side === s && u.t === 'DD' && afloat(u) && u.torps > 0).length;
  if (sim.side[s].lost >= 2 && sim.orders[s] !== 'break' && sim.side[s].morale < 35) navalOrder(sim, s, 'break');
  else if (dd >= 2 && sim.orders[s] === 'line' && sim.t > 20 && sim.rnd() < 0.5) navalOrder(sim, s, 'torpRun');
  else if (sim.orders[s] === 'line' && sim.t > 10 && sim.rnd() < 0.35) navalOrder(sim, s, 'crossT');
}

export function stepNavalSim(sim, dt) {
  if (!(dt > 0)) return sim;
  dt = Math.min(dt, 0.25);
  sim.t += dt;
  if (sim.over) return sim;
  // weather drifts slowly
  sim.wind.dir = wrap(sim.wind.dir + Math.sin(sim.t * 0.013 + sim.seed) * 0.004 * dt * 10);
  sim.wind.kn = clamp(sim.wind.kn + Math.sin(sim.t * 0.05 + sim.seed) * 0.02 * dt * 10, 2, 30);
  sim.sea = clamp(sim.wind.kn / 5, 1, 7);
  navalAI(sim, dt);
  for (const u of sim.ships) { if (u.state === 'sunk' || u.state === 'sinking') continue; if (u.state === 'withdrawing') { sim.orders; } moveShip(sim, u, dt); }
  for (const u of sim.ships) { navalGunnery(sim, u, dt); navalTorpedoes(sim, u, dt); }
  stepTorps(sim, dt);
  for (const u of sim.ships) shipCondition(sim, u, dt);
  for (let s = 0; s < 2; s++) { const L = sim.ships.filter((u) => u.side === s && afloat(u)); sim.side[s].morale = L.length ? L.reduce((a, u) => a + u.morale, 0) / L.length : 0; }
  const left = [0, 1].map((s) => sim.ships.filter((u) => u.side === s && afloat(u) && u.t !== 'AIR').length);
  const fled = [0, 1].map((s) => sim.orders[s] === 'break' && sim.ships.filter((u) => u.side === s && afloat(u)).every((u) => (s === 0 ? u.x < 40 : u.x > 960)));
  if (sim.t > 5 && (left[0] === 0 || left[1] === 0 || fled[0] || fled[1])) { sim.over = true; sim.winner = left[0] === 0 || fled[0] ? (left[1] === 0 || fled[1] ? null : 1) : 0; navalLog(sim, sim.winner == null ? 'Both fleets are spent or gone.' : 'The fleet of ' + sim.names[sim.winner] + ' holds the sea.'); }
  sim.splashes = sim.splashes.filter((p) => sim.t - p.t0 < 3);
  return sim;
}
export function navalSummary(sim) {
  return [0, 1].map((s) => { const L = sim.ships.filter((u) => u.side === s && u.t !== 'AIR'); return { name: sim.names[s], ships: L.length, afloat: L.filter(afloat).length, sinking: L.filter((u) => u.state === 'sinking').length, sunk: L.filter((u) => u.state === 'sunk').length, hull: Math.round(L.filter(afloat).reduce((a, u) => a + u.hull, 0) / Math.max(1, L.filter(afloat).length)), crew: Math.round(L.reduce((a, u) => a + u.crew, 0)), casualties: Math.round(sim.side[s].cas), morale: Math.round(sim.side[s].morale) }; });
}
export const isAfloat = afloat;
