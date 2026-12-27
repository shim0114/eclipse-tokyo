// node --no-warnings tools/check-district.mjs
// Build actual story and duel scenery at both texture sizes. A canvas stub
// keeps this test about geometry, projection and stage lifetime, not fonts.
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
const {moonBay}=await import('../src/world/moon_bay.js');
const {buildDuelArena}=await import('../src/world/duel_arena.js');
const names=['moonBay','stage1','akiba','asakusa','tower','stage2',
  'court','roof','maple','station','moon','glass','ruins','purgatory','astral'];
for(const qname of ['low','high']){
 const camera=new THREE.PerspectiveCamera(40,16/9,.09,950);
 const G={qname,camera,player:{pos:new THREE.Vector3()},pxScale:810,
   renderer:{capabilities:{getMaxAnisotropy:()=>4,isWebGL2:true}}};
 const home=moonBay(G,0,true);
 const screen=home.root.getObjectByName('harbour-theatre-koi');
 assert.ok(screen?.isMesh,'home needs the theatre');
 const clock=screen.material.uniforms.clock;
 const before=clock.value;
 home.update(1/60,1);
 assert.ok(clock.value>before,'theatre animation should follow the bay clock');
 home.dispose();
 const images=new Set();
 for(const [i,name] of names.entries()){
   const stage=i<6?moonBay(G,i):buildDuelArena(G,name);
   assert.equal(stage.name,name);
   assert.equal(stage.root.getObjectByName(screen.name),undefined,'home-only scenery in '+name);
   stage.applyMood();stage.setAltitude?.(1);stage.update(1/60,5);
   const maps=new Set();
   let affected=0;
   stage.root.traverse(mesh=>{
     const mat=mesh.material;
     if(!mat?.fragmentShader?.includes('uniform sampler2D tDistrict;'))return;
     const tex=mat.uniforms.tDistrict?.value;
     assert(tex?.isDataTexture&&tex.generateMipmaps,name+' has unbound architecture');
     maps.add(tex);affected++;
   });
   assert.equal(maps.size,1,name+' should share one district probe');
   assert(affected>=2,name);
   const [probe]=maps;
   const {data,width,height}=probe.image;
   assert.equal(width,qname==='low'?512:1024);
   assert.equal(height,width/4);
   let lit=0,occluded=0,total=0;
   for(let i=0;i<data.length;i+=4){
     if(data[i]+data[i+1]+data[i+2])lit++;
     if(data[i+3]<242)occluded++;
     total+=data[i]+data[i+1]+data[i+2];
   }
   assert(lit>width*height*.06&&occluded>width*height*.016,name+' requires both colour and occlusion');
   images.add(total);
   let freed=0;
   probe.addEventListener('dispose',()=>{freed++;});
   stage.dispose();
   assert.equal(freed,1,name+' must release its probe exactly once');
   console.log('PASS',qname,name,affected,'meshes',lit,'radiance samples',occluded,'partially shaded');
 }
 assert.equal(images.size,names.length,'each arena has its own architecture');
}
