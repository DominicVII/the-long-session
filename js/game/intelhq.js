// The Bureau of State Intelligence at work: its desks open the intel service (agents, postings, operations, reports),
// and its Director and duty officers are named citizens of the world.
import { bureauStaff, HQ } from '../world/intelhq.js';
import { randomLook } from '../actors/rig.js';

function clearPosts(G) {
  for (const n of (G._intelHQPeople || []).splice(0)) {
    try { G.cast.remove(n); } catch (e) { console.warn('intel hq staff cleanup', e); }
  }
  G._intelHQKey = '';
}

function postSchedule(G, S, hour, weekend) {
  const posts = [];
  const officer = hour >= 7 && hour < 19 ? S.duty[0] : S.duty[1];
  if (officer) posts.push({
    person: officer, key: hour >= 7 && hour < 19 ? 'day-ops' : 'night-ops',
    title: officer.bureauTitle, x: 456, z: -157.1, yaw: Math.PI,
    doing: hour >= 7 && hour < 19 ? 'reviewing the day watch and field reports' : 'keeping the overnight watch',
  });
  if (!weekend && hour >= 8 && hour < 17) {
    if (S.director) posts.push({ person: S.director, key: 'director', title: S.director.bureauTitle, x: 437, z: -163.4, yaw: Math.PI, doing: 'reviewing the morning intelligence brief' });
    if (S.duty[2]) posts.push({ person: S.duty[2], key: 'reception', title: S.duty[2].bureauTitle, x: 435, z: -145.7, yaw: Math.PI, doing: 'receiving visitors and keeping the registry' });
    if (hour >= 9 && S.duty[3]) posts.push({ person: S.duty[3], key: 'analyst', title: S.duty[3].bureauTitle, x: 453.4, z: -152.1, yaw: Math.PI, doing: 'comparing field reports with the open-source record' });
  }
  return posts;
}

function syncPosts(G) {
  const p = G.player?.body?.pos, site = G.city?.intelHQ || HQ;
  if (!G.cast?.spawn || !p || G.running === false) { if (G._intelHQPeople?.length) clearPosts(G); return; }
  const near = p.x > site.x0 - 55 && p.x < site.x1 + 55 && p.z > site.z0 - 55 && p.z < site.z1 + 55;
  if (!near) { if (G._intelHQPeople?.length) clearPosts(G); return; }
  const minute = G.clock?.minute ?? 8 * 60, hour = ((minute % 1440) + 1440) % 1440 / 60;
  const day = G.career?.s?.day ?? 0, weekend = !!G.career?.s?.weekend;
  const posts = postSchedule(G, bureauStaff(G), hour, weekend);
  const key = day + '|' + Math.floor(hour) + '|' + posts.map((x) => x.key + ':' + (x.person.id || x.person.name)).join(',');
  if (G._intelHQKey === key) return;
  clearPosts(G);
  G._intelHQKey = key;
  G._intelHQPeople ||= [];
  for (const post of posts) {
    const c = post.person, id = c.id || c.name, seed = c.seed || c.id || c.name;
    let n;
    try {
      n = G.cast.spawn({
        id: 'ia:hq:' + id, name: c.name, title: post.title, role: 'public', seed,
        look: Array.isArray(c.look) ? c.look.slice() : randomLook(seed, { fem: !!c.fem }),
        party: c.party || 'IND', x: post.x, y: 0.05, z: post.z, yaw: post.yaw,
      });
    } catch (e) { console.warn('intel hq staff', e); continue; }
    if (!n) continue;
    n.dressLock = true; n.keepDoing = true; n.doing = post.doing; n.call = post.title;
    n.script = { type: 'spot', key: 'ia:hq:' + post.key + ':' + day + ':' + Math.floor(hour), x: post.x, y: n.pos.y, z: post.z, yaw: post.yaw };
    G._intelHQPeople.push(n);
  }
}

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
  if (!G._intelHQTicker) {
    G._intelHQTicker = 1;
    let elapsed = 0;
    (G.tickers ||= []).push((dt) => {
      elapsed += dt || 0;
      if (elapsed < 2) return;
      elapsed = 0;
      try { syncPosts(G); } catch (e) { if (!G._intelHQWarn) { G._intelHQWarn = 1; console.warn('intel hq staff', e); } }
    });
  }
  const D = G.director;
  if (!D || D._iaHook) return;
  D._iaHook = 1;
  const prev = D.use.bind(D);
  D.use = async (sp) => {
    if (sp?.kind === 'ia:ops') return openOps(G);
    if (sp?.kind === 'ia:director') return director(G);
    if (sp?.kind === 'ia:reception') return reception(G);
    return prev(sp);
  };
}
