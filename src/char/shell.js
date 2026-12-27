// A swept close-out surface. The profiles carry half-widths, not diameters.
// Each ring is [height, width, depth, offsetZ, offsetX, rise at sides].
// Adjacent materials sample the same derivatives at their shared boundary.
import { S,EM } from './mech_mat.js';
const tau=2*Math.PI,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const low=()=>typeof window!=='undefined'&&window.__G?.qname==='low';
function at(r,a,squash){
 const s=Math.sin(a),c=Math.cos(a);
 return V((r[4]||0)+r[1]*s*(1+squash*c*c),r[0]+s*s*(r[5]||0),
   (r[3]||0)+(r[2]??r[1])*c*(1+squash*s*s));
}
export function shell(k,slot,profile,opt={}){
 const {curve=.115,seg=20,em=0,start=0,span=tau,finish=0}=opt;
 const n=Math.max(6,Math.round(seg*(low()?.7:1)));
 const rows=profile.map(r=>Array.from({length:n+1},(_,j)=>at(r,start+span*j/n,curve).applyMatrix4(k.m)));
 const last=rows.length-1,norms=[],dir=V(),prev=V(),next=V(),seed=k.r();
 // Tangent of the rounded section crossed with arc-length weighted profile
 // tangents keeps narrow bevels from throwing shadows across the whole shell.
 for(let i=0;i<=last;i++){
  const row=rows[i],planes=[];
  for(let j=0;j<=n;j++){
   const a=start+span*j/n,p=row[j];
   const side=at(profile[i],a+.002,curve).applyMatrix4(k.m)
     .sub(at(profile[i],a-.002,curve).applyMatrix4(k.m)).normalize();
   prev.subVectors(p,rows[Math.max(0,i-1)][j]).normalize();
   next.subVectors(rows[Math.min(last,i+1)][j],p).normalize();
   dir.addVectors(prev,next);
   planes.push(side.cross(dir).normalize());
  }
  norms.push(planes);
 }
 let material=slot;
 function put(i,j){
   const p=rows[i][j],q=norms[i][j];
   k.pos.push(p.x,p.y,p.z);k.nrm.push(q.x,q.y,q.z);
   k.am.push(material,seed,em,1);k.af.push(j/n,i/last,100,100+finish);k.bi.push(k._bone);
 }
 for(let i=0;i<last;i++){
  material=typeof slot==='function'?slot(i):slot;
  for(let j=0;j<n;j++){
   put(i,j);put(i,j+1);put(i+1,j);
   put(i,j+1);put(i+1,j+1);put(i+1,j);
  }
 }
}
// Reflect the narrow light guide onto a wider, recessed lip below it.
// Encoding the cross-section in the existing face attribute costs no draw.
export function lamp(k,r,opt={}){
 const {width=.003, spill=.015, span=2.45,angle=0,curve=.115,seg=32,em=EM.SENSOR}=opt;
 const base=(v,b)=>[r[0]+v,r[1]+b,r[2]+b,r[3]||0,r[4]||0,r[5]||0];
 const rails=[base(-spill,.0003),base(-width,.0011),base(0,.0017),base(width,.0011),base(1.52*width,.0004)];
 shell(k,S.GLOW,rails,{seg,start:angle-span/2,span,curve,em,finish:2});
}
export function cap(k,slot,center,x,y=x,z=x,seg=16,em=0){
 k.slot(slot,em).ball(center,1,{scale:[x,y,z],seg,rings:Math.max(5,Math.round(seg*.5)),smooth:true});
}
export function spindle(k,slot,a,b,r,r1=r,seg=12,em=0){
 k.slot(slot,em).cyl(a,b,r,r1,{seg,smooth:true});
}
export function hinge(k,o,r,sign=1){
 k.at(o,[0,0,-Math.PI*.5*sign],()=>{
  k.scl(r);
  shell(k,S.FRAME,[[-.83,.23],[-.79,.68],[-.63,.86],[-.31,.988],[.27,.988],[.58,.9],[.69,.82],[.78,.62],[.80,.004]],{curve:0,seg:16});
  shell(k,S.STEEL,[[.73,.51],[.76,.63],[.8,.67],[.833,.588],[.841,.484]],{seg:20,curve:0});
  shell(k,S.GUN,[[.809,.44],[.84,.52],[.886,.438],[.903,.273],[.909,.006]],{curve:0,seg:18,finish:1});
 });
}
