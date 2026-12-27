// Tsubaki: sword timing, ground control and a close-range safe zone.
// Every flame is shown before it ignites; lingering fire never covers the full arena.
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const COL=[3.2,.72,.22];
export class FlameDuel {
 constructor(boss,hazards){this.b=boss;this.G=boss.G;this.hz=hazards;this.sequence=0;this.active=null;this.lastCut=-1;}
 choose(distance){
  const b=this.b,phase=b.phase,n=this.sequence++%4;b.hitN=0;
  if(distance>7||n===1){this.cinderPath();return true;}
  if(n===3){this.corona();return true;}
  this.active='blade';this.lastCut=-1;
  const strings=phase===0?[
   [['a1',.65],['a2',.37],['red',1.05]],
   [['a3',.88],['a1',.55],['a2',.36]]
  ]:phase===1?[
   [['a1',.58],['a2',.34],['red',1.02],['a3',.83]],
   [['a3',.88],['a2',.36],['a1',.70],['red',.98]]
  ]:[
   [['a1',.58],['a2',.34],['red',1.00],['a4',.83],['a3',.89]],
   [['a3',.95],['a1',.36],['a2',.34],['red',1.04],['a3',.82]]
  ];
  b.startString(strings[n===2?1:0]);return true;
 }
 flame(x,z,r=1.4,delay=.95,duration=5.2){
  const st=this.G.stage,dx=x-st.cx,dz=z-st.cz,l=Math.hypot(dx,dz),lim=st.arena-r-.5;
  if(l>lim){x=st.cx+dx/l*lim;z=st.cz+dz/l*lim;}
  return this.hz.addField({x,z,r,delay,duration,tick:.8,damage:62+this.b.phase*7,knock:2.5,color:0xff793c,fxColor:COL});
 }
 cinderPath(){
  const b=this.b,p=this.G.player,dx=p.pos.x-b.pos.x,dz=p.pos.z-b.pos.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
  this.active='path';b.set('artFlameCast');b.vel.set(0,0,0);b.yaw=b.dirP();b.anim.play('charge',{blend:.18,force:true});
  this.G.hud.toast(b.phase?'紅蓮・燎原':'火走り');this.G.audio.sfx('charge',.7,.85);
  const count=3+b.phase;
  for(let i=0;i<count;i++){
   const t=(i+1)/(count+1),x=b.pos.x+ux*Math.max(5,l)*t,z=b.pos.z+uz*Math.max(5,l)*t;
   this.flame(x,z,1.35,1.10+i*.17,4.7+b.phase*.45);
  }
  if(b.phase>=1){
   const side=this.sequence%2?1:-1;
   this.flame(p.pos.x+uz*2.1*side,p.pos.z-ux*2.1*side,1.45,1.62,4.4);
  }
  // The final phase adds a delayed, separately telegraphed point at the old location.
  if(b.phase===2)this.flame(p.pos.x,p.pos.z,1.85,2.0,3.8);
  this.recoveryAt=1.7;
 }
 corona(){
  this.hz.clear(); // The advertised inner safe area must not contain an old fire pool.
  const b=this.b;this.active='corona';b.set('artFlameCast');b.vel.set(0,0,0);b.anim.play('charge',{blend:.2,force:true});
  this.G.hud.toast('焔輪 — 懐へ');this.G.audio.sfx('warn',.8,.7);
  this.hz.addField({x:b.pos.x,z:b.pos.z,r:6.5,inner:2.6,delay:1.35,duration:.38,damage:145+b.phase*12,knock:8,color:0xff974b,fxColor:COL});
  const n=b.phase===2?6:4;
  for(let i=0;i<n;i++){
   const a=i*Math.PI*2/n+.3,x=b.pos.x+Math.sin(a)*5.3,z=b.pos.z+Math.cos(a)*5.3,st=this.G.stage;
   // Skip out-of-arena embers instead of clamping them back into the safe centre.
   if(Math.hypot(x-st.cx,z-st.cz)>st.arena-1.6)continue;
   this.flame(x,z,1.1,1.65,4.0);
  }
  this.recoveryAt=1.6;
 }
 update(dt){
  const b=this.b;if(b.state!=='artFlameCast')return false;
  if(b.t<this.recoveryAt-.6)b.turn(b.dirP(),3,dt);
  if(Math.random()<dt*15)this.G.vfx.glow(b.pos.clone().add(V(0,1.2,0)),.12,COL,.35);
  if(b.t>=this.recoveryAt){b.anim.play('ready',{blend:.2,force:true});b.toRecover(this.active==='corona'?1.9:1.35,true);this.active=null;}
  return true;
 }
 onComboHit(c,result){
  const b=this.b;if(this.active!=='blade'||this.lastCut===b.si)return;this.lastCut=b.si;
  if(c.red){
   const a=b.yaw,reach=2.4;
   for(let i=-1;i<=1;i++)this.flame(b.pos.x+Math.sin(a)*reach+Math.cos(a)*i*1.65,b.pos.z+Math.cos(a)*reach-Math.sin(a)*i*1.65,1.10,.95,4.7+b.phase*.5);
  }else if(b.phase===2&&b.si===b.str?.length-1){this.flame(b.pos.x+Math.sin(b.yaw)*2.6,b.pos.z+Math.cos(b.yaw)*2.6,1.25,1.1,4.1);}
 }
 onPhase(){this.hz.clear();this.active=null;this.lastCut=-1;}
 onBreak(){this.hz.clear();this.active=null;}
 dispose(){}
}
