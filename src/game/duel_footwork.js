// Preload the actual next attack during its wind-up. Root translation is
// controlled by MeasuredArt; this layer only writes visual pose offsets.
import { CH, POSE_N, sampleClip } from '../char/anim.js';

const off=k=>CH.indexOf(k)*3;
const front=off('lf'), back=off('rf'), heel=off('rfr'), hips=off('hip');
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const blend=(a,b,v)=>a+(b-a)*v;
const next=new Float32Array(POSE_N);

function predict(a,dt){
 sampleClip(a.cur,a.time+a.speed*dt,next);
 if(a.blendT<a.blendDur){
   const k=smooth((a.blendT+dt)/a.blendDur);
   for(let i=0;i<next.length;i++)next[i]=blend(a.from[i],next[i],k);
 }
}

// World-space ankle anchors. Give back the lock on toe-off; a four-metre
// dash has a flight phase and cannot be drawn as an ever-longer stride.
function setAnchor(pin,g,x,z,cs,sn){
 const k=g.scale.x;
 pin.x=g.position.x+k*(x*cs+z*sn);
 pin.z=g.position.z+k*(z*cs-x*sn);
}
function pinAnkle(pin,g,add,o,cs,sn,strength,limit){
 const dx=(pin.x-g.position.x)/g.scale.x, dz=(pin.z-g.position.z)/g.scale.x;
 const x=dx*cs-dz*sn-next[o]-add[o], z=dx*sn+dz*cs-next[o+2]-add[o+2];
 const k=strength*Math.min(1,limit/Math.max(.0001,Math.hypot(x,z)));
 add[o]+=x*k; add[o+2]+=z*k;
}

export class DuelFootwork{
 constructor(){
   this.serial=null; this.toe={}; this.plant={}; this.locked=false; this.rear=false;
 }
 update(b,dt,mx,mz,cs,sn){
   const a=b.anim, add=a.add, s=b.art?.step, group=b.h.group;
   const clip=a.clips[s?.clip];
   if(!b.alive || b.dragonActive || b.G.cinematic || b.broken>0 || !a.cur){
     b.art?.scarletFeet?.reset();
     b.art?.waterFeet?.reset();
     this.serial=null; this.locked=this.rear=false; return;
   }
   if(b.art?.scarletFeet){b.art.scarletFeet.update(b,dt,s,mx,mz);return;}
   if(b.art?.waterFeet){
     if(a.name==='run'||b.state==='hit'||b.state==='phase'||b.state==='wait')b.art.waterFeet.reset();
     else b.art.waterFeet.update(b,dt,s?.actor?null:s);
     return;
   }
   const ground=!s?.leap && !s?.clip?.startsWith('astral') && s?.clip!=='powerSlam';
   if(this.locked && this.serial!==s?.serial){
     // In a short combo the next wind starts while the knee is still bent.
     // Finish releasing the plant and lift the foot on its return to guard.
     this.release+=dt;
     const u=clamp(this.release/.115);
     if(u===1 || !b.state.endsWith('Wind') || Math.hypot(mx,mz)>.7)this.locked=false;
     else {
       predict(a,dt);
       pinAnkle(this.plant,group,add,front,cs,sn,1-smooth(u),.19);
       add[front+1]+=.069*Math.sin(Math.PI*u)**2;
     }
   }
   if(!clip?.contact || s.feint || s.actor || !(b.state.endsWith('Wind')||b.state.endsWith('Swing')))return;
   const until=s.wind-s.age;
   const lead=s.hitT||.19, travel=s.burst?(s.burstTime||.17):lead;
   const start=Math.max(lead,travel);
   const load=smooth((start+.245-until)/.245);
   if(!load)return;
   if(this.serial!==s.serial){
     this.serial=s.serial; this.locked=this.rear=false;
   }
   const ready=clip.keys[0].pose;
   if(s.swung && a.cur!==clip)return;
   // The animator blends from its *unlayered* previous pose. Make it
   // continue from the exact anticipation the viewer just saw.
   if(s.swung && a.blendT===0)a.from.set(ready);
   predict(a,dt);
   if(!s.swung){
     for(let i=0;i<next.length;i++)add[i]+=load*(ready[i]-next[i]-add[i]);
   }
   if(!ground)return;
   const progress=clamp(1-until/travel);
   if(!this.rear){
     setAnchor(this.toe,group,next[back]+add[back],next[back+2]+add[back+2],cs,sn);
     this.toe.x-=mx; this.toe.z-=mz; this.rear=true;
   }
   const distance=s.burstDistance||0;
   const push=Math.max(progress,clamp((s.burstDone||0)/.42));
   if(push<.68)pinAnkle(this.toe,group,add,back,cs,sn,load*(1-smooth((push-.20)/.48)),.165);
   const flight=smooth(distance/.74)*Math.sin(Math.PI*progress)**2;
   add[back+1]+=flight*.08;
   add[heel]+=flight*14;
   add[front+1]+=flight*.044;
   add[hips+1]+=flight*.032;
   if(!s.swung)return;
   // Animation may lead the damage event by one simulation tick. Keep
   // the foot clear until the last few centimetres of real translation.
   const left=Math.max(0,distance-(s.burstDone||0));
   const age=a.time+dt*a.speed;
   if(left>.095 && age>=clip.contact*.78){
     add[front+1]+=smooth((left-.095)/.22)*.054;
   }
   if(!this.locked && left<=.095 && age>=clip.contact*.94 && age<clip.contact+.07){
     const land=clip.keys.find(k=>k.t>=clip.contact).pose;
     setAnchor(this.plant,group,land[front],land[front+2],cs,sn);
     this.plant.x+=Math.sin(s.burstYaw||0)*left; this.plant.z+=Math.cos(s.burstYaw||0)*left;
     this.locked=true; this.release=0;
   }
   if(this.locked){
     const u=clamp((age-clip.contact-.07)/.066);
     pinAnkle(this.plant,group,add,front,cs,sn,1-smooth(u),.18);
     if(u===1)this.locked=false;
   }
 }
}
