// Key light, reflected local fill, and moisture response of the nine arenas.
// Display RGB is used for the floor glints, linear radiance on architecture.
const SCHEMES=[
  [0xc1dfff,0xffb075,.68], // court: wet flagstones and paper screens
  [0x7cdfff,0xff8fa7,.92], // roof: blue floodlights on rainwater
  [0xffd096,0xff782f,.37], // maple: lanterns through the canopy
  [0xb3eeff,0x72ffc9,.61], // station: long bars of cool light
  [0xe1ceff,0xff904d,.78], // moon: violet pearl and vermilion
  [0xe1b0eb,0xff6929,.47], // furnace: cooled obsidian
  [0x8be9ff,0xa7fff4,.97], // city: shallow water on glass
  [0xa1cdff,0xff9959,.65], // vault: damp slate, light through tracery
  [0xc2daff,0xffcc89,.84]  // astral: alabaster & gold leaf
];
const rgb=n=>'vec3('+[16,8,0].map(k=>(((n>>k)&255)/255).toFixed(4)).join(',')+')';
function scheme(i){
 const [sky,fill,wet]=SCHEMES[i];
 return `
 const vec3 moonKey=${rgb(sky)}, hearth=${rgb(fill)};
 const float glaze=${wet};
 const vec3 keyDir=vec3(-.2644,.2925,.919);
 `;
}

