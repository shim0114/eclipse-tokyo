import * as T from 'three';
import {createRequire} from 'node:module';
export const canvas=createRequire(import.meta.url)('@napi-rs/canvas');
import GL from './gl.cjs';
import fs from 'fs'
const {createCanvas,Image,ImageData,Path2D}=canvas
Object.assign(globalThis,{THREE:T,Image,ImageData,Path2D,HTMLCanvasElement:canvas.Canvas,self:globalThis,document:{createElement:()=>createCanvas(1,1),createElementNS:()=>createCanvas(1,1),getElementById:()=>null,querySelector:()=>null},window:{devicePixelRatio:1,addEventListener(){}},location:{hash:'',search:''}})
export const output=process.env.FRAMES_DIR||'out/frames';
fs.mkdirSync(output,{recursive:true});
for(const [name,path] of [
  ['Zen Kaku Gothic New','vendor/fonts/zen-kaku-gothic-new-game-700.woff2'],
  ['Chakra Petch','vendor/fonts/chakra-petch-latin-700.woff2'],
  ['Noto Sans CJK JP','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc']
])if(fs.existsSync(path))canvas.GlobalFonts.registerFromPath(path,name)
const src='../../src/'
const {GU}=await import(src+'char/toon.js')
const {Post}=await import(src+'fx/post.js')
const {PlanarReflection}=await import(src+'world/stage1.js')
const {moonBay}=await import(src+'world/moon_bay.js')
const {buildDuelArena}=await import(src+'world/duel_arena.js')
export function engine(W=960,H=540){
 if(!Number.isInteger(W)||!Number.isInteger(H)||W<64||H<64||W>4096||H>4096)throw new RangeError('Invalid dimensions');
 const gl=GL(W,H),c=gl.canvas={addEventListener(){},removeEventListener(){},width:W,height:H,style:{},getContext:()=>gl}
 const r=new T.WebGLRenderer({context:gl,canvas:c,stencil:true,alpha:false});r.autoClear=false;r.setSize(W,H,false)
 const post=new Post(r),quality={refl:.5,msaa:+process.env.MSAA||0,fxaa:true,sharp:.22};post.setQuality(quality);post.setSize(W,H,1)
 const camera=new T.PerspectiveCamera(50,W/H,.08,2000);camera.layers.enable(1); const scene=new T.Scene()
 let refl=new PlanarReflection(r,.5); refl.setSize(post.w,post.h);refl.enabled=true
 const G={qname:process.env.LITE?'low':'high',camera,scene,renderer:r,refl,post,quality,pxScale:H,w:W,h:H,player:{pos:new T.Vector3()},time:5,rawTime:5};
 function stage(name,alt=1){
 const i=['moonBay','stage1','akiba','asakusa','tower','stage2'].indexOf(name)
 const st=G.stage=i>=0?moonBay(G,i):buildDuelArena(G,name)
 scene.add(st.root);st.applyMood();st.setAltitude?.(alt);for(let i=0;i<24;i++)st.update(1/30,4.2+i/30);return st
 }
 function shoot(path,pos,tgt,fov=50,time=5){
 camera.position.set(...pos);camera.lookAt(...tgt);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();scene.updateMatrixWorld(true)
 GU.uTime.value=time;GU.uOutlineK.value=Math.min(1,Math.max(.5,Math.tan(fov*Math.PI/360)/.394))
 if(G.stage?.setReflection){refl.render(scene,camera,G.stage.groundY);G.stage.setReflection(refl)}
 post.render(scene,camera,time)
 save(path)
 }
 const im=createCanvas(W,H),ctx=im.getContext("2d");
 function save(path){
 const data=gl.pixels();for(let i=3;i<data.length;i+=4)data[i]=255;
 ctx.putImageData(new ImageData(new Uint8ClampedArray(data),W,H),0,0)
 const error=gl.getError();if(error)throw Error('GPU error in '+path+' '+error)
 fs.writeFileSync(path,im.toBuffer("image/jpeg",96));console.log('saved',path)
 }
 return {G,scene,camera,stage,shoot,gl,T,save}
}
