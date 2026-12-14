import { pressPart } from './presswork.js';
import { obsidian } from './obsidian.js';
export { enamel } from './obsidian.js';
import { loft,finishSkin } from './bodywork.js';
// The seven infantry share one family of shells but differ in section,
// colour, stance, optics, shoulder volume and wrist assemblies.
import { Kit } from './mech_geo.js';
import { S,EM } from './mech_mat.js';
import { shell,lamp,cap,spindle } from './shell.js';
const pi=Math.PI,A=S.ARMOR,D=S.FRAME,W=S.STEEL,B=S.GUN,T=S.ARMOR3,K=S.ARMOR2,R=S.RUBBER,LE=S.GLOW,H=S.GLOW2,zero=[0,0,0];
function glove(k,m,side,rig){
 const bone=s=>k.bone(rig.index[s+side]);
 cap(k,D,zero,.032,.035,.035,10);
 k.at([m*.031,-.026,0],[0,0,m*.81],()=>{
  shell(k,D,[[-.028,.011,.027],[-.021,.037,.047],[.006,.043,.052],[.011,.043,.052],[.023,.032,.047],[.029,.004,.002]],{seg:12,curve:.21});
 });
 for(let j=0;j<4;j++){
  const z=.032-.021*j, x=m*(.063-.002*j);
  const a=[x,-.039,z],b=[x+m*.005,-.071,z],c=[x-m*.021,-.084,z],end=[x-m*.037,-.071,z];
  spindle(k,D,[x*.65,-.014,z],a,.0086,.009,7);
  bone('digit'+j);cap(k,D,a,.011,.012,.01,7);
  spindle(k,D,a,b,.011,.0094,8);
  bone('tip'+j);cap(k,B,b,.0103,.0106,.0095,7);
  spindle(k,D,b,c,.0095,.008,7);spindle(k,D,c,end,.0084,.007,7);
  bone('hand');
 }
 bone('thumb');
 spindle(k,D,[m*.026,-.017,.042],[m*.009,-.046,.053],.014,.011,8);
 spindle(k,D,[m*.009,-.046,.053],[m*.037,-.068,.042],.013,.011,8);
}

