import { rubyCut } from './bloodstone.js';
// Small-scale relief, shared by the jewellery on the head and the embroidered
// emblems on each costume. All measurements in bind metres.
import { Atelier, grid, tube } from './rival_atelier.js';
import { threads, couture } from './rival_materials.js';
const PI=Math.PI, TAU=PI*2, {sin,cos}=Math;
export function setting(k,w) {
  const line=(p,r=.0015,id=4,closed=false,n=0)=>k.add(tube(p,r,closed,n||Math.max(8,p.length*2)),id,w);
  const gem=([x,y,z],r,h=1.38,id=5)=>{
    const ruby=k.uniforms?.uKind?.value===1 && id===5;
    const g=ruby?rubyCut(true).scale(r,r,r):new THREE.OctahedronGeometry(r);
    g.scale(.78,h,ruby?.73:.51).rotateY(ruby?0:.46).translate(x,y,z);
    k.add(g,id,w);
    if(r>.005)line([[x,y+r*h,z],[x-r*.80,y,z],[x,y-r*h,z],[x+r*.80,y,z]],r*.088,4,true,16);
  };
  const leaf=(p,q,width,bow,slot,depth=.003,rib=false)=>{
    const [x,y,z]=p,dx=q[0]-x,dy=q[1]-y,dz=q[2]-z,l=Math.hypot(dx,dy)||1;
    const at=(u,v)=>{
      const b=sin(PI*v),t=u*2-1;
      const offset=bow*b+width*t*Math.pow(Math.max(.001,b),.78)*(.78+.45*v);
      return [x+v*dx-dy/l*offset,y+v*dy+dx/l*offset,z+v*dz+depth*b*(1.45-Math.abs(t))];
    };
    k.add(grid(10,4,at),slot,w);
    if(rib)line([.04,.23,.50,.73,.96].map(t=>at(.5,t)),Math.min(.0016,width*.085));
  };
  const flower=([x,y,z],r,id=7,count=7)=>{
    for(let j=0;j<count;j++){
      const a=TAU*j/count+.29;
      leaf([x,y,z],[x+cos(a)*r,y+sin(a)*r,z+r*.11],r*.26,r*.13,id,r*.23);
    }
    for(let j=0;j<5;j++){
      const a=TAU*j/5;
      leaf([x,y,z+r*.25],[x+cos(a)*r*.67,y+sin(a)*r*.67,z+r*.39],r*.17,r*.14,id===7?5:1,r*.12);
    }
    k.ball([x,y,z+r*.51],[.157*r,.157*r,.118*r],4,w);
  };
  const star=([x,y,z],r,slot=4)=>{
    for(let j=0;j<4;j++){
      const a=j*PI*.5;
      leaf([x,y,z],[x+r*.81*sin(a),y+r*1.27*cos(a),z],r*.133,0,slot,r*.08);
    }
    gem([x,y,z+r*.11],r*.29,1.28);
  };
  return {line,gem,leaf,flower,star};
}

// Cupped and slightly ruffled, with glints along the turned-back edges.
// These petals are local to Tsubaki's comb. Costume embroidery keeps the
// flat, radially arranged flower from setting().
function camellia(k,w,line,[x,y,z],r){
  for(let layer=0;layer<3;layer++){
    const count=7-layer;
    const scale=r*(1-.225*layer);
    for(let j=0;j<count;j++){
      const angle=TAU*j/count+layer*.81;
      const petal=(u,v)=>{
        const a=angle+.35*v+(u-.5)*(1.26+.42*v);
        const d=scale*(.12+.88*v)*(1-.23*(u*2-1)**2+.04*sin(PI*4*u+angle));
        const fold=scale*(.22*sin(PI*v)+.10*v+.24*v*(u*2-1)**2);
        return [x+cos(a)*d,y+sin(a)*d,z+layer*.17*r+fold+.32*cos(a)*d];
      };
      k.add(grid(5,8,petal),layer===1?5:7,w,true);
      if(layer===0||layer===2)line([.22,.39,.56,.72,.89].map(u=>petal(u,1)),r*.016,4,false,7);
    }
  }
  for(let j=0;j<7;j++){
    const a=TAU*j/7;
    k.ball([x+r*.135*cos(a),y+r*.135*sin(a),z+r*.56],[r*.063,r*.063,r*.072],4,w);
  }
  k.ball([x,y,z+r*.555],[r*.102,r*.102,r*.102],5,w);
}

