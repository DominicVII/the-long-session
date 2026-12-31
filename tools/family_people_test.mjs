// Comprehensive unit & statistical verification for Neptune's Family People Layer:
// (1) Guarded adapters & null fallbacks
// (2) Appearance, voice & personality heredity (resemblance + zero duplicates across 5,000 citizens)
// (3) Family-aware organic dialogue, emotional life-event reactions & in-world greetings

import assert from 'node:assert/strict';
import {
  setFamilyAdapters, clearFamilyAdapters, hasFamilyAdapters,
  readHeritableTraits, readFamilyOf, readRelationshipOf, readAncestors,
  canPairWithPlayer, hasBiologicalParents,
} from '../js/game/family_adapter.js';
import {
  inheritAppearance, inheritAppearanceFromParents, inheritPersonality,
  faceProfileDistance, voiceProfileDistance, hereditaryVoiceStyle,
} from '../js/game/family_heredity.js';
import {
  familyDialogueContext, generateFamilyLine, familyTalkChoices, answerFamilyChoice,
  reactToFamilyEvent, getFamilyMood, tickFamilyEvents,
  checkFamilyGreeting, tickFamilyGreetings,
} from '../js/game/family_dialogue.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('=== 1. Guarded Adapter & Null Fallback Tests ===');
test('returns null cleanly when JUPITER module is absent', () => {
  clearFamilyAdapters();
  const G = {};
  assert.equal(hasFamilyAdapters(G), false);
  assert.equal(readHeritableTraits(G, 'c1'), null);
  assert.equal(readFamilyOf(G, 'c1'), null);
  assert.equal(readRelationshipOf(G, 'c1', 'c2'), null);
  assert.equal(readAncestors(G, 'c1'), null);
  assert.deepEqual(familyTalkChoices(G, { id: 'c1', name: 'Alex' }), []);
  assert.equal(generateFamilyLine(G, { id: 'c1', name: 'Alex' }, { force: true }), null);
  assert.equal(checkFamilyGreeting(G, { id: 'c1', name: 'Alex' }, { id: 'c2', name: 'Bea' }), null);
  const fallbackApp = inheritAppearance(G, 'c1', { fem: true, age: 28 });
  assert.ok(fallbackApp && fallbackApp.faceProfile.vector.length === 25);
  assert.ok(fallbackApp.voiceProfile.vector.length === 12);
  assert.ok(Array.isArray(fallbackApp.look) && fallbackApp.look.length >= 22);
  assert.equal(fallbackApp.meta.inherited, false);
});

test('survives throwing JUPITER adapters without crashing', () => {
  setFamilyAdapters({
    heritableTraits: () => { throw new Error('boom'); },
    familyOf: () => { throw new Error('boom'); },
    relationshipOf: () => { throw new Error('boom'); },
    ancestors: () => { throw new Error('boom'); },
  });
  const G = {};
  assert.equal(readHeritableTraits(G, 'c1'), null);
  assert.equal(readFamilyOf(G, 'c1'), null);
  assert.equal(readRelationshipOf(G, 'c1', 'c2'), null);
  assert.equal(readAncestors(G, 'c1'), null);
  clearFamilyAdapters();
});

test('standing rules: player never paired with a man; biological births need mother & father', () => {
  assert.equal(canPairWithPlayer({}, { fem: true }), true);
  assert.equal(canPairWithPlayer({}, { fem: false }), false);
  assert.equal(canPairWithPlayer({}, { look: [0,0,0,0,1.7,1,1] }), true);
  assert.equal(canPairWithPlayer({}, { look: [0,0,0,0,1.8,1,0] }), false);
  assert.equal(hasBiologicalParents({ motherId: 'm1', fatherId: 'f1' }), true);
  assert.equal(hasBiologicalParents({ motherId: 'm1', fatherId: null }), false);
  assert.equal(hasBiologicalParents({ motherId: 'm1', fatherId: 'm1' }), false);
});

console.log('=== 2. Appearance, Voice & Personality Heredity Tests ===');
// Build a mock JUPITER genealogy of 200 families (mother + father + 3 children = 1,000 people)
// plus 4,000 more citizens across 800 additional families = 5,000 total citizens
const mockFamilies = new Map();
const mockTraits = new Map();
const families = [];

