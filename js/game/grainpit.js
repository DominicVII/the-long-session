// The trading pit on the floor of the Grain Exchange (the walk-in exchange on the Esopus wharf): named citizens from the
// world roster (G.seed.npcs) calling bids and asks by open outcry, and the chalk board over them that shows the live book.
// Everything said and chalked is read from the republic's own figures (harvest, bread, flood, shop spending, the stock
// book); the only dice are seeded from those figures and the day. Nothing here writes to the save.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, bus, fmtTime } from '../util.js';
import { ensureWorldCitizens } from './stadiumlife.js';
import { spendIndex } from './economy.js';

const PIT = { x: 979, y: 0.2, z: 32.5, r: 1.55 }, FLOOR = 0.15;
const BOARD = { x: 979, y: 2.95, z: 38.95, w: 4.6, cw: 1024, ch: 640 };
const NEAR = 45, FAR = 70, STEP = 0.2, MIN_REDRAW = 2.5;
// who stands where: angle round the ring from the board side, the roster trade they are drawn from, and what they do
const PLACES = [
  { a: 0, role: 'Bookkeeper', title: 'Pit recorder', side: 'record' },
  { a: -48, role: 'Farmer', title: 'Grower selling a crop', side: 'sell' },
  { a: 48, role: 'Millwright', title: 'Buyer for the mills', side: 'buy' },
  { a: -92, role: 'Merchant', title: 'Grain merchant', side: 'trade' },
  { a: 92, role: 'Baker', title: 'Buyer for the bakehouses', side: 'buy' },
  { a: -136, role: 'Farmer', title: 'Grower selling a crop', side: 'sell' },
  { a: 136, role: 'Merchant', title: 'Grain merchant', side: 'trade' },
];
const GOODS = [['wheat', 'Wheat, bu.', 0.45], ['oats', 'Oats, bu.', 0.2], ['barley', 'Barley, bu.', 0.2], ['flour', 'Flour, bbl.', 0.15]];

