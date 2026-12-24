// The cabinet is convened from the chair at the head of the Cabinet table, not from a standing prompt in the room.
// Seated in cap.cabinetHead, the head of government may look about the room freely. Only when the look (the camera's
// forward direction, cast onto the tabletop) rests on the Sovereign's blotter in front of the chair does the blotter's
// gilt ring light and a prompt appear: "Click to convene the cabinet". Looking away hides both. Nothing starts by
// looking: only a deliberate click (left button), E, or a click on the prompt convenes the cabinet.
import * as THREE from 'three';
import { Y } from '../world/capitol.js';

const HIT = { x: -44.65, z: 19, r: 0.55 };
const _d = new THREE.Vector3();

export function startCabinetGaze(G) {
  const promptEl = document.getElementById('prompt');
  const bar = document.createElement('div');
  bar.id = 'cabinetGaze';
  bar.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:31;display:none;padding:8px 16px;border-radius:6px;background:rgba(28,20,12,.86);border:1px solid #d4af5a;color:#f3e7c8;font:14px/1.3 var(--sans,system-ui);cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.45);user-select:none';
  bar.innerHTML = '<kbd style="padding:1px 6px;border:1px solid #d4af5a;border-radius:4px;margin-right:6px">Click</kbd>to convene the cabinet <span style="opacity:.7;font-size:12px">&middot; or E</span>';
  document.body.append(bar);
  const S = G.cabinetGaze = { armed: false, hit: null, on: false, starting: false, bar };
  let downAt = null;

  const seatedHead = () => G.player?.state === 'seat' && !!G.player.seat && !!G.cap?.cabinetHead && G.player.seat === G.cap.cabinetHead;
  const staffPresent = () => (G.cast?.list || []).filter((n) => n.role === 'staff' && n.state !== 'gone').length >= 3;
  const uiBusy = () => !!(G.ui?.busy || G.talking || G._meeting || G.proceedings?.watching || G.ui?.layers?.has?.('menu') || G.ui?.layers?.has?.('sheet') || G.menu?.isOpen);
  const eligible = () => G.running && seatedHead() && G.isHead && !G.career.goal('cabinet')?.done && staffPresent() && !uiBusy() && !S.starting;

  // where the look meets the tabletop
  const gazeHit = () => {
    const cam = G.camera; cam.getWorldDirection(_d);
    const py = Y + 0.82; if (_d.y > -0.02) return null;
    const t = (py - cam.position.y) / _d.y; if (t <= 0 || t > 12) return null;
    return { x: cam.position.x + _d.x * t, z: cam.position.z + _d.z * t };
  };

  const show = (on) => {
    if (S.on === on) return; S.on = on;
    const glow = G.cap?.cabinetBlotter?.glow; if (glow) { glow.visible = on; glow.material.opacity = on ? 0.85 : 0; }
    bar.style.display = on ? '' : 'none';
    if (on && promptEl) promptEl.classList.add('hide');
  };

  const convene = async () => {
    if (!S.on || S.starting || !eligible()) return;
    S.starting = true; show(false);
    try { const SC = await import('./scenes.js'); await SC.cabinetScene(G); }
    catch (e) { console.error(e); G.errors?.push(String(e?.stack || e)); }
    finally { S.starting = false; }
  };
  S.convene = convene;

  bar.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); convene(); });
  const cv = G.input?.canvas || document.querySelector('canvas');
  // a click, not a drag that turns the head: press and release close together while the blotter is under the look
  cv.addEventListener('mousedown', (e) => { if (e.button === 0) downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  window.addEventListener('mouseup', (e) => {
    if (e.button !== 0 || !downAt) return; const d = downAt; downAt = null;
    if (!S.on || G.input?.locked) return;   // pointer-locked, the left button already arrives as the interact key
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6 && performance.now() - d.t < 600) convene();
  });

  const tick = () => {
    const ok = eligible();
    if (!ok) { S.armed = false; S.hit = null; show(false); return; }
    S.armed = true;
    const h = gazeHit(); S.hit = h;
    const on = !!h && Math.hypot(h.x - HIT.x, h.z - HIT.z) <= HIT.r;
    show(on);
    if (on && G.input?.hit?.('interact')) convene();
  };
  // called once a frame from the game loop, before the input edges are cleared
  S.update = tick;
  return S;
}
