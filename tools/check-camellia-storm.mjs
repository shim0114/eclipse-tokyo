// node tools/check-camellia-storm.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.THREE=THREE;
const noop=()=>{},gradient=()=>({addColorStop:noop});
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({
  fillRect:noop,createLinearGradient:gradient,createRadialGradient:gradient
})})};
const {Enemy}=await import('../src/game/enemies.js');
const {ScarletDuel}=await import('../src/game/duel_blade.js');
const {DuelHazards}=await import('../src/game/duel_hazards.js');
const {Player}=await import('../src/game/player.js');
const {CRYSTAL}=await import('../src/game/duel_crystal.js');

let seed=73841;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const V=(...args)=>new THREE.Vector3(...args),hits=[];
const p={pos:V(),yaw:0,control:true,hp:1000,state:'idle',get hitPos(){return this.pos;},
  tryHit(o){hits.push(o);return 'dodged';}};
const G=p.G={scene:new THREE.Scene(),player:p,stage:{groundY:0,cx:0,cz:0,arena:16},
  cam:{loftT:0,shake:noop},audio:{sfx:noop},flow:{},hud:{toast:noop,sayQ:[],say:noop},
  slowMo:noop,vfx:new Proxy({},{get:()=>noop}),diff:{name:'normal',dmg:1,aggro:1},
  pow:{dodgeWin:1},qname:'low'};
const b=new Enemy(G,'rival',0,0),hz=new DuelHazards(b);
Object.assign(b,{isBoss:true,hittable:true,duel:{id:'tsubaki',damage:1},hitN:0,nAtk:0,
  poise:90000,maxPoise:90000,speed:3.6,anim:{play:noop},h:{spawnGhost:noop,
    bladeWorld(a,z){a.set(0,1,0);z.set(0,1,1);}},bark:noop,fast:()=>1});
const art=b.art=new ScarletDuel(b,hz),storm=art.storm;
b.cuePoint=out=>art.cuePoint(out);
function reset(phase=0){
  b.phase=phase;b.set('idle');b.broken=0;b.cool=20;b.pos.set(0,0,0);b.yaw=0;p.pos.set(0,0,3);
  art.onPhase();hits.length=0;
}
function tick(dt){
  b.t+=dt;b.cool-=dt;hz.tick(dt);art.update(dt);b.tickCue(dt);
}
reset();storm.cut();assert.equal(storm.drops.length,1);
const mark=storm.drops[0],initial=mark.origin.clone();
p.pos.set(initial.x>0?-6:6,0,0);tick(.17);
assert.deepEqual(mark.origin,initial);
assert(Math.abs(storm.fx.target.getX(0)-initial.x)<1e-6);
assert(Math.abs(storm.fx.target.getZ(0)-initial.z)<1e-6);
assert(Math.abs(storm.fx.target.getW(0)-mark.r)<1e-6);
G.cinematic=true;tick(1);assert.equal(mark.age,.17);assert(!storm.fx.root.visible);
G.cinematic=false;tick(.8);assert.equal(hits.length,0);
p.pos.copy(initial);tick(.1);assert.equal(hits.length,0,'no late hit after returning to circle');
reset();storm.cut(true);assert.equal(storm.drops.length,3);
assert(storm.drops[0].heavy);assert(storm.drops[0].r>mark.r);
const primary=storm.drops[0];
p.pos.copy(primary.origin);
const outcome=p.tryHit;
p.state='dodge';p.invuln=.2;p.dodgeT=.31;p.winMul=1;
p.tryHit=o=>{const result=Player.prototype.tryHit.call(p,o);assert.equal(result,'dodged');return outcome.call(p,o);};
tick(primary.wind-.01);assert.equal(hits.length,0);tick(.04);assert.equal(hits.length,1);
p.state='idle';p.invuln=0;p.tryHit=outcome;tick(.23);
assert.equal(hits.filter(h=>h.from===primary.origin).length,1);
assert(hits[0].unblockable);
console.log('PASS fixed warning, cinematic pause, normal and heavy cuts, dodge without retries');

