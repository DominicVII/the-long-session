// Next-Gen graphical realism: live time-of-day reflections and wet-street puddles, lamp shimmer on the water,
// low river mist, soft streetlamp halos, and ground-contact weathering. Everything is driven by uniforms that follow
// the unified world clock (through the sky) and the weather, so nothing is rebuilt per frame: the textures here are
// drawn once at boot and shared. Costs a few extra draw calls for the mist sheets and one instanced halo mesh.
import * as THREE from 'three';
import { clamp, lerp } from '../util.js';
// (kept free of imports from materials.js and city.js so the material library can import this module without a cycle)
const CANAL = { x0: 196, x1: 212, water: -1.7 }, ESOPUS = { river0: 1080, river1: 1112 };

const MAXL = 6;
export const realism = {
  uHor: { value: new THREE.Color(0xaec8de) }, uZen: { value: new THREE.Color(0x2f62b0) },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 0.96, 0.9) },
  uSunUp: { value: 1 }, uNight: { value: 0 }, uCloud: { value: 0 }, uFlash: { value: 0 }, uIndoor: { value: 0 },
  uLampN: { value: 0 }, uLamps: { value: Array.from({ length: MAXL }, () => new THREE.Vector4()) },
};

// ---------- shader snippets shared by the ground and the water ----------
const COMMON = `
  uniform vec3 uRHor; uniform vec3 uRZen; uniform vec3 uRSunDir; uniform vec3 uRSunCol;
  uniform float uRSunUp; uniform float uRNight; uniform float uRCloud; uniform float uRFlash; uniform float uRIndoor;
  uniform int uRLampN; uniform vec4 uRLamps[${MAXL}];
  vec3 rSky(vec3 d){ vec3 c = mix(uRHor, uRZen, pow(clamp(d.y, 0.0, 1.0), 0.55));
    float sd = max(dot(d, uRSunDir), 0.0);
    c += uRSunCol * (pow(sd, 600.0) * 10.0 * (1.0 - uRCloud * 0.9) + pow(sd, 10.0) * 0.25) * uRSunUp * (1.0 - uRNight);
    return c + vec3(0.75, 0.8, 1.0) * uRFlash * 1.2; }
  // street lamps mirrored in a wet or watery surface: each lit lamp lays a warm streak toward the eye
  vec3 rLamps(vec3 P, vec3 N, vec3 V, float sharp){ vec3 acc = vec3(0.0);
    for (int i = 0; i < ${MAXL}; i++) { if (i >= uRLampN) break; vec3 L = uRLamps[i].xyz; float on = uRLamps[i].w;
      vec3 R = reflect(-V, N); vec3 toL = L - P; float dist = length(toL);
      float a = max(dot(R, toL / max(dist, 1e-3)), 0.0);
      float att = 1.0 / (1.0 + dist * dist * 0.035);
      acc += vec3(1.0, 0.74, 0.42) * pow(a, sharp) * att * on * 2.4; }
    return acc; }
`;

function bindCommon(sh) {
  sh.uniforms.uRHor = realism.uHor; sh.uniforms.uRZen = realism.uZen; sh.uniforms.uRSunDir = realism.uSunDir; sh.uniforms.uRSunCol = realism.uSunCol;
  sh.uniforms.uRSunUp = realism.uSunUp; sh.uniforms.uRNight = realism.uNight; sh.uniforms.uRCloud = realism.uCloud; sh.uniforms.uRFlash = realism.uFlash;
  sh.uniforms.uRIndoor = realism.uIndoor; sh.uniforms.uRLampN = realism.uLampN; sh.uniforms.uRLamps = realism.uLamps;
}

// 1. Wet streets: after '#include <roughnessmap_fragment>' the wet shader has pud (0..1, the puddle hollows) and
// wetK. Ground that faces up catches the sky of the hour, the sun's glint and, at night, the street lamps; the
// puddles hold it like glass, the damp stone around them more faintly.
export const WET_REFLECT = `
      if (uWet > 0.01 && uRIndoor < 0.5) {
        vec3 Ng = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        if (dot(normal, Ng) > 0.55) {
          vec3 Vg = normalize(vViewPosition);
          vec3 Rg = reflect(-Vg, normal);
          vec3 Rw = normalize((vec4(Rg, 0.0) * viewMatrix).xyz);
          float fres = 0.03 + 0.97 * pow(1.0 - clamp(dot(normal, Vg), 0.0, 1.0), 5.0);
          vec3 sky = rSky(Rw) * (0.55 + 0.45 * fres) * 0.62;
          sky += rLamps(vWPos, normalize(mix(vec3(0.0, 1.0, 0.0), Rw, 0.0)), normalize((vec4(Vg, 0.0) * viewMatrix).xyz), mix(60.0, 260.0, pud)) * uRNight;
          float hold = uWet * mix(0.22, 1.0, pud) * (1.0 - uRIndoor);
          reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, sky, clamp(hold * (0.35 + 0.65 * fres), 0.0, 0.92));
          reflectedLight.directSpecular += sky * hold * 0.15;
        }
      }`;
