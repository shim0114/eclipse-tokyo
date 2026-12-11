// Four couture armour silhouettes. The original Mikage and the player's wardrobe
// never enter this module. One merged skinned layer keeps the extra relief cheap.
import { heroineBodyGeometry } from './heroine_body.js';
import { frameBodyGeometry } from './frame_suit.js';
import { classicToonSet, buildClassicBody } from './classic_body.js';
import { applyToonSet, solidSurf } from './toon.js';
import { Atelier, V, ease, grid, tube, loft, plate, ribbon,backCurve,refine,trunkOf,shellOf,limbsOf} from './rival_atelier.js';
import { buildObsidianRegalia } from './obsidian_regalia.js';
import { buildWaterHeavyRegalia } from './water_heavy_regalia.js';
import { buildNagiDress } from './nagi_dress.js';
import { GEAR_GLOW } from './gear_glow.js';
const KINDS=['naval','crimson','obsidian','astral'],S2=Math.SQRT1_2;
export let NEW_FIGURE=true;export const setNewFigure=v=>{NEW_FIGURE=!!v;};      // (false: the knights as they were first cut — kept for comparing)
// Shizuru's sash and skirt (her harness of the first form is laid on these same surfaces)
// how square the front of a cuirass is at each height: over the bust it has to be squarer than a waist is (trunkOf)
export const BUST_K=y=>2.6+2.2*ease(1.19,1.25,y)*(1-ease(1.345,1.395,y));
const WATER_OBI=[[1.091,.132,.113,.109],[1.17,.124,.115,.106]];
const WATER_SKIRT=[[1.09,.13,.108,.108,2.6],[1.00,.166,.136,.162,2.6],[.87,.198,.152,.185,2.6],[.775,.207,.162,.182,2.6]];
export const isRivalCostume=name=>KINDS.includes(name);
// The knights stand on the figure 月鋼・改 is cut from (frame_sculpt.js), each in her own build (1 = Kaguya's girths):
//   Shizuru  — the slimmest of them: long and narrow, the measure of slimness her silk was cut to
//   Nagi     — small and wiry under the dress; the power is in the armour and the dragon, not the frame
//   Astraea  — tall-reading and statuesque: a fuller line than the other two, held very upright
//   Tsubaki  — a swordswoman who carries shield and banner: shoulders, arms and thighs of someone who trains in plate
// (the rig of the knights is 15 cm from the middle to a shoulder joint: the girdle is cut to that)
export const RIVAL_SHAPE={
 naval:{bust:.78,bustY:.012,hip:.84,thigh:.80,waist:.94,ribs:.95,calf:.88,arm:.90,shoulder:.15},
 obsidian:{bust:.70,bustY:.014,hip:.86,thigh:.86,waist:.98,ribs:.95,calf:.92,arm:.94,shoulder:.15},
 astral:{bust:.93,bustY:.02,hip:.93,thigh:.92,waist:.98,ribs:1,calf:.95,arm:.96,shoulder:.15},
 crimson:{bust:.90,bustY:.012,hip:.94,thigh:.96,waist:1.02,ribs:1.02,calf:1,arm:1.05,shoulder:.15},
};
const u3=a=>({value:V(...a)});
function uniformSet(pal,kind){return{C_SKIN:u3(pal.skin),C_BASE:u3(pal.suit),C_LIGHT:u3(pal.white),C_ACCENT:u3(pal.accent),C_METAL:u3(kind==='naval'?[.64,.82,.85]:kind==='obsidian'?[.38,.32,.47]:[.85,.73,.48]),uKind:{value:KINDS.indexOf(kind)},uFormGlow:{value:1},uCostumePhase:{value:0}};}
const COMMON=/*glsl*/`
uniform vec3 C_SKIN,C_BASE,C_LIGHT,C_ACCENT,C_METAL;
uniform float uKind,uFormGlow,uCostumePhase;
float aline(float x,float w){float f=max(fwidth(x)*1.1,.0002);return 1.0-smoothstep(w-f,w+f,abs(x));}
`+GEAR_GLOW+`
`;
const BODY=COMMON+/*glsl*/`
Surf surface(vec3 p,vec3 N){
 Surf s;s.base=C_BASE;s.skin=0.0;s.spec=.10;s.gloss=48.0;s.emis=vec3(0.0);s.rim=.8;s.shadow=0.0;
 float ax=abs(p.x),astral=step(2.5,uKind),water=1.0-step(.5,uKind);
 float neck=smoothstep(1.402,1.406,p.y);s.base=mix(s.base,C_SKIN,neck);s.skin=neck;
 vec3 aq=vec3(ax,p.y,p.z)-vec3(.15,1.408,-.012);vec3 ad=vec3(.707107,-.707107,0.0);
 float at=dot(aq,ad),ar=length(aq-ad*at),arm=step(.015,at)*(1.0-smoothstep(.055,.071,ar));
 float weave=cos((p.y+p.x*.7)*1250.0)*(1.0-smoothstep(.5,1.5,fwidth((p.y+p.x*.7)*1250.0)));
 s.base*=.92+.06*weave;s.spec=mix(s.spec,.025,neck);gH=weave*.000025*(1.0-neck);
 float seams=aline(ax-(.035+.09*abs(p.y-1.17)),.0013)*smoothstep(1.05,1.15,p.y)*(1.0-smoothstep(1.28,1.36,p.y))*step(.03,p.z);
 float boot=1.0-smoothstep(.53,.57,p.y);s.base=mix(s.base,C_BASE*.68,boot);s.spec=mix(s.spec,.32,boot);
 float legLine=aline(abs(ax-.092)-.025,.0011)*smoothstep(.15,.22,p.y)*(1.0-smoothstep(.50,.54,p.y));
 s.emis=gearGlow(C_ACCENT,(seams*.25+legLine*.30)*(1.0-astral)*uFormGlow,p,N);
 if(uKind>1.5&&uKind<2.5){
  // The closed black harness has a dark arming collar beneath its plates.
  // Shoulder rotation can reveal this fabric, never a bare neckline gap.
  float bare=smoothstep(1.478,1.484,p.y);
  s.base=mix(C_BASE*(.86+.025*weave),C_SKIN,bare);s.skin=bare;
  s.spec=mix(.055,.025,bare);gH=weave*.000025*(1.0-bare);
  s.emis=C_ACCENT*legLine*.10*uFormGlow;
  if(uCostumePhase<.5){
   // First form: fitted satin, a bare neckline, opera gloves and ankle boots
   // beneath the restored dress. It changes only at the form transition.
   float neckline=smoothstep(1.381,1.389,p.y);
   float armBare=arm*(1.0-smoothstep(.155,.175,at));
   float calf=smoothstep(.245,.255,p.y)*(1.0-smoothstep(.74,.78,p.y));
   float exposed=max(neckline,max(armBare,calf));
   s.base=mix(C_BASE*.84,C_SKIN,exposed);s.skin=exposed;s.spec=mix(.10,.025,exposed);
   s.emis=vec3(0.0);gH*=1.0-exposed;
  }
 }
 if(water>.5){
  // Silk, exposed arms and simple low boots make the swordswoman light. Her
  // underlayer does not inherit the other knights' embossed greaves or corset.
  float leg=smoothstep(.345,.355,p.y)*(1.0-smoothstep(.76,.79,p.y));
  float hand=arm*smoothstep(.475,.49,at),bare=max(arm*(1.0-smoothstep(.40,.415,at)),leg);
  s.base=mix(C_BASE*.72,C_SKIN,max(neck,bare));s.skin=max(neck,bare);
  s.base=mix(s.base,C_BASE*.48,hand);s.skin*=1.0-hand;s.spec=mix(.06,.025,s.skin);
  float cloth=(1.0-arm)*smoothstep(1.14,1.17,p.y)*(1.0-smoothstep(1.382,1.386,p.y));
  s.base=mix(s.base,C_LIGHT*(.94+.018*weave),cloth);s.skin*=1.0-cloth;
  s.emis=C_ACCENT*legLine*.12*(1.0-leg);gH*=1.0-s.skin;
  // First-form plates sit over a dark, flexible arming layer. She sheds that
  // layer with the harness, exposing the original light arms and legs later.
  float harness=(1.0-step(.5,uCostumePhase))*max(arm,leg);
  s.base=mix(s.base,C_BASE*(.66+.012*weave),harness);s.skin*=1.0-harness;
  s.spec=mix(s.spec,.055,harness);
 }
 if(astral>.5){s.base=mix(C_BASE*.42,C_SKIN,max(arm,neck));s.skin=max(s.skin,arm);s.spec=mix(s.spec,.025,max(arm,neck));s.base=mix(s.base,C_LIGHT*.62,1.0-smoothstep(.48,.55,p.y));}
 return s;
}`;
const LAYERS=COMMON+/*glsl*/`
Surf surface(vec3 p,vec3 N){
 Surf s;s.skin=0.0;s.spec=.10;s.gloss=44.0;s.emis=vec3(0.0);s.rim=.8;s.shadow=0.0;
 float id=vData.x,u=vData.y,v=vData.w,pulse=.9+.1*sin(uTime*1.8+p.y*9.0);
 float water=1.0-step(.5,uKind),dark=step(1.5,uKind)*(1.0-step(2.5,uKind)),astral=step(2.5,uKind);
 float warp=sin(p.y*910.0+p.x*47.0),weave=warp*(1.0-smoothstep(.5,1.8,fwidth(p.y*910.0+p.x*47.0)));
 float wave=aline(sin(p.x*100.0+sin(p.y*48.0)*1.8),.045);
 float flower=aline(sin(p.x*60.0)*cos(p.y*60.0)-.46,.025);
 float herald=aline(abs(fract((p.x+p.y)*32.0)-.5)+abs(fract((p.x-p.y)*32.0)-.5)-.5,.018);
 float pattern=mix(herald,wave,water);pattern=mix(pattern,flower,astral);
 if(id<.5){s.base=C_BASE*(.87+.025*weave);gH=weave*.000035;s.spec=.035;s.gloss=24.0;}
 else if(id<1.5){s.base=C_LIGHT*(.94+.018*weave);s.base=mix(s.base,mix(C_BASE,C_ACCENT,.16),water*smoothstep(.65,.98,v)*.75);s.base=mix(s.base,C_METAL,pattern*.19);s.spec=.08;s.gloss=40.0;gH=pattern*.00008;}
 else if(id<2.5){s.base=mix(C_LIGHT,C_BASE,dark*.62);s.spec=.35;s.gloss=72.0;gMetal=.18;gReal=.32;gRough=.30;gCoat=.25;}
 else if(id<3.5){s.base=mix(C_BASE,C_LIGHT,.055);s.spec=.45;s.gloss=78.0;gMetal=.36;gReal=.5;gRough=.24;gCoat=.42;}
 else if(id<4.5){s.base=C_METAL;s.spec=.65;s.gloss=78.0;gMetal=.72;gReal=.48;gRough=.2;gCoat=.2;}
 else if(id<5.5){s.base=mix(C_ACCENT,vec3(1.0),.12);s.spec=.68;s.gloss=85.0;gCoat=.45;s.emis=gearGlow(C_ACCENT,1.3*uFormGlow,p,N);}
 else if(id<6.5){s.base=C_ACCENT;s.spec=.16;s.gloss=40.0;s.emis=gearGlow(C_ACCENT,1.35*uFormGlow,p,N);}
 else if(id<7.5){s.base=mix(C_BASE,C_ACCENT,.24);s.spec=.12;s.gloss=42.0;s.base=mix(s.base,C_METAL,pattern*.25);gH=pattern*.00010;}
 else {s.base=C_METAL;s.spec=.20;s.gloss=60.0;s.emis=C_ACCENT*.10*uFormGlow;}
 if(!gl_FrontFacing&&id<2.0)s.base*=.68;
 return s;
}`;
export function buildRivalBody(rig,pal,kind,lite=false){
 if(kind==='crimson'){
  // (the sculpt's own plates — knee caps, greaves, arm bands — are lacquered in her crimson, not ivory: broad pale plates
  // across the front of each leg made the legs read as wide as the plates. The ivory is kept for the few slim pieces
  // worn over them.)
  const lacquer=pal.suit.map((c,i)=>c*.55+pal.white[i]*.16+[.10,.012,.03][i]);
  const body=buildClassicBody(rig,{...pal,white:lacquer,gold:kind==='naval'?[.64,.82,.85]:[.85,.73,.48],glow:pal.accent.map(c=>c*1.35)},'moonClassic',lite);
  body.mesh.name=kind+'-sculpted-armour-underlayer';return body;
 }
 const source=NEW_FIGURE?frameBodyGeometry(rig,lite?.0085:.005,'plain',RIVAL_SHAPE[kind]):heroineBodyGeometry(rig,lite?.0085:.005,true),g=new THREE.BufferGeometry();
 for(const k of ['position','normal','skinIndex','skinWeight'])g.setAttribute(k,source.attributes[k].clone());g.setIndex(source.index.clone());g.setAttribute('aClothBind',g.attributes.position.clone());
 const set=classicToonSet(BODY,g,{skinning:true,bump:true,uniforms:uniformSet(pal,kind)});
 const mesh=new THREE.SkinnedMesh(g,applyToonSet(g,set));mesh.name=kind+'-tailored-underlayer';mesh.frustumCulled=false;mesh.bind(rig.skeleton,new THREE.Matrix4());return{mesh,set};
}
export function buildRivalLayers(rig,pal,kind,bodyGeo){
 if(kind==='obsidian')return [...buildNagiDress(rig,pal),...buildObsidianRegalia(rig,pal,bodyGeo)];
 const I=rig.index,water=kind==='naval',red=kind==='crimson',dark=kind==='obsidian',astral=kind==='astral';
 const torso=(x,y)=>{const c=ease(1.16,1.30,y),h=1-ease(1.08,1.16,y);return[[I.spine,I.chest,I.hips,0],[(1-c)*(1-h),c,(1-c)*h,0]];};
 const bone=name=>()=>[[I[name],0,0,0],[1,0,0,0]],hip=bone('hips');
 const skirt=(x,y)=>{const w=.26*(1-ease(.65,1.05,y)),l=ease(-.14,.14,x);return[[I.hips,I.thighL,I.thighR,0],[1-w,w*l,w*(1-l),0]];};
 // A skirt cut close to the hips cannot stay on the pelvis: in front it goes with the thighs from just under the belt (a
 // knee brought up carries the cloth), behind it gives half as much (a stride does not lift it off her seat).
 const skirtFit=(x,y,z)=>{const c=(z+.008)/(Math.hypot(x,z+.008)||1),behind=ease(.25,-.5,c),leg=.86*ease(1.08,.86,y)*(1-behind)+.46*ease(1.0,.78,y)*behind,l=ease(-.08,.08,x);
  return[[I.hips,I.thighL,I.thighR,0],[1-leg,leg*l,leg*(1-l),0]];};
 // Tsubaki is cut on the body itself (trunkOf): her cuirass, belt and skirt follow its bust, waist and hips with a few
 // millimetres of room. Shizuru's silk and Astraea's gown keep their own numbers (Shizuru's second form is the measure of
 // slimness the others are held to: it is not touched, and her first-form harness is laid on it — water_heavy_regalia.js).
 const T=bodyGeo&&red?trunkOf(bodyGeo):null;
 const k=new Atelier(rig,pal,LAYERS,uniformSet(pal,kind),kind+'-sculpted-regalia');
 const edging=(points,w=torso,color=4,r=.0017)=>k.line(points,color,w,r,true);
 const panel=(points,slot=2,w=torso,depth=.006)=>{k.add(plate(points,depth,.003),slot,w);edging(points.map(p=>[p[0],p[1],p[2]+depth*.65]),w,4,.0013);};
 const jewel=(p,size,w=torso)=>{k.ball(p,[size*.95,size*1.5,size*.44],3,w);k.gem([p[0],p[1],p[2]+size*.4],size*.72,5,w,1.6);};
 // a plate that LIES on a curved surface: its outline is given flat in two coordinates of that surface, cut finely, and
 // bent on — at(a,b,h) is the point h above (a,b). A fine line of metal follows its edge.
 const lay=(outline,at,slot,w,{depth=.0035,bulge=.002,lift=.0008,rim=4,rimR=.0013,passes=2}={})=>{
  const g=refine(plate(outline.map(q=>[q[0],q[1],0]),depth,bulge),passes),a=g.attributes.position;
  for(let i=0;i<a.count;i++){const q=at(a.getX(i),a.getY(i),a.getZ(i)+lift);a.setXYZ(i,q[0],q[1],q[2]);}
  g.computeVertexNormals();k.add(g,slot,w);
  if(rim!==null){const n=outline.length,loop=[];for(let i=0;i<n;i++){const A=outline[i],B=outline[(i+1)%n];for(let j=0;j<4;j++){const t=j/4;loop.push(at(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,lift+depth*.7));}}k.line(loop,rim,w,rimR,true);}
 };
 // The bodice ends below the shoulder joint. There is no cylindrical jacket
 // spanning the deltoids, which was the source of the old square shoulders.
 // (fitted: under the bust the cuirass comes in to the waist with her; cut from numbers of its own it was a barrel that
 // stood 7 to 9 cm in front of her from the bust to the belt)
 const BODICE=T?T.rows([1.105,1.13,1.16,1.19,1.22,1.25,1.28,1.31,1.34,1.368,1.391],y=>[.005,.004+.006*ease(1.25,1.2,y)*ease(1.12,1.17,y),.006],0,BUST_K).map(r=>r[0]>1.335?[r[0],Math.max(Math.min(r[1],.150),.147-(r[0]-1.34)*.40),r[2],r[3],r[4],r[5]]:r)
  :[[1.105,.124,.101,.094],[1.15,.117,.102,.091],[1.22,.135,.141,.106],[1.29,.155,.171,.113],[1.35,.152,.141,.109],[1.391,.130,.100,.087]];
 const shell=shellOf(BODICE);
 k.add(loft(BODICE,0,Math.PI*2,0,T?44:26,64),water?1:astral?0:3,torso);
 if(red){
  // One narrow belt, a leaf of ivory over each breast that lies on the cuirass, a jewel at the sternum and one on the
  // belt. (It was three waist lames, a raised central plate, and two stacked plates with an inset and three jewels a side.)
  const BELT=T.rows([1.104,1.127],[.0085,.0095,.0085]),belt=shellOf(BELT);
  k.add(loft(BELT,0,Math.PI*2,0,2,64),2,torso);
  for(const y of[1.105,1.126]){const pts=[];for(let t=0;t<56;t++)pts.push(belt.at(t/56*Math.PI*2,y,.0012));k.line(pts,4,torso,.0013,true);}
  jewel(belt.front(0,1.1155,.004),.0085,torso);
  for(const s of[-1,1]){
   lay([[.016,1.272],[.050,1.240],[.098,1.250],[.127,1.300],[.113,1.352],[.064,1.367],[.022,1.330]].map(q=>[s*q[0],q[1]]),shell.front,3,torso,{depth:.003});
   k.line([[.030,1.283],[.062,1.262],[.096,1.276],[.112,1.312]].map(q=>shell.front(s*q[0],q[1],.0056)),6,torso,.0014);
  }
  jewel(shell.front(0,1.300,.004),.0075,torso);
 }else if(dark){
  // One ridged cuirass, not the rose knight's paired breastplates. Curved
  // laminated flanks support the torso without widening the shoulder joint.
  panel([[-.124,1.365,.133],[0,1.401,.108],[.124,1.365,.133],[.153,1.291,.165],[.116,1.211,.155],[0,1.173,.144],[-.116,1.211,.155],[-.153,1.291,.165]],3,torso,.012);
  for(let j=0;j<3;j++){
   const y=1.343-j*.048;
   panel([[-.139,y+.020,.156],[-.073,y+.030,.190],[0,y+.014,.208],[.073,y+.030,.190],[.139,y+.020,.156],[.118,y-.020,.178],[0,y-.048,.209],[-.118,y-.020,.178]],j===1?2:3,torso,.008);
   k.line([[-.119,y-.012,.191],[-.065,y-.016,.208],[0,y-.041,.223],[.065,y-.016,.208],[.119,y-.012,.191]],j===1?6:4,torso,.0016);
  }
  for(const s of[-1,1]){
   for(let j=0;j<4;j++){
    const y=1.11+j*.025;
    panel([[s*.006,y,.139],[s*.107,y+.009,.130],[s*.114,y+.031,.133],[s*.010,y+.024,.151]],j%2?3:2,torso,.006);
   }
  }
  panel([[-.019,1.22,.189],[0,1.263,.221],[.019,1.22,.189],[0,1.17,.166]],4,torso,.006);
  jewel([0,1.233,.230],.012,torso);
 }else if(astral){
  // Black pearl corsetry is under white silk and a web of gold chains. No large
  // gold slabs: small jewels and curved piping carry the precious material.
  for(const s of[-1,1]){
   const p=[[s*.018,1.105,.112],[s*.096,1.19,.153],[s*.139,1.30,.130],[s*.095,1.382,.119],[s*.035,1.351,.149]];
   k.add(plate(p,.003,.002),1,torso);edging(p.map(p=>[p[0],p[1],p[2]+.004]),torso,4,.0019);
   for(let j=0;j<3;j++)k.line([[s*(.015+j*.010),1.14,.126],[s*(.036+j*.016),1.24,.170],[s*(.056+j*.018),1.32,.170],[s*(.040+j*.017),1.38,.130]],j===1?6:4,torso,.0013);
  }
  jewel([0,1.31,.184],.013,torso);jewel([0,1.175,.137],.008,torso);
 }
 // High collars / crossed kimono collar preserve the sloping shoulder outline.
 if(water){
  for(const s of[-1,1]){
   const path=s>0?[[.036,1.465,.052],[.073,1.402,.113],[.015,1.325,.194],[-.084,1.224,.167]]:[[-.036,1.465,.052],[-.073,1.402,.113],[-.038,1.352,.171],[.004,1.316,.191]];
   k.add(ribbon(path,.046,.10),1,torso);
   k.line(path.map(p=>[p[0]+s*.012,p[1],p[2]+.007]),4,torso,.0017);
  }
  k.add(loft(WATER_OBI,0,Math.PI*2,0,5,64),0,torso);
  for(const y of[1.105,1.154]){const p=[];for(let i=0;i<64;i++){const a=i/64*Math.PI*2;p.push([Math.sin(a)*.133,y,Math.cos(a)*.116-.008]);}k.line(p,4,torso,.0018,true);}
  k.line([[-.128,1.133,.03],[-.09,1.13,.09],[0,1.13,.123],[.09,1.13,.09],[.128,1.133,.03]],6,torso,.0023);
  jewel([0,1.132,.133],.011,torso);
  // A small silver current and crystal clasp decorate the silk, without
  // recreating the breastplates or pauldrons of the other knights.
  const current=[[.049,1.188,.156],[.079,1.224,.170],[.098,1.268,.167],[.086,1.310,.167],[.063,1.331,.165]];
  k.line(current,7,torso,.0028);k.line(current.map(p=>[p[0]-.003,p[1],p[2]+.002]),4,torso,.0012);
  for(let j=0;j<3;j++){
   const y=1.252+j*.028,x=.098-j*.010;
   k.line([[x,y,.172],[x+.018,y+.007,.161],[x+.023,y+.023,.150]],4,torso,.0013);
  }
  jewel([.062,1.331,.174],.008,torso);
 }else{
  k.add(loft([[1.435,.052,.047,.047],[1.474,.043,.040,.041]],.38,Math.PI*2-.38,0,5,48),astral?1:3,torso);
  for(const s of[-1,1])k.line([[s*.018,1.469,.045],[s*.024,1.431,.052],[s*.060,1.399,.093],[s*.086,1.378,.121]],4,torso,.0020);
  jewel([0,1.401,.107],astral?.010:.008,torso);
 }
 // Upper arms remain fitted. Armour grows down the forearm, never sideways at
 // the shoulder. The small overlapping leaves are less wide than the old sleeves.
 if(!astral)for(const s of[-1,1]){
  const suffix=s>0?'L':'R',S=rig.baseBind[I['uarm'+suffix]],arm=bone('uarm'+suffix),farm=bone('farm'+suffix);
  const ap=(t,r,a)=>[S.x+s*S2*(t+Math.cos(a)*r),S.y-S2*t+S2*Math.cos(a)*r,S.z+Math.sin(a)*r];
  // (Tsubaki's upper arm is bare: three leaves of plate there made her shoulders as wide as her skirt)
  if(!water&&!red)for(let j=0;j<(dark?5:3);j++){
   const t=.018+j*.025,r=dark?.059:.044,p=[ap(t,r,.20),ap(t+.042,r+.002,.24),ap(t+.049,r+.001,1.48),ap(t+.008,r+.003,2.32)];
   panel(p,dark?3:j===1?3:2,arm,dark?.008:.004);k.line([ap(t+.037,r+.003,.25),ap(t+.044,r+.004,1.15),ap(t+.040,r+.003,1.98)],j%2?4:6,arm,.0014);
  }
  // Closed, tapered bracers with cuff rims, inset lines and tiny fasteners.
  const cuffStart=water?.405:dark?.273:red?.300:.292,cuffLength=water?.077:red?.150:.178,cuffRadius=water?.031:dark?.048:red?.0345:.037;
  k.add(grid(16,40,(u,v)=>{const t=cuffStart+v*cuffLength,r=cuffRadius-.007*v+.003*Math.sin(Math.PI*v);return ap(t,r,u*Math.PI*2);}),dark?3:water?0:2,farm);
  for(const t of[cuffStart+.005,cuffStart+cuffLength-.008]){const p=[];for(let j=0;j<48;j++)p.push(ap(t,t>cuffStart+.03?cuffRadius-.006:cuffRadius+.001,j/48*Math.PI*2));k.line(p,4,farm,water?.0014:.002,true);}
  if(!water)for(const a of red?[1.4]:[.75,2.0])k.line([ap(.311,cuffRadius+.005,a),ap(.365,cuffRadius+.003,a),ap(.435,cuffRadius-.005,a)],6,farm,red?.0016:.002);
  if(!red)jewel(ap(water?.441:.344,cuffRadius+.006,1.55),water?.005:.008,farm);
  if(dark)for(let j=0;j<3;j++){
   const t=.292+j*.055;
   panel([ap(t,.054,.6),ap(t+.06,.049,.7),ap(t+.064,.05,2.4),ap(t+.01,.057,2.55)],j===1?2:3,farm,.008);
   k.line([ap(t+.011,.065,.8),ap(t+.04,.06,1.5),ap(t+.055,.058,2.3)],6,farm,.0016);
  }
  if(water&&s<0){
   // Hanging silk opens below the elbow; it does not inflate the shoulders.
   const sleeve=grid(20,16,(u,v)=>{const a=ap(.22+u*.22,.047,Math.PI*.5);return[a[0],a[1]-.25*Math.pow(Math.sin(u*Math.PI),.65)*v,a[2]-.06*v+.013*Math.sin(u*13+v*4)];});
   k.add(sleeve,1,farm);
   const hem=[];for(let i=0;i<=20;i++){const u=i/20,a=ap(.22+u*.22,.047,Math.PI*.5);hem.push([a[0],a[1]-.25*Math.pow(Math.sin(u*Math.PI),.65),a[2]-.06+.013*Math.sin(u*13+4)]);}k.line(hem,4,farm,.0019);
  }
 }
 // Individual petals / tassets give layered depth and a narrow waist. The
 // lower edge is curved and double-trimmed; there is no single flat bell skirt.
 // (Behind, every skirt stands 2-3 cm clear of the seat it covers — the fourth number of a row is its depth at the
 // back. Cut to the same depth as the front, the body came through it and showed as two dark ovals from behind.)
 if(red){
  // A short skirt cut on her hips, and four slim petals lying on it: two of ivory in front, two tails behind. (It was a
  // bell 46 cm across at mid-thigh under eight tassets that reached 56 cm: 5 to 13 cm off her body all the way round.)
  const SK=T.hang([1.09,1.06,1.03,1.0,.97,.94,.91,.88,.85,.82,.79,.772],1.09,y=>{const t=(1.09-y)/.318;return[.004+.013*t,.006+.014*t,.006+.010*t];},2.6),sk=shellOf(SK,2.6);
  k.add(loft(SK,0,Math.PI*2,.012,34,72),0,skirtFit);
  {const hem=[];for(let t=0;t<72;t++)hem.push(sk.at(t/72*Math.PI*2,.774,.0012));k.line(hem,4,skirtFit,.0012,true);}
  for(const[a0,half,yEnd,slot]of[[.40,.20,.745,2],[-.40,.20,.745,2],[Math.PI-.50,.22,.630,7],[Math.PI+.50,.22,.630,7]]){
   const w=v=>half*(.62+.38*Math.sin(Math.min(1,v*1.6)*Math.PI*.5))*Math.pow(Math.max(0,1-Math.pow(v,2.4)),.75),y=v=>1.096-(1.096-yEnd)*v;
   const pt=(u,v,h=0)=>sk.at(a0+(u*2-1)*w(v),y(v),.0042+.0035*Math.sin(u*Math.PI)+h);
   k.add(grid(26,10,(u,v)=>pt(u,v)),slot,skirtFit);
   const edge=[];for(let i=0;i<=26;i++)edge.push(pt(0,i/26,.0015));for(let i=25;i>=0;i--)edge.push(pt(1,i/26,.0015));k.line(edge,slot===2?4:6,skirtFit,.0013);
   jewel(sk.at(a0,1.058,.0085),.006,skirtFit);
  }
 }else if(dark){
  k.add(loft([[1.09,.135,.112],[1.01,.17,.14],[.88,.198,.163],[.68,.217,.173],[.47,.238,.188]],0,Math.PI*2,.018),0,skirt);
  // Overlapping steel faulds and separated tassets replace the common petal
  // skirt. Each panel has a bevel, a raised spine and a dark inset.
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4+.20,sn=Math.sin(a),co=Math.cos(a),tx=Math.cos(a),tz=-Math.sin(a),back=co<0;
   for(let layer=0;layer<4;layer++){
    const y=1.055-layer*.103,len=back?.13:.12,rx=.158+layer*.025,rz=.129+layer*.019,w=.071-layer*.003;
    const c=[sn*rx,y,co*rz-.008];
    const p=[[c[0]-tx*w,c[1],c[2]-tz*w],[c[0]+tx*w,c[1],c[2]+tz*w],[c[0]+tx*w*.83+sn*.015,c[1]-len,c[2]+tz*w*.83+co*.015],[c[0]+sn*.021,c[1]-len-.027,c[2]+co*.021],[c[0]-tx*w*.83+sn*.015,c[1]-len,c[2]-tz*w*.83+co*.015]];
    panel(p,layer%2?3:2,hip,.008);
    k.line([[c[0],c[1]-.014,c[2]+.015],[c[0]+sn*.013,c[1]-len+.01,c[2]+co*.015+.015]],layer===2?6:4,hip,.0016);
   }
  }
  for(const s of[-1,1]){
   panel([[s*.027,1.095,.132],[s*.131,1.089,.120],[s*.153,1.030,.142],[s*.089,.998,.169],[s*.035,1.030,.153]],3,hip,.010);
   jewel([s*.097,1.065,.157],.010,hip);
   k.line([[s*.019,1.09,.135],[s*.079,1.01,.169],[s*.143,1.05,.148],[s*.18,1.075,.074]],4,hip,.0023);
  }
 }else if(water){
  k.add(loft(WATER_SKIRT,0,Math.PI*2,.012),0,skirt);
  const wrapPoint=(u,v,lift=0)=>{const xl=-.105-.052*v,xr=.125+.072*v,x=xl+(xr-xl)*u;return[x,1.087-(.300+.12*(1-u))*v,.119+.082*v+.018*Math.sin(u*Math.PI)-.025*Math.pow(Math.abs(u-.5)*2,2)+lift];};
  const wrap=grid(30,20,(u,v)=>wrapPoint(u,v),true);
  k.add(wrap,1,hip);
  // The dark silk hem and its hand-sized wave crests make the wrap legible at
  // lobby distance; tiny emissive beads remain separate from the cloth pattern.
  k.add(grid(36,4,(u,v)=>wrapPoint(u,.902+v*.087,.0015)),7,hip);
  for(const v of[.905,.985]){const p=[];for(let j=0;j<=36;j++)p.push(wrapPoint(j/36,v,.0035));k.line(p,4,hip,.0012);}
  for(let j=0;j<5;j++){
   const p=[];for(let t=0;t<=16;t++){const a=t/16*Math.PI*1.7,u=.08+j*.18+.055*Math.cos(a),v=.944+.027*Math.sin(a);p.push(wrapPoint(u,v,.004));}k.line(p,4,hip,.0012);
   k.gem(wrapPoint(.08+j*.18,.944,.006),.0028,5,hip,1.3);
  }
  k.line([[.107,1.079,.143],[.057,.945,.168],[-.024,.81,.190],[-.156,.667,.201]],4,hip,.0018);
  for(const s of[-1,1]){
   // Two long obi tails with fine wave embroidery and a faceted water pendant.
   const tail=[[s*.06,1.12,-.125],[s*.14,1.05,-.17],[s*.22,.78,-.23],[s*.18,.39,-.29]];
   k.add(ribbon(tail,.10,.5),7,hip);k.line(tail.map(p=>[p[0]+s*.029,p[1],p[2]+.005]),4,hip,.002);
   jewel([s*.15,1.077,-.143],.013,hip);
   k.add(plate([[s*.032,1.13,-.136],[s*.14,1.20,-.153],[s*.19,1.15,-.164],[s*.11,1.07,-.171]],.005,.007),1,hip);
  }
 }else{
  k.add(loft([[1.10,.128,.105,.105,2.6],[1.03,.152,.126,.147,2.6],[.91,.202,.149,.190,2.6],[.76,.224,.172,.197,2.6],[.59,.257,.197,.205,2.6],[.41,.288,.226,.228,2.6],[.25,.317,.244,.244,2.6]],0,Math.PI*2,.020,35,96),1,skirt);
  for(let j=0;j<10;j++){
   const a=j/10*Math.PI*2+.13,sn=Math.sin(a),co=Math.cos(a),cz=co<0?-backCurve(sn):co,path=[[sn*.122,1.11,co*.105],[sn*(co<0?.205:.191),.90,cz*(co<0?.199:.159)],[sn*.27,.58,cz*(co<0?.234:.226)],[sn*.336,.27+(j%2)*.11,cz*(co<0?.262:.27)]];
   k.add(ribbon(path,.065,.45),j%3===0?7:1,hip);
   const line=path.map(p=>[p[0]+Math.cos(a)*.022,p[1],p[2]-Math.sin(a)*.022]);k.line(line,4,hip,.0017);
   for(let t=0;t<3;t++){const f=(t+1)/4,q=path[1].map((n,k)=>n+(path[3][k]-n)*f);jewel(q,.0045,hip);}
  }
 }
 // Tsubaki: one slim blade of ivory down each shin, lying on the leg (limbsOf). Her knee caps are the sculpt's own.
 // (The plate drawn from numbers of its own stood up to 3 cm in front of the shin it covered.)
 if(red){const limb=limbsOf(bodyGeo);for(const s of[-1,1]){
  const shin=bone(s>0?'shinL':'shinR'),Lg=limb.leg(s);
  lay([[-.018,.450],[0,.466],[.018,.450],[.017,.33],[.011,.215],[0,.172],[-.011,.215],[-.017,.33]],Lg,2,shin,{depth:.003,lift:.0012});
  k.line([Lg(0,.438,.0050),Lg(0,.33,.0050),Lg(0,.20,.0046)],6,shin,.0015);
 }}
 // Small knee and shin plates, long vertical lights, and separate boot collars.
 if(dark)for(const s of[-1,1]){
  const suffix=s>0?'L':'R',thigh=bone('thigh'+suffix),shin=bone('shin'+suffix),x=s*.092;
  panel([[x-.026,.61,.035],[x+.026,.61,.035],[x+.032,.55,.046],[x,.495,.055],[x-.032,.55,.046]],dark?3:2,thigh,dark?.012:.005);
  jewel([x,.554,.062],.009,thigh);
  panel([[x-.020,.46,.039],[x+.021,.46,.039],[x+.017,.20,.046],[x,.15,.057],[x-.018,.20,.046]],dark?3:2,shin,.006);
  k.line([[x,.438,.051],[x-s*.006,.326,.058],[x,.199,.058]],6,shin,.0020);
  for(const y of[.31,.38])k.line([[x-.017,y,.051],[x,y+.012,.057],[x+.018,y,.051]],4,shin,.0013);
  if(dark)for(let j=0;j<4;j++){
   const y=.40-j*.065;
   panel([[x-.034,y+.035,.044],[x+.034,y+.035,.044],[x+.029,y-.032,.057],[x,y-.052,.065],[x-.029,y-.032,.057]],j%2?2:3,shin,.009);
  }
 }
 if(water)for(const s of[-1,1]){
  const shin=bone(s>0?'shinL':'shinR'),x=s*.092;
  for(const y of[.328,.346]){const p=[];for(let j=0;j<48;j++){const a=j/48*Math.PI*2;p.push([x+Math.cos(a)*.030,y,Math.sin(a)*.030]);}k.line(p,4,shin,.0017,true);}
  jewel([x+s*.028,.320,.012],.006,shin);
 }
 if(astral){
  for(const s of[-1,1]){
   // Fine detached bracelets and an open chain drape over the upper arm.
   const suffix=s>0?'L':'R',farm=bone('farm'+suffix),S=rig.baseBind[I['uarm'+suffix]];
   for(const t of[.31,.44]){const p=[];for(let j=0;j<40;j++){const a=j/40*Math.PI*2,r=t>.4?.028:.038;p.push([S.x+s*S2*(t+Math.cos(a)*r),S.y-S2*t+S2*Math.cos(a)*r,S.z+Math.sin(a)*r]);}k.line(p,4,farm,.0022,true);}
   k.line([[s*.06,1.421,.078],[s*.103,1.375,.120],[s*.123,1.324,.150],[s*.091,1.28,.174],[s*.049,1.27,.180]],4,torso,.0014);
   for(let i=0;i<4;i++)jewel([s*(.067+i*.014),1.38-i*.022,.13+i*.009],.0048,torso);
  }
 }
 const layers=[k.finish()];
 if(water)layers.push(buildWaterHeavyRegalia(rig,pal,bodyGeo,{bodice:shell,obi:shellOf(WATER_OBI),skirt:shellOf(WATER_SKIRT,2.6),skirtWeight:skirt}));
 return layers;
}
export function addRivalOrnaments(h,kind){
 const head=h._headLocalGroup(),gold=solidSurf({color:kind==='naval'?[.68,.86,.88]:kind==='obsidian'?[.64,.65,.73]:[.88,.75,.48],spec:.58,gloss:70}),dark=solidSurf({color:h.pal.suit,spec:.28,gloss:60});
 const light=solidSurf({color:h.pal.accent,emis:h.pal.accent.map(v=>v*.65),spec:.5,gloss:70});
 const pieces=[];
 const add=(geo,surf)=>{const m=new THREE.Object3D();m.geometry=geo;m.surface=surf;pieces.push(m);return m;};
 // Jewellery follows the temple and leaves the face / hairline visible.
 for(const s of[-1,1]){
  const x=s*.101;
  const ring=add(new THREE.TorusGeometry(.010,.0015,5,20),gold);ring.position.set(x,1.570,.026);ring.rotation.y=s*.20;
  const drop=add(new THREE.OctahedronGeometry(.006),light);drop.scale.set(.65,1.85,.65);drop.position.set(x,1.551,.027);
 }
 if(kind==='naval'){
  const x=-.099;
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5,g=new THREE.SphereGeometry(1,10,7);g.scale(.007,.015,.003);const m=add(g,gold);m.position.set(x+Math.sin(a)*.013,1.695+Math.cos(a)*.013,.005);m.rotation.z=-a;}
  const gem=add(new THREE.OctahedronGeometry(.009),light);gem.position.set(x,1.695,.011);
  const pin=add(tube([[x,1.687,.002],[x-.007,1.650,.006],[x-.005,1.620,.010]],.0016),gold);
  add(tube([[-.061,1.727,-.007],[-.090,1.748,-.009],[-.120,1.727,-.004],[-.134,1.697,.003]],.002),gold);
  for(let j=0;j<4;j++){
   const x=-.11-j*.006,y=1.702-j*.003;
   add(tube([[x,y,.004],[x-.004,y-.046-j*.008,.009]],.0011),gold);
   const drop=add(new THREE.OctahedronGeometry(.0038),light);drop.position.set(x-.004,y-.050-j*.008,.009);drop.scale.y=1.8;
  }
 }else if(kind==='crimson'||kind==='obsidian'){
  const p=[];for(let i=0;i<=20;i++){const x=(i/20-.5)*.14;p.push([x,1.722+.032*(1-Math.pow(x/.07,2)),.003]);}add(tube(p,.0022),gold);
  for(let i=-2;i<=2;i++){const gem=add(new THREE.OctahedronGeometry(.0055),light);gem.position.set(i*.026,1.742+(.014-Math.abs(i)*.005),.005);gem.scale.set(.7,1.5,.7);}
  if(kind==='crimson'){
   for(let j=0;j<7;j++){
    const a=j/7*Math.PI*2,g=new THREE.SphereGeometry(1,10,7);g.scale(.008,.016,.0045);g.rotateZ(-a);g.translate(-.091+Math.sin(a)*.014,1.725+Math.cos(a)*.014,.011);add(g,j%2?gold:light);
   }
   const bud=add(new THREE.OctahedronGeometry(.009),light);bud.position.set(-.091,1.725,.019);
   add(tube([[-.104,1.713,.008],[-.114,1.668,.012],[-.106,1.633,.014]],.0016),gold);
  }
 }else{
  const halo=add(new THREE.TorusGeometry(.132,.0028,6,72),gold);halo.position.set(0,1.795,-.073);halo.rotation.x=-.25;
  for(let i=0;i<9;i++){const a=i/9*Math.PI*2,g=add(new THREE.OctahedronGeometry(.0055),light);g.position.set(Math.sin(a)*.132,1.795+Math.cos(a)*.132,-.073);g.scale.y=1.6;}
  const tiara=[];for(let i=0;i<=16;i++){const x=(i/16-.5)*.14;tiara.push([x,1.724+.016*(1-Math.pow(x/.07,2)),.010]);}add(tube(tiara,.0016),gold);
 }
 // A jewel or chain link must not cost three separate body passes. All head
 // ornaments are rigid, so bake their local transforms and group by surface.
 const batches=new Map();for(const piece of pieces){if(!batches.has(piece.surface))batches.set(piece.surface,[]);batches.get(piece.surface).push(piece);}
 for(const [surf,list]of batches){
  const p=[],n=[],uv=[],ix=[];
  for(const part of list){
   part.updateMatrix();const g=part.geometry.applyMatrix4(part.matrix),a=g.attributes.position,normal=g.attributes.normal,tex=g.attributes.uv,off=p.length/3;
   for(let i=0;i<a.count;i++){p.push(a.getX(i),a.getY(i),a.getZ(i));n.push(normal.getX(i),normal.getY(i),normal.getZ(i));uv.push(tex?.getX(i)||0,tex?.getY(i)||0);}
   if(g.index)for(const i of g.index.array)ix.push(i+off);else for(let i=0;i<a.count;i++)ix.push(i+off);g.dispose();
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
  const m=h._mk(g,surf,{outlineW:.00045});m.name=kind+'-head-regalia';m.userData.authoredPieces=list.length;head.add(m);
 }
}
