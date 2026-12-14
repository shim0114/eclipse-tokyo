// Phase changes for the airborne and grounded duelists. All hand targets are
// in the ribcage frame. Feet stay in the root frame, independently of the
// body's counter-rotation, so the weight can pass from one knee to the other.
import { CH, compileClip } from '../char/anim.js';
import { bakeLunarMotion } from '../char/lunar_motion.js';
const rootLift=CH.indexOf("root")*3+1;
const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
const pulse=(t,c,w)=>Math.exp(-(((t-c)/w)**2));
const pose=(t,hip,turn,chest,head,rh,rb,lh,wrist,more={})=>({
 t,hip,hipR:[turn[0],turn[1],turn[2]],spine:chest.map(v=>v*.34),chest,
 neck:head.map(v=>v*.38),head,rh,rb,lh,lhr:wrist,
 clavR:[0,6*rh[2],-14*rh[1]],clavL:[0,-6*lh[2],14*lh[1]],...more
});
export function astralMotion(base,final){
 // The wings appear at .78s, just as the steeper part of the spiral begins.
 // The leading shoulder arrives first. Wrist, blade and ankles then unfold.
 const high=final?.71:.48, spin=final?360:0;
 const root=(y,a,lift,flick)=>({
  root:[a,y,0],
  lf:[.074-.025*lift,.144+.023*lift,.067+.018*lift],lfr:[3+14*lift,3+7*lift,0],
  rf:[-.074+.029*lift,.138+.054*lift,-.082-.087*flick],rfr:[7+21*flick,-8-11*lift,3*lift]
 });
 const frame=(t,y,a,lift,trail,...p)=>({...pose(t,...p),...root(y,a,lift,trail)});
 const keys=[
  {t:0},
  frame(.245,.113,-4,.08,.1,[-.006,-.022,.008],[2,-16,1],[-1,11,0],[1,2,-2],
   [-.283,-.175,.163],[-.72,-.42,.54],[.208,.025,.162],[3,-2,-42]),
  frame(.474,.08,-14,0,.06,[-.012,-.066,.021],[4,-14,2],[5,15,-2],[9,4,1],
   [-.237,-.131,.235],[-.654,-.179,.721],[.108,.119,.214],[-7,2,-28]),
  frame(.642,.104,final?-21:-19,.1,.16,[-.014,-.074,.021],[2,-6,0],[4,14,-1],[13,1,-3],
   [-.11,-.021,.259],[-.474,.135,.88],[.068,.192,.232],[-13,-8,-17]),
  frame(.802,.215,final?8:-8,.28,.24,[-.009,-.036,.009],[2,6,-3],[2,5,-4],[9,-4,0],
   [-.153,.047,.31],[-.632,.427,.68],[.145,.224,.261],[-18,-14,-30]),
  frame(.969,.225+high*.29,final?97:20,.65,.46,[.003,-.012,0],[0,11,-5],[-2,3,-4],[2,-10,3],
   [-.245,.077,.29],[-.834,.34,.442],[.274,.258,.254],[-19,-13,-49]),
  frame(1.125,high*.882,final?224:38,.93,.87,[.01,-.013,.007],[-1,9,-4],[-4,-2,-4],[-4,11,3],
   [-.39,.075,.196],[-.958,.096,.27],[.389,.286,.159],[-11,-7,-64]),
  frame(1.289,high,final?321:22,1,1,[.014,-.009,.014],[1,-3,-2],[-7,-8,-3],[-7,14,2],
   [-.535,.149,.121],[-.914,.245,.319],[.504,.291,.098],[-6,-5,-79]),
  frame(1.437,high+.041,spin+3,1,.92,[.012,-.016,.004],[-1,-8,0],[-7,-9,-2],[-5,11,2],
   [-.641,.167,.084],[-.842,.419,.343],[.553,.368,.064],[-9,-3,-87]),
  frame(1.633,high-.044,spin+13,.92,.81,[.005,-.015,-.005],[0,-6,1],[-5,-10,-1],[1,4,-2],
   [-.623,.092,.115],[-.928,.036,.378],[.592,.297,.076],[-3,9,-86]),
  frame(1.876,.28+high*.19,spin+6,.63,.55,[-.006,-.02,.008],[1,-14,3],[-3,-2,3],[2,8,-3],
   [-.53,-.047,.171],[-.807,-.239,.531],[.468,.169,.147],[0,12,-61]),
  frame(2.07,.184,spin-4,.39,.33,[-.013,-.036,.008],[3,-16,3],[2,10,2],[-2,5,-2],
   [-.329,-.162,.217],[-.578,-.428,.669],[.328,.09,.161],[0,5,-44]),
  frame(2.249,.092,spin-3,.14,.13,[-.004,-.041,.003],[3,-13,1],[1,9,1],[-3,4,-1],
   [-.227,-.177,.152],[-.488,-.548,.679],[.247,.022,.16],[0,0,-48]),
  {t:2.468,root:[spin,base.root[1],0]}
 ];
 return bakeLunarMotion(compileClip({dur:2.468,base,keys}));
}

