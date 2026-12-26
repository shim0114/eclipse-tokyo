// Nagi — black glass, burnished silver and a single port-wine silk lining.
// All relief is cut onto the existing shells, in the garment's draw and rig.
import { ease, grid, outward, tube } from './rival_atelier.js';
import { GEAR_GLOW } from './gear_glow.js';

const {PI,sin,cos,abs}=Math;
const wave=t=>sin(PI*t);
const mix=(a,b,t)=>a+(b-a)*t;
const curve=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
const axis=p=>[0,p.y,0];

// 12 and 13 are the two sides of the drapery, 14 is chased black glass,
// 15 is the warmer metal reserved for clasps and the leading edges of fins.
const enamel=/* glsl */`
uniform vec3 C_SKIN,C_BASE,C_LIGHT,C_ACCENT,C_METAL;
uniform float uKind,uCostumePhase,uFormGlow;
`+GEAR_GLOW+/* glsl */`
float nagiThread(float distanceToSeam, float radius){
  float aa=max(.0001,fwidth(distanceToSeam)*.64);
  return (1.-smoothstep(radius-aa,radius+aa,abs(distanceToSeam)))*min(1.,radius*2./aa);
}
Surf surface(vec3 p,vec3 N){
  Surf s; s.skin=0.;s.shadow=0.;s.rim=.73;s.spec=.13;s.gloss=38.;s.emis=vec3(0.);
  float id=vData.x,u=vData.y,v=vData.w;
  vec3 E=normalize(cameraPosition-vW);
  float rim=1.-clamp(abs(dot(E,N)),0.,1.);
  float edge=min(u,1.-u);
  vec3 moon=mix(C_METAL,vec3(.80,.85,1.),.40);
  vec3 gold=vec3(.88,.67,.43);
  vec3 ink=mix(C_BASE,vec3(.105,.082,.182),.52);
  vec3 violet=mix(vec3(.31,.122,.50),C_ACCENT,.09+.06*uCostumePhase);
  float scroll=0.;
  if((id>1.5 && id<4.5) || id>13.5){
    bool bright=id>14.5 || (id>3.5&&id<4.5);
    vec3 R=reflect(-E,N);
    float gleam=pow(.5+.5*cos(7.8*R.y-2.*R.x),8.);
    s.base=ink+vec3(.079,.077,.128)*(gleam+rim*rim*1.45);
    if(id<2.5)s.base=C_LIGHT;
    if(bright)s.base=(id>14.5?gold:moon)*(.76+.24*gleam);
    else if(id>13.5){
      float vein=nagiThread(edge-.43,.011)*smoothstep(.12,.85,v);
      float chine=nagiThread(edge-.12,.018);
      s.base+=violet*(.38*pow(sin(3.14159*u),4.)+.68*vein);
      s.base=mix(s.base,moon,.48*chine);
    }
    s.spec=bright?.46:.38;s.gloss=74.;s.emis=s.base*(bright?.11:.035);
    gMetal=bright?.72:.33;gReal=.34;gCoat=.43;gRough=bright?.22:.28;
  }else if(id>4.5 && id<6.5){
    float cut=clamp(.5+.5*dot(N,normalize(vec3(-.74,.44,.59))),0.,1.);
    s.base=mix(vec3(.21,.016,.37),vec3(.94,.52,.99),cut);
    vec3 flare=pow(cut,6.)*vec3(.66,.57,.94);
    s.emis=flare+gearGlow(mix(C_ACCENT,vec3(.45,.17,.99),.32),(id<5.5?.32:.43)*uFormGlow,p,N);
    s.spec=.46;s.gloss=83.;gSelf=.28;gReal=.36;gRough=.10;gCoat=.78;
  }else{
    vec3 silk=id<.5?ink:(id<1.5?C_LIGHT:ink*.62);
    if(id>6.5 && id<7.5){
      silk=violet*(.80+.17*cos(p.y*22.));
      // A scalloped damask border on the visible lining. Its repeat is
      // registered to the eight lobes of the hem, including the back seam.
      if(p.y<.88){
        float d=abs(fract(u*16.+.5)-.5)*2.;
        float arch=.914-.097*pow(1.-d,.60);
        float scales=nagiThread(v-arch,.005)+.62*nagiThread(v-arch-.025,.0035);
        float petal=nagiThread(abs(d)*.136+abs(v-.906)-.047,.0055);
        float braid=nagiThread(v-.967,.009)+nagiThread(v-.986,.003);
        scroll=clamp(.55*scales+.72*petal+braid,0.,1.);
        silk=mix(silk,ink,.52*smoothstep(.86,.98,v));
        silk=mix(silk,moon,.67*scroll);
      }
    }
    if(id>7.5 && id<8.5) silk=moon*.68;
    if(id>11.5){
      float f=12.56637*u+1.53*v;
      float fold=.5+.5*sin(f);
      silk=mix(ink*.67,id<12.5?ink*1.37:violet,.4+.6*v);
      silk+=vec3(.050,.036,.074)*fold*fold;
      // Mirrored, nested ogives woven along the actual bias of each fold.
      float x=abs(fract((id<12.5?9.:5.)*u+.5)-.5)*2.;
      float y=.929-v-.123*pow(1.-x,.62);
      float crest=nagiThread(y,.004)+nagiThread(y+.018,.003);
      float drop=nagiThread(abs(x*.22)+abs(y-.053)-.037,.006);
      float welt=nagiThread(v-.966,.006)+nagiThread(min(edge,1.-v)-.020,.004);
      float bright=clamp(welt+.41*crest+.54*drop,0.,1.);
      silk=mix(silk,moon,.73*bright);
      scroll=bright;
    }
    s.base=silk+vec3(.089,.069,.14)*rim*rim;
    s.gloss=31.;s.spec=id>11.5?.21:.12;
    gReal=.16;gRough=.51;gCoat=.08;gSoftSpec=1.;
    gShadeCol=s.base*vec3(.45,.31,.55);gShadeK=.2;
    s.emis=scroll*vec3(.078,.044,.089);
  }
  return s;
}`;

