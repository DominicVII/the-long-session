// The marksmanship range: take a firing point and shoot a practice of ten rounds, five at 25 paces and five at 50.
//
// Seen through the sights in first person: the foresight drifts with the breath and the pulse (a slow figure of the
// body's own sway, larger at the long target and when tired), and holding the breath steadies it for a few seconds.
// Each round scores by where the foresight is at the instant the trigger is pressed: 5 in the bull, 4, 3, 2, 1 in the
// rings, 0 off the card. The practice is out of 50, as the scoreboard keeps it, and the best stands on the record.
// No dice: the sway is a fixed motion, and the score is the shot you took.
//
// Keys: aim with the mouse or the left stick, fire with a click, Space or A, hold breath with Shift or RB, leave with
// Escape or B.
import { el } from '../util.js';

const RINGS = [0.12, 0.26, 0.42, 0.6, 0.8];   // fractions of the card's radius: bull, then each ring outward
export function scoreAt(d) { for (let i = 0; i < RINGS.length; i++) if (d <= RINGS[i]) return 5 - i; return 0; }

export async function rangeScene(G, o = {}) {
  if (G._rangeOn) return; G._rangeOn = true;
  const s = G.career.s, acad = o.acad || 'college';
  const name = acad === 'naval' ? 'The Naval Academy' : acad === 'fort' ? 'Fort Steadfast' : 'The Military College';
  try {
    const r = await G.ui.say({ name: 'The marksmanship range', role: name, line: 'A firing point on the mat, the rifle on its rest, ten rounds in the pouch: five at the near cards, twenty-five paces, five at the far, fifty. Aim with the mouse or the left stick; fire with a click, Space or A; hold your breath with Shift or RB to steady the foresight.', choices: [{ t: 'Take the firing point' }, { t: 'Not now' }] });
    G.ui.endTalk(); if (r !== 0) return;
    const en = G._energy?.level?.() ?? 60;            // tired hands sway more
    const out = await shoot(G, { tired: Math.max(0, (50 - en) / 50) });
    if (!out) return;
    const R = (s.range ||= { best: 0, shoots: 0, last: [] });
    R.shoots++; R.last.unshift({ d: s.day, acad, score: out.total, near: out.near, far: out.far }); if (R.last.length > 20) R.last.length = 20;
    const best = out.total > R.best; if (best) R.best = out.total;
    G.career.log?.(`Shot a practice on the range at ${name}: ${out.total} of 50 (${out.near} at 25 paces, ${out.far} at 50).`, 'town');
    G.ui.toast(`${out.total} of 50: ${out.near} at twenty-five paces, ${out.far} at fifty.${best ? ' Your best on the range.' : ` Your best stands at ${R.best}.`}`, 7000);
  } finally { G._rangeOn = false; }
}

