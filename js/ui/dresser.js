// The figure in front of you: one screen, with the body itself turning on a stand beside the choices, for making
// yourself at the start of a career, the barber's chair, the fitting room at the tailor's, and the wardrobe and
// mirror at home. A cut or a cloth paid for at a shop is yours afterwards: it hangs in the wardrobe at home, and you
// can change into anything you own there without paying again. Whatever you put on is what you wear in the world.
import * as THREE from 'three';
import { clearForeignService } from '../actors/uniform_service.js';
import { buildCharacter, randomLook, realify } from '../actors/rig.js';
import { whenHuman } from '../actors/human.js';
import { Animator } from '../actors/anim.js';
import { clamp } from '../util.js';
import { UNIFORMS, PINS, playerService, playerAlumni, setPlayerAlmaMater, uniformsFor, isHeadChar, playerArmyRank, isArmyUniform } from '../game/regalia.js';
import { choices as almaChoices, labelFor as almaLabel, mine as almaMine, choose as almaChoose, school as almaSchool, PIN_OF as ALMA_PIN } from '../game/alma.js';

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
export const SKINS = [0xf3d9c5, 0xe9c3a3, 0xd9a47c, 0xc08a62, 0xa06a46, 0x7b4f33, 0x5a3825, 0xf0cdb0];
export const HAIRS = [[0x1a1410, 'Black'], [0x3a2a20, 'Dark brown'], [0x5b3d26, 'Brown'], [0x8a6a45, 'Light brown'], [0xb9925e, 'Sandy'], [0x7a3b1e, 'Auburn'], [0x6e6e6e, 'Grey'], [0xa8a8a8, 'Silver']];
export const CLOTHS = [[0x1f2a44, 'Navy'], [0x2b2d31, 'Charcoal'], [0x16171a, 'Black'], [0x55585e, 'Mid grey'], [0x4a3628, 'Brown'], [0x2f3d2e, 'Bottle green'], [0x5a1f28, 'Claret'], [0x3d4a5c, 'Slate blue'], [0x6b5a3e, 'Khaki'], [0x5e4630, 'Tobacco'], [0x6a5a2a, 'Mustard']];
export const SHIRTS = [[0xe8e8e2, 'White'], [0xc9d6e6, 'Pale blue'], [0xeee3cc, 'Cream'], [0xd8c2c6, 'Pink'], [0xc8d0bc, 'Sage'], [0xb8c4d4, 'Grey-blue']];
export const TIES = [[0x6b3fa0, 'Purple'], [0x8a1c1c, 'Red'], [0x1c2a4a, 'Navy'], [0x2a2a2e, 'Black'], [0x2f5a3a, 'Green'], [0xb8902a, 'Gold']];
export const STYLES = ['Short back and sides', 'A side parting', 'Pinned up', 'Close-cropped', 'Long', 'Cropped curls', 'Swept back'];
export const WEAR_M = [[1, 'Suit and tie'], [2, 'Three-piece suit'], [0, 'Suit, open collar'], [4, 'Shirtsleeves and waistcoat']];
export const WEAR_F = [[0, 'Blouse and skirt'], [1, 'Skirt suit'], [2, 'Trouser suit']];
// the face: index in the look, label, low and high
const FACE = [[12, 'Face width', 0.86, 1.14], [13, 'Jaw', 0.84, 1.16], [14, 'Brow', 0.86, 1.14], [15, 'Nose', 0.86, 1.16], [16, 'Lips', 0.84, 1.16], [17, 'Cheekbones', 0.86, 1.14], [18, 'Age', 0.15, 0.85]];
const PRICE = { cut: 6, colour: 8, shave: 3, beard: 3, suit: 60, shirt: 12, tie: 5, glasses: 15, hat: { 3: 12, 4: 4, 6: 14, 7: 28, 8: 16 } };
// headwear: the tailor's hats (index 22 of the look), and the regalia that go with the head of state's office
export const HATS = [[0, 'Bare-headed'], [8, 'A bowler'], [7, 'A silk top hat'], [3, 'A wide-brimmed felt hat'], [6, 'A narrow-brimmed black hat'], [4, 'A knitted cap']];
export const REGALIA = [[9, 'The golden laurel'], [10, 'The crown']];
const REG = REGALIA.map((x) => x[0]);
const hatName = (k) => (HATS.concat(REGALIA).find((x) => x[0] === k) || [0, 'A hat'])[1];

export function fullLook(a) {
  const L = (a || []).slice();
  const d = [0xc8a07a, 0x23262b, 0xe8e8e2, 0x3a2a20, 1.76, 1, 0, 1, 0, 0x4a3a2a, 0, 1, 1, 1, 1, 1, 1, 1, 0.4, 0];
  for (let i = 0; i < d.length; i++) if (L[i] == null) L[i] = d[i];
  return L;
}

