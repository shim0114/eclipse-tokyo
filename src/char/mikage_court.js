// 紅椿 — Mikage's court dress. Bind coordinates are metres, +Z faces the camera.
// A cutaway brocade robe, silk-lined train and pierced comb share a camellia motif.
import { FACE_DEF, FACE, MOUTHS } from './face_tex.js';
import { Heroine } from './heroine.js';
import { prepareBodyMorph } from './heroine_body.js';
import { PAL_MIKAGE } from './palettes.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { Atelier, V, grid, tube, ease, shellOf, trunkOf } from './rival_atelier.js';
import { SoftSystem } from './soft.js';

const TEXTILE = /* glsl */`
const vec3 ebony=vec3(.078,.061,.108), lapis=vec3(.164,.126,.188),
  pearl=vec3(.976,.921,.838), vermilion=vec3(.847,.092,.121),
  wine=vec3(.348,.033,.092), leafGold=vec3(1.,.764,.423);
float stitch(float d,float halfWidth){
  float aa=max(.00001,.6*fwidth(d));
  return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(d));
}
// Plum-blossom damask, with a second broken circle of petals within the first.
float damask(vec2 q){
  vec2 b=fract(q+vec2(.5*mod(floor(q.y),2.),0.))-.5;
  float a=atan(b.y,b.x+.00001), r=length(b);
  return (stitch(r-.275-.087*cos(5.*a),.024)+stitch(r-.14+.032*cos(5.*a),.021)+stitch(r,.053))
    *(1.-smoothstep(.042,.27,length(fwidth(q))));
}
// Interrupted gilt seams wander through the woven pattern in the dark silk.
float vein(vec2 q) {
  vec2 m=q*mat2(.89,.35,-.28,.86);
  float x=m.x+.166*abs(fract(m.y*1.3)-.5)-.092*abs(fract(m.y*3.2)-.5);
  return stitch(fract(x)-.5,.009)*(1.-smoothstep(.012,.09,length(fwidth(m))))*smoothstep(.13,.69,cos(m.y*4.3+x));
}
Surf cloth(vec3 c,float metal,float coat){
  Surf s;
  s.base=mix(c,leafGold,metal);
  gShadeCol=s.base*vec3(.79,.709,.83);
  gShadeK=(1.-metal)*smoothstep(.28,.79,c.g);
  s.skin=0.; s.spec=.106+metal*.55+coat*.16; s.gloss=28.+metal*54.+coat*27.;
  s.emis=vec3(0.); s.rim=.65; s.shadow=0.;
  gSoftSpec=1.-max(metal,coat); gMetal=metal*.92;
  gCoat=coat*.38; gSelf=.64;
  gLine=vec3(.142,.053,.088);gLineK=.6;
  return s;
}`;

