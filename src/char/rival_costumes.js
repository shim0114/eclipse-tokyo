// Four new wardrobes. A single skinned mesh batches the embellishment and
// draped surfaces of each outfit. Removable pieces use the duel form ranges.
import { heroineBodyGeometry } from './heroine_body.js';
import { frameBodyGeometry } from './frame_suit.js';
import { classicToonSet } from './classic_body.js';
import { applyToonSet } from './toon.js';
import { Atelier, ease, grid, trunkOf, shellOf, limbsOf } from './rival_atelier.js';
import { threads, foundation, couture, breeze } from './rival_materials.js';
import { setting } from './rival_crowns.js';
import { buildWaterHeavyRegalia } from './water_heavy_regalia.js';
export { addRivalOrnaments } from './rival_crowns.js';
const KINDS=['naval','crimson','obsidian','astral'];
const PI=Math.PI, TAU=PI*2, {cos,sin,pow}=Math;
const sides=[-1,1];
const points=(n,at,loop=false)=>Array.from({length:loop?n:n+1},(_,i)=>at(i/n));
export let NEW_FIGURE=true;
export const setNewFigure=v=>{NEW_FIGURE=!!v;};
// how square the front of a cuirass is at each height: over the bust it has to be squarer than a waist is (trunkOf)
export const BUST_K=y=>2.6+2.2*ease(1.19,1.25,y)*(1-ease(1.345,1.395,y));
export const isRivalCostume=name=>KINDS.includes(name);
// The knights stand on the figure 月鋼・改 is cut from (frame_sculpt.js), each in her own build (1 = Kaguya's girths):
//   Shizuru  — the slimmest of them: long and narrow, the measure of slimness her silk was cut to
//   Nagi     — small and wiry under the dress; the power is in the armour and the dragon, not the frame
//   Astraea  — tall-reading and statuesque: a fuller line than the other two, held very upright
//   Tsubaki  — a swordswoman who carries shield and banner: shoulders, arms and thighs of someone who trains in plate
// (the rig of the knights is 15 cm from the middle to a shoulder joint: the girdle is cut to that)
export const RIVAL_SHAPE={
 naval:{bust:.73,bustY:.012,hip:.78,thigh:.72,knee:.86,waist:.84,ribs:.877,calf:.795,arm:.805,shoulder:.15},
 obsidian:{bust:.70,bustY:.014,hip:.86,thigh:.86,waist:.98,ribs:.95,calf:.92,arm:.94,shoulder:.15},
 astral:{bust:.93,bustY:.02,hip:.93,thigh:.92,waist:.98,ribs:1,calf:.95,arm:.96,shoulder:.15},
 crimson:{bust:.90,bustY:.012,hip:.94,thigh:.96,waist:1.02,ribs:1.02,calf:1,arm:1.05,shoulder:.15},
};
export function buildRivalBody(rig,pal,kind,lite=false){
 const source=NEW_FIGURE?frameBodyGeometry(rig,lite?.0085:.005,'plain',RIVAL_SHAPE[kind]):heroineBodyGeometry(rig,lite?.0085:.005,true),g=new THREE.BufferGeometry();
 for(const k of ['position','normal','skinIndex','skinWeight'])g.setAttribute(k,source.attributes[k].clone());g.setIndex(source.index.clone());g.setAttribute('aClothBind',g.attributes.position.clone());
 const set=classicToonSet(foundation,g,{skinning:true,hero:true,bump:true,uniforms:threads(pal,kind)});
 const mesh=new THREE.SkinnedMesh(g,applyToonSet(g,set));mesh.name=kind+'-tailored-underlayer';mesh.frustumCulled=false;mesh.bind(rig.skeleton,new THREE.Matrix4());return{mesh,set};
}

