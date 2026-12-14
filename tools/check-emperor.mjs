// Verify the story finale with the same tick-locked cues as Enemy.
import * as THREE from 'three';
import assert from 'node:assert/strict';
globalThis.THREE=THREE;
const noop=()=>{},gradient=()=>({addColorStop:noop});
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({
  fillRect:noop,createLinearGradient:gradient,createRadialGradient:gradient
})})};
const {EmperorBoss}=await import('../src/game/boss_emperor.js');
const {PARRY_LEAD}=await import('../src/game/enemies.js');
const {DUELISTS, EMPEROR:d}=await import('../src/game/duel_roster.js');
assert.equal(d.id,'emperor');
assert.deepEqual(DUELISTS.map(b=>b.id),['mikage','tsubaki','shizuru','nagi','astraya']);
for(const hz of [20,30,60,120]){
  let t=0,last=-1,guard=0,dodge=0,broken=0,dead=0,phases=0;
  const active=new Set();
  const stage={groundY:0,cx:0,cz:0,arena:15,
    addTele(x,z,r){const tele={x,z,r};active.add(tele);assert(active.size<=5);return tele;},
    freeTele(tele){assert(active.delete(tele));}};
  const player={
    pos:new THREE.Vector3(0,0,-5.4),get hitPos(){return this.pos;},
    tryHit(o){
      assert(o.dmg>0);
      if(o.unblockable){dodge++;return 'dodged';}
      assert(last>=0);assert(Math.abs((t-last)/hz-PARRY_LEAD)<1/hz+.00001);
      last=-1;guard++;return 'parried';
    }
  };
  const vfx=new Proxy({
    cuts:{strike:noop},glint(pos){assert(Number.isFinite(pos.length()));last=t;}
  },{get:(obj,key)=>obj[key]||noop});
  const G={scene:new THREE.Scene(),stage,player,audio:{sfx:noop},cam:{shake:noop},
    hud:{toast:noop,say(){phases++;},damage:noop,setBoss:noop},vfx,slowMo:noop,
    diff:{hp:1,dmg:1,aggro:1},onEnemyKilled(){dead++;}};
  const b=new EmperorBoss(G,0,4.7,d);
  b.place(0,4.7,Math.PI);b.sync(.04);b.begin();
  assert(b.alive&&b.hittable&&b.targetable);
  let br=false;
  for(t=0;t<hz*67;t++){
    if(t===hz*17)b.hp=.61*b.maxHp;
    if(t===hz*35)b.hp=.28*b.maxHp;
    b.update(1/hz);b.drawFx(1/hz);
    if(b.broken>0&&!br)broken++;
    br=b.broken>0;
    assert(Number.isFinite(b.pos.length()));
    assert(Number.isFinite(b.M.staff.rotation.x));
  }
  assert.equal(b.phase,2);assert.equal(phases,2);assert(guard>=12&&dodge>=3&&broken>=1);
  b.clearAttack();b.set('sun');b.sun();assert(active.size>0);
  b.takeHit({dmg:b.maxHp,poise:25,from:player.pos,heavy:true});
  assert.equal(active.size,0);assert.equal(dead,1);assert(!b.hittable&&!b.alive);
  b.sync(1.5);assert(!b.M.root.visible);b.dispose();assert.equal(G.scene.children.length,0);
  console.log('PASS',hz+' fps',guard,'perfect parries',dodge,'pillars',broken,'poise breaks, both transitions and defeat');
}

