// The after-action review: when a battle ends, or you leave the field, a staff officer breaks it down. What happened,
// when it turned and why, what each side's commanders decided and whether it worked, what the ground did, and
// your own part in it, judged from the record of the battle itself.
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n0 = (x) => Math.round(x || 0).toLocaleString('en-US');

export function reviewOf(sim, P, ours) {
  const S = sim.side || [], nm = sim.names || ['us', 'them'], them = 1 - ours;
  const start = [0, 1].map((s) => S[s]?.start || sim.units.filter((u) => u.side === s).reduce((a, u) => a + (u.maxMen || 0), 0));
  const cas = [0, 1].map((s) => S[s]?.cas || 0), H = sim.hist || [];
  const left = [0, 1].map((s) => sim.units.filter((u) => u.side === s && u.state !== 'destroyed').reduce((a, u) => a + (u.men || 0), 0));
  const res = sim.over ? (sim.winner == null ? 'A drawn field' : sim.winner === ours ? 'Victory for ' + nm[ours] : 'Defeat: ' + nm[them] + ' hold the field') : 'The battle is still being fought';
  // turning points: where the rate of loss changed side most sharply
  const turns = []; let lastLead = null;
  for (let i = 1; i < H.length; i++) {
    const a = H[i - 1], b = H[i], dt = Math.max(1, b.s - a.s), r0 = (b.cas[ours] - a.cas[ours]) / dt, r1 = (b.cas[them] - a.cas[them]) / dt;
    const lead = r1 > r0 * 1.3 ? ours : r0 > r1 * 1.3 ? them : null;
    if (lead != null && lead !== lastLead && /commander|commanding|reserve|rout|break|flank|ridge|guns/i.test(b.m)) { turns.push({ t: b.t, m: b.m, lead }); lastLead = lead; }
  }
  const dec = H.filter((h) => /\u2019s commander:|commanding the/.test(h.m));
  const ourDec = dec.filter((h) => h.m.startsWith(nm[ours]) || h.m.includes('of ' + nm[ours] + ',')), theirDec = dec.filter((h) => h.m.startsWith(nm[them]) || h.m.includes('of ' + nm[them] + ','));
  // why: the ledger of losses, the ground, the reserve and supply
  const ex = [], lr = cas[them] / Math.max(1, cas[ours]);
  ex.push(lr > 1.2 ? nm[ours] + ' made the enemy pay ' + lr.toFixed(1) + ' men for every one of ours: the exchange decided it.' : lr < 0.83 ? nm[them] + ' traded ' + (1 / lr).toFixed(1) + ' of ours for each of theirs; we were out-fought where the lines met.' : 'Losses ran close to even, ' + n0(cas[ours]) + ' to ' + n0(cas[them]) + '; it came down to who broke first, not who shot better.');
  const ridge = [0, 1].map((s) => sim.units.filter((u) => u.side === s && u.state !== 'destroyed' && sim.terrain?.onRidge?.(u.x, u.y)).length);
  if (ridge[ours] !== ridge[them]) ex.push((ridge[ours] > ridge[them] ? nm[ours] : nm[them]) + ' ended holding more of the high ground (' + Math.max(...ridge) + ' formations to ' + Math.min(...ridge) + '); fire from the heights strikes harder and is harder to return.');
  if (sim.reservesIn) ex.push([0, 1].map((s) => nm[s] + (sim.reservesIn[s] ? ' committed its reserve' : ' never committed its reserve')).join('; ') + '.');
  if (S[ours]?.supply != null) ex.push('Supply at the end: ' + nm[ours] + ' ' + Math.round(S[ours].supply) + ', ' + nm[them] + ' ' + Math.round(S[them].supply) + (Math.abs(S[ours].supply - S[them].supply) > 20 ? '; the side shorter of ammunition could not keep up its fire.' : '.'));
  const routed = [0, 1].map((s) => sim.units.filter((u) => u.side === s && u.state === 'routing').length);
  if (routed[0] + routed[1]) ex.push('Formations in flight at the end: ' + nm[ours] + ' ' + routed[ours] + ', ' + nm[them] + ' ' + routed[them] + '.');
  // you
  let you = null;
  if (P) { const acc = P.shots ? Math.round(P.hits / P.shots * 100) : 0, by = {}; for (const k of P.kills || []) by[k] = (by[k] || 0) + 1;
    const tips = [];
    if (P.shots > 20 && acc < 8) tips.push('Most rounds went wide. Go prone or crouch, stop moving before you fire, and hold your breath (Q / LT) to steady the sights.');
    if ((P.ff || 0) > 0) tips.push(P.ff + ' of your rounds struck our own men. Wait for the red mark on the crosshair before you fire.');
    if (P.wounded) tips.push('You were hit standing in the open. Under fire, get down: prone takes a fraction of the fire standing does.');
    if (!tips.length && P.hits) tips.push('Steady work: keep using the ground and firing from cover.');
    you = { shots: P.shots, hits: P.hits, acc, by, ff: P.ff || 0, wounded: !!P.wounded, tips }; }
  return { res, start, cas, left, turns: turns.slice(0, 6), ourDec: ourDec.slice(-5), theirDec: theirDec.slice(-5), ex, you, nm, ours, them, t: sim.t };
}

