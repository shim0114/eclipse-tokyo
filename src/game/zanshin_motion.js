import {HEROINE_CLIP_DEFS as clips} from '../char/clips_heroine.js';
import {compileClip,POSE_N,sampleClip} from '../char/anim.js';
import {bakeLunarMotion} from '../char/lunar_motion.js';
import {LunarContact,slopes} from './lunar_contact.js';
const T=THREE,V=(...a)=>new T.Vector3(...a);
export const sat=x=>Math.min(1,Math.max(0,x)),mix=(x,y,k)=>x+(y-x)*k;
export function ease(a,b,x){let y=sat((x-a)/(b-a));return y*y*(3-2*y)}
export function spline(keys,f) {
 const last=keys.length-1;
 if(f<=keys[0][0])return keys[0].slice(1);
 if(f>=keys[last][0])return keys[last].slice(1);
 let i=0;while(i<last-1&&keys[i+1][0]<f)i++;
 const a=keys[i],b=keys[i+1],prev=keys[i-1]||a,next=keys[i+2]||b;
 const span=b[0]-a[0],x=(f-a[0])/span;
 return a.map((v,j)=>{
    const m=(b[j]-prev[j])/(b[0]-prev[0]),n=(next[j]-a[j])/(next[0]-a[0]);
    return mix(v,b[j],ease(0,1,x))+span*x*(1-x)*(m*(1-x)-n*x);
 }).slice(1);
}
export const rhythm=[[0,0],[37,44],[59,73],[79,98],[103,132],[119,149],[130,162],[135,166],[136,168],[142,176],[150,187],[154,192],[156,196],[162,213],[168,233],[174,251],[180,271],[186,293],[190,301],[196,313],[201,322],[204,325],[207,328],[210,331],[215,335],[265,397],[335,475]];
export const hits=[192,213,233,251,271,293,322];
const deg=Math.PI/180;
function keyList(keys,name){
 let prev=clips.cutin.keys[0];
 return bakeLunarMotion(compileClip({name,dur:keys[keys.length-1].t/60,keys:keys.map(k=>prev={...prev,...k,t:k.t/60})}));
}
const standby={
  t:0, root:[132,0,0],hip:[.014,-.034,.006],hipR:[2,-18,1],spine:[-1,9,2],chest:[-2,8,-2],neck:[2,-2,1],head:[6,-9,-3],
  rh:[-.296,-.26,-.062],rb:[-.834,-.389,-.384],rp:[-.68,-.61,-.406],re:[.38,-.887,-.04],
  lg:0,lh:[.229,-.193,.116],lp:[.73,-.52,-.31],lhr:[3,8,-12],
  lf:[.084,.115,.213],lfr:[0,8,0],rf:[-.118,.115,-.183],rfr:[0,-18,0],clavR:[0,0,0],clavL:[0,0,0]};
const guard={...standby,root:[0,0,0],hip:[-.024,-.125,.023],hipR:[11,-49,-4],spine:[3,8,1],chest:[3,10,-2],neck:[-3,9,3],head:[-4,15,-5],
    rh:[-.265,.134,.22],rb:[-.925,.307,-.207],rp:[-.76,-.466,-.3],re:[-.37,-.859,.23],lg:1,lh:[.023,.132,.205],lp:[.648,-.686,-.24],
    lf:[.116,.115,.276],lfr:[0,6,0],rf:[-.147,.14,-.27],rfr:[14,-18,0]};
const gather={...guard,hip:[-.032,-.237,.048],hipR:[20,-48,-7],spine:[5,8,3],chest:[6,12,-1],neck:[-7,10,3],head:[-15,15,-5],lf:[.124,.115,.367],rf:[-.166,.159,-.321],rfr:[21,-18,0],
 rh:[-.262,.247,.164],rb:[-.821,.108,-.56],rp:[-.82,-.173,-.351],re:[-.523,-.654,.137],clavR:[0,-3,3],clavL:[0,4,4]};
const drive={...gather,hip:[.008,-.172,.078],hipR:[20,-45,-6],spine:[5,10,3],chest:[4,17,1],neck:[-7,8,2],head:[-14,7,-3],
  rh:[-.158,.223,.213],rb:[-.698,.578,-.4],rp:[-.81,-.38,-.21],lf:[.112,.115,.317],rf:[-.133,.214,-.31],rfr:[34,-18,0]};