export function scarletMotion(base,final){
 // Tsubaki bears down on her rear leg and lifts the guard in two hands.
 // Open the supporting hand only once the hilt has cleared her chest.
 const free={lg:[0,0,0]},lift=final?.081:.015;
 const keys=[{t:0},
  pose(.302,[-.031,-.127,-.041],[8,-26,3],[6,9,1],[3,6,-3],
   [-.166,-.087,.23],[-.49,.769,.415],[.078,-.089,.21],[0,0,0]),
  pose(.532,[-.045,-.151,-.051],[9,-27,3],[10,6,1],[6,3,-3],
   [-.176,-.14,.247],[-.552,.624,.551],[.068,-.132,.214],[0,0,0]),
  pose(.726,[-.029,-.135,-.023],[6,-20,2],[6,14,-3],[8,-3,-1],
   [-.156,-.041,.325],[-.314,.765,.558],[.04,-.079,.255],[0,0,-7]),
  pose(.907,[.007,-.085,.007],[3,-8,0],[-1,15,-4],[1,-7,3],
   [-.077,.113,.337],[-.114,.913,.391],[.066,.027,.281],[-4,0,-12],{lg:[.88,0,0]}),
  pose(1.079,[.034,-.047,.04],[2,-1,-2],[-6,18,-4],[-6,-10,5],
   [-.102,.277+lift,.329],[-.386,.879,.275],[.176,.121,.258],[-11,-5,-19],free),
  pose(1.212,[.037,-.051,.05],[3,3,-2],[-7,16,-2],[-7,-12,5],
   [-.236,.352+lift,.253],[-.546,.788,.293],[.242,.143,.275],[-12,-14,-26],free),
  pose(1.327,[.028,-.073,.041],[4,-6,-3],[-3,5,-1],[-3,-4,4],
   [-.381,.32,.216],[-.857,.472,.253],[.352,.106,.192],[-2,6,-35],free),
  pose(1.485,[.009,-.102,.018],[5,-21,-1],[3,-6,4],[-3,14,-1],
   [-.567,.065,.187],[-.941,.035,.331],[.472,.04,.123],[3,9,-45],free),
  pose(1.657,[-.009,-.156,-.032],[6,-29,3],[5,-9,5],[-4,22,-5],
   [-.48,-.133,.192],[-.819,-.174,.522],[.426,-.086,.06],[9,16,-38],free),
  pose(1.853,[-.017,-.127,-.034],[8,-29,2],[4,-2,3],[-4,16,-4],
   [-.407,-.148,.245],[-.769,-.123,.624],[.328,-.138,.116],[4,7,-21],free),
  pose(2.013,[-.006,-.094,.002],[5,-22,1],[2,13,-1],[-4,4,1],
   [-.212,-.053,.323],[-.516,.354,.78],[.138,-.071,.257],[0,0,-14],free),
  pose(2.174,[.009,-.081,.017],[4,-17,1],[1,17,-2],[-3,-1,2],
   [-.117,.02,.302],[-.231,.826,.525],[.084,-.016,.252],[0,0,-4],{lg:[.73,0,0]}),
  pose(2.31,[.003,-.077,.008],[5,-21,0],[1,14,-1],[-4,5,1],
   [-.106,-.007,.263],[-.108,.911,.389],[.12,-.071,.228],[0,0,0]),
  {t:2.46}
 ];
 return bakeLunarMotion(compileClip({dur:2.46,base,keys}));
}

// Only the floating implement, gimbals and backlight orbit with the body.
// Keeping them on the same transform avoids a frame of lag at peak speed.
export function carryOrnaments(b){
 const carrier=b.forms?.float;
 if(!carrier)return;
 const home=carrier.parent,rest=carrier.position.y;
 b.h.rig.root.add(carrier);
 carrier.position.y-=b.anim.cur.keys[0].pose[rootLift];
 return ()=>{
   if(carrier.parent!==b.h.rig.root)return;
   home.add(carrier);
   carrier.position.y=rest;
 };
}

// Drive the camera by the sampled action time. The pause menu, slow motion
// and a dropped display frame cannot put the reveal ahead of the wings.
export function formShot(b,gy,astral,final){
 const t=b.anim.time, turn=ease((t-.29)/1.29), rise=ease((t-.57)/.74);
 const open=ease((t-.402)/.74),close=ease((t-1.64)/.93),kick=pulse(t,1.305,.123);
 const lift=b.anim.pose[rootLift];
 const arc=astral?.44-.75*turn+.526*close:-.381+.775*turn-.564*close;
 const zoom=astral?2.326+1.826*open+.13*kick-.833*close:2.71+.94*open+.088*kick-.936*close;
 const tilt=astral?1.57-.81*rise+.446*close:1.31-.46*open+.47*close;
 const aim=(astral?1.438:1.274)-.281*open+.231*close+lift*(astral?.882:.36);
 const a=b.yaw+arc;
 return {pos:[b.pos.x+Math.sin(a)*zoom,gy+tilt,b.pos.z+Math.cos(a)*zoom],tgt:[b.pos.x,gy+aim,b.pos.z],
   fov:astral?29+12*open-6*close+(final?2:0):32+9*open-7*close,
   roll:(astral?-.038:.029)*Math.sin(Math.PI*turn)+(astral?.046:-.038)*pulse(t,1.34,.34)};
}
