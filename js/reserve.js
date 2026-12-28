// The Reserve, bonds and the mint: how the Republic's money is issued, borrowed and held.
//   The Reserve      the Bank of the Republic. It keeps the vault (coin and bullion that back the guilder) and sets the
//                    Reserve rate, the price at which it lends to the banks.
//                      a higher rate: the bond houses ask more (yields rise), borrowing for building slows, prices cool
//                      a lower rate:  money is cheap, building quickens, prices warm and bonds are cheaper to sell
//   Bonds            when the treasury runs short it sells bonds: cash now, a debt that pays interest every day at the
//                    yield the bond houses ask. The yield climbs with the debt against a year's output, with rising
//                    prices and with doubt; past a point no one will lend at all and the mint must cover the day.
//                    The head of state may sell bonds early to fill the treasury, or retire them from a surplus.
//   The mint         the other way to cover a shortfall: coin struck instead of borrowed. No debt and no interest, but
//                    the new money chases the same goods, so prices climb and wages lag. Minted money the vault backs
//                    does little harm; minted money past the vault does a great deal (economy.js reads the backing).
//   The vault        grows when the treasury deposits its surplus and shrinks when the treasury draws on it in a crisis.
// Every lever is the head of state's alone and every effect runs through the one economy (economy.js).
import { el, clamp } from '../util.js';

const fmt = (n) => '\u0192' + Math.round(n || 0).toLocaleString('en-US');
const pc = (x) => (x * 100).toFixed(1) + '%';
export const ecoOf = (G) => G.career?.s?.eco || null;

export function setRate(G, r) { const E = ecoOf(G); if (!E) return; E.rrate = clamp(Math.round(r * 1000) / 1000, 0.005, 0.15); G.career.wire?.(`The Reserve sets its rate at ${pc(E.rrate)}.`, 'The Exchange Gazette'); }
export function setCover(G, c) { const E = ecoOf(G); if (E) E.cover = c === 'mint' ? 'mint' : 'bonds'; }
export function sellBonds(G, a) { const E = ecoOf(G), s = G.career.s; if (!E || a <= 0) return { ok: false }; if (E.shut) return { ok: false, why: 'The bond houses will not lend now.' }; E.debt = (E.debt || 0) + a; s.money.treasury = Math.round((s.money.treasury || 0) + a); return { ok: true }; }
export function retireBonds(G, a) { const E = ecoOf(G), s = G.career.s; if (!E) return { ok: false }; a = Math.min(a, E.debt || 0, s.money.treasury || 0); if (a <= 0) return { ok: false, why: 'Nothing to retire, or no cash to do it.' }; E.debt -= a; s.money.treasury = Math.round(s.money.treasury - a); return { ok: true }; }
export function deposit(G, a) { const E = ecoOf(G), s = G.career.s; if (!E) return { ok: false }; a = Math.min(a, s.money.treasury || 0); if (a <= 0) return { ok: false, why: 'The treasury is empty.' }; s.money.treasury = Math.round(s.money.treasury - a); E.vault = (E.vault || 0) + a; return { ok: true }; }
export function draw(G, a) { const E = ecoOf(G), s = G.career.s; if (!E) return { ok: false }; a = Math.min(a, E.vault || 0); if (a <= 0) return { ok: false, why: 'The vault is empty.' }; E.vault -= a; s.money.treasury = Math.round((s.money.treasury || 0) + a); E.conf = clamp((E.conf ?? 0.5) - Math.min(0.05, a / 40000), 0, 1); return { ok: true }; }   // drawing on the vault worries the markets a little

export function reserveBlock(G, redraw) {
  const E = ecoOf(G), s = G.career.s; if (!E) return [el('div', { class: 'muted' }, 'The economy has not opened its books yet.')];
  const toast = (r, okText) => G.ui?.toast?.(r.ok ? okText : r.why || 'Not now.', r.ok ? 'gold' : '', 2400);
  const btn = (t, f) => el('button', { class: 'btn small ghost', onclick: () => { f(); redraw(); } }, t);
  const backing = (E.minted || 0) > 0 ? Math.round(100 * (E.vault || 0) / E.minted) + '% backed' : 'fully backed';
  return [
    el('div', { class: 'strip' },
      st('Reserve rate', pc(E.rrate ?? 0.04)), st('Vault', fmt(E.vault)), st('Debt', fmt(E.debt)), st('Bond yield', pc(E.yield || 0))),
    el('div', { class: 'frow', style: { gridTemplateColumns: '7em 1fr auto auto' } }, el('span', null, 'Reserve rate'), el('span', { class: 'muted' }, 'up cools prices, dearer bonds'),
      btn('\u2212', () => setRate(G, (E.rrate ?? 0.04) - 0.005)), btn('+', () => setRate(G, (E.rrate ?? 0.04) + 0.005))),
    el('div', { class: 'frow', style: { gridTemplateColumns: '7em 1fr auto auto' } }, el('span', null, 'Shortfalls'), el('span', { class: 'muted' }, E.cover === 'mint' ? 'covered by the mint' : 'covered by bonds'),
      btn('Bonds', () => setCover(G, 'bonds')), btn('Mint', () => setCover(G, 'mint'))),
    el('div', { class: 'frow', style: { gridTemplateColumns: '7em 1fr auto auto' } }, el('span', null, 'Bonds'), el('span', { class: 'muted' }, `interest ${fmt(E.interest)} a day`),
      btn('Sell ' + fmt(1000), () => toast(sellBonds(G, 1000), 'Sold ' + fmt(1000) + ' in bonds.')), btn('Retire ' + fmt(1000), () => toast(retireBonds(G, 1000), 'Retired ' + fmt(1000) + ' of bonds.'))),
    el('div', { class: 'frow', style: { gridTemplateColumns: '7em 1fr auto auto' } }, el('span', null, 'Vault'), el('span', { class: 'muted' }, `minted ${fmt(E.minted)}, ${backing}`),
      btn('Deposit ' + fmt(1000), () => toast(deposit(G, 1000), 'Deposited ' + fmt(1000) + ' in the vault.')), btn('Draw ' + fmt(1000), () => toast(draw(G, 1000), 'Drew ' + fmt(1000) + ' from the vault.'))),
    el('div', { class: 'muted', style: { fontSize: '11px' } }, 'The treasury pays its bills each day. Short, it sells bonds (a debt with interest) or strikes coin at the mint (no debt, but prices rise, and far faster past what the vault backs). The Reserve rate moves what the bond houses ask and how fast prices climb.'),
  ];
}
function st(k, v) { return el('div', { class: 'st' }, el('b', null, String(v)), el('span', null, k)); }
