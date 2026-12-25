// Grand Parade overhaul (JAP-103): more brigades, a full military band, confetti, animated patriotic and world flags
// lining the route, Police / Firefighters / Boy Scouts / civic columns of real citizens, a live announcer introducing
// the Sovereign and the elected officials, media-judged drill scores that persist and drive government funding, and
// the canal-bridge boot-clipping fix. The Esopus opposite-side bridge junction and flooding are deliberately NOT here.
//
// Self-contained: it watches G.parade (set by game/ceremonies.js) and adds to the live parade without editing it.
import * as THREE from 'three';
import { hashStr, bus } from '../util.js';
import * as PP from './paradeplan.js';
import { CORDONS } from '../actors/npc.js';
import { compose, playScore } from './marching_band.js';
import { ceremonySound } from './ceremonysound.js';
import { ensureWorldCitizens } from './stadiumlife.js';

export const BRIDGE = { x0: 192, x1: 216, deck: 0.15 };   // the canal bridge on the Capital Avenue (world/city.js: ashlar deck top 0.15)
export const ROAD_Y = PP.ROAD_Y;

// ---------------------------------------------------------------- boot-clipping fix
// ceremonies.js pins every marcher to ROAD_Y (0.02) each frame; on the canal bridge the deck is 0.15, so boots sank
// ~13 cm into it. Stand each marcher on the real ground under them instead.
export function footY(G, x, z) {
  let g = NaN;
  try { g = G.phys?.groundAt?.(x, z, 1.2, 0); } catch (e) { }
  if (!Number.isFinite(g) || g < -1e6) g = (x >= BRIDGE.x0 && x <= BRIDGE.x1 && Math.abs(z) <= 7) ? BRIDGE.deck : ROAD_Y;
  return Math.max(ROAD_Y, Math.min(g, 1.0));
}

// ---------------------------------------------------------------- the added column
// offsets are metres behind the Parade Commander, continuing after the Naval Academy Brigade (ends ~23 m back)
export const EXTRA_UNITS = [
  { key: 'band', name: 'The Military Band', at: 27.0, ranks: 4, kind: 'band', color: '#7a1f2b' },
  { key: 'marines', name: 'The Marine Brigade', at: 35.0, ranks: 3, kind: 'service', color: '#1d3b2a' },
  { key: 'guard2', name: 'The National Guard Brigade', at: 41.0, ranks: 3, kind: 'service', color: '#3b3a2a' },
  { key: 'veterans', name: 'The Veterans Brigade', at: 47.0, ranks: 2, kind: 'civic', color: '#2b3148' },
  { key: 'police', name: 'The Police Column', at: 52.0, ranks: 2, kind: 'police', color: '#16213a' },
  { key: 'fire', name: 'The Firefighters Column', at: 56.5, ranks: 2, kind: 'fire', color: '#8e1f1f' },
  { key: 'scouts', name: 'The Boy Scouts Column', at: 61.0, ranks: 2, kind: 'scout', color: '#6b5a2a', young: true },
  { key: 'civic', name: 'The Civic Associations', at: 65.5, ranks: 2, kind: 'civic', color: '#3a2f55' },
];
const FILES = PP.FILES, RANK_GAP = PP.RANK_GAP;

const BAND_PARTS = ['drum major', 'snare drum', 'bass drum', 'cymbals', 'trumpet', 'trumpet', 'trombone', 'tuba', 'clarinet', 'flute', 'French horn', 'saxophone', 'trumpet', 'trombone', 'snare drum', 'clarinet'];

