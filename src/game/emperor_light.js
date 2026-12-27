// The seals cast by the emperor live on the same clock as the hit test.
// Two instanced meshes share these timings, including during hit stop.
const T=THREE;
const vertex=`
varying vec2 surface;
varying float shell;
varying vec3 world;
void main(){
  surface=uv;
  shell=instanceMatrix[0][0];
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
  world=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const common=`
varying vec2 surface;
varying float shell;
varying vec3 world;
uniform float time,charge;
const float TAU=6.283185307;
const vec3 hot=vec3(3.4,.185,.052), amber=vec3(2.44,1.35,.408);
const vec3 ivory=vec3(3.,2.61,1.87), ice=vec3(.29,1.83,2.46);
float line(float d,float w){
  float a=max(fwidth(d)*.72,.0001);
  return 1.-smoothstep(max(0.,w-a),w+a,abs(d));
}
float hash(float n){return fract(sin(n*12.839)*14546.31);}
`;
// An etched solar seal on the water. For the final eclipse it extends
// outside the sanctuary, so the red field always matches both hit radii.
const ground=common+`
uniform float outer,inner,span,arena;
uniform vec2 center;
void main(){
  vec2 p=surface-.5;
  float r=length(p)*span;
  float a=atan(p.y,p.x);
  float strike=step(0.,time),fall=1.-smoothstep(.035,.51,time);
  float d=outer>0.?min(r-inner,outer-r):r-inner;
  float danger=1.-smoothstep(-.018,.018,d);
  float nearEdge=exp(-4.*abs(d));
  float run=cos(a*24.-4.*time);
  float tick=line(sin(a*48.+time*1.85),.097)*line(d+.138,.105);
  float star=line(r-inner*(.78+.115*cos(a*8.+time*1.55)),.013);
  float edge=line(d,.031)+.42*line(d+.264,.011)+.31*tick;
  vec3 col=mix(hot,ivory,strike)*(edge+.21*nearEdge);
  col+=mix(amber,ice,strike)*(.46*star+.18*line(d+.367+.083*run,.017));
  if(outer>0.){
    // The unlit band is bounded by two blue lines. Wavefronts converge
    // outside it as the pillar descends, never filling the sanctuary.
    float wave=fract(-d*.44+charge*2.65);
    col+=ice*(.95*line(d-.088,.018)+.45*nearEdge*step(.05,d));
    col+=mix(hot,amber,strike)*danger*(.093+.09*charge+.12*line(wave-.5,.046));
    col+=amber*line(d+(1.-charge)*inner,.037)*.6;

  }
  col+=amber*strike*danger*(.068+.34*nearEdge);
  col*=1.-smoothstep(arena,arena+.65,distance(world.xz,center));
  gl_FragColor=vec4(col,fall);
}`;
// A single thin descending thread becomes a column of rising filaments.
// Dissolve at the eye to keep the player readable inside the near wall.
const column=common+`
void main(){
  float h=surface.y;
  float pre=1.-step(0.,time);
  float seed=floor(surface.x*152.);
  float f=hash(seed),g=hash(seed+9.);
  float streak=fract(h*(1.15+f)+g+time*(pre*1.9-1.35));
  float spark=smoothstep(.62,1.,streak)*step(f,.31);
  float ray=pow(.5+.5*cos(TAU*surface.x*16.+2.*sin(h*4.+time*7.)),23.);
  float thread=line(fract(surface.x*32.+.14*sin(h*8.+time*4.))-.5,.026);
  float rim=exp(-h*58.);
  float fade=(1.-smoothstep(.025,.49,time))*(1.-smoothstep(.64,1.,h));
  float dist=distance(world,cameraPosition);
  fade*=smoothstep(1.,7.,dist);
  vec3 warn=(hot*.25+amber*.15)*(thread+.26*ray+spark*.21+rim*.33)*(.55+.61*charge);
  vec3 fire=amber*(ray*.16+spark*.51+thread*.21)+ice*(spark*.094+thread*.064);
  fire+=ivory*(.013+.20*rim+.148*exp(-max(0.,time)*21.));
  // Keep the rim a translucent veil; only the narrow spine burns white.
  if(shell>6.)fade*=.54;
  else if(shell<.25)fire+=ivory*.655;
  gl_FragColor=vec4(mix(fire,warn,pre),fade);
}`;
export class ImperialLight {
  constructor(scene){
    this.scene=scene;
    this.u={time:{value:0},charge:{value:0},inner:{value:1},outer:{value:0},
      span:{value:1},arena:{value:16},center:{value:new T.Vector2()}};
    this.matrix=new T.Matrix4();
    this.root=new T.Group();this.root.name='imperial-light';this.root.visible=false;
    scene.add(this.root);
    const make=(geo,fragmentShader)=>{
      const mat=new T.ShaderMaterial({uniforms:this.u,vertexShader:vertex,fragmentShader,
        extensions:{derivatives:true},transparent:true,blending:T.AdditiveBlending,depthWrite:false});
      const mesh=new T.InstancedMesh(geo,mat,10);
      mesh.frustumCulled=false;mesh.renderOrder=13;mesh.layers.set(1);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.root.add(mesh);
      return mesh;
    };
    this.floor=make(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),ground);
    this.rays=make(new T.CylinderGeometry(1,1,1,64,1,true).translate(0,.5,0),column);
  }
  show(zones,stage,elapsed,duration){
    const {u,floor,rays,matrix}=this;
    const first=zones[0];
    if(!first){this.hide();return;}
    this.root.visible=true;
    u.time.value=elapsed-duration;
    u.charge.value=Math.min(elapsed/duration,1);
    u.arena.value=stage.arena;u.center.value.set(stage.cx,stage.cz);
    u.outer.value=first.outer;u.inner.value=first.r;
    u.span.value=first.outer?stage.arena*4.2:first.r*2.3;
    let n=0;
    for(let i=0;i<zones.length;i++){
      const {origin,r,outer}=zones[i];
      const span=outer?u.span.value:r*2.3;
      // The regular seals are scaled copies. Their normalized radii agree
      // with the warning marks even when the satellite pillars are smaller.
      floor.setMatrixAt(i,matrix.makeScale(span,1,span).setPosition(origin));
      const post=Math.max(0,u.time.value);
      const size=u.time.value<0?.023+.109*u.charge.value**6:
        Math.max(.005,(.21+.64*Math.min(1,post*19))*(1-1.4*post));
      rays.setMatrixAt(n++,matrix.makeScale(r*size,32,r*size).setPosition(origin));
      if(post>0){
        const core=.065+r*size*.052;
        rays.setMatrixAt(n++,matrix.makeScale(core,36,core).setPosition(origin));
      }
      if(outer){
        const h=u.time.value<0?.35+1.3*u.charge.value**3:21;
        rays.setMatrixAt(n++,matrix.makeScale(outer,h,outer).setPosition(origin));
      }
    }
    floor.count=zones.length;rays.count=n;
    floor.instanceMatrix.needsUpdate=true;rays.instanceMatrix.needsUpdate=true;
  }
  hide(){this.root.visible=false;}
  dispose(){
    this.scene.remove(this.root);
    for(const m of [this.floor,this.rays]){m.dispose();m.material.dispose();m.geometry.dispose();}
  }
}
