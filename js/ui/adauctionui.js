// The Advertising Auction window: pick a ground, see every board and who holds it, bid on one or buy the ground out,
// and read what the advertising is worth to the club.
import { el, bus } from '../util.js';
import { SLOTS, HOME_VENUE, venues, book, bid, buyout, franchise, playerBrands, increment, liveAt, fmt } from '../game/adauction.js';
import { netColours } from '../world/adboards.js';

export function openAdAuction(G, venueId = HOME_VENUE) {
  document.getElementById('adauction')?.remove();
  if (!G.career?.s) return;
  let id = venueId, brandId = 'you', msg = '';
  const root = el('div', { id: 'adauction', style: { position: 'fixed', inset: '0', zIndex: 1000, background: 'rgba(5,7,11,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center' } });
  const box = el('div', { style: { width: 'min(760px,94vw)', maxHeight: '92vh', overflow: 'auto', background: '#10131a', color: '#f3ead8', border: '1px solid rgba(212,175,55,.65)', borderRadius: '12px', padding: '16px 18px', font: '13px/1.45 system-ui,sans-serif' } });
  root.append(box);
  const close = () => { root.remove(); window.removeEventListener('keydown', esc, true); };
  const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  window.addEventListener('keydown', esc, true);
  for (const ev of ['keydown', 'keyup', 'click', 'pointerdown']) root.addEventListener(ev, (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
  const btn = (text, onclick, disabled, key) => el('button', { type: 'button', 'data-act': key, disabled: disabled ? 'disabled' : null, onclick,
    style: { background: disabled ? '#333844' : '#b85012', color: '#fff', border: '0', borderRadius: '6px', padding: '6px 11px', fontWeight: '700', cursor: disabled ? 'default' : 'pointer', whiteSpace: 'nowrap' } }, text);
  const chip = (c) => el('div', { style: { background: c.bg, color: c.fg, borderRadius: '6px', padding: '5px 10px', minWidth: '0', flex: '1' } },
    el('div', { style: { font: '700 14px Georgia,serif' } }, c.headline), el('div', { style: { fontSize: '11.5px', fontWeight: '700' } }, c.holder), el('div', { style: { fontSize: '10.5px' } }, c.tag));
  const after = (r, what) => {
    msg = r.won ? 'You have ' + what + ' at ' + fmt(r.price) + '.' : r.why;
    if (r.ok) { G.adAuction?.redraw?.(); G.saver?.save?.('event'); bus.emit('league'); }
    draw();
  };
  const draw = () => {
    const list = venues(G), v = list.find((x) => x.id === id) || list[0]; if (!v) { close(); return; } id = v.id;
    const bk = book(G, id), F = franchise(G, v.team), live = liveAt(G, id), k = netColours(v.team), cash = G.career.s.cash || 0;
    const mine = playerBrands(G, id); if (!mine.some((b) => b.id === brandId)) brandId = 'you';
    const pickV = el('select', { id: 'adv-venue', onchange: (e) => { id = e.target.value; msg = ''; draw(); } }, list.map((x) => el('option', { value: x.id }, x.label + ' \u2014 ' + x.team.name))); pickV.value = id;
    const pickB = el('select', { id: 'adv-brand', onchange: (e) => { brandId = e.target.value; } }, mine.map((b) => el('option', { value: b.id }, b.holder))); pickB.value = brandId;
    const short = (need, held) => cash + held < need;
    const rows = SLOTS.map((s) => {
      const c = bk.buyout || bk.slots[s.id], next = c.bid + increment(c.bid);
      return el('div', { 'data-slot': s.id, style: { display: 'flex', gap: '10px', alignItems: 'center', padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,.08)' } },
        el('div', { style: { width: '170px' } }, el('b', { style: { color: '#f4c65d' } }, s.label), el('div', { style: { fontSize: '11.5px', opacity: '.8' } }, bk.buyout ? 'in the buyout' : fmt(c.bid) + (c.player ? ' \u00b7 yours' : ''))),
        chip(c),
        bk.buyout ? null : btn('Bid ' + fmt(next), () => after(bid(G, id, s.id, next, brandId), 'the ' + s.label), live || short(next, c.player ? c.bid : 0), 'bid:' + s.id));
    });
    const held = [...Object.values(bk.slots), bk.buyout].filter((c) => c?.player).reduce((a, c) => a + c.bid, 0);
    const shares = v.team.shares?.[G.seed?.you?.name] || 0;
    box.replaceChildren(...[
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, el('div', { style: { font: '700 18px Georgia,serif', color: '#f4c65d' } }, 'Advertising Auction'), btn('Close', close, false, 'close')),
      el('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap', margin: '8px 0' } }, el('label', null, 'Ground ', pickV), el('label', null, 'Bid as ', pickB), el('span', null, 'Your purse ', el('b', null, fmt(cash)))),
      el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', margin: '4px 0 8px' } }, el('span', { style: { display: 'inline-block', width: '34px', height: '14px', background: k.base, borderTop: '3px solid ' + k.trim } }),
        el('span', null, 'Center Net: ' + k.name + ' colours. Not for sale.')),
      live ? el('div', { style: { color: '#ffb066' } }, 'The match is on: bidding reopens at full time.') : null,
      ...rows,
      el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'center', margin: '10px 0' } },
        el('div', null, el('b', null, 'Full-game stadium buyout'), el('div', { style: { fontSize: '11.5px', opacity: '.8' } }, bk.buyout ? bk.buyout.holder + ' holds every board for this game at ' + fmt(bk.buyout.bid) : 'Every board for one game. Boards now sold: ' + fmt(bk.slotTotal))),
        btn('Buy out \u00b7 ' + fmt(bk.buyoutMin), () => after(buyout(G, id, bk.buyoutMin, brandId), 'the whole ground'), live || short(bk.buyoutMin, held), 'buyout')),
      el('div', { id: 'adv-msg', style: { minHeight: '18px', color: '#86efac' } }, msg),
      el('div', { id: 'adv-franchise', style: { background: 'rgba(255,255,255,.05)', borderRadius: '8px', padding: '9px 11px' } },
        el('div', { style: { fontWeight: '700' } }, v.team.name + ' franchise: ' + fmt(F.value)),
        el('div', null, 'Valued by the franchise books, advertising included \u00b7 boards about ' + fmt(F.adPremium) + ' over three games'),
        el('div', null, 'Boards this game ' + fmt(F.nextGame) + ' \u00b7 last game ' + fmt(F.lastGame) + ' \u00b7 all time ' + fmt(F.lifetime)),
        el('div', { style: { fontSize: '11.5px', opacity: '.75' } }, 'Attendance \u00d7' + F.draw.attendance.toFixed(2) + ' \u00b7 prestige \u00d7' + F.draw.prestige.toFixed(2) + ' \u00b7 stage \u00d7' + F.draw.stage.toFixed(2) + (shares ? ' \u00b7 your share ' + shares + '%' : ''))),
      el('div', { style: { fontSize: '11.5px', opacity: '.75', marginTop: '6px' } }, book(G, id) && (venueLog(G, id)[0] || 'A winning bid is paid now and returned if you are outbid before the game.'))].filter(Boolean));
  };
  draw(); document.body.append(root);
}
const venueLog = (G, id) => G.career.s.adAuction?.venues?.[id]?.log || [];
