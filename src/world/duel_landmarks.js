// Monument-scale details for the four new duels. Each scene has a primary
// landmark, a middle ground and a close architectural edge. Static pieces are
// merged; motion is confined to a handful of owned meshes and light uniforms.
import {districtGLSL,emptyDistrict} from './district_probe.js';
import { Batch, KU, KIT_GLSL, registerMat, stdMaterial } from './realkit.js';
import { texConcrete, texStoneSlab, texSteel } from './realtex.js';
import { sword, waterMaterial } from './duel_combat_landmarks.js';
const TAU=Math.PI*2;
const S=(col,rough=.72,emis=0)=>({col,rough,emis});
const M=(col,rough=.27,emis=0)=>({col,rough,metal:.75,emis});

function band(b,c,r,w,opt,axis='z',start=0,end=TAU,seg=64){
 const at=a=>axis==='z'?[c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r,c[2]]:axis==='y'?[c[0]+Math.cos(a)*r,c[1],c[2]+Math.sin(a)*r]:[c[0],c[1]+Math.cos(a)*r,c[2]+Math.sin(a)*r];
 for(let i=0;i<seg;i++)b.tube(at(start+(end-start)*i/seg),at(start+(end-start)*(i+1)/seg),w,w,6,opt);
}
function bevel(b,x,y,z,w,h,d,edge,opt){
 const e=Math.min(edge,w*.22,h*.22,d*.22),shape=new THREE.Shape();
 shape.moveTo(-w/2+e,-h/2);shape.lineTo(w/2-e,-h/2);shape.lineTo(w/2,-h/2+e);shape.lineTo(w/2,h/2-e);shape.lineTo(w/2-e,h/2);shape.lineTo(-w/2+e,h/2);shape.lineTo(-w/2,h/2-e);shape.lineTo(-w/2,-h/2+e);shape.closePath();
 const g=new THREE.ExtrudeGeometry(shape,{depth:d-2*e,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:e*.4,bevelThickness:e,curveSegments:1});g.translate(x,y,z-d/2+e);b.geo(g,opt);g.dispose();
}
function plate(b,points,depth,opt){
 const shape=new THREE.Shape();shape.moveTo(...points[0]);for(let i=1;i<points.length;i++)shape.lineTo(...points[i]);shape.closePath();
 const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.07,bevelThickness:.055,curveSegments:1});g.translate(0,0,-depth/2);b.geo(g,opt);g.dispose();
}
function pointed(b,half,base,rise,width,depth,opt,gap=null){
 const pts=[];for(let i=0;i<=28;i++){const u=i/28,x=(u*2-1)*half,y=base+rise*Math.pow(Math.max(0,1-Math.abs(u*2-1)),.72);pts.push([x,y]);}
 for(let i=0;i<28;i++){
  if(gap&&gap(i))continue;const a=pts[i],c=pts[i+1],dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l*width/2,ny=dx/l*width/2;
  const corners=[[a[0]+nx,a[1]+ny],[c[0]+nx,c[1]+ny],[c[0]-nx,c[1]-ny],[a[0]-nx,a[1]-ny]];plate(b,corners,depth,opt);
 }
}
function carvedPillar(b,x,y,z,h,r,col){
 const opt=S(col,.56,.025);
 b.lathe(x,y,z,[[r*1.48,0],[r*1.48,.25],[r*1.2,.35],[r*1.2,.55],[r,.7],[r*.83,h-.9],[r*1.2,h-.7],[r*1.38,h-.45],[r*1.38,h-.2]],12,opt);
 bevel(b,x,y+h-.04,z,r*3,.34,r*3,.1,opt);
 for(let k=0;k<8;k++){const a=k*TAU/8;b.tube([x+Math.sin(a)*r*.94,y+.8,z+Math.cos(a)*r*.94],[x+Math.sin(a)*r*.79,y+h-.9,z+Math.cos(a)*r*.79],r*.055,r*.04,5,S(col,.63));}
}
function rail(b,x,z,length,yaw,stoneCol=0xa9b9b7){
 b.at(x,0,z,yaw);
 bevel(b,0,.24,0,length,.48,1.12,.1,S(stoneCol));bevel(b,0,2.1,0,length+.15,.22,1.02,.07,S(stoneCol,.56));
 for(let u=-length/2+.5;u<length/2;u+=1.0)b.lathe(u,.48,0,[[.21,0],[.15,.2],[.11,.45],[.24,.75],[.13,1.05],[.14,1.44],[.22,1.53]],8,S(stoneCol,.61));
 b.pop();
}
function panelMesh(kit,material,points,name='crystal-panel'){
 // Coplanar/disjoint architectural panes share a draw, including all of the
 // atrium leaves. Their vertices stay in world bind space for stable optics.
 if(!kit.duelPanels)kit.duelPanels=new Map();
 let item=kit.duelPanels.get(material);
 if(!item){const geo=new THREE.BufferGeometry(),mesh=new THREE.Mesh(geo,material);mesh.name=name+'-merged';mesh.renderOrder=3;mesh.frustumCulled=false;kit.root.add(mesh);item={geo,mesh,p:[],uv:[],ix:[]};kit.duelPanels.set(material,item);}
 const offset=item.p.length/3;for(let i=0;i<points.length;i++){item.p.push(...points[i]);item.uv.push((i===1||i===2)?1:0,i>1?1:0);}
 item.ix.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
 item.geo.setAttribute('position',new THREE.Float32BufferAttribute(item.p,3));item.geo.setAttribute('uv',new THREE.Float32BufferAttribute(item.uv,2));item.geo.setIndex(item.ix);
 // Position grows as panes merge; an old four-vertex normal buffer cannot
 // be reused by computeVertexNormals. Reallocate to match the full mesh.
 item.geo.deleteAttribute('normal');item.geo.computeVertexNormals();return item.mesh;
}
function crystalMaterial(tint=0x8bcecc,opacity=.3){
 return registerMat(new THREE.ShaderMaterial({uniforms:{...KU,tDistrict:emptyDistrict(),uCrystalTint:{value:new THREE.Color(tint)},uAlpha:{value:opacity}},transparent:true,depthWrite:false,side:THREE.DoubleSide,extensions:{derivatives:true},
 vertexShader:'varying vec3 vW,vN;varying vec2 vUv;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:`precision highp float;varying vec3 vW,vN;varying vec2 vUv;uniform vec3 uCrystalTint;uniform float uAlpha;${KIT_GLSL}${districtGLSL}
 void main(){
   vec3 V=normalize(cameraPosition-vW),N=normalize(vN);
   float f=pow(max(0.,1.-abs(dot(N,V))),3.);
   vec2 border=min(vUv,1.-vUv),aa=min(fwidth(vUv),vec2(.09));
   vec2 mask=1.-smoothstep(.003-.49*aa,.01+.49*aa,border);
   float edge=max(mask.x,mask.y);
   vec3 ray=reflect(-V,N);
   float striae=.5+.5*sin(vW.y*.22+vW.x*.31+vW.z*.16);
   vec3 scene=districtReflection(vW,ray,.095);
   vec3 c=mix(.62*uCrystalTint,kitSky(ray),.46)+vec3(.15,.18,.18)*f;
   c+=scene*(.59+.36*f);
   c+=edge*(vec3(.19,.3,.33)+scene*.21);
   c*=.81+striae*.19;
   gl_FragColor=vec4(kitFog(c,vW),clamp(uAlpha+f*.45+edge*.22,.0,.84));
 }`
 }));
}
function flameLamp(kit,x,y,z,scale=1,col=0xe7a467){
 const b=kit.batch('v6-bronze'),o=M(0x796447,.42);
 b.lathe(x,y,z,[[.5,0],[.5,.15],[.28,.22],[.18,.45],[.19,1.4],[.44,1.6],[.6,1.75]],12,o);
 for(let i=0;i<6;i++){const a=i*TAU/6;b.tube([x+Math.cos(a)*.55,y+1.7,z+Math.sin(a)*.55],[x+Math.cos(a)*.35,y+3.15,z+Math.sin(a)*.35],.045,.035,5,o);}
 b.cyl(x,y+1.7,z,.28,.19,1.05,10,{col,emis:1.9,rough:.4});
 b.lathe(x,y+3.1,z,[[.37,0],[.64,.1],[.3,.25],[.0,.52]],12,o);
 kit.glow([x,y+2.25,z],col,2.1*scale,0,1.4);kit.light(x,y+2.2,z,col,22*scale,15,{key:1});
}
function fractureDebris(b,x,y,z,scale,opt,seed=0){
 const g=new THREE.IcosahedronGeometry(scale,0),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const xx=p.getX(i),yy=p.getY(i),zz=p.getZ(i),f=.83+.18*Math.sin(xx*13+yy*9+zz*17+seed);p.setXYZ(i,xx*f,yy*f*.63,zz*f*.82);}g.computeVertexNormals();g.translate(x,y,z);b.geo(g,opt);g.dispose();
}

export function enrichGlassCity(kit,offices){
 const b=kit.batch('v6-city-stone',{det:texConcrete(),detN:.43,detA:.4}),m=kit.batch('v6-city-titanium',{det:texSteel(),detN:.2,detA:.3});
 const g=crystalMaterial(0x7bd0c3,.38),dark=S(0x344d54,.46,.035),pale=S(0x9fb4b6,.55,.03),trim=M(0x879d9f,.26),light={col:0xa9d8d0,emis:.68,rough:.22};
 const opal=crystalMaterial(0xbac8ba,.72);
 // Finished gallery wings frame the civic gate. Deep charcoal jambs and
 // warm interior surfaces give the clear city glass a material to contrast.
 // Windows are recessed into a complete building, not an exposed frame.
 for(const side of [-1,1]){
  const cx=side*13.2,front=29.7,back=38.0;
  for(let k=0;k<7;k++){
   const yy=.12+k*.14,zz=25.0+k*.65;
   bevel(b,cx,yy,zz,17.8+k*.1,.27,.74,.055,S(0x87978e,.65));
  }
  bevel(b,cx,1.48,33.7,18.5,1.1,8.5,.14,S(0x36454a,.53));
  bevel(b,cx,7.12,33.7,20.4,.74,10.4,.18,S(0x9ca99d,.4));
  bevel(b,cx,7.58,34.0,19.5,.2,9.8,.08,M(0x6b746d,.34));
  bevel(b,cx,4.3,back,18.5,4.6,.45,.08,S(0x3a4c4b,.7));
  for(const xx of [cx-9,cx+9])bevel(b,xx,4.3,33.6,.65,5.0,8.7,.1,S(0x28383e,.57));
  for(let win=0;win<5;win++){
   const x=cx-7.3+win*3.65;
   bevel(b,x+1.6,4.4,front,.43,4.6,.85,.05,S(0x26373e,.45));
   b.box(x,2.14,front,3.25,.19,.78,S(0x83958d,.5));
   // Inner stone wall, suspended ceiling, light cove and seat backs make
   // depth visible through the three-dimensional window reveal.
   b.box(x,4.5,front+3.4,3.05,3.6,.15,{col:win%2?0x8a8070:0xb0a18a,rough:.72,emis:.045});
   b.box(x,6.45,front+1.8,3.15,.17,3.9,S(0x968e78,.6));
   m.box(x,6.24,front+.9,2.85,.055,.25,{col:0xe6cc9e,rough:.2,emis:.85});
   bevel(b,x,2.7,front+2.4,2.55,.5,.9,.1,S(0x3c4e4f,.65));
   b.box(x,3.25,front+2.65,2.55,.65,.26,S(0x5a6760,.73));
   for(const yy of [3.22,5.95])m.box(x,yy,front+.12,3.2,.07,.10,M(0x827963,.35));
   panelMesh(kit,win%3===0?opal:g,[[x-1.52,2.26,front+.08],[x+1.52,2.26,front+.08],[x+1.52,6.48,front+.08],[x-1.52,6.48,front+.08]],'city-gallery-recessed-window');
  }
  // An opaque sculpted service panel breaks the facade's repeating rhythm.
  bevel(b,cx+side*6.6,4.5,front-.36,3.6,4.5,.32,.12,S(0x849b98,.55));
  for(let j=0;j<9;j++)m.box(cx+side*6.6-1.4+j*.35,4.5,front-.56,.065,3.7,.05,M(0x40595c,.35));
  m.box(cx,6.82,front-1.45,18.1,.06,.09,{col:0xb6ae8a,emis:.43,metal:.35,rough:.3});
  kit.light(cx,5.1,front-1.2,0xe6c28d,108,36,{key:3});
 }
 // A split civic conservatory: two tall leaning glass leaves, with deep
 // diagrid ribs. Its open central slot remains visible through the bridges.
 for(const side of [-1,1]){
  for(let i=0;i<6;i++)bevel(b,side*(10.5+i*.23),.25+i*.27,43+i*.92,19+i*.45,.5,2,.12,pale);
  const rows=[];
  for(let j=0;j<=10;j++){const u=j/10,y=2+u*62,inner=side*(2.2+u*8),outer=side*(22-u*7),z=53+Math.sin(u*Math.PI)*5;rows.push([[inner,y,z-1.1],[outer,y,z+1.5]]);}
  for(let j=0;j<10;j++){
   const [a,c]=rows[j],[d,e]=rows[j+1];
   panelMesh(kit,g,[a,c,e,d],'city-prism-leaf-'+side+'-'+j);
   m.tube(a,d,.17,.15,8,trim);m.tube(c,e,.15,.12,8,trim);m.tube(a,c,.08,.08,6,trim);
   const mid=[(d[0]+e[0])/2,d[1],(d[2]+e[2])/2];
   m.tube(a,mid,.085,.085,6,trim);m.tube(c,mid,.085,.085,6,trim);
   if(j%2===0){m.tube([a[0],a[1],a[2]-.12],[d[0],d[1],d[2]-.12],.037,.037,5,light);}
   // Rear edges give the crystal a real 8 m depth, not a billboard.
   const ar=[a[0],a[1],a[2]+8],dr=[d[0],d[1],d[2]+8];panelMesh(kit,g,[a,d,dr,ar]);m.tube(ar,dr,.11,.10,6,trim);
  }
  // A dark stone spine makes the blue-green transparent panes readable.
  bevel(b,side*21.6,13,58,4.1,26,11,.25,dark);
  for(let y=3;y<25;y+=2.3)m.box(side*21.6,y,52.4,4.2,.10,.13,trim);
 }
 // A folded canopy of glass hangs over the gallery: one long strip of panes, each tilted the other way from the last,
 // like a folding screen laid on its side. Straight edges only, readable from the low combat camera.
 const fold=[];for(let i=0;i<=14;i++){const x=-29+i*58/14,hi=i%2;fold.push([[x,21.0+hi*2.3,45.5+hi*1.2],[x,20.4+hi*.5,52.5-hi*1.4]]);}
 for(let i=0;i<14;i++){
  const [a0,a1]=fold[i],[b0,b1]=fold[i+1];panelMesh(kit,g,[a0,b0,b1,a1],'city-fold-canopy');
  m.tube(a0,b0,.14,.14,6,trim);m.tube(a1,b1,.11,.11,6,trim);m.tube(a0,a1,.09,.09,6,trim);
  if(i%2===0)m.tube([a0[0],a0[1]-.18,a0[2]],[b0[0],b0[1]-.18,b0[2]],.035,.035,5,light);
  m.tube(a0,[a0[0],a0[1]+3.0,a0[2]+.6],.06,.06,6,trim);
 }
 for(const side of [-1,1])for(const z of [28,41,55]){
  const x=side*28.5;m.tube([x,0,z],[side*22,21.8,z+4],.20,.12,8,trim);m.tube([x,3,z],[side*29,22,z+4],.08,.07,6,trim);
 }
 // Perimeter details read close to the player: raised service channels,
 // bolted drainage rails, low pools, trees and a recessed terrace.
 const water=crystalMaterial(0x396466,.6);
 for(const side of [-1,1]){
  for(const z of [-12,8,25]){
   bevel(b,side*21.8,.19,z,3.5,.4,9,.16,dark);
   panelMesh(kit,water,[[side*21.8-1.55,.42,z-4.25],[side*21.8+1.55,.42,z-4.25],[side*21.8+1.55,.42,z+4.25],[side*21.8-1.55,.42,z+4.25]],'city-reflection-pool');
   for(let u=-4;u<=4;u+=.26)m.box(side*19.92,.10,z+u,.38,.10,.045,trim);
  }
  for(let z=-25;z<24;z+=3.2){bevel(b,side*24.7,.7,z,2.2,1.4,.45,.08,pale);m.box(side*24.7,1.45,z,2.25,.04,.47,trim);}
 }
 // Ground-storey structural and window detail on the older towers.
 for(const [x,z,w,d,h] of offices){
  for(let y=10;y<h-2;y+=13.4)for(const side of [-1,1]){
   const f=z+side*(d/2+.18);for(let k of [-2,2]){const xx=x+k*w*.17; m.tube([xx-w*.083,y,f],[xx+w*.083,y+6.4,f],.085,.085,6,trim);}
  }
  for(const dx of [-.3,.3])bevel(b,x+dx*w,1.8,z-d*.5-.8,w*.24,3.6,1.4,.1,S(0x253e46,.5));
  for(let y=3.4;y<h-3;y+=10.05)for(let k=-2;k<=2;k++){
   if((k+Math.round(y))%3===0)continue;
   b.box(x+k*w*.175,y,z-d*.5+.35,w*.11,1.5,.06,{col:0xb7b494,rough:.4,emis:.30});
   m.box(x+k*w*.175,y-.83,z-d*.5+.29,w*.13,.04,.1,{col:0xd0c3a1,emis:.46,rough:.3});
  }
 }
 // 水の帳: the square's landmark is a wall of water falling over glass, between two dark piers, into a long basin.
 for(const s of [-1,1]){bevel(b,s*3.55,4.35,28,.95,8.7,1.5,.12,dark);for(const y of [1.2,4.3,7.4])m.box(s*3.04,y,27.22,.06,.05,.35,trim);}
 bevel(b,0,8.95,28,8.4,.55,1.7,.12,pale);m.box(0,8.6,27.13,6.2,.05,.1,light);
 panelMesh(kit,g,[[-3.08,.62,28.05],[3.08,.62,28.05],[3.08,8.62,28.05],[-3.08,8.62,28.05]],'city-water-wall-glass');
 bevel(b,0,.27,26.75,7.9,.54,2.8,.1,dark);
 panelMesh(kit,crystalMaterial(0x396466,.6),[[-3.65,.56,25.55],[3.65,.56,25.55],[3.65,.56,27.95],[-3.65,.56,27.95]],'city-water-wall-basin');
 const sheet=new THREE.Mesh(new THREE.PlaneGeometry(6.1,8.0),waterMaterial(1.25));sheet.name='city-water-wall';sheet.position.set(0,4.6,27.92);sheet.renderOrder=4;sheet.frustumCulled=false;kit.root.add(sheet);
 kit.glow([0,1.0,27.4],0x7ff0ff,2.6,0,2);
 const L=kit.light(0,24,44,0x9bdcd0,260,84,{key:3});
 kit.updaters.push((dt,t)=>{L.on=1+(kit.duelPhase||0)*.16+.035*Math.sin(t*.4);});
}

export function enrichRuinedCastle(kit){
 const b=kit.batch('v6-castle-masonry',{det:texStoneSlab(),detN:.8,detA:.6}),f=kit.batch('v6-castle-carving',{det:texConcrete(),detN:.52,detA:.4}),m=kit.batch('v6-bronze',{det:texSteel(),detN:.2,detA:.4});
 const pale=S(0xc1bcb0,.72,.035),shade=S(0x69716c,.85,.01),trim=S(0xcfc9ba,.62,.045),dark=S(0x283b3c,.8);
 // A few surviving interior bays glow behind deep broken reveals. Other
 // lancets stay open to the sky, so the palace reads as partially inhabited.
 for(const x of [-20.4,13.4]){
  b.box(x,10.7,47.68,3.3,9.5,.22,{col:0x806b58,rough:.76,emis:.09});
  for(const yy of [7.2,11.3,15.0]){
   f.box(x,yy,46.9,3.25,.14,1.4,S(0x635a50,.8));
   m.box(x,yy+.22,47.15,2.7,.10,.09,{col:0xcdae7f,emis:.7,metal:.15});
  }
  kit.light(x,11.5,44.9,0xd4b180,70,24,{key:2});
 }
 // Terrace stairs: real risers and chipped tread faces, with broad lateral
 // landings. The nearest edge is z=20.6, clear of movement and camera paths.
 for(let i=0;i<12;i++){
  const z=21.0+i*.78,y=.08+i*.18,w=17.5+(i>7?(i-7)*1.4:0);
  bevel(b,0,y,z,w,.38,.86,.07,i%3? pale:shade);
  f.box(0,y+.198,z-.32,w-.1,.045,.08,trim);
  if(i%3===1){b.at(-w*.36,y+.2,z,.23);fractureDebris(b,0,0,0,.22,S(0x92978c,.9),i);b.pop();}
 }
 for(const side of [-1,1]){
  // Split marble balustrades and carved lanterns.
  rail(f,side*11.3,28,12,side*.19,0xb6b4a6);
  for(const z of [21.3,34.6]){carvedPillar(f,side*10.1,0,z,3.8,.45,0xb8baaa);flameLamp(kit,side*10.1,3.8,z,.85,0xd6ab77);}
  // Buttresses carry the surviving upper gallery; each has two recessed
  // pointed windows and nested mouldings rather than flat decorated faces.
  for(const z of [-18,2,22]){
   const x=side*29.0;
   bevel(b,x,5.8,z,3.1,11.6,3.6,.19,shade);bevel(b,x,12.2,z,2.3,1.15,3.0,.1,pale);
   b.at(side*26.4,11.3,z,Math.PI/2);pointed(b,5.6,.3,6.8,.62,1.3,pale,i=>z===2&&side>0&&i>11&&i<17);b.pop();
   for(const yy of [2.5,7.0]){
    f.at(x-side*1.59,yy,z,side*Math.PI/2);pointed(f,.75,1.65,1.6,.14,.24,trim);f.box(0,.8,.08,1.25,1.6,.16,dark);f.box(0,1.3,.2,.065,2.5,.1,pale);f.pop();
   }
   for(const yy of [1.1,4.1,10.8])bevel(f,x,yy,z,3.45,.26,3.95,.08,trim);
   if(z!==2){b.at(x,13.1,z);plate(b,[[-1.25,0],[1.25,0],[.85,3.7],[0,5.9],[-.85,3.7]],2.5,shade);b.pop();}
   // The lower walls expose uneven masonry courses, broken ends and ivy.
   for(let row=0;row<4;row++)for(let j=0;j<7;j++){
    if(side===1&&row>1&&j>3)continue;
    const zz=z-7.1+j*2.08+(row%2)*.8,yy=.5+row*.92;
    bevel(b,side*27.3,yy,zz,1.2,.84,1.98,.07,S(kit.pick([0x939c91,0xaeb1a2,0xb6b8a9]),.88));
   }
  }
  // Broad wings and dormer silhouettes turn the church-like gate into a
  // palace complex. Individual roof plates define scale and damage.
  for(const z of [56,70]){
   bevel(b,side*32,10.0,z,16,20,13,.15,S(0x828e86,.82));
   for(let row=0;row<8;row++)for(let j=0;j<5;j++){
    const xx=side*32-7+j*3.5,y=2.0+row*2.2;
    f.box(xx,y,z-6.62,2.2,1.65,.11,dark);f.box(xx,y,z-6.74,.09,1.7,.12,pale);f.box(xx,y-.92,z-6.78,2.55,.18,.32,trim);
   }
   b.at(side*32,20,z);plate(b,[[-8.6,0],[8.6,0],[5.8,4.0],[1.1,8.2],[-6.4,3.7]],14,S(0x3b4b50,.65));b.pop();
   for(let k=0;k<7;k++)f.box(side*32-7+k*2.2,21+k%2*.3,z-7.1,.08,1.7,.18,trim);
  }
 }
 // Lancet niches on the surviving facade, each with a lozenge in its head: the castle's own figure is the pointed arch.
 for(const side of [-1,1])for(const x of [side*13.4,side*20.4]){
  f.at(x,18.9,44.0);for(const s2 of [-1,1])f.box(s2*.86,.8,0,.2,1.6,.34,trim);pointed(f,.96,1.6,1.35,.17,.34,trim);f.at(0,0,.07);plate(f,[[-.76,.1],[.76,.1],[.76,1.6],[.5,2.25],[0,2.82],[-.5,2.25],[-.76,1.6]],.14,dark);f.pop();
  const P=[[0,2.6],[.36,2.12],[0,1.64],[-.36,2.12]];for(let i=0;i<4;i++)f.tube([P[i][0],P[i][1],-.14],[P[(i+1)%4][0],P[(i+1)%4][1],-.14],.035,.035,4,pale);f.pop();
 }
 // Foreground tomb fragments, chipped capitals and broken stone brackets.
 for(const side of [-1,1])for(const z of [-18,-2,15]){
  const x=side*(20.7+(z===-2?1.2:0));bevel(b,x,.65,z,2.6,1.2,3.6,.22,shade);bevel(f,x,1.28,z,2.9,.18,3.9,.06,pale);
  for(let i=0;i<8;i++)fractureDebris(b,x+kit.rnd(-1.4,1.4),.2,z+kit.rnd(-2.6,2.6),kit.rnd(.14,.55),S(0xa3a89a,.92),i+z);
 }
 // Filigree wrought iron across the distant broken entrance.
 m.at(0,0,-33);for(let i=-8;i<=8;i++){const x=i*1.3;m.tube([x,0,0],[x,7.5-Math.abs(x)*.12,0],.035,.026,6,M(0x48565b,.48));if(i%2===0){const P=[[x,3.75],[x+.5,3.1],[x,2.45],[x-.5,3.1]];for(let k=0;k<4;k++)m.tube([P[k][0],P[k][1],0],[P[(k+1)%4][0],P[(k+1)%4][1],0],.025,.025,4,M(0x72827d));}}m.pop();
 const L=kit.light(0,5,26,0xe0b583,92,42,{key:3});
 kit.updaters.push((dt,t)=>{L.on=1+(kit.duelPhase||0)*.25+.04*Math.sin(t*1.9);});
 if(kit.q.cones){kit.cones.add([-19,42,46],[.22,-.85,-.48],52,6,[.56,.71,.79],.12,22);kit.cones.add([18,35,54],[-.12,-.82,-.48],48,4,[.65,.71,.76],.09,18);}
}

export function enrichPurgatory(kit){
 const b=kit.batch('v6-obsidian',{det:texStoneSlab(),detN:1.0,detA:.65}),m=kit.batch('v6-furnace-bronze',{det:texSteel(),detN:.5,detA:.6});
 const stone=S(0x302731,.79),ash=S(0x62545a,.88),edge=M(0x867163,.49),hot={col:0xe4a25f,emis:.85,rough:.6};
 // A colossal broken gate with deep ribs, relief panels and a suspended
 // furnace. Its iron chains and vault silhouette establish scale at a glance.
 for(const side of [-1,1]){
  for(let i=0;i<3;i++)bevel(b,side*(13.1+i*.65),11.8,34+i*1.4,3.3,23.6,4.2,.23,i%2?ash:stone);
  for(let y=2;y<24;y+=2.1){bevel(b,side*14.0,y,31.85,4.8,.24,.7,.07,ash);for(const dx of [-1.1,1.1])bevel(b,side*14+dx,y+.95,31.5,.38,1.55,.5,.08,edge);}
  for(let i=0;i<4;i++){b.at(0,22+i*.35,34+i*1.1);pointed(b,13.1+i*.8,0,14.2+i*.7,.75,1.0,i%2?ash:stone,j=>side>0?j>13:j<=13);b.pop();}
  bevel(b,side*17.5,6.4,41,4.3,12.8,7,.25,stone);
  for(let i=0;i<5;i++){const z=30+i*3.4;m.tube([side*17,2,z],[side*15.1,14-i*.5,z],.13,.075,7,edge);}
  // Channels cut through the rim only; they cannot be confused with a
  // damage telegraph under the player's feet.
  for(let j=0;j<6;j++){const z=-24+j*9,x=side*(22.5+j%2*2);bevel(b,x,.3,z,4,.6,5,.1,stone);m.box(x,.63,z,.12,.05,4.1,hot);m.box(x+side*1.1,.64,z,.08,.05,4.1,hot);flameLamp(kit,x+side*2.4,0,z,1.15,0xe29861);}
 }
 // The heart of the gate is a sword, not a furnace: a colossal blade hangs point-down in the vault on chains of square
 // links, its fuller still glowing from the forge. Nothing in it is round.
 m.at(0,6.4,34.5,0,1,0,.025);sword(m,17.2,{width:2.5,depth:.44,guard:4.2,grip:3.1,bury:0,steel:{col:0x948d96,rough:.24,metal:.75,emis:.06},dark:M(0x3a353b,.34),hot:{col:0xe4a25f,emis:1.15,rough:.6},edgeGlow:.45});m.pop();
 const chain=(a,c,n)=>{for(let i=0;i<=n;i++){const t=i/n,x=a[0]+(c[0]-a[0])*t,y=a[1]+(c[1]-a[1])*t-Math.sin(t*Math.PI)*.6,z=a[2]+(c[2]-a[2])*t;
  m.at(x,y,z,i%2?Math.PI/2:0,1,0,Math.atan2(c[0]-a[0],c[1]-a[1]));m.box(0,0,0,.09,.62,.26,M(0x3a3338,.45));m.box(0,0,0,.26,.62,.09,M(0x3a3338,.45));m.pop();}};
 for(const s of [-1,1]){chain([s*4.9,24.2,34.5],[s*8.3,29.1,34.3],9);chain([s*1.6,28.2,34.5],[s*3.6,34.6,34.4],9);}
 for(const y of [11,16,21])kit.glow([0,y,34.0],0xff8a3a,1.6,0,2);
 // Masonry is laid in broken courses. Holes reveal warm inner surfaces and
 // charred joists, instead of a plain outer box.
 for(const side of [-1,1])for(const z of [-25,0,24]){
  for(let row=0;row<10;row++)for(let col=0;col<5;col++){
   if(row>4&&((row+col*2+Math.round(z))%7<2))continue;
   const zz=z-5+col*2.1+(row%2)*.65,y=.6+row*1.1;
   bevel(b,side*31,y,zz,2.2,1.02,2.0,.11,S(kit.pick([0x392b34,0x52414a,0x665158]),.85));
  }
  for(let i=0;i<3;i++)m.tube([side*30,9+i*2.0,z-3],[side*(25.8+i*.6),11+i*.4,z+4],.13,.09,6,M(0x332a30,.7));
 }
 for(let i=0;i<(kit.qname==='low'?65:140);i++){
  const a=kit.rnd(TAU),r=kit.rnd(19.4,43),x=Math.sin(a)*r,z=Math.cos(a)*r;
  fractureDebris(b,x,kit.rnd(.05,.5),z,kit.rnd(.22,1.3),S(kit.pick([0x3f343e,0x62525b,0x7b6263]),.94),i);
 }
 const L=kit.light(0,17,27.5,0xe99b5a,440,81,{key:4});   // (in front of the hanging blade, so its face is lit)
 kit.updaters.push((dt,t)=>{L.on=.93+(kit.duelPhase||0)*.18+Math.sin(t*1.6)*.05+Math.sin(t*3.7)*.025;});
 if(kit.q.cones)kit.cones.add([0,29,36],[0,-.45,-1],50,10,[.72,.36,.17],.10,22);
}

export function enrichAstral(kit){
 const b=kit.batch('v6-astral-marble',{det:texStoneSlab(),detN:.33,detA:.35}),m=kit.batch('v6-astral-orrery',{det:texSteel(),detN:.14,detA:.23});
 const ivory=S(0xc3c5d4,.42,.035),dark=S(0x333854,.47,.025),gold=M(0xbda77c,.2,.05),lit={col:0xaabfdc,metal:.4,rough:.2,emis:.48};
 // A substantial, tiered island carries the combat disc. Engraved fascia and
 // alternating gold brackets replace the former featureless cylinder edge.
 for(const [r,y,h]of [[17.7,-.42,.28],[18.3,-.85,.33],[17.9,-1.3,.34],[16.9,-1.8,.46]]){
  b.lathe(0,y,0,[[r-.3,0],[r,.12],[r,h-.1],[r-.4,h]],96,ivory);band(m,[0,y+h,0],r,.055,gold,'y',0,TAU,112);
 }
 for(let i=0;i<48;i++){const a=i*TAU/48;b.at(Math.sin(a)*17.8,-1.25,Math.cos(a)*17.8,a);m.at(Math.sin(a)*17.8,-1.25,Math.cos(a)*17.8,a);bevel(b,0,0,0,.6,.8,.35,.07,dark);m.box(0,0,.21,.06,.5,.06,gold);b.pop();m.pop();}
 // 天秤: the hall is watched by a great balance, not an orrery. A stepped square column at the head of the stair carries a
 // diamond pivot and a long beam with pointed ends; from each end three chains hold a triangular pan. It sways slowly; when
 // she cuts the world (meridian) it settles level, when she holds time (fold) it stops, and her wings set it trembling.
 const scale=new THREE.Group();scale.name='astral-balance';scale.position.set(0,5.2,73);kit.root.add(scale);
 const post=new Batch(),lever=new Batch(),pan=new Batch(),gem=M(0xd8c79a,.18,.35);
 for(const [w,y,h] of [[10.5,0,1.1],[8.2,1.1,1.0],[6.1,2.1,.9]]){bevel(post,0,y+h/2,0,w,h,w,.16,ivory);for(const k of [-1,1]){post.box(0,y+h+.02,k*w/2,w,.05,.09,gold);post.box(k*w/2,y+h+.02,0,.09,.05,w,gold);}}
 bevel(post,0,16.9,0,2.7,27.6,2.7,.2,ivory);
 for(const sx of [-1,1])for(const sz of [-1,1])post.box(sx*1.36,16.9,sz*1.36,.1,27.4,.1,gold);
 for(const y of [6,12,18,24])post.box(0,y,0,2.85,.12,2.85,gold);
 bevel(post,0,31.2,0,4.4,1.0,4.4,.15,ivory);post.box(0,31.74,0,4.5,.07,4.5,gold);
 for(const s2 of [-1,1]){post.at(s2*1.4,31.7,0);plate(post,[[-.9,0],[.9,0],[0,3.3]],.6,ivory);post.pop();}
 const pivot=new THREE.OctahedronGeometry(1.25,0);pivot.scale(1,1.4,1);pivot.translate(0,33.4,0);post.geo(pivot,gem);pivot.dispose();
 const postMesh=post.build(stdMaterial({det:texStoneSlab(),detN:.2,detA:.25}));postMesh.name='astral-balance-column';scale.add(postMesh);
 // the beam turns about the pivot
 bevel(lever,0,0,0,44,1.0,1.3,.18,ivory);lever.box(0,.52,0,43.6,.06,1.34,gold);lever.box(0,-.52,0,43.6,.06,1.34,gold);
 for(const s2 of [-1,1]){lever.at(s2*22.6,0,0,0,1,0,-s2*Math.PI/2);plate(lever,[[-.95,0],[.95,0],[0,2.8]],1.1,ivory);lever.pop();lever.box(s2*21.2,-.85,0,.5,.8,.5,gold);}
 for(let k=-4;k<=4;k++)if(k)lever.box(k*4.6,0,.68,.12,.7,.04,gold);
 const beam=lever.build(stdMaterial({det:texStoneSlab(),detN:.2,detA:.25}));beam.name='astral-balance-beam';beam.position.set(0,33.4,0);scale.add(beam);
 // each pan: a triangular dish point-down, hung on three straight chains
 const dish=new THREE.ConeGeometry(3.3,1.5,3,1,false);dish.rotateX(Math.PI);dish.translate(0,-13.2,0);pan.geo(dish,ivory);dish.dispose();
 const rimP=[0,1,2].map(k=>{const a=k*TAU/3+Math.PI/6;return [Math.cos(a)*3.3,-12.45,Math.sin(a)*3.3];});
 for(let k=0;k<3;k++){pan.tube(rimP[k],rimP[(k+1)%3],.09,.09,4,gold);
  for(let i=0;i<14;i++){const t0=i/14,t1=(i+.8)/14;pan.tube([rimP[k][0]*t0,-12.45*t0,rimP[k][2]*t0],[rimP[k][0]*t1,-12.45*t1,rimP[k][2]*t1],.045,.045,4,gold);}}
 const panGeo=pan.build(stdMaterial({det:texSteel(),detN:.12,detA:.18})),pans=[];
 for(const s2 of [-1,1]){const p=new THREE.Mesh(panGeo.geometry,panGeo.material);p.name='astral-balance-pan';p.frustumCulled=false;scale.add(p);pans.push([p,s2]);}
 kit.glow([0,38.6,73],0xe6d2a4,3.2,0,2);
 let balT=0,level=0,tremble=0;
 kit.updaters.push((dt)=>{
  const law=kit.duelLaw,step=Math.min(.1,Math.max(0,dt));if(law?.kind!=='fold')balT+=step;
  level+=((law?.kind==='meridian'?1:0)-level)*(1-Math.exp(-step*2.2));tremble+=((law?.kind==='wings'?law.charge:0)-tremble)*(1-Math.exp(-step*4));
  const tilt=(.07*Math.sin(balT*.21)+.028*Math.sin(balT*.53+1.3))*(1-level)*(1+(kit.duelPhase||0)*.25)+tremble*.014*Math.sin(balT*23);
  beam.rotation.z=tilt;for(const [p,s2] of pans){p.position.set(s2*21.2*Math.cos(tilt)+1.25*Math.sin(tilt),33.4+s2*21.2*Math.sin(tilt)-1.25*Math.cos(tilt),0);p.rotation.y=Math.sin(balT*.3+s2)*.12;}
 });
 // Broken radial galleries, hovering arches, stair landings and polyhedral
 // island faces create different scales between the arena and the instrument.
 for(const side of [-1,1]){
  for(let j=0;j<4;j++){
   const x=side*(24+j*10),z=18+j*18,y=3+j*3;
   bevel(b,x,y,z,11,1.0,13,.18,ivory);
   for(const dx of [-3.9,3.9]){carvedPillar(b,x+dx,y+.5,z+4,12+j*1.3,.5,0xc6c7d4);}
   b.at(x,y+12.5+j*1.3,z+4);pointed(b,3.9,0,4.8,.4,.8,ivory);b.pop();
   {const P=[[-5.45,-6.45],[5.45,-6.45],[5.45,6.45],[-5.45,6.45]];for(let k=0;k<4;k++)m.tube([x+P[k][0],y-.08,z+P[k][1]],[x+P[(k+1)%4][0],y-.08,z+P[(k+1)%4][1]],.035,.035,4,gold);}
   for(let k=0;k<5;k++){const zz=z-9-k*1.6,yy=y-.2-k*.3;bevel(b,x,yy,zz,7.5,.25,1.2,.065,ivory);m.box(x,yy+.14,zz-.5,7.1,.025,.06,gold);}
   // Fractured floating underside with facets and separate chips.
   b.at(x,y-.8,z,0,1,.05,-side*.13);plate(b,[[-5.2,0],[4.8,0],[3.3,-2.2],[.7,-9],[-2.0,-5.5],[-4.9,-1.8]],8,dark);b.pop();
   for(let k=0;k<4;k++)fractureDebris(b,x+kit.rnd(-6,6),y-kit.rnd(4,11),z+kit.rnd(-5,5),kit.rnd(.5,1.4),S(0x5d6483,.59),j*7+k);
  }
 }
 // Interior ribbing and pearl-gold inlays on the near columns.
 for(let i=0;i<20;i++){
  const a=(i+.5)*TAU/20,r=24+(i%3)*3.6,x=Math.sin(a)*r,z=Math.cos(a)*r,h=9+(i%5)*2.1,y=-.25+(i%3)*1.5;
  for(let k=0;k<6;k++){const q=k*TAU/6;m.tube([x+Math.cos(q)*.68,y+.8,z+Math.sin(q)*.68],[x+Math.cos(q)*.48,y+h-.5,z+Math.sin(q)*.48],.026,.025,5,gold);}
  for(const yy of [y+.8,y+h-.6])band(m,[x,yy,z],.72,.055,gold,'y',0,TAU,20);
 }
 const L=kit.light(0,27,52,0xc5b3ed,320,91,{key:3});
 kit.updaters.push((dt,t)=>{L.on=.9+(kit.duelPhase||0)*.3+.06*Math.sin(t*.7);});
 if(kit.q.cones){kit.cones.add([0,78,73],[0,-1,0],52,9,[.51,.49,.75],.08,28);}
}