function pattern(rig,pal,kind,geo,name) {
  const I=rig.index, T=trunkOf(geo), limb=limbsOf(geo);
  const k=new Atelier(rig,pal,couture,threads(pal,kind),name);
  const bone=name=>()=>[[I[name],0,0,0],[1,0,0,0]];
  const torso=(x,y)=>{
    const c=ease(1.16,1.30,y),h=1-ease(1.08,1.16,y);
    return [[I.spine,I.chest,I.hips,0],[(1-c)*(1-h),c,(1-c)*h,0]];
  };
  // The wrap has to rise over the leading thigh in a deep thrust. Let each
  // half track that leg under the fold, with a softer fall behind the knee.
  const wrap=kind==='naval', crossover=wrap?.063:.09;
  const skirt=(x,y,z)=>{
    const side=ease(-crossover,crossover,x), rear=ease(.06,-.08,z);
    const drape=.38+.62*ease(.21,.68,y);
    const leg=wrap ? ease(1.064,.855,y)*(.987-.45*rear)*drape : ease(1.084,.81,y)*(.78-.47*rear)*drape;
    return [[I.hips,I.thighL,I.thighR,0],[1-leg,leg*side,leg*(1-side),0]];
  };
  // Close-cut fabric samples the wearer's own sculpt. The waist and the
  // lower skirt have different weights, with a shared row over the hip.
  const rows=T.rows(points(24,t=>1.071+.329*t),[.005,.006,.005],0,BUST_K);
  for(const r of rows)if(r[0]>1.338)r[1]=Math.max(.147-(r[0]-1.338)*.42,Math.min(r[1],.151));
  // Ease abrupt changes in the measurements under the arms. Never move
  // a row inward through the body while smoothing its neighbours.
  for(let pass=0;pass<3;pass++){
    const previous=rows.map(r=>r.slice());
    for(let i=1;i<rows.length-1;i++) for(let j=1;j<=3;j++){
      const half=(previous[i-1][j]+previous[i+1][j])*.5;
      rows[i][j]=Math.max(rows[i][j],half);
    }
  }
  const bodice=shellOf(rows);
  const hem=shellOf(T.hang(points(18,t=>1.095-.365*t),1.095,y=>[.006+.053*(1.10-y),.007+.04*(1.1-y),.008+.04*(1.1-y)],2.6),2.6);
  const bust=setting(k,torso), hips=setting(k,skirt);
  const c={k,bone,torso,skirt,bodice,hem,limb,bust,hips,I,rig};
  c.red=kind==='crimson'; c.star=kind==='astral'; c.dark=kind==='obsidian'; c.water=kind==='naval';
  return c;
}

// Sculpt a panel directly in the coordinate system of the fabric on which
// it is sewn. Its trim samples the same edge, including the folds at the hem.
function patch(c,w,at,slot,edges='lr',radius=.0016,n=20,m=10,rim=4) {
  c.k.add(grid(n,m,at,true),slot,w);
  const {line}=setting(c.k,w);
  if(edges.includes('l'))line(points(n,v=>at(0,v)),radius,rim);
  if(edges.includes('r'))line(points(n,v=>at(1,v)),radius,rim);
  if(edges.includes('t'))line(points(m,u=>at(u,0)),radius,rim);
  if(edges.includes('b'))line(points(m,u=>at(u,1)),radius,rim);
}
function girdle(c,y,h,slot,r=.006) {
  const {k,torso,bodice,bust}=c;
  const at=(u,v)=>bodice.at(u*TAU,y-h*v,r+.002*sin(v*PI));
  k.add(grid(6,52,at,true),slot,torso);
  for(const v of [0,1])bust.line(points(40,u=>at(u,v),true),.0018,4,true);
}

