// Player-specific impacts share the cut batch. Positions are evaluated
// from a contact time, so a frame of hit-stop cannot throw extra sparks.
const V=()=>new THREE.Vector3();
const a=V(), b=V(), cinder=V(), back=V();
const ice=[.16,.71,1], violet=[.51,.19,1], amber=[1,.31,.041];
const sun=[1,.67,.19], heat=[1,.93,.63], pearl=[.68,.91,1];
const frac=x=>x-Math.floor(x);
const sat=x=>Math.max(0,Math.min(1,x));

// Late input can turn a hit while the *last drawn* sword is still
// trailing behind the hip. In that narrow case use the incoming side of
// the guard pose. As soon as the sword is raised, use its actual edge.
// This point is never fed back into collision or the guard timer.
export function guardContact(out,actor,yaw){
  const p=actor.pos, x=Math.sin(yaw), z=Math.cos(yaw);
  out.lerpVectors(actor.bladeBase,actor.bladeTip,.4);
  const forward=(out.x-p.x)*x+(out.z-p.z)*z;
  if(forward<.31){
    const k=sat((.31-forward)/.23);
    a.set(p.x+.23*x+.12*z,p.y+1.38,p.z+.23*z-.12*x);
    out.lerp(a,k*k*(3-2*k));
  }
  return out;
}

// Coordinates in the cutting plane. Positive depth points into the hit.
// The leading edge stays on the contact and broad shapes go behind it.
function point(out,s,u,v,d,far=0) {
  const side=s.ct*u-s.st*v, y=s.st*u+s.ct*v, o=s.origin;
  out.set(o.x+s.cos*side+s.sin*d,o.y+y,o.z-s.sin*side+s.cos*d);
  if(far)out.addScaledVector(back,far);
}

function seam(batch,s){
  const guard=s.parry, w=s.power, col=guard?sun:s.shade;
  const u=s.age/(guard?.147:.122+.026*w);
  if(u>=1)return;
  const open=1-(1-sat(.18+u*3))**3, fade=(1-u)**1.65;
  const dir=s.kind==='reverse'?-1:1;
  const len=(.61+.68*w)*open, tip=dir*len*(.71+.63*u);
  // A single sharp line followed by two lips recoiling in opposite
  // directions. The narrow white nick is the only layer over the actor.
  point(a,s,-dir*len*.83,0,0);
  point(b,s,tip,0,0);
  batch.strip(a,b,(.063+.031*w)*(1-.45*u),col,1.7*fade);
  if(batch.reduced)return;
  for(let i=0;i<2;i++){
    const k=i?-1:1, off=k*(.028+.17*u+.19*u*u);
    point(a,s,-k*len*(.19+.31*u),off*.32,0,.08);
    point(b,s,k*len*(i?.92:1.25),off,.085,.18);
    batch.strip(a,b,.068*(1-.65*u),i?(guard?amber:ice):col,fade*.94,-.84,1,.24);
  }
}

