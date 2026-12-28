// Cinema Rex on Quay Avenue, and the studio behind it: Kings Bend Pictures, a converted warehouse by the wharf.
// Every week the studio finishes a picture, made from what the country has lived through: a flood, a vote, a match,
// a quarrel with the Reach, one of the Greatest. The pictures are silent, in the old style: painted scenes, figures
// against the light, and title cards. You buy a ticket, sit in the dark, and watch it through. The Courier reviews it.
import { rng, el, clamp, bus, dateOf } from '../util.js';

const STUDIO = 'Kings Bend Pictures';
const GENRES = ['drama', 'comedy', 'river picture', 'political drama', 'sporting picture', 'romance'];
const films = (G) => (G.career.s.films ||= []);

function people(G, r, n) { const P = (G.cast?.list || []).filter((x) => x.wset === 'esopus' && x.name && x.job), out = new Set(); while (out.size < n && P.length) out.add(P[Math.floor(r() * P.length)].name); return [...out]; }

// what the studio makes this week: from the wire, the annals, the League, the Greatest
function make(G) {
  const s = G.career.s, r = rng('film:' + s.day), F = films(G), wk = Math.floor(s.day / 7);
  if (F.some((f) => f.wk === wk)) return;
  const L = s.league, gr = s.world?.greatest?.list?.at(-1), bread = Number(s.bread || 2.6).toFixed(2), realm = Object.entries(s.realms || {}).sort((a, b) => a[1] - b[1])[0];
  const ideas = [
    { g: 'river picture', t: 'The Second Step', p: 'The night the river came up Main Street, and the baker who would not close.', shots: ['river', 'street', 'rain', 'street', 'dawn'], cards: ['Esopus, the night of the storm.', '\u201cIf I close the door, who opens it in the morning?\u201d', 'The water reached the second step, and stopped.', 'In the morning, the bread was on the counter.'] },
    { g: 'political drama', t: s.bill ? `The ${s.bill.title.replace(/^the /i, '').split(' ').slice(0, 3).join(' ')}` : 'The Long Session', p: 'A young member, a vote that goes the wrong way, and a long walk home along the avenue.', shots: ['chamber', 'chamber', 'avenue', 'night', 'chamber'], cards: ['The House is sitting.', '\u201cThe ayes have it\u2026 the noes have it.\u201d', 'Some votes are won in the corridor.', '\u201cI will vote with my district, and answer for it.\u201d'] },
    { g: 'sporting picture', t: `The Kings at ${L?.season ? 'Season ' + L.season : 'Kings Bend'}`, p: 'A paddle player from the wharf gets one chance in the League, against the champions.', shots: ['court', 'crowd', 'court', 'court', 'crowd'], cards: ['Kings Bend Ground. A Tuesday.', '\u201cKeep your eye on the ball and your mouth shut.\u201d', 'Eleven points. Nobody breathes.', 'The wharf will talk of nothing else for a week.'] },
    { g: 'comedy', t: `Bread at ${bread}`, p: 'A grocer, a mix-up with two delivery vans, and the whole of Front Street in the wrong kitchen.', shots: ['street', 'street', 'shop', 'street', 'dawn'], cards: ['Front Street, eight in the morning.', '\u201cThat is not my flour. That is not even flour.\u201d', 'By noon, the entire street had swapped dinners.', 'Nobody complained. Some of them married.'] },
    { g: 'romance', t: 'Two on the Bridge', p: 'A clerk at the Town Hall and a tug pilot, and a summer of meeting halfway across Kings Bend Bridge.', shots: ['bridge', 'river', 'bridge', 'night', 'dawn'], cards: ['Halfway across, every evening at six.', '\u201cYou are late.\u201d \u201cThe river was late.\u201d', 'The summer ended. The bridge did not.', ''] },
  ];
  if (realm && realm[1] < -20) ideas.push({ g: 'drama', t: 'Across the Border', p: 'A customs officer on the line with the Reach, and the night a truck came through with no papers and a child asleep in the back.', shots: ['night', 'avenue', 'night', 'rain', 'dawn'], cards: ['The border post. Midnight.', '\u201cOpen the back.\u201d', 'Some orders are written. Some are not.', 'He wrote nothing in the book that night.'] });
  if (gr) ideas.push({ g: 'drama', t: gr.name, p: `The life of ${gr.name}, chosen for the Greatest: ${gr.why}`, shots: ['chamber', 'street', 'chamber', 'avenue', 'dawn'], cards: [`${gr.name}.`, gr.why, '\u201cThey will forget the speeches. Let them remember the road.\u201d', 'The House chose. The marble is still being cut.'] });
  const x = ideas[Math.floor(r() * ideas.length)], crew = people(G, r, 4);
  F.unshift({ wk, d: s.day, ...x, dir: crew[0] || 'a director from the wharf', cast: crew.slice(1), stars: 2 + Math.floor(r() * 4), seen: false });
  if (F.length > 12) F.length = 12;
  G.career.wire?.(`${STUDIO} opens \u201c${x.t}\u201d at Cinema Rex this week, directed by ${crew[0] || 'a newcomer'}.`, 'The Esopus Courier');
}

