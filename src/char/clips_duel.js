// Dedicated adult duel poses. These are added only to the new opponents;
// Mikage keeps the exact original clip dictionary. Windups stay readable and
// the actual cut is a short snap between a planted preparation and follow-through.
import { compileClip } from './anim.js';

// The left hand off the hilt. It cannot be written lg:0: makePose (anim.js) reads a channel whose value is falsy as "not
// given" and takes the stance's own value instead — two hands, on SCARLET and POWER. Every key here that meant "the left
// hand lets go" therefore kept it on the hilt: in Nagi's one-handed waiting stance her left arm reached across through her
// own body to a hilt on her right, and could not be seen. (anim.js is left as it is: the heroine and Mikage are built on
// the same reading.) Anything at or under 0.001 is "off" to the solver.
const FREE=1e-6;
const WATER={
 hip:[0,-.065,0],hipR:[4,-14,1],spine:[1,5,0],chest:[1,9,0],neck:[-2,3,0],head:[-3,4,0],
 rh:[-.15,-.10,.25],rb:[.08,.12,.99],rp:[-.7,-.5,-.3],lh:[.19,-.16,.03],lp:[.7,-.6,-.2],lhr:[12,0,-16],
 lf:[.07,.115,.19],lfr:[0,3,0],lk:[.05,0,1],rf:[-.09,.115,-.17],rfr:[6,-16,0],rk:[-.18,0,1],
};
const SCARLET={
 hip:[0,-.085,0],hipR:[6,-23,0],spine:[2,7,0],chest:[2,12,0],neck:[-3,5,0],head:[-3,7,0],
 rh:[-.11,-.04,.24],rb:[-.18,.88,.44],rp:[-.7,-.4,-.3],lg:1,lh:[.14,-.12,.2],lp:[.7,-.5,-.1],
 lf:[.08,.115,.22],lfr:[0,5,0],lk:[.1,0,1],rf:[-.13,.115,-.23],rfr:[8,-29,0],rk:[-.3,0,1],
};
const POWER={
 hip:[0,-.115,0],hipR:[8,-25,0],spine:[3,7,0],chest:[4,12,0],neck:[-4,4,0],head:[-5,6,0],
 rh:[-.13,-.21,.19],rb:[.40,-.33,.85],rp:[-.6,-.6,-.2],lg:1,lh:[.16,-.24,.16],lp:[.7,-.5,-.1],
 lf:[.10,.115,.24],lfr:[0,6,0],lk:[.15,0,1],rf:[-.15,.115,-.26],rfr:[10,-25,0],rk:[-.35,0,1],
};


// Where a sword is let down, it is held in one hand and she stands straight. (With two hands on a hilt that is low before her,
// her shoulders have to follow it down: every lowered sword came with a stoop.) Nagi's waiting stance is such a moment — the
// greatsword hangs in her right hand, its point just off the floor before her, her left arm free: POWER_REST, laid over the
// POWER base by the clips she waits in. Her wind-ups and strokes keep the base (two hands, her weight forward).
const POWER_REST={
 hip:[0,-.07,0],hipR:[2,-25,0],spine:[0,7,0],chest:[-1,12,0],neck:[-1,4,0],head:[-2,6,0],
 rh:[-.20,-.26,.09],rb:[.12,-.66,.74],lg:FREE,lh:[.21,-.25,.05],
};
const ASTRAL={
 root:[0,.10,0],hip:[0,-.025,0],hipR:[1,-12,0],spine:[-1,4,0],chest:[-2,7,0],neck:[0,2,0],head:[-2,3,0],
 rh:[-.20,-.14,.12],rb:[-.52,-.64,.56],rp:[-.7,-.4,-.2],lh:[.24,.01,.14],lp:[.7,-.3,-.1],lhr:[0,0,-50],
 // (afloat, her legs hang nearly straight under her: drawn up as they were, the lead knee came out through the front of her skirt)
 lf:[.065,.14,.07],lfr:[2,4,0],lk:[.07,0,1],rf:[-.075,.135,-.07],rfr:[7,-8,0],rk:[-.07,0,1],
};

// a held loop: the same full pose breathing between two keys
const guardLoop=(dur,base,pose,breathe)=>({dur,loop:true,base,keys:[{t:0,...pose},{t:dur/2,...pose,...breathe}]});