const BODY = TEXTILE + /* glsl */`
Surf surface(vec3 p, vec3 N){
  float x=p.x,y=p.y,z=p.z, ax=abs(x);
  vec3 q=vec3(ax-.141,y-1.408,z+.012);
  float t=(q.x-q.y)*.7071, r=length(vec2((q.x+q.y)*.7071,q.z));
  float cuff=t-(x<0.?.197:.105)-.021*sin(31.*q.z);
  float slope=x-.086;
  float lapel=y-1.346-x*.81+.009*cos(x*22.)+.75*(slope+sqrt(slope*slope+.00043));
  float opposite=-x-.072;
  float neck=y-1.335+min(.014,.32*x)+.024*sin(14.*x)+.48*(opposite+sqrt(opposite*opposite+.00042));
  bool sleeve=t>.018&&r<.074;
  vec2 uv=vec2(x,y+.28*x);
  float flowers=damask(uv*28.);
  float seam=vein(uv*9.);
  vec3 silk=mix(ebony,lapis,.43+.16*sin(y*112.+6.*sin(x*43.))+.26*flowers);
  if(sleeve){
    if(cuff>0.) {
      float k=max(stitch(cuff-.004,.0024),stitch(cuff-.024,.001));
      k=max(k,stitch(t-.453,.0019));
      return cloth(cuff<.021?wine:mix(silk,ebony,.48),max(k,seam*.56),.56);
    }
  }else if(y<1.08){
    float top=y-(x>0.?.641:.541)-.036*cos(26.*(ax-.09))-.13*z;
    float trim=ax-.094-.019*cos(16.*y);
    float k=max(stitch(top,.002),stitch(top+.018,.001));
    k=max(k,stitch(y-.153+.026*sin(ax*49.),.0017));
    vec3 c=top>0.?mix(vec3(.232,.142,.186),lapis,.45*flowers):mix(ebony,silk,.45);
    if(top<0.&&top>-.016)c=wine;
    float leaf=stitch(abs(trim)-.007-.006*cos(67.*top),.0007);
    k=max(k,.79*leaf*smoothstep(.031,.057,z)*(1.-smoothstep(-.04,-.019,top)));
    Surf boot=cloth(c,max(k,.29*seam),top>0.?.08:.61);
    gSheer=0.;
    return boot;
  }else if(y<1.445 && min(lapel,neck)<0.){
    vec3 c=lapel<0.?mix(pearl,vec3(.787,.655,.602),.21*flowers+.10*sin(117.*lapel)):silk;
    float d=abs(min(lapel,neck));
    if(d<.032)c=d<.011?vermilion:ebony;
    // Fold at the inner edge of the pearl lapel.
    if(lapel<0.){
      float ridge=abs(lapel);
      c*=.946+.046*cos(224.*ridge+3.*x)+.041*sin(74.*(y+.28*x)+sin(45.*x));
      if(ridge<.027)c=mix(ebony,wine,smoothstep(.011,.023,ridge));
    }
    float k=max(stitch(d-.002,.0016),max(stitch(d-.012,.0014),stitch(d-.03,.001)));
    k=max(k,stitch(d-.020-.004*sin(x*311.),.00072));
    if(lapel<0.)k=max(k,max(stitch(lapel+.002,.0016),stitch(lapel+.026,.0011)));
    Surf fabric=cloth(c,max(k,seam*.42),.06);
    gLit=smoothstep(-.11,.21,dot(N,uLightDir));
    return fabric;
  }
  if (!sleeve && y<1.419) return cloth(mix(ebony,silk,.32),.15*seam,.08);
  Surf s=cloth(vec3(1.,.891,.854),0.,0.);
  float hollow=(y-1.413-.18*ax+.008*cos(51.*x))/.0059;
  float ridge=exp(-hollow*hollow)*smoothstep(.02,.04,ax)*(1.-smoothstep(.075,.124,ax))*smoothstep(.0,.036,z);
  s.base-=vec3(.024,.091,.071)*ridge;
  s.base*=1.-vec3(.021,.093,.07)*smoothstep(1.48,1.515,y);
  gShadeK=0.;
  s.skin=1.;s.spec=.048;s.rim=.46;
  return s;
}`;

// Material numbers in aData.x allow each articulated piece a single draw.
const GOLD=0, RED=1, INK=2, IVORY=3, RUBY=4, PETAL=5, SKIRT=6, LINING=7, OBI=8, SLEEVE=9, FAN=10;
const COURT = TEXTILE + /* glsl */`
Surf surface(vec3 p,vec3 N){
  float id=floor(vData.x+.5), u=vData.y,v=vData.w;
  float edge=min(u,1.-u);
  vec2 q=vec2(u*13.,v*5.);
  float flower=damask(q*vec2(1.83,1.17)), branch=vein(q*.66);
  if(id<5.5){
    if(id<.5)return cloth(leafGold,1.,0.);
    vec3 c=id<1.5?vermilion:id<2.5?ebony:id<3.5?pearl:id<4.5?wine:mix(wine,vermilion,smoothstep(.02,.89,v));
    Surf s=cloth(c,0.,id<4.5?.72:.22);
    if(id>3.5&&id<4.5){s.emis=vec3(.32,.014,.011);s.spec=.77;s.gloss=86.;}
    return s;
  }
  float k=max(stitch(v-.965,.0047),stitch(v-.91,.0028));
  vec3 c=mix(ebony,lapis,.37+.39*flower+.17*cos(25.*u+v*7.));
  if(id<7.5){
    if(id>6.5)c=mix(wine,vermilion,.24+.27*v);
    c*=.93+.112*cos(112.*u+3.*v)+.048*sin(v*42.+8.*u)*v;
    if(v>.93||edge<.019)c=wine;
    k=max(k,max(stitch(edge-.017,.0013),stitch(edge-.003,.0015)));
    k=max(k,.72*branch);
    float vine=.664+.11*sin(29.*u)+.067*cos(74.*u);
    float band=1.-smoothstep(.079,.153,abs(v-vine));
    k=max(k,.76*flower*band);
    k=max(k,stitch(v-vine,.0017)*.76);
    k=max(k,stitch(v-.87-.021*cos(144.*u),.003));
  } else if(id<8.5){
    c=mix(wine,vermilion,.32+.22*flower+.14*cos(21.*v+7.*sin(6.28*u)));
    k=max(stitch(v-.04,.012),stitch(v-.95,.012));
  } else if(id<9.5){
    c=mix(pearl,vec3(.57,.404,.366),.15*flower+.09*sin(u*43.+3.*v));
    if(v>.732)c=v>.92?wine:ebony;
    k=max(k,max(stitch(v-.742,.011),stitch(v-.782,.004)));
    k=max(k,branch*.52);
  } else {
    c=mix(ebony,wine,v*v);
    k=max(stitch(edge-.06,.036),max(branch,.9*flower));
  }
  return cloth(c,clamp(k,0.,1.),.056);
}`;