function collar(c){
  const {bodice,k,torso}=c;
  const F=bodice.front;
  const line=(f,r,id,n=14)=>k.add(tube(curve(n,f),r,false,n),id,torso);
  for(const s of [-1,1]){
    // Narrow folded halter flaring from the black collar into a pointed lapel.
    const lapel=(u,v)=>{
      const x=s*(.021+.045*v+.012*sin(PI*v)+(u-.5)*(.019+.030*v));
      const y=1.449-.096*v-.016*v*(1.-u);
      const p=F(x,y,.015);
      p[2]=mix(.054+.005*wave(u),p[2],v)+.009*wave(v)+.004*wave(u);
      return p;
    };
    k.add(outward(grid(13,6,lapel),axis),14,torso);
    line(t=>lapel(0,t),.0018,4);
    line(t=>lapel(1,t),.0013,15);
    // A cut-away fan of vaulted scales curls under the sternum jewel.
    for(let i=0;i<3;i++){
      const band=(u,v)=>{
        const x=.006+.014*i+v*(.123-.014*i);
        const y=1.293-i*.020+(.052-.010*i)*v*v-.011*wave(v)+(.021+.008*i)*(u-.5)*wave(v);
        return F(s*x,y,.032-.004*i+.008*wave(u)*wave(v));
      };
      k.add(outward(grid(14,5,band),axis),i===1?7:14,torso);
      line(t=>band(0,t),i===0?.002:.00155,i===1?15:4);
    }
    // Keyhole setting. The raised points frame the existing amethyst.
    line(t=>F(s*(.004+.020*wave(t)),1.353-.070*t,.035+.002*wave(t)),.002,15);
    line(t=>F(s*(.009+.039*t),1.294+.054*t-.009*wave(t),.035-.013*t),.0016,4);
    // Filigree on the belt sweeps from the central brooch to the side stays.
    for(let i=0;i<2;i++){
      const wing=(u,v)=>bodice.at(s*(.047+v*(1.16-.135*i)),
        1.083+.016*i+.053*v*v-.009*wave(v)+(.018+.013*i)*(u-.5)*wave(v),
        .021+.004*i+.006*wave(u)*wave(v));
      k.add(outward(grid(15,5,wing),axis),i?14:7,torso);
      line(t=>wing(i,t),.0019,i?4:15);
    }
    for(let j=0;j<5;j++)k.gem(F(s*.028,1.138+j*.019,.017),.0036,15,torso,1.4);
  }
  k.gem(F(0,1.364,.027),.0065,5,torso,1.74);
  k.gem(F(0,1.271,.034),.007,5,torso,1.97);
}

function pauldrons(c,armoured){
  const {k,bone,limb,rig,I}=c;
  for(const s of [-1,1]){
    const joint='uarm'+(s>0?'L':'R'), w=bone(joint), S=rig.baseBind[I[joint]];
    const A=limb.arm(s,S);
    const height=(s>0?1:.70)*(armoured?1.14:1);
    const line=(f,r,id,n=13)=>k.add(tube(curve(n,f),r,false,n),id,w);
    // Three receding vanes share a pivot with the sleeve. Ridge and outline
    // use the same rolled section so the light runs up into the tip.
    for(let i=2;i>=0;i--){
      const fin=(u,v)=>{
        const blade=height*(1-.126*i);
        const root=A(.081+.017*i+.023*(u-.5),1.30-.46*i+.30*(u-.5),.029);
        const dx=.045+.053*i;
        const x=mix(root[0],S.x+s*dx,v)+s*((u-.5)*.062*wave(v)+(.009+.006*i)*wave(v));
        const y=mix(root[1],S.y+(.186-.032*i)*blade,v)+(.5-u)*.036*wave(v)-.011*wave(2*v);
        const z=mix(root[2],S.z+.010-.023*i,v)+wave(v)*(.029*wave(u)-.012*i);
        return [x,y,z];
      };
      k.add(outward(grid(14,8,fin),p=>[S.x,p.y,S.z]),i===1?7:14,w);
      line(t=>fin(0,t),.0021,i===1?15:4);
      line(t=>fin(1,t),.0017,3);
      line(t=>fin(.5,t*.84),.0015,i===1?4:6);
    }
    const socket=A(.082,1.3,.038);
    k.gem(socket,.018,15,w,1.52);
    k.gem([socket[0],socket[1],socket[2]+.006],.0145,5,w,1.52);
    // Continue the sweep around the cuff, keeping clear of the moving hand.
    const fore=bone('farm'+(s>0?'L':'R'));
    const cuff=(u,v)=>A(.421-.112*v,1.43-.52*v+(u-.5)*(.47+.84*wave(v)),.016+.005*wave(u));
    k.add(outward(grid(13,6,cuff),p=>[S.x,p.y,S.z]),14,fore);
    k.add(tube(curve(13,t=>cuff(0,t)),.0019,false,13),4,fore);
    k.gem(cuff(.5,.67),.008,5,fore,1.74);
  }
}

