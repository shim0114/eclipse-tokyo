// node --no-warnings tools/check-clash.mjs
// Simulate the two outcomes on both animation rigs, with the real mask.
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
const { Animator } = await import('../src/char/anim.js');
const { heroineClips: rivalClips } = await import('../src/char/mikage_original/clips_heroine.js');
const { MikageMask } = await import('../src/char/mikage_mask.js');
const { lockSequence } = await import('../src/game/mikage_clash.js');
const V=(...args)=>new THREE.Vector3(...args);
const scene=new THREE.Scene();
function actor(weapon,rival){
  const rig=new Rig(humanoidDef({soft:true,shoulderW:SUIT_SHOULDER}));
  const h=Object.assign(Object.create(Heroine.prototype),{
    rig,group:new THREE.Group(),weapon,pal:PAL_KAGUYA,head:{set:{uniforms:{}}},scene,
    setExpression:noop,spawnGhost:noop,hair:{}
  });
  h.group.add(rig.root);
  h._sword();
  const anim=rival?new Animator(h,rivalClips()):new PlayerAnimator(h,heroineClips());
  anim.play('ready',{blend:0});anim.update(0);
  const pos=h.group.position;
  return {
    pos,anim,h,phase:0,blades:[],trail:{clear:noop},hp:1000,mask:rival?new MikageMask(h):null,
    place(x,z,yaw){pos.set(x,0,z);h.group.rotation.y=yaw;},
    setState:noop,set:noop,clearInputs:noop,syncHud:noop,dirTo:()=>0
  };
}
// The temple-to-temple visor is a single draw. The illuminated cuts
// follow the archived angle on the new head, including in the split mesh.
function checkVisor(){
  const b=actor('katana',true),m=b.mask;
  const geo=m.mesh.geometry,{position,aData,aShard}=geo.attributes;
  assert(position.count<65536 && geo.index.array.every(i=>i<position.count));
  for(const attrib of Object.values(geo.attributes))assert(attrib.array.every(Number.isFinite));
  const glass=[0,0],sides=new Set();
  for(let i=0;i<position.count;i++){
    sides.add(aShard.getW(i));
    if(aData.getW(i)!==0)continue;
    const x=aData.getX(i),y=position.getY(i),z=position.getZ(i);
    if(aData.getY(i)<1e-4&&Math.abs(x)<=50){
      // Leave her mouth uncovered and the gold rims proud of both cheeks.
      assert(y>1.581 && (y<1.589||y>1.64));
      assert(z>.077);
    }
    if(Math.abs(aData.getZ(i))<1e-5&&Math.abs(x)>12&&Math.abs(x)<68){
      assert(Math.abs(y+.2*Math.abs(position.getX(i))-1.616)<.00025);
      glass[+(x>0)]++;
    }
  }
  assert(glass.every(n=>n>=27));
  assert.equal(sides.size,17);
  m.dispose();
  console.log('PASS visor, two inset lights and 17 shards',position.count,'vertices');
}
checkVisor();
function run(weapon,fps,win){
  const p=actor(weapon,false),b=actor('katana',true);
  p.pos.set(10,0,-3);b.pos.set(13,0,-1);
  let point,pressed=false,prompt=false,broken=0,active=0,worst=0;
  const hud={bars:noop,toast:noop,say:noop,prompt(on){prompt=on;}};
  const cam={target:V(),height:1.2,shake:noop,snapBehind:noop,stopCine:noop,
    play(fn){this.cine=fn;this.cineT=0;},
    followPose(){return {pos:[7,2,3],tgt:[11,1,-2],fov:45};}};
  const attack={pressed};
  const G=b.G={player:p,cam,hud,projectiles:[],camera:{aspect:win?16/9:9/16},
    stage:{cx:0,cz:0,arena:14.5,groundY:0},rawDt:1/fps,input:{b:{attack}},
    post:{u:{uImpact:{}}},audio:{duck:noop,sfx(key){if(key==='maskSplit')broken++;}},
    vfx:{sparks:noop,flare:noop,cuts:{strike:noop},burst:noop,ring:noop,glow(v){point=v.clone();}}};
  const g=lockSequence(b);
  for(let i=0;i<fps*23;i++){
    attack.pressed=!!(win&&prompt&&i%Math.ceil(.11*fps)===0);
    point=null;
    if(g.next(G.rawDt).done)break;
    for(const a of [p,b]){
      a.anim.update(G.rawDt);a.h.group.updateMatrixWorld(true);a.mask?.update(G.rawDt);
      if(point&&a.anim.edgeConstraint){
        active++;
        const base=V(),tip=V();a.h.bladeWorld(base,tip);
        const near=new THREE.Line3(base,tip).closestPointToPoint(point,true,V());
        worst=Math.max(worst,near.distanceTo(point));
      }
    }
    cam.cineT+=G.rawDt;
    const frame=cam.cine(cam.cineT);
    assert([...frame.pos,...frame.tgt,frame.fov].every(Number.isFinite));
  }
  assert.equal(broken,1);assert.equal(b.mask.mesh,null);assert.equal(b.phase,1);
  assert.equal(scene.children.length,0);
  assert(!prompt&&p.control&&!G.cinematic&&!p.anim.edgeConstraint&&!b.anim.edgeConstraint);
  assert.equal(p.hp,win?1000:860);
  assert(active>fps);
  assert(worst<.012,weapon+' at '+fps+' fps, missed by '+worst+'m');
  return worst;
}
for(const weapon of Object.keys(SWORD_FORMS)){
  let worst=0;
  for(const fps of [20,24,30,60,120])for(const win of [true,false])worst=Math.max(worst,run(weapon,fps,win));
  console.log('PASS',weapon,'both outcomes, fracture, controls, contact max mm', (worst*1000).toFixed(2));
}
