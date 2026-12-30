// JAP-98: the Commander-in-Chief portrait and the Chain of Command wall in both academy halls, and the
// authentic finish for every hanging picture and standing statue.
//
// 1. The Military College's School Halls corridor carries its large portrait of the Commanders-in-Chief on the north
//    end wall, between two banners. That portrait now shows the Commander-in-Chief of the day (the live head of
//    state), with an engraved brass plate under it reading COMMANDER-IN-CHIEF, the live style of the office and the
//    holder's name. The two flanking banners give way to the Chain of Command: the deputy head of state, the
//    cabinet officer for defence, and the academy's Commandant, each a framed studio portrait over an engraved
//    nameplate with the live office title and the holder's name.
// 2. The Naval Academy's School Wing corridor gets the same wall on its north end wall.
//    Everything is resolved from live state (js/game/chainofcommand.js) and redrawn when a holder or the form of
//    government changes. Nothing is saved: the walls are rebuilt at run time.
// 3. Finish: every framed picture gets a stepped outer molding with a gilt sight edge, and every studio portrait a
//    faint glass sheen; the First Consul statues get a carved marble finish and a carved rank line on the plinth;
//    the Capitol's niche statues get polished marble.
import * as THREE from 'three';
import { buildCharacter, randomLook } from '../actors/rig.js';
import { Animator } from '../actors/anim.js';
import { HUMAN, whenHuman } from '../actors/human.js';
import { chainOfCommand, chainSignature } from '../game/chainofcommand.js';
import { collegeStaff } from '../game/college.js';
import { navalOf } from '../game/academies.js';

const hashStr = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ------------------------------------------------------------------ where the walls hang
// face: the wall looks toward +z (the picture's front is +z)
export const CHAIN_WALLS = [
  // the School Halls corridor, Military College Command Building: north end wall, inner face z = -171.8
  { key: 'college', academy: 'college', cx: 672.4, z: -171.75, floor: 0.45, hero: { w: 1.6, h: 2.19, y: 0.45 + 2.6 }, heroExists: true,
    sides: [-1.75, 1.75], sideY: 0.45 + 2.6, hideBanners: { x: 672.4, z: -171.77, y: 0.45 + 2.6 } },
  // the Naval Academy School Wing corridor: north end wall, inner face z = -106.1
  { key: 'naval', academy: 'naval', cx: 781.5, z: -106.04, floor: 0.12, hero: { w: 1.5, h: 2.05, y: 0.12 + 2.75 }, heroExists: false,
    sides: [-1.62, 1.62], sideY: 0.12 + 2.75, hideBanners: null },
];

