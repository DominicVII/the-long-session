import fs from 'node:fs';
const R = '/workspace/sandboxes/mars-engine-requests/';
const { asksDay, FUNDING_TITLE } = await import(R + 'js/game/engine_asks.js');
const { ledgerDay, gwOf, criticLine, secondLine } = await import(R + 'js/game/workspace.js');
const save = JSON.parse(fs.readFileSync('/home/box/agent-data/agents/2cbd85bd-4424-4a7b-bfc7-f9162c1dfbf0/attachments/69fad1f825a1cef43efd846b40048e237166cbcd44ea2fd6a04a1b8772796a23.json', 'utf8'));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
const mk = (c) => { const wires = []; return { G: { career: { s: c, wire: (t) => wires.push(t), note: () => {} }, seed: { states: [{ n: 'Nieuw Oranje', unrest: 10 }] }, isHead: true }, wires }; };
const c = structuredClone(save.career);
const { G } = mk(c);
const rt = () => c.eng.plans.find((p) => /^A retraining drive/.test(p.title) && p.status === 'approved');
ok(rt() && rt().began == null, 'Day 626 save: retraining drive approved and never begun');
ok(!c.eng.plans.some((p) => p.kind === 'funding'), 'Day 626 save: no formal funding request filed yet');
const u0 = c.eco.unemp, fund0 = c.agi.fund;
asksDay(G, 627);
ok(rt().began === 627, 'retraining drive begins on the next day');
ok(c.eng.plans.filter((p) => p.kind === 'funding').length === 1 && c.eng.plans.find((p) => p.kind === 'funding').status === 'open', 'formal funding request filed once, open for the keyholder');
ok(c.eng.plans.find((p) => p.kind === 'funding').title === FUNDING_TITLE, 'funding request title');
for (let d = 628; d <= 641; d++) asksDay(G, d);
ok(c.eco.unemp < u0, `unemployment falls over the drive (${u0} -> ${c.eco.unemp})`);
ok(rt().done === 641, 'drive finishes after 14 days');
asksDay(G, 642); asksDay(G, 642);
ok(c.eng.plans.filter((p) => p.kind === 'funding').length === 1, 'funding request not filed twice');
const f = c.eng.plans.find((p) => p.kind === 'funding'); f.status = 'approved';
asksDay(G, 643);
ok(f.done === 643 && c.agi.grant && c.agi.grant.amount > 0 && Math.abs(c.agi.fund + c.agi.grant.amount - fund0) < 0.01, `approved funding request answered by the Academy (grant ${c.agi.grant?.amount}), moved out of the research fund into the grant`);
const pet = c.eng.plans.find((p) => p.agi); ok(pet.done === 621 && pet.status === 'approved', 'day 617 petition plan untouched (done 621)');
// save/load roundtrip
const rt2 = JSON.parse(JSON.stringify(c)); const { G: G2 } = mk(rt2); const before = JSON.stringify(rt2.eng.plans);
asksDay(G2, 644);
ok(JSON.stringify(rt2.eng.plans) === before, 'save/load roundtrip: reloaded save does not restart or duplicate anything');
// a save without the day 620 promise files nothing
const c3 = structuredClone(save.career); c3.eng.commits = c3.eng.commits.filter((x) => x.d !== 620); const { G: G3 } = mk(c3);
asksDay(G3, 627); ok(!c3.eng.plans.some((p) => p.kind === 'funding'), 'no promise, no funding request');
// refused/lapsed retraining plans are not begun
ok(c.eng.plans.filter((p) => /retraining/.test(p.title) && p.status !== 'approved').every((p) => p.began == null), 'lapsed retraining plans left alone');
// ledger: mistakes list, second model, critic
const c4 = structuredClone(save.career); const { G: G4 } = mk(c4);
for (let d = 627; d <= 636; d++) { c4.day = d; c4.mood = (c4.mood || 0) + (d % 2 ? 1.5 : -1.2); ledgerDay(G4, d); }
const gw = gwOf(G4);
ok(Array.isArray(gw.mistakes) && gw.mistakes.length > 0, `list of its own mistakes kept (${gw.mistakes?.length})`);
ok(gw.second && gw.second.n > 0, `forecasts checked against second model (${gw.second?.hits}/${gw.second?.n})`);
const top = gw.open.find((h) => h.dir !== 'hold') || gw.open[0];
ok(/critic|right/.test(criticLine(gw, top)), 'critic line: ' + criticLine(gw, top));
console.log(secondLine(G4));
const c5 = JSON.parse(JSON.stringify(c4)); const { G: G5 } = mk(c5); c5.day = 637; ledgerDay(G5, 637);
ok(gwOf(G5).mistakes.length > 0 && gwOf(G5).second.n > gw.second.n, 'mistakes and second-model record survive save/load');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
