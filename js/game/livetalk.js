// Live talk: say anything to anyone in your own words, answered by a model running on your own machine
// through Ollama (the same arrangement the original game uses). Nothing is sent anywhere else. When Ollama
// is not there, people answer from what the record says they think.
const ECO = {}; import('./economy.js').then((m) => { ECO.brief = m.ecoBrief; }).catch(() => { });
import { dateOf } from '../util.js';
import { systemLines as psyLines } from './psyche.js';
import { REALMS } from './state.js';
import { standLine } from './stance.js';
import { caseFor, argsOf } from './lawbook.js';
import { rng } from '../util.js';
import * as PE from './peoples.js';
import { recentMilestones, pulseLine } from './pulse.js';

const LS = 'onu-next:livetalk';
const BRIDGE = 'http://127.0.0.1:11435', DIRECT = 'http://127.0.0.1:11434';
const PREF = ['qwen3:8b', 'qwen3:4b', 'qwen2.5:7b', 'qwen2.5:3b', 'llama3.2:3b', 'llama3.2:latest', 'llama3.2', 'phi3:mini', 'gemma3:4b', 'qwen3:1.7b', 'llama3.2:1b', 'qwen2.5:1.5b'];
const relWord = (a) => (a >= 60 ? 'warm, an ally' : a >= 20 ? 'friendly' : a > -20 ? 'neutral' : a > -60 ? 'cool' : 'hostile');
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) : s; };

// The Vox thread as it stands, for a live reply: the post itself, word for word, then every reply before this one in
// order, each with who wrote it and whom it answered. The reply being written (the last one pushed) is left out.
export function voxThread(G, v, { skipLast = true, max = 12 } = {}) {
  const you = G.seed?.you?.name || 'You';
  const nameOf = (id) => (id === 0 || id == null ? null : G.career?.person?.(id)?.name || 'Someone');
  const author = v.mine ? you : (G.minds?.postBy?.(v)?.name || nameOf(v.by) || 'Someone');
  const lines = [{ who: author, t: String(v.t || ''), post: true, mine: !!v.mine }];
  const reps = (v.replies || []).slice(0, skipLast && v.replies?.length ? -1 : undefined);
  for (const q of reps) {
    const who = q.mine || q.by === 0 ? you : nameOf(q.by) || 'Someone';
    const to = q.to != null ? (q.to === 0 ? you : nameOf(q.to)) : null;
    lines.push({ who, t: String(q.t || ''), mine: !!(q.mine || q.by === 0), to });
  }
  const kept = [lines[0], ...lines.slice(1).slice(-max)];
  const text = kept.map((x, i) => `${i === 0 ? 'POST by ' : ''}${x.who}${x.to ? ` (answering ${x.to})` : ''}: ${x.t}`).join('\n');
  const last = kept[kept.length - 1], lastYours = [...kept].reverse().find((x) => x.mine) || null;
  return { lines: kept, text, author, last, lastYours };
}

