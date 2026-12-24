// Live match simulation for the four field sports you can attend: football, baseball, basketball and hockey.
// Pure data, no rendering and no saved state. A match is a seeded stream of short plays; the same key always plays the
// same match, so the stadium board, the seat HUD and the television channel agree. Time only runs forward.
// Field space: x from -14 to 14, z from -8.5 to 8.5, side 0 attacks +x.
import { rng } from '../util.js';

export const FIELD = { x: 14, z: 8.5 };
export const SPORTS = {
  football: { name: 'Football', periods: 4, clock: 900, real: 75, word: 'Quarter' },
  baseball: { name: 'Baseball', periods: 9, clock: 0, real: 0, word: 'Inning' },
  basketball: { name: 'Basketball', periods: 4, clock: 720, real: 75, word: 'Quarter' },
  hockey: { name: 'Hockey', periods: 3, clock: 1200, real: 80, word: 'Period' },
};
export const ORDER = ['football', 'baseball', 'basketball', 'hockey'];

const clampX = (v, m = FIELD.x - 0.6) => Math.max(-m, Math.min(m, v));
const clampZ = (v, m = FIELD.z - 0.5) => Math.max(-m, Math.min(m, v));
const ord = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const held = (i) => ({ p: i });

// ---------------------------------------------------------------- football: seven a side, a 20 m field and two end zones
function* football(M) {
  const r = M.r, GOAL = 10, YD = 0.2;     // 100 yards between x = -10 and x = 10
  let off = r() < 0.5 ? 0 : 1, los = -5 * (off ? -1 : 1), down = 1, togo = 10;
  const dir = () => (off ? -1 : 1);
  const yardLine = () => { const y = Math.round((los + GOAL) / YD), own = off ? 100 - y : y; return own <= 50 ? 'own ' + own : M.short[1 - off] + ' ' + (100 - own); };
  const line = () => ord(down) + ' & ' + Math.max(1, Math.round(togo)) + ' \u00b7 ' + M.short[off] + ' ball, ' + yardLine();
  // players 0-6 side 0, 7-13 side 1: 0 quarterback, 1-3 line, 4 back, 5-6 receivers
  const form = (spread = 0, ball = los) => {
    const P = [], d = dir(), a = off * 7, b = (1 - off) * 7;
    const O = [[-1.6, 0], [-0.3, -0.9], [-0.3, 0], [-0.3, 0.9], [-2.6, 1.1], [-0.3, -6], [-0.3, 6]];
    const D = [[3.8, 0], [0.5, -0.9], [0.5, 0], [0.5, 0.9], [2.2, 1.6], [1.6, -5.6], [1.6, 5.6]];
    for (let i = 0; i < 7; i++) { P[a + i] = [clampX(ball + d * O[i][0], 13.4), clampZ(O[i][1] + (i > 4 ? 0 : spread * (r() - 0.5)))]; P[b + i] = [clampX(ball + d * D[i][0], 13.4), clampZ(D[i][1] + spread * (r() - 0.5))]; }
    return P;
  };
  const snap = () => [los, 0.25, 0];
  const flip = (to) => { off = 1 - off; los = to; down = 1; togo = 10; };
  const kickoff = function* (receiving) {
    off = receiving; los = -5 * dir(); down = 1; togo = 10;
    yield { d: 2.6, pos: form(0, los), a: [-dir() * 8, 0.3, 0], b: held(off * 7 + 4), h: 3.6, say: M.name[off] + ' return the kick to their ' + yardLine().replace('own ', 'own ') + '.', cue: 'whistle' };
  };
  yield* kickoff(off);
  for (;;) {
    const qb = off * 7, d = dir();
    yield { d: 2.2, pos: form(), a: snap(), b: snap(), line: line() };
    if (down === 4) {
      const dist = GOAL - d * los;     // metres to the goal line
      if (dist < 7.5) {
        const good = r() < 0.82 - dist * 0.04, scorer = off;
        yield { d: 1.8, pos: form(1), a: snap(), b: [d * 13.6, good ? 2.6 : 1.2, good ? 0 : (r() < 0.5 ? -3 : 3)], h: 3.2, line: line(),
          add: good ? [scorer, 3] : null, say: good ? 'Field goal, ' + M.name[scorer] + '. Three points.' : 'The field goal is wide.', cue: good ? 'score' : 'miss' };
        if (good) yield* kickoff(1 - scorer); else flip(los);
        continue;
      }
      const to = clampX(los + d * (7 + r() * 3), 8);
      yield { d: 2.4, pos: form(1, to), a: snap(), b: [to, 0.3, (r() - 0.5) * 6], h: 4, line: line(), say: M.name[off] + ' punt it away.', cue: 'kick' };
      flip(to); continue;
    }
    const pass = r() < 0.52, side = r() < 0.5 ? 5 : 6;
    let gain = pass ? (r() < 0.58 ? 4 + r() * r() * 32 : 0) : -2 + r() * r() * 16;
    const turnover = r() < 0.035;
    const room = (GOAL - d * los) / YD;  // yards left
    if (gain > room) gain = room;
    const end = los + d * gain * YD, carrier = pass && gain > 0 ? off * 7 + side : off * 7 + 4;
    const P = form(1.5, los);
    if (pass) {
      const tx = clampX(end, 11.5), tz = side === 5 ? -4 + r() * 2 : 4 - r() * 2;
      P[off * 7 + side] = [tx, tz]; P[(1 - off) * 7 + side] = [clampX(tx + d * 0.7), tz * 0.85];
      yield { d: 1.1, pos: P, a: held(qb), b: held(qb), line: line() };
      yield { d: 1.1, pos: P, a: held(qb), b: gain > 0 ? held(carrier) : [tx, 0.2, tz + 0.8], h: 1.8, line: line(), say: gain > 0 ? null : 'Incomplete.' };
    } else {
      const tz = (r() - 0.5) * 7;
      P[off * 7 + 4] = [clampX(end, 11.5), tz]; for (const i of [2, 4]) P[(1 - off) * 7 + i] = [clampX(end + d * 0.3), tz + (r() - 0.5)];
      yield { d: 1.6, pos: P, a: held(carrier), b: held(carrier), line: line() };
    }
    if (turnover && down < 4) {
      yield { d: 1.6, pos: form(2, end), a: [end, 0.3, 0], b: [end, 0.15, 1.2], h: 0.8, line: line(), say: (pass ? 'Intercepted by ' : 'Fumble, recovered by ') + M.name[1 - off] + '!', cue: 'turnover' };
      flip(clampX(end, 9.6)); continue;
    }
    if (d * end >= GOAL - 0.05) {
      const scorer = off; P[carrier] = [d * 11.3, P[carrier][1]];
      yield { d: 1.6, pos: P, a: held(carrier), b: held(carrier), add: [scorer, 7], line: line(), say: 'TOUCHDOWN ' + M.name[scorer] + '! ' + M.player(carrier) + ' takes it in.', cue: 'score', cheer: scorer };
      yield { d: 3, pos: form(3, d * 8), a: [d * 11.3, 0.2, 0], b: [d * 11.3, 0.2, 0], cheer: scorer, line: 'Point after is good' };
      yield* kickoff(1 - scorer); continue;
    }
    if (d * end <= -GOAL) {
      yield { d: 2, pos: form(1, end), a: [end, 0.3, 0], b: [end, 0.3, 0], add: [1 - off, 2], say: 'Safety! Two points to ' + M.name[1 - off] + '.', cue: 'score' };
      yield* kickoff(1 - off); continue;
    }
    los = end; togo -= gain;
    const tackle = gain > 0 ? M.player(carrier) + ' for ' + Math.round(gain) + (Math.round(gain) === 1 ? ' yard' : ' yards') + '.' : pass ? null : M.player(carrier) + ' is stopped behind the line.';
    if (togo <= 0) { down = 1; togo = 10; yield { d: 1.3, pos: form(2), a: snap(), b: snap(), say: (tackle || '') + ' First down.', line: line() }; }
    else if (++down > 4) { yield { d: 1.5, pos: form(2), a: snap(), b: snap(), say: 'Turned over on downs.', cue: 'turnover' }; flip(los); }
    else yield { d: 1.3, pos: form(2), a: snap(), b: snap(), say: tackle, line: line() };
  }
}

