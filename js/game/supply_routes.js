// JAP-110: living supply routes and deliveries for the town's businesses.
//
// Every trading business in Esopus and Kings Bend is registered from the world's own shopfronts and shop doors. Each
// trade has a daily supply rhythm: early-morning wholesale runs (flour and yeast to the bakers, produce and fish to the
// grocers and markets), midday provisions (cafes, taverns, hotels), and afternoon freight (textiles, hardware, papers,
// apothecary stock). Runs leave real supply hubs (the wharf and grain exchange, the freight yard at Union Station, the
// market depot, the mill store) and follow the town's own roads (the routes the traffic keeps) from kerb to kerb.
//
// Cause and effect: a business sells its stock down through the day. A delivery that arrives on time and full tops the
// stock back up, keeps the route's reliability high and the shelf prices fair. A late, short or missed delivery leaves the
// shelves thin: the business feels it as price pressure, thinner takings and a lower self-grade. Nothing is mandated;
// the grades are each business's own reading of how well it is supplied.
//
// The schedule is a pure function of the day, the clock and the weather, so it needs no per-vehicle save: the compact
// record s.supply keeps only each business's stock, reliability, grade and counters.
//
// Performance: at most POOL lightweight vehicles (a handful of boxes each, no shadows), built once and reused; hidden
// when idle, far from the player, or when the player is indoors. The per-frame update allocates nothing.
import { rng, bus, clamp } from '../util.js';

const DAY = 1440;
const POOL = 8;                 // delivery vehicles that can be on the road at once
const MAX_STOPS = 6;            // businesses per run
const SPEED = 7.5;              // m per game minute (about 8 m/s at normal clock speed)
const DWELL = 7;                // game minutes unloading at a kerb
const LOAD_T = 10;              // game minutes loading at the hub
const GRACE = 25;               // minutes after the planned arrival before a delivery counts as late
const CULL = 190;               // metres: vehicles further than this from the player are hidden
const ROAD_REACH = 60;

