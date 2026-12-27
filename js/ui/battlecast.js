// A battle covered the way the League is: a director cutting between shots (the whole field from the hills, the
// two lines side on, over a rifleman's shoulder, beside a gun as it fires, chasing an aircraft), a scoreboard
// (each army's strength, losses, morale and supply, the battle clock, and who holds the fords, the ridges and the
// junction), and a booth of two named people: a correspondent of the press calling what happens, and the Military
// College's Major of Orders explaining why, with the simulation's own figures. Every call comes from the battle
// itself (js/game/realtimewar.js): its log, the change in each unit's state, the bursts and the burning wrecks on
// the field (js/ui/battlefield3d.js). Nothing is invented and nothing is decided here.
import { WORLD_PER_SIM } from './battlefield3d.js';
import { attackAspect } from '../game/realtimewar.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function hashStr(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const pick = (arr, ...k) => arr[hashStr(k.join(':')) % arr.length];   // a turn of phrase, by the event itself
const fmt = (n) => Math.round(n).toLocaleString();
const ORD = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const words = (n) => WORDS[n] ?? String(n);
const COL = ['#4f86d6', '#d0533f'];
const CLASS = { inf: 'Infantry Division', arm: 'Armoured Brigade', art: 'Battery', air: 'Air Wing' };
const SAFE = /[<>&]/g;
const esc = (t) => String(t).replace(SAFE, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));

