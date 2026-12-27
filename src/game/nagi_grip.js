// A second contact for Nagi's heavy two-handed cuts. All hand coordinates
// here are in the sculpt's frame (+X fingers, +Y back, +Z thumb).
import { CH } from '../char/anim.js';
import { GRIP, digitsFor } from '../char/hands.js';

const V=()=>new THREE.Vector3(), Q=()=>new THREE.Quaternion();
const grip=V(),axis=V(),forward=V(),back=V(),pole=V(),wrist=V(),target=V(),shoulder=V();
const basis=new THREE.Matrix4(),desired=Q(),authored=Q(),inverse=Q();
const correction=V(),rightShoulder=V(),right=V(),bend=V(),rightQ=Q();
const weight=CH.indexOf('lg')*3;
const ease=(a,b,v)=>{const x=Math.min(1,Math.max(0,(v-a)/(b-a)));return x*x*(3-2*x);};

export class NagiGrip {
  constructor(h) {
    this.h=h;
    this.mesh=h.hands[1].mesh;
    this.bindInv=Q().setFromRotationMatrix(this.mesh.matrix).invert();
    this.open=this.mesh.geometry;
    this.gloves=h.hands.map(({set})=>{
      const {uFull,uBare}=set.uniforms;
      const old=[uFull.value,uBare.value];
      uFull.value=1;uBare.value=0;
      return ()=>{[uFull.value,uBare.value]=old;};
    });
    this.curl=new Curl(this.open);
    this.mesh.geometry=this.curl.geo;
  }
  sync(anim,dt) {
    const h=this.h,rig=h.rig,L=rig.limbs.armL;
    const amount=anim.pose[weight]+anim.add[weight];
    this.curl.set(ease(.33,.98,amount));
    if(amount<=.001){this.roll=0;return;}
    const t=ease(.05,.98,amount),sm=h.sword.group.matrixWorld;
    grip.fromArray(h.gripLocal).applyMatrix4(sm);
    axis.set(0,1,0).transformDirection(sm);
    forward.subVectors(grip,L.elbow).projectOnPlane(axis);
    if(forward.lengthSq()<.000001)forward.set(1,0,0).transformDirection(sm);
    // Leave room for the handle inside the palm, with the wrist behind it.
    forward.normalize().applyAxisAngle(axis,Math.atan2(-GRIP[1],GRIP[0]));
    back.crossVectors(axis,forward);
    desired.setFromRotationMatrix(basis.makeBasis(forward,back,axis));
    target.fromArray(GRIP).applyQuaternion(desired).multiplyScalar(-(rig.worldScale||1)).add(grip);
    L.e.getWorldPosition(wrist).lerp(target,t);
    L.u.getWorldPosition(shoulder);
    // Near the outer edge of the swing the animated point can exceed
    // the span of the left arm. Bring both wrists in together, retaining
    // the blade's rotation and the separation of the two contact points.
    const span=(L.lenU+L.lenL)*.9995*(rig.worldScale||1);
    if(wrist.distanceTo(shoulder)>span+.000001){
      const R=rig.limbs.armR;
      R.e.getWorldPosition(right);
      R.u.getWorldPosition(rightShoulder);
      R.e.getWorldQuaternion(rightQ);
      correction.subVectors(wrist,shoulder).clampLength(0,span).add(shoulder).sub(wrist);
      target.addVectors(right,correction).sub(rightShoulder).clampLength(0,span).add(rightShoulder);
      wrist.add(target).sub(right);
      bend.subVectors(R.elbow,rightShoulder).normalize();
      rig.solveLimb('armR',target,bend,rightQ);
      R.e.updateWorldMatrix(true,true);
    }
    pole.subVectors(L.elbow,shoulder).normalize();
    authored.copy(L.e.quaternion);
    rig.solveLimb('armL',wrist,pole,null);
    desired.multiply(this.bindInv).premultiply(inverse.copy(L.qLower).invert());
    L.e.quaternion.copy(authored).slerp(desired,t);
    // Pronation comes from the forearm. Rotate the cuff with the glove,
    // counter-rotating the wrist so its world-space contact does not move.
    const q=L.e.quaternion;
    axis.copy(L.e.position).normalize();
    const dot=q.x*axis.x+q.y*axis.y+q.z*axis.z;
    const roll=2*Math.atan2(dot*Math.sign(q.w),Math.abs(q.w));
    const goal=roll*.58*t;
    if(this.roll==null||!dt)this.roll=goal;
    else this.roll=goal+Math.max(-.22,Math.min(.22,(this.roll-goal)*Math.exp(-35*dt)));
    const twist=inverse.setFromAxisAngle(axis,this.roll*t);
    L.l.quaternion.multiply(twist);
    q.premultiply(twist.invert());
    L.e.updateWorldMatrix(true,true);
  }
  dispose() {
    this.mesh.geometry=this.open;
    this.curl.geo.dispose();
    this.gloves.forEach(restore=>restore());
  }
}

