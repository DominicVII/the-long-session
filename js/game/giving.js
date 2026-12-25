// Money as influence, for everyone: anyone with means, the player or any citizen alike, may put money toward a cause.
// The same rules apply to every giver:
//   a campaign          the candidate's war chest grows; on election night it buys reach (careers.js reads campaignSway)
//   a school or college its endowment grows (institutions.js), which lifts its ranking, its talent and its grants
//   a hospital          a private fund that pays out a little each day beside the state's appropriation, so the
//                       hospitals hire more doctors and nurses (hospitals.js reads healthFlow)
//   a charity           a relief fund that is spent a little each day, easing hardship: the country's mood rises with it
// Citizens give of their own means by who they are: a party loyalist backs their side's candidates up for election, a
// doctor the hospital, an alumnus or teacher a school, the rest a charity, more when times are hard. Nothing is drawn by
// lot: the day, the giver and the need decide. Every gift is on one public ledger and the large ones make the wire.
import { el, clamp, rng } from '../util.js';

const fmt = (n) => '\u0192' + Math.round(n || 0).toLocaleString('en-US');
const keyOf = (s) => String(s || '').trim().toLowerCase();
const h01 = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const MAX_LOG = 60;

export const CHARITIES = [
  { id: 'widows', n: 'The Widows\u2019 and Orphans\u2019 Fund', does: 'keeps families whole after a death' },
  { id: 'kitchens', n: 'The Bread Kitchens', does: 'feeds the hungry in every city' },
  { id: 'veterans', n: 'Soldiers\u2019 and Sailors\u2019 Relief', does: 'cares for veterans and their families' },
  { id: 'schoolbook', n: 'The Schoolbook Society', does: 'puts books and slates in poor schools' },
  { id: 'flood', n: 'The River Flood Relief', does: 'rebuilds homes after the river rises' },
];

export function givingOf(G) {
  const s = G.career.s;
  const R = (s.giving ||= { chest: {}, hosp: 0, healthFlow: 0, charity: {}, relief: 0, means: {}, log: [], day: null, by: {} });
  R.chest ||= {}; R.charity ||= {}; R.means ||= {}; R.log ||= []; R.by ||= {};
  return R;
}

// ---------------------------------------------------------------- causes
function holders(G) {
  const out = [], seen = new Set();
  const reg = G.career.s.reg || {};
  for (const [key, R] of Object.entries(reg)) {
    const hs = R?.holders || []; const h = hs[hs.length - 1];
    if (!h || h.t != null || !h.n || seen.has(h.n)) continue; seen.add(h.n);
    out.push({ name: h.n, key });
  }
  return out;
}
export function causes(G) {
  const s = G.career.s, list = [];
  const P = (G.seed.people || []);
  const partyOf = (n) => P.find((p) => p.name === n)?.party || '';
  const you = G.seed.you?.name;
  if (s.running) list.push({ kind: 'campaign', id: 'c:' + you, n: 'Your own campaign', name: you, party: G.seed.you.party });
  for (const h of holders(G).slice(0, 40)) if (h.name !== you) list.push({ kind: 'campaign', id: 'c:' + h.name, n: 'The campaign of ' + h.name, name: h.name, party: partyOf(h.name), seat: h.key });
  try { const I = s.institutions; for (const x of Object.values(I?.inst || {})) list.push({ kind: 'school', id: 's:' + x.id, n: x.name, inst: x.id }); } catch (e) { /* */ }
  list.push({ kind: 'treasury', id: 't:nation', n: 'The National Treasury', does: 'a gift to the Republic itself: it lands in the treasury the same day' });
  list.push({ kind: 'hospital', id: 'h:all', n: 'The Hospitals\u2019 Fund', does: 'pays for more doctors and nurses beside the state\u2019s money' });
  for (const c of CHARITIES) list.push({ kind: 'charity', id: 'ch:' + c.id, n: c.n, does: c.does });
  return list;
}

