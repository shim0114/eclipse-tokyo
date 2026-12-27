import {buildingGLSL} from './building_skin.js';
// Atmospheric perspective, patterned cladding and hand-drawn motion graphics.
// The building fronts have their own texture coordinates; adjacent curved
// sections share the same coordinates along an electronic marquee.
export const facadeLight=/* glsl */`
varying vec3 vP,vN;
varying vec4 tint;
varying vec2 pane;
uniform float clock;
uniform vec3 haze,halo;
uniform vec3 lunar;
${buildingGLSL}
float random1(vec2 x){vec3 p=fract(vec3(x.xyx)*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float stroke(float v,float w){float a=max(fwidth(v),.00085);return 1.-smoothstep(w-a,w+a,abs(v));}
float disk(vec2 p,float r){return 1.-smoothstep(r-.006,r+.006,length(p));}
vec3 marquee(vec2 uv,vec3 ink,float kind){
 vec2 p=uv-.5;
 float t=clock*.48,rad=length(p),a=atan(p.y,p.x);
 vec3 paper=mix(ink*.18,vec3(.05,.039,.16),uv.y);
 vec3 ice=vec3(.91,1.36,1.52);
 float edge=stroke(rad-.401,.002)+stroke(rad-.37,.002)*step(.55,cos(90.*a));
 paper+=ink*.63*edge;
 if(kind<.5){
   // Neon koi. Two lacquered fish swim in opposite phases.
   for(int j=0;j<2;j++){
     float w=t+3.14159*float(j);
     vec2 q=mat2(cos(w),sin(w),-sin(w),cos(w))*p;
     q.y-=.23+.035*sin(16.*q.x+t*4.);
     float body=disk(q*vec2(.51,1.),.096);
     float koiMark=disk(q+vec2(.11,-.04),.055)+disk(q-vec2(.067,.066),.068);
     float fin=disk((q-vec2(.176,0.))*vec2(1.2,1.),.092)*smoothstep(.11,.245,q.x+abs(q.y)*.37);
     paper=mix(paper,mix(ice,ink,clamp(koiMark,0.,1.)),body);
     paper+=ink*fin;paper*=1.-disk(q+vec2(.117,.037),.014);
   }
 }else if(kind<1.5){
   // Folding blossom with gold pollen.
   float s=sin(5.*a+t*.7),b=rad-.245-.078*s;
   paper+=ink*(.51*stroke(b,.05)+.81*stroke(b+.03,.007)+.37*stroke(b+.105,.013));
   paper+=ice*(.72*stroke(rad-.102,.026)+.54*stroke(rad-.15,.014)*step(.42,sin(36.*a)));
 }else if(kind<2.5){
   // A rabbit mascot. Ears bend as it bobs.
   vec2 q=vec2(abs(p.x),p.y-.038*sin(2.8*t));
   float ear=disk(vec2((q.x-.075-q.y*(.21+.081*cos(t)))*2.48,q.y-.139),.204);
   float head=disk((q+vec2(0.,.085))*vec2(.814,1.),.191);
   paper=mix(paper,ice*.85,max(ear,head));
   paper=mix(paper,ink,disk(vec2((q.x-.075-q.y*(.21+.081*cos(t)))*3.1,q.y-.166),.115));
   paper+=ink*.52*disk(q-vec2(.137,-.135),.031);
   paper*=1.-.97*max(disk((q-vec2(.09,-.087))*vec2(1.,.74),.023),disk(q-vec2(0.,-.13),.015));
 }else{
   float r=rad+.034*sin(5.*a+t*4.)+.069*cos(2.*a+t);
   paper+=ink*(1.-smoothstep(.25,.32,r))*(.35+.42*step(.6,fract(16.*r-t)));
   paper+=ice*(stroke(r-.274,.008)+stroke(r-.163,.008)+stroke(rad-.302,.002));
 }
 float track=step(.923,abs(uv.y-.5)*2.)*step(.52,fract(uv.x*33.-t*3.));
 return (paper+ink*.46*track)*(.94+.06*sin(uv.y*408.));
}

// A virtual row of illuminated towers behind the camera. The projection
// moves with eye position, but lamp coordinates stay anchored to the street.
// Each glazed surface takes the corresponding part of the skyline without
// a second render pass. The moon is the light source already in this world.
vec3 cityRadiance(vec3 eye,vec3 n,vec3 tangent,float f,float wobble){
 // Slight bowing of glass and vertical run-off break the reflection
 // over large, flat curtain walls but preserve shop silhouettes.
 vec4 streak=texture2D(panels,vBuilding.xy*vec2(.39,.071));
 vec2 slope=(streak.rg-.5)*.051;
 vec3 bent=normalize(n+tangent*slope.x+vec3(0.,slope.y,0.));
 vec3 ray=reflect(-eye,bent);
 vec3 toward=normalize(lunar-vP);
 float align=max(.0,dot(ray,toward));
 float moon=align*align;moon*=moon;moon*=moon;moon*=moon;
 vec2 env=vec2(dot(vP,tangent),vP.y)+vec2(dot(ray,tangent),ray.y)*(29.+wobble);
 float block=floor(env.x*.127);
 float h=random1(vec2(block,37.));
 vec2 uv=vec2(fract(env.x*.127),env.y/(17.+h*36.));
 float skyline=smoothstep(-.5,.13,uv.y)*(1.-smoothstep(.92,1.1,uv.y));
 float edge=abs(uv.x-.5), strip=abs(uv.x-(.17+.46*h));
 float line=1./(1.+strip*strip*963.);
 // Structural beams are lit from above. Adjacent reflective bays have
 // different tints, as in low-emissivity and anodised glazing.
 float prism=abs(fract((env.x+env.y*.076)*.19)-.5);
 float needle=1./(1.+prism*prism*5800.);
 float thermal=smoothstep(.41,.89,h);
 vec3 zinc=mix(vec3(.43,.717,1.4),vec3(1.28,.83,.48),thermal);
 vec3 tintLight=mix(vec3(.35,.65,1.22),halo,h*.9);
 vec3 sky=mix(haze*.92,vec3(.045,.084,.231),smoothstep(.08,.876,ray.y));
 float aurora=abs(ray.y-ray.x*.218-.414+.069*sin(ray.z*12.));
 sky+=vec3(.39,.288,.588)/(.972+26.*aurora);
 vec3 district=tintLight*(.157+h*.185-.22*edge+1.342*line);
 district+=zinc*needle*(.44+.626*h);
 district+=vec3(.142,.321,.57)*smoothstep(.55,.97,uv.y);
 float panel=1.-smoothstep(.26,.37,edge);
 float night=1.-smoothstep(11.,24.,abs(env.y-8.));
 district+=night*panel*mix(halo,vec3(.97,.346,.727),h)*(.21+.71*h);
 float scan=fract(env.y*.245+h*.66);
 district+=panel*vec3(.92,.81,.724)*(.48+.41*h)*(1.-smoothstep(.013,.09,abs(scan-.35)));
 vec3 light=mix(sky,district,skyline);
 // Animated billboard wash on the lower floors. A slow change of
 // exposure keeps the windows from blinking like point lights.
 float wash=.8+.2*sin(clock*1.147+2.93*block);
 light+=halo*(wash*panel*.48*night*line);
 light+=zinc*(.27*moon+.16*line)*(.16+.84*night);
 light+=vec3(.67,.85,1.18)*moon*(.38+1.76*moon*moon*moon);
 light+=mix(vec3(.26,.4,.74),halo,.48)*(.43/(1.+.026*env.y*env.y));
 // Glazed towers catch the colours of actual nearby lit strips.
 vec3 reflected=streetImage(ray,.91);
 light=mix(light,light*.72+reflected*1.58,.88*(1.-smoothstep(42.,104.,length(vP.xz))));
 float glancing=1.-f;
 float clear=surfaceRoughness(bent,.126+.41*abs(streak.a-.352));
 vec3 local=districtReflection(vP,ray,clear);
 float vis=skyAccess(vP);
 float nearby=1.-smoothstep(37.,80.,length(vP.xz));
 // Reflection is strongest along the outer face. Keep the warm interior
 // visible through the centre of the window.
 float fres=glancing*glancing;
 vec3 coat=light*(.146+.492*fres)+local*(.462+.68*fres)*nearby;
 return coat*(.49+.55*vis);
}
void main(){
 vec3 n=normalize(vN);
 vec3 d=cameraPosition-vP;float s=length(d);d/=max(s,.01);
 float f=clamp(abs(dot(n,d)),0.,1.);
 float l=.42+.47*max(0.,dot(n,normalize(vec3(-.43,.65,.35))))+.18*smoothstep(-.15,1.,n.y);
 vec3 c=tint.rgb;
 float m=tint.w;
 if(m>2.5){
    vec3 T=vec3(n.z,0.,-n.x);
    vec2 ray=vec2(dot(d,T),d.y)/max(.26,f);
    float fixture=exp(-32.*abs(pane.y-.862-.067*ray.y));
    vec2 room=pane+ray*.14;
    float post=1.-smoothstep(.034,.072,abs(room.x-.69));
    float seat=(1.-smoothstep(.18,.27,room.y))*.5;
    c*=.54+.46*pane.y-.24*post-seat*.58;
    c+=fixture*vec3(.66,.74,.81)+streetImage(reflect(-d,n),.86)*.64;
    c+=districtReflection(vP,reflect(-d,n),.18)*(.242+.576*(1.-f));
    c*=.54+.46*smoothstep(.004,.128,min(pane.x,1.-pane.x));
 }else if(m<-9.5){
    c=marquee(pane,c,-10.-m);
 }else if(m<-8.5){
    vec2 g=vP.xz*.08+clock*vec2(.012,.026);
    vec2 i=floor(g),q=fract(g);q=q*q*(3.-2.*q);
    float f1=mix(mix(random1(i),random1(i+vec2(1.,0.)),q.x),mix(random1(i+vec2(0.,1.)),random1(i+1.),q.x),q.y);
    c=haze*(.26+.69*f1)+halo*.16*pow(f1,3.);
 }else if(m<-7.5){
    float side=.5+.5*n.x;
    c*=.92+.437*side;
    c+=.12*halo*side*smoothstep(11.,52.,vP.y);
 }else if(m<-6.5){
    // Fine ceramic tiles with rolled edges, gilded seams and a lip under the eave.
    float row=fract(pane.y*7.),ridge=fract(pane.x*4.);
    c*=l*(.72+.32*row+.33*sin(6.283*ridge));
    c+=vec3(.23,.21,.31)*stroke(ridge-.34,.053);
    c+=vec3(.46,.285,.117)*stroke(pane.y-.04,.017);
 }else if(m<-5.5){
    // Warm light between the ribs of a paper lantern.
    c*=.79+.21*cos(pane.y*82.)+.095*sin(pane.y*13.);
    c*=.81+.25*f;
 }else if(m<-4.5){
    // Backlit wooden louvers, with narrower glazing bars above the transom.
    vec2 screen=pane*vec2(5.,4.);
    vec2 q=abs(fract(screen)-.5),aa=clamp(.42*fwidth(screen),vec2(.003),vec2(.425));
    vec2 joint=1.-smoothstep(vec2(.443,.456)-aa,vec2(.443,.456)+aa,q);
    float lattice=joint.x*joint.y;
    c*=mix(.106,.51+.33*pane.y,lattice);
    c*=.65+.35*smoothstep(.0,.092,min(pane.x,1.-pane.x));
    c+=.13*vec3(1.,.54,.31)*lattice*cos(pane.x*3.14);
 }else if(m<-3.5){
    // Display shelves sit behind a pane with a lit top rail. The dark
    // reveal on either side grows wider as the view grazes the shop.
    vec3 tangent=vec3(n.z,0.,-n.x);
    vec2 ray=vec2(dot(d,tangent),d.y)/max(.22,f);
    vec2 q=pane-.127*ray;
    vec2 grid=q*vec2(13.,6.);
    float item=random1(floor(grid));
    vec2 book=fract(grid);
    vec2 jamb=min(q,1.-q);
    float reveal=smoothstep(-.016,.06,min(jamb.x,jamb.y));
    float shelf=1.-smoothstep(.04,.136,book.y);
    c=mix(c,c.bgr,.27*step(.8,item))*(.23+.54*item+.24*book.y);
    c*=.48+.52*smoothstep(.025,.13,book.x);
    c*=.25+.75*reveal;
    c+=vec3(.27,.198,.146)*shelf*reveal;
    // A deeper shop interior beyond the first window display.
    float storey=floor(vBuilding.y*.22);
    float venue=random1(vec2(floor(vBuilding.z*2.),storey));
    float suite=venue<.31?.673:venue<.62?.269:venue<.87?.789:.069;
    vec3 shop=officeView(pane,ray*vec2(1.3,1.13),suite);
    float brightness=dot(shop,vec3(.214,.692,.094));
    shop=mix(vec3(brightness),shop,.417);
    c=mix(c,(vec3(.65,.64,.613)+.31*tint.rgb)*shop,.51*reveal);
    vec2 frame=min(pane,1.-pane);
    vec3 reflection=cityRadiance(d,n,tangent,f,.081);
    float glassOcclusion=skyAccess(vP);
    c*=mix(.61,.94,glassOcclusion);
    c+=reflection*(.74+.36*reveal);
    float lintel=smoothstep(.015,.15,pane.y)*(1.-smoothstep(.83,1.,pane.y));
    c*=.51+.49*lintel;
    c+=vec3(.156,.229,.286)*exp(-49.*abs(pane.y-.723))*(1.-.49*f);
    c+=vec3(1.39,1.02,.65)*(.76*stroke(q.y-.93,.012)+.25*exp(-abs(q.y-.93)*16.))*reveal;
    float edge=min(frame.x,frame.y);
    c*=.18+.82*smoothstep(.014,.047,edge);
    c+=vec3(.21,.226,.29)*stroke(edge-.027,.003);
    #ifdef SPILL_LIGHT
      c+=vSpill*(.36+.62*(1.-f));
    #endif
 }else if(m<-2.5){
    // Silk pennant: contrasting border, mon and woven trim.
    vec2 q=vec2(pane.x-.5,(pane.y-.5)*2.4);
    float crest=length(q)-.208-.058*cos(5.*atan(q.x,q.y));
    c=mix(c,vec3(1.21,.817,.54),clamp(stroke(crest,.048)+stroke(abs(q.x)-.432,.01)+stroke(abs(q.y)-1.09,.012),0.,1.));
    c*=.75+.25*sin(pane.x*10.+clock*1.37+vP.y*.45);
 }else if(m<-1.5){
    vec2 pos=vec2(vP.x+.36*vP.z,vP.y-.45*vP.z)*10.;
    float small=random1(floor(pos));
    float bloom=smoothstep(.54,.59,small)*(1.-smoothstep(.10,.43,length(fract(pos)-.5)));
    c*=.67*l+.19+.26*small;
    c+=vec3(.48,.43,.46)*bloom;
 }else if(m<-.5){
    // Curtain wall. One tangent-space bay per window, gathered into
    // larger suites. Recess, spandrel and sill share a filtered footprint.
    vec3 tangent=vec3(n.z,0.,-n.x);
    float plane=floor(abs(vBuilding.z)*32.+.5)/32.;
    float aspect=.5+.5*sin(plane*1.24);
    vec2 p=vBuilding.xy*vec2(.478+.225*aspect,.317+.059*aspect);
    vec2 id=floor(p),uv=fract(p),q=abs(uv-.5);
    vec2 aa=min(.48*abs(fwidth(p)),vec2(.37))+.008;
    float detail=1.-smoothstep(.10,.44,max(aa.x,aa.y));
    float rnd=random1(id+floor(plane+.317));
    float row=random1(vec2(floor(p.x*.25),id.y));
    float style=random1(vec2(id.y,floor(plane+.317)));
    float occupancy=smoothstep(.477,.624,.714*row+.286*rnd);
    vec2 limits=vec2(.414+.049*aspect,.428-.113*aspect);
    vec2 inset=limits-q;
    vec2 edge=smoothstep(-aa,aa,inset);
    float glass=edge.x*edge.y;
    float wall=clamp(1.-glass,0.,1.);
    vec3 white=mix(vec3(.465,.758,1.184),vec3(1.227,.814,.565),smoothstep(.37,.796,.46*rnd+.54*style));
    white=mix(white,vec3(.86,1.051,.992),.64*step(.89,style));
    // With distance, blend the subpixel furniture and glints into a
    // single reflected sky term. The same offices stay lit at both scales.
    float farMix=smoothstep(52.,84.,s);
    if(farMix<1.){
      vec2 ray=vec2(dot(d,tangent),d.y)/max(.19,f);
      // The far wall, partition shadows and strip lights have different depths.
      vec2 room=uv-ray*.27;
      vec2 reveal=min(room,1.-room);
      float shade=smoothstep(-.035,.13,min(reveal.x,reveal.y));
      float fixture=.156+.25*style;
      vec2 lamp=abs(uv-.5-vec2((.3-rnd)*.213,.128+.112*row)-ray*(.071+.147*style));
      vec2 bulb=vec2(fixture,.021+.021*style);
      vec2 tube=1.-smoothstep(bulb-aa,bulb+aa,lamp);
      float ceiling=tube.x*tube.y*(1.-.746*smoothstep(.21,.37,abs(rnd-.55)));
      float blinds=.5+.5*cos(room.y*64.);
      float slats=step(.78,rnd)*(.71-.35*blinds)*smoothstep(rnd-.51,rnd-.45,room.y);
      float divider=step(.47,row)*step(.76,room.x);
      float shadeBand=smoothstep(.33,.65,abs(.5-room.x));
      float furniture=step(.555,fract(room.x*2.37+rnd))*step(room.y,.182+.251*rnd);
      float level=mix(.52,.092+.479*uv.y+.37*shade,detail);
      level*=1.-.69*detail*max(furniture,slats);
      level*=1.-.51*detail*max(divider,shadeBand);
      vec3 roomLight=officeView((uv-.5)/(limits*2.)+.5,ray*vec2(1.86,1.51),random1(id*1.17+floor(plane+.317)));
      float blindCover=smoothstep(.66,.91,rnd)*smoothstep(.39,.56,uv.y);
      roomLight=mix(roomLight,vec3(.59+.16*blinds),blindCover);
      vec3 interior=mix(vec3(1.),roomLight,.89*detail);
      vec3 lit=white*occupancy*(.48+.69*rnd)*(level*interior+.84*ceiling*detail);
      // An off-axis refraction per pane breaks up overly perfect reflections.
      vec2 skew=vec2(rnd-.5,style-.5)*.021+(uv-.5)*.012;
      vec3 ng=normalize(n+tangent*skew.x+vec3(0.,skew.y,0.));
      vec3 clearcoat=cityRadiance(d,ng,tangent,f,(rnd-.5)*.417);
      // A continuous bevel across the edge of the glass counterbalances
      // the matte painted slab. Avoid the bevel on far, subpixel windows.
      float sheen=.39*exp(-47.*abs(inset.x-.028))+.52*exp(-57.*abs(inset.y-.027));
      clearcoat*=.52+.58*aspect+detail*sheen;
      clearcoat*=mix(vec3(.67,.945,1.04),vec3(1.055,.862,.994),aspect);
      float shadow=1.-smoothstep(.01,.106,min(inset.x,inset.y));
      vec3 glazing=(clearcoat+lit*(.64+.36*f)+tint.rgb*.28)*(1.-.41*shadow*detail);
      float fringe=1.-smoothstep(.016,.016+aa.x,abs(inset.x));
      glazing*=.81+.19*smoothstep(.011,.093,min(inset.x,inset.y));
      float ledge=1.-smoothstep(.018,.018+aa.y,abs(uv.y-.5+limits.y+.025));
      float panel=smoothstep(.018,.095,min(uv.y,1.-uv.y));
      vec3 frame=tint.rgb*(.33+.46*panel)*(.51+.79*l)+clearcoat*(.21+.39*fringe);
      frame+=vec3(.088,.141,.197)*(ledge+.26*fringe)*detail;
      vec4 cladding=texture2D(panels,vBuilding.xy*.333);
      float drip=texture2D(masonry,vBuilding.xy*vec2(.34,.17)).b;
      float dripZone=exp(-5.*abs(uv.y-.07));
      frame*=.70+.61*cladding.b+(drip-.5)*dripZone*.92;
      float seam=1.-smoothstep(.002,.007+aa.y,min(uv.y,1.-uv.y));
      frame*=1.-.43*seam*detail;
      frame+=clearcoat*.24*(1.-cladding.a)*panel;
      float cavity=skyAccess(vP);
      frame*=.51+.58*cavity;
      c=mix(glazing,frame,wall);
      // A run of office lights washes down over the floor below it.
      c+=white*(occupancy*.102*exp(-abs(uv.y-.737)*6.5));
      // A recessed maintenance floor casts a fine run of light on the
      // neighbouring transom, interrupted at each vertical glazing bar.
      float band=step(.85,style)*(.32+.68*smoothstep(.067,.166,inset.x));
      c+=white*band*detail*(.62*(1.-smoothstep(.011-aa.y,.011+aa.y,abs(uv.y-.094)))+.19*exp(-18.*uv.y));
    }
    if(farMix>0.){
      float fresnel=(1.-f)*(1.-f);
      vec3 reflected=mix(haze,vec3(.18,.31,.482),aspect)*(.285+.466*fresnel);
      vec3 lamp=white*occupancy*(.203+.38*rnd)*(.68+.41*uv.y);
      vec3 skyline=mix(tint.rgb*(.68+l*.51),reflected+lamp,glass);
      // Distant blocks share the moving skyline highlights, but their
      // lower detail is integrated into soft strips instead of bright dots.
      vec3 wo=reflect(-d,n);
      float edgeBand=exp2(-abs(wo.y-.17-.13*wo.x)*14.);
      float rise=smoothstep(-.56,.176,wo.y);
      vec3 upper=mix(halo,vec3(.42,.54,.92),rise);
      skyline+=upper*(.078*rise+.178*edgeBand)*glass*(.48+.92*fresnel);
      float stripe=1.-smoothstep(.009,.071+aa.y,abs(uv.y-.741));
      vec2 bare=abs(fract(p*vec2(.1,.17)+.5)-.5);
      float web=1.-smoothstep(.002,.028,min(bare.x,bare.y));
      skyline*=.754+.213*row-.193*web;
      skyline+=white*glass*occupancy*(.319*stripe+.11*rise);
      skyline+=upper*(.11*web+.074*stripe)*rise;
      // A band of ceiling lights and the bright inner edge of a
      // mullion retain their colour at long range. Integrate the light
      // strip over its projected height to avoid sparkling subpixel dots.
      float stripWidth=.032+aa.y;
      float strip=(1.-smoothstep(.0,stripWidth,abs(uv.y-.698)))*(.032/stripWidth);
      float glint=1.-smoothstep(.0,.042+aa.x,abs(inset.x-.044));
      float section=step(.36,style)*smoothstep(.29,.67,row);
      skyline+=white*glass*(.26+.86*section)*occupancy*(.15+.35*rnd+1.51*strip);
      skyline+=(.047+.126*edgeBand)*upper*glint*detail;
      skyline*=.7+.3*smoothstep(.0,.32,uv.y);
      c=mix(c,skyline,farMix);
    }
    c+=mix(vec3(.29,.143,.424),halo,.217)*(.26+.33*aspect)*exp(-max(vP.y,0.)*.104);
    #ifdef SPILL_LIGHT
      c+=vSpill*(.27+.62*wall);
    #endif
 }else if(m>.5){
    c*=.86+.11*sin(vP.y*.52+vP.x*.23+clock*1.5);
    if(m>1.5)c*=.23+.77*smoothstep(.37,.63,sin(clock*3.1+vP.x*.37));
 }else{
    c*=l+.078;
    c+=vec3(.17,.23,.408)*pow(max(0.,1.-f),3.)*.42;
    c+=haze*max(.0,-n.y)*.083;
    c+=halo*.065*exp(-max(vP.y,0.)*.59);
 }
 /*LIT_PROP*/
 // Extinction separates the lit foreground from successively cooler
 // silhouettes. Preserve the clear air inside the first street.
 // A soft highlight shoulder keeps broad luminous surfaces from
 // clipping to a single hue and preserves the narrower whites of bulbs.
 float peak=max(max(c.r,c.g),c.b);
 float knee=max(0.,peak-.77);
 c*=1.-.29*knee/(.52+knee);
 float airPath=max(s-23.,0.);
 float fog=min(.94,1.-exp(-airPath*(m>.5?.0051:.0097)));
 if(m< -7.5&&m> -8.5)fog*=.62;
 c=mix(c,haze*(.51+.36*exp(-max(0.,vP.y)*.051)),fog);
 c+=vec3(.125,.082,.154)*exp(-abs(vP.y)*.255)*smoothstep(25.,112.,s);
 c*=.81+.19*smoothstep(.29,4.6,vP.y);
 gl_FragColor=vec4(c,1.);
}`;