// the projector: painted scenes in sepia, figures against the light, and the title cards between them
function scene(c, kind, t, r) {
  const W = c.canvas.width, H = c.canvas.height, k = (a) => `rgba(${a[0]},${a[1]},${a[2]},${a[3] ?? 1})`;
  const sky = kind === 'night' ? [30, 26, 22] : kind === 'rain' ? [80, 72, 60] : kind === 'dawn' ? [200, 170, 130] : [170, 150, 118];
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, k(sky)); g.addColorStop(1, k(sky.map((v) => v * 0.55))); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const ink = 'rgba(28,22,16,1)'; c.fillStyle = ink;
  const fig = (x, y, h, sway = 0) => { c.beginPath(); c.arc(x, y - h * 0.9, h * 0.09, 0, Math.PI * 2); c.fill(); c.fillRect(x - h * 0.09, y - h * 0.8, h * 0.18, h * 0.45); c.fillRect(x - h * 0.08 + Math.sin(sway) * h * 0.04, y - h * 0.36, h * 0.07, h * 0.36); c.fillRect(x + h * 0.01 - Math.sin(sway) * h * 0.04, y - h * 0.36, h * 0.07, h * 0.36); };
  if (kind === 'chamber') { for (let i = 0; i < 7; i++) c.fillRect(W * (0.08 + i * 0.13), H * 0.15, W * 0.035, H * 0.6); c.fillRect(0, H * 0.75, W, H * 0.25); for (let i = 0; i < 16; i++) fig(W * (0.05 + i * 0.06), H * 0.8, H * 0.14); fig(W * 0.5, H * 0.62, H * 0.3 + Math.sin(t * 3) * 2, t * 2); }
  else if (kind === 'court' || kind === 'crowd') { c.fillRect(0, H * 0.7, W, H * 0.3); for (let i = 0; i < 40; i++) fig(W * (i / 40) + 8, H * 0.45 + (i % 3) * 14, H * 0.08 + Math.sin(t * 6 + i) * 1.2); if (kind === 'court') { fig(W * 0.18, H * 0.95, H * 0.26, t * 6); fig(W * 0.82, H * 0.95, H * 0.26, -t * 6); const bx = W * (0.5 + 0.3 * Math.sin(t * 2.2)), by = H * (0.75 - 0.18 * Math.abs(Math.sin(t * 4.4))); c.beginPath(); c.arc(bx, by, 6, 0, Math.PI * 2); c.fill(); } }
  else if (kind === 'river' || kind === 'bridge' || kind === 'rain') { c.fillRect(0, H * 0.62, W, H * 0.04); c.fillStyle = 'rgba(28,22,16,.55)'; for (let i = 0; i < 9; i++) c.fillRect(0, H * (0.68 + i * 0.035) + Math.sin(t * 2 + i) * 3, W, 2); c.fillStyle = ink; for (let i = 0; i < 8; i++) { const h = H * (0.18 + (i * 37 % 13) / 40); c.fillRect(W * i / 8, H * 0.62 - h, W / 8 - 6, h); } if (kind === 'bridge') { c.fillRect(0, H * 0.5, W, 8); for (let i = 0; i < 6; i++) c.fillRect(W * i / 5, H * 0.5, 6, H * 0.12); fig(W * 0.46 + t * 8, H * 0.5, H * 0.16, t * 4); fig(W * 0.6 - t * 8, H * 0.5, H * 0.15, -t * 4); } }
  else { c.fillStyle = k(sky.map((v) => v * 0.5)); for (let i = 0; i < 9; i++) { const h = H * (0.3 + ((i * 7919 + 13) % 23) / 70); c.beginPath(); c.moveTo(W * i / 9, H * 0.85 - h); c.lineTo(W * i / 9 + (W / 9 - 4) / 2, H * 0.85 - h - H * 0.06); c.lineTo(W * (i + 1) / 9 - 4, H * 0.85 - h); c.fill(); c.fillRect(W * i / 9, H * 0.85 - h, W / 9 - 4, h); c.fillStyle = 'rgba(230,200,140,.8)'; if (kind === 'night') for (let j = 0; j < 3; j++) c.fillRect(W * i / 9 + 8 + j * 14, H * 0.85 - h + 16, 7, 10); c.fillStyle = k(sky.map((v) => v * 0.5)); } c.fillStyle = k(sky.map((v) => v * 0.7)); c.fillRect(0, H * 0.85, W, H * 0.15); c.fillStyle = ink; fig(W * 0.2 + t * 22, H * 0.92, H * 0.2, t * 5); fig(W * 0.7, H * 0.92, H * 0.19, 0); }
  if (kind === 'rain') { c.strokeStyle = 'rgba(240,230,210,.25)'; c.lineWidth = 1; for (let i = 0; i < 120; i++) { const x = (i * 97 + t * 400) % W, y = (i * 53 + t * 900) % H; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 12); c.stroke(); } }
  // grain, flicker and the vignette of an old print
  c.fillStyle = `rgba(255,240,210,${0.03 + r() * 0.05})`; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.25)' : 'rgba(255,250,230,.2)'; c.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  if (r() < 0.25) { c.fillStyle = 'rgba(255,250,230,.18)'; c.fillRect(r() * W, 0, 1, H); }
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.75)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
}
function card(c, text, r) {
  const W = c.canvas.width, H = c.canvas.height; c.fillStyle = '#0d0b09'; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(220,200,160,.7)'; c.lineWidth = 2; c.strokeRect(W * 0.08, H * 0.12, W * 0.84, H * 0.76); c.strokeRect(W * 0.09, H * 0.14, W * 0.82, H * 0.72);
  c.fillStyle = 'rgba(236,222,190,.95)'; c.textAlign = 'center'; c.font = `italic ${Math.round(H * 0.06)}px Georgia, serif`;
  const words = String(text).split(' '), lines = []; let ln = ''; for (const w of words) { if (c.measureText(ln + ' ' + w).width > W * 0.72) { lines.push(ln); ln = w; } else ln = ln ? ln + ' ' + w : w; } lines.push(ln);
  lines.forEach((l, i) => c.fillText(l, W / 2, H / 2 - (lines.length - 1) * H * 0.045 + i * H * 0.09));
  for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,250,230,.12)'; c.fillRect(r() * W, r() * H, 1.5, 1.5); }
}

