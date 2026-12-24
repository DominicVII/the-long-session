import { teamIdentity } from './leagueid.js';
// Soccer kits for the athletes on the Kings Bend Ground court: short-sleeved jerseys with a ribbed collar and cuffs,
// athletic shorts, knee-high team socks and boots, drawn on a simple jointed figure that stands in for the suited
// townsfolk rig while a player is on court. Each club gets its own procedural kit (stripes, sash, hoop, contrast
// sleeves) with a crest and a league mark; the back carries the player's last name and squad number, large.
import * as THREE from 'three';

const hexs = (c) => (typeof c === 'string' ? c : '#' + (c ?? 0x888888).toString(16).padStart(6, '0'));
const lum = (c) => { const n = parseInt(hexs(c).slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const KIT_CACHE = new Map();

export function kitFor(team) {
  if (team?.acad === 'college') return { key: 'acad:college', base: '#8c1d2c', second: '#2b2f36', trim: '#d4af37', pattern: 'hoop', name: 'Military College Generals', short: 'GENERALS', shorts: '#24272c', socks: '#8c1d2c', stars: 4 };
  if (team?.acad === 'naval') return { key: 'acad:naval', base: '#0c172c', second: '#d4af37', trim: '#f7f3e8', pattern: 'admiral5', name: 'Naval Academy Admirals', short: 'ADMIRALS', shorts: '#0c172c', socks: '#0c172c', stars: 5 };
  if (team?.acad === 'airforce') return { key: 'acad:airforce', base: '#1c3f6e', second: '#c4ccd6', trim: '#d4af37', pattern: 'sash', name: 'Air Force Academy Bombers', short: 'BOMBERS', shorts: '#162f52', socks: '#1c3f6e', wings: true };
  if (team?.st === 'Nieuw Oranje' || /Kings$/.test(team?.name || '')) return { key: 'league:kings', base: '#e8721c', second: '#14161c', trim: '#d4af37', pattern: 'sleeves', name: 'Nieuw Oranje Kings', short: 'KINGS', shorts: '#14161c', socks: '#e8721c', crown: true };
  const id = (team?.id ?? 0) | 0, pats = ['stripes', 'sash', 'hoop', 'sleeves', 'halves'];
  if (team?.st) { const I = teamIdentity(team.st), [base, second, trim] = I.cols; return { key: 'league:' + I.st, base, second, trim, pattern: pats[id % pats.length], name: I.st + ' ' + I.nick, short: I.nick.toUpperCase(), shorts: id % 3 === 0 ? second : base, socks: base }; }
  const base = hexs(team?.col), second = lum(base) > 0.62 ? '#1d2330' : '#f3efe4', trim = id % 2 ? '#d4af37' : second;
  return { key: 'league:' + id, base, second, trim, pattern: pats[id % pats.length], name: team?.name || 'League', short: (team?.name || 'LEAGUE').split(' ').pop().toUpperCase(), shorts: id % 3 === 0 ? second : base, socks: base };
}

function weave(x, w, h) { for (let y = 0; y < h; y += 3) for (let xx = (y / 3) % 2 ? 0 : 1; xx < w; xx += 3) { x.fillStyle = 'rgba(255,255,255,.045)'; x.fillRect(xx, y, 1.5, 1.5); x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(xx + 1.5, y + 1.5, 1.5, 1.5); } }
function crest(x, cx, cy, s, kit) {
  if (kit.stars === 5) {
    // Five-Star Fleet Admiral pentagon star ring + fouled anchor gold disc
    x.save(); x.translate(cx, cy); x.scale(s, s);
    x.fillStyle = '#091122'; x.beginPath(); x.arc(0, 0, 16, 0, Math.PI * 2); x.fill();
    x.lineWidth = 2; x.strokeStyle = '#d4af37'; x.stroke();
    x.fillStyle = '#f2cf66';
    for (let k = 0; k < 5; k++) {
      const a0 = -Math.PI / 2 + k * (Math.PI * 2 / 5), sx = Math.cos(a0) * 8.2, sy = Math.sin(a0) * 8.2;
      x.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.7 : 4.2; x.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
      x.closePath(); x.fill();
    }
    x.restore(); return;
  }
  if (kit.crown) { x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = '#14161c'; x.beginPath(); x.arc(0, 0, 15, 0, Math.PI * 2); x.fill(); x.lineWidth = 2; x.strokeStyle = kit.trim; x.stroke(); x.fillStyle = kit.trim; x.beginPath(); x.moveTo(-9, 6); x.lineTo(-10, -6); x.lineTo(-4, -1); x.lineTo(0, -9); x.lineTo(4, -1); x.lineTo(10, -6); x.lineTo(9, 6); x.closePath(); x.fill(); x.fillRect(-9, 7, 18, 3); x.restore(); return; }
  x.save(); x.translate(cx, cy); x.scale(s, s);
  x.fillStyle = kit.trim; x.beginPath(); x.moveTo(-10, -11); x.lineTo(10, -11); x.lineTo(10, 2); x.quadraticCurveTo(9, 10, 0, 14); x.quadraticCurveTo(-9, 10, -10, 2); x.closePath(); x.fill();
  x.fillStyle = kit.base; x.beginPath(); x.moveTo(-7.5, -8.5); x.lineTo(7.5, -8.5); x.lineTo(7.5, 1.5); x.quadraticCurveTo(6.5, 8, 0, 11); x.quadraticCurveTo(-6.5, 8, -7.5, 1.5); x.closePath(); x.fill();
  x.fillStyle = kit.trim; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.4 : 6; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill();
  x.restore();
}
// one half of the sheet is the front (u 0..0.5), the other the back
export function jerseyTexture(kit, name, num) {
  const key = kit.key + '|' + name + '|' + num; if (KIT_CACHE.has(key)) return KIT_CACHE.get(key);
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = kit.base; x.fillRect(0, 0, W, H);
  const pat = (ox) => {
    x.save(); x.beginPath(); x.rect(ox, 0, W / 2, H); x.clip();
    if (kit.pattern === 'stripes') { x.fillStyle = kit.second; for (let i = 0; i < 8; i += 2) x.fillRect(ox + i * 64, 0, 64, H); }
    else if (kit.pattern === 'sash') { x.fillStyle = kit.second; x.beginPath(); x.moveTo(ox + 40, 0); x.lineTo(ox + 170, 0); x.lineTo(ox + 470, H); x.lineTo(ox + 340, H); x.closePath(); x.fill(); }
    else if (kit.pattern === 'hoop') { x.fillStyle = kit.second; x.fillRect(ox, 190, W / 2, 90); x.fillStyle = kit.trim; x.fillRect(ox, 180, W / 2, 10); x.fillRect(ox, 280, W / 2, 10); }
    else if (kit.pattern === 'sleeves') { x.fillStyle = kit.second; x.fillRect(ox, 0, 70, H); x.fillRect(ox + W / 2 - 70, 0, 70, H); }
    else if (kit.pattern === 'halves') { x.fillStyle = kit.second; x.fillRect(ox + W / 4, 0, W / 4, H); }
    else if (kit.pattern === 'admiral5') {
      // Five-Star Admiral dress gold braid: one broad 2-inch gold stripe + four narrow gold stripes along cuffs & hem + shoulder boards
      x.fillStyle = '#d4af37';
      x.fillRect(ox, 0, W / 2, 22);
      x.fillRect(ox, H - 96, W / 2, 24); // broad Fleet Admiral band
      for (let k = 0; k < 4; k++) x.fillRect(ox, H - 64 + k * 12, W / 2, 6); // 4 narrow gold stripes
    }
    x.restore();
  };
  pat(0); pat(W / 2);
  // rich athletic fabric sheen & tailored shoulder yoke + piping seams
  const sheen = x.createLinearGradient(0, 0, 0, H);
  sheen.addColorStop(0, 'rgba(255,255,255,.16)'); sheen.addColorStop(0.35, 'rgba(255,255,255,.02)'); sheen.addColorStop(1, 'rgba(0,0,0,.22)');
  x.fillStyle = sheen; x.fillRect(0, 0, W, H);
  weave(x, W, H);
  // shoulder yoke + double trim collar & waist piping on front and back
  x.fillStyle = kit.second; x.fillRect(0, 0, W, 30);
  x.fillStyle = kit.trim; x.fillRect(0, 28, W, 7); x.fillRect(0, 39, W, 3);
  x.fillStyle = kit.second; x.fillRect(0, H - 38, W, 38);
  x.fillStyle = kit.trim; x.fillRect(0, H - 42, W, 8); x.fillRect(0, H - 14, W, 5);
  // ribbed V-neck collar on front center
  x.fillStyle = kit.second; x.beginPath(); x.moveTo(212, 0); x.lineTo(300, 0); x.lineTo(256, 56); x.closePath(); x.fill();
  x.strokeStyle = kit.trim; x.lineWidth = 6; x.beginPath(); x.moveTo(208, 0); x.lineTo(256, 60); x.lineTo(304, 0); x.stroke();
  const ink = lum(kit.base) > 0.6 && kit.pattern !== 'stripes' ? '#14181f' : '#fbf8f0';
  // front: metallic embossed chest crest + captain patch + bold pro club wordmark + bordered front number
  x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 10; crest(x, 256, 165, 3.2, kit); x.restore();
  if (num <= 3) {
    // Captain 'C' or Alternate 'A' chest badge
    x.fillStyle = kit.trim; x.fillRect(108, 92, 42, 42);
    x.fillStyle = '#0e1118'; x.fillRect(113, 97, 32, 32);
    x.fillStyle = kit.trim; x.font = '900 26px Georgia, serif'; x.textAlign = 'center'; x.fillText(num === 1 ? 'C' : 'A', 129, 122);
  }
  x.textAlign = 'center';
  x.font = '900 44px Georgia, serif'; x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.72)';
  x.strokeText(kit.short, 256, 268); x.fillStyle = kit.trim; x.fillText(kit.short, 256, 268);
  x.font = '700 17px system-ui, sans-serif'; x.fillStyle = ink;
  x.fillText(kit.key.startsWith('acad') ? 'REPUBLIC COLLEGIATE ATHLETICS' : 'NIEUW ORANJE PRO LEAGUE', 256, 294);
  // double-outlined front jersey number
  x.font = '900 106px Arial, sans-serif';
  x.lineWidth = 14; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(String(num), 256, 405);
  x.lineWidth = 7; x.strokeStyle = kit.trim; x.strokeText(String(num), 256, 405);
  x.fillStyle = ink; x.fillText(String(num), 256, 405);
  // back: stitched pro nameplate + giant double-outlined jersey number
  const last = String(name || '').trim().split(/\s+/).pop().toUpperCase();
  x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(560, 62, 416, 68);
  x.strokeStyle = kit.trim; x.lineWidth = 3; x.strokeRect(560, 62, 416, 68);
  let fs = 54; x.font = '900 ' + fs + 'px Arial, sans-serif'; while (x.measureText(last).width > 392 && fs > 24) { fs -= 3; x.font = '900 ' + fs + 'px Arial, sans-serif'; }
  x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.65)'; x.strokeText(last, 768, 114); x.fillStyle = ink; x.fillText(last, 768, 114);
  x.font = '900 264px Arial, sans-serif';
  x.lineWidth = 22; x.strokeStyle = 'rgba(0,0,0,.72)'; x.strokeText(String(num), 768, 396);
  x.lineWidth = 11; x.strokeStyle = kit.trim; x.strokeText(String(num), 768, 396);
  x.fillStyle = ink; x.fillText(String(num), 768, 396);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  KIT_CACHE.set(key, t); return t;
}
function shortsTexture(kit, num) {
  const key = 'shorts|' + kit.key + '|' + num; if (KIT_CACHE.has(key)) return KIT_CACHE.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = kit.shorts; x.fillRect(0, 0, 512, 256); weave(x, 512, 256);
  x.fillStyle = kit.trim; x.fillRect(0, 226, 512, 10); x.fillRect(0, 0, 512, 14);
  x.fillStyle = lum(kit.shorts) > 0.6 ? '#14181f' : '#fbf8f0'; x.font = '800 64px Arial, sans-serif'; x.textAlign = 'center'; x.fillText(String(num), 90, 150);
  crest(x, 420, 120, 1.8, kit);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; KIT_CACHE.set(key, t); return t;
}