// ------------------------------------------------------------------ the figures
export function pitState(G) {
  const s = G.career.s, MK = G.seed.market || {}, base = MK.px || {}, E = s.eco || {};
  const harvest = Number.isFinite(E.grain) ? E.grain : 1, flood = clamp(+s.flood || 0, 0, 1);
  const bread = +s.bread || base.bread || 2.4, wheat = (base.grain || 5.6) / Math.max(0.4, harvest);
  // yesterday's book, as the exchange's own boards keep it
  const ex = s.flags?.exPx, prev = (ex ? (ex.day === s.day ? ex.prev : ex.now) : null) || null;
  const stock = (k) => { const st = s.mkt?.stocks?.[k] || (MK.stocks || []).find((x) => x.k === k); if (!st) return null; const open = st.day?.[0] || st.px; return { px: +st.px, chg: open ? st.px / open - 1 : 0 }; };
  const grange = stock('grange'), dock = stock('dock'), spend = spendIndex(G);
  const pressure = clamp((wheat / (base.grain || 5.6) - 1) * 0.6 + (prev?.grain ? (wheat / prev.grain - 1) * 3 : 0) + (prev?.bread ? (bread / prev.bread - 1) * 2 : 0) + flood * 0.12 + (grange?.chg || 0) * 2, -0.5, 0.5);
  const spread = clamp(0.03 + flood * 0.03 + Math.abs(pressure) * 0.04, 0.03, 0.12);
  const volume = clamp(spend * (1 - flood * 0.35) * (1 + Math.abs(pressure)), 0.3, 2);
  const h = (((G.clock.minute % 1440) + 1440) % 1440) / 60, open = h >= 9 && h < 17;
  const mid = { wheat, oats: wheat * 0.52, barley: wheat * 0.78, flour: bread * 3.1 };
  const was = { wheat: prev?.grain, oats: prev?.grain && prev.grain * 0.52, barley: prev?.grain && prev.grain * 0.78, flour: prev?.bread && prev.bread * 3.1 };
  const tone = pressure > 0.06 ? 'BUYERS BIDDING UP' : pressure < -0.06 ? 'SELLERS MARKING DOWN' : 'STEADY TRADE';
  const harvestWord = harvest < 0.8 ? 'SHORT HARVEST' : harvest > 1.15 ? 'HEAVY HARVEST' : 'FAIR HARVEST';
  const river = flood > 0.6 ? 'RIVER IN FLOOD' : flood > 0.1 ? 'RIVER HIGH' : 'RIVER LOW';
  const index = Number.isFinite(s.money?.index) ? s.money.index : null;
  const sig = [s.day, harvest.toFixed(3), bread.toFixed(2), flood.toFixed(2), grange?.px, dock?.px, index, spread.toFixed(3), volume.toFixed(2), open ? 1 : 0].join('|');
  return { day: s.day, harvest, flood, bread, wheat, mid, was, grange, dock, index, spend, pressure, spread, volume, open, tone, harvestWord, river, sig };
}
const bidOf = (S, k) => S.mid[k] * (1 - S.spread / 2), askOf = (S, k) => S.mid[k] * (1 + S.spread / 2);
// the side a trader is on today: growers sell, mills and bakers buy, merchants go with the pressure
export const sideOf = (S, side) => (side !== 'trade' ? side : S.pressure >= 0 ? 'buy' : 'sell');
// the n-th call of the day under these figures: the same figures always give the same call
export function callFor(S, seats, seq) {
  const R = rng('pit:' + S.sig + ':' + seq), calling = seats.filter((t) => t.side !== 'record');
  if (!calling.length) return null;
  // the side under pressure shouts more often
  const want = R() < clamp(0.5 + S.pressure * 1.4, 0.15, 0.85) ? 'buy' : 'sell';
  const pool = calling.filter((t) => sideOf(S, t.side) === want), from = pool.length ? pool : calling;
  const who = from[Math.floor(R() * from.length)], side = sideOf(S, who.side);
  const others = calling.filter((t) => t !== who && sideOf(S, t.side) !== side), to = (others.length ? others : calling.filter((t) => t !== who))[Math.floor(R() * Math.max(1, others.length || calling.length - 1))] || null;
  let q = R(), good = GOODS[0]; for (const g of GOODS) { if ((q -= g[2]) <= 0) { good = g; break; } }
  const k = good[0], lot = 10 * Math.max(1, Math.round((1 + R() * 9) * S.volume * (k === 'flour' ? 0.3 : 1)));
  const price = side === 'buy' ? bidOf(S, k) : askOf(S, k);
  return { seq, who, to, side, good: k, lot, price, text: (side === 'buy' ? 'BUY ' : 'SELL ') + lot + ' ' + k + ' at ' + price.toFixed(2) };
}

