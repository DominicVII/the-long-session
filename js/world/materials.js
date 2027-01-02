// Procedural textures and the material library. Every texture is generated on a canvas at load:
// nothing is fetched. UVs in the world are in meters; each material carries userData.uv (meters per tile).
import * as THREE from 'three';
import { makeNoise, rng, clamp, lerp } from '../util.js';
import { realism, WET_COMMON, WET_REFLECT, WATER_LIGHT, WEATHER_SURFACE, bindRealism } from './realism.js';
import { aaaUniforms } from '../render/aaa.js';

const N = makeNoise(7);
export const weather = { uWet: { value: 0 }, uTime: { value: 0 }, uSnow: { value: 0 }, uRain: { value: 0 }, uWind: { value: 0.4 }, uNight: { value: 0 } };

function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }

// Build color (+ optional height -> normal, + roughness) from a per-pixel function.
// fn(u, v, out) writes out.r,g,b (0..1), out.h (height 0..1), out.ro (roughness 0..1)
function gen(size, fn, { normal = 0, rough = false, aniso = 8 } = {}) {
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  const H = normal ? new Float32Array(size * size) : null;
  const RO = rough ? new Uint8ClampedArray(size * size) : null;
  const o = { r: 0, g: 0, b: 0, h: 0, ro: 0.5 };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    o.h = 0; o.ro = 0.5;
    fn(x / size, y / size, o, x, y);
    const i = (y * size + x) * 4;
    d[i] = clamp(o.r, 0, 1) * 255; d[i + 1] = clamp(o.g, 0, 1) * 255; d[i + 2] = clamp(o.b, 0, 1) * 255; d[i + 3] = 255;
    if (H) H[y * size + x] = o.h;
    if (RO) RO[y * size + x] = clamp(o.ro, 0, 1) * 255;
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  setup(map, aniso);
  const out = { map };
  if (H) {
    const nc = canvas(size), nctx = nc.getContext('2d'), ni = nctx.createImageData(size, size), nd = ni.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const l = H[y * size + ((x - 1 + size) % size)], r = H[y * size + ((x + 1) % size)];
      const u = H[((y - 1 + size) % size) * size + x], dn = H[((y + 1) % size) * size + x];
      let nx = (l - r) * normal, ny = (u - dn) * normal, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      nd[i] = (nx * 0.5 + 0.5) * 255; nd[i + 1] = (ny * 0.5 + 0.5) * 255; nd[i + 2] = (nz * 0.5 + 0.5) * 255; nd[i + 3] = 255;
    }
    nctx.putImageData(ni, 0, 0);
    out.normalMap = new THREE.CanvasTexture(nc); setup(out.normalMap, aniso);
  }
  if (RO) {
    const rc = canvas(size), rctx = rc.getContext('2d'), ri = rctx.createImageData(size, size), rd = ri.data;
    for (let i = 0; i < size * size; i++) { rd[i * 4] = 0; rd[i * 4 + 1] = RO[i]; rd[i * 4 + 2] = 0; rd[i * 4 + 3] = 255; }
    rctx.putImageData(ri, 0, 0);
    out.roughnessMap = new THREE.CanvasTexture(rc); setup(out.roughnessMap, aniso);
  }
  return out;
}
function setup(t, aniso) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }

const fract = x => x - Math.floor(x);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// distance to tile grid lines in [0..0.5]
const gridDist = (u, n) => { const f = fract(u * n); return Math.min(f, 1 - f) / n; };

function veins(u, v, P, k = 1) {
  const w = N.tile(u * P, v * P, P, 4);
  const w2 = N.tile(u * P * 2 + 5.3, v * P * 2 + 1.7, P * 2, 3);
  const s = Math.sin((u * 2 + v * 3 + w * 3.2 * k + w2 * 0.9) * Math.PI * 2);
  return Math.pow(1 - Math.abs(s), 9);
}

