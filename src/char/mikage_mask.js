// White porcelain, vermilion glass and rolled gold. One draw includes the back,
// bevels and the exposed edges of each shard.
import { makeToonSet } from './toon.js';

const T=THREE, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sat=u=>Math.max(0,Math.min(1,u));
const smooth=u=>{u=sat(u);return u*u*(3-2*u);};
const sq=x=>x*x;

// Cross sections are measured in mm in the head's bind frame. Distance
// along the brow continues round the temples after the outer canthus.
function curve(knots,s) {
  let i=0;
  while(i<knots.length-2 && knots[i+1][0]<s)i++;
  const a=knots[i],b=knots[i+1],lo=knots[i-1]||a,hi=knots[i+2]||b;
  const h=b[0]-a[0], t=sat((s-a[0])/h);
  return a[1]+(b[1]-a[1])*smooth(t)+h*t*(1-t)*
    ((1-t)*(b[1]-lo[1])/(b[0]-lo[0])-t*(hi[1]-a[1])/(hi[0]-a[0]));
}
// The brow follows a second arc in front of the nose. At the temples the
// plates turn sharply under her fringe. Dimensions in mm, in head space.
// The archived visor is a 103.5 mm spherical band. Its cheeks pass
// through this rig, so keep the parallel rails but fit the return instead.
const TOP=[[0,32.8],[18,33.6],[44,34],[62,33.6],[75,32],[88,30],[96,28]];
const HEM=[[0,-23],[9,-23.4],[21,-25.7],[37,-26.7],[54,-26],[68,-25],[78,-23],[90,-20],[96,-17]];
const X=[[0,0],[40,40],[52,51.5],[65,62],[78,70.7],[92,76.2],[96,77.3]];
const Z=[[0,93],[15,92.2],[32,89.2],[47,84.2],[58,78.9],[65,72.9],[78,58.8],[92,41],[96,35]];
// Resolve the recess of the red glass and both rolled lips in the mesh.
// The bottom ridge clears the cheekbones even with the hand-painted face normals.
const BEVEL=[0,.061,.108,.16,.24,.45,.62,.76,.835,.914,.958,.986,1];
function section(u,side,j){
  const s=Math.abs(u),x=Math.sign(u)*curve(X,s);
  const eye=6-.2*Math.abs(x),edge=curve(side>0?TOP:HEM,s);
  const y=eye+(edge-eye)*BEVEL[j],hem=Math.abs(y-edge);
  const nose=3.85*smooth((11-y)/29)*Math.exp(-sq(x/14.2));
  const recess=1.14*smooth((s-8)/9)*smooth((84-s)/14)*(1-smooth((Math.abs(y-eye)-1.9)/3.7));
  const lip=.64*Math.exp(-sq((hem-2.9)/1.6))-.91*(1-smooth(hem/1.6));
  const temple=smooth((s-38)/46);
  const cheek=2.85*smooth((5-y)/26)*smooth((s-8)/17)*smooth((80-s)/28);
  const z=curve(Z,s)+nose+cheek-.0034*sq(y-2);
  const relief=lip-recess;
  return {p:V(.001*(x+Math.sign(u)*temple*relief),1.61+.001*y,.001*(z+relief*(1-.85*temple))),n:V(),
    ink:[u,hem,y-eye],y};
}

// Mark the cracks in the unwrapped enamel. Clipping the plates against each
// fracture plane gives long clean edges even across the narrow bevels.
// Preserve the shading normal at a cut so it vanishes before the clash.
const SITES=[[-84,12],[-66,22],[-57,-9],[-39,17],[-29,-17],[-16,9],
  [-11,-11],[-4,-20],[1,6],[13,-9],[17,12],[35,-15],
  [39,19],[55,-20],[63,3],[67,25],[83,9]];