const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const mod = (a, n) => ((a % n) + n) % n;
const hhmm = (m) => { m = Math.round(mod(m, DAY)); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

// ---------------------------------------------------------------- trades, cargo and hubs
// interior kind (from the shop's sign) -> supply profile
export const PROFILES = {
  bakery:   { slot: 'early', hub: 'mill',   cargo: 'flour, yeast and butter',        vehicle: 'van',   words: 'bakery' },
  grocer:   { slot: 'early', hub: 'market', cargo: 'produce, eggs, cheese and fish', vehicle: 'truck', words: 'grocer' },
  butcher:  { slot: 'early', hub: 'market', cargo: 'sides of beef and pork',         vehicle: 'truck', words: 'butcher' },
  general:  { slot: 'early', hub: 'wharf',  cargo: 'flour, candles, soap and lamp oil', vehicle: 'van', words: 'general store' },
  exchange: { slot: 'early', hub: 'wharf',  cargo: 'seed wheat, oats and coal',      vehicle: 'truck', words: 'grain exchange' },
  cafe:     { slot: 'midday', hub: 'market', cargo: 'coffee, milk, eggs and provisions', vehicle: 'van', words: 'cafe' },
  tavern:   { slot: 'midday', hub: 'wharf', cargo: 'kegs of ale and cases of wine',  vehicle: 'truck', words: 'tavern' },
  hotel:    { slot: 'midday', hub: 'market', cargo: 'provisions and linen',          vehicle: 'truck', words: 'hotel' },
  chemist:  { slot: 'midday', hub: 'station', cargo: 'tonics, powders and soap',     vehicle: 'van',   words: 'apothecary' },
  cloth:    { slot: 'afternoon', hub: 'station', cargo: 'bolts of cloth and finished garments', vehicle: 'van', words: 'tailor and dry goods' },
  hardware: { slot: 'afternoon', hub: 'station', cargo: 'tools, nails, paint and rope', vehicle: 'truck', words: 'hardware merchant' },
  books:    { slot: 'afternoon', hub: 'station', cargo: 'papers, books and stationery', vehicle: 'van',  words: 'bookseller and printer' },
  watch:    { slot: 'afternoon', hub: 'station', cargo: 'watch parts and jewellery',  vehicle: 'van',   words: 'watchmaker' },
  fancy:    { slot: 'afternoon', hub: 'station', cargo: 'toys, tobacco, flowers and records', vehicle: 'van', words: 'fancy goods shop' },
  barber:   { slot: 'afternoon', hub: 'wharf', cargo: 'soap, razors and hair tonic',  vehicle: 'cart',  words: 'barber' },
};
// Main Street trades (business.js / storefronts.js kinds) -> interior kinds
const MAIN_KIND = { grocer: 'grocer', market: 'grocer', bakery: 'bakery', cafe: 'cafe', hotel: 'hotel', barber: 'barber', tailor: 'cloth',
  apothecary: 'chemist', iron: 'hardware', chandlery: 'hardware', courier: 'books', kiosk: 'books', wharf: 'exchange', counter: 'books' };

export const SLOTS = {
  early:     { name: 'early-morning wholesale run', load: 5 * 60 + 10, depart: 5 * 60 + 30, sunday: 7 * 60 + 30 },
  midday:    { name: 'midday delivery',             load: 10 * 60 + 40, depart: 11 * 60, sunday: 12 * 60 },
  afternoon: { name: 'afternoon freight run',       load: 14 * 60 + 10, depart: 14 * 60 + 30, sunday: 15 * 60 + 30 },
};
const SLOT_KEYS = ['early', 'midday', 'afternoon'];

export const HUBS = {
  wharf:   { name: 'the wharf and the Grain Exchange', short: 'the wharf', x: 1072, z: 0 },
  market:  { name: 'the market depot on Market Row',   short: 'Market Row', x: 917, z: 0 },
  mill:    { name: 'the mill store on the west bank',  short: 'the mill store', x: 884, z: -150 },
  station: { name: 'the freight yard at Union Station', short: 'Union Station', x: 1298, z: 200 },
};

function interiorKind(name) {
  const n = String(name).toUpperCase();
  if (/WATCH|CLOCK|JEWEL|OPTIC|PAWN|HOROLOG/.test(n)) return 'watch';
  if (/EXCHANGE|SEED|FEED\b|COAL MERCH|GRAIN|CORN MERCH/.test(n)) return 'exchange';
  if (/TAVERN|WINE|SPIRIT|BILLIARD|MUSIC HALL|SALOON|ALEHOUSE|\bPUB\b|\bBAR\b/.test(n)) return 'tavern';
  if (/NOTARY|INSUR|TELEGRAPH|CONSULAR POST|LAND OFFICE|AGENCY|ASSURANCE/.test(n)) return 'office';
  if (/TOY|PHOTO|RADIO|ELECTRIC|TOBACCO|FLORIST|FURNITURE|GIFT|MUSIC SHOP|NOVELT/.test(n)) return 'fancy';
  return /BAKER|BAKKERIJ|BAKERY|PASTRY|BREAD/.test(n) ? 'bakery' : /BARBER|KAPPER|SHAVE/.test(n) ? 'barber' : /BUTCHER|SLAGER|MEAT|SAUSAGE/.test(n) ? 'butcher' : /DINER|CAFE|TEA|LUNCH|KROON|HOTEL/.test(n) ? 'cafe' : /GROCER|FISH|DAIRY|CHEESE|MARKET|FRUIT/.test(n) ? 'grocer' : /TAILOR|DRY GOODS|HABERDASH|CLOTH|SHOE|HOEDEN|DRESS/.test(n) ? 'cloth'
    : /LEDGER|BOOK|NEWS|STATION|PRINT|COURIER|KIOSK/.test(n) ? 'books' : /HARDWARE|IRON|SADDL|GUN|CHANDL|TOOL|ZONEN/.test(n) ? 'hardware' : /APOTHE|CHEMIST|DRUG|PHARM/.test(n) ? 'chemist' : /BANK|SAVINGS|LOAN/.test(n) ? 'bank' : 'general';
}
const SKIP = /PARISH|CHURCH|UNION HALL|TOWN HALL|CAMPAIGN|BANK|SAVINGS|NOTARY|INSUR|TELEGRAPH|CONSULAR|LAND OFFICE|AGENCY|ASSURANCE|FEDERAL|COUNTY|HOSPITAL|SCHOOL|STADIUM|CINEMA|POWER/;

// ---------------------------------------------------------------- street names (the town grids' own naming)
const ZN = ['Front', 'Water', 'Wall', 'Crown', 'Pearl', 'Green', 'Fair', 'Union', 'Mill', 'Church', 'Market', 'Bridge', 'Maiden Lane', 'Orchard', 'Prince', 'Hurley', 'North Front', 'Kings'];
const XN = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const GRIDS = [
  { xs: [1130, 1186, 1242, 1298, 1354], zs: [-250, -200, -150, -100, -50, 0, 50, 100, 150, 200, 250], seed: 541, custom: { z: { 0: 'Front Street', 50: 'Water Street', '-50': 'Kings Street', 150: 'Bleeker Street' } } },
  { xs: [884, 940, 996, 1066], zs: [50, 100, 150, 200, 250], seed: 542, custom: { z: { 50: 'Water Street', 150: 'Bleeker Street' } } },
  { xs: [884, 940, 986], zs: [-250, -200, -150, -100, -50], seed: 543, custom: {} },
  { xs: [1000, 1066], zs: [-250, -180], seed: 544, custom: {} },
];
function gridStreet(g, ax, c) {
  const custom = g.custom[ax]?.[c]; if (custom) return custom;
  if (ax === 'z') { const nm = ZN[mod(g.zs.indexOf(c) + g.seed, ZN.length)]; return nm + (/Lane/.test(nm) ? '' : ' Street'); }
  return XN[mod(g.xs.indexOf(c), XN.length)] + ' Avenue';
}
export function streetAt(x, z) {
  if (x < 860) return Math.abs(z) < 14 ? 'the avenue to Esopus' : 'the Capitol ring road';
  if (x > 1076 && x < 1116) return "King's Bridge";
  let best = null;
  for (const g of GRIDS) {
    if (x < g.xs[0] - 30 || x > g.xs[g.xs.length - 1] + 30 || z < g.zs[0] - 30 || z > g.zs[g.zs.length - 1] + 30) continue;
    for (const c of g.zs) { const d = Math.abs(z - c); if (!best || d < best.d) best = { d, n: gridStreet(g, 'z', c) }; }
    for (const c of g.xs) { const d = Math.abs(x - c); if (!best || d < best.d) best = { d, n: gridStreet(g, 'x', c) }; }
  }
  if (best) return best.n;
  if (Math.abs(z) < 20 && x >= 860 && x <= 1076) return 'Main Street';
  return x > 1112 ? 'the east bank streets' : 'the west bank streets';
}
const townOfX = (x) => (x > 1180 ? 'Kings Bend' : 'Esopus');

// ---------------------------------------------------------------- road network (built once from the traffic routes)
function network(G) {
  if (G._supplyNet) return G._supplyNet;
  const routes = G.city?.traffic || [];
  if (!routes.length) return null;
  const nodes = [], edges = [];
  const nodeAt = (x, z) => { for (let i = 0; i < nodes.length; i++) if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < 7) return i; nodes.push({ x, z }); return nodes.length - 1; };
  const link = (a, b) => { if (a === b) return; edges.push([a, b, Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z)]); };
  for (const rt of routes) {
    const raw = rt.pts || []; if (raw.length < 2) continue;
    const pts = [];
    for (let i = 0; i < raw.length; i++) {
      const a = raw[i], b = raw[(i + 1) % raw.length]; pts.push(a);
      if (i + 1 === raw.length && rt.loop === false) break;
      const l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.floor(l / 20);
      for (let j = 1; j <= k; j++) pts.push({ x: a.x + (b.x - a.x) * j / (k + 1), z: a.z + (b.z - a.z) * j / (k + 1) });
    }
    const ids = pts.map((p) => nodeAt(p.x, p.z));
    for (let i = 0; i + 1 < ids.length; i++) link(ids[i], ids[i + 1]);
    if (rt.loop !== false) link(ids[ids.length - 1], ids[0]);
  }
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z);
    if (d < 24 && !edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) link(i, j);
  }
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
  return (G._supplyNet = { nodes, edges, adj });
}
function nearestRoad(N, x, z) {
  let best = null;
  for (const [a, b] of N.edges) {
    const A = N.nodes[a], B = N.nodes[b], dx = B.x - A.x, dz = B.z - A.z, ll = dx * dx + dz * dz || 1;
    const t = clamp(((x - A.x) * dx + (z - A.z) * dz) / ll, 0, 1), px = A.x + dx * t, pz = A.z + dz * t, d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) best = { d, x: px, z: pz, a, b };
  }
  return best;
}
// shortest road path between the road points nearest two places; returns [{x,z}...]
export function roadPath(G, from, to) {
  const N = network(G);
  if (!N) return [{ x: from.x, z: from.z }, { x: to.x, z: to.z }];
  const A = nearestRoad(N, from.x, from.z), B = nearestRoad(N, to.x, to.z);
  const n = N.nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  for (const s of [A.a, A.b]) dist[s] = Math.min(dist[s], Math.hypot(N.nodes[s].x - A.x, N.nodes[s].z - A.z));
  for (;;) {
    let u = -1, bd = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
    if (u < 0) break; done[u] = 1;
    for (const [v, l] of N.adj[u]) if (dist[u] + l < dist[v]) { dist[v] = dist[u] + l; prev[v] = u; }
  }
  let end = -1, ed = Infinity;
  for (const e of [B.a, B.b]) { const d = dist[e] + Math.hypot(N.nodes[e].x - B.x, N.nodes[e].z - B.z); if (d < ed) { ed = d; end = e; } }
  const path = [{ x: B.x, z: B.z }];
  for (let u = end; u >= 0; u = prev[u]) path.push({ x: N.nodes[u].x, z: N.nodes[u].z });
  path.push({ x: A.x, z: A.z });
  path.reverse();
  return path.filter((p, i) => !i || Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) > 0.5);
}
const pathLen = (P) => { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); return l; };

