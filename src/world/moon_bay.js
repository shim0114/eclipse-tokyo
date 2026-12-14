import { impacts,strikeGLSL } from '../fx/impact_light.js';
import {roadMaterial,lightProbe} from './street_light.js';
import {worldUniforms,worldLayers,atmosphere as skyGLSL} from './astral_city.js';
import { GU, makeEnvTexture } from '../char/toon.js';
import { rng } from './common.js';
const T = THREE;
const vs = `varying vec3 world; void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const fs = /* glsl */`
varying vec3 world;
uniform vec4 tele[8], ripples[5]; uniform float mirror,ward,edge;
uniform sampler2D tMirror,tRoad,tStreetLight; uniform mat4 proj;
uniform vec3 blade, glow; uniform float bladePower;
${strikeGLSL}
${skyGLSL}
float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float noise(vec2 p){
 vec2 a=floor(p),w=fract(p);w*=w*(3.-2.*w);
 return mix(mix(hash(a),hash(a+vec2(1,0)),w.x),mix(hash(a+vec2(0,1)),hash(a+1.),w.x),w.y);
}
float line(float x,float w){return 1.-smoothstep(w,w+max(fwidth(x),.002),abs(x));}
void main(){
 vec2 p=world.xz;
 float r=length(p);
 vec3 eye=normalize(cameraPosition-world);
 // Filtered multiscale relief. Keep the aggregate fixed to the world
 // even when the view sweeps across the road during a dodge.
 vec4 grit=texture2D(tRoad,p*.173);
 vec4 broad=texture2D(tRoad,mat2(.031,.043,-.043,.031)*p+.21);
 vec4 ridges=texture2D(tRoad,p*vec2(.093,.261)+.61);
 float coarse=.63*broad.g+.37*grit.g;
 float level=coarse+.121*(grit.b-.5)+.078*(broad.r-.5);
 float pool=smoothstep(.477,.56,level);
 float stoneMix=ward<.5?.5:ward>4.5?.19:1.;
 float polish=pool*stoneMix;
 // The upper deck is dry. Its brushed grain follows the plates, never
 // the wind. Keep a little static micro-roughness under the reflected sky.
 float flowTime=ward>4.5?0.:clock;
 float h=texture2D(tRoad,p*vec2(.031,.093)+flowTime*vec2(.029,-.072)).g-.5;
 float h2=texture2D(tRoad,p*vec2(.169,.112)+flowTime*vec2(.071,-.042)).a-.5;
 float tooth=.58*(grit.r-.5)+.42*(ridges.a-.5);
 vec2 wave=vec2(h*.011+h2*.004,h*.017+h2*.016);
 wave+=vec2(grit.b-.5,tooth)*vec2(.016,.102)*(1.-polish*.76);
 if(ward>4.5)wave*=vec2(.58,.31);
 float pulse=0.;
 for(int i=0;i<5;i++){
   float age=clock-ripples[i].z;
   if(age>=1.23||ripples[i].w<=0.)continue;
   vec2 delta=p-ripples[i].xy;
   float dist=length(delta);
   float phase=dist-1.44*age;
   float strength=(1.-smoothstep(.0,1.23,age))*ripples[i].w;
   float k=strength*smoothstep(.0,.09,age)*(1.-smoothstep(.0,.28,abs(phase)));
   pulse+=k*(line(phase,.016)*.8+line(phase+.13,.009)*.36);
   wave+=delta/(dist+.001)*sin(phase*30.)*k*.012;
 }
 vec3 reflectDir=vec3(-eye.x,eye.y,-eye.z);
 // On low settings the local probe supplies window and lamp reflections
 // without a planar render. Do not reflect a second moon through the street.
 vec3 city=ward<.5?heaven(reflectDir+vec3(wave.x,wave.y,0.)):
   mix(vec3(.045,.065,.166),haze,(1.-smoothstep(.05,.42,eye.y))*.49);
 vec2 ray=reflectDir.xz/max(length(reflectDir.xz),.001);
 float shell=ward>4.5?20.:ward<.5?32.:28.;
 float rayP=dot(ray,p);
 float span=max(.001,sqrt(max(0.,shell*shell-r*r+rayP*rayP))-rayP);
 vec2 hit=p+ray*span;
 float elevation=span*eye.y/max(length(eye.xz),.001);
 float azimuth=.5+atan(hit.x,hit.y)/6.2831853;
 float jitter=wave.x*.55+.0038*tooth;
 float ordinate=elevation/32.+wave.y*1.5;
 vec2 probe=vec2(azimuth+jitter,ordinate);
 vec3 strip=texture2D(tStreetLight,probe).rgb;
 vec3 spill=texture2D(tStreetLight,vec2(azimuth,ordinate*.64+.018),2.4).rgb;
 float fres=pow(1.-clamp(eye.y,0.,1.),3.);
 float horizon=(1.-smoothstep(.83,1.52,ordinate))*(.27+.73*smoothstep(1.,6.,span));
 float gloss=.28+.82*polish+.47*fres;
 float flake=max(.05,.78+1.77*tooth+1.21*(grit.b-.5));
 vec3 litPath=(strip*flake*(.77-.41*mirror)+spill*.149)*gloss*horizon;
 if(ward>.5)city+=spill*.451*horizon;

 if(mirror>.5){
   vec4 hpos=proj*vec4(world,1.);// At a camera cut the last mirror can be behind the current view.
   // Use the local probe there rather than projecting a flipped silhouette.
   vec2 uv=hpos.xy/max(.0001,hpos.w)+wave;
   vec2 b=smoothstep(vec2(0),vec2(.04),min(uv,1.-uv));
   city=mix(city,texture2D(tMirror,uv).rgb,b.x*b.y*smoothstep(.001,.2,hpos.w));
 }
 // The light follows the blade as it rises and vanishes as it is sheathed.
 vec3 bladeDelta=blade-world;
 vec3 bladeSpill=glow*clamp(bladePower,0.,1.)/(1.2+dot(bladeDelta.xz,bladeDelta.xz)*1.8+.62*bladeDelta.y*bladeDelta.y);
 float ang=atan(p.y,p.x);
 vec3 col;
 if(ward<.5){
 float surf=1.-smoothstep(15.5,17.,r);
 float spokes=cos(ang*12.);
 float seam=line(abs(fract(ang*1.91+.5)-.5)*r,.009);
 float etch=line(r-15.5,.038)+.48*line(r-15.25,.018)+.34*line(r-14.85+.12*spokes,.018);
 float flower=abs(2.*fract(ang*.955)-1.);
 etch+=.32*line(r-(2.4+1.6*pow(1.-flower,2.)),.017)+.45*line(r-4.35,.018)+.19*line(r-4.5,.01);
 vec3 base=mix(vec3(.047,.09,.19),vec3(.155,.168,.304),noise(p*.38));
 base+=.026*h2-.021*seam;
   // Wind breaks the light path into fine transverse flecks beyond the inlay.
   vec3 moonRay=normalize(lunar-cameraPosition);
   float dotPath=dot(reflectDir.xz,normalize(moonRay.xz))/max(.001,length(reflectDir.xz));
   float moonPath=exp(-max(0.,1.-dotPath)*338.);
   float trace=noise(p*vec2(1.163,15.2)+vec2(-.16,.53)*clock);
   float whitecap=smoothstep(.46,.94,trace+h*.275);
   city+=vec3(.81,1.13,1.5)*moonPath*whitecap*(1.-surf);
   city+=halo*(h2+.164)*.139*(1.-surf);
   col=mix(base,city,.32+.32*fres+.19*(1.-surf));
   // Wet silver and nacre inlays surround the polished central blossom.
   float rim=line(r-4.27,.009)+line(r-15.39,.016);
   float rib=line(abs(fract(ang*3.819718+.5)-.5)*r,.012)*smoothstep(4.62,4.86,r);
   float pearl=.5+.5*cos(ang*12.+r*.49);
   vec3 shellTint=mix(vec3(.288,.477,.871),vec3(.961,.627,.553),pearl);
   col+=surf*(rim*.32+rib*.12+etch*.13)*shellTint;
   col+=litPath*(1.-.58*surf);
   col+=vec3(.13,.27,.45)*(.24+polish)*exp(-abs(r-4.4)*3.4)*surf;
   col+=vec3(.22,.45,.56)*exp(-abs(r-15.44)*4.)*(.67+.55*tooth);
   col+=vec3(.33,.62,1.1)*pulse+etch*vec3(.84,.685,.55);
   col+=bladeSpill*.29;
 }
 // Exposed wet stone, crossings, and the inlaid brass of the upper deck.
 else {
    vec2 grid=p*(ward>4.5?vec2(.74):ward>3.5?vec2(.83,.96):ward>2.5?vec2(.77,1.36):vec2(.334));
    if(ward>2.5&&ward<3.5)grid.x+=mod(floor(grid.y),2.)*.5;
    vec2 f=fract(grid);
    float mortar=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
    float grain=.041*grit.r+.042*grit.b+.041*(broad.b-.5);
    float tileHash=hash(floor(grid));
    vec3 stone=vec3(.062,.079,.127)+grain+tileHash*.031;
    float cut=1.-smoothstep(.002,.013+min(.04,fwidth(mortar)*.4),mortar);
    float bevel=line(mortar-.026,.005);
    float joint=ward>2.5?1.:.17;
    stone*=1.-.58*cut*joint;
    stone+=vec3(.055,.069,.081)*bevel*tileHash*joint;
    stone*=.81+.37*grit.b+.26*(broad.g-.5);

    float lanes=0., ink=0.;
    if(ward<2.5){
       // The long crossing runs from the station plaza to the glazed corner.
       // Use signed street coordinates so that each stop line faces the traffic.
       bool scramble=ward<1.5;
       vec2 road=scramble?vec2(p.x+p.y,p.y-p.x)*.70710678:p;
       vec2 q=abs(road);
       float along=max(q.x,q.y),across=min(q.x,q.y);
       float side=q.x>q.y?sign(road.x)*road.y:-sign(road.y)*road.x;
       float reach=scramble?8.18:7.34;
       float end=scramble?15.16:13.5;
       float start=scramble?9.72:9.16;
       float pitch=scramble?.91:.864;
       float aa=clamp(fwidth(across)*.46,.009,.203);
       float bar=1.-smoothstep(.23-aa,.23+aa,abs(mod(across+.5*pitch,pitch)-.5*pitch));
       lanes=bar*step(start,along)*step(along,end)*step(across,reach);
       if(scramble){
          float axis=p.y-.084*p.x;
          float a=clamp(fwidth(axis)*.49,.008,.223);
          float band=1.-smoothstep(.233-a,.233+a,abs(mod(axis+.456,.912)-.456));
          float walk=1.-smoothstep(3.13,3.21,abs(p.x+.084*p.y));
          lanes=max(lanes,band*walk*step(abs(axis),16.82));
       }
       float curb=length(max(vec2(0.),vec2(12.3,12.3)-q))-(12.3-reach);
       float dotGrid=length(fract(q*12.5)-.5);
       float tactile=line(curb+.91,.187)*step(11.4,along);
       float pit=grit.r*.54+broad.b*.46;
       stone=mix(vec3(.052,.060,.091)+grain*.87,stone*1.28,1.-smoothstep(-.06,.01,curb));
       stone=mix(stone,vec3(.62,.384,.092)*(.8+.22*step(.32,dotGrid)),tactile);
       stone+=vec3(.17,.19,.22)*line(curb,.084)+.067*(pit-.42);
       stone*=1.-.44*line(curb-.19,.058)*step(.25,fract(along*6.));
       lanes*=.91+.09*smoothstep(.28,.57,pit);
       lanes+=.89*line(along-end-.83,.145)*step(.06,side)*step(across,reach-.19);
       float lane=step(end+.82,along);
       lanes+=lane*(.56*line(across,.071)+.5*line(across-reach*.49,.077)*step(.33,fract(along*.225))+.7*line(across-reach+.32,.069));
       float arrow=abs(side-reach*.25),v=along-end-2.;
       lanes+=.8*(line(arrow,.122)*step(.3,v)*step(v,2.68)+line(v-arrow*1.54,.14)*step(arrow,.64));
       float chip=.69+.31*smoothstep(.25,.54,grit.r*.46+grit.b*.54);
       stone+=vec3(.403,.414,.451)*lanes*chip;
    }else if(ward<3.5){
       ink=.58*line(abs(p.x)-4.21,.065)+.5*line(abs(p.y)-4.21,.065);
       // Mottled granite and two narrow bronze channels along the approach.
       stone*=mix(vec3(.87,.91,1.),vec3(1.23,1.026,.879),tileHash);
       float bronze=abs(abs(p.x)-4.21);
       stone+=vec3(.268,.126,.051)*line(bronze-.124,.018);
       stone+=vec3(.112,.052,.024)*exp(-bronze*2.1);
    }else{
       stone+=.054*(.5+.5*cos(r*.939))*vec3(.86,.61,.42);
       ink=.322*line(r-7.,.051)+.57*line(r-6.76,.021)+.255*line(abs(fract(ang*2.54648+.5)-.5)*r,.037)*step(7.,r);
       if(ward>4.5){
         ink+=.27*line(r-14.77,.042)+.46*line(r-11.29,.016)+.34*line(r-11.46,.032);
         ink+=.4*step(.918,cos(ang*84.))*(smoothstep(12.99,13.,r)-smoothstep(14.55,14.57,r));
         if(r>19.34)discard;
       }
    }
    float outer=ward>4.5?17.:23.;
    // Approaching the edge lights the lane, leaving the crossing markings
    // and the reflection of the buildings visible from the middle of town.
    float rim=ward<2.5?.036+.964*smoothstep(13.,20.5,edge):1.;
    ink+=rim*(.76*line(r-outer,.059)+.33*line(r-outer+.32,.03));
    vec3 metal=halo*(ink+.031*grain);
    float wet=(.127+.237*polish+.38*fres)*(1.-.69*cut*joint)*(1.-.18*lanes);
    float meniscus=max(0.,1.-abs(level-.508)*58.)*stoneMix;
    stone*=.946-.312*polish;
    vec3 glint=litPath*(1.-.71*joint*cut)*(1.-.41*lanes);
    if(ward<2.5){
       float roadDry=1.-smoothstep(.41,.63,level);
       wet*=.94-.39*roadDry-.193*lanes;
       glint*=.933-.27*roadDry;
       stone*=mix(vec3(.62,.637,.63),vec3(.91,.91,.891),lanes);
    }
    col=mix(stone,city,wet)+metal+rim*.094*halo*exp(-abs(r-outer));
    float peak=max(max(glint.r,glint.g),glint.b);
    col+=glint*(.8+meniscus*.42)/(1.+max(0.,peak-.42)*.62)+meniscus*spill*.064;
    col+=vec3(.068,.089,.139)*grit.b*grit.b*(.5+pool);

    if(ward<1.5){
      vec2 d=abs(vec2(p.x+p.y,p.y-p.x)*.70710678);
      vec2 a=vec2(max(d.x,d.y),min(d.x,d.y))-vec2(17.06,8.25);
      col+=vec3(.38,.248,.135)*exp(-dot(a,a)*.206);
    }else if(ward<2.5){
      // Window spill between the square pavers. Keep the arena centre clear.
      float walk=smoothstep(9.,19.,r);
      vec2 sector=abs(p);
      vec2 curb=vec2(max(sector.x,sector.y),min(sector.x,sector.y)-3.05);
      float slotted=step(.28,fract(.67*curb.x))*line(curb.y-4.63,.067);
      float onStreet=step(14.2,curb.x)*step(curb.x,24.5);
      float stripe=line(curb.y-4.95,.046)+line(curb.y-5.14,.013);
      col+=onStreet*(stripe*.49+slotted*.84)*mix(vec3(.22,.83,1.2),vec3(1.28,.142,.67),.5+.5*cos(clock*.65+curb.x*.6));
      vec2 vent=abs(fract((curb-vec2(.3,.04))*vec2(.84,1.))-.5);
      col*=1.-.39*step(.05,vent.x)*step(.2,fract(curb.x*16.))*line(curb.y-5.484,.14)*onStreet;
      col+=walk*vec3(.068,.041,.112)*max(.0,sin(ang*7.));
    }
    if(ward>2.5&&ward<3.5){
      float lantern=exp(-abs(abs(p.x)-7.6)*.62)*smoothstep(7.,21.,abs(p.y));
      col+=vec3(.38,.131,.051)*lantern*(.48+tileHash*.52);
    }else if(ward>3.5){
      float inlay=exp(-abs(r-6.92)*5.2)+.44*exp(-abs(r-11.37)*4.4);
      col+=halo*(.14+.13*grit.b)*inlay;
      if(ward>4.5){
        // Hairline brushed alloy and countersunk fasteners on the lift.
        float bolt=length(abs(f-.5)-.437);
        col*=1.-.56*line(bolt,.017);
        col+=vec3(.108,.151,.232)*(line(bolt-.025,.004)+.45*ridges.a*tileHash);
        col+=halo*(.063+.042*sin(clock*.88-r*1.4))*exp(-abs(r-14.76)*6.);
      }
    }
    col+=vec3(.49,.7,1.)*pulse+bladeSpill*.36;
 }
 col+=impactReflection(world,normalize(vec3(wave.x*2.,1.,wave.y*2.)),eye,.8);
 // Fog starts beyond the playable lanes. Otherwise even at the far
 // edge of the 940 m ground mesh the lane paint is still bright white.
 if(ward>.5&&ward<2.5&&r>24.){
   float depth=length(world-cameraPosition);
   float air=(1.-exp2(-max(depth-32.,0.)*.012))*smoothstep(24.,32.,r);
   vec3 night=mix(haze*.62+vec3(.067,.038,.092),haze+vec3(.38,.163,.27),smoothstep(91.,343.,depth));
   if(ward<1.5){
      // Four streets, two rows each. Match the individual warm/cool lamps
      // in shibuyaTerminal, including the cut-outs around the Yamanote line.
      vec2 road=vec2(p.x+p.y,p.y-p.x)*.70710678;
      bool reverse=abs(road.y)>abs(road.x);
      vec2 lane=reverse?vec2(road.y,-road.x):road;
      float along=abs(lane.x),side=abs(lane.y);
      float pole=clamp(floor((along-29.61)/10.67+.5),0.,7.);
      bool dark=(!reverse&&lane.x<0.&&pole==1.)||(reverse&&lane.x>0.&&lane.y<0.&&pole==0.);
      vec2 spread=vec2(along-29.61-pole*10.67,side-6.73);
      float lux=exp2(-dot(spread,spread*vec2(.077,.122)))*(1.-smoothstep(4.6,5.33,abs(spread.x)));
      vec3 bulb=mix(vec3(1.12,.63,.29),vec3(.48,.69,1.),mod(pole,2.));
      if(!dark)col+=bulb*smoothstep(24.,27.,r)*lux*(.13+.135*grit.r)*(.78+.46*polish);
   }
   col=mix(col,night,air);
 }
 // Bed the lamp stands, gate and columns into their actual footprints.
 float contact=texture2D(tStreetLight,vec2(.75-ang/6.2831853,(r-13.)/32.)).a;
 if(r>13.&&r<45.)col*=1.-contact*.68;
 for(int i=0;i<8;i++)if(tele[i].w>=0.){
   float d=length(p-tele[i].xy)/max(tele[i].z,.1);
   // Fixed perimeter, moving charge front. Keep a narrow warm core visible
   // across both high-luminance crossing stripes and the dark metal deck.
   float progress=clamp(tele[i].w,0.,1.);
   float front=line(d-progress,.006)*smoothstep(.01,.12,progress);
   float edge=line(d-1.,.013);
   float soft=1.-smoothstep(.014,.083,abs(d-1.));
   float inside=1.-smoothstep(.96,1.,d);
   float charged=1.-smoothstep(progress,progress+.03,d);
   col*=1.-.13*inside;
   col+=vec3(1.68,.12,.09)*(.56*edge+.11*soft+inside*(.126+.111*charged));
   col+=vec3(.65,.225,.125)*(.45*edge+front*(.5+.26*progress));
 }
 gl_FragColor=vec4(col,1.);
}`;

// Hinged petal surfaces flutter independently in world space, including in the mirror.
export function makePetals(n,seed=442,cinema=false){
  const random=rng(seed),pos=[],idx=[],phase=[];
  for(let i=0;i<n;i++){
    const a=i*7,r=[random(),random(),random(),random()];
    for(const v of [[-.5,0,0],[-.21,.34,.1],[.19,.42,.21],[.5,.14,.26],[.39,0,.17],[.5,-.19,.17],[0,-.36,.08]]){
      pos.push(...v);phase.push(...r);
    }
    idx.push(a,a+1,a+6,a+1,a+2,a+6,a+2,a+4,a+6,a+2,a+3,a+4,a+4,a+5,a+6);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('phase',new T.Float32BufferAttribute(phase,4));geo.setIndex(idx);
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:{value:0}},defines:cinema?{CINEMA:1}:{},
    vertexShader:`
      attribute vec4 phase;uniform float time; varying vec4 tint;
      void main(){
        float r=phase.w;float phi=phase.x*59.+time*(1.7+r*2.6);
        vec3 v=position;
        v.xy=mat2(cos(phi),sin(phi),-sin(phi),cos(phi))*v.xy;
        v.zy=mat2(cos(phi*.7),sin(phi*.7),-sin(phi*.7),cos(phi*.7))*v.zy;
        #ifdef CINEMA
          vec3 center=vec3(fract(phase.x-time*(.25+r*.32))-.5,phase.y-.5,-phase.z*2.1-.55);
          center.xy*=vec2(2.9,1.76);center.y+=.19*sin(phi)+.32*time;
          vec4 p=vec4(center+v*(.007+r*r*.067),1.);
        #else
          vec3 center=vec3(fract(phase.x+time*(.03+r*.021))-.5,fract(phase.y-time*(.06+r*.036)),phase.z-.5)*vec3(34.,9.,34.);
          center+=vec3(sin(phi*.5),.22*cos(phi),.66*sin(phi*.61));
          vec4 p=modelViewMatrix*vec4(center+v*(.03+r*r*.104),1.);
        #endif
        float a=smoothstep(.65,1.9,-p.z);
        tint=vec4(mix(vec3(.65,.48,1.),vec3(1.49,.72,1.19),phase.y)*(.93+.23*sin(phi)),a*(.4+.47*r));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec4 tint;void main(){gl_FragColor=tint;}`});
  const obj=new T.Mesh(geo,mat);obj.frustumCulled=false;obj.renderOrder=88;return obj;
}
export function moonBay(G,ward=0,home=false){
  const id=['moonBay','stage1','akiba','asakusa','tower','stage2'][ward];
  const root=new T.Group(),random=rng(713);
  const tele=Array.from({length:8},()=>new T.Vector4(0,0,0,-1));
  const ripples=Array.from({length:5},()=>new T.Vector4(0,0,-9,0));
  const u={...impacts,...worldUniforms(id,{value:0}),ward:{value:ward},edge:{value:0},proj:{value:new T.Matrix4()},tMirror:{value:null},mirror:{value:0},
    blade:GU.uBladePos,glow:GU.uBladeCol,bladePower:GU.uBladeInt,tele:{value:tele},ripples:{value:ripples}};
  const sky=new T.Mesh(new T.SphereGeometry(670,44,28),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:vs,fragmentShader:`varying vec3 world;${skyGLSL} void main(){gl_FragColor=vec4(heaven(normalize(world-cameraPosition)),1.);}`}));
  sky.renderOrder=-99;if(!ward)root.add(sky);else {sky.material.dispose();sky.geometry.dispose();}
  const water=new T.Mesh(new T.PlaneGeometry(940,940),new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,extensions:{derivatives:true}}));
  water.rotation.x=-Math.PI/2;water.layers.set(1);water.renderOrder=5;root.add(water);

  const advance=worldLayers(root,id,u,['low','mid'].includes(G.qname),home);
  u.tRoad={value:roadMaterial()};u.tStreetLight={value:lightProbe(root,ward)};
  const petals=makePetals(ward===1||ward===2?(G.qname==='low'?64:148):(G.qname==='low'?240:650));root.add(petals);
  const env=makeEnvTexture((g,w,h)=>{
    const b=g.createLinearGradient(0,0,0,h);b.addColorStop(0,'#262047');b.addColorStop(.46,'#6197da');b.addColorStop(.5,'#e7c7ff');b.addColorStop(.55,'#343d71');b.addColorStop(1,'#19132c');
    g.fillStyle=b;g.fillRect(0,0,w,h);g.fillStyle='#fff1cb';
    for(let i=0;i<40;i++)g.fillRect(random()*w,.485*h,2,random()*18);
  });
  let w=0,step=-1,prev='',elapsed=0;
  const st={root,arena:ward===5?17:ward?23:15.8,groundY:0,cx:0,cz:0,name:id,wet:ward!==5,tele,astra:true,
    applyMood(){
      GU.uLightDir.value.set(-.51,.68,.47).normalize(); GU.uLightCol.value.setRGB(1.06,1.025,1.07);
      GU.uShadeCol.value.setRGB(.57,.58,.8); GU.uSkinShade.value.setRGB(.96,.79,.84);
      GU.uRimDir.value.set(-.61,.37,.71).normalize(); GU.uRimDir2.value.set(.8,.22,-.42).normalize();
      GU.uRimCol.value.setRGB(.43,1.0,1.45); GU.uRimCol2.value.setRGB(1.14,.55,1.17);
      GU.uEnvMap.value=env;GU.uEnvGain.value=.94;GU.uShadowAlpha.value=.59;
      GU.uFogDensity.value=.006;GU.uFogCol.value.setRGB(.16,.24,.46);
      if(G.refl)G.refl.fresh=false;
    },
    update(dt,t){
      const p=G.player;
      u.edge.value=p?.pos?Math.hypot(p.pos.x,p.pos.z):0;
      if(ward===5&&st.climb>0)st.setAltitude(Math.min(st.altMax,st.alt+dt*st.climb));
      elapsed+=dt;advance(elapsed,st.alt||0);petals.material.uniforms.time.value=elapsed;
      if(p&&st.wet&&(p.state==='run'&&step!==p.stepPhase||p.state==='dodge'&&prev!=='dodge'||p.state==='attack'&&prev!=='attack')){
        const side=p.stepPhase ? .095:-.095;
        ripples[w++%5].set(p.pos.x+Math.cos(p.yaw)*side,p.pos.z-Math.sin(p.yaw)*side,elapsed,p.state==='dodge'?1.4:.72);
      }
      if(p){step=p.stepPhase;prev=p.state;}
    },
    setReflection(r){u.mirror.value=r?.enabled&&r.rt?1:0;if(u.mirror.value){u.tMirror.value=r.rt.texture;u.proj.value.copy(r.texMat);}},
    reset(){for(const r of ripples)r.w=0;if(ward===5)st.setEclipse(0);},
    addTele(x,z,r){const v=tele.find(v=>v.w<0)||tele[0];v.set(x,z,r,0);return v;},
    freeTele(v){if(v)v.w=-1;},clearTele(){tele.forEach(v=>v.w=-1);},
    dispose(){env.dispose();u.tDistrict.value.dispose();u.tRoad.value.dispose();u.tStreetLight.value.dispose();}
  };
  if(ward===5){
    const blue=u.halo.value.clone(),dawn=new T.Vector3(1.52,.34,.155);
    const zenith=()=>{
      const k=u.totality.value;
      u.haze.value.set(.21-.155*st.alt+.118*k,.19-.149*st.alt-.024*k,.476-.285*st.alt-.074*k);
      u.halo.value.copy(blue).lerp(dawn,k);
    };
    Object.assign(st,{alt:0,climb:0,altMax:1,
      setAltitude(v){st.alt=Math.min(1,Math.max(0,v));zenith();advance(elapsed,st.alt);},
      setEclipse(v){
        const k=u.totality.value=Math.max(0,Math.min(1,v));
        zenith();
        if(G.stage===st){
          GU.uRimCol.value.setRGB(.43+.94*k,1.-.68*k,1.45-.96*k);
          GU.uRimCol2.value.setRGB(1.14+.27*k,.55-.17*k,1.17-.49*k);
          GU.uShadeCol.value.setRGB(.57-.06*k,.58-.13*k,.8-.12*k);
        }
        if(G.refl)G.refl.fresh=false;
      }
    });
    st.setAltitude(0);
  }
  return st;
}
