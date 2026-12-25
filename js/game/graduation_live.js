// JAP-112: Graduation Day made live and interactive, at the Military College and the Naval Academy.
//
//  - While a graduation ceremony is under way, every drilling figure on the academy grounds (the Military College squad,
//    the Naval Academy courtyard drill, PT runners, marching-band members) is held: frozen where it stands, hidden and
//    unable to bump anyone, so no drill squad marches through the graduation formation. They are released afterwards.
//  - Graduates walking to the dais are marked gradWalk: nobody steers them aside and nobody bumps them, and a stuck
//    guard (in academylife.js) sets a graduate down at the podium if the walk makes no progress, so every graduate
//    reaches the dais, receives the diploma and commission, and finishes.
//  - Real interaction: an on-screen action bar (and the E key for the highlighted action): Take Seat / Take Dais,
//    Salute, Applaud, Confer (presiding) or Receive (graduating) the Diploma & Commission, Lead Cap Toss, and after the
//    ceremony congratulations answered by graduates and officers with the offline emergent dialogue engine.
//  - First-person POV is allowed: the V key (or the bar's POV button) switches freely between first person, third
//    person and the ceremony camera while the ceremony runs.
// Nothing here allocates per frame: the hold scan runs every 0.25 s over the cast list, the UI is built once.
import { bus } from '../util.js';
import { CORDONS } from '../actors/npc.js';

const L = { G: null, on: false, acad: null, held: [], phase: 'idle', ui: null, pov: 'cine', prevMode: null, acts: {}, key: null, grads: [], lead: null, congrats: false, scan: 0, eWas: false };

export const graduationActive = (G) => !!(G && G.graduationHold && G.graduationHold.on);

// ------------------------------------------------------------------ holding the drill squads
function isDriller(n) {
  if (!n || n.gradWalk || n.graduating) return false;
  const id = typeof n.id === 'string' ? n.id : '';
  if (n.navalDrill || id.startsWith('navaldrill:') || id.startsWith('band:')) return true;
  if (n.college === 'squad' || n.college === 'sergeant') return true;
  if (n.state === 'drill' && (n.acadService || n.drill)) return true;
  return false;
}
function onGrounds(n, acad) {
  const x = n.pos?.x, z = n.pos?.z; if (!Number.isFinite(x)) return false;
  if (acad === 'naval_academy' || acad === 'naval') return x > 760 && x < 884 && z > -246 && z < -50;
  if (acad === 'military_college' || acad === 'military') return x > 530 && x < 730 && z > -260 && z < -50;
  return (x > 760 && x < 884 && z > -246 && z < -50) || (x > 530 && x < 730 && z > -260 && z < -50);
}
function holdDrillers(G) {
  const list = G.cast?.list; if (!list) return;
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (n._gradHeldBy || !isDriller(n) || !onGrounds(n, L.acad)) continue;
    n._gradHeldBy = 1; n.gradHeld = true;
    n._gradWasShown = n.shown !== false;
    try { n.show?.(false); } catch (e) { n.shown = false; }
    if (typeof n.drill === 'function' && !n._gradOrigDrill) {
      const orig = n.drill; n._gradOrigDrill = orig;
      n.drill = function (m, dt) { if (m && m.gradHeld) return; return orig.call(this, m, dt); };
    }
    n.vel?.set?.(0, 0, 0);
    L.held.push(n);
  }
}
function releaseDrillers() {
  for (const n of L.held) {
    try {
      n.gradHeld = false; n._gradHeldBy = 0;
      if (n._gradOrigDrill) { n.drill = n._gradOrigDrill; n._gradOrigDrill = null; }
      if (n._gradWasShown) n.show?.(true);
    } catch (e) { /* */ }
  }
  L.held.length = 0;
}
export const heldCount = () => L.held.length;

