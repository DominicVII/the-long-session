// The Charter and Historical Annals of the United Nations:
// Canonical preamble, seven articles, live signatory roll (the Republic plus every
// live founding and risen state from foreign_nations.js as-is), and persistent
// ledgers for General Assembly & Security Council resolutions, rostrum speeches,
// and registered treaties. Deterministic, zero per-frame allocations.
import { el, dateOf } from '../util.js';
import { listForeignNations, NATIONS, FOUNDING, titleFor } from './foreign_nations.js';

const MAX_RES = 120;
const MAX_SPEECH = 80;
const MAX_TREATY = 60;

export const UN_CHARTER = Object.freeze({
  title: 'Charter of the United Nations',
  short: 'The UN Charter',
  seat: 'United Nations Headquarters, Esopus Riverfront',
  preamble:
    'We, the sovereign peoples and realms assembled at Esopus, establish this United Nations to keep the peace by open counsel, to honor the integrity of every signatory state as it stands, to register every compact in plain view, and to settle disputes by law before the sword.',
  articles: Object.freeze([
    {
      num: 'Article I',
      title: 'Sovereign Equality',
      text: 'Every member state enters the United Nations on equal legal footing. No organ of the Assembly may alter the internal constitution, succession, or domestic law of a member state without its own lawful ratification.',
    },
    {
      num: 'Article II',
      title: 'The General Assembly',
      text: 'All recognized founding and risen states sit in the General Assembly, each holding one voice and one vote. The Assembly debates questions of trade, navigation, relief, and international conduct, and adopts recommendations by majority roll call.',
    },
    {
      num: 'Article III',
      title: 'The Security Council',
      text: 'The Security Council bears primary charge for the maintenance of peace, ceasefires, sanctions, and maritime security. Binding Council mandates require affirmative assent and stand blocked if any permanent member casts a formal veto.',
    },
    {
      num: 'Article IV',
      title: 'Open Registry of Treaties',
      text: 'Every bilateral or multilateral treaty concluded between member states shall be filed in the United Nations Register. Secret compacts carry no standing before the Assembly or the Council.',
    },
    {
      num: 'Article V',
      title: 'The Rostrum and the Annals',
      text: 'Every address spoken from the General Assembly rostrum, every resolution brought to a vote, and every roll call or veto shall be entered verbatim into the permanent Annals of the United Nations.',
    },
    {
      num: 'Article VI',
      title: 'Admission of Risen States',
      text: 'Any newly risen polity that establishes lawful governance and diplomatic recognition takes its seat in the General Assembly upon entry in the Signatory Roll, carrying its own envoy, tongue, and posture as-is.',
    },
    {
      num: 'Article VII',
      title: 'Lawful Ratification',
      text: 'Resolutions of the General Assembly express the judgment of the assembled nations. Where a measure touches domestic taxation, arms, or territory, it takes effect within a member state only upon constitutional ratification at home.',
    },
  ]),
});

const fmtDay = (G, d) => {
  if (!d || d <= 0) return 'Founding';
  try {
    const dt = dateOf(d);
    return dt?.text ? `Day ${d} (${dt.text})` : `Day ${d}`;
  } catch {
    return `Day ${d}`;
  }
};

export function unMemberStates(G) {
  const repName = G?.seed?.nation?.name || 'The Republic';
  const dip = G?.career?.s?.dip || {};
  const members = [
    {
      id: 'republic',
      name: repName,
      role: 'Host & Founding Member',
      chamber: 'SC',
      permanent: true,
      live: true,
      ambassadorTitle: G?.title || 'Head of State',
      standing: null,
      atWar: false,
    },
  ];
  const seen = new Set(['republic']);
  for (const n of listForeignNations(G)) {
    if (!n?.live || seen.has(n.id)) continue;
    seen.add(n.id);
    const isFounding = FOUNDING.includes(n.id);
    const rel = dip[n.id] || dip[n.geoId] || null;
    const nat = NATIONS[n.id];
    let amb = 'Ambassador';
    try {
      amb = titleFor(n.id, 'ambassador') || 'Ambassador';
    } catch {
      amb = 'Ambassador';
    }
    members.push({
      id: n.id,
      name: n.name || nat?.name || n.id,
      role: isFounding ? 'Founding Signatory' : 'Admitted Risen State',
      chamber: isFounding ? 'SC' : 'GA',
      permanent: isFounding,
      live: true,
      from: n.from || null,
      ambassadorTitle: amb,
      standing: typeof rel?.rel === 'number' ? Math.round(rel.rel) : (typeof rel?.standing === 'number' ? Math.round(rel.standing) : null),
      atWar: !!(rel?.war || rel?.atWar),
    });
  }
  return members;
}

