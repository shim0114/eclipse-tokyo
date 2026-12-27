// The feet follow distance travelled, even when a unit circles or backs away.
// Navigation, the combat clock and the contact volumes are left to the controller.
import { Animator, CH, makePose, sampleClip } from './anim.js';
const ix=Object.fromEntries(CH.map((name,i)=>[name,i*3]));
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const V=()=>new THREE.Vector3();
const dust=[.53,.72,1.13], tau=Math.PI*2;

export class MachineAnimator extends Animator {
 constructor(actor,clips){
  super(actor.model,clips);
  this.unit=actor;this.last=actor.pos.clone();this.phase=.1;
  // The walk keys were authored on the one-handed patrol. Preserve the
  // second wrist target on units whose idle animation uses both hands.
  if(actor.model.gripLocal)this.upper=makePose();
  this.dx=0;this.dz=1;this.speedBlend=0;
  this.lock=0;this.bank=0;this.heading=actor.yaw;this.load=0;
  this.feet=[{side:1,anchor:V(),air:true},{side:-1,anchor:V(),air:true}];
  this.fxPoint=V();this.up=V().set(0,1,0);
 }
 sample(dt){
  super.sample(dt);
  const actor=this.unit,p=this.tmp, kind=actor.kind, g=actor.model.group;
  const sn=Math.sin(actor.yaw),cs=Math.cos(actor.yaw),scale=g.scale.x;
  const dx=(actor.pos.x-this.last.x)/scale,dz=(actor.pos.z-this.last.z)/scale;
  this.last.copy(actor.pos);
  const d=Math.hypot(dx,dz);
  // The controller owns heading. The chest lags yaw while the optics
  // acquire the new line first. Damping stays consistent across frame rates.
  const turn=actor.yaw-this.heading;
  this.heading=actor.yaw;
  const follow=dt>0?-Math.expm1(-dt*14):1;
  this.bank+=(Math.max(-1,Math.min(1,Math.atan2(Math.sin(turn),Math.cos(turn))/Math.max(.001,dt*5.1)))-this.bank)*follow;
  const gait=this.name==='walk'||this.name==='shWalk'||this.name==='njRun';
  const carrying=this.name==='walk'&&this.upper&&this.clips[actor.idleClip];
  if(carrying){
   sampleClip(carrying,this.time,this.upper);
   for(let i=ix.rh;i<ix.lf;i++)p[i]=this.upper[i];
  }
  // Hold the sensor on the player while the chassis is still turning.
  // Only move the neck when the target leaves a small angular dead zone.
  const active=actor.alive && !actor.G.cinematic && (gait||actor.state==='idle'||actor.state==='spawn'||actor.state==='chase');
  const target=actor.G.player?.pos;
  if(target && active){
   const yaw=Math.atan2(target.x-actor.pos.x,target.z-actor.pos.z)-actor.yaw;
   const demand=Math.min(29,Math.max(-29,Math.atan2(Math.sin(yaw),Math.cos(yaw))*57.296));
   if(Math.abs(demand-this.lock)>1.45)this.lock+=(demand-this.lock)*follow;
  }else this.lock*=1-follow;
  p[ix.head+1]+=this.lock*.73;p[ix.neck+1]+=this.lock*.27;
  if(actor.state==='spawn'){
   const wake=smooth((actor.t-.21)/.24);
   p[ix.head]+=13*(1-wake);p[ix.head+2]-=3.7*(1-wake);
  }
  if(kind==='ninja'){
   // Banking follows the path's velocity. The aircraft never cycles feet
   // or emits contact sparks. Reset the filter across a teleport.
   const speed=dt>0&&d<.54?1/Math.max(dt*4.5,d):0;
   const drag=dt>0?-Math.expm1(-dt*6.8):1;
   if(d>=.54)this.dx=this.dz=this.bank=0;
   this.dx+=((dx*cs-dz*sn)*speed-this.dx)*drag;
   this.dz+=((dz*cs+dx*sn)*speed-this.dz)*drag;
   if(gait){
    const roll=this.dx*12+this.bank*5;
    p[ix.hipR+2]-=roll;p[ix.chest+2]-=roll*.29;
    p[ix.head+2]+=roll*.88;p[ix.head+1]+=this.bank*9;
    p[ix.hipR]+=this.dz*4;
    p[ix.lf]-=this.dx*.24;p[ix.rf]-=this.dx*.27;
   }else if(this.name==='stun'||this.name==='hit'){
    p[ix.root+1]=this.name==='stun'?.243:.357;
   }
   return;
  }
  if(gait && dt>0 && d<.54){
   const heavy=kind==='heavy'||kind==='shield';
   const pace=clamp(d/(dt*3.65));
   const u=this.speedBlend>0?1-Math.exp(-dt*19):1;
   if(d>.00005){
    this.dx+=((dx*cs-dz*sn)/d-this.dx)*u;
    this.dz+=((dz*cs+dx*sn)/d-this.dz)*u;
   }
   this.speedBlend+=(pace-this.speedBlend)*u;
   const speed=this.speedBlend, side=Math.abs(this.dx);
   const stride=((heavy?.885:.954)+ .579*speed)*(1-.15*side);
   const accel=Math.max(-1,Math.min(1,(pace-speed)*3.5));
   this.load+=(accel-this.load)*follow;
   this.phase=(this.phase+Math.min(.24,d/stride))%1;
   const contact=.532-.17*speed, cycle=this.phase*tau;
   for(const foot of this.feet){
    const left=foot.side===1,o=left?ix.lf:ix.rf,r=left?ix.lfr:ix.rfr;
    const u=(this.phase+(left?0:.5))%1, plant=u<=contact;
    const v=clamp((u-contact)/(1-contact));
    // Endpoint velocities in swing are -stride, matching the planted
    // leg. The toes initially continue back instead of popping forward.
    const over=(1-contact)*v*(1-v)*(1-2*v);
    const along=plant?(.5*contact-u)*stride:stride*((smooth(v)-.5)*contact-over);
    const lift=Math.sin(Math.PI*v)**2;
    const w=foot.side*(heavy?.176:.128);
    let x=w+along*this.dx*.76,z=.002+along*this.dz;
    if(plant){
     if(foot.air){
      foot.anchor.set(actor.pos.x+(cs*x+sn*z)*scale,actor.pos.y,actor.pos.z+(cs*z-sn*x)*scale);
      if(speed>.47&&!actor.G.cinematic && heavy){
       this.fxPoint.copy(foot.anchor);this.fxPoint.y+=.026;
       actor.G.vfx.sparks(this.fxPoint,this.up,4,{color:dust,life:.165,speed:1.59,spread:1.45,size:.032});
      }
     }
     foot.bound=true;
    }
    // Release only after lift-off. This also keeps the final grounded
    // frame from slipping during an about-turn or sudden change of speed.
    if(foot.bound){
     const wx=(foot.anchor.x-actor.pos.x)/scale,wz=(foot.anchor.z-actor.pos.z)/scale;
     const strength=1-smooth(v/.37);
     x+=(wx*cs-wz*sn-x)*strength;
     z+=(wz*cs+wx*sn-z)*strength;
     if(v>=.37)foot.bound=false;
    }
    foot.air=!plant;
    // Keep the boots separated during a crossover. Toes peel off last.
    p[o]=foot.side*Math.max(.047,Math.min(.36,x*foot.side));
    const roll=Math.sin(2*Math.PI*v)*(18+speed*7)*this.dz;
    // Accommodate the lower point of the sole as the heel turns up.
    const rise=Math.sin(Math.abs(roll)*Math.PI/180)*(roll>0?.131:.077);
    p[o+1]=.115+rise+lift*(.065+.098*speed);
    p[o+2]=Math.max(-.38,Math.min(.39,z));
    p[r]=roll;
    p[r+1]=foot.side*9+this.dx*(9+10*lift);
    p[r+2]=-this.dx*lift*8;
   }
   const sin=Math.sin(cycle),cos=Math.cos(cycle),down=1-Math.cos(2*cycle);
   p[ix.hip]=sin*(heavy?.042:.027);
   p[ix.hip+1]=-.072-.017*down-.018*Math.abs(this.load);
   p[ix.hipR+1]+=cos*7;
   p[ix.chest]+=speed*this.dz*(heavy?5:9)+this.load*6;
   p[ix.chest+1]-=cos*8+this.bank*6;
   p[ix.chest+2]-=this.dx*speed*8+2*sin+this.bank*7;
   p[ix.head]-=this.dz*speed*6+this.load*3;
   p[ix.head+1]+=this.bank*9;
   // Shoulder translation carries into the lower arm on the next beat.
   const counter=Math.cos(cycle-.51)*speed;
   p[ix.clavL+1]-=counter*8;
   p[ix.clavR+1]-=counter*8;
   p[ix.clavL+2]+=Math.abs(counter)*3;
   p[ix.clavR+2]-=Math.abs(counter)*3;
   p[ix.head+2]+=this.dx*speed*5;
   if(carrying){
    // The carry rises a fraction of a beat after the hip as the step
    // lands. Keep the two hands connected during a sharp change of pace.
    p[ix.rh]+=.018*sin*speed;
    p[ix.rh+1]+=.011*down-.008*counter;
    p[ix.rh+2]+=.019*counter;
    p[ix.rb+1]+=.032*counter;
   }else if(!heavy){
    p[ix.rh+2]+=cos*.086*speed;
    p[ix.lh+2]-=cos*.106*speed;
   }
  }else{
   for(const foot of this.feet){foot.air=true;foot.bound=false;}
   this.speedBlend=0;this.load=0;
  }
  if(kind==='gunner'&&actor.state==='fire'&&actor.shots>0 || kind==='sniper'&&actor.state==='recover'&&actor.shot){
   const sniper=kind==='sniper',t=Math.max(0,sniper?actor.t:.16-actor.shotT);
   const k=smooth(t/.028)*(1-smooth((t-.03)/(sniper?.31:.125)))*(sniper?1.32:.86);
   p[ix.chest]-=6*k;p[ix.rh+2]-=.055*k;p[ix.rb+1]+=.078*k;p[ix.hip+2]-=.026*k;
  }
  if(actor.state==='strike' && actor.atk==='thrust'){
   const t=actor.t,air=Math.sin(Math.PI*clamp(t/.30))**2,brake=smooth((t-.255)/.06)*(1-smooth((t-.316)/.13));
   p[ix.hip+1]+=.119*air-.042*brake;p[ix.hipR]+=4.1*air+3.2*brake;
   p[ix.lf+1]+=.14*air;p[ix.rf+1]+=.184*air;p[ix.rfr]+=28*air;
   p[ix.chest+1]-=8*air;p[ix.lh+2]-=.12*air;
  }
 }
}