function bodice(c,armoured) {
  const {k,torso,bodice:body,bust:j,water,star,red,dark}=c;
  const face=(x,y,z)=>{
    // Turn the outer seams of the gores around the ribs. Clipping a flat
    // panel at the silhouette produces a straight fin in three-quarter view.
    const width=body.prof(y)[0], a=x/width;
    const arc=Math.abs(a)<.64?Math.asin(a):Math.sign(a)*(.6945+(Math.abs(a)-.64)*1.21);
    return body.at(arc,y,z*ease(1.098,1.153,y));
  };
  const top=a=>1.363+.013*sin(2*a)**2+(water?.008*Math.cos(a):star?.016:0);
  const foundation=(u,v)=>{
    const a=TAU*u, y=top(a)*(1-v)+1.075*v;
    return body.at(a,y,.0008*sin(v*21+a*4));
  };
  k.add(grid(28,68,foundation,true),water?1:red?0:star?11:armoured?3:9,torso);
  j.line(points(54,u=>foundation(u,0),true),.0021,4,true);
  // Detached collar with a scalloped lower edge and enamel piping.
  const collar=(u,v)=>{
    const a=TAU*u, r=.049+.007*v;
    return [r*sin(a),1.485-v*((star?.015:dark?.044:.026)+.012*Math.pow(Math.abs(cos(a)),4)),(r-.002)*cos(a)-.003];
  };
  patch(c,torso,collar,star?4:water?7:3,'tb',.00135,5,40);
  if(water) {
    // Shizuru: double-folded lapels with an asymmetric wave and the long
    // center of the obi tied to one side. Both folds follow the front shell.
    for(const s of sides){
      const fold=(u,v)=>{
        const x=s*(.074-.151*v*v+(u-.5)*(.018+.026*ease(0,.31,v)));
        const y=1.395-.203*v;
        return face(x,y,.008+(s>0?.009:0)+.003*sin(u*PI));
      };
      patch(c,torso,fold,0,'lr',.0016,26);
      j.line(points(25,t=>fold(.25,t)),.0014,6);
      const strap=(u,v)=>{
        const p=fold(u,0);
        return [s*(.032+.013*(u-.5))*(1-v)+v*p[0],1.469-.074*v,.042+v*(p[2]-.042)-.004*sin(v*PI)];
      };
      patch(c,torso,strap,0,'lr',.0012,9,4);
      j.gem(strap(.5,.83),.0062);
    }
    girdle(c,1.200,.109,7,.011);
    for(const v of [1.135,1.151])j.line(points(40,t=>body.at(t*TAU,v+.011*sin(t*TAU),.016),true),.0031,0,true);
    j.flower(face(-.057,1.145,.026),.033,1,6);
    j.gem(face(-.057,1.111,.030),.011,1.73);
    j.gem([0,1.447,.054],.010,1.66);
    // Anchor the drops to the rosette, then trace the cut of the overskirt.
    for(let b=0;b<2;b++) {
      const origin=face(-.057,1.132,.026);
      const chain=points(12,t=>{
        const p=c.hem.at(-.42-.14*b-.17*t,1.094-(.086+.042*b)*t,.031+.018*t);
        const f=ease(0,.26,t);
        return [origin[0]+f*(p[0]-origin[0]),1.132-(.124+.042*b)*t,origin[2]+f*(p[2]-origin[2])];
      });
      j.line(chain,.0015,4);
      j.gem(chain[12],.0067,2.05);
    }
  } else {
    for(const s of sides) {
      // Tsubaki's flaring enamel mantle, Nagi's vaulted stays, and the
      // opalescent wings of Astraea's corsage have separate cutting patterns.
      const gore=(u,v)=>{
        const x=red?.018+.086*v+.039*sin(PI*v):dark?.050+.053*sin(PI*v*.84):.009+.117*v;
        const width=red?.026+.099*sin(v*PI*.84):dark?.031+.048*sin(v*PI):.015+.079*sin(v*PI);
        const y=1.101+v*(red?.267:dark?.248:.288)+.011*sin(u*PI)*v;
        return face(s*(x+(u-.5)*width),y,.005+.007*sin(PI*u));
      };
      patch(c,torso,gore,red?7:dark?(armoured?3:7):0,'lr',.0018,28,10);
      for(const u of [.22,.75])j.line(points(20,t=>gore(u,t)),.00125,u>.5?4:6);
      if(red){
        for(let z=0;z<3;z++){
          const at=(u,v)=>{
            const x=.013+(.112-z*.014)*v, y=1.235+.034*z+.073*v+.023*sin(PI*v);
            const width=.036*pow(sin(PI*v),.72);
            return face(s*x,y+(u-.5)*width,.017+.004*z+.007*sin(PI*u));
          };
          patch(c,torso,at,z===1?7:2,'r',.00135,15,6);
        }
        const stay=(u,v)=>[s*(.03+.069*v+(u-.5)*(.009+.014*v)),1.469-.111*v,.043+.054*v+(face(s*.099,1.358,.011)[2]-.097)*v*v];
        patch(c,torso,stay,0,'lr',.0012,9,5);
        j.gem(stay(.5,.83),.0068);
      }
      if(star){
        for(let b=0;b<3;b++){
          const path=points(20,t=>face(s*(.008+.105*t),1.24+b*.029+.072*t*t-.006*sin(t*PI),.017));
          j.line(path,.0016,4);
          for(let i=2;i<18;i+=5)k.ball(path[i],[.003,.004,.003],1,torso);
        }
        const chain=[[s*.027,1.469,.043],[s*.041,1.43,.075],face(s*.001,1.365,.030)];
        j.line(chain,.0019);
      }
      if(dark){
        for(let b=0;b<5;b++)j.line(points(8,t=>face(s*(t-.5)*.051,1.130+b*.019+.016*t,.014)),.002,4);
        const wing=(u,v)=>face(s*(.024+.096*v),1.276+.080*v+.062*(u-.5)*sin(PI*v),.013+.008*sin(PI*u));
        patch(c,torso,wing,3,'lr',.0015,18,7);
        j.line([[s*.027,1.445,.044],[s*.051,1.418,.074],face(s*.077,1.362,.011)],.004,3);
      }
    }
    girdle(c,1.128,.056,red?2:dark?3:4,.011);
    if(red)j.flower(face(0,1.296,.029),.034,7,8);
    if(dark) {
      for(const s of sides)j.line([face(s*.115,1.33,.022),face(s*.061,1.277,.028),face(0,1.294,.032)],.0024);
      j.gem(face(0,1.319,.031),.018,1.7);
    }
    if(star)j.star(face(0,1.314,.024),.055);
    j.gem(body.front(0,1.100,.022),.016,1.47);
    j.gem([0,1.447,.066],.0095,1.55);
  }
}

