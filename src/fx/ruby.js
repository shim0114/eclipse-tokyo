// Tsubaki's rubies. Every cluster shares an optical model. The large blades
// are baked into one static buffer. Small ones keep their individual poses.
import { GU, ENV_GLSL } from '../char/toon.js';
const V=(...q)=>new THREE.Vector3(...q);

// Non-indexed faces keep their own normals. In a quadrilateral the diagonal
// is deliberately invisible. Store a local optical frame even after batching.
export class RubyCut {
 constructor(){this.xyz=[];this.cut=[];this.axisX=[];this.axisY=[];this.edges=[];}
 add({radius=1,height=2,yaw=0,lean=0,x=0,y=-1,z=0,peak=.29}={}){
  const Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(lean,yaw,lean*.4,'YXZ'));
  const X=V(radius,0,0).applyQuaternion(Q),Y=V(0,height,0).applyQuaternion(Q);
  const Z=V(0,0,radius).applyQuaternion(Q),base=V(x,y,z);
  const seed=Math.sin(x*9.1+yaw*4.9+z*1.47)*.5+.5;
  const ring=(w,t,rotation=0,jag=0,tilt=0)=>Array.from({length:8},(_,i)=>{
   const a=(i+rotation)*Math.PI/4;
   return V(w*Math.cos(a),t+jag*(i%2)+tilt*Math.sin(a+.3),w*Math.sin(a));
  });
  const add=(v,r,s,u=1)=>{
   const p=base.clone().addScaledVector(X,v.x).addScaledVector(Y,v.y).addScaledVector(Z,v.z);
   this.xyz.push(p.x,p.y,p.z);this.cut.push(v.x,v.y,v.z,seed);
   this.axisX.push(X.x,X.y,X.z);this.axisY.push(Y.x,Y.y,Y.z);this.edges.push(r,s,u);
  };
  const tri=(p,q,r)=>{add(p,1,0,0);add(q,0,1,0);add(r,0,0,1);};
  const quad=(p,q,r,s)=>{add(p,0,0);add(q,1,0);add(r,1,1);add(p,0,0);add(r,1,1);add(s,0,1);};
  const foot=ring(.39,.0,.24),baseCut=ring(.89,.28,-.08,.013);
  const girdle=ring(1,.396,0,.025),belt=ring(.964,1-peak-.022,0,.023,.023);
  const step=ring(.883,1-peak+.012,0,.023,.023);
  const star=ring(.601,1-peak*.52,.49,.014,-.009);
  const table=ring(.137,1.,.405,0,.008);
  for(let i=0;i<8;i++){
   const j=(i+1)%8;
   tri(V(0,0,0),foot[i],foot[j]);
   quad(foot[i],baseCut[i],baseCut[j],foot[j]);
   tri(baseCut[i],girdle[i],baseCut[j]);
   tri(baseCut[j],girdle[i],girdle[j]);
   // Narrow polished facets beside the broad crystal faces.
   const a=girdle[i].clone().lerp(girdle[j],.062),b=belt[i].clone().lerp(belt[j],.062);
   const f=girdle[j].clone().lerp(girdle[i],.062),g=belt[j].clone().lerp(belt[i],.062);
   const crow=(q,lift)=>{q.x*=1+lift;q.z*=1+lift;};
   crow(a,.014);crow(b,.011);crow(f,.014);crow(g,.011);
   quad(girdle[i],belt[i],b,a);quad(a,b,g,f);quad(f,g,belt[j],girdle[j]);
   // The bottom and top bevels taper the transition into the crown.
   tri(girdle[i],a,f);tri(belt[i],g,b);tri(girdle[i],f,girdle[j]);tri(belt[i],belt[j],g);
   quad(belt[i],step[i],step[j],belt[j]);
   tri(step[i],star[i],step[j]);tri(star[i],star[j],step[j]);
   quad(star[i],table[i],table[j],star[j]);
   tri(table[j],table[i],V(.036,1.023,-.021));
  }
  return this;
 }
 geometry(){
  const g=new THREE.BufferGeometry();
  for(const [name,a,n]of [['position',this.xyz,3],['aGem',this.cut,4],['aX',this.axisX,3],['aY',this.axisY,3],['aTrim',this.edges,3]])
   g.setAttribute(name,new THREE.Float32BufferAttribute(a,n));
  g.computeVertexNormals();return g;
 }
}
const vertexShader=`
attribute vec4 aGem;
attribute vec3 aX,aY,aTrim;
varying vec3 vN,vW,vTrim,vX,vY;
varying vec4 vGem;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 vW=p.xyz;vGem=aGem;vTrim=aTrim;
 vec3 n=normalMatrix*normal;
 vN=normalize(vec3(dot(n,viewMatrix[0].xyz),dot(n,viewMatrix[1].xyz),dot(n,viewMatrix[2].xyz)));
 vX=mat3(modelMatrix)*aX;vY=mat3(modelMatrix)*aY;
 gl_Position=projectionMatrix*viewMatrix*p;
}`;

