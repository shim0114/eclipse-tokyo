// Dedicated adult duel poses. These are added only to the new opponents;
// Mikage keeps the exact original clip dictionary. Windups stay readable and
// the actual cut is a short snap between a planted preparation and follow-through.
import { astralSteps } from './astral_steps.js';
import { compileClip } from './anim.js';
import { choreograph, refineStrike } from './duel_strikes.js';

// The left hand off the hilt. It cannot be written lg:0: makePose (anim.js) reads a channel whose value is falsy as "not
// given" and takes the stance's own value instead — two hands, on SCARLET and POWER. Every key here that meant "the left
// hand lets go" therefore kept it on the hilt: in Nagi's one-handed waiting stance her left arm reached across through her
// own body to a hilt on her right, and could not be seen. (anim.js is left as it is: the heroine and Mikage are built on
// the same reading.) Anything at or under 0.001 is "off" to the solver.
const FREE=1e-6;
const WATER={
 hip:[0,-.065,0],hipR:[4,-14,1],spine:[1,5,0],chest:[1,9,0],neck:[-2,3,0],head:[-3,4,0],
 rh:[-.15,-.10,.25],rb:[.08,.12,.99],rp:[-.7,-.5,-.3],lh:[.242,-.124,.108],lp:[.79,-.53,-.42],lhr:[0,-16,11],
 lf:[.07,.115,.19],lfr:[0,3,0],lk:[.05,0,1],rf:[-.09,.115,-.17],rfr:[0,-16,0],rk:[-.18,0,1],
};
// The loose guard after releasing the armour. Stand over the back leg,
// with the point up outside the face and the free hand resting on the belt.
// Only the upper body breathes. Gathering to thrust is a separate pose.
const SALUTE={
 ...WATER,
 hip:[-.022,-.014,-.011],hipR:[-2,-21,3],spine:[0,5,-4],chest:[0,3,-2],neck:[1,6,1],head:[-2,7,2],
 rh:[-.253,.066,.233],rb:[-.066,.996,.072],rp:[-.32,-.92,-.33],re:[-.35,-.14,.88],
 lh:[.175,-.12,.067],lp:[.885,-.15,-.47],lhr:[-16,-18,22],
 lf:[.061,.115,.122],lfr:[0,7,0],lk:[.12,0,1],rf:[-.081,.115,-.097],rfr:[0,-21,0],rk:[-.30,0,1],
};
const CURRENT={
 ...WATER,
 hip:[-.012,-.036,.009],hipR:[1,-29,-2],spine:[-2,7,2],chest:[-2,7,2],neck:[1,7,-1],head:[-3,8,0],
 rh:[-.188,.034,.36],rb:[.30,.25,.92],rp:[-.9,-.37,-.19],re:[-.53,-.82,-.27],
 lh:[.355,.016,-.136],lp:[.73,.11,-.66],lhr:[-6,0,21],
 lf:[.084,.115,.165],lfr:[0,4,0],rf:[-.085,.115,-.163],rfr:[0,-12,0],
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
 waterLightReady:{dur:3.6,loop:true,base:SALUTE,keys:[
  {t:0},{t:1.8,rh:[-.251,.071,.234],rb:[-.064,.997,.069],head:[-1.3,6.5,2]},
 ]},
 waterLightWind:{dur:.92,loop:true,base:CURRENT,keys:[
  {t:0,hip:[-.015,-.065,-.025],hipR:[2,-32,-3],rh:[-.197,.056,.212],rb:[.335,.256,.91],lh:[.326,.12,-.067]},
  {t:.46,hip:[-.008,-.084,-.04],hipR:[3,-34,-2],rh:[-.2,.073,.197],rb:[.36,.237,.91],lh:[.364,.135,-.08]},
 ]},
 waterWind:{dur:1.5,loop:true,base:WATER,keys:[{t:0,rh:[-.16,-.03,.12],rb:[.04,.19,.98],chest:[2,-7,-1]},{t:.75,rh:[-.165,-.04,.10],chest:[2,-9,-1]}]},
 waterSide:{dur:.7,base:WATER,keys:[{t:0,hipR:[3,-18,-3],rh:[-.21,-.12,.14],rb:[-.36,.05,.93]},{t:.32,hip:[-.035,-.11,.02],hipR:[5,-25,-5],lf:[.09,.115,.17],rf:[-.10,.115,-.19]},{t:.7}]},
 waterSheath:{dur:1.2,loop:true,base:WATER,keys:[{t:0,hip:[0,-.15,0],hipR:[9,-35,0],chest:[5,-14,0],rh:[-.04,-.16,.06],rb:[.76,-.10,-.64],lh:[.231,-.151,.122],lf:[.08,.115,.23],rf:[-.12,.115,-.25]},{t:.6,hip:[0,-.16,0],rh:[-.045,-.165,.06],head:[-6,16,0]}]},
 waterThrust:{dur:.40,base:WATER},
 waterCut:{dur:.38,base:WATER,wind:{rh:[-.27,-.04,.14],rb:[-.70,.14,.70]},end:{t:.18,rh:[.24,-.08,.32],rb:[.96,-.13,.22]}},
 waterReturn:{dur:.38,base:WATER,wind:{rh:[.24,-.08,.32],rb:[.96,-.13,.22]},end:{t:.18,rh:[-.36,-.04,.22],rb:[-.98,-.04,.15]}},
 waterIai:{dur:.52,base:WATER,wind:{rh:[-.04,-.16,.06],rb:[.76,-.10,-.64]},end:{t:.25,rh:[-.38,-.05,.29],rb:[-.98,-.05,.17]}},
 scarletReady:{dur:2.6,loop:true,base:SCARLET,keys:[{t:0},{t:1.3,hip:[0,-.09,0],chest:[2,13,0],rh:[-.11,-.045,.24]}]},
 // (Tsubaki off the floor, sowing it: drawn up to her full length, the sword high behind her shoulder, her free hand open
 // toward the ground, her eyes on it)
 scarletSoar:{dur:1.8,loop:true,base:SCARLET,keys:[
  {t:0,hip:[0,-.02,0],hipR:[-5,-14,0],spine:[-4,5,0],chest:[-7,8,0],neck:[4,3,0],head:[9,6,0],rh:[-.27,.36,-.02],rb:[-.30,.84,-.45],lg:FREE,lh:[.30,-.10,.26],lf:[.09,.33,.14],lfr:[24,3,0],rf:[-.10,.17,-.13],rfr:[38,-12,0]},
  {t:.9,hip:[0,-.01,0],hipR:[-5,-14,0],spine:[-5,5,0],chest:[-8,8,0],neck:[4,3,0],head:[9,6,0],rh:[-.27,.37,-.02],rb:[-.30,.84,-.45],lg:FREE,lh:[.31,-.08,.28],lf:[.09,.31,.15],lfr:[24,3,0],rf:[-.10,.18,-.14],rfr:[38,-12,0]},
 ]},
 scarletWind:{dur:1.6,loop:true,base:SCARLET,keys:[{t:0,rh:[-.13,.25,.07],rb:[-.38,.63,-.68],chest:[-1,-17,0],hipR:[6,-32,0]},{t:.8,rh:[-.13,.26,.06],chest:[-2,-19,0]}]},
 scarletCut:{dur:.50,base:SCARLET,wind:{rh:[-.13,.25,.07],rb:[-.38,.63,-.68]},end:{t:.24,rh:[.19,-.20,.30],rb:[.84,-.43,.33]}},
 scarletReturn:{dur:.48,base:SCARLET,wind:{rh:[.19,-.20,.30],rb:[.84,-.43,.33]},end:{t:.23,rh:[-.34,.15,.24],rb:[-.88,.43,.20]}},
 scarletThrust:{dur:.48,base:SCARLET,wind:{rh:[-.17,.10,.07],rb:[.09,.12,.99]},end:{t:.25,rh:[-.04,.015,.51],rb:[.02,.51,.86]}},
 scarletBreak:{dur:.60,base:SCARLET,wind:{rh:[-.13,.25,.07],rb:[-.38,.63,-.68]},end:{t:.34,rh:[.02,-.24,.40],rb:[.05,.58,.81]}},
 powerReady:{dur:2.5,loop:true,base:POWER,keys:[{t:0,...POWER_REST},{t:1.25,...POWER_REST,hip:[0,-.076,0],rh:[-.20,-.265,.09]}]},
 powerWind:{dur:1.4,loop:true,base:POWER,keys:[{t:0,hip:[0,-.13,-.02],hipR:[8,-31,0],chest:[-2,-17,0],rh:[-.14,.28,.01],rb:[-.35,.33,-.88]},{t:.7,chest:[-3,-20,0],rh:[-.14,.29,-.005]}]},
 powerCleave:{dur:.52,base:POWER,wind:{rh:[-.14,.28,.01],rb:[-.35,.33,-.88]},end:{t:.25,rh:[.27,-.22,.28],rb:[.96,-.27,.08]}},
 powerBack:{dur:.50,base:POWER,wind:{rh:[.27,-.22,.28],rb:[.96,-.27,.08]},end:{t:.24,rh:[-.37,.08,.22],rb:[-.98,.18,.02]}},
 powerOverhead:{dur:.64,base:POWER,wind:{rh:[-.14,.28,.01],rb:[-.35,.33,-.88]},end:{t:.36,rh:[.03,-.28,.41],rb:[.04,.73,.68]}},
 powerSlam:{dur:.85,base:POWER,keys:[
  {t:0,hip:[-.02,-.20,-.05],hipR:[13,-17,0],chest:[8,-9,3],head:[-12,14,0],rh:[-.16,.17,.11],rb:[-.34,.44,-.83]},
  {t:.057,hip:[-.026,-.263,-.06],hipR:[17,-16,0],chest:[9,-6,3],head:[-14,13,0],rh:[-.15,.21,.106],rb:[-.29,.401,-.87]},
  {t:.119,root:[0,.32,0],hip:[0,-.079,-.058],hipR:[-5,-7,0],chest:[-11,-4,1],head:[12,8,0],rh:[-.096,.381,.072],rb:[-.207,.421,-.88],lf:[.093,.305,.18],rf:[-.095,.212,-.25],lfr:[19,5,0],rfr:[35,-7,0]},
  {t:.185,root:[0,.63,0],hip:[0,-.038,-.039],hipR:[-12,-5,0],chest:[-16,-3,0],head:[21,5,0],rh:[-.064,.468,.04],rb:[-.127,.445,-.88],lf:[.091,.407,.12],rf:[-.09,.298,-.209],lfr:[27,5,0],rfr:[48,-5,0]},
  {t:.234,root:[0,.59,0],hip:[0,-.039,-.01],hipR:[-5,0,0],chest:[-10,-2,0],head:[16,4,0],rh:[-.045,.446,.176],rb:[-.046,.833,-.55],lf:[.091,.373,.17],rf:[-.09,.26,-.241],lfr:[17,4,0],rfr:[45,-9,0]},
  {t:.286,root:[0,.338,0],hip:[.01,-.102,.064],hipR:[9,5,0],chest:[3,1,-3],head:[-4,-5,0],rh:[-.062,.312,.354],rb:[-.108,.964,.235],lf:[.091,.206,.351],rf:[-.095,.228,-.323],lfr:[-9,3,0],rfr:[36,-9,0]},
  {t:.34,hip:[.022,-.268,.146],hipR:[22,6,-1],chest:[19,3,-3],head:[-26,-10,0],neck:[-11,-5,0],rh:[-.055,-.067,.387],rb:[-.167,.46,.87],lf:[.093,.115,.48],rf:[-.095,.191,-.38],rfr:[44,-10,0]},
  {t:.386,hip:[.027,-.31,.178],hipR:[25,8,-1],chest:[21,4,-3],head:[-26,-11,0],neck:[-11,-6,0],rh:[-.035,-.121,.345],rb:[-.174,.483,.86],lf:[.093,.115,.48],rf:[-.095,.191,-.38],rfr:[43,-10,0]},
  {t:.493,hip:[.019,-.257,.14],hipR:[21,6,0],chest:[17,3,-2],head:[-21,-10,0],neck:[-11,-5,0],rh:[-.05,-.13,.307],rb:[-.144,.451,.88],lf:[.093,.115,.48],rf:[-.095,.166,-.313],rfr:[28,-11,0]},
  {t:.65,hip:[.006,-.168,.067],hipR:[14,-13,0],chest:[8,8,0],head:[-12,4,0],rh:[-.136,-.168,.243],rb:[.197,.077,.974],lf:[.093,.189,.361],rf:[-.095,.115,-.26],lfr:[13,3,0]},
  {t:.85},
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
 ...astralSteps(ASTRAL),
 astralCut:{dur:.47,base:ASTRAL,wind:{rh:[-.22,.16,.06],rb:[-.60,.42,-.68]},end:{t:.24,rh:[.25,-.12,.27],rb:[.97,-.20,.14]}},
 astralReturn:{dur:.45,base:ASTRAL,wind:{rh:[.25,-.12,.27],rb:[.97,-.20,.14]},end:{t:.24,rh:[-.34,.10,.23],rb:[-.97,.23,.09]}},
 astralThrust:{dur:.53,base:ASTRAL,wind:{rh:[-.18,.12,.05],rb:[.05,.12,.99]},end:{t:.27,rh:[-.04,.03,.53],rb:[.02,.49,.87]}},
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
 for(const [name,def]of Object.entries(defs))clips[name]=refineStrike(compileClip({...def,name,base:align(def.base),keys:choreograph(name,def).map(align)}));
 return clips;
}
