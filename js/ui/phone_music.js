// The phone's Music app: a library of performances registered by the world (marching band field shows, and anything
// else that calls registerTrack). Tracks are stored on the career (career.s.phoneMusic) so they persist with the save.
// installMusicApp(G) adds the app to the phone at runtime by wrapping Phone.render; no edit to ui/phone.js is needed.
import { el } from '../util.js';

export function library(G) {
  const s = G?.career?.s; if (!s) return { tracks: [] };
  return (s.phoneMusic ||= { tracks: [] });
}

export function registerTrack(G, track) {
  const L = library(G);
  const i = L.tracks.findIndex((t) => t.id === track.id);
  if (i >= 0) L.tracks[i] = track; else L.tracks.unshift(track);
  if (L.tracks.length > 60) L.tracks.length = 60;
  return track;
}

let playing = null;
async function play(G, t, btn) {
  if (playing) { try { playing.stop(); } catch (e) { } playing = null; if (btn) btn.textContent = 'Play'; return; }
  const snd = G.sound; if (!snd?.ctx || !t.score) return;
  if ((snd.volume ?? 1) <= 0) { try { G.ui?.toast?.('Sound is muted.', '', 2000); } catch (e) { } return; }
  const M = await import('../game/marching_band.js');
  playing = M.playScore(snd.ctx, snd.master || snd.ctx.destination, t.score, { gain: 0.45 });
  if (btn) btn.textContent = 'Stop';
  const p = playing; setTimeout(() => { if (playing === p) { playing = null; if (btn?.isConnected) btn.textContent = 'Play'; } }, p.duration * 1000 + 200);
}

export function musicPanel(G, body, phone) {
  const L = library(G);
  body.append(el('div', { class: 'muted', style: { margin: '4px 2px 8px' } }, L.tracks.length ? L.tracks.length + ' recording' + (L.tracks.length === 1 ? '' : 's') + ' in your library' : 'No recordings yet. Marching band field shows are recorded here.'));
  for (const t of L.tracks) {
    const b = el('button', { class: 'btn small' }, 'Play');
    b.addEventListener('click', () => play(G, t, b));
    body.append(el('div', { class: 'card', style: { padding: '8px', marginBottom: '6px', display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' } },
      el('div', null, el('b', null, t.title || 'Untitled'), el('div', { class: 'muted', style: { fontSize: '11px' } }, [t.artist, t.key ? t.key + ' major' : '', t.bpm ? t.bpm + ' bpm' : '', t.judgeScore != null ? 'judges ' + t.judgeScore : ''].filter(Boolean).join(' \u00b7 '))),
      b));
  }
}

export function installMusicApp(G) {
  const phone = G?.phone; if (!phone || phone._musicApp) return;
  phone._musicApp = 1;
  phone.app_music = function (body) { musicPanel(this.G, body, this); };
  const orig = phone.render;
  phone.render = function (...a) {
    const r = orig.apply(this, a);
    try {
      if (!this.app) {
        const body = this.el.querySelector(':scope > .body');
        if (body && !body.querySelector('[data-app="music"]')) {
          const ic = el('button', { class: 'app', 'data-app': 'music', onclick: () => this.go('music') }, el('span', { class: 'g', 'aria-hidden': 'true' }, '\u266b'), el('span', null, 'Music'));
          (body.querySelector('.apps:last-of-type') || body).append(ic);
        }
      } else if (this.app === 'music') {
        const t = this.el.querySelector('.bar .t'); if (t) t.textContent = 'Music';
      }
    } catch (e) { }
    return r;
  };
}