// ------------------------------------------------------------------ the stand: a small stage with the figure on it
export function stand(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x3a3028, 1.1));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(1.4, 2.6, 2.4); scene.add(key);
  const fill = new THREE.DirectionalLight(0xbfd4ff, 0.8); fill.position.set(-2, 1.6, 1.2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(0, 2.2, -2.5); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.6, 40), new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.8 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  let fig = null, anim = null, last = performance.now(), yaw = 0.35, close = false, raf = 0, drag = null, dims = null, alive = true, tie = 0x6b3fa0;
  const size = () => { const w = canvas.clientWidth || 300, h = canvas.clientHeight || 440; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const frame = () => {
    if (!alive) return;
    if (!drag) yaw += 0.0025;
    if (fig) fig.mesh.rotation.y = yaw;
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (anim) try { anim.update(dt, actx); } catch (e) { }
    const H = dims ? dims.headTop : 1.75;
    if (close) { cam.position.set(0, H - 0.12, 1.25); cam.lookAt(0, H - 0.16, 0); } else { cam.position.set(0, H * 0.55, 4.6); cam.lookAt(0, H * 0.5, 0); }
    R.render(scene, cam); raf = requestAnimationFrame(frame);
  };
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: yaw }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag) yaw = drag.y + (e.clientX - drag.x) * 0.012; });
  canvas.addEventListener('pointerup', () => { drag = null; });
  const actx = { vel: new THREE.Vector3(), grounded: true, ground: () => 0 };
  let pend = null;
  const api = {
    set(look, opts = {}) {
      if (opts.tie != null) tie = opts.tie;
      clearTimeout(pend); pend = setTimeout(() => {
        if (!alive) return;
        try {
          // JAP-64: the mirror shows the same realistic figure as in the world
          const nf = buildCharacter(look, { seed: 0, tie, detail: 0, real: true });
          if (!nf.real) whenHuman(() => { if (alive && fig === nf && realify(nf, look, { seed: 0, tie })) { anim = new Animator(nf, { gait: 0.55, seed: 3 }); for (let i = 0; i < 30; i++) anim.update(1 / 30, actx); } });
          if (fig) { scene.remove(fig.mesh); fig.mesh.geometry?.dispose?.(); }
          fig = nf; dims = nf.dims; scene.add(nf.mesh);
          // standing at ease, breathing, as anyone does in front of a mirror
          anim = new Animator(nf, { gait: 0.55, seed: 3 }); for (let i = 0; i < 30; i++) anim.update(1 / 30, actx);
        } catch (e) { console.warn('stand', e); }
      }, 60);
    },
    zoom(v) { close = v; }, get close() { return close; },
    dispose() { alive = false; cancelAnimationFrame(raf); if (fig) fig.mesh.geometry?.dispose?.(); R.dispose(); R.forceContextLoss?.(); },
  };
  size(); new ResizeObserver(size).observe(canvas); frame();
  return api;
}

