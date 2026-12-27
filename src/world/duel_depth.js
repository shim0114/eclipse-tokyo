// V8 scenery is built from surfaces and structure at several distances. The
// arena centre remains empty: background effects never own combat judgement.
import { Batch, KU, KIT_GLSL, registerMat, stdMaterial } from './realkit.js';
import { texStoneSlab, texConcrete, texSteel } from './realtex.js';
const TAU=Math.PI*2;
const stone=col=>({col,rough:.86});
const metal=col=>({col,rough:.27,metal:.72});
const hash=n=>{const f=Math.sin(n*127.17+37.8)*43758.17;return f-Math.floor(f);};

function surface(nu,nv,fn,reverse=false){
 const p=[],ix=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)p.push(...fn(i/nu,j/nv));
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+2,d=a+nu+1;if(reverse)ix.push(a,c,b,a,d,c);else ix.push(a,b,c,a,c,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
function bevel(b,x,y,z,w,h,d,e,opt){
 const r=Math.min(e,w*.23,h*.23,d*.23),s=new THREE.Shape();
 s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.lineTo(w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.lineTo(w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.lineTo(-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r*.36,bevelSegments:1,steps:1,curveSegments:1});g.translate(x,y,z-d/2+r);b.geo(g,opt);g.dispose();
}
function arc(b,center,radius,width,opt,{start=0,end=TAU,segments=72,axis='z'}={}){
 const point=a=>axis==='y'?[center[0]+Math.cos(a)*radius,center[1],center[2]+Math.sin(a)*radius]:[center[0]+Math.cos(a)*radius,center[1]+Math.sin(a)*radius,center[2]];
 for(let i=0;i<segments;i++)b.tube(point(start+(end-start)*i/segments),point(start+(end-start)*(i+1)/segments),width,width,6,opt);
}
function chippedRock(b,x,y,z,r,seed,col){
 const g=new THREE.IcosahedronGeometry(r,1),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const xx=p.getX(i),yy=p.getY(i),zz=p.getZ(i),f=.8+.22*Math.sin(xx*4.3+yy*3.2+zz*6.7+seed);p.setXYZ(i,x+xx*f,y+yy*f*.74,z+zz*f);}
 g.computeVertexNormals();b.geo(g,stone(col));g.dispose();
}
function mesh(kit,b,material,name){const o=b.build(material);o.name=name;kit.root.add(o);return o;}
function membraneMaterial(tint,mode=0){
 return registerMat(new THREE.ShaderMaterial({uniforms:{...KU,uTint:{value:new THREE.Color(tint)},uMembraneMode:{value:mode}},transparent:true,depthWrite:false,side:THREE.DoubleSide,extensions:{derivatives:true},
 vertexShader:'attribute vec3 aCol;varying vec3 vW,vN,vCol;varying vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vN=normalize(mat3(modelMatrix)*normal);vCol=aCol;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}',
 fragmentShader:`precision highp float;varying vec3 vW,vN,vCol;varying vec2 vUv;uniform vec3 uTint;uniform float uMembraneMode;${KIT_GLSL}
 void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);float fres=pow(max(0.,1.-abs(dot(N,V))),3.);
 float edge=1.-smoothstep(.002,.018,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
 float scan=pow(max(0.,1.-abs(fract(vW.y*.028-uTime*.022)-.5)*34.),2.);
 vec2 grid=abs(fract(vW.xy*.30)-.5);float hair=1.-smoothstep(.479,.49,max(grid.x,grid.y));
 vec3 col=mix(uTint,kitSky(reflect(-V,N)),.46)+vCol*(.04+fres*.18)+edge*uTint*.22;
 col+=vec3(.15,.33,.29)*scan*(1.-uMembraneMode*.6);col+=vec3(.04,.08,.07)*(1.-hair)*.35;
 float a=.16+fres*.26+edge*.24+scan*.06;gl_FragColor=vec4(kitFog(col,vW),a);}`
 }));
}

export function buildVolcanicDepth(kit){
 const low=kit.qname==='low',b=kit.batch('v8-volcanic-strata',{det:texStoneSlab(),detN:1.0,detA:.72});
 const hot=new Batch(),warm={col:0xf4b079,rough:.8,uv:[0,0,1,1]};
 // A hollow caldera has its own angular strata and an inner crater. The upper
 // silhouette reads as geology, behind the smaller ruined furnace.
 const mountain=(cx,cz,base,h,seed)=>{
  const point=(u,v)=>{const a=u*TAU,r=base*(.17+.83*v),ridge=.86+.10*Math.sin(a*7+seed)+.045*Math.sin(a*19+seed*.7);return[cx+Math.cos(a)*r*ridge,h*Math.pow(1-v,1.55)*(1+.045*Math.sin(a*11+seed))-.4+Math.sin(a*15+v*24+seed)*v*(1-v)*5,cz+Math.sin(a)*r*ridge];};
  const g=surface(low?64:96,low?10:16,point),p=g.attributes.position;
  b.geo(g,{rough:1,colFn:i=>{const y=p.getY(i),a=Math.atan2(p.getZ(i)-cz,p.getX(i)-cx),f=.70+.16*Math.sin(a*13+seed)+.08*Math.sin(y*.83+a*4);return[.18*f,.16*f,.19*f];}});g.dispose();
  const inside=surface(64,6,(u,v)=>{const a=u*TAU,r=base*(.17-.09*v),rim=h*(1+.045*Math.sin(a*11+seed))-.4;return[cx+Math.cos(a)*r*(.86+.1*Math.sin(a*7+seed)+.045*Math.sin(a*19+seed*.7)),rim-v*h*.21,cz+Math.sin(a)*r*(.86+.1*Math.sin(a*7+seed)+.045*Math.sin(a*19+seed*.7))];},true);b.geo(inside,{col:0x321f27,rough:.9});inside.dispose();
  // Several uneven flows descend the near face; flowing light stays well
  // outside the playable rim and cannot resemble the red combat warnings.
  for(let k=0;k<5;k++){
   const a=Math.PI*1.03+k*.17+seed*.07;
   for(let j=0;j<24;j++){
    const v0=j/27,v1=(j+1)/27,ang=v=>a+.045*Math.sin(v*11+k*.8),w=v=>(.008+.006*Math.sin(v*13+k))*(1-v*.56);
    const p=(v,side)=>{const q=point((ang(v)+side*w(v))/TAU,v);q[1]+=.19;return q;};
    hot.quad(p(v0,-1),p(v0,1),p(v1,1),p(v1,-1),warm);
   }
  }
  arc(hot,[cx,h*.80,cz],base*.072,.65,{col:0xf6a55d,rough:.8},{axis:'y',segments:60});
 };
 mountain(-35,134,103,77,2.4);mountain(100,199,119,91,5.9);mountain(-146,204,123,73,8.7);
 // A cooled lava shelf surrounds the arena. Positive relief, rough broken
 // edges and broad dark plates interrupt the former infinitely flat floor.
 const ground=surface(128,18,(u,v)=>{const a=u*TAU,r=18.65+v*89,y=-.06-v*.46+Math.pow(v,.62)*(.46*Math.sin(a*9+v*7)+.32*Math.sin(a*23-v*18));return[Math.cos(a)*r,y,Math.sin(a)*r];});b.geo(ground,{col:0x2c252c,rough:1});ground.dispose();
 for(let k=0;k<(low?5:9);k++){
  const a=k*TAU/(low?5:9)+.15;
  for(let j=0;j<28;j++){
   const p=(t,side)=>{const r=20.9+t*66,q=a+Math.sin(t*7+k*.8)*.035,w=.45+Math.pow(t,.7)*1.45;return[Math.cos(q)*r-Math.sin(q)*w*side,.10+t*.045,Math.sin(q)*r+Math.cos(q)*w*side];};
   hot.quad(p(j/28,-1),p(j/28,1),p((j+1)/28,1),p((j+1)/28,-1),warm);
  }
 }
 for(const side of[-1,1])for(let j=0;j<(low?8:15);j++){
  const z=-25+j*5.8,x=side*(22.4+hash(j+61)*10),r=1.25+hash(j+9)*2.6;
  chippedRock(b,x,r*.21,z,r,j+side*4,j%3?0x342c33:0x51404a);
  // Hexagonal basalt ribs are tilted and broken; even close silhouettes have
  // a material thickness and a readable top face.
  b.at(x,0,z,hash(j)*TAU,1,side*.12,.08);
  for(let k=0;k<4;k++){const h=1.1+hash(j*17+k)*3.2,xx=(k-1.5)*.59;b.cyl(xx,-.15,0,.39,.31,h,6,{col:k%2?0x29242d:0x48343d,rough:.98,caps:2});b.box(xx,h-.22,0,.19,.055,.31,{col:0xb05c38,emis:.22,rough:1});}b.pop();
 }
 const lava=registerMat(new THREE.ShaderMaterial({uniforms:{...KU},side:THREE.DoubleSide,
 vertexShader:'varying vec3 vW;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
 fragmentShader:`precision highp float;varying vec3 vW;${KIT_GLSL}
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){vec2 q=vW.xz*.8+vec2(0,uTime*.11)+vW.y*.015;float crust=n(q)+n(q*2.8)*.37;float glow=1.-smoothstep(.33,.78,crust);vec3 c=mix(vec3(.16,.036,.018),vec3(.91,.37,.075),glow);c+=vec3(.20,.19,.07)*pow(glow,4.);gl_FragColor=vec4(kitFog(c,vW),1.);}`
 }));mesh(kit,hot,lava,'volcanic-moving-lava');
 const dust=new Batch();for(let i=0;i<(low?90:240);i++){const a=hash(i*3)*TAU,r=26+hash(i*3+1)*90,y=3+hash(i*3+2)*58,s=.03+hash(i+100)*.12,x=Math.sin(a)*r,z=Math.cos(a)*r;dust.quad([x-s,y-s,z],[x+s,y-s,z],[x+s,y+s,z],[x-s,y+s,z],{col:i%5?0x8b7a73:0xeec5a0,uv:[0,0,1,1],sway:.8,both:true});}
 const ashMat=registerMat(new THREE.ShaderMaterial({uniforms:{...KU},transparent:true,depthWrite:false,side:THREE.DoubleSide,
 vertexShader:'attribute vec3 aCol;varying vec3 vW,vCol;varying vec2 vUv;uniform float uTime;void main(){vec3 p=position;p.x+=sin(position.y*.4+uTime*.31)*.7;p.y+=sin(position.x*.2+uTime*.4)*.8;vW=p;vUv=uv;vCol=aCol;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
 fragmentShader:`precision highp float;varying vec3 vW,vCol;varying vec2 vUv;${KIT_GLSL}void main(){float a=(1.-smoothstep(.22,.5,length(vUv-.5)))*.5;if(a<.02)discard;gl_FragColor=vec4(kitFog(vCol,vW),a);}`
 }));mesh(kit,dust,ashMat,'volcanic-ash-depth');
 kit.light(-22,8,41,0xe79757,175,61,{key:2});
}

export function buildDigitalDepth(kit){
 const low=kit.qname==='low',b=kit.batch('v8-city-ceramic',{det:texConcrete(),detN:.23,detA:.25}),m=kit.batch('v8-city-nickel',{det:texSteel(),detN:.16,detA:.18}),g=new Batch();
 const dark={col:0x22343d,rough:.36,metal:.24},pale={col:0xaeb9b2,rough:.42},trim=metal(0x708c8e),lit={col:0xa9e0d2,rough:.24,emis:.78};
 // Tall, partially dematerialised data piers are precise architecture. The
 // negative spaces, smoked cores and pearl edges keep glass from washing out.
 // Set two staggered pairs behind the gallery; leave the diagonal views
 // past the corners clear of the tall data piers.
 for(const side of[-1,1])for(let j=1;j<3;j++){
  const x=side*(21+j*10),z=37+j*28,h=27+j*12,w=5+j*1.6;
  bevel(b,x,h*.5,z,w,h,6,.18,dark);
  for(const dx of[-w/2-.32,w/2+.32]){m.box(x+dx,h*.5,z-3.3,.13,h+1,.19,trim);m.box(x+dx,h*.5,z-3.43,.034,h-1,.08,lit);}
  for(let y=2;y<h;y+=4.8){bevel(b,x,y,z-3.15,w+.9,.32,1.0,.07,pale);m.box(x,y+.25,z-3.69,w+.35,.035,.07,lit);}
  for(let k=0;k<5;k++){
   const zz=z-4.0-k*.62,yy=4.2+k*4.7,xx=x+side*k*.36;
   g.quad([xx-w*.61,yy,zz],[xx+w*.61,yy,zz],[xx+w*.61,yy+6.8,zz],[xx-w*.61,yy+6.8,zz],{col:0x9bd8cc,uv:[0,0,1,1]});
   m.tube([xx-w*.61,yy,zz],[xx-w*.61,yy+6.8,zz],.035,.035,5,trim);
   m.box(xx,yy+6.8,zz,w*1.22,.055,.11,lit);
  }
  // Small ordered fragments appear only above the walkable street layer.
  for(let k=0;k<(low?5:13);k++){
   const xx=x+(hash(k+j*17)-.5)*w*2.1,yy=h+2+hash(k+74)*12,zz=z+(hash(k+141)-.5)*5;
   bevel(m,xx,yy,zz,.35+hash(k+200)*1.3,.14,.4,.03,k%4?trim:lit);
  }
 }
 // The civic crown now has floating clear cross-sections and an offset
 // ascending spine. Their rhythm is intentionally unlike a neon sign wall.
 for(let j=0;j<7;j++){
  const y=15.6+j*4.3,z=64+j*1.2,w=12.0-j*.65,x=Math.sin(j*.8)*3.5;
  g.quad([x-w,y,z],[x+w,y,z],[x+w,y+2.8,z+2.1],[x-w,y+2.8,z+2.1],{col:j%2?0xb8d3d3:0x87bcb7,uv:[0,0,1,1]});
  m.tube([x-w,y,z],[x+w,y,z],.055,.055,6,lit);
  for(const dx of[-w,w])m.tube([x+dx,y,z],[x+dx,y+2.8,z+2.1],.055,.055,6,trim);
 }
 for(const side of[-1,1])for(const z of[-10,9,23]){
  const x=side*19.8;bevel(b,x,.36,z,1.1,.72,2.5,.12,dark);bevel(m,x,1.12,z,.6,1.0,.30,.06,trim);
  g.quad([x-.3,1.5,z-.17],[x+.3,1.5,z-.17],[x+.3,3.7,z-.17],[x-.3,3.7,z-.17],{col:0xc4e1ce,uv:[0,0,1,1]});
  m.box(x,1.45,z-.22,.62,.045,.12,lit);m.box(x,3.73,z-.22,.62,.045,.12,lit);
  // Recessed service channels contain fine fasteners instead of blank slabs.
  for(let k=0;k<9;k++)m.cyl(x+side*.62,.13,z-1+k*.26,.035,.035,.055,6,metal(0x849b9c));
 }
 mesh(kit,g,membraneMaterial(0x74a7ac),'city-digital-strata');
 const L=kit.light(0,19,59,0xa0d9cc,125,68,{key:2});kit.updaters.push((dt,t)=>{L.on=.92+.05*Math.sin(t*.7)+(kit.duelPhase||0)*.10;});
}

export function buildCastleDepth(kit){
 const low=kit.qname==='low',b=kit.batch('v8-castle-vaults',{det:texStoneSlab(),detN:.84,detA:.54}),f=kit.batch('v8-castle-relief',{det:texConcrete(),detN:.4,detA:.37}),m=kit.batch('v8-castle-iron',{det:texSteel(),detN:.3,detA:.36});
 const pale={col:0xbdbcb1,rough:.72},shade={col:0x64746f,rough:.88},cut={col:0x8e9890,rough:.83},iron=metal(0x39464e);
 // A second row of vaulted bays extends behind the broken facade. Deep
 // shelves, exposed ribs and real voids add volume rather than another plane.
 for(const side of[-1,1])for(let j=0;j<4;j++){
  const x=side*(33+j*.55),z=-15+j*19,h=16+(j%2)*2;
  b.at(x,0,z,Math.PI/2);
  for(const dx of[-7.2,7.2]){
   b.lathe(dx,0,0,[[.82,0],[.82,.3],[.60,.48],[.58,h-.8],[.82,h-.4],[.91,h-.15]],12,shade);
   for(let q=-1;q<=1;q++)f.tube([x-side*.8+q*.16,1.0,z+dx],[x-side*.8+q*.16,h-.4,z+dx],.07,.06,5,pale);
  }
  const peak=h+6.5,steps=22;
  for(let k=0;k<steps;k++){
   if(side>0&&j===1&&k>7&&k<14)continue;
   const at=t=>[(t*2-1)*7.2,h+6.5*Math.pow(Math.max(0,1-Math.abs(t*2-1)),.67),0];
   b.tube(at(k/steps),at((k+1)/steps),.49,.49,6,pale);
  }
  if(j%2===0){bevel(b,0,peak+.23,0,1.3,.62,1.45,.10,pale);bevel(b,0,peak+.70,0,.82,.38,.94,.065,cut);}
  b.pop();
  // Diagonal flying buttresses connect the lower palace to each vault.
  b.tube([side*28.1,5.3,z],[x,h-.1,z],.48,.33,6,cut);
  f.tube([side*27.7,5.5,z-.34],[x-side*.32,h+.15,z-.34],.08,.08,6,pale);
 }
 // Behind the rose: a shadowed inner throne gallery and an incomplete roof
 // whose seams are lit in plum. The moon remains visible through its break.
 for(const side of[-1,1]){
  bevel(b,side*9.8,11.0,62,3.4,22,5.2,.2,shade);
  for(const z of[55,62,69]){
   b.tube([side*9.8,18,z],[side*3.2,25,z],.37,.29,7,pale);
   m.tube([side*9.5,18.1,z-.3],[side*3.0,25.1,z-.3],.035,.035,5,{col:0x9f799c,rough:.4,emis:.20});
  }
  for(let row=0;row<7;row++)for(let k=0;k<4;k++){
   if(side>0&&row>4&&k<2)continue;const x=side*(10.8+row*.76),y=23.2-row*.58,z=52+k*4.1;
   b.at(x,y,z,0,1,0,-side*.63);bevel(b,0,0,0,1.1,.18,3.9,.04,{col:row%2?0x38434d:0x46525a,rough:.62});b.pop();
  }
 }
 // Foreground fragments have recognizable carving and fracture, rather than
 // unlabelled rubble cubes: fluted column drums, a broken lancet head and corbels.
 for(const side of[-1,1])for(let j=0;j<3;j++){
  const x=side*(20.6+j*.8),z=-16+j*17;
  b.at(x,.9,z,.35*side,1,.84,side*.19);b.lathe(0,0,0,[[.94,0],[1.04,.18],[.86,.40],[.71,2.6],[.65,3.4]],12,cut);b.pop();
  for(let k=0;k<8;k++){const a=k*TAU/8;f.tube([x+Math.cos(a)*.73,.72,z+Math.sin(a)*.73],[x+Math.cos(a)*.56,2.4,z+Math.sin(a)*.56+2.1],.065,.055,5,pale);}
  for(let k=0;k<(low?5:12);k++)chippedRock(b,x+(hash(k+j*31)-.5)*3.8,.23,z+(hash(k+j*21+9)-.5)*5.9,.16+hash(k+4)*.52,k+j,0x929b92);
  b.at(x+side*1.4,.43,z+2.0,0,1,1.19,.3);{const P=[[-1.3,-.4],[-1.3,.7],[-1.05,1.6],[-.58,2.35],[0,2.8],[.42,2.45]];for(let k=0;k<P.length-1;k++)b.tube([P[k][0],P[k][1],0],[P[k+1][0],P[k+1][1],0],.14,.14,6,pale);b.tube([-.4,-.3,0],[-.4,1.9,0],.06,.06,5,pale);b.tube([-1.25,1.0,0],[-.4,1.0,0],.05,.05,5,pale);}b.pop();
 }
 // Tattered velvet standards are cloth with edge stitching and layered
 // folds. They are well outside the circular fighting space.
 const cloth=kit.batch('v8-castle-velvet',{doubleSide:true,detN:.15,detA:.2});
 for(const side of[-1,1])for(const z of[3,29,49]){
  const x=side*29.4,y=13.7;m.tube([x-side*1.4,y+.6,z],[x+side*1.4,y+.6,z],.07,.07,6,iron);
  for(let j=0;j<16;j++)for(let i=0;i<8;i++){
   const p=(u,v)=>[x+(u-.5)*2.3,y-v*(5.2+.45*Math.sin(u*17+side)),z+Math.sin(u*TAU*1.7+v*2)*(.16+.18*v)];
   cloth.quad(p(i/8,j/16),p((i+1)/8,j/16),p((i+1)/8,(j+1)/16),p(i/8,(j+1)/16),{col:i===0||i===7?0x8b7c64:0x33283b,rough:.93,sway:[j/16*.13,j/16*.13,(j+1)/16*.13,(j+1)/16*.13],both:true});
  }
  m.box(x,y-1.3,z-.23,.045,1.4,.05,{col:0xbca887,metal:.6,rough:.4});
 }
 const glints=kit.batch('v8-castle-glass-shards',{doubleSide:true,detA:.15,detN:.15});
 for(let i=0;i<(low?26:65);i++){
  const side=i%2?1:-1,x=side*(19.4+hash(i+30)*6.5),z=15+hash(i+17)*29,y=.05,s=.11+hash(i)*.21;
  glints.quad([x-s,y,z],[x,y+.035,z-s],[x+s,y,z],[x+.07,y,z+s],{col:i%3?0x859ead:0xb392b3,rough:.14,metal:.64,emis:.055,both:true});
 }
 kit.light(-10,19,62,0xb6acd8,90,47,{key:2});
}

export function buildAstralDepth(kit){
 const low=kit.qname==='low',b=kit.batch('v8-astral-underworld',{det:texStoneSlab(),detN:.3,detA:.26}),g=kit.batch('v8-astral-script',{det:texSteel(),detN:.1,detA:.12});
 const ivory={col:0xbcc1d6,rough:.40},dark={col:0x393b62,rough:.65},gold={col:0xbfae8a,metal:.78,rough:.22},lit={col:0xc6caed,emis:.68,metal:.28,rough:.23};
 // Inverted strata beneath the island provide real depth to the void.
 for(let j=0;j<5;j++){
  const r=23.0+j*8.6,y=-8.0-j*9.1;
  b.at(0,y,3+j*3.8,j*.38,1,j*.045,.04*j);
  arc(b,[0,0,0],r,.48,j%2?ivory:dark,{axis:'y',start:j*.41,end:TAU-.52+j*.41,segments:7});
  arc(b,[0,.42,0],r,.12,gold,{axis:'y',start:j*.41,end:TAU-.52+j*.41,segments:7});
  for(let k=0;k<12;k++){const a=k*TAU/12;bevel(b,Math.cos(a)*r,-.47,Math.sin(a)*r,1.1,.7,1.1,.1,dark);}b.pop();
 }
 // Pearl-like veils reveal the shape of the otherwise empty depth. Their
 // broad transparent edge is behind every monument, with no floor projection.
 const veils=new Batch();
 for(let j=0;j<3;j++)for(let k=0;k<120;k++){
  const point=(t,v)=>{const a=-.35+t*TAU*.84,r=62+j*12+v*(4.8+j*1.3);return[Math.cos(a)*r*(1.12+j*.17)-14+j*11,38+Math.sin(a)*r*.64,174+j*24+Math.sin(a*2+j)*9];};
  veils.quad(point(k/120,0),point((k+1)/120,0),point((k+1)/120,1),point(k/120,1),{col:0xaaa5c6,uvm:[[k/120,0],[(k+1)/120,0],[(k+1)/120,1],[k/120,1]]});
 }
 const veilMat=registerMat(new THREE.ShaderMaterial({uniforms:{...KU},transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:'varying vec3 vW;varying vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`precision highp float;varying vec3 vW;varying vec2 vUv;${KIT_GLSL}
  void main(){float fold=pow(max(0.,sin(vUv.y*3.14159265)),2.);float dust=.55+.45*sin(vUv.x*37.+sin(vUv.x*109.)*.6+uTime*.025);vec3 c=mix(vec3(.42,.43,.70),vec3(.81,.74,.59),.5+.5*sin(vUv.x*11.+uTime*.018));float a=fold*(.10+.13*dust);gl_FragColor=vec4(kitFog(c,vW),a);}`
 }));mesh(kit,veils,veilMat,'astral-luminous-veils');
 const worldLayers=[];
 for(let j=0;j<3;j++){
  const group=new THREE.Group();group.name='astral-space-layer-'+j;group.position.set((j-1)*46,31+j*10,86+j*12);kit.root.add(group);
  const r=19+j*5,layer=new Batch(),hollows=new Batch();
  // a broken triangle of the world: beams of ivory and gold along three straight edges, membranes inside them
  const corner=k=>{const a=Math.PI/2+k*TAU/3+j*.4;return [Math.cos(a)*r,Math.sin(a)*r];};
  for(let e=0;e<3;e++){const A=corner(e),B=corner(e+1),P=t=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t],ang=Math.atan2(B[1]-A[1],B[0]-A[0]);
   for(let k=0;k<7;k++){
    if((k+e*2+j*3)%8===5)continue;const p0=P(k/7),p1=P((k+.8)/7),pm=P((k+.4)/7);
    layer.tube([p0[0],p0[1],0],[p1[0],p1[1],0],.44,.44,4,ivory);layer.tube([p0[0]*.965,p0[1]*.965,-.48],[p1[0]*.965,p1[1]*.965,-.48],.065,.065,4,gold);
    layer.at(pm[0],pm[1],0,0,1,0,ang);bevel(layer,0,0,0,.7,2.4,1.1,.14,dark);layer.pop();
    const q=.82;hollows.quad([p0[0],p0[1],.13],[p1[0],p1[1],.13],[p1[0]*q,p1[1]*q,.13],[p0[0]*q,p0[1]*q,.13],{col:0xa3a7d8,uv:[0,0,1,1]});
   }}
  for(let k=0;k<3;k++){const c=corner(k),s=1.3,lit3=[[c[0]*.84,c[1]*.84+s],[c[0]*.84+s*.87,c[1]*.84-s*.5],[c[0]*.84-s*.87,c[1]*.84-s*.5]];for(let i=0;i<3;i++)layer.tube([...lit3[i],0],[...lit3[(i+1)%3],0],.032,.032,4,lit);}
  const m=layer.build(stdMaterial({det:texSteel(),detN:.14,detA:.16}));m.name='astral-broken-world-triangle';group.add(m);
  const glass=hollows.build(membraneMaterial(0x8982b6,1));glass.name='astral-world-membrane';group.add(glass);
  worldLayers.push({group,baseX:group.position.x,baseY:group.position.y,phase:j*.68});
 }
 // Star meridians are sparse, extremely thin and confined to the distant sky.
 // Their convergence is a background accompaniment, never a damage marker.
 const meridianGroup=new THREE.Group();meridianGroup.name='astral-meridian-background';meridianGroup.position.set(0,37,106);kit.root.add(meridianGroup);
 const meridians=new Batch();
 for(let j=0;j<9;j++){
  if(j%2===0)meridians.tube([(j-4)*11,-6,0],[(j-4)*14,30,0],.06,.06,4,lit);   // (a few straight seams far behind; the hall's great figure is the balance)
 }
 const meridianMesh=meridians.build(stdMaterial({detN:0,detA:0}));meridianMesh.name='astral-aligned-meridians';meridianGroup.add(meridianMesh);
 const stars=new Batch();for(let i=0;i<(low?120:360);i++){
  const a=hash(i*3+40)*TAU,r=95+hash(i*3+41)*170,x=Math.cos(a)*r,z=Math.sin(a)*r,y=18+hash(i*3+42)*105,s=.035+Math.pow(hash(i+500),6)*.45;
  stars.quad([x-s,y,z],[x,y+s,z],[x+s,y,z],[x,y-s,z],{col:i%5?0xa7afc8:0xddceb3,emis:.56,both:true});
  if(i%17===0){g.tube([x-1.2,y,z],[x+1.2,y,z],.017,.017,5,lit);g.tube([x,y-1.2,z],[x,y+1.2,z],.017,.017,5,lit);}
 }
 mesh(kit,stars,stdMaterial({doubleSide:true,detA:0,detN:0}),'astral-distant-stars');
 let time=0,aligned=0,wing=0;
 kit.updaters.push((dt)=>{
  const law=kit.duelLaw,freeze=law?.kind==='fold',w=law?.kind==='wings'?law.charge:0,target=law?.kind==='meridian'?law.charge:0,k=1-Math.exp(-Math.min(.1,Math.max(0,dt))*5);
  if(!freeze)time+=Math.min(.1,Math.max(0,dt));aligned+=(target-aligned)*k;wing+=(w-wing)*k;
  for(let j=0;j<worldLayers.length;j++){
   const {group,baseX,baseY,phase}=worldLayers[j];
   group.rotation.set(.27*Math.sin(time*.045+phase)*(1-aligned),(.30+j*.14)*(1-aligned),(.18*Math.sin(time*.055+phase)+phase)*(1-aligned));
   group.position.set(baseX*(1+wing*.075),baseY+Math.sin(time*.17+phase)*.45+wing*(j-1)*1.6,86+j*12);
   group.scale.setScalar(1+wing*.025);
  }
  meridianGroup.rotation.z=.18*Math.sin(time*.04)*(1-aligned);
  meridianGroup.scale.set(1+wing*.035,1-wing*.035,1);
 });
 kit.duelWorldLayers=worldLayers;
}
