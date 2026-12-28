// Benefactors of the Treasury: anyone in the republic, the player or any citizen alike, may give from their own
// purse to the state treasury. It is strictly one way: a purse pays into the treasury, and nothing ever comes back out of
// the treasury into a private purse. Every gift, whoever gives it, goes through recordTreasuryGift, is written on one public
// ranked roll, and earns the same influence weight by the same formula.
import { el, clamp, rng, bus } from '../util.js';

const MAX_DONORS = 60, MAX_LOG = 40;
const DAY_APPROVAL_CAP = 1.5, DAY_STANDING_CAP = 1.2, DAY_INFLUENCE_CAP = 4;   // no one buys the day with a flood of small gifts
const fmt = (n) => '\u0192' + (Math.round(n * 10) / 10).toLocaleString('en-US');
const keyOf = (name) => String(name || '').trim().toLowerCase();

// ---------------------------------------------------------------- the ledger
export function benefactorsOf(G) {
  const s = G.career.s;
  const B = (s.benefactors ||= { donors: {}, log: [], top: null, day: null, seeded: 0 });
  B.donors ||= {}; B.log ||= [];
  if (!B.seeded) seedRoll(G, B);
  return B;
}

// the weight one gift carries on its own: smooth and sublinear, so a guilder is nearly nothing and a fortune counts
const giftScore = (a) => Math.log10(1 + Math.max(0, a) / 50);

// earned influence weight of a donor: lifetime giving, plus what they have given lately (recent counts double)
export function weightOf(d) {
  if (!d) return 0;
  return +(giftScore(d.total || 0) + 0.6 * giftScore(d.recent || 0)).toFixed(3);
}

export function rankedRoll(G) {
  const B = benefactorsOf(G);
  const L = Object.values(B.donors).filter((d) => d.total > 0).map((d) => ({ ...d, weight: weightOf(d) }));
  L.sort((a, b) => b.total - a.total || b.weight - a.weight || String(a.name).localeCompare(String(b.name)));
  const sum = L.reduce((a, d) => a + d.weight, 0) || 1, all = L.reduce((a, d) => a + d.total, 0) || 1;
  L.forEach((d, i) => { d.rank = i + 1; d.share = d.weight / sum; d.moneyShare = d.total / all; });
  return L;
}

export function topBenefactor(G) { return rankedRoll(G)[0] || null; }

// weight of whoever bears this name, 0 if they have never given
export function weightOfName(G, name) {
  const B = G.career?.s?.benefactors; if (!B?.donors) return 0;
  return weightOf(B.donors[keyOf(name)]);
}

// the player's own weight, by the same formula
export const playerWeight = (G) => weightOfName(G, G.seed?.you?.name);

// ---------------------------------------------------------------- who can give: citizens of means, from the record
function citizensOfMeans(G) {
  const seed = G.seed, out = [], seen = new Set([keyOf(seed.you?.name)]);
  const add = (name, role, means) => { const k = keyOf(name); if (!name || seen.has(k)) return; seen.add(k); out.push({ name, role, means: Math.round(means) }); };
  const h = (t) => Math.abs([...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7));
  for (const x of seed.market?.stocks || []) if (x.chief) add(x.chief, `chief of ${x.t}`, 60000 + (h('m:' + x.chief) % 90000));
  for (const p of seed.people || []) {
    const bg = `${p.bg || ''} ${p.role || ''}`;
    if (/business|merchant|bank|shipping|owner|industr|trade|manufact/i.test(bg)) add(p.name, p.role || `${p.bg}, ${p.state || ''}`.replace(/, $/, ''), 30000 + (h('w:' + p.name) % 120000));
    else if (p.kind === 'member' || p.kind === 'senator') add(p.name, p.kind === 'senator' ? `Senator${p.state ? ' from ' + p.state : ''}` : `Member for ${p.state || 'the House'}`, 4000 + (h('p:' + p.name) % 9000));
  }
  return out;
}

