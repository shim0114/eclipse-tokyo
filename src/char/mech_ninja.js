import { S, EM } from './mech_mat.js';
import { loft, finishSkin } from './bodywork.js';
import { Kit } from './mech_geo.js';
import { obsidian } from './obsidian.js';

const A=S.ARMOR,K=S.ARMOR2,T=S.ARMOR3,H=S.GLOW2,L=S.GLOW;
const blade=.804, spur=.605;
// At the flash station the inlaid strip meets the outside of the arm.
// Link the cue to this cross-section, even on the curved shell.
const signal=[571,25,16,2,0,48];
const point=(rig,name)=>rig.bind[rig.index[name]].toArray();

// 翡翠. The sweep of the brow, shoulder and webbed forearm all bend
// towards the same side. A flush receiver replaces the two aerials.
function hood(k){
  const dome=[
    [-112,2,5,74],[-106,26,33,56],[-92,45,56,34,5],[-65,61,82,12,8],
    [-36,77,105,-4,12],[-8,89,121,-10,9],[19,95,131,-13,7],[41,96,132,-14,2],
    [66,91,123,-15],[88,79,108,-17],[108,57,82,-21],[120,31,44,-21],[124,3,6,-19]
  ];
  loft(k,i=>i<2?T:i<9?S.GUN:A,dome,{round:.092,seg:32});
  // Left and right edges rise at different speeds like the parted
  // folds of a hood. The rolled lower lip wraps under the jaw.
  const shell=[
    [-118,2,8,91,0,0,.71],[-111,24,36,65,3,0,.91],[-96,43,60,46,5,0,1.12],
    [-76,55,82,29,12,0,1.30],[-55,68,98,18,14,0,1.42],
    [-36,81,109,11,17,0,1.47],[-22,89,116,6,22,0,1.57],
    [-19,90,119,6,23,0,1.62],[-16,89,117,6,23,0,1.65],
    [-12,87,111,3,23,0,1.64]
  ];
  const fold=(p,i,s,c)=>{
    const top=Math.min(1,i/6);
    p.y+=top*(18*s+7*c*s);
    p.z+=top*12*Math.pow(Math.max(c,0),8);
    p.x+=top*3*c;
  };
  loft(k,i=>i<2?T:i===6?S.GOLD:i>6?K:S.STEEL,shell,{round:.114,seg:36,bend:fold});
  // Deep glass reveals a single edge-lit slit. The slit and its aperture
  // follow the same non-planar curve so their separation stays even.
  const glass=[-19,-12,-7,-4,0,4,7,12,19].map(y=>[y,99,131,-8,13,0,1.52]);
  const scan=(p,i,s,c)=>{
    p.y+=4+16*s-5*Math.pow(Math.max(c,0),12);
    p.z-=Math.pow((i-4)/4,2)*3;
  };
  loft(k,L,glass,{round:.135,seg:44,finish:3,bend:scan});
  const cap=[
    [19,94,128,-10,16,0,1.76,12],[23,101,143,-8,18,0,1.89,12],
    [29,100,142,-8,17,0,2.01,11],[45,101,138,-10,11,0,2.25,9],
    [65,97,130,-15,4,0,2.54,6],[86,87,117,-21,-2,0,2.88,4],
    [104,74,97,-28,-4],[119,56,72,-36,-5],[126,35,44,-41,-4],[129,2,3,-44]
  ];
  loft(k,i=>i===1?T:i===0?K:A,cap,{seg:38,round:.109});
  // A single silver return sweeps over one temple towards the nape.
  k.at([.076,.035,-.037],[-1.17,-.064,-.135],()=>{
    const ear=[[-63,1,2],[-32,18,22,-1],[0,26,38,-5],[29,26,41,-4],[53,23,33,-1],
      [89,19,26,4],[155,9,13,13],[212,.32,.68,21]];
    loft(k,i=>i<2?K:i===3?T:S.STEEL,ear,{seg:16,round:.14});
    loft(k,L,ear.slice(1).map(([y,x,z,f],i)=>[y,x+.68,z+.45,f,0,0,[.01,.08,.12,.11,.07,.05,.001][i]]),
      {seg:6,round:.14,az:1.759});
  });
}

