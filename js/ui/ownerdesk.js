// The Owner's Desk: the books, the rosters, the prices and the buildings of every franchise.
import { el } from '../util.js';
import * as FE from '../game/franchise_econ.js';
import * as CP from '../game/courtplay.js';

const TABS = [['ledger', 'Valuation & P&L'], ['roster', 'Roster & payroll'], ['pricing', 'Pricing'], ['arena', 'Arena']];
const CSS = `
#ownerdesk{position:fixed;inset:0;z-index:70;background:rgba(5,6,8,.86);display:flex;align-items:center;justify-content:center;padding:12px;color:#f0e6d2;font:14px/1.45 var(--sans,system-ui)}
#ownerdesk .od-card{width:min(1180px,100%);height:min(94vh,860px);display:flex;flex-direction:column;background:#14171d;border:1px solid rgba(212,175,55,.6);border-radius:14px;overflow:hidden}
#ownerdesk header{padding:12px 16px 0;display:flex;gap:10px;align-items:center;justify-content:space-between}
#ownerdesk h2{margin:0;font:600 21px var(--serif,Georgia,serif)}
#ownerdesk nav{display:flex;flex-wrap:wrap;gap:6px;padding:10px 16px;border-bottom:1px solid rgba(255,255,255,.1)}
#ownerdesk .od-body{flex:1;overflow:auto;padding:12px 16px 18px}
#ownerdesk .od-msg{min-height:20px;padding:4px 16px;color:#e9d59a;font-size:13px;border-top:1px solid rgba(255,255,255,.1)}
#ownerdesk h4{margin:16px 0 6px;font:600 11px/1.2 var(--sans,system-ui);letter-spacing:.12em;text-transform:uppercase;color:#c9a45c}
#ownerdesk select,#ownerdesk input{background:#0d1016;color:#f0e6d2;border:1px solid rgba(255,255,255,.22);border-radius:7px;padding:6px 8px;font:inherit;max-width:100%}
#ownerdesk input[type=number]{width:110px}
#ownerdesk input[type=color]{width:52px;height:34px;padding:2px}
#ownerdesk .od-scroll{overflow-x:auto}
#ownerdesk table{border-collapse:collapse;width:100%;font-size:12.5px}
#ownerdesk th,#ownerdesk td{padding:5px 8px;border-bottom:1px solid rgba(255,255,255,.08);text-align:right;white-space:nowrap}
#ownerdesk th{color:#a49c8c;font-weight:600}
#ownerdesk th:first-child,#ownerdesk td:first-child{text-align:left}
#ownerdesk tbody tr.pick{cursor:pointer}
#ownerdesk td.od-group{color:#c9a45c;font-weight:600;letter-spacing:.1em;text-transform:uppercase;font-size:11px;padding-top:12px}
#ownerdesk tbody tr.on{background:rgba(201,164,92,.16)}
#ownerdesk .od-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px}
#ownerdesk .od-fields{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
#ownerdesk label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#a49c8c}
#ownerdesk .od-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.07)}
#ownerdesk .od-row>span:first-child{flex:1 1 200px}
#ownerdesk .up{color:#8fd19e}#ownerdesk .down{color:#f0a08c}
#ownerdesk .od-note{color:#a49c8c;font-size:12px;margin:6px 0}
`;
const pct = (x) => (x * 100).toFixed(1) + '%';
const whole = (n) => Math.round(n).toLocaleString('en-US');
const h4 = (t) => el('h4', null, t);
const note = (t) => el('div', { class: 'od-note' }, t);
const btn = (t, on, cls = '', id = null) => el('button', { type: 'button', class: 'btn small' + (cls ? ' ' + cls : ''), onclick: on, id }, t);
const select = (list, value, on, label) => { const s = el('select', { 'aria-label': label }, ...list.map(([v, t]) => el('option', { value: v }, t))); s.value = value; if (on) s.onchange = () => on(s.value); return s; };
const field = (label, input) => el('label', null, label, input);
const table = (head, rows) => el('div', { class: 'od-scroll' }, el('table', null, el('thead', null, el('tr', null, ...head.map((x) => el('th', null, x)))), el('tbody', null, ...rows)));
const tr = (cells, attrs) => el('tr', attrs || null, ...cells.map((c) => el('td', null, c)));