// Closure and embroidery at the back, including Shizuru's crossed obi knot.
// The bow faces the rear of the character and sits between her twin tails.
function closures(c,armoured) {
  const {water,red,dark,star,bodice:body,bust:j,torso}=c;
  const back=(x,y,h=.007)=>body.back(x,y,h);
  for(const s of sides){
    const piping=(u,v)=>back(s*(.031+.053*v+.014*Math.cos(v*PI*2)+(u-.5)*.026),1.125+v*.232,.006+.004*sin(u*PI));
    patch(c,torso,piping,star?0:water?1:armoured?3:7,'lr',.00146,17,6);
    if(red||dark){
      for(let i=0;i<5;i++){
        const y=1.144+i*.037;
        j.line(points(6,t=>back(s*(t-.5)*.091,y+.038*t,.016)),.0021,4);
      }
    }
    if(water){
      const bow=(u,v)=>{
        const a=(u-.5)*(.050+.066*v);
        const origin=back(0,1.145,.014);
        return [s*(.106*v+.014*sin(v*PI*2)),1.145+.074*v*v+a,origin[2]-.044*sin(v*PI)-.008*cos(u*TAU)];
      };
      patch(c,torso,bow,0,'lrb',.0021,18,10);
      j.line(points(17,t=>bow(.74,t)),.0016,6);
    }
    if(star){
      for(const h of [.08,.13,.18]){
        j.line(points(16,t=>back(s*.115*t,1.15+h+.050*t*t,.011)),.0015);
      }
    }
  }
  if(water)j.gem(back(0,1.145,.030),.021,1.49);
  if(star||red||dark)j.gem(back(0,1.331,.022),.017,1.66);
}

