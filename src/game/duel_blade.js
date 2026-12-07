// The water school combines fast swordwork and independent echo actors.
// The scarlet school layers physical crystal formations over measured cuts.
import { MeasuredArt } from './duel_power.js';
import { DuelSpectacle } from './duel_spectacle.js';
import { PARRY_LEAD } from './enemies.js';
import { scatter, CrystalGarden } from './duel_crystal.js';
import { feint } from './duel_tactics.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const WATER=[.22,1.75,2.35],SCARLET=[2.15,.35,.78];
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
// Tsubaki in a straight line (cometLine): half the width of the lane she marks, and how fast she takes it.
// Tsubaki in the air (skyBloom): how high, the ring she comes down on, how long it is shown, how long the fall takes.
const COMET={width:.8,speed:34},SKY={height:4.5,ring:2.3,warn:.85,fall:.2};

// What each knight answers with, and what makes her reach for it (duel_tactics.js). The old fixed rotation is gone:
// she presses a player who hides behind the guard, waits out one who swings too much, reaches for one who keeps away.
// Shizuru: footwork, the draw and the flow of water; her reflections are one answer among many, not every answer.
const WATER_MOVES=[
 {name:'needles',w:1,near:7},
 {name:'crossing',w:t=>.75+.6*t.distant,far:2},
 {name:'draw',w:t=>.7+.5*t.turtle,near:7.5},
 {name:'cascade',w:.85,near:7},
 {name:'mirrors',w:t=>.3+.4*t.turtle,cd:11},
 {name:'mirrorFeint',w:t=>.25+.9*t.sharp,cd:10,say:t=>t.sharp>.45&&'見えている刃だけが、刃ではありません。'},
 {name:'rainNeedles',w:t=>.5+1.0*t.sharp+.5*t.turtle,near:6.5,cd:4,say:t=>t.turtle>.6&&'受けるだけでは、水は止まりません。'},
 {name:'tideStep',w:t=>.3+1.3*t.hugging+.6*t.aggressive,near:5,cd:6,say:t=>t.hugging>.55&&'近すぎます。'},
 {name:'stillWater',w:t=>.25+1.4*t.aggressive,near:6.5,cd:8,say:t=>t.aggressive>.6&&'流れに逆らえば、呑まれます。'},
 {name:'rippleShots',w:t=>.2+1.4*t.distant+.5*t.evasive,far:4.5,cd:7,say:t=>t.distant>.6&&'遠くても、雫は届きます。'},
 {name:'standoff',w:t=>.4+1.1*t.distant+.6*t.sharp,cd:10,say:t=>t.sharp>.4&&'……先に動いた方が、斬られます。'},
 {name:'whirlpool',w:t=>.4+1.2*t.evasive+.6*t.distant,cd:9,say:t=>t.evasive>.5&&'逃げても、流れは追いつきます。'},
];
// Tsubaki: a knight's sword and manners — and what no other knight has: the straight line and the sky. She crosses the
// floor in one line and leaves it standing in crystal behind her; she goes up and sows the floor from the air and comes
// down on it. Her crystal is no longer a grid laid round her opponent: where it comes up is drawn (duel_crystal.js scatter).
const SCARLET_MOVES=[
 {name:'cometLine',w:t=>.9+.9*t.distant+.7*t.evasive,cd:7,say:t=>t.distant>.5&&'一直線に、貫くわ。'},
 {name:'skyBloom',w:t=>.35+.5*t.distant+.3*t.turtle,cd:16},
 {name:'rose',w:1,near:7.5},
 {name:'crossing',w:t=>.75+.6*t.distant,far:2.2},
 {name:'breaker',w:t=>.5+1.2*t.turtle,near:6,cd:4},
 {name:'crown',w:.8,phase:1,near:7},
 {name:'crystalArray',w:t=>.1+.3*t.turtle,cd:16},
 {name:'thornVolley',w:t=>.08+.5*t.distant,far:5,cd:14},
 {name:'camelliaStance',w:t=>.3+1.5*t.aggressive+.4*t.hugging,near:6.5,cd:8,say:t=>t.aggressive>.6&&'剣を急ぎすぎね。'},
 {name:'petalDance',w:t=>.5+1.2*t.sharp+.4*t.turtle,near:7,cd:3,say:t=>t.sharp>.5&&'返しが上手ね。……なら、間を変えるわ。'},
 {name:'crystalStep',w:t=>.3+1.3*t.hugging+.5*t.aggressive,near:4.5,cd:6},
 {name:'shieldBash',w:t=>.3+1.4*t.turtle,near:5,cd:5,say:t=>t.turtle>.6&&'守りだけでは、薔薇は散らせない。'},
 {name:'rally',w:t=>.45+1.3*t.distant+.5*t.sharp,cd:9,say:t=>t.distant>.55&&'離れていたいなら、打ち合いましょう。'},
 {name:'leap',w:t=>.5+1.0*t.distant+.6*t.evasive,cd:5,say:t=>t.evasive>.55&&'逃げ場は、上にもないわ。'},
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
      else b.move(b.yaw+this.side*Math.PI/2,(this.prefix==='artWater'?2.6:1.3)*this.movementRate,dt);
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
    this.minimumWhiteWind=.43;this.poiseDebt=0;this.spectacle=new DuelSpectacle(boss,hazards,{deferEchoSync:true});this.spectacle.ensureEchoes(2);
    this.volleySound='swing';this.volleyPitch=1.7;this.feintClip='waterCut';this.echoPattern=false;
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
    this.turnCount++;this.side*=-1;this.echoPattern=false;
    if(distance>10&&Math.random()<.6){this.stepIn();return true;}
    return this.pickMove(WATER_MOVES,distance,'needles');
  }
  reset(clearFields=true){super.reset(clearFields);this.poiseDebt=0;}
  begin(kind,label,keep){super.begin(kind,label,keep);}
  finish(seconds=1,rewarded=false){
    // Poise earned during a string is paid at its end. A nearly empty gauge
    // cannot erase the incoming sequence, and the earned break is not lost.
    if(this.poiseDebt>0&&this.b.alive&&this.b.broken<=0){this.b.poise=0;this.b.breakPoise();return;}
    // Her reflections leave with the string that called them (spectacle.clear). They used to be set down again here in the
    // final form and then stood frozen, looking at where the player had been, while nothing moved them.
    super.finish(seconds,rewarded);
  }
  onPhase(){super.onPhase();for(const e of this.spectacle.echoes)e.waterPlaced=false;}
  onBreak(){
    super.onBreak();
    for(const e of this.spectacle.echoes)e.waterPlaced=false;
  }
  keepEchoes(force=false){
    const b=this.b;if((this.phase!==2&&!force)||!b.alive||this.disposed||!b.hittable||b.G.cinematic||['wait','phase','dead','clash'].includes(b.state))return false;
    const p=b.G.player.pos,origin=Math.atan2(b.pos.x-p.x,b.pos.z-p.z);
    for(let i=0;i<2;i++){
      const e=this.spectacle.echoes[i];
      if(!e.waterPlaced||e.waterPhase!==this.phase){
        const angle=origin+(i?1:-1)*1.80*this.side,point=p.clone().add(V(Math.sin(angle)*3.15,0,Math.cos(angle)*3.15));
        this.spectacle.placeEcho(i,point,angle+Math.PI);e.waterPlaced=true;e.waterPhase=this.phase;
        b.G.vfx.ring(e.pos.clone().add(V(0,.08,0)),.1,.84,WATER,.38);
      }else if(!e.visible){e.visible=true;e.h.setVisible(true);e.root.visible=true;}
    }
    return true;
  }
  updateEchoFormation(dt){
    const b=this.b,using=(this.active?.kind==='melee'||this.active?.kind==='settle')&&this.echoPattern;
    if(!using||!this.keepEchoes(!!this.echoPattern))return;
    const p=b.G.player.pos,origin=Math.atan2(b.pos.x-p.x,b.pos.z-p.z),down=b.broken>0||b.state==='broken',rest=down||(b.state==='recover'&&b.recOpen);
    for(let i=0;i<2;i++){
      const e=this.spectacle.echoes[i];if(this.step?.echo===i)continue;
      const angle=origin+(i?1:-1)*(1.78+.10*Math.sin(this.clock*1.7+i))*this.side;
      const target=this.spectacle.legal(p.clone().add(V(Math.sin(angle)*3.15,0,Math.cos(angle)*3.15))),dx=target.x-e.pos.x,dz=target.z-e.pos.z,d=Math.hypot(dx,dz);
      const move=rest?0:Math.min(d,dt*(this.phase===2?8.2:6.8)*this.movementRate);if(d>1e-6){e.pos.x+=dx/d*move;e.pos.z+=dz/d*move;}
      e.yaw=Math.atan2(p.x-e.pos.x,p.z-e.pos.z);
      if(down){if(e.anim.name!=='death')e.anim.play('death',{blend:.12,force:true,speed:1.2});}
      else e.anim.play(move>.015?'run':'waterMirrorReady',{blend:.10,speed:move>.015?1.5*this.movementRate:1});
    }
  }
  cuePoint(out){
    const h=this.step?.actor?.h||this.b.h,base=V(),tip=V();h.bladeWorld(base,tip);return out.copy(base).lerp(tip,.68);
  }
  sequenceStart(steps,label,recovery=.95,o={}){
    const rate=this.movementRate;
    if(rate!==1){
      // Heavy first-form armour slows the whole preparation and stroke together; the last form quickens them together.
      // Keep the same authored contact pose and the full .35s white cue window (nextStep floors every wind).
      steps=steps.map(s=>({...s,wind:s.wind/rate,hitT:(s.hitT??.10)/rate,follow:(s.follow??.045)/rate,
        speed:(s.speed??(s.echo!==undefined?1.24:.86))*rate,windSpeed:(s.windSpeed??(s.echo!==undefined?1:.8))*rate,
        burstTime:(s.burstTime??.17)/rate,approachSpeed:(s.approachSpeed??2.8)*rate}));
    }
    if(false&&this.phase===2&&!this.echoPattern&&!o.solo){   // (retired: echo strikes stitched into every final-form string)
      const joined=[];let echo=0;
      for(let i=0;i<steps.length;i++){
        joined.push(steps[i]);
        if(i<steps.length-1&&(i===0||i%2===1)){
          joined.push(this.cut(echo%2?'waterReturn':'waterThrust',.54,{echo:echo%2,windClip:'waterMirrorReady',thrust:echo%2===0,range:3.75,arc:echo%2?1.18:.64,damage:83,burst:2.5,follow:.045}));echo++;
        }
      }
      steps=joined;
    }
    super.sequenceStart(steps,label,recovery,o);
  }
  nextStep(){
    const seq=this.sequence,spec=seq.steps[seq.index];
    if(spec.echo===undefined){super.nextStep();return;}
    this.keepEchoes(true);
    const b=this.b,actor=this.spectacle.echoes[spec.echo];
    const step=this.step={...spec,actor,age:0,wind:Math.max(spec.feint?.45:this.minimumWhiteWind,spec.wind),swung:false,landed:false,last:seq.index===seq.steps.length-1,serial:++this.serial,generation:this.generation,index:seq.index,burstDone:0};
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
    this.sound('swing',.72,1.56);b.G.cam.shake(.12);
    if(Math.hypot(dx,dz)<(step.range||3.6)+(p.radius||.3)&&Math.abs(delta)<(step.arc||1.18)){
      const result=p.tryHit({...this.impact,dmg:this.damage(step.damage)*b.G.diff.dmg,owner:b,from,knock:5.5,guardKnock:3,keen:true});
      if(result==='parried')b.onParried({...this.impact});
    }
  }
  updateMelee(dt){
    const s=this.step;if(!s?.actor)return super.updateMelee(dt);
    const b=this.b,e=s.actor;s.age+=dt;
    // The echo owns this stroke's locked lane. The waiting knight can keep
    // facing her opponent without steering the echo's announced attack.
    b.turn(b.dirP(),9,dt);
    // All actors stop aiming before the same .35 second white window. The
    // two waiting reflections move, but only the highlighted blade can hit.
    if(s.age<s.wind-PARRY_LEAD){
      const p=b.G.player.pos,dx=p.x-e.pos.x,dz=p.z-e.pos.z,d=Math.hypot(dx,dz);e.yaw=Math.atan2(dx,dz);
      const move=Math.min(Math.max(0,d-2.0),dt*11.0*this.movementRate);if(d>0){e.pos.x+=dx/d*move;e.pos.z+=dz/d*move;this.spectacle.legal(e.pos);}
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
    this.spectacle.syncEchoes(dt);return handled;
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
      stopDistance:1.5,lunge:.6,follow:this.phase?.025:.035,speed:this.phase?1.26:1.18,sound:'swing',pitch:1.52,volume:.68,
      knock:5.5,guardKnock:3,shake:.10,ghost:true,...extra};
  }
  needles(){
    this.lastPattern='needles';
    const steps=[this.cut('waterThrust',.72,{thrust:true,burst:3.7,arc:.54,range:4.1}),
      this.cut('waterCut',.45,{side:this.side*.42}),this.cut('waterReturn',.46,{side:-this.side*.52,burst:2.0}),
      this.cut('waterThrust',.45,{thrust:true,arc:.5,damage:77}),this.cut('waterCut',.55,{burst:2.1})];
    if(this.phase>=1)steps.push(this.cut('waterReturn',.43,{side:-this.side*.72}),this.cut('waterCut',.47,{side:this.side*.62,burst:2.4}));
    steps.push(this.cut('waterThrust',.67,{thrust:true,damage:108,range:4.2,arc:.55,follow:.17}));
    this.sequenceStart(steps,this.phase===2?'鏡花・三身の細雨':this.phase===1?'水鏡・八重の細雨':'水鏡・六重の細雨',.90);
  }
  crossing(){
    this.lastPattern='crossing';const count=this.phase>=1?6:4,steps=[];
    for(let i=0;i<count;i++)steps.push(this.cut(i%2?'waterReturn':'waterCut',i===0?.78:i%3===2?.46:.51,{
      side:this.side*(i%2?-1:1)*(i===0?1.0:.70),burst:i===0?5.4:2.6,burstTime:.16,
      windClip:'waterSide',damage:88+i*3,arc:1.15,follow:.035}));
    steps.push(this.cut('waterThrust',.81,{thrust:true,damage:119,burst:2.6,arc:.55,range:4.25,follow:.18}));
    this.sequenceStart(steps,this.phase===2?'流転・三身の交差':this.phase===1?'流転・七重の交差':'流転・水月の交差',1.0);
  }
  draw(){
    this.lastPattern='draw';
    const steps=[this.cut('waterIai',1.0,{windClip:'waterSheath',hitT:.12,burst:5.8,burstTime:.16,damage:122,range:4.2,follow:.09}),
      this.cut('waterReturn',.48,{damage:88,burst:1.3}),this.cut('waterThrust',.55,{thrust:true,range:4.1,arc:.55})];
    if(this.phase>=1)steps.push(this.cut('waterCut',.43,{side:this.side*.6}),this.cut('waterReturn',.47,{side:-this.side*.7,burst:2.3}));
    steps.push({red:true,clip:'waterIai',windClip:'waterSheath',wind:.90,hitT:.12,damage:131,radius:1.65,forward:2.4,burst:1.3,burstTime:.16,ghost:true,follow:.12,shake:.2,speed:1.2,sound:'crescent',pitch:1.5});
    steps.push(this.cut('waterCut',.73,{damage:114,burst:2.8,follow:.18}));
    this.sequenceStart(steps,this.phase===2?'鏡花水月・三身の抜刀':this.phase===1?'鏡花水月・無音の七閃':'鏡花水月・無音の抜刀',1.10);
  }
  cascade(){
    this.lastPattern='cascade';
    const steps=[this.cut('waterThrust',.75,{thrust:true,burst:3.5,arc:.5}),
      this.cut('waterCut',.44,{side:this.side*.45}),this.cut('waterReturn',.44,{side:-this.side*.45}),
      this.cut('waterThrust',.76,{thrust:true,damage:107,range:4.2,arc:.55}),this.cut('waterCut',.46,{burst:2.7})];
    if(this.phase>=1)steps.push(this.cut('waterReturn',.43,{side:-this.side*.65}),this.cut('waterThrust',.49,{thrust:true,range:4.2,arc:.55}));
    steps.push(this.cut('waterIai',.89,{windClip:'waterSheath',damage:124,burst:3.2,follow:.18}));
    this.sequenceStart(steps,this.phase===2?'鏡花・尽きぬ三つの流れ':this.phase===1?'鏡花・流れを断つ八閃':'鏡花・流れを断つ六閃',1.0);
  }
  mirrors(){
    this.lastPattern='mirrors';this.echoPattern=true;
    if(this.phase<2)for(const e of this.spectacle.echoes)e.waterPlaced=false;
    const order=this.phase===0?[0,1,-1,1,0,-1]:this.phase===1?[0,-1,1,0,-1,1,0,-1]:[0,-1,1,-1,0,1,-1,0,-1,1,0,-1];
    const steps=order.map((id,i)=>{const last=i===order.length-1;return this.cut(last?'waterIai':id===0?'waterCut':id===1?'waterReturn':'waterThrust',last?.93:i===0?.78:i%3===1?.55:.49,{
      ...(id>=0?{echo:id}:{}),windClip:last?'waterSheath':'waterMirrorReady',thrust:id<0&&!last,damage:last?128:89+this.phase*4,range:last?4.2:3.7,arc:last?1.18:id<0?.62:1.18,follow:last?.18:.045,burst:last?3.0:2.5});});
    this.sequenceStart(steps,this.phase===2?'鏡花水月・三身十二連':this.phase===1?'水鏡・八影の輪舞':'水鏡・六影の輪舞',1.15);
  }
  // 虚実: a reflection steps in and winds up with no glint; the real blade comes from beside it, glinting.
  mirrorFeint(){
    this.lastPattern='mirrorFeint';this.echoPattern=true;
    if(this.phase<2)for(const e of this.spectacle.echoes)e.waterPlaced=false;
    const F=(id,w)=>feint('waterCut',w,{echo:id,windClip:'waterMirrorReady'}),E=(id,clip,w,o={})=>this.cut(clip,w,{echo:id,windClip:'waterMirrorReady',range:3.7,arc:1.18,damage:88,follow:.045,burst:2.5,...o});
    const steps=[F(0,.66),this.cut('waterCut',.52,{side:this.side*.5,burst:2.6}),
      F(1,.6),this.cut('waterThrust',.58,{thrust:true,arc:.55,range:4.2,burst:3.4}),E(1,'waterReturn',.5)];
    if(this.phase>=1)steps.push(F(0,.55),this.cut('waterReturn',.47,{side:-this.side*.6,burst:2.2}),E(0,'waterThrust',.5,{thrust:true,arc:.62}));
    steps.push(this.cut('waterIai',.9,{windClip:'waterSheath',damage:126,burst:3.2,range:4.2,follow:.18}));
    this.sequenceStart(steps,this.phase===2?'鏡花・虚実三身':'水鏡・虚実の映し',1.05);
  }
  // 時雨: thrusts at an uneven rain-rhythm; two of them are held in the sheath a breath longer.
  rainNeedles(){
    this.lastPattern='rain';const p=this.phase;
    const T=(w,o={})=>this.cut('waterThrust',w,{thrust:true,arc:.52,range:4.15,burst:2.2,damage:80,...o});
    const steps=[T(.66,{burst:3.6}),T(.45),T(.98,{windClip:'waterSheath',damage:96}),T(.45,{side:this.side*.4}),T(.47,{side:-this.side*.4})];
    if(p>=1)steps.push(T(.92,{windClip:'waterSheath',damage:98}),T(.44));
    if(p===2)steps.push(T(.46,{side:this.side*.6}));
    steps.push(this.cut('waterCut',.74,{damage:112,burst:2.6,follow:.18}));
    this.sequenceStart(steps,['水鏡・時雨','水鏡・八重の時雨','鏡花・三身の時雨'][p],.95);
  }
  // 引き潮: she gives ground, sends the tide along a marked lane, and comes back with it.
  tideStep(){
    this.lastPattern='tide';const p=this.phase;
    const steps=[feint('waterReturn',.6,{retreat:2.6,still:true,windClip:'waterSide'}),
      {red:true,wave:true,clip:'waterIai',windClip:'waterSheath',wind:.86,hitT:.12,damage:122,width:.9,length:17,height:2.6,waveSpeed:17,knock:11,follow:.06,speed:1.2,sound:'crescent',pitch:1.45,shake:.18,tint:'water'},
      this.cut('waterIai',.8,{windClip:'waterSheath',burst:6.0,burstTime:.2,range:4.3,damage:121,follow:.14})];
    if(p>=1)steps.push(this.cut('waterReturn',.47,{side:this.side*.6,burst:2.2}),this.cut('waterThrust',.55,{thrust:true,arc:.55,range:4.2}));
    this.sequenceStart(steps,['水鏡・引き潮','水鏡・返し潮','鏡花・三身の大潮'][p],1.0,{exact:true});
  }
  // 明鏡止水: the sword goes back into the sheath. Strike her face and the draw answers; wait, and she draws anyway;
  // roll round her and she is open.
  stillWater(){
    this.lastPattern='still';const p=this.phase;
    this.stanceStart({label:p===2?'鏡花・明鏡止水':'水鏡・明鏡止水',hold:1.6-p*.12,clip:'waterSheath',speed:.7,side:this.side,
      counter:()=>{
        const steps=[this.cut('waterIai',.46,{windClip:'waterSheath',burst:2.2,damage:118,range:4.1,follow:.06})];
        if(p>=1)steps.push(this.cut('waterReturn',.46,{side:this.side*.6,damage:94}));
        this.sequenceStart(steps,'明鏡・返しの抜刀',1.0,{exact:true,solo:true});
      },
      timeout:()=>this.sequenceStart([this.cut('waterIai',.72,{windClip:'waterSheath',burst:6.2,burstTime:.2,damage:124,range:4.3,ghost:true,follow:.12}),
        this.cut('waterReturn',.5,{side:-this.side*.5})],'明鏡・流れ抜き',1.0,{exact:true})});
  }
  // 流れ礫: drops flicked from the blade that swing out wide and come back onto her mark, one by one, each from the other
  // side; every one can be parried straight back at her.
  rippleShots(){
    this.lastPattern='ripple';const p=this.phase,n=3+p,list=[];
    for(let i=0;i<n;i++){const s=i%2?this.side:-this.side;list.push({at:.35+i*.3,side:0,bow:s*(1.6+.3*(i%3)),speed:11+p*.6,damage:76+p*5,charge:.55,clip:i%2?'waterReturn':'waterCut'});}
    this.volleyStart(list,['水鏡・流れ礫','水鏡・八重の流れ礫','鏡花・渦巻く流れ礫'][p],1.0,0x9de4ff,20);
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
      this.cut('waterReturn',.56,{side:this.side*.5,burst:1.6,damage:96})];
    if(p>=1)steps.push(this.cut('waterThrust',.6,{thrust:true,arc:.6,range:4.2,burst:2.2,damage:104}));
    if(p===2)steps.push(this.cut('waterCut',.52,{side:-this.side*.6,burst:1.8,damage:100}));
    steps.push({red:true,clip:'waterIai',windClip:'waterSheath',wind:.95,hitT:.12,damage:126,radius:3.1,forward:.01,knock:10,follow:.1,sound:'crescent',pitch:1.3,shake:.3,color:0xe15672});
    this.sequenceStart(steps,['水鏡・渦潮','水鏡・逆巻く渦潮','鏡花・大渦'][p],1.0,{exact:true,solo:true});
    let total=0;for(const st of steps)total+=Math.max(st.red?.75:this.minimumWhiteWind,st.wind)+(st.follow??.045);
    this.current={pull:1.25+.25*p,swirl:1.05,until:this.clock+total-1.0,color:WATER};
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
    this.pressure=0;this.sinceCrystal=6;this.lastContact=-10;this.volleySound='shard';this.volleyPitch=.9;this.feintClip='scarletCut';
  }
  choose(distance){
    this.turnCount++;this.side*=-1;
    // Sword contact queues the signature even at point-blank range; the clock reaches it if the player waits it out.
    if((this.pressure>=3&&this.sinceCrystal>=8)||this.sinceCrystal>=26){this.signature();return true;}
    if(distance>10&&Math.random()<.55){this.stepIn();return true;}
    return this.pickMove(SCARLET_MOVES,distance,'rose');
  }
  // a crystal javelin rides on each thrown shard (duel_power.js volleyStart): pale core, crimson shell, point first
  shotShape(shot,target,from){
    const dir=V(target[0]-from[0],0,target[1]-from[1]).normalize(),q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir);
    const shell=new THREE.Mesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.9,depthWrite:false}));
    shell.material.color.setRGB(.62,.05,.16);shell.scale.set(.1,.52,.1);shell.quaternion.copy(q);
    const core=new THREE.Mesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));
    core.material.color.setRGB(2.3,1.45,1.5);core.scale.set(.045,.44,.045);core.quaternion.copy(q);
    shot.root.add(shell,core);shot.orb.scale.setScalar(.5);
  }
  thornVolley(){
    this.lastPattern='volley';const p=this.phase,n=3+p,list=[];
    for(let i=0;i<n;i++)list.push({at:.42+i*.34,side:i===0?0:(i%2?this.side:-this.side),speed:11+p*.6,damage:90+p*6,charge:.62,clip:i%2?'scarletReturn':'scarletCut'});
    this.volleyStart(list,['紅晶・棘の投槍','紅晶・四条の棘槍','聖紅・五条の棘槍'][p],1.25,0xffc9d6,24);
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
  // Her signature, from the floor or from the air (the later the form, the oftener from the air).
  signature(){if(Math.random()<[.4,.5,.55][this.phase])this.skyBloom();else this.crystalArray();}
  crystalCost(){const p=this.phase;return {damage:this.damage(90+p*12),touch:this.damage(46+p*6)};}
  // 紅晶陣: a slow, deliberate string, and the floor round her coming up in crystal while she cuts. The bloom travels outward
  // from her (the further a site, the later it comes up); one site is under her opponent's feet when it is announced.
  crystalArray(){
    const b=this.b,phase=this.phase,pl=b.G.player.pos;
    this.lastPattern='crystal';
    const steps=[this.cut('scarletCut',1.28,{windClip:'scarletRallyDraw',damage:102,lunge:.25,burst:1.35}),
      this.cut('scarletReturn',.68,{side:this.side*.45,damage:106}),
      this.cut('scarletThrust',.82,{thrust:true,arc:.68,damage:118,range:4.15,follow:.16})];
    if(phase>=1)steps.splice(2,0,this.cut('scarletCut',.64,{side:-this.side*.7,burst:2.0,damage:109}));
    if(phase===2)steps.splice(3,0,this.cut('scarletReturn',.73,{side:this.side*.8,burst:2.2,damage:116}));
    this.sequenceStart(steps,['紅晶陣 — 晶棘の花','紅晶陣 — 二重の晶花','紅晶陣 — 三重の紅晶葬'][phase],1.15);
    this.sequence.crystal=true;this.pressure=0;this.sinceCrystal=0;
    const cost=this.crystalCost();let last=0;
    for(const q of scatter(b.G.stage,b.pos.x,b.pos.z,[8,11,14][phase],{sigma:3.4,keep:1.6,fixed:[{x:pl.x,z:pl.z}]})){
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
    b.yaw=a.yaw;this.play('scarletRallyDraw',1,.1);
    const ride=len/COMET.speed;
    this.garden.lane({x:b.pos.x,z:b.pos.z,yaw:a.yaw,length:len,width:COMET.width,delay:warn,hold:ride+.15});
    this.dangerUntil=Math.max(this.dangerUntil,this.clock+warn+ride+.2);
    this.sound('gather',.6,1.25);b.G.vfx.flare(this.point(b.pos.x,b.pos.z,1.3),1.6,SCARLET,.3);
  }
  run_comet(dt){
    const a=this.active,b=this.b,G=b.G,pl=G.player,p=this.phase;a.age+=dt;b.vel.set(0,0,0);
    if(a.stage==='aim'){
      b.yaw=a.yaw;
      if(Math.random()<dt*24){const at=Math.random()*a.len,off=(Math.random()-.5)*1.4;G.vfx.glow(this.point(a.from[0]+a.dir[0]*at+a.dir[1]*off,a.from[1]+a.dir[1]*at-a.dir[0]*off,.2+Math.random()*1.1),.09,SCARLET,.3);}
      if(a.age>=a.warn){a.stage='ride';a.age=0;this.play('scarletThrust',.45,.04);this.sound('swingHeavy',.9,1.3);G.cam.shake(.22);}
      return true;
    }
    if(a.stage==='ride'){
      const last=a.travel;a.travel=Math.min(a.len,a.travel+COMET.speed*dt);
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
      if(end){a.stage='turn';a.age=0;a.pass++;this.play(this.readyClip,1,.12);G.vfx.ring(this.point(b.pos.x,b.pos.z,.06),.2,1.8,SCARLET,.3);G.cam.whip=.7;}      // (she is on the other side now: the camera comes round to her)
      return true;
    }
    b.turn(b.dirP(),12,dt);
    if(a.age>=.45){if(a.pass<a.passes)this.cometAim(a,.95);else{this.active=null;this.settle(.9);}}
    return true;
  }
  // 天蓋の種: up off the floor, and from there the floor is sown: every site is ringed before its shard comes down, the bloom
  // travelling outward from under her, one site under her opponent's feet. Then she comes down herself, on the ring that
  // marks where (red: get off it). While she is up no blade reaches her.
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
      b.pos.y=a.ground+SKY.height+Math.sin(a.age*3.1)*.1;b.turn(b.dirP(),4,dt);
      // each shard leaves her a moment before its crystal comes up: a streak from her blade to its ring
      const tip=this.cuePoint(V());
      for(const q of a.sites)if(a.age>=q.warn-.2&&a.age<q.warn)G.vfx.beam(tip,V(q.x,a.ground+.05,q.z),.05,[2.4,.5,.75],.75);
      if(a.age>=a.sown){
        a.stage='aim';a.age=0;a.to=[pl.x,pl.z];a.sky=[b.pos.x,b.pos.z];this.play('scarletWind',1.3,.1);
        this.field({x:pl.x,z:pl.z,r:SKY.ring,delay:SKY.warn,duration:.2,damage:this.damage(150+p*10),knock:13,color:0xe15672,fxColor:SCARLET,unblockable:true});
      }
    }else if(a.stage==='aim'){
      const t=clamp((a.age-(SKY.warn-SKY.fall))/SKY.fall);b.yaw=Math.atan2(a.to[0]-b.pos.x,a.to[1]-b.pos.z)||b.yaw;
      if(t>0&&!a.falling){a.falling=true;this.play('scarletBreak',1.6,.05);this.sound('swingHeavy',.9,.85);}
      if(a.falling){
        b.pos.x=a.sky[0]+(a.to[0]-a.sky[0])*t;b.pos.z=a.sky[1]+(a.to[1]-a.sky[1])*t;b.pos.y=a.ground+SKY.height*(1-t*t);b.h.spawnGhost(.24,SCARLET,.4);
      }else b.pos.y=a.ground+SKY.height+Math.sin(a.age*3.1)*.1;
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
    const b=this.b,G=b.G,pl=G.player.pos,p=this.phase,cost=this.crystalCost();let last=0;
    a.sites=scatter(G.stage,a.from[0],a.from[1],[9,12,15][p],{sigma:3.7,keep:.9,fixed:[{x:pl.x,z:pl.z}]});
    for(const q of a.sites){
      q.warn=1.0+q.r*.07+Math.random()*.25;last=Math.max(last,q.warn);
      this.garden.plant({x:q.x,z:q.z,warn:q.warn,life:3.2+p*.5+Math.random()*1.1,...cost});
    }
    a.sown=last+.25;this.dangerUntil=this.clock+a.sown+SKY.warn+.6;this.sound('glint',.5,.8);
  }
  finish(seconds,rewarded){if(rewarded)this.garden.clearPending();super.finish(seconds,rewarded);}
  reset(clearFields=true){if(this.isAloft)this.aloft(false);super.reset(clearFields);}
  onHit(hit){this.contact(hit);return super.onHit(hit);}
  update(dt){
    const b=this.b;this.garden.update(dt);if(!b.alive&&this.garden.items.length)this.garden.clear();
    if(b.alive&&b.broken<=0&&b.state!=='wait'&&!b.G.cinematic)this.sinceCrystal+=dt;
    return super.update(dt);
  }
  onPhase(){super.onPhase();this.garden.clear();this.pressure=0;this.sinceCrystal=6;this.lastContact=-10;}
  onBreak(){this.garden.clear();return super.onBreak();}      // (her posture broken, her crystal breaks with it)
  onEnd(){this.garden.clear();super.onEnd();}
  dispose(){this.garden.dispose();super.dispose();}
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
    if(this.pressure>=3&&this.sinceCrystal>=3.5){this.blockCount=0;this.crystalArray();}
    else if(++this.blockCount>=2){this.blockCount=0;if(Math.random()<.5)this.breaker();else this.shieldBash();}
    return true;
  }
}
