// World performance supervisor: spatial distance culling for standalone outdoor meshes,
// bounded shadow-caster budgeting, and safe GPU resource disposal on scene/interior swaps.
import * as THREE from 'three';

const _box = new THREE.Box3();
const _sph = new THREE.Sphere();

/**
 * Safely dispose geometries, non-shared materials, and owned CanvasTextures under a root Object3D.
 * Skips shared library materials (named in sharedSet or marked userData.shared / people:).
 */
export function disposeObject(root, sharedMats = null) {
  if (!root) return;
  const seenGeo = new Set();
  const seenMat = new Set();
  root.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isLine) {
      const g = o.geometry;
      if (g && !g.userData?.shared && !seenGeo.has(g)) {
        seenGeo.add(g);
        g.dispose();
      }
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m || seenMat.has(m)) continue;
        if (m.userData?.shared || /^people:/.test(m.name || '')) continue;
        if (sharedMats && sharedMats.has(m)) continue;
        seenMat.add(m);
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
          const t = m[k];
          if (t && t.isCanvasTexture && !t.userData?.shared) t.dispose();
        }
        m.dispose();
      }
    }
    if (o.isLight && typeof o.dispose === 'function') o.dispose();
  });
}

export class PerfSupervisor {
  constructor(scene) {
    this.scene = scene;
    this.entries = [];   // { m, x, z, r, origShadow, maxDist, isStatue }
    this._indexed = new WeakSet();
    this._cx = 1e9;
    this._cz = 1e9;
    this._lastQ = '';
    this._lastIndoor = null;
  }

  /**
   * Index standalone outdoor meshes not already managed by STREAM, characters, sky, or vehicles.
   * Safe to call multiple times as new outdoor props/districts are added.
   */
  indexScene(scene = this.scene) {
    if (!scene) return;
    scene.updateMatrixWorld(false);
    scene.traverse((o) => {
      if (!o.isMesh || this._indexed.has(o)) return;
      if (o.userData?.streamed || o.userData?.noCull) return;
      // Skip sky dome, rain, mist, halos, horizon, actors, vehicles, and Capitol interior meshes
      if (o.userData?.zone === 'in') return;
      if (o.renderOrder < 0 || o.frustumCulled === false) return;
      const nm = o.name || o.parent?.name || '';
      if (/^(sky|rain|mist|halo|jap94-horizon|stadium-crowd|car|traffic)/i.test(nm)) return;
      if (o.isSkinnedMesh && !/^firstConsulStatue/i.test(nm)) return;
      // Skip meshes belonging to dynamic actors or vehicles (their parents move every frame)
      let p = o.parent;
      while (p && p !== scene) {
        if (p.userData?.dynamic || /^(stadium-crowd|car|player)/i.test(p.name || '')) return;
        p = p.parent;
      }

      const g = o.geometry;
      if (!g) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere || !Number.isFinite(g.boundingSphere.radius)) return;

      _sph.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      const r = _sph.radius;
      if (!Number.isFinite(r) || r <= 0) return;

      // Tiny decorative meshes (< 0.32 m radius) never need to pay for a shadow-map draw call
      if (o.castShadow && r < 0.32 && !o.isInstancedMesh) o.castShadow = false;

      const isStatue = /^firstConsulStatue/i.test(nm);
      const maxDist = isStatue ? 170 : r < 1.2 ? 120 : r < 4.0 ? 220 : 0; // 0 = use quality.far

      this._indexed.add(o);
      this.entries.push({
        m: o,
        x: _sph.center.x,
        z: _sph.center.z,
        r,
        origShadow: o.castShadow,
        maxDist,
        isStatue,
      });
    });
  }

  /**
   * Update distance culling (via Three.js layers, preserving game .visible flags)
   * and shadow-caster radius budgeting. Zero per-frame allocations.
   */
  update(camPos, q, indoor = false, force = false) {
    if (!q || !this.entries.length) return;
    const dx = camPos.x - this._cx;
    const dz = camPos.z - this._cz;
    const qKey = q.far + '|' + q.shadowSpan + '|' + q.lodScale;
    if (!force && dx * dx + dz * dz < 36 && qKey === this._lastQ && indoor === this._lastIndoor) return;

    this._cx = camPos.x;
    this._cz = camPos.z;
    this._lastQ = qKey;
    this._lastIndoor = indoor;

    const farBase = indoor ? Math.min(q.far || 320, 140) : (q.far || 320);
    const lodScale = q.lodScale || 1;
    const shadowCut = (q.shadowSpan || 72) * 1.18;
    const list = this.entries;

    for (let i = 0, len = list.length; i < len; i++) {
      const e = list[i];
      const m = e.m;
      if (!m.parent) continue;
      const d = Math.hypot(e.x - camPos.x, e.z - camPos.z) - e.r;
      const cut = e.maxDist > 0 ? Math.min(farBase, e.maxDist * lodScale) : farBase;
      const culled = d > cut;
      m.layers.set(culled ? 1 : 0);
      if (e.origShadow) {
        // Only cast shadows when outdoors, visible, and within the sun's bounded shadow frustum
        const wantShadow = !indoor && !culled && d < shadowCut;
        if (m.castShadow !== wantShadow) m.castShadow = wantShadow;
      }
    }
  }
}
