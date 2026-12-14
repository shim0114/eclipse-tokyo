// The flying machines are each one rigidly skinned mesh. Local +Z is the
// attack axis. The pivots below are also used to place the hinge fairings.
import { Kit } from './mech_geo.js';
import { S, EM, makeMechSet, mechMesh, MechInst } from './mech_mat.js';
import { shell, lamp, spindle } from './shell.js';
const pi=Math.PI, sides=[-1,1], V=(...p)=>new THREE.Vector3(...p);
const A=S.ARMOR,E=S.ARMOR2,P=S.ARMOR3,T=S.STEEL,C=S.GUN,U=S.FRAME,R=S.GLOW,X=S.GLOW2,J=S.CORE,G=S.GOLD;
const alloy=(c,r=.26,m=.74)=>({c,r,m,cls:'METAL',p1:0});
const light=(c)=>({c:[.025,.023,.039],r:.14,cls:'GLOW',e:c});
function materials(type){
 const bee=type==='bit', ward=type==='toro';
 const glow=bee?[1.,.087,.018]:ward?[.042,.93,.85]:[.03,.58,1.];
 const palette={
   ARMOR:alloy(bee?[.048,.038,.032]:ward?[.035,.083,.084]:[.05,.061,.086],.183),
   ARMOR2:alloy(bee?[.278,.19,.117]:ward?[.063,.201,.197]:[.158,.20,.261],.267,.65),
   ARMOR3:bee?alloy([.785,.272,.047],.261,.59):{c:ward?[.739,.668,.557]:[.368,.443,.52],r:.239,cls:'PAINT'},
   GLOW:light(glow.map(x=>x*1.79)),
   GLOW2:light(bee?[1.72,.496,.071]:ward?[.687,1.31,1.7]:[.14,.26,1.48]),
   CORE:{c:[.012,.016,.032],r:.122,cls:'CORE',e:glow},
 };
 const set=makeMechSet({palette,glow,detail:bee?4:2.85});
 // Shade the enclosed optics in the opaque pass: two layers at different
 // depths under a curved polariser. The glass moves with the scanned target.
 set.main.fragmentShader=set.main.fragmentShader.replace('  col=mix(col,tube,edgeLight);',`
  col=mix(col,tube,edgeLight);
  if(vF.z>118.5){
    // Sit a hot line just under the rim of each slotted light guide.
    float groove=abs(fract(vF.x*(vF.z-110.))-.5);
    float lightFalloff=exp(-7.*groove);
    col=underGlass*.52+emis*(.19+.51*lightFalloff)+vCB.rgb*hard*.33;
  }else if(vF.w>106.5){
    vec2 uv=vF.xy;
    float v=uv.y-.5;
    float fresnel=pow(1.-nv,2.);
    float front=sin(uv.x*6.2831853);
    vec2 uvG=vec2(front,v*2.)+.109*rc.xy;
    float charge=clamp(vM.z*.52+.74*uCharge,0.,1.7);
    float phase=uTime*2.36+vM.y*5.;
    vec3 crystal=mirror*(.346+.66*fresnel)+underGlass*.187;
    if(vF.w<107.5){
      // The lantern has a suspended plasma ribbon under a glass bell.
      float flow=uv.x*18.84956+phase;
      float curl=.11*sin(flow+v*5.)+.032*sin(3.*flow-v*12.);
      float q=abs(v+.031*rc.y+curl);
      float a=sin(uv.x*37.69911-v*13.-phase*.71+rc.x*.29);
      float inner=exp(-9.*q)+.264*exp(-13.*abs(v-.166*a));
      float filament=exp(-62.*q)+.46*exp(-53.*abs(v-.166*a));
      crystal+=vCB.rgb*(.138+.65*inner+.23*exp(-9.*abs(v)))*charge;
      crystal+=vec3(.77,.94,1.)*filament*charge+.15*fresnel*vec3(.1,.65,.84);
    }else{
      // A narrow crescent lens for the interceptor, a paired focus for the bee.
      bool splitLens=vF.w<108.5;
      float h=splitLens?.32*abs(front)-.13:.208*abs(front)-.075;
      float delta=abs(v-h-.029*rc.y);
      float eye=splitLens?abs(uvG.x)-.53:uvG.x-.58*sin(phase);
      float gap=splitLens?smoothstep(.05,.32,abs(front)):1.;
      float iris=exp(-9.*delta-4.*abs(eye));
      float blade=aaBand(delta,splitLens?.056:.026);
      crystal+=vCB.rgb*(.037+.88*iris+.51*blade+.31*exp(-12.*delta))*gap*(.53+charge);
      crystal+=vec3(.94,.98,1.)*blade*gap*iris*.84;
    }
    col=crystal+hard*vec3(.28,.32,.43)+vec3(.15,.19,.27)*edge;
  }
 `);
 return set;
}
// Stations are [distance, lateral offset, elevation, half-chord, half-thickness].
// In an outboard span, lateral means fore/aft. Reversing sides also reverses
// winding so all left and right plates retain a continuous polished edge.
const crest=[[0,1],[.73,.68],[.965,.32],[1,.03],[.89,-.34],[.2,-.81],[0,-.87],[-.76,-.58],[-1,-.16],[-.975,.24],[-.72,.71]];
const foil=[[.035,1],[.846,.416],[1,-.036],[.883,-.228],[.19,-.523],[-.83,-.482],[-1,-.207],[-.952,.115],[-.454,.637]];
function sweep(k,axis,rows,skin=A,profile=crest,em=EM.SENSOR){
 const m=profile.length,n=rows.length-1;
 const grid=rows.map(([a,b,c,r,h])=>profile.map(([u,v])=>{
  const x=b+r*u,y=c+h*v;
  return (axis===0?V(x,y,a):axis===2?V(x,a,y):V(axis*a,y,x)).applyMatrix4(k.m);
 }));
 const reverse=axis===0||axis===-1;
 const seed=k.r(),norm=V(),side=V();
 const normalMap=grid.map(row=>row.map(()=>V()));
 const sum=V();
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  const next=(j+1)%m;
  const a=grid[i][j],b=grid[i][next],c=grid[i+1][next],d=grid[i+1][j];
  norm.subVectors(c,a).cross(side.subVectors(d,b)).normalize();
  if(reverse)norm.negate();
  for(const ii of [i,i+1])for(const jj of [j,next])normalMap[ii][jj].add(norm);
 }
 for(const row of normalMap)for(const v of row)v.normalize();
 const put=(p,slot,i,j)=>{
  const facing=normalMap[i][j%m];
  const soft=(slot===U||slot===T)?.47:.802;
  sum.copy(norm).lerp(facing,soft).normalize();
  k.pos.push(p.x,p.y,p.z);k.nrm.push(sum.x,sum.y,sum.z);
  k.am.push(slot,seed,em,1);k.af.push(j/m,i/n,slot===R||slot===X?110+m:100,slot===C?101:100);k.bi.push(k._bone);
 };
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  const next=(j+1)%m;
  const a=grid[i][j],b=grid[i][next],c=grid[i+1][next],d=grid[i+1][j];
  norm.subVectors(c,a).cross(side.subVectors(d,b)).normalize();
  if(reverse)norm.negate();
  const slot=typeof skin==='function'?skin(i,j):skin;
  put(a,slot,i,j);
  if(reverse){put(c,slot,i+1,j+1);put(b,slot,i,j+1);put(c,slot,i+1,j+1);put(a,slot,i,j);put(d,slot,i+1,j);}
  else {put(b,slot,i,j+1);put(c,slot,i+1,j+1);put(c,slot,i+1,j+1);put(d,slot,i+1,j);put(a,slot,i,j);}
 }
 // Seat each profiled plate on a dark flush back. At maximum deflection
 // even the underside of the moving flight surfaces can enter the shot.
 for(const i of [0,n]){
   const ring=grid[i],flip=(i===0)!==reverse;
   for(let j=1;j<m-1;j++){
     const a=ring[0],b=ring[j+(flip?1:0)],c=ring[j+(flip?0:1)];
     norm.subVectors(b,a).cross(side.subVectors(c,a)).normalize();
     for(const p of [a,b,c]){
       k.pos.push(p.x,p.y,p.z);k.nrm.push(norm.x,norm.y,norm.z);
       k.am.push(U,seed,em,1);k.af.push(.5,.5,0,100);k.bi.push(k._bone);
     }
   }
 }
}
// Elevation, radius; profiles wind from the underside to the crown.
// The inner race turns on its own bearing beneath the nacelle.
const spindleZ=(k,center,fn)=>k.at(center,[pi/2,0,0],fn);
const dronePin=(m)=>[.437*m,.038,-.083];
function nacelle(k,m,side){
 k.bone(1+side);
 shell(k,i=>[A,U,T,E,A,E,P,T,C,U,C,R,C,T,E,U][i],[
  [-.094,.163],[-.096,.19],[-.081,.212],[-.071,.226],[-.035,.251],[-.022,.252],
  [.033,.24],[.083,.214],[.103,.17],[.097,.151],[.067,.134],[.039,.127],
  [.027,.127],[-.018,.122],[-.064,.134],[-.081,.147],[-.094,.163]
 ],{curve:0,seg:28,em:EM.THRUST});
 // Split wrap over the outer shoulder. The rear sweep leaves the duct open.
 shell(k,i=>[A,E,A,T][i],[[-.049,.248],[-.031,.259],[.021,.253],[.044,.243],[.049,.233]],
  {start:m*1.86-1.097,span:2.194,curve:0,seg:12});
 for(let j=0;j<3;j++)shell(k,j===0?R:T,[[.009,.257],[.022,.254]],{start:m*(1.19+j*.136)-.039,span:.078,curve:0,seg:6});
 sweep(k,m,[[.155,-.069,.026,.043,.025],[.202,-.133,.029,.11,.052],[.245,-.199,.031,.117,.045],[.284,-.294,.044,.104,.049],[.321,-.494,.188,.081,.028],[.326,-.552,.255,.005,.002]],
   (i,j)=>j===1&&i!==3?T:j===2&&i===3?R:j>3&&j<7?C:A,foil);
 sweep(k,m,[[.054,-.162,.048,.021,.009],[.098,-.219,.029,.063,.028],[.124,-.293,.025,.06,.016],[.176,-.481,.017,.003,.004]],
   (i,j)=>j===1?E:j===2?T:A,foil);
 // The lip curves around the intake, its forward prong above the throat.
 sweep(k,0,[[-.208,.188*m,-.034,.013,.023],[-.081,.24*m,-.012,.035,.081],
   [.055,.229*m,-.013,.061,.076],[.173,.167*m,-.031,.074,.055],[.288,.06*m,-.084,.039,.029],[.378,-.017*m,-.142,.003,.003]],
   (i,j)=>j===2||j===8?T:j===1||j===9?E:j===0&&i===3?R:A);
 sweep(k,0,[[.058,-.124*m,.017,.011,.022],[.128,-.134*m,.006,.074,.073],[.198,-.069*m,-.031,.067,.079],
   [.281,.004*m,-.083,.023,.052],[.382,-.02*m,-.142,.002,.002]],
   (i,j)=>j===1||j===9?T:j===2||j===8?E:A);
 shell(k,i=>i===0?U:R,[[-.028,.258],[-.014,.256],[-.006,.256]],
  {start:-.93,span:1.86,curve:0,seg:18});
 k.bone(3+side);
 shell(k,i=>i===2?T:i===4?E:C,[[-.04,.003],[-.024,.046],[.016,.047],[.025,.041],[.037,.029],[.047,.004]],{seg:12,curve:0});
 for(let i=0;i<9;i++)k.at(null,[0,i*2*pi/9,0],()=>{
   k.slot(i%3===1?T:E).hull([[-.014,-.01,.035],[.013,.009,.035],[-.029,-.019,.115],[.035,.008,.113],[.006,-.014,.043]]);
 });
 k.bone(0);
}

