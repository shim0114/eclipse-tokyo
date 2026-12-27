// World-space threads sampled from the posed rig. A thrust barely rotates
// its blade, so the usual swept blade quad alone can become edge-on.
const V=()=>new THREE.Vector3();
const schools={
 water:   [[.10,.99,1.24],[1.1,2.15,2.02],.253,.096,1.40],
 scarlet: [[1.65,.081,.27],[2.45,1.46,.84],.23,.121,.58],
 power:   [[1.03,.06,1.42],[2.34,.99,2.65],.287,.163,.37],
 astral:  [[.49,.49,1.62],[2.33,1.9,.97],.314,.085,1.05],
 moon:    [[1.41,.13,.43],[2.4,1.35,.85],.223,.095,.67]
};
const NUM=46;
// Interpolate the two endpoints independently. Even on a short thrust the
// width of the stroke no longer depends on how often the rig was sampled.
function curve(v,a,b,c,d,t){
 const s=1-t,x=t*t;
 return v.copy(a).multiplyScalar(-.5*t*s*s)
  .addScaledVector(b,1-2.5*x+1.5*t*x)
  .addScaledVector(c,.5*t+2*x-1.5*t*x)
  .addScaledVector(d,-.5*x*s);
}
const vert=`
attribute vec3 aInfo;
attribute vec3 aN;
uniform float uTime,uLife,uWidth;
varying vec3 vQ;
void main(){
 float age=clamp((uTime-aInfo.x)/uLife,0.,1.);
 vec3 line=normalize(aN+vec3(.000001));
 vec3 across=cross(line,normalize(cameraPosition-position));
 across/=max(length(across),.025);
 float outer=aInfo.z;
 vec3 p=position+across*uWidth*uv.y*(1.-age*.54)*(1.-outer*.71);
 p.y+=age*age*(.09+outer*.18);
 vQ=vec3(age,uv.y,aInfo.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const frag=`
