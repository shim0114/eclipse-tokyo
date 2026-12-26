// 月の帝. The hand and scepter, rather than the crown, give each attack away.
// A returning seal and a staff blow each use the same clock as a melee parry.
// A solar pillar, by contrast, only hits the patch it marked at the outset.
import { BladeTrail } from '../fx/vfx.js';
import { ImperialLight } from './emperor_light.js';
import { beginBarrage, advanceBarrage } from './emperor_pattern.js';
import { beginTide, advanceTide } from './emperor_tide.js';
import { ImperialTide } from '../fx/imperial_tide.js';
import { ImperialGate } from '../fx/imperial_gate.js';
import { EmperorRadiance } from '../fx/emperor_radiance.js';
import { Enemy, PARRY_LEAD } from './enemies.js';
import { makeBlob } from '../char/android.js';
import { MoonEmperorModel } from '../char/moon_emperor.js';

const V=(...p)=>new THREE.Vector3(...p),up=V(0,1,0);
const a=V(),b=V(),c=V(),v=V();
const gold=[2.3,1.37,.37],light=[.4,1.86,2.12],red=[2.34,.17,.061];
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const tau=Math.PI*2,BREAK=2.48;
const FORMS=[
  ['barrage','volley','staff','sun','seal','staff'],
  ['volley','barrage','staff','seal','sun','volley','staff'],
  ['barrage','volley','staff','eclipse','seal','volley','sun','staff']
];
// Only the windup varies with the rhythm. The final .35 s are always
// measured on the common parry clock, even on the hardest setting.
const BEATS={
  staff:[[.79,.28,.84],[.65,.24,.39,.86],[.55,.21,.59,.19,.93]],
  seal:[[.76,.37],[.61,.24,.57],[.51,.18,.19,.69]]
};
function delta(x){return Math.atan2(Math.sin(x),Math.cos(x));}
export class EmperorBoss extends Enemy {
  constructor(G,x,z,d){
    super(G,'emperor',x,z);
    // A large finisher can cross the last threshold before the next idle
    // tick. Keep the damage, but reserve the last HP until he lands.
    this.immortal=true;
    this.duel=d;this.isBoss=true;this.name=d.name;this.en=d.en;
    this.easy=G.diff.name==='easy';this.hard=G.diff.name==='hard';
    this.tempo=Math.min(1.22,Math.max(.8,G.diff.aggro));
    this.hp=this.maxHp=d.hp*G.diff.hp*(this.easy?.89:1);
    this.poise=this.maxPoise=d.poise*(this.easy?1.12:this.hard?1.76:1.58);
    this.poiseMul=.43;this.hitHeight=1.85;this.radius=1.68;
    this.phase=0;this.state='wait';this.order=0;this.cool=.64;
    this.glow=gold;this.zones=[];this.seal=V();this.end=V();this.start=V();
    this.step=0;this.charge=0;this.deadT=0;this.pose={};
    this.M=new MoonEmperorModel();this.blob=makeBlob(2.65);this.light=new ImperialLight(G.scene);
    this.radiance=new EmperorRadiance(G.scene,G.stage);
    this.returns=[];this.lastPulse=-10;
    this.trail=new BladeTrail([1.41,.78,.22],32);
    this.trail.life=.147;this.trail.mesh.visible=false;
    G.scene.add(this.M.root,this.blob,this.trail.mesh);
    this.place(x,z,this.yaw);
  }
  place(x,z,yaw){
    this.pos.set(x,this.G.stage.groundY,z);this.yaw=yaw;this.vel.set(0,0,0);this.sync(0);
  }
  begin(){
    this.hittable=this.targetable=true;this.set('idle');
  }
  cuePoint(out){
    if(this.state==='volley'&&this.shot)return out.copy(this.shot.origin);
    if(this.state==='seal')return out.copy(this.seal);
    // A raised staff is over nine metres up. Project its leading spark
    // toward the player at eye height to keep it visible in close combat.
    return out.set(this.pos.x+1.52*Math.sin(this.lockYaw),this.pos.y+1.79,this.pos.z+1.52*Math.cos(this.lockYaw));
  }
  clearAttack(){
    if(this.flight){
      this.pos.copy(this.flight.home);this.flight=null;this.tide.hide();
    }
    this.cancelBlow();this.clearTeles();this.zones.length=0;this.light.hide();
    this.radiance.root.visible=false;this.waves=null;this.shot=null;
    this.returns.length=0;this.lastPulse=-10;
    this.trail.clear();this.trail.mesh.visible=false;
    this.swingDone=false;
  }
  kill(){
    if(!this.alive)return;
    this.clearAttack();this.alive=this.targetable=this.hittable=false;this.set('dead');
    const G=this.G;
    a.copy(this.pos);a.y+=4.28;
    G.vfx.flare(a,3.8,light,.36);G.vfx.burst(a,50,{color:gold,speed:6,grav:-1,life:1.2});
    G.audio.sfx('break',.90,.59);G.cam.shake(.53);G.onEnemyKilled(this);
  }
  onHit(o){
    const yaw=this.dirP();
    const p=a.copy(this.pos);p.y+=1.45;
    p.x+=1.27*Math.sin(yaw);p.z+=1.27*Math.cos(yaw);
    this.G.vfx.sparks(p,up,4,{size:.04,speed:5,life:.27,color:o.heavy?light:gold});
  }
  onParried(o){
    if(!this.alive||this.broken>0||this.state==='ascend'||this.flight)return;
    const G=this.G;
    this.poise-=o?.solarSeal?43:o?.judgment?92:59;
    if(o?.solarSeal){
      a.copy(this.pos);a.y+=1.7;
      G.vfx.flare(a,1.7,light,.15);
      G.vfx.ring(a,.05,1.09,light,.37,false,b.copy(G.player.pos).sub(this.pos).normalize());
    }
    if(this.poise<=0){this.breakPoise();return;}
    this.recoil=.16;
  }
  breakPoise(){
    if(!this.alive||this.broken>0||this.state==='ascend'||this.flight)return;
    this.clearAttack();this.set('broken');this.broken=BREAK;this.poise=this.maxPoise;
    const G=this.G;
    G.hud.toast('体勢崩し');G.audio.sfx('break');G.cam.shake(.51);G.slowMo(.35,.65);
    a.copy(this.pos);a.y+=1.32;G.vfx.ring(a,.4,4,light,.43);
    G.vfx.burst(a,34,{speed:7,color:gold});
  }
  reform(){
    this.clearAttack();this.phase++;this.order=0;this.poise=this.maxPoise;this.set('ascend');
    const {G,duel:d,phase}=this;
    if(phase===2){
      this.hittable=this.targetable=false;
      if(G.player.target===this)G.player.target=null;
      this.vel.set(0,0,0);
    }
    G.audio.sfx('ultStart',.8,.68);
    G.hud.toast((phase===1?'第二形態 · ':'最終形態 · ')+d.phaseNames[phase]);
    G.hud.say(d.name,d.phaseLines[phase-1],2.61);
    a.copy(this.pos);a.y+=.07;
    G.vfx.ring(a,.12,5.4,light,1.1);G.vfx.motes(a,3.4,41,gold);
  }
  recover(t){
    this.clearAttack();this.cool=t/this.tempo;this.set('idle');
  }
  next(){
    const attacks=FORMS[this.phase];
    const kind=attacks[this.order++%attacks.length];
    this.step=0;
    if(kind==='barrage')return this.barrage();
    if(kind==='volley')return this.volley();
    this.set(kind==='eclipse'?'sun':kind);
    if(this.state==='sun')this.sun(kind==='eclipse');
    else this.wind();
  }
  barrage(){
    this.clearAttack();this.set('barrage');this.G.hud.toast('天の柱');
    beginBarrage(this);advanceBarrage(this);
  }
  volley(){
    this.clearAttack();this.set('volley');this.G.hud.toast('月光の連弾');
    this.step=0;this.shotCount=3+this.phase;
    this.prepareArrow();
  }
  prepareArrow(){
    const last=this.step===this.shotCount-1;
    const wind=(this.step===0?.63:last?.49:.29)/this.tempo;
    this.shot={origin:V(),aim:V(),pos:V(),side:last?0:this.step%2?-1:1,last,wind,born:this.t};
    this.positionArrow();
    this.cueBlow(wind,this.landArrow,PARRY_LEAD);
    this.G.audio.sfx('charge',.52,last?1.04:.81);
  }
  positionArrow(release=false){
    const s=this.shot,angle=this.dirP(),x=Math.sin(angle),z=Math.cos(angle);
    const k=release?1:ease((this.t-s.born)/s.wind);
    const flank=s.side*(1.44+.72*(1-k)),forward=Math.min(1.24,this.dist()*.39);
    s.origin.set(this.pos.x+flank*z+forward*x,this.pos.y+1.81+(1-k)*1.85,this.pos.z-flank*x+forward*z);
    s.pos.copy(s.origin);
  }
  landArrow(){
    const s=this.shot,G=this.G,p=G.player,h=p.hitPos||p.pos;
    s.pos.copy(s.aim);this.shot=null;
    const close=Math.hypot(h.x-s.aim.x,h.z-s.aim.z)<(s.last?1.36:1.08);
    if(close){
      const hit={from:s.origin,owner:this,projectile:true,dmg:(s.last?136:96)*this.damage(),knock:s.last?7:4};
      const outcome=p.tryHit(hit);
      if(!this.alive||this.state!=='volley')return;
      if(outcome==='parried'){
        // Reflection is a real return flight. Only arrival spends poise or HP.
        this.returns.push({origin:s.aim,pos:s.pos,age:0,span:clamp(this.dist()/38)*.21+.218,last:s.last});
        G.vfx.flare(s.aim,1.14,light,.16);
      }else if(outcome==='hit'||outcome==='blocked')G.vfx.flare(s.aim,1.31,gold,.17);
    }else G.vfx.sparks(s.aim,up,7,{color:gold,speed:3,life:.21});
    if(s.last)this.volleyEnd=this.t+.55;
    else {this.step++;this.prepareArrow();}
  }
  arrows(dt){
    const G=this.G;
    this.turn(this.dirP(),5,dt);
    for(let i=this.returns.length-1;i>=0;i--){
      const r=this.returns[i],u=clamp((r.age+=dt)/r.span);
      r.pos.lerpVectors(r.origin,this.pos,u);r.pos.y+=2.24*u+Math.sin(Math.PI*u)*.78;
      if(u<1)continue;
      this.returns.splice(i,1);
      G.vfx.ring(r.pos,.13,1.34,light,.23);G.vfx.flare(r.pos,1.54,light,.15);
      G.audio.sfx('hitBig',.62,1.22);this.recoil=.14;
      this.takeHit({from:r.origin,dmg:r.last?184:128,poise:r.last?106:78,heavy:r.last});
      if(!this.alive||this.state!=='volley')return;
    }
    const s=this.shot;
    if(!s){if(this.t>=this.volleyEnd)this.recover(.45);return;}
    if(!this.cueFired){
      this.positionArrow(this.cueT<=dt);
      if(this.cueT<=dt){
        // The glint locks aim. Running sideways or a timed guard both work.
        s.aim.copy(G.player.pos);s.aim.y+=1.13;this.lastPulse=this.t;
        G.audio.sfx('eSwing',.68,s.last?.94:1.27);
      }
    }else{
      const u=clamp(1-(this.blowT-dt)/PARRY_LEAD);
      s.pos.lerpVectors(s.origin,s.aim,u);s.pos.y+=.36*Math.sin(Math.PI*u);
    }
  }
  wind(){
    const seal=this.state==='seal';
    const beats=BEATS[this.state][this.phase];
    this.trail.clear();
    this.t=0;this.swingDone=false;this.locked=false;this.side=this.step%2?-1:1;
    this.terminal=this.step===beats.length-1;
    this.heavy=!seal&&this.terminal;
    this.windTime=beats[this.step]/this.tempo;
    this.cueBlow(this.windTime,this.impact,PARRY_LEAD);
    this.G.audio.sfx(seal?'charge':'eSwing',.49,this.heavy?.57:.79+.12*this.step);
    this.seal.copy(this.pos);this.seal.y+=3.37;
    this.lockYaw=this.dirP();this.advance=0;
  }
  impact(){
    const G=this.G,p=G.player,seal=this.state==='seal',side=this.side;
    this.swingDone=true;this.landedAt=this.t;
    const direction=a.set(Math.sin(this.lockYaw),0,Math.cos(this.lockYaw));
    const impact=b.copy(seal?this.end:this.pos);
    const normal=c.set(side*direction.z,.43,-side*direction.x).normalize();
    if(seal){
      G.vfx.flare(impact,1.72,gold,.124);
      G.vfx.cuts.strike(impact,this.lockYaw,side*.85,1.61,gold);
      G.vfx.ring(impact,.08,1.48,light,.18,false,direction);
    }else if(this.heavy){
      // The staff's end and these rings meet three metres in front of
      // the sovereign. The burst has no second, unadvertised damage tick.
      impact.addScaledVector(direction,3.2);impact.y+=.093;
      G.vfx.ring(impact,.18,3.3,gold,.33);G.vfx.ring(impact,.13,5.15,light,.54);
      G.vfx.sparks(impact,up,37,{speed:11,life:.48,spread:.75,color:gold,size:.10});
      G.vfx.flare(impact,3.61,gold,.18);G.cam.shake(.53);
      G.audio.sfx('explode',.78,.61);
    }else{
      impact.y+=1.17;
      G.vfx.arc(impact,normal,direction,4.22,gold,.215,1.15);
      G.vfx.arc(impact,normal,direction,3.99,light,.166,1.18);
      impact.addScaledVector(direction,2.9);
      G.cam.shake(.24);G.vfx.burst(impact,14,{color:gold,speed:6,life:.31});
    }
    G.audio.sfx(seal?'eSwing':'swingHeavy',.83,seal?1.34:this.heavy?.61:.81);
    const h=p.hitPos;
    const connects=seal ? Math.hypot(h.x-this.end.x,h.z-this.end.z)<1.62 :
      this.heavy ? Math.hypot(h.x-impact.x,h.z-impact.z)<3.25 :
      this.hitDist()<4.48&&Math.abs(delta(this.hitDirP()-this.lockYaw))<1.61;
    if(!connects)return;
    const base=seal?102:this.heavy?184:133;
    const hit={dmg:base*this.damage(),owner:this,from:this.pos,solarSeal:seal,judgment:this.heavy,knock:seal?4:this.heavy?10:7};
    if(p.tryHit(hit)==='parried')this.onParried(hit);
  }
  damage(){
    return this.duel.damage*this.G.diff.dmg*(1+.105*this.phase)*(this.easy?.83:1);
  }
  attack(dt){
    const seal=this.state==='seal',p=this.G.player;
    if(this.swingDone){
      if(this.t-this.landedAt>(this.terminal?.34:.11)){
        if(this.terminal)this.recover((seal?.78:1.31)-.084*this.phase);
        else {this.step++;this.wind();}
      }
      return;
    }
    const facing=this.dirP();
    if(!this.locked){
      this.turn(facing,9.3,dt);
      this.lockYaw=facing;
      if(seal){
        const f=1-ease(this.t/this.windTime);
        this.seal.copy(this.pos);
        this.seal.x+=this.side*1.52*Math.cos(facing)+1.08*Math.sin(facing);
        this.seal.z-=this.side*1.52*Math.sin(facing)-1.08*Math.cos(facing);
        this.seal.y+=1.84+1.56*f;
      }else{
        const speed=Math.min(8.4,Math.max(0,this.dist()-4.4)*3.3);
        this.move(facing,speed,dt);
      }
      if(this.cueT<=dt){
        this.locked=true;this.start.copy(this.seal);
        this.end.copy(p.pos);this.end.y+=1.03;
        this.reach=Math.min(5.3,Math.max(0,this.dist()-3.1));
      }
    }else{
      this.turn(this.lockYaw,12,dt);
      const progress=1-this.blowT/PARRY_LEAD;
      if(seal){
        this.seal.lerpVectors(this.start,this.end,ease(progress+.024));
      }else{
        const u=ease((progress-.12)*1.29);
        this.move(this.lockYaw,Math.min(Math.max(0,this.dist()-2.12),(u-this.advance)*this.reach),1);
        this.advance=u;
      }
    }
  }
  sun(eclipse=false){
    const G=this.G,st=G.stage,center=G.player.pos;
    // The centre is the player's position *once*, at the first warning.
    // Even on the rim, running back towards the centre reaches safety.
    this.windTime=(eclipse?1.55:1.26-this.phase*.127)+(this.easy?.36:this.hard?-.104:0);
    this.swingDone=false;this.eclipse=eclipse;
    G.audio.sfx('laserCharge',eclipse?.86:.63,eclipse?.49:.66);
    const zone=(x,z,r,outer=0)=>{
      if(Math.hypot(x-st.cx,z-st.cz)>st.arena+.26)return;
      const origin=V(x,st.groundY+.055,z);
      const warning=this.tele(x,z,r,this.windTime);
      this.zones.push({origin,warning,r,outer});
      G.vfx.ring(origin,r*.94,r,red,this.windTime);
    };
    if(eclipse){
      zone(center.x,center.z,this.easy?3.12:3.7,this.easy?8.45:this.hard?6.98:7.44);
    }else{
      zone(center.x,center.z,2.31+.135*this.phase);
      const n=this.phase*2;
      for(let j=0;j<n;j++){
        const a=this.dirP()+Math.PI*.5+tau*j/n;
        zone(center.x+Math.sin(a)*5.14,center.z+Math.cos(a)*5.14,1.98);
      }
    }
  }
  pillars(){
    if(this.swingDone){
      if(this.t-this.windTime>.51){
        this.zones.length=0;this.light.hide();
        if(this.phase===2&&!this.eclipse){this.step++;this.t=0;this.sun(true);}
        else this.recover(this.eclipse?1.63:1.04);
      }
      return;
    }
    for(const z of this.zones)if(z.warning)z.warning.w=clamp(this.t/this.windTime);
    if(this.t<this.windTime)return;
    this.swingDone=true;
    const G=this.G,p=G.player,h=p.hitPos;
    let struck=false;
    for(const {origin,r,outer} of this.zones){
      G.vfx.ring(origin,.28,r+.16,gold,.29);G.vfx.flare(origin,2.95,gold,.19);
      G.vfx.sparks(origin,up,24,{color:light,speed:13,size:.08,life:.43,spread:.28});
      if(outer){
        G.vfx.ring(origin,outer,outer+5,gold,.46);
        for(let i=0;i<22;i++){
          const ang=tau*i/22;
          a.copy(origin);a.x+=outer*Math.sin(ang);a.z+=outer*Math.cos(ang);
          G.vfx.sparks(a,up,4,{color:gold,speed:16,size:.116,life:.49,spread:.16});
        }
      }
      const dist=Math.hypot(h.x-origin.x,h.z-origin.z);
      if(dist<r||outer>0&&dist>outer)struck=true;
    }
    this.clearTeles();
    G.audio.sfx('laser',.82,.63);G.audio.sfx('explode',.77,.68);G.cam.shake(this.eclipse?.61:.39);
    if(struck)p.tryHit({owner:this,from:this.pos,dmg:(this.eclipse?219:169)*this.damage(),knock:9,unblockable:true});
  }
  drawFx(){
    if(!this.alive||this.state==='wait')return;
    // Freeze combat tells during the heroine’s close-up, then restore
    // them at the same phase of the attack when control returns.
    if(this.G.flow?.ultActive){this.tide?.hide();this.light.hide();this.radiance.root.visible=false;this.trail.mesh.visible=false;return;}
    if(this.flight){
      if(this.G.player.hp<=0){this.tide.hide();this.radiance.root.visible=false;}
      else{
        this.tide.show(this.flight);
        this.radiance.showTide(this.flight);
      }
      return;
    }
    const fx=this.G.vfx;
    if(this.state==='barrage')this.radiance.show(this.waves,this.t);
    if(this.state==='volley'){
      const s=this.shot;
      if(s)this.arrowFx(s,false);
      for(const r of this.returns)this.arrowFx(r,true);
    }
    if(this.state==='sun'){
      this.light.show(this.zones,this.G.stage,this.t,this.windTime);
    }
    if(this.state==='seal'&&!this.swingDone){
      const phase=this.locked?1:ease(this.t/this.windTime),dir=this.lockYaw;
      const x=Math.sin(dir),z=Math.cos(dir),origin=this.seal;
      const r=.377*phase;
      // Intersecting rays spin down to the travelling white point.
      for(let j=0;j<6;j++){
        const theta=tau*j/6+this.t*4,cs=Math.cos(theta)*r,sn=Math.sin(theta)*r;
        a.copy(origin);a.x+=cs*z;a.z-=cs*x;a.y+=sn;
        b.copy(origin);b.x-=sn*z;b.z+=sn*x;b.y+=cs;
        fx.beam(a,b,.021,gold,.81);
      }
      fx.beam(origin,c.copy(origin).addScaledVector(v.set(x,0,z),-(this.locked?.866:.33)),.124*phase,light,.96);
      if(this.locked)fx.beam(this.start,origin,.037,gold,.8);
    }
    if(this.charge>.03){
      const q=this.M.tip.getWorldPosition(v);
      fx.glow(q,.224*this.charge,light,.107);
      if(this.state==='staff'&&!this.swingDone){
        this.cuePoint(c);
        fx.beam(q,c,.019*this.charge,gold,.55);
        fx.glow(c,.081*this.charge,gold,.11);
      }
    }
  }
  arrowFx(s,back){
    const fx=this.G.vfx,p=s.pos,color=back?light:gold;
    const charging=!back&&!this.cueFired;
    const gain=charging?.32+.68*ease((this.t-s.born)/s.wind):1;
    const yaw=this.dirP(),x=Math.sin(yaw),z=Math.cos(yaw);
    const radius=(s.last?.49:.33)*gain;
    // Four facets orbit the point. A colder, reversed tail identifies a return.
    fx.glow(p,(s.last?.74:.55)*gain,color,.086);
    for(let i=0;i<4;i++){
      const angle=i*Math.PI*.5+this.t*(back?-13:8),lateral=radius*Math.cos(angle);
      a.copy(p);a.x+=z*lateral;a.y+=radius*Math.sin(angle);a.z-=x*lateral;
      b.lerpVectors(p,s.origin,charging?0:.22);
      fx.beam(p,a,.047*gain,color,.93);fx.beam(a,b,.025*gain,color,.86);
    }
    if(!charging){
      a.lerpVectors(p,s.origin,Math.min(1,2.7/Math.max(.001,p.distanceTo(s.origin))));
      fx.beam(a,p,.156,color,.74);fx.beam(a,p,.052,[2.5,2.45,2.2],1);
    }
  }
  update(dt){
    if(!this.alive||this.state==='wait'){this.sync(dt);return;}
    const G=this.G;
    if(!G.cinematic&&!G.flow?.ultActive&&dt>0){
      this.t+=dt;
      if(this.state==='broken'){
        this.broken=Math.max(0,this.broken-dt);
        if(this.broken<=0){this.poise=this.maxPoise;this.recover(.53);}
      }else if(this.state==='ascend'){
        if(this.t>=.6&&!this.swingDone){
          this.swingDone=true;G.audio.sfx('charged',.8,.61);G.cam.shake(.351);
          a.copy(this.pos);a.y+=5.7;
          G.vfx.flare(a,2.8,light,.24);G.vfx.burst(a,32,{color:gold,speed:6});
        }
        if(this.t>=1.75){
          this.poise=this.maxPoise;
          if(this.phase===2){
            this.tide??=new ImperialTide(G.scene);
            beginTide(this);
          }else this.recover(.44);
        }
      }else if(this.state==='flight'){
        advanceTide(this,dt);
      }else if(this.state==='idle'){
        this.turn(this.dirP(),5.7,dt);
        if(this.phase<2&&this.hp<=this.maxHp*this.duel.phaseThresholds[this.phase]){
          this.reform();
        }else if((this.cool-=dt)<=0)this.next();
        else this.move(this.yaw,Math.min(3.9,Math.max(0,this.dist()-3.12)*1.45),dt);
      }else if(this.state==='sun'){
        this.turn(this.dirP(),2.4,dt);this.pillars();
      }else if(this.state==='barrage'){
        this.turn(this.dirP(),2.2,dt);advanceBarrage(this);
      }else if(this.state==='volley'){
        this.arrows(dt);
      }else this.attack(dt);
      // The flight path carries him beyond the shore. Ground physics
      // clamps to the arena, so resume it only once he has landed.
      if(!this.flight)this.physics(dt);
      // wind() starts at the end of the preceding tick. Never spend
      // that same tick on a newly queued tell, especially at low FPS.
      if(this.t>0)this.tickCue(dt);
    }
    this.sync(dt);
    if(this.alive&&!G.cinematic)G.hud.setBoss(this.hp/this.maxHp,this.broken>0?this.broken/BREAK:this.poise/this.maxPoise);
  }
  sync(dt){
    const s=this.state,b=this.pose;
    this.flash=Math.max(0,this.flash-dt*7);
    this.recoil=Math.max(0,(this.recoil||0)-dt);
    let lift=0,smite=0,sweep=0,invoke=0,drive=0,turn=0,charge=0;
    b.barrage=b.volley=b.pulse=0;
    // He kneels to recall his troops before the light recedes. The
    // story clock releases this hold after the last line, even on an
    // ultimate finish where the combat camera still owns the first beat.
    b.flight=this.flight?.height||0;b.landing=this.flight?.landing||0;b.flightTime=this.flight?.elapsed||0;
    if(s==='dead'&&!this.holdDefeat){
      const G=this.G,prev=this.deadT;
      this.deadT+=dt;
      if(this.deadT<1.28){
        this.gate??=new ImperialGate(G.scene);
        this.gate.show(this.pos,this.yaw,this.deadT);
      }else this.gate?.hide();
      if(prev<.6016&&this.deadT>=.6016){
        G.audio.sfx('teleport',.9,.68);
        a.copy(this.pos);a.y+=5.5;
        G.vfx.burst(a,32,{color:gold,speed:6,grav:-2,life:.57});
      }
    }
    if(s==='staff'||s==='seal'){
      const k=ease(this.t/this.windTime),u=this.swingDone?1:1-Math.max(0,this.blowT)/PARRY_LEAD;
      const x=this.swingDone?1-ease((this.t-this.landedAt)/.37):1;
      const cast=this.cueFired?ease((u-.1)*1.46):0;
      charge=k*x;
      if(s==='staff'){
        lift=k*(1-cast);
        smite=cast*x;
        turn=this.side*(.57*k*(1-cast)-(this.heavy?0:.43)*cast)*x;
        sweep=this.side*(this.heavy?.15*k*(1-cast):.44*k-1.26*cast)*x;
        drive=cast*x;
      }else{
        invoke=k*(1-cast*.79)*x;turn=.25*k*x*this.side;
      }
    }else if(s==='barrage'||s==='volley'){
      const volley=s==='volley',end=volley?(this.shot?Infinity:this.volleyEnd):this.castEnd;
      const strength=ease(this.t/.47)*ease((end-this.t)/.42);
      b[s]=strength;b.pulse=Math.exp(-Math.max(0,this.t-this.lastPulse)*10)*strength;
      invoke=strength*(volley?.58:.89)-b.pulse*.24;
      charge=strength*.74+b.pulse*.26;
      turn=volley?(this.shot?.side||0)*.24*strength:0;
      drive=b.pulse*.28;
    }else if(s==='flight'){
      b.pulse=Math.exp(-Math.max(0,this.t-this.lastPulse)*9)*b.flight;
      invoke=b.flight*.94-b.pulse*.44;charge=b.flight*.74+b.pulse*.26;
      drive=b.pulse*.36;
    }else if(s==='ascend'){
      invoke=Math.sin(Math.PI*clamp(this.t/1.75));charge=invoke;
    }else if(s==='sun'){
      const cast=ease((this.t-this.windTime+.233)/.251);
      invoke=ease(this.t/.64)*(1-cast);
      smite=cast*(1-ease((this.t-this.windTime)/.45));charge=invoke;
    }
    const release=(b.smite||0)>smite;
    const w=1-Math.exp(-(release?12:16)*dt);
    const kneel=s==='broken' ? ease(this.broken/.67) : s==='dead' ? .74*(1-ease(this.deadT/1.28)) : 0;
    for(const [key,value] of Object.entries({lift,smite,sweep,invoke,drive,turn,kneel})){
      const last=b[key]||0;b[key]=last+(value-last)*w;
    }
    this.charge=charge;
    b.die=this.deadT/1.28;b.unseal=s==='ascend'?ease((this.t-.16)/1.04):1;
    b.charge=charge;b.flash=this.flash+.6*this.recoil;
    this.M.root.position.copy(this.pos);this.M.root.rotation.y=this.yaw;
    this.M.pose(dt,this.phase,b);
    // Sample the actual crescent, including wrist turn and lunge. Only
    // the downswing leaves a trail; a return to guard is never a hit.
    const trail=this.trail;
    if(s==='staff'&&dt>0&&!this.G.cinematic){
      trail.mesh.visible=true;
      if(this.cueFired&&!this.swingDone){
        const tip=this.M.tip.getWorldPosition(v);
        const base=this.M.staff.getWorldPosition(a).lerp(tip,.50);
        trail.u.uAlpha.value=this.heavy?.76:.52;
        trail.push(base,tip,this.t);
      }
      trail.update(this.t);
    }
    this.blob.position.copy(this.pos);this.blob.position.y=this.G.stage.groundY+.021;this.blob.visible=this.alive&&b.flight<.08;
  }
  dispose(){
    this.clearAttack();this.G.scene.remove(this.M.root,this.blob,this.trail.mesh);
    this.trail.mesh.geometry.dispose();this.trail.mesh.material.dispose();
    this.M.dispose();this.light.dispose();this.radiance.dispose();this.tide?.dispose();this.gate?.dispose();
  }
}
