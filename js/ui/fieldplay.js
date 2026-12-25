// Take the field: the player joins the battle on foot, as one soldier of their own nation's army, on the same battlefield
// the simulation fights over (js/game/realtimewar.js, drawn by js/ui/battlefield3d.js). Nothing is staged for the
// player: they are placed with the nearest formation of their side, the enemy formations fire on whoever stands in their
// range (the player too), and every man the player hits is a casualty of that formation in the simulation, with the
// same loss of nerve as any other. Cover is crouching; a wound ends the day in the field. Deeds go on the service record.
//
// Keys: WASD move, Shift run, C crouch, mouse drag look, click or Space fire, R reload, Esc leave the field.
// Controller: left stick move, right stick look, RT fire, LB crouch, X reload, B leave.
import * as THREE from 'three';
import { soldierHit, armyOrder, ARMY_ORDERS } from '../game/realtimewar.js';
import { RANKS } from '../game/military.js';
import { buildCharacter } from '../actors/rig.js';
import { Animator } from '../actors/anim.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const RIFLE = { range: 420, mag: 10, reload: 2.6, rof: 0.55 };   // metres; rounds; seconds; seconds between shots

export function takeField(G, view, getSim, opts = {}) {
  const sim0 = getSim(); if (!sim0 || sim0.kind !== 'army') return { ok: false, why: 'Only the army battlefield can be taken on foot.' };
  const ours = sim0.a === 'us' ? 0 : sim0.b === 'us' ? 1 : -1;
  if (ours < 0) return { ok: false, why: 'This battle is between two other nations; our soldiers have no place in it.' };
  const W = view.perSim || 4, s = G.career?.s || {};
  // join the nearest living infantry formation of our side (or any formation, if the infantry is gone)
  const mine = sim0.units.filter((u) => u.side === ours && u.state !== 'destroyed' && u.t !== 'air');
  const home = mine.find((u) => u.t === 'inf') || mine[0];
  if (!home) return { ok: false, why: 'Our army has no formation left on the field to join.' };
  // the part you play follows your rank and post: the head of state and the generals command the army from a command
  // post behind the line; field officers lead with a pistol and rally the men; junior officers and sergeants fight in
  // the line and rally it; everyone else, a volunteer or a private, is a rifleman
  const m = s.military?.you, isHead = s.office === 'sov' || !!G.isHead;
  const grade = m ? Math.max(1, m.g | 0) : 0, rankName = m ? (RANKS[m.track]?.[m.svc]?.[grade - 1] || '') : '';
  const role = isHead ? 'chief' : m?.track === 'off' && grade >= 7 ? 'general' : m?.track === 'off' && grade >= 4 ? 'field' : (m?.track === 'off' || (m?.track === 'enl' && grade >= 5)) ? 'leader' : 'rifle';
  const title = isHead ? 'Commander-in-Chief' : rankName || (m ? 'Private' : 'Volunteer');
  const commands = role === 'chief' || role === 'general', pistol = commands || role === 'field', rally = role !== 'rifle';
  const GUN = pistol ? { range: 60, mag: 8, reload: 1.8, rof: 0.35 } : RIFLE;
  const back = commands ? 160 : 6;
  const P = { x: home.x * W - (ours ? -1 : 1) * back, z: home.y * W, yaw: ours ? -Math.PI / 2 : Math.PI / 2, pitch: 0.06, hp: 100, crouch: false, role, title, rallyT: 0, zoom: false, mag: GUN.mag, reloadT: 0, coolT: 0,
    shots: 0, hits: 0, kills: [], unit: home, t0: sim0.t, wounded: false, done: false };
  const name = (title ? title + ' ' : '') + (s.name || G.player?.name || 'You');

  // the body: a soldier in field grey-green with a rifle, seen over the shoulder
  const body = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x4c5537, roughness: 0.9 }), skin = new THREE.MeshStandardMaterial({ color: 0xc89a7a, roughness: 0.7 }), wood = new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: 0x2a2d30, metalness: 0.6, roughness: 0.4 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 4, 10), cloth); torso.position.y = 1.15; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), skin); head.position.y = 1.62; body.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), cloth); helm.position.y = 1.65; body.add(helm);
  for (const sx of [-0.1, 0.1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.6, 4, 8), cloth); leg.position.set(sx, 0.45, 0); body.add(leg); }
  const rifle = new THREE.Group(); const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.75), wood); rifle.add(stock); const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6), steel); barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.6; rifle.add(barrel);
  rifle.position.set(0.16, 1.32, 0.3); body.add(rifle);
  body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  view.scene.add(body);
  // a real soldier: the same figure, uniform and animations as every man of your nation on the field; the simple
  // body above is only the stand-in until the battlefield's people are ready (and on Low quality)
  const crowd = view.world?.crowdOK ? view.world.crowd : null;
  // you are yourself on the field: your own body, face and dress, the same model as in the rest of the world
  let myFig = null;
  try {
    const look0 = G.career?.s?.look?.length ? G.career.s.look : G.seed?.you?.look;
    if (look0) { const rig = buildCharacter(G.dressNow ? G.dressNow(look0) : look0, { seed: 0, real: true, tie: G.dressTie?.() }); view.scene.add(rig.mesh); myFig = { rig, anim: new Animator(rig, { gait: 0.55, seed: 3 }), vel: new THREE.Vector3() }; }
  } catch (e) { console.warn('field: own figure', e); myFig = null; }
  const me = !myFig && crowd ? crowd.add(ours, { kit: pistol ? 'officer' : 'rifle', seed: 4242, act: 'stand' }) : null;
  if (me) for (const o of body.children) o.visible = false;
  let meT = 0, lastX = 0, lastZ = 0, fireShow = 0;
  const flash = new THREE.PointLight(0xffc070, 0, 8); flash.position.set(0.16, 1.35, 1.0); body.add(flash);

  // the camera: close, over the right shoulder, looking where the soldier aims
  const cam = view.cam; view.freeCam?.();
  const prevCam = { dist: cam.dist, pitch: cam.pitch, fov: cam.fov };

  // the panel: who you are, your rifle, your hits, the formation you are with
  const hud = document.createElement('div'); hud.id = 'fieldhud';
  hud.style.cssText = 'position:absolute;left:12px;bottom:64px;z-index:30;background:rgba(10,12,8,.78);color:#e8e2cc;font:600 11.5px system-ui;padding:8px 11px;border-radius:6px;border-left:4px solid #8a9a4a;max-width:min(360px,60vw);pointer-events:none';
  const cross = document.createElement('div'); cross.style.cssText = 'position:absolute;left:50%;top:46%;width:18px;height:18px;margin:-9px;border:2px solid rgba(255,255,255,.75);border-radius:50%;z-index:30;pointer-events:none';
  const leave = document.createElement('button'); leave.className = 'btn small'; leave.textContent = 'Leave the field (Esc / B)'; leave.style.cssText = 'position:absolute;right:12px;top:12px;z-index:31';
  const host = view.canvas.parentElement || document.body; host.append(hud, cross, leave);
  const say = (t) => { (sim0.log || []).unshift({ t: '', m: t }); opts.onLog?.(t); };
  say(name + ' takes the field with the ' + home.label + ' of ' + sim0.names[ours] + '.');

  // input
  const keys = new Set(); let fireHeld = false, drag = null;
  const kd = (e) => { if (/input|textarea/i.test(e.target?.tagName || '')) return; const k = e.code; if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); stop('leave'); return; }
    keys.add(k); if (k === 'Space') { e.preventDefault(); fireHeld = true; } if (k === 'KeyC') P.crouch = !P.crouch; if (k === 'KeyR') reload(); if (k === 'KeyF') doRally(); if (k === 'KeyZ') P.zoom = !P.zoom; if (k === 'KeyV') P.fp = !P.fp;
    const n = /^Digit([1-6])$/.exec(k); if (n && commands) order(+n[1] - 1); };
  const ku = (e) => { keys.delete(e.code); if (e.code === 'Space') fireHeld = false; };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
  const cv = view.canvas;
  const pd = (e) => { e.stopImmediatePropagation(); drag = { x: e.clientX, y: e.clientY, moved: 0 }; cv.setPointerCapture?.(e.pointerId); };
  const pm = (e) => { if (!drag) return; e.stopImmediatePropagation(); const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; P.yaw -= dx * 0.005; P.pitch = clamp(P.pitch - dy * 0.004, -0.5, 0.6); };
  const pu = (e) => { if (!drag) return; e.stopImmediatePropagation(); if (drag.moved < 6) fire(); drag = null; };
  cv.addEventListener('pointerdown', pd, true); cv.addEventListener('pointermove', pm, true); cv.addEventListener('pointerup', pu, true);
  const wh = (e) => { e.stopImmediatePropagation(); e.preventDefault(); }; cv.addEventListener('wheel', wh, { capture: true, passive: false });
  leave.onclick = () => stop('leave');
  let padPrev = {};

  // command: the orders of the army, given from the command post, as the War Table gives them
  function order(i) { const o = ARMY_ORDERS[i]; const sim = getSim(); if (!o || !sim) return; sim.human0 = true; armyOrder(sim, ours, o[0]); P.lastOrder = o[1]; say(name + ' orders: ' + o[1].toLowerCase() + '.'); }
  // rally: an officer or sergeant steadies the formation they are with, once in a while, if they are close to it
  function doRally() {
    const sim = getSim(); if (!rally || !sim || P.rallyT > 0) return;
    const u = sim.units.filter((x) => x.side === ours && x.state !== 'destroyed' && x.t !== 'air').map((x) => [x, Math.hypot(x.x * W - P.x, x.y * W - P.z)]).sort((a, b) => a[1] - b[1])[0];
    if (!u || u[1] > 160) { G.ui?.toast?.('No formation of ours is near enough to hear you.', 2500); return; }
    const was = u[0].state; u[0].morale = Math.min(100, u[0].morale + (role === 'rifle' ? 0 : role === 'leader' ? 8 : 14)); if (was === 'routing' && u[0].morale > 35) u[0].state = 'advancing';
    P.rallyT = 30; P.unit = u[0]; say(name + ' rallies the ' + u[0].label + '.');
  }
  function reload() { if (P.reloadT > 0 || P.mag === GUN.mag) return; P.reloadT = GUN.reload; }
  // a shot: along the aim, the first enemy soldier of a formation inside the rifle's reach and the line of the aim.
  // A formation is a body of men spread over its frontage; the aim is true if it falls inside that body at that range.
  function fire() {
    const sim = getSim(); if (!sim || P.done || P.reloadT > 0 || P.coolT > 0) return;
    if (P.mag <= 0) { reload(); return; }
    P.mag--; P.shots++; P.coolT = GUN.rof; flash.intensity = 6; fireShow = 0.3;
    try { G.sound?.play?.('rifle'); } catch (e) { /* */ }
    const dirx = Math.sin(P.yaw), dirz = Math.cos(P.yaw);
    let best = null, bd = Infinity;
    for (const u of sim.units) {
      if (u.side === ours || u.state === 'destroyed' || u.t === 'air') continue;
      const ux = u.x * W - P.x, uz = u.y * W - P.z, along = ux * dirx + uz * dirz; if (along < 2 || along > GUN.range) continue;
      const across = Math.abs(ux * dirz - uz * dirx);
      const half = (u.t === 'inf' ? 34 : u.t === 'art' ? 16 : 10) * Math.sqrt(Math.max(0.15, u.men / Math.max(1, u.maxMen)));   // the frontage still standing
      // the aim drifts with range, with running and with the pitch of the shot against the slope
      const moving = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD') || padMove > 0.2;
      const spread = along * (P.crouch ? 0.006 : 0.011) * (moving ? 2.2 : 1);
      const gy = view.ground(u.x * W, u.y * W) + 1.2, my = view.ground(P.x, P.z) + (P.crouch ? 1.0 : 1.5), want = Math.atan2(gy - my, along);
      if (across < half + spread * 0.5 && Math.abs(want - P.pitch) < 0.09 + half / along * 0.4 && along < bd) { best = u; bd = along; }
    }
    if (best) { const c = soldierHit(sim, best, name); if (c > 0) { P.hits++; P.kills.push(best.label); say(name + ' hits a man of the ' + best.label + ' of ' + sim.names[best.side] + ' at ' + Math.round(bd) + ' m.'); } }
  }

  let padMove = 0, last = performance.now(), raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const sim = getSim(); if (!sim || P.done) return;
    // controller
    const gp = navigator.getGamepads?.()?.find?.((g) => g && g.connected);
    let mx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), mz = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (gp) {
      const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
      mx += dz(gp.axes[0] || 0); mz -= dz(gp.axes[1] || 0);
      P.yaw -= dz(gp.axes[2] || 0) * dt * 2.4; P.pitch = clamp(P.pitch - dz(gp.axes[3] || 0) * dt * 1.6, -0.5, 0.6);
      const b = (i) => !!gp.buttons[i]?.pressed;
      if (b(7) || (gp.buttons[7]?.value || 0) > 0.5) fire();
      if (b(4) && !padPrev[4]) P.crouch = !P.crouch;
      if (b(2) && !padPrev[2]) reload();
      if (b(1) && !padPrev[1]) { stop('leave'); return; }
      if (b(10)) run = true;
      if (b(3) && !padPrev[3]) doRally();
      if (b(11) && !padPrev[11]) P.zoom = !P.zoom;
      if (b(8) && !padPrev[8]) P.fp = !P.fp;
      if (commands) for (const [bi, oi] of [[12, 0], [13, 1], [14, 2], [15, 3]]) if (b(bi) && !padPrev[bi]) order(oi);
      padPrev = { 8: b(8), 4: b(4), 2: b(2), 1: b(1), 3: b(3), 11: b(11), 12: b(12), 13: b(13), 14: b(14), 15: b(15) };
    }
    if (fireHeld) fire();
    padMove = Math.min(1, Math.hypot(mx, mz));
    // movement over the ground
    const sp = (P.crouch ? 1.4 : run ? 6.2 : 3.4) * Math.min(1, Math.hypot(mx, mz));
    if (sp > 0) { const a = Math.atan2(-mx, mz) + P.yaw; P.x = clamp(P.x + Math.sin(a) * sp * dt, 40, 1000 * W - 40); P.z = clamp(P.z + Math.cos(a) * sp * dt, 40, 640 * W - 40); }
    if (P.rallyT > 0) P.rallyT -= dt; if (P.coolT > 0) P.coolT -= dt; if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { P.reloadT = 0; P.mag = GUN.mag; } }
    flash.intensity *= 0.6;
    // incoming fire: every enemy formation fighting within its own weapons' reach of where you stand fires on the ground
    // you are on; how much of it finds you depends on its strength, its distance and whether you are down in cover
    let danger = 0;
    for (const u of sim.units) {
      if (u.side === ours || u.state === 'destroyed' || u.state === 'routing') continue;
      const d = Math.hypot(u.x * W - P.x, u.y * W - P.z) / W; if (d > u.range) continue;
      danger += (u.men / Math.max(1, u.maxMen)) * (u.t === 'art' ? 0.9 : u.t === 'arm' ? 1.4 : 1) * (1 - d / u.range * 0.7);
    }
    const pace = clamp(opts.pace?.() ?? 1, 0.1, 4);
    P.hp -= danger * (P.crouch ? 1.1 : 3.2) * dt * pace;
    if (P.hp <= 0) { P.hp = 0; P.wounded = true; stop('wounded'); return; }
    // the body and the camera
    const gy = view.ground(P.x, P.z);
    body.position.set(P.x, gy, P.z); body.rotation.y = P.yaw; body.visible = !P.fp; body.scale.y = P.crouch ? 0.72 : 1;
    if (myFig) {
      const dx = P.x - lastX, dz = P.z - lastZ; lastX = P.x; lastZ = P.z; fireShow = Math.max(0, fireShow - dt);
      myFig.vel.set(dt > 0 ? dx / dt : 0, 0, dt > 0 ? dz / dt : 0);
      const m = myFig.rig.mesh; m.visible = !P.fp; m.position.set(P.x, gy, P.z); m.rotation.y = P.yaw;
      try { myFig.anim.update(dt, { vel: myFig.vel, grounded: true, ground: (x, z) => view.ground(x, z), kneel: P.crouch ? 1 : 0, point: pistol && fireShow ? 1 : 0 }); } catch (e) { /* keep the last pose */ }
      body.visible = false;
    }
    if (me) {
      const moved = Math.hypot(P.x - lastX, P.z - lastZ); lastX = P.x; lastZ = P.z; fireShow = Math.max(0, fireShow - dt);
      const v = dt > 0 ? moved / dt : 0;
      const act = v > 4.5 ? 'run' : v > 0.5 ? 'walk' : pistol && !fireShow ? (P.zoom ? 'bino' : 'stand') : P.crouch ? (fireShow ? 'kneelfire' : 'kneelaim') : fireShow ? 'fire' : 'aim';
      if (act !== me.act) { me.act = act; meT = 0; }
      const clip = crowd.clip?.({ side: ours, fem: false, kit: pistol ? 'officer' : 'rifle', act, die: null });
      if (clip) { if (clip.stride) meT += moved / clip.stride * clip.frames; else if (clip.loop) meT += dt * 3.2; else meT = Math.min(clip.frames - 1, meT + dt * (act.endsWith('fire') ? 18 : 8)); }
      me.on = !P.fp; me.x = P.x; me.y = gy; me.z = P.z; me.yaw = P.yaw; me.t = meT; me.die = P.wounded ? 'die1' : null;
    }
    rifle.rotation.x = -P.pitch;
    cam.tx = P.x + Math.cos(P.yaw) * -0.55; cam.tz = P.z - Math.sin(P.yaw) * -0.55; cam.ty = gy + (P.crouch ? 1.15 : 1.6);
    cam.yaw = wrap(P.yaw + Math.PI); cam.pitch = clamp(0.12 - P.pitch, 0.03, 0.9); cam.dist = 3.2; cam.fov = P.zoom ? 12 : P.fp ? 70 : 50; cam.fp = !!P.fp; if (P.fp) { cam.tx = P.x; cam.tz = P.z; cam.ty = gy + (P.crouch ? 1.05 : 1.62); cam.pitch = clamp(-P.pitch + 0.02, 0.02, 1.4); }
    const near = sim.units.filter((u) => u.side !== ours && u.state !== 'destroyed' && u.t !== 'air').map((u) => Math.hypot(u.x * W - P.x, u.y * W - P.z)).sort((a, b) => a - b)[0];
    hud.innerHTML = '<div style="font:700 13px system-ui;color:#fff">' + esc(name) + ' \u00b7 with the ' + esc(P.unit.label) + ', ' + esc(sim.names[ours]) + '</div>'
      + '<div style="opacity:.75">V / View button: ' + (P.fp ? 'third' : 'first') + ' person</div>'
      + '<div>Wounds: ' + bar(P.hp) + ' \u00b7 ' + (P.crouch ? 'down in cover' : 'standing') + '</div>'
      + (commands ? '<div style="color:#e8d290">You command the army: 1 ' + ARMY_ORDERS.slice(0, 6).map((o, i) => (i ? (i + 1) + ' ' : '') + o[1]).join(' \u00b7 ') + (P.lastOrder ? ' \u00b7 last: ' + P.lastOrder : '') + ' (pad: D-pad)</div>' : '')
      + (rally ? '<div>Rally (F / Y): ' + (P.rallyT > 0 ? 'in ' + Math.ceil(P.rallyT) + ' s' : 'ready') + ' \u00b7 binoculars (Z / R3)' + (P.zoom ? ' up' : '') + '</div>' : '')
      + '<div>' + (pistol ? 'Pistol' : 'Rifle') + ': ' + (P.reloadT > 0 ? 'reloading\u2026' : P.mag + ' / ' + GUN.mag) + ' \u00b7 shots ' + P.shots + ' \u00b7 hits ' + P.hits + '</div>'
      + '<div>Nearest enemy: ' + (Number.isFinite(near) ? Math.round(near) + ' m' + (near <= GUN.range ? ' (in range)' : '') : 'none standing') + (danger > 0.05 ? ' \u00b7 <span style="color:#f0a090">under fire</span>' : '') + '</div>'
      + '<div style="opacity:.7;font-weight:500;margin-top:3px">WASD move \u00b7 Shift run \u00b7 C crouch \u00b7 drag look \u00b7 click/Space fire \u00b7 R reload \u00b7 Pad: sticks, RT fire, LB crouch, X reload, B leave</div>';
    if (sim.over && !P.done) stop('over');
  }
  raf = requestAnimationFrame(frame);
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const bar = (v) => '<span style="display:inline-block;width:80px;height:7px;background:#333;border-radius:3px;vertical-align:1px"><span style="display:block;height:100%;width:' + Math.round(v) + '%;background:' + (v > 50 ? '#8bc34a' : v > 25 ? '#e0b040' : '#e05040') + ';border-radius:3px"></span></span>';

  function stop(why) {
    if (P.done) return; P.done = true; cancelAnimationFrame(raf);
    window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true);
    cv.removeEventListener('pointerdown', pd, true); cv.removeEventListener('pointermove', pm, true); cv.removeEventListener('pointerup', pu, true); cv.removeEventListener('wheel', wh, true);
    hud.remove(); cross.remove(); leave.remove(); view.scene.remove(body); if (myFig) { view.scene.remove(myFig.rig.mesh); try { myFig.rig.mesh.geometry?.dispose?.(); } catch (e) { /* */ } } if (me) me.on = false; cam.fp = false;
    Object.assign(cam, prevCam);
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
    } catch (e) { /* */ }
    G.ui?.toast?.(line, 7000);
    opts.onEnd?.(P);
  }
  return { ok: true, stop: () => stop('leave'), state: P };
}