const PLANES=SITES.map(([x,y])=>SITES.filter(([u,v])=>x!==u||y!==v).map(([u,v])=>{
  const d=Math.hypot(x-u,y-v),nx=(x-u)/d,ny=(y-v)/d;
  return a=>nx*(a.ink[0]-.5*(x+u))+ny*(a.y-.5*(y+v));
}));
function clip(poly,dist){
  const cut=[];
  let a=poly[poly.length-1],da=dist(a);
  for(const b of poly){
    const db=dist(b);
    if(da*db<0){
      const t=da/(da-db);
      cut.push({
        p:a.p.clone().lerp(b.p,t), n:a.n.clone().lerp(b.n,t),
        y:a.y+(b.y-a.y)*t, ink:a.ink.map((v,i)=>v+(b.ink[i]-v)*t)
      });
    }
    if(db>=0)cut.push(b);
    a=b;da=db;
  }
  return cut;
}
function forge(){
  const points=[],faces=[],seam=new Map();
  for(const sign of [-1,1]){
    let left;
    for(let u=-96;u<=96;u+=2){
      const right=BEVEL.map((_,j)=>{
        if(!j&&seam.has(u))return seam.get(u);
        const a=section(u,sign,j);
        points.push(a);
        if(!j)seam.set(u,a);
        return a;
      });
      if(left)for(let j=0;j<BEVEL.length-1;j++){
        const a=left[j],b=right[j],c=right[j+1],d=left[j+1];
        if(sign>0)faces.push([a,b,c],[a,c,d]);
        else faces.push([a,c,b],[a,d,c]);
      }
      left=right;
    }
  }
  for(const [a,b,c] of faces){
    const n=b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p));
    a.n.add(n);b.n.add(n);c.n.add(n);
  }
  for(const a of points){
    a.n.normalize();
    let cost=Infinity;
    for(let i=0;i<SITES.length;i++){
      const [x,y]=SITES[i],d=sq(a.ink[0]-x)+sq(a.y-y);
      if(d<cost){a.id=i;cost=d;}
    }
  }
  const cells=SITES.map(()=>[]);
  for(const face of faces){
    const i=face[0].id;
    if(i===face[1].id&&i===face[2].id){cells[i].push(face);continue;}
    for(let k=0;k<cells.length;k++){
      let poly=face;
      for(const plane of PLANES[k]){
        poly=clip(poly,plane);
        if(poly.length<3)break;
      }
      if(poly.length>=3)cells[k].push(poly);
    }
  }
  const pos=[],norm=[],data=[],shard=[],cuts=[],indices=[];
  for(const [part,polys] of cells.entries()){
    const pivot=V(),edges=new Map(),weld=new Map();
    let area=0;
    // Key an edge by its unwrapped end points so both half-edges cancel.
    // Only the perimeter of each solid needs walls.
    function corner(a){
      const key=Math.round(a.y*1e5)*20000000+Math.round(a.ink[0]*1e5);
      if(weld.has(key))return weld.get(key);
      a={...a,key,n:a.n.clone().normalize()};
      weld.set(key,a);
      const side=Math.sign(a.ink[0])*smooth((Math.abs(a.ink[0])-18)/78);
      a.back=a.p.clone().addScaledVector(V(side,0,1-.89*Math.abs(side)).normalize(),-.002);
      a.crack=Infinity;
      for(const plane of PLANES[part])a.crack=Math.min(a.crack,Math.max(0,plane(a)));
      return a;
    }
    for(let k=0;k<polys.length;k++){
      const poly=polys[k]=polys[k].map(corner);
      let a=poly[poly.length-1];
      for(const b of poly){
        if(a.key!==b.key){
          const reverse=b.key+','+a.key;
          if(!edges.delete(reverse))edges.set(a.key+','+b.key,[a,b]);
        }
        a=b;
      }
      for(let j=2;j<poly.length;j++){
        const a=poly[0].p,b=poly[j-1].p,c=poly[j].p;
        const w=b.clone().sub(a).cross(c.clone().sub(a)).length();
        pivot.addScaledVector(a,w).addScaledVector(b,w).addScaledVector(c,w);
        area+=3*w;
      }
    }
    pivot.divideScalar(area);
    const seed=(part+.5)/cells.length;
    function emit(a,back,kind,wall){
      const id=pos.length/3;
      if(!wall){
        const previous=back?a.inner:a.outer;
        if(previous!==undefined){indices.push(previous);return;}
        if(back)a.inner=id;
        else a.outer=id;
      }
      indices.push(id);
      (back?a.back:a.p).toArray(pos,pos.length);
      const n=wall||a.n,w=back&&!wall?-1:1;
      norm.push(w*n.x,w*n.y,w*n.z);
      data.push(...a.ink,kind);
      shard.push(pivot.x,pivot.y,pivot.z,seed);
      cuts.push(a.crack);
    }
    for(const poly of polys)for(let j=2;j<poly.length;j++){
      const a=poly[0],b=poly[j-1],c=poly[j];
      if(a===b||b===c||a===c)continue;
      emit(a,false,0);emit(b,false,0);emit(c,false,0);
      emit(c,true,2);emit(b,true,2);emit(a,true,2);
    }
    for(const [a,b] of edges.values()){
      const wall=b.p.clone().sub(a.p).cross(a.p.clone().sub(a.back)).normalize();
      const kind=Math.max(a.crack,b.crack)<1e-5?3:1;
      const first=pos.length/3;
      emit(a,false,kind,wall);emit(a,true,kind,wall);emit(b,false,kind,wall);
      indices.push(first+2,first+1);
      emit(b,true,kind,wall);
    }
  }
  return {
    attributes:[['position',pos,3],['normal',norm,3],['aData',data,4],
      ['aShard',shard,4],['aBreak',cuts,1]].map(([name,a,n])=>[name,new Float32Array(a),n]),
    indices:new Uint16Array(indices)
  };
}