const prelude=[
 standby,{t:22,root:[126,0,0],head:[8,-22,-4],neck:[1,-8,1],hip:[.01,-.045,.018],rh:[-.308,-.248,-.117],rb:[-.889,-.298,-.339]},
 {t:43,root:[108,0,0],hip:[.023,-.072,.016],hipR:[4,-26,2],chest:[1,-9,-3],neck:[-1,-13,-3],head:[3,-26,-6],rh:[-.423,-.178,-.12],rb:[-.92,-.282,.048],lh:[.313,-.071,.133],rf:[-.092,.215,-.085],rfr:[32,-8,0]},
 {t:59,root:[53,0,0],hip:[.01,-.082,.026],hipR:[3,-32,2],spine:[2,6,1],chest:[-4,-8,4],head:[5,-12,-6],neck:[3,-5,0],rh:[-.441,-.067,.124],rb:[-.96,-.172,.224],lh:[.176,.066,.288],lhr:[-4,4,-6],lf:[.084,.155,.15],lfr:[19,-14,0],rf:[-.165,.115,-.223],rfr:[0,-6,0]},
 {t:73,root:[9,0,0],hip:[-.02,-.087,-.016],hipR:[1,-25,1],spine:[-2,6,-1],chest:[-5,11,1],neck:[4,4,1],head:[10,7,-7],rh:[-.236,.06,.294],rb:[-.922,.309,.234],rp:[-.71,-.551,-.224],re:[-.32,-.862,-.114],lh:[.029,.118,.27],lg:.514,lf:[.095,.175,.177],lfr:[25,8,0],rf:[-.152,.115,-.262],rfr:[0,-17,0]},
 {t:88,root:[0,0,0],hip:[-.008,-.053,.014],hipR:[2,-32,-1],chest:[-5,13,2],neck:[4,5,1],head:[8,7,-4],rh:[-.177,.138,.242],rb:[-.764,.639,.083],lg:1,lh:[.012,.118,.201],lp:[.713,-.67,-.014],lf:guard.lf,lfr:guard.lfr},
 {...guard,t:103},{...guard,t:117,hip:[-.02,-.139,.012],head:[3,13,-5],rh:[-.279,.157,.23],rb:[-.93,.261,-.257]},
 {...gather,t:143,head:[-10,17,-4],hip:[-.052,-.205,.008],rh:[-.274,.212,.158],rb:[-.856,.17,-.479]},
 {...gather,t:158}
];
const inkLaunch=[
 {...gather,t:163,head:[-16,15,-4]},
 {...gather,t:165.8,hip:[-.039,-.30,.047],hipR:[27,-49,-6],spine:[8,10,3],chest:[9,10,-3],neck:[-12,10,3],head:[-22,19,-4],rh:[-.285,.215,.148],rb:[-.824,-.075,-.535]},
 {...gather,t:168.1,hip:[-.033,-.289,.141],hipR:[30,-42,-7],spine:[11,10,3],chest:[8,15,-4],neck:[-16,12,3],head:[-24,17,-3],rh:[-.287,.208,.107],rb:[-.783,-.287,-.56],lf:[.133,.117,.303],rf:[-.17,.20,-.412],rfr:[39,-12,0]},
 {...drive,t:171.6,hip:[.008,-.227,.153],hipR:[37,-39,-5],spine:[13,10,2],chest:[7,14,1],neck:[-18,10,2],head:[-26,16,-6],rh:[-.164,.229,.147],rb:[-.827,-.361,-.452],lf:[.128,.24,.421],lfr:[27,10,-6],rf:[-.155,.253,-.491],rfr:[62,-17,0]},
 {...drive,t:176,hip:[.008,-.18,.173],hipR:[33,-39,-5],spine:[11,10,2],chest:[5,14,1],neck:[-18,10,2],head:[-24,16,-6],rh:[-.164,.237,.179],rb:[-.823,-.244,-.489],lf:[.112,.34,.392],lfr:[32,8,-7],rf:[-.118,.259,-.459],rfr:[63,-15,0]}
];
// Each new cut starts with the preceding follow-through. No reset through a neutral pose.
const b=clips.ultStrike.keys;
const land={...standby,root:[199,0,0],hip:[-.036,-.234,.117],hipR:[22,-19,-6],spine:[6,-8,1],chest:[3,-16,4],neck:[-6,13,1],head:[-7,18,-2],
   rh:[-.522,-.092,.094],rb:[-.866,-.259,-.423],rp:[-.636,-.549,-.461],re:[-.253,-.781,-.119],lg:0,
   lh:[.492,.106,-.145],lp:[.57,-.48,-.632],lhr:[-6,9,-21],
   lf:[.118,.115,.378],lfr:[0,6,0],rf:[-.148,.244,-.424],rfr:[51,-18,0]};
