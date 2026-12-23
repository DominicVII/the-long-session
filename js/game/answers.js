// What you can say at the lectern. Each topic offers three stances (warm, candid, firm or a dodge), and each
// stance has several ways of putting it, fitted to the day: the price of bread, what prices did this week, who
// is out of work, which realm the question is about and how things stand with it. A wording you used last time
// on a topic is not offered again the next time.
import { REALMS } from './state.js';
import { clamp, lastName } from '../util.js';

const pct = (x) => Math.round(Math.abs(x) * 100);
const cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
const words = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'][n] ?? String(n);
const verb = (realm, one, many) => (/s$/.test(realm) ? many : one);   // the Salt Isles stop / the Reach stops

export function dayFacts(G) {
  const s = G.career.s, E = s.eco || {}, H = E.hist || [], W = G.seed.world || {};
  const now = H[H.length - 1] || {}, wk = H[Math.max(0, H.length - 8)] || {};
  const rel = Object.entries(s.realms || {}).sort((a, c) => a[1] - c[1]);
  return {
    s, E, W, bread: Number(s.bread) || 0, bread0: Number(wk.bread ?? s.bread) || 0,
    infl: now.cpi && wk.cpi ? now.cpi / wk.cpi - 1 : 0, wages: now.wage && wk.wage ? now.wage / wk.wage - 1 : 0,
    un: E.unemp ?? null, debt: E.debt || 0, shut: !!E.shut, tre: s.money?.treasury ?? 0,
    war: !!(W.war && (W.heat ?? 0) > 40), foe: W.foe, worst: rel[0], best: rel[rel.length - 1],
  };
}

// the realm a line is about, if it names one
export const realmIn = (t) => Object.keys(REALMS).find((k) => String(t || '').includes(REALMS[k].replace(/^the /, '')));

// choose one wording per stance, never the one used last time on this topic and stance
export function fitWords(G, key, opts, r) {
  const s = G.career.s, last = ((s.flags ||= {}).pressLast ||= {});
  return opts.filter(Boolean).map((a, i) => {
    const pool = (Array.isArray(a.t) ? a.t : [a.t]).filter(Boolean);
    const fresh = pool.length > 1 ? pool.filter((x) => x !== last[key + ':' + i]) : pool;
    const t = fresh[Math.floor(r() * fresh.length)] || pool[0];
    last[key + ':' + i] = t;
    return { ...a, t };
  });
}

