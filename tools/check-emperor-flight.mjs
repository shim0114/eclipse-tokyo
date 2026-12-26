// node tools/check-emperor-flight.mjs
// Run the actual boss, flight effects and rig. Only the surrounding game is stubbed.
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.THREE=THREE;
const noop=()=>{},gradient=()=>({addColorStop:noop});
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({
  fillRect:noop,createLinearGradient:gradient,createRadialGradient:gradient
})})};
const {EmperorBoss}=await import('../src/game/boss_emperor.js');
const {EMPEROR}=await import('../src/game/duel_roster.js');
const modes={
  easy:{hp:.8,dmg:.7,aggro:.8},
  normal:{hp:1,dmg:1,aggro:1},
  hard:{hp:1.25,dmg:1.35,aggro:1.3}
};
const V=(...xyz)=>new THREE.Vector3(...xyz);
const eps=1e-7,close=(a,b)=>Math.abs(a-b)<eps;
const reaction=.22,runSpeed=8.25;
function setup(name,hz,lethal=false){
  const dt=1/hz,hits=[],sounds=[];
  // Offset the arena to expose world-origin or caster-centred collision.
  const stage={cx:4.75,cz:0,groundY:.25,arena:16,addTele:()=>({}),freeTele:noop};
  const rim=stage.arena-.45;
  const player={pos:V(stage.cx,stage.groundY,-5),get hitPos(){return this.pos;},
    control:true,state:'idle',hp:10000,tryHit(hit){hits.push(hit);return 'dodged';}};
  const G={scene:new THREE.Scene(),stage,player,diff:{name,...modes[name]},
    audio:{sfx:s=>sounds.push(s)},cam:{shake:noop,kick:noop},flow:{},
    hud:{setBoss:noop,toast:noop,say:noop,damage:noop},onEnemyKilled:noop,slowMo:noop,
    vfx:new Proxy({cuts:{strike:noop}},{get:(obj,key)=>obj[key]||noop})};
  const boss=new EmperorBoss(G,stage.cx-2,stage.cz+4.7,EMPEROR);
  const tick=(step=dt)=>{boss.update(step);boss.drawFx(step);};
  const place=r=>player.pos.set(stage.cx,stage.groundY,stage.cz+r);
  const cleanup=()=>{boss.dispose();assert.equal(G.scene.children.length,0);};
  boss.begin();
  for(const phase of [1,2]){
    player.target=boss;
    if(lethal&&phase===2){
      assert.equal(boss.phase,1);
      boss.takeHit({dmg:boss.maxHp*2,poise:1,from:player.pos});
      assert(boss.alive);assert.equal(boss.hp,1,'a lethal hit must not bypass the flight');
    }else boss.hp=boss.maxHp*(EMPEROR.phaseThresholds[phase-1]-.01);
    tick();assert.equal(boss.phase,phase);assert.equal(boss.state,'ascend');
    if(phase===2){
      assert(!boss.hittable&&!boss.targetable);assert.notEqual(player.target,boss);
      const hp=boss.hp;
      boss.takeHit({dmg:boss.maxHp,from:player.pos});
      assert.equal(boss.hp,hp,'the final ascent cannot be skipped');
    }
    let elapsed=0;
    while(boss.state==='ascend'&&elapsed<2.5){
      tick();elapsed+=dt;
      if(phase===2)assert(!boss.hittable&&!boss.targetable);
    }
    assert(Math.abs(elapsed-1.75)<=dt+eps);
    assert.equal(boss.state,phase===1?'idle':'flight');
  }
  const flight=boss.flight;
  assert.equal(flight.waves.length,5);
  const hp=boss.hp;
  boss.takeHit({dmg:boss.maxHp,poise:boss.maxPoise,from:player.pos});
  assert.equal(boss.hp,hp);assert.equal(boss.state,'flight');
  const inner=Math.max(...flight.waves.map(w=>w.inner));
  const outer=Math.min(...flight.waves.map(w=>w.outer));
  assert(inner>outer,'a stationary player must not be safe in all five bands');
  for(const [i,w] of flight.waves.entries()){
    assert(w.inner>=0&&w.outer>w.inner&&w.inner<rim);
    assert(w.at>(i?flight.waves[i-1].at:1.12));
  }
  assert(flight.end>=flight.waves[4].at+1.08-eps);
  return {name,hz,dt,G,boss,flight,hits,sounds,player,stage,rim,place,tick,cleanup};
}

