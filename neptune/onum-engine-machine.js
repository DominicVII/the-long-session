/* onum-engine-machine.js — THE MACHINE ITSELF, for "One Nation, Under, ME." (20261204a)
 *
 * The Engine Room's back wall, with the casing off. While the Engine is still the Treasury's adding engines (stages 0 and 1)
 * it is a row of brass calculating columns whose figure wheels turn to the numbers the laboratory is computing at that
 * moment. From stage 2 it is a row of open-frame racks: bare compute sleds with their boards, memory, heatsinks and fan
 * walls showing, fibre leads to the switch at the top of each rack, a yellow fibre trough overhead, and from stage 4 cold
 * plates, hoses, manifolds and two coolant units at the ends of the row. Every status light, every fan and both telemetry
 * screens are driven by the laboratory's real work (window.ONUM_LAB): the operations it is doing per second, the runs in
 * progress, the verdicts. When nothing is being computed the machine idles.
 *
 * Plain script; it uses the THREE the page passes in. Built through the bridge in session.html (engMachineBuild) in place
 * of the old back-wall units; without this file the room is built as before. Look only: nothing here reads or writes a save.
 */
(function(){
"use strict";
if (typeof window === "undefined" || window.ONUM_ENGINE_MACHINE) return;
const MOD = window.ONUM_ENGINE_MACHINE = { v: 1, build: "20261204a" };
let T = null;
const C = {};                                   /* shared textures, materials and base geometries, kept across rebuilds (_shared) */
const now = () => (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function sh(o) { if (o) o._shared = true; return o; }
function hash(i) { let h = (i * 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; }

/* ------------------------------------------------------------------ textures, drawn once ---------------------------------- */
function tex(key, w, h, draw, opt) {
  if (C["t:" + key]) return C["t:" + key];
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new T.CanvasTexture(c); if (!(opt && opt.linear)) { try { t.encoding = T.sRGBEncoding; } catch (e) {} }
  try { t.anisotropy = 8; } catch (e) {}
  if (opt && opt.rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(opt.rep[0], opt.rep[1]); }
  return C["t:" + key] = sh(t);
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function pcbTex() {
  return tex("pcb", 1024, 1024, (g, w, h) => {
    let s = 7; const R = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    g.fillStyle = "#0c3523"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = "rgba(0,0,0," + (R() * 0.06) + ")"; g.fillRect(R() * w, R() * h, 2, 2); }
    /* copper under the mask: Manhattan-routed buses and single traces */
    g.lineCap = "round";
    for (let b = 0; b < 70; b++) { let x = R() * w, y = R() * h; const n = 3 + Math.floor(R() * 7), sp = 5 + R() * 3; g.strokeStyle = R() < 0.5 ? "#1d5c3c" : "#18503a"; g.lineWidth = 2 + R() * 1.5;
      const segs = []; for (let k = 0; k < 3 + Math.floor(R() * 3); k++) { const horiz = k % 2 === 0, L = 40 + R() * 260; segs.push([horiz, R() < 0.5 ? -L : L]); }
      for (let t = 0; t < n; t++) { let px = x + (segs[0][0] ? 0 : t * sp), py = y + (segs[0][0] ? t * sp : 0); g.beginPath(); g.moveTo(px, py); segs.forEach(sg => { if (sg[0]) px += sg[1]; else py += sg[1]; g.lineTo(px, py); }); g.stroke(); } }
    /* vias */
    for (let i = 0; i < 1400; i++) { const x = R() * w, y = R() * h; g.fillStyle = "#b99a4e"; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); g.fillStyle = "#0a2a1c"; g.beginPath(); g.arc(x, y, 1.1, 0, 7); g.fill(); }
    /* CPU sockets and VRM phases */
    [[0.27, 0.55], [0.73, 0.55]].forEach(([u, v]) => { const cx = u * w, cy = v * h; g.fillStyle = "#1b1d20"; g.fillRect(cx - 110, cy - 130, 220, 260); g.strokeStyle = "#e9e6da"; g.lineWidth = 3; g.strokeRect(cx - 118, cy - 138, 236, 276);
      for (let k = 0; k < 12; k++) { g.fillStyle = "#2a2a2c"; g.fillRect(cx - 150, cy - 120 + k * 21, 22, 16); g.fillStyle = "#8a8f94"; g.fillRect(cx - 146, cy - 117 + k * 21, 14, 10); } });
    /* passives and small ICs */
    for (let i = 0; i < 900; i++) { const x = R() * w, y = R() * h, big = R() < 0.08; g.fillStyle = big ? "#121212" : (R() < 0.5 ? "#7a5a3a" : "#3c3c3c"); const a = big ? 16 + R() * 26 : 4 + R() * 3, b = big ? 16 + R() * 26 : 2 + R() * 2; g.fillRect(x, y, a, b);
      if (!big) { g.fillStyle = "#c9c3b0"; g.fillRect(x - 1, y, 1.4, b); g.fillRect(x + a, y, 1.4, b); } else { g.fillStyle = "#9a9a9a"; for (let p = 2; p < a - 2; p += 3) { g.fillRect(x + p, y - 2, 1.4, 2); g.fillRect(x + p, y + b, 1.4, 2); } } }
    /* silkscreen */
    g.fillStyle = "#e9e6da"; g.font = "bold 22px monospace"; g.fillText("ENGINE NODE  REV C  2026", 40, 60); g.font = "16px monospace";
    for (let i = 0; i < 120; i++) g.fillText(["R", "C", "U", "Q", "L", "J", "TP"][Math.floor(R() * 7)] + Math.floor(R() * 400), R() * w, R() * h);
    g.strokeStyle = "#e9e6da"; g.lineWidth = 2; for (let i = 0; i < 50; i++) g.strokeRect(R() * w, R() * h, 20 + R() * 60, 12 + R() * 40);
    [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30], [w / 2, 30], [w / 2, h - 30]].forEach(([x, y]) => { g.fillStyle = "#c9a650"; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.fillStyle = "#050505"; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); });
  });
}
function ioTex() {
  return tex("io", 1024, 96, (g, w, h) => {
    g.fillStyle = "#17181b"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(0, 0, w, 3);
    /* asset tag with a barcode */
    g.fillStyle = "#ecebe4"; g.fillRect(150, 18, 180, 60); g.fillStyle = "#111"; let x = 160; for (let i = 0; i < 46; i++) { const bw = 1 + (i * 7 % 3); g.fillRect(x, 24, bw, 34); x += bw + 1 + (i % 2); }
    g.font = "bold 13px monospace"; g.fillText("ENG-" + "0417", 160, 72);
    g.fillStyle = "#cfd2d6"; g.font = "bold 13px sans-serif"; g.fillText("PWR", 40, 86); g.fillText("ACT", 66, 86); g.fillText("RUN", 94, 86);
    /* management RJ45, USB, two SFP28 cages */
    g.fillStyle = "#9aa0a6"; g.fillRect(560, 24, 54, 46); g.fillStyle = "#050505"; g.fillRect(566, 30, 42, 34); g.fillStyle = "#c8a24a"; for (let k = 0; k < 8; k++) g.fillRect(570 + k * 4.6, 32, 2, 8);
    g.fillStyle = "#9aa0a6"; g.fillRect(640, 34, 40, 18); g.fillStyle = "#1a3c8f"; g.fillRect(644, 38, 32, 10);
    [722, 802].forEach(px => { g.fillStyle = "#b9bec4"; g.fillRect(px, 20, 70, 56); g.fillStyle = "#08090a"; g.fillRect(px + 7, 30, 56, 36); g.fillStyle = "#6d7278"; g.fillRect(px + 7, 30, 56, 4); });
    g.fillStyle = "#cfd2d6"; g.font = "bold 12px sans-serif"; g.fillText("MGMT", 566, 88); g.fillText("P1", 750, 90); g.fillText("P2", 830, 90);
    for (let k = 0; k < 18; k++) { g.fillStyle = "#0a0a0b"; rr(g, 900 + (k % 6) * 18, 22 + Math.floor(k / 6) * 18, 12, 12, 3); g.fill(); }
  });
}
function holeTex() { return tex("holes", 32, 64, (g, w, h) => { g.fillStyle = "#1b1c1f"; g.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) { g.fillStyle = "#020202"; g.fillRect(9, 4 + k * 21, 14, 14); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(9, 4 + k * 21 + 14, 14, 1); } }, { rep: [1, 45] }); }
function dimmTex() {
  return tex("dimm", 256, 64, (g, w, h) => { g.fillStyle = "#0f4a2c"; g.fillRect(0, 0, w, h); for (let k = 0; k < 9; k++) { g.fillStyle = "#121214"; g.fillRect(10 + k * 26, 10, 20, 30); g.fillStyle = "#5c5c60"; g.font = "6px monospace"; g.fillText("D4", 13 + k * 26, 27); }
    g.fillStyle = "#d1ac3c"; for (let x = 4; x < w - 4; x += 3) g.fillRect(x, h - 10, 2, 9); g.fillStyle = "#e7e3d5"; g.fillRect(100, 44, 52, 8); });
}
function psuTex() {
  return tex("psu", 1024, 160, (g, w, h) => { g.fillStyle = "#121315"; g.fillRect(0, 0, w, h);
    for (let m = 0; m < 4; m++) { const x0 = 12 + m * 252; g.fillStyle = "#1f2124"; g.fillRect(x0, 10, 236, 140); g.fillStyle = "#050506";
      for (let r = 0; r < 9; r++) for (let c = 0; c < 22; c++) { g.beginPath(); g.arc(x0 + 20 + c * 8 + (r % 2) * 4, 22 + r * 13, 3, 0, 7); g.fill(); }
      g.fillStyle = "#8d9196"; g.fillRect(x0 + 196, 30, 12, 100); g.fillStyle = "#e9e6da"; g.font = "bold 14px sans-serif"; g.fillText("PSU " + (m + 1) + "  3.0kW", x0 + 18, 146); }
  });
}
function swTex() {
  return tex("sw", 1024, 96, (g, w, h) => { g.fillStyle = "#151619"; g.fillRect(0, 0, w, h); g.fillStyle = "#e9e6da"; g.font = "bold 14px sans-serif"; g.fillText("TOR-SWITCH 32x400G", 20, 54);
    for (let k = 0; k < 32; k++) { const x = 240 + (k % 16) * 46, y = 10 + Math.floor(k / 16) * 40; g.fillStyle = "#b5bac0"; g.fillRect(x, y, 40, 34); g.fillStyle = "#07080a"; g.fillRect(x + 4, y + 6, 32, 22); }
  });
}
function dialTex() {
  return tex("dial", 128, 128, (g, w, h) => { g.fillStyle = "#f2efe6"; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = "#111"; g.lineWidth = 2;
    for (let k = 0; k <= 20; k++) { const a = Math.PI * 0.75 + k / 20 * Math.PI * 1.5, r0 = k % 5 ? 48 : 42; g.beginPath(); g.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0); g.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); g.stroke(); }
    g.fillStyle = "#111"; g.font = "bold 11px sans-serif"; g.fillText("bar", 54, 96); g.strokeStyle = "#a01d14"; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(-0.6) * 44, 64 + Math.sin(-0.6) * 44); g.stroke(); g.fillStyle = "#222"; g.beginPath(); g.arc(64, 64, 6, 0, 7); g.fill(); });
}
function digitTex() {
  return tex("digits", 1280, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#7a5a24"); gr.addColorStop(0.18, "#d9b46a"); gr.addColorStop(0.5, "#b88d3f"); gr.addColorStop(0.82, "#d1ab62"); gr.addColorStop(1, "#6f5020");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = "rgba(60,40,10," + Math.random() * 0.08 + ")"; g.fillRect(Math.random() * w, Math.random() * h, 3, 1); }
    g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 84px Georgia, 'Times New Roman', serif";
    for (let k = 0; k < 10; k++) { const x = (k + 0.5) * w / 10; g.fillStyle = "rgba(255,235,190,.35)"; g.fillText(String(k), x + 2, h / 2 + 4); g.fillStyle = "#1c1206"; g.fillText(String(k), x, h / 2 + 2);
      g.fillStyle = "rgba(40,25,5,.55)"; g.fillRect(k * w / 10, 0, 2, h); }
  });
}
function glowTex() {
  return tex("glow", 64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.18, "rgba(255,255,255,.55)"); gr.addColorStop(0.5, "rgba(255,255,255,.12)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, { linear: true });
}

/* ------------------------------------------------------------------ light the metal ----------------------------------------- */
/* metals need something to reflect: a small stand-in of this room (dark panelling, warm lamps overhead, the board's glow on
   the left wall, the racks' cold light) is prefiltered once into an environment map used by the machine's materials only */
function envMap(renderer) {
  if (C.env !== undefined) return C.env; C.env = null;
  try {
    const sc = new T.Scene(), box = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0x2b2620, side: T.BackSide }));
    box.scale.set(12, 4.6, 14); box.position.set(0, 2.3, 0); sc.add(box);
    const fl = new T.Mesh(new T.PlaneGeometry(12, 14), new T.MeshBasicMaterial({ color: 0x3a342c })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.01; sc.add(fl);
    const lamp = new T.MeshBasicMaterial({ color: 0xffffff }); lamp.color.setRGB(9, 7.2, 5.0);
    [-4, 0, 4].forEach(z => { const m = new T.Mesh(new T.BoxGeometry(1.2, 0.05, 1.2), lamp); m.position.set(0, 4.5, z); sc.add(m); });
    const board = new T.MeshBasicMaterial({ color: 0xffffff }); board.color.setRGB(0.9, 1.1, 1.4); const bd = new T.Mesh(new T.BoxGeometry(0.05, 2.3, 4.6), board); bd.position.set(-5.9, 2.5, 0); sc.add(bd);
    const cold = new T.MeshBasicMaterial({ color: 0xffffff }); cold.color.setRGB(0.4, 1.2, 1.8); const cs = new T.Mesh(new T.BoxGeometry(8, 1.6, 0.05), cold); cs.position.set(0, 1.1, 6.9); sc.add(cs);
    const pm = new T.PMREMGenerator(renderer); const rt = pm.fromScene(sc, 0.03); pm.dispose();
    sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    C.env = sh(rt.texture);
  } catch (e) { C.env = null; try { console.warn("engine machine: no environment map", e); } catch (x) {} }
  return C.env;
}
function mat(key, o, envI) {
  if (C["m:" + key]) return C["m:" + key];
  const m = new T.MeshStandardMaterial(o); if (C.env) { m.envMap = C.env; m.envMapIntensity = envI == null ? 0.8 : envI; }
  return C["m:" + key] = sh(m);
}
function mats() {
  return {
    black: mat("black", { color: 0x16171a, roughness: 0.55, metalness: 0.35 }, 0.5),
    rail: mat("rail", { color: 0xffffff, map: holeTex(), roughness: 0.5, metalness: 0.4 }, 0.5),
    galv: mat("galv", { color: 0xa3a9b0, roughness: 0.38, metalness: 0.9 }, 1.0),
    alu: mat("alu", { color: 0xd3d6da, roughness: 0.28, metalness: 0.95 }, 1.1),
    copper: mat("copper", { color: 0xc27a45, roughness: 0.26, metalness: 1.0 }, 1.1),
    brass: mat("brass", { color: 0xc49a4c, roughness: 0.3, metalness: 1.0 }, 1.15),
    steel: mat("steel", { color: 0xb9bec4, roughness: 0.22, metalness: 1.0 }, 1.1),
    iron: mat("iron", { color: 0x2a2a2c, roughness: 0.72, metalness: 0.55 }, 0.5),
    oak: mat("oak", { color: 0x4e321d, roughness: 0.45, metalness: 0.0 }, 0.35),
    pcb: mat("pcb", { color: 0xffffff, map: pcbTex(), roughness: 0.34, metalness: 0.15 }, 0.6),
    io: mat("io", { color: 0xffffff, map: ioTex(), roughness: 0.45, metalness: 0.4 }, 0.5),
    dimm: mat("dimm", { color: 0xffffff, map: dimmTex(), roughness: 0.4, metalness: 0.2 }, 0.5),
    psu: mat("psu", { color: 0xffffff, map: psuTex(), roughness: 0.5, metalness: 0.4 }, 0.5),
    sw: mat("sw", { color: 0xffffff, map: swTex(), roughness: 0.45, metalness: 0.4 }, 0.5),
    fan: mat("fan", { color: 0x121315, roughness: 0.62, metalness: 0.05 }, 0.3),
    blade: mat("blade", { color: 0x232529, roughness: 0.5, metalness: 0.05 }, 0.3),
    aqua: mat("aqua", { color: 0x13a6b5, roughness: 0.42, metalness: 0.0 }, 0.4),
    yellow: mat("yellow", { color: 0xf2c200, roughness: 0.45, metalness: 0.0 }, 0.4),
    cat6: mat("cat6", { color: 0x2a62c9, roughness: 0.5, metalness: 0.0 }, 0.3),
    hoseB: mat("hoseB", { color: 0x1d58c4, roughness: 0.28, metalness: 0.0 }, 0.6),
    hoseR: mat("hoseR", { color: 0xb3241b, roughness: 0.28, metalness: 0.0 }, 0.6),
    insul: mat("insul", { color: 0x0f0f10, roughness: 0.92, metalness: 0.0 }, 0.2),
    paint: mat("paint", { color: 0x1f4f8f, roughness: 0.4, metalness: 0.3 }, 0.6),
    red: mat("red", { color: 0x9c1f18, roughness: 0.4, metalness: 0.3 }, 0.6),
    strap: mat("strap", { color: 0x0b0b0c, roughness: 0.8, metalness: 0.0 }, 0.2),
    led: sh(new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })),
    halo: sh(new T.MeshBasicMaterial({ color: 0xffffff, map: glowTex(), transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide }))
  };
}

