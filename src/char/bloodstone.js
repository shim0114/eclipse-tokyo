// Tsubaki's glass. The cuts are in model space, the highlights and refracted
// environment in world space. The facets carry perimeter and length in UV so
// they can share a single rigid batch even when their axes differ.
import { ENV_GLSL,GU } from './toon.js';

// Eight-sided ashlar with an off-axis table and alternating crown facets.
// The points at either pole are single triangle fans, not collapsed quads.
export function rubyCut(gem=false,bow=0,twist=0) {
  const p=[],uv=[],N=8;
  // local y, radius, turn, offset of alternating joins
  const profile=gem?
   [[-1,0,0,0],[-.56,.68,.16,.046],[-.07,1,0,.035],[.10,1,0,0],[.73,.69,.33,.09],[.98,.38,.08,0],[1,0,0,0]]:
   [[-1,0,0,0],[-.68,.49,.10,.046],[-.19,.89,.04,.077],[.26,1,0,.056],[.55,.73,.06,.134],[.76,.38,.10,.067],[1,0,0,0]];
  const point=(i,j)=>{
    const [y,r,a,dy]=profile[i], h=y+dy*(j%2?1:-1), t=(h+1)/2;
    const alpha=(j+.5)*Math.PI/4 +a+twist*t;
    const x=(Math.sin(alpha)*r*1.0824+bow*t*t),z=Math.cos(alpha)*r;
    p.push(...(gem?[x,-z,h]:[x,h,z]));
    uv.push(j/N,t);
  };
  for(let i=0;i<profile.length-1;i++)for(let j=0;j<N;j++){
    if(i>0){point(i,j);point(i,j+1);point(i+1,j);}
    if(i<profile.length-2){point(i+1,j);point(i,j+1);point(i+1,j+1);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();return g;
}

const vertexShader=`
  varying vec2 cut;
  varying vec3 norm,eye;
  void main(){
    cut=uv;
    norm=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    vec4 world=modelMatrix*vec4(position,1.);
    eye=cameraPosition-world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
const fragmentShader=ENV_GLSL+`
 varying vec2 cut;
 varying vec3 norm,eye;
 uniform float time,form,wave;
 uniform vec3 uLightDir;
 float sq(float a){return a*a;}
 // Lit edges have a finite pixel footprint and do not flicker in long shots.
 float wire(float v,float width){
  float aa=max(.0001,.65*fwidth(v));
  return (1.-smoothstep(width-aa,width+aa,abs(v)))*min(1.,1.45*width/aa);
 }
 void main(){
   vec3 V=normalize(eye);
   vec3 N=normalize(norm);
   if(!gl_FrontFacing)N=-N;
   float ndv=clamp(dot(N,V),0.,1.);
   float fres=pow(1.-ndv,3.);
   vec3 R=reflect(-V,N);
   // Different refractive indices split cool light on the exit faces. The
   // emissive arena panorama supplies light even behind the active camera.
   vec3 Tr=refract(-V,N,.603);
   vec3 Tg=refract(-V,N,.579);
   vec3 Tb=refract(-V,N,.551);
   vec3 reflected=envSample(R,.57);
   vec3 transmitted=vec3(envSample(Tr,.47).r,envSample(Tg,.47).g,envSample(Tb,.47).b);
   float f=cut.x*8.,t=cut.y,x=fract(f);
   float ridge=wire(min(x,1.-x),.041);
   float edge=wire(t-.626+.028*cos(f*3.14159),.007);
   float prism=.46+.27*R.y+.21*R.x;
   float bevel=abs(fract(.54+f*.5+Tg.x*.56+t*1.84)-.5)*2.;
   float facet=smoothstep(.04,.93,bevel);
   float echo=wire(bevel-.78,.038)+wire(bevel-.68,.014);
   float fil=pow(max(0.,cos(6.283*(f*.31+t*1.28+R.z*.37))),6.);
   float veil=pow(1.-min(1.,ndv),1.4);
   vec3 ruby=mix(vec3(.157,.004,.067),vec3(1.02,.043,.183),.77*facet+.22*prism);
   ruby=mix(ruby,vec3(1.17,.296,.13),.57*fil*(1.-t));
   ruby=mix(ruby,vec3(.368,.043,.409),.28*veil);
   ruby*=.66+.52*prism;
   ruby+=transmitted*vec3(.59,.227,.39);
   vec3 spectrum=mix(vec3(.35,.55,1.26),vec3(1.39,.54,.23),smoothstep(.14,.88,prism));
   vec3 light=vec3(1.,.855,.865);
   vec3 spec=reflected*(.25+.65*fres+.14*facet);
   float sun=max(0.,dot(R,uLightDir));
   float strip=exp(-sq((R.y+.28*R.x-.45)*15.));
   float bar=exp(-sq((R.x-.45*R.y+.61)*9.));
   spec+=light*(pow(sun,74.)*1.62+strip*.92)+vec3(.51,.65,1.09)*bar*.68;
   float crown=.086+.86*smoothstep(.60,.97,t);
   float sweep=exp(-sq((t-.55-.79*sin(.91*time+N.x*.71+R.y*.53))*12.));
   float ray=pow(max(0.,.5+.5*sin(R.x*6.+R.z*9.+t*11.+.48*time)),18.);
   vec3 caustic=vec3(1.24,.55,.77)*(ridge*(.25+.34*crown+.65*ray)+.41*edge)+spectrum*echo*.42;
   caustic+=light*(.53*ray*fil+sweep*(.095+.5*ridge+.13*echo));
   caustic+=mix(vec3(.45,.108,.23),vec3(.70,.64,1.),prism)*fres*.66;
   float flash=wave*exp(-sq((t-wave)*4.6));
   vec3 col=ruby+spec+caustic*(.98+.051*form)+light*flash*.64;
   float intensity=dot(spec+caustic,vec3(.35,.45,.20));
   float a=clamp(.425+.128*facet+.203*fres+.31*intensity+.28*ridge+.13*edge,.39,.986);
   if(!gl_FrontFacing){a*=.48;col*=.81;}
   gl_FragColor=vec4(col,a);
 }`;
export function rubyGlass(forms){
  const material=new THREE.ShaderMaterial({
    name:'Tsubaki • cut corundum',vertexShader,fragmentShader,
    uniforms:{uEnvMap:GU.uEnvMap,uEnvGain:GU.uEnvGain,uLightDir:GU.uLightDir,
      time:{value:0},form:{value:0},wave:{value:0}},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,extensions:{derivatives:true}
  });
  forms.materials.add(material);
  return material;
}

// A fan grows from a central golden socket, in two banks. Each rib of the
// fan can unfold around the point where it attaches to the shoulder.
export function camelliaCrown(forms){
  const crystal=forms.ruby, gold=forms.solid('scarlet-gold',[.83,.67,.43]);
  const spike=(parent,x,y,z,sx,sy,rz,rx=0,phase=1,bow=0,twist=0)=>{
    const c=forms.mesh(rubyCut(false,bow,twist),crystal,parent,phase);
    c.position.set(x,y,z); c.scale.set(sx,sy,sx*.69);c.rotation.set(rx,0,rz);return c;
  };
  const circlet=[];
  for(let i=-4;i<=4;i++){
    const a=i*.36,h=[.074,.047,.056,.035,.026][Math.abs(i)];
    const dx=Math.sin(a)*.091, dz=Math.cos(a)*.080-.014;
    const y=1.711-.023*Math.abs(Math.sin(a));
    spike(forms.head,dx,y+h*.54,dz,.016,h,-a*.56,-.28,1,Math.sin(a)*.28,a*.29);
    circlet.push([dx,y+.016,dz+.009]);
  }
  forms.line(circlet,gold,forms.head,.0019,1);
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      spike(forms.chest,side*(.135+j*.034),1.43+j*.012,-.039+j*.016,.022,.059+j*.017,-side*(.51+j*.32),-.07,1,-side*.62,side*.11);
    }
    for(let j=0;j<5;j++){
      const el=[.17,.44,.732,.988,1.255][j],len=[.56,.78,.855,.719,.54][j];
      const parent=forms.group(forms.chest,j===1||j===3?1:2,2,'ruby-plume');
      parent.position.set(side*(.113+.018*Math.cos(el)),1.337+Math.sin(el)*.065,-.141-.013*j);
      parent.rotation.order='ZXY';parent.rotation.set(-.29-.082*(j%2),side*(.12*j-.27),-side*(Math.PI*.5-el));
      const width=[.040,.059,.066,.053,.042][j];
      spike(parent,0,len*.5,0,width,len*.5,0,0,null,-side*(.61+j*.125),side*.263);
      // Root of a petal is supported by three golden prongs.
      for(const lip of [-1,1]){
        const line=[[0,.007,0],[lip*width*.21,len*.07,.012],[lip*width*.51,len*.145,width*.16],[lip*width*.68,len*.26,width*.10]];
        forms.line(line,gold,parent,.00235);
      }
      if(j===1||j===3)spike(parent,.031*side,len*.21,-.037,.025,len*.206,-side*.142,-.035,null,-side*.66,.35);
    }
  }
}
