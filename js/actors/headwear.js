// Fit caps and hats to the skull itself, never to the hair, and trim the hair in the same bind-pose head space.
// The result stays in the character's existing mesh, including its shadow and other render passes.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const NA = 48;

// Describes each hat as it is built in rig.js. y is the lower edge of its band; roof is the lowest central ceiling.
export function hatSpec(kind, cz, rx, rz, y, roof) {
  return { kind, cz, rx, rz, y, roof };
}

export function civilianHatSpec(hat, HC) {
  const cz = HC[2] - 0.004, rx = 0.094, rz = 0.116, y = HC[1] + 0.048;
  switch (hat) {
    case 2: return hatSpec('fur', cz, rx + 0.016, rz + 0.016, y - 0.012, 0.132);
    case 3: return hatSpec('felt', cz, rx + 0.012, rz + 0.012, y, 0.090);
    case 4: return hatSpec('knit', cz, rx + 0.014, rz + 0.014, y - 0.004, 0.100);
    case 5: return hatSpec('round', cz, rx + 0.006, rz + 0.006, y + 0.016, 0.089);
    case 6: return hatSpec('felt', cz, rx + 0.012, rz + 0.012, y, 0.110);
    case 7: return hatSpec('top', cz, rx + 0.010, rz + 0.010, y, 0.176);
    case 8: return hatSpec('bowler', cz, rx + 0.010, rz + 0.010, y, 0.090);
    case 10: return hatSpec('crown', cz, rx + 0.012, rz + 0.012, y - 0.004, 0.085);
    default: return null;   // 9: laurels rest on the hair
  }
}

function groupVerts(g, materialTest) {
  const mats = g.userData.mats || [], I = g.index.array, out = [];
  for (const q of g.groups) if (materialTest(mats[q.materialIndex]?.name || '', q)) {
    for (let t = q.start; t < q.start + q.count; t += 3) out.push(t);
  }
  return out;
}

function surfaceTriangles(g, sc, J, src) {
  const P = g.attributes.position.array, I = g.index.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
  const head = (v) => {
    let w = 0;
    for (let k = 0; k < 4; k++) if (SI[v * 4 + k] === 5) w += SW[v * 4 + k];
    return w;
  };
  const tris = [], low = (J.eyeL[1] - 0.09) * sc;
  const add = (t) => {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    if (P[a * 3 + 1] < low && P[b * 3 + 1] < low && P[c * 3 + 1] < low) return;
    if (src.sculpted) {
      if (src.skull) {
        if (a < src.skull[0] || a >= src.skull[1]) return;
      }
    } else if (head(a) < 0.5 || head(b) < 0.5 || head(c) < 0.5) return;
    tris.push(t);
  };
  if (src.sculpted) {
    const [a, b] = src.skullI;
    for (let t = a; t < b; t += 3) add(t);
  } else {
    const q = g.groups[0];
    if (q) for (let t = q.start; t < q.start + q.count; t += 3) add(t);
  }
  return tris;
}

function slice(g, tris, sc, y) {
  const P = g.attributes.position.array, I = g.index.array, out = [];
  const Y = y * sc;
  for (const t of tris) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ya = P[a + 1], yb = P[b + 1], yc = P[c + 1];
    if ((ya < Y && yb < Y && yc < Y) || (ya > Y && yb > Y && yc > Y)) continue;
    const hits = [];
    for (let e = 0; e < 3; e++) {
      const u = e === 0 ? a : e === 1 ? b : c, v = e === 0 ? b : e === 1 ? c : a;
      const yu = P[u + 1], yv = P[v + 1];
      if ((yu < Y && yv >= Y) || (yv < Y && yu >= Y)) {
        const f = (Y - yu) / (yv - yu);
        hits.push([(P[u] + (P[v] - P[u]) * f) / sc, (P[u + 2] + (P[v + 2] - P[u + 2]) * f) / sc]);
      }
    }
    if (hits.length === 2) out.push(hits[0][0], hits[0][1], hits[1][0], hits[1][1]);
  }
  return out;
}

function bounds(segments) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < segments.length; i += 2) {
    x0 = Math.min(x0, segments[i]); x1 = Math.max(x1, segments[i]);
    z0 = Math.min(z0, segments[i + 1]); z1 = Math.max(z1, segments[i + 1]);
  }
  return { x0, x1, z0, z1 };
}