// ------------------------------------------------------------------ stuck guard for a graduate's walk
// Call once per wait step with the graduate node and its target. Returns true if it had to place the graduate.
export function guardWalk(n, x, z, st) {
  if (!n?.pos) return false;
  const d = Math.hypot(n.pos.x - x, n.pos.z - z);
  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (!st.t0) { st.t0 = now; st.best = d; st.bestAt = now; return false; }
  if (d < st.best - 0.15) { st.best = d; st.bestAt = now; }
  if (d > 0.6 && (now - st.bestAt > 2200 || now - st.t0 > 9000)) {
    n.pos.x = x; n.pos.z = z; n.vel?.set?.(0, 0, 0); st.placed = (st.placed || 0) + 1;
    return true;
  }
  return false;
}

// ------------------------------------------------------------------ camera: first person allowed
function cam(G) { return G?.camRig; }
export function setPov(G, pov) {
  const c = cam(G); if (!c) return pov;
  L.pov = pov;
  try {
    if (pov === 'cine') { L.reshot = true; }
    else { if (c.mode === 'shot') { c.shot = null; } c._resume = pov; c.setMode(pov, 0.35); }
  } catch (e) { /* */ }
  refreshBar();
  return pov;
}
export const povNow = () => L.pov;
// true when the ceremony camera should not take over (the player chose first or third person)
export const playerPov = () => L.on && L.pov !== 'cine';
export function cyclePov(G) {
  const c = cam(G);
  const cur = L.pov === 'cine' ? 'cine' : (c?.mode === 'first' ? 'first' : c?.mode === 'third' ? 'third' : L.pov);
  return setPov(G, cur === 'cine' ? 'first' : cur === 'first' ? 'third' : 'cine');
}

// ------------------------------------------------------------------ actions
const ACT_LABEL = {
  seat: 'Take Seat', dais: 'Take Dais', salute: 'Salute', applaud: 'Applaud',
  confer: 'Confer Diploma & Commission', receive: 'Receive Diploma & Commission', toss: 'Lead Cap Toss', congrats: 'Congratulations',
};
export function actionsFor(G = L.G) {
  if (!L.on && !L.congrats) return [];
  const out = [];
  if (L.congrats && !L.on) return [{ k: 'congrats', t: ACT_LABEL.congrats }, { k: 'done', t: 'Step away' }];
  if (L.phase === 'open' || L.phase === 'walk') { out.push({ k: 'seat', t: ACT_LABEL.seat }, { k: 'dais', t: ACT_LABEL.dais }); }
  if (L.phase === 'podium' || L.phase === 'walk' || L.phase === 'open') { out.push({ k: 'salute', t: ACT_LABEL.salute }, { k: 'applaud', t: ACT_LABEL.applaud }); }
  if (L.phase === 'podium') out.push(L.presiding ? { k: 'confer', t: ACT_LABEL.confer } : { k: 'receive', t: ACT_LABEL.receive });
  if (L.phase === 'toss') out.push({ k: 'toss', t: ACT_LABEL.toss }, { k: 'applaud', t: ACT_LABEL.applaud });
  out.push({ k: 'pov', t: L.pov === 'first' ? 'View: first person' : L.pov === 'third' ? 'View: third person' : 'View: ceremony camera' });
  return out;
}
function say(who, text) { try { bus.emit('bark', { name: who || '', text }); } catch (e) { } }
function sfx(k) { try { bus.emit('sfx', k); } catch (e) { } }