// Garden seeds carry one damage event, even when the player dodges and the
// shared damage lock would allow an accidental second attempt that frame.
reset();
const site=art.garden.plant({x:0,z:3,warn:.78,life:1,damage:73,quiet:true});
storm.seed(site,CRYSTAL.radius+.3);tick(.47);
assert.equal(storm.drops[0].age,site.age);assert.equal(storm.drops[0].origin,site.root.position);
tick(.32);assert.deepEqual(hits.map(h=>h.dmg),[73]);
art.garden.clear();tick(.01);assert.equal(storm.drops.length,0);
console.log('PASS garden owns seed timing and damage');

// Same rolls on a translated arena must produce the same marks regardless of
// where the player stands or runs. Neither chasing nor excluding her is random.
const {stage}=G;
stage.cx=13.5;stage.cz=-8.625;
function pattern(kind,phase,roll,running){
  reset(phase);seed=roll;
  b.pos.set(stage.cx+2,0,stage.cz-3);
  const t=roll*.67;
  p.pos.set(stage.cx+(running?13*Math.cos(t):-4),0,stage.cz+(running?13*Math.sin(t):5));
  p.vel=running?V(-8*Math.sin(t),0,8*Math.cos(t)):V();
  p.state=running?'run':'idle';p.yaw=running?-t:0;
  if(kind==='ground')art.crystalArray();
  else if(kind==='aerial')art.sow({from:[b.pos.x,b.pos.z]});
  else if(kind==='shower')storm.shower();
  else if(kind==='slam')storm.slam();
  else storm.cut(kind==='heavy');
  for(const [i,d] of storm.drops.entries()){
    const {x,z}=d.origin;
    assert(Math.hypot(x-stage.cx,z-stage.cz)+d.r<=stage.arena+1e-8,kind+' complete mark inside arena');
    for(const prev of storm.drops.slice(0,i))
      assert(d.origin.distanceTo(prev.origin)>=d.r+prev.r,kind+' distinct warning circles');
  }
  const positions=kind==='ground'?art.garden.items.map(s=>s.root.position):storm.drops.map(d=>d.origin);
  return positions.map(({x,z})=>[x-stage.cx,z-stage.cz]);
}
for(const kind of ['cut','heavy','slam','shower','aerial','ground']){
  const points=[];
  for(let i=0;i<180;i++){
    const phase=kind==='shower'?1+i%2:i%3,roll=(i*2654435761+7747)>>>0;
    const marks=pattern(kind,phase,roll,false);
    assert.deepEqual(pattern(kind,phase,roll,true),marks,kind+' must not use the player as an anchor');
    const expected={cut:phase===2?2:1,heavy:3,slam:3+phase,shower:phase===2?4:2,
      aerial:9+3*phase,ground:8+3*phase};
    assert.equal(marks.length,expected[kind],kind+' mark count');
    assert(marks.every(([x,z])=>Math.hypot(x,z)<=stage.arena),kind+' inside arena');
    points.push(...marks);
  }
  // Ground crystals can cluster around the swordswoman. Falling crystals
  // should fill the disc by area, not favour its centre or a single sector.
  if(kind==='ground')continue;
  const quadrants=[0,0,0,0];
  let square=0,outer=0;
  for(const [x,z] of points){
    quadrants[+(x>0)+2*(z>0)]++;
    const r=Math.hypot(x,z)/stage.arena;
    square+=r*r;if(r>.74)outer++;
  }
  const mean=square/points.length;
  assert(mean>.35&&mean<.57,kind+' area distribution: '+mean);
  assert(outer>.17*points.length,kind+' reaches the outer arena');
  assert(quadrants.every(n=>n>.14*points.length&&n<.36*points.length),kind+' covers all quadrants');
}
function passiveRun(moving){
  reset(2);seed=88429;b.pos.set(stage.cx,0,stage.cz);
  p.state=moving?'run':'idle';p.vel.set(0,0,0);p.yaw=0;
  const marks=[];
  for(let i=0;i<300;i++){
    const a=moving?i/60:0;
    p.pos.set(stage.cx+8*Math.sin(a),0,stage.cz+8*Math.cos(a));
    const before=storm.beat;
    tick(1/60);
    if(storm.beat!==before)marks.push(storm.drops.filter(d=>d.age===0).map(d=>d.origin.toArray()));
  }
  assert(marks.length>=8&&marks.every(row=>row.length===4));
  return marks;
}
assert.deepEqual(passiveRun(false),passiveRun(true),'rain must not track a moving player');
stage.cx=stage.cz=0;p.state='idle';p.vel.set(0,0,0);p.yaw=0;
console.log('PASS arena-wide random strikes, translated centre, and identical rolls for moving and stationary players');

