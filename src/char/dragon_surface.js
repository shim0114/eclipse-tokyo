// Obsidian lamellae, a layered keratin crown and violet light beneath the hide.
import {TOON_VERT, TOON_FRAG_HEAD} from './toon.js';

// The commissure stretches around the same pivot as the lower jaw.
// This keeps the throat closed from the side without adding any draws.
export const DRAGON_GAPE=`
uniform vec2 uDragonHinge;
void deform(inout vec3 p,inout vec3 n){
 if(abs(aData.x-9.)<.25){
   vec2 q=p.yz-vec2(-.135,-.051);
   mat2 hinge=mat2(uDragonHinge.x,uDragonHinge.y,-uDragonHinge.y,uDragonHinge.x);
   p.yz+=aData.z*(hinge*q-q);
   n.yz+=aData.z*(hinge*n.yz-n.yz);
 }
}`;

export const DRAGON_SHELL=`
uniform float uDragonTime,uDragonHeat,uHeart,uStorm;
uniform vec4 uMuzzle;
Surf surface(vec3 p,vec3 N){
 Surf s;
 gSelf=0.;gReal=.38;gMetal=.024;gRough=.51;gF0=.038;gShadeK=.51;
 gShadeCol=vec3(.043,.038,.073);gSoftSpec=.79;
 s.skin=0.;s.gloss=33.;s.spec=.11;s.rim=.43;s.shadow=.03;s.emis=vec3(0.);
 float k=vData.x;vec2 uv=vData.yz;
 float fr=1.-clamp(dot(normalize(cameraPosition-vW),N),0.,1.);
 float surge=max(0.,uDragonHeat-.83);
 // At combat distance the grain is subpixel. Keep the broad structure
 // but skip a full 3D noise sample once the fine relief has faded away.
 float detail=1.-smoothstep(.006,.024,length(fwidth(p)));
 float patina=vnoise3(p*11.),grain=.5;
 if(detail>0.) grain=mix(.5,vnoise3(p*59.),detail);
 float sky=clamp(.46+.47*N.y+.43*(patina-.5),0.,1.);
 vec3 stone=mix(vec3(.013,.012,.018),vec3(.078,.085,.107),sky);
 vec3 basalt=stone*(.867+.173*grain);
 vec3 ion=vec3(.367,.092,.822);
 // Match the fine amethyst filaments in Nagi's armour. The light is
 // anchored in the relief, driven by her existing breath and storm cues.
 float pulse=.58*uHeart+.72*uStorm+.58*surge;
 vec3 violet=ion*(.215*min(1.,uDragonHeat*1.25)+pulse);
 vec3 pearl=vec3(.262,.247,.406);
 s.base=basalt;
 gH=.0041*(grain-.5)+.012*(patina-.5);
 if(k>14.5){
   // Smoky quartz. Only the facets pick up the colour of the pulse.
   float facet=.28+.72*sin(3.142*uv.y);
   gRough=.145;gReal=.27;gMetal=.26;
   float cut=clamp(.53+.43*N.y-.24*N.x,0.,1.);
   s.base=mix(basalt,vec3(.112,.037,.211),facet);
   float flash=clamp(1.-abs(uv.y-.63)*5.2,0.,1.);
   s.emis=violet*facet*(.60+1.03*cut)+pearl*fr*fr;
   s.emis+=vec3(.57,.46,.90)*(.43*flash*cut+smoothstep(.80,.98,cut))*facet;
   gH*=.13;s.spec=.42;s.gloss=79.;
 }else if(k>13.5){
   float angle=uv.x*6.2831853, twist=angle*4.-uv.y*3.1;
   float rib=pow(.5+.5*cos(twist+.32*grain),5.);
   float age=uv.y*96.+1.43*sin(angle*2.+uv.y*3.)+3.6*patina+1.38*grain;
   float growth=smoothstep(.22,.94,cos(age));
   float flute=pow(.5+.5*cos(angle*19.-uv.y*4.+1.94*patina),4.);
   float worn=smoothstep(.49,.99,uv.y+.119*(patina-.5));
   s.base=mix(basalt*.91,vec3(.162,.167,.18),worn)*(.71+.32*growth+.44*rib);
   float polish=.14+.49*fr+.27*max(0.,N.y);
   s.emis=pearl*(.19*growth+.62*rib+.21*flute)*polish;
   s.emis+=violet*(.24+.61*worn)*rib*(.62+.38*growth);
   s.emis+=vec3(.18,.19,.29)*flute*fr*worn;
   gH+=.003*growth+.004*rib+.003*flute;
   s.spec=.186;s.gloss=50.;gRough=.53-.17*worn+.1*grain;
 }else if(k>12.5){
   float field=vnoise3(p*4.67)+.343*patina+.092*grain;
   float seam=1.-smoothstep(.009,.033,abs(field-.701));
   float lip=pow(.5+.5*cos(uv.x*12.566+uv.y*1.287),4.);
   s.base=basalt*(.82+.31*lip+.22*patina-.38*seam);
   s.emis=pearl*lip*fr*fr*.58+violet*(seam*.22+.25*lip*lip)*(.34+.77*patina);
   gH+=.005*field-.003*seam;
   s.gloss=42.;s.spec=.191;
 }else if(k>11.5){
   float edge=smoothstep(.62,.93,uv.x);
   float keel=1.-smoothstep(.06,.42,uv.x);
   // The first UV coordinate measures radius from the actual raised
   // centre. Scratches catch on the bevel, leaving the overlap in shadow.
   float bevel=1.-smoothstep(.03,.17,abs(uv.x-.63));
   float grazed=smoothstep(.29,.84,.61*patina+.39*uv.y);
   gRough=.44+.12*patina-.18*bevel;
   s.base=basalt*(.958+.205*uv.y+.28*keel-.45*edge);
   s.emis=pearl*(fr*fr+.21*keel+.065)*(1.-edge)*(.24+.68*uv.y);
   s.emis+=violet*grazed*(.21*keel+.51*bevel)*(.25+.75*fr);
   gAO=1.-.74*edge;gH+=.008*keel+.0021*bevel;
   s.spec=.22*(1.-edge);s.gloss=57.;
 }else if(k<.5){
   s.base=basalt*.61;
   s.rim=.25;s.spec=.067;
 }else if(k<1.5){
   float lip=pow(.5+.5*cos(uv.x*18.8496+uv.y*1.85),7.);
   float fibre=pow(max(0.,1.-abs(cos(uv.x*12.566+uv.y*1.05+.12*patina))),8.);
   float striae=vnoise(vec2(uv.x*35.,uv.y*3.08));
   float wear=smoothstep(.24,.81,.62*striae+.31*patina+.21*grain);
   s.base=basalt*(.81+.47*wear+.29*lip);
   gRough=.62-.26*wear;
   s.spec=.147;gH+=.005*striae;
   s.emis=pearl*(.68*lip*fr*fr+.21*fibre*(.44+.56*fr));
   s.emis+=violet*(.16*lip+.41*fibre*wear)*(.22+.78*fr);
 }else if(k<2.5){
   float bands=.5+.5*cos(uv.y*92.+patina*1.7+uv.x*6.283);
   float fibre=.5+.5*cos(uv.x*75.398+patina*3.+uv.y*6.);
   float wear=smoothstep(.16,1.,uv.y+.15*(grain-.5));
   s.base=mix(basalt,vec3(.161,.162,.177),wear)*(.85+.17*fibre+.077*bands);
   s.rim=.41;gMetal=.02;gH+=.003*fibre+.005*bands*(1.-wear);
   s.gloss=44.;s.spec=.22;s.emis=violet*wear*(.14+.26*fibre*fr);
 }else if(k<3.5){
   float fold=1.-smoothstep(.015,.125,abs(uv.y-.196));
   float furrow=.5+.5*sin(uv.x*43.+patina*3.3-uv.y*5.);
   float ridge=smoothstep(.54,.82,uv.y+.113*(patina-.5));
   float split=1.-smoothstep(.018,.079,abs(uv.y-.798+.081*(patina-.5)));
   float spine=1.-smoothstep(.012,.135,abs(uv.x)+.033*(patina-.5));
   float nick=smoothstep(.39,.83,grain*.43+patina*.69+furrow*.19);
   s.base=basalt*(.48+.38*uv.y+.43*patina-.31*fold+.19*furrow);
   s.emis=vec3(.093,.114,.141)*ridge*(.21+.33*fr+.28*split)*(.48+.44*furrow)*(.51+.65*nick);
   s.emis+=vec3(.093,.109,.142)*spine*nick*(.28+.33*ridge);
   float fleck=smoothstep(.35,.64,patina+.27*grain);
   // Twin curved ridges pick up the heart from below, leaving the
   // central shield of each overlapping throat plate nearly black.
   float shoulder=smoothstep(.08,.76,abs(uv.x));
   s.emis+=violet*(.42+.58*fleck)*(.43*fold+.85*split)*(.24+.76*shoulder);
   s.emis+=pearl*(.23*ridge+.14*spine)*(.25+.75*fr)*nick;
   s.spec=.128;gRough=.52;gAO=1.-.74*fold;
   gH+=.005*furrow+.006*ridge;
 }else if(k<4.5){
   s.base=basalt*.46;s.spec=.044;
   s.emis=vec3(.035,.043,.055)*fr*grain;
 }else if(k<6.5){
   // Smoked ivory inside the jaw.
   float ivory=smoothstep(.24,.86,uv.y+.21*(patina-.5));
   s.base=mix(vec3(.116,.072,.082),vec3(.653,.61,.521),ivory)*(.73+.35*patina);
   s.emis=vec3(.167,.146,.119)*ivory*(.52+.63*grain);gH*=.17;
   gShadeCol=vec3(.18,.162,.208);s.gloss=44.;s.spec=.26;
 }else if(k<7.5){
   s.base=vec3(.092,.021,.048)*(.52+.77*patina);s.rim=.09;
   s.emis=ion*surge*.45*(1.-smoothstep(.06,.91,p.z))*(.31+patina*.61)*(.34+.66*smoothstep(.21,.53,.51-abs(p.x)));
   gH+=.0023*vnoise3(vec3(p.xy*9.,p.z*87.));
 }else if(k<8.5){
   // A thin annulus against a shaded socket keeps the pupil dark
   // through bloom. The pupil contracts as the storm gathers.
   vec2 iris=vec2(uv.x*3.07+.69,uv.y+.04);
   float radius=length(iris);
   float slit=1.-smoothstep(.73,1.,length(iris*vec2(3.17+uStorm,1.01)));
   float glint=1.-smoothstep(.039,.16,length(iris-vec2(-.37,.26)));
   float rim=1.-smoothstep(.051,.25,abs(radius-.74));
   float shade=1.-smoothstep(.65,1.17,radius);
   float crescent=(1.-smoothstep(-.58,-.12,iris.y))*rim;
   vec3 light=mix(vec3(.958,.724,1.42),vec3(.34,.103,.81),smoothstep(-.66,.58,iris.y));
   vec3 glow=light*(shade+.62*rim)+vec3(.245,.061,.526)*(1.-abs(uv.x));
   s.emis=(glow+vec3(.27,.32,.43)*crescent)*(1.-slit)*(1.12+.39*surge+.54*uStorm+.34*uHeart)+vec3(1.71)*glint;
   s.base=vec3(.045,.031,.058);s.spec=0.;gReal=0.;s.rim=.1;
 }else if(k<9.5){
   float folds=.5+.5*cos(51.*uv.x+grain*1.5+uv.y*4.);
   float depth=clamp(1.-abs(uv.y-.5)*1.75,0.,1.);
   s.base=vec3(.088,.035,.069)*(.52+.35*folds);
   s.emis=ion*surge*depth*depth*(1.13-abs(uv.x))*(.74+.48*folds);
   gH+=.005*folds;s.rim=.044;s.spec=.046;
 }else if(k<10.5){
   s.base=basalt*.77;s.spec=.18;gRough=.4;s.emis=ion*(.13+.44*surge+.36*uStorm)*(.31+.69*patina);
 }else{
   s.base=vec3(.016,.011,.019);s.spec=.025;s.rim=.036;gReal=.04;
   float orbit=(1.-abs(uv.x))*(1.-smoothstep(.25,.89,abs(uv.y)));
   s.emis=violet*(.27*orbit);
 }
 if(k<3.5 || k>11.5){
   float rim=fr*fr*fr;
   float top=smoothstep(-.53,.56,N.y);
   s.emis+=rim*mix(vec3(.087,.083,.101),vec3(.293,.326,.406),top)*(.51+.394*grain);
   s.emis+=vec3(.014,.016,.025)*top*top;
 }
 // The heart lies behind overlapping sternum plates. The mask is in the
 // torso's bind coordinates, so no light leaks onto a turning neck or claw.
 if(vData.w>2.5 && p.z>.38){
   vec3 off=(p-vec3(0.,-.31,.712))*vec3(2.9,4.6,3.3);
   s.emis+=ion*uHeart*exp(-dot(off,off))*((k>3.5&&k<4.5)?.82:.12);
 }
 if(vData.w>1.5 && p.z>1.02 && p.y>1.77 && p.y<3.4 && abs(p.x)<.93){
   vec3 q=(p-vec3(0.,2.412,1.515))*vec3(1.91,2.08,3.57);
   float d=dot(q,q);
   float core=exp(-2.26*d), glow=exp(-.96*d);
   float joint=(k>3.5&&k<4.5)?1.:0.;
   float vein=exp(-abs(p.x+.02*(patina-.48))*21.)*smoothstep(1.18,1.42,p.z);
   // The recess under each lip picks up the same flash with a soft penumbra.
   float under=smoothstep(-.23,.63,-N.y)*(.27+.73*smoothstep(1.22,1.52,p.z));
   float heart=exp(-16.*abs(p.x)-6.*abs(p.y-2.43));
   s.emis+=uHeart*(vec3(.302,.072,.616)*(glow*.41+core*.58)*(1.137-N.z*.78)+
             vec3(.428,.18,.95)*(joint*(.36*glow+.23*core)+.51*vein*glow+.47*under*glow+.76*heart));
 }
 // Desaturate only the hide's borrowed environmental colour. Highlights
 // remain narrow and silver even against the city's bright advertisements.
 s.rim*=.63;
 return s;
}
vec3 surfacePost(vec3 color,vec3 p,vec3 n,vec3 view){
 float graphite=dot(color,vec3(.26,.57,.17));
 float skin=1.-step(5.5,vData.x)*step(vData.x,9.5);
 float chest=step(1.5,vData.w);
 float enamel=step(14.5,vData.x);
 float desaturate=max(.06,.44-.39*chest*uHeart-.27*enamel-.17*uStorm);
 color=mix(color,graphite*vec3(.932,.942,1.085),skin*desaturate);
 float fres=pow(1.-clamp(dot(n,view),0.,1.),2.);
 // Broad moon reflection over the worn facets. The two shoulders of the
 // highlight remain visible at a distance, the rough underside stays black.
 if(vData.x<3.5 || vData.x>11.5){
   vec3 reflected=reflect(-view,n);
   float key=max(0.,dot(reflected,vec3(-.673,.693,-.258)));
   float fill=max(0.,dot(reflected,vec3(.816,.461,-.347)));
   float silver=key*key*key;
   float bounce=fill*fill*fill;
   color+=(vec3(.189,.202,.294)*silver+vec3(.133,.085,.271)*bounce)*(.55+.82*fres)*gAO;
 }
 if(uMuzzle.w>0.){
   vec3 ray=uMuzzle.xyz-vW;
   float d2=dot(ray,ray);
   vec3 L=ray*inversesqrt(d2+.0002);
   float lit=max(0.,dot(n,L));
   float sheen=pow(max(0.,dot(n,normalize(L+view))),22.);
   float grazing=fres*max(.0,.51+.49*dot(n,L));
   float penumbra=1./(.42+.37*d2);
   float hard=1.-smoothstep(.23,.61,gRough);
   float diffuse=lit*(.396+sheen*(.21+.73*hard))+.25*grazing+.051;
   color+=mix(vec3(.46,.24,1.04),vec3(1.19,.94,1.55),min(1.,sheen+.53*penumbra))*
          diffuse*penumbra*uMuzzle.w;
   color+=vec3(1.19,.767,1.51)*uMuzzle.w*exp(-5.15*d2);
 }
 return color+uStorm*vec3(.143,.037,.334)*(.08+fres)*(.53+max(0.,n.y)*.71);
}`;