// A hot sliver stretches along the tangent of its flight. Each piece has a
// distinct birth, speed and cooling rate. The lowest spray skips off the
// street once; level elevation comes from the actor, not a fixed world y.
function spray(batch,s) {
  const w=s.power, guard=s.parry, thrust=s.kind==='thrust';
  const n=Math.round((guard?12:8)+w*(guard?14:10));
  const height=Math.max(0,s.origin.y-s.floor-.025);
  for(let i=0;i<n;i++){
    const h=frac(i*.617+.238+s.seed), f=frac(i*i*.117+i*.23+.191+s.seed*.51);
    const t=s.age-.023*f*f, life=s.life*(.42+.58*h);
    if(t<=0||t>=life)continue;
    const side=((i%4===0 || (guard&&i%3===1))?-1:1)*(s.kind==='reverse'?-1:1);
    const angle=s.tilt+(i%3===0?2.74:guard?1.56:.85)*(f-.5);
    const speed=(5+11*h)*(guard?1.2:1)*(.82+.22*w);
    const vx=side*Math.cos(angle)*speed*(thrust?.59:1);
    const vy=side*Math.sin(angle)*speed+(guard?(i%5===1?-9:1.51):.77);
    const vz=speed*((thrust?1.14:.08)+frac(i*.351+.22)*.7-.27);
    const g=23, bounce=(vy+Math.sqrt(vy*vy+2*g*height))/g;
    const dt=t-bounce;
    const start=dt>0?bounce:0, v=dt>0?.31*(bounce*g-vy):vy;
    const drag=5.71, age=t-start;
    const decay=Math.exp(-drag*t);
    const r=(1-decay)/drag;
    const z=s.origin.z+(vz*s.cos-vx*s.sin)*r;
    const x=s.origin.x+(vx*s.cos+vz*s.sin)*r;
    const y=(dt>0?s.floor+.025:s.origin.y)+(v-.5*g*age)*age;
    if(y<s.floor+.015)continue;
    const tail=Math.min(age,.022+.054*f)*(1-.5*t/life);
    const k=decay*tail;
    b.set(x,y,z);
    a.set(x-(vx*s.cos+vz*s.sin)*k,Math.max(s.floor+.019,y-tail*(v-g*age)),z-(vz*s.cos-vx*s.sin)*k);
    const fade=(1-(t/life)**2)*(dt>0?.68:1);
    const c=guard?(i%4===0?heat:i%3?amber:sun):(i%4===0?sun:i%3?ice:s.shade);
    const width=(.026+.044*h)*(.66+.4*fade);
    const power=fade*(.92+f*.86);
    batch.strip(a,b,width,c,power,-1,.31,.7);
    // A compact hot head makes the direction legible even when the
    // velocity streak is foreshortened in the chase camera.
    if(i%2===0 && age>.024){
      cinder.lerpVectors(a,b,.73);
      batch.strip(cinder,b,width*.74,guard?heat:pearl,power*.86,-1,.51,.45);
    }
  }
}

// A chase camera looks down the length of the blade. Carry the contact
// into the empty space beyond the opponent, along the cut rather than
// the camera axes. The taper leads the moving edge and then peels away.
function shear(batch,s) {
  const t=s.age/.163;
  if(t>=1 || Math.abs(s.tilt)>1.17)return;
  const sign=s.kind==='reverse'?-1:1, n=13;
  const start=.86*t*t, front=1-(1-sat(.17+3.2*t))**3;
  const power=(1-t)**1.49*(.69+.47*s.power);
  const span=(1.13+.53*s.power)*(1+.32*t);
  for(let lane=0;lane<2;lane++){
    for(let j=0;j<=n;j++){
      const u=j/n, q=start+(front-start)*u;
      const along=sign*(q*span+.096);
      const lift=sign*(.36*Math.sin(q*2.73)-.31*q*q)*(lane?-.65:1);
      point(b,s,along,lift,.25+.31*q,.19+.47*t);
      if(j)batch.strip(a,b,lane?.044:.102,lane?ice:s.shade,
        power*(lane?.77:1.04),2*(j-1)/n-1,2*u-1);
      a.copy(b);
    }
  }
}

// One displaced crescent on the far side of a parry. It opens sideways
// instead of laying an expanding disc over the attacker's next wind-up.
function rebound(batch,s) {
  const t=s.age/.203;
  if(t>=1)return;
  const expand=1-(1-t)**3, size=(.27+1.43*expand)*(.62+.35*s.power);
  for(let lane=0;lane<3;lane++){
    const side=lane===1?-1:1, n=16;
    for(let j=0;j<=n;j++){
      const u=j/n, angle=-1.24+u*(lane===1?1.78:2.27)+.42*expand;
      const r=size*(lane===2?1.06:lane===1?.82:1);
      const x=side*(Math.cos(angle)-.47)*r, y=side*Math.sin(angle)*r*1.24;
      point(b,s,y,x,.11+.13*u,.29+.68*expand+.16*u);
      if(j){
        const amplitude=(lane===2?.57:lane===1?.76:1.2)*(1-t)**1.54;
        batch.strip(a,b,lane===2?.036:.116,lane===1?violet:lane===2?heat:amber,
          amplitude,2*(j-1)/n-1,2*u-1);
      }
      a.copy(b);
    }
  }
}

