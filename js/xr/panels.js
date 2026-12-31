// World-space VR UI panels rendered to crisp high-DPI CanvasTextures for Quest 2 legibility.
// Includes: Wrist Menu (left palm-up), Floating HUD/Prompt pill, Map, Phone, Journal, VR Settings, and NPC Dialogue.

import * as THREE from 'three';

const BG = '#0d111a';
const BG_CARD = '#161d2b';
const BG_BTN = '#1d2638';
const BG_BTN_HOV = '#2f3d57';
const BG_BTN_PRI = '#3b2e16';
const GOLD = '#c9a45c';
const GOLD_HI = '#e8cf96';
const TEXT = '#f1ece2';
const DIM = '#a7a093';
const GREEN = '#6fd195';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(ctx, text, maxW, maxLines = 6) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

class CanvasPanel {
  constructor(widthM, heightM, resW, resH, name) {
    this.widthM = widthM;
    this.heightM = heightM;
    this.resW = resW;
    this.resH = resH;
    this.canvas = document.createElement('canvas');
    this.canvas.width = resW;
    this.canvas.height = resH;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.magFilter = THREE.LinearFilter;

    const geo = new THREE.PlaneGeometry(widthM, heightM);
    const mat = new THREE.MeshBasicMaterial({
      map: this.tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = name;
    this.mesh.visible = false;
    this.mesh.renderOrder = 50;
    this.buttons = [];
    this.hoveredId = null;
    this._dirty = true;
  }

  hitButtonAtUV(uv) {
    if (!uv) return null;
    const px = uv.x * this.resW;
    const py = (1 - uv.y) * this.resH;
    for (const b of this.buttons) {
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b;
    }
    return null;
  }

  drawButton(b, hovered = false) {
    const ctx = this.ctx;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = hovered ? BG_BTN_HOV : (b.primary ? BG_BTN_PRI : BG_BTN);
    ctx.fill();
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.strokeStyle = hovered ? GOLD_HI : (b.primary ? GOLD : 'rgba(201,164,92,0.42)');
    ctx.stroke();

    ctx.fillStyle = hovered ? '#ffffff' : (b.accent || TEXT);
    ctx.font = `600 ${b.fontSize || 24}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = b.align || 'center';
    ctx.textBaseline = 'middle';
    const tx = b.align === 'left' ? b.x + 20 : b.x + b.w / 2;
    ctx.fillText(b.label, tx, b.y + b.h / 2, b.w - 28);
  }

  markDirty() { this._dirty = true; }

  upload() {
    this.tex.needsUpdate = true;
    this._dirty = false;
  }
}

export class XRPanels {
  constructor(G, scene, dolly, settings, callbacks) {
    this.G = G;
    this.scene = scene;
    this.dolly = dolly;
    this.settings = settings;
    this.cb = callbacks; // { onExitVR, onRecenter, onTurn, onSettingsChanged, onFastTravel }

    // 1. Wrist menu (attached in world space near left wrist when palm-up or toggled)
    this.wrist = new CanvasPanel(0.36, 0.28, 640, 500, 'xr-wrist-menu');
    this.wristOpen = false;
    this.wristPinned = false;

    // 2. Main floating panel (Map / Phone / Journal / Settings / Dialogue)
    this.main = new CanvasPanel(1.12, 0.72, 1024, 660, 'xr-main-panel');
    this.activeView = null; // null | 'map' | 'phone' | 'journal' | 'settings' | 'dialogue'

    // 3. Compact HUD & interaction prompt bar
    this.hud = new CanvasPanel(0.64, 0.13, 768, 156, 'xr-hud-bar');

    this.scene.add(this.wrist.mesh, this.main.mesh, this.hud.mesh);

    this.raycaster = new THREE.Raycaster();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._lastHudRedraw = 0;
    this._lastMainRedraw = 0;
    this._lastDialogKey = '';
  }

  setVisible(on) {
    this.hud.mesh.visible = !!on;
    if (!on) {
      this.wrist.mesh.visible = false;
      this.main.mesh.visible = false;
      this.activeView = null;
      this.wristOpen = false;
      this.wristPinned = false;
    }
  }

  openView(view, camera) {
    this.activeView = view;
    this.main.mesh.visible = !!view;
    this.main.hoveredId = null;
    if (view && camera) {
      this._placeMainInFront(camera, view === 'dialogue');
    }
    this.main.markDirty();
  }

  closeView() {
    if (this.activeView === 'dialogue' && this.G.ui?.layers?.has('dialog')) {
      // If dialogue has a close/last choice, don't force-break unless user asks
      this.G.ui.endTalk?.();
    }
    this.activeView = null;
    this.main.mesh.visible = false;
  }

  toggleWristMenu(pin = false) {
    if (pin) {
      this.wristPinned = !this.wristPinned;
      this.wristOpen = this.wristPinned;
    } else {
      this.wristOpen = !this.wristOpen;
      if (!this.wristOpen) this.wristPinned = false;
    }
    this.wrist.mesh.visible = this.wristOpen;
    this.wrist.markDirty();
  }

  _placeMainInFront(camera, nearSpeaker = false) {
    const camPos = this._v1;
    const camFwd = this._v2;
    camera.getWorldPosition(camPos);
    camera.getWorldDirection(camFwd);

    if (nearSpeaker && this.G.talking?.pos) {
      const sp = this.G.talking.pos;
      const dx = sp.x - camPos.x, dz = sp.z - camPos.z;
      const d = Math.hypot(dx, dz) || 1;
      const dist = Math.max(1.15, Math.min(1.65, d - 0.55));
      this.main.mesh.position.set(camPos.x + (dx / d) * dist, camPos.y - 0.06, camPos.z + (dz / d) * dist);
    } else {
      camFwd.y = Math.max(-0.25, Math.min(0.25, camFwd.y));
      camFwd.normalize();
      this.main.mesh.position.copy(camPos).addScaledVector(camFwd, 1.35);
      this.main.mesh.position.y = Math.max(camPos.y - 0.14, 0.85);
    }
    this.main.mesh.lookAt(camPos.x, this.main.mesh.position.y, camPos.z);
  }

  // Test ray against interactive panels; returns { panel, button, distance } or null
  raycastPanels(origin, dir) {
    const targets = [];
    if (this.wrist.mesh.visible) targets.push(this.wrist.mesh);
    if (this.main.mesh.visible) targets.push(this.main.mesh);
    if (!targets.length) return null;

    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.05;
    this.raycaster.far = 4.5;
    const hits = this.raycaster.intersectObjects(targets, false);
    if (!hits.length) return null;

    const hit = hits[0];
    const panel = hit.object === this.wrist.mesh ? this.wrist : this.main;
    const button = panel.hitButtonAtUV(hit.uv);
    return { panel, button, distance: hit.distance, point: hit.point };
  }

  handleHover(hit) {
    const panels = [this.wrist, this.main];
    for (const p of panels) {
      const want = (hit && hit.panel === p && hit.button) ? hit.button.id : null;
      if (p.hoveredId !== want) {
        p.hoveredId = want;
        p.markDirty();
      }
    }
  }

  handlePinchSelect(hit, camera) {
    if (!hit || !hit.button) return false;
    const b = hit.button;
    if (typeof b.onClick === 'function') {
      b.onClick(camera);
      hit.panel.markDirty();
      return true;
    }
    return false;
  }

  update(now, camera, hands, promptText) {
    const G = this.G;
    const camPos = this._v1;
    const camFwd = this._v2;
    camera.getWorldPosition(camPos);
    camera.getWorldDirection(camFwd);

    // 1. Auto-show dialogue panel whenever desktop UI opens a conversation
    const dialogActive = !!(G.ui?.layers?.has('dialog'));
    if (dialogActive && this.activeView !== 'dialogue') {
      this.openView('dialogue', camera);
    } else if (!dialogActive && this.activeView === 'dialogue') {
      this.activeView = null;
      this.main.mesh.visible = false;
    }

    // 2. Position & open/close Wrist Menu based on menu-hand palm-up (or pinned toggle)
    const menuSide = this.settings.handedness === 'left' ? 'right' : 'left';
    const menuHand = hands.sides[menuSide];
    const shouldShowWrist = this.wristPinned || (menuHand?.connected && menuHand.mode === 'hand' && menuHand.palmUp);
    if (shouldShowWrist !== this.wristOpen) {
      this.wristOpen = shouldShowWrist;
      this.wrist.mesh.visible = shouldShowWrist;
      this.wrist.markDirty();
    }
    if (this.wristOpen) {
      if (menuHand?.connected && menuHand.wristPos.lengthSq() > 0.0001) {
        this.wrist.mesh.position.copy(menuHand.wristPos).add(new THREE.Vector3(0, 0.14, 0));
      } else {
        // Fallback position if pinned without wrist pose
        this._v3.copy(camFwd); this._v3.y = 0; this._v3.normalize();
        const sideSign = menuSide === 'left' ? -1 : 1;
        this.wrist.mesh.position.set(
          camPos.x + this._v3.x * 0.55 - this._v3.z * 0.24 * sideSign,
          camPos.y - 0.18,
          camPos.z + this._v3.z * 0.55 + this._v3.x * 0.24 * sideSign
        );
      }
      this.wrist.mesh.lookAt(camPos);
    }

    // 3. Position compact HUD pill gently below eye-line
    if (this.hud.mesh.visible) {
      this._v3.copy(camFwd); this._v3.y = 0;
      if (this._v3.lengthSq() < 1e-5) this._v3.set(0, 0, -1);
      else this._v3.normalize();
      this.hud.mesh.position.set(
        camPos.x + this._v3.x * 1.45,
        camPos.y - 0.42,
        camPos.z + this._v3.z * 1.45
      );
      this.hud.mesh.lookAt(camPos);
    }

    // 4. Redraw canvases only when dirty or on gentle periodic cadence
    if (this.wrist.mesh.visible && this.wrist._dirty) {
      this._drawWristMenu(camera);
    }

    if (this.activeView === 'dialogue') {
      const dlgKey = (G.ui?.lineEl?.textContent || '') + '|' + (G.ui?.choices?.length || 0);
      if (dlgKey !== this._lastDialogKey) {
        this._lastDialogKey = dlgKey;
        this.main.markDirty();
      }
    }
    if (this.main.mesh.visible && (this.main._dirty || now - this._lastMainRedraw > 800)) {
      this._lastMainRedraw = now;
      this._drawMainPanel(camera);
    }

    if (this.hud.mesh.visible && (this.hud._dirty || now - this._lastHudRedraw > 400 || this._lastPrompt !== promptText)) {
      this._lastHudRedraw = now;
      this._lastPrompt = promptText;
      this._drawHud(promptText);
    }
  }

  _drawWristMenu(camera) {
    const p = this.wrist, ctx = p.ctx, W = p.resW, H = p.resH;
    ctx.clearRect(0, 0, W, H);
    roundRect(ctx, 6, 6, W - 12, H - 12, 22);
    ctx.fillStyle = BG;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = GOLD;
    ctx.stroke();

    ctx.fillStyle = GOLD_HI;
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SOVEREIGN WRIST MENU', 28, 22);

    ctx.fillStyle = DIM;
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Pinch to select', W - 28, 28);

    const openOrClose = (v) => () => {
      if (this.activeView === v) this.closeView();
      else this.openView(v, camera);
    };

    const buttons = [
      { id: 'map',      x: 26,  y: 74,  w: 284, h: 78, label: '🗺  Map & Travel', primary: this.activeView === 'map',      onClick: openOrClose('map') },
      { id: 'phone',    x: 330, y: 74,  w: 284, h: 78, label: '📱  Phone',        primary: this.activeView === 'phone',    onClick: openOrClose('phone') },
      { id: 'journal',  x: 26,  y: 168, w: 284, h: 78, label: '📖  Journal',      primary: this.activeView === 'journal',  onClick: openOrClose('journal') },
      { id: 'settings', x: 330, y: 168, w: 284, h: 78, label: '⚙  VR Settings',   primary: this.activeView === 'settings', onClick: openOrClose('settings') },
      { id: 'turnL',    x: 26,  y: 266, w: 186, h: 72, label: '◀ Turn',           onClick: () => this.cb.onTurn?.(1) },
      { id: 'recenter', x: 226, y: 266, w: 188, h: 72, label: '◎ Recenter',       onClick: () => this.cb.onRecenter?.() },
      { id: 'turnR',    x: 428, y: 266, w: 186, h: 72, label: 'Turn ▶',           onClick: () => this.cb.onTurn?.(-1) },
      { id: 'exit',     x: 26,  y: 368, w: 588, h: 86, label: 'Exit VR  (Return to Desktop)', accent: '#ff9b85', fontSize: 26, onClick: () => this.cb.onExitVR?.() },
    ];
    p.buttons = buttons;
    for (const b of buttons) p.drawButton(b, p.hoveredId === b.id);
    p.upload();
  }

  _drawHud(promptText) {
    const p = this.hud, ctx = p.ctx, W = p.resW, H = p.resH;
    ctx.clearRect(0, 0, W, H);
    roundRect(ctx, 4, 4, W - 8, H - 8, 22);
    ctx.fillStyle = 'rgba(12, 16, 24, 0.86)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = promptText ? GREEN : 'rgba(201,164,92,0.55)';
    ctx.stroke();

    const s = this.G.career?.s;
    const roomName = this.G.room?.name || 'The Capital';
    const day = this.G.clock?.day ?? 1;
    const mins = ((this.G.clock?.minute ?? 540) % 1440 + 1440) % 1440;
    const hh = Math.floor(mins / 60), mm = String(Math.floor(mins % 60)).padStart(2, '0');
    const ap = s ? Math.round(s.approval) + '%' : '--';
    const cash = s ? 'ƒ' + Math.round(s.cash).toLocaleString('en-US') : '--';

    ctx.fillStyle = GOLD_HI;
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`Day ${day} · ${hh}:${mm}  ·  ${roomName}`, 26, 20, W - 52);

    ctx.fillStyle = DIM;
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Approval ${ap}   ·   Purse ${cash}   ·   Left palm up for Wrist Menu`, 26, 56, W - 52);

    if (promptText) {
      ctx.fillStyle = GREEN;
      ctx.font = '700 26px system-ui, -apple-system, sans-serif';
      ctx.fillText('✦  ' + promptText, 26, 100, W - 52);
    } else {
      ctx.fillStyle = '#8b95a5';
      ctx.font = '500 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('Point at floor + pinch to teleport  ·  Point at citizen + pinch to talk', 26, 104, W - 52);
    }
    p.upload();
  }

  _drawMainPanel(camera) {
    const p = this.main, ctx = p.ctx, W = p.resW, H = p.resH;
    ctx.clearRect(0, 0, W, H);
    roundRect(ctx, 8, 8, W - 16, H - 16, 24);
    ctx.fillStyle = BG;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = GOLD;
    ctx.stroke();

    const buttons = [
      { id: 'close', x: W - 148, y: 24, w: 120, h: 52, label: '✕ Close', fontSize: 22, onClick: () => this.closeView() },
    ];

    if (this.activeView === 'map') this._drawMapView(ctx, W, H, buttons);
    else if (this.activeView === 'phone') this._drawPhoneView(ctx, W, H, buttons);
    else if (this.activeView === 'journal') this._drawJournalView(ctx, W, H, buttons);
    else if (this.activeView === 'settings') this._drawSettingsView(ctx, W, H, buttons);
    else if (this.activeView === 'dialogue') this._drawDialogueView(ctx, W, H, buttons);

    p.buttons = buttons;
    for (const b of buttons) p.drawButton(b, p.hoveredId === b.id);
    p.upload();
  }

  _drawHeader(ctx, title, subtitle) {
    ctx.fillStyle = GOLD_HI;
    ctx.font = '700 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 34, 28);
    if (subtitle) {
      ctx.fillStyle = DIM;
      ctx.font = '500 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(subtitle, 34, 72);
    }
  }

  _drawMapView(ctx, W, H, buttons) {
    const pos = this.G.player?.body?.pos;
    const room = this.G.room?.name || 'The Capital';
    this._drawHeader(ctx, 'SOVEREIGN MAP & FAST TRAVEL', `Current: ${room} (${pos ? Math.round(pos.x) + ', ' + Math.round(pos.z) : '0, 0'})`);

    const places = [
      { id: 'tp-capitol',  label: '🏛  Capitol Steps',      x: 42,   y: 0.2,  z: 0 },
      { id: 'tp-rotunda',  label: '⚖  Capitol Rotunda',     x: 0,    y: 0.2,  z: 0 },
      { id: 'tp-unhq',     label: '🌐  UN Headquarters',     x: -118, y: 0.2,  z: -145 },
      { id: 'tp-fort',     label: '🪖  Fort Steadfast',      x: 260,  y: 0.2,  z: 195 },
      { id: 'tp-navy',     label: '⚓  Esopus Navy Yard',    x: -245, y: 0.2,  z: 210 },
      { id: 'tp-home',     label: '🏠  Your Residence',      x: 225,  y: 0.2,  z: -24 },
    ];
    places.forEach((pl, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      buttons.push({
        id: pl.id,
        x: 36 + col * 484,
        y: 130 + row * 120,
        w: 464,
        h: 96,
        label: pl.label,
        fontSize: 28,
        onClick: () => {
          this.cb.onFastTravel?.(pl.x, pl.y, pl.z);
          this.closeView();
        },
      });
    });

    ctx.fillStyle = DIM;
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Tip: Point at any floor and pinch to teleport smoothly around the room.', 36, H - 72);
  }

  _drawPhoneView(ctx, W, H, buttons) {
    const s = this.G.career?.s;
    this._drawHeader(ctx, 'POCKET PHONE', 'State Wire, Standing & Quick Actions');

    const c = this.G.career?.house?.count?.() || { aye: 0, need: 0 };
    const cards = [
      ['Approval', s ? Math.round(s.approval) + '%' : '--'],
      ['Standing', s ? String(Math.round(s.standing)) : '--'],
      ['Purse', s ? 'ƒ' + Math.round(s.cash).toLocaleString('en-US') : '--'],
      ['Whip', s?.whip?.result ? `${s.whip.result.aye}–${s.whip.result.no}` : `${c.aye} / ${c.need}`],
    ];
    cards.forEach(([k, v], i) => {
      const x = 36 + i * 240, y = 128;
      roundRect(ctx, x, y, 224, 118, 14);
      ctx.fillStyle = BG_CARD;
      ctx.fill();
      ctx.strokeStyle = 'rgba(201,164,92,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = DIM;
      ctx.font = '600 20px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(k, x + 18, y + 20);
      ctx.fillStyle = TEXT;
      ctx.font = '700 34px system-ui, sans-serif';
      ctx.fillText(v, x + 18, y + 58);
    });

    const billTitle = s?.bill?.title || 'No active bill on the floor';
    ctx.fillStyle = GOLD_HI;
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Active Bill:', 36, 278);
    ctx.fillStyle = TEXT;
    ctx.font = '500 24px system-ui, sans-serif';
    ctx.fillText(billTitle, 174, 278, W - 210);

    const unread = this.G.career?.unread?.() ?? 0;
    ctx.fillStyle = DIM;
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(`Unread messages in mailbox: ${unread}`, 36, 326);

    buttons.push(
      {
        id: 'save-now',
        x: 36, y: 420, w: 460, h: 92, primary: true, fontSize: 28,
        label: '💾  Save Game Now',
        onClick: () => {
          this.G.saver?.save?.('manual');
          this.G.ui?.toast?.('Saved from VR', 'gold', 2200);
        },
      },
      {
        id: 'open-journal',
        x: 524, y: 420, w: 460, h: 92, fontSize: 28,
        label: '📖  View Today\'s Agenda',
        onClick: () => { this.activeView = 'journal'; this.main.markDirty(); },
      }
    );
  }

  _drawJournalView(ctx, W, H, buttons) {
    this._drawHeader(ctx, 'JOURNAL & TODAY\'S AGENDA', 'Goals and scheduled proceedings');
    const s = this.G.career?.s;
    const goals = s?.goals || [];
    const evs = (s?.events || []).filter(e => e.state === 'pending' || e.state === 'active');

    let y = 132;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (const g of goals.slice(0, 6)) {
      ctx.fillStyle = g.done ? GREEN : (g.failed ? '#e07a64' : TEXT);
      ctx.font = '600 26px system-ui, sans-serif';
      const mark = g.done ? '✓ ' : (g.failed ? '✕ ' : '• ');
      ctx.fillText(mark + g.t, 42, y, W - 84);
      y += 48;
    }

    if (evs.length) {
      y += 14;
      ctx.fillStyle = GOLD_HI;
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.fillText('SCHEDULED EVENTS', 42, y);
      y += 40;
      for (const e of evs.slice(0, 4)) {
        ctx.fillStyle = e.state === 'active' ? GREEN : DIM;
        ctx.font = '500 24px system-ui, sans-serif';
        ctx.fillText(`· ${e.hour}:00 — ${e.t}`, 42, y, W - 84);
        y += 42;
      }
    }
  }

  _drawSettingsView(ctx, W, H, buttons) {
    const st = this.settings;
    this._drawHeader(ctx, 'VR SETTINGS (SAVED LOCALLY)', 'Never modifies your game save file');

    const cycle = (key, vals) => () => {
      const idx = vals.indexOf(st[key]);
      st[key] = vals[(idx + 1) % vals.length];
      this.cb.onSettingsChanged?.();
    };

    const rows = [
      { id: 'set-hand',  label: `Handedness: ${st.handedness === 'left' ? 'Left' : 'Right'}`, onClick: cycle('handedness', ['right', 'left']) },
      { id: 'set-loco',  label: `Locomotion: ${st.locomotion === 'smooth' ? 'Smooth' : 'Teleport'}`, onClick: cycle('locomotion', ['teleport', 'smooth']) },
      { id: 'set-turn',  label: `Turning: ${st.turnMode === 'snap45' ? 'Snap 45°' : st.turnMode === 'smooth' ? 'Smooth' : 'Snap 30°'}`, onClick: cycle('turnMode', ['snap30', 'snap45', 'smooth']) },
      { id: 'set-vig',   label: `Comfort Vignette: ${st.comfortVignette ? 'ON' : 'OFF'}`, onClick: () => { st.comfortVignette = !st.comfortVignette; this.cb.onSettingsChanged?.(); } },
      { id: 'set-seat',  label: `Posture: ${st.seated ? 'Seated (+0.35m)' : 'Standing'}`, onClick: () => { st.seated = !st.seated; this.cb.onSettingsChanged?.(); } },
      { id: 'set-qual',  label: `VR Quality: ${String(st.quality || 'auto').toUpperCase()}`, onClick: cycle('quality', ['auto', 'quest2', 'perf', 'pcvr']) },
    ];

    rows.forEach((r, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      buttons.push({
        id: r.id,
        x: 36 + col * 484,
        y: 128 + row * 110,
        w: 464,
        h: 88,
        label: r.label,
        fontSize: 25,
        onClick: r.onClick,
      });
    });

    // Height controls
    const hVal = (st.heightOffset || 0).toFixed(2);
    buttons.push(
      { id: 'h-dn',  x: 36,  y: 478, w: 220, h: 80, label: 'Height −', fontSize: 26, onClick: () => { st.heightOffset = Math.max(-0.45, +(st.heightOffset - 0.05).toFixed(2)); this.cb.onSettingsChanged?.(); } },
      { id: 'h-cal', x: 274, y: 478, w: 476, h: 80, primary: true, label: `Calibrate Height (${hVal}m)`, fontSize: 25, onClick: () => { this.cb.onRecenter?.(); } },
      { id: 'h-up',  x: 768, y: 478, w: 220, h: 80, label: 'Height +', fontSize: 26, onClick: () => { st.heightOffset = Math.min(0.65, +(st.heightOffset + 0.05).toFixed(2)); this.cb.onSettingsChanged?.(); } }
    );
  }

  _drawDialogueView(ctx, W, H, buttons) {
    const ui = this.G.ui;
    const who = this.G.talking?.p?.name || this.G.talking?.name || 'Conversation';
    const text = ui?.lineEl?.textContent || '';
    this._drawHeader(ctx, who.toUpperCase(), 'Pinch a response below · Hold fist to close');

    // Dialogue body box
    roundRect(ctx, 34, 118, W - 68, 224, 16);
    ctx.fillStyle = BG_CARD;
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = TEXT;
    ctx.font = '500 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = wrapLines(ctx, text, W - 116, 6);
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, 56, 138 + idx * 34);
    });

    // Choice buttons
    const choices = ui?.choices || [];
    choices.slice(0, 4).forEach((c, i) => {
      const label = typeof c === 'string' ? c : (c.t || c.label || `Choice ${i + 1}`);
      buttons.push({
        id: 'dlg-' + i,
        x: 34,
        y: 360 + i * 68,
        w: W - 68,
        h: 58,
        align: 'left',
        fontSize: 24,
        primary: i === 0,
        label: `${i + 1}.  ${label}`,
        onClick: () => {
          ui?.pick?.(i);
        },
      });
    });
  }
}
