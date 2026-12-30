// JAP-84: realistic studio portraits for every framed portrait and photo in the world.
//
// The flat 2D canvas sketches that used to fill the gilt frames (the Capitol's portraits, the blank framed canvases in
// the homes, shops and halls, the Academy gallery portraits, the Commanders-in-Chief portraits in the Military College,
// the framed oils in the tiered homes) are replaced by photographic stills of the real 3D citizens, shot the way the
// television shows them: the same buildCharacter figure the world draws (with the realistic MakeHuman face once it has
// loaded), lit in a small studio with a warm key, a soft fill and a rim light, against a velvety backdrop, finished
// with a soft vignette and a fine film grain.
//
// Nothing here is saved: every texture is rendered at run time and cached in memory by subject + look + backdrop, so
// saves never grow. Captures are staggered (a couple per frame at most, and only for frames near the camera), and a
// portrait is re-shot when its sitter, their dress or rank, or the realistic faces change.
import * as THREE from 'three';
import { buildCharacter, randomLook } from '../actors/rig.js';
import { Animator } from '../actors/anim.js';
import { HUMAN, whenHuman } from '../actors/human.js';

const LATER = { later: true };   // shoot() asks to be called again once the sitter's textures have loaded
const W = 384, H = 512;            // portrait still size (3:4), crisp at arm's length
const MAX_CACHE = 96;              // textures kept in memory; the least recently shown go first
const SLOTS = [];                  // framed canvases recorded by the Builder as the world is laid
let UID = 1;

// called from Builder.instance: remember every framed canvas that is placed
export function noteInstance(key, matKey, x, y, z, ry, sx, sy, sz) {
  if (key !== 'canvas') return;
  // JAP-114: keep the depth scale (sz); without it the overlay offset was NaN and the framed canvases in the homes,
  // shops, town houses and the Sovereign's bedroom never showed their portrait
  SLOTS.push({ x, y, z, ry, sx: sx || 1, sy: sy || 1, sz: sz || 1, mat: matKey });
}

// ------------------------------------------------------------------ who hangs where
const hashStr = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

function people(G) { return (G.seed?.people || []).filter((p) => p && p.look && p.kind !== 'envoy' && p.name); }
function personById(G, id) { return id == null ? null : (G.seed?.people || []).find((p) => p.id === id) || null; }
function personByName(G, n) { return n ? (G.seed?.people || []).find((p) => p.name === n) || null : null; }

// the head of state as they are now: you, when you hold the chair; otherwise whoever the register says holds it
// your own photograph for your portraits: chosen in Settings, kept in this browser's storage only
export const MYPHOTO = { img: null };
export function loadMyPhoto() {
  try { const d = localStorage.getItem('onu.myPortrait'); if (!d) { MYPHOTO.img = null; return; } const im = new Image(); im.src = d; MYPHOTO.img = im; } catch (e) { MYPHOTO.img = null; }
}
if (typeof window !== 'undefined') loadMyPhoto();
export function headOfState(G) {
  const s = G.career?.s;
  if (!s) return null;
  if (s.office === 'sov' || G.isHead) {
    const look = G.dressNow ? G.dressNow(s.look?.length ? s.look : G.seed?.you?.look) : (s.look || G.seed?.you?.look);
    return look ? { id: 'you', name: G.seed?.you?.name || 'You', look, tie: G.dressTie ? G.dressTie() : (s.tie ?? 0x6b3fa0) } : null;
  }
  let h = null; try { const R = G.career.s.reg?.pres; if (R) for (let i = R.holders.length - 1; i >= 0; i--) if (R.holders[i].t == null) { h = R.holders[i]; break; } } catch (e) { }
  const p = personById(G, h?.i) || personByName(G, h?.n || s.headName);
  if (p?.look) return { id: 'p' + p.id, name: p.name, look: p.look, tie: 0x2a2d33 };
  const nm = h?.n || s.headName || 'head';
  return { id: 'n' + nm, name: nm, look: randomLook(hashStr('head:' + nm)), tie: 0x2a2d33 };
}
export function playerSubject(G) {
  const s = G.career?.s; if (!s) return null;
  const look = G.dressNow ? G.dressNow(s.look?.length ? s.look : G.seed?.you?.look) : (s.look || G.seed?.you?.look);
  return look ? { id: 'you', name: G.seed?.you?.name || 'You', look, tie: G.dressTie ? G.dressTie() : (s.tie ?? 0x6b3fa0) } : null;
}
function pick(G, list, k) { if (!list.length) return null; const p = list[((k % list.length) + list.length) % list.length]; return { id: 'p' + p.id, name: p.name, look: p.look, tie: 0x2a2d33 }; }