const TRAIN = TEXTILE + /* glsl */`
Surf surface(vec3 p, vec3 N){
  float id=floor((vData.w+2.)*.25), u=abs(vData.w-4.*id),v=vData.x;
  vec2 q=vec2(u*1.65+sin(v*6.)*.5,v*8.);
  float loom=damask(q), k=vein(q*.47);
  float spot=smoothstep(.51,.96,v+.087*u);
  float vine=.48+.109*cos(v*21.+id*2.7)+.25*sin(v*9.);
  float stem=stitch(u-vine,.007)*smoothstep(.19,.73,v);
  vec3 c=mix(ebony,lapis,.48+.26*loom+.23*sin(13.*u+18.*v));
  if(id>1.5)c=mix(wine,vermilion,.35+.26*v+.23*loom);
  else c=mix(c,wine,vData.y);
  if(id>3.5)c=mix(pearl,c,smoothstep(.36,.86,v));
  float h=v+.061*u;
  k=max(k*.72,loom*spot);
  k=max(k,max(stitch(u-.863,.021),stitch(h-.932,.0028)));
  k=max(k,stitch(h-.89-.013*cos(u*16.),.002));
  return cloth(c,clamp(k,0.,1.),.09);
}`;

const PI = Math.PI, TAU = PI * 2;
const ring = (n,point) => Array.from({length:n},(_,i)=>point(i/n));
const path = (n,point) => Array.from({length:n+1},(_,i)=>point(i/n));
const none = () => [[0,0,0,0],[1,0,0,0]];
const opts = {hero:true,aData:true,doubleSide:true,outline:false,defines:{DOUBLE_SIDED_N:1}};
class Pieces extends Atelier {
  constructor(h) { super(h.rig,h.pal,COURT,{},'Mikage'); this.h=h; }
  geometry(skin=false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
    g.setAttribute('aData',new THREE.Float32BufferAttribute(this.d,4));
    if(skin){
      g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.si,4));
      g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(this.sw,4));
    }
    g.setIndex(this.ix);
    return g;
  }
  mount(parent,name) {
    const m=this.h._mk(this.geometry(),COURT,{...opts,shadow:false});
    m.name=name;
    parent.add(m);
    return m;
  }
  bind(){
    const h=this.h, g=this.geometry(true);
    const set=makeToonSet(COURT,{...opts,skinning:true});
    const mesh=new THREE.SkinnedMesh(g,applyToonSet(g,set));
    mesh.bind(h.rig.skeleton,new THREE.Matrix4());
    mesh.name='紅椿 • court dress';
    mesh.userData.authoredPieces=this.parts;
    mesh.frustumCulled=false;
    h.group.add(mesh);
    h.garments.push({mesh,set,geometry:g});
    h.sets.push(set);
    h._ownGeo.push(g);
    h.bodyMorphs.push(prepareBodyMorph(mesh));
  }
  bead(p,r,slot=IVORY,w=none) {
    const small=this.h.lite||r<.0027;
    const g=new THREE.SphereGeometry(r,small?6:9,small?4:6);
    return this.add(g.translate(...p),slot,w);
  }
  wire(points,r=.00086,w=none,slot=GOLD,loop=false){
    const steps=Math.max(8,Math.ceil(points.length*(this.h.lite?1:1.55)));
    return this.add(tube(points,r,loop,steps),slot,w);
  }
  // A pierced marquise leaf, a bent midrib and a curved return wire.
  leaf([x,y,z],angle,len,width,w=none,fill=-1){
    const c=Math.cos(angle),s=Math.sin(angle);
    const p=(u,v)=>{
      const a=v*len, b=width*Math.sin(PI*v)*(.19+u);
      return [x+a*c-b*s,y+a*s+b*c,z+.094*a+.25*width*Math.sin(PI*v)*(1-u*u)];
    };
    for(const side of [-1,1])this.wire(path(7,v=>p(side,v)),width*.097,w);
    this.wire(path(6,v=>p(-.34,v)),width*.063,w);
    if(fill>=0)this.add(grid(10,4,(u,v)=>p(2*u-1,v)),fill,w);
    this.bead(p(0,.77),.23*width,GOLD,w);
  }
  // Each petal is rounded, cupped inward near its rim and curls up to meet the next one.
  blossom([x,y,z],r,w=none){
    for(let row=0;row<3;row++){
      const count=[8,6,5][row], k=[1,.74,.46][row];
      const a0=row*.73;
      for(let j=0;j<count;j++){
        const a=a0+TAU*j/count, c=Math.cos(a),s=Math.sin(a);
        const point=(u,v)=>{
          const t=u*2-1;
          const l=r*k*(.15+.85*v-.11*t*t*v-.022*Math.cos(t*6)*v);
          const b=r*.42*Math.pow(Math.sin(PI*(v*.74+.026)),.73)*t*(1-.135*row);
          return [x+l*c-b*s,y+l*s+b*c,z+r*(.13*row+.23*v*v+.15*t*v+.079*t*t-.135*Math.sin(PI*v))];
        };
        const cuts=this.h.lite?4:6;
        this.add(grid(cuts,cuts,point),PETAL,w);
        if(row===0&&j%2===0)this.wire(path(7,u=>point(u,1)),r*.014,w);
      }
    }
    this.bead([x,y,z+r*.44],r*.164,GOLD,w);
    for(let i=0;i<8;i++){
      const a=TAU*i/8;
      this.bead([x+r*.21*Math.cos(a),y+r*.21*Math.sin(a),z+r*.44],r*.052,IVORY,w);
    }
  }
}