export function watch(G, f) {
  return new Promise((done) => {
    document.getElementById('rexscreen')?.remove();
    const box = el('div', { id: 'rexscreen', style: { position: 'fixed', inset: '0', background: '#050404', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '10px', color: '#e8dcc0', font: '14px var(--sans,system-ui)' } });
    const cv = el('canvas', { width: 960, height: 600, style: { width: 'min(92vw, 1100px)', aspectRatio: '16/10', background: '#000', boxShadow: '0 0 60px rgba(255,230,180,.08)' } });
    const cap = el('div', { style: { opacity: 0.6, fontSize: '12px' } }, `Cinema Rex \u00b7 ${STUDIO} presents \u201c${f.t}\u201d \u00b7 Esc or the button to leave early`);
    const out = el('button', { class: 'btn small', onclick: () => end(false) }, 'Leave the cinema');
    box.append(cv, cap, out); document.body.append(box);
    const c = cv.getContext('2d'), r = rng('reel:' + f.t);
    // the reel: opening titles, then scene and card in turn, then THE END
    const reel = [{ c: `${STUDIO} presents` }, { c: f.t }, { c: `Directed by ${f.dir}${f.cast?.length ? '. With ' + f.cast.join(', ') : ''}.` }];
    f.shots.forEach((sh, i) => { reel.push({ s: sh, d: 7 }); if (f.cards[i]) reel.push({ c: f.cards[i] }); });
    reel.push({ c: 'THE END' });
    let i = 0, t0 = performance.now(), raf = 0, closed = false;
    const dur = (x) => (x.s ? x.d : Math.max(3.2, (x.c || '').length * 0.07)) * 1000;
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } };
    window.addEventListener('keydown', key, true);
    function frame(now) {
      if (closed) return; const x = reel[i], t = (now - t0) / 1000;
      if (x.s) scene(c, x.s, t, r); else card(c, x.c, r);
      if (now - t0 > dur(x)) { i++; t0 = now; if (i >= reel.length) return end(true); }
      raf = requestAnimationFrame(frame);
    }
    function end(whole) { if (closed) return; closed = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', key, true); box.remove(); done(whole); }
    raf = requestAnimationFrame(frame);
  });
}