// The return is a thrust. Let its pressure wake pass through the target
// along the same line as the sword, with a fine edge and an open centre.
function pierce(batch,s) {
  const t=s.age/.212;
  if(t>=1)return;
  const k=1-(1-t)**3, f=(1-t)**1.45, travel=1.34+3.05*k;
  point(a,s,0,.04,-.43);
  point(b,s,0,-.12,travel);
  batch.strip(a,b,.122,ice,1.37*f,-.81,1,.33);
  if(batch.reduced)return;
  for(let i=0;i<8;i++){
    const h=frac(.619*i+.21), angle=2.39*i;
    const r=(.21+.57*k)*(.35+h), c=r*Math.cos(angle), d=r*Math.sin(angle);
    point(a,s,.5*c,.5*d,.14+1.7*k,.16);
    point(b,s,c,d,travel*(.46+.77*h),.29);
    batch.strip(a,b,.045+.07*h,i%3===2?violet:ice,1.16*f,-.72,1,.05);
  }
  for(let l=0;l<3;l++){
    const n=14;
    for(let j=0;j<=n;j++){
      const u=j/n, theta=u*2.41+2.095*l+1.36*k;
      const r=(.36+.81*k)*(1-u*.73);
      const d=travel*(u+.31*k)-.16;
      point(b,s,Math.cos(theta)*r,Math.sin(theta)*r-.06,d,.17);
      if(j)batch.strip(a,b,l===1?.056:.105,l===2?violet:l?pearl:ice,
        f*(l===1?.86:1.29),2*(j-1)/n-1,2*u-1);
      a.copy(b);
    }
  }
}

// A perfect evade leaves a collapsing silver crescent exactly where the
// attack would have connected, even when a wall cut the dodge short.
function moon(batch,s){
  const t=s.age/s.life, f=(1-t)**1.5, k=t*(2-t);
  for(let l=0;l<(batch.reduced?1:3);l++){
    const n=20;
    for(let j=0;j<=n;j++){
      const u=j/n, ang=-1.44+u*3.04+.63*k;
      const x=Math.sin(ang)*(.31+.46*k), y=Math.cos(ang);
      const d=(.22-y)*(.46+.74*k)+l*(.057+.18*k)+.18*x;
      point(b,s,x*(1-.09*l),(.89+.39*k)*Math.sin(ang),d);
      if(j)batch.strip(a,b,l===0?.113:.049,l===1?violet:l===2?pearl:ice,
        f*(l?.92:1.53),2*(j-1)/n-1,2*u-1);
      a.copy(b);
    }
  }
}

// Broken wavefronts follow the impact along the street. Keep this pool
// separate from the telegraph rings: the wave opens from a confirmed slam
// and must never look like an incoming timing cue.
function landing(batch,s){
  const t=s.age/s.life, k=1-(1-t)**3, fade=(1-t)**1.65;
  const o=s.origin, width=s.power;
  for(let l=0;l<(batch.reduced?3:6);l++){
    const n=15, delay=frac(.433*l)*.14;
    if(t<delay)continue;
    const wave=1-(1-(t-delay)/(1-delay))**3;
    const r=.19+width*(l<3?.87:.59)*wave;
    const phase=s.yaw+l*2.095+wave*.47;
    for(let j=0;j<=n;j++){
      const u=j/n, angle=phase+1.96*u;
      const span=r*(.91+.13*u)+.096*Math.sin(3.14*u);
      const lift=.059+wave*fade*(.36+.36*Math.sin(6.28*u+phase));
      b.set(o.x+span*Math.sin(angle),s.floor+lift,o.z+span*Math.cos(angle));
      if(j)batch.strip(a,b,l<3?.151:.083,l<3?violet:ice,
        fade*(l<3?1.46:1.21),2*(j-1)/n-1,2*u-1);
      a.copy(b);
    }
  }
  if(batch.reduced)return;
  for(let i=0;i<29;i++){
    const h=frac(i*.386+.51), start=frac(i*i*.181)*.09;
    const u=(t-start)/(1-start);
    if(u<=0||u>=1)continue;
    const angle=2.41*i+s.yaw, x=Math.sin(angle), z=Math.cos(angle);
    const r=(.16+width*k)*(.38+h*.56);
    const tail=r*(.71+.26*u), y=4*u*(1-u)*(.22+frac(i*.328)*.64);
    a.set(o.x+x*tail,s.floor+.04+y*.83,o.z+z*tail);
    b.set(o.x+x*r,s.floor+.04+y,o.z+z*r);
    batch.strip(a,b,.036+.055*h,i%5===0?sun:i%3?ice:s.shade,1.56*fade,-1,.81,.29);
  }
}

