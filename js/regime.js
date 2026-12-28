// The form of the state, as the original kept it: not a setting, but the sum of what the House has voted for,
// how wide its majority is, how restless the country is, and what powers it has been willing to grant. Every week
// the country leans; three weeks of leaning the same way and the form changes, the country takes a new name and a
// new flag, and it goes in the record. This runs only in a new career's world: a carried-over record keeps its own
// history exactly as it was.
import { clamp, rng } from '../util.js';

export const REGIMES = {
  republic: { t: 'Constitutional Republic', d: 'Powers divided, terms fixed, and everyone grumbling.' },
  democracy: { t: 'Mass Democracy', d: 'The franchise wide, the House sovereign, the mob never far.' },
  conservative: { t: 'Conservative Order', d: 'Property, the militia, and a very short list of people who matter.' },
  commonwealth: { t: "People's Commonwealth", d: 'The state owns the means and the House owns the state.' },
  national: { t: 'National State', d: 'One party, one flag, and a legislature that applauds.' },
  consular: { t: 'Consular Republic', d: 'A Republic still, with a Consul above the quarrel and a rite at the bronze.' },
  monarchy: { t: 'Elective Monarchy', d: 'Somebody sits for life, and the House pretends it chose them.' },
  empire: { t: 'Empire', d: 'The Union is no longer a union. It is a possession.' },
};
const NAMES = {
  republic: ['The Republic of', 'The United Provinces of', 'The Commonwealth of'],
  democracy: ['The Free Republic of', 'The Democratic Union of', "The People's Republic of"],
  conservative: ['The Ordered Republic of', 'The Estates of', 'The Dominion of'],
  commonwealth: ["The People's Commonwealth of", "The Workers' Union of", 'The Collective States of'],
  national: ['The National State of', 'The Sovereign Union of', 'The Fatherland of'],
  consular: ['The Consular Republic of', 'The Consulate of'],
  monarchy: ['The Kingdom of', 'The Crown of', 'The Principality of'],
  empire: ['The Empire of', 'The Imperial Dominion of', 'The Sovereign Empire of'],
};
const PALETTES = {
  republic: [[0xe8e4d8, 0x2f5f8a, 0x8e2f3b], [0xf0ead8, 0x1f5c3f, 0x9a6f1f]],
  democracy: [[0xf2f0e6, 0x3a7ec0, 0xd9b45e], [0xe8eef2, 0x2e7d5b, 0xe0d2a8]],
  conservative: [[0x1e2a3a, 0xc9a24a, 0xe8e4d8], [0x2a2118, 0x8a6a2e, 0xd8cdb6]],
  commonwealth: [[0xa8262c, 0xe8c84a, 0xf0ead8], [0x8e1f28, 0xd9b45e, 0xe4dcc8]],
  national: [[0x1a1a1e, 0xa8262c, 0xe8e4d8], [0x22252b, 0x8e2f3b, 0xd2ccbd]],
  consular: [[0xece6d6, 0x8e1f28, 0xc9a24a]],
  monarchy: [[0x4a2060, 0xc9a24a, 0xf0ead8], [0x2a1f4a, 0xd4b060, 0xe8e0c8]],
  empire: [[0x5a1420, 0xc9a24a, 0x1a1a1e], [0x3a1030, 0xd4b060, 0x241c14]],
};
const NICK = { republic: 'the old Republic', democracy: 'the franchise', conservative: 'the Order', commonwealth: 'the Collective', national: 'the Party State', consular: 'the Consulate', monarchy: 'the Crown', empire: 'the Empire' };