const breathe={...land,hip:[-.021,-.18,.08],hipR:[15,-18,-6],spine:[4,-7,0],chest:[2,-12,4],neck:[-4,11,2],head:[-3,6,-3],
   rh:[-.464,-.175,.074],rb:[-.881,-.266,-.379],lh:[.374,-.022,-.081],lhr:[-4,8,-18],rf:[-.139,.215,-.36],rfr:[39,-17,0]};
const fold={...breathe,hip:[0,-.095,.032],hipR:[4,-17,-3],spine:[0,-2,0],chest:[-3,6,0],neck:[3,4,0],head:[12,9,-5],
   rh:[-.18,-.138,.314],rb:[.753,-.311,.52],rp:[-.63,-.61,-.24],re:[.24,-.864,-.1],lh:[.236,-.195,.157],lp:[.77,-.532,-.128],lhr:[3,7,8],rf:[-.102,.157,-.229],rfr:[18,-17,0]};
const rest={...fold,hip:[.011,-.079,.018],hipR:[4,-16,0],spine:[1,9,0],chest:[0,17,-1],neck:[2,5,0],head:[12,6,-3],
   rh:[.083,-.139,.269],rb:[.563,-.33,-.765],rp:[-.79,-.45,-.12],re:[-.377,-.791,-.361],lh:[.224,-.186,.116],lp:[.76,-.511,-.213],lhr:[-8,3,3],rf:[-.09,.115,-.183],rfr:[0,-17,0]};
const restKeys=[
 {...land,t:0},{...land,t:4,hip:[-.034,-.246,.122],rh:[-.543,-.113,.053],rb:[-.904,-.264,-.35],head:[-2,16,-2]},
 {...breathe,t:20},{...breathe,t:27,hip:[-.016,-.149,.06],head:[1,4,-5],rh:[-.439,-.205,.123],rb:[-.841,-.438,.325],lh:[.296,-.109,.028]},
 {...fold,t:35,rh:[-.305,-.192,.221],rb:[-.071,-.373,.929],head:[9,8,-4]},
 {...fold,t:41},
 {...rest,t:46,rh:[.009,-.135,.306],rb:[.891,-.23,-.25],head:[11,9,-3]},
 {...rest,t:50},{...rest,t:57,head:[14,6,-3]}, {...rest,t:82,head:[10,3,-3],hip:[.015,-.076,.018]}, {...rest,t:121,head:[8,1,-4],hip:[.015,-.08,.018]}
];
const angular=[0,37,100,157,216,296,360];
const levels=[.07,.016,.134,.227,.188,.024,.21];
const arcs=[.052,.04,.212,.24,.13,.301];
const timeRev=[202,222,241,260,281,308];
// Each wrist pitch was solved on the production rig against the contact pose.
// Bake once. Retarget the sampled edge below for each loadout and opponent.
const bladeAxes=[
 [.125,-.14970215,.95],[.127,.23284668,.99],[.141,.01406738,.93],
 [.128,-.43818846,.941],[.097,-.05773926,.969],[.16,.43104979,.967],[.129,-.20513183,.94]
];
const goals=[0,-.079,.081,-.059,-.11,.029,0];
const fractions=[.67,.615,.665,.68,.664,.61,.707];
let compiled,quietIntro;
function compileSequence(){
 const intro=keyList([...prelude,...inkLaunch],'cutinOrbit');
 const combat=[{...drive,t:176,root:[-229,0,0]},
  {...drive,t:182,root:[-222,.033,0],hip:[.017,-.131,.086],hipR:[16,-28,-7],chest:[2,24,6],rh:[-.069,.301,.291],rb:[-.24,.944,.176],lg:.92,lf:[.114,.171,.29],rf:[-.131,.201,-.332]},
  {...b[2],t:186,root:[-207,.052,0],rh:[.053,.32,.286],rb:[.452,.826,.349],lg:.39,re:[-.846,.365,.17],head:[-3,-24,-2],lf:[.144,.175,.327],rf:[-.147,.206,-.409]}];
 for(let j=0;j<hits.length;j++){
   const f=hits[j],a=angular[j]-180,base=b[3+j*2],rev=b[4+j*2];
   const k={...base,t:f,root:[a,levels[j],0],rb:bladeAxes[j],
     lf:[.127,[.141,.115,.234,.37,.296,.136,.315][j],[.282,.29,.181,.129,.147,.214,.257][j]],
     rf:[-.151,[.224,.165,.182,.273,.24,.157,.187][j],-.31],lfr:[j===1?0:24,8,0],rfr:[j===1?20:43,-13,0]};
   if(j===1||j===5){k.hip=[-.013,-.081,.013];k.hipR=[9,11,3];k.spine=[4,-4,1];k.chest=[3,-7,-3];k.neck=[-4,4,1];k.head=[-7,-4,-3]}
   combat.push(k);
   if(j===6)break;
   const sw={...rev,t:timeRev[j],root:[mix(a,angular[j+1]-180,.438),arcs[j],0],
    lf:[.125,[.115,.179,.288,.336,.15,.452][j],.245],rf:[-.167,[.206,.13,.256,.239,.181,.221][j],-.354],
    lfr:[j===0?0:36,4,0],rfr:[39,-14,0]};
   if(!j)Object.assign(sw,{hip:[-.026,-.114,.08],hipR:[13,-18,-6],rb:[-.907,-.36,.163],rh:[-.51,-.115,.214],head:[-3,24,4]});
   if(j===1)Object.assign(sw,{hip:[.006,-.072,.012],hipR:[5,15,-8],rb:[.935,.25,.253],rh:[.252,.107,.314],head:[6,-23,-6]});
   if(j===2)Object.assign(sw,{rb:[-.759,-.598,.213],rh:[-.492,-.162,.24]});
   if(j===3)Object.assign(sw,{hipR:[8,13,-4],rb:[.767,.51,.429],rh:[.216,.242,.28],head:[4,-26,-2]});
   if(j===4)Object.assign(sw,{hip:[-.028,-.076,.03],hipR:[9,-18,4],rb:[-.864,-.23,.448],rh:[-.461,-.082,.204],head:[-1,25,-4]});
   if(j===5)Object.assign(sw,{rh:[.134,.46,.188],rb:[.47,.878,-.067],lg:.32,lh:[.14,.173,.254],head:[25,-15,-1]});
   combat.push(sw);
 }
 combat.push(
    {...b[b.length-2],t:326,root:[191,.115,0],hip:[-.019,-.107,.126],hipR:[17,-9,-5],spine:[3,1,0],chest:[0,-14,-4],neck:[-7,7,0],head:[-9,15,-1],
    rh:[-.459,-.109,.215],rb:[-.883,-.419,.156],rp:[-.621,-.53,-.46],re:[-.35,-.85,-.12],lg:0,lh:[.409,.144,-.23],lf:[.118,.263,.32],rf:[-.128,.257,-.372],lfr:[23,5,0],rfr:[67,-12,1]},
    {...land,t:335});
 return {cutinOrbit:intro,ultStrike:keyList(combat,'ultStrike'),sumiRest:keyList(restKeys,'sumiRest')};
}