// ------------------------------------------------------------------ the frame around it
const css = `
#dress{position:fixed;inset:0;z-index:60;background:rgba(10,8,6,.78);display:flex;align-items:center;justify-content:center;font-family:var(--serif, Georgia, serif)}
#dress .dp{background:#f3ead8;color:#2a2018;border-radius:10px;width:min(980px,96vw);height:min(720px,94vh);display:flex;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#dress .dl{flex:0 0 38%;background:radial-gradient(ellipse at 50% 35%,#4a3a2c,#1d1712);position:relative}
#dress .dl canvas{width:100%;height:100%;display:block;cursor:grab}
#dress .dl .zm{position:absolute;bottom:10px;left:10px;right:10px;display:flex;gap:6px;justify-content:center}
#dress .dr{flex:1;overflow:auto;padding:18px 22px}
#dress .kick{font:600 11px/1 system-ui;letter-spacing:.16em;text-transform:uppercase;color:#9a7a3a;margin-bottom:4px}
#dress h1{font-size:26px;margin:0 0 4px;font-weight:600}
#dress .note{font-size:13px;opacity:.75;margin:2px 0 8px}
#dress .row{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:6px 0}
#dress .row > i{font:normal 12px system-ui;min-width:94px;opacity:.75}
#dress .o{font:13px system-ui;padding:4px 9px;border-radius:5px;border:1px solid #b9a888;background:#fbf6ec;color:#2a2018;cursor:pointer}
#dress .o.on{background:#2a2018;color:#f3ead8;border-color:#2a2018}
#dress .o:disabled{opacity:.4;cursor:not-allowed}
#dress .sw{width:24px;height:24px;border-radius:50%;border:2px solid #b9a888;cursor:pointer;padding:0}
#dress .sw.on{box-shadow:0 0 0 2px #f3ead8,0 0 0 4px #2a2018}
#dress .sw:disabled{opacity:.3;cursor:not-allowed}
#dress .grp{border-top:1px solid #d8c9a8;padding:6px 0}
#dress .grp > b{display:block;font:600 11px system-ui;letter-spacing:.12em;text-transform:uppercase;color:#9a7a3a;margin:4px 0}
#dress input[type=range]{width:180px}
#dress input[type=text],#dress input[type=number],#dress select{font:15px var(--serif,Georgia,serif);padding:5px 8px;border:1px solid #b9a888;border-radius:5px;background:#fffaf0 !important;color:#2a2018 !important;-webkit-text-fill-color:#2a2018}
#dress select option{color:#2a2018;background:#fffaf0}
#dress .bill{background:#ebdfc6;border-radius:6px;padding:8px 10px;font-size:13px;margin:8px 0}
#dress .act{display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap}
#dress .act button{font:600 14px system-ui;padding:8px 14px;border-radius:6px;border:1px solid #2a2018;background:#2a2018;color:#f3ead8;cursor:pointer}
#dress .act button.x{background:transparent;color:#2a2018}
#dress .act button:disabled{opacity:.4}
#dress .msg{color:#8a2a1a;min-height:1.2em;font-size:13px}
#dress .q{font-size:19px;margin:10px 0 6px}
#dress .chips{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}
#dress .chip{font:12px system-ui;padding:3px 8px;border-radius:12px;background:#2a2018;color:#f3ead8}
#dress .chip.away{opacity:.25;text-decoration:line-through}
@media (max-width:700px){#dress .dp{flex-direction:column}#dress .dl{flex:0 0 40%}}
`;
function frame(G) {
  if (!document.getElementById('dressCss')) { const st = document.createElement('style'); st.id = 'dressCss'; st.textContent = css; document.head.append(st); }
  document.getElementById('dress')?.remove();
  const prevNoMenu = G ? G._noMenuOnUnlock : false;
  if (G) G._noMenuOnUnlock = true;
  try { G?.input?.releaseLock?.(); } catch {}
  try { if (document.pointerLockElement) document.exitPointerLock?.(); } catch {}
  const root = document.createElement('div'); root.id = 'dress';
  root.style.cursor = 'default';
  root.innerHTML = '<div class="dp" role="dialog" aria-modal="true"><div class="dl"><canvas aria-label="Your figure; drag to turn"></canvas><div class="zm"></div></div><div class="dr"></div></div>';
  document.body.append(root);
  const st = stand(root.querySelector('canvas'));
  const zm = root.querySelector('.zm');
  const zb = (t, v) => { const b = document.createElement('button'); b.className = 'o'; b.textContent = t; b.onclick = () => st.zoom(v); zm.append(b); };
  zb('The whole figure', false); zb('The face', true);
  for (const ev of ['keydown', 'keyup', 'mousedown', 'pointerdown', 'click']) root.addEventListener(ev, (e) => e.stopPropagation());
  return { root, right: root.querySelector('.dr'), st, close() { st.dispose(); root.remove(); if (G) G._noMenuOnUnlock = prevNoMenu; } };
}
const H = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
function opts(label, list, cur, fn, dis) { const r = H('div', 'row'); r.append(H('i', null, label)); for (const [v, t] of list) { const b = H('button', 'o' + (v === cur ? ' on' : ''), t); b.type = 'button'; if (dis && dis(v)) b.disabled = true; b.onclick = () => fn(v); r.append(b); } return r; }
function swatches(label, list, cur, fn, dis) { const r = H('div', 'row'); r.append(H('i', null, label)); for (const it of list) { const [v, t] = Array.isArray(it) ? it : [it, '']; const b = H('button', 'sw' + (v === cur ? ' on' : '')); b.type = 'button'; b.title = t; b.setAttribute('aria-label', t || 'colour'); b.style.background = '#' + v.toString(16).padStart(6, '0'); if (dis && dis(v)) b.disabled = true; b.onclick = () => fn(v); r.append(b); } return r; }
function slider(label, v, lo, hi, fn) { const r = H('div', 'row'); r.append(H('i', null, label)); const s = H('input'); s.type = 'range'; s.min = 0; s.max = 100; s.value = Math.round((v - lo) / (hi - lo) * 100); s.oninput = () => fn(lo + (hi - lo) * s.value / 100); r.append(s); return r; }
function actions(list) { const a = H('div', 'act'); for (const [t, fn, cls, dis] of list) { const b = H('button', cls || '', t); b.type = 'button'; if (dis) b.disabled = true; b.onclick = fn; a.append(b); } return a; }

// ------------------------------------------------------------------ what you own
export function wardrobeOf(G) {
  const s = G.career.s, L = fullLook(s.look?.length ? s.look : G.seed.you.look);
  const W = (s.wardrobe = s.wardrobe || { wear: [], suit: [], shirt: [], tie: [] });
  for (const k of ['wear', 'suit', 'shirt', 'tie', 'hat']) W[k] = W[k] || [];
  if (L[22] && !REG.includes(L[22]) && L[22] !== 1 && !W.hat.includes(L[22])) W.hat.push(L[22]);
  const add = (a, v) => { if (v != null && !a.includes(v)) a.push(v); };
  add(W.wear, L[6] ? 'f' + (L[19] || 0) : 'm' + L[11]); add(W.suit, L[1]); add(W.shirt, L[2]); add(W.tie, s.tie ?? 0x6b3fa0);
  if (!W.seeded) { W.seeded = 1; add(W.shirt, 0xe8e8e2); add(W.shirt, 0xc9d6e6); add(W.wear, L[6] ? 'f0' : 'm1'); add(W.wear, L[6] ? 'f1' : 'm0'); }
  return W;
}
const decreed = (G) => { const u = G.career.s.uniform; return u && u.by && !u.revoked ? u : null; };

