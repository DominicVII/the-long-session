// JAP-60: life in the academy showcase wings: press briefings at the academy podiums, the Ribbon Registry in both
// academy libraries, the interactive marksmanship ranges, the formal Academy Uniform Code, grounded running for
// cadets and midshipmen, and students in the tiered lecture halls.
import * as THREE from 'three';
import { rng, hashStr, clamp } from '../util.js';
import { serviceOf, rosterOf, ribbonName, ribbonCol } from './academyservice.js';
import { uniformLook } from './academies.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nationOf = (G) => G.seed?.nation?.name || 'The Republic';

// ------------------------------------------------------------------ Ribbon Registry
// JAP-60 standing rule: every ribbon shown comes only from a recorded event in this save's history.
const WAR_RIBBONS = new Set(['campaign', 'combat', 'valor']);
function warsRecorded(G) {
  const s = G.career.s, out = [];
  try { for (const w of s.geo?.war || []) if (w.a === 'us' || w.b === 'us') out.push(w); } catch (e) { /* */ }
  try { const rw = s.realtimewar || s.rtwar; if (rw) for (const b of rw.battles || rw.wars || []) out.push(b); } catch (e) { /* */ }
  return out;
}
function verifiedRibbons(G, st, A, wars) {
  const out = [];
  for (const rb of st.ribbons || []) {
    const id = typeof rb === 'string' ? rb : rb.id || rb.k; if (!id) continue;
    const day = typeof rb === 'object' ? rb.day : null;
    if (WAR_RIBBONS.has(id)) {
      const dep = (st.deployments || []).find((d) => d.foe);
      if (!wars.length || !dep) continue;
      out.push({ id, day, why: (typeof rb === 'object' && rb.why) || 'Served in ' + dep.mission });
    } else if (id === 'deploy') {
      if (!(st.deployments || []).length) continue;
      out.push({ id, day, why: (typeof rb === 'object' && rb.why) || 'Deployment recorded on the roll' });
    } else {
      const rec = (A.comps || []).find((c) => c.ev === id && c.acad === st.acad && ((c.top || []).some((t) => t.id === st.id) || c.winner === st.id) && (day == null || c.day === day));
      if (!rec && !(st.comps || []).some((c) => c.ev === id && c.place === 1)) continue;
      out.push({ id, day, why: (typeof rb === 'object' && rb.why) || 'Won the recorded competition' });
    }
  }
  return out;
}
function registryRows(G) {
  const rows = [], A = serviceOf(G), wars = warsRecorded(G);
  for (const st of A.students.concat(A.veterans || [])) {
    const acad = st.acad; if (acad !== 'college' && acad !== 'naval') continue;
    const ribs = verifiedRibbons(G, st, A, wars);
    const rec = [];
    if (st.commissioned != null) rec.push('Commissioned ' + (st.rank || 'officer') + ' on day ' + st.commissioned);
    for (const d of st.deployments || []) rec.push('Deployed to ' + d.mission + ' (day ' + d.day + ')');
    rows.push({ name: st.name, unit: acad === 'naval' ? 'Naval Academy \u00b7 Midshipmen' : 'Military College \u00b7 Cadet Corps', branch: st.branch || (acad === 'naval' ? 'Navy' : 'Army'), year: st.year, ribbons: ribs, record: rec, status: st.status, officer: !!st.commissioned });
  }
  const s = G.career.s;
  for (const which of ['college', 'naval']) { const m = s.marksman?.[which]; if (m && G.seed?.you?.name) rows.unshift({ name: G.seed.you.name, unit: which === 'naval' ? 'Naval Academy \u00b7 Marksmanship Range' : 'Military College \u00b7 Marksmanship Range', branch: 'Range', ribbons: [], record: ['Marksmanship range score ' + m.score + ' (' + m.qual + '), day ' + m.day], status: 'you' }); }
  for (const a of s.appointed || []) rows.push({ name: a.name || (G.seed.people || []).find((p) => p.id === a.id)?.name || 'Appointee', unit: 'Appointed by the Sovereign', branch: 'Commission', ribbons: [], record: ['Confirmed as ' + a.role + (a.day != null ? ', day ' + a.day : '')], status: 'appointed', officer: true });
  return { rows, wars: wars.length };
}
async function registrySheet(G, which) {
  const RR = registryRows(G), all = RR.rows;
  const types = [...new Set(all.flatMap((r) => r.ribbons.map((b) => b.id)))].sort((a, b) => ribbonName(a).localeCompare(ribbonName(b)));
  await G.ui.sheet((doc, done) => {
    doc.innerHTML = '<div class="kick">' + esc(which === 'naval' ? 'The Naval Academy Library' : 'The Military College Library') + '</div><h2>The Ribbon Registry</h2><p>Every ribbon and award on the rolls, by name, unit or ribbon.</p>';
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:8px 0';
    const q = document.createElement('input'); q.type = 'search'; q.placeholder = 'Search by citizen name'; q.style.cssText = 'flex:1;min-width:160px;padding:6px';
    const unit = document.createElement('select'); unit.innerHTML = '<option value="">All units</option>' + [...new Set(all.map((r) => r.unit))].map((u) => '<option>' + esc(u) + '</option>').join('');
    const typ = document.createElement('select'); typ.innerHTML = '<option value="">All ribbons</option>' + types.map((t) => '<option value="' + esc(t) + '">' + esc(ribbonName(t)) + '</option>').join('');
    bar.append(q, unit, typ); doc.append(bar);
    const list = document.createElement('div'); doc.append(list);
    const draw = () => {
      const nq = q.value.trim().toLowerCase();
      const rows = all.filter((r) => (!nq || r.name.toLowerCase().includes(nq)) && (!unit.value || r.unit === unit.value) && (!typ.value || r.ribbons.some((b) => b.id === typ.value)));
      list.innerHTML = '<p><b>' + rows.length + '</b> on the register</p>' + rows.slice(0, 200).map((r) => '<div style="border-bottom:1px solid rgba(0,0,0,.15);padding:6px 0"><b>' + esc(r.name) + '</b> <span style="opacity:.75">· ' + esc(r.unit) + (r.year ? ' · year ' + r.year : '') + '</span><div>' + (r.ribbons.length ? r.ribbons.map((b) => b.id).map((t) => '<span style="display:inline-block;margin:2px 4px 0 0;padding:1px 6px;border-radius:3px;color:#fff;background:#' + (ribbonCol(t) >>> 0).toString(16).padStart(6, '0') + '">' + esc(ribbonName(t)) + '</span>').join('') : '<i style="opacity:.6">No ribbons yet</i>') + '</div>' + ((r.record || []).length ? '<div style="opacity:.75;font-size:12px">' + r.record.map(esc).join(' · ') + '</div>' : '') + '</div>').join('') + (RR.wars ? '' : '<p style="opacity:.8"><i>No war involving the Republic is recorded in this history, so no campaign, combat or gallantry ribbons are shown. They are entered only when real battles occur.</i></p>');
    };
    q.oninput = unit.onchange = typ.onchange = draw; draw();
    const b = document.createElement('button'); b.className = 'btn primary'; b.textContent = 'Close the register'; b.onclick = () => done(); doc.append(b);
  }, { dark: true });
}