// ------------------------------------------------------------------ studio portraits of named sitters
const PW = 384, PH = 512;
class Shooter {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(24, PW / PH, 0.05, 30);
    this.rt = new THREE.WebGLRenderTarget(PW, PH, { samples: 4 });
    this.rt.texture.colorSpace = THREE.SRGBColorSpace;
    const bc = document.createElement('canvas'); bc.width = 128; bc.height = 160; const bx = bc.getContext('2d');
    const g = bx.createRadialGradient(64, 58, 4, 64, 72, 100); g.addColorStop(0, '#2e3548'); g.addColorStop(1, '#0e1119'); bx.fillStyle = g; bx.fillRect(0, 0, 128, 160);
    for (let i = 0; i < 10; i++) { const fx = (i + 0.5) * 12.8; const fg = bx.createLinearGradient(fx - 6, 0, fx + 6, 0); fg.addColorStop(0, 'rgba(0,0,0,.16)'); fg.addColorStop(0.5, 'rgba(255,240,220,.05)'); fg.addColorStop(1, 'rgba(0,0,0,.16)'); bx.fillStyle = fg; bx.fillRect(fx - 6, 0, 12, 160); }
    const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), new THREE.MeshBasicMaterial({ map: bt })); bd.position.set(0, 2, -1.6); this.scene.add(bd);
    this.scene.add(new THREE.HemisphereLight(0xd8d2c8, 0x2a2420, 0.55));
    const key = new THREE.SpotLight(0xffe2c4, 55, 12, 0.62, 0.75, 1.4); key.position.set(-1.5, 2.9, 2.4); key.target.position.set(0, 1.5, 0); this.scene.add(key, key.target);
    const fill = new THREE.PointLight(0xd6e2ff, 9, 10, 1.6); fill.position.set(1.7, 1.7, 2.2); this.scene.add(fill);
    const rim = new THREE.SpotLight(0xfff1dc, 70, 10, 0.7, 0.8, 1.5); rim.position.set(1.3, 3.1, -1.0); rim.target.position.set(0, 1.6, 0); this.scene.add(rim, rim.target);
    this.buf = new Uint8Array(PW * PH * 4);
  }
  shoot(look, seed) {
    const r = this.r; if (!r || !look) return null;
    let rig = null; const prevRT = r.getRenderTarget(), prevAuto = r.autoClear;
    const c = document.createElement('canvas'); c.width = PW; c.height = PH;
    try {
      rig = buildCharacter(look, { detail: 0, real: true, seed: seed % 100000, tie: 0x2a2d33 });
      this.scene.add(rig.mesh);
      try { const anim = new Animator(rig, { gait: 0.5, seed: 3 }); const ctx = { vel: new THREE.Vector3(), grounded: true, ground: () => 0 }; for (let i = 0; i < 24; i++) anim.update(1 / 30, ctx); } catch (e) { }
      rig.mesh.rotation.y = 0.16; rig.mesh.updateMatrixWorld(true);
      const d = rig.dims || {}, top = (d.headTop || 1.78) + 0.11, span = 0.80, mid = top - span / 2;
      const dist = (span / 2) / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
      this.cam.position.set(0, mid + 0.02, dist); this.cam.lookAt(0, mid - 0.01, 0); this.cam.updateMatrixWorld(true);
      r.setRenderTarget(this.rt); r.autoClear = true; r.clear(); r.render(this.scene, this.cam);
      r.readRenderTargetPixels(this.rt, 0, 0, PW, PH, this.buf);
    } catch (e) { console.warn('chain portrait', e); return null; }
    finally { r.setRenderTarget(prevRT); r.autoClear = prevAuto; if (rig) { this.scene.remove(rig.mesh); try { rig.mesh.geometry?.dispose?.(); } catch (e) { } } }
    const x = c.getContext('2d'), im = x.createImageData(PW, PH), o = im.data, b = this.buf;
    let lit = 0;
    for (let y = 0; y < PH; y++) { const sy = PH - 1 - y; for (let xx = 0; xx < PW; xx++) {
      const si = (sy * PW + xx) * 4, di = (y * PW + xx) * 4;
      const nx = (xx / PW - 0.5) * 2, ny = (y / PH - 0.46) * 2, v = Math.min(1, Math.max(0, (nx * nx * 0.75 + ny * ny * 0.55 - 0.25) / 0.9)), vig = 1 - 0.42 * v * v;
      for (let ch = 0; ch < 3; ch++) { let val = b[si + ch] / 255; val = (val - 0.5) * 1.07 + 0.5; if (ch === 0) val *= 1.025; else if (ch === 2) val *= 0.975; o[di + ch] = Math.max(0, Math.min(255, val * 255 * vig)); }
      o[di + 3] = 255; lit += b[si] + b[si + 1] + b[si + 2];
    } }
    if (lit < 40) return null;
    x.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.portraitStill = true; return t;
  }
}

