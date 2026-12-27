// A stroke is timed from its contact frame. Negative time is played over the
// telegraph by DuelPresence, so the feet can leave before the root accelerates.
// The four schools have different balance, hand paths, and timing.
const beats = {
 waterThrust: .116, waterCut: .112, waterReturn: .112, waterIai: .134,
 scarletCut: .15, scarletReturn: .15, scarletThrust: .15, scarletBreak: .205,
 powerCleave: .14, powerBack: .14, powerOverhead: .20, powerSlam: .34,
 astralCut: .14, astralReturn: .14, astralThrust: .14,
};
const lerp=(a,b,u)=>a+(b-a)*u;

// Shizuru draws the free hand forward, then unfolds the two arms in
// opposition. The blade direction is expressed in the rotating chest frame.
function point(base){
 return [
  {t:0,hip:[-.042,-.175,-.086],hipR:[8,-26,4],spine:[-1,5,-1],chest:[-2,-9,-4],neck:[0,10,0],head:[-6,18,2],
    rh:[-.24,.105,.043],rb:[.51,.085,.86],rp:[-.69,-.14,-.75],lh:[.16,.068,.32],lhr:[-22,14,-32],
    lf:[.075,.206,.175],lfr:[14,6,0],rf:[-.095,.117,-.205],rfr:[5,-12,0],clavR:[0,-12,6]},
  {t:.035,hip:[-.026,-.143,-.025],hipR:[11,-10,3],spine:[2,3,-1],chest:[-2,-16,-5],neck:[-3,8,0],head:[-8,15,1],
    rh:[-.215,.14,.127],rb:[.39,.175,.91],rp:[-.82,-.21,-.63],lh:[.26,.055,.244],lhr:[-16,2,-39],
    lf:[.08,.255,.273],lfr:[5,4,0],rf:[-.095,.145,-.294],rfr:[22,-12,0],clavR:[0,-7,4]},
  {t:.073,hip:[.008,-.133,.081],hipR:[14,2,-2],spine:[2,4,0],chest:[2,-3,-5],neck:[-5,-1,0],head:[-11,-3,5],
    rh:[-.147,.152,.355],rb:[-.048,.32,.94],rp:[-.92,-.38,-.26],lh:[.346,.012,.034],lhr:[-12,9,-48],
    lf:[.087,.188,.448],lfr:[-13,2,0],rf:[-.095,.195,-.383],rfr:[38,-12,0],clavR:[0,9,-4],clavL:[0,9,3]},
  {t:.116,hip:[.038,-.214,.205],hipR:[16,6,-3],spine:[4,4,1],chest:[7,9,-3],neck:[-8,-6,1],head:[-15,-12,3],
    rh:[-.164,.183,.492],rb:[-.321,.446,.836],rp:[-.64,-.65,-.36],lh:[.362,-.033,-.222],lhr:[5,12,-69],
    lf:[.083,.115,.506],lfr:[0,3,0],rf:[-.095,.202,-.382],rfr:[45,-12,0],clavR:[0,19,-5],clavL:[0,16,4]},
  {t:.157,hip:[.046,-.236,.22],hipR:[18,7,-3],spine:[4,4,1],chest:[8,10,-2],neck:[-9,-7,1],head:[-16,-14,2],
    rh:[-.164,.178,.483],rb:[-.337,.49,.804],rp:[-.67,-.62,-.35],lh:[.359,-.049,-.279],lhr:[9,16,-76],
    lf:[.083,.115,.506],lfr:[0,3,0],rf:[-.095,.202,-.382],rfr:[46,-12,0],clavR:[0,18,-4],clavL:[0,18,4]},
  {t:.219,hip:[.032,-.185,.148],hipR:[11,1,-1],spine:[4,3,0],chest:[6,8,-2],neck:[-6,-5,0],head:[-13,-7,1],
    rh:[-.182,.13,.377],rb:[-.195,.302,.933],lh:[.335,-.132,-.16],lhr:[8,13,-58],
    lf:[.083,.115,.506],lfr:[0,3,0],rf:[-.095,.223,-.259],rfr:[36,-10,0],clavR:[0,8,0]},
  {t:.309,hip:[.004,-.103,.035],hipR:[7,-11,0],chest:[2,-4,-2],neck:[-4,3,0],head:[-7,7,0],
    rh:[-.22,.021,.192],rb:[.21,.126,.97],lh:[.278,-.083,.08],lf:[.078,.177,.34],lfr:[12,3,0],rf:base.rf},
  {t:.40},
 ];
}