// The same shader runs in the environment capture and the main pass. No
// overlay geometry, extra depth pass or directional shadow map is required.
export function architecturalLight(index){
 return scheme(index)+/* glsl */`
  // Soft, oblique shafts break up long runs of a single material.
  vec3 P=vW-keyDir*(vW.y/keyDir.y);
  vec2 s=P.xz*vec2(.193,.27);
  float shadow=.5+.25*sin(s.x+.48*s.y+sin(s.y*.84))+.25*sin(s.y-s.x*.91);
  float shaft=smoothstep(.19,.87,shadow);
  float foot=smoothstep(-.2,2.78,vW.y+.29*(D.b-.5));
  float slope=clamp(.49+.52*dot(N,keyDir),0.,1.);
  float diff=slope*slope*(.24+.76*shaft);
  float face=clamp(1.-abs(N.y),0.,1.);
  float roughMask=1.-.75*rough;
  float halo=pow(clamp(1.-ndv,0.,1.),3.);
  // Specular streaks broaden with roughness. Vary by the existing normal
  // and roughness maps to keep masonry, gilt trim and glass distinct.
  float rKey=clamp(dot(Rv,keyDir),0.,1.);
  float glint=exp2((rKey-1.)*mix(116.,13.,rough));
  float upright=exp2(-abs(Rv.y-.126)*(14.-9.*rough));
  float spill=exp2(-abs(vW.y-1.6)*.365);
  float low=spill*(.58+.42*dot(N,normalize(vec3(-vW.x,-5.,-vW.z))));
  float matte=1.-smoothstep(.12,.8,vMat.z+emA*uEmis);
  vec3 shade=mix(vec3(.65,.69,.83),vec3(1.04,1.01,.99),.59*shaft+.41*slope);
  vec3 bounce=hearth*hearth*low*(.18+.43*shadow);
  vec3 key=moonKey*moonKey*diff*.65;
  vec3 soft=alb*(key+bounce)*(1.-.67*metal);
  vec3 sheen=moonKey*(glint*.26+halo*(.031+.079*shaft))+
             upright*mix(moonKey,hearth,.58)*(.037+.054*shadow)*face;
  float ao=(.66+.34*foot)*(.83+.17*smoothstep(-.92,.22,N.y));
  vec3 litSurface=lin*shade+soft+sheen*(.3+metal*.97+glaze*.46)*roughMask;
  // Keep relief on vertical surfaces readable beside the emissive trims.
  // A second, coarser sample supplies weathering across adjoining bays.
  vec4 weather=texture2D(tDet,duv*.213+vec2(.21,.57));
  float wash=clamp(.69+1.74*(weather.b-.5)+.81*(D.b-.5),.12,1.);
  float damp=(1.-foot*.72)*glaze*wash;
  float varnish=clamp(1.-rough+.12*damp,.0,1.);
  float edgeLight=exp2(-abs(Rv.y-.1)*mix(8.,46.,varnish));
  vec3 edgeCol=mix(hearth,moonKey,smoothstep(-.27,.52,Rv.x+Rv.z*.57));
  vec3 reflected=edgeCol*edgeLight*(.029+.047*metal)+env*F*(.24+.45*halo);
  litSurface*=.875+.191*wash-.18*damp;
  litSurface+=reflected*varnish*(.43+1.13*damp)*(.34+.66*face);
  // Use the actual court behind the camera, including lit panes, arch
  // soffits and colonnades. The aperture follows the nearest architecture.
  float aperture=skyAccess(vW);
  float porosity=(1.-metal)*smoothstep(.34,.83,vMat.x);
  float run=smoothstep(.385,.631,.57*weather.b+.43*D.b);
  float water=glaze*max(damp,run*(.676+.324*max(0.,N.y))*aperture);
  float coat=surfaceRoughness(N,max(.092,rough*(1.-.47*water)));
  float specOcc=mix(aperture,aperture*aperture,coat);
  // Unvarnished stone should not resolve an upside-down lit window, even
  // when the asset's paint layer has a low base roughness.
  float porosityBlur=(1.-metal)*smoothstep(.21,.46,vMat.x);
  vec3 district=districtReflection(vW,Rv,min(.94,coat+.37*porosityBlur));
  vec3 capture=toLin(district)*(1.-.76*porosityBlur);
  litSurface*=mix(.51,1.13,aperture)*(.82+.32*wash-.33*porosity*water);
  // Anisotropic highlight along the brushing of the metalwork.
  vec3 across=normalize(cross(Ng,abs(Ng.y)>.91?vec3(0,0,1):vec3(0,1,0)));
  vec3 offset=Rv-keyDir;
  float H=dot(offset,across);
  float brushed=exp2(-max(0.,dot(offset,offset)-.939*H*H)*mix(74.,9.,coat));
  float polished=1.-coat;
  vec3 reflectance=F+(.027+.075*water)*polished+.13*metal;
  vec3 bounced=capture*(.74+1.17*polished)+moonKey*(.036+.37*brushed)*metal;
  litSurface+=bounced*reflectance*(.23+.77*specOcc);
  // Darker seams and paired edge-light on the raised lips of dressed rock.
  float exposed=smoothstep(.29,.73,D.b)*porosity;
  float grain=clamp(.43+1.53*(weather.b-.5)+.49*D.b,.12,1.);
  litSurface*=mix(1.,.49+.65*grain+.24*exposed,porosity);
  litSurface+=hearth*.042*porosity*water*aperture*max(.0,dot(N,normalize(vec3(.41,.53,-.73))));
  lin=mix(lin,litSurface*ao,matte);
 `;
}
// Small construction details use each existing architecture batch. The
// pedestal, door reveals and eaves are all outside the movement radius.
function buildingTrim(b,id) {
 const bronze={col:0xa1865b,rough:.28,metal:.72};
 const post={col:0x373041,rough:.42,metal:.18};
 const steel={col:0x5e6d78,rough:.23,metal:.74};
 const dark={col:0x192431,rough:.46,metal:.32};
 const ice={col:0x8bdded,rough:.29,metal:.31,emis:.67};
 const rim={col:0xeec387,rough:.34,metal:.36,emis:.55};
 if(id===0) {
   // Twin doors, transom and deep timber framing in the white rain court.
   for(let j=-3;j<=3;j++) {
     const x=5.42*j;
     b.box(x,2.92,21.73,.29,5.86,.396,post);
     b.box(x,.29,21.732,.378,.56,.463,steel);
     b.box(x,.58,21.731,.403,.071,.478,bronze);
     b.box(x,5.5,21.61,.478,.306,.78,post);
     b.box(x,5.65,21.51,.737,.11,.947,bronze);
   }
   for(let i=0;i<68;i++){
     const x=(i-33.5)*.55;
     b.box(x,5.688,20.612,.122,.19,1.49,post);
     b.box(x,5.684,19.861,.127,.15,.087,bronze);
   }
   for(const side of [-1,1]){
     for(let j=0;j<14;j++)b.box(side*(.28+.189*j),2.484,21.841,.051,4.937,.107,post);
     for(const y of [.302,1.073,3.612,4.925]){
       b.box(side*1.522,y,21.755,2.741,.125,.119,post);
       b.box(side*1.522,y+.069,21.722,2.728,.018,.054,bronze);
     }
     b.box(side*2.91,2.59,21.636,.325,5.13,.425,post);
     b.box(side*2.817,2.62,21.418,.048,4.68,.05,rim);
     b.box(side*.377,2.25,21.666,.061,.823,.08,bronze);
     for(const x of [4,10.75,16.5])b.box(x*side,1.02,21.748,.042,1.86,.053,rim);
   }
   b.box(0,5.16,21.582,6.388,.34,.66,post);
   b.box(0,5.306,21.235,6.522,.065,.081,bronze);
   b.box(0,5.443,21.884,34.952,.201,.412,post);
   b.box(0,5.325,21.771,34.92,.039,.034,rim);
   b.box(0,.212,21.678,35.29,.4,.831,post);
 } else if(id===1){
   // Roof-top chiller with louvers, staggered piping and a service hatch.
   for(const side of [-1,1]){
     for(let k=0;k<2;k++){
       const x=side*(2.12+2.138*k);
       b.box(x,2.257,21.53,1.89,3.71,.149,dark);
       for(let j=0;j<18;j++)b.box(x,.641+.191*j,21.39,1.853,.07,.164,steel);
       b.box(x,3.941,21.274,1.74,.032,.076,ice);
       b.box(x,4.062,21.321,1.901,.139,.269,steel);
     }
     b.box(.95*side,2.247,21.503,.099,3.915,.239,steel);
     b.box(.91*side,2.314,21.366,.021,3.79,.053,ice);
     for(let k=0;k<3;k++){
       const x=(5.444+.31*k)*side;
       b.tube([x,.018,21.619],[x,4.739+k*.217,21.619],.102,.102,8,steel);
       for(const y of [.39,2.19,3.97])b.cyl(x,y,21.619,.125,.125,.063,8,dark);
     }
   }
   b.box(0,2.201,21.547,1.787,4.201,.151,dark);
   b.box(.603,2.673,21.399,.285,.487,.055,steel);
   b.box(.603,2.771,21.352,.205,.047,.044,ice);
 } else if(id===3){
   // Door seams, sill and suspension line on the station platforms.
   for(const side of [-1,1]) {
     for(let j=0;j<13;j++) {
       const z=-22.1+3.8*j;
       for(const k of [-1,1])b.box(24.352*side,2.16,z+.424*k,.074,3.538,.036,dark);
       b.box(24.344*side,2.234,z,.056,3.571,.033,steel);
       b.box(24.32*side,3.637,z,.070,.039,.653,ice);
     }
     b.box(24.31*side,.738,0,.122,.132,52.,steel);
     b.box(16.59*side,6.755,0,.236,.279,63.81,dark);
     b.box(16.588*side,6.609,0,.178,.04,63.78,ice);
   }
 }
}
export function lightArchitecture(kit,index){
 const light=architecturalLight(index);
 if(kit.batches.architecture)buildingTrim(kit.batches.architecture.b,index);
 for(const [name,entry] of Object.entries(kit.batches)){
   if(entry.b.empty)continue;
   entry.o={...entry.o,finishLight:light+(name==='architecture'?facade(index):'')};
 }
}