function shoot(G, { tired = 0 } = {}) {
  return new Promise((done) => {
    const W = Math.min(innerWidth, innerHeight) * 0.7, cv = el('canvas', { width: W, height: W, style: { width: W + 'px', height: W + 'px' } });
    const info = el('div', { style: { font: '15px Georgia, serif', color: '#f1e7cf', marginTop: '10px', textAlign: 'center' } });
    const wrap = el('div', { style: { position: 'fixed', inset: 0, zIndex: 40, background: 'radial-gradient(circle, rgba(0,0,0,0) 34%, rgba(0,0,0,.94) 36%)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'none' } }, [cv, info]);
    document.body.append(wrap);
    const x = cv.getContext('2d'), shots = [];
    let aimX = 0, aimY = 0, breath = 0, held = 0, t0 = performance.now(), last = t0, prevA = false, prevB = false, live = true, fired = 0;
    const far = () => shots.length >= 5;
    const onMove = (e) => { aimX += e.movementX / (W * 0.5) * 0.9; aimY += e.movementY / (W * 0.5) * 0.9; };
    const fire = () => {
      if (!live || performance.now() - fired < 650) return; fired = performance.now();
      const p = sight(performance.now()), d = Math.hypot(p.x, p.y);
      shots.push({ x: p.x, y: p.y, sc: scoreAt(d), far: far() });
      try { G.bus?.emit?.('sfx', 'shot'); } catch (e) { }
      aimY -= 0.18;   // the kick
      if (shots.length >= 10) setTimeout(() => finish(true), 900);
    };
    const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); fire(); } if (e.code === 'Escape') finish(false); };
    const onDown = (e) => { if (e.button === 0) fire(); };
    addEventListener('mousemove', onMove); addEventListener('keydown', onKey); addEventListener('mousedown', onDown);
    let shift = false; const kd = (e) => { if (e.key === 'Shift') shift = true; }, ku = (e) => { if (e.key === 'Shift') shift = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    try { cv.requestPointerLock?.(); } catch (e) { }
    // the body's sway: a slow figure of eight from breathing, a faint quick tremor from the pulse
    function sight(now) {
      const t = (now - t0) / 1000, k = (far() ? 1.5 : 1) * (1 + tired * 0.9) * (held > 0 ? 0.28 : 1);
      return { x: aimX + k * (0.16 * Math.sin(t * 0.9) + 0.04 * Math.sin(t * 7.3)), y: aimY + k * (0.12 * Math.sin(t * 1.8 + 0.7) + 0.035 * Math.sin(t * 6.1)) };
    }
    function frame(now) {
      if (!live) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // controller: left stick aims, A fires, RB holds the breath, B leaves
      const gp = navigator.getGamepads?.() ? [...navigator.getGamepads()].find((p) => p && p.connected) : null;
      let hold = shift;
      if (gp) { const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0; if (Math.abs(ax) > 0.12) aimX += ax * dt * 0.9; if (Math.abs(ay) > 0.12) aimY += ay * dt * 0.9;
        const A = !!gp.buttons[0]?.pressed, B = !!gp.buttons[1]?.pressed; if (A && !prevA) fire(); if (B && !prevB) { finish(false); return; } prevA = A; prevB = B; hold = hold || !!gp.buttons[5]?.pressed; }
      // the breath holds for three seconds, then must be let go and drawn again
      if (hold && breath < 3) { held = 1; breath += dt; } else { held = 0; breath = Math.max(0, breath - dt * 0.8); }
      aimX = Math.max(-1.4, Math.min(1.4, aimX)); aimY = Math.max(-1.4, Math.min(1.4, aimY * (1 - dt * 0.2)));
      draw(sight(now)); requestAnimationFrame(frame);
    }
    function draw(p) {
      const c = W / 2, R = W * (far() ? 0.2 : 0.36);   // the far card is half the size in the sights
      x.fillStyle = '#6f7d55'; x.fillRect(0, 0, W, W);
      x.fillStyle = '#8a6a44'; x.fillRect(0, W * 0.72, W, W * 0.28);   // the butts bank
      x.fillStyle = '#efe8d6'; x.fillRect(c - R * 1.1, c - R * 1.1, R * 2.2, R * 2.2);
      for (let i = RINGS.length - 1; i >= 0; i--) { x.beginPath(); x.arc(c, c, R * RINGS[i], 0, 7); x.fillStyle = i === 0 ? '#1a1a1a' : i % 2 ? '#efe8d6' : '#d9d0bb'; x.fill(); x.strokeStyle = '#333'; x.lineWidth = 1.2; x.stroke(); }
      for (const h of shots) if (h.far === far()) { x.beginPath(); x.arc(c + h.x * R, c + h.y * R, Math.max(2.5, R * 0.03), 0, 7); x.fillStyle = h.sc >= 5 ? '#fff' : '#b02a1a'; x.fill(); }
      // the foresight post and the rear aperture
      const fx = c - p.x * R * -1, fy = c + p.y * R;
      x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx, W); x.stroke();
      x.beginPath(); x.moveTo(fx - R * 0.05, fy + 2); x.lineTo(fx + R * 0.05, fy + 2); x.stroke();
      const tot = shots.reduce((a, h) => a + h.sc, 0);
      info.textContent = `${far() ? 'Fifty paces' : 'Twenty-five paces'} \u00b7 round ${Math.min(10, shots.length + 1)} of 10 \u00b7 ${tot} so far${held ? ' \u00b7 breath held' : breath >= 3 ? ' \u00b7 let the breath go' : ''}`;
    }
    function finish(ok) {
      if (!live) return; live = false;
      removeEventListener('mousemove', onMove); removeEventListener('keydown', onKey); removeEventListener('mousedown', onDown); removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      try { document.exitPointerLock?.(); } catch (e) { } wrap.remove();
      if (!ok || !shots.length) return done(null);
      const near = shots.filter((h) => !h.far).reduce((a, h) => a + h.sc, 0), farS = shots.filter((h) => h.far).reduce((a, h) => a + h.sc, 0);
      done({ total: near + farS, near, far: farS, shots });
    }
    requestAnimationFrame(frame);
  });
}
