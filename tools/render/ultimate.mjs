// Capture the game's own scripted ultimate and the exact sound triggers.
// Nominal 60 Hz. The driver supplies the input, not the UI or the enemy AI.
import {engine,output} from './engine.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const src='../../src/';
const {GameCamera}=await import(src+'game/camera.js');
const {Player}=await import(src+'game/player.js');
const {VFX}=await import(src+'fx/vfx.js');
const {lookOf}=await import(src+'game/custom.js');
const {drawZanshin,prepareZanshin}=await import(src+'fx/zanshin_grade.js');
const {afterZanshinPose}=await import(src+'game/zanshin.js');
const {Flow}=await import(src+'game/flow.js');
const {RivalBoss}=await import(src+'game/boss_rival.js');
const {GU}=await import(src+'char/toon.js');
const W=+(process.env.W||768),H=+process.env.H||W*9/16;
let seed=7812;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const {G,scene,camera,stage,shoot,T,save}=engine(W,H);
const st=stage(process.env.STAGE||'stage2');
window.__G=G;
const noop=()=>{}, stub=(o={})=>new Proxy(o,{get:(o,k)=>k in o?o[k]:noop});
const b=Object.fromEntries('attack guard dodge skill ult sprint charge'.split(' ').map(x=>[x,{}]));
G.quality.ghosts=4;
let hold=0,scale=1;
Object.assign(G,{look:lookOf({}),flow:{},input:{b,look:{x:0,y:0},move:{x:0,y:0}},state:'play',vfx:new VFX(scene),cam:stub({yaw:0,forwardYaw:0}),hud:stub({combo:0,rank:''}),meta:stub({dyn:()=>1}),pow:{dmg:1,dash:1,hp:1,dodgeWin:1,poise:1,ult:1,heavy:1,skill:1,cd:1,aura:0,dodgeUlt:0},diff:{aura:.34,hp:1,dmg:1,tempo:1},audio:stub({ctx:null}),enemies:[],projectiles:[],hitStop:t=>{hold=Math.max(t,hold)},slowMo:(scale,seconds)=>{G.slowScale=scale;G.slowT=seconds},collidePlayer:noop});
const dom=stub({style:stub(),classList:stub()});
document.getElementById=()=>dom;
const p=G.player=new Player(G);
const cam=G.cam=new GameCamera(camera);
if(process.env.QUIET)cam.motionPref={matches:true};
const flow=G.flow=Object.assign(Object.create(Flow.prototype),{G,cos:[],ultLines:[]});
const e=flow.boss=new RivalBoss(G,st.cx,st.cz+2);
if(process.env.PREWARM){
 const count=scene.children.length;
 let scheduled=0;
 window.requestIdleCallback=fn=>{assert.ok(++scheduled<=10);fn({timeRemaining:()=>12});};
 G.state='title';prepareZanshin(G);G.state='play';
 assert.ok(scheduled>0);assert.equal(scene.children.length,count);
 assert.equal(G.vfx.crown.mesh.parent,scene);
 delete window.requestIdleCallback;
 console.log('PASS idle shader preparation',scheduled);
}
G.enemies.push(e);
p.place(st.cx,st.cz-3.89,0);p.h.bladeOn=p.h.bladeTarget=1;
p.setState('idle');p.anim.play('ready',{blend:0,force:true});p.target=e;
e.yaw=Math.PI;e.h.group.position.copy(e.pos);e.h.group.rotation.y=e.yaw;
e.begin(); e.anim.play('guard',{blend:0,force:true});
e.h.bladeTarget=e.h.bladeOn=1;

G.endCutin=()=>{for(const part of p.h.softs)part.transport=0;if(G.cutinOn){p.h.mouthOverride=p.h.studioFace=p.h.gazeTarget=null;}G.cutinOn=false;G.cutinAge=0;const w=G.cutinWinds;G.cutinWinds=null;if(w)p.h.softs.forEach((s,i)=>{if(w[i])s.wind.copy(w[i])})};
let n=-25,raw=1/(+process.env.HZ||60), fx=[],crownAt=null;
G.timeScale=1;G.rawDt=raw;G.input.feedback=noop;
G.audio.sfx=(name,gain=1,rate=1)=>{if(n>=0)fx.push([n,name,gain,rate])}
cam.yaw=Math.PI+.26;
const clips=p.anim.clips;
const frames=process.env.F?.split(',').map(Number)||[0,21,54,78,117,129,130,136,141,142,154,162,168,174,180,186,191,201,205,215,240,265,267,294,320,335];
const last=Math.max(...frames,Math.ceil(5.6/raw)+2);
let z, total=0, landed=false, end=-1;
const log=[];
G.hud.hit=x=>{total+=x};
const take=e.takeHit.bind(e);
e.takeHit=hit=>{
  assert.equal(hit.dmg,950);assert.equal(hit.poise,110);
  assert.ok(z.j>=267&&z.j<=270);
  log.push([z.j,hit.dmg,hit.poise]);
  return take(hit);
};
G.onEnemyKilled=noop;
if(process.env.PLAY){
  G.dir=stub();
  G.canUlt=()=>G.state==='play'&&!G.cinematic&&G.enemies.some(t=>t.alive&&t.hittable&&Math.hypot(t.pos.x-p.pos.x,t.pos.z-p.pos.z)<18);
  G.actorTime=0;
  p.combat=true;
  p.ult=p.ultMax;
}

