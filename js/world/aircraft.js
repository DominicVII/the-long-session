// Procedural Military Aircraft (FVII7 Multirole Jet, V-9 Wraith Stealth Bomber, ARH-66 Phantom Stealth Helo)
// with internal 2-tier THREE.LOD, real human pilots/crew via js/actors/rig.js, and the Airfield Runway/Apron/Helipad.
// In-world Republic naming only; zero manufacturer branding, zero copyrighted assets.
import * as THREE from 'three';
import { buildCharacter } from '../actors/rig.js';
import { attachHeadwear } from '../actors/headwear.js';
import { signTexture } from './furniture.js';
import { whenMilitaryModel, instantiateMilitaryModel, partBounds } from './military_models.js';

export const AIRCRAFT_SPECS = {
  fvii7: {
    id: 'fvii7',
    name: 'FVII7 Sovereign',
    shortName: 'FVII7',
    role: 'Multirole Stealth Fighter',
    branch: 'airforce',
    kind: 'fixedwing',
    maxSpeed: 295,       // m/s (~575 kts game-scale)
    cruiseSpeed: 165,
    stallSpeed: 54,
    rotSpeed: 62,        // takeoff rotation speed
    thrust: 92,
    afterburner: 1.48,
    wingArea: 42,
    mass: 18500,
    pitchRate: 1.75,
    rollRate: 2.85,
    yawRate: 0.72,
    baseRcs: 0.28,
    ammoGun: 480,
    ammoMissile: 6,
    ammoBomb: 0,
    hullMax: 100,
  },
  wraith: {
    id: 'wraith',
    name: 'V-9 Wraith',
    shortName: 'V-9 Wraith',
    role: 'Flying-Wing Stealth Bomber',
    branch: 'airforce',
    kind: 'fixedwing',
    maxSpeed: 225,
    cruiseSpeed: 145,
    stallSpeed: 48,
    rotSpeed: 58,
    thrust: 64,
    afterburner: 1.0,
    wingArea: 78,
    mass: 36000,
    pitchRate: 0.92,
    rollRate: 1.25,
    yawRate: 0.45,
    baseRcs: 0.08,       // ultra-low radar cross-section when bay closed & wings level
    ammoGun: 0,
    ammoMissile: 0,
    ammoBomb: 12,
    hullMax: 160,
  },
  phantom: {
    id: 'phantom',
    name: 'ARH-66 Phantom',
    shortName: 'ARH-66 Phantom',
    role: 'Stealth Attack/Recon Helicopter',
    branch: 'army_aviation',
    kind: 'helicopter',
    maxSpeed: 98,        // m/s (~190 kts)
    cruiseSpeed: 68,
    rotorDiameter: 11.9, // metres (ground effect active within 1.5x = ~17.8 m)
    maxLiftAccel: 17.5,  // m/s^2 at full collective
    mass: 5600,
    pitchRate: 1.45,
    rollRate: 1.75,
    yawRate: 1.65,
    baseRcs: 0.16,
    ammoGun: 600,        // 20mm gimbaled chin gun
    ammoMissile: 8,      // internal weapons bay missiles
    ammoBomb: 0,
    hullMax: 120,
  },
};

// ---- Human Pilot / Crew Figure using existing js/actors/rig.js (never edits rig.js) ----
const _helmetGeo = new THREE.SphereGeometry(0.135, 12, 10);
const _visorGeo = new THREE.SphereGeometry(0.138, 12, 8, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.24, Math.PI * 0.32);
const _helmetMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.38, metalness: 0.35 });
const _visorMat = new THREE.MeshStandardMaterial({ color: 0x101822, roughness: 0.12, metalness: 0.85, emissive: 0x1a2818, emissiveIntensity: 0.15 });

export function createSeatedPilot(look, opts = {}) {
  const group = new THREE.Group();
  let rig = null;
  try {
    const baseLook = Array.isArray(look) ? look.slice() : [0xc8a07a, 0x2d3a2f, 0x1e2420, 0x2c2018, 1.78, 1.0, 0, 1, 0, 0x3b2e20];
    // Flight suit olive/charcoal override without mutating caller look
    if (opts.flightSuit) {
      baseLook[1] = opts.enemy ? 0x382828 : 0x2d3b2e;
      baseLook[2] = opts.enemy ? 0x221818 : 0x1f2820;
      // Replace ceremonial uniforms, robes, hats and swords on this copy only.
      baseLook[20] = baseLook[2];
      baseLook[22] = 0;
      for (let k = 25; k <= 33; k++) baseLook[k] = null;
      baseLook[29] = 0; baseLook[30] = 0; baseLook[31] = 0;
      baseLook[33] = 0; baseLook[37] = 0;
    }
    rig = buildCharacter(baseLook, { seed: opts.seed || 7, detail: 0, real: true });
    rig.mesh.position.set(0, -0.52, 0);
    group.add(rig.mesh);

    const b = rig.bones;
    // Seated pose: bend hips/thighs/shins, hands forward on stick & throttle/collective
    if (b.thighL) b.thighL.rotation.x = -1.42;
    if (b.thighR) b.thighR.rotation.x = -1.42;
    if (b.shinL) b.shinL.rotation.x = 1.32;
    if (b.shinR) b.shinR.rotation.x = 1.32;
    if (b.upperArmL) { b.upperArmL.rotation.x = -0.78; b.upperArmL.rotation.z = 0.14; }
    if (b.foreArmL) b.foreArmL.rotation.x = -0.55;
    if (b.upperArmR) { b.upperArmR.rotation.x = -0.82; b.upperArmR.rotation.z = -0.14; }
    if (b.foreArmR) b.foreArmR.rotation.x = -0.62;

    // Flight helmet + tinted visor mounted on head bone
    if (b.head) {
      const helm = new THREE.Mesh(_helmetGeo, _helmetMat);
      helm.position.set(0, 0.085, -0.01);
      const vis = new THREE.Mesh(_visorGeo, _visorMat);
      vis.position.set(0, 0.085, 0.012);
      vis.rotation.y = Math.PI / 2;
      b.head.add(helm);
      b.head.add(vis);
      // Preserve the pilot helmet's canopy clearance while tucking the hair beneath it.
      attachHeadwear(rig, 'flight');
    }
  } catch {
    // Minimal fallback if headless stub lacks SkinnedMesh internals
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.28), _helmetMat);
    const head = new THREE.Mesh(_helmetGeo, _helmetMat);
    head.position.set(0, 0.38, 0);
    group.add(torso, head);
  }

  const phase = (opts.seed || 1) * 1.73;
  function update(t, pitch = 0, roll = 0, throttle = 0.5) {
    if (!rig || !rig.bones) return;
    const b = rig.bones;
    // Humanlike idle head scan & breathing + hands tracking stick & throttle
    if (b.head) {
      b.head.rotation.y = Math.sin(t * 0.65 + phase) * 0.22 + roll * 0.18;
      b.head.rotation.x = Math.sin(t * 0.43 + phase) * 0.07 - pitch * 0.1;
    }
    if (b.chest) b.chest.rotation.x = Math.sin(t * 1.9 + phase) * 0.018;
    if (b.foreArmR) b.foreArmR.rotation.x = -0.62 - pitch * 0.22;
    if (b.upperArmR) b.upperArmR.rotation.z = -0.14 - roll * 0.16;
    if (b.foreArmL) b.foreArmL.rotation.x = -0.42 - throttle * 0.34;
  }

  return { group, rig, update };
}