// A sleeve is drawn once through each limb. The flexure between adjacent
// cups follows the existing half-angle bone, including the luminous trim.
// [signed distance from pivot as share of link, radii, fore/aft, material,
//  half-angle weight, side rise, outboard offset]
function limb(k,rig,sd,m,type,arm){
 const heavy=type==='heavy', shield=type==='shield', ninja=type==='ninja', elite=type==='elite', patrol=type==='trooper';
 const bulk=heavy||shield;
 const [lo,mid,hi,end]=(arm?['uarm','elbow','farm','hand']:['thigh','knee','shin','foot']).map(n=>rig.index[n+sd]);
 const {bind}=rig;
 const w=heavy?(arm?1.556:1.334):shield?1.125:ninja?(arm?.826:.925):elite?1.075:type==='sniper'?.914:1;
 const upper=patrol?B:A, armEnd=patrol?A:bulk?T:A;
 const joint=R;
 const profile=arm?[
  [-1.186,4,9,-7,B],[-1.144,38,41,-5,B],[-1.084,61,62,-6,B],
  [-1,72,72,-6,B],[-.889,69,69,-4,B],[-.755,59,59,-2,T],[-.742,58,59,-2,upper],
  [-.575,54,62,3,upper,0,0,-3],[-.39,50,54,6,upper],[-.217,43,46,5,B,0,2],
  [-.151,41,44,4,T,0,2],[-.139,40,43,4,joint],[-.09,38,41,1,joint,.32],
  [-.043,37,39,0,joint,.76],[0,37,39,0,joint,1],[.055,38,42,-1,joint,.66],
  [.109,40,45,-3,B,.17],[.141,41,46,-3,T,0,4],[.154,44,47,-4,armEnd,0,4],
  [.231,52,54,-5,armEnd,0,4,3],[.358,57,60,-6,armEnd,0,5,5],
  [.46,56,59,-6,armEnd,0,4,4],[.63,48,51,-4,armEnd,0,0,3],
  [.787,39,45,-3,armEnd,0,-3,2],[.849,37,43,-2,B,0,-3],[.867,36,41,-2,T,0,-2],
  [.895,36,40,-2,K],[.936,34,38,-1,joint],[1,31,34,0,joint],[1.076,21,24,0,joint],[1.105,1,1,0,joint]
 ]:[
  [-1.134,2,3,0,joint],[-1.093,55,67,-2,B],[-1.039,68,78,-3,K],[-.97,76,88,-6,K,0,-8],
  [-.906,82,94,-4,B,0,-9],[-.894,83,95,-4,upper,0,-9],
  [-.766,86,102,1,upper,0,0,4],[-.649,84,98,5,upper,0,0,4],
  [-.44,70,86,8,upper,0,3,2],[-.289,61,72,7,upper,0,-2],[-.167,55,66,4,B,0,-9],
  [-.154,54,65,4,joint,0,-8],[-.072,49,60,1,joint,.31],[-.029,48,59,1,joint,.78],
  [0,48,59,0,joint,1],[.044,50,61,-2,joint,.64],[.097,53,64,-4,B,.07,4],
  [.121,56,68,-7,T,0,5],[.134,57,70,-8,K,0,6],[.25,65,79,-15,K,0,9,2],
  [.351,66,81,-17,K,0,9,3],[.427,64,78,-15,K,0,7,2],[.597,53,64,-9,K],
  [.761,43,52,-4,K],[.845,41,48,-3,K,0,-3],[.907,40,46,-1,T,0,-7],
  [.919,39,45,-1,joint,0,-7],[.978,38,42,0,joint],[1.063,35,36,0,joint],[1.105,1,2,0,joint]
 ];
 k.along(bind[lo].toArray(),bind[end].toArray(),L=>{
  const midPt=bind[hi].clone().applyMatrix4(k.m.clone().invert()).multiplyScalar(1000);
  const position=([u,x,z,forward,,,rise=0,out=0])=>[
   midPt.y+(u<0?midPt.y:1000*L-midPt.y)*u,
   x*w,z*w,midPt.z*Math.max(0,1-Math.abs(u))+forward*w,
   rise*w,midPt.x*Math.max(0,1-Math.abs(u))-m*out*w
  ];
  const rows=profile.map(position);
  const round=bulk?.264:.166;
  loft(k,i=>profile[i][4],rows,{round,seg:20,skin:i=>[profile[i][0]<0?lo:hi,mid,profile[i][5]||0],
    shade:i=>profile[i][4]===joint?.68:1});
  if(arm){
   // Off-axis deltoids are rigid to the arm, rather than pinned to the
   // back. They silhouette the extended arm even in a silhouette view.
   k.bone(lo);
   if(heavy||patrol){
    k.at(null,null,()=>{k.scl(-m,1,1);pressPart(k,type,'shoulder')});
   }else{
    const pad=shield?1.115:elite||ninja?1.127:1;
    const pauldron=[
     [-85,1,1,-6,0,-5],[-81,34,39,-6,1,-4],[-68,61,69,-7,2,-3],
     [-45,71,79,-9,4,0],[-16,79,86,-8,3,3],[9,79,85,-6,5,5],
     [34,75,79,-5,5,8],[49,71,73,-5,2,9],[52,70,72,-5,2,9],
     [63,66,68,-4,2,9],[72,61,64,-3,4,9],[97,46,51,-3,4,7],[114,23,34,-5,2,1]
    ].map(([y,x,z,c,r,q])=>[y*w*pad,x*w*pad,z*w*pad,c*w,r*w,-m*q*w,pi,-m*(bulk?16:11)*w*Math.min(1,x/51)]);
    loft(k,i=>i===7?B:i===9?T:i>9?K:A,pauldron,{seg:24,round:bulk?.301:.203});
    if(shield||elite){
     // A single folded shoulder housing, fully closed on its front.
     const cover=pauldron.slice(1,9).map(([y,x,z,c,r,q],i)=>{
      const rise=[1,6,13,17,18,14,10,1][i];
      return [y-rise*.44,x+rise,z+rise,c,r,q,[.245,.691,1.237,1.493,1.436,1.064,.967,.861][i],-m*12*w];
     });
     loft(k,i=>i===5?B:i===6?T:A,cover,{seg:18,az:-m*1.24,round:.278});
    }
    // Thin reflected strip with a tapered end at the front of the shoulder.
    const band=pauldron.slice(6,11).map(([y,x,z,c,r,q,ar,roll])=>
     [y,x+1.5,z+1.5,c,r,q,ar*.292,roll]);
    loft(k,bulk?LE:H,band,{seg:14,round:bulk?.301:.203,az:-m*1.01,finish:2});
   }
   k.bone(hi);
   // Long forearm splint. It flares out at the elbow, then follows the
   // taper of the gauntlet. The slide carries a recessed sensor.
   const section=rows.slice(17,26).map(([y,x,z,c,r,q],i)=>{
    const dr=[0,2,7,9,9,7,5,3,0][i]*(bulk?2:ninja?1.31:1);
    return [y,x+dr,z+dr,c,r,q,[.193,.64,.91,1.08,1.13,1.14,.91,.79,.48][i]];
   });
   const az=-m*.99;
   loft(k,i=>i===0?K:i===6?B:i===7?T:bulk?A:patrol?K:T,section,{round,az,seg:12});
   const seam=section.slice(2,7).map(([y,x,z,c,r,q],i)=>[y,x+1,z+1,c,r,q,[.003,.05,.06,.041,.003][i]]);
   loft(k,H,seam,{seg:6,round,az:az*.717});
  }else{
   k.bone(hi);
   const plate=rows.slice(16,27).map(([y,x,z,c,r,q],i)=>{
    const dr=[0,7,8,12,14,15,12,10,8,6,0][i]*w;
    return [y,x+dr,z+dr,c,r,q,[.29,.674,.757,.918,.931,.96,.922,.841,.764,.609,.252][i]];
   });
   loft(k,i=>i<1?B:i===2?T:i<9?A:K,plate,{seg:14,round,az:-m*.286});
   const groove=plate.slice(2,9).map(([y,x,z,c,r,q],i)=>[y,x+1,z+1,c,r,q,[.003,.036,.052,.052,.043,.028,.004][i]]);
   loft(k,patrol?K:H,groove,{seg:6,round,az:-m*.81});
   // Fine return at the joint. The knee cup rides the half-angle bone.
   k.bone(mid);
   const cap=[[-53,19,22,44],[-35,44,33,39],[-13,51,44,34],[15,52,45,30],
    [28,48,41,32],[34,46,39,32],[53,39,31,34],[76,25,22,36],[92,3,6,31]]
    .map(([y,x,z,c])=>[y*w+midPt.y,x*w,z*w,c*w+midPt.z,0,midPt.x]);
   loft(k,i=>i===4?T:i>=5?B:K,cap,{seg:16,round});
   k.bone(lo);
   const f=rows.slice(4,11).map(([y,x,z,c,r,q],i)=>[y,x+w*[1,6,12,12,10,6,0][i],z+1,c,r,q,[.09,.45,.616,.681,.491,.298,.022][i]]);
   loft(k,i=>i===0||i===5?B:i===1?T:patrol?D:K,f,{az:-m*1.33,round,seg:12});
  }
 });
}

