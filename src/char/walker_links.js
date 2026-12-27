// Tsuchigumo. The bearing centres, load paths and shin settle are the
// same in the full-sized rig and in the scaled-down title turntable.
import {S,EM} from './mech_mat.js';
import {shell,spindle,cap,lamp} from './shell.js';

const A=S.ARMOR,C=S.ARMOR2,T=S.ARMOR3,W=S.STEEL,D=S.FRAME,B=S.GUN;
const pi=Math.PI, sides=[-1,1];
const bell=(k,slot,r,rows,seg=16)=>shell(k,slot,rows.map(([a,b])=>[r*a,r*b]),{curve:0,seg});

// Flanged hub. The outer lock ring, gasket and four countersunk seats
// turn with the axle. Both the wing and the ground units share this part.
export function axle(k,r,seat){
 k.at([0,seat*r,0],null,()=>{
  k.scl(r);
  shell(k,i=>i===1?W:i===3?B:T,[[-.047,.445],[.009,.461],[.042,.402],[.043,.234],[.021,.21],[.024,.006]],{seg:14,curve:0});
  if(globalThis.window?.__G?.qname==='low')return;
  for(let j=0;j<4;j++)k.at(null,[0,j*pi*.5+pi*.25,0],()=>{
   k.slot(B).lathe([[.054,.044],[0,.044]],{seg:6,pos:[0,0,.329]});
  });
 });
}
function bearing(k,y,r){
 // Both sides of a leg can be seen as it turns. Two stepped collars turn
 // over a dark drum, with a sealed bearing on the outer faces.
 k.at([0,y,0],[0,0,pi/2],()=>{
  bell(k,i=>i===1||i===5?W:D,r,[[-.76,.6],[-.73,.91],[-.6,.928],[-.54,.998],[.54,.998],[.6,.928],[.73,.91],[.76,.6]],18);
  for(const m of sides){
   k.at(null,m>0?null:[pi,0,0],()=>{
    bell(k,i=>i===0?C:i===1?W:B,r,[[.7,.87],[.84,.83],[.86,.69],[.85,.617],[.898,.356]],16);
    axle(k,r,.909);
   });
  }
 });
}

