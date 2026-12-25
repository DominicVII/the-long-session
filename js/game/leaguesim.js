// Live match simulation for the four field sports you can attend: football, baseball, basketball and hockey.
// Pure data, no rendering and no saved state. A match is a seeded stream of short plays; the same key always plays the
// same match, so the stadium board, the seat HUD and the television channel agree. Time only runs forward.
// Every point, run and goal is added by the play that makes it, at the moment that play ends on the field, and the box
// score is written by the same play, so the board never runs ahead of the action.
// Field space: x from -15.5 to 15.5, z from -9.4 to 9.4, side 0 attacks +x.
import { rng } from '../util.js';
import { athlete, gauss, coaches, PLAN } from './leaguemind.js';

export const FIELD = { x: 15.5, z: 9.4 };
export const SPORTS = {
  football: { name: 'Football', periods: 4, clock: 120, real: 120, word: 'Quarter' },
  baseball: { name: 'Baseball', periods: 9, clock: 0, real: 0, word: 'Inning' },
  basketball: { name: 'Basketball', periods: 4, clock: 120, real: 120, word: 'Quarter' },
  hockey: { name: 'Hockey', periods: 3, clock: 180, real: 180, word: 'Period' },
};
export const ORDER = ['football', 'baseball', 'basketball', 'hockey'];
export const SIDE = { football: 11, baseball: 9, basketball: 5, hockey: 6 };
export const POSITIONS = {
  football: ['QB', 'RB', 'WR', 'WR', 'WR', 'TE', 'LT', 'LG', 'C', 'RG', 'RT'],
  baseball: ['P', 'C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF'],
  basketball: ['PG', 'SG', 'SF', 'PF', 'C'],
  hockey: ['G', 'C', 'LW', 'RW', 'LD', 'RD'],
};

const clampX = (v, m = FIELD.x - 0.6) => Math.max(-m, Math.min(m, v));
const clampZ = (v, m = FIELD.z - 0.5) => Math.max(-m, Math.min(m, v));
export const ord = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const held = (i) => ({ p: i });
const last = (M, i) => M.player(i).replace(/^(Cdt\.|Mid\.) /, '').split(' ').slice(-1)[0];
const pick = (M, list) => list[Math.floor(M.r() * list.length)];
const who_ = (M, i) => athlete(M.player(i));
const avg = (M, list, k) => list.reduce((a, i) => a + who_(M, i)[k], 0) / list.length;
// a kick at the posts: the error in the kicker's line grows with the distance, and the leg has a limit
const kickAt = (M, i, yards) => { const a = who_(M, i), miss = gauss(M.r) * 0.047 * (1.45 - 0.9 * a.acc) * yards, reach = 42 + a.pow * 24 + gauss(M.r) * 4; return { good: Math.abs(miss) < 3.08 && yards < reach, miss }; };
// what a staff has just changed its mind about, for the announcer
const adjust = (M, side, unit) => { const k = M.coach[side][unit].takeNote(); M.plan[side][unit] = PLAN[M.coach[side][unit].last] || M.plan[side][unit]; return k ? 'The ' + M.nick[side] + ' staff adjust: ' + PLAN[k] + '.' : null; };

// ---------------------------------------------------------------- timeouts and mound visits
// Each staff has a real allowance and spends it to stop a run, or late and behind: the players gather, the other side's
// momentum is gone and the calling side starts its thinking again.
export const TIMEOUTS = { football: 3, basketball: 5, hockey: 1, baseball: 2 };
function* breather(M) {
  if (!M.seg || M.over) return;
  if (M.sport === 'football' && M.period >= 3 && !M.secondHalf) { M.secondHalf = true; M.timeouts = [3, 3]; }
  for (const k of [0, 1]) {
    const o = 1 - k, run = M.run[o], behind = M.score[o] - M.score[k], last_ = M.period >= SPORTS[M.sport].periods;
    let why = null;
    if (M.timeouts[k] <= 0) continue;
    if (M.sport === 'football') why = run >= 9 ? 'to stop the bleeding' : (M.period === 2 || last_) && M.clock < 30 && behind > 0 && behind <= 8 && M.late !== k + ':' + M.period ? 'to save the clock' : null;
    else if (M.sport === 'basketball') why = run >= 8 ? 'to break a ' + run + '-0 run' : last_ && M.clock < 20 && behind > 0 && behind <= 6 && M.late !== k + ':' + M.period ? 'to draw up a late play' : null;
    else if (M.sport === 'hockey') why = last_ && behind > 0 && behind <= 2 && (M.clock < 60 || run >= 2) ? 'with the game on the line' : null;
    else why = M.half === o && run >= 3 ? 'to settle the pitcher down' : null;
    if (!why) continue;
    M.timeouts[k]--; M.run[o] = 0; M.late = k + ':' + M.period;
    for (const unit of ['off', 'def']) { const B = M.coach[k][unit]; for (const key of Object.keys(B.v)) B.v[key] *= 0.3; }
    const n = SIDE[M.sport], P = M.seg.pos.map((q) => q.slice()), mound = M.sport === 'baseball';
    if (mound) { for (const [i, dx, dz] of [[1, -0.8, 0], [2, 0, -0.9], [3, 0.8, -0.5], [4, 0.8, 0.5], [5, 0, 0.9]]) P[k * 9 + i] = [DIAMOND.mound[0] + dx, dz]; }
    else for (let i = 0; i < n * 2; i++) { const t = Math.floor(i / n), j = i % n; P[i] = [(t ? 4.2 : -4.2) + (j % 4 - 1.5) * 0.7, (t ? 1 : -1) * (8.3 - Math.floor(j / 4) * 0.7)]; }
    const at_ = mound ? [DIAMOND.mound[0], 1, 0] : [0, 0.2, 0];
    yield { dead: true, d: mound ? 2.6 : 4.5, poss: M.seg.poss, pos: P, a: at_, b: at_, outs: M.seg.outs, line: mound ? 'Mound visit' : 'Timeout', big: mound ? 'MOUND VISIT' : 'TIMEOUT', side: k, cue: 'whistle', timeout: k,
      say: (mound ? 'The ' + M.nick[k] + ' staff walk out to the mound ' : 'Timeout, ' + M.nick[k] + ', ') + why + '. ' + (mound ? '' : M.timeouts[k] + (M.timeouts[k] === 1 ? ' timeout' : ' timeouts') + ' left.') };
    return;
  }
}

