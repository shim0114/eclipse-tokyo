// Ribbons and shavings share one draw. Shavings break free where the
// moving blade passed, then carry on along a slightly divergent tangent.
const vs=`
uniform vec3 uFrom, uTo;
uniform float uReach, uT;
varying vec4 vInk;
void main(){
 float n=position.x, lane=position.z, w=position.y;
 float a=n*uReach;
 vec3 f=uTo-uFrom;
 float lengthM=max(length(f),.01);
 vec3 side=vec3(f.z,0.,-f.x)/lengthM;
 if(lane>32.5){
   // The wake peels off the two flanks, never in front of the runner.
   // Each front opens into a second, much finer edge before dissipating.
   float face=mod(lane,2.)*2.-1.;
   float layer=floor((lane-33.)*.5);
   float thin=mod(layer,2.);
   float late=step(1.5,layer);
   float clock=clamp((uT-.016-.060*late-.012*thin)/.247,0.,1.);
   float grow=clock*(2.-clock);
   float h=n*2.-1.;
   float curve=1.-h*h;
   float bend=.17+.48*curve+.14*h;
   float start=.28+.33*late;
   float progress=min(uReach,start+.15*grow);
   vec3 p=mix(uFrom,uTo, progress);
   float scale=smoothstep(1.2,4.9,lengthM)*smoothstep(start-.14,start+.04,uReach);
   float distanceBehind=(1.-curve)*(.63+grow*.79)+thin*.135;
   p-=f*(min(distanceBehind,lengthM*progress)/lengthM);
   vec3 normal=side*face;
   p+=normal*(.18+bend*(.56+1.33*grow)+thin*.081);
   p.y+=.14+h*(.77+.27*grow)+.115*grow;
   vec3 tangent=f/lengthM*(1.36*h)+vec3(0.,1.,0.)+normal*(.18-.73*h);
   vec3 facing=cross(tangent,normalize(cameraPosition-p));
   facing/=max(length(facing),.15);
   p+=facing*(w*scale*curve*(.155-.103*thin)*(1.-.61*grow));
   vInk=vec4(w,n,lane,clock);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   return;
 }
 if(lane>4.5){
   float seed=fract(lane*.61803399);
   float h=fract(lane*lane*.07973+.371);
   float s=.035+.9*seed;
   float clock=max(0.,uT-.1*s);
   float life=.147+.188*h;
   float k=clamp(clock/life,0.,1.);
   float scale=smoothstep(s,s+.05,uReach)*(1.-k*k)*smoothstep(.85,2.8,lengthM);
   vec3 drift=side*cos(lane*7.13)+vec3(0.,sin(lane*7.13),0.);
   vec3 flight=f/lengthM;
   vec3 path=flight+drift*(.28+ .37*h);
   vec3 p=mix(uFrom,uTo,s)+drift*(.11+.18*h)+path*clock*(4.1-1.7*k);
   p.y+=.31*s-.235 + clock*(.62-2.5*clock);
   vec3 across=cross(path,normalize(cameraPosition-p));
   across/=max(length(across),.16);
   p+=scale*(n*(.095+.246*h)*(1.-.61*k)*path+w*(.019+.014*h)*across);
   vInk=vec4(w,n,lane,k);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   return;
 }
 float signX=mod(lane,2.)*2.-1.;
 float body=1.-step(.5,lane);
 float thin=step(2.5,lane);
 float spin=6.283185*(a*(.22+.04*lane)+.087*lane)+uT*2.06;
 float swell=sin(n*3.14159)*smoothstep(.0,.27,uReach);
 float radius=(1.-body)*(.36+.35*thin+uT*.39)*(.24+.77*swell)*(1.19-.62*n);
 vec3 p=mix(uFrom,uTo,a);
 p+=side*(signX*radius*cos(spin)+.073*sin(4.61*a)-.048);
 p.y+=radius*sin(spin)*signX+.31*a-.235+.086*sin(4.7*a)+.21*uT;
 vec3 normal=cross(f/lengthM,normalize(cameraPosition-p));
 normal/=max(length(normal),.11);
 float width=(.139+.305*body-.071*thin)*(.12+.88*sqrt(max(0.,sin(n*3.14159))));
 width*=smoothstep(.0,.25,uReach)*(.76+.39*n);
 p+=w*width*(normal+side*.16);
 vInk=vec4(w,a,lane,n);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const fs=`