// Open and closed SDF meshes have different topologies. Skin the open
// surface to short arcs sampled along the actual sculpted finger centres.
// Each arc rotates before integration so fingertips follow the knuckles
// around the handle without shortening midway through the grasp.
const N=14;
const curve=d=>new THREE.CatmullRomCurve3(d.pts.map(p=>V().fromArray(p))).getSpacedPoints(N);
function chain(a,b){
  const src=curve(a),dst=curve(b);
  const segments=[];
  for(let i=0;i<N;i++){
    const start=src[i],delta=V().subVectors(src[i+1],start);
    const end=V().subVectors(dst[i+1],dst[i]);
    const turn=Q().setFromUnitVectors(delta.clone().normalize(),end.clone().normalize());
    segments.push({start,delta,turn,len:end.length()/delta.length(),rot:Q(),origin:V()});
  }
  return {src:src[0],dst:dst[0],segments};
}

class Curl {
  constructor(open) {
    this.geo=open.clone();
    this.source=open.attributes;
    this.amount=0;
    const closed=digitsFor('fist');
    this.digits=digitsFor('open').map((d,i)=>chain(d,closed[i]));
    const {position,aData}=this.source,p=V(),v=V();
    this.skin=[];
    for(let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i);
      // Keep the body of the glove fixed under the articulated plates.
      const w=ease(.0001,.012,aData.getX(i));
      if(!w) continue;
      let nearest=Infinity,bone,adjacent,blend;
      for(const digit of this.digits)for(let j=0;j<N;j++){
        const seg=digit.segments[j];
        v.subVectors(p,seg.start);
        const t=Math.min(1,Math.max(0,v.dot(seg.delta)/seg.delta.lengthSq()));
        const d=v.addScaledVector(seg.delta,-t).lengthSq();
        if(d<nearest){
          nearest=d;bone=seg;
          adjacent=digit.segments[t<.5?j-1:j+1]||bone;
          blend=Math.abs(t-.5);
        }
      }
      this.skin.push({i,w,bone,adjacent,blend});
    }
  }
  set(t) {
    if(t===this.amount)return;
    this.amount=t;
    const {position,normal}=this.geo.attributes,a=this.source;
    for(const digit of this.digits){
      const p=wrist.lerpVectors(digit.src,digit.dst,t);
      for(const b of digit.segments){
        b.rot.identity().slerp(b.turn,t);
        b.origin.copy(p);
        p.addScaledVector(target.copy(b.delta).applyQuaternion(b.rot),1+(b.len-1)*t);
      }
    }
    for(const {i,w,bone:b,adjacent:c,blend} of this.skin){
      wrist.fromBufferAttribute(a.position,i);
      pole.subVectors(wrist,c.start).applyQuaternion(c.rot).add(c.origin);
      target.subVectors(wrist,b.start).applyQuaternion(b.rot).add(b.origin).lerp(pole,blend).lerp(wrist,1-w);
      position.setXYZ(i,target.x,target.y,target.z);
      wrist.fromBufferAttribute(a.normal,i);
      pole.copy(wrist).applyQuaternion(c.rot);
      target.copy(wrist).applyQuaternion(b.rot).lerp(pole,blend).lerp(wrist,1-w).normalize();
      normal.setXYZ(i,target.x,target.y,target.z);
    }
    normal.needsUpdate=position.needsUpdate=true;
  }
}