// ---------------------------------------------------------------- one gift, by anyone
// donor: { name, player?, role? }  cause: an entry of causes()
export function give(G, donor, cause, amount) {
  const s = G.career.s, R = givingOf(G), a = Math.round(Number(amount));
  if (!cause) return { ok: false, why: 'No such cause.' };
  if (!(a > 0)) return { ok: false, why: 'Name an amount.' };
  if (donor.player) { if ((s.cash || 0) < a) return { ok: false, why: 'Your purse is short.' }; s.cash = Math.round((s.cash - a) * 10) / 10; }
  else { const k = keyOf(donor.name); if ((R.means[k] ?? 0) < a) return { ok: false, why: 'short' }; R.means[k] -= a; }
  if (cause.kind === 'campaign') {
    R.chest[cause.name] = (R.chest[cause.name] || 0) + a;
    if (cause.name === G.seed.you?.name) { if (s.running && s.camp) s.camp.spent = (s.camp.spent || 0) + a; else s.funds = (s.funds ?? 100) + Math.round(a / 10); }
  } else if (cause.kind === 'school') {
    const x = s.institutions?.inst?.[cause.inst]; if (x) x.endowment = (x.endowment || 0) + a;
  } else if (cause.kind === 'treasury') { s.money = s.money || {}; s.money.treasury = Math.round((s.money.treasury || 0) + a); R.toTreasury = (R.toTreasury || 0) + a;
  } else if (cause.kind === 'hospital') R.hosp += a;
  else if (cause.kind === 'charity') { const id = cause.id.slice(3); R.charity[id] = (R.charity[id] || 0) + a; }
  // the giver's name rides on it: a public figure is seen to have given
  const dk = keyOf(donor.name); R.by[dk] = (R.by[dk] || 0) + a;
  if (donor.player) { s.standing = clamp((s.standing || 50) + Math.min(1.5, Math.log10(1 + a / 200) * 0.6), 0, 100); if (cause.kind !== 'campaign') s.approval = clamp((s.approval || 50) + Math.min(1, Math.log10(1 + a / 300) * 0.4), 0, 100); }
  const line = donor.name + ' gives ' + fmt(a) + ' to ' + (cause.kind === 'campaign' ? 'the campaign of ' + cause.name : cause.n);
  R.log.unshift({ d: s.day, t: line, a, k: cause.kind }); if (R.log.length > MAX_LOG) R.log.length = MAX_LOG;
  if (a >= (donor.player ? 500 : 2500)) G.career.wire?.(line + '.', 'The Capitol Ledger');
  return { ok: true, line };
}

// election reach bought by a war chest: smooth and sublinear, capped, the same for every candidate
export function campaignSway(G, name) { const c = G.career?.s?.giving?.chest?.[name] || 0; return Math.min(7, Math.log10(1 + c / 400) * 3.2); }

// ---------------------------------------------------------------- the day: funds pay out, citizens give of their means
export function givingDay(G) {
  const s = G.career.s, R = givingOf(G);
  if (R.day === s.day) return; R.day = s.day;
  // the hospitals' fund pays 4% of itself a day; the charities spend 5% and ease hardship
  const out = R.hosp * 0.04; R.hosp -= out; R.healthFlow = Math.round(out * 10) / 10 / 10;   // guilders a day, in the appropriation's units (tens)
  let relief = 0; for (const k of Object.keys(R.charity)) { const sp = R.charity[k] * 0.05; R.charity[k] -= sp; relief += sp; }
  R.relief = relief;
  if (relief > 0) s.mood = clamp((s.mood || 0) + Math.min(0.6, relief / 6000), -50, 50);
  // war chests are spent down slowly between elections
  for (const k of Object.keys(R.chest)) { R.chest[k] *= 0.995; if (R.chest[k] < 5) delete R.chest[k]; }
  // citizens of means
  let list = [];
  try { list = meansList(G); } catch (e) { return; }
  const C = causes(G), hard = (s.eco?.unemp || 0) > 0.1 || Number(s.bread || 0) > 2.8 || (s.mood || 0) < -10;
  const election = !!(s.election && s.election.day && s.election.day - s.day <= 30 && s.election.day >= s.day);
  for (const c of list) {
    const k = keyOf(c.name);
    if (R.means[k] == null) R.means[k] = c.means;
    R.means[k] = Math.round(R.means[k] * 1.0012 + 8);      // their income comes in
    const x = h01('give:' + k + ':' + s.day);
    const p = (c.means > 40000 ? 0.06 : 0.025) * (hard ? 1.6 : 1) * (election ? 1.5 : 1);
    if (x > p) continue;
    const cause = pickCause(G, c, C, election, hard, h01('cause:' + k + ':' + s.day));
    if (!cause) continue;
    const a = Math.round(R.means[k] * (0.004 + 0.012 * h01('amt:' + k + ':' + s.day)) / 10) * 10;
    if (a >= 10) give(G, { name: c.name, role: c.role }, cause, a);
  }
}
function meansList(G) {
  const P = G.seed.people || [], out = [], you = keyOf(G.seed.you?.name);
  for (const p of P) {
    if (!p?.name || keyOf(p.name) === you || p.kind === 'envoy') continue;
    const bg = `${p.bg || ''} ${p.role || ''}`, w = h01('w:' + p.name);
    const rich = /business|merchant|bank|shipping|owner|industr|trade|manufact|chief/i.test(bg);
    const officer = p.kind === 'member' || p.kind === 'senator';
    if (!rich && !officer && w > 0.35) continue;      // most ordinary people have little to give
    out.push({ name: p.name, role: p.role || p.bg || '', party: p.party || '', bg, state: p.state || '', means: Math.round(rich ? 30000 + w * 120000 : officer ? 4000 + w * 20000 : 600 + w * 4000) });
  }
  return out;
}
function pickCause(G, c, C, election, hard, x) {
  const camp = C.filter((k) => k.kind === 'campaign' && k.party && k.party === c.party);
  if (election && camp.length && x < 0.6) return camp[Math.floor(h01(c.name + ':c') * camp.length)];
  if (/doctor|physician|nurse|surgeon|apothec/i.test(c.bg)) return C.find((k) => k.kind === 'hospital');
  if (/teach|professor|school|college|academy|cadet|alumn/i.test(c.bg)) { const sc = C.filter((k) => k.kind === 'school'); if (sc.length) return sc[Math.floor(h01(c.name + ':s') * sc.length)]; }
  if (/soldier|officer|army|navy|veteran|marine/i.test(c.bg)) return C.find((k) => k.id === 'ch:veterans');
  if (camp.length && x < 0.35) return camp[Math.floor(h01(c.name + ':c2') * camp.length)];
  const ch = C.filter((k) => k.kind === 'charity');
  if (hard) return ch.find((k) => k.id === 'ch:kitchens');
  return x < 0.55 ? ch[Math.floor(h01(c.name + ':ch') * ch.length)] : C.find((k) => k.kind === 'hospital');
}