/* ------------------------------------------------------------------ geometry ------------------------------------------------ */
const _q = () => new T.Quaternion(), _v = (x, y, z) => new T.Vector3(x, y, z);
function MX(x, y, z, sx, sy, sz, rx, ry, rz) { return new T.Matrix4().compose(_v(x, y, z), _q().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), _v(sx, sy, sz)); }
/* merge indexed or plain geometries (position, normal, uv) under their matrices into one */
function merge(parts) {
  let nv = 0, ni = 0; parts.forEach(p => { nv += p.g.attributes.position.count; ni += p.g.index ? p.g.index.count : p.g.attributes.position.count; });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let ov = 0, oi = 0; const v = new T.Vector3(), nm = new T.Matrix3();
  parts.forEach(p => {
    const g = p.g, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, m = p.m || new T.Matrix4(); nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { const o = (ov + i) * 3; v.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(m); pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      if (N) { v.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize(); nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z; }
      if (U) { uv[(ov + i) * 2] = U.getX(i); uv[(ov + i) * 2 + 1] = U.getY(i); } }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov; else for (let i = 0; i < P.count; i++) idx[oi + i] = ov + i;
    ov += P.count; oi += g.index ? g.index.count : P.count; if (!p.keep) g.dispose();
  });
  const out = new T.BufferGeometry(); out.setAttribute("position", new T.BufferAttribute(pos, 3)); out.setAttribute("normal", new T.BufferAttribute(nor, 3)); out.setAttribute("uv", new T.BufferAttribute(uv, 2)); out.setIndex(new T.BufferAttribute(idx, 1));
  out.computeBoundingSphere(); return out;
}
const SPHERE = () => new T.Sphere(_v(0, 1.7, 13.2), 6.8);
function igeo(key, make) { if (C["g:" + key]) return C["g:" + key]; const g = make(); g.boundingSphere = SPHERE(); return C["g:" + key] = sh(g); }
const BOXI = () => igeo("box", () => new T.BoxGeometry(1, 1, 1));
const CYLI = () => igeo("cyl", () => new T.CylinderGeometry(0.5, 0.5, 1, 18, 1));
const CYLZ = () => igeo("cylz", () => { const g = new T.CylinderGeometry(0.5, 0.5, 1, 18, 1); g.rotateX(Math.PI / 2); return g; });
/* a finned heatsink, unit size: base plate, 15 fins along the airflow (z), two copper heat pipes looping through the stack */
const SINK = () => igeo("sink", () => { const parts = [{ g: new T.BoxGeometry(1, 0.14, 1), m: MX(0, -0.43, 0, 1, 1, 1) }];
  for (let k = 0; k < 13; k++) parts.push({ g: new T.BoxGeometry(0.032, 0.86, 1), m: MX(-0.484 + k * 0.0807, 0.07, 0, 1, 1, 1) });
  return merge(parts); });
