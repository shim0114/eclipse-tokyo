// Run with node --no-warnings tools/check-footing.mjs
// Use the runtime skeleton, clip dictionaries, inverse kinematics and VFX batch.
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.THREE=THREE;
const noop=()=>{}, grad=()=>({addColorStop:noop});
globalThis.document={createElement:()=>({getContext:()=>({
  fillRect:noop,createLinearGradient:grad,createRadialGradient:grad,
})})};
const { Rig, humanoidDef }=await import('../src/char/rig.js');
const { C }=await import('../src/char/player_gait.js');
const { PlayerAnimator }=await import('../src/char/player_anim.js');
const { RivalAnimator, FootedAnimator }=await import('../src/char/footed_anim.js');
const { heroineClips }=await import('../src/char/clips_heroine.js');
const { heroineClips:mikageClips }=await import('../src/char/mikage_original/clips_heroine.js');
const { duelClips }=await import('../src/char/clips_duel.js');
const { WaterFootwork }=await import('../src/game/water_footwork.js');
const { CutSparks }=await import('../src/fx/cut_sparks.js');
const camera={position:new THREE.Vector3(0,2,-5)};
function actor(name,enabled=true){
  const rig=new Rig(humanoidDef()),group=new THREE.Group();
  group.add(rig.root);
  const h={rig,group}, G={state:'play',stage:{groundY:0,wet:true}};
  const anim=name==='player'?new PlayerAnimator(h,heroineClips()):
    name==='echo'?new FootedAnimator(h,duelClips()):new RivalAnimator(h,mikageClips());
  anim.footing=enabled;
  anim.play(name==='echo'?'waterLightReady':'ready',{blend:0});
  anim.update(0);
  return {h,anim,pos:group.position,yaw:0,state:'idle',alive:true,G};
}
function interrupt(fps,enabled){
  const a=actor('player',enabled), anim=a.anim, dt=1/fps;
  const batch=new CutSparks(new THREE.Scene());
  const update=()=>{
    anim.update(dt);
    batch.footfall(a,dt,'player');
    batch.step(dt,camera);
    assert(anim.pose.every(Number.isFinite));
    if(batch.count){
      assert(batch.pos.array.subarray(0,batch.count*12).every(Number.isFinite));
      assert(batch.count<=448);
    }
  };
  const time=[];
  let max=0;
  a.state='run';anim.play('run',{blend:.085});
  for(let i=0;i<fps;i++){a.pos.z+=9*dt;update();}
  const wakes=batch.wakes.count;
  for(let i=0;i<5;i++){
    a.state='attack';
    anim.play(['a1','a2','parry','dash','a3'][i],{blend:.03,force:true});
    for(let j=0;j<=fps*.12;j++){
      const before=anim.pose.slice();
      update();
      time.push(anim.time);
      for(const f of [C.lf,C.rf]){
        max=Math.max(max,Math.hypot(...[0,1,2].map(k=>anim.pose[f+k]-before[f+k]))*fps);
      }
    }
  }
  assert(wakes>=3 && wakes<=6,'a one-second sprint must kick up water at each contact');
  batch.clear();
  for(let i=0;i<fps;i++)update();
  assert.equal(batch.wakes.count,0,'stance changes alone cannot produce spray');
  a.pos.x+=10;update();
  assert.equal(batch.wakes.count,0,'no streaks through a teleport');
  batch.reduced=true;
  for(let i=0;i<fps;i++){a.pos.z-=17*dt;update();}
  assert.equal(batch.wakes.count,0,'respect reduced motion');
  return {max,time,wakes};
}
function reverse(fps){
  const a=actor('player'),dt=1/fps, anim=a.anim;
  const batch=new CutSparks(new THREE.Scene());
  a.G.stage.wet=false;a.state='run';
  anim.directionalRun=true;
  anim.play('run',{blend:.085});
  const frame=(v)=>{
    a.pos.x+=v*dt;
    anim.update(dt);
    batch.footfall(a,dt,'player');
    batch.step(dt,camera);
    assert(anim.pose.every(Number.isFinite));
  };
  for(const side of [1,-1]){
    anim.moveAngle=side*Math.PI/2;
    for(let i=0;i<fps*.44;i++){
      frame(side*7.4);
      assert(Math.abs(anim.travelZ)<.001,'side reversal must not borrow a forward stride');
    }
  }
  assert(batch.wakes.events.some(s=>s.long && !s.wet && s.fx>0),'a crossover scrapes dry stone once');
  assert(batch.wakes.actors.get(a.h).fx<0,'later contacts use the new course');
  assert(batch.wakes.events.filter(s=>s.long).length===1,'a turn cannot brake repeatedly');
  for(let i=0;i<fps*.43;i++)frame(0);
  assert(Math.max(anim.pose[C.lf+1],anim.pose[C.rf+1])<.121,'pushing into a wall settles both feet');
  for(let i=0;i<fps*.3;i++)frame(-7.4);
  a.state='idle';anim.play('ready',{blend:.22});
  for(let i=0;i<fps*.4;i++)frame(-7.4*Math.exp(-32*(i+1)*dt));
  assert(anim.brake && anim.stopFoot!==undefined,'catch the stop on one supporting boot');
  assert(Math.max(anim.pose[C.lf+1],anim.pose[C.rf+1])<.15,'the next guard settles');
}
function circle(fps){
  const a=actor('moon'),dt=1/fps;
  a.anim.circle=true;
  let lifted=0,planted=0;
  for(let i=0;i<fps;i++){
    a.pos.x+=dt*1.9;
    a.anim.update(dt);
    const l=a.anim.pose[C.lf+1],r=a.anim.pose[C.rf+1];
    if(Math.max(l,r)>.16)lifted++;
    if(Math.min(l,r)<.12)planted++;
  }
  assert(lifted>fps*.35&&planted>fps*.65,'Mikage must lift and plant her feet when circling');
}
function mirror(fps){
  const a=actor('echo'),dt=1/fps;
  const ankles=new WaterFootwork(),batch=new CutSparks(new THREE.Scene());
  let steps=0,peak=0;
  for(let i=0;i<fps*2;i++){
    const t=i*dt, inFlight=t>=1 && t<1.32,u=Math.min(1,Math.max(0,(t-1)/.32));
    const v=Math.max(0,Math.min(1,(u-.105)/.775));
    a.pos.z=-2.3*v*v*(3-2*v);
    a.pos.x=2.6*Math.min(t,.54);
    a.anim.add.fill(0);
    ankles.update(a,dt,null,inFlight?{u,side:1,power:1}:null);
    if(t<1){
      const active=ankles.feet.filter(f=>f.step>0).length;
      assert(active<=1,'no double replacement step');
      steps+=active;
    }
    a.anim.update(dt);
    batch.footfall(a,dt,'echo');
    batch.step(dt,camera);
    assert(a.anim.pose.every(Number.isFinite) && a.anim.add.every(Number.isFinite));
    const heel=a.anim.pose[C.rf+1]+a.anim.add[C.rf+1];
    const support=a.anim.pose[C.lf+1]+a.anim.add[C.lf+1];
    if(inFlight)assert(Math.abs(support-.115)<.003,'a skating reflection keeps the leading boot down');
    peak=Math.max(peak,heel);
  }
  assert(steps>0,'walking must still move the feet');
  assert(peak>.161 && peak<.172,'on a glide only the rear heel rises, with the toe still supporting weight');
  assert(batch.wakes.count>0,'a returning reflection must land on the water');
  for(let i=0;i<fps;i++)batch.step(dt,camera);
  assert(!batch.mesh.visible,'trails must fade');
}
for(const fps of [20,24,30,60,120]){
  const old=interrupt(fps,false),current=interrupt(fps,true);
  assert.deepEqual(old.time,current.time,'animation timing must not change');
  assert(current.max<=old.max+.01,'ankle speed must not increase');
  assert(current.max<7.5,'bound the displacement during a cut');
  circle(fps);mirror(fps);reverse(fps);
  console.log('PASS',fps,'fps, peak ankle target m/s',old.max.toFixed(2),'→',current.max.toFixed(2),', contacts',current.wakes);
}