// JAP-114: the office a frame's room gives it. A portrait hung in the head of state's own rooms (the Sovereign's Office,
// the Executive Wing, the staff room, the Cabinet Room, the Situation Room, the Sovereign's bedroom and residence) shows
// the head of state of the day; one in the player's own home shows the player.
function officeRole(room) {
  const r = String(room || '');
  if (/^(sov|exec|office|pres|anteroom|cabinet|sitroom|staff)/i.test(r) || /:exec\b|exec:/i.test(r)) return 'head';
  return null;
}

// the sitter for a frame, from where it hangs and its place in the row
function subjectFor(G, slot) {
  const all = people(G), k = slot.k | 0;
  const members = all.filter((p) => p.kind === 'member'), sens = all.filter((p) => p.room === 'senate');
  const brass = all.filter((p) => /Commandant|Professor|General|Admiral|Commodore|Superintendent|Dean|Instructor/i.test(p.role || ''));
  switch (slot.role) {
    // a photograph that names its own sitter (the chain of command's boards, game/chaincommand.js)
    case 'sitter': { const fn = slot.src?.userData?.sitter; return typeof fn === 'function' ? fn(G) : null; }
    // JAP-114: every portrait of the head of state shows the head of state of the day (it used to be only the first one
    // scanned in the whole world; the others fell back to a random member)
    case 'head': return headOfState(G) || pick(G, members.length ? members : all, k * 7 + 3);
    // JAP-114: the pictures on the walls of the player's own home are the player's own likeness, in the dress worn now
    case 'player': return playerSubject(G) || pick(G, all, k * 5 + 1);
    case 'senate': return pick(G, sens.length ? sens : (members.length ? members : all), k);
    case 'academy': {
      if (brass.length > 1) return pick(G, brass, k);
      // JAP-84 polish: the Academy gallery fallback is spread across distinct citizens of the world roster
      const cit = (G.seed?.npcs || []).filter((c) => c && c.name && Array.isArray(c.look) && !c.child);
      if (cit.length > 1) { const c = cit[(hashStr('academy:' + k) + k * 7919) % cit.length]; return { id: 'c' + (c.id || c.name), name: c.name, look: c.look, tie: 0x2a2d33 }; }
      return pick(G, brass.length ? brass : all, k * 7 + 1);
    }
    case 'civic': return k === 0 ? headOfState(G) : pick(G, all, k * 3 + 2);
    default: return pick(G, all, k);
  }
}