function arc(name,def,hit){
 const b=def.base, sky=name.startsWith('astral'), heavy=name.startsWith('power');
 const water=name.startsWith('water'), rev=/Return|Back/.test(name), dir=rev?-1:1;
 const drop=/Overhead|Break/.test(name), thrust=name.endsWith('Thrust'), iai=name==='waterIai';
 const turn=thrust?12:drop?5:heavy?40:sky?24:30;
 const {wind,end}=def;
 const lean=drop?39:heavy?25:sky?6:thrust?21:15;
 const dip=drop?.265:heavy?.217:sky?.068:thrust?.197:.166;
 const stride=drop?.47:heavy?.475:sky?.15:thrust?.472:.409;
 const clock=(u)=>hit*u;
 const free=water||sky;
 function body(t, x, y, z, pitch, pelvis, chest, roll, hand, blade, off, feet, lift, shoulder){
   const twist=pelvis+chest;
   return {t,hip:[x,y,z],hipR:[pitch*.52,pelvis,roll*.38],spine:[pitch*.16,chest*.23,roll*.19],
    chest:[pitch*.32,chest*.77,roll*.43],neck:[-pitch*.29,-twist*.29,-roll*.28],head:[-pitch*.57-2,-twist*.56,-roll*.48],
    rh:hand,rb:blade,lh:free?off:b.lh,clavR:[0,shoulder,-shoulder*.24],clavL:[0,free?shoulder*.67:-shoulder*.55,shoulder*.22],
    lhr:free?[10,8,-33-shoulder*1.4]:[0,0,0],root:[0,sky?lift:0,0],
    lf:[b.lf[0],feet[0],feet[1]],rf:[b.rf[0],feet[2],feet[3]],lfr:[feet[4],4,0],rfr:[feet[5],-12,0]};
 }
 const launch=body(0,-.037*dir,sky?-.035:heavy?-.191:-.146,-.064,sky?-7:10,-turn*.66*dir,-turn*.86*dir,dir*6,
    wind.rh,wind.rb,[.232,.088,.255],sky?[.16,.05,.20,-.14,16,26]:[.153,.17,.115,b.rf[2],8,5],.175,-10*dir);
 const coil=body(clock(.37),-.018*dir,sky?-.019:drop?-.078:heavy?-.162:-.122,-.027,drop?-17:sky?-11:9,-turn*.33*dir,-turn*dir,dir*8,
    drop?[-.062,.435,.039]:thrust?[-.183,.132,.131]:iai?[-.08,-.14,.104]:rev?[.188,.046,.29]:heavy?[-.246,.115,.125]:[-.263,.174,.12],
    drop?[.02,.52,-.85]:thrust?[.236,.18,.95]:iai?[.955,.06,-.287]:rev?[.854,.094,.51]:heavy?[-.87,.12,.473]:[-.823,.437,.36],
    [.319,.125,.154],sky?[.157,.08,.221,-.153,25,39]:[.221,stride*.60,.164,-.303,8,28],.217,-5*dir);
 const pass=body(clock(.714),.003,sky?-.034:-dip*.72,.065,drop?1:lean*.62,turn*.28*dir,-turn*.33*dir,dir*2,
    drop?[-.035,.351,.303]:thrust?[-.129,.123,.327]:iai?[-.228,-.053,.28]:rev?[.024,.046,.37]:[-.126,.094,.378],
    drop?[.008,.931,.365]:thrust?[.025,.26,.966]:iai?[.019,.18,.985]:rev?[.426,.163,.89]:[-.408,.26,.876],
    [.343,.066,.016],sky?[.185,.124,.208,-.172,31,42]:[.174,stride*.97,.18,-.345,-10,38],.181,7*dir);
 const h=thrust?[-.123,.171,.453]:drop?[-.047,-.065,.392]:iai?[-.214,.059,.387]:rev?[-.196,.087,.389]:[.032,.008,.398];
 const d=thrust?[-.206,sky?.142:.365,.91]:drop?[-.14,.455,.88]:iai?[-.82,.158,.55]:rev?[-.405,.249,.881]:[.46,.092,.883];
 const f=sky?[.18,.15,.19,-.164,33,42]:[.115,stride,.19,-.346,0,39];
 const strike=body(hit,.031*dir,-dip,sky?.074:.14,lean,turn*.49*dir,turn*.46*dir,-dir*5,
    h,d,[.339,-.078,-.145],f,.104,13*dir);
 const follow=body(hit+(end.t-hit)*.82,.042*dir,-dip-.014,sky?.093:.159,lean+3,turn*.58*dir,turn*.82*dir,-dir*7,
    thrust?h:drop?[-.024,-.124,.345]:end.rh,thrust?d:drop?[-.153,.511,.84]:end.rb,[.314,-.121,-.212],f,.091,16*dir);
 const rec=body(lerp(end.t,def.dur,.45),.012*dir,-dip*.73,.076,lean*.51,turn*.18*dir,turn*.52*dir,-dir*4,
    thrust?[-.168,.059,.293]:drop?[-.09,-.082,.26]:(rev||iai)?[-.295,.01,.14]:[.128,-.113,.251],
    thrust?[.051,.123,.99]:drop?[.06,.157,.978]:(rev||iai)?[-.864,.05,.497]:[.84,-.086,.54],[.286,-.12,-.042],
    sky?[.176,.1,.158,-.09,16,24]:[.166,stride*.80,.131,b.rf[2],10,12],.164,5*dir);
 return [launch,coil,pass,strike,follow,rec,{t:def.dur}];
}

