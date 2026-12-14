// Die-formed shells, bonded black glass and a narrow optical return.
// All seven units use the same rig but have separately shaped headforms,
// chest apertures, shoulder lines and colour response.
import { S } from './mech_mat.js';
import { pressPart } from './presswork.js';
import { loft } from './bodywork.js';
const A=S.ARMOR, K=S.ARMOR2, T=S.ARMOR3, B=S.GUN, D=S.FRAME, R=S.RUBBER, L=S.GLOW, H=S.GLOW2;
const finishes={
 // Outer coat, brushed inset, light, visor lift and width, body scale.
 trooper:[[.646,.69,.716],[.239,.277,.324],[.05,1.18,3.8],33,1.31,1],
 gunner: [[.032,.092,.151],[.37,.432,.471],[.057,.656,4.8],5,1.49,.975],
 sniper: [[.045,.086,.099],[.35,.457,.45],[.045,3.247,1.86],8,.52,.94],
 shield: [[.205,.24,.284],[.625,.579,.47],[3.17,1.351,.13],-5,1.42,1.116],
 elite:  [[.057,.015,.03],[.21,.126,.064],[3.84,.088,.07],42,1.26,1.084],
 ninja:  [[.017,.055,.106],[.184,.268,.339],[.019,2.24,1.67],26,1.05,.932],
 heavy:  [[.131,.138,.154],[.413,.401,.377],[4.12,.48,.031],7,1.19,1.478],
};
export function enamel(p,type){
 const [coat,inset,e]=finishes[type];
 const m=(c,r=.245,m=.76)=>({c,r,m,cls:'METAL',p1:0});
 p.ARMOR=m(coat,.223,type==='trooper'?.34:.713);
 p.ARMOR2=m([.008,.011,.018],.18,.84);
 p.ARMOR3=m(inset,.294);
 p.RUBBER={cls:'RUBBER',c:[.008,.008,.013],m:.05,r:.64,p1:0};
 p.GLOW={cls:'GLOW',c:[0,0,0],r:.11,e};
 p.LENS={cls:'LENS',c:[.004,.008,.012],r:.07,e};
 p.GLOW2={cls:'GLOW',c:[0,0,0],r:.12,e:e.map(v=>v*.37)};
 return p;
}
function face(k,type){
 const elite=type==='elite',heavy=type==='heavy',shield=type==='shield',sniper=type==='sniper';
 const [,,,lift,span]=finishes[type];
 const bulk=heavy||shield;
 k.scl(heavy?1.214:shield?1.12:sniper?.935:1,heavy?.83:shield?.94:1,bulk?1.082:1);
 // The back of the skull is set back behind the neck. The bottom rolls
 // under an uninterrupted chin so a side view never shows a hollow shell.
 const crown=[
  [-114,3,9,69],[-112,25,30,55],[-102,42,50,40,3],[-82,55,68,24,7],
  [-62,67,88,10,10],[-39,77,103,-1,9],[-14,86,113,-6,8],
  [12,92,118,-8,5],[40,93,116,-9,0],[63,88,110,-11],
  [83,78,98,-12],[99,62,78,-10],[110,42,56,-9],
  [116,23,31,-8],[118,2,4,-8]];
 loft(k,i=>i<2?D:i===5?B:bulk?A:K,crown,{seg:32,round:.082});
 // A domed mask with a sculpted jaw, rolled metal sides and a separate
 // near-black crown. The aperture opens out towards the temples.
 const visor=[
  [-106,28,44,46,3,0,.63],[-101,41,54,42,7,0,.79],[-78,57,75,30,11,0,.91],
  [-53,72,94,16,12,0,1.05],[-26,83,106,9,11,0,1.18],[-9,89,113,4,11,0,1.265],
  [11,95,121,-3,10,0,1.34],[34,96,121,-6,8,0,1.43],[55,94,116,-8,6,0,1.55],
  [73,88,108,-9,5,0,1.58],[87,78,97,-9,3,0,1.41],[101,62,76,-7,1,0,1.09],
  [110,46,55,-7,0,0,.89],[113,33,43,-8,0,0,.71]];
 const round=bulk?.262:.118;
 const lens=(p,i,s,c,t)=>{
  const q=Math.abs(t*2-1);
  if(q>.855){p.z-=5*(q-.855)/.145;p.x*=1-.045*(q-.855)/.145}
 };
 loft(k,K,visor,{round,seg:34,finish:1,bend:lens});
 const offset=bulk?14:elite?-14:-11;
 const rows=[-17,-7,0,7,17].map((dy,i)=>[offset+dy,96,121.8-(i-2)**2*.66,0,lift,0,span]);
 loft(k,L,rows,{seg:32,round,finish:3,bend:(p,i,s,c)=>{
  const y=p.y;
  p.x*=1-Math.max(0,11-y)*.0029;
  p.z-=Math.abs(y-1)**1.53*.0146;
 }});
 for(const m of [-1,1])k.at(null,null,()=>{
  k.scl(m,1,1);
  // A diagonal seam carries the luminous crest around to the jaw.
  const side=[
   [-106,31,47,47,0,0,.052],[-91,56,70,33,0,0,.148],[-56,76,95,13,0,0,.222],
   [-21,90,110,-1,0,0,.29],[11,99,118,-7,0,0,.303],[38,99,116,-9,0,0,.251],
   [58,95,113,-11,0,0,.17],[73,88,107,-12,0,0,.011]];
  const swing=(p,i,s,c,t)=>{
   const a=[.72,.829,1.057,1.312,1.523,1.764,1.943,2.059][i];
   const b=a+(t*2-1)*side[i][6], u=side[i];
   p.x=u[1]*Math.sin(b);p.z=u[3]+u[2]*Math.cos(b);
  };
  loft(k,i=>i<1?T:i===3?K:bulk?A:B,side,{seg:8,bend:swing});
  if(elite){
   loft(k,i=>i===4?T:K,[
    [-107,25,38,55,0,0,.14],[-83,59,73,32,0,0,.098],
    [-39,86,104,9,0,0,.158],[4,97,118,1,0,0,.112],
    [41,101,122,-7,0,0,.068],[53,103,111,-8,0,0,.043],[75,88,97,-9,0,0,.021]
   ],{seg:8,round:.23,az:1.08,bend:(p,i)=>{
     const t=(i<3?3-i:0)*.184;
     p.x-=t*18;p.z+=t*71;
   }});
  }
  if(!bulk)k.at([.082,-.033,.042],[.3,1.13,-.42],()=>{
   const lip=[[-21,1,1],[-16,6,5],[-11,8,6],[10,8,6],[17,5,4],[21,1,1]];
   loft(k,T,lip,{seg:10,round:.23});
   k.move(0,0,.0048);k.scl(.566,.81,.392);loft(k,H,lip,{seg:8,round:.152});
  });
  if(elite){
   // Rearward paired vanes grow from the occipital seam. The inlay
   // and crown follow the same sweep instead of floating beside it.
   k.at([.072,.03,-.052],[-.54,-.04,-.25],()=>{
    k.scl(1,.756,1);
    const horn=[[-33,6,11],[-9,23,41],[29,22,39,-2],[57,17,34,-7],
      [101,12,25,-12],[141,8,17,-18],[153,8,16,-18],[198,5,11,-27],[255,.75,1,-34]];
    loft(k,i=>i===5?T:i>5?K:A,horn,{seg:12,round:.27});
    loft(k,L,[[17,19,39,2,0,0,.037],[56,18,35,-6,0,0,.482],[102,13,26,-11,0,0,.548],[138,9,18,-17,0,0,.27],[149,9,17,-17,0,0,.029]],{seg:6,round:.27});
   });
  }
  if(sniper||type==='gunner')k.at([.081,.021,-.063],[-.84,.167,-.061],()=>{
    k.scl(1,sniper&&m===1?1:.462,1);
    loft(k,i=>i===3?T:K,[[-39,4,8],[-6,17,31],[33,16,28],[61,11,22],[69,10,21],[144,6,11],[156,.7,3]],{seg:12,round:.28});
  });
 });
 // A small second receiver sunk into one side of the range head.
 if(sniper)k.at([.052,.022,.092],[1.61,.47,0],()=>{
   loft(k,i=>i===3?T:i===6?L:B,[[-31,16,16],[0,32,32],[13,31,31],[15,29,29],
    [18,29,29],[22,26,26],[22,22,22],[19,20,20],[18,8,8]],{seg:22,round:0});
   loft(k,S.LENS,[[15,21,21],[20,18,18],[23,11,11],[24,1,1]],{seg:20,round:0});
 });
 if(bulk){
  loft(k,i=>i===4?T:K,[[-111,28,25,69],[-103,56,48,49],[-82,75,71,36],[-68,84,82,29],
    [-63,86,87,24],[-57,88,90,20],[-48,84,82,19]],{seg:24,round:.26});
  // A deep brow overhang; no extra plates on the cheeks.
  loft(k,i=>i===0?T:A,[[37,101,126,-3,6,0,1.869],[41,102,127,-3,6,0,1.902],
   [57,98,123,-7,2,0,2.16],[76,90,114,-11,0,0,2.44],[92,74,94,-11,0,0,2.89],
   [109,49,61,-11],[119,14,23,-9],[120,2,3,-9]],{seg:30,round:.183});
 }
}
function torso(k,type){
 const scout=type==='ninja',heavy=type==='heavy',shield=type==='shield',elite=type==='elite';
 const bulk=heavy||shield;
 const scale=finishes[type][5];k.scl(scale,heavy?1.024:1,heavy?1.423:scout?scale:.893*scale);
 // A broad load-bearing yoke slopes continuously from the clavicle to
 // the neck. The matte return under each rib keeps its edge readable.
 loft(k,i=>i<3?D:i===8?T:K,[
  [-71,61,58],[-36,105,86,3],[-7,121,96,3,9],[18,131,99,2,14],
  [75,147,116,-4,11],[123,168,120,-3,9],[171,185,119,-5,3],
  [196,187,107,-7],[209,173,96,-8],[214,169,95,-8],
  [231,132,87,-14],[249,84,64,-17],[257,55,55,-16],[255,4,4,-14]
 ],{seg:28,round:.203});
 const front=[
  [-23,89,104,4,24,0,.112],[-16,117,111,4,44,0,.348],
  [3,138,119,5,49,0,.633],[36,159,119,9,47,0,.924],
  [75,177,127,11,38,0,1.032],[110,182,133,14,33,0,1.074],
  [144,187,135,12,27,0,1.132],[172,187,130,8,21,0,1.133],
  [197,182,123,3,13,0,1.14],[221,164,111,-1,6,0,1.157],
  [239,142,104,-7,1,0,1.196],[254,117,96,-11,0,0,1.069],[258,96,76,-13,0,0,1.007]
 ];
 const bend=(p,i,s,c,t)=>{
  const d=Math.abs(t-.5)*2;
  const curve=Math.sin(i/12*Math.PI);
  // Recess the centreline and draw the lower edge to the sternum.
  p.z-=curve*(bulk?4:scout?14:18);
  p.y+=curve*(d-.4)*(bulk?39:24);
  p.x*=(bulk?1.012:.986);
  if(i<5)p.x*=.8+.04*i;
  p.z-=Math.max(0,d-.904)**2*2130;
  if(scout)p.z+=47*Math.sin(Math.PI*Math.pow(d,.81))**2*curve;
  if(bulk)p.z+=curve*18;
  if(elite)p.z+=curve*(1-d)**2*11;
 };
 const round=bulk?.279:.21;
 loft(k,i=>i<1?T:i===1?B:i===10?K:i>10?B:scout?A:K,front,{seg:34,bend,round});
 // The colour change at a seam sits directly on a shared vertex row.
 // This keeps the small lip flush when viewed along the front surface.
 function patch(slot,from,extents,depths,edge){
   const sub=front.slice(from,from+extents.length).map((r,i)=>[...r.slice(0,6),r[6]*extents[i]]);
   loft(k,slot,sub,{seg:20,round,bend:(p,i,s,c,t)=>{
    const j=i+from, u=(t-.5)*extents[i]+.5;
    bend(p,j,s,c,u);
    p.z+=depths[i]*(edge?1-.965*Math.pow(Math.abs(t-.5)*2,7):1);
   }});
 }
 if(!scout){
  patch(i=>i===0?T:i===1?K:A,1,[.045,.333,.605,.725,.802,.862,.917,.955,.951,.913,.839,.718],
   [5,6,7,7,8,9,8,9,9,7,6,4],true);
  patch(i=>i===3?T:i>3?B:K,6,[.019,.095,.162,.248,.414,.629,.76],[13,13,14,14,13,13,9],false);
  patch(L,7,[.007,.022,.024,.006],[16,16,17,16],false);
  // Inset light returns along both sides. Their rolled corners follow
  // the large form, including the deeper fairing on the heavy unit.
  for(const m of [-1,1])k.at(null,null,()=>{
   k.scl(m,1,1);
   const slit=(mat,width,depth)=>{
    const domain=[.117,.31,.547,.729,.809,.887,.918], gain=[.02,.58,1,.967,.863,.607,.02];
    const band=front.slice(2,9).map((r,i)=>[...r.slice(0,6),r[6]*width*gain[i]]);
    loft(k,mat,band,{seg:6,round,bend:(p,i,s,c,t)=>{
     const j=i+2,row=front[j],u=domain[i]+(2*t-1)*width*gain[i],a=u*row[6],sn=Math.sin(a),cs=Math.cos(a);
     p.set(row[1]*sn*(1+round*cs*cs),row[0]+row[4]*sn*sn,row[3]+row[2]*cs*(1+round*sn*sn));
     bend(p,j,sn,cs,(1+u)*.5);
     p.z+=depth*(.91+.09*Math.sin(Math.PI*t));
    }});
   };
   slit(B,.039,10);
   if(elite||bulk||type==='gunner')slit(H,.014,12);
  });
 }else{
  patch(i=>i<3?K:B,3,[.065,.057,.067,.072,.048,.059,.098,.21,.33,.462],[2,6,9,6,7,7,6,5,3,1],true);
  patch(L,4,[.002,.023,.016,.001],[7,11,12,9],false);
  // Thin aluminium trace inset under the upper optic.
  patch(T,8,[.026,.092,.218,.355,.317],[9,12,13,13,8],true);
 }
 const collar=[
 [141,121,80,-13],[182,181,97,-18,6],[214,196,95,-16,5],
 [228,194,92,-9,1],[241,169,92,-11,-6],[257,125,89,-13,-9],
 [264,89,74,-13,-7],[267,83,73,-13,-5],[272,75,70,-13,-4],
 [270,68,65,-13,-4],[253,52,52,-13,-4]];
 loft(k,i=>i===6?T:i>7?R:K,collar,{seg:30,round:.12});
 loft(k,i=>i<2?B:i===4?T:A,[[18,64,68,-50],[45,106,94,-44],[117,139,122,-33],
  [152,151,124,-31],[175,151,123,-30],[178,151,122,-30],[213,127,104,-31],[242,88,79,-30],
  [245,4,4,-30]],{seg:24,round:.188});
 loft(k,H,[[141,150,123,-33,4],[148,151,124,-33,4],[151,151,125,-33,4],[154,151,124,-33,4],[157,151,124,-33,4]],
  {seg:20,span:.92,az:Math.PI,round:.188,finish:2});
}
export function obsidian(k,type,rig,point,head=face){
 const joint=(b,fn)=>{k.bone(rig.index[b]);k.at(point(b),null,fn)};
 joint('head',()=>{
  k.move(0,.063,type==='heavy'?.031:.017);
  k.rot(type==='heavy'?.13:.068,0,0);
  if(!pressPart(k,type,'head'))head(k,type);
 });
 joint('chest',()=>{if(!pressPart(k,type,'chest'))torso(k,type)});
 joint('neck',()=>{
  loft(k,i=>i===2?T:B,[[-65,71,63],[-29,65,63],[-6,65,63],[-2,64,62],[26,56,55,3],
   [59,50,56,7],[86,61,67,10],[103,51,56,14]],{seg:18});
 });
}