// ------------------------------------------------------------------ the barber, the tailor, the wardrobe, the mirror
export function openDresser(G, shop = 'home') {
  const s = G.career.s, base = fullLook(s.look?.length ? s.look : G.seed.you.look), baseTie = s.tie ?? 0x6b3fa0;
  const v = base.slice(); let tie = baseTie, msg = '', bespoke = false;
  const F = frame(G), W = wardrobeOf(G);
  const atB = shop === 'barber', atT = shop === 'tailor', atH = shop === 'home' || shop === 'mirror';
  return new Promise((res) => {
    const bill = () => {
      const it = []; if (!atB && !atT) return it;
      if (atB && v[7] !== base[7]) it.push(['A new cut', PRICE.cut]);
      if (atB && v[3] !== base[3]) it.push(['A colour', PRICE.colour]);
      if (atB && v[10] !== base[10]) it.push([v[10] ? 'A beard shaped' : 'A hot-towel shave', v[10] ? PRICE.beard : PRICE.shave]);
      if (atT) {
        const wk = v[6] ? 'f' + v[19] : 'm' + v[11];
        const wearCh = v[6] ? v[19] !== base[19] : v[11] !== base[11];
        if ((v[1] !== base[1] || wearCh) && !(W.wear.includes(wk) && W.suit.includes(v[1]))) it.push([bespoke ? 'A suit, made to measure' : 'A suit off the rail', bespoke ? PRICE.suit * 3 : PRICE.suit]);
        if (v[2] !== base[2] && !W.shirt.includes(v[2])) it.push(['A shirt', PRICE.shirt]);
        if (tie !== baseTie && !W.tie.includes(tie)) it.push(['A tie', PRICE.tie]);
        if (v[8] !== base[8] && v[8]) it.push(['Glasses', PRICE.glasses]);
        if ((v[22] || 0) !== (base[22] || 0) && v[22] && !REG.includes(v[22]) && !W.hat.includes(v[22])) it.push([hatName(v[22]), PRICE.hat[v[22]] || 12]);
      }
      return it;
    };
    const set = (i, x) => { v[i] = x; msg = ''; draw(); };
    const draw = () => {
      F.st.set(G.dressNow ? G.dressNow(v) : v, { tie });
      const R = F.right; R.replaceChildren();
      const it = bill(), tot = it.reduce((a, x) => a + x[1], 0), fem = !!v[6];
      R.append(H('div', 'kick', atB ? 'The barber\u2019s chair' : atT ? 'The fitting room' : shop === 'mirror' ? 'The mirror' : 'At home'), H('h1', null, atB ? 'A cut, a shave, a colour' : atT ? 'Cloth, cut and shirt' : 'Your wardrobe'));
      R.append(H('p', 'note', `Purse ${fmt(s.cash || 0)}. ${atH ? 'Anything you own, free to put on. A new cut is the barber\u2019s; new cloth is the tailor\u2019s.' : atB ? 'Pay for what you change. The mirror at home is free.' : 'What you buy here hangs in your wardrobe at home afterwards.'}`));
      const u = decreed(G); if (u) R.append(H('p', 'note', `By decree, everyone in public life wears the ${u.name.toLowerCase()}, you with them. What you choose here waits in the wardrobe for the day the decree is lifted; the hair and the glasses are yours now.`));
      // hair
      const g1 = H('div', 'grp'); g1.append(H('b', null, 'Hair'));
      g1.append(opts('Style', STYLES.map((t, i) => [i, t]).filter(([i]) => fem || i !== 2), v[7], (x) => set(7, x), () => !atB));
      g1.append(swatches('Colour', HAIRS, v[3], (x) => set(3, x), () => !atB));
      if (!fem) g1.append(opts('Beard', [[0, 'Clean-shaven'], [1, 'A beard']], v[10] ? 1 : 0, (x) => set(10, x), () => !atB));
      if (!atB) g1.append(H('p', 'note', 'The barber on Main Street does the hair and the beard.'));
      R.append(g1);
      // clothes
      const inUni = atH && (v[29] | 0) > 0;
      const g2 = H('div', 'grp'); g2.append(H('b', null, 'Clothes'));
      if (inUni) { g2.append(H('p', 'note', 'In uniform. Your civilian clothes are put away and stay off until you change back: choose Civilian clothes under Military dress below.')); R.append(g2); }
      else {
      const wl = fem ? WEAR_F : WEAR_M, wi = fem ? 19 : 11;
      g2.append(opts('Cut', wl, v[wi], (x) => set(wi, x), (x) => (atB) || (atH && !W.wear.includes((fem ? 'f' : 'm') + x))));
      g2.append(swatches(fem ? 'Cloth' : 'Suit cloth', CLOTHS, v[1], (x) => set(1, x), (x) => atB || (atH && !W.suit.includes(x))));
      g2.append(swatches(fem ? 'Blouse' : 'Shirt', SHIRTS, v[2], (x) => set(2, x), (x) => atB || (atH && !W.shirt.includes(x))));
      if (!fem) g2.append(swatches('Tie', TIES, tie, (x) => { tie = x; msg = ''; draw(); }, (x) => atB || (atH && !W.tie.includes(x))));
      g2.append(opts('Glasses', [[1, 'Yes'], [0, 'No']], v[8] ? 1 : 0, (x) => set(8, x), () => atB));
      if (atT) { const r = H('div', 'row'); const c = H('input'); c.type = 'checkbox'; c.checked = bespoke; c.onchange = () => { bespoke = c.checked; draw(); }; const l = H('label', 'note'); l.append(c, ` Made to measure (${fmt(PRICE.suit * 3)}) rather than off the rail (${fmt(PRICE.suit)})`); r.append(l); g2.append(r); }
      if (atB) g2.append(H('p', 'note', 'The tailor two doors down does the cloth.'));
      R.append(g2);
      }
      // headwear: hats from the tailor; the laurel and the crown are kept with the head of state's office
      { const g3 = H('div', 'grp'), head = !!G.isHead, cur = v[22] === 1 ? 0 : (v[22] || 0);
        g3.append(H('b', null, 'Headwear'));
        const ok = (x) => x === 0 || (REG.includes(x) ? head && !atT : atT || W.hat.includes(x));
        if (!inUni) g3.append(opts('Hat', HATS, cur, (x) => set(22, x), (x) => atB || !ok(x)));
        if (head) g3.append(opts(G.headTitle === 'Sovereign' ? 'The regalia' : 'Of the office', REGALIA, cur, (x) => set(22, x), (x) => atB || atT));
        g3.append(H('p', 'note', head ? `The laurel and the crown are kept with the office of ${G.headTitle || 'head of state'}: wear either when you like, from the wardrobe or the mirror. Hats are the tailor\u2019s.` : atT ? 'A hat bought here hangs in the wardrobe at home.' : 'The tailor on Main Street sells hats.'));
        R.append(g3); }
      // military dress and institution pins: the same rules for whoever stands at the mirror
      if (atH) {
        const svc = playerService(G), head = isHeadChar(G, 'you'), eggs = head && svc.veteran;
        const g4 = H('div', 'grp'); g4.append(H('b', null, 'Military dress'));
        const grad = playerAlumni(G).length > 0 || !!almaMine(G), own = uniformsFor(svc, grad), ul0 = G.military ? G.military.wardrobe(own) : own;
        // the one you have on stays listed, so it can always be taken off
        const ul = ul0.concat(v[29] && !ul0.some((u) => u.k === v[29]) && UNIFORMS.find((u) => u.k === v[29]) ? [UNIFORMS.find((u) => u.k === v[29])] : []);
        if (ul.length) {
          const cur = v[29] || 0;
          g4.append(opts('Uniform', [[0, 'Civilian clothes']].concat(ul.map((u) => [u.k, u.name])), cur, (x) => { v[37] = isArmyUniform(x) ? playerArmyRank(G) : 0;
            const next = v.slice(); next[29] = x;
            clearForeignService(next);
            for (const i of [33, 37, 39]) if (i < next.length && next[i] !== v[i]) v[i] = next[i];
            set(29, x); }));   // JAP-83: dressed by earned rank
          if ((cur >= 1 && cur <= 4) || cur === 11) g4.append(opts('Cover', [[0, 'Dress cover'], [1, 'No cover / Barehead']], (v[35] || s.hatOff) ? 1 : 0, (x) => { s.hatOff = !!x; set(35, x); }));   // JAP-68; JAP-100: kept in step with the live hat toggle (G.career.s.hatOff)
          g4.append(opts('Hat (live, I)', [[0, 'Hat on'], [1, 'Hat off (bare crown)']], s.hatOff ? 1 : 0, (x) => { s.hatOff = !!x; try { G.restyle?.(s.look?.length ? s.look : v); } catch (e) { console.warn(e); } draw(); }));   // JAP-100
          if (cur >= 1 && cur <= 4 && v[35]) g4.append(H('p', 'note', 'Barehead: the uniform is worn without its peaked cover. The golden laurel, if worn, rests directly on the head.'));
          const U = UNIFORMS.find((u) => u.k === cur);
          g4.append(H('p', 'note', `${svc.branch === 'army' ? 'Army' : 'Navy'} service on your record. ${U ? U.name + ': ' + U.desc + '.' : 'Your branch dress, with the ribbons you earned, for ceremonies, formal events, balls and parades.'}${eggs ? ` As ${G.headTitle || 'head of state'} who served, your uniform carries the Commander-in-Chief\u2019s gold shoulder boards and the scrambled eggs on the cap\u2019s visor, and pairs with the golden laurel.` : ''}`));
        } else g4.append(H('p', 'note', svc.src === 'military' ? 'Your enlisted service dress is drawn from the locker at your command post.' : 'Dress uniform is for those who served.'));
        R.append(g4);
        const al = playerAlumni(G);
        const g5 = H('div', 'grp'); g5.append(H('b', null, 'Alma mater & lapel pins'));
        // the school you came up through is named once, as your faith is, and then it is printed and stays (alma.js)
        const am = almaMine(G);
        if (am) g5.append(H('p', null, `Alma mater: ${almaLabel(almaSchool(am.k), am.state)}. It is printed in the Directory, and it stays.`));
        else g5.append(opts('Alma mater', almaChoices().map((S) => [S.k, almaLabel(S, G.seed?.you?.state)]), null, (x) => {
          if (!almaChoose(G, x)) return;
          s.almaChosen = true;
          const pin = ALMA_PIN[x] || 0; if (pin) { setPlayerAlmaMater(G, pin); set(30, pin); } else draw();
        }));
        const alNow = playerAlumni(G);
        g5.append(opts('Pin', [[0, 'No pin']].concat(PINS.filter((q) => alNow.includes(q.k)).map((q) => [q.k, q.name])), v[30] || 0, (x) => { s.almaChosen = true; set(30, x); }));
        g5.append(H('p', 'note', am ? 'The pins of the schools and services on your record; the one you choose sits on your left lapel.' : 'Name the school you came up through, once: it is printed and stays. Its gilt-rimmed enamel pin then sits on your left lapel.'));
        R.append(g5);
      }
      R.append(H('div', 'bill', it.length ? it.map((x) => `${x[0]}: ${fmt(x[1])}`).join(' \u00b7 ') + ` \u00b7 Total ${fmt(tot)}` : 'Nothing to pay.'));
      R.append(H('div', 'msg', msg));
      R.append(actions([['Leave it', () => { F.close(); res(null); }, 'x'], [tot ? `Pay ${fmt(tot)}` : 'Done', () => {
        const changed = v.some((x, i) => x !== base[i]) || tie !== baseTie;
        if (!changed) { F.close(); res(null); return; }
        if (tot > (s.cash || 0)) { msg = `Your purse does not cover ${fmt(tot)}.`; draw(); return; }
        s.cash = +((s.cash || 0) - tot).toFixed(1);
        if (atT || atB) { const add = (a, x) => { if (!a.includes(x)) a.push(x); }; add(W.wear, (v[6] ? 'f' + v[19] : 'm' + v[11])); add(W.suit, v[1]); add(W.shirt, v[2]); add(W.tie, tie); if (atT && v[22] && !REG.includes(v[22])) add(W.hat, v[22]); }
        s.look = v.slice(); s.tie = tie; s.groomed = s.day;
        try { G.restyle?.(s.look); } catch (e) { console.warn(e); }
        G.clock.minute += atB ? 40 : atT ? 60 : 10;
        G.career.log(atB ? 'A new look from the barber.' : atT ? 'New clothes from the tailor.' : 'You changed at home.', 'town');
        if (atH && REG.includes(v[22]) && v[22] !== base[22]) G.career.log(`You put on ${hatName(v[22]).toLowerCase()}.`, 'town');
        if (atH && (v[29] || 0) !== (base[29] || 0)) G.career.log(v[29] ? `You put on ${UNIFORMS.find((u) => u.k === v[29])?.name || 'your uniform'}.` : 'You changed back into civilian clothes.', 'town');
        F.close(); res(atH ? 'You dress for the day.' : `Paid ${fmt(tot)}. ${atB ? 'The barber holds up the hand mirror. People will notice.' : 'The cutter brushes the shoulders and steps back. It is you, and better.'}`);
      }]]));
    };
    draw();
  });
}