// squad number: position in the side's roster + 1 (unique within the roster); otherwise from the name
export function squadNumber(team, player) {
  const R = team?.players || [], i = R.findIndex((p) => p === player || p.name === player?.name);
  if (i >= 0) return i + 1;
  let h = 0; for (const ch of String(player?.name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 1 + h % 23;
}

const SKINS = [0xecc9b0, 0xe2b694, 0xd29c74, 0xbb845c, 0x9c6644, 0x7a4d32, 0x583624];
// a jointed athlete. Faces +z. Returns { group, update(t, moving), height }
export function makeAthlete(team, player, seed = 1) {
  const kit = kitFor(team), num = squadNumber(team, player), g = new THREE.Group(); g.name = 'athlete';
  const skinC = SKINS[(seed * 7 + num) % SKINS.length], skin = new THREE.MeshStandardMaterial({ color: skinC, roughness: 0.62 });
  const jersey = new THREE.MeshStandardMaterial({ map: jerseyTexture(kit, player?.name, num), roughness: 0.78 });
  const shorts = new THREE.MeshStandardMaterial({ map: shortsTexture(kit, num), roughness: 0.8 });
  const trim = new THREE.MeshStandardMaterial({ color: kit.trim, roughness: 0.85 });
  const sleeve = new THREE.MeshStandardMaterial({ color: kit.pattern === 'sleeves' ? kit.second : kit.base, roughness: 0.8 });
  const sock = new THREE.MeshStandardMaterial({ color: kit.socks, roughness: 0.85 });
  const boot = new THREE.MeshStandardMaterial({ color: num % 2 ? 0x101216 : 0xf2f2ee, roughness: 0.35 });
  const hair = new THREE.MeshStandardMaterial({ color: [0x1a1410, 0x3a2a20, 0x5b3d26, 0x8a6a45][seed % 4], roughness: 0.85 });
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const hips = new THREE.Group(); hips.position.y = 0.92; g.add(hips);
  // shorts: a touch flared, with a hem band
  const sh = mesh(new THREE.CylinderGeometry(0.2, 0.225, 0.34, 18), shorts, hips, 0, -0.1, 0); sh.scale.z = 0.72;
  // torso: cylinder, front half takes u 0..0.5? Cylinder u starts at +z... three's CylinderGeometry: u=0 at +z? It starts at +x going round; rotate so the front half maps to the front.
  const torsoGeo = new THREE.CylinderGeometry(0.215, 0.185, 0.62, 28, 1, false);
  torsoGeo.rotateY(-Math.PI / 2);   // cylinder u=0 is +z; u=0.25 (centre of the front half) turns to +z front, u=0.75 (centre of the back half: name + number) to -z back
  const torso = mesh(torsoGeo, jersey, hips, 0, 0.36, 0); torso.scale.z = 0.66;
  // collar: ribbed V / crew
  const collar = mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 20), trim, hips, 0, 0.665, 0.005); collar.rotation.x = Math.PI / 2; collar.scale.y = 0.8;
  const neck = mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 12), skin, hips, 0, 0.71, 0);
  const headG = new THREE.Group(); headG.position.set(0, 0.86, 0); hips.add(headG);
  const head = mesh(new THREE.SphereGeometry(0.112, 20, 16), skin, headG, 0, 0, 0); head.scale.set(0.92, 1.1, 1);
  const hr = mesh(new THREE.SphereGeometry(0.118, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), hair, headG, 0, 0.015, -0.012);
  // real human facial features: eyes (sclera + iris + pupil), eyebrows, nose, lips, ears, and optional stubble/beard
  const eyeW = new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.25 });
  const irisM = new THREE.MeshStandardMaterial({ color: [0x2a4d69, 0x3f2a1d, 0x2f5a3a, 0x523b26][(seed + num) % 4], roughness: 0.2 });
  const pupilM = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.15 });
  const lipM = new THREE.MeshStandardMaterial({ color: 0x9b5a52, roughness: 0.55 });
  for (const sx of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.016, 10, 8), eyeW, headG, sx * 0.036, 0.018, 0.094).scale.set(1.15, 0.78, 0.6);
    mesh(new THREE.SphereGeometry(0.009, 8, 8), irisM, headG, sx * 0.036, 0.018, 0.102);
    mesh(new THREE.SphereGeometry(0.0045, 6, 6), pupilM, headG, sx * 0.036, 0.018, 0.107);
    const brow = mesh(new THREE.BoxGeometry(0.034, 0.007, 0.012), hair, headG, sx * 0.036, 0.039, 0.098);
    brow.rotation.z = sx * -0.1;
    mesh(new THREE.SphereGeometry(0.018, 8, 8), skin, headG, sx * 0.098, 0.005, 0).scale.set(0.45, 1.15, 0.7); // ear
  }
  const nose = mesh(new THREE.ConeGeometry(0.013, 0.036, 8), skin, headG, 0, -0.004, 0.108); nose.rotation.x = Math.PI / 2 - 0.18;
  mesh(new THREE.BoxGeometry(0.036, 0.009, 0.012), lipM, headG, 0, -0.042, 0.098);
  if ((seed + num) % 3 === 0) {
    // trimmed beard / jawline
    const beard = mesh(new THREE.SphereGeometry(0.092, 14, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.45), hair, headG, 0, -0.018, 0.016);
    beard.scale.set(0.95, 0.92, 0.92);
  }
  void hr;
  const arms = [], legs = [];
  for (const sx of [-1, 1]) {
    const sh_ = new THREE.Group(); sh_.position.set(sx * 0.225, 0.6, 0); hips.add(sh_);
    const sl = mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.2, 14), sleeve, sh_, sx * 0.03, -0.08, 0); sl.rotation.z = sx * 0.25;
    const cuff = mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.035, 14), trim, sh_, sx * 0.055, -0.185, 0); cuff.rotation.z = sx * 0.25;
    const upper = mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.14, 12), skin, sh_, sx * 0.065, -0.27, 0);
    const fore = new THREE.Group(); fore.position.set(sx * 0.07, -0.33, 0); sh_.add(fore);
    mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.27, 12), skin, fore, 0, -0.13, 0);
    mesh(new THREE.SphereGeometry(0.045, 10, 8), skin, fore, 0, -0.29, 0.005);
    sh_.rotation.z = sx * 0.12; arms.push({ sh: sh_, fore, sx });
    const hip = new THREE.Group(); hip.position.set(sx * 0.1, -0.2, 0); hips.add(hip);
    mesh(new THREE.CylinderGeometry(0.078, 0.066, 0.3, 12), skin, hip, 0, -0.2, 0);
    const shin = new THREE.Group(); shin.position.set(0, -0.36, 0); hip.add(shin);
    mesh(new THREE.CylinderGeometry(0.06, 0.046, 0.1, 12), skin, shin, 0, -0.04, 0);
    const sk = mesh(new THREE.CylinderGeometry(0.058, 0.047, 0.3, 12), sock, shin, 0, -0.21, 0);
    const band = mesh(new THREE.CylinderGeometry(0.0595, 0.0595, 0.035, 12), trim, shin, 0, -0.085, 0); void sk; void band;
    const ft = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.27), boot, shin, 0, -0.385, 0.07);
    const sole = mesh(new THREE.BoxGeometry(0.105, 0.018, 0.275), trim, shin, 0, -0.425, 0.07); void ft; void sole;
    legs.push({ hip, shin, sx });
  }
  const fig = { group: g, kit, num, hips,
    update(t, mode = 'ready') {
      const s = Math.sin(t * (mode === 'play' ? 7 : 2.2)), c = Math.cos(t * (mode === 'play' ? 7 : 2.2));
      hips.position.y = 0.92 + (mode === 'cheer' ? Math.abs(Math.sin(t * 6)) * 0.25 : Math.abs(s) * 0.015);
      legs.forEach((L, i) => { const k = i ? -1 : 1; L.hip.rotation.x = mode === 'play' ? s * 0.45 * k : 0; L.shin.rotation.x = mode === 'play' ? Math.max(0, -s * k) * 0.6 : 0; L.hip.rotation.z = mode === 'play' ? 0 : L.sx * 0.06; });
      arms.forEach((A, i) => { const k = i ? 1 : -1;
        if (mode === 'cheer') { A.sh.rotation.z = A.sx * 2.7; A.sh.rotation.x = 0; A.fore.rotation.x = 0; }
        else { A.sh.rotation.z = A.sx * (mode === 'play' ? 0.35 : 0.18); A.sh.rotation.x = mode === 'play' ? s * 0.5 * k : -0.55 + c * 0.03; A.fore.rotation.x = mode === 'play' ? -0.7 : -0.9; }
      });
      void neck;
    } };
  fig.update(0);
  return fig;
}