// ---------------------------------------------------------------- football: eleven a side, a 24 m field and two end zones
// Offence by index: 0 QB, 1 RB, 2-3 wide receivers, 4 slot, 5 tight end, 6-10 the line (LT LG C RG RT).
// The same eleven play defence: the line rushes, 8/5/1 back the line, 2-3 corner, 0 and 4 are the safeties.
export const GOAL_X = 12;
function* football(M) {
  const r = M.r, GOAL = GOAL_X, YD = GOAL * 2 / 100, n = 11;
  let off = r() < 0.5 ? 0 : 1, los = 0, down = 1, togo = 10;
  const dir = () => (off ? -1 : 1);
  const at = (side, i) => side * n + i, L = (side, i) => last(M, at(side, i));
  const yardsOwn = (x) => { const y = Math.round((x * dir() + GOAL) / YD); return y <= 50 ? 'own ' + y : M.short[1 - off] + ' ' + (100 - y); };
  const sit = () => ord(down) + ' & ' + (GOAL - dir() * los <= togo * YD + 0.01 ? 'Goal' : Math.max(1, Math.round(togo))) + ' \u00b7 ' + M.short[off] + ' ball, ' + yardsOwn(los);
  const O = { 0: [-2.7, 0], 1: [-3.0, 1.15], 2: [-0.35, -7.9], 3: [-0.35, 7.9], 4: [-0.9, -5.0], 5: [-0.4, 2.55], 6: [-0.4, -1.65], 7: [-0.4, -0.82], 8: [-0.35, 0], 9: [-0.4, 0.82], 10: [-0.4, 1.65] };
  const DEF = { 6: [0.5, -1.75], 7: [0.5, -0.6], 9: [0.5, 0.6], 10: [0.5, 1.95], 8: [2.4, -2.6], 5: [2.3, 0.1], 1: [2.4, 2.8], 2: [1.3, -7.7], 3: [1.3, 7.7], 4: [5.6, -3.6], 0: [5.8, 3.6] };
  const form = (ball = los) => {
    const P = [], d = dir();
    for (let i = 0; i < n; i++) { P[at(off, i)] = [clampX(ball + d * O[i][0], 15), O[i][1]]; P[at(1 - off, i)] = [clampX(ball + d * DEF[i][0], 15), DEF[i][1]]; }
    return P;
  };
  const copy = (P) => P.map((p) => p.slice());
  const spot = () => [los, 0.2, 0];
  const flip = (to) => { off = 1 - off; los = to; down = 1; togo = 10; };
  const team = (k) => M.stats.team[k], add = (i, k, v = 1) => { const p = M.stats.p[i]; p[k] = (p[k] || 0) + v; };
  const kickoff = function* (receiving) {
    const kicking = 1 - receiving; off = receiving; los = -5 * dir(); down = 1; togo = 10;
    const P = []; for (let i = 0; i < n; i++) { P[at(kicking, i)] = [dir() * (i ? 1.2 : 0.6), -8 + i * 1.6]; P[at(receiving, i)] = [-dir() * (i < 6 ? 3.5 : 7), -7.5 + (i < 6 ? i : i - 6) * 2.9]; }
    P[at(receiving, 1)] = [-dir() * 10.5, 0];
    yield { dead: true, d: 2.6, poss: off, pos: P, a: [dir() * 0.2, 0.15, 0], b: [dir() * 0.2, 0.15, 0], line: 'Kickoff', say: M.nick[kicking] + ' tee it up. ' + M.nick[receiving] + ' to receive.', cue: 'whistle' };
    yield { d: 2.2, poss: off, pos: P, a: [dir() * 0.2, 0.15, 0], b: held(at(receiving, 1)), h: 4.5, line: 'Kickoff', cue: 'kick' };
    const R = form(los); R[at(off, 1)] = [los, 0];
    yield { d: 2.4, poss: off, pos: R, a: held(at(off, 1)), b: held(at(off, 1)), line: 'Kickoff return', say: L(off, 1) + ' brings the kick out to the ' + yardsOwn(los) + '!', cue: 'whistle', down: [at(off, 1)] };
  };
  yield* kickoff(off);
  for (;;) {
    yield* breather(M);
    const d = dir(), D = 1 - off, qb = at(off, 0), rb = at(off, 1), shotgun = form();
    const third = down === 3, fourth = down === 4, OC = M.coach[off].off, DC = M.coach[D].def;
    const long = third && togo > 4, short = togo <= 3;
    const plan = OC.choose(r, { inside: long ? 0.3 : short ? 2 : 1, outside: long ? 0.3 : 0.8, short: long ? 1.8 : 1.3, deep: long ? 1 : short ? 0.3 : 0.6 });
    const scheme = DC.choose(r, { base: 2, blitz: (long ? 1.2 : 0.6) + 1.5 * OC.share('deep'), stuff: (short ? 1.4 : 0.4) + 2 * (OC.share('inside') + OC.share('outside')), shell: (long ? 1.2 : 0.4) + 2.5 * OC.share('deep') });
    const passPlay = plan === 'short' || plan === 'deep', note = adjust(M, off, 'off') || adjust(M, D, 'def');
    const call = fourth ? null : note || (passPlay
      ? pick(M, [M.nick[off] + ' line up in shotgun \u2014 ' + L(off, 0) + ' surveys the defense.', L(off, 0) + ' in the gun, ' + L(off, 2) + ' and ' + L(off, 3) + ' split wide.', 'Trips look for the ' + M.nick[off] + '. ' + L(off, 0) + ' barks out the signals.'])
      : pick(M, [M.nick[off] + ' set up in the backfield, ' + L(off, 1) + ' next to ' + L(off, 0) + '.', 'Heavy front for the ' + M.nick[off] + ' \u2014 ' + L(off, 1) + ' ready behind it.', L(D, 8) + ' creeps up to the line as the ' + M.nick[off] + ' set.']));
    yield { dead: true, d: 2.8, poss: off, pos: shotgun, a: spot(), b: spot(), line: sit(), say: call };
    // flags: false start and offsides before the snap, holding and pass interference during the play
    if (!fourth && r() < 0.075) {
      const k = r(), D0 = 1 - off, foul = k < 0.28 ? 'start' : k < 0.5 ? 'offside' : k < 0.82 || !passPlay ? 'hold' : 'pi';
      const by = foul === 'start' ? at(off, pick(M, [6, 7, 9, 10])) : foul === 'offside' ? at(D0, pick(M, [6, 7, 9, 10])) : foul === 'hold' ? at(off, pick(M, [6, 7, 9, 10, 5])) : at(D0, pick(M, [2, 3]));
      const against = Math.floor(by / n), room = (GOAL - d * los) / YD, back = (d * los + GOAL) / YD;
      let yds = foul === 'start' || foul === 'offside' ? 5 : foul === 'hold' ? 10 : 15;
      yds = Math.min(yds, Math.max(1, Math.floor((against === off ? back : room) / 2)));
      const F = copy(shotgun);
      if (foul === 'offside') F[by] = [los - d * 0.35, F[by][1]]; else if (foul === 'start') F[by] = [los - d * 0.1, F[by][1]];
      else if (foul === 'hold') { F[by] = [clampX(los - d * 1.2, 15), F[by][1] * 1.1]; F[qb] = [clampX(los - d * 3.8, 15), 0]; } else { F[by] = [los + d * 4, F[by][1] * 0.8]; F[at(off, by % n)] = [los + d * 3.7, F[at(off, by % n)][1] * 0.8]; }
      for (const p of F) p[0] = clampX(p[0], 15);
      const flag = [clampX(F[by][0], 14), F[by][1]];
      if (foul === 'hold' || foul === 'pi') yield { d: 1.3, poss: off, pos: F, a: held(qb), b: held(qb), line: sit() };
      const words = { start: 'False start', offside: 'Offsides', hold: 'Holding', pi: 'Pass interference' }[foul];
      yield { dead: true, d: 2.0, poss: off, pos: F, a: spot(), b: spot(), line: 'Flag on the play', flag, say: 'FLAG ON THE PLAY! ' + words + ' on ' + L(against, by % n) + ' of the ' + M.nick[against] + '.', big: 'FLAG ON THE PLAY', side: 1 - against, cue: 'whistle' };
      const move = against === off ? -yds : yds, auto = foul === 'pi' || (against !== off && togo <= yds + 0.01);
      los += d * move * YD; if (auto) { down = 1; togo = 10; } else togo -= move;
      yield { d: 2.4, poss: off, pos: form(), a: spot(), b: spot(), line: sit(), flag, say: words + ' \u2014 ' + yds + ' yards' + (auto ? ', automatic first down ' + M.nick[off] + '.' : ', we replay the down.'), cue: 'whistle', stat: () => { const t = team(against); t.pen++; t.penYds += yds; add(by, 'pen'); if (auto) team(off).first++; } };
      continue;
    }
    if (fourth) {
      const dist = (GOAL - d * los) / YD;
      if (dist <= 33) {
        const kicker = at(off, 4), scorer = off, yards = Math.round(dist + 17), kick = kickAt(M, kicker, yards), good = kick.good;
        yield { d: 0.6, poss: off, pos: shotgun, a: spot(), b: held(qb), line: sit() };
        yield { d: 1.8, poss: off, pos: shotgun, a: [los - d * 1.6, 0.2, 0], b: [d * 15.2, good ? 2.6 : 1.4, good ? 0 : (kick.miss < 0 ? -3.4 : 3.4)], h: 3.6, line: sit(), add: good ? [scorer, 3] : null, stat: () => { add(kicker, 'fga'); if (good) add(kicker, 'fgm'); }, big: good ? 'FIELD GOAL!' : 'NO GOOD', side: good ? scorer : D, say: good ? L(off, 4) + ' drills the ' + yards + '-yard field goal! Right down the middle!' : L(off, 4) + ' pushes the ' + yards + '-yarder wide! What a let-off for the ' + M.nick[D] + '!', cue: good ? 'score' : 'miss', cheer: good ? scorer : D };
        if (good) yield* kickoff(D); else flip(los);
      } else {
        const pu = who_(M, at(off, 4)), kickYd = 34 + pu.pow * 18 + gauss(r) * 4, hang = 3.4 + pu.pow * 1.4 + gauss(r) * 0.25;
        const to = clampX(los + d * kickYd * YD, GOAL - 1.5), P = copy(shotgun); P[at(D, 0)] = [to, 0];
        yield { d: 2.6, poss: off, pos: P, a: [los - d * 2.5, 0.9, 0], b: held(at(D, 0)), h: 4.8, line: sit(), say: L(off, 4) + ' booms the punt, ' + Math.round(kickYd) + ' yards and ' + hang.toFixed(1) + ' seconds of hang time.', cue: 'kick' };
        // the returner reads it: the coverage is on him under a high short kick, or he is deep in his own end -> fair catch;
        // otherwise he brings it back, by his speed against the coverage's
        const R_ = who_(M, at(D, 0)), cover = avg(M, [2, 3, 5, 8].map((i) => at(off, i)), "spd"), ownEnd = (GOAL - d * to) / YD;
        const arrive = kickYd / (8.5 + cover * 3.5), cushion = hang - arrive;
        if (ownEnd < 10 || cushion < -0.35 + (1 - R_.iq) * 0.3) {
          yield { d: 1.4, poss: off, pos: P, a: held(at(D, 0)), b: held(at(D, 0)), line: sit(), say: L(D, 0) + ' waves for the fair catch' + (ownEnd < 10 ? ' deep in his own end.' : ' with the coverage closing.'), cue: 'whistle' };
          flip(to);
        } else {
          let ry = Math.max(0, 4 + cushion * 6 + (R_.spd - cover) * 14 + gauss(r) * 4);
          if (gauss(r) * 0.3 + R_.spd > cover + 0.45) ry += 15 + Math.abs(gauss(r)) * 25;   // he finds the seam
          ry = Math.min(ry, 99 - ownEnd);   // no further than the far goal line
          const end = clampX(to - d * ry * YD, GOAL - 1), Q = copy(P); Q[at(D, 0)] = [end, 0];
          yield { d: 2.4, poss: D, pos: Q, a: held(at(D, 0)), b: held(at(D, 0)), line: 'Punt return', say: L(D, 0) + ' takes it and returns ' + Math.round(ry) + ' yards' + (ry >= 20 ? ' \u2014 a big return!' : '.'), cue: 'whistle', down: [at(D, 0)] };
          flip(end);
        }
      }
      continue;
    }
    const start = los, room = (GOAL - d * los) / YD;
    const COVER = { 2: 2, 3: 3, 4: 8, 5: 5, 1: 1 }, line = [6, 7, 8, 9, 10];
    const push = avg(M, line.map((i) => at(off, i)), 'pow') - avg(M, [6, 7, 9, 10].map((i) => at(D, i)), 'pow');
    let gain, outcome, wr = 2, air = 0, runLane = 0, tackler = 8;
    const Q = who_(M, qb);
    if (passPlay) {
      // every receiver runs a route; the gap to the man covering him comes from their legs, their craft and the coverage
      let best = -1e9, sep = 0, depth = 0;
      for (const i of [2, 3, 4, 5, 1]) {
        const R = who_(M, at(off, i)), C = who_(M, at(D, COVER[i]));
        const yd = Math.max(1, (plan === 'deep' && i !== 1 ? 17 : i === 1 ? 2.5 : 6) + gauss(r) * (plan === 'deep' ? 6 : 2.5));
        const gap = 1.5 + (R.spd - C.spd) * Math.min(yd, 25) * 0.14 + (R.iq - C.def) * 2 + gauss(r) * 1.1 + (scheme === 'shell' ? (plan === 'deep' ? -1.3 : 0.9) : scheme === 'blitz' ? 0.6 : scheme === 'stuff' ? (plan === 'deep' ? 0.7 : 0.2) : 0);
        const look = gap + gauss(r) * (1.3 - Q.iq) + (plan === 'deep' ? yd * 0.05 : i === 1 ? -0.8 : 0);
        if (look > best) { best = look; wr = i; sep = gap; depth = yd; }
      }
      const R = who_(M, at(off, wr)), C = who_(M, at(D, COVER[wr]));
      // the pocket against the rush: who arrives first, the rusher or the throw
      const pocket = 2.9 + push * 2.2 + gauss(r) * 0.65 - (scheme === 'blitz' ? 0.8 : 0), need = 1.6 + depth * 0.05 + (1 - Q.iq) * 0.5;
      const late = need - pocket, rusher = avg(M, [6, 7, 9, 10].map((i) => at(D, i)), 'spd');
      if (late > 0.25 && gauss(r) * 0.3 + rusher > Q.spd - 0.2) { outcome = 'sack'; gain = -Math.max(2, Math.min(11, Math.round(2 + late * 3 + gauss(r) * 2))); tackler = pick(M, [6, 7, 9, 10]); }
      else {
        const err = Math.abs(gauss(r)) * (0.45 + depth * 0.075) * (1.45 - 0.9 * Q.acc) * (late > 0 ? 1.5 : 1);
        const window = 0.42 + R.hands * 1, contest = sep - err * 0.35 + gauss(r) * 0.5;
        if (contest < 0.7 && gauss(r) * 0.35 + C.def > R.hands + 0.22) { outcome = 'int'; gain = 0; }
        else if (err > window || contest < 0.55) { outcome = 'inc'; gain = 0; }
        else {
          outcome = 'catch';
          let after = Math.max(0, gauss(r) * 2.5 + (sep - 0.8) * 1.6 + (R.spd - C.spd) * 7);
          if (gauss(r) * 0.3 + R.pow + R.spd * 0.3 > C.def + 0.75) after += 6 + Math.abs(gauss(r)) * 12;   // he breaks the tackle
          gain = Math.round(depth + after);
        }
        air = depth;
      }
    } else {
      const B_ = who_(M, rb), side = r() < 0.5 ? -1 : 1;
      runLane = plan === 'outside' ? side * (3.6 + r() * 1.6) : gauss(r) * 0.8;
      tackler = plan === 'outside' ? (side < 0 ? 2 : 3) : pick(M, [8, 8, 5, 1, 6, 10]);
      const T_ = who_(M, at(D, tackler)), S = who_(M, at(D, 4));
      let y = 1.9 + push * 8 + (plan === 'outside' ? (B_.spd - T_.spd) * 7 : (B_.pow - T_.pow) * 3) + gauss(r) * (plan === 'outside' ? 3.2 : 2) + (scheme === 'stuff' ? (plan === 'inside' ? -2.2 : -1.2) : scheme === 'shell' ? 1.3 : scheme === 'blitz' ? gauss(r) * 3 : 0);
      if (y > 3 && gauss(r) * 0.3 + B_.pow > T_.def + 0.2) y += Math.abs(gauss(r)) * 6;
      if (y > 7 && gauss(r) * 0.25 + B_.spd > S.spd + 0.25) y += 12 + r() * 18;
      gain = Math.round(y);
      outcome = gauss(r) > 2.55 - (T_.pow - B_.hands) * 1.2 ? 'fumble' : 'run';
    }
    if (gain > room) gain = Math.ceil(room);
    const end = clampX(start + d * gain * YD, GOAL + 1.2), scored = d * end >= GOAL - 0.02;
    const rec = at(off, wr), cover = COVER[wr], cb = at(D, cover), tk = at(D, passPlay ? cover : tackler);
    // both staffs take note of how that call turned out
    const pay = outcome === 'int' || outcome === 'fumble' ? -1.5 : (gain - 4) / 9 + (scored ? 0.8 : 0);
    OC.learn(plan, pay); DC.learn(scheme, -pay); OC.seen(plan);
    const snapSay = null, B = copy(shotgun);
    yield { d: 0.45, poss: off, pos: shotgun, a: spot(), b: held(qb), line: sit(), say: snapSay, cue: 'hit0' };
    const engage = (P) => { for (const i of [6, 7, 8, 9, 10]) { P[at(off, i)] = [los - d * 0.55, O[i][1] * 1.05]; } for (const i of [6, 7, 9, 10]) P[at(D, i)] = [los - d * 0.05, DEF[i][1] * 0.95]; };
    const rushIn = (P, x, z, who) => who.forEach((i, k) => { P[i] = [clampX(x + d * (0.35 + 0.2 * k), 15), z + (k % 2 ? 0.45 : -0.45)]; });
    let carrier = null, say, big = null, side = off, cue = 'whistle', cheer;
    if (passPlay) {
      engage(B); B[qb] = [clampX(los - d * 3.9, 15), 0];
      const depth = Math.max(0.6, (outcome === 'catch' ? Math.max(1, Math.min(gain, air)) : air) * YD);
      const tz = clampZ(O[wr][1] * (wr === 1 || wr === 5 ? 1.9 : 0.72) + (r() - 0.5) * 2, 8.4), tx = clampX(start + d * depth, GOAL + 1.6);
      B[rec] = [tx, tz]; B[cb] = [clampX(tx + d * (outcome === 'int' ? -0.2 : 0.55), 15), tz + (outcome === 'int' ? 0.2 : 0.5)];
      for (const [i, c] of [[2, 2], [3, 3]]) if (i !== wr) { B[at(off, i)] = [clampX(start + d * 4, 14), O[i][1] * 0.95]; B[at(D, c)] = [clampX(start + d * 4.6, 14), O[i][1] * 0.9]; }
      yield { d: 1.5, poss: off, pos: B, a: held(qb), b: held(qb), line: sit() };
      if (outcome === 'sack') {
        const rusher = at(D, tackler), P = copy(B), qx = clampX(start + d * gain * YD, 15);
        P[qb] = [qx, 0.2]; P[rusher] = [qx + d * 0.35, 0.1];
        yield { d: 1.1, poss: off, pos: P, a: held(qb), b: held(qb), line: sit() };
        say = L(D, rusher % n) + ' breaks through and BURIES ' + L(off, 0) + '! Sack, a loss of ' + -gain + '!'; big = 'SACK!'; side = D; cue = 'hit'; cheer = D;
        yield { d: 1.3, poss: off, pos: P, a: held(qb), b: held(qb), line: sit(), say, big, side, cue, cheer, down: [qb, rusher], stat: () => { add(rusher, 'tkl'); add(rusher, 'sack'); add(qb, 'sacked'); team(off).rush += 0; team(off).pass += gain; team(off).total += gain; if (third) team(off).third++; } };
      } else if (outcome === 'inc') {
        say = pick(M, [L(off, 0) + ' fires for ' + L(off, wr) + ' \u2014 broken up by ' + L(D, cover) + '!', L(off, 0) + ' airs it out to ' + L(off, wr) + '... just off the fingertips! Incomplete.', 'Pressure on ' + L(off, 0) + '! The throw sails past ' + L(off, wr) + '.']);
        yield { d: 1.2, poss: off, pos: B, a: held(qb), b: [tx, 0.15, tz + 0.9], h: 2.4, line: sit(), say, cue: 'miss', stat: () => { add(qb, 'att'); if (third) team(off).third++; } };
      } else if (outcome === 'int') {
        const picker = cb, back = clampX(tx - d * (2 + r() * 4), GOAL - 0.8);
        yield { d: 1.1, poss: off, pos: B, a: held(qb), b: held(picker), h: 2.6, line: sit() };
        const P = copy(B); P[picker] = [back, tz * 0.4]; P[rec] = [back + d * 0.4, tz * 0.4 + 0.4];
        say = 'INTERCEPTED! ' + L(D, picker % n) + ' jumps the route and takes it away from ' + L(off, 0) + '!';
        yield { d: 1.8, poss: off, pos: P, a: held(picker), b: held(picker), line: sit(), say, big: 'INTERCEPTION!', side: D, cue: 'turnover', cheer: D, down: [picker, rec], stat: () => { add(qb, 'att'); add(qb, 'ic'); add(picker, 'int'); team(off).to++; if (third) team(off).third++; } };
        flip(clampX(back, GOAL - 0.8)); continue;
      } else {
        yield { d: 1.1, poss: off, pos: B, a: held(qb), b: held(rec), h: 2.6, line: sit() };
        carrier = rec;
      }
    } else {
      engage(B); B[rb] = [clampX(los - d * 2.2, 15), 0.15];
      yield { d: 0.7, poss: off, pos: B, a: held(qb), b: held(rb), line: sit() };
      carrier = rb;
    }
    if (carrier !== null) {
      const lane = passPlay ? B[rec][1] : runLane, P = copy(B);
      P[carrier] = [scored ? d * (GOAL + 1.4) : end, lane];
      if (!passPlay) for (const i of [7, 9]) P[at(off, i)] = [los + d * Math.max(0.1, gain * YD * 0.4), lane + (i === 7 ? -0.7 : 0.7)];
      rushIn(P, scored ? end - d * 1.6 : end, lane, [tk, at(D, 4), at(D, 0)]);
      yield { d: 1.5 + Math.min(2, Math.abs(end - B[carrier][0]) / 6), poss: off, pos: P, a: held(carrier), b: held(carrier), line: sit() };
      const yds = gain, who = L(off, carrier % n), y = Math.abs(yds) === 1 ? ' yard' : ' yards';
      const stat = () => {
        const t = team(off); t.total += yds;
        if (passPlay) { t.pass += yds; add(qb, 'att'); add(qb, 'comp'); add(qb, 'pyds', yds); add(carrier, 'rec'); add(carrier, 'recyds', yds); if (scored) { add(qb, 'ptd'); add(carrier, 'rectd'); } }
        else { t.rush += yds; add(carrier, 'car'); add(carrier, 'ryds', yds); if (scored) add(carrier, 'rtd'); }
        if (!scored) add(tk, 'tkl');
      };
      if (outcome === 'fumble') {
        const rec2 = at(D, pick(M, [8, 5, 1]));
        const F = copy(P); F[rec2] = [end, lane + 0.3];
        yield { d: 1.4, poss: off, pos: F, a: held(carrier), b: held(rec2), h: 0.7, line: sit(), say: 'FUMBLE! ' + L(D, tk % n) + ' punches it loose and ' + L(D, rec2 % n) + ' falls on it!', big: 'TURNOVER!', side: D, cue: 'turnover', cheer: D, down: [carrier, rec2], stat: () => { stat(); add(tk, 'ff'); team(off).to++; if (third) team(off).third++; } };
        flip(clampX(end, GOAL - 0.8)); continue;
      }
      if (scored) {
        const scorer = off;
        yield { dead: true, d: 1.6, poss: off, pos: P, a: held(carrier), b: held(carrier), line: sit(), add: [scorer, 6], big: 'TOUCHDOWN!', side: scorer, cheer: scorer, cue: 'score',
          say: passPlay ? 'TOUCHDOWN ' + M.name[scorer].toUpperCase() + '! ' + L(off, 0) + ' finds ' + who + ' for ' + yds + y + ' \u2014 unbelievable!' : 'TOUCHDOWN ' + M.name[scorer].toUpperCase() + '! ' + who + ' powers in from ' + yds + y + ' out!',
          stat: () => { stat(); team(off).first++; if (third) { team(off).third++; team(off).thirdMade++; } } };
        const behind = M.score[D] - M.score[scorer], two = M.period >= 4 && (behind === 2 || behind === -1 || behind === 5);
        const good = two ? gauss(r) * 0.3 + avg(M, line.map((i) => at(off, i)), 'pow') - avg(M, [6, 7, 9, 10].map((i) => at(D, i)), 'pow') > 0.02 : kickAt(M, at(off, 4), 33).good, K = form(d * (GOAL - 1.2));
        yield { dead: true, d: 2.6, poss: off, pos: K, a: [d * (GOAL - 1.4), 0.2, 0], b: [d * (GOAL - 1.4), 0.2, 0], line: two ? 'Two-point try' : 'Extra point', cheer: scorer };
        yield { dead: true, d: 1.5, poss: off, pos: K, a: [d * (GOAL - 2.6), 0.2, 0], b: two ? [d * (GOAL + (good ? 1 : -0.6)), 0.6, 1.5] : [d * 15.2, good ? 2.5 : 1.2, good ? 0 : 3.2], h: two ? 1.6 : 2.8, line: two ? 'Two-point try' : 'Extra point', add: good ? [scorer, two ? 2 : 1] : null, say: two ? (good ? 'They go for two \u2014 and they GET it!' : 'The two-point try is stuffed!') : (good ? 'The extra point is good.' : 'The extra point hooks wide!'), cue: good ? 'score' : 'miss' };
        yield* kickoff(D); continue;
      }
      if (d * end <= -GOAL) {
        yield { d: 2, poss: off, pos: P, a: held(carrier), b: held(carrier), add: [D, 2], big: 'SAFETY!', side: D, cheer: D, say: 'SAFETY! ' + L(D, tk % n) + ' drags ' + who + ' down in his own end zone \u2014 two points ' + M.nick[D] + '!', cue: 'score', down: [carrier, tk], stat };
        yield* kickoff(D); continue;
      }
      los = end; togo -= yds;
      const made = togo <= 0.001, dn = down;
      if (made) { down = 1; togo = 10; } else down++;
      const tail = made ? ' First down!' : dn === 3 ? ' Short of the marker.' : '';
      if (passPlay) say = yds >= 18 ? pick(M, [L(off, 0) + ' goes DEEP \u2014 ' + who + ' hauls it in for ' + yds + '!', 'What a strike! ' + L(off, 0) + ' to ' + who + ', ' + yds + ' yards downfield!']) : L(off, 0) + ' hits ' + who + ' for ' + yds + y + '.';
      else say = yds >= 12 ? who + ' bursts through the hole and rumbles for ' + yds + '!' : yds > 0 ? who + ' grinds out ' + yds + y + ' before ' + L(D, tk % n) + ' wraps him up.' : who + ' is STUFFED by ' + L(D, tk % n) + (yds < 0 ? ' for a loss of ' + -yds + '!' : ' at the line!');
      yield { d: 1.5, poss: off, pos: P, a: held(carrier), b: held(carrier), line: sit(), say: say + tail, cue: yds <= 0 ? 'hit' : made ? 'first' : 'whistle', big: made ? 'FIRST DOWN!' : yds >= 18 ? 'BIG GAIN!' : yds < 0 ? 'STUFFED!' : null, side: made || yds > 0 ? off : D, cheer: made || yds >= 12 ? off : yds < 0 ? D : undefined, down: [carrier, tk],
        stat: () => { stat(); if (made) team(off).first++; if (third) { team(off).third++; if (made) team(off).thirdMade++; } } };
    } else { down++; }
    if (down > 4) {
      yield { dead: true, d: 2, poss: off, pos: form(), a: spot(), b: spot(), line: 'Turnover on downs', say: M.nick[D] + ' take over on downs!', cue: 'turnover', big: 'TURNOVER ON DOWNS', side: D, cheer: D }; flip(los);
    }
  }
}

