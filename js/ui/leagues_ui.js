// Multi-sport League UI for The League phone app:
// Football, Baseball, Basketball, Hockey, Soccer, and Pong — real standings, real named world-citizen
// rosters, real club jerseys (SVG preview per player), schedules/box scores, and fields/venues.
import { el } from '../util.js';
import {
  FIELD_SPORTS, LEAGUE_META, getLeague, standingsOf, upcomingFixtures,
  leagueLeaders, leagueTransactions, clubFinanceSummary, computeSportsHeadline,
} from '../game/real_leagues.js';
import { kitFor, renderJerseySVG } from '../game/jerseys.js';

const SPORT_TABS = [
  ['football', 'Football'],
  ['baseball', 'Baseball'],
  ['basketball', 'Basketball'],
  ['hockey', 'Hockey'],
  ['soccer', 'Soccer'],
  ['pong', 'Pong'],
];

const SUB_TABS = [
  ['standings', 'Standings'],
  ['rosters', 'Rosters & Contracts'],
  ['scores', 'Box Scores & Slate'],
  ['leaders', 'Leaders & Trades'],
  ['fields', 'Fields & Venues'],
];

let _state = { sport: 'football', sub: 'standings', clubKey: null, playerIdx: 0, division: 'pro', boxIdx: 0 };
let _pongMod = null;

function pillBtn(label, active, onClick, attrs = {}) {
  return el('button', {
    type: 'button',
    class: 'btn small' + (active ? ' primary' : ''),
    style: { padding: '4px 9px', fontSize: '12px', borderRadius: '999px' },
    onclick: onClick,
    ...attrs,
  }, label);
}

function clubKit(club) {
  return kitFor({
    id: club.kitId || club.id,
    acad: club.acad,
    st: club.isAcademy ? null : club.state,
    cols: club.cols,
    col: club.col,
    pattern: club.pattern,
    nick: club.nick,
    short: club.short,
    name: club.name,
  });
}

function renderStandings(G, host, sport, rerender) {
  const pro = standingsOf(G, sport, false);
  const acad = standingsOf(G, sport, true).filter((c) => c.isAcademy);
  const list = _state.division === 'acad' ? acad : pro;

  const divBar = el('div', { class: 'seg', style: { marginTop: '4px' } },
    pillBtn('Pro (' + pro.length + ')', _state.division === 'pro', () => { _state.division = 'pro'; rerender(); }),
    pillBtn('Service Academies (' + acad.length + ')', _state.division === 'acad', () => { _state.division = 'acad'; rerender(); }),
  );

  const tbl = el('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '12px', fontVariantNumeric: 'tabular-nums' } },
    el('thead', null, el('tr', { style: { color: 'var(--dim)', borderBottom: '1px solid rgba(255,255,255,.12)' } },
      el('th', { style: { textAlign: 'left', padding: '5px 4px' } }, '#'),
      el('th', { style: { textAlign: 'left', padding: '5px 4px' } }, 'Club'),
      el('th', { style: { textAlign: 'right', padding: '5px 4px' } }, 'W-L' + (sport === 'soccer' ? '-T' : '')),
      el('th', { style: { textAlign: 'right', padding: '5px 4px' } }, 'PCT'),
      el('th', { style: { textAlign: 'right', padding: '5px 4px' } }, 'PF-PA'),
    )),
    el('tbody', null, ...list.map((c, i) => {
      const gp = c.w + c.l + c.t || 1;
      const pct = ((c.w + c.t * 0.5) / gp).toFixed(3).replace(/^0/, '');
      const rec = sport === 'soccer' ? (c.w + '-' + c.l + '-' + c.t) : (c.w + '-' + c.l);
      const swatch = el('span', { style: { display: 'inline-block', width: '8px', height: '8px', borderRadius: '2px', background: c.cols?.[0] || c.col, border: '1px solid ' + (c.cols?.[2] || '#d4af37'), marginRight: '6px', verticalAlign: 'middle' } });
      return el('tr', {
        style: { borderBottom: '1px solid rgba(255,255,255,.06)', cursor: 'pointer' },
        title: 'Inspect ' + c.name + ' roster & jerseys',
        onclick: () => { _state.clubKey = c.key; _state.playerIdx = 0; _state.sub = 'rosters'; rerender(); },
      },
        el('td', { style: { padding: '6px 4px', color: 'var(--dim)' } }, String(i + 1)),
        el('td', { style: { padding: '6px 4px', fontWeight: i < 3 ? '600' : '400' } }, swatch, c.name),
        el('td', { style: { padding: '6px 4px', textAlign: 'right', color: 'var(--gold2)' } }, rec),
        el('td', { style: { padding: '6px 4px', textAlign: 'right' } }, pct),
        el('td', { style: { padding: '6px 4px', textAlign: 'right', color: 'var(--dim)' } }, c.pf + '-' + c.pa),
      );
    }))
  );

  host.append(
    divBar,
    el('div', { style: { fontSize: '11.5px', color: 'var(--dim)', marginBottom: '6px' } }, 'Click any club to inspect its real citizen roster, coaches, and jersey kit.'),
    el('div', { style: { overflowX: 'auto' } }, tbl),
  );
}

