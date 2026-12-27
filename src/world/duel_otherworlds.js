// Bespoke duel locations: the fallen furnace and a realm outside ordinary space.
// The playable disc stays level and visually quiet. Monumental geometry begins
// beyond the boundary, so scenery never hides a tell or obstructs the camera.
import { GU } from '../char/toon.js';
import { registerMat } from './realkit.js';
import { enrichPurgatory, enrichAstral } from './duel_landmarks.js';
import { texStoneSlab, texSteel } from './realtex.js';
import { buildVolcanicDepth, buildAstralDepth } from './duel_depth.js';
import { sword } from './duel_combat_landmarks.js';
const TAU=Math.PI*2;
function arc(b,c,r,a0,a1,width,col,segments=36,vertical=false){
 for(let i=0;i<segments;i++){const a=a0+(a1-a0)*i/segments,n=a0+(a1-a0)*(i+1)/segments;
  const point=t=>vertical?[c[0]+Math.cos(t)*r,c[1]+Math.sin(t)*r,c[2]]:[c[0]+Math.cos(t)*r,c[1],c[2]+Math.sin(t)*r];
  b.tube(point(a),point(n),width,width,6,{col,metal:.7,rough:.28});
 }
}
function ruinColumn(b,x,z,height,scale=1,lean=0){
 b.at(x,0,z,0,scale,lean*.6,lean);
 b.box(0,.32,0,2,.64,2,{col:0x3b3537,rough:.93});b.box(0,.75,0,1.65,.22,1.65,{col:0x595052,rough:.9});
 b.cyl(0,.85,0,.64,.51,height,10,{col:0x29282c,rough:.96});
 for(let i=0;i<6;i++){const a=i*TAU/6;b.tube([Math.sin(a)*.49,1,Math.cos(a)*.49],[Math.sin(a)*.41,height+.9,Math.cos(a)*.41],.06,.04,5,{col:0x524549});}
 b.box(0,height+1,0,1.65,.35,1.6,{col:0x4c4247,rough:.9});b.pop();
}
function fire(kit,x,z,w,h,seed){
 const phase={value:0};
 const material=registerMat(new THREE.ShaderMaterial({uniforms:{uTime:GU.uTime,uSeed:{value:seed},uPhase:phase},transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`precision highp float;varying vec2 vUv;uniform float uTime,uSeed,uPhase;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){vec2 p=vUv;float t=uTime*(.6+.08*uPhase)+uSeed;float n=noise(vec2(p.x*4.5+uSeed,p.y*6.-t*3.));n+=noise(vec2(p.x*9.,p.y*12.-t*5.))*.35;
    float width=(1.-p.y)*.46+.035;float tongue=width-abs(p.x-.5+sin(p.y*8.-t*2.)*.065)-(n-.6)*.19;
    float a=smoothstep(-.035,.06,tongue)*smoothstep(1.,.55,p.y)*smoothstep(0.,.08,p.y)*.76;
    vec3 col=mix(vec3(.65,.045,.012),vec3(1.,.40,.06),smoothstep(0.,.20,tongue));col=mix(col,vec3(1.,.82,.35),smoothstep(.22,.40,tongue)*(1.-p.y));
    if(a<.012)discard;gl_FragColor=vec4(col,a);}`
 }));
 const group=new THREE.Group();group.position.set(x,h*.5,z);
 const geo=new THREE.PlaneGeometry(w,h);
 for(const a of [0,Math.PI/2]){const m=new THREE.Mesh(geo,material);m.rotation.y=a+seed*.15;group.add(m);}
 kit.root.add(group);kit.updaters.push(()=>{phase.value=kit.duelPhase||0;});
 kit.light(x,2,z,0xff8545,70,22,{key:1});kit.glow([x,1.2,z],0xff8a48,4,.22);
}
export function buildPurgatory(kit,owned){
 const b=kit.batch('purgatory-stone',{det:texStoneSlab(),detN:1.0,detA:.72}), metal=kit.batch('purgatory-charred-metal',{det:texSteel(),detN:.55,detA:.75});
 // Uneven silhouettes, broken supports and arch fragments frame the wide avenue.
 for(const side of [-1,1])for(let j=0;j<7;j++){
  const z=-34+j*11,x=side*(24+kit.rnd(0,4)),h=kit.rnd(6,20);
  ruinColumn(b,x,z,h,kit.rnd(.8,1.3),kit.rnd(-.16,.16));
  if(j%2===0){b.box(x+side*4,h*.35,z,kit.rnd(4,7),h*.7,3,{col:0x302b30,rough:.96});fire(kit,x-side*1.5,z+1.8,kit.rnd(3.2,5),kit.rnd(6,11),j+side*4);}
 }
 for(const x of [-12,12])ruinColumn(b,x,39,x<0?23:15,1.5,x<0?.04:-.12);
 // (no semicircular vault over the avenue: the gate's own arch is pointed.) Two giant swords stand planted beyond the
 // portal, leaning apart: the graves of this place are swords.
 metal.at(-21.5,0,47,.35,1,.05,.2);sword(metal,13.5,{width:1.7,depth:.32,guard:3.0,grip:2.6,bury:1.2});metal.pop();
 metal.at(23,0,49.5,-.5,1,-.04,-.26);sword(metal,10.5,{width:1.5,depth:.3,broken:.82,bury:1.0});metal.pop();
 // The portal's missing right vault reveals a low, hot horizon.
 b.box(-16,12,43,6,24,4,{col:0x29262c,rough:.96});b.box(18,6,45,9,12,5,{col:0x332b31,rough:.92});
 for(let i=0;i<125;i++){
  const a=kit.rnd(TAU),r=kit.rnd(19.7,43),x=Math.sin(a)*r,z=Math.cos(a)*r,s=kit.rnd(.35,2.4);
  b.at(x,kit.rnd(-.08,.12),z,kit.rnd(TAU),1,kit.rnd(-.5,.5),kit.rnd(-.5,.5));b.box(0,s*.36,0,s*1.5,s*.72,s,{col:kit.pick([0x24242a,0x3c353a,0x53464a,0x302f35]),rough:.95});b.pop();
  if(i%13===0)metal.tube([x,.1,z],[x+kit.rnd(-4,4),kit.rnd(1,4),z+kit.rnd(-3,3)],.10,.06,6,{col:0x14171b,metal:.72});
 }
 for(const [x,z,s]of [[-7,49,12],[15,56,17],[-34,-2,9],[35,9,12]])fire(kit,x,z,s,s*1.5,x+z);
 // Far ridges provide depth beyond the ruined silhouette.
 for(let i=0;i<30;i++){
  // Broken vertical masses, with irregular roof fractures and offset shoulders.
  // Keep the same four seeded random draws so the later ash field is unchanged.
  const r=kit.rnd(70,105),h=kit.rnd(14,39),w=kit.rnd(6,12),seed=kit.rnd(.2,2);
  const a=i*TAU/30+(seed-.9)*.045,x=Math.sin(a)*r,z=Math.cos(a)*r;
  const noise=k=>{const v=Math.sin(i*17.73+seed*39.16+k*79.8)*43758.4;return v-Math.floor(v);};
  const footprint=[[-.55,-.37],[.17,-.49],[.57,-.25],[.48,.38],[-.11,.48],[-.58,.17]];
  const roof=footprint.map((p,k)=>[p[0]*w,h*(.65+noise(k)*.29),p[1]*w]);
  const center=[0,roof.reduce((sum,p)=>sum+p[1],0)/roof.length-.7,0],top=[];
  b.at(x,-4,z,a+seed*.19,1,(noise(8)-.5)*.06,(noise(9)-.5)*.11);
  for(let k=0;k<roof.length;k++){
   const q=roof[k],n=roof[(k+1)%roof.length];
   b.quad([q[0],0,q[2]],q,n,[n[0],0,n[2]],{col:k%2?0x25232c:0x2e2932,rough:1});
   top.push(...center,...n,...q);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(top,3));geometry.computeVertexNormals();
  b.geo(geometry,{col:0x393039,rough:1});geometry.dispose();
  // Broad attached remnants and one chipped tower tooth break the skyline.
  b.box(w*.43,h*.21,-w*.13,w*.57,h*.42,w*.49,{col:0x29252f,rough:1});
  b.box(-w*.39,h*.29,w*.1,w*.40,h*.58,w*.46,{col:0x302a33,rough:1});
  if(i%3!==0){b.box(w*(noise(10)-.5)*.7,h*.78,-w*.12,w*.19,h*.31,w*.27,{col:0x211f28,rough:1});}
  if(i%4===0){b.box(-w*.22,h*.38,w*.30,w*.72,.42,w*.16,{col:0x4a3b42,rough:.94});}
  b.pop();
 }
 const ash=kit.batch('purgatory-ash',{doubleSide:true,detA:0,detN:0});
 for(let i=0;i<130;i++){const a=kit.rnd(TAU),r=kit.rnd(21,65),x=Math.sin(a)*r,z=Math.cos(a)*r,y=kit.rnd(3,24),s=kit.rnd(.018,.055);ash.quad([x-s,y-s,z],[x+s,y-s,z],[x+s,y+s,z],[x-s,y+s,z],{col:i%3?0xad8a72:0xeac09a,emis:.18,sway:.35,both:true});}
 kit.light(-8,11,-9,0xffa16b,80,32,{key:2});kit.light(7,16,18,0x9c9bbf,90,38,{key:2});
 enrichPurgatory(kit);
 buildVolcanicDepth(kit);
}
export function buildTranscendentWorld(kit,owned){
 const stone=kit.batch('astral-ivory',{det:texStoneSlab(),detN:.23,detA:.28}),gold=kit.batch('astral-gold',{det:texSteel(),detN:.18,detA:.18});
 stone.cyl(0,-1.25,0,17.25,17.25,1.2,128,{col:0xa7a5b6,rough:.58});
 for(const r of [17.25,17.6])arc(gold,[0,-.03,0],r,0,TAU,.055,0xc5ae79,128);
 // Separated stair fragments continue into the void beyond the arena.
 for(let i=0;i<16;i++){const z=23+i*2.7,y=-.1+i*.38,w=11-i*.30;stone.box(Math.sin(i*.6)*.8,y,z,w,.28,1.65,{col:0xd3cfdb,rough:.5});gold.box(0,y+.16,z+.7,w-.8,.04,.055,{col:0xb7a36d,metal:.72});}
 for(let i=0;i<20;i++){
  const a=(i+.5)*TAU/20,r=24+(i%3)*3.6,x=Math.sin(a)*r,z=Math.cos(a)*r,h=9+(i%5)*2.1;
  stone.at(x,-.25+(i%3)*1.5,z,-a,1,Math.sin(i)*.06,Math.cos(i)*.08);
  gold.at(x,-.25+(i%3)*1.5,z,-a,1,Math.sin(i)*.06,Math.cos(i)*.08);
  stone.lathe(0,0,0,[[.83,0],[.83,.21],[.65,.34],[.68,.54],[.66,.77],[.46,h-.62],[.62,h-.43],[.76,h-.31],[.8,h-.16]],16,{col:0xcac7d6,rough:.48});stone.box(0,h+.12,0,1.8,.4,1.7,{col:0xe0d9d8,rough:.4});
  for(const yy of [.55,h-.25])gold.box(0,yy,0,1.2,.1,1.2,{col:0xc1a66f,metal:.8});gold.pop();stone.pop();
 }
 // (the great balance at the head of the stair is built in duel_landmarks.js: enrichAstral)
 // Inverted islands and distant white ruins make the horizon impossible.
 for(let i=0;i<22;i++){
  const a=i*2.399,r=45+(i%5)*10,x=Math.sin(a)*r,z=Math.cos(a)*r,y=7+(i%6)*4.3;
  const w=kit.rnd(3,6),shape=new THREE.Shape();shape.moveTo(-w,0);shape.lineTo(w*.83,0);shape.lineTo(w*.74,-2.7);shape.lineTo(w*.12,-8.8);shape.lineTo(-w*.47,-5.4);shape.lineTo(-w,-1.3);shape.closePath();
  const shard=new THREE.ExtrudeGeometry(shape,{depth:4.2,bevelEnabled:false,steps:1});shard.translate(x,y,z-2.1);stone.geo(shard,{col:0x676b85,rough:.79});shard.dispose();stone.box(x,y+.1,z,6,.5,5,{col:0xc5c2d5,rough:.55});
  if(i%2===0){stone.cyl(x,y+.3,z,.45,.28,kit.rnd(5,13),8,{col:0xc1bdd3,rough:.5});gold.box(x,y+1,z,1,.08,1,{col:0xc8b782,metal:.7});}
 }
 const specks=kit.batch('astral-specks',{doubleSide:true,detA:0,detN:0});
 for(let i=0;i<180;i++){const a=kit.rnd(TAU),r=kit.rnd(28,115),x=Math.sin(a)*r,z=Math.cos(a)*r,y=kit.rnd(6,70),s=kit.rnd(.025,.09);specks.quad([x-s,y,z],[x,y+s,z],[x+s,y,z],[x,y-s,z],{col:0xe4e1ed,emis:.4,both:true});}
 kit.light(0,18,10,0xf7e9c2,150,47,{key:3});kit.light(-14,6,-15,0xa5bde0,95,40,{key:2});
 enrichAstral(kit);
 buildAstralDepth(kit);
}
