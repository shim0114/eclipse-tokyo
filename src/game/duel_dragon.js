// Nagi's third form: one physical black dragon, with attacks authored for its
// wings, claws, lightning and breath. The human sword controller is retired on entry.
import { PARRY_LEAD } from './enemies.js';
import { Tactics } from './duel_tactics.js';
import { DragonFlight, FLIGHT } from './dragon_flight.js';
import { dragonImpact } from '../fx/dragon_impact.js';
import { dragonPillars } from '../fx/dragon_pillars.js';
import { BARRAGE, advanceBarrage } from './dragon_barrage.js';
import { dragonNova } from '../fx/dragon_nova.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const COLOR=[1.9,.10,1.48], PALE=[2.5,.9,2.8], WARN=0xef3e62;
const ARC=[1.26,.21,3.05],BOLT=[2.28,1.53,3.43];
// Wing strokes and electrical snaps follow simulation time, even with slow motion.
const FLIGHT_AUDIO=[
 [.113,'swingHeavy',.83,.56],[.145,'stomp',.49,.54],[.203,'zap',.45,.57],
 [.316,'swingHeavy',.76,.64],[.395,'zap',.37,1.11],[.43,'laserCharge',.74,.76],
 [.607,'zap',.49,.86],[.649,'dashCut',.65,.56],[.716,'swingHeavy',.71,.65],
 [.784,'zap',.69,.54],[.80,'bigExplode',.78,.61],[.838,'stomp',.7,.43]
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
// Frontal reach of the planted talon including the player's radius is ~4.24.
const CLAW_REACH=4.15,ATTACK_RATE=1.25;
const DRAGON_MOVES=[
 {name:'claw',w:1,near:CLAW_REACH},
 {name:'clawTriple',w:t=>.6+1.0*t.sharp+.4*t.turtle,near:CLAW_REACH,cd:5},
 {name:'breath',w:t=>.55+.9*t.distant,far:3.25,cd:6},
 {name:'nova',w:t=>.5+1.2*t.hugging,near:5,cd:5},
 {name:'novaClaw',w:t=>.3+1.0*t.hugging+.4*t.aggressive,near:4.5,cd:7},
 {name:'slam',w:.8,near:9},
 {name:'dive',w:t=>.35+1.2*t.distant+.6*t.evasive,far:4,cd:7},
 {name:'pillars',w:t=>.87+.55*t.turtle+.8*t.hugging,cd:9},
];

export class DragonDuel {
 constructor(boss,hazards){
  this.b=boss;this.hazards=hazards;this.prefix='artDragon';this.active=null;this.motion={action:'idle',progress:0,intensity:1};
  this.swinging=false;this.serial=0;this.generation=0;this.turnCount=0;this.parried=new Set();this.disposed=false;this.clock=0;this.deathAge=0;this.recovery=null;this.downDuration=3.6;
  this.readyClip='powerReady';this.shards=null;this.shardGeometry=null;this.shardMaterial=null;
  this.tactics=new Tactics(this);
  this.contacts=new Map();
 }
 // Footprints stay at world positions, independent of turning or stepping
 // away. Dust can finish during recovery or while the next claw is raised.
 // One reusable footprint per move. Keep the programs resident across
 // attacks and prepare flight geometry before the two contact frames.
 prepareContact(kind){
  let fx=this.contacts.get(kind);
  if(!fx){
   fx=dragonImpact(this.b.G.scene,kind);
   fx.start=null;this.contacts.set(kind,fx);
  }
  return fx;
 }
 contact(kind,where,elapsed=0){
  const G=this.b.G,fx=this.prepareContact(kind);
  fx.group.position.set(where.x,G.stage.groundY+.027,where.z);
  fx.start=this.clock-elapsed;fx.update(elapsed);
 }
 updateContacts(clear=false){
  for(const fx of this.contacts.values()){
   if(clear){fx.dispose();continue;}
   if(fx.start===null)continue;
   const age=this.clock-fx.start;
   fx.update(age);
   if(age>=fx.duration)fx.start=null;
  }
  if(clear)this.contacts.clear();
 }
 get phase(){return 2;}
 // (heavier than any stroke of her sword: Nagi says so herself as it rises)
 damage(n){return n*(this.b.duel?.damage||1)*1.15;}
 point(y=.1){return this.b.pos.clone().add(V(0,y,0));}
 announce(text){this.b.G.hud.toast(text);this.b.G.audio.sfx('warn',.85,.55);}
 // Fields and poses run together. White glints and parry input stay on
 // world time, as do the transformation and earned stagger openings.
 combatDelta(dt){return this.active&&this.active.kind!=='transform'?dt*ATTACK_RATE:dt;}
 nextCooldown(fast,aggro){return .36/Math.max(.8,fast*aggro);}
 reset(){
  if(this.novaFx)this.novaFx.group.visible=false;
  this.pillarFx?.clear();
  if(this.active?.kind==='flight'&&this.b.alive)this.b.hittable=true;
  this.generation++;this.active=null;this.recovery=null;this.parried.clear();this.swinging=false;
  this.b.cancelBlow();this.b.str=null;this.b.sig=false;this.b.dmgMul=1;this.hazards.clear();this.b.vel.set(0,0,0);
 }
 begin(kind,label){this.reset();this.active={kind,age:0};this.b.set(this.prefix+kind[0].toUpperCase()+kind.slice(1));this.b.nAtk++;if(label)this.announce(label);return this.active;}
 finish(seconds=1.8,action='recover'){
  if(this.active&&this.active.kind!=='transform')seconds*=.72;
  if(this.novaFx)this.novaFx.group.visible=false;
  this.pillarFx?.clear();
  this.active=null;this.b.cancelBlow();this.swinging=false;this.recovery={action,age:0,duration:seconds};this.motion={action,progress:0,intensity:1};
  this.b.vel.set(0,0,0);this.b.toRecover(seconds,true);this.b.blockCD=seconds;this.b.hittable=true;
 }
 limitPoint(point){
  const st=this.b.G.stage,dx=point.x-st.cx,dz=point.z-st.cz,d=Math.hypot(dx,dz),r=Math.max(4,st.arena-6.2);
  if(d>r){point.x=st.cx+dx/d*r;point.z=st.cz+dz/d*r;}point.y=st.groundY;return point;
 }
 beginTransform(){
  const b=this.b,a=this.begin('transform');a.end=2.3;a.start=b.pos.clone();a.destination=this.limitPoint(b.pos.clone());
  b.yaw=b.dirP();   // (the dragon rises facing her: the knight's last stroke may have left her turned away)
  b.hittable=false;b.targetable=true;b.vel.set(0,0,0);b.trail.clear();b.trail.u.uAlpha.value=0;
  for(const ghost of b.h.ghosts||[]){ghost.grp.visible=false;ghost.t=ghost.dur;}
  this.motion={action:'roar',progress:0,intensity:1};b.dragon.setVisible(false);
  this.shards=new THREE.Group();this.shards.name='nagi-dragon-transformation';b.G.scene.add(this.shards);
  this.shardGeometry=new THREE.OctahedronGeometry(1,0);this.shardMaterial=new THREE.MeshBasicMaterial({color:0x291328,transparent:true,opacity:.9});
  for(let i=0;i<22;i++){const m=new THREE.Mesh(this.shardGeometry,this.shardMaterial);m.scale.set(.05+(i%3)*.018,.16+(i%5)*.026,.045);m.userData.angle=i*Math.PI*2/22;m.userData.lift=.65+(i%7)*.22;this.shards.add(m);}
  b.G.audio.sfx('ultStart',.85,.48);b.G.vfx.ring(this.point(),.3,4.5,COLOR,1.3);b.G.vfx.flare(this.point(1.3),2.3,PALE,.55);b.G.cam.shake(.45);
 }
 destroyShards(){if(!this.shards)return;this.shards.parent?.remove(this.shards);this.shardGeometry.dispose();this.shardMaterial.dispose();this.shards=null;this.shardGeometry=null;this.shardMaterial=null;}
 cuePoint(out){
  if(this.b.dragon&&this.active?.kind==='claw')return this.b.dragon.getClawWorld(out,this.active.step?.side||1);
  if(this.b.dragon)return this.b.dragon.getChestWorld(out);
  return out.copy(this.b.pos).add(V(0,2,1.4));
 }
 choose(distance){
  this.turnCount++;
  // The first turn always reveals Nagi's wings. Record it in the same
  // cooldown table as her adaptive answers for the rest of the duel.
  if(this.turnCount===1){this.tactics.pick([{name:'dive',w:1,cd:9}],distance);this.dive();return true;}
  const e=this.tactics.pick(DRAGON_MOVES,distance);this[e?e.name:distance>10?'breath':'slam']();return true;
 }
 claw(){
  const a=this.begin('claw','黒龍・双爪');a.steps=[{wind:.96,side:1,damage:135,radius:1.2},{wind:.70,side:-1,damage:163,radius:1.2}];a.index=0;this.nextClaw();
 }
 // three rakes; the middle one is held back a beat
 clawTriple(){
  const a=this.begin('claw','黒龍・三爪');a.steps=[{wind:.92,side:1,damage:132,radius:1.2},{wind:1.18,side:-1,damage:150,radius:1.25},{wind:.64,side:1,damage:168,radius:1.2}];a.index=0;this.nextClaw();
 }
 novaClaw(){return this.nova(true);}
 dive(){
  const b=this.b,a=this.begin('flight','黒龍・紫電天翔');
  a.end=FLIGHT.duration;a.wind=a.end*FLIGHT.land;a.sound=0;
  a.path=new DragonFlight(b.pos,b.G.player.pos,b.yaw,b.G.stage,this.turnCount%2?1:-1);
  this.motion={action:'flight',progress:0,bank:0,intensity:1};
 }
 fly(a){
  const b=this.b,G=b.G,p=clamp(a.age/a.end,0,1);
  if(p>.045&&!a.launchReady){this.prepareContact('launch');a.launchReady=true;}
  if(p>.51&&!a.landReady){this.prepareContact('land');a.landReady=true;}
  if(!a.locked && p>=FLIGHT.lock){
   // Capture once. DuelHazards ticks just before us, so the remaining
   // wind-up accounts for the frame that crossed the lock threshold.
   a.locked=true;a.path.lock(G.player.pos);
   const {x,z}=a.path.target;
   const f=this.hazards.addField({x,z,r:3.1,delay:a.wind-a.age,duration:.24,
    damage:this.damage(194),knock:18,color:WARN,fxColor:ARC,singleHit:true});
   if(f)f.advance=()=>{f.ring.scale.setScalar(1);}; // exact landing radius from first warning
  }
  const {yaw,bank}=a.path.sample(p,b.pos);b.yaw=yaw;
  this.motion={action:'flight',progress:p,bank,intensity:1};
  b.hittable=p<.18||p>=FLIGHT.land;
  while(a.sound<FLIGHT_AUDIO.length && p>=FLIGHT_AUDIO[a.sound][0]){
   const [,name,v,pitch]=FLIGHT_AUDIO[a.sound++];G.audio.sfx(name,v,pitch,a.path.sign<0);
  }
  if(!a.lifted && p>=.152){
   a.lifted=true;G.cam.shake(.22);this.contact('launch',a.path.start,a.age-.152*a.end);
   G.vfx.ring(this.point(),.6,3.6,ARC,.53);
   G.vfx.burst(this.point(.14),22,{speed:6,color:ARC,grav:5});
  }
  if(!a.hit&&a.age>=a.wind){
   a.hit=true;G.cam.shake(.78);G.cam.kick(2.6);this.contact('land',a.path.target,a.age-a.wind);
   G.vfx.ring(this.point(),.1,3.1,BOLT,.19);
   G.vfx.flare(this.point(.36),2.85,BOLT,.22);
   G.vfx.burst(this.point(.2),53,{speed:10,color:ARC,grav:9});
  }
  // Compression and recovery are already part of the landing. Avoid a
  // second slump by handing off to the exact same idle pose.
  if(p>=1)this.finish(2.15,'idle');
 }
 nextClaw(){
  const a=this.active,b=this.b,spec=a.steps[a.index];
  a.step={...spec,age:0,serial:++this.serial,generation:this.generation,last:a.index===a.steps.length-1,landed:false};b.yaw=b.dirP();
  this.prepareContact('claw');
  const step=a.step;b.set('artDragonClaw');this.motion={action:'claw',progress:0,intensity:1,side:step.side};
  b.cueBlow(step.wind/ATTACK_RATE-PARRY_LEAD,()=>this.landClaw(step),PARRY_LEAD);
 }
 landClaw(step){
  const b=this.b;if(step.landed||this.active?.step!==step||step.generation!==this.generation||!b.alive||b.broken>0)return;
  step.landed=true;this.swinging=true;
  const wrist=V(),claw=b.dragon.getClawWorld(V(),step.side,wrist),p=b.G.player,hitPos=p.hitPos||p.pos;
  // Resolve the whole paw in the arena plane on the existing parry beat.
  // The talon alone overshoots a player standing against the dragon's body.
  const dx=claw.x-wrist.x,dz=claw.z-wrist.z;
  const px=hitPos.x-wrist.x,pz=hitPos.z-wrist.z;
  const u=clamp((px*dx+pz*dz)/Math.max(1e-8,dx*dx+dz*dz),0,1);
  b.G.vfx.arc(claw,V(0,1,0),V(Math.sin(b.yaw),0,Math.cos(b.yaw)),step.radius/.86,COLOR,.24,1);
  this.contact('claw',claw);
  b.G.audio.sfx('swingHeavy',.95,.45);b.G.cam.shake(.38);
  if(Math.hypot(px-u*dx,pz-u*dz)<=step.radius+(p.radius||.3)){
   // A paw can extend past her. Guard and knockback still face the attacker.
   const hit={artKind:this.prefix,artSerial:step.serial,artGeneration:step.generation,artLast:step.last,lastCut:step.last,from:b.pos.clone(),knock:14,guardKnock:11.5,keen:true,owner:b,dmg:this.damage(step.damage)*b.G.diff.dmg};
   const result=p.tryHit(hit);if(result==='parried')b.onParried(hit);
  }
 }
 nova(chain=false){
  const b=this.b,G=b.G,a=this.begin('nova',chain?'黒龍・紫電震から双爪':'黒龍・紫電震');
  a.wind=1.65;a.end=2.55;a.hit=false;
  if(chain)a.then='claw';
  // Both variants consume the same opening. Never answer one discharge with the other.
  this.tactics.cd.nova=this.tactics.cd.novaClaw=chain?7:5;
  a.field=this.hazards.addField({x:b.pos.x,z:b.pos.z,r:9,diskPulse:true,delay:a.wind,duration:.10,
   damage:this.damage(160),knock:14,color:WARN,singleHit:true,unblockable:true});
  const fx=this.novaFx??=dragonNova(G.scene,a.field.r,G.qname==='low');
  fx.group.position.set(b.pos.x,G.stage.groundY,b.pos.z);
  fx.group.visible=true;fx.update(0);
  this.motion={action:'nova',progress:0,intensity:1};
  return a;
 }
 breath(){
  const b=this.b,a=this.begin('breath','黒龍・紫蝕の息');b.yaw=b.dirP();a.wind=1.34;a.duration=1.85;a.end=3.75;
  a.cone=this.hazards.addCone({x:b.pos.x+Math.sin(b.yaw)*2.8,z:b.pos.z+Math.cos(b.yaw)*2.8,yaw:b.yaw,radius:12.5,halfAngle:.60,
   delay:a.wind,duration:a.duration,damage:this.damage(181),knock:13,mouth:out=>b.dragon.getMouthWorld(out)});
  this.motion={action:'breath',progress:0,intensity:1,sweep:-.44};
  b.G.vfx.glow(b.dragon.getMouthWorld(V()),.3,PALE,.4);
 }
 slam(){
  const b=this.b,a=this.begin('slam','黒龍・墜翼');b.yaw=b.dirP();a.wind=1.36;a.end=2.0;a.start=b.pos.clone();
  this.prepareContact('slam');
  const travel=Math.min(5.2,Math.max(1,b.dist()-1.4));a.target=this.limitPoint(b.pos.clone().add(V(Math.sin(b.yaw)*travel,0,Math.cos(b.yaw)*travel)));
  this.hazards.addField({x:a.target.x,z:a.target.z,r:3.35,delay:a.wind,duration:.24,damage:this.damage(188),knock:17,color:WARN,fxColor:COLOR,singleHit:true});
  this.motion={action:'slam',progress:0,intensity:1};
 }
 pillars(){
  const G=this.b.G,a=this.begin('pillars','黒龍・紫焔の柱');
  a.end=BARRAGE.end;a.warned=0;a.fired=0;a.waves=[];
  this.pillarFx??=dragonPillars(G.scene,G.qname==='low',G.stage.groundY);
  this.motion={action:'pillars',progress:0,intensity:1,pulse:0};
  return a;
 }
 update(dt){
  this.clock+=dt;const b=this.b;if(this.disposed)return false;
  this.updateContacts();this.tactics.update(dt);
  if(!b.alive){if(this.active?.kind==='nova'||this.active?.kind==='pillars')this.reset();return true;}
  if(b.state==='broken'){
   b.broken=Math.max(0,b.broken-dt);this.motion={action:'stagger',progress:clamp(1-b.broken/this.downDuration,0,1),intensity:1};
   b.hitHeight=1.8-.85*smooth(this.motion.progress/.13)*(1-smooth((this.motion.progress-.72)/.28));
   if(b.broken<=0){b.hitHeight=1.8;this.finish(1.15);}return true;
  }
  // Recovery owns its visible pose for the whole opening. In v7 the recoil
  // selected by the last parry was immediately overwritten by idle next frame.
  if(b.state==='recover'&&this.recovery){
   const r=this.recovery;r.age+=dt;this.motion={action:r.action,progress:clamp(r.age/r.duration,0,1),intensity:1};
   // (an ordinary recovery brings the head back round to her after its first beat; a recoil from a parried blow does not)
   if(r.action==='recover'&&r.age>.45)b.turn(b.dirP(),2.2,dt);
   if(b.t>=b.recT){this.recovery=null;b.set('idle');b.cool=this.nextCooldown(b.fast(),b.G.diff.aggro||1);b.blockCD=Math.max(b.blockCD,.25);}
   return true;
  }
  const a=this.active;
  if(a){
   a.age+=dt;b.vel.set(0,0,0);
   if(a.kind==='transform'){
    const p=clamp(a.age/a.end,0,1);b.pos.copy(a.start).lerp(a.destination,smooth((a.age-.55)/1.15));b.turn(b.dirP(),2.4,dt);
    this.motion={action:'roar',progress:p,intensity:1};
    if(this.shards){this.shards.position.copy(b.pos);this.shardMaterial.opacity=.9*(1-smooth((a.age-1.3)/.85));
     for(let i=0;i<this.shards.children.length;i++){const m=this.shards.children[i],angle=m.userData.angle+a.age*1.7,r=.20+smooth((a.age-.20)/1.3)*(1.8+i%4*.22);m.position.set(Math.sin(angle)*r,m.userData.lift+a.age*.43,Math.cos(angle)*r);m.rotation.set(a.age+i,angle,i*.4+a.age);}}
    if(!a.revealed&&a.age>.58){a.revealed=true;b.G.vfx.burst(this.point(1.4),42,{speed:7,color:COLOR,grav:1});b.G.audio.sfx('bigExplode',.75,.43);b.G.cam.shake(.7);}
    if(a.age>=a.end){this.destroyShards();b.dragon.root.scale.setScalar(1);b.hittable=true;this.finish(1.0);}
    return true;
   }
   if(a.kind==='claw'){
    const step=a.step;step.age+=dt;
    if(step.age<step.wind-PARRY_LEAD*ATTACK_RATE)b.turn(b.dirP(),2.7,dt);
    // The model reaches forward and descends through player height at .50;
    // .62 is already the planted/retracted paw. Hold the contact pose until the
    // cue callback lands, including a coarse frame that crosses the hit time.
    const progress=step.landed?.50+.50*clamp((step.age-step.wind)/.43,0,1):.50*clamp(step.age/step.wind,0,1);
    this.motion={action:'claw',progress,intensity:1,side:step.side};
    if(step.landed&&step.age>=step.wind+.43){if(++a.index<a.steps.length)this.nextClaw();else this.finish(1.65);}return true;
   }
   if(a.kind==='nova'){
    if(Math.abs(a.age-a.wind)<1e-9)a.age=a.wind;
    const progress=a.age<a.wind?.65*(a.age/a.wind):.65+.35*((a.age-a.wind)/(a.end-a.wind));
    this.motion={action:'nova',progress:clamp(progress,0,1),intensity:1};
    this.novaFx.update(Math.min(a.age,a.end));
    if(!a.charge&&a.age>=.74){a.charge=true;b.G.audio.sfx('laserCharge',.66,.7);}
    if(!a.crackle&&a.age>=1.41){a.crackle=true;b.G.audio.sfx('zap',.58,.78);}
    if(!a.hit&&a.age+1e-9>=a.wind){
     a.hit=true;b.G.audio.sfx('bigExplode',.95,.52);b.G.audio.sfx('stomp',.85,.48);
     b.G.cam.shake(.72);
    }
    if(a.age+1e-9>=a.end){if(a.then)this.claw();else this.finish(1.9,'idle');}return true;
   }
   if(a.kind==='breath'){
    const progress=a.age<a.wind?.42*a.age/a.wind:a.age<a.wind+a.duration?.42+.43*(a.age-a.wind)/a.duration:.85+.15*(a.age-a.wind-a.duration)/(a.end-a.wind-a.duration);
    this.motion={action:'breath',progress:clamp(progress,0,1),intensity:1,sweep:a.cone?.activeAngle??-.44};
    if(!a.hit&&a.age>=a.wind){a.hit=true;b.G.audio.sfx('bigExplode',.7,.5);b.G.cam.shake(.30);}
    if(a.age>=a.end)this.finish(2.2);return true;
   }
   if(a.kind==='flight'){this.fly(a);return true;}
   if(a.kind==='slam'){
    const progress=clamp(a.age/a.end,0,1);b.pos.copy(a.start).lerp(a.target,smooth((a.age-.52)/(a.wind-.52)));this.motion={action:'slam',progress,intensity:1};
    if(!a.hit&&a.age>=a.wind){a.hit=true;this.contact('slam',a.target,a.age-a.wind);b.G.audio.sfx('stomp',1,.43);b.G.cam.shake(.85);b.G.vfx.burst(this.point(.2),42,{speed:10,color:COLOR,grav:9});}
    if(a.age>=a.end)this.finish(2.35);return true;
   }
   if(a.kind==='pillars'){advanceBarrage(this,a,dt);return true;}
  }
  // A great body turns slowly, but it turns: after the first beat of a recovery the head comes back round to the player,
  // and between attacks it keeps her in front of it (it had stood looking at where she had been).
  if(b.state==='recover'&&b.t>.45&&b.alive)b.turn(b.dirP(),2.2,dt);
  if(b.state==='idle'){
   b.turn(b.dirP(),4.0,dt);
   const distance=b.dist();if(distance>3.3)b.move(b.yaw,2.6*ATTACK_RATE,dt);this.limitPoint(b.pos);
   this.motion={action:distance>3.3?'walk':'idle',progress:0,intensity:1};
   if(b.cool<=0)this.choose(distance);return true;
  }
  this.motion={action:'idle',progress:0,intensity:1};return false;
 }
 syncVisual(dt){
  const b=this.b,dragon=b.dragon;if(!dragon)return;
  const a=this.active,transform=a?.kind==='transform',age=transform?a.age:99;
  // As the last gesture opens, burn through the silk into the rising silhouette.
  if(transform && age<1){
   const k=smooth((age-.41)/.40);
   for(const layer of b.h.sets||[])if(layer.uniforms?.uDissolve)layer.uniforms.uDissolve.value=k;
   if(b.forms?.weapon)b.forms.weapon.visible=age<.61;
  }
  b.h.setVisible(transform&&age<.773);b.trail.u.uAlpha.value=0;
  dragon.root.position.copy(b.pos);dragon.root.rotation.y=b.yaw;
  dragon.root.scale.setScalar(transform ? .16+.84*smooth((age-.37)/1.22) : 1);dragon.setVisible(!transform||age>.39);
  let motion=this.motion;
  if(!b.alive){this.deathAge+=dt;motion={action:'death',progress:clamp(this.deathAge/2.8,0,1),intensity:1};}
  else if(b.state==='wait')motion={action:'idle',progress:0,intensity:1};
  dragon.update(dt,motion);
  if(transform)dragon.set.uniforms.uDissolve.value=1-smooth((age-.39)/.47);
 }
 blocks(){return false;}
 onHit(){this.tactics.note('hit');return true;}
 onBlocked(){return true;}
 onParried(hit){
  this.tactics.note('parry');
  if(!hit||hit.artKind!==this.prefix||hit.artGeneration!==this.generation||this.parried.has(hit.artSerial))return true;
  this.parried.add(hit.artSerial);const b=this.b;b.poise-=hit.artLast?112:72;
  if(b.poise<=0){this.onBreak();return true;}
  if(hit.artLast){this.reset();this.finish(2.6,'recoil');}
  else b.G.vfx.sparks(this.cuePoint(V()),V(0,1,0),14,{speed:8,color:PALE});
  return true;
 }
 onBreak(){
  const b=this.b;if(!b.alive)return true;this.reset();this.destroyShards();b.hittable=true;b.poise=b.maxPoise;b.broken=this.downDuration;b.set('broken');
  this.motion={action:'stagger',progress:0,intensity:1};b.G.audio.sfx('break',.9,.55);b.G.hud.toast('黒龍の体勢を崩した');b.G.cam.shake(.55);b.G.slowMo(.28,.65);return true;
 }
 onPhase(){this.reset();}
 onEnd(won){
  this.updateContacts(true);this.reset();this.destroyShards();
  // A finishing ultimate can already have advanced the collapse before the
  // result camera takes over. Keep that progress instead of standing back up.
  this.motion={action:won?'death':'idle',progress:0,intensity:1};
 }
 dispose(){if(this.disposed)return;this.updateContacts(true);this.reset();this.novaFx?.dispose();this.novaFx=null;this.pillarFx?.dispose();this.pillarFx=null;this.destroyShards();this.disposed=true;}
}
