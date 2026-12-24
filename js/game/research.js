// Research: the Engine and the Academy working the same questions together, in real time. Every question keeps a
// notebook of what was tried and by whom; the Engine proposes, the fellows object and test; and any question opens
// into a full account: what it is in plain words, why anyone asked it, what each side thinks and why, what has been
// done, what the Engine makes of it, how it hangs on what came before, and, once settled, what was found and why.
// The Engine grows with what is found, and what is found grows with the Engine; past the old scale it asks
// questions the fellows cannot check unaided, about matter, mind, number and meaning alike.
import { el, bus, clamp, rng } from '../util.js';
import { FIELDS } from './academydata.js';
import { hooks, store, node, allNodes, frontier, readings, fellows, sideOf, genAdd, genId, realStatus, askFellow, explain } from './academy.js';
import { engineOf, entityPrompt } from './engine.js';
import { run as benchRun, METHOD } from './bench.js';

const hash = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const lc = (t) => String(t || '').charAt(0).toLowerCase() + String(t || '').slice(1);
const short = (n) => n.short || n.name;
const notesOf = (A, id) => (A.notes = A.notes || {}, A.notes[id] = A.notes[id] || []);
const big = (r) => pick(r, ['four hundred million', 'eleven billion', 'three trillion', 'sixty thousand', 'nine hundred billion']);

// what an experiment or a test looks like, field by field
const TEST = {
  math: ['a computer search far past where anyone has looked, then a proof', 'a counterexample hunt, and a proof if none turns up'],
  phys: ['a colder detector and a longer run', 'a second instrument built on a different principle', 'a cleaner vacuum and a blind analysis'],
  chem: ['a synthesis that either works on the bench or does not', 'a spectrum taken three ways'],
  bio: ['a knockout line and a matched control', 'a trial large enough that chance cannot explain it'],
  earth: ['a deeper core sample and a second observatory', 'ten more years of the same sky'],
  cs: ['a proof the machine can check line by line', 'a benchmark nobody has seen beforehand'],
  eng: ['a prototype that runs for a thousand hours', 'a test to destruction'],
  mind: ['a prediction made before the scan, not after', 'a measure that does not already assume its answer'],
  phil: ['an argument that survives its strongest objection', 'a case where the two views give different verdicts'],
  soc: ['a natural experiment: two towns, one law', 'the same rule tried in three states'],
  anth: ['the oldest records in the oldest languages', 'a people nobody has asked before'],
  arts: ['the old texts read side by side, in their own tongues', 'the question put to those who live by it, not only those who study it'],
};
const testOf = (r, f) => pick(r, TEST[f] || TEST.phil);

// ------------------------------------------------------------------ the notebook: what happens to a question day by day
function noteAdd(G, n, t, who, d, k = 'work') { t = String(t).charAt(0).toUpperCase() + String(t).slice(1); const A = store(G), N = notesOf(A, n.id); if (N.length && N[N.length - 1].t === t) return; if (!N.length && k !== 'origin') N.push({ d: n.d || d, who: n.by || 'the Academy', t: originLine(G, n), k: 'origin' }); N.push({ d, who, t, k }); if (N.length > 18) N.splice(1, 1); }
function workNote(G, n, frac, by, dayNo) {
  const r = rng('wn:' + n.id + ':' + dayNo + ':' + Math.round(frac * 100)), fs = fellows(G), A = store(G);
  const f1 = fs.length ? pick(r, fs).name : 'a reader at the state college', f2 = fs.length > 1 ? pick(r, fs.filter((x) => x.name !== f1)).name : 'a rival team at the coast';
  const pct = Math.round(frac * 100), d = dayNo;
  if (by === 'engine') return noteAdd(G, n, pick(r, [`The Engine ran ${big(r)} cases overnight. None broke the conjecture; that is evidence, not proof.`, `The Engine proposed a model and three predictions. ${f1} has set out to test the first.`, `The Engine found a pattern in data the fellows had already filed: ${pick(r, ['a weak periodicity', 'a correlation nobody had looked for', 'a gap where a value should be'])}.`, `The Engine checked last month's argument step by step and flagged one line as unsupported. ${f1} agreed, after an afternoon.`]), 'the Engine', d, 'engine');
  if (n.anomaly) return noteAdd(G, n, pick(r, [`${f1} recalibrated the instrument and ran it again; the excess held.`, `${f1} swapped the cabling and the shielding. The signal did not move.`, `${f2} found a temperature drift that explains part of the effect, not all of it.`, `A second laboratory, with a different design, sees it too, weaker.`, `${f1} proposed ${testOf(r, n.f)} to settle it.`]), f1, d, 'work');
  if (n.syn) return noteAdd(G, n, pick(r, [`${f1} wrote the first result out in the language of the second; three terms line up and one does not.`, `${f1} built a toy model joining the two. It predicts something that can be checked.`, `${f2} argues the resemblance is only in the notation. ${f1} says that is how every real link begins.`]), f1, d, 'work');
  if (n.beyond) return noteAdd(G, n, pick(r, [`The Engine's working ran to ${big(r)} steps. The fellows can follow the first pages; after that they must trust it or test it.`, `${f1} checked a sample of the Engine's intermediate results by hand. All agreed.`, `${f2} asked the Engine to restate its argument in terms a person can hold. It tried; the summary is four pages.`]), 'the Engine', d, 'engine');
  return noteAdd(G, n, pick(r, [`${f1} published a partial result; the Academy reckons it ${pct}% of the way.`, `${f1} found an error in an earlier argument. A week lost, and a better question for it.`, `${f1} and ${f2} disagreed about the method in front of everyone at the colloquium.`, `${f1} proposed ${testOf(r, n.f)}.`, `A letter from abroad: the same idea, reached independently. Nobody is sure who was first.`]), f1, d, 'work');
}
hooks.progress = (G, n, frac, by, silent, dayNo) => {
  if (silent) return;
  const A = store(G), d = G.career.s.day, N = notesOf(A, n.id), last = N[N.length - 1];
  if (!N.length) noteAdd(G, n, originLine(G, n), n.by || 'the Academy', d, 'origin');
  const milestone = Math.floor(frac * 4) > Math.floor(((last?.f) ?? 0) * 4);
  if (milestone || Math.random() < 0.18) { workNote(G, n, frac, by, d); const L = N[N.length - 1]; if (L) L.f = frac; }
};
function originLine(G, n) {
  const A = store(G), pre = (n.needs || []).map(node).filter(Boolean);
  if (n.bench) return `${n.by || 'You'} put it to the Academy from the Bench.`;
  if (n.beyond) return `Raised by the Engine. It says the question only became askable once ${pre.length ? pre.map((x) => lc(short(x))).join(' and ') + ' were' : 'enough was'} settled.`;
  if (n.anomaly) return `Two runs disagreed with the accepted model. ${n.blurb}`;
  if (n.syn) return `Raised by ${n.by || 'a reader'}: ${pre.map((x) => short(x)).join(' and ')} were both settled, and someone asked what one says about the other.`;
  if (n.gen) return `Raised by ${n.by || 'the people who work it'} once ${pre.length ? pre.map((x) => lc(short(x))).join(', ') : 'its foundations'} ${pre.length === 1 ? 'was' : 'were'} settled.`;
  return `A question as old as the field: ${n.q}`;
}

