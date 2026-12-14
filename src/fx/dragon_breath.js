// The air jet bends with Nagi's jaw, but only the current ground ray is
// live. Its footprint stays on the exact fan used by the duel controller.
const COMMON=`
uniform vec3 origin;
uniform float sweep,clockT,radius,spread,fade,rest;
varying vec2 st;
varying vec3 data;
float h(float x){return fract(sin(x*13.989)*4375.51);}
vec3 ray(float t,float offset){
 float a=sweep+offset*spread;
 return radius*t*vec3(sin(a),0.,cos(a));
}
vec3 jet(float t){
 vec3 p=mix(origin,ray(1.,0.),t-.016*(1.-t));
 p.y=max(.075,p.y*(1.-t*.55)+.07*t);
 return p;
}
`;
// Turbulence advects toward the ground. A second domain warp breaks up
// the outline, keeping a cool violet edge around each incandescent fold.
const NOISE=`
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
 mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
`;
const HAZE=NOISE+`
void main(){
 vec2 q=st*2.-1.;
 float r=length(q);
 if(r>=1.)discard;
 vec2 a=q*1.63+vec2(data.x*18.,data.y*9.-clockT*2.15);
 a+=1.45*vec2(n(a+vec2(0.,clockT)),n(a*.95+9.-clockT*.88));
 float v=n(a)*.56+n(a*2.1)*.28+n(a*4.5)*.11+n(a*9.)*.05;
 float w=1.-r+(.5-v)*1.28;
 float curl=(1.-smoothstep(.0,.164,abs(v-.49)))*max(.0,w);
 float alpha=smoothstep(.0,1.,w)*smoothstep(0.,.28,1.-r);
 float hot=max(0.,.5-r)*data.z;
 vec3 col=mix(vec3(.128,.037,.429),vec3(.53,.31,.98),curl);
 col+=vec3(.89,.69,1.24)*(hot*2.64+curl*.42);
 gl_FragColor=vec4(col,fade*alpha*(.156+.072*data.z));
}`;
// Each vertex carries only the index of its quad and UV. All the particles
// advance on the same clock as the damage volume, including hit-stop.
export function dragonBreath(c){
 const uniforms={origin:{value:new THREE.Vector3()},sweep:{value:0},clockT:{value:0},
  radius:{value:c.radius},spread:{value:c.sweepHalf},fade:{value:0},rest:{value:0}};
 const group=new THREE.Group();group.name='nagi-violet-breath';group.visible=false;c.root.add(group);
 function sheet(name,count,steps,vert,frag,layer,glow=true){
  const xyz=[],uv=[],ix=[];
  for(let i=0;i<count;i++){
   const base=xyz.length/3;
   for(let j=0;j<=steps;j++){
    for(let k=0;k<2;k++){xyz.push(i,0,0);uv.push(k,j/steps);}
    const s=base+2*j;if(j)ix.push(s-2,s-1,s,s-1,s+1,s);
   }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
  const m=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   blending:glow?THREE.AdditiveBlending:THREE.NormalBlending,side:THREE.DoubleSide,
   vertexShader:COMMON+'\nvoid main(){float id=position.x; st=uv;\n'+vert+'\n}',
   fragmentShader:COMMON+frag});
  m.forceSinglePass=true;
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.name=name;mesh.renderOrder=layer;group.add(mesh);
 }
 // A hot, opaque turbulent mantle under the additive sparks. In the jet
 // the heat advects with the plume, then rolls back along the floor.
 sheet('rolling fire',22,1,`
  float idn=h(id+.41);
  float drift=fract(id*.128+clockT*(.965+.39*idn));
  float tongue=step(14.5,id);
  float f=drift*.941;
  vec3 p=jet(f);
  float w=.53+1.36*pow(drift,.69);
  float a=id*19.83+4.16*drift;
  vec3 side=vec3(cos(sweep),0.,-sin(sweep));
  p+=w*.33*(side*cos(a)+vec3(0.,1.,0.)*sin(a));
  float bulb=smoothstep(.0,.13,drift)*(1.-smoothstep(.73,1.,drift));
  if(tongue>.5){
    p=ray(.79+.195*idn,(h(id+8.2)-.5)*1.34);
    p+=side*((idn-.56)*1.43-.78)*drift;
    p.y=.03+drift*(1.32+idn*.9)+rest*.62;
    w=1.52+.65*drift;
  }
  data=vec3(id,drift,tongue);
  vec4 eye=modelViewMatrix*vec4(p,1.);
  eye.xy+=(uv*2.-1.)*w*sqrt(bulb);
  gl_Position=projectionMatrix*eye;
 `,NOISE+`
 void main(){
  vec2 q=st*2.-1.;
  float r=length(q);
  if(r>.999)discard;
  float t=data.y;
  float spin=.43*sin(data.x)*t*6.8+.79*r;
  q=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*q;
  vec2 uvf=q*2.+data.x*13.-vec2(t*1.41,t*.86);
  vec2 v=uvf+vec2(n(uvf+.96),n(uvf.yx+2.77))*1.44;
  float fog=n(v)*.51+n(2.26*v+2.)*.256+n(4.32*v)*.163+n(9.04*v)*.071;
  float peel=.77-r+1.38*(fog-.51);
  float billow=smoothstep(-.175,.21,peel);
  float skin=(1.-smoothstep(.0,.092,abs(peel-.103)));
  float flame=1.-smoothstep(.18,.47,abs(peel-.37));
  float core=smoothstep(.55,.91,peel);
  float edge=1.-smoothstep(.71,.99,r);
  vec3 smoke=mix(vec3(.033,.012,.098),vec3(.158,.092,.40),smoothstep(.29,.61,fog));
  vec3 front=vec3(.68,.53,1.24)*skin+vec3(.645,.481,1.27)*flame;
  vec3 c=smoke+(front+vec3(1.39,1.27,1.78)*core)*(1.-rest);
  gl_FragColor=vec4(c,fade*billow*edge*mix(.64,.40,data.z)*(1.-.41*rest));
 }`,7,false);
 // Incandescent chips pass through the curtain and trail behind the flow.
 sheet('windblown ash',144,1,`
  float seed=h(id+1.2),a=6.283*h(id+2.3);
  float t=fract(h(id*.56)+clockT*(.934+.77*seed));
  vec3 p=jet(min(1.,t*.96+.042));
  float arc=sin(3.14159*t);
  float distance=(.29+1.44*sqrt(t))*(.521+1.13*h(id+9.8));
  p+=vec3(cos(sweep)*cos(a),sin(a),-sin(sweep)*cos(a))*distance;
  p.y=max(.025,p.y+.435*t);
  vec4 eye=modelViewMatrix*vec4(p,1.);
  vec2 d=normalize((modelViewMatrix*vec4(jet(.91)-jet(.18),0.)).xy+vec2(.001));
  d=normalize(d+.79*vec2(cos(a),sin(a)));
  eye.xy+=((uv.x-.5)*vec2(-d.y,d.x)*.062+(uv.y-.5)*d*(.21+.285*seed))*arc;
  gl_Position=projectionMatrix*eye;
  data=vec3(t,seed,arc);
 `,`
 void main(){
  vec2 p=st*2.-1.;
  float w=exp(-2.73*dot(p,p))*(1.-smoothstep(.44,.99,abs(p.y)));
  vec3 c=mix(vec3(.93,.67,1.88),vec3(2.2,.405,.103),step(.38,data.y));
  gl_FragColor=vec4(c,fade*w*data.z*(1.-rest));
 }`,12);
 sheet('spill',1,1,`
  vec3 p=ray(.68,0.);
  p.xz+=mat2(cos(sweep),-sin(sweep),sin(sweep),cos(sweep))*vec2(11.,19.)*(uv-.5);
  p.y=.032;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 `,NOISE+`
 void main(){
  vec2 q=2.*st-1.;
  float l=length(q);
  float t=n(q*17.-clockT*1.21)*.23+.77;
  float energy=(1.-smoothstep(.0,.98,l))*(.17+.19*exp(-q.x*q.x*19.));
  gl_FragColor=vec4(vec3(.497,.237,1.24),energy*t*fade*(1.-rest));
 }`,6);
 // Volumes billow outward and slow as they separate from the column.
 sheet('ionised vapour',41,1,`
  float drop=step(19.5,id),a=h(id*8.+2.)*6.283+clockT*.73;
  float t=fract((id+h(id)*.5)/mix(20.,12.,drop)+clockT*.925);
  vec3 p=jet(t);
  float size=.63+2.25*sqrt(t);
  p+=vec3(cos(a),sin(a),0.)*size*.44*t;
  if(drop>.5){
   p=ray(.57+.33*h(id+3.),(h(id)-.5)*1.38);
   p.y=.29+1.64*t+rest*.95;
   size=1.15+.96*t;
  }
  float plume=smoothstep(.0,.13,t)*(1.-smoothstep(.72,1.,t));
  data=vec3(id,t,(1.-t*.49)*(1.-drop*.48));
  if(id>31.5){
   float mouth=step(id,35.5);
   p=jet(mix(.86+.105*h(id),-.028+.095*h(id),mouth));
   p.y+=sin(clockT*8.+id)*.08;
   size=mix(1.48,.76,mouth)*(.95+.16*sin(id+clockT*9.));
   data.y=0.;data.z=1.23;plume=1.;
  }
  data.z*=1.-rest;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  eye.xy+=(uv*2.-1.)*size*sqrt(plume);
  gl_Position=projectionMatrix*eye;
 `,HAZE,9);
 // A camera-facing hot throat surrounded by thin branching discharges.
 sheet('thunder and forks',19,36,`
  float t=uv.y,beam=step(id,.5);
  float flick=floor(clockT*13.+id*.41);
  float seed=id*47.+flick*17.;
  float lo=h(seed)*.73,hi=min(1.,lo+.13+.32*h(seed+3.));
  float u=mix(mix(lo,hi,t),t,beam);
  vec3 p=jet(u);
  float phi=6.283*h(seed+2.);
  float jump=(.34+.81*h(seed+7.))*sin(3.14159*t)+.13*(h(seed+t*311.)-.5)+.047*sin(t*41.+id);
  float branch=step(12.5,id);
  if(branch>.5){
   u=.27+h(seed+5.)*.62;
   p=jet(u);p=mix(p,ray(u,(h(seed)*2.-1.)*.98),t);p.y+=.1*t;
  }
  vec4 eye=modelViewMatrix*vec4(p,1.);
  vec2 axis=(modelViewMatrix*vec4(ray(1.,0.)-origin,0.)).xy;
  vec2 side=normalize(vec2(-axis.y,axis.x)+vec2(.001));
  float wave=sin(t*23.-clockT*31.)*.41+sin(t*41.+clockT*16.)*.23;
  float thick=mix(.012+.042*h(seed+5.),.288+.49*t,beam)*(.61+sin(t*3.14159)*.48);
  eye.xy+=(1.-beam)*jump*vec2(cos(phi+t),sin(phi+t))*(.46+u)*(1.-smoothstep(.74,1.,t)*branch);
  eye.xy+=side*((uv.x*2.-1.)*thick+wave*(.085+.24*u));
  data=vec3(beam,h(seed+7.),wave);
  gl_Position=projectionMatrix*eye;
 `,`
 void main(){
  float edge=abs(st.x*2.-1.);
  float tongue=(1.-smoothstep(.63,.98,edge))*(.67+data.z*.32);
  float b=exp(-edge*edge*14.);
  vec3 color=mix(vec3(.39,.14,1.25),vec3(1.76,1.43,1.89),b);
  gl_FragColor=vec4(color,fade*(1.-rest)*tongue*(.41+.56*max(data.x,data.y))*smoothstep(.0,.045,st.y)*(1.-smoothstep(.92,1.,st.y)));
 }`,10);
 // Contact runs down the centre of the active sweep, with a narrow
 // scintillating fringe leaving the broad red warning readable.
 sheet('grounded plasma',1,38,`
  float t=uv.y;
  vec3 p=ray(t,(uv.x*2.-1.));p.y=.047;
  data=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 `,NOISE+`
 void main(){
  float x=abs(st.x*2.-1.),y=st.y;
  vec2 q=vec2(st.x*3.,y*12.-clockT*5.);
  float wave=n(q+1.3*n(q*2.+clockT));
  wave=smoothstep(.32,.83,wave);
  float edge=1.-smoothstep(0.,.08,abs(.92-x));
  float roll=smoothstep(.0,.21,y)*(1.-smoothstep(.89,1.,y));
  vec3 col=vec3(.51,.12,1.29)*(.21+wave*.6)+vec3(.82,.78,1.14)*edge;
  gl_FragColor=vec4(col,fade*(1.-rest)*roll*(.38+.31*wave));
 }`,8);
 sheet('cinders',132,1,`
  float seed=h(id*3.+1.),t=fract(h(id)+clockT*(.88+.59*seed));
  vec3 p=ray(.25+.688*h(id+27.),(h(id+58.)-.5)*1.62);
  float hot=step(.79,seed);
  float age=t*(1.+rest*.34);
  p.x+=(h(id*7.)-.5)*age*1.83;p.z+=(h(id+76.)-.5)*age;
  p.y=.08+(1.84+4.3*h(id+26.))*age*(1.-age*.91)+rest*.42;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  vec2 d=vec2(h(id+45.)-.5,.68-age);
  eye.xy+=((uv.x-.5)*vec2(-d.y,d.x)*.12+(uv.y-.5)*d*.392)*(1.-t);
  gl_Position=projectionMatrix*eye;
  data=vec3(t,hot,seed);
 `,`
 void main(){
  float a=1.-smoothstep(.0,1.,length(st*2.-1.));
  vec3 c=mix(vec3(1.48,.91,3.16),vec3(3.2,.88,.42),data.y);
  gl_FragColor=vec4(c,a*fade*(1.-data.x));}`,11);
 return {update(source,angle,time,duration){
  group.visible=time>=0&&time<duration+.42;
  if(!group.visible)return;
  if(time<=duration)uniforms.origin.value.copy(source);
  uniforms.sweep.value=angle;
  uniforms.clockT.value=time;
  uniforms.fade.value=Math.min(1,.38+time*10)*(1-Math.max(0,(time-duration)/.42));
  uniforms.rest.value=Math.min(1,Math.max(0,(time-duration)/.13));
 }};
}
