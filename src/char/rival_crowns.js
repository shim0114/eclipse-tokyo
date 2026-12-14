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
      if(s<0){
        for(let j=0;j<3;j++){
          const end=1.574+j*.020;
          const x=-.099-.009*j;
          line([[-.089,1.688,.059],[x,1.64,.061],[x-.004,end,.052]],.00094);
          gem([x-.004,end,.052],.0045,1.66);
          leaf([-.074,1.690,.061],[-.119+j*.023,1.751+j*.007,.052],.007,.009,4);
        }
        flower([-.075,1.691,.078],.034);
        flower([-.103,1.665,.054],.018,1);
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
      flower(root,.021,1,5);gem([s*.092,1.662,.072],.007,1.95);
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
        const tip=[s*(.086+j*.032),1.85-j*.050,-.026];
        leaf(root,tip,.021-j*.003,-s*(.035-.004*j),3,.011,true);
        leaf(root,[tip[0]-s*.006,tip[1]-.028,-.009],.007,-s*.031,7,.012);
      }
      line([[0,1.684,.115],[s*.043,1.714,.098],[s*.071,1.748,.058],[s*.092,1.713,.033]],.0035,3);
      line([[0,1.690,.118],[s*.052,1.728,.091],[s*.081,1.756,.05]],.0016);
      gem([s*.087,1.688,.064],.012,1.91);
    }
    if(kind==='astral'){
      for(let j=0;j<3;j++){
        const root=[s*.085,1.641,.056];
        leaf(root,[s*(.148+j*.018),1.756-j*.041,-.032],.014,s*-.015,1,.009,true);
      }
      line([[0,1.69,.114],[s*.040,1.708,.098],[s*.085,1.685,.063],[s*.096,1.655,.042]],.0015);
      star([s*.084,1.667,.078],.017);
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
  if(kind==='obsidian')gem([0,1.693,.117],.009,1.84);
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