// real citizens of the world roster fill every added place; deterministic for a given day and roster
export function extraColumn(npcs, { exclude = new Set(), key = '' } = {}) {
  const pool = [];
  const seen = new Set();
  for (const c of npcs || []) {
    if (!c || typeof c.name !== 'string' || !c.name || seen.has(c.name) || exclude.has(c.name)) continue;
    seen.add(c.name); pool.push(c);
  }
  const used = new Set(), out = [];
  for (const u of EXTRA_UNITS) {
    const want = pool.filter((c) => !used.has(c.name) && Number.isFinite(c.age) ? (u.young ? c.age >= 11 && c.age <= 17 : c.age >= 18 && c.age <= 70) : !used.has(c.name));
    want.sort((a, b) => hashStr(key + u.key + a.name) - hashStr(key + u.key + b.name) || a.name.localeCompare(b.name));
    const n = u.ranks * 4;
    for (let i = 0; i < n; i++) {
      const c = want[i]; if (!c) break;
      used.add(c.name);
      out.push({ unit: u.key, unitName: u.name, kind: u.kind, rank: Math.floor(i / 4), file: i % 4, off: +(u.at + Math.floor(i / 4) * RANK_GAP).toFixed(2), z: FILES[i % 4], name: c.name, citizen: c, part: u.kind === 'band' ? BAND_PARTS[i % BAND_PARTS.length] : null });
    }
  }
  return out;
}

// ---------------------------------------------------------------- media-judged drill competition
export const JUDGES = ['The Republic Record', 'The Wire', 'The Capital Avenue Gazette'];
const BASE_UNITS = ['The Colour Guard', 'The Navy', 'The Army', 'The Military College Corps of Cadets', 'The Naval Academy Brigade'];

// each judge marks alignment, cadence, dress and bearing out of 25; the same parade always gets the same marks
export function judgeDrill(units, key = '') {
  return units.map((name) => {
    const marks = JUDGES.map((j) => {
      const h = hashStr('drill:' + key + ':' + name + ':' + j);
      const part = (sh) => 17 + ((h >>> sh) % 9);   // 17..25
      const alignment = part(0), cadence = part(5), dress = part(10), bearing = part(15);
      return { judge: j, alignment, cadence, dress, bearing, total: alignment + cadence + dress + bearing };
    });
    const score = +(marks.reduce((a, m) => a + m.total, 0) / marks.length).toFixed(1);
    return { unit: name, marks, score };
  }).sort((a, b) => b.score - a.score || a.unit.localeCompare(b.unit));
}

export function recordOf(G) {
  const s = G.career?.s; if (!s) return null;
  return (s.grandParade ||= { results: [], funding: {}, fundTotal: 0 });
}

// funding: a unit's grant follows its media score. 80 is the par; each point above or below moves the grant 2.5%.
export function fundingFor(score, base = 1000) {
  return Math.round(base * Math.max(0.5, Math.min(1.5, 1 + (score - 80) * 0.025)));
}

export function scoreParade(G, e) {
  const R = recordOf(G); if (!R) return null;
  const id = e?.id || ('parade:' + (G.career.s.day));
  const had = R.results.find((r) => r.id === id); if (had) return had;
  const units = [...BASE_UNITS, ...EXTRA_UNITS.filter((u) => u.kind !== 'band').map((u) => u.name), 'The Military Band'];
  const table = judgeDrill(units, id + ':' + G.career.s.day);
  for (const row of table) { const f = fundingFor(row.score); R.funding[row.unit] = f; }
  R.fundTotal = Object.values(R.funding).reduce((a, b) => a + b, 0);
  const res = { id, day: G.career.s.day, title: e?.title || 'The Military Parade', table, winner: table[0]?.unit || null, funding: { ...R.funding } };
  R.results.push(res); if (R.results.length > 40) R.results.shift();
  try { G.career.wire?.('Drill competition at ' + res.title + ': ' + res.winner + ' takes first place on the media judges\' marks (' + table[0]?.score + '). Unit grants for the coming year follow the scores.', 'The Republic Record'); } catch (er) { }
  return res;
}

// ---------------------------------------------------------------- announcer
export function electedOfficials(G) {
  const s = G.career?.s || {}, out = [];
  const add = (name, office) => { if (name && typeof name === 'string' && !out.some((o) => o.name === name)) out.push({ name, office }); };
  add(s.viceName || s.vice?.name, 'Vice President');
  add(s.speaker || s.speakerName, 'Speaker of the House');
  const cab = s.cabinet;
  if (cab && typeof cab === 'object') for (const [post, v] of Object.entries(cab)) { const nm = typeof v === 'string' ? v : v?.name; if (nm) add(nm, post); if (out.length > 6) break; }
  for (const n of G.cast?.list || []) { if (out.length >= 6) break; if (n?.role === 'senator' || n?.role === 'member') add(n.name, n.role === 'senator' ? 'Senator' : 'Member of the House'); }
  return out.slice(0, 6);
}