function renderRosters(G, host, sport, rerender) {
  const lg = getLeague(G, sport);
  const clubs = lg.clubs;
  const club = clubs.find((c) => c.key === _state.clubKey) || clubs[0];
  _state.clubKey = club.key;
  const kit = clubKit(club);
  const roster = club.roster || [];
  const pIdx = Math.max(0, Math.min(_state.playerIdx, roster.length - 1));
  const focus = roster[pIdx] || { name: 'Captain', displayName: 'Captain', num: 1, pos: 'CAP', rating: 80, age: 24 };

  const sel = el('select', {
    'aria-label': 'Select club',
    style: { width: '100%', padding: '7px 9px', background: '#141a25', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: '8px', fontSize: '13px', marginBottom: '10px' },
    onchange: (e) => { _state.clubKey = e.target.value; _state.playerIdx = 0; rerender(); },
  }, ...clubs.map((c) => el('option', { value: c.key, selected: c.key === club.key }, c.name + (c.isAcademy ? ' (Academy)' : '') + ' · ' + c.w + '-' + c.l + (sport === 'soccer' ? '-' + c.t : ''))));

  // Jersey showcase card
  const svgWrap = el('div', { style: { flex: 'none' } });
  svgWrap.innerHTML = renderJerseySVG(kit, focus.name, focus.num, sport);

  const chip = (col, lbl) => el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--dim)', marginRight: '8px' } },
    el('i', { style: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '3px', background: col, border: '1px solid rgba(255,255,255,.3)' } }), lbl);

  const card = el('div', {
    'data-jersey-card': club.key,
    style: {
      display: 'flex', gap: '12px', alignItems: 'center', padding: '10px 12px',
      borderRadius: '10px', background: 'rgba(255,255,255,.04)', border: '1px solid var(--line)', marginBottom: '10px',
    },
  },
    svgWrap,
    el('div', { style: { flex: '1', minWidth: '0' } },
      el('div', { style: { fontFamily: 'var(--serif)', fontSize: '16px', color: '#f6efdf' } }, club.name),
      el('div', { style: { fontSize: '12px', color: 'var(--gold2)', marginTop: '2px' } }, '#' + focus.num + ' · ' + focus.pos + ' · ' + (focus.displayName || focus.name)),
      el('div', { style: { fontSize: '11.5px', color: 'var(--dim)', marginTop: '2px' } }, 'OVR ' + focus.rating + ' · Age ' + focus.age + (focus.salary ? ' · ƒ' + focus.salary.toLocaleString('en-US') + '/yr (' + (focus.contract?.years || 1) + ' yr)' : ' · Service Academy')),
      el('div', { style: { fontSize: '11px', color: '#9ec5a8', marginTop: '2px' } }, 'Season: ' + (focus.stats?.gp || 0) + ' GP · ' + (focus.stats?.pts || 0) + ' PTS · Career: ' + (focus.career?.gp || 0) + ' GP (' + (focus.career?.seasons || 1) + ' yrs)'),
      el('div', { style: { marginTop: '6px', display: 'flex', flexWrap: 'wrap' } },
        chip(kit.base, 'Primary'), chip(kit.second, 'Secondary'), chip(kit.trim, 'Trim'),
      ),
      el('div', { style: { fontSize: '11px', color: 'var(--dim)', marginTop: '3px' } }, 'Kit: ' + kit.pattern + ' · Home: ' + club.ground),
    ),
  );

  // Actions: Owner's Desk
  const actRow = el('div', { class: 'seg', style: { margin: '0 0 10px' } },
    el('button', {
      type: 'button', class: 'btn small',
      onclick: () => import('./ownerdesk.js').then((m) => m.ownerDesk(G, 'roster', club.key)),
    }, 'Manage in Owner’s Desk'),
  );

  // Coaching staff
  const coachesEl = el('div', { style: { fontSize: '12px', padding: '7px 10px', borderRadius: '8px', background: 'rgba(201,164,92,.08)', border: '1px solid rgba(201,164,92,.22)', marginBottom: '10px' } },
    el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--gold)', marginBottom: '3px' } }, 'Coaching Staff'),
    ...(club.coaches || []).map((co) => el('div', null, el('b', null, co.role + ': '), co.displayName || co.name)),
  );

  // Clickable roster list
  const listEl = el('div', { 'data-roster-list': club.key },
    el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--gold)', margin: '6px 0 4px' } }, 'Active Roster (' + roster.length + ' Real Citizens · tap to preview jersey)'),
    ...roster.map((p, idx) => el('div', {
      style: {
        display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 6px',
        borderBottom: '1px solid rgba(255,255,255,.06)', cursor: 'pointer', fontSize: '12.5px',
        background: idx === pIdx ? 'rgba(201,164,92,.14)' : 'transparent', borderRadius: '5px',
      },
      onclick: () => { _state.playerIdx = idx; rerender(); },
    },
      el('span', { style: { width: '28px', textAlign: 'center', fontWeight: '700', color: 'var(--gold2)', fontVariantNumeric: 'tabular-nums' } }, '#' + p.num),
      el('span', { style: { width: '32px', fontSize: '11px', color: 'var(--dim)', fontWeight: '600' } }, p.pos),
      el('span', { style: { flex: '1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, p.displayName || p.name),
      el('span', { style: { fontSize: '11px', color: p.starter ? '#8fd19e' : 'var(--dim)' } }, p.starter ? 'STR' : 'BN'),
      el('span', { style: { width: '34px', textAlign: 'right', fontWeight: '600', fontVariantNumeric: 'tabular-nums' } }, String(p.rating)),
    )),
  );

  host.append(sel, card, actRow, coachesEl, listEl);
}

function renderScores(G, host, sport, rerender) {
  const lg = getLeague(G, sport);
  const up = upcomingFixtures(G, sport, 6);
  const res = (lg.results || []).slice(0, 12);

  host.append(el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--gold)', margin: '4px 0 6px' } }, 'Recent Box Scores (tap any game to inspect)'));
  if (!res.length) host.append(el('div', { class: 'item', style: { color: 'var(--dim)' } }, 'No completed games yet this season.'));
  res.forEach((g, idx) => {
    const open = idx === _state.boxIdx;
    const item = el('div', {
      class: 'item',
      'data-boxscore-idx': String(idx),
      style: { padding: '8px 6px', cursor: 'pointer', borderRadius: '8px', background: open ? 'rgba(201,164,92,.09)' : 'transparent', border: open ? '1px solid rgba(201,164,92,.28)' : '1px solid transparent', marginBottom: '4px' },
      onclick: () => { _state.boxIdx = open ? -1 : idx; rerender(); },
    },
      el('div', { class: 'm' }, 'Day ' + g.d + ' · ' + g.ground + (g.attendance ? ' · Att. ' + g.attendance.toLocaleString('en-US') + ' · Gate ƒ' + (g.gate || 0).toLocaleString('en-US') : '')),
      el('div', { style: { fontWeight: '600', fontSize: '13.5px' } }, g.a + ' ' + g.sa + ' – ' + g.sb + ' ' + g.b),
      g.star ? el('div', { style: { fontSize: '11.5px', color: 'var(--gold2)', marginTop: '2px' } }, 'Star: ' + g.star) : null,
    );
    if (open && g.box) {
      const bx = g.box;
      const lineTbl = el('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '11px', marginTop: '6px', fontVariantNumeric: 'tabular-nums' } },
        el('thead', null, el('tr', { style: { color: 'var(--dim)', borderBottom: '1px solid rgba(255,255,255,.12)' } },
          el('th', { style: { textAlign: 'left', padding: '3px 4px' } }, 'Club'),
          ...bx.labels.map((lb) => el('th', { style: { textAlign: 'right', padding: '3px 4px' } }, lb)),
          el('th', { style: { textAlign: 'right', padding: '3px 4px', color: 'var(--gold2)' } }, 'T'),
        )),
        el('tbody', null,
          el('tr', { style: { borderBottom: '1px solid rgba(255,255,255,.06)' } },
            el('td', { style: { padding: '3px 4px', fontWeight: '600' } }, g.a),
            ...bx.aLine.map((v) => el('td', { style: { textAlign: 'right', padding: '3px 4px' } }, String(v))),
            el('td', { style: { textAlign: 'right', padding: '3px 4px', fontWeight: '700' } }, String(g.sa)),
          ),
          el('tr', null,
            el('td', { style: { padding: '3px 4px', fontWeight: '600' } }, g.b),
            ...bx.bLine.map((v) => el('td', { style: { textAlign: 'right', padding: '3px 4px' } }, String(v))),
            el('td', { style: { textAlign: 'right', padding: '3px 4px', fontWeight: '700' } }, String(g.sb)),
          ),
        ),
      );
      const statCol = (title, list) => el('div', { style: { flex: '1', minWidth: '140px', fontSize: '11px' } },
        el('div', { style: { color: 'var(--gold)', fontWeight: '600', marginBottom: '2px' } }, title),
        ...(list || []).map((st) => el('div', { style: { padding: '1px 0', color: 'var(--text)' } }, '#' + st.num + ' ' + st.name + ' (' + st.pos + '): ' + st.line)),
      );
      item.append(lineTbl, el('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px' } }, statCol(g.a, bx.homeStats), statCol(g.b, bx.awayStats)));
    }
    host.append(item);
  });

  host.append(el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--gold)', margin: '12px 0 6px' } }, 'Upcoming Fixtures'));
  for (const fx of up) {
    host.append(el('div', { class: 'item', style: { padding: '7px 2px' } },
      el('div', { class: 'm' }, 'Day ' + fx.day + ' · ' + fx.time + ' · ' + fx.ground),
      el('div', { style: { fontWeight: '600', fontSize: '13.5px' } }, fx.home.name + ' vs ' + fx.away.name),
    ));
  }
}

