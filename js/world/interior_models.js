// VENUS-MODELS: Cached loader for the Sketchfab furniture models in assets/models/interiors/.
// Models are Meshopt-compressed GLBs with WebP textures (see CREDITS.md beside them, CC BY 4.0).
// GLTFLoader and MeshoptDecoder are vendored under js/vendor/three (three r170, same files as the military models) so they load offline.
// Every model is normalised once: manifest scale applied, footprint centred on x/z, grounded (bbox min y = 0).
// After the world loads, used models are fetched and parsed one at a time during idle periods.
// Instances share geometry and materials with the cached template; repeated items are drawn as InstancedMesh.
// Nothing here throws: a failed load resolves to null and the caller keeps its procedural furniture.
import * as THREE from 'three';
// Addons are imported on first use, so headless Node audits that load the world never touch them.
const ADDONS = new URL('../vendor/three/', import.meta.url);
const BASE = new URL('../../assets/models/interiors/', import.meta.url);

let manifestPromise = null;
let loaderPromise = null;
const templates = new Map();   // slug -> Promise<template | null>
const readyTemplates = new Map();
const failed = new Set();
const readySet = new Set();

const isBrowser = typeof HTMLElement !== 'undefined' && typeof window !== 'undefined';

export function interiorIdle() {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 250 });
    else setTimeout(resolve, 16);
  });
}

function getLoader() {
  if (!loaderPromise) {
    loaderPromise = Promise.all([
      import(new URL('loaders/GLTFLoader.js', ADDONS).href),
      import(new URL('libs/meshopt_decoder.module.js', ADDONS).href),
      import(new URL('utils/BufferGeometryUtils.js', ADDONS).href),
    ]).then(([{ GLTFLoader }, { MeshoptDecoder }, { mergeGeometries }]) => {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return { loader, mergeGeometries };
    });
    loaderPromise.catch(() => { loaderPromise = null; });
  }
  return loaderPromise;
}

function loadManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch(new URL('manifest.json', BASE)).then((r) => {
      if (!r.ok) throw new Error('manifest ' + r.status);
      return r.json();
    }).then((m) => {
      const map = new Map();
      for (const a of m.assets || []) map.set(a.slug, a);
      return map;
    }).catch((e) => { console.warn('[interior_models] manifest unavailable', e); manifestPromise = null; return null; });
  }
  return manifestPromise;
}

function exactBounds(model, filter = null) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (!filter || filter(v)) box.expandByPoint(v);
    }
  });
  return box;
}

const uvName = (texture) => {
  const ch = texture?.channel || 0;
  return ch === 0 ? 'uv' : 'uv' + ch;
};

// Bake transform and dequantise into plain float attributes, compatible across all parts of a model.
function bakeGeometry(mesh, rootInverse) {
  const src = mesh.geometry;
  const p = src.attributes.position, n = src.attributes.normal;
  const m = new THREE.Matrix4().multiplyMatrices(rootInverse, mesh.matrixWorld);
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const mat = mesh.material;
  const count = p.count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(m);
    pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
    if (n) {
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z;
    }
  }
  const indexCount = src.index ? src.index.count : count;
  const indices = new Uint32Array(indexCount);
  for (let i = 0; i < indexCount; i++) indices[i] = src.index ? src.index.getX(i) : i;
  if (m.determinant() < 0) {
    for (let i = 0; i + 2 < indexCount; i += 3) {
      const t = indices[i + 1]; indices[i + 1] = indices[i + 2]; indices[i + 2] = t;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  // One UV channel per kind of map keeps models with several source UV sets correct after atlasing.
  const channels = [mat?.map, mat?.normalMap, mat?.roughnessMap || mat?.metalnessMap, mat?.aoMap, mat?.emissiveMap];
  const all = channels.map((t) => src.getAttribute(uvName(t)) || src.getAttribute('uv') || null);
  for (let c = 0; c < 5; c++) {
    const a = all[c];
    const arr = new Float32Array(count * 2);
    if (a) for (let i = 0; i < count; i++) { arr[i * 2] = a.getX(i); arr[i * 2 + 1] = a.getY(i); }
    g.setAttribute(c === 0 ? 'uv' : 'uv' + c, new THREE.BufferAttribute(arr, 2));
  }
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  if (!n) g.computeVertexNormals();
  return g;
}

// Remove UV channels that duplicate the first one or are unused by the material.
function compactUVs(g, mat) {
  const keys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
  const channelFor = { map: 0, normalMap: 1, roughnessMap: 2, metalnessMap: 2, aoMap: 3, emissiveMap: 4 };
  const base = g.attributes.uv;
  const remap = new Map([[0, 0]]);
  const keep = [base];
  for (const k of keys) {
    const t = mat[k];
    if (!t) continue;
    const c = channelFor[k];
    if (!remap.has(c)) {
      const a = g.attributes['uv' + c];
      let same = -1;
      for (let j = 0; j < keep.length; j++) {
        const b = keep[j];
        let eq = true;
        for (let i = 0; i < a.array.length; i++) if (Math.abs(a.array[i] - b.array[i]) > 1e-6) { eq = false; break; }
        if (eq) { same = j; break; }
      }
      if (same >= 0) remap.set(c, same);
      else { remap.set(c, keep.length); keep.push(a); }
    }
    t.channel = remap.get(c);
  }
  for (let c = 1; c < 5; c++) g.deleteAttribute('uv' + c);
  for (let j = 1; j < keep.length; j++) g.setAttribute('uv' + j, keep[j]);
}

function merge(list, mergeGeometries) {
  if (list.length === 1) return list[0];
  const out = mergeGeometries(list, false);
  if (!out) throw new Error('geometry merge failed');
  for (const g of list) g.dispose();
  return out;
}

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d canvas');
  return { c, ctx };
}

