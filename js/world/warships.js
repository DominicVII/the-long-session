// Procedural Warships (RNS Sovereign DDG-07 Destroyer, Enemy Frigate, Corvette, Cruiser)
// with internal 2-tier THREE.LOD, real human crews via js/actors/rig.js, cheap Gerstner-lite ocean shader,
// and pooled InstancedMesh V-wake foam ribbons (2 draw calls total for water + all wakes).
import * as THREE from 'three';
import { buildCharacter } from '../actors/rig.js';
import { whenMilitaryModel, instantiateMilitaryModel, militarySurfaceY } from './military_models.js';

export const SHIP_SPECS = {
  destroyer: {
    id: 'destroyer',
    name: 'RNS Sovereign (DDG-07)',
    className: 'Guided-Missile Destroyer',
    length: 52,
    beam: 8.6,
    maxSpeed: 24,      // m/s (~46 kts game-scale)
    accel: 4.2,
    turnRate: 0.42,    // rad/s at standard speed
    hullMax: 1000,
    gunRange: 720,
    gunDamage: 85,
    gunCooldown: 1.35,
    missileDamage: 240,
    missileCooldown: 6.0,
    missileAmmo: 16,
    torpDamage: 340,
    torpCooldown: 9.0,
    torpAmmo: 8,
  },
  frigate: {
    id: 'frigate',
    name: 'Hostile Frigate (FFG)',
    className: 'Frigate',
    length: 44,
    beam: 7.4,
    maxSpeed: 22,
    accel: 3.8,
    turnRate: 0.48,
    hullMax: 680,
    gunRange: 640,
    gunDamage: 55,
    gunCooldown: 2.2,
    missileDamage: 160,
    missileCooldown: 11.0,
    missileAmmo: 8,
    torpDamage: 0,
    torpCooldown: 99,
    torpAmmo: 0,
  },
  corvette: {
    id: 'corvette',
    name: 'Fast Attack Corvette (FAC)',
    className: 'Corvette',
    length: 30,
    beam: 5.8,
    maxSpeed: 29,
    accel: 5.6,
    turnRate: 0.72,
    hullMax: 380,
    gunRange: 480,
    gunDamage: 34,
    gunCooldown: 1.6,
    missileDamage: 130,
    missileCooldown: 13.0,
    missileAmmo: 4,
    torpDamage: 240,
    torpCooldown: 14.0,
    torpAmmo: 4,
  },
  cruiser: {
    id: 'cruiser',
    name: 'Heavy Cruiser (CG)',
    className: 'Cruiser',
    length: 62,
    beam: 10.2,
    maxSpeed: 19,
    accel: 3.0,
    turnRate: 0.31,
    hullMax: 1350,
    gunRange: 780,
    gunDamage: 95,
    gunCooldown: 2.4,
    missileDamage: 210,
    missileCooldown: 10.0,
    missileAmmo: 12,
    torpDamage: 0,
    torpCooldown: 99,
    torpAmmo: 0,
  },
};

// ---- Human Ship Crew Figures via existing js/actors/rig.js ----
function createDeckCrew(look, opts = {}) {
  const group = new THREE.Group();
  let rig = null;
  try {
    const baseLook = Array.isArray(look) ? look.slice() : [0xc8a07a, 0x111a33, 0xf2f0e8, 0x2c2018, 1.78, 1.0, 0, 1, 0, 0x3b2e20];
    // Navy Officer Whites (1) for captain, Navy Dress Blues (2) for friendly crew, dark slate for enemy crew
    if (!opts.keepLook) {
      baseLook[29] = opts.enemy ? 0 : (opts.captain ? 1 : 2);
      if (opts.enemy) { baseLook[1] = 0x3a2424; baseLook[2] = 0x201818; }
    }
    rig = buildCharacter(baseLook, { seed: opts.seed || 51, detail: 0, real: true });
    group.add(rig.mesh);
    const b = rig.bones;
    if (opts.role === 'helm' && b.upperArmL && b.upperArmR) {
      b.upperArmL.rotation.x = -0.75; b.foreArmL.rotation.x = -0.45;
      b.upperArmR.rotation.x = -0.75; b.foreArmR.rotation.x = -0.45;
    } else if (opts.role === 'lookout' && b.upperArmR) {
      b.upperArmR.rotation.x = -1.25; b.foreArmR.rotation.x = -0.85;
    }
  } catch {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.65, 0.3), new THREE.MeshStandardMaterial({ color: opts.enemy ? 0x4a2828 : 0x182544 }));
    body.position.y = 0.82;
    group.add(body);
  }
  const phase = (opts.seed || 1) * 1.37;
  function update(t, rudder = 0) {
    if (!rig || !rig.bones) return;
    const b = rig.bones;
    if (b.head) {
      b.head.rotation.y = Math.sin(t * 0.55 + phase) * 0.38;
      b.head.rotation.x = Math.sin(t * 0.31 + phase) * 0.06;
    }
    if (b.spine) b.spine.rotation.z = Math.sin(t * 1.2 + phase) * 0.03;
    if (opts.role === 'helm' && b.upperArmL && b.upperArmR) {
      b.upperArmL.rotation.z = 0.1 + rudder * 0.25;
      b.upperArmR.rotation.z = -0.1 + rudder * 0.25;
    }
  }
  return { group, rig, update };
}

