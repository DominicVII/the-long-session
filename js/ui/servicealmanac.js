// The Service Almanac: branch histories, a ribbon dictionary, and hands-on
// qualifications. Awards go through the same saved service record as field and
// watch decorations, so they appear in the player's rack and uniform together.
import { el } from '../util.js';
import { RIBBONS, sortRack, bar } from '../game/ribbons.js';
import * as M from '../game/military.js';

const BRANCHES = {
  army: {
    title: 'Army', short: 'The land service',
    history: 'The Army grew around the Military College and the forts on the frontier. Its officers learn command, maps, movement, supply, and the care of soldiers in the field. A watch at the College is part of the same service that takes the field when the Republic calls.',
    tradition: ['Military College', 'Fort Steadfast', 'Field command and frontier service'],
  },
  navy: {
    title: 'Navy', short: 'The sea service',
    history: 'The Navy keeps the river mouth, harbor, and sea lanes. Midshipmen learn seamanship and marine engineering in the Naval Academy Academic Hall, then put that learning to work on patrol, harbor defense, and the summer cruise.',
    tradition: ['Naval Academy', 'The Admiralty and the fleet', 'Seamanship, gunnery, and harbor defense'],
  },
  air: {
    title: 'Air Service', short: 'The air arm',
    history: 'The Air Service is the Republic’s youngest branch. Its cadets train in navigation, observation, and flight, carrying the same standards of service into the air that the older branches keep on land and water.',
    tradition: ['Air Service Academy', 'Navigation and observation', 'Solo flight and survey work'],
  },
};
const text = (t) => el('p', { style: { lineHeight: '1.5', margin: '5px 0 10px', opacity: 0.85 } }, t);
const label = (t) => el('div', { style: { margin: '14px 0 6px', fontSize: '11px', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.62 } }, t);
const card = (children) => el('div', { style: { padding: '9px 0', borderTop: '1px solid rgba(255,255,255,.12)' } }, ...children);

function progressFor(k, p) {
  const tr = p?.tr || {};
  if (k === 'col_maps' || k === 'col_nav') return `Field Navigation best: ${tr.armyMapBest || 0}/4; qualify with 3/4.`;
  if (k === 'nav_seaman') return `Practical Seamanship: best ${tr.navSeaBest || 0}/4; qualify with 3/4. Once per day.`;
  if (k === 'range_sharp') return `Qualifying range: best ${tr.rangeBest || 0}/100; target 70.`;
  if (k === 'range_expert') return `Qualifying range: best ${tr.rangeBest || 0}/100; target 85.`;
  if (k === 'insp_dress') return `Faultless inspections: ${tr.inspN || 0}/3.`;
  if (k === 'insp_honor') return `Faultless inspections: ${tr.inspN || 0}/10.`;
  if (k === 'pt_test') return `Fitness passes: ${tr.ptN || 0}/2 at 200 points or better.`;
  if (k === 'pt_excel') return `Fitness test target: 270/300; best ${tr.ptBest || 0}/300.`;
  return RIBBONS[k].why + '.';
}

const QUESTIONS = [
  { q: 'A vessel shows a red sidelight on your starboard bow. In the ordinary crossing situation, which vessel gives way?', a: ['Your vessel gives way', 'The other vessel gives way', 'Both maintain course and speed'], ok: 0, why: 'A vessel with the other on her starboard side gives way.' },
  { q: 'You are overtaking a vessel from astern. Who must keep clear until well past and clear?', a: ['The vessel being overtaken', 'Your vessel, the overtaking vessel', 'Neither vessel'], ok: 1, why: 'The overtaking vessel keeps clear.' },
  { q: 'A person falls overboard close aboard. What is the first safe response?', a: ['Sound the alarm, throw flotation, keep the person in sight', 'Continue the planned course until the next waypoint', 'Send one sailor below to write the report'], ok: 0, why: 'Raise the alarm, get flotation into the water, and keep a lookout on the casualty.' },
  { q: 'In restricted visibility, what is the sound signal for a power-driven vessel making way?', a: ['One prolonged blast at intervals of not more than two minutes', 'Three short blasts every ten minutes', 'No signal unless another vessel is visible'], ok: 0, why: 'A power-driven vessel making way sounds one prolonged blast at intervals of not more than two minutes.' },
];
const MAP_QUESTIONS = [
  { q: 'Your map scale is 1:50,000. Two centimetres on the map represent how far on the ground?', a: ['1 kilometre', '100 metres', '5 kilometres'], ok: 0, why: 'At 1:50,000, two centimetres represent one kilometre.' },
  { q: 'Your bearing is 270 degrees. Which direction do you travel?', a: ['West', 'East', 'South'], ok: 0, why: 'Bearings are clockwise from north; 270 degrees is west.' },
  { q: 'Contour lines crowd close together on the map. What does that mean on the ground?', a: ['Steep ground', 'A broad flat plain', 'A river ford'], ok: 0, why: 'Close contour lines mark a steep slope.' },
  { q: 'Before you take a grid reference, what do you do with the map?', a: ['Orient it to north using the compass', 'Turn it until the route points up the page', 'Fold away the north arrow'], ok: 0, why: 'Orient the map to north before reading a bearing or grid.' },
];

