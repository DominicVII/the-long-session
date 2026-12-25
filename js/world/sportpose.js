// JAP-108: athletic play poses for the live field sports (world/stadiumlive.js) and Court Pong (game/jerseys.js).
//
// Pure pose data and math: no THREE import, no DOM. Every pose is written into a caller-owned Float32Array of
// channels, and the caller eases its own channel state toward that target, so nothing is allocated per frame.
// A channel the pose does not set stays NaN, which tells the caller "leave the locomotion animator's value".
//
// The play phase of a segment is read from the fields leaguesim.js already yields (cue, line, held ends, heights,
// down/cheer/shoot/swing markers). Nothing here feeds back into the simulation, so matches stay deterministic.

export const C = {
  SPX: 0, SPY: 1, SPZ: 2,                 // spine
  HX: 3, HY: 4,                          // head pitch / yaw (yaw is an offset added on top of ball tracking)
  ULX: 5, ULY: 6, ULZ: 7, FLX: 8,         // left arm
  URX: 9, URY: 10, URZ: 11, FRX: 12,      // right arm
  TLX: 13, TLZ: 14, SLX: 15, TRX: 16, TRZ: 17, SRX: 18,   // legs
  CR: 19,                                // crouch 0..1.4 (hips drop, knees bend) when the legs are not posed
  LIFT: 20,                              // body lift off the floor (jump, leg kick), metres
  LEAN: 21,                              // extra forward pitch of the whole body
  ROLL: 22,                              // extra side roll of the whole body
  N: 23,
};
const KEYS = Object.keys(C).filter((k) => k !== 'N');

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
// critically-damped-looking exponential ease, frame-rate independent
export const ease = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const held = (e) => !!e && e.p !== undefined;
const has = (s, w) => typeof s === 'string' && s.indexOf(w) >= 0;

// ---------------------------------------------------------------- play phases
// Returns one phase name for the whole segment; per-athlete actions are derived from it in actionOf().
export function playPhase(sport, seg, u, prev) {
  if (!seg) return 'idle';
  const a = seg.a, b = seg.b, ah = held(a), bh = held(b), line = seg.line || '';
  if (seg.cue === 'final' || seg.cue === 'period') return 'break';
  if (sport === 'football') {
    if (seg.big === 'TOUCHDOWN!') return 'touchdown';
    if (line === 'Kickoff') return seg.dead ? 'kickoff-set' : bh ? 'kickoff-flight' : 'live';
    if (line === 'Kickoff return') return 'return-down';
    if (line === 'Extra point' || line === 'Two-point try') return seg.dead && !seg.h ? 'kick-set' : ah || bh ? 'two-point' : 'kick-flight';
    if (seg.cue === 'kick') return bh ? 'punt-flight' : 'kick-flight';
    if (seg.h >= 3.2 && !ah && !bh) return 'kick-flight';
    if (seg.cue === 'hit0') return 'snap';
    if (seg.cue === 'turnover' && seg.big === 'INTERCEPTION!') return 'interception';
    if (ah && bh && a.p !== b.p && (seg.h || 0) > 1) return 'throw';   // a pass in the air
    if (seg.flag && seg.dead) return 'flag';
    if (seg.dead && !ah && !bh && !seg.down) return u < 0.3 && seg.d >= 2.2 ? 'huddle' : 'set';
    if (seg.down && seg.down.length) return seg.big === 'SAFETY!' ? 'tackle' : 'tackle';
    if (ah && bh && a.p === b.p) {
      if (prev && held(prev.b) && held(prev.a) && prev.a.p !== prev.b.p && prev.b.p === a.p) return 'handoff-carry';
      if (prev && held(prev.b) && !held(prev.a) && prev.b.p === a.p && prev.line === 'Kickoff') return 'return-carry';
      if (prev && prev.cue === 'hit0') return 'dropback';
      if (prev && held(prev.a) && held(prev.b) && prev.a.p === prev.b.p && prev.a.p !== a.p && (prev.h || 0) > 1) return 'after-catch';
      return 'carry';
    }
    if (ah && bh && a.p !== b.p) return b.p % 11 === 1 ? 'handoff' : 'pitch-out';
    if (ah && !bh && (seg.h || 0) > 0.8) return seg.cue === 'miss' ? 'incomplete' : bh ? 'throw' : 'throw';
    if (ah && bh) return 'throw';
    if (ah) return 'dropback';
    return 'live';
  }
  if (sport === 'baseball') {
    if (seg.cue === 'organ') return 'inning-break';
    if (seg.at !== undefined) return 'set-pitch';
    if (seg.swingAt !== undefined) return 'pitch';
    if (seg.swing !== undefined) return 'swing';
    if (ah && bh && a.p !== b.p) return 'relay';
    if (bh && !ah) return 'field';
    if (ah && bh) return 'hold-ball';
    if (!ah && bh === false && Array.isArray(b) && Array.isArray(a) && a !== b) return 'return-throw';
    return 'between';
  }
  if (sport === 'basketball') {
    if (seg.shoot !== undefined) return has(line, 'Free throw') || has(line, 'free throw') ? 'freethrow-shot' : has(line, 'rises up') ? 'dunk' : has(line, 'to the basket') ? 'layup' : 'jumpshot';
    if (has(line, 'free throw') && seg.dead) return 'freethrow-routine';
    if (has(line, 'drives')) return 'drive';
    if (seg.dribble) return 'dribble';
    if (ah && bh && a.p !== b.p) return 'pass';
    if (bh && !ah) return seg.cue === 'bucket' ? 'made-shot' : 'rebound';
    if (ah && bh) return 'hold';
    return seg.dead ? 'dead' : 'live';
  }
  if (sport === 'hockey') {
    if (line === 'Face-off') return 'faceoff';
    if (seg.shoot !== undefined) return 'shot';
    if (seg.cue === 'goal') return 'goal';
    if (seg.cue === 'save') return 'save';
    if (seg.down && seg.down.length) return 'check';
    if (ah && bh && a.p === b.p) return 'carry';
    if (ah && bh) return 'pass';
    if (!ah && bh) return 'loose';
    return seg.dead ? 'dead' : 'live';
  }
  return 'live';
}

