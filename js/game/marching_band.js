// Standalone Marching Band Field Formation Competitions (JAP-104).
// Real citizens of the world roster march as bands on the Military College parade ground, moving between living field
// pictures (star, eagle, shield, VII, waves) in time with a harmonious multi-part march synthesised in WebAudio from
// real chord progressions (never random notes). Media judges score each band; the scores persist and drive funding.
// Every performance is registered in the phone's Music app (js/ui/phone_music.js) and can be replayed there.
import * as THREE from 'three';
import { hashStr, bus } from '../util.js';
import { ensureWorldCitizens } from './stadiumlife.js';
import { registerTrack } from '../ui/phone_music.js';
import { cadetLook } from './dressorder.js';

export const FIELD = { x0: 576, x1: 654, z0: -131, z1: -78 };   // the Military College parade ground (world/college.js)
FIELD.cx = (FIELD.x0 + FIELD.x1) / 2; FIELD.cz = (FIELD.z0 + FIELD.z1) / 2;
export const FORMATIONS = ['star', 'eagle', 'shield', 'VII', 'waves'];
export const BANDS = ['The Military College Regimental Band', 'The Naval Academy Drum and Bugle Corps', 'The Capital City Marching Band', 'The Esopus Valley Marching Band'];
export const JUDGES = ['The Republic Record', 'The Bandmasters\' Guild', 'The Capital Avenue Gazette'];

// ---------------------------------------------------------------- formations: points in field metres, centred on 0,0
const TAU = Math.PI * 2;
function outline(poly, n) {   // evenly spaced points along a closed polygon
  const seg = [], L = [];
  let total = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push([a, b]); L.push(l); total += l; }
  const out = [];
  for (let k = 0; k < n; k++) {
    let d = (k / n) * total, i = 0;
    while (d > L[i] && i < L.length - 1) { d -= L[i]; i++; }
    const t = L[i] ? d / L[i] : 0, [a, b] = seg[i];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}
function stroke(points, n) {   // points along an open polyline
  return outline([...points, points[0]], n + 1).slice(0, n);
}
export function formationPoints(name, n) {
  const out = [];
  if (name === 'star') {
    const v = [];
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 17, a = -Math.PI / 2 + i * Math.PI / 5; v.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return outline(v, n);
  }
  if (name === 'shield') {
    const v = [[-13, 14], [13, 14], [13, 0], [9, -9], [0, -16], [-9, -9], [-13, 0]];
    const outer = outline(v, Math.round(n * 0.7));
    const inner = outline(v.map(([x, y]) => [x * 0.55, y * 0.55 - 1]), n - outer.length);
    return [...outer, ...inner];
  }
  if (name === 'VII') {
    const V = [[-26, 15], [-20, -15], [-14, 15]], I1 = [[-6, 15], [-6, -15]], I2 = [[6, 15], [6, -15]];
    const nV = Math.round(n * 0.44), nI = Math.floor((n - nV) / 2);
    const pl = (pts, k) => { const o = []; for (let i = 0; i < k; i++) { const t = k === 1 ? 0 : i / (k - 1); const s = t * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(s)), u = s - j; o.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u]); } return o; };
    return [...pl(V, nV), ...pl(I1, nI), ...pl(I2, n - nV - nI)];
  }
  if (name === 'waves') {
    const rows = 4, per = Math.ceil(n / rows);
    for (let r = 0; r < rows; r++) for (let k = 0; k < per && out.length < n; k++) { const x = -28 + (56 * k) / (per - 1); out.push([x, (r - 1.5) * 7 + Math.sin(x / 6 + r * 0.8) * 2.6]); }
    return out;
  }
  // eagle: spread wings, body, head, tail
  const wingU = [], wingL = [];
  const nW = Math.round(n * 0.3), nB = Math.round(n * 0.22), nT = Math.round(n * 0.12), nH = Math.max(2, n - 2 * nW - nB - nT);
  for (let k = 0; k < nW; k++) { const t = k / Math.max(1, nW - 1); wingU.push([-3 - t * 26, 2 + Math.sin(t * Math.PI) * 9 + t * 3]); wingL.push([3 + t * 26, 2 + Math.sin(t * Math.PI) * 9 + t * 3]); }
  const body = []; for (let k = 0; k < nB; k++) { const a = (k / nB) * TAU; body.push([Math.cos(a) * 3.2, Math.sin(a) * 8 - 1]); }
  const tail = []; for (let k = 0; k < nT; k++) { const t = nT === 1 ? 0.5 : k / (nT - 1); tail.push([-4 + t * 8, -10 - (1 - Math.abs(t - 0.5) * 2) * 4]); }
  const head = []; for (let k = 0; k < nH; k++) { const a = (k / nH) * TAU; head.push([Math.cos(a) * 2.2 + 0.5, Math.sin(a) * 2.2 + 9]); }
  return [...wingU, ...wingL, ...body, ...tail, ...head];
}

