// The frame dimensions are in operating space, before applying the unit scale.
// Track, shoulder spacing, torso rise, arm links and shank length are independent.
// The control names used by the IK solver match the common animation channels.
const frames={
 trooper:[.097,.209,1.466,.298,.264,.986],
 elite:  [.102,.226,1.493,.308,.271,1.003],
 ninja:  [.088,.191,1.449,.310,.269,.991],
 shield: [.105,.222,1.466,.304,.265,.982],
 gunner: [.095,.202,1.461,.299,.276,.988],
 sniper: [.091,.196,1.476,.318,.281,1.013],
 heavy:  [.141,.303,1.476,.349,.326,.943]
};
const s=Math.SQRT1_2;

export function machineDef(type){
 const [track,shoulder,rise,upper,lower,socket]=frames[type];
 const rib=rise-.214;
 const bones=[
  ['root',null,[0,0,0]],
  ['hips','root',[0,socket+.026,0]],
  ['spine','hips',[0,socket+.124,-.009]],
  ['chest','spine',[0,rib,-.014]],
  ['neck','chest',[0,rise+.061,-.017]],
  ['head','neck',[0,rise+(type==='heavy'?.076:.112),type==='heavy'?.061:.004]],
  ['bellows','spine',[0,rib-.059,-.009]]
 ];
 for(const sign of [1,-1]){
  const side=sign===1?'L':'R';
  const shoulderSocket=[sign*shoulder,rise,-.015],
        elbow=[sign*(shoulder+upper*s),rise-upper*s,-.015],
        wrist=[sign*(shoulder+(upper+lower)*s),rise-(upper+lower)*s,-.015];
  const knee=[sign*track*.95,.115+(socket-.115)*.493,.018];
  bones.push(
   ['clav'+side,'chest',[sign*.036,rise+.014,-.012]],
   ['uarm'+side,'clav'+side,shoulderSocket],
   ['farm'+side,'uarm'+side,elbow],
   ['hand'+side,'farm'+side,wrist],
   ['thigh'+side,'hips',[track*sign,socket,0]],
   ['shin'+side,'thigh'+side,knee],
   ['foot'+side,'shin'+side,[sign*track,.115,-.018]],
   // Floating armour rides between two joint angles. It cannot turn the
   // underlying IK chain. Flexures share gradients on adjacent rings.
   ['vane'+side,'chest',[sign*shoulder*.56,rise-.043,-.118]],
   ['knee'+side,'thigh'+side,knee],
   ['elbow'+side,'uarm'+side,elbow],
   ['toe'+side,'foot'+side,[sign*track,.05,.08]]
  );
  for(let j=0;j<4;j++){
   const p=[wrist[0]+sign*(.063-.002*j),wrist[1]-.039,wrist[2]+.032-.021*j];
   bones.push(['digit'+j+side,'hand'+side,p],
              ['tip'+j+side,'digit'+j+side,[p[0]+sign*.005,p[1]-.032,p[2]]]);
  }
  bones.push(['thumb'+side,'hand'+side,[wrist[0]+sign*.026,wrist[1]-.017,wrist[2]+.042]]);
 }
 return bones;
}

const flat=new THREE.Quaternion();
const rot=new THREE.Quaternion();
const axis=new THREE.Vector3();
const clamp=u=>Math.min(1,Math.max(0,u));
export function driveFrame(o,dt){
 const r=o.rig;
 // The waist's flexible membrane follows half the bend of the ribs.
 r.b('bellows').quaternion.copy(flat).slerp(r.b('chest').quaternion,.49);
 // Low mass in the fingers leads the larger arm panel by a few frames.
 o.servoTime+=dt;
 const k=dt>0?-Math.expm1(-dt*18):1;
 const intent=clamp(o.chargeLevel);
 o.gripAmount+=(intent-o.gripAmount)*k;
 for(const sd of ['L','R']){
  const m=sd==='L'?1:-1;
  const swing=r.b('uarm'+sd).quaternion;
  // Link the two shoulder stabilisers to the elevation of the upper arm.
  axis.set(s*m,-s,0).applyQuaternion(swing);
  const lateral=axis.x*m;
  const fan=r.b('vane'+sd);
  fan.rotation.x=-.19*o.gripAmount+.047*Math.sin(o.servoTime*1.2+m*.65)-.053*axis.z;
  fan.rotation.z=m*(-.063-.249*o.gripAmount-.098*lateral);
  r.b('knee'+sd).quaternion.copy(flat).slerp(r.b('shin'+sd).quaternion,.5);
  r.b('elbow'+sd).quaternion.copy(flat).slerp(r.b('farm'+sd).quaternion,.5);
  const foot=r.b('foot'+sd);
  // Return toe to the road during push-off. Measure pitch relative to the
  // chassis so that the response is the same on every turning heading.
  rot.copy(r.b('hips').quaternion).multiply(r.b('thigh'+sd).quaternion)
   .multiply(r.b('shin'+sd).quaternion).multiply(foot.quaternion);
  const pitch=axis.set(0,0,1).applyQuaternion(rot).y;
  r.b('toe'+sd).rotation.x=Math.max(-.49,Math.min(.095,pitch*.82));
  const free=m===1&&!o.gripLocal&&o.type!=='shield';
  for(let j=0;j<4;j++){
   const flex=free?(.51-.063*j+.073*Math.cos(o.servoTime*2.4-.31*j))*(1-o.gripAmount):.047*(1-o.gripAmount);
   r.b('digit'+j+sd).rotation.z=flex*m;
   r.b('tip'+j+sd).rotation.z=flex*.76*m;
  }
  r.b('thumb'+sd).rotation.x=free?-.26*(1-o.gripAmount):-.026;
 }
 r.root.updateMatrixWorld(true);
}