// Outermost crossing of each radial ray with a cross-section.
function contour(segments, cx, cz) {
  const R = new Float32Array(NA).fill(-1);
  for (let i = 0; i < segments.length; i += 4) {
    const ax = segments[i] - cx, az = segments[i + 1] - cz;
    const ex = segments[i + 2] - segments[i], ez = segments[i + 3] - segments[i + 1];
    // Only rays within the angular span of this segment need testing.
    const a0 = Math.atan2(ax, az), a1 = Math.atan2(ax + ex, az + ez);
    let da = a1 - a0;
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    const step = 2 * Math.PI / NA;
    const lo = Math.floor((Math.min(0, da)) / step) - 1, hi = Math.ceil(Math.max(0, da) / step) + 1;
    const base = Math.floor((a0 + Math.PI) / step);
    const count = Math.min(NA, hi - lo + 1);
    for (let k = 0; k < count; k++) {
      const j = ((base + lo + k) % NA + NA) % NA;
      const a = -Math.PI + j * step, dx = Math.sin(a), dz = Math.cos(a);
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-12) continue;
      const r = (ax * ez - az * ex) / den;
      const u = (ax * dz - az * dx) / den;
      if (r > 0 && u >= -1e-5 && u <= 1.00001) R[j] = Math.max(R[j], r);
    }
  }
  // Fill any missing bins from neighbours.
  for (let pass = 0; pass < NA; pass++) {
    let missing = 0;
    const prev = R.slice();
    for (let j = 0; j < NA; j++) if (prev[j] < 0) {
      const l = prev[(j + NA - 1) % NA], r = prev[(j + 1) % NA];
      if (l >= 0 || r >= 0) R[j] = l >= 0 && r >= 0 ? (l + r) / 2 : Math.max(l, r);
      else missing++;
    }
    if (!missing) break;
    if (missing === NA) break;
  }
  return R;
}

function radial(R, angle) {
  const f = ((angle + Math.PI) / (2 * Math.PI) * NA % NA + NA) % NA;
  const i = Math.floor(f), u = f - i;
  return R[i % NA] * (1 - u) + R[(i + 1) % NA] * u;
}

export function measureHead(g, sc, J, src = {}) {
  const P = g.attributes.position.array, I = g.index.array;
  const tris = surfaceTriangles(g, sc, J, src);
  if (!tris.length) return null;
  const eye = J.eyeL[1];
  let top = -Infinity;
  const seen = new Uint8Array(P.length / 3);
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const v = I[t + k];
    if (!seen[v]) { seen[v] = 1; top = Math.max(top, P[v * 3 + 1] / sc); }
  }

  // The cranium above the ears determines the hat's centre and size.
  const fitSlices = [0.022, 0.030, 0.040].map((d) => slice(g, tris, sc, eye + d));
  const joined = fitSlices.flat();
  const b = bounds(joined);
  if (!Number.isFinite(b.x0) || b.x1 - b.x0 < 0.04) return null;
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;

  let brow = eye + 0.017;
  if (!src.sculpted) {
    let bt = -Infinity;
    for (const t of groupVerts(g, (n) => n.startsWith('people:brow:'))) for (let k = 0; k < 3; k++) bt = Math.max(bt, P[I[t + k] * 3 + 1] / sc);
    if (Number.isFinite(bt)) brow = bt;
  } else brow = eye + 0.027;

  const envelope = new Float32Array(NA);
  for (const s of fitSlices) {
    const c = contour(s, cx, cz);
    for (let j = 0; j < NA; j++) envelope[j] = Math.max(envelope[j], c[j]);
  }

  const A0 = (b.x1 - b.x0) / 2, B0 = (b.z1 - b.z0) / 2;
  const A = A0 + 0.0035, B = B0 + 0.0035;
  const fitR = new Float32Array(NA);
  for (let j = 0; j < NA; j++) {
    const a = -Math.PI + j * 2 * Math.PI / NA;
    const ell = 1 / Math.hypot(Math.sin(a) / A, Math.cos(a) / B);
    // A smooth manufactured hat band, drawn in toward the skull on the flatter sides.
    fitR[j] = Math.max(envelope[j] + 0.0035, envelope[j] * 0.65 + ell * 0.35);
  }
  const smoothR = fitR.slice();
  for (let j = 0; j < NA; j++) {
    const avg = (fitR[(j + NA - 1) % NA] + 2 * fitR[j] + fitR[(j + 1) % NA]) / 4;
    smoothR[j] = Math.max(avg, envelope[j] + 0.0035);
  }

  const levels = [];
  for (let d = -0.075; eye + d < top; d += 0.015) {
    const y = eye + d;
    levels.push({ y, R: contour(slice(g, tris, sc, y), cx, cz) });
  }
  return { cx, cz, A, B, top, eye, brow, fitR: smoothR, levels };
}

