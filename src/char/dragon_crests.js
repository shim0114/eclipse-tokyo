// Ridged osteoderms grow from the rigid sections they protect. No extra
// scene nodes or bones: the wing's usual carpal weights also bend its spurs.
import {dv,dc,dragonGeometry} from './dragon_geometry.js';
const {PI,sin,cos,abs}=Math;
const pathOf=points=>new THREE.CatmullRomCurve3(points.map(p=>dv(...p)));

// An asymmetric closed section, with a raised midrib, rolled bevel and
// recessed underside. The narrow end stays buried beneath the adjacent plate.
function scute(b,points,up,width,depth,slot=12,rows=14){
 const path=pathOf(points),dir=dv(...up),p=[],uv=[],ix=[];
 const ring=[[-1,-.1],[-.95,.18],[-.69,.37],[-.32,.49],[-.12,.81],[.015,1],[.104,.9],[.31,.59],[.73,.38],[.976,.14],[1,-.1],[.55,-.34],[0,-.46],[-.62,-.31]];
 const n=ring.length;
 for(let r=0;r<=rows;r++){
  const t=r/rows,c=path.getPoint(t),T=path.getTangent(t),X=dv().crossVectors(T,dir).normalize(),N=dv().crossVectors(X,T);
  const f=Math.max(.009,sin(PI*t)**.74*(1.22-.52*t));
  for(let i=0;i<n;i++){
   const [u,v]=ring[i],q=c.clone().addScaledVector(X,width*f*(u+.076*sin(t*5)*v)).addScaledVector(N,depth*f*v);
   p.push(...q.toArray());uv.push(abs(u),t);
   const a=r*n+i,d=r*n+(i+1)%n;
   if(r<rows)ix.push(a,d,a+n,d,d+n,a+n);
  }
 }
 for(let i=1;i<n-1;i++)ix.push(0,i+1,i,n*rows,n*rows+i,n*rows+i+1);
 b.add(dragonGeometry(p,uv,ix),slot);
}

// Sample the actual fluted horn, including its imperfect growth rings and
// the worn notch. These swept keratin cuffs lie flush on both sides.
export function crownRidges(b,root,horn,rows,cols){
 const path=pathOf(horn);
 const sample=(u,v,h)=>{
  const x=(u-Math.floor(u))*cols,y=dc(v)*rows,i=Math.floor(x),j=Math.min(rows-1,Math.floor(y)),q=dv(),tmp=dv();
  for(let a=0;a<2;a++)for(let d=0;d<2;d++){
   const index=root+3*((j+d)*(cols+1)+i+a);
   q.addScaledVector(tmp.fromArray(b.p,index),(a?x-i:1-x+i)*(d?y-j:1-y+j));
  }
  return q.addScaledVector(tmp.subVectors(q,path.getPoint(v)).normalize(),h);
 };
 for(let k=0;k<7;k++){
  const p=[],uv=[],ix=[],y=.189+.084*k+.005*sin(k*3),lift=.039-.0038*k;
  const profile=[[-.045,-.009],[-.023,.006],[-.008,.44*lift],[.007,lift],[.013,.81*lift],[.015,-.007]];
  for(let j=0;j<=cols;j++){
   const u=j/cols,t=y+.027*cos(4*PI*u-2*y)+.007*sin(10*PI*u+3*y);
   for(let i=0;i<6;i++){
    const [off,h]=profile[i],q=sample(u,t+off,h);
    p.push(...q.toArray());uv.push(u,(t+off)*.83);
    const a=j*6+i;
    if(i<5&&j<cols)ix.push(a,a+6,a+1,a+1,a+6,a+7);
   }
  }
  b.add(dragonGeometry(p,uv,ix),k%3===0?14:1);
 }
 for(let f=0;f<4;f++){
  const pts=[],sizes=[];
  for(let j=0;j<=21;j++){
   const t=.147+.747*j/21,q=sample(.25*f+t*.124,t,.004);
   const r=.002+.024*sin(PI*j/21)**.6*(1.21-t);
   pts.push(q.toArray());sizes.push([r,r]);
  }
  b.sweep(pts,sizes,2,26,6);
 }
}

export function orbitalCrest(b,s){
 const point=(x,y,z)=>[s*x,y,z];
 // The high root of each horn opens into a second curved, split tine.
 const side=[s,.31,.53];
 scute(b,[point(.29,.354,.19),point(.443,.507,.005),point(.693,.613,-.291),point(.815,.792,-.692),point(.811,.97,-.947)],side,.137,.114,13,21);
 scute(b,[point(.35,.374,.095),point(.575,.495,-.096),point(.82,.604,-.346),point(1.015,.826,-.613),point(1.079,1.039,-.891)],side,.113,.081,12,19);
 b.horn([point(.131,.329,.141),point(.178,.525,-.146),point(.223,.691,-.42),point(.164,.873,-.698)],.117,14);
 // Widen the brow beyond the socket, keeping both ends above the pupil.
 scute(b,[point(.225,.112,.58),point(.337,.161,.488),point(.494,.23,.329),point(.628,.358,.048),point(.805,.56,-.205)],side,.063,.066,12,19);
 scute(b,[point(.264,.215,.37),point(.42,.327,.26),point(.638,.38,.048),point(.81,.467,-.221),point(.927,.684,-.508)],side,.094,.079,13,17);
 scute(b,[point(.241,.037,.57),point(.347,.015,.488),point(.479,.015,.36),point(.559,.058,.19),point(.647,.176,-.068)],side,.038,.035,12,16);
 // Long backward cheek fans, with shorter overlapping scales underneath.
 for(let i=0;i<4;i++){
  const z=.328-.103*i,y=-.068+.048*i,x=.372+.069*i;
  scute(b,[point(x-.074,y-.031,z+.13),point(x+.093,y,z),point(x+.183,y+.002,z-.157),
   point(x+.34,y+.052+.019*i,z-.42),point(x+.468,y+.158+.023*i,z-.781+.066*i)],
   [s,.09,.44],.079+.009*i,.061+.012*i,i%2?12:13,17);
 }
 for(let i=0;i<6;i++){
  const t=i/5;
  scute(b,[point(.153+.111*t,.068,.984-.357*t),point(.212+.145*t,.097,.96-.358*t),
   point(.25+.156*t,.124+.074*t,.873-.368*t),point(.277+.147*t,.16+.075*t,.823-.375*t)],
   [s,.73,.31],.042,.027,12,8);
 }
 // One fine amethyst fracture between the orbital layers.
 b.sweep([point(.407,.244,.35),point(.519,.294,.256),point(.623,.347,.11),point(.727,.436,-.086)],
  [[.004,.004],[.014,.009],[.012,.008],[.002,.002]],10,16,6);
}

