// Nagi's first form restores the Nocturne dress from the v8 wardrobe, recut in
// black satin with amethyst lining. The second form replaces it with armour.
import { Atelier, V, ease, grid, loft, ribbon, tube } from './rival_atelier.js';
import { GEAR_GLOW } from './gear_glow.js';

const SURF=/*glsl*/`
uniform vec3 C_BLACK,C_WHITE,C_ACCENT,C_METAL;
${GEAR_GLOW}
float nfine(float x,float w){float f=max(fwidth(x),.0002);return 1.0-smoothstep(w-f,w+f,abs(x));}
Surf surface(vec3 p,vec3 N){
 Surf s;s.skin=0.0;s.spec=.07;s.gloss=38.0;s.emis=vec3(0.0);s.rim=.88;s.shadow=0.0;
 float part=vData.x,u=vData.y,v=vData.w;
 float weave=sin(p.y*1780.0+p.x*130.0)*(1.0-smoothstep(.5,1.6,fwidth(p.y*1780.0+p.x*130.0)));
 vec3 midnight=mix(C_BLACK,C_ACCENT*.16,.18);
 if(part<.5){
  float pleat=.5+.5*cos(atan(p.x,p.z+.008)*18.0);
  s.base=midnight*(.88+.15*pleat+.012*weave);s.spec=.035;s.gloss=27.0;gH=weave*.00002;
 }else if(part<1.5){
  s.base=mix(midnight,C_ACCENT*.27,.22)*(.96+.015*weave);s.spec=.22;s.gloss=68.0;gCoat=.20;gReal=.20;gRough=.38;
  if(!gl_FrontFacing)s.base=mix(C_WHITE,C_ACCENT,.20)*.72;
 }else if(part<2.5){
  s.base=mix(C_WHITE,C_ACCENT,.38)*(.88+.022*weave);s.spec=.17;s.gloss=62.0;gCoat=.15;
  if(!gl_FrontFacing)s.base=mix(C_ACCENT,C_BLACK,.55);
 }else if(part<3.5){s.base=C_METAL;s.spec=.62;s.gloss=90.0;gMetal=.65;gReal=.27;gRough=.24;}
 else if(part<4.5){s.base=mix(C_ACCENT,C_WHITE,.18);s.emis=gearGlow(C_ACCENT,.6,p,N);s.spec=.45;s.gloss=84.0;gCoat=.5;}
 else if(part<5.5){
  s.base=midnight*(.91+.012*weave);s.spec=.15;s.gloss=58.0;gCoat=.17;
  float dart=nfine(abs(p.x)-(.031+(1.35-p.y)*.15),.0009)*step(.04,p.z)*smoothstep(1.12,1.16,p.y)*(1.0-smoothstep(1.34,1.38,p.y));
  s.base=mix(s.base,C_METAL,dart*.55);s.emis=gearGlow(C_ACCENT,dart*.16,p,N);
 }else{s.base=mix(C_BLACK,C_ACCENT,.24);s.spec=.09;s.gloss=36.0;}
 return s;
}`;