// ---------------------------------------------------------------- music: harmonious marches from chord progressions
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
// progressions as scale degrees (1-based) with a harmonic rhythm of one chord per bar
export const PROGRESSIONS = [
  { name: 'Grand March', deg: [1, 4, 5, 1, 6, 4, 5, 1] },
  { name: 'Review March', deg: [1, 5, 6, 4, 1, 4, 5, 1] },
  { name: 'Colours March', deg: [1, 6, 2, 5, 1, 4, 5, 1] },
  { name: 'Victory March', deg: [1, 4, 1, 5, 6, 2, 5, 1] },
];
const KEYS = [{ name: 'B flat', tonic: 58 }, { name: 'E flat', tonic: 51 }, { name: 'F', tonic: 53 }, { name: 'A flat', tonic: 56 }];

function triad(tonic, degree) {   // diatonic triad in the major key, voiced around the tonic octave
  const i = degree - 1;
  return [0, 2, 4].map((k) => { const s = i + k; return tonic + MAJOR[s % 7] + 12 * Math.floor(s / 7); });
}

// A full score: sections (one per formation), each with its own progression, tempo lift and dynamics.
// parts: melody (cornets), harmony (horns), counter (clarinets/flutes), bass (tubas), percussion pattern.
export function compose(seedKey = 'band') {
  const h = hashStr('compose:' + seedKey);
  const key = KEYS[h % KEYS.length];
  const bpm = 112 + (h >>> 4) % 9;
  const sections = FORMATIONS.map((f, si) => {
    const prog = PROGRESSIONS[(h >>> (si + 2)) % PROGRESSIONS.length];
    const bars = prog.deg.map((d, bi) => {
      const chord = triad(key.tonic, d);
      const next = triad(key.tonic, prog.deg[(bi + 1) % prog.deg.length]);
      // melody: chord tones on the beat, a passing scale tone on the off-beats, resolving toward the next chord
      const mel = [];
      for (let e = 0; e < 8; e++) {
        if (e % 2 === 0) mel.push(chord[(e / 2 + si + bi) % 3] + 12);
        else { const a = mel[mel.length - 1]; const target = e === 7 ? next[(bi + 1) % 3] + 12 : chord[((e >> 1) + 1 + si) % 3] + 12; mel.push(passing(key.tonic, a, target)); }
      }
      const counter = chord.map((c, k) => c + 12 - (k === 1 ? 0 : 0)).reverse();   // descending arpeggio in chord tones
      return { degree: d, chord, melody: mel, counter, bass: [chord[0] - 24, chord[0] - 17, chord[0] - 24, chord[0] - 17] };
    });
    return { formation: f, progression: prog.name, degrees: prog.deg, bars, dynamic: 0.7 + si * 0.06 };
  });
  return { title: '', key: key.name, tonic: key.tonic, bpm, beatsPerBar: 4, sections };
}
// the scale tone between two notes (or the nearer one), so passing notes stay in key
function passing(tonic, a, b) {
  if (a === b) return inKeyStep(tonic, a, 1);
  const dir = b > a ? 1 : -1; let m = a + dir;
  while (!inKey(tonic, m) && Math.abs(m - a) < 4) m += dir;
  return m;
}
const inKey = (tonic, m) => MAJOR.includes(((m - tonic) % 12 + 12) % 12);
const inKeyStep = (tonic, m, dir) => { let k = m + dir; while (!inKey(tonic, k)) k += dir; return k; };

// check every pitched note belongs to the key (used by the smoke test)
export function scoreInKey(score) {
  let bad = 0, total = 0;
  for (const s of score.sections) for (const b of s.bars) for (const m of [...b.chord, ...b.melody, ...b.counter, ...b.bass]) { total++; if (!inKey(score.tonic, m)) bad++; }
  return { total, bad };
}

export function scoreSeconds(score) { return score.sections.reduce((a, s) => a + s.bars.length, 0) * score.beatsPerBar * 60 / score.bpm; }

