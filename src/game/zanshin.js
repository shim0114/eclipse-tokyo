// 残心. j is the unscaled 60 Hz score. i selects the authored animation
// keys. Event crossings and actual blade contacts do not depend on FPS.
import { Duet, choreograph, hits, ease, mix, spline, rhythm } from './zanshin_motion.js';
import { updateZanshinSound, stopZanshinSound } from './zanshin_sound.js';
import { ULT_PORTRAIT } from './portrait_pose.js';
import { FACE } from '../char/face_tex.js';
const V=(...a)=>new THREE.Vector3(...a), Y=V(0,1,0);
const hitsNow=[154,162,168,174,180,186,201];

function offset(z,x,y,d){
 return V(x,y,d).applyAxisAngle(Y,z.yaw).add(z.center);
}
function setStage(G){
 const p=G.player, st=G.stage, start=p.pos.clone();
 const targets=G.enemies.filter(e=>e.alive && e.hittable && Math.hypot(e.pos.x-start.x,e.pos.z-start.z)<18);
 const primary=targets.includes(p.target)?p.target:targets.reduce((a,e)=>
   !a||e.pos.distanceToSquared(start)<a.pos.distanceToSquared(start)?e:a,null);
 const center=(primary?.pos || start).clone();center.y=st.groundY??start.y;
 const aim=Math.hypot(center.x-start.x,center.z-start.z)>.5 ?
   Math.atan2(center.x-start.x,center.z-start.z) : p.yaw;
 const z={targets,primary,center,quiet:!!G.cam.motionPref?.matches,i:0,j:0};
 const edge=v=>Math.max(0,Math.hypot(v.x-st.cx,v.z-st.cz)-st.arena+.62);
 let best=Infinity,yaw=aim;
 // Reserve the landing behind the last crossing, away from walls and bodies.
 const extension=Math.max(0,(primary?.radius||0)-1.8);
 const d=2.21+extension;
 for(let k=0;k<32;k++){
    const a=z.yaw=aim+Math.ceil(k/2)*(k%2?1:-1)*Math.PI/16;
    const end=offset(z,-1.242,0,-d);
    let cost=Math.abs(a-aim)+edge(end)*60+edge(offset(z,-.46,0,-5.85-extension))*.84;
    for(const e of targets){
      const r=(e.radius||.36)*(e.isBoss?.85:1)+.51;
      const distance=Math.hypot(end.x-e.pos.x,end.z-e.pos.z);
      cost+=Math.max(0,r-distance)*14;
    }
    if(cost<best){best=cost;yaw=a}
 }
 z.yaw=yaw;z.land=offset(z,-1.242,0,-d);
 z.returnYaw=Math.atan2(center.x-z.land.x,center.z-z.land.z);
 return z;
}

