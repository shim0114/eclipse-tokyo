// The Emperor stands on a film of water above basalt. A projected Earth
// and its moving terminator sit beyond the horizon, separate from the halo.
import {GU,makeEnvTexture} from '../char/toon.js';
import { impacts, strikeGLSL } from '../fx/impact_light.js';
const T=THREE;
const noise=`
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float field(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float drift(vec2 p){
  mat2 a=mat2(1.76,-1.293,1.293,1.76);float v=0.;
  v+=.535*field(p); p=a*p;v+=.26*field(p);p=a*p;
  v+=.132*field(p);p=a*p;v+=.069*field(p);return v;
}`;
const skyFrag=`
uniform float clock,night;
varying vec3 eye;
${noise}
void main(){
 vec3 d=normalize(eye);float h=max(d.y,0.);
 // The third crown occludes the sun. Ease the occultation with the
 // same clock as the water, so its reflection and the sky stay in step.
 float total=smoothstep(.24,.96,night);
 vec3 sun=normalize(vec3(-.56,.117+.056*total,.807));
 float dist=length(d-sun);
 float glow=1./(1.+dist*dist*8.);
 float stripe=exp(-h*9.);
 vec3 mist=mix(vec3(.633,.746,.85),vec3(.23,.252,.425),night);
 vec3 top=mix(vec3(.027,.112,.274),vec3(.014,.011,.069),night);
 vec3 sky=mix(top,mist,exp(-3.47*h));
 sky+=vec3(1.8,1.07,.462)*stripe*glow*(1.-.68*total);
 sky+=vec3(1.17,.85,.363)*(.69*exp(-dist*18.)+3.*exp(-dist*82.))*(1.-.7*total);
 vec2 mp=(d.xz/(h+.07))*vec2(1.9,.84)+clock*.0022;
 float cloud=drift(mp);
 sky+=vec3(.87,.866,.85)*smoothstep(.53,.89,cloud)*(.75+.25*stripe)*(1.-night*.55);
 vec2 starUV=d.xy*412.+d.zy*173.;
 float s=hash(floor(starUV));
 sky+=smoothstep(.986,1.,s)*exp(-49.*dot(fract(starUV)-.5,fract(starUV)-.5))*smoothstep(.07,.35,h)*1.9;
 // Pale blue limb, dark continents and a broken layer of high cloud.
 vec3 axis=normalize(vec3(.34,.326,1.));
 vec3 right=normalize(cross(vec3(0,1,0),axis));
 vec2 uv=vec2(dot(d,right),dot(d,cross(axis,right)))/.299;
 float r=length(uv);
 if(dot(axis,d)>0.){
   float z=sqrt(max(0.,1.-r*r));
   vec3 n=vec3(uv,z);
   float light=smoothstep(-.08,.27,dot(n,normalize(vec3(-.86,.28,-.3-.3*night))));
   vec2 map=vec2(atan(n.x,max(.0001,n.z)),asin(clamp(n.y,-1.,1.)));
   float land=drift(map*4.+vec2(3.1,4.));
   float veil=drift(map*vec2(12.,21.)+.43*sin(map.yx*8.)+clock*.004);
   vec3 water=mix(vec3(.047,.28,.63),vec3(.33,.43,.42),smoothstep(.48,.542,land));
   water=mix(water,vec3(.94,1.18,1.38),smoothstep(.46,.774,veil));
   vec3 globe=mix(top*1.09,water,light);
   globe+=vec3(.32,.672,1.05)*pow(max(.0,1.-z),3.)*(.4+light);
   float haze=1.-smoothstep(.015,.31,h);
   sky=mix(sky,mix(globe,sky,haze*.76),1.-smoothstep(.996,1.003,r));
   sky+=vec3(.193,.519,1.01)*exp(-abs(1.-r)*54.)*(.326+light);
 }
 if(dist<.65&&total>.001){
    vec3 tangent=normalize(cross(sun,vec3(0,1,0)));
    vec2 dir=vec2(dot(d,tangent),dot(d,cross(tangent,sun)));
    float rad=length(dir),center=.102*total;
    vec2 uv=dir/max(.0001,rad);
    float rim=abs(rad-center);
    float fibres=field(uv*66.+rad*5.-clock*.094);
    float flare=drift(uv*7.+clock*.066);
    vec3 fire=vec3(1.75,.67,.214)*(.68+.32*fibres);
    sky+=total*fire*exp(-rim*(13.+54.*flare))*(.15+.61*fibres);
    sky=mix(sky,vec3(.012,.014,.032)+vec3(.048,.023,.015)*exp(-rim*33.),total*(1.-smoothstep(center-.002,center+.001,rad)));
    sky+=total*fire*(2.8*exp(-rim*430.)+.35*exp(-rim*93.));
 }
 // Fractured ridges stay low enough to leave the sky open while locked on.
 for(int j=0;j<3;j++){
   float k=float(j);
   vec2 m=d.xz*(8.+k*6.)+vec2(3.,8.)*k;
   float peaks=drift(m)*.89+.11*field(m*15.);
   float line=(.024+.112*peaks*peaks)/(1.+k*.6);
   vec3 stone=mix(mist,top,.26+.20*k)+vec3(.94,.61,.32)*glow*(1.-k*.22);
   // Eroded shoulders catch the last light along the distant rim.
   float frost=smoothstep(.57,.81,field(d.xz*105.+h*35.));
   float facet=field(m*7.+h*vec2(37.,-29.));
   stone+=(frost*.076+facet*.034)*(1.-night*.65);
   stone+=vec3(1.,.72,.51)*(.1+.53*glow)*(.32+.68*frost)*exp(-abs(line-h)*(142.+206.*facet));
   sky=mix(sky,stone,1.-smoothstep(line-.001,line+.001,d.y));
 }
 gl_FragColor=vec4(sky,1.);
}`;
const seaFrag=`
varying vec3 world;varying vec4 ray;
uniform float clock,night,reflectOn;
uniform vec3 sovereign;
uniform sampler2D image;
uniform vec4 seal[8];
${noise}
${strikeGLSL}
float edge(float r,float w){return 1.-smoothstep(w,w+max(.002,fwidth(r)),abs(r));}
void main(){
 vec2 p=world.xz;
 float r=length(p),a=atan(p.y,p.x);
 vec3 V=normalize(cameraPosition-world);
 float water=field(vec2(p.x*2.,p.y*8.-clock*.49))-.5;
 float crest=field(p*2.77+clock*.37)-.5;
 float fres=pow(1.-clamp(V.y,0.,1.),4.);
 vec3 base=vec3(.025,.054,.106)+vec3(.03,.061,.081)*drift(p*.4);
 vec3 reflected=mix(vec3(.21,.35,.54),vec3(.34,.246,.214),night);
 if(reflectOn>.5&&ray.w>0.){
   vec2 uv=ray.xy/ray.w+vec2(crest,water)*(.003+.011*fres);
   reflected=texture2D(image,clamp(uv,.001,.999)).rgb;
 }
 base+=impactReflection(world,normalize(vec3(crest*.042,1.,water*.038)),V,.9);
 base+=reflected*(.326+.52*fres)*(.973+.106*water);
 vec3 gold=vec3(1.75,1.06,.431);
 // Lacquer and chased gold: five nested arcs and a sixteen-petal crest.
 float fan=cos(16.*a);
 float petal=2.47+.677*fan;
 float ink=edge(r-petal,.018)+edge(r-petal-.085,.009);
 ink+=edge(r-3.41,.012)+edge(r-3.54,.022);
 ink+=edge(r-9.22,.012)+.55*edge(r-9.52,.014);
 ink+=edge(r-9.36,.087)*edge(sin(96.*a),.104);
 float rim=edge(r-15.95,.028)+edge(r-16.12,.012)+.5*edge(r-15.56,.016);
 float div=edge(sin(24.*a)*r,.010)*smoothstep(3.48,3.72,r);
 base+=gold*(ink*.292+rim*.709+div*.068);
 // Fine capillary rings radiate from the hovering mantle and retreat
 // in the third form. They never use the red reserved for damaging areas.
 float wake=length(p-sovereign.xy);
 float ripple=sin(9.8*wake-4.6*clock+.67*water);
 base*=1.-sovereign.z*.43*(1.-smoothstep(.3,2.7,wake));
 base+=sovereign.z*vec3(.26,.22,.15)*max(.0,ripple)*exp(-abs(wake-1.86)*1.11)*(.3+.7*night);
 base+=vec3(.53,.722,.81)*(.104+.09*crest)*exp(-abs(r-16.)*1.34);
 base=mix(base,reflected*.91,smoothstep(17.,48.,r));
 for(int i=0;i<8;i++)if(seal[i].w>=0.){
    float ring=length(p-seal[i].xy)/max(.01,seal[i].z),t=seal[i].w;
    float fill=(1.-smoothstep(.96,1.,ring))*(.165+.29*t);
    base+=vec3(2.92,.112,.041)*(edge(ring-1.,.013)+.65*edge(ring-t,.018)+fill);
 }
 gl_FragColor=vec4(base,1.);
}`;
export function imperialSea(G){
 const root=new T.Group();root.name='imperial-sea';
 const tele=Array.from({length:8},()=>new T.Vector4(0,0,0,-1));
 const u={sovereign:{value:new T.Vector3()},clock:{value:0},night:{value:0},seal:{value:tele},image:{value:null},reflectOn:{value:0},mirror:{value:new T.Matrix4()},...impacts};
 const sky=new T.Mesh(new T.SphereGeometry(600,64,40),new T.ShaderMaterial({
  uniforms:u,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 eye;void main(){eye=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,fragmentShader:skyFrag}));
 sky.frustumCulled=false;sky.renderOrder=-70;root.add(sky);
 const floor=new T.Mesh(new T.PlaneGeometry(480,480),new T.ShaderMaterial({
  uniforms:u,vertexShader:`uniform mat4 mirror;varying vec4 ray;varying vec3 world;void main(){vec4 w=modelMatrix*vec4(position,1.);world=w.xyz;ray=mirror*w;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:seaFrag}));
 floor.rotation.x=-Math.PI/2;floor.layers.set(1);root.add(floor);
 const env=makeEnvTexture((c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  for(const [p,col] of [[0,'#294979'],[.38,'#94c4f8'],[.51,'#ffefd0'],[.55,'#5a748b'],[1,'#1b222d']])g.addColorStop(p,col);
  c.fillStyle=g;c.fillRect(0,0,w,h);
 });
 const st={root,arena:16,groundY:0,cx:0,cz:0,name:'regalia',duelArena:true,wet:true,builtQ:G.qname,tele,
  setReflection(refl){u.reflectOn.value=+(!!refl?.enabled&&!!refl.rt);if(u.reflectOn.value){u.image.value=refl.rt.texture;u.mirror.value.copy(refl.texMat)}},
  applyMood(){
   GU.uGroundY.value=0;GU.uLightDir.value.set(-.52,.7,.55).normalize();GU.uLightCol.value.setRGB(1.09,1.02,.955);
   GU.uShadeCol.value.setRGB(.552,.626,.816);GU.uSkinShade.value.setRGB(.94,.77,.829);
   GU.uRimDir.value.set(-.6,.3,-.6).normalize();GU.uRimDir2.value.set(.8,.25,-.3).normalize();
   GU.uRimCol.value.setRGB(1.24,.87,.51);GU.uRimCol2.value.setRGB(.4,.73,1.07);
   GU.uEnvMap.value=env;GU.uEnvGain.value=.9;GU.uShadowAlpha.value=.55;
   GU.uFogDensity.value=.003;GU.uFogCol.value.setRGB(.435,.58,.75);
   if(G.refl)G.refl.fresh=false;
  },
  addTele(x,z,r){const q=tele.find(x=>x.w<0)||tele[0];q.set(x,z,r,0);return q},
  freeTele(q){if(q)q.w=-1},clearTele(){tele.forEach(q=>q.w=-1)},
  update(dt,t){
    u.clock.value=t;
    const boss=G.flow?.boss;
    const phase=boss?.phase,level=phase===2?1:phase===1?.18:0;
    u.night.value+=(level-u.night.value)*(1-Math.exp(-dt*1.4));
    if(boss?.pos)u.sovereign.value.set(boss.pos.x,boss.pos.z,Math.max(0,1-(boss.deadT||0)-(boss.flight?.height||0)));
    else u.sovereign.value.z=0;
  },
  dispose(){for(const a of [sky,floor]){a.geometry.dispose();a.material.dispose()}env.dispose()}
 };
 return st;
}