// schedule the score on an AudioContext; returns { stop(), end }
export function playScore(ctx, dest, score, { when = 0, gain = 0.5, loop = false } = {}) {
  const t0 = ctx.currentTime + 0.08 + when, beat = 60 / score.bpm;
  const out = ctx.createGain(); out.gain.value = gain; out.connect(dest);
  const nodes = [];
  const voice = (m, t, dur, type, vol, lp) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = midiHz(m);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.025); g.gain.setValueAtTime(vol, t + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let head = o; if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); head = f; }
    head.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05); nodes.push(o);
  };
  const drum = (t, kind) => {
    const len = Math.floor(ctx.sampleRate * (kind === 'bass' ? 0.18 : 0.08)), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = kind === 'bass' ? 'lowpass' : 'highpass'; f.frequency.value = kind === 'bass' ? 180 : 2500;
    const g = ctx.createGain(); g.gain.value = kind === 'bass' ? 0.9 : 0.35; s.connect(f).connect(g).connect(out); s.start(t); nodes.push(s);
  };
  let t = t0;
  for (const sec of score.sections) {
    const dyn = sec.dynamic;
    for (const bar of sec.bars) {
      bar.melody.forEach((m, e) => voice(m, t + e * beat / 2, beat * 0.46, 'sawtooth', 0.16 * dyn, 2600));
      bar.chord.forEach((m) => { voice(m, t, beat * 1.9, 'sawtooth', 0.07 * dyn, 1400); voice(m, t + beat * 2, beat * 1.9, 'sawtooth', 0.07 * dyn, 1400); });
      bar.counter.forEach((m, k) => voice(m + 12, t + (k * 2 + 1) * beat / 2 + beat / 2, beat * 0.4, 'triangle', 0.09 * dyn));
      bar.bass.forEach((m, k) => voice(m, t + k * beat, beat * 0.8, 'square', 0.09 * dyn, 500));
      for (let e = 0; e < 8; e++) drum(t + e * beat / 2, 'snare');
      drum(t, 'bass'); drum(t + beat * 2, 'bass');
      t += beat * 4;
    }
  }
  const end = t;
  return { end, duration: end - t0, gain: out, stop() { for (const n of nodes) { try { n.stop(); } catch (e) { } } try { out.disconnect(); } catch (e) { } } };
}

function audioOf(G) {
  const snd = G.sound;
  if (snd?.ctx) return { ctx: snd.ctx, dest: snd.master || snd.ctx.destination };
  return null;
}

// ---------------------------------------------------------------- judging & funding
export function judgeBand(band, forms, key) {
  const marks = JUDGES.map((j) => {
    const h = hashStr('bandjudge:' + key + ':' + band + ':' + j);
    const p = (sh) => 16 + ((h >>> sh) % 10);
    const music = p(0), marching = p(5), formations = p(10), showmanship = p(15);
    return { judge: j, music, marching, formations, showmanship, total: music + marching + formations + showmanship };
  });
  return { band, marks, score: +(marks.reduce((a, m) => a + m.total, 0) / marks.length).toFixed(1), formations: forms };
}
export function bandRecord(G) { const s = G.career?.s; if (!s) return null; return (s.marchingBand ||= { results: [], funding: {}, fundTotal: 0 }); }
export const bandFunding = (score, base = 800) => Math.round(base * Math.max(0.5, Math.min(1.5, 1 + (score - 80) * 0.025)));

// ---------------------------------------------------------------- the show
const shows = new WeakMap();
const PER_FORM = 8 * 4;   // beats per formation (8 bars)

function rosterBand(G, band, n, key) {
  try { ensureWorldCitizens(G); } catch (e) { }
  const pool = (G.seed?.npcs || []).filter((c) => c?.name && (!Number.isFinite(c.age) || (c.age >= 14 && c.age <= 60)));
  pool.sort((a, b) => hashStr(key + band + a.name) - hashStr(key + band + b.name) || a.name.localeCompare(b.name));
  const seen = new Set(), out = [];
  for (const c of pool) { if (seen.has(c.name)) continue; seen.add(c.name); out.push(c); if (out.length >= n) break; }
  return out;
}

export function startShow(G, { bands = BANDS, members = 48 } = {}) {
  if (shows.get(G)) return shows.get(G);
  const day = G.career?.s?.day ?? 0, key = 'show:' + day;
  const S = { day, key, bands, bi: 0, members: [], props: [], t: 0, audio: null, results: [], membersN: members, phase: 'march' };
  shows.set(G, S);
  try { G.ui?.toast?.('Marching band field competition on the Military College parade ground.', 'gold', 5000); } catch (e) { }
  openBand(G, S);
  return S;
}

