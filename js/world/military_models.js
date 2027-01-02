
// Local military GLBs. Procedural meshes remain whenever a model cannot be loaded.
import * as THREE from 'three';

const BASE = new URL('../../assets/models/military/', import.meta.url);
const browser = /^https?:$/.test(new URL(import.meta.url).protocol);
const cache = new Map(), ready = new Map(), failed = new Map();
let manifestP = null, loaderP = null;

async function jsonFetch(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
  return r.json();
}
function manifest() {
  if (!manifestP) manifestP = jsonFetch(new URL('manifest.json', BASE));
  return manifestP;
}
function loader() {
  if (!loaderP) loaderP = Promise.all([
    import('../vendor/three/loaders/GLTFLoader.js'),
    import('../vendor/three/libs/meshopt_decoder.module.js'),
  ]).then(([{ GLTFLoader }, { MeshoptDecoder }]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  return loaderP;
}

function floatAttr(a) {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) out[i * a.itemSize + j] = a.getComponent(i, j);
  return new THREE.BufferAttribute(out, a.itemSize);
}

function prepare(scene, id, meta) {
  scene.updateMatrixWorld(true);
  const parts = {};
  const S = new THREE.Matrix4().makeScale(meta.suggestedScale, meta.suggestedScale, meta.suggestedScale);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let top = o;
    while (top.parent && top.parent !== scene) top = top.parent;
    const name = top.name || 'body';
    const pivot = new THREE.Vector3().fromArray(meta.pivots?.[name] || [0, 0, 0]);
    const M = new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z).multiply(S).multiply(o.matrixWorld);
    const src = o.geometry, g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv', 'color']) if (src.attributes[k]) g.setAttribute(k, floatAttr(src.attributes[k]));
    if (src.index) g.setIndex(src.index.clone());
    g.applyMatrix4(M);
    if (M.determinant() < 0) {
      // applyMatrix4 does not reverse winding; keep reflected source geometry facing outward.
      if (!g.index) { const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, i) => i)); }
      const ix = g.index.array;
      for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    g.computeBoundingBox(); g.computeBoundingSphere();
    g.userData.shared = true;
    const mat = o.material;
    mat.userData.shared = true;
    if (mat.transparent) { mat.depthWrite = false; }
    (parts[name] ||= { pivot, meshes: [] }).meshes.push({ geometry: g, material: mat, bounds: g.boundingBox.clone().translate(pivot) });
  });
  if (!Object.keys(parts).length) throw new Error('Military model has no meshes: ' + id);
  return { id, meta, parts, enemy: new Map(), surface: null };
}

export function loadMilitaryModel(id) {
  if (!browser) return Promise.resolve(null);
  if (!cache.has(id)) {
    const p = (async () => {
      const [mf, l] = await Promise.all([manifest(), loader()]);
      const meta = mf.models[id];
      if (!meta) throw new Error('Unknown military model ' + id);
      const gltf = await l.loadAsync(new URL(meta.file, BASE).href);
      const model = prepare(gltf.scene, id, meta);
      ready.set(id, model);
      return model;
    })().catch((e) => {
      failed.set(id, String(e?.message || e));
      console.warn('military model ' + id + ': using procedural fallback:', e?.message || e);
      return null;
    });
    cache.set(id, p);
  }
  return cache.get(id);
}

export const ALL_MILITARY_MODELS = ['fvii7', 'wraith', 'phantom', 'sovereign', 'rifle', 'pistol', 'truck', 'rifle_lod', 'pistol_lod', 'sandbags_wall', 'truck_lod'];

export function preloadMilitaryModels(ids = ALL_MILITARY_MODELS, timeoutMs = 0) {
  const all = Promise.all(ids.map(loadMilitaryModel));
  if (!timeoutMs || !browser) return all;
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs);
    all.then((v) => { clearTimeout(timer); resolve(v); });
  });
}

export function getMilitaryModel(id) {
  if (!ready.has(id) && browser) loadMilitaryModel(id);
  return ready.get(id) || null;
}

export function militaryModelStatus() {
  return { loaded: [...ready.keys()], failed: Object.fromEntries(failed), pending: [...cache.keys()].filter((k) => !ready.has(k) && !failed.has(k)) };
}

export function whenMilitaryModel(id, apply) {
  if (!browser) return;
  const run = (m) => {
    if (!m) return;
    try { apply(m); } catch (e) { console.warn('military model ' + id + ': replacement failed:', e); }
  };
  const m = ready.get(id);
  if (m) run(m); else loadMilitaryModel(id).then(run);
}

function materialFor(model, mat, enemy) {
  if (!enemy || mat.transparent) return mat;
  if (!model.enemy.has(mat)) {
    const e = mat.clone();
    e.color.multiply(new THREE.Color(0xe0a0a0));
    e.userData.shared = true;
    model.enemy.set(mat, e);
  }
  return model.enemy.get(mat);
}

