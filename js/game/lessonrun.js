// A lesson, watched from a seat at the back: the camera on whoever is speaking, the lines at the foot, the board
// filling as it goes, a question to the room now and then (a pupil answers, right or wrong, and is put right) and
// now and then one put to you. The Common School and the Military College each bring their own room, people and
// words; this runs them the same way. Also here: facing someone to talk, and chalk on a board.
import { el, bus, clamp, rng, hashStr } from '../util.js';
import { classSessionFor } from './lecture_bank.js';

export const V3 = (x, y, z) => ({ x, y, z });
export const headOf = (n) => { const h = n?.head; return h && h.y > n.pos.y + 0.4 ? V3(h.x, h.y, h.z) : V3(n.pos.x, n.pos.y + 1.1, n.pos.z); };
let L = null;
export const lessonOn = () => L;

const WATCH_CSS = 'body.watching #subtitle{display:none!important}#watch{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;width:min(760px,94vw);z-index:20;background:rgba(12,10,8,.82);color:#f1e7cf;border:1px solid rgba(232,207,150,.35);border-radius:10px;padding:10px 14px;font:14px/1.45 var(--serif,Georgia,serif)}#watch .t{font:600 11px system-ui;letter-spacing:.14em;text-transform:uppercase;color:#e8cf96;margin-bottom:4px}#watch .ln{opacity:.6;margin:2px 0}#watch .ln:last-child{opacity:1}#watch .ln b{color:#e8cf96;font-weight:600}#watch .a{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#watch button{font:600 12px system-ui;color:#f1e7cf;background:rgba(60,48,26,.8);border:1px solid #e8cf96;border-radius:6px;padding:6px 10px;cursor:pointer}';
// In class, keep the clock visible and hide the rest of the HUD for the lesson.
const CLASS_CSS = 'body.inclass #hud>:not(#hud-tl),body.inclass #minimap,body.inclass #reticle,body.inclass #prompt,body.inclass #speedo,body.inclass #waypoint{display:none!important}'
  + '#watch .q{margin:6px 0 2px;font:600 14px system-ui;color:#fff}#watch .ans{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px}#watch .ans button{text-align:left;font:500 13px system-ui;padding:8px 10px}'
  + '#watch .ok{color:#9be39b}#watch .no{color:#f0a090}#watch .tally{float:right;font:600 11px system-ui;color:#c9c4b8;letter-spacing:.06em}';
export function watchCss() { for (const [id, css] of [['watchCss', WATCH_CSS], ['classCss', CLASS_CSS]]) if (!document.getElementById(id)) { const st = document.createElement('style'); st.id = id; st.textContent = css; document.head.append(st); } }

// chalk on a board (a canvas texture): the duster's faint wipes, a title underlined, the date, the lines so far
export function paintChalk(bd, lines, title, date, o = {}) {
  const c = bd.cx, w = bd.w || 1024, h = bd.h || 302;
  c.fillStyle = o.bg || '#1f2b25'; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.03; c.fillStyle = '#e8e8e0'; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(90 + (i * 137) % (w - 160), 40 + (i * 89) % (h - 70), 150, 9, ((i % 5) - 2) * 0.06, 0, 6.3); c.fill(); } c.globalAlpha = 1;
  c.fillStyle = 'rgba(244,242,232,.94)'; c.textBaseline = 'alphabetic';
  if (title) { c.font = 'italic 600 34px Georgia, serif'; c.textAlign = 'left'; c.fillText(title, 34, 50); c.fillRect(34, 60, Math.min(w * 0.6, c.measureText(title).width), 2.5); }
  if (date) { c.textAlign = 'right'; c.font = 'italic 26px Georgia, serif'; c.fillText(date, w - 30, 46); }
  c.textAlign = 'left'; const n = o.rows || 5, fs = o.size || 31; c.font = `${fs}px Georgia, serif`;
  lines.slice(-n).forEach((t, i) => c.fillText(t, 50, 110 + i * (fs + 9)));
  bd.tex.needsUpdate = true;
}

