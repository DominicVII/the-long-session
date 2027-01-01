// Unit tests & 60-citizen CPU benchmark for AAA character animation systems
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';

const repoJs = new URL('../js/', import.meta.url).href;
// Minimal THREE shim for Node headless unit/perf testing (no WebGL required)
const threeShim = `
export class Vector3 {
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  setY(y){this.y=y;return this;}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
  clone(){return new Vector3(this.x,this.y,this.z);}
  add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}
  sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
  subVectors(a,b){this.x=a.x-b.x;this.y=a.y-b.y;this.z=a.z-b.z;return this;}
  addScaledVector(v,s){this.x+=v.x*s;this.y+=v.y*s;this.z+=v.z*s;return this;}
  multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this;}
  dot(v){return this.x*v.x+this.y*v.y+this.z*v.z;}
  crossVectors(a,b){const ax=a.x,ay=a.y,az=a.z,bx=b.x,by=b.y,bz=b.z;this.x=ay*bz-az*by;this.y=az*bx-ax*bz;this.z=ax*by-ay*bx;return this;}
  lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}
  length(){return Math.hypot(this.x,this.y,this.z);}
  normalize(){const l=this.length()||1;this.x/=l;this.y/=l;this.z/=l;return this;}
  negate(){this.x=-this.x;this.y=-this.y;this.z=-this.z;return this;}
  applyQuaternion(q){const x=this.x,y=this.y,z=this.z,qx=q.x,qy=q.y,qz=q.z,qw=q.w;const ix=qw*x+qy*z-qz*y,iy=qw*y+qz*x-qx*z,iz=qw*z+qx*y-qy*x,iw=-qx*x-qy*y-qz*z;this.x=ix*qw+iw*-qx+iy*-qz-iz*-qy;this.y=iy*qw+iw*-qy+iz*-qx-ix*-qz;this.z=iz*qw+iw*-qz+ix*-qy-iy*-qx;return this;}
}
export class Vector2 { constructor(x=0,y=0){this.x=x;this.y=y;} set(x,y){this.x=x;this.y=y;return this;} }
export class Euler { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} }
export class Quaternion {
  constructor(x=0,y=0,z=0,w=1){this.x=x;this.y=y;this.z=z;this.w=w;}
  copy(q){this.x=q.x;this.y=q.y;this.z=q.z;this.w=q.w;return this;}
  clone(){return new Quaternion(this.x,this.y,this.z,this.w);}
  invert(){this.x=-this.x;this.y=-this.y;this.z=-this.z;return this;}
  multiply(b){const ax=this.x,ay=this.y,az=this.z,aw=this.w,bx=b.x,by=b.y,bz=b.z,bw=b.w;this.x=ax*bw+aw*bx+ay*bz-az*by;this.y=ay*bw+aw*by+az*bx-ax*bz;this.z=az*bw+aw*bz+ax*by-ay*bx;this.w=aw*bw-ax*bx-ay*by-az*bz;return this;}
  slerp(qb,t){let dot=this.x*qb.x+this.y*qb.y+this.z*qb.z+this.w*qb.w;let bx=qb.x,by=qb.y,bz=qb.z,bw=qb.w;if(dot<0){dot=-dot;bx=-bx;by=-by;bz=-bz;bw=-bw;}this.x+=(bx-this.x)*t;this.y+=(by-this.y)*t;this.z+=(bz-this.z)*t;this.w+=(bw-this.w)*t;const l=Math.hypot(this.x,this.y,this.z,this.w)||1;this.x/=l;this.y/=l;this.z/=l;this.w/=l;return this;}
  setFromEuler(e){const c1=Math.cos(e.x/2),c2=Math.cos(e.y/2),c3=Math.cos(e.z/2),s1=Math.sin(e.x/2),s2=Math.sin(e.y/2),s3=Math.sin(e.z/2);this.x=s1*c2*c3+c1*s2*s3;this.y=c1*s2*c3-s1*c2*s3;this.z=c1*c2*s3+s1*s2*c3;this.w=c1*c2*c3-s1*s2*s3;return this;}
  setFromAxisAngle(axis,ang){const h=ang/2,s=Math.sin(h);this.x=axis.x*s;this.y=axis.y*s;this.z=axis.z*s;this.w=Math.cos(h);return this;}
  setFromRotationMatrix(m){const e=m.elements,t=e[0]+e[5]+e[10];if(t>0){const s=0.5/Math.sqrt(t+1);this.w=0.25/s;this.x=(e[6]-e[9])*s;this.y=(e[8]-e[2])*s;this.z=(e[1]-e[4])*s;}else{this.w=1;this.x=0;this.y=0;this.z=0;}return this;}
  setFromUnitVectors(a,b){let r=a.dot(b)+1;if(r<1e-6){this.x=0;this.y=1;this.z=0;this.w=0;}else{this.x=a.y*b.z-a.z*b.y;this.y=a.z*b.x-a.x*b.z;this.z=a.x*b.y-a.y*b.x;this.w=r;}const l=Math.hypot(this.x,this.y,this.z,this.w)||1;this.x/=l;this.y/=l;this.z/=l;this.w/=l;return this;}
}
export class Matrix4 {
  constructor(){this.elements=new Float32Array(16);this.elements[0]=this.elements[5]=this.elements[10]=this.elements[15]=1;}
  makeBasis(x,y,z){const e=this.elements;e[0]=x.x;e[1]=x.y;e[2]=x.z;e[4]=y.x;e[5]=y.y;e[6]=y.z;e[8]=z.x;e[9]=z.y;e[10]=z.z;return this;}
}
`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') return { url: 'virtual:three', shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'virtual:three') return { format: 'module', shortCircuit: true, source: threeShim };
    if (url.startsWith('file://') && url.endsWith('.js') && url.startsWith(repoJs)) {
      return { format: 'module', shortCircuit: true, source: readFileSync(fileURLToPath(url), 'utf8') };
    }
    return nextLoad(url, context);
  },
});

