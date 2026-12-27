export const LUNAR_CONTACTS = Object.freeze([.105, .268, .434, .610, .774, .953, 1.128]);

// Keep the hero's clock linear. The portrait lens, light, expression and
// typography keep their original cues, with more time for the wide shot.
export const ORBIT_CUT = .465, EYE_CUT = .14;
export function portraitCue(t) {
  return t < ORBIT_CUT ? t * EYE_CUT / ORBIT_CUT :
    EYE_CUT + (t - ORBIT_CUT) * (.95 - EYE_CUT) / (.95 - ORBIT_CUT);
}

// Seconds since the leading boot touches down. Each string note sits
// inside its own hold. Only the earlier strikes feed the shockwave.
export const LUNAR_FINISH = Object.freeze({
  brake: .134, pluck: .18, rise: .247, lock: .427, harmonic: .473, burst: .664, release: .88
});

// The three movements share their boundary poses. World travel is scripted
// in flow.js; lift and rotation remain on the skeleton, including in echoes.
export function lunarMotion(ready, guard = ready) {
  const launch = {
    hip: [.015,-.165,.073], hipR: [17,-44,-4], spine: [4,13,2], chest: [3,20,0], neck: [-6,6,1], head: [-12,7,-4],
    rh: [-.105,.18,.184], rb: [-.55,.58,-.6], rp: [-.8,-.34,-.28], re: [-.6,-.5,.2],
    lh: [.035,.2,.24], lp: [.6,-.7,.1], lhr: [0,0,0], lg: 1,
    lf: [.09,.115,.2], lfr: [0,5,0], rf: [-.1,.168,-.215], rfr: [23,-13,0],
  };
  const catchPose = {
    hip: [.045,-.177,.086], hipR: [18,15,-7], spine: [5,8,1], chest: [5,21,6], neck: [-9,-11,-2], head: [-11,-21,3],
    rh: [-.29,-.1,-.248], rb: [-.55,.18,-.81], rp: [-.72,.22,-.68],
    lh: [.386,.036,.198], lp: [.7,-.3,-.46], lhr: [8,5,-12],
    lf: [.111,.115,.354], lfr: [0,6,0], rf: [-.162,.274,-.38], rfr: [55,-13,0],
  };
  // Sparse keys keep a joint's previous goal until its next cue. We can
  // lead with the eyes or shoulder independently of the pelvis this way.
  const movement = keys => {
    let last = ready;
    return { cinema: true, dur: keys[keys.length - 1].t, keys: keys.map(key => last = { ...last, ...key }) };
  };
  // A single breath. Coil with the eyes shut, look up just ahead of the
  // shoulders, then let the hands and the blade trace a rising diagonal.
  // The weight drops into the back leg well before the forward drive.
  const cutin = movement([
    { t: 0, ...launch, hip: [-.014,-.106,.007], hipR: [6,-31,2], spine: [5,8,1], chest: [6,12,2], neck: [2,2,-1], head: [6,4,-4],
      rh: [-.072,.032,.252], rb: [.12,.73,-.67], rp: [-.73,-.57,-.21], re: [-.71,-.51,-.07], lp: [.64,-.67,-.15],
      rf: [-.093,.115,-.15], rfr: [0,-9,0] },
    { t: .084, hip: [-.03,-.127,.012], hipR: [9,-48,3], spine: [6,11,2], chest: [8,16,3], neck: [4,5,-3], head: [11,10,-6],
      rh: [-.073,.035,.244], rb: [-.19,.56,-.81], rp: [-.78,-.5,-.28], re: [-.72,-.51,.12], clavL: [0,4,2] },
    { t: .152, hip: [-.035,-.128,.013], hipR: [8,-54,3], chest: [6,18,2], neck: [3,9,-3], head: [12,17,-5],
      rh: [-.093,.046,.231], rb: [-.31,.526,-.79], rp: [-.8,-.36,-.28], re: [-.61,-.54,.18], clavR: [0,3,-2] },
    { t: .218, hip: [-.024,-.085,.009], hipR: [5,-46,2], spine: [3,11,1], chest: [0,18,0], neck: [1,12,-3], head: [6,25,-7],
      rh: [-.105,.073,.194], rb: [-.412,.745,-.54], clavR: [0,1,-3] },
    { t: .296, hip: [-.009,-.028,-.005], hipR: [2,-33,2], spine: [-2,8,0], chest: [-7,13,-2], neck: [2,11,-2], head: [8,26,-8],
      rh: [-.122,.122,.168], rb: [-.501,.842,-.193], rp: [-.88,-.28,-.17], clavR: [0,-3,-4], clavL: [0,1,3] },
    { t: .378, hip: [-.002,-.034,0], hipR: [2,-32,1], spine: [-1,9,0], chest: [-6,14,-2], neck: [1,10,-2], head: [6,19,-8],
      rh: [-.139,.114,.168], rb: [-.553,.807,-.21], clavR: [0,-4,-2] },
    { t: .503, hip: [.011,-.047,.009], hipR: [2,-37,0], spine: [0,8,-1], chest: [-6,13,-3], neck: [1,6,0], head: [5,10,-5],
      rh: [-.14,.093,.184], rb: [-.621,.74,-.264], rp: [-.83,-.38,-.22], clavR: [0,-2,-1], clavL: [0,3,1] },
    { t: .631, hip: [.015,-.056,.022], hipR: [3,-44,-2], spine: [0,8,-1], chest: [-4,12,-4], neck: [2,2,2], head: [5,4,-2],
      rh: [-.126,.129,.198], rb: [-.651,.638,-.41], rp: [-.83,-.32,-.25], clavR: [0,2,0], clavL: [0,5,3] },
    { t: .721, hip: [.002,-.091,.022], hipR: [6,-53,-3], spine: [1,9,0], chest: [-3,14,-4], neck: [1,1,3], head: [6,-1,2],
      rh: [-.125,.185,.208], rb: [-.679,.53,-.51], rp: [-.832,-.17,-.26], clavR: [0,4,2], clavL: [0,7,5] },
    { t: .815, hip: [-.036,-.189,-.016], hipR: [12,-62,-6], spine: [4,11,1], chest: [3,15,-3], neck: [-3,2,3], head: [-2,1,2],
      rh: [-.164,.233,.176], rb: [-.707,.341,-.614], rp: [-.824,.02,-.29], clavR: [0,2,4], clavL: [0,5,6] },
    { t: .865, hip: [-.04,-.211,-.004], hipR: [15,-60,-7], spine: [5,12,2], chest: [5,16,-2], neck: [-5,7,3], head: [-9,4,1],
      rh: [-.185,.231,.162], rb: [-.73,.31,-.608], rp: [-.86,-.01,-.3], clavR: [0,-2,4], clavL: [0,1,5] },
    { t: .918, hip: [-.009,-.184,.041], hipR: [17,-51,-5], spine: [5,13,2], chest: [4,18,-1], neck: [-6,9,2], head: [-12,6,-2],
      rh: [-.154,.198,.165], rb: [-.671,.416,-.613], rp: [-.83,-.22,-.29], clavR: [0,-2,2], clavL: [0,0,2] },
    { t: .95, ...launch, clavL: [0,0,0], clavR: [0,0,0] },
  ]);
  // Half turn. The chest opens before the hips crest. The toes are the last
  // to leave the arc as the chin folds forward into the two-handed draw.
  const cutinOrbit = movement([
    { ...cutin.keys[0], root:[180,0,0] },
    { t:.058, hip:[-.032,-.226,.06], hipR:[17,-47,6], spine:[7,13,2], chest:[7,19,3],
      neck:[1,6,-2], head:[4,10,-5], rh:[-.097,.004,.246], rb:[-.25,.53,-.81],
      rf:[-.112,.155,-.241], rfr:[32,-11,0] },
    { t:.097, root:[163,.043,0], hip:[-.024,-.136,.036], hipR:[9,-56,5], spine:[3,11,5],
      chest:[1,21,3], head:[-3,16,-5], rh:[-.162,-.052,.24], rb:[-.61,.24,-.75],
      lg:.67, lh:[.157,.014,.235], lhr:[-5,4,-6], lf:[.096,.156,.177], lfr:[22,4,0],
      rf:[-.138,.217,-.308], rfr:[51,-17,-3] },
    { t:.152, root:[120,.366,0], hip:[.018,-.024,.018], hipR:[-6,-42,-6], spine:[-7,9,4],
      chest:[-8,20,10], neck:[-1,3,-3], head:[2,-8,-7], rh:[-.424,-.118,.13],
      rb:[-.88,-.214,-.42], rp:[-.42,-.76,-.48], re:[.22,-.87,-.26],
      lg:[0,0,0], lh:[.469,.129,.191], lp:[.83,-.49,-.25], lhr:[14,19,-3],
      lf:[.122,.325,.125], lfr:[40,9,-4], rf:[-.156,.223,-.297], rfr:[61,-14,-7] },
    { t:.211, root:[73,.682,0], hip:[.026,-.014,.082], hipR:[-19,-13,-5],
      spine:[-14,-3,1], chest:[-16,-7,4], neck:[-6,3,-3], head:[-3,6,-4],
      rh:[-.506,-.123,.125], rb:[-.713,-.645,-.23], re:[.51,-.67,-.24], clavR:[0,3,-4],
      lh:[.458,.394,-.285], lp:[.41,-.82,-.56], lhr:[15,-16,-14], clavL:[0,-2,6],
      lf:[.14,.347,-.302], lfr:[72,6,1], rf:[-.15,.243,-.388], rfr:[74,-10,-8] },
    { t:.267, root:[46,.821,0], hip:[.018,-.023,.109], hipR:[-31,-9,-3],
      spine:[-18,-3,0], chest:[-20,-3,1], neck:[-3,9,3], head:[-2,20,3],
      rh:[-.337,-.168,.278], rb:[-.29,-.947,-.14], re:[.85,-.33,-.16],
      lh:[.304,.468,-.408], lhr:[4,-18,-21], lf:[.133,.501,-.533], lfr:[95,7,3],
      rf:[-.121,.317,-.465], rfr:[80,-9,-6] },
    { t:.318, root:[34,.869,0], hip:[.003,-.026,.103], hipR:[-29,-8,-3],
      spine:[-17,-4,-2], chest:[-18,-4,-3], neck:[1,10,2], head:[6,22,3],
      rh:[-.37,-.079,.30], rb:[-.565,-.815,.098], re:[.57,-.63,.049],
      lh:[.383,.338,-.411], lhr:[0,-11,-14], lf:[.133,.567,-.565], lfr:[99,7,3],
      rf:[-.145,.318,-.465], rfr:[81,-9,-6] },
    { t:.389, root:[16,.844,0], hip:[.005,-.034,.04], hipR:[-9,-18,-4], spine:[-6,-6,-7],
      chest:[-4,-17,-9], neck:[3,6,3], head:[8,14,4], rh:[-.35,.108,.302],
      rb:[-.841,.493,-.202], re:[-.48,-.71,.14], rp:[-.79,-.45,-.32],
      lh:[.341,.021,.126], lhr:[-6,7,-9], lf:[.116,.46,.073], lfr:[51,7,3], rf:[-.128,.302,-.406], rfr:[69,-9,-6] },
    { t:.432, root:[7,.817,0], hip:[-.026,-.084,.031], hipR:[7,-42,4], spine:[4,6,-2],
      chest:[7,9,-1], neck:[4,10,-3], head:[11,18,-5], rh:[-.131,.047,.242],
      rb:[-.428,.59,-.69], re:[-.63,-.51,.14], lg:.68, lh:[.083,.126,.212], lp:[.64,-.67,-.15],
      lf:[.103,.444,.113], lfr:[56,4,3], rf:[-.119,.292,-.349], rfr:[59,-11,-4] },
    // Match the original launch heading and grip before returning to combat.
    ...cutin.keys.slice(2).map(k => {
      const t = k.t, lift=.798*(1-cue(.218,.918,t));
      const fold=1-cue(.31,.836,t);
      return { ...k, t:ORBIT_CUT+(t-EYE_CUT)*(.95-ORBIT_CUT)/(.95-EYE_CUT),
        root:[3*(1-cue(.152,.296,t)),lift,0],
        lf:[.09,.115+.299*fold,.2-.09*fold], lfr:[52*fold,5,0],
        rf:[k.rf[0],k.rf[1]+.18*fold,k.rf[2]-.155*fold], rfr:[k.rfr[0]+48*fold,k.rfr[1],0] };
    }),
  ]);
  const ultFlight = movement([
    // Extension, folded trailing leg, first arc. The counter-arm opens
    // before the rotation, comes in beside the chest, then opens again.
    { t: 0, ...launch },
    { t: .075, root: [14,.08,0], hip: [.021,-.074,.06], hipR: [9,-21,-7], spine: [4,10,4], chest: [6,15,7], head: [-8,12,-6],
      rh: [-.024,.20,.327], rb: [-.15,.955,.22], lg: .62, lf: [.094,.267,.192], lfr: [17,4,0], rf: [-.088,.186,-.315], rfr: [46,-8,0] },
    { t: .165, root: [36,.63,0], hip: [.008,-.015,.009], hipR: [-6,7,-12], spine: [-7,4,8], chest: [-5,26,12], neck: [6,-12,-6], head: [14,-18,-9],
      rh: [.23,.327,.241], rb: [.89,.12,.44], rp: [-.55,-.67,-.3], re: [.08,-.89,.22], lg: 0,
      lh: [.335,-.17,-.182], lp: [.7,.25,-.61], lhr: [-10,8,-16], clavR: [0,8,-9], clavL: [0,-2,3],
      lf: [.11,.46,.211], lfr: [34,6,0], rf: [-.113,.236,-.377], rfr: [66,-10,0] },
    { t: .31, root: [53,1.66,0], hip: [.004,.015,-.025], hipR: [-12,15,-13], spine: [-10,4,9], chest: [-11,30,17], neck: [9,-8,-4], head: [21,-31,-8],
      rh: [.13,.453,.164], rb: [.65,.47,-.6], rp: [-.66,-.4,-.32], re: [.37,-.62,-.32],
      lh: [.476,-.042,-.215], lp: [.61,-.32,-.61], lhr: [8,17,-24], lf: [.145,.554,.163], lfr: [45,6,0], rf: [-.171,.289,-.327] },
    { t: .438, root: [37,2.32,0], hip: [0,.004,-.008], hipR: [-7,7,-11], spine: [-6,7,7], chest: [-7,21,9], neck: [6,-16,-2], head: [20,-32,-8],
      rh: [.06,.494,.142], rb: [.22,.88,-.43], lh: [.354,.043,-.121], lp: [.76,-.33,-.61], lf: [.107,.57,.074], rf: [-.138,.412,-.256] },
    { t: .553, root: [-31,2.685,0], hip: [0,-.028,.016], hipR: [6,-11,-6], spine: [3,-10,5], chest: [9,-24,4], neck: [-3,7,-3], head: [-4,16,1],
      rh: [-.216,.253,.409], rb: [-.663,.38,.643], rp: [-.73,-.47,-.12], re: [-.51,-.81,.09], clavR: [0,2,-5],
      lh: [.129,.05,.23], lp: [.73,-.6,-.32], lhr: [23,12,-25], lf: [.069,.49,.169], rf: [-.077,.537,-.12] },
    { t: .69, root: [-168,2.83,0], hip: [0,-.021,.003], hipR: [2,-21,9], spine: [0,-13,-2], chest: [6,-20,-11], head: [4,12,4],
      rh: [-.565,.089,.176], rb: [-.984,.049,.17], rp: [-.41,-.8,-.45], re: [.06,-.94,.09],
      lh: [.084,.061,.239], lp: [.86,-.45,.11], lf: [.064,.434,.186], rf: [-.071,.561,-.088] },
    { t: .818, root: [-303,2.65,0], hip: [.003,-.024,0], hipR: [6,-18,14], chest: [7,-22,-16], neck: [-4,11,1], head: [1,17,3],
      rh: [-.537,.026,.08], rb: [-.88,-.26,-.391], re: [.16,-.68,.18], lh: [.22,.02,.23], lf: [.11,.431,.18], rf: [-.115,.405,-.272] },
    { t: .947, root: [-365,2.24,0], hip: [.02,-.06,.004], hipR: [1,-21,8], spine: [-4,-8,-3], chest: [-5,-15,-12], neck: [2,12,0], head: [19,27,2],
      rh: [-.456,.249,-.09], rb: [-.51,.4,-.76], rp: [-.75,-.31,-.44], re: [.23,-.41,-.51], clavR: [0,5,-6],
      lh: [.428,-.018,.255], lp: [.66,-.38,-.53], lhr: [5,7,-21], lf: [.136,.531,.221], rf: [-.154,.248,-.355] },
    { t: 1.064, root: [-386,1.76,0], hip: [.005,-.083,.03], hipR: [-4,-18,4], spine: [-7,-3,-1], chest: [-9,-6,-8], neck: [6,16,2], head: [23,32,2],
      rh: [-.229,.566,-.043], rb: [-.21,.87,-.44], rp: [-.8,-.12,-.5], re: [-.76,-.4,-.31], lh: [.402,-.053,.214], lf: [.139,.459,.308], rf: [-.163,.21,-.321] },
    { t: 1.163, root: [-375,1.13,0], hip: [.014,-.12,.045], hipR: [9,0,-3], spine: [2,2,1], chest: [6,7,0], neck: [-7,4,1], head: [0,3,1],
      rh: [-.116,.246,.42], rb: [-.126,.28,.95], rp: [-.69,-.54,-.3], re: [.09,-.85,.21], lh: [.391,.1,.026], lf: [.125,.259,.385], rf: [-.137,.231,-.331] },
    { t: 1.236, root: [-363,.443,0], hip: [.034,-.153,.078], hipR: [15,13,-7], spine: [4,6,1], chest: [5,15,4], neck: [-8,-9,0], head: [-6,-12,1],
      rh: [-.283,-.19,.153], rb: [-.62,-.72,.32], rp: [-.74,-.17,-.6], re: [.2,-.94,-.23],
      lh: [.398,.083,.165], lf: [.112,.135,.379], lfr: [-4,6,0], rf: [-.15,.249,-.362] },
    { t: 1.28, ...catchPose, root: [-360,0,0], re: [-.06,-.98,-.18], clavR: [0,0,0], clavL: [0,0,0] },
  ]);
  const ultB = movement([
    // One deceleration out of the seventh cut. The back heel settles,
    // the chest opens, then the wrist stops. Keep both boots planted.
    { t: 0, ...catchPose, re: [-.06,-.98,-.18] },
    { t: .047, hip: [.03,-.238,.086], hipR: [19,-6,-1], spine: [5,-1,0], chest: [1,6,2], neck: [-7,4,-1], head: [-10,6,1],
      rh: [-.45,-.092,-.116], rb: [-.837,-.021,-.548], rp: [-.61,-.22,-.73], re: [.076,-.755,.651],
      lh: [.436,.058,.086], lp: [.59,-.51,-.63], lhr: [2,1,-18],
      rf: [-.148,.183,-.288], rfr: [27,-17,0] },
    { t: .096, hip: [.028,-.231,.083], hipR: [16,-25,2], spine: [4,-4,1], chest: [-3,-5,-4], neck: [-5,8,0], head: [-6,19,0],
      rh: [-.54,-.054,.014], rb: [-.968,-.206,-.126], rp: [-.46,-.54,-.53], re: [0,0,0], clavR: [0,2,-4],
      lh: [.503,.128,-.086], lp: [.703,-.45,-.65], lhr: [-7,-14,-18], clavL: [0,4,2],
      rf: [-.127,.115,-.225], rfr: [0,-16,0] },
    { t: LUNAR_FINISH.brake, hip: [.032,-.214,.076], hipR: [15,-34,4], spine: [3,-4,1], chest: [-5,-8,-5], neck: [-3,11,2], head: [-3,15,-4],
      rh: [-.566,-.057,.049], rb: [-.916,-.395,-.073], rp: [-.42,-.56,-.64], clavR: [0,1,-4],
      lh: [.547,.257,-.141], lp: [.83,-.27,-.61], lhr: [-11,-19,-16], clavL: [0,5,5] },
    // On the low note she keeps the last line of the cut. The free hand
    // completes the diagonal a little later, fingers yielding to the stop.
    { t: LUNAR_FINISH.pluck, hip: [.032,-.209,.076], head: [1,11,-7], lh: [.573,.356,-.115], lhr: [-9,-19,-11] },
    { t: LUNAR_FINISH.rise, head: [6,7,-8], lh: [.56,.347,-.121], lhr: [-14,-20,-22] },
    // Drive up off the front leg. The hips finish turning first. The elbow
    // folds in and the hand comes to rest on the hip on the second note.
    { t: .288, hip: [.015,-.168,.06], hipR: [10,-31,6], spine: [2,-5,0], chest: [-5,-8,-6], neck: [-1,11,2], head: [9,8,-8],
      rh: [-.551,-.048,.073], rb: [-.926,-.365,-.097], lh: [.549,.276,-.135], lhr: [-14,-21,-26] },
    { t: .332, hip: [-.026,-.104,.043], hipR: [5,-22,9], spine: [1,-5,-1], chest: [-6,-4,-8], neck: [2,8,2], head: [4,7,-7],
      rh: [-.466,.031,.142], rb: [-.889,-.156,-.408], rp: [-.49,-.72,-.432], clavR: [0,2,-1],
      lh: [.471,.117,-.138], lp: [.67,-.41,-.47], lhr: [-11,-16,-31], clavL: [0,4,1] },
    { t: .384, hip: [-.06,-.088,.025], hipR: [3,-18,10], spine: [1,-3,-2], chest: [-7,8,-11], neck: [3,2,1], head: [9,-4,-6],
      rh: [-.337,.156,.169], rb: [-.796,.223,-.513], rp: [-.59,-.776,-.254], clavR: [0,0,1],
      lh: [.326,-.061,.063], lp: [.77,-.24,-.61], lhr: [3,-1,-24], clavL: [0,0,0] },
    // Keep a window of sky between the pommel and the chin. As the
    // camera arrives, the chin and gaze turn, but the edge stays put.
    { t: LUNAR_FINISH.lock, hip: [-.06,-.086,.024], hipR: [3,-19,10], spine: [1,-3,-2], chest: [-7,11,-12], neck: [4,1,0], head: [10,-9,-6],
      rh: [-.296,.21,.143], rb: [-.854,.354,-.38], rp: [-.66,-.73,-.25], clavR: [0,0,1],
      lh: [.219,-.095,.114], lp: [.93,-.35,-.51], lhr: [6,8,-13] },
    { t: LUNAR_FINISH.harmonic, head: [8,-8,-5], lh: [.192,-.107,.1], lhr: [4,16,-12] },
    { t: LUNAR_FINISH.burst, hip: [-.06,-.088,.024], head: [7,-7,-4] },
    { t: .781, head: [6,-1,-6], lh: [.195,-.108,.107], lhr: [4,13,-11] },
    { t: LUNAR_FINISH.release, hip: [-.058,-.088,.024], head: [4,4,-8], lhr: [3,12,-10] },
    { t: .927, hip: [-.052,-.088,.026], hipR: [4,-21,9], neck: [4,2,1], head: [3,5,-7],
      rh: [-.309,.204,.143], rb: [-.86,.33,-.39], lh: [.222,-.13,.115], lp: [.87,-.42,-.53] },
    { t: .962, hip: [-.035,-.095,.03], hipR: [5,-26,5], spine: [2,-6,-1], chest: [-5,2,-6], neck: [3,6,1], head: [2,4,-4],
      rh: [-.37,.134,.143], rb: [-.897,.201,-.399], rp: [-.58,-.717,-.34], lh: [.307,-.138,.072], lp: [.75,-.48,-.56],
      rf: [-.093,.194,-.193], rfr: [21,-5,0] },
    // The eyes leave the lens just ahead of the body. The ball of the
    // right boot stays on the pivot as flow.js turns the root 180 degrees
    // from 1.026 to 1.332. The left boot catches her weight first.
    { t: 1.026, hip: [-.027,-.146,.008], hipR: [8,-26,4], spine: [2,-7,-1], chest: [-3,-12,-5], neck: [-2,7,1], head: [-3,18,-2],
      rh: [-.513,-.091,.016], rb: [-.964,-.22,-.138], rp: [-.49,-.53,-.61], clavR: [0,1,-2],
      lh: [.414,-.073,-.035], lp: [.64,-.68,-.49], lhr: [-5,-4,-13], clavL: [0,5,1], rf: [-.038,.115,-.134], rfr: [12,8,0] },
    { t: 1.083, hip: [-.023,-.152,-.016], hipR: [10,-28,3], spine: [3,-8,0], chest: [1,-12,-3], neck: [-5,-2,1], head: [-6,-11,-3],
      rh: [-.397,-.157,.008], rb: [-.841,-.361,-.397], rp: [-.54,-.46,-.63], clavR: [0,0,0],
      lh: [.224,.064,.04], lhr: [8,6,-9], clavL: [0,0,0], rf: [-.039,.115,-.128], lf: [.164,.21,.285], lfr: [29,9,0] },
    { t: 1.136, hip: [-.018,-.099,-.017], hipR: [7,-21,2], spine: [2,-6,1], chest: [3,-10,-2], neck: [-6,-6,0], head: [-8,-16,-3],
      rh: [-.321,-.186,-.052], rb: [-.62,-.43,-.66], rp: [-.65,-.41,-.62],
      lh: [.143,.117,.221], lp: [.78,-.56,-.27], lhr: [14,8,-5], rf: [-.035,.115,-.116], lf: [.166,.293,.167], lfr: [38,8,0] },
    { t: 1.179, hip: [-.012,-.076,-.012], hipR: [5,-15,0], spine: [2,-2,0], chest: [3,-6,-1], neck: [-4,-7,0], head: [-7,-16,-2],
      rh: [-.326,-.155,-.164], rb: [-.464,-.281,-.839], rp: [-.73,-.39,-.57],
      lh: [.118,.148,.242], lhr: [12,3,-4], rf: [-.024,.115,-.108], lf: [.122,.274,.145], lfr: [29,-4,0] },
    { t: 1.23, hip: [-.004,-.087,.002], hipR: [6,-13,-1], spine: [2,3,-1], chest: [4,1,1], neck: [-5,-4,0], head: [-8,-6,-1],
      rh: [-.378,-.112,-.191], rb: [-.589,-.076,-.805], lh: [.122,.102,.293], lhr: [5,1,-9],
      rf: [-.009,.115,-.11], lf: [.031,.193,.203], lfr: [8,-20,0] },
    // Counter-rotate the lead ankle to keep its print fixed through
    // contact. The rear heel follows, then the shoulders and open hand.
    { t: 1.274, hip: [.006,-.112,.025], hipR: [7,-16,-2], spine: [3,7,-2], chest: [5,9,3], neck: [-6,3,0], head: [-9,6,1],
      rh: [-.426,-.118,-.173], rb: [-.741,.012,-.673], rp: [-.71,-.36,-.63],
      lh: [.167,.058,.347], lp: [.71,-.65,-.16], lhr: [1,-3,-16],
      rf: [0,.115,-.116], lf: [.006,.115,.237], lfr: [0,-14.47,0] },
    { t: 1.303, hip: [.017,-.145,.039], hipR: [9,-18,-3], spine: [4,9,-2], chest: [6,14,3], neck: [-7,7,0], head: [-9,9,2],
      rh: [-.418,-.152,-.153], rb: [-.785,-.044,-.618], lh: [.205,.034,.365], lhr: [-4,-5,-22],
      rf: [-.022,.188,-.14], rfr: [26,2,0], lf: [.057,.115,.23], lfr: [0,-2.06,0] },
    { t: 1.332, hip: [.019,-.151,.043], hipR: [10,-21,-2], spine: [4,10,-2], chest: [6,17,2], neck: [-7,8,0], head: [-9,11,2],
      rh: [-.39,-.19,-.146], rb: [-.752,-.15,-.642], lh: [.219,.011,.359], lhr: [-6,-6,-24],
      rf: [-.064,.21,-.186], rfr: [31,-6,0], lf: guard.lf, lfr: guard.lfr },
    { t: 1.398, hip: [.001,-.103,.023], hipR: [6,-24,0], spine: [3,11,-2], chest: [3,17,-1], neck: [-5,8,0], head: [-6,12,2],
      rh: [-.328,-.285,-.157], rb: [-.586,-.354,-.729], rp: ready.rp,
      lh: [.183,-.039,.31], lp: ready.lp, lhr: [-3,-2,-24], rf: guard.rf, rfr: guard.rfr },
    { t: 1.52, ...guard, clavR: [0,0,0], clavL: [0,0,0] },
  ]);
  // The contact cut borrows the take-off, tucked legs, and catch from
  // free flight. The hips lead the blade by one beat on each change of edge.
  const k = ultFlight.keys, beats = LUNAR_CONTACTS;
  const ultStrike = movement([
    { ...k[0],root:[-229,0,0] },
    { ...k[1],t:.025,root:[-218,.022,0],hipR:[13,-13,-5],chest:[0,23,4],
      rh:[-.083,.269,.348],rb:[-.115,.99,.015],re:[-.83,-.36,.24],lh:[.106,.176,.262],lp:[.62,-.66,-.07],lg:.7 },
    { ...k[1],t:.054,root:[-207,.071,0],hipR:[8,16,-7],chest:[-3,24,8],neck:[-3,-12,-3],head:[-1,-26,0],
      rh:[.091,.309,.277],rb:[.728,.656,-.19],re:[-.71,.46,.39],lh:[.192,.095,.215],lp:[.61,-.61,-.24],lg:.36 },
    // Down and back across, trailing knee folding under the body.
    { ...k[2],t:beats[0],root:[-180,.195,0],hipR:[4,-12,-8],spine:[1,5,4],chest:[1,7,4],neck:[-3,1,1],head:[2,-2,1],
      rh:[-.096,.072,.455],rb:[.14,-.30,.94],re:[-.81,-.46,0],lh:[.342,-.096,-.121],lp:[.64,-.23,-.59] },
    { ...k[2],t:.178,root:[-153,.235,0],hipR:[10,-17,-6],spine:[5,-8,-3],chest:[6,-29,-8],neck:[1,15,4],head:[5,25,6],
      rh:[-.517,-.054,.177],rb:[-.88,-.41,.21],re:[.225,-.891,-.215],lh:[.336,.044,.25],lp:[.66,-.22,-.62],
      lf:[.108,.502,.22],rf:[-.126,.229,-.419],rfr:[66,-13,2] },
    { ...k[3],t:beats[1],root:[-120,.278,0],hipR:[6,11,7],spine:[2,-4,-3],chest:[1,-7,-4],neck:[-6,4,1],head:[10,-8,4],
      rh:[-.09,.048,.448],rb:[.126,-.341,.931],re:[.73,-.61,.2],lh:[.398,-.035,.086],
      lf:[.154,.437,.201],rf:[-.173,.329,-.354] },
    // Stretch into the backswing. As the wrist reaches its high point
    // the pelvis is already turning back and the trailing knee folds.
    { ...k[3],t:.361,root:[-87,.399,0],hipR:[-1,11,-10],spine:[-6,5,6],chest:[-7,28,9],neck:[4,-12,-3],head:[17,-25,-1],
      rh:[.226,.313,.266],rb:[.816,.53,.225],re:[.104,-.88,.186],lh:[.485,-.036,-.235],
      lf:[.163,.347,.129],lfr:[49,8,2],rf:[-.193,.47,-.354],rfr:[57,-7,2] },
    { ...k[4],t:beats[2],root:[-60,.493,0],hipR:[12,-7,-6],spine:[4,6,3],chest:[-1,1,3],neck:[-7,1,0],head:[6,-1,-2],
      rh:[-.135,.102,.43],rb:[.17,-.36,.92],re:[-.54,-.76,.1],lh:[.417,.019,-.043],
      lf:[.104,.482,.204],rf:[-.183,.425,-.412] },
    // Carry the counter-arm through the reversal in a downward arc.
    // Its elbow pole must stay clear of the line from shoulder to wrist.
    { ...k[5],t:.510,root:[-34,.562,0],hipR:[19,-17,8],spine:[5,-8,-2],chest:[6,-29,-10],neck:[-5,17,-1],head:[8,24,6],
      rh:[-.541,-.148,.114],rb:[-.82,-.545,-.153],re:[.225,-.891,-.215],lh:[.273,.137,.245],lp:[.59,-.81,-.12],
      lf:[.098,.592,.203],lfr:[41,5,-3],rf:[-.171,.267,-.478],rfr:[74,-4,5] },
    { ...k[6],t:beats[3],root:[0,.614,0],hipR:[10,11,6],spine:[2,-4,-4],chest:[-3,-7,-2],neck:[-6,4,1],head:[10,-8,8],
      rh:[-.096,-.035,.46],rb:[.128,-.49,.86],re:[.81,-.47,-.09],lh:[.376,.061,-.152],lp:[.513,-.82,.25],
      lf:[.097,.508,.231],rf:[-.165,.242,-.487],rfr:[75,-6,1] },
    { ...k[6],t:.703,root:[35,.71,0],hipR:[5,12,2],spine:[-4,8,2],chest:[3,29,6],neck:[-7,-11,-2],head:[26,-26,-1],
      rh:[.207,.117,.294],rb:[.903,.089,.417],re:[-.14,-.95,.03],lh:[.451,-.117,-.251],lp:[.66,-.74,.08],
      lf:[.093,.395,.137],lfr:[57,9,5],rf:[-.18,.266,-.512],rfr:[71,-6,0] },
    // Draw the rear leg under her as she descends for the next cut.
    { ...k[7],t:beats[4],root:[60,.696,0],hipR:[13,-9,-2],spine:[7,3,3],chest:[3,6,-1],neck:[-6,5,-3],head:[5,-5,1],
      rh:[-.089,.048,.43],rb:[.09,-.407,.909],re:[-.7,-.7,-.12],lh:[.38,.023,.121],
      lf:[.172,.307,.119],rf:[-.162,.358,-.39] },
    { ...k[8],t:.85,root:[87,.566,0],hipR:[6,-14,11],spine:[4,-6,-4],chest:[2,-25,-12],neck:[-3,8,1],head:[12,23,5],
      rh:[-.535,.143,.14],rb:[-.886,.428,.14],re:[-.26,-.88,-.18],lh:[.227,.139,.209],
      lf:[.187,.39,.283],lfr:[34,5,1],rf:[-.126,.439,-.315],rfr:[55,-8,0] },
    { ...k[8],t:beats[5],root:[120,.31,0],hipR:[6,13,3],spine:[2,-7,-1],chest:[1,-6,-2],neck:[-2,-5,2],head:[9,5,1],
      rh:[-.082,.023,.474],rb:[.118,-.349,.929],re:[.48,-.83,.12],lh:[.326,.022,.159] },
    // Last turn: stretch from the trailing toe to the blade, then snap down.
    { ...k[9],t:1.051,root:[155,.542,0],hipR:[-10,17,-4],spine:[-6,-1,2],chest:[-9,22,8],neck:[6,-14,-5],head:[27,-12,4],
      rh:[.182,.411,.183],rb:[.647,.684,.32],re:[.25,-.8,.31],
      lf:[.152,.516,.23],lfr:[52,4,0],rf:[-.148,.185,-.365],rfr:[68,-8,0] },
    { ...k[10],t:beats[6],root:[180,.392,0],hipR:[9,-8,-1],spine:[3,5,-1],chest:[-3,3,2],neck:[-5,0,1],head:[11,0,-3],
      rh:[-.086,.076,.452],rb:[.116,-.36,.93],re:[-.39,-.923,-.05] },
    { ...k[11],t:1.202,root:[242,.194,0],rh:[-.495,-.037,.149],rb:[-.864,-.283,-.361],re:[.33,-.83,-.28] },
    { ...k[12],root:[360,0,0] },
  ]);
  return { cutin, cutinOrbit, ultFlight, ultStrike, ultB };
}