for (let f = 0; f < 1000; f++) {
  const mId = 'fam' + f + '_mom';
  const dId = 'fam' + f + '_dad';
  const kids = [];
  mockFamilies.set(mId, { id: mId, fem: true, age: 42 + (f % 15), spouseId: dId, children: [] });
  mockFamilies.set(dId, { id: dId, fem: false, age: 44 + (f % 15), spouseId: mId, children: [] });
  for (let k = 0; k < 3; k++) {
    const cId = 'fam' + f + '_kid' + k;
    const fem = ((f + k) % 2) === 0;
    const age = 18 + k * 4 + (f % 5);
    kids.push(cId);
    mockFamilies.set(cId, { id: cId, fem, age, motherId: mId, fatherId: dId, siblings: [] });
    mockTraits.set(cId, { fem, age });
  }
  mockFamilies.get(mId).children = kids;
  mockFamilies.get(dId).children = kids;
  for (const cId of kids) {
    mockFamilies.get(cId).siblings = kids.filter((x) => x !== cId);
  }
  families.push({ mId, dId, kids });
}

setFamilyAdapters({
  familyOf: (_G, id) => mockFamilies.get(id) || null,
  heritableTraits: (_G, id) => mockTraits.get(id) || null,
});

const G = { career: { s: { day: 626 } } };
const t0 = performance.now();
const allProfiles = [];
for (const fam of families) {
  const mom = inheritAppearance(G, fam.mId);
  const dad = inheritAppearance(G, fam.dId);
  allProfiles.push(mom, dad);
  for (const kId of fam.kids) {
    allProfiles.push(inheritAppearance(G, kId));
  }
}
const elapsedMs = performance.now() - t0;
console.log('  Generated 5,000 inherited profiles in ' + elapsedMs.toFixed(1) + ' ms');

test('5,000 profiles generated fast (< 300 ms) and deterministically', () => {
  assert.equal(allProfiles.length, 5000);
  assert.ok(elapsedMs < 300, 'Expected < 300ms, got ' + elapsedMs.toFixed(1) + 'ms');
  const G2 = {};
  const a = inheritAppearance(G2, 'fam0_kid0');
  const b = inheritAppearance({}, 'fam0_kid0');
  assert.deepEqual(a.faceProfile.vector, b.faceProfile.vector);
  assert.deepEqual(a.voiceProfile.vector, b.voiceProfile.vector);
  assert.deepEqual(a.look, b.look);
});