const defs={
 waterReady:{dur:2.8,loop:true,base:WATER,keys:[{t:0},{t:1.4,hip:[0,-.07,0],rh:[-.15,-.105,.25],head:[-2,6,0]}]},
 waterWind:{dur:1.5,loop:true,base:WATER,keys:[{t:0,rh:[-.16,-.03,.12],rb:[.04,.19,.98],chest:[2,-7,-1]},{t:.75,rh:[-.165,-.04,.10],chest:[2,-9,-1]}]},
 waterSide:{dur:.7,base:WATER,keys:[{t:0,hipR:[3,-18,-3],rh:[-.21,-.12,.14],rb:[-.36,.05,.93]},{t:.32,hip:[-.035,-.11,.02],hipR:[5,-25,-5],lf:[.14,.13,.14],rf:[-.12,.115,-.20]},{t:.7}]},
 waterSheath:{dur:1.2,loop:true,base:WATER,keys:[{t:0,hip:[0,-.15,0],hipR:[9,-35,0],chest:[5,-14,0],rh:[-.04,-.16,.06],rb:[.76,-.10,-.64],lh:[.20,-.19,.04],lf:[.08,.115,.23],rf:[-.12,.115,-.25]},{t:.6,hip:[0,-.16,0],rh:[-.045,-.165,.06],head:[-6,16,0]}]},
 waterThrust:{dur:.40,base:WATER,keys:[
  {t:0,rh:[-.16,-.03,.12],rb:[.04,.19,.98],chest:[2,-7,-1]},
  {t:.045,ease:'out',hip:[0,-.105,-.015],chest:[3,-20,0],rh:[-.17,.02,.04],rb:[.04,.03,1]},
  {t:.11,ease:'lin',hip:[0,-.16,.15],hipR:[14,7,0],chest:[11,14,0],head:[-11,-12,0],rh:[-.08,.025,.54],rb:[.02,.46,.89],lh:[.24,-.17,-.09],lf:[.07,.115,.43],rf:[-.10,.16,-.36],rfr:[38,-12,0]},
  {t:.18,ease:'out',hip:[0,-.17,.16],chest:[12,17,0],rh:[-.07,.02,.55],rb:[.02,.48,.88],lf:[.07,.115,.43],rf:[-.10,.16,-.36]},
  {t:.40,ease:'io'},
 ]},
 waterCut:{dur:.38,base:WATER,keys:[
  {t:0,rh:[-.27,-.04,.14],rb:[-.70,.14,.70],chest:[2,-18,0]},
  {t:.055,ease:'out',hipR:[5,-30,0],rh:[-.29,.02,.10],rb:[-.86,.1,.50]},
  {t:.11,ease:'lin',hip:[0,-.13,.10],hipR:[7,18,0],chest:[3,32,-3],head:[-5,-24,0],rh:[.19,-.025,.40],rb:[.89,-.08,.45],lh:[.20,-.18,-.06],lf:[.08,.115,.32],rf:[-.11,.13,-.25]},
  {t:.18,ease:'out',hipR:[7,24,0],chest:[3,38,-3],rh:[.24,-.08,.32],rb:[.96,-.13,.22]},
  {t:.38,ease:'io'},
 ]},
 waterReturn:{dur:.38,base:WATER,keys:[
  {t:0,rh:[.24,-.08,.32],rb:[.96,-.13,.22],hipR:[7,24,0],chest:[3,38,-3]},
  {t:.055,ease:'out',rh:[.24,.02,.31],rb:[.91,.14,.39]},
  {t:.11,ease:'lin',hip:[0,-.12,.08],hipR:[5,-29,0],chest:[2,-34,3],head:[-4,28,0],rh:[-.31,.02,.33],rb:[-.94,.08,.33],lh:[.23,-.18,.07],lf:[.08,.115,.28],rf:[-.10,.12,-.21]},
  {t:.18,ease:'out',chest:[2,-39,3],rh:[-.36,-.04,.22],rb:[-.98,-.04,.15]},
  {t:.38,ease:'io'},
 ]},
 waterIai:{dur:.52,base:WATER,keys:[
  {t:0,hip:[0,-.16,0],hipR:[9,-35,0],chest:[5,-14,0],rh:[-.04,-.16,.06],rb:[.76,-.10,-.64],lh:[.20,-.19,.04]},
  {t:.065,ease:'out',hip:[0,-.19,-.025],chest:[7,-25,0],rh:[-.08,-.14,.03]},
  {t:.13,ease:'lin',hip:[0,-.19,.17],hipR:[9,22,0],chest:[6,36,-4],head:[-6,-29,0],rh:[-.34,-.015,.38],rb:[-.90,.02,.44],lh:[.19,-.20,.02],lf:[.07,.115,.44],rf:[-.10,.16,-.39],rfr:[40,-16,0]},
  {t:.25,ease:'out',hip:[0,-.18,.15],chest:[5,41,-3],rh:[-.38,-.05,.29],rb:[-.98,-.05,.17],lf:[.07,.115,.44],rf:[-.10,.15,-.37]},
  {t:.52,ease:'io'},
 ]},
 scarletReady:{dur:2.6,loop:true,base:SCARLET,keys:[{t:0},{t:1.3,hip:[0,-.09,0],chest:[2,13,0],rh:[-.11,-.045,.24]}]},
 // (Tsubaki off the floor, sowing it: drawn up to her full length, the sword high behind her shoulder, her free hand open
 // toward the ground, her eyes on it)
 scarletSoar:{dur:1.8,loop:true,base:SCARLET,keys:[
  {t:0,hip:[0,-.02,0],hipR:[-5,-14,0],spine:[-4,5,0],chest:[-7,8,0],neck:[4,3,0],head:[9,6,0],rh:[-.27,.36,-.02],rb:[-.30,.84,-.45],lg:FREE,lh:[.30,-.10,.26],lf:[.09,.33,.14],lfr:[24,3,0],rf:[-.10,.17,-.13],rfr:[38,-12,0]},
  {t:.9,hip:[0,-.01,0],hipR:[-5,-14,0],spine:[-5,5,0],chest:[-8,8,0],neck:[4,3,0],head:[9,6,0],rh:[-.27,.37,-.02],rb:[-.30,.84,-.45],lg:FREE,lh:[.31,-.08,.28],lf:[.09,.31,.15],lfr:[24,3,0],rf:[-.10,.18,-.14],rfr:[38,-12,0]},
 ]},
 scarletWind:{dur:1.6,loop:true,base:SCARLET,keys:[{t:0,rh:[-.13,.25,.07],rb:[-.38,.63,-.68],chest:[-1,-17,0],hipR:[6,-32,0]},{t:.8,rh:[-.13,.26,.06],chest:[-2,-19,0]}]},
 scarletCut:{dur:.50,base:SCARLET,keys:[
  {t:0,rh:[-.13,.25,.07],rb:[-.38,.63,-.68],chest:[-1,-17,0],hipR:[6,-32,0]},
  {t:.08,ease:'out',hip:[0,-.12,-.025],rh:[-.15,.29,-.01],rb:[-.45,.55,-.70]},
  {t:.15,ease:'lin',hip:[0,-.18,.13],hipR:[14,16,0],chest:[15,28,-3],head:[-12,-21,0],rh:[.10,-.13,.40],rb:[.66,-.38,.65],lf:[.08,.115,.43],rf:[-.14,.15,-.36],rfr:[33,-24,0]},
  {t:.24,ease:'out',hipR:[15,22,0],chest:[16,34,-3],rh:[.19,-.20,.30],rb:[.84,-.43,.33]},
  {t:.50,ease:'io'},
 ]},
 scarletReturn:{dur:.48,base:SCARLET,keys:[
  {t:0,rh:[.19,-.20,.30],rb:[.84,-.43,.33],hipR:[15,22,0],chest:[16,34,-3]},
  {t:.08,ease:'out',rh:[.23,-.08,.26],rb:[.94,.10,.33],chest:[7,38,0]},
  {t:.15,ease:'lin',hip:[0,-.15,.12],hipR:[9,-23,0],chest:[4,-32,4],head:[-5,23,0],rh:[-.30,.08,.37],rb:[-.85,.34,.40],lf:[.08,.115,.38],rf:[-.14,.13,-.28]},
  {t:.23,ease:'out',chest:[3,-38,4],rh:[-.34,.15,.24],rb:[-.88,.43,.20]},
  {t:.48,ease:'io'},
 ]},
 scarletThrust:{dur:.48,base:SCARLET,keys:[
  {t:0,chest:[3,-20,0],rh:[-.17,.10,.07],rb:[.09,.12,.99]},
  {t:.075,ease:'out',hip:[0,-.13,-.05],hipR:[10,-37,0],rh:[-.18,.08,.01],rb:[.04,.03,1]},
  {t:.15,ease:'lin',hip:[0,-.19,.18],hipR:[16,8,0],chest:[12,16,0],head:[-10,-12,0],rh:[-.05,.02,.49],rb:[.02,.51,.86],lf:[.08,.115,.47],rf:[-.14,.17,-.40],rfr:[40,-25,0]},
  {t:.25,ease:'out',rh:[-.04,.015,.51],hip:[0,-.20,.19]},
  {t:.48,ease:'io'},
 ]},
 scarletBreak:{dur:.60,base:SCARLET,keys:[
  {t:0,rh:[-.13,.25,.07],rb:[-.38,.63,-.68],chest:[-1,-17,0]},
  {t:.12,ease:'out',hip:[0,-.07,-.05],chest:[-15,-7,0],rh:[-.06,.47,-.03],rb:[0,.34,-.94],head:[7,7,0]},
  {t:.22,ease:'in',hip:[0,-.25,.16],hipR:[25,8,0],chest:[24,12,0],head:[-24,-7,0],rh:[.01,-.20,.42],rb:[.05,.55,.83],lf:[.08,.115,.44],rf:[-.14,.16,-.39],rfr:[42,-25,0]},
  {t:.34,ease:'out',hip:[0,-.26,.17],chest:[26,13,0],rh:[.02,-.24,.40],rb:[.05,.58,.81]},
  {t:.60,ease:'io'},
 ]},
 powerReady:{dur:2.5,loop:true,base:POWER,keys:[{t:0,...POWER_REST},{t:1.25,...POWER_REST,hip:[0,-.076,0],rh:[-.20,-.265,.09]}]},
 powerWind:{dur:1.4,loop:true,base:POWER,keys:[{t:0,hip:[0,-.13,-.02],hipR:[8,-31,0],chest:[-2,-17,0],rh:[-.14,.28,.01],rb:[-.35,.33,-.88]},{t:.7,chest:[-3,-20,0],rh:[-.14,.29,-.005]}]},
 powerCleave:{dur:.52,base:POWER,keys:[
  {t:0,chest:[-2,-17,0],rh:[-.14,.28,.01],rb:[-.35,.33,-.88]},
  {t:.075,ease:'out',hip:[0,-.16,-.04],hipR:[14,-40,0],chest:[3,-28,-5],rh:[-.25,.14,-.06],rb:[-.90,.18,-.38]},
  {t:.14,ease:'lin',hip:[0,-.23,.18],hipR:[18,32,0],chest:[18,42,-5],head:[-18,-30,0],rh:[.18,-.13,.41],rb:[.89,-.19,.41],lf:[.10,.115,.51],rf:[-.16,.16,-.43],rfr:[42,-28,0]},
  {t:.25,ease:'out',hip:[0,-.24,.18],chest:[18,48,-4],rh:[.27,-.22,.28],rb:[.96,-.27,.08]},
  {t:.52,ease:'io'},
 ]},
 powerBack:{dur:.50,base:POWER,keys:[
  {t:0,hip:[0,-.24,.18],chest:[18,48,-4],rh:[.27,-.22,.28],rb:[.96,-.27,.08]},
  {t:.075,ease:'out',chest:[8,40,0],rh:[.29,-.02,.22],rb:[.96,.19,.17]},
  {t:.14,ease:'lin',hip:[0,-.20,.12],hipR:[12,-31,0],chest:[6,-42,5],head:[-7,32,0],rh:[-.33,.03,.36],rb:[-.95,.14,.27],lf:[.10,.115,.40],rf:[-.17,.14,-.31]},
  {t:.24,ease:'out',chest:[5,-47,5],rh:[-.37,.08,.22],rb:[-.98,.18,.02]},
  {t:.50,ease:'io'},
 ]},
 powerOverhead:{dur:.64,base:POWER,keys:[
  {t:0,chest:[-2,-17,0],rh:[-.14,.28,.01],rb:[-.35,.33,-.88]},
  {t:.12,ease:'out',hip:[0,-.05,-.05],hipR:[-12,0,0],chest:[-22,0,0],head:[12,0,0],rh:[-.04,.48,-.04],rb:[0,.28,-.96]},
  {t:.20,ease:'in',hip:[0,-.31,.19],hipR:[30,9,0],chest:[28,15,0],head:[-29,-10,0],rh:[.02,-.23,.45],rb:[.04,.70,.71],lf:[.10,.115,.50],rf:[-.17,.18,-.45],rfr:[47,-25,0]},
  {t:.36,ease:'out',hip:[0,-.32,.20],chest:[29,16,0],rh:[.03,-.28,.41],rb:[.04,.73,.68]},
  {t:.64,ease:'io'},
 ]},
 powerSlam:{dur:.85,base:POWER,keys:[
  {t:0,hip:[0,-.24,.02],chest:[13,-9,0],rh:[-.14,.10,.05],rb:[-.15,.40,-.90]},
  {t:.10,ease:'out',hip:[0,-.30,0],hipR:[22,-8,0],chest:[13,-9,0],rh:[-.11,.05,.08]},
  {t:.19,ease:'out',root:[0,.85,0],hip:[0,-.03,-.06],hipR:[-18,0,0],chest:[-24,0,0],head:[14,0,0],rh:[-.04,.49,-.07],rb:[0,.20,-.98],lf:[.11,.53,.13],rf:[-.11,.46,-.27],lfr:[35,5,0],rfr:[55,-5,0]},
  {t:.28,ease:'in',root:[0,.55,0],hip:[0,-.06,0],chest:[-8,0,0],rh:[-.02,.45,.13],rb:[0,.80,-.60],lf:[.11,.42,.24],rf:[-.12,.35,-.29]},
  {t:.34,ease:'in',root:[0,0,0],hip:[0,-.36,.19],hipR:[33,6,0],chest:[30,10,0],head:[-30,-7,0],rh:[.025,-.26,.44],rb:[.03,.78,.62],lf:[.11,.115,.48],rf:[-.17,.21,-.43],rfr:[58,-24,0]},
  {t:.53,ease:'out',hip:[0,-.36,.19],hipR:[33,6,0],chest:[30,10,0],rh:[.03,-.28,.42],rb:[.03,.80,.60]},
  {t:.85,ease:'io'},
 ]},

 waterMirrorCall:{dur:1.13,base:WATER,keys:[
  {t:0,rh:[-.24,-.16,.10],rb:[-.43,-.69,.57],lh:[.20,-.09,.13],lhr:[0,0,-20]},
  {t:.32,ease:'out',hip:[0,-.025,0],chest:[-3,0,0],head:[-4,0,0],lh:[.36,.13,.16],lhr:[15,0,-75],rh:[-.26,-.08,.16],rb:[-.70,-.30,.64]},
  {t:.77,lh:[.34,.16,.22],lhr:[20,0,-83],rh:[-.25,-.08,.17],head:[-3,0,0]},
  {t:1.13,ease:'io'},
 ]},
 waterMirrorReady:{dur:1.3,loop:true,base:WATER,keys:[{t:0,rh:[-.21,.01,.14],rb:[-.4,.06,.91],lh:[.24,-.12,.04],chest:[1,-12,0]},{t:.65,rh:[-.22,.02,.13],chest:[1,-14,0]}]},
 scarletRallyDraw:{dur:.80,base:SCARLET,keys:[
  {t:0,rh:[-.18,-.02,.20],rb:[-.54,.42,.73],lh:[.20,.06,.27],lhr:[0,0,-25]},
  {t:.25,ease:'out',hip:[0,-.065,0],hipR:[3,-18,0],rh:[-.24,.11,.04],rb:[-.77,.41,-.47],lh:[.13,.12,.31],lhr:[0,10,-35],lf:[.065,.115,.17],rf:[-.085,.13,-.20]},
  {t:.63,rh:[-.25,.12,.04],lh:[.12,.13,.32],head:[-4,6,0]},
  {t:.8,ease:'io',rh:[-.23,.08,.08]},
 ]},
 scarletRallyServe:{dur:.49,base:SCARLET,keys:[
  {t:0,rh:[-.25,.12,.04],rb:[-.77,.41,-.47],lh:[.12,.13,.32]},
  {t:.13,ease:'lin',hip:[0,-.10,.09],hipR:[5,14,0],chest:[4,20,0],rh:[.12,.05,.42],rb:[.88,.15,.45],lh:[.14,.06,.23],lf:[.065,.115,.30],rf:[-.085,.13,-.24]},
  {t:.24,ease:'out',rh:[.23,-.02,.32],rb:[.96,-.1,.24],chest:[4,28,0]},
  {t:.49,ease:'io'},
 ]},
 scarletRallyCatch:{dur:.52,base:SCARLET,keys:[
  {t:0,lh:[.18,.10,.30],lhr:[0,12,-40],rh:[-.16,.10,.21],rb:[-.28,.91,.31]},
  {t:.17,ease:'out',hip:[0,-.10,-.025],hipR:[4,-20,0],chest:[1,-9,0],lh:[.14,.14,.32],rh:[-.19,.15,.14],rb:[-.50,.77,.40]},
  {t:.32,ease:'in',chest:[3,8,0],lh:[.20,.10,.29],rh:[-.04,.07,.30],rb:[.62,.39,.68]},
  {t:.52,ease:'io'},
 ]},
 // Counter stances (duel_power.js stanceStart): each held long enough to read, each unlike any wind-up.
 // Tsubaki: an ox guard, point at the eyes. Nagi: the greatsword stood up as a wall. Astraea: point down, hands on the pommel.
 // (Every key repeats the whole pose: a channel a key leaves out falls back to the style's base, not to the key before.)
 scarletGuard:guardLoop(1.7,SCARLET,{hip:[0,-.13,0],hipR:[6,-32,0],chest:[-2,-10,0],head:[-4,12,0],rh:[-.21,.31,.10],rb:[.22,-.26,.94],lf:[.08,.115,.25],rf:[-.13,.115,-.26]},
  {hip:[0,-.137,0],chest:[-1,-11,0],rh:[-.21,.32,.10],head:[-4,13,0]}),
 powerGuard:guardLoop(1.8,POWER,{hip:[0,-.15,0],hipR:[5,-9,0],chest:[7,-5,0],head:[-7,4,0],rh:[-.035,-.03,.27],rb:[.02,.96,.26],lf:[.10,.115,.22],rf:[-.15,.115,-.24]},
  {hip:[0,-.156,0],chest:[8,-5,0],rh:[-.035,-.025,.27]}),
 astralVerdict:guardLoop(2.4,ASTRAL,{root:[0,.13,0],hipR:[0,-4,0],chest:[3,0,0],head:[5,0,0],rh:[-.03,-.13,.27],rb:[0,-.97,.22],lh:[.035,-.10,.27],lhr:[0,0,-20]},
  {root:[0,.17,0],chest:[2,0,0],head:[4,0,0],lh:[.035,-.095,.27]}),
 // ---- what she does when a string is over (duel_power.js finish): one second long, and played across the whole of the
 // recovery — whatever its length — so the guard comes down as the opening begins and is back as it ends. Pose to pose, not
 // splined, in four beats: the stroke's weight is let go, she breathes (duel_presence.js breathes over all of it), she
 // gathers herself, the guard is set. (Every key repeats what it needs: a channel left out falls back to the base.)
 // Tsubaki: the point swings down and out to her right, the left hand comes off; she draws herself up to her full height,
 // turns the blade over once in her hand, and brings it up through the front with a step that re-plants the lead foot.
 scarletRecover:{dur:1,spline:false,base:SCARLET,keys:[
  {t:0},
  {t:.15,ease:'out',hip:[-.015,-.085,-.04],hipR:[3,-29,-1],spine:[0,-1,0],chest:[0,-5,-1],head:[-2,9,0],rh:[-.29,-.25,.07],rb:[-.42,-.62,.66],lg:FREE,lh:[.21,-.26,.08],rf:[-.14,.115,-.27],rfr:[8,-30,0]},
  {t:.38,hip:[-.01,-.07,-.04],hipR:[2,-24,0],spine:[-1,3,0],chest:[-2,5,0],head:[-3,6,0],rh:[-.25,-.28,.07],rb:[-.26,-.72,.64],lg:FREE,lh:[.21,-.27,.07],rf:[-.14,.115,-.27]},
  {t:.62,hip:[.01,-.06,-.02],hipR:[4,-18,1],spine:[-1,7,0],chest:[-3,14,1],head:[-5,5,0],rh:[-.27,-.25,.08],rb:[-.40,-.73,-.55],lg:FREE,lh:[.19,-.24,.10],lf:[.08,.115,.20]},
  {t:.84,hip:[0,-.08,.01],hipR:[6,-22,0],chest:[1,12,0],rh:[-.15,-.12,.22],rb:[-.24,.42,.87],lg:.6,lh:[.15,-.14,.18],lf:[.08,.15,.24]},
  {t:1},
 ]},
 // (her other one: the blade goes back over her right shoulder and she stands at her ease, free hand at her side)
 scarletRecoverB:{dur:1,spline:false,base:SCARLET,keys:[
  {t:0},
  {t:.16,ease:'out',hip:[-.01,-.085,-.03],hipR:[3,-27,0],spine:[0,0,0],chest:[0,-3,0],head:[-2,8,0],rh:[-.28,-.24,.08],rb:[-.38,-.64,.67],lg:FREE,lh:[.21,-.26,.09]},
  {t:.40,hip:[.01,-.065,-.03],hipR:[4,-16,1],spine:[-1,6,0],chest:[-3,12,1],head:[-5,4,0],rh:[-.21,.03,.05],rb:[-.44,.66,-.61],lg:FREE,lh:[.20,-.27,.08]},
  {t:.66,hip:[.02,-.07,-.03],hipR:[4,-14,1],spine:[-1,6,0],chest:[-2,10,0],head:[-5,3,0],rh:[-.21,.025,.05],rb:[-.48,.62,-.62],lg:FREE,lh:[.20,-.26,.09],lf:[.08,.115,.18]},
  {t:.86,hip:[0,-.085,0],chest:[1,12,0],rh:[-.14,-.02,.20],rb:[-.20,.80,.56],lg:.7,lf:[.08,.15,.24]},
  {t:1},
 ]},
 // Shizuru: the blade is flicked clear to her lower right (血振り) and her body turns with it; she comes up to her full
 // height with her feet together and the blade upright before her face — a fencer's salute; then steps out into the guard.
 waterRecover:{dur:1,spline:false,base:WATER,keys:[
  {t:0},
  {t:.13,ease:'out',hip:[-.03,-.07,-.02],hipR:[2,-26,2],spine:[0,-2,0],chest:[-1,-12,-2],head:[-2,14,0],rh:[-.42,-.20,.06],rb:[-.74,-.44,.50],lh:[.20,-.17,.04]},
  {t:.40,hip:[0,-.03,-.03],hipR:[2,-6,0],spine:[-1,2,0],chest:[-3,3,0],head:[-2,0,0],rh:[-.07,-.04,.24],rb:[0,.98,.12],lf:[.07,.115,.07],rf:[-.085,.115,-.06],rfr:[4,-10,0]},
  {t:.64,hip:[.012,-.035,-.03],hipR:[2,-6,0],spine:[-1,2,0],chest:[-3,5,0],head:[-2,0,0],rh:[-.07,-.035,.24],rb:[.02,.985,.10],lf:[.07,.115,.07],rf:[-.085,.115,-.06],rfr:[4,-10,0]},
  {t:.85,hip:[0,-.07,0],rh:[-.13,-.10,.26],rb:[.06,.40,.91],lf:[.07,.15,.21]},
  {t:1},
 ]},
 // (her other one: the lead foot draws back to the toe as her weight settles behind, and the point drifts across low
 // before her like something floating; then she steps out again)
 waterRecoverB:{dur:1,spline:false,base:WATER,keys:[
  {t:0},
  {t:.14,ease:'out',hip:[-.03,-.07,-.02],hipR:[2,-26,2],spine:[0,-2,0],chest:[-1,-12,-2],head:[-2,14,0],rh:[-.42,-.20,.06],rb:[-.74,-.44,.50],lh:[.20,-.17,.04]},
  {t:.40,hip:[-.02,-.05,-.06],hipR:[2,-16,1],spine:[0,3,0],chest:[-2,2,0],head:[-3,6,0],rh:[-.28,-.24,.16],rb:[-.34,-.44,.83],lf:[.06,.14,.05],lfr:[14,3,0],rf:[-.09,.115,-.17]},
  {t:.66,hip:[.025,-.055,-.04],hipR:[3,-8,-1],spine:[0,7,0],chest:[-1,15,1],head:[-3,-2,0],rh:[-.10,-.24,.24],rb:[.30,-.40,.87],lf:[.06,.13,.07],lfr:[10,3,0]},
  {t:.86,hip:[0,-.07,0],rh:[-.15,-.14,.25],rb:[.08,-.14,.98],lf:[.07,.14,.21]},
  {t:1},
 ]},
 // Nagi: the sword's weight carries the point down; she does not fight it — she sets it on the floor before her and stands
 // tall over it, both hands on the hilt, as on a throne; then hauls it back up into the low guard.
 powerRecover:{dur:1,spline:false,base:POWER,keys:[
  {t:0},
  {t:.16,ease:'out',hip:[0,-.18,0],hipR:[10,-24,0],spine:[8,5,0],chest:[14,7,0],head:[3,5,0],rh:[-.09,-.26,.24],rb:[.32,-.13,.94]},
  {t:.40,hip:[0,-.085,-.02],hipR:[5,-12,0],spine:[0,4,0],chest:[-1,6,0],head:[-6,2,0],rh:[-.02,-.20,.25],rb:[.05,-.76,.65],lf:[.10,.115,.20],rf:[-.14,.115,-.20],rfr:[8,-18,0]},
  {t:.68,hip:[.01,-.08,-.02],hipR:[5,-10,1],spine:[-1,4,0],chest:[-3,5,0],head:[-7,1,0],rh:[-.02,-.19,.25],rb:[.03,-.83,.56],lf:[.10,.115,.20],rf:[-.14,.115,-.20],rfr:[8,-18,0]},
  {t:.87,hip:[0,-.13,0],hipR:[9,-26,0],spine:[5,7,0],chest:[7,12,0],rh:[-.12,-.24,.20],rb:[.39,-.42,.82]},
  {t:1},
 ]},
 // (her other one: she swings the greatsword up onto her right shoulder and stands with it there, one hand free)
 powerRecoverB:{dur:1,spline:false,base:POWER,keys:[
  {t:0},
  {t:.16,ease:'out',hip:[0,-.17,0],hipR:[10,-24,0],spine:[7,5,0],chest:[12,7,0],head:[3,5,0],rh:[-.10,-.25,.24],rb:[.32,-.19,.93]},
  {t:.42,hip:[0,-.08,-.02],hipR:[5,-14,0],spine:[-1,5,0],chest:[-3,8,0],head:[-6,3,0],rh:[-.22,.03,.06],rb:[-.44,.68,-.59],lg:FREE,lh:[.22,-.30,.08],rf:[-.14,.115,-.21],rfr:[8,-18,0]},
  {t:.68,hip:[.012,-.085,-.02],hipR:[5,-12,1],spine:[-1,5,0],chest:[-3,7,0],head:[-6,2,0],rh:[-.22,.025,.06],rb:[-.48,.64,-.60],lg:FREE,lh:[.22,-.29,.09],rf:[-.14,.115,-.21],rfr:[8,-18,0]},
  {t:.87,hip:[0,-.13,0],hipR:[9,-26,0],spine:[5,7,0],chest:[7,12,0],rh:[-.13,-.16,.18],rb:[.20,.20,.96]},
  {t:1},
 ]},
 // Astraea: she rises a hand's breadth and drifts back; the blade hangs behind her and her free hand opens as she looks
 // down from there; and she sinks back to her level.
 astralRecover:{dur:1,spline:false,base:ASTRAL,keys:[
  {t:0},
  {t:.18,ease:'out',root:[0,.19,0],hip:[0,-.02,-.04],hipR:[0,-18,0],spine:[-3,2,0],chest:[-6,-2,0],head:[6,8,0],rh:[-.30,-.18,0],rb:[-.40,-.80,-.20],lh:[.33,-.02,.08]},
  {t:.46,root:[0,.22,0],hip:[.01,-.02,-.03],hipR:[1,-10,0],spine:[-2,4,0],chest:[-5,6,0],head:[6,3,0],rh:[-.28,-.22,.03],rb:[-.20,-.97,.10],lh:[.31,-.06,.10]},
  {t:.72,root:[0,.16,0],hip:[0,-.025,-.01],chest:[-3,9,0],head:[2,2,0],rh:[-.24,-.18,.07],rb:[-.42,-.82,.38],lh:[.28,-.01,.13]},
  {t:.90,root:[0,.10,0],rh:[-.21,-.15,.11],rb:[-.51,-.66,.55],lh:[.25,0,.14]},
  {t:1},
 ]},
 // (her other one: both arms open wide, the blade held out level to her side — and are folded again)
 astralRecoverB:{dur:1,spline:false,base:ASTRAL,keys:[
  {t:0},
  {t:.18,ease:'out',root:[0,.17,0],hip:[0,-.02,-.04],spine:[-3,1,0],chest:[-6,0,0],head:[5,4,0],rh:[-.36,-.10,.02],rb:[-.80,-.50,.33],lh:[.34,-.04,.06]},
  {t:.45,root:[0,.21,0],hipR:[0,-4,0],spine:[-3,1,0],chest:[-7,0,0],head:[7,0,0],rh:[-.42,0,.02],rb:[-.97,.10,.22],lh:[.40,.02,.04],lhr:[0,0,-20]},
  {t:.70,root:[0,.16,0],hipR:[0,-6,0],chest:[-5,3,0],head:[5,1,0],rh:[-.40,-.02,.04],rb:[-.95,0,.30],lh:[.38,0,.06],lhr:[0,0,-25]},
  {t:.90,root:[0,.10,0],rh:[-.22,-.14,.11],rb:[-.52,-.62,.58],lh:[.25,.01,.14]},
  {t:1},
 ]},
 // ---- her last cut turned (the opening the player earned): the blade is thrown wide and her weight goes back, she catches
 // herself on a back step and stands straight, the sword let down at her side in one hand; only at the end of the opening
 // is the guard whole again. Her own stance, not the heroine's flinch. (She used to catch herself low, bent over the blade.)
 scarletReel:{dur:1,spline:false,base:SCARLET,keys:[
  {t:0},
  {t:.07,ease:'out',hip:[0,-.12,-.13],hipR:[-2,-34,0],spine:[-8,-5,0],chest:[-13,-18,7],head:[12,12,0],rh:[-.42,.06,.04],rb:[-.80,.42,.42],lg:FREE,lh:[.32,-.06,.10],lf:[.08,.15,.12],rf:[-.15,.115,-.36]},
  {t:.30,hip:[-.01,-.10,-.08],hipR:[2,-27,0],spine:[-1,1,0],chest:[-2,0,2],head:[-3,7,0],rh:[-.29,-.27,.07],rb:[-.46,-.60,.65],lg:FREE,lh:[.23,-.27,.08],lf:[.08,.115,.14],rf:[-.15,.115,-.34]},
  {t:.60,hip:[0,-.09,-.05],hipR:[3,-24,0],spine:[0,4,0],chest:[0,7,0],head:[-3,6,0],rh:[-.25,-.28,.08],rb:[-.26,-.70,.66],lg:FREE,lh:[.20,-.25,.09],rf:[-.14,.115,-.30]},
  {t:.86,hip:[0,-.09,-.01],chest:[2,11,0],rh:[-.14,-.10,.22],rb:[-.20,.50,.84],lg:.6,lf:[.08,.14,.22]},
  {t:1},
 ]},
 waterReel:{dur:1,spline:false,base:WATER,keys:[
  {t:0},
  {t:.07,ease:'out',hip:[0,-.10,-.13],hipR:[-3,-28,0],spine:[-8,-4,0],chest:[-13,-16,6],head:[12,10,0],rh:[-.44,.04,.08],rb:[-.74,.36,.57],lh:[.30,-.06,.08],lf:[.07,.15,.08],rf:[-.10,.115,-.30]},
  {t:.30,hip:[-.02,-.08,-.08],hipR:[2,-19,0],spine:[-1,2,0],chest:[-2,2,1],head:[-3,6,0],rh:[-.30,-.26,.10],rb:[-.40,-.55,.73],lh:[.23,-.23,.05],lf:[.07,.115,.10],rf:[-.10,.115,-.28]},
  {t:.60,hip:[0,-.07,-.05],hipR:[3,-15,1],spine:[0,5,0],chest:[0,8,0],rh:[-.22,-.24,.16],rb:[-.04,-.60,.80],lf:[.07,.115,.12],rf:[-.10,.115,-.22]},
  {t:.86,hip:[0,-.07,-.01],rh:[-.16,-.13,.24],rb:[.06,-.10,.99],lf:[.07,.14,.20]},
  {t:1},
 ]},
 // (Nagi goes down onto the sword: its point finds the floor and she hangs on the hilt until she can stand again)
 powerReel:{dur:1,spline:false,base:POWER,keys:[
  {t:0},
  {t:.07,ease:'out',hip:[0,-.14,-.14],hipR:[2,-32,0],spine:[-7,-4,0],chest:[-11,-14,6],head:[10,8,0],rh:[-.36,-.02,.10],rb:[-.56,.30,.77],lg:FREE,lh:[.32,-.12,.10],lf:[.10,.15,.14],rf:[-.16,.115,-.38]},
  {t:.30,hip:[0,-.20,-.05],hipR:[12,-22,0],spine:[9,4,0],chest:[13,4,2],head:[6,6,0],rh:[-.03,.06,.30],rb:[.07,-.38,.92],lf:[.10,.115,.18],rf:[-.15,.115,-.34]},
  {t:.60,hip:[0,-.16,-.03],hipR:[10,-22,0],spine:[6,5,0],chest:[9,7,0],head:[-4,6,0],rh:[-.03,.03,.28],rb:[.07,-.62,.78],rf:[-.15,.115,-.32]},
  {t:.86,hip:[0,-.13,0],rh:[-.12,-.24,.20],rb:[.38,-.46,.80]},
  {t:1},
 ]},
 // (Nagi turned on her last cut: she is rocked, not felled — the blade is knocked wide, her weight goes to the back foot,
 // and she is in her stance again: upright, the sword let down in one hand. Played in half a second: duel_power.js actReel. powerReel, where she went down onto
 // the sword and hung on its hilt, is kept for reference and no longer played.)
 powerJolt:{dur:1,spline:false,base:POWER,keys:[
  {t:0},
  {t:.16,ease:'out',hip:[0,-.14,-.12],hipR:[4,-31,0],spine:[-6,-3,0],chest:[-9,-12,5],head:[8,8,0],rh:[-.34,-.06,.12],rb:[-.40,.10,.86],lg:FREE,lh:[.30,-.14,.10],lf:[.10,.15,.15],rf:[-.16,.115,-.36]},
  {t:.52,...POWER_REST,hip:[0,-.08,-.04],hipR:[2,-27,0],chest:[-2,10,1],rh:[-.24,-.24,.08],rb:[-.10,-.52,.85],lh:[.24,-.22,.06],lf:[.10,.115,.20],rf:[-.15,.115,-.30]},
  {t:.82,...POWER_REST,hip:[0,-.072,0]},
  {t:1,...POWER_REST},
 ]},
 astralReel:{dur:1,spline:false,base:ASTRAL,keys:[
  {t:0},
  {t:.07,ease:'out',root:[0,.08,0],hip:[0,-.05,-.11],spine:[-7,-2,0],chest:[-12,-11,5],head:[10,6,0],rh:[-.40,.0,.0],rb:[-.80,.22,.56],lh:[.36,.08,.04],lf:[.065,.16,.16],rf:[-.075,.15,0]},
  {t:.30,root:[0,.015,0],hip:[0,-.04,-.05],spine:[-1,2,0],chest:[-2,3,0],head:[-2,4,0],rh:[-.27,-.25,.06],rb:[-.57,-.66,.49],lh:[.27,-.12,.10],lf:[.065,.14,.10],rf:[-.075,.135,-.10]},
  {t:.62,root:[0,.05,0],hip:[0,-.04,-.02],chest:[-2,6,0],rh:[-.23,-.19,.11],rb:[-.46,-.74,.49],lh:[.25,-.04,.13]},
  {t:.88,root:[0,.10,0]},
  {t:1},
 ]},
 astralReady:{dur:2.8,loop:true,base:ASTRAL,keys:[{t:0},{t:1.4,root:[0,.13,0],lh:[.24,.02,.15],head:[-1,4,0]}]},
 astralWind:{dur:1.4,loop:true,base:ASTRAL,keys:[{t:0,rh:[-.22,.16,.06],rb:[-.60,.42,-.68],chest:[-3,-10,0]},{t:.7,rh:[-.23,.18,.05],head:[-3,7,0]}]},
 astralCut:{dur:.47,base:ASTRAL,keys:[
  {t:0,rh:[-.22,.16,.06],rb:[-.60,.42,-.68],chest:[-3,-10,0]},
  {t:.14,ease:'lin',root:[0,.10,0],hip:[0,-.07,.08],hipR:[4,12,0],chest:[5,24,-2],rh:[.18,-.04,.38],rb:[.92,-.11,.36],lh:[.23,.03,.13],lf:[.065,.20,.29],rf:[-.075,.20,-.25]},
  {t:.24,ease:'out',chest:[4,29,-2],rh:[.25,-.12,.27],rb:[.97,-.20,.14]},
  {t:.47,ease:'io'},
 ]},
 astralReturn:{dur:.45,base:ASTRAL,keys:[
  {t:0,chest:[4,29,-2],rh:[.25,-.12,.27],rb:[.97,-.20,.14]},
  {t:.14,ease:'lin',hip:[0,-.07,.06],hipR:[3,-18,0],chest:[2,-25,3],rh:[-.28,.05,.34],rb:[-.91,.24,.33],lf:[.065,.20,.24],rf:[-.075,.20,-.19]},
  {t:.24,ease:'out',chest:[2,-31,3],rh:[-.34,.10,.23],rb:[-.97,.23,.09]},
  {t:.45,ease:'io'},
 ]},
 astralThrust:{dur:.53,base:ASTRAL,keys:[
  {t:0,rh:[-.18,.12,.05],rb:[.05,.12,.99],chest:[1,-16,0]},
  {t:.14,ease:'lin',root:[0,.10,0],hip:[0,-.10,.13],hipR:[10,5,0],chest:[8,13,0],rh:[-.05,.04,.51],rb:[.02,.49,.87],head:[-8,-10,0],lf:[.065,.20,.38],rf:[-.075,.23,-.32]},
  {t:.27,ease:'out',rh:[-.04,.03,.53],hip:[0,-.11,.14]},
  {t:.53,ease:'io'},
 ]},
 astralWings:{dur:.98,base:ASTRAL,keys:[
  {t:0,root:[0,.12,0],rh:[-.30,.02,.09],rb:[-.72,-.61,.33],lh:[.30,.02,.09],lhr:[0,0,-45]},
  {t:.28,ease:'out',root:[0,.34,0],chest:[-8,0,0],head:[4,0,0],rh:[-.46,.16,.02],rb:[-.90,-.37,.12],lh:[.46,.16,.02],lhr:[0,0,-82],lf:[.065,.44,.10],rf:[-.075,.43,-.10]},
  {t:.61,root:[0,.34,0],chest:[-7,0,0],rh:[-.43,.20,.06],rb:[-.84,-.48,.25],lh:[.43,.20,.06],lf:[.065,.44,.10],rf:[-.075,.43,-.10]},
  {t:.78,ease:'in',root:[0,.29,0],chest:[5,0,0],head:[-6,0,0],rh:[-.17,.10,.28],rb:[-.72,-.34,.60],lh:[.17,.10,.28],lf:[.065,.39,.10],rf:[-.075,.38,-.10]},
  {t:.94,ease:'out',root:[0,.32,0],chest:[-6,0,0],head:[0,0,0],rh:[-.46,.04,.13],rb:[-.88,-.45,.12],lh:[.46,.04,.13],lf:[.065,.42,.10],rf:[-.075,.41,-.10]},
  {t:.98},
 ]},
 astralTimeHold:{dur:2.3,loop:true,base:ASTRAL,keys:[
  {t:0,lh:[.24,.23,.22],lhr:[0,0,-85],rh:[-.25,-.06,.12],rb:[-.64,-.59,.49],head:[-3,0,0]},
  {t:1.15,root:[0,.18,0],lh:[.26,.27,.23],lhr:[0,0,-90],chest:[-5,0,0],head:[-2,0,0],lf:[.065,.28,.10],rf:[-.075,.27,-.10]},
 ]},
 astralRelease:{dur:.68,base:ASTRAL,keys:[
  {t:0,lh:[.26,.27,.23],lhr:[0,0,-90],rh:[-.25,-.06,.12],rb:[-.64,-.59,.49]},
  {t:.26,ease:'in',root:[0,.18,0],chest:[5,-8,0],lh:[.17,.05,.38],lhr:[0,0,-20],rh:[-.28,-.02,.17],lf:[.065,.28,.10],rf:[-.075,.27,-.10]},
  {t:.44,ease:'out',lh:[.14,-.04,.39],head:[-6,7,0]},
  {t:.68,ease:'io'},
 ]},
 astralWorldPart:{dur:.86,base:ASTRAL,keys:[
  {t:0,lh:[.14,.14,.30],rh:[-.14,.14,.30],rb:[-.39,.82,.41],chest:[-5,0,0]},
  {t:.30,ease:'out',root:[0,.25,0],lh:[.40,.17,.22],rh:[-.40,.17,.22],rb:[-.90,-.25,.35],chest:[-8,0,0],head:[2,0,0],lf:[.065,.35,.10],rf:[-.075,.34,-.10]},
  {t:.51,ease:'out',lh:[.44,.13,.18],rh:[-.44,.13,.18],rb:[-.92,-.28,.27]},
  {t:.86,ease:'io'},
 ]},
};

export function duelClips(){
 const clips={};
 // Turn the knees and toes along the forward/backward fencing line. The old
 // wide lateral poles made even a narrow foot placement read as bow-legged.
 const align=p=>{
  const out={...p};
  for(const key of ['lf','rf'])if(p[key])out[key]=[Math.sign(p[key][0])*Math.min(Math.abs(p[key][0]),.095),p[key][1],p[key][2]];
  for(const key of ['lk','rk'])if(p[key])out[key]=[Math.sign(p[key][0])*Math.min(Math.abs(p[key][0]),.085),p[key][1],p[key][2]];
  for(const key of ['lfr','rfr'])if(p[key])out[key]=[p[key][0],Math.max(-12,Math.min(12,p[key][1])),p[key][2]];
  return out;
 };
 for(const [name,def]of Object.entries(defs))clips[name]=compileClip({...def,name,base:align(def.base),keys:def.keys.map(align)});
 return clips;
}