// what the chamber leans to: the acts it has carried lately, by their position on each axis
function chamber(G) {
  const s = G.career.s, acts = (s.statute || []).filter((a) => a.pos && /carried|signed|over your veto/.test(a.fate || '')).slice(0, 14);
  const c = { econ: 0, lib: 0, def: 0, wel: 0 };
  for (const a of acts) for (const k in c) c[k] += (a.pos[k] || 0) / Math.max(1, acts.length);
  const by = G.seed.seats?.by || { FED: 90, COM: 91 }, tot = Object.values(by).reduce((a, b) => a + b, 0) || 1;
  c.dom = Math.max(...Object.values(by)) / tot;
  const st = G.seed.states || []; c.unrest = clamp((st.reduce((a, x) => a + (x.unrest || 0), 0) / Math.max(1, st.length)) - (s.mood || 0) * 0.6, 0, 100);
  return c;
}
// the powers the House has been willing to grant: limits lifted, emergencies, the courts and the civic myth amended
function powers(G) {
  const L = G.career.s.law || {}, lim = L.limits || {};
  return (L.amended || []).filter((x) => /limits|emergency|courts|lore/.test(x)).length + (lim.pres === 0 ? 2 : 0) + (lim.senate === 0 ? 1 : 0) + (L.noLimits ? 2 : 0) + (G.career.s.flags?.emergency ? 1 : 0);
}
export function assess(G) {
  const c = chamber(G), p = powers(G), s = G.career.s;
  const auth = p * 9 + (c.lib < -20 ? -c.lib * 0.5 : 0) + (c.dom > 0.66 ? (c.dom - 0.66) * 140 : 0) + (c.unrest > 60 ? (c.unrest - 60) * 0.6 : 0) - (c.lib > 25 ? c.lib * 0.4 : 0);
  if (auth > 92 && c.def > 20) return 'empire';
  if (auth > 74) return 'monarchy';
  // a Consulate: power gathered in a head of state who keeps faith at the bronze
  if (auth > 56 && s.office === 'sov' && (s.riteSince ?? 99) < 7) return 'consular';
  if (auth > 50 && c.lib < -10) return 'national';
  if (c.econ < -46 && c.wel > 42 && c.dom > 0.55) return 'commonwealth';
  if (c.lib < -22 && c.econ > 18) return 'conservative';
  if (c.lib > 26 && c.dom < 0.62 && p < 3) return 'democracy';
  return 'republic';
}
export const titleOfHead = (form) => (form === 'monarchy' ? 'Sovereign' : form === 'empire' ? 'Emperor' : form === 'national' ? 'Leader' : form === 'consular' ? 'First Consul' : 'President');

// once a day; the country takes stock once a week
export function regimeTick(G) {
  const seed = G.seed, C = G.career, s = C.s;
  if (!seed.from?.fresh) return;
  const N = seed.nation;
  const R = s.regime || (s.regime = { form: N.form || 'republic', pressure: 0, since: s.day });
  if (s.day % 7) return;
  const want = assess(G);
  if (want === R.form) { R.pressure = Math.max(0, R.pressure - 1); return; }
  R.pressure++;
  if (R.pressure < 3) { C.wire(R.pressure === 1 ? `Talk in the tea room that the ${REGIMES[R.form].t.replace(/^Constitutional /, '')} is not what it was.` : `The papers are calling it ${NICK[want]} already, and nobody has voted for it yet.`, 'The Republic Record'); return; }
  const from = R.form, r = rng('form' + s.day + want), oldName = N.name;
  R.form = want; R.pressure = 0; R.since = s.day;
  N.form = want;
  N.name = r.pick(NAMES[want]) + ' ' + (N.stem || 'Aurelis');
  N.flag = { layout: ['monarchy', 'empire', 'consular'].includes(want) ? 'saltire' : 'tricolour', colours: r.pick(PALETTES[want]), emblem: r.pick(['star', 'sun', 'key', 'anchor', 'tree', 'crown', 'wheel']), seed: r() };
  const line = `The form of the state has changed: ${REGIMES[from].t} to ${REGIMES[want].t}. The opposition is already calling it ${NICK[want]}.`;
  (N.forms = N.forms || []).push({ d: s.day, t: line });
  C.wire(line, 'The Republic Record'); C.wire(`${oldName} is now ${N.name}: a new name, a new flag, and the same people.`, 'The Republic Record');
  C.log(`${oldName} became ${N.name}. ${REGIMES[want].d}`, 'state');
  G.ui?.toast?.(`${oldName} is now ${N.name}. New flags go up at dawn.`, 'gold');
  // the record of the world keeps the new form, name and flag; the flags change when the building is next filled
  try { G.saver?.storeWorld?.(seed); } catch (e) { console.warn(e); }
}

// the history, for the government panel
export function formHistory(G) {
  const N = G.seed.nation || {};
  return { now: REGIMES[N.form]?.t || N.form, name: N.name, forms: N.forms || [] };
}
export { powers as powerCount };