function createProceduralWarshipMesh(shipType = 'destroyer', opts = {}) {
  const spec = SHIP_SPECS[shipType] || SHIP_SPECS.destroyer;
  const enemy = !!opts.enemy;
  const L = spec.length, B = spec.beam;

  const hullMat = new THREE.MeshStandardMaterial({ color: enemy ? 0x524242 : 0x5a6470, roughness: 0.62, metalness: 0.28 });
  const deckMat = new THREE.MeshStandardMaterial({ color: enemy ? 0x3b3030 : 0x363d45, roughness: 0.78, metalness: 0.15 });
  const waterMat = new THREE.MeshStandardMaterial({ color: enemy ? 0x6e2020 : 0x7a2420, roughness: 0.7, metalness: 0.1 });
  const superMat = new THREE.MeshStandardMaterial({ color: enemy ? 0x635050 : 0x6c7682, roughness: 0.55, metalness: 0.25 });
  const radarMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.4, metalness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: enemy ? 0xaa2b2b : 0x265496, roughness: 0.45, metalness: 0.3 });

  const lod = new THREE.LOD();
  const hi = new THREE.Group();
  const lo = new THREE.Group();

  // Flared stealth hull (main + red boot-topping + tapered bow)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(B * 0.92, 2.1, L * 0.76), waterMat);
  lowerHull.position.set(0, -0.35, -L * 0.04);
  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(B, 3.2, L * 0.78), hullMat);
  mainHull.position.set(0, 1.8, -L * 0.04);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(B * 0.62, L * 0.34, 4), hullMat);
  bow.rotation.x = Math.PI / 2; bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.0, 1.0, 0.72); bow.position.set(0, 1.85, L * 0.46);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(B * 0.96, 0.18, L * 0.76), deckMat);
  deck.position.set(0, 3.45, -L * 0.04);

  // Terraced stealth superstructure + bridge + phased-array panels
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(B * 0.68, 5.2, L * 0.28), superMat);
  bridge.position.set(0, 6.0, L * 0.05);
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(B * 0.62, 0.85, 2.2), radarMat);
  bridgeGlass.position.set(0, 7.65, L * 0.18);
  const aftSuper = new THREE.Mesh(new THREE.BoxGeometry(B * 0.6, 3.4, L * 0.22), superMat);
  aftSuper.position.set(0, 5.1, -L * 0.2);
  // Mast & rotating radar bar
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.52, 8.2, 6), superMat);
  mast.position.set(0, 12.2, L * 0.02);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 0.42), radarMat);
  radarBar.position.set(0, 14.8, L * 0.02);
  // Funnel & VLS cell deck
  const funnel = new THREE.Mesh(new THREE.BoxGeometry(B * 0.36, 2.6, 4.0), accentMat);
  funnel.position.set(0, 8.6, -L * 0.08);
  const vls = new THREE.Mesh(new THREE.BoxGeometry(B * 0.52, 0.45, 5.2), radarMat);
  vls.position.set(0, 3.7, L * 0.22);

  // Rotating Forward 5-inch Deck Gun Turret
  const turret = new THREE.Group();
  turret.position.set(0, 3.85, L * 0.34);
  const tHousing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 2.6), superMat);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 5.4, 8), radarMat);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.25, 3.2);
  turret.add(tHousing, barrel);

  // Helideck marking aft
  const heliPad = new THREE.Mesh(new THREE.BoxGeometry(B * 0.72, 0.06, L * 0.16), deckMat);
  heliPad.position.set(0, 3.58, -L * 0.36);

  hi.add(lowerHull, mainHull, bow, deck, bridge, bridgeGlass, aftSuper, mast, radarBar, funnel, vls, turret, heliPad);

  // Visible Human Crew at Stations via rig.js (never faceless drones!)
  const crew = [];
  const cap = createDeckCrew(opts.captainLook, { captain: true, keepLook: !!opts.captainLook, enemy, role: 'captain', seed: (opts.seed || 60) });
  cap.group.position.set(B * 0.36, 8.62, L * 0.11); // Bridge wing
  const helm = createDeckCrew(null, { enemy, role: 'helm', seed: (opts.seed || 60) + 1 });
  helm.group.position.set(0, 8.62, L * 0.14);
  const gunCrew = createDeckCrew(null, { enemy, role: 'lookout', seed: (opts.seed || 60) + 2 });
  gunCrew.group.position.set(-B * 0.28, 3.55, L * 0.28);
  crew.push(cap, helm, gunCrew);
  hi.add(cap.group, helm.group, gunCrew.group);

  // Low-LOD warship silhouette (2 meshes)
  const loHull = new THREE.Mesh(new THREE.BoxGeometry(B, 3.5, L), hullMat); loHull.position.y = 1.6;
  const loSuper = new THREE.Mesh(new THREE.BoxGeometry(B * 0.65, 5.5, L * 0.45), superMat); loSuper.position.y = 5.5;
  lo.add(loHull, loSuper);

  lod.addLevel(hi, 0);
  lod.addLevel(lo, 320);

  return {
    root: lod,
    parts: { turret, barrel, radarBar, crew },
    update(t, st = {}) {
      radarBar.rotation.y = t * 1.9;
      turret.rotation.y = st.turretYaw || 0;
      barrel.rotation.x = Math.PI / 2 - (st.turretPitch || 0.08);
      for (let i = 0; i < crew.length; i++) crew[i].update(t, st.rudder || 0);
    },
  };
}

