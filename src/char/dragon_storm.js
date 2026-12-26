// Air is ionised along the leading spars and the wake of each wing.
// Ribbons are expanded in view space so that a bank never turns them
// edge-on. All the strokes, forks and their falloff share a single draw.
import {dv,ds} from './dragon_geometry.js';
const PI=Math.PI;
const gauss=x=>Math.exp(-x*x);
const crests=[.116,.17,.373,.511,.671,.778];
const strandCount=14, steps=24, forks=2, nodes=steps+1;
const width=nodes*2, points=strandCount*(forks+1)*width;
const VS=`
attribute vec3 tangentArc;
attribute vec3 arc;
varying vec2 beam;
void main(){
 vec4 center=modelViewMatrix*vec4(position,1.);
 vec3 t=mat3(modelViewMatrix)*tangentArc;
 float s=length(modelViewMatrix[0].xyz);
 vec2 d=t.xy*(-center.z)+t.z*center.xy;
 vec2 side=normalize(vec2(-d.y,d.x)+vec2(.000001,0.));
 center.xy+=side*arc.x*arc.y*s;
 beam=arc.xz;
 gl_Position=projectionMatrix*center;
}`;
const FS=`
varying vec2 beam;
void main(){
 float d=abs(beam.x);
 float filterW=clamp(fwidth(beam.x)*.39,.017,.53);
 float core=(1.-smoothstep(.016,.053+filterW,d))*.078/(.077+filterW);
 float aura=exp(-d*5.7)*(1.-d*d);
 vec3 c=vec3(.354,.045,1.11)*aura+vec3(1.48,1.23,1.68)*core;
 gl_FragColor=vec4(c*beam.y,1.);
}`;
function field(a){
 const f=Math.sin(a*78.233)*43758.531;
 return f-Math.floor(f)-.5;
}
const attr=n=>new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);
export class DragonStorm{
 constructor(d){
  const g=new THREE.BufferGeometry(),ix=[];
  this.pos=attr(points);this.dir=attr(points);this.arc=attr(points);
  g.setAttribute('position',this.pos);g.setAttribute('tangentArc',this.dir);g.setAttribute('arc',this.arc);
  for(let c=0;c<strandCount*(forks+1);c++)for(let j=0;j<steps;j++){
   const i=c*width+2*j;ix.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  g.setIndex(ix);
  const mat=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,side:THREE.DoubleSide,
   transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,extensions:{derivatives:true}});
  d.geometries.add(g);d.materials.add(mat);
  const m=this.mesh=new THREE.Mesh(g,mat);
  m.name='nagi-ion-wake';m.frustumCulled=false;m.renderOrder=4;m.visible=false;
  d.root.add(m);
  this.path=Array.from({length:nodes},()=>dv());this.twig=this.path.map(()=>dv());
  this.sites=Array.from({length:10},()=>dv());this.local=new THREE.Matrix4();
  this.delta=dv();this.branchEnd=dv();
 }
 // Correlated displacement. Major turns persist for a leader's lifetime,
 // while the fine filaments travel towards its tip.
 trace(line,start,end,id,phase,up,back,scatter){
  const seed=id*73.293+137.3*Math.floor(phase),r=phase-Math.floor(phase);
  for(let j=0;j<=steps;j++){
   const u=j/steps,m=4*u*(1-u),s=scatter*Math.min(1,3*m);
   const a=seed+j,b=seed+Math.floor(j/4)*.431,f=field(a+.1)*.38;
   line[j].copy(start).lerp(end,u);
   line[j].x+=s*(field(b)*.58+field(a)*.44+.084*Math.sin(j-r*9));
   line[j].y+=s*(field(b+3.9)*.61+field(a+3.7)*.59+f*r)+up*m;
   line[j].z+=s*(field(b+4.3)*.33+field(a+6.8)*.65)+back*m;
  }
 }
 stroke(line,index,power,size,taper){
  for(let i=0;i<nodes;i++){
   const q=line[i],t=i/steps,k=index*width+i*2;
   const v=this.delta.subVectors(line[Math.min(i+1,steps)],line[Math.max(0,i-1)]);
   const w=size*(1.-t*taper),p=power*(.8+.2*Math.sin(t*PI))*(1.-ds(.83,1,t)*taper);
   this.pos.setXYZ(k,q.x,q.y,q.z);this.pos.setXYZ(k+1,q.x,q.y,q.z);
   this.dir.setXYZ(k,v.x,v.y,v.z);this.dir.setXYZ(k+1,v.x,v.y,v.z);
   this.arc.setXYZ(k,-1,w,p);this.arc.setXYZ(k+1,1,w,p);
  }
 }
 arcChain(from,to,up,back,noise,gain,w,taper=0){
  const id=this.count++,phase=this.clock*(4.75+(id%3)*.31)+id*.427;
  const flash=Math.sin(PI*(phase%1));
  const power=this.power*gain*(.23+.77*flash*flash)*(1+.25*field(id+Math.floor(phase)));
  this.trace(this.path,from,to,id,phase,up,back,noise);
  this.stroke(this.path,id*3,power,w,taper);
  for(let f=0;f<forks;f++){
   const seed=id*17+f*4.97+Math.floor(phase)*37.1;
   const k=8+f*7+Math.floor(5*field(seed));
   const q=this.branchEnd.copy(this.path[k+6]);
   q.x+=noise*1.72*field(seed+.7);q.y+=noise*1.81*field(seed+.9);
   q.z+=noise*1.58*field(seed+.21)-.38;
   this.trace(this.twig,this.path[k],q,id+.124*f,phase,.07,-.085,noise*.53);
   this.stroke(this.twig,id*3+f+1,power*.73,w*.6,.96);
  }
 }
 update(d,action,p,discharge=0){
  // The second, much smaller beat dies fully away between heart cycles.
  const beat=(d.time+.95)%4.83;
  let heart=.898*gauss((beat-1.74)/.205)+.556*gauss((beat-2.10)/.272);
  const fly=action==='flight',nova=action==='nova',pillars=action==='pillars';
  const load=fly?ds(.012,.106,p)*(1.-ds(.784,.896,p)):
   nova?ds(.043,.52,p)*(1-ds(.684,.835,p)):
   pillars?ds(.036,.206,p)*(1-ds(.866,.962,p)):0;
  let crest=0;
  if(fly)for(const stroke of crests)crest+=gauss((p-stroke)/.031);
  if(fly)heart=Math.max(heart,.95*gauss((p-.1)/.055),.79*gauss((p-.707)/.094));
  if(nova){
   crest=.67*gauss((p-.527)/.075)+1.26*gauss((p-.65)/.028);
   heart=Math.max(heart,load*(.61+.51*crest));
  }
  if(pillars){
   crest=1.25*discharge;
   heart=Math.max(heart,load*(.69+.51*crest));
  }
  d.uniforms.uHeart.value=.69*heart*(action==='death'?1.-ds(0,.37,p):1);
  d.uniforms.uStorm.value=load*(.27+.67*crest);
  this.mesh.visible=load>.001;
  if(!this.mesh.visible)return;
  this.power=load*(.84+.69*crest);this.clock=p*(nova?2.55:pillars?3.45:4.2);this.count=0;
  const local=this.local.copy(d.root.matrixWorld).invert();
  for(const wing of d.wings){
   const s=wing.side;
   const [tip,wrist,spur,elbow,horn,jowl,brow,neck,shoulder,wake]=this.sites;
   const a=wing.web.geometry.attributes.position;
   const m=wing.web.matrixWorld;
   const contact=(out,k)=>out.fromBufferAttribute(a,wing.ionIndices[k]).applyMatrix4(m).applyMatrix4(local);
   contact(tip,0);contact(wrist,1);contact(spur,2);
   const anchor=(out,node,x,y,z)=>out.set(s*x,y,z).applyMatrix4(node.matrixWorld).applyMatrix4(local);
   anchor(elbow,wing.group,1.65,1.24,-.28);anchor(shoulder,wing.group,.16,.13,.15);
   anchor(horn,d.head,.51,1.48,-1.43);anchor(brow,d.head,.28,.41,.19);
   anchor(jowl,d.head,.54,.18,-.38);anchor(neck,d.neck[3],.38,.02,.15);
   const fronts=.94+.27*Math.sin(p*31.+s);
   this.arcChain(shoulder,wrist,.67,.35,.64,.97,.182);
   this.arcChain(wrist,tip,.56,.21,.75,fronts,.194);
   this.arcChain(tip,spur,.31,-.76,.72,.87,.163);
   if(nova){
    // Charge between the wing digits, then ground both arcs on the stomp.
    const ground=ds(.565,.65,p);
    wake.set(s*7.68,.08,-1.58+.54*Math.sin(42*p+s)).lerp(elbow,1-ground);
    this.arcChain(tip,wake,.22,-.15,.46,.93+.38*ground,.176,.95-.81*ground);
   }else if(pillars){
    // Upward leaders echo each volley without drawing a new floor target.
    wake.copy(tip);wake.x-=s*(.62+.31*Math.sin(27*p+s));wake.z+=.72;
    wake.y+=1.12+1.57*crest;
    this.arcChain(tip,wake,.16,-.13,.49,.74+.44*crest,.17,.92);
   }else{
    wake.copy(tip);wake.z-=3.15+1.58*crest;wake.x+=s*.65;wake.y+=.39*Math.sin(37*p+s);
    this.arcChain(tip,wake,.22,-.15,.61,.93,.176,.95);
   }
   this.arcChain(horn,elbow,.87,-.42,.69,.70,.154);
   this.arcChain(brow,horn,.18,.05,.32,.81,.121);
   this.arcChain(jowl,neck,-.28,.15,.38,.66,.123);
  }
  this.pos.needsUpdate=this.dir.needsUpdate=this.arc.needsUpdate=true;
 }
}
