// Regression test for citizens sitting down, rising and clearing their chairs.
// Runs the actual NPC methods from npc.js with a minimal cast.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
function load(file) {
  let code = readFileSync(new URL(file, root), 'utf8');
  const names = [...code.matchAll(/^export (?:function|const|class|let) (\w+)/gm)].map(m => m[1]);
  code = code.replace(/^export /gm, '');
  return vm.runInNewContext(code + '\n({' + names.join(',') + '})', { Math, console });
}
const helper = load('js/actors/seat_exit.js');
const util = load('js/util.js');
const src = readFileSync(new URL('js/actors/npc.js', root), 'utf8');
const start = src.indexOf('// where to stand before sitting down');
const end = src.indexOf('// ------------------------------------------------------------------ the House, seated');
assert(start >= 0 && end > start, 'NPC seating section exists');

class V {
  constructor(x=0,y=0,z=0){this.set(x,y,z);}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  copy(v){return this.set(v.x,v.y,v.z);}
  clone(){return new V(this.x,this.y,this.z);}
}
const context=vm.createContext({
  THREE:{Vector3:V,Vector2:V},...util,...helper,
  insideCapitol:()=>true,CORDONS:[],personalizeAttire:()=>null,console,Math
});
vm.runInContext(src.slice(start,end).replace(/^export /gm,'')+'\nthis.NPC=NPC;this.approach=approach;this.releaseSeat=releaseSeat;',context);
const {NPC,approach,releaseSeat}=context;

function setup(yaw=0){
  const seat={x:0,y:.46,z:0,yaw,kind:'chair',taken:null};
  const other={x:4,y:.46,z:0,yaw,kind:'chair',taken:'you'};
  const cast={list:[],B:{roomAt:()=>({key:'room'})},nav:{route:(a,b)=>[{...b}]},avoid:()=>({x:0,z:0,slow:1}),exitFor:()=>({x:8,y:0,z:8})};
  const n=new NPC(cast,{id:'a',name:'A',seed:3,look:Array(34).fill(0),x:0,y:0,z:0});
  cast.list.push(n);cast.C={minute:600,playerPos:new V(20,0,20),playerHead:new V(20,1.6,20)};
  n.placeAt({type:'seat',key:'seatA',seat});n.tick(.05,cast.C);
  return {n,seat,other,cast};
}
function run(n,seconds,cb){
  for(let i=0;i<Math.round(seconds/.05);i++){n.tick(.05,n.cast.C);cb?.();}
}
let count=0;
function test(name,fn){fn();count++;console.log('PASS:',name);}