export function createWarshipMesh(shipType = 'destroyer', opts = {}) {
  const a = createProceduralWarshipMesh(shipType, opts);
  // Only the Republic's RNS Sovereign is replaced; hostile vessels retain their own silhouettes.
  if ((shipType in SHIP_SPECS ? shipType : 'destroyer') !== 'destroyer' || opts.enemy) return a;
  whenMilitaryModel('sovereign', (model) => {
    const hi = a.root.levels[0].object, lo = a.root.levels[1].object;
    const inst = instantiateMilitaryModel(model);
    const { turret, radarBar, crew } = a.parts;
    if (!model.crewStations) {
      model.crewStations = [[7, 10], [-7, -5], [0, 40]].map(([x, z]) => {
        const y = militarySurfaceY(model, x, z);
        return [x, y ?? 3.4, z];
      });
    }
    crew.forEach((c, i) => c.group.position.fromArray(model.crewStations[i]));
    const retained = [turret, radarBar, ...crew.map((c) => c.group)];
    // The imported ship includes its own forward gun and radar mast.
    turret.clear();
    radarBar.visible = false;
    for (const c of [...hi.children]) if (!retained.includes(c)) hi.remove(c);
    hi.add(inst.root);
    const spec = SHIP_SPECS.destroyer, size = model.meta.bbox.size;
    lo.scale.set(size[0] / spec.beam, 2.0, size[2] / spec.length);
    a.root.levels[1].distance = 480;
    a.root.userData.militaryModel = 'sovereign';
    a.root.userData.militaryLength = size[2];
    a.root.userData.militaryBeam = size[0];
  });
  return a;
}