// The sole follows toe articulation continuously across the tread.
function shoe(k,sd,rig,type){
 const heel=rig.index['foot'+sd],toe=rig.index['toe'+sd],z0=rig.bind[heel].z;
 const heavy=type==='heavy',scout=type==='ninja',w=heavy?1.308:scout?.857:1;
 const skin=(_,p)=>{
  const t=Math.min(1,Math.max(0,(p.z-z0-.06)/.088));
  return [heel,toe,t*t*(3-2*t)];
 };
 k.scl(w,1,heavy?1.103:1);
 const sole=[[-114,2,3,55],[-114,53,135,65],[-112,60,143,65],[-108,61,147,65],
  [-96,62,146,64],[-93,62,145,64],[-91,61,143,63],[-79,61,139,61],
  [-69,59,128,53],[-57,54,107,38],[-43,51,81,19],[-22,48,63,5],
  [-9,45,53,0],[2,40,46,0],[14,32,38,0],[21,2,2,0]];
 loft(k,i=>i<4?R:i===5?T:i>9?B:K,sole,{skin,seg:22,round:heavy?.298:.217});
 loft(k,i=>i===2?B:type==='trooper'?D:A,[[-91,49,51,134],[-86,58,63,136],[-81,57,65,134],
  [-77,57,64,133],[-69,56,61,127],[-64,52,54,124],[-58,46,34,116],[-55,9,11,109]],
  {skin,seg:18,round:.207});
}