function imageSize(t) {
  const im = t?.image;
  return im ? [im.width || im.videoWidth || 0, im.height || im.videoHeight || 0] : [0, 0];
}

const MAP_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];

// Different materials cannot share one mesh. Pack their textures into atlases so a multi-material model
// becomes a single material (and a single draw call) without losing its textures.
async function makeAtlas(parts, slug, mergeGeometries) {
  if (!isBrowser) return null;
  const mats = parts.map((p) => p.material);
  if (mats.some((m) => !m?.isMeshStandardMaterial || m.transparent || m.alphaTest > 0 || m.vertexColors)) return null;
  for (const p of parts) {
    for (let c = 0; c < 5; c++) {
      const a = p.geometry.attributes[c ? 'uv' + c : 'uv'];
      if (!a) continue;
      // Only check channels that this material actually samples.
      const used = MAP_KEYS.some((k) => p.material[k] && ({ map: 0, normalMap: 1, roughnessMap: 2, metalnessMap: 2, aoMap: 3, emissiveMap: 4 }[k] === c));
      if (!used) continue;
      for (let i = 0; i < a.array.length; i++) if (a.array[i] < -0.001 || a.array[i] > 1.001) return null;
    }
  }

  let tile = 64;
  for (const m of mats) for (const k of MAP_KEYS) {
    const [w, h] = imageSize(m[k]);
    tile = Math.max(tile, Math.min(1024, Math.max(w, h)));
  }
  const cols = Math.ceil(Math.sqrt(parts.length));
  const rows = Math.ceil(parts.length / cols);
  const maxTex = 2048;
  while (tile > 64 && (cols * tile > maxTex || rows * tile > maxTex)) tile /= 2;
  const W = cols * tile, H = rows * tile;
  const pad = Math.max(2, Math.min(8, tile / 32));
  const inner = tile - pad * 2;
  const origin = (i) => [(i % cols) * tile, Math.floor(i / cols) * tile];

  const sampleCache = new Map();
  const pixels = (t) => {
    if (!t?.image) return null;
    const key = t.image;
    if (!sampleCache.has(key)) {
      const { ctx } = canvas2d(inner, inner);
      ctx.drawImage(t.image, 0, 0, inner, inner);
      sampleCache.set(key, ctx.getImageData(0, 0, inner, inner).data);
    }
    return sampleCache.get(key);
  };

  const toSRGB = (linear) => {
    const x = Math.max(0, Math.min(1, linear));
    return Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055));
  };
  const fromSRGB = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = i / 255; fromSRGB[i] = x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }

  const emissiveOn = (m) => m.emissive && (m.emissive.r || m.emissive.g || m.emissive.b) && m.emissiveIntensity > 0;
  const maxEmissive = Math.max(1, ...mats.filter(emissiveOn).map((m) => m.emissiveIntensity || 0));
  const created = [];

  const build = async (kind, srgb = false) => {
    const { c, ctx } = canvas2d(W, H);
    const out = ctx.createImageData(W, H);
    const d = out.data;
    for (let i = 0; i < parts.length; i++) {
      const m = mats[i];
      const [ox, oy] = origin(i);
      const base = kind === 'color' ? pixels(m.map) : null;
      const normal = kind === 'normal' ? pixels(m.normalMap) : null;
      const rough = kind === 'surface' ? pixels(m.roughnessMap) : null;
      const metal = kind === 'surface' ? pixels(m.metalnessMap) : null;
      const ao = kind === 'ao' ? pixels(m.aoMap) : null;
      const emis = kind === 'emissive' ? pixels(m.emissiveMap) : null;
      for (let y = 0; y < tile; y++) {
        const sy = Math.max(0, Math.min(inner - 1, y - pad));
        for (let x = 0; x < tile; x++) {
          const sx = Math.max(0, Math.min(inner - 1, x - pad));
          const si = (sy * inner + sx) * 4;
          const di = ((oy + y) * W + ox + x) * 4;
          let r = 255, g = 255, b = 255, a = 255;
          if (kind === 'color') {
            if (base) {
              r = base[si]; g = base[si + 1]; b = base[si + 2]; a = base[si + 3];
              if (m.color.r !== 1 || m.color.g !== 1 || m.color.b !== 1) {
                r = toSRGB(fromSRGB[r] * m.color.r);
                g = toSRGB(fromSRGB[g] * m.color.g);
                b = toSRGB(fromSRGB[b] * m.color.b);
              }
            } else {
              r = toSRGB(m.color.r); g = toSRGB(m.color.g); b = toSRGB(m.color.b);
            }
          } else if (kind === 'normal') {
            if (normal) { r = normal[si]; g = normal[si + 1]; b = normal[si + 2]; }
            else { r = 128; g = 128; b = 255; }
          } else if (kind === 'surface') {
            r = 255;
            g = Math.round((rough ? rough[si + 1] : 255) * m.roughness);
            b = Math.round((metal ? metal[si + 2] : 255) * m.metalness);
          } else if (kind === 'ao') {
            r = g = b = ao ? ao[si] : 255;
          } else if (kind === 'emissive') {
            if (emissiveOn(m)) {
              const k = (m.emissiveIntensity ?? 1) / maxEmissive;
              r = toSRGB((emis ? fromSRGB[emis[si]] : 1) * m.emissive.r * k);
              g = toSRGB((emis ? fromSRGB[emis[si + 1]] : 1) * m.emissive.g * k);
              b = toSRGB((emis ? fromSRGB[emis[si + 2]] : 1) * m.emissive.b * k);
            } else { r = g = b = 0; }
          }
          d[di] = r; d[di + 1] = g; d[di + 2] = b; d[di + 3] = a;
        }
      }
      await interiorIdle();
    }
    ctx.putImageData(out, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.name = 'interior-atlas:' + slug + ':' + kind;
    tex.flipY = false;
    tex.channel = 0;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    const first = mats.find((m) => m.map)?.map;
    if (first) { tex.anisotropy = first.anisotropy; }
    created.push(tex);
    return tex;
  };

  const first = mats[0];
  const material = new THREE.MeshStandardMaterial({
    name: 'interior-atlas:' + slug,
    color: 0xffffff,
    map: await build('color', true),
    roughness: 1,
    metalness: 1,
    side: mats.some((m) => m.side === THREE.DoubleSide) ? THREE.DoubleSide : first.side,
  });
  const surface = await build('surface');
  material.roughnessMap = surface;
  material.metalnessMap = surface;
  if (mats.some((m) => m.normalMap)) {
    material.normalMap = await build('normal');
    material.normalMap.channel = 1;
    const nm = mats.find((m) => m.normalMap);
    material.normalScale.copy(nm.normalScale);
  }
  if (mats.some((m) => m.aoMap)) {
    material.aoMap = await build('ao');
    material.aoMap.channel = 3;
    material.aoMapIntensity = mats.find((m) => m.aoMap).aoMapIntensity;
  }
  if (mats.some(emissiveOn)) {
    material.emissive.set(0xffffff);
    material.emissiveIntensity = maxEmissive;
    material.emissiveMap = await build('emissive', true);
    material.emissiveMap.channel = 4;
  }

  const geos = parts.map((p, i) => {
    const [ox, oy] = origin(i);
    for (let c = 0; c < 5; c++) {
      const a = p.geometry.attributes[c ? 'uv' + c : 'uv'];
      if (!a) continue;
      for (let k = 0; k < a.count; k++) {
        const u = Math.max(0, Math.min(1, a.array[k * 2]));
        const v = Math.max(0, Math.min(1, a.array[k * 2 + 1]));
        a.array[k * 2] = (ox + pad + 0.5 + u * (inner - 1)) / W;
        a.array[k * 2 + 1] = (oy + pad + 0.5 + v * (inner - 1)) / H;
      }
    }
    return p.geometry;
  });
  return { geometry: merge(geos, mergeGeometries), material };
}

