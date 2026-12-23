// The car radio. Three stations on the band: the National Service (the news read on the hour and between, from the
// day's wire), the Light Programme (dance-band music, made as it plays), and the Sports Line (the League: tonight's
// game as it goes, or last night's results and the table). The announcers are read aloud by the machine's own voice
// when it has one; a caption shows what is said either way. The music is synthesised: chords on a soft organ, a
// tune that walks the scale over them, a bass, and the hiss of the band, all through a small speaker's narrow range.
import { el } from './util.js';
import { headlines } from './ui/ticker.js';

export const STATIONS = [
  { key: 'news', name: 'National Service', f: 91.4 },
  { key: 'music', name: 'Light Programme', f: 97.2 },
  { key: 'sport', name: 'Sports Line', f: 103.8 },
];

export class Radio {
  constructor(G) { this.G = G; this.i = -1; this.cap = null; this.t = 0; this.said = 0; this.music = null; this.queue = []; }
  get on() { return this.i >= 0; }
  get station() { return this.i >= 0 ? STATIONS[this.i] : null; }
  // the knob: off, then each station in turn, then off
  next() {
    this.stopMusic(); this.G.voices?.stop?.();
    this.i = this.i + 1 >= STATIONS.length ? -1 : this.i + 1; this.queue = []; this.t = 0.6; this.said = 0;
    if (this.i < 0) { this.caption(null); return null; }
    this.G.sound?.start?.();
    if (this.station.key === 'music') this.startMusic();
    this.caption(`${this.station.name} \u00b7 ${this.station.f.toFixed(1)}`, true);
    return this.station;
  }
  off() { if (this.i < 0) return; this.i = -1; this.stopMusic(); this.G.voices?.stop?.(); this.caption(null); }

  // what each station has to say next
  lines() {
    const G = this.G, s = G.career?.s || {}, st = this.station; if (!st) return [];
    if (st.key === 'news') {
      const H = (() => { try { return headlines(G); } catch (e) { return []; } })().filter(([t]) => !/Broadcast/.test(t));
      const hour = Math.floor(((G.clock?.minute ?? 0) % 1440) / 60), h12 = ((hour + 11) % 12) + 1;
      const out = [`This is the National Service. The news at ${h12} o'clock.`];
      for (const [tag, t] of H.slice(0, 6)) out.push(`${tag === 'Wire' ? '' : tag + '. '}${t}.`.replace(/\.\.$/, '.'));
      out.push(G.sky?.w?.name ? `The weather: ${G.sky.w.name.toLowerCase()}${(G.sky.w.rain ?? 0) > 0.3 ? ', and the river is up' : ''}.` : 'And that is the news.');
      return out;
    }
    if (st.key === 'sport') {
      const L = s.league, live = G.cast?.leagueLive;
      if (!L?.teams) return ['Sports Line. No League tonight: the sides are resting.'];
      const T = L.teams, out = ['Sports Line, with the League.'];
      if (live && T[live.a] && T[live.b]) out.push(`Live now: ${T[live.a].name} ${live.sa}, ${T[live.b].name} ${live.sb}.`);
      const last = (L.results || []).filter((x) => x.d === L.results[0]?.d).slice(0, 4);
      if (last.length) out.push('Last night: ' + last.map((x) => `${T[x.a]?.name} ${x.sc[0]}, ${T[x.b]?.name} ${x.sc[1]}`).join('; ') + '.');
      const tb = Object.values(T).map((t) => ({ n: t.name, p: (t.w || 0) * 2, gd: (t.pf || 0) - (t.pa || 0) })).sort((a, b) => b.p - a.p || b.gd - a.gd);
      if (tb[0]) out.push(`At the top of the table, the ${tb[0].n} on ${tb[0].p} points${tb[1] ? `, the ${tb[1].n} behind them on ${tb[1].p}` : ''}.`);
      return out;
    }
    return [];
  }

  update(dt) {
    if (this.i < 0) return;
    const st = this.station; this.t -= dt;
    if (st.key === 'music') { if (this.t <= 0) { this.t = 40; this.caption(`${st.name} \u00b7 ${['dance music from the Palm Court', 'the Esopus Serenaders', 'an hour of the dance bands', 'music for the evening'][Math.floor(Math.random() * 4)]}`); } return; }
    if (this.t > 0) return;
    if (!this.queue.length) { this.queue = this.lines(); if (this.said) { this.t = st.key === 'sport' ? 25 : 45; this.caption(`${st.name} \u00b7 ${st.f.toFixed(1)}`, true); this.said = 0; return; } }
    const line = this.queue.shift(); if (!line) return;
    this.said++; this.caption(line);
    this.G.voices?.say?.({ id: 'radio:' + st.key, name: st.name, look: null }, line, { interrupt: false, queue: 2 });
    this.t = 2.6 + line.length * 0.065;
  }