// ---- Cheap GPU-friendly Gerstner-lite Custom Shader Ocean (1 draw call) ----
export function createCombatOcean(size = 4200, segs = 96) {
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
      uDeepCol: { value: new THREE.Color(0x0b253d) },
      uShallowCol: { value: new THREE.Color(0x1b5273) },
      uSkyCol: { value: new THREE.Color(0x88b4d8) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveH;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float t = uTime;
        float w1 = sin(wp.x * 0.032 + t * 1.25) * cos(wp.z * 0.024 + t * 0.92) * 0.72;
        float w2 = sin(wp.x * 0.075 - wp.z * 0.062 + t * 1.95) * 0.32;
        float w3 = cos(wp.z * 0.14 + wp.x * 0.09 - t * 2.4) * 0.14;
        float h = w1 + w2 + w3;
        wp.y += h;
        // Analytical slope approximation for cheap crisp normals
        float dx = 0.032 * cos(wp.x * 0.032 + t * 1.25) * cos(wp.z * 0.024 + t * 0.92) * 0.72
                 + 0.075 * cos(wp.x * 0.075 - wp.z * 0.062 + t * 1.95) * 0.32;
        float dz = -0.024 * sin(wp.x * 0.032 + t * 1.25) * sin(wp.z * 0.024 + t * 0.92) * 0.72
                 - 0.062 * cos(wp.x * 0.075 - wp.z * 0.062 + t * 1.95) * 0.32;
        vNormal = normalize(vec3(-dx, 1.0, -dz));
        vWorldPos = wp.xyz;
        vWaveH = h;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uDeepCol;
      uniform vec3 uShallowCol;
      uniform vec3 uSkyCol;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveH;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 base = mix(uDeepCol, uShallowCol, clamp(vWaveH * 0.45 + 0.45, 0.0, 1.0));
        vec3 col = mix(base, uSkyCol, fresnel * 0.58);
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        col += vec3(1.0, 0.96, 0.88) * spec * 0.75;
        // Subtle foam crest on wave peaks
        float foam = smoothstep(0.75, 1.15, vWaveH);
        col = mix(col, vec3(0.86, 0.93, 0.97), foam * 0.35);
        // Distance atmospheric fog blend
        float dist = length(cameraPosition - vWorldPos);
        float fog = smoothstep(700.0, 2100.0, dist);
        col = mix(col, uSkyCol * 0.92, fog);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(t) { mat.uniforms.uTime.value = t; },
    waveHeight(x, z, t) {
      return Math.sin(x * 0.032 + t * 1.25) * Math.cos(z * 0.024 + t * 0.92) * 0.72
           + Math.sin(x * 0.075 - z * 0.062 + t * 1.95) * 0.32;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ---- Pooled InstancedMesh Ship V-Wake Foam Ribbons (1 draw call for all ships) ----
export function createWakePool(scene, maxWakes = 320) {
  const geo = new THREE.PlaneGeometry(3.4, 5.2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xe2f2fb, transparent: true, opacity: 0.42, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, maxWakes);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const _obj = new THREE.Object3D();
  for (let i = 0; i < maxWakes; i++) mesh.setMatrixAt(i, _zero);
  scene.add(mesh);

  const pool = Array.from({ length: maxWakes }, () => ({ alive: false, x: 0, z: 0, yaw: 0, life: 0, maxLife: 4.5, width: 1 }));
  let cursor = 0;

  function emit(x, z, yaw, width = 1) {
    const w = pool[cursor];
    cursor = (cursor + 1) % maxWakes;
    w.alive = true; w.x = x; w.z = z; w.yaw = yaw; w.life = w.maxLife; w.width = width;
  }

  function update(dt) {
    let dirty = false;
    for (let i = 0; i < maxWakes; i++) {
      const w = pool[i];
      if (!w.alive) continue;
      dirty = true;
      w.life -= dt;
      if (w.life <= 0) { w.alive = false; mesh.setMatrixAt(i, _zero); continue; }
      const u = 1 - w.life / w.maxLife;
      const sx = w.width * (1 + u * 2.8);
      const sz = (1 - u * 0.45);
      _obj.position.set(w.x, 0.16, w.z);
      _obj.rotation.set(0, w.yaw, 0);
      _obj.scale.set(sx, 1, sz);
      _obj.updateMatrix();
      mesh.setMatrixAt(i, _obj.matrix);
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  }

  function dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); }
  return { emit, update, dispose };
}
