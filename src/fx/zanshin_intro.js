// Kaguya's eclipse, in the player's own costume. The studio borrows the
// live actor for a single pass; it never moves the gameplay camera.
import { GU } from '../char/toon.js';
import { ULT_PORTRAIT, portraitLight } from '../game/portrait_pose.js';
import { ease, spline } from '../game/zanshin_motion.js';
import { moonReeds } from './moon_reeds.js';
import { zanshinSky } from './zanshin_sky.js';

const T = THREE;
const view = new T.PerspectiveCamera(34, 1, .08, 2000);
view.layers.enable(1);
const aim = new T.Vector3();
const base = new T.Vector3(), tip = new T.Vector3(), gleam = new T.Vector3();
const hidden = [], keep = new Set();
const time = {value:0}, motion = {value:1};
const skies = [];
let field, wind;

// Keyed in the same pose frames as the turn and the guard. Last three
// columns are the disc's optical centre and radius in picture heights.
const move = [
  [0,-.424,3.67,1.016,-.31,.019,33.3,.183,.704,.568,.309],
  [34,-.244,3.01,1.098,-.195,.001,31.5,.187,.695,.573,.342],
  [61,-.103,2.409,1.178,-.172,-.042,31.69,.153,.704,.582,.354],
  [83,-.194,2.187,1.238,-.178,-.048,31.36,.146,.714,.569,.366],
  [101,-.371,2.153,1.217,-.197,-.052,31.1,.146,.718,.566,.369],
  [122,-.546,2.31,1.086,-.289,-.087,30,.176,.707,.565,.356],
  [143,-.971,2.729,.942,-.219,-.039,31.8,.187,.703,.547,.351],
  [161,-1.384,3.486,.895,-.242,-.027,33.1,.131,.727,.565,.344],
  [166,-1.395,3.51,.894,-.242,-.024,33.26,.131,.723,.561,.342],
  [172,-1.227,3.514,.94,-.302,.011,33.36,.166,.696,.567,.349],
  [176,-1.034,3.06,1.012,-.354,.048,33.77,.184,.661,.57,.375]
];

// Two draws for all drifting leaves and motes. The same pieces turn to
// ink in the held beat, without creating new materials or meshes.
function makeWind() {
  const root=new T.Group(), leaf=new T.Shape(), dummy=new T.Object3D();
  for(let j=0;j<=12;j++) {
    const a=j*Math.PI/6;
    const x=Math.cos(a)*(j%2?.25:.87), y=Math.sin(a)*(j%2?.19:.72);
    if(j)leaf.lineTo(x,y);else leaf.moveTo(x,y);
  }
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
  const dust=new T.InstancedMesh(new T.OctahedronGeometry(1,0),mat,122);
  const leaves=new T.InstancedMesh(new T.ShapeGeometry(leaf),mat,18);
  const palette=[[1.7,.55,.126],[1.94,1.72,1.35],[.791,.082,.014],[.12,.014,.111]].map(rgb=>new T.Color(...rgb));
  const pieces=[];
  let seed=5741;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let j=0;j<139;j++){
    const l=j%8===5, d=1.12+rnd()*5.2, a=rnd(), y=rnd(), size=l?.021+rnd()*.039:.0018+rnd()**4*.019;
    pieces.push({a,y,d,size,l,color:palette[l?2:Math.floor(rnd()*2)]});
  }
  for(const batch of [dust,leaves]){
    batch.frustumCulled=false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.setColorAt(0,palette[0]);
    batch.instanceColor.setUsage(T.DynamicDrawUsage);
    root.add(batch);
  }
  function drift(i,release,quiet,low,shift){
    root.position.copy(view.position);
    root.quaternion.copy(view.quaternion);
    dust.count=leaves.count=0;
    const t=quiet?i*.26:i, proj=view.projectionMatrix.elements;
    const count=low?73:pieces.length;
    for(let j=0;j<count;j++) {
      const {a,y,d,size,l,color}=pieces[j];
      const v=(a-.0032*t*(1+2.9/d)-.454*release+3)%1;
      const u=(y+.00052*t+.059*Math.sin(9*a+t*.042)+2)%1;
      const x=((v-.5)*2.2-proj[8])*.5, sy=(u-.5)*1.2;
      if(Math.abs(x)>.57 || Math.abs(sy)>.58 || Math.hypot(x+shift,sy-.114)<.202)continue;
      dummy.position.set(x*2*d/proj[0],sy*2*d/proj[5],-d);
      dummy.rotation.set(t*.034+v*22+a*19,1.52*a+t*.029,.334+v*.93+Math.sin(13*y+t*.032));
      dummy.scale.set(size*(l?1:1.66),size*(l?.91:.26),size*.19);
      dummy.updateMatrix();
      const batch=l?leaves:dust;
      batch.setMatrixAt(batch.count,dummy.matrix);
      batch.setColorAt(batch.count++,i>=162?palette[3]:color);
    }
    for(const batch of [dust,leaves]) {
      batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
    }
  }
  return {root,drift};
}