// The long vanes are a single folded fan. Its root rides the shoulder
// suspension. The other side carries only a shallow counterweight.
function vane(k,m) {
  k.scl(m,1,1); k.move(.073,.004,-.029);
  const bell=[[-110,1,1,-40],[-78,32,52,-28],[-32,53,83,-9],
    [15,66,108,12],[45,65,101,10],[66,58,89,7],[78,48,76,4],
    [90,32,51,-5],[97,5,10,-16]];
  loft(k,i=>i===5?T:i<2?K:A,bell,{seg:22,round:.236});
  const lip=bell.slice(2,8).map(([y,w,d,z],i)=>[y,w+1,d+1,z,0,0,[.03,.077,.081,.092,.074,.012][i]]);
  loft(k,L,lip,{seg:6,round:.236,az:1.35,em:EM.THRUST});
  const count=m===1?3:1;
  for(let j=0;j<count;j++)k.at([.013,.016,-.042],[-.78-.19*j,-.05,-.46-j*.19],()=>{
    const len=m===1?1-j*.13:.44;
    const feather=[[-58,9,16,12,0,-3],[4,24,53,12,0,0],[80,28,65,1,0,4],
      [132,25,59,-12,0,7],[204,19,51,-26,0,19],[273,14,38,-28,0,34],
      [331,9,25,-21,0,54],[401,4,11,-3,0,81],[454,.32,.45,18,0,112]];
    const rows=feather.map(([y,x,z,f,r,o])=>[y*len,x,z*.865,f,r,o*len]);
    const curve=(p,i,s,c)=>{p.z+=s*rows[i][2]*.38};
    loft(k,i=>i===2?T:i<2||j===1?K:A,rows,{seg:16,round:.24,bend:curve});
    const bevel=rows.slice(1).map(([y,x,z,f,r,o],i)=>[y,x+1,z+.7,f,r,o,[.01,.19,.28,.28,.26,.21,.13,.01][i]]);
    loft(k,j===0?S.STEEL:T,bevel,{seg:8,round:.24,az:.34,bend:(p,i,...args)=>curve(p,i+1,...args)});
    if(m===1&&j===0)loft(k,L,bevel.slice(0,-1).map(([y,x,z,f,r,o,a])=>[y,x+1.2,z+1.2,f,r,o,a*.32]),
      {seg:6,round:.24,az:.83,bend:(p,i,...args)=>curve(p,i+1,...args),em:EM.THRUST});
  });
}