// Fit the existing pilot to the canopy without changing the shared character rig.
function fitPilotToCockpit(pilot, canopy, x, y, z, headY) {
  const g = pilot.group;
  g.name = 'seated-pilot';
  pilot.canopy = canopy;
  const rig = pilot.rig;
  if (rig && rig.bones.head && rig.bones.hips) {
    g.position.set(0, 0, 0);
    g.scale.setScalar(1);
    g.updateMatrixWorld(true);
    const hip = g.worldToLocal(rig.bones.hips.getWorldPosition(new THREE.Vector3()));
    const head = g.worldToLocal(rig.bones.head.getWorldPosition(new THREE.Vector3()));
    const torso = Math.max(0.3, head.y - hip.y + 0.085);
    const scale = Math.min(0.9, Math.max(0.35, (headY - y) / torso));
    g.scale.setScalar(scale);
    g.position.set(x - hip.x * scale, y - hip.y * scale, z - hip.z * scale);
  } else {
    g.scale.setScalar(0.65);
    g.position.set(x, y, z);
  }
  return pilot;
}

const _pilotHead = new THREE.Vector3();
const _pilotTop = new THREE.Vector3();
const _pilotSeat = new THREE.Vector3();

// Hide crew in the exterior chase camera if they are detached or outside the canopy.
export function updatePilotVisibility(aircraft, chase = true) {
  const root = aircraft.root;
  root.updateMatrixWorld(true);
  for (const p of aircraft.parts.pilots || []) {
    const g = p.group;
    let attached = false;
    for (let o = g; o; o = o.parent) if (o === root) { attached = true; break; }
    let inside = attached;
    if (attached && p.canopy && p.rig?.bones?.head) {
      const c = p.canopy;
      p.rig.bones.head.getWorldPosition(_pilotHead);
      _pilotTop.set(0, 0.085 + 0.138, -0.01);
      p.rig.bones.head.localToWorld(_pilotTop);
      p.rig.bones.hips.getWorldPosition(_pilotSeat);
      c.worldToLocal(_pilotHead);
      c.worldToLocal(_pilotTop);
      c.worldToLocal(_pilotSeat);
      if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
      const box = c.geometry.boundingBox;
      if (c.geometry.type === 'SphereGeometry') {
        const radius = c.geometry.parameters.radius;
        inside = _pilotHead.length() <= radius && _pilotTop.length() <= radius;
      } else {
        inside = box.containsPoint(_pilotHead) && box.containsPoint(_pilotTop);
      }
      inside = inside && _pilotSeat.y >= box.min.y - (box.max.y - box.min.y) * 1.5 &&
        _pilotSeat.y <= box.max.y &&
        _pilotSeat.x >= box.min.x && _pilotSeat.x <= box.max.x &&
        _pilotSeat.z >= box.min.z && _pilotSeat.z <= box.max.z;
    }
    g.visible = !chase || inside;
  }
}

