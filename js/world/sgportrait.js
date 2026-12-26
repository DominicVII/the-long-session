// The official portrait of the Surgeon General, Brandi de Lorraine: painted on canvas in the manner of the state
// portraits, three-quarter length against a dark drapery and a column. She wears the Medical Corps' mint scrubs with
// her ribbon rack over the left breast, a stethoscope round her neck and her identity card at the hip; her hair falls
// light brown and straight to the shoulder. A brass plate below gives her name and office. It hangs larger than the
// other portraits in the rooms where it hangs, as the first portrait of the Medical Corps.
import * as THREE from 'three';

let TEX = null;
export function sgPortraitTexture() {
  if (TEX) return TEX;
  const w = 768, h = 1024, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  // ground: a warm dark drapery falling from the left, a stone column at the right, light from the upper left
  let g = x.createRadialGradient(w * 0.38, h * 0.3, 40, w * 0.5, h * 0.5, h * 0.8); g.addColorStop(0, '#5b4a3a'); g.addColorStop(0.55, '#2e241c'); g.addColorStop(1, '#120d09'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(92,24,30,.85)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w * 0.34, 0); x.bezierCurveTo(w * 0.22, h * 0.3, w * 0.3, h * 0.6, w * 0.12, h); x.lineTo(0, h); x.fill();
  for (let i = 0; i < 6; i++) { x.strokeStyle = `rgba(30,6,8,${0.25 + i * 0.04})`; x.lineWidth = 6; x.beginPath(); x.moveTo(w * (0.04 + i * 0.05), 0); x.bezierCurveTo(w * (0.02 + i * 0.04), h * 0.4, w * (0.06 + i * 0.03), h * 0.7, w * (0.01 + i * 0.02), h); x.stroke(); }
  g = x.createLinearGradient(w * 0.8, 0, w, 0); g.addColorStop(0, '#6d6152'); g.addColorStop(0.5, '#8a7d6b'); g.addColorStop(1, '#3a3229'); x.fillStyle = g; x.fillRect(w * 0.8, 0, w * 0.2, h);
  // body: shoulders and torso in mint scrubs, folds shaded
  const cx = w * 0.5, mint = '#a7dccd', mintD = '#79b8a7', mintL = '#c9eee3';
  g = x.createLinearGradient(w * 0.2, 0, w * 0.8, 0); g.addColorStop(0, mintD); g.addColorStop(0.35, mintL); g.addColorStop(0.7, mint); g.addColorStop(1, '#5f9c8c');
  x.fillStyle = g; x.beginPath(); x.moveTo(w * 0.12, h); x.bezierCurveTo(w * 0.12, h * 0.62, w * 0.2, h * 0.5, w * 0.36, h * 0.47); x.lineTo(w * 0.64, h * 0.47); x.bezierCurveTo(w * 0.8, h * 0.5, w * 0.88, h * 0.62, w * 0.88, h); x.fill();
  x.strokeStyle = 'rgba(60,110,98,.35)'; x.lineWidth = 3; for (const [a, b] of [[0.3, 0.7], [0.62, 0.74], [0.42, 0.86], [0.58, 0.9]]) { x.beginPath(); x.moveTo(w * a, h * b); x.quadraticCurveTo(w * (a + 0.03), h * (b + 0.06), w * (a + 0.01), h * (b + 0.12)); x.stroke(); }
  // neck and the V of the scrub top, with its piped edge
  const skin = '#e9c3a6', skinD = '#c99a7c';
  g = x.createLinearGradient(cx - 40, 0, cx + 40, 0); g.addColorStop(0, skinD); g.addColorStop(0.5, skin); g.addColorStop(1, skinD);
  x.fillStyle = g; x.beginPath(); x.moveTo(cx - 30, h * 0.38); x.lineTo(cx + 30, h * 0.38); x.quadraticCurveTo(cx + 32, h * 0.45, cx + 58, h * 0.475); x.lineTo(cx, h * 0.585); x.lineTo(cx - 58, h * 0.475); x.quadraticCurveTo(cx - 32, h * 0.45, cx - 30, h * 0.38); x.fill();
  x.fillStyle = 'rgba(120,70,50,.28)'; x.beginPath(); x.ellipse(cx, h * 0.405, 34, 14, 0, 0, 7); x.fill();
  x.strokeStyle = mintD; x.lineWidth = 8; x.beginPath(); x.moveTo(cx - 64, h * 0.47); x.lineTo(cx, h * 0.595); x.lineTo(cx + 64, h * 0.47); x.stroke();
  // the chest pocket and the ribbon rack above the left breast (her right, our left), three rows
  x.strokeStyle = 'rgba(70,120,108,.6)'; x.lineWidth = 3; x.strokeRect(cx + 40, h * 0.7, 92, 80);
  const rib = [['#c81e2a', '#ffffff', '#c81e2a'], ['#1f3a6e', '#e8c45a', '#1f3a6e'], ['#ffffff', '#c81e2a', '#ffffff'], ['#2f6b3a', '#ffffff', '#2f6b3a'], ['#7a1a28', '#e8c45a', '#7a1a28'], ['#1d6f7a', '#ffffff', '#1d6f7a'], ['#e8c45a', '#1f3a6e', '#e8c45a'], ['#ffffff', '#1d6f7a', '#ffffff'], ['#c81e2a', '#1f3a6e', '#c81e2a']];
  const rw = 34, rh = 12;
  rib.forEach((s, i) => { const row = Math.floor(i / 3), col = i % 3, rx = cx + 40 + col * (rw + 3) - (row === 0 ? 0 : 0), ry = h * 0.655 - row * (rh + 3);
    s.forEach((cc, k) => { x.fillStyle = cc; x.fillRect(rx + k * rw / 3, ry, rw / 3 + 0.5, rh); });
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1; x.strokeRect(rx, ry, rw, rh); });
  // the Medical Corps badge: a gold staff and serpent on a small oval, over the right breast
  x.fillStyle = '#d9b456'; x.beginPath(); x.ellipse(cx - 92, h * 0.66, 16, 21, 0, 0, 7); x.fill(); x.fillStyle = '#7a5a1c'; x.fillRect(cx - 93.5, h * 0.645, 3, 34);
  x.strokeStyle = '#7a5a1c'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx - 99, h * 0.648); x.bezierCurveTo(cx - 80, h * 0.655, cx - 104, h * 0.67, cx - 86, h * 0.68); x.stroke();
  // stethoscope: tubing round the neck, falling either side, the chest-piece at our right
  x.strokeStyle = '#3c4a5a'; x.lineWidth = 9; x.lineCap = 'round';
  x.beginPath(); x.moveTo(cx - 40, h * 0.42); x.bezierCurveTo(cx - 80, h * 0.58, cx - 70, h * 0.68, cx - 56, h * 0.74); x.stroke();
  x.beginPath(); x.moveTo(cx + 40, h * 0.42); x.bezierCurveTo(cx + 84, h * 0.6, cx + 74, h * 0.72, cx + 20, h * 0.79); x.stroke();
  x.strokeStyle = '#c9ced4'; x.lineWidth = 5; x.beginPath(); x.moveTo(cx - 56, h * 0.74); x.lineTo(cx - 44, h * 0.78); x.moveTo(cx - 56, h * 0.74); x.lineTo(cx - 70, h * 0.78); x.stroke();
  g = x.createRadialGradient(cx + 14, h * 0.8, 4, cx + 14, h * 0.8, 26); g.addColorStop(0, '#f0f2f4'); g.addColorStop(1, '#7d8690'); x.fillStyle = g; x.beginPath(); x.arc(cx + 14, h * 0.8, 24, 0, 7); x.fill();
  x.fillStyle = '#4a525a'; x.beginPath(); x.arc(cx + 14, h * 0.8, 12, 0, 7); x.fill();
  // identity card at the hip, on a clip
  x.fillStyle = '#f4f1ea'; x.fillRect(cx - 170, h * 0.88, 70, 50); x.fillStyle = '#2b3a4a'; x.fillRect(cx - 164, h * 0.89, 22, 28); x.fillStyle = '#5aa0c8'; x.fillRect(cx - 136, h * 0.9, 30, 6); x.fillRect(cx - 136, h * 0.915, 22, 4);
  // head: face with soft modelling, then the hair over it
  const hy = h * 0.3, fw = 78, fh = 100;
  g = x.createRadialGradient(cx - 18, hy - 20, 10, cx, hy, fh * 1.1); g.addColorStop(0, '#f3d3b8'); g.addColorStop(0.6, skin); g.addColorStop(1, skinD);
  x.fillStyle = g; x.beginPath(); x.ellipse(cx, hy, fw, fh, 0, 0, 7); x.fill();
  x.fillStyle = 'rgba(214,120,110,.22)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * 44, hy + 24, 22, 13, 0, 0, 7); x.fill(); }
  for (const sd of [-1, 1]) { const sg = x.createLinearGradient(cx + sd * fw, 0, cx + sd * fw * 0.55, 0); sg.addColorStop(0, 'rgba(110,60,40,.45)'); sg.addColorStop(1, 'rgba(110,60,40,0)'); x.fillStyle = sg; x.beginPath(); x.ellipse(cx, hy, fw, fh, 0, 0, 7); x.fill(); }
  // brows (a warm auburn), eyes with lashes, a straight nose, a gentle smile
  x.strokeStyle = '#8a4a2c'; x.lineWidth = 5; x.lineCap = 'round'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * 14, hy - 30); x.quadraticCurveTo(cx + s * 34, hy - 40, cx + s * 52, hy - 30); x.stroke(); }
  for (const s of [-1, 1]) { const ex = cx + s * 32, ey = hy - 12;
    x.fillStyle = '#fbf7f2'; x.beginPath(); x.ellipse(ex, ey, 15, 8, 0, 0, 7); x.fill();
    x.fillStyle = '#5a4030'; x.beginPath(); x.arc(ex + s * 1, ey, 6.5, 0, 7); x.fill(); x.fillStyle = '#140c08'; x.beginPath(); x.arc(ex + s * 1, ey, 3, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - 2, ey - 2.5, 1.8, 0, 7); x.fill();
    x.strokeStyle = '#2a1a12'; x.lineWidth = 2.6; x.beginPath(); x.ellipse(ex, ey, 15, 8, 0, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
    for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(ex + s * (8 + k * 3), ey - 6); x.lineTo(ex + s * (12 + k * 4), ey - 11 - k); x.stroke(); } }
  x.strokeStyle = 'rgba(150,95,70,.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx + 3, hy - 8); x.quadraticCurveTo(cx + 8, hy + 22, cx - 4, hy + 30); x.stroke();
  x.fillStyle = '#c4706a'; x.beginPath(); x.moveTo(cx - 24, hy + 52); x.quadraticCurveTo(cx, hy + 46, cx + 24, hy + 52); x.quadraticCurveTo(cx, hy + 66, cx - 24, hy + 52); x.fill();
  x.strokeStyle = 'rgba(120,50,45,.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx - 24, hy + 52); x.quadraticCurveTo(cx, hy + 58, cx + 24, hy + 52); x.stroke();
  // hair: light brown, centre parting, straight to the shoulder, lighter where the light catches it
  const hair = (fill) => { x.fillStyle = fill; x.beginPath(); x.moveTo(cx, hy - fh - 8);
    x.bezierCurveTo(cx - 110, hy - fh - 4, cx - 112, hy - 30, cx - 104, hy + 60); x.lineTo(cx - 112, hy + 150); x.lineTo(cx - 74, hy + 146);
    x.bezierCurveTo(cx - 80, hy + 60, cx - 82, hy - 40, cx - 40, hy - fh + 22); x.quadraticCurveTo(cx, hy - fh + 6, cx + 40, hy - fh + 22);
    x.bezierCurveTo(cx + 82, hy - 40, cx + 80, hy + 60, cx + 74, hy + 146); x.lineTo(cx + 112, hy + 150); x.lineTo(cx + 104, hy + 60);
    x.bezierCurveTo(cx + 112, hy - 30, cx + 110, hy - fh - 4, cx, hy - fh - 8); x.fill(); };
  g = x.createLinearGradient(cx - 110, 0, cx + 110, 0); g.addColorStop(0, '#7a5434'); g.addColorStop(0.3, '#c0915e'); g.addColorStop(0.55, '#a8784c'); g.addColorStop(1, '#6a4a2e'); hair(g);
  x.strokeStyle = 'rgba(232,196,140,.35)'; x.lineWidth = 2; for (let i = 0; i < 14; i++) { const s = i < 7 ? -1 : 1, k = i % 7; x.beginPath(); x.moveTo(cx + s * (8 + k * 9), hy - fh + 2 + k * 3); x.bezierCurveTo(cx + s * (70 + k * 4), hy - 60, cx + s * (86 + k * 3), hy + 40, cx + s * (84 + k * 3), hy + 140); x.stroke(); }
  x.strokeStyle = 'rgba(70,45,25,.7)'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, hy - fh - 6); x.lineTo(cx, hy - fh + 16); x.stroke();
  // varnish: a faint warm glaze and craquelure-free vignette
  g = x.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,6,2,.55)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,200,120,.06)'; x.fillRect(0, 0, w, h);
  // the signature, bottom right, as a portraitist would
  x.fillStyle = 'rgba(210,180,120,.7)'; x.font = 'italic 18px Georgia, serif'; x.textAlign = 'right'; x.fillText('pinxit, for the Medical Corps', w - 30, h - 24);
  TEX = new THREE.CanvasTexture(c); TEX.colorSpace = THREE.SRGBColorSpace; TEX.anisotropy = 4;
  return TEX;
}

