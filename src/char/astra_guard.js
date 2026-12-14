import {corvidFace,chest,solarArray,claw,fingers,wingJoint} from './corvid.js';
// The small sentinels, Tsuchigumo and Yatagarasu use the same returns,
// full-width optical strip and clear canopy as the infantry.
import {walkerLimb,facetedEye} from './walker_links.js';
import { Kit } from './mech_geo.js';
import { S,EM } from './mech_mat.js';
import { cap,hinge,lamp,shell,spindle } from './shell.js';
const p=Math.PI, sides=[-1,1],origin=[0,0,0];
const A=S.ARMOR,C=S.ARMOR2,T=S.ARMOR3,B=S.GUN,W=S.STEEL,D=S.FRAME;
function loop(k,slot,c,r,t,em=0,tilt=0){
 k.slot(slot,em).ring(c,r,t,{seg:56,sides:7,rot:[tilt,0,0]});
}
function pod(k,r,depth,skin=A,base=C){
 // A black glass belt is inset between upper and lower continuous shells.
 k.at(null,null,()=>{
  k.scl(r,r,depth);
  shell(k,i=>i<2?D:i<4?base:skin,[
    [-.69,.006],[-.623,.43],[-.52,.657],[-.362,.865],[-.211,.968],[-.144,.988],
    [.053,1],[.19,.984],[.279,.95],[.398,.851],[.51,.69],[.588,.459],[.62,.217],[.631,.001]
  ],{seg:32,curve:.22});
  shell(k,B,[[-.18,.98],[-.156,1.006],[-.057,1.022],[.131,1.013],[.171,.995]],{seg:32,curve:.22,finish:1});
  lamp(k,[.07,1.025,1.025,0,0,.042],{width:.019,spill:.151,seg:40,curve:.22,span:2.98});
  lamp(k,[.053,1.026,1.026],{width:.016,spill:.108,curve:.22,span:2.62,angle:p,em:EM.THRUST});
 });
}
export function orbitSentinel(type){
 const k=new Kit(641),large=type==='toro',small=type==='bit';
 k.scl(large?.427:small?.181:.296);
 if(large){
  k.at(null,null,()=>{k.scl(.94,1.56,.94);pod(k,1,1,W,D);});
  for(const m of sides){
   k.at([0,m*.924,0],m===1?null:[p,0,0],()=>{
    shell(k,B,[[-.11,.411],[-.026,.626],[.059,.517],[.12,.19],[.134,.002]],{finish:1,seg:24});
    loop(k,S.GLOW,[0,.091,0],.373,.019,EM.CORE);
   });
  }
  for (const m of sides){
   k.at([m*.33,-.296,.862],[0,m*.27,0],()=>facetedEye(k,origin,.126));
   shell(k,D,[[-1.325,.01,.016,.04,.241*m],[-.648,.102,.146,-.057,.588*m],[-.32,.179,.224,-.113,.801*m],[.114,.08,.119,-.079,.847*m]],{curve:.25,seg:9});
  }
  k.bone(1);
  for(let j=0;j<3;j++){
   k.at(null,[0,j*2*p/3,0],()=>{
    shell(k,i=>i<2?D:W,[[-.126,1.482],[-.103,1.678],[.016,1.754],[.07,1.724],[.193,1.357],[.216,1.08]],{start:-.873,span:1.93,curve:0,seg:19});
    lamp(k,[.004,1.757,1.757],{angle:.09,width:.014,spill:.098,curve:0,span:1.82,seg:17,em:EM.CORE});
    spindle(k,W,[0,.015,.875],[0,.092,1.54],.079,.12);
    shell(k,B,[[-.246,1.128],[-.171,1.385],[-.086,1.519]],{start:-.761,span:1.47,seg:12,curve:0,finish:1});
    for(const m of sides)k.at(null,[0,m*.38,0],()=>spindle(k,S.GLOW,[0,-.235,1.158],[0,-.112,1.534],.014,.01,6,EM.CORE));
   });
  }
 }else{
  pod(k,small?.792:1,small?1.63:1.16,small?D:W,B);
  k.at([0,-.179,small?1.535:1.096],[.22,0,0],()=>facetedEye(k,origin,small?.123:.163));
  for(const m of sides){
   k.at([m*(small?.602:.739),.111,-.086],[-p/2,0,0],()=>{
    shell(k,i=>i<2?D:i===5?W:small?B:C,[[-.78,.021,.012],[-.338,.128,.144],[.212,.16,.177,.008,m*.186],[.706,.135,.15,.077,m*.246],
     [1.138,.086,.085,.174,m*.34],[1.295,.069,.064,.197,m*.345],[small?2.26:1.553,.003,.006,small?.318:.204,m*(small?.376:.359)]],{curve:.28,seg:10});
    spindle(k,S.GLOW,[m*.18,.33,.158],[m*.348,1.24,.257],.029,.009,7,EM.THRUST);
   });
  }
  for(const m of sides)for(const j of small?[0]:sides){
   k.at([m*(small?.694:.986),.038,j*.64],[.051*j,0,-m*.15],()=>{
    const r=small?.314:.433;
    k.scl(r);
    shell(k,i=>i<2?B:small?W:C,[[-.466,.74],[-.322,.945],[.064,1],[.25,.877],[.37,.662],[.357,.337]],{seg:20,curve:.05});
    loop(k,S.GLOW,[0,-.43,0],.691,.069,EM.THRUST);
    spindle(k,D,[0,.147,0],[0,.311,0],.728,.718,14);
    shell(k,W,[[.22,.214],[.327,.306],[.399,.198],[.438,.002]],{curve:0,seg:12});
    for(let j=0;j<7;j++)k.at(null,[0,p*2*j/7,0],()=>spindle(k,B,[0,.338,.203],[.195,.345,.711],.054,.02,6));
    lamp(k,[.212,.872,.872],{width:.027,spill:.147,curve:.05,span:6.22,seg:16,em:EM.THRUST});
   });
  }
 }
 return k.build();
}

