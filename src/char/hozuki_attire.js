// 浅草・近衛鬼姫. Every rigid part has a single lacquer/gold material set.
// Local coordinates on the five drums keep the lacquer relief sharp at distance.
import {Kit,kitSurf,bindGroup,KANABO} from './boss_gear.js';
import {makeToonSet,applyToonSet} from './toon.js';
const tau=Math.PI*2, {sin,cos}=Math, V=(...a)=>new THREE.Vector3(...a);
const C=0,K=1,G=2,L=3,P=4,F=5,H=6,A=7,R=8;
const mats=[
 {c:[.45,.018,.054],gloss:69,spec:.35},
 {c:[.036,.022,.059],spec:.27,gloss:52,metal:.37},
 {c:[.95,.586,.268],spec:.8,gloss:82,metal:.82},
 {c:[.98,.285,.065],emis:[1.6,.43,.093],heat:.85,spec:.28},
 {c:[1,.838,.71],spec:.225},
 {c:[.146,.013,.062],spec:.156},
 {c:[.106,.015,.053],gloss:65,spec:.537},
 {c:[.136,.03,.036],gloss:53,spec:.52},
 {c:[.1,.048,.105],spec:.18,gloss:61},
];
const surface=kitSurf(mats,`
  vec3 view=normalize(cameraPosition-vW);
  float edge=pow(1.-abs(clamp(dot(N,view),-1.,1.)),3.);
  float streak=pow(max(0.,dot(reflect(-view,N),normalize(vec3(-.43,.601,.82)))),9.);
  vec3 gold=vec3(1.04,.575,.238), hot=vec3(1.4,.234,.064);
  s.rim=.48;
  if(id<2.5){
   bool gilt=id>1.5;
   gReal=gilt?.57:.31;gRough=gilt?.24:.31;gCoat=gilt?.27:.73;
   gF0=.049;
   s.emis+=(edge*.062+streak*.109)*mix(vec3(.43,.48,.83),gold,gilt?1.:.29);
   if(gilt)s.emis+=gold*(.135+.078*uHeat);
   if(!gilt)s.emis+=hot*edge*uHeat*.145;
  }else if(id>4.5 && id<5.5){
   // Shot silk, picked out with gold threads around the hem.
   vec2 uv=vec2(vv,vData.w);float t=uv.y;
   float d=min(1.-t,min(uv.x,1.-uv.x));
   float warp=sin(uv.x*19.+t*3.52)*.05;
   vec2 q=uv*vec2(3.2,7.2)+vec2(warp,uv.x*.83);
   float leaf=0.;
   for(int j=0;j<2;j++){
    vec2 v=fract(q*.63+float(j)*.5)-.5;
    float r=length(v),a=atan(v.y,v.x);
    float f=.173+.09*pow(.51+.49*cos(a*5.+.21),.52);
    leaf=max(leaf,(1.-smoothstep(.012,.035,abs(r-f)))+.34*step(r,f));
   }
   float wave=sin(uv.y*26.+uv.x*7.+sin(uv.x*10.)*1.4);
   vec3 brocade=mix(vec3(.042,.014,.047),vec3(.64,.013,.071),smoothstep(.013,.85,t+.053*wave+warp));
   float border=1.-smoothstep(.002,.009,abs(d-.035));
   s.base=mix(brocade,vec3(.982,.261,.075),leaf*.34*max(.03,t));
   s.base=mix(s.base,gold,clamp(border+1.-smoothstep(.007,.014,d),0.,1.));
   s.emis+=hot*(.091+uHeat*.14)*t*t+gold*border*.187;
   gSoftSpec=1.;gMetal=.025;
  }else if(id>5.5&&id<6.5){
   float growth=smoothstep(.01,1.,vv);
   float stria=cos(vv*219.)*.044;
   s.base=mix(vec3(.05,.013,.052),vec3(.746,.045,.032),growth)*(.973+stria);
   s.base=mix(s.base,vec3(1.,.667,.284),pow(growth,4.));
   s.emis+=hot*(.022+.42*uHeat)*growth+gold*growth*growth*.413;
   s.spec=.42;gReal=.39;gCoat=.8;gRough=.21;
  }else if(id>6.5&&id<7.5){
   // The gold leaf tomoe are separate reliefs; each membrane takes a beat.
   float b=vv<.5?uRhythm.x:vv<1.5?uRhythm.y:vv<2.5?uRhythm.z:vv<3.5?uRhythm.w:uFifth;
   float a=(vv-2.)*.62;
   vec2 q=(p.xy-.66*vec2(sin(a),cos(a)))/.117;
   float r=length(q);
   float ring=exp(-135.*abs(r-.825));
   float lacquer=sin(atan(q.x,q.y)*15.+r*11.)*.5+.5;
   s.base=mix(vec3(.036,.01,.059),vec3(.293,.014,.039),r*r+lacquer*.161);
   s.emis+=hot*(ring*.45+pow(r,3.)*.083+.09*uHeat)+gold*b*(1.18*exp(-3.*r*r)+.51*exp(-35.*abs(1.-b-r)));
   s.emis+=vec3(.846,.098,.042)*(.17+.85*uHeat)*lacquer*r;
   gReal=.27;gCoat=.7;gRough=.23;
  }else if(id>7.5){
   s.base=mix(s.base,vec3(.58,.016,.068),smoothstep(.3,1.2,p.y));
   s.emis+=hot*uHeat*(.06+.27*edge+.08*sin(41.*p.y-7.*uTime));
   gReal=.55;gRough=.26;gMetal=.43;
  }
`,'uniform vec4 uRhythm; uniform float uFifth;');
const sway=`
uniform vec4 uSway;
void deform(inout vec3 p,inout vec3 n){
 if(abs(aData.x-5.)<.1){
   float t=aData.w,w=t*t;
   float a=sin(uSway.x*3.1-5.8*t+3.7*aData.y)*.063;
   float f=.93*w+.07*t;
   p.x+=(uSway.z+uSway.y+a)*f;
   p.z-=(uSway.w+abs(uSway.y)*.48+.33*a)*f;
   p.y+=abs(uSway.y)*.55*w;
   vec4 pos=modelMatrix*vec4(p,1.);
   if(pos.y<uGroundY+.04){
     float gap=uGroundY+.04-pos.y;
     p+=vec3(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y)*gap;
     p.z-=gap*.77;
   }
 }
}`;
function surfaceGrid(w,h,f){
 const ps=[],ix=[],v=[];
 for(let i=0;i<=h;i++)for(let j=0;j<=w;j++){
  const p=f(j/w,i/h);ps.push(p[0],p[1],p[2]);v.push(p[3]??i/h);
  if(i*j){const b=i*(w+1)+j;ix.push(b-w-2,b-w-1,b,b-w-2,b,b-1);}
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));
 g.setAttribute('kv',new THREE.Float32BufferAttribute(v,1));
 g.setIndex(ix);g.computeVertexNormals();return g;
}
function tube(k,s,pts,r,n=12){
 k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),n,r,6,false),s);
}
function hoop(k,s,at,r,w,rot=[0,0,0],z=42){k.add(new THREE.TorusGeometry(r,w,6,z),s,{at,rot})}
function dot(k,s,at,sz,rot=[0,0,0]){k.add(new THREE.SphereGeometry(1,9,7),s,{at,scale:sz,rot})}
function bud(k,x,y,z,r){
 for(let j=0;j<7;j++){
   const a=tau*j/7,d=r*.62;
   dot(k,j%3?C:P,[x+sin(a)*d,y+cos(a)*d,z+.02*r*j],[r*.4,r*.68,r*.231],[.22,.1,-a]);
 }
 dot(k,G,[x,y,z+.29*r],r*.435);
 dot(k,L,[x,y,z+.53*r],r*.294);
}
function discs(k,s,at,r,len,v=0){
 k.add(new THREE.CylinderGeometry(r,r,len,36),s,{at,v,rot:[Math.PI/2,0,0]});
}
function bell(k,at,d){
 const [x,y,z]=at;
 dot(k,C,[x,y,z],[.804*d,1.16*d,.83*d]);
 for(let i=0;i<6;i++){
  const a=tau*i/6, r=.755*d;
  tube(k,i%3?G:L,[-.983,-.57,0,.55,1.11].map(t=>[x+r*sin(a)*Math.sqrt(1-t*t*.795),y+t*d,z+r*cos(a)*Math.sqrt(1-t*t*.795)]),d*.051,6);
 }
 dot(k,G,[x,y+1.04*d,z],d*.47);
 dot(k,L,[x,y-.87*d,z],d*.55);
}
function crown(){
 const k=new Kit();
 for(const s of [-1,1]){
  // Horns terminate where the phase-two ignitions are bound.
  const horn=(a,t,rad=0)=>{
   const r=.028*(1-t**1.46)+.002*sin(18*t)*(1-t)+rad;
   return [s*(.059+.096*t+.027*sin(Math.PI*t))+cos(a)*r,1.697+.278*t,.067+.03*t+.027*sin(t*Math.PI)-r*sin(a),t];
  };
  k.add(surfaceGrid(19,30,(x,t)=>horn(tau*x,t)),H);
  for(const [h,w] of [[.043,.076],[.137,.024],[.37,.013],[.42,.024],[.454,.007]]){
    k.add(surfaceGrid(18,3,(u,v)=>horn(tau*u,h+v*w,.0013+.0018*sin(Math.PI*v))),G);
  }
  // Gold hairpins, a comb of leaves and a peony.
  for(let j=0;j<5;j++){
   const a=.41+j*.397;
   const x=s*(.091+.027*sin(a)),y=1.688+.026*cos(a);
   dot(k,j%2?C:G,[x,y,.015-.012*j],[.009,.051-j*.002,.006],[.18,-s*.15,-s*a]);
  }
  const r=s>0?.033:.024;
  bud(k,.086*s,1.69,.047,r);
  for(let j=0;j<3;j++){
   const x=s*(.094+j*.011),y=1.56-.03*j,z=.028-j*.019;
   tube(k,G,[[x,1.687,.028],[x+s*.006,1.626,z],[x,y,z]],.0013);
   if(j!==1)dot(k,P,[x,y+.015,z],.0048);
   bell(k,[x,y,z],.0091+j*.0027);
  }
 }
 return k;
}
function beatRing(){
 const k=new Kit();
 // A swept crescent in black lacquer. The spiral ridges of a paper lantern recur at its ends.
 for(const [r,w,s,arc] of [[.66,.024,K,1.98],[.677,.004,G,1.98],[.641,.004,G,1.98],[.601,.003,G,1.87],[.571,.002,L,1.84],[.719,.003,G,1.56]]){
   tube(k,s,Array.from({length:44},(_,i)=>{const a=(i/43*2-1)*arc;return [sin(a)*r,cos(a)*r,-.02]}),w,92);
 }
 for(let i=0;i<5;i++){
  const a=(i-2)*.62,x=.66*sin(a),y=.66*cos(a);
  discs(k,K,[x,y,0],.131,.132);
  discs(k,C,[x,y,0],.135,.064);
  for(const m of [-1,1]){
   discs(k,A,[x,y,.072*m],.118,.012,i);
   hoop(k,G,[x,y,.065*m],.126,.008);
   hoop(k,G,[x,y,.079*m],.118,.0024);
   hoop(k,L,[x,y,.07*m],.137,.0023);
   for(let h=0;h<18;h++) {
    const u=tau*h/18;
    k.add(new THREE.OctahedronGeometry(.0055),h%2?G:L,{at:[x+.127*sin(u),y+.127*cos(u),.073*m],rot:[0,0,-u]});
   }
   for(let j=0;j<3;j++){
     const p=tau*j/3+a;
     const point=(t,offset)=>{const b=p+t*1.92,d=.053+t*.035+offset;return [x+sin(b)*d,y+cos(b)*d,.079*m];};
     dot(k,G,point(0,0),[.030,.03,.006]);
     dot(k,L,point(0,0),[.018,.018,.0067]);
     k.add(surfaceGrid(5,19,(u,v)=>point(v,(2*u-1)*.029*(1-v)**1.27)),G);
   }
   dot(k,G,[x,y,m*.081],.012);
  }
  for(let j=-1;j<=1;j++){
    const r=.151,h=j===0?.095:.063,u=a+.38*j;
    k.add(new THREE.OctahedronGeometry(1,0),j?G:C,{at:[x+(r+h*.52)*sin(u),y+(r+h*.52)*cos(u),0],scale:[.018,h,.015],rot:[0,0,-u]});
  }
 }
 for(const m of [-1,1]){
   const x=.606*m;
   for(let j=0;j<3;j++){
     const y=-.29-j*.084,t=x+j*.028*m;
     tube(k,G,[[x,-.205,-.017],[t,y-.015,0],[t,y-.026,0]],.003);
     bell(k,[t,y-.045,0],.021);
     dot(k,C,[t,y-.164,0],[.011,.093,.011]);
   }
 }
 return k;
}
function kanabo(){
 const k=new Kit();
 const cap=(id,points,n=20)=>k.add(new THREE.LatheGeometry(points.map(([y,r])=>new THREE.Vector2(r,y)),n),id);
 cap(K,[[-.45,0],[-.44,.019],[-.374,.016],[.19,.016],[.212,.032],[.23,.025]]);
 for(let i=0;i<2;i++){
   const spiral=Array.from({length:44},(_,j)=>{let t=j/43,a=t*tau*8+i*Math.PI;return [.016*cos(a),-.418+t*.625,.016*sin(a)]});
   tube(k,i?C:G,spiral,i?.002:.001,92);
 }
 hoop(k,G,[0,-.459,0],.024,.004);dot(k,L,[0,-.454,0],.012);
 cap(G,[[.19,.016],[.2,.023],[.246,.047],[.249,.043],[.26,.061],[.271,.058],[.28,.018]],12);
 cap(R,[[.246,.036],[.324,.061],[.42,.055],[1.112,.092],[1.2,.072],[1.24,0]],12);
 for(const [y,r] of [[.319,.065],[.351,.064],[.429,.057],[1.082,.094],[1.129,.099],[1.178,.084]]){
  hoop(k,G,[0,y,0],r,.005,[Math.PI*.5,0,0],24);hoop(k,L,[0,y+.007,0],r,.0021,[Math.PI*.5,0,0],24);
 }
 for(let i=0;i<6;i++){
  const a=i*tau/6;
  const pt=(y,theta,r)=>[r*sin(theta),y,r*cos(theta)];
  for(let j=0;j<4;j++){
   const y=.43+j*.162,r=.058+.008*j;
   const petal=(u,t,o)=>{
     const w=.329*sin(Math.PI*t)**.66, b=a+(u*2-1)*w;
     return pt(y+t*.189,b,r+.01*t+o+.064*(1-Math.abs(2*u-1))*(1-Math.abs(2*t-1))**1.44);
   };
   k.add(surfaceGrid(6,16,(u,t)=>petal(u,t,0)),K);
   tube(k,G,[petal(.5,.046,.001),petal(.5,.499,.001),petal(.5,.958,.001)],.0024,8);
   for(const q of [0,1])tube(k,G,[0,.25,.55,.74,1].map(t=>petal(q,t,.0013)),.0018,10);
  }
  tube(k,L,[[.35,.061],[.42,.057],[.88,.08],[1.123,.094]].map(([y,r])=>pt(y,a+tau/12,r)),.0038);
  k.add(new THREE.OctahedronGeometry(1),G,{at:pt(1.159,a,.078),rot:[.04,a,0,'YXZ'],scale:[.018,.09,.011]});
 }
 cap(G,[[1.185,.077],[1.204,.064],[1.232,.044],[1.245,.04],[1.251,.01]],12);
 dot(k,L,[0,1.246,0],[.032,.053,.032]);
 return k;
}
function obi(){
 const k=new Kit();
 const pos=(a,y,r)=>[(.131+r)*sin(a),y,.001+(.098+r)*cos(a)];
 for(let j=0;j<4;j++){
  const strand=Array.from({length:46},(_,i)=>{
   const a=tau*i/45,w=j%2?.024:-.024;
   return pos(a,1.083+sin(a-.27)*w+.006*cos(37*a+j*Math.PI*.5),.01+.005*sin(37*a+j*Math.PI*.5));
  });
  tube(k,j===3?G:C,strand,j===3?.003:.005,185);
 }
 bud(k,-.034,1.083,.112,.032);
 for(let j=0;j<3;j++){
  const x=-.037-j*.008;
  tube(k,G,[[x,1.08,.114],[x*.7,1.003,.127],[x-.025,.97-j*.049,.128]],.002);
  bell(k,[x-.026,.959-j*.049,.128],.0123);
 }
 for(let s of [-1,1]){
   for(let j=0;j<3;j++){
    const a=(.47+j*.55)*s,x=s*(.095+.041*j);
    dot(k,j===1?G:C,[x,1.112,-.131-j*.012],[.062,.112,.048],[.41,0,-a]);
   }
 }
 // Two pairs of silk panels sweep in opposite directions as the spine turns.
 for(const s of [-1,1])for(const j of [0,1]){
   const w=18,h=28,from=k.n;
   k.add(surfaceGrid(w,h,(u,t)=>{
     const a=j?1.39+1.13*u:2.48+.76*u;
     const rise=(j?.454:.646)+.117*sin(u*3.3)+.07*u;
     const wave=.031*sin(18*u+3*t)*t,drop=rise*t;
     const r=.115+.087*(1-(1-t)**5)+(.187+j*.086)*t*t+wave;
     const sz=.04+.105*(1-(1-t)**5)+t*.196+j*.021+wave;
     return [sin(a)*r*s,1.111-drop-.035*t*sin(u*7),-.072+cos(a)*sz-.132*t*t,u];
   }),F);
   for(let i=0;i<=h;i++)for(let x=0;x<=w;x++)k.D[(from+i*(w+1)+x)*4+3]=i/h;
 }
 return k;
}
function sleeve(s){
 const k=new Kit();
 function panel(u,t,i,delta){
  const a=(u-.5)*3.45,outer=.077+.008*i+.023*t+delta;
  const d=i*.046+.064*t+.031*cos(a)-.037;
  const m=outer*cos(a);
  return [s*(.145+.705*(d+m)),1.408+.705*(m-d),-.012+outer*sin(a)];
 }
 for(let i=0;i<(s===1?4:2);i++){
   k.add(surfaceGrid(18,7,(u,t)=>panel(u,t,i,0)),i===0||i===3?K:C);
   for(const v of [.024,.93])tube(k,G,Array.from({length:14},(_,j)=>panel(j/13,v,i,.001)),.0026,18);
   for(let j=1;j<8;j++){
    const x=j/8;dot(k,i===1?P:G,panel(x,.59,i,.0016),[.0041,.006,.004], [0,0,s*.55]);
   }
 }
 if(s===1)bud(k,.214,1.42,.051,.028);
 return k;
}
export function buildOniAttire(m){
 const h=m.h;
 const uniforms={uSway:{value:new THREE.Vector4()},uRhythm:{value:new THREE.Vector4()},uFifth:{value:0},uHeat:{value:0}};
 const set=makeToonSet(surface,{uniforms,vertexDeform:sway,hero:true,outline:false,shadow:false,doubleSide:true,aData:true,sNormal:true});
 const at=(k,parent)=>{
   const geo=k.build(),mesh=new THREE.Mesh(geo,applyToonSet(geo,set));
   mesh.frustumCulled=false;parent.add(mesh);h._ownGeo.push(geo);
   return m.addGear({mesh,geo,set,setHeat:v=>{uniforms.uHeat.value=v}});
 };
 m.club=at(kanabo(),h.rig.b('handR'));
 Object.assign(m.club,{base:V(0,KANABO.headBase,0),tip:V(0,KANABO.tip,0),mid:V(0,.85,0)});
 m.club.mesh.position.copy(h.sword.group.position);m.club.mesh.quaternion.copy(h.sword.group.quaternion);
 m.club.mesh.scale.setScalar(1.22);
 m.horns=at(crown(),h._headLocalGroup());
 m.rope=at(obi(),bindGroup(h.rig,'spine'));
 for(const s of [-1,1])at(sleeve(s),bindGroup(h.rig,s===1?'uarmL':'uarmR'));
 m.drumG=m.addLoose(new THREE.Group());m.drumT=0;
 m.drums=at(beatRing(),m.drumG);
 const beat=[0,0,0,0,0];
 const prev=V();let on=false,yaw=0,bend=0,dx=0,dz=0;
 Object.assign(m.drums,{
   beat,hit(i,v=1){beat[i]=v;},
   tick(dt){
     for(let i=0;i<5;i++)beat[i]=Math.max(0,beat[i]-dt*3.55);
     uniforms.uRhythm.value.fromArray(beat);uniforms.uFifth.value=beat[4];
     const pos=h.group.position,y=h.group.rotation.y;
     if(dt>.0001&&on){
       const a=1-Math.exp(-dt*8.9),vx=pos.x-prev.x,vz=pos.z-prev.z;
       const cap=(v,k)=>Math.max(-k,Math.min(k,v));
       bend+=(cap(Math.sin(y-yaw)*.051/dt,.431)-bend)*a;
       dx+=(cap((vz*sin(y)-vx*cos(y))*.038/dt,.22)-dx)*a;
       dz+=(cap((vx*sin(y)+vz*cos(y))*.039/dt,.36)-dz)*a;
     }else if(!dt){dx=dz=bend=0;}
     uniforms.uSway.value.set(m.drumT,bend,dx,dz);
     m.drums.mesh.rotation.z=sin(m.drumT*1.37)*.045;
     yaw=y;prev.copy(pos);on=true;
   }
 });
 h.head.set.uniforms.uEyeSize.value.set(1.04,1.035);
}
