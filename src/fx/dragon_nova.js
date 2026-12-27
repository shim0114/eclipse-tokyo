// Circle of thunder. Keep the outer limit fixed through the whole wind-up.
// Both the radial flash and the lightning start on the exact damage tick.
import {dragonImpact} from './dragon_impact.js';
const plane=`
uniform float t;
varying vec2 v;
void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const corona=`
uniform float t;
varying vec2 v;
float ridge(float z,float w){return 1.-smoothstep(w,w+max(.001,fwidth(z)),abs(z));}
void main(){
 float r=length(v);
 if(r>1.) discard;
 float a=atan(v.y,v.x+.00001)*.15915494;
 float k=clamp(t/1.65,0.,1.),h=t-1.65;
 float ramp=smoothstep(.6,1.,k);
 float fade=1.-smoothstep(0.,.065,h);
 float power=.6+.5*k+.9*ramp+.13*cos(17.*k*k);
 float glow=exp(-23.*(1.-r));
 vec3 red=vec3(1.,.022,.044),amber=vec3(1.8,.29,.14);
 float x=abs(fract(a*16.+.5)-.5);
 float b=abs(fract(a*16.)-.5);
 float needle=smoothstep(.835,.991,r)*ridge(x,.013+(r-.81)*.07);
 float teeth=ridge(r-.885-.405*x,.003)*(1.-smoothstep(.13,.225,x));
 teeth+=ridge(r-.91-.19*x,.006)*smoothstep(.92,.969,r)*(1.-smoothstep(.24,.4,x));
 float horns=ridge(r-.943-.123*b,.003)*(1.-smoothstep(.14,.29,b));
 float marks=(needle+teeth+horns+ridge(r-.957,.002)*smoothstep(.24,.32,x))*.69;
 float clock=ridge(r-.06-.92*k,.0025)*smoothstep(.08,.38,k)*.39;
 float corona=ridge(r-.993,.004);
 float ripple=.65+.35*cos(20.*(r-k*1.5));
 vec3 signal=red*(.044+.1*ripple*k+glow*.8+pow(r,5.)*.1)+amber*(corona+marks+clock);
 signal+=vec3(1.,.06,.08)*.23*exp(-16.*abs(r-.06-.92*k))*k;
 vec3 ink=signal*.81*power*fade*smoothstep(0.,.11,t);
 if(h>=-.00001){
   float u=max(h,0.);
   float j=exp(-8.2*u);
   vec3 plum=vec3(.49,.067,1.34),white=vec3(1.48,1.16,2.35);
   ink+=plum*(j*.49+glow*exp(-5.*u)*1.57);
   ink+=white*(corona+marks*.6)*exp(-6.3*u);
   ink+=white*.55*(1.-r*.81)*exp(-38.*u);
   ink+=vec3(.61,.51,1.86)*exp(-55.*abs(r-(1.-exp(-12.*u))))*exp(-5.*u);
 }
 gl_FragColor=vec4(ink,1.);
}`;
export function dragonNova(scene,radius,low) {
 const T=THREE,group=new T.Group(),uniforms={t:{value:0}};scene.add(group);group.name='black-dragon-thunder';
 const field=dragonImpact(group,'slam',{r:radius,inner:0,gap:0,gapWidth:0});
 field.group.position.y=.025;
 function add(geo,vert,frag,order){
  const mat=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,transparent:true});
  mat.forceSinglePass=true;if(mat.extensions)mat.extensions.derivatives=true;
  const m=new T.Mesh(geo,mat);group.add(m);m.renderOrder=order;m.frustumCulled=false;return m;
 }
 const disc=add(new T.PlaneGeometry(radius*2,radius*2),plane,corona,7);
 disc.rotation.x=-Math.PI/2;disc.position.y=.042;
 const bolts=lightning(T,radius,low,add);
 return {group,duration:2.55,update(t){
  uniforms.t.value=t;field.update((t-1.65+.000001)*1.33);
  group.visible=t<2.55;disc.visible=t<2.35;bolts.visible=t>=1.65-.000001&&t<2.32;
 },dispose(){field.dispose();scene.remove(group);for(const obj of [disc,bolts]){obj.geometry.dispose();obj.material.dispose();}group.clear();}};
}
function lightning(T,r,low,add){
 let seed=69131;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const n=low?13:22,pt=[],uv=[],idx=[],data=[];
 function branch(x,y,z,theta,len,width,steps,fork,vertical=0){
  const id=rnd(),c=Math.cos(theta),s=Math.sin(theta);
  let u=0,v=0;
  for(let i=0;i<=steps;i++){
   const k=i/steps;
   if(i){
    u=.6*u+(rnd()-.5)*len/steps*1.6;
    v=.7*v+(rnd()-.5)*len/steps*.8;
   }
   const X=x+c*len*k-s*u,Z=z+s*len*k+c*u;
   const Y=y+Math.abs(v)+vertical*k;
   if(Math.hypot(X,Z)>r-.03)break;
   const j=pt.length/3;
   for(const sign of [-1,1]){
    const w=width*(1.-.75*k)*sign;
    pt.push(X-s*w,Y,Z+c*w);uv.push(sign,k);data.push(id,vertical,fork);
   }
   if(i>0)idx.push(j-2,j-1,j,j-1,j+1,j);
   if(fork>0&&(i===6||i===11||i===17)){
    // Keep branch ranges contiguous by emitting all offshoots afterwards.
    more.push([X,Y,Z,theta+(i===11?-1:1)*(.48+rnd()*.67),1.45+rnd()*1.7,.095,10,0,rnd()*.27]);
   }
  }
 }
 const more=[];
 for(let i=0;i<n;i++){
   const a=(i+rnd()*.75)/n*Math.PI*2;
   branch(.9*Math.cos(a),.07,.9*Math.sin(a),a+.23*(rnd()-.5),r-.94,.18+rnd()*.09,26,1);
   if(i%2===0)branch((r-.74)*Math.cos(a),.04,(r-.74)*Math.sin(a),a+1.52,2.1,.14,15,0,.7+2.3*rnd());
 }
 for(const q of more)branch(...q);
 const geo=new T.BufferGeometry();
 for(const [a,b,c] of [['position',pt,3],['uv',uv,2],['strand',data,3]])geo.setAttribute(a,new T.Float32BufferAttribute(b,c));
 geo.setIndex(idx);
 return add(geo,`
 attribute vec3 strand;uniform float t;varying vec2 coord;varying vec3 seed;
 void main(){
  coord=uv;seed=strand;
  vec3 p=position;
  p.y+=max(t-1.65,0.)*uv.y*(.18+strand.y*.84);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,`
 uniform float t;varying vec2 coord;varying vec3 seed;
 void main(){
  float h=max(0.,t-1.65);
  float u=abs(coord.x);
  float flicker=.81+.19*cos(h*124.+seed.x*21.);
  float peak=exp(-h*(4.7+seed.x*5.5))+.38*exp(-48.*abs(h-.135-.083*seed.x));
  float hot=1.-smoothstep(.055,.15+min(.44,fwidth(u)),u);
  float end=1.-smoothstep(.75,1.,coord.y);
  vec3 col=vec3(.82,.15,2.51)*exp(-3.4*u)+vec3(1.98,1.64,3.31)*hot;
  gl_FragColor=vec4(col*end*flicker*peak*(.67+seed.z*.46)*(1.-smoothstep(.31,.59,h)),1.);
 }`,12);
}