function skullRadius(H, y, angle) {
  const L = H.levels;
  if (!L.length) return radial(H.fitR, angle);
  if (y <= L[0].y) return radial(L[0].R, angle);
  if (y >= L[L.length - 1].y) {
    const last = L[L.length - 1];
    const f = clamp((H.top - y) / Math.max(0.001, H.top - last.y), 0, 1);
    return radial(last.R, angle) * Math.sqrt(f);
  }
  const f = (y - L[0].y) / 0.015, i = Math.min(L.length - 2, Math.floor(f)), u = f - i;
  return radial(L[i].R, angle) * (1 - u) + radial(L[i + 1].R, angle) * u;
}

// Affine band ellipse plus a gentle angular correction toward the skull.
function fitMap(H, S) {
  const sx = H.A / S.rx, sz = H.B / S.rz;
  // Leave room for the downward visor; the rear of the band sits lower on the back of the skull.
  const visor = S.kind === 'peaked';
  const front = clamp(H.brow + (visor ? 0.013 : 0.010), H.eye + (visor ? 0.029 : 0.026), H.eye + 0.033);
  const back = H.eye + (S.kind === 'knit' ? 0.012 : 0.016);
  const slope = (front - back) / (2 * H.B);
  const band = (front + back) / 2;
  const lateral = S.kind === 'field' ? -0.045 : 0;

  // The crown must still enclose the top of the skull after the band moves down.
  const roof = S.roof;
  // Upper crown loses most of the band's tilt, keeping the established shape of the top.
  const need = H.top + 0.005 - band;
  const sy = clamp(need / roof, 1, 1.65);
  return { ...S, cx: H.cx, centerZ: H.cz, sx, sz, band, slope, lateral, sy, front, back };
}

function untilt(S, x, y) {
  if (S.kind !== 'field') return [x, y];
  const c = Math.cos(-0.13), s = Math.sin(-0.13), X = x + 0.006, Y = y - S.y;
  return [X * c + Y * s, S.y - X * s + Y * c];
}

function hatPoint(H, F, x, y, z) {
  [x, y] = untilt(F, x, y);
  let dx = x * F.sx, dz = (z - F.cz) * F.sz;
  const r = Math.hypot(dx, dz);
  if (r > 1e-8) {
    const a = Math.atan2(dx, dz);
    const ell = 1 / Math.hypot(Math.sin(a) / H.A, Math.cos(a) / H.B);
    const k = radial(H.fitR, a) / ell;
    dx *= k; dz *= k;
  }
  const h = y - F.y;
  // Keep the lower band plane exact; flatten the upper crown gradually.
  const fade = 1 - 0.7 * smooth(0.018, Math.max(0.04, F.roof), h);
  let height = h * F.sy;
  if (F.kind === 'peaked') {
    // Keep the band's original depth; only the crown above it rises to clear the skull.
    const b = 0.032;
    height = h <= b ? h : b + (h - b) * (F.roof * F.sy - b) / (F.roof - b);
  }
  let X = H.cx + dx, Z = H.cz + dz;
  let Y = F.band + height + (F.slope * dz + F.lateral * dx) * fade;

  // Tapered caps and the velvet crown narrow above the band. Keep their walls outside the skull.
  if ((F.kind === 'field' || F.kind === 'crown' || F.kind === 'knit' || F.kind === 'bowler' || F.kind === 'felt') && h > 0) {
    const rr = Math.hypot(dx, dz);
    if (Y < H.top + 0.005) {
      const a = Math.atan2(dx, dz);
      const sr = skullRadius(H, Math.max(Y, H.eye), a);
      const desired = sr + 0.005;
      if (rr < desired) {
        const w = smooth(0, 0.008, h);
        // Near the crown, lift the ceiling; farther out, move the side wall outward.
        const upper = smooth(H.top - 0.018, H.top - 0.004, Y) * (1 - smooth(0.025, 0.055, rr));
        const pushed = rr + (desired - rr) * w * (1 - upper);
        const lifted = Y + Math.max(0, H.top + 0.005 - Y) * w * upper;
        if (rr > 1e-8) { X = H.cx + dx / rr * pushed; Z = H.cz + dz / rr * pushed; }
        Y = lifted;
      }
    }
  }
  return [X, Y, Z];
}

