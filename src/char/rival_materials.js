// Woven silk, chased metal, velvet, translucent-looking enamel and gemstones.
// The same palette drives the silhouette, the engraved details and her crown.
import { GEAR_GLOW } from './gear_glow.js';
const metals = {
  naval: [.72,.92,.95], crimson: [.99,.72,.42],
  obsidian: [.77,.71,.81], astral: [.99,.83,.50],
};
export function threads(pal,kind) {
  const vec = a => ({ value: new THREE.Vector3(...a) });
  return {
    C_BASE:vec(pal.suit), C_LIGHT:vec(pal.white), C_ACCENT:vec(pal.accent),
    C_SKIN:vec(pal.skin), C_METAL:vec(metals[kind]), uKind:{ value:Object.keys(metals).indexOf(kind) },
    uCostumePhase:{value:0}, uFormGlow:{value:1}
  };
}
const header = /* glsl */`
uniform vec3 C_SKIN,C_BASE,C_LIGHT,C_ACCENT,C_METAL;
uniform float uKind,uCostumePhase,uFormGlow;
float piping(float x, float w) {
  float a = max(fwidth(x)*0.67,.00012);
  return 1.0 - smoothstep(w-a,w+a,abs(x));
}
float silk(float t) {return sin(t) * (1.0 - smoothstep(.55,2.5,fwidth(t)));}
` + GEAR_GLOW;

