// A slash can cancel the previous pose within 30 ms. The hands must reach
// that pose on time, but the full distance across a stride is too long for
// either ankle to travel in two frames. Keep these corrections below the hip.
import { Animator, POSE_N } from './anim.js';
import { C, runCycle, guardCycle } from './player_gait.js';
const feet=[C.lf,C.rf];
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));

export class FootedAnimator extends Animator {
  constructor(h,clips){
    super(h,clips);
    this.soles=new Float32Array(POSE_N);
    this.origin=h.group.position.clone();
    this.footing=false;
  }
  update(dt){
    const pos=this.o.group.position;
    const valid=this.footing && dt>0 && dt<.09 && !this.edgeConstraint &&
      pos.distanceToSquared(this.origin)<4 && this.name!=='death';
    this.footDt=valid && this.previousGround ? dt : 0;
    this.previousGround=valid;
    super.update(dt);
    this.origin.copy(pos);
    this.footDt=0;
  }
  apply(p){
    if(p===this.pose){
      const last=this.soles, dt=this.footDt, add=this.add;
      for(const f of feet){
        if(dt>0){
          const dx=p[f]+add[f]-last[f], dy=p[f+1]+add[f+1]-last[f+1], dz=p[f+2]+add[f+2]-last[f+2];
          const d=Math.hypot(dx,dy,dz);
          // Soft speed limit. A normal running stride is untouched. On
          // interruption, shorten the residual smoothly before toe contact.
          const maxTravel=5.85*dt;
          if(d>maxTravel){
            const excess=d-maxTravel;
            const k=excess*excess/(excess+dt*.85)/d;
            p[f]-=dx*k;p[f+1]-=dy*k;p[f+2]-=dz*k;
          }
          const maxTurn=670*dt;
          for(let i=f+3;i<f+6;i++){
            const turn=p[i]+add[i]-last[i];
            p[i]+=limit(turn,-maxTurn,maxTurn)-turn;
          }
        }
        for(let i=f;i<f+6;i++)last[i]=p[i]+add[i];
      }
      this.supportFeet?.(p);
    }
    super.apply(p);
  }
}

// Match foot travel to displacement in the duellist's own frame. Preserve
// each school’s guard, grip and attack poses, including the authored spins.
export class RivalAnimator extends FootedAnimator {
  constructor(h,clips){
    super(h,clips);
    this.gait=new Float32Array(POSE_N);
    this.side=this.front=this.pace=this.phase=0;
  }
  sample(dt){
    const running=this.name==='run';
    const guard=this.circle && this.name==='ready';
    if(!(dt>0) || !this.footing || !(running || guard)){
      this.side=this.front=this.pace=0;
      super.sample();return;
    }
    const g=this.o.group, c=Math.cos(g.rotation.y), s=Math.sin(g.rotation.y);
    const dx=g.position.x-this.origin.x,dz=g.position.z-this.origin.z;
    const moved=Math.hypot(dx,dz), inv=moved<14*dt?1/(g.scale.x*dt):0;
    const gain=-Math.expm1(-dt*24);
    if(running){
      const v=moved*inv;
      this.pace+=(v-this.pace)*gain;
      // Use the full 62/100 second asset as a gait cycle. The near leg
      // drives off the floor at the cadence implied by current movement.
      const hz=limit(.85+.135*this.pace,this.pace/3.75,2.48);
      this.time+=dt*(hz*this.cur.dur-this.speed);
      super.sample();
      runCycle(this.gait,this.norm%1,this.pace,0,hz);
      for(const f of feet)for(let i=f;i<f+9;i++)this.tmp[i]=this.gait[i];
      this.side=this.front=0;
    }else{
      super.sample();
      this.side+=(limit((dx*c-dz*s)*inv,-2.5,2.5)-this.side)*gain;
      this.front+=(limit((dz*c+dx*s)*inv,-2.5,2.5)-this.front)*gain;
      const speed=Math.hypot(this.side,this.front);
      this.phase=(this.phase+dt*limit(speed/.98,.8,2.35))%1;
      guardCycle(this.tmp,this.phase,this.side,this.front,Math.min(1,speed/1.8));
      this.pace=0;
    }
  }
}
