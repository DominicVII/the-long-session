// The Service Record: one page that holds what the player has earned in uniform. The rank held and the service, the
// ribbon rack as it is worn (in its order of precedence, rows of three), each ribbon with its citation and the day it
// was awarded, the commendations entered, the courses passed, and the history of the record. All of it is read from the
// service record kept in game/military.js; nothing here grants or changes anything.
import { el } from '../util.js';
import { militaryOf, rankOf, payGrade, SERVICE, COURSES } from '../game/military.js';
import { RIBBONS, sortRack, bar } from '../game/ribbons.js';

const H = (t) => el('div', { style: { font: '600 11px system-ui', letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.6, margin: '14px 0 6px' } }, t);
const day = (d) => (d > 0 ? 'Day ' + d : 'before the record');

export function serviceRecordView(G, b) {
  let M = null; try { M = militaryOf(G); } catch (e) { M = null; }
  const p = M?.you;
  if (!p) {
    const head = !!(G.isHead || G.career?.s?.office === 'sov');
    b.append(el('p', {}, head ? 'No service record is on the books yet. As Commander-in-Chief you are entered at the supreme rank you already hold, with your graduation ribbons, the moment you report to a watch stand at the Military College or the Naval Academy.' : 'No service record is on the books. Enlisting at a watch stand opens one.'));
    return;
  }
  const svc = SERVICE[p.svc]?.name || p.svc;
  // the head: rank, service and grade, as the record states them
  b.append(el('div', { style: { padding: '12px', borderRadius: '10px', background: 'linear-gradient(135deg, #1d2417, #2e3622)', color: '#eee6cc', boxShadow: 'inset 0 0 0 1px rgba(210,166,64,0.4)' } },
    el('div', { style: { font: '600 11px system-ui', letterSpacing: '0.14em', opacity: 0.7 } }, 'SERVICE RECORD · ' + svc.toUpperCase()),
    el('div', { style: { font: '600 19px Georgia, serif', margin: '4px 0 2px' } }, (rankOf(p) || '') + ' ' + (p.n || '')),
    el('div', { style: { font: '13px system-ui', opacity: 0.85 } }, payGrade(p) + ' · ' + (p.track === 'off' ? 'Commissioned' : 'Enlisted') + ' · on the books since ' + day(p.joined)),
    el('div', { style: { font: '13px system-ui', opacity: 0.85, marginTop: '2px' } }, `${p.watches || 0} watches stood · ${p.clean || 0} without fault · ${p.wc || 0} as Watch Commander`)));
  // the rack as worn: senior ribbon top right, rows of three
  const have = sortRack((p.ribbons || []).map((r) => r.k));
  b.append(H('The rack, as worn'));
  if (!have.length) b.append(el('p', { style: { opacity: 0.7 } }, 'No ribbons yet.'));
  else {
    const rack = el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', padding: '10px', background: '#3b4228', borderRadius: '8px', width: 'fit-content', margin: '0 auto' } });
    for (let i = 0; i < have.length; i += 3) { const row = el('div', { style: { display: 'flex', justifyContent: 'center' } }); for (const k of have.slice(i, i + 3)) row.append(bar(k, 16)); rack.append(row); }
    b.append(rack);
  }
  // each award with its citation
  b.append(H('Ribbons and citations'));
  const byK = new Map((p.ribbons || []).map((r) => [r.k, r]));
  for (const k of have) {
    const R = RIBBONS[k], r = byK.get(k) || {};
    b.append(el('div', { style: { display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid rgba(128,128,128,0.2)' } },
      bar(k, 14),
      el('div', {}, el('div', { style: { fontWeight: 600 } }, R.t), el('div', { style: { fontSize: '13px', opacity: 0.8 } }, (r.why || R.why) + (/[.!]$/.test(r.why || R.why) ? '' : '.')), el('div', { style: { fontSize: '12px', opacity: 0.6 } }, day(r.d)))));
  }
  // the awards it is still open to earn
  const open = Object.keys(RIBBONS).filter((k) => !byK.has(k) && (!RIBBONS[k].svc || RIBBONS[k].svc === p.svc));
  if (open.length) {
    b.append(H('Yet to be earned'));
    const list = el('div', { style: { opacity: 0.75 } });
    for (const k of sortRack(open)) list.append(el('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', padding: '4px 0', filter: 'grayscale(0.7)' } }, bar(k, 10), el('span', { style: { fontSize: '13px' } }, RIBBONS[k].t + ': ' + RIBBONS[k].why)));
    b.append(list);
  }
  if (p.commend?.length) { b.append(H('Commendations')); for (const c of p.commend) b.append(el('div', { style: { padding: '4px 0' } }, el('b', {}, day(c.d) + ' · '), c.t)); }
  const tr = Object.entries(p.tr || {}).filter(([k]) => COURSES[k]);
  // battles taken on foot (js/ui/fieldplay.js): every field, counted like anyone's
  const fs = (G.career?.s?.fieldService || []).slice(0, 12);
  if (fs.length) { b.append(H('In the field')); for (const f of fs) b.append(el('div', { style: { padding: '3px 0' } }, day(f.d) + ' · against ' + (f.vs || 'the enemy') + ' with ' + (f.with || 'the line') + ' · ' + (f.hits | 0) + ' hits in ' + (f.shots | 0) + ' shots' + (f.wounded ? ' · wounded' : ''))); }
  if (tr.length) { b.append(H('Courses passed')); for (const [k, d] of tr) b.append(el('div', { style: { padding: '3px 0' } }, COURSES[k] + ' · ' + day(d))); }
  if (p.hist?.length) { b.append(H('The record')); for (const h of p.hist.slice(0, 30)) b.append(el('div', { style: { padding: '3px 0', fontSize: '13px' } }, el('span', { style: { opacity: 0.6 } }, day(h.d) + ' · '), h.t)); }
}
