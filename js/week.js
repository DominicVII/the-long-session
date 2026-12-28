// The week has a shape. Monday to Friday the chambers sit; Friday's work ends when it is done; Saturday is district
// day, when members go home to their people; Sunday nothing is asked of anyone. Each working morning the day's
// sittings are laid out and you choose which you will attend. Ten minutes before each, you are brought to the room,
// with time to find your place and walk in with everyone else: not dropped into your chair.
import { dateOf, fmtTime, bus } from '../util.js';

export const weekdayOf = (day) => dateOf(day).weekday;
export const weekendOf = (day) => { const w = weekdayOf(day); return w === 'Saturday' ? 'sat' : w === 'Sunday' ? 'sun' : null; };

const ROOMS = {
  floor: { name: 'the House Floor', at: [2, 3, 31.4, 0] },
  senate: { name: 'the Senate', at: [9, 3, -34.5, Math.PI] },
  committee: { name: 'the hearing room', at: [23, 3, -8, Math.PI] },
  cabinet: { name: 'the Cabinet Room', at: [-30, 3, 19, -Math.PI / 2] },
  court: { name: 'the High Court', at: [-22, 3, -37.5, Math.PI] },
  caucus: { name: 'the Caucus Room', at: [-31, 3, 46.2, 0] },
};
const OFFICES = new Set(['house', 'senate', 'sov', 'pres']);

// what sits today that is yours to attend
export async function dayAhead(G) {
  const s = G.career.s, o = s.office, out = []; if (!OFFICES.has(o) || weekendOf(s.day)) return out;
  if (o === 'sov' || o === 'pres') out.push({ room: 'cabinet', h: 9, t: 'The cabinet meets', on: true });
  if (o === 'house' || o === 'sov' || o === 'pres') out.push({ room: 'floor', h: 10, t: 'The House sits (morning)', on: o === 'house' }, { room: 'floor', h: 14, t: 'The House sits (afternoon)', on: false });
  if (o === 'senate') out.push({ room: 'senate', h: 10, t: 'The Senate sits (morning)', on: true }, { room: 'senate', h: 14, t: 'The Senate sits (afternoon)', on: false });
  if (weekdayOf(s.day) === 'Tuesday' && (o === 'house' || o === 'senate' || o === 'sov')) { const pn = G.seed.parties?.[G.seed.you?.party]?.name || 'the party'; out.push({ room: 'caucus', h: 8.5, t: `${pn} meets in the Caucus Room`, on: true }); }
  try {
    const CM = await import('./committees.js'), mine = new Set(CM.mine(G));
    for (const x of CM.sittingsOn(G, s.day)) out.push({ room: 'committee', h: x.from, t: `The Committee on ${x.c.t}: ${CM.subjectOf(x)}`, on: mine.has(x.c.k), yours: mine.has(x.c.k) });
  } catch (e) { }
  const vt = (!s.bill?.stage || s.bill.stage === 'vote') && s.bill;
  if (vt && (o === 'house' || o === 'sov')) out.push({ room: 'floor', h: s.bill.voteHour || 17, t: `The House votes on the ${s.bill.title}`, on: o === 'house' });
  return out.sort((a, b) => a.h - b.h);
}

async function morningCard(G) {
  const s = G.career.s; if (s.attend?.day === s.day) return;
  const day0 = s.day, list0 = await dayAhead(G); if (s.day !== day0 || weekendOf(day0)) return;
  // only what is still ahead: a card that comes late (a long load, a jump in the clock) drops what has already happened
  const nowM = ((G.clock.minute % 1440) + 1440) % 1440; if (nowM >= 13 * 60) return; const list = list0.filter((x) => x.h * 60 > nowM - 5); if (!list.length) { s.attend = { day: s.day, list: [] }; return; }
  const { el } = await import('../util.js'), D = dateOf(day0);
  const pick = list.map((x) => ({ ...x }));
  const res = await G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, `${D.weekday}, ${D.dom} ${D.month}`), el('h2', null, 'The day ahead'),
      el('p', null, 'Tick what you will attend. Ten minutes before each you will be brought to the room, with time to find your place; the rest you can still walk in on.'));
    for (const x of pick) {
      const cb = el('input', { type: 'checkbox' }); cb.checked = x.on; cb.onchange = () => { x.on = cb.checked; };
      doc.append(el('label', { style: { display: 'flex', gap: '10px', alignItems: 'baseline', margin: '6px 0', cursor: 'pointer' } }, cb,
        el('span', { style: { minWidth: '68px', opacity: 0.8 } }, fmtTime(Math.round(x.h * 60))), el('span', null, x.t, x.yours ? el('span', { style: { opacity: 0.7, fontSize: '12px' } }, ' (your committee)') : '')));
    }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => done('ok') }, 'Keep these'), el('button', { class: 'btn', onclick: () => done('none') }, 'None today')));
  });
  s.attend = { day: s.day, list: res === 'ok' ? pick.filter((x) => x.on).map((x) => ({ room: x.room, h: x.h, t: x.t })) : [] };
}

