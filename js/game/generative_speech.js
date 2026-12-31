import { academicWordCount } from './academic_lexicon.js';
// JAP-88 · Generative speech: every citizen speaks in their own words, with no live model needed.
//
// Part of the Jupiter Sentience: people here are not handed lines. Each utterance is composed, word by word and
// clause by clause, out of the speaker's own inner life — their drives (goal, fear, need), their memories and
// thoughts, their conscience (creed, conviction), their temperament, their work, and what is around them right now
// (place, hour, weather, the bill before the House, prices, the League, what the person in front of them just said).
// A broad structured lexicon (speech_lexicon.js) supplies the vocabulary; a grammatical realizer supplies
// agreement, articles, tense and register; an in-memory anti-repetition ring keeps anyone from looping.
// Nothing of this is written to the save: the speech memory lives only while the page is open.
// When a live model IS connected, the live path is untouched; this engine answers only when the model is not there.
import { NOUNS, ADJS, VERBS, VERBS_WIDE, ADVS, DISCOURSE, IDIOMS, TIMES } from './speech_lexicon.js';
import { ensureCitizenMind, selectTopicForContext, inferSetting } from './citizen_mind.js';

// ------------------------------------------------------------------ lexicon parsing
const parseTagged = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [w, d = '', r = 'n', t = '0'] = l.split('|'); return { w, d: d.split(' ').filter(Boolean), r, s: t }; });
const LEX = {
  nouns: parseTagged(NOUNS), adjs: parseTagged(ADJS), verbs: parseTagged(VERBS),
  wide: VERBS_WIDE.split(' ').filter(Boolean), advs: ADVS.split(' ').filter(Boolean), idioms: parseTagged(IDIOMS),
};
export function lexiconStats() {
  const all = new Set();
  for (const k of ['nouns', 'adjs', 'verbs']) for (const e of LEX[k]) all.add(e.w);
  for (const w of LEX.wide) all.add(w); for (const w of LEX.advs) all.add(w);
  for (const a of Object.values(DISCOURSE)) for (const p of a) for (const w of String(p).toLowerCase().match(/[a-z']+/g) || []) all.add(w);
  for (const e of LEX.idioms) for (const w of e.w.split(' ')) all.add(w);
  const academic = academicWordCount(); let newA = 0;
  for (const w of academic) {
    if (!all.has(w)) newA++;
  }
  for (const w of academic) all.add(w);
  return { academicWords: academic.size, academicOnlyNewWords: newA, nouns: LEX.nouns.length, adjectives: LEX.adjs.length, verbsTagged: LEX.verbs.length, verbsWide: LEX.wide.length, adverbs: LEX.advs.length, idioms: LEX.idioms.length, distinctWords: all.size };
}

export const DOMAINS = ['civ', 'eco', 'mil', 'spo', 'wea', 'nei', 'law', 'sci', 'fam', 'phi', 'wrk', 'foo', 'new'];
const DOMAIN_WORDS = {
  civ: /\b(bill|act|vote|voting|law|house|senate|session|committee|party|election|campaign|politic\w*|government|capitol|floor|whip|caucus|reform|tax\w*|budget|policy|congress|member|representative|senator|governor|republic)\b/,
  eco: /\b(price\w*|money|bread|market\w*|trade|cost\w*|wage\w*|rent|grain|exchange|coin|guilder\w*|debt|buy|sell|paid|pay|business|shop|econom\w*|tariff\w*|profit|poor|rich|expensive|dear)\b/,
  mil: /\b(army|navy|soldier\w*|cadet\w*|academy|officer\w*|drill|uniform|rank|military|parade|barracks|war|troops?|service|regiment|command|sergeant|colonel)\b/,
  spo: /\b(league|match|game|team|score|stadium|ground|play|played|season|football|baseball|race|racing|grand prix|tron|win|won|lost|lose|fan|cup|championship)\b/,
  wea: /\b(weather|rain\w*|storm\w*|snow\w*|cold|hot|wind\w*|sun\w*|cloud\w*|fog|frost|flood\w*|river|winter|summer|spring|autumn|sky)\b/,
  nei: /\b(street|town|neighbour\w*|neighbo\w*|city|district|home|house|road|bridge|park|village|square|tram|live|living)\b/,
  law: /\b(court\w*|judge\w*|justice|trial|jury|verdict|crime|police|legal|lawyer|guilty|innocent|case|law)\b/,
  sci: /\b(science|engine|research|study|experiment\w*|theor\w*|proof|math\w*|physic\w*|academy|fellow\w*|scholar\w*|discover\w*|invent\w*|measure\w*)\b/,
  fam: /\b(family|wife|husband|mother|father|son|daughter|child\w*|kids?|brother|sister|home|married|wedding|parents?)\b/,
  phi: /\b(god|faith|believe|hope|dream\w*|ambition|conscience|truth|meaning|purpose|life|soul|right|wrong|honour|honor|principle\w*|future)\b/,
  wrk: /\b(work\w*|job|trade|shift|boss|craft|busy|office|desk|employ\w*|hire|apprentice)\b/,
  foo: /\b(food|eat|eating|lunch|dinner|supper|breakfast|coffee|tea|soup|bread|hungry|café|cafe|meal|cook\w*|pie|ale|beer)\b/,
  new: /\b(news|heard|hear|rumour\w*|rumor\w*|paper|headline\w*|courier|clarion|report\w*|say|saying|said|gossip)\b/,
};

// ------------------------------------------------------------------ small utilities
function hash(str) { let h = 2166136261 >>> 0; str = String(str); for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
const lc1 = (s) => s ? s[0].toLowerCase() + s.slice(1) : s;
const firstName = (s) => String(s || '').trim().split(/\s+/)[0] || '';

// ------------------------------------------------------------------ morphology
const PLURAL_SAME = new Set(['children', 'people', 'police', 'cattle', 'sheep', 'geese', 'fish', 'wages', 'odds', 'stands', 'colours', 'tools', 'beans', 'peas', 'oats', 'shares', 'talks', 'rules', 'orders', 'minutes', 'reeds', 'supplies', 'customs', 'savings', 'means']);
const UNCOUNT = new Set(['bread', 'weather', 'rain', 'snow', 'fog', 'wind', 'sunshine', 'heat', 'cold', 'flour', 'grain', 'wheat', 'coal', 'timber', 'iron', 'steel', 'money', 'trade', 'work', 'news', 'gossip', 'talk', 'justice', 'evidence', 'truth', 'wisdom', 'faith', 'hope', 'courage', 'patience', 'pride', 'freedom', 'peace', 'war', 'music', 'science', 'research', 'progress', 'health', 'traffic', 'furniture', 'advice', 'information', 'honour', 'discipline', 'duty', 'ambition', 'commerce', 'steam', 'electricity', 'medicine', 'wool', 'cloth', 'linen', 'cotton', 'silk', 'salt', 'sugar', 'butter', 'cheese', 'milk', 'tea', 'coffee', 'soup', 'porridge', 'ale', 'beer', 'wine', 'cider', 'cream', 'honey', 'jam', 'bacon', 'beef', 'pork', 'mutton', 'grace', 'luck', 'time', 'homework', 'paperwork', 'laundry', 'washing', 'smoke', 'noise', 'quiet', 'thunder', 'lightning', 'frost', 'ice', 'mist', 'drizzle', 'hail', 'mud', 'land', 'soil', 'poetry', 'literature', 'geometry', 'algebra', 'arithmetic', 'logic', 'chemistry', 'physics', 'biology', 'botany', 'geology', 'anatomy', 'education', 'learning', 'knowledge', 'ignorance', 'happiness', 'sorrow', 'grief', 'anger', 'joy', 'shame', 'guilt', 'envy', 'jealousy', 'mercy', 'nonsense', 'silence', 'darkness', 'fun', 'business', 'commerce', 'inflation', 'speculation', 'patronage', 'spending', 'revenue', 'freight', 'cargo', 'ammunition', 'powder', 'equipment', 'kit', 'tackle', 'gear', 'clothing', 'rain water', 'labour', 'toil', 'craftsmanship', 'workmanship', 'leisure', 'rest', 'sleep', 'food']);
const IRREG_PL = { man: 'men', woman: 'women', child: 'children', foot: 'feet', tooth: 'teeth', mouse: 'mice', person: 'people' };
export function plural(n) {
  if (PLURAL_SAME.has(n)) return n;
  if (IRREG_PL[n]) return IRREG_PL[n];
  if (/[^aeiou]y$/.test(n)) return n.slice(0, -1) + 'ies';
  if (/(s|x|z|ch|sh)$/.test(n)) return n + 'es';
  if (/[^f]fe$/.test(n)) return n.slice(0, -2) + 'ves';
  return n + 's';
}
export function article(np) {
  const w = String(np).trim().split(/\s+/)[0].toLowerCase();
  if (/^(hour|honest|honour|honor|heir|honest)/.test(w)) return 'an';
  if (/^(uni|use|usu|uti|euro|one|once|ubiq)/.test(w)) return 'a';
  return /^[aeiou]/.test(w) ? 'an' : 'a';
}
const isPluralNoun = (n) => PLURAL_SAME.has(n);
const IRREG = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'], have: ['have', 'has', 'have', 'had', 'had', 'had', 'having'], do: ['do', 'does', 'do', 'did', 'did', 'done', 'doing'],
  go: ['go', 'goes', 'go', 'went', 'went', 'gone', 'going'], win: ['win', 'wins', 'win', 'won', 'won', 'won', 'winning'], lose: ['lose', 'loses', 'lose', 'lost', 'lost', 'lost', 'losing'],
  buy: ['buy', 'buys', 'buy', 'bought', 'bought', 'bought', 'buying'], sell: ['sell', 'sells', 'sell', 'sold', 'sold', 'sold', 'selling'], pay: ['pay', 'pays', 'pay', 'paid', 'paid', 'paid', 'paying'],
  rise: ['rise', 'rises', 'rise', 'rose', 'rose', 'risen', 'rising'], fall: ['fall', 'falls', 'fall', 'fell', 'fell', 'fallen', 'falling'], speak: ['speak', 'speaks', 'speak', 'spoke', 'spoke', 'spoken', 'speaking'],
  tell: ['tell', 'tells', 'tell', 'told', 'told', 'told', 'telling'], hear: ['hear', 'hears', 'hear', 'heard', 'heard', 'heard', 'hearing'], see: ['see', 'sees', 'see', 'saw', 'saw', 'seen', 'seeing'],
  think: ['think', 'thinks', 'think', 'thought', 'thought', 'thought', 'thinking'], know: ['know', 'knows', 'know', 'knew', 'knew', 'known', 'knowing'], say: ['say', 'says', 'say', 'said', 'said', 'said', 'saying'],
  come: ['come', 'comes', 'come', 'came', 'came', 'come', 'coming'], take: ['take', 'takes', 'take', 'took', 'took', 'taken', 'taking'], give: ['give', 'gives', 'give', 'gave', 'gave', 'given', 'giving'],
  keep: ['keep', 'keeps', 'keep', 'kept', 'kept', 'kept', 'keeping'], leave: ['leave', 'leaves', 'leave', 'left', 'left', 'left', 'leaving'], feel: ['feel', 'feels', 'feel', 'felt', 'felt', 'felt', 'feeling'],
  find: ['find', 'finds', 'find', 'found', 'found', 'found', 'finding'], hold: ['hold', 'holds', 'hold', 'held', 'held', 'held', 'holding'], stand: ['stand', 'stands', 'stand', 'stood', 'stood', 'stood', 'standing'],
  run: ['run', 'runs', 'run', 'ran', 'ran', 'run', 'running'], sit: ['sit', 'sits', 'sit', 'sat', 'sat', 'sat', 'sitting'], write: ['write', 'writes', 'write', 'wrote', 'wrote', 'written', 'writing'],
  read: ['read', 'reads', 'read', 'read', 'read', 'read', 'reading'], meet: ['meet', 'meets', 'meet', 'met', 'met', 'met', 'meeting'], send: ['send', 'sends', 'send', 'sent', 'sent', 'sent', 'sending'],
  spend: ['spend', 'spends', 'spend', 'spent', 'spent', 'spent', 'spending'], build: ['build', 'builds', 'build', 'built', 'built', 'built', 'building'], bring: ['bring', 'brings', 'bring', 'brought', 'brought', 'brought', 'bringing'],
  teach: ['teach', 'teaches', 'teach', 'taught', 'taught', 'taught', 'teaching'], catch: ['catch', 'catches', 'catch', 'caught', 'caught', 'caught', 'catching'], fight: ['fight', 'fights', 'fight', 'fought', 'fought', 'fought', 'fighting'],
  forget: ['forget', 'forgets', 'forget', 'forgot', 'forgot', 'forgotten', 'forgetting'], get: ['get', 'gets', 'get', 'got', 'got', 'got', 'getting'], grow: ['grow', 'grows', 'grow', 'grew', 'grew', 'grown', 'growing'],
  break: ['break', 'breaks', 'break', 'broke', 'broke', 'broken', 'breaking'], choose: ['choose', 'chooses', 'choose', 'chose', 'chose', 'chosen', 'choosing'], drive: ['drive', 'drives', 'drive', 'drove', 'drove', 'driven', 'driving'],
  eat: ['eat', 'eats', 'eat', 'ate', 'ate', 'eaten', 'eating'], wear: ['wear', 'wears', 'wear', 'wore', 'wore', 'worn', 'wearing'], blow: ['blow', 'blows', 'blow', 'blew', 'blew', 'blown', 'blowing'],
  freeze: ['freeze', 'freezes', 'freeze', 'froze', 'froze', 'frozen', 'freezing'], draw: ['draw', 'draws', 'draw', 'drew', 'drew', 'drawn', 'drawing'], throw: ['throw', 'throws', 'throw', 'threw', 'threw', 'thrown', 'throwing'],
  begin: ['begin', 'begins', 'begin', 'began', 'began', 'begun', 'beginning'], mean: ['mean', 'means', 'mean', 'meant', 'meant', 'meant', 'meaning'], lead: ['lead', 'leads', 'lead', 'led', 'led', 'led', 'leading'],
  understand: ['understand', 'understands', 'understand', 'understood', 'understood', 'understood', 'understanding'], put: ['put', 'puts', 'put', 'put', 'put', 'put', 'putting'], cut: ['cut', 'cuts', 'cut', 'cut', 'cut', 'cut', 'cutting'],
  let: ['let', 'lets', 'let', 'let', 'let', 'let', 'letting'], set: ['set', 'sets', 'set', 'set', 'set', 'set', 'setting'], cost: ['cost', 'costs', 'cost', 'cost', 'cost', 'cost', 'costing'],
  spread: ['spread', 'spreads', 'spread', 'spread', 'spread', 'spread', 'spreading'], shut: ['shut', 'shuts', 'shut', 'shut', 'shut', 'shut', 'shutting'], hit: ['hit', 'hits', 'hit', 'hit', 'hit', 'hit', 'hitting'],
  lend: ['lend', 'lends', 'lend', 'lent', 'lent', 'lent', 'lending'], owe: ['owe', 'owes', 'owe', 'owed', 'owed', 'owed', 'owing'], become: ['become', 'becomes', 'become', 'became', 'became', 'become', 'becoming'],
  bear: ['bear', 'bears', 'bear', 'bore', 'bore', 'borne', 'bearing'], shine: ['shine', 'shines', 'shine', 'shone', 'shone', 'shone', 'shining'], shake: ['shake', 'shakes', 'shake', 'shook', 'shook', 'shaken', 'shaking'],
  swear: ['swear', 'swears', 'swear', 'swore', 'swore', 'sworn', 'swearing'], steal: ['steal', 'steals', 'steal', 'stole', 'stole', 'stolen', 'stealing'], wake: ['wake', 'wakes', 'wake', 'woke', 'woke', 'woken', 'waking'],
  hide: ['hide', 'hides', 'hide', 'hid', 'hid', 'hidden', 'hiding'], ride: ['ride', 'rides', 'ride', 'rode', 'rode', 'ridden', 'riding'], sing: ['sing', 'sings', 'sing', 'sang', 'sang', 'sung', 'singing'],
  swim: ['swim', 'swims', 'swim', 'swam', 'swam', 'swum', 'swimming'], seek: ['seek', 'seeks', 'seek', 'sought', 'sought', 'sought', 'seeking'], strike: ['strike', 'strikes', 'strike', 'struck', 'struck', 'struck', 'striking'],
  sleep: ['sleep', 'sleeps', 'sleep', 'slept', 'slept', 'slept', 'sleeping'], weep: ['weep', 'weeps', 'weep', 'wept', 'wept', 'wept', 'weeping'], lay: ['lay', 'lays', 'lay', 'laid', 'laid', 'laid', 'laying'],
  lie: ['lie', 'lies', 'lie', 'lay', 'lay', 'lain', 'lying'], deal: ['deal', 'deals', 'deal', 'dealt', 'dealt', 'dealt', 'dealing'], feed: ['feed', 'feeds', 'feed', 'fed', 'fed', 'fed', 'feeding'],
  bet: ['bet', 'bets', 'bet', 'bet', 'bet', 'bet', 'betting'], quit: ['quit', 'quits', 'quit', 'quit', 'quit', 'quit', 'quitting'],
};
function s3(v) { if (/(s|x|z|ch|sh|o)$/.test(v)) return v + 'es'; if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + 'ies'; return v + 's'; }
function past(v) { if (/e$/.test(v)) return v + 'd'; if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + 'ied'; if (/^[^aeiou]*[aeiou][bdgklmnprtvz]$/.test(v) && !/[aeiou]{2}[bdgklmnprtvz]$/.test(v)) return v + v.slice(-1) + 'ed'; return v + 'ed'; }
function ing(v) { if (/ie$/.test(v)) return v.slice(0, -2) + 'ying'; if (/[^aeiou]e$/.test(v) && v !== 'be') return v.slice(0, -1) + 'ing'; if (/^[^aeiou]*[aeiou][bdgklmnprtvz]$/.test(v) && !/[aeiou]{2}[bdgklmnprtvz]$/.test(v) && !/[wxy]$/.test(v)) return v + v.slice(-1) + 'ing'; return v + 'ing'; }
// subject kinds: 'I' | 'you' | 'we' | 'they' | 'he' | 'she' | 'it' | '3s' (singular noun) | '3p' (plural noun)
const pluralSubj = (k) => k === 'you' || k === 'we' || k === 'they' || k === '3p';
export function conj(v, subj, tense = 'pres') {
  const ir = IRREG[v];
  if (tense === 'past') return ir ? ir[3] : past(v);
  if (tense === 'ing') return ir ? ir[6] : ing(v);
  if (tense === 'pp') return ir ? ir[5] : past(v);
  if (v === 'be') return subj === 'I' ? 'am' : pluralSubj(subj) ? 'are' : 'is';
  if (ir) return pluralSubj(subj) || subj === 'I' ? ir[0] : ir[1];
  return pluralSubj(subj) || subj === 'I' ? v : s3(v);
}
const PRON = { I: ['I', 'me', 'my', 'mine', 'myself'], you: ['you', 'you', 'your', 'yours', 'yourself'], he: ['he', 'him', 'his', 'his', 'himself'], she: ['she', 'her', 'her', 'hers', 'herself'], it: ['it', 'it', 'its', 'its', 'itself'], we: ['we', 'us', 'our', 'ours', 'ourselves'], they: ['they', 'them', 'their', 'theirs', 'themselves'] };

// ------------------------------------------------------------------ the person: voice, drives, memories
const ROLE_DOMAINS = [
  [/cadet|recruit|officer|sergeant|colonel|commandant|soldier|sailor|midship|marshal|guard|watch|veteran|militia|drill/i, ['mil', 'mil', 'phi']],
  [/justice|judge|lawyer|prosecutor|counsel|sheriff|constable|police|magistrate|court/i, ['law', 'law', 'civ']],
  [/fellow|scholar|professor|tutor|student|teacher|academ|scient|engine/i, ['sci', 'sci', 'phi']],
  [/member|senator|speaker|governor|cabinet|minister|envoy|ambassador|clerk|polit|county chair|alderman|mayor/i, ['civ', 'civ', 'new']],
  [/press|reporter|editor|journalist|courier|newspaperman|columnist/i, ['new', 'new', 'civ']],
  [/trader|broker|merchant|bank|exchange|grain|economist|examiner/i, ['eco', 'eco', 'new']],
  [/baker|cook|grocer|butcher|waiter|café|cafe|innkeep|bartender/i, ['foo', 'foo', 'nei']],
  [/player|athlete|coach|umpire|referee|captain|jockey|ball/i, ['spo', 'spo', 'nei']],
  [/doctor|nurse|physician|surgeon|patient/i, ['sci', 'fam', 'nei']],
  [/farmer|mill|dock|carter|smith|carpenter|mason|tailor|cobbler|seamstress|porter|driver|fisherman|miner|worker|labour/i, ['wrk', 'eco', 'nei']],
  [/pastor|priest|deacon|preacher|minister of the/i, ['phi', 'phi', 'fam']],
  [/shop|store|keeper|stall/i, ['eco', 'nei', 'foo']],
];
const BG_DOMAINS = [[/teacher|physician|nurse|economist/i, 'sci'], [/lawyer|prosecutor|sheriff/i, 'law'], [/farmer|contractor|business|developer/i, 'eco'], [/veteran/i, 'mil'], [/newspaperman/i, 'new'], [/pastor/i, 'phi'], [/union/i, 'wrk'], [/mission/i, 'civ']];

function personOf(G, n) {
  if (!n) return {};
  const p = n.p && typeof n.p === 'object' ? n.p : null;
  if (p && (p.name || p.traits || p.kind)) return p;
  if (n.traits || n.kind || n.lines) return n;
  return p || {};
}
const personaCache = new WeakMap();
export function personaOf(G, n) {
  const p = personOf(G, n);
  const name = p.name || n?.name || n?.title || 'someone';
  const _dayNow = G?.career?.s?.day ?? 0;
  const _cm = ensureCitizenMind(G, n || name, p);
  const _relNow = (n?.id != null && G?.career?.rel) ? (() => { try { return G.career.rel(n.id)[0]; } catch (e) { return p.rel?.[0] ?? 10; } })() : (p.rel?.[0] ?? 10);
  const _sig = `${name}|${_dayNow}|${_cm.convo.count}|${Math.round(_relNow)}|${_cm.emotion.name}`;
  const cached = n && typeof n === 'object' ? personaCache.get(n) : null;
  if (cached && cached._sig === _sig) return cached;
  const seed = hash('voice:' + name + ':' + (p.id ?? n?.id ?? ''));
  const r = mulberry(seed);
  const role = String(n?.role || ''), title = String(n?.title || p.role || ''), bg = String(p.bg || ''), job = String(n?.job?.trade || n?.job?.g?.name || n?.job?.name || n?.job?.place || '');
  const desc = [role, title, bg, job, n?.staff?.title || '', p.kind || ''].join(' ');
  const age = Number(p.kin?.age) || Math.round(22 + r() * 45);
  const tr = p.traits || {};
  const trait = (k, d = 50) => clamp((Number(tr[k] ?? d)) / 100, 0, 1);
  let formality = p.voice?.register === 'formal' ? 0.78 : p.voice?.register === 'folksy' ? 0.28 : 0.5;
  if (/justice|judge|senator|envoy|ambassador|professor|commandant|colonel|speaker|cabinet/i.test(desc)) formality += 0.18;
  if (/guard|officer|cadet|staff/i.test(desc)) formality += 0.08;
  if (/dock|carter|miner|porter|driver|farmer/i.test(desc)) formality -= 0.12;
  if (age > 60) formality += 0.06; if (age < 25) formality -= 0.08;
  formality = clamp(formality + (r() - 0.5) * 0.12, 0.05, 0.97);
  const blunt = p.voice?.candor === 'blunt', evasive = p.voice?.candor === 'evasive';
  const verbosity = clamp(0.35 + (1 - trait('discretion')) * 0.3 + trait('vanity') * 0.2 + (r() - 0.5) * 0.2, 0.1, 1);
  const mood = Number(G?.career?.s?.mood);
  const optimism = clamp(0.5 + (Number.isFinite(mood) ? mood / 200 : 0) + (trait('temper') - 0.5) * -0.2 + (r() - 0.5) * 0.4, 0.05, 0.95);
  const breadth = clamp(0.35 + (/sci|law|fellow|professor|justice|scholar|teacher|physician|economist|newspaperman/.test(desc) ? 0.35 : 0) + (/member|senator|clerk|envoy/.test(desc) ? 0.2 : 0) + formality * 0.15 + (r() - 0.5) * 0.15, 0.1, 1);
  const doms = [];
  for (const [re, ds] of ROLE_DOMAINS) if (re.test(desc)) { doms.push(...ds); break; }
  for (const [re, d] of BG_DOMAINS) if (re.test(bg)) doms.push(d);
  if (p.life?.team || p.life?.sport) doms.push('spo');
  if (p.kin?.kids?.length) doms.push('fam');
  if (p.creed && p.creed !== 'none') doms.push('phi');
  doms.push(pick(r, DOMAINS), pick(r, ['nei', 'fam', 'foo', 'wea', 'phi']));
  if (!doms.length) doms.push('nei');
  let rel = p.rel?.[0] ?? 10;
  if (n?.id != null && G?.career?.rel) { try { rel = G.career.rel(n.id)[0]; } catch (e) { } }
  const clean = (t) => String(t || '').replace(/\bthemselves\b/g, 'myself').replace(/\btheir\b/g, 'my').replace(/\bthey\b/g, 'I').replace(/\bthem\b/g, 'me').replace(/\bI (is|are|was going to be)\b/g, 'I am').replace(/[“”"][^“”"]*[“”"]/g, '').replace(/@\w+/g, '').replace(/\s+/g, ' ').trim();
  const memTexts = [];
  for (const m of [...(p.thoughts || []), ...(p.experiences || []), ...(p.mem || [])].slice(0, 12)) { const t = clean(typeof m === 'string' ? m : m?.t); if (t.length > 14 && t.length < 170 && !/\u2026/.test(t)) memTexts.push(t); }
  // Fold recent conversation turns and episodic memories from citizen_mind & talkMem
  for (const tr of (_cm.convo?.turns || []).slice(-4)) { if (tr?.topic) memTexts.unshift(`we spoke on Day ${tr.day} about ${tr.topic}`); }
  const _tm = G?.career?.s?.talkMem?.[String(n?.id ?? name)];
  if (Array.isArray(_tm) && _tm.length) { const lastU = [..._tm].reverse().find((x) => x.r === 'u'); if (lastU?.c) memTexts.unshift('you mentioned ' + clean(lastU.c).slice(0, 90)); }
  const persona = {
    _sig, name, first: firstName(name), seed, day: _dayNow,
    role, title, bg, job, desc, age, formality, blunt, evasive, verbosity, optimism, breadth,
    domains: doms, conviction: trait('conviction'), ambition: trait('ambition'), temper: trait('temper'), loyalty: trait('loyalty'), vanity: trait('vanity'), discretion: trait('discretion'),
    goal: clean(p.goal?.t), fear: clean(p.fear?.t), need: clean(p.need), will: clean(p.will?.line),
    memories: memTexts, town: p.lines?.town || p.state || '', party: p.party || n?.party || '', creed: p.creed || '',
    kin: p.kin || null, life: p.life || null, rel,
    idio: Array.isArray(p.voice?.idio) ? p.voice.idio.filter((x) => typeof x === 'string' && x.length < 24) : [],
    doing: String(n?.doing || ''),
    workplace: String(n?.job?.place || ''), trade: String(n?.job?.trade || ''), homePlace: String(n?.job?.home || ''),
    bio: String(p.lines?.bio || '').slice(0, 220), kids: Array.isArray(p.kin?.kids) ? p.kin.kids.length : 0,
  };
  if (n && typeof n === 'object') personaCache.set(n, persona);
  return persona;
}

// ------------------------------------------------------------------ the world right now
const ROOM_NAMES = [[/capitol|house|chamber|rotunda|committee|cloak|floor/i, 'the Capitol'], [/academy|college|barrack|naval|campus/i, 'the Academy'], [/stadium|ground|field/i, 'the Ground'], [/exchange|grain|pit|bourse/i, 'the Exchange'], [/shop|store|market/i, 'the shop'], [/hospital|clinic|ward/i, 'the hospital'], [/cafe|café|tavern|inn/i, 'the café'], [/court/i, 'the court'], [/church|parish/i, 'the parish'], [/district|esopus|town|city|street/i, 'town'], [/home/i, 'home']];
function placeOf(G, n) {
  const k = String(n?.roomKey || G?.room?.key || G?.room?.name || '');
  for (const [re, nm] of ROOM_NAMES) if (re.test(k)) return nm;
  return 'here';
}
export function worldOf(G, n) {
  const s = G?.career?.s || {};
  const minute = ((G?.clock?.minute ?? 720) % 1440 + 1440) % 1440, hour = Math.floor(minute / 60);
  const tod = hour < 5 || hour >= 22 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const weather = String(G?.sky?.wKey || G?.seed?.wx?.k || '').toLowerCase();
  const season = String(G?.sky?.season || G?.seed?.wx?.s || '').toLowerCase();
  const bill = s.bill && !s.whip?.result ? s.bill : null;
  const bread = Number(s.bread);
  const L = s.league, R = L?.results?.[0], T = L?.teams;
  let league = null;
  try { if (R && T && T[R.a] && T[R.b] && Array.isArray(R.sc)) { const aw = R.sc[0] >= R.sc[1]; league = { a: T[R.a].name, b: T[R.b].name, w: aw ? T[R.a].name : T[R.b].name, l: aw ? T[R.b].name : T[R.a].name, hi: Math.max(...R.sc), lo: Math.min(...R.sc), draw: R.sc[0] === R.sc[1] }; } } catch (e) { }
  let gossip = [];
  try { const g = s.gossip?.items || []; gossip = g.map((it) => String(it.t || '')).filter((t) => t.length > 8 && t.length < 160).slice(0, 6); } catch (e) { }
  const journal = (s.journal || []).slice(0, 3).map((j) => String(j.t || '')).filter(Boolean);
  return {
    day: s.day || 1, hour, tod, weather, season, wet: /rain|storm|snow|drizzle/.test(weather),
    bill: bill ? { title: String(bill.title || 'the bill'), domain: String(bill.domain || ''), stage: String(bill.stage || '') } : null,
    bread: Number.isFinite(bread) ? bread : null, flood: Number(s.flood) || 0, league, gossip, journal,
    place: placeOf(G, n), address: G?.address || 'sir',
  };
}

// ------------------------------------------------------------------ anti-repetition: in memory only, never saved
const RING = 420;
const recentGlobal = [];
const recentHeads = [];
const recentTri = new Map();
const recentByNpc = new Map();
const stats = { spoken: 0, retries: 0, relaxed: 0 };
const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const toks = (t) => norm(t).split(' ').filter(Boolean);
const STOP = new Set('the a an and or but of to in on at for with is are was were be been it its this that these those i you he she we they my your his her our their me him them us do does did have has had not no so as by from if then than there here what who which how when where will would can could should just very about into over up out all any some'.split(' '));
function trigrams(t) { const w = toks(t), out = []; for (let i = 0; i + 2 < w.length; i++) out.push(w[i] + ' ' + w[i + 1] + ' ' + w[i + 2]); return out; }
function fingerprint(t) { return toks(t).filter((w) => w.length > 3 && !STOP.has(w)).sort().join(' '); }
function remember(npcKey, text) {
  const s = norm(text); recentGlobal.push(s); for (const g of trigrams(s)) recentTri.set(g, (recentTri.get(g) || 0) + 1);
  recentHeads.push(toks(s).slice(0, 3).join(' '));
  if (recentGlobal.length > RING) { const old = recentGlobal.shift(); recentHeads.shift(); for (const g of trigrams(old)) { const c = (recentTri.get(g) || 1) - 1; if (c <= 0) recentTri.delete(g); else recentTri.set(g, c); } }
  const mine = recentByNpc.get(npcKey) || []; mine.push(s); if (mine.length > 40) mine.shift(); recentByNpc.set(npcKey, mine);
  if (recentByNpc.size > 600) recentByNpc.delete(recentByNpc.keys().next().value);
  stats.spoken++;
}
function repetitionScore(npcKey, text) {
  const s = norm(text); if (!s) return 99;
  if (recentGlobal.includes(s)) return 99;
  const mine = recentByNpc.get(npcKey) || [];
  if (mine.includes(s)) return 99;
  let score = 0;
  const head = toks(s).slice(0, 3).join(' ');
  if (recentHeads.slice(-12).includes(head)) score += 3;
  else if (recentHeads.includes(head)) score += 1;
  const tg = trigrams(s); let shared = 0; for (const g of tg) if (recentTri.has(g)) shared++;
  if (tg.length) score += (shared / tg.length) * 6;
  const fp = fingerprint(s);
  if (fp && mine.slice(-12).some((m) => fingerprint(m) === fp)) score += 4;
  return score;
}
export function speechStats() { return { ...stats, ring: recentGlobal.length, speakers: recentByNpc.size }; }
export function resetSpeechMemory() { recentGlobal.length = 0; recentHeads.length = 0; recentTri.clear(); recentByNpc.clear(); stats.spoken = 0; stats.retries = 0; stats.relaxed = 0; }

// ------------------------------------------------------------------ topic phrases: what people actually hold opinions about, per domain
const TOPIC_PHRASES = {
  civ: ['the bill', 'the vote', 'this session', 'the committee', 'the campaign', 'the House', 'the budget', 'the new tax', 'the reform', 'the debate', 'the election', 'the parties', 'the whip', 'the whole business in the Capitol', 'the way things are run'],
  eco: ['the price of bread', 'prices', 'the market', 'wages', 'the rent', 'trade', 'the harvest', 'the Exchange', 'the cost of coal', 'business', 'money', 'the docks'],
  mil: ['the drill', 'the cadets', 'the Academy', 'discipline', 'the parade', 'the new recruits', 'the officers', 'training', 'the regiment', 'the uniform', 'the inspection'],
  spo: ['the match', 'the League', 'the season', 'the team', 'the Ground', 'the crowd', 'the final', 'the racing', 'the new coach', 'the standings'],
  wea: ['the weather', 'this rain', 'the storm', 'the cold', 'the river', 'the wind', 'this winter', 'the frost', 'the fog'],
  nei: ['the street', 'the town', 'the neighbourhood', 'the new bridge', 'the tram', 'the square', 'the road by the river', 'the market square', 'the old quarter'],
  law: ['the court', 'the trial', 'the verdict', 'the law', 'the case', 'justice', 'the police', 'the ruling', 'the hearing'],
  sci: ['the research', 'the Engine', 'the experiment', 'the theory', 'the lecture', 'the Academy', 'the latest paper', 'the new instruments', 'mathematics'],
  fam: ['the family', 'the children', 'home', 'the wedding', 'Sunday dinner', 'the household', 'my family'],
  phi: ['ambition', 'duty', 'honour', 'faith', 'the future', 'a good conscience', 'honesty', 'patience', 'what we leave behind', 'doing right'],
  wrk: ['the work', 'the trade', 'the shift', 'the workshop', 'the orders', 'the wages', 'the apprenticeship', 'the deadline'],
  foo: ['the coffee', 'the soup', 'the bread', 'lunch', 'the café', 'the cooking', 'supper', 'the bakery'],
  new: ['the news', 'the rumour', 'the papers', 'the headlines', 'the Courier', 'the talk around town', 'the latest story'],
};
const PHRASE_PLURAL = new Set(['prices', 'wages', 'the parties', 'the cadets', 'the officers', 'the new recruits', 'the papers', 'the headlines', 'the standings', 'the children', 'the orders', 'the new instruments', 'the docks']);
function topicPhrase(r, T, P) {
  if (T.label) return T.label;
  const list = TOPIC_PHRASES[T.dom] || TOPIC_PHRASES.nei;
  return pick(r, list);
}
function phraseNum(lab) { if (PHRASE_PLURAL.has(lab)) return '3p'; return labNum(lab); }

const OPINION_ADJ = {
  pos: ['sound', 'fair', 'promising', 'sensible', 'honest', 'reasonable', 'decent', 'encouraging', 'solid', 'welcome', 'hopeful', 'worthwhile'],
  neg: ['troubling', 'costly', 'hasty', 'doubtful', 'worrying', 'shaky', 'unfair', 'disappointing', 'messy', 'grim', 'reckless', 'tiresome'],
  mid: ['complicated', 'curious', 'strange', 'uncertain', 'odd', 'delicate', 'serious', 'unsettled', 'mixed', 'hard to read'],
};
const OPINION_DOM = {
  civ: { pos: ['sound', 'fair', 'sensible', 'honest', 'reasonable', 'overdue', 'necessary', 'workable'], neg: ['hasty', 'costly', 'partisan', 'reckless', 'muddled', 'unfair', 'vague'], mid: ['complicated', 'contentious', 'uncertain', 'delicate', 'hard to read'] },
  eco: { pos: ['steady', 'sound', 'healthy', 'encouraging', 'fair'], neg: ['shaky', 'grim', 'worrying', 'hard', 'unfair', 'tight'], mid: ['uncertain', 'mixed', 'unsettled', 'hard to read'] },
  mil: { pos: ['sound', 'strict', 'thorough', 'impressive', 'disciplined'], neg: ['sloppy', 'ragged', 'lax', 'rough'], mid: ['demanding', 'hard', 'serious'] },
  spo: { pos: ['thrilling', 'promising', 'brilliant', 'exciting', 'fine'], neg: ['dull', 'disappointing', 'dismal', 'poor'], mid: ['unpredictable', 'close', 'odd', 'strange'] },
  wea: { pos: ['mild', 'fine', 'pleasant', 'welcome'], neg: ['bitter', 'harsh', 'miserable', 'grim', 'dreary'], mid: ['changeable', 'strange', 'odd', 'unsettled'] },
  law: { pos: ['fair', 'sound', 'just', 'thorough'], neg: ['slow', 'harsh', 'unfair', 'doubtful'], mid: ['complicated', 'delicate', 'uncertain'] },
  sci: { pos: ['promising', 'elegant', 'sound', 'remarkable', 'careful'], neg: ['doubtful', 'shaky', 'puzzling', 'slow'], mid: ['complicated', 'curious', 'difficult'] },
  foo: { pos: ['good', 'fine', 'excellent', 'decent'], neg: ['poor', 'dear', 'disappointing', 'thin'], mid: ['plain', 'ordinary'] },
  nei: { pos: ['pleasant', 'lively', 'friendly', 'tidy', 'fine'], neg: ['shabby', 'neglected', 'noisy', 'dreary'], mid: ['quiet', 'changed', 'busy', 'odd'] },
  fam: { pos: ['close', 'happy', 'steady', 'dear to me'], neg: ['complicated', 'strained', 'difficult'], mid: ['busy', 'complicated', 'lively'] },
  wrk: { pos: ['steady', 'honest', 'rewarding', 'decent'], neg: ['hard', 'tiring', 'slow', 'thankless'], mid: ['busy', 'uneven', 'demanding'] },
  phi: { pos: ['worth keeping', 'rarer than people think', 'worth holding on to'], neg: ['harder than it sounds', 'easily lost', 'easily forgotten'], mid: ['complicated', 'worth thinking about', 'not simple'] },
  new: { pos: ['encouraging', 'welcome', 'interesting'], neg: ['exaggerated', 'grim', 'troubling', 'doubtful'], mid: ['confused', 'mixed', 'odd', 'hard to believe'] },
};
function opinionAdj(r, P, dom) {
  const s = sentimentOf(P, r);
  const D = OPINION_DOM[dom];
  if (D) return pick(r, s === '+' ? D.pos : s === '-' ? D.neg : [...D.mid, ...D.pos.slice(0, 2), ...D.neg.slice(0, 2)]).trim();
  return pick(r, s === '+' ? OPINION_ADJ.pos : s === '-' ? OPINION_ADJ.neg : [...OPINION_ADJ.mid, ...OPINION_ADJ.pos.slice(0, 3), ...OPINION_ADJ.neg.slice(0, 3)]);
}

// observations built on a domain scene: subject + fitting predicate
const SCENES = {
  civ: [['The corridors', 'are', 'full of whispers'], ['The House', 'sits', 'late again'], ['The committees', 'have been', 'meeting behind closed doors'], ['The members', 'are', 'counting heads'], ['Everyone in the building', 'is', 'watching the count']],
  eco: [['The stalls', 'are', 'thinner than they were'], ['The traders', 'are', 'nervous'], ['The docks', 'are', 'busy from dawn'], ['People', 'are', 'counting every coin'], ['The shops', 'are', 'marking things up again']],
  mil: [['The cadets', 'were', 'out on the square at dawn'], ['The square', 'rings', 'with drill from morning till night'], ['The new recruits', 'are', 'learning fast'], ['The barracks', 'are', 'quiet after lights out']],
  spo: [['The Ground', 'was', 'packed'], ['The terraces', 'were', 'singing'], ['Half the town', 'was', 'at the match'], ['The talk', 'is', 'all about the season']],
  wea: [['The wind', 'has', 'turned'], ['The clouds', 'are', 'piling up over the river'], ['The streets', 'are', 'slick'], ['The mornings', 'are', 'getting colder']],
  nei: [['The street', 'is', 'quieter than usual'], ['The neighbours', 'are', 'out on their stoops'], ['The tram', 'was', 'late again'], ['The square', 'is', 'busy this time of day'], ['The lamps', 'come', 'on earlier now']],
  law: [['The court', 'is', 'sitting all week'], ['The lawyers', 'are', 'busy'], ['The case', 'drags', 'on'], ['People', 'want', 'to see it done properly']],
  sci: [['The fellows', 'are', 'up late with their figures'], ['The long tables', 'are', 'covered in papers'], ['The Engine', 'has been', 'busy'], ['Someone', 'is', 'always arguing a proof']],
  fam: [['The children', 'are', 'growing fast'], ['The house', 'is', 'full these days'], ['Supper', 'is', 'late most nights'], ['Everyone at home', 'is', 'well enough']],
  phi: [['People', 'forget', 'what they owe each other'], ['A person', 'is', 'known by what they keep'], ['Most people', 'want', 'to do right and never quite manage it']],
  wrk: [['The workshop', 'is', 'loud from morning'], ['The orders', 'keep', 'coming'], ['My hands', 'are', 'tired'], ['The days', 'are', 'long']],
  foo: [['The café', 'is', 'full again'], ['The bakery', 'sold', 'out by noon'], ['The coffee', 'is', 'better across the square'], ['The soup', 'was', 'worth the walk']],
  new: [['The papers', 'are', 'full of it'], ['The Courier', 'had', 'it on the front page'], ['Everyone', 'has', 'a different version'], ['The story', 'has', 'been round the town twice']],
};

// ------------------------------------------------------------------ semantic classes so adjectives fit their nouns
const PERSON_N = new Set('whip constituent statesman demagogue merchant trader broker shopkeeper customer officer cadet recruit sergeant colonel commandant veteran sentry fan supporter captain coach striker keeper umpire referee neighbour landlord tenant judge justice witness lawyer prosecutor sheriff constable scholar fellow student professor tutor mother father sister brother wife husband son daughter child baby grandmother grandfather cousin aunt uncle nephew niece friend foreman apprentice journeyman master boss employer worker clerk carpenter mason smith blacksmith tailor cobbler printer sailor carter driver porter nurse doctor teacher farmer fisherman miner baker cook waiter barber seamstress editor reporter journalist alderman councillor mayor governor senator representative legislator citizen voter chair chairman teller banker physician surgeon patient astronomer mathematician admiral lieutenant corporal private midshipman ensign orderly quartermaster scout drummer bugler actor poet painter critic relative godfather bride groom host guest orphan widow heir best man bridesmaid godmother doctor'.split(' '));
const PLACE_N = new Set('floor chamber rotunda corridor cloakroom gallery capitol district harbour dock wharf barracks garrison frontier border racetrack ground stadium stands terrace pitch street lane alley corner square plaza pavement kerb bridge canal lock house stoop roof garden yard fence church parish school library café tavern bakery pharmacy clinic hospital post office neighbourhood town village city block river levee embankment shore coast beach cliff island bay cove creek stream pond lake marsh meadow wood forest hill ridge valley park green common road highway path trail crossing junction gate wall tower monument statue fountain station platform prison court bench workshop factory mill foundry warehouse stall laboratory archive observatory museum theatre cinema inn cellar pantry kitchen parlour bedroom home household trench fort fortress rampart bastion camp dockyard shipyard academy college university classroom office ministry cabinet exchange market bourse pier quay'.split(' '));
const EVENT_N = new Set('vote roll call election campaign caucus markup hearing session debate rally speech protest compromise deadlock veto reform inquiry scandal trial verdict appeal arrest ruling parade drill inspection graduation commission match game fixture season final derby race grand prix championship upset draw storm flood thaw wedding marriage birthday funeral christening meeting strike march demonstration boycott battle victory defeat truce settlement arbitration election festival fair holiday feast picnic concert exhibition ball dance review visit christening deliberation'.split(' '));
const ABSTRACT_OK = /(?:tion|sion|ness|ment|ity|ism|ence|ance|ship|hood|dom|cy)$/;
function nounClass(n) {
  if (PERSON_N.has(n)) return 'person';
  if (PLACE_N.has(n)) return 'place';
  if (UNCOUNT.has(n) && !EVENT_N.has(n)) return 'mass';
  if (EVENT_N.has(n)) return 'event';
  if (ABSTRACT_OK.test(n)) return 'abstract';
  return 'thing';
}
const ADJ_CLASS = {
  person: new Set('honest dishonest fair unfair shrewd cautious reckless bold timid stubborn principled slippery crooked straight partisan popular unpopular controversial decisive indecisive ambitious ruthless patient measured deliberate hasty loyal brave weary seasoned green sharp sloppy tired strict lucky unlucky brilliant hopeless promising gifted friendly nosy kind cruel gentle loving devoted distant proud worried grateful lonely cheerful gloomy hopeful cynical earnest sincere vain humble wise foolish sensible reasonable absurd noble petty decent worthy skilled diligent lazy punctual late reliable careless careful curious clever learned civil cordial courteous cowardly generous greedy grim jolly merry modest nervous obstinate polite rude shy sociable stern tactful tactless thoughtful thoughtless witty young elderly calm composed confident defiant frank idle industrious thrifty lively odd strange quiet'.split(' ')),
  place: new Set('busy quiet noisy crowded empty tidy shabby lively sleepy familiar strange wet dry cold warm muddy frozen grey bleak bright orderly ragged small large grand spacious cramped narrow wide remote rural beautiful picturesque quaint handsome neat peaceful tranquil distant dark bustling vast magnificent splendid old new expensive cheap dear'.split(' ')),
  event: new Set('honest fair unfair controversial decisive hasty costly long short dull thrilling fierce lucky unlucky promising hopeless surprising shocking odd remarkable ordinary brief bitter close tense dramatic exciting disappointing splendid wonderful terrible dreadful successful lively quiet strange memorable heated dull'.split(' ')),
  mass: new Set('dear cheap expensive scarce plentiful fresh stale tasty hearty bland rich sweet hot cold bitter warm costly steady volatile sound shaky honest good poor bad fine coarse pure sour fair'.split(' ')),
  abstract: new Set('honest dishonest fair unfair shrewd cautious bold stubborn principled partisan popular unpopular controversial decisive ambitious patient measured deliberate hasty costly steady sound shaky strict fierce dull brilliant hopeless promising gifted strange lawful unlawful just unjust lenient severe thorough careful careless curious clever learned obscure puzzling elegant rigorous practical kind cruel proud hopeful cynical earnest sincere vain humble wise foolish sensible reasonable absurd noble petty decent worthy useful useless solid surprising shocking credible doubtful exaggerated true false odd remarkable ordinary deep profound simple complex serious grave weighty trivial fragile lasting rare'.split(' ')),
  thing: new Set('cheap dear expensive sturdy solid fresh stale tidy shabby heavy light small large old new broken fine useful useless beautiful plain handsome neat worn muddy wet dry bright dull odd strange rare valuable comfortable steady shaky ragged orderly'.split(' ')),
};
// classes each adjective may describe; an adjective in no list is treated as general-evaluative for abstract/event only
function adjFits(a, cls) { const set = ADJ_CLASS[cls]; if (set && set.has(a)) return true; return false; }
function adjFor(r, n, dom, P, o = {}) {
  const cls = nounClass(n);
  for (let i = 0; i < 30; i++) { const a = adj(r, dom, P, o); if (adjFits(a, cls)) return a; }
  const set = [...(ADJ_CLASS[cls] || ADJ_CLASS.thing)];
  return set[Math.floor(r() * set.length)];
}
const DEGREE = ['really', 'quite', 'rather', 'truly', 'plainly', 'genuinely', 'remarkably', 'especially', 'decidedly', 'thoroughly'];

// ------------------------------------------------------------------ choosing words by persona and domain
function lexPick(r, list, dom, P, opt = {}) {
  const want = opt.sentiment;
  const pool = [];
  for (const e of list) {
    let w = 1;
    if (dom && e.d.includes(dom)) w += 6;
    else if (dom && opt.strict) continue;
    if (e.r === 'f') w *= P.formality > 0.6 ? 1.6 : P.breadth > 0.6 ? 1 : 0.35;
    if (e.r === 'c') w *= P.formality < 0.4 ? 1.8 : 0.4;
    if (want && e.s !== '0') w *= e.s === want ? 2.2 : 0.3;
    pool.push([e, w]);
  }
  if (!pool.length) return list[Math.floor(r() * list.length)];
  let tot = 0; for (const [, w] of pool) tot += w;
  let x = r() * tot; for (const [e, w] of pool) { x -= w; if (x <= 0) return e; }
  return pool[pool.length - 1][0];
}
const noun = (r, dom, P, o) => lexPick(r, LEX.nouns, dom, P, o).w;
const adj = (r, dom, P, o) => lexPick(r, LEX.adjs, dom, P, o).w;
function adv(r, P) { const a = LEX.advs; for (let i = 0; i < 6; i++) { const w = a[Math.floor(r() * a.length)]; if (/ly$/.test(w)) return w; } return 'plainly'; }

function np(r, dom, P, o = {}) {
  const n = o.noun || noun(r, dom, P, o);
  const useAdj = o.adj ?? r() < 0.38;
  const a = useAdj ? adjFor(r, n, dom, P, o) + ' ' : '';
  const unc = UNCOUNT.has(n), plur = isPluralNoun(n);
  let det = o.det;
  if (!det) { const x = r(); det = plur || unc ? (x < 0.7 ? 'the' : x < 0.85 ? 'this' : '') : (x < 0.55 ? 'the' : x < 0.8 ? 'a' : 'this'); }
  if (det === 'a') det = unc || plur ? 'the' : article(a || n);
  return { text: (det ? det + ' ' : '') + a + n, num: plur ? '3p' : '3s', noun: n };
}

// ------------------------------------------------------------------ world facts, phrased as clauses
function factFor(r, dom, P, W) {
  const f = [];
  if (W.bill && (dom === 'civ' || dom === 'law')) {
    const stage = W.bill.stage === 'floor' ? 'is on the floor' : W.bill.stage === 'committee' ? 'is still in committee' : 'is before the House';
    f.push({ s: 'the ' + W.bill.title, v: stage, kind: 'state' });
    f.push({ s: 'the ' + W.bill.title, kind: 'topic' });
  }
  if (W.bread != null && (dom === 'eco' || dom === 'foo' || r() < 0.15)) {
    f.push({ s: 'bread', v: W.bread > 2.75 ? 'is dearer than it was' : W.bread < 2.45 ? 'is cheaper than it was' : 'costs what it costs', kind: 'state', price: W.bread });
  }
  if (W.league && (dom === 'spo' || r() < 0.15)) {
    f.push({ s: 'the ' + W.league.w, v: W.league.draw ? 'drew with the ' + W.league.l : 'beat the ' + W.league.l, kind: 'past', score: W.league.hi + ' to ' + W.league.lo });
  }
  if (W.weather && (dom === 'wea' || r() < 0.2)) {
    const wx = { rain: 'it has been raining', storm: 'there is a storm coming in', snow: 'there is snow about', clear: 'the sky is clear', cloud: 'the sky is grey', cloudy: 'the sky is grey', fog: 'the fog has not lifted', overcast: 'the sky is overcast' }[W.weather] || ('the weather is ' + W.weather);
    f.push({ v: wx, kind: 'weather' });
  }
  if (W.flood > 0.25 && (dom === 'wea' || dom === 'nei')) f.push({ s: 'the river', v: 'is up again', kind: 'state' });
  if (W.gossip.length && (dom === 'new' || r() < 0.2)) { const g = pick(r, W.gossip).replace(/[.!?]+$/, ''); if (!/\bI\b/.test(g)) f.push({ kind: 'rumour', text: g }); }
  return f.length ? pick(r, f) : null;
}

// ------------------------------------------------------------------ stance and register helpers
const formal = (P) => P.formality >= 0.62;
const casual = (P) => P.formality < 0.38;
function opener(r, P) {
  const pool = formal(P) ? DISCOURSE.formalOpen : casual(P) ? DISCOURSE.casualOpen : DISCOURSE.neutralOpen;
  if (P.idio.length && r() < 0.18) { const x = pick(r, P.idio.filter((y) => /[,:]$/.test(y) && y.split(' ').length <= 5 && !/mutatis|motion|caucus|camera|nota bene|bona fide|ja, so|kijk|in camera/i.test(y))); if (x) return /[,:]$/.test(x) ? x : x + ','; }
  return pick(r, pool);
}
function hedge(r, P) { return pick(r, formal(P) ? DISCOURSE.hedgeF : DISCOURSE.hedge); }
function sentimentOf(P, r) { const x = P.optimism + (r() - 0.5) * 0.5; return x > 0.58 ? '+' : x < 0.42 ? '-' : null; }

const CONTR = [[/\bI am\b/g, "I'm"], [/\bI will\b/g, "I'll"], [/\bI would\b/g, "I'd"], [/\bdo not\b/g, "don't"], [/\bdoes not\b/g, "doesn't"], [/\bdid not\b/g, "didn't"], [/\bis not\b/g, "isn't"], [/\bare not\b/g, "aren't"], [/\bwas not\b/g, "wasn't"], [/\bcannot\b/g, "can't"], [/\bcan not\b/g, "can't"], [/\bwill not\b/g, "won't"], [/\bit is\b/g, "it's"], [/\bthat is\b/g, "that's"], [/\bwhat is\b/g, "what's"], [/\bwould not\b/g, "wouldn't"], [/\bhave not\b/g, "haven't"], [/\bhas not\b/g, "hasn't"], [/\bthey are\b/g, "they're"], [/\bwe are\b/g, "we're"], [/\bwe have\b/g, "we've"], [/\byou have\b/g, "you've"]];
function contract(t, P, r) {
  if (!casual(P)) return t;
  return t.split(/(?<=[.!?])\s+/).map((s) => { let o = s; for (const [re, c] of CONTR) if (r() < 0.8) o = o.replace(re, c); return o.replace(/^i'/, "I'"); }).join(' ');
}

// ------------------------------------------------------------------ clause library: each returns one grammatical sentence
function topicLabel(r, T, P) { return topicPhrase(r, T, P); }
function labNum(lab) { const head = lab.replace(/^(the|a|an|this|my|our) /, '').split(' ').pop(); return isPluralNoun(head) ? '3p' : '3s'; }
function tidyHedge(s) { return s.replace(/\bi (?=(think|suspect|reckon|suppose|would|have|imagine|am)\b)/g, 'I ').replace(/^(it seems to me|as far as I can tell|my sense is|from what I hear|it is my considered view|it appears to me|the evidence suggests|I would venture) (?=[a-z])/, (m) => m.trim() + ', '); }

const STATE_VERBS = {
  civ: [['matter', 'to people'], ['move', 'slowly'], ['stir', 'the building'], ['divide', 'the room'], ['drag', 'on']],
  eco: [['pinch', 'every household'], ['weigh', 'on the town'], ['shift', 'from week to week'], ['bite', 'hardest at the bottom']],
  mil: [['demand', 'discipline'], ['shape', 'a recruit'], ['test', 'everyone sooner or later']],
  spo: [['lift', 'the whole town'], ['turn', 'on a single mistake'], ['bring', 'everyone out']],
  wea: [['change', 'by the hour'], ['settle', 'over the river'], ['keep', 'people indoors']],
  nei: [['change', 'faster than anyone admits'], ['hold', 'together'], ['remember', 'everything']],
  law: [['turn', 'on the evidence'], ['move', 'at its own pace'], ['ask', 'for patience']],
  sci: [['reward', 'patience'], ['begin', 'with a good question'], ['take', 'years']],
  fam: [['keep', 'a person going'], ['ask', 'a lot of you'], ['hold', 'through anything']],
  phi: [['outlast', 'any vote'], ['ask', 'something of everyone'], ['matter', 'more than comfort']],
  wrk: [['fill', 'the day'], ['wear', 'on the hands'], ['pay', 'the rent']],
  foo: [['taste', 'better on a cold day'], ['bring', 'people together'], ['cost', 'more than it should']],
  new: [['travel', 'faster than the truth'], ['change', 'with every telling'], ['reach', 'every corner']],
};

function clauseOpinion(r, P, W, T) {
  const lab = topicLabel(r, T, P), a = opinionAdj(r, P, T.label ? null : T.dom), num = phraseNum(lab);
  const h = r() < 0.5 ? hedge(r, P) + ' ' : '';
  const forms = [
    () => h + lab + ' ' + conj('be', num) + ' ' + a,
    () => h + lab + ' ' + conj('be', num) + ' ' + (/ /.test(a) ? '' : pick(r, DEGREE) + ' ') + a,
    () => h + (/ /.test(a) ? lab + ' ' + conj('be', num) + ' ' + a : 'there is something ' + a + ' about ' + lab),
    () => h + lab + ' ' + conj('matter', num) + ' more than people admit',
    () => 'people underestimate ' + lab + ', if you ask me',
    () => h + 'nobody talks about ' + lab + ' ' + pick(r, ['plainly enough', 'the way they should', 'without picking a side', 'honestly']),
    () => h + lab + ' ' + conj('deserve', num) + ' ' + pick(r, ['a closer look', 'more patience than ' + pronGet(lab, num) + '', 'better than ' + pronGet(lab, num) + '', 'an honest hearing']),
    () => 'I have ' + pick(r, ['my doubts about ', 'a soft spot for ', 'little patience for ', 'seen enough of ', 'thought a good deal about ']) + lab,
    () => pick(r, ['I keep wondering where ', 'Nobody seems to know where ', 'It is hard to say where ']) + lab + ' ' + conj('be', num) + ' heading',
    () => pick(r, ['Give ' + lab + ' time and it will sort itself out', 'With ' + lab + ', patience does more than temper', 'Sooner or later ' + lab + ' will settle, one way or another', lab + ' will look different in a month']),
  ];
  let out = tidyHedge(pick(r, forms)());
  return cap(out);
}

function clauseObservation(r, P, W, T) {
  const f = r() < 0.7 ? factFor(r, T.dom, P, W) : null;
  if (f) {
    if (f.kind === 'weather') return cap(f.v) + (r() < 0.4 ? ' ' + pick(r, ['this ' + W.tod, 'again', 'today']) : '') + '.';
    if (f.kind === 'rumour') return cap(pick(r, ['I heard that', 'They are saying', 'Word is', 'Somebody told me', 'It is going round that']) + ' ' + lc1(f.text)) + '.';
    if (f.kind === 'past') return cap(f.s) + ' ' + f.v + (f.score && r() < 0.6 ? ', ' + f.score : '') + '.';
    if (f.kind === 'state') return cap(f.s) + ' ' + f.v + (f.price ? ', at ' + f.price.toFixed(2) : '') + '.';
    if (f.kind === 'topic') return cap(pick(r, ['Everyone keeps coming back to', 'The talk keeps turning to', 'Half the room is whispering about', 'People cannot stop mentioning']) + ' ' + f.s) + '.';
  }
  const sc = pick(r, SCENES[T.dom] || SCENES.nei);
  const t = '';
  const forms = [
    () => sc[0] + ' ' + sc[1] + ' ' + sc[2] + (/(today|lately|again|now|dawn|noon|night|week|usual|earlier)/.test(sc[2]) ? '' : t),
    () => (W.place === 'here' ? 'Around here' : cap(W.place)) + ' feels ' + pick(r, ['different', 'quieter', 'busier', 'tense', 'restless', 'settled', 'odd', 'heavy', 'lighter']) + ' ' + pick(r, ['this ' + W.tod, 'today', 'lately']),
    () => { const past = /^(were|was|had|sold)$/.test(sc[1]); return past ? 'Did you notice how ' + lc1(sc[0]) + ' ' + sc[1] + ' ' + sc[2] + '?' : 'Have you noticed how ' + lc1(sc[0]) + ' ' + sc[1] + ' ' + sc[2] + '?'; },
    () => { if (/^(forget|want|is known)$/.test(sc[1]) || /known by/.test(sc[2])) return sc[0] + ' ' + sc[1] + ' ' + sc[2]; const v = sc[1].replace(/^are$/, 'were').replace(/^is$/, 'was').replace(/^have been$/, 'had been').replace(/^has$/, 'had'); const adverb = ''; return pick(r, ['I noticed', 'I saw', 'I heard']) + ' that ' + lc1(sc[0]) + ' ' + v + ' ' + sc[2] + adverb; },
  ];
  return cap(pick(r, forms)().replace(/\s+/g, " ").trim());
}

function clauseReflection(r, P, W, T) {
  const forms = [];
  if (P.goal) forms.push(() => 'What I want, ' + pick(r, ['more than anything', 'if I am honest', 'when it comes down to it']) + ', is ' + P.goal);
  const fear1 = P.fear ? P.fear.replace(/\bthemselves\b/g, 'myself').replace(/\btheir\b/g, 'my').replace(/\bthey\b/g, 'I').replace(/\bthem\b/g, 'me') : '';
  if (fear1 && !/\b(I|my)\b/.test(fear1) === false) forms.push(() => pick(r, ['What worries me is', 'I try not to dwell on', 'I keep coming back to the fear of']) + ' ' + fear1);
  else if (fear1) forms.push(() => 'What worries me is ' + fear1);
  const mems = P.memories.filter((m) => !/though the details|details have gone/.test(m)).filter((m) => /^I\b/.test(m) && !/\b(Vox|posted)\b/.test(m) && (m.match(/[.!?]/g) || []).length <= 1 && !/still hear|I still|already had|because I was walked|\b(went|did|said|was)\b.*\b(went|did|said)\b/.test(m) && m.split(' ').length <= 22);
  if (mems.length) { const m = pick(r, mems).replace(/[.!?]+$/, ''); forms.push(() => (/^I /.test(m) ? pick(r, ['I keep thinking about how', 'It stays with me that']) + ' ' + m : pick(r, ['I keep thinking about', 'It stays with me:']) + ' ' + lc1(m))); }
  if (P.will && P.will.length < 140 && /^I /.test(P.will) && !/person who \w+ing|\bsoveo|who collecting/.test(P.will) && (P.will.match(/[.!?]/g) || []).length <= 2) forms.push(() => P.will);
  forms.push(() => 'I ' + pick(r, ['have been', 'keep']) + ' ' + pick(r, ['wondering', 'thinking']) + ' about whether' + ' ' + pick(r, ['I am doing enough', 'any of this adds up', 'the work I do matters', 'I will look back on this kindly']));
  forms.push(() => pick(r, ['Some days', 'On quiet evenings', 'Late at night']) + ' I ask myself what ' + pick(r, ['I am really after', 'I would leave behind', 'kind of person I am becoming']));
  if (P.kin?.spouse) forms.push(() => String(P.kin.spouse).split(',')[0] + ' ' + pick(r, ['would laugh if they heard me say this', 'says I think too much', 'always knows when something is on my mind']));
  if (P.kids) forms.push(() => pick(r, ['My ' + (P.kids > 1 ? 'children' : 'little one') + ' ' + pick(r, ['keep me honest', 'ask harder questions than the House does', 'are growing faster than I can keep up with']), 'With ' + (P.kids > 1 ? P.kids + ' children' : 'a child') + ' at home, ' + pick(r, ['I think about what kind of country we are leaving them', 'every decision feels heavier'])]));
  if (P.town) forms.push(() => pick(r, ['Back in ' + P.town + ', people would see it differently', 'Back in ' + P.town + ', they taught me to judge a person by what they do', 'People in ' + P.town + ' measure a year by the harvest', 'In ' + P.town + ', nobody would put up with this']));
  return cap(pick(r, forms)());
}

function clauseWork(r, P, W, T) {
  const forms = [
    () => { const a = pick(r, ['busy', 'long', 'quiet', 'hard', 'tiring', 'strange', 'slow', 'full', 'productive', 'wearying', 'ordinary', 'short']); return pick(r, ['It has been', 'Today has been']) + ' ' + article(a) + ' ' + a + ' ' + (W.tod === 'morning' ? 'morning' : 'day'); },
    () => 'I have ' + pick(r, ['more to finish', 'a stack of work waiting', 'half a dozen things unfinished']) + ' before ' + pick(r, ['the day is out', 'evening', 'I can rest']),
    () => pick(r, ['The work', 'My work']) + ' is ' + pick(r, ['steady', 'heavy', 'slow', 'busy', 'hard', 'quiet', 'demanding', 'plentiful', 'thin', 'picking up', 'piling up']) + ' ' + pick(r, ['this week', 'lately', 'these days']) + ', and I am ' + pick(r, ['glad of it', 'not complaining', 'used to it', 'feeling it']),
    () => 'I ' + conj(pick(r, ['start', 'finish']), 'I', 'past') + ' ' + pick(r, ['early', 'late', 'before the bells']) + ' ' + pick(r, TIMES.slice(0, 8)) + ' and have not ' + pick(r, ['stopped', 'sat down', 'had a quiet minute']) + ' since',
  ];
  if (P.doing && P.doing.length < 80) forms.push(() => 'Right now I am ' + P.doing.replace(/^at work: /, 'at work, '));
  // grounded in the citizen's real job, workplace and home
  if (P.workplace && P.workplace.length < 60) {
    const wp = /^(the|a|an) /i.test(P.workplace) ? P.workplace : P.workplace;
    forms.push(() => pick(r, ['Over at ' + wp + ', ', 'At ' + wp + ', ']) + pick(r, ['the day ' + pick(r, ['started early', 'has been long', 'went by quickly', 'is not over yet']), 'there is always more to do than hands to do it', 'we know our regulars by name', 'everyone knows everyone else’s business']));
    if (P.trade && P.trade.length < 40) forms.push(() => 'As ' + (/^[aeiou]/i.test(P.trade) ? 'an ' : 'a ') + P.trade.toLowerCase() + ' at ' + wp + ', I ' + pick(r, ['see more than people think', 'hear a great deal', 'know who pays on time', 'learn who is struggling']));
  } else if (P.bg) {
    forms.push(() => 'I was ' + P.bg + ' before all this, and ' + pick(r, ['I have not forgotten it', 'it still shapes how I judge things', 'I still think like one']));
  }
  if (P.homePlace) forms.push(() => 'I go home to ' + P.homePlace + ' ' + pick(r, ['every evening', 'when the day is done', 'and try to leave the day behind']));
  return cap(pick(r, forms)());
}

function clauseQuestion(r, P, W, T, toName) {
  const lab = topicLabel(r, T, P);
  const nm = toName ? ', ' + toName : '';
  const forms = [
    () => 'What do you make of ' + lab + nm + '?',
    () => 'Have you given ' + lab + ' much thought' + nm + '?',
    () => 'Where do you stand on ' + lab + nm + '?',
    () => 'Do you think ' + lab + ' will change anything' + nm + '?',
    () => 'Tell me' + nm + ', ' + pick(r, ['honestly', 'plainly']) + ', what would you do about ' + lab + '?',
  ];
  return pick(r, forms)();
}

function clauseFollowUp(r, P, W, T) {
  const lab = topicLabel(r, T, P);
  return pick(r, ['What do you make of it?', 'Or do you see ' + lab + ' differently?', 'Am I wrong?', 'What would you do?', 'Do you agree?', 'What have you heard?', 'Does that match what you have seen?']);
}

const NP_IDIOM = /^(a|the|back|word)(?!.*\b(is|are|was)\b)/;
function idiomClause(r, P, T) {
  const ids = LEX.idioms.filter((e) => NP_IDIOM.test(e.w));
  const id = lexPick(r, ids.length ? ids : LEX.idioms, T.dom, P).w;
  if (/\b(is|are|was)\b/.test(id)) return cap(pick(r, ['As they say, ', 'You know what they say: ', 'Well, ']) + id);
  return cap(pick(r, ['It is ' + id + ', if you think about it', 'As they say, it is ' + id, 'Some would call it ' + id, 'You know what they say: ' + id]));
}

// ------------------------------------------------------------------ what was said: intent and topic of the other person's words
export function readSaid(said) {
  const t = String(said || '').toLowerCase();
  const doms = [];
  for (const d of DOMAINS) if (DOMAIN_WORDS[d].test(t)) doms.push(d);
  const isQ = /\?/.test(t) || /^(what|why|how|who|where|when|which|do|does|did|is|are|can|could|will|would|should|have|has)\b/.test(t.trim());
  let act = 'statement';
  if (/\b(hello|hi|good morning|good afternoon|good evening|greetings)\b/.test(t)) act = 'greeting';
  else if (/\b(goodbye|bye|farewell|see you|good night)\b/.test(t)) act = 'farewell';
  else if (/\b(thank|thanks|grateful|appreciate)\b/.test(t)) act = 'thanks';
  else if (/\b(fool|idiot|useless|stupid|liar|coward|pathetic|disgrace|shut up)\b/.test(t)) act = 'insult';
  else if (/\b(sorry|apolog)\w*/.test(t)) act = 'apology';
  else if (isQ) act = 'question';
  else if (/\b(i agree|you are right|exactly)\b/.test(t)) act = 'agree';
  const kw = (t.match(/[a-z]{4,}/g) || []).filter((w) => !STOP.has(w) && CONTENT.has(w));
  return { doms, act, isQ, kw, text: String(said || '') };
}

// the concrete subject of the previous turn: the bill's name, or the most telling content noun in it
function carryOf(prev) {
  const t = String(prev || '');
  const m = t.match(/\b(?:the )?([A-Z][\w'’-]+(?: [A-Z][\w'’-]+)* (?:Act|Bill|Reform|Authorization Act))\b/);
  if (m) return 'the ' + m[1].replace(/^the /, '');
  const ws = (t.toLowerCase().match(/[a-z]{4,}/g) || []).filter((w) => !STOP.has(w) && CONTENT.has(w) && !/^(noticed|think|people|something|thing|things|really|today|lately|morning|evening|week|right|going|still|every|never|always|would|could|should|about|there|their|where|which)$/.test(w));
  if (!ws.length) return null;
  const k = ws[ws.length - 1];
  return ECHO_FORM[k] || (/s$/.test(k) && !/ss$/.test(k) ? k : 'the ' + k);
}
const CONTENT = new Set([...LEX.nouns].map((e) => e.w).filter((w) => !w.includes(' ')));
const ECHO_FORM = { match: 'the match', family: 'your family', weather: 'the weather', bill: 'the bill', work: 'your work', home: 'home', prices: 'prices', news: 'the news', children: 'the children', league: 'the League', river: 'the river', storm: 'the storm', court: 'the court', army: 'the army', team: 'the team', vote: 'the vote', bread: 'bread', money: 'money', town: 'the town', trade: 'trade' };
function echoOf(r, said) {
  // a short phrase from what was said, to answer it rather than talk past it
  const R = readSaid(said);
  const kw = R.kw.filter((w) => w.length > 4);
  if (!kw.length) return null;
  const k = kw.sort((a, b) => b.length - a.length)[0]; return ECHO_FORM[k] || (/s$/.test(k) && !/ss$/.test(k) ? k : 'the ' + k);
}

const TOPIC_TO_DOMAIN = {
  lecture: 'sci', homework: 'sci', exams: 'sci', professor: 'sci', campus: 'nei', dating: 'fam', sports: 'spo',
  drills: 'mil', leave: 'mil', chow: 'foo', gear: 'mil', fitness: 'spo',
  family: 'fam', work: 'wrk', prices: 'eco', food: 'foo', weather: 'wea', neighborhood: 'nei', errands: 'nei',
  faith: 'phi', community: 'nei', charity: 'phi', health: 'fam',
  politics: 'civ', bills: 'civ', votes: 'civ', press: 'new', economy: 'eco', cosmology: 'phi',
};
function chooseDomain(r, P, W, R, hint) {
  if (hint && DOMAINS.includes(hint)) return hint;
  if (R && R.doms.length && r() < 0.8) return pick(r, R.doms);
  const setting = inferSetting({ role: P.role, room: W.place }, W.place);
  const cm = ensureCitizenMind(null, P.name || P.seed, { name: P.name, role: P.role, age: P.age });
  const picked = selectTopicForContext(null, cm, { setting, roomKey: W.place });
  const mapped = TOPIC_TO_DOMAIN[picked.topic];
  if (mapped && DOMAINS.includes(mapped)) return mapped;
  return pick(r, P.domains.length ? P.domains : ['nei']);
}

const SUBJ_HINT = { bill: 'civ', vote: 'civ', you: 'civ', realm: 'mil', bread: 'eco', prices: 'eco', river: 'wea', weather: 'wea', league: 'spo', lunch: 'foo', work: 'wrk', trade: 'wrk', family: 'fam', gossip: 'new', film: 'nei', sunday: 'phi', town: 'nei' };

// ------------------------------------------------------------------ discourse: assemble an utterance from clauses
function endSentence(s) { s = String(s || '').trim(); if (!s) return ''; if (/[,;:]$/.test(s)) return s; return /[.!?]$/.test(s) ? s : s + '.'; }

function greetingSentence(r, P, W, toPlayer, addr) {
  const tod = W.tod === 'night' ? 'evening' : W.tod;
  const A = toPlayer ? ', ' + addr : '';
  const forms = toPlayer ? [
    () => 'Good ' + tod + A + '.',
    () => cap(addr) + '.',
    () => 'Good ' + tod + '. ' + pick(r, ['I was hoping to run into you', 'You look well', 'A moment of your time, perhaps', 'Good to see you about']),
    () => pick(r, ['There you are', 'Well met', 'Ah']) + A + '.',
  ] : [
    () => pick(r, ['Hello', 'Good ' + tod, 'Well, hello', 'There you are']) + '.',
    () => pick(r, ['How are you keeping?', 'How goes it?', 'All well with you?', 'And how is your day?']),
  ];
  let s = pick(r, forms)();
  if (!/[.!?]$/.test(s)) s += '.';
  return s.replace(/\?\.$/, '?');
}
function farewellSentence(r, P, W, toPlayer, addr) {
  const A = toPlayer ? ', ' + addr : '';
  return pick(r, ['Good to talk' + A + '.', 'I should get on' + A + '.', 'Until next time' + A + '.', 'Take care' + A + '.', 'We will speak again' + A + '.', 'I will leave you to it' + A + '.', W.tod === 'evening' || W.tod === 'night' ? 'Good night' + A + '.' : 'Good day' + A + '.']);
}

function stanceSentence(r, P, agree, partial) {
  let pool;
  if (partial) pool = DISCOURSE.partial;
  else if (agree) pool = formal(P) ? DISCOURSE.agreeF : casual(P) ? [...DISCOURSE.agree, ...DISCOURSE.agreeC] : DISCOURSE.agree;
  else pool = formal(P) ? [...DISCOURSE.push, ...DISCOURSE.pushF] : casual(P) ? [...DISCOURSE.push, ...DISCOURSE.pushC] : DISCOURSE.push;
  return pick(r, pool);
}

let salt = 0;
function compose(G, n, o, attempt, r) {
  const P = personaOf(G, n), W = worldOf(G, n);
  const L = locationOf(G, n), A = academicOf(G, n, P, W, L);
  W.loc = L; W.aca = A;
  const said = o.said || '';
  const R = said ? readSaid(said) : null;
  const hint = o.domain || SUBJ_HINT[o.subj] || null;
  const dom = chooseDomain(r, P, W, R, hint);
  const T = { dom, label: o.label || null };
  if (!T.label && R && R.doms.length === 0 && R.kw.length && r() < 0.35) {
    const k = echoOf(r, said); if (k && !/^(about|would|could|should|their|there|thing|things|really)$/.test(k)) T.label = null;
  }
  const intent = o.intent || 'observation';
  const addr = W.address;
  // JAP-110: delivery drivers and shopkeepers speak from the live supply routes: their route, kerb, cargo and delivery status
  try {
    const sl = G && G.supplySpeech ? G.supplySpeech(n, said, intent) : null;
    if (sl && intent !== 'farewell') { remember(keyOf(n), sl); return sl; }
  } catch (e) { }
  const parts = [];
  const verbose = P.verbosity + (intent === 'reply' ? 0.1 : 0) + (attempt % 3) * 0.05;
  const add = (s) => { if (s) parts.push(endSentence(s)); };

  switch (intent) {
    case 'greet': {
      add(greetingSentence(r, P, W, o.toPlayer !== false, addr));
      if (r() < 0.75) add(r() < 0.5 ? clauseObservation(r, P, W, T) : clauseWork(r, P, W, T));
      if (verbose > 0.6 && r() < 0.45) add(clauseQuestion(r, P, W, T));
      break;
    }
    case 'farewell': add(farewellSentence(r, P, W, o.toPlayer !== false, addr)); if (r() < 0.3) add(clauseObservation(r, P, W, T)); break;
    case 'pass': {
      if (r() < 0.55) add(greetingSentence(r, P, W, true, addr));
      add(r() < 0.5 ? clauseObservation(r, P, W, T) : r() < 0.5 ? clauseOpinion(r, P, W, T) : clauseWork(r, P, W, T));
      break;
    }
    case 'reply': {
      const act = R?.act || 'statement';
      const tp = topicOfSaid(said, W, P, A);
      if (tp && act !== 'greeting' && act !== 'farewell' && act !== 'insult') {
        // JAP-88 relevance: answer THAT topic from real state, stay on it, and only then bridge naturally elsewhere
        const ans = answerTopic(r, P, W, L, A, tp);
        if (tp.label) T.label = tp.label;
        if (DOMAINS.includes(tp.dom)) T.dom = tp.dom;
        if (ans.length) {
          for (const a of ans.slice(0, verbose > 0.5 ? 2 : 1)) add(a);
          if (L?.indoor && r() < 0.2) { const pl = placeLines(r, P, W, L); if (pl.length) add('Anyway, ' + lc1(pick(r, pl)())); }
          
          if (r() < 0.3) add(clauseFollowUp(r, P, W, T));
          break;
        }
      }
      if (act === 'greeting') { add(greetingSentence(r, P, W, true, addr)); add(clauseObservation(r, P, W, T)); break; }
      if (act === 'farewell') { add(farewellSentence(r, P, W, true, addr)); break; }
      if (act === 'thanks') { add(pick(r, ['You are welcome' + ', ' + addr + '.', 'It was nothing' + ', ' + addr + '.', 'Think nothing of it.', 'Kind of you to say so.'])); if (r() < 0.5) add(clauseOpinion(r, P, W, T)); break; }
      if (act === 'insult') {
        add(pick(r, P.temper > 0.6 ? ['I will not be spoken to like that.', 'Say that again and see what it earns you.', 'Mind your tongue' + ', ' + addr + '.'] : ['That was uncalled for.', 'I will let that pass, once.', 'You may think what you like of me.']));
        if (r() < 0.5) add(clauseReflection(r, P, W, T));
        break;
      }
      if (act === 'apology') { add(pick(r, ['No harm done.', 'It is forgotten.', 'Apology accepted.', 'Think nothing of it.'])); break; }
      if (r() < 0.5) { const op = opener(r, P); add(op); o._opener = op; }
      const k = echoOf(r, said);
      if (act === 'question') {
        if (k && r() < 0.45) add(cap(pick(r, ['You ask about ' + k, 'About ' + k, 'As for ' + k])) + '.');
        else if (k && r() < 0.3) add('You ask about ' + k + '.');
        add(r() < 0.55 ? clauseOpinion(r, P, W, T) : clauseObservation(r, P, W, T));
        if (verbose > 0.45) add(r() < 0.4 ? clauseReflection(r, P, W, T) : r() < 0.5 ? idiomClause(r, P, T) : clauseOpinion(r, P, W, T));
        if (r() < 0.3) add(clauseFollowUp(r, P, W, T));
      } else {
        if (k && r() < 0.4) add(cap(pick(r, ['You mention ' + k, 'About ' + k])) + '.');
        add(r() < 0.5 ? clauseOpinion(r, P, W, T) : clauseObservation(r, P, W, T));
        if (verbose > 0.4) add(r() < 0.35 ? clauseReflection(r, P, W, T) : clauseOpinion(r, P, W, T));
        if (P.rel < -30 && r() < 0.5) parts.unshift(pick(r, ['If you must know.', 'Since you ask.']) );
      }
      break;
    }
    case 'banter': {
      const prev = o.prev || '';
      if (o.turn === 0 || !prev) {
        if (r() < 0.35) add(opener(r, P));
        const open = [];
        if (A) open.push(...academicLines(r, P, W, A, L));
        if (r() < 0.5) open.push(...placeLines(r, P, W, L));
        if (open.length && (A || r() < 0.35)) add(pick(r, open)());
        else add(r() < 0.45 ? clauseObservation(r, P, W, T) : r() < 0.5 ? clauseOpinion(r, P, W, T) : r() < 0.5 ? clauseWork(r, P, W, T) : clauseReflection(r, P, W, T));
        if (r() < 0.45) add(clauseQuestion(r, P, W, T, o.toName || ''));
      } else {
        const agree = o.agree ?? (r() < 0.55);
        const partial = !agree && r() < 0.35;
        add(stanceSentence(r, P, agree, partial).replace(/, (\w+)\.$/, '.'));
        const Rp = readSaid(prev);
        const T2 = { dom: Rp.doms.length ? pick(r, Rp.doms) : dom, label: null };
        const RpT = topicOfSaid(prev, W, P, A);
        if (RpT?.label) T2.label = RpT.label;
        else { const k = carryOf(prev); if (k) T2.label = k; }
        const ansP = RpT ? answerTopic(r, P, W, L, A, RpT) : [];
        if (ansP.length && r() < 0.8) add(ansP[0]);
        else add(agree ? (r() < 0.5 ? clauseOpinion(r, P, W, T2) : clauseObservation(r, P, W, T2)) : (r() < 0.5 ? clauseOpinion(r, P, W, T2) : idiomClause(r, P, T2)));
        // multi-topic: real people bridge from what was said to their own work, classes, family, plans or what is in front of them
        if (r() < 0.4) {
          const own = [];
          if (A) own.push(...academicLines(r, P, W, A, L));
          own.push(...placeLines(r, P, W, L));
          own.push(() => clauseWork(r, P, W, T2));
          if (r() < 0.5) own.push(() => clauseReflection(r, P, W, T2));
          const bridge = pick(r, ['Speaking of which, ', 'That reminds me, ', 'Anyway, ', 'Though, come to think of it, ', 'On another note, ']);
          if (own.length) add(bridge + lc1(endSentence(pick(r, own)())));
        }
        if (verbose > 0.55 && r() < 0.5) add(r() < 0.5 ? clauseReflection(r, P, W, T2) : clauseFollowUp(r, P, W, T2));
      }
      break;
    }
    case 'rumour': {
      if (o.item) {
        const it = String(o.item).replace(/\s*\u2026.*$/, '').replace(/[.!?\u2026]+$/, '').trim();
        const lead = pick(r, ['Have you heard?', 'Did you hear?', 'They are saying', 'Word is going round that', 'Somebody told me', 'It is all over town:']);
        add(/[?:]$/.test(lead) ? lead + ' ' + cap(it) + '.' : lead + ' ' + (/that$/.test(lead) ? lc1(it) : lc1(it)) + '.');
        if (r() < 0.6) add(clauseOpinion(r, P, W, { dom: 'new' }));
      } else { add(clauseObservation(r, P, W, { dom: 'new' })); }
      break;
    }
    case 'reflect': add(clauseReflection(r, P, W, T)); if (verbose > 0.5) add(clauseOpinion(r, P, W, T)); break;
    case 'work': add(clauseWork(r, P, W, T)); if (r() < 0.5) add(clauseObservation(r, P, W, T)); break;
    case 'question': add(clauseQuestion(r, P, W, T, o.toName || '')); break;
    case 'opinion': default: {
      if (intent === 'ambient' && r() < 0.3) add(opener(r, P));
      const x = r();
      add(x < 0.34 ? clauseObservation(r, P, W, T) : x < 0.62 ? clauseOpinion(r, P, W, T) : x < 0.78 ? clauseReflection(r, P, W, T) : x < 0.9 ? clauseWork(r, P, W, T) : idiomClause(r, P, T));
      if (verbose > 0.45 && r() < 0.6) add(pick(r, DISCOURSE.transition) + ' ' + lc1(endSentence(r() < 0.5 ? clauseOpinion(r, P, W, T) : clauseObservation(r, P, W, T))));
      else if (r() < 0.25) add(clauseFollowUp(r, P, W, T));
      break;
    }
  }
  let text = '';
  for (let i = 0; i < parts.length; i++) {
    let p = parts[i];
    if (i > 0 && /[,;:]$/.test(parts[i - 1]) && !/^(I|I'm|I've|I'll)\b/.test(p) && !/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|God|Christ|January|February|March|April|May|June|July|August|September|October|November|December)\b/.test(p) && !/^[A-Z][a-z]+ [A-Z]/.test(p)) p = lc1(p);
    if (/^as for\b/i.test(p) && p.split(' ').length <= 5) p = 'You ask about' + p.slice(6);
    if (i > 0 && /^about\b/i.test(p)) p = 'As for' + p.slice(5);
    text += (i ? ' ' : '') + p;
  }
  const sents = text.split(/(?<=[.!?])\s+/);
  for (let i = 1; i < sents.length; i++) {
    if (/, if you ask me[.]$/i.test(sents[i]) && sents.slice(0, i).some((x) => /if you ask me/i.test(x))) sents[i] = sents[i].replace(/, if you ask me[.]$/i, '.');
    const h1 = (sents[i - 1].match(/^(?:[A-Z][a-z]+, )?(as far as I can tell|from what I hear|my sense is|it seems to me)/i) || [])[1];
    if (h1 && new RegExp('\\b' + h1 + '\\b', 'i').test(sents[i])) sents[i] = sents[i].replace(new RegExp('^' + h1 + ',\s*', 'i'), '').replace(/^./, (ch) => ch.toUpperCase());
  }
  text = sents.join(' ');
  text = contract(text, P, r);
  return polish(text);
}

function polish(t) {
  let s = String(t || '');
  s = s.replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').replace(/,{2,}/g, ',').replace(/\.\.+/g, '.').replace(/\?\.|\.\?/g, '?').replace(/!\.|\.!/g, '!').trim();
  s = s.replace(/\ba (?=[aeiou])/gi, (m, off) => { const next = s.slice(off + 2).split(/\s/)[0].toLowerCase().replace(/[^a-z]/g, ''); if (/^(uni|use|usu|one|once|euro)/.test(next)) return m; if (/^(hour|honest|honou?r|heir)/.test(next)) return m[0] === 'A' ? 'An ' : 'an '; return m[0] === 'A' ? 'An ' : 'an '; });
  s = s.replace(/\ban (?=[^aeiou\s])/gi, (m, off) => { const next = s.slice(off + 3).split(/\s/)[0].toLowerCase().replace(/[^a-z]/g, ''); if (/^(hour|honest|honou?r|heir)/.test(next)) return m; if (/^(uni|use|usu|one|once|euro)/.test(next)) return m[0] === 'A' ? 'A ' : 'a '; return m[0] === 'A' ? 'A ' : 'a '; });
  s = s.replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  s = s.replace(/\bi\b/g, 'I').replace(/\bi'/g, "I'");
  if (s && !/[.!?]$/.test(s)) s += '.';
  return s;
}

const BAD = /\bundefined\b|\[object|NaN|\bnull\b|\s{2,}|\ba [aeiou](?!(?:ni|se|su|ti|ro|ne|nc))/i;
export function grammarIssues(t) {
  const out = [];
  if (/\bundefined\b|\bnull\b|NaN|\[object/.test(t)) out.push('placeholder');
  if (/\s{2,}/.test(t)) out.push('double space');
  if (/\ba\s+[aeiou]/i.test(t)) { const m = t.match(/\ba\s+([a-z]+)/i); const w = m[1].toLowerCase(); if (!/^(uni|use|usu|uti|one|once|euro)/.test(w)) out.push('a+vowel:' + w); }
  if (/\b(he|she|it) are\b|\b(they|we|you) is\b|\bI is\b|\bI are\b|\b(he|she|it) have\b(?! been)|\b(they|we) has\b/i.test(t)) out.push('agreement');
  if (/\s[,.]/.test(t)) out.push('space before punctuation');
  if (!/^[A-Z"'“]/.test(t)) out.push('no capital');
  return out;
}

// ------------------------------------------------------------------ public entry points
function keyOf(n) { return String(n?.id ?? n?.p?.id ?? n?.name ?? n?.p?.name ?? 'anon'); }
let counter = 0;
export function generate(G, n, o = {}) {
  if (G?.career?.s) WORLD = G; else if (WORLD) G = WORLD;
  const key = keyOf(n);
  let best = null, bestScore = Infinity;
  for (let attempt = 0; attempt < 14; attempt++) {
    const r = mulberry(hash(key + '|' + (o.intent || '') + '|' + (o.said || '') + '|' + (o.prev || '') + '|' + (++counter) + '|' + Math.floor(Math.random() * 1e9) + '|' + attempt));
    let text;
    try { text = compose(G, n, o, attempt, r); } catch (e) { text = ''; }
    if (!text || text.length < 3 || grammarIssues(text).length) continue;
    const sc = repetitionScore(key, text);
    if (sc < bestScore) { best = text; bestScore = sc; }
    if (sc <= 0.6) break;
    stats.retries++;
  }
  if (!best) { stats.relaxed++; const P = personaOf(G, n); best = 'I am ' + (P.first ? P.first : 'here') + ', and I am listening.'; }
  if (bestScore > 0.6) stats.relaxed++;
  remember(key, best);
  return best;
}

// a reply to the player's own words (offline / no live model)
export function replyTo(G, n, said, o = {}) { return generate(G, n, { ...o, intent: 'reply', said }); }
// a greeting when the player walks up
export function greet(G, n, o = {}) { return generate(G, n, { ...o, intent: 'greet', toPlayer: true }); }
export function farewell(G, n, o = {}) { return generate(G, n, { ...o, intent: 'farewell', toPlayer: true }); }
// words said as the player passes
export function passing(G, n, o = {}) { return generate(G, n, { ...o, intent: 'pass' }); }
// NPC-to-NPC: opening a conversation or answering the previous speaker
export function banter(G, n, o = {}) { return generate(G, n, { ...o, intent: 'banter' }); }
// overheard ambient talk
export function ambient(G, n, o = {}) { return generate(G, n, { ...o, intent: o.item ? 'rumour' : 'ambient' }); }

// the live world, remembered from the last call that had one, so passing remarks from the crowd know the hour, weather and news
let WORLD = null;
export function world() { return WORLD; }

// attach to G for debugging / other modules
export function install(G) {
  if (!G) return null;
  if (!G.speech) G.speech = { generate: (n, o) => generate(G, n, o), replyTo: (n, said, o) => replyTo(G, n, said, o), greet: (n, o) => greet(G, n, o), farewell: (n, o) => farewell(G, n, o), passing: (n, o) => passing(G, n, o), banter: (n, o) => banter(G, n, o), ambient: (n, o) => ambient(G, n, o), hasSomethingToSay: (n, ctx = {}) => hasSomethingToSay(n, { ...ctx, G }), locationOf: (n) => locationOf(G, n), academicOf: (n) => { const L = locationOf(G, n); return academicOf(G, n, personaOf(G, n), worldOf(G, n), L); }, conversations: autonomousConversations, stats: speechStats, autonomousStats, approaches: approachStatsOf, lexicon: lexiconStats, personaOf: (n) => personaOf(G, n), offline: true };
  return G.speech;
}

// ------------------------------------------------------------------ JAP-88: silence is the default; speech is earned
// A citizen speaks unprompted only when they have a genuine internal reason right now. Proximity alone is silence.
const motiveState = new WeakMap();   // npc -> { lastSpokeAt, spokeToday, day }
function tiesBond(G, a, b) {
  let w = 0;
  try {
    const T = G?.career?.s?.ties || {}; const x = String(a?.id ?? a?.p?.id ?? a?.name), y = String(b?.id ?? b?.p?.id ?? b?.name);
    const k = x < y ? x + '|' + y : y + '|' + x; if (T[k]) w += (T[k].w || 0) / 100;
  } catch (e) { }
  const pa = a?.p?.party || a?.party, pb = b?.p?.party || b?.party;
  if (pa && pa === pb && pa !== 'IND') w += 0.15;
  if (a?.job?.place && a.job.place === b?.job?.place) w += 0.3;
  if (a?.job?.hmI != null && a.job.hmI === b?.job?.hmI) w += 0.25;
  if (a?.p?.state && a.p.state === b?.p?.state) w += 0.1;
  return w;
}
export function hasSomethingToSay(npc, ctx = {}) {
  const G = ctx.G || WORLD || {};
  const P = personaOf(G, npc), W = worldOf(G, npc);
  const reasons = []; let score = 0;
  const s = G?.career?.s || {};
  // fresh events in the world that this person would react to, given who they are
  if (W.bill && (P.domains.includes('civ') || P.domains.includes('law') || P.domains.includes('new')) && (s.bill?.stage === 'floor' || s.bill?.stage === 'vote' || ctx.eventFresh)) { score += 0.3; reasons.push('bill'); }
  if (W.league && P.domains.includes('spo')) { score += 0.28; reasons.push('match'); }
  if (W.gossip.length >= 2 && (P.domains.includes('new') || P.discretion < 0.4)) { score += 0.18; reasons.push('news'); }
  if ((W.flood > 0.35 || /storm/.test(W.weather)) && (P.domains.includes('wea') || P.domains.includes('nei') || P.domains.includes('eco'))) { score += 0.2; reasons.push('weather'); }
  if (W.bread != null && W.bread > 2.85 && (P.domains.includes('eco') || P.domains.includes('foo'))) { score += 0.22; reasons.push('prices'); }
  // drives and feelings
  if (P.goal && P.ambition > 0.7) { score += 0.2; reasons.push('drive'); }
  if (P.fear && P.temper > 0.65) { score += 0.18; reasons.push('worry'); }
  const mood = Number(s.mood); if (Number.isFinite(mood) && Math.abs(mood) > 45) { score += 0.15; reasons.push('mood'); }
  if (ctx.toPlayer && Math.abs(P.rel) > 55) { score += 0.25; reasons.push(P.rel < 0 ? 'grievance' : 'bond with you'); }
  // urgent business of their work or academy
  if (/academy|cadet|drill|inspection|parade|duty|watch/i.test(P.doing + ' ' + P.desc) && /academy|mil/i.test(W.place + ' ' + P.domains.join(' '))) { score += 0.2; reasons.push('duty'); }
  if (P.doing && /late|urgent|rush|deadline|hurry/i.test(P.doing)) { score += 0.2; reasons.push('urgent work'); }
  // a meaningful bond with the person right beside them
  if (ctx.other) { const b = tiesBond(G, npc, ctx.other); if (b >= 0.35) { score += 0.25 + Math.min(0.2, b * 0.2); reasons.push('bond'); } }
  // company: people who share a room, a table, a unit or a post talk because they are together, the way they would with
  // anyone who walked up to them; more over a meal or in a break, less in the middle of work or a lecture
  if (ctx.other) {
    const o = ctx.other, same = (k) => npc[k] && npc[k] === o[k];
    let c = 0;
    if (same('college') || same('acad') || same('unit') || same('wset') || same('workplace')) c += 0.22;
    try { const B = G.B, ra = B?.roomAt?.(npc.pos.x, npc.pos.y, npc.pos.z), rb = B?.roomAt?.(o.pos.x, o.pos.y, o.pos.z); if (ra && ra === rb) c += 0.16; } catch (e) { /* */ }
    if (npc.state === 'sit' && o.state === 'sit') c += 0.08;
    const h = ((((G.clock?.minute ?? 720) % 1440) + 1440) % 1440) / 60;
    if ((h >= 6.3 && h < 7.2) || (h >= 12 && h < 13.2) || (h >= 18 && h < 19.3)) c += 0.14;          // meals
    else if ((h >= 16.3 && h < 18) || (h >= 21 && h < 22.5)) c += 0.1;                               // free time, the evening
    if (c > 0) { score += c; reasons.push('company'); }
  }
  // temperament: talkative people need a little less cause; discreet people more
  const threshold = 0.42 + P.discretion * 0.18 - (1 - P.discretion) * 0.06 - P.verbosity * 0.05;
  // they do not keep talking: a citizen who has just spoken needs a fresh reason, and nobody chatters endlessly in a day
  const st = motiveState.get(npc);
  const now = ctx.now ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
  let recent = 0;
  if (st) { if (now - st.lastSpokeAt < 45000) recent = 0.35; if (st.day === W.day && st.spokeToday >= 6) recent += 0.3; }
  const final = score - recent;
  return { ok: reasons.length > 0 && final >= threshold, score: +final.toFixed(3), threshold: +threshold.toFixed(3), reasons };
}
export function noteSpoke(npc, G) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const day = G?.career?.s?.day ?? worldOf(G || WORLD || {}, npc).day;
  const st = motiveState.get(npc) || { lastSpokeAt: -1e9, spokeToday: 0, day };
  if (st.day !== day) { st.day = day; st.spokeToday = 0; }
  st.lastSpokeAt = now; st.spokeToday++; motiveState.set(npc, st);
}

// ------------------------------------------------------------------ JAP-88: autonomous NPC-to-NPC conversations
// Citizens near EACH OTHER (not near the player) who share a bond or a reason start and carry on 3-6 turn exchanges,
// each turn answering what the other just said. The player's position never starts, stops or restarts them.
const autoConvs = new Map();      // pair key -> conversation
const autoStats = { started: 0, turns: 0, ended: 0, overheard: 0, refusedNoMotive: 0, active: 0 };
const pairKey = (a, b) => { const x = String(a.id ?? a.p?.id ?? a.name), y = String(b.id ?? b.p?.id ?? b.name); return x < y ? x + '|' + y : y + '|' + x; };
const canConverse = (n) => n && n.shown && !n.held && (n.state === 'idle' || n.state === 'sit');
const dist2 = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);

export function tickAutonomousConversations(G, now = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
  if (!G?.career?.s || !G.cast?.list) return autoStats;
  WORLD = G;
  const people = G.cast.list.filter((n) => canConverse(n) && n.pos);
  const byKey = new Map(people.map((n) => [String(n.id ?? n.p?.id ?? n.name), n]));
  // carry on live conversations
  for (const [key, cv] of autoConvs) {
    const a = cv.a, b = cv.b;
    const apart = !canConverse(a) || !canConverse(b) || dist2(a, b) > 3.2 || Math.abs(a.pos.y - b.pos.y) > 1.5;
    if (apart) { autoConvs.delete(key); autoStats.ended++; cv.a._autoConv = cv.b._autoConv = null; continue; }
    if (now < cv.nextAt) continue;
    const speaker = cv.last === a ? b : a, listener = speaker === a ? b : a;
    let text = null;
    try { text = banter(G, speaker, { turn: cv.turn, prev: cv.lastText || '', toName: '' }); } catch (e) { text = null; }
    if (text) {
      cv.turn++; cv.last = speaker; cv.lastText = text; cv.log.push({ who: speaker.p?.name || speaker.name, text }); if (cv.log.length > 8) cv.log.shift();
      cv.nextAt = now + 2600 + text.length * 55;
      autoStats.turns++; noteSpoke(speaker, G);
      try { speaker.speak?.(Math.min(4, 0.8 + text.length * 0.04)); } catch (e) { }
      try { bus_emit(G, speaker, text); } catch (e) { }
      const P = G.player?.body?.pos; if (P && speaker.pos && Math.hypot(P.x - speaker.pos.x, P.z - speaker.pos.z) < 7) autoStats.overheard++;
      if (G.minds?.peerHear) { try { G.minds.peerHear(listener, speaker, text, { surface: 'autonomous' }); } catch (e) { } }
    } else cv.nextAt = now + 3000;
    if (cv.turn >= cv.maxTurns) { autoConvs.delete(key); autoStats.ended++; a._autoConv = b._autoConv = null; a._autoCool = b._autoCool = now + 60000 + Math.random() * 90000; }
  }
  // look for new conversations among people standing together, anywhere in the world
  if (now >= (autoStats._nextScan ?? 0)) {
    autoStats._nextScan = now + 1500;
    const busy = new Set(); for (const cv of autoConvs.values()) { busy.add(cv.a); busy.add(cv.b); }
    for (let i = 0; i < people.length && autoConvs.size < 40; i++) {
      const a = people[i]; if (busy.has(a)) continue; if ((a._autoCool ?? 0) > now) continue;
      for (let j = i + 1; j < people.length; j++) {
        const b = people[j]; if (busy.has(b) || (b._autoCool ?? 0) > now) continue;
        if (Math.abs(a.pos.y - b.pos.y) > 1.5 || dist2(a, b) > 2.8) continue;
        const ma = hasSomethingToSay(a, { G, other: b, now }), mb = hasSomethingToSay(b, { G, other: a, now });
        if (!ma.ok && !mb.ok) { autoStats.refusedNoMotive++; continue; }
        const bond = tiesBond(G, a, b);
        if (bond < 0.2 && !(ma.ok && mb.ok)) continue;   // strangers need both to have something to say
        const first = ma.score >= mb.score ? a : b;
        const second = first === a ? b : a;
        const key = pairKey(a, b);
        const cv = { key, a: first, b: second, turn: 0, last: null, lastText: '', nextAt: now + 400 + Math.random() * 1500, maxTurns: 3 + Math.floor(Math.random() * 4), log: [], reasons: [...new Set([...ma.reasons, ...mb.reasons])], bond: +bond.toFixed(2), startedAt: now };
        autoConvs.set(key, cv); busy.add(a); busy.add(b); a._autoConv = b._autoConv = cv; autoStats.started++;
        break;
      }
    }
  }
  autoStats.active = autoConvs.size;
  try { tickPlayerApproaches(G, now); } catch (e) { }
  return autoStats;
}
function bus_emit(G, n, text) {
  // spoken aloud through the same channel as other NPC speech; audible only within earshot, but the talk itself does not depend on it
  if (G._speechBus?.emit) G._speechBus.emit('bark', { npc: n, name: n.p?.name || n.name, text, why: 'chat' });
}
export function autonomousConversations() {
  return [...autoConvs.values()].map((cv) => ({ key: cv.key, members: [cv.a.p?.name || cv.a.name, cv.b.p?.name || cv.b.name], turn: cv.turn, maxTurns: cv.maxTurns, reasons: cv.reasons, bond: cv.bond, log: cv.log.slice() }));
}
export function autonomousStats() { const { _nextScan, ...s } = autoStats; return s; }
export function setSpeechBus(bus) { WORLD && (WORLD._speechBus = bus); PENDING_BUS = bus; }
let PENDING_BUS = null;
export function startAutonomousConversations(G, bus = null) {
  if (G._autonomousSpeech) return G._autonomousSpeech;
  if (bus) G._speechBus = bus; else if (PENDING_BUS) G._speechBus = PENDING_BUS;
  let last = 0;
  const tick = () => { const t = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (t - last < 500) return; last = t; if (G.clock?.paused) return; try { tickAutonomousConversations(G, t); } catch (e) { console.warn('autonomous talk', e); } };
  (G.tickers ||= []).push(tick);
  G._autonomousSpeech = { tick: () => tickAutonomousConversations(G), conversations: autonomousConversations, stats: autonomousStats, hasSomethingToSay: (n, ctx = {}) => hasSomethingToSay(n, { ...ctx, G }) };
  return G._autonomousSpeech;
}

// ------------------------------------------------------------------ JAP-88: citizens addressing the player, and the compact talk feed
// A motivated citizen near the player may speak to them, as a bubble plus a line in a small feed. Nothing opens,
// nothing locks: the player can answer (optional small tray), walk past, or ignore it, with no penalty.
const approachStats = { offered: 0, answered: 0, ignored: 0 };
const feed = [];
let feedEl = null, trayEl = null, trayNpc = null, lastApproachAt = -1e9;
const hasDom = () => typeof document !== 'undefined' && document.body;
function ensureFeed() {
  if (!hasDom() || feedEl) return;
  feedEl = document.createElement('div'); feedEl.id = 'jap88-feed';
  feedEl.style.cssText = 'position:fixed;left:14px;bottom:96px;width:min(340px,40vw);max-height:22vh;overflow:hidden;z-index:9;pointer-events:none;font:12px/1.35 system-ui,sans-serif;color:#f3ead6;text-shadow:0 1px 2px #000;display:flex;flex-direction:column;justify-content:flex-end;gap:3px';
  document.body.appendChild(feedEl);
}
function pushFeed(who, text) {
  feed.push({ who, text, at: Date.now() }); if (feed.length > 6) feed.shift();
  ensureFeed(); if (!feedEl) return;
  const live = feed.filter((f) => Date.now() - f.at < 24000).slice(-4);
  feedEl.innerHTML = '';
  for (const f of live) { const d = document.createElement('div'); d.style.cssText = 'background:rgba(18,14,10,.55);border-left:2px solid rgba(201,164,92,.7);padding:3px 7px;border-radius:3px'; d.textContent = f.who + ': ' + f.text; feedEl.appendChild(d); }
}
function showTray(G, n, text) {
  if (!hasDom()) return;
  if (!trayEl) {
    trayEl = document.createElement('div'); trayEl.id = 'jap88-tray';
    trayEl.style.cssText = 'position:fixed;right:14px;bottom:96px;width:min(300px,42vw);z-index:12;background:rgba(18,14,10,.82);border:1px solid rgba(201,164,92,.6);border-radius:6px;padding:8px 10px;font:12px/1.35 system-ui,sans-serif;color:#f3ead6;display:none';
    document.body.appendChild(trayEl);
  }
  trayNpc = n;
  trayEl.innerHTML = '';
  const hd = document.createElement('div'); hd.style.cssText = 'color:#e8cf96;margin-bottom:4px'; hd.textContent = (n.p?.name || n.name) + ' speaks to you';
  const ln = document.createElement('div'); ln.textContent = text; ln.style.marginBottom = '6px';
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px';
  const mk = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'flex:1;background:rgba(201,164,92,.18);color:#f6efdf;border:1px solid rgba(201,164,92,.6);border-radius:4px;padding:3px 6px;cursor:pointer;font:inherit'; b.onclick = fn; return b; };
  row.appendChild(mk('Reply', () => { approachStats.answered++; n._approachContext = { text, at: Date.now() }; hideTray(); try { import('./talk.js').then((m) => m.talkTo(G, n)).catch(() => {}); } catch (e) { } }));
  row.appendChild(mk('Not now', () => { approachStats.ignored++; hideTray(); }));
  trayEl.append(hd, ln, row); trayEl.style.display = 'block';
  clearTimeout(trayEl._t); trayEl._t = setTimeout(() => { if (trayEl.style.display !== 'none') approachStats.ignored++; hideTray(); }, 14000);
}
function hideTray() { if (trayEl) trayEl.style.display = 'none'; trayNpc = null; }

export function tickPlayerApproaches(G, now) {
  const P = G?.player?.body?.pos; if (!P || !G?.cast?.list) return;
  // log autonomous speech that happens within earshot into the feed
  for (const cv of autoConvs.values()) { const last = cv.log[cv.log.length - 1]; if (last && cv._fed !== last && cv.last?.pos && Math.hypot(cv.last.pos.x - P.x, cv.last.pos.z - P.z) < 9) { cv._fed = last; pushFeed(last.who, last.text); } }
  if (now - lastApproachAt < 20000 || G.talking || G.clock?.paused) return;
  let best = null, bm = null;
  for (const n of G.cast.list) {
    if (!n.shown || n.held || !n.pos || n._autoConv || n.child) continue;
    const d = Math.hypot(n.pos.x - P.x, n.pos.z - P.z); if (d > 6 || d < 0.8 || Math.abs((n.pos.y || 0) - (P.y || 0)) > 1.5) continue;
    if ((n._approachCool ?? 0) > now) continue;
    const m = hasSomethingToSay(n, { G, toPlayer: true, now });
    if (!m.ok || m.score < m.threshold + 0.12) continue;   // addressing the player takes a stronger reason than talking among themselves
    if (!best || m.score > bm.score) { best = n; bm = m; }
  }
  if (!best) return;
  let text = null;
  try { text = passing(G, best); } catch (e) { text = null; }
  if (!text) return;
  lastApproachAt = now; best._approachCool = now + 120000; noteSpoke(best, G); approachStats.offered++;
  try { best.speak?.(Math.min(4, 0.9 + text.length * 0.04)); } catch (e) { }
  try { G._speechBus?.emit?.('bark', { npc: best, name: best.p?.name || best.name, text, why: 'approach' }); } catch (e) { }
  pushFeed(best.p?.name || best.name, text);
  showTray(G, best, text);
  best._lastApproach = { text, reasons: bm.reasons };
}
export function approachStatsOf() { return { ...approachStats }; }
export function feedLines() { return feed.slice(); }

// ------------------------------------------------------------------ JAP-88: physical location, academic life, relevance
import { INSTITUTIONS, CLASSROOMS, COURSES, ACADEMY_FIELDS, termOfDay, ACA_NOUNS, ACA_ADJS, ACA_VERBS } from './academic_lexicon.js';

// what belongs in a place, keyed by words in the room's name or subtitle
const PLACE_THINGS = [
  [/house floor|chamber/i, ['the desks', 'the clerk’s table', 'the voting board', 'the galleries'], 'civ'],
  [/senate/i, ['the senators’ desks', 'the presiding chair', 'the galleries'], 'civ'],
  [/rotunda/i, ['the dome', 'the statues', 'the painted panels'], 'civ'],
  [/committee|hearing/i, ['the witness table', 'the dais', 'the papers'], 'civ'],
  [/cloakroom/i, ['the coat hooks', 'the quiet corners'], 'civ'],
  [/cabinet/i, ['the long table', 'the portfolios', 'the despatch boxes'], 'civ'],
  [/situation room/i, ['the maps', 'the cables', 'the duty officers'], 'mil'],
  [/staff room|anteroom/i, ['the advisers’ desks', 'the files'], 'wrk'],
  [/press/i, ['the reporters’ benches', 'the cameras', 'the podium'], 'new'],
  [/studio/i, ['the cameras', 'the lights', 'the news desk'], 'new'],
  [/high court|court/i, ['the bench', 'the bar', 'the witness stand'], 'law'],
  [/chapel/i, ['the pews', 'the altar', 'the candles'], 'phi'],
  [/library/i, ['the shelves', 'the reading tables', 'the atlases'], 'aca'],
  [/mess/i, ['the long tables', 'the mess kit', 'the kitchen'], 'foo'],
  [/lecture|hall of|strategy hall|school halls|classroom|common school/i, ['the lectern', 'the blackboard', 'the tiered benches', 'the notebooks'], 'aca'],
  [/academy|military college|naval/i, ['the drill square', 'the colours', 'the barracks'], 'mil'],
  [/stadium|athletic|ground/i, ['the pitch', 'the terraces', 'the scoreboard'], 'spo'],
  [/engine/i, ['the instruments', 'the humming cabinets'], 'sci'],
  [/residence|home|house on/i, ['the hearth', 'the kitchen', 'the front door'], 'fam'],
  [/hospital|infirmary|sick/i, ['the beds', 'the nurses', 'the medicine cabinet'], 'sci'],
  [/shop|market|store|service|booth/i, ['the counter', 'the shelves', 'the till'], 'eco'],
  [/exchange|bank/i, ['the trading floor', 'the boards', 'the clerks'], 'eco'],
  [/canal|waterfront|dock|harbour/i, ['the boats', 'the moorings', 'the water'], 'nei'],
  [/steps|portico|plaza|grounds/i, ['the columns', 'the steps', 'the crowd'], 'civ'],
  [/road|street|corridor|hall/i, ['the passers-by', 'the doorways'], 'nei'],
];

const withThe = (s) => { s = String(s || '').trim(); return !s ? '' : /^(the|a|an|your|my)\b/i.test(s) ? s.replace(/^The\b/, 'the') : (/^(strategy|navigation|naval|constitutional|engineering)/i.test(s) ? s : 'the ' + s); };

// where a citizen is standing right now: the exact room if indoors, else the nearest named spot outdoors
export function locationOf(G, n) {
  const pos = n?.pos;
  let room = null;
  try {
    const rooms = G?.B?.rooms || G?.cast?.B?.rooms;
    if (pos && G?.B?.roomAt) room = G.B.roomAt(pos.x, (pos.y || 0) + 0.6, pos.z);
    if (!room && n?.roomKey && rooms) room = rooms.find((r) => r.key === n.roomKey) || null;
  } catch (e) { room = null; }
  let name = '', sub = '', indoor = false, near = '';
  if (room && room.indoor !== false && room.key !== 'district' && room.key !== 'road' && room.key !== 'grounds') { name = String(room.name || ''); sub = String(room.sub || ''); indoor = true; }
  else if (room) { name = String(room.name || ''); sub = String(room.sub || ''); }
  if (!indoor && pos) {
    try {
      let best = null, bd = 28;
      for (const s of (G?.B?.spots || [])) { if (!s.label || s.label === 'Knock') continue; const d = Math.hypot(s.x - pos.x, s.z - pos.z); if (d < bd) { bd = d; best = s; } }
      if (best) near = String(best.label);
    } catch (e) { }
  }
  if (!indoor && !name) { name = near || (n?.job?.place ? String(n.job.place) : 'the street'); }
  const label = indoor ? withThe(name) : (near ? withThe(near) : withThe(name));
  const hay = name + ' ' + sub + ' ' + near + ' ' + (n?.title || '');
  let things = [], dom = null;
  for (const [re, th, d] of PLACE_THINGS) if (re.test(hay)) { things = th; dom = d; break; }
  // what is happening around them: what the people nearby are doing
  const around = [];
  try {
    if (pos) for (const o of (G?.cast?.list || [])) { if (o === n || !o.shown || !o.pos || !o.doing) continue; if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < 9) { const d = String(o.doing); if (!around.includes(d)) around.push(d); if (around.length >= 4) break; } }
  } catch (e) { }
  return { name, sub, indoor, near, label, things, dom, around, key: room?.key || null };
}

// academic life: which school, which classroom, which course is live at this hour in this term
function instOfPerson(n, P, L) {
  const hay = [n?.title, n?.doing, P?.role, P?.job, L?.name, L?.sub].filter(Boolean).join(' ');
  if (/naval academy|midship/i.test(hay)) return INSTITUTIONS[1];
  if (/military college|cadet|drill sergeant|commandant/i.test([n?.title, n?.doing, P?.role, P?.job].filter(Boolean).join(' '))) return INSTITUTIONS[0];
  if (/esopus university/i.test(hay)) return INSTITUTIONS[2];
  if (/havenport college/i.test(hay)) return INSTITUTIONS[3];
  if (/school of mines/i.test(hay)) return INSTITUTIONS[4];
  if (/nieuw haarlem college/i.test(hay)) return INSTITUTIONS[5];
  if (/college of medicine/i.test(hay)) return INSTITUTIONS[6];
  if (/common school|pupil|schoolmaster|schoolmistress|schoolteacher|at lessons/i.test(hay)) return INSTITUTIONS[7];
  if (/university|professor|lecturer|student/i.test(hay)) return INSTITUTIONS[2];
  if (/fellow|scholar|research/i.test(hay)) return { id: 'academy', name: 'the Academy', kind: 'research', learners: 'fellows', one: 'fellow', head: 'the Academy' };
  return null;
}
export function academicOf(G, n, P, W, L) {
  const inst = instOfPerson(n, P, L);
  if (!inst) return null;
  const s = G?.career?.s || {}, day = s.day || 1;
  const T = termOfDay(day);
  const hay = String(L?.name || '') + ' ' + String(L?.sub || '');
  const room = CLASSROOMS.find((c) => c.inst === (inst.id === 'academy' ? '' : inst.id) && hay.toLowerCase().includes(c.name.toLowerCase().replace(/^the /, ''))) || null;
  const hour = W?.hour ?? 12;
  const list = COURSES[inst.id] || [];
  const slot = hour < 10 ? 9 : hour < 11 ? 10 : hour < 12 ? 11 : hour < 14 ? 13 : hour < 16 ? 14 : null;
  const inClass = slot != null && ((day - 1) % 7) < 5;
  const course = inClass ? list.find((c) => c.h === slot) || null : null;
  // live term decisions, if the college has recorded its courses for this term
  let live = null;
  try { const A = s.terms || {}; const c = A[inst.id === 'mil' ? 'college' : inst.id]; const cs = c?.courses; if (Array.isArray(cs) && slot != null) { const k = cs.find((x) => x.h === slot); if (k?.title) live = k; } } catch (e) { }
  const lessons = course?.lessons || [];
  const lesson = lessons.length ? lessons[(T.week - 1) % lessons.length] : null;
  const weekend = ((day - 1) % 7) >= 5;
  const examDay = ((day - 1) % 7) === 4;
  const title = String(n?.title || '') + ' ' + String(P?.role || '');
  const teacher = /teach|instructor|professor|lecturer|sergeant|master|board|rector|commandant|tutor/i.test(title);
  return { inst, term: T, room, course: live ? { ...(course || {}), title: live.title } : course, lesson, inClass: inClass && !weekend, examDay, teacher, field: inst.kind === 'research' ? ACADEMY_FIELDS[hash(P?.name || '') % ACADEMY_FIELDS.length] : null };
}

const lc = (s) => s ? s[0].toLowerCase() + s.slice(1) : s;
const withArt = (s) => /^(the|a|an|my|our|your)\b/i.test(s) ? s : s;

// sentences grounded in the speaker's school, classroom and live course
export function academicLines(r, P, W, A, L) {
  if (!A) return [];
  const out = [];
  const who = A.teacher ? 'my ' + A.inst.learners : 'we';
  if (A.inst.kind === 'research') {
    out.push(() => 'At ' + A.inst.name + ' I have been working through ' + lc(A.field) + ', and it is slower going than I hoped.');
    out.push(() => 'The question I keep coming back to is in ' + lc(A.field) + '.');
    return out;
  }
  const course = A.course ? A.course.title : null;
  const place = A.room ? A.room.name : (L?.indoor && /lecture|hall|classroom|school/i.test(L.name) ? withThe(L.name) : null);
  if (course && A.inClass) {
    out.push(() => cap(who === 'we' ? 'We have' : cap(who) + ' have') + ' ' + course.toLowerCase() + ' at this hour' + (place ? ', here in ' + place : '') + '.');
    if (A.lesson) out.push(() => 'This week’s lesson in ' + course.toLowerCase() + ' is ' + lc(A.lesson) + ', and ' + (A.teacher ? 'I want every one of them to have it straight' : 'I am still working it out') + '.');
    if (A.course.terms?.length) { const t = pick(r, A.course.terms); out.push(() => cap(who === 'we' ? 'We are' : cap(who) + ' are') + ' on ' + t + ' in ' + course.toLowerCase() + ' today.'); }
  } else if (course) {
    out.push(() => 'Later today it is ' + course.toLowerCase() + ', and I ' + (A.teacher ? 'have the lesson to prepare' : 'have not looked at my notes yet') + '.');
  }
  if (A.room && !course) { const t = pick(r, A.room.terms); out.push(() => 'Here in ' + A.room.name + ' it is all ' + A.room.subj + ', and ' + t + ' comes up every week.'); }
  out.push(() => 'It is week ' + A.term.week + ' of ' + A.term.name + ' at ' + A.inst.name + ', ' + (A.term.week >= A.term.weeks - 2 ? 'so the examinations are close' : A.term.week <= 2 ? 'so the term is still finding its feet' : 'and the work is piling up steadily') + '.');
  if (A.examDay) out.push(() => 'Friday is examination day, and ' + (A.teacher ? 'I will be marking late' : 'I have been revising whenever I can') + '.');
  if (!A.teacher) out.push(() => pick(r, ['My marks this term depend on how I do in the next test.', 'I want to finish the term higher in the class list than I started.', 'I have an essay due before the end of the week, and half of it is still in my head.']));
  else out.push(() => pick(r, ['I have a stack of papers to mark before tomorrow.', 'Some of this class are ready for harder work, and some need another week on the basics.', 'Attendance has been good this term.']));
  return out;
}

// sentences grounded in the exact place and what is going on around them
export function placeLines(r, P, W, L) {
  const out = [];
  if (!L || !L.label) return out;
  if (L.things.length) { const th = pick(r, L.things); out.push(() => pick(r, ['Look at ' + th + ' here in ' + L.label, cap(th) + ' in ' + L.label + ' ' + (/s$/.test(th) && !/(ss|kit)$/.test(th) ? pick(r, ['tell their own story', 'have seen a lot this week', 'are busy again']) : pick(r, ['tells its own story', 'has seen a lot this week', 'is busy again'])), 'Here in ' + L.label + ', ' + th + ' ' + pick(r, ['are never still for long', 'see everything', 'keep me company'])]) + '.'); }
  if (L.around.length) { const d = pick(r, L.around); if (d.length < 70 && !/undefined/.test(d)) out.push(() => 'Just now, someone nearby is ' + d.replace(/^at /, 'at ').replace(/^[A-Z]/, (c) => c.toLowerCase()) + '.'); }
  if (!L.indoor && L.near) out.push(() => pick(r, ['Out here by ' + withThe(L.near) + ', you can hear half the town.', 'I pass ' + withThe(L.near) + ' most days.']) );
  return out;
}

// ---- relevance: what exactly was said, as a topic the answer must stay on
const TOPIC_KEYS = [
  [/\bbill\b|\bact\b|\blegislat/i, 'bill', 'civ'], [/\bfamil|\bwife\b|\bhusband\b|\bkids?\b|\bchildren\b|\bson\b|\bdaughter\b|\bparents?\b|\bmother\b|\bfather\b/i, 'family', 'fam'],
  [/\bmatch\b|\bgame\b|\bleague\b|\bteam\b|\bscore\b|\bpong\b|\bsport/i, 'match', 'spo'], [/\bweather\b|\brain|\bstorm|\bsnow|\bcold\b|\bwind/i, 'weather', 'wea'],
  [/\bwork\b|\bjob\b|\btrade\b|\bemploy|\bshift\b/i, 'work', 'wrk'], [/\bprice|\bbread\b|\bcost|\bmoney\b|\bwage|\brent\b|\beconom/i, 'prices', 'eco'],
  [/\bclass|\blesson|\bcourse|\bexam|\blecture|\bstud(y|ies|ying)|\bschool|\bterm\b|\bgrade|\bmarks?\b|\bsyllabus|\bhomework/i, 'classes', 'aca'],
  [/\bhome\b|\bhouse\b|\blive\b|\bwhere are you from/i, 'home', 'nei'], [/\bnews\b|\bheard\b|\brumou?r/i, 'news', 'new'], [/\bcourt\b|\btrial\b|\bjudge/i, 'court', 'law'],
  [/\barmy\b|\bnavy\b|\bdrill\b|\bcadets?\b|\bsoldier/i, 'service', 'mil'], [/\bhow are you|\bhow do you do|\bhow are things|\bhow goes/i, 'yourself', 'phi'],
  [/\bplan|\bgoing to do|\bintend|\bhope/i, 'plans', 'phi'], [/\bfood\b|\blunch\b|\bdinner\b|\beat|\bhungry|\bcoffee/i, 'food', 'foo'],
];
export function topicOfSaid(said, W, P, A) {
  const t = String(said || '');
  if (!t.trim()) return null;
  // Score all matching topics by intent cues, specificity, and position (last clause / question focus wins over incidental first keyword)
  let bestMatch = null, bestScore = -1;
  const isQuestion = /\?|^(why|how|what|who|where|when|do you|are you|did you|will you|can you)/i.test(t.trim());
  for (const [re, key, dom] of TOPIC_KEYS) {
    const gRe = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m, hits = 0, lastIdx = -1, maxLen = 0;
    while ((m = gRe.exec(t)) !== null) { hits++; lastIdx = m.index; maxLen = Math.max(maxLen, m[0].length); }
    if (!hits) continue;
    let sc = hits * 3 + maxLen * 0.25 + (lastIdx / Math.max(1, t.length)) * 2.2;
    if (isQuestion && (key === 'yourself' || key === 'plans' || key === 'work' || key === 'prices' || key === 'classes' || key === 'family')) sc += 1.2;
    // De-prioritize incidental 'bill' if user is asking about personal/everyday topics
    if (key === 'bill' && /\b(dollar|pay|rent|grocery|food|electric|utility)\s+bill\b/i.test(t)) sc -= 6;
    if (sc > bestScore) { bestScore = sc; bestMatch = [re, key, dom]; }
  }
  if (bestMatch) {
    const [re, key, dom] = bestMatch;
    let label = null;
    if (key === 'bill') label = W?.bill ? 'the ' + W.bill.title : 'the bill';
    else if (key === 'family') label = 'my family';
    else if (key === 'match') label = W?.league ? 'the match between the ' + W.league.a + ' and the ' + W.league.b : 'the match';
    else if (key === 'weather') label = 'the weather';
    else if (key === 'work') label = 'my work';
    else if (key === 'prices') label = 'prices';
    else if (key === 'classes') label = A?.course ? A.course.title.toLowerCase() : A ? 'my studies' : 'the schools';
    else if (key === 'home') label = 'home';
    else if (key === 'news') label = 'the news';
    else if (key === 'court') label = 'the court';
    else if (key === 'service') label = 'the service';
    else if (key === 'yourself') label = null;
    else if (key === 'plans') label = 'my plans';
    else if (key === 'food') label = 'food';
    return { key, dom, label, question: /\?/.test(t) };
  }
  return null;
}

// a direct answer on the asked topic, built from real state
export function answerTopic(r, P, W, L, A, tp) {
  const out = [];
  switch (tp.key) {
    case 'bill': {
      if (W.bill) { const st = W.bill.stage === 'floor' ? 'on the floor' : W.bill.stage === 'committee' ? 'still in committee' : 'before the House'; out.push('The ' + W.bill.title + ' is ' + st + ', and ' + pick(r, ['I have read it twice', 'I am waiting to see who moves on it', 'it will touch people like me', 'I have my doubts about parts of it']) + '.'); }
      else out.push(pick(r, ['There is no bill on the floor just now, so there is less to argue about than usual.', 'Nothing is on the floor today. The last bill is still being talked about, though.']));
      out.push(pick(r, ['What matters to me is whether it helps the people who pay for it.', 'I judge a bill by what it does on our street, not by who wrote it.', 'Ask me again after the vote, and I will tell you what I really think.']));
      break;
    }
    case 'family': {
      const k = P.kin || {};
      if (k.spouse) out.push(String(k.spouse).split(',')[0] + ' ' + pick(r, ['is well, and keeps the house running better than I ever could', 'has been busy lately', 'would tell you I work too much']) + '.');
      if (P.kids) out.push('My ' + (P.kids > 1 ? (['two','three','four','five','six'][P.kids-2] || P.kids) + ' children are' : 'child is') + ' ' + pick(r, ['growing fast', 'well, and louder every week', 'the best part of my day']) + '.');
      if (!k.spouse && !P.kids) out.push(P.homePlace ? 'My family is scattered, and I go back to ' + P.homePlace + ' when I can.' : pick(r, ['My family is well enough, thank you for asking.', 'We keep in touch by letter more than by visits.']));
      if (P.town) out.push('Most of my people are still in ' + P.town + '.');
      break;
    }
    case 'match': {
      if (W.league) out.push(W.league.draw ? 'The ' + W.league.a + ' and the ' + W.league.b + ' drew, ' + W.league.hi + ' to ' + W.league.lo + '.' : 'The ' + W.league.w + ' beat the ' + W.league.l + ', ' + W.league.hi + ' to ' + W.league.lo + '.');
      else out.push('I have not seen the latest result yet.');
      out.push(pick(r, ['I watched what I could of it.', 'The talk at work has been about nothing else.', 'I care more about the next match than the last one.']));
      break;
    }
    case 'weather': {
      const wx = { rain: 'It is raining', storm: 'There is a storm coming in', snow: 'There is snow about', clear: 'The sky is clear', fog: 'The fog has not lifted', cloud: 'It is cloudy', cloudy: 'It is cloudy', overcast: 'The sky is overcast' }[W.weather] || 'The weather is holding';
      out.push(wx + ' this ' + W.tod + (W.flood > 0.25 ? ', and the river is up again' : '') + '.');
      out.push(pick(r, ['I hope it holds for the rest of the week.', 'It makes the walk home slower.', 'Farmers will have their own view of it.']));
      break;
    }
    case 'work': {
      if (P.workplace) out.push('I work at ' + P.workplace + (P.trade ? ', as ' + (/^[aeiou]/i.test(P.trade) ? 'an ' : 'a ') + P.trade.toLowerCase() : '') + '.');
      else if (P.role) out.push('My work is as ' + (/^[aeiou]/i.test(P.role) ? 'an ' : 'a ') + lc(P.role) + '.');
      if (P.doing) out.push('Right now I am ' + P.doing.replace(/\.$/, '') + '.');
      out.push(pick(r, ['It keeps me busy, and I would not have it otherwise.', 'Some days it is harder than others.', 'There is always more to do than hours to do it.']));
      break;
    }
    case 'prices': {
      if (W.bread != null) out.push('Bread is at ' + W.bread.toFixed(2) + ', ' + (W.bread > 2.75 ? 'dearer than it was' : W.bread < 2.45 ? 'cheaper than it was' : 'about what it has been') + '.');
      out.push(P.homePlace ? 'With a household at ' + P.homePlace + ', I watch every coin.' : pick(r, ['Everyone I know is counting coins more carefully.', 'Wages have not kept up, whatever the papers say.']));
      break;
    }
    case 'classes': {
      if (A) { const ls = academicLines(r, P, W, A, L).map((f) => f()); if (ls.length) out.push(ls[0]); if (ls.length > 1) out.push(ls[1]); }
      else out.push(pick(r, ['I left school a long time ago, but I still read when I can.', 'The schools matter more than most people think. Ask any parent.', 'My own schooling was short, and I have been making up for it ever since.']));
      break;
    }
    case 'home': out.push(P.homePlace ? 'I live at ' + P.homePlace + '.' : P.town ? 'I am from ' + P.town + '.' : 'Home is wherever the day ends for me.'); break;
    case 'news': if (W.gossip.length) out.push('What I have heard is this: ' + lc(pick(r, W.gossip).replace(/[.!?]+$/, '')) + '.'); else out.push(pick(r, ['Nothing new has reached me today.', 'No news worth repeating has come my way since morning.', 'The papers have been quiet, as far as I can tell.', 'I have heard nothing I would pass on.', P.workplace ? 'Nobody at ' + P.workplace + ' has mentioned anything new.' : 'It has been a quiet day for talk.', P.town ? 'Whatever is happening in ' + P.town + ', it has not reached me yet.' : 'If there is news, it is keeping to itself.'])); break;
    case 'court': out.push(pick(r, ['The court moves slowly, but it usually gets there.', 'I would rather settle things before they reach a judge.'])); break;
    case 'service': out.push(pick(r, ['The service asks a lot, and it gives a lot back.', 'Discipline is the whole of it, whatever else people say.'])); break;
    case 'yourself': out.push(pick(r, P.optimism > 0.55 ? ['Well enough, thank you.', 'I cannot complain.', 'Better than last week.'] : ['Tired, if I am honest.', 'I have had better days.', 'Getting by.'])); if (P.doing) out.push('I am ' + P.doing.replace(/\.$/, '') + ' just now.'); break;
    case 'plans': if (P.goal) out.push('What I am working toward is ' + P.goal + '.'); else out.push('My plans are modest: finish the week well.'); break;
    case 'food': out.push(pick(r, ['I could eat, now that you mention it.', 'Lunch was a long time ago.', 'There is bread and cheese waiting at home.'])); break;
  }
  return out;
}

export function academicLexiconStats() { return academicWordCount(); }