const T = {};
const TEX = {
  // 2 m of polished marble flooring: 2x2 tiles of 1 m
  marbleFloor: () => gen(512, (u, v, o) => {
    const vein = veins(u, v, 4) * 0.55 + veins(u + 0.37, v * 1.3, 4, 1.6) * 0.3;
    const cloud = N.tile(u * 8, v * 8, 8, 4);
    const g = gridDist(u, 2) + 0, g2 = gridDist(v, 2);
    const joint = 1 - sstep(0.0, 0.0035, Math.min(g, g2));
    const tileId = (Math.floor(u * 2) + Math.floor(v * 2) * 2);
    const tint = [0, 0.012, -0.01, 0.006][tileId];
    const base = 0.9 + cloud * 0.07 + tint - vein * 0.35;
    o.r = base * 0.985 - joint * 0.35; o.g = base * 0.975 - joint * 0.35; o.b = base * 0.955 - joint * 0.33;
    o.h = 1 - joint; o.ro = 0.12 + cloud * 0.08 + joint * 0.6;
  }, { normal: 2.5, rough: true }),
  // 4 m checkerboard: cream and dark green-black marble, 1 m squares set on the diagonal look
  marbleChecker: () => gen(512, (u, v, o) => {
    const a = Math.floor(u * 4), b = Math.floor(v * 4);
    const dark = (a + b) % 2 === 1;
    const vein = veins(u, v, 4) * 0.5 + veins(u * 1.7 + 0.2, v, 4, 2) * 0.3;
    const cloud = N.tile(u * 16, v * 16, 16, 3);
    const joint = 1 - sstep(0, 0.0025, Math.min(gridDist(u, 4), gridDist(v, 4)));
    if (dark) { const l = 0.07 + cloud * 0.05 + vein * 0.28; o.r = l * 0.9; o.g = l * 1.05; o.b = l * 0.98; }
    else { const l = 0.88 + cloud * 0.06 - vein * 0.3; o.r = l; o.g = l * 0.97; o.b = l * 0.92; }
    o.r -= joint * 0.25; o.g -= joint * 0.25; o.b -= joint * 0.25;
    o.h = 1 - joint; o.ro = (dark ? 0.1 : 0.14) + cloud * 0.06 + joint * 0.5;
  }, { normal: 2, rough: true }),
  // 3.2 x 3.2 m ashlar: blocks 1.6 x 0.8
  ashlar: () => gen(512, (u, v, o) => {
    const rows = 4, row = Math.floor(v * rows), off = (row % 2) * 0.5;
    const uu = u * 2 + off, cols = 2;
    const gx = Math.min(fract(uu), 1 - fract(uu)) / cols * 2, gy = gridDist(v, rows);
    const m = Math.min(gx * 0.5, gy);
    const joint = 1 - sstep(0.002, 0.006, m);
    const id = Math.floor(uu) * 7 + row * 13;
    const tint = (rng(id)() - 0.5) * 0.06;
    const grain = N.tile(u * 32, v * 32, 32, 4);
    const l = 0.8 + tint + grain * 0.12;
    o.r = l * 0.97 - joint * 0.25; o.g = l * 0.93 - joint * 0.25; o.b = l * 0.86 - joint * 0.25;
    o.h = (1 - joint) * (0.8 + grain * 0.2); o.ro = 0.78 + grain * 0.15;
  }, { normal: 3, rough: true }),
  plaster: () => gen(256, (u, v, o) => {
    const n = N.tile(u * 16, v * 16, 16, 5);
    const l = 0.93 + n * 0.05; o.r = l; o.g = l; o.b = l; o.h = n; o.ro = 0.86;
  }, { normal: 0.6, rough: false }),
  // 2.4 m of wall paneling
  woodPanel: () => gen(512, (u, v, o) => {
    const pu = fract(u * 3), pv = fract(v * 2);
    const edge = Math.min(pu, 1 - pu, pv * 1.5, (1 - pv) * 1.5);
    const bevel = sstep(0.02, 0.07, edge);
    const grain = N.tile(u * 6, v * 40, 6, 4) * 0.6 + Math.sin((v * 90 + N.tile(u * 4, v * 4, 4, 2) * 9) * 1.0) * 0.08;
    const l = 0.33 + grain * 0.14 + (1 - bevel) * -0.05;
    o.r = l * 1.0; o.g = l * 0.62; o.b = l * 0.36;
    o.h = 0.5 + bevel * 0.5; o.ro = 0.42 + grain * 0.1;
  }, { normal: 3, rough: true }),
  woodFloor: () => gen(512, (u, v, o) => {
    const planks = 8, row = Math.floor(v * planks); const off = rng(row * 31)();
    const uu = fract(u * 2 + off);
    const joint = 1 - sstep(0, 0.004, Math.min(gridDist(v, planks), Math.min(uu, 1 - uu) / 2));
    const grain = N.tile(u * 30, v * 4, 30, 4);
    const tone = (rng(row * 7 + Math.floor(u * 2 + off))() - 0.5) * 0.08;
    const l = 0.42 + grain * 0.12 + tone;
    o.r = l * 0.95 - joint * 0.2; o.g = l * 0.66 - joint * 0.2; o.b = l * 0.42 - joint * 0.2;
    o.h = 1 - joint; o.ro = 0.35 + grain * 0.15;
  }, { normal: 2, rough: true }),
  // Deep blue carpet with a small gold star motif (House), 1 m repeat
  carpetBlue: () => gen(256, (u, v, o) => {
    const fib = N.tile(u * 64, v * 64, 64, 2);
    const cu = fract(u * 4) - 0.5, cv = fract(v * 4) - 0.5;
    const ang = Math.atan2(cv, cu), rad = Math.hypot(cu, cv);
    const star = rad < 0.11 * (0.62 + 0.38 * Math.cos(ang * 5)) ? 1 : 0;
    const border = (Math.abs(cu) > 0.47 || Math.abs(cv) > 0.47) ? 0.6 : 0;
    o.r = lerp(0.07, 0.62, star) + border * 0.1 + fib * 0.03; o.g = lerp(0.09, 0.48, star) + border * 0.08 + fib * 0.03; o.b = lerp(0.24, 0.2, star) + fib * 0.04;
    o.h = fib; o.ro = 0.95;
  }, { normal: 1.2 }),
  carpetRed: () => gen(256, (u, v, o) => {
    const fib = N.tile(u * 64, v * 64, 64, 2);
    const d = Math.abs(fract((u + v) * 4) - 0.5) < 0.04 || Math.abs(fract((u - v) * 4) - 0.5) < 0.04;
    o.r = (d ? 0.5 : 0.36) + fib * 0.04; o.g = (d ? 0.3 : 0.06) + fib * 0.02; o.b = (d ? 0.12 : 0.07) + fib * 0.02;
    o.h = fib; o.ro = 0.95;
  }, { normal: 1.2 }),
  carpetGreen: () => gen(256, (u, v, o) => {
    const fib = N.tile(u * 64, v * 64, 64, 2);
    o.r = 0.09 + fib * 0.03; o.g = 0.2 + fib * 0.04; o.b = 0.14 + fib * 0.03; o.h = fib; o.ro = 0.95;
  }, { normal: 1.2 }),
  // 6 m of large stone pavers for the plaza
  pavers: () => gen(512, (u, v, o) => {
    const n = 4; const joint = 1 - sstep(0.0015, 0.005, Math.min(gridDist(u, n), gridDist(v, n)));
    const id = Math.floor(u * n) * 17 + Math.floor(v * n) * 3;
    const tint = (rng(id)() - 0.5) * 0.07;
    const g = N.tile(u * 48, v * 48, 48, 4), stain = N.tile(u * 6, v * 6, 6, 3);
    const l = 0.62 + tint + g * 0.1 - stain * 0.08;
    o.r = l * 0.98 - joint * 0.3; o.g = l * 0.95 - joint * 0.3; o.b = l * 0.9 - joint * 0.3;
    o.h = (1 - joint) * 0.9 + g * 0.1; o.ro = 0.72 + g * 0.2 - stain * 0.1;
  }, { normal: 3, rough: true }),
  asphalt: () => gen(512, (u, v, o) => {
    const g = N.tile(u * 96, v * 96, 96, 3), p = N.tile(u * 8, v * 8, 8, 4);
    const speck = g > 0.72 ? 0.08 : 0;
    const l = 0.16 + g * 0.05 + speck - p * 0.04;
    o.r = l; o.g = l; o.b = l * 1.04; o.h = g; o.ro = 0.88 - p * 0.15;
  }, { normal: 1.5, rough: true }),
  concrete: () => gen(256, (u, v, o) => {
    const g = N.tile(u * 32, v * 32, 32, 4), slab = 1 - sstep(0.001, 0.006, Math.min(gridDist(u, 2), gridDist(v, 2)));
    const l = 0.6 + g * 0.08 - slab * 0.2; o.r = l; o.g = l * 0.98; o.b = l * 0.95; o.h = 1 - slab; o.ro = 0.85;
  }, { normal: 1.5 }),
  grass: () => gen(256, (u, v, o) => {
    const g = N.tile(u * 40, v * 40, 40, 4), c = N.tile(u * 5, v * 5, 5, 3), b = N.tile(u * 128, v * 30, 128, 2);
    o.r = 0.2 + g * 0.08 + c * 0.06; o.g = 0.29 + g * 0.1 + b * 0.05; o.b = 0.12 + g * 0.04;   // olive turf, not paint
    o.h = b; o.ro = 0.92;
  }, { normal: 1.0 }),
  copper: () => gen(256, (u, v, o) => {
    const g = N.tile(u * 12, v * 12, 12, 5), s = N.tile(u * 3, v * 3, 3, 3);
    const seam = 1 - sstep(0, 0.01, gridDist(u, 8));
    o.r = 0.33 + g * 0.1 - s * 0.05 - seam * 0.05; o.g = 0.55 + g * 0.12 - seam * 0.06; o.b = 0.48 + g * 0.1 - seam * 0.05;
    o.h = 1 - seam; o.ro = 0.6 + g * 0.2;
  }, { normal: 2 }),
  // Dome interior coffers: 8 x 8 squares
  coffer: () => gen(512, (u, v, o) => {
    const fu = fract(u * 8), fv = fract(v * 8);
    const e = Math.min(fu, 1 - fu, fv, 1 - fv);
    const step1 = sstep(0.06, 0.08, e), step2 = sstep(0.14, 0.16, e), rosette = Math.hypot(fu - 0.5, fv - 0.5) < 0.09 ? 1 : 0;
    const l = 0.86 - step1 * 0.08 - step2 * 0.1 + rosette * 0.1;
    o.r = l * 1.0 + rosette * 0.1; o.g = l * 0.96 + rosette * 0.05; o.b = l * 0.88 - rosette * 0.1;
    o.h = 1 - step1 * 0.4 - step2 * 0.4 + rosette * 0.3; o.ro = 0.7 - rosette * 0.35;
  }, { normal: 4, rough: true }),
  brick: () => gen(256, (u, v, o) => {
    const rows = 8, row = Math.floor(v * rows), uu = u * 4 + (row % 2) * 0.5;
    const m = Math.min(Math.min(fract(uu), 1 - fract(uu)) / 4, gridDist(v, rows));
    const joint = 1 - sstep(0.002, 0.005, m);
    const t = (rng(Math.floor(uu) * 13 + row * 29)() - 0.5) * 0.12, g = N.tile(u * 32, v * 32, 32, 3);
    o.r = joint ? 0.62 : 0.48 + t + g * 0.06; o.g = joint ? 0.6 : 0.2 + t * 0.6 + g * 0.03; o.b = joint ? 0.56 : 0.14 + g * 0.02;
    o.h = 1 - joint; o.ro = 0.85;
  }, { normal: 2.5 }),
  // City facade: 4 floors x 4 bays, 12 m x 14 m per tile
  facade: () => gen(512, (u, v, o) => {
    const bu = fract(u * 4), bv = fract(v * 4);
    const win = bu > 0.25 && bu < 0.75 && bv > 0.22 && bv < 0.8;
    const frame = bu > 0.22 && bu < 0.78 && bv > 0.19 && bv < 0.83 && !win;
    const g = N.tile(u * 24, v * 24, 24, 3);
    if (win) { const refl = 0.12 + (1 - bv) * 0.18 + N.tile(u * 4, v * 4, 4, 2) * 0.06; o.r = refl * 0.8; o.g = refl * 0.9; o.b = refl * 1.05; o.ro = 0.06; o.h = 0.2; }
    else if (frame) { o.r = 0.88; o.g = 0.86; o.b = 0.8; o.ro = 0.6; o.h = 0.7; }
    else { const l = 0.72 + g * 0.08; o.r = l * 0.95; o.g = l * 0.88; o.b = l * 0.78; o.ro = 0.85; o.h = 1; }
  }, { normal: 3, rough: true }),
  leather: () => gen(128, (u, v, o) => {
    const g = N.tile(u * 24, v * 24, 24, 4);
    o.r = 0.3 + g * 0.06; o.g = 0.1 + g * 0.03; o.b = 0.07; o.h = g; o.ro = 0.45 + g * 0.2;
  }, { normal: 1.5 }),
  // 1.1 m Versailles parquet: a square of oak with a framed border and an interlaced diagonal lattice inside
  parquetV: () => gen(512, (u, v, o) => {
    const b = 0.085, inB = u > b && u < 1 - b && v > b && v < 1 - b;
    const grainAlong = (t, k) => N.tile(t * 6 + k, k * 3, 6, 3) * 0.6 + Math.sin(t * 180 + N.tile(t * 4, k, 4, 2) * 8) * 0.04;
    let tone, h = 1, gr;
    if (!inB) { const horiz = Math.min(v, 1 - v) < Math.min(u, 1 - u); gr = horiz ? grainAlong(u, v * 7) : grainAlong(v, u * 7); tone = 0.62; const bead = Math.min(Math.abs(u - b), Math.abs(v - b), Math.abs(u - 1 + b), Math.abs(v - 1 + b)); if (bead < 0.004) h = 0; }
    else {
      const P = 3, a1 = fract((u + v) * P / 2), a2 = fract((u - v) * P / 2 + 10), w = 0.11;
      const s1 = Math.min(a1, 1 - a1) < w, s2 = Math.min(a2, 1 - a2) < w;
      const over = s1 && s2 ? ((Math.floor((u + v) * P / 2 + 0.5) + Math.floor((u - v) * P / 2 + 10.5)) % 2 === 0) : s1;
      if (s1 || s2) { gr = over ? grainAlong(u + v, u - v) : grainAlong(u - v, u + v); tone = over ? 0.66 : 0.6; const edge = Math.min(Math.abs(Math.min(a1, 1 - a1) - w), Math.abs(Math.min(a2, 1 - a2) - w)); if (edge < 0.006) h = 0.2; }
      else { gr = grainAlong(u * 0.7, v * 0.7 + 3); tone = 0.54; }
    }
    const l = tone + gr * 0.1; o.r = l * 0.95; o.g = l * 0.68; o.b = l * 0.4; o.h = h; o.ro = 0.32 + gr * 0.1 + (1 - h) * 0.4;
  }, { normal: 2, rough: true }),
  // 0.7 m of silk damask, woven in one colour: a pale field and a lustrous ogee pattern (tinted by the material)
  damask: () => gen(256, (u, v, o) => {
    const cu = fract(u * 2 + (Math.floor(v * 2) % 2) * 0.5) - 0.5, cv = fract(v * 2) - 0.5;
    const ogee = Math.abs(cu) * 1.6 + Math.pow(Math.abs(cv), 1.3) * 1.3 - 0.35 * Math.cos(cv * Math.PI * 2) * 0.2;
    const leaf = Math.abs(Math.sin(Math.atan2(cv, cu) * 4)) * 0.18;
    const m = ogee + leaf < 0.48 && ogee + leaf > 0.12 ? 1 : 0;
    const weave = N.tile(u * 96, v * 96, 96, 2) * 0.05;
    const l = m ? 0.98 : 0.8; o.r = l + weave; o.g = l + weave; o.b = l + weave; o.h = m * 0.6 + weave; o.ro = m ? 0.38 : 0.72;
  }, { normal: 1.2, rough: true }),
  field: () => gen(256, (u, v, o) => {
    const rows = Math.sin(u * Math.PI * 2 * 24) * 0.5 + 0.5, g = N.tile(u * 30, v * 30, 30, 4), c = N.tile(u * 4, v * 4, 4, 3);
    o.r = 0.42 + g * 0.1 + c * 0.1 - rows * 0.06; o.g = 0.38 + g * 0.12 - rows * 0.05; o.b = 0.16 + g * 0.04; o.h = rows * 0.5 + g * 0.5; o.ro = 0.95;
  }, { normal: 1.5 }),
};

