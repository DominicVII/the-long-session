// The one world clock. Shops, schools, the two academies, the Kings Bend Ground, the house, the weather, the street's
// talk, the sounds of town and the evening news all read the same minute, day and sky from here, so nothing keeps a
// clock of its own. Also the town's memory of what happened lately (milestones): the Courier prints it, people talk
// about it, and the news desk argues over it.
import { bus, dateOf } from '../util.js';
import { COLLEGE } from '../world/college.js';

export function pulse(G) {
  const s = G.career?.s || {}, raw = G.clock?.minute ?? 720, minute = ((raw % 1440) + 1440) % 1440, hour = Math.floor(minute / 60);
  const dt = dateOf(s.day || 1, G.seed?.clock?.year0 || 1812), sunday = dt.weekday === 'Sunday', holiday = !!dt.holiday;
  const weather = G.sky?.wKey || 'clear', wet = weather === 'rain' || weather === 'storm';
  const phase = minute < 5 * 60 || minute >= 22 * 60 ? 'night' : hour < 8 ? 'early morning' : hour < 12 ? 'morning' : hour < 14 ? 'midday' : hour < 17 ? 'afternoon' : 'evening';
  return { day: s.day || 1, minute, hour, phase, weather, wet, season: dt.season, weekday: dt.weekday, holiday,
    shopsOpen: minute >= 8 * 60 && minute < (sunday ? 13 * 60 : 19 * 60),
    schoolIn: !sunday && dt.weekday !== 'Saturday' && !holiday && minute >= 8 * 60 + 30 && minute < 15 * 60 + 30,
    drill: !sunday && !holiday && minute >= 8 * 60 && minute < 17 * 60,
    leagueNight: minute >= 17 * 60 && minute < 22 * 60 };
}
export function pulseLine(G) {
  const P = pulse(G);
  return `The town this hour: ${P.weekday} ${P.phase}, ${P.season}, ${P.weather} weather. Shops ${P.shopsOpen ? 'open' : 'shut'}, school ${P.schoolIn ? 'in' : 'out'}${P.leagueNight ? ', the League is on tonight' : ''}.`;
}

// something that happened, kept once and heard everywhere: the wire (and so the radio and the Courier), talk, the desk
export function milestone(G, t, paper = 'The Esopus Courier') {
  const s = G.career.s, L = (s.milestones ||= []);
  if (L.some((m) => m.t === t && m.d === s.day)) return;
  L.unshift({ d: s.day, t }); if (L.length > 24) L.length = 24;
  G.career.wire(t, paper); bus.emit('milestone', t);
}
export const recentMilestones = (G, days = 6) => (G.career.s.milestones || []).filter((m) => G.career.s.day - m.d <= days);
export function townLine(G, r = Math.random) {
  const M = recentMilestones(G), P = pulse(G), pick = (a) => a[Math.floor(r() * a.length)];
  const lines = [];
  if (M.length) { const m = pick(M); lines.push(`Did you hear? ${m.t}.`, `They are still on about it: ${m.t.charAt(0).toLowerCase() + m.t.slice(1)}.`); }
  if (P.wet) lines.push(P.weather === 'storm' ? 'Shutters down early in this. The carts are all in.' : 'Coats on. It has not let up.');
  if (P.season === 'winter') lines.push('Every chimney on the street is going. You can smell it.');
  if (P.leagueNight) lines.push('Are you going down to the Ground? They start at six.');
  if (P.schoolIn && P.minute > 15 * 60) lines.push('The school will be out any minute.');
  return lines.length ? pick(lines) : null;
}

// the sounds that carry across town on the clock: the school bell, reveille and retreat from the parade ground
export function startPulse(G) {
  if (G._pulse) return; G._pulse = true;
  let last = null;
  (G.tickers ||= []).push(() => {
    const P = pulse(G), q = P.day * 96 + Math.floor(P.minute / 15);
    if (q === last) return;
    const first = last == null, stepped = !first && q - last === 1; last = q;
    bus.emit('pulse', P);
    if (!stepped || G.ui?.busy) return;   // a jump (sleep, travel) does not ring the bells it skipped
    const p = G.player?.body?.pos; if (!p) return;
    const sq = COLLEGE.sq, cx = (sq.x0 + sq.x1) / 2, cz = (sq.z0 + sq.z1) / 2, d = Math.hypot(p.x - cx, p.z - cz);
    const at = (h, m = 0) => Math.floor(P.minute / 15) === h * 4 + m / 15;
    if (d < 260 && P.drill && (at(8) || at(16, 45))) bus.emit('sfx', 'bugle');
    const school = G.B?.rooms && /district|town|esopus/i.test(String(G.room?.key || ''));
    if (school && P.weekday !== 'Sunday' && P.weekday !== 'Saturday' && !P.holiday && (at(8, 30) || at(15, 30))) bus.emit('sfx', 'schoolbell');
  });
}
