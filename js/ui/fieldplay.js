// Take the field: the player joins the battle on foot, as one soldier of their own nation's army, on the same battlefield
// the simulation fights over (js/game/realtimewar.js, drawn by js/ui/battlefield3d.js). Nothing is staged for the
// player: they are placed with the nearest formation of their side, the enemy formations fire on whoever stands in their
// range (the player too), and every man the player hits is a casualty of that formation in the simulation, with the
// same loss of nerve as any other. Cover is crouching; a wound ends the day in the field. Deeds go on the service record.
//
// Keys: WASD move, Shift run, C crouch, mouse drag look, click or Space fire, R reload, Esc leave the field.
// Controller: left stick move, right stick look, RT fire, LB crouch, X reload, B leave.
import * as THREE from 'three';
import { replaceGroupWithMilitaryModel } from '../world/military_models.js';
import { soldierHit, armyOrder, armyUnitOrder, ARMY_ORDERS } from '../game/realtimewar.js';
import { RANKS, fieldCommandRole } from '../game/military.js';
import { buildCharacter } from '../actors/rig.js';
import { Animator } from '../actors/anim.js';
import { createCombatFX } from '../game/combatfx.js';   // MARS: AAA combat feel
import { createCoverState, toggleSnapCover, stepCoverPeek, coverExposureFactor } from '../game/infantrytactics.js';   // MARS: cover & peek

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const RIFLE = { name: 'M4 carbine', range: 500, mag: 30, reload: 2.4, rof: 0.09, v: 910, auto: true };   // metres; rounds; seconds; seconds between shots; muzzle m/s   // metres; rounds; seconds; seconds between shots
const LOCAL_ORDERS = [['advance', 'Advance'], ['hold', 'Hold position'], ['flankN', 'Flank north'], ['flankS', 'Flank south']];