  caption(text, quiet) {
    if (!this.cap) { this.cap = el('div', { id: 'radiocap', style: { position: 'fixed', left: '50%', bottom: '86px', transform: 'translateX(-50%)', maxWidth: 'min(720px, 80vw)', padding: '7px 14px', borderRadius: '8px', background: 'rgba(20,14,8,.78)', color: '#ffd9a0', font: '14px/1.35 Georgia, serif', textAlign: 'center', pointerEvents: 'none', zIndex: 30, transition: 'opacity .4s' } }); document.body.append(this.cap); }
    if (!text) { this.cap.style.opacity = '0'; return; }
    this.cap.style.opacity = quiet ? '0.7' : '1'; this.cap.textContent = '\u266a ' + text;
  }

  // ---- the Light Programme
  startMusic() {
    const S = this.G.sound, c = S?.ctx; if (!c) return;
    const out = c.createGain(); out.gain.value = 0.0; out.gain.setTargetAtTime(0.5, c.currentTime, 0.4);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    out.connect(hp).connect(lp).connect(S.master);
    // the band's hiss
    const hs = c.createBufferSource(); hs.buffer = S.noise; hs.loop = true; const hg = c.createGain(); hg.gain.value = 0.012; hs.connect(hg).connect(out); hs.start();
    const prog = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17], [2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 12], [0, 4, 7, 11]], root = 53;   // in F
    const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const M = this.music = { out, hs, t0: c.currentTime + 0.1, beat: 60 / 96, bar: 0, step: 0, deg: 4, timer: 0 };
    const note = (m, t, d, g, type = 'triangle') => { const o = c.createOscillator(); o.type = type; o.frequency.value = hz(m); const e = c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.02); e.gain.setTargetAtTime(0, t + d * 0.7, d * 0.25); o.connect(e).connect(out); o.start(t); o.stop(t + d + 0.4); };
    const sched = () => {
      if (this.music !== M) return;
      while (M.t0 < c.currentTime + 0.6) {
        const ch = prog[M.bar % prog.length], beatInBar = M.step % 4, t = M.t0;
        if (beatInBar === 0) { for (const n of ch) note(root + n, t, M.beat * 3.8, 0.035, 'sine'); note(root - 12 + ch[0], t, M.beat * 1.8, 0.09, 'triangle'); }
        if (beatInBar === 2) note(root - 12 + ch[2] - 12 + 12, t, M.beat * 1.6, 0.07, 'triangle');
        // the tune: a walk on the scale that leans toward the chord
        for (const half of [0, 1]) {
          if (Math.random() < 0.72) {
            M.deg = Math.max(0, Math.min(scale.length - 1, M.deg + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
            let m = root + 12 + scale[M.deg]; if (half === 0 && beatInBar === 0) { const c2 = ch[Math.floor(Math.random() * 3)] + 12; m = root + c2; }
            note(m, t + half * M.beat / 2, M.beat * (Math.random() < 0.3 ? 0.95 : 0.48), 0.05, 'square');
          }
        }
        // brushes on the snare
        const b = c.createBufferSource(); b.buffer = S.noise; const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 5200; const bg = c.createGain(); bg.gain.setValueAtTime(beatInBar % 2 ? 0.04 : 0.018, t); bg.gain.exponentialRampToValueAtTime(0.0005, t + 0.12); b.connect(bf).connect(bg).connect(out); b.start(t, Math.random(), 0.15);
        M.t0 += M.beat; M.step++; if (M.step % 4 === 0) M.bar++;
      }
    };
    sched(); M.timer = setInterval(sched, 200);
  }
  stopMusic() {
    const M = this.music; if (!M) return; this.music = null; clearInterval(M.timer);
    const c = this.G.sound?.ctx; try { M.out.gain.setTargetAtTime(0, c.currentTime, 0.15); setTimeout(() => { try { M.hs.stop(); M.out.disconnect(); } catch (e) { /* gone */ } }, 900); } catch (e) { /* none */ }
  }
}
