// Photo-scanned surfaces. On Medium and above the material library's painted textures give way to scans of the real
// thing (CC0, from Poly Haven and ambientCG; see assets/surfaces/CREDITS.md): cut stone, marble, plaster and stucco, oak, walnut and
// parquet, brick, granite flags, asphalt, gravel and turf, slate and patinated copper, leather, velvet, linen and bark,
// each laid at its true size. A material keeps its designed colour and sheen on average (the scan's mean is matched
// to the painted one), so every room still looks as it was laid out, now with the grain, joints, pores and wear of the
// real material: in its colour, in its relief (normal map) and in how it holds light (ambient occlusion and roughness).
// Patterned surfaces (a carpet's stars, a damask's ogee, the coffers of the dome) keep their pattern and take only the
// weave of the scan. Low keeps the painted textures and fetches nothing; phones on Medium take the 512 px set.
import * as THREE from 'three';

// material → [scan, options]. relief: the painted pattern stays and only the scan's relief and shading are taken.
// normal: strength of the relief.
const USE = {
  // marble, granite and the Capitol's cut stone
  // (laid_: real marble or concrete cut into the room's own tiles, at the size the room was designed with)
  marble: ['laid_marble'], marbleWall: ['laid_marble'], marbleRouge: ['laid_marble'], checker: ['laid_checker'], granite: ['granite_tile'],
  ashlar: ['sandstone_blocks_08'], ashlarIn: ['sandstone_blocks_08'], offGrey: ['sandstone_blocks_08'],
  // plaster inside, stucco on the office fronts
  plaster: ['painted_plaster_wall'], plasterSage: ['painted_plaster_wall'], plasterRed: ['painted_plaster_wall'], plasterBlue: ['painted_plaster_wall'],
  ceiling: ['painted_plaster_wall'], creamWall: ['painted_plaster_wall'], offCream: ['white_stucco_02'], offRed: ['white_stucco_02'],
  // wood: panelling, floors and furniture
  panel: ['wooden_panels'], woodPanel: ['wooden_panels'], woodFloor: ['herringbone_parquet'], parquetV: ['diagonal_parquet'],
  wood: ['wood_table_001'], woodDark: ['dark_wood'], walnut: ['american_walnut_veneer'], ebony: ['flamed_black_veneer'],
  // brick, streets and yards, lawns and beds
  brick: ['red_brick'], offBrick: ['red_brick'], pavers: ['laid_granite'], asphalt: ['asphalt_01'], concrete: ['laid_concrete'],
  gravel: ['gravel_floor'], grass: ['leafy_grass'], field: ['aerial_grass_rock'], soil: ['brown_mud_02'],
  hedge: ['dry_decay_leaves', { normal: 1.4 }], leaf: ['dry_decay_leaves', { normal: 1.4 }], bark: ['bark_willow'], treeBark: ['bark_willow', { normal: 1.2 }],
  // roofs: slate, and copper gone green
  roofSlate: ['roof_slates_03'], roofCopper: ['green_metal_rust'], copper: ['green_metal_rust'],
  // leather and cloth
  leather: ['brown_leather'], leatherGreen: ['brown_leather'], leatherBrown: ['brown_leather'],
  fabricRed: ['quatrefoil_jacquard_fabric'], fabricBlue: ['quatrefoil_jacquard_fabric'], velvetRed: ['velour_velvet'], velvetBlue: ['velour_velvet'],
  burlap: ['hessian_230'], baize: ['scuba_suede'],
  // patterns kept, weave taken
  carpetBlue: ['poly_wool_herringbone', { relief: true }], carpetRed: ['poly_wool_herringbone', { relief: true }], carpetGreen: ['poly_wool_herringbone', { relief: true }],
  damaskRed: ['rough_linen', { relief: true }], damaskGreen: ['rough_linen', { relief: true }], damaskBlue: ['rough_linen', { relief: true }], damaskBrown: ['rough_linen', { relief: true }],
  domeIn: ['painted_plaster_wall', { relief: true }],
};

// which files each graphics tier takes: colour, relief, shading (AO / roughness). About 64 MB of graphics memory on
// Medium (phones), 220 MB on High and 390 MB on Ultra; a phone downloads about 3 MB
const RES = { medium: ['512', '256', '256'], high: ['1k', '512', '256'], ultra: ['1k', '1k', '512'] };
const V = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch (e) { return ''; } })();
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

// the mean of a painted (canvas) texture: linear colour, or the roughness channel
function canvasMean(t, rough) {
  const img = t?.image; if (!img || !img.getContext) return null;
  try {
    const w = img.width, h = img.height, d = img.getContext('2d').getImageData(0, 0, w, h).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 12) { if (rough) g += d[i + 1] / 255; else { r += LIN[d[i]]; g += LIN[d[i + 1]]; b += LIN[d[i + 2]]; } n++; }
    return rough ? g / n : [r / n, g / n, b / n];
  } catch (e) { return null; }
}