async function optimise(root, slug, mergeGeometries) {
  root.updateMatrixWorld(true);
  const source = [];
  root.traverse((o) => { if (o.isMesh) source.push(o); });
  if (source.some((o) => o.isSkinnedMesh || Array.isArray(o.material) || Object.keys(o.geometry.morphAttributes || {}).length)) return source;

  const inv = root.matrixWorld.clone().invert();
  const groups = new Map();
  for (const o of source) {
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(bakeGeometry(o, inv));
  }
  // Always merge parts that share a material first.
  let parts = [...groups].map(([material, list]) => {
    let geometry;
    if (list.length === 1) geometry = list[0];
    else geometry = mergeGeometries(list, false);
    if (!geometry) throw new Error('geometry merge failed');
    return { material, geometry, list };
  });

  let finalParts = parts.map((p) => ({ material: p.material, geometry: p.geometry }));
  let atlased = false;
  if (parts.length > 1) {
    try {
      const atlas = await makeAtlas(finalParts.map((p) => ({ ...p })), slug, mergeGeometries);
      if (atlas) { finalParts = [atlas]; atlased = true; }
    } catch (e) {
      console.warn('[interior_models] ' + slug + ' atlas unavailable; keeping one mesh per material', e?.message || e);
      // Re-bake in case the atlas remapped some UVs before failing.
      finalParts = parts.map((p) => {
        const meshes = source.filter((o) => o.material === p.material);
        return { material: p.material, geometry: merge(meshes.map((o) => bakeGeometry(o, inv)), mergeGeometries) };
      });
    }
  }

  const oldGeos = new Set(source.map((o) => o.geometry));
  const out = new THREE.Group();
  out.name = root.name;
  const result = [];
  for (const p of finalParts) {
    const mat = p.material;
    compactUVs(p.geometry, mat);
    if (slug === 'cctv-console') {
      // The loose cables dip below the console base. Lay that part of the cable on the floor.
      const pos = p.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0) pos.setY(i, 0);
      pos.needsUpdate = true;
    }
    p.geometry.computeBoundingBox();
    p.geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(p.geometry, mat);
    mesh.name = root.name + ':' + (mat?.name || result.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    out.add(mesh);
    result.push(mesh);
  }
  root.clear();
  root.name = out.name;
  for (const o of [...out.children]) root.add(o);
  for (const g of oldGeos) g.dispose();
  if (atlased) {
    const oldTex = new Set();
    for (const p of parts) {
      for (const v of Object.values(p.material)) if (v?.isTexture) oldTex.add(v);
      p.material.dispose();
    }
    for (const t of oldTex) t.dispose();
  }
  root.updateMatrixWorld(true);
  return result;
}

