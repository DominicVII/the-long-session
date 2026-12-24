// Small shared helpers.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smooth = (a, b, v) => { const t = invLerp(a, b, v); return t * t * (3 - 2 * t); };
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const TAU = Math.PI * 2;
export const wrapAngle = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const dampAngle = (a, b, lambda, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-lambda * dt));
export const sign = v => (v < 0 ? -1 : 1);

// Deterministic RNG
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed) {
  let a = (typeof seed === 'string' ? hashStr(seed) : seed >>> 0) || 1;
  const f = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.chance = p => f() < p;
  return f;
}
export const R = rng(Date.now() & 0xffffffff);

// 2D value noise (for textures)
export function makeNoise(seed = 1) {
  const r = rng(seed); const p = new Uint8Array(512); const g = new Float32Array(256);
  for (let i = 0; i < 256; i++) { p[i] = i; g[i] = r(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const v = (x, y) => g[p[(p[x & 255] + y) & 511]];
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
  n2.fbm = (x, y, oct = 4, lac = 2, gain = 0.5) => { let s = 0, amp = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += amp * n2(x * f, y * f); n += amp; amp *= gain; f *= lac; } return s / n; };
  // tileable fbm over period P (integer)
  n2.tile = (x, y, P, oct = 4) => {
    let s = 0, amp = 0.5, n = 0, f = 1;
    for (let i = 0; i < oct; i++) {
      const per = P * f, X = x * f, Y = y * f;
      const xi = Math.floor(X), yi = Math.floor(Y), xf = X - xi, yf = Y - yi;
      const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
      const m = (a) => ((a % per) + per) % per;
      const a = v(m(xi), m(yi)), b = v(m(xi + 1), m(yi)), c = v(m(xi), m(yi + 1)), d = v(m(xi + 1), m(yi + 1));
      s += amp * (a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w); n += amp; amp *= 0.5; f *= 2;
    }
    return s / n;
  };
  return n2;
}

// Time formatting: minute-of-day -> "11:27 am"
export function fmtTime(min, ampm = true) {
  const m = ((Math.floor(Number(min || 0) + 1e-6) % 1440) + 1440) % 1440; let h = Math.floor(m / 60); const mm = String(m % 60).padStart(2, '0');
  if (!ampm) return `${String(h).padStart(2, '0')}:${mm}`;
  const ap = h >= 12 ? 'pm' : 'am'; h = h % 12; if (h === 0) h = 12;
  return `${h}:${mm} ${ap}`;
}
// Clean up raw floating-point precision artifacts (e.g. 11.899999 -> 11.9, 12.000001 -> 12) in spoken or displayed text
export function roundFloatText(text) {
  if (typeof text !== 'string' || !text) return text;
  return text.replace(/\b(\d+\.\d{3,})\b/g, (m) => {
    const n = Number(m);
    if (!Number.isFinite(n)) return m;
    const r = Math.round(n * 10) / 10;
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
  });
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// The calendar of the Crown: each in-game year is a sitting year of 365 days starting in January of year0.
// The names a world's own record keeps for its history: the sealed head of the hall of the Greatest, and whoever else
// the record names there. Generated people are not given those names; nothing here assumes whose world it is.
export function historyNames(seed) { return [...(seed?.lore?.greatest || []), ...(seed?.greatest || [])].filter((g) => g && typeof g === 'object' && g.sealed && g.name).map((g) => String(g.name)); }
const nameParts = (n) => String(n || '').trim().split(/\s+/).filter(Boolean);
// first names kept by the record or borne by the person playing
export function keptFirst(seed, extra = []) { return new Set([...historyNames(seed), seed?.you?.name, ...extra].filter(Boolean).map((n) => nameParts(n)[0])); }
// surnames kept by the record or borne by the person playing (compared as whole words, so a surname written with an initial is kept too)
export function keptLast(seed, extra = []) { return new Set([...historyNames(seed), seed?.you?.name, ...extra].filter(Boolean).map((n) => lastName(n)).filter(Boolean)); }
export const freeFirst = (list, seed, extra = []) => { const K = keptFirst(seed, extra), out = (list || []).filter((n) => !K.has(n)); return out.length ? out : (list || []); };
export const freeLast = (list, seed, extra = []) => { const K = keptLast(seed, extra), out = (list || []).filter((l) => !nameParts(l).some((w) => K.has(w))); return out.length ? out : (list || []); };

// The Republic's days of note. The seventh of July is the birthday of the First Consul where the world's record keeps one: the flags go up
// on every street and every room, wreaths go to his bronze, and the House votes the First Order's line. The day is named for him from the record.
const HOLIDAYS = { '7/7': { k: 'consul', name: 'The Day of the First Consul', full: 'the Day of the First Consul' }, '1/1': { k: 'founding', name: "Founder's Day", full: 'the founding of the Republic' }, '11/11': { k: 'remembrance', name: 'Remembrance', full: 'the day for the fallen' }, '8/12': { k: 'harbor', name: 'Harbor Festival', full: 'the festival of the harbors' } };
// a new career begins before any of that: no such day in a world where no one has kept it yet
let NOT_KEPT = new Set();
export function holidaysFor(fresh, seed = null) {
  NOT_KEPT = new Set(fresh ? ['consul'] : []);
  const who = historyNames(seed)[0] || null, sur = who ? lastName(who) : '';
  HOLIDAYS['7/7'] = { k: 'consul', name: sur ? sur + ' Day' : 'The Day of the First Consul', full: 'the Day of the First Consul', who };
}
export function holidayOn(month, dom) { const h = HOLIDAYS[month + '/' + dom] || null; return h && NOT_KEPT.has(h.k) ? null : h; }
export function dateOf(day, year0 = 1812) {
  const d0 = (day - 1);
  const year = year0 + Math.floor(d0 / 365);
  let doy = d0 % 365;
  const ml = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let mo = 0; while (doy >= ml[mo]) { doy -= ml[mo]; mo++; }
  const text = `${WEEK[d0 % 7]}, ${doy + 1} ${MONTHS[mo]} ${year}`, holiday = holidayOn(mo + 1, doy + 1);
  const season = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][mo];
  return { season, short: `${WEEK[d0 % 7].slice(0, 3)} ${doy + 1} ${MONTHS[mo]}`, year, month: MONTHS[mo], dom: doy + 1, weekday: WEEK[d0 % 7], text, holiday, full: holiday ? `${text} \u00b7 ${holiday.name}` : text };
}

export const fmtNum = n => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1) + 'm' : Math.abs(n) >= 1e4 ? Math.round(n / 1e3) + 'k' : Math.round(n).toLocaleString('en-US'));
export const pct = v => Math.round(v) + '%';