export function unAnnalsOf(G) {
  const s = (G.career ||= {}).s ||= {};
  const day = s.day || 1;
  const A = (s.unAnnals && typeof s.unAnnals === 'object') ? s.unAnnals : (s.unAnnals = {});
  if (!A.charterDay) A.charterDay = day;
  if (!Array.isArray(A.resolutions)) A.resolutions = [];
  if (!Array.isArray(A.speeches)) A.speeches = [];
  if (!Array.isArray(A.treaties)) A.treaties = [];
  if (!Array.isArray(A.signatories)) A.signatories = [];
  if (!Array.isArray(A.vetoes)) A.vetoes = [];
  if (!Array.isArray(A.complianceReports)) A.complianceReports = [];
  if (!Array.isArray(A.committeeReports)) A.committeeReports = [];
  if (typeof A.seq !== 'number') A.seq = A.resolutions.length;

  const existing = new Set(A.signatories.map((x) => x.id));
  for (const m of unMemberStates(G)) {
    if (!existing.has(m.id)) {
      A.signatories.push({ id: m.id, name: m.name, role: m.role, joined: day });
      existing.add(m.id);
    }
  }
  return A;
}

export function recordUNResolution(G, res = {}) {
  if (!G || !res) return null;
  const A = unAnnalsOf(G);
  const day = res.day ?? G.career?.s?.day ?? 1;
  const chamber = String(res.chamber || 'GA').toUpperCase() === 'SC' ? 'SC' : 'GA';
  const code = res.code || `UN-${chamber}-${String(++A.seq).padStart(3, '0')}`;
  const entry = {
    code,
    chamber,
    day,
    title: String(res.title || 'Untitled Resolution').slice(0, 140),
    sponsor: String(res.sponsor || G?.seed?.nation?.name || 'The Republic').slice(0, 80),
    outcome: String(res.outcome || 'recorded').toLowerCase(),
    aye: Number.isFinite(res.aye) ? res.aye : 0,
    nay: Number.isFinite(res.nay) ? res.nay : 0,
    abstain: Number.isFinite(res.abstain) ? res.abstain : 0,
    vetoBy: res.vetoBy ? String(res.vetoBy).slice(0, 80) : null,
    summary: res.summary ? String(res.summary).slice(0, 260) : '',
  };
  const idx = A.resolutions.findIndex((x) => x.code === code && x.day === day);
  if (idx >= 0) A.resolutions[idx] = entry;
  else A.resolutions.unshift(entry);
  if (A.resolutions.length > MAX_RES) A.resolutions.length = MAX_RES;
  G.career?.log?.(
    `UN ${chamber === 'SC' ? 'Security Council' : 'General Assembly'} ${code} (“${entry.title}”): ${entry.outcome} (${entry.aye} aye, ${entry.nay} nay, ${entry.abstain} abstain${entry.vetoBy ? `; vetoed by ${entry.vetoBy}` : ''}).`,
    'town',
  );
  return entry;
}

export function recordUNSpeech(G, speech = {}) {
  if (!G || !speech) return null;
  const A = unAnnalsOf(G);
  const day = speech.day ?? G.career?.s?.day ?? 1;
  const entry = {
    day,
    chamber: String(speech.chamber || 'GA').toUpperCase() === 'SC' ? 'SC' : 'GA',
    speaker: String(speech.speaker || G?.seed?.you?.name || 'Delegate').slice(0, 80),
    nation: String(speech.nation || G?.seed?.nation?.name || 'The Republic').slice(0, 80),
    topic: String(speech.topic || 'Address from the Rostrum').slice(0, 120),
    excerpt: String(speech.excerpt || speech.text || '').trim().slice(0, 320),
  };
  A.speeches.unshift(entry);
  if (A.speeches.length > MAX_SPEECH) A.speeches.length = MAX_SPEECH;
  return entry;
}