if(process.env.MULTI){
 const other=(x,hittable=true)=>({pos:p.pos.clone().add(new T.Vector3(x,0,0)),radius:.5,hittable,alive:true,takeHit(o){log.push([z.j,o.dmg,o.poise])}});
 G.enemies.push(other(3),other(18),other(5,false));
}
for(;n<=last;n++){
 if(process.env.PLAY)b.ult.pressed=n===-1;
 else if(n===0)p.startUlt();
 if(G.slowT>0){G.slowT-=raw;G.timeScale+=(G.slowScale-G.timeScale)*Math.min(1,raw*14)}
 else G.timeScale+=(1-G.timeScale)*Math.min(1,raw*5);
 const held=Math.min(raw,hold),free=raw-held;hold-=held;
 const dt=G.dt=G.worldFreeze?0:free*G.timeScale+held*.02;
 G.time+=dt;G.rawTime+=raw;GU.uTime.value=G.rawTime;
 flow.update(raw,dt);
 if(n>=0 && !flow.ultActive){end=n;break}
 if(n>=0)z=flow.zanshin;
 if(process.env.CANCEL && n===Number(process.env.CANCEL)){
    const original=z.saved?.pos.clone(),frame=z.j;
    flow.stopAll();
    assert.ok(!z.inkAnchor,'cancel must release the ink stage');
    if(frame>=130 && frame<142)assert.ok(p.pos.distanceTo(original)<1e-6);
    end=n;break;
 }
 p.update(raw,raw);
 if(z)afterZanshinPose(G);
 if(process.env.PLAY)e.update(dt);
 else if(dt){e.anim.update(dt);e.h.update(dt,e.pos.y);e.reg?.update(dt,e.yaw);e.h.group.position.copy(e.pos);}
 flow.lunar?.recoil();
 st.update(dt,G.time);cam.update(dt,raw,p,null,G);
 camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
 G.vfx.update(G.worldFreeze?raw:free*G.timeScale+held*.3,G.time,camera,st.groundY,H/(2*Math.tan(camera.fov*Math.PI/360)),raw);
 if(n<0)continue;
 assert.equal(G.cutinOn,z.j<142);
 const launching=!z.quiet&&z.j>=130&&z.j<142;
 assert.equal(!!z.inkAnchor,launching,'ink travel stays inside the cut-in');
 if(launching){
   const d=p.pos.distanceTo(z.inkAnchor);
   if(z.j<=135)assert.ok(d<.09,'hold the guard until the wind cue');
   if(z.j>=139)assert.ok(d>1.8,'cross the disc before the cut');
 }
 assert.equal(G.worldFreeze,z.j<267);
 assert.equal(G.cinematic,true);
 if(z.j>=215 && !landed){
   assert.equal(z.pair.contacts,7);landed=true;
   assert.ok(z.pair.hits.every(([i,d])=>d<.01),JSON.stringify(z.pair.hits));
 }
 assert.ok([...camera.position.toArray(),...p.pos.toArray(),camera.fov].every(Number.isFinite));
 if(!frames.includes(n)||process.env.DRY)continue;
 const path=output+'/ultimate-'+String(n).padStart(3,'0')+'.jpg';
 if(!G.cutinOn&&st.setReflection){G.refl.render(scene,camera,st.groundY);st.setReflection(G.refl)}
 const before=scene.children.length,material=G.post.mComp,visible=scene.children.map(x=>x.visible);
 drawZanshin(G,z);
 assert.equal(scene.children.length,before);
 assert.deepEqual(scene.children.map(x=>x.visible),visible);
 assert.equal(G.post.mComp,material);
 save(path);
 if(n%24===0)global.gc?.();
}
assert.ok(!G.flow.ultActive&&!G.worldFreeze&&!G.cinematic&&!G.cutinOn&&!G.cam.cine);
assert.ok(p.control&&p.h.group.visible&&p.h.softs.every(s=>s.mesh.visible));
assert.ok(!p.trail.cinemaClock&&p.trail.mesh.visible&&p.h.bladeTarget===1);
assert.equal(p.anim.clips,clips);
assert.equal(p.state,'idle');
if(!process.env.CANCEL)assert.ok(p.invuln>=.79);
if(process.env.PLAY){
 assert.equal(p.ult,0);
 b.guard.pressed=true;b.guard.down=true;
 p.update(raw,raw);
 assert.equal(p.state,'guard');
}
if(!process.env.CANCEL){
 assert.equal(log.length,process.env.MULTI?2:1);
 if(process.env.MULTI)assert.deepEqual(log[1].slice(1),[640,200]);
 assert.equal(total,11+3*log.length);
 assert.ok(Math.abs(end*raw-5.6)<raw+.0001);
 assert.ok(landed&&z.pair.contacts===7);
}
fs.writeFileSync(output+'/ultimate-sound.json',JSON.stringify(fx));
console.log('PASS',1/raw,'Hz. Contacts:',z.pair?.hits,'Release:',log,'Combo:',total,'Exit:',end,'frames');
