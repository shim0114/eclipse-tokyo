// Clock, warning positions, hit opportunities and cleanup on the live duel controller.
import assert from 'node:assert/strict';
import T from '../vendor/three.min.js';
globalThis.THREE=T;
const noop=()=>{};
globalThis.document={createElement:()=>({getContext:()=>({fillRect:noop,createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})})})};
const {DuelHazards}=await import('../src/game/duel_hazards.js');
const {DragonDuel}=await import('../src/game/duel_dragon.js');
const hits=[],beats=[],warn=[];
const player={pos:new T.Vector3(),state:'idle',hp:1000,control:true,tryHit(o){
 hits.push({time,o});return 'hit';
}};
const stage={cx:1,cz:-2,groundY:.15,arena:15.5};
const G={stage,player,scene:new T.Scene(),diff:{dmg:1},vfx:{},cam:{shake:noop},hud:{toast:noop},audio:{sfx(k){if(k==='zap')beats.push(time);}}};
const b={G,alive:true,pos:new T.Vector3(1,.15,-2),vel:new T.Vector3(),nAtk:0,t:0,
 dist(){return player.pos.distanceTo(this.pos);},set(s){this.state=s;this.t=0;},cancelBlow:noop,
 toRecover(t){this.set('recover');this.recT=t;}};
const hz=new DuelHazards(b),art=new DragonDuel(b,hz);
let time=0;
function start(x=1,z=-.195){
 time=0;hits.length=beats.length=warn.length=0;
 player.pos.set(x,.15,z);hz.damageLock=0;b.alive=true;
 return art.pillars();
}
function frame(dt){
 time+=dt;b.t+=dt;
 const scaled=art.combatDelta(dt);hz.tick(scaled);art.update(scaled);
}
start();
const fx=art.pillarFx,spawn=fx.spawn.bind(fx);
fx.spawn=(x,z,r,wind,offset)=>{warn.push({x,z,r,at:time+(wind-offset)/1.25});spawn(x,z,r,wind,offset);};
const root=G.scene.getObjectByName('black-dragon-violet-vents');
for(const fps of [20,30,60,90,120,144]){
 for(const [x,z] of [[1,-.195],[1,-2],[1,13.05],[-14.05,-2]]){
  const a=start(x,z);
  for(let i=0;i<fps*3&&art.active;i++)frame(1/fps);
  assert.equal(a.fired,9);assert.equal(beats.length,9);assert.equal(warn.length,27);
  for(let i=0;i<9;i++){
   const due=.64+.212*i;
   assert.ok(beats[i]>=due-1e-8&&beats[i]<due+1/fps+1e-8);
   for(const q of warn.slice(3*i,3*i+3)){
    assert.ok(Math.abs(q.at-due)<1e-8);
    assert.ok(Math.hypot(q.x-stage.cx,q.z-stage.cz)+q.r<=stage.arena);
   }
  }
  assert.equal(hits[0].time,beats[0]);assert.ok(hits.length>=3&&hits.length<=5);
  for(const hit of hits){
   assert.ok(hit.o.unblockable);
   assert.ok(warn.some(q=>q.x===hit.o.from.x&&q.z===hit.o.from.z&&Math.hypot(q.x-x,q.z-z)<=q.r&&Math.abs(q.at-hit.time)<1/fps+1e-8));
  }
  assert.equal(art.active,null);assert.equal(root.visible,false);
  assert.ok(Math.abs(b.recT-2.05*.72)<1e-8);
 }
}
console.log('PASS 27 pillars on 9 beats at 20–144 fps, pinned positions, arena edge, no safe pocket');
const a=start();frame(.20);
assert.equal(a.warned,1);const original=structuredClone(warn);
player.pos.set(1,.15,-15);
if(warn.some(q=>Math.hypot(q.x-1,q.z+15)<=q.r))player.pos.set(1,.15,11);
frame(.43);assert.equal(hits.length,0);
assert.deepEqual(warn.slice(0,3),original);
frame(.02);assert.equal(beats.length,1);assert.equal(hits.length,0);
player.pos.set(1,.15,-.195);frame(.04);assert.equal(hits.length,0);
for(const stop of [()=>art.reset(),()=>art.onPhase(),()=>art.onEnd(false),()=>b.alive=false]){
 start();frame(.59);stop();frame(.24);assert.equal(hits.length,0);assert.equal(root.visible,false);
}
start();frame(.58);frame(.32);assert.equal(beats.length,2);assert.equal(hits.length,1);
const old=player.tryHit;
start();player.tryHit=()=>{art.onEnd(false);return 'hit';};frame(.66);
assert.equal(art.active,null);assert.equal(root.visible,false);player.tryHit=old;
console.log('PASS escaping a fixed warning, no lingering damage, frame catch-up and cancellation');
art.reset();assert.equal(art.combatDelta(1),1);
start();art.nova();frame(1.319);assert.equal(hits.length,0);
frame(.001);assert.equal(hits.length,1);assert.equal(art.motion.progress,.65);
art.dispose();hz.dispose();assert.equal(G.scene.children.length,0);
console.log('PASS nova impact at 1.32s, motion sync and cleanup');
