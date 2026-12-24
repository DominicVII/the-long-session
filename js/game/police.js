// The law on the road and in the street, enforced by whoever's police it is where you are: the Capitol Police on the
// campus, the Nieuw Oranje State Police on the avenue and in Esopus, and each state's own force in its capital.
// Each town has its ordinances. A fine is a fine for anyone: an office does not get you out of one, and saying that
// it should will be in the papers.
import { rng, clamp, el, bus } from '../util.js';

// the zones: where the limit is what, and whose police enforce it
function zoneAt(G, p) {
  const k = G.room?.key || '';
  if (k.startsWith('city:')) { const st = k.slice(5), sd = (G.seed.states || []).find((x) => x.n === st), strict = ['dutch', 'nordic', 'anglo'].includes(sd?.cult); return { name: `${st}`, force: `the ${st} State Police`, limit: strict ? 40 : 50, town: true, state: st }; }
  if (p.x > 880) return { name: 'Esopus', force: 'the Nieuw Oranje State Police', limit: 50, town: true, state: 'Nieuw Oranje' };
  if (p.x > 150) return { name: 'the river avenue', force: 'the Nieuw Oranje State Police', limit: 80, town: false, state: 'Nieuw Oranje' };
  return { name: 'the Capitol grounds', force: 'the Capitol Police', limit: 30, town: true, state: 'Nieuw Oranje' };
}
export const ORDINANCES = {
  'Esopus': [
    ['Ord. 4', 'Fifty kilometres an hour within the town; thirty past the school on Elm Street.'],
    ['Ord. 9', 'No horn after ten at night except to warn of danger.'],
    ['Ord. 12', 'No standing a motorcar on Front Street between eight in the morning and six at night, except to load.'],
    ['Ord. 17', 'Shops close on Sunday, except the pharmacy and the café until noon.'],
    ['Ord. 21', 'No bills posted on the parish, the Town Hall or the bridge. Rally posters on the hoardings only.'],
  ],
  'the river avenue': [['State Code 3.1', 'Eighty kilometres an hour on the river avenue; fifty in rain after dark is advised.']],
  'the Capitol grounds': [['Capitol Rule 2', 'Thirty kilometres an hour inside the gates.'], ['Capitol Rule 6', 'No horn on the grounds while either House is sitting.']],
};
const ordFor = (z) => ORDINANCES[z.name] || [['State Code 3', `${z.limit} kilometres an hour within the town limits.`], ['Town Rule 7', 'No horn after ten at night.']];

const book = (G) => (G.career.s.fines ||= []);
let over = 0, coolUntil = 0, stopping = false;
async function pullOver(G, z, kmh, why) {
  stopping = true; const C = G.career, s = C.s, ui = G.ui, car = G.car, r = rng('stop:' + s.day + ':' + Math.round(G.clock.minute));
  const x = kmh - z.limit, fine = why === 'horn' ? 15 : Math.round(20 + x * 2.5), rank = r() < 0.6 ? 'Constable' : 'Sergeant';
  const NP = G.seed.namePool || {}, nm = `${rank} ${(NP.last || ['Visser'])[Math.floor(r() * (NP.last || ['Visser']).length)]}`;
  bus.emit('bark', { name: '', text: 'A bell behind you, and a police motorcar flashing its lamp.', why: 'police' });
  await new Promise((q) => setTimeout(q, 1600));
  const what = why === 'horn' ? `sounding a horn after ten at night, contrary to ${ordFor(z).find((o) => /horn/i.test(o[1]))?.[0] || 'the town ordinance'}` : `${kmh} in a ${z.limit}`;
  const i = await ui.say({ name: nm, role: z.force, line: `Evening. Licence, please. You were doing ${why === 'horn' ? 'something I would rather you had not' : what}. That is a fine of \u0192${fine}${why === 'horn' ? ' for ' + what : ''}.${C.s.office !== 'none' ? ' I know who you are. It is still a fine.' : ''}`,
    choices: [{ t: `Pay the \u0192${fine}`, sub: 'And drive on' }, { t: 'Contest it before the magistrate', sub: 'A day in court; it may be dismissed, or doubled' }, { t: 'Ask whether they know who you are' }] });
  ui.endTalk();
  const rec = { d: s.day, where: z.name, force: z.force, what, fine, by: nm };
  if (i === 0) { s.cash = Math.max(0, (s.cash || 0) - fine); rec.out = 'paid'; ui.toast(`Paid \u0192${fine} to ${z.force}.`); }
  else if (i === 1) { rec.out = 'contested'; rec.hear = s.day + 3; ui.toast(`The magistrate in ${z.state === 'Nieuw Oranje' ? 'Esopus' : z.state} will hear it on day ${s.day + 3}.`); }
  else {
    rec.out = 'paid'; s.cash = Math.max(0, (s.cash || 0) - fine * 2); C.nudge('approval', -1.2, 0, 100);
    await ui.say({ name: nm, role: z.force, line: 'I do. And now so will the Courier. The fine is doubled for the trouble; you are free to go, sir.', choices: [{ t: 'Drive on' }] }); ui.endTalk();
    C.wire?.(`${G.seed.you?.name} was stopped for speeding by ${z.force} and asked whether the officer knew who they were. The officer did.`, 'The Esopus Courier');
  }
  book(G).unshift(rec); C.log(`Stopped by ${z.force}: ${what}. ${rec.out === 'paid' ? 'Paid' : 'Contested'}.`, 'town');
  over = 0; coolUntil = performance.now() + 90000; stopping = false;
}
// contested fines are heard after three days
function hearings(G) {
  const s = G.career.s, C = G.career;
  for (const f of book(G)) if (f.out === 'contested' && s.day >= f.hear) {
    const r = rng('mag:' + f.d + f.what)(); if (r < 0.4) { f.out = 'dismissed'; C.log(`The magistrate dismissed the fine for ${f.what}.`, 'town'); G.ui?.toast?.(`The magistrate dismissed your fine from day ${f.d}.`); }
    else { f.out = 'upheld'; s.cash = Math.max(0, (s.cash || 0) - f.fine * 2); C.log(`The magistrate upheld the fine for ${f.what}, with costs: \u0192${f.fine * 2}.`, 'town'); G.ui?.toast?.(`The magistrate upheld your fine from day ${f.d}, with costs: \u0192${f.fine * 2}.`); }
  }
}

