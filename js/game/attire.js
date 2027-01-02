// JAP-105: civilian clothing by means. Every civilian's clothes fall into a material tier that follows
// their standing (influence, office, trade): prosperous citizens wear tailored wool and silk with a clean,
// saturated colour and a soft sheen; ordinary citizens wear plain cloth; citizens of small means wear worn,
// faded cloth; the poorest wear coarse, faded, dulled cloth. Uniforms, robes and statues are never touched.
// The tier is remembered per look array (a WeakMap), so level-of-detail rebuilds keep the same cloth.

const TIERS = new WeakMap();

// tier: 3 prosperous (tailored wool / silk), 2 ordinary, 1 worn, 0 coarse
export const CLOTH_TIERS = [
  { name: 'coarse', fade: 0.42, dull: 0.80, rough: 0.16 },
  { name: 'worn', fade: 0.24, dull: 0.90, rough: 0.08 },
  { name: 'ordinary', fade: 0.0, dull: 1.0, rough: 0.0 },
  { name: 'prosperous', fade: -0.06, dull: 1.05, rough: -0.14 },
];

const PROSPEROUS = /governor|senator|speaker|justice|secretary|chief of staff|counsel|leader|president|envoy|owner|bureau chief|editor|registered agent|deputy to the sovereign|chair/i;
const MODEST = /widow|former clerk|worker|labou?rer|washer|porter|dock|miner|farmhand|servant|maid|beggar|pedlar|peddler|seamstress|stable/i;

function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }

// standing -> tier, from the person's own record
export function wealthTierOf(n) {
  const p = n?.p || {};
  const role = String(p.role || n?.role || n?.title || '');
  const kind = String(p.kind || '');
  const inf = Number(p.influence);
  let score = Number.isFinite(inf) ? inf / 100 : 0.35 + hash(n?.name || '') * 0.3;
  if (kind === 'member' || kind === 'envoy' || kind === 'press') score += 0.25;
  if (PROSPEROUS.test(role)) score += 0.3;
  if (MODEST.test(role)) score -= 0.3;
  if (score >= 0.62) return 3;
  if (score >= 0.34) return 2;
  if (score >= 0.16) return 1;
  return 0;
}

export function rememberTier(look, tier) { if (Array.isArray(look)) TIERS.set(look, tier); }

// street crowds have no personal record: a stable spread across the tiers, weighted to ordinary means
export function crowdTier(look, seed) {
  const h = hash('crowd:' + seed + ':' + (Array.isArray(look) ? look.slice(0, 4).join(',') : ''));
  return h < 0.16 ? 0 : h < 0.40 ? 1 : h < 0.82 ? 2 : 3;
}

function tierFor(lookArr, opts) {
  if (opts && Number.isInteger(opts.wealthTier)) return opts.wealthTier;
  if (Array.isArray(lookArr) && TIERS.has(lookArr)) return TIERS.get(lookArr);
  return null;
}

// which vertices are cloth
function clothMask(geo) {
  const n = geo.attributes.position.count, mask = new Uint8Array(n);
  const mats = geo.userData?.mats;
  if (Array.isArray(mats) && geo.groups?.length) {
    // realistic body: one group per piece, cloth pieces named people:cloth:*
    for (const g of geo.groups) {
      const m = mats[g.materialIndex];
      if (!m || !/^people:cloth:(suit|fsuit|shirt|blouse|ftrouser|pants|sweater|ftee|tee)\.webp/.test(m.name || '')) continue;
      for (let i = g.start; i < g.start + g.count && i < geo.index.count; i++) mask[geo.index.getX(i)] = 1;
    }
    return mask;
  }
  const str = geo.attributes.aStr, rough = geo.attributes.aRough;
  for (let i = 0; i < n; i++) {
    const s = str ? str.getX(i) : 2;
    mask[i] = s > 1.5 && s < 4.5 && !(rough && rough.getX(i) > 1.5) ? 1 : 0;
  }
  return mask;
}