export function walkerLimb(k,bones,i,lengths){
 const h=lengths[0]*.5, u=lengths[1]*.5, v=lengths[2]*.5,front=i<2;
 k.bone(bones.i('cx'+i));
 bearing(k,-h,.382);
 shell(k,j=>j===3?W:B,[[-h,.238],[-.258,.271],[-.215,.31],[.16,.313],[.194,.306],[.231,.237],[h,.213]],{seg:14,curve:.16});
 // Outboard fairing over the carrier. Split the return so the frame
 // stays visible around the shoulder as the foot swings back.
 shell(k,j=>j===0?C:A,[[-.433,.353,.21,-.206],[-.221,.418,.266,-.203],[.127,.352,.233,-.229],[.317,.202,.108,-.245],[.428,.01,.01,-.239]],{seg:14,curve:.29});
 k.bone(bones.i('up'+i));
 bearing(k,-u,.403);
 spindle(k,D,[0,-u,0],[0,u,0],.204,.179,10);
 for(const m of sides){
  shell(k,j=>j===3?W:C,[[-u+.13,.101,.174,.018,m*.19],[-u+.36,.137,.241,.02,m*.205],
   [.05,.106,.177,.072,m*.219],[u-.432,.094,.193,.076,m*.245],
   [u-.372,.095,.205,.074,m*.254],[u-.084,.082,.193,.02,m*.24]],{seg:10,curve:.28});
  // Full-length tension rods visible within the dark opening below each
  // satin cover. The lower return stays clear of the piston rod.
  spindle(k,W,[m*.251,-u+.32,.175],[m*.239,u-.278,.162],.045,.036,8);
  spindle(k,B,[m*.251,-u+.314,.175],[m*.246,.054,.169],.071,.061,10);
 }
 const plate=[[-u+.122,.19,.152,-.139],[-u+.31,.372,.265,-.203],[-u+.468,.426,.283,-.214],
    [-.372,.394,.242,-.266],[.075,.336,.217,-.259],[.39,.241,.19,-.249],[.626,.132,.122,-.213],[.76,.009,.017,-.202]];
 shell(k,j=>j===0?B:j===1?W:A,plate,{seg:18,curve:.21});
 shell(k,B,plate.slice(1,-1).map(([y,x,z,d])=>[y,x+.01,z+.009,d]),{seg:6,curve:.21,start:pi-.21,span:.42,finish:1});
 shell(k,T,plate.slice(2,-2).map(([y,x,z,d])=>[y,x+.014,z+.012,d]),{seg:6,curve:.21,start:pi-.057,span:.114,em:EM.SENSOR});
 shell(k,j=>j===1?W:C,[[u-.72,.138,.106,-.144],[u-.516,.271,.242,-.155],
   [u-.459,.294,.253,-.138],[u-.194,.331,.296,-.113],[u+.04,.254,.293,-.064]],{seg:13,curve:.24});
 k.bone(bones.i('lo'+i));
 k.at(null,[pi,0,0],()=>{
   if(front)k.scl(1.069,1,1.069);
   bearing(k,-v,.439);
   shell(k,j=>j===4?W:j===5?B:D,[[-v,.205,.181],[-v+.284,.275,.275],[-v+.657,.261,.26,.026],
    [-.324,.176,.204,.056],[.126,.191,.211,.045],[.188,.173,.207,.04],[.693,.126,.143,.021],
    [1.158,.118,.116,-.039],[v-.097,.082,.077,-.03],[v,.026,.034]],{seg:14,curve:.19});
   for(const m of sides){
    spindle(k,W,[m*.176,-v+.226,.212],[m*.098,.848,.089],.047,.032,8);
    spindle(k,C,[m*.175,-v+.224,.214],[m*.158,-.662,.186],.088,.064,8);
   }
   // A swept leading edge and two different trailing edges. The ankle has
   // a visible break before the separate dark ceramic foot.
   const scale=front?1.15:1;
   const shin=[[-v+.094,.164,.19,-.165],[-v+.308,.322,.282,-.214],[-v+.612,.364,.33,-.255],
     [-.776,.327,.309,-.262],[-.253,.258,.268,-.253],[.083,.215,.242,-.252],
     [.566,.147,.163,-.221],[1.014,.095,.102,-.162],[1.34,.018,.026,-.09]].map(([y,x,z,d])=>[y,x*scale,z*scale,d]);
   shell(k,j=>j===0?W:j===7?B:j>=5?T:A,shin,{seg:22,curve:.205});
   // Two access panel joints follow the actual bevel all the way round.
   for(const j of [2,5]){
    const [h,w,z,d]=shin[j];
    shell(k,j=>j===1?D:T,[[h-.021,w+.008,z+.008,d],[h-.013,w+.009,z+.009,d],
     [h+.009,w+.009,z+.009,d],[h+.016,w+.007,z+.007,d]],{seg:22,curve:.205});
   }
   for(const m of sides){
    const seam=shin.slice(1,-1).map(([y,x,z,d])=>[y,x+.007,z+.007,d]);
    shell(k,B,seam,{start:m*1.841-.152,span:.304,seg:6,curve:.205,finish:1});
    shell(k,T,seam.slice(1,-1).map(([y,x,z,d])=>[y,x+.005,z+.005,d]),{start:m*1.85-.047,span:.094,seg:6,curve:.205,em:EM.SENSOR});
   }
   shell(k,j=>j===2?W:B,[[.649,.079,.101,.024],[.827,.145,.18,.028],[.996,.161,.19,.026],
    [1.04,.154,.19,.024],[1.302,.127,.146,.018],[v-.091,.089,.109,.012],[v,.018,.034]],{curve:.28,seg:12});
   for(const m of sides)shell(k,j=>j===0?W:C,[[1.043,.051,.089,.023,m*.112],[1.216,.067,.117,.051,m*.143],
     [1.445,.036,.076,.089,m*.119],[v-.022,.008,.017,.057,m*.086]],{curve:.19,seg:8});
 });
 // The sleeve and the moving rod are separate bones, authored along
 // positive local Y. They meet beneath the knee, between the two links.
 k.bone(bones.i('sleeve'+i));
 cap(k,D,[0,0,0],.168,.119,.107,9);
 shell(k,j=>j===2||j===5?W:j===1?C:B,[[0,.078],[.061,.115],[.148,.115],[.167,.114],[.404,.102],[.46,.117],[.495,.122],[.526,.082]],{curve:0,seg:10});
 k.bone(bones.i('guide'+i));
 spindle(k,W,[0,0,0],[0,.75,0],.057,.057,9);
 spindle(k,D,[-.163,0,0],[.163,0,0],.085,.085,9);
}

const edge=new THREE.Vector3(), z=new THREE.Vector3(), y=new THREE.Vector3(), basis=new THREE.Matrix4();
export function flexKnee(l,hip,knee,foot,axis){
 const sleeve=l.sleeve,guide=l.guide;
 // Three world-space joints supply both ends of the moving support.
 // Clamp only the extension, leaving both radial dimensions untouched.
 sleeve.position.lerpVectors(knee,hip,.438);
 guide.position.lerpVectors(knee,foot,.385);
 y.subVectors(guide.position,sleeve.position);
 const span=y.length();
 if(span<.0001)return;
 y.multiplyScalar(1/span);
 z.crossVectors(axis,y).normalize();
 edge.crossVectors(y,z);
 sleeve.quaternion.setFromRotationMatrix(basis.makeBasis(edge,y,z));
 guide.quaternion.setFromRotationMatrix(basis.makeBasis(edge,y.negate(),z.negate()));
 const travel=Math.min(1.6,span);
 sleeve.scale.y=travel;
 guide.scale.y=(span-.49*travel)/.75;
}

export function facetedEye(k,pos,r,slot=S.LENS,em=EM.SENSOR){
 k.at(pos,[pi/2,0,0],()=>{
  k.scl(r);
  bell(k,i=>i===1?W:i===3?W:D,1,[[-.325,.832],[-.098,.997],[-.041,1],[.06,.884],[.048,.781],[.016,.688]],20);
  shell(k,B,[[-.027,.792],[.067,.592],[.122,.303],[.137,.004]],{curve:0,seg:20,finish:1});
  shell(k,slot,[[.069,.621],[.085,.538]],{curve:0,seg:18,em});
  cap(k,slot,[0,.134,0],.192,.038,.193,10,em);
 });
}
