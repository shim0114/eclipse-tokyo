// Exercise the production forelegs and the actual glint/impact clock in the order
// used by RivalBoss. A stationary player at the collision boundary must be reachable.
import assert from 'node:assert/strict';
import T from '../vendor/three.min.js';
globalThis.THREE=T;
const noop=()=>{},gradient=()=>({addColorStop:noop});
globalThis.document={createElement:()=>({getContext:()=>({fillRect:noop,createLinearGradient:gradient,createRadialGradient:gradient})})};
const {BlackDragon}=await import('../src/char/black_dragon.js');
const {Enemy}=await import('../src/game/enemies.js');
const {DragonDuel}=await import('../src/game/duel_dragon.js');
const {DuelHazards}=await import('../src/game/duel_hazards.js');
const {Player}=await import('../src/game/player.js');
const V=()=>new T.Vector3(),hits=[],cues=[],contacts=[];
const p={pos:V(),state:'idle',hp:1000,control:true,tryHit(o){hits.push(o);contacts.push(b.t);return 'hit';}};
const G={player:p,scene:new T.Scene(),stage:{groundY:.3},diff:{dmg:1},
 vfx:{glint:()=>cues.push(b.t),arc:noop,sparks:noop,parry:noop,cuts:{strike:noop}},
 audio:{sfx:noop},cam:{shake:noop,impulse:noop,kick:noop},hud:{toast:noop,damage:noop,dropTier:noop},
 hitStop:noop,post:{u:{uFlash:{value:new T.Vector4()},uCA:{value:0}}},pow:{taken:1,dodgeWin:1,aura:0},input:{}};
const b=new Enemy(G,'rival',2,-3);
Object.assign(b,{isBoss:true,radius:1.7,dragonActive:true,dragon:new BlackDragon(G.scene),
 h:{setVisible:noop},trail:{u:{uAlpha:{value:0}}},toRecover(t){this.recT=t;this.set('recover');}});
G.flow={boss:b};
const hazards=new DuelHazards(b),art=new DragonDuel(b,hazards);
b.cuePoint=out=>art.cuePoint(out);
b.onParried=o=>art.onParried(o);
const body=b.radius*.85+.36;
function position(r,yaw){p.pos.copy(b.pos).addScaledVector(new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),r);}
function begin(move,r,yaw){
 hits.length=cues.length=contacts.length=0;
 position(r,yaw);b.poise=b.maxPoise=600;art[move]();
}
function tick(dt){
 b.t+=dt;const moveDt=art.combatDelta(dt);hazards.tick(moveDt);art.update(moveDt);art.syncVisual(dt);b.tickCue(dt);
}
function strike(fps){
 for(let i=0;i<fps*2;i++){
  tick(1/fps);
  if(art.active?.step?.landed)return;
 }
 assert.fail('claw failed to land');
}
for(const fps of [20,30,60,120])for(const [move,n] of [['claw',2],['clawTriple',3]]){
 const yaw=fps*.13;
 begin(move,body,yaw);
 for(let i=0;i<fps*6&&art.active;i++)tick(1/fps);
 assert.equal(cues.length,n);assert.equal(hits.length,n,move+' at '+fps+' fps');
 for(let i=0;i<n;i++)assert.ok(Math.abs(contacts[i]-cues[i]-.35)<1/fps+1e-6,'glint timing');
 assert.ok(contacts[0]<.83,'faster first contact');
 assert.equal(new Set(hits.map(h=>h.artSerial)).size,n);
 assert.ok(hits.every(h=>h.keen&&!h.unblockable&&h.from.distanceTo(b.pos)<1e-6));
}
console.log('PASS both forelegs at body contact on all five beats at 20, 30, 60, 120 fps');
for(const [distance,expected] of [[1.805,1],[1.9,1],[2.4,1],[3.1,1],[4.15,1],[4.8,0]]){
 begin('claw',distance,1.27);strike(60);assert.equal(hits.length,expected,'distance '+distance);
}
for(const offset of [Math.PI/2,Math.PI,-Math.PI/2]){
 begin('claw',body,0);
 while(!cues.length)tick(1/60);
 position(body,offset);strike(60);assert.equal(hits.length,0);
}
begin('claw',body,0);
const canceled=art.active.step;
art.reset();art.landClaw(canceled);assert.equal(hits.length,0);
console.log('PASS frontal reach, sidestep after glint, rear clearance and cancellation');
Object.assign(p,{G,vel:V(),W:{},h:{setFlash:noop,setExpression:noop},anim:{play:noop},stats:{hitsTaken:0,block:0,parry:0},
 bladeTip:V(),bladeBase:V(),face:noop,turnParry:noop,setState(s){this.state=s;},duelTarget:()=>b,dirTo:Player.prototype.dirTo,
 syncHud:noop,thorn:noop,refund:noop,gainUlt:noop,canGuard:Player.prototype.canGuard,
 tryHit:Player.prototype.tryHit,resolveLate:Player.prototype.resolveLate});
for(const mode of ['idle','guard','parry','dodge','ult']){
 begin('claw',body,0);
 Object.assign(p,{state:mode==='parry'?'guard':mode,hp:1000,yaw:Math.PI,invuln:mode==='dodge'?.2:0,
   winMul:1,dodgeT:.29,keenAge:mode==='parry'?.1:9,sinceKeen:9,sinceParry:9,parryGrace:0,parryAura:0});
 p.vel.set(0,0,0);
 strike(60);p.resolveLate();
 if(mode==='idle'){assert.equal(p.hp,1000-135*1.15);assert.ok(p.vel.z>0);}
 if(mode==='guard'){assert.equal(p.stats.block,1);assert.ok(p.vel.z>0);}
 if(mode==='parry'){assert.equal(p.stats.parry,1);assert.equal(b.poise,528);}
 if(!['guard','idle'].includes(mode))assert.equal(p.hp,1000);
}
console.log('PASS real Player damage and outward knockback, held guard, timed parry, dodge and ultimate immunity');
art.reset();art.turnCount=1;
art.tactics.pick=(table,d)=>{
 const available=table.filter(x=>d<=(x.near??Infinity)&&d>=(x.far??0)).map(x=>x.name);
 if(d===body)assert.deepEqual(available.sort(),['claw','clawTriple','nova','novaClaw','pillars','slam']);
 if(d===4.8)assert.ok(!available.includes('claw')&&!available.includes('clawTriple')&&available.includes('pillars'));
 return {name:'claw'};
};
art.choose(body);art.choose(4.8);
art.dispose();hazards.dispose();b.dragon.dispose();
console.log('PASS close and distant attack selection');
