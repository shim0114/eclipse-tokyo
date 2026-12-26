import { RubyCut, rubyGlass } from '../fx/ruby.js';
// The water school combines fast swordwork and independent echo actors.
// The scarlet school layers physical crystal formations over measured cuts.
import { ScarletFootwork } from './scarlet_footwork.js';
import { WaterFootwork, easeStep } from './water_footwork.js';
import { StrokeWake } from '../fx/stroke_wake.js';
import { MeasuredArt } from './duel_power.js';
import { DuelSpectacle } from './duel_spectacle.js';
import { PARRY_LEAD } from './enemies.js';
import { scatter, CrystalGarden, CRYSTAL } from './duel_crystal.js';
import { CamelliaStorm } from './camellia_storm.js';
import { feint } from './duel_tactics.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const WATER=[.22,1.75,2.35],SCARLET=[2.15,.35,.78];
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
// Tsubaki in a straight line (cometLine): half the width of the lane she marks, and how fast she takes it.
// Tsubaki in the air (skyBloom): how high, the ring she comes down on, how long it is shown, how long the fall takes.
const COMET={width:.8,speed:34},SKY={height:4.5,ring:2.3,warn:.85,fall:.2};

// What each knight answers with, and what makes her reach for it (duel_tactics.js). The old fixed rotation is gone:
// she presses a player who hides behind the guard, waits out one who swings too much, reaches for one who keeps away.
// Shizuru only calls her reflections after the second transition.
const WATER_MOVES=[
 {name:'needles',w:1,near:7},
 {name:'crossing',w:t=>.75+.6*t.distant,far:2},
 {name:'draw',w:t=>.7+.5*t.turtle,near:7.5},
 {name:'cascade',w:.85,near:7},
 {name:'mirrors',phase:2,w:t=>.3+.4*t.turtle,cd:11},
 {name:'mirrorFeint',phase:2,w:t=>.25+.9*t.sharp,cd:10,say:t=>t.sharp>.45&&'見えている刃だけが、刃ではありません。'},
 {name:'rainNeedles',w:t=>.5+1.0*t.sharp+.5*t.turtle,near:6.5,cd:4,say:t=>t.turtle>.6&&'受けるだけでは、水は止まりません。'},
 {name:'tideStep',w:t=>.3+1.3*t.hugging+.6*t.aggressive,near:5,cd:6,say:t=>t.hugging>.55&&'近すぎます。'},
 {name:'stillWater',w:t=>.25+1.4*t.aggressive,near:6.5,cd:8,say:t=>t.aggressive>.6&&'流れに逆らえば、呑まれます。'},
 // (rippleShots — 流れ礫 — is no longer chosen: no knight of the duels throws orbs now. The method stays, unused.)
 {name:'standoff',w:t=>.4+1.1*t.distant+.6*t.sharp,cd:10,say:t=>t.sharp>.4&&'……先に動いた方が、斬られます。'},
 {name:'whirlpool',w:t=>.4+1.2*t.evasive+.6*t.distant,cd:9,say:t=>t.evasive>.5&&'逃げても、流れは追いつきます。'},
];
// Tsubaki: a knight's sword and manners — and what no other knight has: the straight line and the sky. She crosses the
// floor in one line and leaves it standing in crystal behind her; she goes up and sows the floor from the air and comes
// down on it. Her crystal is no longer a grid laid round her opponent: where it comes up is drawn (duel_crystal.js scatter).
const SCARLET_MOVES=[
 {name:'cometLine',w:t=>.9+.9*t.distant+.7*t.evasive,cd:7,say:t=>t.distant>.5&&'一直線に、貫くわ。'},
 {name:'rose',w:1,near:7.5},
 {name:'crossing',w:t=>.75+.6*t.distant,far:2.2},
 {name:'breaker',w:t=>1.15+1.2*t.turtle,near:6,cd:4},
 {name:'crown',w:.8,phase:1,near:7},
 {name:'crystalArray',w:t=>.1+.3*t.turtle,cd:16},
 // (thornVolley — 棘の投槍 — and rally — 打ち返し — are no longer chosen: no knight of the duels throws orbs now.)
 {name:'camelliaStance',w:t=>.3+1.5*t.aggressive+.4*t.hugging,near:6.5,cd:8,say:t=>t.aggressive>.6&&'剣を急ぎすぎね。'},
 {name:'petalDance',w:t=>.5+1.2*t.sharp+.4*t.turtle,near:7,cd:3,say:t=>t.sharp>.5&&'返しが上手ね。……なら、間を変えるわ。'},
 {name:'crystalStep',w:t=>.3+1.3*t.hugging+.5*t.aggressive,near:4.5,cd:6},
 {name:'shieldBash',w:t=>.3+1.4*t.turtle,near:5,cd:5,say:t=>t.turtle>.6&&'守りだけでは、薔薇は散らせない。'},
 {name:'leap',w:t=>2.35+1.0*t.distant+.6*t.evasive,cd:5,say:t=>t.evasive>.55&&'逃げ場は、上にもないわ。'},
 {name:'knightCharge',w:t=>.4+1.0*t.sharp+.5*t.aggressive,cd:12},
];

class BladeDuel extends MeasuredArt {
  constructor(boss,hazards,prefix,color){
    super(boss,hazards,prefix,color);this.turnCount=0;this.side=1;this.lastPattern='';
    this.minimumWhiteWind=.43;this.blockCount=0;
  }
  get movementRate(){return 1;}
  nextCooldown(fast,aggro){return (.23+Math.random()*.13)/(fast*aggro);}
  stepIn(){
    this.begin('advance');this.b.set(this.prefix+'Advance');this.play('run',1.25*this.movementRate,.10);
    this.active.age=0;
  }
  update(dt){
    if(this.tick(dt))return true;
    const b=this.b;
    if(this.custom()&&this.active?.kind==='advance'){
      const a=this.active;a.age+=dt;b.turn(b.dirP(),7,dt);
      if(a.age>.16/this.movementRate)b.move(b.yaw,b.speed*1.85*this.movementRate,dt);
      if(b.dist()<4.7||a.age>1.6/this.movementRate)this.crossing();return true;
    }
    if(b.state==='idle'&&b.alive&&b.broken<=0){
      b.turn(b.dirP(),9,dt);
      const distance=b.dist();
      if(distance>3.25)b.move(b.yaw,b.speed*this.movementRate,dt);
      else if(distance<1.5)b.move(b.yaw+Math.PI,1.8*this.movementRate,dt);
      // Shizuru holds her line at fencing distance until committing to a strike.
      else if(this.prefix!=='artWater')b.move(b.yaw+this.side*Math.PI/2,1.3*this.movementRate,dt);
      b.anim.play(distance>3.25?'run':this.readyClip,{blend:.13,speed:1.05*(distance>3.25?this.movementRate:1)});
      if(b.cool<=0)this.choose(b.dist());return true;
    }
    return false;
  }
  afterStroke(step){
    const b=this.b,from=V(b.pos.x,b.pos.y+1.05,b.pos.z),to=from.clone().add(V(Math.sin(b.yaw)*(step.range||3.6),0,Math.cos(b.yaw)*(step.range||3.6)));
    if(step.thrust)b.G.vfx.beam?.(from,to,.055,this.color,.80);
    if(step.ghost)b.h.spawnGhost(.27,this.color,.28);
    if(step.red&&step.target)b.G.vfx.ring(V(step.target[0],b.pos.y+.07,step.target[1]),.12,step.radius||2.0,this.color,.26);
  }
  onHit(hit){if(super.onHit(hit))return true;return ['idle','guard','hit'].includes(this.b.state);}
  onPhase(){super.onPhase();this.turnCount=this.phase;this.side=-this.side;this.blockCount=0;}
}