// ---------------------------------------------------------------- basketball: five a side, hoops at x = +-12.4
export const HOOP = 12.4;
function* basketball(M) {
  const r = M.r;
  let off = r() < 0.5 ? 0 : 1;
  const spots = [[5.2, 0], [7.2, -5], [7.2, 5], [10.6, -3.4], [10.6, 3.4]];
  const set = (spread) => {
    const d = off ? -1 : 1, P = [];
    for (let i = 0; i < 5; i++) {
      const x = d * (spots[i][0] + (r() - 0.5) * spread), z = clampZ(spots[i][1] + (r() - 0.5) * spread * 1.4, 7);
      P[off * 5 + i] = [x, z]; P[(1 - off) * 5 + i] = [x + d * 0.9, z * 0.86];
    }
    return P;
  };
  for (;;) {
    const d = off ? -1 : 1, me = off * 5;
    let who = me;
    yield { d: 2.4, pos: set(1.2), a: held(who), b: held(who), dribble: true, line: M.name[off] + ' bring it up' };
    const passes = 1 + Math.floor(r() * 3);
    for (let k = 0; k < passes; k++) {
      let to = me + Math.floor(r() * 5); if (to === who) to = me + (who - me + 1) % 5;
      const P = set(2);
      yield { d: 0.55, pos: P, a: held(who), b: held(to), h: 0.4, line: M.name[off] + ' work it round' };
      who = to;
      yield { d: 0.8, pos: P, a: held(who), b: held(who), dribble: true };
    }
    const P = set(1.5), sx = P[who][0], sz = P[who][1], range = Math.hypot(d * HOOP - sx, sz), three = range > 6.4;
    const make = r() < (three ? 0.37 : range < 3 ? 0.66 : 0.47), scorer = off, name = M.player(who), rim = [d * HOOP, 3.05, 0];
    yield { d: 1.0, pos: P, a: held(who), b: rim, h: 1.2 + range * 0.14, shoot: who, line: name + ' puts it up' };
    if (make) {
      yield { d: 0.5, pos: P, a: rim, b: [d * HOOP, 0.25, 0], add: [scorer, three ? 3 : 2], say: (three ? 'Three! ' : range < 2.5 ? 'Layup, ' : 'It drops. ') + name + ' for the ' + M.nick[scorer] + '.', cue: three ? 'score' : 'bucket', cheer: scorer };
      off = 1 - off;
      yield { d: 1.6, pos: set(2), a: [d * HOOP, 0.25, 0], b: held(off * 5), h: 0.6 };
    } else {
      const lx = d * (HOOP - 1 - r() * 2.5), lz = (r() - 0.5) * 5, own = r() < 0.27, get = (own ? off : 1 - off) * 5 + 3 + Math.floor(r() * 2);
      P[get] = [lx, lz];
      yield { d: 0.8, pos: P, a: rim, b: held(get), h: 1, say: name + ' misses. ' + (own ? 'Offensive' : 'Defensive') + ' rebound, ' + M.player(get) + '.', cue: 'rim' };
      if (!own) off = 1 - off;
    }
  }
}