function comb(h){
  const a=new Pieces(h),root=h._headLocalGroup();
  const base=[.096,1.663,.089];
  // Gold pins radiate upward from under one side of the camellia.
  for(let i=0;i<8;i++){
    const t=i/7, ang=.11+t*1.44, len=.061+.024*Math.sin(t*PI)+(i%2)*.011;
    const y=1.661+len*Math.sin(ang),x=.080+len*Math.cos(ang),z=.036-.024*t;
    a.wire([[.058,1.64,.052],[.091,1.676,.044],[x,y,z]],.0011);
    a.bead([x,y,z],i%2?.0025:.00168,i%2?IVORY:GOLD);
  }
  for(const [ang,len,width,fill] of [[-.22,.059,.009,INK],[.04,.073,.009,-1],[.45,.071,.014,INK],[.9,.081,.014,-1],[1.21,.073,.011,RED],[1.86,.06,.009,INK],[2.16,.067,.008,-1]]){
    a.leaf([base[0],base[1],.064],ang,len,width,none,fill);
  }
  a.blossom(base,.031);
  a.blossom([.077,1.692,.092],.015);
  // The reverse side of the comb is visible when she turns.
  a.wire([[.085,1.658,.051],[.104,1.677,.012],[.079,1.687,-.058],[.022,1.695,-.09]],.002);
  a.mount(root,'椿簪 • pierced gold');
  // Three falls of silk and seed pearls on one sprung bridge.
  const drops=new Pieces(h);
  for(let j=0;j<3;j++){
    const x=.012*j, y=.005*j, l=[.074,.102,.056][j];
    drops.wire([[0,0,0],[x,y,0],[x+.004,-l*.55+y,.002],[x+.007,y-l,.007]],.00068);
    for(let i=1;i<6;i++){
      const t=i/6;
      drops.bead([x+.007*t,y-l*t,.007*t*t],i===3?.00248:.00157,i%2?IVORY:GOLD);
    }
    drops.gem([x+.007,y-l,.007],.0048,RUBY,none,1.7);
    drops.bead([x+.007,y-l-.007,.007],.0027,GOLD);
    for(let i=0;i<5;i++){
      const b=(i-2)*.00155;
      drops.wire([[x+.007,y-l-.008,.007],[x+.008+b*.4,y-l-.021,.009],
        [x+.007+b,y-l-.048+Math.abs(b),.011+Math.cos(i)*.001]],.00087,none,i===4?GOLD:RED);
    }
  }
  h.pendant=drops.mount(root,'Seed pearls • silk tassels');
  h.pendant.position.set(.109,1.659,.056);
  for(const side of [1,-1]){
    const d=new Pieces(h);
    d.bead([0,0,0],.0045,GOLD);
    d.bead([0,0,.003],.0031,RUBY);
    d.leaf([0,-.002,0],-PI*.5,.041,.008);
    d.bead([0,-.023,.004],.004,IVORY);
    d.gem([0,-.05,.003],.0044,RUBY,none,2.1);
    const e=d.mount(root,'Ruby • ear drop');
    e.position.set(side*.093,1.591,.049);
    h.earrings.push(e);
  }
}