function lens(G,z){
 const {j,center:c,quiet}=z, p=G.player, cam=G.cam;
 const punch=quiet?0:hitsNow.reduce((s,x)=>s+(j<x?0:Math.exp(-(j-x)*.44)*Math.sin((j-x)*1.93)),0);
 const ar=G.camera.aspect;
 const height=z.pair?Math.max(0,z.pair.xyz.y-c.y-1.09):0;
 const size=z.pair?.size||0;
 function shot(at,angle,d,el,fo,r){
   const rad=z.yaw+angle;
   const width=Math.max(1,1.24/Math.max(.42,ar))/(1+.79*Math.max(0,1-ar));
   d*=width;
   const pos=V(d*Math.sin(rad),el,d*Math.cos(rad)).add(at);
   const up=V(0,1,0).applyAxisAngle(pos.clone().sub(at).normalize(),quiet?0:r);
   return {pos:pos.toArray(),tgt:at.toArray(),fov:fo,up:up.toArray()};
 }
 if(j<142)return shot(p.pos.clone().add(V(0,1,0)),1.195,3.41,-.35,34,0);
 const target=z.pair.xyz.clone();
 target.y=c.y;
 if(quiet && j<205) {
    target.y+=1.1+height*ease(142,153,j);
    return shot(target,1.72,6.6+size,-.21,37,0);
 }
 if(j<157||j>=191&&j<205){
   const [phi,d,el,fo,r,k,y]=j<157?
    spline([[142,1.195,3.41,-.35,34,.056,.265,1.01],[148,1.286,3.83,-.39,36,.03,.433,1.077],[154,1.545,3.341,-.36,34,-.057,.522,1.08],[157,1.606,3.508,-.31,34,-.084,.51,1.049]],j):
    spline([[191,-4.406,3.856,-.31,36,.058,.592,1.139],[195,-4.334,3.97,-.29,35,.04,.523,1.197],[201,-4.24,3.464,-.294,33,-.036,.482,1.116],[205,-4.037,3.777,-.203,36,-.022,.524,.966]],j);
   const a=ease(142,154,j);
   const at=p.pos.clone().lerp(c.clone().lerp(target,a),k);at.y=c.y+y+height*a;
   return shot(at,phi,d-.071*punch+size*1.26,el+.051*punch,fo,r-.019*punch);
 }
 if(j<191){
   const a=ease(157,192,j);
   target.y+=1.045+.063*a+height;
   return shot(target,1.896+.242*a,4.684-.526*a-.097*punch+size*1.73,.079+.152*a+.048*punch,33,-.055+.11*a-.016*punch);
 }
 const rush=ease(205,218,j),bind=ease(211,266,j),wind=ease(266,345,j),pull=ease(294,335,j);
 const aim=offset(z,-.31-.159*rush-.041*bind,.926+.073*bind+.006*wind,-.41-1.39*rush-.19*bind);
 const lift=height*(1-ease(205,215,j));
 aim.y+=lift;
 aim.addScaledVector(p.pos.clone().sub(z.land),.7*ease(215,232,j));
 aim.addScaledVector(z.land.clone().sub(offset(z,-1.242,0,-2.21)),.84);
 const phi=-3.154+.134*rush+.044*bind+.016*wind;
 const s=shot(aim,phi,3.978+.195*rush-.34*bind+.337*wind+.31*size,-.426-.084*rush-.031*bind,34+.1*wind,-.043*(1-rush));
 if(!pull)return s;
 cam.target.set(p.pos.x,p.pos.y+cam.height,p.pos.z);
 const back=cam.followPose(G);
 for(const k of ['pos','tgt'])s[k]=s[k].map((v,n)=>mix(v,back[k][n],pull));
 s.fov=mix(s.fov,back.fov,pull);
 return s;
}

function begin(flow,z){
 const G=flow.G,p=G.player,h=p.h;
 G.cinematic=G.worldFreeze=flow.ultActive=true;
 document.body?.classList.add('zanshin');
 z.saved={pos:p.pos.clone(),yaw:p.yaw,life:p.trail.life,control:p.control,
     winds:h.softs.map(s=>s.wind.clone()),blade:h.bladeTarget};
 G.hitStopT=0;G.impactT=0;G.post.u.uImpact.value=0;
 p.vel.set(0,0,0);p.control=false;p.turnLean=0;p.exprLock=8;
 p.trail.life=.09;p.trail.clear();p.trail2.clear();
 z.kit=choreograph(G,p,z.quiet);
 p.pos.copy(offset(z,-2.88,0,2.452));
 p.face(z.yaw+131*Math.PI/180,true);
 h.bladeOn=h.bladeTarget=1;
 p.anim.play('cutinOrbit',{blend:0,force:true});
 // The cut jumps between sets. Reset the previous world-space strands at
 // the new bone transforms, before any spring receives the teleport delta.
 h.group.position.copy(p.pos);p.turn(p.yaw);
 p.anim.add.fill(0);p.anim.update(0);h.resetSoft();
 h.studioFace={...ULT_PORTRAIT.studio};h.mouthOverride=ULT_PORTRAIT.mouth;h.setExpression(ULT_PORTRAIT.face);
 G.cutinOn=true;G.cutinAge=0;
 G.cam.play(()=>lens(G,z));
}

// The ink stage and combat stage share a clock, but not a travel distance.
// Keep the six-metre exit out of the seven existing combat contacts.
const launchDistance=[[130,0],[133,0],[135,-.057],[136,.04],[137,.319],[138,.938],[139,1.86],[140,3.24],[141,5.04],[142,6.4]];
function leaveInkStage(p,z){
 if(!z.inkAnchor)return;
 const delta=z.inkAnchor.clone().sub(p.pos);
 p.h.shiftSoft(delta.x,delta.y,delta.z);
 // Unpinned transport targets also carry last frame's world position.
 for(const part of p.h.softs)for(const strand of part.strands)
   if(!strand.tp)for(const v of strand.tgt)v.add(delta);
 p.pos.copy(z.inkAnchor);
 z.inkAnchor=null;
}
function prelude(G,z,raw){
 const p=G.player,h=p.h,i=z.i;
 G.cutinAge=i/176;
 if(!z.quiet&&z.j>=130){
   z.inkAnchor??=p.pos.clone();
   const distance=spline(launchDistance,z.j)[0];
   const angle=z.yaw+131*Math.PI/180;
   p.pos.copy(z.inkAnchor);
   p.pos.x+=distance*Math.sin(angle);p.pos.z+=distance*Math.cos(angle);
   p.pos.y+=.083*ease(136,140,z.j);
 }
 p.anim.time=i/60-raw;p.anim.breath=.32;
 const open=ease(36,59,i),intent=ease(87,123,i),lunge=ease(162,176,i);
 Object.assign(h.studioFace,{eyeOpen:.812*(1-ease(8,30,i))+open-.142*intent+.128*lunge,
   browY:.055-.544*open-.126*intent,browShape:.153+.38*intent,
   mouthOpen:.068*(1-ease(14,48,i))+.13*lunge});
 h.gazeTarget=offset(z,-.47,1.5,2);
 h.blinkPhase=-1;h.blinkT=2;h.hair.portrait=.968;
 const gust=.54+1.46*ease(16,83,i)+1.69*ease(124,155,i);
 for(const s of h.softs){s.wind.set(-gust,.22*gust,-1.19*gust).applyAxisAngle(Y,z.yaw);s.transport=.75}
}