function planeY(F, x, z) {
  return F.band + F.slope * (z - F.centerZ) + F.lateral * (x - F.cx);
}

function transformHat(g, target, source, sc, H, F) {
  const P = g.attributes.position.array, N = g.attributes.normal?.array, SP = source?.attributes?.position?.array || P;
  const SN = source?.attributes?.normal?.array || N;
  const start = target.dst, count = F.v1 - F.v0;
  for (let i = 0; i < count; i++) {
    const s = source ? F.v0 + i : start + i, d = start + i;
    const x = SP[s * 3] / sc, y = SP[s * 3 + 1] / sc, z = SP[s * 3 + 2] / sc;
    const q = hatPoint(H, F, x, y, z);
    P[d * 3] = q[0] * sc; P[d * 3 + 1] = q[1] * sc; P[d * 3 + 2] = q[2] * sc;
    if (N && SN) {
      // Transform the normal by the inverse transpose of the local mapping.
      const e = 0.0001;
      const p1 = hatPoint(H, F, x + e, y, z), p2 = hatPoint(H, F, x, y + e, z), p3 = hatPoint(H, F, x, y, z + e);
      const a = p1.map((v, k) => (v - q[k]) / e), b = p2.map((v, k) => (v - q[k]) / e), c = p3.map((v, k) => (v - q[k]) / e);
      const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const bc = cross(b, c), ca = cross(c, a), ab = cross(a, b);
      const n = [0, 1, 2].map((k) => bc[k] * SN[s * 3] + ca[k] * SN[s * 3 + 1] + ab[k] * SN[s * 3 + 2]);
      const l = Math.hypot(...n) || 1;
      N[d * 3] = n[0] / l; N[d * 3 + 1] = n[1] / l; N[d * 3 + 2] = n[2] / l;
    }
  }
}

// ---- Neat short sides and nape under headwear. Bareheaded characters never use this geometry or material.
const coveredHairMats = new WeakMap();