// The actor's normal clips may also be in use in the wardrobe and viewer.
export function choreograph(G,p,quiet=false){
 const a=p.anim, original={clips:a.clips,breath:a.breath,sway:a.sway,lookW:a.lookW};
 const sequence=compiled||(compiled=compileSequence());
 const local={...a.clips,...sequence};
 if(quiet){
   quietIntro??=keyList([...prelude,{...gather,t:164,head:[-16,15,-4]},{...drive,t:176}],'cutinOrbit');
   local.cutinOrbit=quietIntro;
 }
 a.clips=local;
 a.lookW=a.breath=a.sway=0;
 return {intro:local.cutinOrbit,fight:sequence.ultStrike,restore(){
   if(a.clips===local)Object.assign(a,original);
 }};
}

// Cache seven measured offsets per equipped model. The long and twin weapons
// meet the target on a different fraction of their physical edge.
const offsets=new WeakMap();
function sampleOffsets(p) {
 const a=p.anim,h=p.h,q=h.group;
 if(offsets.has(h))return offsets.get(h);
 const position=q.position.clone(),rotation=q.quaternion.clone();
 const add=a.add.slice(),sample=new Float32Array(POSE_N),edge=V(),tip=V();
 const form=h.sword.F;
 q.position.set(0,0,0);q.quaternion.identity();a.add.fill(0);
 try{
   const points=hits.map((frame,index)=>{
     sampleClip(a.clips.ultStrike,frame/60,sample);
     a.apply(sample);
     h.bladeWorld(edge,tip);
     const r=Math.max(.14,Math.min(.91,(.11+.98*fractions[index]-form.base)/form.L));
     return edge.clone().lerp(tip,r);
   });
   offsets.set(h,points);
   return points;
 }finally{
   q.position.copy(position);q.quaternion.copy(rotation);a.add.set(add);
   q.updateMatrixWorld(true);
 }
}