function renderLeaders(G, host, sport, rerender) {
  getLeague(G, sport);
  const leaders = leagueLeaders(G, sport, 10);
  const txns = leagueTransactions(G, sport, 12);
  const fins = clubFinanceSummary(G, sport).sort((a, b) => b.gateYtd - a.gateYtd).slice(0, 6);

  host.append(el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--gold)', margin: '4px 0 6px' } }, 'League Leaders & Contracts'));
  const tbl = el('table', { 'data-leaders-table': sport, style: { width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', fontVariantNumeric: 'tabular-nums', marginBottom: '10px' } },
    el('thead', null, el('tr', { style: { color: 'var(--dim)', borderBottom: '1px solid rgba(255,255,255,.12)' } },
      el('th', { style: { textAlign: 'left', padding: '4px 3px' } }, 'Player'),
      el('th', { style: { textAlign: 'right', padding: '4px 3px' } }, 'GP'),
      el('th', { style: { textAlign: 'right', padding: '4px 3px' } }, 'PTS'),
      el('th', { style: { textAlign: 'right', padding: '4px 3px' } }, 'Contract'),
    )),
    el('tbody', null, ...leaders.map((p) => el('tr', {
      style: { borderBottom: '1px solid rgba(255,255,255,.06)', cursor: 'pointer' },
      onclick: () => { _state.clubKey = p.clubKey; _state.playerIdx = 0; _state.sub = 'rosters'; rerender(); },
    },
      el('td', { style: { padding: '4px 3px' } },
        el('div', { style: { fontWeight: '600' } }, '#' + p.num + ' ' + p.name + ' (' + p.pos + ')'),
        el('div', { style: { fontSize: '10.5px', color: 'var(--dim)' } }, p.club + ' · OVR ' + p.rating + ' · Career ' + p.careerGp + ' GP'),
      ),
      el('td', { style: { textAlign: 'right', padding: '4px 3px' } }, String(p.gp)),
      el('td', { style: { textAlign: 'right', padding: '4px 3px', fontWeight: '700', color: 'var(--gold2)' } }, String(p.pts)),
      el('td', { style: { textAlign: 'right', padding: '4px 3px' } }, 'ƒ' + p.salary.toLocaleString('en-US') + '/' + p.years + 'y'),
    ))),
  );
  host.append(tbl);

  host.append(el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--gold)', margin: '8px 0 4px' } }, 'Attendance & Gate Revenue Leaders'));
  for (const f of fins) {
    host.append(el('div', { class: 'item', style: { padding: '5px 2px', fontSize: '12px' } },
      el('div', { style: { fontWeight: '600' } }, f.name + ' · Avg ' + f.avgAtt.toLocaleString('en-US') + ' / ' + f.capacity.toLocaleString('en-US')),
      el('div', { class: 'm' }, 'Gate YTD ƒ' + f.gateYtd.toLocaleString('en-US') + ' · Concessions ƒ' + f.concessionYtd.toLocaleString('en-US') + ' · Payroll ƒ' + f.payrollAnnual.toLocaleString('en-US')),
    ));
  }

  host.append(el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--gold)', margin: '10px 0 4px' } }, 'Recent Club Trades & Transactions'));
  if (!txns.length) host.append(el('div', { class: 'item', style: { color: 'var(--dim)', fontSize: '12px' } }, 'Trade window opens every 10 days during the season.'));
  for (const tx of txns) {
    host.append(el('div', { class: 'item', style: { padding: '6px 2px', fontSize: '12px' } },
      el('div', { class: 'm' }, 'Day ' + tx.d + ' · ' + tx.type),
      el('div', null, tx.summary),
    ));
  }
}

function renderFields(G, host, sport, rerender) {
  const meta = LEAGUE_META[sport];
  const lg = getLeague(G, sport);
  const spec = el('div', { style: { padding: '10px 12px', borderRadius: '10px', background: 'rgba(95,158,110,.1)', border: '1px solid rgba(95,158,110,.32)', marginBottom: '10px', fontSize: '12.5px' } },
    el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: '#8fd19e', marginBottom: '4px' } }, meta.sportName + ' Regulation Field & Surface'),
    el('div', null, el('b', null, 'Surface: '), meta.surface),
    el('div', null, el('b', null, 'Dimensions: '), meta.dimensions),
    el('div', { style: { color: 'var(--dim)', marginTop: '3px', fontSize: '11.5px' } }, meta.markings),
  );

  host.append(spec, el('div', { style: { fontSize: '10.5px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--gold)', margin: '6px 0 4px' } }, 'League Venues (' + lg.clubs.length + ')'));

  for (const c of lg.clubs) {
    host.append(el('div', { class: 'item', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '7px 2px' } },
      el('div', { style: { minWidth: '0' } },
        el('div', { style: { fontWeight: '600', fontSize: '13px' } }, c.ground),
        el('div', { class: 'm' }, c.name + ' · ' + c.state + ' · Cap. ' + (c.capacity || 8500).toLocaleString('en-US')),
      ),
      el('button', {
        type: 'button', class: 'btn small',
        onclick: () => { _state.clubKey = c.key; _state.playerIdx = 0; _state.sub = 'rosters'; rerender(); },
      }, 'Roster'),
    ));
  }
}