function link(k,rig,m,side,arm){
  const [prox,hinge,dist,end]=(arm?['uarm','elbow','farm','hand']:['thigh','knee','shin','foot']).map(s=>s+side);
  // Smooth outer link, inset graphite cuff, small half-angle joint.
  k.bone(rig.index[prox]);
  k.along(point(rig,prox),point(rig,dist),len=>{
    k.scl(-m,1,1);
    const profile=arm?[
      [-.21,2,2],[-.186,33,35],[-.108,52,52],[.021,63,63],[.16,55,58],
      [.25,49,51],[.27,50,52],[.50,45,53,2],[.66,42,49,2],[.78,36,41],
      [.81,35,40],[.92,32,33],[1,23,24],[1.07,4,5]
    ]:[
      [-.16,3,4],[-.13,52,59,-4],[-.05,72,81,-9],[.047,80,90,-9],[.16,82,94,-6],
      [.217,81,95,-2],[.23,80,95,-1],[.46,73,86,4],[.64,60,75,7],[.81,49,56,6],
      [.83,48,56,6],[.91,42,50,3],[1.01,35,37],[1.08,3,5]
    ];
    const rows=profile.map(([t,x,z,f=0])=>[t*len*1000,x,z,f,0,0,Math.PI,-x*.14]);
    loft(k,i=>i===5||i===9?T:i<5||i>9?K:A,rows,{seg:22,round:.135});
    const facet=rows.slice(2,10).map(([y,x,z,f],i)=>[y,x+[0,5,10,11,11,7,4,0][i],z+1,f,0,0,[.06,.41,.58,.61,.58,.44,.29,.017][i],-x*.14]);
    loft(k,i=>i===2?T:K,facet,{az:1.16,round:.135,seg:12});
    if(!arm)loft(k,H,facet.slice(2,7).map(([y,x,z,f,,,a,b])=>[y,x+1,z+1,f,0,0,a*.088,b]),{az:1.29,seg:6});
  });
  k.bone(rig.index[hinge]);
  k.at(point(rig,dist),null,()=>{
    if(!arm)k.scl(1.24,1.3,1.38);
    loft(k,i=>i===2?T:S.FRAME,[[-41,6,9],[-26,30,27],[-9,34,32],[2,35,34],[18,32,29],[34,22,23],[42,2,3]],{seg:16});
  });
  k.bone(rig.index[dist]);
  k.along(point(rig,dist),point(rig,end),()=>{
    k.scl(-m,1,1);
    // Keep the striking point on the animation axis. The right blade
    // bows between the gauntlet and the tip. A short crescent on the
    // non-striking side flows into the forearm and doubles as a rudder.
    const sweep=m===1?[
      [263,30,36,0,0,5],[298,32,36,0,0,15],[347,34,32,-3,0,37],
      [410,29,24,-18,0,76],[497,14,11,-52,0,132],[557,.45,.5,-99,0,154]
    ]:[
      [263,30,35],[307,38,29,1,0,9],[424,33,21,1,0,37],
      signal,[721,16,7,2,0,34],[blade*1000,.45,.5]
    ];
    const rows=arm?[
      [-12,14,17],[6,33,38],[26,39,42],[63,47,51,-3,6,4],[104,53,57,-6,8,6],
      [144,52,54,-6,5,6],[192,45,48,-4,3,4],[242,32,38],[258,30,36],
      ...sweep
    ]:[
      [-16,24,29],[6,41,45],[33,48,53,-5],[79,56,66,-12,4,2],[121,59,74,-16,8,4],
      [165,58,73,-16,5,3],[210,52,64,-12,4,1],[273,40,50,-5],[287,38,47,-3],
      [292,37,46,-3],[314,35,42,-1],[364,30,34],[443,22,25],[556,8,9],[spur*1000,.46,.5]
    ];
    loft(k,i=>i===8?S.GOLD:i<3||i>8?K:A,rows,{seg:22,round:.242});
    // A polished arris travelling the full length outlines the spire
    // against black glass; the internal light stops short of the point.
    const bevel=rows.slice(4).map(([y,x,z,f=0,r=0,o=0],i)=>
      [y,x+.43,z+[.2,2,4,5,5,5,5,4,3,1,.01][i],f,r,o,[.02,.23,.34,.4,.41,.44,.419,.346,.23,.15,.019][i]]);
    loft(k,i=>i<2?A:T,bevel,{seg:10,round:.242});
    const pipe=bevel.slice(1,-1).map(([y,x,z,c,r,o],i)=>[y,x+.25,z+.8,c,r,o,[.003,.052,.082,.093,.091,.078,.06,.035,.003][i]]);
    loft(k,arm?L:H,pipe,{seg:6,round:.242,em:arm?EM.WEAPON:EM.THRUST});
    if(arm){
      const edge=rows.slice(6).map(([y,x,z,f=0,r=0,o=0],i)=>
        [y,x+1.32,z+.9,f,r,o,[.016,.23,.26,.33,.45,.59,.64,.57,.01][i]]);
      loft(k,S.STEEL,edge,{seg:12,az:-1.57,round:.242});
    }
    // The swept casing rises behind the joint, then melts into the edge.
    const fin=arm?[
      [-139,.5,1,-102,0,39],[-95,6,15,-89,0,39],[-23,15,32,-64,0,41],
      [54,24,48,-34,0,39],[121,25,49,-15,0,38],[186,17,34,-4,0,36],[258,1,3,0,0,24]
    ]:[
      [-69,.5,1,-111,0,48],[-30,7,17,-99,0,48],[41,14,27,-79,0,47],
      [107,24,52,-39,0,41],[172,25,53,-22,0,42],[227,13,39,-12,0,42],[334,1,2,0,0,26]
    ];
    loft(k,i=>i===2?T:K,fin,{seg:16,round:.28});
    loft(k,L,fin.slice(1,-1).map(([y,x,z,f,,o],i)=>[y,x+1,z+1,f,0,o,[.012,.22,.25,.144,.005][i]]),{seg:8,az:1.41,round:.28});
  });
}