/* a 60 mm fan frame: square shroud with a round throat; unit size, axis along z */
const FANF = () => igeo("fanf", () => { const s = new T.Shape(); s.moveTo(-0.5, -0.5); s.lineTo(0.5, -0.5); s.lineTo(0.5, 0.5); s.lineTo(-0.5, 0.5); s.lineTo(-0.5, -0.5);
  const hole = new T.Path(); hole.absarc(0, 0, 0.47, 0, Math.PI * 2, true); s.holes.push(hole);
  const g = new T.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false, curveSegments: 9 }); g.translate(0, 0, -0.21); return g; });
/* its rotor: a hub and seven swept blades; spun about z */
const FANB = () => igeo("fanb", () => { const parts = [{ g: new T.CylinderGeometry(0.17, 0.17, 0.3, 10, 1, true), m: MX(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0) }, { g: new T.CircleGeometry(0.17, 10), m: MX(0, 0, -0.15, 1, 1, 1, 0, Math.PI, 0) }];
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; const m = new T.Matrix4().makeRotationZ(a).multiply(MX(0.31, 0, 0, 1, 1, 1, 0.5, 0, 0.18)); parts.push({ g: new T.BoxGeometry(0.29, 0.17, 0.025), m }); }
  return merge(parts); });
const PLANEI = () => igeo("plane", () => new T.PlaneGeometry(1, 1));
const boxP = () => C.boxP || (C.boxP = sh(new T.BoxGeometry(1, 1, 1)));
const cylP = () => C.cylP || (C.cylP = sh(new T.CylinderGeometry(0.5, 0.5, 1, 16, 1)));
/* a spur gear, unit radius, axis along y */
const GEAR = (teeth) => igeo("gear" + teeth, () => { const s = new T.Shape(), n = teeth, ro = 1, rr0 = 0.86;
  for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, d = Math.PI * 2 / n; const pts = [[rr0, a0], [ro, a0 + d * 0.22], [ro, a0 + d * 0.48], [rr0, a0 + d * 0.7]];
    pts.forEach(([r, a], j) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y); }); }
  s.closePath(); const h = new T.Path(); h.absarc(0, 0, 0.12, 0, Math.PI * 2, true); s.holes.push(h);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, w = new T.Path(); w.absarc(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.2, 0, Math.PI * 2, true); s.holes.push(w); }
  const g = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -0.1); g.rotateX(Math.PI / 2); return g; });
const WHEEL = () => igeo("wheel", () => { const g = new T.CylinderGeometry(0.5, 0.5, 1, 40, 1); return g; });