export function addRivalOrnaments(h,kind) {
  const w=()=>[[0,0,0,0],[1,0,0,0]];
  const k=new Atelier(h.rig,h.pal,couture,threads(h.pal,kind),kind+'-head-regalia');
  const {line,gem,leaf,flower,star}=setting(k,w);
  for(const s of [-1,1]) {
    const x=s*.095;
    const stud=[s*.086,1.583,-.009];
    k.ball(stud,[.0052,.0054,.0043],4,w);
    line([stud,[x,1.572,-.004],[x,1.544,-.002]],.00118);
    gem([x,1.534,-.002],.007,1.92);
    if(kind==='crimson') {
      // A lacquered hair fork passes through the high chignon. On one temple
      // a pair of camellias are held by slim swept leaves of gilt.
      line([[s*.04,1.704,-.087],[s*.083,1.74,-.071],[s*.138,1.794,-.060]],.0026);
      leaf([s*.063,1.726,-.082],[s*.149,1.811,-.059],.010,s*-.008,4,.004);
      leaf([s*.074,1.709,-.076],[s*.145,1.759,-.047],.009,s*-.013,3,.004,true);
      // Hollow pin head and short enamel inset.
      line([[s*.095,1.765,-.066],[s*.113,1.797,-.066],[s*.15,1.814,-.058],[s*.139,1.784,-.057],[s*.117,1.768,-.054]],.0016);
      gem([s*.129,1.791,-.053],.006,1.55);
      if(s<0){
        for(let j=0;j<3;j++){
          const end=1.574+j*.020;
          const x=-.099-.009*j;
          line([[-.089,1.688,.059],[x,1.64,.061],[x-.004,end,.052]],.00094);
          gem([x-.004,end,.052],.0051,1.84);
          for(let m=1;m<4;m++){
            const t=m*.24;
            k.ball([x-.004*t,1.64+(end-1.64)*t,.061-.009*t],[.0023,.0027,.0023],m===2?1:4,w);
          }
          leaf([-.074,1.690,.061],[-.119+j*.023,1.751+j*.007,.052],.007,.009,4);
        }
        leaf([-.079,1.686,.072],[-.151,1.706,.025],.012,-.008,3,.007,true);
        leaf([-.082,1.677,.071],[-.148,1.666,.043],.009,-.011,4,.007);
        camellia(k,w,line,[-.081,1.693,.085],.037);
        flower([-.109,1.663,.071],.016,1,5);
        flower([-.066,1.728,.059],.011,1,5);
      }else{
        // A pair of short crossing hairpins echoes the large fork.
        line([[.054,1.688,.095],[.072,1.680,.08],[.094,1.670,.057]],.00135);
        line([[.059,1.667,.095],[.074,1.678,.08],[.087,1.69,.056]],.00135);
        flower([.075,1.678,.083],.010,1,5);
      }
    }
    if(kind==='naval'){
      // Mother-of-pearl kingfisher comb and waterfall of fine hanging beads.
      line([[s*.064,1.704,.072],[s*.094,1.672,.057],[s*.109,1.620,.040]],.0024);
      const root=[s*.082,1.68,.070];
      const f=s>0?1:.58;
      for(let j=0;j<4;j++) {
        const tip=[s*(.081+(.036+j*.014)*f),1.68+(.091-j*.028)*f,.008+j*.009];
        leaf(root,tip,.010*f,s*.010,j%2?7:1,.005,true);
      }
      // A narrow curl of silver foam and a suspended aquamarine.
      line([root,[s*.098,1.704,.06],[s*.133,1.715,.046],[s*.152,1.70,.035],
        [s*.141,1.686,.038],[s*.13,1.694,.043]],.00142,4,false,22);
      leaf(root,[s*.143,1.635,.022],.007,s*.013,1,.004,true);
      flower(root,.021,1,5);gem([s*.092,1.662,.077],.008,1.95);
      k.ball([s*.082,1.68,.081],[.0056,.0056,.0043],5,w);
      for(let j=0;j<3;j++){
        const x=s*(.110+j*.008),y=1.581-j*.018;
        line([[s*.094,1.682,.064],[x,1.646,.055],[x,y,.038]],.00096);
        for(let b=0;b<3;b++)k.ball([x,y+.010+b*.011,.038+b*.002],[.0028,.0031,.0028],b===1?5:1,w);
        gem([x,y-.007,.038],.0048,1.8);
      }
    }
    if(kind==='obsidian'){
      // Two black spires, carved in opposing curves with a silver inner edge.
      for(let j=0;j<3;j++){
        const root=[s*(.058+j*.013),1.714-j*.019,.042-j*.009];
        const tip=[s*(.079+j*.039),1.849-j*.052,-.026];
        leaf(root,tip,.021-j*.003,-s*(.035-.004*j),3,.011,true);
        leaf(root,[tip[0]-s*.006,tip[1]-.028,-.009],.007,-s*.031,7,.012);
        if(j===0){
          // A silver sickle turns back inside the obsidian silhouette.
          line([[s*.075,1.717,.058],[s*.106,1.751,.051],[s*.113,1.786,.023],
            [s*.099,1.813,.013],[s*.084,1.799,.014],[s*.091,1.782,.017]],.00145,4,false,24);
          gem([s*.091,1.78,.017],.0048,1.76);
        }
      }
      line([[0,1.684,.115],[s*.043,1.714,.098],[s*.071,1.748,.058],[s*.092,1.713,.033]],.0035,3);
      line([[0,1.690,.118],[s*.052,1.728,.091],[s*.081,1.756,.05]],.0016);
      // Small openwork marquise bezels at the temple, linked to the
      // central diadem by a fine chain above the fringe.
      line([[s*.012,1.703,.117],[s*.043,1.713,.107],[s*.073,1.71,.079],[s*.087,1.687,.065]],.00118);
      line([[s*.087,1.721,.061],[s*.103,1.691,.057],[s*.087,1.656,.073],[s*.072,1.690,.083]],.0021,3,true,18);
      gem([s*.087,1.688,.073],.010,1.91);
      for(let j=0;j<2;j++){
        const x=s*(.099+.014*j),y=1.608+.037*j-(s>0?.034:0);
        line([[s*.09,1.672,.066],[x,1.65,.062],[x,y,.055]],.00105);
        gem([x,y,.056],.0047,1.94);
        k.ball([x,y+.012,.056],[.0027,.0027,.0027],4,w);
      }
    }
    if(kind==='astral'){
      for(let j=0;j<3;j++){
        const root=[s*.085,1.641,.056];
        leaf(root,[s*(.148+j*.018),1.756-j*.041,-.032],.014,s*-.015,1,.009,true);
      }
      line([[0,1.69,.114],[s*.040,1.708,.098],[s*.085,1.685,.063],[s*.096,1.655,.042]],.0015);
      // Short, overlapping enamel pinions finish the longer primary row.
      for(let j=0;j<3;j++){
        leaf([s*.086,1.643,.063],[s*(.122+j*.013),1.712-j*.031,.025],
          .008,-s*.011,j===1?4:11,.006,true);
      }
      line([[s*.087,1.64,.067],[s*.107,1.614,.064],[s*.131,1.618,.046],[s*.153,1.652,.021]],.0011);
      star([s*.084,1.667,.078],.017);
      gem([s*.115,1.61,.061],.0047,1.99);
    }
  }
  if(kind==='crimson'){
    // Gilt bindings around the base of the high ponytail.
    for(const y of [1.736,1.749]){
      const loop=Array.from({length:24},(_,i)=>{
        const a=i*TAU/24;
        return [.054*sin(a),y+.023*cos(a),-.106+.033*cos(a)];
      });
      line(loop,.0031,4,true,40);
    }
  }
  if(kind==='obsidian'){
    for(const s of [-1,1]){
      leaf([0,1.673,.12],[s*.021,1.72,.113],.005,s*.003,3,.003,true);
      line([[0,1.671,.12],[s*.011,1.686,.121],[0,1.716,.117]],.00135);
    }
    gem([0,1.693,.124],.007,1.68);
    gem([0,1.665,.122],.0034,1.84);
  }
  if(kind==='astral'){
    // Crown of a solar eclipse, in two planes. The negative space between rays
    // leaves the larger phase-dependent orbital instrument legible.
    for(const r of [.137,.145]){
      const ring=Array.from({length:52},(_,i)=>[r*sin(TAU*i/52),1.69+r*cos(TAU*i/52),-.150-.024*cos(TAU*i/52)]);
      line(ring,r>.14?.0024:.0014,4,true,72);
    }
    for(let j=-5;j<=5;j++) {
      const a=j*.30, r=.145;
      const p=[r*sin(a),1.69+r*cos(a),-.150-.024*cos(a)];
      const l=(j%2===0?.046:.016)+(j===0?.028:0);
      leaf(p,[p[0]+l*sin(a),p[1]+l*cos(a),p[2]],.005,0,4,.003);
      gem(p,.0044);
    }
    star([0,1.693,.116],.017);
  }
  const g=new THREE.BufferGeometry();
  for(const [key,size,array] of [['position',3,k.p],['normal',3,k.n],['aData',4,k.d]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(array,size));
  g.setIndex(k.ix);
  const m=h._mk(g,couture,{aData:true,hero:true,doubleSide:true,outline:false,shadow:false,uniforms:k.uniforms});
  m.name=k.name;m.userData.authoredPieces=k.parts;
  h._headLocalGroup().add(m);
}
