import { architecturalLight } from './duel_radiance.js';
// Eye-level silhouettes for actual combat cameras. Every piece stays outside
// the 18 m clear zone and is repeated around the arena rather than only north.
// Each location keeps a motif of its own, and none of them is a circle:
//   煉獄  — swords planted like grave markers (blades, guards, molten fullers);
//   透晶都市 — folding screens of glass with water falling over them (rectangles, falling lines);
//   廃城  — broken lancet windows and the war banners left standing in front of them (pointed arches, cloth);
//   星廊  — floating bipyramids over stepped plinths, between triangular pylons (diamonds, triangles).
// The shared pieces (a sword, a lancet, falling water) are exported for the larger monuments of the same places.
import { Batch, stdMaterial, KU, KIT_GLSL, registerMat } from './realkit.js';
import { texStoneSlab, texSteel } from './realtex.js';
const TAU=Math.PI*2;
const stone=col=>({col,rough:.8}),metal=col=>({col,rough:.28,metal:.72});

function plate(b,ps,depth,opt){
 const shape=new THREE.Shape();shape.moveTo(...ps[0]);for(const p of ps.slice(1))shape.lineTo(...p);shape.closePath();
 const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:1,bevelSize:Math.min(.05,depth*.2),bevelThickness:Math.min(.04,depth*.2),steps:1,curveSegments:1});g.translate(0,0,-depth/2);b.geo(g,opt);g.dispose();
}
function rock(b,x,y,z,r,seed,col){
 const g=new THREE.IcosahedronGeometry(r,1),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const xx=p.getX(i),yy=p.getY(i),zz=p.getZ(i),k=.86+.16*Math.sin(xx*9+yy*7+zz*13+seed);p.setXYZ(i,x+xx*k,y+yy*k*.7,z+zz*k);}
 g.computeVertexNormals();b.geo(g,stone(col));g.dispose();
}
// a bar between two points with a square section (straight tracery, frames, chain links)
function bar(b,a,c,w,opt){b.tube(a,c,w,w,4,opt);}
function glassMaterial(){
 return registerMat(new THREE.ShaderMaterial({uniforms:{...KU},transparent:true,depthWrite:false,side:THREE.DoubleSide,extensions:{derivatives:true},
 vertexShader:'varying vec3 vW,vN;varying vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vN=normalize(mat3(modelMatrix)*normal);vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}',
 fragmentShader:`precision highp float;varying vec3 vW,vN;varying vec2 vUv;${KIT_GLSL}
 void main(){float f=pow(1.-abs(dot(normalize(cameraPosition-vW),normalize(vN))),3.);vec3 c=mix(vec3(.23,.48,.47),kitSky(reflect(normalize(vW-cameraPosition),normalize(vN))),.55);gl_FragColor=vec4(kitFog(c+vec3(.12,.23,.22)*f,vW),.27+f*.35);}`
 }));
}