export const foundation = header + /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.emis=vec3(0.0); s.rim=.8; s.shadow=0.; s.gloss=52.;
  float ax=abs(p.x),y=p.y;
  vec3 l=vec3(ax-.15,y-1.408,p.z+.012), axis=vec3(.707107,-.707107,0.);
  float t=dot(l,axis), arm=step(.006,t)*(1.-smoothstep(.059,.078,length(l-axis*t)));
  float skin = smoothstep(1.428,1.433,y)*(1.-arm);
  float exposed = 1.-smoothstep(.128,.135,t);
  if (uKind<.5) exposed=1.-smoothstep(.137,.142,t);
  if (uKind>2.5) exposed=1.-smoothstep(.42,.43,t);
  float cuff=.664+.054*sin(ax*18.)+.016*abs(p.z);
  if (uKind<.5) cuff=.39+.022*cos(ax*24.);
  if (uKind>1.5 && uKind<2.5) cuff=.585+.042*sin(ax*20.);
  float stockings=smoothstep(cuff,cuff+.003,y)*(1.-smoothstep(.77,.81,y));
  skin=max(skin,arm*exposed);
  float shoe=1.-smoothstep(.145,.15,y);
  float threads=silk(y*1110.+ax*730.);
  vec3 satin=mix(C_BASE*.72,C_BASE*1.22,.5+.5*sin(y*52.+ax*14.));
  vec3 c=mix(satin,mix(C_BASE,vec3(.068,.066,.126),.64),stockings);
  c=mix(c,C_BASE*.41,shoe);
  c=mix(c,C_METAL,piping(y-cuff,.0021)*.9+piping(y-.14,.002)*.72);
  c=mix(c,C_METAL,.56*piping(abs(ax-.09)-.025,.0014)*smoothstep(.16,.21,y)*(1.-smoothstep(.44,.52,y)));
  s.base=mix(c*(1.+threads*.045),C_SKIN,skin);
  s.skin=skin; s.spec=mix(.23+.16*shoe,.018,skin);
  gSoftSpec=1.;gH=.000018*threads*(1.-skin);
  return s;
}`;

// Slots: deep satin, pearl silk, enamel, lacquer, metal, gem, filament,
// dyed brocade, burnished trim, velvet, gradient silk, patterned ivory.
export const couture = header + /* glsl */`
Surf surface(vec3 p,vec3 N){
  Surf s; s.skin=0.;s.shadow=0.;s.rim=.70;s.spec=.13;s.gloss=38.;s.emis=vec3(0.);
  float id=vData.x,u=vData.y,v=vData.w;
  float warp=silk((p.x+p.z*.58)*960.+p.y*620.);
  vec2 uv=vec2(p.x+p.z*.52,p.y)*15.;
  vec2 q=fract(uv)-.5;
  float a=atan(q.y,q.x+.0001),r=length(q);
  float motif=piping(r-.27-.126*cos(a*5.0),.016);
  if(uKind<.5){
    vec2 b=vec2(q.x,fract(uv.y*1.5)-.88);
    float surf=length(b);
    motif=piping(fract(surf*4.)-.50,.057)*smoothstep(.08,.36,surf);
  }else if(uKind>1.5&&uKind<2.5){
    motif=piping(abs(q.x)+abs(q.y)-.34,.021);
  }else if(uKind>2.5){
    motif=piping(sqrt(abs(q.x)) + sqrt(abs(q.y))-.67,.025);
  }
  motif*=1.0-smoothstep(.12,.36,length(fwidth(uv)));
  float lit=dot(N,normalize(cameraPosition-vW));
  float edge=pow(clamp(1.0-lit,0.,1.),2.);
  vec3 rich=mix(C_BASE,C_ACCENT,.34+uCostumePhase*.052);
  vec3 accent=mix(C_BASE,C_ACCENT,.66);
  if(uKind>.5 && uKind<1.5){
    rich*=vec3(1.34,.61,.68);
    accent*=vec3(1.14,.72,.74);
  }
  gSoftSpec=1.;
  if(id<1.5||id>6.5){
    vec3 silkCol=C_BASE;
    if(id>.5 && id<1.5) silkCol=C_LIGHT;
    else if(id>6.5 && id<7.5) silkCol=mix(rich,accent,.26+.22*cos(p.y*19.));
    else if(id>7.5&&id<8.5) silkCol=C_METAL*.73;
    else if(id>8.5&&id<9.5) silkCol=C_BASE*.43;
    else if(id>9.5&&id<10.5) silkCol=mix(C_LIGHT,rich,smoothstep(.13,1.,v));
    else if(id>10.5) silkCol=mix(C_LIGHT,C_ACCENT,.15+.16*sin(p.y*17.));
    // Shadow under the belt and the upper lip of a curved panel.
    silkCol*=.88+.12*smoothstep(.015,.17,min(u,1.-u));
    silkCol*=.90+.10*smoothstep(.01,.19,v);
    float brocade=step(6.5,id)*(1.-step(7.5,id))+step(9.5,id);
    float hem=piping(v-.926,.004)+piping(v-.966,.009);
    float fold=.50+.50*sin((p.x*1.3+p.z)*57.+sin(p.y*12.)*1.5);
    s.base=silkCol*(.87+.102*fold+.026*warp);
    s.base=mix(s.base,C_METAL,clamp(brocade*(motif*.34+hem*.75),0.,1.));
    s.base+=edge*mix(C_BASE,C_ACCENT,.45)*.23;
    gH=warp*.000035+brocade*motif*.00011;
    s.spec=.10+brocade*.042;s.gloss=24.;gReal=.16;gRough=.52;gCoat=.08;
  }else if(id<4.5){
    float gilded=step(3.5,id);
    s.base=id<2.5?C_LIGHT:(id<3.5?mix(C_BASE,C_LIGHT,.069):C_METAL);
    s.spec=.36+.12*gilded;s.gloss=68.;gMetal=.19+.52*gilded;
    gReal=.23+.16*gilded;gCoat=.32;gRough=.29-.06*gilded;
    s.emis=s.base*(.04+.093*gilded);
  }else{
    float facet=dot(N,normalize(vec3(-.7,.54,.36)))*.5+.5;
    s.base=mix(C_ACCENT*.32,mix(C_ACCENT,C_LIGHT,.50),facet);
    s.emis=gearGlow(C_ACCENT,(id<5.5?.30:.56)*uFormGlow,p,N);
    gCoat=.68;s.spec=.36;s.gloss=64.;gSelf=.28;
    if(id<5.5 && uKind>.5 && uKind<1.5){
      vec3 E=normalize(cameraPosition-vW),R=reflect(-E,N);
      vec3 sky=envSample(R,.45);
      float glint=pow(max(.0,dot(uLightDir,R)),38.);
      float flash=pow(.5+.5*cos(8.*u+13.*v+R.x*4.15),9.);
      float shine=pow(max(0.,R.y),8.);
      s.base=mix(vec3(.112,.003,.052),vec3(1.,.05,.24),facet);
      s.emis=sky*vec3(.59,.38,.49)+vec3(1.2,.85,.91)*(glint+.66*flash+.42*shine);
      s.emis+=vec3(.32,.14,.59)*edge+vec3(.18,.01,.05)*uFormGlow;
      s.gloss=86.;gCoat=.81;gReal=.39;gRough=.115;
    }
  }
  return s;
}`;

// A gentle travelling wave along hems. Derive the local normal correction
// from the height derivative of the same wave to keep the highlights in step.
export const breeze = /* glsl */`
attribute float aDrape;
uniform float uTime;
void deform(inout vec3 p, inout vec3 n) {
  float a = uTime * 2.20 + position.y * 7.0 + position.z * 3.0;
  float b = uTime * 2.65 + position.y * 9.4 + position.x * 5.0;
  p.xz += aDrape * vec2(.019*sin(a)+.007*sin(b),.018*cos(b)-.012);
  n.y -= aDrape * dot(n.xz,vec2(.133*cos(a)+.0658*cos(b),-.1692*sin(b)));
}
`;
