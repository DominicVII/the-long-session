// The King's Taxi: hailed from anywhere on or beside a road in town, it comes to you, and drives you along the
// town's own roads (the routes the traffic keeps) to any district, landmark, shop or residence you choose.
// The fare is dynamic: the distance, the demand for cabs at this hour, the traffic on the roads, the time of day
// (rush hour, late night) and the weather (rain, storm). The fare is split between the taxi operator and the town
// treasury, and the operator spends its takings in the town's shops, so the money circulates.
import * as THREE from 'three';
import { el, clamp, bus } from '../util.js';
import { pulse } from './pulse.js';

const fmt = (n) => '\u0192' + (Math.round(n * 10) / 10).toLocaleString('en-US');
const ROAD_REACH = 16;     // on or beside a road: within this of a road centre line
const HAIL_AFTER = 2.0;    // seconds before the cab pulls up
const SPEED = 17;          // m/s along the road

// ---- the road network, built once from the traffic routes
function network(G) {
  if (G._roadNet) return G._roadNet;
  const nodes = [], edges = [];
  const nodeAt = (x, z) => { for (let i = 0; i < nodes.length; i++) if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < 7) return i; nodes.push({ x, z }); return nodes.length - 1; };
  const link = (a, b) => { if (a === b) return; const l = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z); edges.push([a, b, l]); };
  for (const rt of G.city?.traffic || []) {
    const raw = rt.pts || []; if (raw.length < 2) continue;
    // long straight runs get a node every 20 m, so routes that pass or cross can join along their length
    const pts = [];
    for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; pts.push(a); if (i + 1 === raw.length && rt.loop === false) break; const l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.floor(l / 20); for (let j = 1; j <= k; j++) pts.push({ x: a.x + (b.x - a.x) * j / (k + 1), z: a.z + (b.z - a.z) * j / (k + 1) }); }
    const ids = pts.map((p) => nodeAt(p.x, p.z));
    for (let i = 0; i + 1 < ids.length; i++) link(ids[i], ids[i + 1]);
    if (rt.loop !== false) link(ids[ids.length - 1], ids[0]);
  }
  // routes that pass close to one another are joined there (a crossing, a junction)
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z); if (d < 24 && !edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) link(i, j); }
  for (let guard = 0; guard < 12; guard++) {
    const comp = nodes.map(() => -1); let c = 0;
    const nb = nodes.map(() => []); for (const [a, b] of edges) { nb[a].push(b); nb[b].push(a); }
    for (let i = 0; i < nodes.length; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = c; while (st.length) { const u = st.pop(); for (const v of nb[u]) if (comp[v] < 0) { comp[v] = c; st.push(v); } } c++; }
    if (c <= 1) break;
    let best = null;
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (comp[i] !== comp[j]) { const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z); if (!best || d < best.d) best = { i, j, d }; }
    if (!best) break; link(best.i, best.j);
  }
  const adj = nodes.map(() => []); for (const [a, b, l] of edges) { adj[a].push([b, l]); adj[b].push([a, l]); }
  return (G._roadNet = { nodes, edges, adj });
}

// nearest point on any road edge to (x, z)
export function nearestRoad(G, x, z) {
  const N = network(G); let best = null;
  for (const [a, b] of N.edges) {
    const A = N.nodes[a], B = N.nodes[b], dx = B.x - A.x, dz = B.z - A.z, ll = dx * dx + dz * dz || 1;
    const t = clamp(((x - A.x) * dx + (z - A.z) * dz) / ll, 0, 1), px = A.x + dx * t, pz = A.z + dz * t, d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) best = { d, x: px, z: pz, a, b, t };
  }
  return best;
}
export function onRoad(G, pos) { const r = nearestRoad(G, pos.x, pos.z); return !!r && r.d <= ROAD_REACH && Math.abs(pos.y ?? 0) < 3; }

