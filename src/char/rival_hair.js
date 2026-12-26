// NPC-only back hair. The normal heroine hairstyles use their original path.
import { makeToonSet, applyToonSet } from './toon.js';
import { hairUniforms, hairCapPoint } from './heroine_head.js';
import { SoftSystem } from './soft.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = t => t * t * (3 - 2 * t);
const taper = t => Math.min(1,.25+5*t) * Math.pow(Math.max(.011,1-Math.pow(Math.max(0,(t-.39)/.61),1.65)),.82);
function strand(h, points, opt = {}) {
  const rest = points.map(p => h._headLocal(p));
  const out = {
    bone: h.rig.b('head'), rest,
    width: .03, thick: .013, profile: taper, tipExt: .004,
    stiff0: .72, stiff1: .045, stiffPow: 2.6, damping: .95,
    gravityScale: .3, radius: .01, pin: 2, outline: .78,
    ...opt, normal: V(...(opt.normal || [0, 0, -1])).normalize(),
  };
  if (opt.followTorso) {
    const hb = h.rig.baseBind[h.rig.index.head], cb = h.rig.baseBind[h.rig.index.chest];
    out.bone2 = h.rig.b('chest');
    out.rest2 = rest.map(v => V(hb.x + v.x - cb.x, hb.y + v.y - cb.y, hb.z + v.z - cb.z));
    const torsoStart=opt.torsoStart||0;
    out.w2 = rest.map((_, i) => ease(Math.max(0,Math.min(1, (i / (rest.length - 1)-torsoStart) / .52))) * .93);
  }
  return out;
}

function curve(points, segments = 20) {
  return new THREE.CatmullRomCurve3(points.map(p => V(...p))).getPoints(segments).map(v => v.toArray());
}

// Bind the roots to the actual scalp. A few wider locks give the mass its
// shape, a finer second layer catches the rim at a different angle.
function curtain(h, kind, locks) {
  const star = kind === 'astral', ice = kind === 'naval';
  const count = star ? 19 : ice ? 13 : 17;
  for (let j=0;j<count;j++) {
    const angle = -87 + j * 174 / (count-1), a = angle * Math.PI / 180;
    const x = Math.sin(a), z = -Math.cos(a), f = Math.abs(x);
    const pts = [32,16,0,-15].map((el,i)=>hairCapPoint(kind,180-angle,el,[-.006,-.002,.002,.003][i]));
    const root=pts.at(-1), n=star?19:13;
    const length = (star ? .81-.34*f : ice ? .225-.052*f : .215+.07*f) * (1+.064*Math.sin(j*2.1));
    const fine = j%4===1;
    for(let k=1;k<=n;k++) {
      const t=k/n, fan=ease(Math.min(1,t*3.5));
      const wave=(star?.039:.015)*Math.sin(6*t+a*2+j*.18)*t;
      const side = star ? .098*t : ice ? -.016*t*t : .017*Math.sin(t*4.2);
      pts.push([root[0]+(x*(.026+side)+wave)*fan,root[1]-length*t,
        root[2]+(z*(.022+side*.55)-.065*t-.015*(fine?1:0))*fan]);
    }
    locks.push(strand(h,pts,{normal:[x,0,z],pin:4,followTorso:true,torsoStart:3/(pts.length-1),
      width:fine?.016:star?.056:.046,thick:fine?.006:.012,stiff1:star?.011:.092,
      damping:.91+.006*(j%5),gravityScale:star?.31:.14,carry:.16,bend:.65,
      center:h._headLocal([0,1.652,-.018]),round:6,outlineProfile:t=>Math.min(1,t*4)}));
  }
}
function tied(h, locks, side) {
  const high=side===0;
  const start=high?[0,1.731,-.086]:[side*.076,1.585,-.073];
  const count=high?14:7;
  for(let j=0;j<count;j++){
    const a=j/count*Math.PI*2, x=Math.cos(a), z=Math.sin(a), fine=j%4===0;
    const curl=high?.036:.054;
    const extension=fine?.03:.0;
    const pts=curve([start,
      high?[.061*x,1.792+(.039+extension*.46)*z,-.155]:[side*(.128+.023*x),1.548,-.108+.016*z],
      high?[(.088+extension)*x+.062,1.656+.05*z,-.254+.038*z]:[side*(.192+(.031+extension)*x),1.38,-.125+.028*z],
      high?[.103*x+.03,1.41,-.263+.045*z]:[side*(.143+.023*x),1.23,-.167+.030*z],
      high?[.115*x-.089,1.13,-.225+.049*z]:[side*(.216+.032*x),1.085,-.203+.030*z],
      [high?.119*x+curl:side*(.164+curl*x), (high?.94:.952)+.064*z+.063*(fine?1:0),-.214+.048*z]],23);
    locks.push(strand(h,pts,{normal:[x,.21,z],width:fine?.014:high?.045:.031,thick:fine?.006:.020,
      pin:3,stiff0:high?.74:.56,stiff1:high?.009:.019,bend:.59,carry:.13,
      damping:.933+.004*(j%5),gravityScale:.38,followTorso:true,torsoStart:.17}));
  }
}
// Outer colour at the tips, reflected colour underneath and the broken
// specular ribbon. Warm roots on Nagi fade into cool orchid in the curls.
const silkTones = {
  crimson:  [[.98,.36,.25],[.67,.09,.25],[1,.56,.54]],
  obsidian: [[.73,.48,.79],[.40,.24,.53],[1,.96,.86]],
  naval:    [[.39,.87,.89],[.27,.49,.71],[.91,1,1]],
  astral:   [[.94,.80,.98],[.44,.53,.85],[1,.99,.93]]
};