// apply the tier to a finished character geometry (vertex colours + roughness on cloth vertices only)
export function applyClothTier(geo, lookArr, L, opts = {}) {
  try {
    if (!geo || !L || L.uniform || opts.material || geo.userData.clothTier) return;   // uniforms, robes, bronze/stone statues keep their own cloth
    const tier = tierFor(lookArr, opts);
    if (tier == null || tier === 2) return;
    const T = CLOTH_TIERS[Math.max(0, Math.min(3, tier))];
    const col = geo.attributes.color, str = geo.attributes.aStr, rough = geo.attributes.aRough;
    if (!col) return;
    const mask = clothMask(geo);
    for (let i = 0; i < col.count; i++) {
      if (!mask[i]) continue;
      let r = col.getX(i), g = col.getY(i), b = col.getZ(i);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const f = T.fade;
      if (f > 0) { const gr = lum * 0.62 + 0.24; r += (gr - r) * f; g += (gr - g) * f; b += (gr * 0.96 - b) * f; }
      r *= T.dull; g *= T.dull; b *= T.dull;
      if (tier === 3) { const l2 = 0.299 * r + 0.587 * g + 0.114 * b; r = l2 + (r - l2) * 1.08; g = l2 + (g - l2) * 1.08; b = l2 + (b - l2) * 1.08; }
      col.setXYZ(i, Math.min(1, Math.max(0, r)), Math.min(1, Math.max(0, g)), Math.min(1, Math.max(0, b)));
      if (rough && rough.getX(i) <= 1.5) rough.setX(i, Math.min(1, Math.max(0.22, rough.getX(i) + T.rough)));
      if (str && tier === 3 && str.getX(i) > 1.5 && str.getX(i) < 4.5) str.setX(i, 4);   // prosperous: silk sheen
      if (str && tier === 0 && str.getX(i) > 1.5 && str.getX(i) < 4.5) str.setX(i, 3);   // coarse: plain cotton
    }
    col.needsUpdate = true; if (rough) rough.needsUpdate = true; if (str) str.needsUpdate = true;
    geo.userData.clothTier = T.name;
  } catch (e) { console.warn('cloth tier', e); }
}

// ------------------------------------------------------------------ Per-citizen deterministic attire variety
// Replaces identical party/default purple ties & uniform suit cuts with individualized clothing driven by
// citizen id/name/seed, role, wealth tier, and setting. Strictly preserves military/naval uniforms, robes,
// Capitol Police, foreign envoys, and sports kits.

const ATTIRE_CACHE = new WeakMap();

const TIE_COLORS = [
  0x7a2330, // burgundy
  0x1d3152, // navy
  0x244636, // forest green
  0x5e1b22, // oxblood
  0x363b42, // charcoal
  0x35506e, // slate blue
  0x8a4326, // rust
  0x8e6b43, // camel
  0x1e545c, // deep teal
  0x4f2c52, // dark plum
  0x182338, // midnight
  0x4c5434, // olive
  0x6b727a, // silver-grey
  0x9a6d28, // ochre
  0x4a3123, // espresso brown
  0x2d4a68, // steel blue
  0x8f242c, // crimson
  0x1f3d2e, // hunter green
  0x2f3564, // indigo
  0x7d452c, // copper
  0x3e2438, // aubergine
  0x535c66, // pewter
  0x3a281e, // dark walnut
  0x6e273d, // claret
];

const TIE_ACCENTS = [
  0xd8cfc0, 0xc8a96e, 0x8ea6c2, 0xd4b898, 0x242830, 0xe8e4dc, 0xb88b5a, 0x7b96a8,
];

const SUIT_COLORS = [
  0x262930, // charcoal
  0x1e2a3d, // classic navy
  0x353a42, // slate grey
  0x3d3630, // espresso
  0x494037, // warm taupe-brown
  0x2e3631, // olive charcoal
  0x19202e, // midnight blue
  0x4c5057, // medium grey
  0x3b2c2a, // dark umber
  0x2a3648, // steel navy
  0x544a3f, // tweed brown
  0x323b38, // pine slate
  0x443238, // muted burgundy wool
  0x5c5850, // warm heather grey
  0x232d38, // dark petrol
  0x635848, // sand tweed
];

const TROU_COLORS = [
  0x2a2d34, 0x3b3834, 0x222b38, 0x4b463e, 0x343a3e, 0x564e42, 0x2e332e, 0x423b36,
];

const SHIRT_COLORS = [
  0xf5f4f0, // crisp white
  0xdce7f2, // powder blue
  0xf2ede0, // ivory
  0xe4e7eb, // pale grey
  0xf2e4e4, // faint rose
  0xefe8d8, // cream
  0xe2ebe4, // pale sage
  0xd5e1ee, // ice blue
  0xeae5ef, // soft lavender-white
  0xece6dc, // ecru
];

const FEM_BLOUSE = [
  0xf4f1ea, 0xd8e4ef, 0xe8d7d5, 0xdce6dc, 0xefe3c8, 0x2c3c54, 0x6b2c38, 0x2d4a46, 0x493c52, 0x545962,
];

const FEM_JACKET = [
  0x262c38, 0x4a2a32, 0x2c3d36, 0x3b3835, 0x23334a, 0x52483e, 0x3e3248, 0x4c525a, 0x5c3e32, 0x2a3f46,
];

const FEM_SKIRT = [
  0x242830, 0x383430, 0x1e2838, 0x463d34, 0x2c3632, 0x3d2e32, 0x4e4840, 0x2a323e,
];

const POCKET_SQUARES = [
  0xf2efe8, 0xd9e4f0, 0xc9b08a, 0x8e3b46, 0x3c5875, 0xdfd8c8,
];

