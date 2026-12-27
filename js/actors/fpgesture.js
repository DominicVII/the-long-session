// JAP-105: first-person wave and salute. In first person the camera sits inside the head, so the player's
// own raised arm is behind the lens. While a wave (G) or a salute (Z) is under way in first person, the right arm
// and hand are drawn in front of the camera, in the player's own sleeve and skin colours: the wave raises the open
// hand at the right of the view and swings it side to side; the salute brings the flat hand up, fingertips to the
// brow at the upper right, elbow out, then lowers it crisply.
import * as THREE from 'three';

export function createFirstPersonGesture(camera, getPlayer) {
  const root = new THREE.Group(); root.name = 'firstPersonGesture'; root.visible = false;
  camera.add(root);
  const skinM = new THREE.MeshStandardMaterial({ color: 0xc89a74, roughness: 0.62 });
  const sleeveM = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.8 });
  const arm = new THREE.Group(); root.add(arm);
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.3, 12), sleeveM); upper.position.y = 0.15; arm.add(upper);
  const fore = new THREE.Group(); fore.position.y = 0.3; arm.add(fore);
  const foreM = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.27, 12), sleeveM); foreM.position.y = 0.135; fore.add(foreM);
  const hand = new THREE.Group(); hand.position.y = 0.28; fore.add(hand);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.028), skinM); palm.position.y = 0.05; hand.add(palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, 0.02), skinM); f.position.set(-0.031 + i * 0.021, 0.135, 0); hand.add(f); }
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.055, 0.02), skinM); thumb.position.set(0.05, 0.06, 0); thumb.rotation.z = -0.5; hand.add(thumb);
  root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.renderOrder = 5; } });
  for (const m of [skinM, sleeveM]) { m.depthTest = true; }

  let t = 0, sig = '';
  function dress(p) {
    const L = p?.rig?.look || null, look = p?.look;
    const skin = L?.skin ?? (Array.isArray(look) ? look[0] : null) ?? 0xc89a74;
    const uni = L?.uniform ?? (Array.isArray(look) ? look[29] : 0) ?? 0;
    let sleeve = L?.suit ?? (Array.isArray(look) ? look[1] : null) ?? 0x23262b;
    // in uniform the sleeve is the uniform's own coat, never the civilian cloth under it (look[1] stays the civilian suit)
    const UCOAT = { 1: 0xf5f4ee, 2: 0x111a33, 3: 0x141d38, 7: 0x7a1a24, 8: 0x5d5c3e, 11: 0x565a38 };
    if (UCOAT[uni]) sleeve = UCOAT[uni];
    if (uni === 9) sleeve = skin;   // PT kit: a vest, the arms bare
    if (uni === 4) { const ar = L?.armyRank | 0; sleeve = (ar === 30 || ar === 20 || (!ar && L?.eggs)) ? 0x7f131b : 0x1f2a44; }
    const s = skin + ':' + sleeve;
    if (s !== sig) { sig = s; skinM.color.setHex(skin); sleeveM.color.setHex(sleeve); }
  }

  function update(dt, camMode) {
    const p = getPlayer?.();
    if (!p) { root.visible = false; return; }
    const wave = (p.waveT || 0) > 0, salute = (p.saluteT || 0) > 0;
    if (camMode !== 'first' || (!wave && !salute) || p.mesh?.visible === false) { root.visible = false; return; }
    root.visible = true; dress(p); t += dt;
    if (salute) {
      // crisp: snaps up in ~0.18 s, holds, drops in the last 0.25 s
      const left = p.saluteT, up = Math.min(1, (2.0 - left) / 0.18), down = Math.min(1, left / 0.25);
      const k = Math.max(0, Math.min(up, down));
      const e = k * k * (3 - 2 * k);
      root.position.set(0.34 - 0.12 * e, -0.62 + 0.36 * e, -0.62);
      arm.rotation.set(-0.25 - 0.55 * e, 0, -0.55 + 0.25 * e);
      fore.rotation.set(-0.2 - 1.55 * e, 0, 0.9 * e);
      hand.rotation.set(-0.2 * e, 0, -0.35 * e);
    } else {
      const left = p.waveT, up = Math.min(1, (1.4 - left) / 0.2), down = Math.min(1, left / 0.2);
      const k = Math.max(0, Math.min(up, down)), e = k * k * (3 - 2 * k);
      root.position.set(0.36, -0.7 + 0.32 * e, -0.66);
      arm.rotation.set(-0.35, 0, -0.25);
      fore.rotation.set(-0.1, 0, 0.1);
      hand.rotation.set(0, 0, Math.sin(t * 9) * 0.45 * e);
    }
  }
  return { root, update };
}
