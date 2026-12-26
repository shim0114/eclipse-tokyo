// Each vent has its own strike clock. Two instanced draws cover the entire
// barrage, including charge motes, plasma ribbons and branching discharges.
const instance = `
attribute vec4 locus; // world x,z, damage radius, seconds since eruption
attribute vec3 traits; // warning duration, azimuth, height
varying vec4 v;
`;
const groundVertex = instance + `
varying vec2 q;
void main(){
 q=position.xy;
 v=vec4(locus.w,clamp(1.+locus.w/traits.x,0.,1.),traits.y,0.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(locus.x+q.x*locus.z,.045,locus.y+q.y*locus.z,1.);
}`;
const groundFragment = `
varying vec2 q;
varying vec4 v;
float ridge(float x,float w){return 1.-smoothstep(w,w+max(.001,fwidth(x)),abs(x));}
void main(){
 float r=length(q);
 if(r>1.)discard;
 float a=atan(q.y,q.x+.00001),h=v.x,k=v.y;
 float phase=a+v.z;
 float rim=ridge(r-.986,.012);
 float blade=abs(fract(phase*1.90986+.5)-.5);
 float teeth=ridge(r-.812-blade*.74,.008)*(1.-smoothstep(.09,.21,blade));
 float inner=ridge(r-.889,.006)*smoothstep(.13,.2,blade);
 float hot=smoothstep(.50,1.,k),fade=1.-smoothstep(0.,.064,h);
 float pulse=exp(-17.*abs(r-.91*k));
 float stria=.5+.5*cos(23.*r-13.*k+.63*sin(6.*phase+7.*k));
 vec3 warning=vec3(1.,.014,.078)*(.12+.72*exp(-16.*(1.-r))+.17*hot);
 warning+=vec3(1.74,.15,.085)*(rim+.58*teeth+.44*inner);
 warning+=vec3(.38,.012,1.)*(.064+.10*stria+.58*pulse*k+1.2*hot*exp(-5.*r));
 vec3 c=warning*fade*(.64+.45*k);
 if(h>=0.){
  float front=1.-exp(-21.*h);
  c+=vec3(.57,.054,1.76)*(.42+.33*stria+rim*.85)*exp(-11.*h);
  c+=vec3(1.32,.77,2.82)*exp(-42.*abs(r-front))*exp(-9.*h);
  c+=vec3(2.6,1.65,3.4)*exp(-2.85*r-17.*h);
 }
 gl_FragColor=vec4(c*(1.-smoothstep(.22,.41,h)),1.);
}`;
const plumeVertex = instance + `
attribute vec4 strand; // kind, half width, azimuth, seed
varying vec2 q;
void main(){
 float kind=strand.x,w=strand.y,id=strand.w,h=locus.w,t=max(0.,h);
 float a=strand.z+traits.y;
 vec2 radial=vec2(cos(a),sin(a));
 vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+vec3(.00001,0.,0.));
 vec3 p=vec3(locus.x,.072,locus.y);
 float age=clamp(1.+h/traits.x,0.,1.);
 q=uv;v=vec4(h,kind,id,age);
 if(kind>2.5){
  // The ascending glints reverse into a fan of incandescent fragments.
  float cycle=fract(id+age*1.24);
  float travel=age*.42+cycle*.86;
  float scatter=locus.z*(.16+.71*id)+t*(1.2+id*2.3);
  float rise=t*(3.1+11.*id)-18.*t*t;
  if(h<0.){
   scatter=locus.z*(.92-.48*cycle)*(.63+.37*id);
   rise=travel*(.47+id);
   w*=sin(cycle*3.14159)*(.5+.7*age);
  }else{
   w*=1.51*(1.-smoothstep(.18,.49,t));
  }
  p.xz+=radial*scatter;
  p.y+=rise;
  p+=right*uv.x*w;
  float stretch=(uv.y-.5)*w*(h<0.?4.:7.);
  p.y+=stretch;
  if(h>=0.)p.xz+=radial*stretch*.46;
 }else{
  if(h<0.||h>.39){gl_Position=vec4(2.,2.,2.,1.);return;}
  float k=uv.y;
  float lift=1.-pow(1.-min(1.,t*12.+.17),3.);
  float open=smoothstep(.06,.34,t);
  float reach=mix(position.y,1.,open*.34);
  p.y+=traits.z*reach*lift;
  float lean=position.x*(.87+.56*open);
  if(kind>1.5){
   lean+=.053*sin(k*62.+floor(t*52.)*12.+id*40.);
  }else if(kind>.5){
   lean+=.034*sin(k*13.-t*17.+id*25.);
  }
  p.xz+=locus.z*(radial*lean+vec2(-radial.y,radial.x)*position.z);
  p+=right*(w*uv.x*locus.z)*(1.-open*.62);
 }
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const plumeFragment = `
varying vec2 q;
varying vec4 v;
void main(){
 float x=q.x,y=q.y,h=v.x,t=max(0.,h),kind=v.y,id=v.z;
 vec3 iris=vec3(.49,.045,1.52),lilac=vec3(1.72,.94,2.74);
 vec3 c;
 if(kind>2.5){
  float d=abs(x)+abs(2.*y-1.);
  c=(1.-smoothstep(.23,1.,d))*(iris+lilac*max(0.,1.-d*2.));
  c*=h<0.?.36+.7*v.w:1.-smoothstep(.08,.47,t);
 }else{
  float tail=1.-smoothstep(.76,1.,y);
  if(kind<.5){
   // Fine, shearing vertical folds leave dark gaps between hot filaments.
   float u=x+.048*sin(17.*y-21.*t+id)+.031*sin(34.*y-48.*t+id);
   float flame=.5+.5*sin(u*34.+2.7*sin(12.*y-21.*t)+id*42.);
   float thread=.5+.5*sin(73.*u+6.*y-45.*t+id*17.);
   float taper=max(.1,1.-y*.84);
   float r=abs(u)/taper;
   float end=1.-smoothstep(.46+.29*flame,1.,y);
   c=iris*(.52*exp(-3.4*r)+(.48+.67*thread)*flame*exp(-2.9*r));
   c+=lilac*(.54+.53*thread)*exp(-8.5*r-1.64*y);
   c+=lilac*1.13*exp(-2.95*r-8.7*y-18.*t);
   c*=end*(1.-smoothstep(.73,1.,abs(x)))*exp(-9.8*t);
  }else if(kind<1.5){
   float r=abs(x);
   float sheet=.66+.34*sin(8.*x+11.*y-38.*t+id*41.);
   c=(iris*.62+lilac*.32*exp(-6.*r))*sheet*(1.-smoothstep(.02,1.,r));
   c*=exp(-t*(7.+id*5.))*tail;
  }else{
   float r=abs(x);
   float flash=.69+.31*sin(113.*t+id*29.);
   c=iris*exp(-3.6*r)+lilac*(1.-smoothstep(.055,.153+min(.34,fwidth(x)),r));
   c*=flash*tail*exp(-8.*t);
  }
  c*=1.-smoothstep(.24,.39,t);
 }
 gl_FragColor=vec4(c,1.);
}`;

export function dragonPillars(parent,low=false,groundY=0){
 const T=THREE,capacity=24,root=new T.Group();
 root.name='black-dragon-violet-vents';root.position.y=groundY;root.visible=false;parent.add(root);
 let seed=673421,count=0;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const locus=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage);
 const traits=new T.InstancedBufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
 function batch(vertexShader,fragmentShader,order,points,indices,uv,strand){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(strand)g.setAttribute('strand',new T.Float32BufferAttribute(strand,4));
  g.setAttribute('locus',locus);g.setAttribute('traits',traits);g.setIndex(indices);g.instanceCount=0;
  const m=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,transparent:true,
   blending:T.AdditiveBlending,depthWrite:false,extensions:{derivatives:true}});
  m.forceSinglePass=true;
  const obj=new T.Mesh(g,m);obj.frustumCulled=false;obj.renderOrder=order;root.add(obj);
  return g;
 }
 const disc=batch(groundVertex,groundFragment,7,[-1,-1,0,1,-1,0,-1,1,0,1,1,0],[0,1,2,2,1,3]);
 const points=[],uv=[],strand=[],indices=[];
 function ribbon(kind,n,a,w,height,radius,start=0,offset=0){
  const id=random(),bend=(random()-.5)*.3;
  let dx=0,dz=0;
  for(let i=0;i<=n;i++){
   const k=i/n,j=points.length/3;
   if(kind===2){dx=.49*dx+(random()-.5)*.26;dz=.46*dz+(random()-.5)*.24;}
   const x=offset+radius*k+dx,z=dz+(kind===1?bend*k:0);
   const width=w*(kind===1?Math.pow(1.-k,.67):kind===2?1.-.66*k:1.);
   for(const s of [-1,1]){
    points.push(x,start+height*k,z);uv.push(s,k);strand.push(kind,width,a,id);
   }
   if(i>0)indices.push(j-2,j-1,j,j,j-1,j+1);
  }
 }
 ribbon(0,1,0,.81,1,0);
 const sheets=low?7:12,bolts=low?3:5;
 for(let i=0;i<sheets;i++)ribbon(1,8,6.283*(i+random()*.67)/sheets,
  .086+.172*random(),.32+.66*random(),.24+.63*random(),0,.08+.27*random());
 for(let i=0;i<bolts;i++){
  const a=6.283*(i+random()*.7)/bolts;
  ribbon(2,low?15:24,a,.052+.037*random(),.52+.46*random(),.09+.31*random(),0,.34+.16*random());
 }
 for(let i=0;i<(low?12:25);i++)ribbon(3,1,random()*6.283,.015+random()*.028,0,0);
 const plume=batch(plumeVertex,plumeFragment,12,points,indices,uv,strand);
 function refresh(){
  disc.instanceCount=plume.instanceCount=count;root.visible=count>0;
  locus.needsUpdate=traits.needsUpdate=true;
 }
 return {
  spawn(x,z,r,wind,elapsed=0){
   if(elapsed>=wind+.5||count>=capacity)return;
   const i=count++;
   locus.setXYZW(i,x,z,r,elapsed-wind);
   traits.setXYZ(i,Math.max(.001,wind),6.283*random(),6.7+random()*2.14);
   refresh();
  },
  update(dt){
   if(!count)return;
   for(let i=count-1;i>=0;i--){
    let t=locus.getW(i)+dt;
    if(Math.abs(t)<.000001)t=0;
    if(t>=.5-.000001){
     --count;
     if(i!==count){locus.copyAt(i,locus,count);traits.copyAt(i,traits,count);}
    }else locus.setW(i,t);
   }
   refresh();
  },
  clear(){count=0;refresh();},
  dispose(){
   count=0;parent.remove(root);
   for(const m of root.children){m.geometry.dispose();m.material.dispose();}
   root.clear();
  }
 };
}
