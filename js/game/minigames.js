// A hand behind the counter: a small piece of the trade, done properly. Every shop has its own: the scale at the grocer
// and the butcher, the coffee pour at the café, shaping loaves at the baker, a steady trim at the barber, change at the
// chemist and the hardware store, shelving at the bookshop, cutting cloth at the tailor, counting notes at the bank.
// The keeper pays a little for the help, and remembers it. Nothing here pays more than an hour's honest wage.
import { rng, el } from '../util.js';
import { milestone } from './pulse.js';

const GAME = { grocer: 'scale', general: 'change', butcher: 'scale', cafe: 'pour', bakery: 'knead', barber: 'trim', cloth: 'cut', chemist: 'change', hardware: 'change', bank: 'notes', books: 'shelve',
  watch: 'regulate', exchange: 'grade', tavern: 'pull', office: 'wire', fancy: 'change',
  // the same trades by the name a business goes under
  iron: 'change', apothecary: 'change', tailor: 'cut', wharf: 'grade', chandlery: 'change', courier: 'shelve', hotel: 'scale', kiosk: 'shelve', market: 'scale', counter: 'change' };
export const canLend = (kind) => !!GAME[kind];
// the sign over the door says what the work is, whichever way you came in
const BY_SIGN = [[/WATCH|CLOCK|HOROLOG|JEWEL/, 'regulate'], [/GRAIN|CORN MERCH/, 'grade'], [/TAVERN|SALOON|ALEHOUSE|\bPUB\b|\bBAR\b|WINE|SPIRIT/, 'pull'], [/TELEGRAPH/, 'wire'],
  [/INSUR|ASSURANCE/, 'premium'], [/NOTARY|LAND OFFICE/, 'seal'], [/FLORIST/, 'stems'], [/DRY GOODS|GENERAL STORE|SEED|FEED/, 'scale']];
const INTRO = {
  scale: 'Weigh out the orders. Click the produce onto the scale; stop when the needle reaches the line. Close counts; over counts against you.',
  pour: 'Pour the coffees. Hold the button to pour; let go at the line on the cup. Spill it, and the cup is wasted.',
  knead: 'Shape the loaves. Press when the marker crosses the floured mark. Six loaves for the morning rack.',
  trim: 'A steady trim. Press when the comb is over the line. Six passes; the customer is watching in the mirror.',
  cut: 'Cut the cloth to the order. Press when the shears reach the chalk line.',
  change: 'Make the change. The customer pays; pick the right change from the till.',
  notes: 'Count the deposit. How much is in the bundle?',
  shelve: 'Shelve the returns. Put each book where it belongs.',
  regulate: 'Regulate the watches. Each runs fast or slow against the regulator clock: watch the two second hands part, move the index toward S to slow it or F to hasten it, and close the case when they keep together.',
  grade: 'Grade the samples. No. 1: 60 lb a bushel or heavier, and 14% moisture or drier. No. 2: 57 lb or heavier, and 15.5% or drier. Anything else is No. 3.',
  pull: 'Pull the pints. Hold to pull; let go when the beer reaches the line, and leave room for the head.',
  wire: 'Take the telegrams. Count the words, and charge four cents a word, the address free.',
  seal: 'Witness the papers. Seal only what is signed, dated, and signed in front of you by someone who has shown who they are.',
  premium: 'Price the policies. The fair premium is the value times the chance of loss in a year; the office adds a fifth for its costs.',
  stems: 'Trim the stems. Press when the knife is over the mark: a clean slant cut drinks water best.',
};