const fragmentShader=ENV_GLSL+`
uniform float uTime, uGlow, uFade;
uniform vec3 uLightDir;
varying vec3 vN,vW,vTrim,vX,vY;
varying vec4 vGem;

// Trace the ray to the exit face of the octagonal body. A second set of
// planes models the pavilion. Normal bends stay sharp inside a broad facet.
void rear(vec3 p,vec3 r,out float dist,out vec3 norm,out float ridge){
 const float c=.9238795,s=.3826834;
 vec2 ax=vec2(c,s);
 dist=9.;float next=14.;norm=vec3(0.,-1.,0.);
 for(int i=0;i<2;i++){
   vec2 rhs=vec2(dot(p.xz,ax),dot(p.xz,vec2(-ax.y,ax.x)));
   vec2 dir=vec2(dot(r.xz,ax),dot(r.xz,vec2(-ax.y,ax.x)));
   vec2 entry=(vec2(c)-rhs*sign(dir))/max(abs(dir),vec2(.0001));
   vec2 mask=entry.x<entry.y?vec2(1.,0.):vec2(0.,1.);
   float t=min(entry.x,entry.y);
   next=min(next,max(entry.x,entry.y));
   if(t<dist){next=min(next,dist);dist=t;norm=vec3((mask.x*ax+mask.y*vec2(-ax.y,ax.x))*sign(dot(dir,mask)),0.).xzy;}
   else next=min(next,t);
   ax=vec2(ax.x-ax.y,ax.y+ax.x)*.70710678;
 }
 float b=r.y<0.?-p.y/min(r.y,-.0001):(1.01-p.y)/max(r.y,.0001);
 if(b<dist){next=dist;dist=b;norm=vec3(0.,sign(r.y),0.);}
 dist=max(0.,dist);ridge=exp(-17.*abs(next-dist));
}
vec3 lightbox(vec3 R){
 float a=atan(R.x,R.z),e=R.y;
 float strip=exp(-30.*abs(e-.43*sin(a*2.+.37)-.17));
 float arch=exp(-36.*abs(e+.32+.14*cos(a*3.-1.)));
 float rail=pow(max(0.,cos(7.*a)),32.)*(.84-.5*e);
 float lamp=exp(-28.*abs(e-.21*cos(a*6.+1.17)-.36));
 vec3 amb=envSample(R,.12);
 vec3 horizon=vec3(1.19,.215,.036)*(.13+arch*.9)*(.54+.43*sin(8.*a));
 vec3 shafts=vec3(.63,.79,1.13)*(strip*1.87+rail*.91);
 return amb*amb*1.64+horizon+shafts+vec3(1.01,.76,.37)*lamp*.65;
}
float rayLine(vec3 st){
 vec3 w=max(fwidth(st),vec3(.0002));
 vec3 edge=min(st,abs(1.-st));
 // The third coordinate is 1 throughout a quad.
 edge.z=st.z;
 vec3 g=1.-smoothstep(vec3(.0),w*.84,edge);
 return max(g.x,max(g.y,g.z));
}
// Narrow spectral flares break across the backs of the cut faces.
vec3 flare(float t){
 vec3 red=vec3(.9,.35,.04),green=vec3(.12,.79,.21),blue=vec3(.11,.48,.98);
 return red*exp(-95.*abs(t+.012))+green*exp(-129.*abs(t))+blue*exp(-98.*abs(t-.013));
}
float speck(vec3 p){
 p=fract(p*vec3(.1031,.1030,.0973));
 p+=dot(p,p.zyx+33.33);return fract((p.x+p.y)*p.z);
}
void main(){
 vec3 V=normalize(cameraPosition-vW),N=normalize(vN);
 float nv=clamp(dot(V,N),0.,1.);
 vec3 R=reflect(-V,N);
 float nd=dot(N,normalize(uLightDir));
 float fres=.066+.934*pow(1.-nv,4.8);
 vec3 X=normalize(vX),Y=normalize(vY),Z=normalize(cross(X,Y));
 float aspect=clamp(length(vX)/max(.0001,length(vY)),.03,1.);
 vec3 beam=refract(-V,N,.615);
 vec3 local=vec3(dot(beam,X),dot(beam,Y)*aspect,dot(beam,Z));
 float travel,fire;
 vec3 exitN;
 rear(vGem.xyz,local,travel,exitN,fire);
 vec3 back=vGem.xyz+travel*local;
 float crown=smoothstep(.73,.93,back.y),foot=1.-smoothstep(.12,.42,back.y);
 vec3 B=normalize(exitN.x*X+(exitN.y+(crown-foot)*.67)*Y+exitN.z*Z);
 vec3 bounce=reflect(beam,B);
 float trap=1.-smoothstep(.73,.82,dot(B,beam));
 vec3 absorb=exp(-vec3(.155,1.19,.791)*travel);
 vec3 spectrum=vec3(.46,.04,.148)*(.12+.32*trap);
 // Separate spectral bands emerge at slightly different angles.
 vec3 spread=(N-B)*.019;
 vec3 lamp;
 lamp.r=envSample(normalize(bounce+spread),.04).r;
 lamp.g=envSample(bounce,.04).g;
 lamp.b=envSample(normalize(bounce-spread),.04).b;
 vec3 indirect=lightbox(bounce)*.47+lamp*lamp*.71;
 float az=atan(back.x,back.z);
 float prism=sin(az*4.+back.y*3.+.8);
 float seam=back.y-.64+.19*prism+.05*back.x;
 float flash=exp(-27.*abs(seam))+.46*exp(-62.*abs(seam-.045));
 float spine=exp(-95.*abs(seam+.25));
 float bloom=pow(max(0.,cos(az*8.+1.1*back.y)),14.);
 float d=clamp(vGem.y,0.,1.);
 float pump=.89+.11*sin(uTime*2.+vGem.w*7.-d*4.);
 vec3 hot=mix(vec3(1.29,.095,.25),vec3(1.56,.551,.167),d);
 vec3 caustic=(fire*.42+flash*.71+spine*.51+bloom*.25)*hot;
 vec3 wine=mix(vec3(.089,.003,.042),vec3(.375,.009,.074),smoothstep(.05,.91,d));
 vec3 body=(wine*.47+spectrum*.37+indirect*.86+caustic)*absorb;
 body+=vec3(.37,.021,.098)*(1.-nv)*(.16+.84*d);
 body+=vec3(1.15,.069,.113)*exp(-11.*abs(d-.302))*(.6+.36*sin(az*3.5+1.3));
 // Irregular fractures and cold, steeply foreshortened folds sit
 // behind the exterior, sliding opposite to the moving reflection.
 vec3 S=normalize(vec3(back.z,.76,back.x));
 float plane=back.y-.58+.106*back.x+.134*back.z;
 float breakLine=plane+.045*abs(fract(2.41*az+.35)-.5);
 float slice=exp(-80.*abs(breakLine))+.57*exp(-196.*abs(breakLine-.029));
 float deep=smoothstep(-.22,-.011,breakLine)*(1.-smoothstep(.005,.022,breakLine));
 vec3 foil=vec3(1.81,.47,.39)*slice+flare(breakLine-.008);
 foil+=vec3(1.39,.124,.174)*deep*abs(dot(S,bounce));
 foil*=.42+.58*smoothstep(-.05,.26,prism);
 vec3 dvec=vec3(vGem.x,vGem.y/aspect,vGem.z)+local*.68;
 vec3 flecks=dvec*8.;
 float pollen=step(.92,speck(floor(flecks)))*exp(-126.*dot(fract(flecks)-.5,fract(flecks)-.5));
 vec3 pearl=vec3(1.8,1.61,1.86)*pollen;
 body+=foil*.86+pearl+vec3(.31,.115,.296)*fire*d;
 body*=uGlow*pump;
 float razor=rayLine(vTrim);
 float rim=pow(1.-nv,2.);
 vec3 edge=mix(vec3(.84,.192,.264),vec3(1.01,.814,1.27),clamp(.15+rim+nd*.43,0.,1.));
 vec3 spec=lightbox(R);
 float star=pow(max(0.,dot(R,normalize(uLightDir))),213.);
 float ribbon=R.x*.35+R.y+.42*R.z-.429;
 float streak=exp(-42.*abs(ribbon))+.5*exp(-112.*abs(ribbon+.054));
 vec3 white=vec3(1.17,1.29,1.73)*streak;
 vec3 spectrumEdge=flare(ribbon-.025)*(.55+.4*rim);
 vec3 sky=spec*(.248+fres*.82)+vec3(1.6,1.41,1.59)*star+white+spectrumEdge;
 sky+=vec3(.076,.136,.23)*smoothstep(.147,.799,R.y);
 sky+=vec3(.135,.215,.269)*smoothstep(.27,.78,abs(R.z))*rim;
 vec3 col=body+sky+edge*(.19*rim+.49*razor*(.15+min(1.36,spec.b*1.35+streak)));
 float opacity=clamp(.433+.171*min(1.,travel*.48)+.29*rim+.19*razor+.22*spec.y+.31*streak,.32,.978);
 // Limit bloom in the eye-level background. The white parry cue and
 // player action remain brighter than the stationary furnace clusters.
 vec3 surplus=max(col-vec3(.93),vec3(.0));
 col-=surplus*surplus/(surplus+.53);
 gl_FragColor=vec4(col,opacity*uFade);
}`;