function coveredHairMaterial(source) {
  if (source.userData.coveredHair) return source;
  if (coveredHairMats.has(source)) return coveredHairMats.get(source);
  const m = new THREE.MeshStandardMaterial({
    map: source.map, vertexColors: true, metalness: 0, roughness: 0.78,
    side: THREE.FrontSide, alphaTest: 0.35, alphaToCoverage: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  m.name = source.name;
  m.userData.coveredHair = true;
  m.onBeforeCompile = (sh, renderer) => {
    source.onBeforeCompile(sh, renderer);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vShortCut; varying vec3 vShortPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShortCut = uv; vShortPos = position;');
    const start = sh.fragmentShader.indexOf('vec4 tx = texture2D(map, vMapUv);');
    const endText = 'diffuseColor.a *= softA;';
    const end = sh.fragmentShader.indexOf(endText, start);
    if (start < 0 || end < 0) throw new Error('covered hair shader insertion point missing');
    const body = 'float strands = 0.88 + 0.045 * sin(vShortPos.x * 2100.0 + sin(vShortPos.z * 1700.0) * 1.7) + 0.035 * sin(vShortPos.z * 2900.0 + vShortPos.x * 1300.0 + vShortPos.y * 180.0);\n' +
      'diffuseColor.rgb *= vColor * strands;\n' +
      'float edgeWidth = max(fwidth(vShortCut.x), 0.0006);\n' +
      'diffuseColor.a *= smoothstep(-edgeWidth * 0.25, edgeWidth * 1.25 + 0.001, vShortCut.x);';
    sh.fragmentShader = (sh.fragmentShader.slice(0, start) + body + sh.fragmentShader.slice(end + endText.length))
      .replace('#include <common>', '#include <common>\nvarying vec2 vShortCut; varying vec3 vShortPos;');
  };
  m.customProgramCacheKey = () => 'people-hair-covered1';
  coveredHairMats.set(source, m);
  return m;
}

// Short military hairline: clear forehead and cheeks, short sideburn, around the ear, then down to the nape.
const NAPE_LINE = [
  [0, 0.060], [52, 0.060], [62, 0.025], [69, -0.012], [76, -0.018],
  [81, 0.006], [88, 0.017], [112, 0.017], [122, 0.010],
  [132, -0.018], [143, -0.043], [157, -0.056], [180, -0.059],
];
function napeHeight(H, x, z) {
  const deg = Math.abs(Math.atan2((x - H.cx) / H.A, (z - H.cz) / H.B)) * 180 / Math.PI;
  for (let i = 1; i < NAPE_LINE.length; i++) {
    const a = NAPE_LINE[i - 1], b = NAPE_LINE[i];
    if (deg <= b[0]) return H.eye + a[1] + (b[1] - a[1]) * (deg - a[0]) / (b[0] - a[0]);
  }
  return H.eye + NAPE_LINE[NAPE_LINE.length - 1][1];
}

// Build the covered cut from the skin itself, so every strand follows the skull and the same skinning.
function shortScalp(g, sc, J, H, fits) {
  const real = !!g.userData.real;
  const ranges = real ? hairRanges(g) : (g.userData.hairI ? [g.userData.hairI] : []);
  if (!ranges.length || ranges.every(([a, b]) => b <= a)) return { removed: 0, cut: 0, added: 0, moved: 0 };
  const mats = g.userData.mats || [], old = g.index.array;
  const skin = !real ? { start: g.userData.skullI[0], count: g.userData.skullI[1] - g.userData.skullI[0] } : g.groups.find((q) => (mats[q.materialIndex]?.name || '').startsWith('people:skin:')) || g.groups[0];
  const P = g.attributes.position.array;
  const SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
  const base = g.attributes.position.count;
  let removed = 0;
  for (const [a, b] of ranges) removed += (b - a) / 3;
  const hairV = old[ranges[0][0]];
  const C = g.attributes.color.array;
  const hairColor = [C[hairV * 3], C[hairV * 3 + 1], C[hairV * 3 + 2]];
  if (g.userData.scalpHairColor) hairColor.splice(0, 3, ...g.userData.scalpHairColor);

  const records = [], margins = [], shared = new Map(), shell = [];
  const vertex = (parts, margin) => {
    parts = parts.filter((p) => p[1] > 1e-7).sort((a, b) => a[0] - b[0]);
    const key = parts.map((p) => p[0] + ':' + Math.round(p[1] * 1e6)).join(',');
    if (shared.has(key)) return shared.get(key);
    const id = base + records.length;
    records.push(parts); margins.push(Math.max(0, margin)); shared.set(key, id);
    return id;
  };
  const fields = (v) => {
    const x = P[v * 3] / sc, y = P[v * 3 + 1] / sc, z = P[v * 3 + 2] / sc;
    return [
      ...fits.map((F) => planeY(F, x, z) + 0.004 - y),
      y - napeHeight(H, x, z),
    ];
  };
  const cache = new Map();
  const F0 = (v) => { let f = cache.get(v); if (!f) { f = fields(v); cache.set(v, f); } return f; };
  let cut = 0;
  const low = (H.eye - 0.075) * sc;
  for (let t = skin.start; t < skin.start + skin.count; t += 3) {
    const tri = [old[t], old[t + 1], old[t + 2]];
    if (tri.every((v) => P[v * 3 + 1] < low)) continue;
    if (tri.some((v) => {
      let w = 0;
      for (let k = 0; k < 4; k++) if (SI[v * 4 + k] === 5) w += SW[v * 4 + k];
      return w < 0.1;
    })) continue;
    const fs = tri.map(F0);
    let poly = tri.map((v, i) => ({ parts: [[v, 1]], f: fs[i] }));
    let crossing = false;
    for (let k = 0; k <= fits.length && poly.length; k++) {
      if (poly.every((p) => p.f[k] >= 0)) continue;
      if (poly.every((p) => p.f[k] < 0)) { poly = []; break; }
      crossing = true;
      const next = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const ia = a.f[k] >= 0, ib = b.f[k] >= 0;
        if (ia) next.push(a);
        if (ia !== ib) {
          // Canonical direction gives both triangles the same intersection on a shared edge.
          const u = a.f[k] / (a.f[k] - b.f[k]);
          const weights = new Map();
          for (const [v, w] of a.parts) weights.set(v, (weights.get(v) || 0) + w * (1 - u));
          for (const [v, w] of b.parts) weights.set(v, (weights.get(v) || 0) + w * u);
          next.push({ parts: [...weights], f: a.f.map((d, j) => d * (1 - u) + b.f[j] * u) });
        }
      }
      poly = next;
    }
    if (poly.length < 3) continue;
    if (crossing) cut++;
    const ids = poly.map((p) => vertex(p.parts, p.f[fits.length]));
    for (let i = 1; i + 1 < ids.length; i++) {
      if (ids[0] !== ids[i] && ids[i] !== ids[i + 1] && ids[0] !== ids[i + 1]) shell.push(ids[0], ids[i], ids[i + 1]);
    }
  }

  const total = base + records.length;
  const expand = (name, attr, targetValues = null) => {
    if (attr.isInterleavedBufferAttribute) throw new Error('interleaved character attribute ' + name);
    const n = attr.itemSize, T = attr.array.constructor;
    const arr = new T(total * n);
    arr.set(attr.array.subarray(0, base * n));
    if (name === 'skinIndex' || name === 'skinWeight') {
      const next = new THREE.BufferAttribute(arr, n, attr.normalized);
      next.name = attr.name; next.setUsage(attr.usage);
      return next;
    }
    for (let j = 0; j < records.length; j++) {
      const parts = records[j], o = (base + j) * n;
      for (const [v, w] of parts) for (let k = 0; k < n; k++) arr[o + k] += attr.array[v * n + k] * w;
      if (T !== Float32Array && T !== Float64Array) for (let k = 0; k < n; k++) {
        let val = 0;
        for (const [v, w] of parts) val += attr.array[v * n + k] * w;
        arr[o + k] = Math.round(val);
      }
    }
    const next = new THREE.BufferAttribute(arr, n, attr.normalized);
    next.name = attr.name; next.setUsage(attr.usage);
    return next;
  };
  for (const [name, attr] of Object.entries(g.attributes)) g.setAttribute(name, expand(name, attr));
  for (const [name, list] of Object.entries(g.morphAttributes || {})) g.morphAttributes[name] = list.map((a) => expand(name, a));

  const A = g.attributes;
  records.forEach((parts, j) => {
    const v = base + j, o = v * 3;
    const margin = margins[j];
    let nx = A.normal.array[o], ny = A.normal.array[o + 1], nz = A.normal.array[o + 2];
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    A.normal.array[o] = nx; A.normal.array[o + 1] = ny; A.normal.array[o + 2] = nz;
    const lift = (0.0008 + 0.0008 * smooth(0, 0.015, margin)) * sc;
    A.position.array[o] += nx * lift;
    A.position.array[o + 1] += ny * lift;
    A.position.array[o + 2] += nz * lift;
    for (let k = 0; k < 3; k++) {
      const skinColor = A.color.array[o + k];
      const fade = real ? 1 : smooth(0, 0.008, margin);
      A.color.array[o + k] = skinColor + (hairColor[k] - skinColor) * fade;
    }
    if (real) {
      if (A.uv) { A.uv.array[v * 2] = margin; A.uv.array[v * 2 + 1] = 0; }
      if (A.aStr) A.aStr.array[v] = 0;
    } else {
      if (A.aRough) A.aRough.array[v] = 2.6;
      if (A.aStr) A.aStr.array[v] = Math.abs(Math.atan2(A.position.array[o] / sc - H.cx, A.position.array[o + 2] / sc - H.cz));
    }
    if (parts.length === 1) {
      const src = parts[0][0] * 4;
      for (let k = 0; k < 4; k++) {
        A.skinIndex.array[v * 4 + k] = SI[src + k];
        A.skinWeight.array[v * 4 + k] = SW[src + k];
      }
      return;
    }
    const weights = new Map();
    for (const [s, w] of parts) for (let k = 0; k < 4; k++) {
      const sw = SW[s * 4 + k] * w;
      if (sw) weights.set(SI[s * 4 + k], (weights.get(SI[s * 4 + k]) || 0) + sw);
    }
    const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, p) => s + p[1], 0) || 1;
    for (let k = 0; k < 4; k++) {
      A.skinIndex.array[v * 4 + k] = top[k]?.[0] || 0;
      A.skinWeight.array[v * 4 + k] = top[k] ? top[k][1] / sum : 0;
    }
  });

  if (!real) {
    const [h0, h1] = ranges[0];
    const out = new (total >= 65535 ? Uint32Array : old.constructor)(old.length - (h1 - h0) + shell.length);
    out.set(old.subarray(0, h0));
    out.set(shell, h0);
    out.set(old.subarray(h1), h0 + shell.length);
    g.setIndex(new THREE.BufferAttribute(out, 1));
    g.userData.hairI = [h0, h0 + shell.length];
    g.userData.scalpHairColor = hairColor;
    return { removed, cut, added: records.length, moved: records.length };
  }

  const out = [], groups = [];
  let cursor = 0, placed = false;
  for (const q of g.groups) {
    for (let t = cursor; t < q.start; t++) out.push(old[t]);
    const start = out.length;
    if ((mats[q.materialIndex]?.name || '').startsWith('people:hair:')) {
      if (!placed) {
        for (const id of shell) out.push(id);
        mats[q.materialIndex] = coveredHairMaterial(mats[q.materialIndex]);
        placed = true;
      }
    } else {
      for (let t = q.start; t < q.start + q.count; t++) out.push(old[t]);
    }
    groups.push({ start, count: out.length - start, materialIndex: q.materialIndex });
    cursor = q.start + q.count;
  }
  for (let t = cursor; t < old.length; t++) out.push(old[t]);
  g.clearGroups();
  for (const q of groups) g.addGroup(q.start, q.count, q.materialIndex);
  g.setIndex(new THREE.BufferAttribute(total >= 65535 ? new Uint32Array(out) : new old.constructor(out), 1));
  g.userData.scalpHairColor = hairColor;
  return { removed, cut, added: records.length, moved: records.length };
}