export function tex(name) {
  if (T[name]) return T[name];
  try {
    if (!Object.prototype.hasOwnProperty.call(TEX, name)) throw new Error('unknown texture');
    return (T[name] = TEX[name]());
  } catch (e) {
    console.warn('texture fallback', name, e?.message || e);
    const c = document.createElement('canvas'); c.width = c.height = 4;
    const g = c.getContext('2d'); g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, 4, 4);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    return (T[name] = { map, normalMap: null, roughnessMap: null });
  }
}
export const TEX_NAMES = Object.keys(TEX);

// Make an outdoor material respond to rain: darker, glossier, puddles in hollows.
// weather: ground surfaces that hold puddles also mirror the sky of the hour, the sun and the street lamps; every
// outdoor surface gets ground-contact weathering ('wall': damp/moss/soot at the foot, 'ground': that plus street wear).
export function weatherable(mat, puddles = true, macro = null, surf = null) {
  const v3 = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = weather.uWet; sh.uniforms.uWTime = weather.uTime;
    if (puddles || surf) bindRealism(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;\n{ vec3 wn0 = objectNormal;\n#ifdef USE_INSTANCING\n  wn0 = mat3(instanceMatrix) * wn0;\n#endif\n  vWN = normalize(mat3(modelMatrix) * wn0); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uWet; uniform float uWTime; varying vec3 vWPos; varying vec3 vWN;
      ${puddles || surf ? WET_COMMON : ''}
      float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float wn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float pud = ${puddles ? 'smoothstep(0.55, 0.7, wn(vWPos.xz*0.35) * 0.7 + wn(vWPos.xz*1.3) * 0.3)' : '0.0'};
      float up = 1.0; // horizontal-ness approximated by caller: walls get less
      float wetK = uWet * mix(0.55, 1.0, pud);
      roughnessFactor = mix(roughnessFactor, 0.06, wetK * 0.85);
      diffuseColor.rgb *= mix(1.0, 0.62, wetK);
      ${macro ? `{ float mac = wn(vWPos.xz*0.043+3.7)*0.55 + wn(vWPos.xz*0.0113+9.1)*0.45; float fine = wn(vWPos.xz*0.31);
        diffuseColor.rgb *= mix(${v3(macro[0])}, ${v3(macro[1])}, smoothstep(0.2, 0.8, mac)) * mix(0.94, 1.05, fine); }` : ''}
      ${surf ? WEATHER_SURFACE(surf === 'ground') : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      ${puddles ? WET_REFLECT : ''}`);
  };
  mat.customProgramCacheKey = () => 'wet2' + (puddles ? 1 : 0) + (surf || '') + (macro ? JSON.stringify(macro) : '');
  return mat;
}

// Open water: wind ripples in several directions, a slow current, silt in the colour, and rain rings when it pours.
// The waves live in the normal only (the surface stays flat for the physics); they fade with distance so the far
// water reads as a calm sheet with the sky in it, the near water as moving and broken.
function addFoliageSway(mat, amp = 0.035) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uFTime = weather.uTime;
    sh.uniforms.uFWind = weather.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFTime; uniform float uFWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec4 fwp = modelMatrix * vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            fwp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          #endif
          float fh = clamp(transformed.y * 0.8, 0.0, 1.0);
          float fw = sin(uFTime * 2.1 + fwp.x * 0.7 + fwp.z * 0.55) * (0.35 + uFWind * 0.85) * ${amp.toFixed(4)} * fh;
          transformed.x += fw;
          transformed.z += fw * 0.65;
        }`);
  };
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : mat.name || 'fol') + ':sway' + amp;
  return mat;
}

