// 紅晶の騎士 — a camellia worked three ways: silk, chased gold and enamel.
// Cut in the same bind coordinates as the figure and sewn into its existing batch.
import { grid, outward, ease, tube } from './rival_atelier.js';

const { sin, cos, PI, abs }=Math, TAU=PI*2;
const satin=0, pearl=1, enamel=2, lacquer=3, gold=4, stone=5, brocade=7, velvet=9, ombre=10;
const sides=[-1,1];
const torsoAxis=p=>[0,p.y,-.008];

// Attach both the rolled seam and its inlaid ribbon to the same surface.
// The ribbon takes two triangles per stitch, even around a curved hem.
function sewing(k,weight,axis=torsoAxis){
  function panel(at,id,n,m) {
    k.add(outward(grid(n,m,at),axis),id,weight);
  }
  function welt(path,n,r=.0016,id=gold,loop=false) {
    const points=Array.from({length:loop?n:n+1},(_,i)=>path(i/n));
    k.add(tube(points,r,loop,n),id,weight);
  }
  function band(at,id,start,end,n,h=.0015) {
    panel((u,v)=>at(u,start+(end-start)*v,h),id,1,n);
  }
  return {panel,welt,band};
}

// Broad, overlapping petals. A rolled lip leaves a thin line of shadow
// between each tier and the one above it. Tilt the whole bloom with the sash.
function camellia(k,weight,origin,r,angle) {
  const place=(x,y,z)=>[origin[0]+r*(x*cos(angle)+z*sin(angle)),origin[1]+r*y,origin[2]+r*(z*cos(angle)-x*sin(angle))];
  const {panel}=sewing(k,weight,()=>place(0,0,-3));
  for(const [ring,count,scale,h] of [[0,6,1,0],[1,5,.72,.19],[2,4,.43,.33]]){
    for(let j=0;j<count;j++){
      const at=(u,v)=>{
        const t=u*2-1,a=(j+.19)*TAU/count+ring*.61+.32*v;
        const y=scale*(.09+v*(.9-.23*t*t-.038*cos(6*t)));
        const x=scale*t*(.052+.55*sin(2.10*v));
        const z=h+scale*(.28*v+.14*t*v-.19*v**5+.13*t*t*v);
        return place(y*sin(a)+x*cos(a),y*cos(a)-x*sin(a),z);
      };
      panel(at,ring===2?stone:brocade,5,6);
    }
  }
  for(let i=0;i<7;i++){
    const a=TAU*i/7;
    k.gem(place(.15*sin(a),.15*cos(a),.47),r*.088,gold,weight,1.32);
  }
  k.gem(place(0,0,.50),r*.14,gold,weight,1.05);
}

function cuirass({k,bodice,torso}) {
  const {panel,welt}=sewing(k,torso);
  for(const s of sides){
    // These two folded blades sit beneath the existing corsage. Their
    // lower, near-black return makes a long chevron down to the waist.
    const fold=(u,v,h=0)=>{
      const f=sin(PI*v),w=.007+.042*f+.009*v;
      const y=1.279+.080*v+.025*f+w*(u-.5);
      const x=.010+.120*v-.009*f;
      return bodice.front(s*x,y,.017+.010*f*sin(PI*u)+.005*v+h);
    };
    panel(fold,enamel,17,7);
    welt(v=>fold(1,v),17,.0021);
    welt(v=>fold(0,v),17);
    const rib=(u,v,h=0)=>{
      const b=sin(PI*v),f=.007+.051*b+.009*v;
      const y=1.206+.113*v+.016*b+(u-.5)*f;
      return bodice.front(s*(.002+.133*v-.019*b),y,.016+.006*b*(1-abs(2*u-1))+h);
    };
    panel(rib,lacquer,20,8);
    welt(v=>rib(0,v),20,.0021);
    welt(v=>rib(1,v),20,.0017);
    panel((u,v)=>rib(.61+u*(.023+.20*sin(PI*v)),v,.0017),gold,20,2);
    // A short swept wing relieves the centre of the lacquer breastplate.
    const wing=(u,v)=>{
      const f=sin(PI*v);
      return bodice.front(s*(.014+.103*v),1.238+.078*v+.019*f+(u-.5)*(.002+.027*f),.024+.008*f*sin(PI*u));
    };
    panel(wing,brocade,16,6);
    welt(v=>wing(1,v),16,.00135);
    const waist=(u,v)=>{
      const a=s*(.035+1.71*v);
      const y=1.10+.013*sin(a)+(.004+.008*sin(PI*v))*(.5-u);
      return bodice.at(a,y,.016+.001*sin(PI*u));
    };
    panel(waist,brocade,16,3);
    welt(v=>waist(1,v),16,.00125);
  }
  // Scabbard-shaped pointed drop, fixed to the centre seam.
  for(const [id,w,h] of [[gold,.013,.024],[stone,.009,.027]]){
    panel((u,v)=>bodice.front((u*2-1)*w*(.03+1-abs(v*2-1)),1.272-.058*v,h+.003*sin(PI*u)),id,8,4);
  }
}

