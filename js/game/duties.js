// The cabinet's day. Each member of the government has a post and a timetable: the Attorney General argues the
// Republic's cases before the High Court when it sits; the Treasury goes before the committee when a bill costs
// money; State sees the envoys and keeps the lines in the Situation Room; the press secretary briefs the press
// room morning, noon and afternoon; the political director works the House; the Chief of Staff keeps the corridor.
// The structure is always there. Whether they keep it is theirs: someone runs late, someone skips a briefing to
// stay at their desk, and you can see who did what on the phone.
import { rng, clamp, fmtTime } from '../util.js';

const Y = 3, YB = -2;
// where the duties are done
const AT = {
  court: { x: -18.6, y: Y, z: -45.6, yaw: Math.PI, room: 'the High Court', work: 'resp' },
  witness: { x: 18.5, y: Y, z: -11.8, yaw: Math.PI, room: 'the committee room', work: 'witness' },
  press: { x: 31.2, y: Y, z: 20.4, yaw: 0, room: 'the Press Room' },
  sitroom: { x: -44.2, y: YB, z: -17.2, yaw: Math.PI / 2, room: 'the Situation Room' },
  corridor: { x: 18.2, y: Y, z: 2.6, yaw: Math.PI, room: 'the corridor' },
  corridorW: { x: 28.2, y: Y, z: -2.6, yaw: 0, room: 'the corridor by the chamber' },
  caucusDoor: { x: -30, y: Y, z: 46.2, yaw: 0, room: 'outside the Caucus Room' },
  envoys: { x: 30.4, y: Y, z: 3.4, yaw: -Math.PI / 2, room: 'the corridor, with the envoys' },
};
// the posts: what the head of state's staff become in government, and their day (hours are from, to)
export const POSTS = {
  legal: { title: 'Attorney General', day: [[9.85, 12, 'court', 'arguing the Republic\u2019s case before the High Court'], [13.4, 16.5, 'court', 'arguing before the High Court, the afternoon list']] },
  econ: { title: 'Secretary of the Treasury', day: [[9.5, 11.5, 'witness', 'before the committee, on what the bill costs', (s) => !!s.bill && s.bill.stage === 'committee'], [14, 15, 'corridor', 'with the Speaker\u2019s people about the appropriations']] },
  foreign: { title: 'Secretary of State', day: [[9, 10, 'sitroom', 'reading the night\u2019s cables in the Situation Room'], [11, 12, 'envoys', 'seeing the envoys in the corridor'], [15, 16, 'sitroom', 'on the direct lines to the foreign capitals']] },
  press: { title: 'Press Secretary', day: [[9, 9.6, 'press', 'the morning briefing in the Press Room'], [12, 12.5, 'press', 'the noon briefing'], [16, 16.5, 'press', 'the afternoon briefing']] },
  polit: { title: 'Political Director', day: [[10, 12, 'corridorW', 'working the House members outside the chamber', (s) => !!s.bill && !s.whip?.result], [14, 16, 'caucusDoor', 'counting heads outside the Caucus Room', (s) => !!s.bill && !s.whip?.result]] },
  chief: { title: 'Chief of Staff', day: [[10.5, 11.25, 'corridor', 'keeping the corridor: who wants a minute with you'], [14.5, 15.25, 'corridor', 'the afternoon corridor']] },
};

const hourOf = (m) => ((m % 1440) + 1440) % 1440 / 60;

// today's plan for one person: each block kept, late, or skipped, decided once in the morning by their own nature
function planFor(G, n) {
  const s = G.career.s, P = POSTS[n.staff?.k]; if (!P) return null;
  const key = n.staff.k + ':' + s.day; s.duty ||= {}; if (s.duty._day !== s.day) s.duty = { _day: s.day };
  if (s.duty[n.staff.k]) return s.duty[n.staff.k];
  const r = rng('duty:' + key), rel = (G.career.rel?.('staff:' + n.staff.k)?.[0] ?? 20);
  const skipP = clamp(0.1 - rel / 800 + (r() - 0.5) * 0.06, 0.03, 0.25);
  const blocks = P.day.map(([a, b, at, what, when]) => {
    const due = !when || when(s);
    const fate = !due ? 'none' : r() < skipP ? 'skip' : r() < 0.18 ? 'late' : 'keep';
    return { a, b, at, what, fate, late: fate === 'late' ? 0.15 + r() * 0.35 : 0 };
  });
  return (s.duty[n.staff.k] = { title: P.title, blocks });
}

