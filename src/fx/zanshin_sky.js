import {inkPath} from './zanshin_ink.js';
import {NOISE_GLSL} from '../char/toon.js';
const vertexShader=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.999,1.);}`;
// The moon and the mountains share the same water reflection. The mask reaches
// totality on pose frame 162, exactly when the ink grade enters the composite.
export function zanshinSky(light){
 const T=THREE, aspect={value:16/9};
 const f={value:0}, exitFrame={value:0}, center={value:new T.Vector2()}, radius={value:.31};
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{f,exitFrame,center,radius,aspect},defines:light?{LIGHT_SKY:1}:{},vertexShader,depthTest:false,depthWrite:false,fragmentShader:`
  varying vec2 vUv;uniform vec2 center;uniform float f,exitFrame,radius,aspect;
  ${NOISE_GLSL}
  ${inkPath}
  float fb(vec2 p){
    #ifdef LIGHT_SKY
      return .57*vnoise(p)+.28*vnoise(p*2.22+17.)+.16*vnoise(p*4.62+13.7);
    #else
      return .51*vnoise(p)+.256*vnoise(p*2.22+17.)+.139*vnoise(p*4.62+13.7)+.074*vnoise(p*9.5)+.034*vnoise(p*20.1);
    #endif
  }
  float contour(float x,float aa){return 1.-smoothstep(-aa,aa,x);}
  float pigment(vec2 p){
   float ink=fb(p+fb(p*1.33));
   return ink*.76+.24*smoothstep(.42,.6,ink)+.052*exp(-abs(ink-.446)*52.);
  }
  float stroke(vec2 p, float t){
   float r=length(p),a=atan(p.y,p.x);
   float angle=fract((a+2.83)/6.283185);
   float spread=.077+.077*sin(angle*5.)+.121*(1.-angle);
   float density=vnoise(vec2(16.*a,51.*r))-.5;
   float strand=vnoise(vec2(6.*a,191.*r));
   float width=abs(r-.944-.041*cos(a+.12)+.031*density);
   return (1.-smoothstep(.1,.95,width/max(.009,spread)+.679*strand-.15*density))*smoothstep(-.1,.19,t-angle+.18);
  }
  void main(){
   float t=f/162.;
   float loss=clamp(f/162.,0.,1.);
   float breath=smoothstep(0.,90.,f);
   float darken=smoothstep(90.,162.,f);
   float total=step(162.,f);
   float ash=hash21(floor(vUv*vec2(1920.,1080.)))-.5;
   vec2 p=(vUv-center)*vec2(aspect,1.);
   vec2 paper=vUv*vec2(aspect,1.);
   float h0=.235-.05*breath-.039*darken;
   float y=vUv.y-h0;
   vec2 sky=p;
   float w=.0;
   if(y<0.){
     w=fb(vec2(p.x*6.-t*.31,1.1/(.132-y)*9.+.52*t))-.5;
     sky.y-=2.*y+.077*w;sky.x+=w*(.3-.5*y);
   }
   vec2 wind=sky*vec2(1.,1.4)+vec2(.08*t,-.021*t);
   float wash=pigment(wind*vec2(2.7,3.6)+.127*fb(7.*wind));
   float torn=fb(sky*vec2(22.,87.)+t*.05);
   float fibres=vnoise(paper*vec2(175.,720.))-.5;
   float fog=smoothstep(.05,.93,wash+.24*(torn-.5)+.038*ash);
   vec3 midnight=vec3(.016,.021,.081), cobalt=vec3(.075,.179,.334),pearl=vec3(.945,.898,.753);
   vec3 c=mix(midnight,cobalt+.124*vec3(.4,.22,1.),fog);
   float h=abs(y);
   float amber=exp(-h*2.98);
   c=mix(c,mix(vec3(.49,.194,.283),vec3(1.,.77,.51),fog),amber*.97);
   c+=vec3(.193,.077,.086)*smoothstep(.32,.716,1.-abs(sky.x))*wash;
   vec2 mist=vec2(wind.x*4.6,wind.y*27.+wind.x*2.98-.67*sin(wind.x*4.));
   float veil=pigment(mist+.34*torn);
   c=mix(c,vec3(.595,.367,.509)+amber*.489,veil*veil*.318);
   c+=vec3(.957,.466,.218)*exp(-h*10.)*(.47+.56*torn);
   c+=vec3(.744,.29,.221)*smoothstep(.54,.598,veil)*exp(-abs(veil-.586)*17.)*.21;
   c*=1.-.78*darken;
   // Both circles are analytic. The luminous arc reaches zero on frame 162.
   vec2 z=sky/radius;
   float r=length(z);
   float edge=1.-smoothstep(.995,1.004,r);
   float phase=2.14*(1.-(.52*loss+.48*smoothstep(0.,1.,loss)));
   float mask=length(z-vec2(-.935,.355)*(phase+.035));
   float light=smoothstep(1.03,1.042,mask)*(1.-total);float aura=smoothstep(.84,1.276,length(z/max(.0001,r)-vec2(-.935,.355)*(phase+.035)));
   // Texture the lunar disc only where it covers the sky.
   vec3 face=vec3(0.),umbra=vec3(0.);
   if(r<1.004 && total<.5){
   float stone=.77*pigment(z*2.84-t*.038)+.164*fb(z*21.)+.038*fibres+.115*fb(z*62.);
   vec2 seaz=z+vec2(.162,.045);
   float ty=length(seaz);
   stone+=.075*exp(-abs(ty-.053)*112.)+.091*pow(.5+.5*cos(61.*atan(seaz.y,seaz.x)),27.)*exp(-ty*4.96);
   float stria=fb(z*vec2(6.,17.));
   face=mix(vec3(.562,.426,.551),vec3(1.31,1.205,1.053),smoothstep(.203,.863,stone+.134*stria));
   face+=vec3(.36,.396,.446)*pow(min(1.,r),8.);
   umbra=vec3(.007,.006,.024)+vec3(.035,.009,.046)*stone+.018*stria;
   }
   vec2 dir=z/max(.0001,r);
   float dust=fb(13.*dir+vec2(t*.31,-.17*t));
   #ifdef LIGHT_SKY
     float wisps=dust;
   #else
     float wisps=fb(51.*dir+vec2(t*.81,-.63*t));
   #endif
   float flare=pow(max(0.,dot(dir,vec2(.937,-.35))),15.);
   float spark=pow(max(0.,dot(dir,vec2(.929,-.37))),195.);
   float d=abs(r-1.);
   float burn=(1.-smoothstep(149.,162.,f))*(1.-total);
   vec3 gold=mix(vec3(.643,.498,1.27),vec3(1.649,.672,.207),.47+.5*dir.x);
   c=mix(c,mix(umbra,face,light),edge);
   c+=gold*burn*(.038+aura*.961)*(.13+.52*dust+.23*wisps)*exp(-d*4.75);
   c+=gold*burn*(.87*exp(-d*117.)+.039*exp(-d*21.))*(.057+.943*aura);
   c+=(1.-total)*vec3(1.92,.786,.352)*aura*(.271*flare+.34*spark)*exp(-d*8.)*smoothstep(64.,142.,f);
   vec2 da=z-vec2(.933,-.353);
   c+=(1.-total)*vec3(1.19,.792,.468)*smoothstep(126.,156.,f)*(.954*exp(-abs(da.y+.051*da.x)*288.-abs(da.x)*4.3)+.783*exp(-length(da)*19.));
   // Fog around the foothills. Occlusion and warm reflected seams break into separate washes.
   float black=0.;
   if(h<.47){
    for(int j=0;j<4;j++){
     float k=float(j);
     float x=sky.x+8.56*k+.072*t*(1.+.51*k);
     float ridge=fb(vec2(x*(4.9+1.12*k),14.31*k))+.059*vnoise(vec2(x*146.,k));
     float peak=(.097+.274*smoothstep(.27,1.24,abs(sky.x)))*(.27+ridge)*(1.-.22*k);
     float brush=fb(vec2(x*49.+h*21.,h*13.));
     float ridgeMask=contour(h-peak-.0072*(brush-.45),.0025+.002*ash);
     float low=exp(-max(0.,peak-h)*(10.+.31*k));
     vec3 pigment=mix(vec3(.413,.261,.383),vec3(.018,.014,.082),.331*k);
     vec3 rock=pigment*(.52+.61*brush+.21*torn)+vec3(.281,.181,.163)*(1.-low)*(1.-.28*k);
     rock+=vec3(.451,.25,.13)*pow(low,22.)*brush;
     c=mix(c,rock*(1.-.754*darken),ridgeMask*(1.-.09*brush));
     black=mix(black,.67-.19*k+.23*brush,ridgeMask);
    }
    c+=vec3(.588,.233,.15)*exp(-h*57.)*(1.-.84*darken);
   }
   if(y<0.){
    c*=vec3(.436,.48,.65)+w*.65;
    c+=vec3(1.17,.677,.366)*smoothstep(.034,.274,w)*exp(-abs(sky.x)*5.)*(1.-.93*darken);
    c+=vec3(.073,.089,.153)*smoothstep(.021,.28,w);
   }
   if(total>.5){
    float part=exitFrame>0.?smoothstep(170.48,174.9,f):0.;
    float gap=vUv.y-cutPath(vUv.x,aspect,exitFrame);
    float side=sign(gap);
    z+=vec2(.68,-.29)*part*side;
    z.x+=part*.24*(torn-.5)+part*(wash-.67)*.31;
    z.y+=part*(torn-.55)*.09;
    float b=stroke(z,1.);
    b+=.64*stroke(z*1.051+vec2(.031,.021),.64);
    b+=.37*stroke(z*1.094+vec2(.066,-.033),.412);
    b+=.32*stroke(z*.964-vec2(.018,.06),.75);
    float wick=pow(1.-smoothstep(0.,.359,d),1.8)*smoothstep(.45,.61,fb(z*6.9));
    b+=wick*.38;
    float sp=hash21(floor(paper*71.));
    float dots=1.-smoothstep(.012,.182,length(fract(paper*71.)-.5));
    float spray=smoothstep(.94,.99,sp)*dots*exp(-d*2.25);
    float ring=clamp(b+.77*spray+.088*stroke(z*1.105+vec2(.032,.017),.936),0.,1.);
    c=mix(pearl*(.841+.139*torn+.113*fibres),vec3(.011,.008,.027),ring);
    c*=1.-.74*black;
   }else{
    vec2 grid=sky*52.+vec2(.34*t,.7*t);
    float mote=hash21(floor(grid));
    c+=vec3(1.,.527,.263)*step(.919,mote)*exp(-length(fract(grid)-.5)*28.)*(1.-edge)*(1.-darken);
    c+=.013*fibres+.017*ash;
   }
   gl_FragColor=vec4(max(vec3(.001),c),1.);
  }`}));
 sky.renderOrder=-440;sky.frustumCulled=false;
 return {sky,center,radius,f,exitFrame,aspect};
}