// ------------------------------------------------------------------ Marksmanship Range
const RANGE = { college: { x: 552, z: -175 }, naval: { x: 794, z: -189 } };
const qual = (score) => score >= 220 ? 'Expert' : score >= 180 ? 'Sharpshooter' : score >= 130 ? 'Marksman' : 'Unqualified';
async function rangeSheet(G, which) {
  const s = G.career.s; const R = (s.marksman ||= {});
  await G.ui.sheet((doc, done) => {
    doc.innerHTML = '<div class="kick">' + esc(which === 'naval' ? 'The Naval Academy' : 'The Military College') + '</div><h2>The Marksmanship Range</h2><p>Ten rounds at the 25-pace target. Click the target to fire; a steady aim groups your shots.</p>';
    const cv = document.createElement('canvas'); cv.width = 420; cv.height = 420; cv.style.cssText = 'display:block;margin:8px auto;background:#d8c9a3;border:4px solid #3a2a1a;cursor:crosshair;max-width:100%';
    doc.append(cv);
    const info = document.createElement('p'); info.style.textAlign = 'center'; doc.append(info);
    const x = cv.getContext('2d'); const shots = []; let left = 10;
    const best = R[which];
    const draw = () => {
      x.clearRect(0, 0, 420, 420);
      for (let i = 5; i >= 1; i--) { x.beginPath(); x.arc(210, 210, i * 38, 0, Math.PI * 2); x.fillStyle = i >= 4 ? '#222' : '#f2ead6'; x.fill(); x.strokeStyle = '#555'; x.stroke(); x.fillStyle = i >= 4 ? '#fff' : '#222'; x.font = '18px Georgia'; x.textAlign = 'center'; x.fillText(String(11 - i), 210, 210 - i * 38 + 22); }
      for (const sh of shots) { x.beginPath(); x.arc(sh.x, sh.y, 5, 0, Math.PI * 2); x.fillStyle = '#c8202a'; x.fill(); }
      const score = shots.reduce((a, b) => a + b.v, 0);
      info.innerHTML = 'Rounds left: <b>' + left + '</b> · Score: <b>' + score + '</b> / 100 · ' + qual(score * 2.5 | 0) + (best ? ' · Best here: ' + best.score + ' (' + best.qual + ')' : '');
    };
    cv.onclick = (e) => {
      if (left <= 0) return;
      const r = cv.getBoundingClientRect(), ax = (e.clientX - r.left) * 420 / r.width, ay = (e.clientY - r.top) * 420 / r.height;
      const wob = 14, hx = ax + (Math.random() - 0.5) * wob, hy = ay + (Math.random() - 0.5) * wob;
      const d = Math.hypot(hx - 210, hy - 210); const v = d > 190 ? 0 : clamp(10 - Math.floor(d / 38), 5, 10);
      shots.push({ x: hx, y: hy, v }); left--; draw();
      if (left === 0) { const score = shots.reduce((a, b) => a + b.v, 0) * 2.5 | 0; const qn = qual(score); if (!R[which] || score > R[which].score) R[which] = { score, qual: qn, day: s.day }; G.career.log?.('Marksmanship at the ' + (which === 'naval' ? 'Naval Academy' : 'Military College') + ' range: ' + score + ', ' + qn + '.', 'college'); }
    };
    draw();
    const again = document.createElement('button'); again.className = 'btn'; again.textContent = 'New target'; again.onclick = () => { shots.length = 0; left = 10; draw(); };
    const b = document.createElement('button'); b.className = 'btn primary'; b.textContent = 'Leave the firing line'; b.onclick = () => done(); doc.append(again, b);
  }, { dark: true });
}

