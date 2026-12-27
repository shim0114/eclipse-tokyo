import {districtGLSL,emptyDistrict} from './district_probe.js';
import { buildDigitalDepth, buildCastleDepth } from './duel_depth.js';
// Two authored environments for the duel arena. The combat floor, sky, barrier
// and lighting mood belong to duel_arena.js; all solid scenery starts outside
// the 18 m clear zone. Geometry uses the same material/lighting kit as story.
import { KU, KIT_GLSL, registerMat } from './realkit.js';
import { texConcrete, texStoneSlab, texSteel, texGrime } from './realtex.js';
import { tree as storyTree } from './kit_props.js';
import { enrichGlassCity, enrichRuinedCastle } from './duel_landmarks.js';

const TAU = Math.PI * 2;
const stone = (col, rough = .73, emis = .025) => ({ col, rough, emis });
const metal = (col, rough = .32) => ({ col, rough, metal: .7 });

// A true pointed arch, made from two intersecting circles. A reveal and separate
// voussoirs give it depth even at a low grazing angle or in silhouette.
function archPath(half, spring, rise, steps = 13) {
  const center = (rise * rise - half * half) / (2 * half), radius = center + half;
  const p = [[-half, 0], [-half, spring]];
  // Broad transverse vaults (rise below the half span) cannot be two-centred;
  // they still end in a point: a cusp, y ~ (1-|x|/half)^0.72, never an ellipse.
  const point = (t, side) => rise < half
    ? [side * half * (1 - Math.pow(t, 1.35)), spring + rise * Math.pow(Math.pow(t, 1.35), .72)]
    : [side * (Math.sqrt(Math.max(0, radius * radius - rise * rise * t * t)) - center), spring + rise * t];
  for (let i = 1; i <= steps; i++) p.push(point(i / steps, -1));
  for (let i = steps - 1; i >= 0; i--) p.push(point(i / steps, 1));
  p.push([half, 0]); return p;
}

function arch(batch, half, spring, rise, width, depth, opts, missing = null) {
  const path = archPath(half, spring, rise);
  for (let i = 0; i < path.length - 1; i++) {
    if (missing && missing(i / (path.length - 1))) continue;
    const a = path[i], b = path[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1e-5) continue;
    const nx = -dy / len * width / 2, ny = dx / len * width / 2, gap = i > 0 && i < path.length - 2 ? .025 : 0;
    const ax = a[0] + dx / len * gap, ay = a[1] + dy / len * gap, bx = b[0] - dx / len * gap, by = b[1] - dy / len * gap;
    const p = [[ax + nx,ay + ny],[bx + nx,by + ny],[bx - nx,by - ny],[ax - nx,ay - ny]];
    batch.quad([p[0][0],p[0][1],depth/2],[p[1][0],p[1][1],depth/2],[p[2][0],p[2][1],depth/2],[p[3][0],p[3][1],depth/2],opts);
    batch.quad([p[3][0],p[3][1],-depth/2],[p[2][0],p[2][1],-depth/2],[p[1][0],p[1][1],-depth/2],[p[0][0],p[0][1],-depth/2],opts);
    for (let k = 0; k < 4; k++) { const q = p[k], r = p[(k+1)%4]; batch.quad([q[0],q[1],-depth/2],[r[0],r[1],-depth/2],[r[0],r[1],depth/2],[q[0],q[1],depth/2],opts); }
  }
}

function column(batch, x, z, height, radius, color, broken = false) {
  const o = stone(color, .68, .035), r = radius;
  batch.box(x,.18,z,r*3.05,.36,r*3.05,o);
  batch.lathe(x,.36,z,[[r*1.42,0],[r*1.42,.18],[r*1.15,.28],[r*1.08,.42],[r,.52],[r*.88,height-.74]],16,o);
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    batch.tube([x+Math.cos(a)*r*.91,.84,z+Math.sin(a)*r*.91],[x+Math.cos(a)*r*.81,height-.45,z+Math.sin(a)*r*.81],r*.055,r*.045,4,stone(color,.71));
  }
  if (!broken) {
    batch.lathe(x,height-.48,z,[[r*.88,0],[r*1.06,.18],[r*1.30,.26],[r*1.38,.43]],16,o);
    batch.box(x,height+.015,z,r*2.9,.26,r*2.9,o);
  } else {
    for (let k=0;k<7;k++) { const a=k*2.399; batch.at(x+Math.cos(a)*r*.55,height-.18,z+Math.sin(a)*r*.55,a,1,.16*Math.sin(a),.21*Math.cos(a)); batch.box(0,0,0,r*.5,.28+r*.2,r*.45,o);batch.pop(); }
  }
}