// bandsmen in full dress: the College band in the College's parade dress, the Naval Academy's corps in naval full dress
// (whites in the summer term), the civic bands in the same cut in their own colours, every one with a shako or cap
const CIVIC = { 'The Capital City Marching Band': [0x7c1820, 0xe9e2d0], 'The Esopus Valley Marching Band': [0x1d4a34, 0xe8dcc0] };
function bandLook(band, c) {
  const seed = hashStr(band + c.name) % 90000 + 1000, fem = !!(Array.isArray(c.look) && c.look[6]);
  const acad = /Naval/.test(band) ? 'naval' : 'college';
  let L;
  try { L = cadetLook(acad, seed, fem, 'full', { cap: true }); } catch (e) { return Array.isArray(c.look) ? c.look.slice() : undefined; }
  const civ = CIVIC[band]; if (civ) { L[1] = civ[0]; L[23] = civ[1]; }
  return L;
}
function openBand(G, S) {
  closeBand(G, S);
  const band = S.bands[S.bi];
  S.band = band;
  S.score = compose(S.key + band); S.score.title = band + ' · Field Show, Day ' + S.day;
  const people = rosterBand(G, band, S.membersN, S.key);
  S.forms = FORMATIONS.map((f) => formationPoints(f, people.length));
  people.forEach((c, i) => {
    let n = null;
    const [x, z] = S.forms[0][i];
    try {
      n = G.cast.spawn({ id: 'band:' + S.day + ':' + S.bi + ':' + i, name: c.name, title: band, role: 'public', seed: hashStr(band + c.name) % 90000 + 1000, look: bandLook(band, c) });
      const g = { type: 'spot', key: 'band:' + i, x: FIELD.cx + x, y: 0.05, z: FIELD.cz + z, yaw: 0 };
      G.cast.summon(n, g); n.placeAt?.(g); n.state = 'drill'; n._cerMarch = 1; n.noTalk = true; n.doing = 'marching in the field show with ' + band;
      const mm = { n, i, name: c.name };
      n.drill = () => placeMember(G, S, mm);
      S.members.push(mm);
    } catch (e) { }
  });
  S.t = 0; S.fi = 0;
  const a = audioOf(G);
  if (a && (G.sound?.volume ?? 1) > 0) { try { S.audio = playScore(a.ctx, a.dest, S.score, { gain: 0.45 }); } catch (e) { S.audio = null; } }
  // JAP-112: a band that starts (or the next band in the show) while you are indoors or away starts silent
  if (S.audio && bandListenerAway(G)) { S.level = 0; S.muted = true; try { if (S.audio.gain) S.audio.gain.gain.value = 0; } catch (e) { /* */ } }
  else { S.level = 1; S.muted = false; }
  S.dur = scoreSeconds(S.score);
  S.muted = false; S.level = 1;   // JAP-112
  try { bus.emit('bark', { name: 'The Field Announcer', text: 'Now on the field: ' + S.band + ', in ' + S.score.key + ' major.', why: 'band' }); } catch (e) { }
}

function closeBand(G, S) {
  for (const m of S.members) { try { G.cast.remove(m.n); } catch (e) { } }
  S.members = [];
  try { S.audio?.stop(); } catch (e) { }
  S.audio = null;
}

// each marcher walks from the previous picture to the next across the formation's span, stepping in time
function placeMember(G, S, m) {
  const beat = 60 / (S.score?.bpm || 116);
  const span = PER_FORM * beat;
  const f = Math.min(FORMATIONS.length - 1, Math.floor(S.t / span));
  const u = Math.min(1, ((S.t - f * span) / span) / 0.55);   // move during the first 55% of the span, hold the picture after
  const e = u * u * (3 - 2 * u);
  const prev = S.forms[Math.max(0, f - 1)][m.i] || [0, 0], next = S.forms[f][m.i] || [0, 0];
  const from = f === 0 ? [next[0], next[1] - 30] : prev;
  const x = FIELD.cx + from[0] + (next[0] - from[0]) * e, z = FIELD.cz + from[1] + (next[1] - from[1]) * e;
  const n = m.n;
  const dx = next[0] - from[0], dz = next[1] - from[1];
  n.pos.set(x, 0.05, z);
  if (u < 1 && Math.hypot(dx, dz) > 0.05) { n.yaw = Math.atan2(dx, dz); if (n.anim) n.anim.phase = ((S.t / (beat / 2)) % 1 + 1) % 1; }
  else { n.yaw = 0; if (n.anim) n.anim.phase = 0; }
  if (n.goal) { n.goal.x = x; n.goal.z = z; }
}

function finishBand(G, S) {
  const r = judgeBand(S.band, FORMATIONS, S.key);
  S.results.push(r);
  // export to the phone Music app
  try {
    registerTrack(G, { id: 'band:' + S.day + ':' + S.bi, title: S.score.title, artist: S.band, kind: 'marching band field show', key: S.score.key, bpm: S.score.bpm, seconds: Math.round(S.dur), day: S.day, score: S.score, formations: FORMATIONS, judgeScore: r.score });
  } catch (e) { }
  closeBand(G, S);
}

