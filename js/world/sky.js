// Sky dome, sun/moon, time of day, weather (clouds, rain, lightning, wet surfaces, fog) and image-based lighting.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, smooth, damp, rng } from '../util.js';
import { weather } from './materials.js';
import { aaaUniforms } from '../render/aaa.js';

// Pre-allocated scratch colors/vectors so Sky.update allocates zero objects per frame.
const _cZenDay = new THREE.Color(0x285eb2), _cZenNight = new THREE.Color(0x04070e);
const _cHorDay = new THREE.Color(0xb4cde2), _cHorDusk = new THREE.Color(0xf29352), _cHorNight = new THREE.Color(0x090f1a);
const _cGreyDay = new THREE.Color(0x5e6770), _cGreyNight = new THREE.Color(0x0a0d12);
const _cSunDay = new THREE.Color(1.0, 0.965, 0.91), _cSunDusk = new THREE.Color(1.0, 0.54, 0.25);
const _cWhite = new THREE.Color(0xffffff), _cSnow = new THREE.Color(0.95, 0.96, 1.0);
const _zen = new THREE.Color(), _hor = new THREE.Color(), _grey = new THREE.Color(), _greyHi = new THREE.Color();
const _sunCol = new THREE.Color(), _fogCol = new THREE.Color(), _ld = new THREE.Vector3();

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position,0.0)).xyz); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`;
const SKY_FS = `
uniform vec3 uSun, uZen, uHor, uSunCol; uniform float uCloud, uTime, uNight, uFlash, uDark, uSkyTier;
varying vec3 vDir;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
float fbm3(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<3;i++){ s+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
float fbm2(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<2;i++){ s+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }

// Hillaire 2020-inspired analytic Rayleigh + Mie + Ozone physical atmosphere (High/Ultra)
vec3 physAtmosphere(vec3 d, vec3 sunDir) {
  float mu = clamp(dot(d, sunDir), -1.0, 1.0);
  float y = max(d.y, 0.0);
  float sunE = sunDir.y;

  // Optical airmass (Kasten-Young / Chapman approximation)
  float viewAir = 1.0 / (y + 0.14 * pow(max(y * 90.0 + 3.885, 0.1), -1.253));
  float sunAir  = 1.0 / (max(sunE, 0.015) + 0.14 * pow(max(max(sunE, 0.0) * 90.0 + 3.885, 0.1), -1.253));

  // Physical sea-level scattering/absorption ratios (Rayleigh, Mie, Ozone Chappuis band)
  vec3 betaR = vec3(5.8e-3, 13.5e-3, 33.1e-3);
  vec3 betaM = vec3(2.4e-3);
  vec3 betaO = vec3(0.65e-3, 1.88e-3, 0.085e-3);

  float odR = viewAir * 0.42;
  float odM = viewAir * (0.22 + uCloud * 0.55);
  float odO = viewAir * 0.34;

  vec3 transView = exp(-(betaR * odR + betaM * odM + betaO * odO) * 20.0);
  vec3 transSun  = exp(-(betaR * sunAir * 0.28 + betaM * sunAir * 0.18 + betaO * sunAir * 0.26) * 18.0);

  // Normalized Rayleigh & Henyey-Greenstein Mie phase functions
  float phaseR = 0.75 * (1.0 + mu * mu);
  float g = 0.76;
  float mDen = max(1.0 + g * g - 2.0 * g * mu, 0.012);
  float phaseM = (1.0 - g * g) / (4.0 * 3.14159265 * mDen * sqrt(mDen));

  // Physically scaled linear radiance (zenith ~0.25, horizon ~0.72 so PMREM IBL & Bloom stay balanced)
  vec3 denom = max(betaR + betaM + betaO, vec3(1e-5));
  vec3 inRayleigh = (betaR / denom) * phaseR * 0.62;
  vec3 inMie = (betaM / denom) * clamp(phaseM, 0.0, 2.2) * 0.32 * (1.0 - uCloud * 0.72);
  vec3 skyDay = (inRayleigh + inMie) * (1.0 - transView) * (transSun * 1.15 + vec3(0.08, 0.12, 0.20));
  // Subtle multiple-scattering horizon lift (prevents overly dark zenith/horizon seam)
  skyDay += vec3(0.14, 0.22, 0.36) * pow(1.0 - y, 3.2) * smoothstep(-0.05, 0.35, sunE) * 0.48;

  // Twilight ozone cobalt zenith + warm golden-hour horizon belt
  float dayFac = smoothstep(-0.14, 0.16, sunE);
  float twi = smoothstep(0.28, -0.02, sunE) * smoothstep(-0.18, 0.02, sunE);
  vec3 nightSky = mix(vec3(0.012, 0.019, 0.036), vec3(0.004, 0.007, 0.016), pow(y, 0.55));
  vec3 col = mix(nightSky, skyDay, dayFac);
  col += vec3(0.03, 0.06, 0.18) * twi * pow(y, 0.6) * 0.55;
  float omy = 1.0 - y; float omy2 = omy * omy;
  col += vec3(0.45, 0.18, 0.06) * twi * (omy2 * omy2) * (0.35 + 0.65 * max(mu, 0.0));

  // Overcast cloud-deck desaturation
  vec3 overcast = mix(uHor, uZen, pow(y, 0.7)) * 0.85;
  col = mix(col, overcast, uCloud * 0.65);

  // Physically attenuated solar disk & aureole
  float sd = max(mu, 0.0);
  float disk = smoothstep(0.99945, 0.99982, sd) * 9.0;
  float aureole = pow(sd, 64.0) * 0.28 + pow(sd, 10.0) * 0.06;
  col += max(transSun, uSunCol * 0.45) * (disk * (1.0 - uCloud * 0.94) + aureole * (1.0 - uCloud * 0.75)) * (1.0 - uNight);
  return col;
}

void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  float sd = max(dot(d, uSun), 0.0);
  vec3 col;

  if (uSkyTier > 0.5) {
    if (y >= 0.0) {
      col = physAtmosphere(d, uSun);
    } else {
      // Ground-albedo bounce hemisphere for 1-bounce PMREM outdoor GI
      vec3 horCol = physAtmosphere(normalize(vec3(d.x, 0.005, d.z)), uSun);
      float dayLit = smoothstep(-0.08, 0.25, uSun.y) * (1.0 - uCloud * 0.45);
      vec3 groundBounce = vec3(0.18, 0.21, 0.15) * (uSunCol * dayLit * 0.85 + uZen * 0.35);
      col = mix(horCol, groundBounce, smoothstep(0.0, -0.35, y));
    }
  } else {
    float t = pow(1.0 - max(y, 0.0), 2.6);
    col = mix(uZen, uHor, t);
    if (y < 0.0) col = mix(uHor, uHor*0.35, clamp(-y*4.0,0.0,1.0));
    col += uSunCol * (pow(sd, 900.0) * 18.0 * (1.0-uCloud*0.95) + pow(sd, 12.0) * 0.35 + pow(sd, 3.0)*0.08) * (1.0 - uNight);
  }

  // stars
  if (uNight > 0.01 && y > 0.0) { vec2 sp = d.xz / (y + 0.25) * 180.0; float s = step(0.9985, h(floor(sp))); col += vec3(s) * uNight * (1.0-uCloud) * 0.9 * smoothstep(0.0,0.3,y); }

  // clouds
  if (y > -0.02) {
    vec2 cp = d.xz / (y + 0.12) * 1.6 + vec2(uTime*0.012, uTime*0.004);
    // High uses 3-octave base + 2-octave self-shadow (5 total, matching baseline); Ultra adds full 5-octave + cirrus
    float c = (uSkyTier > 0.5 && uSkyTier < 1.5) ? fbm3(cp) : fbm(cp);
    float cov = mix(0.62, 0.18, uCloud);
    float m = smoothstep(cov, cov + 0.32, c) * smoothstep(-0.02, 0.18, y);
    float lit = clamp(uSun.y * 0.8 + 0.3, 0.0, 1.0);
    vec3 cc;
    if (uSkyTier > 0.5) {
      vec2 sunStep = uSun.xz / (max(uSun.y, 0.18) + 0.25) * 0.16;
      float cSun = uSkyTier > 1.5 ? fbm(cp + sunStep) : fbm2(cp + sunStep);
      float shadow = exp(-max(cSun - c, 0.0) * 4.5);
      float powder = 1.0 - exp(-max(c - cov, 0.0) * 5.0);
      vec3 darkBase = mix(uHor * 0.42, uZen * 0.48, 0.4) * mix(0.18, 0.9, lit);
      vec3 brightTop = mix(vec3(0.98, 0.97, 0.96), uSunCol, 0.35) * mix(0.28, 1.08, lit);
      cc = mix(darkBase, brightTop, clamp(shadow * (0.55 + 0.45 * powder), 0.0, 1.0));
      cc = mix(cc, cc * 0.42, uCloud * 0.68);
      float sd3 = sd * sd * sd;
      float sd12 = sd3 * sd3; sd12 = sd12 * sd12;
      cc += uSunCol * (sd12 * 0.65 + sd3 * 0.14) * (1.0 - uCloud * 0.7) * (1.0 - uNight);
      // High-altitude wispy cirrus layer (Ultra only)
      if (uSkyTier > 1.5) {
        float cirrus = fbm3(d.xz / (y + 0.22) * 3.4 + vec2(uTime*0.005, -uTime*0.002));
        float cm = smoothstep(0.58, 0.85, cirrus) * smoothstep(0.06, 0.35, y) * 0.28 * (1.0 - uCloud * 0.5);
        col = mix(col, mix(uHor, vec3(1.0, 0.98, 0.96) * lit, 0.7), cm);
      }
    } else {
      cc = mix(uHor * 0.55, vec3(1.0, 0.98, 0.95) * mix(0.35, 1.0, lit), smoothstep(cov, cov+0.6, c+0.25));
      cc = mix(cc, cc * 0.35, uCloud * 0.75);
      cc += uSunCol * pow(sd, 6.0) * 0.4 * (1.0 - uCloud);
    }
    col = mix(col, cc, m * mix(0.85, 1.0, uCloud));
    col = mix(col, uHor*0.6, uCloud*0.55*smoothstep(0.35,0.0,y));
  }
  col *= 1.0 - uDark;
  col += vec3(0.75,0.8,1.0) * uFlash * 1.6 * smoothstep(-0.1, 0.5, y);
  gl_FragColor = vec4(col, 1.0);
}`;

// Weather presets: cloud cover, rain, wind, fog density, light dimming.
export const WEATHER = {
  clear:  { cloud: 0.05, rain: 0, wind: 0.25, fog: 0.00006, dim: 0,    label: 'Clear' },
  cloudy: { cloud: 0.55, rain: 0, wind: 0.4,  fog: 0.00009, dim: 0.25, label: 'Cloudy' },
  rain:   { cloud: 0.85, rain: 0.55, wind: 0.6, fog: 0.00028, dim: 0.5, label: 'Rain' },
  storm:  { cloud: 1.0,  rain: 1.0, wind: 1.0,  fog: 0.0005, dim: 0.68, label: 'Storm' },
  snow:   { cloud: 0.92, rain: 0.7, wind: 0.45, fog: 0.0006,  dim: 0.55, label: 'Snow' },
  fog:    { cloud: 0.7,  rain: 0, wind: 0.1,  fog: 0.018, dim: 0.35, label: 'Fog' },
};

export class Sky {
  constructor(renderer, scene) {
    this.renderer = renderer; this.scene = scene;
    this.minute = 690; this.season = 'summer';
    this.w = { ...WEATHER.storm }; this.wTarget = 'storm'; this.wKey = 'storm';
    this.indoor = 0; this.flash = 0; this.nextBolt = 3; this.boltCb = null;
    this.windDir = new THREE.Vector2(0.8, 0.35).normalize();
    this.wind = 1; this.gust = 0;
    this.uniforms = {
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() }, uCloud: { value: 1 }, uTime: { value: 0 }, uNight: { value: 0 }, uFlash: { value: 0 }, uDark: { value: 0 }, uSkyTier: aaaUniforms.uSkyTier,
    };
    const geo = new THREE.SphereGeometry(1, 48, 24);
    this.dome = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: true }));
    this.dome.scale.setScalar(4000); this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    scene.add(this.dome);

    // lights
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0004; s.normalBias = 0.035;
    const cam = s.camera; cam.left = -70; cam.right = 70; cam.top = 70; cam.bottom = -70; cam.near = 1; cam.far = 400;
    scene.add(this.sun); scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbcd2ff, 0x5a4a3a, 0.6);
    scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0x8a96a3, 0.004);

    // environments
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envDome = new THREE.Mesh(geo, this.dome.material); this.envDome.scale.setScalar(100);
    this.envScene.add(this.envDome);
    const room = new RoomEnvironment(); room.traverse(o => { if (o.material && o.material.color) o.material.color.multiply(new THREE.Color(1.0, 0.93, 0.82)); });
    this.indoorEnv = this.pmrem.fromScene(room, 0.04).texture;
    this.outdoorEnv = null; this._envMinute = -999; this._envW = -1;
    this.scene.environment = this.indoorEnv;

    this.buildRain();
    this.sunDir = new THREE.Vector3();
    this.r = rng(541);
  }

  buildRain() {
    const COUNT = 7000;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(COUNT * 2 * 3), seed = new Float32Array(COUNT * 2);
    for (let i = 0; i < COUNT; i++) {
      const x = Math.random() * 50 - 25, y = Math.random() * 30, z = Math.random() * 50 - 25;
      pos.set([x, y, z, x, y, z], i * 6); seed[i * 2] = seed[i * 2 + 1] = Math.random();
    }
    const end = new Float32Array(COUNT * 2); for (let i = 0; i < COUNT; i++) { end[i * 2] = 0; end[i * 2 + 1] = 1; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.weatherUniforms = weather;
    this.rainU = { uSnow: { value: 0 }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2() }, uAmt: { value: 1 }, uCol: { value: new THREE.Color(0.7, 0.75, 0.82) } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
      vertexShader: `attribute float aSeed; attribute float aEnd; uniform float uTime, uAmt, uSnow; uniform vec3 uCam; uniform vec2 uWind; varying float vA;
        void main(){
          vec3 p = position;
          float fall = mix(9.0 + aSeed * 3.5, 1.1 + aSeed * 0.6, uSnow);
          vec3 vel = vec3(uWind.x, -fall, uWind.y);
          float y = mod(p.y - uTime * fall, 30.0);
          vec3 w = vec3(mod(p.x - uCam.x + uWind.x * uTime, 50.0) - 25.0, y - 8.0, mod(p.z - uCam.z + uWind.y * uTime, 50.0) - 25.0) + uCam;
          w += vel * aEnd * mix(0.042, 0.05, uSnow);
          w.x += sin(uTime * 1.3 + aSeed * 40.0) * 0.25 * uSnow;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          float d = -mv.z;
          float vis = smoothstep(0.8, 3.5, d) * (1.0 - smoothstep(16.0, 24.0, d));
          vA = step(aSeed, uAmt) * mix(aEnd, 1.0, uSnow) * mix(0.3, 0.85, uSnow) * vis;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(uCol, vA); }`,
    });
    this.rain = new THREE.LineSegments(geo, mat);
    this.rain.frustumCulled = false; this.rain.renderOrder = 5;
    this.scene.add(this.rain);
  }

  setWeather(key, instant = false) {
    if (!WEATHER[key]) return;
    this.wKey = key; this.wTarget = key;
    if (instant) Object.assign(this.w, WEATHER[key]);
  }

  // minute of day -> sun direction (summer: rise ~5:20, set ~20:50; +X east, +Z south)
  computeSun(minute) {
    const rise = this.season === 'winter' ? 7.6 * 60 : this.season === 'summer' ? 5.3 * 60 : 6.4 * 60;
    const set = this.season === 'winter' ? 16.7 * 60 : this.season === 'summer' ? 20.9 * 60 : 18.6 * 60;
    const maxE = this.season === 'winter' ? 0.42 : this.season === 'summer' ? 1.1 : 0.8;
    const k = (minute - rise) / (set - rise);
    const e = Math.sin(Math.PI * clamp(k, -0.25, 1.25)) * maxE;
    const a = Math.PI * clamp(k, -0.2, 1.2);
    this.sunDir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e) * 0.75 + 0.25).normalize();
    return this.sunDir;
  }

  update(dt, minute, focus, time, indoorTarget, camFwd = null) {
    this.minute = minute;
    this.indoor = damp(this.indoor, indoorTarget ? 1 : 0, 9, dt);
    // blend weather
    // JAP-95: the natural atmosphere drives continuous targets; presets remain for the debug hook only
    const T = this.atmo || WEATHER[this.wTarget] || WEATHER.cloudy;
    for (const k of ['cloud', 'rain', 'wind', 'fog', 'dim']) this.w[k] = damp(this.w[k], T[k], 0.08, dt);
    this.snowMix = damp(this.snowMix || 0, this.atmo ? (this.atmo.snow || 0) : (this.wKey === 'snow' ? 1 : 0), 0.2, dt);
    const W = this.w;
    this.gust = damp(this.gust, Math.max(0, Math.sin(time * 0.7) * Math.sin(time * 0.23 + 1) ) * W.wind, 2, dt);
    this.wind = W.wind * 0.7 + this.gust * 0.6;

    const sd = this.computeSun(minute);
    const elev = sd.y;
    const day = smooth(-0.08, 0.25, elev), dusk = smooth(0.35, 0.0, elev) * smooth(-0.15, 0.02, elev);
    const night = 1 - smooth(-0.18, 0.02, elev);
    const u = this.uniforms;
    u.uSun.value.copy(sd); u.uNight.value = night; u.uCloud.value = W.cloud; u.uTime.value = time;
    _zen.copy(_cZenDay).lerp(_cZenNight, night);
    _hor.copy(_cHorDay).lerp(_cHorDusk, dusk * 0.9).lerp(_cHorNight, night);
    _grey.copy(_cGreyDay).lerp(_cGreyNight, night);
    _greyHi.copy(_grey).multiplyScalar(1.22);
    _zen.lerp(_grey, W.cloud * 0.85); _hor.lerp(_greyHi, W.cloud * 0.78);
    u.uZen.value.copy(_zen); u.uHor.value.copy(_hor);
    _sunCol.copy(_cSunDay).lerp(_cSunDusk, dusk);
    u.uSunCol.value.copy(_sunCol);

    // lightning
    this.flash = Math.max(0, this.flash - dt * 3.5);
    if (this.atmo ? this.atmo.thunder : (W.rain > 0.8 && W.cloud > 0.9)) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.flash = 1; this.nextBolt = 6 + this.r() * 18;
        const dist = 0.4 + this.r() * 3.5; // km, for thunder delay
        this.boltCb && this.boltCb(dist);
      }
    }
    const fl = this.flash > 0 ? this.flash * (0.6 + 0.4 * Math.sin(time * 90)) : 0;
    u.uFlash.value = fl * (1 - this.indoor * 0.7);

    // sun / moon
    const moon = night > 0.5;
    const L = this.sun;
    if (!moon) {
      L.color.copy(_sunCol);
      L.intensity = (lerp(0, 3.25, day) * (1 - W.dim) + fl * 4) * (1 - this.indoor);
    } else {
      L.color.setRGB(0.52, 0.64, 0.92);
      L.intensity = (0.26 * (1 - W.cloud * 0.7) + fl * 4) * (1 - this.indoor);
    }
    const ld = moon ? _ld.set(-sd.x, Math.abs(sd.y) + 0.35, -sd.z).normalize() : sd;
    // Camera-forward frustum-fitted shadow center (extends forward shadow distance ~38% at 0 extra draws), texel-snapped
    const span = L.shadow.camera.right - L.shadow.camera.left, texel = span / L.shadow.mapSize.x;
    let cx = focus.x, cz = focus.z;
    if (camFwd) {
      const hLen = Math.hypot(camFwd.x, camFwd.z);
      if (hLen > 0.15) {
        const push = span * 0.19 * Math.min(1, hLen);
        cx += (camFwd.x / hLen) * push;
        cz += (camFwd.z / hLen) * push;
      }
    }
    const fx = Math.round(cx / texel) * texel, fz = Math.round(cz / texel) * texel;
    L.target.position.set(fx, focus.y, fz);
    L.position.set(fx + ld.x * 150, focus.y + Math.max(ld.y, 0.12) * 150, fz + ld.z * 150);
    L.target.updateMatrixWorld();

    this.hemi.color.copy(_zen).lerp(_cWhite, 0.32);
    this.hemi.groundColor.setRGB(0.34, 0.28, 0.22).multiplyScalar(lerp(0.14, 1, day));
    this.hemi.intensity = (lerp(0.09, 0.78, day) * (1 - W.dim * 0.35) + fl * 0.8) * (1 - this.indoor * 0.45);
    // the sun's shadow map is drawn at most once a frame (a second pass of the scene never redraws it), and every
    // other frame when nothing near moves fast; coming out of doors or a long move redraws it at once
    const sm = this.renderer.shadowMap; sm.autoUpdate = false;
    if (this.indoor < 0.98) {
      const jump = Math.hypot(fx - (this._shX ?? 1e9), fz - (this._shZ ?? 1e9)) > 12;
      this._shN = (this._shN || 0) + 1;
      if (this._shOff !== false || jump || this._shN >= (this.shadowEvery || 1)) { this._shN = 0; this._shX = fx; this._shZ = fz; sm.needsUpdate = true; }
      this._shOff = false;
    } else this._shOff = true;

    // fog (atmospheric perspective tint)
    _fogCol.copy(_hor).lerp(_grey, 0.26);
    this.scene.fog.color.copy(_fogCol);
    this.scene.fog.density = lerp(W.fog, 0.0025, this.indoor);
    u.uDark.value = 0;

    // rain
    this.rainU.uTime.value = time; this.rainU.uCam.value.copy(focus);
    this.rainU.uWind.value.set(this.windDir.x * this.wind * 3, this.windDir.y * this.wind * 3);
    this.rainU.uAmt.value = W.rain * (1 - this.indoor);
    this.rainU.uCol.value.setRGB(0.62, 0.68, 0.76).lerp(_cSnow, this.snowMix || 0).multiplyScalar(lerp(0.25, 1, day) + fl);
    if (this.rainU.uSnow) this.rainU.uSnow.value = this.snowMix || 0;
    this.rain.visible = W.rain * (1 - this.indoor) > 0.02;

    // wet surfaces dry slowly after rain
    const wetT = W.rain > 0.1 ? 1 : 0;
    weather.uWet.value = damp(weather.uWet.value, wetT, wetT ? 0.6 : 0.03, dt);
    weather.uTime.value = time; weather.uRain.value = W.rain; weather.uWind.value = this.wind;

    // environment map: outdoor sky captured when it changed enough; indoor uses the warm room
    const wq = Math.round(W.cloud * 10) + Math.round(night * 10) * 11;
    if (Math.abs(minute - this._envMinute) > 12 || wq !== this._envW) {
      this._envMinute = minute; this._envW = wq;
      this.envDome.material = this.dome.material;
      const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 1000);
      if (this.outdoorEnvRT) this.outdoorEnvRT.dispose();
      this.outdoorEnvRT = rt; this.outdoorEnv = rt.texture;
    }
    const wantIndoor = this.indoor > 0.5;
    this.scene.environment = wantIndoor ? this.indoorEnv : this.outdoorEnv;
    this.scene.environmentIntensity = wantIndoor ? lerp(0.35, 0.55, day) : lerp(0.08, 1.0, day) * (1 - W.dim * 0.4);
    this.scene.background = null;
    // Sync shared AAA aerial perspective uniforms (zero allocations)
    aaaUniforms.uSunDir.value.copy(sd);
    aaaUniforms.uSunCol.value.copy(_sunCol);
    aaaUniforms.uZen.value.copy(_zen);
    aaaUniforms.uHor.value.copy(_hor);
    aaaUniforms.uIndoor.value = this.indoor;
    aaaUniforms.uCloud.value = W.cloud;
    aaaUniforms.uNight.value = night;
    aaaUniforms.uFogDensity.value = this.scene.fog.density;

    this.dayLight = day; this.night = night;
    return fl;
  }

  applyQuality(q) {
    if (!q || !this.sun?.shadow) return;
    const s = this.sun.shadow;
    const sz = q.shadow || 2048;
    if (s.mapSize.x !== sz || s.mapSize.y !== sz) {
      s.mapSize.set(sz, sz);
      if (s.map) { s.map.dispose(); s.map = null; }
    }
    s.radius = q.pcss || 1.0;
    this.uniforms.uSkyTier.value = q.skyTier || 0;
    this._envMinute = -999; // refresh PMREM IBL when sky tier changes
    const span = q.shadowSpan || 72;
    const cam = s.camera;
    if (cam.right !== span) {
      cam.left = -span; cam.right = span; cam.top = span; cam.bottom = -span;
      cam.near = 1; cam.far = Math.max(260, span * 3.5);
      cam.updateProjectionMatrix();
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  get label() { return this.natLabel || WEATHER[this.wKey]?.label || ''; }
}
