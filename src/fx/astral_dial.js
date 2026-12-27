// Astraya's three instruments. All animation is sampled from the combat
// item's age, so a parry freeze also suspends the pinions, wake and dust.
const sat=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=sat(x);return x*x*(3-2*x)};
const math=`
uniform vec4 dial;
uniform vec4 cue;
varying vec2 q;
varying vec3 path;
const float tau=6.28318531;
float hash(float f){return fract(sin(f*5.5237)*23981.37);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
`;
const colour=`
const vec3 pearl=vec3(.54,.88,1.67);
const vec3 gold=vec3(1.49,.761,.232);
const vec3 flash=vec3(1.93,1.72,1.36);
const vec3 violet=vec3(.45,.174,1.09);
float stroke(float x,float w){
 float a=max(.00035,fwidth(x)*.55);
 return (1.-smoothstep(-a,a,abs(x)-w))*min(1.,w*2./a);
}
float halo(float x,float w){return exp2(-abs(x)/w);}
float ray(vec2 p){
 p=abs(p);
 return exp2(-16.*length(p))+.66*exp2(-178.*min(p.x,p.y)-8.*max(p.x,p.y));
}
`;
// A single strip batch per optical layer. Radius and altitude are generated
// in the vertex shader; hand-built waves don't touch shared VFX materials.
function strips(root,u,label,count,steps,vertex,fragment,order=10,additive=true){
 const v=[],uv=[],idx=[];
 for(let i=0;i<count;i++){
  for(let j=0;j<=steps;j++){
   const k=v.length/3;
   v.push(i,0,0,i,0,0);uv.push(-1,j/steps,1,j/steps);
   if(j)idx.push(k-2,k-1,k,k,k-1,k+1);
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
 const mat=new THREE.ShaderMaterial({
  uniforms:u,side:THREE.DoubleSide,transparent:true,depthWrite:false,extensions:{derivatives:true},
  blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
  vertexShader:math+'void main(){float id=position.x; q=uv;path=vec3(0.);'+vertex+'}',
  fragmentShader:math+colour+fragment
 });
 const o=new THREE.Mesh(g,mat);o.frustumCulled=false;o.renderOrder=order;o.name='astraya-'+label;
 root.add(o);
 return o;
}
const state=()=>({dial:{value:new THREE.Vector4()},cue:{value:new THREE.Vector4()}});

export function astralClock(root,radius,life,G){
 const u=state(),primary=radius>1.3,blink=life<.75,lock=radius<.61;
 const end=primary?life-.44:blink?life*.7:life-(lock?.25:.10);
 const altitude=blink?1.03:primary?1.48:lock?2.17:2.65;
 const pivot=root.position.clone();pivot.y+=altitude;
 const towards=new THREE.Vector3();
 // A dial of rose-cut hour stones. The luminous end of the long hand
 // reaches the twelve o'clock notch exactly at the release of this spell.
 strips(root,u,'eclipse',1,1,`
   vec3 p=vec3(uv.x,uv.y*2.-1.,0.)*1.31;
   q=p.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 `,`
 float needle(vec2 v,float angle,float span,float width){
  vec2 p=turn(angle)*v;
  float t=p.y/span;
  float tip=1.-smoothstep(.68,1.,t);
  float thick=width*(.37+tip*.22+.8*max(0.,1.-abs(t-.74)*9.));
  float stave=stroke(p.x,thick)*smoothstep(-.19,-.12,t)*(1.-smoothstep(.94,1.,t));
  float eye=stroke(abs(p.x)+abs(p.y-span*.76)*.41-width*3.55,width*.46);
  return stave+eye;
 }
 void main(){
  float r=length(q);if(r>1.29)discard;
  float t=dial.x,u=dial.y,k=dial.z,release=cue.y;
  float a=atan(q.x,q.y+.00001),b=a/tau;
  vec2 e=q-vec2(.047+.16*(1.-u),.012);
  float core=length(e);
  float penumbra=smoothstep(.245,.256,core);
  float moon=(1.-smoothstep(.24,.253,r))*penumbra;
  float spokes=abs(fract(b*12.+.5)-.5);
  float minor=abs(fract(b*60.+.5)-.5);
  float tip=abs(r-.887);
  float gem=spokes*1.24+tip*1.37;
  float bezel=stroke(r-.993,.0045)+.65*stroke(r-.83,.0024);
  bezel+=stroke(r-.794,.003)*smoothstep(.08,.14,spokes);
  float tick=stroke(minor,.063)*step(.931,r)*step(r,.982);
  float diamond=stroke(gem-.14,.008)+.57*(1.-smoothstep(.062,.08,gem));
  float index=stroke(spokes,.018)*step(.735,r)*step(r,.861);
  float sub=stroke(r-.638,.0025)*(1.-smoothstep(.37,.39,abs(fract(6.*b+.5)-.5)));
  float spark=cos(a*6.+t*.73);
  float face=smoothstep(.64,.83,r)*(1.-smoothstep(.91,.99,r));
  vec3 c=violet*.31*face+gold*.68*diamond+mix(gold,pearl,.5+.5*spark)*(bezel+.17*halo(r-.989,.027));
  c+=flash*(index+.53*tick+.39*sub);
  c+=vec3(.276,.34,.58)*halo(r-.83,.092)*(.56+.35*spark);
  c+=gold*(.9*needle(q,-1.6+1.6*u,.584,.014));
  c+=pearl*needle(q,-tau*(1.-u),.919,.009);
  c*=smoothstep(.217,.257,r);
  c+=gold*.47*moon+flash*(stroke(r-.247,.008)+.68*ray(q-vec2(-.232,.084)));
  c+=gold*.41*halo(r-.246,.043);
  vec2 p=turn(-tau*(1.-u))*q;
  c+=flash*ray(p-vec2(0.,.967));
  c+=(pearl*.52+gold*.2)*(stroke(abs(r-.997)-.096*(1.-u),.003)+.07*halo(r-1.01,.091));
  c+=release*flash*(.98*ray(q-vec2(0.,.96))+.26*halo(r-.98,.067)+.21*halo(r-.26,.061));
  gl_FragColor=vec4(c,k*(.66+.15*cue.z));
 }`,11);
 // Two independent, inclined orbital planes. A tiny satellite travels
 // ahead of each taper and catches the light at the passing node.
 strips(root,u,'orrery',2,124,`
   float a=uv.y*tau,sg=id*2.-1.;
   float arc=a+sg*(dial.x*.68+id*3.)-dial.y*1.72;
   float r=1.108+.04*id;
   vec3 p=vec3(sin(arc),cos(arc),0.)*(r+uv.x*.058);
   p.yz=turn(sg*(.57+.223*cos(dial.x*.71)))*p.yz;
   p.xy=turn(sg*.649+.14*sin(dial.x*.63))*p.xy;
   path=vec3(p.z,id,arc);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 `,`
 void main(){
   float x=abs(q.x);
   float d=abs(q.y-.82);
   float comet=exp(-d*8.);
   vec3 c=mix(gold,pearl,path.y);
   c*=.41*exp(-x*5.)+1.-smoothstep(.028,.103,x);
   c+=flash*exp2(-d*152.-x*2.1);
   gl_FragColor=vec4(c,dial.z*(.178+.95*comet)*(.68+.44*path.x));
 }`,12);
 return age=>{
  const open=ease(age/Math.min(.235,life*.25)),close=ease((age-end)/Math.max(.08,life-end));
  const progress=sat(age/end);
  const uHand=blink?progress:progress*.64+.36*ease(progress);
  u.dial.value.set(age,uHand,open*(1.-close),radius);
  u.cue.value.set(end,Math.exp(-Math.abs(age-end)*12.),primary?1:0,0);
  root.position.copy(pivot);root.position.y+=.091*(1-open)+close*.22;
  const camera=G.camera;
  if(camera?.position){
   towards.copy(camera.position).sub(pivot);
   // Anchor the face behind the caster, and above each victim. Never
   // occlude an expression, even when viewed obliquely from close up.
   root.position.addScaledVector(towards.normalize(),primary?-.65:blink?-.43:-.29);
   root.lookAt(camera.position);
  }else root.quaternion.identity();
  root.rotateX(.16*(1.-open)+.093*Math.sin(age*.68));
  root.rotateY((1.-open)*.76+.094*Math.sin(age*1.64));
  root.scale.setScalar(radius*(.46+.54*open)*(1.+close*.18));
 };
}

// Horizontal shock. Keep its razor-hot edge at the actual radius. The
// rear diffraction bands and filaments are dimmer and trail only inward.
export function astralPulse(root){
 const u=state();
 strips(root,u,'wavefront',1,192,`
   float a=tau*uv.y, x=uv.x;
   float r=max(.005,dial.x+x+(x-.99)*.123);
   float y=.014+.013*cos(6.*a+dial.z*4.);
   vec3 p=vec3(sin(a)*r,y,cos(a)*r);
   path=vec3(r-dial.x,a,0.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 `,`
 void main(){
  float x=path.x,a=path.y,t=dial.z,s=dial.w;
  float behind=max(0.,-x);
  float heat=.54+.46*cos(12.*a-3.4*t);
  float filament=x+.231+.054*sin(24.*a+5.*t)+.09*sin(a*6.+t*11.);
  float plume=halo(x,.155)*step(x,.0);
  vec3 c=mix(pearl,gold,heat)*(.35*plume+.32*halo(x,.164));
  c+=flash*(.52*stroke(x,dial.y*.5)+.84*stroke(x,.018));
  c+=vec3(1.72,.152,.183)*(stroke(x-dial.y*.46,.026)+.45*halo(x-.07,.09));
  c+=gold*.57*stroke(filament,.012)*heat+violet*.62*halo(filament,.119)*step(x,.0);
  c+=pearl*.49*stroke(x+.074,.009)*(.4+heat);
  c+=gold*stroke(x+.54,.009)*step(.58,cos(36.*a-2.*t));
  gl_FragColor=vec4(c,dial.w*(1.-smoothstep(.81,1.,abs(q.x))));
 }`,10);
 strips(root,u,'wave-crest',1,192,`
   float a=tau*uv.y,h=uv.x*.5+.5;
   float k=.5+.5*sin(a*24.-dial.z*6.);
   float r=max(.005,dial.x-.036-.323*h*h);
   float altitude=h*(.37+.173*k+.19*sin(a*12.+dial.z*4.));
   path=vec3(h,a,k);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,altitude,cos(a)*r,1.);
 `,`
 void main(){
   float h=path.x;
   vec3 c=mix(violet,pearl,path.z)*(.22*pow(1.-h,2.)+.24*halo(h-.86,.041));
   c+=gold*(.49*stroke(h-.91,.009)+.21*halo(h-.81,.17))*path.z;
   gl_FragColor=vec4(c,dial.w);
 }`,11);
 strips(root,u,'wave-sparks',138,1,`
   float a=id*2.39996;
   float f=fract(hash(id+3.)+dial.z*1.984),m=hash(id+24.);
   float r=dial.x-f*(.55+.45*m);
   vec3 p=vec3(sin(a)*r,.041+(.39+.65*m)*sin(f*2.61),cos(a)*r);
   vec4 e=modelViewMatrix*vec4(p,1.);
   e.xy+=vec2(uv.x*.034,(uv.y-.5)*.175)*(.39+.64*m);
   path=vec3(f,m,a);
   gl_Position=projectionMatrix*e;
 `,`
 void main(){
   float d=abs(q.x)+abs(q.y-.5)*2.;
   gl_FragColor=vec4(mix(gold,pearl,path.y)*2.,max(.0,1.-d)*(1.-path.x)*dial.w);
 }`,12);
 return a=>{
   const age=a.age-a.delay;
   root.visible=age>=-.95&&age<a.duration+.123;
   const charge=ease((age+.95)/.95),r=age<0?2.14-1.54*charge:a.travel;
   u.dial.value.set(r,a.band,age,(.25+.61*charge)*ease((age+.95)/.25)*(1.-ease((age-a.duration)/.12)));
 };
}

// A locked starfall shadow. Its red circumference is fixed at the combat
// radius; only the incomplete gilt arc counts down. Light survives contact
// for a few frames, but the red mark ends on the damage tick.
export function astralFall(f){
 const u=state();
 f.ring.visible=false;f.fill.visible=false;
 f.linger=.38;
 strips(f.root,u,'star-shadow',1,1,`
   q=vec2(uv.x,uv.y*2.-1.)*1.16;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(q.x*dial.x,.012,q.y*dial.x,1.);
 `,`
 void main(){
  float r=length(q); if(r>1.149)discard;
  float t=dial.y,s=dial.z,k=cue.x,a=atan(q.x,-q.y+.0001)/tau;
  float turns=fract(a+1.);
  float petals=abs(fract(a*12.+.5)-.5);
  float inside=1.-smoothstep(.982,1.008,r);
  float gem=abs(r-.87)*1.2+petals;
  float haloArc=stroke(r-.908,.009)*smoothstep(turns-.011,turns+.012,t);
  float face=stroke(gem-.119,.019)+haloArc;
  float bars=step(.83,r)*step(r,.92)*stroke(petals,.017);
  float ring=halo(r-1.,.047)*.23+.69*stroke(r-.989,.018);
  float rose=pow(abs(cos(a*tau*6.)),8.)*smoothstep(.21,.93,r);
  vec3 c=vec3(1.52,.091,.129)*(ring+inside*(.127+.076*t+.068*rose))*cue.y;
  c+=mix(gold,flash,k)*(.64*face+.49*bars+.19*halo(r-.91,.023))*(1.-s);
  c+=pearl*(.23+.66*k)*(halo(r-s*.97,.061)+.21*inside)*k;
  c+=gold*k*(.61*halo(r-.286,.043)+.75*halo(r-.53,.128));
  gl_FragColor=vec4(c,dial.w);
 }`,9);
 strips(f.root,u,'star-lances',15,12,`
    float a=id*2.39996,r=.21+.77*hash(id+3.);
    float p=uv.y;
    float k=cue.z;
    float rise=sin(3.14159*min(1.,k*1.45));
    float h=(.91+2.6*hash(id+2.))*p*(.32+.68*rise);
    vec2 radial=vec2(cos(a),sin(a))*(r+.53*p*k)*dial.x;
    vec3 spot=vec3(radial.x,h,radial.y);
    if(id<.5)spot=vec3(0.,p*6.3,0.);
    vec4 eye=modelViewMatrix*vec4(spot,1.);
    float w=id<.5?.59:.038+(.094+hash(id)*.21)*(1.-p);
    eye.x+=uv.x*w;
    gl_Position=projectionMatrix*eye;path=vec3(id,k,p);
 `,`
 void main(){
    float tint=abs(q.x),p=q.y;
    float luma=exp2(-tint*6.),core=halo(tint,.047);
    vec3 c=(mix(pearl,gold,hash(path.x))*luma+flash*core)*(1.-smoothstep(.21,1.,p));
    c+=pearl*halo(abs(p-.27)+tint,.18);
    gl_FragColor=vec4(c,cue.x*(1.-smoothstep(.84,.99,tint)));
 }`,12);
 f.advance=()=>{
   const t=f.age-f.delay,impact=Math.exp(-Math.abs(t)*6.2)*ease((t+.102)/.11);
   const dissipate=sat(t/(f.duration+f.linger));
   u.dial.value.set(f.r,sat(f.age/f.delay),dissipate,ease(f.age/.134)*(1.-ease(dissipate)));
   u.cue.value.set(impact*(1.-ease(dissipate)),t<=f.duration?1:0,dissipate,0);
 };
 f.advance();
}
