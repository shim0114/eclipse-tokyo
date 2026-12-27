import { impacts,strikeGLSL } from '../fx/impact_light.js';
import { lightArchitecture, floorLight } from './duel_radiance.js';
import { STELLAR_SLAB } from './star_floor.js';
import { rebuildHorizon } from './astral_city.js';
// Clear combat floors, with layered architecture outside movement reach.
// All duel locations share the same readable attack-telegraph contract.
import { GU, makeEnvTexture } from '../char/toon.js';
import { Kit, KU, KIT_GLSL, registerMat, makeKitRain, captureEnv } from './realkit.js';
import { makeKitSky } from './kit_sky.js';
import { makeBarrierWall } from './kit_stage.js';
import { buildGlassCity, buildRuinedCastle } from './duel_scenery.js';
import { buildPurgatory, buildTranscendentWorld } from './duel_otherworlds.js';
import { buildCombatLandmarks } from './duel_combat_landmarks.js';
import { beautifyDuelArena } from './duel_beauty.js';

const THEMES = {
  purgatory: {seed: 7103, radius: 15.5, floor: 0x40343e, line: 0x9c8067, zen: 0x120f1e, hor: 0x55372e, glow: 0x371f1b, accent: 0xf3bb85, sky: [.25,.20,.29], ground: [.10,.07,.085], type: 5, wet: .28, fog: .0038},
  glass: {seed: 3817, radius: 15.5, floor: 0x536d72, line: 0xb5cbc4, zen: 0x0e1d31, hor: 0x3b606b, glow: 0x142e37, accent: 0xaeddd3, sky: [.31,.43,.47], ground: [.10,.16,.18], type: 6, wet: .86, fog: .0036},
  ruins: {seed: 2496, radius: 15.5, floor: 0x596264, line: 0xb6ac8f, zen: 0x10192c, hor: 0x354a59, glow: 0x1c2934, accent: 0xd7c4a7, sky: [.32,.39,.46], ground: [.10,.14,.17], type: 7, wet: .58, fog: .0034},
  astral: {seed: 9907, radius: 16.0, floor: 0x263f66, line: 0xcbb477, zen: 0x080c25, hor: 0x293c68, glow: 0x141f39, accent: 0xe8d5aa, sky: [.35,.37,.51], ground: [.13,.14,.24], type: 8, wet: .5, fog: .0023},
  court: { seed: 119, radius: 14.5, floor: 0x56616d, line: 0xb7bac0, zen: 0x101927, hor: 0x253949, glow: 0x1a2730, accent: 0xc7d5f2, sky: [0.27, 0.32, 0.40], ground: [0.11, 0.12, 0.15], type: 0, wet: 0.65, fog: 0.0055 },
  roof: { seed: 213, radius: 15, floor: 0x2f3844, line: 0xc0b7a4, zen: 0x080d17, hor: 0x1d3345, glow: 0x12383b, accent: 0x8bc7c6, sky: [0.22, 0.27, 0.36], ground: [0.08, 0.11, 0.15], type: 1, wet: 0.9, fog: 0.006 },
  maple: { seed: 817, radius: 14.5, floor: 0x695e58, line: 0xd3b391, zen: 0x302a3b, hor: 0x74605d, glow: 0x594333, accent: 0xf1be83, sky: [0.42, 0.34, 0.32], ground: [0.15, 0.12, 0.10], type: 2, wet: 0.25, fog: 0.0045 },
  station: { seed: 361, radius: 14.5, floor: 0x424b53, line: 0x99bcb6, zen: 0x111822, hor: 0x233e46, glow: 0x1a2728, accent: 0x91ccc1, sky: [0.24, 0.31, 0.34], ground: [0.09, 0.12, 0.13], type: 3, wet: 0.35, fog: 0.006 },
  moon: { seed: 988, radius: 15.5, floor: 0x656777, line: 0xc7bba8, zen: 0x080b20, hor: 0x252742, glow: 0x252333, accent: 0xd5bac9, sky: [0.33, 0.31, 0.43], ground: [0.12, 0.10, 0.16], type: 4, wet: 0.48, fog: 0.004 },
};