test('children visibly resemble parents and siblings more than unrelated citizens (face & voice)', () => {
  let pcFaceSum = 0, pcFaceN = 0;
  let sibFaceSum = 0, sibFaceN = 0;
  let unrelFaceSum = 0, unrelFaceN = 0;

  let pcVoiceSum = 0, pcVoiceN = 0;
  let sibVoiceSum = 0, sibVoiceN = 0;
  let unrelVoiceSum = 0, unrelVoiceN = 0;

  for (let i = 0; i < 200; i++) {
    const fam = families[i];
    const mom = inheritAppearance(G, fam.mId);
    const dad = inheritAppearance(G, fam.dId);
    const kids = fam.kids.map((id) => inheritAppearance(G, id));
    const otherFam = families[(i + 73) % 200];
    const stranger = inheritAppearance(G, otherFam.kids[0]);

    for (const kid of kids) {
      pcFaceSum += Math.min(faceProfileDistance(kid, mom), faceProfileDistance(kid, dad));
      pcFaceN++;
      // Compare same-sex parent for voice pitch fairness or min of both
      pcVoiceSum += Math.min(voiceProfileDistance(kid, mom), voiceProfileDistance(kid, dad));
      pcVoiceN++;
      unrelFaceSum += faceProfileDistance(kid, stranger);
      unrelFaceN++;
      unrelVoiceSum += voiceProfileDistance(kid, stranger);
      unrelVoiceN++;
    }
    for (let a = 0; a < kids.length; a++) {
      for (let b = a + 1; b < kids.length; b++) {
        sibFaceSum += faceProfileDistance(kids[a], kids[b]);
        sibFaceN++;
        sibVoiceSum += voiceProfileDistance(kids[a], kids[b]);
        sibVoiceN++;
      }
    }
  }

  const avgPcFace = pcFaceSum / pcFaceN;
  const avgSibFace = sibFaceSum / sibFaceN;
  const avgUnrelFace = unrelFaceSum / unrelFaceN;
  const avgPcVoice = pcVoiceSum / pcVoiceN;
  const avgSibVoice = sibVoiceSum / sibVoiceN;
  const avgUnrelVoice = unrelVoiceSum / unrelVoiceN;

  console.log(
    '  Face distances  — parent-child: ' + avgPcFace.toFixed(3) +
    ', sibling: ' + avgSibFace.toFixed(3) +
    ', unrelated: ' + avgUnrelFace.toFixed(3)
  );
  console.log(
    '  Voice distances — parent-child: ' + avgPcVoice.toFixed(3) +
    ', sibling: ' + avgSibVoice.toFixed(3) +
    ', unrelated: ' + avgUnrelVoice.toFixed(3)
  );

  // Also compute same-sex sibling voice distance & child-to-midparent face distance
  let midFaceSum = 0, midFaceN = 0, ssSibVoiceSum = 0, ssSibVoiceN = 0, ssUnrelVoiceSum = 0, ssUnrelVoiceN = 0;
  for (let i = 0; i < 200; i++) {
    const fam = families[i];
    const mom = inheritAppearance(G, fam.mId);
    const dad = inheritAppearance(G, fam.dId);
    const midVec = mom.faceProfile.vector.map((v, idx) => (v + dad.faceProfile.vector[idx]) * 0.5);
    const kids = fam.kids.map((id) => inheritAppearance(G, id));
    const otherKids = families[(i + 73) % 200].kids.map((id) => inheritAppearance(G, id));
    for (const kid of kids) {
      midFaceSum += faceProfileDistance(kid.faceProfile.vector, midVec);
      midFaceN++;
    }
    for (let a = 0; a < kids.length; a++) {
      for (let b = a + 1; b < kids.length; b++) {
        if (kids[a].voiceProfile.fem === kids[b].voiceProfile.fem) {
          ssSibVoiceSum += voiceProfileDistance(kids[a], kids[b]);
          ssSibVoiceN++;
        }
      }
      for (const ok of otherKids) {
        if (kids[a].voiceProfile.fem === ok.voiceProfile.fem) {
          ssUnrelVoiceSum += voiceProfileDistance(kids[a], ok);
          ssUnrelVoiceN++;
        }
      }
    }
  }
  const avgMidFace = midFaceSum / midFaceN;
  const avgSsSibVoice = ssSibVoiceSum / ssSibVoiceN;
  const avgSsUnrelVoice = ssUnrelVoiceSum / ssUnrelVoiceN;
  console.log('  Mid-parent->child face: ' + avgMidFace.toFixed(3) + ' (vs unrelated ' + avgUnrelFace.toFixed(3) + ')');
  console.log('  Same-sex sibling voice: ' + avgSsSibVoice.toFixed(3) + ' (vs same-sex unrelated ' + avgSsUnrelVoice.toFixed(3) + ')');

  assert.ok(avgPcFace < avgUnrelFace * 0.86, 'Parent-child faces should be closer than unrelated');
  assert.ok(avgMidFace < avgUnrelFace * 0.65, 'Child faces should closely track mid-parent vector');
  assert.ok(avgSibFace < avgUnrelFace * 0.65, 'Sibling faces should be much closer than unrelated');
  assert.ok(avgPcVoice < avgUnrelVoice * 0.75, 'Parent-child voices should be much closer than unrelated');
  assert.ok(avgSsSibVoice < avgSsUnrelVoice * 0.65, 'Same-sex sibling voices should be much closer than unrelated');
});

test('zero duplicate faces or voices across all 5,000 citizens (including all siblings)', () => {
  const faceKeys = new Set();
  const voiceKeys = new Set();
  let minSibFace = Infinity;
  let minSibVoice = Infinity;

  for (const p of allProfiles) {
    const fk = p.faceProfile.vector.map((x) => x.toFixed(4)).join(',');
    const vk = p.voiceProfile.vector.map((x) => x.toFixed(4)).join(',');
    assert.equal(faceKeys.has(fk), false, 'Duplicate face vector for ' + p.id);
    assert.equal(voiceKeys.has(vk), false, 'Duplicate voice vector for ' + p.id);
    faceKeys.add(fk);
    voiceKeys.add(vk);
  }

  for (const fam of families) {
    const kids = fam.kids.map((id) => inheritAppearance(G, id));
    for (let a = 0; a < kids.length; a++) {
      for (let b = a + 1; b < kids.length; b++) {
        const fd = faceProfileDistance(kids[a], kids[b]);
        const vd = voiceProfileDistance(kids[a], kids[b]);
        if (fd < minSibFace) minSibFace = fd;
        if (vd < minSibVoice) minSibVoice = vd;
      }
    }
  }
  console.log('  Min sibling distance across 1,000 families — face: ' + minSibFace.toFixed(4) + ', voice: ' + minSibVoice.toFixed(4));
  assert.ok(minSibFace > 0.05, 'Siblings must never be identical in face');
  assert.ok(minSibVoice > 0.05, 'Siblings must never be identical in voice');
});