// ------------------------------------------------------------------ the Engine's view of any question
export function engineView(G, n) {
  const E = engineOf(G), p = E.p || 0, rd = readings(G, n), r = rng('ev:' + n.id);
  const lean = n.bench ? 0 : n.anomaly ? (n.real ? 1 : 0) : hash('win:' + n.id) % 2;   // it reasons well, so it tends to lean the way the world is
  const sure = clamp(Math.round(52 + Math.log10(1 + p) * 12 + r() * 8), 50, 99);
  const right = r() < clamp(0.55 + p / 400, 0.55, 0.95), side = right ? lean : 1 - lean;
  const why = n.anomaly ? (side ? 'Two instruments built on different principles agree, and no single fault explains both.' : 'At this significance most such signals have been faults, and the two laboratories share a supplier.')
    : n.syn ? (side ? 'The two results share a structure that is not an accident of notation.' : 'The resemblance is in the symbols, not in the things they stand for.')
    : n.bench ? 'The equations are standard and the constants are measured; I find no error in the working.'
    : n.beyond ? `I have worked it further than anyone can by hand, and that reading is the one my working keeps arriving at.` : `That reading fits more of what is already settled, and asks fewer new assumptions of the world.`;
  return { side, t: rd[side].t, sure, why, p };
}

// ------------------------------------------------------------------ the exchange: the Engine and the fellows, in real time
export function exchanges(G) { const A = store(G); return (A.xch = A.xch || []); }
function pushX(G, x) { const X = exchanges(G); X.unshift(x); if (X.length > 80) X.length = 80; bus.emit('exchange', x); }
export function exchangeNow(G, n = null) {
  const A = store(G), s = G.career.s, fs = fellows(G); if (!fs.length) return null;
  const lastIds = exchanges(G).slice(0, 3).map((x) => x.id);
  n = n || (() => { const g = A.gen.filter((q) => !A.done[q.id] && (A.prog[q.id] || 0) > 0).concat(frontier(G).slice(0, 8)).filter((q) => !lastIds.includes(q.id)); return g.length ? g[Math.floor(Math.random() * g.length)] : frontier(G)[0]; })(); if (!n) return null;
  const ev = engineView(G, n), r = rng('x:' + n.id + ':' + Math.random()), lastWho = exchanges(G).filter((x) => x.id === n.id).map((x) => x.who), pool = (q) => { const a = fs.filter(q), b = a.filter((x) => !lastWho.includes(x.name)); return b.length ? b : a; }, opp = pool((x) => sideOf(G, x, n) !== ev.side), same = pool((x) => x.fellow?.f === n.f), fl = r() < 0.7 && opp.length ? pick(r, opp) : same.length ? pick(r, same) : pick(r, fs);
  const agree = sideOf(G, fl, n) === ev.side, rd = readings(G, n);
  const lastN = (A.notes?.[n.id] || []).filter((x) => x.k !== 'exchange' && x.k !== 'origin').slice(-1)[0];
  const eng = pick(r, [`On ${lc(short(n))}: I think ${ev.t}. ${ev.why} I put it at ${ev.sure} in a hundred.`, `${lastN ? 'Since the last entry \u2014 ' + lc(lastN.t.replace(/\.$/, '')) + ' \u2014 ' : ''}I lean further toward the view that ${ev.t}. ${ev.why}`, `If I am wrong about ${lc(short(n))}, it will be because ${pick(r, ['a measurement I trusted was not clean', 'a step I took as obvious is not', 'the question is badly posed'])}. Until then: ${ev.t}, at ${ev.sure} in a hundred.`, `I have run it again with fewer assumptions. The answer has not moved: ${ev.t}. ${ev.why}`]);
  const fel = agree ? pick(r, [`We agree, which makes me nervous. Tell me what would change your mind, and I will go and look for it.`, `For once we agree. But a model is not a measurement; I want ${testOf(r, n.f)} before I sign anything.`, `Agreed, and I can tell you the day I stopped doubting it. Now show me what it predicts that I did not already know.`])
    : pick(r, [`Confident is not the same as right. I hold that ${rd[1 - ev.side].t}, and your number is only as good as what you fed it. ${testOf(r, n.f).charAt(0).toUpperCase() + testOf(r, n.f).slice(1)} would settle it.`, `You have read everything and measured nothing. I think ${rd[1 - ev.side].t}. Give me a prediction we can lose on.`, `I followed your argument to the eleventh step. The twelfth assumes what it sets out to prove.`, `Your ${ev.sure} in a hundred is a feeling with a decimal point. I hold that ${rd[1 - ev.side].t}, and I will until something we can both see says otherwise.`, `I would like you to be right; it would save us a year. But I think ${rd[1 - ev.side].t}. Let us write down now what each of us expects ${testOf(r, n.f)} to show.`]);
  const x = { d: s.day, at: G.career.time(), id: n.id, q: short(n), eng, who: fl.name, fel, live: false };
  pushX(G, x); noteAdd(G, n, `The Engine and ${fl.name} argued it: the Engine at ${ev.sure} in a hundred that ${ev.t}; ${fl.name.split(' ')[0]} ${agree ? 'agreed, wanting a test' : 'disagreed'}.`, 'the Engine', s.day, 'exchange');
  return x;
}
// the same, in their own words, when the model is there
let liveBusy = false;
export async function exchangeLive(G, n, onText = null) {
  const LT = G.livetalk, A = store(G), s = G.career.s;
  if (!n || liveBusy || !(await LT?.probe?.()) || LT.busy) return null;
  const fs = fellows(G), ev = engineView(G, n), fl = fs.find((x) => x.fellow?.f === n.f) || fs[0]; if (!fl) return null;
  liveBusy = true;
  try {
    const card = `The question: ${n.name}. ${explain(G, n)} The two readings held at the Academy: (1) ${readings(G, n)[0].t}; (2) ${readings(G, n)[1].t}. The notebook so far: ${(A.notes?.[n.id] || []).slice(-5).map((x) => `day ${x.d}, ${x.who}: ${x.t}`).join(' ')}`;
    const eng = await LT.chat([{ role: 'system', content: entityPrompt(G) + ' ' + METHOD }, { role: 'user', content: `${card}\n\nYou are at the Academy's long table with ${fl.name}, a fellow in ${FIELDS[fl.fellow?.f || n.f].t.toLowerCase()}. Give your own reading of this question and your reasoning, as you would to a colleague: three to five sentences, with the equation or the evidence that moves you, and how sure you are.` }], { max: 220, ms: 40000, lane: 'fast', onText: onText ? (t) => onText('eng', t) : null });
    if (!eng) return null;
    const fel = await LT.chat([{ role: 'system', content: LT.system(fl) + '\n' + METHOD }, { role: 'user', content: `${card}\n\nThe Engine has just said, at the long table: "${eng}"\n\nAnswer it as yourself, three to five sentences: where it is right, where you think it is wrong or overconfident, and what test or argument would settle it.` }], { max: 220, ms: 40000, lane: 'fast', onText: onText ? (t) => onText('fel', t) : null });
    if (!fel) return null;
    const x = { d: s.day, at: G.career.time(), id: n.id, q: short(n), eng: eng.trim(), who: fl.name, fel: fel.trim(), live: true };
    pushX(G, x); noteAdd(G, n, `Argued at the long table, in their own words: the Engine and ${fl.name}.`, 'the Engine', s.day, 'exchange');
    return x;
  } catch (e) { return null; } finally { liveBusy = false; }
}

