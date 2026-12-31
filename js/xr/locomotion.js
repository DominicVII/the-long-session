// WebXR locomotion & comfort: parabolic teleport (default), smooth locomotion, snap/smooth turn,
// comfort vignette, seated mode, and height calibration. Supports bare hands & mixed controller+hand input.

import * as THREE from 'three';

const ARC_STEPS = 24;
const ARC_SPEED = 9.2;
const ARC_GRAVITY = 13.5;
const ARC_DT = 0.065;
const MAX_TELEPORT_DIST = 16;

function makeComfortVignette() {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uStrength: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        if (uStrength <= 0.001) discard;
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float inner = mix(0.85, 0.38, uStrength);
        float a = smoothstep(inner, inner + 0.42, r) * min(0.92, uStrength * 0.95);
        gl_FragColor = vec4(0.02, 0.025, 0.04, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9999;
  mesh.visible = false;
  mesh.name = 'xr-comfort-vignette';
  return mesh;
}

export class XRLocomotion {
  constructor(G, dolly, settings) {
    this.G = G;
    this.dolly = dolly;
    this.settings = settings;

    this.validTeleport = false;
    this.teleportTarget = new THREE.Vector3();
    this.vignetteLevel = 0;
    this._vignettePulse = 0;
    this._snapCooldown = 0;
    this._yawOffset = 0;

    // Parabolic teleport arc line (in world space, added to scene)
    const pts = new Float32Array(ARC_STEPS * 3);
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.arcLine = new THREE.Line(
      arcGeo,
      new THREE.LineBasicMaterial({ color: 0x7fe8a8, transparent: true, opacity: 0.85 })
    );
    this.arcLine.frustumCulled = false;
    this.arcLine.visible = false;

    // Ground landing marker (outer ring + inner soft disc)
    this.marker = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.32, 28),
      new THREE.MeshBasicMaterial({ color: 0xe8cf96, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 24),
      new THREE.MeshBasicMaterial({ color: 0x7fe8a8, side: THREE.DoubleSide, transparent: true, opacity: 0.32 })
    );
    disc.rotation.x = -Math.PI / 2;
    this.marker.add(ring, disc);
    this.marker.visible = false;

    this.vignette = makeComfortVignette();

    this._p0 = new THREE.Vector3();
    this._p1 = new THREE.Vector3();
    this._seg = new THREE.Vector3();
    this._vel = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._hit = { point: null, normal: null, col: null };
  }

  attach(scene, camera) {
    scene.add(this.arcLine, this.marker);
    camera.add(this.vignette);
  }

  detach(scene, camera) {
    scene.remove(this.arcLine, this.marker);
    camera.remove(this.vignette);
    this.arcLine.visible = false;
    this.marker.visible = false;
    this.vignette.visible = false;
  }

  // Sync dolly to current player position/yaw when entering VR
  syncFromPlayer() {
    const p = this.G.player?.body?.pos;
    if (!p) return;
    this._yawOffset = this.G.player.yaw ?? 0;
    this.dolly.position.set(p.x, p.y + this._effectiveHeightOffset(), p.z);
    this.dolly.rotation.set(0, this._yawOffset, 0);
  }

  _effectiveHeightOffset() {
    return (this.settings.seated ? 0.35 : 0) + (this.settings.heightOffset || 0);
  }

  calibrateHeight() {
    const camLocalY = this.G.camera?.position?.y || 1.5;
    const targetEye = 1.65;
    const seatedBoost = this.settings.seated ? 0.35 : 0;
    const delta = Math.max(-0.45, Math.min(0.65, targetEye - camLocalY - seatedBoost));
    this.settings.heightOffset = +delta.toFixed(2);
    return this.settings.heightOffset;
  }

  turnBy(radians) {
    this._yawOffset += radians;
    this.dolly.rotation.y = this._yawOffset;
    if (this.G.player) this.G.player.yaw = this._yawOffset;
    if (this.settings.comfortVignette) this._vignettePulse = Math.max(this._vignettePulse, 0.55);
  }

  // Project parabolic arc from rayOrigin along rayDir and test against G.phys
  updateTeleportArc(rayOrigin, rayDir, show) {
    this.validTeleport = false;
    if (!show || !rayOrigin || !rayDir) {
      this.arcLine.visible = false;
      this.marker.visible = false;
      return false;
    }

    const phys = this.G.phys;
    const attr = this.arcLine.geometry.attributes.position;
    this._p0.copy(rayOrigin);
    this._vel.copy(rayDir).normalize().multiplyScalar(ARC_SPEED);

    let hitFound = false;
    let lastValidIdx = 0;

    for (let i = 0; i < ARC_STEPS; i++) {
      attr.setXYZ(i, this._p0.x, this._p0.y, this._p0.z);
      lastValidIdx = i;
      if (hitFound) continue;

      this._p1.copy(this._p0).addScaledVector(this._vel, ARC_DT);
      this._vel.y -= ARC_GRAVITY * ARC_DT;
      this._seg.copy(this._p1).sub(this._p0);
      const segLen = this._seg.length();

      if (segLen > 1e-4) {
        this._seg.divideScalar(segLen);
        const dist = phys ? phys.raycast(this._p0, this._seg, segLen, this._hit) : Infinity;
        if (dist < Infinity && this._hit.point) {
          const ny = this._hit.normal ? this._hit.normal[1] : 1;
          const horizD = Math.hypot(this._hit.point.x - rayOrigin.x, this._hit.point.z - rayOrigin.z);
          if (ny > 0.65 && horizD <= MAX_TELEPORT_DIST) {
            this.validTeleport = true;
            this.teleportTarget.copy(this._hit.point);
          }
          this._p0.copy(this._hit.point);
          hitFound = true;
          continue;
        }
      }

      // Ground-plane fallback (y = player feet y or 0) when outdoors over open plaza/ground
      const floorY = this.G.player?.body?.pos?.y ?? 0;
      if (this._p0.y >= floorY && this._p1.y <= floorY && this._p0.y !== this._p1.y) {
        const f = (this._p0.y - floorY) / (this._p0.y - this._p1.y);
        const hx = this._p0.x + (this._p1.x - this._p0.x) * f;
        const hz = this._p0.z + (this._p1.z - this._p0.z) * f;
        const horizD = Math.hypot(hx - rayOrigin.x, hz - rayOrigin.z);
        if (horizD <= MAX_TELEPORT_DIST) {
          this.validTeleport = true;
          this.teleportTarget.set(hx, floorY, hz);
          this._p0.set(hx, floorY, hz);
          hitFound = true;
          continue;
        }
      }

      this._p0.copy(this._p1);
    }

    // Clamp remaining arc vertices to hit point
    for (let i = lastValidIdx; i < ARC_STEPS; i++) {
      attr.setXYZ(i, this._p0.x, this._p0.y, this._p0.z);
    }
    attr.needsUpdate = true;

    this.arcLine.visible = true;
    this.arcLine.material.color.setHex(this.validTeleport ? 0x7fe8a8 : 0xc8553d);
    this.marker.visible = this.validTeleport;
    if (this.validTeleport) {
      this.marker.position.set(this.teleportTarget.x, this.teleportTarget.y + 0.03, this.teleportTarget.z);
    }
    return this.validTeleport;
  }

  executeTeleport() {
    if (!this.validTeleport) return false;
    const p = this.G.player;
    const t = this.teleportTarget;
    if (p?.body?.pos) {
      p.body.pos.set(t.x, t.y, t.z);
      p.body.vel.set(0, 0, 0);
      if (p.mesh) p.mesh.position.copy(p.body.pos);
    }
    this.dolly.position.set(t.x, t.y + this._effectiveHeightOffset(), t.z);
    if (this.settings.comfortVignette) this._vignettePulse = 0.85;
    return true;
  }

  // Smooth movement & snap/smooth turning from controller sticks (including mixed left-controller + bare-right-hand!)
  update(dt, hands, camera) {
    this._snapCooldown = Math.max(0, this._snapCooldown - dt);
    const L = hands.sides.left;
    const R = hands.sides.right;
    const hasLeftCtrl = L.connected && L.mode === 'controller';
    const hasRightCtrl = R.connected && R.mode === 'controller';

    let moveX = 0, moveY = 0, turnX = 0;

    if (hasLeftCtrl && hasRightCtrl) {
      // Dual controllers: left stick moves, right stick turns
      moveX = L.axes[2] || 0;
      moveY = -(L.axes[3] || 0);
      turnX = R.axes[2] || 0;
    } else if (hasLeftCtrl && !hasRightCtrl) {
      // Mixed input (Dominic's setup: left controller + bare right hand!)
      // Left stick Y walks forward/back; Left stick X snap-turns (or smooth-turns) so single controller has full navigation!
      moveY = -(L.axes[3] || 0);
      turnX = L.axes[2] || 0;
    } else if (!hasLeftCtrl && hasRightCtrl) {
      // Reverse mixed input (right controller + bare left hand)
      moveY = -(R.axes[3] || 0);
      turnX = R.axes[2] || 0;
    }

    // Apply deadzones
    if (Math.abs(moveX) < 0.18) moveX = 0;
    if (Math.abs(moveY) < 0.18) moveY = 0;
    if (Math.abs(turnX) < 0.25) turnX = 0;

    let moving = false;

    // Smooth locomotion when stick is pushed (works in mixed input even if bare-hand default is teleport!)
    if ((moveX !== 0 || moveY !== 0) && this.G.player?.body) {
      camera.getWorldDirection(this._fwd);
      this._fwd.y = 0;
      if (this._fwd.lengthSq() > 1e-6) this._fwd.normalize();
      else this._fwd.set(0, 0, -1);
      this._right.set(-this._fwd.z, 0, this._fwd.x);

      const speed = 3.2;
      const b = this.G.player.body;
      b.vel.x = (this._fwd.x * moveY + this._right.x * moveX) * speed;
      b.vel.z = (this._fwd.z * moveY + this._right.z * moveX) * speed;
      this.G.phys?.moveBody(b, dt);
      if (this.G.player.mesh) this.G.player.mesh.position.copy(b.pos);
      this.dolly.position.set(b.pos.x, b.pos.y + this._effectiveHeightOffset(), b.pos.z);
      moving = true;
    } else if (this.G.player?.body) {
      // Keep dolly Y synced to heightOffset / seated toggle
      const b = this.G.player.body;
      this.dolly.position.set(b.pos.x, b.pos.y + this._effectiveHeightOffset(), b.pos.z);
    }

    // Turning (snap 30° / 45° or smooth)
    if (turnX !== 0) {
      const mode = this.settings.turnMode || 'snap30';
      if (mode === 'smooth') {
        this.turnBy(-turnX * 1.85 * dt);
        moving = true;
      } else if (this._snapCooldown <= 0 && Math.abs(turnX) > 0.55) {
        const deg = mode === 'snap45' ? 45 : 30;
        this.turnBy((turnX > 0 ? -deg : deg) * Math.PI / 180);
        this._snapCooldown = 0.28;
      }
    }

    // Sync player yaw to HMD forward so NPCs face us and prompts find who we look at
    if (this.G.player) {
      camera.getWorldDirection(this._fwd);
      this.G.player.yaw = Math.atan2(this._fwd.x, this._fwd.z);
    }

    // Comfort vignette fade
    this._vignettePulse = Math.max(0, this._vignettePulse - dt * 2.8);
    const wantVig = this.settings.comfortVignette ? Math.max(moving ? 0.52 : 0, this._vignettePulse) : 0;
    this.vignetteLevel += (wantVig - this.vignetteLevel) * Math.min(1, dt * 12);
    this.vignette.material.uniforms.uStrength.value = this.vignetteLevel;
    this.vignette.visible = this.vignetteLevel > 0.01;
  }
}