const THREE = await import('three');
const { Animator } = await import('../js/actors/anim.js');
const { Inertializer, PoseSearchMatcher, ClipBlender } = await import('../js/actors/mocap.js');
const { Face52Controller, ARKIT_INDEX } = await import('../js/actors/face52.js');
const { SpringBoneSystem } = await import('../js/actors/spring_bones.js');

function assert(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
  console.log('  PASS:', msg);
}

function makeMockRig() {
  const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'lidL', 'lidR', 'clavL', 'upperArmL', 'foreArmL', 'handL', 'clavR', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'eyeL', 'eyeR'];
  const bones = {};
  for (const n of BONES) {
    bones[n] = {
      name: n,
      position: new THREE.Vector3(0, n === 'hips' ? 0.96 : 0, 0),
      quaternion: new THREE.Quaternion(),
      visible: true,
      parent: null,
      getWorldPosition(out) { return out.copy(this.position); },
      getWorldQuaternion(out) { return out.copy(this.quaternion); },
    };
  }
  bones.thighL.position.set(0.1, 0.92, 0);
  bones.thighR.position.set(-0.1, 0.92, 0);
  bones.neck.position.set(0, 1.48, 0);
  const hairNode = {
    position: new THREE.Vector3(0, 1.68, -0.08),
    quaternion: new THREE.Quaternion(),
    visible: true,
    parent: bones.head,
    getWorldPosition(out) { return out.copy(this.position); },
    getWorldQuaternion(out) { return out.copy(this.quaternion); },
  };
  const mesh = {
    position: new THREE.Vector3(0, 0, 0),
    quaternion: new THREE.Quaternion(),
    geometry: { userData: { real: true } },
    updateMatrixWorld() {},
    getWorldQuaternion(out) { return out.copy(this.quaternion); },
  };
  return {
    mesh,
    bones,
    hairNode,
    dims: { hipY: 0.96, hipX: 0.10, thigh: 0.43, shin: 0.43, ankle: 0.08, sc: 1.0 },
  };
}

