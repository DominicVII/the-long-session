// The Service app: one place on the phone for a life in uniform.
// - Record: your service record, ribbons and terms (the same page as the Service Record app)
// - Trials: the dress inspection, the range and the fitness test, when each is next held, sat from wherever you are
// - Uniform: put on the uniform you have earned, or go back to your own clothes
// - Watch: the watch bill, the log and your post (Service & Watch)
// - Graduates: where the academies' graduates went after their first posting, and why each chose it
// - Registrar: the academies' rolls
import { el } from '../util.js';
import { serviceRecordView } from './servicerecord.js';
import { UNITS } from '../game/commands.js';

// what the tabs draw from starts loading with the phone, so a tab opens at once the first time
const warm = () => { for (const f of [() => import('../game/military.js'), () => import('../game/academyservice.js'), () => import('./militaryui.js'), () => import('../world/commandpost.js'), () => import('../game/academylife.js'), () => import('./servicetrials.js')]) f().catch(() => { }); };
setTimeout(warm, 4000);
const TABS = [['record', 'Record'], ['trials', 'Trials'], ['uniform', 'Uniform'], ['watch', 'Watch'], ['grads', 'Graduates'], ['reg', 'Registrar']];
const small = (t) => el('div', { style: { fontSize: '12.5px', opacity: 0.78, margin: '2px 0 8px' } }, t);
const btn = (t, on, dis = false) => { const b = el('button', { class: 'btn', style: { margin: '3px 6px 3px 0' } }, t); b.disabled = dis; b.onclick = on; return b; };

export function serviceAppView(G, b, rerender) {
  const S = (G.career.s.svcApp ||= { tab: 'record' });
  const bar = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '10px' } });
  for (const [k, t] of TABS) { const x = el('button', { class: 'btn' + (S.tab === k ? ' primary' : ''), style: { padding: '4px 10px' } }, t); x.onclick = () => { S.tab = k; rerender(); }; bar.append(x); }
  const body = el('div');
  b.append(el('h3', null, 'Service'), bar, body);
  const fail = (e) => { console.warn('service app', e); body.append(small('This page could not be opened just now.')); };
  try {
    if (S.tab === 'record') return serviceRecordView(G, body);
    if (S.tab === 'watch') { const h = el('div', { 'data-military-host': '1' }); body.append(h); return import('./militaryui.js').then((m) => m.mountService(G, h)).catch(fail); }
    if (S.tab === 'reg') return import('../game/academylife.js').then((m) => m.registrarView(G, body, rerender)).catch(fail);
    if (S.tab === 'trials') return import('../game/military.js').then((M) => trialsTab(G, body, M, rerender)).catch(fail);
    if (S.tab === 'uniform') return Promise.all([import('../game/military.js'), import('../world/commandpost.js')]).then(([M, CP]) => uniformTab(G, body, M, CP, rerender)).catch(fail);
    if (S.tab === 'grads') return import('../game/academyservice.js').then((A) => gradsTab(G, body, A)).catch(fail);
  } catch (e) { fail(e); }
}

function trialsTab(G, body, M, rerender) {
  const st = M.militaryOf(G), p = st.you, day = G.career.s.day || 1;
  const svc = p?.svc || G.career.s.service?.branch || 'navy';
  body.append(small(p ? `On the books: ${M.rankOf ? M.rankOf(p) : (p.track === 'off' ? 'officer' : 'enlisted')}, ${svc}. Each trial is held on its own day; sit it once that day, and its ribbon is yours when you pass.` : 'You are not on the books. The head of state is entered at the rank already held; anyone else enlists or takes a commission at a recruiting office first.'));
  for (const [k, T] of Object.entries(M.TRIALS)) {
    const last = p?.tr?.['last_' + k], sat = last === day;
    const box = el('div', { style: { padding: '8px 0', borderTop: '1px solid rgba(255,255,255,0.12)' } });
    box.append(el('div', { style: { fontWeight: 600 } }, T.t[0].toUpperCase() + T.t.slice(1)), small(`Held every ${T.every} days for the service. Pass: ${T.pass}.` + (last ? ` Last sat on day ${last}.` : '')));
    box.append(btn(sat ? 'Sat today' : 'Sit it now', async () => {
      const m = await import('./servicetrials.js');
      const r = await m.sitTrial(G, k, svc); if (typeof r === 'string') G.ui.toast?.(r);
      rerender();
    }, sat));
    body.append(box);
  }
  const rk = (p?.ribbons || []).length + (st.kept || []).length;
  body.append(small(rk ? `${rk} ribbon${rk === 1 ? '' : 's'} on your record. Only ribbons you have earned are worn.` : 'No ribbons yet: every one is earned.'));
}

