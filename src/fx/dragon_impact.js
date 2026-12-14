// Shock front, broken stone, fine ejecta and lingering dust all read the
// same polar footprint. The open sector of a tail sweep remains empty.
const common=`
uniform float clockT, span, start, r0, r1, energy, angular, flight, decay;
varying vec4 v;
varying vec2 q;
float hash(float x){return fract(sin(x*27.15+6.6)*7941.767);}
float born(float u,float r){return mix(r,u,angular)*flight;}
vec3 polar(float u,float r){
 float a=start+u*span;
 return vec3(cos(a),0.,-sin(a))*mix(r0,r1,r);
}
`;
const turbulent=`
float h(vec2 x){vec3 p=fract(vec3(x.xyx)*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+31.32);return fract((p.x+p.y)*p.z);}
float n(vec2 x){
 vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
}
`;
// Keep the cracks attached to the floor as their hot centres cool to black.
const scar=`
float u=position.x,r=position.y;
vec3 p=polar(u,r);p.y=.009+uv.y*.003;
q=uv;v=vec4(clockT-born(u,r),position.z,u,r);
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
`;
const scarColour=`
float age=max(v.x,0.),d=abs(q.x),grain=n(vec2(73.*q.y,v.y*364.));
float tip=1.-smoothstep(.76,1.,q.y),hot=exp(-5.7*age),chip=.57+grain*.74;
float line=1.-smoothstep(.047,.14*chip+.09,d);
float glow=exp(-4.3*d)*chip;
vec3 c=vec3(.016,.009,.035)+mix(vec3(.36,.014,.56),vec3(1.42,.47,2.85),hot)*glow;
c+=mix(vec3(.5,.12,.8),vec3(2.27,1.96,2.46),hot)*line*chip;
float a=(1.-smoothstep(.54,.99,d))*tip*smoothstep(-.025,.006,v.x);
gl_FragColor=vec4(c,a*(1.-smoothstep(.3,decay,age)));
`;
const flash=`
vec3 p=polar(position.x,position.y);p.y=.004;
q=p.xz;v=vec4(clockT-born(position.x,position.y),position.xy,0.);
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
`;
const flashColour=`
float rough=n(q*3.2)+.47*n(q*12.7);
float radial=v.z+(rough-.7)*.093;
float wash=exp(-5.*max(v.x,0.))*smoothstep(-.05,.018,v.x);
float scorch=(1.-smoothstep(.65,.998,radial))*(.47+.39*rough);
float crest=exp(-abs(v.x+(rough-.67)*.046)*37.);
float power=crest+.8*wash;
float edge=smoothstep(0.,.155,min(v.z,1.-v.z))*mix(1.,smoothstep(.0,.018,min(v.y,1.-v.y)),step(.01,r0));
vec3 c=mix(vec3(.014,.009,.025),vec3(.37,.059,.74),power)+vec3(.85,.69,1.8)*crest*rough;
gl_FragColor=vec4(c,edge*(.37*scorch+.52*power)*(1.-smoothstep(.08,.64,v.x))*smoothstep(-.05,.0,v.x));
`;
// Body-space gravitation in metres. Each chunk rotates about its own
// skewed axis; a faint second hop lets smaller chips settle after the dust.
const ballistics=`
attribute vec3 seed;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 float u=seed.x,r=seed.y,id=seed.z;
 float a=hash(id+23.),b=hash(id+54.),d=hash(id+88.);
 float age=clockT-born(u,r)-.049*b;
 float t=max(0.,age);
 float drift=.35+2.95*d;
 vec3 p=polar(u,r);
 vec3 outDir=normalize(p+vec3(.001,0.,0.));
 vec3 side=vec3(outDir.z,0.,-outDir.x);
 // Tangential momentum dies away before a hot fragment can cross the
 // retreat lane. A radial blast still carries it toward the outer wall.
 float room=min(u,1.-u)*span*length(p);
 float lateral=(b-.5)*2.16+angular*3.4;
 if(r0>.01)lateral=clamp(lateral,-room*.52,room*.52);
 vec3 velocity=drift*outDir+side*lateral;
 float ySpeed=(2.5+5.46*a)*energy;
 float size=.052+.169*b*b;
 float opacity=smoothstep(-.02,.012,age);
 q=uv;
#ifdef SMOKE
 p+=velocity*(1.-exp(-2.66*t))*.58;
 p.y=.12+.17*b+(.6+d)*t*energy;
 float z=(.56+1.14*a)*(.42+1.27*sqrt(t))*energy;
 vec4 eye=modelViewMatrix*vec4(p,1.);
 eye.xy+=spin((a-.5)*t*1.9+id)*uv*z;
 opacity*=1.-smoothstep(.12,.86,t);
 v=vec4(t,opacity,a,id);
 gl_Position=projectionMatrix*eye;
#else
 #ifdef EMBERS
 ySpeed*=1.31;velocity*=1.78;
 #endif
 float dt=max(0.,t-ySpeed/11.);
 float height=max(0.,max(t*(ySpeed-11.*t),dt*(ySpeed*.26-11.*dt)));
 p+=velocity*(min(t,ySpeed/11.)+.37*dt);
 p.y+=height+.036;
 opacity*=1.-smoothstep(.82*decay,decay,t);
 #ifdef EMBERS
 opacity*=1.-smoothstep(.57,1.,11.*t/ySpeed);
 vec3 speed=velocity;speed.y=ySpeed-22.*t;
 vec2 dir=(modelViewMatrix*vec4(speed,0.)).xy;
 vec2 normal2=normalize(vec2(dir.y,-dir.x)+.001);
 vec4 eye=modelViewMatrix*vec4(p,1.);
 eye.xy+=normal2*uv.x*(.016+.028*b)+dir*uv.y*(.008+.014*d);
 v=vec4(t,opacity,d,a);gl_Position=projectionMatrix*eye;
 #else
 mat2 A=spin(id+min(t,ySpeed*.11)*(4.+a*9.));
 mat2 B=spin(d*6.28+min(t,ySpeed*1.26/11.)*7.);
 vec3 local=position*vec3(1.,.48+.3*a,.72);local.xy=A*local.xy;local.yz=B*local.yz;
 vec3 N=normal;N.xy=A*N.xy;N.yz=B*N.yz;
 float sky=max(0.,N.y);
 float bounce=max(0.,dot(N,-outDir));
 float chip=max(0.,dot(N,normalize(vec3(.6,.36,.1))));
 p+=local*(size*energy);
 v=vec4(t,opacity,sky+.645*chip,bounce);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 #endif
#endif
}`;
const gas=`
vec2 p=q*2.04+vec2(v.w*14.,-v.x*2.);
p+=vec2(n(p+v.x),n(p-v.x+5.4))*1.46;
float f=n(p)*.59+.27*n(p*2.32)+.14*n(p*5.01);
float d=length(q);
float alpha=(1.-smoothstep(.0,1.,d))*smoothstep(.1,.65,f+.38*(1.-d))*v.y;
vec3 ash=mix(vec3(.046,.028,.069),vec3(.31,.295,.388),f*f);
ash+=vec3(.63,.28,1.01)*exp(-7.*v.x)*(1.-smoothstep(-.9,.76,q.y))*(.5+f);
gl_FragColor=vec4(ash,.63*alpha);
`;
const sparks=`
float d=length(q*vec2(1.,.86));
float pin=exp(-d*d*22.),a=(1.-smoothstep(.02,1.,d))*v.y;
vec3 c=mix(vec3(1.28,.54,2.77),vec3(2.9,1.1,.42),smoothstep(.67,.71,v.z));
gl_FragColor=vec4(c+vec3(1.6,1.5,1.8)*pin,a);
`;
const rock=`
vec3 c=vec3(.025,.019,.049)+vec3(.155,.155,.202)*v.z*v.z;
c+=vec3(1.28,.35,1.96)*v.w*exp(-6.*v.x);
gl_FragColor=vec4(c,v.y);
`;
const sizes={launch:[3.62,.64,.14],land:[3.1,1.02,.1],slam:[3.35,.91,.125],claw:[1.12,.51,.066],
 tail:[7.15,.79,.25],eruption:[12.2,1.07,.32]};