export function recordUNTerritoryRuling(G, entry = {}) {
  if (!G || !entry) return null;
  const A = unAnnalsOf(G);
  if (!Array.isArray(A.territories)) A.territories = [];
  const rec = {
    day: entry.day ?? G.career?.s?.day ?? 1,
    kind: String(entry.kind || 'ruling').slice(0, 40),
    province: String(entry.province || 'Frontier').slice(0, 80),
    owner: String(entry.owner || 'Member State').slice(0, 80),
  };
  A.territories.unshift(rec);
  if (A.territories.length > 60) A.territories.length = 60;
  return rec;
}

export function recordUNTreatyFiling(G, filing = {}) {
  if (!G || !filing) return null;
  const A = unAnnalsOf(G);
  const day = filing.day ?? G.career?.s?.day ?? 1;
  const entry = {
    day,
    realm: String(filing.realm || filing.nation || 'Signatory State').slice(0, 80),
    type: String(filing.type || 'Compact').slice(0, 60),
    terms: String(filing.terms || '').slice(0, 220),
  };
  A.treaties.unshift(entry);
  if (A.treaties.length > MAX_TREATY) A.treaties.length = MAX_TREATY;
  return entry;
}

export function unAnnalsSummary(G) {
  const A = unAnnalsOf(G);
  const members = unMemberStates(G);
  // Merge any resolutions/speeches recorded directly on G.career.s.un by js/game/un.js
  const liveUn = G?.career?.s?.un;
  const resList = [...A.resolutions];
  const seenRes = new Set(resList.map((r) => `${r.day}:${r.title}`));
  const srcRes = liveUn?.resolutions || liveUn?.history || [];
  if (Array.isArray(srcRes)) {
    for (const r of srcRes) {
      if (!r || !r.title) continue;
      const key = `${r.day || 0}:${r.title}`;
      if (seenRes.has(key)) continue;
      seenRes.add(key);
      resList.push({
        code: r.code || r.id || 'UN-REC',
        chamber: String(r.chamber || 'GA').toUpperCase() === 'SC' ? 'SC' : 'GA',
        day: r.day || 0,
        title: String(r.title),
        sponsor: String(r.sponsor || 'Member State'),
        outcome: String(r.outcome || r.status || 'recorded').toLowerCase(),
        aye: r.aye ?? r.votes?.aye ?? 0,
        nay: r.nay ?? r.votes?.nay ?? 0,
        abstain: r.abstain ?? r.votes?.abstain ?? 0,
        vetoBy: r.vetoBy || null,
        summary: r.summary || '',
      });
    }
  }
  const speechList = [...A.speeches];
  const seenSp = new Set(speechList.map((x) => `${x.day}:${x.speaker}:${x.topic}`));
  const srcSp = liveUn?.speeches || [];
  if (Array.isArray(srcSp)) {
    for (const sp of srcSp) {
      if (!sp) continue;
      const key = `${sp.day || 0}:${sp.speaker || ''}:${sp.topic || ''}`;
      if (seenSp.has(key)) continue;
      seenSp.add(key);
      speechList.push({
        day: sp.day || 0,
        chamber: String(sp.chamber || 'GA').toUpperCase() === 'SC' ? 'SC' : 'GA',
        speaker: String(sp.speaker || 'Delegate'),
        nation: String(sp.nation || ''),
        topic: String(sp.topic || 'Rostrum Address'),
        excerpt: String(sp.excerpt || sp.text || '').slice(0, 320),
      });
    }
  }
  return {
    charterDay: A.charterDay,
    members,
    resolutions: resList.slice(0, MAX_RES),
    speeches: speechList.slice(0, MAX_SPEECH),
    treaties: A.treaties.slice(0, MAX_TREATY),
  };
}

