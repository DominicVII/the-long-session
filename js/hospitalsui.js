// The Hospital and Medical School Ledger.
import { el } from '../util.js';
import { financeOf } from '../game/school_finance.js';
import { advance, hospitalList, coverage, summary, onDuty, conditions, ROLE, HEALTH_BASE, TERM } from '../game/hospitals.js';

const fmt = (n) => (n < 0 ? '\u2212' : '') + '\u0192' + Math.abs(Math.round(n)).toLocaleString('en-US');
const pc = (x) => Math.round(x * 100) + '%';
const row = (k, v) => el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,.08)' } }, el('span', null, k), el('b', { style: { textAlign: 'right' } }, v));
const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);

export function ledgerBlock(G, here) {
  const H = advance(G), x = summary(G), C = conditions(G), F = financeOf(G), med = F.programs.find((p) => p.id === 'river'), list = hospitalList(G), I = H.intake;
  const card = (h) => {
    const b = H.books[h.id], v = coverage(H, h), duty = onDuty(G, h.id);
    const d = el('details', { class: 'item', 'data-hosp': h.id },
      el('summary', { style: { cursor: 'pointer' } }, el('b', null, h.name), el('div', { class: 'm', style: { color: '#4a4032', opacity: 1 } }, h.control + (h.teaching ? ' teaching hospital' : '') + ' \u00b7 ' + b.census + ' of ' + h.beds + ' beds \u00b7 doctors ' + pc(v.doctors) + ', nurses ' + pc(v.nurses) + ' \u00b7 supplies ' + pc(b.sup) + ' \u00b7 recovery ' + pc(b.rec) + (b.away ? ' \u00b7 ' + b.away + ' turned away' : ''))),
      row('Wards', h.wards.join(', ')), row('Admitted today / asked', b.admitted + ' / ' + b.demand), row('Discharged, of them recovered', b.discharged + ' / ' + b.recovered),
      head('Money in, a day'), row('Public appropriation', fmt(b.inc.appro)), row('Patient fees', fmt(b.inc.fees)), row('Gifts', fmt(b.inc.gifts)),
      head('Money out, a day'), row('Wages', fmt(b.out.wages)), row('Upkeep', fmt(b.out.upkeep)), row('Medical supplies', fmt(b.out.supplies)), row('Reserve', fmt(b.cash)),
      head('On duty now'), ...duty.map((p) => row(p.n, ROLE[p.r])));
    d.open = h.id === here; return d;
  };
  const open = list.find((h) => h.id === here), ordered = open ? [open, ...list.filter((h) => h !== open)] : list;
  return [
    head('Public health'), row('Public health index', Math.round(x.health) + ' of 100'), row('Admitted when they ask', pc(x.access)), row('Recovery rate', pc(x.recovery)), row('Staffing', pc(x.coverage)), row('Medical supplies', pc(x.supplies)),
    row('Health appropriation, a day (ledger, in thousands)', fmt(C.appro) + (C.appro === HEALTH_BASE ? ' (standing)' : '')), row('Flood, trade reaching the docks', pc(C.flood) + ', ' + pc(C.trade)),
    el('div', { class: 'm', style: { marginTop: '4px' } }, 'The head of government moves the appropriation on the Economy page; Congress moves it by a public health act.'),
    head('Riverbend College of Medicine'),
    med ? row('Enrolled, sticker, average net', med.roll + ' \u00b7 ' + fmt(med.sticker) + ' \u00b7 ' + fmt(med.averageNet)) : null,
    med ? row('Tuition and fees paid, grants and scholarships (a year)', fmt(med.revenue.studentNet) + ' \u00b7 ' + fmt(med.revenue.grantsAndScholarships)) : null,
    med ? row('State appropriation (a year)', fmt(med.appropriation.total)) : null,
    med?.teaching ? row('Teaching-hospital stipends (' + med.teaching.places + ' residency places)', fmt(med.teaching.total)) : null,
    row('Residents now serving', String(x.residents)), row('Next graduating class', 'day ' + (H.term + 1) * TERM),
    I ? head('Class of day ' + I.day) : null,
    I ? row('Doctors: graduated / matched / unmatched', I.doctors + ' / ' + I.matched + ' / ' + I.unmatched) : null,
    I ? row('Nurses hired, residents qualified, staff left', I.nurses + ', ' + I.promoted + ', ' + I.left) : null,
    ...(I ? I.names.map(([n, h, r]) => row(n, ROLE[r] + ', ' + (list.find((q) => q.id === h)?.name || h))) : []),
    head('Hospitals and clinics'), ...ordered.map(card),
    H.log.length ? head('Register') : null, ...H.log.slice(0, 6).map((l) => row('Day ' + l.d, l.t)),
  ];
}
export function mountHealth(G, host) { try { host.replaceChildren(...ledgerBlock(G).filter(Boolean)); } catch (e) { console.warn('hospitals', e); } }
export function openLedger(G, here) {
  return G.ui.sheet((doc, done) => {
    const body = el('div', { 'data-hospital-ledger': '1' });
    body.replaceChildren(...ledgerBlock(G, here).filter(Boolean));
    doc.append(el('div', { class: 'm' }, 'The Hospital and Medical School Ledger'), body, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close the ledger')));
  });
}