// ---------------------------------------------------------------- businesses
export const bizKey = (town, name) => (town || 'Esopus') + '|' + String(name || '').toUpperCase().trim();

export function businesses(G) {
  if (G._supplyBiz && G._supplyBiz.n === ((G.B?.shopfronts || []).length + (G.director?.spots || []).length)) return G._supplyBiz.list;
  const seen = new Map();
  const add = (name, town, x, z, kindHint) => {
    name = String(name || '').trim(); if (!name || !Number.isFinite(x) || !Number.isFinite(z)) return;
    if (SKIP.test(name.toUpperCase())) return;
    let kind = interiorKind(name);
    if (kind === 'general' && kindHint && MAIN_KIND[kindHint]) kind = MAIN_KIND[kindHint];
    if (!PROFILES[kind]) return;
    town = town || townOfX(x);
    if (/^Esopus (East|South|North|Heights)$/.test(town)) town = 'Esopus';
    const k = bizKey(town, name);
    if (seen.has(k)) return;
    seen.set(k, { id: k, name, town, kind, x, z, profile: PROFILES[kind] });
  };
  for (const sh of G.B?.places?.shops || []) { const nd = G.B.nodes?.get(sh.p); if (nd) add(sh.name, 'Esopus', nd.x, nd.z, sh.kind); }
  for (const f of G.B?.shopfronts || []) add(f.name, f.town, f.x, f.z, null);
  for (const sp of G.director?.spots || []) if (sp.kind === 'tshop') add(sp.name || sp.label, sp.state, sp.x, sp.z, null);
  for (const u of Object.values(G.career?.s?.sfm?.units || {})) if (u && u.x != null) add(u.name, u.town, u.x, u.z, u.kind);
  const list = [...seen.values()];
  // kerb / loading point: the nearest road point, pulled 2.2 m toward the kerb side of the shop
  const N = network(G);
  for (const b of list) {
    b.street = streetAt(b.x, b.z);
    if (N) { const R = nearestRoad(N, b.x, b.z); b.kx = R.x; b.kz = R.z; b.roadD = R.d; } else { b.kx = b.x; b.kz = b.z; b.roadD = 0; }
  }
  G._supplyBiz = { n: (G.B?.shopfronts || []).length + (G.director?.spots || []).length, list };
  return list;
}

// ---------------------------------------------------------------- saved record (compact)
export function supplyOf(G) {
  const s = G.career.s;
  if (!s.supply) s.supply = { v: 1, day: s.day, b: {}, led: { d: s.day, ok: 0, late: 0, short: 0, miss: 0 } };
  const S = s.supply; S.b ||= {}; S.led ||= { d: s.day, ok: 0, late: 0, short: 0, miss: 0 };
  return S;
}
// record per business: [stock, reliability, grade, flags(1 late,2 short,4 missed,8 delivered today), deliveries, misses]
function rec(G, b) {
  const S = supplyOf(G);
  let r = S.b[b.id];
  if (!r) { const q = rng('supply:' + b.id); r = S.b[b.id] = [r2(0.7 + q() * 0.25), 0.9, 0.8, 0, 0, 0]; }
  return r;
}
export const stockOf = (G, town, name) => { const r = supplyOf(G).b[bizKey(town, name)] || Object.entries(supplyOf(G).b).find(([k]) => k.endsWith('|' + String(name).toUpperCase().trim()))?.[1]; return r ? r[0] : null; };
// price pressure from thin stock: 1 when well supplied, up to 1.25 when bare
export function pricePressure(G, name, town) {
  try { const st = stockOf(G, town, name); if (st == null) return 1; return r3(clamp(1 + (0.6 - st) * 0.6, 0.97, 1.25)); } catch (e) { return 1; }
}
// takings factor for a business's own books: thin shelves sell less
export function supplyFactor(G, name) {
  try { const st = stockOf(G, null, name); if (st == null) return 1; return clamp(0.72 + 0.28 * Math.min(1, st / 0.6), 0.72, 1); } catch (e) { return 1; }
}

