// Faith in the Republic. Each confession has a fervour (how hot it burns this season) and a flock in every state.
// Fervour moves by itself: a revival in one county, a scandal in a chancery, a preacher who walks out of a meeting
// and takes half of it with him to found something new. A burning faith moves the mood of the states where it is
// strong. The Consular Rite keeps the First Consul's precepts at the bronze in the statuary corridor; it meets on
// Sunday mornings at the parish in Esopus, and you may sit in, or stand and say a word, or not go at all.
import { rng, clamp, bus, el, dateOf } from '../util.js';
import { CREEDS } from './topics.js';

const MAIN = ['consul', 'latin', 'kerk', 'flame', 'circle', 'poll', 'green', 'study', 'self'];
export function faithOf(G) {
  const s = G.career.s;
  if (!s.faith) {
    const r = rng('faith:' + (G.seed.from?.seedNo ?? 0)), F = s.faith = { fervour: {}, flock: {}, sects: [], news: [], went: [] };
    for (const k of MAIN) F.fervour[k] = +(k === 'consul' ? 0.62 : 0.35 + r() * 0.3).toFixed(2);
    for (const st of G.seed.states || []) {
      const f = {}, main = st.creed && CREEDS[st.creed] ? st.creed : 'consul'; f[main] = 0.5 + r() * 0.15;
      let left = 1 - f[main]; const others = MAIN.filter((k) => k !== main).sort(() => r() - 0.5).slice(0, 3);
      others.forEach((k, i) => { const v = i === 2 ? left : left * (0.3 + r() * 0.4); f[k] = (f[k] || 0) + v; left -= v; });
      if ((f.consul || 0) < 0.12) f.consul = 0.12;   // the Rite has a congregation in every state
      const t = Object.values(f).reduce((a, b) => a + b, 0); for (const k in f) f[k] = +(f[k] / t).toFixed(3);
      F.flock[st.n] = f;
    }
  }
  return s.faith;
}
const nameOf = (k, F) => CREEDS[k]?.t || F?.sects?.find((x) => x.k === k)?.t || k;
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function news(G, t) { const F = faithOf(G); F.news.unshift(`Day ${G.career.s.day}: ${t}`); if (F.news.length > 30) F.news.length = 30; }

// a day: fervour drifts; now and then something happens in a pulpit somewhere
function faithDay(G) {
  const F = faithOf(G), C = G.career, s = C.s, r = rng('faithday:' + s.day), states = G.seed.states || [];
  for (const k in F.fervour) F.fervour[k] = +clamp(F.fervour[k] + (r() - 0.5) * 0.03 + (0.45 - F.fervour[k]) * 0.01, 0.05, 1).toFixed(3);
  const roll = r();
  if (roll < 0.05) {   // a revival
    const st = states[Math.floor(r() * states.length)], fl = F.flock[st?.n] || {}, k = Object.entries(fl).sort((a, b) => b[1] - a[1])[0]?.[0] || 'consul';
    F.fervour[k] = clamp(F.fervour[k] + 0.1, 0, 1); fl[k] = clamp((fl[k] || 0) + 0.03, 0, 1);
    const t = `A revival in ${st?.n}: ${nameOf(k, F)} fills its halls three nights running.`; news(G, t); C.wire?.(t, 'The Republic Record'); C.nudge?.('mood', 0.4, -50, 50);
  } else if (roll < 0.08) {   // a scandal
    const k = MAIN[Math.floor(r() * MAIN.length)]; F.fervour[k] = clamp(F.fervour[k] - 0.12, 0.05, 1);
    const t = `${cap(nameOf(k, F))} is shaken: a treasurer, a missing collection, and a long statement from the pulpit.`; news(G, t); C.wire?.(t, 'The Wire'); C.nudge?.('mood', -0.3, -50, 50);
  } else if (roll < 0.095 && F.sects.length < 6) {   // a schism: someone walks out and takes people with them
    const st = states[Math.floor(r() * states.length)], fl = F.flock[st?.n] || {}, from = Object.entries(fl).sort((a, b) => b[1] - a[1])[0]?.[0] || 'consul';
    const word = ['Reformed', 'Free', 'Plain', 'Second', 'Upper Room', 'Lantern'][Math.floor(r() * 6)], k = 'sect' + s.day;
    const t0 = `the ${word} ${CREEDS[from]?.adj || 'Faithful'} Fellowship of ${st?.n}`;
    F.sects.push({ k, t: t0, from, st: st?.n, d: s.day }); F.fervour[k] = 0.7; const take = (fl[from] || 0) * 0.25; fl[from] -= take; fl[k] = take;
    const t = `A walk-out in ${st?.n}: a preacher leaves ${nameOf(from, F)} and founds ${t0}. A quarter of the flock go with them.`; news(G, t); C.wire?.(t, 'The Republic Record');
  }
}

// kneeling at the bronze warms the Rite a little, and the Rite notices who kneels
export function knelt(G) { const F = faithOf(G); F.fervour.consul = clamp((F.fervour.consul || 0.5) + 0.01, 0, 1); }