export function startPolice(G) {
  bus.on('newday', () => { try { hearings(G); } catch (e) { } });
  // the horn at night in a town
  bus.on('horn', (pos, mine) => { if (!mine || stopping || performance.now() < coolUntil) return; const m = ((G.clock.minute % 1440) + 1440) % 1440, z = zoneAt(G, pos); if (z.town && (m >= 22 * 60 || m < 6 * 60) && rng('hornc:' + Math.round(G.clock.minute))() < 0.35) setTimeout(() => { if (G.car?.driving) pullOver(G, z, 0, 'horn'); }, 2500); });
  let last = performance.now();
  (G.tickers ||= []).push(() => {
    const t = performance.now(), dt = (t - last) / 1000; if (dt < 0.25) return; last = t;
    // where you are is always known at the wheel, so the limit beside the speedometer is the one for this stretch of road
    const car = G.car; if (car?.driving) G.zone = zoneAt(G, car.body.pos);
    if (!car?.driving || stopping || t < coolUntil || G.ui?.busy) { over = Math.max(0, over - dt); return; }
    const z = G.zone, kmh = Math.abs(car.vF) * 3.6;
    if (kmh > z.limit + 8) over += dt * (kmh > z.limit + 25 ? 2 : 1); else over = Math.max(0, over - dt * 0.5);
    // not every stretch is watched: about one time in three that you are well over for a while, someone sees
    if (over > 6) { over = 0; if (rng('watch:' + Math.round(t / 1000))() < 0.35) pullOver(G, z, Math.round(kmh), 'speed'); }
  });
}

// the phone page: the ordinances where you are, and your record
export function lawView(G, b) {
  const p = G.car?.driving ? G.car.body.pos : G.player.body.pos, z = zoneAt(G, p), F = book(G);
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  b.append(el('h3', null, 'Local law'), el('p', { style: { fontSize: '13px', opacity: 0.8 } }, `You are in ${z.name}. The law here is kept by ${z.force}; the limit is ${z.limit} km/h. Cruise control: X at the wheel holds your speed until you brake.`));
  b.append(head('Ordinances')); for (const [k, t] of ordFor(z)) b.append(el('div', { style: { fontSize: '13px', padding: '3px 0' } }, el('b', null, k + ' '), t));
  b.append(head('Your record')); if (!F.length) b.append(el('div', { style: { fontSize: '13px', opacity: 0.7 } }, 'Clean.'));
  for (const f of F.slice(0, 12)) b.append(el('div', { style: { fontSize: '12.5px', padding: '2px 0' } }, `Day ${f.d}, ${f.where}: ${f.what}. \u0192${f.fine}, ${f.out}${f.out === 'contested' ? ' (heard day ' + f.hear + ')' : ''}.`));
}
export { zoneAt };
export { pullOver as _stop };