// shortest path on the network between the road points nearest two places
export function roadRoute(G, from, to) {
  const N = network(G), A = nearestRoad(G, from.x, from.z), B = nearestRoad(G, to.x, to.z);
  if (!A || !B) return [{ x: from.x, z: from.z }, { x: to.x, z: to.z }];
  const ends = (R) => [R.a, R.b];
  const dist = N.nodes.map(() => Infinity), prev = N.nodes.map(() => -1), done = N.nodes.map(() => false);
  for (const s of ends(A)) dist[s] = Math.hypot(N.nodes[s].x - A.x, N.nodes[s].z - A.z);
  for (;;) {
    let u = -1; for (let i = 0; i < dist.length; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity) break; done[u] = true;
    for (const [v, l] of N.adj[u]) if (dist[u] + l < dist[v]) { dist[v] = dist[u] + l; prev[v] = u; }
  }
  let end = -1, bd = Infinity;
  for (const e of ends(B)) { const d = dist[e] + Math.hypot(N.nodes[e].x - B.x, N.nodes[e].z - B.z); if (d < bd) { bd = d; end = e; } }
  const path = [{ x: B.x, z: B.z }];
  for (let u = end; u >= 0; u = prev[u]) path.push({ x: N.nodes[u].x, z: N.nodes[u].z });
  path.push({ x: A.x, z: A.z });
  path.reverse();
  return path.filter((p, i) => !i || Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) > 0.5);
}
const pathLen = (P) => P.reduce((a, p, i) => i ? a + Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z) : 0, 0);

// ---- destinations: landmarks, shops, districts and residences
export function destinations(G) {
  const out = [], seen = new Set();
  const add = (name, x, z, kind) => { const k = String(name || '').toLowerCase(); if (!name || seen.has(k) || !Number.isFinite(x) || !Number.isFinite(z)) return; seen.add(k); out.push({ name, x, z, kind }); };
  const home = G.city?.homeBed; if (home) add('Your residence', home.x, home.z, 'residence');
  for (const sp of G.B?.spots || []) {
    if (!sp.label || /^(Knock|Sit |Take the lift|Turn |Use )/.test(sp.label)) continue;
    if (['bed', 'wardrobe', 'pantry', 'tv', 'desk'].includes(sp.kind)) continue;
    add(sp.label, sp.x, sp.z, sp.kind === 'tshop' ? 'shop' : 'landmark');
  }
  for (const r of G.B?.rooms || []) {
    if (/^(road|grounds)$/.test(r.key)) continue;
    if (r.x1 - r.x0 > 900 || r.z1 - r.z0 > 900) continue;
    add(r.name, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, r.indoor ? 'building' : 'district');
  }
  const hs = G.city?.houses || []; for (const h of hs.slice(0, 6)) add('A residence on the east bank, no. ' + (h.i + 1), h.x, h.z, 'residence');
  return out;
}

// ---- the fare
export function fareFactors(G) {
  const P = pulse(G), s = G.career.s, h = P.minute / 60;
  const rush = (h >= 7.5 && h < 9.5) || (h >= 16.5 && h < 18.5), late = h >= 22 || h < 5.5;
  const traffic = (G.traffic?.list || []).filter((t) => t.m?.visible).length, trafficAll = (G.traffic?.list || []).length || 1;
  const trafficK = 1 + 0.25 * (traffic / trafficAll);
  const demandBase = rush ? 1.35 : late ? 1.25 : P.leagueNight ? 1.15 : 1;
  const recent = (s.taxi?.rides || []).filter((r) => r.d === s.day).length;
  const demand = demandBase * (1 + Math.min(0.3, recent * 0.03)) * (P.wet ? 1.1 : 1);
  const wx = P.weather === 'storm' ? 1.3 : P.wet ? 1.15 : 1;
  const tod = late ? 1.2 : rush ? 1.1 : 1;
  return { rush, late, trafficK, demand, wx, tod, weather: P.weather, phase: P.phase, mult: trafficK * demand * wx * tod };
}
export function fareFor(G, metres) {
  const F = fareFactors(G), km = metres / 1000;
  const base = 3, perKm = 9;
  const fare = Math.max(4, (base + perKm * km) * F.mult);
  return { fare: +fare.toFixed(1), km: +km.toFixed(2), ...F };
}
export function quote(G, dest, from = G.player.body.pos) {
  const route = roadRoute(G, from, dest), last = route[route.length - 1];
  const metres = pathLen(route) + Math.hypot(dest.x - last.x, dest.z - last.z);
  return { route, metres, ...fareFor(G, metres) };
}