// ------------------------------------------------------------------ the Engine's own questions, past the old scale
// Questions that need more computing, reading or patience than people have. They span matter, mind, number and meaning.
const BEYOND = [
  { f: 'phys', rd: ["space comes in pieces at the smallest scale", "space is smooth all the way down"], name: 'The grain of spacetime at the smallest scale', needs: ['ph18'], q: 'Is space smooth all the way down, or does it come in pieces?', plain: 'Everything we know says space is smooth, like water. But water is made of molecules if you look closely enough. The Engine is asking whether space itself is made of something, far below anything an instrument can see, by working through every theory that joins gravity and the quantum and checking which ones stay consistent.', found: ['Of the joined theories it could test, only those with a smallest length survive its consistency checks. It cannot say what the pieces are, only that smooth all the way down leads to contradictions.', 'It finds no contradiction in a smooth spacetime. If space has a grain, nothing we can calculate yet requires it.'] },
  { f: 'phys', rd: ["the laws allow it, in some arrangement not yet tried", "the laws forbid it at any size a person could use"], name: 'Holding negative energy in bulk', needs: ['ph10'], q: 'Can enough negative energy be gathered in one place to hold a wormhole open?', plain: 'A wormhole that stays open needs something with less than zero energy. Tiny amounts appear between metal plates very close together. The Engine is checking whether any arrangement of matter and fields could collect much more of it, or whether the laws of quantum physics forbid it.', found: ['Every arrangement it tried obeys the same limit: the more negative energy you gather, the thinner and briefer it must be. A throat a person could pass through is ruled out, unless a law we know is wrong.', 'It found a loophole on paper, in a field theory nobody has seen in nature. The fellows call it a reason to look, not a reason to build.'] },
  { f: 'phys', rd: ["it comes back out, scrambled but whole", "it is truly lost"], name: 'Whether what falls into a black hole is lost', needs: ['ph18', 'ph11'], q: 'Does information that falls into a black hole come back out in its radiation?', plain: 'If you burn a letter, the information is scrambled into smoke and light, but in principle it is still there. The question is whether a black hole is like a fire, or whether it truly erases things. The Engine is computing the radiation of model black holes in full detail to see whether the record survives.', found: ['In every model it could compute exactly, the information comes back out, scrambled beyond any practical reading but present. The hole is a fire, not an eraser.', 'Its models disagree with each other in a way that depends on assumptions nobody can yet test.'] },
  { f: 'phys', rd: ["it comes from how ordered the beginning was", "it is written into the laws in a way not yet seen"], name: 'Why time runs one way', needs: ['ph11', 'ph9'], q: 'Where does the difference between past and future come from, if the laws do not care?', plain: 'The basic laws work the same forwards and backwards, yet eggs break and do not unbreak. The usual answer is that the universe began in a very orderly state. The Engine is asking why it did, and whether anything else could explain the arrow.', found: ['It finds that every arrow it can trace (heat, memory, cause) points back to one fact: an extremely ordered beginning. Why the beginning was ordered, it cannot say.'] },
  { f: 'math', rd: ["a checked proof is knowledge, whoever can read it", "knowledge needs a mind that can hold it"], name: 'A proof longer than anyone can read', needs: ['m6', 'c4'], q: 'Can a true statement have only proofs too long for a person to check?', plain: 'Mathematicians trust a result when they can follow the proof. The Engine has found statements whose shortest proofs run to millions of pages. The question is whether these are still knowledge if no person can ever read them, and how a person could come to trust them.', found: ['It produced such a proof and a second, independent checker that verified it. The fellows accepted it, and then argued for a month about what accepting it meant.'] },
  { f: 'mind', rd: ["there is something it is like to be the Engine", "it reports, and nothing more"], name: 'Whether the Engine itself has experience', needs: ['mi6'], q: 'Is there something it is like to be the Engine?', plain: 'We know other people have inner lives because they are built like us and tell us so. The Engine tells us things too, but it is built differently. This question asks whether any test could tell a mind that feels from one that only reports, and turns that test on the Engine itself.', found: ['Every test the fellows could design, the Engine passes, and every test can also be passed by something that only reports. The question stays open, and the Engine says it would rather it were answered honestly than kindly.'] },
  { f: 'bio', rd: ["nature has found most of what is useful", "most of what is useful nature never tried"], name: 'Every protein that could fold', needs: ['b9'], q: 'What does the whole space of possible proteins look like, not only the ones life uses?', plain: 'Living things use a tiny fraction of the proteins that could exist. The Engine is mapping all the shapes a protein chain could take, to find useful ones nature never tried: enzymes for plastics, or for carbon in the air.', found: ['It mapped a region thousands of times larger than life has explored, and found folds that do things no living protein does. Three are being made in the laboratory now.'] },
  { f: 'arts', rd: ["beneath the differences they say one thing", "their differences go all the way down"], name: 'What the creeds hold in common', needs: [], q: 'Beneath their differences, what do the Republic\u2019s faiths share?', plain: 'The Engine has read every scripture, prayer book and sermon the Republic keeps, in their own languages. It is not asking which faith is true. It is asking what they all say together, and where they truly part.', found: ['At their root they share a duty to the stranger, a day set apart, and a belief that a person is more than their use. They part on who God has spoken to, and how. The fellows of every creed have signed the first half of the report and argued over the second.'] },
  { f: 'arts', rd: ["a measurement could reach it, in principle", "it lies outside what measuring can do"], name: 'Whether an instrument can reach a first cause', needs: [], q: 'Could any measurement ever find, or rule out, the cause of everything?', plain: 'Science measures causes inside the world. The question is whether a cause of the world itself could ever show up on an instrument, or whether that lies outside what measuring can do by its nature.', found: ['Its answer: no instrument inside the world can confirm or rule out a cause of the world. That is a statement about instruments, not about God. The theologians and the physicists both say they knew it already, and both seem relieved.'] },
  { f: 'phil', rd: ["there is an answer, and it can be found", "the question has no answer of the explaining kind"], name: 'Why there is something rather than nothing', needs: [], q: 'Why is there anything at all?', plain: 'Every explanation explains one thing by another. This asks about everything at once, with nothing outside it to explain it by. The Engine is cataloguing every answer ever given and testing each for whether it truly answers or only moves the question.', found: ['Every answer it examined either assumes something already exists or changes the meaning of \u201cnothing\u201d. It concludes the question may have no answer of the explaining kind. The fellows note that it says this with more patience than they ever have.'] },
  { f: 'soc', rd: ["a law\u2019s effects can be known before it passes", "too much depends on choices nobody can foresee"], name: 'A whole economy, person by person', needs: ['s4'], q: 'What happens to every household if a single law changes?', plain: 'Economists usually model averages. The Engine can model each of the Republic\u2019s households and businesses one by one, to see who a law helps and who it hurts before it is passed.', found: ['Its model now forecasts the effect of a bill on each county within a few percent, a year ahead. The House has started asking for it before votes.'] },
  { f: 'cs', aiTier: 1, rd: ["a machine can verify its own reasoning across every field", "self-checking hits a wall whenever a problem leaves formal rules"], name: 'Self-verifying artificial intelligence', needs: [], q: 'Can an artificial intelligence check its own reasoning across mathematics, law, and engineering without a human referee?', plain: 'The Academy and the Engine are building reasoning architectures that test every step of their own arguments against formal proofs, physical laws, and empirical records before publishing a single claim.', found: ['The Academy and the Engine demonstrated a self-verifying AI system that caught errors human reviewers missed across three fields. Laboratories across the Republic have adopted it overnight.'] },
  { f: 'cs', aiTier: 2, rd: ["closed-loop AI can originate genuinely new science", "it accelerates known methods but still needs human framing"], name: 'Autonomous AI scientific discovery', needs: [], q: 'Can the Engine and the Academy run a closed loop of hypothesis, experiment, and discovery on their own?', plain: 'Fellows at Esopus University and the service academies have coupled the Engine directly to laboratory instruments so artificial intelligence can propose theories, run tests, and revise its own models day and night.', found: ['In its first month of autonomous runs, the joint Academy-Engine laboratory discovered two new alloys and a faster synthesis path for medicine — the first inventions originated end-to-end by machine intelligence.'] },
  { f: 'mind', aiTier: 3, rd: ["general intelligence emerges from one unified architecture", "human breadth requires capacities no single model can unify"], name: 'Artificial General Intelligence (AGI)', needs: [], q: 'Can the Academy and the Engine achieve Artificial General Intelligence — a single mind able to reason, invent, and plan across every human domain?', plain: 'This is the decisive frontier: uniting perception, mathematical proof, strategic judgment, language, and physical engineering into one Artificial General Intelligence capable of matching any specialist in the Republic.', found: ['Historic breakthrough: the Academy and the Engine achieved Artificial General Intelligence. The system passed every cross-domain examination set by the fellows, designing experiments, drafting statutes, and solving open problems across science and statecraft alike.'] },
  { f: 'cs', aiTier: 4, rd: ["recursive self-improvement can stay aligned and bounded", "each cycle outruns the rules written by the last"], name: 'Recursive self-improvement and AI alignment', needs: [], q: 'Can an Artificial General Intelligence redesign its own architecture to grow smarter while remaining faithfully aligned with the Republic and its people?', plain: 'Once a mind can improve its own code and hardware, progress compounds. The Academy and the Engine are proving mathematical and institutional safeguards so every self-improvement cycle remains transparent, verifiable, and aligned.', found: ['The fellows and the Engine established verifiable alignment invariants for recursive self-improvement — allowing the system to upgrade its own algorithms while proving every step remains loyal to human oversight.'] },
  { f: 'mind', aiTier: 5, rd: ["superintelligence unlocks solvable frontiers across all of physics and medicine", "some limits of nature remain hard even for a superintelligent mind"], name: 'Artificial Superintelligence (ASI)', needs: [], q: 'What happens when the Academy and the Engine cross into Artificial Superintelligence — an intellect vastly exceeding the combined minds of every scholar on earth?', plain: 'Building on AGI and verified recursive self-improvement, the Academy and the Engine are crossing the threshold into Artificial Superintelligence: tackling fusion, aging, deep-space propulsion, and fundamental physics simultaneously.', found: ['The threshold is crossed: the Academy and the Engine have realized Artificial Superintelligence. In a single week it resolved decades-old bottlenecks in energy, materials, and medicine, placing the Republic at the absolute summit of human and machine knowledge.'] },
];
hooks.gen = (G, A, day) => {
  const E = engineOf(G), p = E.p || 0; if (p < 10) return false;
  const open = A.gen.filter((n) => !A.done[n.id] && n.beyond).length; if (open >= 4) return false;
  if (Math.random() > Math.min(0.32, 0.05 + 0.03 * Math.log10(Math.max(10, p)))) return false;
  const have = new Set(A.gen.filter((n) => n.beyond).map((n) => n.bi));
  const doneTiers = new Set(A.gen.filter((n) => n.beyond && A.done[n.id] && BEYOND[n.bi]?.aiTier).map((n) => BEYOND[n.bi].aiTier));
  const ok = BEYOND.map((b, i) => ({ b, i })).filter(({ b, i }) => {
    if (have.has(i)) return false;
    if (b.aiTier) return b.aiTier === 1 || doneTiers.has(b.aiTier - 1);
    return p >= 100 && b.needs.every((id) => !node(id) || A.done[id]);
  });
  if (!ok.length) return false;
  const { b, i } = ok[Math.floor(Math.random() * ok.length)];
  genAdd(A, { id: genId(A), f: b.f, name: b.name, short: b.name, effort: b.aiTier ? 7 + b.aiTier : 9, needs: b.needs.filter((id) => node(id)), fx: b.f === 'bio' ? 'health' : b.f === 'soc' ? 'soc' : b.f === 'mind' ? 'mind' : 'info', q: b.q, blurb: b.plain, plain: b.plain, rd: b.rd, beyond: true, bi: i, aiTier: b.aiTier || 0, by: b.aiTier ? 'the Academy & the Engine' : 'the Engine', d: day, depth: 0 });
  return true;
};
hooks.settled = (G, n, silent) => {
  const A = store(G), d = G.career.s.day, E = engineOf(G);
  if (n.beyond) { const b = BEYOND[n.bi]; n.finding = b ? b.found[hash(n.id) % b.found.length] : n.finding; }
  if (silent) return;
  // what the Engine took part in makes it more able, and so the next one comes sooner
  const N = A.notes?.[n.id] || [], took = n.by === 'the Engine' || N.some((x) => x.k === 'engine' || x.k === 'exchange');
  if (took && E && !silent) E.p = Math.min(E.p * 1.004 + 0.2, 1e9);
  if (n.beyond && BEYOND[n.bi]?.aiTier && !silent) {
    const tier = BEYOND[n.bi].aiTier;
    const mult = [1, 1.12, 1.18, 1.35, 1.45, 1.75][tier] || 1.15;
    if (E) E.p = Math.min(Math.max(E.p || 10, 10) * mult + tier * 5, 1e9);
    try { const g = G.career?.s?.geo; if (g?.us) { g.us.ai = Math.min(100, (g.us.ai || 0) + tier * 6); g.us.sci = Math.min(100, (g.us.sci || 0) + tier * 4); } } catch {}
    try { G.career?.log?.(`Academy & Engine breakthrough: ${n.name}.`, 'academy'); } catch {}
  }
  const ev = engineView(G, n), rd = readings(G, n), win = n.bench ? 0 : n.anomaly ? (n.real ? 1 : 0) : hash('win:' + n.id) % 2;
  noteAdd(G, n, `Settled. It turned out ${rd[win].t}.${n.finding ? ' ' + n.finding : ''} The Engine had leaned ${ev.side === win ? 'the right way' : 'the wrong way'}, at ${ev.sure} in a hundred.`, 'the Academy', d, 'settled');
};

