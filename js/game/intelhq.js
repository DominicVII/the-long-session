// The Bureau of State Intelligence at work: its desks open the intel service (agents, postings, operations, reports),
// and its Director and duty officers are named citizens of the world.
import { bureauStaff } from '../world/intelhq.js';

function sheet(G, title, sub, body) {
  return G.ui.sheet((doc, done) => {
    const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
    doc.append(el('div', 'kick', 'The Bureau of State Intelligence'), el('h2', null, title), el('p', 'note', sub));
    body(doc, done, el);
  });
}

async function openOps(G) {
  await sheet(G, 'The operations desk', 'Agents in the field, their postings, the operations under way and the latest reports.', (doc, done, el) => {
    const box = el('div'); doc.append(box);
    const draw = () => { box.textContent = ''; import('../ui/intelapp.js').then((m) => m.intelView(G, box, draw)).catch((e) => console.warn('intel ops', e)); };
    draw();
    const b = el('button', 'btn', 'Leave the desk'); b.type = 'button'; b.style.marginTop = '12px'; b.onclick = () => done(null); doc.append(b);
  });
}

async function director(G) {
  const S = bureauStaff(G), d = S.director, I = G.intel?.of?.();
  const posted = (I?.agents || []).filter((a) => a.state === 'posted').length;
  const line = d ? d.name + ', Director of the Bureau. ' + (posted ? posted + (posted > 1 ? ' officers are' : ' officer is') + ' posted abroad; the reports reach the operations desk each morning.' : 'No officer is posted abroad yet. Recruit and post them from the operations desk.') : 'The Director is out.';
  const i = await G.ui.say({ name: d?.name || 'The Director', role: 'Director, Bureau of State Intelligence', line, choices: [{ t: 'The operations desk' }, { t: 'Thank you, Director' }] });
  G.ui.endTalk?.();
  if (i === 0) await openOps(G);
}

async function reception(G) {
  const S = bureauStaff(G), r = S.duty[2];
  await G.ui.say({ name: r?.name || 'Reception', role: 'Reception, Bureau of State Intelligence', line: 'Visitors sign in here. The operations floor is through the doors ahead; the Director\u2019s office is at the back on the left.', choices: [{ t: 'Thank you' }] });
  G.ui.endTalk?.();
}

export function initIntelHQ(G) {
  const D = G.director; if (!D || D._iaHook) return; D._iaHook = 1;
  const prev = D.use.bind(D);
  D.use = async (sp) => {
    if (sp?.kind === 'ia:ops') return openOps(G);
    if (sp?.kind === 'ia:director') return director(G);
    if (sp?.kind === 'ia:reception') return reception(G);
    return prev(sp);
  };
}