/* ------------------------------------------------------------------ building -------------------------------------------------- */
let GRP = null, M_ = null;
function inst(geo, material, list, cast) {
  const m = new T.InstancedMesh(geo, material, Math.max(1, list.length)); list.forEach((mx, i) => m.setMatrixAt(i, mx)); m.count = list.length;
  m.instanceMatrix.needsUpdate = true; m.castShadow = !!cast; m.receiveShadow = true; GRP.add(m); return m;
}
function tubes(curves, material, radius, segs) {
  if (!curves.length) return null; const parts = curves.map(c => ({ g: new T.TubeGeometry(c.curve || c, (c.segs || segs || 12), c.r || radius, (c.r || radius) > 0.01 ? 8 : 5, false) }));
  const m = new T.Mesh(merge(parts), material); m.castShadow = false; m.receiveShadow = true; GRP.add(m); return m;
}
const CR = pts => new T.CatmullRomCurve3(pts.map(p => _v(p[0], p[1], p[2])), false, "catmullrom", 0.3);
const LN = (a, b) => new T.LineCurve3(_v(a[0], a[1], a[2]), _v(b[0], b[1], b[2]));
function label(text, x, y, z, w, h) {
  const t = tex("lab:" + text, 256, 48, (g, W, H) => { g.fillStyle = "#efeee8"; g.fillRect(0, 0, W, H); g.fillStyle = "#111"; g.font = "bold 26px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, W / 2, H / 2 + 1); });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), mat("lab:" + text, { color: 0xffffff, map: t, roughness: 0.6, metalness: 0 }, 0.2)); m.position.set(x, y, z); m.rotation.y = Math.PI; GRP.add(m); return m;
}
function screen(key, x, y, z, w, h, cw, chh) {
  const c = document.createElement("canvas"); c.width = cw; c.height = chh; const t = new T.CanvasTexture(c); try { t.encoding = T.sRGBEncoding; } catch (e) {} try { t.anisotropy = 4; } catch (e) {}
  const scr = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, toneMapped: false })); scr.position.set(x, y, z); scr.rotation.y = Math.PI; GRP.add(scr);
  const bez = new T.Mesh(new T.BoxGeometry(w + 0.05, h + 0.05, 0.04), M_.black); bez.position.set(x, y, z + 0.025); GRP.add(bez);
  return { key, c, g: c.getContext("2d"), t, w: cw, h: chh };
}