export function unAnnalsView(G, container) {
  const sum = unAnnalsSummary(G);
  const sec = (t) => el('h3', { style: { margin: '14px 0 6px', fontSize: '13px', letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.72 } }, t);

  container.append(
    el('p', { style: { fontStyle: 'italic', lineHeight: '1.5', borderLeft: '3px solid #9d8b63', paddingLeft: '10px', margin: '8px 0 12px' } }, UN_CHARTER.preamble),
    sec(`Signatory Roll (${sum.members.length} seated states)`),
  );
  const roll = el('ul', { style: { margin: '4px 0 10px', paddingLeft: '18px' } });
  for (const m of sum.members) {
    const bits = [m.role, m.permanent ? 'Security Council' : 'General Assembly'];
    if (m.standing !== null) bits.push(`standing ${m.standing}`);
    if (m.atWar) bits.push('at war');
    roll.append(el('li', null, el('b', null, m.name), ' · ', bits.join(' · ')));
  }
  container.append(roll, sec('Articles of the Charter'));
  for (const art of UN_CHARTER.articles) {
    container.append(
      el('p', { style: { margin: '6px 0', lineHeight: '1.45' } }, el('b', null, `${art.num} — ${art.title}. `), art.text),
    );
  }

  container.append(sec(`Annals of Resolutions (${sum.resolutions.length})`));
  if (!sum.resolutions.length) {
    container.append(el('p', { style: { opacity: 0.75 } }, 'No resolutions have been entered in the Annals yet. Every General Assembly and Security Council roll call is recorded here as it closes.'));
  } else {
    const ul = el('ul', { style: { margin: '4px 0 10px', paddingLeft: '18px' } });
    for (const r of sum.resolutions.slice(0, 20)) {
      const tally = `${r.aye}–${r.nay}${r.abstain ? `–${r.abstain}` : ''}${r.vetoBy ? ` · vetoed by ${r.vetoBy}` : ''}`;
      ul.append(el('li', null, el('b', null, `${r.code} · ${r.title}`), ` (${r.chamber}, ${fmtDay(G, r.day)}) — ${r.outcome} [${tally}]`));
    }
    container.append(ul);
  }

  container.append(sec(`Rostrum Addresses (${sum.speeches.length})`));
  if (!sum.speeches.length) {
    container.append(el('p', { style: { opacity: 0.75 } }, 'No rostrum addresses are on file yet.'));
  } else {
    const ul = el('ul', { style: { margin: '4px 0 10px', paddingLeft: '18px' } });
    for (const sp of sum.speeches.slice(0, 15)) {
      ul.append(el('li', null, el('b', null, `${sp.speaker}`), sp.nation ? ` (${sp.nation})` : '', ` · ${fmtDay(G, sp.day)} — `, sp.excerpt || sp.topic));
    }
    container.append(ul);
  }

  if (sum.treaties.length) {
    container.append(sec(`Registered Treaties (${sum.treaties.length})`));
    const ul = el('ul', { style: { margin: '4px 0 10px', paddingLeft: '18px' } });
    for (const t of sum.treaties.slice(0, 15)) {
      ul.append(el('li', null, el('b', null, `${t.realm} · ${t.type}`), ` (${fmtDay(G, t.day)})`, t.terms ? ` — ${t.terms}` : ''));
    }
    container.append(ul);
  }
}

export function unCharterSheet(G) {
  return G.ui.sheet((doc, done) => {
    doc.append(
      el('div', { class: 'kick' }, UN_CHARTER.seat),
      el('h2', null, UN_CHARTER.title),
    );
    unAnnalsView(G, doc);
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => done('close') }, 'Close the Charter')));
  });
}

// ---- Additive UN Depth: Main Committees, Full Resolution Text, Veto/Compliance/Committee Annals ----
const MAX_VETO_ANNALS = 40;
const MAX_COMPLIANCE_ANNALS = 60;
const MAX_COMMITTEE_ANNALS = 60;

export const UN_MAIN_COMMITTEES = Object.freeze({
  first:  { id: 'first',  num: 'First Committee',  name: 'Disarmament and International Security', kinds: ['ceasefire', 'arms', 'peacekeeping'] },
  second: { id: 'second', num: 'Second Committee', name: 'Economic and Financial Affairs',         kinds: ['maritime', 'tariff', 'sanctions'] },
  third:  { id: 'third',  num: 'Third Committee',  name: 'Social, Humanitarian and Relief',        kinds: ['corridor'] },
  fourth: { id: 'fourth', num: 'Fourth Committee', name: 'Territorial and Border Settlement',      kinds: ['border'] },
  sixth:  { id: 'sixth',  num: 'Sixth Committee',  name: 'Legal and Charter Affairs',              kinds: ['sovereignty', 'guarantee'] },
});