export function doAction(G, k) {
  G = G || L.G; if (!G) return false;
  const p = G.player, you = G.seed?.you?.name || '';
  L.acts[k] = (L.acts[k] || 0) + 1;
  L.lastAct = k;
  switch (k) {
    case 'seat': {
      const s = L.seat;
      try { if (s && p?.sitOn) { G.teleport?.(s.x, s.foot ?? s.y - 0.46, s.z, s.yaw ?? 0); p.sitOn(s); } else if (s) G.teleport?.(s.x, (s.y ?? 0) + 0.1, s.z, s.yaw ?? 0); } catch (e) { /* */ }
      say('', 'You take your seat for the ceremony.');
      break;
    }
    case 'dais': {
      const d = L.dais; try { p?.stand?.(); if (d) G.teleport?.(d.x, (d.y ?? 0) + 0.1, d.z, d.yaw ?? 0); } catch (e) { /* */ }
      say('', 'You take your place on the dais.');
      break;
    }
    case 'salute':
      try { if (p) { p.salute = 1.6; if (p.anim) p.anim.salute = 1; } } catch (e) { /* */ }
      say(you, 'You salute.');
      break;
    case 'applaud':
      try { if (p?.anim) p.anim.clap = 1; } catch (e) { /* */ }
      sfx('cheer'); say('', 'You applaud.');
      break;
    case 'confer': case 'receive':
      sfx('stamp'); L.advance = true;
      say(k === 'confer' ? (L.lead?.title || 'The presiding officer') : you, k === 'confer' ? 'You confer the diploma and the commission.' : 'You receive your diploma and commission.');
      break;
    case 'toss':
      sfx('cheer'); L.advance = true; say('', 'You lead the cap toss: hats in the air!');
      break;
    case 'pov': cyclePov(G); break;
    case 'congrats': congratulate(G); break;
    case 'done': removeBar(); L.congrats = false; break;
    default: return false;
  }
  refreshBar();
  return true;
}
// the ceremony loop calls this: true once if the player performed an advancing action
export function takeAdvance() { const a = !!L.advance; L.advance = false; return a; }

// ------------------------------------------------------------------ emergent congratulations
let GS = null;
function congratulate(G) {
  const pool = [];
  for (const g of L.grads) if (g?.n && g.n !== L.leaderNode) pool.push(g);
  const speaker = pool.length ? pool[(L.acts.congrats || 1) % pool.length] : null;
  const n = speaker?.n || L.leaderNode || null;
  const who = speaker?.name || L.lead?.name || 'The Adjutant';
  const base = speaker ? 'Congratulations. The commission is signed, and the posting is mine to earn.' : 'Congratulations to the class, and to you for standing with them today.';
  const done = (line) => { say(who, '\u201c' + line + '\u201d'); try { G.ui?.toast?.(who + ': \u201c' + line + '\u201d', '', 6000); } catch (e) { /* */ } };
  if (GS) { try { done(GS.replyTo(G, n || { name: who }, 'Congratulations on your graduation and commission.', { domain: 'mil' }) || base); return; } catch (e) { /* */ } }
  import('./generative_speech.js').then((m) => { GS = m; try { done(m.replyTo(G, n || { name: who }, 'Congratulations on your graduation and commission.', { domain: 'mil' }) || base); } catch (e) { done(base); } }).catch(() => done(base));
}

// ------------------------------------------------------------------ the action bar (DOM built once per ceremony)
function removeBar() { try { L.ui?.remove(); } catch (e) { /* */ } L.ui = null; }
function buildBar() {
  if (typeof document === 'undefined') return;
  removeBar();
  try {
    const d = document.createElement('div');
    d.id = 'grad-actions';
    d.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:11vh;z-index:62;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;pointer-events:auto;font-family:Georgia,serif';
    document.body.append(d); L.ui = d;
  } catch (e) { L.ui = null; }
}
function refreshBar() {
  const d = L.ui; if (!d) return;
  try {
    const acts = actionsFor();
    d.replaceChildren();
    acts.forEach((a, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.act = a.k;
      b.textContent = a.t + (i === 0 && a.k !== 'pov' ? ' (E)' : '');
      b.style.cssText = 'padding:6px 10px;background:#1b1a17;color:#f1ead8;border:1px solid #c9a24a;border-radius:4px;cursor:pointer;font:inherit';
      b.onclick = () => doAction(L.G, a.k);
      d.append(b);
    });
    L.first = acts[0]?.k || null;
  } catch (e) { /* */ }
}
export function setPhase(phase, info = {}) {
  L.phase = phase;
  if (info.grad !== undefined) L.current = info.grad;
  refreshBar();
}