// No parry or stagger in this pass. Each complete sequence, including
// the five-stroke judgment, must be both visible and answerable.
const levels={
  easy:{hp:.8,dmg:.7,aggro:.8},
  normal:{hp:1,dmg:1,aggro:1},
  hard:{hp:1.25,dmg:1.35,aggro:1.3}
};
for(const [name,settings] of Object.entries(levels)){
  const active=new Set(),hits=[],cues=[];
  let now=0;
  const player={
    pos:new THREE.Vector3(0,0,3.2),get hitPos(){return this.pos;},
    tryHit(hit){hits.push({time:now,...hit});return 'hit';}
  };
  const G={
    scene:new THREE.Scene(),player,diff:{name,...settings},
    stage:{groundY:0,cx:0,cz:0,arena:16,addTele(x,z,r){
      const mark={x,z,r};active.add(mark);assert(active.size<=5);return mark;
    },freeTele(mark){assert(active.delete(mark));}},
    audio:{sfx:noop},cam:{shake:noop},hud:{setBoss:noop,say:noop,toast:noop},
    vfx:new Proxy({cuts:{strike:noop},glint(pos,lead){
      assert(pos.y>=1.7&&pos.y<=1.92,'parry cue at eye level');
      assert.equal(lead,PARRY_LEAD);cues.push(now);
    }},{get:(o,k)=>o[k]||noop})
  };
  const b=new EmperorBoss(G,0,0,d);
  const tick=hz=>{now+=1/hz;b.update(1/hz);b.drawFx();};
  const reset=()=>{
    b.clearAttack();b.set('idle');b.step=0;b.cool=1;b.place(0,0,0);
    player.pos.set(0,0,3.2);hits.length=cues.length=0;
  };
  b.begin();
  for(const hz of [20,30,60,120]){
    for(const phase of [0,1,2]){
      for(const pattern of ['staff','seal']){
        reset();b.phase=phase;b.set(pattern);b.wind();
        const tip=new THREE.Vector3(),impact=new THREE.Vector3(0,1.05,3.20);
        let trailSeen=false;
        for(let i=0;i<hz*10&&b.state!=='idle';i++){
          const before=hits.length;
          tick(hz);
          if(pattern==='staff'){
            if(!b.cueFired)assert(!b.trail.samples.length);
            if(b.trail.mesh.geometry.drawRange.count>0)trailSeen=true;
            if(before!==hits.length){
              b.M.tip.getWorldPosition(tip);
              assert(tip.distanceTo(impact)<.25,'staff and hit point agree');
            }
          }
        }
        assert.equal(trailSeen,pattern==='staff');
        assert.equal(b.state,'idle');
        assert.equal(hits.length,phase+(pattern==='staff'?3:2));
        assert.equal(cues.length,hits.length);
        hits.forEach((hit,i)=>{
          assert(Math.abs(hit.time-cues[i]-PARRY_LEAD)<1/hz+.00001);
          assert.equal(hit.judgment,pattern==='staff'&&i===hits.length-1);
          assert(hit.dmg>0&&hit.dmg<500);
          if(i)assert(hit.time-hits[i-1].time>.5);
        });
        if(pattern==='staff'){
          assert(hits.at(-1).dmg>hits[0].dmg);
          assert(hits.at(-1).time-hits.at(-2).time>hits[1].time-hits[0].time+.33);
        }
      }
    }
    reset();b.phase=2;b.set('sun');b.sun();
    assert.equal(active.size,5);tick(hz);
    const frozen=b.t;
    G.cinematic=true;for(let i=0;i<hz;i++)tick(hz);
    assert.equal(b.t,frozen);assert.equal(hits.length,0);G.cinematic=false;
    for(let i=0;i<hz*3&&!b.eclipse;i++)tick(hz);
    assert(b.eclipse);assert.equal(hits.length,1);assert(hits[0].unblockable);
    assert.equal(active.size,1);
    // Walk from a stationary start, including 250 ms to react. A
    // standard run is 8.25 m/s; even a 5 m/s walk must reach safety.
    for(const destination of [0,5.2,10]){
      reset();b.set('sun');player.pos.set(0,0,15);b.sun(true);
      for(let i=0;i<hz*3&&b.state==='sun';i++){
        const walk=destination>8?8.25:5;
        if(b.t>.25)player.pos.z=Math.max(15-destination,player.pos.z-walk/hz);
        tick(hz);
        assert(b.light.rays.count<=10);
      }
      assert.equal(hits.length,destination===5.2?0:1);
      if(hits.length)assert(hits[0].unblockable&&hits[0].dmg<500);
      assert.equal(active.size,0);assert(!b.light.root.visible);
    }
  }
  b.dispose();assert.equal(G.scene.children.length,0);
  console.log('PASS',name,'all volleys, delayed finishers, ring boundaries, pause and escape at 20/30/60/120 fps');
}