// ---------------------------------------------------------------- the day's runs (deterministic)
function weekday(G, day) {
  // the Republic's calendar: day 1 is a Monday unless the career says otherwise
  const w = G.career?.s?.weekday ?? G.career?.s?.dow;
  if (typeof w === 'number' && day === G.career.s.day) return mod(w, 7);
  return mod(day - 1, 7);
}
const isSunday = (G, day) => weekday(G, day) === 6;

function conditions(G, day) {
  const s = G.career.s, q = rng('supplywx:' + day);
  const flood = clamp(s.flood || 0, 0, 1);
  const wx = String(G.sky?.wKey || '');
  const weather = wx === 'storm' ? 0.35 : wx === 'snow' ? 0.3 : wx === 'rain' ? 0.12 : 0;
  return { flood, weather, q };
}

export function planDay(G, day) {
  const cache = (G._supplyPlan ||= {});
  const list = businesses(G);
  const key = day + ':' + list.length + ':' + (G.career.s.flood || 0) + ':' + String(G.sky?.wKey || '');
  if (cache.key === key) return cache.runs;
  const C = conditions(G, day), sunday = isSunday(G, day);
  const N0 = network(G), hubRoad = {};
  for (const [hk, h] of Object.entries(HUBS)) { const R = N0 ? nearestRoad(N0, h.x, h.z) : null; hubRoad[hk] = R && R.d <= 400 ? { ...h, x: R.x, z: R.z } : h; }
  const runs = [];
  for (const slot of SLOT_KEYS) {
    const S = SLOTS[slot];
    const depart0 = sunday ? S.sunday : S.depart;   // Sunday runs leave later, after morning service
    const groups = new Map();
    for (const b of list) {
      if (b.profile.slot !== slot) continue;
      const gk = b.profile.hub; if (!groups.has(gk)) groups.set(gk, []); groups.get(gk).push(b);
    }
    for (const [hubK, bs] of groups) {
      const hub = hubRoad[hubK];
      // nearest-neighbour ordering from the hub, so a run works along the streets instead of criss-crossing
      const left = bs.slice(), order = [];
      let cx = hub.x, cz = hub.z;
      while (left.length) { let bi = 0, bd = Infinity; for (let i = 0; i < left.length; i++) { const d = Math.hypot(left[i].kx - cx, left[i].kz - cz); if (d < bd) { bd = d; bi = i; } } const b = left.splice(bi, 1)[0]; order.push(b); cx = b.kx; cz = b.kz; }
      const chunks = Math.ceil(order.length / MAX_STOPS);
      for (let c = 0; c < chunks; c++) {
        const stops = order.slice(Math.floor(c * order.length / chunks), Math.floor((c + 1) * order.length / chunks));
        const id = slot + ':' + hubK + ':' + c;
        const q = rng('supplyrun:' + day + ':' + id);
        // route trouble: weather, the flood on the river roads, and the ordinary chances of the road
        const trouble = clamp(C.weather + C.flood * 0.6 + (q() < 0.12 ? 0.3 : 0), 0, 1);
        const delay = Math.round(trouble * 70 * (0.5 + q() * 0.5) + (q() < 0.08 ? 20 : 0));
        const missed = trouble > 0.55 && q() < 0.35;
        const load = clamp(1 - trouble * 0.45 * q() - (q() < 0.1 ? 0.2 : 0), 0.35, 1);
        const speed = SPEED * (1 - trouble * 0.35);
        const legs = [];
        let from = { x: hub.x, z: hub.z }, t = depart0 + delay, len = 0;
        for (const b of stops) {
          const path = roadPath(G, from, { x: b.kx, z: b.kz }), L = pathLen(path);
          const dep = t, arr = dep + L / speed;
          legs.push({ b, path, len: L, dep, arr, done: arr + DWELL });
          len += L; t = arr + DWELL; from = { x: b.kx, z: b.kz };
        }
        const back = roadPath(G, from, { x: hub.x, z: hub.z }), BL = pathLen(back);
        legs.push({ b: null, path: back, len: BL, dep: t, arr: t + BL / speed, done: t + BL / speed });
        len += BL;
        runs.push({ id, day, slot, hubK, hub, stops, legs, delay, missed, load: r2(load), depart: depart0 + delay, start: depart0 + delay - LOAD_T, end: legs[legs.length - 1].done, len: Math.round(len),
          vehicle: stops[0].profile.vehicle, cargo: stops[0].profile.cargo, trouble: r2(trouble) });
      }
    }
  }
  for (const run of runs) for (const leg of run.legs) leg.planArr = leg.arr - run.delay;
  cache.key = key; cache.runs = runs;
  return runs;
}

// planned arrival for each stop, and whether it is late
function stopLate(run, leg) { return leg.arr > leg.planArr + GRACE; }