function dress(h){
  const a=new Pieces(h),rig=h.rig.index;
  // Hip and thigh weights crossfade through the wrap instead of crossing the leg split.
  const hips=(x,y)=>{
    const spine=ease(1.013,1.165,y), leg=1-ease(.705,.96,y), left=ease(-.072,.072,x);
    return [[rig.hips,rig.spine,rig.thighL,rig.thighR],[1-spine-leg,spine,leg*left,leg*(1-left)]];
  };
  const fixed=name=>()=>[[rig[name],0,0,0],[1,0,0,0]];
  const trunk=trunkOf(h.body.mesh.geometry);
  const rows=trunk.hang(path(30,t=>1.115-.53*t),1.115,.009,2.65,3.1);
  for(const r of rows) {
    const flare=Math.max(0,.961-r[0]);
    r[1]+=flare*.24;r[2]+=flare*.17;r[3]+=flare*.17;
  }
  const shell=shellOf(rows,2.65);
  // The long panel crosses the short lining with a falling S-shaped hem.
  function wrap(u,v,outer){
    const phi=outer?-.63+TAU*1.012*u+.39*v*v:TAU*u;
    const bias=.042*Math.cos(phi-.27)+.044*Math.cos(phi*2+.5);
    const fall=outer?.384-.144*Math.exp(-7*u)-.055*Math.pow(u,5):.336;
    const y=1.098-v*(fall-bias);
    const fluted=v*v*(.009*Math.cos(18*phi+v*2)+.004*Math.cos(36*phi+3*v));
    return shell.at(phi,y,fluted+(outer?.011+.003*u:.002));
  }
  for(const upper of [false,true]){
    const p=(u,v)=>wrap(u,v,upper);
    a.add(grid(h.lite?18:26,h.lite?72:112,p,true),upper?SKIRT:LINING,hips);
    if(upper){
      a.wire(path(86,t=>p(t,1)),.00151,hips);
      for(const s of [0,1])a.wire(path(21,t=>p(s,t)),.00153,hips);
    }
  }
  // Folded obi, lined piping, two braided cords and a carved side clasp.
  const belt=shellOf(trunk.rows(path(13,t=>1.035+.145*t),y=>.013+.015*(1-ease(1.035,1.13,y)),2.65,3.2),2.65);
  const band=(u,v,lift=0)=>{
    const ang=TAU*(u-.5), y=1.169-.111*v+.013*Math.sin(ang+.6)-.011*Math.cos(2*ang+v);
    return belt.at(ang,y,lift+.0015*Math.sin(28*v+2*Math.cos(ang*2)));
  };
  a.add(grid(h.lite?11:18,h.lite?52:72,band,true),OBI,hips);
  for(const v of [0,1])a.wire(ring(54,u=>band(u,v)),.0032,hips,INK,true);
  for(const v of [.064,.93])a.wire(ring(54,u=>band(u,v,.001)),.00136,hips,GOLD,true);
  for(const j of [-1,0,1]){
    const p=u=>band(u,.54+.041*j+.10*Math.sin(TAU*u+.77)+.055*j*Math.cos(TAU*3*u),.0039);
    a.wire(ring(46,p),j===0?.0033:.00183,hips,j?GOLD:INK,true);
  }
  const clasp=band(.418,.46,.016);
  const [x,y,z]=clasp;
  for(const j of [-1,1]){
    a.leaf(clasp,.56*j,.068,.012,hips,INK);
    a.leaf([x,y,z-.008],PI-j*.65,.048,.011,hips);
    const chain=t=>{
      const drop=(.064+.018*j)*Math.sin(PI*t);
      const k=1.061-drop+.012*t;
      return shell.at(-.51+1.49*t,k,.03+.007*Math.sin(PI*t));
    };
    a.wire(path(20,chain),.00122,hips);
    for(let i=1;i<10;i++)a.bead(chain(i/10),.00176,j===1?GOLD:IVORY,hips);
    a.bead(chain(1),.0041,GOLD,hips);
  }
  a.blossom(clasp,.037,hips);
  const link=shell.at(.98,1.073,.030);
  a.gem(link,.0081,RUBY,hips,1.82);
  a.leaf(link,-2.01,.042,.009,hips);
  for(let i=0;i<3;i++){
    const l=[.084,.133,.102][i];
    const p= t=>[x+(i-1)*.016*t,y-l*t,z+.017*t+.006*Math.sin(t*PI)];
    a.wire(path(6,p),.00112,hips);
    a.gem(p(.89),.007,RUBY,hips,1.56);
    a.bead(p(1),.0031,GOLD,hips);
  }
  // Narrow lacquer collar. The front opens into a small filigree pendant.
  const choker=fixed('neck');
  const collar=(u,v)=>{
    const phi=(u-.5)*TAU;
    return [(.050-.005*v)*Math.sin(phi),1.459+v*.028-.012*Math.cos(phi),(.051-.006*v)*Math.cos(phi)-.011];
  };
  a.add(grid(4,52,collar),INK,choker);
  for(const v of [.09,.84])a.wire(ring(45,u=>collar(u,v)),.00123,choker,GOLD,true);
  a.leaf([0,1.471,.044],-PI*.5,.044,.011,choker);
  a.gem([0,1.446,.051],.0088,RUBY,choker,1.6);
  for(const side of [-1,1]){
    const p=t=>[side*.044*t,1.441+.027*t*t-.007*Math.sin(PI*t),.048-.035*t*t];
    a.wire(path(9,p),.00076,choker);
    for(let i=2;i<11;i++)a.bead(p(i/11),i%2?.00118:.00158,IVORY,choker);
  }
  a.bead([0,1.424,.051],.003,GOLD,choker);
  a.gem([0,1.414,.054],.0048,RED,choker,1.82);
  for(const s of [-1,1])a.wire([[0,1.442,.049],[s*.032,1.451,.038],[s*.045,1.461,.008]],.00104,choker);

  // One articulated pearl sleeve and two cuff bands follow the arm twist.
  for(const side of [1,-1]){
    const end=side===1?'L':'R', S=h.rig.baseBind[rig['uarm'+end]];
    const arm=(x,y)=>{
      const k=ease(.213,.311,(Math.abs(x)-Math.abs(S.x)+S.y-y)*Math.SQRT1_2);
      return [[rig['uarm'+end],rig['farm'+end],0,0],[1-k,k,0,0]];
    };
    const point=(t,phi,r)=>{
      const a=r*Math.cos(phi);
      return [S.x+side*(t+a)*Math.SQRT1_2,S.y+(-t+a)*Math.SQRT1_2,S.z+r*Math.sin(phi)];
    };
    if(side===1){
      const sleeve=(u,v)=>{
        const ang=TAU*u;
        const l=.058+.204*v+.028*Math.cos(ang)*v;
        const rad=.054+.009*Math.sin(PI*v)+.013*v+.004*Math.cos(8*ang+v*3);
        return point(l,ang,rad);
      };
      a.add(grid(h.lite?12:20,h.lite?36:52,sleeve),SLEEVE,arm);
      for(const v of [.01,.96,1])a.wire(ring(43,u=>sleeve(u,v)),.0018,arm,v===1?RED:GOLD,true);
      const brooch=point(.076,.84,.063);
      a.leaf(brooch,1.28,.054,.012,arm,INK);
      a.leaf(brooch,.68,.067,.009,arm,RED);
      a.leaf(brooch,.98,.075,.012,arm);
      for(const j of [0,1]){
        const points=path(20,t=>sleeve(.14+.45*t,.054+.079*j+(.29+.12*j)*Math.sin(PI*t)));
        a.wire(points,.0011,arm);
        for(let i=2;i<19;i+=2)a.bead(points[i],.00182,j?IVORY:GOLD,arm);
      }
      a.leaf(brooch,-.63,.071,.012,arm);
      a.blossom(brooch,.024,arm);
    }
    const t0=side===1?.418:.187;
    const radius=side===1?.037:.045;
    const cuff=(u,v)=>point(t0+.037*v+.008*Math.sin(TAU*u),TAU*u,radius+.0014*Math.sin(v*17));
    a.add(grid(h.lite?5:8,h.lite?24:36,cuff),INK,arm);
    for(const v of [0,.17,.89])a.wire(ring(30,u=>cuff(u,v)),.00142,arm,GOLD,true);
    a.gem(cuff(.22,.51),.007,RUBY,arm,1.34);
    if(side===-1){
      const p=t=>point(.147+.037*Math.sin(2*PI*t+.53),TAU*t,.0428);
      a.wire(ring(36,p),.00131,arm,GOLD,true);
      for(let i=1;i<8;i++)a.bead(p(i/21),.00194,IVORY,arm);
      a.leaf(cuff(.20,.13),1.92,.044,.009,arm);
    }
    for(const t of [.463,.471])a.wire(ring(24,u=>point(t,TAU*u,.028)),.0016,arm,t===.463?GOLD:RED,true);
  }
  a.bind();
}

