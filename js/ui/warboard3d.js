// 3D human-scale view of the real-time army and naval simulations (js/game/realtimewar.js).
// One WebGL scene shows the same live state the simulation holds: every figure, tank, gun, ship and sailor is placed
// from its unit's simulated position, heading, strength and state. Soldiers march only while their unit is really
// moving (stride follows distance covered), fire only when their unit has just fired, and fall only when their unit
// has really lost men. Camera: wheel or +/- zoom from the whole table down to eye level, drag to pan, orbit toggle,
// click a unit to lock the camera onto it.
import * as THREE from 'three';
import { whenMilitaryModel } from '../world/military_models.js';
import { ARMY_CLASS, SHIP_CLASS } from '../game/realtimewar.js';

const COL = [0x2f5fa8, 0xb23a2e];
const COLH = ['#2f5fa8', '#b23a2e'];
const FIG_H = 3.2; // miniature height in world units

export function createBattleView(container, getSim, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = false;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab';
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 8000);
  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x4a4432, 1.05));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.6); sun.position.set(-300, 600, 250); scene.add(sun);

  // shared geometry / materials
  const G = {
    head: new THREE.SphereGeometry(0.36, 8, 6), torso: new THREE.BoxGeometry(0.72, 1.05, 0.42),
    limb: new THREE.BoxGeometry(0.24, 0.95, 0.26), arm: new THREE.BoxGeometry(0.2, 0.85, 0.22),
    helmet: new THREE.SphereGeometry(0.42, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
    rifle: new THREE.BoxGeometry(0.1, 0.1, 2.0), pack: new THREE.BoxGeometry(0.5, 0.6, 0.25),
  };
  const M = {
    skin: new THREE.MeshLambertMaterial({ color: 0xd9b08c }),
    blue: new THREE.MeshLambertMaterial({ color: 0x2b4f8f }), red: new THREE.MeshLambertMaterial({ color: 0x9e3328 }),
    blueHelm: new THREE.MeshLambertMaterial({ color: 0x3d4a36 }), redHelm: new THREE.MeshLambertMaterial({ color: 0x5a5046 }),
    trousers: [new THREE.MeshLambertMaterial({ color: 0x25365c }), new THREE.MeshLambertMaterial({ color: 0x6e2a22 })],
    gun: new THREE.MeshLambertMaterial({ color: 0x3a2a1c }), steel: new THREE.MeshLambertMaterial({ color: 0x6d7278 }),
    navy: [new THREE.MeshLambertMaterial({ color: 0x1f2f55 }), new THREE.MeshLambertMaterial({ color: 0x5e2620 })],
    white: new THREE.MeshLambertMaterial({ color: 0xe8e6df }), sailorB: new THREE.MeshLambertMaterial({ color: 0x2a3f72 }), sailorR: new THREE.MeshLambertMaterial({ color: 0xa53a2e }),
  };
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95 });
  const flashGeo = new THREE.SphereGeometry(0.45, 6, 5);

  function soldier(side, sailor = false) {
    const g = new THREE.Group();
    const uni = sailor ? (side === 0 ? M.sailorB : M.sailorR) : (side === 0 ? M.blue : M.red);
    const hips = new THREE.Group(); hips.position.y = 1.25; g.add(hips);
    const torso = new THREE.Mesh(G.torso, uni); torso.position.y = 0.55; hips.add(torso);
    const head = new THREE.Mesh(G.head, M.skin); head.position.y = 1.38; hips.add(head);
    const helm = new THREE.Mesh(sailor ? new THREE.CylinderGeometry(0.4, 0.42, 0.22, 8) : G.helmet, sailor ? M.white : side === 0 ? M.blueHelm : M.redHelm); helm.position.y = sailor ? 1.62 : 1.46; hips.add(helm);
    const legs = [], arms = [];
    for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(sx * 0.2, 0, 0); const m = new THREE.Mesh(G.limb, M.trousers[side]); m.position.y = -0.6; l.add(m); hips.add(l); legs.push(l); }
    for (const sx of [-1, 1]) { const a = new THREE.Group(); a.position.set(sx * 0.46, 0.95, 0); const m = new THREE.Mesh(G.arm, uni); m.position.y = -0.4; a.add(m); hips.add(a); arms.push(a); }
    const rifle = new THREE.Mesh(G.rifle, M.gun); rifle.position.set(0.2, 0.75, 0.55); hips.add(rifle);
    whenMilitaryModel('rifle_lod', (model) => {
      const m = model.parts.body.meshes[0];
      if (!model.warboard) {
        model.warboard = { geometry: m.geometry, material: new THREE.MeshLambertMaterial({ vertexColors: true }) };
        model.warboard.material.userData.shared = true;
        model.warboard.material.color.setRGB(2.2, 2.2, 2.2);
      }
      rifle.geometry = model.warboard.geometry; rifle.material = model.warboard.material;
      rifle.userData.militaryModel = 'rifle_lod';
    });
    if (!sailor) { const p = new THREE.Mesh(G.pack, M.gun); p.position.set(0, 0.6, -0.32); hips.add(p); }
    const flash = new THREE.Mesh(flashGeo, flashMat); flash.position.set(0.2, 0.78, 1.6); flash.visible = false; hips.add(flash);
    g.userData = { hips, legs, arms, rifle, flash, torso };
    g.rotation.y = Math.PI / 2; // model faces +Z; turn it to face +X, the heading-0 direction
    g.scale.setScalar(FIG_H / 1.8);
    return g;
  }
  function tank(side) {
    const g = new THREE.Group(); const body = side === 0 ? M.blueHelm : M.redHelm;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 3.0), body); hull.position.y = 1.3; g.add(hull);
    for (const sz of [-1, 1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 0.7), M.steel); tr.position.set(0, 0.6, sz * 1.7); g.add(tr); }
    const tur = new THREE.Group(); tur.position.y = 2.1; g.add(tur);
    tur.add((() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 1.0, 10), body); m.position.set(0, 0.5, 0); return m; })());
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.2, 6), M.steel); barrel.rotation.z = -Math.PI / 2; barrel.position.set(2.6, 0.6, 0); tur.add(barrel);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.9, 6, 5), flashMat); flash.position.set(4.8, 0.6, 0); flash.visible = false; tur.add(flash);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshBasicMaterial({ color: COL[side], side: THREE.DoubleSide })); flag.position.set(-2.4, 3.6, 0); g.add(flag);
    g.userData = { tur, flash };
    return g;
  }
  function fieldGun(side) {
    const g = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 4.4, 8), M.steel); barrel.rotation.z = -Math.PI / 2 + 0.25; barrel.position.set(0.8, 1.9, 0); g.add(barrel);
    const breech = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.9), side === 0 ? M.blueHelm : M.redHelm); breech.position.set(-1.4, 1.4, 0); g.add(breech);
    for (const sz of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.25, 12), M.gun); w.rotation.x = Math.PI / 2; w.position.set(-0.6, 1.0, sz * 1.1); g.add(w); }
    const trail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 0.4), M.gun); trail.position.set(-2.8, 0.6, 0); trail.rotation.z = 0.2; g.add(trail);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 5), flashMat); flash.position.set(3.1, 2.6, 0); flash.visible = false; g.add(flash);
    g.userData = { flash };
    return g;
  }
  function plane(side) {
    const g = new THREE.Group(); const m = new THREE.MeshLambertMaterial({ color: side === 0 ? 0x4d6ea8 : 0xb5564a });
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.3, 6, 8), m); fus.rotation.z = -Math.PI / 2; g.add(fus);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 9), m); g.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 3), m); tail.position.x = -2.6; g.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.1), new THREE.MeshLambertMaterial({ color: COL[side] })); fin.position.set(-2.6, 0.6, 0); g.add(fin);
    return g;
  }
  function shipMesh(side, t) {
    const C = SHIP_CLASS[t], g = new THREE.Group();
    const hullMat = new THREE.MeshLambertMaterial({ color: side === 0 ? 0x5d6b7c : 0x6e5b58 });
    const L = C.len * 1.3, B = C.beam * 1.3;
    const shape = new THREE.Shape(); shape.moveTo(L / 2, 0); shape.lineTo(L * 0.3, B / 2); shape.lineTo(-L * 0.45, B / 2); shape.lineTo(-L / 2, B * 0.3); shape.lineTo(-L / 2, -B * 0.3); shape.lineTo(-L * 0.45, -B / 2); shape.lineTo(L * 0.3, -B / 2); shape.closePath();
    const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: t === 'SS' ? 2.2 : 3.2, bevelEnabled: false }); hullGeo.rotateX(-Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, t === 'SS' ? new THREE.MeshLambertMaterial({ color: 0x2c3036 }) : hullMat); hull.position.y = t === 'SS' ? -1.6 : -1.2; g.add(hull);
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color: t === 'CV' ? 0x6b5a42 : 0x8a7355 })); deck.rotation.x = -Math.PI / 2; deck.position.y = (t === 'SS' ? 0.7 : 2.05); g.add(deck);
    const turrets = [], flashes = [], crew = [];
    const top = t === 'SS' ? 0.7 : 2.1;
    if (t === 'CV') { const isl = new THREE.Mesh(new THREE.BoxGeometry(L * 0.16, 4, B * 0.22), hullMat); isl.position.set(-L * 0.05, top + 2, B * 0.36); g.add(isl); for (let i = 0; i < 3; i++) { const p = plane(side); p.scale.setScalar(0.8); p.position.set(L * (0.25 - i * 0.2), top + 0.6, -B * 0.15); g.add(p); } }
    else if (t === 'SS') { const ct = new THREE.Mesh(new THREE.BoxGeometry(L * 0.18, 3, B * 0.5), hullMat); ct.position.set(L * 0.05, top + 1.4, 0); g.add(ct); const per = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 5), M.steel); per.position.set(L * 0.05, top + 4, 0); g.add(per); }
    else {
      const nT = t === 'BB' ? 4 : t === 'CA' ? 3 : 2;
      for (let i = 0; i < nT; i++) {
        const tur = new THREE.Group(); const fx = i < nT / 2 ? L * (0.32 - i * 0.13) : -L * (0.32 - (nT - 1 - i) * 0.13);
        tur.position.set(fx, top, 0); g.add(tur);
        tur.add((() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.22, B * 0.26, 1.1, 8), hullMat); m.position.set(0, 0.55, 0); return m; })());
        const nb = t === 'DD' ? 1 : 2;
        for (let b = 0; b < nb; b++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, B * 0.9, 5), M.steel); bar.rotation.z = -Math.PI / 2; bar.position.set(B * 0.55, 0.7, (b - (nb - 1) / 2) * 0.5); tur.add(bar); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.8, 6, 5), flashMat); fl.position.set(B * 1.05, 0.7, (b - (nb - 1) / 2) * 0.5); fl.visible = false; tur.add(fl); flashes.push(fl); }
        turrets.push(tur);
      }
      const sup = new THREE.Mesh(new THREE.BoxGeometry(L * 0.2, 3.2, B * 0.55), hullMat); sup.position.set(L * 0.02, top + 1.6, 0); g.add(sup);
      const br = new THREE.Mesh(new THREE.BoxGeometry(L * 0.1, 1.8, B * 0.5), M.white); br.position.set(L * 0.06, top + 4.0, 0); g.add(br);
      for (const fx of [-L * 0.08, L * 0.0]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.1, B * 0.12, 3.2, 8), hullMat); f.position.set(fx - L * 0.02, top + 4.6, 0); g.add(f); }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 9, 5), M.steel); mast.position.set(L * 0.03, top + 7, 0); g.add(mast);
      if (t === 'DD' || t === 'CA') { const tt = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, B * 0.7), M.steel); tt.position.set(-L * 0.05, top + 0.5, 0); g.add(tt); }
      // sailors: gun crews by the turrets, bridge officers, deck crew
      const n = C.crewFigs;
      for (let i = 0; i < n; i++) { const s = soldier(side, true); s.scale.setScalar(FIG_H / 1.8 * 0.8); const a = i / n; s.position.set(-L * 0.42 + a * L * 0.8 + ((i * 7) % 3 - 1) * 0.8, top + 0.05, ((i * 5) % 4 - 1.5) * B * 0.18); s.rotation.y = (i % 2 ? 1 : -1) * Math.PI / 2; g.add(s); crew.push(s); }
      for (let i = 0; i < 3; i++) { const s = soldier(side, true); s.scale.setScalar(FIG_H / 1.8 * 0.75); s.position.set(L * 0.06 + (i - 1) * 0.9, top + 4.9, 0); g.add(s); crew.push(s); }
    }
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshBasicMaterial({ color: COL[side], side: THREE.DoubleSide })); flag.position.set(-L / 2 + 0.5, top + 3, 0); g.add(flag);
    const fire = new THREE.Group(); g.add(fire);
    for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.7 - i * 0.06, 1.8 + i * 0.4, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff7a1a : 0xffc04a, transparent: true, opacity: 0.85 })); f.position.set(-L * 0.2 + i * L * 0.1, top + 1.5, (i % 2 - 0.5) * B * 0.3); fire.add(f); }
    fire.visible = false;
    const smoke = new THREE.Group(); g.add(smoke);
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.9 + i * 0.35, 7, 5), new THREE.MeshLambertMaterial({ color: 0x3a3a3a, transparent: true, opacity: 0.55 - i * 0.06 })); p.position.set(-L * 0.15 + i * 0.8 - (u => 0)(0), top + 5 + i * 2.2, i * 0.5); smoke.add(p); }
    smoke.visible = false;
    const ring = new THREE.Mesh(new THREE.RingGeometry(L * 0.62, L * 0.68, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.3; ring.visible = false; g.add(ring);
    g.userData = { turrets, flashes, crew, fire, smoke, ring, L, B, top };
    return g;
  }

  // -------------------------------------------------------------- terrain / sea
  let builtFor = null, terrainMesh = null, water = null, statics = new THREE.Group(); scene.add(statics);
  const unitObjs = new Map();
  const labelSprites = new Map();
  function label(text, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = 'rgba(10,12,16,0.7)'; x.fillRect(0, 0, 256, 64); x.strokeStyle = color; x.lineWidth = 4; x.strokeRect(2, 2, 252, 60);
    x.fillStyle = '#f2ead6'; x.font = 'bold 26px Georgia'; x.textAlign = 'center'; x.fillText(text, 128, 41);
    const tex = new THREE.CanvasTexture(c); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false })); s.scale.set(34, 8.5, 1); return s;
  }
  function textPlane(text, w = 60, color = '#1d1d1d') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = color; x.font = 'italic 34px Georgia'; x.textAlign = 'center'; x.fillText(text, 128, 44);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m;
  }
  function buildArmyWorld(sim) {
    scene.background = new THREE.Color(0x9fb6c9); scene.fog = null;
    const T = sim.terrain, seg = 140;
    const geo = new THREE.PlaneGeometry(1000, 640, seg, Math.round(seg * 0.64)); geo.rotateX(-Math.PI / 2); geo.translate(500, 0, 320);
    const pos = geo.attributes.position, colors = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = T.elev(x, z); pos.setY(i, h);
      const k = T.kind(x, z); let c = new THREE.Color(k === 'ridge' ? 0x8d7d5e : k === 'rail' ? 0x9aa066 : 0x7f9553);
      c.offsetHSL(0, 0, (h / 60) * 0.08);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals();
    terrainMesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); scene.add(terrainMesh);
    // river ribbon
    const rv = [], idx = []; const N = 120;
    for (let i = 0; i <= N; i++) { const x = i / N * 1000, y = T.riverY(x); rv.push(x, T.elev(x, y) + 0.6, y - T.riverHalf, x, T.elev(x, y) + 0.6, y + T.riverHalf); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3)); rg.setIndex(idx); rg.computeVertexNormals();
    statics.add(new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: 0x3b6f9c, transparent: true, opacity: 0.9 })));
    for (const f of T.fords) { const m = new THREE.Mesh(new THREE.BoxGeometry(f.r * 1.4, 0.5, T.riverHalf * 3), new THREE.MeshLambertMaterial({ color: 0xb9a77e })); m.position.set(f.x, T.elev(f.x, f.y) + 0.4, f.y); statics.add(m); const tp = textPlane('Ford', 30); tp.position.set(f.x, T.elev(f.x, f.y) + 1.2, f.y + 34); statics.add(tp); }
    for (const r of T.ridges) { const tp = textPlane(r.name, 90, '#3a2a1a'); tp.position.set(r.x, T.elev(r.x, r.y) + 1.2, r.y); statics.add(tp); }
    { const tp = textPlane(T.rail.name, 70); tp.position.set(T.rail.x, T.elev(T.rail.x, T.rail.y) + 1, T.rail.y + 30); statics.add(tp); }
    // rail line
    for (const rx of [T.rail.x - 6, T.rail.x + 6]) { const pts = []; for (let z = 20; z < 630; z += 10) pts.push(new THREE.Vector3(rx, T.elev(rx, z) + 0.5, z)); statics.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x2e2620 }))); }
    for (const d of T.depots) { for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 9), new THREE.MeshLambertMaterial({ color: 0x7a6248 })); b.position.set(d.x + (i - 1) * 17, T.elev(d.x, d.y) + 3, d.y); statics.add(b); const r = new THREE.Mesh(new THREE.ConeGeometry(9, 4, 4), new THREE.MeshLambertMaterial({ color: COL[d.side] })); r.position.set(d.x + (i - 1) * 17, T.elev(d.x, d.y) + 8, d.y); r.rotation.y = Math.PI / 4; statics.add(r); } const tp = textPlane(d.name, 80); tp.position.set(d.x, T.elev(d.x, d.y) + 0.8, d.y + 20); statics.add(tp); }
    // frontier
    const fp = []; for (let z = 0; z <= 640; z += 8) fp.push(new THREE.Vector3(500, T.elev(500, z) + 0.7, z));
    statics.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(fp), new THREE.LineDashedMaterial({ color: 0x222222, dashSize: 8, gapSize: 6 })));
    statics.children.forEach((c) => { if (c.computeLineDistances) c.computeLineDistances(); });
  }
  function buildNavalWorld(sim) {
    scene.background = new THREE.Color(0xa9c3d6);
    const geo = new THREE.PlaneGeometry(1400, 1000, 120, 90); geo.rotateX(-Math.PI / 2); geo.translate(500, 0, 320);
    water = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x1f4f78 })); scene.add(water);
    water.userData.base = Float32Array.from(geo.attributes.position.array);
    const C = sim.chart;
    for (const i of C.islands) { const m = new THREE.Mesh(new THREE.ConeGeometry(i.r, i.r * 0.45, 18), new THREE.MeshLambertMaterial({ color: 0x6f8a4e })); m.position.set(i.x, i.r * 0.2, i.y); statics.add(m); const b = new THREE.Mesh(new THREE.CylinderGeometry(i.r * 1.08, i.r * 1.15, 1.2, 18), new THREE.MeshLambertMaterial({ color: 0xd8c89a })); b.position.set(i.x, 0.2, i.y); statics.add(b); const tp = textPlane(i.name, 60, '#f2ead6'); tp.position.set(i.x, i.r * 0.45 + 0.5, i.y); statics.add(tp); }
    for (const s of C.shoals) { const m = new THREE.Mesh(new THREE.CircleGeometry(s.r, 24), new THREE.MeshLambertMaterial({ color: 0x6fa3a8, transparent: true, opacity: 0.75 })); m.rotation.x = -Math.PI / 2; m.position.set(s.x, 0.15, s.y); statics.add(m); const tp = textPlane(s.name, 50, '#eaf4f4'); tp.position.set(s.x, 0.3, s.y); statics.add(tp); }
    const lp = C.lane.map((p) => new THREE.Vector3(p.x, 0.25, p.y)); const lane = new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineDashedMaterial({ color: 0xf0e0a0, dashSize: 12, gapSize: 8 })); lane.computeLineDistances(); statics.add(lane);
    const tp = textPlane('Shipping lane', 80, '#f0e0a0'); tp.position.set(130, 0.3, 350); statics.add(tp);
    const ts = textPlane(C.strait.name, 60, '#f2ead6'); ts.position.set((C.strait.x0 + C.strait.x1) / 2, 0.3, 236); statics.add(ts);
    for (const p of C.ports) { const tp2 = textPlane(p.name, 80, '#f2ead6'); tp2.position.set(p.x, 0.3, p.y + 30); statics.add(tp2); }
    // wind arrow
    windArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(40, 3, 40), 50, 0xffffff, 12, 7); scene.add(windArrow);
  }
  let windArrow = null;

  // -------------------------------------------------------------- units
  const heightAt = (sim, x, y) => sim.kind === 'army' ? sim.terrain.elev(x, y) : 0;
  function makeArmyUnit(sim, u) {
    const g = new THREE.Group(); const figs = [];
    const n = u.t === 'inf' ? 24 : u.t === 'arm' ? 6 : u.t === 'art' ? 8 : 3;
    if (u.t === 'inf') { for (let i = 0; i < n; i++) { const s = soldier(u.side); s.position.set(-((i % 4) * 4) , 0, ((Math.floor(i / 4)) - 2.5) * 3.6 + ((i % 2) * 0.8)); g.add(s); figs.push(s); } }
    if (u.t === 'arm') { for (let i = 0; i < n; i++) { const tk = tank(u.side); tk.position.set(-((i % 2) * 11), 0, (Math.floor(i / 2) - 1) * 8); g.add(tk); figs.push(tk); for (let k = 0; k < 2; k++) { const s = soldier(u.side); s.position.set(tk.position.x - 5 - k * 2.5, 0, tk.position.z + (k ? 3 : -3)); g.add(s); figs.push(s); } } }
    if (u.t === 'art') { for (let i = 0; i < 4; i++) { const gun = fieldGun(u.side); gun.position.set(-(i % 2) * 12, 0, (Math.floor(i / 2) - 0.5) * 12); g.add(gun); figs.push(gun); for (let k = 0; k < 3; k++) { const s = soldier(u.side); s.position.set(gun.position.x - 2.6 - (k % 2) * 1.6, 0, gun.position.z + (k - 1) * 1.8); g.add(s); figs.push(s); } } }
    if (u.t === 'air') { for (let i = 0; i < n; i++) { const p = plane(u.side); p.position.set(-(i % 2) * 10, 0, (i - 1) * 9); g.add(p); figs.push(p); } }
    const ring = new THREE.Mesh(new THREE.RingGeometry(u.t === 'inf' ? 16 : 20, u.t === 'inf' ? 17.5 : 21.5, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.4; ring.visible = false; g.add(ring);
    const lab = label('', COLH[u.side]); lab.position.set(-6, u.t === 'air' ? 12 : 20, 0); g.add(lab);
    scene.add(g);
    return { g, figs, ring, lab, fallenShown: 0, fallenMeshes: [], lastDist: 0, stride: 0, side: u.side, t: u.t };
  }
  function makeNavalUnit(sim, u) {
    const g = u.t === 'AIR' ? new THREE.Group() : shipMesh(u.side, u.t);
    if (u.t === 'AIR') { for (let i = 0; i < 3; i++) { const p = plane(u.side); p.position.set(-i * 7, 0, (i - 1) * 7); g.add(p); } const ring = new THREE.Mesh(new THREE.RingGeometry(12, 13.5, 24), new THREE.MeshBasicMaterial({ color: 0xffe08a, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.visible = false; g.add(ring); g.userData = { ring, crew: [], turrets: [], flashes: [], fire: new THREE.Group(), smoke: new THREE.Group() }; }
    const lab = label('', COLH[u.side]); lab.position.set(0, u.t === 'AIR' ? 10 : 22, 0); g.add(lab);
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xdfeef5, transparent: true, opacity: 0.45, depthWrite: false })); wake.rotation.x = -Math.PI / 2; scene.add(wake);
    scene.add(g);
    return { g, lab, wake, side: u.side, t: u.t, figs: g.userData.crew || [], ring: g.userData.ring };
  }

  // effects: tracers, shells, splashes, torpedo wakes
  const fxGroup = new THREE.Group(); scene.add(fxGroup);
  const tracerMat = [new THREE.LineBasicMaterial({ color: 0xffe6a0 }), new THREE.LineBasicMaterial({ color: 0xffc0a0 })];
  const shellGeo = new THREE.SphereGeometry(0.9, 6, 5), shellMat = new THREE.MeshBasicMaterial({ color: 0x2a2a2a });
  const splashMat = new THREE.MeshLambertMaterial({ color: 0xe6f2f8, transparent: true, opacity: 0.8 });
  const torpMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.7 });

  // -------------------------------------------------------------- camera
  const cam = { tx: 500, tz: 320, dist: 980, yaw: 0, pitch: 1.25, follow: null, orbit: false };
  function applyCam() {
    cam.dist = Math.max(6, Math.min(1800, cam.dist));
    cam.pitch = Math.max(0.08, Math.min(1.45, cam.pitch));
    const cx = cam.tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
    const cz = cam.tz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
    const cy = groundY(cam.tx, cam.tz) + Math.sin(cam.pitch) * cam.dist + 1.6;
    camera.position.set(cx, cy, cz); camera.lookAt(cam.tx, groundY(cam.tx, cam.tz) + 2.2, cam.tz);
  }
  function groundY(x, z) { const s = getSim(); return s && s.kind === 'army' ? s.terrain.elev(x, z) : 0; }
  const dom = renderer.domElement;
  let drag = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(ev) {
    const r = dom.getBoundingClientRect(); ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const sim = getSim(); if (!sim) return null;
    let best = null, bd = Infinity;
    for (const [id, o] of unitObjs) { const p = new THREE.Vector3(); o.g.getWorldPosition(p); const d = ray.ray.distanceToPoint(p); const size = sim.kind === 'army' ? 16 : 20; if (d < Math.max(size, cam.dist * 0.03) && d < bd) { bd = d; best = id; } }
    return best;
  }
  dom.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0, btn: e.button }; dom.setPointerCapture?.(e.pointerId); dom.style.cursor = 'grabbing'; });
  dom.addEventListener('pointermove', (e) => {
    const sim = getSim();
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      if (drag.btn === 2 || e.shiftKey || drag.orbit) { cam.yaw -= dx * 0.006; cam.pitch += dy * 0.005; }
      else { const k = cam.dist * 0.0016; cam.tx -= (dx * Math.cos(cam.yaw) - dy * Math.sin(cam.yaw)) * k * (cam.pitch < 0.6 ? 1 : 1.2); cam.tz += (dx * Math.sin(cam.yaw) + dy * Math.cos(cam.yaw)) * k; cam.follow = null; }
      cam.tx = Math.max(-100, Math.min(1100, cam.tx)); cam.tz = Math.max(-100, Math.min(740, cam.tz));
    }
    if (opts.onHover && sim) { const id = pick(e); opts.onHover(id, e.clientX, e.clientY); }
  });
  dom.addEventListener('pointerup', (e) => { if (drag && drag.moved < 5) { const id = pick(e); select(id); } drag = null; dom.style.cursor = 'grab'; });
  dom.addEventListener('contextmenu', (e) => e.preventDefault());
  dom.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist *= Math.exp(e.deltaY * 0.0012); if (cam.dist < 60 && cam.pitch > 0.9) cam.pitch = Math.max(0.35, cam.pitch - 0.02); }, { passive: false });
  let selected = null;
  function select(id, lock = true) { selected = id; if (id && lock) { cam.follow = id; const sim = getSim(); cam.dist = sim?.kind === 'naval' ? 48 : 34; cam.pitch = 0.38; } if (!id) cam.follow = null; opts.onSelect?.(id); }
  const onKey = (e) => { if (!container.isConnected || container.offsetParent === null) return; if (e.key === '+' || e.key === '=') cam.dist /= 1.25; else if (e.key === '-' || e.key === '_') cam.dist *= 1.25; else if (e.key === 'o' || e.key === 'O') toggleOrbit(); };
  window.addEventListener('keydown', onKey);
  function toggleOrbit() { cam.orbit = !cam.orbit; if (cam.orbit) { if (cam.pitch > 0.7) cam.pitch = 0.45; } else { cam.pitch = 1.25; cam.yaw = 0; } return cam.orbit; }
  function overview() { cam.follow = null; cam.tx = 500; cam.tz = 320; cam.dist = 980; cam.pitch = 1.25; cam.yaw = 0; cam.orbit = false; }

  // -------------------------------------------------------------- frame
  function resize() { const w = container.clientWidth || 800, h = container.clientHeight || 500; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  function updateArmy(sim) {
    const T = sim.terrain;
    for (const u of sim.units) {
      let o = unitObjs.get(u.id); if (!o) { o = makeArmyUnit(sim, u); unitObjs.set(u.id, o); }
      const h = T.elev(u.x, u.y);
      o.g.position.set(u.x, h, u.y);
      const face = u.t === 'air' ? Math.atan2(u.vy, u.vx) || u.heading : u.heading;
      o.g.rotation.y = -face;
      const dead = u.state === 'destroyed';
      const frac = Math.max(0, u.men / u.maxMen);
      const speed = Math.hypot(u.vx, u.vy);
      const moved = Math.hypot(u.x - u.px, u.y - u.py);
      o.stride += moved * 0.9;
      const firing = sim.t - u.lastFire < 0.18;
      const soldiers = o.figs.filter((f) => f.userData.legs);
      const standing = dead ? 0 : Math.ceil(soldiers.length * frac);
      soldiers.forEach((s, i) => {
        const ud = s.userData;
        if (i >= standing) { // a casualty: lies where he fell
          if (!s.userData.down) { s.userData.down = true; s.rotation.z = Math.PI / 2; s.position.y = 0.5; ud.flash.visible = false; }
          return;
        }
        if (s.userData.down) { s.userData.down = false; s.rotation.z = 0; }
        s.visible = true;
        const moving = speed > 0.8 && u.state !== 'engaged' && u.state !== 'shelling';
        const ph = o.stride + i * 0.7;
        if (moving) { ud.legs[0].rotation.z = Math.sin(ph) * 0.55; ud.legs[1].rotation.z = -Math.sin(ph) * 0.55; ud.arms[0].rotation.z = -Math.sin(ph) * 0.35; s.position.y = 0; ud.hips.rotation.z = 0; ud.rifle.rotation.y = 0; }
        else { ud.legs[0].rotation.z = 0; ud.legs[1].rotation.z = 0; }
        const crouched = u.entrenched > 0.3 || u.state === 'engaged' || u.state === 'shelling';
        ud.hips.position.y = crouched && !moving ? 0.85 : 1.25;
        const aiming = u.state === 'engaged' || u.state === 'flanking' || u.state === 'shelling';
        if (aiming) { ud.arms[0].rotation.z = -1.35; ud.arms[1].rotation.z = -1.35; ud.rifle.rotation.z = 0; ud.rifle.position.y = 0.95; } else { ud.arms[0].rotation.z = moving ? -Math.sin(ph) * 0.35 : 0; ud.arms[1].rotation.z = moving ? Math.sin(ph) * 0.35 : 0; ud.rifle.position.y = 0.75; }
        ud.flash.visible = firing && aiming && u.t !== 'art' && (i + Math.floor(sim.t * 10)) % 3 === 0;
        if (u.state === 'routing') { ud.rifle.visible = false; } else ud.rifle.visible = true;
        if (u.t === 'art') { ud.arms[0].rotation.z = firing ? -0.9 : -0.3; }
      });
      for (const f of o.figs) {
        if (f.userData.tur) { // tank: turret turns toward the target
          const tg = u.target; if (tg) f.userData.tur.rotation.y = -(Math.atan2(tg.y - u.y, tg.x - u.x) - face);
          f.userData.flash.visible = firing;
          f.visible = !dead || false; if (dead) { f.rotation.z = 0.25; }
          const idx = o.figs.indexOf(f); if (idx >= Math.ceil(o.figs.filter((q) => q.userData.tur).length * frac) && o.figs.filter((q) => q.userData.tur).length) { /* knocked out */ f.traverse?.((m) => { if (m.isMesh && m !== f.userData.flash) m.material = m.userData.burnt || (m.userData.burnt = new THREE.MeshLambertMaterial({ color: 0x2b2622 })); }); }
        }
        if (f.userData.flash && !f.userData.tur && !f.userData.legs) f.userData.flash.visible = firing; // gun flash
      }
      if (u.t === 'air') { o.g.position.y = h + 55; o.g.rotation.z = u.state === 'destroyed' ? 0.8 : 0; o.g.visible = !dead; }
      o.ring.visible = selected === u.id;
      const nm = (u.t === 'inf' ? 'Inf' : u.t === 'arm' ? 'Arm' : u.t === 'art' ? 'Art' : 'Air') + ' ' + Math.round(frac * 100) + '%' + (u.state === 'routing' ? ' ROUT' : dead ? ' LOST' : '');
      if (o.labText !== nm) { o.labText = nm; o.g.remove(o.lab); o.lab = label(nm, COLH[u.side]); o.lab.position.set(-6, u.t === 'air' ? 12 : 20, 0); o.g.add(o.lab); }
      o.lab.visible = cam.dist > 90;
      if (u.state === 'routing') o.g.rotation.y = -u.heading;
    }
  }
  function updateNaval(sim) {
    if (water) {
      const p = water.geometry.attributes.position, b = water.userData.base, amp = 0.25 + sim.sea * 0.22, wx = Math.cos(sim.wind.dir), wz = Math.sin(sim.wind.dir);
      for (let i = 0; i < p.count; i++) { const x = b[i * 3], z = b[i * 3 + 2]; const ph = (x * wx + z * wz) * 0.05 - sim.t * (0.8 + sim.sea * 0.2); p.setY(i, Math.sin(ph) * amp + Math.sin(x * 0.11 - z * 0.07 + sim.t * 1.3) * amp * 0.35); }
      p.needsUpdate = true; water.geometry.computeVertexNormals();
    }
    if (windArrow) { windArrow.setDirection(new THREE.Vector3(Math.cos(sim.wind.dir), 0, Math.sin(sim.wind.dir))); windArrow.setLength(20 + sim.wind.kn * 2.5, 10, 6); }
    for (const u of sim.ships) {
      let o = unitObjs.get(u.id); if (!o) { o = makeNavalUnit(sim, u); unitObjs.set(u.id, o); }
      const sunk = u.state === 'sunk';
      o.g.visible = !sunk; o.wake.visible = !sunk && u.t !== 'AIR' && u.speed > 2;
      const wave = water ? Math.sin((u.x * Math.cos(sim.wind.dir) + u.y * Math.sin(sim.wind.dir)) * 0.05 - sim.t * 1.2) * (0.2 + sim.sea * 0.15) : 0;
      o.g.position.set(u.x, u.t === 'AIR' ? 38 : wave - (u.t === 'SS' ? 0.6 : 0) - (u.state === 'sinking' ? u.sinkT * 0.35 : 0), u.y);
      o.g.rotation.y = -u.heading;
      o.g.rotation.x = u.state === 'sinking' ? -u.list * 0.5 : 0;
      o.g.rotation.z = (u.state === 'sinking' ? u.list * 0.9 * (u.side ? -1 : 1) : 0) + (u.t !== 'AIR' ? Math.sin(sim.t * 0.9 + u.x * 0.01) * sim.sea * 0.004 : 0);
      const ud = o.g.userData;
      for (const tur of ud.turrets || []) tur.rotation.y = -(u.turret - u.heading);
      const fired = u.lastGunT !== undefined;
      const flashing = sim.shots.some((s) => s.by === u.id && sim.t - s.t0 >= 0 && sim.t - s.t0 < 0.16);
      for (const fl of ud.flashes || []) fl.visible = flashing;
      if (ud.fire) ud.fire.visible = u.onFire > 5 && !sunk;
      if (ud.smoke) ud.smoke.visible = (u.onFire > 5 || u.hull < 45) && !sunk;
      // crew losses show: sailors lost with the crew
      const crew = ud.crew || []; const stand = Math.ceil(crew.length * Math.max(0, u.crew / u.maxCrew));
      crew.forEach((s, i) => { if (i >= stand) { if (!s.userData.down) { s.userData.down = true; s.rotation.z = Math.PI / 2; s.position.y -= 0.8; } } });
      // wake behind the stern
      const C = SHIP_CLASS[u.t], L = C.len * 1.3, wl = 20 + u.speed * 2.2;
      o.wake.scale.set(wl, C.beam * 2.2, 1); o.wake.position.set(u.x - Math.cos(u.heading) * (L / 2 + wl / 2), 0.35, u.y - Math.sin(u.heading) * (L / 2 + wl / 2)); o.wake.rotation.z = -u.heading;
      o.ring.visible = selected === u.id;
      const nm = u.t + ' ' + (u.t === 'AIR' ? '' : Math.round(u.hull) + '%') + (u.state === 'sinking' ? ' SINKING' : '');
      if (o.labText !== nm) { o.labText = nm; o.g.remove(o.lab); o.lab = label(nm, COLH[u.side]); o.lab.position.set(0, u.t === 'AIR' ? 10 : 22, 0); o.g.add(o.lab); }
      o.lab.visible = cam.dist > 90;
    }
  }

  const fxObjs = [];
  function clearFx() { for (const m of fxObjs) fxGroup.remove(m); fxObjs.length = 0; }
  function addFx(m) { fxGroup.add(m); fxObjs.push(m); }
  function updateFx(sim) {
    clearFx();
    const army = sim.kind === 'army';
    for (const s of sim.shots) {
      const age = sim.t - s.t0; if (age < 0 || age > s.dur + (army ? 0.6 : 1.4)) continue;
      const y0 = army ? sim.terrain.elev(s.x0, s.y0) + (s.kind === 'bomb' ? 55 : 2.5) : 4, y1 = army ? sim.terrain.elev(s.x1, s.y1) + 1 : 0.5;
      if (age <= s.dur) {
        const k = age / s.dur;
        if (s.kind === 'shell' || s.kind === 'salvo' || s.kind === 'bomb' || s.kind === 'tank') {
          const x = s.x0 + (s.x1 - s.x0) * k, z = s.y0 + (s.y1 - s.y0) * k, arc = Math.sin(Math.PI * k) * (s.kind === 'tank' ? 2 : Math.hypot(s.x1 - s.x0, s.y1 - s.y0) * (s.kind === 'salvo' ? 0.18 : 0.25));
          const m = new THREE.Mesh(shellGeo, shellMat); m.position.set(x, y0 + (y1 - y0) * k + arc, z); if (!army) m.scale.setScalar(0.8); addFx(m);
        } else {
          const k0 = Math.max(0, k - 0.25), a = new THREE.Vector3(s.x0 + (s.x1 - s.x0) * k0, y0 + 1, s.y0 + (s.y1 - s.y0) * k0), b = new THREE.Vector3(s.x0 + (s.x1 - s.x0) * k, y0 + (y1 - y0) * k + 1, s.y0 + (s.y1 - s.y0) * k);
          addFx(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), tracerMat[s.side]));
        }
      } else {
        const k = (age - s.dur) / (army ? 0.6 : 1.4);
        if (!army) { const sp = new THREE.Mesh(new THREE.ConeGeometry(1.5 + k * 3, 6 + k * (s.hit ? 6 : 16), 7), splashMat); sp.position.set(s.x1, 3 + k * 4, s.y1); sp.material = splashMat; addFx(sp); }
        else { const col = s.hit ? 0x4a3a2a : 0x6b5a44; const p = new THREE.Mesh(new THREE.SphereGeometry(1.5 + k * (s.kind === 'shell' || s.kind === 'bomb' ? 7 : 2), 7, 5), new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0.7 * (1 - k) })); p.position.set(s.x1, y1 + 1 + k * 3, s.y1); addFx(p); }
      }
    }
    if (!army) {
      for (const p of sim.torps) { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 1.2), torpMat); m.rotation.x = -Math.PI / 2; m.rotation.z = -p.heading; m.position.set(p.x - Math.cos(p.heading) * 13, 0.4, p.y - Math.sin(p.heading) * 13); addFx(m); const h = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 4), shellMat); h.position.set(p.x, 0.5, p.y); addFx(h); }
      for (const p of sim.splashes) { const k = (sim.t - p.t0) / 3; const sp = new THREE.Mesh(new THREE.ConeGeometry(3 + k * 4, 18 + k * 20, 8), splashMat); sp.position.set(p.x, 8, p.y); addFx(sp); }
    }
  }

  function render() {
    const sim = getSim(); if (!sim) return;
    if (builtFor !== sim) {
      builtFor = sim; for (const o of unitObjs.values()) { scene.remove(o.g); if (o.wake) scene.remove(o.wake); } unitObjs.clear();
      if (terrainMesh) { scene.remove(terrainMesh); terrainMesh = null; } if (water) { scene.remove(water); water = null; } if (windArrow) { scene.remove(windArrow); windArrow = null; }
      scene.remove(statics); statics = new THREE.Group(); scene.add(statics);
      if (sim.kind === 'army') buildArmyWorld(sim); else buildNavalWorld(sim);
      selected = null; overview();
    }
    if (sim.kind === 'army') updateArmy(sim); else updateNaval(sim);
    for (const id of [...unitObjs.keys()]) { const list = sim.kind === 'army' ? sim.units : sim.ships; if (!list.some((u) => u.id === id)) { const o = unitObjs.get(id); scene.remove(o.g); if (o.wake) scene.remove(o.wake); unitObjs.delete(id); } }
    updateFx(sim);
    if (cam.follow) { const o = unitObjs.get(cam.follow); if (o) { cam.tx += (o.g.position.x - cam.tx) * 0.12; cam.tz += (o.g.position.z - cam.tz) * 0.12; } }
    applyCam();
    renderer.render(scene, camera);
  }
  function dispose() { ro.disconnect(); window.removeEventListener('keydown', onKey); renderer.dispose(); dom.remove(); }
  return { render, dispose, select, toggleOrbit, overview, zoom: (f) => { cam.dist *= f; }, cam, get selected() { return selected; }, canvas: dom, scene, camera };
}