// Unevenly spaced keys need time-aware tangents. A component at an extremum
// stops, but a component moving through the same key keeps its velocity.
// Bake once into linear samples; the player's animator is unchanged.
export function refineStrike(clip){
 if (!beats[clip.name]) return clip;
 const k=clip.keys, out=[];
 const slopes=k.map((p,i)=>p.pose.map((v,j)=>{
   const a=k[i-1], b=k[i+1];
   if(!a||!b)return 0;
   const m=(v-a.pose[j])/(p.t-a.t), n=(b.pose[j]-v)/(b.t-p.t);
   return m*n<=0?0:2*m*n/(m+n);
 }));
 for(let i=0;i<k.length-1;i++){
   const a=k[i], b=k[i+1], h=b.t-a.t, n=Math.ceil(h*90);
   for(let j=0;j<n;j++){
     const u=j/n, v=1-u, q=u*u*(3-2*u);
     const pose=a.pose.map((x,c)=>lerp(x,b.pose[c],q)+h*u*v*(v*slopes[i][c]-u*slopes[i+1][c]));
     out.push({t:a.t+h*u,pose,ease:linear});
   }
 }
 out.push({...k[k.length-1],ease:linear});
 clip.keys=out; clip.spline=false; clip.contact=beats[clip.name]; return clip;
}
const linear=t=>t;
export function choreograph(name,def){
 const hit=beats[name];
 if(!hit || name==='powerSlam')return def.keys;
 return name==='waterThrust'?point(def.base):arc(name,def,hit);
}