export class Duet extends LunarContact{
 constructor(G,p,enemy,center,yaw){
  super(G,enemy||{pos:center,hitHeight:1.1},center.clone(),yaw,3.65,center.y);
  this.p=p;
  this.e=enemy;
  p.anim.lookW=p.anim.breath=0;
  // Short enemies are met near their shoulders, without lowering her boots
  // through the floor. Hovering and large targets retain their real elevation.
  this.point.y=Math.max(center.y+1.09,this.point.y);
  this.xyz=this.point.clone();
  this.hits=[];
  this.knots=[[176,-2.88,2.452,0],[184,-2.205,1.941,0]];
  const points=sampleOffsets(p);
  for(let j=0;j<hits.length;j++){
   const v=points[j],dy=1.09+goals[j]-v.y;
   this.knots.push([hits[j],-v.x,-v.z,dy]);
   if(j===hits.length-1)break;
   const angle=deg*mix(angular[j],angular[j+1],.447);
   this.knots.push([timeRev[j],1.266*Math.sin(angle),1.266*Math.cos(angle),0]);
  }
  this.knots.push([325,-.662,.624,.058],[328,-1.104,-.75,.023],[331,-1.21,-1.81,.011],[335,-1.242,-2.21,0]);
  for(let j=0;j<6;j++){
   const k=3+j*2;
   this.knots[k][3]=.34*(this.knots[k-1][3]+this.knots[k+1][3]);
  }
 }
 advance(i,raw=this.G.rawDt){
  this.restore();
  this.age+=raw;
  // A frame may span an impact. Sample its exact key once and resume the
  // shared unscaled clock on the next frame. Hits are at least 100 ms apart.
  if(this.next<hits.length&&i+1e-6>=hits[this.next]){
   i=hits[this.next];
   this.age=0;
   this.point.copy(this.xyz);this.point.y+=goals[this.next++];
  }
  const k=hits.findIndex(f=>Math.abs(f-i)<7);
  let time=i;
  if(k>=0){const d=i-hits[k];time=hits[k]+d*(.1+.9*ease(0,7,Math.abs(d)))}
  this.clock=i;
  const [x,z,y]=spline(this.knots,time),{ax,az,xyz,c,p}=this;
  const approach=ease(176,192,time)*(1-ease(322,335,time));
  const scale=1+approach*this.size/Math.max(.4,Math.hypot(x,z));
  p.pos.set(mix(c.x,xyz.x,approach)+(az*x+ax*z)*scale,
            c.y+y+approach*(xyz.y-c.y-1.09),
            mix(c.z,xyz.z,approach)+(az*z-ax*x)*scale);
  p.anim.speed=1;
  p.anim.time=time/60-raw;
  return i;
 }
 // Called by Player after IK. Use the actual closest point on the edge.
 // The cinematic runs its own sound, exposure, and camera pulses.
 contact(p){
  if(this.age!==0||this.contacts>=this.next)return;
  const s=this.contacts++,reverse=s%2,finish=s===6;
  const out=p.pos.clone().sub(this.point).setY(0).normalize();
  const hit=this.point.clone().addScaledVector(out,this.size);
  const edge=new T.Line3(p.bladeBase,p.bladeTip).closestPointToPoint(hit,true,V());
  this.dist=edge.distanceTo(hit);
  this.hits.push([this.clock,this.dist]);
  const fx=this.G.vfx;
  const n=V(out.z,slopes[s],-out.x).normalize();
  if(reverse)n.negate();
  const col=reverse?[1.84,1.19,2.46]:[.89,1.64,2.56];
  fx.sparks(edge,n,finish?24:14,{speed:5.65,spread:.84,size:.039,life:.18,color:col,grav:5});
  fx.flare(edge,finish?1.2:.83,col,.084);
  fx.cuts.strike(edge,Math.atan2(out.x,out.z),Math.atan(slopes[s]),finish?1.28:.77,
    reverse?[.79,.41,1]:[.24,.79,1]);
  fx.sparks(edge,n.negate(),finish?12:6,{speed:4.4,spread:.46,size:.029,life:.17,color:[2.53,1.72,.86],grav:4});
  if(this.G.qname==='low'||this.G.cam.motionPref?.matches)return;
  const side=reverse?1:-1;
  n.set(out.z*side,[.35,.11,.45,.16,-.34,.433,-.92][s],-out.x*side).normalize();
  const shade=reverse?[1.2,.66,2.8]:[1.36,1.91,2.59];
  fx.sparks(edge,n,finish?39:16,{speed:6.7,spread:.282,size:.022,life:.22,color:shade,grav:6});
  fx.sparks(edge,n.negate(),finish?34:11,{speed:7.2,spread:.335,size:.023,life:.255,color:[3,1.05,.27],grav:6});
 }
}