export function spider(Bones,lengths){
 const k=new Kit(642),joint=n=>k.bone(Bones.i(n));
 joint('hull');
 shell(k,i=>i<=3?D:C,[[-.809,.191,.274],[-.758,1.012,1.324],[-.537,1.484,1.819],
  [-.287,1.632,2.133],[.04,1.657,2.217],[.221,1.492,1.971],[.508,1.287,1.826],[.789,.821,1.149],
  [.857,.005,.005]],{curve:.259,seg:36});
 shell(k,B,[[-.438,1.357,2.01,.066],[-.28,1.609,2.172,.075],[-.08,1.695,2.224,.079],
  [.07,1.701,2.218,.077],[.154,1.583,2.113,.062]],{start:-1.21,span:2.42,curve:.26,seg:28,finish:1});
 lamp(k,[-.036,1.72,2.247,.083,0,.097],{width:.026,spill:.171,span:2.37,seg:32,curve:.26});
 // Slit on smoked glass, a pupil in a sunken gimbal and two nested
 // rows of cold secondary optics recessed in the lower jaw.
 shell(k,B,[[-.734,.369,.255,1.757],[-.607,.897,.441,1.644],
   [-.471,1.119,.488,1.753],[-.271,1.314,.529,1.757],[-.138,1.218,.478,1.836],
   [-.091,.812,.355,1.892]],{seg:22,curve:.24,finish:1});
 facetedEye(k,[0,-.123,2.367],.312);
 for(const m of sides){
   k.at([m*.435,-.162,2.329],[.062,m*.047,0],()=>facetedEye(k,origin,.119));
   k.at([m*.671,-.181,2.293],[.06,m*.137,0],()=>facetedEye(k,origin,.081));
   // The mandibles point down and towards the axis rather than forming
   // a flat symmetrical bumper. A silver bevel turns into the dark tip.
   k.at([m*.852,-.31,1.606],[p-.579,0,-m*.136],()=>{
    shell(k,i=>i===1?W:i>3?B:C,[[-.194,.251,.242],[.032,.309,.355,-.079],
     [.102,.324,.359,-.117],[.298,.274,.326,-.236,-.094*m],
     [.556,.203,.258,-.29,-.252*m],[.844,.093,.123,-.284,-.421*m],
     [1.129,.014,.011,-.144,-.574*m]],{curve:.236,seg:16});
    shell(k,S.GLOW,[[.109,.326,.371,-.129],[.292,.282,.331,-.24,-.094*m],[.548,.211,.264,-.29,-.249*m],
     [.872,.095,.144,-.262,-.43*m]],{curve:.236,seg:6,start:p-.062,span:.124,em:EM.SENSOR});
   });
   // Slats reveal the buried frame when the cheek panels open.
   for(let j=0;j<7;j++)k.at([1.487*m,-.134,.832-.307*j],[.348,0,0],()=>{
    shell(k,i=>i===1?W:D,[[-.532,.035,.04],[-.176,.246,.088],[.044,.241,.11],[.487,.048,.072]],{seg:9,curve:.19});
   });
 }
 k.at([0,-.579,-.229],[p,0,0],()=>{
   shell(k,i=>i===2?W:i<2?C:B,[[-.191,1.408,1.476],[.092,1.318,1.178],[.222,1.126,1.04],
     [.272,1.041,.954],[.334,.988,.936],[.472,.777,.804],[.51,.414,.487],[.465,.36,.391]],{seg:22});
   loop(k,S.CORE,[0,.47,0],.612,.028,EM.CORE);
   cap(k,S.VENT,[0,.47,0],.43,.082,.43,14);
 });
 joint('plN');
 // Form the stepped bottom return with the brow so the opening armour
 // exposes a rolled edge rather than a sheet with zero thickness.
 shell(k,i=>i===0?B:i===1?T:i===2?C:A,[[.073,1.403,1.843,.237],[.086,1.433,1.911,.237],[.128,1.53,2.091,.194],[.153,1.542,2.096,.186],[.247,1.545,2.086,.16],
  [.506,1.389,2,.047],[.727,1.207,1.71,.08],[.811,1.078,1.327,.07],[.849,.321,.621,.067]],{curve:.238,seg:28});
 for(const m of sides){
  // Paired cooling slots recessed under the outer brow.
  const vent=[[.251,1.555,2.1,.16],[.507,1.398,2.015,.047],[.724,1.218,1.721,.08]];
  shell(k,B,vent,{curve:.238,start:m*.783-.094,span:.188,seg:6});
  for(let i=0;i<3;i++)shell(k,T,vent.map(([y,x,z,d])=>[y,x+.006,z+.006,d]),
   {curve:.238,start:m*.783+(i-1)*.053,span:.012,seg:6});
 }
 joint('plT');
 shell(k,i=>i===2?W:C,[[.574,.819,1.03,-.664],[.737,1.154,1.222,-.703],[.773,1.138,1.225,-.731],[.821,1.079,1.21,-.741],
  [.981,.712,.875,-1.017],[1.021,.349,.344,-1.07],[1.029,.004,.009,-1.082]],{seg:21,curve:.254});
 for(const m of sides){
  joint(m===1?'plL':'plR');
  k.at([m*1.337,.084,-.268],[0,m*.066,-m*.153],()=>{
   shell(k,i=>i<3?C:A,[[-.651,.051,.429],[-.59,.387,1.291],[-.401,.519,1.587],
    [-.212,.574,1.722],[.241,.542,1.691],[.492,.452,1.531],[.627,.307,1.218],[.69,.003,.069]],{curve:.23,seg:26});
   lamp(k,[-.151,.583,1.735],{angle:m*p/2,span:2.22,width:.017,spill:.117,curve:.23,seg:28,em:EM.CORE});
  });
 }
 joint('abdomen');
 k.at([0,.045,-.375],[.113,0,0],()=>{
  k.scl(1.376,1.605,1.54);pod(k,1,1.13);
  cap(k,B,[0,.45,-.091],.706,.287,.927,24);
  lamp(k,[.13,1.025,1.145],{angle:p,width:.021,spill:.123,curve:.22,span:2.97,em:EM.CORE});
 });
 // A low, single scan head instead of two upstanding cylinders.
 joint('turret');
 shell(k,i=>i===1?W:i<3?D:C,[[-.491,.714,.861],[-.356,.857,.886],[-.316,.864,.899],[-.192,.874,.991],[.169,.924,.916],[.291,.734,.712],[.375,.471,.532],[.403,.019,.021]],{curve:.22,seg:28});
 k.at([0,.055,.041],[p/2,0,0],()=>{
  shell(k,i=>i<1?D:i===4?W:A,[[-.761,.494,.172],[-.246,.842,.252],[.26,.873,.308],
   [.835,.784,.264],[1.356,.707,.206],[1.461,.658,.197],[1.694,.561,.137],[1.892,.516,.119],[2.071,.51,.082]],{curve:.267,seg:22});
  shell(k,B,[[1.251,.602,.195],[1.65,.582,.168,-.011],[2.143,.526,.156,-.01],[2.184,.491,.124,-.014],[2.228,.313,.081,-.014],[2.245,.002,.005]],{curve:.274,seg:20,finish:1});
  lamp(k,[1.694,.59,.184],{width:.012,spill:.067,curve:.263,seg:18,span:6.245,em:EM.WEAPON});
 });
 for (const m of sides){
  facetedEye(k,[m*.331,.074,2.245],.078,S.GLOW,EM.WEAPON);
  k.at([m*.592,.03,.453],[-p/2,0,-m*.028],()=>{
   shell(k,i=>i<2?B:i===2?W:C,[[-.513,.079,.058,.046],[-.083,.23,.206,.03],
   [.344,.201,.241,.065,m*.214],[.399,.202,.244,.069,m*.223],[.879,.167,.208,.161,m*.301],
   [1.357,.11,.157,.331,m*.445],[2.101,.006,.021,.761,m*.497]],{seg:12,curve:.26});
   spindle(k,S.GLOW,[m*.32,.541,.095],[m*.523,1.333,.332],.021,.012,7,EM.SENSOR);
  });
  }
 joint('abdomen');
 for(const m of sides){
  k.at([m*.727,.519,-.191],[-p/2,0,-m*.162],()=>{
   shell(k,i=>i===2?W:B,[[-.652,.092,.205,.086],[-.242,.272,.36,.143],[.791,.216,.303,.44,m*.177],
    [.825,.211,.295,.466,m*.18],[1.7,.142,.242,.701,m*.284],[2.601,.013,.04,1.37,m*.45]],{seg:12});
  });
 }
 for(let i=0;i<6;i++)walkerLimb(k,Bones,i,lengths);
 return k.build();
}

