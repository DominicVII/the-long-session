// JAP-81: Xbox / PC standard gamepad support.
// Movement and camera already come from js/input.js (left stick walks, right stick looks, deadzone 0.15, A interacts,
// Y opens the phone), and js/ui/padnav.js already walks menus, sheets and the phone with the D-pad, A and B.
// This module adds what those leave out, without doubling anything:
//   - the golden highlight ring on the focused item (padnav's ring turns gold),
//   - D-pad / left stick navigation with the golden ring inside the Phone Stadium app, A presses, B goes back,
//   - View (button 8) toggles the phone, as Y does,
//   - it reports the sticks (deadzone 0.18) on G.gamepad for anything that wants them.
// With no gamepad connected it does nothing but one cheap check per frame.

const DEADZONE = 0.18;
const dz = (v) => { v = v || 0; const a = Math.abs(v); return a < DEADZONE ? 0 : Math.sign(v) * (a - DEADZONE) / (1 - DEADZONE); };

export function initGamepad(G) {
  if (G._gamepadInit || typeof window === 'undefined') return null;
  G._gamepadInit = true;
  const st = document.createElement('style');
  st.id = 'jap81-padgold';
  st.textContent = '.padfocus{outline:3px solid #ffd23f !important;outline-offset:2px;box-shadow:0 0 0 6px rgba(255,210,63,.28) !important}.stadfocus{outline:3px solid #ffd23f !important;outline-offset:2px;box-shadow:0 0 0 6px rgba(255,210,63,.28) !important}';
  document.head.append(st);

  const state = G.gamepad = { connected: false, lx: 0, ly: 0, rx: 0, ry: 0, index: -1 };
  let prev = [], idx = 0, rep = 0, lastDir = 0, hadPad = false;

  const stadiumItems = () => { const ph = document.getElementById('phone'); if (!ph) return []; return [...ph.querySelectorAll('[data-stadnav]')].filter((e) => e.offsetParent !== null && !e.disabled); };
  const paint = (L) => { L.forEach((e, i) => e.classList.toggle('stadfocus', i === idx)); const c = L[idx]; if (c) { try { c.focus({ preventScroll: true }); } catch (e) { /* */ } c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } };

  const tick = () => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    let g = null;
    if (pads) for (const p of pads) if (p && p.connected) { g = p; break; }
    if (!g) {
      if (hadPad) { hadPad = false; state.connected = false; state.lx = state.ly = state.rx = state.ry = 0; prev = []; }
      return;   // zero overhead: nothing else runs
    }
    hadPad = true; state.connected = true; state.index = g.index;
    const ax = g.axes || [];
    state.lx = dz(ax[0]); state.ly = -dz(ax[1]); state.rx = dz(ax[2]); state.ry = dz(ax[3]);
    const bt = g.buttons || [];
    const now = []; for (let i = 0; i < bt.length; i++) now[i] = !!(bt[i] && (bt[i].pressed || bt[i].value > 0.5));
    const hit = (i) => now[i] && !prev[i];
    const phone = G.phone;

    // View (8): toggle the phone, the same as Y (3) does through input.js
    if (hit(8) && phone && !G.ui?.layers?.has('menu') && !G.ui?.layers?.has('sheet')) { if (phone.isOpen) phone.close(); else phone.open(); }

    // Stadium app: D-pad / left stick move the golden ring, A presses, B goes back
    if (phone?.isOpen && phone.app === 'stadium') {
      const a = document.activeElement, typing = a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && document.getElementById('phone')?.contains(a);
      const L = stadiumItems();
      if (L.length) {
        if (idx >= L.length) idx = 0;
        const sx = (g.axes?.[0] || 0), sy = (g.axes?.[1] || 0);
        const dir = now[13] || sy > 0.6 ? 1 : now[12] || sy < -0.6 ? -1 : now[15] || sx > 0.6 ? 1 : now[14] || sx < -0.6 ? -1 : 0;
        const t = performance.now();
        if (dir && (dir !== lastDir || t > rep)) { rep = t + (dir === lastDir ? 150 : 380); idx = (idx + dir + L.length) % L.length; paint(L); }
        if (!dir && !L.some((e) => e.classList.contains('stadfocus'))) paint(L);
        lastDir = dir;
        // A: padnav also presses the lit item (.padfocus) when it has one; press here only when it does not, so nothing is pressed twice
        if (hit(0) && !typing) { const lit = document.querySelector('#phone .padfocus'); if (!lit) L[idx]?.click(); }
      }
      hit(1);   // B: padnav.js already goes back one step in the phone (app -> home -> ...), so it is only tracked here
      prev = now;
      return;
    }
    prev = now;
  };
  (G.tickers ||= []).push(() => { try { tick(); } catch (e) { if (!tick._w) { tick._w = true; console.warn('gamepad', e); } } });
  return state;
}
