// The service trials the player sits by hand: dress inspection, the qualifying range and the physical fitness test.
// Each is played out over real seconds (nothing is passed at a click), sat at most once a day, and scored on the same
// thresholds military.js uses for everyone else (trialResult), so a ribbon here means what it means on anyone's tunic:
//   Dress Inspection   three inspections passed without a gig, on three days; the Honor Guard at ten
//   Sharpshooter / Expert Marksman   70 / 85 of 100 on the qualifying range
//   Physical Fitness   200 of 300 on two days; Fitness Excellence at 270
// The faults on the uniform and the day's wind are worked out from the day and the wearer's name: the same morning
// always has the same faults, and nothing is rolled.
import { el, hashStr } from '../util.js';
import * as M from '../game/military.js';
import { RIBBONS } from '../game/ribbons.js';

const ITEMS = [
  { k: 'cap', t: 'Cap', bad: 'the badge sits a finger off centre', good: 'badge centred, peak polished' },
  { k: 'collar', t: 'Collar and insignia', bad: 'a collar device is crooked', good: 'devices square and level' },
  { k: 'buttons', t: 'Buttons', bad: 'two buttons dull with tarnish', good: 'every button bright' },
  { k: 'ribbons', t: 'Ribbon rack', bad: 'one ribbon is out of its order of precedence', good: 'in order, senior at the top' },
  { k: 'belt', t: 'Belt and buckle', bad: 'the buckle is off the line of the buttons', good: 'buckle on the line, brass clean' },
  { k: 'crease', t: 'Trousers', bad: 'the crease has gone at the knee', good: 'a sharp crease' },
  { k: 'shoes', t: 'Shoes', bad: 'scuffed at the toe', good: 'bulled to a shine' },
  { k: 'gloves', t: 'Gloves', bad: 'a mark on the right palm', good: 'clean white' },
];
const hx = (s) => hashStr(s) >>> 0;
const css = { box: { padding: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.18)', margin: '6px 0' } };
const bar = (w, col) => el('div', { style: { height: '8px', borderRadius: '4px', background: 'rgba(128,128,128,0.25)', overflow: 'hidden' } }, el('div', { style: { height: '100%', width: (w * 100).toFixed(1) + '%', background: col } }));

function inspectorOf(G, svc) {
  const st = M.militaryOf(G), me = st.you?.n;
  const q = st.people.filter((p) => p.svc === svc && p.track === 'off' && p.n !== me).sort((a, b) => b.g - a.g)[0];
  return q ? M.titled(q) : 'the Officer of the Day';
}

// ---------------------------------------------------------------- dress inspection: twenty-five seconds to put right
// what is wrong (each fix takes its time, one at a time), then the inspector walks the line and every fault left is a gig
function inspection(G, svc, name, day) {
  const h = hx('insp:' + name + ':' + day), n = 2 + (h % 3), faults = new Set();
  for (let i = 0; faults.size < n; i++) faults.add(ITEMS[(h >>> (i * 3)) % ITEMS.length + 0 > 7 ? 0 : ((h >>> (i * 3)) + i) % ITEMS.length].k);
  const who = inspectorOf(G, svc);
  return G.ui.sheet((doc, done) => {
    const fixed = new Set(), wasted = [];
    let left = 25, busy = null, phase = 'prep', raf = 0, last = performance.now(), walk = 0, gigs = [], rows = null, fsig = '';
    const head = el('div'), list = el('div'), foot = el('div');
    doc.append(el('div', { class: 'kick' }, 'Dress inspection'), el('h2', null, 'Fall in for ' + who), el('p', null, 'Look yourself over in the glass and put right what is wrong before the inspection begins. Each fix takes a moment and you can do one at a time. Fixing what is already right wastes the time.'), head, list, foot);
    const draw = () => {
      head.replaceChildren(phase === 'prep' ? el('div', { style: css.box }, el('b', null, Math.ceil(left) + ' s'), ' before the inspector reaches you', bar(left / 25, '#d2a640'))
        : el('div', { style: css.box }, el('b', null, who), phase === 'walk' ? ' walks the line…' : gigs.length ? ' has finished: ' + gigs.length + ' gig' + (gigs.length > 1 ? 's' : '') + '.' : ' has finished: not a fault on you.'));
      // the rows are built once and only updated after: rebuilt every frame, a button is replaced between the press and
      // the release, and neither a tap, a click nor the controller could ever pick a fault to put right
      if (!rows) { rows = ITEMS.map((it) => { const r = { it, t: el('div', { style: { fontSize: '13px', opacity: 0.85 } }), pb: el('div'), btn: el('button', { class: 'btn', onclick: () => { if (phase === 'prep' && !busy) { busy = { k: it.k, p: 0 }; draw(); } } }, 'Put right'), mark: el('span', { style: { fontWeight: 600 } }) };
        r.row = el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 0', borderBottom: '1px solid rgba(128,128,128,0.18)' } }, el('div', { style: { flex: '1' } }, el('b', null, it.t), r.t, r.pb), r.btn, r.mark); return r; });
        list.replaceChildren(...rows.map((r) => r.row)); }
      rows.forEach((r, i) => {
        const it = r.it, bad = faults.has(it.k) && !fixed.has(it.k), on = busy?.k === it.k, seen = phase !== 'prep' && i < walk, gig = seen && bad;
        r.row.style.opacity = phase !== 'prep' && !seen ? 0.55 : 1;
        const txt = bad ? it.bad : it.good; if (r.t.textContent !== txt) r.t.textContent = txt;
        if (on) { if (!r.pb.firstChild) r.pb.append(bar(0, '#7fb2d8')); r.pb.firstChild.firstChild.style.width = (busy.p * 100).toFixed(1) + '%'; } else if (r.pb.firstChild) r.pb.replaceChildren();
        r.btn.style.display = phase === 'prep' ? '' : 'none'; r.btn.disabled = !!busy || !bad && fixed.has(it.k); r.btn.textContent = fixed.has(it.k) ? 'Done' : on ? 'Working\u2026' : 'Put right';
        r.mark.style.display = seen ? '' : 'none'; r.mark.textContent = gig ? 'Gig' : 'Satisfactory'; r.mark.style.color = gig ? '#c0392b' : '#2e7a46';
      });
      if (fsig !== phase) { fsig = phase; foot.replaceChildren(phase === 'prep' ? el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => { phase = 'walk'; busy = null; draw(); } }, 'Fall in now'))
        : phase === 'done' ? el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => { cancelAnimationFrame(raf); done({ score: gigs.length ? 0 : 1, gigs: gigs.map((k) => ITEMS.find((x) => x.k === k).t), wasted: wasted.length }); } }, 'Dismissed')) : null); }
    };
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (!doc.isConnected) return;
      if (phase === 'prep') {
        left -= dt;
        if (busy) { busy.p += dt / 2.2; if (busy.p >= 1) { if (faults.has(busy.k)) fixed.add(busy.k); else wasted.push(busy.k); busy = null; } }
        if (left <= 0) { phase = 'walk'; busy = null; }
        draw();
      } else if (phase === 'walk') {
        walk += dt / 1.1;
        if (walk >= ITEMS.length) { walk = ITEMS.length; phase = 'done'; }
        gigs = ITEMS.slice(0, Math.floor(walk)).filter((it) => faults.has(it.k) && !fixed.has(it.k)).map((it) => it.k);
        draw();
      }
      if (phase !== 'done') raf = requestAnimationFrame(tick); else draw();
    };
    draw(); raf = requestAnimationFrame(tick);
  }, { closable: false });
}