// ---------------------------------------------------------------- applying outcomes
function shelfRec(G, b) {
  const t = G.career.s.town?.trade?.shops; if (!t) return null;
  return t[b.id] || Object.values(t).find((x) => String(x.n).toUpperCase() === b.name.toUpperCase()) || null;
}
function unitRec(G, b) {
  const U = G.career.s.sfm?.units; if (!U) return null;
  return Object.values(U).find((u) => String(u.name).toUpperCase() === b.name.toUpperCase() && (!u.town || u.town === b.town || /^Esopus/.test(u.town))) || null;
}
const MAXS = (kind) => Math.round((kind === 'cafe' || kind === 'tavern' ? 30 : kind === 'bakery' ? 24 : kind === 'barber' ? 40 : kind === 'watch' ? 8 : 14) * 1.6);

function deliverTo(G, run, leg) {
  const b = leg.b, r = rec(G, b), S = supplyOf(G);
  const late = stopLate(run, leg), fill = run.load;
  const before = r[0];
  const gain = (1 - before) * (late ? 0.75 : 0.95) * fill + 0.05 * fill;
  r[0] = r2(clamp(before + gain, 0, 1));
  const good = !late && fill >= 0.85;
  r[1] = r2(clamp(r[1] * 0.8 + (good ? 1 : late ? 0.45 : 0.6) * 0.2, 0, 1));
  r[3] = (r[3] | 8) & ~(4) | (late ? 1 : 0) | (fill < 0.85 ? 2 : 0);
  r[4] = (r[4] || 0) + 1;
  if (late) S.led.late++; else S.led.ok++;
  if (fill < 0.85) S.led.short++;
  // the shelves themselves: pending wholesaler orders come in with the delivery, and a scheduled run tops the shelves up
  const sh = shelfRec(G, b);
  if (sh && sh.stock) {
    const max = MAXS(sh.k), top = late ? 0.8 : 1;
    for (const k of Object.keys(sh.stock)) sh.stock[k] = Math.min(max, Math.max(sh.stock[k] || 0, Math.round(max * 0.62 * fill * top)));
    if (Array.isArray(sh.on) && sh.on.length) {
      for (const o of sh.on) {
        const q = Math.max(1, Math.round(o.q * fill));
        sh.stock[o.i] = Math.min(max, (sh.stock[o.i] || 0) + q);
        const cost = Math.round((o.c || 0) * q / Math.max(1, o.q) * 100) / 100;
        sh.till = Math.round(((sh.till || 0) - cost) * 100) / 100; sh.restock = Math.round(((sh.restock || 0) + cost) * 100) / 100;
      }
      sh.on = [];
    }
  }
  const u = unitRec(G, b);
  if (u) u.stock = r2(clamp(Math.max(u.stock ?? 1, r[0]), 0, 1));
  b.lastLeg = leg; b.lastRun = run;
  bus.emit('supply:delivered', { id: b.id, name: b.name, late, fill, stock: r[0] });
}
function missStop(G, run, leg) {
  const b = leg.b, r = rec(G, b), S = supplyOf(G);
  r[0] = r2(clamp(r[0] - 0.12, 0, 1));
  r[1] = r2(clamp(r[1] * 0.8 + 0.1 * 0.2, 0, 1));
  r[3] |= 4; r[5] = (r[5] || 0) + 1;
  S.led.miss++;
  const u = unitRec(G, b); if (u) u.stock = r2(clamp(Math.min(u.stock ?? 1, r[0] + 0.1), 0, 1));
}

// each business grades itself from its stock and how reliably its route has served it
function grade(r) {
  const g = clamp(0.6 * Math.min(1, r[0] / 0.75) + 0.4 * r[1], 0, 1);
  r[2] = r2(g);
}
export const gradeWord = (g) => g >= 0.85 ? 'well supplied' : g >= 0.7 ? 'steady' : g >= 0.5 ? 'tight' : 'short';

// ---------------------------------------------------------------- simulation clock
const sim = { G: null, day: null, minute: 0, applied: new Map(), hourMark: 0 };

function rollDay(G, day) {
  const S = supplyOf(G);
  if (S.day !== day) {
    // close yesterday: consumption overnight is small; grades settle
    for (const r of Object.values(S.b)) { r[3] = 0; grade(r); }
    S.day = day;
    S.led = { d: day, ok: 0, late: 0, short: 0, miss: 0 };
    S.ap = {}; S.ch = 0;
  }
  sim.day = day; sim.applied = new Map(Object.entries(S.ap || {})); sim.hourMark = 0; sim.consumedH = S.ch || 0;
}

// consumption through the trading day: shelves sell down between deliveries
function consume(G, fromMin, toMin) {
  const open0 = 7 * 60, open1 = 21 * 60;
  const a = Math.max(fromMin, open0), b = Math.min(toMin, open1);
  if (b <= a) return;
  const hours = (b - a) / 60;
  for (const biz of businesses(G)) {
    const r = rec(G, biz);
    const rate = biz.kind === 'bakery' || biz.kind === 'grocer' || biz.kind === 'cafe' ? 0.05 : 0.035;
    r[0] = r2(clamp(r[0] - rate * hours, 0.05, 1));
  }
}

// advance the supply day to (day, minute). Applies every delivery whose unload has finished by then.
export function advance(G, day, minute) {
  if (!G.career?.s) return;
  if (sim.G !== G) { sim.G = G; sim.day = null; }
  if (sim.day !== day) rollDay(G, day);
  const runs = planDay(G, day);
  for (const run of runs) {
    let mask = sim.applied.get(run.id) || 0;
    for (let i = 0; i < run.stops.length; i++) {
      const bit = 1 << i; if (mask & bit) continue;
      const leg = run.legs[i];
      if (run.missed) {
        if (minute >= run.depart + 60) { missStop(G, run, leg); mask |= bit; }
      } else if (minute >= leg.done) { deliverTo(G, run, leg); mask |= bit; }
    }
    sim.applied.set(run.id, mask);
    if (mask) (supplyOf(G).ap ||= {})[run.id] = mask;   // so a reload mid-day never delivers the same stop twice
  }
  // consumption is settled hour by hour, so frequent small steps never round away to nothing
  const hNow = Math.floor(minute / 60);
  if (hNow > sim.consumedH) { consume(G, sim.consumedH * 60, hNow * 60); sim.consumedH = hNow; supplyOf(G).ch = hNow; }
  sim.minute = minute;
  const S = supplyOf(G);
  if (minute - sim.hourMark >= 60 || minute < sim.hourMark) { sim.hourMark = minute; for (const r of Object.values(S.b)) grade(r); }
}

