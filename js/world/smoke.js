// Chimney smoke: the hearths and the bakers' ovens below the town's chimneys, as thin grey plumes that lean with the wind.
// One small pool of soft points, spent on the chimneys nearest the camera; more of it at dawn and after dusk, less in rain.
import * as THREE from 'three';
import { CHIMNEYS } from './townkit.js';

const N = 220, LIFE = 7.5;
export function makeSmoke(scene) {
  const pos = new Float32Array(N * 3), age = new Float32Array(N).fill(LIFE + 1), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('age', new THREE.BufferAttribute(age, 1)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uLife: { value: LIFE }, uTint: { value: new THREE.Color(0xb9b6b0) }, uA: { value: 0.35 }, uScale: { value: 600 } },
    vertexShader: `attribute float age; attribute float seed; uniform float uLife; uniform float uScale; varying float vA; varying float vS;
      void main(){ float t = clamp(age / uLife, 0.0, 1.0); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.5 + 2.6 * t + seed * 0.6) * uScale / max(1.0, -mv.z); vA = (age > uLife ? 0.0 : smoothstep(0.0, 0.08, t) * (1.0 - t)); vS = seed; }`,
    fragmentShader: `uniform vec3 uTint; uniform float uA; varying float vA; varying float vS;
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = dot(p, p) * 4.0; float a = (1.0 - d) * vA * uA; a *= 0.75 + 0.25 * sin(vS * 40.0 + p.x * 9.0 + p.y * 7.0); if (a <= 0.003) discard; gl_FragColor = vec4(uTint * (0.9 + 0.2 * vS), a); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
  const vel = new Float32Array(N * 3); let next = 0, acc = 0, near = [], nearT = 0;
  return {
    update(dt, cam, sky, minute) {
      if (!CHIMNEYS.length) { pts.visible = false; return; }
      nearT -= dt;
      if (nearT <= 0) { nearT = 1; near = CHIMNEYS.map((c) => [c, (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2]).filter((a) => a[1] < 190 * 190).sort((a, b) => a[1] - b[1]).slice(0, 10).map((a) => a[0]); }
      pts.visible = near.length > 0 && !(sky.indoor > 0.5);
      if (!pts.visible) return;
      const h = minute / 60, busy = (h < 9 ? 1 : h < 17 ? 0.45 : 0.85) * (1 - 0.6 * (sky.w?.rain || 0));
      mat.uniforms.uA.value = 0.22 + 0.2 * busy; mat.uniforms.uTint.value.setScalar(0.5 + 0.28 * (sky.dayLight ?? 1));
      const wx = (sky.windDir?.x || 0.6) * (0.4 + (sky.wind || 0.3) * 2.2), wz = (sky.windDir?.z || 0.2) * (0.4 + (sky.wind || 0.3) * 2.2);
      acc += dt * near.length * 3.2 * busy;
      while (acc >= 1) { acc -= 1; const c = near[Math.floor(Math.random() * near.length)], i = next; next = (next + 1) % N;
        pos[i * 3] = c.x + (Math.random() - 0.5) * 0.25; pos[i * 3 + 1] = c.y; pos[i * 3 + 2] = c.z + (Math.random() - 0.5) * 0.25; age[i] = 0;
        vel[i * 3] = (Math.random() - 0.5) * 0.15; vel[i * 3 + 1] = 0.7 + Math.random() * 0.4; vel[i * 3 + 2] = (Math.random() - 0.5) * 0.15; }
      for (let i = 0; i < N; i++) { if (age[i] > LIFE) continue; age[i] += dt; const t = age[i] / LIFE;
        pos[i * 3] += (vel[i * 3] + wx * t) * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * (1 - t * 0.6) * dt; pos[i * 3 + 2] += (vel[i * 3 + 2] + wz * t) * dt; }
      g.attributes.position.needsUpdate = true; g.attributes.age.needsUpdate = true;
    },
  };
}

// The fountain's jet: water thrown up from the top of the column, falling back into the bowl in a loose crown.
export function makeSpray(scene, at) {
  if (!at) return { update() {} };
  const N = 260, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), age = new Float32Array(N).fill(9);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('age', new THREE.BufferAttribute(age, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uL: { value: 1.6 } },
    vertexShader: `attribute float age; uniform float uL; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 70.0 / max(1.0, -mv.z); vA = age < uL ? (1.0 - age / uL) * 0.55 + 0.2 : 0.0; }`,
    fragmentShader: `varying float vA; void main(){ vec2 p = gl_PointCoord - 0.5; float d = dot(p,p) * 4.0; float a = (1.0 - d) * vA; if (a <= 0.01) discard; gl_FragColor = vec4(0.86, 0.92, 0.97, a); }` });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  let next = 0, acc = 0;
  return {
    update(dt, cam) {
      const near = (cam.x - at.x) ** 2 + (cam.z - at.z) ** 2 < 140 * 140; pts.visible = near; if (!near) return;
      acc += dt * 150;
      while (acc >= 1) { acc -= 1; const i = next, a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.45; next = (next + 1) % N;
        pos[i * 3] = at.x; pos[i * 3 + 1] = at.y; pos[i * 3 + 2] = at.z; vel[i * 3] = Math.cos(a) * r; vel[i * 3 + 1] = 2.6 + Math.random() * 0.6; vel[i * 3 + 2] = Math.sin(a) * r; age[i] = 0; }
      for (let i = 0; i < N; i++) { if (age[i] > 1.6) continue; age[i] += dt; vel[i * 3 + 1] -= 9.8 * dt * 0.55;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; if (pos[i * 3 + 1] < at.y - 1.5) age[i] = 9; }
      g.attributes.position.needsUpdate = true; g.attributes.age.needsUpdate = true;
    },
  };
}