// ---------------------------------------------------------------- hockey: five skaters and a goalie a side
export const NET = 11.6;
function* hockey(M) {
  const r = M.r;
  let off = r() < 0.5 ? 0 : 1;
  // index 0 and 6 are the goalies
  const shape = (px, pz, loose = 2) => {
    const P = [];
    for (let s = 0; s < 2; s++) {
      const d = s ? -1 : 1, a = s * 6, mine = s === off;
      P[a] = [-d * (NET - 0.55), Math.max(-0.9, Math.min(0.9, pz * 0.3))];
      const F = mine ? [[2.5, 0], [3.5, -4], [3.5, 4], [-3, -3], [-3, 3]] : [[-0.8, 0.5], [-1.8, -3], [-1.8, 3], [-5.5, -1.8], [-5.5, 1.8]];
      for (let i = 0; i < 5; i++) P[a + 1 + i] = [clampX(px + d * F[i][0] + (r() - 0.5) * loose, NET - 0.9), clampZ(F[i][1] + pz * 0.25 + (r() - 0.5) * loose, 7.6)];
    }
    return P;
  };
  const faceoff = function* (x, z, say) {
    const P = shape(x, z, 0.3); P[1] = [x - 0.8, z]; P[7] = [x + 0.8, z];
    yield { d: 2.2, pos: P, a: [x, 0.05, z], b: [x, 0.05, z], say, cue: 'whistle', line: 'Face-off' };
    off = r() < 0.5 ? 0 : 1;
    yield { d: 0.6, pos: P, a: [x, 0.05, z], b: held(off * 6 + 4) };
  };
  yield* faceoff(0, 0, null);
  let who = off * 6 + 4, px = 0, pz = 0;
  for (;;) {
    const d = off ? -1 : 1;
    px = clampX(px + d * (2 + r() * 4), 9); pz = (r() - 0.5) * 11;
    const to = off * 6 + 1 + Math.floor(r() * 5), P = shape(px, pz); P[to] = [px, pz];
    yield { d: 0.7 + r() * 0.5, pos: P, a: held(who), b: held(to), line: M.name[off] + ' on the attack' };
    who = to;
    yield { d: 0.5 + r() * 0.7, pos: P, a: held(who), b: held(who) };
    if (r() < 0.13) {   // checked off the puck
      off = 1 - off; const take = off * 6 + 1 + Math.floor(r() * 5);
      yield { d: 0.8, pos: shape(px, pz), a: held(who), b: held(take), say: M.player(take) + ' steals it for the ' + M.nick[off] + '.', cue: 'hit' };
      who = take; continue;
    }
    if (d * px > 4 && r() < 0.62) {
      const goalie = (1 - off) * 6, roll = r(), goal = roll < 0.14, saved = !goal && roll < 0.8, scorer = off, name = M.player(who);
      const tz = goal ? (r() - 0.5) * 1.4 : saved ? (r() - 0.5) * 1.2 : (r() < 0.5 ? -1 : 1) * (1.4 + r());
      const S = shape(px, pz); S[who] = [px, pz]; S[goalie] = [d * (NET - 0.6), tz * 0.6];
      yield { d: 0.45, pos: S, a: held(who), b: goal ? [d * (NET + 0.45), 0.25, tz] : saved ? held(goalie) : [d * 13.4, 0.3, tz * 2], h: 0.3, shoot: who, line: name + ' shoots' };
      if (goal) {
        yield { d: 3.2, pos: shape(d * 7, pz, 4), a: [d * (NET + 0.45), 0.05, tz], b: [d * (NET + 0.45), 0.05, tz], add: [scorer, 1], say: 'GOAL! ' + name + ' scores for the ' + M.nick[scorer] + '!', cue: 'goal', cheer: scorer };
        px = 0; pz = 0; yield* faceoff(0, 0, 'Back to centre ice.'); who = off * 6 + 4; continue;
      }
      if (saved) {
        yield { d: 1.0, pos: S, a: held(goalie), b: held(goalie), say: 'Save by ' + M.player(goalie) + '!', cue: 'save' };
        off = 1 - off; who = goalie; px = -d * 8; continue;
      }
      off = 1 - off; who = off * 6 + 4; px = d * 8;
      yield { d: 1.1, pos: shape(px, pz), a: [d * 13.4, 0.1, tz * 2], b: held(who), say: name + ' is wide.', cue: 'miss' };
    }
  }
}