// where a run's vehicle is at a given minute: returns false if it is not out
const pose = { x: 0, z: 0, yaw: 0, phase: 'idle', leg: -1, crates: 0 };
function runPose(run, minute) {
  if (run.missed || minute < run.start || minute > run.end) return false;
  if (minute < run.depart) { const h = run.hub; pose.x = h.x; pose.z = h.z; pose.yaw = 0; pose.phase = 'loading'; pose.leg = -1; pose.crates = 1; return true; }
  for (let i = 0; i < run.legs.length; i++) {
    const leg = run.legs[i];
    if (minute <= leg.arr) {
      const f = leg.arr > leg.dep ? clamp((minute - leg.dep) / (leg.arr - leg.dep), 0, 1) : 1;
      pointAlong(leg.path, leg.len * f);
      pose.phase = 'driving'; pose.leg = i; pose.crates = 1 - i / Math.max(1, run.stops.length);
      return true;
    }
    if (minute <= leg.done && leg.b) {
      const P = leg.path, e = P[P.length - 1], p = P[Math.max(0, P.length - 2)] || e;
      pose.x = e.x; pose.z = e.z; pose.yaw = Math.atan2(e.x - p.x, e.z - p.z);
      pose.phase = 'unloading'; pose.leg = i; pose.crates = 1 - (i + 0.5) / Math.max(1, run.stops.length);
      return true;
    }
  }
  return false;
}
function pointAlong(P, d) {
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (d <= l || i === P.length - 1) { const t = l > 0 ? clamp(d / l, 0, 1) : 0; pose.x = a.x + (b.x - a.x) * t; pose.z = a.z + (b.z - a.z) * t; pose.yaw = Math.atan2(b.x - a.x, b.z - a.z); return; }
    d -= l;
  }
  const e = P[P.length - 1]; pose.x = e.x; pose.z = e.z;
}


// ---------------------------------------------------------------- visuals
let THREE = null, GROUP = null;
const VEH = [];
const _pp = { x: 0, z: 0 };

function buildVehicle(kind, paint) {
  const g = new THREE.Group();
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = false; m.receiveShadow = false; g.add(m); return m; };
  const wheel = (x, z, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 10), mat(0x1c1a18)); m.rotation.z = Math.PI / 2; m.position.set(x, r, z); m.castShadow = false; g.add(m); };
  const crates = [];
  if (kind === 'cart') {
    box(1.3, 0.5, 2.2, paint, 0, 0.75, -0.2);
    box(0.08, 0.08, 1.6, 0x4a3524, -0.45, 0.7, 1.6); box(0.08, 0.08, 1.6, 0x4a3524, 0.45, 0.7, 1.6);
    wheel(-0.75, -0.2, 0.5); wheel(0.75, -0.2, 0.5);
    for (let i = 0; i < 3; i++) crates.push(box(0.5, 0.42, 0.5, 0x9a7244, (i - 1) * 0.42, 1.2, -0.3));
  } else if (kind === 'van') {
    box(1.9, 1.7, 3.2, paint, 0, 1.3, -0.6);
    box(1.8, 1.2, 1.5, paint, 0, 1.05, 1.7);
    box(1.6, 0.6, 0.06, 0x2b3a48, 0, 1.35, 2.46);
    for (const x of [-0.95, 0.95]) { wheel(x, 1.6, 0.38); wheel(x, -1.3, 0.38); }
    for (let i = 0; i < 2; i++) crates.push(box(0.55, 0.45, 0.55, 0x9a7244, (i - 0.5) * 0.7, 2.37, -0.8));
  } else {
    box(2.2, 1.9, 3.8, paint, 0, 1.55, -1.0);
    box(2.1, 1.6, 1.6, paint, 0, 1.35, 1.8);
    box(1.9, 0.7, 0.06, 0x2b3a48, 0, 1.7, 2.61);
    for (const x of [-1.05, 1.05]) { wheel(x, 1.8, 0.45); wheel(x, -1.6, 0.45); }
    for (let i = 0; i < 4; i++) crates.push(box(0.7, 0.55, 0.7, i % 2 ? 0x8a6a3e : 0xa8814c, ((i % 2) - 0.5) * 0.85, 2.78, -1.6 + Math.floor(i / 2) * 0.9));
  }
  g.userData.crates = crates;
  g.visible = false;
  return g;
}

async function ensureVisuals(G) {
  if (GROUP || !G.scene) return;
  try { THREE = await import('three'); } catch (e) { return; }
  GROUP = new THREE.Group(); GROUP.name = 'supplyDeliveries';
  const paints = { cart: 0x5a4632, van: 0x3d5a45, truck: 0x6b2f2a };
  const kinds = ['truck', 'van', 'cart', 'truck', 'van', 'truck', 'van', 'cart'];
  for (let i = 0; i < POOL; i++) { const m = buildVehicle(kinds[i], paints[kinds[i]]); m.userData.kind = kinds[i]; GROUP.add(m); VEH.push(m); }
  G.scene.add(GROUP);
}