export function instantiateMilitaryModel(model, { enemy = false, cast = false, receive = true, skip = [] } = {}) {
  const root = new THREE.Group();
  root.name = 'military-model:' + model.id;
  const parts = {};
  for (const [name, p] of Object.entries(model.parts)) {
    if (skip.includes(name)) continue;
    const g = new THREE.Group(); g.name = name; g.position.copy(p.pivot);
    for (const m of p.meshes) {
      const mesh = new THREE.Mesh(m.geometry, materialFor(model, m.material, enemy));
      mesh.name = model.id + ':' + name;
      mesh.castShadow = cast; mesh.receiveShadow = receive;
      g.add(mesh);
    }
    root.add(g); parts[name] = g;
  }
  return { root, parts };
}

export function partBounds(model, name) {
  const p = model.parts[name], b = new THREE.Box3();
  if (p) for (const m of p.meshes) b.union(m.bounds);
  return b;
}

// Replace the children of a group with a shared model, retaining the original children until loading succeeds.
export function replaceGroupWithMilitaryModel(group, id, { position = [0, 0, 0], rotation = [0, 0, 0], offset = [0, 0, 0] } = {}) {
  const old = [...group.children];
  whenMilitaryModel(id, (model) => {
    let cast = false;
    for (const o of old) o.traverse((x) => { if (x.castShadow) cast = true; });
    const inst = instantiateMilitaryModel(model, { cast });
    const holder = new THREE.Group();
    holder.name = 'military-model:' + model.id;
    holder.position.fromArray(position); holder.rotation.set(...rotation);
    inst.root.position.fromArray(offset);
    holder.add(inst.root);
    for (const o of old) group.remove(o);
    group.add(holder);
    group.userData.militaryModel = id;
  });
}

// Sample the upper surface of a loaded model (used to stand ship crew on its deck).
export function militarySurfaceY(model, x, z) {
  if (!model.surface) {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    model.surface = [];
    for (const [name, p] of Object.entries(model.parts)) {
      for (const m of p.meshes) {
        const mesh = new THREE.Mesh(m.geometry, mat);
        mesh.position.copy(p.pivot); mesh.updateMatrixWorld(true);
        model.surface.push(mesh);
      }
    }
  }
  const rc = new THREE.Raycaster(new THREE.Vector3(x, 200, z), new THREE.Vector3(0, -1, 0));
  const hits = rc.intersectObjects(model.surface, false);
  return hits.length ? hits[0].point.y : null;
}

// Track the procedural geometry of static world props; collisions are created by the original builder.
export function registerMilitaryStatic(B, id, placements, buildFallback) {
  if (!browser || !B.buckets) return buildFallback();
  const entry = { id, placements, ranges: [] };
  (B.militaryStatic ||= []).push(entry);
  const prev = B._militaryCapture;
  B._militaryCapture = entry;
  try { return buildFallback(); }
  finally { B._militaryCapture = prev; }
}

export function finishMilitaryStatic(B, scene, meshes, stream) {
  const groups = new Map();
  for (const e of B.militaryStatic || []) {
    if (!groups.has(e.id)) groups.set(e.id, []);
    groups.get(e.id).push(e);
  }
  B.militaryStatic = null;
  if (!groups.size) return;
  const readyGroups = new Map();
  for (const id of groups.keys()) {
    const m = ready.get(id);
    if (m) readyGroups.set(id, m);
  }
  return { groups, readyGroups, install(entries, model, id) {
    const part = model.parts.body.meshes[0];
    const placements = entries.flatMap((e) => e.placements);
    const im = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
    im.name = 'military-model:' + id;
    im.castShadow = true; im.receiveShadow = true; im.userData.zone = 'out';
    im.userData.militaryModel = id;
    const o = new THREE.Object3D(), bounds = new THREE.Box3();
    placements.forEach((p, i) => {
      o.position.set(p.x, p.y || 0, p.z);
      o.rotation.set(0, p.ry || 0, 0);
      const sx = p.length ? p.length / model.meta.bbox.size[0] : 1;
      o.scale.set(sx, 1, p.depth ? p.depth / model.meta.bbox.size[2] : 1);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      part.geometry.computeBoundingBox();
      bounds.union(part.geometry.boundingBox.clone().applyMatrix4(o.matrix));
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    for (const e of entries) for (const r of e.ranges) {
      const attr = r.mesh.geometry.attributes.position;
      for (let i = r.start; i < r.end; i++) attr.setXYZ(i, 0, -1000, 0);
      attr.needsUpdate = true;
    }
    scene.add(im); meshes.push(im);
    if (stream) {
      const sp = bounds.getBoundingSphere(new THREE.Sphere());
      im.userData.streamed = true;
      stream.statics.push({ m: im, x: sp.center.x, z: sp.center.z, r: sp.radius, origShadow: true });
      stream.x = 1e9;
    }
  } };
}

export function deferMilitaryStatic(state, id) {
  whenMilitaryModel(id, (model) => state.install(state.groups.get(id), model, id));
}