function sleeves({k,rig,I,limb,bone},s,side){
  const joint=rig.baseBind[I['uarm'+side]],A=limb.arm(s,joint);
  const axis=p=>{
    const dt=(s*(p.x-joint.x)-(p.y-joint.y))*.5;
    return [joint.x+s*dt,joint.y-dt,joint.z];
  };
  const w=bone('uarm'+side),{panel,welt,band}=sewing(k,w,axis);
  const shell=(t,a,r)=>A(t,a,r-limb.armR(t));
  const large=s>0;
  // The sword side is cut short, the other shoulder carries the extended
  // guard. Each has a close inner cuff and a separate folded outer mantle.
  const inner=(u,v,h=0)=>{
    const a=TAU*u,t=.074+.069*v+.018*v*cos(a);
    return A(t,a,.005+.009*sin(PI*v)+h);
  };
  panel(inner,lacquer,7,24);
  band(inner,gold,.76,.83,24);
  welt(u=>inner(u,1),24,.0018,gold,true);
  const cap=(u,v,h=0)=>{
    const a=-1.65+4.12*u, arch=sin(PI*u);
    const t=-.019+.041*(1-arch)+v*((large?.123:.104)*arch+.014);
    const r=.048+(.020+.009*large)*arch+.017*sin(v*PI)-.010*v+.008*arch*cos(3*a)*v;
    return shell(t,a,r+h);
  };
  panel(cap,brocade,10,25);
  band(cap,velvet,.77,.94,25,.002);
  welt(u=>cap(u,1),25,.0023);
  welt(u=>cap(u,0),25,.0019);
  welt(u=>cap(u,.77,.002),25,.00125);
  // Swept enamel lobes sit over the shoulder crown. The ridge at u=.5
  // runs out into the point of each plate, catching a narrow highlight.
  for(let layer=0;layer<(large?3:1);layer++) {
    const scale=large?1:.67;
    const crest=(u,v,h=0)=>{
      const f=sin(PI*v), q=2*u-1;
      const a=1.44-.26*layer-v*(1.21+.23*layer)+q*(.035+.32*f);
      const t=.063+.035*layer*(1-v)-(.078-.048*layer)*v-.013*f;
      const r=.077+scale*(.004+.033*f+.039*v*v-.012*layer)+h+.009*f*(1-abs(q));
      return shell(t,a,r);
    };
    panel(crest,layer===1?lacquer:enamel,12,6);
    welt(v=>crest(0,v),12,.0019);
    welt(v=>crest(1,v),12,.0016);
  }
  if(large)camellia(k,w,shell(.087,1.34,.085),.039,.29);
  const bracer=sewing(k,bone('farm'+side),axis);
  const flare=(u,v,h=0)=>{
    const a=-1.12+2.64*u,peak=sin(PI*u);
    const t=.32-.062*peak+(.092+.051*peak)*v;
    return A(t,a,.012+.011*peak*(1-v)+.005*sin(PI*v)+h);
  };
  bracer.panel(flare,lacquer,11,12);
  bracer.welt(u=>flare(u,0),12,.0018);
  bracer.welt(v=>flare(1,v),11,.0014);
  bracer.band(flare,gold,.13,.17,12);
  const wrap=(u,v,h=0)=>A(.419+.030*v-.012*cos(TAU*u),TAU*u,.012-.005*v+h);
  bracer.panel(wrap,brocade,4,18);
  bracer.welt(u=>wrap(u,1),18,.0017,gold,true);
}

