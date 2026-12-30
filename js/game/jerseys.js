import { teamIdentity } from './leagueid.js';
// Soccer kits for the athletes on the Kings Bend Ground court: short-sleeved jerseys with a ribbed collar and cuffs,
// athletic shorts, knee-high team socks and boots, drawn on a simple jointed figure that stands in for the suited
// townsfolk rig while a player is on court. Each club gets its own procedural kit (stripes, sash, hoop, contrast
// sleeves) with a crest and a league mark; the back carries the player's last name and squad number, large.
import * as THREE from 'three';
import { C, pongPose } from '../world/sportpose.js';   // JAP-108
import { buildCharacter, randomLook, realify } from '../actors/rig.js';
import { kitMaterialFor, whenHuman } from '../actors/human.js';

const hexs = (c) => (typeof c === 'string' ? c : '#' + (c ?? 0x888888).toString(16).padStart(6, '0'));
const lum = (c) => { const n = parseInt(hexs(c).slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const KIT_CACHE = new Map();

let _customKitsRef = {};
export function bindCustomKits(world) {
  if (world) { world.customKits ||= {}; _customKitsRef = world.customKits; }
  return _customKitsRef;
}
export function saveCustomKit(teamId, patch) {
  const id = String(teamId || '').toLowerCase();
  if (!id) return null;
  _customKitsRef[id] = Object.assign({}, _customKitsRef[id] || {}, patch || {});
  return _customKitsRef[id];
}
function _applyCustom(team, kit) {
  const id = String(team?.id ?? team?.key ?? team?.name ?? '').toLowerCase();
  const ov = _customKitsRef[id];
  return ov ? { ...kit, ...ov, key: kit.key + ':custom:' + JSON.stringify(ov) } : kit;
}
function _strHash(s) { let h = 2166136261; for (const ch of String(s || '')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function kitFor(team) {
  let kit;
  const rawId = String(team?.id ?? team?.kitId ?? team?.key ?? '');
  const acad = team?.acad || (rawId === 'mc-gen' || rawId === 'acad:college' ? 'college' : rawId === 'mc-adm' || rawId === 'acad:naval' ? 'naval' : rawId === 'mc-avi' || rawId === 'acad:airforce' ? 'airforce' : null);
  const st = team?.st || team?.state;
  const cols = Array.isArray(team?.cols) && team.cols.length >= 2 ? team.cols : null;
  if (acad === 'college') kit = { key: 'acad:college', base: cols?.[0] || '#8c1d2c', second: cols?.[1] || '#2b2f36', trim: cols?.[2] || '#d4af37', pattern: 'hoop', name: 'Military College Generals', short: 'GENERALS', shorts: '#24272c', socks: '#8c1d2c', stars: 4 };
  else if (acad === 'naval') kit = { key: 'acad:naval', base: cols?.[0] || '#0c172c', second: cols?.[1] || '#d4af37', trim: cols?.[2] || '#f7f3e8', pattern: 'admiral5', name: 'Naval Academy Admirals', short: 'ADMIRALS', shorts: '#0c172c', socks: '#0c172c', stars: 5 };
  else if (acad === 'airforce') kit = { key: 'acad:airforce', base: cols?.[0] || '#1c3f6e', second: cols?.[1] || '#c4ccd6', trim: cols?.[2] || '#d4af37', pattern: 'sash', name: team?.name || 'Air Force Academy Aviators', short: (team?.nick || 'AVIATORS').toUpperCase(), shorts: '#162f52', socks: '#1c3f6e', wings: true };
  else if (st === 'Nieuw Oranje' || /Kings$/.test(team?.name || '')) kit = { key: 'league:kings', base: cols?.[0] || '#e8721c', second: cols?.[1] || '#14161c', trim: cols?.[2] || '#d4af37', pattern: 'sleeves', name: 'Nieuw Oranje Kings', short: 'KINGS', shorts: '#14161c', socks: '#e8721c', crown: true };
  else {
    const id = typeof team?.id === 'number' ? (team.id | 0) : (_strHash(rawId || st || team?.name || '0') % 997);
    const pats = ['stripes', 'sash', 'hoop', 'sleeves', 'halves'];
    if (st) {
      const I = teamIdentity(st), base = cols?.[0] || I.cols[0], second = cols?.[1] || I.cols[1], trim = cols?.[2] || I.cols[2];
      kit = { key: 'league:' + I.st + ':' + base, base, second, trim, pattern: team?.pattern || pats[id % pats.length], name: team?.name || (I.st + ' ' + I.nick), short: (team?.nick || I.nick).toUpperCase(), shorts: id % 3 === 0 ? second : base, socks: base };
    } else {
      const base = hexs(cols?.[0] || team?.col), second = cols?.[1] || (lum(base) > 0.62 ? '#1d2330' : '#f3efe4'), trim = cols?.[2] || (id % 2 ? '#d4af37' : second);
      kit = { key: 'league:' + (rawId || id) + ':' + base, base, second, trim, pattern: team?.pattern || pats[id % pats.length], name: team?.name || 'League', short: (team?.nick || team?.short || (team?.name || 'LEAGUE').split(' ').pop()).toUpperCase(), shorts: id % 3 === 0 ? second : base, socks: base };
    }
  }
  if (cols && acad) kit.key += ':' + cols[0];
  return _applyCustom(team, kit);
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

const hexNum = (c) => parseInt(hexs(c).slice(1), 16);
// A court athlete built on the EXACT same sculpted human rig (buildCharacter) as every normal person in the game,
// dressed in the club's showcase jersey & athletic shorts. Faces +z. Returns { group, update(t, moving), height }
export function makeAthlete(team, player, seed = 1) {
  const kit = kitFor(team), num = squadNumber(team, player), g = new THREE.Group(); g.name = 'athlete';
  const look = randomLook('ath:' + (player?.name || seed) + ':' + num, { fem: false });
  // dress the underlying normal human rig in team colours (jersey base + shorts) so limbs, hands, neck & head look 100% normal
  look[1] = hexNum(kit.base); // jersey/torso color
  look[2] = hexNum(kit.base); // sleeves/shirt color
  look[11] = 6; // clean athletic jersey/jumper (zero suit jacket/lapels/tie)
  look[20] = hexNum(kit.shorts);
  look[22] = 0; // no hat
  look[29] = 0; // civilian athletic body
  // the realistic figure (human.js) wears the kit itself: shirt with the crest, name and number, shorts, socks and boots
  const kitOpts = { detail: 0, real: true, kit: { kit, name: player?.name || '', num } };
  const rig = buildCharacter(look, kitOpts);
  g.add(rig.mesh);

  // Bold athletic jersey front & back panels positioned cleanly outside the sculpted chest (z = ±0.152) + shoulder stripes
  const makePatchTex = (k, isBack) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
    const ink = lum(k.base) > 0.62 ? '#14181f' : '#fbf8f0';
    const trim = k.trim || '#d4af37';
    x.fillStyle = hexs(k.base); x.fillRect(0, 0, 256, 256);
    // classic athletic chest/waist trim stripes
    x.fillStyle = trim; x.fillRect(0, 0, 256, 16); x.fillRect(0, 236, 256, 20);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (!isBack) {
      x.fillStyle = trim; x.font = '900 34px Georgia, serif';
      x.fillText((k.short || 'CLUB').slice(0, 9), 128, 56);
      x.strokeStyle = trim; x.lineWidth = 8; x.font = '900 116px Arial, sans-serif';
      x.strokeText(String(num), 128, 158);
      x.fillStyle = ink; x.fillText(String(num), 128, 158);
    } else {
      const last = String(player?.name || 'PLAYER').trim().split(/\s+/).pop().toUpperCase().slice(0, 12);
      x.fillStyle = ink; x.font = '900 32px Arial, sans-serif';
      x.fillText(last, 128, 50);
      x.strokeStyle = trim; x.lineWidth = 8; x.font = '900 132px Arial, sans-serif';
      x.strokeText(String(num), 128, 156);
      x.fillStyle = ink; x.fillText(String(num), 128, 156);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const frontMat = new THREE.MeshStandardMaterial({ map: makePatchTex(kit, false), roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -4 });
  const backMat = new THREE.MeshStandardMaterial({ map: makePatchTex(kit, true), roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -4 });
  const frontPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.28), frontMat);
  frontPatch.position.set(0, 0.02, 0.152);
  const backPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.30), backMat);
  backPatch.position.set(0, 0.02, -0.148); backPatch.rotation.y = Math.PI;
  const trimMat = new THREE.MeshStandardMaterial({ color: hexNum(kit.trim || '#d4af37'), roughness: 0.55 });
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.16), trimMat); stripeL.position.set(-0.15, 0.14, 0);
  const stripeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.16), trimMat); stripeR.position.set(0.15, 0.14, 0);
  if (rig.bones?.chest && !rig.real) {
    rig.bones.chest.add(frontPatch, backPatch, stripeL, stripeR);
    // built before the people arrived: take them on when they do, kit and all, and drop the panels
    whenHuman(() => { if (realify(rig, look, kitOpts)) rig.bones.chest.remove(frontPatch, backPatch, stripeL, stripeR); });
  }
  const jerseyMat = frontMat;

  // Authentic sculpted Tennis Racket gripped in the player's right hand (taped handle + V-throat + oval frame + string bed)
  const b = rig.bones || {};
  const gear = new THREE.Group();
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.78 });
  const frameMat = new THREE.MeshStandardMaterial({ color: hexNum(kit.trim || '#d4af37'), roughness: 0.35, metalness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: hexNum(kit.base), roughness: 0.4 });
  // string bed canvas texture
  const sc = document.createElement('canvas'); sc.width = 128; sc.height = 128; const sx = sc.getContext('2d');
  sx.clearRect(0, 0, 128, 128);
  sx.strokeStyle = 'rgba(248,246,238,0.82)'; sx.lineWidth = 2;
  for (let i = 10; i < 128; i += 12) {
    sx.beginPath(); sx.moveTo(i, 0); sx.lineTo(i, 128); sx.stroke();
    sx.beginPath(); sx.moveTo(0, i); sx.lineTo(128, i); sx.stroke();
  }
  const strTex = new THREE.CanvasTexture(sc); strTex.colorSpace = THREE.SRGBColorSpace;
  const strMat = new THREE.MeshBasicMaterial({ map: strTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  // handle extending forward from right hand
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.20, 10), gripMat);
  handle.rotation.x = Math.PI / 2; handle.position.set(0, -0.26, 0.08);
  // V-throat connecting handle to oval head
  const thL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.14, 8), accentMat);
  thL.position.set(-0.036, -0.26, 0.23); thL.rotation.x = Math.PI / 2; thL.rotation.z = -0.34;
  const thR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.14, 8), accentMat);
  thR.position.set(0.036, -0.26, 0.23); thR.rotation.x = Math.PI / 2; thR.rotation.z = 0.34;
  // oval tennis racket head frame + crisscrossed string bed
  const headFrame = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.012, 10, 28), frameMat);
  headFrame.rotation.x = Math.PI / 2; headFrame.scale.set(0.84, 1.18, 1); headFrame.position.set(0, -0.26, 0.42);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.128, 24), strMat);
  strings.rotation.x = -Math.PI / 2; strings.scale.set(0.84, 1.18, 1); strings.position.set(0, -0.26, 0.42);
  gear.add(handle, thL, thR, headFrame, strings);
  if (b.foreArmR) b.foreArmR.add(gear); else g.add(gear);

  // JAP-108: per-athlete pose state, allocated once
  const PS = { cur: new Float32Array(C.N), tgt: new Float32Array(C.N), w: new Float32Array(C.N), last: 0, dt: 0.016, ph: (seed % 7) * 0.9, seen: {}, mode: 'ready' };
  return {
    group: g,
    height: (rig.dims?.height || 1.76),
    refreshKit(nextKit) {
      const k = nextKit || kitFor(team);
      if (rig.real && Array.isArray(rig.mesh.material)) { const i = rig.mesh.material.findIndex((m) => m.name?.startsWith('people:kit')); if (i >= 0) rig.mesh.material[i] = kitMaterialFor({ kit: k, name: player?.name || '', num }, 'tee'); }
      frontMat.map = makePatchTex(k, false); frontMat.needsUpdate = true;
      backMat.map = makePatchTex(k, true); backMat.needsUpdate = true;
    },
    // JAP-108: Court Pong athletes. mode is 'ready' | 'play' | 'cheer'; info (optional) carries the live ball so the
    // player can toss and strike a serve, swing through a stroke as the ball arrives, or lunge for a wide ball.
    // Every channel is eased toward its target, and nothing is allocated per frame.
    update(t, moving, info) {
      const mode = typeof moving === 'string' ? moving : moving ? 'play' : 'ready';
      const dt = PS.dt = Math.min(0.1, Math.max(0.001, PS.last ? t - PS.last : 0.016)); PS.last = t;
      let m = mode, k = 0;
      if (info && mode === 'play') {
        const side = info.side || 0, dx = Math.abs((info.bx ?? 50) - (side ? 97 : 3));
        if (info.wait > 0 && info.server === side) { m = 'serve'; k = 1 - Math.min(1, info.wait / 1.2); }
        else if (info.wait > 0) m = 'ready';
        else if (dx < 11 && (side ? info.vx > 0 : info.vx < 0)) { m = 'swing'; k = 1 - dx / 11; }
        else if (Math.abs((info.by ?? 30) - (info.py ?? 30)) > 7 && dx < 30) m = 'lunge';
      }
      PS.seen[m] = (PS.seen[m] || 0) + 1;
      pongPose(PS.tgt, m, t, PS.ph, k);
      const e = 1 - Math.exp(-12 * dt);
      for (let c = 0; c < C.N; c++) {
        const tg = PS.tgt[c], on = tg === tg;
        PS.w[c] += ((on ? 1 : 0) - PS.w[c]) * e;
        if (on) PS.cur[c] += (tg - PS.cur[c]) * e;
      }
      const ap = (bone, axis, c) => { if (bone && PS.w[c] > 0.002) bone.rotation[axis] += (PS.cur[c] - bone.rotation[axis]) * PS.w[c]; };
      ap(b.spine, 'x', C.SPX); ap(b.spine, 'y', C.SPY); ap(b.spine, 'z', C.SPZ);
      ap(b.upperArmL, 'x', C.ULX); ap(b.upperArmL, 'z', C.ULZ); ap(b.foreArmL, 'x', C.FLX);
      ap(b.upperArmR, 'x', C.URX); ap(b.upperArmR, 'y', C.URY); ap(b.upperArmR, 'z', C.URZ); ap(b.foreArmR, 'x', C.FRX);
      ap(b.thighL, 'x', C.TLX); ap(b.thighL, 'z', C.TLZ); ap(b.shinL, 'x', C.SLX);
      ap(b.thighR, 'x', C.TRX); ap(b.thighR, 'z', C.TRZ); ap(b.shinR, 'x', C.SRX);
      const cr = PS.w[C.CR] > 0.002 ? PS.cur[C.CR] * PS.w[C.CR] : 0;
      if (b.hips) b.hips.position.y = (rig.dims?.hipY ?? 0.92) - cr * 0.16 + Math.abs(Math.sin(t * 3.4 + PS.ph)) * 0.012;
      const lift = PS.w[C.LIFT] > 0.002 ? PS.cur[C.LIFT] * PS.w[C.LIFT] : 0;
      rig.mesh.position.y = lift;
      if (b.head) { const hy = info ? Math.max(-0.8, Math.min(0.8, ((info.bx ?? 50) - 50) * (info.side ? -0.012 : 0.012))) : 0; b.head.rotation.y += (hy - b.head.rotation.y) * e; b.head.rotation.x += ((m === 'serve' ? -0.3 : 0.05) - b.head.rotation.x) * e; }
      PS.mode = m;
    },
    poseState: PS,
  };
}