function gowns(c,armoured) {
  const {k,hem,skirt,hips:j,red,dark,star,water}=c;
  // The top edge of each panel follows the hips. Beyond the thigh its pleats
  // widen and twist slowly around the wearer, opening onto a contrasting lining.
  const cloth=(a,y,r=0)=>{
    const t=Math.max(0,1.092-y), f=ease(.040,.64,t);
    const fullness=(dark?.149:star?.116:red?.085:.029);
    const crease=(water?.009+.009*t:.012+.016*t)*cos((star?16:dark?22:14)*a+3*t);
    const b=hem.at(a,Math.max(.73,y),r*ease(1.089,1.032,y)+f*(fullness+crease));
    b[1]=y;
    b[2]-=.062*t*t;
    return b;
  };
  const lining=(u,v)=>{
    const a=TAU*u;
    const bottom=star?.505+.146*cos(a):red?.77+.051*cos(a):water?.749-.054*sin(a):.632+.035*cos(8*a);
    return cloth(a,1.096+(bottom-1.096)*v,.001);
  };
  patch(c,skirt,lining,star?0:dark?7:water?1:9,'b',.0023,21,88);
  if(water) {
    // The two silk tails open behind the knees. Their front edges sweep back
    // from the obi, keeping the inside line of both legs clear in guard.
    for(const s of sides) {
      const train=(u,v)=>{
        const edge=(s>0?.48:.66)+1.47*ease(.09,.86,v);
        const a=s*(edge+(PI-edge-.22*v*v)*u);
        const y=1.092-v*(.52+.23*sin(PI*u)+.046*s-.096*cos(PI*u));
        return cloth(a,y,.008+.024*v*v+.008*sin(PI*u));
      };
      patch(c,skirt,train,10,'lrb',.0019,36,28);
      const leaf=(u,v)=>{
        const a=s*(.73+v*1.6+(u-.5)*(.86+.39*sin(PI*v)-.81*v));
        return cloth(a,1.092-v*(.47+.066*s+.081*sin(PI*u)),.02+.039*v*v+.009*sin(PI*u));
      };
      patch(c,skirt,leaf,1,'lrb',.0016,25,15);
      j.line(points(22,t=>leaf(.48,.08+.83*t)),.0012,4);
      j.gem(leaf(.48,.86),.008,1.9);
    }
    const fold=(u,v,h=0)=>{
      const a=-1.16+2.18*u-.41*v*v;
      return cloth(a,1.082-(.234+.157*(1-u))*v,.021+.01*sin(PI*u)+h);
    };
    patch(c,skirt,fold,11,'lrb',.0020,19,38);
    patch(c,skirt,(u,v)=>fold(u,.84+.14*v,.003),0,'tb',.0013,5,36);
    // Inlay three tapering wave crests along the bias of the wrap. The
    // embroidery and its silver thread use the same radial offset as the silk.
    for(let i=0;i<3;i++){
      const wave=(u,v)=>{
        const x=.14+.81*v-.055*i;
        const edge=.82-.58*v*v+.075*sin(TAU*v)-.081*i;
        return fold(x,edge-(.006+.067*sin(PI*v)**2)*u,.0036+.0012*sin(PI*u));
      };
      patch(c,skirt,wave,i===0?0:7,'l',.0011,28,3);
    }
    j.line(points(35,u=>fold(u,.916,.005)),.0015,4);
    return;
  }
  const width=star?1.23:dark?.94:red?.895:1.36;
  for(const s of sides) {
    const edge=star?.280:red?.456:armoured?.552:.310;
    const face=(u,v)=>{
      const a=s*(edge+(PI-edge+.006)*u+(.22*sin(PI*v)-.27*v*v)*sin(u*PI));
      const y0=star?.235:dark?(armoured?.527:.45):red?.52:.55;
      const bottom=y0-.126*u+.10*cos(u*PI)*cos(u*PI)+.019*cos(u*PI*10);
      const end=bottom+(1-ease(0,.41,u))*(star?.40:.36);
      return cloth(a,1.092+(end-1.092)*v,.009+.038*v*v);
    };
    patch(c,skirt,face,red?0:dark?9:11,'lrb',.0024,32,46);
    for(let i=0;i<3;i++){
      const petal=(u,v)=>{
        const radius=width*(.35+.57*pow(Math.max(0,sin(PI*v)),.77)-.286*v);
        const center=edge+.162+i*.813+.36*v*v;
        const a=s*(center+(u-.5)*radius);
        const end=(star?.344:red?.757:.592)-.108*i+.086*(s<0&&red);
        return cloth(a,1.09-(1.09-end)*v,.016+v*v*.061+.016*sin(PI*u));
      };
      const slot=star?(i%2?10:1):red?(i===1?7:1):armoured?3:(i===1?7:0);
      patch(c,skirt,petal,slot,'lr',.00185,20,12);
      j.line(points(17,t=>petal(.51,.20+t*.7)),.00114,i===0?6:4);
      if(i<2)j.gem(petal(.52,.62),.008,1.55);
    }
  }
  if(armoured)for(const s of sides){
    // Articulated, overlapping tassets in the second and final forms.
    for(let i=0;i<3;i++){
      const tasset=(u,v)=>{
        const a=s*(.733+.650*i+.092*v+.414*(u-.5)*(1+.67*sin(PI*v)));
        const end=.736-.072*i+.053*Math.abs(2*u-1);
        return cloth(a,1.071+(end-1.071)*v,.061+.046*v*v+.009*sin(u*PI));
      };
      patch(c,skirt,tasset,3,'lrb',.00182,16,9);
      j.line(points(14,t=>tasset(.50,t)),.0020,7);
      j.gem(tasset(.5,.84),.011,1.92);
    }
  }
  if(dark&&!armoured)for(let b=0;b<2;b++){
    const frill=(u,v)=>{
      const a=TAU*u;
      return cloth(a,.947-b*.127-(.126+.029*cos(a*8))*v,.037+.035*v*v+.006*cos(a*30));
    };
    patch(c,skirt,frill,b?7:0,'b',.002,9,96);
  }
  if(star) {
    const veil=(u,v)=>cloth((u-.5)*(.42+.62*sin(v*PI)),1.091-v*(.66+.115*sin(PI*u)),.021+.044*v*v+.006*sin(u*TAU));
    patch(c,skirt,veil,10,'lrb',.0026,32,16);
    for(const v of [.28,.57,.81])j.star(veil(.5,v),.024);
  }
  if(red||dark) {
    const at=(u,v)=>cloth(-1.57+3.14*u,1.079-v*(.083+.044*sin(PI*u)),.029);
    patch(c,skirt,at,red?7:3,'tb',.0018,8,40);
    if(red)j.flower(at(.27,.39),.046);
    for(const s of sides)for(const h of [.036,.059]){
      const path=points(17,t=>cloth(s*(.096+1.38*t),1.044-h*sin(t*PI)+.011*t,.047+(armoured?.037:0)));
      j.line(path,.00168);
      if(h>.05)j.gem(path[8],.0085,1.79);
    }
  }
}