function rush(flow,z,raw,previous){
 const G=flow.G,p=G.player,h=p.h,j=z.j;
 if(!z.pair){
   leaveInkStage(p,z);
   G.endCutin();h.setExpression(FACE.battle);
   p.face(z.yaw,true);p.anim.play('ultStrike',{blend:0,force:true});
   p.trail.clear();p.trail2.clear();p.trail.cinemaClock=true;
   z.pair=flow.lunar=new Duet(G,p,z.primary,z.center,z.yaw);
   if(G.refl)G.refl.fresh=false;
 }
 z.i=z.pair.advance(z.i,raw);
 for(let k=0;k<hitsNow.length;k++)if(previous<hitsNow[k]&&j>=hitsNow[k]){
    // Eleven combo credits, now delivered on the seven real crossings.
    G.hud.hit(k%2?1:2);
    if(k===6)z.strikeFrom=p.pos.clone();
 }
 h.hair.portrait=.81;
 for(const s of h.softs){s.wind.set(-.6,1.46,-2.87).applyAxisAngle(Y,z.yaw);s.transport=.73}
 if(!z.quiet && ((previous<151&&j>=151)||(previous<199&&j>=199)))
   h.spawnGhost(.061,[.46,.31,.74],.164);
 const streak=j>=157&&j<191;
 const inset=j<159||j>=161&&j<164||j>=184&&j<187||j>=189;
 h.setVisible(!streak||inset||z.quiet||z.plain);
 p.trail.mesh.visible=!streak;
 if(previous<191&&j>=191){p.trail.clear();p.trail2.clear()}
}

// This runs at the audible lock, after the seventh point of contact.
function release(G,z) {
 const p=G.player;
 for(const e of z.targets){
   if(!e.alive||e.remove||!G.enemies.includes(e))continue;
   const at=e===z.primary ? z.pair.xyz.clone() : e.pos.clone().add(V(0,e.hitHeight||1.1,0));
   if(e===z.primary){
     G.vfx.flare(at,1.42,[2.681,1.374,.693],.116);
     G.vfx.sparks(at,V(.1,1,.093).normalize(),z.quiet?9:46,
       {speed:4.56,spread:.831,size:.029,life:.61,color:[2.58,1.17,.613],grav:4});
   }
   G.vfx.burst(at,14,{speed:3.86,color:[.949,.342,.481],life:.55});
   // Guard direction is resolved where the blade met the opponent,
   // not where Kaguya landed after passing through them.
   e.takeHit({ dmg:e.isBoss?950:640,from:z.strikeFrom||p.pos,poise:e.isBoss?110:200,heavy:true });
   G.hud.hit(3);
 }
 G.input.feedback?.(122,1,.68);
 G.worldFreeze=false;G.slowMo(.3,.85);
}