// ---------------------------------------------------------------- basketball: five a side, hoops at x = +-13.8
export const HOOP = 13.8;
function* basketball(M) {
  const r = M.r, n = 5;
  let off = r() < 0.5 ? 0 : 1;
  const spots = [[6.2, 0], [9.6, -6.8], [9.6, 6.8], [11.4, -3.1], [12.3, 2.6]];   // point, two wings, forward and centre in the paint
  const at = (s, i) => s * n + i, L = (i) => last(M, i);
  // each defender's cushion comes from the matchup in front of him and the coverage his staff has called
  let scheme = 'man', hot = null, gaps = [];
  const set = (loose) => {
    const d = off ? -1 : 1, P = [];
    for (let i = 0; i < n; i++) {
      const x = d * (spots[i][0] + (r() - 0.5) * loose), z = clampZ(spots[i][1] + (r() - 0.5) * loose * 1.3, 8);
      const O = who_(M, at(off, i)), G_ = who_(M, at(1 - off, i)), inside = i >= 3;
      let gap = 1.25 + (O.spd - G_.def) * 1.5 + (O.iq - G_.iq) * 0.8 + gauss(r) * 0.4;
      if (scheme === 'zone') gap += inside ? -0.45 : 0.5; else if (scheme === 'press') gap -= 0.3; else if (scheme === 'double') gap += at(off, i) === hot ? -0.7 : 0.35;
      gap = Math.max(0.3, Math.min(3, gap)); gaps[i] = gap;
      const hx = d * HOOP - x, hz = -z, len = Math.hypot(hx, hz) || 1;
      P[at(off, i)] = [x, z]; P[at(1 - off, i)] = [x + hx / len * Math.min(gap, len * 0.8), z + hz / len * Math.min(gap, len * 0.8)];
    }
    return P;
  };
  const team = (k) => M.stats.team[k], add = (i, k, v = 1) => { const p = M.stats.p[i]; p[k] = (p[k] || 0) + v; };
  let quarter = 1; const fouls = [0, 0];
  M.fouls = fouls;
  const foulOn = (by, side) => () => { add(by, 'pf'); team(side).pf++; };
  // a trip to the line: shooter at the stripe, the others along the lane; returns the side that has the ball next
  const freeThrows = function* (shooter, shots, d) {
    const o = Math.floor(shooter / n), D = 1 - o, F = [];
    const lane = [[at(D, 4), 1.5, -2.9], [at(D, 3), 1.5, 2.9], [at(o, 4), 2.6, -2.9], [at(o, 3), 2.6, 2.9], [at(D, 2), 3.7, -2.9]];
    for (let i = 0; i < n * 2; i++) F[i] = [d * (HOOP - 7.6 - (i % 3) * 0.7), -6 + i * 1.35];
    for (const [i, x, z] of lane) F[i] = [d * (HOOP - x), z];
    F[shooter] = [d * (HOOP - 4.6), 0];
    let made = false;
    for (let s = 1; s <= shots; s++) {
      yield { dead: true, d: s === 1 ? 2.6 : 1.5, poss: o, pos: F, a: held(shooter), b: held(shooter), dribble: true, line: L(shooter) + ' at the line \u00b7 free throw ' + s + ' of ' + shots };
      const T_ = who_(M, shooter), spread = 0.071 * (1.45 - 0.9 * T_.acc), off_ = Math.hypot(gauss(r), gauss(r)) * spread; made = off_ < 0.12; const ft = made;
      yield { dead: true, d: 1.0, poss: o, pos: F, a: held(shooter), b: [d * (HOOP - 0.15), 3.02, ft ? 0 : 0.28], h: 1.6, shoot: shooter, line: 'Free throw ' + s + ' of ' + shots, add: ft ? [o, 1] : null, say: L(shooter) + (ft ? ' sinks free throw ' : ' misses free throw ') + s + ' of ' + shots + '.', cue: ft ? 'bucket' : 'rim', stat: () => { add(shooter, 'fta'); team(o).fta++; if (ft) { add(shooter, 'ftm'); team(o).ftm++; add(shooter, 'pts'); } } };
    }
    if (!made) { const reb = at(D, 3 + Math.floor(r() * 2)), R = F.map((p) => p.slice()); R[reb] = [d * (HOOP - 1.4), 0.6]; yield { d: 0.9, poss: o, pos: R, a: [d * (HOOP - 0.15), 3.02, 0], b: held(reb), h: 0.8, say: L(reb) + ' pulls down the rebound.', stat: () => { add(reb, 'reb'); team(D).reb++; } }; }
    return D;
  };
  for (;;) {
    yield* breather(M);
    if (M.period !== quarter) { quarter = M.period; fouls[0] = fouls[1] = 0; }
    const d = off ? -1 : 1, D = 1 - off, rim = [d * (HOOP - 0.15), 3.02, 0];
    let who = at(off, 0), from = null;
    const OC = M.coach[off].off, DC = M.coach[D].def;
    const plan = OC.choose(r, { drive: 1, post: 0.9, three: 1, pickroll: 1.1 });
    let best = 0; for (let i = 0; i < n; i++) { const q = M.stats.p[at(off, i)].pts || 0; if (q > best) { best = q; hot = at(off, i); } }
    scheme = DC.choose(r, { man: 2.4, press: 0.6, zone: 0.6 + 2 * OC.share('drive') + 2 * OC.share('post'), double: best >= 8 ? 1.2 : 0.15 });
    OC.seen(plan);
    const note = adjust(M, off, 'off') || adjust(M, D, 'def');
    yield { d: 2.8, poss: off, pos: set(0.8), a: held(who), b: held(who), dribble: true, line: M.name[off] + ' bring it up', say: note || L(who) + ' brings it up for the ' + M.nick[off] + ' and calls the set.' };
    const passes = 1 + Math.floor(r() * 3);
    for (let k = 0; k < passes; k++) {
      const P = set(1.4), likes = { drive: [0, 1], post: [3, 4], three: [1, 2], pickroll: [0, 4] }[plan];
      let to = who, look = -1e9;
      for (let i = 0; i < n; i++) { if (at(off, i) === who) continue; const q = gaps[i] + (likes.includes(i) ? 0.9 : 0) + who_(M, at(off, i)).acc + gauss(r) * (1.6 - who_(M, who).iq); if (q > look) { look = q; to = at(off, i); } }
      yield { d: 0.6, poss: off, pos: P, a: held(who), b: held(to), h: 0.4, line: M.name[off] + ' swing it' };
      from = who; who = to;
      yield { d: 0.9, poss: off, pos: P, a: held(who), b: held(who), dribble: true, line: M.name[off] + ' work it round' };
      if (r() < 0.05) break;
    }
    const H = who_(M, who), press = scheme === 'press' ? 0.05 : scheme === 'double' && who === hot ? 0.06 : 0;
    if (r() < 0.1 + (avg(M, [0, 1, 2].map((i) => at(D, i)), 'def') - H.hands) * 0.22 + press) {   // a turnover, stolen or thrown away
      const thief = at(D, Math.floor(r() * n)), lost = who, stolen = r() < 0.3 + who_(M, thief).def * 0.7, P = set(1.5); P[thief] = [P[who][0] * 0.8, P[who][1] * 0.7];
      OC.learn(plan, -1); DC.learn(scheme, 0.9);
      yield { d: 0.9, poss: off, pos: P, a: held(lost), b: held(thief), h: 0.3, say: stolen ? L(thief) + ' picks ' + L(lost) + "'s pocket! " + M.nick[D] + ' are off and running!' : 'Bad pass by ' + L(lost) + ' \u2014 right into the hands of ' + L(thief) + '.', cue: 'turnover', big: stolen ? 'STEAL!' : null, side: D, cheer: D, stat: () => { add(lost, 'to'); team(off).to++; if (stolen) { add(thief, 'stl'); team(D).stl++; } } };
      off = D; continue;
    }
    if (r() < 0.08 + press * 0.6) {   // a personal foul away from the shot; in the bonus it goes to the line
      let by = at(D, Math.floor(r() * n)); { const other = at(D, Math.floor(r() * n)); if (who_(M, other).iq < who_(M, by).iq) by = other; }
      const man = who, P = set(1.0); P[by] = [P[man][0] + d * 0.4, P[man][1] + 0.3];
      const count = ++fouls[D], bonus = count >= 5;
      yield { dead: true, d: 1.6, poss: off, pos: P, a: held(man), b: held(man), line: 'Foul \u00b7 ' + M.nick[D] + ' team fouls ' + count, say: 'WHISTLE! Personal foul on ' + L(by) + ', the ' + M.nick[D] + "' " + ord(count) + ' of the quarter.' + (bonus ? ' ' + M.nick[off] + ' are in the bonus \u2014 two shots!' : ''), cue: 'whistle', big: bonus ? 'BONUS!' : 'FOUL', side: off, stat: foulOn(by, D) };
      if (bonus) off = yield* freeThrows(man, 2, d);
      continue;
    }
    const P = set(1.2), shooter = who, passer = from, roll = r();
    const S_ = who_(M, shooter), si = shooter % n, guard = who_(M, at(D, si));
    const drive = roll < (plan === 'drive' ? 0.55 : plan === 'post' && si >= 3 ? 0.7 : plan === 'three' ? 0.1 : 0.27) + (S_.spd - guard.spd) * 0.4 + (scheme === 'zone' ? -0.1 : scheme === 'press' ? 0.12 : 0), dunk = drive && r() < S_.pow * 0.5;
    if (drive) { P[shooter] = [d * (HOOP - 0.9), (r() - 0.5) * 1.6]; P[at(D, si)] = [d * (HOOP - 0.35), P[shooter][1] + 0.5];
      yield { d: 1.0, poss: off, pos: P, a: held(shooter), b: held(shooter), dribble: true, line: L(shooter) + ' drives', say: L(shooter) + ' puts it on the floor and attacks the rim!' }; }
    const dist = Math.hypot(d * HOOP - P[shooter][0], P[shooter][1]), three = !drive && dist > 6.4;
    const open = drive ? 1.2 + (S_.spd - guard.def) * 1.5 - (scheme === 'zone' ? 0.6 : 0) + gauss(r) * 0.4 : gaps[si];
    const fouled = r() < (drive ? 0.17 : three ? 0.03 : 0.06) * (1.5 - guard.iq), fouler = at(D, si);
    // the release: the further out, the tighter the defence and the poorer the touch, the wider the ball strays from the rim
    const spread = (drive ? (dunk ? 0.052 : 0.095) : 0.056 + Math.min(dist, 9) * 0.0102) * (1.45 - 0.9 * S_.acc) * (1 + Math.max(0, 1.2 - open) * 0.3 - Math.max(0, open - 1.2) * 0.09) * (fouled ? 1.45 : 1);
    const ex = gauss(r) * spread, ez = gauss(r) * spread;
    const blocked = gauss(r) * 0.45 + (guard.def - S_.pow) > (drive ? 0.55 : 1.25);
    const made = !blocked && Math.hypot(ex, ez) < 0.12, pts = three ? 3 : 2;
    OC.learn(plan, made ? pts / 2 : -0.6); DC.learn(scheme, made ? -pts / 2 : 0.6);
    rim[0] += ex * 1.6; rim[2] += ez * 1.6;
    yield { d: dunk ? 0.55 : 1.1, poss: off, pos: P, a: held(shooter), b: rim, h: dunk ? 0.5 : three ? 2.6 : 1.5, shoot: shooter, line: L(shooter) + (dunk ? ' rises up' : three ? ' from downtown' : drive ? ' to the basket' : ' pulls up') };
    const shot = () => { add(shooter, 'fga'); team(off).fga++; if (three) { add(shooter, 'tpa'); team(off).tpa++; } };
    if (made) {
      const scorer = off, ast = passer !== null && r() < 0.7 ? passer : null, andOne = fouled;
      const call = dunk ? L(shooter) + ' THROWS IT DOWN! What a slam!' : three ? pick(M, ['BANG! ' + L(shooter) + ' buries the three!', L(shooter) + ' from way downtown \u2014 NOTHING BUT NET!']) : drive ? L(shooter) + ' weaves through traffic and lays it in!' : L(shooter) + ' knocks down the jumper.';
      yield { d: 0.9, poss: off, pos: P, a: rim, b: [d * (HOOP - 0.15), 0.15, 0], add: [scorer, pts], say: call + (ast !== null ? ' Dime from ' + L(ast) + '.' : '') + (andOne ? ' And the foul!' : ''), cue: 'bucket', big: dunk ? 'SLAM DUNK!' : three ? 'THREE!' : null, side: scorer, cheer: scorer,
        stat: () => { shot(); add(shooter, 'fgm'); team(off).fgm++; add(shooter, 'pts', pts); if (three) { add(shooter, 'tpm'); team(off).tpm++; } if (ast !== null) { add(ast, 'ast'); team(off).ast++; } } };
      if (andOne) {
        fouls[D]++;
        yield { dead: true, d: 1.4, poss: off, pos: P, a: [d * (HOOP - 0.3), 0.3, 0], b: held(shooter), h: 0.5, say: 'AND ONE! ' + L(fouler) + ' fouled ' + L(shooter) + ' on the way up.', cue: 'whistle', big: 'AND ONE!', side: scorer, stat: foulOn(fouler, D) };
        off = yield* freeThrows(shooter, 1, d); continue;
      }
      off = D; yield { d: 1.1, poss: off, pos: set(2), a: [d * (HOOP - 0.3), 0.3, 0], b: held(at(off, 0)), h: 0.6 };
    } else if (fouled) {
      fouls[D]++;
      yield { dead: true, d: 1.6, poss: off, pos: P, a: rim, b: held(shooter), h: 0.6, say: 'WHISTLE! ' + L(fouler) + ' hacks ' + L(shooter) + ' on the shot \u2014 ' + pts + ' free throws.', cue: 'whistle', big: 'SHOOTING FOUL', side: off, stat: foulOn(fouler, D) };
      off = yield* freeThrows(shooter, pts, d);
    } else {
      // the carom: longer misses come off further, and the board goes to whoever is nearest, strongest and boxed in best
      const land = [d * (HOOP - 1.1 - Math.abs(gauss(r)) * (three ? 1.8 : 1.1)), Math.max(-4, Math.min(4, ez * 14 + gauss(r)))];
      let reb = at(D, 4), top = -1e9;
      for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const a = who_(M, at(s, i)), p = P[at(s, i)]; const q = -Math.hypot(p[0] - land[0], p[1] - land[1]) * 0.45 + (a.pow + a.hands) * 1.3 + (s === D ? 1.25 : 0) + gauss(r) * 0.9; if (q > top) { top = q; reb = at(s, i); } }
      const own = Math.floor(reb / n) === off, blocker = fouler;
      const R = P.map((p) => p.slice()); R[reb] = land;
      yield { d: 1.0, poss: off, pos: R, a: blocked ? [d * (HOOP - 1.1), 2.6, 0] : rim, b: held(reb), h: 0.9, say: (blocked ? L(blocker) + ' SWATS IT AWAY! Get that out of here! ' : three ? L(shooter) + "'s three rims out. " : L(shooter) + ' cannot get it to fall. ') + (own ? 'Offensive' : 'Defensive') + ' rebound, ' + L(reb) + '.', cue: blocked ? 'save' : 'rim', big: blocked ? 'BLOCKED!' : null, side: D, cheer: blocked ? D : undefined,
        stat: () => { shot(); add(reb, 'reb'); team(own ? off : D).reb++; if (blocked) { add(blocker, 'blk'); team(D).blk++; } } };
      if (!own) off = D;
    }
  }
}