function optics(G) {
  const light=G.qname==='low'||G.qname==='mid';
  const key=light?1:0;
  if(!skies[key])skies[key]=zanshinSky(light);
  if(!field) {
    const plane=skies[key].sky;
    field=moonReeds({uTime:time,uMotion:motion},plane.geometry,plane.material.vertexShader).grass;
    field.frustumCulled=false;
    wind=makeWind();
  }
  return skies[key];
}

// Compile off the critical path while the title is idle. No timed callback
// is needed to run the sequence itself, including on resume from pause.
export function prepareZanshinIntro(G){
  if(!window.requestIdleCallback || !G.renderer?.compile)return;
  window.requestIdleCallback(function warm(idle){
    if(G.state!=='title'||G.cinematic)return;
    if(idle.timeRemaining()<7){window.requestIdleCallback(warm);return;}
    const room=new T.Scene();
    room.add(optics(G).sky,field,wind.root);
    try {G.renderer.compile(room,view);}
    finally {room.clear();}
  });
}

// Only follow the start of the lunge. Let her run through the ink circle
// and leave the shot before the cut back to the street.
const exitLens=[
  [130,3.493,.893,0,-.027],[133,3.45,.874,0,-.026],[135,3.28,.817,-.04,-.041],
  [137,3.13,.804,.034,-.076],[139,3.27,.85,.193,-.08],[141,3.54,.90,.402,-.045]
];
function lens(G,z,sky){
  const {i,yaw,quiet}=z, ar=G.w/G.h;
  const [a,d,y,el,r,fo,dx,mx,my,mr]=spline(move,i);
  // On upright phones, reserve the upper right for the whole lunar disc
  // and leave the hands and the front foot in the lower half of the frame.
  const portrait=1-ease(.928,1.33,ar), narrow=1-ease(.58,.95,ar);
  const shift=dx*(1-(.305+.42*narrow)*portrait);
  const lift=(.325+.11*(1-narrow))*portrait*(1-.23*ease(132,157,i));
  const zoom=Math.max(1,1.005/ar+.255*(1-narrow)*(1-ease(1,1.32,ar)));
  function frame(angle,dist,alt,roll,fov){
    view.position.set(dist*Math.sin(angle),alt,dist*Math.cos(angle)).add(aim);
    view.lookAt(aim);
    if(!quiet)view.rotateZ(roll);
    view.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*zoom)*180/Math.PI;
  }
  const axis=yaw+131*Math.PI/180+(quiet?-.25+a*.39:a);
  aim.copy(z.inkAnchor||G.player.pos);
  aim.y+=y+lift;
  if(z.inkAnchor){
    const [dolly,rise,off,roll]=spline(exitLens,z.j);
    const angle=yaw+131*Math.PI/180;
    aim.x+=off*Math.sin(angle);aim.z+=off*Math.cos(angle);
    aim.y+=rise-y;
    frame(angle-1.388,dolly,-.237,roll,33.1);
  }else frame(axis,quiet?3.34+(d-3.34)*.34:d,el,r,fo);
  view.setViewOffset(G.w,G.h,G.w*shift,0,G.w,G.h);
  view.updateMatrixWorld(true);
  sky.exitFrame.value=quiet?0:z.j;
  sky.f.value=i; sky.aspect.value=ar;
  sky.center.value.set(mx+(.694-.079*narrow-mx)*portrait,my+(.758+.03*narrow-my)*portrait);
  sky.radius.value=Math.min(mr*(1-(.391+.075*narrow)*portrait),ar*(.955-sky.center.value.x));
  wind.drift(i,quiet?0:ease(134,142,z.j)*1.9,quiet,G.qname==='low',shift);
}

