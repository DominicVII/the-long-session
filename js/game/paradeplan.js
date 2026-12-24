// The Military Parade and the drills, as plain figures: where the reviewing stand stands, where its seats are, how the
// column is formed and who of the world roster marches in it. No drawing here, and no chance: the same day, the same
// roster and the same record give the same parade.
import { hashStr, rng } from '../util.js';

export const ROAD_Y = 0.02, WALK_Y = 0.15;   // the avenue's asphalt and its pavement (world/city.js)

// ---------------------------------------------------------------- the reviewing stand
// North pavement of the Capital Avenue, facing south (yaw PI) over the road. It stands clear of the canal rail
// (x 212.5) and of the bridge approach rail (to x 216). Rows rise away from the road; each riser can be walked up.
export const STAND = {
  x0: 217, x1: 229, z0: 7.4, rowDepth: 1.3, floors: [0.45, 0.8, 1.15], seatH: 0.46, benchTop: 0.39, seatBack: 0.86,
  aisle: [222.3, 223.7], seatPitch: 0.78, perSide: 6, yaw: Math.PI,
};
STAND.cx = (STAND.x0 + STAND.x1) / 2;
STAND.z1 = STAND.z0 + STAND.rowDepth * STAND.floors.length;
const SIDE_X = [STAND.x0 + 0.75, STAND.aisle[1] + 0.65];   // the first seat of each side of the aisle

export function standSeats() {
  const out = [];
  STAND.floors.forEach((floor, row) => {
    const z = STAND.z0 + row * STAND.rowDepth + STAND.seatBack;
    SIDE_X.forEach((x0, side) => {
      for (let k = 0; k < STAND.perSide; k++) {
        out.push({ id: 'parade:' + row + ':' + side + ':' + k, row, side, k, x: +(x0 + k * STAND.seatPitch).toFixed(3), y: +(floor + STAND.seatH).toFixed(3), foot: floor, z: +z.toFixed(3), yaw: STAND.yaw, room: null, kind: 'bench', level: true, taken: null });
      }
    });
  });
  return out;
}

// every solid and every dressing of the stand, as boxes. `solid` ones are walked on or bumped into.
export function standBoxes() {
  const S = STAND, out = [], [a0, a1] = S.aisle;
  const add = (part, x0, y0, z0, x1, y1, z1, solid = false) => out.push({ part, x0, y0, z0, x1, y1, z1, solid });
  S.floors.forEach((floor, row) => add('deck', S.x0, 0, S.z0 + row * S.rowDepth, S.x1, floor, S.z0 + (row + 1) * S.rowDepth, true));
  add('step', a0, 0, S.z0 - 0.4, a1, 0.3, S.z0, true);
  S.floors.forEach((floor, row) => {
    const z = S.z0 + row * S.rowDepth + S.seatBack, top = floor + S.benchTop;
    for (const [x0, x1] of [[S.x0 + 0.3, a0 - 0.1], [a1 + 0.1, S.x1 - 0.3]]) {
      add('bench', x0, top - 0.06, z - 0.17, x1, top, z + 0.23);
      add('back', x0, top + 0.16, z + 0.26, x1, top + 0.54, z + 0.32);
      // what you bump into: taller than a long stride (0.58), so nobody walks up over the benches
      add('block', x0, floor, z - 0.17, x1, floor + 0.95, z + 0.32, true);
      for (let x = x0 + 0.05; x < x1; x += (x1 - x0 - 0.16) / 3) { add('leg', x, floor, z + 0.1, x + 0.06, top - 0.06, z + 0.18); add('leg', x, floor, z + 0.26, x + 0.06, top + 0.16, z + 0.32); }
    }
  });
  // the front rail, low enough to see over from the first bench, open at the aisle
  const f = S.floors[0];
  for (const [x0, x1] of [[S.x0, a0], [a1, S.x1]]) {
    add('rail', x0, f + 0.5, S.z0, x1, f + 0.56, S.z0 + 0.04, true);
    for (let x = x0; x <= x1 - 0.04; x += (x1 - x0 - 0.04) / 5) add('post', x, f, S.z0, x + 0.04, f + 0.5, S.z0 + 0.04);
    add('bunting', x0 + 0.05, 0.16, S.z0 - 0.02, x1 - 0.05, f - 0.03, S.z0 - 0.005);
    add('trim', x0, f - 0.05, S.z0 - 0.03, x1, f, S.z0 - 0.002);
  }
  const top = S.floors[S.floors.length - 1];
  add('wall', S.x0, top, S.z1, S.x1, top + 1.0, S.z1 + 0.12, true);
  for (const x of [S.x0 - 0.1, S.x1]) S.floors.forEach((floor, row) => add('side', x, floor, S.z0 + row * S.rowDepth, x + 0.1, floor + 0.9, S.z0 + (row + 1) * S.rowDepth, true));
  for (const x of [S.x0 - 0.1, S.x1 - 0.02]) for (const z of [S.z0, S.z1]) add('pillar', x, 0, z, x + 0.12, 4.2, z + 0.12);
  add('canopy', S.x0 - 0.3, 4.2, S.z0 - 0.3, S.x1 + 0.3, 4.32, S.z1 + 0.3);
  return out;
}