// ---------------------------------------------------------------- per-athlete action
// info: { i, n, team, pi, offense, goalie, catcher, speed, lat, fwd, u, carrier, shooter, batter, runner, fielder,
//         nearBall, ballDist, cut, chase }
export function actionOf(sport, phase, seg, f) {
  const u = f.u, moving = f.speed > 0.6;
  if (phase === 'break') return 'idle';
  if (sport === 'football') {
    const line = f.pi >= 6, skill = f.pi >= 1 && f.pi <= 5;
    if (phase === 'touchdown') return f.offense ? (f.carrier ? 'td-raise' : 'td-bump') : 'dejected';
    if (seg.cheer !== undefined && seg.cheer === f.team && !moving && (phase === 'tackle' || phase === 'flag')) return f.offense ? 'first-down' : 'def-celebrate';
    if (seg.down && seg.down.includes(f.i)) return f.carrier || f.pi === 0 && f.offense ? 'tackled' : 'tackler';
    if (phase === 'huddle') return f.offense ? (f.pi === 0 ? 'huddle-qb' : 'huddle') : 'def-wait';
    if (phase === 'set' || phase === 'kick-set' || phase === 'flag') {
      if (f.offense) return line ? 'three-point' : f.pi === 0 ? 'qb-ready' : f.pi === 1 ? 'rb-ready' : 'wr-ready';
      return line || f.pi === 5 || f.pi === 8 || f.pi === 1 ? 'def-stance' : 'def-backpedal-ready';
    }
    if (phase === 'kickoff-set') return f.pi === 4 && f.offense ? 'kick-approach' : 'kickoff-ready';
    if (phase === 'snap') {
      if (f.offense) return line ? 'drive-block' : f.pi === 0 ? 'snap-receive' : skill ? 'route-stem' : 'route-stem';
      return line || f.pi < 2 ? 'rush' : 'coverage';
    }
    if (phase === 'kick-flight' || phase === 'punt-flight') return f.offense && f.pi === 4 && u < 0.55 ? 'kick-follow' : moving ? 'coverage' : 'watch';
    if (phase === 'kickoff-flight') return moving ? 'coverage' : 'watch';
    if (phase === 'dropback') {
      if (f.offense) {
        if (f.pi === 0) return 'dropback';
        if (line) return 'pass-block';
        return moving ? (f.cut ? 'route-cut' : 'route-stem') : 'route-settle';
      }
      if (line || (moving && f.chase)) return 'rush';
      return moving ? 'coverage' : 'read-qb';
    }
    if (phase === 'throw' || phase === 'incomplete') {
      if (f.offense) {
        if (f.pi === 0) return u < 0.35 ? 'throw-windup' : 'throw-follow';
        if (line) return 'pass-block';
        if (f.target) return u > 0.55 ? 'catch-reach' : f.cut ? 'route-cut' : 'route-stem';
        return moving ? 'route-stem' : 'route-settle';
      }
      if (f.target) return u > 0.5 ? 'defend-catch' : 'coverage';
      return moving ? 'coverage' : 'read-qb';
    }
    if (phase === 'handoff' || phase === 'pitch-out') {
      if (f.offense) return f.pi === 0 ? 'handoff-qb' : f.pi === 1 ? 'take-handoff' : line ? 'drive-block' : 'route-stem';
      return 'pursuit';
    }
    if (phase === 'carry' || phase === 'handoff-carry' || phase === 'return-carry' || phase === 'return-down' || phase === 'two-point') {
      if (f.carrier) return moving ? 'tuck-run' : 'tuck';
      if (f.offense) return line ? (moving ? 'drive-block' : 'engaged') : moving ? 'lead-block' : 'watch';
      return moving ? 'pursuit' : 'watch';
    }
    if (phase === 'tackle') {
      if (f.carrier) return 'tackled';
      return moving ? 'pursuit' : 'get-up';
    }
    return moving ? 'run' : 'idle';
  }
  if (sport === 'baseball') {
    if (seg.cheer !== undefined && seg.cheer === f.team && !moving) return 'bb-celebrate';
    if (f.pitcher) {
      if (phase === 'set-pitch') return 'stretch';
      if (phase === 'pitch') return u < 0.45 ? 'leg-kick' : 'pitch-release';
      if (phase === 'swing' || phase === 'field') return 'pitch-follow';
      return 'pitcher-ready';
    }
    if (f.catcher && f.fielding) {
      if (phase === 'pitch' || phase === 'set-pitch' || phase === 'swing') return 'catcher-squat';
      return 'catcher-stand';
    }
    if (f.batter) {
      if (phase === 'set-pitch') return 'batter-load';
      if (phase === 'pitch') return u > 0.7 ? 'batter-swing' : 'batter-load';
      if (phase === 'swing') return 'batter-follow';
      return moving ? 'runner-sprint' : 'batter-load';
    }
    if (f.runner || (f.batting && moving)) {
      if (moving) return f.nearBase && f.speed > 2.2 && u > 0.55 ? 'slide' : f.turnBag ? 'round-bag' : 'runner-sprint';
      return 'lead-off';
    }
    if (f.fielding) {
      if ((f.holdsBall || f.passer) && (phase === 'relay' || phase === 'hold-ball')) return u < 0.45 ? 'crow-hop' : 'field-throw';
      if (phase === 'swing' && seg.cue === 'bat' && f.target && !f.batter) return u > 0.5 ? 'glove-scoop' : 'fielder-chase';
      if ((phase === 'field' || phase === 'between' || phase === 'return-throw') && f.target) return u > 0.45 ? 'glove-scoop' : 'fielder-chase';
      if (moving) return 'fielder-chase';
      return 'fielder-ready';
    }
    return moving ? 'run' : 'dugout';
  }
  if (sport === 'basketball') {
    if (seg.cheer !== undefined && seg.cheer === f.team && !moving && (seg.cue === 'bucket' || phase === 'made-shot')) return 'bball-celebrate';
    if (phase === 'freethrow-routine') return f.shooter ? 'ft-routine' : 'lane-wait';
    if (phase === 'freethrow-shot') return f.shooter ? (u < 0.4 ? 'ft-routine' : 'ft-release') : 'lane-wait';
    if (f.shooter) {
      if (phase === 'dunk') return u < 0.45 ? 'takeoff' : 'dunk-slam';
      if (phase === 'layup') return u < 0.45 ? 'takeoff' : 'layup-extend';
      if (phase === 'jumpshot') return u < 0.35 ? 'shot-dip' : u < 0.7 ? 'shot-rise' : 'shot-release';
    }
    if (phase === 'drive' && f.carrier) return 'dribble-drive';
    if (f.carrier && (phase === 'dribble' || phase === 'hold')) return moving ? 'dribble-drive' : 'dribble';
    if (phase === 'pass' && f.passer) return 'chest-pass';
    if (phase === 'pass' && f.receiver && u > 0.5) return 'receive';
    if (phase === 'rebound') {
      if (f.target) return 'rebound-grab';
      if (f.nearBall) return 'box-out';
    }
    if (!f.offense) return moving ? (Math.abs(f.lat) > Math.abs(f.fwd) ? 'def-shuffle' : 'run') : 'def-stance';
    if (moving) return 'run';
    return 'ready';
  }
  if (sport === 'hockey') {
    if (f.goalie) {
      if (phase === 'save' || (phase === 'shot' && u > 0.45)) return f.gloveSide ? 'goalie-glove' : 'goalie-butterfly';
      if (phase === 'goal' && f.team !== seg.cheer) return 'goalie-beaten';
      return 'goalie-stance';
    }
    if (phase === 'goal') return f.team === seg.cheer ? (f.shooter || f.nearBall ? 'goal-stick-raise' : 'goal-hug') : 'dejected';
    if (phase === 'faceoff') return f.pi === 1 ? 'faceoff-crouch' : 'skate-ready';
    if (seg.down && seg.down.includes(f.i)) return 'checked-down';
    if (phase === 'check' && f.holdsBall) return 'check-brace';
    if (f.shooter && phase === 'shot') return u < 0.4 ? 'shot-backswing' : 'shot-follow';
    if (f.carrier) return moving ? 'stickhandle-skate' : 'stickhandle';
    if (phase === 'pass' && f.receiver && u > 0.55) return 'receive-pass';
    return moving ? 'skate' : 'skate-ready';
  }
  return moving ? 'run' : 'idle';
}