test('hereditaryVoiceStyle blends inherited voice cleanly without breaking bounds', () => {
  const styled = hereditaryVoiceStyle(G, { id: 'fam0_kid0', look: inheritAppearance(G, 'fam0_kid0').look }, { pitch: 1.0, rate: 1.0, volume: 0.9 });
  assert.ok(styled.profile && styled.profile.id === 'fam0_kid0');
  assert.ok(styled.pitch >= 0.3 && styled.pitch <= 1.9);
  assert.ok(styled.rate >= 0.6 && styled.rate <= 2.4);
});

console.log('=== 3. Family-Aware Dialogue, Reactions & Greetings Tests ===');
const richFam = new Map([
  ['p_clara', {
    id: 'p_clara', house: 'Alden',
    mother: { id: 'p_eleanor', name: 'Eleanor Alden', alive: true },
    father: { id: 'p_thomas', name: 'Thomas Alden', alive: false },
    spouse: { id: 'p_marcus', name: 'Marcus Alden' },
    children: [{ id: 'p_leo', name: 'Leo Alden', age: 11 }, { id: 'p_nora', name: 'Nora Alden', age: 23 }],
    siblings: [{ id: 'p_owen', name: 'Owen Alden' }],
    inLaws: [{ id: 'p_helen', name: 'Helen Vance' }],
    feuds: [{ house: 'Mercer', target: 'Mercer' }],
    recentEvents: [],
  }],
  ['p_marcus', {
    id: 'p_marcus', house: 'Alden',
    spouse: { id: 'p_clara', name: 'Clara Alden' },
    children: [{ id: 'p_leo', name: 'Leo Alden', age: 11 }],
    feuds: [{ house: 'Mercer', target: 'Mercer' }],
  }],
  ['p_victor', {
    id: 'p_victor', house: 'Mercer',
    feuds: [{ house: 'Alden', target: 'Alden' }],
  }],
]);
const richAncestors = new Map([
  ['p_clara', [{ id: 'anc1', name: 'Governor Josiah Alden' }, { id: 'anc2', name: 'Martha Alden' }]],
]);

setFamilyAdapters({
  familyOf: (_G, id) => richFam.get(id) || null,
  ancestors: (_G, id) => richAncestors.get(id) || null,
});

const Gtalk = { career: { s: { day: 626 }, rel: () => [20, 10], bumpRel: () => {} } };

test('organic setting gating: low in classroom/capitol, natural in diner/home', () => {
  let capHits = 0, classHits = 0, dinerHits = 0, homeHits = 0;
  const N = 200;
  for (let i = 0; i < N; i++) {
    if (generateFamilyLine(Gtalk, { id: 'p_clara', role: 'member' }, { setting: 'capitol', turn: i })) capHits++;
    if (generateFamilyLine(Gtalk, { id: 'p_clara', role: 'student' }, { setting: 'classroom', turn: i })) classHits++;
    if (generateFamilyLine(Gtalk, { id: 'p_clara', role: 'town' }, { setting: 'diner', turn: i })) dinerHits++;
    if (generateFamilyLine(Gtalk, { id: 'p_clara', role: 'town' }, { setting: 'home', turn: i })) homeHits++;
  }
  console.log('  Organic mention rates — capitol: ' + (capHits/N*100).toFixed(1) + '%, classroom: ' + (classHits/N*100).toFixed(1) + '%, diner: ' + (dinerHits/N*100).toFixed(1) + '%, home: ' + (homeHits/N*100).toFixed(1) + '%');
  assert.ok(capHits / N < 0.15, 'Capitol should rarely bring up family organically');
  assert.ok(classHits / N < 0.15, 'Classroom should rarely bring up family organically');
  assert.ok(dinerHits / N > 0.28, 'Diner should naturally mention family');
  assert.ok(homeHits / N > 0.50, 'Home should frequently mention family');
});

