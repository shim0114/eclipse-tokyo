// A controlled turntable on Mikage's actual head rig in the story arena.
// W=1280 REFERENCE=1 node --no-warnings tools/render/visor.mjs
import { engine, output } from './engine.mjs';
const {createMikage,MikageRegalia} = await import('../../src/char/mikage_court.js');
const {MikageMask} = await import('../../src/char/mikage_mask.js');
const {RivalAnimator} = await import('../../src/char/footed_anim.js');
const {heroineClips} = await import('../../src/char/mikage_original/clips_heroine.js');
let seed=925;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const W=+process.env.W||1024;
const {T,G,scene,stage,shoot}=engine(W,W*9/16);
const st=stage('stage2'),h=createMikage(scene,{lite:!!process.env.LITE});
const mask=new MikageMask(h),anim=new RivalAnimator(h,heroineClips()),fan=new MikageRegalia(h,scene);
h.group.position.set(st.cx,st.groundY,st.cz);
h.bladeOn=h.bladeTarget=0;
anim.play('stand',{blend:0});h.resetSoft();
for(let i=0;i<40;i++){
 anim.update(1/60);h.update(1/60,st.groundY);h.group.updateMatrixWorld(true);fan.update(1/60,0);
}
const head=h._headLocalGroup();
function shot(name,theta=0,tilt=0,d=.6,y=1.604,fov=31){
 const target=new T.Vector3(0,y,.035).applyMatrix4(head.matrixWorld);
 const pos=target.clone().add(new T.Vector3(d*Math.sin(theta),tilt,d*Math.cos(theta)).applyQuaternion(head.getWorldQuaternion(new T.Quaternion())));
 shoot(output+'/'+name+'.jpg',pos.toArray(),target.toArray(),fov,5);
}
function views(prefix){
 shot(prefix+'-face');
 shot(prefix+'-angle',-.69,-.043);
 shot(prefix+'-side',1.24,.03);
 shot(prefix+'-portrait',.39,-.043,1.106,1.514,29);
}
if(process.env.REFERENCE){
 // Compare the archived visor on the same head without swapping costumes.
 mask.mesh.visible=false;h._mask();views('archive');h.mask.visible=false;
 mask.mesh.visible=true;
}
views('visor');
mask.crack(.95);shot('crack',-.34);
mask.breakApart();
for(const dt of [.10,.08,.1,.75]){ mask.update(dt);shot('break-'+Math.round(mask.age*100),-.34); }