// ------------------------------------------------------------------ engraved plates
function brassPlate(lines, o = {}) {
  const W = 512, H = o.h || 160, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#8d6a2c'); g.addColorStop(0.35, '#d9b25e'); g.addColorStop(0.55, '#c49a45'); g.addColorStop(1, '#7d5c24');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // brushed grain
  for (let i = 0; i < 90; i++) { x.fillStyle = i % 2 ? 'rgba(255,240,200,.05)' : 'rgba(60,40,10,.06)'; x.fillRect(0, (i * 37) % H, W, 1); }
  x.strokeStyle = '#4a3410'; x.lineWidth = 6; x.strokeRect(7, 7, W - 14, H - 14);
  x.strokeStyle = 'rgba(255,236,180,.55)'; x.lineWidth = 2; x.strokeRect(12, 12, W - 24, H - 24);
  for (const [sx, sy] of [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22]]) { x.fillStyle = '#5a4014'; x.beginPath(); x.arc(sx, sy, 5, 0, 7); x.fill(); x.fillStyle = '#f0d68a'; x.beginPath(); x.arc(sx - 1, sy - 1, 2.5, 0, 7); x.fill(); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const n = lines.length, step = (H - 36) / n;
  lines.forEach((ln, i) => {
    const big = i === n - 1 && n > 1;
    let size = big ? 46 : (i === 0 ? 34 : 30); x.font = (big ? '700 ' : '600 ') + size + 'px Georgia, serif';
    const t = String(ln || '').toUpperCase();
    while (t && x.measureText(t).width > W - 70 && size > 14) { size -= 2; x.font = (big ? '700 ' : '600 ') + size + 'px Georgia, serif'; }
    const y = 18 + step * (i + 0.5);
    // engraved: a light lower lip under a dark cut
    x.fillStyle = 'rgba(255,240,200,.55)'; x.fillText(t, W / 2 + 1.5, y + 1.8);
    x.fillStyle = '#2a1c08'; x.fillText(t, W / 2, y);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function glassSheenTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 160, 128, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.42, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.16)'); g.addColorStop(0.58, 'rgba(255,255,255,.04)'); g.addColorStop(0.64, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 160);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ------------------------------------------------------------------ the walls
export function startChainWalls(G) {
  if (G.chainWalls) return G.chainWalls;
  const scene = G.scene; if (!scene || typeof document === 'undefined') return null;
  const group = new THREE.Group(); group.name = 'chainOfCommandWalls'; scene.add(group);
  const gilt = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.28, metalness: 0.9 });
  const walnut = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.42, metalness: 0.05 });
  const liner = new THREE.MeshStandardMaterial({ color: 0x120e0a, roughness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4af45, roughness: 0.3, metalness: 0.85 });
  const sheenTex = glassSheenTexture();
  const sheenMat = new THREE.MeshBasicMaterial({ map: sheenTex, transparent: true, depthWrite: false, opacity: 0.9 });
  let shooter = null, humanGen = HUMAN.ready ? 1 : 0;
  whenHuman(() => { humanGen++; for (const p of portraits) p.shot = null; });
  const portraits = [];   // { mesh, slotOf, wall, shot }
  const plates = [];      // { mesh, linesOf, wall, sig }
  const walls = [];
  const state = { built: false, sigs: {}, hidden: 0 };

  // a stepped frame: dark walnut body, gilt outer bead and gilt sight edge, dark liner, the picture, glass sheen
  function framedPortrait(parent, w, h, x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    const box = (mat, bw, bh, bd, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); m.position.set(px, py, pz); m.castShadow = false; m.receiveShadow = false; g.add(m); return m; };   // JAP-114: shadows off on wall frames
    const f = 0.11;
    box(walnut, w + 2 * f + 0.06, h + 2 * f + 0.06, 0.05, 0, 0, 0.025);
    box(gilt, w + 2 * f + 0.09, h + 2 * f + 0.09, 0.025, 0, 0, 0.012);          // outer gilt bead, peeking out behind
    box(gilt, w + 0.05, h + 0.05, 0.02, 0, 0, 0.052);                           // gilt sight edge
    box(liner, w + 0.02, h + 0.02, 0.012, 0, 0, 0.056);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x1a1d26, roughness: 0.5 }));
    pic.position.set(0, 0, 0.064); pic.castShadow = false; pic.receiveShadow = false; g.add(pic);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sheenMat); sh.position.set(0, 0, 0.067); sh.renderOrder = 2; g.add(sh);
    return { g, pic };
  }
  function plate(parent, w, h, x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.02), walnut); back.position.z = 0.01; g.add(back);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.8 }));
    m.position.z = 0.022; g.add(m); return m;
  }
  function header(parent, text, w, x, y, z) {
    const m = plate(parent, w, w * 0.2, x, y, z);
    m.material.map = brassPlate([text], { h: 110 }); m.material.needsUpdate = true; return m;
  }

  function build() {
    for (const W of CHAIN_WALLS) {
      const wg = new THREE.Group(); wg.name = 'chainWall:' + W.key; group.add(wg);
      const z = W.z;
      if (!W.heroExists) {
        const hp = framedPortrait(wg, W.hero.w, W.hero.h, W.cx, W.hero.y, z);
        portraits.push({ mesh: hp.pic, wall: W, idx: 0, shot: null });
      }
      // the brass plate under the large portrait: COMMANDER-IN-CHIEF / live style / live name
      const heroBottom = W.hero.y - W.hero.h / 2 - 0.14;
      const hp = plate(wg, 1.25, 0.36, W.cx, Math.max(W.floor + 1.36, heroBottom - 0.2), z);
      plates.push({ mesh: hp, wall: W, sig: null, lines: (ch) => ['Commander-in-Chief', ch[0].title, ch[0].name || 'Vacant'] });
      // the chain beside it: left column the deputy, right column the defence secretary above the academy head
      const [lx, rx] = W.sides;
      const col = (dx, items) => {
        const x = W.cx + dx;
        header(wg, 'Chain of Command', 0.92, x, W.sideY + 1.2, z);
        items.forEach(([idx, yy, w, h]) => {
          const fp = framedPortrait(wg, w, h, x, yy, z);
          portraits.push({ mesh: fp.pic, wall: W, idx, shot: null });
          const pm = plate(wg, w + 0.08, 0.24, x, yy - h / 2 - 0.24, z);
          plates.push({ mesh: pm, wall: W, sig: null, lines: (ch) => [ch[idx].office, ch[idx].name || 'Vacant'] });
        });
      };
      col(lx, [[1, W.sideY + 0.25, 0.74, 0.98]]);
      col(rx, [[2, W.sideY + 0.62, 0.62, 0.82], [3, W.sideY - 0.62, 0.62, 0.82]]);
      walls.push({ W, wg });
    }
    state.built = true;
  }

  // the flanking banners on the School Halls' north end wall give way to the chain
  function hideBanners() {
    const H = CHAIN_WALLS[0].hideBanners; if (!H || state.hidden >= 2) return;
    scene.traverse((o) => {
      if (!o.isMesh || o.userData.jap98Hidden || !o.geometry || o.geometry.type !== 'PlaneGeometry') return;
      const p = o.geometry.parameters || {}; if (Math.abs((p.width || 0) - 0.9) > 0.01 || Math.abs((p.height || 0) - 2.4) > 0.01) return;
      if (Math.abs(o.position.z - H.z) > 0.03 || Math.abs(Math.abs(o.position.x - H.x) - 1.75) > 0.03) return;
      o.visible = false; o.userData.jap98Hidden = true; o.userData.jap98Banner = true; state.hidden++;
    });
  }

  function chainFor(W) {
    try { G.collegeStaff = collegeStaff; } catch (e) { }
    if (W.academy === 'naval') { try { navalOf(G); } catch (e) { } }
    return chainOfCommand(G, W.academy);
  }
  function lookOf(slot) {
    if (Array.isArray(slot.look) && slot.look.length) return slot.look;
    return randomLook(slot.seed ?? (hashStr(slot.id || slot.name || 'x') % 100000));
  }

  let tick = 0, heroTries = 0;
  // JAP-107: the chain walls are flat wall decor; keep them out of the shadow pass and hide them when the player is far away
  let cullT = -1e9;
  function cull(dt) {
    const now = performance.now(); if (now - cullT < 500) return; cullT = now;   // wall clock, so slow frames still cull on time
    group.traverse((o) => { if (o.isMesh && o.castShadow) o.castShadow = false; });
    const p = G.player?.body?.pos; if (!p || !state.built) return;
    let best = Infinity; for (const W of CHAIN_WALLS) best = Math.min(best, (p.x - W.cx) ** 2 + (p.z - W.z) ** 2);
    group.visible = best < 180 * 180;
  }
  function update(dt) {
    cull(dt);
    if (!G.career?.s) return;
    tick -= dt; if (tick > 0) return; tick = 1.0;
    if (!state.built) build();
    hideBanners();
    const chains = {};
    for (const { W } of walls) {
      let ch; try { ch = chainFor(W); } catch (e) { console.warn('chain of command', e); continue; }
      chains[W.key] = ch;
      const sig = chainSignature(ch);
      if (state.sigs[W.key] !== sig) { state.sigs[W.key] = sig; for (const p of plates) if (p.wall === W) p.sig = null; for (const p of portraits) if (p.wall === W) p.shot = null; }
      for (const p of plates) if (p.wall === W && p.sig !== sig) { const old = p.mesh.material.map; p.mesh.material.map = brassPlate(p.lines(ch)); p.mesh.material.needsUpdate = true; old?.dispose?.(); p.sig = sig; }
    }
    // portraits: the College hero already carries the head of state from the portrait studio; refresh the rest, one per tick
    let budget = 1;
    for (const p of portraits) {
      const ch = chains[p.wall.key]; if (!ch) continue;
      const slot = ch[p.idx]; const want = state.sigs[p.wall.key] + '|' + humanGen;
      if (p.shot === want) continue;
      if (budget <= 0) break;
      shooter ||= new Shooter(G.R?.r);
      const tex = shooter.shoot(lookOf(slot), typeof slot.seed === 'number' ? slot.seed : hashStr(slot.id || slot.name || 'x'));
      budget--;
      if (tex) {
        // JAP-114: swap the picture in place and free the old texture and material (a new material per refresh leaked)
        const mat = p.mesh.material, old = mat.map;
        if (mat.isMeshStandardMaterial && mat.map !== undefined && p.mesh.userData.chainShot) { mat.map = tex; mat.needsUpdate = true; }
        else { p.mesh.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.46 }); mat?.dispose?.(); }
        p.mesh.userData.chainShot = true;
        if (old && old !== tex) old.dispose?.();
      }
      p.shot = want; p.name = slot.name;
    }
    // keep the banners hidden if the zone system re-shows them
    if (state.hidden) scene.traverse((o) => { if (o.userData.jap98Banner && o.visible) o.visible = false; });
    void heroTries;
    G.chainWalls.state = snapshot(chains);
  }
  function snapshot(chains) {
    const out = {}; for (const k in chains) out[k] = chains[k].map((c) => ({ slot: c.slot, office: c.office, title: c.title, name: c.name }));
    out.bannersHidden = state.hidden; return out;
  }
  const api = { update, group, portraits, plates, resolve: (a) => chainFor(CHAIN_WALLS.find((w) => w.academy === a) || CHAIN_WALLS[0]), state };
  G.chainWalls = api;
  return api;
}

