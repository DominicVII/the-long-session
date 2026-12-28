// the Office of Foreign Intelligence on the phone: officers recruited from the nation's citizens, posted under cover,
// reports on every realm blurred by how deep our network there is, covert operations, counter-intelligence, the log.
// The head of state directs the service; every player can enlist in a separate personal field career.
import { intelOf, candidates, recruit, enlist, post, recall, launch, report, agentRank, nextAgentRank, agentOperations, OPS, CI, CI_COST, OFFICE, intelFmt as fmt } from '../game/intel.js';
import { geoOf, nameOf } from '../game/geopolitics.js';

const h = (tag, attrs, ...kids) => { const n = document.createElement(tag); if (attrs) for (const [k, v] of Object.entries(attrs)) { if (k === 'style' && typeof v === 'object') Object.assign(n.style, v); else if (k.startsWith('on')) n[k] = v; else n.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) n.append(c.nodeType ? c : String(c)); return n; };
const btn = (t, f, dis) => { const b = h('button', { class: 'btn small', style: { margin: '2px 4px 2px 0' } }, t); b.onclick = f; if (dis) b.disabled = true; return b; };
const P = (t, o) => h('p', { style: { fontSize: '13px', margin: '4px 0', ...(o || {}) } }, t);

function fieldService(G, b, redraw, I, realms) {
  const toast = (r) => { G.ui?.toast?.(r.ok ? 'Done.' : r.why, 3000); redraw(); };
  const a = I.player;
  b.append(h('h4', null, 'Your Bureau service'));
  if (!a) {
    b.append(P('Join as a probationary agent. Field service, successful operations and wider postings earn promotion; every rank is kept in your service record.'));
    b.append(btn('Enlist as a probationary agent', () => toast(enlist(G))));
    return;
  }
  const next = nextAgentRank(a);
  b.append(P('Rank: ' + agentRank(a) + ' \u00b7 ' + (a.xp || 0) + ' service experience \u00b7 ' + (a.successes || 0) + ' successful operations \u00b7 ' + (a.failures || 0) + ' failures'));
  if (next) b.append(P('Next: ' + next.title + ' \u00b7 ' + next.remaining + ' more experience, ' + Math.max(0, next.successes - (a.successes || 0)) + ' successful operations, ' + Math.max(0, next.realms - (a.realms?.length || 0)) + ' more realm posting(s).', { opacity: 0.85 }));
  else b.append(P('Highest Bureau service rank.', { opacity: 0.85 }));
  if (a.state === 'captured') b.append(P('Held in ' + nameOf(G, a.realm) + ' \u00b7 day ' + Math.max(1, a.detainedDays || 0) + ' of 10 in custody \u00b7 exposure ' + Math.round(a.exp * 100) + '%. Your service record and rank remain intact.', { color: '#e6a27c' }));
  else if (a.state === 'posted') {
    b.append(P('On station in ' + nameOf(G, a.realm) + ' \u00b7 ' + a.days + ' days in the field \u00b7 exposure ' + Math.round(a.exp * 100) + '% \u00b7 network ' + Math.round(I.net[a.realm] || 0) + '%.'));
    const running = I.ops.find((o) => o.cid === a.cid && !o.done);
    if (running) b.append(P('Assignment: ' + OPS[running.op].t + ' \u00b7 ' + running.left + ' days remaining.'));
    else {
      const available = agentOperations(a), sel = h('select', null, ...available.map(([k, o]) => h('option', { value: k }, o.t + ' (' + fmt(o.cost) + ', ' + o.days + ' d)')));
      b.append(sel, btn('Accept assignment', () => toast(launch(G, a.cid, sel.value))));
    }
    b.append(btn('Recall from station', () => toast(recall(G, a.cid))));
  } else if (a.state === 'home') {
    const sel = h('select', null, ...realms.map((k) => h('option', { value: k }, nameOf(G, k))));
    b.append(P('At headquarters \u00b7 tradecraft ' + Math.round(a.skill) + ' \u00b7 nerve ' + Math.round(a.nerve) + '.'));
    b.append(sel, btn('Accept field posting', () => toast(post(G, a.cid, sel.value))));
  }
  if (Array.isArray(a.history) && a.history.length) b.append(P('Service record: ' + a.history.slice(0, 4).map((e) => 'Day ' + e.d + ' \u2014 ' + e.t).join(' \u00b7 '), { opacity: 0.75 }));
}

