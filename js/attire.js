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
