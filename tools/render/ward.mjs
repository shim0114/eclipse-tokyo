// Render the viewpoints exposed by the in-game district viewer.
import {engine,output} from './engine.mjs';
const {warmMerch}=await import('../../src/world/merch.js');
const {points}=await import('../../src/game/district_view.js');
const W=+process.env.W||960,H=+process.env.H||W*9/16;
const {stage,shoot,scene,G}=engine(W,H);
if(!process.env.FALLBACK)await warmMerch();
const list=['','stage1','akiba','asakusa','tower','','moonBay'];
const ids=process.argv.length>2?process.argv.slice(2):list.filter(Boolean);
for(const id of ids){
 const poses=points[list.indexOf(id)];
 if(!poses)throw Error('Unknown district '+id);
 const st=stage(id);
 const steps=Math.round((+process.env.OFFSET_SECONDS||0)*30);
 for(let j=0;j<steps;j++)st.update(1/30,5+j/30);
 poses.forEach(([name,x,y,z,a,b,fov],j)=>{
   if(process.env.SHOT&&j!==+process.env.SHOT)return;
   const k=Math.cos(b);
   console.log(name);
   shoot(output+'/'+id+'-'+j+'.jpg',[x,y,z],[x+k*Math.sin(a),y+Math.sin(b),z+k*Math.cos(a)],Math.min(84,fov*(W/H<.91?1.2:1)),5+steps/30);
 });
 scene.remove(st.root);st.dispose();G.renderer.resetState();
}
