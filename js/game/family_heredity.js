// Appearance, Voice & Personality Heredity Engine.
// Consumes JUPITER's heritableTraits(G, id) & familyOf(G, id) via guarded adapters
// and produces faceProfile (25-D), voiceProfile (12-D), rig.js look[40], and OCEAN personality
// vectors 100% compatible with neptune-citizens-depth (js/actors/face52.js, rig.js, voices.js).
// Children visibly resemble their parents and siblings while remaining strictly unique (zero duplicates).

import { readHeritableTraits, readFamilyOf, personIdOf } from './family_adapter.js';
import {
  faceProfileOf, voiceProfileOf, profileDistance,
  faceVectorOf as buildFaceVector, voiceVectorOf as buildVoiceVector,
  PROFILE_REGIONS as REGIONS, PROFILE_VERBAL_TICS as VERBAL_TICS,
} from '../actors/face52.js';

export { profileDistance };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = (v) => clamp(v, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;

function hash32(str, salt = 0) {
  let h = (2166136261 ^ (salt | 0)) >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function prngFrom(seed, salt = 0) {
  let a = (hash32(seed, salt) || 1) >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r) {
  return (r() + r() + r() - 1.5) * 2.0;
}

export function skinHexFromMelanin(melanin, undertone = 0, redness = 0.15) {
  const m = clamp01(melanin);
  const u = clamp(undertone, -1, 1);
  const rd = clamp(redness, 0, 0.6);
  const stops = [
    [0.00, 242, 212, 190],
    [0.20, 232, 191, 158],
    [0.42, 208, 156, 116],
    [0.64, 166, 110, 74],
    [0.84, 118, 72, 46],
    [1.00, 78, 46, 30],
  ];
  let i = 0;
  while (i < stops.length - 2 && m > stops[i + 1][0]) i++;
  const [m0, r0, g0, b0] = stops[i];
  const [m1, r1, g1, b1] = stops[i + 1];
  const t = (m - m0) / Math.max(1e-5, m1 - m0);
  let r = lerp(r0, r1, t) + u * 7 + rd * 10;
  let g = lerp(g0, g1, t) + u * 4 - rd * 4;
  let b = lerp(b0, b1, t) - u * 7 - rd * 5;
  r = clamp(Math.round(r), 34, 248);
  g = clamp(Math.round(g), 22, 224);
  b = clamp(Math.round(b), 16, 206);
  return ((r << 16) | (g << 8) | b) >>> 0;
}

export function melaninFromSkinHex(hex) {
  const r = ((hex >> 16) & 255) / 255;
  const g = ((hex >> 8) & 255) / 255;
  const b = (hex & 255) / 255;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return clamp01(1.18 - lum * 1.28);
}

const HAIR_PALETTE = [
  0x14100d, 0x241812, 0x3a2a20, 0x5b3d26, 0x7a3b1e, 0x8a6a45, 0xb9925e,
];

export function hairHexFromShade(shade, redAllele = 0, age = 0.35) {
  const s = clamp01(shade);
  let base;
  if (redAllele > 0.65 && s > 0.22 && s < 0.78) {
    base = 0x7a3b1e;
  } else {
    const idx = Math.min(HAIR_PALETTE.length - 1, Math.floor(s * HAIR_PALETTE.length));
    base = HAIR_PALETTE[idx];
  }
  const grayT = age > 0.62 ? clamp01((age - 0.62) / 0.35) * 0.82 : 0;
  if (grayT <= 0.01) return base;
  const r = Math.round(lerp((base >> 16) & 255, 168, grayT));
  const g = Math.round(lerp((base >> 8) & 255, 168, grayT));
  const b = Math.round(lerp(base & 255, 170, grayT));
  return ((r << 16) | (g << 8) | b) >>> 0;
}

const EYE_PALETTE = [0x2a1a10, 0x4a3a2a, 0x5a6a3a, 0x3d5a7a];

export function eyeHexFromShade(eyeShade) {
  const s = clamp01(eyeShade);
  if (s < 0.36) return EYE_PALETTE[0];
  if (s < 0.66) return EYE_PALETTE[1];
  if (s < 0.84) return EYE_PALETTE[2];
  return EYE_PALETTE[3];
}

// Founders use the same profiles as every other citizen. Only family-specific
// colours and explicitly recorded family traits are added here.
export function baseFaceProfile(citizenId, opts = {}) {
  const base = faceProfileOf(citizenId, opts);
  const prof = { ...base };
  const look = opts.look;
  let changed = false;
  const set = (key, value) => {
    if (value != null) { prof[key] = value; changed = true; }
  };
  if (opts.skinMelanin != null) set('skinMelanin', clamp01(opts.skinMelanin));
  else if (look?.[0] != null) set('skinMelanin', melaninFromSkinHex(look[0]));
  if (opts.skinUndertone != null) set('skinUndertone', clamp(opts.skinUndertone, -1, 1));
  for (const [key, index] of [
    ['skullW', 12], ['jawW', 13], ['browH', 14], ['noseL', 15],
    ['lipF', 16], ['cheek', 17], ['build', 5], ['height', 4], ['hairStyle', 7],
  ]) set(key, look?.[index]);
  if (opts.hairShade != null) set('hairShade', clamp01(opts.hairShade));

  const r = prngFrom('family-colour:' + prof.id, 101);
  prof.redAllele = opts.redAllele != null ? clamp01(opts.redAllele) : r();
  const generatedEye = r();
  prof.eyeShade = opts.eyeShade != null ? clamp01(opts.eyeShade) : generatedEye;
  const generatedGlasses = r() < 0.22;
  prof.glasses = look?.[8] != null ? !!look[8] : generatedGlasses;
  prof.skinHex = look?.[0] ?? skinHexFromMelanin(prof.skinMelanin, prof.skinUndertone, prof.skinRedness);
  prof.hairHex = look?.[3] ?? hairHexFromShade(prof.hairShade, prof.redAllele, prof.age);
  prof.eyeHex = look?.[9] ?? eyeHexFromShade(prof.eyeShade);
  prof.vector = changed ? buildFaceVector(prof) : base.vector.slice();
  return prof;
}

export function baseVoiceProfile(citizenId, opts = {}) {
  const base = voiceProfileOf(citizenId, opts);
  if (opts.region && REGIONS.includes(opts.region) && opts.region !== base.region) {
    const prof = { ...base, region: opts.region };
    prof.vector = base.vector.slice();
    prof.vector[6] = REGIONS.indexOf(prof.region) / Math.max(1, REGIONS.length - 1);
    return prof;
  }
  return { ...base };
}

export function basePersonality(citizenId) {
  const r = prngFrom('ocean:' + String(citizenId), 303);
  return {
    O: +(0.2 + r() * 0.65).toFixed(3),
    C: +(0.2 + r() * 0.65).toFixed(3),
    E: +(0.2 + r() * 0.65).toFixed(3),
    A: +(0.2 + r() * 0.65).toFixed(3),
    N: +(0.15 + r() * 0.65).toFixed(3),
  };
}

function inheritTrait(a, b, r, { lo, hi, h2 = 0.88, sigma = 0.035, bias = 0 } = {}) {
  const w = clamp(0.5 + gauss(r) * 0.18, 0.18, 0.82);
  const mid = lerp(a, b, w);
  const popMid = (lo + hi) * 0.5;
  const regressed = lerp(popMid, mid, h2);
  const noise = gauss(r) * sigma;
  return clamp(regressed + noise + bias, lo, hi);
}

export function inheritAppearanceFromParents(parentA, parentB, childId, opts = {}) {
  const id = String(childId ?? opts.seed ?? 'child');
  const r = prngFrom('inherit:' + id, 404);
  const rv = prngFrom('inherit-voice:' + id, 505);

  const fA = parentA?.faceProfile || (parentA?.vector ? parentA : baseFaceProfile(parentA?.id ?? 'pA', parentA || {}));
  const fB = parentB?.faceProfile || (parentB?.vector ? parentB : baseFaceProfile(parentB?.id ?? 'pB', parentB || {}));
  const vA = parentA?.voiceProfile || baseVoiceProfile(parentA?.id ?? 'pA', { fem: fA.fem, age: fA.age });
  const vB = parentB?.voiceProfile || baseVoiceProfile(parentB?.id ?? 'pB', { fem: fB.fem, age: fB.age });

  const traits = opts.heritableTraits || null;
  const fem = opts.fem != null ? !!opts.fem : (traits?.fem != null ? !!traits.fem : r() < 0.5);
  const rawAge = opts.age ?? traits?.age ?? 0.22;
  const ageYears = rawAge > 2 ? rawAge : 16 + clamp01(rawAge) * 68;
  const age = clamp01((ageYears - 16) / 68);
  const isChild = opts.child != null ? !!opts.child : ageYears < 15;
  const uniformed = !!opts.uniformed;

  const skinMelanin = traits?.skinMelanin != null
    ? clamp01(lerp(inheritTrait(fA.skinMelanin, fB.skinMelanin, r, { lo: 0, hi: 1, h2: 0.94, sigma: 0.028 }), traits.skinMelanin, 0.5))
    : inheritTrait(fA.skinMelanin, fB.skinMelanin, r, { lo: 0, hi: 1, h2: 0.94, sigma: 0.028 });
  const skinUndertone = inheritTrait(fA.skinUndertone, fB.skinUndertone, r, { lo: -1, hi: 1, h2: 0.88, sigma: 0.08 });
  const skinRedness = inheritTrait(fA.skinRedness ?? 0.2, fB.skinRedness ?? 0.2, r, { lo: 0, hi: 0.6, h2: 0.65, sigma: 0.06 });

  const skullW = inheritTrait(fA.skullW, fB.skullW, r, { lo: 0.86, hi: 1.14, h2: 0.78, sigma: 0.028 });
  const skullD = inheritTrait(fA.skullD, fB.skullD, r, { lo: 0.88, hi: 1.12, h2: 0.76, sigma: 0.025 });
  const jawW = inheritTrait(fA.jawW, fB.jawW, r, { lo: 0.82, hi: 1.18, h2: 0.76, sigma: 0.036, bias: fem ? -0.025 : 0.025 });
  const jawTaper = inheritTrait(fA.jawTaper, fB.jawTaper, r, { lo: 0.84, hi: 1.16, h2: 0.74, sigma: 0.032 });
  const noseL = inheritTrait(fA.noseL, fB.noseL, r, { lo: 0.82, hi: 1.18, h2: 0.80, sigma: 0.034 });
  const noseW = inheritTrait(fA.noseW, fB.noseW, r, { lo: 0.80, hi: 1.20, h2: 0.80, sigma: 0.038 });
  const noseBridge = inheritTrait(fA.noseBridge, fB.noseBridge, r, { lo: -1, hi: 1, h2: 0.88, sigma: 0.10 });
  const noseTip = inheritTrait(fA.noseTip, fB.noseTip, r, { lo: -1, hi: 1, h2: 0.86, sigma: 0.11 });
  const eyeSpace = inheritTrait(fA.eyeSpace, fB.eyeSpace, r, { lo: 0.86, hi: 1.14, h2: 0.80, sigma: 0.025 });
  const eyeSize = inheritTrait(fA.eyeSize, fB.eyeSize, r, { lo: 0.86, hi: 1.14, h2: 0.78, sigma: 0.028 });
  const eyeTilt = inheritTrait(fA.eyeTilt, fB.eyeTilt, r, { lo: -0.16, hi: 0.16, h2: 0.78, sigma: 0.03 });
  const browH = inheritTrait(fA.browH, fB.browH, r, { lo: 0.82, hi: 1.18, h2: 0.76, sigma: 0.034, bias: fem ? 0.015 : -0.015 });
  const browArch = inheritTrait(fA.browArch, fB.browArch, r, { lo: -1, hi: 1, h2: 0.86, sigma: 0.11 });
  const lipF = inheritTrait(fA.lipF, fB.lipF, r, { lo: 0.78, hi: 1.24, h2: 0.78, sigma: 0.042, bias: fem ? 0.02 : -0.01 });
  const mouthW = inheritTrait(fA.mouthW, fB.mouthW, r, { lo: 0.84, hi: 1.16, h2: 0.74, sigma: 0.032 });
  const earSize = inheritTrait(fA.earSize, fB.earSize, r, { lo: 0.84, hi: 1.16, h2: 0.72, sigma: 0.032 });
  const earFlare = inheritTrait(fA.earFlare, fB.earFlare, r, { lo: 0, hi: 1, h2: 0.84, sigma: 0.06 });
  const cheek = inheritTrait(fA.cheek, fB.cheek, r, { lo: 0.82, hi: 1.18, h2: 0.78, sigma: 0.034 });

  const darkHairBias = Math.min(fA.hairShade ?? 0.4, fB.hairShade ?? 0.4) * 0.35 + ((fA.hairShade ?? 0.4) + (fB.hairShade ?? 0.4)) * 0.325;
  const hairShade = clamp01(darkHairBias + gauss(r) * 0.10 + (traits?.hairShadeBias ?? 0));
  const redAllele = clamp01(Math.max(fA.redAllele ?? 0.2, fB.redAllele ?? 0.2) * 0.65 + r() * 0.35);
  const darkEyeBias = Math.min(fA.eyeShade ?? 0.4, fB.eyeShade ?? 0.4) * 0.4 + ((fA.eyeShade ?? 0.4) + (fB.eyeShade ?? 0.4)) * 0.3;
  const eyeShade = clamp01(darkEyeBias + gauss(r) * 0.14 + (traits?.eyeShadeBias ?? 0));

  const freckles = clamp01(inheritTrait(fA.freckles ?? 0.05, fB.freckles ?? 0.05, r, { lo: 0, hi: 1, h2: 0.80, sigma: 0.06 }));
  const mole = r() < 0.44 ? { x: (r() - 0.5) * 0.09, y: (r() - 0.5) * 0.08, size: 0.3 + r() * 0.7 } : null;
  const wrinkles = clamp01(Math.pow(age, 1.35) * (0.72 + r() * 0.46));
  const asymmetry = clamp((fA.asymmetry + fB.asymmetry) * 0.25 + (r() - 0.5) * 0.036, -0.028, 0.028);

  const normHA = fA.height + (fA.fem ? 0.065 : -0.065);
  const normHB = fB.height + (fB.fem ? 0.065 : -0.065);
  const midAdultH = (normHA + normHB) * 0.5 + (fem ? -0.065 : 0.065) + gauss(r) * 0.042 + (traits?.heightBias ?? 0);
  const childScale = isChild ? clamp(0.58 + (ageYears / 15) * 0.36, 0.58, 0.94) : 1.0;
  const height = clamp(midAdultH * childScale, isChild ? 1.02 : (fem ? 1.50 : 1.60), fem ? 1.84 : 1.98);
  const build = inheritTrait(fA.build, fB.build, r, { lo: 0.80, hi: 1.24, h2: 0.68, sigma: 0.055, bias: (traits?.buildBias ?? 0) });

  const hairStyle = opts.hairStyle != null ? opts.hairStyle : Math.floor(r() * 7);
  const beardStyle = (!fem && !uniformed && !isChild && age > 0.12 && r() < 0.40) ? (1 + Math.floor(r() * 4)) : 0;
  const glasses = opts.glasses != null ? !!opts.glasses : r() < (0.12 + (fA.glasses ? 0.18 : 0) + (fB.glasses ? 0.18 : 0));

  const skinHex = skinHexFromMelanin(skinMelanin, skinUndertone, skinRedness);
  const hairHex = hairHexFromShade(hairShade, redAllele, age);
  const eyeHex = eyeHexFromShade(eyeShade);

  const faceProfile = {
    id, fem, age, skinMelanin, skinUndertone, skinRedness, skinHex,
    skullW, skullD, jawW, jawTaper, noseL, noseW, noseBridge, noseTip,
    eyeSpace, eyeSize, eyeTilt, browH, browArch, lipF, mouthW,
    earSize, earFlare, cheek, freckles, mole, wrinkles, asymmetry,
    hairStyle, hairShade, redAllele, hairHex, eyeShade, eyeHex,
    beardStyle, glasses, build, height,
  };
  faceProfile.vector = buildFaceVector(faceProfile);

  const normPitchA = vA.pitch - (vA.fem ? 1.04 : 0.80);
  const normPitchB = vB.pitch - (vB.fem ? 1.04 : 0.80);
  const inheritedPitchOffset = inheritTrait(normPitchA, normPitchB, rv, { lo: -0.22, hi: 0.22, h2: 0.82, sigma: 0.035 });
  const pitch = clamp((fem ? 1.04 : 0.80) + inheritedPitchOffset - age * 0.08 + (isChild ? 0.26 : 0) + (traits?.voicePitchBias ?? 0), 0.58, 1.52);
  const formant = inheritTrait(vA.formant, vB.formant, rv, { lo: 0.72, hi: 1.28, h2: 0.86, sigma: 0.035 });
  const rate = inheritTrait(vA.rate, vB.rate, rv, { lo: 0.76, hi: 1.26, h2: 0.80, sigma: 0.035 });
  const pitchRange = inheritTrait(vA.pitchRange, vB.pitchRange, rv, { lo: 0.12, hi: 0.48, h2: 0.78, sigma: 0.040 });
  const breathiness = clamp(inheritTrait(vA.breathiness, vB.breathiness, rv, { lo: 0, hi: 0.60, h2: 0.76, sigma: 0.040 }) + age * 0.08, 0, 0.65);
  const rasp = clamp(inheritTrait(vA.rasp, vB.rasp, rv, { lo: 0, hi: 0.55, h2: 0.76, sigma: 0.040 }) + age * 0.10, 0, 0.60);
  const houseKey = hash32(String(parentA?.id ?? 'a') + ':' + String(parentB?.id ?? 'b'), 909);
  const homeRegion = (houseKey & 1) ? vA.region : vB.region;
  const region = rv() < 0.92 ? homeRegion : (rv() < 0.97 ? (homeRegion === vA.region ? vB.region : vA.region) : REGIONS[Math.floor(rv() * REGIONS.length)]);
  const cadence = inheritTrait(vA.cadence, vB.cadence, rv, { lo: 0.75, hi: 1.25, h2: 0.82, sigma: 0.040 });
  const tic = rv() < 0.22 ? vA.tic : rv() < 0.44 ? vB.tic : VERBAL_TICS[Math.floor(rv() * VERBAL_TICS.length)];
  const ticFreq = tic === 'none' ? 0 : +(0.08 + rv() * 0.22).toFixed(4);
  const voiceSlot = hash32('vslot:' + id, 606) % 10000;
  const tail = clamp(((vA.vector?.[11] ?? 0.5) + (vB.vector?.[11] ?? 0.5)) * 0.42 + (rv() * 0.16), 0.15, 0.85);

  const voiceProfile = {
    id, fem, age,
    pitch: +pitch.toFixed(4),
    formant: +formant.toFixed(4),
    rate: +rate.toFixed(4),
    pitchRange: +pitchRange.toFixed(4),
    breathiness: +breathiness.toFixed(4),
    rasp: +rasp.toFixed(4),
    region,
    cadence: +cadence.toFixed(4),
    tic,
    ticFreq,
    voiceSlot,
  };
  voiceProfile.vector = buildVoiceVector(voiceProfile, tail);

  const pA = parentA?.personality || basePersonality(parentA?.id ?? 'pA');
  const pB = parentB?.personality || basePersonality(parentB?.id ?? 'pB');
  const rp = prngFrom('inherit-ocean:' + id, 707);
  const personality = {
    O: +inheritTrait(pA.O, pB.O, rp, { lo: 0.08, hi: 0.95, h2: 0.48, sigma: 0.14 }).toFixed(3),
    C: +inheritTrait(pA.C, pB.C, rp, { lo: 0.08, hi: 0.95, h2: 0.46, sigma: 0.14 }).toFixed(3),
    E: +inheritTrait(pA.E, pB.E, rp, { lo: 0.08, hi: 0.95, h2: 0.50, sigma: 0.14 }).toFixed(3),
    A: +inheritTrait(pA.A, pB.A, rp, { lo: 0.08, hi: 0.95, h2: 0.44, sigma: 0.14 }).toFixed(3),
    N: +inheritTrait(pA.N, pB.N, rp, { lo: 0.08, hi: 0.95, h2: 0.46, sigma: 0.14 }).toFixed(3),
  };

  const look = applyInheritedLook(opts.baseLook || null, { faceProfile, isChild, seed: id });

  return {
    id,
    faceProfile,
    voiceProfile,
    personality,
    look,
    meta: {
      inherited: true,
      parentAId: parentA?.id ?? null,
      parentBId: parentB?.id ?? null,
    },
  };
}

export function applyInheritedLook(baseLook, { faceProfile, isChild = false, seed = 'x' } = {}) {
  const f = faceProfile;
  const r = prngFrom('wardrobe:' + String(seed), 808);
  const suits = [0x1d2330, 0x2a2d33, 0x3a3f47, 0x21262e, 0x4a3b2e, 0x2e3a4a, 0x17191d, 0x5a5e66, 0x6b5a48, 0x2f2a3a];
  const shirts = [0xf2f2ee, 0xe8eef6, 0xf4efe3, 0xdfe7ef];
  const l = Array.isArray(baseLook) ? baseLook.slice() : [];
  if (l.length < 22) {
    l[1] = l[1] ?? suits[Math.floor(r() * suits.length)];
    l[2] = l[2] ?? shirts[Math.floor(r() * shirts.length)];
    l[11] = l[11] ?? (f.fem ? 3 : Math.floor(r() * 3));
    l[19] = l[19] ?? (f.fem ? Math.floor(r() * 3) : 0);
  }
  l[0] = f.skinHex;
  l[3] = f.hairHex;
  l[4] = +f.height.toFixed(3);
  l[5] = +f.build.toFixed(3);
  l[6] = f.fem ? 1 : 0;
  l[7] = f.hairStyle % 7;
  l[8] = f.glasses ? 1 : 0;
  l[9] = f.eyeHex;
  l[10] = (!f.fem && f.beardStyle > 1 && !isChild) ? 1 : 0;
  l[12] = +f.skullW.toFixed(3);
  l[13] = +f.jawW.toFixed(3);
  l[14] = +f.browH.toFixed(3);
  l[15] = +f.noseL.toFixed(3);
  l[16] = +f.lipF.toFixed(3);
  l[17] = +f.cheek.toFixed(3);
  l[18] = +f.age.toFixed(3);
  l[21] = isChild ? 1 : 0;
  return l;
}

export function inheritAppearance(G, childId, opts = {}) {
  const cid = personIdOf(childId);
  if (!cid) return null;

  const cache = G && typeof G === 'object' ? (G._heredityCache ||= new Map()) : null;
  if (cache && !opts.noCache && cache.has(cid)) return cache.get(cid);

  const visited = opts._visited || new Set();
  if (visited.has(cid)) {
    const fp = baseFaceProfile(cid, opts);
    const vp = baseVoiceProfile(cid, { fem: fp.fem, age: fp.age });
    return { id: cid, faceProfile: fp, voiceProfile: vp, personality: basePersonality(cid), look: applyInheritedLook(opts.baseLook, { faceProfile: fp, seed: cid }), meta: { inherited: false, cycleGuard: true } };
  }
  visited.add(cid);

  const traits = opts.heritableTraits ?? readHeritableTraits(G, cid);
  const fam = opts.family ?? readFamilyOf(G, cid);

  let pA = opts.parentA || null;
  let pB = opts.parentB || null;
  if (!pA && fam?.motherId) pA = inheritAppearance(G, fam.motherId, { _visited: visited, fem: true });
  if (!pB && fam?.fatherId) pB = inheritAppearance(G, fam.fatherId, { _visited: visited, fem: false });

  let result;
  if (pA && pB) {
    result = inheritAppearanceFromParents(pA, pB, cid, {
      ...opts,
      heritableTraits: traits,
      fem: opts.fem ?? traits?.fem ?? fam?.fem,
      age: opts.age ?? traits?.age ?? fam?.age,
    });
  } else {
    const fp = baseFaceProfile(cid, {
      ...opts,
      fem: opts.fem ?? traits?.fem ?? fam?.fem,
      age: opts.age ?? traits?.age ?? fam?.age,
      skinMelanin: traits?.skinMelanin,
      skinUndertone: traits?.skinUndertone,
      hairShade: traits?.hairShade,
      eyeShade: traits?.eyeShade,
      redAllele: traits?.redAllele,
    });
    const vp = baseVoiceProfile(cid, { fem: fp.fem, age: fp.age, region: traits?.region });
    const personality = traits?.personality ? { ...basePersonality(cid), ...traits.personality } : basePersonality(cid);
    const look = applyInheritedLook(opts.baseLook, { faceProfile: fp, isChild: !!(opts.child ?? (fp.age < 0.02)), seed: cid });
    result = {
      id: cid,
      faceProfile: fp,
      voiceProfile: vp,
      personality,
      look,
      meta: { inherited: false, parentAId: fam?.motherId ?? null, parentBId: fam?.fatherId ?? null },
    };
  }

  if (cache && !opts.noCache) cache.set(cid, result);
  return result;
}

export function inheritPersonality(G, childId, opts = {}) {
  const app = inheritAppearance(G, childId, opts);
  return app ? app.personality : null;
}

export function hereditaryVoiceStyle(G, npc, baseStyle, context = null) {
  if (!G || !npc || !baseStyle) return baseStyle;
  const cid = personIdOf(npc);
  if (!cid) return baseStyle;
  const fam = readFamilyOf(G, cid);
  if (!fam || (!fam.motherId && !fam.fatherId)) return baseStyle;
  const app = inheritAppearance(G, cid, {
    fem: npc.look?.[6] ?? npc.p?.look?.[6],
    age: npc.look?.[18] ?? npc.p?.look?.[18],
  });
  if (!app?.voiceProfile) return baseStyle;
  if (context && !app.meta?.inherited) return baseStyle;
  const vp = app.voiceProfile;
  if (context) {
    // The inherited profile is the person's voice identity. Preserve the listener's
    // speech-speed setting, age, accent and the pitch shift used for fallback voices.
    const inheritedChildOffset = app.look?.[21] ? 0.26 : 0;
    const childOffset = context.kid ? 0.32 : 0;
    const pitch = vp.pitch - inheritedChildOffset + (context.shift || 0) + childOffset + (context.accentPitch || 0);
    const rate = vp.rate * (context.rateMultiplier ?? 1);
    // Give heredity priority while retaining a small amount of individual variation.
    const inheritedPitch = clamp(pitch, 0.3, 1.9);
    const inheritedRate = clamp(rate, 0.6, 2.4);
    return {
      ...baseStyle,
      profile: vp,
      pitch: clamp(baseStyle.pitch * 0.15 + inheritedPitch * 0.85, 0.3, 1.9),
      rate: clamp(baseStyle.rate * 0.15 + inheritedRate * 0.85, 0.6, 2.4),
    };
  }
  return {
    ...baseStyle,
    profile: vp,
    pitch: clamp(baseStyle.pitch * 0.35 + vp.pitch * 0.65, 0.3, 1.9),
    rate: clamp(baseStyle.rate * 0.4 + vp.rate * 0.6, 0.6, 2.4),
  };
}

export const faceProfileDistance = (a, b) => profileDistance(a?.faceProfile?.vector ?? a?.vector ?? a, b?.faceProfile?.vector ?? b?.vector ?? b);
export const voiceProfileDistance = (a, b) => profileDistance(a?.voiceProfile?.vector ?? a?.vector ?? a, b?.voiceProfile?.vector ?? b?.vector ?? b);