// ------------------------------------------------------------------ Uniform Code
const UNIFORM_CODE = [
  ['Drill uniform', 'Field cap, drill blouse and trousers, boots laced and shined, belt buckle centred.'],
  ['Classroom / service dress', 'Service coat buttoned, tie straight, ribbons aligned over the left breast, name tag over the right.'],
  ['Full dress', 'Dress coat, white gloves, sash or sword belt, all medals and badges, for inspections, parades and ceremonies.'],
];
function uniformRecord(G, which) {
  const s = G.career.s, A = serviceOf(G);
  const roster = rosterOf(G, which);
  const rank = s.acadService?.playerRank || (s.college?.scholar ? 'Cadet' : 'Cadet');
  const years = s.college?.years || 1;
  const ribbons = [...new Set(roster.flatMap((st) => (st.ribbons || []).map((r) => typeof r === 'string' ? r : r.id)).filter(Boolean))];
  return { rank, years, ribbons, roster: roster.length };
}
async function uniformSheet(G, which) {
  const s = G.career.s, U = (s.uniformCode ||= { worn: 'service', inspections: 0, violations: 0 });
  const rec = uniformRecord(G, which);
  await G.ui.sheet((doc, done) => {
    const draw = () => {
      doc.innerHTML = '<div class="kick">' + esc(which === 'naval' ? 'Naval Academy Uniform Regulations' : 'Military College Uniform Regulations') + '</div><h2>The Academy Uniform Code</h2>' +
        UNIFORM_CODE.map(([a, b]) => '<p><b>' + a + '.</b> ' + b + '</p>').join('') +
        '<p>Worn now: <b>' + esc(U.worn) + '</b> · Inspections: ' + U.inspections + ' · Violations: ' + U.violations + '</p>' +
        '<h3>Enlisted and officer dress</h3><p><b>Enlisted</b> (cadets, midshipmen, soldiers and sailors): chevrons of rank on the sleeve, service stripes for recorded years of service, a peaked-less service cap.<br><b>Officers</b> (commissioned officers and the Sovereign commissioned appointees): shoulder boards, collar devices and a peaked cap. The two are never mixed.</p>' + '<h3>Your record on the uniform</h3><p>Rank: ' + esc(rec.rank) + ' · Service years: ' + rec.years + '<br>Ribbons earned on the roll: ' + (rec.ribbons.length ? rec.ribbons.map((r) => esc(ribbonName(r))).join(', ') : 'none yet') + '<br>Qualification badge: ' + esc(s.marksman?.[which]?.qual || 'none yet') + ' · Unit patch: ' + esc(which === 'naval' ? 'Naval Academy' : 'Military College') + '</p>';
      for (const k of ['drill', 'service', 'full dress']) { const b = document.createElement('button'); b.className = 'btn' + (U.worn === k ? ' primary' : ''); b.textContent = 'Wear ' + k; b.onclick = () => { U.worn = k; draw(); }; doc.append(b); }
      const insp = document.createElement('button'); insp.className = 'btn'; insp.textContent = 'Stand inspection'; insp.onclick = () => {
        U.inspections++; const bad = U.worn === 'drill' && Math.random() < 0.25;
        if (bad) { U.violations++; G.career.nudge?.('mood', -1); G.ui.toast('Inspection: a loose belt and dusty boots. A violation is entered.'); } else G.ui.toast('Inspection passed. The ' + U.worn + ' uniform is in order.');
        draw();
      }; doc.append(insp);
      const b = document.createElement('button'); b.className = 'btn primary'; b.textContent = 'Done'; b.onclick = () => done(); doc.append(b);
    };
    draw();
  }, { dark: true });
}