export function waterMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x2a3d36, roughness: 0.06, metalness: 0.0, ior: 1.333, specularIntensity: 1, envMapIntensity: 1.0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWTime = weather.uTime; sh.uniforms.uRain = weather.uRain; sh.uniforms.uWWind = weather.uWind; sh.uniforms.uWaterDetail = aaaUniforms.uWaterDetail; bindRealism(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uWTime; uniform float uRain; uniform float uWWind; uniform float uWaterDetail; varying vec3 vWPos; vec3 _wNormW;
      ${WET_COMMON}
      float wh2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float wn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(wh2(i),wh2(i+vec2(1,0)),f.x), mix(wh2(i+vec2(0,1)),wh2(i+vec2(1,1)),f.x), f.y); }
      float fbm2(vec2 p){ return wn2(p)*0.5 + wn2(p*2.03+7.1)*0.3 + wn2(p*4.1+3.3)*0.2; }
      vec2 waveGrad(vec2 p, float t, float amp){
        vec2 g = vec2(0.0);
        #define WV(dx,dz,f,s,a) { vec2 d = normalize(vec2(dx,dz)); float ph = dot(d,p)*f + t*s; g += (a)*f*cos(ph)*d; }
        WV(1.0,0.3,1.1,1.5,0.045*amp) WV(-0.4,1.0,1.9,2.1,0.03*amp) WV(0.7,-0.8,3.3,2.9,0.016*amp) WV(-1.0,-0.2,5.1,3.8,0.01*amp) WV(0.2,1.0,8.3,5.0,0.006*amp) WV(0.9,0.6,13.0,6.5,0.004*amp)
        vec2 q = p*0.8 + vec2(0.0, -t*0.45); float e = 0.07, n0 = fbm2(q);
        g += vec2(fbm2(q+vec2(e,0.0))-n0, fbm2(q+vec2(0.0,e))-n0) / e * 0.09 * (0.6 + amp*0.4);
        return g;
      }
      vec2 rainRings(vec2 p, float t){
        vec2 acc = vec2(0.0);
        for (int k = 0; k < 3; k++) {
          float fk = float(k);
          vec2 q = p * (2.2 + fk*0.9) + fk*17.3; vec2 i = floor(q), f = fract(q) - 0.5;
          float h = wh2(i + fk*3.7); vec2 c = (vec2(wh2(i+3.1), wh2(i+7.7)) - 0.5) * 0.5;
          vec2 d = f - c; float r = length(d); float ph = fract(t*(0.7+h*0.5) + h);
          float R = ph * 0.42; float w = sin((r-R)*55.0) * exp(-abs(r-R)*30.0) * (1.0-ph) * (1.0-ph);
          acc += d / (r + 1e-3) * w;
        }
        return acc;
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float silt = fbm2(vWPos.xz*0.035 + vec2(0.0, -uWTime*0.02)); diffuseColor.rgb *= mix(vec3(0.78,0.86,0.84), vec3(1.18,1.1,0.92), silt); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float dist = length(vWPos - cameraPosition); float fade = 1.0 / (1.0 + dist*0.025);
          vec2 g = waveGrad(vWPos.xz, uWTime, 0.6 + uWWind*1.2) * (0.35 + 0.65*fade);
          g += rainRings(vWPos.xz, uWTime) * 0.22 * uRain * fade;
          vec3 nW = normalize(vec3(-g.x, 1.0, -g.y)); _wNormW = nW;
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.16, clamp(length(vWPos - cameraPosition)/400.0, 0.0, 1.0)) + uRain*0.05;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      ${WATER_LIGHT}
      {
        vec3 wV = normalize(cameraPosition - vWPos);
        vec3 wN = uWaterDetail > 0.5 ? normalize(_wNormW) : vec3(0.0, 1.0, 0.0);
        float wNdotV = clamp(dot(wN, wV), 0.0, 1.0);
        float wOm = 1.0 - wNdotV; float wOm2 = wOm * wOm;
        float wFres = 0.02 + 0.98 * wOm2 * wOm2 * wOm;
        vec3 wRef = reflect(-wV, wN);
        vec3 wSkyRef = mix(uRHor, uRZen, sqrt(clamp(wRef.y, 0.0, 1.0)));
        reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, wSkyRef * (0.52 + 0.65 * wFres), wFres * (uWaterDetail > 0.5 ? 0.72 : 0.55));
        if (uWaterDetail > 0.5 && uRIndoor < 0.5) {
          vec3 wH = normalize(uRSunDir + wV);
          float ndh = max(dot(wN, wH), 0.0);
          if (ndh > 0.65) {
            float glint = (pow(ndh, 420.0) * 3.8 + pow(ndh, 48.0) * 0.22) * (1.0 - uRCloud * 0.85) * uRSunUp * (1.0 - uRNight);
            reflectedLight.directSpecular += uRSunCol * glint;
          }
        }
      }`);
  };
  m.customProgramCacheKey = () => 'water4';
  m.userData.uv = 1; m.name = 'water';
  return m;
}

// Mullioned sash windows: painted frames, dark glass that reflects outside and glows from inside.
function windowMaterial() {
  const S = 256, c = canvas(S), e = canvas(S), r = canvas(S), x = c.getContext('2d'), ex = e.getContext('2d'), rx = r.getContext('2d');
  { const gg = x.createLinearGradient(0, 0, 0, S); gg.addColorStop(0, '#3a4a58'); gg.addColorStop(0.55, '#1f2a33'); gg.addColorStop(1, '#151b21'); x.fillStyle = gg; x.fillRect(0, 0, S, S); }
  const g = ex.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#b4bec8'); g.addColorStop(1, '#7c8690'); ex.fillStyle = g; ex.fillRect(0, 0, S, S);
  // a sheen across the panes: the sky caught at a slant, brighter in two diagonal streaks, as old crown glass does
  for (const [o, w, a] of [[0.18, 0.16, 0.22], [0.52, 0.07, 0.14]]) { for (const cx of [x, ex]) { cx.save(); cx.globalAlpha = a; cx.fillStyle = '#ffffff'; cx.beginPath(); cx.moveTo(S * o, 0); cx.lineTo(S * (o + w), 0); cx.lineTo(S * (o + w - 0.35), S); cx.lineTo(S * (o - 0.35), S); cx.fill(); cx.restore(); } }
  rx.fillStyle = 'rgb(0,10,0)'; rx.fillRect(0, 0, S, S);
  const bar = (px, py, w, h) => { x.fillStyle = '#e9e4da'; x.fillRect(px, py, w, h); ex.fillStyle = '#000'; ex.fillRect(px, py, w, h); rx.fillStyle = 'rgb(0,150,0)'; rx.fillRect(px, py, w, h); };
  const f = 10, m = 6;
  bar(0, 0, S, f); bar(0, S - f, S, f); bar(0, 0, f, S); bar(S - f, 0, f, S);
  bar(S / 2 - m / 2, 0, m, S); bar(0, S / 3 - m / 2, S, m); bar(0, 2 * S / 3 - m / 2, S, m);
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; setup(t, 8); return t; };
  const mat = new THREE.MeshStandardMaterial({ map: mk(c, true), emissiveMap: mk(e, true), roughnessMap: mk(r, false), color: 0xffffff, roughness: 1, metalness: 0.0, emissive: 0xcfe0ff, emissiveIntensity: 1, envMapIntensity: 1.6 });
  mat.userData.uv = 1.1; mat.name = 'window';
  return mat;
}

// The walls of the city's office blocks. The windows are not painted on: every bay above the shops has an opening
// set 20 cm back in the wall, seen in true perspective (its reveals show on the side away from you), a stone sill
// and a lintel with a keystone, a painted sash frame with glazing bars, and behind the glass a room of its own, with
// a floor, a ceiling, side walls and a back wall, blinds or curtains, lit at night in some and dark in others.
// The geometry carries the bay grid in its texture coordinates (bays snapped to fit each face exactly), so a
// window never runs off a corner.
export function officeMaterial(name, texName, tile, color, frame, stone) {
  const m = std(name, { color, roughness: 0.95 }, texName, tile);
  const c3 = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`; };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = weather.uWet; sh.uniforms.uNight = weather.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOW; varying vec3 vON; varying vec2 vOU;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvOW = (modelMatrix * vec4(transformed,1.0)).xyz; vON = normalize(mat3(modelMatrix) * objectNormal); vOU = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uWet; uniform float uNight; varying vec3 vOW; varying vec3 vON; varying vec2 vOU;
      float oh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float box2(vec2 q, vec2 a, vec2 b){ return step(a.x,q.x)*step(q.x,b.x)*step(a.y,q.y)*step(q.y,b.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 oN = normalize(vON), oT = vec3(oN.z, 0.0, -oN.x);
      float oAx = vOU.x * ${tile.toFixed(3)}, oY = vOW.y;
      float oZone = step(7.0, oY) * step(abs(oN.y), 0.5);
      vec2 oCell = vec2(floor(oAx / 3.2), floor((oY - 7.0) / 3.5));
      vec2 q = vec2(fract(oAx / 3.2) * 3.2, fract((oY - 7.0) / 3.5) * 3.5);
      float oSeed = oh(floor(vOW.xz / 23.0) + oN.xz * 7.0);                      // one face of one building
      float oPx = max(fwidth(oAx), fwidth(oY));                                    // metres per pixel: thin bars fade with distance
      vec2 wa = vec2(0.8, 0.9), wb = vec2(2.4, 2.8);
      float oWin = oZone * box2(q, wa, wb);
      float oSill = oZone * box2(q, vec2(0.66, 0.74), vec2(2.54, 0.9)), oLint = oZone * box2(q, vec2(0.68, 2.8), vec2(2.52, 3.06)), oKey = oLint * box2(q, vec2(1.44, 2.78), vec2(1.76, 3.1));
      float oShade = oZone * box2(q, vec2(0.7, 0.5), vec2(2.5, 0.74)) * smoothstep(0.5, 0.74, q.y);   // the sill's shadow on the wall
      vec3 oStone = ${c3(stone)} * (0.9 + 0.1 * oh(oCell * 1.7));
      vec3 oCol = diffuseColor.rgb * (1.0 - oShade * 0.3);
      oCol = mix(oCol, oStone, max(oSill, oLint)); oCol = mix(oCol, oStone * 1.06, oKey);
      oCol *= 1.0 + oSill * step(0.86, q.y) * 0.12 - oLint * step(q.y, 2.86) * 0.25;
      float oRough = -1.0, oMetal = -1.0; vec3 oEm = vec3(0.0);
      if (oWin > 0.5) {
        vec3 V = normalize(cameraPosition - vOW); float vz = max(dot(V, oN), 0.06); vec2 vt = vec2(dot(V, oT), V.y);
        vec2 g = q - vt / vz * 0.2;                                                // where the eye ray meets the sash, 20 cm in
        if (box2(g, wa, wb) < 0.5) {
          float lit = g.y < wa.y ? 0.95 : (g.y > wb.y ? 0.45 : 0.68);              // sill reveal catches the sky, the head is in shade
          oCol = diffuseColor.rgb * lit * 0.85;
        } else {
          vec2 wm = g - wa, ws = wb - wa; float fr = max(0.06, oPx * 0.8), bar = max(0.022, oPx * 0.6) * step(oPx, 0.08);
          float meet = ws.y * 0.54, shp = step(oPx, 0.08);
          float sash = step(wm.x, fr) + step(ws.x - fr, wm.x) + step(wm.y, fr) + step(ws.y - fr, wm.y) + step(abs(wm.y - meet), fr * 0.7)
                     + shp * (step(abs(wm.x - ws.x * 0.5), bar) + step(abs(wm.y - meet * 0.5), bar) + step(abs(wm.y - (meet + ws.y) * 0.5), bar));
          if (sash > 0.5) { oCol = ${c3(frame)} * (0.85 + 0.15 * step(wm.y, meet)); oRough = 0.55; oMetal = 0.0; }
          else {
            // the room: a box 3.2 wide, 3.5 high, 4.5 deep behind the glass
            vec3 p0 = vec3(g.x, g.y, 0.0), d = normalize(vec3(-vt.x, -vt.y, vz));
            float tx = d.x > 0.0 ? (3.2 - p0.x) / d.x : -p0.x / min(d.x, -1e-4);
            float ty = d.y > 0.0 ? (3.5 - p0.y) / d.y : -p0.y / min(d.y, -1e-4);
            float tz = 4.5 / d.z, t = min(tx, min(ty, tz)); vec3 h = p0 + d * t;
            float r1 = oh(oCell + oSeed * 13.0), r2 = oh(oCell * 2.3 + 5.1 + oSeed), r3 = oh(oCell * 0.7 + 9.7);
            vec3 wall = mix(vec3(0.62, 0.58, 0.5), vec3(0.5, 0.56, 0.6), r1) * (0.8 + 0.4 * r2);
            vec3 rc = t == tz ? wall * (1.0 - 0.35 * step(h.y, 0.9) * box2(h.xy, vec2(0.6, 0.0), vec2(2.6, 0.9)))      // a desk against the back wall
                    : t == ty ? (d.y > 0.0 ? vec3(0.82, 0.8, 0.76) : vec3(0.28, 0.2, 0.14) * (0.8 + 0.4 * r3))         // ceiling / floor
                    : wall * 0.82;
            rc *= 0.55 + 0.45 * smoothstep(4.5, 0.0, h.z);                           // the room darkens away from the window
            // blinds half down in some, curtains drawn to the sides in others
            float blind = step(r2, 0.35) * step(wb.y - (0.3 + r3 * 1.2), g.y), curt = step(0.35, r2) * step(r2, 0.75) * (step(wm.x, 0.22) + step(ws.x - 0.22, wm.x));
            vec3 cloth = mix(vec3(0.75, 0.7, 0.6), vec3(0.45, 0.16, 0.14), step(0.6, r1));
            rc = mix(rc, blind > 0.5 ? vec3(0.8, 0.77, 0.7) : cloth, min(1.0, blind + curt));
            float on = step(0.45, oh(oCell * 3.7 + oSeed * 29.0 + floor(uNight * 3.0)));   // which rooms have the lamp on
            oEm = rc * mix(0.13, 0.012, uNight) + rc * vec3(1.0, 0.78, 0.5) * on * uNight * 1.25;
            oCol = vec3(0.012); oRough = 0.04; oMetal = 0.0;
          }
        }
      }
      diffuseColor.rgb = oCol;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if (oRough >= 0.0) roughnessFactor = oRough; else { roughnessFactor = mix(roughnessFactor, 0.12, uWet * 0.6); diffuseColor.rgb *= mix(1.0, 0.72, uWet); }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      if (oMetal >= 0.0) metalnessFactor = oMetal;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += oEm;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        // ground-contact weathering on the office fronts: damp and moss rising from the pavement, soot and splash at the foot
        float oWall = 1.0 - smoothstep(0.35, 0.7, abs(normalize(vON).y));
        float oDn = oh(floor(vOW.xz * 0.55)) * 0.5 + 0.5 * oh(floor(vOW.xz * 0.55) + 1.0);
        float oMossN = oh(floor(vOW.xz * 1.7 + 4.2));
        float oDamp = oWall * (1.0 - smoothstep(0.05, 0.9 + 0.6 * oDn, vOW.y)) * smoothstep(-0.6, 0.0, vOW.y);
        float oMoss = oDamp * smoothstep(0.5, 0.75, oMossN) * (1.0 - smoothstep(0.0, 0.6, vOW.y));
        float oSoot = oWall * (1.0 - smoothstep(0.0, 0.3 + 0.18 * oDn, vOW.y)) * smoothstep(-0.6, 0.0, vOW.y);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.70, 0.73, 0.66), oDamp * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.78, 0.48), oMoss * 0.55);
        diffuseColor.rgb *= mix(1.0, 0.76, oSoot * 0.6);
      }`);
  };
  m.customProgramCacheKey = () => 'office2|' + name;
  return m;
}

const M = {};
function std(name, opts, texName, uv = 1, extra = {}) {
  const t = texName ? tex(texName) : {};
  const m = new THREE.MeshStandardMaterial({ ...opts, map: t.map || null, normalMap: t.normalMap || null, roughnessMap: t.roughnessMap || null });
  if (t.normalMap && extra.normalScale) m.normalScale.set(extra.normalScale, extra.normalScale);
  m.userData.uv = uv; m.name = name;
  // rain wets only what is out in it: inside the building the same surface has a dry twin
  if (extra.outdoor) { weatherable(m, extra.puddles !== false, extra.macro || null, extra.surf || (extra.puddles !== false ? 'ground' : 'wall')); m.userData.dry = std(name, opts, texName, uv, { ...extra, outdoor: false }); }
  return m;
}

// The material library. Keys are referenced by the world builders.
export function buildMaterials(onStep) {
  const defs = [
    ['marble', () => std('marble', { color: 0xffffff, roughness: 1 }, 'marbleFloor', 2)],
    ['checker', () => std('checker', { color: 0xffffff, roughness: 1 }, 'marbleChecker', 4)],
    // civic floors and the intelligence bureau ask for the floors by their texture names
    ['marbleFloor', () => M.marble],
    ['marbleChecker', () => M.checker],
    ['marbleWall', () => std('marbleWall', { color: 0xf2eee4, roughness: 0.35 }, 'marbleFloor', 3, { normalScale: 0.3 })],
    ['ashlar', () => std('ashlar', { color: 0xf1ebe0, roughness: 1 }, 'ashlar', 3.2, { outdoor: true, puddles: false, macro: [[0.84, 0.83, 0.81], [1.06, 1.05, 1.03]] })],
    ['ashlarIn', () => std('ashlarIn', { color: 0xe8e0d0, roughness: 1 }, 'ashlar', 3.2)],
    ['plaster', () => std('plaster', { color: 0xefe7d6, roughness: 0.9 }, 'plaster', 2)],
    ['plasterSage', () => std('plasterSage', { color: 0xb9c4ab, roughness: 0.9 }, 'plaster', 2)],
    ['plasterRed', () => std('plasterRed', { color: 0x8a3a2e, roughness: 0.9 }, 'plaster', 2)],
    ['plasterBlue', () => std('plasterBlue', { color: 0x7b8fa6, roughness: 0.9 }, 'plaster', 2)],
    ['ceiling', () => std('ceiling', { color: 0xf4efe4, roughness: 0.95 }, 'plaster', 3)],
    ['panel', () => std('panel', { color: 0xffffff, roughness: 1 }, 'woodPanel', 2.4)],
    ['woodPanel', () => std('woodPanel', { color: 0xd8c0a0, roughness: 0.6 }, 'woodPanel', 2.4)],   // shops ask for it by this name
    ['woodFloor', () => std('woodFloor', { color: 0xffffff, roughness: 1 }, 'woodFloor', 3)],
    ['wood', () => std('wood', { color: 0x6b4128, roughness: 0.45 }, 'woodFloor', 1.5)],
    ['woodDark', () => std('woodDark', { color: 0x3a2216, roughness: 0.4 }, 'woodFloor', 1.5)],
    ['carpetBlue', () => std('carpetBlue', { color: 0xffffff, roughness: 1 }, 'carpetBlue', 1)],
    ['carpetRed', () => std('carpetRed', { color: 0xffffff, roughness: 1 }, 'carpetRed', 1)],
    ['carpetGreen', () => std('carpetGreen', { color: 0xffffff, roughness: 1 }, 'carpetGreen', 1)],
    ['pavers', () => std('pavers', { color: 0xffffff, roughness: 1 }, 'pavers', 6, { outdoor: true, macro: [[0.84, 0.83, 0.81], [1.06, 1.05, 1.03]] })],
    ['asphalt', () => std('asphalt', { color: 0xffffff, roughness: 1 }, 'asphalt', 6, { outdoor: true, macro: [[0.84, 0.83, 0.81], [1.06, 1.05, 1.03]], normalScale: 0.3 })],
    ['concrete', () => std('concrete', { color: 0xffffff, roughness: 1 }, 'concrete', 3, { outdoor: true, macro: [[0.84, 0.83, 0.81], [1.06, 1.05, 1.03]] })],
    ['grass', () => std('grass', { color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }, 'grass', 4, { outdoor: true, puddles: false, macro: [[0.74, 0.84, 0.62], [1.12, 1.07, 0.8]] })],
    ['field', () => std('field', { color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }, 'field', 12, { outdoor: true, puddles: false, macro: [[0.78, 0.84, 0.64], [1.12, 1.06, 0.82]] })],
    ['copper', () => std('copper', { color: 0xffffff, roughness: 1, metalness: 0.25 }, 'copper', 4, { outdoor: true, puddles: false })],
    ['domeIn', () => std('domeIn', { color: 0xf4eee0, roughness: 1 }, 'coffer', 6)],
    ['brick', () => std('brick', { color: 0xffffff, roughness: 1 }, 'brick', 2, { outdoor: true, puddles: false })],
    ['facade', () => std('facade', { color: 0xffffff, roughness: 1 }, 'facade', 12, { outdoor: true, puddles: false })],
    ['facadeRed', () => std('facadeRed', { color: 0xd99c84, roughness: 1 }, 'facade', 12, { outdoor: true, puddles: false })],
    ['facadeGrey', () => std('facadeGrey', { color: 0xaab1b8, roughness: 1 }, 'facade', 12, { outdoor: true, puddles: false })],
    ['offCream', () => officeMaterial('offCream', 'plaster', 2, 0xe9dcc2, 0xf2efe6, 0xd8ccb4)],
    ['offRed', () => officeMaterial('offRed', 'plaster', 2, 0xc4836a, 0xf0ece2, 0xe2d6c0)],
    ['offGrey', () => officeMaterial('offGrey', 'ashlar', 3.2, 0xb3b6b8, 0x2a2e33, 0xd2d0ca)],
    ['offBrick', () => officeMaterial('offBrick', 'brick', 2, 0xffffff, 0xf0ece2, 0xe0d6c2)],
    ['leather', () => std('leather', { color: 0xffffff, roughness: 1 }, 'leather', 0.5)],
    ['leatherGreen', () => std('leatherGreen', { color: 0x4a7a5a, roughness: 1 }, 'leather', 0.5)],
    ['brass', () => std('brass', { color: 0xc9a45c, roughness: 0.28, metalness: 1 })],
    ['bronze', () => std('bronze', { color: 0x8a6538, roughness: 0.38, metalness: 1 })],
    ['iron', () => std('iron', { color: 0x1d1f22, roughness: 0.55, metalness: 0.7 }, null, 1, { outdoor: true, puddles: false })],
    ['gold', () => std('gold', { color: 0xe0b45a, roughness: 0.22, metalness: 1 })],
    ['glass', () => { const m = new THREE.MeshPhysicalMaterial({ color: 0x9fb4c4, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.35, envMapIntensity: 1.5 }); m.userData.uv = 1; return m; }],
    ['window', () => windowMaterial()],
    ['lampGlow', () => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 3 }); m.userData.uv = 1; return m; }],
    ['fabricRed', () => std('fabricRed', { color: 0x7d1f22, roughness: 0.9 }, 'plaster', 1)],
    ['burlap', () => std('burlap', { color: 0x8d7751, roughness: 1 }, 'plaster', 1.5, { outdoor: true, puddles: false })],
    ['fabricBlue', () => std('fabricBlue', { color: 0x1d2c55, roughness: 0.9 }, 'plaster', 1)],
    ['white', () => std('white', { color: 0xf3f1ec, roughness: 0.6 })],
    ['black', () => std('black', { color: 0x111214, roughness: 0.5 })],
    ['paper', () => std('paper', { color: 0xf2eedf, roughness: 0.9 })],
    ['screen', () => { const m = new THREE.MeshStandardMaterial({ color: 0x0a0f0c, emissive: 0x3cff9a, emissiveIntensity: 0.5, roughness: 0.2 }); m.userData.uv = 1; return m; }],
    ['server', () => std('server', { color: 0x1a1d22, roughness: 0.4, metalness: 0.6 })],
    ['water', () => waterMaterial()],
    ['bark', () => std('bark', { color: 0x4a3a2c, roughness: 0.95 }, 'plaster', 1, { outdoor: true, puddles: false })],
    ['leaf', () => addFoliageSway(std('leaf', { color: 0x3b5a2a, roughness: 0.85 }, 'grass', 2, { outdoor: true, puddles: false }), 0.045)],
    ['gravel', () => std('gravel', { color: 0xcfc4ae, roughness: 0.95 }, 'concrete', 0.9, { outdoor: true, puddles: true })],
    ['soil', () => std('soil', { color: 0x3a2a1c, roughness: 1 })],
    ['bloomRed', () => std('bloomRed', { color: 0xb52a2e, roughness: 0.8 })],
    ['bloomGold', () => std('bloomGold', { color: 0xe0b23a, roughness: 0.8 })],
    ['bloomWhite', () => std('bloomWhite', { color: 0xeee8dc, roughness: 0.8 })],
    ['bloomBlue', () => std('bloomBlue', { color: 0x4a5fa8, roughness: 0.8 })],
    ['hedge', () => addFoliageSway(std('hedge', { color: 0x2c4a22, roughness: 0.9 }, 'grass', 1.5, { outdoor: true, puddles: false }), 0.028)],
    ['roofSlate', () => std('roofSlate', { color: 0x4b525a, roughness: 0.7 }, 'concrete', 2, { outdoor: true, puddles: false })],
    ['roofCopper', () => std('roofCopper', { color: 0x6aa18c, roughness: 0.55, metalness: 0.35 }, 'concrete', 2, { outdoor: true, puddles: false })],
    ['paint', () => std('paint', { color: 0xffffff, roughness: 0.5 })],
    // the Sovereign's palace
    ['parquetV', () => std('parquetV', { color: 0xffffff, roughness: 1 }, 'parquetV', 1.1)],
    ['creamWall', () => std('creamWall', { color: 0xf4ead3, roughness: 0.7 }, 'plaster', 2)],
    ['damaskRed', () => std('damaskRed', { color: 0x8e1d24, roughness: 1 }, 'damask', 0.7)],
    ['damaskGreen', () => std('damaskGreen', { color: 0x2f5a3c, roughness: 1 }, 'damask', 0.7)],
    ['damaskBlue', () => std('damaskBlue', { color: 0x2b3f7a, roughness: 1 }, 'damask', 0.7)],
    ['giltSoft', () => std('giltSoft', { color: 0xe2b457, roughness: 0.3, metalness: 1 })],
    ['mirror', () => std('mirror', { color: 0xe6e9ea, roughness: 0.05, metalness: 0.85, envMapIntensity: 1.1, emissive: 0x3a3226, emissiveIntensity: 0.6 }, 'plaster', 1.6, { normalScale: 0.08 })],
    ['baize', () => std('baize', { color: 0x2f7442, roughness: 1 }, 'plaster', 0.6)],
    ['marbleRouge', () => std('marbleRouge', { color: 0xb0453b, roughness: 0.25 }, 'marbleFloor', 1.4, { normalScale: 0.2 })],
    ['ebony', () => std('ebony', { color: 0x1b1210, roughness: 0.28 }, 'woodFloor', 1.2)],
    ['velvetRed', () => std('velvetRed', { color: 0x5e0d14, roughness: 0.95 }, 'plaster', 0.5)],
    // the Engine's office: muted brown walls with a fine gilt pattern, black granite, blue velvet, silver
    ['damaskBrown', () => std('damaskBrown', { color: 0x7a5434, roughness: 0.9 }, 'damask', 0.6)],
    ['granite', () => std('granite', { color: 0x1c1b1d, roughness: 0.12, metalness: 0.0, envMapIntensity: 1.2 }, 'marbleFloor', 1.4)],
    ['velvetBlue', () => std('velvetBlue', { color: 0x1d2c66, roughness: 0.95 }, 'plaster', 0.5)],
    ['walnut', () => std('walnut', { color: 0x2a150a, roughness: 0.42, envMapIntensity: 0.6 })],
    ['leatherBrown', () => std('leatherBrown', { color: 0x3b2619, roughness: 0.55 })],
    ['silver', () => std('silver', { color: 0xd8dade, roughness: 0.22, metalness: 1.0 })],
    ['crystal', () => { const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.6, emissive: 0xfff0d6, emissiveIntensity: 0.55, envMapIntensity: 2.5, iridescence: 0.4 }); m.userData.uv = 1; m.name = 'crystal'; return m; }],
  ];
  let i = 0;
  for (const [k, f] of defs) { M[k] = f(); i++; onStep && onStep(i / defs.length, k); }
  return M;
}
export const mats = M;
