// Authored rigid anatomy for the black dragon. Hundreds of raised scales are
// merged into each articulated section instead of becoming separate draws.
export const dv=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const dc=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const ds=(a,b,x)=>{const t=dc((x-a)/(b-a));return t*t*(3-2*t);};

export function dragonSweep(points,radii,segments=24,sides=12,grain=0){
 const path=new THREE.CatmullRomCurve3(points.map(p=>dv(...p)),false,'centripetal');
 const frame=path.computeFrenetFrames(segments,false),p=[],uv=[],ix=[];
 for(let i=0;i<=segments;i++){
  const t=i/segments,q=path.getPoint(t),a=t*(radii.length-1),j=Math.min(radii.length-2,Math.floor(a)),k=a-j;
  const rx=radii[j][0]+(radii[j+1][0]-radii[j][0])*k,ry=radii[j][1]+(radii[j+1][1]-radii[j][1])*k;
  for(let c=0;c<=sides;c++){
   const ang=c/sides*Math.PI*2,skin=1+grain*Math.sin(t*Math.PI)*(.62*Math.sin(ang*7+t*31)+.38*Math.sin(ang*11-t*19)),w=q.clone().addScaledVector(frame.normals[i],Math.cos(ang)*rx*skin).addScaledVector(frame.binormals[i],Math.sin(ang)*ry*skin);
   p.push(w.x,w.y,w.z);uv.push(c/sides,t);
   if(i<segments&&c<sides){const n=i*(sides+1)+c;ix.push(n,n+sides+1,n+1,n+1,n+sides+1,n+sides+2);}
  }
 }
 for(const [row,reverse]of [[0,false],[segments,true]]){
  const center=p.length/3,q=path.getPoint(row/segments);p.push(q.x,q.y,q.z);uv.push(.5,row/segments);
  for(let c=0;c<sides;c++){const a=row*(sides+1)+c,b=a+1;ix.push(center,reverse?a:b,reverse?b:a);}
 }
 return dragonGeometry(p,uv,ix);
}
// Rounded, asymmetric keratin scutes. The lifted ridge has an off-centre peak
// and a thin overlapping rear lip, unlike the old repeated metal hexagons.
export function dragonScale(center,normal,width,length,depth=.04,angle=0,seed=0){
 const n=dv(...normal).normalize(),up=Math.abs(n.y)>.85?dv(0,0,1):dv(0,1,0),right=dv().crossVectors(up,n).normalize(),long=dv().crossVectors(n,right).normalize(),c=dv(...center);
 right.applyAxisAngle(n,angle);long.applyAxisAngle(n,angle);
 const shape=[[-.46,-.24],[-.50,.03],[-.38,.28],[-.16,.46],[.03,.57],[.23,.38],[.44,.13],[.46,-.17],[.26,-.40],[-.16,-.42]],p=[],uv=[],ix=[];
 for(const[shrink,lift]of [[1,0],[.76,depth*.70],[.20,depth]])for(let j=0;j<shape.length;j++){
  const [x,y]=shape[j],jitter=1+.055*Math.sin(seed*1.31+j*2.7),v=c.clone().addScaledVector(right,(x*jitter*shrink+.06*(1-shrink))*width).addScaledVector(long,(y*shrink-.08*(1-shrink))*length).addScaledVector(n,lift*(.92+.08*Math.sin(j+seed)));
  p.push(...v.toArray());uv.push(x+.5,y+.5);
 }
 const N=shape.length;
 for(let r=0;r<2;r++)for(let j=0;j<N;j++){const a=r*N+j,b=r*N+(j+1)%N;ix.push(a,b,a+N,b,b+N,a+N);}
 for(let j=1;j<N-1;j++)ix.push(N*2,N*2+j,N*2+j+1);
 return dragonGeometry(p,uv,ix);
}
export function dragonGeometry(p,uv,ix){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
export function dragonPlate(center,normal,width,length,depth=.05,angle=0){
 const n=dv(...normal).normalize(),up=Math.abs(n.y)>.85?dv(0,0,1):dv(0,1,0),right=dv().crossVectors(up,n).normalize(),long=dv().crossVectors(n,right).normalize();
 if(angle){right.applyAxisAngle(n,angle);long.applyAxisAngle(n,angle);}
 const shape=[[-.48,-.27],[-.47,.12],[0,.56],[.47,.12],[.48,-.27],[0,-.48]],pos=[],uv=[],ix=[],c=dv(...center);
 for(const [scale,lift]of [[1,0],[.85,depth*.8],[.08,depth]])for(const[x,y]of shape){const p=c.clone().addScaledVector(right,x*width*scale).addScaledVector(long,y*length*scale).addScaledVector(n,lift);pos.push(...p.toArray());uv.push(x+.5,y+.5);}
 for(let r=0;r<2;r++)for(let j=0;j<6;j++){const a=r*6+j,b=r*6+(j+1)%6;ix.push(a,b,a+6,b,b+6,a+6);}
 for(let j=1;j<5;j++)ix.push(12,12+j,13+j);
 const back=pos.length/3;
 for(const[x,y]of shape){const p=c.clone().addScaledVector(right,x*width).addScaledVector(long,y*length).addScaledVector(n,-.01);pos.push(...p.toArray());uv.push(0,0);}
 for(let j=0;j<6;j++){const k=(j+1)%6;ix.push(j,back+j,k,k,back+j,back+k);}
 for(let j=1;j<5;j++)ix.push(back,back+j+1,back+j);
 return dragonGeometry(pos,uv,ix);
}
export class DragonBatch{
 constructor(){this.p=[];this.n=[];this.d=[];this.ix=[];this.pieces=0;}
 add(g,slot=0){
  const a=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,off=this.p.length/3;
  for(let i=0;i<a.count;i++){this.p.push(a.getX(i),a.getY(i),a.getZ(i));this.n.push(n.getX(i),n.getY(i),n.getZ(i));this.d.push(slot,u?u.getX(i):0,u?u.getY(i):0,1);}
  if(g.index)for(const i of g.index.array)this.ix.push(off+i);else for(let i=0;i<a.count;i++)this.ix.push(off+i);
  this.pieces++;g.dispose();return this;
 }
 sweep(points,radii,slot=0,segments=20,sides=12){return this.add(dragonSweep(points,radii,segments,sides,slot===0?.024:slot===2?.018:0),slot);}
 horn(points,base,slot=2){return this.sweep(points,[[base,base*.9],[base*.77,base*.69],[base*.33,base*.28],[.006,.006]],slot,16,9);}
 plate(center,normal,width,length,depth=.05,slot=1,angle=0){return this.add(dragonPlate(center,normal,width,length,depth,angle),slot);}
 scale(center,normal,width,length,depth=.05,slot=1,angle=0,seed=0){return this.add(dragonScale(center,normal,width,length,depth,angle,seed),slot);}
 flesh(center,radii,slot=0){const g=new THREE.SphereGeometry(1,16,12);g.scale(...radii);g.translate(...center);return this.add(g,slot);}
 line(points,r=.018,slot=4){return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>dv(...p))),Math.max(10,points.length*5),r,5,false),slot);}
 finish(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('aData',new THREE.Float32BufferAttribute(this.d,4));g.setIndex(this.ix);g.computeBoundingSphere();return g;}
}