export const WET_COMMON = COMMON;
export { bindCommon as bindRealism };

// 2. Water: a Fresnel reflection of the sky of the hour on top of the environment, a sun/moon glitter path along the
// ripples, and warm lamp shimmer at night.
export const WATER_LIGHT = `
      if (uRIndoor < 0.5) {
        vec3 Vw = normalize(vViewPosition);
        vec3 Rwv = reflect(-Vw, normal);
        vec3 Rww = normalize((vec4(Rwv, 0.0) * viewMatrix).xyz);
        vec3 Nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
        vec3 Vww = normalize((vec4(Vw, 0.0) * viewMatrix).xyz);
        float fr = 0.02 + 0.98 * pow(1.0 - clamp(dot(normal, Vw), 0.0, 1.0), 5.0);
        vec3 sky = rSky(Rww);
        reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, sky * 0.85, clamp(fr * 0.9 + 0.08, 0.0, 0.95));
        // glitter: the sun by day, the moon by night, broken into sparkles by the ripples
        vec3 Ld = uRNight > 0.5 ? normalize(vec3(-uRSunDir.x, abs(uRSunDir.y) + 0.35, -uRSunDir.z)) : uRSunDir;
        vec3 H = normalize(Ld + Vww); float sp = pow(max(dot(Nw, H), 0.0), mix(420.0, 140.0, uRNight));
        vec3 gc = uRNight > 0.5 ? vec3(0.62, 0.72, 1.0) * 1.6 * (1.0 - uRCloud * 0.7) : uRSunCol * 7.0 * uRSunUp * (1.0 - uRCloud * 0.85);
        reflectedLight.directSpecular += gc * sp;
        reflectedLight.directSpecular += rLamps(vWPos, Nw, Vww, 180.0) * uRNight * (0.6 + 0.4 * fr) * 1.3;
      }`;

// 5. Ground-contact weathering: walls carry damp and moss up from the pavement and a band of soot and splash dirt at
// their foot; flat ground (streets, pavements, kerbs) gets broad wear and darker, dirtier edges.
export const WEATHER_SURFACE = (ground) => `
      {
        float upN = abs(normalize(vWN).y);
        float wall = 1.0 - smoothstep(0.35, 0.7, upN);
        float gy = vWPos.y;
        float dampN = wn(vWPos.xz * 0.55 + vec2(gy * 0.7, gy * 1.3));
        float mossN = wn(vWPos.xz * 1.7 + 4.2) * 0.6 + wn(vWPos.xz * 4.3 + 1.1) * 0.4;
        // damp rises higher on the shaded, north-ish sides and where the noise says water lingers
        float side = 0.75 + 0.25 * wn(vWPos.xz * 0.07 + 8.0);
        float dampH = (0.55 + 0.75 * dampN) * side;
        float damp = wall * (1.0 - smoothstep(0.05, dampH + 0.35, gy)) * smoothstep(-0.6, 0.0, gy);
        float moss = damp * smoothstep(0.48, 0.72, mossN) * (1.0 - smoothstep(0.0, 0.55 + 0.4 * mossN, gy));
        float soot = wall * (1.0 - smoothstep(0.0, 0.28 + 0.18 * dampN, gy)) * smoothstep(-0.6, 0.0, gy);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.70, 0.73, 0.66), damp * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.78, 0.48) + vec3(0.01, 0.025, 0.005), moss * 0.6);
        diffuseColor.rgb *= mix(1.0, 0.74, soot * 0.6);
        roughnessFactor = mix(roughnessFactor, min(roughnessFactor + 0.08, 1.0), damp * 0.5);
        ${ground ? `float flat_ = smoothstep(0.7, 0.92, upN);
        float wear = wn(vWPos.xz * 0.23 + 2.3) * 0.6 + wn(vWPos.xz * 0.9 + 5.5) * 0.4;
        float dirt = wn(vWPos.xz * 0.12 + 11.0);
        diffuseColor.rgb *= mix(1.0, mix(0.86, 1.07, wear), flat_ * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.77, 0.70), flat_ * smoothstep(0.55, 0.85, dirt) * 0.45);
        roughnessFactor = clamp(roughnessFactor + flat_ * (wear - 0.5) * 0.18, 0.04, 1.0);` : ''}
      }`;

