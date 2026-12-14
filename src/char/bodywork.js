// A skinned loft in the Kit coordinate system. The mesh stays indexed at
// native density. Trim, skins, glass and light pipes share a single draw.
// Sections in millimetres: elevation, transverse and fore/aft radii, z offset,
// rise at the sides, x offset, half aperture (radians), roll across the axis.
const PI=Math.PI, V=()=>new THREE.Vector3();
export function loft(k,material,rows,opt={}){
 const {seg=20,round=.16,az=0,span=PI,finish=0,skin,em=0,bend}=opt;
 const low=globalThis.window?.__G?.qname==='low';
 const n=Math.max(6,2*Math.round(seg*(low ? .35 : .5)));
 const seed=k.r(), last=rows.length-1;
 const sample=(i,t)=>{
  const [y,w,h,z=0,lift=0,x=0,arc=span,roll=0]=rows[i];
  const a=az+(t*2-1)*arc, s=Math.sin(a), c=Math.cos(a);
  const p=V().set(x+w*s*(1+round*c*c),y+lift*s*s+roll*s,z+h*c*(1+round*s*s));
  if(bend)bend(p,i,s,c,t);
  return p.multiplyScalar(.001).applyMatrix4(k.m);
 };
 const axis=Math.sign(k.m.determinant());
 const points=rows.map((_,i)=>Array.from({length:n+1},(_,j)=>sample(i,j/n)));
 const normal=V(),a=V(),b=V();
 const indices=k.indices??(k.indices=[]);
 // Preserve the non-indexed triangles from standard Kit primitives
 // between two lofts, e.g. the finger bones on either side of the body.
 for(let i=k.indexEnd??0;i<k.count;i++)indices.push(i);
 function strip(i,slot,fx){
  const start=k.count;
  for(let j=0;j<=n;j++){
   const t=j/n,p=points[i][j];
   a.subVectors(p,points[Math.max(0,i-1)][j]).normalize();
   b.subVectors(points[Math.min(i+1,last)][j],p).normalize();
   normal.subVectors(sample(i,t+.00012),sample(i,t-.00012)).cross(a.add(b)).normalize().multiplyScalar(axis);
   k.pos.push(p.x,p.y,p.z);k.nrm.push(normal.x,normal.y,normal.z);
   k.am.push(slot,seed,em,opt.shade?.(i,t)??1);
   if(fx===4)k.af.push((t-.5)*.241,(i/last-.5)*.212,100,104);
   else k.af.push(t,i/last,100,100+fx);
   if(skin){const [bone,other,weight]=skin(i,p);k.bi.push(bone);if(weight)(k.weights??=[]).push([k.count-1,other,weight]);}
   else k.bi.push(k._bone);
  }
  return start;
 }
 let prev,prior,priorFx;
 for(let i=0;i<last;i++){
  const slot=typeof material==='function'?material(i):material;
  const fx=typeof finish==='function'?finish(i):finish;
  const lo=i>0&&slot===prior&&fx===priorFx?prev:strip(i,slot,fx);
  const hi=strip(i+1,slot,fx);
  for(let j=0;j<n;j++){
   const x=lo+j,y=hi+j;
   if(axis>0)indices.push(x,x+1,y,x+1,y+1,y);else indices.push(x,y,x+1,x+1,y,y+1);
  }
  prev=hi;prior=slot;priorFx=fx;
 }
 k.indexEnd=k.count;
}
export function finishSkin(k){
 const geo=k.build();
 const {skinWeight,skinIndex}=geo.attributes;
 for(const [i,other,t] of k.weights||[]){skinWeight.setXY(i,1-t,t);skinIndex.setY(i,other)}
 for(let i=k.indexEnd;i<k.count;i++)k.indices.push(i);
 geo.setIndex(k.indices);
 return geo;
}
