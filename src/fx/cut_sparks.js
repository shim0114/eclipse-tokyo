import { playerImpact, evadeWake } from './player_hits.js';
import { FootWake } from './foot_wake.js';
// Camera-facing strips, in world space. The same batch draws the cut at
// contact, the spray leaving it and the low streamlines behind a dodge.
// A fixed pool also bounds the cost of a dash through a packed wave.
const T = THREE, maxStrips = 448;
const vertexShader = /* glsl */`
attribute vec3 aTint;
varying vec2 vUv;
varying vec3 vTint;
void main(){
  vUv=uv; vTint=aTint;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
const fragmentShader = /* glsl */`
varying vec2 vUv;
varying vec3 vTint;
void main(){
  float s=max(0.,1.-abs(vUv.x));
  float w=vUv.y/(.16+.84*sqrt(s));
  float core=1./(1.+w*w*112.);
  float fire=max(0.,1.-abs(w));
  vec3 pearl=mix(vTint,vec3(max(vTint.r,max(vTint.g,vTint.b))),.53);
  vec3 c=vTint*(fire*fire*.49)+pearl*core*1.64;
  gl_FragColor=vec4(c*sqrt(s)*smoothstep(0.,.08,s),1.);
}`;
const V=()=>new T.Vector3(), axis=V(), cross=V(), a=V(), b=V(), away=V();
const gold=[1,.418,.059], hot=[1,.825,.40], ice=[.22,.81,1], lilac=[.61,.32,1];
const fract=x=>x-Math.floor(x);
export class CutSparks {
  constructor(scene){
    const g=new T.BufferGeometry(), idx=[];
    const attr=(name,size)=> {
      const buf=new T.BufferAttribute(new Float32Array(maxStrips*4*size),size);
      buf.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name,buf); return buf;
    };
    this.pos=attr('position',3); this.uv=attr('uv',2); this.tint=attr('aTint',3);
    for(let i=0;i<maxStrips;i++){
      const j=i*4;
      idx.push(j,j+1,j+2,j+2,j+1,j+3);
    }
    g.setIndex(idx);
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    this.mesh=new T.Mesh(g,mat);
    this.mesh.frustumCulled=false; this.mesh.layers.set(1); this.mesh.renderOrder=16;
    this.mesh.name='Cut and slipstream';
    scene.add(this.mesh);
    this.slots=Array.from({length:9},()=>({origin:V(),shade:[0,0,0]}));
    this.path={from:V(),to:V()};
    this.reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    this.steps=Array.from({length:14},()=>({pos:V()}));
    this.foot=V();
    this.wakes=new FootWake();
    this.clear();
  }
  clear(){
    this.mesh.visible=false;this.head=0;this.path.life=0;
    this.wakes.clear();
    this.stepHead=this.nSteps=this.progress=this.sinceStep=this.still=0;
    this.moving=false;
    for(const s of this.slots)s.life=0;
  }
  footfall(actor,dt,key){
    if(!this.reduced)this.wakes.sample(actor,dt,key);
  }
  strike(p,yaw,tilt,weight,tint,parry=false,kind=null,floor=0){
    const s=this.slots[this.head++%this.slots.length];
    s.origin.copy(p); s.age=0; s.life=.226+.066*weight;
    s.yaw=yaw; s.tilt=tilt; s.power=weight; s.parry=parry;
    s.kind=kind;
    if(kind){
      s.floor=floor; s.seed=(this.head*.612)%1;
      s.sin=Math.sin(yaw); s.cos=Math.cos(yaw);
      s.st=Math.sin(tilt); s.ct=Math.cos(tilt);
      if(parry)s.life=.395;
      if(kind==='slam')s.life=.43;
    }
    for(let i=0;i<3;i++)s.shade[i]=parry?gold[i]:tint[i];
  }
  glide(from,to,perfect,dodge=null){
    const p=this.path;
    p.from.copy(from); p.to.copy(to); p.life=.188;
    p.perfect=perfect; p.dodge=dodge;
  }
  // Record the actual course, including cornering, at 60 samples per
  // second. A frame can cross several knots or none at high refresh.
  surge(pos,yaw,strength,dt=1/60) {
    if(this.reduced || !(dt>0) || !(strength>0))return;
    const ds=this.foot.distanceTo(pos);
    if(!this.nSteps || ds>2.5 || this.still>.045 || dt>.1) {
      this.foot.copy(pos); this.sinceStep=1/60;
      this.nSteps=0;
    }
    this.moving=true; this.still=0;
    const distance=pos.distanceTo(this.foot);
    let s=1/60-this.sinceStep;
    for(;s<=dt+1e-8;s+=1/60){
      const pt=this.steps[this.stepHead++%this.steps.length];
      pt.pos.lerpVectors(this.foot,pos,Math.min(1,s/dt));
      pt.sin=Math.sin(yaw); pt.cos=Math.cos(yaw);
      pt.phase=this.progress+distance*s/dt;
      pt.power=Math.min(1,strength);
      this.nSteps=Math.min(this.steps.length,this.nSteps+1);
    }
    this.sinceStep=Math.max(0,1/60+dt-s);
    this.progress+=distance;
    this.foot.copy(pos);
  }
  paintSurge(dt) {
    if(!this.moving)this.still+=dt;
    this.moving=false;
    if(this.still>.204){this.nSteps=0;return;}
    if(this.nSteps<2)return;
    const pts=this.steps;
    for(let lane=0;lane<4;lane++){
      const side=lane%2?1:-1, outer=lane>1;
      for(let k=0;k<this.nSteps;k++){
        const p=pts[(this.stepHead-1-k)%pts.length];
        const f=(k/60+this.still)/.21;
        if(f>=1)break;
        const phase=p.phase*3.4+lane*.71;
        const lift=.5+.5*Math.sin(phase);
        const dx=side*(.13+.047*lift+(.32+.22*p.power)*f+(outer?.107:0));
        b.set(p.pos.x+dx*p.cos, p.pos.y+.072+.046*lift+f*(outer?.30:.063), p.pos.z-dx*p.sin);
        if(k){
          const power=(.34+.66*p.power)*(1-f)*(outer?.62*lift:1.16);
          this.strip(a,b,outer?.037:.068,outer?lilac:ice,power,2*f-1.15,2*f-1);
        }
        a.copy(b);
      }
    }
    // Let fine sparks peel away at regular intervals along the actual
    // route. No new sparks appear during a stop or camera-only motion.
    for(let k=1;k<this.nSteps;k++){
      const p=pts[(this.stepHead-1-k)%pts.length], next=pts[(this.stepHead-k)%pts.length];
      const seed=Math.floor(next.phase*3.2);
      if(seed===Math.floor(p.phase*3.2))continue;
      const f=(k/60+this.still)/.21, h=fract(seed*.618);
      if(f>=1)break;
      const side=(seed%2?1:-1), off=side*(.16+(.58+.36*h)*f);
      a.set(p.pos.x+off*p.cos,p.pos.y+.063+f*(.28+h*.24)-.25*f*f,p.pos.z-off*p.sin);
      const length=.36*(1-f)*(.41+h);
      b.set(a.x+(side*.6*p.cos-p.sin)*length,a.y+length*h*.3,a.z-(side*.6*p.sin+p.cos)*length);
      this.strip(a,b,.032,h>.67?hot:ice,(.41+.78*p.power)*(1-f),-.55,1,.25);
    }
  }
  // A strip has a separate camera-facing cross section from its trajectory.
  // Consecutive sections share texture coordinates for a continuous taper.
  strip(start,end,width,rgb,intensity,u=-1,v=1,endScale=1){
    if(this.count>=maxStrips || intensity<.009)return;
    axis.subVectors(end,start);
    cross.subVectors(this.eye,start).cross(axis);
    if(cross.lengthSq()<1e-9)return;
    cross.setLength(width);
    const i=this.count++*4;
    for(let j=0;j<4;j++){
      const p=j<2?start:end, sign=(j&1)?1:-1, size=sign*(j<2?1:endScale);
      this.pos.setXYZ(i+j,p.x+cross.x*size,p.y+cross.y*size,p.z+cross.z*size);
      this.uv.setXY(i+j,j<2?u:v,sign);
      this.tint.setXYZ(i+j,rgb[0]*intensity,rgb[1]*intensity,rgb[2]*intensity);
    }
  }
  // Strong contacts split the air behind the target. The wider scythes
  // sit on the far side of the hit plane so they cannot mask a close pose.
  breakaway(s,t,sx,sz) {
    const o=s.origin, w=s.power;
    const k=Math.min(1,t*1.56), expand=1-(1-k)**3;
    const power=(1-k)**1.4*(.48+.58*w);
    const tilt=s.tilt, cs=Math.cos(tilt), sn=Math.sin(tilt);
    away.subVectors(o,this.eye).normalize();
    const parry=s.parry;
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      for(let j=0;j<=12;j++){
        const u=j/12, v=u*2-1;
        // An open, broken rim for a deflection; narrower, asymmetric
        // hooked tails for cuts. Leave a negative space at the centre.
        const along=parry ? v*(.43+1.36*expand) :
          sign*(.19+1.36*u+.58*u*u)*(.36+.82*expand)*w;
        const off=sign*(parry ? (.33+.83*expand)*(1-.76*v*v) :
          (.035+.25*expand)*(.54+3.4*u*(1-u)-1.34*u*u));
        const side=cs*along-sn*off;
        b.set(o.x+sz*side,o.y+sn*along+cs*off,o.z-sx*side);
        b.addScaledVector(away,.24+.62*expand+.24*u);
        if(j){
          const profile=parry?1.13-.56*sign*v:.23+1.46*u;
          const width=(parry?.115:.106)*profile*(1-.48*k);
          this.strip(a,b,width,parry?(i?hot:gold):(i?ice:s.shade),power,
            v-1/6,v);
        }
        a.copy(b);
      }
    }
    // Spear-shaped fragments pull away from both ends of the blade.
    for(let j=0;j<8;j++){
      const side=j%2?1:-1;
      const h=fract(.618*j+.37), ang=tilt+(h-.5)*(parry?2.36:.84);
      const x=side*sz*Math.cos(ang), y=side*Math.sin(ang), z=-side*sx*Math.cos(ang);
      const r=(.38+expand)*(.86+1.26*h)*w;
      const d=r*(.34+.41*k);
      a.set(o.x+x*d,o.y+y*d,o.z+z*d).addScaledVector(away,.19);
      b.set(o.x+x*r,o.y+y*r,o.z+z*r).addScaledVector(away,.19+.54*h);
      this.strip(a,b,.118*(.52+h),parry?hot:j%3?ice:s.shade,1.02*power,-.64,1,.04);
    }
  }
  paintStrike(s) {
    const t=s.age/s.life, w=s.power, o=s.origin, c=s.shade;
    const sx=Math.sin(s.yaw),sz=Math.cos(s.yaw), col=s.parry?hot:ice;
    const pulse=Math.max(0,1-1.64*t);
    if(pulse>0) {
      // The long fracture cuts outwards first. Two finer lips separate
      // a beat later, leaving the silhouette visible between them.
      const reach=(.81+.99*w)*(1-.51*(1-Math.min(1,4.6*t))**3);
      for(let i=0;i<4;i++){
        const lip=i===1?-1:i===2?1:0;
        const r=reach*(i===0?1:i===3?.41:.67);
        const d=s.tilt+lip*(.049+.21*t)+(i===3?1.36:0), u=Math.cos(d), y=Math.sin(d);
        const dx=sz*u, dz=-sx*u, offset=lip*(.026+.34*t);
        a.set(o.x-dx*r-sz*y*offset,o.y-y*r+u*offset,o.z-dz*r+sx*y*offset);
        b.set(o.x+dx*r-sz*y*offset,o.y+y*r+u*offset,o.z+dz*r+sx*y*offset);
        this.strip(a,b,(i===0?.073:i===3?.043:.023)*(.63+.41*w)*(.46+.54*pulse),
          i===1||i===3?col:c,pulse*(i===0?1.47:i===3?.69:.62));
      }
    }
    // Paired fans with slightly staggered breakaway. Travel and falling
    // embers depend on age, never on how many frames the impact lasted.
    const count=Math.round(8+10*w);
    for(let i=0;i<count;i++){
      const h=fract(i*.618+.17), seed=fract(i*.38113+i*i*.057+.42);
      const k=(t-seed*.12)*(1+.65*h);
      if(k<=0||k>=1)continue;
      const phi=s.tilt+(i%2?Math.PI:0)+(seed-.5)*(i%3===0?2.7:1.18);
      const side=Math.cos(phi), y=Math.sin(phi)+.16;
      const depth=(h-.5)*1.32;
      const dx=sz*side+sx*depth,dz=-sx*side+sz*depth;
      const r=(.55+1.77*h)*(.56+.5*w)*(1-(1-k)**2);
      const tail=Math.max(.005,r-(.134+.54*seed)*(1-k));
      a.set(o.x+dx*tail,o.y+y*tail-.35*k*k,o.z+dz*tail);
      b.set(o.x+dx*r,o.y+y*r-.46*k*k,o.z+dz*r);
      this.strip(a,b,.011+.029*(1-k)*h,i%4===0?hot:i%3?c:col,(.56+.68*seed)*(1-k));
    }
    if(!this.reduced && t<.64 && w>=1 && this.emphases<2){
      this.emphases++;
      this.breakaway(s,t,sx,sz);
    }
  }
  paintPath(p){
    if(p.dodge!==null){evadeWake(this,p);return;}
    const dx=p.to.x-p.from.x, dz=p.to.z-p.from.z, len=Math.hypot(dx,dz);
    if(len<.09)return;
    const sx=dz/len,sz=-dx/len, fade=p.life/.188, start=.49*(1-fade);
    // Trace the distance actually travelled, including a wall-clipped dodge.
    for(let lane=0;lane<(this.reduced?4:9);lane++){
      const side=lane%2?1:-1, main=lane<2;
      const lo=start+(lane%3)*.073, hi=1-(lane%4)*.043;
      const h=lane<4?.08:.22+.21*(lane-4);
      for(let i=0;i<=9;i++){
        const f=i/9, t=lo+(hi-lo)*f, swell=4*t*(1-t);
        const off=side*(.135+(.194+lane*.027)*swell+(1-fade)*.26+.063*Math.cos(5*t+lane));
        const y=h+(lane<4?.066:.14)*Math.sin(4*t+.7*lane)+.12*(1-fade);
        b.set(p.from.x+t*dx+sx*off,p.from.y+y,p.from.z+t*dz+sz*off);
        if(i)this.strip(a,b,main?.045:.022,p.perfect?hot:(lane%3?ice:lilac),
          fade*(main?.8:.42),2*(i-1)/9-1,2*f-1);
        a.copy(b);
      }
    }
  }
  step(dt,camera){
    this.count=this.emphases=0; this.eye=camera.position;
    // Newest hits always get first choice of the fixed strip budget.
    for(let i=0;i<this.slots.length;i++){
      const s=this.slots[(this.head+this.slots.length-1-i)%this.slots.length];
      if(!s.life)continue;
      if(s.kind)playerImpact(this,s); else this.paintStrike(s);
      s.age+=dt;
      if(s.age>=s.life)s.life=0;
    }
    if(this.path.life>0){this.paintPath(this.path);this.path.life-=dt;}
    if(this.nSteps)this.paintSurge(dt);
    this.wakes.draw(this,dt);
    const m=this.mesh;
    m.visible=this.count>0;
    if(!m.visible)return;
    m.geometry.setDrawRange(0,this.count*6);
    for(const attr of [this.pos,this.uv,this.tint]){
      attr.updateRange.count=this.count*4*attr.itemSize; attr.needsUpdate=true;
    }
  }
}