export function ownerDesk(G, tab = 'ledger', key = null) {
  return new Promise((done) => {
    document.getElementById('ownerdesk')?.remove();
    if (!document.getElementById('ownerdesk-css')) document.head.append(el('style', { id: 'ownerdesk-css' }, CSS));
    G._tvHold = true; G.input?.releaseLock?.();
    let comp = 'league';   // the roster tab can also show the two Academies
    let acad = 'college', sportFilter = 'all', msg = '';
    const first = FE.franchise(G, key) || FE.listFranchises(G).find((f) => f.state && f.state === G.seed.you?.state) || FE.listFranchises(G)[0];
    key = first.key;
    const nav = el('nav', { role: 'tablist' }), body = el('div', { class: 'od-body' }), foot = el('div', { class: 'od-msg', 'aria-live': 'polite' });
    const close = () => { back.remove(); window.removeEventListener('keydown', esc, true); G._tvHold = false; done(); };
    const esc = (e) => { if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); } };
    const back = el('div', { id: 'ownerdesk', role: 'dialog', 'aria-label': 'Owner\u2019s Desk' },
      el('div', { class: 'od-card' }, el('header', null, el('h2', null, '\u265b Owner\u2019s Desk'), btn('Close', close, '', 'od-close')), nav, body, foot));
    back.addEventListener('keydown', (e) => e.stopPropagation()); back.addEventListener('keyup', (e) => e.stopPropagation());
    window.addEventListener('keydown', esc, true);
    document.body.append(back);
    const act = (r) => { msg = r?.msg || ''; draw(); };

    const picker = (all, f) => select(all.map((x) => [x.key, x.name + ' \u00b7 ' + (FE.SPORTS[x.sport]?.name || x.sport)]), f.key, (v) => { key = v; msg = ''; draw(); }, 'Franchise');

    function ledger(all, f) {
      // the League first (it has standings and squads), then each television sport; dearest first within each
      const order = [...new Set(all.map((x) => x.sport))];
      const pills = el('div', { class: 'od-fields', style: { margin: '0 0 10px', gap: '6px' } },
        btn('All (' + all.length + ')', () => { sportFilter = 'all'; draw(); }, sportFilter === 'all' ? 'primary' : ''),
        ...order.map((sp) => btn((FE.SPORTS[sp]?.name || sp).replace(/^Republic /, ''), () => { sportFilter = sp; draw(); }, sportFilter === sp ? 'primary' : ''))
      );
      const shown = sportFilter === 'all' ? all : all.filter((x) => x.sport === sportFilter);
      const rows = shown.map((x) => ({ x, v: FE.valuation(G, x) })).sort((a, b) => order.indexOf(a.x.sport) - order.indexOf(b.x.sport) || b.v.total - a.v.total);
      body.append(pills, note('Real standings, rosters, and season projections across all six leagues. Choose any club for its full ledger.'));
      body.append(table(['Franchise', 'Valuation', 'Fill', 'Avg. crowd', 'Gate + suites', 'TV', 'Sponsors', 'Food + merch', 'Payroll', 'Arena upkeep', 'Net op. income'], rows.map(({ x, v }) => {
        const p = v.projection;
        const r = tr([x.name, FE.fmt(v.total), pct(p.fillRate), whole(p.attendance), FE.fmt(p.gate + p.suitesRev), FE.fmt(p.tv), FE.fmt(p.sponsorship), FE.fmt(p.concessions + p.merch), FE.fmt(p.payroll), FE.fmt(p.upkeep), el('span', { class: p.noi < 0 ? 'down' : 'up' }, FE.fmt(p.noi))], { class: 'pick' + (x.key === f.key ? ' on' : ''), 'data-key': x.key, tabindex: '0' });
        const go = () => { key = x.key; const y = body.scrollTop; draw(); body.scrollTop = y; document.getElementById('od-detail')?.scrollIntoView({ block: 'start' }); };
        r.onclick = go; r.onkeydown = (e) => { if (e.code === 'Enter') go(); };
        return r;
      }).flatMap((r, i) => (i && rows[i - 1].x.sport === rows[i].x.sport ? [r] : [el('tr', null, el('td', { colspan: '11', class: 'od-group' }, FE.SPORTS[rows[i].x.sport]?.name || rows[i].x.sport)), r]))));
      const v = FE.valuation(G, f), p = v.projection, g = G.career.s.franchise?.gates?.[f.key], line = (t, n) => tr([t, FE.fmt(n)]);
      const pl = table(['Profit and loss, one season', ''], [
        line('Gate: ' + whole(p.general) + ' at ' + FE.price(p.terms.ticket) + ' \u00d7 ' + p.games + ' home dates', p.gate), line('Suites: ' + whole(p.premium) + ' at ' + FE.price(p.terms.premium), p.suitesRev),
        line('Television (' + p.deal.holder + ', \u00d7' + p.deal.index + ')', p.tv), line('Sponsors and ad buyouts (' + p.ads.sold + ' bought, ' + pct(p.ads.fill) + ' of the rest filled)', p.sponsorship),
        line('Concessions', p.concessions), line('Merchandise', p.merch), tr([el('b', null, 'Operating revenue'), el('b', null, FE.fmt(p.revenue))]),
        line('Player payroll', -p.payroll), line('Arena upkeep', -p.upkeep), line('Match-day staff', -p.staffing), line('Cost of food and goods', -p.goods), line('Operations', -p.operations), line('Interest on construction debt', -p.interest),
        tr([el('b', null, 'Net operating income'), el('b', { class: p.noi < 0 ? 'down' : 'up' }, FE.fmt(p.noi))]),
      ]);
      const val = table(['What the valuation is made of', ''], [...v.lines.map((x) => tr([x.label, FE.fmt(x.amount)])), tr([el('b', null, 'Valuation'), el('b', { id: 'od-total' }, FE.fmt(v.total))])]);
      const why = table(['What drives the crowd', ''], [tr(['Form (record, streak, titles)', '\u00d7' + p.form.toFixed(3)]), tr(['Amenities', '\u00d7' + p.comfort.toFixed(2)]), tr(['Town economy and unrest', '\u00d7' + p.town.toFixed(3)]), tr(['Ticket price against what the town bears', pct(p.rT)]), tr(['Live attendance calibration', '\u00d7' + p.calibration]), tr(['Fan sentiment', p.sentiment + ' / 100'])]);
      body.append(el('h4', { id: 'od-detail' }, f.name + ' \u00b7 ' + p.terms.venueName + (f.owner ? ' \u00b7 owner ' + f.owner : '')), el('div', { class: 'od-grid' }, pl, el('div', null, val, why,
        note(g ? 'Booked this season at the door: ' + FE.fmt(g.gate) + ' from ' + g.games + ' home matches (' + whole(g.attendance) + ' through the gate).' : 'No home takings booked yet this season.'),
        note('Standing: #' + (f.rank || 1) + ' of ' + (f.of || 1) + ' (' + f.w + '\u2013' + f.l + (f.t ? '\u2013' + f.t : '') + ') \u00b7 Roster: ' + f.roster.length + ' named citizens \u00b7 Home: ' + f.ground + '.'))));
    }

    function roster(all, f) {
      const comps = select([['league', 'Franchises'], ['acad', 'The Academies']], comp, (v) => { comp = v; msg = ''; draw(); }, 'Competition');
      if (comp === 'acad') return academies(comps);
      const peers = all.filter((x) => x.sport === f.sport && x.key !== f.key), P = FE.project(G, f), v = FE.valuation(G, f);
      body.append(el('div', { class: 'od-fields' }, comps, picker(all, f)));
      body.append(el('p', { id: 'od-rsum' }, 'Payroll ' + FE.fmt(P.payroll) + ' \u00b7 net operating income ' + FE.fmt(P.noi) + ' \u00b7 valuation ' + FE.fmt(v.total)));
      if (!f.roster.length) body.append(note('No named players signed. The squad is carried at ' + FE.fmt(FE.SPORTS[f.sport]?.squadBase || 0) + ' a season.'));
      for (const p of f.roster) {
        const sal = el('input', { type: 'number', min: '0', step: '50', value: p.salary, 'aria-label': 'Salary of ' + p.name, 'data-player': p.name });
        const to = peers.length ? select([['', 'Move to\u2026'], ...peers.map((x) => [x.key, x.name])], '', (k) => k && act(FE.movePlayer(G, f.key, k, p.name)), 'Move ' + p.name) : null;
        body.append(el('div', { class: 'od-row' }, el('span', null, (p.num != null ? '#' + p.num + ' ' : '') + (p.pos ? p.pos + ' \u00b7 ' : '') + p.name + (p.rating != null ? ' \u00b7 OVR ' + p.rating + ' \u00b7 age ' + p.age : '') + (p.starter ? ' \u00b7 starter' : '')),
          sal, btn('Set salary', () => act(FE.setSalary(G, p.name, sal.value))),
          p.starter && f.team ? null : btn(p.starter ? 'Bench' : 'Start', () => act(FE.setStarter(G, f.key, p.name))), to,
          btn('Release', () => act(FE.releasePlayer(G, f.key, p.name)))));
      }
      body.append(h4('Sign a player'));
      const people = CP.worldPeople(G).filter((n) => !f.roster.some((p) => p.name === n));
      const who = select(people.map((n) => [n, n]), people[0] || '', null, 'Person to sign'), typed = el('input', { type: 'text', placeholder: 'or type a name', 'aria-label': 'Name to sign' });
      body.append(el('div', { class: 'od-fields' }, who, typed, btn('Sign', () => act(FE.signPlayer(G, f.key, typed.value.trim() || who.value)), 'primary', 'od-sign')));
      body.append(note('Signing someone who is on another side of this sport moves them here.'));
      if (peers.length && f.roster.length) {
        body.append(h4('Swap two players'));
        const mine = select(f.roster.map((p) => [p.name, p.name]), f.roster[0].name, null, 'Your player');
        const theirs = peers.flatMap((x) => x.roster.map((p) => [x.key + '|' + p.name, p.name + ' \u00b7 ' + x.name]));
        const other = select(theirs, theirs[0]?.[0] || '', null, 'Their player');
        body.append(el('div', { class: 'od-fields' }, mine, el('span', null, 'for'), other, btn('Swap', () => { const [k, ...n] = other.value.split('|'); act(FE.swapPlayers(G, f.key, mine.value, k, n.join('|'))); })));
      }
    }
    function academies(comps) {
      const T = CP.acadTeams(G), t = T[acad], C = CP.court(G);
      body.append(el('div', { class: 'od-fields' }, comps, select([['college', T.college.name], ['naval', T.naval.name]], acad, (v) => { acad = v; msg = ''; draw(); }, 'Academy side')));
      body.append(note('Service sides draw no payroll and are not franchises, so they carry no valuation.'));
      for (const p of t.players) body.append(el('div', { class: 'od-row' }, el('span', null, p.name + (C.lineup[t.id] === p.name ? ' \u00b7 starter' : '')),
        btn('Start', () => { CP.setStarter(G, 'acad', t, p.name); act({ msg: p.name + ' starts.' }); }), btn('Remove', () => act(CP.ownerRemove(G, { comp: 'acad', team: t.id, name: p.name })))));
      const people = CP.worldPeople(G), who = select(people.map((n) => [n, n]), people[0] || '', null, 'Person to place');
      body.append(h4('Place someone on this side'), el('div', { class: 'od-fields' }, who, btn('Place', () => act(CP.ownerPlace(G, { comp: 'acad', team: t.id, name: who.value, start: false })), 'primary')));
    }

    // the two editing tabs share one shape: fields, a live comparison of the season before and after, and Apply
    function editor(all, f, fields, lead) {
      const now = FE.valuation(G, f), T = now.projection.terms, inputs = {}, out = el('div', { id: 'od-preview' });
      body.append(el('div', { class: 'od-fields' }, picker(all, f)), note(lead));
      const form = el('div', { class: 'od-fields' });
      for (const [k, label, type, step] of fields) {
        const lim = FE.LIMITS[k];
        inputs[k] = el('input', { type, step: step || null, min: lim?.[0], max: lim?.[1], value: T[k], name: k });
        form.append(field(label, inputs[k]));
      }
      const patch = () => Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value]));
      const paint = () => {
        const nx = FE.valuation(G, f, patch()), a = now.projection, b = nx.projection;
        const row = (t, x, y, show, lowerIsGood) => { const d = y - x, good = lowerIsGood ? d < 0 : d > 0; return tr([t, show(x), show(y), el('span', { class: Math.abs(d) < 1e-9 ? '' : good ? 'up' : 'down' }, Math.abs(d) < 1e-9 ? '\u2014' : (d > 0 ? '+' : '\u2212') + show(Math.abs(d)))]); };
        out.replaceChildren(table(['Projected', 'Now', 'With these changes', 'Change'], [
          row('Crowd per home date', a.attendance, b.attendance, whole), row('Fill rate', a.fillRate, b.fillRate, pct), row('Fan sentiment', a.sentiment, b.sentiment, whole),
          row('Gate + suites per home date', (a.gate + a.suitesRev) / a.games, (b.gate + b.suitesRev) / b.games, FE.fmt), row('Season gate + suites', a.gate + a.suitesRev, b.gate + b.suitesRev, FE.fmt),
          row('Food + merchandise', a.concessions + a.merch, b.concessions + b.merch, FE.fmt), row('Sponsors and ad buyouts', a.sponsorship, b.sponsorship, FE.fmt),
          row('Season revenue', a.revenue, b.revenue, FE.fmt), row('Arena upkeep', a.upkeep, b.upkeep, FE.fmt, true), row('Construction debt', a.terms.debt, b.terms.debt, FE.fmt, true),
          row('Net operating income', a.noi, b.noi, FE.fmt), row('Valuation', now.total, nx.total, FE.fmt),
        ]));
      };
      form.addEventListener('input', paint); paint();
      body.append(form, el('div', { class: 'od-fields', style: { margin: '10px 0' } }, btn('Apply', () => act(FE.setTerms(G, f.key, patch())), 'primary', 'od-apply'), btn('Discard', () => { msg = ''; draw(); })), out);
    }

    function draw() {
      const all = FE.listFranchises(G), f = all.find((x) => x.key === key) || all[0];
      nav.replaceChildren(...TABS.map(([k, t]) => { const b = btn(t, () => { tab = k; msg = ''; draw(); body.scrollTop = 0; }, tab === k ? 'primary' : ''); b.setAttribute('data-tab', k); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', tab === k); return b; }));
      body.replaceChildren(); foot.textContent = msg;
      if (tab === 'roster') roster(all, f);
      else if (tab === 'pricing') editor(all, f, [['ticket', 'General ticket (\u0192)', 'number', '0.25'], ['premium', 'Suite seat (\u0192)', 'number', '0.5'], ['concession', 'Food & merch price (\u0192)', 'number', '0.05'], ['adFloor', 'Ad board floor, per season (\u0192)', 'number', '50']], 'Nothing changes until you press Apply.');
      else if (tab === 'arena') editor(all, f, [['venueName', 'Venue name', 'text'], ['capacity', 'Seats', 'number', '100'], ['suites', 'Luxury suites (10 seats each)', 'number', '1'], ['amenities', 'Amenities (1\u20135)', 'number', '1'], ['quality', 'Concessions quality (1\u20135)', 'number', '1'], ['accent', 'Home accent colour', 'color']], 'Building work is carried as debt at what the asset is valued, so a bigger house is worth more only if it earns more. The centre net keeps the home side\u2019s own colours.');
      else ledger(all, f);
    }
    draw();
  });
}