export function answersFor(G, b, std) {
  const F = dayFacts(G), s = F.s, A = (d) => (C2) => C2.nudge('approval', d, 0, 100), M = (d) => (C2) => C2.nudge('mood', d);
  const yl = lastName(G.seed.you?.name || '');
  const f2 = (x) => '\u0192' + x.toFixed(2);
  const rising = F.infl > 0.03, lagging = rising && F.wages < F.infl - 0.01;
  const k = b.k === 'war' ? 'abroad' : b.k;

  if (k === 'eco') return [
    { sub: 'Reassuring: approval', fx: A(0.3), t: F.bread <= 1.6 ? [
      `Bread is ${f2(F.bread)} a loaf. A family can afford it, and that is the job.`,
      F.un != null && F.un < 0.03 ? 'There is work for anyone who wants it. I will take that week every week.' : `A loaf at ${f2(F.bread)}. Ask anyone who remembers last winter.`,
      'Cheap bread and steady work. I am not going to apologise for either.',
    ] : F.bread >= 2.4 ? [
      'Prices are coming down, and I will not rest until they do.',
      `${f2(F.bread)} is too much for a loaf. It is coming down. Watch the shelves.`,
      'The grain is moving again. The loaf follows the grain.',
    ] : [
      `Bread is holding at ${f2(F.bread)}. Steady is good news.`,
      'The numbers are better than the headlines.',
      F.un != null && F.un < 0.04 ? 'People are at work. That is the number I watch.' : 'Steady prices, and more at work than last month.',
    ] },
    { sub: 'Candid: the country calms', fx: M(0.4), t: rising ? [
      `Prices are up ${words(pct(F.infl)) === 'no' ? 'a little' : words(pct(F.infl)) + ' in a hundred'} this week${lagging ? ', and wages have not kept up' : ''}. I will not pretend otherwise.`,
      F.shut ? 'No one will lend to us at a fair rate, so the mint covers the gap, and you pay for it at the shop. That has to stop.' : 'Everything costs more than it did last week. I know it, and I am not hiding from it.',
      lagging ? 'A wage buys less on Friday than it did on Monday. That is what I am working on.' : 'Wages are rising with prices. It is still a hard week for anyone on a fixed sum.',
    ] : F.un != null && F.un > 0.08 ? [
      cap(`${words(pct(F.un))} in a hundred are out of work. That is my problem before it is anyone else\u2019s.`),
      'Too many people are at the hiring boards in the morning. I know it.',
      'It is hard out there. I know it, and I am not pretending otherwise.',
    ] : [
      'It is hard out there for anyone on a wage. I know it.',
      'Nobody is getting rich on a wage. I know that.',
      F.tre <= 0 ? 'The treasury is empty. I would rather say so than have you find out.' : 'The treasury is solvent. That is not the same as everyone being comfortable.',
    ] },
    { sub: 'Defensive: standing, a little approval lost', fx: (C2) => { std(0.3)(C2); A(-0.2)(C2); }, t: [
      'The numbers are better than the headlines.',
      F.debt > 0 ? 'The budget will balance. Spending is already down.' : 'The budget balances. Not every government can say that.',
      'I watch the whole economy, not one week of it.',
    ] },
  ];

  if (k === 'polls') { const ap = Math.round(s.approval ?? 50); return [
    { sub: 'Firm: standing', fx: std(0.4), t: ['I do not govern by the polls.', ap >= 85 ? cap(`${words(Math.min(20, Math.round(ap / 5)))} in twenty is borrowed, not owned.`) : 'A poll is a photograph. I am making a film.', 'The polls will follow the work, or they will not.'] },
    { sub: 'Measured: a little approval', fx: A(0.2), t: ['The people will judge the work, not the week.', ap >= 85 ? 'I am grateful, and I mean to deserve it.' : 'There is ground to make up, and I mean to make it up.', 'Ask the towns. They know what changed.'] },
    { sub: 'A dodge', fx: () => {}, t: ['Ask me again in a month.', 'I have not looked.', 'Numbers are your business. Mine is the work.'] },
  ]; }

  if (k === 'abroad') {
    const rk = realmIn(`${b.title} ${b.facts}`) || (k === 'abroad' && F.war ? F.foe : null), name = rk ? REALMS[rk] : null, v = rk ? (s.realms?.[rk] ?? 0) : null;
    const friend = v != null && v > 40, foe = v != null && v < -40, Nm = name ? name[0].toUpperCase() + name.slice(1) : '';
    return [
      { sub: 'Strong: standing', fx: std(0.4), t: friend ? [`${Nm} ${verb(name, 'is a friend', 'are friends')}, and ${verb(name, 'it knows', 'they know')} where we stand.`, `We have no better friend than ${name}. I intend to keep it that way.`]
        : foe ? [`${Nm} ${verb(name, 'knows', 'know')} where the door is, and what is on the table.`, `We talk to ${name}. We do not take orders from ${verb(name, 'it', 'them')}.`, `${Nm} will find us patient, not soft.`]
        : ['We talk to every realm, and we fear none of them.', name ? `${Nm} ${verb(name, 'has', 'have')} our attention. ${verb(name, 'It has', 'They have')} our respect when ${verb(name, 'it earns', 'they earn')} it.` : 'Every realm knows where it stands with us.'] },
      { sub: 'Guarded: a little standing', fx: std(0.2), t: ['I will not conduct diplomacy from a lectern.', 'The cables say more than I can here.', name ? `What passes between us and ${name} stays between us, for now.` : 'Some of that is not mine to say yet.'] },
      { sub: 'Reassuring: the country calms', fx: M(0.3), t: friend ? ['There is work to do, and it is being done.', `The trade with ${name} keeps bread on the table. Nothing is going to change that.`]
        : F.war && rk === F.foe ? ['Every family with someone at the front has my word: I want them home.', 'The line holds. The talking goes on behind it.'] : ['There is work to do, and it is being done.', 'Nobody needs to lose sleep over this. I am losing it for you.'] },
    ];
  }

  if (k === 'you') return [
    { sub: 'Confident: standing', fx: std(0.4), t: ['It was a good day\u2019s work, and there is more tomorrow.', 'I said what I meant and I did what I said.', 'Ask me tomorrow. There will be more of it.'] },
    { sub: 'Plain: approval', fx: A(0.2), t: ['Judge it by what changes, not by what was said.', 'If it does not help someone by the end of the month, it was a bad day.', 'I will let the towns tell you whether it was worth it.'] },
    { sub: 'Guarded', fx: () => {}, t: ['I will let it speak for itself.', 'There is not much to add.', 'You were there. You saw it.'] },
  ];
  if (k === 'corridor') return [
    { sub: 'Dismissive: standing up, approval down', fx: (C2) => { std(0.3)(C2); A(-0.2)(C2); }, t: ['That is how a government talks to itself. It is not a scandal.', 'Members talk in corridors. They always have.', 'A conversation is not a conspiracy.'] },
    { sub: 'Open: approval', fx: A(0.3), t: ['Everything agreed will be on the record.', 'Whatever was agreed, you will read it before it is voted on.', 'Nothing is decided in a corridor. It is decided on the floor.'] },
    { sub: 'A dodge', fx: () => {}, t: ['I was not in that corridor.', 'Ask the people who were there.', 'Next question.'] },
  ];
  if (k === 'promise') return [
    { sub: 'Accountable: approval', fx: A(0.4), t: ['I said it, and I own it.', 'I gave my word and I did not keep it. That is on me.', 'You are right to ask. I said it, and it did not happen.'] },
    { sub: 'Defensive', fx: std(0.1), t: ['It was not for want of trying.', 'The day ran away with it. It will not happen again.', 'Something more pressing came up. I would make the same call.'] },
    { sub: 'A dodge: approval lost', fx: A(-0.4), t: ['Next question.', 'I am not going to relitigate yesterday.', 'Let us talk about today.'] },
  ];
  if (k === 'back') return [
    { sub: 'Firm: standing', fx: std(0.4), t: ['I stand by every word.', 'I said it then and I would say it now.', 'Nothing has changed my mind.'] },
    { sub: 'Candid: approval, a little standing lost', fx: (C2) => { A(0.2)(C2); std(-0.2)(C2); }, t: ['Things have changed since, and so has the plan.', 'I was wrong about part of that. Here is what we are doing instead.', 'The facts moved. I moved with them.'] },
    { sub: 'A promise of sorts', fx: () => {}, t: ['You will see the results soon enough.', 'Give it a week.', 'Hold me to it.'] },
  ];
  if (k === 'story') return [
    { sub: 'Candid: approval', fx: A(0.3), t: ['I have read it. Some of it is right, and we will fix that part.', 'Some of that story is true. The true part is being dealt with.', 'I read it twice. The second time I underlined the parts that are fair.'] },
    { sub: 'Dismissive: standing', fx: std(0.2), t: ['I do not answer for the wire.', 'The wire prints what sells.', 'If I answered every story I would never do anything else.'] },
    { sub: 'A dodge', fx: () => {}, t: ['There will be a statement.', 'My office will answer that in writing.', 'Not today.'] },
  ];
  // the rest: the bill, the desk, the trip, the Engine and anything else
  const about = b.title && !/^(the )?(numbers|misc)$/i.test(b.title) ? b.title : null;
  return [
    { sub: 'Plain', fx: std(0.2), t: ['The work goes on, and I am glad of it.', about ? `On ${about}: the work goes on, and you will see it.` : 'Plenty to do. It is getting done.', 'Same as yesterday: one thing at a time.'] },
    { sub: 'Warm: approval', fx: A(0.2), t: ['I want the country to know I am listening.', 'If it matters to the people asking, it matters to me.', yl ? `Write that ${yl} is listening, because I am.` : 'I am listening, and I mean that.'] },
    { sub: 'A dodge', fx: () => {}, t: ['Nothing I can say today.', 'Not yet.', 'Ask me on Friday.'] },
  ];
}

// the clamp is kept for callers that pass a raw standing nudge
export const standingBy = (d) => (C2) => { C2.s.standing = clamp(C2.s.standing + d, 0, 100); };
