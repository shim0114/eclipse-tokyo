// Validate the seven authored contacts on the production rigs.
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.THREE = THREE;
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
// toon.js prepares a reflection texture at import time.
globalThis.document = {
  createElement: () => ({ getContext: () => ({
    fillRect: noop, createLinearGradient: gradient, createRadialGradient: gradient,
  }) }),
};
const { Heroine, SWORD_FORMS } = await import('../src/char/heroine.js');
const { PAL_KAGUYA } = await import('../src/char/palettes.js');
const { SUIT_SHOULDER } = await import('../src/char/suit_body.js');
const { Rig, humanoidDef } = await import('../src/char/rig.js');
const { PlayerAnimator } = await import('../src/char/player_anim.js');

const { heroineClips } = await import('../src/char/clips_heroine.js');
const { buildHand_, GRIP } = await import('../src/char/hands.js');
const V = (...args) => new THREE.Vector3(...args);
const clips=heroineClips();

function actor(weapon, lite = false) {
  // Omit face, clothing and hair. Use the real hand attachment, mesh and
  // local endpoints so changes to proportions or loadouts affect the test.
  const rig = new Rig(humanoidDef({ soft: true, shoulderW: SUIT_SHOULDER }));
  const h = Object.assign(Object.create(Heroine.prototype), {
    weapon, lite, rig, group: new THREE.Group(), pal: PAL_KAGUYA,
  });
  h.group.add(rig.root);
  h._sword();
  h.palmReach = .055;
  h._ownGeo = [];
  h.hands = [null, buildHand_(rig, PAL_KAGUYA, 'L', h.sword2 ? 'fist' : 'open', lite)];
  return { h, pos: h.group.position, anim: new PlayerAnimator(h, clips), bladeBase: V(), bladeTip: V() };
}

function pose(p, dt) {
  p.anim.update(dt);
  p.h.group.updateMatrixWorld(true);
  p.h.bladeWorld(p.bladeBase, p.bladeTip);
}

const {choreograph,Duet,spline,hits,rhythm}=await import('../src/game/zanshin_motion.js');
let tally=0,worst=0,minTip=100,minHeight=100,minActor;
for(const weapon of Object.keys(SWORD_FORMS)){
 const p=actor(weapon);
 const old=p.anim.clips;
 for(const fps of [20,24,30,59.94,60,120,144]){
   for(const [ix,ht] of [1.09356047,1.7,2.9,null,1.12].entries()){
    const raw=1/fps;
    const G={player:p,rawDt:raw,vfx:{sparks:noop,flare:noop,cuts:{strike:noop}},cam:{}};
    const yaw=ix<1?0:ix*2.212, py=7.13;
    const center=V(10,py,19),enemy=ht?{pos:center.clone(),hitHeight:ht,radius:ix===2?2.3:.4}:null;
    const bone=new THREE.Group();
    if (ix===0) {
      bone.position.copy(center).add(V(.021,ht,-.03));
      enemy.h={rig:{b:n=>n==='chest'?bone:null}};
    }
    if(ix===2){enemy.dragonActive=true;enemy.dragon={getChestWorld:out=>out.copy(center).add(V(-.23,ht,.51))};}
    const kit=choreograph(G,p);
    p.h.group.rotation.y=yaw;
    p.anim.play('ultStrike',{blend:0,force:true});
    const pair=new Duet(G,p,enemy,center,yaw);
    for(let j=Math.ceil(142/(60*raw))*60*raw;j<215;j+=60*raw){
      pair.advance(spline(rhythm,j)[0],raw);
      pose(p,raw);pair.contact(p);pair.recoil();
      if(p.bladeTip.y-py<minTip){minTip=p.bladeTip.y-py;minActor=[weapon,j,ht,fps];}
      minHeight=Math.min(minHeight,p.pos.y-py);
      assert.ok(Number.isFinite(p.bladeTip.y));
    }
    pair.restore();kit.restore();
    assert.equal(bone.quaternion.w,1);
    assert.equal(p.anim.clips,old);
    assert.equal(pair.contacts,7);
    assert.deepEqual(pair.hits.map(c=>c[0]),hits);
    worst=Math.max(worst,...pair.hits.map(c=>c[1]));
    tally++;
   }
 }
}
console.log({tally,worst,minTip,minHeight,minActor});
assert.ok(worst<.0001);