export function announcerScript(G, e) {
  const ht = G.headTitle || 'Sovereign';
  const head = (G.isHead ? G.seed?.you?.name : (G.career?.s?.headName || G.seed?.nation?.head)) || ('the ' + ht);
  const lines = ['Ladies and gentlemen, welcome to ' + (e?.title || 'the Grand Parade') + ' on the Capital Avenue.'];
  lines.push('Please rise and welcome the ' + ht + ', ' + head + ', who ' + (G.isHead ? 'takes' : 'takes') + ' the salute on the reviewing stand.');
  const offs = electedOfficials(G);
  if (offs.length) lines.push('Joining the ' + ht + ' on the stand: ' + offs.map((o) => o.office + ' ' + o.name).join(', ') + '.');
  lines.push('Leading the column, the Parade Commander and the Colour Guard.');
  for (const u of ['The Navy', 'The Army', 'The Military College Corps of Cadets', 'The Naval Academy Brigade']) lines.push('Now passing the stand: ' + u + '.');
  for (const u of EXTRA_UNITS) lines.push(u.kind === 'band' ? 'And here comes ' + u.name + ', brass, woodwind and drums.' : 'Now passing the stand: ' + u.name + '.');
  lines.push('The media judges are marking every unit on alignment, cadence, dress and bearing.');
  return lines;
}

// ---------------------------------------------------------------- visuals
function flagTexture(kind, i) {
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 120; const x = cv.getContext('2d');
  if (kind === 'patriotic') {
    for (let k = 0; k < 7; k++) { x.fillStyle = k % 2 ? '#efe6cf' : '#a8202f'; x.fillRect(0, k * 120 / 7, 192, 120 / 7 + 1); }
    x.fillStyle = '#1a2744'; x.fillRect(0, 0, 80, 120 * 4 / 7);
    x.fillStyle = '#f3e6b8'; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { x.beginPath(); x.arc(12 + c * 19, 12 + r * 20, 3.2, 0, 7); x.fill(); }
  } else {
    const pal = [['#e07b1a', '#efe6cf', '#1f4fa8'], ['#1f7a3a', '#f2c230', '#b8202f'], ['#f4f4f4', '#c8202f', '#f4f4f4'], ['#2040a0', '#f0f0f0', '#2040a0'], ['#111', '#d8a820', '#b82020'], ['#7a1f6b', '#efe6cf', '#2a8a8a']];
    const p = pal[i % pal.length]; p.forEach((c, k) => { x.fillStyle = c; x.fillRect(k * 64, 0, 64, 120); });
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(96, 60, 16, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// a waving cloth: the fly edge swings with time, the hoist stays on the pole
function waveCloth(mesh, t, phase) {
  const p = mesh.geometry.attributes.position, base = mesh.userData.base;
  for (let i = 0; i < p.count; i++) {
    const bx = base[i * 3], by = base[i * 3 + 1];
    const u = (bx + mesh.userData.w / 2) / mesh.userData.w;
    p.setZ(i, Math.sin(u * 5.5 - t * 6 + phase) * 0.16 * u);
    p.setY(i, by + Math.sin(u * 3 - t * 4 + phase) * 0.03 * u);
  }
  p.needsUpdate = true;
}
function cloth(w, h, tex) {
  const g = new THREE.PlaneGeometry(w, h, 12, 4);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 }));
  m.userData.base = Float32Array.from(g.attributes.position.array); m.userData.w = w;
  return m;
}

export function streetFlags() {
  const g = new THREE.Group(); g.name = 'grand-parade-flags'; const cloths = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.5, metalness: 0.4 });
  let i = 0;
  for (let x = PP.ROUTE.x0 + 2; x <= PP.ROUTE.x1 - 2; x += 6) {
    for (const z of [-7.1, 7.1]) {
      if (z > 0 && x > PP.STAND.x0 - 1 && x < PP.STAND.x1 + 1) continue;   // the reviewing stand
      const kind = (i % 3 === 2) ? 'world' : 'patriotic';
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 4.2, 8), poleMat); pole.position.set(x, 2.1, z); g.add(pole);
      const c = cloth(1.5, 0.95, flagTexture(kind, i)); c.position.set(x + 0.76, 3.6, z); c.userData.phase = i * 0.7; g.add(c); cloths.push(c);
      i++;
    }
  }
  g.userData.cloths = cloths;
  return g;
}