function boots({k,bone,limb},s,side) {
  const L=limb.leg(s),axis=p=>{
    const [x,,z]=limb.legAt(p.y);
    return [s*x,p.y,z];
  };
  const shin=sewing(k,bone('shin'+side),axis);
  // A lanceolate knee cup with a turned-up point and two side wings.
  const cup=(u,v,h=0)=>{
    const d=2*u-1,arch=1-abs(d);
    const y=.572-.080*abs(d)*(1-v)-v*(.120+.050*arch);
    const w=.004+.067*(1-v*v);
    return L(d*w,y,.006+.015*arch+.004*sin(v*PI)+h);
  };
  shin.panel(cup,lacquer,12,12);
  shin.welt(u=>cup(u,0),12,.0023);
  for(const d of [0,1])shin.welt(v=>cup(d,v),12,.0018);
  const plate=(u,v,h=0)=>cup(.5+(u-.5)*(.08+.71*sin(PI*v)),.13+.76*v,.002+.004*sin(u*PI)+h);
  shin.panel(plate,enamel,10,6);
  shin.welt(v=>plate(.5,v),10,.0015);
  k.gem(plate(.5,.31,.005),.008,stone,bone('shin'+side),1.96);
  const flank=(u,v,h=0)=>{
    const edge=.019+.012*sin(PI*v);
    const y=.451-.241*v-.016*u;
    return L(edge+u*(.009+.070*(1-v)**2),y,.006+.007*sin(PI*u)+h);
  };
  shin.panel(flank,brocade,12,5);
  shin.welt(v=>flank(1,v),12,.0016);
  const thigh=sewing(k,bone('thigh'+side),axis);
  const top=(u,v,h=0)=>{
    const a=u*TAU,y=.672+.023*cos(a)+.018*s-.027*v;
    const [,rx,,rz]=limb.legAt(y);
    return L((rx+rz)*a*.5,y,.004+h+.002*sin(v*PI));
  };
  thigh.panel(top,velvet,4,24);
  thigh.welt(u=>top(u,0),24,.0017,gold,true);
  thigh.band(top,gold,.73,.83,24);
}