function hairRanges(g) {
  const mats = g.userData.mats || [];
  return g.groups.filter((q) => (mats[q.materialIndex]?.name || '').startsWith('people:hair:')).map((q) => [q.start, q.start + q.count]);
}

export function fitHumanHeadwear(g, sc, J, proc, parts, wreaths = []) {
  if (!parts?.length) return;
  const H = measureHead(g, sc, J);
  if (!H) return;
  const fits = parts.map((S) => {
    const F = fitMap(H, S);
    transformHat(g, S, proc.geo, sc, H, F);
    return F;
  });
  const F = fits[0];
  // A laurel worn with a military cover follows that cover's band; its colour and leaves are unchanged.
  for (const W of wreaths) {
    const SP = proc.geo.attributes.position.array, P = g.attributes.position.array;
    const lx = 0.100, lz = 0.120, ly = 1.704;
    for (let i = 0; i < W.v1 - W.v0; i++) {
      const s = W.v0 + i, d = W.dst + i;
      const x = SP[s * 3] / sc, y = SP[s * 3 + 1] / sc, z = SP[s * 3 + 2] / sc;
      const dx = x / lx * (H.A + 0.009), dz = (z - 0.004) / lz * (H.B + 0.009);
      const X = H.cx + dx, Z = H.cz + dz;
      P[d * 3] = X * sc;
      P[d * 3 + 1] = (planeY(F, X, Z) + 0.027 + (y - ly)) * sc;
      P[d * 3 + 2] = Z * sc;
    }
  }
  const ranges = hairRanges(g);
  let stats = { removed: 0, cut: 0, added: 0, moved: 0 };
  if (ranges.length) stats = shortScalp(g, sc, J, H, fits);
  const { ranges: trimmed, ...counts } = stats;
  g.userData.coverHair = {
    ...counts, type: F.kind, band: F.band * sc, front: F.front * sc, back: F.back * sc,
    center: [H.cx * sc, H.cz * sc], halfWidth: H.A * sc, halfDepth: H.B * sc,
  };
  g.attributes.position.needsUpdate = true;
}