// ---------------------------------------------------------------- shared pieces
// A sword planted point-first. In the batch's frame the blade runs up +y from a buried point at y=-bury to the guard at
// y=len; the flat of the blade faces z. o: { width, depth, guard, grip, broken (0..1: the blade snaps off that far up),
// steel, dark, hot (the fuller's molten line), leather }.
export function sword(b,len,o={}){
 const W=o.width||.6,D=o.depth||W*.17,G=o.guard??W*1.9,grip=o.grip??len*.2,bury=o.bury??.7;
 const steel=o.steel||{col:0x8f8992,rough:.26,metal:.72,emis:.05},dark=o.dark||{col:0x3a363d,rough:.3,metal:.7,emis:.02},hot=o.hot||{col:0xf0a25c,rough:.6,emis:1.05},leather=o.leather||{col:0x2a1f22,rough:.85};
 const top=o.broken?len*o.broken:len,bt=Math.min(.04,D*.2);
 const outline=[[0,-bury],[W*.5,-bury+W*1.1],[W*.5,top-.1]];
 if(o.broken){outline.push([W*.18,top+.12],[-W*.06,top-.08],[-W*.32,top+.2],[-W*.5,top-.05]);}
 else outline.push([W*.58,len],[-W*.58,len],[-W*.5,len-.1]);
 outline.push([-W*.5,-bury+W*1.1]);
 plate(b,outline,D,steel);
 // the fuller: a molten line down both flats (orange, never red: red means a warning on this floor)
 const f0=Math.max(.2,-bury+W*1.4),f1=top-(o.broken?.25:W*.6),face=D/2+bt+.006;
 if(f1>f0)for(const s of [-1,1])b.box(0,(f0+f1)/2,s*face,W*.15,f1-f0,.016,hot);
 if(o.edgeGlow){const e0=-bury+W*1.1,e1=top-.12,heat={col:hot.col,rough:.6,emis:o.edgeGlow};
  for(const s of [-1,1])for(const x of [-1,1])b.box(x*(W*.5-W*.05),(e0+e1)/2,s*face,W*.05,e1-e0,.012,heat);}
 if(o.broken)return;
 // swept guard, a wrapped grip, a faceted pommel
 b.at(0,len,0);plate(b,[[-G,-.08],[G,-.08],[G+W*.38,W*.42],[G*.62,W*.2],[-G*.62,W*.2],[-G-W*.38,W*.42]],D*2.1,dark);b.pop();
 b.box(0,len+W*.2+grip/2,0,W*.3,grip,W*.3,leather);
 for(let k=1;k<5;k++)b.box(0,len+W*.2+grip*k/5,0,W*.34,W*.05,W*.34,dark);
 const pommel=new THREE.OctahedronGeometry(W*.34,0);pommel.scale(1,1.35,1);pommel.translate(0,len+W*.2+grip+W*.34,0);b.geo(pommel,dark);pommel.dispose();
}
// A pointed (lancet) arch as a ring of voussoirs: from (−half,0) up to the springing, a two-centred head, and down again.
// gap(t) leaves out the stones of a broken stretch (t 0..1 along the arch).
export function lancetArch(b,half,spring,rise,width,depth,opt,gap=null){
 // the head is a cusp, not a curve with a flat top: y = spring + rise·(1−|x|/half)^0.72, sampled densely near the jambs
 const pts=[[-half,0],[-half,spring]],n=12,head=t=>spring+rise*Math.pow(t,.72);
 for(let i=1;i<=n;i++){const t=Math.pow(i/n,1.35);pts.push([-half*(1-t),head(t)]);}
 for(let i=n-1;i>=0;i--){const t=Math.pow(i/n,1.35);pts.push([half*(1-t),head(t)]);}
 pts.push([half,0]);
 for(let i=0;i<pts.length-1;i++){
  if(gap&&gap(i/(pts.length-1)))continue;
  const a=pts[i],c=pts[i+1],dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy);if(l<1e-4)continue;
  const nx=-dy/l*width/2,ny=dx/l*width/2;plate(b,[[a[0]+nx,a[1]+ny],[c[0]+nx,c[1]+ny],[c[0]-nx,c[1]-ny],[a[0]-nx,a[1]-ny]],depth,opt);
 }
}
// Falling water: additive streaks running down a sheet (uv.y up), brighter where it gathers, never white.
export function waterMaterial(gain=1){
 return registerMat(new THREE.ShaderMaterial({uniforms:{...KU,uGain:{value:gain}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
 vertexShader:'varying vec3 vW;varying vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}',
 fragmentShader:`precision highp float;varying vec3 vW;varying vec2 vUv;uniform float uGain;${KIT_GLSL}
 float wh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){
  float x=vUv.x,y=vUv.y,col=floor(x*46.0),sp=1.4+wh(vec2(col,3.0))*1.3;
  float s=fract(y*(1.6+wh(vec2(col,5.0)))+uTime*sp*.55+wh(vec2(col,7.0))*9.0);
  float streak=smoothstep(0.0,.18,s)*(1.0-smoothstep(.18,.9,s));
  float thread=1.0-smoothstep(.15,.5,abs(fract(x*46.0)-.5));
  float edge=smoothstep(0.0,.05,x)*smoothstep(1.0,.95,x)*smoothstep(0.0,.04,y)*smoothstep(1.0,.97,y);
  float a=(.06+.34*streak*streak*thread)*edge*(.55+.45*(1.0-y));
  vec3 c=mix(vec3(.22,.72,.86),vec3(.62,.95,1.0),streak)*a*uGain;
  gl_FragColor=vec4(kitFog(c,vW),1.0);}`
 }));
}

// ---------------------------------------------------------------- 煉獄: a grave of swords
function swordGrave(b,m){
 const dark=stone(0x27232d),ash=stone(0x62515b),slag=stone(0x3c2e33);
 b.at(0,.08,.1,.06,1,.04,-.03);b.box(0,.18,0,6.4,.42,2.5,dark);b.box(.3,.46,.1,4.6,.2,1.7,ash);b.pop();
 for(let j=0;j<7;j++)rock(b,-3.1+j*1.05,.22,(j%2?.75:-.6),.42+(j%3)*.16,j,j%2?0x44323a:0x2f262c);
 // the tall one leans a little towards the fight; a second crosses it; a third has snapped off at the hilt's height
 m.at(-.55,0,.15,.12,1,.11,-.05);sword(m,5.0,{width:.62,guard:1.15});m.pop();
 m.at(1.75,0,-.1,-.35,1,-.06,.32);sword(m,3.5,{width:.5,guard:.92});m.pop();
 m.at(-2.65,0,.25,.5,1,.18,-.26);sword(m,2.6,{width:.48,broken:.7});m.pop();
 m.at(2.95,0,.55,1.1,1,.08,.1);sword(m,1.8,{width:.4,broken:.55});m.pop();
 // a shield fallen against the tall blade, its face a flat kite (no boss, no rim)
 b.at(-1.25,.8,.75,.25,1,-.62,.12);plate(b,[[-.62,.55],[.62,.55],[.55,-.2],[0,-1.05],[-.55,-.2]],.09,slag);b.pop();
 // iron chain draped between the guards: square links, not rings
 const a=[-.55+Math.sin(.11)*5.0,5.0,.2],c=[1.75-Math.sin(.32)*3.5,3.55,-.1];
 for(let i=0;i<14;i++){const t=i/13,x=a[0]+(c[0]-a[0])*t,y=a[1]+(c[1]-a[1])*t-Math.sin(t*Math.PI)*.95,z=a[2]+(c[2]-a[2])*t;
  m.at(x,y,z,i%2?Math.PI/2:0);m.box(0,0,0,.2,.07,.035,metal(0x3a3338));m.box(0,0,0,.035,.07,.2,metal(0x3a3338));m.pop();}
}
// ---------------------------------------------------------------- 透晶都市: a folding screen of glass with water on it
function waterScreen(b,m,g,w){
 const pale=stone(0x99b4b2),deep=stone(0x2d4448),trim=metal(0xb0c4bf),light={col:0xb9e4d7,emis:.5,rough:.3};
 // a long stone basin, its water a pane of the city's glass
 b.box(0,.14,0,7.8,.28,2.7,deep);
 for(const s of [-1,1]){b.box(0,.5,s*1.22,7.8,.5,.26,pale);b.box(s*3.77,.5,0,.26,.5,2.7,pale);}
 g.quad([-3.65,.62,-1.08],[3.65,.62,-1.08],[3.65,.62,1.08],[-3.65,.62,1.08],{col:0x6aa9a6,uv:[0,0,1,1],both:true});
 // four leaves, folded: each turns the other way from the last
 const panelW=1.66,y0=.72,y1=5.9,ang=.46,hinges=[[0,0]];
 for(let i=0;i<4;i++){const h=hinges[i],a=i%2?-ang:ang;hinges.push([h[0]+Math.cos(a)*panelW,h[1]+Math.sin(a)*panelW]);}
 const cx=(hinges[0][0]+hinges[4][0])/2;for(const h of hinges)h[0]-=cx;
 for(let i=0;i<4;i++){
  const [ax,az]=hinges[i],[bx,bz]=hinges[i+1];
  g.quad([ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az],{col:0x9acdc3,uv:[0,0,1,1],both:true});
  bar(m,[ax,y1,az],[bx,y1,bz],.05,trim);bar(m,[ax,y0,az],[bx,y0,bz],.04,trim);
  bar(m,[ax,y0+(y1-y0)*.68,az],[bx,y0+(y1-y0)*.68,bz],.025,trim);
  m.tube([ax,y1+.02,az],[bx,y1+.02,bz],.022,.022,4,light);
  // water over the two middle leaves: a sheet a hand's breadth in front, from a slot in the top rail into the basin
  if(i===1||i===2){const nx=-(bz-az)/panelW,nz=(bx-ax)/panelW,o=nz>0?.09:-.09;
   w.quad([ax+nx*o,.6,az+nz*o],[bx+nx*o,.6,bz+nz*o],[bx+nx*o,y1-.05,bz+nz*o],[ax+nx*o,y1-.05,az+nz*o],{col:0xffffff,uvm:[[0,0],[1,0],[1,1],[0,1]],both:true});}
 }
 for(const [x,z] of hinges){m.tube([x,.55,z],[x,y1+.25,z],.06,.06,6,trim);const cap=new THREE.OctahedronGeometry(.1,0);cap.translate(x,y1+.32,z);m.geo(cap,trim);cap.dispose();}
}
// ---------------------------------------------------------------- 廃城: two lancets of a fallen wall, and a banner left before them
function lancetBanner(b,m,cloth){
 const pale=stone(0xbcbfb1),shade=stone(0x6c7a75),trim=stone(0xd3cbb5),iron=metal(0x3d4448);
 b.box(0,.28,0,7.6,.56,1.7,shade);b.box(0,.66,0,7.0,.2,1.4,pale);
 // piers in courses; the right one has lost its top
 for(const [x,h,wd] of [[-3.05,6.1,.95],[0,5.9,.62],[3.05,4.2,.95]]){
  for(let y=.76,k=0;y<h;y+=.62,k++)b.box(x+(k%2?.03:-.03),y+.3,0,wd+(k%2?.06:0),.58,1.12,k%3?pale:trim);
 }
 for(const [x,broken] of [[-1.52,false],[1.52,true]]){
  b.at(x,.76,0);lancetArch(b,1.12,3.55,1.9,.3,1.0,pale,broken?(t=>t>.5):null);b.pop();
  // inside: a mullion, a transom, and a lozenge in the head — straight bars, every one
  const top=.76+3.55+1.9;
  m.box(x,.76+1.75,0,.1,3.5,.14,trim);for(const yy of [1.25,2.55])m.box(x,.76+yy,0,2.1,.08,.13,trim);
  const cy=.76+4.35,dx=.45,dy=.62,dia=[[x,cy+dy],[x+dx,cy],[x,cy-dy],[x-dx,cy]];
  if(!broken)for(let k=0;k<4;k++)bar(m,[...dia[k],0],[...dia[(k+1)%4],0],.045,trim);
  b.box(x,.76+.05,0,2.25,.12,1.18,trim);
  if(!broken)b.box(x,top+.25,0,.55,.5,1.0,pale);
 }
 // the broken top: a few stones out of course
 for(let k=0;k<5;k++)b.box(-2.6+k*.8,6.35+(k%2)*.25,(k%2?.1:-.1),.7+(k%3)*.15,.42,1.05,k%2?pale:shade);
 for(let k=0;k<6;k++)rock(b,2.2+(k%3)*.55,.3,.9+(k>2?.5:0),.25+(k%2)*.18,k,0x8a938b);
 // the banner: pole, crossbar and a swallow-tailed cloth (sways in the wind; no red in it)
 const px=2.35,pz=1.35,ph=5.7;
 m.tube([px,.5,pz],[px,ph,pz],.06,.05,6,iron);m.tube([px-.85,ph-.15,pz],[px+.85,ph-.15,pz],.035,.035,5,iron);
 const finial=new THREE.OctahedronGeometry(.12,0);finial.scale(1,2,1);finial.translate(px,ph+.2,pz);m.geo(finial,metal(0x8e8264));finial.dispose();
 const W=1.45,H=3.5,NU=6,NV=12,field=0x3e4a6e,edge=0xa99c79,mark=0xd0c9b4;
 for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){
  const u0=i/NU,u1=(i+1)/NU,v0=j/NV,v1=(j+1)/NV;
  const cut=t=>1-.28*(1-Math.abs(t*2-1));   // the swallowtail: the middle of the hem is cut up
  if(v1>cut((u0+u1)/2)+.02)continue;
  if(j>7&&((i*7+j*3)%11===0))continue;      // tattered
  const P=(u,v)=>[px-W/2+u*W,ph-.2-v*H,pz+Math.sin(u*TAU*1.3+v*2.4)*(.06+.14*v)];
  const du=Math.abs((u0+u1)/2-.5),dv=Math.abs((v0+v1)/2-.33);
  const col=(i===0||i===NU-1||j===0)?edge:(du*1.25+dv<.2&&du*1.25+dv>.1?mark:field);
  cloth.quad(P(u0,v0),P(u1,v0),P(u1,v1),P(u0,v1),{col,rough:.93,sway:[v0*.16,v0*.16,v1*.16,v1*.16],both:true});
 }
}
// ---------------------------------------------------------------- 星廊: a bipyramid afloat over a stepped plinth
function astralObelisk(b,m){
 const ivory=stone(0xabb4ca),pale=stone(0xc9cfdd),gold=metal(0xbfa974);
 for(const [s,y,h] of [[3.5,.0,.34],[2.8,.34,.3],[2.1,.64,.28]]){b.box(0,y+h/2,0,s,h,s,y?pale:ivory);for(const k of [-1,1]){m.box(0,y+h+.012,k*s/2,s,.025,.05,gold);m.box(k*s/2,y+h+.012,0,.05,.025,s,gold);}}
 // two triangular pylons, gold on their edges
 for(const s of [-1,1]){
  b.at(s*2.55,0,0,0,1,0,-s*.05);plate(b,[[-.55,0],[.55,0],[0,5.1]],.42,ivory);b.pop();
  for(const [p,q] of [[[-.55,0],[0,5.1]],[[.55,0],[0,5.1]]])m.at(s*2.55,0,.23,0,1,0,-s*.05),bar(m,[p[0],p[1],0],[q[0],q[1],0],.03,gold),m.pop();
 }
}
// the floating crystal and its gold edges, shared by all eight (each turns on its own)
function crystalParts(){
 const geo=new THREE.OctahedronGeometry(1,0);geo.scale(.62,1.75,.62);
 const mat=registerMat(new THREE.ShaderMaterial({uniforms:{...KU},extensions:{derivatives:true},
  vertexShader:'varying vec3 vW,vN;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`precision highp float;varying vec3 vW,vN;${KIT_GLSL}
  void main(){vec3 N=normalize(cross(dFdx(vW),dFdy(vW))),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;float f=1.-abs(dot(N,V));
   float band=.5+.5*sin(vW.y*5.0-uTime*1.3);
   vec3 col=mix(vec3(.30,.24,.62),vec3(1.25,1.05,1.75),pow(f,1.6))*(.75+.25*band)+vec3(1.15,.92,.45)*pow(f,5.0);
   col+=kitSky(reflect(-V,N))*.18;gl_FragColor=vec4(kitFog(col,vW),1.);}`}));
 const edges=new Batch(),P=[[0,1.75,0],[0,-1.75,0],[.62,0,0],[-.62,0,0],[0,0,.62],[0,0,-.62]];
 for(const tip of [0,1])for(const k of [2,3,4,5])bar(edges,P[tip],P[k],.022,metal(0xd2bb82));
 for(const [p,q] of [[2,4],[4,3],[3,5],[5,2]])bar(edges,P[p],P[q],.022,metal(0xd2bb82));
 return {geo,mat,edges:edges.build(stdMaterial({det:texSteel(),detN:.1,detA:.15}))};
}

export function buildCombatLandmarks(kit,id){
 if(!['purgatory','glass','ruins','astral'].includes(id))return;
 const b=new Batch(),m=new Batch(),g=new Batch(),w=new Batch(),cloth=new Batch();
 ({purgatory:(b,m)=>swordGrave(b,m),glass:(b,m,g,w)=>waterScreen(b,m,g,w),ruins:(b,m,g,w,c)=>lancetBanner(b,m,c),astral:(b,m)=>astralObelisk(b,m)}[id])(b,m,g,w,cloth);
 const finishLight=architecturalLight({purgatory:5,glass:6,ruins:7,astral:8}[id]);
 const base=b.build(stdMaterial({det:texStoneSlab(),detN:.55,detA:.4,finishLight}));
 const detail=m.build(stdMaterial({det:texSteel(),detN:.16,detA:.22,finishLight}));
 const glass=g.empty?null:g.build(glassMaterial());
 const water=w.empty?null:w.build(waterMaterial());
 const banner=cloth.empty?null:cloth.build(stdMaterial({doubleSide:true,detN:.15,detA:.2}));
 const crystal=id==='astral'?crystalParts():null;
 kit.combatLandmarks=[];const spinners=[];
 for(let i=0;i<8;i++){
  const angle=(i+.13)*TAU/8,r=25.8+(i%2)*1.0;if(kit.approach&&Math.cos(angle)<-.9)continue;      // (the one that would stand in the gate)
  const group=new THREE.Group();
  group.name=`combat-landmark-${id}-${i}`;group.userData.combatLandmark=true;
  group.position.set(Math.sin(angle)*r,-.03,Math.cos(angle)*r);group.rotation.y=angle+Math.PI;
  group.scale.setScalar(.94+(i%3)*.035);group.add(new THREE.Mesh(base.geometry,base.material),new THREE.Mesh(detail.geometry,detail.material));
  if(glass){const pane=new THREE.Mesh(glass.geometry,glass.material);pane.renderOrder=3;group.add(pane);}
  if(water){const sheet=new THREE.Mesh(water.geometry,water.material);sheet.renderOrder=4;sheet.frustumCulled=false;group.add(sheet);}
  if(banner){const c=new THREE.Mesh(banner.geometry,banner.material);c.frustumCulled=false;group.add(c);}
  if(crystal){const spin=new THREE.Group();spin.position.set(0,3.75+(i%2)*.25,0);spin.add(new THREE.Mesh(crystal.geo,crystal.mat),new THREE.Mesh(crystal.edges.geometry,crystal.edges.material));spin.userData.phase=i*.9;group.add(spin);spinners.push(spin);}
  for(const o of group.children)o.frustumCulled=false;
  kit.root.add(group);kit.combatLandmarks.push(group);
 }
 if(spinners.length)kit.updaters.push((dt,t)=>{for(const s of spinners){const p=s.userData.phase;s.rotation.y=t*.32+p;s.position.y=3.75+.18*Math.sin(t*.6+p);}});
}