async function loadTemplate(slug) {
  const man = await loadManifest();
  const entry = man?.get(slug);
  if (!entry) return null;
  const { loader, mergeGeometries } = await getLoader();
  const file = String(entry.file || '').replace(/^glb\//, '');
  const url = new URL(file, BASE).href;
  const urgent = urgentSlugs.has(slug);
  const res = await fetch(url, { priority: urgent ? 'auto' : 'low' });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + file);
  const data = await res.arrayBuffer();
  await interiorIdle();
  const gltf = await loader.parseAsync(data, new URL('./', new URL(file, BASE)).href);
  await interiorIdle();
  const model = gltf.scene;
  const s = Number(entry.suggested_uniform_scale) || 1;
  model.scale.setScalar(s);
  model.updateMatrixWorld(true);

  // Use actual vertices: transforming a rotated local bounding box overestimates the model.
  const box = exactBounds(model);
  let anchor = box;
  if (slug === 'cctv-console') {
    // Centring on the whole asset puts the long floor cables at the placement point.
    // Anchor the console body instead; its base is the asset's original y = 0.
    const body = exactBounds(model, (v) => v.z <= -1.5 * s && v.y >= 0);
    if (!body.isEmpty()) anchor = body;
  }
  const c = anchor.getCenter(new THREE.Vector3());
  const floor = slug === 'cctv-console' && anchor !== box ? 0 : box.min.y;
  model.position.x -= c.x;
  model.position.z -= c.z;
  model.position.y -= floor;

  const root = new THREE.Group();
  root.name = 'imodel:' + slug;
  root.add(model);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const k of ['map', 'emissiveMap']) if (m?.[k]) m[k].colorSpace = THREE.SRGBColorSpace;
    }
  });
  // Single-mesh models are baked too only when needed; keep their original textures and attributes.
  let meshes;
  if (sourceCount(root) > 1 || slug === 'cctv-console') {
    meshes = await optimise(root, slug, mergeGeometries);
  } else {
    meshes = [];
    root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  }
  root.updateMatrixWorld(true);
  const nb = exactBounds(root);
  return { root, size: nb.getSize(new THREE.Vector3()), bounds: nb, meshes };
}