function biasCut(c,armoured){
  const {k,hem,skirt}=c;
  const line=(f,r,id,n)=>k.add(tube(curve(n,f),r,false,n),id,skirt);
  // Soft folds follow the volume of the existing bell. Use fewer flutes
  // here than in the underdress so the two hems separate in silhouette.
  const cloth=(a,y,h)=>{
    const t=Math.max(0,1.092-y),f=ease(.040,.64,t);
    const p=hem.at(a,Math.max(.73,y),h*ease(1.089,1.032,y)+f*(.149+.012*cos(12*a+3*t)));
    p[1]=y;p[2]-=.062*t*t;
    return p;
  };
  if(!armoured){
    // The top pleat sweeps from the far hip up into the clasp. The short
    // lining turns back at the diagonal hem to show a flash of violet.
    const fold=(u,v,h=0)=>{
      const a=-2.18+2.87*u+.115*wave(u)*v;
      const d=.264+.175*wave(u)-.162*u+.021*cos(6*PI*u);
      const y=1.069-v*d;
      const drop=ease(1.04,.79,y);
      return cloth(a,y,.038+drop*(.050+.011*cos(19*u+v*3))+.010*wave(v*3)+h);
    };
    k.add(outward(grid(21,52,fold),axis),12,skirt);
    const lining=(u,v)=>fold(u,.81+.19*v,.0035+.008*wave(v));
    k.add(outward(grid(5,52,lining),axis),13,skirt);
    line(t=>lining(t,1),.0026,4,56);
    line(t=>lining(t,0),.00165,15,52);
    line(t=>fold(t,.65),.0012,4,50);
  }
  // A long, single swallowtail releases at the clasp. Leave the articulated
  // plates exposed in the armoured phase, with a shorter central pennon.
  for(let i=0;i<2;i++){
    const train=(u,v)=>{
      const l=armoured?.49:.646;
      const w=(.27+.66*wave(v*.87))*(armoured?.73:1);
      const a=armoured?.62-.70*ease(0,.85,v)+(u-.5)*w+.17*i:
        .64+.59*v*v+.19*i+(u-.5)*w+.080*wave(2*v);
      const y=1.064-(l-.105*i-.116*abs(2*u-1))*v;
      // The shorter return travels further down its own UV interval;
      // recess it behind the long panel where the two folds cross.
      const h=(armoured?.099:.064)+.075*v+.015*wave(u*3+v)+.018*(1-i)-(armoured?.025:0)*i*v;
      return cloth(a,y,h);
    };
    k.add(outward(grid(28,16,train),axis),i?13:12,skirt);
    for(const u of [0,1])line(t=>train(u,t),.0021,i?4:15,28);
    line(t=>train(t,1),.0024,4,18);
    if(!i){
      line(t=>train(.5,.07+.68*t),.0018,4,22);
      k.gem(train(.5,.77),.012,5,skirt,2.28);
    }
  }
  const pin=cloth(.63,1.025,armoured?.135:.105);
  const q=(x,y,z)=>[pin[0]+x,pin[1]+y,pin[2]+z-.53*x];
  for(let i=0;i<6;i++){
    const leaf=(u,v)=>{
      const a=i*PI/3+.39+.67*v;
      const d=.006+v*(i%2?.051:.071);
      const f=.031*(u-.5)*wave(v);
      return q(cos(a)*d-sin(a)*f,sin(a)*d+cos(a)*f,.009*wave(u)*wave(v));
    };
    k.add(outward(grid(9,4,leaf),axis),i%2?7:14,skirt);
    line(t=>leaf(1,t),.00165,i%2?15:4,9);
  }
  k.gem(q(0,0,.009),.028,15,skirt,1.28);
  k.gem(q(0,0,.016),.022,5,skirt,1.31);
}

export function tailorNagi(c,armoured){
  c.k.surface=enamel;
  collar(c);
  pauldrons(c,armoured);
  const first=c.k.p.length/3;
  biasCut(c,armoured);
  return [first,c.k.p.length/3];
}
