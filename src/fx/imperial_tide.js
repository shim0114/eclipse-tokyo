// The two edges of the warning stay on the hit radii. The water in
// between remains visible as light gathers over the Emperor's seal.
const T=THREE;
const tide=/* glsl */`
uniform vec3 radii; // inner, outer, arena
uniform vec3 beat;  // warning progress, seconds from impact, takeoff clock
`;
const palette=/* glsl */`
const vec3 scarlet=vec3(1.76,.038,.023), gold=vec3(2.36,1.13,.246);
float line(float x,float width){
  float aa=max(.0003,.64*fwidth(x));
  return (1.-smoothstep(max(0.,width-aa),width+aa,abs(x)))*min(1.,1.7*width/aa);
}
`;

const dialVS=tide+/* glsl */`
varying vec2 point;
void main(){
  point=position.xy*radii.z;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(point.x,0.,point.y,1.);
}`;
const dialFS=tide+palette+/* glsl */`
varying vec2 point;
void main(){
  float r=length(point),k=beat.x,t=beat.y,now=beat.z;
  float aa=max(.003,.6*fwidth(r));
  // Signed distance to the actual shore. Keep the whole refuge clear.
  float d=max(radii.x-r,r-radii.y);
  if(r>radii.z||d < -aa)discard;
  float coverage=smoothstep(-aa,aa,d);
  float inner=1.-step(radii.x,r);
  float span=mix(radii.z-radii.y,radii.x,inner);
  float u=d/span;
  float a=atan(point.y,point.x+.000001);
  float open=smoothstep(0.,.32,k),gather=smoothstep(.46,1.,k);
  float contact=step(0.,t)*exp(-11.*max(0.,t));
  float fade=1.-smoothstep(.141,.393,t);
  vec3 gilt=vec3(2.75,1.64,.53);

  // The red appears at full extent on the first frame. Light travels
  // through the engraving toward the two fixed rims until the strike.
  float front=d-span*(1.-k);
  float tideLight=exp(-1.88*abs(front));
  float charge=.44+.30*open+.27*gather+.72*tideLight;
  float rays=.5+.5*cos(48.*a+1.5*sin(16.*a)+.75*now);
  vec3 danger=vec3(.353,.007,.032)*(.88+.36*k+.28*gather+.18*rays);
  danger+=scarlet*(.124*exp(-2.8*d)+.12*tideLight+.28*contact);
  float sweep=line(front,.034)+.45*line(front-.138,.013);
  danger+=mix(scarlet,gold,.39+.39*gather)*sweep*smoothstep(.22,.81,r)*(1.-smoothstep(.943,1.,k));

  // A black sun at the centre of the seal, with a corona of long and
  // short rays. The petals around it echo the sixteen inlays in the sea.
  float sun=r/radii.x;
  danger*=.44+.56*smoothstep(.195,.252,sun);
  float corona=abs(sun-.243);
  float spokes=cos(16.*a-.54*now);
  float flare=.5+.5*cos(64.*a-2.16*now);
  float fire=exp(-corona*(19.-7.*spokes))*(.26+.44*flare+.21*spokes);
  float ray=abs(fract(a*5.092958-.172*now+.5)-.5);
  float sunburst=line(ray,.035)*(1.-smoothstep(.245,.48+.10*spokes,sun))*smoothstep(.216,.277,sun);
  danger+=inner*charge*(gilt*(fire+.81*sunburst+line(sun-.243,.012)+.36*line(sun-.295,.004))
          +scarlet*.17*exp(-7.*corona));
  // Fold the filigree into a single petal. A second, shorter arch grows
  // from the negative space left between each pair of golden leaves.
  float petal=abs(fract((a+.041*now)*2.546479+.5)-.5)*2.;
  float depth=mix(.98,.71,inner);
  float leaf=petal-.95*sin(3.14159*clamp(u/depth,0.,1.));
  float arch=1.-petal-.84*sin(3.14159*clamp(u/(.64*depth),0.,1.));
  float body=smoothstep(.01,.17,u)*(1.-smoothstep(depth-.08,depth,u));
  float vein=leaf+.128;
  float lace=line(leaf,.024)+.52*line(vein,.013);
  lace+=.73*line(arch,.021)*(1.-smoothstep(.48,.64,u/depth));
  lace+=.38*line(petal,.021)*(1.-smoothstep(.53,.74,u/depth));
  float wash=exp(-5.7*abs(leaf))+.42*rays*rays;
  danger+=body*charge*(gold*.38*lace+vec3(.227,.046,.009)*wash);

  // Small lunar crescents nested between the scallops and the gilt rim.
  float turn=a*.15915494;
  float arc=abs(fract(turn*16.+.5)-.5)*r*.392699;
  float minor=abs(fract(turn*128.+.5)-.5)*r*.049087;
  float size=min(.49,.046*r);
  vec2 moon=vec2(arc,d-.45-size*.77)/max(.02,size);
  float disc=length(moon),shadow=length(moon-vec2(0.,.50));
  float crescent=smoothstep(.95,1.055,shadow)*(1.-smoothstep(.92,1.04,disc));
  float star=1.-smoothstep(.33,.46,abs(moon.x)*1.58+abs(moon.y-.20)+abs(moon.x*(moon.y-.20))*6.);
  float necklace=(crescent+.71*star+.42*line(disc-1.22,.051))*smoothstep(2.,4.,r);
  float ticks=line(minor,.018)*line(d-.225,.093);
  float trim=.72*line(d-.128,.012)+.51*line(d-.355,.019)+.59*ticks;
  trim*=smoothstep(.7,3.1,r);
  float rim=line(d,.056)+.23*exp(-8.6*d);
  danger+=gilt*(rim*(.86+.38*gather)+charge*(.69*necklace+.62*trim));
  danger+=gold*(.51*line(r-radii.z+.091,.035)+contact*(.25+.93*exp(-6.*abs(d-13.*t))));
  gl_FragColor=vec4(danger,.71)*(fade*coverage);
}`;

