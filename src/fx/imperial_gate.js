// The Emperor's recall. The two ephemerides meet at his breastplate on the
// same beat the actor leaves the scene. All movement is a function of that
// clock, including the sparks, so the cue can be replayed or sampled offline.
const T=THREE;
const flash=.6016;
const palette=`
uniform float beat;
varying vec2 v;
const vec3 jade=vec3(.115,1.42,1.86),amber=vec3(2.4,1.39,.45),pearl=vec3(2.5,2.76,2.88);
float line(float d,float w){
  float a=max(.0002,.64*fwidth(d));
  return 1.-smoothstep(max(0.,w-a),w+a,abs(d));
}
`;

// Two thin annuli, physically encircling the body. The far arcs disappear
// behind the robe, with a deliberate difference in the tilt of the orbits.
function orbits(){
  const p=[],ix=[],steps=108;
  for(const s of [-1,1])for(let i=0;i<=steps;i++){
    const j=p.length/3;
    p.push(i/steps,0,s,i/steps,1,s);
    if(i<steps)ix.push(j,j+1,j+2,j+1,j+3,j+2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(ix);return g;
}
const orbitVS=`
uniform float beat;
varying vec2 v;
varying float side;
void main(){
  side=position.z;
  float t=beat+.6016;
  float approach=smoothstep(.036,.6016,t);
  float release=smoothstep(0.,.39,beat);
  float a=position.x*6.2831853+side*(.18+t*1.08+approach*.71+release*.86);
  v=position.xy;
  float rise=smoothstep(0.,.22,t);
  float radius=2.54+.41*side+.82*(1.-approach)+release*3.8;
  vec2 xz=vec2(sin(a),cos(a))*(radius+(v.y-.5)*.76)*(.78+.22*rise);
  float tilt=(1.-.86*approach+.71*release)*side*(.106*xz.x+.087*xz.y);
  float y=5.37+side*(3.44*(1.-approach)+.19+release*2.7)+tilt;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(xz.x,y,xz.y+.52,1.);
}`;
const orbitFS=palette+`
varying float side;
void main(){
  float t=beat+.6016,y=v.y,x=v.x;
  float power=smoothstep(.01,.23,t)*(1.-smoothstep(.017,.37,beat));
  float reveal=smoothstep(0.,.16,smoothstep(.0,.32,t)*1.2-abs(fract(x*3.)-.5)*2.);
  float d=abs(fract(12.*x+.5)-.5);
  float glint=abs(fract(72.*x+.5)-.5);
  float diamond=line(d*4.8+abs(y-.49)-.368,.038)*(1.-smoothstep(.078,.093,d));
  float cut=smoothstep(.064,.089,d);
  float rim=line(y-.68,.023)+.6*line(y-.811,.012)+.74*line(y-.303,.021);
  float ribs=line(glint,.045)*line(y-.476,.081);
  float needle=line(d,.009)*line(y-.48,.43);
  float feather=exp(-13.*abs(y-.68));
  vec3 pigment=mix(jade,amber,.48+.39*side);
  vec3 col=pigment*(cut*(rim+.72*ribs)+.27*feather);
  col+=mix(amber,pearl,.27)*(diamond+needle);
  gl_FragColor=vec4(col*power*reveal,1.);
}`;

// A camera-facing gate with its pivot in world space. Only the very brief
// veil at contact uses coverage. Everything else adds light to the scene.
const seamVS=`
varying vec2 v;
void main(){
  v=position.xy;
  vec4 centre=modelViewMatrix*vec4(0.,5.37,.62,1.);
  centre.xy+=v;
  gl_Position=projectionMatrix*centre;
}`;
const seamFS=palette+`
void main(){
  float t=beat+.6016,x=abs(v.x),y=abs(v.y),r=length(v);
  float open=smoothstep(.054,.48,t);
  float snap=smoothstep(-.126,-.012,beat);
  float flash=smoothstep(-.052,-.008,beat)*(1.-smoothstep(.012,.088,beat));
  float fade=1.-smoothstep(.106,.51,beat);
  float iris=1.-smoothstep(.012,.25,beat);
  float shaft=(.012+.024*open+.238*snap)*iris+.009;
  float fall=1.-smoothstep(2.4,8.4,y);
  float along=1.-smoothstep(.2,1.,y/(.30+9.*open));
  float width=shaft*(.85+.29*cos(1.11*v.y+t*8.1));
  float edge=x/(.48*width+.002);
  float ray=exp(-edge);
  float body=exp(-x/(.16+1.69*snap*iris));
  float gleam=exp(-12.*abs(x-width*1.47));
  vec3 c=jade*(.10*body+.43*gleam+.66*ray)+pearl*(.91*ray);
  c*=open*fade*along*fall;
  // Narrow fluted light that fans out, then folds into the vertical line.
  float u=v.x/(.57+.79*iris);
  float pipes=pow(.5+.5*cos(33.*u+.44*sin(15.*u+t*10.)),9.);
  float ribbons=pow(.5+.5*cos(9.8*u),5.);
  float sector=1.-smoothstep(.0,2.48,abs(u));
  c+=mix(jade,amber,.23)*sector*(.22*pipes+.11*ribbons)*fall*snap*iris;
  // A thin lunar dial crosses the seam. Its inner arc describes the
  // crescent of the sovereign's staff. The escaping ring opens to the sea.
  float release=1.-exp(-8.*max(beat,0.));
  float radius=.29+.70*open+4.76*release;
  float arc=abs(length(v-vec2(.204,.036)*radius)-radius*.924);
  float theta=atan(v.y,v.x+.00001)+.86*beat;
  float knots=abs(fract(theta*1.909859+.5)-.5);
  float glyph=abs(r-radius)+knots*.79;
  float band=line(glyph-.124,.012)+line(knots,.015)*line(r-radius,.23);
  float ring=line(r-radius,.012)+.55*line(r-radius*.938,.007);
  float moon=line(arc,.015)*smoothstep(.08,.24,-v.x/radius);
  float corona=exp(-9.*abs(r-radius));
  float seal=smoothstep(.183,.447,t)*(1.-smoothstep(-.03,.28,beat));
  c+=seal*(amber*(band*.62+moon+.24*corona)+jade*(ring*.77+.19*corona));
  float flare=smoothstep(-.21,-.009,beat)*(1.-smoothstep(.018,.267,beat));
  c+=amber*(exp(-y*49.)+.38*exp(-y*8.))*exp(-.47*x)*flare;
  c+=pearl*exp(-r*3.7)*(.34*open*fade+2.7*flare);
  // The feather tips extend past the edge of the close shot. Coverage
  // reaches the corners for a single white-gold pulse on the cut.
  vec3 veil=mix(vec3(.007,.114,.193),vec3(.71,.46,.23),exp(-.68*x));
  float spokes=pow(max(0.,1.-knots*2.),19.);
  float glimmer=.046*pow(.5+.5*sin(56.*theta-3.*beat),8.);
  c+=flash*(veil+pearl*(.42*exp(-2.4*y)+.74*exp(-1.08*x))
          +(.47*spokes+glimmer)*mix(amber,jade,.34)*exp(-.21*r));
  gl_FragColor=vec4(c,flash);
}`;

// Staggered, deterministic lights, pulled in before the cut and released
// in a climbing fan afterwards. A single indexed batch without point-size
// limits or a per-frame upload.
function embers(){
  const p=[],seed=[],ix=[];
  for(let i=0;i<108;i++){
    const j=p.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      p.push(u,v,0);
      seed.push(i*2.399963,(i*.7548777)%1,(i*.56784)%1,(i*.236068)%1);
    }
    ix.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(seed,4));
  g.setIndex(ix);return g;
}
const embersVS=`
uniform float beat;
attribute vec4 seed;
varying vec2 v;
varying vec2 tone;
void main(){
  v=position.xy;
  float t=beat+.6016;
  float pull=smoothstep(-.47,.004,beat);
  float drift=max(0.,beat);
  float fall=1.-smoothstep(.19+.16*seed.z,.44+.226*seed.y,drift);
  float k=1.-exp(-5.4*drift);
  float a=seed.x+1.34*pull-.36*k;
  float r=(.76+2.78*seed.z)*(1.-.938*pull)+k*(.72+6.3*seed.w);
  float y=(seed.y-.5)*(9.-4.79*pull)+drift*(.69+4.21*seed.z)+1.2*k*(seed.y-.5);
  vec4 p=modelViewMatrix*vec4(sin(a)*r,5.37+y,.62+cos(a)*r*.54,1.);
  float size=.033+.095*seed.z*seed.z+.022*k;
  vec2 stretch=vec2(size,size*(1.42+5.3*exp(-13.*abs(beat))));
  p.xy+=v*stretch;
  tone=vec2(seed.w,fall*smoothstep(seed.z*.26,.35+seed.z*.14,t)*(.61+.39*sin(seed.x+t*18.)));
  gl_Position=projectionMatrix*p;
}`;
const embersFS=palette+`
varying vec2 tone;
void main(){
  vec2 a=abs(v);
  float star=1.-smoothstep(.03,.44,a.x*a.y*6.+dot(a,a)*.42);
  vec3 glint=mix(amber,jade,smoothstep(.49,.60,tone.x));
  gl_FragColor=vec4(tone.y*star*(glint+pearl*exp(-8.*length(a))),1.);
}`;

export class ImperialGate {
  constructor(scene){
    this.root=new T.Group();
    this.root.name='imperial-recall';
    this.root.visible=false;
    scene.add(this.root);
    this.beat={value:-flash};
    const add=(geometry,vertexShader,fragmentShader,order,veil=false)=>{
      const material=new T.ShaderMaterial({
        uniforms:{beat:this.beat},vertexShader,fragmentShader,
        extensions:{derivatives:true},side:T.DoubleSide,
        transparent:true,depthTest:!veil,depthWrite:false,
        blending:veil?T.CustomBlending:T.AdditiveBlending,
        blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
      });
      const mesh=new T.Mesh(geometry,material);
      mesh.frustumCulled=false;mesh.layers.set(1);mesh.renderOrder=order;
      this.root.add(mesh);
    };
    add(orbits(),orbitVS,orbitFS,24);
    add(new T.PlaneGeometry(44,28),seamVS,seamFS,25,true);
    add(embers(),embersVS,embersFS,26);
  }
  show(pos,yaw,t){
    if(t<0||t>=1.28){this.hide();return;}
    this.root.position.copy(pos);
    this.root.rotation.y=yaw;
    this.beat.value=t-flash;
    this.root.visible=true;
  }
  hide(){this.root.visible=false;}
  dispose(){
    this.hide();
    this.root.parent?.remove(this.root);
    for(const mesh of this.root.children){
      mesh.geometry.dispose();mesh.material.dispose();
    }
    this.root.clear();
  }
}