test('covers spouse, kids, parents, siblings, in-laws, feuds, and ancestors', () => {
  const lines = new Set();
  for (let i = 0; i < 60; i++) {
    const l = generateFamilyLine(Gtalk, { id: 'p_clara' }, { force: true, turn: i });
    if (l) lines.add(l);
  }
  const allText = [...lines].join(' | ');
  assert.ok(/Marcus/.test(allText), 'Mentions spouse');
  assert.ok(/Leo|Nora/.test(allText), 'Mentions children');
  assert.ok(/Eleanor|Thomas/.test(allText), 'Mentions parents');
  assert.ok(/Owen/.test(allText), 'Mentions sibling');
  assert.ok(/Helen/.test(allText), 'Mentions in-law');
  assert.ok(/Mercer/.test(allText), 'Mentions family feud');
  assert.ok(/Josiah|Martha/.test(allText), 'Mentions ancestors');
});

test('emotional reactions to birth, death, wedding, divorce affect mood & needs', () => {
  const Gev = { career: { s: { day: 626 } } };
  const sBirth = reactToFamilyEvent(Gev, 'p_clara', { id: 'ev1', type: 'birth', subjectName: 'Baby Sam', day: 626 });
  assert.ok(sBirth.valence > 0.3, 'Birth boosts valence');
  assert.ok(sBirth.needs.rest > 0.1, 'Birth increases rest need');

  const sDeath = reactToFamilyEvent(Gev, 'p_marcus', { id: 'ev2', type: 'death', subjectName: 'Uncle Ben', day: 626 });
  assert.ok(sDeath.valence < -0.4, 'Death lowers valence');
  assert.ok(sDeath.stress > 0.25, 'Death increases stress');
  assert.ok(sDeath.needs.social > 0.15, 'Death increases social support need');

  const sWed = reactToFamilyEvent(Gev, 'p_victor', { id: 'ev3', type: 'wedding', subjectName: 'Elena Mercer', day: 626 });
  assert.ok(sWed.valence > 0.25, 'Wedding boosts valence');

  const sDiv = reactToFamilyEvent(Gev, 'p_divorcee', { id: 'ev4', type: 'divorce', subjectName: 'Ex', day: 626 });
  assert.ok(sDiv.valence < -0.2 && sDiv.stress > 0.2, 'Divorce lowers valence and raises stress');

  // Event-aware talk choices appear when a recent event exists
  const choices = familyTalkChoices(Gev, { id: 'p_clara', name: 'Clara Alden' });
  assert.ok(choices.some((c) => c.k === 'family_event'), 'Event choice offered');
  assert.ok(choices.some((c) => c.k === 'family_ancestors'), 'Ancestor choice offered');
  assert.ok(choices.some((c) => c.k === 'family_feud'), 'Feud choice offered');
  const reply = answerFamilyChoice(Gev, { id: 'p_clara', name: 'Clara Alden' }, choices.find((c) => c.k === 'family_event'));
  assert.ok(reply.length > 10);
});

test('in-world family recognition & greetings fire with cooldown and feud awareness', () => {
  const Ggr = { career: { s: { day: 626 } } };
  const clara = { id: 'p_clara', name: 'Clara Alden', pos: { x: 0, y: 0, z: 0 }, shown: true };
  const marcus = { id: 'p_marcus', name: 'Marcus Alden', pos: { x: 2, y: 0, z: 1 }, shown: true };
  const victor = { id: 'p_victor', name: 'Victor Mercer', pos: { x: 1, y: 0, z: 2 }, shown: true };

  const g1 = checkFamilyGreeting(Ggr, clara, marcus, 100000);
  assert.ok(g1 && g1.relation.kind === 'spouse' && /Marcus/.test(g1.line));
  // Cooldown suppresses immediate repeat
  assert.equal(checkFamilyGreeting(Ggr, clara, marcus, 120000), null);
  // Fires again after 90s cooldown
  const g2 = checkFamilyGreeting(Ggr, clara, marcus, 200000);
  assert.ok(g2 && g2.line.length > 5);

  // Feud rival gets tense greeting
  const gFeud = checkFamilyGreeting(Ggr, clara, victor, 100000);
  assert.ok(gFeud && gFeud.relation.feud === true && /Victor/.test(gFeud.line));

  // Throttled tick emits greetings cleanly
  const Ggr2 = { career: { s: { day: 626 } } };
  const emitted = tickFamilyGreetings(Ggr2, [clara, marcus, victor], { x: 0, y: 0, z: 0 }, 500000);
  assert.ok(emitted.length >= 1);
  assert.equal(tickFamilyGreetings(Ggr2, [clara, marcus, victor], { x: 0, y: 0, z: 0 }, 500500).length, 0);
});

console.log('\nALL ' + passed + ' TESTS PASSED.');