export function playerImpact(batch,s){
  if(s.kind==='slam'){landing(batch,s);return;}
  if(s.kind==='moon'){moon(batch,s);return;}
  back.subVectors(s.origin,batch.eye).normalize();
  seam(batch,s);
  if(!batch.reduced)spray(batch,s);
  if(batch.emphases>=2)return;
  if(s.parry && !batch.reduced && s.power>=1 && s.age<.203){
    batch.emphases++;
    rebound(batch,s);
  } else if(s.kind==='thrust' && s.age<.212){
    batch.emphases++;
    pierce(batch,s);
  } else if(!batch.reduced && (s.kind==='cut'||s.kind==='reverse') && s.age<.163){
    batch.emphases++;
    shear(batch,s);
  }
}

export function evadeWake(batch,p){
  const dx=p.to.x-p.from.x, dz=p.to.z-p.from.z, len=Math.hypot(dx,dz);
  if(len<.09)return;
  const sx=dz/len,sz=-dx/len, fade=p.life/.188*(1-.74*p.dodge*p.dodge);
  const moon=p.perfect;
  for(let lane=0;lane<(batch.reduced?2:moon?7:4);lane++){
    const side=lane%2?1:-1, low=lane<2, edge=lane===2||lane===3;
    const lo=(1-fade)*.52+(lane%3)*.061, hi=1-.034*(lane%4);
    const n=low?11:16;
    for(let j=0;j<=n;j++){
      const u=j/n, t=lo+(hi-lo)*u, wave=4*t*(1-t);
      const phase=4.15*t+lane*.71-.6*len;
      const off=low?side*(.155+.24*wave+(1-fade)*.14):
        side*(.13+.29*Math.cos(phase)*wave+.032*lane);
      const y=low?.085+.057*Math.sin(phase)+.12*wave:
        .47+.29*Math.sin(phase)*wave+.123*(lane-2)+.09*(1-fade);
      b.set(p.from.x+t*dx+sx*off,p.from.y+y,p.from.z+t*dz+sz*off);
      const col=moon?(low?ice:edge?violet:lane===5?sun:pearl):lane%2?ice:violet;
      if(j)batch.strip(a,b,low?.064:edge?.092:.036,col,
        fade*(moon?1:.63)*(low?.71:edge?.68:.52),2*(j-1)/n-1,2*u-1);
      a.copy(b);
    }
  }
  if(!moon||batch.reduced)return;
  // Glassy chips peel outwards from the trail. Births are spaced along
  // the distance travelled, never by a count of rendered frames.
  for(let i=0;i<Math.min(36,len*5);i++){
    const t=(i+.5)/(len*5), h=frac(i*.618);
    if(t>1)break;
    const age=.2*len*(1-t)+.58*(1-fade);
    const side=(i%2?1:-1), off=side*(.14+age*(.12+.43*h));
    const y=p.from.y+.14+Math.sin(Math.min(1,age)*3.14)*(.31+h*.62);
    const x=p.from.x+dx*t+sx*off, z=p.from.z+dz*t+sz*off;
    const r=(.11+.23*h)*(1-.6*age);
    a.set(x+dx/len*r,y-.28*r,z+dz/len*r);
    b.set(x,y,z);
    batch.strip(a,b,.033+.022*h,i%4?ice:sun,fade*(1.37-.55*age),-1,.52,.55);
  }
}