function frame(title, sub) {
  document.getElementById('minigame')?.remove();
  const box = el('div', { id: 'minigame', style: { position: 'fixed', inset: '0', background: 'rgba(10,8,6,.82)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '10px', color: '#eadfc8', font: '14px var(--sans,system-ui)' } });
  const head = el('div', { style: { font: '600 18px Georgia, serif' } }, title), info = el('div', { style: { maxWidth: '560px', textAlign: 'center', opacity: 0.85 } }, sub);
  const stage = el('div', { style: { minWidth: 'min(560px, 92vw)', minHeight: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '10px' } });
  const score = el('div', { style: { minHeight: '20px', color: '#f0c96a' } });
  box.append(head, info, stage, score); document.body.append(box);
  return { box, stage, score, info };
}
const btn = (t, fn, extra = {}) => el('button', { class: 'btn', onclick: fn, ...extra }, t);
const sleep = (ms) => new Promise((q) => setTimeout(q, ms));

// a marker sweeping a bar; press when it is in the zone. Returns a list of accuracies 0..1
async function sweep(F, n, label, zoneW, speed, r) {
  const out = [];
  for (let k = 0; k < n; k++) {
    F.stage.innerHTML = '';
    const bar = el('div', { style: { position: 'relative', width: '480px', maxWidth: '86vw', height: '34px', background: '#3a2c1c', borderRadius: '6px', overflow: 'hidden' } });
    const zc = 0.2 + r() * 0.6, zone = el('div', { style: { position: 'absolute', top: 0, bottom: 0, left: `${(zc - zoneW / 2) * 100}%`, width: `${zoneW * 100}%`, background: 'rgba(240,220,170,.35)', borderLeft: '2px solid #f0dca0', borderRight: '2px solid #f0dca0' } });
    const mk = el('div', { style: { position: 'absolute', top: '-2px', bottom: '-2px', width: '4px', background: '#fff' } });
    bar.append(zone, mk);
    const go = btn(`${label} (${k + 1} of ${n})`, null, { style: { minWidth: '220px' } });
    F.stage.append(bar, go);
    const acc = await new Promise((done) => {
      const t0 = performance.now(), sp = speed * (0.85 + r() * 0.3); let raf = 0, x = 0;
      const tick = (t) => { x = 0.5 - 0.5 * Math.cos(((t - t0) / 1000) * sp * Math.PI); mk.style.left = `calc(${x * 100}% - 2px)`; raf = requestAnimationFrame(tick); };
      const hit = () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', key, true); const d = Math.abs(x - zc); done(Math.max(0, 1 - d / (zoneW * 1.5))); };
      const key = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); hit(); } };
      go.onclick = hit; window.addEventListener('keydown', key, true); raf = requestAnimationFrame(tick);
    });
    out.push(acc); F.score.textContent = acc > 0.8 ? 'Just right.' : acc > 0.45 ? 'Near enough.' : 'Off.';
    await sleep(500);
  }
  return out;
}