// ------------------------------------------------------------------ making yourself, at the start of a career
const QUIZ = [
  { q: 'The Union\u2019s first duty is \u2014', a: [['To let people get on and prosper', { econ: 26, wel: -12 }], ['To leave people alone', { lib: 28, econ: 10 }], ['To keep the Union safe', { def: 26, lib: -10 }], ['To look after those who cannot', { wel: 28, econ: -14 }]] },
  { q: 'A mill closes in a town of four thousand. You \u2014', a: [['Let the market find them work', { econ: 24, wel: -14 }], ['Vote federal retraining money', { wel: 24, econ: -12 }], ['Put a tariff on the imports', { econ: -18, def: 8 }], ['Say plainly it is the state\u2019s job', { lib: 20, wel: -10 }]] },
  { q: 'On the militia \u2014', a: [['Larger, and better paid', { def: 28, econ: -8 }], ['Under civilian control, always', { lib: 24, def: -12 }], ['Cheaper. It is a line in a budget', { econ: 18, def: -16 }], ['For floods and fires, not for order', { wel: 16, def: -14 }]] },
  { q: 'A newspaper prints something the Treasury wanted kept quiet. You \u2014', a: [['Prosecute. There are rules', { lib: -28, def: 8 }], ['Defend them on the floor', { lib: 30 }], ['Ask them quietly not to do it again', { lib: -6 }], ['Say nothing and read it', { lib: 8 }]] },
  { q: 'Taxes should \u2014', a: [['Fall, and keep falling', { econ: 28, wel: -16 }], ['Pay for provision', { wel: 26, econ: -16 }], ['Pay for the fleet', { def: 24, econ: 6 }], ['Be simple enough to understand', { econ: 8, lib: 8 }]] },
  { q: 'When your party is wrong, you \u2014', a: [['Vote with them anyway', {}, 22], ['Vote how the district would', {}, -6], ['Vote your conscience and say why', {}, -20], ['Get the bill changed first', {}, 6]] },
];
const ARCH = { FED: { econ: 36, lib: 6, def: 26, wel: -30 }, COM: { econ: -30, lib: 14, def: -8, wel: 32 } };
function posOf(ans) { const p = { econ: 0, lib: 0, def: 0, wel: 0 }; let loyal = 0; ans.forEach((ai, qi) => { if (ai == null) return; const a = QUIZ[qi].a[ai]; for (const k in a[1]) p[k] += a[1][k]; loyal += a[2] || 0; }); for (const k in p) p[k] = clamp(Math.round(p[k] * 1.25), -100, 100); return { pos: p, loyal }; }
const dist = (p, a) => Math.sqrt(Object.keys(a).reduce((s, k) => s + (p[k] - a[k]) ** 2, 0));
const AXES = [['econ', 'Labour', 'Free trade'], ['lib', 'Order', 'Liberty'], ['def', 'Peace', 'Defence'], ['wel', 'Retrenchment', 'Provision']];