// face to face: the camera on them, their eyes on you, the mouth going (a seated listener stays seated)
export async function faceTo(G, n, fn) {
  const { player, camRig } = G;
  if (!n || G.talking) return fn(() => {});
  G.talking = n; n.hold?.(true);
  const seated = player.state === 'seat', you = () => { const h = player.head; return { x: h.x, y: h.y, z: h.z }; };
  n.onAir ||= { look: null, talk: 0 }; const was = n.onAir.look; n.onAir.look = you();
  if (!seated) { player.state = 'talk'; player.talkTo = n.pos; }
  camRig._resume = camRig.mode === 'first' ? 'first' : 'third';
  camRig.talk = { me: player.head, them: G.talkHead.copy(n.head), side: 1, npc: n }; camRig.setMode('talk', 0.6);
  try { return await fn((line) => { n.onAir.talk = Math.min(5, 0.8 + String(line).length * 0.035); n.onAir.look = you(); }); }
  finally {
    if (!seated && player.state === 'talk') { player.state = 'walk'; player.talkTo = null; }
    camRig.setMode(camRig._resume || 'third', 0.6); G.talking = null; n.hold?.(false); n.onAir.look = was; n.onAir.talk = 0;
    G.ui.endTalk?.();
  }
}

// ------------------------------------------------------------------ the lesson itself
function say(G, n, text, tag) {   // a line: the mouth moves, the others look at whoever speaks, it goes up at the foot, it is spoken
  const ms = clamp(1600 + text.length * 55, 2400, 9000);
  if (n) { n.onAir ||= { look: null, talk: 0 }; n.onAir.talk = ms / 1000; const h = headOf(n); for (const k of L?.o.pupils || []) if (k !== n && k.onAir) k.onAir.look = h; }
  if (L && n === L.o.teacher && L.to) n.onAir.look = L.to;
  G.voices?.say(n ? { id: n.id, name: n.name, look: n.look } : { id: 'x' }, text, { interrupt: true });
  if (L?.box) {
    const d = el('div', { class: 'ln' }, el('b', {}, (tag || n?.call || n?.name?.split(' ')[0] || '') + ': '), el('span', {}, text));
    L.lines.append(d); while (L.lines.children.length > 3) L.lines.firstChild.remove();
  }
  return ms;
}
function hourWord(G) { const h = Math.floor((((G.clock?.minute ?? 600) % 1440) + 1440) % 1440 / 60); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; }
function wait(ms) { return new Promise((res) => { const t0 = performance.now(); const f = () => { if (!L || L.stop) return res('stop'); if (L.skip) { L.skip = false; return res('skip'); } if (performance.now() - t0 >= ms) return res('ok'); setTimeout(f, 60); }; f(); }); }
function ask(G, q, opts) {   // the question put to you: the answers in the panel, in a shuffled order
  return new Promise((res) => {
    if (!L?.box) return res(-1);
    const order = opts.map((_, i) => i).sort((a, b) => (hashStr(q + a + G.career.s.day) % 13) - (hashStr(q + b + G.career.s.day) % 13));
    const box = el('div', { class: 'ans' }), acts = L.acts; let done = false; acts.style.display = 'none';
    const fin = (i) => { if (done) return; done = true; L?.qbox?.replaceChildren(); acts.style.display = ''; res(i); };
    for (const i of order) box.append(el('button', { type: 'button', onclick: () => fin(i) }, opts[i]));
    L.qbox.replaceChildren(el('div', { class: 'q' }, q), box);
    setTimeout(() => box.querySelector('button')?.focus?.(), 60);
    const chk = () => { if (done) return; if (!L || L.stop) { fin(-1); return; } setTimeout(chk, 150); }; chk();
  });
}