export function unitName(u) {
  if (!u) return 'a unit';
  const p = String(u.id).split('-');
  if (p[1] === 'res') return 'the ' + ORD((+p[2] || 0) + 1) + ' Reserve Division';
  return 'the ' + ORD((+p[2] || 0) + 1) + ' ' + (CLASS[u.t] || 'unit');
}
// where on the field: the named ground nearest
export function placeOf(T, x, y) {
  for (const r of T.ridges) if (((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2 < 1.25) return 'on the ' + r.name;
  const f = T.fords.map((q, i) => [Math.hypot(x - q.x, y - q.y), i]).sort((a, b) => a[0] - b[0])[0];
  if (f[0] < 70) return 'at the ' + (f[1] ? 'eastern' : 'western') + ' ford';
  if (Math.hypot(x - T.rail.x, y - T.rail.y) < 75) return 'at the rail junction';
  for (const d of T.depots) if (Math.hypot(x - d.x, y - d.y) < 90) return 'by the ' + d.name;
  const ry = T.riverY(x);
  if (Math.abs(y - ry) < 30) return 'on the river bank';
  return (y < ry ? 'north' : 'south') + ' of the river, ' + (x < 380 ? 'on the western side' : x > 620 ? 'on the eastern side' : 'in the centre');
}
// the six points the battle turns on
function objectives(T) {
  return [
    { k: 'nridge', name: 'the North ridge', short: 'N. ridge', in: (x, y) => { const r = T.ridges[0]; return ((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2 < 1; }, why: 'High ground: men on a ridge take nearly two-fifths less fire, and the guns see further from it.' },
    { k: 'sridge', name: 'the Southern hills', short: 'S. hills', in: (x, y) => { const r = T.ridges[1]; return ((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2 < 1; }, why: 'The Southern hills cover the road to the junction; whoever sits on them shoots down into the plain.' },
    { k: 'knoll', name: 'the East knoll', short: 'E. knoll', in: (x, y) => { const r = T.ridges[2]; return ((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2 < 1.3; }, why: 'The knoll overlooks the junction and the eastern ford both.' },
    { k: 'wford', name: 'the western ford', short: 'W. ford', in: (x, y) => Math.hypot(x - T.fords[0].x, y - T.fords[0].y) < 60, why: 'A ford is the only way over for armour and guns; in the water a tank moves at a third of its pace.' },
    { k: 'eford', name: 'the eastern ford', short: 'E. ford', in: (x, y) => Math.hypot(x - T.fords[1].x, y - T.fords[1].y) < 60, why: 'Hold the eastern ford and the road to the East depot is yours.' },
    { k: 'junction', name: 'the rail junction', short: 'Junction', in: (x, y) => Math.hypot(x - T.rail.x, y - T.rail.y) < 60, why: 'The railway feeds an army: a division at the junction draws its supply faster.' },
  ];
}

export function createBattleCast(G, stage, view, getSim, o = {}) {
  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;inset:0;pointer-events:none;font:13px Georgia,serif;color:#f2ecdf';
  stage.append(root);
  const css = (el, s) => { el.style.cssText = s; return el; };
  const div = (s, html) => { const d = document.createElement('div'); css(d, s); if (html != null) d.innerHTML = html; return d; };
  // the score bug, top left: each army's strength and losses, the field clock, and who holds the six points
  const board = div('position:absolute;left:10px;top:10px;display:flex;flex-direction:column;gap:4px;max-width:calc(100% - 20px)');
  const row = div('display:flex;align-items:stretch;border-radius:6px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,.45);background:rgba(10,12,16,.84);align-self:flex-start');
  const teams = div('display:flex;flex-direction:column'), A = div(''), B = div(''), mid = div('display:flex;flex-direction:column;justify-content:center;align-items:center;padding:4px 12px;background:rgba(36,30,22,.92);min-width:70px;border-left:1px solid rgba(255,255,255,.08)');
  teams.append(A, B); row.append(teams, mid);
  const objRow = div('display:flex;gap:4px;flex-wrap:wrap');
  board.append(row, objRow);
  // the shot's caption, top right; the booth's line, at the foot
  const bug = div('position:absolute;right:10px;top:10px;padding:4px 9px;background:rgba(10,12,16,.74);border-right:3px solid #c9a24a;border-radius:3px;font-size:12px;max-width:min(42%,420px);text-align:right');
  const lower = div('position:absolute;left:50%;bottom:16px;transform:translateX(-50%);width:min(720px,92%);background:rgba(10,12,16,.86);border-radius:6px;padding:8px 14px 9px;box-shadow:0 2px 12px rgba(0,0,0,.5);opacity:0;transition:opacity .4s;border-left:4px solid #c9a24a');
  const credit = div('display:none');
  const ctl = div('position:absolute;right:10px;top:10px;display:flex;gap:6px;pointer-events:auto');   // where the LIVE caption sits while the broadcast runs
  const backBtn = document.createElement('button'); backBtn.className = 'btn small'; backBtn.textContent = '\u25b6 Back to the broadcast'; backBtn.style.display = 'none';
  backBtn.onclick = () => setOn(true);
  ctl.append(backBtn);
  root.append(board, bug, lower, credit, ctl);
  const narrow = () => stage.clientWidth < 640;

  // ---------------------------------------------------------------- the booth: two real people of this world
  const press = (G?.seed?.people || []).filter((p) => /press|correspondent|reporter|editor|columnist|bureau/i.test(p.role || '') || p.kind === 'press');
  let caller = null, analyst = null;
  function seat(sim) {
    caller = press.length ? press[(sim.seed >>> 0) % press.length] : null;
    analyst = null;
    import('../game/college.js').then((m) => {
      const st = m.collegeStaff?.('orders');
      if (st) {
        analyst = { id: 'college:orders', name: st.full, call: st.call, rank: st.rank, fem: st.fem, role: st.rank + ', Military College' };
        // the College's officers are people of this world like any other
        if (G?.seed) { G.seed.npcs ||= []; if (!G.seed.npcs.some((x) => x.name === st.full)) G.seed.npcs.push({ name: st.full, id: null, role: 'Military College, Orders and command', title: st.rank, state: '', realm: G.seed.realm?.k || '' }); }
        if (caller && !flags.intro) { flags.intro = true; say(caller, 'With me, as ever for these, is ' + st.rank + ' ' + st.full + ', who teaches orders and command at the Military College.', 3); }
      }
      opening();
    }).catch(opening);
    function opening() {
      if (!analyst) { const alt = press.find((p) => p !== caller && /editor|columnist/i.test(p.role || '')); if (alt) analyst = alt; }
      if (flags.forces) { say(analyst || caller, flags.forces, 3); flags.forces = null; }
      showCredit();
    }
  }
  const roleOf = (p) => (p?.role || '') + (p?.org ? ', ' + p.org : '');
  function showCredit() { credit.textContent = [caller?.name, analyst?.name].filter(Boolean).join(' \u00b7 '); }

  // ---------------------------------------------------------------- the calls
  const queue = []; let showing = null, showT = 0, lastSpoke = 0, quietT = 0;
  // the booth never says the same thing twice in a row: a line whose shape (its words, numbers aside) was said in the last
  // two minutes of the battle is dropped, so the calls follow what is new on the field
  const recent = new Map();
  const shapeOf = (t) => t.toLowerCase().replace(/[0-9.,]+/g, '#').replace(/\s+/g, ' ').trim();
  function say(who, text, pri = 1) {
    who = who || caller || analyst;   // a booth of one, if the world has only one of them to send
    if (!who || !text) return;
    const now = sim0?.t ?? 0, k = shapeOf(text), was = recent.get(k);
    if (was != null && now - was < 120) return;
    recent.set(k, now); if (recent.size > 200) for (const [kk, t] of recent) if (now - t > 240) recent.delete(kk);
    if (queue.length > 4) { const low = queue.findIndex((q) => q.pri < pri); if (low >= 0) queue.splice(low, 1); else if (pri < 2) return; }
    queue.push({ who, text, pri });
    queue.sort((a, b) => b.pri - a.pri);
  }
  function showLine(l) {
    showing = l; showT = 0;
    const role = l.who === caller ? roleOf(caller) || 'Correspondent' : l.who.role || roleOf(l.who);
    lower.innerHTML = '<div style="font-size:11.5px;color:#e8c46a;font-weight:600;letter-spacing:.3px">' + esc((l.who.rank ? l.who.rank + ' ' : '') + l.who.name) + ' <span style="color:#cfc6b3;font-weight:normal;opacity:.8">\u00b7 ' + esc(role) + '</span></div><div style="font-size:' + (narrow() ? 13 : 15) + 'px;line-height:1.35">' + esc(l.text) + '</div>';
    lower.style.opacity = '1';
    const now = performance.now();
    if (o.voice !== false && G?.voices?.on && now - lastSpoke > 1200) { lastSpoke = now; try { G.voices.say(l.who, l.text, { interrupt: false, queue: 2 }); } catch (e) { /* no voice */ } }
  }

  // ---------------------------------------------------------------- watching the battle for what happened
  let sim0 = null, prev = new Map(), objs = [], held = [], flags = {}, lastLogN = 0, seenEvents = 0, firstFire = false, sumT = 0, objT = -1;
  function reset(sim) {
    sim0 = sim; prev = new Map(); objs = objectives(sim.terrain); held = objs.map(() => -1); flags = {}; objT = -1; seenEvents = view.events?.length || 0; firstFire = false; sumT = 0; queue.length = 0; showing = null; lower.style.opacity = '0';
    lastLogN = 0; logSeen = new WeakSet(); for (const l of sim.log) logSeen.add(l);
    for (const u of sim.units) prev.set(u.id, { state: u.state, flank: u.flankHitT, men: u.men, hist: [] });
    shotN = 0; shotT = 99; hold = 0; subject = null; evShot = null;
    // the opening: the ground and the forces
    const T = sim.terrain, n = (s, t) => sim.units.filter((u) => u.side === s && u.t === t).length;
    const forces = (s) => [['inf', 'infantry division'], ['arm', 'armoured brigade'], ['art', 'battery'], ['air', 'air wing']].map(([t, w]) => { const k = n(s, t); return k ? words(k) + ' ' + w + (k === 1 ? '' : (w.endsWith('y') ? '' : 's')) : null; }).filter(Boolean).join(', ').replace(/batterys/, 'batteries');
    say(caller, pick([
      'This is the field, live. The armies of ' + sim.names[0] + ' and ' + sim.names[1] + ' are drawn up a kilometre apart, with the river and its two fords between them.',
      'Good day from the field, where ' + sim.names[0] + ' and ' + sim.names[1] + ' face each other across the river. Two fords, two ridges, and the rail junction in the middle: that is the ground.',
    ], sim.seed), 3);
    seat(sim);
    flags.forces = sim.names[0] + ' brings ' + forces(0) + '; ' + sim.names[1] + ' answers with ' + forces(1) + '. Watch the fords: in the water armour moves at a third of its pace, and over the ridges at under half.';
    void T;
  }
  let logSeen = new WeakSet();
  const side = (s) => sim0.names[s];
  const byLabel = (lbl, s) => sim0.units.find((u) => u.side === s && u.label === lbl);
  function watch(sim) {
    const T = sim.terrain;
    // what the log records: who broke whom, flank attacks, reserves, orders, the end
    const fresh = []; for (const l of sim.log) { if (logSeen.has(l)) break; fresh.push(l); }
    for (const l of fresh.reverse()) { logSeen.add(l); onLog(sim, l.m); }
    // state changes the log does not spell out
    for (const u of sim.units) {
      let p = prev.get(u.id);
      if (!p) { p = { state: u.state, flank: u.flankHitT, men: u.men, hist: [] }; prev.set(u.id, p); }
      if (!firstFire && (u.state === 'engaged' || u.state === 'shelling') && u.target) {
        firstFire = true;
        say(caller, pick(['First fire! ', 'There it is, the first shots: ', 'Contact: '], sim.seed, 'ff') + unitName(u) + ' of ' + side(u.side) + ' opens on ' + unitName(u.target) + ' of ' + side(u.target.side) + ' ' + placeOf(T, u.x, u.y) + '.', 3);
        focus(u.id, 'front', 3);
      }
      if (p.state !== u.state) {
        if (u.state === 'destroyed') onGone(sim, u, p.state === 'routing' && (u.x < 30 || u.x > 970));
        else if (u.state === 'routing') onRout(sim, u);
        else if (p.state === 'routing') onRally(sim, u);
      }
      // a blow from the side or behind, called once for each new attack on a unit
      if (u.flankHitT !== p.flank) { const fresh = u.flankHitT - (p.flankCalled ?? -99) > 30; p.flank = u.flankHitT; if (fresh && u.flankHitT > 0 && u.state !== 'destroyed') { p.flankCalled = u.flankHitT; onFlank(sim, u); } }
      p.state = u.state;
      p.hist.push([sim.t, u.men]); while (p.hist.length && p.hist[0][0] < sim.t - 6) p.hist.shift();
    }
    // the six points: who holds each
    if (!(sim.t - objT < 0.5)) {
      objT = sim.t;
      objs.forEach((ob, i) => {
        const st = [0, 0]; for (const u of sim.units) { if (u.state === 'destroyed' || u.state === 'routing' || u.t === 'air') continue; if (ob.in(u.x, u.y)) st[u.side] += u.men; }
        const h = st[0] > 0 && st[1] > 0 ? 2 : st[0] > 0 ? 0 : st[1] > 0 ? 1 : (held[i] === 2 ? -1 : held[i]);
        if (h !== held[i]) {
          if ((h === 0 || h === 1) && sim.t > 8) { say(caller, side(h) + (held[i] === 2 ? ' clears the enemy off ' : ' now holds ') + ob.name + '.', 2); if (!flags['why' + ob.k]) { flags['why' + ob.k] = true; say(analyst, ob.why, 2); } focusPoint(ob, 2); }
          else if (h === 2 && sim.t > 8) say(caller, 'Both armies are fighting for ' + ob.name + '.', 2);
          held[i] = h;
        }
      });
    }
    // losses passing a quarter and a half
    for (let s = 0; s < 2; s++) {
      const S = sim.side[s], frac = S.cas / Math.max(1, S.start);
      for (const [q, t] of [[0.25, 'a quarter'], [0.5, 'half']]) if (frac >= q && !flags['cas' + s + q]) { flags['cas' + s + q] = true; say(analyst, side(s) + ' has now lost ' + t + ' of the men it brought: ' + fmt(S.cas) + ' killed, wounded or missing. Every loss weighs on morale; a line that has lost seven in ten breaks.', 2); }
    }
    // what the field shows: tanks burning, aircraft going down
    const ev = view.events || [];
    for (let i = seenEvents; i < ev.length; i++) {
      const e = ev[i], u = sim.units.find((x) => x.id === e.id);
      if (e.k === 'knockout' && u) { say(caller, pick(['A tank of ', 'Hit! A tank of ', 'One of the tanks of '], e.t) + unitName(u) + ' of ' + side(u.side) + ' is burning ' + placeOf(T, e.x, e.z) + '.', 2); eventShot({ kind: 'aftermath', x: e.x, z: e.z, dist: 26 }); }
      if (e.k === 'plane' && u) { say(caller, 'An aircraft of ' + unitName(u) + ' of ' + side(u.side) + ' is going down, trailing smoke!', 2); eventShot({ kind: 'crash', x: e.x, z: e.z, dist: 90 }); }
    }
    seenEvents = ev.length;
    // the end
    if (sim.over && !flags.over) {
      flags.over = true;
      const w = sim.winner, cas = sim.side.map((S) => S.cas);
      say(caller, w == null ? 'And that is the end of it: both armies are spent, and neither holds the field.' : 'It is over. The army of ' + side(w) + ' holds the field.', 4);
      const routs = [0, 1].map((s) => sim.units.filter((u) => u.side === s && (u.state === 'routing' || u.state === 'destroyed')).length);
      const hs = [0, 1].map((s) => held.filter((h) => h === s).length);
      say(analyst, side(0) + ' lost ' + fmt(cas[0]) + ' men, ' + side(1) + ' ' + fmt(cas[1]) + '. ' + (w == null ? 'Neither side kept a formed body on the field.' : side(w) + ' ended holding ' + words(hs[w]) + ' of the six points, and saw ' + words(routs[w]) + ' of its own units break against ' + words(routs[1 - w]) + ' of the enemy\'s.'), 4);
      eventShot({ kind: 'wide', hold: 14 });
    }
    // and now and then, how it stands
    sumT += o.dtR || 0;
    if (sumT > 38 && quietT > 9 && !sim.over) { sumT = 0; summary(sim); }
    colT += o.dtR || 0;
    if (colT > 22 && quietT > 5 && !sim.over && sim.t > 20) { colT = 0; colour(sim); }
  }
  // colour: the analyst's read of the fight, from how it is moving now: momentum over the last minute, the pace of the
  // losses, what each side's standing order is doing for it, and what the analyst would do in its place
  let colT = 0; const pulse = [];
  function colour(sim) {
    const str = [0, 1].map((x) => sim.units.filter((u) => u.side === x).reduce((a, u) => a + u.men, 0));
    pulse.push({ t: sim.t, str }); while (pulse.length && sim.t - pulse[0].t > 90) pulse.shift();
    const p0 = pulse[0]; if (!p0 || sim.t - p0.t < 20) return;
    const dt = Math.max(1, sim.t - p0.t), rate = [0, 1].map((x) => (p0.str[x] - str[x]) / dt * 60);   // men lost a minute
    const S = sim.side, ord = sim.orders || [], lead = rate[0] < rate[1] ? 0 : 1, lag = 1 - lead, gap = Math.abs(rate[0] - rate[1]);
    const ORD = { advance: 'pressing forward', hold: 'dug in and holding', flankN: 'swinging round the north', flankS: 'swinging round the south', concArt: 'massing its guns', reserves: 'throwing in its reserves' };
    const lines = [];
    if (gap > 4) lines.push('The momentum is with ' + side(lead) + '. In the last minute it has lost ' + Math.round(rate[lead]) + ' men to every ' + Math.round(rate[lag]) + ' of ' + side(lag) + '\'s. At that rate ' + side(lag) + ' must change something, and soon.');
    else lines.push('Neither side is winning this minute: both are bleeding at about ' + Math.round((rate[0] + rate[1]) / 2) + ' men a minute. Whoever finds a flank first decides it.');
    if (ord[lag] && ORD[ord[lag]]) lines.push(side(lag) + ' is ' + ORD[ord[lag]] + (ord[lag] === 'advance' && S[lag].morale < 45 ? ', but its morale is ' + Math.round(S[lag].morale) + '. Pushing men that shaken forward is how a line breaks.' : ord[lag] === 'hold' && gap > 4 ? '. That buys time, but time is not on its side while the other army out-shoots it.' : '. We will see in the next minutes whether it pays.'));
    if (S[lead].supply < 45) lines.push('A word of caution for ' + side(lead) + ': its supply is down to ' + Math.round(S[lead].supply) + '. Winning the fight and running out of shells are not the same thing.');
    if ((S[lag].reserve || 0) > 0 && !(sim.reservesIn || [])[lag] && gap > 4) lines.push('If I were commanding ' + side(lag) + ', I would commit the reserve now, while there is still a line for it to stiffen.');
    const pick1 = lines[Math.floor(sim.t / 7) % lines.length];
    say(analyst, pick1, 1);
  }
  function summary(sim) {
    const st = [0, 1].map((s) => { const L = sim.units.filter((u) => u.side === s); const m = L.reduce((a, u) => a + u.men, 0), M = L.reduce((a, u) => a + u.maxMen, 0); return Math.round(100 * m / Math.max(1, M)); });
    const S = sim.side, hs = [0, 1].map((s) => held.filter((h) => h === s).length);
    let t = side(0) + ' stands at ' + st[0] + ' per cent of its strength, morale ' + Math.round(S[0].morale) + '; ' + side(1) + ' at ' + st[1] + ', morale ' + Math.round(S[1].morale) + '.';
    if (hs[0] !== hs[1]) { const l = hs[0] > hs[1] ? 0 : 1; t += ' ' + side(l) + ' holds ' + words(hs[l]) + ' of the six points to ' + words(hs[1 - l]) + '.'; }
    const low = [0, 1].filter((s) => S[s].supply < 50);
    for (const s of low) t += ' ' + side(s) + '\'s supply is down to ' + Math.round(S[s].supply) + ': its roads to the depot are under the enemy\'s guns, and below thirty men begin to lose heart.';
    say(analyst, t, 1);
  }
  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // who did it: the enemy unit that last fired on this one
  const culprit = (sim, u) => sim.units.filter((e) => e.side !== u.side && e.target === u && e.state !== 'destroyed').sort((a, b) => (b.lastFire || 0) - (a.lastFire || 0))[0] || null;
  function onGone(sim, u, left) {
    const T = sim.terrain, n = sim.names[u.side];
    if (left) { say(caller, 'What is left of ' + unitName(u) + ' of ' + n + ' has run off the field.', 1); return; }
    const by = culprit(sim, u);
    say(caller, pick(['Gone: ', 'It is finished for ', 'The end for '], u.id, sim.t | 0) + unitName(u) + ' of ' + n + ', ' + placeOf(T, u.x, u.y) + (by ? ', broken by ' + unitName(by) + ' of ' + sim.names[by.side] : '') + '.', 3);
    say(analyst, n + ' has lost ' + fmt(sim.side[u.side].cas) + ' men in all, ' + Math.round(100 * sim.side[u.side].cas / Math.max(1, sim.side[u.side].start)) + ' per cent of the army it brought onto this field.', 3);
    eventShot({ kind: 'aftermath', x: u.x, z: u.y, dist: 34 });
  }
  function onRout(sim, u) {
    const T = sim.terrain;
    say(caller, pick(['They are breaking! ', 'The line gives way. ', 'There they go! '], u.id, sim.t | 0) + cap1(unitName(u)) + ' of ' + sim.names[u.side] + ' breaks and runs for its depot, ' + placeOf(T, u.x, u.y) + '.', 3);
    const lost = u.men < u.maxMen * 0.3;
    if (!flags.routWhy || lost) { flags.routWhy = true; say(analyst, lost ? 'It had lost seven men in ten. No division stands after that, whatever its morale.' : 'Its morale had fallen to ' + Math.round(u.morale) + '. Below twenty-four a division breaks, whatever is left of it, and it rallies only out of contact, near its depot, above forty-five.', 3); }
    focus(u.id, 'rout', 3);
  }
  function onRally(sim, u) {
    say(caller, cap1(unitName(u)) + ' of ' + sim.names[u.side] + ' has rallied, ' + placeOf(sim.terrain, u.x, u.y) + '. Back into the fight.', 2);
  }
  function onFlank(sim, u) {
    const by = culprit(sim, u); if (!by) return;
    const asp = attackAspect(u, by.x, by.y) === 'rear' ? 'rear' : 'flank';
    const verb = by.t === 'art' ? ' is shelling the ' : by.t === 'air' ? ' is strafing the ' : ' is into the ';
    // a fresh call only when something has changed: a new attacker, or the attack is turning the fight
    const key = by.id + '>' + u.id, P = (flags.flankPairs ||= {}), last = P[key];
    const left = Math.round(100 * u.men / Math.max(1, u.maxMen)), mor = Math.round(u.morale);
    if (last && sim.t - last.t < 90 && Math.abs(last.left - left) < 12 && Math.abs(last.mor - mor) < 12) return;
    if (sim.t - (flags.flankAny ?? -99) < 18) return;
    flags.flankAny = sim.t;
    const first = !last, holding = u.state === 'engaged' || u.entrenched > 0.3, giving = mor < 35 || u.state === 'routing';
    const where = placeOf(sim.terrain, u.x, u.y), them = unitName(u) + ' of ' + sim.names[u.side], who = cap1(unitName(by)) + ' of ' + sim.names[by.side];
    const line = first
      ? who + verb + asp + ' of ' + them + ', ' + where + '!'
      : giving ? 'Still ' + (asp === 'rear' ? 'from behind' : 'on the flank') + ', and it is telling: ' + them + ' is down to ' + left + ' per cent, morale ' + mor + '. It cannot take much more.'
      : holding ? them + ' is holding ' + where + ' though ' + unitName(by) + ' is still on its ' + asp + ': ' + left + ' per cent of its men stand, morale ' + mor + '.'
      : them + ' is turning to meet the attack on its ' + asp + ', ' + where + '; ' + left + ' per cent left.';
    P[key] = { t: sim.t, left, mor };
    say(caller, line, first ? 3 : 2);
    if (!flags['why' + asp]) { flags['why' + asp] = true; say(analyst, asp === 'rear' ? 'From behind, fire tells nearly twice as hard, and the shock of it is more than twice that of a blow from the front.' : 'From the flank every volley counts half again, and shakes men nearly twice as badly as fire from the front.', 3); }
    focus(by.id, 'front', 3);
  }
  function onLog(sim, m) {
    const T = sim.terrain; let r;
    // a commander's decision, with its reason: the analyst explains the tactic
    if ((r = /^(.+), commanding the (.+) of (.+?), (.+)$/.exec(m))) { say(caller, r[1] + ', with the ' + r[2] + ' of ' + r[3] + ', ' + r[4], 2); return; }
    if ((r = /^(.+)\u2019s commander: (.+)$/.exec(m))) { say(analyst, cap1(r[1]) + ' changes its plan: ' + r[2], 3); return; }
    if (/ is destroyed| breaks and routs| rallies\.$| leaves the field\.$| in the (flank|rear)\.$/.test(m)) return;   // called from the units themselves
    if ((r = /^(.+) of (.+) is destroyed(?: by (.+))?\.$/.exec(m))) {
      const s = sim.names.indexOf(r[2]), u = s >= 0 ? sim.units.filter((x) => x.side === s && x.label === r[1] && x.state === 'destroyed').sort((a, b) => (b.lastFire || 0) - (a.lastFire || 0))[0] : null;
      const where = u ? placeOf(T, u.x, u.y) : '';
      say(caller, pick(['Gone: ', 'It is finished for ', 'The end for '], m) + (u ? unitName(u) : 'a ' + r[1].toLowerCase()) + ' of ' + r[2] + (where ? ' ' + where : '') + (r[3] ? ', broken by ' + (byLabel(r[3], 1 - s) ? unitName(byLabel(r[3], 1 - s)) : 'the ' + r[3].toLowerCase()) + '.' : '.'), 3);
      if (s >= 0) say(analyst, r[2] + ' has lost ' + fmt(sim.side[s].cas) + ' men in all, ' + Math.round(100 * sim.side[s].cas / Math.max(1, sim.side[s].start)) + ' per cent of the army it brought onto this field.', 1);
      if (u) eventShot({ kind: 'aftermath', x: u.x, z: u.y, dist: 34 });
    } else if ((r = /^(.+) of (.+) breaks and routs/.exec(m))) {
      const s = sim.names.indexOf(r[2]), u = sim.units.find((x) => x.side === s && x.label === r[1] && x.state === 'routing');
      say(caller, pick(['They are breaking! ', 'The line gives way: ', 'There they go: '], m, sim.t) + (u ? unitName(u) : 'a ' + r[1].toLowerCase()) + ' of ' + r[2] + ' breaks ' + (u ? placeOf(T, u.x, u.y) : '') + ' and runs for its depot.', 3);
      if (u) { const lost = u.men < u.maxMen * 0.3; say(analyst, lost ? 'It had lost seven men in ten. No division stands after that, whatever its morale.' : 'Its morale had fallen to ' + Math.round(u.morale) + '. Under a quarter, a division breaks, whatever is left of it; it can rally only out of contact, near its depot, above forty-five.', 2); focus(u.id, 'rout', 3); }
    } else if ((r = /^(.+) of (.+) rallies\.$/.exec(m))) {
      const s = sim.names.indexOf(r[2]), u = sim.units.find((x) => x.side === s && x.label === r[1] && x.state !== 'routing' && x.state !== 'destroyed');
      say(caller, (u ? unitName(u) : 'A ' + r[1].toLowerCase()).replace(/^the/, 'The') + ' of ' + r[2] + ' has rallied' + (u ? ' ' + placeOf(T, u.x, u.y) : '') + '. Back into the fight.', 2);
    } else if ((r = /^(.+) of (.+) leaves the field\.$/.exec(m))) {
      say(caller, 'What is left of a ' + r[1].toLowerCase() + ' of ' + r[2] + ' has left the field.', 1);
    } else if ((r = /^(.+) of (.+) takes (.+) of (.+) in the (flank|rear)\.$/.exec(m))) {
      const s = sim.names.indexOf(r[2]), u = sim.units.find((x) => x.side === s && x.label === r[1] && x.target && x.target.label === r[3]) || sim.units.find((x) => x.side === s && x.label === r[1]);
      say(caller, (u ? unitName(u) : 'A ' + r[1].toLowerCase()).replace(/^the/, 'The') + ' of ' + r[2] + ' is into the ' + r[5] + ' of ' + (u?.target ? unitName(u.target) : 'a ' + r[3].toLowerCase()) + ' of ' + r[4] + (u ? ' ' + placeOf(T, u.x, u.y) : '') + '!', 3);
      say(analyst, r[5] === 'rear' ? 'From behind, fire tells nearly twice as hard, and the shock of it more than twice the shock of a blow from the front.' : 'From the flank every volley counts half again, and shakes men nearly twice as badly as fire from the front.', 2);
      if (u) focus(u.id, 'front', 3);
    } else if ((r = /^(.+) commits its reserve: (\d+)/.exec(m))) {
      const s = sim.names.indexOf(r[1]);
      say(caller, r[1] + ' commits its reserve: ' + words(+r[2]) + ' fresh division' + (+r[2] === 1 ? '' : 's') + ' coming up from the ' + (s ? 'east' : 'west') + '.', 3);
      say(analyst, 'Fresh men, and in better heart than the line. The question is whether they arrive before it gives.', 2);
    } else if ((r = /^(.+) has no reserve to commit\.$/.exec(m))) {
      say(caller, r[1] + ' calls for its reserve, and there is none left to send.', 2);
    } else if ((r = /^(.+) concentrates its artillery/.exec(m))) {
      const s = sim.names.indexOf(r[1]);
      say(caller, r[1] + ' masses every gun it has on the enemy centre.', 3);
      say(analyst, 'For the next three minutes every battery in range fires on one point. A gun reaches three hundred and ten metres, five times a rifle.', 2);
      const bat = sim.units.find((u) => u.side === s && u.t === 'art' && u.state !== 'destroyed'); if (bat) focus(bat.id, 'battery', 3);
    } else if ((r = /^(.+) orders: (.+)\.$/.exec(m))) {
      const why = { 'Hold the Line': 'Halted, a division digs in; entrenched men take up to forty-five per cent less fire.', 'Flank North': 'A swing round the north. It costs time on the march, but what lands from the side counts half again.', 'Flank South': 'A swing round the south, through the hills. Slow going, but a flank taken is worth it.', 'General Advance': 'Everything forward. It gives up the cover of the dug-in line for the chance to close.' };
      say(caller, 'New orders from the headquarters of ' + r[1] + ': ' + r[2].toLowerCase() + '.', 2);
      const w = Object.entries(why).find(([k]) => k.toLowerCase() === r[2].toLowerCase()); if (w) say(analyst, w[1], 1);
    } else if (/holds the field|Both armies are spent/.test(m)) { /* the end is called from the battle's state */ }
  }

  // ---------------------------------------------------------------- the director
  let on = true, shotN = 0, shotT = 99, hold = 0, subject = null, evShot = null, lastKind = '', capText = '';
  const pace = () => (o.pace ? o.pace() : 0.25);
  function heat(sim, u) {
    if (u.state === 'destroyed') return -1;
    const p = prev.get(u.id); let h = 0;
    if (sim.t - u.lastFire < 1.6) h += 3;
    if (u.state === 'engaged' || u.state === 'flanking') h += 2; else if (u.state === 'shelling') h += 1.4;
    if (u.state === 'routing') h += 2.5;
    if (sim.t - u.flankHitT < 4) h += 3;
    if (p?.hist?.length > 1) h += clamp((p.hist[0][1] - u.men) / u.maxMen * 60, 0, 4);
    if (u.t === 'arm') h += 0.7; if (u.t === 'air' && u.target) h += 0.5;
    if (u.id === subject) h += 1.2;
    if (u.id === view.selected) h += 5;
    return h;
  }
  function focus(id, kind, pri = 2) { evShot = { id, kind, pri }; }
  function focusPoint(ob, pri) { const u = sim0?.units.find((x) => x.state !== 'destroyed' && x.t !== 'air' && ob.in(x.x, x.y)); if (u) focus(u.id, 'front', pri); }
  function eventShot(s) { evShot = { ...s, pri: 3 }; }
  // where the fighting is: the middle of every unit still on the ground, and how far the line stretches (the wide shot
  // frames the armies, not the whole map)
  function frontCentre(sim) {
    const us = (sim?.units || []).filter((u) => u.state !== 'destroyed' && u.t !== 'air' && Number.isFinite(u.x + u.y));
    if (!us.length) return { x: 500, z: 330, span: 900 };
    let x = 0, z = 0; for (const u of us) { x += u.x; z += u.y; } x /= us.length; z /= us.length;
    let span = 0; for (const u of us) span = Math.max(span, Math.hypot(u.x - x, u.y - z));
    return { x, z, span: Math.max(120, span) };
  }
  const yawFrom = (dir) => Math.PI / 2 - dir;   // the camera placed out along this heading from what it looks at
  function cut(sim, s) {
    const I = s.id ? view.info(s.id) : null;
    const T = sim.terrain, H = view.ground;
    let sh = null, len = 6, cap = '';
    if (s.kind === 'wide' || (!I && !s.x)) {
      const k = shotN % 3, fc = frontCentre(sim); sh = { tx: fc.x, ty: H(fc.x, fc.z), tz: fc.z, dist: Math.min(980, fc.span * 0.9 + 140) - k * 50, pitch: 0.62 + k * 0.08, yaw: (k - 1) * 0.35, fov: 40, drift: { yaw: 0.012 }, cut: true }; len = s.hold || 8;
      cap = pick(['The whole field, from the south', 'Over the field', 'The front, end to end'], shotN);
    } else if (s.kind === 'aftermath' || s.kind === 'crash') {
      sh = { tx: s.x, ty: H(s.x, s.z) + 1, tz: s.z, dist: s.dist || 30, pitch: s.kind === 'crash' ? 0.22 : 0.32, yaw: hashStr('a' + s.x) % 628 / 100, fov: 38, drift: { yaw: 0.05 }, cut: true }; len = 6;
      cap = 'The field ' + placeOf(T, s.x, s.z);
    } else if (I) {
      const u = I.u, f = I.face, hero = I.hero, tg = u.target && u.target.state !== 'destroyed' ? u.target : null;
      const named = unitName(u).replace(/^the/, 'The') + ' of ' + sim.names[u.side];
      cap = named + ' \u00b7 ' + placeOf(T, u.x, u.y);
      const kind = s.kind;
      if (kind === 'front') {
        // side on to the two lines, from whichever side the ground leaves open; a far target is left out of frame
        const sep0 = tg ? Math.hypot(tg.x - u.x, tg.y - u.y) : 99, near = tg && sep0 < 100;
        const along = tg ? Math.atan2(tg.y - u.y, tg.x - u.x) : f;
        // both lines in frame when they are close; otherwise this one, with the enemy off towards the edge
        const ox = near ? (u.x + tg.x) / 2 : u.x + Math.cos(along) * 15, oz = near ? (u.y + tg.y) / 2 : u.y + Math.sin(along) * 15;
        const dist = near ? clamp(sep0 * 1.1 + 40, 60, 150) : 75;
        let best = null;
        for (const da of [Math.PI / 2, -Math.PI / 2, Math.PI / 2 + 0.5, -Math.PI / 2 - 0.5, Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5]) {
          const c = { tx: ox, ty: H(ox, oz) + 2, tz: oz, dist, pitch: 0.22, yaw: yawFrom(along + da) }, p2 = view.clearPitch ? view.clearPitch(c) : c.pitch;
          const score = p2 + (hashStr(u.id + ':' + shotN + ':' + da) % 100) / 2000;
          if (!best || score < best.score) best = { c, score };
        }
        // the camera keeps with the two lines as they move
        const tid = tg?.id;
        const follow = () => { const a = sim.units.find((x) => x.id === u.id), b = tid && near ? sim.units.find((x) => x.id === tid) : null; if (!a || a.state === 'destroyed') return null; const mx = b && b.state !== 'destroyed' ? (a.x + b.x) / 2 : a.x + Math.cos(along) * 15, mz = b && b.state !== 'destroyed' ? (a.y + b.y) / 2 : a.y + Math.sin(along) * 15; return { x: mx, y: H(mx, mz) + 2, z: mz }; };
        sh = { ...best.c, fov: 38, drift: { yaw: 0.012 }, follow, cut: true }; len = 7;
        if (tg) cap = named + ' against ' + unitName(tg) + ' of ' + sim.names[tg.side];
      } else if (kind === 'line' && hero && I.track) {
        // over the line's shoulder, looking where it shoots; the camera keeps pace with the man it is behind
        const fx = Math.cos(f), fz = Math.sin(f), tr = I.track;
        sh = { tx: hero.x + fx * 26, ty: hero.y + 1.0, tz: hero.z + fz * 26, dist: 34, pitch: 0.07, yaw: yawFrom(f + Math.PI + 0.22), fov: 44, follow: () => { const p = tr(1.0); return p ? { x: p.x + fx * 26, y: p.y, z: p.z + fz * 26 } : null; }, cut: true }; len = 6;
      } else if (kind === 'soldier' && hero && I.track) {
        const tr = I.track;
        sh = { tx: hero.x, ty: hero.y + 1.15, tz: hero.z, dist: 4.6, pitch: 0.05, yaw: yawFrom(Math.PI / 2 - hero.yaw + 0.75), fov: 30, drift: { yaw: 0.02 }, follow: () => tr(1.15), cut: true }; len = 5;
      } else if (kind === 'tank' && hero) {
        const id = s.id;
        sh = { tx: hero.x, ty: hero.y + 1.6, tz: hero.z, dist: 19, pitch: 0.1, yaw: yawFrom(Math.PI / 2 - hero.yaw + 0.6), fov: 40, follow: () => { const J = view.info(id); return J?.hero ? { x: J.hero.x, y: J.hero.y + 1.6, z: J.hero.z } : null; }, cut: true }; len = 6;
      } else if (kind === 'battery' && hero && I.track) {
        const tr = I.track;
        sh = { tx: hero.x, ty: hero.y + 1.2, tz: hero.z, dist: 13, pitch: 0.14, yaw: yawFrom(Math.PI / 2 - hero.yaw + 2.2), fov: 40, drift: { yaw: 0.02 }, follow: () => tr(1.2), cut: true }; len = 6;
      } else if (kind === 'impact' && tg) {
        const back = Math.atan2(u.y - tg.y, u.x - tg.x);
        sh = { tx: tg.x, ty: H(tg.x, tg.y) + 2, tz: tg.y, dist: 120, pitch: 0.3, yaw: yawFrom(back + 0.35), fov: 36, drift: { yaw: 0.01 }, cut: true }; len = 6;
        cap = 'Under the guns: ' + unitName(tg) + ' of ' + sim.names[tg.side];
      } else if (kind === 'air' && hero) {
        const id = s.id;
        sh = { tx: hero.x, ty: hero.y, tz: hero.z, dist: 38, pitch: 0.1, fov: 44, follow: () => { const J = view.info(id); return J?.hero ? { x: J.hero.x, y: J.hero.y, z: J.hero.z, yaw: J.hero.yaw - Math.PI - 0.3 } : null; }, cut: true }; len = 7;
      } else if (kind === 'rout') {
        const id = s.id;
        sh = { tx: u.x, ty: H(u.x, u.y) + 1.5, tz: u.y, dist: 46, pitch: 0.2, yaw: yawFrom(f + 0.9), fov: 38, follow: () => { const J = view.info(id); return J ? { x: J.x, y: J.y - 0.5, z: J.z } : null; }, cut: true }; len = 7;
      } else {
        sh = { tx: u.x, ty: H(u.x, u.y) + 1.5, tz: u.y, dist: 60, pitch: 0.26, yaw: yawFrom(f + 0.7), fov: 38, drift: { yaw: 0.02 }, cut: true }; len = 6;
      }
    }
    if (!sh) return false;
    // at a fast pace the director stays wider and holds longer
    if (pace() > 1 && sh.dist < 40) { sh.dist = 60; sh.pitch = Math.max(sh.pitch, 0.22); }
    view.shot(sh); shotT = 0; hold = len * (pace() > 1 ? 1.3 : 1); shotN++; lastKind = s.kind; subject = s.id || null; capText = cap;
    const only = new Set(); if (I) { only.add(I.u.id); if (I.u.target && I.u.target.state !== 'destroyed') only.add(I.u.target.id); }
    view.labels?.(true, { only, name: (u) => unitName(u).replace(/^the /, '').replace(' Infantry Division', ' Inf. Div.').replace(' Armoured Brigade', ' Armd. Bde.').replace(' Reserve Division', ' Res. Div.') + ' \u00b7 ' + sim.names[u.side] });
    const realWar = o.real ? !!o.real() : true;
    bug.innerHTML = (realWar ? '<span style="color:#ff5a4a">\u25cf</span> <b>LIVE \u00b7 WAR</b>' : '<span style="color:#7fb4ff">\u25cb</span> <b>EXERCISE</b> <span style="opacity:.8;font-size:11px">blank rounds</span>') + '<div style="opacity:.85;font-size:' + (narrow() ? 11 : 12) + 'px">' + esc(cap) + '</div>';
    return true;
  }
  function nextShot(sim) {
    if (shotN === 0 || shotN % 7 === 0) return cut(sim, { kind: 'wide' });
    let best = null, bh = 0.5;
    for (const u of sim.units) { const h = heat(sim, u); if (h > bh) { bh = h; best = u; } }
    if (!best) return cut(sim, { kind: 'wide' });
    const fast = pace() > 1;
    const menu = { inf: fast ? ['front'] : ['front', 'line', 'soldier', 'front'], arm: fast ? ['front', 'tank'] : ['tank', 'front'], art: ['battery', 'impact'], air: ['air'] }[best.t] || ['front'];
    let kind = menu[shotN % menu.length]; if (best.id === subject && kind === lastKind) kind = menu[(shotN + 1) % menu.length];
    if (best.state === 'routing') kind = 'rout';
    return cut(sim, { id: best.id, kind });
  }
  function setOn(v) {
    on = !!v; backBtn.style.display = on ? 'none' : 'block';
    if (on) { shotT = 99; } else { view.freeCam?.(); view.labels?.(true, null); }
    o.onMode?.(on);
  }

  function update(dtR) {
    const sim = getSim(); if (!sim || sim.kind !== 'army') return;
    if (sim !== sim0) reset(sim);
    o.dtR = dtR;
    watch(sim);
    // the calls, one at a time, long enough to read
    showT += dtR; quietT += dtR;
    const need = showing ? clamp(showing.text.length / 16, 4.2, 10) : 0;
    if ((!showing || showT > need) && queue.length) { showLine(queue.shift()); quietT = 0; }
    else if (showing && showT > need + 3.5) { lower.style.opacity = '0'; if (showT > need + 4) showing = null; }
    // the scoreboard
    drawBoard(sim);
    // the director (who holds the shot while the battle is paused)
    if (on && (o.playing ? o.playing() : true)) {
      shotT += dtR;
      if (evShot && shotT > 2.6 && (evShot.pri >= 3 || shotT > hold * 0.6)) { const s = evShot; evShot = null; if (!cut(sim, s)) nextShot(sim); }
      else if (shotT > hold) nextShot(sim);
    }
    bug.style.display = on ? 'block' : 'none';
  }
  let boardKey = '';
  function drawBoard(sim) {
    const st = [0, 1].map((s) => { const L = sim.units.filter((u) => u.side === s); const m = L.reduce((a, u) => a + u.men, 0), M = L.reduce((a, u) => a + u.maxMen, 0); return { pct: Math.round(100 * m / Math.max(1, M)), units: L.filter((u) => u.state !== 'destroyed' && u.state !== 'routing').length }; });
    const wt = sim.t * WORLD_PER_SIM, hh = Math.floor(wt / 3600), mm = Math.floor(wt / 60) % 60, ss = Math.floor(wt) % 60;
    const clock = (hh ? hh + ':' + String(mm).padStart(2, '0') : String(mm)) + ':' + String(ss).padStart(2, '0');
    const key = [st[0].pct, st[1].pct, Math.round(sim.side[0].cas), Math.round(sim.side[1].cas), clock, Math.round(sim.side[0].morale), Math.round(sim.side[1].morale), Math.round(sim.side[0].supply), Math.round(sim.side[1].supply), held.join(','), sim.over, narrow(), pace()].join('|');
    if (key === boardKey) return; boardKey = key;
    const small = narrow();
    const short = (n) => (small ? n.replace(/^The (Crown|Kingdom|Republic|Commonwealth|Federation|Empire|Realm|Dominion|Union|League) of /i, '').replace(/^The /, '') : n);
    const sideHTML = (s) => {
      const S = sim.side[s];
      const bar = '<div style="height:3px;background:rgba(255,255,255,.12);border-radius:2px;margin-top:3px;overflow:hidden"><div style="height:100%;width:' + st[s].pct + '%;background:' + COL[s] + '"></div></div>';
      return '<div style="display:flex;flex-direction:column;padding:4px 10px 5px;border-left:5px solid ' + COL[s] + ';' + (s ? 'border-top:1px solid rgba(255,255,255,.08)' : '') + '">' +
        '<div style="display:flex;gap:10px;align-items:baseline;white-space:nowrap"><span style="font:700 ' + (small ? 12.5 : 14) + 'px Georgia,serif;letter-spacing:.3px;flex:1">' + esc(short(sim.names[s])) + '</span><span style="font:700 ' + (small ? 12.5 : 14) + 'px Georgia,serif">' + st[s].pct + '%</span></div>' + bar +
        '<div style="font-size:' + (small ? 10 : 11) + 'px;opacity:.82;white-space:nowrap;margin-top:2px">lost ' + fmt(S.cas) + (small ? '' : ' \u00b7 morale ' + Math.round(S.morale) + ' \u00b7 supply ' + Math.round(S.supply)) + '</div></div>';
    };
    A.innerHTML = sideHTML(0); B.innerHTML = sideHTML(1);
    const pc = pace(), paceT = pc === 0.25 ? '\u00bc' : pc === 0.5 ? '\u00bd' : '\u00d7' + pc;
    mid.innerHTML = '<div style="font:700 ' + (small ? 15 : 18) + 'px Georgia,serif;letter-spacing:1px">' + clock + '</div><div style="font-size:10px;letter-spacing:1px;opacity:.8">' + (sim.over ? 'FINAL' : (pc <= 0.25 ? 'LIVE' : 'LIVE \u00b7 ' + paceT)) + '</div>';
    objRow.innerHTML = objs.map((ob, i) => { const h = held[i]; const bg = h === 0 ? COL[0] : h === 1 ? COL[1] : h === 2 ? 'linear-gradient(90deg,' + COL[0] + ' 50%,' + COL[1] + ' 50%)' : 'rgba(120,120,120,.5)'; return '<span style="padding:1px 7px;border-radius:9px;font-size:' + (small ? 9.5 : 10.5) + 'px;background:' + bg + ';color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.6);box-shadow:0 1px 3px rgba(0,0,0,.4)">' + esc(ob.short) + '</span>'; }).join('');
  }
  function dispose() { root.remove(); }
  return { update, dispose, setOn, free: () => setOn(false), cut: (kind, id) => { const sim = getSim(); if (sim) cut(sim, { kind, id }); }, get on() { return on; }, get caption() { return capText; }, get line() { return showing?.text || ''; }, get booth() { return [caller?.name, analyst?.name]; } };
}