// Bake once into linearly sampled poses. Match angular speed across the
// unevenly spaced keys without easing every joint to rest at every mark.
export function bakeLunarMotion(clip) {
  const keys = clip.keys, out = [], linear = u => u;
  const slopes = keys.map((key, i) => {
    const a = keys[i-1], b = keys[i+1], m = new Float32Array(key.pose.length);
    if (!a || !b) return m;
    const h = key.t - a.t, k = b.t - key.t;
    for (let j = 0; j < m.length; ++j) {
      const before = (key.pose[j] - a.pose[j]) / h, after = (b.pose[j] - key.pose[j]) / k;
      if (before * after > 0) m[j] = 3 * (h+k) / ((h+2*k)/before + (2*h+k)/after);
    }
    return m;
  });
  for (let i = 0; i < keys.length-1; i++) {
    const a = keys[i], b = keys[i+1], h = b.t - a.t, steps = Math.ceil(100 * h);
    for (let f = 0; f < steps; f++) {
      const u = f / steps, v = 1-u, w = u*u*(3-2*u), pose = new Float32Array(a.pose.length);
      for (let j = 0; j < pose.length; j++)
        pose[j] = a.pose[j] + w*(b.pose[j]-a.pose[j]) + u*v*h*(v*slopes[i][j] - u*slopes[i+1][j]);
      out.push({ t: a.t + u*h, pose, ease: linear });
    }
  }
  out.push({ ...keys[keys.length-1], ease: linear });
  return { ...clip, keys: out, spline: false };
}