function vane(k,L,w,m,idx,short=false){
 // The trailing edge recedes both outboard and down as each feather opens.
 k.at(null,[-p/2,0,0],()=>{
  k.scl(w,L,short?1.165:1);
  const rows=[[-.069,.313,.059],[.023,.533,.092],[.183,.57,.087,.027,m*.036],
   [.366,.537,.069,.021,m*.114],[.585,.463,.057,.004,m*.204],[.81,.309,.044,-.022,m*.349],
   [.954,.129,.032,-.071,m*.509],[1,.008,.008,-.092,m*.574]];
  shell(k,i=>i===6?W:short?B:idx%3===0?C:A,rows,{seg:short?9:12,curve:.142});
  if(short){
   const inner=rows.slice(1,7).map(([y,x,r,z=0,c=0])=>[y,x+.014,r+.009,z,c]);
   shell(k,idx===0?S.GLOW:W,inner,{seg:6,start:p-.11,span:.22,curve:.142,em:EM.SENSOR});
   return;
  }
  const stripe=rows.slice(1,7).map(([y,x,r,z=0,c=0])=>[y,x*1.022,r+.007,z,c]);
  shell(k,idx===0?S.GLOW:T,stripe,{seg:6,curve:.14,start:m>=0?.743:-.853,span:.11,em:EM.WEAPON});
 });
}
export function firebird(Bones,F,lengths,tails){
 const k=new Kit(643),joint=n=>k.bone(Bones.i(n));
 joint('body');
 k.at(origin,[p/2,0,0],()=>{
  shell(k,i=>i<3?D:i<6?A:C,[[-2.31,.019,.035],[-2.137,.422,.368],[-1.713,.701,.512],
   [-1.09,.887,.668],[-.298,.974,.731],[.41,.957,.696],[1.067,.817,.587],
   [1.565,.593,.471],[1.83,.348,.329],[1.982,.012,.008]],{seg:28,curve:.152});
  shell(k,B,[[-1.734,.31,.213,-.378],[-.61,.548,.332,-.527],[.258,.53,.327,-.504],
    [1.212,.326,.194,-.416],[1.66,.006,.005,-.225]],{seg:20,finish:1});
  lamp(k,[.117,.979,.727],{angle:0,span:3.35,width:.022,spill:.16,em:EM.CORE});
 });
 chest(k);
 corvidFace(k,Bones);
 joint('halo');solarArray(k);
 for(let j=0;j<5;j++){joint('tail'+j);vane(k,tails[j]*1.146,.552,Math.sign(j-2),j);}
 for(const m of sides){
  const sd=m>0?'L':'R';
  joint('noz'+sd);
  k.at(origin,[-p/2,0,0],()=>{
   shell(k,i=>i<2?C:B,[[0,.355],[.16,.417],[.451,.338],[.676,.246],[.733,.183]],{curve:0,seg:20});
   loop(k,S.GLOW2,[0,.708,0],.192,.042,EM.THRUST);
   cap(k,S.GLOW2,[0,.646,0],.182,.083,.172,12,EM.THRUST);
  });
  for(const {seg,x,L,w} of F){
   const len=lengths[seg-1];
   joint('w'+seg+sd);wingJoint(k,len,m,seg);
   joint('covert'+seg+sd);
   const count=seg===3?2:3;
   for(let j=0;j<count;j++){
    k.at([m*(.09+len*(j+.09)/count),-.09,.016],[0,-m*(.073+.07*seg+.041*j),0],()=>{
     vane(k,1.208+.288*seg,.781-.073*seg,m,j,true);
    });
   }
   x.forEach((_,j)=>{joint('f'+sd+seg+'_'+j);vane(k,L[j]*(seg===3?1.219:1.137),w*1.07,m,j);});
  }
 }
 for(const label of ['A','B','C']){
  for(const [name,h] of [['th',lengths[3]],['sh',lengths[4]]]){
   joint(name+label);hinge(k,origin,.219,label==='A'?1:-1);
   spindle(k,D,origin,[0,-h,0],.119,.118);
   shell(k,i=>i===1?W:C,[[-h+.109,.127,.128],[-h+.17,.161,.166],[-h+.206,.16,.185],
    [-h*.53,.19,.229,.032],[-h*.274,.209,.252,.041],[-.152,.153,.16]],{seg:14});
  }
  joint('ft'+label);claw(k);
  joint('cl'+label);fingers(k);
 }
 return k.build();
}
