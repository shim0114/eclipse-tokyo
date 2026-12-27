import { astralFall } from '../fx/astral_dial.js';
import { knightLane, knightShot } from '../fx/knight_lane.js';
import { dragonBreath } from '../fx/dragon_breath.js';
import { makeNagiFault } from '../fx/nagi_fault.js';
// Telegraphs, persistent ground effects and parryable curved shots for the new duels.
// All damage still goes through Player.tryHit, including dodge invulnerability.
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const TAU=Math.PI*2;
const angleDelta=(a,b)=>((a-b+Math.PI)%TAU+TAU)%TAU-Math.PI;
export class DuelHazards {
 constructor(boss){this.boss=boss;this.G=boss.G;this.fields=[];this.shots=[];this.waves=[];this.cones=[];this.returns=[];this.events=[];this.clock=0;this.damageLock=0;this.serial=0;this.epoch=0;this.root=new THREE.Group();this.root.name='duel-spell-fields';this.G.scene.add(this.root);}
 schedule(delay,fn){this.events.push({at:this.clock+Math.max(0,delay),fn});}
 mesh(geometry,color,opacity=.5){return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide}));}
 destroy(group){this.root.remove(group);group.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});}
 addField(o={}){
  if(this.fields.length>=12)return null;
  const r=Math.max(.45,o.r||2),inner=Math.max(0,o.inner||0),gap=o.safeAngle??null,gapWidth=o.safeWidth||.9;
  const start=gap===null?0:gap+gapWidth*.5,length=gap===null?TAU:TAU-gapWidth;
  const root=new THREE.Group();root.position.set(o.x||0,this.G.stage.groundY+.028,o.z||0);
  const surface=o.diskPulse?new THREE.CircleGeometry(r,160):new THREE.RingGeometry(Math.max(.001,inner),r,96,1,start,length);
  const fill=this.mesh(surface,o.color||0xff794a,o.diskPulse?.12:.10);fill.rotation.x=-Math.PI/2;root.add(fill);
  const ring=this.mesh(new THREE.RingGeometry(r-.045,r+.025,o.diskPulse?160:96,1,start,length),o.color||0xff794a,.85);ring.rotation.x=-Math.PI/2;ring.position.y=.006;root.add(ring);
  this.root.add(root);
  const f={...o,id:++this.serial,root,fill,ring,r,inner,age:0,delay:Math.max(.6,o.delay??.85),duration:Math.max(.08,o.duration??.3),tick:o.tick||.72,nextHit:0,fx:0,gap,gapWidth};
  if(this.boss.duel?.id==='astraya'&&!inner&&gap===null)astralFall(f);
  this.fields.push(f);return f;
 }
 addShot(o={}){
  if(this.shots.length>=18)return null;
  const source=o.from||[this.boss.pos.x,this.boss.pos.z],target=o.target||[this.G.player.pos.x,this.G.player.pos.z],dx=target[0]-source[0],dz=target[1]-source[1],l=Math.hypot(dx,dz)||1;
  const root=new THREE.Group();root.position.set(source[0],this.G.stage.groundY+1.05,source[1]);
  const orb=this.mesh(new THREE.SphereGeometry(o.radius||.20,12,8),o.color||0x9de4ff,.95);root.add(orb);
  this.root.add(root);const q={...o,root,orb,age:0,delay:Math.max(.45,o.delay??.75),speed:o.speed||9,dir:V(dx/l,0,dz/l),source:V(source[0],root.position.y,source[1]),last:root.position.clone(),travel:0,life:o.life||6,curve:o.curve||0,bow:o.bow||0,span:Math.max(1,l),reflected:false};q.light=knightShot(q,this.boss.duel?.id);this.shots.push(q);return q;
 }
 // A travelling greatsword wave. Its narrow red lane is fixed when announced;
 // the dark body and luminous edge then travel over that exact lane. Swept
 // collision keeps it honest at low frame rates, without filling the arena.
 addWave(o={}){
  if(this.waves.length>=6)return null;
  const x=o.x??this.boss.pos.x,z=o.z??this.boss.pos.z,yaw=o.yaw??this.boss.yaw;
  const width=Math.max(.6,o.width||1.05),length=Math.min(24,Math.max(6,o.length||18)),height=o.height||3.5;
  const root=new THREE.Group(),warning=new THREE.Group(),body=new THREE.Group();
  root.position.set(x,this.G.stage.groundY+.035,z);root.rotation.y=yaw;root.add(warning,body);
  const wave={...o,id:++this.serial,root,warning,body,width,length,height,yaw,age:0,travel:0,lastTravel:0,delay:Math.max(.75,o.delay??1),speed:o.speed||18,source:V(x,this.G.stage.groundY+1,z),hit:false};
  wave.duration=length/wave.speed;this.root.add(root);this.waves.push(wave);
  const fault=o.tint==='obsidian'?makeNagiFault(wave):null;
  const lane=knightLane(wave,fault?0:1);
  wave.fx=fault?{
   update(){lane.update();fault.update();},
   impact(x,z){lane.impact(x,z);fault.impact(x,z);}
  }:lane;
  return wave;
 }
 // A dragon breath sweeps a narrow live flame inside one fixed announced fan.
 // Neither the fan nor its sweep follows the player after creation.
 addCone(o={}){
  if(this.cones.length>=3)return null;
  const radius=Math.max(4,o.radius||12.5),half=Math.max(.2,Math.min(1.15,o.halfAngle||.60)),inner=Math.max(0,o.inner??.35);
  const root=new THREE.Group();root.position.set(o.x??this.boss.pos.x,this.G.stage.groundY+.035,o.z??this.boss.pos.z);root.rotation.y=o.yaw??this.boss.yaw;
  const fill=this.mesh(new THREE.RingGeometry(inner,radius,72,1,-Math.PI/2-half,half*2),0xef3c55,.12);fill.rotation.x=-Math.PI/2;root.add(fill);
  const rim=this.mesh(new THREE.RingGeometry(radius-.045,radius+.035,72,1,-Math.PI/2-half,half*2),0xff5771,.8);rim.rotation.x=-Math.PI/2;root.add(rim);
  for(const sign of [-1,1]){
   const line=this.mesh(new THREE.PlaneGeometry(.045,radius-inner),0xff5771,.85);line.rotation.set(-Math.PI/2,0,sign*half);line.position.set(Math.sin(sign*half)*(radius+inner)*.5,.006,Math.cos(sign*half)*(radius+inner)*.5);root.add(line);
  }
  this.root.add(root);
  const cone={...o,id:++this.serial,root,fill,rim,radius,half,inner,age:0,delay:Math.max(.75,o.delay??1.3),duration:Math.max(.2,o.duration??1.8),sweepHalf:Math.min(half,.16),hit:false,activeAngle:0};
  cone.fx=dragonBreath(cone);this.cones.push(cone);return cone;
 }
 reflectShot(q,onReturn){
  const root=new THREE.Group(),from=q.root.position.clone();root.position.copy(from);
  const orb=this.mesh(new THREE.SphereGeometry(.22,12,8),0xd7f9ff,.98);root.add(orb);
  this.root.add(root);
  const dist=Math.hypot(from.x-this.boss.pos.x,from.z-this.boss.pos.z);
  const r={root,orb,from,age:0,duration:Math.max(.3,Math.min(.8,dist/22)),onReturn};r.light=knightShot(r,null,true);this.returns.push(r);return r;
 }
 impact(damage,from,options={}){
  const p=this.G.player;if(this.damageLock>0||!p.control||p.hp<=0)return 'immune';
  const result=p.tryHit({dmg:damage*this.G.diff.dmg,from,owner:this.boss,knock:options.knock||5,projectile:!!options.projectile,unblockable:!!options.unblockable,keen:false});
  if(result==='hit'||result==='blocked')this.damageLock=.42;
  return result;
 }
 tick(dt){
  if(!this.boss.alive){this.clear();return;}this.clock+=dt;this.damageLock=Math.max(0,this.damageLock-dt);
  const epoch=this.epoch,ready=this.events.filter(e=>e.at<=this.clock);this.events=this.events.filter(e=>e.at>this.clock);for(const e of ready){if(this.epoch!==epoch)break;e.fn();}
  const p=this.G.player;
  for(let i=this.fields.length-1;i>=0;i--){const f=this.fields[i];if(!f)continue;f.age+=dt;
   if(f.diskPulse){
    // The rim is fixed. Sample the whole disk together, once, even across a long frame.
    const remaining=f.delay-f.age,charge=Math.min(1,f.age/f.delay),fade=Math.max(0,Math.min(1,1+remaining/f.duration));
    f.fill.material.opacity=(.12+.12*charge)*fade;
    f.ring.material.opacity=(.85+.15*charge)*fade;
    if(!f.spent&&remaining<=1e-9){
     f.spent=true;
     const q=f.root.position;
     if(Math.hypot(p.pos.x-q.x,p.pos.z-q.z)<=f.r+1e-9){
      const result=this.impact(f.damage,q,{unblockable:f.unblockable,knock:f.knock});
      f.hit=result==='hit'||result==='blocked';
      if(epoch!==this.epoch)break;
     }
    }
    if(remaining+f.duration<=1e-9){this.destroy(f.root);this.fields.splice(i,1);}
    continue;
   }
   if(f.age>f.delay+f.duration+(f.linger||0)){this.destroy(f.root);this.fields.splice(i,1);continue;}
   const active=f.age>=f.delay,progress=Math.min(1,f.age/f.delay);
   f.fill.material.opacity=active?.24:.07+.10*progress;f.ring.material.opacity=active?.9:.5+.4*Math.sin(progress*Math.PI*.5);f.ring.scale.setScalar(active?1:.94+.06*progress);
   f.advance?.();
   if(f.age>f.delay+f.duration)continue;
   if(!active)continue;
   f.fx-=dt;if(f.fx<=0){f.fx=.20;const pos=V(f.root.position.x,f.root.position.y+.06,f.root.position.z);if(!f.singleHit||f.gap===null)this.G.vfx.ring(pos,f.r*.90,f.r,f.fxColor||[2.8,.65,.25],.22);}
   const dx=p.pos.x-f.root.position.x,dz=p.pos.z-f.root.position.z,dist=Math.hypot(dx,dz),angle=Math.atan2(-dz,dx);
   const safe=f.gap!==null&&Math.abs(angleDelta(angle,f.gap))<f.gapWidth*.5;
   if(!safe&&!f.hit&&dist<f.r+(p.radius||.28)&&dist>f.inner-(p.radius||.28)&&f.age>=f.nextHit){
    const result=this.impact(f.damage||65,f.root.position,{unblockable:f.unblockable!==false,knock:f.knock||3});
    if(result!=='immune'){f.nextHit=f.age+f.tick;if(f.singleHit&&result!=='pending'&&result!=='invuln')f.hit=true;}
   }
  }
  for(let i=this.shots.length-1;i>=0;i--){const q=this.shots[i];if(!q)continue;q.age+=dt;
   if(q.age<q.delay){const k=.6+.4*q.age/q.delay;q.root.scale.setScalar(k);q.light.update();continue;}
   if(q.age>q.delay+q.life){this.destroy(q.root);this.shots.splice(i,1);continue;}
   if(q.age-dt<q.delay)this.G.vfx?.glow?.(q.source,.94,q.light.colour,.21);
   q.last.copy(q.root.position);q.root.scale.setScalar(1);q.travel+=q.speed*dt;
   // curve: drifts aside as it flies (the ranged duel). bow: swings out and comes back onto the point it was aimed at.
   const u=Math.max(0,q.age-q.delay),bend=q.bow?q.bow*Math.sin(Math.PI*Math.min(1.25,q.travel/q.span)):q.curve*Math.sin(u*1.45)*Math.min(1,u/.5);
   q.root.position.copy(q.source).addScaledVector(q.dir,q.travel);q.root.position.x+=q.dir.z*bend;q.root.position.z-=q.dir.x*bend;
   q.light.update();
   const hit=V(p.pos.x,q.root.position.y,p.pos.z),segment=q.root.position.clone().sub(q.last),ll=segment.lengthSq();
   const t=ll?Math.max(0,Math.min(1,hit.clone().sub(q.last).dot(segment)/ll)):0,nearest=q.last.clone().addScaledVector(segment,t);
   if(nearest.distanceToSquared(hit)<Math.pow((q.radius||.20)+(p.radius||.3)+.12,2)){
    const res=this.impact(q.damage||95,q.last,{projectile:true,unblockable:q.parryable===false,knock:q.knock||5});
    if(!this.shots.includes(q))continue; // A death, break or counter may have cleared the field inside tryHit.
    if(res==='parried'){
     this.G.vfx.ring(q.root.position,.2,1.0,[.7,2.3,3.2],.25);this.destroy(q.root);this.shots.splice(i,1);q.onParry?.(q);
    }else if(res==='hit'||res==='blocked'||res==='miss'){this.G.vfx?.glow?.(nearest,1.36,q.light.colour,.13);this.destroy(q.root);this.shots.splice(i,1);q.onHit?.(res);}
   }
  }
  for(let i=this.waves.length-1;i>=0;i--){const w=this.waves[i];if(!w)continue;w.age+=dt;
   if(w.age>w.delay+w.duration+.12){this.destroy(w.root);this.waves.splice(i,1);continue;}
   if(w.age<w.delay){w.fx.update();continue;}
   w.lastTravel=w.travel;w.travel=Math.min(w.length,(w.age-w.delay)*w.speed);w.body.position.z=w.travel;
   w.fx.update();
   if(w.hit)continue;
   const dx=p.hitPos?.x??p.pos.x,dz=p.hitPos?.z??p.pos.z;
   const px=dx-w.source.x,pz=dz-w.source.z,forward=px*Math.sin(w.yaw)+pz*Math.cos(w.yaw),side=px*Math.cos(w.yaw)-pz*Math.sin(w.yaw),r=p.radius||.3;
   if(Math.abs(side)<w.width+r&&forward>w.lastTravel-r-.15&&forward<w.travel+r+.15){
    const from=w.source.clone().add(V(Math.sin(w.yaw)*w.lastTravel,0,Math.cos(w.yaw)*w.lastTravel));
    const result=this.impact(w.damage||140,from,{unblockable:true,knock:w.knock||13});
    if(result==='hit')w.fx.impact(side,forward);
    if(result!=='immune'&&result!=='pending')w.hit=true;
   }
  }
  for(let i=this.cones.length-1;i>=0;i--){const c=this.cones[i];if(!c)continue;c.age+=dt;
   if(c.age>c.delay+c.duration+.42){this.destroy(c.root);this.cones.splice(i,1);continue;}
   const active=c.age>=c.delay,progress=Math.max(0,Math.min(1,(c.age-c.delay)/c.duration));
   c.fill.material.opacity=active?.11:.07+.11*Math.min(1,c.age/c.delay);c.rim.material.opacity=active?.95:.55+.3*Math.min(1,c.age/c.delay);
   if(!active)continue;
   c.activeAngle=(-c.half+c.sweepHalf)+(2*(c.half-c.sweepHalf))*progress;
   c.root.updateMatrixWorld(true);
   const mouth=c.mouth?c.mouth(V()):c.root.localToWorld(V(0,3.8,0));const source=c.root.worldToLocal(mouth.clone());
   c.fx.update(source,c.activeAngle,c.age-c.delay,c.duration);
   // The motes and vapour can linger. Keep the original end of the
   // damaging interval and remove its red warning at exactly that point.
   if(c.age>c.delay+c.duration+.12){
    c.fill.visible=c.rim.visible=false;
    for(const m of c.root.children)if(m.isMesh)m.visible=false;
    continue;
   }
   if(c.hit)continue;
   const hit=p.hitPos||p.pos,dx=hit.x-c.root.position.x,dz=hit.z-c.root.position.z,dist=Math.hypot(dx,dz),a=Math.atan2(dx,dz)-c.root.rotation.y;
   const pad=Math.asin(Math.min(.99,(p.radius||.3)/Math.max(.31,dist)));
   if(dist>=c.inner-(p.radius||.3)&&dist<c.radius+(p.radius||.3)&&Math.abs(angleDelta(a,c.activeAngle))<c.sweepHalf+pad){
    const result=this.impact(c.damage||165,mouth,{unblockable:true,knock:c.knock||12});
    // A successful dodge consumes this flame just as it consumes one sword cut.
    if(result!=='immune'&&result!=='pending'&&result!=='invuln')c.hit=true;
   }
  }
  for(let i=this.returns.length-1;i>=0;i--){const r=this.returns[i];if(!r)continue;r.age+=dt;
   const t=Math.min(1,r.age/r.duration),target=this.boss.pos.clone().add(V(0,1.15,0));r.root.position.copy(r.from).lerp(target,t);r.root.position.y+=Math.sin(t*Math.PI)*.7;
   r.light.update();
   if(t>=1){this.destroy(r.root);this.returns.splice(i,1);this.G.vfx.ring(target,.2,1.35,[.8,2.6,3.2],.3);r.onReturn?.();}
  }
 }
 clear(){this.epoch++;for(const f of this.fields)this.destroy(f.root);for(const s of this.shots)this.destroy(s.root);for(const w of this.waves)this.destroy(w.root);for(const c of this.cones)this.destroy(c.root);for(const r of this.returns)this.destroy(r.root);this.fields.length=0;this.shots.length=0;this.waves.length=0;this.cones.length=0;this.returns.length=0;this.events.length=0;}
 dispose(){this.clear();this.G.scene.remove(this.root);}
}