// ---------------------------------------------------------------- pose targets
// Writes the target channels for an action. p: scratch Float32Array(C.N). o: { t, ph, u, speed, side, lat }
export function poseTarget(p, act, o) {
  p.fill(NaN);
  const t = o.t, ph = o.ph, u = o.u, s = Math.sin(t * 2.1 + ph), br = Math.sin(t * 1.7 + ph) * 0.025;
  const arms = (ux, fx, spread = 0.2, uy = 0) => { p[C.ULX] = ux; p[C.URX] = ux; p[C.FLX] = fx; p[C.FRX] = fx; p[C.ULZ] = spread; p[C.URZ] = -spread; p[C.ULY] = uy; p[C.URY] = -uy; };
  const legs = (tl, sl, tr = tl, sr = sl, zl = 0.1, zr = -0.1) => { p[C.TLX] = tl; p[C.SLX] = sl; p[C.TRX] = tr; p[C.SRX] = sr; p[C.TLZ] = zl; p[C.TRZ] = zr; };
  switch (act) {
    // ---------------- football
    case 'huddle': legs(-0.55, 0.75); p[C.SPX] = 0.55; arms(-0.55, -0.55, 0.35); p[C.HX] = 0.35; break;
    case 'huddle-qb': legs(-0.35, 0.5); p[C.SPX] = 0.4; p[C.URX] = -0.9 + Math.sin(t * 6) * 0.25; p[C.FRX] = -0.9; p[C.ULX] = -0.5; p[C.FLX] = -0.6; p[C.HX] = 0.3; break;
    case 'def-wait': p[C.CR] = 0.25; arms(-0.2 + br, -0.5, 0.25); break;
    case 'three-point': legs(-1.25, 1.55, -0.75, 1.35); p[C.SPX] = 0.95; p[C.URX] = -0.35; p[C.FRX] = -0.15; p[C.ULX] = -0.55; p[C.ULZ] = 0.25; p[C.FLX] = -1.35; p[C.HX] = -0.45; break;
    case 'qb-ready': p[C.CR] = 0.32 + br; p[C.SPX] = 0.35; arms(-0.85, -1.25, 0.08); break;
    case 'rb-ready': p[C.CR] = 0.45; p[C.SPX] = 0.45; arms(-0.45, -1.1, 0.18); break;
    case 'wr-ready': p[C.CR] = 0.3; p[C.SPX] = 0.3; legs(-0.35, 0.55, -0.1, 0.25); arms(-0.3, -0.9, 0.22); break;
    case 'def-stance': legs(-0.85, 1.25, -0.55, 1.05, 0.28, -0.28); p[C.SPX] = 0.7; p[C.ULX] = -0.45; p[C.FLX] = -0.5; p[C.URX] = -0.2; p[C.FRX] = -0.3; p[C.ULZ] = 0.3; p[C.URZ] = -0.3; p[C.HX] = -0.35; break;
    case 'def-backpedal-ready': p[C.CR] = 0.38; p[C.SPX] = 0.3; arms(-0.35, -0.85, 0.4); break;
    case 'kickoff-ready': p[C.CR] = 0.25; arms(-0.3, -0.8, 0.25); break;
    case 'snap-receive': p[C.CR] = 0.3; p[C.SPX] = 0.3; arms(-0.7, -0.6, 0.05); break;
    case 'drive-block': case 'rush': {
      const pump = Math.sin(t * 16 + ph) * 0.35;
      legs(-0.9 + pump * 0.3, 1.2, -0.4 - pump * 0.3, 0.9); p[C.SPX] = 0.75; p[C.LEAN] = 0.12;
      arms(-1.15 + pump * 0.25, -0.35, 0.18); break;
    }
    case 'engaged': case 'pass-block': {
      const shove = Math.sin(t * 7 + ph) * 0.12;
      legs(-0.7, 1.05, -0.35, 0.8, 0.3, -0.3); p[C.SPX] = 0.55 + shove * 0.3; arms(-1.25 + shove, -0.25, 0.3); break;
    }
    case 'dropback': {
      const step = Math.sin(u * Math.PI * 3) * 0.25;
      p[C.CR] = 0.28; p[C.SPX] = 0.12; p[C.SPY] = 0.35;
      p[C.URX] = -1.35; p[C.FRX] = -1.55; p[C.URY] = -0.35; p[C.ULX] = -1.0; p[C.FLX] = -1.2;
      legs(-0.3 + step, 0.5, -0.3 - step, 0.5); break;
    }
    case 'throw-windup': p[C.SPY] = 0.7; p[C.CR] = 0.2; p[C.URX] = 0.55; p[C.FRX] = -1.9; p[C.URZ] = -0.9; p[C.ULX] = -0.9; p[C.FLX] = -0.8; p[C.ULZ] = 0.5; legs(-0.2, 0.35, 0.15, 0.3); break;
    case 'throw-follow': {
      const k = sstep(0.35, 0.7, u);
      p[C.SPY] = 0.7 - 1.1 * k; p[C.SPX] = 0.25 * k; p[C.URX] = 0.55 - 2.0 * k; p[C.FRX] = -1.9 + 1.6 * k; p[C.URZ] = -0.9 + 1.1 * k;
      p[C.ULX] = -0.9 + 0.5 * k; p[C.FLX] = -0.8; p[C.ULZ] = 0.5 - 0.3 * k; legs(-0.45 * k, 0.5, 0.15 - 0.1 * k, 0.3); break;
    }
    case 'handoff-qb': p[C.SPX] = 0.45; p[C.SPY] = -0.3; arms(-0.75, -0.55, 0.05); p[C.CR] = 0.3; break;
    case 'take-handoff': p[C.SPX] = 0.4; arms(-0.95, -1.35, 0.12); p[C.CR] = 0.35; break;
    case 'route-stem': p[C.SPX] = 0.28; p[C.LEAN] = 0.1; break;   // legs from locomotion
    case 'route-cut': p[C.SPX] = 0.42; p[C.CR] = 0.3; p[C.ROLL] = clamp(-o.lat * 0.08, -0.35, 0.35); arms(-0.6, -1.3, 0.35); break;
    case 'route-settle': p[C.CR] = 0.25; p[C.SPY] = Math.sin(t * 3 + ph) * 0.2; arms(-0.5, -1.0, 0.3); break;
    case 'catch-reach': {
      const hi = o.ballHigh ? 1 : 0;
      arms(-1.35 - hi * 1.1, -0.15, 0.12); p[C.SPX] = -0.1 - hi * 0.15; p[C.HX] = -0.25 * hi; break;
    }
    case 'defend-catch': arms(-2.2, -0.3, 0.35); p[C.LIFT] = Math.sin(clamp(u, 0, 1) * Math.PI) * 0.25; break;
    case 'tuck-run': case 'lead-block':
      if (act === 'tuck-run') { p[C.URX] = -0.75; p[C.FRX] = -1.75; p[C.URZ] = -0.12; p[C.ULX] = -0.55; p[C.FLX] = -1.45; p[C.SPX] = 0.3; p[C.LEAN] = 0.08; }
      else { arms(-0.9, -1.2, 0.3); p[C.SPX] = 0.35; }
      break;
    case 'tuck': p[C.URX] = -0.75; p[C.FRX] = -1.75; p[C.ULX] = -0.55; p[C.FLX] = -1.45; p[C.CR] = 0.2; break;
    case 'pursuit': p[C.SPX] = 0.32; p[C.LEAN] = 0.12; break;
    case 'coverage': p[C.SPX] = 0.22; break;
    case 'read-qb': p[C.CR] = 0.3; arms(-0.4, -0.9, 0.45); break;
    case 'tackler': {
      const dive = o.dive ? 1 : 0;
      arms(-1.35, -0.9, -0.15); p[C.SPX] = 0.6 + dive * 0.35; p[C.LEAN] = 0.25 + dive * 0.45; legs(-0.6, 0.9, 0.3, 0.4); break;
    }
    case 'tackled': arms(-0.6, -1.2, 0.2); break;
    case 'get-up': p[C.CR] = 0.3 * (1 - u); break;
    case 'kick-approach': legs(-0.2, 0.3); arms(-0.3, -0.5, 0.3); p[C.SPX] = 0.15; break;
    case 'kick-follow': {
      const k = sstep(0, 0.5, u);
      legs(-0.1, 0.2, -2.0 * k, 0.15 - 0.1 * k); p[C.SPX] = -0.2 * k; arms(-0.2, -0.2, 0.9); p[C.LIFT] = 0.04 * k; break;
    }
    case 'watch': arms(-0.2 + br, -0.6, 0.25); break;
    case 'td-raise': {
      const w = Math.sin(t * 6 + ph) * 0.15;
      arms(-2.85 + w, -0.15, 0.3); p[C.LIFT] = Math.max(0, Math.sin(t * 5 + ph)) * 0.12; break;
    }
    case 'td-bump': {
      const w = Math.sin(t * 9 + ph) * 0.2;
      p[C.ULX] = -1.4 + w; p[C.URX] = -1.4 - w; p[C.FLX] = -1.2; p[C.FRX] = -1.2; p[C.ULZ] = 0.3; p[C.URZ] = -0.3;
      p[C.LIFT] = Math.max(0, Math.sin(t * 8 + ph)) * 0.16; break;
    }
    case 'first-down': p[C.URX] = -1.5; p[C.FRX] = -0.1; p[C.URY] = -0.3; p[C.URZ] = -0.4; p[C.ULX] = -0.3; p[C.FLX] = -0.6; break;
    case 'def-celebrate': arms(-2.4 + Math.sin(t * 8 + ph) * 0.3, -0.6, 0.3); break;
    case 'dejected': p[C.SPX] = 0.25; p[C.HX] = 0.3; arms(-0.1, -0.3, 0.15); break;
    // ---------------- baseball
    case 'stretch': {
      const k = sstep(0.2, 0.9, u);
      legs(-0.1, 0.15, -0.1 - 0.2 * k, 0.2); arms(-0.6 - 0.2 * k, -1.3, 0.05); p[C.SPX] = 0.15; break;
    }
    case 'leg-kick': {
      const k = Math.sin(clamp(u / 0.45, 0, 1) * Math.PI);
      legs(-1.7 * k, 1.9 * k, -0.05, 0.15, 0.1, -0.05); p[C.LIFT] = 0.02 * k;
      p[C.SPY] = 0.45 * k; arms(-0.3, -1.6 + 0.6 * k, 0.1); p[C.URX] = 0.3 * k; p[C.FRX] = -1.8; break;
    }
    case 'pitch-release': {
      const k = sstep(0.45, 0.85, u);
      p[C.SPY] = 0.45 - 0.9 * k; p[C.SPX] = 0.1 + 0.45 * k; legs(-0.1 - 0.9 * k, 0.3 + 0.6 * k, -0.05, 0.2);
      p[C.URX] = 0.3 - 2.2 * k; p[C.FRX] = -1.8 + 1.5 * k; p[C.URZ] = -0.2 - 0.2 * k; p[C.ULX] = -0.9 + 0.3 * k; p[C.FLX] = -1.2 + 0.6 * k; break;
    }
    case 'pitch-follow': p[C.SPX] = 0.5; p[C.SPY] = -0.45; p[C.URX] = -1.4; p[C.FRX] = -0.4; legs(-1.0, 0.9, -0.05, 0.2); p[C.ULX] = -0.6; p[C.FLX] = -0.6; break;
    case 'pitcher-ready': arms(-0.5, -1.1, 0.08); p[C.SPX] = 0.1 + br; break;
    case 'catcher-squat': legs(-1.45, 2.35, -1.45, 2.35, 0.35, -0.35); p[C.CR] = 1.3; p[C.SPX] = 0.25;
      p[C.ULX] = -0.95; p[C.FLX] = -0.75; p[C.ULZ] = 0.1; p[C.URX] = -0.3 + (u > 0.8 && o.pitch ? -0.5 : 0); p[C.FRX] = -0.9; break;
    case 'catcher-stand': p[C.CR] = 0.3; arms(-0.4, -0.8, 0.2); break;
    case 'batter-load': {
      const w = Math.sin(t * 5 + ph) * 0.08;
      p[C.CR] = 0.35; p[C.SPY] = -0.35; legs(-0.35, 0.55, -0.3, 0.5, 0.25, -0.25);
      arms(-1.15 + w, -0.9, 0.25); p[C.URX] = -1.35 + w; break;
    }
    case 'batter-swing': case 'batter-follow': {
      const k = act === 'batter-follow' ? 1 : sstep(0.7, 1, u);
      p[C.SPY] = -0.35 + 1.25 * k; p[C.CR] = 0.35 - 0.1 * k; arms(-1.15 - 0.2 * k, -0.9 + 0.5 * k, 0.25);
      legs(-0.35, 0.55, -0.3 + 0.3 * k, 0.5 - 0.3 * k, 0.25, -0.25); break;
    }
    case 'runner-sprint': p[C.LEAN] = 0.16; p[C.SPX] = 0.3; break;
    case 'round-bag': p[C.LEAN] = 0.14; p[C.ROLL] = clamp(-o.lat * 0.1, -0.4, 0.4); p[C.SPX] = 0.32; break;
    case 'slide': legs(-1.35, 0.15, -0.9, 1.7, 0.15, -0.05); p[C.LEAN] = -0.75; p[C.LIFT] = -0.0; arms(-0.9, -0.3, 0.8); p[C.SPX] = -0.3; break;
    case 'lead-off': p[C.CR] = 0.3; legs(-0.3, 0.5, -0.3, 0.5, 0.35, -0.35); arms(-0.35, -0.8, 0.3); break;
    case 'fielder-ready': p[C.CR] = 0.5; p[C.SPX] = 0.45; legs(-0.5, 0.85, -0.5, 0.85, 0.3, -0.3); arms(-0.45, -0.75, 0.3); break;
    case 'fielder-chase': p[C.LEAN] = 0.1; break;
    case 'glove-scoop': legs(-0.9, 1.3, -0.5, 1.0, 0.3, -0.3); p[C.SPX] = 0.7; p[C.ULX] = -0.35 - 0.3 * u; p[C.FLX] = -0.2; p[C.ULZ] = 0.2; p[C.URX] = -0.5; p[C.FRX] = -0.6; break;
    case 'crow-hop': legs(-0.5, 0.7, -0.9 * Math.sin(clamp(u / 0.45, 0, 1) * Math.PI), 1.1); p[C.SPY] = 0.5; p[C.URX] = 0.4; p[C.FRX] = -1.7; p[C.URZ] = -0.6; p[C.ULX] = -0.8; p[C.FLX] = -0.9; break;
    case 'field-throw': {
      const k = sstep(0.45, 0.9, u);
      p[C.SPY] = 0.5 - 0.9 * k; p[C.SPX] = 0.3 * k; p[C.URX] = 0.4 - 2.0 * k; p[C.FRX] = -1.7 + 1.3 * k; p[C.URZ] = -0.6 + 0.5 * k; legs(-0.6 * k, 0.6, -0.2, 0.4); break;
    }
    case 'bb-celebrate': arms(-2.6 + Math.sin(t * 7 + ph) * 0.25, -0.3, 0.3); p[C.LIFT] = Math.max(0, Math.sin(t * 8 + ph)) * 0.15; break;
    case 'dugout': arms(-0.15 + br, -0.5, 0.15); break;
    // ---------------- basketball
    case 'dribble': case 'dribble-drive': {
      const bnc = Math.sin(t * 7.5 + (o.side || 0));
      const drive = act === 'dribble-drive';
      p[C.CR] = drive ? 0.5 : 0.38;
      p[C.SPX] = drive ? 0.42 : 0.25;
      p[C.URX] = -0.35 + bnc * 0.28; p[C.FRX] = -0.35 - Math.max(0, -bnc) * 0.3; p[C.URZ] = -0.25;
      p[C.ULX] = -0.75; p[C.FLX] = -1.0; p[C.ULZ] = 0.55; p[C.ULY] = 0.3;   // off arm protects the ball
      if (drive) p[C.LEAN] = 0.1;
      break;
    }
    case 'chest-pass': p[C.CR] = 0.25; arms(-1.25, -0.35, 0.12); p[C.SPX] = 0.15; break;
    case 'receive': arms(-1.0, -0.6, 0.2); break;
    case 'shot-dip': p[C.CR] = 0.7; legs(-0.75, 1.25, -0.75, 1.25); arms(-0.9, -1.5, 0.1); p[C.SPX] = 0.2; break;
    case 'shot-rise': {
      const k = sstep(0.35, 0.7, u);
      p[C.LIFT] = Math.sin(k * Math.PI * 0.5) * 0.42; legs(-0.75 + 0.6 * k, 1.25 - 0.9 * k, -0.75 + 0.6 * k, 1.25 - 0.9 * k);
      arms(-0.9 - 1.7 * k, -1.5 + 0.9 * k, 0.1); p[C.SPX] = 0.2 - 0.25 * k; break;
    }
    case 'shot-release': {
      const k = sstep(0.7, 1, u);
      p[C.LIFT] = 0.42 * (1 - sstep(0.75, 1, u)); legs(-0.15, 0.35 + 0.2 * k, -0.15, 0.35 + 0.2 * k);
      p[C.URX] = -2.6 - 0.15 * k; p[C.FRX] = -0.6 + 0.45 * k; p[C.ULX] = -2.3; p[C.FLX] = -0.5;   // gooseneck follow-through
      p[C.URZ] = -0.1; p[C.ULZ] = 0.15; break;
    }
    case 'takeoff': {
      const k = sstep(0, 0.45, u);
      p[C.CR] = 0.55 * (1 - k); p[C.LIFT] = 0.55 * k; legs(-0.6 + 0.2 * k, 1.0 - 0.3 * k, 0.35 * k, 0.9);
      p[C.URX] = -1.2 - 1.6 * k; p[C.FRX] = -0.8; p[C.ULX] = -0.8 - 0.6 * k; p[C.FLX] = -0.9; p[C.LEAN] = 0.12; break;
    }
    case 'layup-extend': p[C.LIFT] = 0.55 * (1 - sstep(0.6, 1, u)); p[C.URX] = -2.9; p[C.FRX] = -0.1; p[C.ULX] = -1.2; p[C.FLX] = -0.8; legs(-0.5, 0.9, 0.3, 0.5); break;
    case 'dunk-slam': {
      const k = sstep(0.45, 0.8, u);
      p[C.LIFT] = 0.62 * (1 - sstep(0.7, 1, u)); arms(-2.95 + 0.9 * k, -0.1 - 0.6 * k, 0.2); legs(-0.7 * (1 - k) - 0.2, 1.2 * (1 - k) + 0.3, -0.3, 0.6); break;
    }
    case 'ft-routine': {
      const bnc = Math.abs(Math.sin(t * 5 + ph));
      p[C.CR] = 0.15 + bnc * 0.12; arms(-0.55 - bnc * 0.2, -0.9, 0.12); p[C.HX] = 0.1; break;
    }
    case 'ft-release': {
      const k = sstep(0.4, 0.9, u);
      p[C.CR] = 0.3 * (1 - k); p[C.LIFT] = 0.12 * Math.sin(k * Math.PI); arms(-0.8 - 1.8 * k, -1.2 + 0.9 * k, 0.1); p[C.FRX] = -1.2 + 1.0 * k; break;
    }
    case 'lane-wait': p[C.CR] = 0.3; arms(-0.3, -0.7, 0.25);
      if (o.boxout) { arms(-0.2, -1.3, 0.95); p[C.SPX] = 0.2; }
      break;
    case 'def-stance': case 'def-shuffle': {
      const sh = act === 'def-shuffle' ? Math.sin(t * 9 + ph) * 0.12 : 0;
      p[C.CR] = 0.55; legs(-0.55 + sh, 0.95, -0.55 - sh, 0.95, 0.42, -0.42); p[C.SPX] = 0.35;
      p[C.ULX] = -0.35 + Math.sin(t * 4 + ph) * 0.15; p[C.URX] = -1.3 + Math.sin(t * 4.6 + ph) * 0.2;
      p[C.FLX] = -0.4; p[C.FRX] = -0.3; p[C.ULZ] = 0.85; p[C.URZ] = -0.9; break;
    }
    case 'box-out': legs(-0.5, 0.9, -0.5, 0.9, 0.45, -0.45); p[C.CR] = 0.5; arms(-0.25, -1.35, 1.0); p[C.SPX] = 0.2; break;
    case 'rebound-grab': {
      const k = sstep(0.2, 0.7, u);
      p[C.LIFT] = 0.45 * Math.sin(clamp(u, 0, 1) * Math.PI); arms(-2.8 + 1.3 * k, -0.2 - 1.0 * k, 0.2); legs(-0.3, 0.6, -0.3, 0.6); break;
    }
    case 'bball-celebrate': arms(-2.2 + Math.sin(t * 8 + ph) * 0.35, -1.3, 0.25); break;
    case 'ready': p[C.CR] = 0.28 + br; arms(-0.3, -0.8, 0.25); break;
    // ---------------- hockey
    case 'faceoff-crouch': p[C.CR] = 0.7; p[C.SPX] = 0.6; arms(-0.8, -0.5, 0.15); break;
    case 'skate-ready': p[C.CR] = 0.4; break;
    case 'stickhandle': case 'stickhandle-skate': {
      const sw = Math.sin(t * 6.5 + ph);
      p[C.URX] = -0.55; p[C.FRX] = -0.5 + sw * 0.1; p[C.ULX] = -0.75 + sw * 0.12; p[C.FLX] = -0.7; p[C.SPY] = sw * 0.12; break;
    }
    case 'receive-pass': p[C.ULX] = -0.85; p[C.FLX] = -0.6; p[C.SPY] = 0.15; break;
    case 'shot-backswing': {
      const k = sstep(0, 0.4, u);
      p[C.SPY] = 0.55 * k; p[C.URY] = 0.4 * k; p[C.URX] = -0.3; p[C.FRX] = -0.4; p[C.ULX] = -0.6; p[C.FLX] = -0.6; legs(-0.5, 0.9, -0.3, 0.7, 0.25, -0.25); break;
    }
    case 'shot-follow': {
      const k = sstep(0.4, 0.9, u);
      p[C.SPY] = 0.55 - 1.0 * k; p[C.URX] = -0.3 - 1.3 * k; p[C.FRX] = -0.4 + 0.2 * k; p[C.ULX] = -0.6 - 1.2 * k; p[C.FLX] = -0.6;
      legs(-0.5 - 0.3 * k, 0.9, -0.3 + 0.4 * k, 0.5, 0.25, -0.25); break;
    }
    case 'check-brace': p[C.SPX] = 0.45; p[C.LEAN] = 0.2; arms(-0.8, -1.1, 0.15); break;
    case 'checked-down': break;
    case 'goal-stick-raise': arms(-2.6 + Math.sin(t * 5 + ph) * 0.12, -0.2, 0.35); p[C.LIFT] = 0; break;
    case 'goal-hug': arms(-1.2, -1.3, 0.1); p[C.SPX] = 0.2; break;
    case 'goalie-stance': p[C.CR] = 0.75; p[C.SPX] = 0.4; p[C.ULX] = -0.6; p[C.FLX] = -0.9; p[C.URX] = -0.5; p[C.FRX] = -0.5; break;
    case 'goalie-butterfly': {
      const k = sstep(0.3, 0.7, u);
      legs(-0.3, 2.4 * k + 1.0, -0.3, 2.4 * k + 1.0, 0.9 * k + 0.1, -0.9 * k - 0.1); p[C.CR] = 0.8 + 0.5 * k;
      arms(-0.9, -0.6, 0.5); p[C.SPX] = 0.3; break;
    }
    case 'goalie-glove': p[C.CR] = 0.7; p[C.ULX] = -2.1; p[C.FLX] = -0.9; p[C.ULZ] = 0.7; p[C.URX] = -0.5; p[C.FRX] = -0.5; p[C.SPX] = 0.3; break;
    case 'goalie-beaten': p[C.CR] = 0.6; p[C.HX] = 0.35; arms(-0.3, -0.5, 0.3); break;
    // ---------------- shared
    case 'run': break;
    case 'idle': default: p[C.SPX] = br; break;
  }
  return p;
}