function prism(batch, points, depth, opts) {
  // Convex cross section in XY, extruded along Z. Using a fan avoids the
  // zero-area quads that can produce invalid normals on a broken pediment.
  const shape = new THREE.Shape(); shape.moveTo(points[0][0],points[0][1]);
  for (let i=1;i<points.length;i++) shape.lineTo(points[i][0],points[i][1]); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1});
  geometry.translate(0,0,-depth/2);batch.geo(geometry,opts);geometry.dispose();
}

function glassMaterial() {
  return registerMat(new THREE.ShaderMaterial({
    uniforms: Object.assign({},KU,{tDistrict:emptyDistrict()}), transparent:true,depthWrite:false,side:THREE.DoubleSide,extensions:{derivatives:true},
    vertexShader:`varying vec3 vW,vN;varying vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.0);vW=p.xyz;vN=normalize(mat3(modelMatrix)*normal);vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`precision highp float;varying vec3 vW,vN;varying vec2 vUv;${KIT_GLSL}${districtGLSL}
      void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.0)N=-N;
        float fr=pow(1.0-max(dot(N,V),0.0),3.0);vec3 reflected=kitSky(reflect(-V,N));
        vec2 tile=vUv/vec2(2.65,3.35), q=fract(tile)-.5;
        vec2 border=.5-abs(q),fw=clamp(fwidth(tile),vec2(.0001),vec2(.29));
        float seam=min(border.x,border.y);
        vec2 jointXY=1.-smoothstep(.008-.6*fw,.013+.6*fw,border);
        float joint=max(jointXY.x,jointXY.y);
        // Each slightly bowed insulating unit has a silvered bevel. Adjacent
        // panes still share the same reflected image across their centres.
        vec3 T=vec3(N.z,0.,-N.x);
        float rn=kHash2(floor(tile));
        vec2 slope=.013*q+vec2(rn-.5,.5-rn)*.006;
        vec3 normal=normalize(N+T*slope.x+vec3(0.,slope.y,0.));
        vec3 image=districtReflection(vW,reflect(-V,normal),.132);
        float edge=1.-smoothstep(.009,.046,seam);
        reflected=mix(reflected,image,.71);
        reflected+=image*(.47+.39*fr)+vec3(.27,.47,.55)*edge;
        float silver=pow(.5+.5*sin(vW.y*.018+vW.x*.011+vW.z*.013+uTime*.009),5.0);
        vec3 col=mix(vec3(.33,.43,.45),reflected, .32)+vec3(.12,.14,.15)*silver;
        col+=kitTone(kitLights(vW,N,.12))*.035;
        col+=image*(.19+.27*fr);
        col*=.66+.44*skyAccess(vW);
        col=mix(col,vec3(.105,.192,.219),joint*.81);
        float alpha=.392+fr*.43+joint*.14;
        gl_FragColor=vec4(kitFog(col,vW),alpha);}`,
  }));
}

function glassPane(kit, material, x, y, z, w, h, yaw=0, name='city-glass') {
  const geometry = new THREE.PlaneGeometry(w,h), uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++){uv.setXY(i,uv.getX(i)*w,uv.getY(i)*h);}
  const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.renderOrder=2;kit.root.add(mesh);return mesh;
}

function cityTower(kit, glass, x, z, w, d, h, variant=0) {
  const structure=kit.batch('glass-city-structure'), fins=kit.batch('glass-city-metal'), inner=kit.batch('glass-city-interior');
  const stoneColor=variant%2?0x9aabae:0xc3cdcd, frame=metal(variant%2?0x9eadaf:0xc6cecd,.38);
  structure.box(x,h*.5,z,w*.50,h,d*.46,stone(0x6d7c80,.72,.07));
  // Occupied floors are set back behind the outer glass, rather than painted
  // onto a solid cuboid. The open corners keep the skyline visually light.
  for(let y=1.8;y<h-.5;y+=3.35){
    structure.box(x,y,z,w-.25,.16,d-.25,stone(stoneColor,.51,.08));
    if(variant<3)for(const sign of [-1,1])inner.box(x+sign*w*.27,y+1.2,z,.12,2.2,d*.61,stone(0x596a70,.7,.06));
  }
  for(const sx of [-1,1])for(const sz of [-1,1])structure.box(x+sx*(w/2-.32),h/2,z+sz*(d/2-.32),.4,h,.4,frame);
  for(let xx=-w/2+.2;xx<=w/2;xx+=2.65)for(const sz of [-1,1])fins.box(x+xx,h/2,z+sz*d/2,.085,h,.15,frame);
  for(let zz=-d/2+.2;zz<=d/2;zz+=2.65)for(const sx of [-1,1])fins.box(x+sx*w/2,h/2,z+zz,.15,h,.085,frame);
  structure.box(x,h+.35,z,w+.5,.7,d+.5,stone(stoneColor,.46,.05));
  structure.box(x,h+1.05,z,w*.72,.7,d*.71,stone(0x899a9c,.65,.03));
  glassPane(kit,glass,x,h/2,z+d/2+.02,w,h,0);
  glassPane(kit,glass,x,h/2,z-d/2-.02,w,h,Math.PI);
  glassPane(kit,glass,x+w/2+.02,h/2,z,d,h,Math.PI/2);
  glassPane(kit,glass,x-w/2-.02,h/2,z,d,h,-Math.PI/2);
}

function cityLight(kit, x, z) {
  const b=kit.batch('glass-city-metal'), dark=metal(0x718185,.42);
  b.box(x,2.55,z,.075,5.1,.12,dark);b.box(x,5.12,z,1.3,.09,.16,dark);
  b.box(x,5.065,z,1.08,.028,.11,{col:0xd5e7e5,rough:.22,emis:1.0});
  kit.glow([x,5.06,z],0xcce3e2,.7,0,0);kit.light(x,4.9,z,0xd5e7e5,12,20,{key:1});
}

/** A restrained glass city: civic architecture, translucent skins, pale stone,
 * staggered skyline and elevated passages, with no advertising or neon clutter. */
export function buildGlassCity(kit, owned) {
  const solid=kit.batch('glass-city-structure',{det:texConcrete(),detN:.23,detA:.23});
  const trim=kit.batch('glass-city-metal',{det:texSteel(),detN:.16,detA:.18});
  kit.batch('glass-city-interior',{det:texGrime(),detN:.12,detA:.19});
  const glass=glassMaterial();
  // Quiet amphitheatre steps frame the square. Their inner edge stays >20 m.
  for(const side of [-1,1]) {
    for(let step=0;step<3;step++)solid.box(side*(22.1+step*.62),.16+step*.21,0,.64,.32+step*.42,32,stone(step===2?0xaab9ba:0xc2cccc,.7));
    solid.box(side*25,.54,0,3.0,1.08,33.8,stone(0x7c8e90,.66));
    trim.box(side*23.41,1.11,0,.065,.08,33.2,metal(0xc7d2d1,.24));
    for(const z of [-14,0,14])cityLight(kit,side*20.6,z);
    // Faceted sculptural planters contain fine grasses, never opaque shrubs.
    for(const z of [-19,19]) {
      solid.cyl(side*23,.0,z,1.18,1.02,.8,6,stone(0x8d9e9e,.71));
      const plants=kit.batch('glass-city-grasses',{doubleSide:true,detN:.1,detA:.12});
      for(let i=0;i<27;i++){const a=i*2.399,r=kit.rnd(.1,.84),x=side*23+Math.cos(a)*r,zz=z+Math.sin(a)*r,y=kit.rnd(1.15,1.6);plants.quad([x-.018,.76,zz],[x+.018,.76,zz],[x+.05,y,zz+.03],[x+.012,y,zz+.03],{col:kit.pick([0x657b75,0x82918a,0x6c827d]),rough:.9,sway:[0,0,.07,.07],both:true});}
    }
  }
  // Separate the station wings at the canal. The shorter bays let the
  // disappearing rail line read through the two opposing windows of sky.
  for(const side of [-1,1])for(const end of [-1,1]) {
    const z0=1+end*18;
    for(const z of [z0-6,z0+6]) {
      solid.box(side*30,4.94,z,.7,9.88,.7,stone(0xd3d9d4,.42,.045));
      trim.box(side*29.58,5.1,z,.035,8.9,.20,metal(0xc0cecd,.24));
    }
    solid.box(side*31.3,10.15,z0,6.6,.65,18,stone(0xd5d9d5,.46,.045));
    solid.box(side*32,10.60,z0,7.8,.27,18.9,stone(0x7e9398,.5,.04));
    glassPane(kit,glass,side*32.4,5.6,z0,16,7.8,side*Math.PI/2,'city-colonnade-glass');
    for(const y of [1.65,9.66])trim.box(side*32.4,y,z0,.28,.35,16.2,metal(0x94a9ae,.28));
    for(const edge of [-8,8])trim.box(side*32.4,4.94,z0+edge,.27,9.88,.20,metal(0xaec0bf,.32));
    for(let j=-2;j<=2;j++){
      const z=z0+j*3.2;
      trim.box(side*32.35,5.6,z,.11,7.8,.075,metal(0xaec0bf,.32));
      trim.box(side*32,9.9,z,.22,.10,2.7,{col:0x90bfc0,emis:.3,metal:.3});
    }
  }
  // Keep the conservatory leaves as the sole central silhouette. Off-axis
  // offices and their recessed windows use a single set of footprints.
  const offices=[[-52,20,14,15,38,0],[51,21,13,16,45,1]];
  for(const tower of offices)cityTower(kit,glass,...tower);
  cityTower(kit,glass,-22,-57,12,14,34,2);
  cityTower(kit,glass,21,-51,13,14,28,0);
  // An offset civic gallery closes the perspective; its roof is carried by
  // slender piers and crossed by a translucent, two-level pedestrian bridge.
  for(const x of [-18,-9,0,9,18])solid.box(x,6.1,36,.6,12.2,.65,stone(0xd9ddda,.45,.06));
  solid.box(0,12.5,38,44,.65,9,stone(0xd3dcd9,.48,.07));
  solid.box(0,13.15,38,45.6,.22,10.1,stone(0x7f9498,.4,.04));
  glassPane(kit,glass,0,8.5,36.45,39,6.9,0,'city-gallery-glass');
  solid.box(0,6.0,33.7,57,.35,3.5,stone(0xb4c2c1,.5,.055));
  solid.box(0,9.2,33.7,57,.24,3.5,stone(0xcbd3d1,.5,.035));
  for(const z of [32,35.4])glassPane(kit,glass,0,7.52,z,57,2.8,0,'city-skybridge-glass');
  for(let x=-27;x<=27;x+=3)trim.box(x,7.55,31.97,.055,2.8,.09,metal(0x8fa5a9,.4));
  // Far buildings are quiet layered silhouettes, broken into terraces and fins.
  for(let i=0;i<28;i++) {
    const a=i*2.399+.13,r=kit.rnd(87,156),x=Math.sin(a)*r,z=Math.cos(a)*r,w=kit.rnd(8,18),d=kit.rnd(9,19),h=kit.rnd(28,77);
    const col=kit.pick([0x60777e,0x72878b,0x8b9b9f,0x778e95]);
    // Leave channels between the distant clusters, aligned with the
    // station and the four paths between the water screens.
    if(Math.abs(Math.cos(a))<.18||Math.abs(Math.cos(2*a))<.38)continue;
    if(kit.approach&&z<-40&&Math.abs(x)<95)continue;
    solid.box(x,h/2-3,z,w,h,d,stone(col,.57,.12));solid.box(x,h-2.6,z,w+.5,.9,d+.5,stone(0xaab7b8,.48,.1));
    (kit.farList=kit.farList||[]).push({x,z,w,d,h:h-3});
    if(i%3===0)solid.box(x+w*.18,h+2,z,w*.55,8,d*.58,stone(col,.6,.1));
    for(let y=2;y<h-4;y+=3.5)trim.box(x,y,z+d*.501,w,.055,.025,stone(0xb8c3c4,.35,.08));
    for(let j=1;j<5;j++)trim.box(x-w/2+j*w/5,h/2-3,z+d*.504,.035,h,.025,metal(0xc3d0ce,.35));
  }
  kit.light(-23,13,18,0xcce2e6,105,63,{key:2});kit.light(28,15,-12,0xe1e7df,90,62,{key:2});
  kit.light(0,20,39,0xe5ebdf,90,76,{key:1});
  enrichGlassCity(kit,offices);
  buildDigitalDepth(kit);
  // Glass uses only the shared time/lighting uniforms, with no extra texture
  // ownership or animation callbacks to retain when an arena is released.
}

function stainedTexture(owned) {
  const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');
  // Narrow tesserae, a central medallion and two ranks of blue lilies.
  // Follow the three physical lancets, sharing one atlas across the breaks.
  const lead='#111931',blue=['#315496','#5599cc','#80daea','#516ab5','#254775'];
  const gold=['#f4b568','#ffeaaf','#e9b980','#e49e6b'];
  const poly=(a,col,border=1.9)=>{
    ctx.beginPath();ctx.moveTo(...a[0]);
    for(let i=1;i<a.length;i++)ctx.lineTo(...a[i]);
    ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.strokeStyle=lead;ctx.lineWidth=border;ctx.stroke();
  };
  ctx.fillStyle=lead;ctx.fillRect(0,0,512,512);
  for(let row=0;row<26;row++)for(let j=-1;j<=12;j++){
    const x=42*j+21*(row%2),y=row*21;
    poly([[x+21,y],[x,y+21],[x-21,y],[x,y-21]],blue[(j+19*row+5)%5]);
  }
  function rose(x,y,r,k=12){
    ctx.save();ctx.translate(x,y);
    const disk=(r,c,w)=>{ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=c;ctx.fill();ctx.lineWidth=w;ctx.strokeStyle=lead;ctx.stroke();};
    disk(r,'#dcc27f',2.5);disk(r*.926,'#253679',2.2);
    for(let i=0;i<k;i++){
      const q=t=>[Math.cos(t)*r,Math.sin(t)*r];
      const a=TAU*i/k,b=a+Math.PI/k;
      const pos=(a,s)=>q(a).map(v=>s*v);
      poly([pos(a,.17),pos(a-.3/k*TAU,.52),pos(a,.89),pos(a+.3/k*TAU,.52)],i%2?'#adedf1':'#688cc9',1.5);
      poly([pos(b,.59),pos(a,.836),pos(b,.91),pos(a+TAU/k,.836)],gold[i%4],1.4);
    }
    disk(.272*r,'#e1a67a',2);disk(.193*r,'#fff1c4',1.6);ctx.restore();
  }
  rose(256,158,67,12);rose(131,204,36,8);rose(381,204,36,8);
  for(let j=-1;j<=1;j++){
    const x=256+j*142;
    for(let side of [-1,1])for(let k=0;k<18;k++){
      let a=x+side*47,b=a+side*9,y=259+15*k;
      poly([[a,y],[b,y],[b,y+15],[a,y+15]],gold[k%4]);
    }
    for(let k=0;k<2;k++){
      const y=455-k*122;
      for(let side of [-1,1]){
        const p=(dx,dy)=>[x+side*dx,y+dy];
        poly([p(0,54),p(9,18),p(33,6),p(41,-21),p(14,-7),p(0,12)],'#a7dfe3');
        poly([p(0,56),p(17,27),p(36,25),p(39,17),p(34,41),p(14,43)],'#e7b477');
      }
      poly([[x,y+21],[x-12,y-13],[x,y-51],[x+12,y-13]],'#ffe6a3');
      rose(x,y-35,21,8);
    }
  }
  // A slight colour ripple avoids a single flat tone across a large shard.
  const px=ctx.getImageData(0,0,512,512);
  for(let j=0;j<512;j++)for(let i=0;i<512;i++){
    const k=(j*512+i)*4;
    const f=.943+.102*Math.sin(.44*i+.106*j)+.127*Math.sin(.167*j+.226*i);
    for(let n=0;n<3;n++)px.data[k+n]*=f;
  }
  ctx.putImageData(px,0,0);
  const texture=new THREE.CanvasTexture(c);texture.anisotropy=2;owned.push(texture);return texture;
}

function forestTree(kit,x,z,h) {
  // Reuse the story forest's irregular clusters, bark and leaf detail, rather
  // than perfectly conical silhouettes that make the ruined castle feel small.
  storyTree(kit,x,z,{h,spread:h*.28,kind:1,col:0x3f5547,lit:.08});
}

function rubble(kit, x,z, radius=3,count=15) {
  const batch=kit.batch('ruin-stone');
  for(let i=0;i<count;i++) {
    const a=kit.rnd(TAU),r=kit.rnd(radius),px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
    const w=kit.rnd(.25,1.1),h=kit.rnd(.2,.85),d=kit.rnd(.3,1.0);
    if(Math.hypot(px,pz)-Math.max(w,d)<19.3)continue;
    batch.at(px,h*.48,pz,kit.rnd(TAU),1,kit.rnd(-.35,.35),kit.rnd(-.28,.28));
    prism(batch,[[-w/2,-h/2],[w*.45,-h*.43],[w*.5,h*.15],[w*.09,h*.6],[-w*.5,h*.3]],d,stone(kit.pick([0xa7aaa4,0x858f8b,0xc0bfb4,0x747f7b]),.9));batch.pop();
  }
}

// One tall pointed window of three lights under a head of straight tracery (lozenges), its upper right broken open to
// the sky. (x, y, z): the middle of the sill.
function greatLancet(kit, owned, x, y, z) {
  const masonry=kit.batch('ruin-stone'), tracery=kit.batch('ruin-tracery');
  const tex=stainedTexture(owned), glass=kit.batch('ruin-stained-glass',{atlas:tex,det:texGrime(),detN:.2,detA:.06,emis:1.04,doubleSide:true});
  const half=6.3, spring=8.4, rise=9.2, broken=t=>t>.6&&t<.79, carved=stone(0xc8c4b8,.62,.1), bars=stone(0xc2c1b6,.62,.08);
  masonry.at(x,y,z);arch(masonry,half,spring,rise,.95,1.35,stone(0xb6b8b0,.66,.05),broken);masonry.pop();
  tracery.at(x,y,z-.2);arch(tracery,half-.55,spring,rise-.6,.22,.42,carved,broken);tracery.pop();
  const uv=(q)=>[(q[0]-x)/14+.5,(q[1]-y)/19];
  const pane=(a,b,c,d)=>glass.quad(a,b,c,d,{col:0xe2e2d9,rough:.26,emis:.3,uvm:[uv(a),uv(b),uv(c),uv(d)],both:true});
  // three lights, each with its own pointed head; the right one has lost the glass of its head
  for(const cx of [-3.9,0,3.9]) {
    const lw=1.55;tracery.at(x+cx,y,z-.12);arch(tracery,lw,6.9,2.5,.2,.32,bars);tracery.pop();
    pane([x+cx-lw,y,z],[x+cx+lw,y,z],[x+cx+lw,y+6.9,z],[x+cx-lw,y+6.9,z]);
    if(cx<3)pane([x+cx-lw,y+6.9,z],[x+cx+lw,y+6.9,z],[x+cx+.03,y+9.35,z],[x+cx-.03,y+9.35,z]);
  }
  for(const mx of [-1.95,1.95])tracery.box(x+mx,y+5.0,z-.15,.3,10.0,.4,bars);
  // the head: one great lozenge over the middle light, a lesser one each side — straight bars, glass in the two that survive
  const lozenge=(cx,cy,hx,hy,withGlass)=>{
    const P=[[cx,cy+hy],[cx+hx,cy],[cx,cy-hy],[cx-hx,cy]].map(([px,py])=>[x+px,y+py,z-.15]);
    for(let k=0;k<4;k++)tracery.tube(P[k],P[(k+1)%4],.11,.11,4,bars);
    if(withGlass)pane([P[3][0],P[3][1],z],[P[2][0],P[2][1],z],[P[1][0],P[1][1],z],[P[0][0],P[0][1],z]);
  };
  lozenge(0,13.15,2.4,3.0,true);lozenge(-3.4,11.45,1.12,1.42,true);lozenge(3.4,11.45,1.12,1.42,false);
  for(const s of [-1,1])tracery.tube([x+s*2.4,y+13.15,z-.15],[x+s*3.4,y+12.87,z-.15],.08,.08,4,bars);
  tracery.tube([x,y+9.4,z-.15],[x,y+10.15,z-.15],.1,.1,4,bars);
}

/** A ruined European castle courtyard: fractured pale masonry, open tracery,
 * leaning columns, a broken great lancet window and an old forest beyond the walls. */
export function buildRuinedCastle(kit, owned) {
  const b=kit.batch('ruin-stone',{det:texStoneSlab(),detN:.65,detA:.43});
  const fine=kit.batch('ruin-tracery',{det:texConcrete(),detN:.36,detA:.26});
  const pale=stone(0xb6b9b0,.74,.065), shadow=stone(0x7a8983,.82,.04);
  // Intact lower terraces establish the courtyard while the upper edge breaks
  // into individually displaced stones and displaced column drums.
  for(const side of [-1,1]) {
    b.box(side*25,-.15,4,7,.3,71,shadow);
    for(let z=-27;z<=33;z+=10) {
      const intact=!(side===1&&(z===-7||z===3));
      column(b,side*25,z,intact?13.6:5.4, .61,intact?0xbabbb1:0x9ca7a0,!intact);
      if(intact){column(fine,side*24.15,z,11.2,.18,0xc4c5ba);column(fine,side*25,z+.84,11.2,.18,0xc0c3b7);}
    }
    for(let z=-22;z<=28;z+=10) {
      b.at(side*25,7.2,z,Math.PI/2);
      arch(b,4.85,3.55,7.1,.69,1.25,pale,t=>side===1&&z===-2&&t>.35&&t<.73);   // (an acute head: these read as pointed, not round)
      fine.at(side*25-.73,7.2,z,Math.PI/2);arch(fine,4.48,3.55,6.6,.15,.24,stone(0xc7c7b8,.64,.05));fine.pop();b.pop();
      // Parapet fragments replace a continuous wall and expose distant trees.
      b.box(side*28.1,1.2,z,1.1,2.4,7.8,shadow);
      for(let j=0;j<5;j++){const zz=z-3.4+j*1.45;b.box(side*28.05,2.5+(j%3)*.18,zz,1.2,.65+(j%3)*.36,1.28,pale);}
      if((z+22)%20===0)rubble(kit,side*23,z,2.2,13);
    }
  }
  // The eastern colonnade has fallen outwards; neither shaft crosses the arena.
  for(const [x,z,angle] of [[23,-15,-.53],[-25,25,.34]]) {
    b.at(x,.9,z,0,1,angle,.1);column(b,0,0,8.4,.62,0xb4b7ad,true);b.pop();rubble(kit,x,z,3.1,22);
  }
  // Rear castle shell. Real gaps around the window reveal the sky and forest;
  // there is no black plane painted behind the great window.
  for(const side of [-1,1]) {
    // The lancets are openings through bonded masonry, with dark reveals and
    // uneven surviving top courses. Their depth reads from oblique views.
    for(let row=0;row<25;row++)for(let col=0;col<12;col++){
      const x=side*17.2-7.4+col*1.235+.617+(row%2)*.29,y=.47+row*.93;
      if(x>side*17.2+7.42)continue;
      const openings=[side*13.4,side*20.4];
      const hole=openings.some(c=>Math.abs(x-c)<1.78&&y>5.8&&y<14.3+3.3*Math.pow(Math.max(0,1-Math.abs(x-c)/2.05),.72));
      if(hole)continue;
      if(row>22&&(col+row*3+(side>0?1:0))%9<2)continue;
      b.box(x,y,46,1.205,.895,2.7,stone(kit.pick([0xb5b8aa,0xc1c1b3,0xa7aea2,0xb6bcb0]),.77,.035));
    }
    for(const y of [1.1,6.25,14.8,23.25])fine.box(side*17.2,y,44.43,15.3,.23,.55,stone(0xc7c6b9,.61,.045));
    for(const x of [side*10.5,side*24]) {
      b.box(x,11.7,44.20,.95,23.4,1.2,stone(0xaab3a8,.74,.05));
      fine.box(x,23.57,44.1,1.35,.25,1.45,stone(0xcdcbbd,.6,.05));
      fine.box(x,6.35,43.75,1.22,.25,1.0,stone(0xc1c4b7,.66,.05));
    }
    b.box(side*27.6,17.5,46,4.2,35,5.2,stone(0x969f99,.78,.06));
    for(const yy of [2.0,7.8,14.0,20.6,27.1,33.9]){
      b.box(side*27.6,yy,46,4.65,.37,5.65,stone(0xc1c2b2,.67,.025));
      b.box(side*27.6,yy-.3,46,4.45,.18,5.45,stone(0x687c78,.78));
    }
    for(const yy of [10.5,23.2]){
      fine.at(side*27.6,yy,43.24);arch(fine,.94,3.4,1.65,.21,.45,stone(0xc4c4b7,.63,.045));fine.pop();
      b.box(side*27.6,yy+1.65,43.32,1.54,3.3,.12,stone(0x273c43,.9));
      fine.box(side*27.6,yy+1.8,43.15,.09,3.65,.15,pale);
    }
    for(const z of [42.9,48.9])column(fine,side*27.6,z,35.4,.41,0xc0c3b7);
    b.at(side*27.6,35.1,46);prism(b,[[-2.4,0],[2.4,0],[1.7,3.3],[.35,5.8],[-.8,4.2],[-2.1,2.2]],5.4,stone(0x9fa79d,.8,.05));b.pop();
    // Tall lancet openings in each wing, bounded by real layered tracery.
    for(const x of [side*13.4,side*20.4]) {
      fine.at(x,5.8,44.56);arch(fine,2.15,8.5,3.25,.4,.65,stone(0xc8c8bc,.63,.06));fine.pop();
      // Sloped dark jambs frame a real void; no opaque window sticker.
      for(const side2 of [-1,1])b.box(x+side2*1.86,10.3,45.3,.22,8.8,2.4,stone(0x60746e,.82));
      fine.box(x,5.72,44.44,4.45,.24,.95,stone(0xd4ccba,.66,.025));
      for(const dx of [-.62,.62])fine.box(x+dx,10.5,44.47,.13,9.0,.18,pale);
    }
    rubble(kit,side*13,41,4.5,25);
  }
  b.box(0,3.1,46,19.4,6.2,2.9,shadow);
  b.at(0,0,44.15);arch(b,4.4,6.2,5.4,.65,1.3,stone(0xbcc0b3,.65,.06));b.pop();
  for(const x of [-7.9,7.9])column(fine,x,44.1,12.7,.36,0xc8c6ba,true);
  greatLancet(kit,owned,0,10.6,44.35);
  // The pediment is torn open, with only the left half and a small right crest.
  b.at(-8.6,27.1,46);prism(b,[[-16.3,0],[7.9,0],[3.1,4.3],[-1.2,8.8],[-9.5,4.5],[-13.8,3.4]],2.8,pale);b.pop();
  b.at(18.6,24.2,46);prism(b,[[-6.4,0],[6.6,0],[6.4,5.9],[1.4,8.7],[-1.4,3.5]],2.8,stone(0xa9b1a5,.8,.05));b.pop();
  // High flying ribs remain over the rear gallery; the combat circle is open.
  for(const z of [31.6,40.2]) {
    b.at(0,13.1,z);arch(b,24.7,0,13.8,.72,1.1,pale,t=>z===31.6&&t>.44&&t<.68);b.pop();
    fine.at(0,13.1,z-.76);arch(fine,24.4,0,13.45,.16,.26,stone(0xc3c7bb,.64,.07),t=>z===31.6&&t>.44&&t<.68);fine.pop();
  }
  // Two ruined gate piers provide a composed reverse view instead of a blank
  // back of the arena. Fallen blocks remain outside the 18 m clear zone.
  for(const x of [-15.5,15.5]) {
    b.box(x,4.1,-31,3.1,8.2,3.5,pale);column(fine,x-1.7,-29.1,9.5,.26,0xbac0b2,true);column(fine,x+1.7,-29.1,9.5,.26,0xbac0b2,true);
    b.at(x,8.5,-31);prism(b,[[-1.8,-.2],[1.8,-.2],[1.1,2.0],[-.3,2.8],[-1.7,1.1]],3.7,pale);b.pop();rubble(kit,x,-30,4.1,22);
  }
  for(let i=0;i<(kit.qname==='low'?22:36);i++) {
    const a=i*2.399,r=kit.rnd(66,118),x=Math.sin(a)*r,z=Math.cos(a)*r;
    forestTree(kit,x,z,kit.rnd(9,23));
  }
  // Low herbs and ivy reclaim the wall bases without obscuring silhouettes.
  const ivy=kit.batch('ruin-ivy',{doubleSide:true,detN:.2,detA:.35});
  for(const side of [-1,1])for(let i=0;i<90;i++) {
    const z=kit.rnd(-28,33),x=side*kit.rnd(24.3,27.5),y=kit.rnd(.05,2.0),w=kit.rnd(.09,.21);
    ivy.quad([x-w,y,z],[x,y+w*1.3,z+.04],[x+w,y,z],[x,y-w,z-.02],{col:kit.pick([0x4b6251,0x69735b,0x75806c]),rough:.95,sway:.025,both:true});
  }
  kit.light(-27,19,25,0xc8d9d5,130,75,{key:2});kit.light(19,15,-22,0xd7d8c7,105,64,{key:2});
  kit.light(0,21,40,0xc8c6b2,95,73,{key:1});
  if(kit.q.cones)kit.cones.add([-20,26,35],[.23,-.87,-.43],26,3.1,[.58,.66,.66],.045,16);
  enrichRuinedCastle(kit);
  buildCastleDepth(kit);
}