function drawVehicles(G, runs, minute) {
  if (!GROUP) return;
  const p = G.player?.body?.pos; if (p) { _pp.x = p.x; _pp.z = p.z; }
  const indoors = !!G.camIndoor;
  let vi = 0;
  for (let i = 0; i < runs.length && vi < VEH.length; i++) {
    const run = runs[i];
    if (!runPose(run, minute)) continue;
    // prefer a pooled vehicle of the run's kind; otherwise take the next free one
    let pick = -1;
    for (let k = vi; k < VEH.length; k++) if (VEH[k].userData.kind === run.vehicle && !VEH[k].userData.used) { pick = k; break; }
    if (pick < 0) for (let k = vi; k < VEH.length; k++) if (!VEH[k].userData.used) { pick = k; break; }
    if (pick < 0) break;
    const m = VEH[pick]; m.userData.used = true;
    const far = Math.hypot(pose.x - _pp.x, pose.z - _pp.z) > CULL;
    m.visible = !indoors && !far;
    if (m.visible) {
      m.position.set(pose.x, 0.02, pose.z); m.rotation.y = pose.yaw;
      const cr = m.userData.crates, n = Math.ceil(cr.length * clamp(pose.crates, 0, 1));
      for (let c = 0; c < cr.length; c++) cr[c].visible = c < n;
    }
  }
  for (const m of VEH) { if (!m.userData.used) m.visible = false; m.userData.used = false; }
}

// ---------------------------------------------------------------- dialogue (offline, location-aware)
const SUPPLY_WORDS = /\bdeliver|supply|supplies|stock|shipment|cargo|route|freight|wholesale|crates?\b|\bvan\b|\btruck\b|\bcart\b|restock|sold out|shelves|shelf/i;
function nearestRun(G, n) {
  if (sim.day == null) return null;
  let best = null, bd = n?.pos ? 40 : Infinity;
  for (const run of planDay(G, sim.day)) { if (!runPose(run, sim.minute)) continue; const d = n?.pos ? Math.hypot(pose.x - n.pos.x, pose.z - n.pos.z) : 0; if (d < bd) { bd = d; best = run; } }
  return best;
}
function findBiz(G, n) {
  const list = businesses(G);
  const place = String(n?.job?.place || n?.p?.job?.place || n?.workplace || '').toUpperCase().trim();
  if (place) { const b = list.find((x) => x.name.toUpperCase() === place); if (b) return b; }
  const nm = String(n?.name || '').toUpperCase().trim();
  if (nm) { const owned = list.find((x) => String(x.owner || '').toUpperCase() === nm); if (owned) return owned; }
  return null;
}
function driverNear(G, n) {
  if (!n || sim.day == null) return null;
  const isDriver = n?.job?.kind === 'driver' || n?.role === 'driver' || /driver|teamster|dray/i.test(String(n?.title || n?.role || ''));
  const runs = planDay(G, sim.day);
  for (const run of runs) {
    if (run.driverName && n.name && run.driverName === n.name) return run;
    if (isDriver && n.pos && runPose(run, sim.minute) && Math.hypot(pose.x - n.pos.x, pose.z - n.pos.z) < 5) return run;
  }
  return null;
}
function nextFor(G, b) {
  const runs = planDay(G, sim.day ?? G.career.s.day);
  for (const run of runs) { const i = run.stops.indexOf(b); if (i >= 0) return { run, leg: run.legs[i] }; }
  return null;
}
function statusWords(r) {
  const f = r[3] || 0;
  if (f & 4) return 'missed';
  if ((f & 8) && (f & 1)) return 'late';
  if ((f & 8) && (f & 2)) return 'short';
  if (f & 8) return 'ontime';
  return 'waiting';
}
// returns a sentence for this speaker, or null if the supply routes are not what they would talk about
export function supplyLine(G, n, said, intent) {
  try {
    if (!G?.career?.s || !G._supplyStarted) return null;
    const asked = SUPPLY_WORDS.test(String(said || ''));
    const q = rng('supplysay:' + String(n?.id ?? n?.name ?? '') + ':' + Math.floor(sim.minute / 10) + ':' + String(said || '').length);
    const pick = (a) => a[Math.floor(q() * a.length)];
    const isDriver = /driver|carter|carman|haulier|deliver|wagoner|teamster|carrier/i.test(String(n?.job?.title || n?.title || n?.job?.role || n?.p?.job || ''));
    const drv = driverNear(G, n) || (isDriver ? nearestRun(G, n) : null);
    if (drv) {
      runPose(drv, sim.minute);
      const leg = drv.legs[Math.max(0, pose.leg)] || drv.legs[0];
      const here = streetAt(pose.x, pose.z);
      const stop = leg?.b;
      const nextLeg = drv.legs.slice(Math.max(0, pose.leg) + (pose.phase === 'driving' ? 0 : 1)).find((l) => l.b);
      const late = drv.delay > GRACE;
      if (!asked && intent !== 'greet' && q() < 0.5) return null;
      if (pose.phase === 'loading') return pick([`I am loading ${drv.cargo} at ${drv.hub.name} for the ${SLOTS[drv.slot].name}.`, `The ${drv.cargo} are going on at ${drv.hub.short}, and then I take ${here === drv.hub.short ? 'the road' : 'the road out'} to ${drv.stops.length} doors.`]);
      if (pose.phase === 'unloading' && stop) return pick([`I am unloading ${drv.cargo} at ${stop.name} on ${stop.street}${late ? ', later than I meant to be' : ''}.`, `${stop.name} gets ${drv.cargo} from me here on ${stop.street}. ${nextLeg && nextLeg !== leg ? 'Then on to ' + nextLeg.b.name + '.' : 'Then back to ' + drv.hub.short + '.'}`]);
      return pick([`I am on ${here} with ${drv.cargo} from ${drv.hub.short}${nextLeg ? ', bound for ' + nextLeg.b.name + ' on ' + nextLeg.b.street : ''}${late ? '. The road held me up today' : ''}.`, `${drv.cargo[0].toUpperCase() + drv.cargo.slice(1)} from ${drv.hub.name}, and ${nextLeg ? 'the next kerb is ' + nextLeg.b.name + ' on ' + nextLeg.b.street : 'then I head back to ' + drv.hub.short}.`]);
    }
    const b = findBiz(G, n);
    if (!b) return null;
    if (!asked && !(intent === 'greet' && q() < 0.3) && !(intent !== 'reply' && q() < 0.15)) return null;
    const r = rec(G, b), st = statusWords(r), nx = nextFor(G, b);
    const prof = b.profile, when = nx ? hhmm(nx.leg.planArr) : null;
    const hub = HUBS[prof.hub].short;
    const where = `${b.name} on ${b.street}`;
    const stockWord = r[0] >= 0.75 ? 'the shelves are full' : r[0] >= 0.5 ? 'the shelves are holding' : r[0] >= 0.3 ? 'the shelves are getting thin' : 'we are nearly bare';
    const priceWord = r[0] < 0.45 ? ' and I have had to put the prices up a little' : '';
    if (st === 'missed') return pick([`The ${SLOTS[prof.slot].name} from ${hub} never reached ${where} today, so ${stockWord}${priceWord}.`, `We were missed today. ${prof.cargo[0].toUpperCase() + prof.cargo.slice(1)} should have come from ${hub}, and ${stockWord}.`]);
    if (st === 'late') return pick([`The ${prof.cargo} came in late to ${where} today, and ${stockWord}${priceWord}.`, `It arrived, but late. ${stockWord[0].toUpperCase() + stockWord.slice(1)} now at ${b.name}.`]);
    if (st === 'short') return pick([`The delivery from ${hub} came in short today at ${where}, so ${stockWord}${priceWord}.`, `They brought less ${prof.cargo.split(',')[0]} than I asked for. ${stockWord[0].toUpperCase() + stockWord.slice(1)}.`]);
    if (st === 'ontime') return pick([`The ${SLOTS[prof.slot].name} brought our ${prof.cargo} from ${hub} on time, so ${stockWord} here at ${where}.`, `Our ${prof.cargo} came in this ${prof.slot === 'afternoon' ? 'afternoon' : 'morning'} from ${hub}, right on time. ${stockWord[0].toUpperCase() + stockWord.slice(1)}.`]);
    return pick([`We are waiting on the ${SLOTS[prof.slot].name} from ${hub}${when ? ', due about ' + when : ''} with ${prof.cargo}. Here at ${where}, ${stockWord}${priceWord}.`, `${prof.cargo[0].toUpperCase() + prof.cargo.slice(1)} come from ${hub}${when ? ' at about ' + when : ''}. Until then, ${stockWord} at ${b.name}.`]);
  } catch (e) { return null; }
}

