// A reading of the actual hit in lane coordinates. +Z points down the
// attack. Charge time, width and travelled distance come from its owner.
const sat=v=>Math.max(0,Math.min(1,v));
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

function surface(root,g,u,vs,fs,name,order=8,additive=true){
 const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,
  transparent:true,depthWrite:false,side:THREE.DoubleSide,extensions:{derivatives:true},
  blending:additive?THREE.AdditiveBlending:THREE.NormalBlending});
 const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=order;mesh.name=name;
 root.add(mesh);return mesh;
}
function strips(n,steps,along){
 const p=[],uv=[],ix=[];
 for(let k=0;k<n;k++)for(let i=0;i<=steps;i++){
  const a=p.length/3,t=i/steps;
  for(const side of [-1,1]){p.push(...along(k,t,side));uv.push(t,side);}
  if(i<steps)ix.push(a,a+1,a+2,a+1,a+3,a+2);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex(ix);return g;
}
const attrs=`
 uniform vec4 uBeat; // seconds since release, charge, front Z, decay
 uniform vec4 uLane; // half-width, full length, mode, height
 uniform vec3 uInk,uHit;
 varying vec2 vUv;
 varying float vEye;
`;
function vertex(code,extra=''){
 return attrs+extra+`
 void main(){
  vec3 p=position;
  vUv=uv;
  ${code}
  vec4 local=modelViewMatrix*vec4(p,1.);
  vEye=-local.z;
  gl_Position=projectionMatrix*local;
 }`;
}
function fragment(code,extra=''){
 return attrs+extra+`
 // Filter optical edges smaller than one pixel, including light meeting
 // the floor at the far end of a warning viewed at grazing incidence.
 float edge(float d,float width){
  float w=max(width,.5*fwidth(d));
  return (1.-smoothstep(.15*w,w*1.61,abs(d)))*width/w;
 }
 float spot(float x){return max(0.,1.-abs(x));}
 void main(){
  float t=uBeat.x,charge=uBeat.y,front=uBeat.z,w=uLane.x,L=uLane.y,mode=uLane.z;
  float alive=uBeat.w*smoothstep(.47,1.8,vEye);
  ${code}
  gl_FragColor=vec4(rgb,clamp(alpha*alive,0.,1.));
 }`;
}
const warning=fragment(`
 float x=(vUv.x*2.-1.)*(w+.17),z=(1.-vUv.y)*L;
 float s=abs(x),b=s-w,d=z-front;
 float star=step(2.5,mode),fault=1.-step(.5,mode);
 float zone=1.-smoothstep(-.012,.012,b);
 float nearEnd=1.-smoothstep(.0,.08,min(z,L-z));
 float lock=1.-smoothstep(.0,.26,abs(t));
 float vel=t*(2.4+charge*1.65);
 float u=mix(z,min(z,L-z),star);
 float p=fract(u*.326-vel*.55)-.5;
 float pulse=spot(p*2.);
 float rail=edge(b,.023)+.36*edge(b,.07)+.17*edge(b,.151);
 float spur=edge(p+.19*s/w,.024)*spot((s/w-.425)*1.88);
 float thin=edge(b+.089,.009)*smoothstep(.12,.83,pulse);
 float signet=edge(abs(p)+.39*s/w-.107,.014)*spot(3.8*s/w);
 float rush=(1.-smoothstep(.12,.43,abs(p)))*spot(b/.111);
 float fill=zone*(.135+.085*charge+.046*pulse+.112*lock);
 float alert=1.-smoothstep(-.285,.054,-d);
 alert=mix(alert,1.-smoothstep(-.001,.047,t),star);
 float ink=rail*(.62+.39*charge)+thin+signet*.77+.55*spur+.57*rush+.55*nearEnd*zone;
 // Red edges stay on the two physical boundaries. Rain-like dashes and
 // the capillaries beside the spine accelerate just before release.
 float cap=edge(x,.011+.014*lock)*(.57+.38*pulse);
 float fuse=edge(u-charge*L*(1.-.5*star),1.1)*zone;
 vec3 red=vec3(1.,.035,.098);
 vec3 rgb=mix(red,vec3(1.99,.31,.21),min(1.,ink+.3*lock));
 rgb+=mix(vec3(1.1,.78,.58),uInk,.34)*(cap+thin+.49*rush+.45*lock*ink+.51*fuse);
 float alpha=(fill+ink+cap*.76+fuse*.31)*alert;
 // The reflected flash is pinned to the swept contact position. Behind
 // it only the cold afterimage persists; the red warning has been spent.
 float wake=spot((x/w)*.88)*smoothstep(-5.6,-.09,d)*(1.-smoothstep(.07,.33,d));
 float blaze=mix(spot(d/.91),1.,star)*zone;
 float ignition=smoothstep(-.065,0.,t);
 float wave=.08*sin(z*4.2+4.*x)+.048*sin(z*11.7-3.*x);
 float split=mix(wave*.51,abs(fract(z*.77)-.5)*.23+.43, fault);
 split=mix(split,.012*sin(4.*z),star);
 float path=x/w+split;
 float etch=edge(path,.04)+.41*edge(path,.247);
 float fleck=edge(abs(path)-.41+wave,.013)*spot(2.3*p);
 float peak=mix(wake,zone,star);
 float shine=(blaze*(.26+.62*edge(x,.57))+(etch+fleck)*peak)*ignition;
 float hitAge=t-uHit.z;
 float hit=edge(length(vec2(x-uHit.x,z-uHit.y))-hitAge*4.3,.065)*spot(hitAge*3.3);
 shine+=hit;
 float blend=min(1.,shine*2.6);
 rgb=mix(rgb,uInk*(.56+.64*shine)+vec3(1.91,1.86,1.79)*(etch*.66+hit),blend);
 alpha+=shine;
`);
// A single drawing of tapered ribbons. Unlike a camera-facing card, the
// moving highlights curve in all three axes and remain legible end-on.
const rushVS=vertex(`
 float i=position.x,a=position.y,r=position.z,h=uLane.w;
 float t=uBeat.x,side=uv.y,f=uv.x;
 float k=sin(f*3.14159265),q=sin(a*17.87+2.63*t);
 float signX=mod(i,2.)<.5?-1.:1.;
 
 float spread=.33+.67*abs(sin(31.9*a));
 float radius=(i<3.?.124:.038)*(.47+.53*spread);
 float twist=(a*6.2832+t*3.7+f*(2.27+2.43*r));
 float dx=signX*(.63+.34*sin(a*11.22+f*1.25))*uLane.x;
 float lengthZ=1.8+3.42*spread;
 vSeed=a;
 if(uLane.z>2.5){
  // A spatial incision strikes everywhere at once.
  float envelope=sin(f*3.14159265);
  p=vec3((i<2.?0.:dx*.79*sin(4.3*f+twist)),
    .095+(i<2.?.53:spread*(.65+.48*sin(6.2*f+2.4*a+t*7.)))*envelope,f*uLane.y);
  p.y+=side*(i<2.?.172:.045)*(.61+.39*spread);
  p.x+=side*(i<2.?.091:.04)*signX;
 }else{
  // Corolla of copper sparks, sea spray, or violet diffraction around
  // the moving edge. Each strip bows into the wake rather than leading it.
  float arc=sin(f*3.025);
  float head=(.22+.73*a)*h;
  p=vec3(dx*(.43+.71*arc)+.16*q*arc,head*(1.-f*.68)+.31*arc*sin(twist),
    uBeat.z-f*lengthZ);
  p.x+=side*radius*cos(twist)*k;
  p.y+=side*radius*sin(twist)*k;
  if(i<4.){
   float bow=.45+.58*sin(f*2.63);
   p=vec3(signX*bow*uLane.x,.087+.37*arc*(.81+.43*q),uBeat.z-f*(2.38+2.02*r));
   p.xy+=vec2(side*radius*k,side*radius*arc*.49);
  }
 }
 vCut=smoothstep(-.06,.15,p.z)*smoothstep(-.06,.4,uLane.y-p.z);
`,'varying float vSeed,vCut;');
const rushFS=fragment(`
 float f=vUv.x,r=vUv.y;
 float star=step(2.5,mode);
 float core=edge(r,.179);
 float sliver=spot(r);
 float shimmer=.56+.44*sin(14.2*f-18.3*t+vSeed*16.82);
 float bead=edge(f-fract(t*2.63+3.*vSeed),.087);
 vec3 rgb=uInk*(.56+.79*shimmer)+vec3(2.,1.97,1.91)*(core*.67+.51*bead);
 float alpha=(.23*sliver*sliver+.53*core+.16*bead)*vCut*
   mix((1.-f)*(.58+.42*shimmer),.68+.26*shimmer,star);
`,'varying float vSeed,vCut;');
// A double-sided, translucent curling crest, with the waterline squeezed
// to a razor edge and two lines of foam peeling away from the crest.
const waterVS=vertex(`
 float f=uv.x,s=sin(3.14159265*f),l=uv.y;
 float t=uBeat.x;
 float crest=.56*sin(4.61*f-.78)+.068*sin(11.43*f-6.*t)*s;
 p.x=uLane.x*(crest-l*.62*s);
 p.y=f*uLane.w;
 p.z=.04-.76*f*f-l*s*(1.94+.37*cos(f*3.24-t*4.91));
 p.x+=.08*l*s*sin(16.*f-8.1*t);
`);
const waterFS=fragment(`
 float h=vUv.x,s=vUv.y;
 float curl=h*14.+t*8.91-s*3.2;
 float lip=edge(s,.065);
 float rim=edge(s-.159,.017);
 float vein=edge(s-.27+.062*sin(curl),.018)+edge(s-.64+.15*sin(curl*.72),.008);
 float glow=edge(s,.29)+.37*edge(s-1.,.19);
 float pool=.31+.69*abs(cos(h*7.31+4.*s-t*8.4));
 vec3 rgb=vec3(.019,.09,.174)+uInk*(.37*glow+.18*vein+.28*pool*pool);
 rgb+=vec3(1.83,2.15,2.83)*(lip+.52*rim+.32*vein)+vec3(.03,.65,.95)*glow;
 float alpha=(.98-.69*s)*(.7+.3*pool);
`);
// Both the drifting precursors and hot fragments are one draw. Particle
// age is analytic, so hit-stop, low frame rates and slow motion all agree.
const motesVS=vertex(`
 float f=position.x,seed=position.y,spin=position.z*6.28319;
 float t=uBeat.x,w=uLane.x;
 float instant=step(2.5,uLane.z),live=step(0.,t);
 float life=fract(seed+t*(1.91+.94*f));
 float tilt=spin+t*5.;
 vec3 mark;
 if(t<0.){
  mark=vec3(w*cos(spin)*(.94-.59*life),.03+.21*life,uLane.y*fract(f+t*.29));
  vStrength=(.087+.5*uBeat.y)*sin(3.14159*life);
 }else{
  float m=mix(life,clamp(t*(2.61+1.1*f),.0,1.),instant);
  float launch=m*(2.-m);
  mark=vec3(w*cos(spin)*(.18+.82*launch),.075+(1.67+seed*1.34)*launch-1.89*m*m,
      mix(uBeat.z-m*(1.31+3.31*seed),uLane.y*f,instant));
  vStrength=(1.-smoothstep(.25,1.,m))*smoothstep(.0,.13,m);
 }
 vec3 axis=vec3(cos(tilt)*.57,.89,live*-1.17);
 p=mark+(axis*(uv.x-.5)*(.064+.071*live)+
   vec3(.027*sin(tilt),.03,.024*cos(tilt))*uv.y)*(.51+.77*seed);
 vStrength*=smoothstep(.0,.19,mark.z)*smoothstep(.0,.09,mark.y);
`,'varying float vStrength;');
const motesFS=fragment(`
 float point=spot(2.*vUv.x-1.)*spot(vUv.y);
 vec3 rgb=uInk+vec3(2.55,2.15,1.56)*point;
 float alpha=vStrength*smoothstep(0.,.53,point);
`,'varying float vStrength;');

export function knightLane(item,mode,owner){
 // 0 obsidian, 1 tidal crest, 2 crystal riding the wielder, 3 spatial cut
 const instant=mode===3,comet=mode===2;
 const {width:w,length:L}=item;
 const root=new THREE.Group();
 root.name='duel-illumination';
 if(instant)root.position.z=-L*.5;
 item.root.add(root);
 const beat=new THREE.Vector4(),hit=V(0,0,-10);
 const colour=[[.83,.103,2.25],[.062,1.13,1.99],[2.36,.145,.45],item.color||[1.79,.53,2.33]][mode];
 const u={uBeat:{value:beat},uLane:{value:new THREE.Vector4(w,L,mode,item.height||1.66)},
  uInk:{value:V(...colour)},uHit:{value:hit}};
 const lane=surface(root,new THREE.PlaneGeometry((w+.17)*2,L),u,vertex(''),warning,'duel-warning',7,false);
 lane.rotation.x=-Math.PI*.5;lane.position.z=L*.5;
 item.fill=lane;
 const flow=surface(root,strips(mode===0?9:15,37,i=>[i,(i*.618033+.31)%1,(i*.3231+.573)%1]),
   u,rushVS,rushFS,'drag-filaments',10);
 const sparks=surface(root,strips(instant?71:52,2,i=>[(i*.618034+.067)%1,(i*.7537+.25)%1,(i*.2784+.641)%1]),
   u,motesVS,motesFS,'rising-embers',11);
 if(mode===1){
  const crease=new THREE.PlaneGeometry(1,1,66,17);
  surface(item.body,crease,u,waterVS,waterFS,'water-sickle',8,false);
 }
 const duration=item.duration||item.hold||.3;
 const linger=instant?.16:comet?.2:.12;
 let distance=0;
 function update(){
  const t=item.age-item.delay,progress=sat(item.age/item.delay);
  if(comet){
   const q=owner.pos,a=item.root.rotation.y;
   if(t>=0)distance=Math.max(distance,Math.min(L,
     (q.x-item.root.position.x)*Math.sin(a)+(q.z-item.root.position.z)*Math.cos(a)));
  }else distance=instant?L*.5:item.travel;
  const fade=sat(1-(t-duration)/linger);
  beat.set(t,progress,distance,fade);
  flow.visible=t>=0;
  sparks.visible=t>-.61;
  if(mode===1){
   const q=sat(1+t/.156),rise=q*q*(3-2*q);
   item.body.visible=t>-.156;
   item.body.scale.set(rise,rise*(1+.093*Math.sin(sat(t*4.4)*Math.PI)),Math.min(1,.17+distance*.35));
  }
 }
 update();
 return {update,impact:(x,z)=>hit.set(x,instant?z+L*.5:z,item.age-item.delay)};
}

// A projectile draws the path it has actually covered. The history is time
// based, not a fixed number of screen frames. Parried shots start anew.
const trailVS=vertex(`
 float u=uv.x,a=position.z*6.28319,r=uv.y;
 float phase=uBeat.x*11.+a+u*5.93;
 float spread=position.x>.5?.064+.169*u:.0;
 float width=position.x>.5?.039:.158;
 float size=1.-u*.88;
 vec3 offset=vec3(cos(phase)*spread,sin(phase)*spread,0.);
 vec4 eye=modelViewMatrix*vec4(track,1.);
 vec3 ray=mat3(modelViewMatrix)*tangent;
 float mag=max(length(ray.xy),.001);
 vec2 side=vec2(-ray.y,ray.x)/mag;
 eye.xy+=offset.xy*size+side*(r*width*size);
 p=(vec4(eye.xyz-modelViewMatrix[3].xyz,0.)*modelViewMatrix).xyz;
`,'attribute vec3 track,tangent;');
const trailFS=fragment(`
 float h=spot(vUv.y),k=1.-vUv.x;
 float pulse=spot((fract(vUv.x*.82-t*2.91)-.5)*3.);
 vec3 rgb=uInk*(.44+.74*pulse)+vec3(1.71,1.62,1.53)*edge(vUv.y,.223);
 float alpha=h*h*k*(.52+.41*k);
`);
// Soft diffraction surrounding the physical projectile. The heat bloom
// contracts up to release, then follows a thinner, diamond-shaped core.
const haloVS=attrs+`
 void main(){
  vUv=uv*2.-1.;
  vec4 eye=modelViewMatrix[3];
  float radius=.69+.31*smoothstep(-.4,.0,uBeat.x);
  eye.xy+=vUv*radius*length(modelViewMatrix[0].xyz);
  vEye=-eye.z;
  gl_Position=projectionMatrix*eye;
 }`;
const haloFS=fragment(`
 vec2 loc=vUv;
 float r=length(loc);
 float streak=exp(-abs(loc.y)*78.-abs(loc.x)*4.6);
 float flare=exp(-r*r*9.)+.47*exp(-r*r*3.8);
 float inner=exp(-r*r*84.);
 float g=atan(loc.y,loc.x)+t*7.42;
 float crescent=edge(r-(.14+.21*fract(-t*2.)),.009)*spot(sin(1.5*g))*step(t,0.);
 vec3 rgb=uInk*(.51+.41*flare)+vec3(2.05,1.93,1.8)*(streak+inner+.47*crescent);
 float alpha=(.44*flare+.69*streak+.71*inner+.35*crescent)*(1.-smoothstep(.45,.98,r));
`);
export function knightShot(q,knight,returning=false){
 const inks={tsubaki:[2.78,.19,.629],nagi:[1.12,.23,2.56],astraya:[2.32,1.41,.46],shizuru:[.11,1.72,2.53]};
 const hue=returning?[.67,1.97,2.55]:inks[knight]||[.21,1.6,2.36];
 const history=[],clock=new THREE.Vector4(-(q.delay||0),0,0,1);
 const u={uBeat:{value:clock},uInk:{value:V(...hue)}};
 q.orb.material.color.setRGB(.53+hue[0]*.66,.63+hue[1]*.66,.74+hue[2]*.66);
 q.orb.geometry.scale(.62,.62,.62);
 q.halo=surface(q.root,new THREE.PlaneGeometry(1,1),u,haloVS,haloFS,'star-bloom',13);
 const n=15,stroke=strips(4,n,i=>[i,0,i*.3333]);
 const track=new THREE.Float32BufferAttribute(new Float32Array(stroke.attributes.position.count*3),3);
 const tangent=new THREE.Float32BufferAttribute(new Float32Array(track.count*3),3);
 stroke.setAttribute('track',track.setUsage(THREE.DynamicDrawUsage));
 stroke.setAttribute('tangent',tangent.setUsage(THREE.DynamicDrawUsage));
 const tail=surface(q.root,stroke,u,trailVS,trailFS,'comet-light',12);
 tail.visible=false;
 const a=V(),span=returning?.135:.189;
 const delta=V();
 const update=()=>{
  const t=q.age-(q.delay||0);
  clock.x=t;
  if(t<0)return;
  const now=q.root.position;
  if(!history.length)history.push({at:0,p:(q.source||q.from).clone()});
  if(history[history.length-1].at>=t)return;
  let head;
  while(history.length>1&&history[1].at<t-span)head=history.shift();
  if(!head)head=history.length>60?history.shift():{at:0,p:V()};
  head.p.copy(now);head.at=t;history.push(head);
  let idx=history.length-1;
  for(let j=0;j<=n;j++){
   const age=t-j/n*Math.min(span,t);
   while(idx>1&&history[idx-1].at>age)idx--;
   const left=history[idx-1],right=history[idx];
   a.lerpVectors(left.p,right.p,sat((age-left.at)/(right.at-left.at))).sub(now);
   delta.subVectors(right.p,left.p).normalize();
   for(let k=0;k<4;k++)for(let r=0;r<=1;r++){
    const i=2*((n+1)*k+j)+r;
    track.setXYZ(i,a.x,a.y,a.z);
    tangent.setXYZ(i,delta.x,delta.y,delta.z);
   }
  }
  tail.visible=true;track.needsUpdate=tangent.needsUpdate=true;clock.set(t,1,0,1);
 };
 return {update,colour:hue};
}


// Mikage's suspended blades track an elevated moving target and can be
// parried. A silk thread, then a white lock, instead of red danger rails.
const pearl=[2.6,1.75,1.35],rose=[2.66,.27,.23],iris=[1.43,.41,2.64];
const A=V(),B=V(),T=V(),S=V(),N=V();
export function mikageRay(G,b,point,dir,k){
 const v=G.vfx,fire=b.fired,lock=b.lock;
 const launch=fire?1:sat(1-(b.wind-b.t)/.33);
 const heat=launch*launch*(3-2*launch);
 const span=fire?Math.min(4.32,1.6+46*b.t):1.31+.41*heat;
 S.set(dir.z,0,-dir.x).normalize();
 N.crossVectors(dir,S);
 A.copy(point).addScaledVector(dir,fire?-span:-.26);
 B.copy(point).addScaledVector(dir,fire?.04:span);
 // Keep a rose edge against the silver core. The coloured filaments twist
 // together during deployment, then stream apart on the way down.
 const twist=fire?b.t*9:3.6*(1-k)+1.25*(1-heat);
 const lateral=Math.cos(twist)*(fire?.23:.126), lift=Math.sin(twist)*(fire?.19:.126);
 v.beam(A,B,fire?.68:.36+.12*heat,rose,fire?.30:.16+.12*heat);
 v.beam(A,B,fire?.114:.064+.026*heat,pearl,fire?.92:.59+.32*heat);
 for(let i=-1;i<=1;i+=2){
  T.copy(A).addScaledVector(S,i*lateral).addScaledVector(N,i*lift);
  v.beam(T,B,fire?.058:.036,i<0?rose:iris,fire?.74:.48+.17*heat);
 }
 if(fire){
  v.glow(point,.64,pearl,.09);
  return;
 }
 if(k<1)return;
 // The bright part ends at the actual intercept. The dim remainder shows
 // the ray continuing down to the floor. The lock mark is directly below
 // the predicted target, not at the ray's exit behind the player.
 const floor=G.stage.groundY+.044;
 const far=Math.min(24,Math.max(0,point.y-floor)/Math.max(.001,-dir.y));
 const aim=Math.min(far,point.distanceTo(b.to));
 const elapsed=b.t-.35,fade=sat(elapsed/.083);
 const prog=sat(elapsed/Math.max(.02,b.wind-.35));
 B.copy(point).addScaledVector(dir,far);
 v.beam(point,B,.19+.08*heat,rose,fade*(.066+.066*heat));
 v.beam(point,b.to,lock?.078:.046,lock?pearl:rose,fade*(lock?.68:.32+.13*heat));
 const tip=(.09+.91*prog*prog)*aim;
 T.copy(point).addScaledVector(dir,tip);
 A.copy(point).addScaledVector(dir,Math.max(0,tip-.29-heat*1.27));
 v.beam(A,T,.072+.064*heat,pearl,fade*(.52+.34*heat));
 if(lock&&!b.focus){
  b.focus=true;
  B.copy(b.to);B.y=floor;
  v.glow(B,.55,rose,.21);
  v.ring(B,.52,.093,rose,.19);
 }
}
export function mikageDash(G,a,b,k,charge=false){
 const v=G.vfx;
 S.subVectors(b,a);
 if(S.lengthSq()<.0001)return;
 S.set(S.z,0,-S.x).normalize();
 if(charge){
  const hot=k*k;
  v.beam(a,b,.194+.53*hot,iris,.27+.26*hot);
  v.beam(a,b,.057+.07*hot,pearl,.54+.22*hot);
  for(let i=-1;i<=1;i+=2){
   A.copy(a).addScaledVector(S,i*1.5);
   B.copy(b).addScaledVector(S,i*1.5);
   v.beam(A,B,.062+.04*hot,iris,.58+.21*hot);
   for(let j=0;j<2;j++){
    const f=(k*1.68+j*.5)%1;
    T.lerpVectors(A,B,f);
    N.lerpVectors(A,B,Math.min(1,f+.123)).addScaledVector(S,-i*.16);
    v.beam(T,N,.096,pearl,.76*Math.sin(f*Math.PI));
   }
  }
  return;
 }
 const flare=k**4;
 v.beam(a,b,.17+.67*flare,rose,.79*k);
 v.beam(a,b,.12,pearl,k);
 for(let i=-1;i<=1;i+=2){
  A.copy(a).addScaledVector(S,i*(1.-k)*1.04);A.y+=i*(.24+.37*(1-k));
  B.lerpVectors(a,b,.39+.535*k).addScaledVector(S,-i*.1);B.y-=i*.18;
  v.beam(A,B,.079,i<0?iris:pearl,k*.81);
 }
 A.copy(a);B.copy(b);A.y=B.y=G.stage.groundY+.092;
 v.beam(A,B,.57,rose,.41*k);
}