let PLATE = null;
function plateTexture() {
  if (PLATE) return PLATE;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, '#d8b562'); g.addColorStop(0.5, '#f2d88e'); g.addColorStop(1, '#9c7a32'); x.fillStyle = g; x.fillRect(0, 0, 1024, 200);
  x.strokeStyle = '#6a4e1a'; x.lineWidth = 6; x.strokeRect(10, 10, 1004, 180);
  x.fillStyle = '#3a2a0e'; x.textAlign = 'center'; x.font = '700 64px Georgia, serif'; x.fillText('BRANDI DE LORRAINE', 512, 92); x.font = 'italic 40px Georgia, serif'; x.fillText('Surgeon General \u00b7 the Medical Corps', 512, 152);
  PLATE = new THREE.CanvasTexture(c); PLATE.colorSpace = THREE.SRGBColorSpace; return PLATE;
}

// the framed portrait with its brass plate, standing out from a wall: (x, y, z) the centre of the canvas, ry the way it faces
// (0 faces +z), w the canvas width (height is 4:3 of it). Returns the meshes, for the builder's extra list.
export function sgPortraitMeshes(x, y, z, ry, w = 2.2) {
  const h = w * 4 / 3, out = [], gilt = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.85, roughness: 0.32 }), dark = new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.7 });
  const put = (geo, mat, dx, dy, dz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x + Math.sin(ry) * dz + Math.cos(ry) * dx, y + dy, z + Math.cos(ry) * dz - Math.sin(ry) * dx); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); out.push(m); return m; };
  const f = 0.16;   // a deep carved gilt frame
  put(new THREE.BoxGeometry(w + f * 2, f, 0.12), gilt, 0, h / 2 + f / 2, 0.06); put(new THREE.BoxGeometry(w + f * 2, f, 0.12), gilt, 0, -h / 2 - f / 2, 0.06);
  put(new THREE.BoxGeometry(f, h, 0.12), gilt, -w / 2 - f / 2, 0, 0.06); put(new THREE.BoxGeometry(f, h, 0.12), gilt, w / 2 + f / 2, 0, 0.06);
  put(new THREE.BoxGeometry(w + 0.02, h + 0.02, 0.03), dark, 0, 0, 0.015);
  // the canvas is a photograph from the portrait studio (render/portraitstudio.js), shot from her own figure as the world
  // draws it; the painted likeness shows only until the studio has taken it
  const cv = put(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: sgPortraitTexture(), roughness: 0.55 }), 0, 0, 0.035);
  cv.userData.chainPhoto = true; cv.userData.back = 'capitol';
  cv.userData.sitter = (G) => { const p = (G.seed?.people || []).find((x) => x.id === 77007); return p && p.look ? { id: 'p' + p.id, name: p.name, look: p.look, tie: 0x5fae9c } : null; };
  put(new THREE.PlaneGeometry(w * 0.62, w * 0.62 * 200 / 1024), new THREE.MeshStandardMaterial({ map: plateTexture(), metalness: 0.6, roughness: 0.35 }), 0, -h / 2 - f - 0.18, 0.04);
  // a picture light over it
  put(new THREE.CylinderGeometry(0.035, 0.035, w * 0.55, 10).rotateZ(Math.PI / 2), gilt, 0, h / 2 + f + 0.12, 0.2);
  return out;
}
