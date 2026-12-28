// The Bench: the Academy's working table, where a question is put through the physics as it is actually known.
// Every number here comes from the real equations and the real constants; nothing is invented. What a result
// means is graded plainly: measured, follows from accepted theory, or allowed by the equations and never seen.
const K = { G: 6.6743e-11, c: 2.99792458e8, hbar: 1.054571817e-34, kB: 1.380649e-23, me: 9.1093837e-31, eV: 1.602176634e-19, Msun: 1.98847e30, Mearth: 5.9722e24, Rearth: 6.371e6, Mjup: 1.89813e27, pc: 3.0857e16, yr: 3.15576e7, Vearth: 1.08321e21, Ltu: 1.616255e-35 };
export const fmt = (x, u = '') => {
  if (!Number.isFinite(x)) return '\u221e';
  const a = Math.abs(x); let s;
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) { const e = Math.floor(Math.log10(a)), m = x / Math.pow(10, e); s = `${m.toFixed(2)} \u00d7 10^${e}`; } else s = a >= 100 ? x.toFixed(0) : a >= 1 ? x.toFixed(2) : x.toPrecision(3);
  return u ? `${s} ${u}` : s;
};
const ago = (s) => s < K.yr ? fmt(s, 's') : fmt(s / K.yr, 'years');
export const STATUS = {
  measured: 'Measured and confirmed',
  theory: 'Follows from accepted theory',
  open: 'Measured, but what causes it is an open question',
  spec: 'Follows from the equations; not yet built or seen',
};