export function rubyGlass(fade=1){
 return new THREE.ShaderMaterial({
  uniforms:{uTime:GU.uTime,uLightDir:GU.uLightDir,uEnvMap:GU.uEnvMap,uEnvGain:GU.uEnvGain,
   uGlow:{value:1},uFade:{value:fade}},
  transparent:true,depthWrite:false,extensions:{derivatives:true},vertexShader,fragmentShader
 });
}

// Low, oblique caustic on the stone. Brightness follows the shard's rise.
// Keep the footprint broken to avoid a second circular warning.
export function rubyCaustic(){
 return new THREE.ShaderMaterial({
  uniforms:{uTime:GU.uTime},transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
  vertexShader:`
  varying vec2 p;
  varying float power;
  void main(){
   p=uv*2.-1.;
   power=smoothstep(.05,.8,length(modelMatrix[1].xyz));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec2 p;
  varying float power;
  uniform float uTime;
  void main(){
   float r=length(p);
   float a=atan(p.x+.00001,p.y);
   float b=a*.69+.27*uTime;
   float ca=abs(sin(a*6.+r*.95))+.19*cos(a*11.3+.64*uTime);
   float flare=exp(-.9*ca*ca)*(1.-smoothstep(.2,.86,r));
   float streaks=.28*exp(-13.*abs(ca-.71))+.42*exp(-22.*abs(ca-.38));
   float spot=pow(max(0.,cos(a*3.-2.*r)),5.);
   float noise=.48+.33*sin(a*13.-r*4.)+.15*cos(b*2.9);
   float arc=exp(-31.*abs(r+.15*sin(a*6.+r)-.52));
   float refractA=exp(-26.*abs(ca-.71-.08*r))+.39*exp(-41.*abs(ca-.08-.14*r));
   vec3 c=vec3(.56,.036,.167)*flare+vec3(.41,.18,.045)*spot;
   c=c*.34+vec3(1.04,.54,.31)*streaks*noise;
   c+=vec3(.61,.16,.39)*refractA*noise*.53;
   c+=vec3(.64,.06,.18)*arc*noise*(.24+.31*spot);
   gl_FragColor=vec4(c,power*(1.-smoothstep(.27,.96,r)));
  }`
 });
}