export function sculptedSource(geo) {
  return { sculpted: true, skull: geo.userData.skull, skullI: geo.userData.skullI };
}

export function fitSculptedHeadwear(geo, sc, J) {
  const U = geo.userData, parts = U.hatParts;
  if (!parts?.length || !U.skull) return;
  const H = measureHead(geo, sc, J, sculptedSource(geo));
  if (!H) return;
  const fits = [];
  for (const S of parts) {
    const F = fitMap(H, S);
    // transformHat would overwrite the source while reading later neighbours; use a small private copy.
    const n = S.v1 - S.v0;
    const copy = { attributes: {
      position: { array: geo.attributes.position.array.slice(S.v0 * 3, S.v1 * 3) },
      normal: { array: geo.attributes.normal.array.slice(S.v0 * 3, S.v1 * 3) },
    } };
    transformHat(geo, { dst: S.v0 }, copy, sc, H, { ...F, v0: 0, v1: n });
    fits.push(F);
  }
  const F = fits[0];
  if (U.laurel) {
    const P = geo.attributes.position.array, lx = .1, lz = .12, ly = 1.704;
    for (let v = U.laurel[0]; v < U.laurel[1]; v++) {
      const x = P[v * 3] / sc, y = P[v * 3 + 1] / sc, z = P[v * 3 + 2] / sc;
      const X = H.cx + x / lx * (H.A + .009), Z = H.cz + (z - .004) / lz * (H.B + .009);
      P[v * 3] = X * sc; P[v * 3 + 1] = (planeY(F, X, Z) + .027 + y - ly) * sc; P[v * 3 + 2] = Z * sc;
    }
  }
  if (U.hairI) {
    const { removed } = shortScalp(geo, sc, J, H, fits);
    U.coverHair = { removed, type: F.kind, band: F.band * sc };
  }
}

