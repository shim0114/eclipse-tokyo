// Tsubaki's falling jewels. The duel controller owns time and damage.
// Four instanced batches share the same target and clock all the way down.
import {RubyCut,rubyGlass} from './ruby.js';

const T=THREE;
const strikes=`
attribute vec4 target; // world x,y,z, radius
attribute vec4 clock;  // elapsed, warning, heavy, azimuth
`;
const flight=strikes+`
float since(){return clock.x-clock.y;}
float descent(){
 float k=clamp(clock.x/max(.001,clock.y),0.,1.);
 return (7.7+clock.z*.9)*(1.-k)*(.89+.38*k);
}
vec2 slope(){return vec2(cos(clock.w),sin(clock.w))*(.109+.058*clock.z);}
float sizeOfGem(){return clamp(target.w,.52,1.15)*.245+.072*clock.z;}
float lengthOfGem(){return .86+2.69*sizeOfGem()+.33*clock.z;}
vec3 axisPoint(float y){return target.xyz+vec3(slope().x,1.,slope().y)*y;}
`;
const sealVS=strikes+`
varying vec2 q;
varying vec4 mark;
void main(){
 q=position.xy;
 mark=vec4(clock.x-clock.y,clamp(clock.x/max(.001,clock.y),0.,1.),clock.z,clock.w);
 vec3 p=target.xyz+vec3(q.x*target.w,.047,q.y*target.w);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const sealFS=`
