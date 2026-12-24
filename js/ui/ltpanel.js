// The Live talk panel: is the model on this machine answering, which one, and if not, exactly why and what to
// do about it. Opened from the light at the bottom left, from Settings, or from a conversation.
import { el } from '../util.js';
import { h2, kick, p, acts, btn } from './ui.js';

export async function liveTalkPanel(G) {
  const LT = G.livetalk;
  await G.ui.sheet((doc, done) => {
    const body = el('div'), copy = (t) => el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', margin: '6px 0' } }, el('code', { style: { flex: '1', background: 'rgba(0,0,0,.4)', padding: '7px 9px', borderRadius: '6px', fontSize: '13px', overflowX: 'auto', whiteSpace: 'nowrap' } }, t), btn('Copy', () => { try { navigator.clipboard.writeText(t); } catch (e) { /* */ } }));
    const run = async () => {
      body.replaceChildren(p('Checking the model on this machine\u2026'));
      const d = await LT.diagnose(), blocked = d.tries.find((r) => r.state === 'blocked'), ok = d.tries.find((r) => r.state === 'ok'), nomodel = d.tries.find((r) => r.state === 'nomodel');
      body.replaceChildren();
      body.append(el('p', { style: { fontSize: '18px', color: ok ? '#9fe0ae' : '#f0b3a0' } }, ok ? `\u25cf Connected through ${ok.what}. Speaking with ${LT.model}.` : '\u25cb Not connected. People answer from the record until it is.'));
      for (const r of d.tries) body.append(el('div', { class: 'item' }, el('div', { class: 'm' }, r.url), el('div', null, `${r.what}: ${r.state === 'ok' ? 'answering, with ' + r.models.length + ' model' + (r.models.length === 1 ? '' : 's') : r.state === 'nomodel' ? 'answering, but it has no model yet' : r.state === 'blocked' ? 'running, but it refuses requests from this page' : r.state === 'down' ? 'nothing is listening here' : 'answered with an error (' + r.state + ')'}`)));
      if (ok) {
        const sel = el('select', { 'aria-label': 'Model' }, ...ok.models.filter((n) => !/embed/i.test(n)).map((n) => el('option', { value: n, selected: n === LT.model ? true : null }, n)));
        sel.addEventListener('change', () => { LT.set({ model: sel.value, url: ok.url }); LT.probe(true); });
        const out = el('div', { 'aria-live': 'polite', style: { fontFamily: 'var(--serif)', fontSize: '16px', minHeight: '2.6em', margin: '8px 0' } });
        body.append(el('div', { class: 'item' }, el('div', { class: 'm' }, 'The model people speak with'), sel),
          el('div', { class: 'acts', style: { display: 'flex', gap: '6px', margin: '10px 0 0' } }, btn('Say something to it now', async () => { out.textContent = '\u2026'; try { await LT.probe(true); const t = await LT.chat([{ role: 'system', content: 'You are a clerk in a fictional capitol. One short sentence.' }, { role: 'user', content: 'Good morning. Is the House sitting today?' }], { max: 60, ms: 30000, onText: (x) => { out.textContent = x; } }); out.textContent = t || 'It returned no words.'; } catch (e) { out.textContent = 'It did not answer: ' + (e?.message || e); } }, 'primary')), out,
          (() => { const LS2 = LT.laneStatus || null; if (!LS2) return null; const f = LS2.fast, n = LS2.npc; return el('div', { class: 'item' }, el('div', { class: 'm' }, 'Two lanes'), el('div', null, `Fast lane (the Engine, Dominic's Academy): ${f.model || 'the chosen model'} at ${f.url || 'the address above'}, context ${f.numCtx}.`), el('div', null, `Population lane (everyone else): ${n.model || 'the chosen model'} at ${n.url || 'the address above'}, context ${n.numCtx}.`), el('div', { class: 'm' }, LS2.shared ? 'Both lanes use the same model. Set a separate fast or population model in Settings to split them.' : 'The lanes use separate models, so the people of the world do not hold up the Engine.')); })(),
          p('In any conversation, type in the box under the choices (\u201cOr say something in your own words\u2026\u201d) and press Enter. They answer as themselves, live.'));
      } else if (d.inClaude) {
        body.append(h2('This page cannot reach your computer'), p('Inside claude.ai, pages are not allowed to connect to programs on your own machine, so Ollama can never answer here. Open the game from its own address instead:'), copy('https://dominicvii.github.io/the-long-session/'), p('or run StartLocal.bat from the game folder. Live talk works there.'));
      } else if (blocked) {
        body.append(h2('Ollama is running, but it will not talk to this page'), p(`Ollama only answers pages it has been told to trust. This page is ${d.origin}. Do one of these, then press Check again:`),
          p('1. Easiest: in the game folder, run Fix Ollama.bat and leave its window open. It opens a bridge that this page is allowed to use.'),
          p('2. Or tell Ollama to trust this page. In a Command Prompt, run this, then quit Ollama from the tray (the ^ by the clock) and start it again:'), copy(`setx OLLAMA_ORIGINS "${d.origin}"`));
      } else if (nomodel) {
        body.append(h2('Ollama is there, but it has no model'), p('Download the one the game speaks with. In a Command Prompt:'), copy('ollama pull qwen3:4b'));
      } else {
        body.append(h2('Nothing is answering on this machine'), p('Ollama is not running, or the browser is not letting this page reach it.'),
          p('1. Start Ollama (it sits in the tray by the clock), or run Fix Ollama.bat from the game folder and leave its window open.'),
          p('2. If the browser asks whether this site may \u201cconnect to devices on your local network\u201d, choose Allow. If you blocked it earlier, click the padlock in the address bar and allow it there.'),
          p('3. Then press Check again.'));
      }
      body.append(el('p', { class: 'note', style: { marginTop: '12px' } }, `This page: ${d.origin}. Nothing you say is sent anywhere but your own machine.`));
    };
    doc.append(kick('Live talk'), h2('The model on this machine'), body, acts(btn('Check again', run, 'primary'), btn('Close', () => done())));
    run();
  }, { dark: true });
}
