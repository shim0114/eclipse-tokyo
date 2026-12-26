// Mounted stones, woven ribbons and hanging chains. All surfaces are cut in
// bind space and batched with the original costume by the pattern's Atelier.
import { grid, plate, ease } from './rival_atelier.js';

const {sin,cos,PI}=Math, TAU=2*PI;
const sides=[-1,1];
const samples=(n,at)=>Array.from({length:n+1},(_,i)=>at(i/n));
const trace=(j,n,at,r=.0016,id=4)=>j.line(samples(n,at),r,id,false,n);

// A marquise cut with a raised table. Keep the facets flat, including the
// narrow ones near the tips, so the glint changes as the wearer turns.
function marquise(c,[x,y,z],w,h,weight) {
  const edge=t=>[x+w*sin(TAU*t),y+h*cos(TAU*t)*(1+.24*Math.abs(cos(TAU*t))),z];
  c.k.add(plate(samples(12,edge).slice(0,-1),.0022,.0008),4,weight);
  const stone=grid(3,10,(u,v)=>{
    const a=TAU*u+.23*v, radius=[.82,.55,.24,0][Math.round(3*v)];
    return [x+w*radius*sin(a),y+h*radius*cos(a)*(1+.24*Math.abs(cos(a))),z+.0026+w*Math.min(v*1.5,1)*.59];
  },true).toNonIndexed();
  stone.computeVertexNormals();
  c.k.add(stone,5,weight);
}

// Water mirror. Two folded silver leaves cradle a single drop on a dark
// ground. The lower tip fits between the lapels even under the first cuirass.
function mirror(c) {
  const {k,bust:j,bodice:b,torso}=c;
  const front=b.front;
  const center=front(0,1.341,.012);
  for(const s of sides){
    j.line([[0,1.447,.055],[s*.017,1.411,.084],front(s*.019,1.37,.012),center],.00165,4,false,16);
    const iris=(u,v)=>{
      const y=1.371-.091*v;
      const x=s*(.054*(1-v)**1.26)*u;
      return front(x,y,.003+.002*sin(PI*u));
    };
    k.add(grid(12,6,iris,s>0),0,torso);
    trace(j,12,t=>iris(t,0),.0021);
    trace(j,14,t=>iris(.93,t),.0014,6);
    const foot=front(0,1.301,.012);
    j.leaf(foot,front(s*.049,1.369,.009),.007,s*.008,4,.004);
    j.leaf(foot,front(s*.027,1.367,.012),.0065,s*.005,7,.004,true);
  }
  marquise(c,center,.015,.026,torso);
  // A lacquer comb behind the obi flower and a knotted, rising silk cord.
  const pos=(x,y,r)=>b.at(Math.asin(Math.max(-.94,x/b.prof(y)[0])),y,r);
  const knot=pos(-.057,1.145,.021);
  for(const s of sides){
    j.leaf(knot,pos(-.057+s*.034,1.194,.020),.014,-s*.010,0,.003,true);
    j.leaf(knot,pos(-.057+s*.036,1.174,.019),.008,-s*.008,6,.003);
  }
  for(const i of [0,1]){
    const cord=t=>b.at(-.49+1.96*t,1.145+.042*t-(.052-.018*i)*sin(t*PI),.022+.002*i);
    trace(j,28,cord,i?.0016:.0026,i?4:0);
    if(!i)for(const t of [.27,.41,.535])k.ball(cord(t),[.0045,.0045,.0045],2,torso);
  }
  marquise(c,pos(-.057,1.145,.044),.009,.011,torso);
}

export function tailorShizuru(c) {
  mirror(c);
  const {k,skirt,hips:j}=c, first=k.p.length/3;
  for(const s of sides){
    // Long reverse folds on the obi. Each starts behind the hip guard, rolls
    // outwards at the knee and turns back to show a stripe of the lining.
    const sweep=(u,v,d=0)=>{
      const t=ease(0,.73,v), turn=sin(PI*v);
      const width=.072+.105*turn+.066*v;
      const r=(u-.5)*width;
      const x=.089+.193*t+.054*sin(TAU*v-.43)*t+r;
      const y=1.091-v*(.715+.071*s+.103*u-.104*sin(PI*u));
      const z=-.102-.197*t-.047*turn+.032*sin(PI*u*1.52+4*v)*turn+r*(.44-.69*t);
      return [s*x,y,z+d];
    };
    k.add(grid(32,12,sweep,s>0),0,skirt);
    k.add(grid(30,6,(u,v)=>sweep(.015+(.25+.36*sin(PI*v))*u,v,.0035),s>0),7,skirt);
    for(const u of [0,1])trace(j,32,t=>sweep(u,t),.0025);
    trace(j,16,t=>sweep(t,1),.0027);
    trace(j,30,t=>sweep(.265+.36*sin(PI*t),t,.005),.0019,6);
    // Two rising wavelets stitched into the navy side of the turn.
    for(let i=0;i<2;i++){
      const wave=(u,v)=>{
        const a=.30+.68*v+.106*sin(PI*v)+(.08*u+.09*i)*sin(PI*v);
        return sweep(a,.985-.376*v+.08*i*sin(PI*v),.0055);
      };
      k.add(grid(20,3,wave,s<0),i?4:10,skirt);
    }
    const tip=sweep(1,1);
    const drop=[tip[0]-.008*s,tip[1]-.045,tip[2]+.005];
    j.line([tip,drop],.0019,4,false,4);
    marquise(c,drop,.009,.017,skirt);
  }
  return [first,k.p.length/3];
}

