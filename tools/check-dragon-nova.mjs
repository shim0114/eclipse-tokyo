// Run with node tools/check-dragon-nova.mjs.
import assert from 'node:assert/strict';
import T from '../vendor/three.min.js';
globalThis.THREE=T;
// The art imports the toon environment generator, which draws a gradient at import.
const gradient=()=>({addColorStop(){}});
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},createLinearGradient:gradient,createRadialGradient:gradient})})};
const {DuelHazards}=await import('../src/game/duel_hazards.js');
const {DragonDuel}=await import('../src/game/duel_dragon.js');
const V=(...v)=>new T.Vector3(...v),center=V(5,.3,10);
const hits=[],sounds=[],shakes=[],labels=[];
let result='hit',onHit;
const player={pos:center.clone(),state:'idle',control:true,hp:600,radius:.3,tryHit(h){hits.push(h);onHit?.();return result;}};
const G={scene:new T.Scene(),stage:{groundY:center.y},player,diff:{dmg:1},audio:{sfx:k=>sounds.push(k)},hud:{toast:k=>labels.push(k)},cam:{shake:k=>shakes.push(k)},slowMo(){},vfx:{ring(){throw Error('unexpected second visual')}}};
const b={G,pos:center.clone(),vel:V(),state:'idle',nAtk:0,alive:true,broken:0,maxPoise:500,
 cancelBlow(){this.pending=null;},set(s){this.state=s;this.t=0;},toRecover(sec){this.set('recover');this.recT=sec;},
 dirP(){return 0;},dist(){return this.pos.distanceTo(player.pos);},cueBlow(time,fn){this.pending={time,fn};},fast(){return 1;}};