function image(url) {
  const im = new Image(); im.decoding = 'async'; im.src = url;
  return (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; })).then(() => im);
}

// Start fetching the scans for this device. Returns { done, apply(materials) }: done settles when every image is in
// hand; apply lays them on the given materials (the library, and any outside it such as the trees' bark).
export function loadSurfaces(R, base = 'assets/surfaces/') {
  const res = RES[R.qualityName]; if (!res) return null;
  const aniso = Math.min(R.qualityName === 'medium' ? 4 : 8, R.r.capabilities.getMaxAnisotropy?.() || 1);
  const q = V ? '?v=' + encodeURIComponent(V) : '';
  const T = {};   // scan → { d, n, a } base textures, and its record from the manifest
  let man = null;
  const done = fetch(base + 'surfaces.json' + q).then((r) => r.json()).then(async (m) => {
    man = m;
    const need = [...new Set(Object.values(USE).map((u) => u[0]))].filter((s) => m.sets[s]);
    const jobs = [];
    for (const s of need) for (const [k, r, srgb] of [['d', res[0], true], ['n', res[1], false], ['a', res[2], false]]) {
      const relief = Object.values(USE).every((u) => u[0] !== s || u[1]?.relief);
      if (k === 'd' && relief) continue;   // a scan used only for its weave: no colour needed
      jobs.push([s, k, `${base}${s}_${k}_${r}.webp${q}`, srgb]);
    }
    // a few at a time, so the first ones are in hand early and the connection is not swamped
    let i = 0;
    const worker = async () => { while (i < jobs.length) { const [s, k, url, srgb] = jobs[i++];
      try { const t = new THREE.Texture(await image(url)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; (T[s] ||= {})[k] = t; }
      catch (e) { console.warn('surfaces: missing', url); } } };
    await Promise.all(Array.from({ length: 6 }, worker));
    return Object.keys(T).length;
  });

  const lay = (mat, key) => {
    const u = USE[key]; if (!u || !mat || mat.userData.surface) return 0;
    const [s, o = {}] = u, S = T[s], info = man?.sets?.[s];
    if (!S?.n || !S?.a || !info || (!o.relief && !S.d)) return 0;
    // the scan at its true size: the world's texture coordinates are in units of the material's own tile. A laid
    // floor is cut to the room's own design, so it spans exactly one of the material's tiles
    const um = mat.userData.uvm || [mat.userData.uv || 1, mat.userData.uv || 1];
    const rep = info.fit ? new THREE.Vector2(1, 1) : new THREE.Vector2(um[0] / info.size[0], um[1] / info.size[1]);
    const clone = (t) => { const c = t.clone(); c.repeat.copy(rep); return c; };
    const arm = clone(S.a); arm.channel = 0;   // JAP-60: aoMap reads its UV channel; an undefined channel compiles as uvundefined and fails the shader
    if (!o.relief) {
      // the designed colour and sheen, on average: the painted texture's mean times the material's colour
      const pm = mat.map ? canvasMean(mat.map, false) : [1, 1, 1];
      if (pm) { const c = mat.color; c.setRGB(c.r * pm[0] / Math.max(1e-4, info.mean[0]), c.g * pm[1] / Math.max(1e-4, info.mean[1]), c.b * pm[2] / Math.max(1e-4, info.mean[2])); }
      const pr = mat.roughnessMap ? canvasMean(mat.roughnessMap, true) : 1;
      if (pr != null) mat.roughness = THREE.MathUtils.clamp(mat.roughness * pr / Math.max(0.05, info.rough), 0.04, 4);
      mat.map = clone(S.d); mat.roughnessMap = arm;
    }
    mat.normalMap = clone(S.n); const ns = o.normal || 1; mat.normalScale.set(ns, ns);
    // the scan's ambient occlusion darkens only the light that comes from all around; heavily shaded scans are taken
    // gently, so a lawn or a road is no darker on average than it was
    mat.aoMap = arm; mat.aoMapIntensity = Math.min(1, 0.12 / Math.max(0.01, 1 - (info.ao ?? 1)));
    mat.userData.surface = s; mat.needsUpdate = true;
    return 1;
  };
  const apply = (mats, upload = false) => {
    let n = 0;
    for (const [k, m] of Object.entries(mats)) { n += lay(m, k); if (m?.userData?.dry) n += lay(m.userData.dry, k); }
    // send every image to the graphics card now, behind the loading screen, rather than the first time a room with
    // it comes into view (each material's copy shares the one image on the card)
    if (upload) for (const S of Object.values(T)) for (const t of Object.values(S)) { try { R.r.initTexture(t); } catch (e) { } }
    return n;
  };
  return { done, apply };
}
