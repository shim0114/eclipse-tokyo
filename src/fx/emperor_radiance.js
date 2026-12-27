// The whole formation is two draws. Every pair of instances carries its own
// centre, radius and time to impact. The tide borrows only the upper mesh.
const T=THREE;
const common=`
attribute vec4 seal;
attribute vec2 cue;
varying vec2 q;
varying vec3 beat;
varying vec3 world;
void main(){
  float t=seal.w;
  beat=vec3(t,clamp(1.+t/cue.x,0.,1.),cue.y);
  q=position.xy;
  vec3 p=vec3(seal.x,.052,seal.y);
`;
const project=`
  world=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const floorVS=common+`
  p.xz+=q*seal.z;
`+project;
const skyVS=common+`
  vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+vec3(.00001,0.,0.));
  q.y=q.y*.5+.5;
  p+=right*seal.z*q.x;p.y+=q.y*30.;
`+project;
const fs=`
varying vec3 beat;
varying vec2 q;
varying vec3 world;
uniform vec3 arena;
const vec3 vermilion=vec3(1.78,.038,.023),sun=vec3(2.47,1.26,.255),gold=vec3(1.9,1.28,.46),pearl=vec3(2.36,2.13,1.71);
float ink(float f,float w){
  float aa=max(.0003,.62*fwidth(f));
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(f));
}
`;
const floorFS=fs+`
void main(){
  float r=length(q),t=beat.x,k=beat.y;
  if(r>1.||distance(world.xz,arena.xy)>arena.z)discard;
  float theta=atan(q.y,q.x+.00001);
  float segment=abs(fract(theta*1.909859+.5)-.5);
  float rim=ink(r-.983,.016)+.37*ink(r-.904,.007);
  float crown=ink(r-.725-segment*.89,.012)*(1.-smoothstep(.16,.23,segment));
  float ticks=ink(segment-.405,.045)*ink(r-.946,.039);
  float iris=ink(r-.39-.25*abs(cos(theta*3.+k*.69)),.011);
  float sweep=.85*ink(r-.93*k,.014)+.29*exp(-19.*abs(r-.93*k));
  float ready=smoothstep(.62,1.,k);
  vec3 col=vermilion*(.149+.081*k+.11*ready+.51*exp(-14.*(1.-r))+.215*iris);
  col+=mix(vermilion,sun,.26*ready)*(rim+.37*crown+.61*ticks+.7*sweep);
  col*=1.-smoothstep(-.012,.062,t);
  if(t>=0.){
    float u=exp(-9.*t),shock=1.-exp(-24.*t);
    col+=pearl*(1.14*exp(-34.*abs(r-shock))+.42*rim)*u;
    col+=sun*(.62*crown+.83*iris+.64*exp(-1.5*r))*u;
  }
  gl_FragColor=vec4(col*(1.-smoothstep(.22,.47,t)),1.);
}`;
const skyFS=fs+`
void main(){
  float x=abs(q.x),y=q.y,t=beat.x,k=beat.y,id=beat.z;
  float h=max(t,0.),fade=(1.-smoothstep(.015,.46,h))*(1.-smoothstep(.42,.97,y));
  fade*=smoothstep(1.,6.5,length(cameraPosition-world));
  float d=max(.001,1.-smoothstep(.035,.46,h));
  float width=.034+.039*pow(k,5.)+step(0.,t)*(.62+.23*exp(-16.*h))*d;
  float r=x/width;
  float ripples=sin(28.*q.x+10.*y+id);
  float ribs=pow(.5+.5*cos(38.*r+.56*ripples+id),12.);
  float rain=fract(2.9*y+4.7*h+id+floor(q.x*31.)*.713);
  float vane=ink(r-.79-.046*cos(52.*y+16.*h+id),.012);
  float foot=exp(-y*61.);
  float gate=1.-smoothstep(.73,1.,r);
  vec3 c;
  if(t<0.){
    float streak=exp(-47.*abs(y-(1.-k)*.53));
    c=(gold*(.12+.45*k+.83*streak)+pearl*.11)*gate*smoothstep(.25,.97,k);
  }else{
    float flash=exp(-21.*h);
    c=pearl*(.74+1.12*flash)*exp(-12.*r);
    c+=gold*(.078+.188*flash+.19*ribs+.53*foot+.23*smoothstep(.83,1.,rain))*gate;
    c+=sun*(.44*vane+.122*ink(r-.94,.016));
    float sunburst=exp(-7.*x)*exp(-abs(y-.022)*113.);
    c+=pearl*(sunburst+foot*gate*.30);
  }
  gl_FragColor=vec4(c*fade,1.);
}`;
export class EmperorRadiance{
  constructor(scene,stage){
    this.root=new T.Group();this.root.visible=false;this.root.name='imperial-heaven';
    this.root.position.y=stage.groundY;scene.add(this.root);
    const capacity=48;
    this.seal=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage);
    this.cue=new T.InstancedBufferAttribute(new Float32Array(2*capacity),2).setUsage(T.DynamicDrawUsage);
    const pair=(vertexShader,fragmentShader,order)=>{
      const g=new T.InstancedBufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
      g.setIndex([0,1,2,2,1,3]);g.instanceCount=0;
      g.setAttribute('seal',this.seal);g.setAttribute('cue',this.cue);
      const uniforms={arena:{value:new T.Vector3(stage.cx,stage.cz,stage.arena)}};
      const m=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,extensions:{derivatives:true},
        side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
      const mesh=new T.Mesh(g,m);
      mesh.frustumCulled=false;mesh.layers.set(1);mesh.renderOrder=order;
      this.root.add(mesh);return g;
    };
    this.floor=pair(floorVS,floorFS,12);
    this.rays=pair(skyVS,skyFS,13);
  }
  pillar(i,x,z,r,age,lead){
    this.seal.setXYZW(i,x,z,r,age);
    this.cue.setXY(i,lead,(i*2.39996)%6.28318);
  }
  draw(n,withFloor){
    this.root.visible=n>0;
    this.floor.instanceCount=withFloor?n:0;
    this.rays.instanceCount=n;
    this.seal.needsUpdate=this.cue.needsUpdate=true;
  }
  show(waves,t){
    let n=0;
    for(const w of waves){
      if(!w.points||t-w.at>.47)continue;
      const age=Math.abs(t-w.at)<1e-8?0:t-w.at;
      for(const p of w.points)this.pillar(n++,p.x,p.z,p.r,age,w.at-w.warning);
    }
    this.draw(n,true);
  }
  // Only the impacts borrow Heaven's Pillars. The tide owns its floor,
  // warning and single radial hit, even between the individual beams.
  showTide({band,waves,elapsed,cx,cz,radius}){
    if(!band?.fired||elapsed-band.at>=.46){this.root.visible=false;return;}
    const {inner,outer,at,warning}=band,post=elapsed-at,lead=at-warning;
    // The next seal opens after .22s. Keep the initial flash, then
    // run the remaining fade out before the water changes sides.
    const tail=band===waves.at(-1)?0:Math.max(0,(post-.10)/.12);
    const age=post+.24*tail*tail;
    let n=0;
    const ring=(count,d,r,offset)=>{
      for(let i=0;i<count;i++){
        const a=(i+offset)*2*Math.PI/count;
        this.pillar(n++,cx+d*Math.sin(a),cz+d*Math.cos(a),r,age,lead);
      }
    };
    // Stagger the two circles so that the columns remain distinct from
    // the low combat camera. Keep even a narrow outer band inside the rim.
    this.pillar(n++,cx,cz,Math.min(1.78,inner),age,lead);
    if(inner>5)ring(inner>9?6:4,inner*.73,Math.min(1.54,inner*.24),.41);
    const width=radius-outer,r=Math.min(1.65,width*.5);
    if(width>9)ring(6,outer+width*.3,1.32,.21);
    ring(8,radius-Math.min(width*.5,2.6),r,.5);
    this.draw(n,false);
  }
  dispose(){
    this.root.parent?.remove(this.root);
    for(const o of this.root.children){o.geometry.dispose();o.material.dispose();}
    this.root.clear();
  }
}