// the standing roll before this feature existed: citizens of means had given before, and the treasury kept the book
function seedRoll(G, B) {
  B.seeded = 1;
  const s = G.career.s, list = citizensOfMeans(G);
  if (!list.length) return;
  const r = rng('benefactors:' + (G.seed.nation?.name || '') + ':' + list.length);
  const pool = list.slice().sort(() => r() - 0.5).slice(0, Math.min(9, list.length));
  for (const c of pool) {
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.round((40 + r() * (c.means > 20000 ? 2400 : 300)) / 10) * 10;
      const day = Math.max(1, (s.day || 1) - 3 - Math.floor(r() * 120));
      const d = (B.donors[keyOf(c.name)] ||= { name: c.name, role: c.role, total: 0, recent: 0, n: 0, last: day, means: c.means });
      d.total += a; d.n++; d.last = Math.max(d.last, day); d.recent += a * Math.pow(0.97, (s.day || 1) - day);
      B.log.push({ d: day, name: c.name, a, past: 1 });
    }
  }
  B.log.sort((a, b) => a.d - b.d); if (B.log.length > MAX_LOG) B.log.splice(0, B.log.length - MAX_LOG);
  B.top = Object.values(B.donors).sort((a, b) => b.total - a.total)[0]?.name || null;
}