test('seated citizen stays seated',()=>{
 const {n,seat}=setup();run(n,1);
 assert.equal(n.state,'sit');assert.equal(n.seat,seat);assert.equal(n.ctx.sit,1);assert.equal(Math.hypot(n.pos.x,n.pos.z),0);
});
test('schedules still determine when to rise and where to go',()=>{
 for(const yaw of [0,1.2,Math.PI]){
  const {n,seat}=setup(yaw);
  const dest={type:'spot',key:'next',x:3,y:0,z:3};
  n.setGoal(dest);n.tick(.05,n.cast.C);
  assert.equal(Math.hypot(n.pos.x,n.pos.z),0,'rises before stepping');
  let cleared=false, minFwd=Infinity;
  run(n,8,()=>{
   const dx=n.pos.x-seat.x, dz=n.pos.z-seat.z;
   const fwd=dx*Math.sin(yaw)+dz*Math.cos(yaw);
   if(n._seatExit) minFwd=Math.min(minFwd, fwd);
   if(n.goal===dest&&!n._seatExit&&Math.hypot(dx,dz)>=.52)cleared=true;
  });
  assert(cleared,'stepped clear of the chair first');
  assert(minFwd>=-0.05,'never passed backward through the chair back (minFwd='+minFwd.toFixed(2)+')');
  assert.equal(n.goal,dest);assert.equal(n.state,'idle');
  assert(Math.hypot(n.pos.x-3,n.pos.z-3)<.2);
 }
});
test('occupied destination does not leave citizen standing in old chair',()=>{
 const {n,other}=setup();
 n.setGoal({type:'seat',key:'taken',seat:other});run(n,2);
 assert.equal(n.state,'idle');assert(Math.hypot(n.pos.x,n.pos.z)>.55);
 assert.equal(other.taken,'you');
});
test('released and externally cleared seats are left',()=>{
 for(const mode of ['release','external']){
  const {n,seat,cast}=setup();
  if(mode==='release')releaseSeat(seat,cast);else{n.seat=null;seat.taken=null;n.state='idle';}
  run(n,2);assert.equal(n.state,'idle');assert(Math.hypot(n.pos.x,n.pos.z)>.55);
  assert.equal(n.goal.key,'seatA','recovery does not replace the scheduled goal');
 }
});
test('changing destination while rising keeps the exit and follows the new goal',()=>{
 const {n}=setup();
 n.setGoal({type:'spot',key:'one',x:3,y:0,z:0});run(n,.1);
 n.setGoal({type:'spot',key:'two',x:-3,y:0,z:2});
 assert(n._seatExit);
 run(n,8);assert.equal(n.goal.key,'two');assert(Math.hypot(n.pos.x+3,n.pos.z-2)<.2);
});
test('teleporting to another place does not pull citizen back',()=>{
 const {n,seat}=setup();
 n.placeAt({type:'spot',key:'away',x:10,y:0,z:10});run(n,1);
 assert.equal(n.pos.x,10);assert.equal(n.pos.z,10);
 n.seat=null;seat.taken=null;
 n.placeAt({type:'seat',key:'seatA',seat});run(n,.2);
 assert.equal(n.state,'sit');assert.equal(n.ctx.sit,1);
});
test('office staff spawned at a chair sit down or step out according to schedule',()=>{
 for(const sitting of [true,false]){
  const {n,seat,cast}=setup();
  seat.taken=null;n.seat=null;n.state='idle';n._seatMemo=null;n._seatExit=null;n._seatChecked=false;
  n.cs={seat};
  cast.goalFor=()=>sitting?{type:'seat',key:'work',seat}:{type:'spot',key:'errand',x:4,y:0,z:4};
  run(n,2);
  if(sitting){assert.equal(n.state,'sit');assert.equal(n.ctx.sit,1);}
  else{assert.notEqual(n.state,'sit');assert(Math.hypot(n.pos.x,n.pos.z)>.55);}
 }
});

test('steps sideways when a desk collider blocks the front',()=>{
 const {n,seat,cast}=setup(0);
 // Place a desk directly in front of the chair (+Z)
 cast.phys={query:(x0,z0,x1,z1,out)=>{out.length=0; out.push({t:0,tag:'desk',x0:-1,x1:1,z0:0.35,z1:1.2,y0:0,y1:0.9});}};
 n.setGoal({type:'spot',key:'across',x:3,y:0,z:3});
 let minFwd=Infinity, maxSide=0;
 run(n,2,()=>{
  const fwd=(n.pos.z-seat.z), side=Math.abs(n.pos.x-seat.x);
  if(n._seatExit){ minFwd=Math.min(minFwd,fwd); maxSide=Math.max(maxSide,side); }
 });
 assert(minFwd>=-0.05,'did not step backward through chair back');
 assert(maxSide>=0.45,'stepped sideways around the desk');
});

test('avoids neighboring chairs on exit',()=>{
 const {n,seat,cast}=setup(0);
 // Block front and right side with a desk and neighboring chair
 cast.phys={query:(x0,z0,x1,z1,out)=>{out.length=0; out.push({t:0,tag:'desk',x0:-1,x1:1,z0:0.35,z1:1.2,y0:0,y1:0.9});}};
 cast.B.seats=[seat, {x:0.7,y:0.46,z:0.2,yaw:0,kind:'chair'}];
 n.setGoal({type:'spot',key:'left',x:-3,y:0,z:2});
 let chosenX=0;
 run(n,1.2,()=>{ if(n._seatExit) chosenX=n._seatExit.target.x; });
 assert(chosenX < -0.4, 'chose open left side away from neighboring chair (x='+chosenX.toFixed(2)+')');
});
console.log(count+' seat regression tests passed.');