// Rematches reuse the immutable metalwork, including the split planes.
// Each wearer owns their GPU buffers and fracture clock.
let pattern;
function shell(){
  if(!pattern)pattern=forge();
  const g=new T.BufferGeometry();
  for(const [name,array,count] of pattern.attributes)
    g.setAttribute(name,new T.BufferAttribute(array,count));
  g.setIndex(new T.BufferAttribute(pattern.indices,1));
  return g;
}

const SHATTER=/* glsl */`
attribute vec4 aShard;
attribute float aBreak;
varying float vBreak;
uniform float uRelease;
uniform vec3 uFall;
vec3 spinMask(vec3 p, vec3 axis, float c, float s){
  return p*c+cross(axis,p)*s+axis*dot(axis,p)*(1.-c);
}
void deform(inout vec3 p,inout vec3 n){
  vBreak=aBreak;
  if(uRelease<=0.)return;
  vec3 pivot=aShard.xyz;
  float seed=aShard.w;
  vec3 wobble=fract(vec3(27.47,57.21,74.61)*seed)-.5;
  float side=pivot.x<0.?-1.:1.;
  // Brief resistance gives way to an accelerating burst. Outer pieces
  // shed slightly later and carry more momentum.
  float raw=max(0.,uRelease-.036*abs(wobble.y)-.36*abs(pivot.x));
  float t=raw*(.33+.67*smoothstep(.015,.31,raw));
  vec3 axis=normalize(vec3(.54,.42,side*.83)+wobble*1.26);
  float angle=t*side*(12.+12.*wobble.y);
  float c=cos(angle),s=sin(angle);
  vec3 velocity=vec3(side*(.48+abs(pivot.x)*9.6)+wobble.x*.68,
     .14+(pivot.y-1.61)*22.+wobble.y*.64,.57+wobble.z*.49);
  p=pivot+spinMask(p-pivot,axis,c,s)*(1.-smoothstep(.52,.91,t));
  p+=velocity*((1.-exp(-1.52*t))/.92)+uFall*(t*t);
  n=spinMask(n,axis,c,s);
}
`;