// ------------------------------------------------------------------ the studio
class Studio {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(24, W / H, 0.05, 30);
    this.rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    this.rt.texture.colorSpace = THREE.SRGBColorSpace;
    // the backdrop: a velvet curtain with a soft pool of light behind the head
    const bc = document.createElement('canvas'); bc.width = 256; bc.height = 320; const bx = bc.getContext('2d');
    this.backdropCanvas = bc; this.backdropCtx = bx;
    this.backdropTex = new THREE.CanvasTexture(bc); this.backdropTex.colorSpace = THREE.SRGBColorSpace;
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), new THREE.MeshBasicMaterial({ map: this.backdropTex, toneMapped: true }));
    this.backdrop.position.set(0, 2, -1.6); this.scene.add(this.backdrop);
    // three-point portrait lighting
    this.scene.add(new THREE.HemisphereLight(0xd8d2c8, 0x2a2420, 0.55));
    const key = new THREE.SpotLight(0xffe2c4, 55, 12, 0.62, 0.75, 1.4); key.position.set(-1.5, 2.9, 2.4); key.target.position.set(0, 1.5, 0); this.scene.add(key, key.target);
    const fill = new THREE.PointLight(0xd6e2ff, 9, 10, 1.6); fill.position.set(1.7, 1.7, 2.2); this.scene.add(fill);
    const rim = new THREE.SpotLight(0xfff1dc, 70, 10, 0.7, 0.8, 1.5); rim.position.set(1.3, 3.1, -1.0); rim.target.position.set(0, 1.6, 0); this.scene.add(rim, rim.target);
    this.buf = new Uint8Array(W * H * 4);
    this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H;
    this.painted = '';
  }
  paintBackdrop(kind) {
    if (this.painted === kind) return; this.painted = kind;
    const x = this.backdropCtx, w = 256, h = 320;
    const pal = kind === 'capitol' ? ['#4a3b2c', '#1a130d'] : kind === 'academy' ? ['#2e3548', '#0e1119'] : kind === 'home' ? ['#3d3a30', '#15140f'] : ['#3a2a2e', '#120d0f'];
    const g = x.createRadialGradient(w * 0.5, h * 0.36, 8, w * 0.5, h * 0.45, h * 0.62); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // velvet folds
    for (let i = 0; i < 14; i++) { const fx = (i + 0.5) * w / 14; const fg = x.createLinearGradient(fx - 9, 0, fx + 9, 0); fg.addColorStop(0, 'rgba(0,0,0,.16)'); fg.addColorStop(0.5, 'rgba(255,240,220,.05)'); fg.addColorStop(1, 'rgba(0,0,0,.16)'); x.fillStyle = fg; x.fillRect(fx - 9, 0, 18, h); }
    this.backdropTex.needsUpdate = true;
  }
  // shoot one sitter; returns a finished THREE.CanvasTexture or null
  shoot(subj, backdrop) {
    // your own photograph, if you chose one in Settings: it stays on this device and is never sent anywhere
    if (subj?.id === 'you' && MYPHOTO.img?.complete && MYPHOTO.img.naturalWidth) {
      const x = this.out.getContext('2d'), im = MYPHOTO.img, ar = W / H, iar = im.naturalWidth / im.naturalHeight;
      let sw = im.naturalWidth, sh = im.naturalHeight, sx = 0, sy = 0;
      if (iar > ar) { sw = sh * ar; sx = (im.naturalWidth - sw) / 2; } else { sh = sw / ar; sy = (im.naturalHeight - sh) * 0.3; }
      x.drawImage(im, sx, sy, sw, sh, 0, 0, W, H);
      const t = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(this.out, 0, 0); return c; })()); t.colorSpace = THREE.SRGBColorSpace; return t;
    }
    const r = this.r; if (!r || !subj?.look) return null;
    let rig = null;
    const prevRT = r.getRenderTarget(), prevAuto = r.autoClear;
    try {
      this.paintBackdrop(backdrop);
      rig = buildCharacter(subj.look, { detail: 0, real: true, seed: typeof subj.id === 'number' ? subj.id : hashStr(subj.id) % 100000, tie: subj.tie ?? 0x2a2d33 });
      // the realistic figure's cloth and hair textures load on their own time, starting as a 1-pixel stand-in (white
      // cloth, invisible hair): shooting before they arrive gives a bald sitter in white, so wait and shoot again later
      if (rig.real) {
        const mats = Array.isArray(rig.mesh.material) ? rig.mesh.material : [rig.mesh.material];
        const waiting = mats.some((m) => { const im = m?.map?.image; return im && im.width === 1 && im.height === 1 && !(im instanceof HTMLImageElement); });
        if (waiting) { this.waitN = (this.waitN || 0) + 1; if (this.waitN < 400) { try { rig.mesh.geometry?.dispose?.(); rig.skel?.dispose?.(); } catch (e) { } return LATER; } }
      }
      this.scene.add(rig.mesh);
      try { const anim = new Animator(rig, { gait: 0.5, seed: 3 }); const ctx = { vel: new THREE.Vector3(), grounded: true, ground: () => 0 }; for (let i = 0; i < 24; i++) anim.update(1 / 30, ctx); } catch (e) { }
      rig.mesh.rotation.y = 0.16; rig.mesh.updateMatrixWorld(true);
      const d = rig.dims || {}, headTop = d.headTop || 1.78, eyeY = d.eyeY || 1.66;
      // head-and-shoulders framing: from just above the crown down to the upper chest
      const top = headTop + 0.11, span = 0.80, mid = top - span / 2;
      const dist = (span / 2) / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
      this.cam.position.set(0, mid + 0.02, dist); this.cam.lookAt(0, mid - 0.01, 0); this.cam.updateMatrixWorld(true);
      void eyeY;
      r.setRenderTarget(this.rt); r.autoClear = true;
      r.clear(); r.render(this.scene, this.cam);
      r.readRenderTargetPixels(this.rt, 0, 0, W, H, this.buf);
    } catch (e) { console.warn('portrait studio', e); rig && this.scene.remove(rig.mesh); return null; }
    finally { r.setRenderTarget(prevRT); r.autoClear = prevAuto; }
    this.scene.remove(rig.mesh);
    try { rig.mesh.geometry?.dispose?.(); rig.skel?.dispose?.(); } catch (e) { }
    return this.finish();
  }
  // flip the read-back (GL reads bottom-up), then the photographic finish: gentle contrast, warm tone, vignette, grain
  finish() {
    const c = this.out, x = c.getContext('2d'), img = x.createImageData(W, H), b = this.buf, o = img.data;
    for (let y = 0; y < H; y++) {
      const sy = H - 1 - y;
      for (let xx = 0; xx < W; xx++) {
        const si = (sy * W + xx) * 4, di = (y * W + xx) * 4;
        o[di] = b[si]; o[di + 1] = b[si + 1]; o[di + 2] = b[si + 2]; o[di + 3] = 255;
      }
    }
    // is the frame empty (nothing drawn)? then keep the old picture
    let lit = 0; for (let i = 0; i < o.length; i += 4 * 97) lit += o[i] + o[i + 1] + o[i + 2];
    x.putImageData(img, 0, 0);
    const im = x.getImageData(0, 0, W, H), p = im.data;
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
      const i = (y * W + xx) * 4;
      const nx = (xx / W - 0.5) * 2, ny = (y / H - 0.46) * 2, v = Math.min(1, Math.max(0, (nx * nx * 0.75 + ny * ny * 0.55 - 0.25) / 0.9));
      const vig = 1 - 0.42 * v * v;
      const g = (Math.random() - 0.5) * 7;
      for (let ch = 0; ch < 3; ch++) {
        let val = p[i + ch] / 255;
        val = (val - 0.5) * 1.07 + 0.5;                      // a touch more contrast
        if (ch === 0) val *= 1.025; else if (ch === 2) val *= 0.975;   // warm print tone
        p[i + ch] = Math.max(0, Math.min(255, val * 255 * vig + g));
      }
    }
    x.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    t.userData.empty = lit < 40;
    // the canvas is reused for the next shot, so keep this still's own copy of the pixels
    const copy = document.createElement('canvas'); copy.width = W; copy.height = H; copy.getContext('2d').drawImage(c, 0, 0);
    t.image = copy;
    return t;
  }
  dispose() { this.rt.dispose(); this.backdropTex.dispose(); }
}