// ------------------------------------------------------------------ grounded running
// Runners moved by script had zero velocity, so the animator played a standing pose while they slid. Give them the
// velocity of their motion so the shared animator (anim.js) plays the same run cycle the player uses, feet on the ground.
function runnerPass(G, dt) {
  let runners = [];
  try { runners = G._coRunners || []; } catch (e) { runners = []; }
  for (const n of G.cast?.list || []) {
    if (!(n.college === 'cadet' || n.college === 'midshipman') || !n._scriptRun) continue;
    const p = n.pos, l = n._lastRunPos;
    if (l && dt > 0) { n.vel.x = (p.x - l.x) / dt; n.vel.z = (p.z - l.z) / dt; }
    n._lastRunPos = { x: p.x, z: p.z };
    try { const gy = G.cast.phys.groundAt(p.x, p.z, p.y + 0.4, 0); if (gy > -1e8) p.y = gy; } catch (e) { /* */ }
    if (n.rig?.root) n.rig.root.position.copy(p);
  }
}

// ------------------------------------------------------------------ lecture hall students
let HALL = [];
function hallList(G) {
  const c = G.city?.showcase || {}; const out = [];
  for (const h of Object.values(c.naval?.halls || {})) out.push({ h, acad: 'naval' });
  for (const h of Object.values(c.uni?.halls || {})) out.push({ h, acad: 'uni' });
  return out;
}
function spawnHallPeople(G) {
  if (HALL.length) return;
  const cast = G.cast; if (!cast) return;
  for (const { h, acad } of hallList(G)) {
    const seats = (h.seats || []).slice();
    const studs = acad === 'naval' ? rosterOf(G, 'naval') : [];
    seats.forEach((seat, i) => {
      if (i % 3 === 2) return;
      const seed = 61000 + (hashStr((h.R.x0) + ':' + i + ':' + acad) % 5000), fem = i % 3 === 1;
      const st = studs[i % Math.max(1, studs.length)];
      const name = st?.name || ['Ada Vermeulen', 'Jonas Bakker', 'Lotte de Vries', 'Pieter Smit', 'Maud Hendriks', 'Casper Visser'][i % 6] + '';
      try {
        const n = cast.spawn({ id: 'as:seat:' + acad + ':' + h.R.x0 + ':' + i, name, title: acad === 'naval' ? 'A midshipman of the Naval Academy' : 'A student of Esopus University', role: 'public', seed, look: acad === 'naval' ? uniformLook('naval', seed, fem, {}) : undefined, party: 'IND', x: seat.x, y: seat.foot ?? 0, z: seat.z });
        if (acad === 'naval') n.college = 'midshipman';
        const g = { type: 'seat', key: n.id, seat }; cast.summon(n, g); n.placeAt(g); n.doing = 'at a lecture';
        HALL.push(n);
      } catch (e) { /* */ }
    });
    if (acad === 'naval') spawnInstructor(G, h);
  }
}
// JAP-60: each Naval Academy lecture hall has its own named instructor, a real citizen from the seed's people,
// built with a full face, standing at the lectern on the dais facing the seated midshipmen during class hours.
const INSTR = [];
function classHours(G) { const m = ((G.clock?.minute ?? 0) % 1440 + 1440) % 1440, h = m / 60; return h >= 8 && h < 16.5; }
function spawnInstructor(G, h) {
  const L = h.lectern; if (!L || L.x == null) return;
  const pool = (G.seed?.npcs || []).filter((c) => c && c.name && c.name !== G.seed?.you?.name);
  if (!pool.length) return;
  const c = pool[(Math.abs(hashStr('instr:' + h.R.x0 + ':' + h.R.z0)) * 13 + 5) % pool.length];
  const front = h.front || 'w';
  const off = { w: [-0.75, 0], e: [0.75, 0], n: [0, -0.75], s: [0, 0.75] }[front];
  const yaw = { w: Math.PI / 2, e: -Math.PI / 2, n: 0, s: Math.PI }[front];
  const x = L.x + off[0], z = L.z + off[1], y = 0.12 + 0.3;
  const fem = Array.isArray(c.look) ? (c.look[19] === 2 || c.look[7] === 2) : false;
  const seed = 770000 + (Math.abs(hashStr(c.name)) % 20000);
  let look = uniformLook('naval', seed, fem, { cap: false });
  if (Array.isArray(c.look)) { look = c.look.slice(); const U = uniformLook('naval', seed, fem, { cap: false }); for (const k of [1, 2, 4, 5, 8, 10, 18, 22, 23]) if (U[k] !== undefined) look[k] = U[k]; }
  try {
    const n = G.cast.spawn({ id: 'as:instr:naval:' + h.R.x0 + ':' + h.R.z0, p: c, name: c.name, title: 'Instructor, the Naval Academy', role: 'public', seed, look, party: 'IND', x, y, z, yaw });
    n.college = 'instructor';
    n.script = { type: 'spot', key: n.id, x, y, z, yaw }; n.placeAt(n.script);
    n.doing = 'teaching the midshipmen at the lectern';
    n._instrHome = { x, y, z, yaw };
    INSTR.push(n); HALL.push(n);
  } catch (e) { console.warn('instructor', e); }
}
function instructorTick(G) {
  const on = classHours(G);
  for (const n of INSTR) {
    const H = n._instrHome;
    if (on) {
      if (n.state === 'gone') { n.state = 'idle'; }
      if (n.script?.key !== n.id) { n.script = { type: 'spot', key: n.id, x: H.x, y: H.y, z: H.z, yaw: H.yaw }; n.placeAt(n.script); }
      n.held = n.held && n.held.key === n.id ? n.held : null;
    }
  }
}