export function renderZanshinIntro(G,z) {
  const {i,quiet}=z, {scene,post}=G, h=G.player.h;
  const sky=optics(G);
  lens(G,z,sky);
  time.value=i/176*.137;
  motion.value=quiet?.15:1;
  field.position.copy(z.inkAnchor||h.group.position);
  field.quaternion.copy(h.group.quaternion);
  field.scale.set(1,.466-.26*ease(10,70,i)+.29*ease(123,151,i),1);
  const fog=GU.uFogDensity.value,outline=GU.uOutlineK.value,alpha=GU.uShadowAlpha.value,self=GU.uSelfOn.value;
  const bloom=post.bloomBase, strength=post.u.uBloom.value, portrait=post.portrait;
  const gaze=h.head.set.uniforms.uGaze.value, gx=gaze.x,gy=gaze.y;
  const star=post.mComp.uniforms.star?.value;
  let undo;
  try{
    keep.add(h.group);
    for(const s of h.softs)keep.add(s.mesh);
    for(const o of scene.children)if(o.visible&&!keep.has(o)){hidden.push(o);o.visible=false;}
    scene.add(sky.sky,field,wind.root);
    const hit=ease(76,107,i),night=ease(115,163,i);
    gaze.set(.0024-.0035*hit,-.0018+.00193*hit);
    h.bladeWorld(base,tip);
    gleam.copy(base).lerp(tip,.05+.639*ease(63,89,i)).project(view);
    star?.set(.5+.5*gleam.x,.5+.5*gleam.y,(quiet?.24:.63)*Math.exp(-Math.abs(i-98)*.231));
    if(z.inkAnchor){
      const q=gleam.copy(tip).project(view);
      post.mComp.uniforms.split.value.set(.5+.5*q.x,.5+.5*q.y,0,0);
    }
    undo=portraitLight(ULT_PORTRAIT,GU,base.lerp(tip,.3),h.group.quaternion);
    GU.uFogDensity.value=0;GU.uOutlineK.value=.556;
    GU.uShadowAlpha.value=0;GU.uSelfOn.value=0;
    GU.uLightDir.value.set(.46-.273*ease(21,116,i),.423,.72).normalize().applyQuaternion(view.quaternion);
    GU.uLightCol.value.setRGB(.837,.768,.919).multiplyScalar(1-.287*night);
    GU.uShadeCol.value.setRGB(.286,.241,.482).multiplyScalar(1-.215*night);
    GU.uRimCol.value.setRGB(.791,1.09,1.94);
    GU.uRimCol2.value.setRGB(2.21,1.368,.783);
    GU.uRimDir2.value.set(.741,.14,-.644).normalize().applyQuaternion(view.quaternion);
    GU.uRimDir.value.set(-.612,.35,-.66).normalize().applyQuaternion(view.quaternion);
    GU.uBladeInt.value=.311+.239*ease(30,76,i)+.11*night;
    h.syncFaceLight();
    post.portrait=null;
    post.bloomBase=i>=162?.12:.73-.42*night;
    post.render(scene,view,G.rawTime);
  } finally {
    scene.remove(sky.sky,field,wind.root);
    for(const obj of hidden)obj.visible=true;
    hidden.length=0;keep.clear();
    post.portrait=portrait;post.bloomBase=bloom;post.u.uBloom.value=strength;
    star?.set(0,0,0);gaze.set(gx,gy);
    undo?.();GU.uFogDensity.value=fog;GU.uOutlineK.value=outline;
    GU.uShadowAlpha.value=alpha;GU.uSelfOn.value=self;
    h.syncFaceLight();
  }
}