function train({k,hem,skirt,hips}){
  const {panel,welt,band}=sewing(k,skirt);
  // Follow the measured lining at the hip. Below the seat, silk opens
  // in progressively wider folds. The back tips clear the greaves.
  const silk=(a,y,h)=>{
    const d=1.092-y;
    const fullness=ease(.04,.64,d)*(.085+(.012+.016*d)*cos(14*a+3*d));
    const p=hem.at(a,Math.max(.73,y),fullness+h);
    p[1]=y;p[2]-=.062*d*d;
    return p;
  };
  for(const s of sides){
    const long=s>0;
    // The dark lining shows through the slit beneath each hanging panel.
    const train=(u,v,h=0)=>{
      const f=sin(PI*v),q=u*2-1;
      const a=1.23+.88*v*v+(.66+.19*f-.22*v*v)*q;
      const drop=(long?.820:.674)-.140*q*q+.047*q-.016*cos(3*PI*u);
      const y=1.081-drop*v;
      const fold=.018*sin(PI*(3*u+v*.7))+.006*cos(PI*(5*u-v*.5));
      return silk(s*a,y,.005+v*(.087+.053*v+fold)+h);
    };
    panel(train,brocade,26,22);
    for(const u of [0,1])welt(v=>train(u,v),26,.0026);
    welt(u=>train(u,1),22,.0021);
    band(train,velvet,.874,.924,22,.003);
    welt(u=>train(u,.874,.003),22,.00165);
    // A second layer turns back on itself in a contrasting silk lining.
    const returnFold=(u,v,h=0)=>{
      const d=u*2-1;
      const y=1.079-((long?.615:.49)-.147*d*d+.076*d)*v;
      const a=1.64+.92*v+.38*d*(1.28-.18*v);
      const rise=.006+v*(.132+.057*v+.021*sin(PI*u)+.013*cos(4*PI*u+v));
      return silk(s*a,y,rise+h);
    };
    panel(returnFold,ombre,20,12);
    welt(v=>returnFold(1,v),20,.002);
    welt(u=>returnFold(u,1),12,.002);
    const hip=(u,v,h=0)=>{
      const d=u*2-1,f=sin(PI*v);
      const a=.726+.108*v*v+d*(.38+.062*f-.232*v);
      const drop=(long?.353:.276)+.011*d-.039*d*d;
      const y=1.085-drop*v;
      const crease=.007*cos(PI*(2*u+.82*v))+.009*(1-abs(d));
      return silk(s*a,y,.008+.056*v+.034*v*v+v*crease+h);
    };
    panel(hip,pearl,16,12);
    for(const u of [0,1])welt(v=>hip(u,v),16,.002);
    welt(u=>hip(u,1),12,.002);
    const leaf=(u,v)=>hip(.58+(u-.5)*(.02+.51*sin(PI*v))+.21*(v-.5),.18+.74*v,.005+.004*sin(PI*u));
    panel(leaf,lacquer,14,6);
    welt(v=>leaf(.5,v),14,.0016);
    k.gem(leaf(.5,.44),.0085,stone,skirt,1.9);
  }

  // An oblique sash wraps from the shield-side hip to the knot. The
  // two cords are pulled tight there, then fall freely in small arcs.
  const sash=(u,v,h=0)=>{
    const a=(2*u-1)*1.40;
    const drop=.066+.097*(1-abs(a+.40)/2)+.026*cos(a*2.4);
    const y=1.082-drop*v;
    return silk(a,y,.012+(.078-.029*a*a/2)*v+.004*sin(3*PI*v)+h);
  };
  panel(sash,velvet,12,34);
  band(sash,brocade,.55,.90,34,.005);
  welt(u=>sash(u,.55,.006),34,.0017);
  welt(u=>sash(u,1),34,.0023);
  const cord=(u,b)=>sash(.268+u*.684,.295+(.21+.16*b)*sin(PI*u)-u*.11,.013);
  for(let b=0;b<2;b++)welt(u=>cord(u,b),23,b?.002:.0025);
  hips.gem(cord(.57,1),.007,1.82);

  // The split tails spring from under the flower. Their metal end-caps
  // use the silk's own weights, including the leading leg in a stride.
  for(let j=0;j<2;j++){
    const tail=(u,v,h=0)=>{
      const f=sin(PI*v),d=u*2-1;
      const a=-.643+v*(j?.42:.236)+d*(.075+.031*f);
      const y=1.021-v*((j?.161:.231)-.024*abs(d));
      return silk(a,y,.053+.046*v+.016*f+.009*j+.005*sin(PI*u)+h);
    };
    panel(tail,j?brocade:satin,13,5);
    for(const u of [0,1])welt(v=>tail(u,v),13,.0015);
    band(tail,gold,.91,.98,5,.0016);
    k.gem(tail(.5,1,.003),.006,stone,skirt,2.24);
  }
  camellia(k,skirt,sash(.275,.306,.034),.057,-.43);
}

export function tailorTsubaki(c){
  cuirass(c);
  for(const s of sides){
    const side=s>0?'L':'R';
    sleeves(c,s,side);
    boots(c,s,side);
  }
  const first=c.k.p.length/3;
  train(c);
  return [first,c.k.p.length/3];
}
