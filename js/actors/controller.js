// The player: camera-relative movement with inertia, turn-rate-limited facing, jumping, landing,
// stairs, prop pushing, seats, kneeling and driving. Feeds the procedural animator.
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, wrapAngle, bus } from '../util.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export const SPEEDS = { slow: 1.05, walk: 1.85, run: 4.7, sprint: 6.3 };

export class Player {
  constructor(rig, anim, phys, props) {
    this.rig = rig; this.anim = anim; this.phys = phys; this.props = props; this.mesh = rig.mesh;
    this.body = { pos: this.mesh.position, vel: new THREE.Vector3(), r: 0.3, h: 1.78 * rig.dims.sc, grounded: true, step: 0.58,   // the Ground's stand tiers rise 0.55: you can climb them and come down again, as they were built to be
    landSpeed: 0 };
    this.yaw = 0; this.state = 'walk'; // walk | seat | kneel | drive | talk | locked
    this.seat = null; this.kneelSpot = null; this.car = null; this.talkTo = null;
    this.stamina = 1; this.sprintHeld = 0; this.coyote = 0; this.jumpBuf = 0;
    this.ctx = { vel: new THREE.Vector3(), grounded: true, ground: (x, z, y) => this.phys.groundAt(x, z, y, 0), look: null, mouth: 0, sit: 0, kneel: 0, drive: 0, talk: 0, clap: 0, wave: 0, write: 0, point: 0, seatTop: null, accel: 0 };
    this.lookTarget = new THREE.Vector3(); this.hasLook = false;
    this.prevPhase = 0; this.surface = 'marble'; this.indoor = true;
    this.lastSpeed = 0; this.waveT = 0; this.saluteT = 0;
    this.head = new THREE.Vector3();
  }

  place(x, y, z, yaw = this.yaw) { this.body.pos.set(x, y, z); this.body.vel.set(0, 0, 0); this.yaw = yaw; this.mesh.rotation.set(0, yaw, 0); this.body.grounded = true; }