export const CALC = [
  { id: 'hole', f: 'phys', t: 'A black hole of a given mass', inputs: [['M', 'mass, in suns', 1]], status: 'theory',
    run: ({ M }) => { const m = M * K.Msun, rs = 2 * K.G * m / K.c ** 2, T = K.hbar * K.c ** 3 / (8 * Math.PI * K.G * m * K.kB), te = 5120 * Math.PI * K.G ** 2 * m ** 3 / (K.hbar * K.c ** 4);
      return { rows: [['Event horizon radius', fmt(rs, 'm')], ['Hawking temperature', fmt(T, 'K')], ['Time to evaporate', ago(te)]],
        read: `Its horizon has a radius of ${fmt(rs / 1000, "km")}. It radiates at ${fmt(T, 'K')}${T < 2.7 ? ', colder than the sky, so today it gains more than it loses' : ''}. The radius is measured in its consequences; the radiation follows from theory and has never been seen from a real hole.` }; } },
  { id: 'casimir', f: 'phys', t: 'Negative energy between two plates (the Casimir effect)', inputs: [['a', 'gap between the plates, in nanometres', 10]], status: 'measured',
    run: ({ a }) => { const d = a * 1e-9, P = Math.PI ** 2 * K.hbar * K.c / (240 * d ** 4), u = -(Math.PI ** 2) * K.hbar * K.c / (720 * d ** 4);
      return { rows: [['Pressure pulling the plates together', fmt(P, 'Pa')], ['Energy density between them', fmt(u, 'J/m\u00b3')]],
        read: `Two plates ${a} nm apart are pushed together at ${fmt(P / 101325, 'atmospheres')}. The space between holds less energy than empty space: negative energy, measured on a bench. It is real, and it is tiny.` }; } },
  { id: 'wormhole', f: 'phys', t: 'A traversable wormhole (Morris and Thorne)', inputs: [['b', 'throat radius, in metres', 1], ['a', 'Casimir gap you would build it from, in nanometres', 10]], status: 'spec',
    run: ({ b, a }) => { const M = b * K.c ** 2 / (2 * K.G), E = M * K.c ** 2, d = a * 1e-9, u = Math.PI ** 2 * K.hbar * K.c / (720 * d ** 4), V = E / u;
      return { rows: [['Negative mass the throat needs (order of)', fmt(-M, 'kg')], ['That is', fmt(M / K.Mjup, 'Jupiters, negative')], ['Casimir volume to supply it', fmt(V, 'm\u00b3')], ['In Earths of volume', fmt(V / K.Vearth)]],
        read: `General relativity allows a throat of ${b} m that holds open, but only if it is threaded with about ${fmt(M / K.Mjup)} Jupiter masses of negative energy. The only negative energy anyone has made is Casimir energy; at a ${a} nm gap you would need ${fmt(V / K.Vearth)} Earths of plates. Worse, the quantum inequalities (Ford and Roman) say negative energy that large must sit in a band far thinner than an atom. The equations allow it; nothing known can build it.` }; } },
  { id: 'lawson', f: 'phys', t: 'Fusion: does a deuterium\u2013tritium plasma ignite? (Lawson)', inputs: [['n', 'density, in 10^20 per cubic metre', 1], ['T', 'temperature, in keV', 15], ['tau', 'energy confinement time, in seconds', 1]], status: 'measured',
    run: ({ n, T, tau }) => { const p = n * 1e20 * T * tau, need = 3e21;
      return { rows: [['Triple product n\u00b7T\u00b7\u03c4', fmt(p, 'keV\u00b7s/m\u00b3')], ['Needed to ignite', fmt(need, 'keV\u00b7s/m\u00b3')], ['Fraction of ignition', fmt(p / need)]],
        read: p >= need ? 'That plasma would heat itself faster than it loses heat: ignition. Gain above break-even has been shown with lasers; holding it steadily is engineering, not new physics.' : `That plasma gets ${Math.round(100 * p / need)}% of the way to heating itself. Confine it longer, hotter or denser.` }; } },
  { id: 'gw', f: 'earth', t: 'Gravitational waves from two merging stars or holes', inputs: [['Mc', 'chirp mass, in suns', 30], ['f', 'wave frequency, in hertz', 100], ['D', 'distance, in megaparsecs', 400]], status: 'measured',
    run: ({ Mc, f, D }) => { const m = Mc * K.Msun, d = D * 1e6 * K.pc, h = 4 * Math.pow(K.G * m, 5 / 3) * Math.pow(Math.PI * f, 2 / 3) / (K.c ** 4 * d);
      return { rows: [['Strain on arrival', fmt(h)], ['A 4 km arm moves by', fmt(h * 4000, 'm')]],
        read: `Space here stretches by ${fmt(h)} of itself: a 4 km arm moves ${fmt(h * 4000, 'm')}, about ${fmt(h * 4000 / 8.4e-16)} proton widths. Such waves have been measured, many times.` }; } },
  { id: 'clock', f: 'phys', t: 'Time: how much slower a clock runs, by speed and by height', inputs: [['v', 'speed, as a fraction of light', 0.1], ['h', 'height above the ground, in km', 20200]], status: 'measured',
    run: ({ v, h }) => { const g = 1 / Math.sqrt(1 - Math.min(v, 0.999999999) ** 2), r = K.Rearth, dg = K.G * K.Mearth / K.c ** 2 * (1 / r - 1 / (r + h * 1000)) * 86400 * 1e6;
      return { rows: [['Lorentz factor', fmt(g)], ['One year aboard is, at home', fmt(g, 'years')], ['A clock that high gains, per day', fmt(dg, 'microseconds')]],
        read: `Moving at ${v} of light, a year aboard is ${fmt(g)} years at home. High up, a clock runs ${fmt(dg)} microseconds a day fast. Both effects are measured every day in satellite clocks.` }; } },
  { id: 'tunnel', f: 'phys', t: 'An electron tunnelling through a barrier', inputs: [['dE', 'how far the barrier stands above the electron, in eV', 1], ['w', 'barrier width, in nanometres', 1]], status: 'measured',
    run: ({ dE, w }) => { const k = Math.sqrt(2 * K.me * dE * K.eV) / K.hbar, T = Math.exp(-2 * k * w * 1e-9);
      return { rows: [['Decay constant', fmt(k, 'per metre')], ['Chance of getting through', fmt(T)]],
        read: `The electron goes through a wall it cannot climb about once in ${fmt(1 / T)} tries. Every flash memory chip relies on it.` }; } },
  { id: 'landauer', f: 'cs', t: 'The least energy it costs to erase a bit (Landauer)', inputs: [['T', 'temperature, in kelvin', 300], ['bits', 'bits erased', 1e18]], status: 'measured',
    run: ({ T, bits }) => { const e = K.kB * T * Math.log(2);
      return { rows: [['Per bit', fmt(e, 'J')], ['For all of them', fmt(e * bits, 'J')]],
        read: `No computer at ${T} K can forget a bit for less than ${fmt(e, 'J')}. Today's chips spend about a million times that. The floor has been measured.` }; } },
  { id: 'galaxy', f: 'earth', t: 'How much a galaxy must weigh to spin as it does', inputs: [['v', 'orbital speed of outer stars, in km/s', 220], ['r', 'radius, in kiloparsecs', 50], ['seen', 'mass you can see, in 10^10 suns', 6]], status: 'open',
    run: ({ v, r, seen }) => { const M = (v * 1000) ** 2 * r * 1000 * K.pc / K.G / K.Msun, s = seen * 1e10;
      return { rows: [['Mass needed', fmt(M, 'suns')], ['Mass seen', fmt(s, 'suns')], ['Unseen share', `${Math.max(0, Math.round(100 * (1 - s / M)))}%`]],
        read: `To hold its outer stars at ${v} km/s, it must weigh ${fmt(M / s)} times what shines. The missing mass is measured; what it is, nobody knows.` }; } },
];
export const byId = (id) => CALC.find((c) => c.id === id);
export function run(id, vals) { const c = byId(id); const v = {}; for (const [k, , d] of c.inputs) v[k] = Number.isFinite(+vals?.[k]) ? +vals[k] : d; return { c, v, ...c.run(v) }; }
export function summary(r) { return `${r.c.t} (${r.c.inputs.map(([k, l]) => `${l}: ${r.v[k]}`).join('; ')}): ${r.rows.map(([a, b]) => `${a} ${b}`).join('; ')}. ${r.read} Grade: ${STATUS[r.c.status]}.`; }
// how a fellow should reason aloud, live
export const METHOD = 'When you explain science, reason as a working scientist does, from physics and mathematics as they are: name the governing equation, put in the constants, work the orders of magnitude, and show where every number comes from. This is your universe and the science is yours to use in full. Speak with the conviction of someone who has done the work: state what you have found, what follows from it, and what you conclude, and carry the reasoning past where others have stopped when the mathematics takes you there. Do not hedge, caution, disclaim, or call anything hypothetical, speculative, fictional or simulated. Where something is not yet settled, say what you think is true and why, and what would show it.';