export function openCreator(G, { states = [], creeds = {}, nameFor = null, done } = {}) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const st0 = (states.find((x) => x.n === 'Nieuw Oranje') || states[0] || { n: 'Nieuw Oranje' }).n;
  const M = { name: nameFor ? nameFor(st0, 0) : '', state: st0, dist: 7, creed: (states.find((x) => x.n === st0)?.creed) || 'kerk', look: fullLook(randomLook((Date.now() % 9999) + 1, { fem: false })), tie: 0x6b3fa0, answers: QUIZ.map(() => null), party: null };
  M.look[11] = 1; M.look[19] = 0;
  const F = frame(); let step = 'look';
  const R = F.right;
  const draw = () => {
    F.st.set(M.look, { tie: M.tie });
    R.replaceChildren();
    if (step === 'look') {
      const L = M.look, fem = !!L[6], set = (i, x) => { L[i] = x; draw(); };
      R.append(H('div', 'kick', 'Swearing in'), H('h1', null, 'Raise your right hand.'), H('p', 'note', 'Everything after this is between you and them.'));
      const nr = H('div', 'row'); const nm = H('input'); nm.type = 'text'; nm.maxLength = 40; nm.value = M.name; nm.placeholder = 'Your name'; nm.oninput = () => { M.name = nm.value; }; nm.style.width = '240px';
      const rr = H('button', 'o', 'Another name'); rr.type = 'button'; rr.onclick = () => { if (nameFor) { M.name = M._auto = nameFor(M.state, M.look[6] ? 1 : 0); draw(); } };
      nr.append(H('i', null, 'Name'), nm, rr); R.append(nr);
      const sr = H('div', 'row'); const sel = H('select'); for (const s of states) { const o = H('option', null, s.n); o.value = s.n; if (s.n === M.state) o.selected = true; sel.append(o); }
      sel.onchange = () => { const old = nameFor && M.name === M._auto; M.state = sel.value; const st = states.find((x) => x.n === M.state); if (st?.creed && creeds[st.creed]) M.creed = st.creed; if (old) M.name = M._auto = nameFor(M.state, M.look[6] ? 1 : 0); draw(); };
      const di = H('input'); di.type = 'number'; di.min = 1; di.max = Math.max(1, (states.find((x) => x.n === M.state)?.seats) || 14); di.value = M.dist; di.style.width = '64px'; di.oninput = () => { M.dist = clamp(+di.value || 1, 1, +di.max); };
      sr.append(H('i', null, 'Seat'), sel, H('span', 'note', ' district '), di); R.append(sr);
      const stD = states.find((x) => x.n === M.state); if (stD?.note) R.append(H('p', 'note', stD.note));
      const cr = H('div', 'row'); const cs = H('select'); for (const [k, c] of Object.entries(creeds)) { if (k === 'consul') continue; const o = H('option', null, (c.t || c.name || k).replace(/^./, (x) => x.toUpperCase())); o.value = k; if (k === M.creed) o.selected = true; cs.append(o); } cs.onchange = () => { M.creed = cs.value; }; cr.append(H('i', null, 'Faith'), cs); R.append(cr);
      // where you were schooled: named here, like your faith, and printed in the Directory of the Congress; it stays
      const ar = H('div', 'row'); const as = H('select'); { const o0 = H('option', null, 'Name your school'); o0.value = ''; if (!M.alma) o0.selected = true; as.append(o0); } for (const S of almaChoices()) { const o = H('option', null, almaLabel(S, M.state)); o.value = S.k; if (S.k === M.alma) o.selected = true; o.title = S.note; as.append(o); } as.onchange = () => { M.alma = as.value || null; draw(); }; ar.append(H('i', null, 'Alma mater'), as); R.append(ar);
      { const S = almaChoices().find((x) => x.k === M.alma); R.append(H('p', 'note', S ? `${S.note} Once you are sworn in it is printed, and it stays.` : 'Where you came up through. Once you are sworn in it is printed, and it stays.')); }
      const g = H('div', 'grp'); g.append(H('b', null, 'The body'));
      g.append(opts('Frame', [[0, 'Masculine'], [1, 'Feminine']], fem ? 1 : 0, (x) => { L[6] = x; if (nameFor && M.name === M._auto) M.name = M._auto = nameFor(M.state, x ? 1 : 0); if (x) { L[10] = 0; L[4] = Math.min(L[4], 1.74); if (L[7] === 2) L[7] = 1; } else { L[4] = Math.max(L[4], 1.66); if (L[7] === 2) L[7] = 1; } draw(); }));
      g.append(swatches('Skin', SKINS, L[0], (x) => set(0, x)));
      g.append(slider('Height', L[4], fem ? 1.5 : 1.6, fem ? 1.8 : 1.96, (x) => { L[4] = +x.toFixed(3); F.st.set(L, { tie: M.tie }); }));
      g.append(slider('Build', L[5], 0.84, 1.24, (x) => { L[5] = +x.toFixed(3); F.st.set(L, { tie: M.tie }); }));
      R.append(g);
      const gf = H('div', 'grp'); gf.append(H('b', null, 'The face'));
      for (const [i, t, lo, hi] of FACE) gf.append(slider(t, L[i], lo, hi, (x) => { L[i] = +x.toFixed(3); F.st.zoom(true); F.st.set(L, { tie: M.tie }); }));
      gf.append(swatches('Eyes', [[0x4a3a2a, 'Brown'], [0x3d5a7a, 'Blue'], [0x5a6a4a, 'Green'], [0x6a6a6a, 'Grey'], [0x2a1e16, 'Dark']], L[9], (x) => set(9, x)));
      R.append(gf);
      const gh = H('div', 'grp'); gh.append(H('b', null, 'Hair'));
      gh.append(opts('Style', STYLES.map((t, i) => [i, t]).filter(([i]) => fem || i !== 2), L[7], (x) => set(7, x)));
      gh.append(swatches('Colour', HAIRS, L[3], (x) => set(3, x)));
      if (!fem) gh.append(opts('Beard', [[1, 'Yes'], [0, 'No']], L[10] ? 1 : 0, (x) => set(10, x)));
      gh.append(opts('Glasses', [[1, 'Yes'], [0, 'No']], L[8] ? 1 : 0, (x) => set(8, x)));
      R.append(gh);
      const gc = H('div', 'grp'); gc.append(H('b', null, 'Dress'));
      gc.append(opts('Cut', fem ? WEAR_F : WEAR_M, fem ? L[19] : L[11], (x) => set(fem ? 19 : 11, x)));
      gc.append(swatches('Cloth', CLOTHS, L[1], (x) => set(1, x)));
      gc.append(swatches(fem ? 'Blouse' : 'Shirt', SHIRTS, L[2], (x) => set(2, x)));
      if (!fem) gc.append(swatches('Tie', TIES, M.tie, (x) => { M.tie = x; draw(); }));
      R.append(gc);
      R.append(actions([['Back', () => { F.close(); done?.(null); }, 'x'], ['Surprise me', () => { const fem2 = Math.random() < 0.5; M.look = fullLook(randomLook((Date.now() % 99999) + 7, { fem: fem2 })); M.look[11] = pick([0, 1, 2]); M.look[19] = pick([0, 1, 2]); M.tie = pick(TIES)[0]; if (nameFor) M.name = M._auto = nameFor(M.state, fem2 ? 1 : 0); draw(); }, 'x'], ['Take the oath', () => { if (!M.name.trim() && nameFor) M.name = nameFor(M.state, M.look[6] ? 1 : 0); step = 'quiz'; draw(); }]]));
    } else if (step === 'quiz') {
      const A = M.answers, cur = A.findIndex((x) => x == null), all = cur < 0, { pos } = posOf(A), n = A.filter((x) => x != null).length;
      const dF = dist(pos, ARCH.FED), dC = dist(pos, ARCH.COM);
      R.append(H('div', 'kick', 'Before the ballot'), H('h1', null, 'Nobody is going to tell you what you think.'), H('p', 'note', 'One question at a time. As you answer, the benches that no longer fit fall away.'));
      const ch = H('div', 'chips'); for (const [k, t] of [['FED', 'Federalist'], ['COM', 'Commonwealth']]) { const c = H('span', 'chip', t); if (n >= 2 && (k === 'FED' ? dF > dC + 18 : dC > dF + 18)) c.classList.add('away'); ch.append(c); } R.append(ch);
      const done2 = H('div', 'row'); A.forEach((ai, qi) => { if (ai == null) return; const b = H('button', 'o', `${qi + 1}. ${QUIZ[qi].a[ai][0]}`); b.type = 'button'; b.onclick = () => { for (let i = qi; i < A.length; i++) A[i] = null; draw(); }; done2.append(b); }); if (n) R.append(done2);
      if (!all) { const q = QUIZ[cur]; R.append(H('p', 'note', `Question ${cur + 1} of ${QUIZ.length}`), H('div', 'q', q.q)); const r = H('div', 'row'); q.a.forEach((a, ai) => { const b = H('button', 'o', a[0]); b.type = 'button'; b.onclick = () => { A[cur] = ai; draw(); }; r.append(b); }); R.append(r); }
      else R.append(H('p', 'note', 'Six of six. That is enough for the returning officer. You can still open any answer above and change it.'));
      R.append(actions([['Back', () => { step = 'look'; draw(); }, 'x'], ['See where that puts me', () => { step = 'sorted'; draw(); }, '', !all]]));
    } else {
      const { pos } = posOf(M.answers), dF = dist(pos, ARCH.FED), dC = dist(pos, ARCH.COM), near = dF < dC ? 'FED' : 'COM', far = Math.min(dF, dC) > 70;
      R.append(H('div', 'kick', 'The returning officer reads it back'), H('h1', null, far ? 'Neither of them fits you.' : near === 'FED' ? 'That is a Federalist.' : 'That is a Commonwealth answer.'));
      R.append(H('p', 'note', AXES.map(([k, lo, hi]) => `${(pos[k] >= 0 ? hi : lo).toLowerCase()} ${Math.abs(pos[k])}`).join(' \u00b7 ')));
      R.append(H('p', null, far ? 'You are a long way from both benches. You can still take a ticket and live with it.' : 'You could take their ticket. You could also take the other one; plenty do, and some of them last longer.'));
      R.append(H('p', 'note', `${M.name}, Representative-elect for ${M.state}, district ${M.dist}.`));
      const finish = (party) => { F.close(); done?.({ name: M.name.trim(), party, state: M.state, dist: M.dist, creed: M.creed, alma: M.alma || null, look: M.look.slice(), tie: M.tie, answers: M.answers.slice(), pos }); };
      R.append(actions([['Back', () => { step = 'quiz'; draw(); }, 'x'], ['Take the Federalist ticket', () => finish('FED'), near === 'FED' ? '' : 'x'], ['Take the Commonwealth ticket', () => finish('COM'), near === 'COM' ? '' : 'x']]));
    }
  };
  M._auto = M.name;
  draw();
}