// ---------------------------------------------------------------- hockey: five skaters and a goalie a side
export const NET = 13.1;
function* hockey(M) {
  const r = M.r, n = 6;
  let off = r() < 0.5 ? 0 : 1, box = null;   // box: { i, side, until } one skater serving two minutes
  const TWO = 120;   // two minutes of the game clock, second for second
  const free = () => { box = null; M.pp = null; };
  const at = (s, i) => s * n + i, L = (i) => last(M, i);
  const team = (k) => M.stats.team[k], add = (i, k, v = 1) => { const p = M.stats.p[i]; p[k] = (p[k] || 0) + v; };
  // 0 goalie, 1 centre, 2 left wing, 3 right wing, 4 left defence, 5 right defence
  const shape = (px, pz, loose = 1.6) => {
    const P = [];
    for (let s = 0; s < 2; s++) {
      const d = s ? -1 : 1, mine = s === off, deep = d * px > 4;
      P[at(s, 0)] = [-d * (NET - 0.6), Math.max(-0.9, Math.min(0.9, pz * 0.3))];
      const F = mine
        ? (deep ? [[d * 9.6, 0.4], [d * 11.4, -5.6], [d * 11.4, 5.6], [d * 4.9, -4.4], [d * 4.9, 4.4]] : [[px, pz * 0.3], [px + d * 2, -5.6], [px + d * 2, 5.6], [px - d * 3.2, -3], [px - d * 3.2, 3]])
        : [[px - d * 1.3, pz * 0.6], [px - d * 2.2, -3.8], [px - d * 2.2, 3.8], [-d * 9.2, -2.3], [-d * 9.2, 2.3]];
      for (let i = 0; i < 5; i++) P[at(s, i + 1)] = [clampX(F[i][0] + (r() - 0.5) * loose, NET - 1.1), clampZ(F[i][1] + (r() - 0.5) * loose, 8.4)];
    }
    if (box) P[box.i] = [box.side ? 2.2 : -2.2, -9.3];
    return P;
  };
  const skater = (s) => { let i; do i = at(s, 1 + Math.floor(r() * 5)); while (box && i === box.i); return i; };
  const faceoff = function* (x, z, say) {
    const P = shape(x, z, 0.2);
    for (let s = 0; s < 2; s++) { const d = s ? -1 : 1; const F = [[0.6, 0], [0.9, -3], [0.9, 3], [3.6, -2.2], [3.6, 2.2]]; for (let i = 0; i < 5; i++) if (!box || box.i !== at(s, i + 1)) P[at(s, i + 1)] = [x - d * F[i][0], z + F[i][1]]; }
    const win = r() < 0.5 ? 0 : 1, c = at(win, box && box.i === at(win, 1) ? 2 : 1);
    yield { dead: true, d: 2.4, poss: off, pos: P, a: [x, 0.05, z], b: [x, 0.05, z], say, cue: 'whistle', line: 'Face-off' };
    off = win;
    yield { d: 0.7, poss: off, pos: P, a: [x, 0.05, z], b: held(at(win, 4)), say: L(c) + ' wins the draw for the ' + M.nick[win] + '.', stat: () => { team(win).fow++; add(c, 'fow'); } };
    return at(win, 4);
  };
  let who = yield* faceoff(0, 0, 'Centres lean in at centre ice.'), px = -(off ? -1 : 1) * 3, pz = 0, lastPass = [];
  for (;;) {
    yield* breather(M);
    const d = off ? -1 : 1, D = 1 - off;
    if (box && M.live >= box.until) { const back = box.i; free(); yield { d: 1.2, poss: off, pos: shape(px, pz), a: held(who), b: held(who), say: L(back) + ' is out of the box. Full strength again.' }; }
    if (!box && r() < 0.012) {   // a minor: tripping, slashing or hooking
      const side = r() < 0.5 ? off : D, by = at(side, 1 + Math.floor(r() * 5)), pp = 1 - side, what = pick(M, ['tripping', 'slashing', 'hooking']);
      const S = shape(px, pz); S[by] = [clampX(px + 0.5, 11), pz + 0.4];
      yield { dead: true, d: 1.2, poss: off, pos: S, a: held(who), b: held(who), line: 'Penalty', say: 'WHISTLE! ' + L(by) + ' is called for ' + what + '!', cue: 'whistle', big: 'PENALTY: ' + what.toUpperCase(), side: pp };
      box = { i: by, side, until: M.live + TWO };
      const until = box.until;
      yield { dead: true, d: 3.0, poss: off, pos: shape(px, pz), a: [px, 0.05, pz], b: [px, 0.05, pz], line: 'Power play', say: L(by) + ' skates to the penalty box for two minutes. ' + M.nick[pp] + ' go on the power play, five on four!', big: 'POWER PLAY', side: pp, stat: () => { team(pp).ppo++; add(by, 'pim', 2); M.pp = { side: pp, box: by, until }; } };
      off = pp; who = yield* faceoff(clampX(px, 8), pz < 0 ? -4.2 : 4.2, null); lastPass = []; continue;
    }
    px = clampX(px + d * (2 + r() * 4), 10); pz = (r() - 0.5) * 11;
    const OC = M.coach[off].off, DC = M.coach[D].def;
    const plan = OC.choose(r, { rush: 1, cycle: 1.2, point: 0.7 });
    const scheme = DC.choose(r, { forecheck: 1, trap: 0.6 + 2 * OC.share('rush'), collapse: 0.6 + 2 * OC.share('cycle') });
    OC.seen(plan); const note = adjust(M, off, 'off') || adjust(M, D, 'def');
    // the pass goes to whoever the passer reads as most open
    const P = shape(px, pz);
    let to = skater(off), look = -1e9;
    for (let i = 1; i < 6; i++) { const q = at(off, i); if (q === who || (box && box.i === q)) continue; const open = Math.min(...[1, 2, 3, 4, 5].map((j) => Math.hypot(P[q][0] - P[at(D, j)][0], P[q][1] - P[at(D, j)][1]))); const s = open * 0.3 + (i <= 3 ? 0.8 : plan === 'point' ? 1.2 : 0) + who_(M, q).iq + gauss(r) * (1.8 - who_(M, who).iq); if (s > look) { look = s; to = q; } }
    P[to] = [plan === 'point' && to % n >= 4 ? clampX(d * 4.9, 11) : px, pz];
    yield { d: 0.8 + r() * 0.5, poss: off, pos: P, a: held(who), b: held(to), line: M.name[off] + (box && box.side !== off ? ' on the power play' : ' on the attack'), say: note || (r() < 0.45 ? pick(M, [L(who) + ' threads it to ' + L(to) + '!', L(who) + ' finds ' + L(to) + ' with a crisp pass.', L(to) + ' collects at speed for the ' + M.nick[off] + '.']) : null) };
    if (to !== who) { lastPass.unshift(who); lastPass.length = Math.min(2, lastPass.length); }
    who = to;
    yield { d: 0.6 + r() * 0.6, poss: off, pos: P, a: held(who), b: held(who) };
    const checker = skater(D);
    if (gauss(r) * 0.3 + who_(M, checker).pow - who_(M, who).hands > (scheme === 'forecheck' ? 0.36 : scheme === 'trap' && plan === 'rush' ? 0.3 : 0.5)) {   // checked off the puck
      OC.learn(plan, -0.8); DC.learn(scheme, 0.8);
      const take = checker, lost = who, S = shape(px, pz); S[take] = [px, pz]; S[lost] = [px + d * 0.4, pz + 0.4];
      yield { d: 1.0, poss: off, pos: S, a: held(lost), b: held(take), down: [lost], say: 'BIG HIT! ' + L(take) + ' flattens ' + L(lost) + ' and steals the puck!', cue: 'hit', big: 'BIG HIT!', side: D, cheer: D, stat: () => { add(take, 'hit'); team(D).hit++; } };
      who = take; off = D; lastPass = [];
      continue;
    }
    const pp = box && box.side !== off;
    if (d * px > 4 && r() < (pp ? 0.75 : 0.62) + (plan === 'point' ? 0.12 : 0)) {
      const goalie = at(D, 0), scorer = off, shooter = who, a1 = lastPass[0] !== shooter ? lastPass[0] : undefined, a2 = lastPass[1] !== shooter && lastPass[1] !== a1 ? lastPass[1] : undefined;
      // the shot: he picks a corner, the puck flies at the pace of his arm, and the goalie has that long to get there
      const S_ = who_(M, shooter), G_ = who_(M, goalie), sx = P[shooter][0], sz = P[shooter][1];
      const range = Math.max(1.5, Math.hypot(d * NET - sx, sz)), speed = 17 + S_.pow * 16, flight = range / speed;
      const tz = (r() < 0.5 ? -0.62 : 0.62) + gauss(r) * (0.05 + range * 0.052) * (1.45 - 0.9 * S_.acc) * (scheme === 'collapse' ? 1.25 : 1) * (pp ? 0.85 : 1);
      const reach = 0.675 + G_.hands * 0.2 + Math.max(0, flight - (0.3 - G_.reflex * 0.14) + gauss(r) * 0.05) * 1.6;
      const goalZ = sz * 0.06, onNet = Math.abs(tz) < 0.92, goal = onNet && Math.abs(tz - goalZ) > reach, saved = onNet && !goal;
      OC.learn(plan, goal ? 1.5 : saved ? 0.2 : -0.3); DC.learn(scheme, goal ? -1.5 : 0.2);
      px = sx; pz = sz;
      const S = shape(px, pz); S[shooter] = [px, pz]; S[goalie] = [d * (NET - 0.65), tz * 0.6];
      yield { d: 0.5, poss: off, pos: S, a: held(shooter), b: goal ? [d * (NET + 0.45), 0.25, tz] : saved ? held(goalie) : [d * 15.2, 0.3, tz * 2.4], h: 0.3, shoot: shooter, line: L(shooter) + ' shoots' };
      if (goal) {
        const onIce = [1, 2, 3, 4, 5].map((i) => at(off, i)), onD = [1, 2, 3, 4, 5].map((i) => at(D, i)).filter((i) => !box || box.i !== i);
        yield { dead: true, d: 3.4, poss: off, pos: shape(d * 9, pz, 3), a: [d * (NET + 0.45), 0.05, tz], b: [d * (NET + 0.45), 0.05, tz], add: [scorer, 1], say: 'HE SHOOTS, HE SCORES! ' + L(shooter) + ' lights the lamp for the ' + M.nick[scorer] + '!' + (a1 !== undefined ? ' Set up by ' + L(a1) + '.' : ''), cue: 'goal', big: 'GOAL!', side: scorer, cheer: scorer,
          stat: () => { team(off).sog++; add(shooter, 'sog'); add(shooter, 'g'); for (const a of [a1, a2]) if (a !== undefined) add(a, 'a'); add(goalie, 'sa'); add(goalie, 'ga'); if (pp) { team(off).ppg++; M.pp = null; } else { for (const i of onIce) add(i, 'pm'); for (const i of onD) add(i, 'pm', -1); } } };
        if (pp) free();
        px = 0; pz = 0; who = yield* faceoff(0, 0, 'Back to centre ice.'); px = -(off ? -1 : 1) * 3; lastPass = []; continue;
      }
      if (saved) {
        yield { d: 1.2, poss: off, pos: S, a: held(goalie), b: held(goalie), say: pick(M, ['WHAT A SAVE by ' + L(goalie) + '! He robbed ' + L(shooter) + '!', L(shooter) + ' fires \u2014 ' + L(goalie) + ' snags it with the glove!', 'Kick save! ' + L(goalie) + ' says no to ' + L(shooter) + '!']), cue: 'save', big: 'SAVE!', side: D, cheer: D, stat: () => { team(off).sog++; add(shooter, 'sog'); add(goalie, 'sa'); add(goalie, 'sv'); team(D).saves++; } };
        off = D; who = goalie; px = -d * 9; lastPass = []; continue;
      }
      off = D; who = skater(off); px = d * 9; lastPass = [];
      yield { d: 1.1, poss: off, pos: shape(px, pz), a: [d * 15.2, 0.1, tz * 2.4], b: held(who), say: L(shooter) + ' rips it just wide! Off the boards to ' + L(who) + '.', cue: 'miss' };
    }
  }
}