/* stage ≥ 2: the racks, open */
function buildRacks(o) {
  const s = o.stage, N = s >= 5 ? 10 : s === 4 ? 8 : s === 3 ? 6 : 4, S = s >= 4 ? 14 : s === 3 ? 10 : 7, liquid = s >= 4, P = 0.64, ZF = 12.955, ZB = 13.745, ZC = (ZF + ZB) / 2;
  const xs = []; for (let i = 0; i < N; i++) xs.push((i - (N - 1) / 2) * P);
  const L = { posts: [], beams: [], feet: [], rails: [], pans: [], pcb: [], io: [], handles: [], fanF: [], sinks: [], dimms: [], cold: [], psu: [], sw: [], bus: [], conn: [], straps: [], qdB: [], qdR: [], mani: [], blades: [], leds: [], strut: [], rods: [], plates: [], paintB: [] };
  const aquaC = [], catC = [], yelC = [], hoseB = [], hoseR = [], copperC = [];
  const sledY = k => 0.22 + k * 0.112;
  xs.forEach((xc, ri) => {
    /* the frame: four posts, top and bottom rings, levelling feet, front and rear mounting rails with their square holes */
    [-1, 1].forEach(sx => [ZF, ZB].forEach(z => { L.posts.push(MX(xc + sx * 0.295, 1.04, z, 0.03, 2.0, 0.03)); L.feet.push(MX(xc + sx * 0.295, 0.02, z, 0.04, 0.04, 0.04));
      L.rails.push(MX(xc + sx * 0.262, 1.04, z + (z === ZF ? 0.012 : -0.012), 0.016, 1.98, 0.004)); }));
    [0.06, 2.03].forEach(y => { [ZF, ZB].forEach(z => L.beams.push(MX(xc, y, z, 0.62, 0.04, 0.03))); [-1, 1].forEach(sx => L.beams.push(MX(xc + sx * 0.295, y, ZC, 0.03, 0.04, 0.79))); });
    /* power shelf and the bus bar the sleds plug into at the back */
    L.psu.push(MX(xc, 0.13, 13.3, 0.5, 0.1, 0.6));
    L.bus.push(MX(xc, 1.05, 13.73, 0.045, 1.72, 0.01));
    for (let k = 0; k < 4; k++) L.leds.push({ x: xc - 0.2 + k * 0.125, y: 0.166, z: 12.996, kind: "psu", r: ri });
    /* the switch at the top, and its fibre up into the trough */
    L.sw.push(MX(xc, 1.83, 13.2, 0.48, 0.044, 0.5));
    for (let k = 0; k < 16; k++) L.leds.push({ x: xc - 0.03 + (k % 8) * 0.0216, y: 1.835 + (k < 8 ? 0.008 : -0.008), z: 12.948, kind: "sw", r: ri, i: k });
    yelC.push({ curve: CR([[xc + 0.15, 1.84, 12.95], [xc + 0.19, 1.93, 12.97], [xc + 0.2, 2.04, 13.05], [xc + 0.2, 2.2, 13.1]]), r: 0.0045 });
    yelC.push({ curve: CR([[xc + 0.17, 1.84, 12.95], [xc + 0.205, 1.94, 12.98], [xc + 0.21, 2.05, 13.06], [xc + 0.21, 2.2, 13.1]]), r: 0.0045 });
    /* vertical cable managers: aqua fibre on the right, blue copper management on the left, strapped */
    const yTop = 1.8, yBot = sledY(0) + 0.02;
    aquaC.push({ curve: LN([xc + 0.272, yBot, 12.94], [xc + 0.272, yTop, 12.94]), r: 0.011, segs: 2 });
    catC.push({ curve: LN([xc - 0.272, yBot, 12.94], [xc - 0.272, yTop, 12.94]), r: 0.008, segs: 2 });
    for (let y = yBot + 0.1; y < yTop; y += 0.22) { L.straps.push(MX(xc + 0.272, y, 12.94, 0.03, 0.014, 0.03)); L.straps.push(MX(xc - 0.272, y, 12.94, 0.024, 0.014, 0.024)); }
    if (liquid) { [-1, 1].forEach(sx => L.mani.push(MX(xc + sx * 0.235, 1.07, 13.715, 0.03, 1.74, 0.03)));
      copperC.push({ curve: LN([xc - 0.235, 1.94, 13.715], [xc - 0.235, 2.5, 13.62]), r: 0.02, segs: 3 }); copperC.push({ curve: LN([xc + 0.235, 1.94, 13.715], [xc + 0.235, 2.62, 13.62]), r: 0.02, segs: 3 }); }
    /* the sleds */
    for (let k = 0; k < S; k++) {
      const y = sledY(k), sid = ri * S + k;
      L.pans.push(MX(xc, y + 0.002, ZC + 0.01, 0.48, 0.004, 0.74));
      [-1, 1].forEach(sx => { L.pans.push(MX(xc + sx * 0.238, y + 0.02, ZC + 0.01, 0.004, 0.036, 0.74)); L.rails.push(MX(xc + sx * 0.252, y - 0.004, ZC, 0.012, 0.008, 0.76)); L.handles.push(MX(xc + sx * 0.226, y + 0.024, 12.952, 0.012, 0.03, 0.022)); });
      L.pcb.push(MX(xc, y + 0.011, 13.36, 0.46, 0.0018, 0.58));
      L.io.push(MX(xc, y + 0.026, 12.966, 0.46, 0.044, 0.006));
      /* the fan wall: four 60 mm fans across the sled */
      for (let f = 0; f < 4; f++) { const fx = xc - 0.165 + f * 0.11, fy = y + 0.036; L.fanF.push(MX(fx, fy, 13.06, 0.06, 0.06, 0.06)); L.blades.push({ x: fx, y: fy, z: 13.06, ph: hash(sid * 4 + f) * 6.28, sp: 0.9 + hash(sid * 7 + f) * 0.25 }); }
      /* two CPUs under finned heatsinks, sixteen DIMMs */
      [-1, 1].forEach(sx => L.sinks.push(MX(xc + sx * 0.11, y + 0.0105 + 0.03, 13.27, 0.09, 0.06, 0.11)));
      [-0.226, -0.212, -0.198, -0.184, -0.049, -0.035, -0.021, -0.007, 0.007, 0.021, 0.035, 0.049, 0.184, 0.198, 0.212, 0.226].forEach(dx => L.dimms.push(MX(xc + dx, y + 0.0105 + 0.017, 13.27, 0.0035, 0.032, 0.13)));
      /* accelerators at the back: air-cooled towers, or cold plates on a liquid loop */
      if (!liquid) [-1, 1].forEach(sx => L.sinks.push(MX(xc + sx * 0.105, y + 0.0105 + 0.034, 13.56, 0.17, 0.066, 0.24)));
      else { [-1, 1].forEach(sx => [13.49, 13.63].forEach(z => L.cold.push(MX(xc + sx * 0.1, y + 0.0105 + 0.009, z, 0.075, 0.016, 0.075))));
        hoseB.push({ curve: CR([[xc - 0.1, y + 0.03, 13.49], [xc - 0.16, y + 0.06, 13.56], [xc - 0.2, y + 0.055, 13.68], [xc - 0.235, y + 0.045, 13.7]]), r: 0.0055 });
        hoseR.push({ curve: CR([[xc + 0.1, y + 0.03, 13.63], [xc + 0.16, y + 0.06, 13.62], [xc + 0.2, y + 0.055, 13.69], [xc + 0.235, y + 0.045, 13.7]]), r: 0.0055 });
        copperC.push({ curve: CR([[xc - 0.1, y + 0.022, 13.5], [xc - 0.1, y + 0.03, 13.56], [xc - 0.1, y + 0.022, 13.62]]), r: 0.003, segs: 6 });
        copperC.push({ curve: CR([[xc + 0.1, y + 0.022, 13.5], [xc + 0.1, y + 0.03, 13.56], [xc + 0.1, y + 0.022, 13.62]]), r: 0.003, segs: 6 });
        L.qdB.push(MX(xc - 0.235, y + 0.045, 13.7, 0.022, 0.03, 0.022)); L.qdR.push(MX(xc + 0.235, y + 0.045, 13.7, 0.022, 0.03, 0.022)); }
      L.conn.push(MX(xc, y + 0.02, 13.715, 0.06, 0.03, 0.02));
      /* fibre and copper leads from the front ports to the managers */
      const yy = y + 0.026;
      [0.096, 0.134].forEach((px, j) => aquaC.push({ curve: CR([[xc + px, yy, 12.958], [xc + px + 0.01, yy - 0.012, 12.93], [xc + 0.235 + j * 0.01, yy - 0.012, 12.925], [xc + 0.272, yy + 0.025, 12.94]]), r: 0.0026, segs: 10 }));
      catC.push({ curve: CR([[xc + 0.022, yy, 12.958], [xc + 0.01, yy - 0.016, 12.93], [xc - 0.24, yy - 0.014, 12.925], [xc - 0.272, yy + 0.025, 12.94]]), r: 0.0028, segs: 10 });
      /* status lights: power, activity, run; a link light by each fibre port */
      L.leds.push({ x: xc - 0.198, y: y + 0.03, z: 12.961, kind: "pwr", s: sid }, { x: xc - 0.185, y: y + 0.03, z: 12.961, kind: "act", s: sid }, { x: xc - 0.171, y: y + 0.03, z: 12.961, kind: "run", s: sid },
        { x: xc + 0.088, y: y + 0.043, z: 12.961, kind: "link", s: sid }, { x: xc + 0.126, y: y + 0.043, z: 12.961, kind: "link", s: sid + 0.5 });
    }
    label("ENGINE · E-" + String(N - ri).padStart(2, "0"), xc, 2.03, ZF - 0.017, 0.22, 0.034);   /* numbered left to right as seen from the room */
  });
  /* the overhead fibre trough, hung from the ceiling on threaded rod */
  const x0 = xs[0] - 0.4, x1 = xs[N - 1] + 0.4, Lx = x1 - x0, xm = (x0 + x1) / 2, ht = o.h || 4.6;
  const tray = [MX(xm, 2.22, 13.1, Lx, 0.006, 0.3), MX(xm, 2.27, 12.953, Lx, 0.1, 0.006), MX(xm, 2.27, 13.247, Lx, 0.1, 0.006)];
  xs.forEach(xc => tray.push(MX(xc + 0.205, 2.14, 13.1, 0.07, 0.16, 0.07)));
  for (let x = x0 + 0.3; x < x1; x += 1.28) { L.strut.push(MX(x, 2.2, 13.1, 0.042, 0.042, 0.44)); [12.93, 13.27].forEach(z => L.rods.push(MX(x, (2.2 + ht) / 2, z, 0.012, ht - 2.2, 0.012))); }
  for (let f = 0; f < 6; f++) { const pts = []; for (let x = x0 + 0.05; x <= x1 - 0.05 + 1e-6; x += Lx / 12) pts.push([x, 2.232 + (f % 3) * 0.008 + Math.sin(x * 3 + f) * 0.002, 13.02 + f * 0.03]); yelC.push({ curve: CR(pts), r: 0.0042, segs: 40 }); }
  /* liquid: insulated mains overhead, coloured bands, two coolant units at the ends of the row */
  let cdus = [];
  if (liquid) {
    const cx = (N / 2) * P + 0.45; cdus = [-cx, cx];
    const mainsI = [LN([-cx, 2.5, 13.62], [cx, 2.5, 13.62]), LN([-cx, 2.62, 13.62], [cx, 2.62, 13.62])];
    tubes(mainsI.map(c => ({ curve: c, r: 0.045, segs: 2 })), M_.insul);
    for (let x = -cx + 0.3; x < cx; x += 0.9) { L.qdB.push(MX(x, 2.5, 13.62, 0.096, 0.05, 0.096, 0, 0, Math.PI / 2)); L.qdR.push(MX(x, 2.62, 13.62, 0.096, 0.05, 0.096, 0, 0, Math.PI / 2)); }
    cdus.forEach((xc, ci) => {
      [-1, 1].forEach(sx => [ZF, ZB].forEach(z => { L.posts.push(MX(xc + sx * 0.34, 1.04, z, 0.035, 2.0, 0.035)); L.feet.push(MX(xc + sx * 0.34, 0.02, z, 0.045, 0.04, 0.045)); }));
      [0.06, 2.03].forEach(y => { [ZF, ZB].forEach(z => L.beams.push(MX(xc, y, z, 0.72, 0.04, 0.035))); [-1, 1].forEach(sx => L.beams.push(MX(xc + sx * 0.34, y, ZC, 0.035, 0.04, 0.79))); });
      L.beams.push(MX(xc, 0.1, ZC, 0.66, 0.03, 0.7));
      /* brazed-plate heat exchanger: plates in a stack, painted end frames, tie rods */
      for (let k = 0; k < 26; k++) L.plates.push(MX(xc - 0.12 + k * 0.0095, 1.3, 13.38, 0.005, 0.56, 0.3));
      L.paintB.push(MX(xc - 0.145, 1.3, 13.38, 0.03, 0.66, 0.36)); L.paintB.push(MX(xc + 0.135, 1.3, 13.38, 0.03, 0.66, 0.36));
      [[1.05, 13.25], [1.55, 13.25], [1.05, 13.51], [1.55, 13.51]].forEach(([y, z]) => L.mani.push(MX(xc, y, z, 0.014, 0.33, 0.014, 0, 0, Math.PI / 2)));
      /* two pumps on the floor plate: motor, volute, and the pipework up to the exchanger and the mains */
      [-1, 1].forEach(sx => { const px = xc + sx * 0.17; L.qdB.push(MX(px, 0.36, 13.3, 0.15, 0.26, 0.15)); L.qdR.push(MX(px, 0.18, 13.3, 0.19, 0.08, 0.19)); L.conn.push(MX(px, 0.13, 13.3, 0.22, 0.02, 0.22));
        copperC.push({ curve: CR([[px, 0.18, 13.22], [px, 0.3, 13.12], [px, 0.8, 13.12], [xc + sx * 0.06, 1.0, 13.2], [xc + sx * 0.06, 1.05, 13.3]]), r: 0.022, segs: 16 }); });
      copperC.push({ curve: CR([[xc - 0.06, 1.58, 13.3], [xc - 0.06, 1.9, 13.45], [xc + (ci ? -0.25 : 0.25), 2.5, 13.62]]), r: 0.022, segs: 14 });
      copperC.push({ curve: CR([[xc + 0.06, 1.58, 13.45], [xc + 0.06, 1.95, 13.55], [xc + (ci ? -0.25 : 0.25), 2.62, 13.62]]), r: 0.022, segs: 14 });
      /* expansion vessel and two gauges */
      L.qdR.push(MX(xc + 0.24, 0.8, 13.58, 0.18, 0.34, 0.18));
      [-0.12, 0.12].forEach(dx => { const g = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.025, 28, 1), [M_.steel, mat("dial", { color: 0xffffff, map: dialTex(), roughness: 0.3, metalness: 0 }, 0.3), M_.steel]); g.rotation.x = -Math.PI / 2; g.position.set(xc + dx, 1.74, 12.97); GRP.add(g); });
      label("COOLANT · CDU-" + (2 - ci), xc, 2.03, ZF - 0.02, 0.26, 0.034);
    });
  }
  /* now make it: one draw per kind of part */
  inst(BOXI(), M_.black, L.posts.concat(L.beams), true); inst(CYLI(), M_.black, L.feet); inst(BOXI(), M_.rail, L.rails); inst(BOXI(), M_.galv, L.pans);
  inst(BOXI(), M_.pcb, L.pcb); inst(BOXI(), M_.io, L.io); inst(BOXI(), M_.steel, L.handles); inst(FANF(), M_.fan, L.fanF); inst(SINK(), M_.alu, L.sinks); inst(BOXI(), M_.dimm, L.dimms);
  if (L.cold.length) inst(BOXI(), M_.copper, L.cold); if (L.plates.length) inst(BOXI(), M_.steel, L.plates); if (L.paintB.length) inst(BOXI(), M_.paint, L.paintB); inst(BOXI(), M_.psu, L.psu); inst(BOXI(), M_.sw, L.sw); inst(BOXI(), M_.copper, L.bus); inst(BOXI(), M_.black, L.conn.concat(L.strut));
  inst(CYLI(), M_.strap, L.straps); inst(CYLI(), M_.steel, L.mani.concat(L.rods)); if (L.qdB.length) inst(CYLI(), M_.paint, L.qdB); if (L.qdR.length) inst(CYLI(), M_.red, L.qdR);
  inst(BOXI(), M_.yellow, tray);
  tubes(aquaC, M_.aqua); tubes(catC, M_.cat6); tubes(yelC, M_.yellow); tubes(hoseB, M_.hoseB); tubes(hoseR, M_.hoseR); tubes(copperC, M_.copper);
  /* the rotors, spun every frame */
  const bl = inst(FANB(), M_.blade, L.blades.map(b => MX(b.x, b.y, b.z, 0.056, 0.056, 0.056)));
  /* the lights and their glow */
  const lm = inst(BOXI(), M_.led, L.leds.map(l => MX(l.x, l.y, l.z, 0.0042, 0.0042, 0.002)));
  const hm = inst(PLANEI(), M_.halo, L.leds.map(l => MX(l.x, l.y, l.z - 0.003, 0.026, 0.026, 1)));
  const col = new T.Color(0, 0, 0); L.leds.forEach((l, i) => { lm.setColorAt(i, col); hm.setColorAt(i, col); }); lm.castShadow = hm.castShadow = false; hm.receiveShadow = false;
  /* telemetry, hung above the row */
  const scrW = Math.min(1.7, N * P * 0.45), sx0 = Math.max(0.95, scrW / 2 + 0.35);
  const scrs = [screen("runs", -sx0, 2.62, 12.86, scrW, scrW * 0.28, 1024, 288), screen("ops", sx0, 2.62, 12.86, scrW, scrW * 0.28, 1024, 288)];
  [-sx0, sx0].forEach(x => [-1, 1].forEach(s2 => { const r = new T.Mesh(cylP(), M_.steel); r.position.set(x + s2 * scrW * 0.4, (2.62 + scrW * 0.14 + ht) / 2, 12.89); r.scale.set(0.012, ht - 2.62 - scrW * 0.14, 0.012); GRP.add(r); }));
  const cduScr = cdus.map(x => screen("cdu", x, 1.56, 12.965, 0.2, 0.12, 256, 154));
  return { kind: "racks", leds: L.leds, lm, hm, blades: L.blades, bl, scrs, cduScr, stage: s };
}