// The near roof towers, platform carriages and shoji are built into the
// original architecture batch. Their lights are held to local metres.
function facade(index){
 if(index===1)return /* glsl */`
   vec2 facadeUv=vec2(abs(Ng.x)>.6?vW.z:vW.x,vW.y);
   vec2 bay=facadeUv/vec2(1.52,2.87);
   vec2 fracBay=abs(fract(bay)-.5);
   vec2 aa=min(.28*fwidth(bay),vec2(.19));
   vec2 lite=1.-smoothstep(vec2(.344,.282)-aa,vec2(.434,.347)+aa,fracBay);
   float pane=lite.x*lite.y;
   float sector=kHash2(floor(bay)+floor(vW.xz*.19)*.38);
   float facade=smoothstep(29.,35.,length(vW.xz))*step(abs(Ng.y),.3);
   float luma=.01+.073*pow(sector,2.)+.46*step(.78,sector);
   float strip=1.-smoothstep(.021,.064,abs(fract(bay.y)-.76));
   float blinds=.68+.32*cos(bay.y*61.);
   float divider=smoothstep(.006,.025,abs(fract(bay.x)-.5));
   float ambient=step(.71,sector)*.91;
   luma*=mix(.81,1.62,strip)*mix(1.,blinds,ambient)*(.41+.59*divider);
   vec3 windows=mix(vec3(.133,.31,.59),vec3(.84,.59,.35),step(.85,sector));
   float led=exp2(-abs(fract(bay.y)-.733)*20.);
   vec2 corner=fract(bay)-.5;
   vec3 glazed=normalize(Ng+across*((sector-.5)*.023+corner.x*.01)+vec3(0.,corner.y*.01,0.));
   vec3 reflection=districtReflection(vW,reflect(-V,glazed),.18);
   vec3 interior=windows*luma*(.54+led)*(.45+.55*shaft);
   float grid=smoothstep(.018,.056,min(.409-fracBay.x,.32-fracBay.y));
   vec3 openPane=mix(interior*.56,interior,grid)+reflection*(.19+.39*halo);
   lin=mix(lin,lin*(.31+.29*pane)+openPane*pane,facade);
 `;
 if(index===0)return /* glsl */`
   float paper=step(.65,vCol.x)*step(21.93,vW.z)*step(.7,abs(Ng.z));
   float lamp=exp2(-.18*sq(abs(vW.x)-8.4)-.33*sq(vW.y-2.35));
   vec2 weave=vec2((vW.x+17.)/1.4,vW.y/1.25);
   vec2 fold=abs(fract(weave+.5)-.5);
   float edge=min(fold.x,fold.y);
   float paperShade=smoothstep(.019,.189,edge);
   float beam=smoothstep(.06,.34,abs(fract(vW.x/5.42+.5)-.5));
   lin*=mix(1.,(.70+.30*paperShade)*(.71+.29*beam),paper);
   lin+=vec3(.52,.247,.089)*lamp*paper;
   lin+=paper*vec3(.51,.263,.095)*exp2(-abs(vW.y-5.25)*2.6)*(.28+.72*paperShade);
 `;
 if(index===3)return /* glsl */`
   float cabin=(1.-smoothstep(.064,.12,abs(abs(vW.x)-24.38)))*step(1.99,vW.y)*step(vW.y,3.18);
   float bulb=exp2(-abs(vW.y-3.08)*4.)*(.47+.53*cos(vW.z*1.65));
   float post=smoothstep(.034,.073,abs(fract(vW.z*.53)-.5));
   vec3 cabinReflect=districtReflection(vW,reflect(-V,Ng),.145);
   lin+=post*cabin*(vec3(.49,.67,.78)*(.029+.43*bulb)+cabinReflect*(.35+.38*halo));
 `;
 return '';
}