// where someone stands in the walkway before sitting down in a seat
export const beforeSeat = (s) => ({ x: s.x, y: s.foot, z: +(s.z - 0.48).toFixed(3), yaw: s.yaw });

// the height the sitting pose is laid on, fitted to the sitter's own height, so that long legs do not go through the
// floor nor short ones hang: `h` is the figure's height in metres (1.78 x the rig's scale). An empty seat rests at 0.46.
export const seatTopFor = (foot, h) => +(foot + (h ? Math.max(0.44, Math.min(0.57, 0.465 + (h - 1.62) * 0.33)) : 0.46)).toFixed(3);
export function fitSeats(seats, player) {
  for (const s of seats) {
    const who = s.taken === 'you' ? player : s.taken, sc = who?.rig?.dims?.sc ?? who?.dims?.sc;
    s.y = seatTopFor(s.foot, sc ? 1.78 * sc : 0);
  }
}

// who sits where. The head of state takes the front bench at one side of the aisle; a place at the other side is left
// for whoever the player is (the head's own, when the player holds that office). Guests fill from the front; the
// public is scattered over what is left, and at least a third of the stand stays open.
export function seating(seats, { guests = 0, public: pub = 0, hasHead = true, key = '' } = {}) {
  const front = (side) => seats.find((s) => s.row === 0 && s.side === side && s.k === (side === 0 ? STAND.perSide - 1 : 0));
  const head = front(1), you = front(0);
  const rest = seats.filter((s) => s !== head && s !== you);
  const near = (s) => s.row * 100 + Math.abs(s.x - STAND.cx);
  const vip = rest.slice().sort((a, b) => near(a) - near(b)).slice(0, Math.max(0, Math.min(guests, 10)));
  const max = Math.floor(seats.length * 2 / 3) - vip.length - (hasHead ? 1 : 0) - 1;
  const lot = new Map(seats.map((s) => [s.id, rng(key + s.id)()]));
  const others = rest.filter((s) => !vip.includes(s)).sort((a, b) => lot.get(a.id) - lot.get(b.id) || a.id.localeCompare(b.id)).slice(0, Math.max(0, Math.min(pub, max)));
  return { head: hasHead ? head : null, you, vip, public: others };
}

// ---------------------------------------------------------------- who marches
// named citizens of the world roster, the youngest of age first when young people are wanted, the same every time
export function pickCitizens(npcs, n, { key = '', exclude = new Set(), young = false } = {}) {
  const seen = new Set(), list = [];
  for (const c of npcs || []) {
    if (!c || typeof c.name !== 'string' || !c.name || seen.has(c.name) || exclude.has(c.name)) continue;
    if (Number.isFinite(c.age) && (c.age < 18 || c.age > 65)) continue;
    seen.add(c.name); list.push(c);
  }
  const band = (c) => (!young ? 0 : !Number.isFinite(c.age) ? 99 : c.age <= 24 ? 0 : c.age);
  list.sort((a, b) => band(a) - band(b) || hashStr(key + a.name) - hashStr(key + b.name) || a.name.localeCompare(b.name));
  return list.slice(0, n);
}

// ---------------------------------------------------------------- the column
export const FILES = [-1.8, -0.6, 0.6, 1.8], RANK_GAP = 1.4;
export const UNITS = [
  { key: 'commander', name: 'The Parade Commander', at: 0 },
  { key: 'guard', name: 'The Colour Guard', at: 2.2, ranks: 1, color: '#1a2744' },
  { key: 'navy', name: 'The Navy', at: 5.0, ranks: 2, officer: true, color: '#14213d' },
  { key: 'army', name: 'The Army', at: 10.6, ranks: 2, officer: true, color: '#2b3148' },
  { key: 'college', name: 'The Military College Corps of Cadets', at: 16.2, ranks: 2, cadet: 'college', color: '#7a1f2b' },
  { key: 'naval', name: 'The Naval Academy Brigade', at: 20.4, ranks: 2, cadet: 'naval', color: '#14213d' },
];