// pay: the purse, then the split
export function payFare(G, q, dest) {
  const s = G.career.s, T = (s.taxi ||= { rides: [], operator: 0, treasury: 0, spent: 0 });
  if ((s.cash || 0) < q.fare) return false;
  s.cash = +((s.cash || 0) - q.fare).toFixed(1);
  const levy = +(q.fare * 0.2).toFixed(2), op = +(q.fare - levy).toFixed(2);
  s.money ||= {}; s.money.treasury = +(((s.money.treasury || 0) + levy)).toFixed(2);
  T.operator = +(T.operator + op).toFixed(2); T.treasury = +(T.treasury + levy).toFixed(2);
  T.rides.push({ d: s.day, to: dest.name, fare: q.fare, m: Math.round(q.metres) }); if (T.rides.length > 60) T.rides.shift();
  G.career.log("King's Taxi to " + dest.name + ': ' + fmt(q.fare) + ' (' + fmt(levy) + ' to the town treasury).', 'money');
  return true;
}

// the operator spends its takings in the town: shop tills and the market's trade
export function operatorSpends(G) {
  const s = G.career.s, T = s.taxi; if (!T || T.operator < 20) return 0;
  const spend = +(T.operator * 0.5).toFixed(2); T.operator = +(T.operator - spend).toFixed(2); T.spent = +(T.spent + spend).toFixed(2);
  const shops = Object.values(s.biz?.shops || {});
  if (shops.length) { const each = spend / shops.length; for (const sh of shops) sh.till = +((sh.till || 0) + each).toFixed(2); }
  if (s.mkt?.stocks) { const ks = Object.keys(s.mkt.stocks); const k = ks.find((x) => /line|dock/.test(x)) || ks[0]; if (k) s.mkt.stocks[k].px = +(s.mkt.stocks[k].px * (1 + Math.min(0.004, spend / 20000))).toFixed(2); }
  return spend;
}

// ---- cabbie chatter, from the town as it is
function chatter(G, q) {
  const s = G.career.s, P = pulse(G), L = [];
  const dest = q.destLabel || q.to || 'town';
  const fareStr = q.fare ? 'ƒ' + Number(q.fare).toFixed(2) : 'standard fare';
  if (q.rush) L.push('Peak-hour run toward ' + dest + ' (' + fareStr + ') — streets are packed across the district.');
  if (q.late) L.push('Night-shift meter on the way to ' + dest + ' (' + fareStr + '). Quiet roads after hours.');
  if (P.weather === 'storm') L.push('Storm surcharge to ' + dest + ' — wind and rain have emptied the pavements.');
  else if (P.wet) L.push('Wet roads heading to ' + dest + '; fares climb whenever rain hits the cobbles.');
  if (q.trafficK > 1.18) L.push('Heavy drayage and traffic on the ring road today (index ' + q.trafficK.toFixed(2) + 'x).');
  if (s.bread > 2.5) L.push('Bread at ƒ' + Number(s.bread).toFixed(2) + ' on Day ' + (s.day || 1) + ' — fuel and livery costs are up too.');
  const M = (s.milestones || [])[0]; if (M) L.push('Word on the stand today: ' + M.t + '.');
  if (P.leagueNight) L.push('Match night at Kings Bend Ground — half the evening fares are headed to the stadium.');
  if (!L.length) L.push('Clear run to ' + dest + ' on Day ' + (s.day || 1) + ' (' + fareStr + ').');
  return L[((s.day || 1) + Math.floor((G.clock?.minute || 0) / 15)) % L.length];
}

// ---- the ride
let cab = null;
function cabMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 4.2), new THREE.MeshStandardMaterial({ color: 0x1d3b2a, roughness: 0.45, metalness: 0.3 }));
  body.position.y = 0.65; body.castShadow = true;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.62, 2.2), new THREE.MeshStandardMaterial({ color: 0x142a1e, roughness: 0.4 }));
  top.position.set(0, 1.28, -0.2);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.25), new THREE.MeshStandardMaterial({ color: 0xe8c46a, emissive: 0xc9a23a, emissiveIntensity: 0.6 }));
  sign.position.set(0, 1.68, -0.2);
  const wheelG = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 14); wheelG.rotateZ(Math.PI / 2);
  const wm = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  for (const [x, z] of [[-0.85, 1.35], [0.85, 1.35], [-0.85, -1.35], [0.85, -1.35]]) { const w = new THREE.Mesh(wheelG, wm); w.position.set(x, 0.34, z); g.add(w); }
  g.add(body, top, sign); g.name = 'kings-taxi';
  return g;
}

