// Story camera regression capture. Use FRAMES_DIR=out/flights W=768 and optionally
// F=90,120,180,240. Runs the actual act generators, camera, models and stage clocks.
import {engine,output} from './engine.mjs';
import assert from 'node:assert/strict';
const {warmMerch}=await import('../../src/world/merch.js');
const {GameCamera}=await import('../../src/game/camera.js');
const {Flow}=await import('../../src/game/flow.js');
const {Player}=await import('../../src/game/player.js');
const {VFX}=await import('../../src/fx/vfx.js');
const {lookOf}=await import('../../src/game/custom.js');
const {GU}=await import('../../src/char/toon.js');
const W=+(process.env.W||768),H=+process.env.H||W*9/16;
const {G,scene,camera,save}=engine(W,H);
window.__G=G;
let seed=711;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const noop=()=>{},stub=(o={})=>new Proxy(o,{get:(o,k)=>k in o?o[k]:noop});
const dom=stub({style:stub(),classList:stub()});
document.getElementById=()=>dom;
const b=Object.fromEntries('attack guard dodge skill ult sprint charge'.split(' ').map(x=>[x,{}]));
G.quality.ghosts=4;
Object.assign(G,{look:lookOf({}),input:stub({b,look:{x:0,y:0},move:{x:0,y:0},anyPress:false}),
  state:'play',vfx:new VFX(scene),cam:new GameCamera(camera),hud:stub({combo:0,rank:''}),
  meta:stub({dyn:()=>1}),pow:{dmg:1,dash:1,hp:1,dodgeWin:1,poise:1,ult:1,heavy:1,skill:1,cd:1,aura:0,dodgeUlt:0},
  diff:{aura:.34,hp:1,dmg:1,tempo:1,aggro:1},audio:stub(),enemies:[],projectiles:[],tokens:{},
  markProg:noop,saveAct:noop,tutDone:true,collidePlayer:noop,timeScale:1,rawDt:1/60});
const flow=G.flow=Object.assign(Object.create(Flow.prototype),{G,cos:[],ultLines:[],stages:{}});
flow.recover=()=>{throw Error('Story failed at act '+G.act)};
// Stop at the first wave. This test covers the return to the follow camera.
flow.waves=function*(){yield ()=>false};
const p=G.player=new Player(G);
const steps=(process.env.F||'90,150,210,300').split(',').map(Number);
const dt=1/60;
await warmMerch();
for(const act of process.argv.length>2?process.argv.slice(2).map(Number):[1,2,3,4,5,6]){
  console.log('act',act);
  flow.stopAll();p.reset();G.rawTime=G.time=0;
  flow.run(flow['act'+act]());
  for(let n=1;n<=Math.max(...steps);n++){
    GU.uTime.value=G.time=G.rawTime=n*dt;G.dt=dt;
    flow.update(dt,dt);
    assert.equal(G.act,act);
    if(!G.cinematic){
      assert.equal(G.cam.cine,null);
      assert.equal(p.control,true);
      console.log('handoff',act,n);break;
    }
    p.update(dt,dt);
    for(const e of G.enemies)e.update(dt);
    G.stage.update(dt,G.rawTime);G.cam.update(dt,dt,p,null,G);
    assert.ok(camera.position.toArray().every(Number.isFinite)&&camera.fov>10&&camera.fov<122);
    if(!steps.includes(n)||process.env.DRY)continue;
    console.log('rendering',act,n);
    camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
    G.refl.render(scene,camera,G.stage.groundY);G.stage.setReflection(G.refl);
    G.post.render(scene,camera,G.rawTime);
    save(output+'/act'+act+'-'+String(n).padStart(3,'0')+'.jpg');
  }
  if(process.env.DRY&&Math.max(...steps)>=1200)assert.equal(G.cinematic,false);
  global.gc?.();
}