// Separate sports and flight headgear is attached to the head bone after the character is built.
export function trimForAttachedHeadwear(rig, kind = 'cap') {
  const g = rig?.mesh?.geometry;
  if (!g?.index || !rig.bones?.head || !rig.dims) return null;
  const sc = rig.dims.sc || 1;
  const head = rig.bones.head;
  // Head joint in bind pose, from the skeleton's inverse bind matrix.
  const bi = rig.mesh.skeleton?.bones.indexOf(head) ?? -1;
  if (bi < 0) return null;
  const bind = new THREE.Matrix4().copy(rig.mesh.skeleton.boneInverses[bi]).invert();
  const hp = new THREE.Vector3().setFromMatrixPosition(bind);
  const J = { head: [hp.x / sc, hp.y / sc, hp.z / sc], eyeL: [0, hp.y / sc + 0.099, 0] };
  const real = !!g.userData.real;
  if (!real && !g.userData.skull) return null;
  const H = measureHead(g, sc, J, real ? {} : sculptedSource(g));
  if (!H) return null;

  const low = kind === 'football' ? 0.005 : kind === 'hockey' ? 0.005 : kind === 'flight' ? 0.0 : 0.026;
  const F = { kind, cx: H.cx, centerZ: H.cz, band: H.eye + low, slope: 0, lateral: 0 };
  if (real) {
    if (hairRanges(g).length) {
      shortScalp(g, sc, J, H, [F]);
      if (Array.isArray(rig.mesh.material) && rig.mesh.material !== g.userData.mats) {
        rig.mesh.material.forEach((m, i) => {
          if (m?.name?.startsWith('people:hair:') && coveredHairMats.has(m)) rig.mesh.material[i] = coveredHairMats.get(m);
        });
      }
    }
  } else if (g.userData.hairI) {
    const U = g.userData;
    shortScalp(g, sc, J, H, [F]);
  }
  return { H, J, sc };
}

export function attachHeadwear(rig, kind, group, fit) {
  if (!rig?.mesh || !rig.bones?.head) return;
  const apply = () => {
    try {
      const g = rig.mesh.geometry;
      const result = trimForAttachedHeadwear(rig, kind);
      if (!result) return;
      g.userData.attachedHeadwear = kind;
      if (fit) fit(result, group);
    } catch (e) { console.warn('cover', e); }
  };
  (rig.attachedHeadwear ||= []).push(apply);
  apply();
}
