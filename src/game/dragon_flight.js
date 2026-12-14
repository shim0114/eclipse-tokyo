// 紫電天翔. Timings are fractions of the same clip used by the skeleton.
// Keep the footprint on the floor. Only the rig lifts the dragon's weight.
export const FLIGHT = Object.freeze({ duration:4.2, lift:.115, lock:.43, land:.8 });
const clamp = t => Math.max(0,Math.min(1,t));
const ease = t => { t=clamp(t); return t*t*(3-2*t); };
const delta = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
const direction = (a,b,fallback) => a.distanceToSquared(b)<.0001 ? fallback : Math.atan2(b.x-a.x,b.z-a.z);
const {lift,lock,land} = FLIGHT;
const coast = .65; // speed entering the glide, before accelerating into the dive

// Two Beziers share an apex tangent. The player can change the destination
// until the second wingbeat without changing any frame already shown.
export class DragonFlight {
 constructor(start,initialTarget,initialYaw,stage,sign=1){
  this.stage=stage;
  this.start=start.clone();
  this.start.y=stage.groundY;
  this.target=this.inside(initialTarget.clone());
  this.initialYaw=initialYaw;
  const dir=direction(start,this.target,initialYaw),sx=Math.cos(dir),sz=-Math.sin(dir);
  // Take the longer side whenever the other wing would meet the wall.
  const bias=(stage.cx-start.x)*sx+(stage.cz-start.z)*sz;
  this.sign=Math.abs(bias)>2 ? Math.sign(bias) : sign;
  const apex=this.start.clone().lerp(this.target,.21);
  apex.x+=sx*this.sign*6.2;apex.z+=sz*this.sign*6.2;
  this.apex=this.inside(apex,1.65);
  const tangent=this.target.clone().sub(this.apex).normalize();
  this.riseControl=apex.clone().addScaledVector(tangent,-1.27);
  this.glideControl=apex.clone().addScaledVector(tangent,1.27*(land-lock)/(lock-lift)/coast);
  this.riseYaw=initialYaw+delta(initialYaw,direction(this.start,this.riseControl,dir));
  this.glideYaw=this.riseYaw+delta(this.riseYaw,direction(this.apex,this.target,dir));
  this.lock(this.target);
 }
 inside(point,inset=0){
  const {cx,cz,groundY,arena}=this.stage,dx=point.x-cx,dz=point.z-cz;
  const scale=Math.min(1,Math.max(4,arena-6.2-inset)/(Math.hypot(dx,dz)||1));
  return point.set(cx+dx*scale,groundY,cz+dz*scale);
 }
 lock(target){
  this.inside(this.target.copy(target));
  this.turn=delta(this.glideYaw,direction(this.apex,this.target,this.glideYaw));
 }
 sample(p,outPos){
  const rise=clamp((p-lift)/(lock-lift)),glide=clamp((p-lock)/(land-lock));
  const t=p<lock ? rise : glide*(coast+(1-coast)*glide*glide),u=1-t;
  if(p<lock){
   outPos.copy(this.start).multiplyScalar(u*u*(1+2*t))
    .addScaledVector(this.riseControl,3*u*t*t).addScaledVector(this.apex,t*t*t);
  }else{
   outPos.copy(this.apex).multiplyScalar(u*u*u)
    .addScaledVector(this.glideControl,3*u*u*t).addScaledVector(this.target,t*t*(1+2*u));
  }
  const into=ease((p-.08)/.19),around=ease((p-.205)/.257),commit=ease(glide/.57);
  const yaw=this.initialYaw+(this.riseYaw-this.initialYaw)*into+(this.glideYaw-this.riseYaw)*around+this.turn*commit;
  // Roll into the upward stroke, reverse the bank to round the arc, level
  // before the feet strike. Positive bank lifts the wing on local -X.
  const bank=this.sign*(.64*into-1.58*ease((p-.224)/.124)+.94*ease((p-.372)/.21))
   +Math.sin(this.turn)*.59*Math.sin(Math.PI*ease(glide/.72));
  return {yaw,bank};
 }
}
