// Camera rig: third-person spring arm with collision, first person, over-the-shoulder conversation framing,
// vehicle chase cam and scripted shots. Mode changes blend smoothly from the last pose.
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from './util.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _ta = new THREE.Vector3(), _tp = new THREE.Vector3(), _tl = new THREE.Vector3(), _tc = new THREE.Vector3(), _tm = new THREE.Vector3();
const _tr = new THREE.Vector3(), _tb = new THREE.Vector3(), _tm4 = new THREE.Matrix4();   // JAP-72 scratch
const UP = new THREE.Vector3(0, 1, 0);
// conversation framings, best first: over your shoulder (either side), a two-shot from the side, beside your head
const TALK_SHOTS = [['ots', 1], ['ots', -1], ['two', 1], ['two', -1], ['close', 1], ['close', -1]];

const _eye = new THREE.Vector3(0.4, 1.2, -0.16);   // the driver's eyes, in the car's own frame
export class CameraRig {
  constructor(camera, phys) {
    this.cam = camera; this.phys = phys;
    this.mode = 'third'; this.yaw = Math.PI / 2; this.pitch = 0.12;
    this.dist = 3.4; this.distWant = 3.4; this.cur = 3.4; this.shoulder = 0.42;
    this.pivot = new THREE.Vector3(); this.pivotInit = false;
    this.fov = 62; this.fovBase = 62; this.fovKick = 0;
    this.trauma = 0; this.t = 0;
    this.pose = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
    this.from = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; this.blend = 0; this.blendDur = 0.6;
    this.shot = null; this.talk = null; this.idleLook = 0;
    this.hit = {}; this.recenter = 0;
    this.firstHide = null;
    this.people = null; // the cast, so a conversation framing can step round anyone in the way
  }
  setMode(m, dur = 0.55) {
    if (m === this.mode) return;
    this.from.p.copy(this.cam.position); this.from.q.copy(this.cam.quaternion); this.blend = 1; this.blendDur = dur;
    if (m === 'third' && this.mode !== 'third') { this.cur = Math.min(this.cur, 1.2); }
    this.mode = m;
  }
  shake(a) { this.trauma = Math.min(1, this.trauma + a); }
  // scripted shot: {pos:Vector3, look:Vector3, fov, dur}
  setShot(shot, dur = 1.0) { this.shot = shot; this.setMode('shot', dur); }
  clearShot(dur = 0.7) { this.shot = null; this.setMode(this._resume || 'third', dur); }
  // look input in radians
  addLook(dx, dy) {
    if (Math.abs(dx) + Math.abs(dy) > 1e-5) this.idleLook = 0;
    this.yaw -= dx; this.pitch = clamp(this.pitch + dy, -1.2, 1.25);
  }
  // where the camera stands and looks for one conversation framing; returns its field of view
  talkPose(kind, side, a, b, P, L) {
    const dx = b.x - a.x, dz = b.z - a.z, D = Math.hypot(dx, dz) || 1;
    const fx = dx / D, fz = dz / D, rx = -fz * side, rz = fx * side; // forward along the line of sight, and to one side
    if (kind === 'ots') {
      P.set(a.x - fx * 0.7 + rx * 0.62, a.y + 0.05, a.z - fz * 0.7 + rz * 0.62);
      L.set(b.x + (a.x - b.x) * 0.24, b.y - 0.17, b.z + (a.z - b.z) * 0.24); // face in the upper third, clear of the dialogue panel
      return 40;
    }
    if (kind === 'two') {
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, k = 1.75 + D * 0.55;
      P.set(mx + rx * k - fx * 0.3, Math.max(a.y, b.y) + 0.02, mz + rz * k - fz * 0.3);
      L.set(mx + fx * 0.12, (a.y + b.y) / 2 - 0.2, mz + fz * 0.12);
      return 42;
    }
    P.set(a.x + rx * 0.34 + fx * 0.1, a.y + 0.02, a.z + rz * 0.34 + fz * 0.1);
    L.set(b.x, b.y - 0.15, b.z);
    return 38;
  }
  // nothing solid between two points (props and posts don't count)
  clearLine(p, q) {
    const d = _tc.subVectors(q, p), len = d.length(); if (len < 1e-3) return true;
    d.divideScalar(len);
    return this.phys.raycast(p, d, len, null, (c) => c.tag !== 'prop' && c.tag !== 'post') === Infinity;
  }
  // someone else standing in the camera's line to their face
  peopleBlock(P, b, them) {
    const list = this.people; if (!list) return false;
    const sx = b.x - P.x, sy = b.y - P.y, sz = b.z - P.z, l2 = sx * sx + sz * sz || 1;
    for (const n of list) {
      if (n === them || !n.shown || n.state === 'gone') continue;
      const px = n.pos.x - P.x, pz = n.pos.z - P.z;
      if (px * px + pz * pz > 36) continue;
      const t = (px * sx + pz * sz) / l2; if (t < 0.04 || t > 0.9) continue;
      const cx = px - sx * t, cz = pz - sz * t; if (cx * cx + cz * cz > 0.33 * 0.33) continue;
      const y = P.y + sy * t, top = n.pos.y + (n.state === 'sit' ? 1.35 : 1.85);
      if (y > n.pos.y + 0.3 && y < top) return true;
    }
    return false;
  }
  // choose the framing: keep the current one while it still works, else the first that does
  planTalk(T, a, b) {
    const ok = (s) => {
      this.talkPose(s[0], s[1], a, b, _tp, _tl);
      const from = s[0] === 'two' ? _tm.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2) : a;
      if (!this.clearLine(from, _tp)) return false;
      _tm.copy(b).lerp(_tp, 0.12); // stop short of their own face
      if (!this.clearLine(_tp, _tm)) return false;
      return !this.peopleBlock(_tp, b, T.npc);
    };
    if (T.shot && ok(T.shot)) return;
    const prev = T.shot;
    T.shot = TALK_SHOTS.find(ok) || ['close', T.side || 1];
    if (prev && (prev[0] !== T.shot[0] || prev[1] !== T.shot[1])) T.cut = true;
  }
  forward(out) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  right(out) { return out.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); }

  // target: { pos, eyeY, vel, sprint, head (Vector3 world head pos), facing, car {pos, yaw, speed}, indoor }
  update(dt, target) {
    this.t += dt; this.idleLook += dt;
    const P = this.pose.p, Q = this.pose.q;
    if (this.mode === 'third' || this.mode === 'first') {
      // pivot follows the body: tight on XZ, softer on Y (stairs)
      _v.set(target.pos.x, target.pos.y + target.eyeY * 0.93, target.pos.z);
      if (!this.pivotInit) { this.pivot.copy(_v); this.pivotInit = true; }
      this.pivot.x = damp(this.pivot.x, _v.x, 22, dt); this.pivot.z = damp(this.pivot.z, _v.z, 22, dt);
      this.pivot.y = damp(this.pivot.y, _v.y, Math.abs(_v.y - this.pivot.y) > 1.5 ? 30 : 9, dt);
    }
    if (this.mode === 'third') {
      // gentle auto-recenter behind the walker when the player isn't steering the camera (pads / touch)
      const sp = Math.hypot(target.vel.x, target.vel.z);
      if (target.autoCenter && sp > 1.2 && this.idleLook > 1.6) this.yaw = dampAngle(this.yaw, target.facing, 0.7, dt);
      const indoorLow = target.indoor ? 0.86 : 1;
      this.dist = damp(this.dist, this.distWant * indoorLow * (target.sprint ? 1.12 : 1), 4, dt);
      const cp = Math.cos(this.pitch), sp2 = Math.sin(this.pitch);
      const dir = _v2.set(Math.sin(this.yaw) * cp, -sp2, Math.cos(this.yaw) * cp); // view direction
      const right = this.right(_tr);   // JAP-72: scratch, no allocation per frame
      const piv = _v.copy(this.pivot).addScaledVector(right, this.shoulder * smooth(0.6, 2.2, this.dist));
      // spring-arm collision
      const back = _tb.copy(dir).negate();
      let want = this.dist;
      const hitD = this.phys.raycast(piv, back, want + 0.3, this.hit, (c) => c.tag !== 'prop' && c.tag !== 'post' && c.tag !== 'tree' && c.tag !== 'rail');
      if (hitD < want + 0.3) want = Math.max(0.35, hitD - 0.3);
      // shorten fast, lengthen slowly
      this.cur = want < this.cur ? damp(this.cur, want, 28, dt) : damp(this.cur, want, 3.2, dt);
      P.copy(piv).addScaledVector(back, this.cur);
      // keep above floor under the camera
      const gy = this.phys.groundAt(P.x, P.z, P.y + 0.2, 0);
      if (gy > -1e8 && P.y < gy + 0.25) P.y = gy + 0.25;
      _m.lookAt(P, _t.copy(P).add(dir), UP); Q.setFromRotationMatrix(_m);
      this.fovKick = damp(this.fovKick, target.sprint && sp > 3.5 ? 7 : 0, 3, dt);
      this.fov = this.fovBase + this.fovKick;
    } else if (this.mode === 'first') {
      // from a chair: the head turns well round to either side, not right round through the chair back
      if (target.seatYaw != null) { let off = Math.atan2(Math.sin(this.yaw - target.seatYaw), Math.cos(this.yaw - target.seatYaw)); off = clamp(off, -2.1, 2.1); this.yaw = target.seatYaw + off; this.pitch = clamp(this.pitch, -0.95, 1.05); }
      P.copy(target.head);
      const cp = Math.cos(this.pitch), sp2 = Math.sin(this.pitch);
      const dir = _v2.set(Math.sin(this.yaw) * cp, -sp2, Math.cos(this.yaw) * cp);
      P.addScaledVector(_v.set(dir.x, 0, dir.z).normalize(), 0.13); P.y += 0.02;
      _m.lookAt(P, _t.copy(P).add(dir), UP); Q.setFromRotationMatrix(_m);
      this.fov = damp(this.fov, this.fovBase + 6, 4, dt);
    } else if (this.mode === 'talk' && this.talk) {
      // a framing that shows their face: over your shoulder if there is room, else a two-shot from the side,
      // else from just beside your own head. Re-checked as people move; a new framing is a cut, not a swoop.
      const T = this.talk;
      const a = _ta.copy(T.me); a.y += 0.1; // your eyes (the head bone sits at the base of the skull)
      const b = T.them;
      T.plan = (T.plan ?? 0) - dt;
      if (!T.shot || T.plan <= 0) { T.plan = 0.4; this.planTalk(T, a, b); }
      const fov = this.talkPose(T.shot[0], T.shot[1], a, b, _tp, _tl);
      if (!T.pc || (T.cut && this.blend === 0)) { T.pc = (T.pc || new THREE.Vector3()).copy(_tp); T.lc = (T.lc || new THREE.Vector3()).copy(_tl); T.cut = false; this.fov = fov; }
      else { T.pc.x = damp(T.pc.x, _tp.x, 5, dt); T.pc.y = damp(T.pc.y, _tp.y, 5, dt); T.pc.z = damp(T.pc.z, _tp.z, 5, dt); T.lc.x = damp(T.lc.x, _tl.x, 6, dt); T.lc.y = damp(T.lc.y, _tl.y, 6, dt); T.lc.z = damp(T.lc.z, _tl.z, 6, dt); }
      P.copy(T.pc);
      _m.lookAt(P, T.lc, UP); Q.setFromRotationMatrix(_m);
      this.fov = damp(this.fov, fov, 3, dt);
    } else if (this.mode === 'carIn' && target.car) {
      // from the driver's seat: the eye rides the body (pitch, roll, the bump of the road); you can look about, and it settles forward again
      const c = target.car; if (c.cabin) c.cabin.updateMatrixWorld(true);
      P.copy(c.eye || _eye).applyMatrix4(c.cabin ? c.cabin.matrixWorld : _tm4.makeRotationY(c.yaw).setPosition(c.pos));
      let off = Math.atan2(Math.sin(this.yaw - c.yaw), Math.cos(this.yaw - c.yaw)); off = clamp(off, -2.3, 2.3); this.yaw = c.yaw + off;
      if (this.idleLook > 1.4) { this.yaw = dampAngle(this.yaw, c.yaw, 3.5, dt); this.pitch = damp(this.pitch, 0.06, 3, dt); }
      this.pitch = clamp(this.pitch, -0.5, 0.6);
      const cp = Math.cos(this.pitch), dir = _v2.set(Math.sin(this.yaw) * cp, -Math.sin(this.pitch), Math.cos(this.yaw) * cp);
      _m.lookAt(P, _t.copy(P).add(dir), UP); Q.setFromRotationMatrix(_m);
      this.fov = damp(this.fov, this.fovBase + 4 + Math.min(Math.abs(c.speed), 32) * 0.18, 2.5, dt);
    } else if (this.mode === 'car' && target.car) {
      const c = target.car;
      if (this.idleLook > 1.2) this.yaw = dampAngle(this.yaw, c.yaw + (c.speed < -0.5 ? Math.PI : 0), 2.2, dt);
      const pitch = clamp(this.pitch, -0.2, 0.7) * 0.6 + 0.12;
      const d = 7.6 + Math.min(Math.abs(c.speed), 30) * 0.05;
      const cp = Math.cos(pitch);
      const dir = _v2.set(Math.sin(this.yaw) * cp, -Math.sin(pitch), Math.cos(this.yaw) * cp);
      const piv = _v.set(c.pos.x, c.pos.y + 1.8, c.pos.z);
      if (!this.carPiv) this.carPiv = piv.clone();
      this.carPiv.x = damp(this.carPiv.x, piv.x, 14, dt); this.carPiv.z = damp(this.carPiv.z, piv.z, 14, dt); this.carPiv.y = damp(this.carPiv.y, piv.y, 6, dt);
      const back = _tb.copy(dir).negate();
      let want = d; const hitD = this.phys.raycast(this.carPiv, back, d + 0.3, this.hit, (cc) => cc.tag !== 'car' && cc.tag !== 'post' && cc.tag !== 'tree');
      if (hitD < d + 0.3) want = Math.max(1.2, hitD - 0.3);
      P.copy(this.carPiv).addScaledVector(back, want);
      const gy = this.phys.groundAt(P.x, P.z, P.y + 0.3, 0); if (gy > -1e8 && P.y < gy + 0.4) P.y = gy + 0.4;
      _m.lookAt(P, _t.copy(this.carPiv).addScaledVector(dir, 4), UP); Q.setFromRotationMatrix(_m);
      this.fov = damp(this.fov, this.fovBase + Math.min(Math.abs(c.speed), 32) * 0.35, 2.5, dt);
    } else if (this.mode === 'shot' && this.shot) {
      const s = this.shot;
      if (s.follow) s.follow(s, dt);
      P.copy(s.pos); _m.lookAt(P, s.look, UP); Q.setFromRotationMatrix(_m);
      this.fov = damp(this.fov, s.fov || 50, 2, dt);
    }

    // blend from the pose at the last mode switch
    if (this.blend > 0) {
      this.blend = Math.max(0, this.blend - dt / this.blendDur);
      const k = 1 - this.blend, e = k * k * (3 - 2 * k);
      this.cam.position.lerpVectors(this.from.p, P, e);
      this.cam.quaternion.slerpQuaternions(this.from.q, Q, e);
    } else { this.cam.position.copy(P); this.cam.quaternion.copy(Q); }

    // trauma shake
    this.trauma = Math.max(0, this.trauma - dt * 0.9);
    if (this.trauma > 0.001) {
      const s = this.trauma * this.trauma, t = this.t * 23;
      this.cam.position.x += (Math.sin(t * 1.1) + Math.sin(t * 2.3)) * 0.03 * s;
      this.cam.position.y += (Math.sin(t * 1.7 + 1) + Math.sin(t * 3.1)) * 0.03 * s;
      _q.setFromAxisAngle(_v.set(0, 0, 1).applyQuaternion(this.cam.quaternion), Math.sin(t * 1.3 + 2) * 0.02 * s);
      this.cam.quaternion.premultiply(_q);
    }
    // a broadcast shot may clip what stands right before its lens (seats, rails) so the play is never hidden
    { this._near0 ??= this.cam.near; const nw = this.mode === 'shot' && this.shot?.near ? this.shot.near : this._near0; if (Math.abs(this.cam.near - nw) > 1e-3) { this.cam.near = nw; this.cam.updateProjectionMatrix(); } }
    if (Math.abs(this.cam.fov - this.fov) > 0.01) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
  }
}