function airframe(rig){
  const k=new Kit(707), I=rig.index;
  obsidian(k,'ninja',rig,n=>point(rig,n),hood);
  k.at(point(rig,'hips'),null,()=>{
    const hull=[[-104,2,3,16],[-79,58,57,10,12],[-34,118,81,-5,20],[1,137,99,-8,14],
      [29,134,99,-8,14],[57,113,89,-7,12],[83,97,81,-6,8],[117,88,72,-4],
      [137,89,73,-4],[157,93,76,-4],[192,106,81,-3],[223,109,85,2],[248,89,72],[271,3,8]];
    const skin=i=>i<5?[I.hips]:i<8?[I.hips,I.spine,(i-4)/3]:i<10?[I.spine,I.bellows,(i-7)/3]:[I.bellows,I.chest,Math.min(1,(i-10)/2)];
    loft(k,i=>i===4||i===8?T:i<5?A:K,hull,{skin,round:.16,seg:26});
    k.bone(I.hips);
    loft(k,i=>i===2?T:K,[[-91,2,7,44],[-57,41,26,57],[-12,68,30,67],
      [3,72,31,69],[37,65,29,65],[65,19,17,57]],{round:.206});
    for(const m of [1,-1])k.at(null,null,()=>{
      k.scl(m,1,1);
      loft(k,i=>i===1?T:A,[[-236,.6,1,-72,0,202],[-130,12,35,-44,0,181],[-42,25,62,-18,0,145],
       [27,28,75,-18,0,129],[81,12,37,-17,0,127],[126,1,2,-33,0,129]],{round:.2});
      loft(k,T,hull.slice(5,12).map(([y,x,z,f],i)=>[y,x+3,z+3,f,0,0,[.01,.09,.14,.16,.18,.169,.09][i]]),{skin:i=>skin(i+5),az:.72,seg:8});
    });
  });
  for(const m of [-1,1]){
    const sd=m===1?'L':'R';
    k.bone(I['clav'+sd]);
    k.along(point(rig,'clav'+sd),point(rig,'uarm'+sd),length=>{
      loft(k,K,[[0,39,46],[length*560,48,50],[length*1000,39,38]],{seg:16});
    });
    k.bone(I['vane'+sd]);
    k.at(point(rig,'vane'+sd),null,()=>vane(k,m));
    link(k,rig,m,sd,true);link(k,rig,m,sd,false);
  }
  return {geo:finishSkin(k),tip:[0,blade,0],base:[0,.21,0]};
}

export const NINJA={
  armor:[.017,.055,.106],joint:[.008,.007,.011],glow:[.039,.883,.68],trim:[.184,.268,.339],scale:1.04,
  airframe,
  init(o){
    // Use the forearm mount for the parry flare. Its tip is the final
    // ring of the same shell, even at maximum reach on a dash.
    const arm=o.rig.b('farmR');
    arm.add(o.weapon);o.weapon.position.set(0,0,0);
    o.weapon.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),o.rig.b('handR').position.clone().normalize());
    const [y,,radius,z,,x]=signal;
    o.flashLocal=new THREE.Vector3(x,y,z+radius+4.8).multiplyScalar(.001);
    o.handBasisInv=null;
    o.blob.scale.set(.54,.43,1);
  },
  post(o){
    // The left bank opens on the delayed second blow and folds back
    // during recovery. The rig has already set the base angle this frame.
    o.rig.b('vaneL').rotation.x+=o.gripAmount*.33;
    o.inst.emis.z=1.16+.28*Math.cos(o.servoTime*3.1)+o.chargeLevel;
  }
};
