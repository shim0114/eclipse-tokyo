import { LUNAR_CONTACTS } from '../char/lunar_motion.js';
export { LUNAR_CONTACTS };

// xyz are offsets from the enemy, in the cinematic's frame. Each contact
// knot is the inverse of a sampled IK point 67.5% along the drawn blade.
// Rise is relative to the nominal 1.04 m chest; the rig carries body lift.
const times = LUNAR_CONTACTS;
const knots = [
  // time, camera-right, out, rise
  [0,-2.8,1.92,0],
  [times[0], .0234, 1.1697,-.0003], [.184, .753, 1.14,-.01],
  [times[1], .9793,  .5282,-.0406], [.35, 1.32, -.04,-.075],
  [times[2], .9276, -.5434,-.1438], [.52,  .65,-1.108,-.157],
  [times[3],-.0164,-1.0603,-.1827], [.694,-.63,-1.081,-.143],
  [times[4],-.8420, -.4958,-.1112], [.861,-1.27, .015,-.04],
  [times[5],-.9598,  .6133, .0314], [1.035,-.632,1.134,.027],
  [times[6], .0347, 1.1852,-.0134], [1.202,.462,2.02,0],
  [1.28,0,3.65,0]
];
const last = times.length-1;
export const slopes = [-.20,-.19,-.39,-.16,.14,-.06,-1.48];
const pitch = [1.06,1.21,1.09,.95,1.16,1.26,.79];
const smooth = x => x<=0?0:x>=1?1:x*x*(3-2*x);
const mix = (a,b,u) => a+(b-a)*u;
function path(t,j) {
  let i=0;
  while(i<knots.length-2 && knots[i+1][0]<t)i++;
  const a=knots[i], b=knots[i+1], lo=knots[i-1]||a, hi=knots[i+2]||b;
  const span=b[0]-a[0], u=(t-a[0])/span;
  const f=(b[j]-lo[j])/(b[0]-lo[0]), g=i===knots.length-2?0:(hi[j]-a[j])/(hi[0]-a[0]);
  return mix(a[j],b[j],smooth(u))+span*u*(1-u)*((1-u)*f-u*g);
}
export class LunarContact {
  constructor(G,enemy,cen,yaw,radius,py) {
    this.G=G; this.e=enemy; this.c=cen; this.py=py; this.yaw=yaw; this.radius=radius;
    this.ax=Math.sin(yaw); this.az=Math.cos(yaw);
    const dragon=enemy.dragonActive&&enemy.dragon;
    const rig=dragon?null:(enemy.h||enemy.model)?.rig;
    this.bone=rig?.b?.('chest');
    this.recoilBones=rig?[rig.b?.('spine'),this.bone,rig.b?.('neck'),rig.b?.('clavR'),rig.b?.('clavL')]:[];
    this.point=enemy.pos.clone();
    if(dragon)dragon.getChestWorld(this.point);
    else if(this.bone)this.bone.getWorldPosition(this.point);
    else this.point.y+=enemy.hitHeight||1.14;
    this.size=this.bone?0:Math.max(0,(enemy.radius||0)-.42)*.8;
    this.lift=Math.max(-.12,this.point.y-py-1.04);
    this.age=-1;this.next=0;this.clock=0;this.contacts=0;
  }
  prepare(t) {
    this.restore();
    const {G,c,py,ax,az,point,size}=this,p=G.player;
    this.age+=G.rawDt;
    // Keep a short contact frame even when the display misses the exact
    // beat. The windows don't overlap and the shared clock never reverses.
    for(const at of times){
      const diff=t-at, d=Math.abs(diff);
      if(d<.067)t=at+Math.sign(diff)*Math.max(0,(d-.008)/.059)*.067;
    }
    if(this.next<times.length&&t>=times[this.next]){
      t=times[this.next++]; this.age=0;
    }
    this.clock=t;
    const x=path(t,1),z=path(t,2),end=smooth((t-times[last])/(1.28-times[last]));
    const r=Math.hypot(x,z),expand=1+size/Math.max(.4,r);
    const u=smooth(t/times[0])*(1-end);
    // Extend around a large target's surface, then meet the arena-safe exit.
    const X=x*expand, Z=z*expand+end*(this.radius-3.65-size);
    p.pos.set(mix(c.x,point.x,u)+ax*Z+az*X,py+u*this.lift+path(t,3),mix(c.z,point.z,u)+az*Z-ax*X);
    // Her normal idle breath pitches the torso by up to 1.6 degrees.
    // Brace as she closes and release smoothly into the landing sweep.
    this.breath=p.anim.breath;
    p.anim.breath*=1-u;
    p.anim.time=t-G.rawDt;
  }
  lens(side) {
    const {py,yaw,clock:t,G}=this,p=G.player;
    const u=t/1.28, end=smooth((t-1.126)/.154);
    const h=p.h.rig.root.position.y+p.pos.y-py;
    const phi=yaw+mix(1.47+.19*Math.sin(3.6*u-.6),side*.21,end);
    const portrait=Math.max(1,1.19/Math.max(.45,G.camera.aspect));
    const d=mix((4.13+.98*Math.cos(t*Math.PI*2.13+.35)**2+this.size)*portrait,3.45,end);
    const x=mix(this.point.x,p.pos.x,.46+.54*end),z=mix(this.point.z,p.pos.z,.46+.54*end);
    const y=mix(this.point.y-.09+.4*(h-this.lift),py+.92,end);
    const elevation=mix(-.29+1.71*Math.sin(Math.PI*u)**2,-.09,end);
    return {pos:[x+d*Math.sin(phi),y+elevation,z+d*Math.cos(phi)],tgt:[x,y,z],
      fov:mix(37.5+4*Math.sin(3.14*u),38,end),roll:mix(.107*Math.sin(t*8.3-1),.016*side,end)};
  }
  // Called after IK. The actual point on the blade drives the contact flash.
  contact(p) {
    const {G,point}=this;
    if(this.age!==0||this.contacts>=this.next)return;
    const i=this.next-1, reverse=i%2, finish=i===last;
    const radial=p.pos.clone().sub(point).setY(0).normalize();
    const hit=point.clone().addScaledVector(radial,this.size);
    const d=p.bladeTip.clone().sub(p.bladeBase);
    const f=hit.clone().sub(p.bladeBase).dot(d)/Math.max(.0001,d.lengthSq());
    const edge=p.bladeBase.clone().addScaledVector(d,Math.max(0,Math.min(1,f)));
    this.dist=edge.distanceTo(hit);this.contacts++;
    const normal=d.set(radial.z,slopes[i],-radial.x).normalize();
    if(reverse)normal.negate();
    const col=reverse?[1.84,1.19,2.46]:[.89,1.64,2.56];
    G.vfx.sparks(edge,normal,finish?24:14,{speed:5.65,spread:.84,size:.039,life:.18,color:col,grav:5});
    G.vfx.flare(edge,finish?1.2:.83,col,.084);
    G.vfx.cuts.strike(edge,Math.atan2(radial.x,radial.z),Math.atan(slopes[i]),finish?1.28:.77,
      reverse ? [.79,.41,1] : [.24,.79,1]);
    G.vfx.sparks(edge,normal.negate(),finish?12:6,{speed:4.4,spread:.46,size:.029,life:.17,color:[2.53,1.72,.86],grav:4});
    G.audio.sfx('hitHeavy',finish?1:reverse?.48:.66,pitch[i]);
    const gentle=G.cam.motionPref?.matches;
    if(!gentle)G.cam.shake(finish?.31:reverse?.095:.16);
    // Preserve both silhouettes. Only the lit edge prints through the ink.
    G.post.u.uImpact.value=gentle?0:finish?-.72:reverse?-.27:-.37;G.impactT=.033;
  }
  // A reversible visual stagger, even when the enemy's simulation is paused.
  recoil() {
    if(!this.next||this.age>=.142||!this.bone)return;
    const k=Math.sin(Math.PI*Math.sqrt(this.age/.142)),finish=this.next===times.length;
    const side=this.next%2?-1:1, kick=finish?.285:.142;
    // Let the cut travel through the torso instead of hinging only one bone.
    // The spine yields first, the chest takes the edge, and the neck counters
    // a little so the face remains readable. Everything is restored next tick.
    const turns=[[-.42,0,.48],[-.72,.11,1],[.15,-.07,-.28],[-.08,.36,.25],[-.06,.24,-.18]];
    this.saved=this.recoilBones.map(b=>b&&[b,b.quaternion.clone()]).filter(Boolean);
    for(let i=0;i<this.recoilBones.length;i++){
      const b=this.recoilBones[i];if(!b)continue;
      b.rotateX(k*kick*turns[i][0]);
      b.rotateY(side*k*kick*turns[i][1]);
      b.rotateZ(side*k*kick*turns[i][2]);
    }
    this.bone.updateMatrixWorld(true);
  }
  restore() {
    if(this.breath!==undefined){this.G.player.anim.breath=this.breath;this.breath=undefined;}
    if(this.saved){for(const [b,q] of this.saved)b.quaternion.copy(q);this.saved=null;this.bone.updateMatrixWorld(true);}
  }
}