export function showReview(sim, P, ours, host = document.body) {
  const R = reviewOf(sim, P, ours), nm = R.nm;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(8,10,14,.92);color:#eee;font:14px/1.45 system-ui;overflow:auto;padding:28px';
  const row = (s) => '<tr><td>' + esc(nm[s]) + '</td><td>' + n0(R.start[s]) + '</td><td>' + n0(R.cas[s]) + '</td><td>' + n0(R.left[s]) + '</td></tr>';
  const list = (a) => a.length ? '<ul>' + a.map((h) => '<li><b>' + esc(h.t) + '</b> ' + esc(h.m) + '</li>').join('') + '</ul>' : '<p style="opacity:.6">None recorded.</p>';
  box.innerHTML = '<div style="max-width:820px;margin:auto">'
    + '<div style="font:700 12px system-ui;letter-spacing:.12em;opacity:.6">AFTER-ACTION REVIEW</div>'
    + '<h2 style="margin:4px 0 2px">' + esc(R.res) + '</h2><div style="opacity:.7">' + Math.floor(R.t / 60) + ' min of fighting</div>'
    + '<h3>Losses</h3><table style="border-collapse:collapse;width:100%" cellpadding="4"><tr style="opacity:.6"><td></td><td>Engaged</td><td>Lost</td><td>Standing</td></tr>' + row(R.ours) + row(R.them) + '</table>'
    + '<h3>Why it went this way</h3><ul>' + R.ex.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>'
    + '<h3>Turning points</h3>' + list(R.turns)
    + '<h3>Our commanders\u2019 decisions</h3>' + list(R.ourDec)
    + '<h3>The enemy\u2019s decisions</h3>' + list(R.theirDec)
    + (R.you ? '<h3>Your part</h3><p>' + R.you.shots + ' rounds fired, ' + R.you.hits + ' hits (' + R.you.acc + '%)' + (R.you.ff ? ', ' + R.you.ff + ' on our own men' : '') + (R.you.wounded ? '; you were wounded' : '') + '.</p>'
      + (Object.keys(R.you.by).length ? '<p>Hits by formation: ' + Object.entries(R.you.by).map(([k, v]) => esc(k) + ' ' + v).join(' \u00b7 ') + '</p>' : '') + '<ul>' + R.you.tips.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '')
    + '<button style="margin-top:18px;padding:10px 22px;font:600 14px system-ui">Close (Esc / B)</button></div>';
  const close = () => { box.remove(); window.removeEventListener('keydown', k, true); clearInterval(pad); };
  const k = (e) => { if (e.code === 'Escape') { e.stopPropagation(); close(); } };
  const pad = setInterval(() => { const g = navigator.getGamepads?.()?.find?.((x) => x && x.connected); if (g?.buttons?.[1]?.pressed) close(); }, 150);
  box.querySelector('button').onclick = close; window.addEventListener('keydown', k, true); host.append(box);
  return R;
}