// ---------------------------------------------------------------- baseball: home plate toward -x, the outfield toward +x
export const DIAMOND = { home: [-10.5, 0], first: [-4.5, -6], second: [1.5, 0], third: [-4.5, 6], mound: [-4.8, 0] };
const FIELDERS = [DIAMOND.mound, [-11.6, 0], [-4.2, -6.4], [-0.6, -3.6], [-0.6, 3.6], [-4.2, 6.4], [6.5, 6.6], [9.5, 0], [6.5, -6.6]];
const BOX = [[-10.6, -0.85]], DUGOUT = [[-10, -7.8], [-9.2, -7.8], [-8.4, -7.8], [-7.6, -7.8]];
function* baseball(M) {
  const r = M.r, D = DIAMOND, BASES = [D.first, D.second, D.third, D.home];
  const order = [0, 0];
  M.inning = 1; M.half = 0;
  for (;;) {
    const bat = M.half, field = 1 - bat;
    let outs = 0, balls = 0, strikes = 0, on = [];   // on[i] = base index 0..2 of runner i
    // players 0-8 side 0, 9-17 side 1; the batting side has its batter and runners out, the rest wait on the bench
    const layout = (batter) => {
      const P = [];
      for (let i = 0; i < 9; i++) { P[field * 9 + i] = FIELDERS[i].slice(); P[bat * 9 + i] = [DUGOUT[i % 4][0], DUGOUT[i % 4][1] - Math.floor(i / 4) * 0.01]; }
      for (let i = 0; i < 9; i++) P[bat * 9 + i] = [-10 + i * 0.75, -7.9];
      P[bat * 9 + batter] = BOX[0].slice();
      for (const rn of on) P[bat * 9 + rn.i] = BASES[rn.b].slice();
      return P;
    };
    const mit = [-11.2, 0.6, 0], hand = held(field * 9);
    const count = () => balls + '-' + strikes + ', ' + outs + ' out' + (on.length ? ' \u00b7 runners on ' + on.map((x) => ord(x.b + 1)).sort().join(' and ') : '');
    yield { d: 3, pos: layout(order[bat] % 9), a: hand, b: hand, say: (bat ? 'Bottom' : 'Top') + ' of the ' + ord(M.inning) + '. ' + M.name[bat] + ' to bat.', cue: 'organ', line: count(), outs, inning: M.inning, half: bat };
    while (outs < 3) {
      // the walk-off rule: the home side (1) stops batting once it leads in the ninth or later
      if (M.inning >= 9 && bat === 1 && M.score[1] > M.score[0]) break;
      let batter = order[bat] % 9; while (on.some((x) => x.i === batter)) batter = (batter + 1) % 9;
      const name = M.player(bat * 9 + batter), P = layout(batter);
      yield { d: 1.2, pos: P, a: hand, b: hand, line: count(), at: name };
      yield { d: 0.55, pos: P, a: hand, b: mit, h: 0.15, line: count(), at: name, swingAt: bat * 9 + batter };
      const roll = r();
      let done = false, say = null, cue = 'mitt';
      const advance = (n, force) => {   // move runners n bases; a walk only forces
        let runs = 0; const keep = [];
        const taken = new Set(on.map((x) => x.b));
        for (const rn of on) {
          let b = rn.b + n;
          if (force) { let forced = true; for (let k = 0; k < rn.b; k++) if (!taken.has(k)) forced = false; b = forced ? rn.b + 1 : rn.b; }
          if (b >= 3) runs++; else keep.push({ i: rn.i, b });
        }
        if (n >= 4) runs++; else keep.push({ i: batter, b: n - 1 });
        on = keep; return runs;
      };
      if (roll < 0.30) { balls++; say = balls === 4 ? name + ' walks.' : 'Ball ' + balls + '.'; if (balls === 4) { const runs = advance(1, true); done = true; if (runs) yield { d: 2, pos: layout(batter), a: mit, b: hand, h: 1, add: [bat, runs], say: name + ' walks in a run.', cue: 'score', cheer: bat, line: count() }; } }
      else if (roll < 0.56) { strikes++; say = strikes === 3 ? name + ' strikes out.' : 'Strike ' + strikes + '.'; if (strikes === 3) { outs++; done = true; cue = 'out'; } }
      else if (roll < 0.66) { if (strikes < 2) strikes++; say = 'Foul ball.'; cue = 'bat'; yield { d: 1.1, pos: P, a: mit, b: [-12, 0.2, r() < 0.5 ? -7 : 7], h: 3, cue: 'bat', line: count() }; yield { d: 0.8, pos: P, a: [-12, 0.2, 0], b: hand, h: 1.5, say, line: count() }; continue; }
      else {   // in play
        done = true;
        const k = r(), hit = k < 0.66 ? 0 : k < 0.89 ? 1 : k < 0.95 ? 2 : k < 0.962 ? 3 : 4;   // 0 = out
        const zz = (r() - 0.5) * 12, deep = hit === 4 ? 13.8 : hit >= 2 ? 10 + r() * 2 : hit === 1 ? 2 + r() * 4 : -2 + r() * 10;
        const fielder = deep > 4 ? (zz > 2.5 ? 6 : zz < -2.5 ? 8 : 7) : (zz > 0 ? (zz > 3 ? 5 : 4) : (zz < -3 ? 2 : 3));
        const land = [deep, 0.15, zz], F = layout(batter); if (hit < 4) F[field * 9 + fielder] = [clampX(deep), clampZ(zz)];
        yield { d: 1.3, pos: F, a: mit, b: land, h: hit === 1 ? 1.2 : 4.5, cue: 'bat', line: name + ' hits it', swing: bat * 9 + batter };
        if (hit === 0) {
          outs++; say = name + ' is out, ' + (deep > 4 ? 'caught in the outfield by ' : 'thrown out by ') + M.player(field * 9 + fielder) + '.'; cue = 'out';
          const T = layout(batter); T[field * 9 + fielder] = [clampX(deep), clampZ(zz)]; T[bat * 9 + batter] = [(D.home[0] + D.first[0]) / 2, D.first[1] / 2];
          yield { d: 1.1, pos: T, a: held(field * 9 + fielder), b: held(field * 9 + 2), h: 1, line: count() };
        } else {
          const runs = advance(hit, false);
          say = (hit === 4 ? 'HOME RUN! ' + name : name + (hit === 1 ? ' singles' : hit === 2 ? ' doubles' : ' triples')) + (runs ? ', ' + runs + (runs > 1 ? ' runs score.' : ' run scores.') : '.');
          cue = hit === 4 ? 'goal' : runs ? 'score' : 'hit';
          yield { d: hit >= 2 ? 3 : 2.2, pos: layout((batter + 1) % 9), a: land, b: hit === 4 ? land : hand, h: 1.5, add: runs ? [bat, runs] : null, cheer: runs || hit > 1 ? bat : undefined, say, cue, line: count(), outs };
          say = null;
        }
      }
      if (done) { balls = 0; strikes = 0; order[bat] = batter + 1; }
      yield { d: 1.2, pos: layout(order[bat] % 9), a: done ? hand : mit, b: hand, h: done ? 0 : 1, say, cue: say ? cue : null, line: count(), outs };
    }
    // end of the half: is the game over?
    const lead = M.score[1] - M.score[0];
    if (M.inning >= 9 && ((bat === 0 && lead > 0) || (bat === 1 && lead !== 0))) return;
    if (bat === 1) M.inning++;
    M.half = 1 - bat;
  }
}

