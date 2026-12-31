// WebXR coordinator for One Nation, Under, ME.
// Target: Meta Quest 2 standalone (Quest Browser) with full bare-hand tracking & mixed left-controller + bare-right-hand input,
// plus PC VR via Quest Link / Air Link.

import * as THREE from 'three';
import { VRQuality } from './vrquality.js';
import { XRHands } from './hands.js';
import { XRLocomotion } from './locomotion.js';
import { XRPanels } from './panels.js';

const SETTINGS_KEY = 'onu.xr.settings.v1';

const DEFAULT_SETTINGS = {
  handedness: 'right',    // 'right' | 'left' (menu hand is the opposite hand)
  locomotion: 'teleport', // 'teleport' | 'smooth'
  turnMode: 'snap30',     // 'snap30' | 'snap45' | 'smooth'
  comfortVignette: true,
  seated: false,
  heightOffset: 0,
  quality: 'auto',        // 'auto' | 'quest2' | 'perf' | 'pcvr'
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
}

function createEnterVRButton(onToggle) {
  const existing = document.getElementById('vr-btn');
  if (existing) existing.remove();
  const btn = document.createElement('button');
  btn.id = 'vr-btn';
  btn.type = 'button';
  btn.textContent = 'Enter VR';
  btn.setAttribute('aria-label', 'Enter Virtual Reality');
  Object.assign(btn.style, {
    position: 'fixed',
    right: '18px',
    bottom: '18px',
    zIndex: '45',
    display: 'none',
    padding: '10px 18px',
    borderRadius: '10px',
    border: '1px solid rgba(201,164,92,0.65)',
    background: 'rgba(12,16,24,0.88)',
    color: '#e8cf96',
    font: '600 14px/1 system-ui, -apple-system, sans-serif',
    letterSpacing: '0.04em',
    cursor: 'pointer',
    boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
    backdropFilter: 'blur(6px)',
  });
  btn.addEventListener('click', () => onToggle());
  document.body.appendChild(btn);
  return btn;
}

export class WebXRController {
  constructor(G) {
    this.G = G;
    this.settings = loadSettings();
    this.active = false;
    this.supported = false;
    this.session = null;

    this.dolly = new THREE.Group();
    this.dolly.name = 'xr-dolly';
    G.scene.add(this.dolly);

    this.headPos = new THREE.Vector3();
    this._dollyInv = new THREE.Matrix4();
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();

    this.quality = new VRQuality(G);
    this.hands = new XRHands(G.R.r, this.dolly);
    this.locomotion = new XRLocomotion(G, this.dolly, this.settings);
    this.panels = new XRPanels(G, G.scene, this.dolly, this.settings, {
      onExitVR: () => this.exit(),
      onRecenter: () => {
        this.locomotion.calibrateHeight();
        saveSettings(this.settings);
        this.panels.main.markDirty();
      },
      onTurn: (dir) => {
        const deg = this.settings.turnMode === 'snap45' ? 45 : 30;
        this.locomotion.turnBy(dir * deg * Math.PI / 180);
      },
      onSettingsChanged: () => {
        saveSettings(this.settings);
        if (this.active) this.quality.enter(this.settings.quality);
      },
      onFastTravel: (x, y, z) => {
        G.teleport?.(x, y, z);
        this.locomotion.syncFromPlayer();
      },
    });

    // Grabbed prop state
    this._grabbed = { side: null, prop: null, prevPos: new THREE.Vector3() };
    // Teleport target seen while a hand was pinching. On release the hand is usually relaxed (not 'pointing'),
    // and the arc is hidden before the pinchTap is handled, so the release uses the target latched during the pinch.
    this._pinchTele = { left: null, right: null };
    this._aimNpc = null;
    this._savedCameraParent = null;
    this._savedPlayerVis = true;
    this._savedNoMenu = false;

    this.button = createEnterVRButton(() => (this.active ? this.exit() : this.enter()));

    // Bind WebXR renderer lifecycle
    const xr = G.R.r.xr;
    xr.addEventListener('sessionstart', () => this._onSessionStart());
    xr.addEventListener('sessionend', () => this._onSessionEnd());

    this.checkSupport();
    if (navigator.xr && typeof navigator.xr.addEventListener === 'function') {
      navigator.xr.addEventListener('devicechange', () => this.checkSupport());
    }
  }

  async checkSupport() {
    if (!navigator.xr || typeof navigator.xr.isSessionSupported !== 'function') {
      this.supported = false;
      this.button.style.display = 'none';
      return false;
    }
    try {
      const ok = await navigator.xr.isSessionSupported('immersive-vr');
      this.supported = !!ok;
      this.button.style.display = ok ? 'block' : 'none';
      return this.supported;
    } catch (e) {
      this.supported = false;
      this.button.style.display = 'none';
      return false;
    }
  }

