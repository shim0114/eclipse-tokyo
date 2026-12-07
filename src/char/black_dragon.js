// Nagi's final body: a long-necked, four-legged black dragon. This owns only its
// own articulated rig and materials; no heroine, Mikage or shared shader state
// is changed. Root transforms belong to the combat controller (+Z forward).
import {makeToonSet,applyToonSet} from './toon.js';
import {DragonBatch,dragonGeometry,dv,dc,ds} from './dragon_geometry.js';

const SURFACE=`uniform float uDragonTime,uDragonHeat;
float dragonGrain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
Surf surface(vec3 p,vec3 N){
 Surf s;s.skin=0.;s.spec=.17;s.gloss=26.;s.rim=.48;s.shadow=0.;s.emis=vec3(0.);gSelf=0.;
 float slot=vData.x;vec2 st=vec2(vData.y*31.,vData.z*27.);st.x+=.5*mod(floor(st.y),2.);
 float cell=dragonGrain(floor(st));vec2 q=abs(fract(st)-vec2(.46+.08*cell,.45));float sc=smoothstep(.29,.49,q.x*.72+q.y*(.62+.16*cell));
 float grain=vnoise3(p*31.),hide=vnoise3(p*6.7);s.base=mix(vec3(.047,.043,.052),vec3(.135,.124,.139),.26+hide*.43);
 gReal=.68;gMetal=.015;gRough=.73;gF0=.035;gCoat=.018;gH=(1.-sc)*.0035+grain*.0008;
 if(slot<.5){s.base*=.70+.32*(1.-sc)+cell*.10;gAO=.69+.31*(1.-sc);}
 else if(slot<1.5){s.base=mix(vec3(.064,.055,.070),vec3(.19,.16,.18),hide*.60)*(.80+grain*.26);gRough=.65;gH=(1.-sc)*.0017+grain*.0012;s.spec=.21;}
 else if(slot<2.5){float growth=sin(vData.z*65.+vData.y*7.);s.base=mix(vec3(.075,.064,.084),vec3(.29,.26,.28),pow(vData.z,1.8));gMetal=0.;gRough=.60;gH=growth*.0014+grain*.0006;}
 else if(slot<3.5){float fold=sin(vData.z*46.+vData.y*5.);s.base=vec3(.115,.068,.102)*(.74+hide*.31);gRough=.78;gH=fold*.002+grain*.001;}
 else if(slot<4.5){s.base=vec3(.24,.013,.125);s.emis=vec3(1.48,.035,.48)*(.72+.28*sin(uDragonTime*2.3+p.y*2.))*uDragonHeat;gMetal=.04;gH=0.;s.rim=.2;}
 else if(slot<5.5){float ribs=abs(sin(vData.y*33.+vData.z*6.+hide*2.));s.base=mix(vec3(.031,.027,.040),vec3(.16,.053,.105),pow(vData.z,.65)*.62);s.base*=.79+.21*ribs;gReal=.57;gMetal=0.;gRough=.81;gH=(ribs*.7+grain*.6)*.0015;s.spec=.10;s.rim=.38;}
 else if(slot<6.5){s.base=vec3(.37,.33,.30);gReal=.65;gMetal=0.;gRough=.51;gH=grain*.0007;}
 else{s.base=vec3(.07,.006,.025);gReal=.75;gMetal=0.;gRough=.32;gH=grain*.002;}
 return s;
}`;
const INFO=Object.freeze({forwardAxis:'+Z',bodyRadius:1.7,hitHeight:1.8,cameraTargetHeight:2.35,nominalHeight:5.8,nominalWingspan:11.9,nominalLength:10.2});