// ---------------------------------------------------------------- public summary
export function summary(G) {
  const S = supplyOf(G), list = businesses(G);
  const rows = list.map((b) => { const r = rec(G, b); return { id: b.id, name: b.name, town: b.town, kind: b.kind, street: b.street, stock: r[0], reliability: r[1], grade: r[2], word: gradeWord(r[2]), status: statusWords(r) }; });
  const avg = rows.length ? rows.reduce((a, x) => a + x.stock, 0) / rows.length : 1;
  return { businesses: rows.length, avgStock: r2(avg), ledger: { ...S.led }, rows };
}

// ---------------------------------------------------------------- start
export function startSupplyRoutes(G) {
  if (G._supplyStarted) return; G._supplyStarted = true;
  G._supplyLive = true;   // shoptrade leaves restock orders for the delivery runs to bring in
  supplyOf(G);
  let acc = 0, visAcc = 0, lastDay = null, lastMin = null;
  const nowMin = () => mod(G.clock?.minute ?? G.career.s.minute ?? 480, DAY);
  const boot = () => {
    try {
      businesses(G);
      const d = G.career.s.day, m = nowMin();
      // catch up from midnight so a load at midday finds the morning runs already delivered
      rollDay(G, d); sim.minute = 0;
      const S0 = supplyOf(G);
      if (S0.ch == null) { S0.ch = Math.floor(m / 60); sim.consumedH = S0.ch; }   // an older record: do not replay today's consumption
      advance(G, d, m);
      lastDay = d; lastMin = m;
    } catch (e) { console.warn('supply routes boot', e); }
  };
  setTimeout(boot, 1500);
  bus.on('newday', () => { lastDay = null; });
  (G.tickers ||= []).push((dt) => {
    if (!G.running || !G.career?.s) return;
    acc += dt || 0; visAcc += dt || 0;
    if (acc < 0.25) return;
    acc = 0;
    try {
      const d = G.career.s.day, m = nowMin();
      if (lastDay == null || !G._supplyBiz) { boot(); return; }
      if (d !== lastDay) {
        // finish anything left of the day that ended, then start the new one
        advance(G, lastDay, DAY);
        rollDay(G, d); sim.minute = 0; lastDay = d;
      }
      if (m < sim.minute - 1) { sim.minute = m; }   // the clock was set back (sleep / debug)
      advance(G, d, m);
      lastMin = m;
      if (visAcc >= 0.25) {
        visAcc = 0;
        if (!GROUP) { ensureVisuals(G); }
        const runs = planDay(G, d);
        drawVehicles(G, runs, m);
      }
    } catch (e) { console.warn('supply routes', e); }
  });
  G.supply = {
    businesses: () => businesses(G), runs: (day) => planDay(G, day ?? G.career.s.day), summary: () => summary(G),
    advance: (day, m) => advance(G, day, m), state: () => supplyOf(G), line: (n, said, intent) => supplyLine(G, n, said, intent),
    pressure: (name, town) => pricePressure(G, name, town), street: (x, z) => streetAt(x, z), vehicles: () => VEH,
  };
  G.supplySpeech = (n, said, intent) => supplyLine(G, n, said, intent);
}