// ------------------------------------------------------------------ lifecycle
export function beginGraduation(G, acad, info = {}) {
  L.G = G; L.on = true; L.acad = acad; L.congrats = false; L.pov = 'cine'; L.acts = {}; L.advance = false;
  L.presiding = !!info.presiding; L.seat = info.seat || null; L.dais = info.dais || null; L.lead = info.lead || null; L.grads = [];
  // the ground before the dais is the graduates' while the ceremony runs; everyone else keeps off it
  if (L.dais && !L.cordon) { L.cordon = { x0: 0, x1: 0, z0: 0, z1: 0, on: () => !!L.on && !!L.dais }; CORDONS.push(L.cordon); }
  if (L.dais) Object.assign(L.cordon, { x0: L.dais.x - 9, x1: L.dais.x + 9, z0: L.dais.z - 9, z1: L.dais.z + 9 });
  G.graduationHold = { on: true, acad };
  G.graduationAllowFP = true;
  try { L.prevMode = G.camRig?.mode === 'first' ? 'first' : 'third'; } catch (e) { L.prevMode = 'third'; }
  holdDrillers(G);
  buildBar(); setPhase('open');
  try { G.ui?.toast?.('Graduation: use the actions below or press E. V switches first person, third person and the ceremony camera.', 'gold', 6000); } catch (e) { /* */ }
}
export function noteGraduates(grads, leaderNode) { L.grads = Array.isArray(grads) ? grads.slice() : []; L.leaderNode = leaderNode || null; for (const g of L.grads) if (g?.n) { g.n.graduating = true; } }
export function markWalk(n, on) { if (n) n.gradWalk = !!on; }
export function endGraduation(G, opt = {}) {
  G = G || L.G;
  releaseDrillers();
  if (G) { G.graduationHold = null; G.graduationAllowFP = false; }
  for (const g of L.grads) if (g?.n) { g.n.gradWalk = false; }
  L.on = false; L.phase = 'idle';
  // keep the bar for post-ceremony congratulations for a short while
  if (opt.congrats !== false && L.grads.length) { L.congrats = true; refreshBar(); const tok = ++L.endTok || (L.endTok = 1); setTimeout(() => { if (!L.on && L.endTok === tok) { L.congrats = false; removeBar(); L.grads = []; } }, 45000); }
  else { removeBar(); L.grads = []; }
  L.endTok = (L.endTok || 0) + 1;
}
L.endTok = 0;

// ------------------------------------------------------------------ input: E for the highlighted action, V for POV
function onKey(ev) {
  if (!L.on && !L.congrats) return;
  const t = ev.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  // V: only when the ceremony camera holds the view (main.js ignores V in shot mode). In first/third person the
  // normal V toggle in main.js switches between them, so the key is left to it.
  if (ev.code === 'KeyV' && L.on && !ev.repeat && L.G?.camRig?.mode === 'shot') { setPov(L.G, 'first'); }
  else if ((ev.code === 'KeyE' || ev.code === 'Enter') && !ev.repeat && L.first) { doAction(L.G, L.first); }
}
let keyHooked = false;
export function initGraduationLive(G) {
  if (!G || G._jap112grad) return; G._jap112grad = true;
  L.G = G;
  if (!keyHooked && typeof window !== 'undefined' && window.addEventListener) { keyHooked = true; window.addEventListener('keydown', onKey, true); }
  (G.tickers ||= []).push((dt) => {
    if (!L.on) return;
    L.scan += dt;
    if (L.scan >= 0.25) { L.scan = 0; try { holdDrillers(G); } catch (e) { /* */ } }
    // a ceremony shot set while the player is in first or third person is released again
    try { const c = G.camRig; if (L.pov !== 'cine' && c && c.mode === 'shot') { c.shot = null; c._resume = L.pov; c.setMode(L.pov, 0.2); } } catch (e) { /* */ }
  });
  G.graduationLive = { active: () => L.on, actions: () => actionsFor(G), act: (k) => doAction(G, k), pov: () => L.pov, setPov: (p) => setPov(G, p), held: heldCount, phase: () => L.phase };
}
export const _L = L;