varying vec2 q;
varying vec4 mark;
float band(float v,float w){return 1.-smoothstep(w,w+max(.001,fwidth(v)*.74),abs(v));}
void main(){
 float r=length(q);if(r>1.)discard;
 float a=atan(q.y,q.x+.0001)+mark.w,h=mark.x,k=mark.y;
 float petal=.5+.5*cos(5.*a);
 float lobe=.38+.32*petal;
 float core=exp(-13.*r);
 vec3 ruby=vec3(1.,.012,.052),pink=vec3(1.54,.219,.294),ice=vec3(1.91,.761,.696);
 // The outer rim is the hit boundary. Only the inner clock contracts.
 float rim=band(r-.977,.019),ring=band(r-(.859-.756*k),.013);
 float leaf=band(r-lobe,.008)+.55*band(r-.862*lobe,.006);
 float urgency=smoothstep(.6,1.,k);
 float glint=pow(petal,10.)*smoothstep(.72,.98,r);
 vec3 c=ruby*(.098+.138*k+.27*exp(-12.*(1.-r))+.091*petal);
 c+=pink*(.71*rim+.42*ring+.62*core+.36*glint);
 c+=mix(ruby,pink,mark.z)*leaf*(.21+.24*mark.z);
 c+=ice*urgency*(.57*ring+.22*rim+.56*core);
 c*=1.-smoothstep(0.,.048,h);
 if(h>=0.){
   float front=1.-exp(-21.*h);
   c+=ice*exp(-29.*abs(r-front)-12.*h);
   c+=pink*(1.48+mark.z)*exp(-3.9*r-17.*h);
   c+=ruby*exp(-8.*h)*(.69*leaf+.32*rim)*(.38+.62*petal);
 }
 gl_FragColor=vec4(c*(1.-smoothstep(.15,.36,h)),1.);
}`;

// Transform the same optical frame as the ruby garden. The table is at
// the bottom, so its point reaches the exact centre on the impact frame.
const cutVS=flight+`
attribute vec4 aGem;
attribute vec3 aX,aY,aTrim;
varying vec3 vN,vW,vTrim,vX,vY;
varying vec4 vGem;
void main(){
 float h=since();
 if(h>.086){gl_Position=vec4(2.,2.,2.,1.);return;}
 float shrink=1.-smoothstep(.0,.09,h);
 float width=sizeOfGem()*shrink,height=lengthOfGem()*shrink;
 float spin=clock.w+clock.x*4.9;
 vec3 Y=normalize(target.xyz-axisPoint(1.));
 vec3 Z=normalize(cross(vec3(cos(spin),0.,sin(spin)),Y)),X=cross(Y,Z);
 vec3 tip=axisPoint(descent());
 vec3 world=tip+X*width*aGem.x+Y*height*(aGem.y-1.023)+Z*width*aGem.z;
 // Fade the gem as a whole when it crosses the camera. Its fixed mark
 // on the floor stays visible, even directly under the camera.
 float nearLens=smoothstep(.95,3.4,distance(cameraPosition.xz,tip.xz));
 if(nearLens<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
 world=mix(tip,world,vec3(nearLens,.5+.5*nearLens,nearLens));
 vW=world;vGem=aGem;vTrim=aTrim;
 vX=X*width;vY=Y*height;
 vN=normalize(X*normal.x+Y*(width/height)*normal.y+Z*normal.z);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;

// A translucent red wake, a pair of fine corkscrew filaments and small
// splinters of light. The central ruby remains visible through the haze.
const wakeVS=flight+`
attribute vec3 streak;
varying vec3 q;
varying float shine;
void main(){
 float h=since(),kind=streak.x,seed=streak.y;
 float angle=clock.w+seed*6.283;
 vec2 radial=vec2(cos(angle),sin(angle));
 vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
 vec3 p;
 q=vec3(uv,kind);
 float t=max(0.,h);
 float w=sizeOfGem();
 if(kind<1.5){
  if(h>.14){gl_Position=vec4(2.,2.,2.,1.);return;}
  float y=uv.y;
  float distanceUp=y*(3.6+clock.z*1.38)+t*2.;
  p=axisPoint(descent()+distanceUp);
  if(kind>.5){
   float a=angle-4.8*y+clock.x*4.;
   p.xz+=vec2(cos(a),sin(a))*w*(.52+1.1*sin(y*2.72));
  }
  p+=right*uv.x*w*(1.-.63*y)*streak.z;
  shine=(1.-smoothstep(.0,.137,h))*smoothstep(.0,.12,clock.x);
 }else{
  float cycle=fract(seed*6.73+clock.x*1.9);
  float z=cycle*(3.2+clock.z);
  float span=streak.z*(.64+clock.z*.37);
  if(h<0.){
   p=axisPoint(descent()+z);
   p.xz+=radial*(.122+w*(.57+.88*seed));
   p.y+=(uv.y-.5)*span*6.8;
   shine=sin(3.14159*cycle);
  }else{
   float reach=target.w*t*(1.75+3.9*seed);
   p=target.xyz+vec3(0.,.057+t*(2.57+4.29*seed)-12.2*t*t,0.);
   p.xz+=radial*reach;
   p.y+=(uv.y-.5)*span*3.;
   p.xz+=radial*(uv.y-.5)*span*2.;
   shine=1.-smoothstep(.124,.415,t);
  }
  p+=right*uv.x*span;
 }
 shine*=smoothstep(.85,3.,distance(cameraPosition.xz,target.xz));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const wakeFS=`
varying vec3 q;
varying float shine;
void main(){
 float x=abs(q.x),u=q.y;
 vec3 c;
 if(q.z<.5){
   float tail=smoothstep(.0,.25,u)*(1.-smoothstep(.32,1.,u));
   c=vec3(.92,.012,.065)*exp(-4.45*x)*tail;
   c+=vec3(.71,.096,.173)*exp(-17.*x)*tail;
 }else if(q.z<1.5){
   c=vec3(1.32,.17,.268)*(1.-smoothstep(.01,.94,x))*sin(3.14159*u);
 }else{
   float d=x+abs(u*2.-1.);
   c=vec3(2.35,.49,.42)*(1.-smoothstep(.0,1.,d));
 }
 gl_FragColor=vec4(c*shine,1.);
}`;

// The meteor opens into five cut petals with a second, broken corona of
// tumbling ruby chips. Gravity and angular velocity use strike age only.
const chipsVS=strikes+`
attribute vec3 chip;
varying vec3 n,eye;
varying vec2 ruby;
void main(){
 float t=clock.x-clock.y,kind=chip.x;
 if(t<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float id=chip.z,a=chip.y+clock.w;
 vec3 outward=vec3(cos(a),0.,sin(a)),right=vec3(-sin(a),0.,cos(a));
 vec3 p=target.xyz;
 float size=target.w*(.96+.16*clock.z);
 float swing,scale;
 if(kind<.5){
   float open=1.-pow(1.-min(1.,t*10.),3.);
   scale=(.13+.87*open)*(1.-smoothstep(.096,.29,t));
   swing=.31+.61*open+.32*id;
   p+=outward*size*.1;
 }else{
   p+=outward*t*size*(1.24+3.6*id);
   p.y+=t*(3.31+id*3.78)-14.9*t*t;
   swing=2.*id+t*(11.+20.*id);
   scale=1.-smoothstep(.156,.427,t);
 }
 vec3 up=vec3(0.,1.,0.);
 vec3 Y=cos(swing)*up+sin(swing)*outward,Z=cos(swing)*outward-sin(swing)*up;
 p+=(right*position.x+Y*position.y+Z*position.z)*size*scale;
 n=right*normal.x+Y*normal.y+Z*normal.z;
 eye=cameraPosition-p;ruby=vec2(t,position.y);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const chipsFS=`
varying vec3 n,eye;
varying vec2 ruby;
void main(){
 vec3 N=normalize(n),V=normalize(eye),R=reflect(-V,N);
 float rim=pow(1.-abs(dot(N,V)),2.);
 float spec=exp(-12.*abs(R.x*.45+R.y-.38));
 float flash=exp(-19.*ruby.x);
 vec3 col=vec3(.51,.008,.054)+vec3(.77,.039,.102)*(.5+.5*cos(10.*R.y+4.*ruby.y));
 col+=vec3(1.34,.81,.74)*(spec+.49*rim+flash);
 gl_FragColor=vec4(col,.86*(1.-smoothstep(.21,.43,ruby.x)));
}`;

function streaks(){
 const p=[],uv=[],attr=[],idx=[];
 function strip(kind,seed,w,steps){
  for(let i=0;i<=steps;i++){
   const j=p.length/3;
   for(const sign of [-1,1]){p.push(0,0,0);uv.push(sign,i/steps);attr.push(kind,seed,w);}
   if(i)idx.push(j-2,j-1,j,j,j-1,j+1);
  }
 }
 strip(0,0,2.28,1);strip(1,0,.17,14);strip(1,.5,.128,14);
 for(let i=0;i<19;i++)strip(2,(.618034*i)%1,.017+.022*((.513*i)%1),1);
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('streak',new T.Float32BufferAttribute(attr,3));g.setIndex(idx);return g;
}
function chips(){
 const points=[],attr=[];
 for(let i=0;i<17;i++){
  const petal=i<5,seed=(i*.618034)%1,angle=petal?i*Math.PI*.4:i*2.4;
  const w=petal?.142:.042+.037*seed,h=petal?.82+.27*seed:.131+.165*seed;
  function face(a,b,c){points.push(...a,...b,...c);for(let k=0;k<3;k++)attr.push(petal?0:1,angle,seed);}
  const edge=i=>[w*Math.cos(i*Math.PI/2),h*.38,w*.61*Math.sin(i*Math.PI/2)];
  for(let j=0;j<4;j++){
   const a=edge(j),b=edge(j+1);
   face(a,[w*.25,h,0],b);face(a,b,[0,0,0]);
  }
 }
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('chip',new T.Float32BufferAttribute(attr,3));
 g.computeVertexNormals();return g;
}

export class CamelliaRain{
 constructor(scene,stage){
  this.ground=stage.groundY||0;
  const root=this.root=new T.Group();root.visible=false;root.name='tsubaki-ruby-rain';scene.add(root);
  const capacity=this.capacity=40;
  const target=this.target=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const clock=this.clock=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  function batch(geo,material,order){
   const g=geo.isInstancedBufferGeometry?geo:new T.InstancedBufferGeometry().copy(geo);
   g.instanceCount=0;g.setAttribute('target',target);g.setAttribute('clock',clock);
   const m=new T.Mesh(g,material);m.renderOrder=order;m.frustumCulled=false;root.add(m);
  }
  function light(vertexShader,fragmentShader,blending=T.AdditiveBlending){
   const m=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,transparent:true,
     depthWrite:false,blending,extensions:{derivatives:true}});
   m.forceSinglePass=true;return m;
  }
  batch(new T.PlaneGeometry(2,2),light(sealVS,sealFS),7);
  const cut=rubyGlass(.92);cut.vertexShader=cutVS;cut.uniforms.uGlow.value=1.57;
  batch(new RubyCut().add({height:1,y:0,peak:.47}).geometry(),cut,10);
  batch(chips(),light(chipsVS,chipsFS,T.NormalBlending),10);
  batch(streaks(),light(wakeVS,wakeFS),11);
 }
 show(drops){
  let n=0;
  for(const d of drops){
   if(d.age<0||d.age>d.wind+.43)continue;
   const {x,y,z}=d.origin;
   this.target.setXYZW(n,x,y??this.ground,z,d.r);
   this.clock.setXYZW(n,d.age,d.wind,d.heavy?1:0,x*2.37+z*4.157);
   if(++n===this.capacity)break;
  }
  this.root.visible=n>0;
  for(const m of this.root.children)m.geometry.instanceCount=n;
  if(n)this.target.needsUpdate=this.clock.needsUpdate=true;
 }
 hide(){this.root.visible=false;}
 dispose(){
  for(const m of this.root.children){m.geometry.dispose();m.material.dispose();}
  this.root.clear();this.root.parent?.remove(this.root);
 }
}