// ---------------------------------------------------------------- baseball: home plate toward -x, the outfield toward +x
// first base on the batter's right as the stands see it (+z), so runners go round the right way: first, second, third, home
export const DIAMOND = { home: [-12, 0], first: [-5.4, 6.6], second: [1.2, 0], third: [-5.4, -6.6], mound: [-5.4, 0] };
// P, C, 1B, 2B, SS, 3B, LF (third-base side), CF, RF (first-base side)
const FIELDERS = [DIAMOND.mound, [-13.2, 0], [-4.4, 7.3], [-0.6, 3.8], [-0.6, -3.8], [-4.4, -7.3], [8, -6.8], [11.5, 0], [8, 6.8]];
const BOX = [-12.05, 0.9];
const PACE = 0.5;   // seconds are scaled so that nine innings fit a game window on the city's clock
function* baseball(M) {
  const r = M.r, D = DIAMOND, PATH = [D.first, D.second, D.third, D.home], NAMES = ['first', 'second', 'third'];
  const order = [0, 0];
  M.inning = 1; M.half = 0;
  const add = (i, k, v = 1) => { const p = M.stats.p[i]; p[k] = (p[k] || 0) + v; }, team = (k) => M.stats.team[k];
  const inningRuns = (bat, inn, runs) => { const t = team(bat); while (t.line.length < inn) t.line.push(0); t.line[inn - 1] += runs; t.r += runs; };
  for (;;) {
    const bat = M.half, field = 1 - bat, inning = M.inning, pitcher = field * 9;
    let outs = 0;
    const bases = [null, null, null];   // the runner (player index) standing on first, second and third
    const dugout = (i) => [-10.5 + (i % 9) * 0.85, bat ? 9.0 : -9.0];
    const layout = (batter, runners = bases) => {
      const P = [];
      for (let i = 0; i < 9; i++) { P[field * 9 + i] = FIELDERS[i].slice(); P[bat * 9 + i] = dugout(i); }
      if (batter !== null) P[batter] = BOX.slice();
      runners.forEach((who, b) => { if (who !== null) P[who] = PATH[b].slice(); });
      return P;
    };
    const mit = [-12.9, 0.6, 0], hand = held(pitcher);
    const onText = () => { const on = bases.map((x, i) => (x !== null ? NAMES[i] : null)).filter(Boolean); return on.length === 3 ? 'bases loaded' : on.length ? 'on ' + on.join(' & ') : 'bases empty'; };
    const sit = (balls, strikes) => balls + '-' + strikes + ' count \u00b7 ' + outs + (outs === 1 ? ' out' : ' outs') + ' \u00b7 ' + onText();
    const score = () => M.name[0] + ' ' + M.score[0] + ', ' + M.name[1] + ' ' + M.score[1];
    yield { d: 3, pos: layout(null), a: hand, b: hand, say: (bat ? 'Bottom' : 'Top') + ' of the ' + ord(inning) + '. ' + M.name[bat] + ' to bat. ' + score() + '.', cue: 'organ', line: sit(0, 0), outs, inning, half: bat, stat: () => { inningRuns(bat, inning, 0); } };
    const walkoff = () => inning >= 9 && bat === 1 && M.score[1] > M.score[0];
    while (outs < 3 && !walkoff()) {
      yield* breather(M);
      // the next man in the order who is not already standing on a base
      let slot = order[bat]; while (bases.includes(bat * 9 + (slot % 9))) slot++;
      const batter = bat * 9 + (slot % 9), name = last(M, batter), P = layout(batter);
      order[bat] = slot + 1;
      let balls = 0, strikes = 0, done = false, announced = false;
      while (!done) {
        yield { d: 1.5 * PACE, pos: P, a: hand, b: hand, line: sit(balls, strikes), outs, at: batter,
          say: announced ? null : name + ' steps in, ' + onText() + ', ' + outs + (outs === 1 ? ' out.' : ' outs.') };
        announced = true;
        // the pitch: the battery picks it from what this order has been hitting, the hitter guesses from what he has seen
        const PB = M.coach[field].def, P_ = who_(M, pitcher), B_ = who_(M, batter), hot = (M.stats.p[batter].h || 0) >= 2 || (M.stats.p[batter].hr || 0) >= 1;
        const type = PB.choose(r, { fast: strikes === 2 ? 1 : 1.7, break: strikes === 2 ? 1.4 : 0.9, change: 0.6 + PB.share('fast') });
        const guess = r() < B_.iq ? (PB.share('fast') >= Math.max(PB.share('break'), PB.share('change')) ? 'fast' : PB.share('break') >= PB.share('change') ? 'break' : 'change') : 'fast';
        PB.seen(type); M.plan[field].def = (hot ? 'pitching carefully to ' + name + ', ' : '') + (PLAN[PB.last || type]);
        const aim = hot ? 0.95 : balls === 3 ? 0.25 : strikes === 2 ? 0.8 : 0.55, wild = 0.68 * (1.45 - 0.9 * P_.acc) * (type === 'break' ? 1.15 : 1);
        const lx = (r() < 0.5 ? -aim : aim) + gauss(r) * wild, ly = gauss(r) * wild;
        const inZone = Math.abs(lx) < 1 && Math.abs(ly) < 1;
        const swings = r() < (inZone ? 0.62 + (strikes === 2 ? 0.2 : 0) : (0.3 + (strikes === 2 ? 0.1 : 0)) * (1.5 - B_.eye));
        const timing = Math.abs(gauss(r)) * (1.5 - B_.hands * 0.9) * (guess === type ? 0.82 : 1.2) * (inZone ? 1 : 1.5) * (0.85 + (type === 'fast' ? P_.pow : P_.acc) * 0.3);
        // (decided above, shown here: `cut` says the batter goes after this one and `meet` that he gets wood on it, so the
        // stadium starts his swing in time and the pitch ends on the barrel)
        yield { d: 0.6, pos: P, a: hand, b: mit, h: 0.15, line: sit(balls, strikes), outs, swingAt: batter, cut: swings, meet: swings && timing <= 1.3 };
        const pc = () => add(pitcher, 'pc');
        let say = null, cue = 'mitt', big = null, side, cheer;
        if (!swings && !inZone) {
          balls++; PB.learn(type, -0.25);
          if (balls < 4) { say = pick(M, ['Just outside \u2014 ball ' + balls + '.', 'High. Ball ' + balls + '.', 'He lays off. Ball ' + balls + '.']); yield { d: 1.1 * PACE, pos: P, a: mit, b: hand, h: 1, say, line: sit(balls, strikes), outs, stat: pc }; continue; }
          done = true;
          // a walk only forces the runners who have nowhere else to stand
          let scores = null;
          if (bases[0] !== null) { if (bases[1] !== null) { if (bases[2] !== null) scores = bases[2]; bases[2] = bases[1]; } bases[1] = bases[0]; }
          bases[0] = batter;
          const W = layout(null); if (scores !== null) W[scores] = PATH[3].slice();
          yield { d: 1.8, pos: W, a: mit, b: hand, h: 1, line: sit(balls, strikes), outs, add: scores !== null ? [bat, 1] : null, say: scores !== null ? name + ' draws a bases-loaded walk! ' + last(M, scores) + ' strolls home.' : name + ' takes ball four and trots to first.', cue: scores !== null ? 'score' : 'mitt', big: scores !== null ? 'RUN SCORES!' : null, side: bat, cheer: scores !== null ? bat : undefined,
            stat: () => { pc(); add(batter, 'bb'); add(pitcher, 'pbb'); if (scores !== null) { add(batter, 'rbi'); add(scores, 'runs'); add(pitcher, 'pr'); add(pitcher, 'er'); inningRuns(bat, inning, 1); } } };
        } else if (!swings || timing > 1.3) {
          strikes++; PB.learn(type, 0.35);
          const swung = swings;
          if (strikes < 3) { say = swung ? 'Swing and a miss! Strike ' + (strikes === 1 ? 'one.' : 'two.') : pick(M, ['Fastball on the outside corner \u2014 strike ' + (strikes === 1 ? 'one!' : 'two!'), 'Curveball drops in. Strike ' + (strikes === 1 ? 'one.' : 'two.')]); yield { d: 1.1 * PACE, pos: P, a: mit, b: hand, h: 1, say, cue: 'mitt', line: sit(balls, strikes), outs, whiff: swung ? batter : undefined, stat: pc }; continue; }
          done = true; outs++;
          yield { d: 1.8 * PACE, pos: P, a: mit, b: hand, h: 1, line: sit(balls, strikes), outs, say: (swung ? 'STRIKE THREE, swinging! ' : 'STRIKE THREE, caught looking! ') + last(M, pitcher) + ' sits down ' + name + '!', cue: 'out', big: 'STRIKEOUT!', side: field, cheer: field, whiff: swung ? batter : undefined, stat: () => { pc(); add(batter, 'ab'); add(batter, 'so'); add(pitcher, 'pso'); add(pitcher, 'ip'); } };
        } else if (timing > 0.72) {
          if (strikes < 2) strikes++;
          yield { d: 1.0, pos: P, a: mit, b: [-14, 0.3, r() < 0.5 ? -7 : 7], h: 3, cue: 'bat', line: sit(balls, strikes), outs, swing: batter, say: 'Fouled off.', stat: pc };
          yield { d: 0.7 * PACE, pos: P, a: [-14, 0.3, 0], b: hand, h: 1.5, line: sit(balls, strikes), outs }; continue;
        } else {
          done = true;
          // off the bat: speed from the hitter's power and how square he met it, then the arc and the spray
          const square = Math.max(0, 1 - timing / 0.72);
          const speed = 23 + B_.pow * 12 + square * 11 + gauss(r) * 3.5, angle = 10 + gauss(r) * 21 + ly * 6, rad = angle * Math.PI / 180;
          const zz = Math.max(-7.2, Math.min(7.2, gauss(r) * 3.6)), M_PER = 4.33;   // metres to a unit of the ground
          const flies = angle > 9, hang = flies ? 2 * speed * Math.sin(rad) / 9.8 * 0.86 : 0;
          const carry = flies ? Math.max(8, speed * speed * Math.sin(2 * Math.min(rad, 1.45)) / 9.8 * 0.66) : 18 + speed * 0.9;
          const hr = flies && angle < 46 && carry > 93;
          const lx_ = Math.min(14.8, -12 + carry / M_PER), lz_ = zz * Math.min(1, carry / 70);
          // whoever can get there soonest, by his own legs
          let fi = 7, gl = field * 9 + 7, need = 1e9;
          for (const i of [0, 2, 3, 4, 5, 6, 7, 8]) {
            const id = field * 9 + i, F_ = who_(M, id), at_ = FIELDERS[i];
            let t;
            if (flies) t = 0.45 + Math.hypot(at_[0] - lx_, at_[1] - lz_) * M_PER / (5 + F_.spd * 3.4) - hang;
            else { const depth = (at_[0] + 12) * M_PER, side = Math.abs(at_[1] - zz * Math.min(1, depth / 50)) * M_PER; t = 0.3 + side / (4.6 + F_.spd * 3) - depth / (speed * 0.7); if (i >= 6) t += 4; }
            if (t < need) { need = t; fi = i; gl = id; }
          }
          const G_ = who_(M, gl), fname = last(M, gl), pos = ['pitcher', 'catcher', 'first', 'second', 'short', 'third', 'left', 'center', 'right'][fi];
          const caughtIt = !hr && need <= 0;
          let hit = 0;
          if (hr) hit = 4;
          else if (caughtIt) hit = gauss(r) > 2.35 - (1 - G_.hands) * 0.9 ? -1 : 0;
          else if (!flies) hit = fi >= 6 && B_.spd > 0.6 && Math.abs(zz) > 5 ? 2 : 1;
          else hit = carry < 52 ? 1 : carry < 78 + (1 - B_.spd) * 14 ? (gauss(r) * 0.2 + B_.spd > 0.55 ? 2 : 1) : (gauss(r) * 0.15 + B_.spd > 0.68 ? 3 : 2);
          const deep = hr ? 16.5 : !flies && hit > 0 && fi < 6 ? 6 + r() * 3 : caughtIt && !flies ? FIELDERS[fi][0] : lx_;
          const quality = hit > 0 ? 0.3 + hit * 0.3 : -0.3; PB.learn(type, -quality);
          const land = [deep, 0.15, hr ? zz : lz_], F = layout(batter); if (hit < 4) F[gl] = [clampX(deep), clampZ(lz_)];
          yield { d: hit === 4 ? 1.9 : 1.3, pos: F, a: mit, b: land, h: hit === 1 ? 1.2 : hit === 4 ? 6.5 : 4, cue: 'bat', line: name + (hit === 4 ? ' launches one!' : ' puts it in play'), outs, swing: batter, say: hit === 4 ? name + ' CRUSHES IT, deep to ' + pos + '... way back...' : 'Cracked toward ' + pos + '!', stat: pc };
          if (hit === 0 && !flies && fi < 6 && bases[0] !== null && outs < 2 && gauss(r) * 0.3 + G_.hands > who_(M, bases[0]).spd + 0.12) {   // a ground-ball double play
            const lead = bases[0], mid = field * 9 + (zz > 0 ? 3 : 4), first = field * 9 + 2;
            const T = F.map((p) => p.slice()); T[lead] = PATH[1].slice(); T[batter] = PATH[0].slice(); T[mid] = PATH[1].slice(); T[first] = PATH[0].slice();
            outs += 2; bases[0] = null; if (bases[1] !== null && bases[2] === null) { bases[2] = bases[1]; bases[1] = null; T[bases[2]] = PATH[2].slice(); }
            yield { d: 1.3, pos: T, a: held(gl), b: held(mid), h: 0.8, line: 'Turning two', outs };
            yield { d: 1.5, pos: T, a: held(mid), b: held(first), h: 1, line: onText() + ' \u00b7 ' + outs + ' outs', outs, say: 'DOUBLE PLAY! ' + fname + ' to ' + last(M, mid) + ' to ' + last(M, first) + ' \u2014 two down on one swing!', cue: 'out', big: 'DOUBLE PLAY!', side: field, cheer: field, stat: () => { add(batter, 'ab'); add(pitcher, 'ip', 2); } };
          } else if (hit === 0) {
            outs++;
            // a runner on third tags up and scores on a deep fly with fewer than two out
            const sac = outs < 3 && flies && deep > 6 && bases[2] !== null && (carry - 45) / 45 + who_(M, bases[2]).spd - G_.pow + gauss(r) * 0.2 > 0.1 ? bases[2] : null;
            const T = F.map((p) => p.slice()); T[batter] = PATH[0].slice();
            if (sac !== null) { bases[2] = null; T[sac] = PATH[3].slice(); }
            const caught = deep > 4;
            yield { d: 1.6, pos: T, a: held(gl), b: caught ? held(gl) : held(field * 9 + 2), h: 1, line: sit(0, 0), outs, add: sac !== null ? [bat, 1] : null, cue: sac !== null ? 'score' : 'out', cheer: sac !== null ? bat : field, side: sac !== null ? bat : field,
              say: (caught ? fname + ' tracks it down. ' + name + ' is out.' : fname + ' scoops it and fires to first. ' + name + ' is out!') + (sac !== null ? ' ' + last(M, sac) + ' tags and scores!' : ''), big: sac !== null ? 'SAC FLY!' : null,
              stat: () => { if (sac === null) add(batter, 'ab'); add(pitcher, 'ip'); if (sac !== null) { add(batter, 'rbi'); add(sac, 'runs'); add(pitcher, 'pr'); add(pitcher, 'er'); inningRuns(bat, inning, 1); } } };
          } else {
            // the runners, one base at a time, around the bases; a run counts when the man reaches home
            const err = hit === -1, got = err ? 1 : hit;
            const movers = [];
            for (let b = 2; b >= 0; b--) if (bases[b] !== null) movers.push({ who: bases[b], from: b, to: Math.min(3, b + got) });
            movers.push({ who: batter, from: -1, to: Math.min(3, got - 1) });
            let scorers = movers.filter((m) => m.to === 3 && !(m.who === batter && got < 4));
            // a game-ending hit short of a home run counts only the runs that were needed
            if (inning >= 9 && bat === 1 && got < 4) scorers = scorers.slice(0, Math.max(0, M.score[0] - M.score[1] + 1));
            const counted = new Set(scorers.map((m) => m.who)), runs = counted.size, rbi = err ? 0 : runs;
            bases[0] = bases[1] = bases[2] = null;
            for (const m of movers) if (m.to < 3) bases[m.to] = m.who;
            const called = err ? 'E! ' + fname + ' boots it and ' + name + ' is aboard.' : hit === 4 ? (runs === 1 ? 'HOME RUN! A solo shot by ' + name + '!' : runs === 4 ? 'GRAND SLAM!!! ' + name + ' clears the bases \u2014 four runs!' : 'HOME RUN! ' + name + ', a ' + runs + '-run blast!') : name + (hit === 1 ? ' lines a single to ' : hit === 2 ? ' rips a double to ' : ' legs out a triple to ') + pos + '!';
            const steps = got, stat0 = () => { if (err) { team(field).e++; add(batter, 'ab'); return; } add(batter, 'ab'); add(batter, 'h'); add(pitcher, 'ph'); team(bat).h++; if (hit === 4) add(batter, 'hr'); };
            for (let s = 1; s <= steps; s++) {
              const R = layout(null, [null, null, null]); R[gl] = [clampX(hit === 4 ? 13 : deep), clampZ(zz)];
              for (const m of movers) { const b = Math.min(m.to, m.from + s); R[m.who] = PATH[b].slice(); }
              const home = movers.filter((m) => counted.has(m.who) && m.from + s === 3).map((m) => m.who);
              const finalStep = s === steps, homeNames = home.map((i) => last(M, i)).join(' and ');
              yield { d: 1.35, pos: R, a: s === 1 ? land : hand, b: finalStep || s > 1 ? hand : hand, h: s === 1 ? 1.5 : 0, line: onText() + ' \u00b7 ' + outs + (outs === 1 ? ' out' : ' outs'), outs,
                add: home.length ? [bat, home.length] : null, cue: finalStep ? (hit === 4 ? 'goal' : home.length ? 'score' : err ? 'miss' : 'hit') : home.length ? 'score' : null,
                big: finalStep ? (hit === 4 ? (runs === 4 ? 'GRAND SLAM!' : 'HOME RUN!') : runs ? (runs === 1 ? 'RUN SCORES!' : runs + ' RUNS SCORE!') : hit === 3 ? 'TRIPLE!' : hit === 2 ? 'DOUBLE!' : null) : null, side: bat, cheer: finalStep && (runs || hit > 1) ? bat : undefined,
                say: finalStep ? called + (hit !== 4 && runs ? ' ' + runs + (runs > 1 ? ' runs score.' : ' run scores.') : '') : home.length ? homeNames + ' crosses the plate!' : s === 1 ? (err ? fname + ' cannot handle it!' : name + ' is rounding first!') : null,
                stat: () => { if (s === 1) stat0(); if (home.length) { for (const i of home) { add(i, 'runs'); add(pitcher, 'pr'); if (!err) add(pitcher, 'er'); } if (!err) add(batter, 'rbi', home.length); inningRuns(bat, inning, home.length); } } };
            }
            void rbi;
          }
        }
      }
      yield { d: 1.3 * PACE, pos: layout(null), a: hand, b: hand, line: onText() + ' \u00b7 ' + outs + (outs === 1 ? ' out' : ' outs'), outs };
    }
    // end of the half: is the game over?
    const lead = M.score[1] - M.score[0];
    if (inning >= 9 && ((bat === 0 && lead > 0) || (bat === 1 && lead !== 0))) return;
    if (bat === 1) M.inning++;
    M.half = 1 - bat;
  }
}