const LACQUER=/* glsl */`
varying float vBreak;
uniform float uFissure,uRelease;
float foil(float d,float w){
  float k=max(.04,fwidth(d)*.54);
  return clamp(w/k,0.,1.)*(1.-smoothstep(max(0.,w-k),w+k,abs(d)));
}
float squareV(float v){return v*v;}
Surf surface(vec3 p, vec3 N){
  float x=abs(vData.x),y=(p.y-1.61)*1000.,hem=vData.y,lid=vData.z;
  vec3 V=normalize(cameraPosition-vW), R=reflect(-V,N);
  float grazing=1.-clamp(dot(N,V),0.,1.);
  float front=1.-step(.5,vData.w);
  // White glaze in the light of the sky and the lacquered castle.
  float light=R.y+.31*R.x;
  float sky=exp(-squareV((light-.42)*5.6));
  float silk=exp(-squareV((R.x-.18*R.y+.28)*6.8));
  float bounce=exp(-squareV((R.y-.27*R.x+.41)*8.));
  float soft=smoothstep(-6.,18.,lid);
  vec3 c=mix(vec3(.625,.564,.627),vec3(.793,.75,.787),soft);
  c+=vec3(.12,.134,.21)*sky+vec3(.09,.051,.025)*bounce+vec3(.17,.173,.20)*silk;
  c+=vec3(.105,.088,.098)*exp(-squareV((lid+8.8)*.112));
  c*=1.-.22*smoothstep(14.,32.,y)-.17*exp(-squareV((hem-6.)*.37));
  c=mix(c,vec3(.60,.55,.72),.25*grazing);
  // The old twin slit angles are measured against head width, not arc
  // length. A garnet well gives each emitter a sharp, dark leading edge.
  float window=smoothstep(10.9,12.4,x+.85*lid)*(1.-smoothstep(73.,79.,x+1.42*lid));
  float radius=1.21+1.29*smoothstep(11.,38.,x)-1.52*smoothstep(51.,80.,x);
  float seat=window*foil(lid,radius+1.04);
  float glass=window*foil(lid,radius);
  float core=window*foil(lid-.05,.38*radius);
  float spill=window*exp(-abs(lid)*.19);
  c=mix(c,vec3(.28,.065,.092),.31*spill);
  c=mix(c,vec3(.11,.022,.067),seat);
  c=mix(c,vec3(.80,.012,.042),glass);
  // Broad, unbroken gold rims. Incised border, silk cord and gold leaf
  // have different widths so the wide rail survives at gameplay distance.
  float railWidth=mix(5.3,6.7,step(0.,lid));
  float rail=1.-smoothstep(railWidth-.38,railWidth+.22,hem);
  float line=foil(hem-railWidth-1.64,.32);
  float bevel=foil(hem-1.55,.49)+.7*foil(hem-railWidth+.81,.33);
  float lip=foil(lid+radius+1.13,.32)*window;
  float awning=foil(lid-radius-1.42,.39)*window;
  float tail=foil(lid+radius+3.6-.0047*squareV(x-30.),.27)*smoothstep(26.,32.,x)*(1.-smoothstep(45.,52.,x));
  lip=max(lip,max(awning,tail));
  c*=1.-.54*foil(hem-railWidth,.47);
  // Under-glaze waves at the ends of the band. They fade before they
  // become subpixel patterns and keep their orientation on each fragment.
  float waveMask=smoothstep(13.,53.,x)*(1.-smoothstep(1.1,2.5,fwidth(x)));
  vec2 q=vec2(x,y)*.125;
  vec2 pa=vec2(fract(q.x)-.5,fract(q.y)-.83);
  vec2 pb=vec2(fract(q.x+.5)-.5,fract(q.y+.5)-.83);
  float arcs=min(length(pa),length(pb))*8.;
  float waveLine=foil(arcs-2.6,.24)+foil(arcs-1.36,.21);
  float damask=waveLine*waveMask*(1.-seat);
  c=mix(c,vec3(.92,.754,.501),.46*damask);
  // A small pierced crescent in the centre, echoed by her hair comb.
  vec2 bridge=vec2(x,y-5.);
  float disk=length(bridge);
  float signet=foil(disk-7.27,.46);
  float moon=(1.-smoothstep(5.35,5.86,disk))*smoothstep(4.56,5.17,length(bridge-vec2(0,2.16)));
  float spindle=foil(x+.195*abs(bridge.y),2.62)*smoothstep(7.04,7.3,disk);
  float clasp=foil(abs(bridge.y-1.8)+1.49*x,1.79);
  float setting=1.-smoothstep(6.81,7.48,disk);
  c=mix(c,vec3(.24,.036,.085),setting);
  float fork=foil(x-.56*(abs(bridge.y)-7.12),.51)*(1.-smoothstep(14.,20.,abs(bridge.y)));
  float drop=foil(abs(bridge.y+14.)+.88*x,1.07);
  float detail=max(max(line,lip),max(signet,max(moon,max(spindle,max(fork,drop)))));
  float gilt=max(rail,detail)*front;
  float gold=.82+.19*silk+.17*sky+.25*bevel-.28*foil(hem-3.5,.55);
  c=mix(c,vec3(.99,.745,.366)*gold,gilt);
  c=mix(c,vec3(.26,.049,.087),foil(hem-.38,.49));
  c=mix(c,vec3(.18,.064,.1)+vec3(.47,.312,.147)*(1.-step(1.5,vData.w)),1.-front);
  float inner=smoothstep(.0,1.,uFissure);
  float pulse=.96+.04*sin(uTime*2.2);
  float glint=window*foil(lid-.98,.29)*smoothstep(19.,26.,x)*(1.-smoothstep(43.,71.,x));
  vec3 shine=front*(vec3(.44,.003,.019)*glass+vec3(1.68,.233,.18)*core+
      vec3(.19,.002,.016)*spill+vec3(.91,.29,.16)*(glint+clasp)+
      vec3(.46,.278,.12)*gilt*(.22+.74*bevel+.51*detail)+vec3(.026,.019,.027));
  shine*=pulse*(1.+.48*inner);
  float dist=vBreak;
  // Hold the first stress line at the moon during the lock. When the
  // camera cuts in, a gold seam runs along the enamel towards both ears.
  float spread=smoothstep(.68,1.,uFissure);
  float wave=17.*uFissure+96.*spread-length(vec2(vData.x+5.,.69*y));
  float seen=smoothstep(-2.,6.,wave);
  float spark=seen*(1.-smoothstep(6.,15.,wave));
  float fade=1.-smoothstep(.08,.31,uRelease);
  float crack=seen*fade*(foil(dist,.33)+.48*exp(-dist*1.15))*step(.002,uFissure);
  crack*=.5+.5*spread+.77*spark;
  if(vData.w>2.5)crack+=fade*.89*smoothstep(0.,.08,uRelease);
  Surf s;
  c=mix(c,vec3(.24,.056,.06),.81*seen*fade*foil(dist,.91)*step(.002,uFissure));
  s.base=c;s.skin=0.;s.spec=.13+.28*gilt;s.gloss=88.+46.*gilt;
  s.emis=shine+vec3(1.69,.96,.30)*crack;
  s.rim=.34;s.shadow=0.;
  gCoat=.4;gRough=.34-.14*gilt;gMetal=.08+.62*gilt;gReal=.38;gSelf=.6;
  return s;
}
`;
export class MikageMask{
  constructor(h){
    this.h=h;
    this.age=0;this.broken=false;
    this.set=makeToonSet(LACQUER,{hero:true,aData:true,outline:false,shadow:false,
      vertexDeform:SHATTER,uniforms:{uFissure:{value:0},uRelease:{value:0},uFall:{value:V()}}});
    this.set.uniforms.uFlash=h.head.set.uniforms.uFlash;
    this.set.uniforms.uDissolve=h.head.set.uniforms.uDissolve;
    this.mesh=new T.Mesh(shell(),this.set.main);
    this.mesh.name='御影 • 白磁ノ面';
    this.mesh.frustumCulled=false;
    h._headLocalGroup().add(this.mesh);
  }
  crack(u){
    if(!this.broken)this.set.uniforms.uFissure.value=sat(u);
  }
  breakApart(){
    if(this.broken||!this.mesh)return;
    this.crack(1);this.broken=true;
    const m=this.mesh;
    this.h.scene.attach(m);
    const inv=m.getWorldQuaternion(new T.Quaternion()).invert();
    this.set.uniforms.uFall.value.set(0,-2.95,0).applyQuaternion(inv);
  }
  update(dt){
    if(!this.broken||!this.mesh)return;
    this.age+=Math.max(0,dt);
    this.set.uniforms.uRelease.value=this.age;
    if(this.age>=.96)this.dispose();
  }
  dispose(){
    if(!this.mesh)return;
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.set.main.dispose();
    this.mesh=null;
  }
}