export function startDuties(G) {
  const cast = G.cast; if (!cast || cast._duties) return; cast._duties = true;
  cast.duties = (n, m) => {
    if (n.role !== 'staff' || !G.isHead) return null;
    const pl = planFor(G, n); if (!pl) return null;
    const h = hourOf(m);
    n.title = pl.title;
    for (const B of pl.blocks) {
      if (B.fate === 'none' || B.fate === 'skip' || h < B.a + B.late || h >= B.b) continue;
      const A = AT[B.at]; if (!A) continue;
      n.doing = B.what; n.work = A.work || null;
      return { type: 'spot', key: 'duty:' + n.staff.k + ':' + B.at, x: A.x, y: A.y, z: A.z, yaw: A.yaw };
    }
    if (n.work) n.work = null;
    n.doing = null;
    const skipped = pl.blocks.find((B) => B.fate === 'skip' && h >= B.a && h < B.b);
    if (skipped) n.doing = `meant to be ${skipped.what.replace(/^the /, 'at the ')}, but stayed at their desk`;
    return null;
  };
}

// the Republic's counsel at the Court when the government is not yours: a standing Attorney General with a name
export function attorneyGeneral(G) {
  const s = G.career.s;
  if (G.isHead) { const n = G.cast.list.find((x) => x.staff?.k === 'legal'); return n ? { name: n.name, n } : null; }
  if (!s.agName) { const r = rng('ag:' + (G.seed.from?.seedNo ?? 0)), F = ['Margaretha', 'Julian', 'Odile', 'Hendrik', 'Cecily', 'Anselm', 'Wilhelmina', 'Laurens'], L = ['Vanderhoef', 'Castellan', 'Oakes', 'Brandvold', 'Merrow', 'Thorne', 'Ashdown', 'Kessel']; s.agName = `${F[Math.floor(r() * F.length)]} ${L[Math.floor(r() * L.length)]}`; }
  return { name: s.agName, n: null };
}

// the day of the government, for the phone
export function dutiesView(G, body, el) {
  const s = G.career.s, h = hourOf(G.clock.minute);
  if (!G.isHead) {
    const ag = attorneyGeneral(G);
    body.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', opacity: 0.7, margin: '14px 0 4px' } }, 'THE GOVERNMENT'), el('p', { class: 'note' }, `The ${G.headTitle}'s Attorney General, ${ag.name}, argues the Republic's cases before the High Court at 10 am and 1:30 pm.`));
    return;
  }
  body.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', opacity: 0.7, margin: '14px 0 4px' } }, 'YOUR CABINET TODAY'));
  for (const n of G.cast.list.filter((x) => x.role === 'staff' && POSTS[x.staff?.k])) {
    const pl = planFor(G, n); if (!pl) continue;
    const rows = pl.blocks.filter((B) => B.fate !== 'none').map((B) => {
      const past = h >= B.b, now = h >= B.a && h < B.b;
      const mark = B.fate === 'skip' ? (h >= B.a ? 'skipped it' : '') : B.fate === 'late' && h >= B.a ? `late by ${Math.round(B.late * 60)} min` : past ? 'done' : now ? 'now' : '';
      return `${fmtTime(B.a * 60)}\u2013${fmtTime(B.b * 60)} \u00b7 ${B.what}${mark ? ' \u00b7 ' + mark : ''}`;
    });
    body.append(el('div', { class: 'item' }, el('div', null, `${pl.title}, ${n.name}`), el('div', { class: 'note', style: { whiteSpace: 'pre-line' } }, rows.length ? rows.join('\n') : 'Nothing on the calendar today; at their desk.'), el('div', { class: 'note' }, `Now: ${n.doing || 'at their desk'}`)));
  }
}