function qualification(G, branch, rerender) {
  let p = M.militaryOf(G).you;
  if (!p || p.svc !== branch) { G.ui.toast(`Join the ${BRANCHES[branch].title} before sitting this qualification.`, 4200); return; }
  const day = G.career.s.day || 1;
  const navy = branch === 'navy', tag = navy ? 'navseaman' : 'armyMap', questions = navy ? QUESTIONS : MAP_QUESTIONS;
  if (p.tr?.['last_' + tag] === day) { G.ui.toast('You have already sat this qualification today. Come back tomorrow.', 3800); return; }
  G.ui.sheet((doc, done) => {
    let i = 0, score = 0, ended = false;
    const finish = () => {
      if (ended) return; ended = true;
      p.tr ||= {}; p.tr['last_' + tag] = day;
      const progress = navy ? 'navSeaBest' : 'armyMapBest'; p.tr[progress] = Math.max(p.tr[progress] || 0, score);
      const passed = score >= 3, awards = navy ? ['nav_seaman'] : ['col_maps', 'col_nav'];
      const got = passed ? awards.filter((k) => M.awardRibbon(G, k, `Passed ${navy ? 'Practical Seamanship' : 'Field Navigation'}, ${score} of 4, Day ${day}`, day)) : [];
      G.career.log?.(`${navy ? 'Practical Seamanship' : 'Field Navigation'}: ${score} of 4${got.length ? '; awarded ' + got.map((k) => RIBBONS[k].t).join(' and ') : passed ? '; qualification already on the record' : '; not yet qualified'}.`, 'town');
      const awardText = passed ? (got.length ? `Awarded: ${got.map((k) => RIBBONS[k].t).join(' and ')}. They are now on your service record and uniform.` : 'The qualification ribbons are already on your record.') : 'Come back tomorrow and try the qualification again.';
      const result = card([el('h3', null, passed ? 'Qualified' : 'Not yet qualified'), text(`${score} of 4 correct. ${awardText}`), el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => { done(); rerender(); } }, 'Return to the Almanac'))]);
      doc.replaceChildren(el('div', { class: 'kick' }, (navy ? 'Naval Academy · Practical Seamanship' : 'Military College · Field Navigation')), result);
    };
    const draw = () => {
      const x = questions[i];
      const compass = el('div', { style: { width: '78px', height: '78px', margin: '6px auto', border: '1px solid rgba(212,175,55,.65)', borderRadius: '50%', display: 'grid', placeItems: 'center', font: '700 17px Georgia,serif', color: 'var(--gold)' } }, 'N ↑');
      const choices = el('div', { class: 'acts', style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } });
      x.a.forEach((a, j) => choices.append(el('button', { class: 'btn', onclick: () => { if (ended) return; if (j === x.ok) score++; i++; if (i >= QUESTIONS.length) finish(); else draw(); } }, a)));
      doc.replaceChildren(el('div', { class: 'kick' }, navy ? 'Naval Academy · Practical Seamanship' : 'Military College · Field Navigation'), el('h2', null, `Problem ${i + 1} of ${questions.length}`), compass, text(x.q), choices, text(`Qualification goal: 3 correct of 4. Current score: ${score}.`));
    };
    draw();
  }, { closable: true });
}

export function serviceAlmanacView(G, host, rerender = () => {}) {
  const state = G.career.s.serviceAlmanac ||= { branch: 'army', section: 'history' };
  const st = M.militaryOf(G), p = st.you;
  const tabs = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '5px', margin: '5px 0 12px' } });
  for (const k of Object.keys(BRANCHES)) tabs.append(el('button', { class: 'btn' + (state.branch === k ? ' primary' : ''), onclick: () => { state.branch = k; rerender(); } }, BRANCHES[k].title));
  const section = el('div', { style: { display: 'flex', gap: '5px', marginBottom: '10px' } });
  for (const [k, title] of [['history', 'Branch history'], ['ribbons', 'Ribbon dictionary']]) section.append(el('button', { class: 'btn' + (state.section === k ? ' primary' : ''), onclick: () => { state.section = k; rerender(); } }, title));
  host.append(el('div', { class: 'kick' }, 'Service Almanac'), tabs, section);
  const branch = BRANCHES[state.branch];
  if (state.section === 'history') {
    host.append(el('h2', null, branch.title), text(branch.history), label('Institutions and traditions'));
    for (const item of branch.tradition) host.append(card([el('b', null, item)]));
    if (state.branch === 'navy' || state.branch === 'army') {
      const navy = state.branch === 'navy', title = navy ? 'Practical Seamanship' : 'Field Navigation', goal = navy ? 'Score at least three of four to earn the Seamanship ribbon.' : 'Score at least three of four to earn Map and Compass and Navigation.';
      host.append(label('Qualification task'), card([el('b', null, title), text(goal), el('button', { class: 'btn primary', onclick: () => qualification(G, state.branch, rerender) }, p?.svc === state.branch ? 'Sit the qualification' : `${BRANCHES[state.branch].title} service required`)]));
    }
    host.append(label('Current service'), text(p ? `${M.rankOf(p)} ${p.n} · ${branch.title} · ${p.watches || 0} watches stood · ${p.clean || 0} clean.` : 'No service record is active. Visit the Military College or Naval Academy Quarterdeck to enlist or take a commission.'));
    return;
  }
  host.append(el('h2', null, branch.title + ' ribbons'), text('Each ribbon has its own recorded requirement. Earned ribbons are saved to your service record and worn on your service uniform.'));
  const keys = Object.keys(RIBBONS).filter((k) => RIBBONS[k].svc === state.branch || RIBBONS[k].svc === 'all');
  const earned = new Set((p?.ribbons || []).map((r) => r.k));
  const ordered = [...sortRack(keys), ...keys.filter((k) => !sortRack(keys).includes(k))];
  for (const k of ordered) {
    const r = RIBBONS[k], won = earned.has(k);
    host.append(card([el('div', { style: { display: 'flex', alignItems: 'center', gap: '9px' } }, bar(k, 17), el('div', {}, el('b', null, r.t), el('div', { style: { fontSize: '12px', opacity: 0.7 } }, won ? 'AWARDED' : 'NOT YET AWARDED'))), text(progressFor(k, p))]));
  }
}