  sitOn(seat) { this.state = 'seat'; this.seat = seat; seat.taken = 'you'; this.body.vel.set(0, 0, 0); this._seatFrom = this.body.pos.clone(); }
  stand() {
    if (this.state === 'seat' && this.seat) {
      this.seat.taken = null;
      // step out to the left of the seat, clear of the desk or table in front of it; then the right, the front, the back
      const s = this.seat, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), lx = fz, lz = -fx, fy = s.foot ?? s.y - 0.46, tmp = [];
      const clear = (x, z) => { const gy = this.phys.groundAt(x, z, s.y + 0.6, 0); if (!(gy > -1e8) || Math.abs(gy - fy) > 0.6) return false;
        for (const c of this.phys.query(x - 0.3, z - 0.3, x + 0.3, z + 0.3, tmp)) { if (c.y1 < gy + 0.3 || c.y0 > gy + 1.7) continue; if (c.t === 1 ? Math.hypot(x - c.cx, z - c.cz) < c.r + 0.28 : true) return false; } return true; };
      const tries = [[lx * 0.8, lz * 0.8], [-lx * 0.8, -lz * 0.8], [lx * 1.1 - fx * 0.2, lz * 1.1 - fz * 0.2], [-lx * 1.1 - fx * 0.2, -lz * 1.1 - fz * 0.2], [fx * 0.75, fz * 0.75], [-fx * 0.8, -fz * 0.8]];
      if (s.level) tries.unshift([fx * 0.48, fz * 0.48]);   // on a stand, you rise into the row in front of your own bench
      let x = this._seatFrom.x, z = this._seatFrom.z;
      for (const [dx, dz] of tries) if (clear(s.x + dx, s.z + dz)) { x = s.x + dx; z = s.z + dz; break; }
      this.body.pos.set(x, this.phys.groundAt(x, z, s.y + 0.6, 0), z);
      this.yaw = s.yaw; this.body.grounded = true;
    }
    this.state = 'walk'; this.seat = null; this.kneelSpot = null;
  }
  kneelAt(spot) { this.state = 'kneel'; this.kneelSpot = spot; this.body.vel.set(0, 0, 0); }

  // inp: {x,y,mag}, camYaw, flags {sprint, slow, jump, firstPerson}
  update(dt, inp, camYaw, flags) {
    const b = this.body, a = this.anim, ctx = this.ctx;
    ctx.sit = 0; ctx.kneel = 0; ctx.drive = 0; ctx.seatTop = null; ctx.write = 0; ctx.point = 0;
    if (this.waveT > 0) { this.waveT -= dt; ctx.wave = 1; } else ctx.wave = 0;
    if (this.saluteT > 0) { this.saluteT -= dt; ctx.salute = 1; } else ctx.salute = 0;

    if (this.state === 'seat' && this.seat) {
      const s = this.seat;
      b.pos.x = damp(b.pos.x, s.x, 10, dt); b.pos.z = damp(b.pos.z, s.z, 10, dt); b.pos.y = damp(b.pos.y, s.foot ?? s.y - 0.46, 10, dt);
      this.yaw = dampAngle(this.yaw, s.yaw, 10, dt);
      ctx.sit = 1; ctx.seatTop = s.y; ctx.write = s.kind === 'desk' && flags.writing ? 1 : 0;
      ctx.vel.set(0, 0, 0); ctx.grounded = true; b.vel.set(0, 0, 0);
      if (inp.mag > 0.5 || flags.jump) this.stand();
    } else if (this.state === 'kneel' && this.kneelSpot) {
      const s = this.kneelSpot;
      b.pos.x = damp(b.pos.x, s.x, 6, dt); b.pos.z = damp(b.pos.z, s.z, 6, dt);
      this.yaw = dampAngle(this.yaw, s.yaw, 6, dt);
      ctx.kneel = 1; ctx.vel.set(0, 0, 0); ctx.grounded = true;
      if (inp.mag > 0.5 && !this.kneelLocked) this.stand();
    } else if (this.state === 'drive' && this.car) {
      ctx.drive = 1; ctx.seatTop = this.car.seatTop(); ctx.vel.set(0, 0, 0); ctx.grounded = true;
      ctx.steer = this.car.steer;
    } else if (this.state === 'locked' || this.state === 'talk') {
      b.vel.x = damp(b.vel.x, 0, 10, dt); b.vel.z = damp(b.vel.z, 0, 10, dt);
      this.phys.moveBody(b, dt);
      if (this.talkTo) { const t = this.talkTo; const want = Math.atan2(t.x - b.pos.x, t.z - b.pos.z); this.yaw = dampAngle(this.yaw, want, 5, dt); }
      ctx.vel.copy(b.vel); ctx.grounded = b.grounded;
    } else {
      // ---- walking
      const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = -Math.cos(camYaw), rz = Math.sin(camYaw);
      let wx = fx * inp.y + rx * inp.x, wz = fz * inp.y + rz * inp.x;
      const wl = Math.hypot(wx, wz); if (wl > 1e-3) { wx /= wl; wz /= wl; }
      // speed: analog magnitude walks→runs; sprint drains stamina; slow-walk modifier
      let target;
      if (flags.slow) target = SPEEDS.slow * inp.mag;
      else if (flags.sprint && this.stamina > 0.05) { target = (this.sprintHeld > 1.6 ? SPEEDS.sprint : SPEEDS.run) * inp.mag; this.sprintHeld += dt; }
      else target = (inp.mag > 0.85 && flags.analog ? lerp(SPEEDS.walk, SPEEDS.run, (inp.mag - 0.85) / 0.15) : SPEEDS.walk * Math.min(1, inp.mag * 1.15));
      if (!flags.sprint) this.sprintHeld = 0;
      if (flags.sprint && inp.mag > 0.2) this.stamina = Math.max(0, this.stamina - dt * (this.sprintHeld > 1.6 ? 0.09 : 0.03));
      else this.stamina = Math.min(1, this.stamina + dt * 0.12);
      if (flags.indoorCalm && !flags.sprint) target = Math.min(target, SPEEDS.walk);
      const tvx = wx * target, tvz = wz * target;
      // inertia: accelerate quicker than decelerate at low speed; sharp reversals bleed speed first
      const cur = Math.hypot(b.vel.x, b.vel.z);
      const dot = cur > 0.1 && target > 0.1 ? (b.vel.x * tvx + b.vel.z * tvz) / (cur * target) : 1;
      let k = target > cur ? (b.grounded ? 7.5 : 1.2) : (b.grounded ? 9 : 0.8);
      if (dot < -0.3 && cur > 2.5) k = 5; // plant and turn
      const px = b.vel.x, pz = b.vel.z;
      b.vel.x = damp(b.vel.x, tvx, k, dt); b.vel.z = damp(b.vel.z, tvz, k, dt);
      ctx.accel = ((b.vel.x - px) * Math.sin(this.yaw) + (b.vel.z - pz) * Math.cos(this.yaw)) / Math.max(dt, 1e-3);
      // jump with coyote time and buffering
      this.coyote = b.grounded ? 0.12 : Math.max(0, this.coyote - dt);
      this.jumpBuf = flags.jump ? 0.15 : Math.max(0, this.jumpBuf - dt);
      if (this.jumpBuf > 0 && this.coyote > 0 && !flags.noJump) { b.vel.y = 5.4; b.grounded = false; this.coyote = 0; this.jumpBuf = 0; bus.emit('jump'); }
      const wasG = b.grounded;
      this.phys.moveBody(b, dt);
      if (!wasG && b.grounded && b.landSpeed > 4.5) { a.landT = clamp(b.landSpeed / 9, 0.4, 1); bus.emit('land', b.landSpeed); }
      // stop running into walls
      if (b.blocked) { b.vel.x *= Math.exp(-6 * dt); b.vel.z *= Math.exp(-6 * dt); }
      // facing
      const sp = Math.hypot(b.vel.x, b.vel.z);
      if (flags.firstPerson) this.yaw = dampAngle(this.yaw, camYaw, 18, dt);
      else if (sp > 0.15 && inp.mag > 0.05) {
        const want = Math.atan2(b.vel.x * 0.4 + wx * target * 0.6, b.vel.z * 0.4 + wz * target * 0.6);
        const maxTurn = lerp(11, 6.5, clamp(sp / SPEEDS.sprint, 0, 1)) * dt;
        const dy = clamp(wrapAngle(want - this.yaw), -maxTurn, maxTurn);
        this.yaw += dy;
      }
      this.props?.pushFrom(b.pos, b.vel, b.r, 1);
      ctx.vel.copy(b.vel); ctx.grounded = b.grounded;
    }
    this.mesh.rotation.set(0, this.yaw, 0);

    // look target: what the player is looking at (camera aim) or the conversation partner
    if (this.hasLook) ctx.look = this.lookTarget; else ctx.look = null;
    a.update(dt, ctx);
    this.rig.bones.head.getWorldPosition(this.head);

    // footsteps from the gait phase
    const ph = a.phase, sp = Math.hypot(ctx.vel.x, ctx.vel.z);
    if (sp > 0.3 && b.grounded && this.state === 'walk') {
      const crossed = (this.prevPhase < 0.5 && ph >= 0.5) || ph < this.prevPhase;
      if (crossed) bus.emit('step', { x: b.pos.x, y: b.pos.y, z: b.pos.z, speed: sp, surface: this.surface, indoor: this.indoor, player: true });
    }
    this.prevPhase = ph;
    this.lastSpeed = sp;
  }
}
