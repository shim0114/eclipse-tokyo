// Small authored surfaces for the duel cast. All pieces share one skinned mesh;
// relief, bevels, piping and jewels are geometry rather than painted rectangles.
import { classicToonSet } from './classic_body.js';
import { applyToonSet } from './toon.js';
export const V = (x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const ease=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};

export function grid(rows,cols,point,reverse=false){
 const p=[],d=[],ix=[];
 for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
  const u=c/cols,v=r/rows,q=point(u,v);p.push(...q);d.push(u,v);
  if(r<rows&&c<cols){const i=r*(cols+1)+c;ix.push(i,i+1,i+cols+1,i+1,i+cols+2,i+cols+1);}
 }
 if(reverse)for(let i=0;i<ix.length;i+=3){const n=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=n;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(d,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
export function tube(points,radius=.0018,closed=false,segments=24){
 const q=points.map(p=>V(...p));return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q,closed,'centripetal'),segments,radius,5,closed);
}
// depth of a squared-off back at sin(angle) sn, as a fraction of its depth straight behind (n = 2: an ellipse)
export const backCurve=(sn,n=2.6)=>Math.pow(Math.max(0,1-Math.pow(Math.abs(sn),n)),1/n);
export function loft(profile,start=0,end=Math.PI*2,pleat=0,rows=24,cols=64){
 return grid(rows,cols,(u,v)=>{
  const t=v*(profile.length-1),i=Math.min(profile.length-2,Math.floor(t)),f=t-i;
  const a=profile[i].map((n,k)=>n+(profile[i+1][k]-n)*f),ang=start+u*(end-start),sn=Math.sin(ang),co=Math.cos(ang);
  // (a row's fifth number squares off the back the way the front is: a skirt needs it to clear the seat on the diagonals.
  // Its sixth says how square the front is — 2.6 unless given: over a bust it is squarer, see trunkOf)
  const K=a[5]||2.6,r=1+pleat*Math.pow(v,.65)*Math.cos(ang*18),z=co>0?Math.pow(Math.max(0,1-Math.pow(Math.abs(sn),K)),1/K)*a[2]:a[4]?-backCurve(sn,a[4])*(a[3]??a[2]):co*(a[3]??a[2]);
  return[sn*a[1]*r,a[0],z*r-.008];
 },profile[profile.length-1][0]<profile[0][0]);
}
// The trunk of a body sculpt as it was cut (rest pose, arms left out), measured every centimetre of height: half-width,
// reach forward and reach back. A cuirass or a skirt drawn from these numbers lies ON the figure; drawn from numbers of
// its own it stood 4 to 9 cm off her chest and 5 to 13 cm off her hips, and she read as thick.
//   at(y, n)              -> [half-width, forward, back]   (forward and back: the depth a shell needs there — see below)
//   rows(ys, room, n, k)  -> rows for loft(): the trunk at those heights with `room` to spare — a number, [side, front, back],
//                            or a function of y returning either; n squares off the back (loft's fifth number), k the
//                            front (its sixth; a number or a function of y)
//   hang(ys, top, room, n, k) -> the same for cloth hanging from `top`
const trunks=new WeakMap();
export function trunkOf(geo){
 if(trunks.has(geo))return trunks.get(geo);
 const P=geo.attributes.position,Y0=.40,STEP=.01,N=110,S2=Math.SQRT1_2,SIDE=.005;
 const empty=()=>new Float32Array(N).fill(NaN),hw=empty(),fw=empty(),bk=empty(),bq=empty();
 const sq=(u,k)=>Math.pow(Math.max(0,1-Math.pow(u,k)),1/k);
 const slice=i=>{const x=P.getX(i),y=P.getY(i),z=P.getZ(i),ax=Math.abs(x),r=Math.round((y-Y0)/STEP);if(r<0||r>=N||ax>.30)return-1;
  // (not the arm: within 8.5 cm of its axis, from the shoulder outward)
  const qx=ax-.15,qy=y-1.408,qz=z+.012,t=(qx-qy)*S2;return t>0&&Math.hypot(qx-t*S2,qy+t*S2,qz)<.085?-1:r;};
 for(let i=0;i<P.count;i++){const r=slice(i);if(r<0)continue;const ax=Math.abs(P.getX(i));if(!(hw[r]>=ax))hw[r]=ax;}
 // (a slice with too few vertices to measure takes its neighbours'; then each takes the most of itself and the slices next
 // to it, so a row placed between two slices never cuts into either)
 const fill=a=>{
  for(let pass=0;pass<N;pass++)for(let r=0;r<N;r++)if(Number.isNaN(a[r])){const lo=a[Math.max(0,r-1)],hi=a[Math.min(N-1,r+1)];a[r]=Number.isNaN(lo)?hi:Number.isNaN(hi)?lo:Math.max(lo,hi);}
  const b=Float32Array.from(a);for(let r=0;r<N;r++)a[r]=Math.max(b[Math.max(0,r-1)],b[r],b[Math.min(N-1,r+1)]);return a;};
 fill(hw);
 // Forward and back are not the body's furthest points but the DEPTHS A SHELL NEEDS to clear them. loft() draws a slice as
 // a squared-off curve that is deepest on the midline, and a body is deepest elsewhere — over each breast, over each
 // shoulder blade and buttock: a shell made as deep as the body's furthest point is too shallow exactly there, and the
 // body comes through it (two dark discs on a breastplate). So every point asks for the depth that puts the curve through
 // it, given the half-width the shell will have (the slice's, with 5 mm of room) and how square the curve is (k).
 // A curve of the usual squareness (2.6) cannot lie on a bust: to pass outside the outer side of each breast it has to be
 // 3 cm deeper on the midline than the breasts are. A squarer one (k near 5) can — which is how a breastplate is shaped.
 // (Only the middle 85 % of the width asks: at the very side the curve is nearly upright, and a point there — the front
 // of the armpit — would ask for a shell twice as deep as the body. The half-width is what clears the sides.)
 const depths=new Map();
 const depth=(k,behind)=>{const key=(behind?'b':'f')+k.toFixed(1);if(depths.has(key))return depths.get(key);
  const a=empty();
  for(let i=0;i<P.count;i++){
   const r=slice(i);if(r<0)continue;const u=Math.abs(P.getX(i))/(hw[r]+SIDE),z=(P.getZ(i)+.008)*(behind?-1:1);if(u>.85||z<=0)continue;
   const d=z/sq(u,k)+(behind?.008:-.008);if(!(a[r]>=d))a[r]=d;
  }
  fill(a);depths.set(key,a);return a;};
 const lerp=(a,y)=>{const f=Math.max(0,Math.min(N-1.001,(y-Y0)/STEP)),i=Math.floor(f);return a[i]+(a[i+1]-a[i])*(f-i);};
 // (n: how the back of the shell is drawn — 0 an ellipse, 2.6 squared off; k: how square its front is)
 const at=(y,n=0,k=2.6)=>[lerp(hw,y),lerp(depth(k,false),y),lerp(depth(n||2,true),y)];
 const row=(y,room,n,k)=>{const K=Math.round((typeof k==='function'?k(y):k)*10)/10,[w,fo,ba]=at(y,n,K),m=typeof room==='function'?room(y):room,[s,f,b]=Array.isArray(m)?m:[m,m,m];return[y,w+s,fo+f+.008,ba+b-.008,n,K];};
 const rows=(ys,room=.006,n=0,k=2.6)=>ys.map(y=>row(y,room,n,k));
 // (cloth hangs: at each height it clears the most the body asks for anywhere from `top` down to there)
 const hang=(ys,top,room=.006,n=0,k=2.6)=>ys.map(y=>{const r=row(y,room,n,k),m=typeof room==='function'?room(y):room,[s,f,b]=Array.isArray(m)?m:[m,m,m];
  for(let q=y;q<=top+1e-6;q+=STEP){const[w,fo,ba]=at(q,n,r[5]);r[1]=Math.max(r[1],w+s);r[2]=Math.max(r[2],fo+f+.008);r[3]=Math.max(r[3],ba+b-.008);}return r;});
 const T={at,rows,hang};trunks.set(geo,T);return T;
}
// The leg and the arm of a body sculpt, measured the same way, for laying plates ON them (a knee plate drawn from numbers
// of its own stood 3 cm in front of the knee it covered, a greave up to 5 cm in front of the shin):
//   leg(s)(c, y, h)     -> the point h above the leg's surface at height y, c metres round it from the front (+ toward the outside)
//   arm(s, S)(t, phi, h)-> the point h above the arm's surface t metres from the shoulder joint S along the arm, phi round it
//                          (0 = up and out, PI/2 = the front); armR(t) is the arm's radius there
const limbs=new WeakMap();
export function limbsOf(geo){
 if(limbs.has(geo))return limbs.get(geo);
 const P=geo.attributes.position,S2=Math.SQRT1_2,LY0=.08,LN=41,LS=.02,AN=28,AS=.02,A0=-.04;
 const L=[];for(let i=0;i<LN;i++)L.push([9,-9,9,-9]);
 const A=new Float32Array(AN);
 for(let i=0;i<P.count;i++){
  const x=P.getX(i),y=P.getY(i),z=P.getZ(i);if(x<.004)continue;
  const r=Math.round((y-LY0)/LS);
  if(r>=0&&r<LN&&y<.90&&Math.abs(y-(LY0+r*LS))<LS*.6){const q=L[r];q[0]=Math.min(q[0],x);q[1]=Math.max(q[1],x);q[2]=Math.min(q[2],z);q[3]=Math.max(q[3],z);}
  const qx=x-.15,qy=y-1.408,qz=z+.012,t=(qx-qy)*S2,k=Math.round((t-A0)/AS);
  if(k>=0&&k<AN&&qx>-.01){const d=Math.hypot(qx-t*S2,qy+t*S2,qz);if(d<.075&&d>A[k])A[k]=d;}
 }
 for(let pass=0;pass<LN;pass++)for(let r=0;r<LN;r++)if(L[r][0]>L[r][1])L[r]=(L[r-1]&&L[r-1][0]<=L[r-1][1]?L[r-1]:L[Math.min(LN-1,r+1)]).slice();
 for(let pass=0;pass<AN;pass++)for(let k=0;k<AN;k++)if(!A[k])A[k]=A[Math.max(0,k-1)]||A[Math.min(AN-1,k+1)];
 const legAt=y=>{const f=Math.max(0,Math.min(LN-1.001,(y-LY0)/LS)),i=Math.floor(f),u=f-i,a=L[i],b=L[i+1],m=k=>a[k]+(b[k]-a[k])*u;
  return[(m(0)+m(1))/2,(m(1)-m(0))/2,(m(2)+m(3))/2,(m(3)-m(2))/2];};   // middle x, half-width, middle z, half-depth
 const leg=s=>(c,y,h=0)=>{const[mx,hw,mz,hd]=legAt(y),phi=c/((hw+hd)*.5);return[s*(mx+Math.sin(phi)*(hw+h)),y,mz+Math.cos(phi)*(hd+h)];};
 const armR=t=>{const f=Math.max(0,Math.min(AN-1.001,(t-A0)/AS)),i=Math.floor(f);return A[i]+(A[i+1]-A[i])*(f-i);};
 const arm=(s,S)=>(t,phi,h=0)=>{const r=armR(t)+h;return[S.x+s*S2*(t+Math.cos(phi)*r),S.y-S2*t+S2*Math.cos(phi)*r,S.z+Math.sin(phi)*r];};
 const out={leg,legAt,arm,armR};limbs.set(geo,out);return out;
}
export function plate(points,depth=.007,bulge=.003){
 const area=points.reduce((sum,p,i)=>sum+p[0]*points[(i+1)%points.length][1]-p[1]*points[(i+1)%points.length][0],0);
 if(area<0)points=points.slice().reverse();
 const n=points.length,p=[],uv=[],ix=[],center=points.reduce((a,b)=>a.map((v,k)=>v+b[k]/n),[0,0,0]);
 // A bevel ring and a crowned centre give a readable metal rim in three-quarter light.
 for(let r=0;r<3;r++)for(let j=0;j<n;j++){
  const scale=r===0?1:r===1?.88:.12,q=points[j];
  p.push(center[0]+(q[0]-center[0])*scale,center[1]+(q[1]-center[1])*scale,center[2]+(q[2]-center[2])*scale+(r?depth+bulge*(r===2?1:0):0));uv.push(j/n,r/2);
 }
 for(let r=0;r<2;r++)for(let j=0;j<n;j++){const a=r*n+j,b=r*n+(j+1)%n;ix.push(a,b,a+n,b,b+n,a+n);}
 for(let j=1;j<n-1;j++)ix.push(n*2,n*2+j,n*2+j+1);
 const back=p.length/3;for(const q of points){p.push(q[0],q[1],q[2]-.002);uv.push(0,0);}
 for(let j=0;j<n;j++){const k=(j+1)%n;ix.push(j,back+j,k,k,back+j,back+k);}
 for(let j=1;j<n-1;j++)ix.push(back,back+j+1,back+j);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
// Cut a piece finely before it is bent onto a curved surface (or so that the body's morph can bend it): each pass makes
// four triangles of one.
export function refine(g,passes=2){
 const p=Array.from(g.attributes.position.array),uv=Array.from(g.attributes.uv.array);
 let ix=Array.from(g.index.array);
 for(let pass=0;pass<passes;pass++){
  const mids=new Map(),out=[];
  const mid=(a,b)=>{const key=Math.min(a,b)+':'+Math.max(a,b);if(mids.has(key))return mids.get(key);
   const id=p.length/3;for(let k=0;k<3;k++)p.push((p[a*3+k]+p[b*3+k])*.5);for(let k=0;k<2;k++)uv.push((uv[a*2+k]+uv[b*2+k])*.5);mids.set(key,id);return id;};
  for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2],ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);out.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);}ix=out;
 }
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
// faces outward from `axis(point)` (the middle of whatever the piece is worn on): the outline pass needs the winding right
export function outward(g,axis){
 const a=g.attributes.position,ix=g.index.array,A=V(),B=V(),C=V(),n=V(),c=V();let sum=0;
 for(let i=0,step=Math.max(3,Math.floor(ix.length/90/3)*3);i<ix.length;i+=step){
  A.fromBufferAttribute(a,ix[i]);B.fromBufferAttribute(a,ix[i+1]);C.fromBufferAttribute(a,ix[i+2]);
  n.subVectors(B,A).cross(c.subVectors(C,A));c.copy(A).add(B).add(C).multiplyScalar(1/3);const o=axis(c);sum+=n.x*(c.x-o[0])+n.y*(c.y-o[1])+n.z*(c.z-o[2]);
 }
 if(sum<0)for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;}
 g.computeVertexNormals();return g;
}

