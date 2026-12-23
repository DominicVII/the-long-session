// Small things on Main Street that keep the day's time and the day's news: a cast-iron street clock beside the press
// kiosk, whose hands keep the hour, and the kiosk's chalk board, which carries the top line on the wire that day.
import * as THREE from 'three';

function board(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, x: c.getContext('2d'), t }; }
function wrap(x, text, maxW) { const words = String(text).split(/\s+/), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; }

export function makeStreetBits(scene, G) {
  const grp = new THREE.Group(); scene.add(grp);
  const iron = new THREE.MeshStandardMaterial({ color: 0x1d2420, roughness: 0.5, metalness: 0.6 }), gilt = new THREE.MeshStandardMaterial({ color: 0xb8913c, roughness: 0.35, metalness: 0.9 });
  // the clock: a fluted post, a drum with two faces, a gilt finial
  const CX = 1001.2, CZ = 9.2, CY = 3.55;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.1, 12), iron); post.position.set(CX, 0.15 + 1.55, CZ); grp.add(post);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.35, 12), iron); foot.position.set(CX, 0.32, CZ); grp.add(foot);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.22, 32), iron); drum.rotation.x = Math.PI / 2; drum.position.set(CX, CY, CZ); grp.add(drum);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), gilt); fin.position.set(CX, CY + 0.56, CZ); grp.add(fin);
  const dial = board(256, 256), dx = dial.x;
  dx.fillStyle = '#f1ead8'; dx.beginPath(); dx.arc(128, 128, 124, 0, 7); dx.fill(); dx.strokeStyle = '#1d2420'; dx.lineWidth = 6; dx.stroke();
  dx.fillStyle = '#1d2420'; dx.font = '600 30px Georgia, serif'; dx.textAlign = 'center'; dx.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; dx.fillText(['I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][i - 1], 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, r0 = i % 5 ? 114 : 108; dx.fillRect(128 + Math.sin(a) * r0 - 1.5, 128 - Math.cos(a) * r0 - 1.5, 3, 3); }
  dial.t.needsUpdate = true;
  const faceM = new THREE.MeshStandardMaterial({ map: dial.t, roughness: 0.6, emissive: 0xfff2d0, emissiveMap: dial.t, emissiveIntensity: 0 });
  const hands = [];
  for (const s of [1, -1]) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), faceM); f.position.set(CX, CY, CZ + s * 0.115); if (s < 0) f.rotation.y = Math.PI; grp.add(f);
    const mk = (len, wd) => { const g = new THREE.BoxGeometry(wd, len, 0.012); g.translate(0, len / 2 - 0.04, 0); const m = new THREE.Mesh(g, iron); m.position.set(CX, CY, CZ + s * 0.125); if (s < 0) m.rotation.y = Math.PI; grp.add(m); return m; };
    hands.push({ h: mk(0.22, 0.035), m: mk(0.34, 0.022) });
  }
  // the kiosk's board: an A-frame by the kiosk with the day's top line chalked on it
  const BX = 1009.0, BZ = 7.6, sb = board(256, 340);
  const bm = new THREE.MeshStandardMaterial({ map: sb.t, roughness: 0.9 });
  const af = new THREE.Group(); af.position.set(BX, 0.15, BZ); af.rotation.y = Math.PI / 2; grp.add(af);   // faces up and down the pavement
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.04), bm); p.position.set(0, 0.58, s * 0.2); p.rotation.set(s * -0.2, s < 0 ? Math.PI : 0, 0); af.add(p); }
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.8 })); legs.position.set(0, 1.07, 0); af.add(legs);
  let lastKey = '';
  function chalk() {
    const s = G.career?.s; if (!s) return;
    const w = (s.wire || []).filter((x) => x.d >= s.day - 1).slice(-1)[0], line = w?.h || (G.seed.wire || []).filter((x) => x.d <= s.day).slice(-1)[0]?.heads?.[0]?.h || 'Today\u2019s papers in';
    const key = s.day + '|' + line; if (key === lastKey) return; lastKey = key;
    const x = sb.x; x.fillStyle = '#23292a'; x.fillRect(0, 0, 256, 340); x.strokeStyle = '#6b5236'; x.lineWidth = 14; x.strokeRect(0, 0, 256, 340);
    x.fillStyle = 'rgba(236,232,220,.92)'; x.textAlign = 'center'; x.font = '700 22px Georgia, serif'; x.fillText('LATEST', 128, 40);
    x.fillRect(60, 52, 136, 2); x.font = 'italic 21px Georgia, serif';
    const ls = wrap(x, line.replace(/\.$/, ''), 214).slice(0, 9); ls.forEach((l, i) => x.fillText(l, 128, 88 + i * 25));
    x.font = '600 15px Georgia, serif'; x.fillText('PAPERS \u00b7 FIVE CENTS', 128, 318); sb.t.needsUpdate = true;
  }
  let tk = 0;
  return {
    grp,
    update(dt, minute, night) {
      const h = (minute / 60) % 12, mi = minute % 60;
      for (const H of hands) { H.h.rotation.z = -h / 12 * Math.PI * 2; H.m.rotation.z = -mi / 60 * Math.PI * 2; }
      faceM.emissiveIntensity = (night || 0) * 0.55;   // lit from within after dark
      if ((tk -= dt) <= 0) { tk = 4; chalk(); }
    },
  };
}