// Astraya's clock face sits proud of the pearl chains. Alternating long
// and short indices follow the tilted plane of the dial.
function timepiece(c) {
  const {k,bust:j,bodice:b,torso}=c;
  const [x,y,z]=b.front(0,1.314,.023);
  const polar=(a,r,d=0)=>[x+r*sin(a),y+r*cos(a),z+d-.12*r*cos(a)];
  const circle=(r,d)=>samples(32,t=>polar(t*TAU,r,d)).slice(0,-1);
  k.add(plate(circle(.046,0),.004,.001),4,torso);
  k.add(plate(circle(.041,.0045),.002,.001),0,torso);
  j.line(circle(.034,.008),.0016,4,true,32);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    if(i%3)j.line([polar(a,.031,.009),polar(a,.039,.009)],.00135,4,false,2);
    else j.leaf(polar(a,.015,.009),polar(a,i%6?.056:.062,.009),.0065,0,4,.003);
  }
  for(const [a,r] of [[-.96,.024],[.79,.033]]){
    j.leaf(polar(0,0,.011),polar(a,r,.011),.0037,0,2,.002);
  }
  marquise(c,polar(0,0,.013),.0115,.015,torso);

  // A midnight inset breaks the bright girdle. Its two tapering arcs
  // converge on a bezel, the suspension point for the skirt chains.
  for(const s of sides){
    const inset=(u,v)=>b.at(1.76*s*v,1.10+(u-.5)*(.042-.026*v)+.004*sin(v*PI),.016);
    k.add(grid(18,4,inset,s<0),0,torso);
    for(const u of [0,1])trace(j,18,t=>inset(u,t),.0017);
    j.leaf(b.front(0,1.096,.026),b.front(s*.094,1.135,.016),.008,-s*.009,4,.005);
    j.leaf(b.front(0,1.096,.024),b.front(s*.062,1.07,.019),.005,-s*.009,4,.004);
  }
  const bezel=(w,h,d)=>[[0,h],[w,.002],[0,-h],[-w,.002]].map(([a,t])=>b.front(a,1.097+t,d));
  k.add(plate(bezel(.039,.059,.022),.006,.002),4,torso);
  k.add(plate(bezel(.03,.047,.031),.004,.001),0,torso);
  marquise(c,b.front(0,1.097,.037),.017,.026,torso);
}

export function tailorAstraya(c) {
  timepiece(c);
  const {k,skirt,hips:j,cloth}=c, first=k.p.length/3;
  for(const s of sides){
    // Paired velvet arches frame the lavender tabard. The gilt borders
    // and recessed brocade are sewn along the same pleats as the ivory.
    const arch=(u,v,d=0)=>{
      const spread=.115+.746*sin(PI*v)**.82-.080*v;
      const a=.444+.57*v*v+.214*sin(PI*v)+(u-.5)*spread;
      const y=1.085-v*(.712+.042*sin(PI*u)*v);
      return cloth(s*a,y,.043+.075*v*v+.012*sin(PI*u)+d);
    };
    k.add(grid(36,16,arch,s>0),0,skirt);
    for(const u of [0,1])trace(j,36,t=>arch(u,t),.0027);
    trace(j,14,t=>arch(t,1),.0025);
    const window=(u,v)=>{
      const width=.32*Math.sin(PI*v)**.74;
      return arch(.5+(u*2-1)*width,.19+.68*v,.005);
    };
    k.add(grid(26,10,window,s>0),7,skirt);
    for(const u of [0,1])trace(j,26,t=>window(u,t),.00155);
    trace(j,24,t=>arch(.5,.18+.74*t,.008),.0016);
    // A slim gilded spindle with a luminous centre in each arch.
    const spike=(u,v)=>arch(.5+(u-.5)*.39*(1-Math.abs(2*v-1)),.44+.247*v,.011);
    k.add(grid(14,4,spike,s>0),4,skirt);
    k.add(grid(12,4,(u,v)=>arch(.5+(u-.5)*.25*(1-Math.abs(2*v-1)),.49+.147*v,.015),s>0),5,skirt);
    // Both chains return to one stud on the girdle. The silk below has a
    // larger radius than the corset, so turn the final links back inwards.
    const stud=c.bodice.at(1.26*s,1.086,.021);
    k.ball(stud,[.009,.009,.009],4,skirt);
    for(let i=0;i<2;i++){
      const cord=t=>{
        const a=s*(.046+1.214*t), sag=sin(PI*t);
        const y=1.064+.022*t-(.108+.066*i)*sag;
        const p=cloth(a,y,.044+.025*sag);
        const f=ease(.80,1,t);
        return p.map((v,i)=>v+(stud[i]-v)*f);
      };
      trace(j,30,cord,i?.0024:.0018);
      if(i)for(const t of [.235,.49,.75]){
        const p=cord(t);
        k.ball(p,[.0065,.0065,.0065],4,skirt);
        const q=[p[0]+.009*s,p[1]-(t===.49?.055:.031),p[2]+.021];
        j.line([p,q],.0016,4,false,4);
        marquise(c,q,.009,t===.49?.019:.012,skirt);
      }
    }
  }
  return [first,k.p.length/3];
}