function train(h){
  const strands=[];
  function add(bone,point,normal,width,profile,extra={}){
    const rest=path(h.lite?12:17,t=>h._boneLocal(bone,point(t)));
    strands.push({bone:h.rig.b(bone),rest,normal:V(...normal).normalize(),width,thick:.0036,profile,
      stiff0:.52,stiff1:.009,stiffPow:3.2,damping:.938,gravityScale:.73,
      bend:.52,carry:.29,radius:.026,pin:2,tipExt:.006,...extra});
  }
  for(const s of [1,-1]){
    const len=s>0?.839:.695;
    add('hips',t=>[s*(.103+.089*ease(0,.31,t)+.05*t),1.105-len*t,-.068-.131*ease(0,.26,t)-.115*t],
      [s*.45,0,-1],.211,t=>(.32+.71*ease(0,.31,t))*(1-.68*ease(.845,1,t)));
  }
  for(const s of [1,-1]){
    add('hips',t=>[s*(.139+.102*ease(0,.43,t)+.093*t),1.097-(s>0?.624:.813)*t,-.029-.115*ease(0,.41,t)-.115*t],
      [s*.49,0,-1],.044,t=>.88+.32*t-.65*ease(.912,1,t),{stiff0:.51,stiff1:.005,carry:.34});
  }
  // Furisode pleat at the elbow, cut to a narrow point.
  add('uarmL',t=>[.313+.067*t,1.233-.438*t,-.064-.135*t],[1,0,-.46],.149,t=>.77+.27*t-.61*ease(.83,1,t),
    {stiff0:.061,stiffPow:5,carry:.19,stiff1:.0009,gravityScale:1.12,damping:.906});
  const set=makeToonSet(TRAIN,{hero:true,aData:true,outline:false});
  const silk=new SoftSystem(strands,[set.main,set.shadow],{hz:h.lite?60:120,ring:12,gravity:-7.45,colliders:h._colliders(),strandId:true});
  silk.followPose=true;
  applyToonSet(silk.geometry,set);
  silk.mesh.name='裳 • split court train';
  h.softs.push(silk);
  h.scene.add(silk.mesh);
  h.sets.push(set);
  h.cape=silk;
}