export function committeeForKind(kind) {
  for (const c of Object.values(UN_MAIN_COMMITTEES)) {
    if (c.kinds.includes(kind)) return c;
  }
  return UN_MAIN_COMMITTEES.sixth;
}

export function generateResolutionText(G, res = {}) {
  const day = res.day ?? G?.career?.s?.day ?? 1;
  const sessionNo = Math.max(1, Math.floor((day - 1) / 365) + 1);
  const chamber = String(res.chamber || 'GA').toUpperCase() === 'SC' ? 'SC' : 'GA';
  const seq = String(res.id || res.code || '1').replace(/[^0-9]/g, '') || '1';
  const docNumber = chamber === 'SC' ? `S/RES/${seq} (Sess. ${sessionNo})` : `A/RES/${sessionNo}/${seq}`;
  const cmte = committeeForKind(res.kind);
  const sponsorName = res.sponsorName || (res.sponsor === 'us' ? (G?.seed?.nation?.name || 'The Republic') : (NATIONS[res.sponsor]?.name || res.sponsor || 'The Republic'));
  const targetName = res.targetName || (res.target ? (NATIONS[res.target]?.name || res.target) : 'all member states');
  const againstName = res.againstName || (res.against ? (NATIONS[res.against]?.name || res.against) : null);
  const organ = chamber === 'SC' ? 'The Security Council' : 'The General Assembly';
  const title = res.title || 'Resolution on International Peace and Order';

  const preambular = [
    `Guided by the purposes and principles of the Charter of the United Nations signed at Esopus, and reaffirming the sovereign equality of every member state under Article I,`,
    `Recalling prior resolutions entered into the Annals of the United Nations concerning ${cmte.name.toLowerCase()},`,
    againstName
      ? `Expressing grave concern over the continuing tensions between ${targetName} and ${againstName} and their consequences for regional stability and commerce,`
      : `Bearing in mind the vital interest of ${targetName} and the assembled member states in lawful order and open dealing,`,
    `Noting the report of the ${cmte.num} (${cmte.name}) and the representations laid before the ${chamber === 'SC' ? 'Council' : 'Assembly'} by ${sponsorName},`,
  ];

  const operativeByKind = {
    ceasefire: [
      `Calls upon ${targetName}${againstName ? ` and ${againstName}` : ''} to observe an immediate and unconditional cessation of hostilities on land and sea;`,
      `Directs all military commanders to disengage along existing lines within seventy-two hours and permit neutral observers safe passage;`,
      `Requests the Secretary-General to convene bilateral peace talks at Esopus and report compliance within fifteen days;`,
    ],
    peacekeeping: [
      `Authorizes the deployment of a neutral United Nations Peacekeeping Force to establish and patrol a demilitarized buffer zone affecting ${targetName};`,
      `Mandates that all armed parties withdraw heavy ordnance beyond the demarcated line for a period of one hundred eighty days;`,
      `Requests member states to furnish logistics and observer detachments under the Charter flag;`,
    ],
    border: [
      `Recognizes and enters into the Open Registry of the United Nations the lawful frontier settlement pertaining to ${targetName}${againstName ? ` and ${againstName}` : ''};`,
      `Calls upon all signatories to respect the demarcated boundary and submit any local dispute to peaceful arbitration;`,
      `Directs the Secretariat to record this territorial ruling in the permanent Annals and World Atlas;`,
    ],
    sanctions: [
      `Decides that member states shall impose targeted commercial and arms restrictions upon ${targetName} until full compliance with Charter obligations is verified;`,
      `Exempts grain, medicine, and humanitarian relief shipments inspected under United Nations seal;`,
      `Establishes a Sanctions Monitoring Panel to review compliance every thirty days;`,
    ],
    maritime: [
      `Reaffirms the freedom of navigation and innocent passage across all high seas, straits, and commercial sea lanes;`,
      `Calls upon coastal and maritime powers to refrain from arbitrary seizures, blockades, or discriminatory harbour dues;`,
      `Encourages joint hydrographic charting and anti-piracy patrols registered with the Secretariat;`,
    ],
    corridor: [
      `Establishes a protected grain and humanitarian relief corridor for civilian populations affected by dearth or displacement;`,
      `Urges all member states to guarantee unimpeded transit for relief convoys bearing United Nations credentials;`,
      `Requests periodic accounting of grain tonnage and refugee assistance delivered under this mandate;`,
    ],
    tariff: [
      `Recommends a mutual tariff truce and ceiling on emergency customs surcharges among signatory states;`,
      `Invites the Economic Committee to publish a quarterly schedule of fair-dealing commercial benchmarks;`,
      `Affirms that reciprocal trade concessions shall be filed openly under Article IV of the Charter;`,
    ],
    arms: [
      `Calls upon member states to observe verifiable restraint in the expansion of offensive armaments and naval tonnage;`,
      `Invites signatory powers to file annual declarations of standing forces with the First Committee;`,
      `Encourages bilateral confidence-building inspections along shared frontiers;`,
    ],
    guarantee: [
      `Affirms the collective commitment of the Security Council to uphold the territorial integrity and political independence of ${targetName};`,
      `Declares that any armed violation of ${targetName}'s recognized borders shall trigger immediate emergency consultation of the Council;`,
      `Calls upon neighbouring powers to register non-aggression assurances under Article IV;`,
    ],
  };

  const opCore = operativeByKind[res.kind] || [
    `Reaffirms the sovereign rights and lawful obligations of ${targetName} and every signatory state under the Charter;`,
    `Calls upon member states to settle all pending disputes through open counsel, mediation, or arbitration;`,
    `Directs that all compacts concluded pursuant to this resolution be filed in the Open Registry;`,
  ];
  const operative = [
    ...opCore,
    `Requests the Secretary-General to monitor adherence to this resolution and enter a formal compliance audit into the Annals within thirty days;`,
    `Decides to remain actively seized of the matter.`,
  ].map((line, i) => `${i + 1}. ${line}`);

  return {
    docNumber,
    organ,
    chamber,
    sessionNo,
    day,
    title,
    committee: { id: cmte.id, num: cmte.num, name: cmte.name },
    sponsor: sponsorName,
    target: targetName,
    preambular,
    operative,
    complianceDueDay: day + 30,
    fullText: `${docNumber} — ${title}\n${organ},\n${preambular.join('\n')}\n${operative.join('\n')}`,
  };
}