// Spoilers on the upper back carry the emissive inlays. Their pivots
// follow the shoulder drivers, and stay clear of both hands on rising cuts.
function vane(k,m,type){
 const heavy=type==='heavy',knight=type==='elite',ninja=type==='ninja',sniper=type==='sniper';
 k.scl(m,1,1);
 if(heavy){pressPart(k,type,'vane');return}
 if(ninja||knight||sniper){
  k.at([.069,-.026,.026],[sniper?-1.15:ninja?-.637:-.83,-.24,ninja?-.431:-.343],()=>{
   k.scl(sniper?.587:1,ninja?.968:1,1);
   const crest=[[-72,5,8],[-43,34,54],[27,48,75,1],[68,52,81,3],[92,50,78,4],
    [114,46,74,3],[144,42,66,0],[209,31,51,-11],[286,13,26,-24],[328,2,4,-40]];
   loft(k,i=>i===4?T:i<3?B:A,crest,{seg:14,round:.295});
   loft(k,LE,[[63,50,84,4,0,0,.05],[97,52,79,6,0,0,.235],[146,44,69,2,0,0,.236],
    [195,38,58,-5,0,0,.197],[232,32,48,-12,0,0,.017]],{seg:8,round:.232});
  });
 }else if(type==='shield'||type==='gunner'){
  k.at([.025,-.092,-.026],[-.256,-.12,-.249],()=>{
   k.scl(.84,.95,.924);
   loft(k,i=>i===5?T:i===6?H:i<1?B:A,[[-65,11,19],[-25,48,57],[64,70,81],[122,78,88],
    [163,75,86],[199,61,81],[205,59,78],[211,58,76],[218,54,72],[249,33,56],[265,3,4]],{seg:18,round:.279});
  });
 }
}