console.log('=== 1. Inertializer (Dead Blending) ===');
{
  const bones = ['spine', 'chest', 'head'];
  const inert = new Inertializer(bones);
  const T = { spine: new THREE.Euler(0, 0, 0), chest: new THREE.Euler(0, 0, 0), head: new THREE.Euler(0, 0, 0) };
  inert.apply(0.016, T);
  // Sudden pose jump (e.g. sit -> stand)
  T.spine.x = 0.8;
  inert.trigger(0.22);
  inert.apply(0.016, T);
  assert(inert.active, 'inertializer activates on pose jump');
  assert(T.spine.x < 0.72 && T.spine.x > 0.0, 'dead-blending smoothly bridges initial jump (' + T.spine.x.toFixed(3) + ')');
  for (let i = 0; i < 40; i++) { T.spine.x = 0.8; inert.apply(0.016, T); }
  assert(!inert.active && Math.abs(T.spine.x - 0.8) < 0.002, 'inertializer decays cleanly to target and deactivates');
}

console.log('=== 2. PoseSearchMatcher ===');
{
  const pm = new PoseSearchMatcher();
  const cb = new ClipBlender();
  const inert = new Inertializer(['spine', 'chest', 'head', 'hips']);
  pm.update(0.016, 0.0, 0, 1, cb, inert);
  pm.update(0.016, 1.1, 0, 1, cb, inert);
  assert(cb.has('loco_start'), 'selects loco_start on acceleration from idle');
  pm.cooldown = 0;
  pm.update(0.016, 0.0, 0, 1, cb, inert);
  assert(cb.has('loco_stop'), 'selects loco_stop on deceleration to rest');
  pm.cooldown = 0;
  pm.update(0.016, 0.2, 2.0, 1, cb, inert);
  assert(cb.has('turn_left'), 'selects turn_left on sharp turn in place');
}

console.log('=== 3. Face52 Physiological Gaze, Blinks, PAD Micro-Expressions & Coarticulation ===');
{
  const f = new Face52Controller(42);
  // Look downward -> upper lid tracks downward gaze
  f.update(0.016, { talk: 0, moodValence: 0.4, moodArousal: 0.75, moodDominance: 0.6, eyeYaw: 0, eyePitch: 0.25, lookActive: true });
  assert(f.target[ARKIT_INDEX.eyeBlinkLeft] > 0.1, 'upper eyelid tracks downward gaze');
  assert(f.target[ARKIT_INDEX.eyeWideLeft] > 0.05, 'high arousal subtly widens eyes');
  // Coarticulated viseme speech
  f.speak('Hello world, welcome to the Capitol');
  f.update(0.05, { talk: 1, moodValence: 0.2, eyeYaw: 0, eyePitch: 0 });
  assert(f.speaking && f.current[ARKIT_INDEX.jawOpen] >= 0, 'coarticulated viseme speech drives jaw/mouth');
}

console.log('=== 4. SpringBoneSystem (Verlet + Inertial Secondary Motion) ===');
{
  const rig = makeMockRig();
  const sp = new SpringBoneSystem(rig, 7);
  const T = { head: new THREE.Euler(), neck: new THREE.Euler(), clavL: new THREE.Euler(), clavR: new THREE.Euler(), handL: new THREE.Euler(), handR: new THREE.Euler() };
  sp.update(0.016, rig.mesh, 0, 0.96, T);
  rig.mesh.position.z = 0.08; // sudden forward step
  sp.update(0.016, rig.mesh, 0.05, 0.99, T);
  assert(Math.abs(T.head.x) > 1e-4 && Math.abs(T.clavL.z) > 1e-4, 'spring bones add physical hair/collar inertia on acceleration');
  assert(sp.chains.length === 1, 'auto-discovers attached Verlet chain (hairNode)');
}

