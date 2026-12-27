// Hibana · light-silk bolero, layered racing silks and lacquered ear cuffs.
// The body and trim share a single clock and palette; her shell is fitted to
// the same sculpt that drives the original animation and collision rig.
import { Atelier, grid, plate, shellOf, trunkOf, limbsOf, ease, tube } from './rival_atelier.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { Kit, kitMesh, disposeSet } from './boss_gear.js';

const palette=[
 {c:[.033,.034,.068],spec:.26,metal:.2},
 {c:[.942,.675,.302],spec:.72,metal:.66},
 {c:[.145,.731,.903],emis:[.102,1.45,1.85],heat:1.45,pulse:true},
 {c:[.854,.885,.983],spec:.35,metal:.22},
 {c:[.159,.197,.311],spec:.6,metal:.58},
 {c:[1.,.439,.115],emis:[1.1,.33,.041],pulse:true}
];
const shellShine=`
 vec3 V=normalize(cameraPosition-vW);
 float f=pow(1.-abs(dot(N,V)),2.);
 gRough=.26;gReal=.43;
 s.emis+=vec3(.106,.197,.281)*f;
 s.emis+=vec3(.281,.421,.456)*pow(abs(dot(N,normalize(vec3(-.34,.86,.27)))),23.)*.4;
`;
export function fireflyHeadset(){
 const k=new Kit();
 for(const sign of [-1,1]){
  const point=(x,y,z)=>[sign*x,y,z];
  const blade=(q,i)=>k.add(plate(q.map(a=>point(...a)),.004,.003),i,{ow:.6});
  // Two swept-back ear fins, lapped around the root of each twin tail.
  blade([[.064,1.699,.039],[.095,1.762,.01],[.174,1.824,-.048],[.144,1.713,.012],[.087,1.675,.056]],0);
  blade([[.081,1.705,.049],[.103,1.756,.022],[.165,1.81,-.022],[.136,1.725,.025]],1);
  blade([[.092,1.708,.055],[.114,1.755,.025],[.157,1.798,-.005],[.133,1.731,.035]],4);
  blade([[.122,1.749,.046],[.154,1.792,.009],[.134,1.735,.04]],2);
  blade([[.11,1.68,.006],[.154,1.732,-.059],[.206,1.764,-.16],[.166,1.674,-.077]],0);
  blade([[.112,1.681,.016],[.187,1.745,-.106],[.15,1.693,-.034]],3);
  for(const [slot,r,w,x]of [[0,.044,.037,.101],[1,.039,.006,.12],[4,.036,.009,.125],[0,.029,.008,.132]]){
   k.add(new THREE.CylinderGeometry(r,r,w,28),slot,{at:point(x,1.64,-.009),rot:[0,0,Math.PI/2],ow:.48});
  }
  for(const [r,w,x,i]of [[.025,.0025,.137,2],[.015,.0012,.137,1]]){
   k.add(new THREE.TorusGeometry(r,w,6,26),i,{at:point(x,1.64,-.009),rot:[0,Math.PI/2,0],ow:.06});
  }
  k.add(new THREE.OctahedronGeometry(.011),2,{at:point(.136,1.64,-.009),scale:[.35,1,.68]});
  for(const [x,y,z,slot] of [[.111,1.679,.043,1],[.114,1.679,.052,2]]){
   k.add(new THREE.TorusGeometry(.021,.0023,6,32),slot,{at:point(x,y,z),rot:[-.36,.11,0],ow:.29});
  }
  // A folded hair ribbon silhouettes her even with all emission disabled.
  for(const [j,dist] of [[0,.125],[1,.132]]){
   const a=point(dist,1.681-j*.008,.046+j*.021);
   k.add(tube([a,point(.13,1.638,.029+j*.022),point(.137,1.58,.018+j*.018),point(.133+j*.006,1.546-j*.025,.02+j*.018)],.0013,false,20),1);
   k.add(new THREE.OctahedronGeometry(.0075),j?2:1,{at:point(.133+j*.006,1.546-j*.025,.02+j*.018),scale:[.51,2.34,.47]});
  }
 }
 const km=kitMesh(k,palette,{glsl:shellShine,outlineW:.0007,shadow:false});
 return km;
}
export function fireflyPod(shared){
 if(shared)return {mesh:shared.mesh.clone(),set:shared.set,geo:shared.geo};
 const k=new Kit();
 const lens=(z,r,d,slot)=>k.add(new THREE.SphereGeometry(1,18,12),slot,{at:[0,0,z],scale:[r,r,d]});
 lens(-.03,.071,.172,0);lens(.101,.061,.098,4);lens(.139,.047,.096,0);lens(.218,.031,.051,2);
 for(const [z,r,w,i]of [[-.098,.069,.004,1],[-.036,.073,.003,2],[.062,.063,.004,1],[.16,.047,.003,2],[.219,.032,.002,1]])
  k.add(new THREE.TorusGeometry(r,w,6,28),i,{at:[0,0,z]});
 for(const s of [-1,1]){
  const petal=(q,i)=>k.add(plate(q.map(([x,y,z])=>[x*s,y,z]),.008,.006),i);
  petal([[.037,.026,.184],[.089,.032,.041],[.181,.129,-.19],[.112,.015,-.144],[.032,-.049,-.07]],0);
  petal([[.059,.035,.15],[.087,.028,.081],[.165,.113,-.14],[.097,.037,-.064]],3);
  petal([[.059,.015,.162],[.123,.044,-.044],[.082,-.013,.032]],1);
  petal([[.039,-.013,.108],[.129,-.076,-.071],[.21,-.133,-.23],[.083,-.063,-.161]],4);
  k.add(tube([[.048*s,.021,.17],[.074*s,.036,.078],[.137*s,.083,-.06],[.189*s,.138,-.195]],.0036),2);
  k.add(tube([[.038*s,-.031,.145],[.064*s,-.068,-.018],[.109*s,-.08,-.139]],.003),5);
 }
 return kitMesh(k,palette,{glsl:shellShine,outlineW:.0008});
}
const paint=`
uniform float uCostumePhase;
const vec3 ink=vec3(.034,.033,.072), lilac=vec3(.143,.153,.235), pearl=vec3(.893,.905,.94);
const vec3 gold=vec3(.972,.692,.304), blue=vec3(.034,.243,.31), ice=vec3(.113,1.41,1.73);
float stripe(float x,float width){float aa=max(.0003,fwidth(x));return 1.-smoothstep(width-aa,width+aa,abs(x));}
float span(float a,float b,float v){return stripe(v-(a+b)*.5,(b-a)*.5);}
`;
const fabric=paint+`
Surf surface(vec3 p,vec3 N){
 Surf s;s.base=ink; s.skin=0.;s.rim=.8;s.shadow=0.;s.gloss=45.;s.spec=.126;s.emis=vec3(0.);
 float x=abs(p.x),y=p.y,z=p.z;
 float puls=.68+.16*sin(uTime*4.-p.y*16.)+.19*uCostumePhase;
 float arm=(x-.15-(y-1.408))*.707;
 float rad=length(vec2((x-.15+y-1.408)*.707,z+.012));
 float front=smoothstep(.02,.06,z);
 float edge=1.-abs(dot(N,normalize(cameraPosition-vW)));
 float wire=0.;
 bool bare=false;
 if(arm>-.043&&rad<.081){
  if(arm>.459)bare=true;
  else{
   s.base=mix(ink,blue,.46*smoothstep(.294,.438,arm));
   float seam=arm+.3*z;
   s.base=mix(s.base,gold,stripe(seam-.177,.0035)+stripe(arm-.442,.004));
   wire=stripe(arm-.432,.0019);
  }
 }else if(y>1.114){
  // Shaped single-shoulder silk. The cream panel follows the dart across
  // the chest, gold-welted along the bias.
  float a=1.34+.44*p.x+.017*cos(x*17.);
  float neck=1.4+.23*p.x+.18*x;
  float cut=y-a;
  if(y>neck&&front>.3||y>1.455||y<1.165)bare=true;
  else{
   float bias=1.244+.48*p.x+.036*cos(x*23.);
   s.base=mix(ink,blue,smoothstep(.045,.161,x));
   s.base=mix(s.base,pearl,span(bias,neck,y));
   s.base=mix(s.base,gold,stripe(y-bias,.0033)+stripe(y-neck,.005)+stripe(y-1.17,.004));
   s.base=mix(s.base,ink,stripe(cut,.002)*.4);
   wire=stripe(y-bias+.012,.0017)+stripe(y-1.183,.0012);
   float jac=cos((p.y-p.x)*114.)*cos((p.y+p.x)*114.);
   s.base*=.969+.027*jac;
  }
 }else{
  float hem=.803+.031*smoothstep(.03,.19,x)+.004*front;
  float top=p.x>0.?.632:.399;
  top+=.44*(x-.082)+.064*z;
  if(y>hem){
   float band=1.048+.38*p.x;
   float seam=abs(p.x)-.15+.09*(1.04-y);
   s.base=mix(ink,lilac,smoothstep(.0,.105,x)*.31);
   s.base=mix(s.base,blue,smoothstep(-.025,.0,seam));
   s.base=mix(s.base,ink*.62,stripe(y-band,.018));
   s.base=mix(s.base,gold,stripe(y-hem-.01,.0025)+stripe(y-1.104,.002)+stripe(y-band-.017,.002));
   wire=stripe(seam+.01,.0019)+stripe(y-band+.017,.0018);
  }else if(p.x>0.&&abs(y-.736)<.02){
   s.base=mix(ink,gold,stripe(abs(y-.736)-.016,.002));
   wire=stripe(y-.736,.0022);
  }else if(y>top)bare=true;
  else{
   float seam=abs(x-.092)-.017-.019*pow(abs(y-.26)*2.,.72);
   s.base=mix(ink,blue,.58*smoothstep(-.013,.004,seam));
   s.base=mix(s.base,pearl,front*(1.-smoothstep(-.01,.003,seam))*span(.161,.384,y));
   s.base=mix(s.base,gold,stripe(y-top+.009,.004)+stripe(y-.241,.003)+stripe(y-.072,.003));
   s.base=mix(s.base,ink*.52,1.-smoothstep(.044,.054,y));
   wire=stripe(seam,.0017)*front+stripe(y-top+.02,.0014)+stripe(y-.059,.002);
   gRough=.32;gReal=.36;
  }
 }
 // Keep her jacket, boots and gold trim over an opaque blue lining.
 if(bare && (y>1.4 || (arm>.459 && rad<.081))){
  s.base=vec3(1.,.886,.835);s.skin=1.;s.spec=.024;s.rim=.68;
 }else{
  if(bare) s.base=mix(ink,lilac,.40+.025*cos(y*307.));
  s.emis=ice*wire*puls+vec3(.06,.12,.163)*edge*edge;
  gSoftSpec=.67;
 }
 return s;
}`;
const trim=paint+`
Surf surface(vec3 p,vec3 N){
 Surf s; s.skin=0.;s.rim=.6;s.shadow=.01;s.gloss=57.;s.spec=.225;s.emis=vec3(0.);
 float k=vData.x, u=vData.y, v=vData.w;
 float edge=1.-abs(dot(N,normalize(cameraPosition-vW)));
 float puls=.65+.21*sin(uTime*3.65-v*6.28)+uCostumePhase*.17;
 s.base=ink;
 if(k<.5){s.base=mix(ink,lilac,.1+.32*edge);gRough=.38;gReal=.28;}
 else if(k<1.5){s.base=gold;gMetal=.65;gReal=.44;gRough=.22;s.spec=.61;}
 else if(k<2.5){s.base=blue;s.emis=ice*puls;gReal=.02;}
 else if(k<3.5){s.base=pearl;gReal=.156;s.spec=.11;}
 else if(k<4.5){s.base=mix(ink,blue,.3+.56*v);gReal=.23;gMetal=.19;}
 else if(k<5.5){
   s.base=mix(ink,blue,smoothstep(.3,1.,v)*.77);
   float edge2=stripe(u-.093,.011)+stripe(u-.893,.011);
   s.base=mix(s.base,gold,edge2);
   s.emis=ice*puls*stripe(u-.14,.009);
   s.emis+=ice*.51*pow(max(0.,cos(u*23.+v*9.-uTime*1.25)),12.)*v;
 }else{
  s.base=blue; s.emis=ice*(.14+1.31*pow(edge,2.))*puls;
  s.spec=.8;gReal=.34;gMetal=.37;
 }
 s.emis+=vec3(.08,.18,.24)*edge*edge*.59;
 return s;
}`;
const pi=Math.PI, sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
export function tailor(h){
 const {rig,body}=h, geo=body.mesh.geometry, I=rig.index, T=trunkOf(geo),L=limbsOf(geo);
 const uniforms={uCostumePhase:{value:0}};
 const old=body.set;
 body.set=makeToonSet(fabric,{hero:true,skinning:true,uniforms});
 body.set.uniforms.uOutlineW.value=.0008;
 body.mesh.material=applyToonSet(geo,body.set);h.sets[h.sets.indexOf(old)]=body.set;disposeSet(old);
 const k=new Atelier(rig,h.pal,trim,uniforms,'hibana-light-silk');
 const bone=name=>()=>[[I[name],0,0,0],[1,0,0,0]];
 const torso=(x,y)=>{const c=ease(1.14,1.29,y),w=1-ease(1.04,1.16,y);return [[I.hips,I.spine,I.chest,0],[w,(1-w)*(1-c),(1-w)*c,0]]};
 const chest=bone('chest'),hips=bone('hips');
 const rows=T.rows(sample(23,t=>1.162+.241*t),[.012,.012,.009],2.7,y=>2.83+2.22*ease(1.18,1.265,y)*(1-ease(1.34,1.397,y)));
 for(const r of rows)if(r[0]>1.338)r[1]=Math.min(.153,r[1]);
 const shell=shellOf(rows,2.7);
 for(const sign of [-1,1]){
  const side=sign>0?'L':'R',sh=rig.baseBind[I['uarm'+side]],arm=L.arm(sign,sh),upper=bone('uarm'+side),wrist=bone('farm'+side);
  // Loop the opening back on itself at the shoulder. Piping samples
  // exactly the same surface, even along the turned hem.
  const panel=(u,v)=>{
   const y=1.17+.226*v;
   const gap=.88+.105*Math.sin(v*pi)-.11*v+.12*sign;
   const a=gap+(pi-gap)*u;
   return shell.at(a*sign,y,.016*(1-v)**4+.0025*Math.cos(14*a));
  };
  k.add(grid(24,38,panel,sign<0),0,torso);
  for(const [u,r,i]of [[0,.003,1],[.023,.0013,2],[.18,.0014,4]])k.line(sample(15,v=>panel(u,v)),i,torso,r);
  k.line(sample(17,u=>panel(u,0)),1,torso,.002);
  const collar=(u,v)=>{
   const a=.96+u*(pi-.96);
   const r=.088+.031*Math.pow(v,1.3);
   return [Math.sin(a)*r*sign,1.388+.044*v+.046*v*(1-Math.cos(a))*.5,-.014+Math.cos(a)*r*.91];
  };
  k.add(grid(10,28,collar,sign<0),4,chest);
  k.line(sample(18,u=>collar(u,1)),1,chest,.0023);
  k.line(sample(18,u=>collar(u,.82)),2,chest,.0016);
  const flare=(u,v)=>arm(-.025+.193*v,(-.53+u*3.03),.009+.017*Math.sin(pi*v)+.006*ease(.76,1,v)+.002*Math.sin(u*17+v*4));
  k.add(grid(12,23,flare,sign<0),sign>0?3:0,upper);
  for(const [v,i,r] of [[.91,1,.003],[.84,2,.0013],[1,0,.003]])k.line(sample(17,u=>flare(u,v)),i,upper,r);
  for(const u of [.04,.46,.59,.9])k.line(sample(11,v=>flare(u,v)),u===.59?2:1,upper,.0012);
  for(const [t,slot,r] of [[.361,1,.0035],[.419,1,.003],[.405,2,.002]]) k.line(sample(30,u=>arm(t,u*2*pi,.005)).slice(1),slot,wrist,r,true);
  const cuff=(u,v)=>arm(.37+v*.059+Math.sin(pi*u)*.037,.24+u*2,.009+Math.sin(u*pi)*.006);
  k.add(grid(8,17,cuff,sign<0),4,wrist);
  k.line(sample(14,v=>cuff(.46,v)),2,wrist,.0024);
  // Each side opens into four individually folded panels over the hip.
  for(let j=0;j<4;j++){
   const panel=(u,v)=>{
    const a=.8+j*.607+u*.643-.218*v;
    let y=1.075-v*(.263+j*.073+.041*u+.063*(sign>0?1:0));
    const r=.142+.076*Math.sin(1.55*v)+.011*Math.sin(u*pi)+.043*v*v;
    return[sign*Math.sin(a)*r,y,Math.cos(a)*r-.023-.138*v*v];
   };
   const skirt=(x,y,z)=>{const t=Math.min(.66,ease(.995,.69,y)*.74)*(1-ease(.02,-.21,z));return [[I.hips,I['thigh'+side],0,0],[1-t,t,0,0]]};
   k.add(grid(19,9,panel,sign>0),j===1?5:0,skirt);
   k.line(sample(12,u=>panel(u,1)),j%2===0?1:2,skirt,.002);
   k.line(sample(15,v=>panel(0,v)),j===0?2:1,skirt,.0016);
  }
  const foot=L.leg(sign),shin=bone('shin'+side);
  const boot=(u,v)=>foot((u-.5)*.117,.153+v*.24-.067*Math.abs(u-.5),.006+Math.sin(pi*u)*.008);
  k.add(grid(13,17,boot,sign<0),0,shin);
  for(const [u,i]of [[0,1],[.95,2],[.5,4]])k.line(sample(10,v=>boot(u,v)),i,shin,.00175);
  k.line(sample(10,u=>boot(u,1)),1,shin,.0021);
 }
 const bel=shellOf(T.rows(sample(11,u=>1.017+.093*u),.007,2.6),2.6);
 const band=(u,v)=>bel.at(u*pi*2,1.044+.045*v+.02*Math.sin(2*pi*u));
 k.add(grid(6,72,band),0,torso);
 for(const v of [0,1])k.line(sample(40,u=>band(u,v)).slice(1),1,torso,.0025,true);
 const buckle=bel.at(.28,1.074,.009);
 k.ball(buckle,[.036,.036,.009],1,torso);k.ball([buckle[0],buckle[1],buckle[2]+.005],[.029,.029,.01],0,torso);
 k.gem([buckle[0],buckle[1],buckle[2]+.018],.014,6,torso);
 for(let j=0;j<2;j++)k.line(sample(30,u=>bel.at(.3+u*1.42,1.049,.023+.015*Math.sin(pi*u)).map((p,i)=>i===1?p-(.072+j*.023)*Math.sin(u*pi):p)),j?2:1,hips,.00135);
 const choker=(u,v)=>[.054*Math.sin(2*pi*u),1.454+v*.028,-.009+.056*Math.cos(2*pi*u)];
 k.add(grid(4,38,choker),0,chest);
 k.line(sample(30,u=>choker(u,.26)).slice(1),1,chest,.00175,true);
 k.gem([0,1.455,.052],.012,1,chest);k.gem([0,1.455,.057],.009,6,chest);
 const out=k.finish();
 h.group.add(out.mesh);h.sets.push(out.set);h._ownGeo.push(out.geometry);h.garments.push(out);
}