const GEN = { football, baseball, basketball, hockey };

// a match: M.at(t) walks the stream to t seconds and returns { seg, u, fresh: [events that happened on the way] }
export function createMatch(sport, key, teams, names) {
  const S = SPORTS[sport];
  const M = {
    sport, key, r: rng('match:' + key), name: teams.map((t) => t.name), nick: teams.map((t) => t.nick), short: teams.map((t) => t.short),
    teams, score: [0, 0], period: 1, clock: S.clock, over: false, line: '', say: '', inning: 1, half: 0, outs: 0, t: 0, t0: 0, seg: null, breakNext: false,
    player(i) { const n = SIDE[sport]; return names[Math.floor(i / n)][i % n]; },
  };
  const gen = GEN[sport](M);
  let pending = null, inPeriod = 0;
  const finish = () => {
    M.over = true; M.clock = 0;
    const [a, b] = M.score, w = a > b ? 0 : 1;
    return { d: 1e9, pos: M.seg?.pos, a: [0, 0.2, 0], b: [0, 0.2, 0], say: a === b ? 'Full time. It ends level, ' + a + ' all.' : 'Final: ' + M.name[w] + ' beat the ' + M.nick[1 - w] + ', ' + Math.max(a, b) + ' to ' + Math.min(a, b) + '.', cue: 'final', cheer: a === b ? undefined : w, line: 'Final' };
  };
  const apply = (s, ev) => {   // a segment's results land when it ends
    if (s.add) M.score[s.add[0]] += s.add[1];
    if (s.say) M.say = s.say;
    if (s.add || s.say || s.cue) ev.push(s);
  };
  const next = () => {
    if (M.breakNext) {   // the period horn
      M.breakNext = false;
      const last = M.period >= S.periods && M.score[0] !== M.score[1];
      if (last) return finish();
      const ended = M.period; M.period++; M.clock = S.clock; inPeriod = 0;
      const extra = ended >= S.periods;
      return { d: 5, pos: M.seg.pos, a: [0, 0.2, 0], b: [0, 0.2, 0], say: 'End of the ' + ord(ended) + ' ' + S.word.toLowerCase() + '. ' + M.name[0] + ' ' + M.score[0] + ', ' + M.name[1] + ' ' + M.score[1] + (extra ? '. Overtime.' : '.'), cue: 'period', line: 'Break' };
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
        inPeriod += s.d; M.clock = Math.max(0, S.clock * (1 - inPeriod / S.real));
        if (inPeriod >= S.real) { M.breakNext = true; }
      }
      M.prev = s; M.seg = next();
      if (M.seg.line) M.line = M.seg.line;
      if (M.seg.outs !== undefined) M.outs = M.seg.outs;
    }
    M.t = t;
    return { seg: M.seg, u: Math.max(0, Math.min(1, (t - M.t0) / Math.min(M.seg.d, 1e6))), fresh: ev };
  };
  return M;
}
export const SIDE = { football: 7, baseball: 9, basketball: 5, hockey: 6 };

export function clockText(M) {
  const S = SPORTS[M.sport];
  if (M.over) return 'FINAL';
  if (M.sport === 'baseball') return (M.half ? 'BOT ' : 'TOP ') + ord(M.inning).toUpperCase() + ' \u00b7 ' + M.outs + ' OUT';
  const c = Math.ceil(M.clock), label = M.period > S.periods ? 'OT' : (M.sport === 'hockey' ? 'P' : 'Q') + M.period;
  return label + ' ' + Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0');
}