async function scale(F, r) {
  const out = [], goods = [['apples', 0.35], ['potatoes', 0.5], ['onions', 0.25], ['plums', 0.15], ['chops', 0.4], ['flour', 0.6]];
  for (let k = 0; k < 4; k++) {
    const [g, unit] = goods[Math.floor(r() * goods.length)], target = Math.round((1 + r() * 3) * 4) / 4;
    let w = 0; F.stage.innerHTML = '';
    const dial = el('div', { style: { width: '420px', maxWidth: '86vw', height: '26px', background: '#3a2c1c', borderRadius: '6px', position: 'relative' } }), need = el('div', { style: { position: 'absolute', top: '-4px', bottom: '-4px', width: '3px', background: '#f0dca0', left: `${(target / 5) * 100}%` } }), nd = el('div', { style: { position: 'absolute', top: '3px', bottom: '3px', left: 0, width: '0%', background: '#c8904a', borderRadius: '4px' } });
    dial.append(nd, need);
    const read = el('div', null, `The order: ${target} lb of ${g}. On the scale: 0 lb.`);
    const res = await new Promise((done) => {
      const add = (q) => { w = Math.round((w + q * (0.8 + r() * 0.4)) * 100) / 100; nd.style.width = `${Math.min(100, (w / 5) * 100)}%`; read.textContent = `The order: ${target} lb of ${g}. On the scale: ${w.toFixed(2)} lb.`; };
      F.stage.append(read, dial, el('div', { style: { display: 'flex', gap: '8px' } }, btn(`A handful (${unit} lb)`, () => add(unit)), btn('A pinch more', () => add(unit / 4)), btn('That\u2019s the order', () => done(w))));
    });
    const d = res - target, acc = d > 0.25 ? 0.2 : Math.max(0, 1 - Math.abs(d) / 0.5); out.push(acc);
    F.score.textContent = d > 0.25 ? `Over by ${d.toFixed(2)} lb: the keeper takes some back.` : Math.abs(d) < 0.1 ? 'Spot on.' : `Under by ${(-d).toFixed(2)} lb.`;
    await sleep(700);
  }
  return out;
}
async function pour(F, r, o = {}) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    F.stage.innerHTML = ''; const line = o.head ? 0.72 + r() * 0.14 : 0.6 + r() * 0.3;
    const cup = el('div', { style: { position: 'relative', width: o.glass ? '96px' : '120px', height: o.glass ? '190px' : '160px', border: `4px solid ${o.glass ? 'rgba(220,235,240,.8)' : '#e8dcc0'}`, borderTop: 'none', borderRadius: o.glass ? '0 0 10px 10px' : '0 0 30px 30px', overflow: 'hidden', background: 'rgba(255,255,255,.04)' } });
    const fill = el('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '0%', background: o.fill || '#5a3420', borderTop: o.head ? '14px solid #f4ecd8' : 'none' } }), mark = el('div', { style: { position: 'absolute', left: 0, right: 0, height: '2px', background: '#f0dca0', bottom: `${line * 100}%` } });
    cup.append(fill, mark);
    const b = btn(`${o.label || 'Hold to pour'} (${k + 1} of 4)`);
    F.stage.append(cup, b);
    const lvl = await new Promise((done) => {
      let v = 0, raf = 0, on = false, t = 0; const sp = 0.35 + r() * 0.2;
      const tick = (now) => { if (on) { v += sp * (now - t) / 1000; fill.style.height = `${Math.min(100, v * 100)}%`; if (v >= 1) { stop(); return; } } t = now; raf = requestAnimationFrame(tick); };
      const start = (e) => { e?.preventDefault?.(); on = true; }, stop = () => { if (!on && v === 0) return; on = false; cancelAnimationFrame(raf); cleanup(); done(v); };
      const kd = (e) => { if (e.code === 'Space' && !on) { e.preventDefault(); e.stopPropagation(); start(); } }, ku = (e) => { if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); stop(); } };
      const cleanup = () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); };
      b.onpointerdown = start; b.onpointerup = stop; b.onpointerleave = () => on && stop(); window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
      t = performance.now(); raf = requestAnimationFrame(tick);
    });
    const acc = lvl >= 1 ? 0 : Math.max(0, 1 - Math.abs(lvl - line) / 0.18); out.push(acc);
    F.score.textContent = lvl >= 1 ? 'Over the rim and into the saucer.' : acc > 0.8 ? 'To the line.' : acc > 0.4 ? 'Near enough.' : lvl < line ? 'Short.' : 'Too full to carry.';
    await sleep(700);
  }
  return out;
}
async function change(F, r, notes) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    F.stage.innerHTML = '';
    let q, right;
    if (notes) { const bills = Array.from({ length: 4 + Math.floor(r() * 5) }, () => [1, 5, 10, 20][Math.floor(r() * 4)]); right = bills.reduce((a, b) => a + b, 0); q = `A bundle of notes: ${bills.map((b) => '\u0192' + b).join(', ')}. How much is it?`; }
    else { const price = Math.round((1 + r() * 14) * 4) / 4, paid = price < 5 ? 5 : price < 10 ? 10 : 20; right = Math.round((paid - price) * 100) / 100; q = `It comes to \u0192${price.toFixed(2)}. They hand you \u0192${paid}. Their change?`; }
    const opts = new Set([right]); while (opts.size < 4) { const o = Math.round((right + (Math.floor(r() * 7) - 3) * (notes ? 5 : 0.25)) * 100) / 100; if (o > 0) opts.add(o); }
    const L = [...opts].sort(() => r() - 0.5);
    const pickd = await new Promise((done) => F.stage.append(el('div', { style: { fontSize: '16px', textAlign: 'center' } }, q), el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } }, ...L.map((o) => btn('\u0192' + o.toFixed(2), () => done(o))))));
    const acc = pickd === right ? 1 : 0; out.push(acc); F.score.textContent = acc ? 'Right.' : `Wrong: it was \u0192${right.toFixed(2)}.`;
    await sleep(700);
  }
  return out;
}
// the watchmaker's bench: the regulator ticks on the left, the watch on the right; the watch's second hand drifts ahead
// (fast) or behind (slow) as fast as it is wrong. Move the index and the hands are set together again to show the new rate
async function regulate(F, r) {
  const out = [];
  for (let k = 0; k < 3; k++) {
    F.stage.innerHTML = '';
    let err = Math.round((r() < 0.5 ? -1 : 1) * (25 + r() * 70));   // seconds a day: plus is fast
    const face = (t) => { const d = el('div', { style: { position: 'relative', width: '130px', height: '130px', borderRadius: '50%', background: '#f2ead8', border: '6px solid #c9a45c', boxShadow: 'inset 0 0 0 2px #8a6a3a' } });
      for (let i = 0; i < 12; i++) d.append(el('div', { style: { position: 'absolute', left: '64px', top: '4px', width: '2px', height: '9px', background: '#333', transformOrigin: '1px 61px', transform: `rotate(${i * 30}deg)` } }));
      const hand = el('div', { style: { position: 'absolute', left: '64px', top: '12px', width: '2px', height: '54px', background: '#a0281e', transformOrigin: '1px 53px' } }); d.append(hand, el('div', { style: { position: 'absolute', left: '60px', top: '60px', width: '10px', height: '10px', borderRadius: '50%', background: '#222' } }));
      return [el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' } }, d, el('div', { style: { opacity: 0.8 } }, t)), hand]; };
    const [fa, ha] = face('The regulator'), [fb, hb] = face(`Watch ${k + 1} of 3`);
    const note = el('div', { style: { minHeight: '20px', opacity: 0.85 } }, 'Watch the two hands.');
    let phase = 0, t0 = performance.now(), last = t0, raf = 0;
    const tick = (now) => { const dt = (now - last) / 1000; last = now; const sec = (now - t0) / 1000; phase += err * 0.09 * dt; ha.style.transform = `rotate(${(sec * 6) % 360}deg)`; hb.style.transform = `rotate(${(sec * 6 + phase) % 360}deg)`; raf = requestAnimationFrame(tick); };
    const nudge = (d) => { err += d * (0.8 + r() * 0.4); phase = 0; note.textContent = d < 0 ? 'Toward S. The hands are set together again.' : 'Toward F. The hands are set together again.'; };
    const got = await new Promise((done) => {
      F.stage.append(el('div', { style: { display: 'flex', gap: '40px' } }, fa, fb), note,
        el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' } }, btn('S, a good way', () => nudge(-24)), btn('S, a touch', () => nudge(-6)), btn('F, a touch', () => nudge(6)), btn('F, a good way', () => nudge(24)), btn('Close the case', () => { cancelAnimationFrame(raf); done(err); })));
      raf = requestAnimationFrame(tick);
    });
    const acc = Math.max(0, 1 - Math.abs(got) / 40); out.push(acc);
    F.score.textContent = Math.abs(got) < 6 ? `Within ${Math.max(1, Math.round(Math.abs(got)))} seconds a day. A good job.` : `It ${got > 0 ? 'gains' : 'loses'} about ${Math.round(Math.abs(got))} seconds a day.`;
    await sleep(900);
  }
  return out;
}
// the sample table: a quart of the sample weighed and scaled to a bushel, and the moisture meter's reading
async function grade(F, r) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    F.stage.innerHTML = '';
    const w = Math.round((55 + r() * 7) * 10) / 10, m = Math.round((12 + r() * 5) * 10) / 10, right = w >= 60 && m <= 14 ? 1 : w >= 57 && m <= 15.5 ? 2 : 3;
    const got = await new Promise((done) => F.stage.append(el('div', { style: { font: '600 17px Georgia, serif' } }, `Sample ${k + 1} of 4: ${['a farmer from Calder', 'the Fallowfield co-operative', 'a barge from upriver', 'a wagon from the junction'][Math.floor(r() * 4)]}`),
      el('div', { style: { fontSize: '16px' } }, `Test weight ${w.toFixed(1)} lb a bushel \u00b7 moisture ${m.toFixed(1)}%`),
      el('div', { style: { display: 'flex', gap: '8px' } }, ...[1, 2, 3].map((g) => btn(`No. ${g}`, () => done(g))))));
    const acc = got === right ? 1 : 0; out.push(acc);
    F.score.textContent = acc ? 'The chief clerk initials your card.' : `No. ${right}: ${right === 1 ? 'heavy and dry enough for the top grade' : right === 2 ? (w < 60 ? 'too light for No. 1' : 'too damp for No. 1') : (w < 57 ? 'too light' : 'too damp') + ' even for No. 2'}.`;
    await sleep(900);
  }
  return out;
}
// the telegraph counter: count the words, four cents each
async function wire(F, r) {
  const out = [], P = ['ARRIVING TUESDAY', 'SEND MONEY', 'MOTHER WELL', 'STOP', 'CONTRACT SIGNED', 'PRICES FIRM', 'BOAT DELAYED', 'COME HOME', 'ALL MY LOVE', 'WIRE REPLY', 'HARVEST GOOD', 'SELL AT SIX'];
  for (let k = 0; k < 4; k++) {
    F.stage.innerHTML = '';
    const msg = Array.from({ length: 2 + Math.floor(r() * 4) }, () => P[Math.floor(r() * P.length)]).join(' '), n = msg.split(/\s+/).length, right = +(n * 0.04).toFixed(2);
    const opts = [...new Set([right, +(right + 0.04).toFixed(2), +Math.max(0.04, right - 0.04).toFixed(2), +(right + 0.08).toFixed(2)])].sort(() => r() - 0.5);
    const got = await new Promise((done) => F.stage.append(el('div', { style: { font: '16px ui-monospace, monospace', letterSpacing: '.05em' } }, msg), el('div', null, 'What does it cost?'), el('div', { style: { display: 'flex', gap: '8px' } }, ...opts.map((o) => btn(`${Math.round(o * 100)} cents`, () => done(o))))));
    const acc = got === right ? 1 : 0; out.push(acc); F.score.textContent = acc ? 'Right. The key starts clicking.' : `${n} words: ${Math.round(right * 100)} cents.`;
    await sleep(800);
  }
  return out;
}
// the notary's desk: seal it, or send it back
async function seal(F, r) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    F.stage.innerHTML = '';
    const signed = r() > 0.2, dated = r() > 0.2, shown = r() > 0.25, here = r() > 0.2, ok = signed && dated && shown && here;
    const L = [signed ? 'Signed at the foot' : 'No signature', dated ? 'Dated today' : 'Left undated', shown ? 'Papers shown: who they are' : 'Nothing to show who they are', here ? 'Signed in front of you' : 'Brought in already signed'];
    const got = await new Promise((done) => F.stage.append(el('div', { style: { font: '600 16px Georgia, serif' } }, `${['A bill of sale for a horse', 'A lease on two rooms', 'A will', 'A deed to a lot on Elm Street'][Math.floor(r() * 4)]}`), el('div', null, L.join(' \u00b7 ')), el('div', { style: { display: 'flex', gap: '8px' } }, btn('Seal it', () => done(true)), btn('Send it back', () => done(false)))));
    const acc = got === ok ? 1 : 0; out.push(acc); F.score.textContent = acc ? (ok ? 'Sealed and entered in the register.' : 'Rightly sent back.') : ok ? 'It was in order: you sent away a good paper.' : 'Your seal is on a paper that was not in order.';
    await sleep(800);
  }
  return out;
}
// the insurance office: value times the chance, and a fifth on top
async function premium(F, r) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    F.stage.innerHTML = '';
    const [what, chance] = [['A barn', 100], ['A shop on Main Street', 200], ['A house in brick', 400], ['A warehouse on the wharf', 50]][Math.floor(r() * 4)], val = [1000, 2000, 4000, 5000][Math.floor(r() * 4)];
    const right = Math.round(val / chance * 1.2 * 100) / 100, opts = [...new Set([right, Math.round(val / chance * 100) / 100, Math.round(right * 2 * 100) / 100, Math.round(val / chance * 1.2 * 10) / 100])].sort(() => r() - 0.5);
    const got = await new Promise((done) => F.stage.append(el('div', { style: { font: '600 16px Georgia, serif' } }, `${what}, worth \u0192${val.toLocaleString('en-US')}: one chance in ${chance} of fire in a year.`), el('div', null, 'The premium, with the office\u2019s fifth?'), el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } }, ...opts.map((o) => btn('\u0192' + o.toFixed(2), () => done(o))))));
    const acc = got === right ? 1 : 0; out.push(acc); F.score.textContent = acc ? 'The policy is written.' : `\u0192${val} \u00f7 ${chance} = \u0192${(val / chance).toFixed(2)}, and a fifth more: \u0192${right.toFixed(2)}.`;
    await sleep(900);
  }
  return out;
}
async function shelve(F, r, G) {
  const B = await import('./books.js'), out = [], S = ['history', 'chronicle', 'tales', 'memoir', 'novel', 'verse', 'cookery'];
  for (let k = 0; k < 4; k++) {
    F.stage.innerHTML = ''; const b = B.bookOf(G, 'returns:' + G.career.s.day + ':' + k + ':' + Math.floor(r() * 99));
    const opts = [b.g, ...S.filter((x) => x !== b.g).sort(() => r() - 0.5).slice(0, 3)].sort(() => r() - 0.5);
    const got = await new Promise((done) => F.stage.append(el('div', { style: { font: 'italic 18px Georgia, serif' } }, `\u201c${b.t}\u201d`), el('div', { style: { opacity: 0.8 } }, `by ${b.by}. The first line: ${String(b.P[0]).slice(0, 120)}\u2026`), el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } }, ...opts.map((o) => btn(o[0].toUpperCase() + o.slice(1), () => done(o))))));
    const acc = got === b.g ? 1 : 0; out.push(acc); F.score.textContent = acc ? 'Right shelf.' : `That goes under ${b.g}.`;
    await sleep(800);
  }
  return out;
}