// ---------------------------------------------------------------- the one way every gift travels
// donor: { name, role?, player?: true }. For the player the money leaves s.cash; for anyone else it leaves their own means.
export function recordTreasuryGift(G, donor, amount, opt = {}) {
  const C = G.career, s = C.s, B = benefactorsOf(G);
  const a = Math.round(Number(amount) * 10) / 10;
  if (!donor?.name) return { ok: false, why: 'No giver named.' };
  if (!Number.isFinite(a) || a <= 0) return { ok: false, why: 'Name an amount above nothing.' };
  const k = keyOf(donor.name), isPlayer = !!donor.player;
  const before = rankedRoll(G), topBefore = before[0]?.name || null;
  const d = (B.donors[k] ||= { name: donor.name, role: donor.role || '', total: 0, recent: 0, n: 0, last: s.day });
  if (donor.role && !d.role) d.role = donor.role;
  if (isPlayer) {
    if ((s.cash || 0) + 1e-9 < a) return { ok: false, why: `Your purse holds ${fmt(s.cash || 0)}, short of ${fmt(a)}.` };
    s.cash = +((s.cash || 0) - a).toFixed(1);
    d.player = 1; d.role = donor.role || d.role;
  } else {
    if (d.means == null) d.means = donor.means ?? 10000;
    if (d.means < a) return { ok: false, why: 'Their means do not cover it.' };
    d.means = +(d.means - a).toFixed(1);
  }
  s.money ||= {}; s.money.treasury = Math.round(((s.money.treasury || 0) + a) * 10) / 10;
  const wBefore = weightOf(d);
  d.total = +(d.total + a).toFixed(1); d.recent = +((d.recent || 0) + a).toFixed(1); d.n = (d.n || 0) + 1; d.last = s.day;
  const wAfter = weightOf(d);
  B.log.push({ d: s.day, name: d.name, a }); if (B.log.length > MAX_LOG) B.log.splice(0, B.log.length - MAX_LOG);
  // keep the ledger bounded: drop the smallest givers past the cap, never the top of the roll
  const keys = Object.keys(B.donors);
  if (keys.length > MAX_DONORS) keys.sort((x, y) => B.donors[x].total - B.donors[y].total).slice(0, keys.length - MAX_DONORS).forEach((x) => delete B.donors[x]);

  // earned standing: the same curve for everyone, capped per day against a flood of small gifts
  const gain = Math.max(0, wAfter - wBefore) + giftScore(a) * 0.25;
  const got = applyStanding(G, d, gain, isPlayer);

  const after = rankedRoll(G), topAfter = after[0]?.name || null, rank = after.find((x) => keyOf(x.name) === k)?.rank;
  B.top = topAfter;
  const major = a >= 500;
  const who = d.name;
  if (!opt.quiet) {
    if (isPlayer) C.log(`You gave ${fmt(a)} from your own purse to the state treasury.`, 'money');
    if (major || isPlayer) C.wire(`${who}${d.role && !isPlayer ? ', ' + d.role + ',' : ''} gives ${fmt(a)} to the state treasury${rank === 1 ? ' and stands first among its benefactors' : rank ? `, now #${rank} on the benefactors' roll` : ''}`, 'The Capitol Ledger');
    if (topAfter && topBefore && topAfter !== topBefore) C.wire(`A new name at the top of the treasury's roll: ${topAfter} is now the biggest benefactor of the state`, 'The Capitol Ledger');
    else if (topAfter && !topBefore) C.wire(`${topAfter} heads the treasury's roll of benefactors`, 'The Capitol Ledger');
  }
  bus.emit('benefactors', { name: d.name, a });
  return { ok: true, amount: a, rank, top: topAfter, weight: wAfter, ...got };
}

function applyStanding(G, d, gain, isPlayer) {
  const s = G.career.s;
  const day = (d.gainDay === s.day ? d.gain : 0);
  const g = Math.max(0, Math.min(gain, DAY_INFLUENCE_CAP - day));   // the day's cap, shared by every gift that day
  d.gainDay = s.day; d.gain = day + g;
  if (isPlayer) {
    const ap = Math.min(DAY_APPROVAL_CAP, g * 0.45), st = Math.min(DAY_STANDING_CAP, g * 0.35), inf = Math.min(DAY_INFLUENCE_CAP, g * 1.1);
    s.approval = clamp((s.approval || 0) + ap, 0, 100);
    s.standing = clamp((s.standing || 0) + st, 0, 100);
    if (!Number.isFinite(s.influence)) s.influence = 40;
    s.influence = clamp(s.influence + inf, 0, 100);
    return { approval: +ap.toFixed(3), standing: +st.toFixed(3), influence: +inf.toFixed(3) };
  }
  d.clout = weightOf(d);   // public stature: read by elections and the committee rooms
  return { clout: d.clout };
}

// the player gives from the purse
export function giveFromPurse(G, amount) {
  const seed = G.seed, s = G.career.s;
  const role = s.office === 'sov' ? (G.title || 'Sovereign') : s.office && s.office !== 'none' ? (G.title || 'in office') : 'citizen';
  return recordTreasuryGift(G, { name: seed.you.name, role, player: true }, amount);
}

// ---------------------------------------------------------------- the daily life of giving: citizens give of their own means
export function benefactorDay(G) {
  const C = G.career, s = C.s, B = benefactorsOf(G);
  for (const d of Object.values(B.donors)) d.recent = +((d.recent || 0) * 0.97).toFixed(2);
  if (B.npcDay === s.day) return;
  B.npcDay = s.day;
  const tre = s.money?.treasury || 0, E = s.eco || {};
  const tight = tre < 1500, crisis = !!E.shut || (E.unemp || 0) > 0.12 || Number(s.bread || 0) > 2.8, war = !!(s.conflict && (s.conflict.war || s.conflict.active || s.conflict.state === 'war'));
  const r = rng('benef:' + s.day + ':' + Math.round(tre));
  const list = citizensOfMeans(G);
  let chances = 1 + (tight ? 2 : 0) + (crisis ? 1 : 0) + (war ? 2 : 0);
  for (const c of list) {
    if (chances <= 0) break;
    const rich = c.means > 20000;
    const p = (rich ? 0.10 : 0.03) * (tight ? 1.8 : 1) * (war ? 1.6 : 1);
    if (r() > p) continue;
    const k = keyOf(c.name), had = B.donors[k];
    const means = had?.means ?? c.means;
    let a = Math.round(means * (0.004 + r() * (tight || war ? 0.02 : 0.01)) / 10) * 10;
    a = Math.min(a, Math.max(0, means * 0.1));
    if (a < 10) continue;
    const res = recordTreasuryGift(G, { name: c.name, role: c.role, means: c.means }, a, { quiet: false });
    if (res.ok && a < 500) { /* small gifts are written on the roll without a headline */ }
    chances--;
  }
}

export function startBenefactors(G) {
  try { benefactorsOf(G); } catch (e) { console.warn('benefactors', e); }
  bus.on('newday', () => { try { benefactorDay(G); } catch (e) { console.warn('benefactors day', e); } });
}

// ---------------------------------------------------------------- what people say about it
export function benefactorTalk(G, n) {
  const s = G.career.s; if (!s.benefactors?.seeded && !s.benefactors) return null;
  const L = rankedRoll(G); if (!L.length) return null;
  const top = L[0], you = G.seed.you.name, mine = L.find((d) => keyOf(d.name) === keyOf(you));
  const them = n?.p?.name && L.find((d) => keyOf(d.name) === keyOf(n.p.name));
  const recentMine = (s.benefactors.log || []).filter((x) => keyOf(x.name) === keyOf(you) && s.day - x.d <= 7);
  const themTop = them && keyOf(them.name) === keyOf(top.name);
  const parts = [themTop ? `I head the treasury's roll of benefactors myself: ${fmt(top.total)} given in all.` : `The biggest benefactor of the treasury is ${top.name}${top.role ? ' (' + top.role + ')' : ''}, who has given ${fmt(top.total)} in all.`];
  if (them && !themTop) parts.push(`I have given ${fmt(them.total)} myself; I stand #${them.rank} on the roll.`);
  if (mine) {
    if (keyOf(top.name) === keyOf(you)) parts.push(`That is you. People notice who keeps the state standing.`);
    else parts.push(`You stand #${mine.rank}, with ${fmt(mine.total)} given.`);
    if (recentMine.length) parts.push(`The papers had you giving ${fmt(recentMine.reduce((a, x) => a + x.a, 0))} this week.`);
  } else parts.push('Your name is not on the roll yet.');
  return parts.join(' ');
}

// a line for the minds of the people you speak to (live talk). There "you" is the person speaking, so the one in front
// of them is named, never addressed: the spoken line above would have them read your rank on the roll as their own.
export function benefactorBrief(G) {
  const s = G.career.s; if (!s.benefactors) return '';
  const L = rankedRoll(G); if (!L.length) return '';
  const top = L[0], you = G.seed.you.name, mine = L.find((d) => keyOf(d.name) === keyOf(you));
  const week = (s.benefactors.log || []).filter((x) => keyOf(x.name) === keyOf(you) && s.day - x.d <= 7).reduce((a, x) => a + x.a, 0);
  const parts = [`The treasury roll: its biggest benefactor is ${top.name}${top.role ? ' (' + top.role + ')' : ''}, with ${fmt(top.total)} given in all.`];
  if (!mine) parts.push(`${you} has not given to the treasury.`);
  else if (keyOf(top.name) === keyOf(you)) parts.push(`That is ${you}, the person in front of you.`);
  else parts.push(`${you} stands #${mine.rank} on it, with ${fmt(mine.total)} given.`);
  if (week) parts.push(`The papers had ${you} giving ${fmt(week)} this week.`);
  return parts.join(' ');
}

// ---------------------------------------------------------------- the Purse sheet: giving, and the roll
export function purseBenefactorsBlock(G, redraw) {
  const s = G.career.s, B = benefactorsOf(G), out = [];
  const H = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const purse = Math.max(0, s.cash || 0);
  const box = el('div', { class: 'item', 'data-benef': 'give', style: { border: '1px solid rgba(214,178,94,.35)', borderRadius: '10px', padding: '10px' } });
  out.push(H('Give to the State Treasury'), box);
  box.append(el('div', null, `From your own purse (${fmt(purse)}) to the treasury (${fmt(s.money?.treasury || 0)}). Giving is one way, the same for every citizen: nobody, in any office, draws the treasury into a private purse.`));
  const msg = el('div', { class: 'm', 'aria-live': 'polite', style: { color: 'var(--gold2)', margin: '6px 0' } }, G._giftMsg || ''); G._giftMsg = '';
  const give = (a) => { const r = giveFromPurse(G, a); G._giftMsg = r.ok ? `Given: ${fmt(r.amount)} from your purse to the treasury.${r.rank ? ' You stand #' + r.rank + ' on the roll.' : ''}${r.approval ? ' Approval +' + r.approval.toFixed(2) + '.' : ''}` : r.why; redraw?.(); };
  const presets = el('div', { class: 'acts', style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' } });
  for (const a of [50, 250, 1000, 5000]) presets.append(el('button', { class: 'btn small', 'data-gift': String(a), disabled: purse < a ? true : null, title: purse < a ? 'Your purse is short' : '', onclick: () => give(a) }, fmt(a)));
  for (const pc of [10, 25]) { const a = Math.floor(purse * pc / 100); presets.append(el('button', { class: 'btn small', 'data-gift': pc + '%', disabled: a < 1 ? true : null, onclick: () => give(a) }, `${pc}% of purse (${fmt(a)})`)); }
  box.append(presets);
  const inp = el('input', { type: 'number', min: '1', step: '1', placeholder: 'Custom amount', 'data-gift-input': '1', value: G._giftAmt || '', style: { width: '140px', padding: '6px', marginRight: '6px' } });
  inp.addEventListener('input', () => { G._giftAmt = inp.value; });
  inp.addEventListener('keydown', (e) => e.stopPropagation());
  const go = el('button', { class: 'btn small primary', 'data-gift-go': '1', disabled: purse < 1 ? true : null, onclick: () => { const a = Math.round(Number(inp.value) * 10) / 10; if (!(a > 0)) { G._giftMsg = 'Name an amount above nothing.'; redraw?.(); return; } if (a > purse) { G._giftMsg = `Your purse holds ${fmt(purse)}, short of ${fmt(a)}.`; redraw?.(); return; } G._giftAmt = ''; give(a); } }, 'Give from purse');
  box.append(el('div', { style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px' } }, inp, go), msg);
  if (purse < 1) box.append(el('div', { class: 'm' }, 'Your purse is empty; there is nothing to give today.'));
  const pw = playerWeight(G);
  box.append(el('div', { class: 'm', style: { marginTop: '4px', opacity: 0.8 } }, `Your influence weight as a benefactor: ${pw.toFixed(2)}. It follows the same curve for everyone: large gifts carry real weight, a stream of tiny ones almost none.`));

  // the roll
  const L = rankedRoll(G), roll = el('div', { 'data-benef': 'roll' });
  out.push(H('Benefactors of the Treasury'), roll);
  if (!L.length) roll.append(el('div', { class: 'item' }, 'No one has given to the treasury yet.'));
  const you = keyOf(G.seed.you.name);
  L.slice(0, 15).forEach((d) => {
    const first = d.rank === 1, isYou = keyOf(d.name) === you;
    roll.append(el('div', { class: 'item', 'data-rank': String(d.rank), style: first ? { border: '1px solid var(--gold)', borderRadius: '10px', padding: '8px', background: 'rgba(214,178,94,.10)' } : null },
      el('div', { class: 'm' }, first ? '\u2605 #1 Biggest Benefactor' : '#' + d.rank, isYou ? ' \u00b7 you' : ''),
      el('div', { class: 'h' }, d.name + (d.role ? ' \u00b7 ' + d.role : '') + (d.alma ? ' \u00b7 alumnus of ' + d.alma : '')),
      el('div', null, `Lifetime given ${fmt(d.total)} \u00b7 ${Math.round(d.moneyShare * 100)}% of all giving \u00b7 influence weight ${d.weight.toFixed(2)} (${Math.round(d.share * 100)}% of the roll's weight) \u00b7 last gift day ${d.last}`)));
  });
  const recent = (B.log || []).slice().reverse().slice(0, 6);
  if (recent.length) { roll.append(H('Lately given')); for (const x of recent) roll.append(el('div', { class: 'm', style: { margin: '2px 2px' } }, `Day ${x.d}: ${x.name} gave ${fmt(x.a)}`)); }
  return out;
}