function uniformTab(G, body, M, CP, rerender) {
  const st = M.militaryOf(G), p = st.you, on = !!st.civ;
  if (!p) {
    const sv = G.career.s.service;
    body.append(small(sv?.veteran ? `Your record shows ${sv.officer ? 'an officer' : 'service'} in the ${sv.branch === 'navy' ? 'Navy' : 'Army'}. Your wardrobe keeps that uniform; the Trials tab enters you on the books so your ribbons are kept.` : 'Only those who have served wear the uniform. Enlist or take a commission first.'));
    return;
  }
  body.append(small(on ? 'You are in uniform, with the ribbons you earned and the rank you hold. Your own clothes are kept for you.' : 'You are in your own clothes. Putting on the uniform keeps them, and changing back restores them exactly.'));
  body.append(btn(on ? 'Change into your own clothes' : 'Put on the uniform', () => { CP.wear(G, !on); rerender(); }));
}

function gradsTab(G, body, A) {
  const vets = A.serviceOf(G).students.filter((x) => x.status === 'veteran');
  body.append(small('Back from their first posting, every graduate weighs what to do with their life: the service, Congress, civil life or teaching. Each choice is their own, for their own reasons, and they look again as the years go by.'));
  if (!vets.length) { body.append(small('No graduates have come home yet. The first are posted 60 days after the academies open their rolls.')); return; }
  try {
    body.append(el('div', { style: { fontWeight: 600, marginTop: '8px' } }, 'Teaching posts, won on merit'), small('Every school has so many lecturers\u2019 and assistants\u2019 posts. A graduate who wants to teach competes for them against whoever holds them; the weaker holder loses the post and goes another way. Assistants try each year for a lecturer\u2019s post anywhere.'));
    for (const sc of A.teachingPosts(G)) {
      const nm = (L) => L.map((x) => x.name).join(', ') || '\u2014';
      body.append(el('div', { style: { fontSize: '12.5px', padding: '4px 0', borderTop: '1px solid rgba(255,255,255,0.08)' } }, el('b', null, sc.name), el('div', null, `Lecturers ${sc.lect.length}/${sc.posts.instructor}: ${nm(sc.lect)}`), el('div', null, `Assistants ${sc.ta.length}/${sc.posts.ta}: ${nm(sc.ta)}`)));
    }
  } catch (e) { console.warn('teaching posts', e); }
  const by = {}; for (const v of vets) (by[v.path?.k || 'none'] ||= []).push(v);
  for (const [k, list] of Object.entries(by)) {
    body.append(el('div', { style: { fontWeight: 600, marginTop: '10px' } }, (A.PATHS[k]?.t || 'Still deciding') + ' \u00b7 ' + list.length));
    for (const v of list.slice(0, 24)) {
      const P = v.path, rib = (v.ribbons || []).map((r) => A.ribbonName(r.id)).join(', ');
      body.append(el('div', { style: { padding: '5px 0', borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: '13px' } },
        el('div', null, `${v.rank || ''} ${v.name}`.trim() + ` \u00b7 ${v.acad === 'naval' ? 'Naval Academy' : 'Military College'}`),
        P ? small(`${P.where}. Why: ${P.why}. In ${(P.k === 'career' || ((P.k === 'instructor' || P.k === 'ta') && P.mil !== false)) ? 'uniform' : 'their own clothes, uniform for the occasions'}.` + (UNITS[v.unit?.k]?.tab ? ' Wears the ' + UNITS[v.unit.k].tab[0] + ' tab (' + v.unit.why + ').' : '') + (rib ? ' Ribbons: ' + rib + '.' : '')) : small('Weighing it.')));
    }
  }
}