// Facial acting and secondary motion use the same clock as the lens. Her
// eyes land first. The shoulder, open lips and hair follow in that order.
function cue(a, b, t) {
  const x = Math.max(0, Math.min(1, (t-a)/(b-a)));
  return x*x*(3-2*x);
}
export function lunarPortrait(h, t, orbit = false) {
  const hush = cue(0,.078,t), open = cue(.165,.266,t);
  const focus = cue(.283,.48,t), turn = cue(.437,.699,t);
  const load = cue(.638,.824,t), rush = cue(.821,.945,t);
  const face = h.studioFace;
  face.eyeOpen = .75*(1-hush) + open - .103*focus - .136*load + .185*rush;
  face.browY = -.21 + .23*hush - .48*cue(.14,.225,t) + .104*focus - .328*load;
  face.browShape = .054 + .178*open - .114*focus + .34*load;
  face.mouthOpen = .29*cue(.158,.274,t)*(1-cue(.288,.39,t)) + .58*cue(.735,.863,t)*(1-cue(.89,.95,t));
  h.gazeAway = 0;
  h.blinkPhase = -1;
  h.blinkT = Math.max(h.blinkT,.6);
  if (h.hair) h.hair.portrait = 1 - cue(.904,.95,t);
  // The longer fabric catches the gust a few frames after the hair.
  for (const layer of h.softs) {
    const age = layer === h.hair ? t : t - .058;
    const lift = cue(.121,.308,age)*(1-cue(.39,.664,age));
    const wind = .31 + 2.1*lift + 1.97*cue(.688,.907,age);
    layer.transport = .984 - .241*focus + .128*load;
    // Fan the long locks beyond the silhouette during extension. Let the
    // ends follow the wrist back only after her head has started to turn.
    const fan=orbit && layer===h.hair ? cue(.039,.078,age)*(1-cue(.105,.163,age)) : 0;
    layer.wind.set((.92-1.45*turn)*wind,(.64+.25*load)*wind-3.1*fan,-1.51*wind-9*fan).applyQuaternion(h.group.quaternion);
    if (orbit && age < .19) {
      const gust = cue(.02,.081,age)*(1-cue(.093,.19,age));
      layer.wind.x -= 3.5*gust*Math.cos(h.group.rotation.y);
      layer.wind.z += 3.5*gust*Math.sin(h.group.rotation.y);
      layer.wind.y += 3.7*gust;
    }
  }
}
