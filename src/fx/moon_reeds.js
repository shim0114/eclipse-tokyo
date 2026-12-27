// Kaguya's private horizon. The transit is drawn in lens space, the field
// is a single indexed mesh in metres. No stage or previous frame is sampled.
import { NOISE_GLSL } from '../char/toon.js';
import { EYE_CUT } from '../char/lunar_motion.js';
const T=THREE;
export const totality = EYE_CUT;
export function moonReeds(vars,plane,vertexShader) {
  const sky=new T.Mesh(plane,new T.ShaderMaterial({
    uniforms:vars,vertexShader,depthWrite:false,depthTest:false,
    fragmentShader:`
      varying vec2 vUv;
      uniform vec2 uCenter,uOrigin;
      uniform float uAspect,uTime,uMotion,uRadius;
      ${NOISE_GLSL}
      float bank(vec2 p){
        return .54*vnoise(p)+.27*vnoise(2.1*p+16.)+.13*vnoise(4.3*p+33.)+.06*vnoise(9.3*p);
      }
      void main(){
        float u=uTime/${totality};
        float a=smoothstep(-.24,1.06,u);
        vec2 p=(vUv-uCenter)*vec2(uAspect,1.);
        float horizon=.318-.056*u-.085*uMotion*smoothstep(.23,.74,u);
        float y=vUv.y-horizon;
        float wave=.5;
        vec2 sky=p;
        if(y<0.) {
          wave=bank(vec2(p.x*17.+u*.28,y*240.+u*.55));
          sky.y+=-2.*y+.1*(wave-.5);
          sky.x+=.35*(wave-.5)*min(1.,-y*13.);
        }
        float h=abs(y);
        vec3 violet=vec3(.32,.122,.62), dusk=vec3(.03,.016,.125);
        vec3 c=mix(dusk,violet,exp(-h*4.6));
        vec2 pos=sky*vec2(2.5,9.)+vec2(.2*u,.4*sky.x);
        float vapor=bank(pos);
        float veil=smoothstep(.29,.83,vapor+.065*vnoise(pos*8.));
        c+=mix(vec3(.35,.068,.235),vec3(.08,.38,.84),smoothstep(-.45,.25,sky.x))*veil*exp(-h*1.53);
        c+=vec3(1.07,.353,.174)*exp(-h*9.);
        vec2 cell=(sky-.023*u)*83.;
        float seed=hash21(floor(cell));
        vec2 pin=fract(cell)-.5;
        c+=vec3(1.2,1.03,.86)*smoothstep(.945,1.,seed)*exp(-dot(pin,pin)*89.)*(.76+.22*sin(seed*333.+5.*u));
        vec2 z=sky/uRadius;
        float r=length(z);
        float edge=1.-smoothstep(.995,1.003,r);
        float stone=.5;
        if(r<1.004)stone=bank(z*5.4+bank(z*6.)*.78)+.155*vnoise(z*52.)+.091*vnoise(z*108.);
        vec3 luna=mix(vec3(.54,.277,.31),vec3(1.65,1.347,.971),smoothstep(.29,.92,stone));
        luna+=vec3(.53,.5,.5)*pow(min(1.,r),7.);
        c=mix(c,luna,edge);
        // The last sliver survives on her hairpin side until first contact.
        vec2 dark=z-vec2(.82,-.28)*(1.-a);
        float shade=length(dark);
        c=mix(c,dusk+vec3(.123,.066,.218)*stone*.47,
          (1.-smoothstep(1.,1.012,shade))*edge);
        float e=abs(r-1.);
        vec2 dir=z/max(r,.001);
        float crest=pow(max(0.,dot(dir,vec2(-.919,.394))),36.);
        vec3 corona=mix(vec3(.49,.55,1.3),vec3(1.45,.728,.287),smoothstep(-.33,.94,-dir.x));
        float ray=bank(dir*14.+.24*u);
        c+=corona*(.59+ray)*(.46*exp(-e*6.)+(1.6+crest)*exp(-e*134.)+crest*exp(-e*3.));
        // Long, wispy clouds and three layers of silhouetted ridgeline.
        vec2 trail=vec2(sky.x*3.3+.12*u,sky.y*29.+1.6*sky.x);
        float mist=bank(trail);
        c=mix(c,vec3(.46,.253,.59)+vec3(1.,.47,.22)*exp(-h*5.),
          .57*smoothstep(.55,.79,mist)*(1.-smoothstep(.09,.39,h)));
        if(h<.304)for(int j=0;j<3;j++){
          float k=float(j);
          float x=sky.x+.073*u*(k+1.)+27.*k;
          float ridge=bank(vec2(5.*x,k*7.))+.094*vnoise(vec2(x*71.,k));
          float peak=(.087+.15*min(1.,abs(sky.x)))*(.15+ridge)*(1.-.27*k);
          c=mix(c,mix(vec3(.274,.11,.349),vec3(.047,.022,.151),k*.47),
            1.-smoothstep(peak-.002,peak+.004,h));
        }
        c+=vec3(.813,.351,.238)*exp(-h*36.);
        if(y<0.) {
          c=c*vec3(.47,.49,.68)+vec3(.041,.018,.099);
          c+=vec3(1.39,.625,.319)*smoothstep(.55,.73,wave)*exp(-abs(sky.x)*6.);
          // Two broken wave crests spread from the point of takeoff.
          vec2 pool=(vUv-uOrigin)*vec2(uAspect,4.2);
          float wake=length(pool)+.029*(wave-.5)-.46*(u-.19);
          float crest1=exp(-abs(wake)*154.)+.42*exp(-abs(wake+.066)*219.);
          c+=mix(vec3(1.36,.61,.35),vec3(.53,.61,1.48),smoothstep(-.16,.24,pool.x))
            *crest1*(.38+wave)*uMotion*smoothstep(.19,.32,u)*(1.-smoothstep(.45,.81,u));
        }
        c*=1.-.29*smoothstep(.38,1.04,length(p*vec2(.8,1.)));
        gl_FragColor=vec4(c,1.);
      }`
  }));
  sky.renderOrder=-501;
  // The pampas spines bend under the same gust as the avatar's hair.
  const pos=[],uv=[],index=[],info=[];
  let seed=217;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<680;i++){
    const x=(rnd()-.5)*12, z=(rnd()-.63)*6;
    if(Math.abs(z)<.69 && x<3.3 && x>-1.5) continue;
    const h=.24+.47*rnd()**2, hue=rnd();
    for(let k=0;k<3;k++){
      const side=k===1?-1:1, id=pos.length/3;
      const span=k===0?h:h*(.53+.24*rnd()), lean=k===0?.07+.19*rnd():.15+.24*rnd();
      const n=k===0?10:5;
      for(let j=0;j<=n;j++){
        const v=j/n;
        const width=k===0?.0023+.016*Math.sin(Math.PI*Math.max(0,(v-.6)/.4))**.65:.009*(1.-v);
        for(const s of [-1,1]){
          pos.push(x+v*v*lean*side,v*span-.012,z+s*width+v*v*hue*.08);
          uv.push(v,s); info.push(hue,k);
        }
        if(j<n){const b=id+2*j;index.push(b,b+2,b+1,b+1,b+2,b+3);}
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('kind',new T.Float32BufferAttribute(info,2));
  g.setIndex(index);
  const grass=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:vars,side:T.DoubleSide,
    vertexShader:`
      uniform float uTime,uMotion;
      attribute vec2 kind;
      varying vec4 stalk;
      void main(){
        vec3 v=position;
        v.z+=v.y*v.y*(.25+.62*kind.x+.28*sin(4.*v.x+kind.x*2.7-14.*uTime)+1.86*uTime*uMotion);
        stalk=vec4(uv,kind);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying vec4 stalk;
      void main(){
        float grain=stalk.z;
        float spike=(1.-step(.5,stalk.w))*smoothstep(.51,.82,stalk.x);
        float vein=stalk.x*174.-abs(stalk.y)*7.+grain*86.;
        float plume=.6+.25*cos(vein)+.15*sin(1.8*vein);
        if(spike>.1 && abs(stalk.y)>.48+.58*plume) discard;
        vec3 col=mix(vec3(.034,.016,.086),vec3(.323,.149,.39),grain)*stalk.x;
        col+=mix(vec3(.414,.245,.68),vec3(1.75,1.15,.63),grain)*spike*plume;
        gl_FragColor=vec4(col,1.);
      }`
  }));
  return {sky,grass};
}
