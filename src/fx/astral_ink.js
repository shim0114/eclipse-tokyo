// A single draw for each set of lunar markings. The outer arc, ink-brush
// streaks, suspended facets, and the edge facing the lens share the same clock.
const T=THREE, PI=Math.PI;
const across=new T.Vector3(),along=new T.Vector3(),perp=new T.Vector3(),M=new T.Matrix4();
let crescent,solar;
function ribbons(full){
  const p=[],idx=[],c=[];
  function P(r,a,z,u,v,w){p.push(r*Math.cos(a),r*Math.sin(a),z);c.push(u,v,w);}
  function quad(i){idx.push(i,i+1,i+2,i+2,i+1,i+3);}
  const N=full?168:88;
  for(let k=0;k<(full?8:11);k++){
    const a0=full?k*.34:-1.13+k*.075;
    const span=full?k===0?2*PI:k===1?PI*1.83:1.38+k*.477:2.17-k*.061;
    for(let j=0;j<=N;j++){
      const u=j/N,a=a0+span*u, wave=Math.sin(PI*u);
      const off=full?Math.sin(a*2+k)*k*.029:.023*k*wave*Math.sin(u*PI+k);
      const w=(full?(k<2?.006:.0024):(k===0?.039:.0026+.0007*(k%3)))*(.0005+Math.sqrt(wave));
      const r=full?1.08-.052*k+.063*Math.sin(k*1.52)*Math.cos(a*4-k*.7):1.076-.021*k+.011*Math.sin(k*1.97+u*4.3);
      const f=p.length/3;
      P(r-w,a,off,u,0,k);P(r+w,a,off,u,1,k);
      if(j<N)quad(f);
    }
  }
  const count=full?72:28;
  for(let i=0;i<count;i++){
    const a=(full?2*PI:1.88)*i/count-(full?0:1.24),k=i%6===0;
    const r=full?1.14:.98+Math.cos(i*6.11)*.18,sz=full?(k?.122:.038):.021+.032*(i%5)/5;
    const z=full?.074*Math.sin(i):.31*Math.cos(i*4.12);
    const start=p.length/3;
    P(r-sz,a,z,.09,.5,12);
    P(r,a-sz*.258,z,.414,0,12);
    P(r,a+sz*.258,z,.414,1,13);
    P(r+sz,a+(full?0:.049),z+sz*.62,.88,.5,13);
    quad(start);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aSig',new T.Float32BufferAttribute(c,3));g.setIndex(idx);
  return g;
}
function ink(full){
  if(full&&!solar)solar=ribbons(true);
  if(!full&&!crescent)crescent=ribbons(false);
  const m=new T.Mesh(full?solar:crescent,new T.ShaderMaterial({
    uniforms:{life:{value:0},tone:{value:new T.Vector3(.56,.42,1.68)},solar:{value:full?1:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
    attribute vec3 aSig;varying vec3 Q;
    uniform float life,solar;
    void main(){
      Q=aSig;vec3 p=position;float k=Q.z;
      float w=life*(2.-life), gem=step(11.5,k);
      float a=(w-.5)*mix(.82,1.17,solar)*(mod(k,2.)<.5||gem>.5?1.:-.43);
      float v=solar>.5?.965+.15*w:.84+.24*w;
      if(gem>.5){
        v+=life*mix(.37,.032,solar);
        a+=.16*life;p.z+=.071*sin(13.*p.x+life*6.);
      }
      p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy*v;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`
    varying vec3 Q;uniform vec3 tone;uniform float life,solar;
    void main(){
      float q=Q.x,edge=abs(Q.y-.5)*2.;
      float gem=step(11.5,Q.z);
      float mask=smoothstep(0.,.135,q)*(1.-smoothstep(.78,1.,q));
      float power=(1.-.72*edge)*mask;
      float gold=step(.5,mod(Q.z,3.))*(1.-step(1.5,mod(Q.z,3.)));
      vec3 c=mix(tone,vec3(1.75,.85,.31),gold);
      float peak=pow(max(0.,cos(q*12.56-life*10.+Q.z)),9.);
      c+=peak*vec3(.49,.79,1.);
      if(gem>.5)c+=vec3(.42,.36,.081);
      float show=smoothstep(.0,.106,life)*(1.-smoothstep(.55,1.,life));
      if(solar<.5)show*=1.-smoothstep(.27,.84,life-q*.24);
      gl_FragColor=vec4(c,power*show*mix(.76,.59,solar));
    }`}));
  m.frustumCulled=false;m.renderOrder=full?-106:77;m.visible=full;
  return m;
}
export function solarClock(){
  const m=ink(true);
  return {mesh:m,focus(view,u){
    m.quaternion.copy(view.quaternion);
    m.position.set(-.058,.246,-2.54).applyQuaternion(view.quaternion).add(view.position);
    m.rotateX(.32-.41*u);m.rotateY(.21*u-.13);m.rotateZ(-u*.51);
    m.scale.setScalar(.593+.22*u);
    m.material.uniforms.life.value=.068+.928*u;
  }};
}
export class Echoes {
  constructor(scene){
    this.cursor=0;this.slots=Array.from({length:6},()=>{const mesh=ink(false);scene.add(mesh);return {mesh,age:0,duration:1}});
  }
  clear(){for(const o of this.slots)o.mesh.visible=false;}
  spawn(point,normal,fwd,radius,duration,color,roll=0){
    perp.copy(normal).normalize();along.copy(fwd).addScaledVector(perp,-fwd.dot(perp));
    if(along.lengthSq()<.001)return;
    along.normalize();across.crossVectors(perp,along);
    const o=this.slots[this.cursor++%this.slots.length],m=o.mesh;
    m.position.copy(point);m.scale.setScalar(radius);m.quaternion.setFromRotationMatrix(M.makeBasis(along,across,perp));m.rotateZ(roll);
    m.visible=true;o.age=0;o.duration=duration;m.material.uniforms.life.value=0;
    m.material.uniforms.tone.value.fromArray(color);
  }
  step(dt){
    for(const o of this.slots)if(o.mesh.visible){
      o.age+=dt;const u=o.age/o.duration;
      o.mesh.visible=u<1;o.mesh.material.uniforms.life.value=Math.min(u,1);
    }
  }
}
