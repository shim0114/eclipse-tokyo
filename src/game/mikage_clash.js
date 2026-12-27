// The clinch runs on the animation clock. Its one moving world point is
// shared by the two wrist constraints, camera framing and the spark shower.
import { compileClip, makePose } from '../char/anim.js';
import { FACE } from '../char/face_tex.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const gold=[2.8,1.63,.69], blue=[.46,.91,2.28];
const mix=(a,b,t)=>a+(b-a)*t;

// Find the point on the locally curved blade chord whose distance from
// the wrist equals the distance to the lock. The smallest rotation that
// brings those two directions together preserves the authored wrist roll.
export function bindWrist(h,lock) {
  const {group,baseLocal,tipLocal}=h.sword;
  const local=p=>p.clone().multiply(group.scale).applyQuaternion(group.quaternion).add(group.position);
  const base=local(baseLocal),delta=local(tipLocal).sub(base),len2=delta.lengthSq();
  const dot=base.dot(delta),length=base.lengthSq();
  const w=V(),ray=V(),edge=V(),adjust=new THREE.Quaternion(),identity=new THREE.Quaternion();
  return (hand,orientation)=>{
    if(!lock.weight)return;
    hand.getWorldPosition(w);
    ray.subVectors(lock.point,w);
    const radius=ray.length()/(h.rig.worldScale||1);
    const u=sat((Math.sqrt(Math.max(0,dot*dot+len2*(radius*radius-length)))-dot)/len2);
    edge.copy(base).addScaledVector(delta,u).applyQuaternion(orientation).normalize();
    adjust.setFromUnitVectors(edge,ray.normalize());
    if(lock.weight<1)adjust.slerp(identity,1-lock.weight);
    orientation.premultiply(adjust);
  };
}
function poseAt(t,side,push,pressure,strain,entry) {
  const yieldBack=side*push, sway=Math.sin(4.52*t+.3*side), inhale=Math.sin(3.7*t-.55*side);
  const lead=side>0?1:-1, wind=1-entry;
  const dip=.156+.04*strain-.038*yieldBack+.012*sway+.044*pressure;
  const turn=-12+6.2*sway-10.5*yieldBack+wind*(side>0?-34:48);
  return makePose({
    hip:[.015*sway,-dip,.013+.055*yieldBack-.067*wind],
    hipR:[8+3*strain+4*yieldBack,turn,-2+3*inhale],
    spine:[2.4+2.9*pressure,3-3*sway,-1.4*lead],
    chest:[1.8+2.1*strain+2*yieldBack,6+4.5*yieldBack-7*wind,-4*lead+3*pressure],
    neck:[-6-1.8*strain,-turn*.32,1+2*yieldBack],
    head:[-5-4.5*pressure-4*yieldBack,-turn*.58-6,3*lead-2*sway],
    clavR:[0,-8*pressure,-3-4*strain],clavL:[0,3*pressure,3+3*strain],
    rh:[-.163+.047*sway-.13*wind,.005+.043*inhale+.205*wind-.045*pressure,.325+.026*pressure-.05*yieldBack-.17*wind],
    rb:[.37-.83*wind,.82,.52-.71*wind],re:[.03,-.7,.71],
    rp:[-.7,-.65-.15*inhale,-.25],lh:[.21,.017,.28],lp:[.63,-.68,-.33],lg:1,
    lf:[.161,.115+.095*wind,.282-.32*wind],lfr:[-11*wind,6,0],lk:[.3,0,1],
    rf:[-.177,.124+.014*pressure,-.336+.12*wind],rfr:[11+7*pressure,-29,0],rk:[-.42,0,1]
  });
}

function driver(actor,lock) {
  const anim=actor.anim;
  // Dedicated per-actor data. Never modify a shared guard clip.
  const clip=compileClip({dur:1,loop:true,keys:[{t:0}]});
  anim.clips.bindPose=clip;
  anim.play('bindPose',{blend:.109,force:true});
  anim.edgeConstraint=bindWrist(actor.h,lock);
  return (t,side,push,impact,strain,entry)=>clip.keys[0].pose.set(poseAt(t,side,push,impact,strain,entry));
}