// ---------------------------------------------------------------- the qualifying range: ten rounds at a hundred metres.
// The sight swims with the pulse and breathing; hold the breath to steady it for a few seconds (it comes back worse if
// held too long); the day's wind carries each round off by the flag's reading, so aim off into it.
function range(G, name, day) {
  const h = hx('range:' + name + ':' + day), wind = ((h % 9) - 4) * 0.045, windT = wind === 0 ? 'still air' : Math.abs(wind / 0.045) + ' from the ' + (wind > 0 ? 'left' : 'right');
  return G.ui.sheet((doc, done) => {
    const S = 300, cv = el('canvas', { width: S, height: S, style: { width: '300px', height: '300px', display: 'block', margin: '6px auto', borderRadius: '6px', background: '#e9e2cc', touchAction: 'none' } });
    const g = cv.getContext('2d'), info = el('div', { style: css.box }), shots = [];
    let t = (h % 100) / 10, breath = 1, holding = false, aim = { x: 0, y: 0 }, last = performance.now(), raf = 0, between = 0, over = false;
    const fire = () => {
      if (over || between > 0 || shots.length >= 10) return;
      const x = aim.x + wind, y = aim.y, d = Math.hypot(x, y), pts = Math.max(0, 10 - Math.floor(d / 0.09));
      shots.push({ x, y, pts }); between = 1.1;   // the bolt worked, the sight back on
      if (shots.length >= 10) { over = true; setTimeout(finish, 900); }
    };
    const finish = () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', key, true); done({ score: shots.reduce((a, s) => a + s.pts, 0) }); };
    const key = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); fire(); } if (e.code === 'ShiftLeft' || e.code === 'KeyH') holding = e.type === 'keydown'; };
    window.addEventListener('keydown', key, true); window.addEventListener('keyup', key, true);
    const hold = el('button', { class: 'btn', onpointerdown: () => { holding = true; }, onpointerup: () => { holding = false; }, onpointerleave: () => { holding = false; } }, 'Hold breath');
    const shoot = el('button', { class: 'btn primary', onclick: fire }, 'Fire');
    // aim: drag or move over the target to lay the sight; it swims about wherever it is laid
    let lay = { x: 0, y: 0 };
    const at = (e) => { const r = cv.getBoundingClientRect(); lay = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 }; };
    cv.addEventListener('pointermove', at); cv.addEventListener('pointerdown', at);
    doc.append(el('div', { class: 'kick' }, 'The qualifying range'), el('h2', null, 'Ten rounds, a hundred metres'), el('p', null, 'Lay the sight on the target (move the pointer over it, or the left stick), steady it by holding your breath, and fire. Wind today: ' + windT + '. Aim off into it.'), cv, info, el('div', { class: 'acts' }, hold, shoot));
    const draw = () => {
      g.clearRect(0, 0, S, S);
      for (let r = 10; r >= 1; r--) { g.beginPath(); g.arc(S / 2, S / 2, r * 0.09 * S / 2, 0, Math.PI * 2); g.fillStyle = r <= 3 ? '#1b1b1b' : '#f4efe0'; g.fill(); g.strokeStyle = r <= 3 ? '#e9e2cc' : '#333'; g.lineWidth = 1; g.stroke(); }
      for (const s of shots) { g.beginPath(); g.arc(S / 2 + s.x * S / 2, S / 2 + s.y * S / 2, 4, 0, Math.PI * 2); g.fillStyle = '#c0392b'; g.fill(); }
      const ax = S / 2 + aim.x * S / 2, ay = S / 2 + aim.y * S / 2;
      g.strokeStyle = between > 0 ? 'rgba(20,60,120,0.35)' : '#143c78'; g.lineWidth = 2;
      g.beginPath(); g.arc(ax, ay, 16, 0, Math.PI * 2); g.moveTo(ax - 24, ay); g.lineTo(ax + 24, ay); g.moveTo(ax, ay - 24); g.lineTo(ax, ay + 24); g.stroke();
      info.replaceChildren(el('b', null, shots.length + ' / 10 fired · ' + shots.reduce((a, s) => a + s.pts, 0) + ' points'), el('div', { style: { fontSize: '13px', margin: '4px 0' } }, 'Breath'), bar(breath, breath > 0.3 ? '#2e7a46' : '#c0392b'));
    };
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (!doc.isConnected) { window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', key, true); return; }
      t += dt; between = Math.max(0, between - dt);
      const pad = navigator.getGamepads?.()[0];
      if (pad) { const lx = pad.axes[0] || 0, ly = pad.axes[1] || 0; if (Math.hypot(lx, ly) > 0.15) { lay.x = Math.max(-1, Math.min(1, lay.x + lx * dt * 0.8)); lay.y = Math.max(-1, Math.min(1, lay.y + ly * dt * 0.8)); } holding = !!pad.buttons[4]?.pressed || !!pad.buttons[6]?.pressed || holding; if (pad.buttons[7]?.pressed && !tick.rt) fire(); tick.rt = !!pad.buttons[7]?.pressed; }
      if (holding && breath > 0) breath = Math.max(0, breath - dt / 4); else breath = Math.min(1, breath + dt / 3);
      const steady = holding && breath > 0 ? 0.25 : breath < 0.3 ? 1.8 : 1, A = 0.11 * steady;
      aim = { x: lay.x + A * (Math.sin(t * 0.9) + 0.5 * Math.sin(t * 2.3 + 1)), y: lay.y + A * (Math.sin(t * 1.3 + 2) * 0.8 + 0.4 * Math.sin(t * 3.1)) };
      draw(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }, { closable: false });
}

