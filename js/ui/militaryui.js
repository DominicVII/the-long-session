// The service ledger: your record, the day's watch bill, the Watch Commander's log and the roll by track.
import { el } from '../util.js';
import { rackView, RIBBONS } from '../game/ribbons.js';
import * as M from '../game/military.js';

const GOLD = 'var(--gold)';
const head = (t) => el('h3', { style: { margin: '14px 0 4px', color: GOLD, fontSize: '14px', letterSpacing: '.06em', textTransform: 'uppercase' } }, t);
const row = (k, v) => el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '13px', padding: '1px 0' } }, el('span', { style: { opacity: 0.75 } }, k), el('span', { style: { textAlign: 'right' } }, v));
const note = (t) => el('div', { class: 'm', style: { fontSize: '12px' } }, t);
const table = (cols, rows, mark = -1) => el('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '12px', lineHeight: '1.35' } },
  el('tr', null, ...cols.map((c) => el('th', { style: { textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,.3)', padding: '2px 6px 2px 0', color: GOLD } }, c))),
  ...rows.map((r, i) => el('tr', { style: i === mark ? { background: 'rgba(212,175,71,.2)' } : {} }, ...r.map((c) => el('td', { style: { padding: '2px 6px 2px 0', borderBottom: '1px solid rgba(255,255,255,.08)', verticalAlign: 'top' } }, c)))));
const short = (name) => name || '\u2014';
const uniformWords = (p) => { const u = M.uniformSpec(p); return u.track === 'off' ? (p.svc === 'navy' ? 'Officer dress blues' : 'Army Fatigues on duty, Army Dress Uniform for ceremonies') + ', rank insignia by grade' : (p.svc === 'navy' ? 'Enlisted jumper' : 'Army Fatigues on duty, Army Dress Uniform for ceremonies') + (u.chevrons ? ', ' + u.chevrons + ' chevron' + (u.chevrons > 1 ? 's' : '') + (u.rockers ? ' and ' + u.rockers + ' rocker' + (u.rockers > 1 ? 's' : '') : '') : ', no stripes yet'); };
const trackName = (p) => (p.track === 'off' ? 'Commissioned officer' : 'Enlisted');

// JAP-102: the Sovereign VII Supreme Command Ribbon, "The Founders", is an honor of the office, not an enlisted award,
// so it shows on the honors list whenever the player holds Sovereign / head-of-state status, service record or not.
function foundersHonor(G) {
  const s = G?.career?.s || {};
  const sov = !!G?.isHead || G?.headTitle === 'Sovereign' || !!s.look?.[31] || (Array.isArray(s.look) && ((s.look[29] | 0) === 4) && ((s.armyRank | 0) === 30 || (s.armyRank | 0) === 20));
  if (!sov) return [];
  const bar = el('span', { title: 'VII — The Founders: the Sovereign VII Supreme Command Ribbon', 'data-vii-founders': '1', style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '40px', height: '12px', borderRadius: '1px', border: '2px solid #d4af45', background: 'linear-gradient(90deg,#e8721c 0 22%,#131a2c 22% 78%,#e8721c 78% 100%)', color: '#fff4c2', fontSize: '9px', fontWeight: '700', letterSpacing: '1px', lineHeight: '1' } }, 'VII');
  return [head('Honors'), el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', margin: '4px 0' } }, bar, el('span', { style: { fontSize: '12px' } }, 'VII — The Founders: the Sovereign VII Supreme Command Ribbon'))];
}
function record(G) {
  const st = M.militaryOf(G), p = st.you, day = G.career.s.day, out = [head('Your service record')];
  out.push(...foundersHonor(G));
  if (!p) {
    out.push(note('You are not on the books. Enlist at the Command Post by the Military College gate or the Quarterdeck by the Naval Academy gate.'));
  } else {
    const n = M.nextStep(p, day);
    out.push(row('Name and rank', M.titled(p)), row('Service, track, pay grade', M.SERVICE[p.svc].name + ' \u00b7 ' + trackName(p) + ' \u00b7 ' + M.payGrade(p)), row('Uniform', uniformWords(p)),
      row('Days of service / in grade', (day - p.joined) + ' / ' + (day - p.since)), row('Watches: stood / clean / commanded', p.watches + ' / ' + p.clean + ' / ' + p.wc), row('Duties you are qualified for', M.dutiesOf(p).map((k) => M.postName(k, p.svc)).join(', ')),
      row('Next step', !n.g ? 'Top of the track' : n.ok ? n.rank + ' is due' : n.rank + ': ' + n.need.join(', ')));
    if (p.ribbons.length) out.push(rackView(p.ribbons.map((r) => r.k)), ...p.ribbons.map((r) => note(RIBBONS[r.k].t + ': ' + r.why)));
    out.push(...p.commend.map((c) => note('Day ' + c.d + ': ' + c.t)), ...p.hist.slice(0, 6).map((h) => row('Day ' + h.d, h.t)));
  }
  for (const c of M.commissionPaths(G)) out.push(note('Open to you: ' + c.t.toLowerCase() + ' (at the ' + (c.svc === 'navy' ? 'Quarterdeck' : 'Command Post') + ').'));
  return out;
}
function billBlock(G, svc) {
  const day = G.career.s.day, now = M.curAbs(G);
  const span = (w) => M.fmtClock(w.from) + '\u2013' + M.fmtClock(w.to % 1440);
  const rows = M.WATCHES.map((w, i) => { const b = M.billFor(G, svc, M.absWatch(day, i)); return [w.name.replace(' Watch', '') + ' ' + span(w), short(b.wc && M.rankOf(b.wc) + ' ' + b.wc.n), short(b.ood?.n), short(b.sow?.n), b.sen.map((p) => p.n).join(', ')]; });
  // the time it is now, and your own watch: which, at what hours, in which post, and how long until you go on
  const min = ((Math.floor(G.clock?.minute ?? G.career.s.minute ?? 480) % 1440) + 1440) % 1440, me = M.militaryOf(G).you, lines = [];
  lines.push(note('It is ' + M.fmtClock(min) + ', the ' + M.WATCHES[M.watchOfAbs(now)].name + ' (' + span(M.WATCHES[M.watchOfAbs(now)]) + ').'));
  if (me && me.svc === svc) {
    let found = null;
    for (let a = now; a < now + 7 * 3 && !found; a++) { const b = M.billFor(G, svc, a), post = b.wc?.n === me.n ? 'wc' : b.ood?.n === me.n ? 'ood' : b.sow?.n === me.n ? 'sow' : b.sen.some((q) => q.n === me.n) ? 'sen' : null; if (post) found = { a, post }; }
    if (found) {
      const w = M.WATCHES[M.watchOfAbs(found.a)], d = M.dayOfAbs(found.a), startAbs = (d - day) * 1440 + w.from, left = startAbs - min;
      const when = found.a === now ? 'on now, until ' + M.fmtClock(w.to % 1440) + ' (' + Math.max(0, w.to - min) + ' min left)' : (d === day ? 'today' : d === day + 1 ? 'tomorrow' : 'day ' + d) + ' at ' + M.fmtClock(w.from) + ', in ' + (left >= 60 ? Math.floor(left / 60) + ' h ' : '') + (left % 60) + ' min';
      lines.push(row('Your watch', w.name + ', ' + span(w) + ', as ' + M.postName(found.post, svc) + ': ' + when));
    } else lines.push(row('Your watch', 'You are not on the bill in the next three days.'));
  }
  return [head(M.SERVICE[svc].name + ' watch bill \u00b7 day ' + day), ...lines, table(['Watch', 'Watch Commander', M.postName('ood', svc), M.postName('sow', svc), 'Sentries'], rows, M.watchOfAbs(now))];
}
function logBlock(G, svc) {
  const L = M.militaryOf(G).log.filter((e) => e.st === svc).slice(0, 8);
  return [head('Watch Commander\u2019s log'), table(['Day, watch', 'Commander', 'Relieved', 'Entry', 'Signed'], L.map((e) => ['D' + e.d + ' ' + M.WATCHES[e.w].name.replace(' Watch', ''), short(e.wc), short(e.from), (e.inc.length ? e.inc.map((k) => M.INCIDENT[k].t).join('; ') + ': ' : '') + e.act, e.signed ? (e.insp ? 'signed, posts inspected' : 'signed, no rounds') : 'UNSIGNED']))];
}
function rollBlock(G, svc) {
  const L = M.station(G, svc).slice().sort((a, b) => b.g - a.g || (a.n < b.n ? -1 : 1)), out = [];
  for (const [track, t] of [['off', 'Commissioned officers'], ['enl', 'Enlisted']]) {
    const P = L.filter((p) => p.track === track);
    out.push(head(M.SERVICE[svc].name + ' \u00b7 ' + t + ' (' + P.length + ')'), table(['Grade', 'Rank and name', 'Watches', 'Commanded', 'Ribbons'], P.map((p) => [M.payGrade(p), M.titled(p), String(p.watches), String(p.wc), p.ribbons.length ? rackView(p.ribbons.map((r) => r.k), 8) : '\u2014'])));
  }
  return out;
}
function academyBlock(G, svc) {
  const A = G.career.s.acadService, acad = M.SERVICE[svc].school;
  if (!A?.students) return [];
  const on = A.students.filter((x) => x.acad === acad && x.status === 'student').length, gone = A.students.filter((x) => x.acad === acad && x.commissioned).length;
  return [head('The academy'), row(svc === 'navy' ? 'Naval Academy' : 'Military College', on + ' on the roll \u00b7 ' + gone + ' passed out and commissioned')];
}

export function ledgerBlock(G, svc, redraw) {
  M.advance(G);
  const s = svc || M.militaryOf(G).you?.svc || 'army';
  const tabs = el('div', { class: 'acts' }, ...['army', 'navy'].map((k) => el('button', { class: 'btn small' + (k === s ? ' primary' : ''), onclick: () => redraw?.(k) }, M.SERVICE[k].name)));
  // two columns where there is room (your record, the bill and the log), one on a phone
  const col = (...kids) => el('div', { style: { minWidth: '0' } }, ...kids);
  return [tabs, el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(420px, 100%), 1fr))', gap: '0 22px' } }, col(...record(G), ...academyBlock(G, s)), col(...billBlock(G, s), ...logBlock(G, s))), ...rollBlock(G, s)];
}
export function mountService(G, host, svc) {
  const draw = (k) => { try { host.replaceChildren(...ledgerBlock(G, k, draw)); } catch (e) { console.warn('military', e); } };
  draw(svc);
}
export function openLedger(G, svc) {
  return G.ui.sheet((doc, done) => {
    const body = el('div', { 'data-military-ledger': '1' });
    mountService(G, body, svc);
    Object.assign(doc.style, { maxWidth: '1000px', width: '96vw' });
    doc.append(el('div', { class: 'm' }, 'Military Service, Watch Bill and Watch Log'), body, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close the ledger')));
  });
}