export function intelView(G, b, redraw) {
  const I = intelOf(G), g = geoOf(G), s = G.career.s, head = !!G.isHead || s.office === 'sov';
  const realms = Object.keys(g.n || {}).filter((k) => k !== 'us');
  const toast = (r) => { G.ui?.toast?.(r.ok ? 'Done.' : r.why, 3000); redraw(); };
  b.append(h('h3', null, OFFICE));
  if (!head) {
    b.append(P('The Bureau reports to the head of state. The service track is open to every citizen; its assignments, risk and promotions are earned in the field.'));
    fieldService(G, b, redraw, I, realms);
    b.append(h('h4', null, 'Public reports'));
    for (const l of (g.news || []).filter((n) => n.k === 'intel').slice(0, 8)) b.append(P('Day ' + l.d + ': ' + l.t, { opacity: 0.85 }));
    return;
  }
  b.append(P('Treasury ' + fmt(s.money?.treasury || 0) + ' \u00b7 officers ' + I.agents.length + ' \u00b7 foreign spies caught ' + I.caught));
  const brief = I.briefings[0];
  if (brief) b.append(P('Morning intelligence brief \u00b7 Day ' + brief.day + ': ' + brief.realms + ' realm summaries, ' + brief.posted + ' officers in the field, ' + brief.captured + ' held abroad, ' + brief.caught + ' foreign networks caught.', { opacity: 0.9 }));
  fieldService(G, b, redraw, I, realms);
  // counter-intelligence
  b.append(h('div', null, h('b', null, 'Counter-intelligence: '), CI[I.ci] + ' (' + fmt(CI_COST[I.ci]) + ' a day) ',
    btn('Less', () => { I.ci = Math.max(0, I.ci - 1); redraw(); }, I.ci <= 0), btn('More', () => { I.ci = Math.min(3, I.ci + 1); redraw(); }, I.ci >= 3)));
  // our officers
  b.append(h('h4', null, 'Our officers'));
  if (!I.agents.length) b.append(P('None yet. Recruit from the candidates below.', { opacity: 0.8 }));
  for (const a of I.agents) {
    const row = h('div', { style: { borderTop: '1px solid #4444', padding: '4px 0' } },
      h('div', null, h('b', null, a.name), ' \u00b7 tradecraft ' + Math.round(a.skill) + ', nerve ' + Math.round(a.nerve) + ' \u00b7 ' + (a.state === 'posted' ? 'under cover in ' + nameOf(G, a.realm) + ' (exposure ' + Math.round(a.exp * 100) + '%)' : a.state === 'captured' ? 'held by ' + nameOf(G, a.realm) : 'at home') + ' \u00b7 ' + a.ops + ' operations'));
    if (Array.isArray(a.history) && a.history.length) row.append(P('Record: ' + a.history.slice(0, 3).map((e) => 'Day ' + e.d + ' \u2014 ' + e.t).join(' \u00b7 '), { opacity: 0.75 }));
    if (a.state === 'home') { const sel = h('select', null, ...realms.map((k) => h('option', { value: k }, nameOf(G, k)))); row.append(sel, btn('Post under cover', () => toast(post(G, a.cid, sel.value)))); }
    if (a.state === 'posted') {
      const running = I.ops.find((o) => o.cid === a.cid && !o.done);
      if (running) row.append(P('Running: ' + OPS[running.op].t + ', ' + running.left + ' days to go.', { opacity: 0.85 }));
      else { const sel = h('select', null, ...Object.entries(OPS).map(([k, o]) => h('option', { value: k }, o.t + ' (' + fmt(o.cost) + ', ' + o.days + ' d)'))); row.append(sel, btn('Launch', () => toast(launch(G, a.cid, sel.value)))); }
      row.append(btn('Recall', () => toast(recall(G, a.cid))));
    }
    b.append(row);
  }
  // candidates: named citizens
  b.append(h('h4', null, 'Candidates (training ' + fmt(400) + ')'));
  for (const c of candidates(G, 5)) b.append(h('div', null, h('b', null, c.name), ' \u00b7 ' + c.role + ', ' + c.age + ' \u00b7 tradecraft ' + Math.round(c.skill) + ', nerve ' + Math.round(c.nerve) + ' ', btn('Recruit', () => toast(recruit(G, c.cid)))));
  // reports
  b.append(h('h4', null, 'What we know'));
  for (const k of realms) {
    const r = report(G, k); if (!r) continue;
    b.append(h('div', { style: { borderTop: '1px solid #4444', padding: '4px 0', fontSize: '12.5px' } },
      h('b', null, r.name), ' \u00b7 network ' + r.q + '%',
      P((r.men != null ? 'Army about ' + r.men.toLocaleString() + ' men, strength ' + r.strength + ', readiness ' + r.readiness + '. ' : '') + (r.navy != null ? 'Navy ' + r.navy + ' squadrons; air wings ' + r.air + '. ' : '') + 'Economy ' + r.economy + ', order ' + r.order + ', science ' + r.science + (r.sab ? ', depots ' + r.sab + '% burned' : '') + '. ' + (r.wars.length ? 'At war with ' + r.wars.join(', ') + '. ' : '') + r.plans + (r.q < 30 ? ' (Figures uncertain: the network there is thin.)' : ''))));
  }
  b.append(h('h4', null, 'The log'));
  for (const l of I.log.slice(0, 12)) b.append(P('Day ' + l.d + ': ' + l.t, { opacity: 0.85 }));
}