// ---------------------------------------------------------------- Court Pong
// mode: 'ready' | 'play' | 'cheer' | 'serve' | 'swing' | 'lunge'
export function pongPose(p, mode, t, ph, k) {
  p.fill(NaN);
  const bounce = Math.abs(Math.sin(t * 3.4 + ph));
  if (mode === 'cheer') {
    const w = Math.sin(t * 9 + ph) * 0.25;
    p[C.URX] = -2.6 + w; p[C.FRX] = -1.4; p[C.URZ] = -0.3; p[C.ULX] = -1.2; p[C.FLX] = -1.5; p[C.ULZ] = 0.4;
    p[C.LIFT] = Math.max(0, Math.sin(t * 7 + ph)) * 0.14; p[C.CR] = 0.1;
    return p;
  }
  if (mode === 'serve') {
    const toss = sstep(0, 0.6, k), hit = sstep(0.6, 1, k);
    p[C.ULX] = -0.5 - 2.2 * toss + 0.8 * hit; p[C.FLX] = -0.3; p[C.ULZ] = 0.3;
    p[C.URX] = -0.8 - 1.9 * toss + 0.6 * hit; p[C.FRX] = -1.6 + 1.2 * hit; p[C.URZ] = -0.4;
    p[C.SPY] = -0.4 * toss + 0.8 * hit; p[C.SPX] = -0.15 * toss + 0.3 * hit; p[C.CR] = 0.3 - 0.15 * toss;
    return p;
  }
  if (mode === 'swing') {
    const sw = Math.sin(clamp(k, 0, 1) * Math.PI * 2 - Math.PI / 2);   // backswing -> contact -> follow-through
    p[C.CR] = 0.42; p[C.SPX] = 0.2; p[C.SPY] = sw * 0.45;
    p[C.URX] = -0.9 - sw * 0.35; p[C.URZ] = -0.35 - sw * 0.6; p[C.URY] = sw * 0.5; p[C.FRX] = -0.6 - Math.abs(sw) * 0.3;
    p[C.ULX] = -0.6 + sw * 0.2; p[C.ULZ] = 0.4; p[C.FLX] = -0.6;
    legsFor(p, -0.45, 0.75);
    return p;
  }
  if (mode === 'lunge') {
    p[C.CR] = 0.5; p[C.ROLL] = 0.22;
    p[C.URX] = -1.1; p[C.URZ] = -1.2; p[C.FRX] = -0.2; p[C.ULX] = -0.4; p[C.ULZ] = 0.7; p[C.FLX] = -0.4;
    p[C.SPZ] = 0.2; legsFor(p, -0.7, 1.0, -0.3, 0.5, 0.55, -0.2);
    return p;
  }
  // ready / play: athletic bounce on the balls of the feet, knees bent, racket up in front
  const live = mode === 'play';
  const step = live ? Math.sin(t * 8.5 + ph) : 0;
  p[C.CR] = 0.38 + bounce * (live ? 0.08 : 0.05);
  p[C.SPX] = 0.22;
  p[C.TLX] = -0.4 + step * 0.35; p[C.TRX] = -0.4 - step * 0.35; p[C.SLX] = 0.7 - step * 0.3; p[C.SRX] = 0.7 + step * 0.3; p[C.TLZ] = 0.22; p[C.TRZ] = -0.22;
  p[C.URX] = -0.85 + Math.sin(t * 2.2 + ph) * 0.06; p[C.URZ] = -0.35; p[C.FRX] = -1.05;
  p[C.ULX] = -0.7; p[C.ULZ] = 0.3; p[C.FLX] = -1.0;
  return p;
}
function legsFor(p, tl, sl, tr = tl, sr = sl, zl = 0.25, zr = -0.25) { p[C.TLX] = tl; p[C.SLX] = sl; p[C.TRX] = tr; p[C.SRX] = sr; p[C.TLZ] = zl; p[C.TRZ] = zr; }

export const CHANNEL_NAMES = KEYS;
