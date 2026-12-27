// Shizuru and both reflections share this clock. A foot bearing weight keeps
// its world-space IK target, including while the torso turns to acquire a cue.
import { CH, POSE_N, sampleClip } from '../char/anim.js';
const off = name => CH.indexOf(name)*3;
const HIP=off('hip'), PELVIS=off('hipR'), SPINE=off('spine'), HEAD=off('head');
const clamp=x=>Math.max(0,Math.min(1,x));
export const easeStep=x=>(x=clamp(x),x*x*(3-2*x));
const bell=x=>Math.sin(Math.PI*clamp(x));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));

export class WaterFootwork {
 constructor(){
  this.pose=new Float32Array(POSE_N);
  this.feet=['lf','rf'].map(name=>({k:off(name),rot:off(name+'r')}));
  this.reset();
 }
 reset(){this.ready=false;this.extend=0;this.settle=0;this.gather=0;this.stance=0;}
 // 'unit' is either the duellist or a reflection, each with independent IK.
 update(unit,dt,s,returning=null) {
  const a=unit.anim, add=a.add, p=this.pose, g=unit.h.group, pos=unit.pos;
  const yaw=unit.art?g.rotation.y:unit.yaw,c=Math.cos(yaw),sn=Math.sin(yaw),scale=g.scale.x;
  const advance=s && !s.feint && a.clips[s.clip]?.contact;
  const until=s?s.wind-s.age:1;
  const span=s?.burstTime||.17, wind=Math.max(s?.hitT||.1,span);
  const u=clamp(1-until/span);
  const clip=advance&&a.clips[s.clip];
  const swung=clip && s.swung && a.cur===clip;
  if(swung){
   // Sample the contact key on the damage tick at every simulation rate.
   const at=until>0?advance*clamp(1-until/(s.hitT||.1)):advance-until*a.speed;
   a.time=at-dt*a.speed;
   if(a.blendT===0)a.from.set(clip.keys[0].pose);
  }
  if(!a.cur||!dt)return;
  // A reflection finishes its stroke while the next actor has already
  // taken the cue. Carry the solved foot targets into the next blend;
  // Animator.play's raw clip pose omits all corrections from this layer.
  if(this.ready&&a.soles&&a.blendT===0&&a.blendDur>0&&!swung){
   for(const {k} of this.feet)for(let j=k;j<k+6;j++)a.from[j]=a.soles[j];
  }
  sampleClip(a.cur,a.time+a.speed*dt,p);
  if(a.blendT<a.blendDur){
   const k=easeStep((a.blendT+dt)/a.blendDur);
   for(let i=0;i<p.length;i++)p[i]=a.from[i]+k*(p[i]-a.from[i]);
  }
  if(clip&&!s.swung){
   const k=easeStep((wind+.21-until)/.21);
   if(k>0){
    const coil=clip.keys[0].pose;
    for(let i=0;i<add.length;i++)add[i]+=k*(coil[i]-p[i]-add[i]);
    add[HIP+1]-=.04*bell(k);add[HIP+2]-=.055*bell(k);
   }
  }
  if(!this.ready||Math.hypot(pos.x-this.x,pos.z-this.z)>2.2){
   this.reset();this.stance=a.name==='waterLightReady'?0:1;this.x=pos.x;this.z=pos.z;this.ready=true;this.vx=this.vz=0;
   for(const f of this.feet){f.lock=false;f.step=0;}
  }
  const dx=pos.x-this.x,dz=pos.z-this.z;
  this.x=pos.x;this.z=pos.z;
  const mx=(dx*c-dz*sn)/scale,mz=(dx*sn+dz*c)/scale;
  const speed=Math.hypot(mx,mz)/dt;
  const gain=-Math.expm1(-dt*21);
  this.vx+=((speed<3.5?dx/dt:0)-this.vx)*gain;
  this.vz+=((speed<3.5?dz/dt:0)-this.vz)*gain;
  // One leg action per displacement. A new attack can cancel the hand
  // animation within two frames, but the weight transfer must finish once,
  // including when the actor has already handed the next cue to a mirror.
  const ready=a.name==='waterLightReady' && !s && !returning;
  this.stance+=((ready?0:1)-this.stance)*(-Math.expm1(-dt*13));
  this.gather=Math.max(0,this.gather-dt);
  const back=s?.retreat && !returning;
  const lunge=advance && s.burst && u>0 && until>=-dt;
  if(lunge){
   // Latch the distance from the stroke controller, not the changing gap
   // as the player moves. A close attack has no second footstep.
   this.extend=easeStep(((s.burstDistance||0)-.14)/.92);
   this.settle=this.extend>0?.275:0;
  }else{
   this.settle=Math.max(0,this.settle-dt);
  }
  const reach=this.extend*easeStep(this.settle/.23);
  const glide=returning?bell(returning.u)**2:back?bell(s.age/(s.wind-.05))**2:0;
  if(returning){
   const side=returning.side, hold=glide*returning.power;
   add[HIP+1]-=.056*hold;add[HIP+2]-=.045*hold;add[HIP]+=.027*side*hold;
   add[PELVIS]-=5*hold;add[PELVIS+1]+=8*side*hold;
   add[SPINE+2]-=5*side*hold;add[HEAD]+=3*hold;
   add[off('lh')+1]+=.07*hold;add[off('lh')]+=.11*hold;
  }
  const flying=lunge?bell(u)**2*this.extend:0;
  add[SPINE]+=3*flying;add[HEAD]-=2*flying;
  const moving=!!(this.settle>0 || returning || back);
  // A thrust only lifts the leading heel. Plant it at impact and roll
  // over the rear toe. The separate, lower back-skate follows one arc
  // through the whole retreat rather than restarting a reverse run.
  const extension=reach*(lunge?easeStep(u):1);
  // Let the pelvis rise after the front leg has gathered. If it rises as
  // fast as the next hand pose, the extended knee reaches its IK limit
  // and pulls a planted ankle back into the air a second time.
  add[HIP+1]=Math.min(add[HIP+1],-.132*extension-.068*glide-p[HIP+1]);
  for(const f of this.feet){
   const lead=f===this.feet[0], k=f.k;
   const toe=lead?0:Math.max(.016*extension,.052*glide);
   add[k]=(lead?.061+.009*this.stance:-.081-.009*this.stance)-p[k];
   add[k+1]=.115+(lead?.082*flying:toe)-p[k+1];
   const line=lead?.122+this.stance*.068:-.097-this.stance*.073;
   add[k+2]=line+(lead?.248:-.094)*extension+(lead?.082:-.141)*glide-p[k+2];
   add[f.rot]=(lead?3*flying:toe*318)-p[f.rot];
   add[f.rot+1]=(lead?7-4*this.stance:-21+5*this.stance)-p[f.rot+1];
   add[f.rot+2]=-p[f.rot+2];
   if(moving){f.lock=false;f.step=0;}
  }
  if(moving){this.gather=.079;return;}
  // Turn over a planted foot. Pose changes alone (including raising the
  // rapier between two blows) are too small to trigger another step.
  let free=!this.gather&&!this.feet.some(f=>f.step>0);
  const leader=mx<-.001 ? 1 : 0;
  for(let i=0;i<2;i++){
   const f=this.feet[(i+leader)%2], k=f.k;
   const x=p[k]+add[k],z=p[k+2]+add[k+2];
   const cx=pos.x+scale*(x*c+z*sn),cz=pos.z+scale*(z*c-x*sn);
   if(!f.lock){
    f.x=cx;f.z=cz;f.yaw=yaw;
    f.lock=true;
    continue;
   }
   const dist=Math.hypot(cx-f.x,cz-f.z),turn=wrap(f.yaw-yaw);
   if(!f.step && free && (dist>.157||Math.abs(turn)>.81)){
    f.step=.0001;f.fromX=f.x;f.fromZ=f.z;f.fromYaw=f.yaw;free=false;
    // Duration belongs to the step. Braking in the middle must not send
    // the foot backwards to an earlier fraction of a longer animation.
    f.span=.213-.069*easeStep(speed/2.6);
    f.lift=.017+.022*easeStep(speed/2.6);
   }
   if(f.step){
    f.step+=dt;
    const v=clamp(f.step/f.span),k1=easeStep(v);
    const lead=Math.min(.084,.168/Math.max(.01,speed));
    f.x=f.fromX+(cx+this.vx*lead-f.fromX)*k1;
    f.z=f.fromZ+(cz+this.vz*lead-f.fromZ)*k1;
    f.yaw=f.fromYaw+wrap(yaw-f.fromYaw)*k1;
    add[k+1]+=f.lift*bell(v)**2;
    if(v>=1){f.step=0;this.gather=.048;}
   }
   // Keep the knee on its own side even when an outside collision moves
   // the root during the plant. Release at the limit instead of snapping.
   const reach=.24*scale, d=Math.hypot(f.x-cx,f.z-cz);
   if(d>reach){f.x=cx+(f.x-cx)*reach/d;f.z=cz+(f.z-cz)*reach/d;}
   const wx=(f.x-pos.x)/scale,wz=(f.z-pos.z)/scale;
   let lx=wx*c-wz*sn;
   // Bound sideways reach when circling. Neither boot crosses the other
   // when the player reverses at close range. Lunges follow their own arc.
   const side=f===this.feet[0]?1:-1;
   lx=side*Math.max(.041,side*lx);
   add[k]=lx-p[k];add[k+2]=wx*sn+wz*c-p[k+2];
   add[f.rot+1]+=Math.max(-32,Math.min(32,wrap(f.yaw-yaw)*57.296));
  }
 }
}