function interceptor(k){
 // Low, broad front; the black lens carries the focus along the leading edge.
 shell(k,i=>[C,A,E,T,A,A,E,E,T,A][i],[
   [-.147,.053,.178,-.022],[-.132,.147,.278,-.019],[-.102,.215,.328,-.037],
   [-.084,.25,.341,-.033],[-.069,.259,.341,-.029],[-.019,.273,.372,-.03],
   [.064,.259,.343,-.031],[.118,.222,.312,-.044],[.159,.154,.233,-.055],[.174,.107,.201,-.088],[.17,.006,.01,-.085]
 ],{seg:26,curve:.07});
 shell(k,J,[[-.061,.248,.329,.0,0,.036],[-.052,.26,.346,.009,0,.037],[-.02,.263,.356,.016,0,.037],
  [.015,.264,.357,.015,0,.037],[.045,.257,.35,.01,0,.036],[.063,.241,.337,-.005,0,.033]],
  {seg:36,curve:.07,finish:9});
 // The lower optic slides out below the hood while charging.
 k.bone(5);
 spindleZ(k,[0,0,0],()=>{
   shell(k,i=>[C,E,A,T,U,R,C,J,J][i],[[-.184,.011],[-.148,.075],[-.038,.086],[-.025,.08],[-.014,.071],[.002,.06],[.002,.049],[-.021,.042],[-.016,.028],[-.007,.00003]],{curve:0,seg:16,em:EM.WEAPON});
 });
 k.bone(0);
 sweep(k,0,[[-.594,0,.078,.011,.012],[-.441,0,.096,.085,.056],[-.193,0,.139,.137,.066],[.011,0,.154,.159,.049],[.153,0,.139,.113,.063],[.273,0,.089,.088,.036],[.351,0,.026,.002,.004]],
  (i,j)=>j===1||j===9?E:j===0||j===10?C:A);
 for(let side=0;side<2;side++){
   const m=sides[side];
   sweep(k,0,[[-.317,m*.157,.046,.016,.021],[-.214,m*.172,.088,.038,.083],[-.063,m*.186,.112,.047,.073],
     [.115,m*.179,.112,.052,.057],[.233,m*.137,.093,.054,.042],[.333,m*.05,.026,.005,.004]],
     (i,j)=>j===2||j===8?T:j===1||j===9?E:j===4||j===6?C:P);
   sweep(k,0,[[-.131,m*.17,-.057,.023,.025],[.044,m*.211,-.061,.065,.07],[.177,m*.193,-.076,.063,.079],
     [.258,m*.156,-.093,.052,.059],[.327,m*.115,-.097,.031,.025],[.377,m*.066,-.086,.002,.005]],
     (i,j)=>j===2||j===8?E:j===4||j===6?C:P);
   sweep(k,m,[[.111,.034,.024,.167,.115],[.166,.071,.032,.192,.093],[.275,.065,.06,.138,.063],[.355,.056,.042,.064,.033]],
     (i,j)=>j===2?T:j>3&&j<7?U:A,foil);
   spindle(k,C,[m*.166,.018,-.114],[m*.254,.038,-.083],.082,.074,14);
   for(let j=0;j<4;j++)k.at([m*.137,.146-j*.005,-.114-.034*j],[.11,0,-m*.21],()=>{
     k.slot(j===0?E:C).box([0,0,0],[.041,.012,.009],{ch:.003});
   });
   nacelle(k,m,side);
 }
}
const wingPin=(m,front)=>[m*(front?.101:.089),front?.058:.03,front?.016:-.068];
const jawPin=(m)=>[.087*m,-.021,.132];
function veinedWing(k,m,front){
 // A hollow spar and a second, polished return. A slit of sky separates
 // them, with a tiny web at the joint and at the tip.
 const foilCoat=(i,j)=>j===2||j===6?T:j===1||j===7?P:j===4?U:A;
 if(front){
   sweep(k,m,[[-.031,0,.006,.021,.017],[.036,.023,.02,.052,.038],[.114,.012,.056,.061,.026],
    [.186,-.023,.069,.039,.019],[.267,-.081,.077,.026,.016],[.378,-.192,.096,.027,.011],
    [.419,-.257,.113,.019,.006],[.448,-.348,.129,.001,.001]],foilCoat,foil);
   sweep(k,m,[[.05,-.009,.016,.012,.012],[.09,-.037,.024,.021,.016],[.232,-.149,.051,.027,.014],
    [.342,-.237,.069,.027,.015],[.401,-.289,.091,.023,.007],[.443,-.343,.123,.002,.003]],
    (i,j)=>j===1||j===7?E:j===8&&i===2?X:C,foil,EM.CORE);
   for(const d of [.117,.148,.179]){
    const dz=-.037-(d-.117)*.609;
    spindle(k,U,[m*d,.058,dz+.038],[m*(d+.028),.037,dz-.039],.004,.003,5);
   }
   sweep(k,m,[[.036,.008,.053,.004,.006],[.138,.009,.081,.016,.005],[.232,-.054,.093,.008,.004],[.345,-.144,.105,.001,.001]],X,foil,EM.CORE);
 }else{
   sweep(k,m,[[.001,.0,.008,.023,.019],[.088,-.027,.002,.049,.028],[.137,-.079,-.021,.061,.021],
    [.189,-.165,-.027,.064,.018],[.231,-.266,-.021,.045,.009],[.259,-.401,-.017,.003,.003]],
    (i,j)=>j===2?P:j===8&&i>0&&i<4?R:j===1?E:A,foil,EM.CORE);
 }
}
function wasp(k){
 // Muscular thorax, dark heart and a luminous, insulated amber mantle.
 shell(k,i=>[C,U,T,C,U,E,P,A,A][i],[[-.113,.003,.024,.01],[-.093,.059,.124,.013],[-.054,.093,.149,.017],
  [-.041,.111,.151,.011],[-.009,.111,.167,.022],[.027,.128,.17,.024],[.07,.117,.149,.024],[.112,.085,.108,.016],
  [.126,.047,.092,.004],[.129,.001,.017,.004]],{seg:18});
 k.at([0,-.013,.161],[.39,0,0],()=>{
  shell(k,J,[[-.081,.011,.044],[-.065,.075,.09],[-.036,.099,.105],[.003,.111,.114],[.042,.093,.104],[.062,.08,.085],[.076,.021,.068]],{seg:24,em:EM.CORE,finish:8});
 });
 sweep(k,0,[[-.148,0,.126,.004,.002],[-.06,0,.112,.071,.04],[.05,0,.107,.09,.042],[.162,0,.072,.081,.031],[.229,0,.016,.031,.027],[.241,0,-.029,.004,.001]],
  (i,j)=>j===9||j===1?P:j===8||j===2?T:A);
 sweep(k,0,[[.098,0,-.067,.017,.019],[.15,0,-.096,.039,.036],[.211,0,-.112,.019,.025],[.391,0,-.168,.002,.002]],
  (i,j)=>j===0||j===10?R:j===1||j===9?T:C,crest,EM.CORE);
 for(let i=0;i<2;i++){
  const m=sides[i];
  // Horn ridges bolt down into the crown; dark seam along the edges.
  sweep(k,0,[[-.064,.111*m,.211,.001,.001],[.014,.099*m,.177,.012,.015],[.09,.074*m,.12,.021,.025],
   [.164,.063*m,.066,.024,.016],[.226,.058*m,.027,.002,.002]],(i,j)=>j===2||j===8?P:i===1&&j===0?X:C);
  for(let n=0;n<2;n++){
   const p=wingPin(m,!n);
   spindle(k,C,[0,p[1],p[2]],[p[0]*1.33,p[1],p[2]],.051,.043,10);
   k.bone(1+n*2+i);
   veinedWing(k,m,!n);
   k.bone(0);
  }
  // Two folded, plated stems tucked below each shoulder.
  for(let j=0;j<2;j++){
    const x=m*(.119+j*.023),z=-.021-.076*j;
    sweep(k,0,[[z-.113,x*.96,-.106,.003,.003],[z-.043,x*1.09,-.134,.014,.021],
      [z+.038,x,-.109,.014,.017],[z+.054,x*.807,-.068,.016,.021],[z+.066,x*.61,-.022,.022,.017]],
      (i,j)=>j===3||j===7?T:j===0||j===10?U:i===2?P:A);
  }
  k.bone(6+i);
  sweep(k,0,[[-.086,.014*m,.022,.006,.007],[-.022,.019*m,.008,.029,.044],
    [.016,.027*m,.0,.033,.052],[.088,.036*m,-.04,.018,.033],[.127,.023*m,-.075,.021,.019],[.181,-.015*m,-.128,.002,.001]],
   (i,j)=>j===5||j===6?T:j===1||j===9?E:j===0&&i===2?P:A);
  k.bone(0);
 }
 // Pivot the banded tail as a unit so the metallic bands never detach.
 k.bone(5);
 spindleZ(k,[0,0,0],()=>{
  shell(k,i=>[C,P,E,A,R,C,P,A,A,R,C,E,T,C][i],[
    [-.417,.001],[-.353,.038],[-.315,.06],[-.301,.066],[-.248,.088],[-.24,.089],[-.224,.085],
    [-.192,.098],[-.183,.101],[-.132,.095],[-.121,.095],[-.113,.088],[-.075,.086],[-.061,.062],[.049,.031]
  ],{curve:0,seg:14,em:EM.CORE});
 });
}
// A small shrine lantern suspended in a gimbal. The long white vanes
// protect the sides without closing off the view of the warning light.
function ward(k){
 shell(k,J,[
  [-.213,.09],[-.154,.158],[-.091,.208],[.031,.253],[.137,.266],
  [.203,.254],[.267,.228],[.32,.199],[.363,.151],[.382,.055]
 ],{seg:27,curve:0,em:EM.CORE,finish:7});
 // Rising cone with a floating gold eave over the glass.
 shell(k,i=>[C,G,A,T,E,P,P,A,G,C,G,E,G][i],[
  [.254,.117],[.279,.24],[.294,.26],[.317,.284],
  [.337,.352],[.349,.364],[.387,.303],[.434,.221],
  [.457,.186],[.469,.179],[.487,.153],[.508,.15],[.547,.087],[.693,.008]
 ],{seg:24,curve:.056});
 for(let n=0;n<6;n++)k.at(null,[0,n*pi/3,0],()=>{
  sweep(k,2,[[.331,0,.361,.004,.006],[.373,0,.334,.04,.025],[.453,0,.189,.04,.021],
    [.501,0,.161,.038,.028],[.58,0,.079,.018,.017],[.61,0,.04,.009,.008]],
   (i,j)=>j===0||j===10?G:j===1||j===9?E:A);
 });
 lamp(k,[.308,.283,.283],{span:2*pi,seg:28,width:.006,spill:.016,em:EM.CORE,curve:.056});
 shell(k,i=>[G,A,E,T,A,G,C,P,G][i],[
  [-.821,.002],[-.657,.046],[-.526,.07],[-.495,.091],[-.426,.129],
  [-.341,.174],[-.329,.171],[-.264,.184],[-.172,.236],[-.138,.212]
 ],{seg:24,curve:.056});
 lamp(k,[-.142,.228,.228],{span:2*pi,seg:28,width:.006,spill:.02,em:EM.WEAPON,curve:.056});
 for(let j=0;j<6;j++)k.at(null,[0,(j+.5)*pi/3,0],()=>{
  sweep(k,2,[[-.401,0,.132,.019,.016],[-.253,0,.21,.043,.055],[-.162,0,.243,.069,.032],
   [-.043,0,.256,.039,.019],[.111,0,.271,.011,.012],[.283,0,.248,.039,.02],[.322,0,.262,.058,.021]],
   (i,j)=>j===0||j===10?G:j===2||j===8?E:A);
 });
 // Pin the rear aureole to the frame. Gaps separate it from the finials.
 spindleZ(k,[0,.069,-.172],()=>{
  const band=(r,slot,start,span,h=.009,w=.011,seg=22)=>shell(k,slot,[[-h,r-w],[-h,r+w],[h,r+w],[h,r-w],[-h,r-w]],{curve:0,start,span,seg,em:EM.WEAPON});
  for(let n=0;n<2;n++){
   const a=.077+n*pi;
   band(.512,G,a+.35,pi-.854,.014,.011);
   band(.484,R,a+.51,pi-1.174,.006,.005);
   for(let j=0;j<2;j++){
    const t=a+.35+j*(pi-.854),x=.512*Math.sin(t),z=.512*Math.cos(t);
    spindle(k,E,[x,.0,z],[x*.46,.011,z*.62],.021,.027,8);
    spindle(k,G,[x,-.026,z],[x,.026,z],.026,.026,10);
   }
   for(let i=0;i<5;i++)band(.501,i===2?X:T,a+.613+.422*i,.027,.02,.031,6);
  }
 });
 // The rotating panels ride on the outer face of the flywheel.
 for(let side=0;side<2;side++){
  k.bone(2+side);
  sweep(k,2,[[-.746,.109,.325,.002,.003],[-.571,.086,.425,.041,.042],[-.353,.027,.549,.097,.059],[-.192,-.012,.607,.131,.057],
   [-.033,-.056,.647,.146,.069],[.087,-.097,.63,.127,.062],[.156,-.127,.583,.081,.049],[.258,-.17,.486,.003,.003]],
   (i,j)=>i===3||i===4?j===0||j===10?E:j===2||j===8?G:A:j===2||j===8?G:j===1||j===9?A:P);
  sweep(k,2,[[-.279,.01,.623,.003,.003],[-.109,-.028,.686,.042,.023],[-.028,-.059,.711,.059,.038],
   [.035,-.08,.71,.043,.024],[.126,-.121,.656,.002,.003]],(i,j)=>j===0||j===10?R:j===1||j===9?G:U,crest,EM.WEAPON);
  sweep(k,2,[[-.556,-.023,.46,.002,.003],[-.381,-.086,.577,.022,.025],[-.186,-.136,.609,.035,.039],[-.095,-.159,.605,.004,.004]],
   (i,j)=>j===0?G:j===10?T:A);
  k.bone(0);
 }
 // An equatorial, counterweighted flywheel orbits with the two vanes.
 k.bone(1);
 shell(k,i=>[U,G,A,G,C][i],[
   [-.026,.569],[-.015,.61],[.001,.617],[.019,.611],[.025,.577],[-.026,.569]
 ],{seg:40,curve:0});
 lamp(k,[.001,.62,.62],{span:2*pi,seg:40,width:.004,spill:.014,em:EM.CORE,curve:0});
 for(let j=0;j<4;j++)k.at(null,[0,pi/4+j*pi/2,0],()=>{
   shell(k,i=>[G,A,E,T,C][i],[[-.045,.591],[-.028,.625],[.033,.638],[.044,.606],[.034,.581],[-.045,.591]],
    {seg:6,curve:0,start:-.073,span:.146});
 });
 k.bone(0);
}
const cache={};
export function airframe(type){
 if(!cache[type]){
  const k=new Kit(194);
  if(type==='bit')wasp(k);else if(type==='toro')ward(k);else interceptor(k);
  cache[type]={geo:k.build(),set:materials(type)};
 }
 return cache[type];
}
function rigDrone(joint,body){
 const pairs=sides.map(m=>joint(body,dronePin(m)));
 const rotors=pairs.map(p=>joint(p)),focus=joint(body,[0,-.092,.31]);
 return (t,phase,charge,bank)=>{
  for(let i=0;i<2;i++){
   const m=sides[i];
   pairs[i].rotation.set(.068+.09*charge+.044*Math.cos(t*2.3+phase),m*.064,
    m*(.221+.274*charge+.041*Math.sin(t*2.82+phase))-.49*bank);
   rotors[i].rotation.y=m*(t*6.21+phase);
  }
  focus.position.z=.318+charge*.079;
  focus.position.y=-.097-charge*.046;
 };
}
function rigBee(joint,body){
 const fore=sides.map(m=>joint(body,wingPin(m,true)));
 const hind=sides.map(m=>joint(body,wingPin(m,false)));
 const tail=joint(body,[0,.018,-.097]),jaws=sides.map(m=>joint(body,jawPin(m)));
 return (t,phase,q)=>{
  const fold=q*q*(3-2*q),beat=t*23.8+phase;
  // During the power stroke the hind pair trails the fore pair. Both
  // sweep back against the tail when the body rolls into its dive.
  for(let i=0;i<2;i++){
   const m=sides[i];
   fore[i].rotation.set(-.115*(1-fold),m*(.031+fold*.648),
    m*(.196+.206*Math.sin(beat)*(1-fold)-fold*.089));
   hind[i].rotation.set(.036,m*(.041+.316*fold),
    m*(-.231+.159*Math.sin(beat-.94)*(1-fold)+fold*.155));
   jaws[i].rotation.y=m*(.068+.042*Math.sin(t*3.8+phase)-fold*.316);
  }
  tail.rotation.x=.3+.106*Math.cos(t*4.6+phase)-.44*fold;
 };
}
function rigWard(joint,body){
 const rim=joint(body,[0,.098,0]);
 const leaves=sides.map(m=>joint(rim));
 return (t,phase,open)=>{
  for(let i=0;i<2;i++){
   leaves[i].rotation.set(-.028-.073*open+.032*Math.sin(t*3.15+phase),sides[i]*pi/2,0,'YXZ');
  }
 };
}
export function launchAirframe(type){
 const data=airframe(type),group=new THREE.Group(),bones=[],inst=new MechInst();
 const joint=(parent,position)=>{
  const b=new THREE.Bone();
  parent.add(b);if(position)b.position.fromArray(position);
  bones.push(b);return b;
 };
 const body=joint(group),warded=type==='toro';
 const pose=(warded?rigWard:type==='bit'?rigBee:rigDrone)(joint,body);
 const phase=group.id*2.357;
 // The actors advance this clock. Hit-stop and slow motion affect the
 // hardware as well as the root, and a reflection never advances it twice.
 let clock=0,extension=0;
 function articulate(dt,q){
  clock+=dt;
  if(type==='drone'){
   extension+=(q-extension)*(1-Math.exp(-dt*(q>extension?32:13)));
   q=extension;
  }
  pose(clock,phase,q,group.rotation.z);
 }
 articulate(0,0);
 const mesh=inst.attach(mechMesh(data.geo,data.set,bones));group.add(mesh);
 const model={group,mesh,inst,bone:body,body,ring:warded?bones[1]:null,articulate,
  update(dt){articulate(dt,0);} // turntable preview
 };
 if(type==='drone'){
  // Markers live on the actual gimbals, not the craft centre.
  const port=(b,y,z)=>{
   const anchor=new THREE.Object3D();b.add(anchor);anchor.position.set(0,y,z);
   return anchor;
  };
  model.fans=[port(bones[1],-.104,0),port(bones[2],-.104,0)];
  model.optic=port(bones[5],0,.013);
 }
 return model;
}