// ------------------------------------------------------------------ spots
async function useSpot(G, sp) {
  const k = sp.kind;
  if (k.startsWith('as:press:')) {
    const which = k.endsWith('naval') ? 'naval' : 'college';
    const pr = G.city?.showcase?.[which]?.press; if (!pr) return;
    const SC = await import('./scenes.js');
    const yaw = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[pr.back];
    await SC.presserScene(G, { venue: { lec: pr.lec, seats: pr.seats, pod: pr.pod, yaw, academy: which } });
    return;
  }
  if (k.startsWith('as:registry:')) return registrySheet(G, k.endsWith('naval') ? 'naval' : 'college');
  if (k.startsWith('as:range:')) return rangeSheet(G, k.endsWith('naval') ? 'naval' : 'college');
  if (k.startsWith('as:uniform:')) return uniformSheet(G, k.endsWith('naval') ? 'naval' : 'college');
  if (k === 'as:navalWing' || k === 'as:uni') { G.ui.toast(sp.label); return; }
}
let hooked = false;
export function initShowcase(G) {
  try {
    const spots = G.director?.spots; if (!spots) return;
    spots.push({ kind: 'as:range:college', x: RANGE.college.x, y: 1.1, z: RANGE.college.z - 7.2, r: 2.6, label: 'The Military College marksmanship range: step to the firing line' });
    spots.push({ kind: 'as:range:naval', x: RANGE.naval.x, y: 1.1, z: RANGE.naval.z - 7.6, r: 2.6, label: 'The Naval Academy marksmanship range: step to the firing line' });
    spots.push({ kind: 'as:uniform:college', x: 672.4, y: 1.1, z: -168.5, r: 1.8, label: 'The Military College Uniform Code' });
    spots.push({ kind: 'as:uniform:naval', x: 781.5, y: 1.1, z: -89.0, r: 1.8, label: 'The Naval Academy Uniform Code' });
    if (!hooked) { hooked = true; const prev = G.director.useSpot?.bind(G.director);
      // spots are dispatched by the game's own handler; wrap the director's handler if it exposes one
      if (prev) G.director.useSpot = async (sp) => { if (sp && /^as:/.test(sp.kind)) { try { await useSpot(G, sp); } catch (e) { console.warn('showcase spot', e); } return; } return prev(sp); };
    }
    import('../world/academyshowcase.js').then((m) => m.paintShowcaseNation(G.city, nationOf(G))).catch(() => {});
    import('../game/collegeoffice.js').then((m) => { G._coMod = m; }).catch(() => {});
    setTimeout(() => { try { spawnHallPeople(G); } catch (e) { console.warn('hall people', e); } }, 4000);
    (G.tickers ||= []).push((dt) => { try { runnerPass(G, dt); } catch (e) { /* */ } try { instructorTick(G); } catch (e) { /* */ } });
  } catch (e) { console.warn('showcase init', e); }
}
export const _showcaseUse = useSpot;
