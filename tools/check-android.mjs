// Run with node tools/check-android.mjs, then add --low to verify the
// simplified shells. Uses the game rigs, mesh kit and animation clips.
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.THREE=THREE;
const low=process.argv.includes('--low');
globalThis.window={__G:{qname:low?'low':'high'}};
const gradient=()=>({addColorStop(){}});
const context=new Proxy({
  createLinearGradient:gradient, createRadialGradient:gradient,
  measureText:()=>({width:24})
},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const {Android,ANDROID_TYPES}=await import('../src/char/android.js');
const {MachineAnimator}=await import('../src/char/machine_motion.js');
const {CH}=await import('../src/char/anim.js');
const {androidClips}=await import('../src/char/clips_android.js');
const scene=new THREE.Scene(),clips=androidClips(),p=new THREE.Vector3();
const idle={shield:'shIdle',heavy:'hvIdle',ninja:'njIdle',gunner:'aimIdle',sniper:'aimIdle',elite:'guard'};
for(const key of Object.keys(ANDROID_TYPES)){
  const actor=new Android(scene,key),model=actor.mesh,geo=model.geometry;
  const {position,skinIndex,skinWeight,normal}=geo.attributes;
  for(const a of Object.values(geo.attributes)){
    assert.equal(a.count,position.count);
    assert(a.array.every(Number.isFinite),key+' has non-finite vertex data');
  }
  assert(geo.index.array.every(v=>v<position.count),key+' index out of range');
  assert.equal(geo.index.count%3,0);
  assert.equal(geo.groups.length,low?1:2);
  for(const group of geo.groups)assert.equal(group.count,geo.index.count);
  const used=new Set();
  for(let i=0;i<position.count;i++){
    const n=p.fromBufferAttribute(normal,i).length();
    assert(n>.99&&n<1.01,key+' invalid normal at '+i);
    const a=skinIndex.getX(i),b=skinIndex.getY(i);
    assert(a<model.skeleton.bones.length&&b<model.skeleton.bones.length);
    const u=skinWeight.getX(i),v=skinWeight.getY(i);
    assert(u>=0&&v>=0&&Math.abs(u+v-1)<1e-6);
    if(u)used.add(a);
    if(v)used.add(b);
  }
  for(const name of ['head','chest','neck','bellows','hips','kneeL','elbowR']){
    assert(used.has(actor.rig.index[name]),key+' missing '+name);
  }
  for(const suffix of ['L','R']){
    if(key==='ninja'){
      for(const name of ['toe','foot','hand','thumb','digit0']) assert(!used.has(actor.rig.index[name+suffix]),'grounded geometry on a flying unit');
      for(const name of ['shin','farm']) assert(used.has(actor.rig.index[name+suffix]));
      assert(!actor.blade && actor.weapon.parent===actor.rig.b('farmR'));
    }else{
      for(const name of ['toe','foot']) assert(used.has(actor.rig.index[name+suffix]),key+' missing '+name+suffix);
    }
  }
  if(key==='ninja'){
    // Check the actual rig-space edge, not just the animation marker.
    // The forearm is curved so a line from elbow to tip misses the cue.
    scene.updateMatrixWorld(true);
    const arm=actor.rig.index.farmR;
    const near=point=>{
      const local=point.clone().applyMatrix4(actor.weapon.matrixWorld);
      actor.group.worldToLocal(local);
      let best=Infinity;
      for(let i=0;i<position.count;i++){
        if(skinIndex.getX(i)===arm)best=Math.min(best,p.fromBufferAttribute(position,i).distanceTo(local));
      }
      return best;
    };
    assert(near(actor.tipLocal)<.001,'parry tip off blade');
    assert(near(actor.flashLocal)<.002,'glint off the curved inlay');
  }
  if(key==='gunner')actor.gripLocal=[0,.4,.03];
  const unit={G:{vfx:{sparks(){}}},model:actor,kind:key,alive:true,yaw:0,pos:new THREE.Vector3()};
  const animator=new MachineAnimator(unit,clips);
  unit.idleClip=idle[key]||'idle';
  for(const pose of [idle[key]||'idle','walk','strike','hit']){
    assert(clips[pose]);
    animator.play(pose,{blend:0});
    for(let j=0;j<7;j++){
      if(pose==='walk')unit.pos.z+=.28;
      animator.update(clips[pose].dur/7);
      if(pose==='walk'&&actor.gripLocal)assert.equal(animator.pose[CH.indexOf('lg')*3],1);
      actor.post(1/60);
      scene.updateMatrixWorld();
      model.skeleton.update();
      assert(model.skeleton.boneMatrices.every(Number.isFinite));
      for(let v=0;v<position.count;v+=47){
        p.fromBufferAttribute(position,v);
        model.boneTransform(v,p);
        assert(p.length()<4,key+' unstable vertex at '+v+' in '+pose);
      }
    }
  }
  const twin=new Android(scene,key);
  assert.equal(geo,twin.mesh.geometry);
  assert.notEqual(actor.rig,twin.rig);
  twin.dispose();actor.dispose();assert.equal(scene.children.length,0);
  console.log('PASS',key,position.count,'vertices,',geo.index.count/3,'triangles');
}

// Fly a circuit, vanish, strike twice at the original interval, recover.
// With a stationary target the two forearm points should cross the player
// capsule on the same frames on which the controller calls tryHit.
const {NinjaEnemy}=await import('../src/game/enemy_ninja.js');
const V=()=>new THREE.Vector3(),noop=()=>({});
for(const fps of [20,24,30,60,120])for(const parry of [false,true]){
  const point=V(),base=V(),target=V(),glints=[],strikes=[];
  const G={
    scene,stage:{groundY:0,arena:14,cx:0,cz:0},time:0,diff:{hp:1,dmg:1,aggro:1},
    tokens:{melee:0},tokenMax:{melee:1},enemies:[],
    vfx:{glint:p=>{assert.ok(p.toArray().every(Number.isFinite));glints.push(G.time);},
      sparks:noop,flare:noop,burst:noop,arc:noop,ring:noop,beam:noop},
    audio:{sfx:noop},hud:{say:noop,toast:noop},
    player:{pos:target,hitPos:target,yaw:0,tryHit({owner}){
      owner.model.weaponWorld(base,point);
      assert(Math.hypot(point.x,point.z)<.26 && point.y>.54 && point.y<1.65,'flight strike off target');
      strikes.push(G.time);
      return parry?'parried':'hit';
    }}
  };
  const unit=new NinjaEnemy(G,0,-4);
  unit.cool=2.88;
  G.enemies.push(unit);
  const rig=unit.model.rig;
  for(let i=0;i<fps*7.49;i++){
    G.time+=1/fps;
    unit.update(1/fps);
    for(const side of ['L','R']){
      point.copy(rig.b('foot'+side).position).normalize().multiplyScalar(.605).applyMatrix4(rig.b('shin'+side).matrixWorld);
      assert(point.y>.155,'flight tip touched floor at '+fps+' fps in '+unit.state);
    }
    assert(unit.anim.feet.every(f=>!f.bound));
    if(strikes.length===2 && unit.t>.28)break;
  }
  assert.equal(unit.state,parry?'broken':'out');
  assert.equal(strikes.length,2);
  assert.equal(glints.length,2);
  for(let i=0;i<2;i++)assert(Math.abs(strikes[i]-glints[i]-.35)<1/fps);
  unit.dispose();
}
console.log('PASS ninja flight clearance, physical contact, double cue and parry at 20/24/30/60/120 fps.');