function follow(path, dist) {
  let d = dist;
  for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z); if (d <= l) { const t = l ? d / l : 0; return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, z: path[i - 1].z + (path[i].z - path[i - 1].z) * t, yaw: Math.atan2(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z), done: false }; } d -= l; }
  const e = path[path.length - 1]; return { x: e.x, z: e.z, yaw: cab?.rotation.y || 0, done: true };
}

export function riding() { return !!cab; }

export async function taxiSheet(G) {
  // summonable from anywhere, like a ride-hailing app: the fare is quoted from wherever you stand and you ride straight there
  return import('./motors.js').then((m) => m.taxiHailSheet(G));
  if (cab) { G.ui.toast('You are already in a taxi.'); return; }
  const P = G.player.body.pos;
  if (G.car?.driving) { G.ui.toast('Not while you are driving.'); return; }
  if (!onRoad(G, P)) { G.ui.toast("The King's Taxi picks up on or beside a road. Walk to the nearest road and hail again.", '', 4500); return; }
  const here = { x: P.x, z: P.z };
  const list = destinations(G).map((d) => ({ ...d, q: quote(G, d, here) })).filter((d) => d.q.metres > 25).sort((a, b) => a.q.metres - b.q.metres);
  const F = fareFactors(G);
  return G.ui.sheet((doc, done) => {
    const body = el('div', { style: { maxHeight: '55vh', overflowY: 'auto' } });
    const search = el('input', { type: 'text', placeholder: 'Find a place\u2026', style: { width: '100%', boxSizing: 'border-box', padding: '6px', margin: '6px 0' } });
    const draw = () => {
      body.replaceChildren();
      const f = search.value.trim().toLowerCase();
      for (const d of list.filter((x) => !f || x.name.toLowerCase().includes(f)).slice(0, 60)) {
        const short = (G.career.s.cash || 0) < d.q.fare;
        body.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,.07)' } },
          el('span', null, d.name, el('div', { style: { fontSize: '11.5px', opacity: 0.7 } }, d.kind + ' \u00b7 ' + d.q.km + ' km')),
          el('button', { class: 'btn small' + (short ? '' : ' primary'), disabled: short ? 'disabled' : null, onclick: () => { done(null); startRide(G, d); } }, short ? fmt(d.q.fare) + ' \u00b7 purse short' : fmt(d.q.fare))));
      }
    };
    search.addEventListener('input', draw); search.addEventListener('keydown', (e) => e.stopPropagation());
    const why = [F.rush ? 'rush hour' : '', F.late ? 'late night' : '', F.weather === 'storm' ? 'storm' : F.wx > 1 ? 'rain' : '', F.trafficK > 1.18 ? 'heavy traffic' : '', F.demand > 1.1 ? 'high demand' : ''].filter(Boolean).join(', ');
    doc.append(el('div', { class: 'kick' }, "The King's Taxi"), el('h2', null, 'Where to?'), el('p', { class: 'note' }, 'Fares follow the distance, the demand, the traffic, the hour and the weather' + (why ? ' (now: ' + why + ')' : '') + '. A fifth of each fare goes to the town treasury. Purse ' + fmt(G.career.s.cash || 0) + '.'), search, body, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Not now')));
    draw();
  });
}