// ------------------------------------------------------------------ the board
function paint(P, S) {
  const b = P.board, x = b.c.getContext('2d'), W = b.c.width, H = b.c.height, CH = 'rgba(240,236,224,';
  const line = (t, px, y, font, a = 0.95, align = 'left', col = null) => { x.font = font; x.textAlign = align; x.fillStyle = col || CH + a + ')'; x.fillText(t, px, y); };
  const rule = (y) => { x.fillStyle = CH + '.3)'; x.fillRect(40, y, W - 80, 2); };
  x.fillStyle = '#4a3420'; x.fillRect(0, 0, W, H); x.fillStyle = '#1c2426'; x.fillRect(12, 12, W - 24, H - 24);
  line('THE GRAIN EXCHANGE', 40, 66, '700 42px Georgia, serif');
  line('Day ' + S.day + '  \u00b7  ' + fmtTime(G0.clock.minute - (((G0.clock.minute % 5) + 5) % 5)) + '  \u00b7  ' + (S.open ? 'PIT OPEN' : 'PIT CLOSED'), W - 40, 64, '700 28px Georgia, serif', 1, 'right', S.open ? '#9fd39a' : '#e39a8a');
  rule(82);
  // the outcry, newest first
  if (!S.open) line('The pit trades from nine to five. Closing book below.', 40, 148, 'italic 32px Georgia, serif', 0.8);
  else if (!P.calls.length) line('Waiting on the first call\u2026', 40, 148, 'italic 32px Georgia, serif', 0.8);
  else P.calls.slice(0, 3).forEach((c, i) => {
    const y = 122 + i * 42;
    line(c.text, 40, y, (i ? '30' : '700 36') + 'px Georgia, serif', i ? 0.65 : 1, 'left', i ? null : c.side === 'buy' ? '#9fd39a' : '#f4c65d');
    line(c.who.name, W - 40, y, 'italic ' + (i ? 24 : 28) + 'px Georgia, serif', i ? 0.55 : 0.9, 'right');
  });
  rule(226);
  line('COMMODITY', 40, 262, '700 22px Georgia, serif', 0.65);
  for (const [t, px] of [['BID', 560], ['ASKED', 720], ['SPREAD', 870]]) line(t, px, 262, '700 22px Georgia, serif', 0.65, 'right');
  line('DAY', W - 40, 262, '700 22px Georgia, serif', 0.65, 'right');
  const arrow = (v, y) => line(v > 0.001 ? '\u25b2' : v < -0.001 ? '\u25bc' : '\u2013', W - 48, y, '30px Georgia, serif', 1, 'right', v > 0.001 ? '#9fd39a' : v < -0.001 ? '#e39a8a' : CH + '.6)');
  let y = 304;
  for (const [k, label] of GOODS) {
    line(label, 40, y, '34px Georgia, serif'); line(bidOf(S, k).toFixed(2), 560, y, '700 34px Georgia, serif', 1, 'right'); line(askOf(S, k).toFixed(2), 720, y, '700 34px Georgia, serif', 1, 'right');
    line((askOf(S, k) - bidOf(S, k)).toFixed(2), 870, y, '30px Georgia, serif', 0.75, 'right'); arrow(S.was[k] ? S.mid[k] / S.was[k] - 1 : 0, y); y += 42;
  }
  line('Bread, a loaf', 40, y, '34px Georgia, serif'); line(S.bread.toFixed(2), 720, y, '700 34px Georgia, serif', 1, 'right'); arrow(S.was.flour ? S.mid.flour / S.was.flour - 1 : 0, y); y += 42;
  for (const [t, st] of [['Grange mills, a share', S.grange], ['Wharf docks, a share', S.dock]]) {
    if (!st) continue; line(t, 40, y, '30px Georgia, serif', 0.85); line(st.px.toFixed(1), 720, y, '700 30px Georgia, serif', 1, 'right'); line((st.chg >= 0 ? '+' : '') + (st.chg * 100).toFixed(1) + '%', 870, y, '28px Georgia, serif', 0.75, 'right'); arrow(st.chg, y); y += 38;
  }
  rule(H - 62);
  line(S.harvestWord + ' ' + Math.round(S.harvest * 100) + '%  \u00b7  ' + S.river + '  \u00b7  ' + S.tone, W / 2, H - 28, '700 27px Georgia, serif', 1, 'center', '#f4e3b0');
  b.t.needsUpdate = true;
  P.stats.paints++;
}
let G0 = null;
// take over the exchange's own wall board (one canvas, one mesh): hang it lower and larger, over the pit
function hangBoard(G, P) {
  const b = (G.boards || []).find((q) => q.key === 'shop:wharf');
  if (!b) return false;
  b.c.width = BOARD.cw; b.c.height = BOARD.ch; b.t.dispose();
  const gp = b.m.geometry.parameters, h = BOARD.w * BOARD.ch / BOARD.cw;
  b.m.scale.set(BOARD.w / gp.width, h / gp.height, 1); b.m.position.set(BOARD.x, BOARD.y, BOARD.z); b.m.rotation.y = Math.PI;
  b.m.material.emissive.set(0xffffff); b.m.material.emissiveMap = b.t; b.m.material.emissiveIntensity = 0.4; b.m.material.needsUpdate = true;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w + 0.16, h + 0.16, 0.06), new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.8 }));
  frame.position.set(BOARD.x, BOARD.y, BOARD.z + 0.04); frame.name = 'grainpit-frame'; G.scene.add(frame);
  // the pit itself: an eight-sided boarded step and its brass rim, merged by material group into one mesh
  const step = new THREE.CylinderGeometry(PIT.r + 0.5, PIT.r + 0.55, PIT.y - FLOOR, 8).translate(0, (PIT.y - FLOOR) / 2, 0);
  const rim = new THREE.TorusGeometry(PIT.r + 0.5, 0.03, 6, 8).rotateX(Math.PI / 2).translate(0, PIT.y - FLOOR, 0);
  const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const pit = new THREE.Mesh(mergeGeometries([tint(step, 0x5a3a22), tint(rim, 0xc9a24a)]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }));
  pit.position.set(PIT.x, FLOOR, PIT.z); pit.name = 'grainpit-step'; G.scene.add(pit);
  P.board = b; P.meshes = [frame, pit];
  return true;
}