// ---------- 3a. low river mist ----------
function mistTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const img = x.createImageData(S, S), d = img.data;
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (u, v, P) => { const X = u * P, Y = v * P, i = Math.floor(X), j = Math.floor(Y); let fx = X - i, fy = Y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const w = (a, b) => h(((a % P) + P) % P, ((b % P) + P) % P);
    return lerp(lerp(w(i, j), w(i + 1, j), fx), lerp(w(i, j + 1), w(i + 1, j + 1), fx), fy); };
  for (let y = 0; y < S; y++) for (let x2 = 0; x2 < S; x2++) {
    const u = x2 / S, v = y / S;
    const n = vn(u, v, 4) * 0.5 + vn(u, v, 8) * 0.3 + vn(u, v, 16) * 0.2;
    // soft across the width, fading at the ends of the tile so the sheet repeats without a seam
    const across = Math.sin(Math.PI * v), along = Math.sin(Math.PI * u);
    const a = clamp((n - 0.32) * 2.2, 0, 1) * Math.pow(across, 1.4) * Math.pow(along, 0.35);
    const i = (y * S + x2) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function haloTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,236,200,1)'); g.addColorStop(0.18, 'rgba(255,214,150,0.55)'); g.addColorStop(0.45, 'rgba(255,196,120,0.16)'); g.addColorStop(1, 'rgba(255,180,100,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

export class Realism {
  constructor(scene, sky, lights, weather) {
    this.scene = scene; this.sky = sky; this.lights = lights; this.weather = weather;
    this.group = new THREE.Group(); this.group.name = 'realism'; scene.add(this.group);
    this.mistAmt = 0; this.lampOn = 0;
    // mist: two thin sheets over each waterway, drifting along the current at slightly different speeds
    const tex = this.mistTex = mistTexture();
    this.mistU = { uMap: { value: tex }, uTime: { value: 0 }, uAmt: { value: 0 }, uCol: { value: new THREE.Color(0.8, 0.84, 0.9) }, uFogColor: { value: new THREE.Color() }, uFogDensity: { value: 0 } };
    const mistMat = new THREE.ShaderMaterial({
      uniforms: this.mistU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; varying float vD; varying vec3 vW;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uTime, uAmt, uFogDensity; uniform vec3 uCol, uFogColor; varying vec2 vUv; varying float vD; varying vec3 vW;
        void main(){
          float a = texture2D(uMap, vUv * vec2(3.0, 1.0) + vec2(uTime * 0.006, uTime * 0.0015)).a;
          float b = texture2D(uMap, vUv * vec2(1.7, 1.3) - vec2(uTime * 0.0035, -uTime * 0.002)).a;
          float m = (a * 0.6 + b * 0.55);
          // thin out right at the eye and far away
          m *= smoothstep(1.5, 7.0, vD) * (1.0 - smoothstep(160.0, 320.0, vD));
          float f = 1.0 - exp(-uFogDensity * uFogDensity * vD * vD);
          vec3 col = mix(uCol, uFogColor, clamp(f, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(m * uAmt, 0.0, 0.6));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mistMat = mistMat; this.mist = [];
    const sheet = (x0, x1, z0, z1, y) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, mistMat); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.renderOrder = 4; m.frustumCulled = true; m.userData.zone = 'out';
      this.group.add(m); this.mist.push(m);
    };
    sheet(CANAL.x0 - 1.5, CANAL.x1 + 1.5, -300, 300, CANAL.water + 0.55);
    sheet(CANAL.x0 - 2.5, CANAL.x1 + 2.5, -300, 300, CANAL.water + 1.15);
    sheet(ESOPUS.river0 - 3, ESOPUS.river1 + 3, -420, 420, -0.8);
    sheet(ESOPUS.river0 - 5, ESOPUS.river1 + 5, -420, 420, -0.25);

    // halos: one instanced, camera-facing quad per street lamp head, additive, faded by distance and by daylight
    const lamps = (lights || []).filter((l) => l.room === 'street');
    this.haloU = { uOn: { value: 0 }, uFogDensity: { value: 0 } };
    const haloMat = new THREE.ShaderMaterial({
      uniforms: { ...this.haloU, uMap: { value: haloTexture() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uOn; varying vec2 vUv; varying float vD;
        void main(){ vUv = uv; vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float s = length(instanceMatrix[0].xyz); c.xy += position.xy * s; vD = -c.z;
          gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uOn, uFogDensity; varying vec2 vUv; varying float vD;
        void main(){ vec4 t = texture2D(uMap, vUv);
          float fade = smoothstep(1.2, 4.0, vD) * (1.0 - smoothstep(90.0, 170.0, vD));
          float f = exp(-uFogDensity * uFogDensity * vD * vD * 0.5);
          gl_FragColor = vec4(t.rgb * t.a * uOn * fade * (0.55 + 0.45 * (1.0 - f)) * 0.9, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const quad = new THREE.PlaneGeometry(1, 1);
    const halo = this.halo = new THREE.InstancedMesh(quad, haloMat, Math.max(1, lamps.length));
    const o = new THREE.Object3D();
    lamps.forEach((l, i) => { o.position.set(l.x, l.y + 0.15, l.z); o.scale.setScalar(3.4); o.updateMatrix(); halo.setMatrixAt(i, o.matrix); });
    halo.count = lamps.length; halo.frustumCulled = false; halo.renderOrder = 6; halo.userData.zone = 'out'; halo.visible = false;
    this.group.add(halo);
    this.lampList = lamps;
    this.stats = { lamps: lamps.length, mist: this.mist.length };
  }

  // called every frame after sky.update
  update(dt, sky, camPos, minute, outdoor) {
    const u = sky.uniforms, R = realism;
    R.uHor.value.copy(u.uHor.value); R.uZen.value.copy(u.uZen.value); R.uSunDir.value.copy(u.uSun.value); R.uSunCol.value.copy(u.uSunCol.value);
    const night = sky.night ?? 0, day = sky.dayLight ?? 1;
    R.uNight.value = night; R.uCloud.value = sky.w.cloud; R.uFlash.value = u.uFlash.value; R.uIndoor.value = outdoor ? 0 : 1;
    R.uSunUp.value = clamp(day + 0.15, 0, 1);
    this.weather.uNight.value = night;
    // the lit street lamps nearest the camera shimmer in wet streets and water
    const dusk = clamp(night * 1.4 + sky.w.rain * 0.5 - 0.2, 0, 1);
    const L = this.lampList, near = this._near || (this._near = []);
    near.length = 0;
    if (dusk > 0.01 && outdoor) for (const l of L) { const d2 = (l.x - camPos.x) ** 2 + (l.z - camPos.z) ** 2; if (d2 < 70 * 70) near.push([d2, l]); }
    near.sort((a, b) => a[0] - b[0]);
    const n = Math.min(MAXL, near.length);
    for (let i = 0; i < n; i++) { const l = near[i][1]; R.uLamps.value[i].set(l.x, l.y + 0.15, l.z, dusk); }
    R.uLampN.value = n;

    // halos: on from dusk, stronger in rain and fog (the damp air scatters the light)
    this.lampOn = dusk * (outdoor ? 1 : 0);
    this.haloU.uOn.value = this.lampOn * (0.75 + 0.35 * sky.w.rain + (sky.wKey === 'fog' ? 0.4 : 0));
    this.haloU.uFogDensity.value = this.scene.fog?.density ?? 0;
    this.halo.visible = this.lampOn > 0.02 && this.halo.count > 0;

    // mist: dawn and dusk, wet or foggy weather, cool hours; gone by full day in dry clear weather and indoors
    const h = minute / 60;
    const dawn = Math.exp(-((h - 6.6) ** 2) / 2.2), duskT = Math.exp(-((h - 19.6) ** 2) / 3.0);
    const wet = this.weather.uWet.value;
    const foggy = sky.wKey === 'fog' ? sky.w.cloud : 0;
    const want = clamp(Math.max(dawn, duskT) * 0.55 + wet * 0.35 + foggy * 0.9 + night * 0.12 + sky.w.rain * 0.2, 0, 1) * (outdoor ? 1 : 0);
    this.mistAmt += (want - this.mistAmt) * Math.min(1, dt * 0.8);
    this.mistU.uAmt.value = this.mistAmt * 0.62;
    this.mistU.uTime.value += dt;
    this.mistU.uCol.value.copy(R.uHor.value).lerp(new THREE.Color(0.9, 0.92, 0.95), 0.45).multiplyScalar(lerp(0.35, 1, day));
    if (this.scene.fog) { this.mistU.uFogColor.value.copy(this.scene.fog.color); this.mistU.uFogDensity.value = this.scene.fog.density; }
    for (const m of this.mist) m.visible = this.mistAmt > 0.02;
  }
}
