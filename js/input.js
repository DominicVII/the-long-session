// Keyboard + mouse (pointer lock), gamepad and touch. Actions are edge-triggered; axes are continuous.
import { clamp } from './util.js';

export const DEFAULT_KEYS = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'], jump: ['Space'], interact: ['KeyE', 'Enter', 'Mouse0'], car: ['KeyF'], view: ['KeyV'],
  phone: ['Tab', 'KeyP'], pause: ['Escape'], map: ['KeyM'], speed: ['KeyT'], walk: ['AltLeft', 'KeyC'], wave: ['KeyG'], horn: ['KeyH'], panels: ['KeyH'], cruise: ['KeyX'], lights: ['KeyL'], radio: ['KeyR'], wipers: ['KeyY'],
  c1: ['Digit1'], c2: ['Digit2'], c3: ['Digit3'], c4: ['Digit4'], c5: ['Digit5'], c6: ['Digit6'], c7: ['Digit7'], c8: ['Digit8'], c9: ['Digit9'],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.down = new Set(); this.edge = new Set();
    this.look = { x: 0, y: 0 }; this.wheel = 0; this.locked = false;
    this.sens = 1; this.invertY = false; this.keys = structuredClone(DEFAULT_KEYS);
    this.touchMove = { x: 0, y: 0 }; this.touchOn = false; this.gpad = null; this.lastDevice = 'kb';
    this.enabled = true;
    const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
    window.addEventListener('keydown', (e) => {
      if (typing()) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'AltLeft'].includes(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.edge.add(e.code);
      this.down.add(e.code); this.lastDevice = 'kb';
    });
    window.addEventListener('keyup', (e) => { this.down.delete(e.code); });
    window.addEventListener('blur', () => { this.down.clear(); });
    canvas.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.look.x += e.movementX * 0.0022 * this.sens; this.look.y += e.movementY * 0.0022 * this.sens * (this.invertY ? -1 : 1);
    });
    // drag-to-look when pointer lock is unavailable
    let drag = null;
    // a finger on the open screen too (the touch pad hides while talk is on screen, and a seat still lets you look about)
    canvas.addEventListener('pointerdown', (e) => { if (drag || (e.pointerType === 'mouse' && this.locked)) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, kx: e.pointerType === 'mouse' ? 0.004 : 0.006, ky: e.pointerType === 'mouse' ? 0.004 : 0.005 }; });
    window.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; this.look.x += (e.clientX - drag.x) * drag.kx * this.sens; this.look.y += (e.clientY - drag.y) * drag.ky * this.sens * (this.invertY ? -1 : 1); drag.x = e.clientX; drag.y = e.clientY; });
    const undrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    window.addEventListener('pointerup', undrag); window.addEventListener('pointercancel', undrag);
    canvas.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); const t = e.target; if (t && t.closest && t.closest('#sheet,#phone,#menu,#boot')) return; e.preventDefault(); }, { passive: false });   // JAP-60: never block the wheel over a sheet, menu, phone or the start screen
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
    canvas.addEventListener('mousedown', (e) => { if (e.button === 0 && this.locked) this.edge.add('Mouse0'); });
    // the middle button frees the mouse at once (a left click on the game takes it back)
    window.addEventListener('mousedown', (e) => { if (e.button === 1) { e.preventDefault(); this.releaseLock(); } }, true);   // the left button does what E and A do, once the mouse is in the game
    window.addEventListener('gamepadconnected', () => { this.lastDevice = 'pad'; });
  }

  requestLock() {
    if (this.touchOn || this.locked || this.holdCursor) return;   // held free for the stadium broadcast bar
    // The cursor is also held free for combat overlays, so their Exit button can be clicked.
    if (document.querySelector('#flight-sortie, #naval-combat')) return;
    try { const p = this.canvas.requestPointerLock?.({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { const q = this.canvas.requestPointerLock(); if (q && q.catch) q.catch(() => { /* not allowed here: drag-look remains */ }); } catch (e) { /* not allowed here */ } }); } catch (e) { /* drag-look remains */ }
  }
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock?.(); }

  is(action) { const ks = this.keys[action] || []; for (const k of ks) if (this.down.has(k)) return true; return this._pad(action, false); }
  hit(action) { const ks = this.keys[action] || []; for (const k of ks) if (this.edge.has(k)) return true; if (action === 'interact' && this._tapE) { this._tapE = false; return true; } return this._pad(action, true) || this._touchHit(action); }

  _touchHit(a) { return !!(this.touchEdge && this.touchEdge.has(a)); }

  // gamepad mapping (standard)
  _pad(action, edge) {
    const g = this.gpad; if (!g) return false;
    const map = { interact: this.padHoldA ? -1 : 0, back: 1, car: 2, phone: 3, sprint: 7, jump: 1, pause: 9, view: 8, map: 4, speed: 5, wave: 12, lights: 12, cruise: 13, wipers: 14, salute: 14, radio: 15 };
    const i = map[action]; if (i == null) return false;
    const bt = g.buttons[i]; if (!bt) return false;
    if (!edge) return bt.pressed || bt.value > 0.5;
    const was = this._padPrev && this._padPrev[i];
    return (bt.pressed || bt.value > 0.5) && !was;
  }

  // Called once per frame: returns the movement axes {x,y} in -1..1 (y forward)
  poll() {
    let x = 0, y = 0;
    if (this.is('forward')) y += 1; if (this.is('back')) y -= 1; if (this.is('left')) x -= 1; if (this.is('right')) x += 1;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    this._padPrev = this.gpad ? this.gpad.buttons.map(b => b.pressed || b.value > 0.5) : null;
    this.gpad = null;
    for (const g of pads) if (g && g.connected) { this.gpad = g; break; }
    if (this.gpad) {
      const a = this.gpad.axes; const dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
      const lx = dz(a[0] || 0), ly = dz(a[1] || 0), rx = dz(a[2] || 0), ry = dz(a[3] || 0);
      if (lx || ly) { x += lx; y -= ly; this.lastDevice = 'pad'; }
      if (rx || ry) { this.look.x += rx * 0.045 * this.sens; this.look.y += ry * 0.035 * this.sens * (this.invertY ? -1 : 1); this.lastDevice = 'pad'; }
    }
    if (this.touchOn) { x += this.touchMove.x; y += this.touchMove.y; }
    const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
    return { x, y, mag: Math.min(1, len) };
  }
  consumeLook() { const l = { x: this.look.x, y: this.look.y }; this.look.x = this.look.y = 0; return l; }
  consumeWheel() { const w = this.wheel; this.wheel = 0; return w; }
  endFrame() { this.edge.clear(); if (this.touchEdge) this.touchEdge.clear(); }

  // ---------- touch controls ----------
  setupTouch(root, buttons) {
    this.touchOn = true; root.classList.remove('hide');
    this.touchEdge = new Set();
    this.touchDown = new Set();
    const stick = root.querySelector('#t-stick'), knob = stick.querySelector('i'), lookPad = root.querySelector('#t-look');
    let sid = null, sx = 0, sy = 0;
    stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; const r = stick.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; stick.setPointerCapture(e.pointerId); move(e); });
    const move = (e) => { if (e.pointerId !== sid) return; const dx = clamp((e.clientX - sx) / 50, -1, 1), dy = clamp((e.clientY - sy) / 50, -1, 1); this.touchMove.x = dx; this.touchMove.y = -dy; knob.style.transform = `translate(${dx * 36}px,${dy * 36}px)`; };
    stick.addEventListener('pointermove', move);
    const end = (e) => { if (e.pointerId !== sid) return; sid = null; this.touchMove.x = this.touchMove.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    let lid = null, lx = 0, ly = 0;
    lookPad.addEventListener('pointerdown', (e) => { lid = e.pointerId; lx = e.clientX; ly = e.clientY; lookPad.setPointerCapture(e.pointerId); });
    lookPad.addEventListener('pointermove', (e) => { if (e.pointerId !== lid) return; this.look.x += (e.clientX - lx) * 0.006 * this.sens; this.look.y += (e.clientY - ly) * 0.005 * this.sens; lx = e.clientX; ly = e.clientY; });
    lookPad.addEventListener('pointerup', () => { lid = null; });
    // positions live in the stylesheet (classes tb-<action>), so portrait, landscape and tablet can each place them
    const place = [['interact', 'E'], ['jump', 'Jump'], ['sprint', 'Run'], ['car', 'Car'], ['phone', 'Phone'], ['view', 'View'], ['pause', 'II']];
    document.body.classList.add('touch');
    for (const [a, label, css] of (buttons || place)) {
      const b = document.createElement('button'); b.className = 'tb tb-' + a; b.textContent = label; if (css) b.style.cssText = css;
      b.setAttribute('aria-label', a === 'pause' ? 'Pause' : label);
      b.style.zIndex = '2';
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.touchEdge.add(a); this.touchDown.add(a); if (a === 'sprint') { this._touchSprint = !this._touchSprint; b.classList.toggle('on', this._touchSprint); } });
      const rel = () => { this.touchDown.delete(a); };
      b.addEventListener('pointerup', rel);
      b.addEventListener('pointercancel', rel);
      b.addEventListener('pointerleave', rel);
      root.appendChild(b);
    }
    const isOrig = this.is.bind(this);
    this.is = (a) => (a === 'sprint' && this._touchSprint) || (this.touchDown && this.touchDown.has(a)) || isOrig(a);
  }
}

// Combat overlays take Escape before menus, dialogs and the world can consume it.
// Consume the whole keypress so exiting a sortie does not also open the world's pause menu.
if (typeof window !== 'undefined' && window.addEventListener) {
  let consumed = false;
  const isEscape = (e) => e.code === 'Escape' || e.key === 'Escape' || e.key === 'Esc';
  window.addEventListener('keydown', (e) => {
    if (!isEscape(e)) return;
    const overlays = [...document.querySelectorAll('#flight-sortie, #naval-combat')];
    const top = [...overlays].reverse().find((el) => typeof el.__exitCombat === 'function');
    if (top || (consumed && e.repeat)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      consumed = true;
      if (top && !e.repeat) top.__exitCombat();
    } else consumed = false;
  }, true);
  window.addEventListener('keyup', (e) => {
    if (isEscape(e) && consumed) {
      consumed = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
}