function finishShow(G, S) {
  const R = bandRecord(G);
  const table = S.results.slice().sort((a, b) => b.score - a.score || a.band.localeCompare(b.band));
  if (R) {
    for (const r of table) R.funding[r.band] = bandFunding(r.score);
    R.fundTotal = Object.values(R.funding).reduce((a, b) => a + b, 0);
    R.results.push({ day: S.day, table: table.map((r) => ({ band: r.band, score: r.score })), winner: table[0]?.band || null, funding: { ...R.funding } });
    if (R.results.length > 40) R.results.shift();
    R.lastDay = S.day;
  }
  try { G.career?.wire?.('Marching band field competition: ' + (table[0]?.band || 'no band') + ' wins on the media judges\' marks (' + (table[0]?.score ?? '') + '). Band funding follows the scores. The performances are on your phone in Music.', 'The Republic Record'); } catch (e) { }
  shows.delete(G);
  G.marchingBand.last = table;
}

// JAP-112: the band is heard only out on the grounds. As soon as you step indoors (any indoor room, the lecture
// theatre) or leave the parade ground (beyond its perimeter plus a small margin), the band fades out within ~0.8 s;
// coming back out onto the grounds fades it in again while the show is still running.
export const BAND_FADE_S = 0.8;
export function bandListenerAway(G) {
  const p = G?.player?.body?.pos;
  if (G?.player?.indoor || G?.camIndoor || G?.room?.indoor || G?.inCollege || G?.indoor) return 'indoors';
  if (!p) return null;
  if (!(p.x > FIELD.x0 - 12 && p.x < FIELD.x1 + 12 && p.z > FIELD.z0 - 12 && p.z < FIELD.z1 + 12)) return 'off-grounds';
  return null;
}
function fadeBand(G, S, dt) {
  if (!S.audio) return;
  const away = bandListenerAway(G);
  S.away = away;
  const target = away ? 0 : 1;
  const step = Math.min(0.1, typeof dt === 'number' ? dt : 0.016) / BAND_FADE_S;
  let lv = S.level ?? 1;
  if (lv < target) lv = Math.min(target, lv + step); else if (lv > target) lv = Math.max(target, lv - step);
  if (lv !== S.level) {
    S.level = lv;
    const g = S.audio.gain, ctx = G.sound?.ctx;
    try { if (g && ctx) { g.gain.cancelScheduledValues?.(ctx.currentTime); g.gain.setTargetAtTime(lv, ctx.currentTime, 0.05); } else if (g) g.gain.value = lv; } catch (e) { /* */ }
  }
  S.muted = lv <= 0.001;
}
function tick(G, dt) {
  const S = shows.get(G); if (!S) return;
  S.t += typeof dt === 'number' ? Math.min(0.1, dt) : 0.016;
  fadeBand(G, S, dt);
  for (const m of S.members) placeMember(G, S, m);
  if (S.t >= S.dur) {
    finishBand(G, S);
    S.bi++;
    if (S.bi < S.bands.length) openBand(G, S); else finishShow(G, S);
  }
}

const nearField = (G) => { const p = G.player?.body?.pos; return !!p && p.x > FIELD.x0 - 12 && p.x < FIELD.x1 + 12 && p.z > FIELD.z0 - 12 && p.z < FIELD.z1 + 12; };

export function startMarchingBand(G) {
  if (!G || G.marchingBand) return G?.marchingBand || null;
  const api = G.marchingBand = {
    start: (o) => startShow(G, o),
    stop: () => { const S = shows.get(G); if (S) { closeBand(G, S); shows.delete(G); } },
    live: () => shows.get(G) || null,
    record: () => bandRecord(G),
    last: null,
  };
  let autoDay = -1;
  (G.tickers ||= []).push((dt) => {
    try {
      tick(G, dt);
      // a competition is held on the parade ground when you come to watch it, once a day, in daylight hours
      const day = G.career?.s?.day, hr = (((G.clock?.minute ?? 0) % 1440) + 1440) % 1440 / 60;
      if (!shows.get(G) && day != null && autoDay !== day && bandRecord(G)?.lastDay !== day && hr >= 10 && hr < 17 && nearField(G)) { autoDay = day; startShow(G); }
    } catch (e) { if (!G._bandWarn) { G._bandWarn = 1; console.warn('marching band', e); } }
  });
  return api;
}