// Every place in the column with the citizen who fills it. Service units march by the military record (game/military.js):
// officers in the officers' places, enlisted in the ranks, never the other way; a place the record cannot fill goes to a
// roster citizen as a new enlisted recruit (an officer's place stays empty). Cadets are citizens not on the record.
export function column(npcs, people, { exclude = new Set(), key = '' } = {}) {
  const byName = new Map();
  for (const c of npcs || []) if (c?.name && !byName.has(c.name)) byName.set(c.name, c);
  const used = new Set(exclude), enrolled = new Set((people || []).map((p) => p.n));
  const free = (people || []).filter((p) => byName.has(p.n)).sort((a, b) => b.g - a.g || a.n.localeCompare(b.n));
  const take = (track, svc) => { const p = free.find((q) => q.track === track && (!svc || q.svc === svc) && !used.has(q.n)); if (p) used.add(p.n); return p || null; };
  const recruit = (svc) => { const c = pickCitizens(npcs, 1, { key: key + svc, exclude: new Set([...used, ...enrolled]) })[0]; if (!c) return null; used.add(c.name); return { n: c.name, svc, track: 'enl', g: 1, age: c.age, ribbons: [] }; };
  const out = [];
  const put = (unit, rank, file, off, z, rec, c, acad = null) => { if (rec || c) out.push({ unit, rank, file, off: +off.toFixed(2), z, name: rec ? rec.n : c.name, citizen: c || byName.get(rec.n), rec: rec || null, cadet: acad }); };
  const commander = take('off');
  put(0, 0, 0, UNITS[0].at, 0, commander, null);
  UNITS.forEach((u, k) => {
    if (u.key === 'commander') return;
    if (u.officer) put(k, -1, 0, u.at, 0, take('off', u.key), null);
    const at = u.at + (u.officer ? RANK_GAP : 0);
    if (u.cadet) {
      const cs = pickCitizens(npcs, u.ranks * 4, { key: key + u.key, exclude: new Set([...used, ...enrolled]), young: true });
      cs.forEach((c, i) => { used.add(c.name); put(k, Math.floor(i / 4), i % 4, at + Math.floor(i / 4) * RANK_GAP, FILES[i % 4], null, c, u.cadet); });
      return;
    }
    for (let i = 0; i < u.ranks * 4; i++) {
      // the colour guard: two senior enlisted from each service
      const svc = u.key === 'guard' ? (i < 2 ? 'army' : 'navy') : u.key;
      put(k, Math.floor(i / 4), i % 4, at + Math.floor(i / 4) * RANK_GAP, FILES[i % 4], take('enl', svc) || recruit(svc), null);
    }
  });
  return out;
}

// the column goes round its stretch of the avenue: each place wraps on its own, so no one jumps with the rest
export const ROUTE = { x0: 172, x1: 262 };
export const marchX = (progress, off) => { const L = ROUTE.x1 - ROUTE.x0; return ROUTE.x0 + ((((progress - off) % L) + L) % L); };
export const START = STAND.cx - ROUTE.x0 + 4;   // the commander just past the middle of the stand as the parade opens

// the pavements: clear of the stand, the canal and its rails
export function crowdSpots() {
  const out = [], line = (x0, x1, step, z) => { for (let x = x0; x <= x1 + 1e-6; x += step) out.push({ x: +x.toFixed(2), y: WALK_Y, z, yaw: z > 0 ? Math.PI : 0 }); };
  line(214.5, 247.5, 3, -8.2); line(231, 244, 2.6, 8.2); line(178, 190, 4, -8.2); line(180, 188, 4, 8.2);
  return out;
}

// ---------------------------------------------------------------- dress
// a cadet or midshipman: the citizen's own face and figure in the academy's cloth and cap. No officer's boards, lace
// or collar tabs, and no chevrons. `U` is the academy's colours (game/academies.js).
export function cadetFields(look, U, coat = false) {
  const l = look.slice(), c = coat ? U.greatcoat : U.coat;
  l[1] = c; l[2] = U.shirt; l[10] = 0; l[11] = l[6] ? l[11] : 1; l[19] = l[6] ? 2 : l[19]; l[20] = c;
  l[22] = 1; l[23] = U.facing; l[24] = c; l[25] = null; l[26] = null; l[27] = 0; l[28] = null;
  l[29] = 0; l[31] = 0; l[32] = []; l[33] = 0; l[35] = 0; l[36] = 1;
  return l;
}
