// Family-Aware Dialogue, Emotional Reactions & In-World Greetings.
// Consumes JUPITER's familyOf(G, id), relationshipOf(G, a, b), and optional ancestors(G, id)
// through guarded adapters (null-safe when JUPITER's module is absent).
// Rules: organic context gating (no spam in Capitol/classrooms), no scripted outcomes,
// deterministic/seeded, throttled for 60 FPS.

import { bus, firstName, lastName, clamp } from '../util.js';
import { readFamilyOf, readRelationshipOf, readAncestors, personIdOf } from './family_adapter.js';

function hash32(str, salt = 0) {
  let h = (2166136261 ^ (salt | 0)) >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function pickSeeded(arr, seed) {
  if (!arr || !arr.length) return '';
  return arr[hash32(seed) % arr.length];
}

function displayName(ref, fallback = 'them') {
  if (!ref) return fallback;
  if (typeof ref === 'string') return firstName(ref) || ref;
  const nm = ref.name || ref.fullName || '';
  return firstName(nm) || nm || fallback;
}

function houseName(h) {
  if (!h) return '';
  return typeof h === 'string' ? h : (h.name || h.title || '');
}

function stateMap(G) {
  if (!G || typeof G !== 'object') return {};
  if (G.career?.s) {
    G.career.s.familyMood ||= {};
    return G.career.s.familyMood;
  }
  G._familyMood ||= {};
  return G._familyMood;
}

export function getFamilyMood(G, citizenId) {
  const cid = personIdOf(citizenId);
  if (!cid) return null;
  const map = stateMap(G);
  return map[cid] || null;
}

const SETTING_FAMILY_WEIGHT = {
  home: 0.65,
  diner: 0.42,
  street: 0.30,
  town: 0.34,
  shop: 0.28,
  park: 0.32,
  classroom: 0.06,
  academy: 0.08,
  capitol: 0.07,
  court: 0.05,
  floor: 0.03,
};

export function inferDialogueSetting(G, npc, explicitSetting = null) {
  if (explicitSetting) return String(explicitSetting).toLowerCase();
  if (G?.inShop) return 'shop';
  const role = String(npc?.role || '').toLowerCase();
  const room = String(npc?.room || G?.room || '').toLowerCase();
  if (/class|lecture|school|hall_edu/.test(room) || role === 'student') return 'classroom';
  if (/cadet|academy|naval|barracks/.test(room) || role === 'cadet') return 'academy';
  if (/floor|chamber|senate|house|rotunda|capitol/.test(room) || ['member', 'senator', 'speaker', 'cabinet'].includes(role)) return 'capitol';
  if (/diner|cafe|tavern|inn/.test(room)) return 'diner';
  if (/home|house_res|apt/.test(room)) return 'home';
  return 'town';
}

export function familyDialogueContext(G, citizenId, partnerId = null, opts = {}) {
  const cid = personIdOf(citizenId);
  if (!cid) return null;
  const fam = readFamilyOf(G, cid);
  if (!fam) return null;
  const rel = partnerId ? readRelationshipOf(G, cid, partnerId) : null;
  const anc = opts.includeAncestors !== false ? readAncestors(G, cid, opts.ancestorDepth ?? 4) : null;
  const mood = getFamilyMood(G, cid);
  return { id: cid, family: fam, relationToPartner: rel, ancestors: anc, mood };
}

const EVENT_IMPACTS = {
  birth:          { valence: +0.55, arousal: +0.40, stress: +0.18, socialNeed: -0.25, restNeed: +0.35, label: 'a new birth in the family' },
  death:          { valence: -0.75, arousal: -0.20, stress: +0.50, socialNeed: +0.40, restNeed: +0.25, label: 'a death in the family' },
  wedding:        { valence: +0.50, arousal: +0.35, stress: +0.12, socialNeed: -0.20, restNeed: +0.10, label: 'a family wedding' },
  divorce:        { valence: -0.45, arousal: +0.25, stress: +0.45, socialNeed: +0.30, restNeed: +0.20, label: 'a divorce' },
  feud_spark:     { valence: -0.35, arousal: +0.45, stress: +0.35, socialNeed: +0.10, restNeed: +0.05, label: 'a renewed family feud' },
  reconciliation: { valence: +0.38, arousal: +0.10, stress: -0.25, socialNeed: -0.15, restNeed: -0.10, label: 'a family reconciliation' },
};

export function reactToFamilyEvent(G, citizenId, event) {
  const cid = personIdOf(citizenId);
  if (!cid || !event || typeof event !== 'object') return null;
  const kind = String(event.type ?? event.kind ?? '').toLowerCase();
  const base = EVENT_IMPACTS[kind];
  if (!base) return null;

  const map = stateMap(G);
  const st = (map[cid] ||= {
    valence: 0,
    arousal: 0,
    stress: 0,
    needs: { social: 0, rest: 0, comfort: 0 },
    seenEvents: [],
    lastEvent: null,
    updatedDay: G?.career?.s?.day ?? 0,
  });

  const evId = event.id ?? (kind + ':' + (event.subjectId ?? '') + ':' + (event.day ?? ''));
  if (st.seenEvents.includes(evId)) return st;

  const rel = event.subjectId ? readRelationshipOf(G, cid, event.subjectId) : null;
  const closeness = clamp(
    event.closeness ?? (rel ? (0.45 + Math.abs(rel.closeness ?? 0.5) * 0.55) : 0.75),
    0.2, 1.0
  );
  let valMult = 1.0;
  if (kind === 'divorce' && rel && rel.closeness < -0.2) valMult = 0.45;
  if (kind === 'death' && rel && rel.feud) valMult = 0.3;

  st.valence = +clamp(st.valence + base.valence * closeness * valMult, -1, 1).toFixed(3);
  st.arousal = +clamp(st.arousal + base.arousal * closeness, -1, 1).toFixed(3);
  st.stress = +clamp(st.stress + base.stress * closeness, 0, 1).toFixed(3);
  st.needs.social = +clamp((st.needs.social || 0) + base.socialNeed * closeness, -1, 1).toFixed(3);
  st.needs.rest = +clamp((st.needs.rest || 0) + base.restNeed * closeness, -1, 1).toFixed(3);
  st.needs.comfort = +clamp((st.needs.comfort || 0) + (base.valence < 0 ? 0.35 : -0.1) * closeness, -1, 1).toFixed(3);
  st.seenEvents.push(evId);
  if (st.seenEvents.length > 24) st.seenEvents.shift();
  st.lastEvent = { id: evId, kind, subjectName: event.subjectName || null, day: event.day ?? G?.career?.s?.day ?? 0 };
  st.updatedDay = G?.career?.s?.day ?? st.updatedDay;

  try {
    if (G?.minds?.of) {
      const m = G.minds.of({ id: cid });
      if (m?.thoughts) {
        const suffix = event.subjectName ? (' — ' + event.subjectName) : '';
        m.thoughts.unshift({ t: 'Still thinking about ' + base.label + suffix + '.', family: true });
        if (m.thoughts.length > 12) m.thoughts.pop();
      }
    }
  } catch (_) { /* optional */ }

  return st;
}

export function tickFamilyEvents(G, npcs = [], nowMs = Date.now()) {
  if (!G || !Array.isArray(npcs) || !npcs.length) return 0;
  if (G._famEvTickAt && nowMs - G._famEvTickAt < 2000) return 0;
  G._famEvTickAt = nowMs;

  let processed = 0;
  const maxCheck = Math.min(npcs.length, 24);
  for (let i = 0; i < maxCheck; i++) {
    const n = npcs[i];
    if (!n || (n.shown === false)) continue;
    const cid = personIdOf(n);
    if (!cid) continue;
    const fam = readFamilyOf(G, cid);
    if (fam?.recentEvents?.length) {
      for (const ev of fam.recentEvents) {
        const before = getFamilyMood(G, cid)?.seenEvents?.length ?? 0;
        const st = reactToFamilyEvent(G, cid, ev);
        if (st && st.seenEvents.length > before) processed++;
      }
    }
    const st = getFamilyMood(G, cid);
    if (st) {
      st.valence = +(st.valence * 0.992).toFixed(3);
      st.arousal = +(st.arousal * 0.985).toFixed(3);
      st.stress = +(st.stress * 0.993).toFixed(3);
    }
  }
  return processed;
}

export function generateFamilyLine(G, speaker, ctx = {}) {
  const cid = personIdOf(speaker);
  if (!cid) return null;
  const fam = readFamilyOf(G, cid);
  if (!fam) return null;

  const setting = inferDialogueSetting(G, speaker, ctx.setting);
  const mood = getFamilyMood(G, cid);
  const partnerId = ctx.partner ? personIdOf(ctx.partner) : null;
  const partnerRel = partnerId ? readRelationshipOf(G, cid, partnerId) : null;
  const seed = cid + ':' + (G?.career?.s?.day ?? 0) + ':' + (ctx.turn ?? 0) + ':' + (ctx.salt ?? '');
  const roll = (hash32('fam-gate:' + seed) % 1000) / 1000;

  if (!ctx.force && !partnerRel) {
    let prob = SETTING_FAMILY_WEIGHT[setting] ?? 0.25;
    if (mood?.lastEvent) prob = Math.min(0.85, prob + 0.30);
    if (ctx.subj === 'family') prob = Math.min(0.95, prob + 0.45);
    if (roll > prob) return null;
  }

  if (mood?.lastEvent && (ctx.force || (hash32('ev-prio:' + seed) % 100) < 60)) {
    const ev = mood.lastEvent;
    const who = ev.subjectName ? firstName(ev.subjectName) : 'the family';
    if (ev.kind === 'birth') {
      return pickSeeded([
        'We barely slept all week, not with ' + who + ' here now — and I would not trade a minute of it.',
        'There is a new voice in the house since ' + who + ' arrived. Changes the whole shape of a day.',
      ], seed);
    }
    if (ev.kind === 'death') {
      return pickSeeded([
        'The house feels too quiet since we lost ' + who + '. Hard to keep my head on ordinary errands.',
        'Still sorting through ' + who + '\'s things. Funny what stays on the shelf after someone is gone.',
      ], seed);
    }
    if (ev.kind === 'wedding') {
      return pickSeeded([
        'My feet still hurt from the wedding — ' + who + ' looked happier than I have seen them in years.',
        'We finally got everyone under one roof for ' + who + '\'s wedding, and nobody even argued over the seating.',
      ], seed);
    }
    if (ev.kind === 'divorce') {
      return pickSeeded([
        'Papers are signed and the dust is settling. Better an honest split than pretending at the dinner table.',
        'It has been a rough stretch since the divorce. You learn quickly who actually checks in on you.',
      ], seed);
    }
  }

  const topics = [];
  if (fam.spouse) {
    const sp = displayName(fam.spouse, 'my spouse');
    const spRel = readRelationshipOf(G, cid, fam.spouse.id);
    const warm = (spRel?.closeness ?? 0.5) >= 0;
    topics.push(warm
      ? (sp + ' told me not to bring work home tonight, and honestly ' + sp + ' is right.')
      : (sp + ' and I have been talking past each other all week. We will sort it out, I hope.'));
  }
  if (fam.children.length) {
    const ch = fam.children[hash32('ch:' + seed) % fam.children.length];
    const cn = displayName(ch, 'my kid');
    topics.push(ch.age != null && ch.age < 16
      ? (cn + ' is growing out of shoes faster than I can buy them.')
      : (cn + ' has been finding their own footing lately — makes me proud, even if they barely call.'));
  }
  if (fam.mother || fam.father) {
    const par = fam.mother && fam.father
      ? ((hash32('par:' + seed) % 2 === 0) ? fam.mother : fam.father)
      : (fam.mother || fam.father);
    const pn = displayName(par, 'my folks');
    topics.push(par.alive !== false
      ? ('I owe ' + pn + ' a visit this Sunday. Never enough hours in the week.')
      : (pn + ' used to say a person\'s word is the only thing they really own. Still hear it sometimes.'));
  }
  if (fam.siblings.length) {
    const sib = fam.siblings[hash32('sib:' + seed) % fam.siblings.length];
    const sn = displayName(sib, 'my sibling');
    const sRel = readRelationshipOf(G, cid, sib.id);
    topics.push((sRel?.closeness ?? 0.4) >= 0.1
      ? ('Ran into ' + sn + ' earlier — same old stubborn streak, still the first person I would call in a pinch.')
      : (sn + ' and I never did see eye to eye, even when we shared a roof.'));
  }
  if (fam.inLaws.length) {
    const il = fam.inLaws[hash32('il:' + seed) % fam.inLaws.length];
    const iln = displayName(il, 'my in-laws');
    topics.push('Sunday dinner with ' + iln + ' is coming up. Always lively, to put it politely.');
  }
  if (fam.feuds.length) {
    const fd = fam.feuds[hash32('fd:' + seed) % fam.feuds.length];
    const rival = houseName(fd) || (typeof fd === 'object' ? (fd.target || fd.rival || 'that other family') : 'them');
    topics.push('My family and the ' + rival + 's go back too far to pretend nothing happened. Old scores have long memories.');
  }
  const ancs = readAncestors(G, cid, 4);
  if (ancs && ancs.length) {
    const anc = ancs[hash32('anc:' + seed) % ancs.length];
    const an = anc.name || 'my forebears';
    topics.push('My people still talk about ' + an + ' like it was last Tuesday. Heavy name to carry sometimes.');
  }

  if (!topics.length) return null;
  return pickSeeded(topics, 'pick:' + seed);
}

export function familyTalkChoices(G, npc) {
  const cid = personIdOf(npc);
  if (!cid) return [];
  const fam = readFamilyOf(G, cid);
  if (!fam) return [];
  const mood = getFamilyMood(G, cid);
  const choices = [];

  if (mood?.lastEvent) {
    const ev = mood.lastEvent;
    const prompts = {
      birth: 'Congratulations on the new arrival in your family.',
      death: 'I heard about the loss in your family. My condolences.',
      wedding: 'Congratulations on the family wedding.',
      divorce: 'I heard things have been difficult at home lately.',
    };
    if (prompts[ev.kind]) {
      choices.push({ t: prompts[ev.kind], k: 'family_event', famEvent: ev });
    }
  }
  choices.push({ t: 'How is your family doing?', k: 'family_ask' });

  const ancs = readAncestors(G, cid, 4);
  if (ancs && ancs.length) {
    choices.push({ t: 'Tell me about your family\u2019s history.', k: 'family_ancestors' });
  }
  if (fam.feuds.length) {
    const rival = houseName(fam.feuds[0]) || fam.feuds[0]?.target || 'your rivals';
    choices.push({ t: 'What is between your family and the ' + rival + 's?', k: 'family_feud' });
  }
  return choices;
}

export function answerFamilyChoice(G, npc, choice) {
  const cid = personIdOf(npc);
  const fam = readFamilyOf(G, cid);
  if (!fam) return 'We keep to ourselves, thank you for asking.';

  const playerRel = G?.career?.rel && npc?.id != null ? (G.career.rel(npc.id)[0] ?? 0) : 0;
  const mood = getFamilyMood(G, cid);
  const seed = 'ans:' + cid + ':' + (choice?.k ?? '') + ':' + (G?.career?.s?.day ?? 0);

  if (choice?.k === 'family_event') {
    const ev = choice.famEvent || mood?.lastEvent;
    if (G?.career?.bumpRel && npc?.id != null) G.career.bumpRel(npc.id, ev?.kind === 'death' || ev?.kind === 'birth' ? 5 : 3);
    if (ev?.kind === 'death') return 'Thank you. Truly. It means more than I expected to hear someone remember.';
    if (ev?.kind === 'birth') return 'Much obliged! Stop by the neighborhood sometime — you will hear the crying from the sidewalk.';
    if (ev?.kind === 'wedding') return 'Thank you! It was a proper celebration, and the whole clan turned out.';
    if (ev?.kind === 'divorce') return playerRel >= 15
      ? 'I appreciate you asking gently. We are finding a new normal, one week at a time.'
      : 'That is private business, if you do not mind. We are managing.';
  }

  if (choice?.k === 'family_ancestors') {
    const ancs = readAncestors(G, cid, 5) || [];
    const pick = ancs[hash32(seed) % Math.max(1, ancs.length)];
    const h = houseName(fam.house) || lastName(npc?.p?.name || npc?.name || '') || 'our line';
    if (pick) {
      return 'The ' + h + ' line goes back generations — ' + (pick.name || 'our founders') + ' helped lay the tracks we still walk on. Some days it feels like pride, other days like a debt.';
    }
    return 'We have been in this republic as long as anyone remembers, keeping our heads down and our name clean.';
  }

  if (choice?.k === 'family_feud') {
    const fd = fam.feuds[0];
    const rival = houseName(fd) || fd?.target || 'them';
    if (playerRel < -10) return 'With respect, that is between us and the ' + rival + 's. Outsiders only make it worse.';
    return 'It started before my father was grey — land, pride, and a promise the ' + rival + 's broke. Maybe my children will bury it, maybe not.';
  }

  if (playerRel < -25) return 'They are fine. Let us keep this to business.';
  const line = generateFamilyLine(G, npc, { force: true, salt: 'ask' });
  if (G?.career?.bumpRel && npc?.id != null && playerRel >= -10) G.career.bumpRel(npc.id, 2);
  return line || 'Keeping busy and keeping the roof over our heads. Thank you for asking.';
}

export function checkFamilyGreeting(G, npcA, npcB, nowMs = Date.now()) {
  const idA = personIdOf(npcA);
  const idB = personIdOf(npcB);
  if (!idA || !idB || idA === idB) return null;

  const rel = readRelationshipOf(G, idA, idB);
  if (!rel || rel.kind === 'unrelated') return null;

  const cooldowns = (G._familyGreetCd ||= new Map());
  const pairKey = idA < idB ? (idA + ':' + idB) : (idB + ':' + idA);
  const lastAt = cooldowns.get(pairKey) || 0;
  if (nowMs - lastAt < 90000) return null;

  const nameB = firstName(npcB?.p?.name || npcB?.name || '') || 'there';
  const seed = 'greet:' + pairKey + ':' + Math.floor(nowMs / 60000);
  let line = null;

  if (rel.feud || rel.kind === 'feud_rival') {
    line = pickSeeded([
      'Keep walking, ' + nameB + '. Neither of us wants a scene here.',
      nameB + '. I have nothing to say to your house today.',
    ], seed);
  } else if (rel.kind === 'spouse') {
    line = (rel.closeness ?? 0.5) >= 0
      ? pickSeeded(['Hey, ' + nameB + ' — did not expect to catch you out here. Still on for dinner?', 'There you are, ' + nameB + '. Everything all right?'], seed)
      : (nameB + '. We should talk when we get home.');
  } else if (rel.kind === 'child') {
    line = pickSeeded(['Hey, ' + nameB + '! Have you eaten today?', nameB + ' — good to see you out in the fresh air.'], seed);
  } else if (rel.kind === 'parent') {
    line = pickSeeded(['Hi — did not know you were in town today, ' + nameB + '.', 'Good seeing you, ' + nameB + '. I was just thinking of calling.'], seed);
  } else if (rel.kind === 'sibling') {
    line = (rel.closeness ?? 0.4) >= 0
      ? pickSeeded(['Look who it is — ' + nameB + ', do not tell me you are actually on time.', 'Hey ' + nameB + '! Still owe me that coffee.'], seed)
      : (nameB + '. Did not expect to run into you here.');
  } else if (rel.kind === 'grandparent' || rel.kind === 'grandchild') {
    line = 'Well look at you, ' + nameB + ' — always brightens my afternoon to run into you.';
  } else if (rel.kind === 'in_law') {
    line = (rel.closeness ?? 0.2) >= 0.2
      ? ('Good to see you, ' + nameB + ' — tell the rest of the family I said hello.')
      : ('Afternoon, ' + nameB + '. Keeping busy, I see.');
  } else if (rel.kind === 'cousin') {
    line = 'Hey cousin — ' + nameB + ', how is your side of the family holding up?';
  }

  if (!line) return null;
  cooldowns.set(pairKey, nowMs);
  return { speaker: npcA, listener: npcB, relation: rel, line };
}

export function tickFamilyGreetings(G, npcs = [], playerPos = null, nowMs = Date.now()) {
  if (!G || !Array.isArray(npcs) || npcs.length < 2) return [];
  if (G._famGreetTickAt && nowMs - G._famGreetTickAt < 1500) return [];
  G._famGreetTickAt = nowMs;

  const nearby = [];
  for (let i = 0; i < npcs.length && nearby.length < 18; i++) {
    const n = npcs[i];
    if (!n || n.shown === false || !n.pos) continue;
    if (playerPos && Math.hypot(n.pos.x - playerPos.x, n.pos.z - playerPos.z) > 16) continue;
    nearby.push(n);
  }

  const emitted = [];
  for (let i = 0; i < nearby.length; i++) {
    for (let j = i + 1; j < nearby.length; j++) {
      const a = nearby[i], b = nearby[j];
      const dist = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
      if (dist > 4.5 || Math.abs((a.pos.y ?? 0) - (b.pos.y ?? 0)) > 2.0) continue;
      const g = checkFamilyGreeting(G, a, b, nowMs);
      if (g) {
        emitted.push(g);
        try {
          a.speak?.(Math.min(4, 0.9 + g.line.length * 0.025));
          bus.emit('bark', { npc: a, name: a.p?.name || a.name, text: g.line, why: 'family_greet' });
        } catch (_) { /* headless safe */ }
        if (emitted.length >= 2) return emitted;
      }
    }
  }
  return emitted;
}