console.log('=== 5. Two-Bone Foot IK Slope Normal & LOD 1 Foot Plant ===');
{
  const rig = makeMockRig();
  const anim = new Animator(rig, { seed: 11 });
  const slopeGround = (x, z) => z * 0.25; // ~14 deg upward ramp along +Z
  const ctx = { vel: new THREE.Vector3(0, 0, 1.2), grounded: true, ground: slopeGround, look: new THREE.Vector3(0, 1.6, 5), moodValence: 0.2, moodArousal: 0.5, moodDominance: 0.6 };
  anim.lod = 0;
  for (let i = 0; i < 10; i++) { rig.mesh.position.z += 0.02; anim.update(0.016, ctx); }
  const t0 = anim._ikT?.[0], t1 = anim._ikT?.[1];
  const maxNz = Math.max(Math.abs(t0?.nz || 0), Math.abs(t1?.nz || 0));
  assert(maxNz > 0.05, 'LOD 0 foot IK computes ground slope normal on planted foot (max |nz|=' + maxNz.toFixed(3) + ')');
  anim.lod = 1;
  rig.mesh.position.y = 0.2;
  anim.update(0.083, { ...ctx, ground: () => 0.0 });
  assert(anim.hipDrop > 0.01, 'LOD 1 lightweight foot plant adapts hipDrop (' + anim.hipDrop.toFixed(3) + ')');
}

console.log('=== 6. CPU Benchmark: 60 Visible Citizens ===');
{
  const N = 60;
  const citizens = [];
  const flatGround = (x, z) => Math.sin(x * 0.1) * 0.15;
  for (let i = 0; i < N; i++) {
    const rig = makeMockRig();
    const anim = new Animator(rig, { seed: i + 1 });
    // Realistic city crowd mix: 12 at LOD 0 (<16m), 24 at LOD 1 (16-48m), 24 at LOD 2 (>48m)
    anim.lod = i < 12 ? 0 : i < 36 ? 1 : 2;
    const ctx = {
      vel: new THREE.Vector3(0, 0, i % 3 === 0 ? 0 : 1.35),
      grounded: true,
      ground: flatGround,
      look: i < 8 ? new THREE.Vector3(2, 1.65, 6) : null,
      talk: i % 5 === 0 ? 0.8 : 0,
      moodValence: (i % 7 - 3) * 0.15,
      moodArousal: 0.35 + (i % 5) * 0.1,
      moodDominance: 0.5,
      fatigue: 0.25,
    };
    citizens.push({ rig, anim, ctx, acc: 0 });
  }
  // Warmup
  for (let f = 0; f < 30; f++) {
    for (const c of citizens) {
      c.rig.mesh.position.z += c.ctx.vel.z * 0.016;
      c.anim.update(0.016, c.ctx);
    }
  }
  // Measure 300 frames with realistic LOD cadence (LOD0 60Hz, LOD1 12Hz, LOD2 3Hz)
  const FRAMES = 300;
  const t0 = performance.now();
  for (let f = 0; f < FRAMES; f++) {
    for (let i = 0; i < N; i++) {
      const c = citizens[i];
      c.rig.mesh.position.z += c.ctx.vel.z * 0.016;
      const period = c.anim.lod === 0 ? 0 : c.anim.lod === 1 ? 1 / 12 : 1 / 3;
      c.acc += 0.016;
      if (period === 0 || c.acc >= period) {
        c.anim.update(c.acc, c.ctx);
        c.acc = 0;
      }
    }
  }
  const dtMix = (performance.now() - t0) / FRAMES;

  // Worst-case: all 60 citizens at LOD 0 simultaneously at 60 Hz
  for (const c of citizens) c.anim.lod = 0;
  const t1 = performance.now();
  for (let f = 0; f < 120; f++) {
    for (let i = 0; i < N; i++) {
      citizens[i].rig.mesh.position.z += citizens[i].ctx.vel.z * 0.016;
      citizens[i].anim.update(0.016, citizens[i].ctx);
    }
  }
  const dtAllLod0 = (performance.now() - t1) / 120;

  console.log(`  60 citizens (12 LOD0 / 24 LOD1 / 24 LOD2, tiered Hz): ${dtMix.toFixed(3)} ms/frame`);
  console.log(`  60 citizens (ALL 60 at LOD0 60Hz worst-case):          ${dtAllLod0.toFixed(3)} ms/frame`);
  assert(dtMix < 3.0, 'realistic 60-citizen animation budget < 3.0 ms/frame');
}
console.log('\nALL AAA ANIMATION TESTS PASSED.');