// baseball is played at a slower, truer pace: every moment of it lasts half as long again
function* slowed(g, k) { let v; for (;;) { const { value, done } = g.next(v); if (done) return value; if (value && value.d) value.d *= k; v = yield value; } }
const GEN = { football, baseball: (M) => slowed(baseball(M), 1.5), basketball, hockey };

const teamStats = (sport) => sport === 'football' ? { total: 0, pass: 0, rush: 0, first: 0, to: 0, top: 0, third: 0, thirdMade: 0, pen: 0, penYds: 0 }
  : sport === 'baseball' ? { r: 0, h: 0, e: 0, line: [] }
    : sport === 'basketball' ? { fgm: 0, fga: 0, tpm: 0, tpa: 0, reb: 0, ast: 0, stl: 0, blk: 0, to: 0, pf: 0, ftm: 0, fta: 0 }
      : { sog: 0, hit: 0, fow: 0, ppg: 0, ppo: 0, saves: 0 };

// a match: M.at(t) walks the stream to t seconds and returns { seg, u, fresh: [events that happened on the way] }
// shirt numbers by position, as the codes keep them: in football a quarterback wears 1-19, a back 20-49, a receiver
// 1-19 or 80-89, a tight end 80-89, a lineman 50-79; in the other sports, a single or low double figure. Each player's
// number comes from their name (the same every game) and no two on a side share one.
const FB_POS = ['QB', 'RB', 'WR', 'WR', 'WR', 'TE', 'OL', 'OL', 'OL', 'OL', 'OL'];
const FB_RANGE = { QB: [[1, 19]], RB: [[20, 49]], WR: [[10, 19], [80, 89]], TE: [[80, 89]], OL: [[50, 79]] };
export function shirtNumber(sport, i, k, name, side = null) {
  // the numbers already worn by the players before this one on the side (pass their names in side to keep them unique)
  const used = new Set(); if (side) for (let j = 0; j < i; j++) used.add(shirtNumber(sport, j, k, side[j], side));
  let h = 7; for (const ch of String(name || i)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const ranges = sport === 'football' ? FB_RANGE[FB_POS[i] || 'OL'] : [[1, 35]];
  const all = ranges.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, j) => a + j));
  for (let t = 0; t < all.length; t++) { const v = all[(h + t) % all.length]; if (!used.has(v)) { used.add(v); return v; } }
  return all[h % all.length];
}

