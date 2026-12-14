import {astralMotion,scarletMotion} from './form_motion.js';
// The stance at both ends belongs to the duelist. Keys drive the existing
// shoulder / hand IK, so ornaments, sleeves and attached blades follow her.
import { CH, compileClip } from '../char/anim.js';
import { bakeLunarMotion } from '../char/lunar_motion.js';

const gesture = (hip, chest, head, rh, rb, lh, wrist = 0, lift = 0) => ({
  hip, spine: chest.map(a => a * .36), chest, head,
  neck: head.map(a => a * .44), rh, rb, lh, lhr: [0, 0, wrist], root:[0, lift, 0],
  clavL: [0, -6 * lh[2], 14 * lh[1]], clavR: [0, 6 * rh[2], -14 * rh[1]],
});
const FREE = [0, 0, 0];
function movements(kind, final) {
  // Three principal poses per gesture, with the weight transfer, blade,
  // wrists and head deliberately arriving at different times.
  switch(kind) {
    case 'water': return [
      gesture([.06,-.105,.045],[6,19,-5],[3,-12,4],[-.10,-.02,.32],[.44,.18,.88],[.09,.09,.29],-18),
      gesture([-.05,-.035,.025],[-3,-22,3],[-2,16,-6],[-.46,.08,.21],[-.85,final?.46:.14,.50],[.37,.17,.24],-48),
      gesture([-.04,-.07,.02],[2,-13,3],[-4,9,-3],[-.40,-.17,.16],[-.7,-.34,.68],[.43,-.04,.18],-26)
    ];
    case 'power': return [
      gesture([-.045,-.16,.045],[10,-17,2],[7,12,-2],[-.31,-.13,.19],[-.53,-.18,.82],[.095,.005,.26],-13),
      gesture([.02,-.03,.02],[-6,10,-4],[-9,-7,5],[-.40,-.02,.12],[-.82,.24,.50],[.28,.21,.31],-48),
      gesture([.045,-.09,.04],[4,17,-2],[-6,-16,2],[-.43,-.14,.06],[-.75,-.24,.62],[.36,-.04,.26],-24)
    ].map(p => ({...p, lg:FREE}));
  }
}

// The hand finds the clasp, draws it open, then falls to the belt. Keep the
// same foot targets from the first key to the last. The breastplate loosens
// on the exhale, before the shoulders rise and the point comes to rest.
function shedWaterArmour(base) {
  const low = {
    hip:[0,-.065,0],hipR:[4,-14,1],spine:[1,5,0],chest:[1,9,0],neck:[-2,3,0],head:[-3,4,0],
    rh:[-.15,-.10,.25],rb:[.08,.12,.99],rp:[-.7,-.5,-.3],re:FREE,
    lh:[.19,-.16,.03],lp:[.7,-.6,-.2],lhr:[12,0,-16],
  };
  const clasp = {
    hip:[.014,-.077,.018],hipR:[5,-11,0],spine:[1,6,1],chest:[3,12,-1],neck:[2,-2,-2],head:[7,-6,2],
    rh:[-.314,-.17,.16],rb:[-.62,-.28,.72],rp:[-.76,-.46,-.3],re:FREE,
    lh:[.048,.144,.206],lp:[.81,-.59,-.11],lhr:[-12,-4,19],clavL:[0,-6,3],
  };
  const open = {
    hip:[-.01,-.027,-.004],hipR:[1,-18,1],spine:[-2,7,-2],chest:[-5,6,-1],neck:[-1,2,1],head:[-2,3,1],
    rh:[-.404,-.083,.153],rb:[-.76,.057,.65],rp:[-.65,-.78,-.28],re:FREE,
    lh:[.488,.078,.159],lp:[.59,-.68,-.37],lhr:[-8,-6,21],clavL:[0,3,4],clavR:[0,0,-2],
  };
  return bakeLunarMotion(compileClip({dur:2.47,base,keys:[
    {t:0,...low},
    {t:.36,...low,chest:[1,10,-1],head:[3,2,1],rh:[-.229,-.125,.24],rb:[-.273,-.047,.957],lh:[.23,-.025,.226],lhr:[-5,-2,-1]},
    {t:.685,...clasp},
    {t:.813,...clasp,head:[7,-6,1],lh:[.042,.151,.203]},
    {t:1.024,...clasp,hip:[.008,-.068,.014],spine:[1,5,0],chest:[1,10,-1],head:[1,-3,2],lh:[.203,.159,.27],lhr:[-10,-2,8]},
    {t:1.336,...open},
    {t:1.565,...open,hip:[-.017,-.015,-.007],spine:[-1,6,-3],chest:[-4,5,-2],head:[1,4,2],lh:[.452,-.016,.102],rh:[-.413,-.05,.186],rb:[-.828,.41,.37]},
    {t:1.957,hip:[-.024,-.021,-.012],head:[1,6,2],lh:[.241,-.14,.036],rh:[-.289,.096,.257],rb:[-.21,.972,.10]},
    {t:2.197,head:[-1,7,2],rh:[-.24,.079,.243],rb:[-.034,.999,.048]},
    {t:2.47},
  ]}));
}

export function phaseClip(kind, phase, ready) {
  const final = phase === 2, dragon = kind === 'power' && final;
  const base = Object.fromEntries(CH.map((ch,i) => [ch,ready.keys[0].pose.slice(i*3,i*3+3)]));
  if(kind==='astral')return astralMotion(base,final);
  if(kind==='scarlet')return scarletMotion(base,final);
  if(kind==='water'&&!final)return shedWaterArmour(base);
  const [draw, reach, trail] = movements(kind, final);
  const preload = { ...draw, hip: draw.hip.map(x=>x*.64), head: [1,-draw.chest[1]*.8,2], rh:base.rh, rb:base.rb };
  const release = { ...reach, head:draw.head, neck:draw.neck, lh:draw.lh, lhr:draw.lhr,
    rh: draw.rh.map((x,i)=>x*.60+reach.rh[i]*.40), rb:draw.rb };
  const follow = { ...trail, lh:reach.lh, lhr:reach.lhr, rb:reach.rb, head:reach.head };
  const settle = { ...base, head:[-2,-trail.chest[1]*.43,1], rh:trail.rh, rb:trail.rb, lh:trail.lh, lhr:trail.lhr };
  const tracks = dragon ? [[0,{}],[.16,preload],[.32,draw],[.44,release],[.61,{...reach,root:[0,.18,0]}],[.95,trail],[1.64,{}]] :
    [[0,{}],[.42,preload],[final?.76:.84,draw],[1.08,release],[final?1.29:1.36,reach],[1.61,follow],[1.87,trail],[2.16,settle],[2.66,{}]];
  return bakeLunarMotion(compileClip({dur:tracks[tracks.length-1][0],base,keys:tracks.map(([t,p])=>({t,...p}))}));
}

export function playPhaseMotion(b, kind, phase) {
  const clips = b.anim.clips, name = 'unfold_'+kind+'_'+phase;
  clips[name] ??= phaseClip(kind,phase,clips[b.art?.readyClip] || clips.ready);
  b.anim.play(name,{blend:kind==='power'&&phase===2?.15:.31,force:true});
  // Let the previous low guard begin to lift under the opening flash.
  // Its long tip would otherwise drag on the floor during the first frame.
  if(kind==='scarlet')b.anim.blendT=.074;
}