function settle(flow,z,raw,previous){
 const G=flow.G,{cam,player:p}=G,h=p.h,j=z.j;
 if(previous<215){
   flow.clearLunar();p.pos.copy(z.land);G.collidePlayer(p);
   p.anim.play('sumiRest',{blend:0,force:true});p.anim.breath=.26;
   p.trail.cinemaClock=false;
   G.vfx.ring(p.pos.clone().add(V(0,.041,0)),.15,1.8,[.38,.67,1.42],.396);
   cam.snapBehind(z.returnYaw);cam.pitch=.2;cam.focusW=0;
   cam.loft=cam.loftT=cam.dragonRise=0;
   cam.dist=cam.distT*cam.zoomK;
 }
 if(j<304){
   p.anim.time=(j-215)/60-raw;
   h.blinkT=2;
   h.blinkPhase=j<252||j>=278?-1:(j<269?Math.min(.076,(j-252)/60):.075+(j-269)/60)-raw;
   G.lensGaze=p.pos.clone().add(V(.682,.337,-2.221).applyAxisAngle(Y,z.yaw));
   h.bladeTarget=h.bladeOn=1-ease(240,265,j);
 }else{
   if(previous<304){
      h.setExpression(FACE.battle);p.anim.play('ready',{blend:.465,force:true});
      G.lensGaze=null;
   }
   h.bladeTarget=ease(313,335,j);
   p.face(mix(z.yaw,z.returnYaw,ease(305,335,j)),true);
 }
 h.hair.portrait=.74*(1-ease(293,330,j));
 for(const s of h.softs){
   s.wind.set(1.61-.86*ease(229,285,j),.23,-1.27).applyAxisAngle(Y,z.yaw);
   s.transport=.63*(1-ease(215,233,j));
 }
 if(previous<251&&j>=251)h.setExpression(FACE.soft);
 if(previous<265&&j>=265){
   const pos=V();h.bladeWorld(pos,V());
   G.vfx.flare(pos,.189,[1.74,1.39,.859],.128);
   G.vfx.sparks(pos,V(-.92,.26,.17).normalize().applyAxisAngle(Y,z.yaw),9,
     {speed:1.82,spread:.273,size:.019,life:.252,color:[2.25,1.391,.511],grav:3});
 }
 if(previous<267&&j>=267)release(G,z);
}

export function afterZanshinPose(G){
 const z=G.flow.zanshin;
 if(!z)return;
 const p=G.player, i=z.i;
 let alpha=0;
 if(z.j>=142 && z.j<215){
   const k=hits.reduce((s,x)=>s+Math.exp(-Math.pow((i-x-1)/4.4,2)),0);
   alpha=(.21+.625*k)*ease(176,188,i)*(z.j>=157&&z.j<191?.13:1);
 }
 p.trail.u.uAlpha.value=alpha;
 if(p.h.sword2)p.trail2.u.uAlpha.value=alpha;
}

export function endZanshin(flow,complete=false){
 const z=flow.zanshin;
 if(!z)return;
 flow.zanshin=null;
 const G=flow.G,p=G.player,h=p.h;
 leaveInkStage(p,z);
 document.body?.classList.remove('zanshin');
 flow.clearLunar();G.endCutin?.();z.kit?.restore();
 G.lensGaze=null;flow.ultActive=G.worldFreeze=G.cinematic=false;
 G.cam.stopCine();
 p.trail.cinemaClock=p.trail2.cinemaClock=false;
 p.trail.clear();p.trail2.clear();p.trail.mesh.visible=true;
 p.exprLock=0;h.hair.portrait=h.hair.transport=0;
 h.gazeTarget=h.studioFace=h.mouthOverride=null;h.setVisible(true);
 if(z.saved){
   p.control=z.saved.control;p.trail.life=z.saved.life;
   h.softs.forEach((s,k)=>{s.transport=0;if(z.saved.winds[k])s.wind.copy(z.saved.winds[k])});
   if(!complete && z.j<215){p.pos.copy(z.saved.pos);p.face(z.saved.yaw,true)}
 }
 h.bladeTarget=complete?1:(z.saved?.blade??1);
 if(!p.dead && p.state==='ult'){
   p.setState('idle');h.setExpression(FACE.battle);
   if(p.anim.name!=='ready')p.anim.play('ready',{blend:.17});
 }
 stopZanshinSound(G,z);
 if(!complete)return;
 p.face(z.returnYaw,true);p.invuln=.8;
 if(G.pow.after>0){p.afterT=8;G.hud.toast('月時雨')}
}

export function* zanshinSequence(flow){
 const G=flow.G,z=flow.zanshin=setStage(G);
 let previous=-1;
 try{
   begin(flow,z);
   while(z.j<336){
      const raw=G.rawDt||1/60;
      z.i=spline(rhythm,z.j)[0];
      updateZanshinSound(G,z);
      if(z.j<142)prelude(G,z,raw);
      else if(z.j<215)rush(flow,z,raw,previous);
      else settle(flow,z,raw,previous);
      previous=z.j;
      const dt=yield null;
      // Round sub-nanosecond noise only. A fractional refresh rate must
      // never postpone the cue on the ink frame or play a contact twice.
      z.j=Math.round((z.j+dt*60)*1e9)/1e9;
   }
   endZanshin(flow,true);
 }finally{endZanshin(flow)}
}