function waist(k,type,rig){
 const r=rig.index, base=rig.bind[r.hips], h=(rig.bind[r.chest].y-base.y)/.24;
 const heavy=type==='heavy',scout=type==='ninja',w=heavy?1.462:scout?.93:type==='shield'?1.116:1;
 const core=[[-111,8,28],[-92,62,57],[-61,113,79,0,12],[-22,142,97,-3,15],
  [1,147,106,-8,18],[14,148,109,-8,18],[35,145,108,-9,13],[41,142,106,-9,14],
  [53,132,99,-7,14],[71,119,91,-6,14],[99,108,86,-4,8],[123,103,84,-3,4],
  [137,104,84,-3,3],[140,104,84,-3,3],[171,106,87,-1,10],[178,108,89,-1,10],
  [214,116,92,1,12],[235,114,91,2,14],[259,106,76,4],[284,20,33,4]];
 const skin=i=>{
  const u=core[i][0];
  if(u<54)return [r.hips];
  if(u<132)return [r.hips,r.spine,(u-54)/78];
  if(u<195)return [r.spine,r.bellows,(u-132)/63];
  return [r.bellows,r.chest,Math.min(1,(u-195)/57)];
 };
 k.at(base.toArray(),null,()=>{
  k.scl(w,h,w);
  loft(k,i=>i===4?T:i<7?K:i===12||i===14?R:B,core,{skin,seg:24,round:.204});
  const back=core.slice(0,9).map(([y,x,z,c=0,r=0],i)=>[y,x+2,z+7,c,r,0,[.31,.72,.94,1.08,1,1.13,1.221,1.216,1.222][i]]);
  loft(k,i=>i===5?B:i===6?T:i===7?K:A,back,{skin,seg:16,az:pi,round:.204});
  loft(k,i=>i===2?T:i===4?K:D,[[-87,17,34,59,2,0,.32],[-56,67,64,43,9,0,.474],
   [-21,109,97,14,15,0,.619],[-16,111,97,14,15,0,.64],[6,111,96,13,21,0,.683],
   [34,103,96,9,17,0,.716],[52,91,93,5,14,0,.67]],{seg:14,skin:()=>[r.hips],round:.22});
  for(const side of [-1,1])k.at(null,null,()=>{
   k.scl(side,1,1);
   const lines=core.slice(6,18).map(([y,x,z,c,r],i)=>[y,x+2,z+5,c,r,0,.053+.122*Math.sin(i*pi/11)]);
   loft(k,type==='trooper'?T:D,lines,{skin:i=>skin(i+6),az:.618,seg:8,round:.204});
  });
 });
}