function sourceCount(root) {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n++; });
  return n;
}

// One model at a time, including models requested by an interior the player has just entered.
const queue = [];
const jobs = new Map();
const urgentSlugs = new Set();
let pumping = false;

function request(slug, urgent = false) {
  if (templates.has(slug)) {
    if (urgent) {
      urgentSlugs.add(slug);
      const i = queue.indexOf(slug);
      if (i > 0) { queue.splice(i, 1); queue.unshift(slug); }
    }
    return templates.get(slug);
  }
  let resolve;
  const p = new Promise((r) => { resolve = r; });
  templates.set(slug, p);
  jobs.set(slug, resolve);
  if (urgent) { urgentSlugs.add(slug); queue.unshift(slug); }
  else queue.push(slug);
  pump();
  return p;
}

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    while (queue.length) {
      await interiorIdle();
      const slug = queue.shift();
      if (slug === undefined) break;
      let value = null;
      try {
        value = await loadTemplate(slug);
        if (value) {
          // Upload textures before the model is shown, away from the interior-entry path.
          const renderer = isBrowser ? window.__onu?.R?.r : null;
          if (renderer?.initTexture) {
            const textures = new Set();
            for (const m of value.meshes) for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
              if (mat) for (const v of Object.values(mat)) if (v?.isTexture) textures.add(v);
            }
            for (const t of textures) {
              await interiorIdle();
              try { renderer.initTexture(t); } catch (_) { }
            }
          }
        }
      } catch (e) {
        if (!failed.has(slug)) console.warn('[interior_models] ' + slug + ' failed to load; keeping procedural furniture', e?.message || e);
        failed.add(slug);
        value = null;
      }
      if (value) { readyTemplates.set(slug, value); readySet.add(slug); }
      jobs.get(slug)?.(value);
      jobs.delete(slug);
      await interiorIdle();
    }
  } finally {
    pumping = false;
    if (queue.length) pump();
  }
}

function template(slug) { return request(slug, true); }

let backgroundStarted = false;
/** Start low-priority prefetching once the game world has loaded. Safe to call repeatedly. */
export function startInteriorModelPreload(slugs) {
  if (backgroundStarted || !isBrowser) return;
  backgroundStarted = true;
  const list = [...new Set(slugs || [])];
  const wait = () => {
    const G = window.__onu;
    if (!G?.ready) { setTimeout(wait, 500); return; }
    for (const s of list) request(s, false);
  };
  setTimeout(wait, 500);
}

/** Load (and cache) the given slugs without making interior entry wait forever. */
export async function preloadInteriorModels(slugs, timeoutMs = 8000) {
  const list = [...new Set(slugs || [])];
  // Insert in reverse so the first requested model ends up first in the queue.
  const pending = list.filter((s) => !readySet.has(s) && !failed.has(s));
  for (const s of [...pending].reverse()) request(s, true);
  for (const s of list) if (!templates.has(s)) request(s, true);
  if (timeoutMs <= 0) return new Set(list.filter((s) => readySet.has(s)));
  let timer = 0;
  const timeout = new Promise((res) => { timer = setTimeout(res, timeoutMs); });
  try { await Promise.race([Promise.all(list.map((s) => templates.get(s))), timeout]); } catch (_) { }
  clearTimeout(timer);
  return new Set(list.filter((s) => readySet.has(s)));
}