export function createMatch(sport, key, teams, names) {
  const S = SPORTS[sport];
  const M = {
    sport, key, r: rng('match:' + key), name: teams.map((t) => t.name), nick: teams.map((t) => t.nick), short: teams.map((t) => t.short),
    teams, score: [0, 0], period: 1, clock: S.clock, over: false, line: '', say: '', inning: 1, half: 0, outs: 0, t: 0, t0: 0, seg: null, breakNext: false,
    stats: { team: [teamStats(sport), teamStats(sport)], p: Array.from({ length: SIDE[sport] * 2 }, () => ({})) },
    log: [], banner: null, plays: 0, version: 0, timeouts: [TIMEOUTS[sport], TIMEOUTS[sport]], run: [0, 0], coach: coaches(teams.map((t) => t.name)), plan: [{}, {}],
    player(i) { const n = SIDE[sport]; return names[Math.floor(i / n)][i % n]; },
  };
  const gen = GEN[sport](M);
  let inPeriod = 0;
  M.live = 0;
  const finish = () => {
    M.over = true; M.clock = 0;
    const [a, b] = M.score, w = a > b ? 0 : 1;
    return { d: 1e9, pos: M.seg?.pos, a: [0, 0.2, 0], b: [0, 0.2, 0], say: a === b ? 'Full time. It ends level, ' + a + ' all.' : 'FINAL! ' + M.name[w] + ' beat the ' + M.nick[1 - w] + ', ' + Math.max(a, b) + ' to ' + Math.min(a, b) + '!', cue: 'final', cheer: a === b ? undefined : w, side: a === b ? undefined : w, big: 'FINAL', line: 'Final' };
  };
  const apply = (s, ev) => {   // a play's score and box-score entries land when it ends on the field
    if (s.stat) s.stat();
    if (s.add) { M.score[s.add[0]] += s.add[1]; M.run[s.add[0]] += s.add[1]; M.run[1 - s.add[0]] = 0; }
    if (s.say) { M.say = s.say; M.log.unshift(s.say); if (M.log.length > 8) M.log.length = 8; M.plays++; }
    if (s.big) M.banner = { text: s.big, side: s.side, t: M.t0 };
    if (s.stat || s.add || s.say) M.version++;
    if (s.add || s.say || s.cue || s.big) ev.push(s);
  };
  const next = () => {
    if (M.breakNext) {   // the period horn
      M.breakNext = false;
      const done = M.period >= S.periods && (M.score[0] !== M.score[1] || M.period >= S.periods + 2);
      if (done) return finish();
      const ended = M.period; M.period++; M.clock = S.clock; inPeriod = 0;
      const extra = ended >= S.periods;
      return { d: 5, pos: M.seg.pos, a: [0, 0.2, 0], b: [0, 0.2, 0], say: 'End of the ' + ord(ended) + ' ' + S.word.toLowerCase() + '. ' + M.name[0] + ' ' + M.score[0] + ', ' + M.name[1] + ' ' + M.score[1] + (extra ? '. We go to overtime!' : '.'), cue: 'period', line: 'Break' };
    }
    const v = gen.next();
    return v.done ? finish() : v.value;
  };
  M.at = (t) => {
    const ev = [];
    if (!M.seg) { M.seg = next(); if (M.seg.line) M.line = M.seg.line; }
    let guard = 0;
    while (t >= M.t0 + M.seg.d && guard++ < 6000) {
      const s = M.seg;
      M.t0 += s.d; apply(s, ev);
      if (S.clock && !M.over && s.cue !== 'period') {
        const step = s.dead ? 0 : Math.min(s.d, Math.max(0, S.clock - inPeriod));
        if (sport === 'football' && s.poss !== undefined) M.stats.team[s.poss].top += step;
        inPeriod += step; M.live += step; M.clock = Math.max(0, S.clock - inPeriod);
        if (inPeriod >= S.clock) { M.breakNext = true; }
      }
      M.prev = s; M.seg = next();
      if (M.seg.line) M.line = M.seg.line;
      if (M.seg.outs !== undefined) M.outs = M.seg.outs;
    }
    M.t = t;
    if (S.clock && !M.over && M.seg.cue !== 'period') M.clock = Math.max(0, S.clock - inPeriod - (M.seg.dead ? 0 : Math.max(0, Math.min(M.seg.d, t - M.t0))));
    return { seg: M.seg, u: Math.max(0, Math.min(1, (t - M.t0) / Math.min(M.seg.d, 1e6))), fresh: ev };
  };
  return M;
}