// ---- Shared Materials ----
function mats(enemy = false) {
  const hullHex = enemy ? 0x4b3b3b : 0x464f5a;
  const darkHex = enemy ? 0x2a2020 : 0x252b33;
  const trimHex = enemy ? 0x8f2d2d : 0x2b5086;
  return {
    hull: new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.48, metalness: 0.42 }),
    stealth: new THREE.MeshStandardMaterial({ color: enemy ? 0x2b2426 : 0x232830, roughness: 0.55, metalness: 0.32 }),
    dark: new THREE.MeshStandardMaterial({ color: darkHex, roughness: 0.6, metalness: 0.5 }),
    trim: new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.4, metalness: 0.35 }),
    canopy: new THREE.MeshStandardMaterial({ color: 0x8c7840, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.34, depthWrite: false }),
    burner: new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uAB: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uAB;
        varying vec2 vUv;
        void main() {
          // Axial Mach-diamond shock nodes + turbulent heat-haze shimmer (USAF F135 afterburner plume)
          float axial = clamp(1.0 - vUv.y, 0.0, 1.0);
          float shimmer = sin(vUv.y * 34.0 - uTime * 52.0) * 0.5 + 0.5;
          float diamonds = pow(max(0.0, sin(vUv.y * 18.85 - uTime * 14.0)), 4.0) * (0.45 + 0.55 * uAB);
          float edge = sin(vUv.x * 3.14159265);
          float fade = pow(1.0 - vUv.y, 1.35) * smoothstep(0.0, 0.14, vUv.y);
          vec3 core = mix(vec3(1.0, 0.48, 0.12), vec3(0.72, 0.86, 1.0), clamp(diamonds * 0.85 + uAB * 0.35, 0.0, 1.0));
          vec3 col = core * (0.85 + 0.55 * shimmer + 0.65 * diamonds);
          float alpha = fade * (0.55 + 0.45 * edge) * (0.65 + 0.35 * uAB);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
        }
      `,
    }),
    rotor: new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.5, metalness: 0.35 }),
  };
}

// ---- 1. FVII7 Multirole Stealth Fighter (F-35 inspired, in-world Republic design) ----
function createProceduralFVII7Mesh(opts = {}) {
  const M = mats(!!opts.enemy);
  const lod = new THREE.LOD();
  const hi = new THREE.Group();
  const lo = new THREE.Group();

  // Chined fuselage (forward nose + main body + tailcone)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.2, 6), M.hull);
  nose.rotation.x = Math.PI / 2; nose.scale.set(1.15, 1, 0.62); nose.position.set(0, 0.08, 6.2);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.12, 8.4), M.hull);
  body.position.set(0, 0.05, 0.2);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 7.0), M.dark);
  spine.position.set(0, 0.68, -0.3);
  // DSI Side Intakes
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.82, 4.2), M.dark);
    intake.position.set(s * 1.38, -0.02, 1.6);
    hi.add(intake);
  }
  // Trapezoidal stealth main wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 2.4); wingShape.lineTo(5.3, -0.6); wingShape.lineTo(5.3, -2.1); wingShape.lineTo(0, -2.9); wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.16, bevelEnabled: false });
  wingGeo.rotateX(Math.PI / 2);
  const wingR = new THREE.Mesh(wingGeo, M.hull); wingR.position.set(0.9, 0.08, 0.6);
  const wingL = new THREE.Mesh(wingGeo, M.hull); wingL.scale.x = -1; wingL.position.set(-0.9, 0.08, 0.6);
  // Horizontal stabilizers
  const stabGeo = new THREE.BoxGeometry(3.8, 0.1, 1.5);
  const stab = new THREE.Mesh(stabGeo, M.hull); stab.position.set(0, 0.05, -4.7);
  // Canted twin vertical tails
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.05, 2.1), M.trim);
    fin.position.set(s * 1.25, 1.1, -4.4);
    fin.rotation.z = -s * 0.34;
    hi.add(fin);
  }
  // Bubble canopy + cockpit tub + seated human pilot
  const tub = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 2.1), M.dark);
  tub.position.set(0, 0.45, 3.0);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), M.canopy);
  canopy.scale.set(1.0, 0.98, 2.4); canopy.position.set(0, 0.98, 3.05);
  // Exhaust nozzle & dynamic afterburner cone
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.58, 1.2, 10), M.dark);
  nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0.04, -4.5);
  const burner = new THREE.Mesh(new THREE.ConeGeometry(0.52, 3.8, 10), M.burner);
  burner.rotation.x = -Math.PI / 2; burner.position.set(0, 0.04, -6.9);

  hi.add(nose, body, spine, wingR, wingL, stab, tub, canopy, nozzle, burner);

  // Seated human pilot inside cockpit (real character via rig.js)
  const pilot = createSeatedPilot(opts.pilotLook, { flightSuit: true, enemy: opts.enemy, seed: opts.seed || 11 });
  fitPilotToCockpit(pilot, canopy, 0, 0.70, 2.90, 1.30);
  hi.add(pilot.group);

  // Low-LOD silhouette (3 meshes)
  const loBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 12.5), M.hull);
  const loWing = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.16, 3.4), M.hull);
  const loTail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 1.6), M.trim); loTail.position.set(0, 0.9, -4.5);
  lo.add(loBody, loWing, loTail);

  lod.addLevel(hi, 0);
  lod.addLevel(lo, 180);

  return {
    root: lod,
    parts: { burner, canopy, pilots: [pilot] },
    update(t, st = {}) {
      const th = st.throttle ?? 0.5;
      const ab = st.afterburner ? 1.55 : 1.0;
      burner.visible = th > 0.18;
      if (M.burner.uniforms) {
        M.burner.uniforms.uTime.value = t;
        M.burner.uniforms.uAB.value = st.afterburner ? 1.0 : Math.max(0, (th - 0.5) * 1.2);
      }
      burner.scale.set(0.75 + th * 0.35, 0.45 + th * 1.25 * ab + Math.sin(t * 48) * 0.08, 0.75 + th * 0.35);
      pilot.update(t, st.pitch || 0, st.roll || 0, th);
    },
  };
}

// ---- 2. V-9 Wraith Flying-Wing Stealth Bomber (in-world Republic design) ----
function createProceduralWraithMesh(opts = {}) {
  const M = mats(!!opts.enemy);
  const lod = new THREE.LOD();
  const hi = new THREE.Group();
  const lo = new THREE.Group();

  // Sawtooth flying-wing planform
  const shape = new THREE.Shape();
  shape.moveTo(0, 6.5);
  shape.lineTo(14.5, -1.8);
  shape.lineTo(13.2, -4.6);
  shape.lineTo(8.5, -2.4);
  shape.lineTo(5.2, -4.4);
  shape.lineTo(0, -2.2);
  shape.lineTo(-5.2, -4.4);
  shape.lineTo(-8.5, -2.4);
  shape.lineTo(-13.2, -4.6);
  shape.lineTo(-14.5, -1.8);
  shape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.95, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.35, bevelSegments: 1 });
  wingGeo.rotateX(Math.PI / 2);
  const wing = new THREE.Mesh(wingGeo, M.stealth);
  wing.position.set(0, 0.55, 0);

  // Blended dorsal fuselage hump + 4-pane faceted windscreen
  const hump = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.05, 6.8), M.stealth);
  hump.position.set(0, 0.92, 1.4);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.90, 2.6), M.canopy);
  wind.position.set(0, 1.58, 3.35); wind.rotation.x = 0.10;

  // Flush dorsal intakes
  for (const s of [-1, 1]) {
    const duct = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 3.6), M.dark);
    duct.position.set(s * 2.45, 0.95, 0.5);
    hi.add(duct);
  }

  // Animated internal bomb bay doors on underside
  const bayL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 4.4), M.dark);
  bayL.position.set(-0.65, -0.45, 0.4);
  const bayR = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 4.4), M.dark);
  bayR.position.set(0.65, -0.45, 0.4);
  hi.add(wing, hump, wind, bayL, bayR);

  // Two seated human crew (Pilot + Weapons Officer)
  const pilotL = createSeatedPilot(opts.pilotLook, { flightSuit: true, enemy: opts.enemy, seed: (opts.seed || 21) });
  fitPilotToCockpit(pilotL, wind, -0.65, 1.12, 3.15, 1.70);
  const pilotR = createSeatedPilot(null, { flightSuit: true, enemy: opts.enemy, seed: (opts.seed || 21) + 3 });
  fitPilotToCockpit(pilotR, wind, 0.65, 1.12, 3.15, 1.70);
  hi.add(pilotL.group, pilotR.group);

  // Low-LOD flying wing
  const loWing = new THREE.Mesh(new THREE.BoxGeometry(28, 0.9, 8.5), M.stealth);
  lo.add(loWing);

  lod.addLevel(hi, 0);
  lod.addLevel(lo, 220);

  return {
    root: lod,
    parts: { bayL, bayR, pilots: [pilotL, pilotR] },
    burnerMaterial: M.burner,
    update(t, st = {}) {
      const open = st.bayOpen ? 1 : 0;
      bayL.rotation.z = open * 1.15;
      bayR.rotation.z = -open * 1.15;
      pilotL.update(t, st.pitch || 0, st.roll || 0, st.throttle ?? 0.5);
      pilotR.update(t, 0, 0, 0.5);
    },
  };
}

// ---- 3. ARH-66 Phantom Stealth Attack/Recon Helicopter (RAH-66 Comanche style) ----
function createProceduralPhantomHeloMesh(opts = {}) {
  const M = mats(!!opts.enemy);
  const lod = new THREE.LOD();
  const hi = new THREE.Group();
  const lo = new THREE.Group();

  // Faceted angular stealth fuselage (hexagonal cross-section, radar-deflecting canted sides)
  const hullCore = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 6.2, 6), M.stealth);
  hullCore.rotation.x = Math.PI / 2; hullCore.scale.set(0.92, 1, 1.15); hullCore.position.set(0, 0.25, 0.3);
  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.92, 3.1, 6), M.stealth);
  noseCone.rotation.x = Math.PI / 2; noseCone.scale.set(0.85, 1, 0.72); noseCone.position.set(0, 0.05, 4.9);

  // Tandem stepped stealth canopy (gunner front, pilot elevated rear)
  const canopyF = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.02, 1.95), M.canopy);
  canopyF.position.set(0, 1.20, 2.75); canopyF.rotation.x = 0.06;
  const canopyR = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.00, 1.95), M.canopy);
  canopyR.position.set(0, 1.39, 1.15);

  // Faceted tail boom + T-stabilizer + SHROUDED FANTAIL (Fenestron)
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.68, 6.6, 5), M.stealth);
  boom.rotation.x = Math.PI / 2; boom.position.set(0, 0.42, -5.8);
  const fantailRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.2, 6, 12), M.stealth);
  fantailRing.rotation.y = Math.PI / 2; fantailRing.rotation.x = 0.18; // canted stealth shroud
  fantailRing.position.set(0, 0.75, -8.8);
  const fantailHub = new THREE.Group();
  fantailHub.position.set(0, 0.75, -8.8);
  for (let i = 0; i < 6; i++) {
    const fb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.7, 0.12), M.rotor);
    fb.rotation.x = (i / 6) * Math.PI * 2;
    fantailHub.add(fb);
  }
  const tStab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.75), M.stealth);
  tStab.position.set(0, 1.72, -8.8);

  // Internal weapons bay doors on flanks (open when launching missiles)
  const bayL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 2.4), M.dark);
  bayL.position.set(-0.98, 0.05, 0.4);
  const bayR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 2.4), M.dark);
  bayR.position.set(0.98, 0.05, 0.4);

  // Gimbaled 20mm Stealth Chin Turret Gun
  const chinTurret = new THREE.Group();
  chinTurret.position.set(0, -0.52, 4.35);
  const turretPod = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.75), M.dark);
  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.55, 6), M.rotor);
  gunBarrel.rotation.x = Math.PI / 2; gunBarrel.position.set(0, -0.02, 0.95);
  chinTurret.add(turretPod, gunBarrel);

  // 5-BLADE MAIN ROTOR with stealth composite hub
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.85, 6), M.dark);
  mast.position.set(0, 1.55, 0.1);
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.98, 0.1);
  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.22, 8), M.stealth);
  mainRotor.add(hubCap);
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i / 5) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 5.75), M.rotor);
    blade.position.set(0, 0, 3.05);
    arm.add(blade);
    mainRotor.add(arm);
  }

  // Retracted/flush stealth skids
  for (const s of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 3.6), M.dark);
    skid.position.set(s * 0.95, -0.82, 0.6);
    hi.add(skid);
  }

  hi.add(hullCore, noseCone, canopyF, canopyR, boom, fantailRing, fantailHub, tStab, bayL, bayR, chinTurret, mast, mainRotor);

  // Tandem seated human crew (Pilot rear, Gunner front) via rig.js
  const pilotRear = createSeatedPilot(opts.pilotLook, { flightSuit: true, enemy: opts.enemy, seed: (opts.seed || 31) });
  fitPilotToCockpit(pilotRear, canopyR, 0, 1.02, 1.08, 1.60);
  const gunnerFront = createSeatedPilot(null, { flightSuit: true, enemy: opts.enemy, seed: (opts.seed || 31) + 5 });
  fitPilotToCockpit(gunnerFront, canopyF, 0, 0.83, 2.68, 1.42);
  hi.add(pilotRear.group, gunnerFront.group);

  // Low-LOD silhouette
  const loBody = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 9.5), M.stealth);
  const loDisk = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.06, 12), M.rotor);
  loDisk.position.set(0, 1.98, 0.1);
  lo.add(loBody, loDisk);

  lod.addLevel(hi, 0);
  lod.addLevel(lo, 160);

  let rotorAngle = 0;
  return {
    root: lod,
    parts: { mainRotor, fantailHub, bayL, bayR, chinTurret, pilots: [pilotRear, gunnerFront] },
    update(t, st = {}, dt = 0.016) {
      const rpm = 14 + (st.collective ?? 0.5) * 18;
      rotorAngle += rpm * dt;
      mainRotor.rotation.y = rotorAngle;
      fantailHub.rotation.x = rotorAngle * 3.1;
      const open = st.bayOpen ? 1 : 0;
      bayL.rotation.z = open * 1.1; bayL.position.x = -0.98 - open * 0.25;
      bayR.rotation.z = -open * 1.1; bayR.position.x = 0.98 + open * 0.25;
      chinTurret.rotation.y = st.gunYaw || 0;
      chinTurret.rotation.x = st.gunPitch || 0;
      pilotRear.update(t, st.pitch || 0, st.roll || 0, st.collective ?? 0.5);
      gunnerFront.update(t, st.gunPitch || 0, st.gunYaw || 0, 0.4);
    },
  };
}

export function createAircraftMesh(aircraftId, opts = {}) {
  if (aircraftId === 'wraith') return createWraithMesh(opts);
  if (aircraftId === 'phantom') return createPhantomHeloMesh(opts);
  return createFVII7Mesh(opts);
}


// ---- Downloaded airframes; the procedural aircraft above remain the fallback ----
const V3 = (a) => new THREE.Vector3().fromArray(a);

function fitModelPilot(p, canopy, x, hipY, z, topY) {
  const g = p.group, b = p.rig?.bones;
  g.name = 'seated-pilot';
  p.canopy = canopy;
  g.position.set(0, 0, 0); g.scale.setScalar(1); g.updateMatrixWorld(true);
  if (b && b.head && b.hips) {
    const hip = g.worldToLocal(b.hips.getWorldPosition(new THREE.Vector3()));
    const top = g.worldToLocal(b.head.localToWorld(new THREE.Vector3(0, 0.223, -0.01)));
    const scale = Math.min(0.9, Math.max(0.3, (topY - hipY) / Math.max(0.4, top.y - hip.y)));
    g.scale.setScalar(scale);
    g.position.set(x - hip.x * scale, hipY - hip.y * scale, z - hip.z * scale);
  } else {
    g.scale.setScalar(0.5);
    g.position.set(x, hipY, z);
  }
}

// Keep the existing canopy object as the visibility volume for the crew.
function canopyVolume(c, min, max, visible = false) {
  const lo = V3(min), hi = V3(max), size = hi.clone().sub(lo);
  c.geometry = visible ? new THREE.SphereGeometry(1, 16, 10) : new THREE.BoxGeometry(1, 1, 1);
  c.position.copy(lo).add(hi).multiplyScalar(0.5);
  c.rotation.set(0, 0, 0);
  if (visible) c.scale.copy(size).multiplyScalar(0.5); else c.scale.copy(size);
  c.visible = visible;
}

function withAircraftModel(id, a, opts, apply) {
  whenMilitaryModel(id, (model) => {
    const hi = a.root.levels[0].object;
    const snap = [];
    const record = (o) => {
      snap.push({ o, children: [...o.children], position: o.position.clone(), rotation: o.quaternion.clone(), scale: o.scale.clone(), visible: o.visible, geometry: o.geometry, material: o.material });
    };
    const pilotState = a.parts.pilots.map((p) => ({ p, canopy: p.canopy }));
    hi.traverse((o) => {
      // Character rigs are retained; only the seated group's own transform changes.
      let parent = o.parent;
      while (parent && parent !== hi) {
        if (a.parts.pilots.some((p) => p.group === parent)) return;
        parent = parent.parent;
      }
      record(o);
    });
    const lo = a.root.levels[1]?.object;
    if (lo) lo.children.forEach(record);
    const originalUpdate = a.update;
    try {
      const inst = instantiateMilitaryModel(model, { enemy: !!opts.enemy });
      const keep = a.parts.pilots.map((p) => p.group);
      const extra = apply(model, inst, hi, keep) || {};
      const retained = new Set(keep);
      for (const c of [...hi.children]) if (!retained.has(c)) hi.remove(c);
      hi.add(inst.root);
      a.update = (t, st = {}, ...rest) => {
        originalUpdate(t, st, ...rest);
        extra.update?.(t, st);
      };
      extra.update?.(0, {});
      a.root.userData.militaryModel = id;
      a.root.userData.militaryAnchors = model.meta.anchors;
    } catch (e) {
      for (const v of snap) {
        v.o.position.copy(v.position); v.o.quaternion.copy(v.rotation); v.o.scale.copy(v.scale);
        v.o.visible = v.visible;
        if (v.geometry) { v.o.geometry = v.geometry; v.o.material = v.material; }
      }
      for (const v of snap) {
        for (const c of v.o.children) if (!v.children.includes(c) && c.parent === v.o) c.parent = null;
        v.o.children = v.children;
        for (const c of v.children) { c.parent = v.o; }
      }
      for (const { p, canopy } of pilotState) p.canopy = canopy;
      a.update = originalUpdate;
      delete a.root.userData.militaryModel;
      delete a.root.userData.militaryAnchors;
      throw e;
    }
  });
  return a;
}

export function createFVII7Mesh(opts = {}) {
  const a = createProceduralFVII7Mesh(opts);
  return withAircraftModel('fvii7', a, opts, (model, inst, hi, keep) => {
    const { burner, canopy, pilots } = a.parts;
    const cb = partBounds(model, 'canopy');
    canopyVolume(canopy, [cb.min.x, -0.38, cb.min.z], cb.max.toArray());
    fitModelPilot(pilots[0], canopy, 0, -0.30, 4.35, 0.68);
    const ex = V3(model.meta.anchors.exhaust);
    const anchorBurner = () => {
      const len = (burner.geometry.parameters?.height || 3.8) * burner.scale.y;
      burner.position.set(ex.x, ex.y, ex.z - len * 0.5 + 0.08);
    };
    anchorBurner();
    keep.push(burner, canopy);
    const gear = inst.parts.gear;
    let gearDown = true;
    return {
      update(t, st) {
        anchorBurner();
        if (st.gearDown !== undefined) gearDown = !!st.gearDown;
        if (gear) gear.visible = opts.parked ? true : gearDown;
      },
    };
  });
}

export function createWraithMesh(opts = {}) {
  const a = createProceduralWraithMesh(opts);
  return withAircraftModel('wraith', a, opts, (model, inst, hi, keep) => {
    const { bayL, bayR, pilots } = a.parts;
    const wind = pilots[0].canopy;
    // The source flying wing has a narrow forward cabin; open a cockpit under a glazed enclosure for both crew.
    if (!model.cockpitPrepared) {
      model.cockpitPrepared = true;
      for (const m of model.parts.body.meshes) {
        const mat = m.material;
        mat.color.multiplyScalar(1.65);
        mat.metalness = 0.15;
        mat.onBeforeCompile = (sh) => {
          sh.vertexShader = 'varying vec3 vWraithPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWraithPos = position;');
          sh.fragmentShader = 'varying vec3 vWraithPos;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\nif (vWraithPos.y > 0.05 && pow(vWraithPos.x / 1.08, 2.0) + pow((vWraithPos.z - 4.40) / 1.12, 2.0) < 1.0) discard;');
        };
        mat.customProgramCacheKey = () => 'wraith-cockpit-opening';
        mat.needsUpdate = true;
      }
    }
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.85, 0.35, 20), _helmetMat);
    tub.scale.set(1.06, 1, 1.10);
    tub.position.set(0, 0.08, 4.40);
    tub.name = 'wraith-cockpit-tub';
    inst.root.add(tub);
    canopyVolume(wind, [-1.55, -0.65, 2.70], [1.55, 1.55, 6.10], true);
    wind.material = wind.material.clone();
    wind.material.color.set(0x8da6b5);
    wind.material.opacity = 0.20;
    fitModelPilot(pilots[0], wind, -0.42, 0.30, 4.30, 1.18);
    fitModelPilot(pilots[1], wind, 0.42, 0.30, 4.30, 1.18);
    const bay = model.meta.anchors.bay;
    bayL.position.set(-0.65, bay[1] - 0.035, bay[2]);
    bayR.position.set(0.65, bay[1] - 0.035, bay[2]);
    bayL.scale.set(1, 0.45, 0.65); bayR.scale.set(1, 0.45, 0.65);
    const mat = a.burnerMaterial;
    const flames = [];
    const flameGeo = new THREE.ConeGeometry(0.30, 1.8, 10);
    for (const key of ['exhaustL', 'exhaustR']) {
      const e = model.meta.anchors[key];
      const f = new THREE.Mesh(flameGeo, mat);
      f.name = 'wraith-afterburner';
      f.rotation.x = -Math.PI / 2;
      f.position.fromArray(e);
      f.visible = false;
      inst.root.add(f);
      flames.push({ f, e });
    }
    keep.push(wind, bayL, bayR);
    return {
      update(t, st) {
        const th = st.throttle ?? 0;
        for (const { f, e } of flames) {
          f.visible = !opts.parked && th > 0.18;
          const sy = 0.35 + th * (st.afterburner ? 0.9 : 0.45);
          f.scale.set(1, sy, 1);
          f.position.set(e[0], e[1], e[2] - 0.9 * sy);
        }
        mat.uniforms.uTime.value = t;
        mat.uniforms.uAB.value = st.afterburner ? 0.7 : 0.15;
        bayL.visible = bayR.visible = !!st.bayOpen;
      },
    };
  });
}

export function createPhantomHeloMesh(opts = {}) {
  const a = createProceduralPhantomHeloMesh(opts);
  return withAircraftModel('phantom', a, opts, (model, inst, hi, keep) => {
    const { mainRotor, fantailHub, bayL, bayR, chinTurret, pilots } = a.parts;
    const rear = pilots[0], front = pilots[1];
    const gm = model.parts.body.meshes.find((m) => m.material.transparent);
    const cb = gm ? gm.bounds : partBounds(model, 'body');
    canopyVolume(rear.canopy, [cb.min.x, -0.38, cb.min.z], [cb.max.x, cb.max.y, 5.48]);
    canopyVolume(front.canopy, [cb.min.x, -0.48, 5.40], [cb.max.x, cb.max.y, cb.max.z]);
    fitModelPilot(rear, rear.canopy, 0, -0.20, 5.08, 0.66);
    fitModelPilot(front, front.canopy, 0, -0.30, 5.66, 0.30);

    // Preserve the animated rotor groups and replace their blades with the model's rotor.
    mainRotor.clear();
    const rotor = inst.parts.main_rotor;
    mainRotor.position.copy(rotor.position);
    mainRotor.add(rotor);
    rotor.position.set(0, 0, 0);

    // The source has no separate tail rotor. Keep a compact tail rotor on the tail boom.
    const tail = model.meta.anchors.tail;
    fantailHub.position.set(0.30, tail[1] + 0.75, tail[2]);
    fantailHub.scale.setScalar(0.72);

    chinTurret.clear();
    const chin = inst.parts.chin;
    chinTurret.position.copy(chin.position);
    chinTurret.add(chin);
    chin.position.set(0, 0, 0);

    bayL.visible = false; bayR.visible = false;
    keep.push(rear.canopy, front.canopy, mainRotor, fantailHub, chinTurret, bayL, bayR);
    const loDisk = a.root.levels[1]?.object.children[1];
    if (loDisk) loDisk.position.copy(mainRotor.position);
    return {
      update(t, st) {
        bayL.visible = bayR.visible = !!st.bayOpen;
        bayL.position.set(-0.85, -0.25, 3.6);
        bayR.position.set(0.85, -0.25, 3.6);
      },
    };
  });
}

// ---- Airfield Runway, Apron & Helipad north of the Air Force Academy ----
// AF Academy is x 640..820, z -432..-340; River is x 1080..1112; Canal is x 196..212.
// Airfield sits cleanly at x 620..880, z -560..-452 — zero overlap with any existing building, road, or spot.
export const AIRFIELD = {
  x0: 620, x1: 880, z0: -560, z1: -452,
  runway: { x0: 630, x1: 870, z0: -552, z1: -520, cz: -536 },
  apron: { x0: 650, x1: 790, z0: -504, z1: -460 },
  helipad: { cx: 832, cz: -482, r: 14 },
};

function airfieldSign(B, text, w, h, x, y, z, ry) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: signTexture([text], { w: 1024, h: Math.round(1024 * h / w), bg: '#1a2736', fg: '#f0e6cc', size: 58 }), roughness: 0.7 })
  );
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; B.extra.push(m);
}

export function buildAirfield(B, out) {
  const A = AIRFIELD;
  const nc = { collide: false, cast: false };
  const ncc = { collide: false };
  // Ground: the horizon plane north of z -300 sits at y -0.02 and reads as a bare sheet under the paving.
  // A grass field under the whole airfield gives the runway, apron and buildings real ground.
  B.box(A.x0, -0.3, A.z0, A.x1, -0.01, A.z1, 'grass', { tag: 'ground', cast: false });

  // Runway 09/27 tarmac, with paved shoulders either side (UFC 3-260-01 Table 3-2, shoulders)
  B.box(A.runway.x0, -0.08, A.runway.z0 - 3, A.runway.x1, 0.03, A.runway.z0, 'asphalt', { tag: 'walk', cast: false });
  B.box(A.runway.x0, -0.08, A.runway.z1, A.runway.x1, 0.03, A.runway.z1 + 3, 'asphalt', { tag: 'walk', cast: false });
  B.box(A.runway.x0, -0.08, A.runway.z0, A.runway.x1, 0.06, A.runway.z1, 'concrete', { tag: 'walk', cast: false });
  // Centerline dashes
  for (let x = A.runway.x0 + 18; x < A.runway.x1 - 18; x += 18) {
    B.box(x, 0.062, A.runway.cz - 0.35, x + 9, 0.075, A.runway.cz + 0.35, 'white', nc);
  }
  // Edge stripes
  for (const z of [A.runway.z0 + 0.4, A.runway.z1 - 1.0]) B.box(A.runway.x0 + 2, 0.062, z, A.runway.x1 - 2, 0.074, z + 0.6, 'white', nc);
  // Threshold bars at both ends, and the runway designation numbers 09 (west) and 27 (east)
  for (const x0 of [A.runway.x0 + 3, A.runway.x1 - 9]) for (let k = 0; k < 6; k++) {
    const z = A.runway.z0 + 2.2 + k * 4.6;
    B.box(x0, 0.062, z, x0 + 6, 0.074, z + 1.6, 'white', nc);
  }
  const SEG = { 0: 'abcdef', 2: 'abged', 7: 'abc', 9: 'abcdfg' };
  // 7-segment digits: 9 m tall along the runway (x), 4.5 m wide across it (z), strokes 1 m. The pair sits side by side across the runway.
  const digit = (d, cx, cz, flip) => {
    const on = SEG[d], w = 4.5, h = 9, t = 1.0;
    const X = (v) => flip ? -v : v;   // the 27 end is read from the east, so its digits are turned around
    const seg = (k, x0, z0, x1, z1) => { if (!on.includes(k)) return; const a = cx + X(x0), b = cx + X(x1); const c = cz + X(z0), d = cz + X(z1); B.box(Math.min(a, b), 0.062, Math.min(c, d), Math.max(a, b), 0.074, Math.max(c, d), 'white', nc); };
    seg('a', h / 2 - t, -w / 2, h / 2, w / 2);
    seg('g', -t / 2, -w / 2, t / 2, w / 2);
    seg('d', -h / 2, -w / 2, -h / 2 + t, w / 2);
    seg('f', 0, -w / 2, h / 2, -w / 2 + t);
    seg('b', 0, w / 2 - t, h / 2, w / 2);
    seg('e', -h / 2, -w / 2, 0, -w / 2 + t);
    seg('c', -h / 2, w / 2 - t, 0, w / 2);
  };
  digit(0, A.runway.x0 + 16, A.runway.cz - 3.2, false); digit(9, A.runway.x0 + 16, A.runway.cz + 3.2, false);
  digit(2, A.runway.x1 - 16, A.runway.cz + 3.2, true); digit(7, A.runway.x1 - 16, A.runway.cz - 3.2, true);
  // Runway edge lights: white, raised just off the shoulder
  for (let x = A.runway.x0 + 2; x <= A.runway.x1 - 2; x += 20) for (const z of [A.runway.z0 - 1.6, A.runway.z1 + 1.6]) {
    B.box(x - 0.18, 0.03, z - 0.18, x + 0.18, 0.55, z + 0.18, 'white', nc);
  }

  // Taxiway linking apron to runway, with a holding-position line (two solid, two dashed yellow-white bars) before the runway
  B.box(712, -0.08, A.runway.z1, 728, 0.06, A.apron.z0, 'concrete', { tag: 'walk', cast: false });
  B.box(719.7, 0.062, A.runway.z1 + 0.5, 720.3, 0.074, A.apron.z0 - 0.5, 'white', nc);
  for (const dz of [2.2, 2.8]) B.box(712.5, 0.062, A.runway.z1 + dz, 727.5, 0.074, A.runway.z1 + dz + 0.25, 'white', nc);
  // Concrete flight apron, with a yellow-white taxilane centreline and parking lead-in lines
  B.box(A.apron.x0, -0.08, A.apron.z0, A.apron.x1, 0.06, A.apron.z1, 'concrete', { tag: 'walk', cast: false });
  B.box(A.apron.x0 + 2, 0.062, -481.2, A.apron.x1 - 2, 0.074, -480.8, 'white', nc);
  // Walkway from AF Academy north wall to apron
  B.box(768, -0.08, A.apron.z1, 778, 0.06, -432, 'pavers', { tag: 'walk', cast: false });

  // Army Aviation Helipad, joined to the apron by a short taxi lane
  const H = A.helipad;
  B.box(A.apron.x1, -0.08, -486, H.cx - H.r, 0.05, -478, 'concrete', { tag: 'walk', cast: false });
  B.box(H.cx - H.r, -0.08, H.cz - H.r, H.cx + H.r, 0.08, H.cz + H.r, 'concrete', { tag: 'walk', cast: false });
  // White "H" marking on helipad
  B.box(H.cx - 4.2, 0.082, H.cz - 4.5, H.cx - 3.2, 0.095, H.cz + 4.5, 'white', nc);
  B.box(H.cx + 3.2, 0.082, H.cz - 4.5, H.cx + 4.2, 0.095, H.cz + 4.5, 'white', nc);
  B.box(H.cx - 3.5, 0.082, H.cz - 0.5, H.cx + 3.5, 0.095, H.cz + 0.5, 'white', nc);

  // ---- buildings. Doors are recorded in out.airfield.doors for interiors.
  const doors = [];
  // Hangar: open on one face. side 'e' = door on +x face, 'w' = door on -x face. Walls are real (collide).
  const hangar = (name, x0, z0, x1, z1, h, side, doorW) => {
    const t = 0.4, cz = (z0 + z1) / 2;
    B.box(x0, -0.05, z0, x1, 0.04, z1, 'concrete', { tag: 'floor', cast: false });
    if (side === 'e') B.box(x0, 0, z0, x0 + t, h, z1, 'ashlar', { tag: 'wall' }); else B.box(x1 - t, 0, z0, x1, h, z1, 'ashlar', { tag: 'wall' });
    B.box(x0, 0, z0, x1, h, z0 + t, 'ashlar', { tag: 'wall' });
    B.box(x0, 0, z1 - t, x1, h, z1, 'ashlar', { tag: 'wall' });
    const fx0 = side === 'e' ? x1 - t : x0, fx1 = side === 'e' ? x1 : x0 + t;
    B.box(fx0, 0, z0, fx1, h, cz - doorW / 2, 'ashlar', { tag: 'wall' });
    B.box(fx0, 0, cz + doorW / 2, fx1, h, z1, 'ashlar', { tag: 'wall' });
    B.box(fx0, h - 1.6, cz - doorW / 2, fx1, h, cz + doorW / 2, 'ashlar', { tag: 'wall' });
    // sliding door leaves parked open either side of the opening, on the outer face
    const ox = side === 'e' ? 0.05 : -0.12;
    for (const s of [-1, 1]) {
      const a = cz + s * (doorW / 2), b = cz + s * (doorW / 2 + Math.min(3, (z1 - z0) / 2 - doorW / 2 - 0.4));
      B.box(fx0 + ox, 0.05, Math.min(a, b), fx1 + ox + 0.07, h - 1.7, Math.max(a, b), 'iron', nc);
    }
    B.box(x0 - 0.4, h, z0 - 0.4, x1 + 0.4, h + 0.5, z1 + 0.4, 'roofSlate', ncc);
    // clerestory band on the long walls
    B.box(x0 + 1, h - 1.3, z0 - 0.04, x1 - 1, h - 0.4, z0, 'window', nc);
    B.box(x0 + 1, h - 1.3, z1, x1 - 1, h - 0.4, z1 + 0.04, 'window', nc);
    const dx = side === 'e' ? x1 : x0;
    doors.push({ name, x: dx, z: cz, width: doorW, height: h - 1.6, facing: side === 'e' ? '+x' : '-x', face: side });
  };
  // west of the apron: FVII7 hangar, door facing east onto the apron
  hangar('HANGAR 1 · FVII7', 622, -500, 647, -476, 8.5, 'e', 16);
  // east of the helipad: Wraith hangar (28 m span) and the helicopter hangar, doors facing west
  hangar('HANGAR 2 · V-9 WRAITH', 850, -517, 878, -479, 9.5, 'w', 32);
  hangar('HANGAR 3 · ARH-66', 850, -473, 878, -454, 7.5, 'w', 14);

  // Control tower, south-west corner: shaft, glazed cab, roof and a red beacon
  {
    const tx = 634, tz = -457;
    B.box(tx - 3, 0, tz - 3, tx + 3, 16, tz + 3, 'concrete', { tag: 'wall' });
    B.box(tx - 4.2, 16, tz - 4.2, tx + 4.2, 19.2, tz + 4.2, 'window', { tag: 'wall' });
    B.box(tx - 4.6, 19.2, tz - 4.6, tx + 4.6, 19.8, tz + 4.6, 'roofSlate', ncc);
    B.box(tx - 0.3, 19.8, tz - 0.3, tx + 0.3, 21.2, tz + 0.3, 'iron', nc);
    B.box(tx - 3.02, 0.5, tz - 1.0, tx - 2.98, 3.4, tz + 1.0, 'iron', nc);   // door on the west face, visual
    doors.push({ name: 'Control tower', x: tx - 3, z: tz, width: 2.0, height: 3.0, facing: '-x', face: 'w' });
  }
  // Operations and briefing building, south of the apron, door on the north face toward the apron
  {
    const x0 = 652, x1 = 676, z0 = -458.5, z1 = -453, cx = (x0 + x1) / 2;
    B.box(x0, 0, z0, x1, 4.6, z1, 'brick', { tag: 'wall' });
    B.box(x0 - 0.3, 4.6, z0 - 0.3, x1 + 0.3, 5.0, z1 + 0.3, 'roofSlate', ncc);
    B.box(cx - 1.1, 0, z0 - 0.05, cx + 1.1, 2.8, z0, 'iron', nc);
    for (const x of [cx - 7, cx - 4, cx + 4, cx + 7]) B.box(x - 1.1, 1.2, z0 - 0.04, x + 1.1, 3.0, z0, 'window', nc);
    for (const x of [cx - 6, cx, cx + 6]) B.box(x - 1.1, 1.2, z1, x + 1.1, 3.0, z1 + 0.04, 'window', nc);
    B.box(cx - 2.2, 2.9, z0 - 1.6, cx + 2.2, 3.05, z0, 'concrete', nc);
    doors.push({ name: 'Operations and briefing', x: cx, z: z0, width: 2.2, height: 2.8, facing: '-z', face: 'n' });
  }
  // Fuel farm, south-east: bund wall, three horizontal tanks on saddles, pipe rack
  {
    const x0 = 792, x1 = 814, z0 = -458.6, z1 = -453;
    B.box(x0, 0, z0, x1, 0.9, z0 + 0.3, 'concrete', { tag: 'wall' });
    B.box(x0, 0, z1 - 0.3, x1, 0.9, z1, 'concrete', { tag: 'wall' });
    B.box(x0, 0, z0, x0 + 0.3, 0.9, z1, 'concrete', { tag: 'wall' });
    B.box(x1 - 0.3, 0, z0, x1, 0.9, z1, 'concrete', { tag: 'wall' });
    for (const x of [796, 803, 810]) {
      const g = new THREE.CylinderGeometry(1.5, 1.5, 4.2, 14); g.rotateX(Math.PI / 2); g.translate(x, 2.0, (z0 + z1) / 2);
      B.addGeo(g, 'white', true);
      for (const dz of [-1.4, 1.4]) B.box(x - 1.2, 0, (z0 + z1) / 2 + dz - 0.2, x + 1.2, 0.8, (z0 + z1) / 2 + dz + 0.2, 'concrete', nc);
    }
    B.phys.addBox(x0, 0, z0, x1, 3.5, z1, 'wall');
  }

  // Perimeter fence: posts and two rails, with a gate where the walkway from the Academy comes in
  {
    const fx0 = A.x0 + 0.6, fx1 = A.x1 - 0.6, fz0 = A.z0 + 0.6, fz1 = A.z1 - 0.6;
    const railX = (x0, x1, z) => { B.box(x0, 2.2, z - 0.05, x1, 2.35, z + 0.05, 'iron', nc); B.box(x0, 1.1, z - 0.05, x1, 1.22, z + 0.05, 'iron', nc); B.phys.addBox(x0, 0, z - 0.1, x1, 2.4, z + 0.1, 'fence'); };
    const railZ = (z0, z1, x) => { B.box(x - 0.05, 2.2, z0, x + 0.05, 2.35, z1, 'iron', nc); B.box(x - 0.05, 1.1, z0, x + 0.05, 1.22, z1, 'iron', nc); B.phys.addBox(x - 0.1, 0, z0, x + 0.1, 2.4, z1, 'fence'); };
    railX(fx0, fx1, fz0); railX(fx0, 766.5, fz1); railX(779.5, fx1, fz1);
    railZ(fz0, fz1, fx0); railZ(fz0, fz1, fx1);
    for (let x = fx0; x <= fx1; x += 6) { B.box(x - 0.08, 0, fz0 - 0.08, x + 0.08, 2.5, fz0 + 0.08, 'iron', nc); if (x < 766.5 || x > 779.5) B.box(x - 0.08, 0, fz1 - 0.08, x + 0.08, 2.5, fz1 + 0.08, 'iron', nc); }
    for (let z = fz0; z <= fz1; z += 6) for (const x of [fx0, fx1]) B.box(x - 0.08, 0, z - 0.08, x + 0.08, 2.5, z + 0.08, 'iron', nc);
    for (const x of [766.5, 779.5]) B.box(x - 0.3, 0, fz1 - 0.3, x + 0.3, 3.4, fz1 + 0.3, 'concrete', { tag: 'wall' });
    B.box(766.2, 3.4, fz1 - 0.35, 779.8, 3.8, fz1 + 0.35, 'concrete', nc);
  }

  // Parked aircraft, inside their hangars, noses toward the hangar doors
  try {
    const fvii7 = createFVII7Mesh({ seed: 101, parked: true });
    fvii7.root.position.set(634, 1.35, -488);
    fvii7.root.rotation.y = Math.PI * 0.5;
    fvii7.parts.burner.visible = false;
    fvii7.root.userData.zone = 'out';
    B.extra.push(fvii7.root);

    const wraith = createWraithMesh({ seed: 102, parked: true });
    wraith.root.position.set(864, 1.25, -498);
    wraith.root.rotation.y = -Math.PI * 0.5;
    wraith.root.userData.zone = 'out';
    B.extra.push(wraith.root);

    const phantom = createPhantomHeloMesh({ seed: 103, parked: true });
    phantom.root.position.set(864, 1.1, -463.5);
    phantom.root.rotation.y = -Math.PI * 0.5;
    phantom.root.userData.zone = 'out';
    B.extra.push(phantom.root);
  } catch (e) { console.warn('airfield parked aircraft', e); }

  // Signboards
  airfieldSign(B, 'REPUBLIC AIRFIELD · RUNWAY 09/27', 9.0, 0.9, 773, 2.6, -456, 0);

  // Boarding spots, just outside each hangar door
  B.spot({ x: 651, y: 1.0, z: -488, kind: 'airfield', key: 'airfield:fvii7', room: 'af:airfield', label: 'Board FVII7 Sovereign Multirole Fighter', aircraft: 'fvii7', r: 4.5 });
  B.spot({ x: 846, y: 1.0, z: -498, kind: 'airfield', key: 'airfield:wraith', room: 'af:airfield', label: 'Board V-9 Wraith Stealth Bomber', aircraft: 'wraith', r: 4.5 });
  B.spot({ x: 846, y: 1.0, z: -463.5, kind: 'airfield', key: 'airfield:phantom', room: 'af:airfield', label: 'Board ARH-66 Phantom Stealth Helicopter', aircraft: 'phantom', r: 4.5 });

  B.room('af:airfield', 'Republic Airfield', 'Runway 09/27, flight apron & helipad', A.x0, A.z0, A.x1, A.z1, -1, 60, { indoor: false, reverb: 0.08, surface: 'concrete', pri: 1 });
  out.airfield = { ...A, doors };
}

// ---- Naval Combat Boarding Bollard at Esopus Wharf (clear of all existing spots/buildings) ----
export function buildNavalCombatDock(B, out) {
  // Esopus wharf deck is x 1066..1086, z -14..14; place boarding spot cleanly at x 1072, z 11.5
  B.spot({ x: 1072, y: 1.0, z: 11.5, kind: 'navalcombat', key: 'navalcombat:sovereign', room: 'out', label: 'Take command of RNS Sovereign (DDG-07) — Naval Combat', r: 3.6 });
  out.navalCombatDock = { x: 1072, z: 11.5 };
}