// ---------------------------------------------------------------- the physical fitness test: press-ups to the cadence,
// then the run, paced against your wind
function fitness(G) {
  return G.ui.sheet((doc, done) => {
    const box = el('div'), act = el('div', { class: 'acts' });
    doc.append(el('div', { class: 'kick' }, 'Physical fitness test'), el('h2', null, 'Press-ups, then the run'), box, act);
    let phase = 'push', left = 20, last = performance.now(), raf = 0, reps = 0, cyc = 0, armed = true, pace = 0, wind = 1, dist = 0, running = false;
    const push = () => { if (phase !== 'push') return; const y = (Math.sin(cyc) + 1) / 2; if (y > 0.78 && armed) { reps++; armed = false; } else if (y <= 0.78) cyc -= 0.6; };   // out of time: a rep that does not count, and the rhythm lost
    const key = (e) => { if (e.code !== 'Space') return; e.preventDefault(); e.stopPropagation(); if (phase === 'push' && e.type === 'keydown' && !e.repeat) push(); if (phase === 'run') running = e.type === 'keydown'; };
    window.addEventListener('keydown', key, true); window.addEventListener('keyup', key, true);
    const end = () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', key, true); };
    const pts = () => Math.min(150, reps * 6) + Math.min(150, Math.round(dist / 26));
    const draw = () => {
      if (phase === 'push') {
        const y = (Math.sin(cyc) + 1) / 2;
        box.replaceChildren(el('p', null, 'Press when the marker is down in the gold band: each one in time is a rep. Out of time and the rhythm goes. ' + Math.ceil(left) + ' s left.'),
          el('div', { style: { position: 'relative', height: '120px', width: '60px', margin: '8px auto', background: 'rgba(128,128,128,0.2)', borderRadius: '6px' } },
            el('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '22%', background: 'rgba(210,166,64,0.55)', borderRadius: '0 0 6px 6px' } }),
            el('div', { style: { position: 'absolute', left: '6px', right: '6px', height: '8px', top: (y * 108) + 'px', background: '#143c78', borderRadius: '4px' } })),
          el('b', null, reps + ' press-ups'));
        if (act._ph !== phase) (act._ph = phase, act.replaceChildren(el('button', { class: 'btn primary', onclick: push }, 'Push')));   // built once per phase: rebuilt each frame, the press never lands
      } else if (phase === 'run') {
        box.replaceChildren(el('p', null, 'Hold Run to lengthen your stride; past your wind you will blow up and slow to a walk. ' + Math.ceil(left) + ' s left.'),
          el('div', { style: { fontSize: '13px' } }, 'Pace'), bar(pace, pace > 0.7 ? '#d07a2a' : '#2e7a46'), el('div', { style: { fontSize: '13px', marginTop: '6px' } }, 'Wind'), bar(wind, wind > 0.25 ? '#2e7a46' : '#c0392b'),
          el('p', null, el('b', null, Math.round(dist) + ' m')));
        if (act._ph !== phase) (act._ph = phase, act.replaceChildren(el('button', { class: 'btn primary', onpointerdown: () => { running = true; }, onpointerup: () => { running = false; }, onpointerleave: () => { running = false; } }, 'Run')));   // built once per phase: rebuilt each frame, the press never lands
      } else {
        box.replaceChildren(el('p', null, reps + ' press-ups (' + Math.min(150, reps * 6) + ' points) and ' + Math.round(dist) + ' m on the run (' + Math.min(150, Math.round(dist / 26)) + ' points).'), el('h3', null, pts() + ' of 300'));
        if (act._ph !== phase) (act._ph = phase, act.replaceChildren(el('button', { class: 'btn primary', onclick: () => { end(); done({ score: pts() }); } }, 'Done')));   // built once per phase: rebuilt each frame, the press never lands
      }
    };
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (!doc.isConnected) { end(); return; }
      const pad = navigator.getGamepads?.()[0];
      if (phase === 'push') {
        cyc += dt * 4.2; if ((Math.sin(cyc) + 1) / 2 < 0.4) armed = true;
        if (pad) { const a = !!pad.buttons[0]?.pressed; if (a && !tick.a) push(); tick.a = a; }
        left -= dt; if (left <= 0) { phase = 'run'; left = 20; }
      } else if (phase === 'run') {
        const want = running || !!pad?.buttons[0]?.pressed || !!pad?.buttons[7]?.pressed;
        pace = Math.max(0.15, Math.min(1, pace + (want && wind > 0.02 ? 0.7 : -0.6) * dt));
        wind = Math.max(0, Math.min(1, wind + (0.55 - pace) * dt * 0.45));   // above a steady pace you spend your wind
        if (wind <= 0) pace = Math.min(pace, 0.25);
        dist += dt * (2 + pace * 5);
        left -= dt; if (left <= 0) phase = 'done';
      }
      draw(); if (phase !== 'done') raf = requestAnimationFrame(tick);
    };
    draw(); raf = requestAnimationFrame(tick);
  }, { closable: false });
}