// ------------------------------------------------------------------ finish for pictures and statues
export function startArtFinish(G) {
  if (G.artFinish) return G.artFinish;
  const scene = G.scene; if (!scene) return null;
  const group = new THREE.Group(); group.name = 'authenticArtFinish'; scene.add(group);
  const done = new WeakSet();
  const st = { moldings: 0, sheens: 0, statues: 0, niches: 0 };
  const gilt = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 0.88 });
  const sheenMat = new THREE.MeshBasicMaterial({ map: glassSheenTexture(), transparent: true, depthWrite: false });
  const moldGeos = [], sheenGeos = [];
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();

  function frameOf(o) {
    o.updateWorldMatrix(true, false);
    o.matrixWorld.decompose(_p, _q, _s);
    return { p: _p.clone(), q: _q.clone(), sx: Math.abs(_s.x), sy: Math.abs(_s.y) };
  }
  // a stepped molding: four outer rails (dark wood body under a gilt lip) and a thin gilt sight edge
  function molding(fr, w, h) {
    const f = Math.min(0.12, Math.max(0.05, Math.min(w, h) * 0.09));
    const put = (gw, gh, gd, lx, ly, lz) => {
      const g = new THREE.BoxGeometry(gw, gh, gd);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(lx, ly, lz), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m);
      const wm = new THREE.Matrix4().compose(fr.p, fr.q, new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(wm); moldGeos.push(g);
    };
    const hw = w / 2, hh = h / 2, d = 0.035;
    // outer step
    put(w + 2 * f, f * 0.55, d, 0, hh + f * 0.72, -0.012); put(w + 2 * f, f * 0.55, d, 0, -hh - f * 0.72, -0.012);
    put(f * 0.55, h + f * 0.9, d, -hw - f * 0.72, 0, -0.012); put(f * 0.55, h + f * 0.9, d, hw + f * 0.72, 0, -0.012);
    // gilt sight edge
    const e = 0.018;
    put(w + 2 * e, e, 0.012, 0, hh + e / 2, 0.004); put(w + 2 * e, e, 0.012, 0, -hh - e / 2, 0.004);
    put(e, h, 0.012, -hw - e / 2, 0, 0.004); put(e, h, 0.012, hw + e / 2, 0, 0.004);
  }
  function sheen(fr, w, h) {
    const g = new THREE.PlaneGeometry(w, h); g.translate(0, 0, 0.006);
    g.applyMatrix4(new THREE.Matrix4().compose(fr.p, fr.q, new THREE.Vector3(1, 1, 1))); sheenGeos.push(g);
  }

  function scanPictures() {
    const before = moldGeos.length;
    scene.traverse((o) => {
      if (!o.isMesh || done.has(o) || o.userData.portraitOverlay === undefined && !o.geometry) return;
      if (o.userData.jap98Finish || o.userData.jap98Banner) return;
      const gp = o.geometry?.parameters || {};
      let w = 0, h = 0, pic = false;
      if (o.userData.portraitOverlay) { w = (gp.width || 1) ; h = (gp.height || 1); pic = true; }
      else if (o.geometry?.type === 'PlaneGeometry') {
        const img = o.material?.map?.image;
        if (img && ((img.width === 512 && img.height === 700) || (img.width === 384 && img.height === 512) || (img.width === 128 && img.height === 180) || (img.width === 128 && img.height === 160))) { w = gp.width; h = gp.height; pic = true; }
      }
      if (!pic || !w || !h || o.userData.chainOwn) return;
      // skip our own chain wall pictures
      let par = o.parent, own = false; while (par) { if (par.name === 'chainOfCommandWalls') { own = true; break; } par = par.parent; }
      done.add(o); o.userData.jap98Finish = true;
      if (own) return;
      const fr = frameOf(o);
      molding(fr, w, h); st.moldings++;
      sheen(fr, w, h); st.sheens++;
    });
    if (moldGeos.length !== before) rebuildMerged();
  }
  let moldMesh = null, sheenMesh = null;
  function rebuildMerged() {
    // merge into two draw calls
    import('three/addons/utils/BufferGeometryUtils.js').then(({ mergeGeometries }) => {
      try {
        if (moldMesh) { group.remove(moldMesh); moldMesh.geometry.dispose(); }
        if (sheenMesh) { group.remove(sheenMesh); sheenMesh.geometry.dispose(); }
        if (moldGeos.length) { moldMesh = new THREE.Mesh(mergeGeometries(moldGeos.map((g) => (g.index ? g.toNonIndexed() : g)), false), gilt); moldMesh.name = 'artMoldings'; group.add(moldMesh); }
        if (sheenGeos.length) { sheenMesh = new THREE.Mesh(mergeGeometries(sheenGeos, false), sheenMat); sheenMesh.name = 'artGlassSheen'; sheenMesh.renderOrder = 2; group.add(sheenMesh); }
      } catch (e) { console.warn('art finish', e); }
    }).catch((e) => console.warn('art finish', e));
  }

  function polishStatues() {
    for (const s of G.firstConsulStatues || []) {
      if (!s || s.jap98) continue; s.jap98 = true; st.statues++;
      s.group.traverse((o) => {
        if (!o.isMesh || !o.material || o === s.plate) return;
        const m = o.material;
        if (m.isMeshStandardMaterial && !o.userData.firstConsulStatue && m.metalness < 0.5 && m.color) {
          // carved marble / granite: a softer, polished stone response
          if (m.color.getHex() === 0xe6e0d2) { m.roughness = 0.26; m.metalness = 0.03; }
          else if (m.color.getHex() === 0x6d6a66) { m.roughness = 0.48; }
        }
      });
      // carved rank line under the nameplate
      if (s.plate && !s.jap98Line) {
        s.jap98Line = true;
        const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
        x.fillStyle = '#d8d1c0'; x.fillRect(0, 0, 512, 96);
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 40px Georgia, serif';
        x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText('COMMANDER-IN-CHIEF', 258, 51); x.fillStyle = '#5e584c'; x.fillText('COMMANDER-IN-CHIEF', 256, 48);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        const line = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.19), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
        line.position.copy(s.plate.position); line.position.y -= 0.4; line.position.z += 0.002; s.group.add(line);
      }
    }
    for (const rig of G.niche || []) {
      const m = rig?.mesh?.material; if (!m || rig.jap98) continue; rig.jap98 = true; st.niches++;
      const ms = Array.isArray(m) ? m : [m]; for (const mm of ms) if (mm.isMeshStandardMaterial) { mm.roughness = Math.min(mm.roughness ?? 0.42, 0.3); }
    }
  }

  let tick = 0;
  function update(dt) {
    tick -= dt; if (tick > 0) return; tick = 3.0;
    try { scanPictures(); } catch (e) { console.warn('art finish scan', e); }
    try { polishStatues(); } catch (e) { console.warn('statue finish', e); }
  }
  const api = { update, stats: st, group };
  G.artFinish = api;
  return api;
}