function floorMesh(theme, size = 160) {
  const tele = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, -1));
  const u = Object.assign({}, KU, impacts, {
    uTele: { value: tele }, uFloor: { value: new THREE.Color(theme.floor) }, uLine: { value: new THREE.Color(theme.line) },
    uRadius: { value: theme.radius }, uKind: { value: theme.type }, uMirror: { value: 0 }, uDuelPhase: {value:0},
    tRefl: { value: null }, uTexMat: { value: new THREE.Matrix4() },
    // the lighting design of the four new locations (duel_beauty.js); zero keeps the original floors exactly as they were
    uGloss: { value: 0 }, uDark: { value: 1 }, uGlowCol: { value: new THREE.Vector3() }, uGlowK: { value: 0 }, uF0: { value: 0.04 }, uRough: { value: 0.5 },
    uRip: { value: 0 }, uPuddle: { value: 0 }, uPoolKind: { value: 0 }, uVein: { value: 0 }, uVeinCol: { value: new THREE.Vector3(.55, .12, 1.0) },
    uPool: { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)] },
    uPoolCol: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  });
  const mat = registerMat(new THREE.ShaderMaterial({
    uniforms: u, extensions: { derivatives: true },
    vertexShader: `uniform mat4 uTexMat; varying vec3 vW; varying vec4 vRefl;
      void main(){vec4 p=modelMatrix*vec4(position,1.0);vW=p.xyz;vRefl=uTexMat*p;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `precision highp float; varying vec3 vW; varying vec4 vRefl;
      uniform vec4 uTele[8]; uniform vec3 uFloor,uLine; uniform float uRadius,uKind,uMirror,uDuelPhase; uniform sampler2D tRefl;
      uniform float uGloss,uDark,uGlowK,uF0,uRough,uRip,uPuddle,uPoolKind,uVein; uniform vec3 uGlowCol,uVeinCol; uniform vec4 uPool[3]; uniform vec3 uPoolCol[3];
      ${KIT_GLSL}
      ${strikeGLSL}
      float line(float x,float w){return 1.0-smoothstep(w,w+fwidth(x)*1.5,abs(x));}
      float seg(vec2 p,vec2 a,vec2 b,float w){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);return line(length(pa-ba*h),w);}
      float stoneHash(vec2 p){return fract(sin(dot(p,vec2(123.47,289.13)))*43758.1459);}
      float stoneNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(stoneHash(i),stoneHash(i+vec2(1,0)),f.x),mix(stoneHash(i+vec2(0,1)),stoneHash(i+1.0),f.x),f.y);}
      ${floorLight(theme.type)}
      ${theme.type===8?STELLAR_SLAB:''}
      // Distance to an irregular slab edge, plus a stable per-slab tint. Only
      // the new ruined-castle floor uses this tessellation.
      vec3 wornSlab(vec2 p){
        vec2 cell=floor(p),f=fract(p);float first=9.0,second=9.0,tint=0.0;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 o=vec2(float(x),float(y)),id=cell+o;
          vec2 q=o+vec2(.17+.66*stoneHash(id),.17+.66*stoneHash(id+17.3))-f;float d=dot(q,q);
          if(d<first){second=first;first=d;tint=stoneHash(id+31.7);}else second=min(second,d);
        }
        return vec3(sqrt(second)-sqrt(first),tint,sqrt(first));
      }
      void main(){
        vec2 p=vW.xz; float r=length(p); if(uKind>7.5&&r>17.24)discard; if(uKind>4.5&&uKind<5.5&&r>18.70)discard; vec2 size=vec2(2.0,1.2);
        if(uKind>2.5&&uKind<3.5)size=vec2(1.0); if(uKind>0.5&&uKind<1.5)size=vec2(4.0);
        float footPx=max(fwidth(p.x),fwidth(p.y));
        vec2 cell=p/size; cell.x+=mod(floor(cell.y),2.0)*0.5;
        vec2 f=abs(fract(cell)-0.5)*size; float edge=min(size.x*0.5-f.x,size.y*0.5-f.y);
        float tile=fract(sin(dot(floor(cell),vec2(127.1,311.7)))*43758.5453);
        float grain=fract(sin(dot(p,vec2(188.72,71.75)))*43758.5453);
        vec3 base=uFloor*(0.89+0.14*tile+0.025*grain);float aa=min(footPx,.45)*.39;
        base*=1.-.29*(1.-smoothstep(.008,.045+aa,edge))*.042/(.042+aa);
        float border=line(r-uRadius,0.035)+line(r-uRadius+0.24,0.012)*0.35;
        float emblem=line(r-2.8,0.018)*0.16+line(p.x,0.009)*line(p.y,3.2)*0.13+line(p.y,0.009)*line(p.x,3.2)*0.13;
        if(uKind>0.5&&uKind<1.5){emblem+=line(r-6.2,0.035)*0.23;emblem+=line(abs(p.x)-1.2,0.045)*step(abs(p.y),2.0)*0.18;}
        if(uKind>3.5&&uKind<4.5){emblem+=line(r-7.0,0.026)*0.24+line(r-7.3,0.012)*0.17;}
        if(uKind>5.5&&uKind<6.5){emblem+=line(abs(p.x)-6.0,.018)*.22+line(p.y,0.018)*step(abs(p.x),5.5)*.18;}
        base=mix(base,uLine,clamp(border*0.45+emblem,0.0,0.75));
        if(r>uRadius+0.55)base*=0.69;
        float glowM=0.0,lip=edge,chip=0.,plate=tile;
        // The first five venues keep the rectangular floor plan.
        // New locations each get an authored surface; none adds red emission.
        if(uKind>4.5&&uKind<5.5){
          vec2 q=p/vec2(4.6,3.5);q.x+=stoneHash(vec2(floor(q.y),7.0))*.87;
          vec2 id=floor(q),local=(fract(q)-.5)*vec2(4.6,3.5);
          float seed=stoneHash(id),edge2=min(2.3-abs(local.x),1.75-abs(local.y));
          lip=edge2;plate=seed;
          float seam=1.0-smoothstep(.012,.048,edge2);
          float fissure=local.x*.57+local.y*.81+.13*sin(local.y*2.9+seed*17.0)+.045*sin(local.y*8.3+seed*4.0);
          float crack=line(fissure,.009)*step(.39,seed);chip=crack;
          float grain2=stoneNoise(p*.65)*.7+stoneNoise(p*3.2)*.3;
          base=uFloor*(.80+.20*seed+.065*grain2);
          base*=1.0-seam*.29-crack*.21;
          base+=vec3(.010,.010,.012)*line(fissure+.032,.009)*step(.39,seed);
          float scorch=smoothstep(uRadius-1.0,uRadius+6.0,r)*(.55+.45*stoneNoise(p*.29));
          base*=1.0-scorch*.29;
          base=mix(base,uLine,line(r-uRadius,.011)*.075);
          // 剣の墓標: six swords inlaid point-outward round the centre (no rings): edges, a fuller and a guard each
          float blades=0.0;
          for(int i=0;i<6;i++){float ang=float(i)*1.0471976+.2618;vec2 d=vec2(cos(ang),sin(ang));float u=dot(p,d),v=dot(p,vec2(-d.y,d.x));
            float t=clamp((u-4.3)/8.6,0.0,1.0),hw=.36*(1.0-t*t*t)+.02,on=step(4.3,u)*step(u,12.9);
            blades+=line(abs(v)-hw,.012)*on+line(v,.007)*step(4.8,u)*step(u,11.4)*.65+line(u-4.3,.022)*step(abs(v),.95)+line(u-3.7,.03)*step(abs(v),.12);}
          base=mix(base,vec3(.43,.32,.27),clamp(blades*.42,0.0,.46));glowM=clamp(blades*.6,0.0,1.0);
          float chipped=stoneNoise(p*18.0),microGrain=stoneNoise(p*47.0);
          base*=.87+.13*chipped+.05*microGrain;
          // Furnace light is outside the playable rim; the red warning discs
          // remain the only red shapes under the combatants.
          float heat=line(sin(p.x*.53+p.y*.31+grain2*3.5),.025)*smoothstep(17.2,19.2,r);
          base+=vec3(.32,.15,.035)*heat*(1.0+.12*uDuelPhase);
        }else if(uKind>5.5&&uKind<6.5){
          vec2 q=p/5.6,local=(fract(q)-.5)*5.6;float seed=stoneHash(floor(q));
          lip=min(2.8-abs(local.x),2.8-abs(local.y));plate=seed;
          float joint=line(2.8-abs(local.x),.009)+line(2.8-abs(local.y),.009);
          float inset=max(line(2.65-abs(local.x),.006),line(2.65-abs(local.y),.006));
          float depth=.5+.5*sin(local.x*.24+local.y*.18+seed*1.4);
          base=uFloor*(.94+.045*seed)+vec3(.025,.034,.036)*depth;
          base*=1.0-min(joint,1.0)*.19;
          base=mix(base,vec3(.68,.75,.76),inset*.055);
          float guide=line(abs(p.x)-7.8,.008)*step(abs(p.y),12.4)+line(abs(p.y)-12.4,.008)*step(abs(p.x),7.8);
          base=mix(base,uLine,min(guide,1.0)*.24+line(r-uRadius,.009)*.09);
          // 水の帳: straight seams only — a square plate in the middle, panes ruled off inside the long frame, rungs over the channels
          vec2 ap=abs(p);
          float plateSq=line(max(ap.x,ap.y)-3.2,.024)+line(max(ap.x,ap.y)-2.85,.01);
          float panes=line(ap.x-2.4,.013)*step(3.2,ap.y)*step(ap.y,12.4)+line(ap.y-6.2,.013)*step(3.2,ap.x)*step(ap.x,7.8);
          float rungs=line(abs(fract(p.y/1.55)-.5)*1.55,.01)*step(7.8,ap.x)*step(ap.x,9.4)*step(ap.y,12.4)+line(ap.x-9.4,.012)*step(ap.y,12.4);
          base=mix(base,vec3(.20,.34,.37),clamp(plateSq*.6+panes*.45+rungs*.35+guide*.4,0.0,.65));glowM=clamp(plateSq*.9+panes*.5+rungs*.35+guide*.75,0.0,1.0);
          float brushed=sin((p.x+p.y)*170.0)*(1.0-smoothstep(.7,2.0,fwidth((p.x+p.y)*170.0)));
          base+=vec3(.010,.014,.013)*brushed;
        }else if(uKind>6.5&&uKind<7.5){
          vec3 slab=wornSlab(p/vec2(3.8,3.1));float edge2=slab.x*2.5;
          lip=edge2;plate=slab.y;
          float joint=1.0-smoothstep(.016,.069,edge2),wear=stoneNoise(p*.52);
          float fissure=p.x*.43+p.y*.76+stoneNoise(p*.43)*.41;
          float crack=line(sin(fissure*.69)*1.5,.012)*step(.66,slab.y);chip=crack;
          base=uFloor*(.92+.15*slab.y+.07*wear)+vec3(.022,.025,.019);
          base*=1.0-joint*.22-crack*.13;
          float moss=(1.0-smoothstep(.04,.19,edge2))*smoothstep(.48,.82,stoneNoise(p*.28+11.0));
          moss*=.24+.43*smoothstep(9.0,20.0,r);
          base=mix(base,vec3(.22,.29,.23),moss*.38);
          base=mix(base,uLine,line(r-uRadius,.009)*.065);
          // 身廊: the floor carries the plan of the vault over it — square bays down the nave and its aisles, each crossed by
          // its two diagonal ribs, the bays parted by transverse ribs (pointed-arch architecture, laid flat)
          float bay=4.6;vec2 c=vec2(p.x+bay*.5,p.y);vec2 lc=(fract(c/bay)-.5)*bay;
          float inPlan=step(abs(p.x),bay*1.5+.02)*step(abs(p.y),11.5);
          float diag=line(abs(lc.x)-abs(lc.y),.028)*inPlan*(step(abs(p.x),bay*.5)*1.0+step(bay*.5,abs(p.x))*.55);
          float trans=line(abs(lc.y)-bay*.5,.03)*inPlan,walls=line(abs(lc.x)-bay*.5,.035)*inPlan;
          float carving=diag*.34+trans*.36+walls*.28;
          base=mix(base,vec3(.46,.42,.32),clamp(carving,0.0,.55));glowM=clamp(carving*1.6,0.0,1.0);
          float damp=smoothstep(.39,.75,stoneNoise(p*.21+8.1))*.24;
          base*=1.0-damp;
          base*=.91+.13*stoneNoise(p*11.0);
        }else if(uKind>7.5){
          // 星座: a square and a diamond nested about the centre, a lattice of diamonds between them, and constellations of
          // stars joined by straight lines towards the edge (no rings, no petals)
          vec2 diamond=mat2(.7071068,-.7071068,.7071068,.7071068)*p;
          float geometry=line(abs(diamond.x)+abs(diamond.y)-10.55,.009)+line(abs(p.x)+abs(p.y)-10.55,.009)+line(abs(p.x)+abs(p.y)-3.6,.012)+line(max(abs(p.x),abs(p.y))-2.55,.01);
          vec2 lat=abs(fract(diamond/2.2)-.5)*2.2;float lattice=line(min(lat.x,lat.y),.006)*smoothstep(3.7,3.9,abs(p.x)+abs(p.y))*(1.0-smoothstep(7.3,7.5,max(abs(diamond.x),abs(diamond.y))));
          float stars=0.0,links=0.0;
          for(int k=0;k<5;k++){float a0=float(k)*1.2566+.31;vec2 d=vec2(cos(a0),sin(a0)),e=vec2(-d.y,d.x);
            vec2 s0=d*12.1+e*.9,s1=d*13.6-e*.7,s2=d*12.6-e*2.3,s3=d*14.4+e*1.8;
            links+=seg(p,s0,s1,.011)+seg(p,s1,s2,.011)+seg(p,s0,s3,.011);
            for(int q=0;q<4;q++){vec2 sp=q==0?s0:q==1?s1:q==2?s2:s3;vec2 dd=abs(p-sp);stars+=1.0-smoothstep(.0,.05,dd.x+dd.y*2.4-.2)+1.0-smoothstep(.0,.05,dd.y+dd.x*2.4-.2);}}
          glowM=clamp(geometry*.72+lattice*.21+links*.83+stars,0.0,1.0);
        }
        vec3 V=normalize(cameraPosition-vW);
        ${theme.type===8?'vec3 col=starGlass(p,r,V,glowM);':`

        // metres of floor under one pixel: what is finer than that is left out (far water would only glitter with noise)
        float fwp=footPx,nearK=1.0-smoothstep(.10,.42,fwp);
        float stone=stoneNoise(p*.57+3.17);
        float pore=stoneNoise(p*7.15+stone*.55);
        float coarse=stoneNoise(p*2.63+pore*.17);
        float damp=smoothstep(.333,.66,.50*stoneNoise(p*.21+3.7)+.29*stone+.21*coarse);
        float glossy=clamp(glaze*(.56+.41*damp+.14*(plate-.5)),.18,1.);
        float bevel=1.-(1.-smoothstep(.002,.064+aa,lip))*.064/(.064+aa);
        float relief=.009*coarse+.0018*pore+.018*stone;
        if(uRip>0.){
          relief=.006*stoneNoise(p*1.57+vec2(.28*uTime,.0))+.009*stoneNoise(p*.63-vec2(0.,.23*uTime));
          damp=.86+.14*damp;
        }
        float height=(.006*bevel-.003*chip)*nearK+relief*(1.25-.71*glossy);
        vec3 N=reliefNormal(p,height);
        float penumbra=.48*stone+.52*stoneNoise(p*.149+vec2(.005*uTime,2.3));
        float shafts=smoothstep(.26,.72,penumbra);
        base*=mix(.8,1.04,shafts)*(.921+.095*plate+.12*pore)*(.74+.26*bevel);
        base*=1.-damp*.121;
        if(uKind<4.5)base*=.8;
        if(uGloss>0.0)base*=uDark;
        vec3 lit=toLin(base)*(kitAmbient(N)+kitLights(vW,N,0.35)+vec3(uGloss>0.0&&uDark<.99?0.06:0.19));
        lit+=toLin(base)*moonKey*(.09+.33*shafts);
        vec3 col=kitTone(lit);
        if(uGloss>0.0){
          float pulse=.74+.26*sin(uTime*1.15-r*.42);
          col+=uGlowCol*uGlowK*glowM*pulse;
          for(int i=0;i<3;i++){if(uPool[i].w>0.0){vec2 d=(p-uPool[i].xy)/uPool[i].z;float rr=length(d),aa=atan(d.y,d.x);
            if(uPoolKind>.5){
              // moonlight through a lancet window: a long pool cut by its mullions and transom
              vec2 e=vec2(d.x,d.y*.62);float mull=smoothstep(.05,.11,abs(fract(e.x*2.6+.5)-.5)),tran=smoothstep(.04,.09,abs(fract(e.y*1.4+.5)-.5));
              col+=uPoolCol[i]*uPool[i].w*(1.0-smoothstep(.55,1.0,length(e)))*(.35+.65*mull*tran)*.2;
            }else{float pet=.55+.45*cos(aa*12.0),rg=.62+.38*cos(rr*17.0);col+=uPoolCol[i]*uPool[i].w*(1.0-smoothstep(.5,1.0,rr))*pet*rg*.2;}}}
          if(uVein>0.0){
            // what the castle is built over shows through its cracks as the fight goes on (ナギ's later forms)
            float n1=stoneNoise(p*.19+vec2(1.3,7.1)),n2=stoneNoise(p*.41+vec2(5.2,2.4));
            float v=(1.0-smoothstep(0.0,.03,abs(n1-.5)))*smoothstep(.32,.62,n2);
            col+=uVeinCol*uVein*v*(.55+.45*sin(uTime*1.7-r*.55+n2*6.0));
          }
          if(uRip>0.0){float cz=pow(abs(sin((stoneNoise(p*.8+vec2(uTime*.18,0.))+stoneNoise(p*1.9-vec2(0.,uTime*.13)))*7.0)),22.0);col+=vec3(.018,.048,.054)*cz*uRip*(1.0-smoothstep(uRadius-1.0,uRadius+3.0,r));}
        }
        if(uKind>5.5&&uKind<6.5){
          vec2 poolDist=vec2((abs(p.x)-13.2)/4.1,(p.y-27.2)/8.0);
          float warmPool=exp(-dot(poolDist,poolDist));
          col+=vec3(.12,.069,.025)*warmPool;
        }
        if(uKind>5.5&&uKind<6.5){float sheen=.018+.05*pow(1.0-max(dot(N,V),0.0),3.0);col=mix(col,kitSky(reflect(-V,N)),sheen);}
        if(uMirror>0.5&&vRefl.w>0.0){
          if(uGloss>0.0){
            vec2 ruv=vRefl.xy/vRefl.w+N.xz*.024;float wetM=.73+.27*glossy;
            if(uPuddle>0.0)wetM=mix(.38,1.0,smoothstep(.40,.62,stoneNoise(p*.23+3.7)));
            vec2 rip=vec2(0.0);
            if(uRip>0.0){
              // ripples near, a slow swell in the middle distance, long water far out: each takes over as the last grows finer than a pixel
              float k2=1.0-smoothstep(.42,1.7,fwp),k3=1.0-smoothstep(1.7,7.0,fwp);
              vec2 r1=vec2(stoneNoise(p*1.7+vec2(uTime*.4,0.))-.5,stoneNoise(p*1.7+vec2(0.,7.0-uTime*.35))-.5);
              vec2 r2=vec2(stoneNoise(p*.43+vec2(uTime*.2,3.1))-.5,stoneNoise(p*.43+vec2(5.3,-uTime*.17))-.5);
              vec2 r3=vec2(stoneNoise(p*.105+vec2(uTime*.1,9.1))-.5,stoneNoise(p*.105+vec2(2.3,-uTime*.08))-.5);
              rip=(r1*nearK+r2*k2*(1.0-nearK)+r3*k3*(1.0-k2))*.011*uRip;
            }
            float o=uRough*(1.0-wetM*.55)*.0075;
            vec3 refl=texture2D(tRefl,ruv+rip).rgb*.36+(texture2D(tRefl,ruv+rip+vec2(o,0.)).rgb+texture2D(tRefl,ruv+rip-vec2(o,0.)).rgb+texture2D(tRefl,ruv+rip+vec2(0.,o*1.8)).rgb+texture2D(tRefl,ruv+rip-vec2(0.,o*1.8)).rgb)*.16;
            float fres=pow(1.0-max(dot(N,V),0.0),5.0);
            float F=clamp((uF0+(1.0-uF0)*fres)*uGloss*wetM,0.0,.95);
            col=col*(1.0-F*.85)+refl*F;
          }else{vec3 refl=texture2D(tRefl,vRefl.xy/vRefl.w+N.xz*.039).rgb;float F=.058+.37*pow(1.0-max(dot(N,V),0.0),2.7);col=mix(col,refl,F*glossy);}
        }
        col+=lustre(p,N,V,damp,glossy)*(.55+.45*bevel);
        `}
        col+=impactReflection(vW,${theme.type===8?'vec3(0.,1.,0.)':'N'},V,.86);
        for(int i=0;i<8;i++)if(uTele[i].w>=0.0){
          float d=length(p-uTele[i].xy)/max(uTele[i].z,0.1);float outline=1.0-smoothstep(0.012,0.035,abs(d-1.0));
          float fill=(1.0-smoothstep(0.97,1.0,d))*(0.12+0.16*(1.0-smoothstep(uTele[i].w,uTele[i].w+0.03,d)));
          col+=vec3(1.8,0.17,0.12)*(outline*0.7+fill)*(0.85+0.15*sin(uTime*14.0));
        }
        gl_FragColor=vec4(kitFog(col,vW),1.0);
      }`,
  }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2; mesh.layers.set(1); mesh.renderOrder = 50;
  return { mesh, u, tele,
    addTele: (x, z, r) => { const t = tele.find((v) => v.w < 0) || tele[0]; t.set(x, z, r, 0); return t; },
    freeTele: (t) => { if (t) t.w = -1; }, clearTele: () => tele.forEach((t) => { t.w = -1; }),
    setReflection: (refl) => { u.uMirror.value = refl && refl.enabled && refl.rt ? 1 : 0; if (u.uMirror.value) { u.tRefl.value = refl.rt.texture; u.uTexMat.value.copy(refl.texMat); } },
  };
}

function sign(root, text, sub, x, y, z, w, h, owned, color = '#d8e2dd', yaw = 0) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#141b24'; ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = color; ctx.fillRect(28, 28, 6, 200); ctx.font = '500 74px "Zen Kaku Gothic New",sans-serif'; ctx.fillText(text, 68, 124);
  ctx.font = '500 26px "Chakra Petch",sans-serif'; ctx.fillStyle = '#aeb9c0'; ctx.fillText(sub, 72, 194);
  const tex = new THREE.CanvasTexture(c); owned.push(tex);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.position.set(x, y, z); m.rotation.y = yaw; root.add(m); return m;
}

function lamp(kit, x, z, col = 0xf1d2a2, tall = 2.6) {
  const b = kit.batch('architecture');
  const bronze={col:0x705943,rough:.35,metal:.62}, dark={col:0x31313c,metal:.51,rough:.34};
  b.cyl(x,.005,z,.431,.382,.095,12,dark);
  b.cyl(x,.1,z,.331,.202,.26,12,{col:0x514e54});
  b.cyl(x,.36,z,.172,.076,.086,12,bronze);
  b.cyl(x,.446,z,.081,.055,tall-.88,12,dark);
  for(const h of [-.414,-.348,.35])b.cyl(x,tall+h,z,.21,.21,.043,12,bronze);
  for(let j=0;j<5;j++){
    const w=i=>.176+.104*Math.sin(i*Math.PI/5);
    b.cyl(x,tall-.32+.133*j,z,w(j),w(j+1),.133,16,{col,emis:.58+.34*Math.sin((j+.5)*Math.PI/5)});
    if(j)b.cyl(x,tall-.324+.133*j,z,w(j)+.005,w(j)+.005,.009,16,bronze);
  }
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    b.cyl(x+.288*Math.sin(a),tall-.36,z+.288*Math.cos(a),.012,.012,.75,6,dark);
  }
  b.cyl(x,tall+.383,z,.421,.392,.049,12,bronze);
  b.cyl(x,tall+.432,z,.401,.09,.213,12,dark);
  b.cyl(x,tall+.645,z,.089,.014,.095,12,bronze);
  kit.light(x, tall, z, col, 18, 19, { key: 1 }); kit.glow([x, tall, z], col, 1.7);
}

function rail(kit, r, col = 0x525966, start = 0, end = Math.PI * 2) {
  const b = kit.batch('architecture');
  const n = 52;
  for (let i = 0; i < n; i++) {
    const a = start + (end - start) * i / n, a2 = start + (end - start) * (i + 1) / n;
    const x = Math.sin(a) * r, z = Math.cos(a) * r, x2 = Math.sin(a2) * r, z2 = Math.cos(a2) * r;
    if (i % 2 === 0) b.box(x, 0.58, z, 0.09, 1.16, 0.09, { col, metal: 0.5 });
    for (const y of [0.28, 1.12]) b.tube([x,y,z],[x2,y,z2],0.045,0.045,6,{col,metal:0.5});
  }
}

function tree(kit, x, z, s, autumn = true) {
  const b = kit.batch('architecture'), leaf = kit.batch('leaves', { doubleSide: true, detN: 0.15, detA: 0.3 });
  b.tube([x,0,z],[x+0.35*s,4.2*s,z],0.25*s,0.10*s,8,{col:0x433936});
  for (let k=0;k<7;k++) {
    const a=k*2.399, r=(1.1+(k%3)*0.45)*s, y=(3.3+(k%3)*0.7)*s;
    const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
    b.tube([x+0.2*s,2.7*s,z],[px,y,pz],0.11*s,0.025*s,6,{col:0x4c3c36});
    // Flat leaf fans make airy canopies instead of opaque spherical blobs.
    for(let n=0;n<28;n++) {
      const aa=kit.rnd(Math.PI*2),rr=kit.rnd(0.1,1.7)*s,xx=px+Math.cos(aa)*rr,zz=pz+Math.sin(aa)*rr,yy=y+kit.rnd(-0.25,0.65)*s;
      const w=kit.rnd(0.24,0.47)*s;
      const col=autumn?kit.pick([0xa14b34,0xc16a40,0xb97844,0x864037,0xc58c58]):kit.pick([0xc5becb,0xb2a9bc,0xd7cbd2,0x9e9bae]);
      leaf.quad([xx-w,yy,zz],[xx,yy+0.17,zz+w],[xx+w,yy,zz],[xx,yy-0.06,zz-w],{col,rough:0.9,sway:0.65,emis:0.12,both:true});
    }
  }
}

function court(kit, owned) {
  const b=kit.batch('architecture');
  for(const x of [-22,22]) {
    b.box(x,2.3,0,1.0,4.6,48,{col:0xabb0af}); b.box(x,4.7,0,1.8,0.38,49,{col:0x303945,metal:0.35});
    for(const h of [.15,.33,4.09,4.32,4.48])b.box(x,h,0,1.47,.068,47.82,{col:0x4e4a49,metal:.46,rough:.32});
    for(let z=-22;z<=22;z+=.6)b.box(x,4.53,z,1.74,.27,.093,{col:0x343143});
    for(let z=-20;z<=20;z+=4){b.box(x*0.98,2.3,z,1.18,4.8,0.2,{col:0x363f4a});}
  }
  // Broad shoji pavilion, with layered eaves and fine vertical battens.
  b.box(0,2.9,23,35,5.8,1.4,{col:0xd1cec2});
  for(let x=-17;x<=17;x+=1.4)b.box(x,3,22.25,0.10,5.3,0.12,{col:0x4b4c51});
  for(const y of [1.25,2.5,3.75,5.0])b.box(0,y,22.2,35,0.09,0.18,{col:0x56545a});
  b.box(0,5.95,23,39,0.38,6,{col:0x293442,metal:0.2}); b.box(0,6.3,23.3,35,0.27,4.8,{col:0x354253});
  b.box(0,2.6,22.05,6,5.1,0.22,{col:0x252d39});
  for(const x of [-18,18])for(const z of [-14,0,14])lamp(kit,x,z,0xe8d5b5);
  sign(kit.root,'白雨庭園','SHIZURU / SHIZUMIZU SCHOOL',0,4.3,21.87,5.1,1.25,owned,'#d7dcd6');
}

function roof(kit, owned) {
  const b=kit.batch('architecture'); rail(kit,18.5,0x455362);
  for(let i=0;i<34;i++) {
    const a=i*2.399,r=kit.rnd(42,92),x=Math.sin(a)*r,z=Math.cos(a)*r,w=kit.rnd(4,10),h=kit.rnd(12,44);
    b.box(x,h*0.5-16,z,w,h,kit.rnd(5,12),{col:kit.pick([0x192c3c,0x21313e,0x283441,0x202b39]),metal:0.35});
    for(let y=-10;y<h-17;y+=2.4)for(let k=-1;k<=1;k++)if(kit.rnd()>0.33)b.box(x+k*w*.25,y,z+w*.51,0.9,.55,.04,{col:kit.pick([0x74999e,0xa39486,0x5b8289]),emis:.5});
    if(i%4===0){b.box(x,h-15.6,z,.08,2.2,.08,{col:0x9c6570,emis:1.2});kit.glow([x,h-14.6,z],0xca7785,1.2,0.8);}
  }
  for(const x of [-20,20])for(const z of [-12,12]){b.box(x,1.2,z,3,2.4,4,{col:0x48525b,metal:0.4});for(let j=0;j<8;j++)b.box(x-1.51,.35+j*.22,z,.04,.08,3.7,{col:0x202e38});}
  b.box(0,2.3,22,11,4.6,.5,{col:0x26313c});sign(kit.root,'雨宿りは、まだ先。','TOKYO / AFTERHOURS 03:17',0,2.75,21.7,9,2.25,owned,'#91c8c3');
  // The service wall has recessed vents, a wet sill and a pair of edge strips.
  for(const h of [.21,4.47])b.box(0,h,21.64,11.02,.068,.13,{col:0x9cf1ff,emis:1.1});
  for(let j=0;j<22;j++){
    b.box(-5.26+.5*j,2.28,21.72,.035,4.16,.09,{col:0x516472,rough:.23,metal:.67});
  }
  for(const x of [-16,16])for(const z of [-10,10])lamp(kit,x,z,0xa6d9df,3.3);
  kit.light(0,8,14,0x80bfc7,95,32,{key:2});
}

function maple(kit, owned) {
  const b=kit.batch('architecture');
  for(const side of [-1,1])for(let z=-24;z<=24;z+=8) {
    tree(kit,side*(20+kit.rnd(0,2)),z,kit.rnd(.95,1.3));
    b.box(side*24,0.38,z,3.6,.76,6.5,{col:0x5c5553});
    if(z%16===0)lamp(kit,side*17.3,z,0xecc48d,2.0);
  }
  for(const x of [-9,9]){b.box(x,3,24,.45,6,.5,{col:0x5c3a36});b.box(x,3,-24,.45,6,.5,{col:0x5c3a36});}
  for(const z of [-24,24]){b.box(0,6.1,z,23,.48,1.8,{col:0x392f35});b.box(0,5.45,z,20,.24,.45,{col:0x8d5947});}
  b.box(0,.15,26,18,.3,5,{col:0x69625e});
  sign(kit.root,'椿心','TSUBAKI / MAPLE PROMENADE',0,4.5,23.65,4.8,1.2,owned,'#e0b69d');
}

function station(kit, owned) {
  const b=kit.batch('architecture');
  for(const side of [-1,1]) {
    b.box(side*22,0.2,0,8,.4,63,{col:0x727876});
    b.box(side*17.8,0.025,0,.38,.05,64,{col:0xb4a868,emis:.07});
    for(let z=-28;z<=28;z+=8) {
      b.box(side*20,3.5,z,.32,7,.32,{col:0x677b7a,metal:.45});
      b.box(side*20,6.75,z,8,.22,.22,{col:0x7e8f8d,metal:.45});
      b.box(side*20,6.5,z,4,.09,.22,{col:0xc6e1dc,emis:1.0});
    }
    b.box(side*22,7,0,11,.22,64,{col:0x3b555b,metal:.5});
    b.box(side*26,2.1,0,3.1,3.8,53,{col:0xc0c4be,metal:.5});
    b.box(side*24.42,1.25,0,.04,.3,52,{col:0x558e89,emis:.1});
    for(let z=-24;z<=24;z+=3.8){b.box(side*24.4,2.6,z,.07,1.25,2.5,{col:0x263e48,metal:.7});b.box(side*24.36,2.9,z,.04,.035,2.4,{col:0xb0bdb2,emis:.3});}
    for(const z of [-12,12])kit.light(side*17,5.8,z,0xc2e1da,40,23,{key:1});
  }
  b.box(0,6.2,24,34,.38,.5,{col:0x63797b,metal:.5});
  for(const x of [-16,16])b.box(x,3.1,24,.36,6.2,.36,{col:0x677c7c,metal:.5});
  sign(kit.root,'月台 04','LAST TRAIN / NAGI',0,4.7,23.7,8,2,owned,'#a4d4c7');
}

function moon(kit) {
  // The live Mikage selection shares the keep built by worldLayers().
  rail(kit,20,0x9694a0);
  for(const a of [.7,2.5,3.8,5.6])lamp(kit,Math.sin(a)*18.4,Math.cos(a)*18.4,0xd4c5d6,1.8);
}

// opt (for the worlds made larger than their duel): extend(kit, owned, theme) adds to the same kit before it is built;
// open: no fence round the floor; floor: its size in metres.
export function buildDuelArena(G, id = 'court', opt = {}) {
  const theme = THEMES[id] || THEMES.court, kit = new Kit(G, { seed: theme.seed }), root = kit.root, owned = [];
  kit.approach = !!opt.approach;      // a way in from the south: nothing is built across it
  root.name = 'duel-arena-' + id;
  Object.assign(kit.mood, { zen: theme.zen, hor: theme.hor, glow: theme.glow, ambSky: theme.sky, ambGnd: theme.ground, wet: theme.wet, fog: theme.fog, expo: 1.08, cloudBase: 300, cloudRamp: 100 });
  kit.light(-6,12,7,0xe6e9f3,130,36,{key:3});
  kit.light(7,7,-12,theme.accent,75,35,{key:2});
  ({court,roof,maple,station,moon,purgatory:buildPurgatory,glass:buildGlassCity,ruins:buildRuinedCastle,astral:buildTranscendentWorld}[id] || court)(kit, owned);
  buildCombatLandmarks(kit, id);
  const look = {}, beauty = beautifyDuelArena(kit, id, look);
  if (opt.extend) opt.extend(kit, owned, theme, look);
  lightArchitecture(kit,theme.type);
  kit.finish();
  const newSky={
    purgatory:{cloud:.9,cloudGain:1.3,cloudDark:0x484456,moonDir:new THREE.Vector3(-.48,.34,.82),moonSize:.067,moonCol:0xebbc8e,eclipse:.76,hot:[[.2,1,.57,8,0xb15b2d],[-1,-.2,.25,6,0x77464c]]},
    glass:{cloud:.56,cloudGain:1.2,cloudDark:0x557082,moonDir:new THREE.Vector3(-.61,.55,.5),moonSize:.045,moonCol:0xd4e5ec,eclipse:.08,hot:[[.2,1,.16,8,0x6b9688]]},
    ruins:{cloud:.84,cloudGain:1.5,cloudDark:0x26303c,moonDir:new THREE.Vector3(-.47,.37,.81),moonSize:.075,moonCol:0xdce8f0,eclipse:.18,hot:[[-1,.1,.12,9,0x8d785c],[.8,-.55,.24,6,0x8a3a1c]]},
    astral:{cloud:.18,cloudGain:1.2,cloudDark:0x383959,moonDir:new THREE.Vector3(.13,.61,.78),moonSize:.115,moonCol:0xdfd4ef,eclipse:.86,hot:[[.1,1,.18,11,0x6f5e8d]]},
  }[id];
  const sky = makeKitSky(newSky ? {...newSky,pillar:0} : { cloud: id==='roof' ? .72 : id==='court' ? .36 : .10, moonDir: new THREE.Vector3(-.32,.45,.84), moonSize: id==='moon' ? .12 : .055, moonCol: id==='maple' ? 0xffd3b4 : 0xe3e5ff, eclipse: 0, pillar: 0 });
  root.add(sky.mesh); look.skyU = sky.u;
  const ground = floorMesh(theme, opt.floor || 160); root.add(ground.mesh);
  if (look.beautyFloor) {
    const f = look.beautyFloor, U = ground.u;
    U.uGloss.value = f.gloss; U.uDark.value = f.dark; U.uGlowCol.value.set(...f.glow); U.uGlowK.value = f.glowK; U.uF0.value = f.f0; U.uRough.value = f.rough;
    U.uRip.value = f.ripple || 0; U.uPuddle.value = f.puddles || 0; U.uPoolKind.value = f.poolKind || 0;
    look.floorU = U;
    (f.pools || []).forEach((q, i) => { U.uPool.value[i].set(q[0], q[1], q[2], q[3]); U.uPoolCol.value[i].set(q[4], q[5], q[6]); });
  }
  const wall = opt.open ? null : makeBarrierWall(theme.radius + .7, 3.4); if (wall) root.add(wall.mesh);
  const rain = (id==='roof'||id==='court') ? makeKitRain(id==='roof'?850:260,[35,17,35]) : null;
  if(rain){rain.u.uAlpha.value=id==='roof'?.12:.055;root.add(rain.mesh);}
  let envTex = makeEnvTexture((ctx,w,h)=>{
    const css=(n)=>'#'+n.toString(16).padStart(6,'0');
    const gr=ctx.createLinearGradient(0,0,0,h);gr.addColorStop(0,css(theme.zen));gr.addColorStop(.5,css(theme.hor));gr.addColorStop(1,css(theme.floor));ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=css(theme.accent);for(let i=0;i<9;i++)ctx.fillRect(i*w/9+13,h*.47,3,h*.06);
  }); owned.push(envTex);
  let disposed=false;
  const lawState={kind:'wings',progress:0,charge:0,origin:{x:0,z:0}};
  const unit=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
  const st={root,kit,ground,sky,theme,look,arena:theme.radius,groundY:0,cx:0,cz:0,name:id,duelArena:true,builtQ:G.qname,wet:theme.wet>.3,
    tele:ground.tele,addTele:ground.addTele,freeTele:ground.freeTele,clearTele:ground.clearTele,setReflection:ground.setReflection,
    applyMood(){
      kit.apply();GU.uGroundY.value=0;GU.uLightDir.value.set(-.45,.74,.5).normalize();GU.uLightCol.value.setRGB(1.0,.98,1.02);
      GU.uShadeCol.value.setRGB(.61,.61,.75);GU.uSkinShade.value.setRGB(.955,.81,.84);
      GU.uRimCol.value.set(theme.accent).multiplyScalar(.75);GU.uRimDir.value.set(-.6,.3,-.6).normalize();GU.uRimCol2.value.setRGB(.40,.61,.73);GU.uRimDir2.value.set(.8,.25,-.3).normalize();
      GU.uEnvMap.value=envTex;GU.uEnvGain.value=.95;GU.uShadowAlpha.value=.5;
      if(look.rims){const R=look.rims;GU.uLightCol.value.setRGB(...R.key);GU.uRimCol.value.setRGB(...R.rim);GU.uRimCol2.value.setRGB(...R.rim2);GU.uShadeCol.value.setRGB(...R.shade);GU.uShadowAlpha.value=.62;}
    },
    setDuelPhase(phase){
      kit.duelPhase=phase;ground.u.uDuelPhase.value=phase;
      if(newSky){sky.u.uEclipse.value=Math.min(1,newSky.eclipse+phase*(id==='astral'?.065:.035));sky.u.uCloud.value=Math.min(1,newSky.cloud+phase*.035);}
    },
    setDuelLaw(state){
      if(disposed||id!=='astral'||!state||!['wings','fold','meridian'].includes(state.kind)){kit.duelLaw=null;return;}
      lawState.kind=state.kind;lawState.progress=unit(state.progress);lawState.charge=unit(state.charge);
      lawState.origin.x=Number.isFinite(state.origin?.x)?Math.max(-16,Math.min(16,state.origin.x)):0;
      lawState.origin.z=Number.isFinite(state.origin?.z)?Math.max(-16,Math.min(16,state.origin.z)):0;
      kit.duelLaw=lawState;
    },
    update(dt,t){if(disposed)return;if(beauty)beauty.update(dt,t,kit.duelPhase||0);kit.update(dt,t);if(wall)wall.u.uPlayer.value.copy(G.player.pos);if(rain)rain.u.uCenter.value.copy(G.camera.position);},
    dispose(){
      if(disposed)return;disposed=true;kit.duelLaw=null;
      const seen=new Set();root.traverse((o)=>{if(o.geometry&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}const ms=Array.isArray(o.material)?o.material:o.material?[o.material]:[];for(const m of ms)if(!seen.has(m)){seen.add(m);m.dispose();}});for(const t of owned)t.dispose();
      if(st.envTex?.userData?.rt){st.envTex.userData.rt.dispose();st.envTex=null;}
      kit.updaters.length=0;
      kit.duelPanels?.clear();
      if(kit.duelWorldLayers)kit.duelWorldLayers.length=0;
    },
  };
  // Reflect the constructed architecture rather than nine stripes on a sky
  // gradient. The procedural fallback remains usable when no GPU is present.
  // Legacy arenas deliberately keep their original reflection source.
  if(newSky&&G.renderer?.isWebGLRenderer&&typeof G.renderer.getRenderTarget==='function'){
    st.applyMood();
    const renderer=G.renderer,hidden=[...(wall?[wall.mesh]:[]),...kit.fx];
    const saved={target:renderer.getRenderTarget(),face:renderer.getActiveCubeFace?.()||0,mip:renderer.getActiveMipmapLevel?.()||0,auto:renderer.autoClear,px:KU.uPx.value,xr:renderer.xr.enabled,visible:hidden.map(o=>o.visible)};
    const temporary=new Map();let captured=false;
    // A narrow renderer view records only targets explicitly bound by this
    // capture. Renderer-internal targets and scene callbacks keep using the
    // real renderer, so their resources can never enter our cleanup set.
    const captureRenderer={
      xr:renderer.xr,
      get autoClear(){return renderer.autoClear;},
      set autoClear(value){renderer.autoClear=value;},
      getRenderTarget:()=>renderer.getRenderTarget(),
      setRenderTarget(target,face,mip){
        if(target&&target!==saved.target&&!temporary.has(target)){
          const record={disposed:false};record.onDispose=()=>{record.disposed=true;};
          target.addEventListener('dispose',record.onDispose);temporary.set(target,record);
        }
        renderer.setRenderTarget(target,face,mip);
      },
      render:(scene,camera)=>renderer.render(scene,camera),
    };
    try{st.envTex=captureEnv(captureRenderer,root,new THREE.Vector3(0,2.4,0),hidden,Math.min(256,kit.q.env/2),Math.min(512,kit.q.env));envTex=st.envTex;captured=true;}
    catch(error){console.warn('[duel] environment capture unavailable',error);}
    finally{
      try{renderer.setRenderTarget(saved.target,saved.face,saved.mip);}
      finally{
        renderer.autoClear=saved.auto;renderer.xr.enabled=saved.xr;KU.uPx.value=saved.px;
        hidden.forEach((o,i)=>{o.visible=saved.visible[i];});
        for(const [target,record]of temporary){
          target.removeEventListener('dispose',record.onDispose);
          if(!captured&&!record.disposed)target.dispose();
        }
      }
    }
    st.applyMood();
  }
  return rebuildHorizon(st,G);
}
