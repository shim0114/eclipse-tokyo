// Tsubaki balances over the rear leg before driving the blade through.
// Reuse the duellists' contact sampler and world-space ankle constraints.
import { CH } from '../char/anim.js';
import { WaterFootwork, easeStep } from './water_footwork.js';
const off = name => CH.indexOf(name)*3;
const HIP=off('hip'), PELVIS=off('hipR'), SPINE=off('spine'), HEAD=off('head');
const LF=off('lf'), RF=off('rf'), LFR=off('lfr'), RFR=off('rfr');
const bell=x=>Math.sin(Math.PI*Math.min(1,Math.max(0,x)));
export class ScarletFootwork extends WaterFootwork {
  reset(){super.reset();this.release=1;this.weight=this.twist=0;this.air=0;}
  update(b,dt,s,mx,mz){
    const art=b.art, a=art.active, add=b.anim.add;
    // RivalAnimator matches the running cycle to each knight's actual pace.
    if(b.anim.name==='run'&&(!a||a.kind==='advance')){this.reset();return;}
    if(!a){this.reset();return;}
    // In an attack, one controller owns both feet, including the transition
    // out of the free locomotion cycle. Keep the breathing and cloth motion.
    for(const f of this.feet){
      add.fill(0,f.k,f.k+3);add[f.rot+1]=0;
    }
    const h=s?.returning;
    const sky=a.kind==='sky',comet=a.kind==='comet',side=art.side;
    const y=b.pos.y-(b.G.stage.groundY||0);
    let catchWeight=0,coil=0,drive=0,twist=0;
    if(s&&!s.feint){
      const until=s.wind-s.age, start=Math.max(s.hitT||.15,s.burstTime||.17);
      coil=bell((start+.31-until)/.34);
      const sign=s.clip==='scarletReturn'?-1:1;
      twist=-sign*coil;
      if(!s.followStarted&&until<=0){
        s.followStarted=true;this.release=-until;
        this.weight=s.leap?1:s.clip==='scarletBreak'?.8:s.thrust?.5:.37;
        this.twist=sign*(s.thrust?.35:1);
      }
    }
    if(comet){
      if(a.stage==='aim'){
        coil=easeStep(a.age/a.warn);twist=-coil*side;
      }else if(a.stage==='ride'){
        const t=a.travel/a.len;
        coil=1-easeStep(t/.22);drive=bell(t);twist=side*(drive*.62-coil);
        // The passing blade carries both boots clear until the brake step.
        const lift=bell(a.age/a.ride);
        add[LF+1]+=.167*lift;add[LF+2]+=.12*lift;add[LFR]-=12*lift;
        add[RF+1]+=.266*lift;add[RF+2]-=.16*lift;add[RFR]+=31*lift;
      }else if(a.stage==='turn'){
        catchWeight=bell(a.age/.27);twist=side*bell(a.age/.44);
        add[RF+1]+=.144*bell((a.age-.018)/.24);
        add[LF+1]+=.123*bell((a.age-.17)/.24);
      }
    }
    if(sky&&a.stage==='crouch')coil=1.36*bell(a.age/.42);
    if(y>.018){
      // In the air the knees cross at the apex. Unfold the leading leg
      // before impact, then absorb the remaining weight on the floor.
      this.air=y;
      const f=easeStep(y/(sky?1.9:.96)),back=a.kind==='away';
      const arch=sky&&a.stage==='sow'?Math.sin(a.age*3.1)*bell(a.age/a.sown):0;
      const tuck=sky&&a.stage==='aim'?easeStep(a.age/.62):0;
      add[LF+1]+=(.18+.052*arch+.065*tuck)*f;add[LF+2]+=.12*f;
      add[RF+1]+=.107*f;add[RF+2]-=.134*f;
      add[LFR]+=(12+8*arch)*f;add[RFR]+=23*f;
      twist+=(1+.47*arch)*side*f;drive+=(back?-.68:.6+.35*tuck)*f;
      this.ready=false;
    }else if(this.air){
      this.air=0;
      if(!s?.leap){this.release=0;this.weight=sky?1:.74;this.twist=side*.57;}
    }
    super.update(b,dt,s,h&&h.u<1?h:null);
    if(this.release<.34){
      const t=this.release;
      catchWeight+=this.weight*easeStep(t/.073)*(1-easeStep((t-.073)/.267));
      twist+=this.twist*bell(t/.24);
      this.release+=dt;
    }
    // Keep the last contact's inertia through the next clip blend.
    add[HIP+1]+=.036*drive-.071*coil-.087*catchWeight;
    add[HIP+2]+=.051*drive-.071*coil+.065*catchWeight;
    add[PELVIS]+=6*coil+8*drive+7*catchWeight;add[PELVIS+1]+=9*twist;
    add[SPINE]+=5*drive+5*catchWeight;add[SPINE+1]+=5*twist;add[SPINE+2]-=4*twist;
    add[HEAD]-=4*coil+7*drive+5*catchWeight;add[HEAD+1]-=8*twist;
  }
}