// Crisp inline SVG jersey card for UI rosters, matchups, and team previews
export function renderJerseySVG(kit, playerName = '', num = 1, sport = 'football') {
  const k = kit || { base: '#2f6db3', second: '#f3efe4', trim: '#d4af37', pattern: 'stripes', short: 'CLUB' };
  const base = hexs(k.base), second = hexs(k.second || '#f3efe4'), trim = hexs(k.trim || '#d4af37');
  const ink = lum(base) > 0.6 ? '#14181f' : '#fbf8f0';
  const last = String(playerName || '').trim().split(/\s+/).pop().toUpperCase().slice(0, 11);
  const word = String(k.short || 'CLUB').toUpperCase().slice(0, 9);
  const uid = 'jp_' + _strHash(base + second + trim + k.pattern + num);
  let pat = '';
  if (k.pattern === 'stripes') pat = `<g fill="${second}" opacity="0.88"><rect x="34" y="14" width="10" height="96"/><rect x="55" y="14" width="10" height="96"/><rect x="76" y="14" width="10" height="96"/></g>`;
  else if (k.pattern === 'hoop') pat = `<rect x="20" y="50" width="80" height="18" fill="${second}"/><rect x="20" y="48" width="80" height="3" fill="${trim}"/><rect x="20" y="68" width="80" height="3" fill="${trim}"/>`;
  else if (k.pattern === 'sash') pat = `<polygon points="24,14 42,14 96,108 78,108" fill="${second}" opacity="0.9"/>`;
  else if (k.pattern === 'halves') pat = `<rect x="60" y="14" width="42" height="96" fill="${second}" opacity="0.9"/>`;
  else if (k.pattern === 'sleeves') pat = `<rect x="6" y="18" width="24" height="34" fill="${second}"/><rect x="90" y="18" width="24" height="34" fill="${second}"/>`;
  else if (k.pattern === 'admiral5') pat = `<rect x="22" y="88" width="76" height="6" fill="#d4af37"/><rect x="22" y="96" width="76" height="2" fill="#d4af37"/><rect x="22" y="100" width="76" height="2" fill="#d4af37"/>`;
  const sleeveless = sport === 'basketball';
  const bodyPath = sleeveless
    ? 'M32,14 L46,14 Q60,26 74,14 L88,14 L92,38 L88,46 L88,108 L32,108 L32,46 L28,38 Z'
    : 'M30,14 L46,14 Q60,26 74,14 L90,14 L112,32 L102,50 L88,42 L88,108 L32,108 L32,42 L18,50 L8,32 Z';
  return `<svg viewBox="0 0 120 116" width="78" height="76" aria-label="${word} #${num} jersey" style="display:block;flex:none;filter:drop-shadow(0 3px 6px rgba(0,0,0,.45))">
    <defs><clipPath id="${uid}"><path d="${bodyPath}"/></clipPath></defs>
    <path d="${bodyPath}" fill="${base}" stroke="${trim}" stroke-width="2.2"/>
    <g clip-path="url(#${uid})">${pat}<rect x="24" y="12" width="72" height="5" fill="${trim}" opacity="0.8"/></g>
    <path d="M46,14 Q60,28 74,14" fill="none" stroke="${trim}" stroke-width="3.2"/>
    <text x="60" y="38" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="9.5" letter-spacing="0.8" fill="${trim}">${word}</text>
    <text x="60" y="75" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="34" stroke="${trim}" stroke-width="1.6" paint-order="stroke" fill="${ink}">${num}</text>
    ${last ? `<text x="60" y="98" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="8.5" letter-spacing="0.6" fill="${ink}" opacity="0.92">${last}</text>` : ''}
  </svg>`;
}