function run(name,hz,scenario){
  const {dt,G,boss,flight:f,hits,player,stage,rim,place,tick,cleanup}=setup(name,hz);
  const running=scenario==='centre'||scenario==='rim';
  let radius=scenario==='rim'?rim:0;
  place(radius);
  let seen=null,noticed=0,checked=0,hover=false,descending=false;
  const warnings=new Set();
  const {root}=boss.tide,ground=root.children[0];
  const {root:columns,floor,rays,seal}=boss.radiance;
  const {beat,radii}=ground.material.uniforms;
  assert(!boss.tide.pointer,'no overhead marker');
  assert(ground.geometry instanceof THREE.PlaneGeometry);
  assert(!root.visible,'no warning before the first band');
  for(let frame=0;frame<hz*30&&boss.state==='flight';frame++){
    assert(!boss.hittable&&!boss.targetable);
    assert(close(boss.t,f.elapsed));
    assert(f.height>=0&&f.height<=1&&f.landing>=0&&f.landing<=1);
    if(f.elapsed>=1.12&&f.elapsed<f.waves[0].at&&f.height>.99){
      hover=true;
      assert(boss.M.root.position.y>stage.groundY+8);
    }
    if(f.landing>0&&f.height<.9)descending=true;
    const w=f.band;
    if(!w?.fired)assert(!columns.visible,'no pillars before impact or during a new warning');
    if(w&&!w.fired){
      // The actual ground shader must follow the live band and its clock.
      assert(root.visible&&ground.visible);
      assert(close(beat.value.x,(f.elapsed-w.warning)/(w.at-w.warning)));
      assert(close(beat.value.y,f.elapsed-w.at)&&close(beat.value.z,f.elapsed));
      if(seen!==w){
        seen=w;noticed=f.elapsed;warnings.add(w);
        root.traverse(m=>{if(m.isMesh)assert(m.material.depthTest,'no screen overlays');});
        assert.deepEqual(radii.value.toArray(),[w.inner,w.outer,stage.arena]);
        const centre=ground.getWorldPosition(V());
        assert(close(centre.x,stage.cx)&&close(centre.z,stage.cz));
        assert(centre.y>=stage.groundY&&centre.y<stage.groundY+.1);
        assert(noticed>=w.warning-eps&&noticed<=w.warning+dt+eps);
        if(warnings.size===1){
          const time=boss.t,h=f.height,n=hits.length;
          G.cinematic=true;tick(.63);G.cinematic=false;
          G.flow.ultActive=true;tick(.23);assert(!boss.tide.root.visible);
          G.flow.ultActive=false;tick(0);assert(boss.tide.root.visible);
          assert.equal(boss.t,time);assert.equal(f.elapsed,time);
          assert.equal(f.height,h);assert.equal(hits.length,n);
        }
      }
      if(running){
        // No lookahead, dash, i-frames or aim assistance. Wait for a visible
        // warning, then run to the nearest point just inside the safe band.
        const span=Math.max(0,Math.min(dt,f.elapsed+dt-noticed-reaction));
        const goal=Math.max(w.inner+.08,Math.min(rim,w.outer-.08,radius));
        const move=Math.min(runSpeed*span,Math.abs(goal-radius));
        radius+=Math.sign(goal-radius)*move;
      }else if(scenario==='outside')radius=w.inner>0?0:rim;
      else radius=scenario==='inner'?w.inner:w.outer;
      place(radius);
    }
    const n=hits.length;
    tick();
    const count=f.waves.filter(w=>w.fired).length;
    if(count!==checked){
      assert.equal(count,checked+1);
      const wave=f.waves[checked++];
      assert(warnings.has(wave),'damage must follow an announced band');
      assert(Math.abs(f.elapsed-wave.at)<=dt+eps);
      assert(root.visible&&beat.value.x===1&&close(beat.value.y,f.elapsed-wave.at));
      // Only the normal attack's columns should accompany the tide seal.
      assert(columns.visible&&rays.instanceCount>0&&rays.instanceCount<=seal.count);
      assert.equal(floor.instanceCount,0);
      let inside=false,outside=false;
      for(let i=0;i<rays.instanceCount;i++){
        const d=Math.hypot(seal.getX(i)-stage.cx,seal.getY(i)-stage.cz),r=seal.getZ(i);
        assert(r>0&&close(seal.getW(i),f.elapsed-wave.at));
        if(d+r<=wave.inner+1e-5)inside=true;
        else {assert(d-r>=wave.outer-1e-5,'pillar overlaps refuge');outside=true;}
      }
      assert(inside&&outside,'both danger zones need pillars');
      const context=[name,hz,scenario,checked,radius,wave.inner,wave.outer].join(' / ');
      if(scenario==='outside'){
        assert.equal(hits.length-n,1,context);
        const hit=hits[n];
        assert(hit.unblockable&&hit.dmg>0&&hit.owner===boss);
      }else{
        assert(radius>=wave.inner-eps&&radius<=wave.outer+eps,context);
        assert.equal(hits.length,n,context);
      }
    }else assert.equal(hits.length,n,'no lingering damage');
  }
  assert.equal(checked,5);assert.equal(warnings.size,5);
  assert(hover&&descending,'must climb, hover and land');
  assert.equal(boss.state,'idle');assert(boss.hittable&&boss.targetable);
  assert(close(boss.pos.y,stage.groundY));assert.equal(boss.phase,2);
  assert(boss.pos.distanceTo(f.home)<eps);assert(!boss.flight&&!root.visible&&!columns.visible);
  if(scenario==='centre'){
    let attacked=false;
    for(let i=0;i<12*hz;i++){
      tick();assert(!['ascend','flight'].includes(boss.state),'only one final flight');
      if(boss.state!=='idle')attacked=true;
    }
    assert(attacked,'normal ground attacks resume');
  }
  cleanup();
}
function departure(hz){
  const {G,boss,player,tick,sounds,cleanup}=setup('normal',hz,true);
  const fullSize=()=>{
    for(const part of [boss.M.root,boss.M.hips])assert.deepEqual(part.scale.toArray(),[1,1,1]);
  };
  const teleports=()=>sounds.filter(s=>s==='teleport').length;
  for(let i=0;i<hz*30&&boss.state==='flight';i++){
    assert(boss.alive&&boss.hp>=1);tick();
  }
  assert.equal(boss.state,'idle');
  boss.holdDefeat=true;
  boss.takeHit({dmg:1,poise:1,from:player.pos});
  assert(!boss.alive,'the first hit after landing can finish the fight');
  G.cinematic=true;
  for(let i=0;i<4*hz;i++){
    tick();fullSize();assert(boss.M.root.visible);
  }
  assert.equal(boss.deadT,0);assert.equal(teleports(),0);
  boss.holdDefeat=false;
  for(let i=0;i<2*hz;i++){
    tick();fullSize();
    const departed=boss.deadT>=.6016;
    assert.equal(boss.M.root.visible,!departed);
    assert.equal(boss.gate.root.visible,boss.deadT<1.28);
    assert.equal(teleports(),departed?1:0);
  }
  assert.equal(teleports(),1);cleanup();
}

for(const hz of [20,60,120]){
  for(const name of Object.keys(modes)){
    for(const route of ['centre','rim','inner','outer','outside'])run(name,hz,route);
    console.log('PASS',name,hz+' fps: ascent, five bands, inclusive edges, stationary risk, running routes and recovery');
  }
  departure(hz);
}
for(const cancel of ['kill','dispose']){
  const {G,boss,tick,hits,cleanup}=setup('normal',60);
  const columns=boss.radiance.root;
  while(!boss.flight.band?.fired&&boss.t<5)tick();
  assert(columns.visible);
  G.flow.ultActive=true;tick(.23);assert(!columns.visible);
  G.flow.ultActive=false;tick(0);assert(columns.visible);
  if(cancel==='kill'){
    const n=hits.length;boss.kill();
    assert(!columns.visible);
    for(let i=0;i<180;i++)tick();
    assert.equal(hits.length,n);assert(!boss.targetable&&!boss.hittable);
  }
  cleanup();
}
console.log('PASS cinematic pause, lethal hit clamp, full-scale teleport, mid-flight cancellation and cleanup');