// The undercuff rolls with the forearm. Its leather return covers the joint
// while the overlapping scales on the back of the glove turn with the palm.
function crownGauntlet(c,s,side,armoured) {
  const {rig,I,bone,k,limb}=c, wrist=rig.baseBind[I['hand'+side]];
  const t=wrist.distanceTo(rig.baseBind[I['uarm'+side]]);
  const fore=bone('farm'+side),hand=bone('hand'+side),f=Math.SQRT1_2;
  const local=(x,y,z)=>[wrist.x+s*f*(x+y),wrist.y+f*(y-x),wrist.z+z];
  const cuff=(u,v)=>{
    const a=u*TAU,x=(.448-t)*(1-v)+.009*v;
    const r=(limb.armR(.448)+.004)*(1-v)+.019*v+.0015*sin(PI*v*4);
    return local(x,r*cos(a),r*sin(a)*(1+.27*v));
  };
  patch(c,fore,cuff,0,'',0,10,22);
  if(!armoured)return;
  const rim=(u,v)=>{
    const a=u*TAU,x=-.056+.041*v+.006*cos(a*3)*v;
    const r=limb.armR(t+x)+.005+.005*(1-v)+.002*sin(v*PI);
    return local(x,r*cos(a),r*sin(a));
  };
  patch(c,fore,rim,3,'tb',.00135,6,24);
  const trim=setting(k,hand);
  for(let i=0;i<3;i++){
    const scale=(u,v)=>{
      const z=2*u-1,peak=1-Math.abs(z);
      const x=.005+.020*i+.023*v+.010*peak;
      const y=.0195-.0022*i-.0018*v-.007*z*z+.002*peak;
      return local(x,y,z*(.021+.0035*i+.002*v));
    };
    patch(c,hand,scale,3,'b',.00115,4,10);
    if(i===1){
      const seal=(u,v)=>{
        const z=(u*2-1)*(.001+.006*sin(PI*v));
        return local(.034+.021*v,.0199-.0018*v-.003*Math.abs(z)/.007,z);
      };
      patch(c,hand,seal,5,'lr',.00083,6,4);
    }else trim.line(points(10,u=>scale(u,.76)),.00078,6);
  }
}