  async enter() {
    if (this.active || !navigator.xr) return false;
    try {
      // Configure framebuffer scale BEFORE starting session
      this.quality.prepareSession(this.settings.quality);
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['hand-tracking', 'local-floor', 'bounded-floor'],
      });
      this.session = session;
      session.addEventListener('end', () => {
        this.session = null;
      }, { once: true });
      await this.G.R.r.xr.setSession(session);
      return true;
    } catch (e) {
      console.warn('WebXR enter failed:', e);
      this.G.ui?.toast?.('Could not enter VR: ' + (e?.message || 'unsupported'), '', 3500);
      return false;
    }
  }

  async exit() {
    if (this.session) {
      try { await this.session.end(); } catch (e) { /* already ended */ }
      this.session = null;
    }
  }

  _onSessionStart() {
    const G = this.G;
    this.active = true;
    this.button.textContent = 'Exit VR';

    // Prevent pointer-lock release from opening the desktop pause menu
    this._savedNoMenu = !!G._noMenuOnUnlock;
    G._noMenuOnUnlock = true;
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch (e) { /* ignore */ }
    }

    // Reparent camera into XR dolly cleanly
    this._savedCameraParent = G.camera.parent;
    this.locomotion.syncFromPlayer();
    G.camera.position.set(0, 0, 0);
    G.camera.rotation.set(0, 0, 0);
    this.dolly.add(G.camera);

    // Hide player body mesh in 1st-person VR so you don't see inside your own head
    if (G.player?.mesh) {
      this._savedPlayerVis = G.player.mesh.visible;
      G.player.mesh.visible = false;
    }

    // Apply Quest 2 / PC VR quality profile
    this.quality.enter(this.settings.quality);
    this.locomotion.attach(G.scene, G.camera);
    this.panels.setVisible(true);
  }

  _onSessionEnd() {
    const G = this.G;
    this.active = false;
    this.button.textContent = 'Enter VR';

    // Release any grabbed prop
    this._grabbed.side = null;
    this._grabbed.prop = null;

    // Detach VR visuals & restore desktop quality
    this.panels.setVisible(false);
    this.locomotion.detach(G.scene, G.camera);
    this.quality.exit();

    // Restore camera back to scene so desktop CameraRig resumes seamlessly
    if (this._savedCameraParent && this._savedCameraParent !== this.dolly) {
      this._savedCameraParent.add(G.camera);
    } else {
      G.scene.add(G.camera);
    }

    // Restore player mesh & menu unlock guard
    if (G.player?.mesh) G.player.mesh.visible = this._savedPlayerVis;
    G._noMenuOnUnlock = this._savedNoMenu;
    if (G.R) G.R.resize();
  }

  _findAimedNPC(origin, dir, maxD = 8.5) {
    const list = this.G.cast?.list;
    if (!list) return null;
    let best = null, bestD = maxD;
    for (const n of list) {
      if (!n.shown || n.state === 'gone' || n.noTalk || !n.pos) continue;
      // Sphere around torso/head at y + 1.25, radius 0.55
      const cx = n.pos.x, cy = n.pos.y + 1.25, cz = n.pos.z;
      const vx = cx - origin.x, vy = cy - origin.y, vz = cz - origin.z;
      const proj = vx * dir.x + vy * dir.y + vz * dir.z;
      if (proj < 0.3 || proj > bestD) continue;
      const d2 = (vx * vx + vy * vy + vz * vz) - proj * proj;
      if (d2 <= 0.55 * 0.55) {
        bestD = proj;
        best = n;
      }
    }
    return best;
  }

  _findGrabbableProp(pos, maxR = 0.65) {
    const list = this.G.props?.list;
    if (!list) return null;
    let best = null, bestD = maxR;
    for (const pr of list) {
      if (!pr.pos) continue;
      const d = pr.pos.distanceTo(pos);
      if (d < bestD) { bestD = d; best = pr; }
    }
    return best;
  }

  update(dt, t, ms, now) {
    if (!this.active) return;
    const G = this.G;

    // 1. Update headset world position for main.js (sky, rooms, streaming)
    G.camera.getWorldPosition(this.headPos);
    this.dolly.updateMatrixWorld(true);
    this._dollyInv.copy(this.dolly.matrixWorld).invert();

    // 2. Update quality auto-budgeter
    this.quality.track(ms, now);

    // 3. Update hands, controllers, mixed input & gestures
    this.hands.update(now, this.headPos, this._dollyInv);

    // 4. Update stick locomotion, snap/smooth turn, height & comfort vignette
    this.locomotion.update(dt, this.hands, G.camera);

    // 5. Determine primary aiming ray (dominant hand, or whichever side is connected)
    const domSide = this.settings.handedness === 'left' ? 'left' : 'right';
    const altSide = domSide === 'left' ? 'right' : 'left';
    const aimHand = this.hands.sides[domSide].rayActive
      ? this.hands.sides[domSide]
      : (this.hands.sides[altSide].rayActive ? this.hands.sides[altSide] : null);

    // 6. Raycast UI panels first, then NPCs, then teleport arc
    let panelHit = null;
    if (aimHand) {
      panelHit = this.panels.raycastPanels(aimHand.rayOrigin, aimHand.rayDir);
      this.panels.handleHover(panelHit);
      if (panelHit) {
        this.hands.setRayLength(aimHand.side, panelHit.distance, !!panelHit.button);
      }
    } else {
      this.panels.handleHover(null);
    }

    this._aimNpc = (!panelHit && aimHand) ? this._findAimedNPC(aimHand.rayOrigin, aimHand.rayDir) : null;

    // Teleport arc: show when aiming downward/forward with no UI hit and no NPC target
    const showArc = !panelHit && !this._aimNpc && !!aimHand &&
      this.settings.locomotion !== 'smooth' &&
      !this.panels.activeView &&
      (aimHand.pointing || aimHand.mode === 'controller' || aimHand.pinching);
    this.locomotion.updateTeleportArc(aimHand?.rayOrigin, aimHand?.rayDir, showArc);
    for (const sd of ['left', 'right']) {
      const hs = this.hands.sides[sd];
      if (!hs.pinching) continue;
      if (aimHand === hs && this.locomotion.validTeleport && !panelHit) {
        this._pinchTele[sd] = this.locomotion.teleportTarget.clone();
      } else if (panelHit && aimHand === hs) {
        this._pinchTele[sd] = null; // aiming at UI: this pinch is a selection, not a teleport
      }
    }

    // 7. Build VR interaction prompt ("Press E" -> "Pinch to ...")
    let promptText = '';
    if (panelHit?.button) {
      promptText = 'Pinch · ' + panelHit.button.label;
    } else if (this._aimNpc) {
      promptText = 'Pinch · Talk to ' + (this._aimNpc.p?.name || this._aimNpc.name || 'Citizen');
    } else {
      const f = G.focus?.();
      if (f) promptText = `Pinch · ${f.verb}${f.who ? ' ' + f.who : ''}`;
    }

    // 8. Process gesture events (pinchTap, pinchHold, back, menuToggle)
    const events = this.hands.consumeEvents();
    for (const ev of events) {
      if (ev.type === 'menuToggle') {
        this.panels.toggleWristMenu(true);
      } else if (ev.type === 'back') {
        if (this.panels.activeView) this.panels.closeView();
        else if (this.panels.wristPinned) this.panels.toggleWristMenu(true);
      } else if (ev.type === 'pinchTap') {
        // A pinch-and-hold that grabbed a prop ends as a release, not as a select
        if (this._grabReleasedSide === ev.side) {
          this._grabReleasedSide = null;
          this._pinchTele[ev.side] = null;
          continue;
        }
        // Priority: 1. UI Panel button, 2. Aimed NPC, 3. World focus ("Press E"), 4. Teleport
        const evHit = ev.origin && ev.dir ? this.panels.raycastPanels(ev.origin, ev.dir) : panelHit;
        if (evHit && this.panels.handlePinchSelect(evHit, G.camera)) {
          continue;
        }
        const npc = (ev.origin && ev.dir) ? this._findAimedNPC(ev.origin, ev.dir) : this._aimNpc;
        if (npc && G.act) {
          G.act({ kind: 'npc', npc });
          continue;
        }
        const f = G.focus?.();
        if (f && G.act && !this.locomotion.validTeleport) {
          G.act(f);
          continue;
        }
        const latched = this._pinchTele[ev.side];
        this._pinchTele[ev.side] = null;
        if (!this.locomotion.validTeleport && latched && this.settings.locomotion !== 'smooth' && !evHit) {
          this.locomotion.teleportTarget.copy(latched);
          this.locomotion.validTeleport = true;
        }
        if (this.locomotion.validTeleport) {
          this.locomotion.executeTeleport();
        }
      } else if (ev.type === 'pinchHoldStart') {
        const pr = this._findGrabbableProp(ev.pos);
        if (pr) {
          this._grabbed.side = ev.side;
          this._grabbed.prop = pr;
          this._grabbed.prevPos.copy(ev.pos);
        }
      } else if (ev.type === 'pinchHoldEnd') {
        if (this._grabbed.side === ev.side) {
          // pinchTap for this release follows in the same batch: remember the grab so it is not also a select/teleport
          this._grabReleasedSide = ev.side;
          this._grabbed.side = null;
          this._grabbed.prop = null;
        }
      }
    }

    // 9. Move grabbed prop with pinching hand
    if (this._grabbed.prop && this._grabbed.side) {
      const h = this.hands.sides[this._grabbed.side];
      if (h?.pinching) {
        const pr = this._grabbed.prop;
        this._tmpV.copy(h.pinchPos).sub(this._grabbed.prevPos).divideScalar(Math.max(0.008, dt));
        pr.pos.copy(h.pinchPos);
        if (pr.vel) pr.vel.copy(this._tmpV).clampLength(0, 6);
        if (pr.mesh) pr.mesh.position.copy(pr.pos);
        this._grabbed.prevPos.copy(h.pinchPos);
      } else {
        this._grabbed.side = null;
        this._grabbed.prop = null;
      }
    }

    // 10. Update world-space panels
    this.panels.update(now, G.camera, this.hands, promptText);
  }
}

export function initWebXR(G) {
  if (!G || !G.R?.r || !G.scene || !G.camera) return null;
  if (G.xr) return G.xr;
  const xr = new WebXRController(G);
  G.xr = xr;
  return xr;
}