// Bind paths in millimetres, measured from the brow. Each pair is laid
// independently so the sweep of the cut continues past the jaw and shoulder.
const drapes = {
  crimson: [
    [[88,-62,65],[88,-114,76],[121,-205,123],[109,-311,159],[83,-401,193],[107,-476,184]],
    [[86,-66,65],[94,-121,76],[121,-182,113],[123,-227,128],[101,-278,153],[116,-322,183]]
  ],
  obsidian: [
    [[92,-57,56],[116,-107,61],[125,-157,76],[94,-202,104],[89,-242,136],[118,-272,153]],
    [[83,-53,71],[98,-128,87],[141,-205,111],[137,-265,148],[105,-329,180],[129,-404,195]]
  ],
  naval: [
    [[89,-55,63],[109,-119,81],[151,-176,100],[139,-230,115],[108,-268,127],[111,-311,158]],
    [[88,-63,60],[106,-126,80],[149,-184,112],[130,-240,129],[117,-289,157],[139,-336,179]]
  ],
  astral: [
    [[86,-53,64],[102,-128,79],[166,-242,116],[192,-382,147],[149,-537,163],[184,-650,137]],
    [[87,-60,61],[104,-145,82],[172,-237,122],[162,-368,184],[116,-487,171],[166,-639,148]]
  ]
};
// Short, painted forelocks layered over the existing cap. Four azimuths
// describe the parting, the broad sweep and the slight turn at each tip.
// The final elevation is kept above the eyes except right at the temples.
const fringes = {
  crimson:[
    [-13,-25,-34,-33,-16,13],[-11,-15,-26,-29,-9,6],
    [-4,-8,-11,-8,-13,12],[3,-2,-4,-1,-9,4],
    [3,9,20,18,-10,14],[7,19,25,29,-12,5],[17,25,33,34,-18,12]
  ],
  obsidian:[
    [-16,-26,-34,-31,-14,13],[-19,-20,-24,-17,-6,6],
    [-27,-15,-4,6,-12,16],[-17,-10,4,10,-5,6],
    [-14,1,21,24,-11,20],[-7,9,26,30,-6,5],[0,20,34,33,-18,13]
  ],
  naval:[[-8,-15,-22,-28,-9,11],[-3,-10,-9,-14,-6,5],
    [0,3,5,-4,-13,9],[3,13,25,30,-12,12],[9,24,30,33,-17,5]],
  astral:[[-9,-16,-27,-32,-15,10],[-3,-8,-14,-13,-4,4],
    [-7,-6,-8,-4,-9,8],[5,15,21,17,-4,5],[7,14,28,32,-15,10]]
};
function fringe(h,kind,locks){
  const center=h._headLocal([0,1.652,-.018]);
  for(const [a,b,c,d,e,width] of fringes[kind]){
    const pts=curve([
      hairCapPoint(kind,a,67,-.004),hairCapPoint(kind,b,42,.006),
      hairCapPoint(kind,c*.55+b*.45,24,.011),
      hairCapPoint(kind,c,7,.012),hairCapPoint(kind,d,e,.009)
    ],14);
    locks.push(strand(h,pts,{normal:[.012*c,.12,1],center,round:17,
      pin:pts.length,width:width*.001,thick:width<8?.0028:.005,
      tipExt:.001,outline:.16,outlineProfile:t=>ease(Math.min(1,t*2))}));
  }
}
// Round the changes of direction *before* creating the solver links.
// Even arc spacing keeps each shoulder curl smooth when the head turns.
function shoulderCurve(points,segments){
  const p=points.map(q=>V(...q)), rounded=[p[0]];
  for(let i=1;i<p.length;i++){
    rounded.push(p[i-1].clone().lerp(p[i],.25),p[i-1].clone().lerp(p[i],.75));
  }
  rounded.push(p.at(-1));
  return new THREE.CatmullRomCurve3(rounded).getSpacedPoints(segments).map(q=>q.toArray());
}
function frameFace(h,kind,locks) {
  const star=kind==='astral', red=kind==='crimson', black=kind==='obsidian';
  const center=h._headLocal([0,1.652,-.018]);
  for(const s of [-1,1]){
    const cap=(a,el,lift)=>hairCapPoint(kind,s*a,el,lift);
    const path=drapes[kind][s<0?0:1];
    // Soft open temple curls. A long pointed edge over the cheek and a
    // wisp curling away from it leave lashes and earrings unobscured.
    for(let j=0;j<3;j++){
      const a=44+j*7;
      const chin=black&&s<0?1.557:red?1.508:star?1.465:1.511;
      const pts=curve([
        cap(a-10,65,-.008),cap(a-3,44,.006),cap(a+2,23,.009),
        [s*(.074+j*.009),1.626,.079-j*.009],
        [s*(.072+j*.013),1.583,.072-j*.006],
        [s*(.068+j*.017),chin+.022+j*.012,.063-j*.004],
        [s*[.056,.088,.112][j],chin+j*.012,.052+j*.009]
      ],15);
      locks.push(strand(h,pts,{normal:[s*.48,0,.87],center,round:10,pin:10,faceLock:true,
        width:[.016,.009,.0045][j],thick:j?.004:.006,stiff1:.24,damping:.84,
        gravityScale:.055,bend:.83,radius:.002,outline:.48,outlineProfile:t=>ease(Math.min(1,t*3))}));
    }
    // Centre lock, layered blade, wispy outside curl, inner flick.
    for(let i=0;i<4;i++){
      const ends=path.map(([x,y,z],j)=>{
        const t=j/(path.length-1), arc=Math.sin(t*4.9);
        const bow=[0,13+7*arc,19+17*arc,-7-9*arc][i];
        return [s*(x+bow*(.33+.67*Math.min(1,t*3)))*.001,
          1.65+(y+[0,33,18,55][i]*t)*.001,(z+[0,-8,3,7][i])*.001];
      });
      const pts=shoulderCurve([cap(50+i*3,46,-.009),cap(55+i*2,18,.008),
        [s*(.084+.004*i),1.627,.061-.005*i],...ends],star?32:29);
      locks.push(strand(h,pts,{normal:[s*.37,0,1],center,round:8,pin:6,faceLock:true,
        width:[star?.035:.028,.016,.004,.006][i],thick:[.008,.005,.0025,.003][i],
        stiff1:star?.023:.081,gravityScale:.12,followTorso:true,torsoStart:.17,
        damping:.91+i*.006,bend:.39,radius:.005,outline:i>1?.24:.41,
        outlineProfile:t=>ease(Math.min(1,t*3))}));
    }
  }
}
export function buildRivalHair(h, portrait, surface) {
  const firefly=!!h.pal.firefly,kind=firefly?'astral':h.costume||portrait;
  if (!['naval','crimson','obsidian','astral'].includes(kind)) return false;
  const locks=[], red=kind==='crimson';
  if(firefly)lightTails(h,locks);else if(red)tied(h,locks,0);
  else {
    curtain(h,kind,locks);
    if(kind==='naval')for(const side of [-1,1])tied(h,locks,side);
  }
  if(firefly)lightFraming(h,locks);
  else frameFace(h,kind,locks);
  const firstFringe=locks.length;
  if(!firefly)fringe(h,kind,locks);
  const u=hairUniforms(h.pal);u.uHairSilk.value=1;
  h.hairCap.set.uniforms.uHairSilk.value=1;
  if(!firefly) {
    const [ends,lining,light]=silkTones[kind];
    u.C_HAIR_IN2.value.fromArray(ends);
    u.C_HAIR_IN.value.fromArray(lining);
    u.C_HAIR_HI.value.fromArray(light);
  }
  const set=makeToonSet(surface,{defines:firefly?{}:{LUNAR_SILK:1},aData:true,sNormal:true,uniforms:u});
  set.uniforms.uOutlineW.value=.00091;
  h.sets.push(set);
  h.hair=new SoftSystem(locks,[set.main,set.outline,set.shadow],{ring:8,gravity:-7.5,colliders:h._colliders(),strandId:true,sNormal:.63});
  // The colour ramp measures the full dyed length. Short, pinned bangs
  // carry just the root end of that gradient and share the crown's sheen.
  const data=h.hair.geometry.getAttribute('aData');
  for(let i=firstFringe;i<locks.length;i++){
    const l=locks[i], end=l.vOff+l.n*h.hair.ring;
    for(let v=l.vOff;v<=end;v++)data.setX(v,data.getX(v)*.63);
  }
  h.hair.followPose=true;
  applyToonSet(h.hair.geometry,set);
  h.hair.mesh.name='portrait-hair-'+kind;
  h.scene.add(h.hair.mesh);
  return true;
}