function hashU32(str, salt = 0) {
  let h = (2166136261 ^ (salt | 0)) >>> 0;
  const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const CASUAL_ROLE = /^(town|worker|wander|tourist|student|diner|citizen|resident)$/i;
const FORMAL_ROLE = /^(member|senator|rep|cabinet|staff|press|chair|speaker|counsel|minister|governor)$/i;

export function personalizeAttire(n, look, opts = {}) {
  if (!Array.isArray(look)) return null;
  if (ATTIRE_CACHE.has(look)) return ATTIRE_CACHE.get(look);

  // Strictly preserve uniforms, military service dress, robes, Capitol Police, foreign envoys, and sports kits
  const uniform = look[29] || 0;
  const svc = look[33] || 0;
  const role = String(n?.role || n?.p?.role || '').toLowerCase();
  const title = String(n?.title || n?.p?.title || '');
  if (uniform || svc || opts.kit || role === 'guard' || role === 'police' || role === 'envoy' || /^Envoy of /i.test(title)) {
    return null;
  }

  const key = `${n?.id ?? ''}|${n?.name ?? n?.p?.name ?? ''}|${n?.seed ?? 0}`;
  const h0 = hashU32(key, 11);
  const h1 = hashU32(key, 29);
  const h2 = hashU32(key, 53);
  const h3 = hashU32(key, 89);
  const h4 = hashU32(key, 131);
  const h5 = hashU32(key, 197);
  const u = (h) => (h >>> 0) / 4294967296;

  const fem = !!look[6];
  const tier = wealthTierOf(n);
  const isCasual = CASUAL_ROLE.test(role) || /worker|clerk|shop|barista|student|neighbour|neighbor|driver|mechanic/i.test(title);
  const isFormal = !isCasual && (FORMAL_ROLE.test(role) || tier >= 3);

  // Pick individual suit, shirt, trousers, tie & fabric pattern
  let suit = SUIT_COLORS[h0 % SUIT_COLORS.length];
  let shirt = SHIRT_COLORS[h1 % SHIRT_COLORS.length];
  let trou = u(h2) < (isCasual ? 0.58 : 0.34) ? TROU_COLORS[(h2 >>> 4) % TROU_COLORS.length] : suit;
  const tie = TIE_COLORS[h3 % TIE_COLORS.length];
  const tiePattern = (h3 >>> 8) % 5; // 0 solid, 1 regimental diagonal, 2 pin dots, 3 twill, 4 club stripe
  const tieAccent = TIE_ACCENTS[(h3 >>> 12) % TIE_ACCENTS.length];
  // Suit fabric weave: 0 smooth worsted, 5 pinstripe, 6 tweed/herringbone
  const fabRoll = u(h4);
  const fabricPattern = fabRoll < 0.52 ? 0 : fabRoll < 0.78 ? 5 : 6;
  const fabricAccent = fabricPattern === 5 ? 0xd2d6dc : 0x6a645c;

  // Pocket square: only ~36% of formal men wear one, and in varied tones rather than identical white bars
  const noPocketSquare = u(h5) > (isFormal ? 0.38 : 0.16);
  const pocketSquare = POCKET_SQUARES[(h5 >>> 6) % POCKET_SQUARES.length];

  // Suit cut & jacket-off / open-collar variety
  if (fem) {
    const wRoll = u(h4 ^ h1);
    // look[19]: 0 blouse_skirt, 1 skirt_suit, 2 trouser_suit
    look[19] = isCasual ? (wRoll < 0.58 ? 0 : wRoll < 0.80 ? 2 : 1) : (wRoll < 0.32 ? 0 : wRoll < 0.66 ? 1 : 2);
    suit = FEM_JACKET[h0 % FEM_JACKET.length];
    shirt = FEM_BLOUSE[h1 % FEM_BLOUSE.length];
    trou = look[19] === 0 ? FEM_SKIRT[h2 % FEM_SKIRT.length] : (u(h2) < 0.35 ? FEM_SKIRT[h2 % FEM_SKIRT.length] : suit);
  } else {
    const mRoll = u(h4 ^ h2);
    // look[11]: 0 suit_open (no tie), 1 suit_tie, 5 shirt_sleeves (jacket off), 6 jumper (sweater)
    if (isCasual) {
      look[11] = mRoll < 0.36 ? 5 : mRoll < 0.60 ? 6 : mRoll < 0.85 ? 0 : 1;
    } else if (isFormal) {
      look[11] = mRoll < 0.68 ? 1 : mRoll < 0.90 ? 0 : (mRoll < 0.95 ? 5 : 6);
    } else {
      look[11] = mRoll < 0.42 ? 1 : mRoll < 0.68 ? 0 : mRoll < 0.85 ? 5 : 6;
    }
  }

  look[1] = suit;
  look[2] = shirt;
  look[20] = trou;

  const profile = {
    suit, shirt, trou, tie, tiePattern, tieAccent,
    fabricPattern, fabricAccent, noPocketSquare, pocketSquare,
  };
  ATTIRE_CACHE.set(look, profile);
  return profile;
}

export function attireOf(look) {
  return Array.isArray(look) ? (ATTIRE_CACHE.get(look) || null) : null;
}
