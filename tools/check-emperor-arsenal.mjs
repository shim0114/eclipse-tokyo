// node tools/check-emperor-arsenal.mjs
import * as THREE from 'three';
import assert from 'node:assert/strict';
globalThis.THREE=THREE;
const noop=()=>{},gradient=()=>({addColorStop:noop});
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({
  fillRect:noop,createLinearGradient:gradient,createRadialGradient:gradient
})})};
const {EmperorBoss}=await import('../src/game/boss_emperor.js');
const {EMPEROR}=await import('../src/game/duel_roster.js');
const {Player}=await import('../src/game/player.js');
const {PARRY_LEAD}=await import('../src/game/enemies.js');
const {lane,formation}=await import('../src/game/emperor_pattern.js');
const V=(...args)=>new THREE.Vector3(...args);
const hits=[],glints=[];
let frame=0;
const player={pos:V(),get hitPos(){return this.pos;},hp:1000,winMul:1,control:true,
  state:'guard',bladeBase:V(),bladeTip:V(),stats:{parry:0,block:0},gainUlt:noop,refund:noop,
  anim:{play:noop},setState(s){this.state=s;},turnParry:noop,h:{setExpression:noop}};
const stage={groundY:0,cx:0,cz:0,arena:16};
const vfx=new Proxy({cuts:{strike:noop},glint(pos,lead){
  assert(pos.y>=1.7&&pos.y<=1.92);assert.equal(lead,PARRY_LEAD);glints.push(frame);
}},{get:(o,k)=>o[k]||noop});
const G={scene:new THREE.Scene(),stage,player,vfx,flow:{},meta:{gain:noop,count:noop,dyn:()=>1},
  pow:{dmg:1,aura:0,taken:1},audio:{sfx:noop},cam:{shake:noop,impulse:noop,kick:noop},
  hud:{toast:noop,say:noop,setBoss:noop,damage:noop},input:{},post:{u:{uCA:{value:0}}},
  hitStop:noop,slowMo:noop,onEnemyKilled:noop};
player.G=G;
for(const name of ['easy','normal','hard']){
  G.diff={name,dmg:1,hp:1,aggro:name==='hard'?1.3:name==='easy'?.8:1};
  const b=new EmperorBoss(G,0,4.7,EMPEROR);
  b.begin();assert(b.maxPoise>EMPEROR.poise);
  const tick=hz=>{frame++;b.update(1/hz);b.drawFx();};
  function reset(){
    b.clearAttack();b.set('idle');b.cool=1;b.broken=0;b.hp=b.maxHp;b.poise=b.maxPoise;
    player.pos.set(0,0,-5.4);b.place(0,4.7,Math.PI);hits.length=glints.length=frame=0;
    player.tryHit=o=>{hits.push(o);return 'hit';};
  }
  for(const hz of [20,30,60,120])for(const phase of [0,1,2]){
    reset();b.phase=phase;b.barrage();
    const waves=b.waves;
    assert.equal(waves.length,5+3*phase);
    for(let i=0;i<hz*12&&b.state==='barrage';i++){
      tick(hz);
      assert.equal(b.radiance.floor.instanceCount,b.radiance.rays.instanceCount);
      assert(b.radiance.floor.instanceCount<=b.radiance.seal.count);
      if(b.radiance.root.visible){
        let j=0;
        for(const w of waves.filter(w=>w.points&&b.t-w.at<=.47)){
          for(const q of w.points){
            assert(Math.abs(b.radiance.seal.getX(j)-q.x)<1e-5);
            assert(Math.abs(b.radiance.seal.getY(j)-q.z)<1e-5);
            assert(Math.abs(b.radiance.seal.getZ(j)-q.r)<1e-5);
            j++;
          }
        }
        assert.equal(j,b.radiance.floor.instanceCount);
      }
    }
    assert.equal(b.state,'idle');assert(!b.radiance.root.visible);
    assert(waves.every(w=>w.fired&&w.points.length));assert(hits.every(h=>h.unblockable));
    assert.equal(hits.length,[2,4,5][phase]);
    for(const w of waves){
      const basis=lane(stage,player.pos,b.pos);
      assert.deepEqual(w.points,formation(stage,basis,w.pattern,w.beat));
    }
    // A fresh 7 m/s run after a reaction delay clears every formation,
    // both at centre and against the wall, with no i-frames.
    for(const edge of [0,15.5]){
      reset();player.pos.set(0,0,edge);b.barrage();
      for(let i=0;i<hz*12&&b.state==='barrage';i++){
        const opening=b.waves.find(w=>!w.beat&&w.points&&w.pattern===b.waves.filter(z=>!z.beat&&z.points).length-1);
        const f=b.frame,delay=opening.at-.47;
        const d=Math.min(7.7,7*Math.max(0,b.t+1/hz-delay));
        player.pos.set(f.x+d*f.forward.x,0,f.z+d*f.forward.z);
        assert(player.pos.length()<stage.arena-.44);assert(player.pos.distanceTo(b.pos)>1.79);
        tick(hz);
      }
      assert.equal(hits.length,0);
    }
    reset();b.volley();const oldHP=b.hp,parries=player.stats.parry;
    player.tryHit=o=>{
      assert(o.projectile&&!o.unblockable);assert.equal(o.owner,b);
      const cue=glints.at(-1);
      assert(Math.abs((frame-cue)/hz-PARRY_LEAD)<=1/hz+1e-6);
      player.state='guard';player.guardT=(frame-cue)/hz;player.parryAura=0;
      const result=Player.prototype.tryHit.call(player,o);
      assert.equal(result,'parried');hits.push(o);return result;
    };
    let returned=false;
    for(let i=0;i<hz*10&&b.state==='volley';i++){
      tick(hz);
      if(b.returns.length&&!returned){assert.equal(b.hp,oldHP);returned=true;}
    }
    assert(returned);assert.equal(b.state,'idle');assert.equal(b.returns.length,0);
    assert.equal(hits.length,3+phase);assert.equal(player.stats.parry-parries,hits.length);
    assert.equal(b.hp,oldHP-(2+phase)*128-184);assert(b.poise<b.maxPoise);
    reset();b.volley();
    let n=0;
    for(let i=0;i<hz*10&&b.state==='volley';i++){
      tick(hz);
      if(n<glints.length){player.pos.x+=n%2?-3:3;n++;}
    }
    assert.equal(hits.length,0);assert.equal(n,phase+3);
  }
  reset();b.barrage();tick(60);
  const frozen=b.t;G.cinematic=G.flow.ultActive=true;tick(60);
  assert.equal(b.t,frozen);assert(!b.radiance.root.visible);
  G.cinematic=G.flow.ultActive=false;tick(60);assert(b.radiance.root.visible);
  b.breakPoise();assert(!b.radiance.root.visible);
  assert(b.broken<3.25);for(let i=0;i<145;i++)tick(60);assert.equal(hits.length,0);
  reset();b.volley();player.tryHit=()=> 'parried';
  while(!b.returns.length&&frame<100)tick(60);
  assert(b.returns.length);b.breakPoise();assert.equal(b.returns.length,0);
  for(let i=0;i<120;i++)tick(60);assert.equal(b.hp,b.maxHp);
  reset();b.barrage();tick(60);b.kill();assert(!b.radiance.root.visible);
  b.dispose();assert.equal(G.scene.children.length,0);
  console.log('PASS',name,'ordered lanes, escape routes, forecast, reflected volleys, sidestep, interrupt and disposal, 20–120 fps');
}
