// Physical, readable props for the new sword duels. Damage is tied to the same
// fixed lanes and travelling rings that are drawn; no hidden arena-wide hit.
import { Heroine } from '../char/heroine.js';
import { Animator } from '../char/anim.js';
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
  const fill=this.mesh(new THREE.PlaneGeometry(width*2,length),color,.10);fill.rotation.x=-Math.PI/2;root.add(fill);
  const edges=new THREE.Group();for(const x of [-width,width]){const e=this.mesh(new THREE.PlaneGeometry(.045,length),color,.72);e.rotation.x=-Math.PI/2;e.position.set(x,.006,0);edges.add(e);}root.add(edges);
  // A narrow centre line charges from both ends, then becomes the cutting seam.
  const line=this.mesh(new THREE.PlaneGeometry(.045,length),color,.80);line.rotation.x=-Math.PI/2;line.position.y=.012;root.add(line);
  const blade=this.mesh(new THREE.PlaneGeometry(.12,length),color,.96);blade.rotation.x=-Math.PI/2;blade.position.y=.06;blade.visible=false;root.add(blade);
  const ribbon=this.mesh(new THREE.PlaneGeometry(length,1.35),color,.34);ribbon.rotation.y=Math.PI/2;ribbon.position.y=.68;ribbon.visible=false;root.add(ribbon);
  this.root.add(root);const item={...o,kind:'lane',root,fill,edges,line,blade,ribbon,width,length,age:0,delay:Math.max(.75,o.delay??1.1),duration:o.duration||.20,hit:false};this.items.push(item);return item;
 }
 addPulse(o){
  const root=new THREE.Group();root.position.set(o.x,this.G.stage.groundY+.075,o.z);
  const color=o.color||[2.0,.75,1.9],radius=o.radius||18,speed=o.speed||13,band=o.band||.26;
  const ring=this.mesh(new THREE.RingGeometry(1-band*.5,1+band*.5,128),color,.94);ring.rotation.x=-Math.PI/2;root.add(ring);
  const high=this.mesh(new THREE.RingGeometry(.978,1.022,128),[2.0,.35,1.32],.85);high.rotation.x=-Math.PI/2;high.position.y=.45;root.add(high);
  const veil=this.mesh(new THREE.CylinderGeometry(1,1,.55,128,1,true),color,.16);veil.position.y=.25;root.add(veil);
  const warning=this.mesh(new THREE.RingGeometry(.95,1.015,80),[1.9,.28,.56],.6);warning.rotation.x=-Math.PI/2;warning.position.y=.007;root.add(warning);
  this.root.add(root);const item={...o,kind:'pulse',root,ring,high,veil,warning,radius,speed,band,age:0,delay:Math.max(.75,o.delay??1.4),travel:.6,previous:.6,hit:false};item.duration=(radius-.6)/speed;this.items.push(item);return item;
 }
 addWings(){
  const root=new THREE.Group();root.name='astraya-spacetime-wings';const wings=[];
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uTime:{value:0},uCharge:{value:0}},
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`precision highp float;varying vec2 vUv;uniform float uTime,uCharge;
    void main(){float edge=pow(sin(vUv.x*3.141593),.75);float veins=.5+.5*sin(vUv.y*55.-uTime*2.);float bright=pow(edge,14.);
     vec3 col=mix(vec3(.16,.12,.40),vec3(1.8,.65,1.58),edge*.60)+vec3(1.5,1.7,2.0)*bright*(.35+uCharge);
     gl_FragColor=vec4(col,edge*(.24+.28*veins+.25*uCharge)*(1.-smoothstep(.86,1.,vUv.y)));}`});
  for(const side of [-1,1]){
   const g=new THREE.Group(),pos=[],uv=[],ix=[];
   for(let f=0;f<8;f++)for(let i=0;i<=18;i++){
    const t=i/18,base=pos.length/3,reach=2.8+Math.sin(f/7*Math.PI)*1.5,tilt=.85-f*.19;
    for(const sign of [-1,1]){const bend=Math.sin(t*Math.PI)*(.30+f*.028),w=Math.sin(t*Math.PI)*(.09+f*.012);pos.push(side*(.24+t*reach),t*reach*tilt+Math.sin(t*Math.PI)*.34+sign*w,.16+bend);uv.push(sign<0?0:1,t);}
    if(i<18)ix.push(base,base+1,base+2,base+1,base+3,base+2);
   }
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix);g.add(new THREE.Mesh(geo,material));root.add(g);wings.push(g);
  }
  const core=this.mesh(new THREE.TorusGeometry(.32,.025,8,56),[2.5,2.0,2.4],.95);core.position.z=.2;root.add(core);
  this.root.add(root);const item={kind:'wings',root,wings,material,age:0,open:0,charge:0};this.items.push(item);return item;
 }
 addClock(point,radius=1.4,life=3){
  const root=new THREE.Group();root.position.copy(point);root.position.y+=1.6;
  for(const [r,opacity]of [[radius,.75],[radius*.84,.35]])root.add(this.mesh(new THREE.TorusGeometry(r,.012,5,96),[1.9,1.75,2.6],opacity));
  for(let i=0;i<12;i++){const p=this.mesh(new THREE.BoxGeometry(.026,.13,.018),[2.4,2.0,2.7],.80),a=i*TAU/12;p.position.set(Math.sin(a)*radius,Math.cos(a)*radius,0);p.rotation.z=-a;root.add(p);}
  for(const [len,yaw]of [[radius*.77,0],[radius*.52,1.4]]){const m=this.mesh(new THREE.BoxGeometry(.025,len,.025),[2.8,2.6,3.0],.85);m.position.set(Math.sin(yaw)*len*.5,Math.cos(yaw)*len*.5,0);m.rotation.z=-yaw;root.add(m);}
  this.root.add(root);const item={kind:'clock',root,age:0,life};this.items.push(item);return item;
 }
 ensureEchoes(count=2){
  while(this.echoes.length<count){
   const d=this.b.duel,look={...d.look},h=new Heroine(this.G.scene,lookPalette(look,PAL_MIKAGE),{look,costume:d.costume,portrait:d.portrait,weapon:'katana',lite:true,faceRes:256});if(d.scale){h.group.scale.setScalar(d.scale);h.rig.worldScale=d.scale;}
   h.jiggleGain=.4;h.setExpression(FACE.battle);h.bladeOn=h.bladeTarget=1;h.gazeTarget=V();
   const anim=new Animator(h,Object.assign(heroineClips(),duelClips())),forms=new DuelForms({h,duel:d,G:this.G});anim.sway=.2;anim.breath=.5;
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
   e.anim.update(dt);aimCombatGaze(e.h,e.h.gazeTarget);e.h.update(dt,this.G.stage.groundY);
   e.forms.update(dt);e.root.position.copy(e.pos);e.root.position.y+=.055;e.root.children[0].rotation.z+=dt*.45;
  }
 }
 update(dt){
  if(this.disposed)return;this.clock+=dt;if(!this.b.alive){this.clear();return;}
  if(!this.deferEchoSync)this.syncEchoes(dt);
  const p=this.G.player,hit=p.hitPos||p.pos;
  for(let i=this.items.length-1;i>=0;i--){const a=this.items[i];a.age+=dt;
   if(a.kind==='wings'){a.root.position.copy(this.b.pos).add(V(0,2.2,-.12));a.root.rotation.y=this.b.yaw;a.wings[0].rotation.y=(1-a.open)*-1.34;a.wings[1].rotation.y=(1-a.open)*1.34;a.root.scale.setScalar(.55+a.open*.45);a.material.uniforms.uTime.value=this.clock;a.material.uniforms.uCharge.value=a.charge;continue;}
   if(a.kind==='clock'){a.root.rotation.z+=dt*.4;const k=clamp((a.life-a.age)/.35);a.root.scale.setScalar(.8+.2*k);if(a.age>=a.life){disposeTree(a.root);this.items.splice(i,1);}continue;}
   if(a.age>a.delay+a.duration+.16){disposeTree(a.root);this.items.splice(i,1);continue;}
   const active=a.age>=a.delay;
   if(a.kind==='lane'){
    const t=clamp(a.age/a.delay);a.fill.material.opacity=active?.28:.04+.14*t*t;a.edges.visible=!active;for(const e of a.edges.children)e.material.opacity=.28+.54*t*t*t;a.line.scale.y=active?1:.08+.92*t;a.blade.visible=active;a.ribbon.visible=active;
    if(active){const k=clamp((a.delay+a.duration+.16-a.age)/.3);a.ribbon.scale.y=Math.max(.05,k);a.ribbon.material.opacity=k*.48;}
    if(!active||a.hit||a.age>a.delay+a.duration)continue;
    const dx=hit.x-a.root.position.x,dz=hit.z-a.root.position.z,yaw=a.root.rotation.y,side=dx*Math.cos(yaw)-dz*Math.sin(yaw),forward=dx*Math.sin(yaw)+dz*Math.cos(yaw),r=p.radius||.3;
    if(Math.abs(side)<a.width+r&&Math.abs(forward)<a.length*.5+r){const result=this.hazards.impact(a.damage,a.root.position,{unblockable:true,knock:a.knock||6});if(result!=='immune'&&result!=='pending'&&result!=='invuln')a.hit=true;}
   }else if(a.kind==='pulse'){
    const d=Math.hypot(hit.x-a.root.position.x,hit.z-a.root.position.z),previousDistance=a.previousDistance??d;
    a.previousDistance=d;
    a.warning.visible=!active&&a.age>=a.delay-.95;a.ring.visible=a.high.visible=a.veil.visible=active;
    if(!active){const t=clamp(a.age/a.delay);a.warning.scale.setScalar(2.1-(1.4*smooth(t)));continue;}
    a.previous=a.travel;a.travel=Math.min(a.radius,.6+(a.age-a.delay)*a.speed);
    // Ring thickness stays in world units. Scaling an authored unit annulus
    // would make the damaging band too wide at the far edge of the arena.
    const inner=a.travel-a.band*.5,outer=a.travel+a.band*.5,attr=a.ring.geometry.attributes.position;
    for(let v=0;v<attr.count;v++){const u=v%129/128*TAU,r=v<129?inner:outer;attr.setXYZ(v,Math.cos(u)*r,Math.sin(u)*r,0);}attr.needsUpdate=true;
    const high=a.high.geometry.attributes.position;
    for(let v=0;v<high.count;v++){const u=v%129/128*TAU,r=a.travel+(v<129?-.022:.022);high.setXYZ(v,Math.cos(u)*r,Math.sin(u)*r,0);}high.needsUpdate=true;
    a.veil.scale.set(a.travel,1,a.travel);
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