function sleeves(c,armoured) {
  const {k,limb,bone,rig,I,water,star,red,dark}=c;
  for(const s of sides) {
    const side=s>0?'L':'R',S=rig.baseBind[I['uarm'+side]];
    const arm=bone('uarm'+side),w=bone('farm'+side),shin=bone('shin'+side);
    if(dark)crownGauntlet(c,s,side,armoured);
    const A=limb.arm(s,S),L=limb.leg(s), upper=setting(k,arm), lower=setting(k,w);
    const cuff=(u,v)=>A(.291+.169*v,u*TAU,.003+.007*sin(PI*v)+(water?.009*v*v:.0));
    patch(c,w,cuff,water?10:star?1:dark?3:2,'tb',.0018,13,24);
    const vane=(u,v)=>A(.294+.145*v,1.48+(u-.5)*1.56*sin(v*PI),.013+.007*sin(u*PI)+(water?.009*v*v:0));
    patch(c,w,vane,red?7:star?10:3,'lr',.0014,14,6);
    lower.gem(vane(.5,.34),.0075);
    if(water && s<0) {
      // A folded silk pennant follows the forearm without crossing the hilt.
      const sleeve=(u,v)=>{
        const q=A(.316+u*.092-.077*v,-1.46+.42*v,.011+.004*u*u);
        return [q[0]+s*.014*v,q[1]-(.025+.06*u)*v,q[2]-.068*v+.007*v*sin(13*u+v*4)];
      };
      patch(c,w,sleeve,10,'lrb',.0015,14,16);
    }
    if(water) {
      const band=(u,v)=>A(.076+.085*v-.025*cos(TAU*u)*(1-v),u*TAU,.003+.003*sin(PI*v));
      patch(c,arm,band,0,'tb',.0014,8,28);
      upper.line(points(24,u=>band(u,.14),true),.0012,4,true);
      upper.gem(band(.24,.52),.009,1.74);
    } else patch(c,arm,(u,v)=>A(.094+v*.063,u*TAU,.002),star?4:0,'tb',.0016,5,28);
    if(red||dark) {
      for(let b=0;b<(armoured?3:2);b++){
        if(red&&s<0&&b)continue;
        const pad=(u,v)=>A(.014+b*.033+v*(.054+.041*sin(u*PI)),u*3.68-1.32,.007+.005*b+.011*sin(v*PI));
        patch(c,arm,pad,dark?3:red?(b?2:7):b?10:1,'tb',.0017,8,16);
        upper.line(points(14,u=>pad(u,.76)),.0015,4);
      }
    }
    if(red&&s>0)upper.flower(A(.082,1.42,.034),.042);
    if(star) {
      const anchor=(u,v)=>A(.063+.059*v,.99+(u-.5)*(.40+.48*sin(v*PI)),.014-.011*v);
      patch(c,arm,anchor,4,'lr',.0013,8,8);
      upper.line([A(.070,1.18,.028),anchor(.5,.3),anchor(.5,.7),anchor(.5,1)],.0032,4);
    }
    if(star||dark)for(let b=0;b<3;b++){
      const x=.193+.035*b, y=1.548-.038*b;
      upper.leaf(A(.064,1.07,.015),[s*x,y,.018-b*.009],.023,s*.015,star?1:3,.010,true);
      if(b===0)upper.gem(A(.070,1.18,.028),.010,1.63);
    }
    // Two crossed laces, a boot clasp and an engraved relief over the shin.
    const trim=setting(k,shin);
    for(const d of sides)trim.line(points(10,t=>L(d*(t-.5)*.143,.138+t*.049,.005)),.0024,4);
    trim.gem(L(0,.161,.010),.0083,1.72);
    if(water){
      const guard=(u,v)=>{
        const spread=.056+.065*(1-v)**4+.008*sin(PI*v);
        const tip=.086*(1-v)**5*(1-.87*sin(u*PI));
        return L((u-.5)*spread,.484-.309*v-tip,.003+.006*sin(u*PI));
      };
      patch(c,shin,guard,3,'lrt',.0014,23,15);
      trim.line(points(18,t=>guard(.5,t)),.0012,4);
      for(const sign of sides)trim.line(points(13,t=>guard(.5+sign*.46*(1-t)**2,.02+.30*t)),.0016,4);
      trim.gem(guard(.50,.058),.0084,1.9);
    }else if(!star){
      const panel=(u,v)=>L((u-.5)*(.050+.019*sin(PI*v)),.479-.304*v,.003+.007*sin(u*PI));
      patch(c,shin,panel,red?2:3,'lr',.0013,15,9);
      trim.line(points(14,t=>panel(.50,t)),.0014,4);
      trim.gem(panel(.50,.15),.0067,1.72);
    }
  }
}
function garment(c,armoured,range) {
  const {k,rig}=c;
  bodice(c,armoured);
  closures(c,armoured);
  const first=k.p.length/3;
  gowns(c,armoured);
  const last=k.p.length/3;
  sleeves(c,armoured);
  // Mark only hanging fabric and its embellishments, including the metal
  // piping and hem. The same wave deforms every pass, so the ink hugs it.
  const g=new THREE.BufferGeometry();
  for(const [key,size,array] of [['position',3,k.p],['normal',3,k.n],['aData',4,k.d],['skinWeight',4,k.sw]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(array,size));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(k.si,4));
  g.setIndex(k.ix);
  const drape=new Float32Array(g.attributes.position.count);
  for(let i=first;i<last;i++)drape[i]=ease(1.03,.22,k.p[i*3+1]);
  g.setAttribute('aDrape',new THREE.BufferAttribute(drape,1));
  const set=classicToonSet(k.surface,g,{hero:true,skinning:true,aData:true,bump:true,doubleSide:true,vertexDeform:breeze,uniforms:k.uniforms});
  set.uniforms.uOutlineW.value=.00053;
  const mesh=new THREE.SkinnedMesh(g,applyToonSet(g,set));
  mesh.name=k.name;mesh.frustumCulled=false;mesh.bind(rig.skeleton,new THREE.Matrix4());
  mesh.userData.authoredPieces=k.parts;
  const layer={name:k.name,mesh,set,geometry:g};
  if(range){layer.mesh.userData.costumePhaseRange=range;layer.mesh.visible=range[0]===0;}
  return layer;
}

export function buildRivalLayers(rig,pal,kind,bodyGeo) {
  const make=name=>pattern(rig,pal,kind,bodyGeo,name);
  if(kind==='obsidian'){
    const velvet=garment(make('nagi-nocturne-first-form'),false,[0,0]);
    const crown=garment(make('obsidian-black-crown-harness'),true,[1,2]);
    velvet.mesh.userData.nagiDress={opaqueCoverage:true,amethystSatin:true};
    crown.mesh.userData.nagiHarness={fitted:true,layeredPauldrons:true};
    return [velvet,crown];
  }
  const layers=[garment(make(kind+'-sculpted-regalia'),false)];
  if(kind==='naval')layers.push(buildWaterHeavyRegalia(make('shizuru-first-form-tide-armour')));
  return layers;
}