/** Resolves when this one model has loaded (or failed). Never rejects. */
export function whenInteriorModelReady(slug) {
  return request(slug, true).then((v) => !!v, () => false);
}

/** True if the slug is loaded and cached. */
export function isInteriorModelReady(slug) {
  return readySet.has(slug);
}

/** Mark which slugs loaded, for synchronous checks while building. */
export function noteReady(set) { for (const s of set || []) readySet.add(s); }

/** Size in metres of a loaded model (after manifest scale), or null. */
export async function interiorModelSize(slug) {
  const t = await template(slug);
  return t ? t.size.clone() : null;
}

const _m = new THREE.Matrix4();
const _p = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();

/**
 * Create model instances.
 * @param {string} slug
 * @param {Array<{x:number,y?:number,z:number,ry?:number,scale?:number}>} placements local to the interior root
 * @param {{instancing?:boolean, castShadow?:boolean, name?:string}} opts
 * @returns {Promise<THREE.Group|null>} group holding the instances, or null if the model is unavailable
 */
export async function createInteriorModel(slug, placements, opts = {}) {
  try {
    const t = await template(slug);
    if (!t || !placements?.length) return null;
    readySet.add(slug);
    const group = new THREE.Group();
    group.name = opts.name || ('interiorModels:' + slug);
    group.userData.interiorModel = slug;
    const cast = opts.castShadow !== false;
    if (opts.instancing && placements.length > 1 && t.meshes.every((m) => !m.isSkinnedMesh)) {
      const rootInv = t.root.matrixWorld.clone().invert();
      for (const mesh of t.meshes) {
        const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, placements.length);
        const local = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
        placements.forEach((pl, i) => {
          _e.set(0, pl.ry || 0, 0);
          _q.setFromEuler(_e);
          const k = pl.scale || 1;
          _p.compose(_pos.set(pl.x, pl.y || 0, pl.z), _q, _s.set(k, k, k));
          _m.multiplyMatrices(_p, local);
          inst.setMatrixAt(i, _m);
        });
        inst.instanceMatrix.needsUpdate = true;
        inst.castShadow = cast;
        inst.receiveShadow = true;
        inst.computeBoundingSphere();
        group.add(inst);
      }
    } else {
      for (const pl of placements) {
        const o = t.root.clone(true);   // clone shares geometry + materials with the cached template
        o.position.set(pl.x, pl.y || 0, pl.z);
        o.rotation.y = pl.ry || 0;
        if (pl.scale && pl.scale !== 1) o.scale.setScalar(pl.scale);
        o.traverse((n) => { if (n.isMesh) { n.castShadow = cast; n.receiveShadow = true; } });
        group.add(o);
      }
    }
    return group;
  } catch (e) {
    console.warn('[interior_models] create failed', slug, e);
    return null;
  }
}

/**
 * Detach a group made by createInteriorModel. Shared geometry/materials/textures stay in the cache for the next
 * visit; only per-instance GPU buffers (InstancedMesh) are released.
 */
export function releaseInteriorModels(group) {
  if (!group) return;
  try { group.parent?.remove(group); } catch (_) { }
  group.traverse((o) => { if (o.isInstancedMesh) { try { o.dispose(); } catch (_) { } } });
  group.clear();
}

/** Free the cached templates (geometry, materials, textures). Not used on a normal exit. */
export function disposeInteriorModelCache() {
  for (const p of templates.values()) {
    p.then((t) => {
      if (!t) return;
      const mats = new Set(), texs = new Set();
      t.root.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry?.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (!m || mats.has(m)) continue;
          mats.add(m);
          for (const v of Object.values(m)) if (v && v.isTexture) texs.add(v);
          m.dispose();
        }
      });
      for (const tx of texs) tx.dispose();
    }).catch(() => { });
  }
  templates.clear();
  readySet.clear();
  failed.clear();
}

export function interiorModelCacheInfo() {
  return { cached: [...templates.keys()], failed: [...failed] };
}