function confetti(n = 420) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), seed = [];
  const colors = [[0.85, 0.15, 0.2], [0.95, 0.9, 0.8], [0.12, 0.2, 0.45], [0.9, 0.72, 0.25], [0.9, 0.48, 0.1]];
  for (let i = 0; i < n; i++) {
    seed.push({ x: PP.STAND.cx - 22 + Math.random() * 44, y: 5 + Math.random() * 7, z: -7 + Math.random() * 14, v: 0.6 + Math.random() * 0.8, ph: Math.random() * 6.28 });
    const c = colors[i % colors.length]; col.set(c, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 0.95 }));
  pts.name = 'grand-parade-confetti'; pts.frustumCulled = false; pts.userData.seed = seed;
  return pts;
}
function confettiTick(pts, t, dt) {
  const p = pts.geometry.attributes.position, S = pts.userData.seed;
  for (let i = 0; i < S.length; i++) {
    const s = S[i]; s.y -= s.v * dt; if (s.y < 0.1) { s.y = 9 + Math.random() * 3; }
    p.setXYZ(i, s.x + Math.sin(t * 1.7 + s.ph) * 0.6, s.y, s.z + Math.cos(t * 1.3 + s.ph) * 0.5);
  }
  p.needsUpdate = true;
}

function instrument(part) {
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0xf0ece0, roughness: 0.6 });
  let m;
  if (/drum/.test(part)) m = new THREE.Mesh(new THREE.CylinderGeometry(part === 'bass drum' ? 0.34 : 0.2, part === 'bass drum' ? 0.34 : 0.2, part === 'bass drum' ? 0.4 : 0.18, 14), dark);
  else if (part === 'cymbals') m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 14), brass);
  else if (part === 'tuba') m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.08, 0.7, 12), brass);
  else if (/trombone/.test(part)) { m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.07, 0.9, 8), brass); m.rotation.x = Math.PI / 2; }
  else if (part === 'drum major') m = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6), brass);
  else { m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 0.5, 8), /clarinet|flute|saxophone/.test(part) ? dark : brass); m.rotation.x = Math.PI / 2; }
  return m;
}

const TINT = { police: 0x16213a, fire: 0x8e1f1f, scout: 0x8a7a3a };

// ---------------------------------------------------------------- live state
const shows = new WeakMap();   // G -> show

function liveStage(G) {
  const id = G.parade?.id; if (!id) return null;
  try { return G.ceremonies?.stage?.(id) || null; } catch (e) { return null; }
}

function begin(G, L) {
  const e = (G.ceremonies?.live?.()) || G.parade;
  const S = { L, id: G.parade.id, extras: [], props: [], marchers: [], t: 0, annI: 0, annT: 2, scored: false, progress: L.progress ?? PP.START, lastProg: L.progress ?? PP.START };
  const npcs = (() => { try { ensureWorldCitizens(G); } catch (er) { } return G.seed?.npcs || []; })();
  const taken = new Set([G.seed?.you?.name, ...(L.marchers || []).map((m) => m.name), ...(L.crowd || []).map((n) => n?.name)].filter(Boolean));
  const key = 'grand:' + S.id + ':';
  extraColumn(npcs, { exclude: taken, key }).forEach((m, i) => {
    const x = PP.marchX(S.progress, m.off);
    let n = null;
    try {
      const look = Array.isArray(m.citizen.look) ? m.citizen.look.slice() : undefined;
      n = G.cast.spawn({ id: 'grand:' + S.id + ':' + i, name: m.name, title: m.part ? m.part + ', ' + m.unitName : m.unitName.replace(/^The /, ''), role: 'public', seed: hashStr(key + m.name) % 90000 + 1000, look, party: 'IND' });
      const g = { type: 'spot', key: 'grand:' + i, x, y: footY(G, x, m.z), z: m.z, yaw: Math.PI / 2 };
      G.cast.summon(n, g); n.placeAt?.(g);
    } catch (er) { n = null; }
    if (!n) return;
    n._cerMarch = 1; n.dressLock = 1; n.noTalk = true; n.state = 'drill';
    n.doing = 'marching in the parade, ' + m.unitName.replace(/^The /, 'the ');
    const mm = { n, ...m, inst: null };
    n.drill = () => stepExtra(G, S, mm);
    if (m.kind === 'band') { try { mm.inst = instrument(m.part); G.scene.add(mm.inst); S.props.push(mm.inst); } catch (er) { } }
    S.extras.push(n); S.marchers.push(mm);
  });
  try { const f = streetFlags(); G.scene.add(f); S.props.push(f); S.flags = f; } catch (er) { }
  try { const c = confetti(); G.scene.add(c); S.props.push(c); S.confetti = c; } catch (er) { }
  S.script = announcerScript(G, e);
  shows.set(G, S);
  return S;
}