export function multiLeagueView(G, container, onPongReady) {
  const render = () => {
    const scrollHost = container.closest?.('.body') || container;
    const prevScroll = scrollHost ? scrollHost.scrollTop : 0;
    container.replaceChildren();

    const sportBar = el('div', { class: 'seg', role: 'tablist', 'aria-label': 'Sports leagues', style: { margin: '0 0 8px', gap: '5px' } },
      ...SPORT_TABS.map(([id, label]) => pillBtn(label, _state.sport === id, () => {
        _state.sport = id;
        _state.clubKey = null;
        _state.playerIdx = 0;
        render();
      }, { 'data-sport-tab': id, role: 'tab', 'aria-selected': String(_state.sport === id) }))
    );
    container.append(sportBar);

    if (_state.sport === 'pong') {
      const pongHost = el('div');
      container.append(pongHost);
      const drawPong = (m) => { pongHost.innerHTML = ''; m.leagueView(G, pongHost, () => drawPong(m)); };
      if (_pongMod) {
        drawPong(_pongMod);
        onPongReady?.(() => drawPong(_pongMod));
      } else {
        import('../game/pong.js').then((m) => {
          _pongMod = m;
          if (pongHost.isConnected && _state.sport === 'pong') {
            drawPong(m);
            onPongReady?.(() => { if (_state.sport === 'pong' && pongHost.isConnected) drawPong(m); });
          }
        });
      }
      return;
    }

    const meta = LEAGUE_META[_state.sport];
    const hdr = el('div', {
      style: {
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '6px 10px', marginBottom: '8px', borderRadius: '8px',
        background: 'rgba(201,164,92,.1)', border: '1px solid rgba(201,164,92,.3)', fontSize: '12px',
      },
    },
      el('div', null,
        el('div', { style: { fontWeight: '700', color: 'var(--gold2)' } }, meta.name + ' (' + meta.short + ')'),
        el('div', { style: { fontSize: '11px', color: 'var(--dim)' } }, 'Real Citizen Rosters · Club Jerseys · Regulation Fields'),
      ),
      el('button', { type: 'button', class: 'btn small', onclick: () => import('./ownerdesk.js').then((m) => m.ownerDesk(G, 'ledger')) }, 'Owner’s Desk'),
    );

    const subBar = el('div', { class: 'seg', style: { margin: '0 0 8px', gap: '5px' } },
      ...SUB_TABS.map(([id, label]) => pillBtn(label, _state.sub === id, () => { _state.sub = id; render(); }, { 'data-sub-tab': id }))
    );

    const spHead = computeSportsHeadline(G, _state.sport);
    const wireBar = el('div', { 'data-sports-headline': _state.sport, style: { padding: '6px 9px', borderRadius: '8px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.1)', marginBottom: '8px', fontSize: '11.5px' } },
      el('div', { style: { fontWeight: '600', color: '#f2e8cf' } }, spHead.headline),
      el('div', { style: { fontSize: '10.5px', color: 'var(--dim)', marginTop: '2px' } }, spHead.sub),
    );
    const body = el('div');
    container.append(hdr, wireBar, subBar, body);

    if (_state.sub === 'rosters') renderRosters(G, body, _state.sport, render);
    else if (_state.sub === 'scores') renderScores(G, body, _state.sport, render);
    else if (_state.sub === 'leaders') renderLeaders(G, body, _state.sport, render);
    else if (_state.sub === 'fields') renderFields(G, body, _state.sport, render);
    else renderStandings(G, body, _state.sport, render);

    if (scrollHost) scrollHost.scrollTop = prevScroll;
  };

  render();
  return { getSport: () => _state.sport, rerender: render };
}