// ---------------------------------------------------------------- the player's own giving, in the purse
export function givingBlock(G, redraw) {
  const s = G.career.s, R = givingOf(G), C = causes(G), out = [];
  out.push(el('h3', null, 'Give'));
  out.push(el('p', { class: 'muted' }, 'Put your money where it does something: a campaign, a school, the hospitals or a charity. Anyone with means does the same.'));
  const sel = el('select', { style: 'max-width:100%;margin:4px 0' });
  const groups = { campaign: 'Campaigns', school: 'Schools and colleges', hospital: 'Hospitals', charity: 'Charities' };
  for (const [g, label] of Object.entries(groups)) {
    const og = el('optgroup', { label }); for (const c of C.filter((x) => x.kind === g)) { const o = el('option', { value: c.id }, c.n + (c.kind === 'campaign' && R.chest[c.name] ? ' \u00b7 chest ' + fmt(R.chest[c.name]) : '')); og.append(o); }
    if (og.children.length) sel.append(og);
  }
  const amt = el('input', { type: 'number', min: '10', step: '10', value: '100', style: 'width:7em;margin-right:6px' });
  const note = el('div', { class: 'muted', style: 'min-height:1.2em' });
  const btn = el('button', { class: 'btn' }, 'Give');
  btn.onclick = () => { const c = C.find((x) => x.id === sel.value); const r = give(G, { name: G.seed.you.name, player: true }, c, amt.value); note.textContent = r.ok ? r.line + '.' : r.why; if (r.ok) setTimeout(() => redraw?.(), 900); };
  out.push(el('div', null, sel), el('div', null, amt, btn), note);
  out.push(el('div', { class: 'muted', style: 'margin-top:6px' }, `Hospitals\u2019 Fund ${fmt(R.hosp)} \u00b7 charities ${fmt(Object.values(R.charity).reduce((a, b) => a + b, 0))} \u00b7 you have given ${fmt(R.by[keyOf(G.seed.you.name)] || 0)} in all`));
  if (R.log.length) { out.push(el('h4', null, 'Lately given')); for (const l of R.log.slice(0, 8)) out.push(el('div', { class: 'muted' }, 'Day ' + l.d + ' \u00b7 ' + l.t)); }
  return out;
}

export function startGiving(G) {
  if (G._giving) return; G._giving = true;
  setInterval(() => { try { if (G.career?.s) givingDay(G); } catch (e) { console.warn('giving', e); } }, 3000);
}