export class BlackDragon{
 constructor(scene,options={}){
  this.scene=scene;this.root=new THREE.Group();this.root.name='nagi-black-dragon';this.root.rotation.order='YXZ';scene.add(this.root);
  this.info=INFO;this.time=0;this.disposed=false;this.geometries=new Set();this.materials=new Set();this.sections=[];this.neck=[];this.tail=[];this.legs=[];this.wings=[];this.pieceCount=0;
  this.uniforms={uDragonTime:{value:0},uDragonHeat:{value:1}};
  this.set=makeToonSet(SURFACE,{aData:true,bump:true,outline:false,shadow:options.shadow!==false,doubleSide:true,uniforms:this.uniforms});
  for(const m of [this.set.main,this.set.shadow].filter(Boolean))this.materials.add(m);
  this.body=new THREE.Group();this.body.name='dragon-articulation';this.root.add(this.body);
  this._box=new THREE.Box3();this._rootInverse=new THREE.Matrix4();this._partMatrix=new THREE.Matrix4();this._bodyInverse=new THREE.Matrix4();
  this.buildTorso();this.buildNeck();this.buildTail();this.buildLegs();this.buildWings();
  this.chestAnchor=new THREE.Object3D();this.chestAnchor.position.set(0,2.28,.8);this.body.add(this.chestAnchor);
  this.root.userData.dragonInfo=INFO;this.root.userData.authoredPieces=this.pieceCount;
  this.update(0,{action:'idle',progress:0});
 }
 mesh(batch,parent,name){
  const g=batch.finish();this.geometries.add(g);this.pieceCount+=batch.pieces;
  const m=new THREE.Mesh(g,applyToonSet(g,this.set));m.name=name;m.frustumCulled=false;m.userData.authoredPieces=batch.pieces;parent.add(m);this.sections.push(m);return m;
 }
 group(parent,name,position){const g=new THREE.Group();g.name=name;if(position)g.position.set(...position);parent.add(g);return g;}
 buildTorso(){
  const b=new DragonBatch();
  b.sweep([[0,1.68,-1.8],[0,1.86,-1.1],[0,2.10,-.25],[0,2.30,.55],[0,2.43,1.2]],[[.30,.36],[.70,.66],[.85,.88],[.83,.84],[.51,.54]],0,40,28);
  // Raised overlapping shields run down the spine and over the rib cage.
  for(let row=0;row<11;row++){
   const z=-1.55+row*.245,t=row/10,y=1.80+t*.70,r=.54+.27*Math.sin(t*Math.PI);
   for(let side=-3;side<=3;side++){
    const a=side*.40,n=[Math.sin(a),Math.cos(a),.07];
    const jitter=Math.sin(row*4.3+side*7.1);
    b.scale([Math.sin(a)*r,y+Math.cos(a)*(.59+.20*Math.sin(t*Math.PI)),z+jitter*.035],n,.34*(1+jitter*.12),.46*(1-jitter*.10),.058,1,Math.PI+jitter*.12,row*11+side);
   }
   if(row%2===0)b.horn([[0,y+.64,z],[0,y+.95,z-.08],[0,y+1.12,z-.27]],.12,2);
  }
  for(let i=0;i<9;i++){
   const z=-1.27+i*.28,y=1.35+i*.055;
   b.scale([0,y,z],[0,-.92,.2],.85,.38,.050,3,Math.PI,i);
  }
  for(const s of[-1,1]){
   b.flesh([s*.56,2.13,.54],[.37,.59,.62]);
   for(let i=0;i<6;i++)b.scale([s*(.77-.025*i),2.39-.12*i,.68-i*.13],[s*.89,.15,.35],.36,.63,.056,1,-s*.65,i+s*20);
   for(let r=0;r<7;r++)for(let k=0;k<3;k++){
    const z=-1.36+r*.28,y=1.72+k*.21+.08*Math.sin(r*.7),x=s*(.65+.15*Math.sin(r/6*Math.PI)-k*.015);
    b.scale([x,y,z],[s,.14,-.12],.22,.32,.024,0,s*.2,r*9+k*7);
   }
   b.line([[s*.18,2.80,1.13],[s*.25,2.56,1.26],[s*.34,2.32,1.29],[s*.23,2.06,1.18],[s*.12,1.90,1.08]],.022,4);
   b.line([[s*.34,2.32,1.29],[s*.52,2.46,1.15],[s*.69,2.51,.94]],.014,4);
  }
  b.line([[.02,2.10,1.18],[-.035,2.26,1.31],[.02,2.40,1.34],[-.015,2.53,1.27]],.012,4);
  this.torso=this.mesh(b,this.body,'dragon-torso-scales');
 }
 buildNeck(){
  // The forward shoulder, returning middle neck and projected skull form a
  // real S-curve in profile, with tapering anatomy at every junction.
  let parent=this.body;const links=[[.59,.40],[.64,-.22],[.60,.12],[.40,.58]],radii=[[.46,.48],[.355,.39],[.275,.32],[.24,.27]];
  const segments=links.map((_,i)=>i===0?[0,2.45,1.07,...radii[i]]:[0,...links[i-1],...radii[i]]);
  for(let i=0;i<segments.length;i++){
   const[x,y,z,rx,ry]=segments[i],[ly,lz]=links[i],g=this.group(parent,'dragon-neck-'+i,[x,y,z]),b=new DragonBatch();
   b.sweep([[0,-.08,-.04],[0,ly*.28,lz*.22],[0,ly*.72,lz*.74],[0,ly+.07,lz+.025]],[[rx*1.08,ry*1.08],[rx,ry],[rx*.91,ry*.91],[rx*.86,ry*.86]],0,18,20);
   for(let k=0;k<3;k++)for(const s of[-1,1]){
    const yy=k*ly*.31,zz=.03+k*lz*.31;
    b.scale([s*rx*.82,yy,zz-.06],[s*.84,.1,-.35],rx*.95,.36,.032,1,s*.20,k+i*11);
    b.scale([s*rx*.32,yy,zz+ry*.82],[s*.15,-.10,1],rx*.85,.26,.026,3,0,k+i*7);
   }
   for(let k=0;k<5;k++){
    const yy=.04+k*ly*.17,zz=k*lz*.17,pts=[];
    for(let n=0;n<=8;n++){const a=-1.18+n*.295;pts.push([Math.sin(a)*rx*.96,yy+.012*Math.cos(a*3),zz+Math.cos(a)*ry*.89]);}
    b.line(pts,.0055,3);
   }
   b.horn([[0,.12,-ry*.65],[0,.38,-ry-.13],[0,.65,-ry-.25]],.10-i*.012,2);
   for(const s of[-1,1])b.line([[s*rx*.18,-.03,ry*.77],[s*rx*.23,ly*.5,ry*.79+lz*.5],[s*rx*.12,ly*.92,ry*.75+lz*.93]],.013,4);
   this.mesh(b,g,'dragon-neck-armor-'+i);this.neck.push(g);parent=g;
  }
  this.head=this.group(parent,'dragon-head',[0,...links[3]]);this.buildHead();
 }
 buildHead(){
  const b=new DragonBatch();
  // Angular cranium and tapered muzzle: the eyes sit in an actual recess below
  // the brow, and the mouth is a separate hinged lower jaw.
  b.sweep([[0,.025,-.28],[0,.09,-.02],[0,.085,.40],[0,.035,.85],[0,0,1.22]],[[.26,.26],[.315,.275],[.235,.175],[.15,.10],[.10,.065]],0,28,10);
  b.plate([0,.30,.03],[0,1,.08],.48,.92,.12,1);
  b.plate([0,.18,.63],[0,.91,.4],.27,.88,.075,1);
  for(const s of[-1,1]){
   b.horn([[s*.24,.25,-.17],[s*.40,.53,-.37],[s*.47,.72,-.75],[s*.37,.84,-1.06]],.15,2);
   b.horn([[s*.28,.06,-.25],[s*.52,.17,-.51],[s*.66,.32,-.69]],.105,2);
   b.horn([[s*.29,-.09,-.18],[s*.40,-.13,-.42],[s*.43,-.12,-.68]],.07,2);
   b.plate([s*.245,.16,.22],[s*.64,.52,.47],.21,.62,.115,1,s*1.30);
   b.plate([s*.292,.045,.165],[s*.96,.02,.30],.145,.32,.008,7,s*1.15);
   b.plate([s*.306,.038,.184],[s*.96,.02,.30],.041,.19,.018,4,s*1.28);
   b.line([[s*.24,.22,.10],[s*.19,.25,.27],[s*.09,.17,.58]],.009,4);
   b.plate([s*.265,-.09,.13],[s*.96,-.1,.24],.24,.54,.08,1,s*1.3);
   for(let k=0;k<3;k++)b.plate([s*(.29-k*.025),-.11-k*.027,-.09-k*.12],[s,.1,.20],.19,.30,.05,1,s*.9);
   for(let i=0;i<7;i++){
    const z=.25+i*.125,x=s*(.23-i*.020),len=i===1?.19:.080+Math.sin(i*1.8)*.020;
    b.horn([[x,-.13,z],[x*.94,-.19,z+.04],[x*.90,-.13-len,z+.035]],i===1?.037:.027,6);
   }
   b.plate([s*.11,.026,1.09],[s*.45,.4,.8],.055,.14,.016,7,s*1.4);
   b.horn([[s*.12,.01,1.08],[s*.14,.06,1.25],[s*.095,.11,1.37]],.034,2);
  }
  this.mesh(b,this.head,'dragon-horned-skull');
  this.jaw=this.group(this.head,'dragon-lower-jaw',[0,-.12,-.03]);const j=new DragonBatch();
  j.sweep([[0,0,-.22],[0,-.07,.13],[0,-.055,.65],[0,-.025,1.17]],[[.205,.09],[.205,.09],[.135,.065],[.083,.04]],3,24,10);
  j.sweep([[0,.027,.06],[0,.024,.46],[0,.025,1.02]],[[.155,.018],[.15,.015],[.073,.012]],7,14,10);
  for(const s of[-1,1])for(let i=0;i<6;i++){
   const z=.25+i*.15,x=s*(.19-i*.019);j.horn([[x,.03,z],[x*.94,.08,z+.02],[x*.9,.12,z-.02]],.022,6);
  }
  j.horn([[0,-.15,-.12],[0,-.30,-.28],[0,-.43,-.42]],.09,2);
  this.mesh(j,this.jaw,'dragon-articulated-jaw');
  this.mouthAnchor=new THREE.Object3D();this.mouthAnchor.position.set(0,-.055,1.21);this.head.add(this.mouthAnchor);
 }
 buildTail(){
  let parent=this.body;
  for(let i=0;i<7;i++){
   const g=this.group(parent,'dragon-tail-'+i,i===0?[0,1.72,-1.65]:[0,-.14,-.69]),b=new DragonBatch(),r=.42*Math.pow(1-i/8,1.25),r2=.42*Math.pow(1-(i+1)/8,1.25);
   b.sweep([[0,.02,.10],[0,-.035,-.20],[0,-.11,-.47],[0,-.16,-.75]],[[r,r*.82],[r*.92,r*.79],[r2*1.12,r2*.92],[r2,r2*.82]],0,14,14);
   for(let k=0;k<3;k++){
    const z=-.09-k*.24,y=r*.77-k*.045;
    for(const s of[-1,1])b.scale([s*r*.48,y*.80,z],[s*.4,1,0],r*1.1,.31,.027,1,Math.PI,k+i*11);
    if(i<6)b.horn([[0,y,z],[0,y+.22*(1-i/8),z-.04],[0,y+.32*(1-i/8),z-.21]],r*.24,2);
   }
   if(i===6)for(const s of[-1,1])b.horn([[s*.03,0,-.58],[s*.18,.03,-.80],[s*.13,.05,-1.10]],.055,2);
   if(i<5)b.line([[r*.70,-.03,.02],[r*.71,-.07,-.27],[r*.58,-.13,-.61]],.008,4);
   this.mesh(b,g,'dragon-tail-scales-'+i);this.tail.push(g);parent=g;
  }
 }
 buildLegs(){
  // Three articulated masses per limb let the knees fold while the toes stay
  // planted. The old one-piece legs could only swing like rigid metal struts.
  for(const fore of[false,true])for(const side of[-1,1]){
   const hip=fore?[side*.64,2.26,.74]:[side*.62,1.87,-1.10];
   const pts=fore?[[0,0,0],[side*.27,-.55,.19],[side*.41,-1.24,.42],[side*.40,-1.98,.64]]:[[0,0,0],[side*.38,-.62,-.37],[side*.49,-1.11,-.03],[side*.46,-1.59,.50]];
   const rr=fore?[[.29,.32],[.26,.29],[.15,.17],[.12,.13]]:[[.43,.42],[.35,.33],[.18,.18],[.14,.15]],knee=dv(...pts[1]),ankle=dv(...pts[3]),lower=ankle.clone().sub(knee);
   const g=this.group(this.body,(fore?'dragon-foreleg-':'dragon-hindleg-')+side,hip),b=new DragonBatch();
   b.sweep([[0,0,0],[side*.16,pts[1][1]*.43,pts[1][2]*.34],pts[1]],[rr[0],rr[0],rr[1]],0,16,18);
   b.flesh([side*.09,fore?-.23:-.28,fore?.03:-.15],fore?[.32,.39,.32]:[.39,.43,.40]);
   for(let k=0;k<3;k++)b.scale([pts[1][0]*k*.24+side*.21,-.12-k*.15,pts[1][2]*k*.28+.04],[side*.9,.1,.24],fore?.27:.36,.31,.037,1,side*.23,k+side*8);
   b.horn([[pts[1][0]+side*.13,pts[1][1]+.09,pts[1][2]-.08],[pts[1][0]+side*.30,pts[1][1]+.30,pts[1][2]-.36],[pts[1][0]+side*.27,pts[1][1]+.43,pts[1][2]-.55]],.085,2);
   this.mesh(b,g,fore?'dragon-foreleg-muscle':'dragon-haunch-muscle');
   const joint=this.group(g,'dragon-knee-'+fore+'-'+side,pts[1]),b2=new DragonBatch(),middle=dv(...pts[2]).sub(knee);
   b2.sweep([[0,0,0],middle.toArray(),lower.toArray()],[rr[1],rr[2],rr[3]],0,20,16);
   for(let k=0;k<5;k++){
    const t=.14+k*.16,q=lower.clone().multiplyScalar(t);
    b2.scale([q.x+side*(.16-.06*t),q.y,q.z+.04],[side*.7,.05,.6],.23-.06*t,.28,.029,1,-side*.1,k+4);
   }
   for(const tendon of[-1,1])b2.line([[side*.10+tendon*.055,-.10,.12],[middle.x+tendon*.05,middle.y,middle.z+.13],[lower.x+tendon*.04,lower.y+.1,lower.z+.10]],.012,0);
   this.mesh(b2,joint,'dragon-scaled-shin');
   const foot=this.group(joint,'dragon-paw-'+fore+'-'+side,lower.toArray()),f=new DragonBatch();
   f.sweep([[0,.10,-.09],[0,-.07,.27],[0,-.08,.51]],[[.15,.14],[.26,.12],[.23,.06]],0,12,14);
   for(let k=-1;k<=1;k++){
    const x=k*.17,z=.44-Math.abs(k)*.05;
    f.flesh([x,-.015,z-.08],[.095,.10,.17]);
    f.horn([[x,-.07,z],[x+k*.035,-.09,z+.25],[x+k*.04,-.11,z+.47]],.070,2);
    f.scale([x,.04,z-.02],[0,1,.2],.17,.25,.025,1,0,k+side*3);
    for(let w=0;w<3;w++)f.line([[x-.06,.035,z-.15+w*.04],[x,.052,z-.15+w*.04],[x+.06,.035,z-.15+w*.04]],.0045,3);
   }
   const mesh=this.mesh(f,foot,'dragon-clawed-paw');mesh.geometry.computeBoundingBox();
   const anchor=new THREE.Object3D();anchor.position.set(0,.02,.63);foot.add(anchor);
   const restFoot=dv(...hip).add(ankle),restUpper=knee.clone(),restLower=lower.clone();
   this.legs.push({group:g,knee:joint,foot,mesh,fore,side,anchor,rest:dv(...hip),restFoot,restUpper,restLower,upperLength:restUpper.length(),lowerLength:restLower.length(),target:dv(),pole:dv(),elbow:dv(),dir:dv(),upperQ:new THREE.Quaternion(),lowerQ:new THREE.Quaternion()});
  }
 }
 buildWings(){
  for(const s of[-1,1]){
   const wing=this.group(this.body,'dragon-wing-'+s,[s*.69,2.54,.15]),frame=new DragonBatch();
   const elbow=[s*1.22,.76,-.27],wrist=[s*2.18,1.54,.17];
   frame.sweep([[0,0,0],[s*.55,.32,-.22],elbow,wrist],[[.23,.22],[.19,.18],[.14,.15],[.11,.11]],0,24,13);
   const fingers=[[[s*2.18,1.54,.17],[s*3.05,1.84,.02],[s*4.12,1.47,-.40],[s*5.22,.74,-1.07]],[[s*2.18,1.54,.17],[s*2.99,1.12,-.91],[s*3.63,.55,-1.78],[s*3.94,-.10,-2.58]],[[s*2.18,1.54,.17],[s*2.40,.80,-1.18],[s*2.58,.08,-2.22],[s*2.50,-.56,-3.08]],[[s*2.18,1.54,.17],[s*1.67,.61,-1.19],[s*1.17,-.15,-2.19],[s*.54,-.79,-2.80]]];
   for(let i=0;i<fingers.length;i++){
    frame.sweep(fingers[i],[[.095,.095],[.066,.066],[.043,.043],[.018,.018]],2,20,8);
    if(i===0)frame.horn([wrist,[s*2.27,1.97,.46],[s*2.09,2.30,.61]],.085,2);
   }
   for(let k=0;k<4;k++)frame.plate([s*(.38+k*.20),.20+k*.13,-.20],[0,.8,.6],.28,.50,.07,1,-s*.6);
   const membrane=new DragonBatch();
   for(let gap=0;gap<fingers.length-1;gap++){
    const a=new THREE.CatmullRomCurve3(fingers[gap].map(p=>dv(...p))),b=new THREE.CatmullRomCurve3(fingers[gap+1].map(p=>dv(...p))),p=[],uv=[],ix=[];
    const rows=26,cols=16;
    for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
     const u=c/cols,v=r/rows,scallop=.16*Math.sin(u*Math.PI)*Math.pow(v,3),t=v*(1-scallop),q=a.getPoint(t).lerp(b.getPoint(t),u);
     q.y-=.18*Math.sin(u*Math.PI)*Math.sin(v*Math.PI);q.z-=.14*Math.sin(u*Math.PI)*v;
     p.push(q.x,q.y,q.z);uv.push(u,v);
     if(r<rows&&c<cols){const j=r*(cols+1)+c;ix.push(j,j+1,j+cols+1,j+1,j+cols+2,j+cols+1);}
    }
    membrane.add(dragonGeometry(p,uv,ix),5);
    for(const u of[.26,.53,.78]){
     const pts=[];for(let k=0;k<=8;k++){const v=.13+k*.095,q=a.getPoint(v).lerp(b.getPoint(v),u);q.y-=.18*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)-.009;pts.push(q.toArray());}
     frame.line(pts,.006,3);if(gap===0&&u===.53)frame.line(pts.slice(0,6),.009,4);
    }
   }
   // A smaller inner web connects the fourth finger to the body's flank.
   const inner=fingers[3],p=[],uv=[],ix=[];
   for(let r=0;r<=18;r++)for(let c=0;c<=12;c++){
    const u=c/12,v=r/18,q=new THREE.CatmullRomCurve3(inner.map(p=>dv(...p))).getPoint(v),body=dv(s*.12,-.65*v,-1.9*v);q.lerp(body,u);q.y-=.13*Math.sin(u*Math.PI)*Math.sin(v*Math.PI);p.push(...q.toArray());uv.push(u,v);
    if(r<18&&c<12){const j=r*13+c;ix.push(j,j+1,j+13,j+1,j+14,j+13);}
   }
   membrane.add(dragonGeometry(p,uv,ix),5);
   const web=this.mesh(membrane,wing,'dragon-wing-membrane-'+s);this.mesh(frame,wing,'dragon-wing-bones-'+s);
   this.wings.push({group:wing,side:s,rest:wing.position.clone(),web,webBind:web.geometry.attributes.position.array.slice()});
  }
 }
 setVisible(visible){this.root.visible=!!visible;}
 getMouthWorld(out=dv()){this.root.updateMatrixWorld(true);return this.mouthAnchor.getWorldPosition(out);}
 getChestWorld(out=dv()){this.root.updateMatrixWorld(true);return this.chestAnchor.getWorldPosition(out);}
 getClawWorld(out=dv(),side=1){const sign=side==='R'||side===-1?-1:1;this.root.updateMatrixWorld(true);return this.legs.find(x=>x.fore&&x.side===sign).anchor.getWorldPosition(out);}
 update(dt,motion={}){
  if(this.disposed)return;this.time+=dc(Number.isFinite(dt)?dt:0,0,.10);
  const action=motion.action||'idle',p=dc(Number.isFinite(motion.progress)?motion.progress:0),intensity=dc(Number.isFinite(motion.intensity)?motion.intensity:1,0,2),t=this.time;
  this.lastMotion={action,progress:p,intensity};
  const clawSide=motion.side===1||motion.side==='L'?1:-1,sweep=Number.isFinite(motion.sweep)?dc(motion.sweep,-.8,.8):0;
  const hit=(at,width=.20)=>Math.exp(-Math.pow((p-at)/width,2)),walk=action==='walk'?1:0,breath=action==='breath'?ds(.10,.40,p)*(1-ds(.86,1,p)):0,roar=action==='roar'?Math.sin(p*Math.PI):0;
  const claw=action==='claw'?1:0,tail=action==='tail'?1:0,slam=action==='slam'?1:0;
  const load=claw*ds(0,.26,p)*(1-ds(.28,.50,p)),rake=claw*ds(.29,.50,p)*(1-ds(.50,.80,p));
  const down=action==='stagger'?ds(0,.13,p)*(1-ds(.72,1,p)):0,recoil=action==='recoil'?ds(0,.14,p)*(1-ds(.46,1,p)):0,fatigue=action==='recover'?1-ds(0,1,p):0,death=action==='death'?ds(0,.72,p):0;
  const gather=slam*ds(0,.18,p)*(1-ds(.18,.32,p)),air=slam*ds(.17,.36,p)*(1-ds(.51,.68,p)),land=slam*hit(.70,.085),pulse=Math.sin(t*1.55);
  this.uniforms.uDragonTime.value=t;this.uniforms.uDragonHeat.value=(.80+breath*.85+roar*.68+slam*hit(.55)*.40)*(1-.70*down)*(1-.90*death);
  // The body remains visible while it slumps and exhales. Dissolve begins only
  // after the carcass has settled, so death is not mistaken for a vanished mesh.
  this.set.uniforms.uDissolve.value=action==='death'?ds(.88,1,p):0;
  this.body.position.set(.025*Math.sin(t*.83),pulse*.045+air*1.14-gather*.34-land*.43-load*.09-rake*.12-down*1.16-recoil*.32-fatigue*.14-death*1.00,rake*.43-load*.15+breath*.10);
  this.body.rotation.set(.024*Math.sin(t*.8)-.15*roar+.11*breath-.10*load+.12*rake-.24*air+.24*land+.11*down+.11*recoil+.13*death,
   tail*Math.sin((p-.16)*Math.PI*2)*.43,-clawSide*.22*load+clawSide*.14*rake+death*.36+down*.17+recoil*.12);
  this.body.scale.set(1,1+pulse*.007,1);
  this.torso.scale.set(1+pulse*.017+breath*.024,1+pulse*.009,1);
  for(let i=0;i<this.neck.length;i++){
   const g=this.neck[i],f=(i+1)/this.neck.length;
   g.rotation.set(Math.sin(t*.86-i*.35)*.027+breath*(.20+.04*i)-roar*.145-load*.055+rake*.095+.28*land-.09*air+down*(.24+.025*i)+recoil*.17+.055*fatigue+.23*death,
    Math.sin(t*.57-i*.37)*.022+tail*Math.sin(p*Math.PI*2)*.08+sweep*.175*breath-clawSide*.065*load,
    Math.sin(t*.65+i*.4)*.017+death*.09*f-down*.035*f);
  }
  this.head.rotation.set(-.045+breath*.13-roar*.24+.10*land-down*.19-recoil*.12,Math.sin(t*.44)*.040+sweep*.30*breath+clawSide*.08*rake,down*.10+recoil*.17);
  this.jaw.rotation.x=.035+breath*.68+roar*.82+.17*load+.38*rake+.30*land+.17*down+.24*recoil+.04*fatigue+.37*death;
  for(let i=0;i<this.tail.length;i++){
   const g=this.tail[i];g.rotation.y=Math.sin(t*.95-i*.49)*(.047+i*.014)+tail*Math.sin(p*Math.PI*2-.24-i*.13)*(.27+i*.043)+down*Math.sin(i*.8)*.065;
   g.rotation.x=.019*Math.sin(t*.8-i*.4)+air*.12+load*.035+down*.025+death*.025;g.rotation.z=-clawSide*rake*.027*(i+1);
  }
  // IK is solved in body space from fixed world-root toe targets. As the torso
  // falls the knees bend rather than the entire rigid leg sliding into the air.
  this.body.updateMatrix();this._bodyInverse.copy(this.body.matrix).invert();
  const bodyRotationInverse=this.body.quaternion.clone().invert();
  for(const leg of this.legs){
   leg.foot.position.copy(leg.restLower);
   const phase=t*4.0+(leg.side>0?0:Math.PI)+(leg.fore?Math.PI:0),step=Math.sin(phase)*walk,target=leg.target.copy(leg.restFoot);
   target.z+=step*.40;target.y+=Math.max(0,step)*.20+air*.94;target.x+=leg.side*(down*.20+death*.13);target.z+=leg.fore?down*.23:-down*.10;target.y-=down*.05;
   if(leg.fore&&claw&&leg.side===clawSide){target.x+=leg.side*(load*.57-rake*.23);target.y+=load*1.53+rake*.56;target.z+=-load*.20+rake*.94;}
   if(leg.fore){target.z+=air*.20;target.y+=roar*.10;}
   target.applyMatrix4(this._bodyInverse);
   const dir=leg.dir.copy(target).sub(leg.rest),rawDistance=dir.length(),distance=dc(rawDistance,Math.abs(leg.upperLength-leg.lowerLength)+.005,(leg.upperLength+leg.lowerLength)*.998);dir.divideScalar(Math.max(.0001,rawDistance));
   target.copy(leg.rest).addScaledVector(dir,distance);
   const pole=leg.pole.set(leg.side*.72,.08,leg.fore?-.68:-.95);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
   const along=(leg.upperLength*leg.upperLength-leg.lowerLength*leg.lowerLength+distance*distance)/(2*distance),bend=Math.sqrt(Math.max(0,leg.upperLength*leg.upperLength-along*along));
   const elbow=leg.elbow.copy(leg.rest).addScaledVector(dir,along).addScaledVector(pole,bend);
   leg.upperQ.setFromUnitVectors(leg.restUpper.clone().normalize(),elbow.clone().sub(leg.rest).normalize());
   leg.lowerQ.setFromUnitVectors(leg.restLower.clone().normalize(),target.clone().sub(elbow).normalize());
   leg.group.position.copy(leg.rest);leg.group.quaternion.copy(leg.upperQ);leg.knee.quaternion.copy(leg.upperQ).invert().multiply(leg.lowerQ);
   leg.foot.quaternion.copy(leg.lowerQ).invert().multiply(bodyRotationInverse);
   if(leg.fore&&claw&&leg.side===clawSide)leg.foot.rotateX(-load*.22+rake*.10);
  }
  for(const w of this.wings){
   w.group.position.copy(w.rest);
   w.group.rotation.set(.045*Math.sin(t*1.1)+air*.14-down*.08,w.side*(.045+.035*Math.sin(t*.7)+down*.78+death*.85+load*.12),
    w.side*(.045+Math.sin(t*.95)*.065+roar*.48+air*.68-land*.26+breath*.14+load*.10-down*.15-death*.22));
   w.group.rotation.z-=this.body.rotation.z*(down+death);
   // Flexible skin billows between the fingers; every edge remains attached.
   const pos=w.web.geometry.attributes.position,data=w.web.geometry.attributes.aData;
   for(let i=0;i<pos.count;i++){
    const u=data.getY(i),v=data.getZ(i),weight=Math.sin(u*Math.PI)*Math.sin(v*Math.PI),flutter=weight*(Math.sin(t*2.1-v*4.1+w.side*.7)*(.055+breath*.05+air*.16)+Math.sin(t*4.7+u*6.0+v*7.0)*.018);
    pos.setXYZ(i,w.webBind[i*3],w.webBind[i*3+1]+flutter,w.webBind[i*3+2]+flutter*.35);
   }
   pos.needsUpdate=true;w.web.geometry.computeVertexNormals();
  }
  this.root.updateMatrixWorld(true);
  // The relaxed tail follows the floor rather than cutting through it when
  // the shoulders rear or the body collapses. Correct joint angles, not root.
  this._rootInverse.copy(this.root.matrixWorld).invert();
  for(let i=0;i<this.tail.length;i++){
   const g=this.tail[i],r=.42*Math.pow(1-(i+1)/8,1.25),tip=dv(0,-.16,i===6?-1.1:-.75).applyMatrix4(g.matrixWorld).applyMatrix4(this._rootInverse);
   if(tip.y<r+.055){g.rotation.x+=dc((r+.055-tip.y)/.67,0,.65);g.updateMatrixWorld(true);}
  }
  // Numerical sole safety after IK, without touching the externally owned root.
  this._rootInverse.copy(this.root.matrixWorld).invert();
  for(const leg of this.legs){
   this._partMatrix.multiplyMatrices(this._rootInverse,leg.mesh.matrixWorld);this._box.copy(leg.mesh.geometry.boundingBox).applyMatrix4(this._partMatrix);
   if(this._box.min.y<.026){const delta=dv(0,.026-this._box.min.y,0).applyQuaternion(this.body.quaternion.clone().invert());delta.divide(this.body.scale).applyQuaternion(leg.lowerQ.clone().invert());leg.foot.position.add(delta);}
  }
  this.root.updateMatrixWorld(true);
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.root.parent?.remove(this.root);for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();this.root.clear();}
}