// The shared rig and hair use the same solvers as the player. No legacy mask,
// suit plates, ears or hair clips are built for this character.
class CourtHeroine extends Heroine {
  _accessories() { this.tailRoots=[]; this.earrings=[]; this.gear=[]; }
  update(dt, floorY = 0) {
    super.update(dt, floorY);
    const u = this.head.set.uniforms, speech = u.uDiction.value;
    // Use the existing syllable clock, smoothing the vowels without moving the nose.
    const vowel = this.talk > 0 ? this._tm : null;
    const aperture = vowel === MOUTHS.ah ? .94 : vowel === MOUTHS.oh ? .73 : vowel === MOUTHS.ee ? .39 : 0;
    speech.x += (aperture - speech.x) * (1 - Math.exp(-dt * 28));
    speech.y += ((vowel === MOUTHS.oh ? .76 : vowel === MOUTHS.ee ? 1.19 : 1) - speech.y) * (1 - Math.exp(-dt * 21));
    if (this.studioFace || this.mouthOverride != null || this.expr === FACE.shout) { speech.x = 0; return; }
    if (vowel != null || speech.x > .001) {
      const mouth = (FACE_DEF[this.expr] || FACE_DEF[0])[1];
      u.uMouthTile.value.set(mouth%4, Math.floor(mouth/4));
    }
  }
}

export function createMikage(scene,{lite=false,faceRes=1024,faceEdge=lite?2048:4096}={}){
  const pal={
    ...PAL_MIKAGE,suitStyle:8,frameShape:{hip:.94,thigh:.89,bust:.86,ribs:.96,waist:.98},
    suit:[.084,.061,.105],white:[.964,.92,.84],accent:[.74,.09,.14],
    hairSilk:true,hair:[.768,.758,.824],hairHi:[1,.975,.945],
    hairIn:[.326,.192,.286],hairIn2:[.72,.135,.171],
    face:{...PAL_MIKAGE.face,persona:'mikage',
      irisTop:'#2a0e2a',irisUpper:'#611730',irisMid:'#b41b3f',irisLow:'#fc654b',irisBottom:'#ffc587',
      irisRim:'#410d2c',pupil:'#270c22',irisScale:1.041,pupilWidth:.935,highlightScale:.91,
      irisGlow:'rgba(255,208,163,.85)',irisGlow2:'rgba(253,146,136,.38)',corona:'rgba(253,143,111,.56)',
      eyeHeight:.978,eyeTilt:.19,lash:'#2a1527',lashTip:'#743243',lowerLash:'rgba(78,30,55,.73)',
      brow:'rgba(94,58,73,.87)',browAngle:.025,crease:'rgba(181,95,102,.42)',
      blushK:.64,blush:'rgba(224,111,132,.175)',lip:'rgba(197,47,84,.50)',lipHi:'rgba(255,238,236,.77)',
      nose:'rgba(180,80,86,.53)',noseHi:'rgba(255,250,233,.6)',lipWidth:1.06,smile:.18}
  };
  const h=new CourtHeroine(scene,pal,{lite,faceRes,faceEdge,
    look:{outfit:'frame',hair:'silk',ears:false,bust:.46,hip:.5,waist:.49},weapon:'katana'});
  const old=h.body.set, set=makeToonSet(BODY,{hero:true,skinning:true});
  h.sets[h.sets.indexOf(old)]=h.body.set=set;
  h.body.mesh.material=applyToonSet(h.body.mesh.geometry,set);
  old.main.dispose();old.outline?.dispose();old.shadow?.dispose();
  comb(h);
  dress(h);
  train(h);
  h.setBody(...h.bodyAsked);
  h.resetSoft();
  h.setEyeSize(.893, .955);
  return h;
}