// Before impact the crescents emit short rays and gold dust. The tall
// columns that replace them are drawn by EmperorRadiance.
function glints(){
  const p=[],seeds=[],ix=[];
  for(const s of [-1,1])for(let i=0;i<144;i++){
    const j=p.length/3;
    for(const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]){
      p.push(u,v,s);
      seeds.push(i*2.399963+s*.31,(i*.75487767+.17)%1,(i*.56984+.37)%1,i);
    }
    ix.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));
  g.setIndex(ix);return g;
}
const glintVS=tide+/* glsl */`
attribute vec4 seed; // angle, area fraction, height variation, index per shore
varying vec4 v;
varying vec2 point;
void main(){
  float lo=position.z<0.?0.:radii.y,hi=position.z<0.?radii.x:radii.z;
  float k=beat.x,now=beat.z,span=hi-lo;
  float glow=smoothstep(.01,.22,k)*(.57+.43*k);
  float h=seed.z;
  float a=seed.x+.035*now;
  float r=sqrt(mix(lo*lo,hi*hi,seed.y));
  float phase=fract(seed.y+now*(.51+.32*h));
  float life=4.*phase*(1.-phase);
  float y=phase*(.74+1.69*h)+.09;
  float w=.044+.083*h*h;
  y+=(2.*position.y-1.)*w*1.56;
  if(seed.w<48.){
    float side=mod(seed.w,3.)-1.;
    float major=1.-abs(side);
    a=floor(seed.w/3.)*.39269908+side*.051;
    float rim=position.z<0.?hi:lo;
    r=rim+position.z*min(.58*span,.45+.74*min(.49,.046*rim));
    // Keep the outer rays low, with a higher crown over the eclipse.
    if(position.z<0.&&major<.5){
      a+=.034*now;
      r=rim*.243;
      major=.46+.62*h;
    }
    float height=(.61+1.16*major)*(.87+.54*h)*(1.+1.04*k*k);
    y=position.y*height;
    w=min(.39*span,.14+.27*major+.052*h);
    life=(.42+.58*major)*(.84+.16*cos(a*5.+3.7*now));
  }
  vec2 right=normalize(vec2(viewMatrix[0][0]+.0001,viewMatrix[2][0]));
  point=vec2(cos(a),sin(a))*r+right*position.x*w;
  vec4 loc=modelViewMatrix*vec4(point.x,y,point.y,1.);
  float mask=smoothstep(3.4,7.,-loc.z)*smoothstep(1.1,4.8,span);
  v=vec4(position.xy,step(48.,seed.w),life*glow*mask);
  gl_Position=projectionMatrix*loc;
}`;
const glintFS=tide+/* glsl */`
varying vec4 v;
varying vec2 point;
void main(){
  float r=length(point);
  if(r>radii.z||(r>radii.x&&r<radii.y))discard;
  float x=abs(v.x),y=v.y;
  float glow=exp(-3.8*x-3.2*y)*(1.-y);
  float core=exp(-24.*x-3.4*y)*(1.-y);
  vec3 shaft=vec3(1.84,.81,.18)*(.71*glow+1.04*core);
  vec2 uv=abs(vec2(v.x,2.*y-1.));
  float halo=exp(-4.2*length(uv));
  float spark=max(0.,1.-uv.x-uv.y-9.*uv.x*uv.y);
  vec3 dust=vec3(3.9,2.6,.86)*(spark+.28*halo);
  gl_FragColor=vec4(mix(shaft,dust,v.z)*v.w,1.);
}`;

export class ImperialTide {
  constructor(scene){
    this.root=new T.Group();
    this.root.name='imperial-tide';
    this.root.visible=false;
    scene.add(this.root);
    this.radii=new T.Vector3();
    this.beat=new T.Vector3();
    const uniforms={radii:{value:this.radii},beat:{value:this.beat}};
    const add=(geometry,vertexShader,fragmentShader,order,premultiplied=false)=>{
      const material=new T.ShaderMaterial({
        uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
        extensions:{derivatives:true},side:T.DoubleSide,
        blending:premultiplied?T.CustomBlending:T.AdditiveBlending,
        blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
      });
      const mesh=new T.Mesh(geometry,material);
      mesh.frustumCulled=false;mesh.layers.set(1);mesh.renderOrder=order;
      this.root.add(mesh);
      return mesh;
    };
    add(new T.PlaneGeometry(2,2),dialVS,dialFS,12,true);
    this.glints=add(glints(),glintVS,glintFS,14);
  }
  show(f){
    const band=f?.band;
    if(!band||f.elapsed<band.warning)return this.hide();
    const age=f.elapsed-band.at;
    if(age>=.393)return this.hide();
    const progress=Math.min(1,(f.elapsed-band.warning)/Math.max(.001,band.at-band.warning));
    this.root.position.set(f.cx,f.groundY+.032,f.cz);
    this.radii.set(band.inner,band.outer,f.radius);
    this.beat.set(progress,age,f.elapsed);
    this.root.visible=true;
    this.glints.visible=age<0;
  }
  hide(){this.root.visible=false;}
  dispose(){
    this.hide();
    this.root.parent?.remove(this.root);
    for(const mesh of this.root.children){mesh.geometry.dispose();mesh.material.dispose();}
    this.root.clear();
  }
}
