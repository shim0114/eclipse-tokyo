// Authored rigid anatomy for the black dragon. Hundreds of raised scales are
// merged into each articulated section instead of becoming separate draws.
export const dv=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const dc=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const ds=(a,b,x)=>{const t=dc((x-a)/(b-a));return t*t*(3-2*t);};

export function dragonSweep(points,radii,segments=24,sides=12,grain=0){
 const path=new THREE.CatmullRomCurve3(points.map(p=>dv(...p)),false,'centripetal');
 // Parallel-transport an anatomical left/right axis. Sampling the centre in
 // curve space but using arc-length frames used to shear the jaw and horns.
 const p=[],uv=[],ix=[],right=dv(1,0,0),binormal=dv(),prev=path.getTangent(0),qRot=new THREE.Quaternion();
 if(Math.abs(prev.x)>.95)right.set(0,1,0);
 right.addScaledVector(prev,-right.dot(prev)).normalize();
 const radius=(axis,j)=>radii[dc(j,0,radii.length-1)][axis];
 const value=(j,u,axis)=>{
   const a=radius(axis,j),b=radius(axis,j+1);
   const da=(b-radius(axis,j-1))*.5,db=(radius(axis,j+2)-a)*.5;
   return Math.max(.001,a+u*(da+u*(3*(b-a)-2*da-db+u*(da+db-2*(b-a)))));
 };
 for(let i=0;i<=segments;i++){
  const t=i/segments,q=path.getPoint(t),a=t*(radii.length-1),j=Math.min(radii.length-2,Math.floor(a)),k=a-j;
  const tangent=path.getTangent(t);
  right.applyQuaternion(qRot.setFromUnitVectors(prev,tangent));
  binormal.crossVectors(tangent,right).normalize();
  prev.copy(tangent);
  const rx=value(j,k,0),ry=value(j,k,1);
  for(let c=0;c<=sides;c++){
   const ang=c/sides*Math.PI*2;
   // The crown grows in uneven layers around a twisted, four-sided core.
   // Losing a small part of one ridge leaves a notch in the silhouette.
   let flute=0;
   if(grain>.05 && sides>=12){
    const f=4*ang-3.1*t,ring=49*t+1.3*Math.sin(2*ang+3*t)+.44*Math.sin(29*t);
    flute=.119*Math.cos(f)+.05*Math.cos(2*f)+.041*Math.sin(3*ang+6*t)
     +(.052*Math.cos(ring)-.122*dc(Math.cos(ring)-.57))*(1.-t)
     -.256*Math.max(0,Math.cos(ang+points[0][0]*6))**6*Math.exp(-((t-.68)**2)/.00086);
   }
   const skin=1+Math.sin(t*Math.PI)*(flute+grain*(.63*Math.sin(ang*5+t*5)+.37*Math.sin(ang*9-t*4)));
   const w=q.clone().addScaledVector(right,Math.cos(ang)*rx*skin).addScaledVector(binormal,Math.sin(ang)*ry*skin);
   p.push(w.x,w.y,w.z);uv.push(c/sides,t);
   if(i<segments&&c<sides){const n=i*(sides+1)+c;ix.push(n,n+1,n+sides+1,n+1,n+sides+2,n+sides+1);}
  }
 }
 // Each cap has its own normal. The duplicated UV seam shares the normal
 // of both adjacent faces even on very gently curved parts.
 for(const [row,reverse]of [[0,false],[segments,true]]){
  const center=p.length/3,q=path.getPoint(row/segments);p.push(q.x,q.y,q.z);uv.push(.5,row/segments);
  for(let c=0;c<=sides;c++){
   const i=(row*(sides+1)+c)*3;
   p.push(p[i],p[i+1],p[i+2]);uv.push(c/sides,row/segments);
   if(c<sides){const a=center+c+1,b=a+1;ix.push(center,reverse?a:b,reverse?b:a);}
  }
 }
 const geo=dragonGeometry(p,uv,ix),norm=geo.attributes.normal;
 for(let r=0;r<=segments;r++){
  const a=r*(sides+1),b=a+sides;
  const n=dv().fromBufferAttribute(norm,a).add(dv().fromBufferAttribute(norm,b)).normalize();
  norm.setXYZ(a,n.x,n.y,n.z);norm.setXYZ(b,n.x,n.y,n.z);
 }
 return geo;
}
// Rounded, asymmetric keratin scutes. The lifted ridge has an off-centre peak
// and a thin overlapping rear lip, unlike the old repeated metal hexagons.
export function dragonScale(center,normal,width,length,depth=.04,angle=0,seed=0){
 const n=dv(...normal).normalize(),up=Math.abs(n.y)>.85?dv(0,0,1):dv(0,1,0),right=dv().crossVectors(up,n).normalize(),long=dv().crossVectors(n,right).normalize(),c=dv(...center);
 right.applyAxisAngle(n,angle);long.applyAxisAngle(n,angle);
 const shape=[[-.46,-.24],[-.50,.03],[-.38,.28],[-.16,.46],[.03,.57],[.23,.38],[.44,.13],[.46,-.17],[.26,-.40],[-.16,-.42]],p=[],uv=[],ix=[];
 for(const[shrink,lift]of [[1,0],[.76,depth*.70],[.20,depth]])for(let j=0;j<shape.length;j++){
  const [x,y]=shape[j],jitter=1+.055*Math.sin(seed*1.31+j*2.7),v=c.clone().addScaledVector(right,(x*jitter*shrink+.06*(1-shrink))*width).addScaledVector(long,(y*shrink-.08*(1-shrink))*length).addScaledVector(n,lift*(.92+.08*Math.sin(j+seed)));
  p.push(...v.toArray());uv.push(shrink,y+.5);
 }
 const N=shape.length;
 for(let r=0;r<2;r++)for(let j=0;j<N;j++){const a=r*N+j,b=r*N+(j+1)%N;ix.push(a,b,a+N,b,b+N,a+N);}
 for(let j=1;j<N-1;j++)ix.push(N*2,N*2+j,N*2+j+1);
 return dragonGeometry(p,uv,ix);
}
export function dragonGeometry(p,uv,ix){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
export class DragonBatch{
 constructor(){this.p=[];this.n=[];this.d=[];this.ix=[];this.pieces=0;}
 add(g,slot=0){
  const a=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,off=this.p.length/3;
  for(let i=0;i<a.count;i++){this.p.push(a.getX(i),a.getY(i),a.getZ(i));this.n.push(n.getX(i),n.getY(i),n.getZ(i));this.d.push(slot,u?u.getX(i):0,u?u.getY(i):0,1);}
  if(g.index)for(const i of g.index.array)this.ix.push(off+i);else for(let i=0;i<a.count;i++)this.ix.push(off+i);
  this.pieces++;g.dispose();return this;
 }
 sweep(points,radii,slot=0,segments=20,sides=12){return this.add(dragonSweep(points,radii,segments,sides,slot===14?.062:slot===0?.005:slot===2?.035:0),slot);}
 horn(points,base,slot=2){
  // Fine inlays and teeth need fewer rings than the silhouette of a horn.
  const small=base<.055,medium=base<.097;
  return this.sweep(points,[[base,base*.9],[base*.77,base*.69],[base*.33,base*.28],[.004,.004]],slot,small?9:medium?12:16,small?6:medium?8:9);
 }
 // Place each corner of each scale on the interpolated skin. Outer loops
 // bury slightly below the hide. Only the keels break the silhouette.
 coat(points,radii,rows=7,cols=12,height=.035,dir=1){
  const segs=rows*3,sides=cols*2;
  const hide=dragonSweep(points,radii,segs,sides,.028);
  const a=hide.attributes.position,n=hide.attributes.normal,p=[],uv=[],ix=[];
  const outline=[[-.54,-.13],[-.45,.16],[-.14,.55],[.042,.73],[.42,.24],[.51,-.19],[.26,-.45],[-.26,-.43]];
  const origin=dv(),normal=dv(),temp=dv();
  function sample(u,v,h){
   const s=((u+1)%1)*sides,t=dc(v)*segs,c=Math.floor(s),r=Math.min(segs-1,Math.floor(t));
   origin.set(0,0,0);normal.set(0,0,0);
   for(let j=0;j<2;j++)for(let k=0;k<2;k++){
    const w=(k?s-c:1-s+c)*(j?t-r:1-t+r),index=(r+j)*(sides+1)+c+k;
    origin.addScaledVector(temp.fromBufferAttribute(a,index),w);
    normal.addScaledVector(temp.fromBufferAttribute(n,index),w);
   }
   origin.addScaledVector(normal.normalize(),h);
   p.push(origin.x,origin.y,origin.z);
  }
  function tri(i,j,k){if(dir===1)ix.push(i,k,j);else ix.push(i,j,k);}
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const id=(y*cols+x)*43.717+rows*.32,i=p.length/3,age=.5+.5*Math.sin(id*1.1),lift=height*(.522+.217*age);
   const u=(x+.51*(y%2)+.083*Math.sin(id))/cols,v=(y+.5+.092*Math.cos(id*.63))/rows;
   for(const shrink of [1,.63])for(let j=0;j<8;j++){
    const [dx,dy]=outline[j],q=shrink*(1.012+.09*Math.sin(id+j*2.43));
    sample(u+dx*q/cols,v+dir*(dy*q+.12*(1-shrink))/rows,shrink===1?-.25*lift:lift*(.45+.37*dy));
    uv.push(shrink,age);
   }
   sample(u+.04/cols,v+dir*.27/rows,lift);uv.push(0,age);
   for(let j=0;j<8;j++){
    const k=(j+1)%8;
    tri(i+j,i+k,i+j+8);tri(i+k,i+k+8,i+j+8);tri(i+j+8,i+k+8,i+16);
   }
  }
  this.pieces+=rows*cols-1;
  this.add(hide,0);return this.add(dragonGeometry(p,uv,ix),12);
 }
 scale(center,normal,width,length,depth=.05,slot=1,angle=0,seed=0){return this.add(dragonScale(center,normal,width,length,depth,angle,seed),slot===1?12:slot);}
 eye(sign){
  const along=dv(sign*.61,0,-.7924),normal=dv(sign*.7924,0,.61),center=dv(sign*.378,.084,.321);
  for(const socket of [true,false]){
   const p=[],uv=[],ix=[],cols=18,rows=8;
   for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
    const u=i/cols*2-1,v=j/rows*2-1,h=Math.pow(Math.max(0,1-u*u),.76);
    const q=center.clone().addScaledVector(along,u*(socket?.218:.17));
    q.y+=u*.06+v*h*(socket?.071:.035)+.011*u*u-.001;
    q.addScaledVector(normal,.054-.034*u*u+(socket?0:.005+.012*h*(1-v*v)));
    p.push(...q.toArray());uv.push(u,v*h);
    const a=i*(rows+1)+j;if(i<cols&&j<rows)ix.push(a,a+1,a+rows+1,a+rows+1,a+1,a+rows+2);
   }
   this.add(dragonGeometry(p,uv,ix),socket?11:8);
  }
  return this;
 }
 flesh(center,radii,slot=0){
  const size=Math.max(...radii);
  const g=new THREE.SphereGeometry(1,size<.12?10:16,size<.12?7:12);g.scale(...radii);g.translate(...center);return this.add(g,slot);}
 line(points,r=.018,slot=4){return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>dv(...p))),Math.max(10,points.length*5),r,5,false),slot);}
 finish(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('aData',new THREE.Float32BufferAttribute(this.d,4));g.setIndex(this.ix);g.computeBoundingSphere();return g;}
}