// Six long, curved leaves of a lacquer fan. All six use one geometry and material.
// The second form opens the fan into a turning chrysanthemum around the shoulders.
function fan(h,g){
  const a=new Pieces(h);
  const surface=(u,v)=>{
    const t=2*u-1, width=.041*Math.pow(Math.sin(v*PI),.64)*(.64+v*.51);
    return [.118*v*v+width*t,.415*v-.024*Math.abs(t)*Math.sin(v*PI),.018*Math.sin(PI*v)*(1-t*t)+.033*v*v];
  };
  a.add(grid(18,8,surface),FAN,none);
  for(const u of [0,1])a.wire(path(18,v=>surface(u,v)),.0022);
  a.wire(path(15,v=>surface(.57,v)),.0013);
  a.wire([[0,0,0],[-.044,.115,.012],[-.028,.208,.018],[.044,.327,.028],[.118,.415,.033]],.00154);
  // Pierced scallops and gilt spines catch the light as each leaf turns.
  for(let i=0;i<4;i++){
    const v=.24+i*.129;
    const root=surface(.55,v), next=surface(.86,v+.157);
    const tip=[next[0]+.024-.004*i,next[1]+.013,next[2]+.003];
    a.wire([root,[next[0]+.009,root[1]+.023,next[2]],tip],.00132);
    a.wire([root,[root[0]+.012,root[1]+.04,root[2]+.003],tip],.00112);
    a.bead(tip,.00272,IVORY);
  }
  for(let i=0;i<5;i++){
    const p=surface(.47,.37+i*.097);
    const q=surface(.055,.47+i*.097);
    a.wire([p,[q[0]-.003,p[1]+.013,p[2]+.004],q],.00113,none,i%2?GOLD:IVORY);
  }
  a.wire([[.001,0,.001],[-.021,.071,.012],[-.040,.102,.021],[-.056,.111,.014],[-.041,.087,.013],[.003,.064,.005]],.00143);
  a.bead([-.052,.105,.019],.0043,IVORY);
  a.bead([.044,.327,.028],.0039,RUBY);
  a.leaf([.073,.304,.033],1.09,.137,.012,none);
  a.leaf([.003,.103,-.012],1.39,.154,.018,none,RED);
  a.wire([[0,0,0],[.061,.087,.009],[.088,.184,.021],[.088,.296,.031],[.118,.415,.033]],.00213,none,RED);
  a.leaf([.011,.119,.025],1.33,.141,.017,none,RED);
  a.gem([.028,.18,.035],.011,RUBY,none,1.97);
  return a.mount(g,'扇 • lacquer leaf');
}

export class MikageRegalia {
  constructor(h,scene){
    this.h=h;this.scene=scene;this.form=0;this.formT=0;this.t=0;this.spin=0;
    this.anchor=V();this.drift=V();
    this.g=new THREE.Group();
    this.g.name='六弁 • imperial fan';
    h.group.add(this.g);
    h.sword.group.scale.set(1.1,1.34,1.1);
    this.blades=[];
    const mesh=fan(h,this.g);
    for(let i=0;i<6;i++){
      const m=i===0?mesh:mesh.clone();
      if(i)this.g.add(m);
      this.blades.push({mesh:m,out:0});
    }
    this.update(0,0);
  }
  setVisible(v){ this.g.visible=v; }
  setForm(f){ this.formT=f; }
  update(dt,yaw){
    this.t+=dt;
    this.form+=(this.formT-this.form)*(1-Math.exp(-dt*2.4));
    const f=this.form, t=this.t;
    this.spin+=dt*f*1.29;
    // Let a deep bow or a step lower the fan, while leaving a little follow-through.
    this.anchor.setFromMatrixPosition(this.h.rig.b('chest').matrixWorld);
    this.h.group.worldToLocal(this.anchor);
    this.anchor.y+=.027+.184*f+.017*Math.sin(t*1.5);
    this.anchor.z-=.307+.124*f;
    this.drift.lerp(this.anchor,dt>0?1-Math.exp(-dt*13):1);
    this.g.position.copy(this.drift);
    this.g.rotation.z=this.spin;
    for(let i=0;i<6;i++){
      const b=this.blades[i], s=i<3?-1:1, j=i%3;
      const open=.45+j*.30+.033*Math.sin(1.49*t+j)+.074*s;
      const a=s*(open*(1-f)+(.5+j)*PI/3*f);
      const r=.163+.137*f+.016*Math.sin(1.2*t+j);
      b.mesh.position.set(Math.sin(a)*r,Math.cos(a)*r,-.033*j);
      b.mesh.rotation.set(.084*Math.sin(t+.57*i),s*.13+.158*Math.sin(t*.71+i),-a);
      b.out=Math.max(0,b.out-dt*.55);
      const k=ease(0,.78,1-b.out);
      b.mesh.scale.set(s*k,k*(1-j*.084+.07*f-.078*s*(1-f)),k);
      b.mesh.visible=k>.015;
    }
  }
  launch(i,out){
    const b=this.blades[i%6];
    b.mesh.getWorldPosition(out);
    b.out=1;
    return out;
  }
  dispose(){
    // h._mk registers the shared geometry and shader for release in Heroine.dispose.
    this.h.group.remove(this.g);
  }
}
