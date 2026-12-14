// Build actual story and duel scenery at both texture sizes. A canvas stub
// keeps this test about geometry, projection and stage lifetime, not fonts.
// Run: node --no-warnings tools/render/sky.mjs [stage2 stage1 tower akiba glass]
// N=32 W=640 for more samples, LAYERS=1 for overlap attribution, LOW=1, FOLLOW=1 for follow only.
// "sky" is open geometry above the horizon as % of the full image.
// "span" is widest gap from screen top to 4% down, allowing no stray pixel to qualify.
// This omits translucent veils and additive effects; refer to actual renders for perception.
// CLIP=1 clips near-plane triangles. RANGES=1 attributes blockers to radial distance bands.
// OX, OZ translate the target by a world-space offset. FLIP=1 orients the camera over the opposite shoulder.
// PITCH overrides .27. ANGLE rotates the sample grid by degrees. H sets pixel height to override the 16:9 aspect.
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.THREE=THREE;
globalThis.window={devicePixelRatio:1};
const noop=()=>{};
const gradient=()=>({addColorStop:noop});
const pixels=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});
globalThis.document={createElement(){
  const canvas={};
  const ctx=new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient,
    createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),measureText:()=>({width:42})
  },{get:(o,k)=>o[k]??noop});
  canvas.getContext=()=>ctx;
  return canvas;
}};
import fs from 'node:fs';
const {moonBay}=await import('../../src/world/moon_bay.js');
const {buildDuelArena}=await import('../../src/world/duel_arena.js');
const {GameCamera}=await import('../../src/game/camera.js');
const {establishSide}=await import('../../src/game/duel_establish.js');
const W=+process.env.W||1280,H=+process.env.H||Math.round(W*9/16);
const V=THREE.Vector3, M=THREE.Matrix4;
const camera=new THREE.PerspectiveCamera(50,W/H,.08,2000);
const G={qname:process.env.LOW?'low':'high',camera,player:{pos:new V()},pxScale:810,renderer:{capabilities:{getMaxAnisotropy:()=>4,isWebGL2:true}}};
const names=['moonBay','stage1','akiba','asakusa','tower','stage2','moon','glass','purgatory','ruins','astral','court','roof','maple','station'];
const pixelsArray=new Uint8Array(W*H);
const occupied=pixelsArray;
let nrows,bit=1;
const ranges=!!process.env.RANGES,layers=ranges||!!process.env.LAYERS,clipNear=!!process.env.CLIP;
const totals=Array(256).fill(0),pcts=x=>+(100*x/(W*H)).toFixed(7);
function raster(ax,ay,bx,by,cx,cy,cull){
 const lowY=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)), highY=Math.min(nrows-1,Math.floor(Math.max(ay,by,cy)-.5));
 if(highY<lowY)return;
 const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
 if(area===0||cull===THREE.FrontSide&&area>0||cull===THREE.BackSide&&area<0)return;
 const ab=(bx-ax)/(by-ay),bc=(cx-bx)/(cy-by),ca=(ax-cx)/(ay-cy);
 for(let j=lowY;j<=highY;j++){
  const y=j+.5;
  let x0=Infinity,x1=-Infinity;
  if((ay<=y)!==(by<=y))x0=x1=ax+(y-ay)*ab;
  if((by<=y)!==(cy<=y)){let x=bx+(y-by)*bc;x0=Math.min(x,x0);x1=Math.max(x,x1);}
  if((cy<=y)!==(ay<=y)){let x=cx+(y-cy)*ca;x0=Math.min(x,x0);x1=Math.max(x,x1);}
  let l=Math.max(0,Math.ceil(x0-.5)),r=Math.min(W-1,Math.floor(x1-.5));
  if(r<l)continue;
  if(layers){for(let i=j*W+l,e=j*W+r;i<=e;i++)occupied[i]|=bit;}
  else occupied.fill(1,j*W+l,j*W+r+1);
 }
}
function draw(st,pose,debug=false){
 camera.fov=pose.fov;camera.updateProjectionMatrix();camera.position.fromArray(pose.pos);camera.lookAt(...pose.tgt);camera.updateMatrixWorld();
 let horizon=(1-(pose.pos[1]-pose.tgt[1])/Math.hypot(pose.pos[0]-pose.tgt[0],pose.pos[2]-pose.tgt[2])/Math.tan(pose.fov*Math.PI/360))*H/2;
 nrows=Math.max(0,Math.min(H,Math.round(horizon)));occupied.fill(0);
 const mat=new M().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 let below=0;
 st.root.traverseVisible(o=>{
   if(!o.isMesh||o===st.sky?.mesh)return;
   const g=o.geometry,attr=g.attributes.position,m=o.material;
   const val=Array.isArray(m)?m[0]:m;
   if(!attr||!val||!val.visible||o.renderOrder<=-90||val.transparent&&(!val.depthWrite||val.opacity<.6)||val.blending===THREE.AdditiveBlending||g.type==='SphereGeometry'&&g.parameters.radius===1&&o.scale.x>3)return;
   if(!g.boundingBox)g.computeBoundingBox();
   let b=g.boundingBox.clone().applyMatrix4(o.matrixWorld);
   if(b.max.y<camera.position.y-.1)return;
   if(debug)console.log(o.name,o.renderOrder,g.type,val.side,attr.count,b.min.toArray().map(Math.round),b.max.toArray().map(Math.round),val.transparent,val.depthWrite,o.count);
   if(process.env.NORIDGE&&g.attributes.aTint?.getW(0)===-8)return;
   if(process.env.NOFAR&&Math.max(Math.abs(b.max.x),Math.abs(b.max.z))>175)return;
   if(process.env.DISTANT&&Math.max(Math.abs(b.max.x),Math.abs(b.max.z))<175)return;
   const far=Math.max(Math.abs(b.max.x),Math.abs(b.max.z))>175;
   bit=g.attributes.aTint?.getW(0)===-8?1:far?2:o.name.includes('orbital keep')?4:/^batch:glass/.test(o.name)?8:/^batch:v8/.test(o.name)?16:32;
   const p=new Float32Array(2*attr.count),mask=new Uint8Array(attr.count),q=new M().multiplyMatrices(mat,o.matrixWorld).elements;
   for(let i=0;i<attr.count;i++){
     let x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),w=q[3]*x+q[7]*y+q[11]*z+q[15];
     let u=(q[0]*x+q[4]*y+q[8]*z+q[12]),v=(q[1]*x+q[5]*y+q[9]*z+q[13]);
     mask[i]=(w<.08?1:0)|(u> w?2:0)|(u< -w?4:0)|(v> w?8:0)|(v< w*(1-2*nrows/H)?16:0);
     p[i*2]=(1+u/w)*W*.5;p[i*2+1]=(1-v/w)*H*.5;
   }
   const idx=g.index?.array,n=Math.min(idx?idx.length:attr.count,g.drawRange.start+g.drawRange.count);
   for(let k=g.drawRange.start;k<n;k+=3) {
     let a=idx?idx[k]:k,b=idx?idx[k+1]:k+1,c=idx?idx[k+2]:k+2;
     if(mask[a]&mask[b]&mask[c])continue;
     if(ranges){
       const e=o.matrixWorld.elements;
       const X=(attr.getX(a)+attr.getX(b)+attr.getX(c))/3, Y=(attr.getY(a)+attr.getY(b)+attr.getY(c))/3,Z=(attr.getZ(a)+attr.getZ(b)+attr.getZ(c))/3;
       const dx=e[0]*X+e[4]*Y+e[8]*Z+e[12],dz=e[2]*X+e[6]*Y+e[10]*Z+e[14];
       const ds=dx*dx+dz*dz;
       bit=ds<30**2?1:ds<40**2?2:ds<55**2?4:ds<76**2?8:ds<110**2?16:ds<150**2?32:ds<200**2?64:128;
     }
     if((mask[a]|mask[b]|mask[c])&1){
       below++;
       if(clipNear) {
         const corners=[a,b,c].map(i=>{
           const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
           return [q[0]*x+q[4]*y+q[8]*z+q[12],q[1]*x+q[5]*y+q[9]*z+q[13],q[3]*x+q[7]*y+q[11]*z+q[15]];
         });
         const pts=[];
         for(let z=0;z<3;z++) {
           const p=corners[(z+2)%3],v=corners[z];
           if ((p[2]>=.08)!==(v[2]>=.08)) {
             const t=(.08-p[2])/(v[2]-p[2]);
             pts.push([p[0]+t*(v[0]-p[0]),p[1]+t*(v[1]-p[1]),.08]);
           }
           if(v[2]>=.08)pts.push(v);
         }
         const nd=pts.map(([u,v,w])=>[(1+u/w)*W*.5,(1-v/w)*H*.5]);
         for(let i=2;i<nd.length;i++)raster(...nd[0],...nd[i-1],...nd[i],val.side);
       }
       continue;
     }
     raster(p[a*2],p[a*2+1],p[b*2],p[b*2+1],p[c*2],p[c*2+1],val.side);
   }
 });
 let open=0,span=0,run=0,px=0,tallest=0;
 const continuous=new Uint16Array(W);
 if(layers)totals.fill(0);
 for(let y=0;y<nrows;y++)for(let x=0;x<W;x++){
   const a=occupied[y*W+x];
   if(layers)totals[a]++;
   if(!a){open++;if(continuous[x]===y)continuous[x]++;}
 }
 for(let x=0;x<W;x++){
   if(continuous[x]>tallest)tallest=continuous[x];
   if(continuous[x]>=H*.04){if(++run>span){span=run;px=x-run+1;}}
   else run=0;
 }
 const blocked={};
 if(layers)for(const [i,name] of (ranges?['0-30','30-40','40-55','55-76','76-110','110-150','150-200','200+']:['ridge','distant','keep','glass','v8','near']).entries()){
   const id=1<<i;
   const area=totals.reduce((s,n,j)=>s+(j&id?n:0),0);
   if(area)blocked[name]={alone:pcts(totals[id]),any:pcts(area)};
 }
 return {sky:pcts(open),span: +(100*span/W).toFixed(2),left:px,tallest,nearPlaneSkipped:clipNear?0:below,...(layers?{blocked}:{})};
}
const ox=+process.env.OX||0,oz=+process.env.OZ||0,angle=+process.env.ANGLE||0;
const out={},selected=process.argv.slice(2);
const avg=a=>a.reduce((s,n)=>s+n,0)/a.length;
const num=Number(process.env.N)||8;
for(const name of (selected.length?selected:['stage2','stage1','tower','akiba','glass'])){
 const i=names.indexOf(name);
 assert(i>=0);
 const st=i<6?moonBay(G,i):buildDuelArena(G,name);
 G.stage=st;st.applyMood();st.setAltitude?.(1);
 st.update(1/60,5);st.root.updateMatrixWorld(true);
 const conf=out[name]={};
 function sample(tag,pitch=Number(process.env.PITCH??({stage1:.168,akiba:.134,stage2:.012,moonBay:.184}[name]??.27)),dist=Number(process.env.DIST??5.2),target=.63,side=establishSide(name)*(process.env.FLIP?-1:1),h=1.28) {
   const cam=G.cam=new GameCamera(camera);cam.pitch=pitch;cam.dist=cam.distT=dist;
   let sets=[];
   for(let a=0;a<num;a++){
     const rot=a*2*Math.PI/num+angle*Math.PI/180;cam.yaw=rot+Math.PI+.38*side;cam.target.set(ox+Math.sin(rot)*target,h,oz+Math.cos(rot)*target);
     const pose=cam.followPose(G);
     const stats=draw(st,pose,process.env.DEBUG&&a===0&&tag==='standard');
     sets.push({a,deg:a*360/num+angle,...stats,...pose});
   }
   conf[tag]=sets;
   const vals=sets.map(q=>q.sky), spans=sets.map(q=>q.span);
   console.log(name,tag,'sky %',vals.map(f=>+f.toFixed(3)).join(' '),'mean',avg(vals).toFixed(4),'zero',vals.filter(f=>!f).length,'min',Math.min(...vals).toFixed(4),'gap-width %',spans.join(' '));
   if(layers){
    const groups=[...new Set(sets.flatMap(t=>Object.keys(t.blocked)))];
    for(const k of groups)console.log('  ',k,'alone',avg(sets.map(s=>s.blocked[k]?.alone||0)).toFixed(3),'incl.overlap',avg(sets.map(s=>s.blocked[k]?.any||0)).toFixed(3));
   }
 }
 sample('standard');
 if(!process.env.FOLLOW)sample('level',0,3.8,0,0);
 st.dispose();
}
const dir=process.env.FRAMES_DIR||'out/frames';
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(dir+'/sky-'+G.qname+'.json',JSON.stringify(out,null,2));