uniform vec3 uTint;
uniform float uT;
varying vec4 vInk;
void main(){
 float w=vInk.x,d=vInk.y,lane=vInk.z,n=vInk.w;
 vec3 ice=mix(uTint,vec3(.22,.85,1.),.82);
 if(lane>32.5){
   float clock=n;
   float peak=(1.-abs(d*2.-1.));
   float thinning=mod(floor((lane-33.)*.5),2.);
   float slit=abs(w+.17);
   float core=1./(1.+138.*slit*slit);
   float fibre=.5+.5*sin(d*33.-clock*5.+lane);
   float falloff=(1.-clock)*(1.-clock)*smoothstep(0.,.13,clock);
   vec3 tint=mix(ice,uTint,.13+.64*thinning);
   vec3 c=tint*(.28+.23*fibre)*exp(-w*w*4.)+core*(vec3(.72)+tint);
   gl_FragColor=vec4(c,falloff*sqrt(max(0.,peak))*(1.-.42*thinning));
   return;
 }
 if(lane>4.5){
   float h=max(0.,1.-abs(d-.31)*.79);
   float spark=(1.-smoothstep(.0,.29,abs(w)))*h + .29*exp(-5.*w*w)*h;
   vec3 c=mix(ice,uTint,fract(lane*.287));
   c=mix(c,vec3(1.),.61*h);
   gl_FragColor=vec4(c*spark*2.3,(1.-n)*(1.-smoothstep(.76,1.,abs(d))));
   return;
 }
 float age=clamp(uT-.093*d,0.,.5);
 float birth=.027*lane;
 float fade=(1.-smoothstep(.052,.384-.022*lane,age))*smoothstep(birth,birth+.14,n)*(1.-smoothstep(.92,1.,n));
 float body=1.-step(.5,lane);
 float core=exp(-w*w*(127.+body*89.));
 float rim=abs(w)-(.45+.09*cos(d*8.4-uT*6.));
 float fork=body*exp(-rim*rim*314.);
 float flank=exp(-5.4*w*w)*(1.-core);
 float silk=exp(-w*w*5.);
 float spark=pow(.5+.5*cos(d*59.-uT*32.+4.1*lane),16.);
 vec3 opal=mix(ice,uTint,mod(lane,2.));
 vec3 value=(.19+.067*body+.11*spark)*silk*opal
            +uTint*(.215*flank+.62*fork)
            +core*(vec3(.89,.91,1.)+opal*.76)*(.58+.79*body+spark*.31);
 float wave=1.-smoothstep(.0,.072,abs(d-(uT*.98+.06)*2.));
 value+=wave*(opal*.42*silk+core*.48);
 gl_FragColor=vec4(value,fade*(1.-age));
}`;

export class LunarWake{
 constructor(scene){
  const points=[],index=[],g=new THREE.BufferGeometry();
  for(let j=0;j<5;j++)for(let i=0;i<=60;i++){
   const a=points.length/3;
   points.push(i/60,-1,j,i/60,1,j);
   if(i<60)index.push(a,a+1,a+2,a+2,a+1,a+3);
  }
  for(let i=5;i<33;i++){
   const a=points.length/3;
   points.push(-1,-1,i,-1,1,i,1,-1,i,1,1,i);
   index.push(a,a+1,a+2,a+2,a+1,a+3);
  }
  if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
   for(let layer=33;layer<=40;layer++)for(let i=0;i<=24;i++){
    const a=points.length/3;
    points.push(i/24,-1,layer,i/24,1,layer);
    if(i<24)index.push(a,a+1,a+2,a+2,a+1,a+3);
   }
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setIndex(index);
  const v=()=>({value:new THREE.Vector3()});
  this.u={uFrom:v(),uTo:v(),uTint:v(),uReach:{value:0},uT:{value:0}};
  const mat=new THREE.ShaderMaterial({uniforms:this.u,vertexShader:vs,fragmentShader:fs,
    side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  mat.forceSinglePass=true;
  const m=this.mesh=new THREE.Mesh(g,mat);
  m.name='afterlight';m.frustumCulled=false;m.renderOrder=12;m.layers.set(1);m.visible=false;
  scene.add(m);
 }
 start(from,to,tint){
  this.u.uFrom.value.copy(from);this.u.uTo.value.copy(to);
  this.u.uTint.value.fromArray(tint);
  this.u.uT.value=0;this.u.uReach.value=0;
  this.mesh.visible=from.distanceToSquared(to)>.03;
 }
 advance(dt,reach){
  if(!this.mesh.visible)return;
  this.u.uReach.value=reach;
  this.u.uT.value+=dt;
  if(this.u.uT.value>.49)this.clear();
 }
 clear(){this.mesh.visible=false;}
}