export function startWeek(G) {
  let cardDay = -1, friDay = -1;
  const greet = () => {
    const s = G.career.s, w = weekendOf(s.day);
    if (w === 'sat') G.ui?.toast?.('Saturday: district day. The chambers do not sit; your people in Esopus will be glad to see you.');
    else if (w === 'sun') G.ui?.toast?.('Sunday. Nothing is asked of you today.');
  };
  // after every other morning hook has added its business, the weekend clears it again
  bus.on('newday', () => { setTimeout(() => { try { weekendGoals(G.career.s); } catch (e) { }
    try { const s = G.career.s; if (weekdayOf(s.day) === 'Tuesday' && ['house', 'senate', 'sov'].includes(s.office) && s.goals && !s.goals.some((g) => g.key === 'caucus')) s.goals.push({ key: 'caucus', t: `8:30 am \u00b7 ${G.seed.parties?.[G.seed.you?.party]?.name || 'The party'} meets in the Caucus Room`, room: 'caucus', done: false }); } catch (e) { } if (G.director) { G.director.boardKey = ''; G.director.drawBoard?.(); } }, 0); setTimeout(greet, 2500); });
  (G.tickers ||= []).push(() => {
    const s = G.career.s; if (!s) return; const m = ((G.clock.minute % 1440) + 1440) % 1440;
    // the morning card, once the player is up and nothing else is on the screen
    if (cardDay !== s.day && m >= 7 * 60 && m < 12 * 60 && !G.ui?.layers?.size && !G.director?.rolling) { cardDay = s.day; morningCard(G).catch((e) => console.warn('day ahead', e)); }
    // ten minutes before: to the room
    for (const x of s.attend?.day === s.day ? s.attend.list : []) {
      if (x.done || m < x.h * 60 - 10 || m >= x.h * 60) continue; x.done = true;
      const R = ROOMS[x.room], pp = G.player?.body?.pos; if (!R) continue;
      if (pp && Math.hypot(pp.x - R.at[0], pp.z - R.at[2]) < 14) { G.ui?.toast?.(`${x.t} at ${fmtTime(Math.round(x.h * 60))}. You are here in good time.`); continue; }
      // at work in a military office (the Military College Command Building or the Admiralty): the office is a seat of
      // the same government, so stay at the desk; the way to the room is marked if you choose to go
      if (/^(co|no):/.test(G.room?.key || '')) { G.waypoint = { x: R.at[0], y: R.at[1], z: R.at[2], label: R.name }; G.ui?.toast?.(`${x.t} at ${fmtTime(Math.round(x.h * 60))} in ${R.name}. You are working from the military office: the business can be done from this desk, and the way is marked if you go.`, 7000); continue; }
      if (G.car?.driving) { G.waypoint = { x: R.at[0], y: R.at[1], z: R.at[2], label: R.name }; G.ui?.toast?.(`${x.t} in ten minutes. The way is marked.`); continue; }
      (async () => { try { await G.ui?.fade?.(true, 450); G.teleport(...R.at); await new Promise((q) => setTimeout(q, 250)); await G.ui?.fade?.(false, 600); } catch (e) { }
        G.ui?.toast?.(`${x.t} at ${fmtTime(Math.round(x.h * 60))}. You have ten minutes: find your place when you are ready.`); })();
    }
    // the party's weekly sitting starts on the hour, if you are in the room for it
    for (const x of s.attend?.day === s.day ? s.attend.list : []) {
      if (x.room !== 'caucus' || x.held || m < x.h * 60 || m > x.h * 60 + 50) continue;
      const pp = G.player?.body?.pos; if (!pp || pp.x < -40 || pp.x > -22 || pp.z < 44 || pp.z > 62) continue;
      if (G.ui?.layers?.size || G._meeting || G.director?.rolling || G.talking) continue;
      x.held = true; import('./caucus.js').then((M) => M.caucusScene(G)).catch((e) => console.warn('caucus', e));
    }
    // Friday: the week is done when its work is
    if (weekdayOf(s.day) === 'Friday' && friDay !== s.day && s.goals?.length && s.goals.every((g) => g.done)) { friDay = s.day; G.ui?.toast?.('That is the week\u2019s work done. The weekend is yours.'); }
  });
}

// a weekend morning: the chambers do not sit
export function weekendGoals(s) {
  const w = weekendOf(s.day); if (!w || !OFFICES.has(s.office)) return;
  s.goals = [];
  const classic = (e) => String(e?.key || '').startsWith('pongclassic:');
  s.events = w === 'sat' ? (s.events || []).filter((e) => e.key === 'visit' || e.key === 'esopus' || classic(e)) : (s.events || []).filter(classic);
  s.weekend = w;
}