function startRide(G, dest) {
  const P = G.player, q = quote(G, dest, P.body.pos);
  if (!payFare(G, q, dest)) { G.ui.toast('Your purse does not cover the fare.'); return; }
  if (P.state === 'seat') P.stand?.();
  cab = cabMesh(); G.scene.add(cab);
  const road = nearestRoad(G, P.body.pos.x, P.body.pos.z);
  const back = q.route.length > 1 ? q.route[1] : { x: road.x + 10, z: road.z };
  cab.position.set(road.x + (back.x - road.x) * 0.6, 0.02, road.z + (back.z - road.z) * 0.6);
  cab.rotation.y = Math.atan2(road.x - back.x, road.z - back.z);
  const ride = { phase: 'hail', t: 0, dist: 0, path: q.route, q, dest, wasVisible: P.mesh?.visible };
  cab.userData.ride = ride;
  G._taxiRide = ride;
  G.ui.toast("The King's Taxi is on its way. " + fmt(q.fare) + ' paid.', '', 3000);
}

function endRide(G, ride) {
  const P = G.player, d = ride.dest, road = nearestRoad(G, d.x, d.z) || d;
  const dx = d.x - road.x, dz = d.z - road.z, l = Math.hypot(dx, dz) || 1, k = Math.min(l, 4);
  G.teleport?.(road.x + dx / l * k, 0.1, road.z + dz / l * k, Math.atan2(dx, dz));
  if (P.mesh) P.mesh.visible = ride.wasVisible ?? true;
  G.scene.remove(cab); cab = null; G._taxiRide = null;
  G.clock.minute += Math.max(1, Math.round(ride.q.metres / SPEED / 8));
  G.ui.toast(d.name + '. The cabbie: \u201c' + chatter(G, ride.q) + '\u201d', 'gold', 6500);
  bus.emit('taxi', d);
}

export function startTaxi(G) {
  if (G._taxi) return; G._taxi = true;
  let day = G.career?.s?.day;
  (G.tickers ||= []).push((dt) => {
    try {
      if (G.career?.s && G.career.s.day !== day) { day = G.career.s.day; operatorSpends(G); }
      if (!cab) return;
      const ride = cab.userData.ride, P = G.player; dt = Math.min(0.1, dt || 0.016);
      if (ride.phase === 'hail') { ride.t += dt; if (ride.t >= HAIL_AFTER) { ride.phase = 'ride'; if (P.mesh) P.mesh.visible = false; G.ui.toast('In. The cabbie: \u201c' + chatter(G, ride.q) + '\u201d', '', 4500); } return; }
      ride.dist += SPEED * dt * (ride.q.trafficK > 1.18 ? 0.85 : 1);
      const f = follow(ride.path, ride.dist);
      cab.position.set(f.x, 0.02, f.z); cab.rotation.y = f.yaw;
      P.place?.(f.x, 0.3, f.z, f.yaw);
      if (f.done) endRide(G, ride);
    } catch (e) { if (!G._taxiWarn) { G._taxiWarn = 1; console.warn('taxi', e); } }
  });
}

// the King's Taxi on the phone
export function taxiView(G, b) {
  return import('./motors.js').then((m) => m.taxiAppView(G, b));
  const s = G.career.s, T = s.taxi, near = onRoad(G, G.player.body.pos), F = fareFactors(G);
  b.append(el('h3', null, "The King's Taxi"), el('p', { style: { opacity: 0.8 } }, 'Hail a cab from anywhere on or beside a road (K, or E when the prompt offers it), pick any district, landmark, shop or residence, and be driven there along the roads. Fares follow distance, demand, traffic, the hour and the weather.'));
  b.append(el('p', { class: 'note' }, 'Now: ' + ([F.rush ? 'rush hour' : '', F.late ? 'late night' : '', F.weather === 'storm' ? 'storm' : F.wx > 1 ? 'rain' : '', 'traffic \u00d7' + F.trafficK.toFixed(2), 'demand \u00d7' + F.demand.toFixed(2)].filter(Boolean).join(' \u00b7 '))));
  b.append(el('div', { class: 'acts' }, el('button', { class: 'btn' + (near ? ' primary' : ''), onclick: () => { G.phone?.close?.(); taxiSheet(G); } }, near ? 'Hail a taxi' : 'Not beside a road')));
  if (T) b.append(el('p', { class: 'note' }, 'Rides so far: ' + T.rides.length + ' \u00b7 operator ' + fmt(T.operator) + ' \u00b7 to the town treasury ' + fmt(T.treasury) + ' \u00b7 spent in the shops ' + fmt(T.spent || 0)));
}