function stepExtra(G, S, m) {
  const n = m.n;
  const x = PP.marchX(S.progress, m.off), y = footY(G, x, m.z);
  // the true pace of the column, from how far it moved since the last step, so the stride matches the ground covered
  const now = performance.now(), dts = m._t ? Math.min(0.25, (now - m._t) / 1000) : 0;
  const v = dts > 0 && Number.isFinite(m._x) ? (x - m._x) / dts : 0; m._t = now; m._x = x;
  m._v = (m._v ?? v) + (v - (m._v ?? v)) * 0.15;
  n.pos.set(x, y, m.z); n.yaw = Math.PI / 2; n.vel.set(Math.max(0, m._v), 0, 0);
  if (n.goal) { n.goal.x = x; n.goal.z = m.z; }
  const passing = Math.abs(x - PP.STAND.cx) < 8;
  if (passing && m.file !== 3) n.ctx.look = n.lookV?.set ? n.lookV.set(x + 2.5, 1.6, m.z + 4) : n.ctx.look;
  // the instrument is carried on the body: a drum slung at the hip on its sling, brass and woodwind up at the lips
  if (m.inst) {
    const b = n.rig?.bones, host = m.part === 'drum major' ? b?.handR : /drum/.test(m.part) ? b?.hips : b?.chest;
    if (host && m.inst.parent !== host) {
      host.add(m.inst); m.inst.position.set(0, /drum/.test(m.part) ? 0.02 : 0.18, /drum/.test(m.part) ? 0.24 : 0.3); m.inst.rotation.y = -Math.PI / 2;   // keeps its own tilt (a trombone's slide forward, a tuba upright)
      const r = n.rig?.mesh?.scale?.x || 1; m.inst.scale.setScalar(1 / r);
    } else if (!host) { m.inst.position.set(x + 0.25, y + (/drum/.test(m.part) ? 0.85 : 1.25), m.z); m.inst.rotation.y = Math.PI / 2; }
  }
}

function fixBoots(G, L) {
  for (const m of L.marchers || []) {
    const n = m.n; if (!n?.pos) continue;
    const y = footY(G, n.pos.x, n.pos.z);
    n.pos.y = y;
    if (m.holds) m.holds.position.y = y;
  }
}

function end(G, S) {
  try { S.music?.stop(); } catch (e) { } S.music = null;
  try { if (S.snd) { const h = S.snd; S.snd = null; h.cheer(1.5); h.applause(1.3, 6); h.bells(3); h.stop(20000); } } catch (e) { }
  for (const n of S.extras) { try { G.cast.remove(n); } catch (e) { } }
  for (const o of S.props) { try { G.scene.remove(o); o.traverse?.((q) => { q.geometry?.dispose?.(); }); } catch (e) { } }
  shows.delete(G);
}