// the Sunday meeting: sit in, and perhaps stand and say a word
export async function sundayMeeting(G) {
  const F = faithOf(G), C = G.career, s = C.s, ui = G.ui, L = G.seed.lore || {}, r = rng('sunday:' + s.day);
  if ((F.went || []).includes(s.day)) { G.ui.toast('You were at the meeting this morning.'); return; }
  const precepts = (L.rite || []).map((x) => x.t).filter(Boolean), pre = precepts.length ? precepts[Math.floor(r() * precepts.length)] : 'Keep your word, keep your accounts, and keep Sunday.';
  const elder = ['Elder Maartje Visser', 'Elder Joost Brouwer', 'Elder Hester Lowell', 'Elder Anders Berg'][Math.floor(r() * 4)];
  const bread = Number(s.bread || 2.6).toFixed(2), fv = F.fervour.consul || 0.5;
  const temper = fv > 0.7 ? 'The hall is full, and hot; people are standing at the back.' : fv < 0.35 ? 'The hall is half empty. The ones who came sit near the front.' : 'The usual faces, the usual pews.';
  await ui.say({ name: elder, role: 'The Sunday meeting of the Consular Rite, Esopus', line: `${temper} The elder reads the precept for the week: \u201c${pre}\u201d`, choices: [{ t: 'Listen' }] });
  await ui.say({ name: elder, role: 'The address', line: `\u201cGod is the Most High and Christ is King, and the First Consul was a man under God who wrote down what he had learned. Bread is ${bread} this week. Some of you are counting coins at the counter. The precept is not a comfort to a hungry child; it is an instruction to the rest of us.\u201d`, choices: [{ t: 'Listen' }] });
  const i = await ui.say({ name: elder, role: 'The floor is open', line: '\u201cDoes anyone have a word for the meeting?\u201d Heads turn your way, then politely away.', choices: [{ t: 'Stand and say a word about the week', sub: 'They will remember what you say' }, { t: 'Stay seated, and sing with them' }, { t: 'Slip out before the hymn' }] });
  ui.endTalk();
  F.went = [...(F.went || []).slice(-20), s.day];
  if (i === 0) {
    const ok = r() < 0.45 + (s.approval - 50) / 150 + fv * 0.2;
    C.nudge('approval', ok ? 1.2 : -0.8, 0, 100); s.standing = clamp((s.standing || 50) + (ok ? 1 : -1), 0, 100); F.fervour.consul = clamp(fv + (ok ? 0.02 : -0.01), 0, 1);
    await ui.say({ name: 'The meeting', role: 'Esopus', line: ok ? 'You keep it short and you do not ask for anything. Afterwards three people shake your hand on the steps and one asks you to look at a roof.' : 'It sounds like a speech. A woman in the second row looks at her shoes the whole way through. Nobody says anything about it on the steps, which is worse.', choices: [{ t: 'Go out into the day' }] }); ui.endTalk();
    C.log(ok ? 'You spoke at the Sunday meeting in Esopus, and it was taken well.' : 'You spoke at the Sunday meeting in Esopus. It sounded like a speech.', 'rite');
  } else if (i === 1) { C.nudge('approval', 0.5, 0, 100); s.standing = clamp((s.standing || 50) + 0.5, 0, 100); F.fervour.consul = clamp(fv + 0.01, 0, 1); C.log('You sat in on the Sunday meeting in Esopus.', 'rite'); G.ui.toast('People see you there. Nobody makes anything of it, which is the point.'); }
  else { C.nudge('approval', -0.2, 0, 100); C.log('You left the Sunday meeting early.', 'rite'); }
  G.clock.minute += 60;
}
export const sundayOpen = (G) => { const D = dateOf(G.career.s.day), m = ((G.clock.minute % 1440) + 1440) % 1440; return D.weekday === 'Sunday' && m >= 10 * 60 && m < 12.5 * 60; };

export function startFaith(G) { faithOf(G); bus.on('newday', () => { try { faithDay(G); } catch (e) { console.warn('faith', e); } }); }

// the phone page
export function faithView(G, b) {
  const F = faithOf(G), home = G.career.s.officeState || G.seed.you?.state, fl = F.flock[home] || {};
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  const bar = (v, col) => el('div', { style: { height: '6px', borderRadius: '3px', background: 'rgba(255,255,255,.08)', marginTop: '3px' } }, el('div', { style: { width: Math.round(v * 100) + '%', height: '100%', borderRadius: '3px', background: col } }));
  b.append(el('h3', null, 'Faith'), el('p', { style: { opacity: 0.8, fontSize: '13px' } }, 'How hot each confession burns this season, and who keeps which in your state. The Consular Rite meets on Sunday mornings at the parish in Esopus.'));
  b.append(head('Fervour'));
  const all = [...MAIN, ...F.sects.map((x) => x.k)].filter((k) => F.fervour[k] != null).sort((a, c) => F.fervour[c] - F.fervour[a]);
  for (const k of all) b.append(el('div', { style: { padding: '4px 0' } }, el('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '13px' } }, el('span', null, cap(nameOf(k, F))), el('span', { style: { opacity: 0.7 } }, F.fervour[k] > 0.7 ? 'burning' : F.fervour[k] > 0.5 ? 'warm' : F.fervour[k] > 0.3 ? 'steady' : 'cooling')), bar(F.fervour[k], k === 'consul' ? '#c9a45c' : '#7f93b0')));
  b.append(head(`Who keeps what in ${home}`));
  for (const [k, v] of Object.entries(fl).sort((a, c) => c[1] - a[1])) b.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '2px 0' } }, el('span', null, cap(nameOf(k, F))), el('span', { style: { opacity: 0.75 } }, `${Math.round(v * 100)} in a hundred`)));
  if (F.news.length) { b.append(head('From the pulpits')); for (const t of F.news.slice(0, 10)) b.append(el('div', { style: { fontSize: '12.5px', padding: '3px 0', opacity: 0.85 } }, t)); }
}
