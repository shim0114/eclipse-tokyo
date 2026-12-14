import { projectedWings } from '../char/astraya_wings.js';
import { astralClock, astralPulse } from '../fx/astral_dial.js';
import { knightLane } from '../fx/knight_lane.js';
// Physical, readable props for the new sword duels. Damage is tied to the same
// fixed lanes and travelling rings that are drawn; no hidden arena-wide hit.
import { Heroine } from '../char/heroine.js';
import { FootedAnimator } from '../char/footed_anim.js';
import { heroineClips } from '../char/clips_heroine.js';
import { duelClips } from '../char/clips_duel.js';
import { aimCombatGaze } from '../char/combat_gaze.js';
import { lookPalette, PAL_MIKAGE } from '../char/palettes.js';
import { FACE } from '../char/face_tex.js';
import { DuelForms } from './duel_forms.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),TAU=Math.PI*2;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
const disposeTree=root=>{
 const gs=new Set(),ms=new Set();root.traverse(o=>{if(o.geometry){gs.add(o.geometry);for(const m of [].concat(o.material||[]))ms.add(m);}});
 for(const g of gs)g.dispose();for(const m of ms)m.dispose();root.parent?.remove(root);
};

export class DuelSpectacle {
 constructor(boss,hazards,{deferEchoSync=false}={}){this.b=boss;this.G=boss.G;this.hazards=hazards;this.root=new THREE.Group();this.root.name='duel-readable-arts';this.G.scene.add(this.root);this.items=[];this.echoes=[];this.clock=0;this.disposed=false;this.deferEchoSync=deferEchoSync;}
 material(color,opacity=1){const m=new THREE.MeshBasicMaterial({color:0xffffff,transparent:opacity<1,opacity,depthWrite:opacity>=1,side:THREE.DoubleSide});m.color.setRGB(...color);return m;}
 mesh(geometry,color,opacity=1){return new THREE.Mesh(geometry,this.material(color,opacity));}
 legal(point,margin=1.3){const s=this.G.stage,dx=point.x-s.cx,dz=point.z-s.cz,d=Math.hypot(dx,dz),r=s.arena-margin;if(d>r){point.x=s.cx+dx/d*r;point.z=s.cz+dz/d*r;}point.y=s.groundY;return point;}
 addLane(o){
  const root=new THREE.Group();root.position.set(o.x,this.G.stage.groundY+.045,o.z);root.rotation.y=o.yaw;
  const length=o.length||14,width=o.width||.72,color=o.color||[2.1,.8,1.7];
  this.root.add(root);
  const item={...o,kind:'lane',root,width,length,color,age:0,delay:Math.max(.75,o.delay??1.1),duration:o.duration||.20,hit:false};
  item.light=knightLane(item,3);
  this.items.push(item);return item;
 }
 addPulse(o){
  const root=new THREE.Group();root.position.set(o.x,this.G.stage.groundY+.075,o.z);
  const radius=o.radius||18,speed=o.speed||13,band=o.band||.26;
  this.root.add(root);
  const item={...o,kind:'pulse',root,radius,speed,band,age:0,delay:Math.max(.75,o.delay??1.4),travel:.6,previous:.6,hit:false};
  item.duration=(radius-.6)/speed;
  item.paint=astralPulse(root);item.paint(item);
  this.items.push(item);return item;
 }
 addWings(){
  const fan=projectedWings(this.root);this.items.push(fan);return fan;
 }
 addClock(point,radius=1.4,life=3){
  const root=new THREE.Group();root.position.copy(point);
  const item={kind:'clock',root,age:0,life,radius,mark:point.clone(),paint:astralClock(root,radius,life,this.G)};
  item.paint(0);this.root.add(root);this.items.push(item);return item;
 }
 ensureEchoes(count=2){
  while(this.echoes.length<count){
   const d=this.b.duel,look={...d.look},h=new Heroine(this.G.scene,lookPalette(look,PAL_MIKAGE),{look,costume:d.costume,portrait:d.portrait,weapon:'katana',lite:true,faceRes:256});if(d.scale){h.group.scale.setScalar(d.scale);h.rig.worldScale=d.scale;}
   h.jiggleGain=.4;h.setExpression(FACE.battle);h.bladeOn=h.bladeTarget=1;h.gazeTarget=V();
   const anim=new FootedAnimator(h,Object.assign(heroineClips(),duelClips())),forms=new DuelForms({h,duel:d,G:this.G});anim.sway=.2;anim.breath=.5;
   const root=new THREE.Group(),ring=this.mesh(new THREE.RingGeometry(.46,.50,48),[.35,1.9,2.7],.75);ring.rotation.x=-Math.PI/2;root.add(ring);this.root.add(root);
   h.setVisible(false);root.visible=false;this.echoes.push({h,anim,forms,root,pos:V(),yaw:0,visible:false});
  }
  return this.echoes;
 }
 placeEcho(index,point,yaw,clip='waterMirrorReady'){
  const e=this.ensureEchoes(index+1)[index];e.pos.copy(this.legal(point.clone()));e.yaw=yaw;e.visible=true;e.h.setVisible(true);e.root.visible=true;e.h.group.position.copy(e.pos);e.h.group.rotation.y=yaw;e.forms.setPhase(this.b.phase);e.anim.play(clip,{blend:0,force:true});e.anim.update(0);
  e.h.gazeTarget.copy(this.G.player.pos);e.h.gazeTarget.y+=1.6;aimCombatGaze(e.h,e.h.gazeTarget);
  e.h.resetSoft();e.h.setFlash(.32,.85,1.04,.18);return e;
 }
 hideEchoes(){for(const e of this.echoes){e.visible=false;e.h.setVisible(false);e.root.visible=false;}}
 syncEchoes(dt){
  if(this.disposed||!this.b.alive)return;
  for(const e of this.echoes)if(e.visible){
   e.h.group.position.copy(e.pos);e.h.group.rotation.y=e.yaw;
   e.h.gazeTarget.copy(this.G.player.pos);e.h.gazeTarget.y+=1.6;
   e.anim.footing=this.G.state==='play'&&!this.G.cinematic;
   e.anim.update(dt);aimCombatGaze(e.h,e.h.gazeTarget);e.h.update(dt,this.G.stage.groundY);
   e.forms.update(dt);e.root.position.copy(e.pos);e.root.position.y+=.055;e.root.children[0].rotation.z+=dt*.45;
  }
 }
 update(dt){
  if(this.disposed)return;this.clock+=dt;if(!this.b.alive){this.clear();return;}
  if(!this.deferEchoSync)this.syncEchoes(dt);
  const p=this.G.player,hit=p.hitPos||p.pos;
  for(let i=this.items.length-1;i>=0;i--){const a=this.items[i];a.age+=dt;
   if(a.kind==='wings'){a.advance(this.b,this.clock);continue;}
   if(a.kind==='clock'){
    if(a.age>=a.life){disposeTree(a.root);this.items.splice(i,1);continue;}
    // Repeated captures of the same footprint keep separate timers.
    // Show the earliest due instead of piling four opaque faces together.
    a.root.visible=a.radius>1.3||!this.items.some(c=>c!==a&&c.kind==='clock'&&
      c.radius<=1.3&&c.mark.distanceToSquared(a.mark)<.71&&c.life-c.age<a.life-a.age);
    if(a.root.visible)a.paint(a.age);
    continue;
   }
   if(a.age>a.delay+a.duration+.16){disposeTree(a.root);this.items.splice(i,1);continue;}
   const active=a.age>=a.delay;
   if(a.kind==='lane'){
    a.light.update();
    if(!active||a.hit||a.age>a.delay+a.duration)continue;
    const dx=hit.x-a.root.position.x,dz=hit.z-a.root.position.z,yaw=a.root.rotation.y,side=dx*Math.cos(yaw)-dz*Math.sin(yaw),forward=dx*Math.sin(yaw)+dz*Math.cos(yaw),r=p.radius||.3;
    if(Math.abs(side)<a.width+r&&Math.abs(forward)<a.length*.5+r){const result=this.hazards.impact(a.damage,a.root.position,{unblockable:true,knock:a.knock||6});if(result==='hit')a.light.impact(side,forward);if(result!=='immune'&&result!=='pending'&&result!=='invuln')a.hit=true;}
   }else if(a.kind==='pulse'){
    const d=Math.hypot(hit.x-a.root.position.x,hit.z-a.root.position.z),previousDistance=a.previousDistance??d;
    a.previousDistance=d;
    if(!active){a.paint(a);continue;}
    a.previous=a.travel;a.travel=Math.min(a.radius,.6+(a.age-a.delay)*a.speed);
    a.paint(a);
    if(a.hit)continue;const pad=(p.radius||.3)+a.band*.5,before=previousDistance-a.previous,now=d-a.travel;
    // Test relative travel as well as the drawn annulus. A fast inward dodge
    // may cross the whole thin ring in one 20 fps frame; that still consumes
    // this pulse during Player's invulnerability instead of hitting it later.
    if(Math.min(before,now)<=pad&&Math.max(before,now)>=-pad){const result=this.hazards.impact(a.damage,a.root.position,{unblockable:true,knock:a.knock||7});if(result!=='immune'&&result!=='pending'&&result!=='invuln')a.hit=true;}
   }
  }
 }
 clear(){for(const a of this.items)disposeTree(a.root);this.items.length=0;this.hideEchoes();}
 dispose(){if(this.disposed)return;this.clear();for(const e of this.echoes){e.forms.dispose();e.h.dispose();disposeTree(e.root);}this.echoes.length=0;this.root.parent?.remove(this.root);this.disposed=true;}
}