function tick(G, dt) {
  const L = liveStage(G);
  let S = shows.get(G);
  if (!L) { if (S) { if (!S.scored) { S.scored = true; try { scoreParade(G, G.ceremonies?.live?.() || { id: S.id }); } catch (e) { } } end(G, S); } return; }
  if (!S || S.L !== L) { if (S) end(G, S); S = begin(G, L); }
  const d = typeof dt === 'number' ? Math.min(0.1, dt) : 0.016;
  S.t += d;
  // follow the parade's own progress (it advances in ceremonies' marchTick)
  if (Number.isFinite(L.progress)) S.progress = L.progress;
  fixBoots(G, L);
  for (const m of S.marchers) stepExtra(G, S, m);
  if (S.flags) for (const c of S.flags.userData.cloths) waveCloth(c, S.t, c.userData.phase);
  if (S.confetti) confettiTick(S.confetti, S.t, d);
  // the bands in the column play the whole way down the avenue: one march after another, heard as you near the column
  try {
    const snd = G.sound, ctx = snd?.ctx;
    if (ctx && (snd.volume ?? 1) > 0) {
      if (!S.music || ctx.currentTime > S.music.end - 0.2) { try { S.music?.stop(); } catch (e) { } const sc = compose('parade:' + S.id + ':' + (S.tune = (S.tune || 0) + 1)); S.music = playScore(ctx, snd.master || ctx.destination, sc, { gain: 0.0001 }); }
      const p = G.player?.body?.pos, cx = PP.marchX ? PP.marchX(S.progress, 0) : (PP.ROUTE.x0 + PP.ROUTE.x1) / 2;
      const dist = p ? Math.hypot(p.x - cx, p.z) : 999, inside = !!(G.player?.indoor || G.camIndoor);
      const lv = inside ? 0 : Math.max(0, Math.min(1, 1 - (dist - 15) / 110)) * 0.5;
      S.music.gain.gain.setTargetAtTime(Math.max(0.0001, lv), ctx.currentTime, 0.25);
    }
  } catch (e) { /* the parade goes on without music */ }
  // the crowd along the avenue: its murmur follows the column, a cheer each time a new unit passes the stands, drums and guns
  try {
    const cx = PP.marchX ? PP.marchX(S.progress, 0) : (PP.ROUTE.x0 + PP.ROUTE.x1) / 2;
    if (!S.snd) { S.snd = ceremonySound(G, { key: 'parade:' + S.id, x: cx, z: 0, band: false, reach: 150, loud: 1.2 }).start(); S.snd.murmur(0.6); S.snd.fanfare(); S.cheerT = 4; S.gunsFired = false; }
    S.snd.at(cx, 0); S.snd.tick();
    S.cheerT -= d;
    if (S.cheerT <= 0) { S.cheerT = 9 + ((S.annI * 7) % 6); S.snd.cheer(0.7 + 0.15 * ((S.annI * 3) % 4)); S.snd.applause(1, 3.5); if (S.annI % 3 === 1) S.snd.drumroll(1.6); }
    if (!S.gunsFired && S.progress > 0.5) { S.gunsFired = true; S.snd.salute(21); }
  } catch (e) { /* the parade goes on */ }
  // the announcer
  S.annT -= d;
  if (S.annT <= 0 && S.annI < S.script.length) {
    const text = S.script[S.annI++]; S.annT = 7;
    try { bus.emit('bark', { name: 'The Parade Announcer', text, why: 'parade' }); } catch (e) { }
    try { if (S.annI <= 3) G.ui?.toast?.(text, 'gold', 5000); } catch (e) { }
  }
  // score once the whole column has passed the stand
  if (!S.scored && S.progress > PP.START + 70) { S.scored = true; try { scoreParade(G, G.ceremonies?.live?.() || { id: S.id }); } catch (e) { } }
}

export function startGrandParade(G) {
  if (!G || G._grandParade) return G?._grandParade || null;
  // while the column is on the avenue, townspeople keep to the pavements, not the roadway it marches down
  CORDONS.push({ x0: PP.ROUTE.x0 - 4, x1: PP.ROUTE.x1 + 4, z0: -6.2, z1: 6.2, on: () => !!shows.get(G) });
  const api = G._grandParade = {
    show: () => shows.get(G) || null,
    record: () => recordOf(G),
    score: (e) => scoreParade(G, e),
    funding: () => recordOf(G)?.funding || {},
  };
  (G.tickers ||= []).push((dt) => { try { tick(G, dt); } catch (e) { if (!G._grandWarn) { G._grandWarn = 1; console.warn('grand parade', e); } } });
  return api;
}