export async function cinemaScene(G, sp) {
  const s = G.career.s, ui = G.ui, F = films(G), m = ((G.clock.minute % 1440) + 1440) % 1440;
  if (!F.length) make(G);
  const now = F[0], shows = [14 * 60, 17 * 60 + 30, 20 * 60 + 30], next = shows.find((x) => x >= m - 20);
  if (!now) { ui.toast('Cinema Rex is dark this week.'); return; }
  const price = 2, ch = [{ t: `Buy a ticket for \u201c${now.t}\u201d (\u0192${price})`, sub: next != null ? `${now.g}. The ${next >= 20 * 60 ? 'evening' : next >= 17 * 60 ? 'early evening' : 'matinee'} show` : 'The last show has gone in', k: 'see' }];
  if (F[1]) ch.push({ t: `Last week\u2019s: \u201c${F[1].t}\u201d`, sub: 'Still showing at the late matinee', k: 'old' });
  ch.push({ t: 'Read the posters' }, { t: 'Leave' });
  const i = await ui.say({ name: 'Cinema Rex', role: `${STUDIO} \u00b7 Quay Avenue`, line: `\u201c${now.t}\u201d, ${now.g}. ${now.p} The usher looks you over and goes back to his paper.`, choices: ch });
  ui.endTalk();
  const k = ch[i]?.k;
  if (i === ch.length - 2) { await ui.say({ name: 'The posters', role: 'Cinema Rex', line: F.slice(0, 4).map((f) => `\u201c${f.t}\u201d (${f.g}, directed by ${f.dir})`).join('. ') + '.', choices: [{ t: 'Go' }] }); ui.endTalk(); return; }
  if (k !== 'see' && k !== 'old') return;
  if (k === 'see' && next == null) { ui.toast('The last show has gone in. The matinee is at two tomorrow.'); return; }
  const f = k === 'see' ? now : F[1];
  s.cash = Math.max(0, (s.cash || 0) - price);
  const whole = await watch(G, f);
  G.clock.minute += 100; f.seen = true;
  if (whole) {
    const j = await ui.say({ name: 'The lights come up', role: 'Cinema Rex', line: `People stand, stretch, and argue about the ending on the way out. What did you make of \u201c${f.t}\u201d?`, choices: [{ t: 'Very good' }, { t: 'Not bad' }, { t: 'Not for me' }, { t: 'Keep it to yourself' }] });
    ui.endTalk();
    if (j < 3) { G.career.log(`You saw \u201c${f.t}\u201d at Cinema Rex: ${['very good', 'not bad', 'not for you'][j]}.`, 'town'); if (j === 0) G.career.nudge('mood', 0.05, -100, 100); }
  }
}

export function startCinema(G) { bus.on('newday', () => { try { make(G); } catch (e) { } }); setTimeout(() => { try { make(G); } catch (e) { } }, 2500); }
export const nowShowing = (G) => films(G)[0] || null;
// for the walk-in Cinema Rex (js/world/cinemarex.js): this week's pictures and the painted silent-film frames
export const filmsOf = (G) => { const F = films(G); if (!F.length) { try { make(G); } catch (e) { } } return F; };
export { scene as paintScene, card as paintCard, STUDIO as STUDIO_NAME };