// A loft's rows read back as a surface: at height y its half-width, front depth and back depth (straight between two rows,
// as loft() draws it), and the surface itself — at(angle from the front, y, h above it), front(x, y, h), back(x, y, h).
export function shellOf(rows,n=0){
 const R=rows.slice().sort((a,b)=>a[0]-b[0]),v=(r,k,d)=>r[k]??d;
 const prof=y=>{let i=0;while(i<R.length-2&&y>R[i+1][0])i++;const a=R[i],b=R[i+1],f=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]))),m=(k,d)=>v(a,k,d)+(v(b,k,d)-v(a,k,d))*f;
  return[m(1),m(2),v(a,3,a[2])+(v(b,3,b[2])-v(a,3,a[2]))*f,m(5,2.6)||2.6];};
 const sq=(sn,k=2.6)=>Math.pow(Math.max(0,1-Math.pow(Math.abs(sn),k)),1/k);
 const at=(a,y,h=0)=>{const[rx,rf,rb,K]=prof(y),sn=Math.sin(a),co=Math.cos(a),x=sn*rx,z=co>0?sq(sn,K)*rf:n?-sq(sn,n)*rb:co*rb,l=Math.hypot(x,z)||1;return[x*(1+h/l),y,z*(1+h/l)-.008];};
 const front=(x,y,h=0)=>{const[rx,rf,,K]=prof(y);return[x,y,sq(Math.min(1,Math.abs(x)/rx),K)*rf-.008+h];};
 const back=(x,y,h=0)=>{const[rx,,rb]=prof(y),sn=Math.min(1,Math.abs(x)/rx);return[x,y,-(n?sq(sn,n):Math.sqrt(1-sn*sn))*rb-.008-h];};
 return{prof,at,front,back};
}
export function ribbon(points,width,flare=.15){
 const path=new THREE.CatmullRomCurve3(points.map(p=>V(...p)));return grid(28,10,(u,v)=>{
  const q=path.getPoint(v),t=path.getTangent(v),side=V(-t.y,t.x,0).normalize(),ac=u*2-1;
  const w=width*(.40+.60*Math.pow(Math.sin(Math.PI*v),.5))*(1+v*flare);
  return[q.x+side.x*ac*w*.5,q.y+side.y*ac*w*.5,q.z+side.z*ac*w*.5+Math.sin(u*Math.PI)*.010+Math.sin(v*13+u*4)*.006*v];
 },true);
}
export class Atelier {
 constructor(rig,pal,surface,uniforms,name){this.rig=rig;this.pal=pal;this.surface=surface;this.uniforms=uniforms;this.name=name;this.p=[];this.n=[];this.d=[];this.si=[];this.sw=[];this.ix=[];this.parts=0;}
 add(g,slot,weight){
  const a=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,off=this.p.length/3;
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i),w=weight(x,y,z);
   this.p.push(x,y,z);this.n.push(n.getX(i),n.getY(i),n.getZ(i));this.d.push(slot,uv?uv.getX(i):0,1,uv?uv.getY(i):0);this.si.push(...w[0]);this.sw.push(...w[1]);
  }
  if(g.index)for(const i of g.index.array)this.ix.push(i+off);else for(let i=0;i<a.count;i++)this.ix.push(off+i);
  g.dispose();this.parts++;return this;
 }
 line(points,slot,weight,radius=.0018,closed=false){return this.add(tube(points,radius,closed,Math.max(12,points.length*5)),slot,weight);}
 gem(p,size,slot,weight,stretch=1.5){const g=new THREE.OctahedronGeometry(size);g.scale(.72,stretch,.54);g.translate(...p);return this.add(g,slot,weight);}
 ball(p,size,slot,weight){const g=new THREE.SphereGeometry(1,10,7);g.scale(...size);g.translate(...p);return this.add(g,slot,weight);}
 finish(){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('aData',new THREE.Float32BufferAttribute(this.d,4));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.si,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(this.sw,4));g.setAttribute('aClothBind',g.attributes.position.clone());g.setIndex(this.ix);
  const set=classicToonSet(this.surface,g,{skinning:true,aData:true,bump:true,doubleSide:true,uniforms:this.uniforms});set.uniforms.uOutlineW.value=.00055;
  const mesh=new THREE.SkinnedMesh(g,applyToonSet(g,set));mesh.name=this.name;mesh.frustumCulled=false;mesh.bind(this.rig.skeleton,new THREE.Matrix4());mesh.userData.authoredPieces=this.parts;
  return{name:this.name,mesh,set,geometry:g};
 }
}