// ------------------------------------------------------------------ the people
// the same citizens every time: the roster ordered by a hash of each name, one taken for each place in the ring
export function pickTraders(G) {
  const roster = ensureWorldCitizens(G), taken = new Set((G.cast?.list || []).filter((n) => !n.pit).map((n) => n.p?.name || n.name));
  const order = roster.filter((c) => c?.name && c.look).map((c) => [rng('grainpit:' + c.name)(), c]).sort((a, b) => a[0] - b[0] || (a[1].name < b[1].name ? -1 : 1)).map((q) => q[1]);
  const used = new Set();
  return PLACES.map((pl) => {
    const c = order.find((q) => q.role === pl.role && !used.has(q.name) && !taken.has(q.name)) || order.find((q) => !used.has(q.name) && !taken.has(q.name));
    if (!c) return null; used.add(c.name); return { ...pl, name: c.name, cit: c };
  }).filter(Boolean);
}
function seatPit(G, P) {
  P.seats = pickTraders(G).map((t, i) => {
    const a = t.a * Math.PI / 180, x = PIT.x + Math.sin(a) * PIT.r, z = PIT.z + Math.cos(a) * PIT.r, yaw = Math.atan2(PIT.x - x, PIT.z - z), c = t.cit;
    const n = G.cast.spawn({ id: 'grainpit:' + c.id, name: t.name, title: t.title, role: 'public', seed: Math.floor(rng('pitseed:' + c.name)() * 90000) + 1000, look: c.look.slice(), party: 'IND', x, y: PIT.y, z });
    const goal = { type: 'spot', key: 'grainpit:' + i, x, y: PIT.y, z, yaw };
    n.script = goal; n.placeAt(goal);
    const seat = { ...t, n, goal, yaw, x, z, air: { look: new THREE.Vector3(PIT.x, PIT.y + 1.55, PIT.z), talk: 0 } };
    if (n.p) {
      n.p.role = t.title + ' at the Grain Exchange'; n.p.state = c.st || n.p.state;
      n.p.lines = { town: c.st, say: 'I am on the floor from nine to five.', bio: t.name + ', ' + String(c.role).toLowerCase() + ', ' + c.age + ', of ' + (c.st || 'Esopus') + '. Trades in the pit at the Grain Exchange.' };
      G.career.know(n.p);
    }
    n.pit = talkFor(G, P, seat);
    n.doing = t.side === 'record' ? 'chalking the calls' : 'in the pit';
    return seat;
  });
}
function clearPit(G, P) { for (const t of P.seats) G.cast.remove(t.n); P.seats = []; P.calls = []; }
// what a trader says when you stop them
function talkFor(G, P, t) {
  const money = (v) => '\u0192' + v.toFixed(2);
  return {
    line() {
      const S = pitState(G);
      if (!S.open) return 'The pit is shut. We trade from nine to five.';
      if (t.side === 'record') return 'I chalk what they shout. Wheat is ' + money(bidOf(S, 'wheat')) + ' bid, ' + money(askOf(S, 'wheat')) + ' asked.';
      return sideOf(S, t.side) === 'buy' ? 'I am buying. ' + money(bidOf(S, 'wheat')) + ' a bushel for wheat, and not a penny over.' : 'I am selling. ' + money(askOf(S, 'wheat')) + ' a bushel, and the wheat is dry.';
    },
    choices: () => [{ t: 'What is the pit calling?', k: 'pit', q: 'calls' }, { t: 'Why are prices where they are?', k: 'pit', q: 'why' }],
    answer(q) {
      const S = pitState(G);
      if (q === 'calls') return S.open && P.calls.length ? 'Latest on the floor: ' + P.calls.slice(0, 3).map((c) => c.who.name + ', ' + c.text.toLowerCase()).join('; ') + '.' : 'Nothing called just now.';
      return 'The harvest stands at ' + Math.round(S.harvest * 100) + ' percent of need, the ' + (S.flood > 0.6 ? 'river is in flood' : S.flood > 0.1 ? 'river is high' : 'river is low') + ' and bread is ' + money(S.bread) + ' a loaf. ' + (S.tone === 'BUYERS BIDDING UP' ? 'Buyers are bidding it up.' : S.tone === 'SELLERS MARKING DOWN' ? 'Sellers are marking it down.' : 'Neither side is giving much.') + ' The spread is ' + (S.spread * 100).toFixed(1) + ' percent.';
    },
    ctx() { const S = pitState(G); return 'You are ' + t.title.toLowerCase() + ' on the floor of the Grain Exchange. Wheat ' + money(bidOf(S, 'wheat')) + ' bid, ' + money(askOf(S, 'wheat')) + ' asked. ' + S.harvestWord.toLowerCase() + ', ' + S.river.toLowerCase() + ', ' + S.tone.toLowerCase() + '.'; },
  };
}
function shout(P, S) {
  const c = callFor(S, P.seats, P.seq++); if (!c) return;
  P.calls.unshift(c); P.calls.length = Math.min(P.calls.length, 3); P.stats.calls++;
  const a = c.who, b = c.to;
  if (!a.n.held) { a.n.handUp = 1.6; a.air.talk = 1.6; if (b) a.air.look.set(b.x, PIT.y + 1.55, b.z); a.n.onAir = a.air; a.n.doing = 'calling: ' + c.text.toLowerCase(); }
  if (b && !b.n.held) { b.air.talk = 0; b.air.look.set(a.x, PIT.y + 1.55, a.z); b.n.onAir = b.air; }
}