function lightTails(h,locks){
  for(const s of [-1,1])for(let j=0;j<11;j++){
    const a=j*2.399,x=Math.cos(a),z=Math.sin(a),fine=j%4===0;
    const pts=curve([[s*.079,1.69,-.055],[s*(.144+.018*x),1.731+.021*z,-.094],
      [s*(.213+.043*x),1.605,-.16+.032*z],[s*(.226+.05*x),1.353,-.184+.041*z],
      [s*(.19+.045*x),1.115,-.22+.052*z],[s*(.294+.086*x),.95+.11*z+.045*(j%2),-.22+.071*z]],21);
    locks.push(strand(h,pts,{normal:[x,.14,z],width:fine?.009:.041,thick:fine?.004:.014,pin:3,
      stiff0:.69,stiff1:.023,bend:.63,gravityScale:.23,followTorso:true,torsoStart:.19,damping:.917+.004*(j%4),carry:.13}));
  }
}

function lightFraming(h,locks){
  const kind='astral';
  for(const s of [-1,1]) for(let j=0;j<2;j++){
    const a=s*(53+j*9);
    const swept=curve([
      hairCapPoint(kind,a,57,-.006),
      hairCapPoint(kind,a,36,.001),
      hairCapPoint(kind,a,13,.004),
      [s*(.080+.011*j),1.602,.059-.012*j],
      [s*(.077+.016*j),1.561,.056-.013*j],
      [s*(.069+.026*j),1.522+.026*j,.046-.009*j]
    ],14);
    locks.push(strand(h,swept,{normal:[s*.71,0,.71],width:j?.007:.014,thick:j?.004:.006,
      pin:8,stiff1:.19,damping:.81,gravityScale:.08,bend:.85,radius:.003,outline:.52}));
  }
  for(const s of [-1,1]) for(let i=0;i<3;i++) {
    const off=.011*i;
    const drop=.24;
    const x=.123;
    const points=curve([hairCapPoint(kind,s*(58+i*3),33,-.011),[s*(.081+off*.14),1.611,.043],
      [s*(.093+off),1.532,.065],[s*(x+.016+off),1.49-drop*.36,.083+drop*.085],
      [s*(x-.032+off),1.535-drop+.026*i,.092+drop*.113]],17);
    locks.push(strand(h,points,{normal:[s*.58,0,1],width:[.023,.013,.005][i],thick:i?.005:.009,
      pin:3,stiff1:.021,gravityScale:.16,followTorso:true,bend:.72,radius:.006,outline:.63}));
  }
}