const quad=(a,k)=>a.push(k,k+1,k+2,k+1,k+3,k+2);
function geometry(pos,uv,index,seed,normals){
 const g=new THREE.BufferGeometry();
 const add=(name,values,n=3)=>{if(values)g.setAttribute(name,new THREE.Float32BufferAttribute(values,n));};
 add('position',pos);add('uv',uv,2);add('seed',seed);add('normal',normals);
 if(index)g.setIndex(index);return g;
}
export function dragonImpact(parent,kind,field=null){
 const [radius,energy,travel]=sizes[kind],tail=kind==='tail',eruption=kind==='eruption';
 const span=field?Math.PI*2-field.gapWidth:Math.PI*2,inner=field?.inner||0;
 const start=field?field.gap+field.gapWidth*.5:0;
 const group=new THREE.Group();group.name='dragon-contact-'+kind;group.visible=false;parent.add(group);
 const duration=kind==='claw'?.78:field?1.18:1.16;
 const uniforms={clockT:{value:0},span:{value:span},start:{value:start},r0:{value:inner},r1:{value:field?.r||radius},
  angular:{value:+tail},energy:{value:energy},flight:{value:travel},decay:{value:duration-travel}};
 let seed=35263;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 function build(name,geo,vs,fs,order,add=false){
  const m=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
   blending:add?THREE.AdditiveBlending:THREE.NormalBlending,
   vertexShader:common+vs,fragmentShader:common+turbulent+'\nvoid main(){\n'+fs+'\n}'});
  m.forceSinglePass=true;
  if(name==='CHIPS')m.side=THREE.FrontSide;
  const mesh=new THREE.Mesh(geo,m);mesh.renderOrder=order;mesh.frustumCulled=false;mesh.name=name;group.add(mesh);
 }
 const bands=[],tc=[],ix=[];
 for(let i=0;i<=100;i++){
  const x=i/100;bands.push(x,0,0,x,1,0);tc.push(-1,x,1,x);if(i<100)quad(ix,i*2);
 }
 build('blast shadow',geometry(bands,tc,ix),'void main(){'+flash+'}',flashColour,6);
 // Fracture trees are generated once at impact. Branches meet their parent
 // at an exact knot, and taper into a vanishing, serrated point.
 const pos=[],uv=[],idx=[];
 function split(u0,r0,r1,tilt,w,depth){
  const n=depth?18:10,id=rnd();
  for(let j=0;j<=n;j++){
   const t=j/n,r=r0+(r1-r0)*t,d=Math.max(.17,inner+(radius-inner)*r);
   const centre=u0+tilt*t+(j?(rnd()-.5)*.18/(span*d):0);
   const width=w*(.87+rnd()*.33)*(1.0-.83*t)/(span*d);
   if(j)quad(idx,pos.length/3-2);
   for(const s of [-1,1]){
    const x=centre+width*s;pos.push(field?Math.max(.008,Math.min(.992,x)):x,r,id);uv.push(s,t);
   }
   if(depth&&(j===6||j===11))forks.push([centre,r,Math.min(.99,r+.09+.29*rnd()),(j===6?1:-1)*(.31+.52*rnd())/(span*d),w*.52,0]);
  }
 }
 const forks=[],n=field?eruption?55:35:kind==='claw'?6:16;
 for(let i=0;i<n;i++)split((i+.28+rnd()*.5)/n,.04+.21*rnd(),.62+.38*rnd(),(rnd()-.5)/span*.54,.108+.103*rnd(),1);
 for(const branch of forks)split(...branch);
 build('faults',geometry(pos,uv,idx),'void main(){'+scar+'}',scarColour,8);
 for(const [type,count,code,order] of [['SMOKE',36,gas,9],['CHIPS',63,rock,10],['EMBERS',244,sparks,11]]){
  const chunks=type==='CHIPS',p=[],norm=[],uv=[],indices=[],seeds=[];
  const base=chunks?new THREE.IcosahedronGeometry(1,0):null;
  const particles=Math.round(count*(eruption?2.55:tail?1.74:kind==='claw'?.29:1));
  for(let i=0;i<particles;i++){
   const u=.024+.952*((i*.61803+.2)%1),r=.12+.74*rnd(),id=rnd()*83.;
   if(chunks){
    const a=base.attributes.position,b=base.attributes.normal;
    for(let j=0;j<a.count;j++){
     const x=a.getX(j),y=a.getY(j),z=a.getZ(j),s=.82+.32*Math.sin(id+x*6.+y*8.+z*2.);
     p.push(x*s,y*s,z*s);norm.push(b.getX(j),b.getY(j),b.getZ(j));seeds.push(u,r,id);uv.push(0,0);
    }
   }else{
    quad(indices,p.length/3);
    for(const x of [-1,1])for(const y of [-1,1]){p.push(0,0,0);uv.push(x,y);seeds.push(u,r,id);}
   }
  }
  base?.dispose();
  build(type,geometry(p,uv,chunks?null:indices,seeds,chunks?norm:null),'\n#define '+type+' 1\n'+ballistics,code,order,type==='EMBERS');
 }
 return {group,duration,update(t){
  group.visible=t>=0&&t<duration;uniforms.clockT.value=t;
 },dispose(){
  parent.remove(group);
  for(const m of group.children){m.geometry.dispose();m.material.dispose();}group.clear();
 }};
}