export function clockText(M) {
  const S = SPORTS[M.sport];
  if (M.over) return 'FINAL';
  if (M.sport === 'baseball') return (M.half ? 'BOT ' : 'TOP ') + ord(M.inning).toUpperCase() + ' \u00b7 ' + M.outs + ' OUT';
  const c = Math.ceil(M.clock), label = M.period > S.periods ? 'OT' : (M.sport === 'hockey' ? 'P' : 'Q') + M.period;
  return label + ' ' + Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0');
}

// the box score as tables, for the broadcast panel: [{ title, head, rows }] with side 0 first
export function boxScore(M) {
  const n = SIDE[M.sport], T = M.stats.team, P = M.stats.p, out = [], v = (p, k) => p[k] || 0;
  const rows = (k, filter, f) => Array.from({ length: n }, (_, i) => i).filter((i) => filter(P[k * n + i], i)).map((i) => ['#' + shirtNumber(M.sport, i, k, M.player(k * n + i), Array.from({ length: n }, (_, j) => M.player(k * n + j))) + ' ' + M.player(k * n + i) + ' \u00b7 ' + POSITIONS[M.sport][i], ...f(P[k * n + i], i)]);
  const two = (label, f) => [label, f(T[0], 0), f(T[1], 1)];
  const head = ['Team', M.short[0], M.short[1]];
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  if (M.sport === 'football') {
    out.push({ title: 'Team totals', head, rows: [two('Total yards', (t) => t.total), two('Passing yards', (t) => t.pass), two('Rushing yards', (t) => t.rush), two('First downs', (t) => t.first), two('Turnovers', (t) => t.to), two('Time of possession', (t) => mmss(t.top)), two('3rd-down conv', (t) => t.thirdMade + '/' + t.third), two('Penalties-yards', (t) => t.pen + '-' + t.penYds)] });
    for (const k of [0, 1]) {
      out.push({ title: M.nick[k] + ' passing', head: ['QB', 'C/ATT', 'YDS', 'TD', 'INT'], rows: rows(k, (p, i) => i === 0, (p) => [v(p, 'comp') + '/' + v(p, 'att'), v(p, 'pyds'), v(p, 'ptd'), v(p, 'ic')]) });
      out.push({ title: M.nick[k] + ' rushing', head: ['Back', 'CAR', 'YDS', 'TD'], rows: rows(k, (p, i) => i === 1 || v(p, 'car'), (p) => [v(p, 'car'), v(p, 'ryds'), v(p, 'rtd')]) });
      out.push({ title: M.nick[k] + ' receiving', head: ['Receiver', 'REC', 'YDS', 'TD'], rows: rows(k, (p, i) => (i >= 2 && i <= 5) || v(p, 'rec'), (p) => [v(p, 'rec'), v(p, 'recyds'), v(p, 'rectd')]) });
      out.push({ title: M.nick[k] + ' defense', head: ['Defender', 'TKL', 'SACK', 'INT'], rows: rows(k, (p) => v(p, 'tkl') || v(p, 'int') || v(p, 'sack'), (p) => [v(p, 'tkl'), v(p, 'sack'), v(p, 'int')]) });
    }
  } else if (M.sport === 'baseball') {
    const inn = Math.max(9, T[0].line.length, T[1].line.length);
    out.push({ title: 'Line score', head: ['', ...Array.from({ length: inn }, (_, i) => String(i + 1)), 'R', 'H', 'E'], rows: [0, 1].map((k) => [M.short[k], ...Array.from({ length: inn }, (_, i) => T[k].line[i] ?? ''), T[k].r, T[k].h, T[k].e]) });
    for (const k of [0, 1]) {
      out.push({ title: M.nick[k] + ' batting', head: ['Batter', 'AB', 'H', 'R', 'RBI', 'HR', 'BB', 'SO', 'AVG'], rows: rows(k, () => true, (p) => [v(p, 'ab'), v(p, 'h'), v(p, 'runs'), v(p, 'rbi'), v(p, 'hr'), v(p, 'bb'), v(p, 'so'), v(p, 'ab') ? (v(p, 'h') / v(p, 'ab')).toFixed(3).replace(/^0/, '') : '.000']) });
      out.push({ title: M.nick[k] + ' pitching', head: ['Pitcher', 'IP', 'H', 'R', 'ER', 'BB', 'SO', 'PC'], rows: rows(k, (p, i) => i === 0, (p) => [Math.floor(v(p, 'ip') / 3) + '.' + (v(p, 'ip') % 3), v(p, 'ph'), v(p, 'pr'), v(p, 'er'), v(p, 'pbb'), v(p, 'pso'), v(p, 'pc')]) });
    }
  } else if (M.sport === 'basketball') {
    const pct = (m, a) => (a ? Math.round(m / a * 100) : 0) + '% (' + m + '/' + a + ')';
    out.push({ title: 'Team totals', head, rows: [two('FG%', (t) => pct(t.fgm, t.fga)), two('3P%', (t) => pct(t.tpm, t.tpa)), two('FT', (t) => pct(t.ftm, t.fta)), two('Fouls', (t) => t.pf), two('Rebounds', (t) => t.reb), two('Assists', (t) => t.ast), two('Steals', (t) => t.stl), two('Turnovers', (t) => t.to)] });
    for (const k of [0, 1]) out.push({ title: M.nick[k], head: ['Player', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'FG', 'FT', 'PF'], rows: rows(k, () => true, (p) => [v(p, 'pts'), v(p, 'reb'), v(p, 'ast'), v(p, 'stl'), v(p, 'blk'), v(p, 'fgm') + '/' + v(p, 'fga'), v(p, 'ftm') + '/' + v(p, 'fta'), v(p, 'pf')]) });
  } else {
    out.push({ title: 'Team totals', head, rows: [two('Shots on goal', (t) => t.sog), two('Hits', (t) => t.hit), two('Faceoffs won', (t) => t.fow), two('Power play', (t) => t.ppg + '/' + t.ppo), two('Saves', (t) => t.saves)] });
    for (const k of [0, 1]) {
      out.push({ title: M.nick[k] + ' skaters', head: ['Skater', 'G', 'A', 'PTS', 'SOG', '+/-'], rows: rows(k, (p, i) => i > 0, (p) => [v(p, 'g'), v(p, 'a'), v(p, 'g') + v(p, 'a'), v(p, 'sog'), v(p, 'pm')]) });
      out.push({ title: M.nick[k] + ' goaltending', head: ['Goalie', 'SV', 'SA', 'SV%'], rows: rows(k, (p, i) => i === 0, (p) => [v(p, 'sv'), v(p, 'sa'), v(p, 'sa') ? (v(p, 'sv') / v(p, 'sa')).toFixed(3).replace(/^0/, '') : '\u2014']) });
    }
  }
  const plans = [0, 1].map((k) => [M.nick[k], M.plan[k].off || '\u2014', M.plan[k].def || '\u2014']);
  out.push({ title: 'Coaches\u2019 adjustments', head: M.sport === 'baseball' ? ['Staff', 'At bat', 'On the mound'] : ['Staff', 'Attack', 'Defence'], rows: plans });
  return out;
}

// the one line the jumbotron runs under the score
export function statTicker(M) {
  const T = M.stats.team, two = (label, k) => label + ' ' + k(T[0]) + '\u2013' + k(T[1]);
  if (M.sport === 'football') return [two('YDS', (t) => t.total), two('1ST', (t) => t.first), two('TO', (t) => t.to)].join(' \u00b7 ');
  if (M.sport === 'baseball') return [two('R', (t) => t.r), two('H', (t) => t.h), two('E', (t) => t.e)].join(' \u00b7 ');
  if (M.sport === 'basketball') return [two('REB', (t) => t.reb), two('AST', (t) => t.ast), two('TO', (t) => t.to)].join(' \u00b7 ');
  return [two('SOG', (t) => t.sog), two('HITS', (t) => t.hit), two('SAVES', (t) => t.saves)].join(' \u00b7 ');
}