export function buildNagiDress(rig,pal){
 const I=rig.index;
 const torso=(x,y,z)=>{
  const c=ease(1.16,1.30,y),h=1-ease(1.09,1.17,y),soft=.12*c*ease(.02,.13,z)*(1-ease(1.34,1.40,y));
  return[[I.spine,I.chest,I.hips,I[x>=0?'bustL':'bustR']],[(1-c)*(1-h)*(1-soft),c*(1-soft),(1-c)*h*(1-soft),soft]];
 };
 const hip=()=>[[I.hips,0,0,0],[1,0,0,0]];
 const skirt=(x,y)=>{const t=.43*(1-ease(.58,1.05,y)),l=ease(-.12,.12,x);return[[I.hips,I.thighL,I.thighR,0],[1-t,t*l,t*(1-l),0]];};
 const metal=pal.white.map((v,i)=>v*.58+[.30,.29,.31][i]);
 const k=new Atelier(rig,pal,SURF,{C_BLACK:{value:V(...pal.suit)},C_WHITE:{value:V(...pal.white)},C_ACCENT:{value:V(...pal.accent)},C_METAL:{value:V(...metal)}},'nagi-nocturne-first-form');
 // Retain the authored curves without spending five segments per control point.
 k.line=(p,slot,w,r=.0018,closed=false)=>k.add(tube(p,r,closed,Math.max(12,p.length*2)),slot,w);
 const gem=(p,s,w=hip)=>{k.ball(p,[s*1.05,s*1.6,s*.40],3,w);k.gem([p[0],p[1],p[2]+s*.42],s*.72,4,w,1.65);};
 const skirtPoint=(a,v,offset=0,outer=false)=>{
  const sn=Math.sin(a),co=Math.cos(a),f=Math.pow(v,.66),fold=1+(.014+.018*v)*Math.cos(a*18);
  const hem=outer?.755+.071*sn+.028*co:.563+.054*co+.024*sn;
  const y=1.112+(hem-1.112)*v;
  // (behind, both skirts stand clear of the seat they cover, so that it never comes through them)
  const seat=co<0?Math.sqrt(-co)*.03*Math.exp(-Math.pow((y-.92)/.12,2)):0;
  const rx=(.124+((outer?.230:.263)-.124)*f)*fold+offset+seat*.5,rz=(.098+((outer?.172:.190)-.098)*f)*fold+offset+seat;
  return[sn*rx,y,co*rz-.008];
 };
 // A dark, continuous pleated underskirt provides coverage. The satin wrap is
 // shorter and diagonally cut, so its pale lining and the pleats can be read.
 k.add(grid(30,96,(u,v)=>skirtPoint(u*Math.PI*2,v),true),0,skirt);
 const wrapA=.21,wrapB=5.85;
 k.add(grid(28,88,(u,v)=>skirtPoint(wrapA+u*(wrapB-wrapA),v,.008,true),true),1,skirt);
 for(const outer of[false,true]){
  const points=[],start=outer?wrapA:0,end=outer?wrapB:Math.PI*2;
  for(let j=0;j<=96;j++)points.push(skirtPoint(start+(end-start)*j/96,1,outer?.009:.001,outer));
  k.line(points,outer?3:4,skirt,outer?.0015:.00105,!outer);
 }
 // One silk waterfall panel breaks the strict cone while keeping the waist
 // close to the body. A broad fold catches light beside the dark overskirt.
 const waterfall=[[.104,1.105,.082],[.180,.974,.127],[.248,.814,.147],[.264,.638,.133],[.228,.493,.133]];
 k.add(ribbon(waterfall,.079,.16),2,skirt);
 k.line(waterfall.map((p,i)=>[p[0]+.016*Math.sin(i/4*Math.PI),p[1],p[2]+.012]),3,skirt,.00135);
 // An asymmetric, broader back fold is fabric, not a floating rigid wing.
 k.add(ribbon([[-.090,1.103,-.099],[-.172,.964,-.153],[-.239,.772,-.202],[-.265,.520,-.215]],.098,.15),1,skirt);
 // A close, boned satin bodice and a single pale sash have different response
 // to the lighting. Neither expands across the shoulders.
 k.add(loft([[1.109,.124,.108,.096],[1.167,.122,.116,.096],[1.235,.143,.161,.110],[1.292,.158,.183,.116],[1.354,.149,.147,.108],[1.389,.126,.109,.089]],0,Math.PI*2,0,26,72),5,torso);
 const sash=[[-.095,1.373,.126],[-.055,1.343,.168],[.018,1.278,.191],[.055,1.203,.151],[.078,1.121,.113]];
 k.add(ribbon(sash,.037,.14),2,torso);
 k.line(sash.map(p=>[p[0]-.011,p[1],p[2]+.012]),3,torso,.0012);
 for(const s of[-1,1]){
  const seam=[[s*.097,1.37,.127],[s*.109,1.315,.172],[s*.096,1.246,.172],[s*.077,1.165,.131],[s*.078,1.114,.115]];
  k.line(seam,3,torso,.0011);
 }
 // The left strap, a choker and the tiny moon brooch finish the neckline.
 k.add(ribbon([[-.099,1.377,.116],[-.066,1.426,.070],[-.065,1.441,-.022],[-.099,1.385,-.086]],.022,0),1,torso);
 k.add(loft([[1.453,.046,.043,.043],[1.466,.044,.041,.042]],0,Math.PI*2,0,3,48),6,torso);
 gem([0,1.450,.045],.0055,torso);
 const moon=[];for(let i=0;i<=28;i++){const a=(-.73+i/28*1.55)*Math.PI;moon.push([-.096+Math.sin(a)*.013,1.375+Math.cos(a)*.013,.143]);}
 k.line(moon,3,torso,.0023);gem([-.096,1.375,.146],.0058,torso);
 // Delicate chain catenaries sit at the waist. Small stars are grouped into
 // the same skinned material batch as the woven luminous hem.
 for(let row=0;row<2;row++){
  const p=[];for(let i=0;i<=24;i++){const t=i/24,x=-.11+t*.20;p.push([x,1.105-.032*Math.sin(t*Math.PI)-row*.012,.120+.019*Math.sin(t*Math.PI)]);}k.line(p,3,hip,.00125);
 }
 gem([.099,1.104,.119],.010,hip);
 for(const [a,v,s]of[[-.65,.28,.0048],[-.84,.43,.0042],[-.98,.61,.0052],[-1.02,.77,.0038],[-.81,.91,.0050]]){
  const p=skirtPoint(a+Math.PI*2,v,.012,true);k.gem(p,s,4,skirt,1.7);
 }
 const constellation=[];for(const[a,v]of[[-.65,.28],[-.84,.43],[-.98,.61],[-1.02,.77],[-.81,.91]])constellation.push(skirtPoint(a+Math.PI*2,v,.012,true));
 k.line(constellation,3,skirt,.00095);
 // Crescent embroidery along alternate pleats is sparse and follows the
 // moving hem, leaving large quiet satin areas between luminous details.
 for(let j=0;j<9;j++){
  const a=j/9*Math.PI*2,p=[];
  for(let i=0;i<=12;i++){const t=i/12;p.push(skirtPoint(a+.075*Math.sin(t*Math.PI),.86+.105*t,.002,false));}
  k.line(p,j%3===0?4:3,skirt,.0009);
 }
 const layer=k.finish();layer.mesh.userData.costumePhaseRange=[0,0];
 layer.mesh.userData.nagiDress={restoredFrom:'08a50ce/nocturne_outfit',opaqueCoverage:true,amethystSatin:true};
 return[layer];
}