uniform vec3 uCol,uEdge;
varying vec3 vQ;
void main(){
 float age=vQ.x, w=abs(vQ.y), d=vQ.z;
 float spark=pow(.5+.5*cos(d*22.-age*7.),12.);
 float core=exp(-108.*w*w);
 float silk=exp(-10.*w*w)+.43*exp(-100.*pow(abs(w-.46-.093*sin(d*10.-age*9.)),2.));
 float fade=(1.-smoothstep(.16,1.,age))*smoothstep(0.,.06,d);
 vec3 c=(.53+.22*spark)*uCol*silk+uEdge*core*(.59+.56*spark);
 gl_FragColor=vec4(c,fade*(1.-.34*age));
}`;

export class StrokeWake {
 constructor(boss){
  this.b=boss;
  const key=this.key=boss.forms?.kind||'moon';
  const [base,edge,life,width,coil]=schools[key]||schools.moon;
  this.edge=edge;this.base=base;this.life=life;this.coil=coil;this.now=0;
  this.leading=V();this.trailing=V();this.axis=V();this.prior=V();this.track=[];this.pool=Array.from({length:NUM},()=>({a:V(),b:V(),t:0,d:0}));
  this.tmp=V();this.up=V();this.normal=V();this.tangent=V();this.p=V();this.foot=V();
  const g=new THREE.BufferGeometry(), ix=[],uv=[];
  for(let j=0;j<3;j++)for(let i=0;i<NUM;i++){
   const a=(NUM*j+i)*2;
   uv.push(0,-1,0,1);
   if(i+1<NUM)ix.push(a,a+1,a+2,a+1,a+3,a+2);
  }
  g.setIndex(ix);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  for(const key of ['position','aN','aInfo'])g.setAttribute(key,new THREE.BufferAttribute(new Float32Array(NUM*18),3).setUsage(THREE.DynamicDrawUsage));
  const mat=new THREE.ShaderMaterial({uniforms:{uTime:{value:0},uLife:{value:life},uWidth:{value:width},
   uCol:{value:new THREE.Vector3(...base)},uEdge:{value:new THREE.Vector3(...edge)}},
   vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  const m=this.root=new THREE.Mesh(g,mat);
  m.visible=false;m.name='duel-thread-'+key;m.layers.set(1);m.renderOrder=12;m.frustumCulled=false;
  boss.G.scene.add(m);
 }
 clear(){this.root.visible=false;while(this.track.length)this.pool.push(this.track.pop());this.keyframe=null;}
 update(dt,swing){
  const b=this.b,t=this.track,m=this.root,s=b.art?.step;
  if(!b.alive||b.dragonActive||b.h.bladeOn<.4||b.G.cinematic||b.state==='wait'||b.state==='broken'){this.clear();return;}
  if(dt<=0)return;
  this.now+=dt;
  while(t.length&&t[0].t<this.now-this.life)this.pool.push(t.shift());
  const draw=s?!s.feint && !s.actor && (s.swung||s.burstDone>0):swing;
  if(draw){
   const k=s||b.anim.cur;
   if(k!==this.keyframe){this.clear();this.keyframe=k;}
   let last=t[t.length-1];
   if(last && last.b.distanceToSquared(b.bt)>11){this.clear();last=null;}
   const dist=last?last.b.distanceTo(b.bt):.05;
   if(!last || dist>.012 || this.now-last.t>.027){
    if(!this.pool.length)this.pool.push(t.shift());
    const sample=this.pool.pop();
    sample.a.copy(b.bb);sample.b.copy(b.bt);sample.t=this.now;sample.d=(last?.d||0)+dist;
    t.push(sample);
   }
   if(s&&s!==this.planted && (s.landed||s.age>=s.wind-.005)){
    this.planted=s;
    const fx=b.G.vfx;
    this.up.subVectors(b.bt,b.bb).normalize();
    fx.sparks(b.bt,this.up,this.key==='power'?14:7,{speed:4.3,life:.29,spread:.88,grav:this.key==='astral'?-1:4,color:this.edge,size:.038});
    if(s.thrust||s.burstDone>.46||s.leap){
     b.h.rig.b('footL').getWorldPosition(this.foot);
     this.foot.y=b.G.stage.groundY+.049;
     if(this.key==='water'||this.key==='astral')fx.ring(this.foot,.055,.68,this.base,.25);
     if(this.key!=='astral')fx.sparks(this.foot,this.up.set(-Math.sin(b.yaw),.35,-Math.cos(b.yaw)),9,{speed:3.5,life:.29,color:this.base,grav:5,size:.035});
    }
   }
  }
  m.visible=t.length>1;
  if(!m.visible)return;
  const A=m.geometry.attributes;
  m.material.uniforms.uTime.value=this.now;
  for(let i=0;i<NUM;i++){
   const x=i/(NUM-1)*(t.length-1),id=Math.min(t.length-2,Math.floor(x)),u=x-id;
   const a=t[Math.max(0,id-1)],b=t[id],c=t[id+1],d=t[Math.min(t.length-1,id+2)];
   const tip=curve(this.leading,a.b,b.b,c.b,d.b,u);
   const base=curve(this.trailing,a.a,b.a,c.a,d.a,u);
   const clock=b.t+(c.t-b.t)*u,dist=b.d+(c.d-b.d)*u;
   const dir=this.tangent.subVectors(c.b,a.b).lerp(this.axis.subVectors(d.b,b.b),u).normalize();
   const up=this.up.subVectors(tip,base).normalize();
   const n=this.normal.crossVectors(dir,up);
   if(n.lengthSq()<.018)n.set(dir.z,0,-dir.x);
   if(i>0 && n.dot(this.prior)<0)n.negate();
   n.normalize();this.prior.copy(n);this.tmp.crossVectors(n,dir).normalize();
   const angle=dist*this.coil*3.8, rad=.04+.062*this.coil;
   for(let j=0;j<3;j++){
    const p=this.p.copy(tip);
    if(j){
     const side=j===1?1:-1;
     p.lerp(base,.24*j).addScaledVector(n,side*rad*Math.cos(angle)).addScaledVector(this.tmp,side*rad*Math.sin(angle));
    }
    for(let z=(j*NUM+i)*2,k=z+2;z<k;z++){
     A.position.setXYZ(z,p.x,p.y,p.z);
     A.aInfo.setXYZ(z,clock,dist,Math.min(1,j));
     A.aN.setXYZ(z,dir.x,dir.y,dir.z);
    }
   }
  }
  A.position.needsUpdate=A.aN.needsUpdate=A.aInfo.needsUpdate=true;
 }
 dispose(){this.b.G.scene.remove(this.root);this.root.geometry.dispose();this.root.material.dispose();}
}
