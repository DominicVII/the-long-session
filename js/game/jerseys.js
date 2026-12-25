import { teamIdentity } from './leagueid.js';
// Soccer kits for the athletes on the Kings Bend Ground court: short-sleeved jerseys with a ribbed collar and cuffs,
// athletic shorts, knee-high team socks and boots, drawn on a simple jointed figure that stands in for the suited
// townsfolk rig while a player is on court. Each club gets its own procedural kit (stripes, sash, hoop, contrast
// sleeves) with a crest and a league mark; the back carries the player's last name and squad number, large.
import * as THREE from 'three';
import { buildCharacter, randomLook, realify } from '../actors/rig.js';
import { kitMaterialFor, whenHuman } from '../actors/human.js';
import { Animator } from '../actors/anim.js';
import { inHand, reachTo, pointTool } from '../actors/grip.js';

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
export function kitFor(team) {
  let kit;
  if (team?.acad === 'college') kit = { key: 'acad:college', base: '#8c1d2c', second: '#2b2f36', trim: '#d4af37', pattern: 'hoop', name: 'Military College Generals', short: 'GENERALS', shorts: '#24272c', socks: '#8c1d2c', stars: 4 };
  else if (team?.acad === 'naval') kit = { key: 'acad:naval', base: '#0c172c', second: '#d4af37', trim: '#f7f3e8', pattern: 'admiral5', name: 'Naval Academy Admirals', short: 'ADMIRALS', shorts: '#0c172c', socks: '#0c172c', stars: 5 };
  else if (team?.acad === 'airforce') kit = { key: 'acad:airforce', base: '#1c3f6e', second: '#c4ccd6', trim: '#d4af37', pattern: 'sash', name: 'Air Force Academy Bombers', short: 'BOMBERS', shorts: '#162f52', socks: '#1c3f6e', wings: true };
  else if (team?.st === 'Nieuw Oranje' || /Kings$/.test(team?.name || '')) kit = { key: 'league:kings', base: '#e8721c', second: '#14161c', trim: '#d4af37', pattern: 'sleeves', name: 'Nieuw Oranje Kings', short: 'KINGS', shorts: '#14161c', socks: '#e8721c', crown: true };
  else {
    const id = (team?.id ?? 0) | 0, pats = ['stripes', 'sash', 'hoop', 'sleeves', 'halves'];
    if (team?.st) { const I = teamIdentity(team.st), [base, second, trim] = I.cols; kit = { key: 'league:' + I.st, base, second, trim, pattern: pats[id % pats.length], name: I.st + ' ' + I.nick, short: I.nick.toUpperCase(), shorts: id % 3 === 0 ? second : base, socks: base }; }
    else { const base = hexs(team?.col), second = lum(base) > 0.62 ? '#1d2330' : '#f3efe4', trim = id % 2 ? '#d4af37' : second; kit = { key: 'league:' + id, base, second, trim, pattern: pats[id % pats.length], name: team?.name || 'League', short: (team?.name || 'LEAGUE').split(' ').pop().toUpperCase(), shorts: id % 3 === 0 ? second : base, socks: base }; }
  }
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
// A shirt as each game wears it, painted onto the realistic figure's kit sheet (human.js kitMat): the left half of the
// 1024 x 512 sheet is the front, the right half the back; the top edge is the collar and the bottom the hem; a sleeve
// takes the outermost columns of its half at its own height. Football: big numbers front and back, the side's mark
// under the collar, striped sleeves. Basketball: the side's name across the chest over the number, cut sleeveless.
// Baseball: the name in script across the chest, piping down the placket, the number low on the right breast.
// Hockey: the crest large on the chest, striped at the hem and the arms. Anything else: the club shirt, crest over the
// heart. Every back: the wearer's surname over the number.
export function paintKit(x, info) {
  const kit = info.kit, layout = info.layout || 'club', num = String(info.num ?? ''), W = 1024, H = 512;
  const hexs2 = (v) => (typeof v === 'string' ? v : '#' + (v ?? 0x888888).toString(16).padStart(6, '0'));
  const base = hexs2(kit.base), second = hexs2(kit.second || '#f3efe4'), trim = hexs2(kit.trim || second);
  const ink = lum(base) > 0.6 ? '#14181f' : '#fbf8f0', edge = lum(base) > 0.6 ? second : trim;
  x.fillStyle = base; x.fillRect(0, 0, W, H);
  const halves = (f) => { for (const ox of [0, W / 2]) { x.save(); x.beginPath(); x.rect(ox, 0, W / 2, H); x.clip(); f(ox); x.restore(); } };
  // the cloth's own pattern, as the club has it (baseball's stripes are pinstripes; hockey and football keep it plain)
  if (layout === 'baseball') { if (kit.pattern === 'stripes') halves((ox) => { x.fillStyle = second; for (let i = 0; i < 24; i++) x.fillRect(ox + 10 + i * 22, 0, 2.2, H); }); }
  else if (layout === 'club' || layout === 'basketball') halves((ox) => {
    x.fillStyle = second;
    if (kit.pattern === 'stripes') for (let i = 0; i < 12; i++) x.fillRect(ox + i * 44 + 10, 0, 18, H);
    else if (kit.pattern === 'hoop') x.fillRect(ox, 200, W / 2, 70);
    else if (kit.pattern === 'sash') { x.translate(ox + 256, 256); x.rotate(-0.75); x.fillRect(-420, -40, 840, 80); }
    else if (kit.pattern === 'halves') x.fillRect(ox + 256, 0, 256, H);
    else if (kit.pattern === 'sleeves') { x.fillRect(ox, 0, 70, H); x.fillRect(ox + 442, 0, 70, H); }
    else if (kit.pattern === 'admiral5') { x.fillRect(ox, 140, W / 2, 18); x.fillRect(ox, 170, W / 2, 8); }
  });
  // the knit: a faint weave, light at the shoulders and shaded toward the hem
  const sheen = x.createLinearGradient(0, 0, 0, H); sheen.addColorStop(0, 'rgba(255,255,255,.10)'); sheen.addColorStop(0.4, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,.12)');
  x.fillStyle = sheen; x.fillRect(0, 0, W, H); weave(x, W, H);
  // the collar, and the edges of the sleeves (bands across the outer columns, at the height a sleeve ends)
  x.fillStyle = trim; x.fillRect(0, 0, W, 12);
  const sleeveBands = (rows) => { for (const [y0, h, c] of rows) { x.fillStyle = c; for (const cx of [0, W / 2 - 40, W / 2, W - 40]) x.fillRect(cx, y0, 40, h); } };
  const hemBands = (rows) => { for (const [y0, h, c] of rows) { x.fillStyle = c; x.fillRect(0, y0, W, h); } };
  const text = (s, cx, cy, font, fill, stroke, lw = 0, maxW = 440) => { x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; if (stroke && lw) { x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = stroke; x.strokeText(s, cx, cy, maxW); } x.fillStyle = fill; x.fillText(s, cx, cy, maxW); };
  const nick = String(kit.short || kit.name || '').toUpperCase().slice(0, 12), last = String(info.name || '').trim().split(/\s+/).pop().toUpperCase().slice(0, 12);
  const back = (nameY, numY, numPx) => { if (last) text(last, 768, nameY, '900 40px Arial, sans-serif', ink, null); if (num) text(num, 768, numY, `900 ${numPx}px Arial, sans-serif`, ink, edge, 9); };
  if (layout === 'football') {
    sleeveBands([[104, 16, trim], [128, 10, second]]);
    text(nick, 256, 70, '900 30px Georgia, serif', trim, null);
    if (num) text(num, 256, 238, '900 230px Arial, sans-serif', ink, edge, 10);
    back(92, 262, 240);
  } else if (layout === 'basketball') {
    // (no sleeves: the armholes and the neck are bound in the trim)
    x.fillStyle = trim; for (const cx of [26, 470, 538, 982]) x.fillRect(cx, 0, 16, 210);
    text(nick, 256, 142, '900 70px Georgia, serif', ink, edge, 7);
    if (num) text(num, 256, 290, '900 170px Arial, sans-serif', ink, edge, 8);
    back(118, 292, 210);
  } else if (layout === 'baseball') {
    x.fillStyle = trim; x.fillRect(252, 0, 3, H); x.fillRect(259, 0, 3, H);   // piping down the placket
    sleeveBands([[118, 8, trim], [132, 5, second]]);
    const word = String(kit.nick || kit.short || '').replace(/^\w/, (c) => c.toUpperCase());
    x.save(); x.translate(256, 158); x.rotate(-0.08); text(word.length > 2 ? word[0] + word.slice(1).toLowerCase() : word, 0, 0, 'italic 900 92px Georgia, serif', trim, ink === '#14181f' ? '#ffffff' : '#14181f', 6, 430); x.restore();
    x.strokeStyle = trim; x.lineWidth = 6; x.beginPath(); x.moveTo(90, 212); x.quadraticCurveTo(256, 240, 430, 196); x.stroke();   // the swash under it
    if (num) text(num, 150, 300, '900 74px Arial, sans-serif', ink, edge, 5);
    back(100, 262, 200);
  } else if (layout === 'hockey') {
    hemBands([[404, 26, second], [438, 12, trim], [456, 26, second]]);
    sleeveBands([[96, 22, second], [124, 8, trim], [138, 22, second]]);
    crest(x, 256, 214, 4.4, { ...kit, base, trim, second });
    back(96, 258, 200);
  } else {
    crest(x, 336, 128, 2.6, { ...kit, base, trim, second });
    if (num) text(num, 256, 300, '900 150px Arial, sans-serif', ink, edge, 7);
    back(130, 310, 190);
  }
  x.fillStyle = trim; x.fillRect(0, H - 10, W, 10);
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
  look[18] = 0.1 + ((look[18] ?? 0.4) % 1) * 0.3; // a player's years: young, no greying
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
  // built along its own +y: the handle from the butt, the throat, the head; then closed in the right fist (grip.js)
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.2, 10).translate(0, 0.08, 0), gripMat);
  const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10).translate(0, -0.02, 0), gripMat);
  const thL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.15, 8), accentMat); thL.position.set(-0.034, 0.24, 0); thL.rotation.z = 0.36;
  const thR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.15, 8), accentMat); thR.position.set(0.034, 0.24, 0); thR.rotation.z = -0.36;
  const headFrame = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.012, 10, 28), frameMat); headFrame.scale.set(0.84, 1.18, 1); headFrame.position.set(0, 0.45, 0);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.128, 24), strMat); strings.scale.set(0.84, 1.18, 1); strings.position.set(0, 0.45, 0);
  gear.add(handle, butt, thL, thR, headFrame, strings);
  if (!inHand(rig, 'R', gear, { tilt: -0.2 })) g.add(gear);

  // on court: the same walking, running and side-stepping body as everyone else (anim.js), and the strokes made with
  // the arms to the ball as it comes (grip.js reaches); the ground hands each frame the ball and where the figure stands
  const anim = new Animator(rig, { gait: 0.55, seed: (seed | 0) + 17 }); anim.ik = false; anim.own = true;
  const last = new THREE.Vector3(), vel = new THREE.Vector3(), rel = new THREE.Vector3(), hand = new THREE.Vector3(-0.16, 1.0, 0.36), off = new THREE.Vector3(0.3, 1.1, 0.25), want = new THREE.Vector3(), _t = new THREE.Vector3();
  let lastT = null, w = 0, fore = true, prevD = 99, swinging = false, placed = false;
  const aimS = new THREE.Vector3(0.1, 0.55, 0.83), aimW = new THREE.Vector3();
  const point = (dx, dy, dz, rate, dt) => { aimS.lerp(aimW.set(dx, dy, dz), Math.min(1, dt * rate)); rig.mesh.updateMatrixWorld(true); aimW.copy(aimS).normalize().transformDirection(rig.mesh.matrixWorld); pointTool(rig, 'R', gear, UP, aimW); };
  const lerp = (a2, b2, x) => a2 + (b2 - a2) * x;
  // the racket hand through a stroke, w 0 ready .. .4 drawn back .. .6 through the ball .. 1 finished (fore = forehand)
  const STROKE = [[0, [-0.16, 1.0, 0.36]], [0.4, [-0.56, 1.1, -0.12]], [0.6, [-0.34, 1.02, 0.48]], [1, [0.32, 1.45, 0.2]]];
  // ...and where the racket points: ahead and up at the ready, back behind the shoulder, flat across the ball, over the other shoulder
  const AIM = [[0, [0.1, 0.55, 0.83]], [0.4, [-0.3, 0.6, -0.75]], [0.6, [-0.75, 0.2, 0.62]], [1, [0.35, 0.55, -0.75]]];
  const UP = new THREE.Vector3(0, 1, 0);
  const at = (K2, x, out) => { let j = 0; while (j < K2.length - 2 && x > K2[j + 1][0]) j++; const A0 = K2[j], B0 = K2[j + 1], e = Math.min(1, Math.max(0, (x - A0[0]) / (B0[0] - A0[0]))), f = e * e * (3 - 2 * e); return out.set(lerp(A0[1][0], B0[1][0], f), lerp(A0[1][1], B0[1][1], f), lerp(A0[1][2], B0[1][2], f)); };
  return {
    group: g,
    height: (rig.dims?.height || 1.76),
    refreshKit(nextKit) {
      const k = nextKit || kitFor(team);
      if (rig.real && Array.isArray(rig.mesh.material)) { const i = rig.mesh.material.findIndex((m) => m.name?.startsWith('people:kit')); if (i >= 0) rig.mesh.material[i] = kitMaterialFor({ kit: k, name: player?.name || '', num }, 'tee'); }
      frontMat.map = makePatchTex(k, false); frontMat.needsUpdate = true;
      backMat.map = makePatchTex(k, true); backMat.needsUpdate = true;
    },
    update(t, mode, ball) {
      const dt = lastT === null ? 1 / 60 : Math.min(0.1, Math.max(1e-3, t - lastT)); lastT = t;
      // how the figure moved this frame, turned into its own frame (the group carries the yaw)
      const p = g.position, yaw = g.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
      const wx = (p.x - last.x) / dt, wz = (p.z - last.z) / dt; last.copy(p);
      vel.set(wx * c - wz * s, 0, wx * s + wz * c); if (vel.lengthSq() > 100) vel.set(0, 0, 0);
      anim.update(dt, { vel, grounded: true, ground: () => 0 });
      const k = (rig.dims?.height ?? 1.8) / 1.8, sp = Math.hypot(vel.x, vel.z);
      // the ready crouch between shuffles: knees flexed, weight on the balls of the feet
      if (sp < 0.3 && b.thighL) { const cr = 0.3; b.thighL.rotation.x = b.thighR.rotation.x = -cr; b.shinL.rotation.x = b.shinR.rotation.x = cr * 1.6; if (b.footL) b.footL.rotation.x = b.footR.rotation.x = -cr * 0.6; if (b.hips) b.hips.position.y = (rig.dims?.hipY ?? 0.92) - 0.03; }
      if (b.spine) b.spine.rotation.x += 0.12;
      const ease = (v, to, rate) => v.lerp(to, Math.min(1, dt * rate));
      if (mode === 'cheer') {   // both arms up, the racket held high, a little hop in it
        const hop = Math.abs(Math.sin(t * 6)) * 0.03;
        ease(hand, want.set(-0.2, (2.0 + hop) * k, 0.15), 9); reachTo(rig, 'R', hand.x, hand.y, hand.z); point(0, 1, 0.15, 9, dt);
        ease(off, want.set(0.26, (1.95 + hop) * k, 0.1), 9); reachTo(rig, 'L', off.x, off.y, off.z);
        swinging = false; w = 0; return;
      }
      // the stroke: drawn back as the ball comes down the court, through it as it meets the board (about a metre out in
      // front), finished as it goes back up the court; then the racket comes back to the ready position for the next one
      if (ball && mode === 'play') {
        rel.copy(ball).sub(p); const fwd = rel.x * s + rel.z * c, side = rel.x * c - rel.z * s;
        const coming = fwd < prevD - 1e-4; prevD = fwd;
        if (coming) {
          if (fwd > 4.6) { if (!swinging) fore = side < 0; }
          else { swinging = true; w = Math.max(w, fwd > 1.6 ? 0.4 * (4.6 - fwd) / 3 : 0.4 + 0.2 * Math.min(1, (1.6 - fwd) / 0.65)); }
        } else if (swinging) { w = Math.min(1, w + dt * 2.4); if (w >= 1) swinging = false; }
      } else { swinging = false; prevD = 99; }
      if (swinging) { at(STROKE, w, want); if (!fore) want.x = -want.x * 0.9; } else { w = 0; want.set(-0.16, 1.0, 0.36); }
      want.y *= k; if (!placed) { hand.copy(want); placed = true; }
      ease(hand, want, swinging ? 16 : 5); reachTo(rig, 'R', hand.x, hand.y, hand.z);
      if (swinging) { at(AIM, w, want); if (!fore) want.x = -want.x; point(want.x, want.y, want.z, 16, dt); } else point(0.1, 0.55, 0.83, 5, dt);
      // the other hand: on the racket's throat at the ready (where the throat really is, from the racket itself), and out
      // for balance through the stroke
      if (!swinging || w < 0.12) { gear.updateMatrixWorld(true); gear.localToWorld(_t.set(0, 0.22, 0)); rig.mesh.updateMatrixWorld(true); rig.mesh.worldToLocal(_t); want.copy(_t); }
      else want.set(fore ? 0.34 : -0.2, 1.12 * k, fore ? 0.28 : 0.1);
      ease(off, want, 10); reachTo(rig, 'L', off.x, off.y, off.z);
      const coil = (w < 0.4 ? -w / 0.4 : w < 0.6 ? -1 + (w - 0.4) * 5 : (w - 0.6) * 1.6) * 0.45 * (fore ? 1 : -1);
      if (b.chest) b.chest.rotation.y += coil; if (b.spine) b.spine.rotation.y += coil * 0.5;
      if (b.head) b.head.rotation.y -= coil * 0.8;
    },
  };
}