/* stages 0 and 1: the Treasury's adding engines, brass and iron, their figure wheels set to the laboratory's numbers */
function buildMechanical(o) {
  const units = [-3.6, -1.2, 1.2, 3.6], bz = (o.d || 14) - 0.55, wheels = [], gears = [], cranks = [];
  const frame = [], brassB = [], brassC = [], ironC = [], oakB = [];
  units.forEach((x, u) => {
    oakB.push(MX(x, 0.05, bz, 1.42, 0.1, 0.74));
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => frame.push(MX(x + sx * 0.62, 0.42, bz + sz * 0.27, 0.07, 0.66, 0.07))));
    frame.push(MX(x, 0.76, bz, 1.34, 0.05, 0.62)); frame.push(MX(x, 0.24, bz, 1.22, 0.03, 0.5));
    brassB.push(MX(x, 0.8, bz, 1.2, 0.025, 0.48)); brassB.push(MX(x, 1.76, bz, 1.2, 0.025, 0.48));
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => brassC.push(MX(x + sx * 0.56, 1.28, bz + sz * 0.2, 0.035, 0.96, 0.035))));
    for (let c = 0; c < 3; c++) { const cx = x - 0.38 + c * 0.38; brassC.push(MX(cx, 1.28, bz, 0.024, 0.96, 0.024));
      for (let k = 0; k < 6; k++) { const wy = 0.88 + k * 0.15; wheels.push({ x: cx, y: wy, z: bz, u, c, k, cur: 0 }); brassC.push(MX(cx, wy + 0.055, bz, 0.13, 0.008, 0.13)); }
      gears.push({ x: cx, y: 1.81, z: bz, r: c === 1 ? 0.21 : 0.17, dir: c === 1 ? -1 : 1, ratio: c === 1 ? 0.21 / 0.17 : 1, a: 0, teeth: c === 1 ? 26 : 20 }); }
    /* the crank, on the right-hand end */
    cranks.push({ x: x + 0.72, y: 1.1, z: bz - 0.05, a: u * 1.3 });
    ironC.push(MX(x + 0.66, 1.1, bz - 0.05, 0.05, 0.1, 0.05, 0, 0, Math.PI / 2));
  });
  inst(BOXI(), M_.iron, frame, true); inst(BOXI(), M_.oak, oakB); inst(BOXI(), M_.brass, brassB); inst(CYLI(), M_.brass, brassC); inst(CYLI(), M_.iron, ironC);
  /* figure wheels: digits round the rim, brass faces */
  const wm = new T.InstancedMesh(WHEEL(), [mat("digits", { color: 0xffffff, map: digitTex(), roughness: 0.34, metalness: 0.75 }, 1.0), M_.brass, M_.brass], wheels.length);
  wheels.forEach((w, i) => wm.setMatrixAt(i, MX(w.x, w.y, w.z, 0.24, 0.07, 0.24))); wm.instanceMatrix.needsUpdate = true; GRP.add(wm);
  const gm20 = inst(GEAR(20), M_.brass, gears.filter(g => g.teeth === 20).map(g => MX(g.x, g.y, g.z, g.r, 0.12, g.r)));
  const gm26 = inst(GEAR(26), M_.brass, gears.filter(g => g.teeth === 26).map(g => MX(g.x, g.y, g.z, g.r, 0.12, g.r)));
  const crank = cranks.map(c => { const g = new T.Group(); g.position.set(c.x, c.y, c.z);
    const arm = new T.Mesh(boxP(), M_.brass); arm.scale.set(0.02, 0.2, 0.03); arm.position.set(0.04, 0.09, 0); g.add(arm);
    const knob = new T.Mesh(cylP(), M_.oak); knob.scale.set(0.035, 0.09, 0.035); knob.rotation.z = Math.PI / 2; knob.position.set(0.09, 0.18, 0); g.add(knob);
    g.rotation.x = c.a; GRP.add(g); return { g, a: c.a }; });
  return { kind: "mech", wheels, wm, gears20: gears.filter(g => g.teeth === 20), gears26: gears.filter(g => g.teeth === 26), gm20, gm26, crank };
}