// DOM helpers (all text goes in through textContent)
export const $ = (sel, root = document) => root.querySelector(sel);
export function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) { if (k == null || k === false) continue; e.append(k instanceof Node ? k : document.createTextNode(String(k))); }
  return e;
}
export function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }

// Event bus
const handlers = new Map();
export const bus = {
  on(ev, fn) { if (!handlers.has(ev)) handlers.set(ev, new Set()); handlers.get(ev).add(fn); return () => handlers.get(ev).delete(fn); },
  emit(ev, ...a) { const h = handlers.get(ev); if (h) for (const fn of [...h]) { try { fn(...a); } catch (e) { console.error(ev, e); } } },
};

export function hexToRgb(h) { return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }
export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return (Math.round(lerp(A[0], B[0], t) * 255) << 16) | (Math.round(lerp(A[1], B[1], t) * 255) << 8) | Math.round(lerp(A[2], B[2], t) * 255);
}
export const firstName = n => (n || '').split(' ')[0];
// a surname: the last word, with any particle that belongs to it (van den Dekker, de la Cruz), never a middle initial
const PARTICLE = /^(van|von|de|den|der|del|della|di|da|du|la|le|ter|ten|st\.?|mac|bin|ibn|al)$/i;
export const lastName = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); if (p.length < 2) return p[0] || ''; let i = p.length - 1; while (i > 1 && PARTICLE.test(p[i - 1])) i--; return p.slice(i).join(' '); };
export const shuffle = (arr, r = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// lower-case only the first letter, so names inside a sentence keep their capitals
export const lc1 = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : '');

// the war has a name of its own, from the realm it is fought with and where: never from the weather
const FOE = { reach: 'the Reach', marches: 'the Marches', horn: 'the Horn', pale: 'the Pale', rift: 'the Rift', isles: 'the Isles' };
export const foeName = (W) => FOE[W?.foe] || (W?.foe ? 'the ' + String(W.foe).charAt(0).toUpperCase() + String(W.foe).slice(1) : 'the Reach');
export const warName = (W) => `the war with ${foeName(W)}`;
