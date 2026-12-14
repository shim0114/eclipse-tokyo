// Each accessory sits on the actual bind surface. The jacket and breast pin, for example,
// sample leather's own relief, not the bare silhouette. All fittings share one draw call.
import { SHOULDER_HALF } from './frame_sculpt.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const PI=Math.PI, TAU=PI*2, sin=Math.sin,cos=Math.cos;
const line=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
export function tailor(st,sdf,put,wire,bead,inlay){
 const gold=0,crystal=1,pearl=2,lacquer=3,silver=4,garnet=5,blue=6;
 const band=(n,m,fn,c)=>{
   const g=new THREE.PlaneGeometry(1,1,n,m),a=g.attributes;
   for(let i=0;i<a.uv.count;i++){
     const p=fn(a.uv.getX(i),a.uv.getY(i));a.position.setXYZ(i,p.x,p.y,p.z);
   }
   g.computeVertexNormals();put(g,c);
 };
 const wall=(x,y,extra=0)=>{
   let lo=.002,hi=.245;
   for(let i=0;i<11;i++){let z=.5*(lo+hi);if(sdf.eval(x,y,z)>0)hi=z;else lo=z;}
   return V(x,y,hi+.0027+extra);
 };
 const wrap=(angle,y,gap=.004)=>{
   let lo=0,hi=.218;
   for(let i=0;i<10;i++){const r=(lo+hi)/2;if(sdf.eval(sin(angle)*r,y,cos(angle)*r)>0)hi=r;else lo=r;}
   return V(sin(angle)*(hi+gap),y,cos(angle)*(hi+gap));
 };
 // Openwork flower, polished raised wire and individually cambered petals.
 function pin(p,r,c,k=5,yaw=0){
   const v=(a,b,z)=>V(a,b,z).multiplyScalar(r).applyAxisAngle(V(0,1,0),yaw).add(p);
   for(let j=0;j<k;j++){
     const at=(u,t)=>{
       let a=TAU*j/k+.2+(u-.5)*(TAU/k)*(.18+.88*sin(t*PI)),b=.125+.94*t;
       return v(cos(a)*b,sin(a)*b,.14+.27*sin(t*PI)+.18*(1-t)-.48*(u-.5)**2);
     };
     band(5,8,at,c);
     wire(line(12,u=>u<.5?at(0,u*2):at(1,2-2*u)),.0012,gold);
   }
   bead(v(0,0,.35),.34*r,gold);bead(v(0,0,.59),.225*r,pearl);
 }
 function arm(side,t,angle,r){
   return V(side*(SHOULDER_HALF+.7071068*(t+r*cos(angle))),
     1.408+.7071068*(r*cos(angle)-t),-.012+r*sin(angle));
 }
 function shoulder(side,offset,w,r,mat,trim,sharp){
   const at=(u,v)=>{
     const a=(u-.5)*(3.42+v*.64);
     const ridge=1-Math.abs(u*2-1),s=sin(Math.PI*u);
     const t=offset+w*(v+sharp*ridge**2*(v*.92-.21)+.17*ridge);
     return arm(side,t,a,r+.004*sin(PI*v)+.009*s**6+.002*(1.-v));
   };
   band(26,6,at,mat);
   for(let v of [0,1])wire(line(26,u=>at(u,v)),v?.002:.0011,trim);
   wire(line(26,u=>at(u,.79)),.00103,trim);
   for(let u of [0,1])wire(line(6,v=>at(u,v)),.0016,trim);
   for(let j=0;j<3;j++)bead(at(.5,.19+.19*j),.0029,j===1?pearl:trim);
 }
 function lanyard(side,off,len,height,col){
   let at=(t,ex)=>wrap(side*(off+len*t),height-.046*sin(t*PI)-.019*t,ex);
   wire(line(28,t=>at(t,.007)),.00155,col);
   for(let i=1;i<14;i+=2)bead(at(i/14,.008),i===7?.006:.0028,i===7?crystal:pearl);
 }
 function piping(side,z,c,depth=.003){
   const at=(t,dx)=>wall(side*(.034+.076*t+.009*sin(PI*t)+dx),z-.138*t,depth);
   wire(line(24,t=>at(t,0)),.0018,c);
   wire(line(24,t=>at(t,.005)),.00086,c);
   for(let j=1;j<=4;j++)bead(at(.068*j,0),.0028,pearl);
 }
 if(st===13){
   // 流線 — porcelain fluted fins and a cobalt glass gorget.
   for(let m of [-1,1]){
     shoulder(m,.092,.043,.046,blue,silver,.27);
     shoulder(m,.033,.057,.052,pearl,silver,.81);
     shoulder(m,.33,.074,.035,pearl,blue,.22);
     piping(m,1.426,silver);
   }
   inlay(1.392,.0125,.020,silver,blue);
   wire(line(26,t=>wall(.052*(2*t-1),1.382+.045*Math.abs(2*t-1),.00128)),.0016,silver);
   lanyard(-1,.22,1.06,1.065,silver);
 }else if(st===3){
   shoulder(-1,.027,.112,.052,lacquer,gold,.61);
   shoulder(-1,.115,.045,.042,crystal,silver,.19);
   for(let j=0;j<3;j++)shoulder(1,.322+.042*j,.025,.035-.002*j,lacquer,silver,.29);
   for(let side of [-1,1])wire(line(26,t=>wall(side*(.028+.012*sin(PI*t)),1.433-.152*t)),.0015,gold);
   inlay(1.343,.0168,.033);
   for(let m of [-1,1])wire(line(18,t=>wall(m*(.015+.025*t),1.343-.008*Math.sin(PI*t),.0014)),.00121,gold);
 }else if(st===4){
   for(let j=0;j<2;j++){
     const pt=t=>wall(.084*(t*2-1),1.437-(.11-.04*j)*sin(PI*t),.005+j*.002);
     wire(line(40,pt),.0014,gold);
     for(let i=0;i<23;i++)bead(pt((i+1)/24),.0037,j?pearl:gold);
   }
   pin(wall(0,1.322,.008),.021,pearl);
 }else if(st===5){
   lanyard(1,.26,2.16,1.034,silver);lanyard(1,.36,1.66,.999,silver);
   for(let m of [-1,1]){
     shoulder(m,.041,.058,.054,lacquer,silver,.21);
     for(let j=0;j<4;j++)bead(wall(m*(.102-.01*j),1.402-.015*j,.021),.0036,silver);
   }
   pin(wall(-.086,1.378,.019),.021,garnet,6,-.2);
 }else if(st===7 || st===8){
   const q=st===7, material=q?garnet:crystal;
   for(let j=0;j<(q?3:2);j++){
     const x=.013+.026*j,y=1.413-.024*j;
     for(let m of [-1,1]){
       const pt=t=>wall(x+m*(.004+.017*sin(t*PI)),y+.005*sin(2*PI*t)+.009*(.5-t),.004);
       wire(line(22,pt),.0016,gold);
     }
     bead(wall(x,y,.005),.005,material);
   }
   const y=q?1.03:1.109;
   pin(wrap(.63,y,.013),.031,material,q?5:7,.46);
   for(let k=0;k<2;k++){
     const cord=t=>wrap(.61+.084*k+.125*sin(PI*t),y-(k?.104:.072)*t,.011);
     wire(line(13,cord),.0016,gold);
     for(let j=0;j<4;j++)bead(cord(1-j*.067),.0039,j%2?pearl:material);
   }
 }else if(st===9){
   for(let m of [-1,1]){
     for(let j=1;j>=0;j--)shoulder(m,.025+.054*j,.065,.054-.01*j,j?lacquer:blue,pearl,.47);
     const pt=t=>wall(m*(.052*sin(PI*t)+.012),1.431-.086*t,.00155);
     wire(line(18,pt),.0023,silver);wire(line(16,t=>pt(.39+t*.4)),.0032,blue);
   }
   inlay(1.341,.0142,.028,silver,blue);
 }else if(st===11){
   const at=(u,t)=>arm(-1,.116+.072*t,(u-.5)*TAU,.043+.003*sin(PI*t));
   band(30,5,at,lacquer);
   for(let v of [.04,.88])wire(line(30,u=>at(u,v)),.002,blue);
   for(let j=0;j<3;j++)wire(line(12,u=>at(.39+.063*j+.12*u,.18+.51*u)),.0032,pearl);
 }else if(st===6){
   pin(wall(.04,1.406,.012),.026,garnet,6);
   for(let m of [-1,1]){
     const pt=t=>wall(m*.092*t,1.366+.061*t*t,.009);
     wire(line(24,pt),.0014,gold);
     for(let k=0;k<8;k++)bead(pt((k+1)/9),.004,k%2?pearl:garnet);
   }
 }
}