/* ------------------------------------------------------------------ alive ----------------------------------------------------- */
let LIVE = null;
function labState() {
  const L = window.ONUM_LAB; if (!L || typeof L.list !== "function") return { ok: false, rate: 0, act: [], runs: [] };
  let rate = 0, act = [], runs = []; try { rate = L.rate(); act = L.active(); runs = L.list(); } catch (e) {}
  return { ok: true, L, rate, act, runs };
}
const COL = { pwr: [0.12, 1.0, 0.3], act: [0.2, 1.0, 0.35], run: [0.2, 0.6, 1.4], link: [0.15, 0.9, 0.3], sw: [0.2, 1.0, 0.4], psu: [0.15, 1.0, 0.3], amber: [1.4, 0.7, 0.05], off: [0.035, 0.035, 0.035] };
function tickRacks(X, t, dt, S) {
  const a = X.a, nAct = S.act.filter(r => !r.met).length, met = S.act.length - nAct, frac = nAct ? clamp(0.35 + a * 0.65, 0, 1) : 0;
  /* lights: refreshed about twenty times a second, which is how fast real activity lights are driven */
  if (t - X.lt > 0.05) { X.lt = t; const c = new T.Color(), h = new T.Color();
    X.leds.forEach((l, i) => { let v = COL.off, k = 1;
      if (l.kind === "pwr" || l.kind === "psu") { v = COL.pwr; k = 0.8; }
      else if (l.kind === "act") { v = Math.random() < 0.05 + a * 0.85 ? COL.act : COL.off; }
      else if (l.kind === "run") { const busy = hash(Math.floor(l.s) + 977) < frac; v = busy ? COL.run : (met && hash(Math.floor(l.s) + 31) < 0.15 && (t % 1.2) < 0.6 ? COL.amber : COL.off); }
      else if (l.kind === "link") { v = Math.random() < 0.25 + a * 0.6 ? COL.link : [0.06, 0.3, 0.1]; }
      else if (l.kind === "sw") { v = Math.random() < 0.1 + a * 0.8 ? COL.sw : [0.05, 0.25, 0.1]; }
      c.setRGB(v[0] * k, v[1] * k, v[2] * k); X.lm.setColorAt(i, c);
      const g = v === COL.off ? 0 : 0.55; h.setRGB(Math.min(1, v[0]) * g, Math.min(1, v[1]) * g, Math.min(1, v[2]) * g); X.hm.setColorAt(i, h); });
    X.lm.instanceColor.needsUpdate = true; X.hm.instanceColor.needsUpdate = true; }
  /* fans: idle at a crawl, up to full when the laboratory is busy */
  X.spin += dt * (2.5 + 9 * a) * Math.PI * 2 * 0.35; const arr = X.bl.instanceMatrix.array, sc = 0.056;
  X.blades.forEach((b, i) => { const ang = b.ph + X.spin * b.sp, c = Math.cos(ang) * sc, s = Math.sin(ang) * sc, o = i * 16;
    arr[o] = c; arr[o + 1] = s; arr[o + 2] = 0; arr[o + 3] = 0; arr[o + 4] = -s; arr[o + 5] = c; arr[o + 6] = 0; arr[o + 7] = 0; arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = sc; arr[o + 11] = 0; arr[o + 12] = b.x; arr[o + 13] = b.y; arr[o + 14] = b.z; arr[o + 15] = 1; });
  X.bl.instanceMatrix.needsUpdate = true;
  if (t - X.st > 0.5) { X.st = t; X.hist.push(S.rate); if (X.hist.length > 120) X.hist.shift(); try { drawScreens(X, S); } catch (e) {} }
}
function fmtN(v) { if (v == null || !isFinite(v)) return "—"; const a = Math.abs(v); if (a >= 1e9) return (v / 1e9).toFixed(2) + " G"; if (a >= 1e6) return (v / 1e6).toFixed(2) + " M"; if (a >= 1e4) return (v / 1e3).toFixed(1) + " k"; if (a >= 100) return String(Math.round(v)); if (a === 0) return "0"; if (a < 0.001) return v.toExponential(2); return String(+v.toPrecision(4)); }
function drawScreens(X, S) {
  const [A, B] = X.scrs, L = S.L, K = L && L.kinds;
  { const g = A.g, w = A.w, h = A.h; g.fillStyle = "#050807"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(120,255,170,.04)"; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    g.font = "bold 26px monospace"; g.fillStyle = "#ffcf6a"; g.fillText("THE ENGINE · LABORATORY", 24, 40); g.textAlign = "right"; g.fillText(S.ok ? "RUNS " + S.runs.length : "OFFLINE", w - 24, 40); g.textAlign = "left";
    let y = 86; const show = S.act.length ? S.act.slice(0, 2) : S.runs.filter(r => r.verdict).slice(-2).reverse();
    if (!show.length) { g.fillStyle = "#7fd49a"; g.font = "22px monospace"; g.fillText(S.ok ? "Idle. No conjecture under test." : "The laboratory is not loaded.", 24, y); }
    if (!S.act.length && show.length < 2) { let fr = null; try { fr = L && L.frontier ? L.frontier() : null; } catch (e) {} if (fr && fr.c.next > 2) { const yy = 86 + show.length * 92; g.font = "bold 22px monospace"; g.fillStyle = "#e8f2ea"; g.fillText("BETWEEN CONJECTURES: THE FRONTIER", 24, yy); g.font = "21px monospace"; g.fillStyle = "#9fe6b5"; g.fillText("every Collatz start to " + (fr.c.next - 1).toLocaleString("en-US") + " falls · slowest " + fr.c.maxN.toLocaleString("en-US") + " (" + fr.c.maxT + " steps)", 24, yy + 30); } }
    show.forEach(r => { const k = K && K[r.kind]; if (!k) return; const T2 = k.theories(r.p), m = k.measure(r.p, r.st), held = T2[r.held].v, riv = T2[1 - r.held].v;
      g.font = "bold 22px monospace"; g.fillStyle = r.verdict ? (r.verdict.belief ? "#7fe0a0" : "#ff8a70") : "#e8f2ea"; g.fillText("RUN " + r.no + "  " + k.title.toUpperCase().slice(0, 52), 24, y);
      g.textAlign = "right"; g.fillText(r.verdict ? ({ borne: "BORNE OUT", refuted: "REFUTED", neither: "NEITHER", inconclusive: "UNDECIDED" }[r.verdict.kind]) : (r.met ? "RULE MET" : "RUNNING"), w - 24, y); g.textAlign = "left";
      g.font = "21px monospace"; g.fillStyle = "#9fe6b5"; g.fillText(m.n.toLocaleString("en-US") + " " + k.unit + "   now " + fmtN(m.v) + (k.exact ? "" : " ± " + fmtN(m.se)) + "   holds " + fmtN(held) + " · wrong if " + fmtN(riv), 24, y + 30);
      if (!r.verdict) { const pr = clamp(k.exact ? k.prog(r.p, r.st) : Math.min(m.n / k.minN, isFinite(m.se) && m.se > 0 ? Math.abs(held - riv) / (6 * m.se) : 0), 0, 1); g.fillStyle = "#16301f"; g.fillRect(24, y + 44, w - 48, 10); g.fillStyle = "#4fd07a"; g.fillRect(24, y + 44, (w - 48) * pr, 10); }
      y += 92; });
    A.t.needsUpdate = true; }
  { const g = B.g, w = B.w, h = B.h; g.fillStyle = "#050807"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(120,255,170,.04)"; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    g.font = "bold 26px monospace"; g.fillStyle = "#ffcf6a"; g.fillText("OPERATIONS PER SECOND", 24, 40);
    g.font = "bold 64px monospace"; g.fillStyle = "#e8f2ea"; g.fillText(fmtN(S.rate), 24, 112);
    const hist = X.hist, mx = Math.max(1, ...hist), gx = 380, gy = 60, gw = w - gx - 24, gh = 120;
    g.strokeStyle = "#1f3a29"; g.strokeRect(gx, gy, gw, gh); g.beginPath(); hist.forEach((v, i) => { const px = gx + i / 119 * gw, py = gy + gh - (v / mx) * (gh - 6); if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.strokeStyle = "#4fd07a"; g.lineWidth = 2; g.stroke();
    const tot = L ? L.list() : [], c = L ? L.calib() : null; let ops = 0, ms = 0; tot.forEach(r => { ops += r.ops || 0; ms += r.ms || 0; });
    g.font = "21px monospace"; g.fillStyle = "#9fe6b5"; g.fillText(fmtN(ops) + " operations · " + (ms / 1000).toFixed(2) + " s of processor time on the record", 24, 222);
    let fr = null; try { fr = L && L.frontier ? L.frontier() : null; } catch (e) {}
    g.fillText(fr && fr.c.next > 2 ? "Frontier: Collatz verified to " + (fr.c.next - 1).toLocaleString("en-US") + " · π(" + fmtN(fr.p.lo - 1) + ") = " + fr.p.count.toLocaleString("en-US") : (c && c.n ? "Calibration: Brier " + c.brier.toFixed(3) + " over " + c.n + " verdicts (0.25 is a coin)" : "No verdict yet to score its confidence against."), 24, 256);
    B.t.needsUpdate = true; }
  X.cduScr.forEach((s, i) => { const g = s.g; g.fillStyle = "#04121a"; g.fillRect(0, 0, s.w, s.h); g.font = "bold 20px monospace"; g.fillStyle = "#7fd4ff"; g.fillText("CDU-" + (i + 1), 12, 26);
    const sup = 18 + Math.sin(X.t0 * 0.1 + i) * 0.2, ret = sup + 3.5 + 7 * X.a; g.font = "18px monospace"; g.fillStyle = "#cfeaff"; g.fillText("SUP " + sup.toFixed(1) + "°C", 12, 60); g.fillText("RET " + ret.toFixed(1) + "°C", 12, 88); g.fillText("FLOW " + (1.2 + 0.9 * X.a).toFixed(2) + " L/s", 12, 116); g.fillText("LOAD " + Math.round(8 + 80 * X.a) + "%", 12, 144); s.t.needsUpdate = true; });
}
function labNumbers(S) {
  /* twelve numbers for the twelve columns: the frontier (Collatz starts checked, primes counted, how far sieved, in thousands),
     the run in hand (its count, its trials, its units of work), and the totals (operations in thousands, CPU ms, runs; day,
     operations per second, verdicts borne out) */
  const out = new Array(12).fill(0), L = S.L, K = L && L.kinds;
  try { const F = L && L.frontier ? L.frontier() : null; if (F) { out[0] = F.c.next - 1; out[1] = F.p.count; out[2] = Math.floor((F.p.lo - 1) / 1000); } } catch (e) {}
  const r = S.act[0] || S.runs.filter(x => x.verdict).slice(-1)[0];
  if (r && K && K[r.kind]) { const m = K[r.kind].measure(r.p, r.st); out[3] = Math.round(Math.abs(m.v)); out[4] = m.n; out[5] = r.units; }
  let ops = 0, ms = 0; S.runs.forEach(x => { ops += x.ops || 0; ms += x.ms || 0; }); out[6] = Math.floor(ops / 1000); out[7] = Math.round(ms); out[8] = S.runs.length;
  const H = window.ONUM_LAB_HOST; try { out[9] = H ? H.day() : 0; } catch (e) {} out[10] = Math.floor(S.rate); out[11] = S.runs.filter(x => x.verdict && x.verdict.belief).length;
  return out;
}
function tickMech(X, t, dt, S) {
  const a = X.a; if (t - X.nt > 0.25) { X.nt = t; X.nums = labNumbers(S); }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(0.24, 0.07, 0.24), p = new T.Vector3(), ax = new T.Vector3(0, 1, 0);
  X.wheels.forEach((w, i) => { const val = X.nums[w.u * 3 + w.c] || 0, digit = Math.floor(val / Math.pow(10, w.k)) % 10;
    /* the digit d sits at angle 2π(d + ½)/10 round the rim; turn it to face the room */
    const target = Math.PI - 2 * Math.PI * (digit + 0.5) / 10; let d = target - w.cur; d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; w.cur += d * Math.min(1, dt * 6);
    q.setFromAxisAngle(ax, w.cur); p.set(w.x, w.y, w.z); m4.compose(p, q, sc); X.wm.setMatrixAt(i, m4); });
  X.wm.instanceMatrix.needsUpdate = true;
  X.ga += dt * (0.15 + 3.2 * a);
  [[X.gears20, X.gm20], [X.gears26, X.gm26]].forEach(([G2, mesh]) => { G2.forEach((g, i) => { q.setFromAxisAngle(ax, X.ga * g.dir / g.ratio); p.set(g.x, g.y, g.z); m4.compose(p, q, new T.Vector3(g.r, 0.12, g.r)); mesh.setMatrixAt(i, m4); }); mesh.instanceMatrix.needsUpdate = true; });
  X.crank.forEach((c, i) => { c.g.rotation.x = c.a + X.ga * 0.6; c.g.updateMatrix(); if (c.g.parent) { c.g.matrixWorld.multiplyMatrices(c.g.parent.matrixWorld, c.g.matrix); c.g.children.forEach(k => { k.updateMatrix(); k.matrixWorld.multiplyMatrices(c.g.matrixWorld, k.matrix); }); } });
}
function makeTick(X) {
  X.t0 = 0; X.last = now() / 1000; X.a = 0; X.lt = 0; X.st = 0; X.nt = 0; X.spin = 0; X.ga = 0; X.hist = []; X.nums = new Array(12).fill(0);
  return function () {
    const t = now() / 1000, dt = clamp(t - X.last, 0, 0.1); if (t - X.last < 0.004) return; X.last = t; X.t0 += dt;
    const S = labState(), aT = clamp(Math.log10(1 + S.rate) / 7, 0, 1) * (S.act.length ? 1 : 0.4); X.a += (aT - X.a) * Math.min(1, dt * 1.5);
    try { if (X.kind === "racks") tickRacks(X, t, dt, S); else tickMech(X, t, dt, S); } catch (e) { if (!X.warned) { X.warned = 1; try { console.warn("engine machine tick", e); } catch (x) {} } }
  };
}

/* ------------------------------------------------------------------ entry ----------------------------------------------------- */
MOD.build = function (o) {
  if (!o || !o.THREE || !o.group) return false;
  T = o.THREE; GRP = new T.Group(); GRP.userData.engMachine = 1; GRP.name = "engine-machine";
  if (o.renderer && C.env === undefined) envMap(o.renderer);
  M_ = mats();
  const X = (o.stage | 0) >= 2 ? buildRacks(o) : buildMechanical(o);
  /* one object carries the per-frame update; it is drawn whenever any part of the machine is in view */
  const host = X.kind === "racks" ? X.lm : X.wm, tick = makeTick(X); host.onBeforeRender = tick;
  GRP.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  o.group.add(GRP); LIVE = X; MOD.live = X; return true;
};
MOD.stats = () => { if (!GRP) return null; let n = 0, tri = 0; GRP.traverse(m => { if (m.isMesh) { n++; const g = m.geometry, c = g.index ? g.index.count / 3 : g.attributes.position.count / 3; tri += c * (m.isInstancedMesh ? m.count : 1); } }); return { draws: n, triangles: Math.round(tri), kind: LIVE && LIVE.kind }; };
})();