export class WaterDuel extends BladeDuel {
  constructor(boss,hazards){
    super(boss,hazards,'artWater',WATER);this.readyClip='waterReady';this.windClip='waterWind';this.parryReward=2.10;
    this.recoverClips=['waterRecover','waterRecoverB'];this.reelClip='waterReel';
    this.readyBlend=.22;
    this.minimumWhiteWind=.43;this.poiseDebt=0;this.spectacle=new DuelSpectacle(boss,hazards,{deferEchoSync:true});this.spectacle.ensureEchoes(2);
    this.waterFeet=new WaterFootwork();
    // Ordinary strings have one readable cue per stroke. Keep feints
    // in her authored counter and mirror arts, never inserted randomly.
    this.noFeint=true;
    for(const e of this.spectacle.echoes){
      e.feet=new WaterFootwork();
      e.h.initGhosts(1);
      e.bb=V();e.bt=V();e.alive=true;e.G=boss.G;e.wake=new StrokeWake(e);
    }
    this.volleySound='swing';this.volleyPitch=1.7;this.feintClip='waterCut';
    // No opening but the broken posture (MeasuredArt.breakOff): she is not where the string ended — a step through the
    // water to a place out of reach, and she stands ready there.
    this.away={dist:5.2,blink:true,chance:.45,cool:.3,pay:30};
  }
  // (heavy first-form armour slows her; the second form is her own pace; the last form is quicker still — she says so)
  get movementRate(){return this.phase===0?.85:this.phase===2?1.07:1;}
  // The former final-form density is now the starting point. Later forms add
  // changes of direction and actors, never shorten the white-cue reaction time.
  // She does not guard: speed is her guard. Only her still-water stance meets a blow.
  blocks(o){return this.active?.kind==='stance'?super.blocks(o):false;}
  nextCooldown(fast,aggro){return (.18+Math.random()*.08)/(fast*aggro*this.movementRate);}
  choose(distance){
    this.turnCount++;this.side*=-1;
    if(this.phase===2&&this.firstMirror){this.firstMirror=false;this.mirrors();return true;}
    if(distance>10&&Math.random()<.6){this.stepIn();return true;}
    return this.pickMove(WATER_MOVES,distance,'needles');
  }
  reset(clearFields=true){
    super.reset(clearFields);this.poiseDebt=0;
    // A new sequence clears transient warnings, not the final formation.
    // Reuse the very same actors, ankle locks, and in-progress return steps.
    if(!this.keepEchoes())for(const e of this.spectacle.echoes){
      e.waterPlaced=false;e.retreat=null;e.wake.clear();e.h.updateGhosts(1);
    }
  }
  onEnd(){this.ended=true;super.onEnd();}
  dispose(){
    if(this.disposed)return;
    for(const e of this.spectacle.echoes)e.wake.dispose();
    super.dispose();
  }
  finish(seconds=1,rewarded=false){
    if(this.poiseDebt>0&&this.b.alive&&this.b.broken<=0){this.b.poise=0;this.b.breakPoise();return;}
    super.finish(seconds,rewarded);
    this.keepEchoes();
  }
  onPhase(){
    this.readyClip=this.phase?'waterLightReady':'waterReady';
    this.windClip=this.phase?'waterLightWind':'waterWind';
    this.waterFeet.reset();
    this.firstMirror=this.phase===2;
    this.awaitScene=this.firstMirror;
    super.onPhase();
  }
  // Form a triangle around Kaguya. At the rim, bend each ray towards the
  // accessible half of the circle rather than stacking both actors at a wall.
  station(i,origin){
    const b=this.b,p=b.G.player.pos,st=b.G.stage,side=i?1:-1;
    const radius=2.85,limit=st.arena-1.3,x=p.x-st.cx,z=p.z-st.cz;
    const gap=2*Math.PI/3,goal=origin+side*gap;
    let angle=goal;
    const r=Math.hypot(x,z);
    const outside=a=>Math.hypot(x+radius*Math.sin(a),z+radius*Math.cos(a))>limit;
    if(r+radius>limit && r>.001 && (outside(origin+gap)||outside(origin-gap))){
      const inward=Math.atan2(-x,-z);
      const span=Math.acos(clamp((r*r+radius*radius-limit*limit)/(2*r*radius),-1,1));
      const axis=Math.atan2(Math.sin(origin-inward),Math.cos(origin-inward));
      // Bias towards each accessible tangent when the player is cornered.
      // A flank blocked by the wall moves across centre if the real knight
      // is already holding that tangent.
      const center=clamp(axis,-span,span),free=span-side*center;
      let rel=side*Math.min(span,side*center+gap);
      if(free<.46)rel=center-side*Math.min(span,.9-free*.1);
      angle=inward+rel;
    }
    return this.spectacle.legal(p.clone().add(V(Math.sin(angle)*radius,0,Math.cos(angle)*radius)),1.3);
  }
  keepEchoes(){
    const b=this.b;
    if(this.phase!==2||!b.alive||this.disposed||this.ended||this.awaitScene||!b.hittable||
       ['wait','dead','clash'].includes(b.state))return false;
    // Reveal the two figures as she raises her sword at the end of
    // the change. Hold still under the player's ultimate.
    if(b.G.cinematic && !this.spectacle.echoes[0].waterPlaced && !(b.state==='phase'&&b.anim.name===this.readyClip))return false;
    const p=b.G.player.pos,origin=Math.atan2(b.pos.x-p.x,b.pos.z-p.z);
    for(let i=0;i<2;i++){
      const e=this.spectacle.echoes[i];
      if(!e.waterPlaced||e.waterPhase!==this.phase){
        const point=this.station(i,origin),angle=Math.atan2(point.x-p.x,point.z-p.z);
        e.anim.add.fill(0);e.feet.reset();e.retreat=null;e.wait=.11+i*.17;e.wake.clear();
        this.spectacle.placeEcho(i,point,angle+Math.PI,this.readyClip);
        // Only the real duellist carries the orbit of eight mirrors.
        // Both reflections wear her light uniform, with an aquatic tint.
        e.forms.setPhase(1);e.h.setFlash(.14,.74,.95,.23);
        e.anim.time=i*.37;e.waterPlaced=true;e.waterPhase=this.phase;
        b.G.vfx.ring(e.pos.clone().add(V(0,.08,0)),.1,.84,WATER,.38);
      }else if(!e.visible){e.visible=true;e.h.setVisible(true);e.root.visible=true;}
    }
    return true;
  }
  updateEchoFormation(dt){
    const b=this.b;
    if(this.awaitScene){this.awaitScene=false;return;}
    if(!this.keepEchoes())return;
    const p=b.G.player.pos,origin=Math.atan2(b.pos.x-p.x,b.pos.z-p.z);
    for(let i=0;i<2;i++){
      const e=this.spectacle.echoes[i];if(this.step?.echo===i)continue;
      e.wait-=dt;
      const desired=Math.atan2(p.x-e.pos.x,p.z-e.pos.z)-e.yaw;
      e.yaw+=clamp(Math.atan2(Math.sin(desired),Math.cos(desired)),-dt*6.4,dt*6.4);
      if(e.wait>0||e.feet.settle>0)continue;
      // Hold the new line after a thrust. Only a real change of flank or
      // lost spacing justifies another step, never the thrust itself.
      if(!e.retreat){
        const side=i?1:-1;
        const target=this.station(i,origin);
        const d=target.distanceTo(e.pos);
        const next=this.sequence?.steps[this.sequence.index+1];
        const timeLeft=this.step?this.step.wind-this.step.age:0;
        const available=next?.echo===i?timeLeft:.45;
        const crowded=e.pos.distanceTo(p)<1.15||e.pos.distanceTo(b.pos)<.81;
        if((d>1.73||crowded&&d>.66)&&available>.32){
          const reach=Math.min(1,3.65/d);
          const from=e.pos.clone(),to=e.pos.clone().lerp(target,reach);
          // Bow the return path outwards. A mirror overtaken by a dodge
          // should re-form on its flank without crossing Kaguya's centre.
          const dx=(to.x-from.x)/(d*reach),dz=(to.z-from.z)/(d*reach);
          const outward=(from.x-p.x)*dz-(from.z-p.z)*dx;
          const arc=(Math.sign(outward)||side)*clamp(1.52-Math.abs(outward),.16,1.3);
          e.retreat={from,to,u:0,side,bendX:dz*arc,bendZ:-dx*arc,
            duration:Math.min(available,.36/this.movementRate+.052*clamp(d-1)),power:clamp(d/2.27)};
        }
        e.anim.play(this.readyClip,{blend:.235,speed:i?1.015:.975});
      }
      const slide=e.retreat;
      if(!slide)continue;
      slide.u=clamp(slide.u+dt/slide.duration);
      const u=easeStep((slide.u-.105)/.775),bow=4*u*(1-u);
      e.pos.lerpVectors(slide.from,slide.to,u);
      e.pos.x+=slide.bendX*bow;e.pos.z+=slide.bendZ*bow;
      this.spectacle.legal(e.pos);
      if(slide.u>=1){
        e.retreat=null;e.wait=.35;
        b.G.vfx.ring(e.pos.clone().add(V(0,.052,0)),.06,.59,WATER,.26);
      }
    }
  }
  syncMirrors(dt){
    // Evaluate each skinned figure once. The same sampled tip drives both
    // the white cue and the short, curved trail of the attacking reflection.
    for(const e of this.spectacle.echoes){
      e.h.updateGhosts(e.visible?dt:1);
      if(!e.visible){e.wake.clear();continue;}
      e.anim.add.fill(0);
      e.feet.update(e,dt,this.step?.actor===e?this.step:null,e.retreat);
    }
    this.spectacle.syncEchoes(dt);
    for(const e of this.spectacle.echoes)if(e.visible){
      e.h.bladeWorld(e.bb,e.bt);
      const s=this.step,attacking=s?.actor===e&&!s.feint&&(s.swung||s.burstDone>0);
      e.wake.update(dt,attacking);
      e.G.vfx.cuts?.footfall?.(e,dt,'echo');
      if(attacking&&!s.ghostMade&&s.burstDone>.16){
        s.ghostMade=true;e.h.spawnGhost(.17,WATER,.19);
      }
    }
  }
  cuePoint(out){
    const h=this.step?.actor?.h||this.b.h,base=V(),tip=V();h.bladeWorld(base,tip);return out.copy(base).lerp(tip,.68);
  }
  sequenceStart(steps,label,recovery=.95,o={}){
    // In the third form the second and fourth beats can belong to the
    // wings. Reassign slots rather than adding simultaneous attacks.
    if(this.phase===2&&!o.solo&&!steps.some(s=>s.echo!==undefined)){
      let wing=this.side===1?0:1;
      steps=steps.map((s,i)=>{
        if(!(i%2)||i===steps.length-1||s.red||s.wave||s.feint||s.clip==='waterIai')return s;
        const echo=wing;wing=1-wing;
        return {...s,echo,wind:Math.max(.53,s.wind),windClip:'waterMirrorReady',
          burst:2.5,damage:Math.min(94,s.damage),follow:.055};
      });
    }
    const rate=this.movementRate;
    if(rate!==1){
      // Heavy first-form armour slows the whole preparation and stroke together; the last form quickens them together.
      // Keep the same authored contact pose and the full .35s white cue window (nextStep floors every wind).
      steps=steps.map(s=>({...s,wind:s.wind/rate,hitT:(s.hitT??.10)/rate,follow:(s.follow??.045)/rate,
        speed:(s.speed??(s.echo!==undefined?1.24:.86))*rate,windSpeed:(s.windSpeed??(s.echo!==undefined?1:.8))*rate,
        burstTime:(s.burstTime??.17)/rate,approachSpeed:(s.approachSpeed??2.8)*rate}));
    }
    super.sequenceStart(steps,label,recovery,o);
  }
  nextStep(){
    const seq=this.sequence,spec=seq.steps[seq.index];
    if(spec.echo===undefined){
      const startYaw=this.b.yaw;
      super.nextStep();
      if(!spec.red){
        // The old forward foot carries the follow-through. Turn on the next
        // leg during preparation instead of snapping both feet in one tick.
        this.step.startYaw=this.b.yaw=startYaw;
      }
      if(!spec.feint){
        // Close only the gap beyond a normal lunge. At fencing distance
        // the torso turns across a stable base, even through a long string.
        if(!spec.red)this.step.lungeLeft=clamp(this.b.dist()-3.65,0,.60);
        this.step.hitT=(spec.clip==='waterIai'?.167:.145)/this.movementRate;
        if(spec.burst)this.step.burstTime=Math.max(this.step.burstTime||0,.174/this.movementRate);
      }
      return;
    }
    this.keepEchoes();
    const b=this.b,actor=this.spectacle.echoes[spec.echo];
    if(!actor.visible){this.finish(.7);return;}
    const step=this.step={...spec,actor,age:0,wind:Math.max(spec.feint?.45:this.minimumWhiteWind,spec.wind),swung:false,landed:false,last:seq.index===seq.steps.length-1,serial:++this.serial,generation:this.generation,index:seq.index,burstDone:0};
    actor.retreat=null;actor.wait=.106;actor.wake.clear();
    step.stopDistance=1.68;
    step.burstTime=.172/this.movementRate;
    step.hitT=.151/this.movementRate;
    actor.yaw=Math.atan2(b.G.player.pos.x-actor.pos.x,b.G.player.pos.z-actor.pos.z);
    actor.anim.play(spec.windClip||'waterMirrorReady',{force:true,blend:.06,speed:spec.windSpeed||1});
    b.set('artWaterEchoWind');this.swinging=false;this.play(this.readyClip,1,.08);b.vel.set(0,0,0);
    b.G.vfx.flare(actor.pos.clone().add(V(0,1.25,0)),.85,WATER,.18);
    // A reflection that only threatens: the same step in, no glint. Only the glint says which blade is real.
    if(!spec.feint)b.cueBlow(step.wind-PARRY_LEAD,()=>this.landEcho(step),PARRY_LEAD);
  }
  landEcho(step){
    const b=this.b;if(this.step!==step||step.generation!==this.generation||!b.alive||b.broken>0)return;
    step.landed=true;const actor=step.actor,p=b.G.player,hit=p.hitPos||p.pos,dx=hit.x-actor.pos.x,dz=hit.z-actor.pos.z;
    const angle=Math.atan2(dx,dz)-actor.yaw,delta=Math.atan2(Math.sin(angle),Math.cos(angle)),from=actor.pos.clone().add(V(0,1.05,0));
    this.impact={artKind:this.prefix,artSerial:step.serial,artGeneration:this.generation,artLast:step.last,lastCut:step.last,waterEcho:step.echo};
    b.G.vfx.arc(from,V(0,1,0),V(Math.sin(actor.yaw),0,Math.cos(actor.yaw)),(step.range||3.6)*.5,WATER,.22,step.arc||1.18);
    if(step.thrust)b.G.vfx.beam?.(from,from.clone().add(V(Math.sin(actor.yaw)*(step.range||3.6),0,Math.cos(actor.yaw)*(step.range||3.6))),.045,WATER,.7);
    const touch=actor.h.rig.b('footL').getWorldPosition(V());touch.y=b.G.stage.groundY+.042;
    b.G.vfx.ring(touch,.06,.73,WATER,.235);
    b.G.vfx.sparks(touch,V(-Math.sin(actor.yaw),.51,-Math.cos(actor.yaw)),9,{speed:2.7,life:.26,color:WATER,grav:6,size:.035});
    this.sound('swing',.72,1.56);b.G.cam.shake(.12);
    if(Math.hypot(dx,dz)<(step.range||3.6)+(p.radius||.3)&&Math.abs(delta)<(step.arc||1.18)){
      const result=p.tryHit({...this.impact,dmg:this.damage(step.damage)*b.G.diff.dmg,owner:b,from,knock:5.5,guardKnock:3,keen:true});
      if(result==='parried')b.onParried({...this.impact});
    }
  }
  updateMelee(dt){
    const s=this.step,b=this.b;
    if(!s)return super.updateMelee(dt);
    // cueBlow advances once more at the end of this simulation tick. Match
    // it even when a glint fell between frames, or time dilation changed.
    if(!s.red&&!s.feint&&b.blowT>0){
      s.age=s.wind-b.blowT;
      if(b.blowT-dt<=.004)s.age=s.wind-dt;
    }
    if(!s.actor){
      if(s.startYaw!==undefined){
        const dir=b.dirP()-s.startYaw;
        const u=clamp((s.age+dt)/Math.min(.172,s.wind-PARRY_LEAD));
        b.yaw=s.startYaw+Math.atan2(Math.sin(dir),Math.cos(dir))*easeStep(u);
        if(u===1)s.startYaw=undefined;
      }
      // Face the locked line on the cue tick even under a coarse timestep.
      if(!s.red&&!s.feint&&b.cueT>0&&b.cueT<=dt)b.yaw=b.dirP();
      return super.updateMelee(dt);
    }
    const e=s.actor;s.age+=dt;
    b.turn(b.dirP(),9,dt);
    // Commit both heading and distance as soon as the glint occurs. An
    // evasion during the cue never drags either end of the attack with it.
    if(s.burstDistance===undefined){
      const p=b.G.player.pos,dx=p.x-e.pos.x,dz=p.z-e.pos.z,d=Math.hypot(dx,dz);
      if(d>.01)e.yaw=Math.atan2(dx,dz);
      if(s.age>=s.wind-PARRY_LEAD||(!s.feint&&b.cueT<=dt)){
        s.burstYaw=e.yaw;
        s.burstDistance=Math.min(s.burst||1.15,Math.max(0,d-s.stopDistance));
      }
    }
    if(s.burstDistance&&!s.landed){
      const done=s.burstDistance*easeStep(1-(s.wind-s.age)/s.burstTime);
      const delta=Math.max(0,done-s.burstDone);
      e.pos.x+=Math.sin(s.burstYaw)*delta;e.pos.z+=Math.cos(s.burstYaw)*delta;
      this.spectacle.legal(e.pos);s.burstDone=done;
    }
    if(s.feint){
      if(!s.swung&&s.age>=s.wind-.17){s.swung=true;e.anim.play(s.clip||'waterCut',{force:true,blend:.05,speed:.45});}
      if(!s.landed&&s.age>=s.wind){s.landed=true;b.G.vfx.ring(e.pos.clone().add(V(0,.08,0)),.12,1.05,WATER,.34);this.sound('swing',.25,1.9);e.anim.play('waterMirrorReady',{force:true,blend:.12,speed:1});}
    }else if(!s.swung&&s.age>=s.wind-(s.hitT||.10)){s.swung=true;e.anim.play(s.clip||'waterCut',{force:true,blend:.025,speed:s.speed||1.24});b.set('artWaterEchoSwing');}
    if(this.step!==s)return true;
    if(s.landed&&s.age>=s.wind+(s.follow||.045)){
      const seq=this.sequence;if(++seq.index<seq.steps.length)this.nextStep();else this.settle(seq.recovery);
    }
    return true;
  }
  update(dt){
    this.updateEchoFormation(dt);const handled=super.update(dt);
    // Evaluate the model once, after this frame's movement, aim and clip choice.
    this.syncMirrors(dt);return handled;
  }
  prepareIncomingHit(hit){
    const b=this.b;if(!hit||!b.alive||!b.hittable)return hit;
    if(this.phase<2&&b.hp<=b.maxHp*(b.duel.phaseThresholds||[.66,.33])[this.phase]+.0001)return hit;
    const scale=hit.riposte?.30:1,mul=b.poiseMul||1;
    let poise=(hit.poise||8)*scale;
    if(this.sequence&&(!this.step?.last||!this.step?.landed)&&b.broken<=0){
      const damage=poise*mul,available=Math.max(0,b.poise-1);
      if(damage>available){this.poiseDebt+=damage-available;poise=Math.max(.000001,available/mul);}
    }
    return poise===(hit.poise||8)?hit:{...hit,poise};
  }
  onParried(hit){
    this.tactics.note('parry');
    const b=this.b,o=hit?.artKind===this.prefix?hit:this.impact;
    if(!o||o.artGeneration!==this.generation||this.parried.has(o.artSerial))return true;
    if(o.artTag==='standoff'){
      this.parried.add(o.artSerial);b.poise=Math.max(1,b.poise-70);this.hazards.clear();this.dangerUntil=this.clock;
      b.G.hud.toast('見切り — 居合を返した');b.G.slowMo?.(.3,.55);b.G.vfx.flare(this.point(b.pos.x,b.pos.z,1.2),2.4,WATER,.3);
      b.bark?.('standoff-lost','……見事です。',1.6,14);this.finish(this.parryReward*1.7,true);return true;
    }
    this.parried.add(o.artSerial);const loss=o.artLast?28:9;
    if(o.artLast){
      if(this.poiseDebt>0||b.poise<=loss){b.poise=0;b.breakPoise();return true;}
      b.poise-=loss;this.hazards.clear();this.dangerUntil=this.clock;this.finish(this.parryReward,true);
    }else{
      const available=Math.max(0,b.poise-1);this.poiseDebt+=Math.max(0,loss-available);b.poise=Math.max(1,b.poise-loss);
      b.G.vfx.sparks(this.point(b.pos.x,b.pos.z,1.2),V(0,1,0),9,{speed:6,color:[2.6,2.2,1.4]});
    }
    return true;
  }
  cut(clip,wind,extra={}){
    return {clip,wind,hitT:.10,damage:79,range:3.65,arc:1.18,burst:1.8,burstTime:.13,
      stopDistance:1.5,follow:this.phase?.025:.035,speed:this.phase?1.26:1.18,sound:'swing',pitch:1.52,volume:.68,
      knock:5.5,guardKnock:3,shake:.10,ghost:true,...extra};
  }
  needles(){
    this.lastPattern='needles';
    const steps=[this.cut('waterThrust',.72,{thrust:true,burst:3.7,arc:.54,range:4.1}),
      this.cut('waterCut',.45),this.cut('waterReturn',.46,{burst:2.0}),
      this.cut('waterThrust',.45,{thrust:true,arc:.5,damage:77}),this.cut('waterCut',.55,{burst:2.1})];
    if(this.phase===2)steps.push(this.cut('waterReturn',.43),this.cut('waterCut',.47,{burst:2.4}));
    steps.push(this.cut('waterThrust',.67,{thrust:true,damage:108,range:4.2,arc:.55,follow:.17}));
    this.sequenceStart(steps,this.phase===2?'鏡花・三身の細雨':'水鏡・六重の細雨',.90);
  }
  crossing(){
    this.lastPattern='crossing';const count=this.phase===2?6:4,steps=[];
    for(let i=0;i<count;i++)steps.push(this.cut(i%2?'waterReturn':'waterCut',i===0?.78:i%3===2?.46:.51,{
      burst:i===0?5.4:2.6,burstTime:.16,
      windClip:'waterSide',damage:88+i*3,arc:1.15,follow:.035}));
    steps.push(this.cut('waterThrust',.81,{thrust:true,damage:119,burst:2.6,arc:.55,range:4.25,follow:.18}));
    this.sequenceStart(steps,this.phase===2?'流転・三身の交差':'流転・水月の交差',1.0);
  }
  draw(){
    this.lastPattern='draw';
    const steps=[this.cut('waterIai',1.0,{windClip:'waterSheath',hitT:.12,burst:5.8,burstTime:.16,damage:122,range:4.2,follow:.09}),
      this.cut('waterReturn',.48,{damage:88,burst:1.3}),this.cut('waterThrust',.55,{thrust:true,range:4.1,arc:.55})];
    if(this.phase===2)steps.push(this.cut('waterCut',.43),this.cut('waterReturn',.47,{burst:2.3}));
    steps.push({red:true,clip:'waterIai',windClip:'waterSheath',wind:.90,hitT:.12,damage:131,radius:1.65,forward:2.4,burst:1.3,burstTime:.16,ghost:true,follow:.12,shake:.2,speed:1.2,sound:'crescent',pitch:1.5});
    steps.push(this.cut('waterCut',.73,{damage:114,burst:2.8,follow:.18}));
    this.sequenceStart(steps,this.phase===2?'鏡花水月・三身の抜刀':'鏡花水月・無音の抜刀',1.10);
  }
  cascade(){
    this.lastPattern='cascade';
    const steps=[this.cut('waterThrust',.75,{thrust:true,burst:3.5,arc:.5}),
      this.cut('waterCut',.44),this.cut('waterReturn',.44),
      this.cut('waterThrust',.76,{thrust:true,damage:107,range:4.2,arc:.55}),this.cut('waterCut',.46,{burst:2.7})];
    if(this.phase===2)steps.push(this.cut('waterReturn',.43),this.cut('waterThrust',.49,{thrust:true,range:4.2,arc:.55}));
    steps.push(this.cut('waterIai',.89,{windClip:'waterSheath',damage:124,burst:3.2,follow:.18}));
    this.sequenceStart(steps,this.phase===2?'鏡花・尽きぬ三つの流れ':'鏡花・流れを断つ六閃',1.0);
  }
  mirrors(){
    if(this.phase<2)return this.needles();
    this.lastPattern='mirrors';
    // Vary the opening side and the gaps between changes of attacker.
    // Every impact still has a single glint and the finisher is always hers.
    const order=Math.random()<.5
      ?[0,-1,1,-1,0,1,-1,0,-1,1,0,-1]
      :[0,1,-1,1,-1,0,-1,1,0,-1,1,-1];
    if(Math.random()<.5)for(let i=0;i<order.length;i++)if(order[i]>=0)order[i]=1-order[i];
    const steps=order.map((id,i)=>{const last=i===order.length-1;return this.cut(last?'waterIai':id===0?'waterCut':id===1?'waterReturn':'waterThrust',last?.93:i===0?.78:i%3===1?.55:.49,{
      ...(id>=0?{echo:id}:{}),windClip:last?'waterSheath':'waterMirrorReady',thrust:id<0&&!last,damage:last?128:89+this.phase*4,range:last?4.2:3.7,arc:last?1.18:id<0?.62:1.18,follow:last?.18:.045,burst:last?3.0:2.5});});
    this.sequenceStart(steps,'鏡花水月・三身十二連',1.15);
  }
  // 虚実: a reflection steps in and winds up with no glint; the real blade comes from beside it, glinting.
  mirrorFeint(){
    if(this.phase<2)return this.crossing();
    this.lastPattern='mirrorFeint';
    const F=(id,w)=>feint('waterCut',w,{echo:id,windClip:'waterMirrorReady'}),E=(id,clip,w,o={})=>this.cut(clip,w,{echo:id,windClip:'waterMirrorReady',range:3.7,arc:1.18,damage:88,follow:.045,burst:2.5,...o});
    const steps=[F(0,.66),this.cut('waterCut',.52,{burst:2.6}),
      F(1,.6),this.cut('waterThrust',.58,{thrust:true,arc:.55,range:4.2,burst:3.4}),E(1,'waterReturn',.5)];
    steps.push(F(0,.55),this.cut('waterReturn',.47,{burst:2.2}),E(0,'waterThrust',.5,{thrust:true,arc:.62}));
    steps.push(this.cut('waterIai',.9,{windClip:'waterSheath',damage:126,burst:3.2,range:4.2,follow:.18}));
    this.sequenceStart(steps,'鏡花・虚実三身',1.05);
  }
  // 時雨: thrusts at an uneven rain-rhythm; two of them are held in the sheath a breath longer.
  rainNeedles(){
    this.lastPattern='rain';const p=this.phase;
    const T=(w,o={})=>this.cut('waterThrust',w,{thrust:true,arc:.52,range:4.15,burst:2.2,damage:80,...o});
    const steps=[T(.66,{burst:3.6}),T(.45),T(.98,{windClip:'waterSheath',damage:96}),T(.45),T(.47)];
    if(p===2)steps.push(T(.92,{windClip:'waterSheath',damage:98}),T(.44),T(.46));
    steps.push(this.cut('waterCut',.74,{damage:112,burst:2.6,follow:.18}));
    this.sequenceStart(steps,p===2?'鏡花・三身の時雨':'水鏡・時雨',.95);
  }
  // 引き潮: she gives ground, sends the tide along a marked lane, and comes back with it.
  tideStep(){
    this.lastPattern='tide';const p=this.phase;
    const steps=[feint('waterReturn',.6,{retreat:2.6,still:true,windClip:'waterSide'}),
      {red:true,wave:true,clip:'waterIai',windClip:'waterSheath',wind:.86,hitT:.12,damage:122,width:.9,length:17,height:2.6,waveSpeed:17,knock:11,follow:.06,speed:1.2,sound:'crescent',pitch:1.45,shake:.18,tint:'water'},
      this.cut('waterIai',.8,{windClip:'waterSheath',burst:6.0,burstTime:.2,range:4.3,damage:121,follow:.14})];
    if(p===2)steps.push(this.cut('waterReturn',.47,{burst:2.2}),this.cut('waterThrust',.55,{thrust:true,arc:.55,range:4.2}));
    this.sequenceStart(steps,['水鏡・引き潮','水鏡・返し潮','鏡花・三身の大潮'][p],1.0,{exact:true});
  }
  // 明鏡止水: the sword goes back into the sheath. Strike her face and the draw answers; wait, and she draws anyway;
  // roll round her and she is open.
  stillWater(){
    this.lastPattern='still';const p=this.phase;
    this.stanceStart({label:p===2?'鏡花・明鏡止水':'水鏡・明鏡止水',hold:1.6-p*.12,clip:'waterSheath',speed:.7,side:this.side,
      counter:()=>{
        const steps=[this.cut('waterIai',.46,{windClip:'waterSheath',burst:2.2,damage:118,range:4.1,follow:.06})];
        if(p===2)steps.push(this.cut('waterReturn',.46,{damage:94}));
        this.sequenceStart(steps,'明鏡・返しの抜刀',1.0,{exact:true,solo:true});
      },
      timeout:()=>this.sequenceStart([this.cut('waterIai',.72,{windClip:'waterSheath',burst:6.2,burstTime:.2,damage:124,range:4.3,ghost:true,follow:.12}),
        this.cut('waterReturn',.5)],'明鏡・流れ抜き',1.0,{exact:true})});
  }
  // 流れ礫: drops flicked from the blade that swing out wide and come back onto her mark, one by one, each from the other
  // side; every one can be parried straight back at her.
  rippleShots(){
    this.lastPattern='ripple';const p=this.phase,n=p>=2?3:2,list=[];
    for(let i=0;i<n;i++){const s=i%2?this.side:-this.side;list.push({at:.35+i*.3,side:0,bow:s*(1.6+.3*(i%3)),speed:11+p*.6,damage:76+p*5,charge:.55,clip:i%2?'waterReturn':'waterCut'});}
    this.volleyStart(list,['水鏡・流れ礫','水鏡・八重の流れ礫','鏡花・渦巻く流れ礫'][p],.5,0x9de4ff,24,true);
  }
  // 居合の間: she gives ground to the length of one draw, sheathes, and waits. A drop gathers at the mouth of the
  // scabbard and falls; when it meets the floor she draws across the whole distance (the glint still comes first).
  // Move first — swing at her, roll at her, walk into her reach — and the draw answers at once.
  standoff(){
    this.lastPattern='standoff';const b=this.b,p=this.phase;
    this.begin('standoff',p===2?'鏡花・居合の間':'水鏡・居合の間');const a=this.active;
    a.age=0;a.stage='back';a.t=0;a.hold=1.05+Math.random()*(1.4-p*.2);a.dropAt=0;
    b.set(this.prefix+'Standoff');this.play('waterSide',1.1,.1);
  }
  run_standoff(dt){
    const a=this.active,b=this.b,G=b.G,pl=G.player,d=b.dist();a.age+=dt;b.turn(b.dirP(),6,dt);
    if(a.stage==='back'){
      if(d<6.6&&a.age<1.1)b.move(b.yaw+Math.PI,6.2,dt);
      else{a.stage='still';a.t=0;this.play('waterSheath',.55,.2);this.sound('guardUp',.55,1.45);}
      return true;
    }
    a.t+=dt;
    const s=pl.state,moved=s==='attack'||s==='heavy'||s==='charge'||s==='skill'||d<3.3||(s==='dodge'&&d<5.6);
    if(a.t>.3&&moved){this.standoffDraw(true);return true;}
    if(!a.dropAt&&a.t>=a.hold){
      a.dropAt=a.t;const tip=this.point(b.pos.x+Math.sin(b.yaw)*.35,b.pos.z+Math.cos(b.yaw)*.35,.92);
      G.vfx.burst(tip,1,{speed:0,color:WATER,grav:9.5,life:.45,size:.07});G.vfx.glow(tip,.12,WATER,.25);this.sound('glint',.25,1.9);
    }
    if(a.dropAt&&a.t>=a.dropAt+.42){
      G.vfx.ring(this.point(b.pos.x+Math.sin(b.yaw)*.35,b.pos.z+Math.cos(b.yaw)*.35,.05),.05,1.3,WATER,.45);this.standoffDraw(false);
    }
    return true;
  }
  standoffDraw(early){
    this.sequenceStart([this.cut('waterIai',early?.46:.5,{windClip:'waterSheath',burst:7.6,burstTime:.2,range:4.4,damage:early?128:122,ghost:true,follow:.18,tag:'standoff'})],
      early?'明鏡・咎めの抜刀':'水鏡・一閃',1.1,{exact:true,solo:true});
    if(early)this.b.bark?.('standoff-early','……動きましたね。',1.4,12);
  }
  // 渦潮: her blade turns the water on the floor; the current draws the player in and round toward her while she
  // cuts whoever it brings, and lets go just before the whirl bursts around her (the red ring keeps its full warning).
  whirlpool(){
    this.lastPattern='whirl';const b=this.b,p=this.phase;
    const steps=[this.cut('waterIai',1.3,{windClip:'waterSheath',burst:1.4,damage:112,range:4.1,follow:.1}),
      this.cut('waterReturn',.56,{burst:1.6,damage:96})];
    if(p===2)steps.push(this.cut('waterThrust',.6,{thrust:true,arc:.6,range:4.2,burst:2.2,damage:104}),
      this.cut('waterCut',.52,{burst:1.8,damage:100}));
    steps.push({red:true,clip:'waterIai',windClip:'waterSheath',wind:.95,hitT:.12,damage:126,radius:3.1,forward:.01,knock:10,follow:.1,sound:'crescent',pitch:1.3,shake:.3,color:0xe15672});
    this.sequenceStart(steps,['水鏡・渦潮','水鏡・逆巻く渦潮','鏡花・大渦'][p],1.0,{exact:true,solo:true});
    let total=0;for(const st of steps)total+=Math.max(st.red?.75:this.minimumWhiteWind,st.wind)+(st.follow??.045);
    this.current={pull:p===2?1.75:1.25,swirl:1.05,until:this.clock+total-1.0,color:WATER};
    b.G.vfx.ring(this.point(b.pos.x,b.pos.z,.06),.3,5.4,WATER,.5);this.sound('gather',.6,1.2);
  }
  onBlocked(hit){this.guardAnswer(hit);return true;}
}
export class ScarletDuel extends BladeDuel {
  constructor(boss,hazards){
    super(boss,hazards,'artScarlet',SCARLET);this.readyClip='scarletReady';this.windClip='scarletWind';
    this.recoverClips=['scarletRecover','scarletRecoverB'];this.reelClip='scarletReel';this.actRecover=.5;this.actReel=.75;
    // No opening but the broken posture (MeasuredArt.breakOff): a string ends in her guard or in a leap back out of reach,
    // light and far, and she is ready where she lands.
    this.away={dist:4.4,time:.4,height:1.15,chance:.4,cool:.35,pay:45};
    this.parryReward=1.8;this.minimumWhiteWind=.50;this.garden=new CrystalGarden(boss,hazards);
    this.storm=new CamelliaStorm(boss,hazards);
    this.scarletFeet=new ScarletFootwork();
    this.pressure=0;this.sinceCrystal=6;this.lastContact=-10;this.volleySound='shard';this.volleyPitch=.9;this.feintClip='scarletCut';
  }
  nextStep(){
    const b=this.b,yaw=b.yaw;
    super.nextStep();
    const s=this.step;
    if(s.index>0)b.anim.blendDur=.145;
    if(s.red){s.aimYaw=b.yaw;s.startYaw=yaw;b.yaw=yaw;return;}
    // Unwind to the new target on the supporting foot. Leave the cue and
    // damage windows untouched and stop the approach before the glint.
    s.startYaw=yaw;b.yaw=yaw;
    const span=Math.max(.05,s.wind-(s.feint?.05:PARRY_LEAD));
    const x=s.side||0,z=s.retreat?-s.retreat:
      Math.min(s.lungeLeft,Math.max(0,b.dist()-(s.stopDistance||2.1)),2.8*span);
    const len=Math.hypot(x,z);
    if(len>.001){
      const h={x,z,side:x/len,forward:z/len,strength:clamp(len/.56),
        duration:Math.min(span,z<0?.46:.276),u:0};
      if(z<0){s.returning=h;h.power=clamp(len/1.6);h.side=this.side;}
      else s.hop=h;
    }
    s.lungeLeft=s.side=s.retreat=0;
  }
  updateMelee(dt){
    const b=this.b,s=this.step;
    if(s?.startYaw!==undefined){
      const d=(s.red?s.aimYaw:b.dirP())-s.startYaw;
      const t=clamp((s.age+dt)/Math.min(s.red?.29:.194,s.wind-PARRY_LEAD));
      b.yaw=s.startYaw+Math.atan2(Math.sin(d),Math.cos(d))*easeStep(t);
      if(t===1)s.startYaw=undefined;
    }
    const h=s?.returning||s?.hop;
    if(h&&h.u<1){
      const old=easeStep(h.u);
      h.u=clamp((s.age+dt)/h.duration);
      const delta=(easeStep(h.u)-old)/Math.max(dt,1e-5);
      b.move(b.yaw+Math.PI/2,h.x*delta,dt);
      b.move(b.yaw,h.z*delta,dt);
    }
    return super.updateMelee(dt);
  }
  choose(distance){
    this.turnCount++;this.side*=-1;
    // Open each form from above. Leave a single adaptive sword string
    // between dives so a player can still contest her on the ground.
    if(this.lastPattern!=='sky'){this.skyBloom();return true;}
    return this.pickMove(SCARLET_MOVES,distance,'leap');
  }
  land(step){
    // The final parry can retire the whole string inside strike(). A real
    // swing releases its crystals before that callback, even if it misses.
    if(this.step!==step||step.generation!==this.generation||step.landed||
       step.feint||!this.b.alive||this.b.broken>0)return;
    this.storm.cut(!!(step.red||step.leap||step.clip==='scarletBreak'));
    super.land(step);
  }
  // a crystal javelin rides on each thrown shard (duel_power.js volleyStart): pale core, crimson shell, point first
  shotShape(shot,target,from){
    this.storm.cut();
    const dir=V(target[0]-from[0],0,target[1]-from[1]).normalize(),q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir);
    const shell=new THREE.Mesh(new RubyCut().add({peak:.46}).geometry(),rubyGlass());
    shell.material.uniforms.uGlow.value=1.6;shell.scale.set(.115,.52,.115);shell.quaternion.copy(q);
    const core=new THREE.Mesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));
    core.material.color.setRGB(2.3,1.45,1.5);core.scale.set(.045,.44,.045);core.quaternion.copy(q);
    shot.root.add(shell,core);shot.orb.scale.setScalar(.5);
  }
  thornVolley(){
    this.lastPattern='volley';const p=this.phase,n=p>=2?3:2,list=[];
    for(let i=0;i<n;i++)list.push({at:.42+i*.34,side:i===0?0:(i%2?this.side:-this.side),speed:11+p*.6,damage:90+p*6,charge:.62,clip:i%2?'scarletReturn':'scarletCut'});
    this.volleyStart(list,['紅晶・棘の投槍','紅晶・四条の棘槍','聖紅・五条の棘槍'][p],.55,0xffc9d6,28,true);
  }
  // 椿の構え: strike her guard and she ripostes (a full white glint, parry it for a clean opening); wait her out and the
  // camellia falls anyway; roll round to her back and she is caught open.
  camelliaStance(){
    this.lastPattern='stance';const p=this.phase;
    this.stanceStart({label:['紅晶・椿の構え','紅晶・椿の構え','聖紅・落椿の構え'][p],hold:1.75-p*.15,clip:'scarletGuard',speed:1,side:this.side,
      counter:()=>{
        const b=this.b,steps=[this.cut('scarletThrust',.5,{thrust:true,arc:.72,damage:121,range:4.2,burst:2.4,follow:.12})];
        if(p>=1)steps.push(this.cut('scarletReturn',.56,{side:this.side*.6,damage:108}));
        this.sequenceStart(steps,'椿・返し刃',1.15,{exact:true});
      },
      timeout:()=>this.sequenceStart([{red:true,clip:'scarletBreak',windClip:'scarletWind',wind:.85,hitT:.22,damage:128,radius:2.7,forward:.6,follow:.1,sound:'stomp',pitch:.92,shake:.26},
        this.cut('scarletThrust',.7,{thrust:true,arc:.7,range:4.4,burst:4.6,damage:122,follow:.2})],p===2?'聖紅・落椿':'紅晶・落椿',1.2,{exact:true})});
  }
  // 花散らし: quick cuts, one thrust held a breath too long, then the break.
  petalDance(){
    this.lastPattern='petal';const p=this.phase;
    const steps=[this.cut('scarletCut',.62,{burst:2.6}),this.cut('scarletReturn',.5,{side:this.side*.5}),
      this.cut('scarletThrust',1.12,{thrust:true,arc:.7,damage:118,range:4.3,burst:3.2,windClip:'scarletRallyDraw'}),
      this.cut('scarletCut',.52,{side:-this.side*.55,damage:98})];
    if(p>=1)steps.push(this.cut('scarletReturn',.5,{damage:101}),this.cut('scarletThrust',.98,{thrust:true,arc:.7,range:4.3,damage:124,burst:2.4,windClip:'scarletRallyDraw'}));
    if(p===2)steps.push(this.cut('scarletCut',.5,{side:this.side*.7,damage:108}));
    steps.push(this.cut('scarletBreak',.88,{hitT:.22,damage:139,arc:1.6,guardKnock:7,burst:2.6,follow:.22}));
    this.sequenceStart(steps,['紅晶・花散らし','紅晶・八重の花散らし','聖紅・千重の花散らし'][p],1.1);
  }
  // 退き突き: she steps back out of reach — chase her and you run onto the long thrust she comes back with.
  crystalStep(){
    this.lastPattern='step';const p=this.phase;
    const steps=[feint('scarletReturn',.62,{retreat:2.7,still:true,windClip:'scarletRallyDraw'}),
      this.cut('scarletThrust',.86,{thrust:true,arc:.66,range:4.6,burst:5.4,burstTime:.22,damage:124,ghost:true,follow:.2})];
    if(p>=1)steps.push(this.cut('scarletReturn',.54,{side:this.side*.6,damage:104}));
    this.sequenceStart(steps,'紅晶・退き突き',1.15,{exact:true});
  }
  // 打ち返し: she serves a crystal; parry it and it flies back, she catches it and serves again, faster, the throws
  // bowing out wider each time. Keep it alive to the last exchange and she fails to catch it: a long opening.
  // Miss one (guard it, roll it, take it) and the rally is simply over.
  rally(){
    this.lastPattern='rally';const b=this.b,p=this.phase;
    this.begin('rally',['薔薇の打ち返し','薔薇の打ち返し・連','聖紅の打ち返し'][p]);const a=this.active;
    a.age=0;a.count=0;a.goal=4+p;a.wait=.55;a.flying=false;a.returning=false;a.shot=null;
    b.set(this.prefix+'Rally');this.play('scarletRallyDraw',1,.12);this.dangerUntil=this.clock+60;
    if(Math.random()<.5)b.bark?.('rally','受けられるかしら。……打ち返してみなさい。',1.8,24);
  }
  run_rally(dt){
    const a=this.active,b=this.b,G=b.G;a.age+=dt;b.turn(b.dirP(),6,dt);b.vel.multiplyScalar(.8);
    if(b.dist()<3.2)b.move(b.yaw+Math.PI,2.4,dt);
    if(!a.flying){a.wait-=dt;if(a.wait<=0)this.serveRally();return true;}
    if(a.shot&&!a.returning&&!this.hazards.shots.includes(a.shot)){
      // the player let it go by: over
      if(a.count>0)G.hud.toast(`打ち返し ${a.count}往復`);
      this.active=null;this.dangerUntil=this.clock;this.settle(.85);
    }
    return true;
  }
  serveRally(){
    const a=this.active,b=this.b,G=b.G,pl=G.player,gen=this.generation;
    this.storm.cut();
    this.play('scarletRallyServe',1.15,.05);
    const f=.9,from=[b.pos.x+Math.sin(b.yaw)*f,b.pos.z+Math.cos(b.yaw)*f],target=[pl.pos.x,pl.pos.z];
    const speed=10.5*(1+a.count*.13),dist=Math.hypot(target[0]-from[0],target[1]-from[1]),flight=dist/speed,delay=.45;
    const bow=a.count===0?0:(a.count%2?1:-1)*Math.min(2.2,.8+a.count*.35);
    const shot=this.hazards.addShot({from,target,delay,speed,bow,damage:this.damage(94+a.count*6),color:0xffc9d6,radius:.21,life:flight+1.1,parryable:true,
      onParry:(sh)=>{if(gen!==this.generation||this.active!==a)return;a.returning=true;this.sound('clash',.5,1.4+a.count*.05);this.hazards.reflectShot(sh,()=>this.catchRally(gen,a));}});
    if(shot){const bud=new THREE.Mesh(new THREE.IcosahedronGeometry(.12,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));
      bud.material.color.setRGB(2.4,1.25,1.5);shot.root.add(bud);shot.orb.scale.setScalar(.85);}
    pl.onCue?.(delay+flight*1.04);this.sound('glint',.55,1.1+a.count*.07);
    a.shot=shot;a.flying=true;a.returning=false;
  }
  catchRally(gen,a){
    if(gen!==this.generation||this.active!==a)return;
    const b=this.b,G=b.G;a.count++;a.flying=false;
    if(a.count>=a.goal){
      // the last return comes too fast: the crystal breaks on her guard
      G.hud.toast(`打ち返し ${a.count}往復 — 受け損ねた`);G.vfx.burst(this.point(b.pos.x,b.pos.z,1.2),26,{speed:8,color:[2.6,1.4,1.7]});
      this.sound('break',.7,1.15);b.bark?.('rally-lost','……っ、受け損ねた！',1.6,14);
      b.poise=Math.max(1,b.poise-60);this.dangerUntil=this.clock;this.finish(this.parryReward*1.5,true);return;
    }
    this.play('scarletRallyCatch',1.25,.04);G.vfx.sparks(this.point(b.pos.x,b.pos.z,1.15),V(0,1,0),8,{speed:5,color:[2.6,1.6,1.8]});
    a.wait=Math.max(.24,.4-a.count*.04);
  }
  // 天翔け: a leap over the distance and down onto where the player stood when the glint came; the second form
  // shakes the floor where she lands, the last adds a thrust out of the landing.
  leap(){
    this.lastPattern='leap';const p=this.phase;
    const steps=[this.cut('scarletBreak',.98,{leap:2.5,windClip:'scarletWind',windSpeed:.9,hitT:.2,damage:126,arc:1.5,range:4.0,stopDistance:1.6,burst:0,lunge:0,guardKnock:7,follow:.12,shake:.35})];
    if(p>=1)steps.push({red:true,clip:'scarletBreak',windClip:'scarletWind',wind:.78,hitT:.2,damage:110,radius:2.4,forward:.01,knock:9,follow:.1,sound:'stomp',pitch:1.1,shake:.3});
    steps.push(this.cut('scarletThrust',.62,{thrust:true,arc:.7,range:4.3,damage:118,burst:2.6}));
    this.sequenceStart(steps,['紅晶・天翔ける薔薇','紅晶・落花の跳躍','聖紅・天より落つる剣'][p],1.15,{exact:true});
  }
  // 騎士の突撃: a salute, then the charge. Turn the charge itself aside and she is thrown open: her string ends there.
  // (Parrying it used to lock the blades — 鍔迫り合い, three flares to answer on the instant. It asked too much and is gone;
  // what winning it paid is now what the parry pays.)
  knightCharge(){
    this.lastPattern='charge';const p=this.phase;
    const steps=[this.cut('scarletThrust',1.05,{thrust:true,tag:'charge',windClip:'scarletRallyDraw',arc:.72,range:4.4,damage:124,burst:6.2,burstTime:.24,ghost:true,follow:.2}),
      this.cut('scarletReturn',.58,{side:this.side*.6,damage:108})];
    if(p>=1)steps.push(this.cut('scarletBreak',.82,{hitT:.22,damage:132,arc:1.6,burst:2.2}));
    this.sequenceStart(steps,['紅晶・騎士の突撃','紅晶・騎士の突撃','聖紅・誓いの突撃'][p],1.1,{exact:true});
    if(Math.random()<.6)this.b.bark?.('salute','騎士の作法よ。受けてみなさい。',1.8,22);
  }
  onParried(hit){
    const b=this.b,o=hit?.artKind===this.prefix?hit:this.impact;
    if(o&&o.artTag==='charge'&&o.artGeneration===this.generation&&!this.parried.has(o.artSerial)){
      this.tactics.note('parry');this.parried.add(o.artSerial);
      b.poise=Math.max(1,b.poise-80);this.hazards.clear();this.dangerUntil=this.clock;
      b.G.hud.toast('見切り — 突撃を返した');b.G.slowMo?.(.3,.55);b.G.vfx.flare(this.point(b.pos.x,b.pos.z,1.2),2.2,this.color,.3);
      b.bark?.('charge-turned','……見事な返しね。',1.8,14);this.finish(this.parryReward*1.6,true);return true;
    }
    return super.onParried(hit);
  }
  // 盾打ち: a short, unblockable shove for a player who only guards, and the thrust behind it.
  shieldBash(){
    this.lastPattern='bash';const p=this.phase;
    const steps=[{red:true,clip:'scarletBreak',windClip:'scarletWind',wind:.8,hitT:.2,damage:118,radius:1.75,forward:1.6,burst:2.2,burstTime:.2,ghost:true,knock:12,follow:.1,sound:'stomp',pitch:1.05,shake:.3},
      this.cut('scarletThrust',.64,{thrust:true,arc:.7,damage:121,range:4.3,burst:3.0})];
    if(p>=1)steps.splice(1,0,this.cut('scarletCut',.54,{damage:102,side:this.side*.5}));
    if(p===2)steps.push({red:true,clip:'scarletBreak',windClip:'scarletWind',wind:.86,hitT:.22,damage:132,radius:2.1,forward:2.0,burst:1.6,burstTime:.2,follow:.14,sound:'stomp',pitch:.9,shake:.3});
    this.sequenceStart(steps,'紅晶・盾打ち',1.2);
  }
  cuePoint(out){const a=V(),z=V();this.b.h.bladeWorld(a,z);return out.copy(a).lerp(z,.65);}
  contact(hit){
    if(hit?.quiet||this.b.G.flow?.ultActive||this.sequence?.crystal||this.b.broken>0)return;
    if(hit?.from&&hit.from.distanceTo(this.b.pos)>5.5)return;
    if(this.clock-this.lastContact<.18)return;
    this.lastContact=this.clock;this.pressure=Math.min(3,this.pressure+1);
  }
  // ---- crystal
  signature(){if(this.lastPattern==='sky')this.crystalArray();else this.skyBloom();}
  crystalCost(){const p=this.phase;return {damage:this.damage(90+p*12),touch:this.damage(46+p*6)};}
  // 紅晶陣: a slow, deliberate string, and the floor round her coming up in crystal while she cuts. The bloom travels outward
  // from her (the further a site, the later it comes up).
  crystalArray(){
    const b=this.b,phase=this.phase;
    this.lastPattern='crystal';
    const steps=[this.cut('scarletCut',1.28,{windClip:'scarletRallyDraw',damage:102,lunge:.25,burst:1.35}),
      this.cut('scarletReturn',.68,{side:this.side*.45,damage:106}),
      this.cut('scarletThrust',.82,{thrust:true,arc:.68,damage:118,range:4.15,follow:.16})];
    if(phase>=1)steps.splice(2,0,this.cut('scarletCut',.64,{side:-this.side*.7,burst:2.0,damage:109}));
    if(phase===2)steps.splice(3,0,this.cut('scarletReturn',.73,{side:this.side*.8,burst:2.2,damage:116}));
    this.sequenceStart(steps,['紅晶陣 — 晶棘の花','紅晶陣 — 二重の晶花','紅晶陣 — 三重の紅晶葬'][phase],1.15);
    this.sequence.crystal=true;this.pressure=0;this.sinceCrystal=0;
    const cost=this.crystalCost();let last=0;
    for(const q of scatter(b.G.stage,b.pos.x,b.pos.z,[8,11,14][phase],{sigma:3.4,keep:1.6})){
      const warn=1.05+q.r*.085+Math.random()*.15;last=Math.max(last,warn);
      this.garden.plant({x:q.x,z:q.z,warn,life:2.6+phase*.5+Math.random()*.9,...cost});
    }
    this.dangerUntil=Math.max(this.dangerUntil,this.clock+last+.2);
    b.G.vfx.flare(this.point(b.pos.x,b.pos.z,1.5),1.8,SCARLET,.35);this.sound('gather',.72,.7);
  }
  // 彗星の轍: she marks one straight line across the floor — from where she stands, through her opponent and on — and
  // takes it. The line is the warning (red: it is not a cut to be turned, step off it); what she leaves on it is crystal,
  // standing for seconds, a wall where there was open floor. Later forms cross it with a second and a third line.
  cometLine(){
    this.lastPattern='comet';const p=this.phase;
    this.begin('comet',['紅晶・彗星の轍','紅晶・交差する彗星','聖紅・三条の彗星'][p]);
    const a=this.active;a.passes=1+p;a.pass=0;this.b.set(this.prefix+'Comet');this.cometAim(a,[1.0,.92,.85][p]);
  }
  cometAim(a,warn){
    const b=this.b,st=b.G.stage,pl=b.G.player.pos;
    let dx=pl.x-b.pos.x,dz=pl.z-b.pos.z;const d=Math.hypot(dx,dz)||1;dx/=d;dz/=d;
    // past her opponent as far as the floor allows, four and a half metres at most; never through the wall
    let len=clamp(d+4.5,7.5,16);const ox=b.pos.x-st.cx,oz=b.pos.z-st.cz,lim=st.arena-1.3,bq=ox*dx+oz*dz,disc=bq*bq-(ox*ox+oz*oz-lim*lim);
    if(disc>0)len=Math.min(len,Math.max(3,-bq+Math.sqrt(disc)));
    Object.assign(a,{stage:'aim',age:0,warn,from:[b.pos.x,b.pos.z],dir:[dx,dz],len,yaw:Math.atan2(dx,dz),hit:false,done:0,travel:0,sites:[]});
    // (each crystal stays inside the lane that announced it: its ring is no wider than the lane)
    for(let at=1.7+Math.random()*.5;at<len-.4;at+=1.45+Math.random()*.55){const off=(Math.random()-.5)*.24;a.sites.push({at,x:b.pos.x+dx*at+dz*off,z:b.pos.z+dz*at-dx*off});}
    a.startYaw=b.yaw;this.play('scarletRallyDraw',1,.145);
    const ride=a.ride=len/COMET.speed;
    this.garden.lane({x:b.pos.x,z:b.pos.z,yaw:a.yaw,length:len,width:COMET.width,delay:warn,hold:ride+.15});
    this.dangerUntil=Math.max(this.dangerUntil,this.clock+warn+ride+.2);
    this.sound('gather',.6,1.25);b.G.vfx.flare(this.point(b.pos.x,b.pos.z,1.3),1.6,SCARLET,.3);
  }
  run_comet(dt){
    const a=this.active,b=this.b,G=b.G,pl=G.player,p=this.phase;a.age+=dt;b.vel.set(0,0,0);
    if(a.stage==='aim'){
      const angle=a.yaw-a.startYaw;
      b.yaw=a.startYaw+Math.atan2(Math.sin(angle),Math.cos(angle))*easeStep(a.age/.28);
      if(Math.random()<dt*24){const at=Math.random()*a.len,off=(Math.random()-.5)*1.4;G.vfx.glow(this.point(a.from[0]+a.dir[0]*at+a.dir[1]*off,a.from[1]+a.dir[1]*at-a.dir[0]*off,.2+Math.random()*1.1),.09,SCARLET,.3);}
      if(a.age>=a.warn){a.stage='ride';a.age=0;this.storm.cut(true);this.play('scarletThrust',.45,.04);this.sound('swingHeavy',.9,1.3);G.cam.shake(.22);}
      return true;
    }
    if(a.stage==='ride'){
      const last=a.travel,t=clamp(a.age/a.ride);a.travel=a.len*easeStep(t);
      b.pos.x=a.from[0]+a.dir[0]*a.travel;b.pos.z=a.from[1]+a.dir[1]*a.travel;b.yaw=a.yaw;b.h.spawnGhost(.26,SCARLET,.38);
      // what she covered since the last frame is what cuts: nobody is passed over at a low frame rate
      if(!a.hit){
        const at=pl.hitPos||pl.pos,px=at.x-a.from[0],pz=at.z-a.from[1],along=px*a.dir[0]+pz*a.dir[1],side=px*a.dir[1]-pz*a.dir[0],r=pl.radius||.3;
        if(Math.abs(side)<COMET.width+r&&along>last-r-.2&&along<a.travel+r+.2){
          const res=this.hazards.impact(this.damage(128+p*8),this.point(a.from[0]+a.dir[0]*last,a.from[1]+a.dir[1]*last,1),{unblockable:true,knock:12});
          if(res!=='immune'&&res!=='pending')a.hit=true;
        }
      }
      const end=a.travel>=a.len,cost=this.crystalCost();
      while(a.done<a.sites.length&&(end||a.sites[a.done].at<=a.travel-.9)){
        const q=a.sites[a.done++];this.garden.plant({x:q.x,z:q.z,warn:.1,quiet:true,life:[4.5,5.5,6.5][p]+Math.random()*.8,...cost});
      }
      if(end){a.stage='turn';a.age=0;a.pass++;a.startYaw=b.yaw;a.turnYaw=b.dirP();this.play(this.readyClip,1,.2);G.vfx.ring(this.point(b.pos.x,b.pos.z,.06),.2,1.8,SCARLET,.3);G.cam.whip=.7;}      // (she is on the other side now: the camera comes round to her)
      return true;
    }
    const angle=a.turnYaw-a.startYaw;
    b.yaw=a.startYaw+Math.atan2(Math.sin(angle),Math.cos(angle))*easeStep((a.age-.05)/.36);
    if(a.age>=.45){if(a.pass<a.passes)this.cometAim(a,.95);else{this.active=null;this.settle(.9);}}
    return true;
  }
  // 天蓋の種: the crystals fall on random marks across the arena.
  // Only her own dive aims at the opponent, locking once as its ring appears.
  skyBloom(){
    this.lastPattern='sky';const p=this.phase,b=this.b;
    this.begin('sky',['紅晶・天蓋の種','紅晶・降り注ぐ晶種','聖紅・天より蒔く剣'][p]);
    const a=this.active;Object.assign(a,{stage:'crouch',age:0,ground:b.G.stage.groundY||0,from:[b.pos.x,b.pos.z],sites:[]});
    b.set(this.prefix+'Sky');this.play('scarletWind',1.1,.1);this.sound('gather',.7,.9);this.pressure=0;this.sinceCrystal=0;
    this.dangerUntil=this.clock+6;
  }
  aloft(on){this.isAloft=on;this.b.hittable=!on;}
  run_sky(dt){
    const a=this.active,b=this.b,G=b.G,pl=G.player.pos,p=this.phase;a.age+=dt;b.vel.set(0,0,0);
    G.cam.loftT=Math.max(G.cam.loftT,clamp((b.pos.y-a.ground)/SKY.height));
    if(a.stage==='crouch'){
      b.turn(b.dirP(),8,dt);
      if(a.age>=.42){a.stage='rise';a.age=0;this.aloft(true);this.play('scarletSoar',1,.08);this.sound('swingHeavy',.8,1.45);
        G.vfx.ring(this.point(b.pos.x,b.pos.z,.06),.2,2.0,SCARLET,.3);G.vfx.burst(this.point(b.pos.x,b.pos.z,.2),14,{speed:4,color:SCARLET,grav:4});}
    }else if(a.stage==='rise'){
      const t=Math.min(1,a.age/.38);b.pos.y=a.ground+SKY.height*(1-(1-t)*(1-t));
      if(a.ghost===undefined||a.age-a.ghost>.04){a.ghost=a.age;b.h.spawnGhost(.3,SCARLET,.36);}
      if(t>=1){a.stage='sow';a.age=0;this.sow(a);}
    }else if(a.stage==='sow'){
      b.pos.y=a.ground+SKY.height+Math.sin(a.age*3.1)*.1*easeStep((a.sown-a.age)/.34);b.turn(b.dirP(),4,dt);
      // each shard leaves her a moment before its crystal comes up: a streak from her blade to its ring
      const tip=this.cuePoint(V());
      for(const q of a.sites)if(a.age>=q.warn-.2&&a.age<q.warn)G.vfx.beam(tip,V(q.x,a.ground+.05,q.z),.05,[2.4,.5,.75],.75);
      if(a.age>=a.sown){
        a.stage='aim';a.age=0;a.to=[pl.x,pl.z];a.aimYaw=b.dirP();a.sky=[b.pos.x,b.pos.z];this.play('scarletWind',1.3,.1);
        this.storm.slam();
        this.field({x:pl.x,z:pl.z,r:SKY.ring,delay:SKY.warn,duration:.2,damage:this.damage(150+p*10),knock:13,color:0xe15672,fxColor:SCARLET,unblockable:true});
      }
    }else if(a.stage==='aim'){
      const t=clamp((a.age-(SKY.warn-SKY.fall))/SKY.fall);b.turn(a.aimYaw,5,dt);
      if(t>0&&!a.falling){a.falling=true;this.storm.cut(true);this.play('scarletBreak',1,.09);this.sound('swingHeavy',.9,.85);}
      if(a.falling){
        const slide=easeStep(t);
        b.pos.x=a.sky[0]+(a.to[0]-a.sky[0])*slide;b.pos.z=a.sky[1]+(a.to[1]-a.sky[1])*slide;b.pos.y=a.ground+SKY.height*(1-t*t);b.h.spawnGhost(.24,SCARLET,.4);
      }else b.pos.y=a.ground+SKY.height+Math.sin(a.age*3.1)*.1*easeStep((SKY.warn-SKY.fall-a.age)/.2);
      if(t>=1){
        b.pos.y=a.ground;this.aloft(false);a.stage='land';a.age=0;this.play(this.readyClip,1,.16);
        this.sound('stomp',.9,.9);G.cam.shake(.5);G.vfx.ring(this.point(b.pos.x,b.pos.z,.06),.3,3.0,SCARLET,.32);G.vfx.burst(this.point(b.pos.x,b.pos.z,.3),22,{speed:6,color:SCARLET,grav:5});
        // the later forms: where she lands, a ring of crystal comes up round her
        if(p>=1){const cost=this.crystalCost(),n=4+p,turn=Math.random()*6.283;
          for(let i=0;i<n;i++){const ang=turn+i/n*6.283+(Math.random()-.5)*.5,r=2.9+Math.random()*.7,x=b.pos.x+Math.sin(ang)*r,z=b.pos.z+Math.cos(ang)*r;
            if(Math.hypot(x-G.stage.cx,z-G.stage.cz)<G.stage.arena-.9)this.garden.plant({x,z,warn:.6+i*.05,life:2.6+Math.random()*.8,...cost});}
          this.dangerUntil=this.clock+1.1;}
        else this.dangerUntil=this.clock;
      }
    }else if(a.age>=.32){this.active=null;this.settle(.8);}
    return true;
  }
  sow(a){
    const p=this.phase,cost=this.crystalCost(),r=CRYSTAL.radius+(this.b.G.player.radius||.3);
    let last=0;
    a.sites=[];
    for(let i=0;i<9+3*p;i++){
      const q=this.storm.randomSite(r);
      if(!q)continue;
      // Propagate out from the takeoff point, capping the wait for a far corner.
      const distance=Math.hypot(q.x-a.from[0],q.z-a.from[1]);
      q.warn=1.0+Math.min(.91,distance*.07)+Math.random()*.25;
      // The seed and its stationary crystal share one mark and one hit.
      const seed=this.garden.plant({x:q.x,z:q.z,warn:q.warn,life:3.2+p*.5+Math.random()*1.1,...cost,quiet:true});
      if(!seed)break;
      a.sites.push(q);
      last=Math.max(last,q.warn);
      this.storm.seed(seed,r);
    }
    a.sown=last+.25;this.dangerUntil=this.clock+a.sown+SKY.warn+.6;this.sound('glint',.5,.8);
  }
  finish(seconds,rewarded){if(rewarded)this.garden.clearPending();super.finish(seconds,rewarded);}
  reset(clearFields=true){
    // The sprint ends on the same support leg that opens the crossing cut.
    if(this.active?.kind!=='advance')this.scarletFeet?.reset();
    if(this.isAloft)this.aloft(false);
    super.reset(clearFields);
  }
  onHit(hit){this.contact(hit);return super.onHit(hit);}
  update(dt){
    const b=this.b;
    if(!this.disposed&&!this.ended){
      if(b.alive){this.garden.update(dt);this.storm.update(dt);}
      else{this.ended=true;this.garden.clear();this.storm.clear();}
    }
    if(b.alive&&b.broken<=0&&b.state!=='wait'&&!b.G.cinematic)this.sinceCrystal+=dt;
    return super.update(dt);
  }
  onPhase(){super.onPhase();this.garden.clear();this.storm.clear();this.lastPattern='';this.pressure=0;this.sinceCrystal=6;this.lastContact=-10;}
  onBreak(){this.garden.clear();return super.onBreak();} // The falling crystals outlast her stance.
  onEnd(){this.ended=true;this.garden.clear();this.storm.clear();super.onEnd();}
  dispose(){if(this.disposed)return;this.garden.dispose();this.storm.dispose();super.dispose();}
  cut(clip,wind,extra={}){
    return {clip,wind,hitT:.15,damage:93,range:3.85,arc:1.32,lunge:.6,burst:1.8,burstTime:.19,
      stopDistance:1.9,follow:.075,speed:1,sound:'swingHeavy',pitch:.96,knock:8,guardKnock:5.5,shake:.18,...extra};
  }
  rose(){
    this.lastPattern='rose';const steps=[this.cut('scarletCut',.82,{burst:3.1}),this.cut('scarletReturn',.56,{side:this.side*.35}),
      this.cut('scarletThrust',.92,{thrust:true,arc:.72,damage:125,range:4.25,burst:2.9,follow:.20})];
    if(this.phase>=1)steps.splice(2,0,this.cut('scarletCut',.61,{damage:99,burst:2.4}));
    if(this.phase===2)steps.splice(3,0,this.cut('scarletReturn',.52,{side:-this.side*.55,damage:102}));
    this.sequenceStart(steps,this.phase===2?'聖紅・五弁の薔薇':'紅晶・薔薇の剣舞',1.0);
  }
  crossing(){
    this.lastPattern='crossing';const steps=[this.cut('scarletThrust',.90,{thrust:true,arc:.70,range:4.4,burst:5.0}),
      this.cut('scarletReturn',.58,{side:this.side*.75,burst:2.1,arc:1.6}),
      this.cut('scarletCut',.78,{damage:129,burst:2.5,follow:.20})];
    if(this.phase>=1)steps.splice(2,0,this.cut('scarletThrust',.56,{thrust:true,arc:.75,damage:102}));
    if(this.phase===2)steps.splice(3,0,this.cut('scarletReturn',.69,{side:-this.side*.7,damage:113}));
    this.sequenceStart(steps,'薔薇冠・交わす長剣',1.1);
  }
  breaker(){
    this.lastPattern='breaker';const steps=[this.cut('scarletCut',.78,{burst:2.7}),
      {red:true,clip:'scarletBreak',windClip:'scarletWind',wind:1.03,hitT:.22,damage:143,radius:2.0,forward:2.15,burst:1.2,burstTime:.20,follow:.12,speed:1,sound:'stomp',pitch:.86,shake:.28}];
    if(this.phase>=1)steps.push(this.cut('scarletReturn',.61,{damage:98,side:this.side*.55}));
    steps.push(this.cut('scarletThrust',this.phase===2?.88:.74,{thrust:true,damage:126,range:4.1,arc:.72,follow:.22}));
    this.sequenceStart(steps,'紅晶・砕く構え',1.25);
  }
  crown(){
    this.lastPattern='crown';const steps=[this.cut('scarletReturn',.92,{side:this.side*.8,burst:2.7}),
      this.cut('scarletCut',.55,{damage:101}),this.cut('scarletThrust',.91,{thrust:true,arc:.70,range:4.3,damage:126})];
    if(this.phase>=1)steps.push(this.cut('scarletReturn',.58,{side:-this.side*.65,damage:105}));
    if(this.phase===2)steps.push(this.cut('scarletCut',.57,{damage:109,burst:2.3}));
    steps.push(this.cut('scarletBreak',1.06,{hitT:.22,damage:147,guardKnock:7,burst:2.8,arc:1.6,follow:.24}));
    this.sequenceStart(steps,'聖紅・戴冠の連剣',1.2);
  }
  onBlocked(hit){
    this.b.blockN=0;if(this.guardAnswer(hit))return true;if(this.sequence?.crystal)return true;
    this.contact(hit);
    if(this.pressure>=3&&this.sinceCrystal>=3.5){this.blockCount=0;this.signature();}
    else if(++this.blockCount>=2){this.blockCount=0;if(Math.random()<.5)this.breaker();else this.shieldBash();}
    return true;
  }
}
