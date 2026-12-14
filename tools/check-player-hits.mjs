// Deterministic, renderer-free regression checks for the player's impact batch.
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.THREE=THREE;
const noop=()=>{};
globalThis.document={
  getElementById:()=>null,
  createElement:()=>({getContext:()=>({
    createRadialGradient:()=>({addColorStop:noop}),
    createLinearGradient:()=>({addColorStop:noop}),fillRect:noop
  })})
};
const {CutSparks}=await import('../src/fx/cut_sparks.js');
const {guardContact}=await import('../src/fx/player_hits.js');
const {PlayerTrail}=await import('../src/fx/player_trail.js');
const V=(...a)=>new THREE.Vector3(...a);
const camera=new THREE.PerspectiveCamera();camera.position.set(2,2.7,-5);
const plate=V(.12,3.52,.53),tint=[.62,.38,1];
// A tap exactly on the glint can land before the drawn blade turns.
const actor={pos:V(0,0,0),bladeBase:V(-.37,.85,-.2),bladeTip:V(-.72,1.03,-1.1)};
const contact=guardContact(V(),actor,0);
assert(contact.z>.2 && contact.y>1,'instant guard lit behind the player');
assert(actor.bladeBase.z===-.2 && actor.bladeTip.z===-1.1);
actor.bladeBase.set(0,1.08,.4);actor.bladeTip.set(.59,1.83,.62);
assert(guardContact(V(),actor,0).equals(V().lerpVectors(actor.bladeBase,actor.bladeTip,.4)));
assert(guardContact(V(),actor,Math.PI).z<-.2,'a rear parry must turn towards its attacker');

function snapshot(kind,fps,reduced=false){
  const batch=new CutSparks(new THREE.Scene());batch.reduced=reduced;
  const point=kind==='slam'?V(.11,2.45,.33):plate;
  batch.strike(point,.15,.58,kind==='slam'?4.6:1.4,tint,kind==='guard',kind,2.40);
  // Sample precisely 100ms from the impact even on odd frame intervals.
  const count=Math.floor(fps*.1);
  for(let i=0;i<count;i++)batch.step(1/fps,camera);
  batch.step(.1-count/fps,camera);
  batch.step(0,camera);
  assert(batch.mesh.visible,kind+' disappeared');
  const pos=batch.pos.array.slice(0,batch.count*12);
  const col=batch.tint.array.slice(0,batch.count*12);
  assert(pos.every(Number.isFinite));
  assert(col.every(q=>q>=0&&Number.isFinite(q)));
  if(kind==='slam')for(let i=1;i<pos.length;i+=12){
    const start=(pos[i]+pos[i+3])*.5,end=(pos[i+6]+pos[i+9])*.5;
    assert(start>2.39 && end>2.39,'wavefront sank through the elevated floor');
  }
  for(let i=0;i<fps;i++)batch.step(1/fps,camera);
  assert(!batch.mesh.visible,kind+' left ghosts');
  return [pos,col];
}
for(const kind of ['guard','thrust','cut','reverse','slam','moon']){
  const [ref,refTint]=snapshot(kind,60);
  for(const fps of [20,24,30,50,60,90,120,144]){
    const [pos,col]=snapshot(kind,fps);
    assert.equal(pos.length,ref.length);
    assert(pos.every((x,i)=>Math.abs(x-ref[i])<.00001));
    assert(col.every((x,i)=>Math.abs(x-refTint[i])<.00001));
  }
  const [reduced]=snapshot(kind,60,true);
  assert(reduced.length<ref.length,'reduced motion must use fewer accents');
}
const batch=new CutSparks(new THREE.Scene());
for(let i=0;i<500;i++){
  if(i%4===0)batch.strike(plate,.15,.58,1.34,tint,true,'guard',2.4);
  if(i%5===1)batch.strike(plate,.33,-.6,1.4,tint,false,'thrust',2.4);
  if(i%8===0)batch.strike(plate,.25,.61,4.6,tint,false,'slam',2.4);
  batch.glide(plate,V(i%17,3.51,7),true,(i%19)/19);
  batch.step(1/120,camera);
  assert(batch.mesh.geometry.drawRange.count<=batch.mesh.geometry.index.count);
  assert(batch.pos.array.every(Number.isFinite));
}
batch.clear();batch.step(0,camera);assert(!batch.mesh.visible);

// Restarting the animation at a combo link must not erase the previous
// contact or light the entire wind-up. Cinema uses its own profile.
const tr=new PlayerTrail();
tr.bladeClock=.1;
tr.mark(.01);tr.bladeClock+=.01;
tr.stroke('attack',undefined,.135,1.36);
const clock=tr.u.uBeat.value;
assert(Math.abs(clock.x)<1e-8 && clock.w===1);
tr.bladeClock+=.06;
tr.stroke('attack',{t:.12},.004,1.42);
assert(Math.abs(clock.x-.06)<1e-8 && clock.z<0);
tr.mark(.01);tr.bladeClock+=.01;
tr.stroke('attack',undefined,.12,1.42);
assert(Math.abs(clock.x)<1e-8 && Math.abs(clock.y-.07)<1e-8);
const second=new PlayerTrail();
second.bladeClock=.1;
second.stroke('attack',null,.13,1.33,.075);
assert.equal(second.u.uBeat.value.z,-.075);
second.mark(.075);
second.bladeClock+=.08;
second.stroke('attack',null,.2364,1.33);
assert(Math.abs(second.u.uBeat.value.x-.005)<1e-8&&second.u.uBeat.value.w===1);
assert(Math.abs(clock.x)<1e-8);
tr.cinemaClock=true;tr.update(tr.bladeClock,1/60);
assert.equal(clock.w,0);
console.log('PASS: 20–144 Hz contacts, elevated floor, reduced motion, 500 overlap frames, combo timestamps and cinema handoff');