const hz=b.hazards=new DuelHazards(b),art=b.art=new DragonDuel(b,hz);
const frame=dt=>{b.t+=dt;hz.tick(dt);art.update(dt);art.syncVisual(dt);};
function start(chain=false){
 hits.length=sounds.length=shakes.length=labels.length=0;hz.damageLock=0;result='hit';onHit=null;
 b.pos.copy(center);player.pos.copy(center);b.alive=true;b.broken=0;
 const action=chain?art.novaClaw():art.nova();
 assert.equal(art.active,action);assert.equal(action.kind,'nova');assert.equal(action.wind,1.65);assert.equal(action.end,2.55);
 assert.equal(b.state,'artDragonNova');assert.equal(art.motion.action,'nova');assert.equal(art.motion.progress,0);
 assert.equal(hz.fields.length,1);assert.equal(action.field.r,9);assert.equal(action.field.inner,0);assert.equal(action.field.gap,null);
 assert.equal(action.field.fill.geometry.type,'CircleGeometry');assert.deepEqual(art.novaFx.group.position.toArray(),center.toArray());
 assert.equal(art.novaFx.group.visible,true);assert.equal(art.tactics.cd.nova,art.tactics.cd.novaClaw);
 assert.equal(labels[0],chain?'黒龍・紫電震から双爪':'黒龍・紫電震');assert.equal(labels.length,1);
 return action;
}
const position=(r,a=0)=>player.pos.copy(center).add(V(r*Math.sin(a),0,r*Math.cos(a)));
const initial=start(),firstGroup=art.novaFx.group;
for(let i=0;i<24;i++){
 for(const r of [0,1,2.9,5,8.99,9,9.01,13]){
  const a=start();position(r,i*Math.PI/12);
  frame(1.649);assert.equal(hits.length,0);assert.equal(a.field.ring.scale.x,1);
  frame(.001);assert.equal(a.hit,true);assert.equal(art.motion.progress,.65);assert.equal(a.field.spent,true);
  assert.equal(hits.length,r<=9?1:0);
  if(hits.length){
   assert.equal(hits[0].dmg,184);assert.equal(hits[0].unblockable,true);assert.equal(hits[0].knock,14);
   assert.equal(hits[0].owner,b);assert.equal(hits[0].from.x,center.x);assert.equal(hits[0].from.z,center.z);
  }
  position(0);frame(.033);frame(.033);frame(.034);assert.equal(hz.fields.length,0);
  frame(.8);assert.equal(art.active,null);assert.equal(art.motion.action,'idle');assert.equal(art.novaFx.group.visible,false);
  assert.equal(art.novaFx.group,firstGroup);assert.equal(hits.length,r<=9?1:0);
  assert.deepEqual(sounds,['warn','laserCharge','zap','bigExplode','stomp']);assert.deepEqual(shakes,[.72]);
 }
}
console.log('PASS 24 directions × 8 radii, including center, exact edge, front, rear, sides, late re-entry, audio, recovery and FX reuse');
for(const fps of [20,30,60,90,120,144]){
 const a=start();
 const hit=Math.ceil(1.65*fps),end=Math.ceil(2.55*fps);
 for(let i=1;i<=end;i++){
  frame(1/fps);assert.equal(hits.length,i>=hit?1:0);
  assert.equal(art.novaFx.group.visible,i<end);
  if(i===hit && i===1.65*fps)assert.equal(art.motion.progress,.65);
 }
 assert.equal(art.active,null);assert.equal(hz.fields.length,0);
}
start();frame(1.56);frame(.33);assert.equal(hits.length,1);assert.equal(hz.fields.length,0);
console.log('PASS 20–144 fps and skipped impact frame');
start();position(12);frame(1.6);position(8);frame(.05);assert.equal(hits.length,1);
start();position(.3);frame(1.6);position(9.01);frame(.05);assert.equal(hits.length,0);
start();position(0);frame(1.6);b.pos.x+=12;b.yaw=2;frame(.05);assert.equal(hits.length,1);assert.deepEqual(art.novaFx.group.position.toArray(),center.toArray());
for(const res of ['immune','invuln','dodged','pending','miss']){
 start();result=res;frame(1.65);assert.equal(hits.length,1);result='hit';frame(.02);frame(.02);assert.equal(hits.length,1);
}
console.log('PASS position at impact, fixed center and no damage retries on dodge or immunity');
for(const cancel of [()=>art.onBreak(),()=>art.reset(),()=>art.onEnd(true),()=>art.onPhase(),()=>b.alive=false]){
 start();frame(1.64);cancel();frame(.25);assert.equal(hits.length,0);
 assert.equal(hz.fields.length,0);assert.equal(art.active,null);assert.equal(art.novaFx.group.visible,false);
}
start();onHit=()=>art.onEnd(false);frame(1.82);assert.equal(hz.fields.length,0);assert.equal(art.active,null);assert.equal(art.novaFx.group.visible,false);
console.log('PASS stagger, death, phase transition, encounter end, reset, and end inside tryHit');
start(true);frame(1.65);frame(.9);assert.equal(hits.length,1);assert.equal(art.active.kind,'claw');assert.equal(art.active.steps.length,2);assert(b.pending);
assert.equal(art.novaFx.group.visible,false);assert.equal(hz.fields.length,0);
art.turnCount=1;
art.tactics.pick=table=>{
 const moves=table.map(m=>m.name);assert(moves.includes('nova'));assert(moves.includes('novaClaw'));assert(!moves.some(n=>n.includes('tail')));
 return table.find(m=>m.name==='nova');
};
art.choose(2);assert.equal(art.active.kind,'nova');
console.log('PASS optional follow-up claws and move selection');
// Integration check with the original damage, guard, and invulnerability rules.
const {Player}=await import('../src/game/player.js');
const noop=()=>{};
Object.assign(player,{G,tryHit:Player.prototype.tryHit,W:{},vel:V(),stats:{hitsTaken:0},h:{setFlash:noop,setExpression:noop},anim:{play:noop},syncHud:noop,face:noop,duelTarget:noop,setState(s){this.state=s;}});
Object.assign(G,{pow:{taken:1,dodgeWin:1},hitStop:noop,post:{u:{uFlash:{value:{set:noop}}}}});
Object.assign(G.hud,{damage:noop,dropTier:noop});G.vfx.sparks=noop;
for(const [state,r,invuln,expected] of [['idle',2,0,416],['guard',2,0,416],['idle',9.01,0,600],['dodge',2,.12,600],['ult',2,0,600]]){
 start();position(r);Object.assign(player,{state,hp:600,invuln,dodgeT:.35,winMul:1});
 frame(1.65);assert.equal(player.hp,expected);player.invuln=0;frame(.05);assert.equal(player.hp,expected);
}
console.log('PASS Player.tryHit integration for idle, guard, outside radius, dodge and ultimate');
art.dispose();hz.dispose();
assert.equal(G.scene.children.length,0);assert.equal(firstGroup.visible,false);
console.log('PASS disposal');