export async function lendHand(G, kind, keeper, shopName) {
  const s = G.career.s, today = s.day, F0 = (s.handed ||= {});
  if (F0[shopName] === today) { G.ui.toast(`${keeper} has had your help today already. \u201cCome back tomorrow.\u201d`); return; }
  const sign = String(shopName).toUpperCase(), g = (BY_SIGN.find(([re]) => re.test(sign)) || [])[1] || GAME[kind] || 'change', r = rng('hand:' + shopName + ':' + today + ':' + Math.round(G.clock.minute));
  const F = frame(`Behind the counter at ${shopName}`, INTRO[g]);
  G.activity = `Helping behind the counter at ${shopName}`;
  let acc = [];
  try {
    if (g === 'scale') acc = await scale(F, r);
    else if (g === 'pour') acc = await pour(F, r);
    else if (g === 'knead') acc = await sweep(F, 6, 'Shape the loaf', 0.14, 0.9, r);
    else if (g === 'trim') acc = await sweep(F, 6, 'Trim', 0.1, 1.1, r);
    else if (g === 'cut') acc = await sweep(F, 4, 'Cut', 0.08, 0.8, r);
    else if (g === 'change') acc = await change(F, r, false);
    else if (g === 'notes') acc = await change(F, r, true);
    else if (g === 'shelve') acc = await shelve(F, r, G);
    else if (g === 'regulate') acc = await regulate(F, r);
    else if (g === 'grade') acc = await grade(F, r);
    else if (g === 'pull') acc = await pour(F, r, { label: 'Hold to pull', fill: '#c8902a', head: true, glass: true });
    else if (g === 'wire') acc = await wire(F, r);
    else if (g === 'seal') acc = await seal(F, r);
    else if (g === 'premium') acc = await premium(F, r);
    else if (g === 'stems') acc = await sweep(F, 5, 'Cut', 0.1, 1.0, r);
  } finally { F.box.remove(); G.activity = null; }
  const q = acc.reduce((a, b) => a + b, 0) / Math.max(1, acc.length), tip = Math.round(q * 4 * 100) / 100;
  F0[shopName] = today; s.cash = (s.cash || 0) + tip; G.clock.minute += 45;
  // the keeper remembers who turns up: standing with them, and in time the town hears of it
  const times = (s.shopHelp ||= {})[shopName] = (s.shopHelp?.[shopName] || 0) + 1;
  const who = (G.cast?.list || []).find((n) => n.state !== 'gone' && (n.job?.place === shopName || n.name === keeper));
  if (who?.id != null) G.career.bumpRel?.(who.id, q > 0.45 ? 3 : 1);
  if (times === 3 || times === 10) milestone(G, times === 3 ? `They know you behind the counter at ${shopName} now` : `${shopName} counts you as one of its own hands`);
  // and before you go, the keeper shows you one thing of the trade, and asks for it back
  try { const CRm = await import('./craft.js'), tk = CRm.tradeOfShop(kind);
    if (tk) { const r = await CRm.session(G, tk, { name: keeper, role: shopName, count: 1, inline: true, goal: false, intro: 'Before you go, one thing every hand in here knows.' }); if (r?.last) await G.ui.say({ name: keeper, role: shopName, line: r.last, choices: [{ t: 'I will remember it.' }] }); } } catch (e) { console.warn('craft', e); }
  const line = q > 0.8 ? `\u201cYou have done this before.\u201d ${keeper} presses \u0192${tip.toFixed(2)} into your hand and will not hear otherwise.` : q > 0.45 ? `\u201cNot bad at all.\u201d ${keeper} gives you \u0192${tip.toFixed(2)} from the till.` : `${keeper} laughs. \u201cStick to the capital.\u201d \u0192${tip.toFixed(2)} for your trouble, and a coffee.`;
  await G.ui.say({ name: keeper, role: shopName, line, choices: [{ t: 'Good day.' }] }); G.ui.endTalk?.();
  try { const SL = await import('./streetlife.js'); SL.deed?.(G, SL.townHere(G) || 'Esopus', 'helped behind the counter', q > 0.6 ? 2 : 1); } catch (e) { }
  G.career.log(`You lent a hand at ${shopName}: ${q > 0.8 ? 'very well' : q > 0.45 ? 'well enough' : 'badly'}, for \u0192${tip.toFixed(2)}.`, 'town');
}