// ------------------------------------------------------------------ the frames in the world
const isCanvasTex = (t) => t && t.isCanvasTexture && t.image && t.image.width;
function frameRole(x, y, z, G) {
  const room = G.B?.roomAt?.(x, y, z)?.key || '';
  if (officeRole(room)) return 'head';
  if (/^sov|exec|office|pres/i.test(room)) return 'head';
  if (/senate/i.test(room)) return 'senate';
  if (/home/i.test(room) || (x > 215 && x < 250 && z < -15 && z > -45)) return 'player';
  if (/college|academy|naval|command/i.test(room) || z < -20 && x > 150) return 'academy';
  return 'gallery';
}

export function startPortraits(G) {
  if (G.portraits) return G.portraits;
  const scene = G.scene, renderer = G.R?.r;
  if (!scene || !renderer) return null;
  const group = new THREE.Group(); group.name = 'realisticPortraits'; scene.add(group);
  const frames = [];           // { mesh|material target, slot }
  const cache = new Map();     // key -> { tex, used }
  const queue = [];
  let studio = null, humanGen = HUMAN.ready ? 1 : 0, scanT = 0, lastCareer = null, k = 0;
  whenHuman(() => { humanGen++; for (const f of frames) f.key = null; });

  const overlayMat = () => new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.0 });

  // a plane laid just in front of a framed canvas
  function overlay(x, y, z, ry, w, h, srcVisible) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), overlayMat());
    m.position.set(x, y, z); m.rotation.y = ry; m.visible = false; m.userData.portraitOverlay = true; m.userData.src = srcVisible || null;
    m.renderOrder = 1; m.castShadow = false; m.receiveShadow = false;   // JAP-114: wall pictures stay out of the shadow pass
    group.add(m); return m;
  }

  const seen = new WeakSet();
  // the four portrait cells of the mess-hall atlas: merged quads, read back from the geometry, the wider centre cell (the
  // College arms) skipped. The wall faces +x.
  function atlasPortraitCells(mesh) {
    const out = [];
    try {
      mesh.updateWorldMatrix(true, false);
      const pos = mesh.geometry?.attributes?.position; if (!pos) return out;
      const idx = mesh.geometry.index, count = idx ? idx.count : pos.count, v = new THREE.Vector3();
      for (let i = 0; i + 5 < count + 1 && i + 6 <= count; i += 6) {
        const box = new THREE.Box3();
        for (let j = 0; j < 6; j++) { const vi = idx ? idx.getX(i + j) : i + j; v.fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld); box.expandByPoint(v); }
        const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const w = Math.max(size.x, size.z), h = size.y;
        if (w > 1.0 || w < 0.5 || h < 0.6) continue;          // the arms (1.15 wide) and anything else
        out.push({ x: c.x + 0.008, y: c.y, z: c.z, w: w * 0.98, h: h * 0.98 });
      }
    } catch (e) { console.warn('portrait atlas', e); }
    return out;
  }
  function inScene(o) { let p = o; while (p) { if (p === scene) return true; p = p.parent; } return false; }
  function scan() {
    // JAP-114: a tiered home rebuilt (a move, a load) drops its old group; forget its portraits so nothing stale is kept
    for (let i = frames.length - 1; i >= 0; i--) { const f = frames[i]; if (f.home && (f.home !== G._homeTierGroup || !inScene(f.home))) frames.splice(i, 1); }
    // 1. framed canvases recorded by the Builder (homes, shops, halls, parish, town houses, the Sovereign's bedroom)
    if (!scan.slotsDone && SLOTS.length) {
      scan.slotsDone = true;
      const per = new Map();
      for (const s of SLOTS) {
        const role = frameRole(s.x, s.y, s.z, G);
        const n = per.get(role) || 0; per.set(role, n + 1);
        const fx = Math.sin(s.ry), fz = Math.cos(s.ry), sz = Number.isFinite(s.sz) ? s.sz : 1;   // JAP-114
        const m = overlay(s.x + fx * 0.024 * sz, s.y, s.z + fz * 0.024 * sz, s.ry, 1.14 * s.sx, 1.6 * s.sy, null);
        frames.push({ m, role, k: n, rk: n, back: role === 'player' ? 'home' : role === 'academy' ? 'academy' : 'capitol', key: null });
      }
    }
    // 2. painted portrait planes: the Capitol, the Academy galleries, the Military College offices
    scene.traverse((o) => {
      if (!o.isMesh || o.userData.portraitOverlay || seen.has(o)) return;
      const img = o.material?.map?.image;
      if (!isCanvasTex(o.material?.map)) return;
      if (o.userData.chainPhoto) {   // the chain of command: taken up once it has been told who sits for it
        if (typeof o.userData.sitter !== 'function') return;
        seen.add(o); frames.push({ mat: o.material, src: o, role: 'sitter', k: k++, back: o.userData.back || 'academy', key: null, old: o.material.map }); return;
      }
      const w = img.width, h = img.height;
      let role = null, back = 'capitol';
      if (w === 128 && h === 180) { role = frameRole(o.position.x, o.position.y, o.position.z, G); if (role === 'gallery') role = 'head'; }
      else if (w === 384 && h === 512 && o.geometry?.type === 'PlaneGeometry' && !o.userData.jap84) { role = 'academy'; back = 'academy'; }
      else if (w === 512 && h === 700) { role = 'head'; }
      else if (w === 160 && h === 210) { role = 'academy'; back = 'academy'; }   // the past commandants down the College hall's west wall
      if (!role) return;
      // 384x512 is also our own finished still: skip those
      if (o.material.map.userData?.portraitStill) return;
      seen.add(o);
      const kk = k++;
      // JAP-114: a portrait in the head of state's own rooms always shows the head of state (two in three used to be
      // turned into gallery portraits of random members); a portrait in the player's home shows the player
      const inOffice = role === 'head' && officeRole(G.B?.roomAt?.(o.position.x, o.position.y, o.position.z)?.key);
      let rl = w === 128 && h === 180 && kk % 3 && !inOffice ? 'gallery' : role;
      if (w === 128 && h === 180 && rl === 'gallery' && frameRole(o.position.x, o.position.y, o.position.z, G) === 'player') rl = 'player';
      frames.push({ mat: o.material, src: o, role: rl, k: kk, back, key: null, old: o.material.map });
    });
    // 2b. JAP-114: the crude painted past-commandant portraits (160x210) on the Military College classroom wall
    scene.traverse((o) => {
      if (!o.isMesh || o.userData.portraitOverlay || seen.has(o) || o.geometry?.type !== 'PlaneGeometry') return;
      const img = o.material?.map?.image;
      if (!isCanvasTex(o.material?.map) || img.width !== 160 || img.height !== 210 || o.material.map.userData?.portraitStill) return;
      seen.add(o);
      frames.push({ mat: o.material, src: o, role: 'academy', k: k++, back: 'academy', key: null, old: o.material.map });
    });
    // 2c. JAP-114: the past-commandant oils behind the high table in the College mess, painted into one atlas with the
    // College arms. Each portrait cell gets its own studio portrait laid just in front; the arms stay as they are.
    scene.traverse((o) => {
      if (!o.isMesh || seen.has(o) || o.userData.portraitOverlay) return;
      const img = o.material?.map?.image;
      if (!img || img.width !== 1280 || img.height !== 320 || o.material.map.userData?.portraitStill) return;
      seen.add(o);
      for (const q of atlasPortraitCells(o)) {
        const m = overlay(q.x, q.y, q.z, Math.PI / 2, q.w, q.h, null);
        frames.push({ m, role: 'academy', k: k++, back: 'academy', key: null, atlas: o });
      }
    });
    // 3. the framed oils in the tiered homes
    const hg = G._homeTierGroup;
    if (hg && !seen.has(hg)) {
      seen.add(hg); let n = 0;
      hg.traverse((o) => {
        if (!o.isMesh || o.geometry?.type !== 'PlaneGeometry') return;
        const img = o.material?.map?.image; if (!img || img.width !== 128 || img.height !== 160) return;
        frames.push({ mat: o.material, src: o, role: 'player', k: n++, back: 'home', key: null, old: o.material.map, home: hg });
      });
    }
    // 4. civic interiors: framed panels of plain 'paint' on the side walls (built when first entered)
    scene.traverse((o) => {
      if (!o.isMesh || seen.has(o) || o.userData.portraitOverlay) return;
    });
  }

  function wantKey(f) {
    const subj = subjectFor(G, f); if (!subj) return null;
    f.subj = subj;
    const lk = Array.isArray(subj.look) ? subj.look.join(',') : JSON.stringify(subj.look);
    return subj.id + '|' + hashStr(lk) + '|' + f.back + '|' + humanGen;
  }

  function apply(f, tex) {
    tex.userData.portraitStill = true;
    if (f.m) { f.m.material.map = tex; f.m.material.needsUpdate = true; f.m.userData.ready = true; }
    else if (f.mat) { f.mat.map = tex; f.mat.needsUpdate = true; }
  }

  function update(dt) {
    scanT -= dt;
    if (scanT <= 0 || lastCareer !== G.career?.s) { scanT = 2.0; lastCareer = G.career?.s; try { scan(); } catch (e) { console.warn('portraits scan', e); } }
    if (!frames.length) return;
    const cam = G.camera.position;
    let budget = 1;
    // queue: frames whose wanted key differs from what they show, nearest first
    const near = [];
    for (const f of frames) {
      const key = wantKey(f); if (!key) continue;
      if (f.key === key) continue;
      const hit = cache.get(key);
      if (hit) { apply(f, hit.tex); f.key = key; hit.used = performance.now(); continue; }
      const p = f.m ? f.m.position : (f.src?.getWorldPosition(_wp) || _wp.set(0, 0, 0));
      const d = p.distanceTo(cam);
      if (d < 70) near.push([d, f, key]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, f, key] of near) {
      if (budget <= 0) break;
      // another frame may already have queued the same sitter this pass
      const again = cache.get(key); if (again) { apply(f, again.tex); f.key = key; continue; }
      studio ||= new Studio(renderer);
      const tex = studio.shoot(f.subj, f.back);
      budget--;
      if (tex === LATER) continue;   // try again on a later frame
      if (!tex) { f.key = key; continue; }
      if (tex.userData.empty) { tex.dispose(); f.key = key; continue; }
      cache.set(key, { tex, used: performance.now() });
      apply(f, tex); f.key = key;
    }
    if (cache.size > MAX_CACHE) {
      const live = new Set(frames.map((f) => f.key));
      const old = [...cache.entries()].filter(([kk]) => !live.has(kk)).sort((a, b) => a[1].used - b[1].used);
      while (cache.size > MAX_CACHE && old.length) { const [kk, v] = old.shift(); cache.delete(kk); v.tex.dispose(); }
    }
    // overlays follow the visibility of the world around them (indoors hidden from outside, rooms culled)
    for (const f of frames) if (f.m) f.m.visible = !!f.m.userData.ready && worldVisible(f.m);
  }
  const _wp = new THREE.Vector3();
  const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4();
  function worldVisible(m) {
    const Z = G.zones; if (!Z) return true;
    const r = G.B?.roomAt?.(m.position.x, m.position.y, m.position.z);
    if (r && r.indoor !== false && Math.abs(m.position.x) < 60 && Math.abs(m.position.z) < 70 && m.position.y > -3) return Z.showIn !== false;
    return true;
  }
  void _fr; void _pm; void queue;

  const api = { update, frames, cache, group, rescan: () => { scanT = 0; },
    refresh: () => { for (const k of [...cache.keys()]) if (String(k).includes('you')) cache.delete(k); for (const f of frames || []) if (f.key && String(f.key).includes('you')) f.key = null; scanT = 0; } };
  G.portraits = api;
  return api;
}