// The academies' section room, drawn from how the service academies really teach (a small section, a cadet who
// forms and reports it, every cadet called on by rank and name and marked on every recitation, boards taken for
// worked problems, marks read at the close) in the College's and the Academy's own words.
// o.section: { svc: 'army'|'navy', no: '3-2' (the section's number), leader (the cadet who reports it) }
const cap1 = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const nw = (n) => NUMW[n] ?? String(n);
const femOf = (n) => !!(n?.look?.[6] ?? n?.p?.look?.[6] ?? n?.fem);
const honOf = (n) => (femOf(n) ? 'Ma\u2019am' : 'Sir');
const surOf = (k) => String(k?.call || k?.name || '').split(' ').pop();
const rankOf = (k, svc) => (String(k?.call || '').split(' ')[0] || (svc === 'navy' ? 'Midshipman' : 'Cadet'));
const markOf = (k, ok, day, i) => { const h = hashStr((k?.name || k?.call || '') + ':' + day + ':' + i) % 6; return ok ? 2.5 + h / 10 : 1.4 + h / 10; };
const fmtMark = (m) => m.toFixed(1);

// o: { title, les {t, board, steps}, teacher, pupils, seat, paint(lines), shot(kind, who) -> {pos, look, fov},
//      centre (where the teacher looks to address the room), key (for the dice), open, close, bell (sfx),
//      hands, handsTag, yes(first), good(first, why), notq(first, why), you: {right, wrong}, chance (a pupil right),
//      onEnd({ right, asked, done, quiet }) }
const lc0 = (x) => String(x || '').charAt(0).toLowerCase() + String(x || '').slice(1);
export async function runLesson(G, o) {
  if (L) return;
  if (!o || !o.les) { try { G.ui?.toast?.("No lesson is scheduled for this period.", 2800); } catch (e) {} return; }
  // 20261230b lectures overhaul: every class is planned from the course syllabus (lecture_bank.js): the next session not
  // yet seen this cycle, in a format that rotates lecture -> Socratic seminar -> practical -> moot -> written assessment.
  // The history lives in s.seenLessons / s.lectureIndex, so it survives saving and reloading. If planning fails, the
  // caller's own lesson is taught as before.
  let planned = null;
  try { if (G.career?.s) { planned = classSessionFor(G, o); if (planned?.les?.steps?.length) o = { ...o, les: planned.les, title: o.title + ' · ' + planned.les.formatName }; } } catch (e) { console.warn('class plan', e); planned = null; }
  const les = o.les, s = G.career.s, t = o.teacher, pupils = o.pupils || [];
  watchCss();
  let _faded = false;
  try {
  await G.ui.fade(true, 300); _faded = true;
  const cam = G.camRig, prevMode = cam.mode === 'first' ? 'first' : 'third';
  L = { o, les, right: 0, asked: 0, stop: false, skip: false, to: null, eyes: !!o.eyes, free: false, last: ['front', null], prevMode };
  try { if (!(G.player.state === 'seat' && G.player.seat === o.seat)) G.player.sitOn(o.seat); } catch (e) { G.player.state = 'locked'; }
  // the view: your own eyes from the chair (look where you like), or the room's, following whoever speaks;
  // V or the view button switches between them, and looking about with the stick, the mouse or a finger takes over
  const shot = (kind, who) => { if (L) L.last = [kind, who]; if (!L || L.eyes || L.free || typeof o.shot !== 'function') return; try { const v = o.shot(kind, who); if (v) cam.setShot(v, 0.01); } catch (e) { /* */ } };
  const eyesOn = () => { if (!L) return; L.eyes = true; L.free = false; if (cam.mode === 'shot') { cam._resume = 'first'; cam.clearShot(0.4); } else cam.setMode('first', 0.4); const st = G.player.seat; if (st) { cam.yaw = st.yaw; cam.pitch = 0.08; } };
  const followOn = () => { if (!L) return; L.eyes = false; L.free = false; if (typeof o.shot !== 'function') return; try { const v = o.shot(...L.last) || o.shot('front'); if (v) cam.setShot(v, 0.45); } catch (e) { /* */ } };
  G._seatFlip = () => { if (!L) return; if (L.eyes) followOn(); else eyesOn(); };
  G._seatLook = (dx, dy) => {
    if (!L || G.ui.busy) return;
    if (L.eyes) { cam.addLook(dx, dy); return; }
    const sh = cam.shot; if (!sh) return;
    const P = sh.pos, Lk = sh.look, vx = Lk.x - P.x, vy = Lk.y - P.y, vz = Lk.z - P.z, d = Math.hypot(vx, vy, vz) || 1;
    let yaw = Math.atan2(vx, vz) - dx, pitch = clamp(Math.asin(vy / d) - dy, -1.1, 0.9);
    L.free = true; cam.shot = { ...sh, look: { x: P.x + Math.sin(yaw) * Math.cos(pitch) * d, y: P.y + Math.sin(pitch) * d, z: P.z + Math.cos(yaw) * Math.cos(pitch) * d } };
  };
  cam._resume = prevMode;
  if (L.eyes) eyesOn(); else shot('front');
  document.body.classList.add('inclass', 'watching');
  const box = el('div', { id: 'watch', role: 'dialog', 'aria-label': 'A lesson' }), tl = el('div', { class: 't' }), tally = el('span', { class: 'tally' }), lines = el('div', { 'aria-live': 'polite' }), qbox = el('div'), acts = el('div', { class: 'a' },
    el('button', { type: 'button', onclick: () => { if (L) L.skip = true; } }, 'Go on'),
    el('button', { type: 'button', onclick: () => { G._seatFlip?.(); } }, 'Your eyes / the room (V)'),
    el('button', { type: 'button', onclick: () => stopLesson(G) }, 'Leave quietly (Esc)'));
  tl.append(o.title, tally); box.append(tl, lines, qbox, acts); document.body.append(box);
  const key = (e) => { if (e.code === 'Escape' && !G.ui.busy) { e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault(); G.input?.edge?.delete('Escape'); stopLesson(G); } };
  window.addEventListener('keydown', key, true);
  // get up from the seat (a step, a jump) and you have slipped out
  const watch = setInterval(() => { if (L && !L.stop && G.player.state === 'walk' && !G.ui.busy) stopLesson(G); }, 250);
  Object.assign(L, { box, lines, qbox, acts, key, tally, watch });
  G._noMenuOnUnlock = true; G.input?.releaseLock?.(); setTimeout(() => { G._noMenuOnUnlock = false; }, 400);
  const lesBoard = Array.isArray(les.board) && les.board.length ? les.board : [String(les.t || o.title || 'Lesson')];
  const lesSteps = Array.isArray(les.steps) ? les.steps : [];
  const board = [lesBoard[0]]; try { o.paint?.(board); } catch (e) { console.warn('lesson paint', e); }
  await G.ui.fade(false, 420);
  const reveal = (b) => { if (b == null) return; while (board.length <= b && board.length < lesBoard.length) board.push(lesBoard[board.length]); try { o.paint?.(board); } catch (e) { /* */ } };
  const r = rng(o.key + ':' + s.day), centre = o.centre, you = () => { const p = G.player.body.pos; return V3(p.x, p.y + 1.15, p.z); };
  const pupilSays = (ans, ok) => ans.charAt(0).toUpperCase() + ans.slice(1) + (ok ? '.' : '?');
  try {
    const S = o.section, marks = [];
    L.marks = marks;
    if (S && pupils.length) {
      const navy = S.svc === 'navy', ld = S.leader || pupils[0], h = honOf(t), n = pupils.length + 1;
      shot('pupil', ld); if ((await wait(say(G, ld, navy ? 'Section, attention on deck!' : 'Section, attention!', rankOf(ld, S.svc) + ' ' + surOf(ld)))) === 'stop') return;
      const rep = navy ? `Good ${hourWord(G)}, ${h.toLowerCase() === 'sir' ? 'sir' : 'ma\u2019am'}. Section ${S.no}: ${nw(n)} midshipmen assigned, ${nw(n)} present${S.extra ? ', ' + S.extra : ''}. Section is ready for instruction.`
        : `${h}, Section ${S.no} is formed. ${cap1(nw(n))} cadets assigned, ${nw(n)} present${S.extra ? ', ' + S.extra : ''}. All accounted for.`;
      if ((await wait(say(G, ld, rep, rankOf(ld, S.svc) + ' ' + surOf(ld)))) === 'stop') return;
      shot('teacher'); L.to = headOf(ld); (t.onAir ||= { look: null, talk: 0 }).look = L.to;
      if ((await wait(say(G, t, navy ? 'Very well. Seats.' : 'Thank you. Take seats.'))) === 'stop') return;
    }
    say(G, t, o.open); L.to = you(); (t.onAir ||= { look: null, talk: 0 }).look = L.to; shot('teacher');
    if ((await wait(4200)) === 'stop') return;
    let qn = 0, boards = false;
    const half = Math.floor(lesSteps.length / 2);
    for (const [si, step] of lesSteps.entries()) {
      if (!L || L.stop) return;
      const [k] = step;
      if (S && !boards && si >= half && pupils.length >= 3 && lesBoard.length > 2) {   // take boards: three to the board, one recites
        boards = true; const r0 = Math.floor(r() * pupils.length), at = [0, 1, 2].map((j) => pupils[(r0 + j * 2) % pupils.length]);
        L.to = centre; (t.onAir ||= { look: null, talk: 0 }).look = L.to; shot('teacher');
        if ((await wait(say(G, t, `Section, take boards. ${at.map(surOf).join(', ')}: ${S.svc === 'navy' ? 'work it through' : 'the requirement is on the board'}. The rest of you, the same, in your notebooks.`))) === 'stop') return;
        shot('board'); say(G, null, 'Chalk scrapes; the room goes quiet over its notebooks.', 'The section'); if ((await wait(3200)) === 'stop') return;
        const rc = at[0], item = les.board[Math.min(les.board.length - 1, 1 + Math.floor(r() * (les.board.length - 1)))], ok = r() < (o.chance ?? 0.75), m = markOf(rc, ok, s.day, 99);
        L.to = headOf(rc); (t.onAir ||= { look: null, talk: 0 }).look = L.to; if ((await wait(say(G, t, `${surOf(rc)}, recite.`))) === 'stop') return;
        shot('pupil', rc);
        if ((await wait(say(G, rc, `${honOf(t)}, I was required to show ${String(item).toLowerCase()}. ${ok ? 'I set out what is given, then what follows from it, and my result is on the board.' : 'I set out what is given, but I have not carried it through; my working stops at the second line.'}`, rankOf(rc, S.svc) + ' ' + surOf(rc)))) === 'stop') return;
        marks.push([rc, m]); shot('teacher');
        if ((await wait(say(G, t, ok ? `Sit down. That will do.` : `Sit down. Finish it tonight; it will be asked again.`))) === 'stop') return;
      }
      if (k === 'T') { L.to = centre; (t.onAir ||= { look: null, talk: 0 }).look = L.to; shot(r() < 0.4 ? 'board' : r() < 0.6 ? 'teacher' : 'front'); reveal(step[2]); const ms = say(G, t, step[1]); if ((await wait(ms)) === 'stop') return; }
      else if (k === 'Q') {
        const [, q, opts, why, b] = step; L.to = centre; (t.onAir ||= { look: null, talk: 0 }).look = L.to; shot('teacher'); reveal(b);
        if ((await wait(say(G, t, q))) === 'stop') return;
        if (!pupils.length) { shot('teacher'); if ((await wait(say(G, t, `${cap1(opts[0])}. ${cap1(why)}`))) === 'stop') return; continue; }   // an empty room: the instructor answers it
        if (S) {   // no hands: the instructor calls on a cadet by rank and name, who stands to answer and is marked
          const kid = pupils[(Math.floor(r() * pupils.length) + qn++) % pupils.length], ok = r() < (o.chance ?? 0.75), ans = ok ? opts[0] : opts[1 + Math.floor(r() * (opts.length - 1))], who = rankOf(kid, S.svc) + ' ' + surOf(kid);
          L.to = headOf(kid); (t.onAir ||= { look: null, talk: 0 }).look = L.to; if ((await wait(say(G, t, who + '.'))) === 'stop') return;
          shot('pupil', kid); if ((await wait(say(G, kid, `${honOf(t)}, ${ans.charAt(0).toLowerCase() + ans.slice(1)}${ok ? '.' : ', I believe.'}`, who))) === 'stop') return;
          marks.push([kid, markOf(kid, ok, s.day, qn)]);
          shot('teacher'); if ((await wait(say(G, t, ok ? `Correct. ${cap1(why)} Sit down.` : `No. ${cap1(opts[0])}. ${cap1(why)} ${surOf(kid)}, see me after the period.`))) === 'stop') return;
          continue;
        }
        shot('class'); say(G, null, o.hands || 'Hands go up all over the room.', o.handsTag || 'The class'); if ((await wait(1800)) === 'stop') return;
        const kid = pupils[Math.floor(r() * pupils.length)], first = o.callOf ? o.callOf(kid) : kid.name.split(' ')[0], ok = r() < (o.chance ?? 0.72), ans = ok ? opts[0] : opts[1 + Math.floor(r() * (opts.length - 1))];
        L.to = headOf(kid); (t.onAir ||= { look: null, talk: 0 }).look = L.to; say(G, t, o.yes ? o.yes(first) : `Yes, ${first}?`); if ((await wait(1400)) === 'stop') return;
        shot('pupil', kid); if ((await wait(say(G, kid, pupilSays(ans, ok), first))) === 'stop') return;
        shot('teacher'); if ((await wait(say(G, t, ok ? (o.good ? o.good(first, why) : `Good, ${first}. ${cap1(why)}`) : (o.notq ? o.notq(first, `${cap1(opts[0])}. ${cap1(why)}`) : `Not quite, ${first}. ${cap1(opts[0])}. ${cap1(why)}`)))) === 'stop') return;
      }
      else if (k === 'P') {   // Socratic seminar: you take a position; the professor critiques that position and a classmate reacts
        const [, q, opts, crit, peer, best, b] = step; reveal(b); L.to = you(); (t.onAir ||= { look: null, talk: 0 }).look = L.to; shot('teacher');
        if ((await wait(say(G, t, q))) === 'stop') return;
        const i = await ask(G, 'Your position:', opts); if (i < 0 || !L || L.stop) return;
        L.asked++; const ok = i === best; if (ok) L.right++;
        say(G, null, opts[i], 'You'); shot('teacher'); await wait(900);
        if ((await wait(say(G, t, (crit && crit[i]) || (ok ? 'Well argued.' : 'Consider the other side.')))) === 'stop') return;
        if (pupils.length && peer && peer[i]) {
          const kid = pupils[(hashStr(q + s.day) >>> 0) % pupils.length], first = o.callOf ? o.callOf(kid) : String(kid.name || '').split(' ')[0];
          shot('pupil', kid); if ((await wait(say(G, kid, peer[i], first))) === 'stop') return;
          if (!ok && opts[best] != null) { shot('teacher'); if ((await wait(say(G, t, 'The stronger position, on balance: ' + lc0(opts[best]) + '.'))) === 'stop') return; }
        }
        L.tally.textContent = `Your answers: ${L.right} of ${L.asked}`;
      }
      else if (k === 'Y') {
        const [, q, opts, why, b] = step; reveal(b); L.to = you(); (t.onAir ||= { look: null, talk: 0 }).look = L.to; shot('teacher');
        for (const kd of pupils) if (kd.onAir) kd.onAir.look = r() < 0.6 ? you() : null;
        if ((await wait(say(G, t, `${o.visitor || 'And our visitor.'} ${q}`))) === 'stop') return;
        const i = await ask(G, q, opts); if (i < 0 || !L || L.stop) return;
        L.asked++; const ok = i === 0; if (ok) L.right++;
        say(G, null, opts[i], 'You'); shot('teacher'); await wait(900);
        if ((await wait(say(G, t, ok ? `${o.youRight || 'Quite right.'} ${cap1(why)}` : `${o.youWrong || 'Not quite.'} The answer is: ${lc0(opts[0])}. ${cap1(why)}`))) === 'stop') return;
        L.tally.textContent = `Your answers: ${L.right} of ${L.asked}`;
      }
    }
    reveal(lesBoard.length - 1);
    if (S && marks.length) {   // the day's marks, read out (and kept: s.sectionMarks)
      const best = new Map(); for (const [k, m] of marks) best.set(k, Math.max(best.get(k) ?? 0, m));
      const list = [...best].map(([k, m]) => surOf(k) + ', ' + fmtMark(m)).join('; ');
      shot('teacher'); if ((await wait(say(G, t, `Today's recitation marks: ${list}. They go on the section sheet tonight.`))) === 'stop') return;
      try { const book = (s.sectionMarks ||= []); book.unshift({ d: s.day, sec: S.no, svc: S.svc, t: les.t, m: [...best].map(([k, m]) => [k.name || k.call, +fmtMark(m)]) }); if (book.length > 60) book.length = 60; } catch (e) { /* */ }
    }
    if (o.bell) bus.emit('sfx', o.bell); shot('front'); say(G, t, o.close);
    await wait(3600);
    if (S && pupils.length && L && !L.stop) { const ld = S.leader || pupils[0]; shot('pupil', ld); await wait(say(G, ld, S.svc === 'navy' ? 'Section, attention on deck!' : 'Section, attention!', rankOf(ld, S.svc) + ' ' + surOf(ld))); shot('teacher'); await wait(say(G, t, S.svc === 'navy' ? 'Carry on.' : 'Dismissed.')); }
    stopLesson(G, false, true);
  } catch (e) { console.warn('lesson', e); G.errors?.push(String(e?.stack || e)); stopLesson(G, true); }
  } catch (e) { console.warn('lesson setup', e); G.errors?.push(String(e?.stack || e)); stopLesson(G, true); }
  finally {
    G._noMenuOnUnlock = false;
    if (_faded) { try { await G.ui?.fade?.(false, 200); } catch (e) {} }
    try { document.body.classList.remove('inclass', 'watching'); } catch (e) {}
    if (L) { try { stopLesson(G, true); } catch (e) { L = null; } }
    try { if (G.player?.state === 'locked') G.player.state = 'walk'; } catch (e) {}
    try { if (G.ui?.busy && !document.querySelector('#talk.on, .sheet-wrap')) G.ui.endTalk?.(); } catch (e) {}
  }
}
export function stopLesson(G, quiet, done) {
  if (!L) return;
  const l = L; l.stop = true; L = null; clearInterval(l.watch);
  // leaving must always work: nothing that fails to hush the room may keep you in the seat
  try { G.voices?.stop?.(); } catch (e) { console.warn('lesson stop voices', e); }
  window.removeEventListener('keydown', l.key, true); l.box?.remove();
  document.body.classList.remove('inclass', 'watching');
  if (G._seatLook || G._seatFlip) { G._seatLook = null; G._seatFlip = null; }
  G.camRig._resume = l.prevMode || 'third';
  if (G.camRig.mode === 'shot') G.camRig.clearShot(quiet ? 0.01 : 0.5); else if (l.prevMode && G.camRig.mode !== l.prevMode) G.camRig.setMode(l.prevMode, 0.4);
  try { if (G.player.state === 'seat') G.player.stand(); else if (G.player.state === 'locked') G.player.state = 'walk'; } catch (e) { G.player.state = 'walk'; }
  for (const k of l.o.pupils || []) if (k.onAir) { k.onAir.look = null; k.onAir.talk = 0; }
  if (l.o.teacher?.onAir) { l.o.teacher.onAir.look = null; l.o.teacher.onAir.talk = 0; }
  if (l.asked || done) l.o.onEnd?.({ right: l.right, asked: l.asked, done: !!done, quiet: !!quiet, les: l.les });
}