export function courtGuard(type,rig,mount){
 const k=new Kit(640),I=rig.index,point=n=>rig.bind[I[n]].toArray(),joint=n=>k.bone(I[n]);
 const royal=type==='elite', scout=type==='ninja', heavy=type==='heavy', shield=type==='shield', long=type==='sniper', ranged=type==='gunner'||long;
 waist(k,type,rig);
 obsidian(k,type,rig,point);
 for(const m of [1,-1]){
  const sd=m===1?'L':'R';
  limb(k,rig,sd,m,type,true);
  limb(k,rig,sd,m,type,false);
  joint('clav'+sd);
  k.along(point('clav'+sd),point('uarm'+sd),L=>{
    const w=heavy?1.368:1;
    k.scl(w,w,w);
    const t=L*1000/w;
    loft(k,K,[[.0,43,53,0,0,m*23],[t*.34,47,58,0,0,m*17],[t*.73,50,57,0,0,m*12],[t,43,51,0,0,m*8]],{seg:16});
  });
  joint('vane'+sd);k.at(point('vane'+sd),null,()=>vane(k,m,type));
  joint('foot'+sd);k.at(point('foot'+sd),null,()=>shoe(k,sd,rig,type));
  joint('hand'+sd);k.at(point('hand'+sd),null,()=>{
   if(heavy)k.scl(1.18,1.19,1.11);
   glove(k,m,sd,rig);
  });
 }
 if(shield){
  joint('shield');k.at(point('shield'),null,()=>{
   k.move(.018,-.087,.107);k.scl(.935,.905,1);
   spindle(k,D,[-.018,.10,-.164],[0,.01,-.034],.039,.067,12);
   const guard=[[-647,4,9],[-621,97,38],[-551,208,56],[-471,267,66],[-427,281,67],
    [-386,290,69],[-228,310,72],[137,329,79],[271,331,81],[391,329,81],
    [411,328,81],[429,326,79],[503,311,76],[567,259,65],[601,193,49],[612,16,14]];
   loft(k,i=>i<3?K:i===4||i===9?T:i===10?R:i===11?K:A,guard,{round:.322,seg:32});
   loft(k,LE,[[442,327,79],[451,326,80],[458,325,81],[466,323,79],[473,322,78]],
      {seg:24,span:1.188,round:.322,finish:2});
   loft(k,i=>i===4?T:K,[[-607,85,54,0,0,0,.161],[-494,269,71,0,0,0,.242],[-156,316,89,0,0,0,.311],
     [183,338,97,0,0,0,.349],[327,342,98,0,0,0,.352],[342,339,94,0,0,0,.329],[398,330,84,0,0,0,.148]],
     {round:.324,seg:14});
   // An inset below the viewport is visible at normal play distance.
   loft(k,i=>i===1?T:B,[[-344,305,81,8,0,0,.022],[-141,321,87,9,0,0,.083],
    [-107,325,89,9,0,0,.097],[117,332,91,10,0,0,.142],[243,334,93,10,0,0,.116],
    [292,325,88,9,0,0,.02]],{seg:10,round:.304});
   loft(k,H,[[-141,322,91,10,0,0,.002],[72,334,94,11,0,0,.015],[164,338,95,11,0,0,.016],[249,331,91,11,0,0,.004]],
    {seg:6,round:.304});
   for(const m of [-1,1])k.at(null,null,()=>{
    k.scl(m,1,1);k.rot(0,0,-.008);
    loft(k,B,[[-443,281,73,0,0,0,.021],[-275,311,83,0,0,0,.11],[-146,317,87,0,0,0,.13],
     [187,339,89,0,0,0,.131],[392,337,89,0,0,0,.067]],{az:.889,seg:8,round:.322});
    loft(k,H,[[-281,314,86,0,0,0,.001],[-128,322,89,0,0,0,.014],[177,342,91,0,0,0,.014],[318,343,92,0,0,0,.003]],{az:.926,seg:6,round:.322});
   });
  });
 }
 // Retain the authored animation endpoints and grip space for every loadout.
 joint('handR');k.push();k.m.multiply(mount.model);
 const L=ranged?(long?1.17:.79):heavy?1.03:royal?1.25:scout?.98:shield?.58:.91;
 spindle(k,D,[0,-.168,0],[0,.213,0],.021,.025,12);
 if(heavy){
  loft(k,i=>[B,K,T,K,R,T,B,T,A,B][i],[
   [127,22,22],[139,32,32],[157,34,34],[164,34,34],[179,31,31],[448,32,32],
   [454,36,36],[468,38,38],[476,37,37],[541,47,47],[681,49,49]
  ],{round:.205,seg:14});
  pressPart(k,type,'driver');
 }else if(ranged){
  shell(k,i=>i===4?D:A,[[-.15,.042,.035],[-.12,.072,.074],[.152,.084,.094],[.37,.067,.088],
   [L-.215,.052,.054],[L-.15,.052,.054],[L-.025,.042,.053],[L,.032,.039]],{curve:.34,seg:16});
  cap(k,S.GLOW,[0,L,0],.026,.005,.03,12,EM.WEAPON);
  lamp(k,[.209,.084,.093],{width:.0027,spill:.019,curve:.34,span:5.92,em:EM.WEAPON});
 }else{
  shell(k,i=>i===1?S.GLOW:D,[[.088,.031,.03],[.132,.072,.038],[.144,.074,.037],[.166,.029,.019]],{em:EM.WEAPON,seg:14});
  shell(k,W,[[.15,.026,.014],[.251,.034,.012],[L-.132,.023,.009,.003,.031],[L,.001,.001,.002,.056]],{curve:0,seg:10});
  spindle(k,S.GLOW,[-.029,.157,.004],[.005,L-.123,.004],.005,.0035,8,EM.WEAPON);
 }
 k.pop();
 return {geo:finishSkin(k),tip:[0,L,0],base:[0,.16,0]};
}
