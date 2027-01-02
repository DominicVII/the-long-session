// The pause menu: resume, the save (account, this browser, a file), how to play, settings, the controls, and a word about the game.
import { $, el, clear, bus, fmtTime, dateOf } from '../util.js';

const TABS = [['save', 'Save'], ['guide', 'How to play'], ['settings', 'Settings'], ['controls', 'Controls'], ['about', 'About']];

export class Menu {
  constructor(G) {
    this.G = G; this.el = $('#menu'); this.isOpen = false; this.tab = 'save'; this.status = '';
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); this.close(); }
    }, true);
    bus.on('save-status', (st, why) => { this.status = st === 'saved' ? `Saved to your account at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : st === 'failed' ? `The account copy could not be written (${why}). This browser still has it.` : ''; if (this.isOpen && this.tab === 'save') this.render(); });
  }
  open(tab) {
    const G = this.G;
    if (this.isOpen) { if (tab) { this.tab = tab; this.render(); } return; }
    if (G.phone?.isOpen) G.phone.close();
    if (G.ui.layers.has('dialog') || G.ui.layers.has('sheet')) return;
    this.isOpen = true; if (tab) this.tab = tab;
    G.ui.open('menu'); this.el.classList.remove('hide'); this.render();
  }
  close() { if (!this.isOpen) return; this.isOpen = false; this.el.classList.add('hide'); clear(this.el); this.G.ui.close('menu'); }

  render() {
    const G = this.G, s = G.career.s, E = this.el; clear(E);
    const card = el('div', { class: 'card' });
    const d = dateOf(s.day, G.seed.clock.year0 || 1812);
    card.append(el('div', { class: 'kick', style: { fontSize: '11px', letterSpacing: '.2em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'Paused'),
      el('h2', null, 'One Nation, Under, ME.'),
      el('div', { class: 'note' }, `Day ${s.day} · ${d.full} · ${fmtTime(((G.clock.minute % 1440) + 1440) % 1440)} · approval ${Math.round(s.approval)}%`));
    const tabs = el('div', { class: 'tabs' }, el('button', { class: 'btn primary', onclick: () => this.close() }, 'Resume'));
    for (const [k, t] of TABS) tabs.append(el('button', { class: 'btn' + (this.tab === k ? ' on' : ''), onclick: () => { this.tab = k; this.render(); } }, t));
    card.append(tabs);
    const body = el('div'); card.append(body);
    this['tab_' + this.tab]?.(body);
    E.append(card);
  }

  tab_save(b) {
    const G = this.G, sv = G.saver;
    const where = sv.status === 'account' ? 'Your term is kept in your account, privately, and in this browser.' : 'Your term is kept in this browser. (Your account copy is not reachable from this view.)';
    b.append(el('p', { class: 'note' }, where + ' It saves itself every morning, after anything that counts, and when you leave.'));
    if (this.status) b.append(el('p', { class: 'note', 'aria-live': 'polite' }, this.status));
    if (G.newBuild) b.append(el('div', { class: 'col', style: { margin: '6px 0 12px' } }, el('p', { class: 'note', style: { color: '#f0c96a' } }, `A newer build of the game is out (${G.newBuild}; this is ${G.build}).`),
      el('button', { class: 'btn', onclick: async (ev) => { const btn = ev.currentTarget; btn.disabled = true; try { await Promise.race([sv.save('manual'), new Promise((r) => setTimeout(r, 4500))]); } catch (e) { /* reload anyway */ } location.reload(); } }, 'Save, and load the new build')));
    const col = el('div', { class: 'col' });
    const msg = el('div', { class: 'note', 'aria-live': 'polite' });
    col.append(el('button', { class: 'btn', onclick: async (ev) => { const btn = ev.currentTarget; btn.disabled = true; msg.textContent = 'Saving…'; try { const ok = await sv.save('manual'); msg.textContent = ok ? (sv.status === 'account' ? 'Saved.' : 'Saved in this browser.') : 'Not saved: wait for the current scene to end.'; } catch (e) { msg.textContent = `Save error: ${e?.message || e}`; } finally { btn.disabled = false; } } }, 'Save now'));
    const dlBtn = el('button', { class: 'btn', onclick: async (ev) => { const btn = ev.currentTarget; btn.disabled = true; msg.textContent = 'Preparing the file…'; try { const r = await sv.exportFile(); msg.textContent = r.ok ? 'Downloaded.' : `Not downloaded: ${r.why}.`; } catch (e) { msg.textContent = `Download error: ${e?.message || e}`; } finally { btn.disabled = false; } } }, 'Download a copy of this term');
    col.append(dlBtn);
    // the exporter: a file where the viewer allows downloads, otherwise the save itself as text to copy and keep
    const out = el('div', { class: 'col', style: { display: 'none' } });
    const exBtn = el('button', { class: 'btn', onclick: async () => {
      msg.textContent = 'Preparing the save\u2026'; const r = await sv.exportFile();
      if (r.ok) { msg.textContent = 'Downloaded. Load it any time with \u201cLoad a save\u201d.'; return; }
      const snap = r.data ? null : sv.snapshot?.(); const data = r.data || (snap ? JSON.stringify(snap, null, 1) : null); const name = r.name || 'one-nation-next.json';
      if (!data) { msg.textContent = `Not exported: ${r.why}.`; return; }
      clear(out); out.style.display = '';
      const ta = el('textarea', { readonly: true, 'aria-label': 'Your save, as text', style: { width: '100%', height: '160px', font: '11px/1.3 ui-monospace,monospace' } }); ta.value = data;
      const kb = Math.round(data.length / 1024);
      out.append(el('p', { class: 'note' }, `This view cannot download files, so here is your save (${kb} KB). Copy it and paste it into a new text file named ${name}; \u201cLoad a save\u201d reads it back.`), ta,
        el('button', { class: 'btn', onclick: async (e) => { try { await navigator.clipboard.writeText(data); e.target.textContent = 'Copied'; } catch (er) { ta.focus(); ta.select(); e.target.textContent = 'Selected: press Ctrl+C (\u2318C)'; } } }, 'Copy the save'));
      msg.textContent = '';
    } }, 'Export this term (save file)');
    col.append(exBtn, out);
    dlBtn.remove();   // one button does it: “Export this term” saves a file, or gives you the text to keep where files cannot be saved
    const file = el('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
    file.addEventListener('change', async () => {
      const f = file.files?.[0]; if (!f) return;
      if (f.size > 120e6) { msg.textContent = 'That file is too large to be a save.'; return; }
      msg.textContent = 'Reading the file…';
      const r = sv.parse(await f.text());
      if (!r.ok) { msg.textContent = r.why; return; }
      if (r.original) { msg.textContent = `A save from the original game, day ${r.original.day}. Bringing that world in…`; this.close(); await G.importOriginal(r.original); return; }
      if ((r.save.world || sv.bundledKey) !== (sv.worldKey || sv.bundledKey)) { msg.textContent = 'That term was played in a different world from this one. Load the original save it began from first, then this file.'; return; }
      this.close(); await G.applySave(r.save, 'file');
    });
    col.append(el('button', { class: 'btn', onclick: () => file.click() }, 'Load a save from a file (this edition or the original game)'), file);
    if (sv.newer) col.append(el('button', { class: 'btn', onclick: async () => { const v = sv.newer; sv.newer = null; this.close(); await G.applySave(v, 'account'); } }, `Pick up the later copy from your account (day ${sv.newer.career.day})`));
    // day-541 restart button removed so other players cannot reset into it
    const nm = el('input', { type: 'text', placeholder: 'Your name', maxlength: 40, 'aria-label': 'Name for a new career', style: { display: 'none' } });
    const fresh = el('button', { class: 'btn', onclick: async () => {
      if (!fresh.dataset.sure) { fresh.dataset.sure = '1'; fresh.textContent = 'Press again to begin a new career on day 1 as a freshman Representative — this term will be lost'; return; }
      this.close(); G.makeYou((make) => { if (make) G.newCareer(make.name, make.party, make); });
    } }, 'Begin a new career');
    const pty = el('select', { 'aria-label': 'Your party', style: { display: 'none' } }, el('option', { value: 'FED' }, 'Federalist Union'), el('option', { value: 'COM' }, 'Commonwealth Party'));
    const anyone = el('button', { class: 'btn', onclick: () => {
      if (!anyone.dataset.sure) { anyone.dataset.sure = '1'; anyone.textContent = 'Press again to choose someone and begin on day 1 \u2014 this term will be lost'; return; }
      this.close(); G.playAs();
    } }, 'Play as someone already here');
    col.append(nm, pty, fresh, anyone);
    if (G.seed !== G.baseSeed) col.append(el('button', { class: 'btn', onclick: () => { this.close(); G.setWorld(null); } }, `Go back to the day-${G.baseSeed.clock.day} record`));
    col.append(msg);
    b.append(col);
  }

  tab_guide(b) {
    const G = this.G, bill = G.career.s.bill?.title || 'the bill', touch = G.coarse;
    const sec = (h, ...items) => el('section', null, el('h3', null, h), el('ul', null, ...items.map(t => el('li', null, t))));
    b.append(el('div', { class: 'guide' },
      sec('A day',
        'The list at the top left holds your goals and the timed events. The gold arrow at the top of the screen points to whatever needs you next.',
        `The big one is the roll call on the House Floor at 5 pm: today, the ${bill}.`,
        'The day ends at 10 pm, or when you go to bed at the Residence. A summary shows how your numbers moved, and the next morning brings a new bill, new mail and new weather.'),
      sec('Carrying the vote',
        'Whip, at the top right, is the ayes against the number needed. Members lean by their party, how they feel about you, your approval and the mood of the country.',
        'Talk to members (E) in the halls and on the floor and ask about the bill. One you win over can bring others from their state.',
        'Calls, on the phone, rings members who are not with you yet. It is harder than a word in person.',
        'At the cabinet you can put the whole staff on the phones before five.',
        'Stand on the House Floor at 5 pm to watch the count. Anywhere else, it is called without you.'),
      sec('The press and promises',
        'Take questions at the lectern in the Press Room: once a day, between 9 am and 8 pm, but not while the House is voting.',
        'You choose who to call on. Every answer makes a headline, and the reporter you pick warms to you.',
        'Some answers are promises, such as “I will be in Esopus today”. Your Journal keeps a note of each.',
        'Keep a promise the same day and your approval and standing rise. Break it, or let the day end with it unkept, and approval falls by twice as much.'),
      sec('Your numbers',
        'Approval is what the country thinks of you. Nearly everything moves it.',
        'Standing is your weight in your party and the building. Kneel at the bronze of the First Consul in the Statuary Corridor.',
        'Purse is your own money. Bread is the price of a loaf: the grain reserve and the delegations move it. The country is the national mood.'),
      sec('Esopus',
        `Your home town, about a kilometre east along the River Road. Drive there in the state car (${touch ? 'the Car button' : 'F'}) or take a ride from the phone.`,
        'The storm has put the river over the wharf. Sandbags line the quay, and you can knock the crates on the wharf about. The water goes down over a few dry days.'),
      sec('Classes',
        'The Military College on the River Road and every Common School keep lectures on weekdays at 9, 10, 11, 1 and 2. Each term the college decides what it will teach: a course for each hour, and a syllabus that runs the term, a topic a week.',
        `Go in at the hour and sit in any free chair: you are in the lecture, seeing it from where you sit. ${touch ? 'The view button' : 'V'} switches between your own eyes and following whoever is speaking; look about with the ${touch ? 'right side of the screen' : 'mouse or the right stick'}. Answer when you are asked.`,
        'What is chalked up goes into your notebook, on the phone under Learning, Classes, with the term\u2019s courses and their syllabus. When live talk is on, the instructors decide the courses and write each lecture themselves.'),
      sec('Hats, the laurel and the crown',
        'The tailor sells hats: a bowler, a silk top hat, a felt hat, a knitted cap. A head of state also has the golden laurel and the crown, kept with the office: put either on at the wardrobe or the mirror at home, or choose it on the saluting base before the parade. They change only how you look.'),
      sec('Tips',
        'Mail is quick: every answer moves something.',
        'Brass plaques mark the relics: 33 of them, with the lore of the Crown.',
        touch ? 'The clock, in Settings, runs time faster while you wait for five o’clock.' : 'Press T to run the clock faster while you wait for five o’clock.',
        'The game saves by itself: to this browser, and to your account when you play inside claude.ai.')));
  }

  tab_settings(b) {
    const G = this.G, st = G.store, set = el('div', { class: 'set' });
    const curMode = G.R.mode || G.R.qualityName;
    const sel = el('select', { 'aria-label': 'Graphics' }, ...['auto', 'low', 'medium', 'high', 'ultra'].map(q => el('option', { value: q, selected: curMode === q ? true : null }, q[0].toUpperCase() + q.slice(1))));
    sel.addEventListener('change', () => { st.set('quality', sel.value); st.set('qualityPinned', sel.value !== 'auto'); G.R.setQuality(sel.value); G.R.resize(); });
    const sens = el('input', { type: 'range', min: '0.3', max: '2.5', step: '0.05', value: String(G.input.sens), 'aria-label': 'Look sensitivity' });
    sens.addEventListener('input', () => { G.input.sens = +sens.value; st.set('sens', G.input.sens); });
    const inv = el('input', { type: 'checkbox', checked: G.input.invertY ? true : null, 'aria-label': 'Invert look' });
    inv.addEventListener('change', () => { G.input.invertY = inv.checked; st.set('invertY', inv.checked); });
    const vol = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(G.sound.volume), 'aria-label': 'Volume' });
    vol.addEventListener('input', () => G.sound.setVolume(+vol.value));
    const spd = el('select', { 'aria-label': 'Clock speed' }, ...[[1, 'Its own pace'], [3, '×3'], [8, '×8']].map(([v, t]) => el('option', { value: String(v), selected: G.clock.speed === v ? true : null }, t)));
    spd.addEventListener('change', () => { G.clock.speed = +spd.value; });
    const fov = el('input', { type: 'range', min: '50', max: '80', step: '1', value: String(G.camRig.fovBase), 'aria-label': 'Field of view' });
    fov.addEventListener('input', () => { G.camRig.fovBase = +fov.value; st.set('fov', +fov.value); });
    const vo = el('input', { type: 'checkbox', checked: G.voices?.on ? true : null, 'aria-label': 'Spoken voices' });
    vo.addEventListener('change', () => { G.voices?.set(vo.checked); if (vo.checked) G.voices?.say({ id: 'test', look: [] }, 'Your Majesty. The House is listening.'); });
    const vc = el('input', { type: 'checkbox', checked: G.voices?.cloud ? true : null, 'aria-label': 'Allow cloud voices' });
    vc.addEventListener('change', () => { G.voices?.setCloud?.(vc.checked); });
    const vr = el('input', { type: 'range', min: '0.8', max: '2', step: '0.05', value: String(G.voices?.rate ?? 1.3), 'aria-label': 'Speaking speed' });
    vr.addEventListener('change', () => { if (!G.voices) return; G.voices.rate = Number(vr.value); G.store.set('voiceRate2', G.voices.rate); G.voices.say({ id: 'test', look: [] }, 'This is how fast people speak.'); });
    // your photograph for your own portraits in the world: kept in this browser only, never uploaded or saved to the game file
    const ph = el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Your portrait photo', style: { maxWidth: '12em' } });
    ph.addEventListener('change', () => { const f = ph.files?.[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), k = Math.min(1, 768 / Math.max(im.width, im.height)); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); try { localStorage.setItem('onu.myPortrait', c.toDataURL('image/jpeg', 0.86)); } catch (e) { G.ui?.toast?.('That photo is too large to keep.', '', 2400); return; } import('../render/portraitstudio.js').then((m) => { m.loadMyPhoto(); G.ui?.toast?.('Your photo will hang in your portraits (on this device only).', 'gold', 3000); G.portraits?.refresh?.(); }); }; im.src = rd.result; }; rd.readAsDataURL(f); });
    const phx = el('button', { class: 'btn small ghost', onclick: () => { try { localStorage.removeItem('onu.myPortrait'); } catch (e) { } import('../render/portraitstudio.js').then((m) => { m.loadMyPhoto(); G.portraits?.refresh?.(); }); G.ui?.toast?.('Your portraits are back to your likeness.', '', 2200); } }, 'Clear');
    set.append(el('span', null, 'Graphics'), sel, el('span', null, 'Look sensitivity'), sens, el('span', null, 'Invert look'), inv, el('span', null, 'Field of view'), fov, el('span', null, 'Volume'), vol, el('span', null, 'The clock'), spd, el('span', null, 'Spoken voices'), vo, el('span', null, 'Speaking speed'), vr, el('span', null, 'Your portrait photo (this device only)'), el('span', null, ph, ' ', phx), el('span', null, 'Allow cloud voices (slower to start)'), vc);
    // live talk through Ollama on this machine
    const LT = G.livetalk, lt = el('div', { class: 'set', style: { marginTop: '16px' } });
    const ltSt = el('p', { class: 'note', 'aria-live': 'polite' }, LT.status);
    const on = el('input', { type: 'checkbox', checked: LT.cfg.on ? true : null, 'aria-label': 'Live talk' });
    const url = el('input', { type: 'text', value: LT.cfg.url, placeholder: 'http://127.0.0.1:11435', 'aria-label': 'Ollama address' });
    const mdl = el('input', { type: 'text', value: LT.cfg.model, placeholder: 'qwen3:4b (chosen for you)', 'aria-label': 'Model name' });
    const test = el('button', { class: 'btn small', onclick: async () => { LT.set({ on: on.checked, url: url.value.trim().replace(/\/$/, ''), model: mdl.value.trim(), ...lanes() }); ltSt.textContent = 'Checking…'; await LT.probe(true); ltSt.textContent = LT.status + (LT.up && LT.why ? ' ' + LT.why : ''); } }, 'Test');
    on.addEventListener('change', () => { LT.set({ on: on.checked }); ltSt.textContent = LT.status; });
    // two lanes: the fast lane (the Engine, the Academy, counsel) and the population lane (everyone else in the world)
    const C0 = LT.cfg, inp = (v, ph, label, type = 'text') => el('input', { type, value: v ?? '', placeholder: ph, 'aria-label': label, ...(type === 'number' ? { min: '512', max: '32768', step: '512' } : {}) });
    const fmdl = inp(C0.fastModel || C0.engineModel || '', 'same as the model above', 'Fast lane model');
    const furl = inp(C0.fastUrl, 'same address as above', 'Fast lane address');
    const nmdl = inp(C0.npcModel, 'same as the model above', 'Population lane model');
    const nurl = inp(C0.npcUrl, 'same address as above', 'Population lane address');
    const fctx = inp(String(C0.numCtxFast || 4096), '4096', 'Fast lane context size', 'number');
    const nctx = inp(String(C0.numCtxNpc || 3072), '3072', 'Population lane context size', 'number');
    const ncon = el('select', { 'aria-label': 'Population lane at once' }, ...[1, 2, 3, 4].map((k) => el('option', { value: String(k), selected: (+C0.npcConcurrency || 1) === k ? true : null }, String(k))));
    const ssp = el('input', { type: 'checkbox', checked: C0.streamSpeech !== false ? true : null, 'aria-label': 'Speak each sentence as it is written' });
    const lanes = () => ({ fastModel: fmdl.value.trim(), engineModel: fmdl.value.trim(), fastUrl: furl.value.trim().replace(/\/$/, ''), npcModel: nmdl.value.trim(), npcUrl: nurl.value.trim().replace(/\/$/, ''),
      numCtxFast: Math.max(512, Math.min(32768, Math.round(+fctx.value || 4096))), numCtxNpc: Math.max(512, Math.min(32768, Math.round(+nctx.value || 3072))), npcConcurrency: +ncon.value || 1, streamSpeech: ssp.checked });
    const saveLanes = () => LT.set(lanes());
    for (const x of [fmdl, furl, nmdl, nurl, fctx, nctx, ncon, ssp]) x.addEventListener('change', saveLanes);
    lt.append(el('span', null, 'Live talk (Ollama)'), on, el('span', null, 'Address'), url, el('span', null, 'Model'), mdl,
      el('span', null, 'Fast lane model (Engine, Academy)'), fmdl, el('span', null, 'Fast lane address (optional)'), furl, el('span', null, 'Fast lane context'), fctx,
      el('span', null, 'Population lane model (everyone else)'), nmdl, el('span', null, 'Population lane address (optional)'), nurl, el('span', null, 'Population lane context'), nctx,
      el('span', null, 'Population answers at once'), ncon, el('span', null, 'Speak each sentence as it is written'), ssp, el('span', null, ''), test, el('span', null, ''), el('button', { class: 'btn small', onclick: () => { this.close(); import('./ltpanel.js').then((m) => m.liveTalkPanel(G)); } }, 'Find out why it is not working'));
    const ltBox = [el('h3', { style: { margin: '18px 0 0', fontSize: '15px' } }, 'Live talk'), lt, ltSt, el('p', { class: 'note' }, 'In a conversation you can type what you say. A model running on your own computer through Ollama answers as that person, knowing who they are, how they feel about you and how they mean to vote. Nothing is sent anywhere else. On Windows, run "Fix Ollama.bat" from the game folder and leave its window open. Without it, people answer from the record. It does not work inside claude.ai.')];
    b.append(set, ...ltBox, el('p', { class: 'note', style: { marginTop: '14px' } }, 'Graphics changes the resolution and the post-processing at once; shadow detail and the size of the crowd follow next time the game opens. The frame rate is held by lowering the resolution when it must; if that is not enough, the game steps Graphics down a level by itself until you choose one here.'));
  }

  tab_controls(b) {
    const rows = [['W A S D / left stick', 'Walk · steer the car'], ['Shift / RT', 'Run · hold to sprint'], ['C / Alt', 'Walk slowly'], ['Space / B', 'Jump · handbrake'], ['X / D-pad down', 'Cruise control at the wheel: hold your speed until you brake'], ['L / D-pad up', 'At the wheel: headlamps (automatic, on, off)'], ['R / D-pad right', 'At the wheel: the radio (news, music, the League, off)'], ['Y / D-pad left', 'At the wheel: wipers (off, slow, fast)'], ['H', 'House panels: the floor, amendments, members, risks, career'], ['Controller in prompts and menus', 'LB / RB change the tab along the top · D-pad or left stick moves within it · A chooses (hold A to speak aloud) · B backs out · right stick scrolls'], ['E / left click / A', 'Talk, sit, sign, use'], ['F / X', 'Into and out of the car'], ['H', 'House panels (on foot) · horn'], ['G', 'Wave'], ['Mouse / right stick', 'Look'], ['Wheel', 'Camera distance'], ['V / View button', 'First or third person, seated too · in a meeting or a lecture, your own eyes or the room · in the car, the driver\u2019s seat or the chase view'], ['B', 'Read the bill, or the case, in front of you while the room goes on'], ['N', 'The papers: the Capitol Ledger, the Record, the Courier and the home paper, with back issues'], ['Tab / Y', 'Phone'], ['M / LB', 'The atlas: the states and the realms; click one for its legislature and history (the street map is on the phone)'], ['T / RB', 'Speed up the clock'], ['1 – 9', 'Choose a reply'], ['Esc / Start', 'This menu']];
    const k = el('div', { class: 'keys' }); for (const [a, t] of rows) k.append(el('kbd', null, a), el('span', null, t));
    b.append(k, el('p', { class: 'note', style: { marginTop: '12px' } }, 'On a touch screen: the left pad walks and drives, drag the right side to look, and the buttons do the rest.'));
  }

  tab_about(b) {
    const G = this.G, seed = G.seed;
    b.append(el('p', null, `Your own term, picked up where your save left it: day ${seed.clock.day}, ${seed.you.name}, ${G.title} of the ${seed.nation.name.replace(/^the /i, '')}, with ${seed.people.length} people who remember you and ${(seed.relics || []).length} relics in the cases.`),
      el('p', { class: 'note' }, 'Everything you see is made in the browser as it runs — the marble, the faces, the weather, the walking. There are no recordings and no photographs. The House counts its votes from what each member wants, and they remember what you said to them.'));
    // VENUS-MODELS: attribution for the CC BY 4.0 Sketchfab furniture models (full text in assets/models/interiors/CREDITS.md).
    const mc = el('div', { class: 'note', style: { marginTop: '12px' } });
    mc.append(el('p', { style: { margin: '0 0 4px' } }, '3D furniture models from Sketchfab, used under CC BY 4.0 (creativecommons.org/licenses/by/4.0). Changes: converted to GLB, meshes joined, textures resized and compressed. The authors do not endorse this game.'));
    const ul = el('ul', { style: { margin: '0', paddingLeft: '18px' } });
    for (const t of ['“bunk bed” by Tomas Anglim', '“Gun Rack” by Javier_Fernandez', '“Executive Desk” by Logan S.', '“Office Chair Modern” by thethieme', '“Debate Podium” by alexsatchell', '“Desk (Bank Teller)” by abdillaamy', '“School Cafeteria Table” by Avot', '“2K Textured Diner Booth w/ Table” by Kimbell Whatley', '“Church Pew” by maherart', '“San Fermo\'s Cathedral Altar” by Ellie3D', '“CCTV Console” by 2met7cen', '“Military Radio - Ra 801 MT” by LuddePudde', '“Low poly stadium/sports arena seats” by anDDDres', '“Scoreboard” by CrunchCaptain']) ul.append(el('li', null, t));
    mc.append(ul);
    b.append(mc);
  }
}