export function* lockSequence(b) {
  const G=b.G,{player:p,hud,cam,stage:st,vfx:fx,audio:sound}=G;
  G.cinematic=true;G.hitStopT=G.slowT=0;G.timeScale=1;
  p.control=false;p.invuln=99;p.setState('ult');p.exprLock=99;
  p.h.setExpression(FACE.shout);b.h.setExpression(FACE.battle);
  hud.bars(true);G.projectiles.length=0;b.blades.length=0;
  const dir=Math.atan2(b.pos.x-p.pos.x,b.pos.z-p.pos.z);
  const f=V(Math.sin(dir),0,Math.cos(dir)),side=V(f.z,0,-f.x),up=V(0,1,0);
  const center=p.pos.clone().lerp(b.pos,.5).setY(st.groundY),origin=V(st.cx,st.groundY,st.cz);
  center.sub(origin).clampLength(0,Math.max(0,st.arena-5.6)).add(origin);
  const at=(z,y,x)=>center.clone().addScaledVector(f,z).addScaledVector(side,x).addScaledVector(up,y);
  const portrait=Math.max(1,1.35/Math.max(.48,G.camera.aspect));
  const camPose=(pos,tgt,fov,roll=0)=>({pos:pos.toArray(),tgt:tgt.toArray(),fov,roll});
  const lock={point:at(0,1.39,0),weight:0};
  const pd=p.h.weapon==='nagi'?1.19:p.h.weapon==='twin'?.754:.798,bd=.796;
  const pos=(a,offset)=>a.pos.copy(center).addScaledVector(f,offset);
  p.h.spawnGhost(.21);b.h.spawnGhost(.21,[1.51,.39,.26]);
  const first=at(-pd-.58,0,0);
  p.place(first.x,first.z,dir);
  b.place(center.x+f.x*(bd+.61),center.z+f.z*(bd+.61),dir+Math.PI);
  b.trail.clear();b.h.bladeTarget=p.h.bladeTarget=1;
  const left=driver(p,lock),right=driver(b,lock);
  p.anim.lookW=b.anim.lookW=0;
  b.lockCleanup=()=>{
    p.anim.edgeConstraint=b.anim.edgeConstraint=null;
    hud.prompt(false);b.lockCleanup=null;
  };
  const limit=14;
  let t=0, elapsed=0,gauge=.35,pulse=0,weight=0,fracture=0,push=0,contact=false,won=false,stroke=0,spark=0;
  sound.duck(.294,.1);sound.sfx('swingHeavy',.74,1.09);
  cam.play(()=>{
    const slide=smooth(0,.305,t),close=smooth(.35,2.2,t),beat=Math.sin(.96*t);
    const drift=-.58+.3*slide+.56*beat+.14*push;
    const radius=(3.02-.64*slide-.44*close+.14*beat-.1*pulse+(pd-.798)*.96)*portrait;
    return camPose(at(drift,1.08+.48*close+.11*beat,radius),at(push*.092,1.28+.033*weight,0),40-4*close,.062*(1-slide)-.018*push-.022*beat);
  });
  while(true){
    const dt=G.rawDt||1/60;
    const entry=smooth(.034,.299,t),strain=smooth(.26,.43,t);
    pulse*=Math.exp(-dt*11);
    if(!contact&&t>=.292){
      contact=true; cam.shake(.28);sound.sfx('parry',.94,.93);
      G.input.feedback?.(64,.65,.36);G.post.u.uImpact.value=.38;G.impactT=.042;
      fx.ring(lock.point,.05,1.57,gold,.19,false,side);
      fx.burst(lock.point,23,{speed:6.8,color:gold,size:.043,grav:5,life:.33});
    }
    if(t>=.82){
      elapsed+=dt;
      if(G.input.b.attack.pressed){
        gauge+=.085;pulse=1;stroke++;
        sound.sfx('clash',.4+.19*gauge,.91+.39*gauge+.053*(stroke%3));
        cam.shake(.094);G.input.feedback?.(29,.34,.21);
        fx.sparks(lock.point,side,10,{speed:5.1,spread:1.3,size:.039,grav:8,color:stroke%2?gold:blue,life:.25});
        fx.flare(lock.point,.5+.26*gauge,[2.32,1.49,.78],.08);
      }
      const full=gauge>=1;
      gauge=full?1:sat(gauge-dt*(.16+elapsed*.012));
      hud.prompt(true,gauge,limit-elapsed);
      if(full||elapsed>limit||elapsed>7&&gauge<=.02){won=full||gauge>.4;break;}
    }
    weight+=(pulse-weight)*(1-Math.exp(-dt*34));
    push+=((gauge-.43)*1.58+.43*weight-.13*Math.sin(5*t)-push)*(1-Math.exp(-dt*14));
    pos(p,-pd-.58*(1-entry));pos(b,bd+.61*(1-entry));
    lock.weight=smooth(.155,.286,t);
    lock.point.copy(at(.118*push+.014*Math.sin(7*t),1.426+.053*Math.sin(4.35*t)-.057*weight,.038*Math.cos(5.3*t)));
    left(t,1,push,weight,strain,entry);right(t,-1,push,weight,strain,entry);
    fracture=Math.max(fracture,sat((gauge-.38)*1.12+.037*stroke)*.68);
    b.mask?.crack(fracture);
    if(contact){
      spark+=dt;
      if(spark>=.039){
        spark%=.039;
        fx.sparks(lock.point,up,3,{speed:3.8,spread:1.44,life:.215,grav:9,size:.022,color:gold});
      }
      fx.glow(lock.point,.19+.094*weight,[1.48,1.04,.5],.05);
    }
    t+=yield null;
  }
  b.lockCleanup();
  p.anim.play(won?'parry':'hit',{blend:.083,force:true,speed:.77});
  b.anim.play('hit',{blend:.21,force:true,speed:.53});
  if(!won){p.hp=Math.max(1,p.hp-140);p.syncHud();hud.say('イナバ','カグヤ様、立てますか？　向こうも膝をついてます！',2.6);}
  G.post.u.uImpact.value=.39;G.impactT=.047;cam.shake(.31);
  G.input.feedback?.(91,.84,.72);sound.sfx('parry',1,.87);
  fx.burst(lock.point,28,{speed:9.5,color:gold,life:.38});
  fx.cuts.strike(lock.point,dir,.4,1.47,blue);
  fx.ring(lock.point,.08,3.05,blue,.33,false,side);
  const face=()=>V(0,1.624,.083).applyMatrix4(b.h._headLocalGroup().matrixWorld);
  let broken=false,closeup=false;
  const hair=b.h.hair,carry=hair.transport||0;
  // Carry the side locks through the recoil. A moving cheek plane only
  // catches inward swings that would hide the fracture in the close lens.
  const locks=(hair.strands||[]).filter(s=>s.faceLock&&!s.keep);
  for(const s of locks){
    s.keep={point:V(),normal:V(Math.sign(s.rest[0].x),0,-.14)};
    s.kP=V();s.kN=V();
  }
  for(let a=0;a<1.51;a+=yield null){
    // Separate on impact, suspend on the fracture, follow through.
    const move=.26*smooth(0,.268,a)+.74*smooth(.89,1.51,a);
    pos(p,-pd-(won?.31:1.75)*smooth(0,.48,a));
    pos(b,bd+(won?3.02:1.61)*move);
    if(!closeup&&a>=.193){
      closeup=true;
      b.anim.speed=.051;
      cam.play(tt=>{
        const v=smooth(0,.72,tt),pull=smooth(.68,1.315,tt),r=(.635-.062*v+1.28*pull)*Math.sqrt(portrait);
        const focus=face(),yaw=.205-.33*v;
        const axis=V(0,0,1).transformDirection(b.h._headLocalGroup().matrixWorld);
        axis.lerp(f.clone().negate(),.39+.61*pull).addScaledVector(side,yaw+.32*pull).normalize();
        return camPose(focus.clone().addScaledVector(axis,r).addScaledVector(up,.042-.075*pull),
          focus.addScaledVector(up,-.017-.195*pull),30.5+6*pull,.032-.052*v);
      });
    }
    if(a<.534)b.mask?.crack(mix(fracture,1,smooth(.19,.51,a)));
    if(a>=.534&&!broken){
      if(won)hud.say('ミカゲ','……仮面を。ふふ、やるじゃない。',1.75);
      broken=true;b.mask?.breakApart();b.h.setExpression(FACE.closed);b.h.blinkT=.53;
      const hit=face();
      fx.flare(hit,.28,[1.62,1.14,.54],.066);
      fx.sparks(hit,up,12,{speed:1.21,spread:1.68,color:gold,size:.013,life:.274,grav:3});
      sound.sfx('maskSplit',.92,1);sound.sfx('clash',.34,1.48);cam.shake(.052);
    }
    if(a>.65){
      const expression=a>.754?FACE.battle:FACE.battleHalf;
      if(b.h.expr!==expression)b.h.setExpression(expression);
    }
    const guide=smooth(0,.157,a)*(1-smooth(.83,1.31,a));
    for(const s of locks)s.keep.point.x=s.keep.normal.x*mix(-.19,.081,guide);
    hair.transport=mix(mix(1,.88,smooth(.33,.84,a)),carry,smooth(.94,1.51,a));
    if(a>.89)b.anim.speed=.47+smooth(.9,1.4,a)*.51;
  }
  hair.transport=carry;
  for(const s of locks)s.keep=s.kP=s.kN=null;
  // Recover from one knee; carry the camera behind Kaguya before control resumes.
  b.anim.play('death',{blend:.23,force:true,speed:2.1});
  p.anim.play('ready',{blend:.22}); p.h.setExpression(FACE.battle);
  const endZ=b.pos.clone().sub(center).dot(f);
  const frameOut=cam.cine(cam.cineT);
  cam.snapBehind(dir);cam.target.copy(p.pos).addScaledVector(up,cam.height);cam.pitch=.20;
  const blendShot=(l,r,v)=>({pos:l.pos.map((a,i)=>mix(a,r.pos[i],v)),tgt:l.tgt.map((a,i)=>mix(a,r.tgt[i],v)),roll:mix(l.roll||0,r.roll||0,v),fov:mix(l.fov,r.fov,v)});
  cam.play(tt=>{
    const rise=smooth(.62,1.47,tt),lift=smooth(1.67,2.56,tt);
    const shot=camPose(at(endZ-1.81-lift,1.02+.32*rise,.63+.29*rise),at(endZ,.97+.44*rise,0),34+8*lift,.025*(1-rise));
    return blendShot(blendShot(frameOut,shot,smooth(0,.31,tt)),cam.followPose(G),smooth(2.12,3.14,tt));
  });
  yield .64;
  b.phase=1;b.speed=5.1;b.hitN=0;b.h.setExpression(FACE.battle);b.anim.play('ready',{blend:.58,force:true});
  hud.say('ミカゲ','なら見せてあげる。月読流・奥伝——蝕の剣。',2.37);
  sound.duck(.39,.2);sound.sfx('ultStart',.74);
  const ground=b.pos.clone();ground.y+=.09;
  fx.ring(ground,.43,8.4,[2.4,.48,.37],.82);
  fx.burst(ground,36,{speed:5.3,color:[2.6,.63,.38],grav:-3,life:.92});
  for(let a=0;a<2.52;a+=yield null)st.setEclipse?.(.5+.28*smooth(0,2.19,a));
  hud.toast('第二幕 — 蝕');hud.bars(false);
  cam.stopCine();cam.snapBehind(p.dirTo(b.pos));G.cinematic=false;p.control=true;p.invuln=1;p.exprLock=0;
  p.clearInputs();p.setState('idle');p.anim.play('ready',{blend:.2});sound.duck(.42);
  b.poise=b.maxPoise;b.set('idle');b.cool=1;b.blockCD=1;b.summonCD=12;
  hud.say('イナバ','剣速が上がってます！ 赤い予兆は受けられません、避けて！',3.6);
}