export function throatKeel(b,p,r){
 // Use the exact central spine of each articulated throat shield. The
 // tangent turns with the Hermite arc, including under the lower jaw.
 const spine=Array.from({length:6},(_,i)=>dv().fromArray(p,3*(36+i)));
 const n=dv().subVectors(spine[4],spine[0]).normalize();
 const outward=[0,-n.z,n.y];
 scute(b,spine.map(q=>q.toArray()),outward,r*.169,r*.115,12,12);
 for(const s of [-1,1]){
  const points=[[0,1],[1,2],[2,3],[3,3],[4,4]].map(([x,i])=>dv().fromArray(p,3*((6+s*x)*6+i)).toArray());
  scute(b,points,outward,r*.074,r*.066,13,9);
 }
}

export function scapularMantle(b){
 for(const s of [-1,1]){
  const point=(x,y,z)=>[s*x,y,z];
  // Articulated-looking scapular fan, starting at the deep clavicular
  // folds. Its tips sweep back behind the wing root as the chest arches.
  for(let j=0;j<5;j++){
   const t=j/4,x=.62+.47*t,y=3.32-.48*t;
   scute(b,[point(.30+.30*t,y-.57,1.32),point(x-.035,y-.21,1.46-.16*t),
    point(x+.23,y+.085,1.26-.118*t),point(x+.43,y+.299, .873-.073*t),
    point(x+.56+.19*t,y+.58-.203*t,.421-.13*t)],
    [s*.54,.47,.85],.223-.037*t,.143-.022*t,j%2?13:12,19);
  }
  // Narrow split tips lift off the shoulder silhouette, bracketing the
  // low point of the neck while leaving its full turn unobstructed.
  for(let j=0;j<3;j++){
   const x=.76+.19*j,y=3.25-.115*j;
   b.sweep([point(x-.13,y-.25,1.20),point(x,y+.16,1.092),point(x+.227,y+.463,.795),
    point(x+.36,y+.63,.557),point(x+.49,y+.80,.236)],
    [[.105,.102],[.157,.149],[.108,.093],[.053,.041],[.003,.004]],14,19,13);
  }
  // Leave the heart seam visible between the two halves of the gorget.
  for(let i=0;i<4;i++){
   const y=2.51-.17*i,z=1.51-.089*i;
   scute(b,[point(.029,y-.066,z-.034),point(.199,y+.058,z+.092),point(.468,y+.173,z+.118),
    point(.666+.053*i,y+.303,z+.031),point(.977+.045*i,y+.485,z-.20)],
    [s*.4,-.15,1],.098,.084,i%2?13:12,17);
  }
 }
}

export function wingCrests(b,s,arm,fingers){
 const lead=pathOf(fingers[0]);
 // Each ridge follows a bone curve rather than a line through its ends.
 // Keep the luminous membrane anchors completely independent of these.
 const cover=(path,n,axis,radius,extent)=>{
  const up=dv(...axis).normalize();
  for(let i=0;i<n;i++){
   const t=(i+.4)/n,rad=radius(t),q=[];
   for(const [du,h] of [[-.67,.32],[-.12,.89],[.44,1.13],[.89,1.29],[1.28,1.46]]){
    const a=dc(t+du/n),p=path.getPoint(a).addScaledVector(up,h*radius(a));
    if(i===n-1&&du>.44)p.addScaledVector(path.getTangent(a),.086*(du-.44));
    q.push(p.toArray());
   }
   scute(b,q,axis,rad*.81*extent,rad*.43,i%3?12:13,10);
  }
 };
 cover(arm,11,[-s*.44,.37,.9],t=>.147+.19*(1-t)**2,1);
 cover(lead,12,[s*.12,.74,.71],t=>.022+.109*(1-t**1.48),1.23);
 const P=(x,y,z)=>[s*x,y,z];
 for(let i=0;i<3;i++){
  const x=2.76+.157*i;
  scute(b,[P(2.549,2.862,.11),P(x-.082,3.16,.28),P(x,3.367,.31),
    P(x+.104,3.6,.231),P(x+.25,3.83+.037*i,.05)],[s*.12,.36,1],.11,.087,i%2?13:12,14);
 }
}