// Each skin panel follows its own pair of fingers. Place tendons, blood
// vessels and healed tears in membrane coordinates so they stretch with it.
export function wingGlass(uniforms){
 return new THREE.ShaderMaterial({
  uniforms,vertexShader:TOON_VERT,defines:{USE_ADATA:1},
  transparent:true,depthWrite:false,side:THREE.DoubleSide,extensions:{derivatives:true},
  fragmentShader:TOON_FRAG_HEAD+`
   uniform float uDragonTime,uDragonHeat,uHeart,uStorm;
   void main(){
    dissolveClip();
    vec3 N=normalize(vN);vec2 uv=vData.yz;
    float fr=1.-abs(dot(N,normalize(cameraPosition-vW)));
    float x=uv.x,y=uv.y,d=min(x,1.-x);
    vec2 q=vec2(x*(.42+.73*y),y*1.83)+vBind.xy*.15;
    float mottling=vnoise(q*4.)+.44*vnoise(q*12.);
    float tissue=vnoise(q*51.);
    float scar=vnoise(vec2(23.,12.)*q+vec2(mottling*.71));
    float holes=smoothstep(.79,.997,y)*scar*.41;
    float seam=exp(-d*22.)+exp(-(1.-y)*65.);
    float rib=pow(.5+.5*cos(x*31.416+1.73*mottling+sin(y*8.)),12.);
    float vein=1.-smoothstep(.012,.041,abs(scar-.527));
    float glow=.48*min(1.,1.25*uDragonHeat)+.66*uStorm+.24*uHeart;
    // Branching bands spread from the proximal metacarpals. Deeper
    // roots and finer capillaries share the same moving membrane.
    float spanPhase=x*3.14159+.25*sin(5.*y+3.*x)+.07*mottling;
    float stem=abs(cos(spanPhase*2.+.5*y));
    float riblet=abs(cos(15.*spanPhase+10.*y+1.23*mottling));
    // Keep a tapered violet trunk even in the distant fight camera.
    // The secondary branches fade out first as the web foreshortens.
    float branchDetail=1.-smoothstep(.013,.05,fwidth(x));
    float cord=exp(-23.*stem)*(.90-.41*y);
    float fork=exp(-13.*riblet)*exp(-2.94*stem)*branchDetail;
    float tension=pow(max(0.,1.-2.*d),3.);
    vec3 c=mix(vec3(.015,.014,.021),vec3(.095,.096,.125),smoothstep(.24,1.38,mottling)*(.55+.49*y));
    c+=vec3(.058,.061,.081)*rib*(.07+y*.24)+vec3(.086,.093,.113)*fr*fr;
    c*=.891+.153*tissue-.218*vein;
    c=mix(c,vec3(.017,.017,.026),.78*seam);
    float sheath=1.-smoothstep(.024,.31,stem);
    vec3 blood=mix(vec3(.24,.095,.56),vec3(.49,.15,.94),uStorm);
    c+=blood*glow*(.39*seam+.095*vein+.94*cord+.48*fork+.14*tension+.18*sheath);
    c+=vec3(.169,.181,.24)*smoothstep(.983,1.,y)*(.36+.45*tissue);
    // Light catches strained folds radiating out of the wrist. With
    // the storm active it passes through fine branching vessels.
    float pleat=.5+.5*cos(x*54.+mottling*3.11+scar*.89+vBind.z*2.4);
    float web=smoothstep(.06,.32,d)*smoothstep(.09,.85,y);
    float tissueLight=web*(.32+.68*mottling)*(.22+.46*pleat+.32*tissue);
    c+=vec3(.079,.047,.136)*tissueLight;
    c+=vec3(.235,.173,.366)*(.53*cord+.23*fork+.15*rib)*(.44+.52*tissue);
    c*=1.-.36*vein-.19*pleat-.46*seam;
    float alpha=clamp(.987-.071*y+.15*seam+.053*tissue-.28*holes-.042*web,.78,.998);
    gl_FragColor=vec4(finish(dissolveEdge(c)),alpha);
   }`
 });
}