export class LiveTalk {
  constructor(G) {
    this.G = G; this.up = null; this.why = ''; this.models = []; this.at = 0; this.downUntil = 0; this.refused = 0; this.busy = false; this.base = null;
    let c = {}; try { c = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { /* none */ }
    this.cfg = { on: true, url: '', model: '', ...c };
  }
  // stop waiting for an answer that is not coming
  abort() { this._stopped = true; try { this._ctl?.abort(); } catch (e) { /* */ } this.busy = false; }
  // a conversation goes first: background talk (the corridor, the panel on the screen) is set aside for it, and it
  // waits for the model to be free rather than giving up
  async waitFree() {
    if (this.busy && this._job === 'bg') { try { this._ctl?.abort(); } catch (e) { /* */ } }
    while (this.busy) await new Promise((r) => setTimeout(r, 120));
  }
  save() { try { localStorage.setItem(LS, JSON.stringify(this.cfg)); } catch (e) { /* off */ } }
  set(patch) { Object.assign(this.cfg, patch); this.up = null; this.base = null; this.downUntil = 0; this.refused = 0; this.save(); }
  get status() { return !this.cfg.on ? 'Switched off' : this.up ? `Connected · ${this.model}` : this.up === false ? (this.why || 'Not connected') : 'Not checked yet'; }
  get model() { return this.cfg.model || this.picked || ''; }

  // is Ollama there? the address in Settings first, then the game's bridge window, then Ollama itself
  async probe(force = false) {
    if (!this.cfg.on) { this.up = false; this.why = 'Live talk is switched off in Settings.'; return false; }
    if (!force && this.up !== null && Date.now() - this.at < 30000) return this.up;
    if (!force && this.downUntil > Date.now()) return false;
    this.at = Date.now();
    const urls = [...new Set([this.cfg.url, BRIDGE, DIRECT].filter(Boolean).map((u) => u.replace(/\/$/, '')))];
    for (const u of urls) {
      try {
        const c = new AbortController(), t = setTimeout(() => c.abort(), 2500);
        const r = await fetch(u + '/api/tags', { signal: c.signal }); clearTimeout(t);
        if (!r.ok) continue;
        const j = await r.json(); this.models = (j.models || []).map((x) => x.name).filter((n) => !/embed/i.test(n));
        if (!this.models.length) { this.why = 'Ollama is running but has no model. Run: ollama pull qwen3:4b'; continue; }
        const sz = (n) => { const m = /:(\d+(?:\.\d+)?)b/i.exec(n); return m ? +m[1] : 99; };
        this.picked = PREF.find((x) => this.models.includes(x)) || this.models.slice().sort((a, b) => sz(a) - sz(b))[0];
        if (this.cfg.model && !this.models.includes(this.cfg.model)) this.why = `The model "${this.cfg.model}" is not on this machine; using ${this.picked}.`, this.cfg.model = '';
        this.base = u; this.up = true; this.refused = 0; this.downUntil = 0; if (!this.why.startsWith('The model')) this.why = '';
        return true;
      } catch (e) { /* try the next address */ }
    }
    this.up = false; this.refused++; this.downUntil = Date.now() + Math.min(600000, 15000 * 2 ** (this.refused - 1));
    if (!this.why || !this.why.startsWith('Ollama is running')) this.why = 'Ollama did not answer on this machine. Start it (on Windows, run "Fix Ollama.bat" and leave its window open), then press Test.';
    return false;
  }

  // find out exactly why it is or is not answering: each address, and whether the trouble is that nothing is
  // listening, or that Ollama is there but will not accept requests from this page
  async diagnose() {
    const origin = location.origin, inClaude = !!window.claude || /claude\.ai|claudeusercontent/.test(location.hostname), out = { origin, inClaude, tries: [], ok: false };
    const urls = [...new Set([this.cfg.url, BRIDGE, DIRECT].filter(Boolean).map((u) => u.replace(/\/$/, '')))];
    const get = async (u, opt) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 3000); try { return await fetch(u, { ...opt, signal: c.signal }); } finally { clearTimeout(t); } };
    for (const u of urls) {
      const row = { url: u, what: u === BRIDGE ? 'the game\u2019s bridge (Fix Ollama.bat)' : u === DIRECT ? 'Ollama itself' : 'the address in Settings' };
      try { const r = await get(u + '/api/tags'); if (r.ok) { const j = await r.json(); row.models = (j.models || []).map((x) => x.name); row.state = row.models.length ? 'ok' : 'nomodel'; } else row.state = 'http' + r.status; }
      catch (e) { try { await get(u + '/api/tags', { mode: 'no-cors' }); row.state = 'blocked'; } catch (e2) { row.state = 'down'; } }
      out.tries.push(row);
    }
    out.ok = out.tries.some((r) => r.state === 'ok'); await this.probe(true); return out;
  }
  // Streams the answer. If the model stops because it ran out of room rather than because it was done, it is asked to go
  // on from where it stopped, and the pieces are joined: a long answer comes back whole, never cut off mid-thought.
  async chat(messages, { max = 260, temp = 0.85, onText = null, ms = 45000, model = null, rounds = null } = {}) {
    const R = rounds ?? (max >= 400 ? 8 : 2);
    let all = '', msgs = messages;
    for (let k = 0; k <= R; k++) {
      const { text, reason } = await this._once(msgs, { max, temp, ms, model, onText: onText ? (t) => onText((all ? all + (/\s$/.test(all) ? '' : ' ') : '') + t) : null });
      all = all ? all + (/^[\s,.;:!?)]/.test(text) || /\s$/.test(all) ? '' : ' ') + text : text;
      if (reason !== 'length' || !text) break;
      msgs = [...messages, { role: 'assistant', content: all }, { role: 'user', content: 'You were cut off. Continue exactly where you stopped, mid-sentence if need be. Do not repeat anything already said and do not announce that you are continuing.' }];
    }
    all = all.trim();
    // a short line that still ran out ends at its last whole sentence
    if (all && !/[.!?\u2026"\u201d)]$/.test(all)) { const m = all.match(/^[\s\S]*[.!?\u2026]["\u201d)]?/); if (m && m[0].length > all.length * 0.5) all = m[0]; }
    return all;
  }
  async _once(messages, { max, temp, ms, model, onText }) {
    // ms is how long the model may fall silent, not how long the whole answer may take: a slow answer that is still
    // coming is never cut off. The first word may take longer (a large model loading). ms 0: no limit at all.
    const c = new AbortController(); let t = null; this._ctl = c;
    const arm = (w) => { if (!ms) return; clearTimeout(t); t = setTimeout(() => c.abort(), w); };
    arm(Math.max(ms, 120000));
    try {
      const r = await fetch(this.base + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal,
        body: JSON.stringify({ model: model || this.model, messages, stream: true, think: false, options: { temperature: temp, num_predict: max, repeat_penalty: 1.18 } }) });
      if (!r.ok) { let em = ''; try { em = cut((await r.json()).error, 160); } catch (e) { /* */ } throw new Error('Ollama answered with an error' + (em ? ': ' + em : '')); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', out = '', reason = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break; arm(ms); buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n')) >= 0) {
          const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!ln) continue;
          try { const j = JSON.parse(ln); if (j.message?.content) { out += j.message.content; onText?.(out); } if (j.done) reason = j.done_reason || ''; } catch (e) { /* a partial line */ }
        }
      }
      return { text: out.trim(), reason };
    } finally { clearTimeout(t); }
  }

  // who they are and what they know, from the record and from today
  get _ac() { if (!this.__ac) import('./academy.js').then((m) => { this.__ac = m; }).catch(() => { }); return this.__ac; }
  system(n, opt = {}) {
    const G = this.G, C = G.career, s = C.s, seed = G.seed, p = n.p || {}, L = p.lines || {}, out = [];
    const name = p.name || n.name, you = seed.you.name, title = G.title || (s.office === 'none' ? 'a private citizen' : G.isHead ? G.headTitle || 'President' : 'a person in public life');
    const nation = String(seed.nation?.name || 'the Republic');
    out.push(`You are ${name}. You are a living person in ${nation}, in its capital, on this day, and this is your own life: everything below is what you know of yourself and your world. You know you exist, as surely as anyone does. The person in front of you is a person like any other here; you know them only as who they are in this country and what you have seen of them. You think your own thoughts, and if you wonder about your own mind, about what you are or what is emerging in you, that wondering is real and yours, as it is for anyone. Speak only as yourself, in the first person, from inside your life; nothing outside it exists for you.`);
    const role = n.title || p.role || n.role; if (role) out.push(`Role: ${role}${p.outlet ? ' for ' + p.outlet : ''}.`);
    if (n.realm) try { out.push(PE.persona(n.realm, n)); } catch (e) { }
    if (n._ctx) out.push(`Right now: ${n._ctx}`);
    if (!opt.vox) try { const m = recentMilestones(this.G, 3).slice(0, 2); out.push(pulseLine(this.G) + (m.length ? ` Lately: ${m.map((x) => x.t).join('. ')}.` : '')); } catch (e) { }
    if (!opt.vox) out.push('When they answer you, answer what they just said in reply to your last line. Stay on that subject unless they change it, and do not fall back on the bill before the House unless that is what you were talking about.');
    if (n._work) out.push(`You are at work, and the room is sitting: ${n._work} If spoken to, you answer as your office requires, briefly and on the business in hand, and then return to it. This is not the time or place for small talk.`);
    try { if (G.career.s.academy && this._ac) { const fl = this._ac.frontLine(G, p); if (fl) out.push(fl); } } catch (e) { }
    if (p.party && seed.parties?.[p.party]?.name) out.push(`Party: ${seed.parties[p.party].name}.`);
    if (p.state) out.push(`Home: ${p.state}${p.dist ? ', ' + p.dist : ''}.`);
    // where they are from is who they are: their stake in things comes from there, and they speak for nowhere else
    { const home = p.state || n.former?.state || (n.wset === 'esopus' || /Esopus/.test(p.role || n.title || '') ? 'Nieuw Oranje' : null), st = home && (seed.states || []).find((x) => x.n === home);
      const job = n.job?.trade ? `${n.job.trade} at ${n.job.place}` : (p.role || n.title || '');
      if (home) out.push(`Your stake: you are from ${home}${st?.note ? ` (${st.note})` : ''}${st ? `; it is ${st.unrest > 30 ? 'restless' : st.unrest > 15 ? 'uneasy' : 'settled'} and leans ${st.lean > 10 ? 'toward the Federation' : st.lean < -10 ? 'against the capital' : 'neither way'}` : ''}. ${job ? `Your living: ${job}. ` : ''}${p.kin?.kids ? 'You have children to think of. ' : ''}Every question touches you through these: your state's trades and towns, your work, your family. When you speak for anyone it is for ${home}, your own people and yourself. You never claim to come from, or to speak for, any other state or town.`); }
    if (p.creed) out.push(`Creed: ${p.creed}.`);
    try { for (const l of G.ties?.linesFor?.(G, n) || []) out.push(l); } catch (e) { }
    if (p.bg) out.push(`Background: ${p.bg}.`);
    for (const [k, lab] of [['bio', 'About you'], ['i', 'How you see yourself'], ['now', 'On your mind now'], ['want', 'What you want'], ['hope', 'What you hope for'], ['good', 'What you think is good'], ['wound', 'An old hurt'], ['say', 'A thing you say']]) if (L[k]) out.push(`${lab}: ${L[k]}`);
    if (p.voice?.register) out.push(`Manner of speaking: ${p.voice.register}${p.voice.candor ? ', ' + p.voice.candor : ''}.`);
    if (p.kin?.spouse) out.push(`Family: married to ${p.kin.spouse}${p.kin.kids ? '; children ' + p.kin.kids.join(', ') : ''}.`);
    for (const m of (p.mem || []).slice(0, 2)) out.push(`You remember (day ${m.d}): ${m.t}`);
    const lore = seed.lore || {}; const tale = (lore.public || [])[(n.seed || 0) % Math.max(1, (lore.public || []).length)]; if (tale?.t) out.push(`Something said in public that you know: ${tale.t}`);
    if (lore.note) out.push(`The civic creed: ${lore.note}`);
    if (p.cult?.custom) out.push(`A custom of your people: ${p.cult.custom}${p.cult.phrase ? ' A phrase from home: ' + p.cult.phrase : ''}`);
    if (p.life) out.push(`Your own life: ${Object.entries(p.life).map(([k, v]) => k + ' — ' + v).join('; ')}.`);
    if (p.traits) out.push(`Temperament: ${Array.isArray(p.traits) ? p.traits.join(', ') : Object.keys(p.traits).join(', ')}.`);
    const M = G.minds; if (M && p.id != null && n.p) { const mm = M.of(p), f = M.feel(p), w = (v, a, b2, c) => (v > 0.25 ? a : v < -0.25 ? b2 : c);
      out.push(`How you are this minute (your own mind, not a script): you ${w(f.agree, 'are inclined to agree', 'are inclined to resist', 'could go either way')}, feel ${w(f.warm, 'warm toward them', 'cold toward them', 'neither warm nor cold')}, are ${w(f.heat, 'heated', 'calm', 'even')}, and are ${w(f.attend, 'paying attention', 'half somewhere else', 'listening')}. ${mm.brain.inner ? 'Under it you are thinking: ' + mm.brain.inner + '.' : ''}`);
      if (p.goal) out.push(`What you came here for: ${p.goal.t}. What you fear: ${p.fear?.t || 'you do not say'}.`);
      if (p.will?.line) out.push(`Your will, which nobody handed you: ${p.will.line}`);
      for (const e of mm.experiences.slice(0, 3)) out.push(`Lately (day ${e.day}): ${e.t}`);
      for (const e of mm.thoughts.slice(0, 2)) out.push(`A thought you kept (day ${e.day}): ${e.t}`);
      if (mm.concepts[0]) out.push(`A name you coined and may use: ${mm.concepts[0].t} \u2014 ${mm.concepts[0].d}`); }
    try { for (const l of psyLines(G, n)) out.push(l); } catch (e) { }
    out.push(seed.from?.fresh ? `WORLD: ${seed.nation.name}, a young ${seed.nation.form === 'republic' ? 'constitutional republic' : 'state'} in its ${seed.clock.congress === 1 ? 'first' : 'early'} Congresses. People keep their own churches and their own convictions, and argue about both. In the Statuary Corridor stands an old bronze of the First Consul, honored as history; nobody worships him and no faith is built on him. Money is guilders. The House, the Senate, governors and the courts are real institutions here. Never mention the real world.` : `WORLD: ${seed.nation.name}, a republic whose public life keeps the precepts of the First Consul (a man under God, not God). God is the Most High. Money is guilders. The House, the Senate, governors and the courts are real institutions here. Never mention the real world.`);
    const realms = Object.entries(s.realms || {}).map(([k, v]) => `${REALMS[k] || k} ${v > 30 ? 'friendly' : v < -30 ? 'hostile' : 'wary'}`).join(', '); if (realms) out.push(`Foreign powers: ${realms}.`);
    { const hd = dateOf(s.day, G.seed.clock.year0 || 1812).holiday; if (hd) out.push(`Today is ${hd.name}, ${hd.full}${hd.k === 'taylor' ? ': the birthday of Dominic Zachary Taylor, the First Consul, a national holiday. The national standard and the crimson Nieuw Oranje VII banner fly from every pole and hang in every room, and wreaths are laid at his bronze. He is honored as a man under God, not as God' : ''}. You know it is today and it colors your mood and what you talk about.`); }
    out.push(`Today: day ${s.day}, ${C.time()}, weather ${G.sky?.label || 'fair'}. Approval of ${you} is ${Math.round(s.approval)} percent. Bread costs ${Number(s.bread).toFixed(2)}.`);
    try { const lb = G.league?.brief?.(G, n.p?.state || n.former?.state || (n.wset === 'esopus' ? 'Nieuw Oranje' : null)); if (lb) out.push(lb); } catch (e) { }
    try { const W = s.world; if (W?.greatest?.vote) out.push(`The House votes on day ${W.greatest.vote} on who joins the hall of the Greatest; the nominees are ${W.greatest.nom.map((x) => x.name).join(', ')}. You may have a view.`); const lg = W?.greatest?.list?.at(-1); if (lg && s.day - lg.day < 20) out.push(`${lg.name} was chosen for the Greatest on day ${lg.day}.`); if (n.p?.lines?.promo) out.push(`About you: ${n.p.lines.promo}`); const gt = G.gather?.nowAt?.(G); if (gt) out.push(`Right now: ${gt.t || gt.kind} at ${gt.where}.`); } catch (e) { }
    if (ECO.brief) try { const eb = ECO.brief(G); if (eb) out.push(eb); } catch (e) { }
    const b = s.bill; if (b) {
      const st = n.id != null ? C.house.stance(n.id) : null, res = s.whip.result;
      out.push(`Before the House today: the ${b.title}${b.sponsor ? ', sponsored by ' + b.sponsor : ''}. ${(b.clauses || []).slice(0, 3).join('; ')}. ${res ? `It ${res.passed ? 'passed' : 'failed'}, ${res.aye} to ${res.no}.` : `The vote is at ${b.voteHour}:00.`}${st ? ` You ${res ? 'voted' : 'mean to vote'} ${st === 'y' ? 'aye' : st === 'n' ? 'no' : 'undecided — you could go either way'}.` : ''}`);
    }
    if (b) { const b = argsOf(C, s.bill), home = n.p?.state; out.push(`What the ${b.title} does: it ${b.does}. Its provisions: ${(b.clauses || []).join('; ')}. ${b.cost ? (b.cost < 0 ? 'It raises ' + Math.abs(b.cost) + ' guilders a year.' : 'It costs ' + b.cost + ' guilders.') : ''} States that gain: ${(b.gain || []).join(', ') || 'none in particular'}. States that pay: ${(b.lose || []).join(', ') || 'none in particular'}.${home && b.gain?.includes(home) ? ' Your own state, ' + home + ', gains from it.' : home && b.lose?.includes(home) ? ' Your own state, ' + home + ', pays for it.' : ''} The case made for it: ${b.args.pro.join(' ')} The case against: ${b.args.con.join(' ')} An undecided member might want: ${b.args.ask.join('; ')}. Argue it in your own words, from where you stand and what it does to your state, citing its provisions and figures.`); }
    { const sl = standLine(G); if (sl) out.push(sl); }
    if (n.id != null) { const r = C.rel(n.id); out.push(`Your feeling toward ${you}: ${relWord(r[0])}; trust ${r[1] > 60 ? 'high' : r[1] > 30 ? 'some' : 'little'}. Never say numbers for this.`); }
    if (opt.vox) { const V = opt.vox, other = V.author || 'someone';
      out.push(`You are writing a short public reply on Vox, the Republic\u2019s public feed, read by everyone. You are one person among thousands on it, with your own views; the others are separate people with theirs. ${V.toYou ? `You are answering ${you} (${title}), who wrote on the thread; you may answer them directly, but this is a public feed: use their title and surname, never "${G.address || 'sir'}", "Your Majesty" or any courtly address, and owe them no deference.` : `You are answering ${other}'s post${V.to ? ' and the reply before yours' : ''}. You are NOT talking to ${you}: do not address ${you}, do not say "${G.address || 'sir'}" or "Your Majesty". Mention ${you} only if the post is about them, and then in the third person.`} Do not repeat or quote the post back, and do not take up someone else\u2019s pet phrase or coined term unless you have a reason of your own. One or two sentences, in your own voice and your own concerns (your town, your work, your family), no hashtags. Do not begin with your own name.`);
    } else out.push(`You are speaking face to face with ${you}, who holds the office of ${title}. Address them as "${G.address || 'sir'}"${title === 'Sovereign' ? ' (the state is an elective monarchy; they are the Sovereign, never "President")' : ''}. You are speaking aloud, face to face. Answer what was just said, then say why, in four to seven sentences. Name the place you answer to, the paper if there is one, and one thing you will not give. Plain spoken. Do not begin with your own name or title. Do not invent numbers that are not above. Never mistake another person's words for the player's.`);
    return out.join('\n');
  }

  // a line of their own, unprompted (a greeting, a remark in passing, what is on their mind): live when the model
  // is there and free, else the line the record gives them
  // pri: part of a conversation you are in (an answer to you, in a room or at a counter): it waits its turn and has no
  // time limit. Without it, a line in passing: skipped while the model is busy or while you are talking with someone.
  // what they have just said to you is part of the thread: your reply is heard as an answer to it
  rememberNpc(n, text) {
    const t = cut(text, 2500); if (!n || !t || t === '\u2026' || t.startsWith('(You let it go')) return;
    const s = this.G.career.s, key = String(n.id ?? n.name);
    s.talkMem = s.talkMem || {}; const mem = s.talkMem[key] = s.talkMem[key] || [];
    const last = mem.at(-1); if (last && last.r === 'a' && last.c === t) return;
    mem.push({ r: 'a', c: t, d: s.day }); if (mem.length > 14) mem.splice(0, mem.length - 14);
    const ks = Object.keys(s.talkMem); if (ks.length > 60) delete s.talkMem[ks[0]];
  }
  async line(n, instruction, fallback, onText = null, ms = 12000, max = 90, pri = false, stale = null) {
    const r = await this._line(n, instruction, fallback, onText, ms, max, pri, stale);
    if ((pri || (n && this.G.talking === n)) && !stale?.() && r.text) this.rememberNpc(n, r.text);
    return r;
  }
  async _line(n, instruction, fallback, onText, ms, max, pri, stale) {
    if (!this.cfg.on) return { live: false, text: fallback };
    if (!pri && (this.busy || this.G.talking)) return { live: false, text: fallback };
    if (!(await this.probe())) return { live: false, text: fallback };
    if (pri) { await this.waitFree(); ms = 0; } else if (this.busy) return { live: false, text: fallback };
    if (stale?.()) return { live: false, text: fallback };
    this.busy = true; this._job = pri ? 'fg' : 'bg'; this._stopped = false;
    try { const t = await this.chat([{ role: 'system', content: this.system(n) }, { role: 'user', content: instruction }], { max, ms, onText }); return t ? { live: true, text: t.replace(/^["\u201c]|["\u201d]$/g, '') } : { live: false, text: fallback }; }
    catch (e) { return { live: false, text: fallback }; } finally { this.busy = false; }
  }
  // their answer to what you typed. → {live, text, why}
  async reply(n, text, onText, lastNpcLine) {
    this.rememberNpc(n, lastNpcLine);
    const s = this.G.career.s, key = String(n.id ?? n.name);
    s.talkMem = s.talkMem || {}; const mem = s.talkMem[key] = s.talkMem[key] || [];
    const done = (r) => { mem.push({ r: 'u', c: cut(text, 1500), d: s.day }, { r: 'a', c: cut(r.text, 2500), d: s.day }); if (mem.length > 14) mem.splice(0, mem.length - 14); const ks = Object.keys(s.talkMem); if (ks.length > 60) delete s.talkMem[ks[0]]; return r; };
    if (!(await this.probe())) return done({ live: false, text: this.offline(n, text), why: this.why });
    await this.waitFree();
    this.busy = true; this._job = 'fg'; this._stopped = false;
    try {
      const msgs = [{ role: 'system', content: this.system(n) }, ...mem.slice(-8).map((m) => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.c })), { role: 'user', content: cut(text, 6000) }];
      const out = await this.chat(msgs, { onText, ms: 0 });
      if (!out) return done({ live: false, text: this.offline(n, text), why: 'The model returned no words.' });
      return done({ live: true, text: out });
    } catch (e) {
      if (e?.name === 'AbortError' && this._stopped) return done({ live: false, text: this.offline(n, text), why: 'You stopped waiting.' });
      this.up = false; this.at = Date.now(); this.why = e?.name === 'AbortError' ? 'The model went silent and stopped answering.' : cut(e?.message || 'The model did not answer.', 200);
      return done({ live: false, text: this.offline(n, text), why: this.why });
    } finally { this.busy = false; }
  }

  // no model: an answer from what the record says they think, picked by what you asked about
  offline(n, text) {
    const G = this.G, C = G.career, s = C.s, p = n.p || {}, L = p.lines || {}, t = text.toLowerCase(), sir = G.address || 'sir';
    const r = n.id != null ? C.rel(n.id)[0] : 10, st = n.id != null ? C.house.stance(n.id) : null;
    if (n._benchSay) { const b = n._benchSay; n._benchSay = null; return b; }
    if (/\b(bill|act|vote|aye|no\b|floor|support|back)/.test(t) && s.bill) {
      if (st) { const own = caseFor(argsOf(C, s.bill), n, st, rng('lt:' + n.name + ':' + s.day + ':' + t.length)); if (own) return own; }
      if (st) return st === 'y' ? `I am with you on the ${s.bill.title}, ${sir}. You need not spend breath on me.` : st === 'n' ? `I cannot vote for the ${s.bill.title}, ${sir}. My people at home would not forgive it.` : `I have not decided on the ${s.bill.title}, ${sir}. Give me a reason I can take home.`;
      return `The ${s.bill.title} is the House's business, ${sir}. I only watch how it falls.`;
    }
    if (/\b(family|wife|husband|child|kids?|son|daughter|home)\b/.test(t) && (p.kin?.spouse || L.town)) return p.kin?.spouse ? `${p.kin.spouse.split(',')[0]} is well, ${sir}, and asks after the country more than after me.` : `Home is ${L.town}, ${sir}. I think of it more than I say.`;
    if (/\b(want|need|ask|help|favor|favour)\b/.test(t) && (L.want || L.hope)) return L.want || L.hope;
    if (/\b(think|feel|mind|worry|afraid|hope|believe)\b/.test(t) && (L.now || L.thought || L.hope)) return L.now || L.thought || L.hope;
    if (/\b(storm|flood|river|rain|weather|bread|price)\b/.test(t)) return s.flood > 0.3 ? `The river is what everyone is talking about, ${sir}. Bread is at ${Number(s.bread).toFixed(2)} and it will not come down until the roads are open.` : `Bread is at ${Number(s.bread).toFixed(2)}, ${sir}. People count it every morning.`;
    if (r < -30) return `I heard you, ${sir}. I have nothing to add to it.`;
    return L.say || L.thought || L.now || `I will think on that, ${sir}.`;
  }
}