export function takeField(G, view, getSim, opts = {}) {
  const sim0 = getSim(); if (!sim0 || sim0.kind !== 'army') return { ok: false, why: 'Only the army battlefield can be taken on foot.' };
  const ours = sim0.a === 'us' ? 0 : sim0.b === 'us' ? 1 : -1;
  if (ours < 0) return { ok: false, why: 'This battle is between two other nations; our soldiers have no place in it.' };
  const s = G.career?.s || {};
  // join the nearest living infantry formation of our side (or any formation, if the infantry is gone)
  const mine = sim0.units.filter((u) => u.side === ours && u.state !== 'destroyed' && u.t !== 'air');
  // you join your division where it stands: the infantry formation of ours nearest the enemy (the line itself), not a rear post
  const foes0 = sim0.units.filter((u) => u.side !== ours && u.state !== 'destroyed' && u.t !== 'air');
  const dFoe = (u) => foes0.length ? Math.min(...foes0.map((f) => Math.hypot(f.x - u.x, f.y - u.y))) : 0;
  const home = mine.filter((u) => u.t === 'inf').sort((a, b) => dFoe(a) - dFoe(b))[0] || mine[0];
  if (!home) return { ok: false, why: 'Our army has no formation left on the field to join.' };
  // rank gates authority: generals command the army; field officers, junior officers and senior NCOs command locally.
  const m = s.military?.you, isHead = s.office === 'sov' || !!G.isHead;
  const armyRecord = m?.svc === 'army' ? m : null;
  const grade = armyRecord ? Math.max(1, armyRecord.g | 0) : 0, rankName = armyRecord ? (RANKS[armyRecord.track]?.army?.[grade - 1] || '') : '';
  const role = fieldCommandRole(armyRecord, isHead);
  const title = isHead ? 'Commander-in-Chief' : rankName || (armyRecord ? 'Private' : 'Volunteer');
  const commands = role === 'chief' || role === 'general';
  const localOrders = role === 'field' ? LOCAL_ORDERS : role === 'leader' ? LOCAL_ORDERS.slice(0, 2) : [];
  const pistol = false /* everyone in the field carries the carbine, commanders included: a visible weapon and every stance */, rally = role !== 'rifle';
  const GUN = pistol ? { name: 'Pistol', range: 60, mag: 15, reload: 1.8, rof: 0.25, v: 360 } : RIFLE;
  // if the line has not closed yet, go forward to it: along the way toward the nearest enemy, to just beyond rifle range
  const foe = foes0.slice().sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y))[0];
  let sx = home.x, sz = home.y;
  // in the front rank of your own division, among its men: a step or two toward the enemy from its middle, never out
  // ahead of the line on your own
  if (foe) { const fx = foe.x, fz = foe.y, d = Math.hypot(fx - sx, fz - sz) || 1, step = commands ? -25 /* the commander stands just behind his own line, where he can see it */ : Math.min(12, Math.max(0, d - 120)); sx += (fx - sx) / d * step; sz += (fz - sz) / d * step; }
  const P = { x: sx, z: sz, vx: 0, vz: 0, yaw: ours ? -Math.PI / 2 : Math.PI / 2, pitch: 0.06, hp: 100, crouch: false, fp: true, ads: false, sprint: false, role, title, rallyT: 0, zoom: false, mag: GUN.mag, reloadT: 0, coolT: 0,
    shots: 0, hits: 0, kills: [], unit: home, t0: sim0.t, wounded: false, done: false };
  // coming back to the same battle puts you where you left it, with what you had left
  { const R = sim0._fieldAt; if (R?.coordinateScale === 1 && R.side === ours && mine.some((u) => Math.hypot(u.x - R.x, u.y - R.z) < 80)) { P.x = R.x; P.z = R.z; P.yaw = R.yaw; P.hp = R.hp; P.mag = R.mag; P.shots = R.shots; P.hits = R.hits; P.kills = R.kills || P.kills; } }
  const name = (title ? title + ' ' : '') + (G.seed?.you?.name || s.name || G.player?.name || 'an officer of ours');

  // the body: a soldier in field grey-green with a rifle, seen over the shoulder
  const body = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x4c5537, roughness: 0.9 }), skin = new THREE.MeshStandardMaterial({ color: 0xc89a7a, roughness: 0.7 }), wood = new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: 0x2a2d30, metalness: 0.6, roughness: 0.4 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 4, 10), cloth); torso.position.y = 1.15; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), skin); head.position.y = 1.62; body.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), cloth); helm.position.y = 1.65; body.add(helm);
  for (const sx of [-0.1, 0.1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.6, 4, 8), cloth); leg.position.set(sx, 0.45, 0); body.add(leg); }
  const rifle = new THREE.Group(); const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.75), wood); rifle.add(stock); const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6), steel); barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.6; rifle.add(barrel);
  rifle.position.set(0.16, 1.32, 0.3); body.add(rifle);
  replaceGroupWithMilitaryModel(rifle, 'rifle', { position: [0, -0.04, 0.25] });
  body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  view.scene.add(body);
  // a real soldier: the same figure, uniform and animations as every man of your nation on the field; the simple
  // body above is only the stand-in until the battlefield's people are ready (and on Low quality)
  const crowd = view.world?.crowdOK ? view.world.crowd : null;
  // you are yourself on the field: your own body, face and dress, the same model as in the rest of the world
  let myFig = null;
  try {
    const look0 = G.career?.s?.look?.length ? G.career.s.look : G.seed?.you?.look;
    if (look0 && !crowd) { const rig = buildCharacter(G.dressNow ? G.dressNow(look0) : look0, { seed: 0, real: true, tie: G.dressTie?.() }); view.scene.add(rig.mesh); myFig = { rig, anim: new Animator(rig, { gait: 0.55, seed: 3 }), vel: new THREE.Vector3() }; 
      // the weapon: an M4 carbine (or a pistol for a commander) held at the shoulder
      const gm = (c, r = 0.55) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.35 });
      const blk = gm(0x1c1d1f), tan = gm(0x6f6248, 0.8), gun = new THREE.Group();
      const bx = (w, h, d, x, y, z, m = blk) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); gun.add(o); return o; };
      if (!pistol) {
        bx(0.05, 0.07, 0.30, 0, 0, 0.05);                 // receiver
        bx(0.055, 0.06, 0.22, 0, 0.005, 0.31, tan);       // handguard
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.20, 8), blk); br.rotation.x = Math.PI / 2; br.position.set(0, 0.01, 0.52); gun.add(br);
        bx(0.022, 0.03, 0.04, 0, 0.012, 0.63);            // flash hider
        bx(0.03, 0.11, 0.05, 0, -0.08, 0.10);             // magazine
        bx(0.035, 0.08, 0.04, 0, -0.06, -0.03);           // grip
        bx(0.045, 0.055, 0.20, 0, -0.01, -0.20, tan);     // stock
        bx(0.03, 0.04, 0.09, 0, 0.065, 0.07);             // optic
      } else { bx(0.03, 0.035, 0.18, 0, 0, 0.06); bx(0.028, 0.09, 0.035, 0, -0.05, -0.01); }
      replaceGroupWithMilitaryModel(gun, pistol ? 'pistol' : 'rifle', { position: pistol ? [0, 0.02, 0.04] : [0, -0.04, 0.17] });
      const ch = rig.bones?.chest; if (ch) { const g = new THREE.Group(); g.scale.setScalar(1 / (rig.dims?.sc ?? 1) > 0 ? 1 : 1); ch.add(g); g.add(gun); gun.position.set(-0.13, 0.14, 0.28); myFig.gun = gun; }
    }
  } catch (e) { console.warn('field: own figure', e); myFig = null; }
  // your rank, worn centre chest as the combat uniform carries it: stars, eagle, leaves, bars or chevrons, in thread
  const rankTab = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 80; const x = c.getContext('2d');
    x.fillStyle = '#6f6a52'; x.fillRect(0, 0, 64, 80); x.strokeStyle = '#4a4636'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, 61, 77);
    const t = String(title), ink = '#1e1d18';
    const star = (cx, cy, r) => { x.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.42 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); };
    x.fillStyle = ink;
    const stars = isHead ? 5 : /General of the Army/i.test(t) ? 5 : /^General|Admiral$/i.test(t) && !/Lieutenant|Major|Brigadier|Rear|Vice/i.test(t) ? 4 : /Lieutenant General|Vice Admiral/i.test(t) ? 3 : /Major General|Rear Admiral/i.test(t) ? 2 : /Brigadier|Commodore/i.test(t) ? 1 : 0;
    if (stars) { const r = stars > 3 ? 8 : 10, w = 64 / (stars + 0.5); for (let k = 0; k < stars; k++) star(w * (k + 0.75), stars > 3 && k % 2 ? 46 : 40, r); }
    else if (/Colonel/.test(t) && !/Lieutenant/.test(t) || /^Captain$/.test(t) && false) { x.beginPath(); x.moveTo(6, 28); x.quadraticCurveTo(20, 30, 28, 44); x.lineTo(32, 30); x.lineTo(36, 44); x.quadraticCurveTo(44, 30, 58, 28); x.lineTo(44, 50); x.lineTo(36, 50); x.lineTo(32, 64); x.lineTo(28, 50); x.lineTo(20, 50); x.closePath(); x.fill(); x.beginPath(); x.arc(32, 24, 5, 0, Math.PI * 2); x.fill(); }
    else if (/Lieutenant Colonel|Major|Commander/i.test(t)) { x.beginPath(); x.ellipse(32, 40, 13, 20, 0, 0, Math.PI * 2); x.fill(); }
    else if (/Captain/i.test(t)) { x.fillRect(14, 18, 12, 44); x.fillRect(38, 18, 12, 44); }
    else if (/Lieutenant|Ensign/i.test(t)) { x.fillRect(26, 16, 12, 48); }
    else if (/Sergeant Major/i.test(t)) { star(32, 52, 9); for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(10, 30 + k * 0 - k * 9 + 10); x.lineTo(32, 18 - k * 9 + 10); x.lineTo(54, 30 - k * 9 + 10); x.lineWidth = 5; x.strokeStyle = ink; x.stroke(); } }
    else { const ch = /Master|First Sergeant/i.test(t) ? 3 : /Staff/i.test(t) ? 3 : /Sergeant/i.test(t) ? 3 : /Corporal/i.test(t) ? 2 : /Private First|Specialist/i.test(t) ? 1 : /Private/i.test(t) ? 1 : 0;
      x.strokeStyle = ink; x.lineWidth = 6; for (let k = 0; k < ch; k++) { x.beginPath(); x.moveTo(8, 34 + k * 12); x.lineTo(32, 18 + k * 12); x.lineTo(56, 34 + k * 12); x.stroke(); }
      if (/Staff|Master|First/i.test(t)) { x.beginPath(); x.moveTo(10, 62); x.quadraticCurveTo(32, 76, 54, 62); x.stroke(); } }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.095), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    view.scene.add(m); return m;
  })();
  // in the field you wear what your men wear: the same uniform and kit, with your own skin, hair and height
  const me = !myFig && crowd ? crowd.add(ours, { kit: pistol ? 'officer' : 'rifle', seed: 4242, act: 'stand', look: G.career?.s?.look?.length ? G.career.s.look : G.seed?.you?.look }) : null;
  if (me) for (const o of body.children) o.visible = false;
  let meT = 0, lastX = 0, lastZ = 0, fireShow = 0;
  const flash = new THREE.PointLight(0xffc070, 0, 8); flash.position.set(0.16, 1.35, 1.0); body.add(flash);

  // the camera: close, over the right shoulder, looking where the soldier aims
  const cam = view.cam; view.freeCam?.();
  const prevCam = { dist: cam.dist, pitch: cam.pitch, fov: cam.fov, aimPitch: null };

  // the panel: who you are, your rifle, your hits, the formation you are with
  const hud = document.createElement('div'); hud.id = 'fieldhud';
  hud.style.cssText = 'position:absolute;left:12px;bottom:64px;z-index:30;background:rgba(10,12,8,.78);color:#e8e2cc;font:600 11.5px system-ui;padding:8px 11px;border-radius:6px;border-left:4px solid #8a9a4a;max-width:min(360px,60vw);pointer-events:none';
  const cross = document.createElement('div'); cross.style.cssText = 'position:absolute;left:50%;top:46%;width:18px;height:18px;margin:-9px;border:2px solid rgba(255,255,255,.75);border-radius:50%;z-index:30;pointer-events:none';
  const leave = document.createElement('button'); leave.className = 'btn small'; leave.textContent = 'Leave the field (Esc / B)'; leave.style.cssText = 'position:absolute;right:12px;top:12px;z-index:31';
  const tag = document.createElement('div'); tag.style.cssText = 'position:absolute;left:50%;top:calc(46% + 16px);transform:translateX(-50%);font:700 12px system-ui;text-shadow:0 1px 3px #000;z-index:30;pointer-events:none;white-space:nowrap';
  // the hit marker: a white cross that flashes where the round struck, red when the man goes down
  const hitm = document.createElement('div'); hitm.style.cssText = 'position:absolute;left:50%;top:46%;width:26px;height:26px;margin:-13px;z-index:31;pointer-events:none;opacity:0;transition:opacity .18s';
  hitm.innerHTML = '<svg viewBox="0 0 26 26" width="26" height="26"><path d="M3 3l6 6M23 3l-6 6M3 23l6-6M23 23l-6-6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const orderPanel = document.createElement('div');
  orderPanel.setAttribute('role', 'group'); orderPanel.setAttribute('aria-label', commands ? 'Army orders' : 'Formation orders');
  orderPanel.style.cssText = 'position:absolute;right:12px;bottom:72px;z-index:32;max-width:min(340px,calc(100vw - 24px));padding:8px;background:rgba(10,12,8,.9);color:#e8e2cc;border:1px solid rgba(232,210,144,.45);border-radius:7px;font:600 12px system-ui;pointer-events:auto;box-shadow:0 2px 10px rgba(0,0,0,.4)';
  const orderTitle = document.createElement('div'); orderTitle.style.cssText = 'font-weight:700;color:#e8d290;margin-bottom:3px'; orderTitle.textContent = commands ? 'Army command \u00b7 ' + title : (role === 'field' ? 'Field officer \u00b7 formation orders' : 'Squad orders \u00b7 ' + title);
  const orderHint = document.createElement('div'); orderHint.style.cssText = 'opacity:.8;font-size:10.5px;margin-bottom:6px'; orderHint.textContent = commands ? 'Whole army \u00b7 1\u20136 / D-pad' : role === 'field' ? 'Your formation \u00b7 1\u20134 / D-pad' : 'Your squad \u00b7 1\u20132 / D-pad up-down';
  const orderGrid = document.createElement('div'); orderGrid.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px';
  const orderDefs = commands ? ARMY_ORDERS : localOrders, orderButtons = [];
  for (const [i, orderDef] of orderDefs.entries()) {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = (i + 1) + ' ' + orderDef[1];
    button.setAttribute('aria-label', orderDef[1] + (commands ? ' for the army' : ' for your formation')); button.setAttribute('aria-pressed', 'false');
    button.style.cssText = 'min-height:34px;padding:4px 7px;border:1px solid #6c664d;border-radius:4px;background:#24251f;color:#f3eddd;font:600 11px system-ui;cursor:pointer;touch-action:manipulation';
    button.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (commands) order(i); else orderFormation(i); });
    orderGrid.append(button); orderButtons.push(button);
  }
  const rallyButton = document.createElement('button'); rallyButton.type = 'button'; rallyButton.textContent = 'Rally \u00b7 F / Y';
  rallyButton.style.cssText = 'display:block;width:100%;min-height:34px;margin-top:5px;padding:4px 7px;border:1px solid #6c664d;border-radius:4px;background:#24251f;color:#f3eddd;font:600 11px system-ui;cursor:pointer;touch-action:manipulation';
  rallyButton.setAttribute('aria-label', 'Rally the nearest formation'); rallyButton.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); doRally(); });
  orderPanel.append(orderTitle, orderHint, orderGrid, rallyButton);
  let hitT = 0; const hitMark = (kill) => { hitm.style.color = kill ? '#ff4a3a' : '#fff'; hitm.style.transition = 'none'; hitm.style.opacity = '1'; hitT = kill ? 0.45 : 0.25; tick(kill); };
  let actx = null; function tick(kill) { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.value = kill ? 1450 : 1900; g.gain.setValueAtTime(0.06, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + (kill ? 0.12 : 0.05)); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.13); } catch (e) { /* */ } }
  const host = view.canvas.parentElement || document.body; host.append(hud, cross, leave, tag, hitm, orderPanel);
  // immersion: the battle fills the screen; the war room's panels are hidden while you are in the field
  const immers = { el: host, css: host.style.cssText, hidden: [] };
  host.style.cssText += ';position:fixed;inset:0;z-index:95;width:100vw;height:100vh';
  for (const sib of [...(host.parentElement?.children || [])]) if (sib !== host && sib.style) { immers.hidden.push([sib, sib.style.visibility]); sib.style.visibility = 'hidden'; }
  try { view.canvas.style.width = '100%'; view.canvas.style.height = '100%'; window.dispatchEvent(new Event('resize')); } catch (e) { /* */ }
  const mini = document.createElement('div'); mini.style.cssText = 'position:absolute;right:16px;bottom:14px;font:600 13px system-ui;color:#fff;text-shadow:0 1px 3px #000;z-index:30;pointer-events:none;text-align:right'; host.append(mini);
  P.showHud = false;
  const say = (t) => { (sim0.log || []).unshift({ t: '', m: t }); opts.onLog?.(t); };
  say(name + ' takes the field with the ' + home.label + ' of ' + sim0.names[ours] + '.');

  // input
  const keys = new Set(); let fireHeld = false, drag = null;
  const kd = (e) => { const k = e.code; if (k !== 'Escape' && /^(input|textarea|select|button)$/i.test(e.target?.tagName || '')) return; if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); askLeave(); return; }
    keys.add(k); if (k === 'Space') { e.preventDefault(); fireHeld = true; } if (k === 'KeyC') P.crouch = !P.crouch; if (k === 'KeyR') reload(); if (k === 'KeyF') doRally(); if (k === 'KeyZ') P.zoom = !P.zoom; if (k === 'KeyV') P.fp = !P.fp; if (k === 'KeyX') { P.prone = !P.prone; if (P.prone) P.crouch = false; } if (k === 'KeyH') bandage(); if (k === 'Tab') { e.preventDefault(); P.showHud = !P.showHud; }
    const n = /^Digit([1-6])$/.exec(k); if (n) { if (commands) order(+n[1] - 1); else if (localOrders.length) orderFormation(+n[1] - 1); } };
  const ku = (e) => { keys.delete(e.code); if (e.code === 'Space') fireHeld = false; };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
  const cv = view.canvas;
  // mouse aim: the first click captures the mouse (Esc releases it); then moving the mouse aims and a click fires
  const locked = () => document.pointerLockElement === cv;
  const lm = (e) => { if (!locked()) return; const k = P.ads ? 0.0011 : 0.0022; P.yaw -= (e.movementX || 0) * k; P.pitch = clamp(P.pitch - (e.movementY || 0) * k, -1.0, 1.2); };
  document.addEventListener('mousemove', lm, true);
  const pd = (e) => { if (e.pointerType === 'mouse' && e.button === 2) { e.stopImmediatePropagation(); e.preventDefault(); P.adsM = true; return; } if (e.pointerType === 'mouse') { e.stopImmediatePropagation(); if (!locked()) { try { cv.requestPointerLock?.(); } catch (x) { /* */ } } else fire(); return; } e.stopImmediatePropagation(); drag = { x: e.clientX, y: e.clientY, moved: 0 }; cv.setPointerCapture?.(e.pointerId); };
  const pm = (e) => { if (!drag) return; e.stopImmediatePropagation(); const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; P.yaw -= dx * 0.005; P.pitch = clamp(P.pitch - dy * 0.004, -1.0, 1.2); };
  const pu = (e) => { if (e.pointerType === 'mouse' && e.button === 2) { P.adsM = false; return; } if (!drag) return; e.stopImmediatePropagation(); if (drag.moved < 6) fire(); drag = null; };
  const cm = (e) => e.preventDefault(); cv.addEventListener('contextmenu', cm, true); cv.addEventListener('pointerdown', pd, true); cv.addEventListener('pointermove', pm, true); cv.addEventListener('pointerup', pu, true);
  const wh = (e) => { e.stopImmediatePropagation(); e.preventDefault(); }; cv.addEventListener('wheel', wh, { capture: true, passive: false });
  leave.onclick = () => askLeave();
  // leaving asks first: a second press within four seconds confirms (your place is kept if you come back)
  let leaveAsk = 0;
  function askLeave() { const now = performance.now(); if (now - leaveAsk < 4000) { stop('leave'); return true; } leaveAsk = now; G.ui?.toast?.('Leave the field? Press again to confirm (Esc / B). Your place is kept.', 3800); return false; }
  let padPrev = {};

  // command: the orders of the army, given from the command post, as the War Table gives them
  function order(i) { const o = ARMY_ORDERS[i]; const sim = getSim(); if (!commands || !o || !sim) return; sim.human0 = true; armyOrder(sim, ours, o[0], { clearLocal: true }); P.lastOrder = o[1]; say(name + ' orders: ' + o[1].toLowerCase() + '.'); }
  function orderFormation(i) {
    const o = localOrders[i], sim = getSim(), u = sim?.units?.find((x) => x.id === P.unit.id && x.side === ours && x.t !== 'air' && x.state !== 'destroyed');
    if (!o || !localOrders.length || !u) return;
    if (u.state === 'routing') { G.ui?.toast?.('A routed formation cannot hear new orders.', 2500); return; }
    if (Math.hypot(u.x - P.x, u.y - P.z) > 160) { G.ui?.toast?.('Move closer to your formation before giving orders.', 2500); return; }
    if (!armyUnitOrder(sim, u.id, o[0], name)) return;
    P.unit = u; P.lastOrder = o[1]; opts.onLog?.(name + ' orders the ' + u.label.toLowerCase() + ': ' + o[1].toLowerCase() + '.');
  }
  // rally: an officer or sergeant steadies the formation they are with, once in a while, if they are close to it
  function doRally() {
    const sim = getSim(); if (!rally || !sim || P.rallyT > 0) return;
    const u = sim.units.filter((x) => x.side === ours && x.state !== 'destroyed' && x.t !== 'air').map((x) => [x, Math.hypot(x.x - P.x, x.y - P.z)]).sort((a, b) => a[1] - b[1])[0];
    if (!u || u[1] > 160) { G.ui?.toast?.('No formation of ours is near enough to hear you.', 2500); return; }
    const was = u[0].state; u[0].morale = Math.min(100, u[0].morale + (role === 'rifle' ? 0 : role === 'leader' ? 8 : 14)); if (was === 'routing' && u[0].morale > 35) u[0].state = 'advancing';
    P.rallyT = 30; P.unit = u[0]; say(name + ' rallies the ' + u[0].label + '.');
  }
  function reload() { if (P.reloadT > 0 || P.mag === GUN.mag) return; P.reloadT = GUN.reload; }
  // a shot: along the aim, the first enemy soldier of a formation inside the rifle's reach and the line of the aim.
  // A formation is a body of men spread over its frontage; the aim is true if it falls inside that body at that range.
  // a shot: a real round along the line of the crosshair (the camera's own ray through it), off by the weapon's sway,
  // dropping under gravity over its time of flight; the first man of either side it passes within a body's width
  // of is hit. Our own men can be hit too, so look before you fire.
  const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2(0, 0.08), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
  function menOf(W0) { const out = []; for (const e of W0?.ents?.values?.() || []) { if (e.kind !== 'inf' && e.kind !== 'art') continue; for (const m of e.men) if (!m.dead && !m.gone) out.push([e, m]); } return out; }
  // what the crosshair rests on: the man nearest the line of sight within reach
  function underAim(spread = 0) {
    const W0 = view.world; if (!W0?.ents) return null;
    view.camera.updateMatrixWorld(); _ray.setFromCamera(_ndc, view.camera); _o.copy(_ray.ray.origin); _d.copy(_ray.ray.direction);
    if (spread) { _d.x += P.swayX * 0.6; _d.y += P.swayY * 0.6; _d.normalize(); }
    const grp = W0.group; let best = null, bt = Infinity;
    for (const [e, m] of menOf(W0)) {
      _p.set(m.x, (m.y || 0) + (m.stance === 2 ? 0.35 : m.stance === 1 ? 0.8 : 1.15), m.z); if (grp) grp.localToWorld(_p);
      const t = _p.clone().sub(_o).dot(_d); if (t < 1 || t > GUN.range * 1.15) continue;
      const tof = t / GUN.v, drop = 0.5 * 9.81 * tof * tof * 0.6;   // the sights are zeroed at 300 m: under that the round flies a little high
      const q = _o.clone().addScaledVector(_d, t); q.y -= drop - (t < 300 ? 0.5 * 9.81 * (300 / GUN.v) ** 2 * 0.6 * (t / 300) : 0.5 * 9.81 * (300 / GUN.v) ** 2 * 0.6);
      const miss = Math.hypot(q.x - _p.x, (q.y - _p.y) * 0.55, q.z - _p.z);
      if (miss < 0.55 + t * 0.0008 && t < bt) { bt = t; best = { e, m, t, foe: e.side !== ours }; }
    }
    return best;
  }
  function fire() {
    const sim = getSim(); if (!sim || P.done || P.reloadT > 0 || P.coolT > 0) return;
    if (P.mag <= 0) { reload(); return; }
    P.mag--; P.shots++; P.coolT = GUN.rof; flash.intensity = 6; fireShow = 0.3;
    try { G.sound?.play?.('rifle'); } catch (e) { /* */ }
    try { if (cfx) { cfx.trauma(0.14); cfx.recoil(0.012, 0); const o = view.camera.position; const d = view.camera.getWorldDirection(new THREE.Vector3()); cfx.spawnMuzzleFlash(o.x + d.x * 1.4, o.y + d.y * 1.4 - 0.12, o.z + d.z * 1.4, 0.35, 0.045); cfx.spawnTracer(o.x + d.x * 1.6, o.y + d.y * 1.6 - 0.1, o.z + d.z * 1.6, d.x * 360, d.y * 360, d.z * 360, 0.55, 0xffe07a, 0.65); } } catch { /* */ }
    const h = underAim(true);
    // the kick comes after the round has left: it lifts the next one, not this one
    P.recoil = Math.min(0.03, (P.recoil || 0) + (pistol ? 0.012 : 0.004) * (P.prone ? 0.4 : P.crouch ? 0.7 : 1));
    try {
      if (cfx) {
        const mx = _o.x + _d.x * 0.9, my = _o.y + _d.y * 0.9 - 0.12, mz = _o.z + _d.z * 0.9;
        cfx.spawnMuzzleFlash(mx, my, mz, pistol ? 0.55 : 0.85, 0.055);
        cfx.spawnTracer(mx, my, mz, _d.x * 220, _d.y * 220, _d.z * 220, 0.45, 0xffe07a, 0.85);
        cfx.trauma(pistol ? 0.12 : 0.08);
      }
    } catch { /* */ }
    if (!h) return;
    try { view.world.killMan?.(h.e, h.m); } catch (e) { /* */ }
    hitMark(h.foe);
    try { if (cfx) { if (h.foe) { cfx.kill(h.e.u.label, 100); cfx.spawnImpactSparks(h.m.x, (h.m.y || 0) + 1.0, h.m.z, 7); } else cfx.hit('hit'); } } catch { /* */ }
    soldierHit(sim, h.e.u, name);
    if (h.foe) { P.hits++; P.kills.push(h.e.u.label); say(name + ' drops a man of the ' + h.e.u.label + ' of ' + sim.names[h.e.u.side] + ' at ' + Math.round(h.t) + ' m.'); }
    else { P.ff = (P.ff || 0) + 1; say(name + ' has shot one of our own, a man of the ' + h.e.u.label + '.'); G.ui?.toast?.('Friendly fire: that was one of ours.', 2500); }
  }

  let padBreath = false, aimN = 0;
  function bandage() { if (!P.bleed) { G.ui?.toast?.('You are not bleeding.', 1800); return; } P.bandT = 4; say(name + ' stops to dress a wound.'); }
  // MARS: pooled AAA combat FX + snap-to-cover/peek state
  let cfx = null; const cov = createCoverState();
  try { cfx = createCombatFX(THREE, view.scene, view.renderer?.domElement?.parentNode || document.body, { seed: 9091 }); } catch { /* */ }
  const onCovKey = (e) => { if (e.code === 'KeyF') { const r = toggleSnapCover(cov, P.x, P.z, [{ x: P.x + 1.5, z: P.z + 1.5, kind: 'berm', nx: 0, nz: 1 }], 5); G.ui?.toast?.(r.snapped ? 'Snapped to cover (Q/E to peek, F to leave)' : 'Left cover', 1800); } };
  window.addEventListener('keydown', onCovKey);
  let padMove = 0, last = performance.now(), raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const sim = getSim(); if (!sim || P.done) return;
    try { stepCoverPeek(cov, (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0), dt); cfx?.update(dt, view.camera); } catch { /* */ }
    if (sim.over) { stop('over'); return; }
    // controller
    const gp = navigator.getGamepads?.()?.find?.((g) => g && g.connected);
    let mx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), mz = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (gp) {
      const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
      mx += dz(gp.axes[0] || 0); mz -= dz(gp.axes[1] || 0);
      // look: a response curve (fine near the centre, fast at the edge), slower down the sights, and a touch of drag
      // while the crosshair is on an enemy, so a thumb can hold a man in the sights
      const cv2 = (v) => { v = dz(v); return Math.sign(v) * Math.pow(Math.abs(v), 1.7); };
      const lk = (P.ads ? 0.42 : 1) * (P.aimAt?.foe ? 0.62 : 1);
      P.yaw -= cv2(gp.axes[2] || 0) * dt * 3.6 * lk; P.pitch = clamp(P.pitch - cv2(gp.axes[3] || 0) * dt * 2.5 * lk, -1.0, 1.2);
      P.adsP = (gp.buttons[6]?.value || 0) > 0.35;
      const b = (i) => !!gp.buttons[i]?.pressed;
      if (b(7) || (gp.buttons[7]?.value || 0) > 0.5) fire();
      if (b(4) && !padPrev[4]) P.crouch = !P.crouch;
      if (b(2) && !padPrev[2]) reload();
      if (b(1) && !padPrev[1]) { if (askLeave()) return; }
      if (b(10) && !padPrev[10]) P.sprint = !P.sprint;
      if (b(3) && !padPrev[3]) doRally();
      if (b(11) && !padPrev[11]) P.zoom = !P.zoom;
      if (b(8) && !padPrev[8]) P.fp = !P.fp;
      if (b(5) && !padPrev[5]) { P.prone = !P.prone; if (P.prone) P.crouch = false; }
      if (b(9) && !padPrev[9]) bandage();
      padBreath = false;
      for (const [bi, oi] of [[12, 0], [13, 1], [14, 2], [15, 3]]) if (b(bi) && !padPrev[bi]) { if (commands) order(oi); else orderFormation(oi); }
      padPrev = { 10: b(10), 5: b(5), 9: b(9), 8: b(8), 4: b(4), 2: b(2), 1: b(1), 3: b(3), 11: b(11), 12: b(12), 13: b(13), 14: b(14), 15: b(15) };
    }
    P.ads = !!(P.adsP || P.adsM) && P.reloadT <= 0;
    if (Math.hypot(mx, mz) < 0.2 || P.ads || P.prone) P.sprint = false;
    if (P.sprint) run = true;
    if (P.ads) run = false;
    if (fireHeld && (GUN.auto || P.coolT <= 0)) fire();
    // the body: stamina spent running, regained at rest; breath held steadies the aim for a few seconds; incoming fire
    // shakes it; a wound bleeds until dressed
    P.stam ??= 100; P.breath ??= 5; P.swayT = (P.swayT || 0) + dt; P.recoil = (P.recoil || 0) * Math.exp(-dt * 7);
    const runningNow = run && Math.hypot(mx, mz) > 0.2 && !P.prone;
    P.stam = clamp(P.stam + (runningNow ? -11 : P.prone ? 9 : 5.5) * dt, 0, 100);
    const holding = (keys.has('KeyQ') || padBreath || (P.ads && Math.hypot(mx, mz) < 0.2)) && P.breath > 0;
    P.breath = clamp(P.breath + (holding ? -dt : dt * 0.6), 0, 5);
    const sup = clamp(P.supp || 0, 0, 1);
    const amp = (0.004 + (1 - P.stam / 100) * 0.02 + sup * 0.012 + (P.bleed ? 0.006 : 0)) * (P.prone ? 0.3 : P.crouch ? 0.6 : 1) * (holding ? 0.15 : 1) * (P.ads ? 0.45 : 1) * (Math.hypot(mx, mz) > 0.2 ? 2.2 : 1);
    P.swayX = Math.sin(P.swayT * 1.3) * amp + Math.sin(P.swayT * 3.1) * amp * 0.3;
    P.swayY = Math.cos(P.swayT * 0.9) * amp * 0.8 + P.recoil;
    if (P.bleed) { if (P.bandT > 0) { P.bandT -= dt; if (P.bandT <= 0) { P.bleed = 0; say(name + ' has dressed the wound.'); } } else P.hp -= P.bleed * dt; }
    // the crosshair names what it rests on: red for the enemy, blue for our own
    if ((aimN++ & 3) === 0) { const t = underAim(false); P.aimAt = t; cross.style.borderColor = t ? (t.foe ? '#ff5a4a' : '#5aa8ff') : 'rgba(255,255,255,.75)';
      tag.textContent = t ? (t.foe ? 'ENEMY · ' : 'FRIENDLY · ') + t.e.u.label + ' of ' + sim.names[t.e.side] + ' · ' + Math.round(t.t) + ' m' : ''; tag.style.color = t?.foe ? '#ff8a7a' : '#9ccaff'; }
    padMove = Math.min(1, Math.hypot(mx, mz));
    // movement over the ground
    const moveInput = Math.hypot(mx, mz), moveAmount = Math.min(1, moveInput);
    const sp = (P.prone ? 0.45 : P.crouch ? 0.95 : run && P.stam > 3 ? 4.2 : 1.45) * (P.ads ? 0.55 : 1);
    const a = Math.atan2(-mx, mz) + P.yaw;
    const targetVx = moveInput > 0.2 ? Math.sin(a) * sp * moveAmount : 0;
    const targetVz = moveInput > 0.2 ? Math.cos(a) * sp * moveAmount : 0;
    const response = 1 - Math.exp(-(moveInput > 0.2 ? 7 : 10) * dt);
    P.vx += (targetVx - P.vx) * response; P.vz += (targetVz - P.vz) * response;
    P.x = clamp(P.x + P.vx * dt, 40, 960); P.z = clamp(P.z + P.vz * dt, 40, 600);
    if (P.rallyT > 0) P.rallyT -= dt; if (P.coolT > 0) P.coolT -= dt; if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { P.reloadT = 0; P.mag = GUN.mag; } }
    flash.intensity *= 0.6;
    if (hitT > 0) { hitT -= dt; if (hitT <= 0) { hitm.style.transition = 'opacity .18s'; hitm.style.opacity = '0'; } }
    cross.style.width = cross.style.height = P.ads ? '6px' : '18px'; cross.style.margin = P.ads ? '-3px' : '-9px'; cross.style.background = P.ads ? 'currentColor' : 'transparent';
    // incoming fire: every enemy formation fighting within its own weapons' reach of where you stand fires on the ground
    // you are on; how much of it finds you depends on its strength, its distance and whether you are down in cover
    let danger = 0;
    for (const u of sim.units) {
      if (u.side === ours || u.state === 'destroyed' || u.state === 'routing') continue;
      const d = Math.hypot(u.x - P.x, u.y - P.z); if (d > u.range) continue;
      danger += (u.men / Math.max(1, u.maxMen)) * (u.t === 'art' ? 0.9 : u.t === 'arm' ? 1.4 : 1) * (1 - d / u.range * 0.7);
    }
    const pace = clamp(opts.pace?.() ?? 1, 0.1, 4);
    // men who can see you shoot at you, one round at a time: close in, a round from a rifle puts a man down in one
    // or two hits, as it does in life. Who is near is looked up twice a second; each fires on his own rhythm.
    P.scanT = (P.scanT || 0) - dt;
    if (P.scanT <= 0) { P.scanT = 0.5; const W0 = view.world, grp = W0?.group, L = [];
      let mates = 0;
      for (const [e, m] of menOf(W0)) { if (e.u.state === 'routing') continue; _p.set(m.x, m.y || 0, m.z); if (grp) grp.localToWorld(_p); const d = Math.hypot(_p.x - P.x, _p.z - P.z); if (e.side === ours) { if (d < 30) mates++; continue; } if (d < 260) L.push({ m, e, d }); }
      // a rifleman picks one target out of the line in front of him: the more of our men about you, the rarer it is you
      P.mates = mates; L.sort((a, b) => a.d - b.d); P.shooters = L.slice(0, 8); }
    let hurt = 0; P.supp = (P.supp || 0) * Math.exp(-dt * 0.8);
    for (const sh of P.shooters || []) {
      sh.cd = (sh.cd ?? (0.8 + sim.rnd() * 2.5)) - dt * pace; if (sh.cd > 0) continue; sh.cd = 1.6 + sim.rnd() * 2.6;
      const d = sh.d, stance = P.prone ? 0.25 : P.crouch ? 0.55 : 1, move = padMove > 0.2 ? (run ? 0.55 : 0.8) : 1;
      const share = 1 / (1 + Math.min(12, P.mates || 0) * 0.6), pHit = clamp(0.38 * Math.pow(25 / Math.max(8, d), 1.3), 0.004, 0.45) * stance * move * share * (sh.e.u.morale < 35 ? 0.5 : 1);
      P.supp = Math.min(1, P.supp + (d < 60 ? 0.25 : 0.12));
      if (sim.rnd() < pHit) { const head = sim.rnd() < 0.05, dmg = head ? 100 : 22 + sim.rnd() * 18; hurt += dmg; P.bleed = Math.min(2, (P.bleed || 0) + (head ? 0 : 0.35));
        say(name + (head ? ' is struck in the head' : ' is hit') + ' by a man of the ' + sh.e.u.label + ' at ' + Math.round(d) + ' m.'); }
    }
    // guns and armour fire on the ground you hold, as before
    let heavy = 0; for (const u of sim.units) { if (u.side === ours || u.state === 'destroyed' || (u.t !== 'art' && u.t !== 'arm')) continue; const d = Math.hypot(u.x - P.x, u.y - P.z); if (d <= u.range) heavy += (u.men / Math.max(1, u.maxMen)) * (1 - d / u.range * 0.7); }
    // guns and armour do not wear you down by the second: their rounds land one at a time, somewhere on the ground you
    // hold, and only one that bursts close wounds you (lying flat or crouched in a fold of ground saves most men)
    P.shellT = (P.shellT ?? 3) - dt * pace * Math.min(3, heavy);
    if (heavy > 0 && P.shellT <= 0) { P.shellT = 4 + sim.rnd() * 5; const near = 2 + sim.rnd() * 38, burst = 14;
      P.supp = Math.min(1, P.supp + (near < 20 ? 0.5 : 0.2));
      if (near < burst) { const st = P.prone ? 0.3 : P.crouch ? 0.6 : 1, dmg = Math.round((1 - near / burst) * 70 * st);
        if (dmg >= 6) { hurt += dmg; P.bleed = Math.min(3, (P.bleed || 0) + 0.5); say(name + ' is caught by a shell bursting ' + Math.round(near) + ' m away.'); } }
      else if (near < 22) say('A shell bursts ' + Math.round(near) + ' m from ' + name + '.'); }
    P.hp -= hurt;
    if (P.hp <= 0) { P.hp = 0; P.wounded = true; stop('wounded'); return; }
    // the body and the camera
    const gy = view.ground(P.x, P.z);
    body.position.set(P.x, gy, P.z); body.rotation.y = P.yaw; body.visible = !P.fp; body.scale.y = P.crouch ? 0.72 : 1;
    if (myFig) {
      const dx = P.x - lastX, dz = P.z - lastZ; lastX = P.x; lastZ = P.z; fireShow = Math.max(0, fireShow - dt);
      myFig.vel.set(dt > 0 ? dx / dt : 0, 0, dt > 0 ? dz / dt : 0);
      const m = myFig.rig.mesh; m.visible = !P.fp; m.position.set(P.x, gy, P.z); m.rotation.y = P.yaw;
      try { myFig.anim.update(dt, { vel: myFig.vel, grounded: true, ground: (x, z) => view.ground(x, z), kneel: P.crouch || P.prone ? 1 : 0 }); } catch (e) { /* keep the last pose */ }
      // arms up to the weapon, aimed where you look (the aim follows your pitch; recoil kicks it)
      const B = myFig.rig.bones; if (B?.upperArmR) {
        const pi = clamp(P.pitch, -0.5, 0.6), kick = fireShow > 0.2 ? 0.06 : 0;
        B.upperArmR.rotation.set(-1.05 - pi, 0.35, -0.45); B.foreArmR.rotation.set(-1.1, 0.25, 0); B.handR.rotation.set(0, 0, 0);
        B.upperArmL.rotation.set(-1.35 - pi, -0.45, 0.25); B.foreArmL.rotation.set(-0.45, -0.25, 0); B.handL.rotation.set(0, 0, 0);
        if (myFig.gun) myFig.gun.rotation.set(-pi - kick + P.swayY, P.swayX, 0);
      }
      if (P.prone) { m.rotation.x = Math.PI / 2 * 0.92; m.position.y = gy + 0.25; } else m.rotation.x = 0;
      body.visible = false;
    }
    if (me) {
      const moved = Math.hypot(P.x - lastX, P.z - lastZ); lastX = P.x; lastZ = P.z; fireShow = Math.max(0, fireShow - dt);
      const v = dt > 0 ? moved / dt : 0;
      const act = P.prone ? (v > 0.2 ? 'proneaim' : fireShow ? 'pronefire' : 'proneaim') : v > 4.5 && !P.crouch ? 'run' : P.crouch ? (fireShow ? 'kneelfire' : 'kneelaim') : v > 0.5 ? 'walk' : pistol && !fireShow ? (P.zoom ? 'bino' : 'stand') : P.crouch ? (fireShow ? 'kneelfire' : 'kneelaim') : fireShow ? 'fire' : 'aim';
      if (act !== me.act) { me.act = act; meT = 0; }
      const clip = crowd.clip?.({ side: ours, fem: false, kit: pistol ? 'officer' : 'rifle', act, die: null });
      if (clip) { if (clip.stride) meT += moved / clip.stride * clip.frames; else if (clip.loop) meT += dt * 3.2; else meT = Math.min(clip.frames - 1, meT + dt * (act.endsWith('fire') ? 18 : 8)); }
      me.on = !P.fp; me.x = P.x; me.y = gy; me.z = P.z; me.yaw = P.yaw;
      { const fy = Math.sin(me.yaw), fz = Math.cos(me.yaw), hgt = /kneel/.test(act) ? 0.98 : /prone/.test(act) ? -9 : 1.36; rankTab.visible = !P.fp && hgt > 0; rankTab.position.set(P.x + fy * 0.15, gy + hgt, P.z + fz * 0.15); rankTab.rotation.set(0, me.yaw, 0); } me.t = meT; me.die = P.wounded ? 'die1' : null;
    }
    rifle.rotation.x = -P.pitch;
    cam.tx = P.x + Math.cos(P.yaw) * -0.55; cam.tz = P.z - Math.sin(P.yaw) * -0.55; cam.ty = gy + (P.crouch ? 1.15 : 1.6);
    cam.yaw = wrap(P.yaw + Math.PI); cam.pitch = 0.12; cam.aimPitch = P.pitch; cam.dist = 3.2; cam.fov = P.zoom ? 12 : P.ads ? (P.fp ? 34 : 30) : P.fp ? 72 : 50; cam.fp = !!P.fp; if (P.fp) { cam.tx = P.x; cam.tz = P.z; cam.ty = gy + (P.crouch ? 1.05 : 1.62); cam.pitch = 0.02; }
    const near = sim.units.filter((u) => u.side !== ours && u.state !== 'destroyed' && u.t !== 'air').map((u) => Math.hypot(u.x - P.x, u.y - P.z)).sort((a, b) => a - b)[0];
    hud.style.display = P.showHud ? '' : 'none'; orderPanel.style.display = P.showHud && (commands || localOrders.length > 0) ? '' : 'none';
    rallyButton.disabled = P.rallyT > 0; rallyButton.textContent = P.rallyT > 0 ? 'Rally \u00b7 ' + Math.ceil(P.rallyT) + ' s' : 'Rally \u00b7 F / Y'; rallyButton.style.opacity = P.rallyT > 0 ? '0.55' : '1'; rallyButton.style.cursor = P.rallyT > 0 ? 'not-allowed' : 'pointer';
    orderButtons.forEach((button, i) => { const current = commands ? sim.orders[ours] : P.unit.fieldOrder || sim.orders[ours]; button.setAttribute('aria-pressed', String(current === orderDefs[i][0])); button.style.borderColor = current === orderDefs[i][0] ? '#e8d290' : '#6c664d'; });
    mini.innerHTML = (P.bleed ? '<span style="color:#f07060">BLEEDING \u00b7 H</span><br>' : '') + GUN.name + ' ' + (P.reloadT > 0 ? 'reloading' : P.mag + '/' + GUN.mag) + '<br>' + '<span style="opacity:.8">' + 'Wounds ' + Math.round(P.hp) + ' \u2665 \u00b7 stamina ' + Math.round(P.stam ?? 100) + ' \u00b7 ' + (P.prone ? 'prone' : P.crouch ? 'crouched' : 'standing') + ' \u00b7 Tab: info</span>';
    hud.innerHTML = '<div style="font:700 13px system-ui;color:#fff">' + esc(name) + ' \u00b7 with the ' + esc(P.unit.label) + ', ' + esc(sim.names[ours]) + '</div>'
      + '<div style="opacity:.75">V / View button: ' + (P.fp ? 'third' : 'first') + ' person</div>'
      + '<div>Wounds: ' + bar(P.hp) + (P.bleed ? ' <span style="color:#f07060">bleeding (H / Start to dress)</span>' : '') + ' \u00b7 ' + (P.prone ? 'prone' : P.crouch ? 'crouched' : 'standing') + ' (C crouch, X / RB prone)</div>'
      + '<div>Stamina ' + Math.round(P.stam || 0) + ' \u00b7 breath ' + (P.breath ?? 5).toFixed(1) + ' s (steadies down the sights: right mouse / LT)' + ((P.supp || 0) > 0.3 ? ' \u00b7 <span style="color:#f0c070">suppressed</span>' : '') + '</div>'
      + (commands ? '<div style="color:#e8d290">Army-wide authority \u00b7 ' + title + (P.lastOrder ? ' \u00b7 last: ' + P.lastOrder : '') + '</div>' : localOrders.length ? '<div style="color:#e8d290">Formation authority \u00b7 ' + title + (P.lastOrder ? ' \u00b7 last: ' + P.lastOrder : '') + '</div>' : '')
      + (rally ? '<div>Rally (F / Y): ' + (P.rallyT > 0 ? 'in ' + Math.ceil(P.rallyT) + ' s' : 'ready') + ' \u00b7 binoculars (Z / R3)' + (P.zoom ? ' up' : '') + '</div>' : '')
      + '<div>' + GUN.name + ': ' + (P.reloadT > 0 ? 'reloading\u2026' : P.mag + ' / ' + GUN.mag) + ' \u00b7 shots ' + P.shots + ' \u00b7 hits ' + P.hits + '</div>'
      + '<div>Nearest enemy: ' + (Number.isFinite(near) ? Math.round(near) + ' m' + (near <= GUN.range ? ' (in range)' : '') : 'none standing') + (danger > 0.05 ? ' \u00b7 <span style="color:#f0a090">under fire</span>' : '') + '</div>'
      + '<div style="opacity:.7;font-weight:500;margin-top:3px">WASD move \u00b7 Shift run \u00b7 C crouch \u00b7 click to aim with the mouse (Esc frees it) \u00b7 click/Space fire \u00b7 R reload \u00b7 Pad: sticks, RT fire, LB crouch, X reload, B leave</div>';
    if (sim.over && !P.done) stop('over');
  }
  raf = requestAnimationFrame(frame);
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const bar = (v) => '<span style="display:inline-block;width:80px;height:7px;background:#333;border-radius:3px;vertical-align:1px"><span style="display:block;height:100%;width:' + Math.round(v) + '%;background:' + (v > 50 ? '#8bc34a' : v > 25 ? '#e0b040' : '#e05040') + ';border-radius:3px"></span></span>';

  function stop(why) {
    if (P.done) return; P.done = true; cancelAnimationFrame(raf); try { window.removeEventListener('keydown', onCovKey); cfx?.dispose?.(); } catch { /* */ }
    window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true);
    document.removeEventListener('mousemove', lm, true); if (document.pointerLockElement === cv) document.exitPointerLock?.();
    cv.removeEventListener('contextmenu', cm, true); cv.removeEventListener('pointerdown', pd, true); cv.removeEventListener('pointermove', pm, true); cv.removeEventListener('pointerup', pu, true); cv.removeEventListener('wheel', wh, true);
    hud.remove(); hitm.remove(); cross.remove(); tag.remove(); mini.remove(); orderPanel.remove(); immers.el.style.cssText = immers.css; for (const [el, v] of immers.hidden) el.style.visibility = v; try { window.dispatchEvent(new Event('resize')); } catch (e) { /* */ } view.scene.remove(rankTab); leave.remove(); view.scene.remove(body); if (myFig) { view.scene.remove(myFig.rig.mesh); try { myFig.rig.mesh.geometry?.dispose?.(); } catch (e) { /* */ } } if (me) me.on = false; cam.fp = false;
    Object.assign(cam, prevCam);
    if (why === 'leave' && !P.wounded) { const S0 = getSim(); if (S0) S0._fieldAt = { coordinateScale: 1, side: ours, x: P.x, z: P.z, yaw: P.yaw, hp: P.hp, mag: P.mag, shots: P.shots, hits: P.hits, kills: P.kills }; }
    const sim = getSim();
    const line = why === 'wounded' ? name + ' is wounded in the field and carried back to the dressing station, after ' + P.hits + ' hits in ' + P.shots + ' shots.'
      : name + ' leaves the field with ' + P.hits + ' hits in ' + P.shots + ' shots' + (sim?.over ? '; the battle is over.' : '.');
    say(line);
    // the service record: deeds in the field, counted like anyone's
    try {
      const rec = (s.fieldService ||= []);
      rec.unshift({ d: s.day, vs: sim0.names[1 - ours], with: P.unit.label, shots: P.shots, hits: P.hits, wounded: P.wounded, secs: Math.round((sim?.t || 0) - P.t0) });
      if (rec.length > 40) rec.length = 40;
      G.career?.log?.(line, 'military');
      // ribbons earned in the open: each from a deed counted on this field, once per record
      const me = s.military?.you, got = [];
      if (me) {
        me.ribbons ||= [];
        const give = (k, why) => { if (!me.ribbons.some((r) => r.k === k)) { me.ribbons.push({ k, d: s.day, why: why + ', against ' + sim0.names[1 - ours] }); got.push(why); } };
        const kills = (P.kills || []).length;
        if (P.shots > 0 || P.wounded) give('war_campaign', 'Took the field with ' + P.unit.label);
        if (P.wounded) give('svc_wound', 'Wounded in the field');
        if (P.hits >= 10 && P.hits / Math.max(1, P.shots) >= 0.5) give('war_marks', P.hits + ' hits in ' + P.shots + ' shots');
        if (kills >= 5) give('war_valor', kills + ' of the enemy brought down');
        if (sim?.over && sim.winner === ours) give('war_victory', 'On the field at the victory');
        for (const g of got) G.ui?.toast?.('Ribbon awarded: ' + g, 6000);
      }
    } catch (e) { /* */ }
    G.ui?.toast?.(line, 7000);
    import('./aar.js').then((m) => { if (sim && why !== 'leave') m.showReview(sim, P, ours); }).catch(() => {});
    opts.onEnd?.(P);
  }
  return { ok: true, stop: () => stop('leave'), state: P };
}