const log={cut:[],slam:[],seed:[]};
for(const key of Object.keys(log)){
  const fn=storm[key].bind(storm);
  storm[key]=(...args)=>{log[key].push(args);return fn(...args);};
}
function start(phase){
  reset(phase);for(const list of Object.values(log))list.length=0;
}
let parry=false;
b.strike=(r,a,d,o)=>{if(parry)art.onParried(o);return parry?'parried':'miss';};
const strings=['rose','crossing','breaker','crown','crystalArray','petalDance','crystalStep',
  'shieldBash','leap','knightCharge','counter','timeout'];
for(const fps of [20,60,120])for(const phase of [0,1,2]){
  const run=()=>{for(let i=0;i<fps*16&&art.active;i++)tick(1/fps);assert(!art.active);};
  for(parry of [true,false])for(const move of strings){
    start(phase);
    if(move==='counter'){art.camelliaStance();art.onBlocked({from:p.pos});}
    else if(move==='timeout'){
      art.camelliaStance();for(let i=0;i<fps*4&&!art.sequence;i++)tick(1/fps);
    }else art[move]();
    let steps=art.sequence.steps.filter(s=>!s.feint);
    if(parry&&move==='knightCharge')steps=steps.slice(0,1);
    run();
    assert.deepEqual(log.cut.map(([heavy])=>!!heavy),
      steps.map(s=>!!(s.red||s.leap||s.clip==='scarletBreak')),move+' phase '+phase);
  }
  start(phase);art.cometLine();run();assert.equal(log.cut.length,phase+1);
  start(phase);art.choose(3);assert.equal(art.lastPattern,'sky');run();
  assert(log.seed.length>0);assert.equal(log.slam.length,1);assert.deepEqual(log.cut,[[true]]);
  art.choose(3);assert.notEqual(art.lastPattern,'sky');art.reset();
  art.choose(3);assert.equal(art.lastPattern,'sky');
}
console.log('PASS sword strings, counters, feints, misses, parries, comet and aerial slam at 20/60/120 fps');

const counts=[];
for(const phase of [0,1,2]){
  reset(phase);tick(.17);const before=storm.beat,first=storm.drops[0];
  if(phase)p.pos.copy(first.origin);
  art.onBreak();b.broken=4;b.set('broken');
  for(let i=0;i<180;i++)tick(1/60);
  counts.push(storm.beat);
  if(phase){
    assert(before>0&&storm.beat>before);
    assert(hits.some(h=>h.from===first.origin),'the announced mark still lands through knockdown');
    assert(storm.fx.root.visible);
  }
  else assert.equal(hits.length,0);
  art.onPhase();assert(!storm.fx.root.visible);assert.equal(storm.drops.length,0);
}
assert.equal(counts[0],0);assert(counts[2]>counts[1]);
reset(2);tick(.3);b.alive=false;tick(.03);assert(!storm.fx.root.visible);assert.equal(storm.drops.length,0);
art.onEnd();art.dispose();hz.dispose();assert.equal(G.scene.children.length,0);
console.log('PASS rain continues through knockdown, increases in phase three and clears on exit');
