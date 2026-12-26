// node tools/check-tide-camera.mjs
// Drive the real Emperor, including arena collision. Compare both cameras at
// the same focus point each frame, with only the flight state removed from
// the reference encounter.
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.THREE=THREE;
const noop=()=>{},gradient=()=>({addColorStop:noop});
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({
  fillRect:noop,createLinearGradient:gradient,createRadialGradient:gradient
})})};
const {GameCamera}=await import('../src/game/camera.js');
const {EmperorBoss}=await import('../src/game/boss_emperor.js');
const {EMPEROR}=await import('../src/game/duel_roster.js');
const stage={name:'regalia',cx:4.75,cz:-2,groundY:.25,arena:16};
const V=(...args)=>new THREE.Vector3(...args);
const polar=(a,r)=>V(stage.cx+r*Math.sin(a),stage.groundY,stage.cz+r*Math.cos(a));

function run(aspect,fps,angle){
  const dt=1/fps,home=polar(angle+Math.PI,4.7),path=angle+.37;
  const p={pos:polar(path,0),yaw:angle+Math.PI,vel:V(),state:'idle',speed:0,tryHit:noop};
  function camera(){
    const c=new GameCamera(new THREE.PerspectiveCamera(52,aspect,.08,2000));
    c.focus=home.clone();c.focusW=.9;c.pitch=.012;c.yaw=angle+.38;
    c.target.copy(p.pos);c.target.y+=2.49;c.dist=7.65;
    return c;
  }
  const cam=camera(),ref=camera();
  const G={stage,player:p,state:'play',cam,flow:{},scene:new THREE.Scene(),
    diff:{name:'normal',hp:1,dmg:1,aggro:1},hud:{setBoss:noop,say:noop,toast:noop},
    audio:{sfx:noop},vfx:{ring:noop,motes:noop,flare:noop,burst:noop}};
  const boss=G.flow.boss=new EmperorBoss(G,home.x,home.z,EMPEROR);
  const ground={...G,cam:ref,flow:{boss:{kind:'emperor',state:'idle',alive:true,isBoss:true,pos:boss.pos}}};
  boss.begin();boss.phase=1;boss.reform();
  const looked=new Set(),dodged=new Set(),waves=new Set();
  let away,hover;
  for(let frame=0;frame<fps*16;frame++){
    const t=frame*dt,speed=8.25*Math.cos(.55*t);
    p.pos.copy(polar(path,15*Math.sin(.55*t)));p.speed=Math.abs(speed);
    p.vel.set(speed*Math.sin(path),0,speed*Math.cos(path));
    p.dodgeYaw=path+(speed<0?Math.PI:0);p.dodgeT=.30-(t%.87);
    p.t=t%.87-.43;p.skillPhase=1;
    p.state=p.dodgeT>0?'dodge':p.t>=0&&p.t<.25?'skill':'run';
    boss.update(dt);
    const f=boss.flight,phase=!f?boss.state:f.landing?'landing':f.height<1?'ascent':'hover';
    if(f&&!away)away=home.clone().sub(p.pos).normalize();
    if(phase==='hover'){
      hover??=boss.pos.clone();
      assert.equal(hover.x,boss.pos.x);assert.equal(hover.z,boss.pos.z);
      const outward=boss.pos.clone().sub(home).setY(0).normalize();
      assert(outward.dot(away)>.999,'flight should continue away from the runner');
      assert(Math.hypot(boss.pos.x-stage.cx,boss.pos.z-stage.cz)>stage.arena,'hover clamped to the arena');
      if(f.band?.fired)waves.add(f.band);
    }
    // Alternate manual input with auto framing. Give both the same impact shake.
    const manual=t%1<.15, input={look:{x:manual?300*dt:0,y:manual?120*dt:0}};
    const yaw=cam.yaw,pitch=cam.pitch;
    ref.trauma=cam.trauma;
    for(const view of [G,ground]){
      const c=view.cam;
      c.focus.lerp(boss.pos,-Math.expm1(-dt*6.35));
      c.distT=c.throneDistance(p.pos,boss.pos);
      c.update(dt,dt,p,input,view);
    }
    for(const key of ['dist','yaw','pitch','forwardYaw','speedLines','pass'])
      assert.equal(cam[key],ref[key],phase+' '+key);
    assert.equal(cam.cam.fov,ref.cam.fov,phase+' field of view');
    assert(cam.cam.position.equals(ref.cam.position)&&cam.cam.quaternion.equals(ref.cam.quaternion),phase+' view');
    assert(cam.cam.position.distanceTo(p.pos)<12,'normal battle distance');
    if(manual&&cam.yaw!==yaw&&cam.pitch!==pitch)looked.add(phase);
    if(p.state==='dodge'&&cam.speedLines>0)dodged.add(phase);
    if(phase==='idle')break;
  }
  assert.equal(waves.size,5);assert.equal(boss.state,'idle');
  assert(boss.pos.distanceTo(home)<1e-6);
  for(const phase of ['ascent','hover','landing']){
    assert(looked.has(phase),phase+' manual aim');
    assert(dodged.has(phase),phase+' dodge');
  }
  boss.dispose();
}
for(const aspect of [19.5/9,16/9,4/3,1,9/16,9/19.5]){
  run(aspect,30,-2.84);run(aspect,60,Math.PI);run(aspect,120,1.38);
  console.log('PASS',aspect,'ordinary combat camera, manual aim, dodge, off-stage hover and return');
}