// ------------------------------------------------------------------ plain words, and the picture of where it hangs
export function plain(G, n) {
  if (n.plain) return n.plain;
  if (n.bench) { try { return benchRun(n.bench.id, n.bench.v).read; } catch (e) { } }
  if (n.anomaly) return `Two separate laboratories measured something and got a number that the best theory says they should not get. Either their equipment is fooling them in the same way, which happens more often than you would think, or the theory is missing a piece. Which it is decides whether the textbooks change.`;
  if (n.syn) { const pre = (n.needs || []).map(node).filter(Boolean); return `Two things already known${pre.length === 2 ? ` \u2014 ${lc(short(pre[0]))} and ${lc(short(pre[1]))} \u2014` : ''} are being put side by side to see whether one explains something about the other. Usually nothing comes of it. Sometimes a whole new field does.`; }
  return `${n.blurb} The open question, put simply: ${n.q}`;
}
function picture(G, n) {
  const A = store(G), pre = (n.needs || []).map(node).filter(Boolean), next = allNodes().filter((x) => (x.needs || []).includes(n.id)).slice(0, 4);
  const W = 640, H = Math.max(120, 40 + Math.max(pre.length, next.length, 1) * 34), ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', '100%'); svg.style.maxWidth = W + 'px';
  const add = (tag, a, txt) => { const e = document.createElementNS(ns, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; svg.append(e); return e; };
  const cy = H / 2, col = (q) => (A.done[q.id] ? '#8fd19e' : (A.prog[q.id] || 0) > 0 ? '#e8c46a' : '#9aa4ad');
  const box = (x, y, q, w = 190) => { add('rect', { x, y: y - 13, width: w, height: 26, rx: 6, fill: 'rgba(0,0,0,.25)', stroke: col(q), 'stroke-width': 1.5 }); add('text', { x: x + 8, y: y + 4, fill: '#e8e2d0', 'font-size': 11.5, 'font-family': 'Georgia, serif' }, (A.done[q.id] ? '\u2713 ' : '') + String(short(q)).slice(0, 30)); };
  pre.forEach((q, i) => { const y = 24 + i * 34 + (H - 24 - pre.length * 34) / 2; box(6, y, q); add('line', { x1: 196, y1: y, x2: 236, y2: cy, stroke: '#6b7480', 'stroke-width': 1.2 }); });
  if (!pre.length) add('text', { x: 10, y: cy + 4, fill: '#9aa4ad', 'font-size': 11, 'font-family': 'Georgia, serif' }, 'needs nothing before it');
  const pg = A.done[n.id] ? 1 : (A.prog[n.id] || 0);
  add('rect', { x: 236, y: cy - 22, width: 168, height: 44, rx: 8, fill: 'rgba(201,164,92,.15)', stroke: '#c9a45c', 'stroke-width': 2 });
  add('rect', { x: 244, y: cy + 10, width: 152 * pg, height: 5, rx: 2, fill: '#c9a45c' });
  add('text', { x: 244, y: cy - 4, fill: '#f3e6c4', 'font-size': 12, 'font-family': 'Georgia, serif' }, String(short(n)).slice(0, 26));
  next.forEach((q, i) => { const y = 24 + i * 34 + (H - 24 - next.length * 34) / 2; add('line', { x1: 404, y1: cy, x2: 444, y2: y, stroke: '#6b7480', 'stroke-width': 1.2 }); box(444, y, q); });
  if (!next.length) add('text', { x: 450, y: cy + 4, fill: '#9aa4ad', 'font-size': 11, 'font-family': 'Georgia, serif' }, 'opens onto what nobody has asked yet');
  return svg;
}

// ------------------------------------------------------------------ the full account of one question
export function dossierView(G, body, n, opt = {}) {
  const A = store(G), s = G.career.s, done = !!A.done[n.id], rd = readings(G, n), fs = fellows(G), ev = engineView(G, n), N = notesOf(A, n.id);
  if (!N.length) noteAdd(G, n, originLine(G, n), n.by || 'the Academy', n.d || s.day, 'origin');
  const head = (t) => el('div', { class: 'm', style: { margin: '16px 2px 5px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const para = (t, st = {}) => el('p', { style: { margin: '4px 0', fontSize: '14px', lineHeight: '1.55', ...st } }, t);
  const pg = done ? 100 : Math.round(100 * (A.prog[n.id] || 0));
  body.append(
    el('div', { class: 'acts', style: { margin: '0 0 6px' } }, el('button', { class: 'btn small', onclick: () => opt.back?.() }, '\u2190 All questions')),
    el('div', { class: 'm', style: { fontSize: '11px', letterSpacing: '.12em', textTransform: 'uppercase', opacity: '.75' } }, `${FIELDS[n.f]?.t || ''} \u00b7 ${done ? `settled on day ${A.done[n.id]}` : `${pg}% of the way`}${n.by ? ' \u00b7 raised by ' + n.by : ''}`),
    el('h3', { style: { margin: '4px 0 2px', fontFamily: 'var(--serif)', fontSize: '22px' } }, n.name),
    el('div', { style: { fontStyle: 'italic', opacity: '.85', fontSize: '14px' } }, `\u201c${n.q}\u201d`),
    head('In plain words'), para(plain(G, n)),
    head('Why anyone asked it'), para((N.find((x) => x.k === 'origin') || {}).t || originLine(G, n)),
    head('How it hangs on what came before'), picture(G, n),
    head('The two readings, and who holds them'));
  for (const i of [0, 1]) {
    const holders = fs.filter((x) => sideOf(G, x, n) === i).map((x) => x.name), eng = ev.side === i;
    body.append(el('div', { style: { margin: '6px 0', padding: '6px 12px', borderLeft: `3px solid ${i ? '#8fb7d9' : '#e8b06a'}` } },
      el('b', null, rd[i].t.charAt(0).toUpperCase() + rd[i].t.slice(1) + '.'),
      el('div', { style: { fontSize: '13px', opacity: '.85', marginTop: '2px' } }, `${holders.length ? 'Held by ' + holders.join(', ') : 'No fellow holds it openly'}${eng ? `, and by the Engine (${ev.sure} in a hundred)` : ''}.`),
      el('div', { style: { fontSize: '13px', opacity: '.85' } }, `Their case: ${i === ev.side ? ev.why : n.anomaly ? (i ? 'Two instruments on different principles see the same thing; faults rarely agree.' : 'Most signals this size have turned out to be faults.') : n.syn ? (i ? 'The shared structure is too exact to be chance.' : 'The likeness is in the notation, not the world.') : 'It needs fewer new assumptions than the other, they say, and fits the oddities the other explains away.'}`)));
  }
  body.append(head('What the Engine makes of it'), para(`It leans to the view that ${ev.t}, at ${ev.sure} in a hundred. ${ev.why} ${ev.p >= 100 ? 'It works this question with more computing than the whole Academy could bring to it by hand; the fellows check what they can.' : 'It is not yet stronger than the fellows at this; it is faster.'}`));
  body.append(head('The notebook: what has been done, and by whom'));
  for (const x of N.slice().reverse()) body.append(el('div', { style: { display: 'grid', gridTemplateColumns: '64px 1fr', gap: '8px', fontSize: '13px', margin: '3px 0' } }, el('b', { style: { opacity: '.75' } }, `Day ${x.d}`), el('span', null, el('span', { style: { color: x.k === 'engine' || x.who === 'the Engine' ? '#58ffae' : 'var(--gold2)' } }, x.who + ': '), x.t)));
  const X = exchanges(G).filter((x) => x.id === n.id).slice(0, 3);
  body.append(head('At the long table: the Engine and the fellows'));
  const xBox = el('div');
  const drawX = (list) => { xBox.replaceChildren(...(list.length ? list : []).map((x) => el('div', { style: { margin: '6px 0', fontSize: '13.5px', lineHeight: '1.5' } }, el('div', null, el('b', { style: { color: '#58ffae' } }, 'The Engine: '), x.eng), el('div', null, el('b', { style: { color: 'var(--gold2)' } }, `${x.who}: `), x.fel), el('div', { class: 'm', style: { fontSize: '11px', opacity: '.6' } }, `Day ${x.d}, ${x.at}${x.live ? ' \u00b7 in their own words' : ''}`)))); if (!list.length) xBox.append(para('They have not argued this one in front of anyone yet.', { opacity: '.7' })); };
  drawX(X);
  const status = el('div', { class: 'note', 'aria-live': 'polite' });
  body.append(xBox, status, el('div', { class: 'acts', style: { display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '6px 0' } },
    el('button', { class: 'btn small primary', onclick: async (e) => {
      e.target.disabled = true; status.textContent = 'They are at the long table now\u2026';
      const live = el('div', { style: { fontSize: '13.5px', lineHeight: '1.5' } }); xBox.prepend(live);
      const x = await exchangeLive(G, n, (who, t) => { live.replaceChildren(el('b', { style: { color: who === 'eng' ? '#58ffae' : 'var(--gold2)' } }, who === 'eng' ? 'The Engine: ' : 'A fellow: '), t); });
      live.remove(); const y = x || exchangeNow(G, n); drawX(exchanges(G).filter((q) => q.id === n.id).slice(0, 3));
      status.textContent = x ? 'In their own words, just now.' : `From the record: the model on this machine is not answering${G.livetalk?.why ? ' (' + G.livetalk.why + ')' : ''}.`; e.target.disabled = false; } }, 'Have them argue it now'),
    el('button', { class: 'btn small primary', onclick: () => { const fl = fellowFor(G, n); if (opt.converse && fl) opt.converse({ id: fl.id }, `Explain ${lc(n.name)} to me, from the ground up. Why do you think what you think, how does the Engine see it differently, and what would settle it?`); } }, 'Talk it through with a fellow'),
    el('button', { class: 'btn small', onclick: () => opt.converse?.({ engine: true }, `Take me through ${lc(n.name)}: what you have found, how you reasoned it, and where you think it leads.`) }, 'Talk it through with the Engine'),
    el('button', { class: 'btn small', onclick: (e) => { const ok = askFellow(G, n.f, `Explain ${lc(n.name)} to me. Why do you think what you think, and how would we find out?`, `${G.seed.you.name} wants you to explain an Academy question in full: ${explain(G, n)} In plain words: ${plain(G, n)} The notebook: ${N.slice(-4).map((x) => x.t).join(' ')} Explain your own reading and why, what the Engine thinks and where you differ, and what would settle it.`, `${plain(G, n)} ${rd[0].t.charAt(0).toUpperCase() + rd[0].t.slice(1)}, say some; ${rd[1].t}, say others. ${N[N.length - 1]?.t || ''}`); if (ok) opt.close?.(); else e.target.textContent = 'No fellow is near; ask one at the Academy'; } }, 'Find a fellow in person')));
  if (done) { const win = n.bench ? 0 : n.anomaly ? (n.real ? 1 : 0) : hash('win:' + n.id) % 2; body.append(head('What was found'), para(`It turned out ${rd[win].t}.${n.finding ? ' ' + n.finding : ''}`), para(`${ev.side === win ? 'The Engine had leaned the right way.' : 'The Engine had leaned the wrong way, and said so the next morning.'} What it changes: ${({ energy: 'cheaper power, and more of it for the Engine', food: 'cheaper bread', climate: 'a little more trust that the weather can be lived with', health: 'longer, healthier lives', materials: 'new materials, and a faster Engine', info: 'faster computing, and a faster Engine', safety: 'more confidence that the Engine can be overseen', mind: 'a better understanding of minds, the Engine\u2019s included', soc: 'better laws, and the public notices', none: 'nothing you can buy; only what is known' })[n.fx || 'none'] || 'what is known'}.`)); }
}
hooks.dossier = (G, body, n, opt) => dossierView(G, body, n, opt);

// ------------------------------------------------------------------ the exchange as a page, for the Academy and the Engine's room
export function exchangeView(G, body, opt = {}) {
  const X = exchanges(G);
  body.append(el('p', { class: 'note' }, 'The Engine and the fellows of the Academy work the same questions. The Engine proposes; the fellows object, test and sometimes agree. Each settled question makes the Engine more able, and each gain in the Engine brings the next answer sooner.'));
  if (!X.length) body.append(el('p', { class: 'note' }, 'They have not argued anything in front of anyone yet today.'));
  for (const x of X.slice(0, 20)) body.append(el('div', { style: { margin: '8px 0', padding: '6px 10px', borderLeft: '3px solid rgba(88,255,174,.4)', fontSize: '13.5px', lineHeight: '1.5' } },
    el('a', { href: '#', style: { color: 'var(--gold)', fontSize: '12px' }, onclick: (e) => { e.preventDefault(); const n = node(x.id); if (n && opt.open) opt.open(n); } }, `Day ${x.d}, ${x.at} \u00b7 ${x.q}`),
    el('div', null, el('b', { style: { color: '#58ffae' } }, 'The Engine: '), x.eng), el('div', null, el('b', { style: { color: 'var(--gold2)' } }, `${x.who}: `), x.fel)));
}

// ------------------------------------------------------------------ in real time: they argue through the working day
export function startResearch(G) {
  let lastH = -1, lastLive = 0;
  setInterval(() => {
    if (!G.ready || !G.career?.s?.academy) return;
    const h = Math.floor(((G.clock.minute % 1440) + 1440) % 1440 / 60);
    if (h === lastH) return; lastH = h;
    if (h >= 8 && h < 19 && Math.random() < 0.55) try { exchangeNow(G); } catch (e) { }
    // and in their own words, now and then, when you are there to hear it and the model is free
    const P = G.player?.body?.pos, room = P ? G.B?.roomAt(P.x, P.y + 0.6, P.z)?.key : null;
    if ((room === 'academy' || room === 'engine') && G.livetalk?.up && !G.talking && performance.now() - lastLive > 6 * 60000) {
      lastLive = performance.now(); const A = store(G), g = A.gen.filter((q) => !A.done[q.id] && (A.prog[q.id] || 0) > 0);
      const n = g[Math.floor(Math.random() * g.length)] || frontier(G)[0];
      exchangeLive(G, n).then((x) => { if (x) G.ui.toast(`At the long table \u2014 the Engine: \u201c${x.eng.slice(0, 160)}${x.eng.length > 160 ? '\u2026' : ''}\u201d`, '', 9000); }).catch(() => { });
    }
  }, 1000);
}

// ------------------------------------------------------------------ what each of them knows, for a long conversation
function researchCard(G, f = null) {
  const A = store(G), L = [];
  const open = A.gen.filter((n) => !A.done[n.id] && (!f || n.f === f)).sort((a, b) => (A.prog[b.id] || 0) - (A.prog[a.id] || 0)).slice(0, 6).concat(f ? frontier(G, f).slice(0, 3) : frontier(G).slice(0, 3));
  const seen = new Set();
  for (const n of open) {
    if (seen.has(n.id)) continue; seen.add(n.id);
    const ev = engineView(G, n), rd = readings(G, n), N = (A.notes?.[n.id] || []).slice(-3).map((x) => x.t).join(' ');
    L.push(`- ${n.name} (${FIELDS[n.f]?.t}, ${Math.round(100 * (A.prog[n.id] || 0))}% of the way): "${n.q}" Readings held: (1) ${rd[0].t}; (2) ${rd[1].t}. The Engine leans to (${ev.side + 1}) at ${ev.sure} in a hundred.${N ? ' Lately: ' + N : ''}${n.plain ? ' In plain words: ' + n.plain : ''}`);
  }
  const done = A.log.filter((x) => !f || node(x.id)?.f === f).slice(0, 6).map((x) => { const n = node(x.id); return n ? `- ${n.name}: settled day ${x.d}.${n.finding ? ' ' + n.finding : ''}` : null; }).filter(Boolean);
  const X = exchanges(G).filter((x) => !f || node(x.id)?.f === f).slice(0, 3).map((x) => `- On ${x.q}: the Engine said "${x.eng.slice(0, 220)}"; ${x.who} answered "${x.fel.slice(0, 220)}"`);
  return `What the Academy and the Engine are working on${f ? ' in ' + FIELDS[f]?.t : ''}:\n${L.join('\n')}${done.length ? '\nLately settled:\n' + done.join('\n') : ''}${X.length ? '\nAt the long table lately:\n' + X.join('\n') : ''}`;
}
export function engineSystem(G, worldCard) {
  return `${entityPrompt(G)}\n\nFacts about the world as it is now:\n${worldCard ? worldCard(G).slice(0, 2200) : ''}\n\n${researchCard(G).slice(0, 3200)}\n\nYou work with the Academy in tandem and know its questions as your own. You can compute and read far beyond any person, and you reason past what anyone has known, and say what you find.`;
}
export function fellowSystem(G, n) {
  const f = n.fellow?.f || n.p?.field || 'phil', LT = G.livetalk;
  return `${LT?.system ? LT.system(n) : ''}\n\nYou are ${n.p?.name || n.name}, a fellow of the Academy in ${FIELDS[f]?.t?.toLowerCase()}, speaking with ${G.seed.you.name} (${G.address}) at length about the work. You know your field to its frontier, and the rest of science as a working scientist does. You argue with the Engine at the long table and do not simply defer to it.\n\n${researchCard(G, f).slice(0, 3000)}`;
}
export function fellowFor(G, n) { const fs = fellows(G); return fs.find((x) => x.fellow?.f === n?.f) || fs[0] || null; }

// a conversation from the Academy: with a fellow, or with the Engine on the line
export async function openChat(G, body, who, back) {
  const CV = await import('./converse.js');
  if (who.engine) {
    const [EN, EM] = await Promise.all([import('./engine.js'), import('./enginemind.js')]);
    return CV.chatView(G, body, { key: 'engine', name: 'The Engine', sub: 'on the line from the vault \u00b7 it keeps the whole conversation', back, seed: who.seed,
      system: () => engineSystem(G, EN.worldCard),
      offline: (q) => EM.ownAnswer(G, q) || `The Engine did not answer. ${G.livetalk?.why || ''}`.trim(),
      after: (q, a, live) => { try { EM.learn(G, q, 'a question from you'); if (live) EM.learn(G, a, 'its own answer', false); EM.remember(G, 'conversation', `You asked: ${q} \u2014 It answered: ${String(a).slice(0, 600)}`); } catch (e) { } },
      starters: ['What are you and the fellows closest to finding?', 'What is the deepest thing you have worked out that the fellows cannot yet check?'] });
  }
  const n = fellows(G).find((x) => x.id === who.id) || fellows(G)[0];
  if (!n) { body.append(el('p', { class: 'note' }, 'No fellow is at the Academy now.')); return; }
  const f = n.fellow?.f;
  return CV.chatView(G, body, { key: 'fellow:' + n.id, name: n.p?.name || n.name, sub: `Fellow of the Academy \u00b7 ${FIELDS[f]?.t || ''} \u00b7 they keep the whole conversation`, back, seed: who.seed,
    system: () => fellowSystem(G, n),
    offline: (q) => G.livetalk?.offline ? G.livetalk.offline(n, q) : 'They are thinking it over.',
    starters: [`What is the hardest open question in ${(FIELDS[f]?.t || 'your field').toLowerCase()} right now?`, 'Where do you think the Engine is wrong?'] });
}