// ------------------------------------------------------------------ the clock of it (about five times a second)
export function pitTick(G, P, dt) {
  P.acc += dt; if (P.acc < STEP) return;
  const el = Math.min(P.acc, 1); P.acc = 0; P.t += el; P.sincePaint += el; P.sinceCall += el; P.stats.ticks++;
  const p = G.player.body.pos, d = G.inShop ? 1e9 : Math.hypot(p.x - PIT.x, p.z - PIT.z);
  const h = (((G.clock.minute % 1440) + 1440) % 1440) / 60, hours = h >= 8 && h < 18;
  if (!P.seats.length && d < NEAR && hours) seatPit(G, P);
  else if (P.seats.length && (d > FAR || !hours) && !P.seats.some((t) => t.n.held)) clearPit(G, P);
  if (d > FAR && P.paintedSig) return;   // nobody to read it
  const S = pitState(G);
  if (S.sig !== P.sig) { P.sig = S.sig; P.calls = []; P.seq = 0; P.sinceCall = 1e9; P.dirty = true; }
  if (S.open && P.seats.length && P.sinceCall >= 3.2 / S.volume) { P.sinceCall = 0; shout(P, S); P.dirty = true; }
  if (!S.open) for (const t of P.seats) if (t.n.onAir) { t.n.onAir = null; t.n.handUp = 0; t.n.doing = 'settling the day\u2019s slips'; }
  // shoulders working: each turns a little on a phase of their own
  for (let i = 0; i < P.seats.length; i++) { const t = P.seats[i]; t.goal.yaw = t.yaw + Math.sin(P.t * (S.open ? 1.3 * S.volume : 0.4) + i * 1.7) * (S.open ? 0.28 : 0.08); }
  const slot = Math.floor(G.clock.minute / 5);
  if (slot !== P.slot) { P.slot = slot; P.dirty = true; }
  if (P.dirty && (P.sincePaint >= MIN_REDRAW || S.sig !== P.paintedSig)) { P.dirty = false; P.sincePaint = 0; P.paintedSig = S.sig; paint(P, S); }
}

export function startGrainPit(G) {
  if (G.grainpit) return G.grainpit;
  G0 = G;
  const P = { seats: [], calls: [], seq: 0, acc: 0, t: 0, sincePaint: 1e9, sinceCall: 1e9, sig: '', paintedSig: '', slot: -1, dirty: true, board: null, meshes: [], stats: { ticks: 0, paints: 0, calls: 0 } };
  if (!hangBoard(G, P)) return null;
  G.grainpit = P;
  (G.tickers ||= []).push((dt) => { try { pitTick(G, P, dt); } catch (e) { console.warn('grain pit', e); } });
  // the morning's repaint of the town boards runs first; chalk the live book back over it at once
  const again = () => { P.paintedSig = ''; P.sig = ''; P.acc = STEP; pitTick(G, P, 0); };
  bus.on('newday', again); again();
  return P;
}