// ---------------------------------------------------------------- sitting a trial
export async function sitTrial(G, kind, svc) {
  const st = M.militaryOf(G), day = G.career.s.day || 1;
  if (!st.you && M.isHeadOfState(G)) M.enlist(G, svc);   // the Commander-in-Chief is entered at the rank already held
  const p = st.you;
  if (!p) return 'Trials are for those on the books: enlist or take a commission first.';
  if (p.tr?.['last_' + kind] === day) return 'You have sat the ' + M.TRIALS[kind].t + ' today. It is held again tomorrow.';
  const before = new Set(p.ribbons.map((r) => r.k));
  const r = kind === 'insp' ? await inspection(G, svc, p.n, day) : kind === 'range' ? await range(G, p.n, day) : await fitness(G);
  if (!r) return 'You stand down.';
  const got = M.trialResult(p, kind, r.score, day).filter((k) => !before.has(k));
  st.rev++;
  const what = kind === 'insp' ? (r.score ? 'Passed: not a gig. (' + (p.tr.inspN | 0) + ' passed to date; three for the ribbon.)' : 'Gigged: ' + r.gigs.join(', ') + '.') : kind === 'range' ? r.score + ' of 100 on the range.' : r.score + ' of 300 on the fitness test.' + (r.score >= 200 ? ' A pass (' + (p.tr.ptN | 0) + ' to date; two for the ribbon).' : ' Short of the 200 to pass.');
  const line = what + (got.length ? ' Awarded: ' + got.map((k) => RIBBONS[k].t).join(', ') + '.' : '');
  G.career.log?.(p.n + ' sat the ' + M.TRIALS[kind].t + ': ' + line, 'town');
  return line;
}