export function recordUNVeto(G, entry = {}) {
  if (!G || !entry) return null;
  const A = unAnnalsOf(G);
  const rec = {
    day: entry.day ?? G.career?.s?.day ?? 1,
    code: String(entry.code || 'SC-RES').slice(0, 40),
    title: String(entry.title || 'Resolution').slice(0, 140),
    vetoBy: String(entry.vetoBy || 'Permanent Member').slice(0, 80),
    reason: String(entry.reason || 'Vital national security interest invoked under Article III.').slice(0, 260),
  };
  A.vetoes.unshift(rec);
  if (A.vetoes.length > MAX_VETO_ANNALS) A.vetoes.length = MAX_VETO_ANNALS;
  return rec;
}

export function recordUNComplianceReport(G, entry = {}) {
  if (!G || !entry) return null;
  const A = unAnnalsOf(G);
  const rec = {
    day: entry.day ?? G.career?.s?.day ?? 1,
    code: String(entry.code || 'UN-RES').slice(0, 40),
    title: String(entry.title || 'Resolution').slice(0, 140),
    target: String(entry.target || 'Member States').slice(0, 80),
    status: String(entry.status || 'compliant').slice(0, 32),
    note: String(entry.note || '').slice(0, 240),
  };
  A.complianceReports.unshift(rec);
  if (A.complianceReports.length > MAX_COMPLIANCE_ANNALS) A.complianceReports.length = MAX_COMPLIANCE_ANNALS;
  return rec;
}

export function recordUNCommitteeReport(G, entry = {}) {
  if (!G || !entry) return null;
  const A = unAnnalsOf(G);
  const rec = {
    day: entry.day ?? G.career?.s?.day ?? 1,
    code: String(entry.code || 'UN-RES').slice(0, 40),
    committee: String(entry.committee || 'Main Committee').slice(0, 80),
    aye: Number.isFinite(entry.aye) ? entry.aye : 0,
    nay: Number.isFinite(entry.nay) ? entry.nay : 0,
    amendment: String(entry.amendment || '').slice(0, 180),
  };
  A.committeeReports.unshift(rec);
  if (A.committeeReports.length > MAX_COMMITTEE_ANNALS) A.committeeReports.length = MAX_COMMITTEE_ANNALS;
  return rec;
}