export function floorLight(index){
 return scheme(index)+/* glsl */`
 // Scalar relief -> world-space slope, using the inverse of the local
 // screen-to-ground Jacobian. The shinier lip stays on the lit side as
 // the camera turns or changes FOV. Reject subpixel features at distance.
 vec3 reliefNormal(vec2 p,float h){
   vec2 a=dFdx(p),b=dFdy(p);
   float det=a.x*b.y-b.x*a.y;
   vec2 g=(vec2(b.y,-b.x)*dFdx(h)+vec2(-a.y,a.x)*dFdy(h))
           *sign(det)/max(1.e-9,abs(det));
   g*=inversesqrt(1.+dot(g,g)*13.);
   return normalize(vec3(-g.x,1.,-g.y));
 }
 // Low-tier environment proxy. Trace each reflected ray to the foot of
 // the surrounding landmarks. The pattern resolves metres above ground,
 // not a repeating screen-space gradient.
 vec3 rimLight(vec2 p,vec3 R,float blur){
   float horiz=max(.001,length(R.xz));
   vec2 dir=R.xz/horiz;
   float k=dot(dir,p);
   float dist=max(.01,sqrt(max(0.,sq(22.)-dot(p,p)+k*k))-k);
   vec2 edge=p+dist*dir;
   float z=max(0.,dist*R.y/horiz),ang=atan(edge.x,edge.y+.0001)*.15915494;
   float inv=1.-smoothstep(13.,29.,z);
   float t=ang*32.,id=floor(t);
   float rnd=mix(kHash(mod(id,32.)+23.),kHash(mod(id+1.,32.)+23.),smoothstep(.28,.72,fract(t)));
   float towers=1.-smoothstep(5.+11.*rnd,7.+11.*rnd,z);
   vec3 color=moonKey*(.12+.14*inv)*(1.-.71*towers);
   ${index===5?`
    float q=abs(fract(ang*8.-.63+.5)-.5);
    float tip=smoothstep(.0,.08,.26-q-z*.022);
    float ore=exp2(-q*9.)*(.36+.64*tip);
    float coal=exp2(-.47*z);
    color=vec3(.113,.046,.11)+vec3(.87,.23,.044)*coal;
    color+=vec3(.85,.12,.273)*ore*(1.-smoothstep(3.,10.,z));
    color+=hearth*exp2(-11.*abs(q-.44))*(1.-smoothstep(5.,12.,z))*.72;
   `:index===6?`
    float q=abs(fract(ang*20.)-.5);
    float strip=exp2(-q*(24.-18.*blur));
    float water=exp2(-abs(z-6.)*.78);
    color+=mix(moonKey,hearth,rnd)*(.61*strip+.24*water+.16*rnd)*inv;
    color+=hearth*.29*exp2(-abs(z-2.2)*.84)*towers;
   `:index===7?`
    float q=abs(fract(ang*10.+.5)-.5);
    float ray=exp2(-abs(q-.21)*(11.-5.*blur));
    float window=smoothstep(.12,.32,q)*(1.-smoothstep(11.,17.,z));
    color+=moonKey*(.55*ray+.32*window)*inv;
    color+=hearth*.73*exp2(-abs(q-.36)*15.-z*.48);
   `:index===1||index===3?`
    float bay=abs(fract(ang*26.+.5)-.5);
    float lamp=exp2(-bay*(11.-7.*blur));
    color+=mix(moonKey,hearth,rnd)*(.58*lamp+.18*rnd+.22*exp2(-abs(z-6.)*.77))*towers;
   `:`
    float bay=abs(fract(ang*12.+.5)-.5);
    float lantern=exp2(-bay*(15.-8.*blur)-abs(z-2.8)*.62);
    color+=hearth*(.93*lantern+.089*(.35+rnd)*towers);
    color+=moonKey*.13*exp2(-abs(z-4.)*.7);
   `}
   return color;
 }
 vec3 lustre(vec2 p,vec3 N,vec3 V,float damp,float smoothness){
   vec3 R=reflect(-V,N);
   float fres=1.-clamp(dot(N,V),0.,1.);
   float moon=clamp(dot(R,keyDir),0.,1.);
   float halo=exp2((moon-1.)*16.);
   float core=exp2((moon-1.)*(69.+smoothness*148.));
   float disc=exp2(-abs(moon-.9946)*(157.+smoothness*443.));
   float wet=glaze*(.35+.65*damp);
   vec3 emit=moonKey*(.11*halo+.203*core+.29*disc)*wet;
   // Real point lights: use a soft finite aperture instead of a singular
   // half-vector lobe. Most lamps are just outside the playable ring.
   vec3 lamps=vec3(0.);
   for(int j=0;j<4;j++){
     vec3 l=uKLp[j].xyz-vW;
     float d2=dot(l,l)+.01;
     float f=max(0.,1.-d2*abs(uKLp[j].w));
     float facing=max(0.,dot(l,R)*inversesqrt(d2));
     float sheen=exp2((facing-1.)*(24.+84.*smoothness));
     lamps+=uKLc[j]*((.46*sheen+.09*sq(facing))*f*f/(3.+d2));
   }
   emit+=min(vec3(.245),lamps)*wet;
   if(uMirror<.5){
     vec3 env=rimLight(p,R,1.-smoothness);
     emit+=env*(.11+.68*pow(fres,2.4))*wet;
   }
   return emit;
 }
 `;
}
