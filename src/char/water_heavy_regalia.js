// Shizuru's tide armour. Each plate owns its trim, inlay and clasp, but all
// pieces share one skinned draw. Release is post-skin so the metal opens away
// from her even when a hand turns or the sword crosses in front of her.
import { grid, tube } from './rival_atelier.js';
import { classicToonSet } from './classic_body.js';
import { applyToonSet } from './toon.js';
import { GEAR_GLOW } from './gear_glow.js';

const UNLACE=/* glsl */`
attribute vec4 aPlate; // bind centre and time of unclasping
uniform float uArmorRelease;
varying float vUnlace;
void deform(inout vec3 p,inout vec3 n){
  float delay=aPlate.w;
  vData.z=0.;
  vUnlace=1.;
  if (uArmorRelease <= .0) return;
  float t=clamp((uArmorRelease-delay)/.445,0.,1.);
  vData.z=smoothstep(delay-.08,delay+.04,uArmorRelease)*.15 + t*.85;
  if (t<=.0) return;
  float side=sign(aPlate.x);
  float open=smoothstep(.0,.50,t);
  float sail=smoothstep(.16,1.,t);
  float glint=smoothstep(.64,1.,t);
  // All parts of a given plate are fastened to the same joint.
  vec3 centre=(bindMatrixInverse*getBoneMatrix(skinIndex.x)*bindMatrix*vec4(aPlate.xyz,1.)).xyz;
  vec3 q=p-centre;
  // Inner edge to outer edge, in each piece's local frame.
  vUnlace=.714-t+dot(position-aPlate.xyz,vec3(side*.70,.46,-.38));
  float angle=side*(.45*open+1.44*sail)*(.68+delay+.28*cos(87.*delay));
  mat2 fan=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
  float yaw=side*(open*.59+sail*2.25);
  mat2 turn=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw));
  q.xy=fan*q.xy; n.xy=fan*n.xy;
  q.xz=turn*q.xz; n.xz=turn*n.xz;
  // Waist lames fall away, pauldrons lift, bracers turn forward to clear them.
  float lift=.5+.5*cos((delay-.364)*24.);
  vec3 flight=vec3(side*(.139*open+(.32+delay*.23)*sail),
    (.094*lift-.047)*open+(.45*lift-.067)*sail-.18*glint*glint,
    (.087*open-.25*sail)*cos(delay*41.));
  p=centre+flight+q*(1.-glint);
}`;
// Fracture along tilted facets of a fixed lattice in bind space. The same
// edge clips drawing, ink and cast shadow, with no transparent sort changes.
const EDGE=/* glsl */`
varying float vUnlace;
float unlaceEdge(vec3 p) {
  if(vUnlace>.16) return 1.;
  vec2 lattice=vec2(abs(p.x)+p.z*.65,p.y-p.z*.37)*41.;
  lattice.x+=.62*lattice.y;
  vec2 tile=floor(lattice);
  float grain=fract(dot(tile,vec2(.5391,.7237)));
  return vUnlace+.074*(grain-.5);
}
`;
const SURF=/* glsl */`
${EDGE}
uniform vec3 C_BASE,C_LIGHT,C_ACCENT;
uniform float uFormGlow;
${GEAR_GLOW}
Surf surface(vec3 p,vec3 N){
  Surf s;s.skin=0.;s.spec=.50;s.gloss=78.;s.emis=vec3(0.);s.rim=.85;s.shadow=0.;
  float cut=unlaceEdge(p);
  if(cut<0.) discard;
  float id=vData.x,u=vData.y,t=vData.z,v=vData.w;
  vec3 silver=mix(C_LIGHT,vec3(.74,.87,.98),.67);
  vec3 blue=mix(C_BASE,vec3(.035,.104,.22),.66);
  vec3 aqua=mix(C_ACCENT,vec3(.18,.88,1.),.46);
  s.base=silver;gMetal=.56;gReal=.35;gRough=.23;gCoat=.27;
  if(id<.5){
    s.base=blue;gMetal=.45;gRough=.30;
  }else if(id<1.5){
    // A blue return under the rollover, miniature channel and polished crest.
    float border=.88+.035*cos(u*6.283);
    float edge=smoothstep(border-.035,border+.005,v);
    float score=1.-smoothstep(.001,.009,abs(v-border+.036));
    float side=1.-smoothstep(.035,.13,min(1.-u,u));
    s.base=mix(silver,blue,.83*edge+.46*score+.22*side);
    s.base*=.71+.29*smoothstep(.0,.19,v);
    // Seigaiha engraving under the lip. Fade the pattern before it aliases.
    vec2 grain=vec2(u*8.,v*4.);
    float aa=clamp(length(fwidth(grain)),.015,.45);
    float arcs=0.;
    for(int i=0;i<2;i++){
      vec2 band=fract(grain+.5*float(i))-.5;
      float d=length(band);
      float groove=min(abs(d-.42),abs(d-.28));
      arcs=max(arcs,(1.-smoothstep(.014,.018+aa,groove))*step(.015,band.y));
    }
    float engraving=arcs*(1.-smoothstep(.07,.29,aa))*smoothstep(.50,.84,v)*(1.-edge);
    s.base=mix(s.base,blue,.29*engraving);
    s.emis=.064*s.base;
    gH=.00025*(edge-score)-.00013*engraving;
  }else if(id<2.5){
    s.base=mix(silver,vec3(1.,.99,.88),.44);
    s.spec=.69;gMetal=.76;gRough=.16;gReal=.50;
  }else{
    s.base=mix(aqua,vec3(.75,.98,1.),.25);
    s.emis=gearGlow(aqua,.67*uFormGlow,p,N);
    s.spec=.55;gMetal=.21;gCoat=.47;
  }
  float flare=smoothstep(.0,.18,t)*(1.-smoothstep(.18,.40,t));
  float light=1.-smoothstep(.0,.082,cut);
  s.emis+=aqua*((id>2.5?1.85:.32)*flare+.65*smoothstep(.48,.88,t)+light*1.58);
  s.emis+=vec3(.85,1.,1.)*light*light;
  gLine=aqua;gLineK=light;
  return s;
}`;

const {sin,PI}=Math;
const arc=t=>sin(t*PI);
const sample=(n,at)=>Array.from({length:n+1},(_,i)=>at(i/n));
export function buildWaterHeavyRegalia(c){
  const {k,rig,limb,bodice,hem,bone,I}=c;
  const pivots=[];
  let weight;
  const start=name=>{weight=bone(name);};
  const end=(centre,delay)=>{
    while(pivots.length<k.p.length*4/3)pivots.push(...centre,delay);
  };
  const line=(at,id=2,r=.0019,n=14)=>k.add(tube(sample(n,at),r,false,n),id,weight);
  const stone=(p,r)=>{
    k.gem(p,r,2,weight,1.45);
    k.gem([p[0],p[1],p[2]+r*.27],r*.77,3,weight,1.46);
  };
  // A rolled hem with a contrasting edge, including a dark underside.
  function shell(at,rows=9,cols=18,reverse=false){
    k.add(grid(rows,cols,(u,v)=>at(u,v,0),reverse),1,weight);
    k.add(grid(2,cols,(u,v)=>at(u,1,-v*.006)),0,weight);
    for(const u of [0,1]) k.add(grid(rows,1,(t,v)=>at(u,v,-t*.005)),0,weight);
    line(u=>at(u,1,0),2,.0024,cols);
    line(u=>at(u,.945,.0007),3,.0011,cols);
  }
  // Raised enamel in the form of a water iris. It shares the same surface
  // coordinates as the metal, even on the curved face of a pauldron.
  function iris(at,x,w,y,h,r){
    for(const d of [-1,1]){
      const petal=(u,v)=>at(x+d*w*(.05+.97*v+.17*arc(v)+(u-.5)*.36*arc(v)),
        y+h*(.62-.48*v+.13*arc(v)),.0016+.0016*arc(u));
      k.add(grid(8,3,petal),0,weight);
      line(v=>petal(.1,v),2,.0011,8);
      line(v=>petal(.6,v),3,.00091,8);
    }
    const seal=(u,v)=>at(x+(u-.5)*w*.55*arc(v),y+h*v,.002+.005*arc(u)*arc(v));
    k.add(grid(9,4,seal),0,weight);
    for(const u of [0,1])line(v=>seal(u,v),2,.00125,9);
    stone(at(x,y+h*.49,.007),r);
  }
  for(const s of [-1,1]){
    const side=s>0?'L':'R';
    const A=limb.arm(s,rig.baseBind[I['uarm'+side]]);
    // The two halves leave the cross-lapel, brooch and obi visible.
    start('chest');
    const shellHalf=(u,v,h=0)=>{
      const a=.222+.42*(1-v)+u*(.79+.31*v);
      const y=1.380-.040*u-.158*v+.049*u*v-.023*arc(u);
      return bodice.at(s*a,y,.026+.009*arc(u)+.004*arc(v)+h);
    };
    shell(shellHalf,14,16,s>0);
    line(u=>shellHalf(u,.01,.0006),2,.0022,16);
    line(v=>shellHalf(.04,v,.001),2,.002);
    line(v=>shellHalf(.14+.18*arc(v),v,.001),0,.0024);
    line(v=>shellHalf(.14+.18*arc(v),v,.003),3,.0012);
    end(shellHalf(.50,.50),.327);

    // Domed shoulders over two shorter articulated lames. The crest sweeps
    // back rather than pointing into her cheek on a high guard.
    start('uarm'+side);
    for(let b=2;b>=0;b--){
      const cap=(u,v,h=0)=>{
        const a=-1.88+u*3.88;
        const t=.030+b*.041+(.056+.048*arc(u))*v-(b===0?.043*(1-v):.0);
        const crown=b===0?.037*arc(.07+v*.66)+.017*v:.026+.007*arc(v);
        return A(t,a,crown+.016*arc(u)-.005*b+.007*v*v+h);
      };
      shell(cap,10,24,s<0);
      if(!b){
        line(u=>cap(u,.17,.0006),2,.0022,18);
        iris(cap,.781,.12,.23,.58,.011);
        // A swept silver wave continues the shoulder line up and back.
        const crest=(u,v)=>{
          const t=.012+.038*u+v*(.052-.042*u);
          const a=-.38+.94*u-v*(.07+.86*u);
          const r=.092+(.031+.024*u)*v+.012*arc(u)+.020*v*v;
          return A(t,a,r-limb.armR(t));
        };
        k.add(grid(9,12,crest,s<0),1,weight);
        line(v=>crest(0,v),2,.002,10);
        line(v=>crest(1,v),2,.002,10);
        line(v=>crest(.62,v),0,.004,10);
        line(v=>crest(.62,v),3,.0021,10);
        line(u=>crest(u,1),2,.0018,8);
      }
      end(cap(.56,.53),.395-b*.028);
    }

    start('farm'+side);
    const guard=(u,v,h=0)=>{
      const f=.285+.164*v-.026*arc(u)*(1-v);
      return A(f,-.97+3.46*u,.021+.009*arc(u)+.006*v*v+.010*(1-v)+h);
    };
    shell(guard,12,20,s<0);
    line(u=>guard(u,.05,.001),2,.0027,18);
    line(v=>guard(.577+.08*arc(v),v,.001),2,.002);
    end(guard(.52,.51),.296);

    // Overlapping kusazuri stand away from the pleats, but stay clear of
    // the rapier hand. Keep the centre open so the legs read in profile.
    start('hips');
    for(let b=2;b>=0;b--){
      const skirtPlate=(u,v,h=0)=>{
        const f=.234*b+.345*v;
        const a=s*(.45+.35*f+(1.29-.10*f)*u);
        const y=1.085-.343*f-.051*arc(u)+.027*u-.032*arc(u)**6;
        const flare=.027+.085*f+.014*arc(u)+.025*v;
        return hem.at(a,y,flare+h);
      };
      shell(skirtPlate,8,24,s>0);
      for(const x of [.15,.86])line(v=>skirtPlate(x,v,.001),2,.0015,8);
      if(!b)iris(skirtPlate,.38,.19,.15,.68,.011);
      end(skirtPlate(.49,.47),.253-.026*b);
    }

    // Greaves are shaped around the actual calf at every row. A ridge down
    // the tibia catches a thin reflection all the way to the ankle.
    start('shin'+side);
    const leg=(phi,y,d)=>{
      const [x,rx,z,rz]=limb.legAt(y);
      return [s*(x+(rx+d)*sin(phi)),y,z+(rz+d)*Math.cos(phi)];
    };
    const shin=(u,v,h=0)=>{
      const a=(u-.50)*(3.64-.76*v);
      const y=.51-.291*v-.028*arc(u);
      return leg(a,y,.011+.009*(1-v)+.011*Math.pow(arc(u),8)+h);
    };
    shell(shin,17,18,s>0);
    line(v=>shin(.50,v,.001),2,.0024,18);
    for(const d of [-1,1])line(v=>shin(.50+d*(.19-.14*v),v,.001),0,.0019,14);
    end(shin(.50,.50),.14);
    const knee=(u,v,h=0)=>{
      const a=(u-.5)*(1.69+.97*arc(v)-.53*v);
      const y=.584+.054*arc(u)**4-v*(.074+.114*arc(u)**4);
      return leg(a,y,.021+.018*arc(v)*arc(u)+h);
    };
    shell(knee,10,20,s>0);
    line(u=>knee(u,.05,.001),2,.0024);
    iris(knee,.50,.30,.12,.65,.010);
    end(knee(.50,.50),.175);
  }
  const g=new THREE.BufferGeometry();
  for(const [key,size,values] of [['position',3,k.p],['normal',3,k.n],['aData',4,k.d],['skinWeight',4,k.sw],['aPlate',4,pivots]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(k.si,4));
  g.setIndex(k.ix);
  const set=classicToonSet(SURF,g,{hero:true,skinning:true,aData:true,bump:true,doubleSide:true,
    vertexDeform:UNLACE,uniforms:{...k.uniforms,uArmorRelease:{value:0}}});
  set.shadow.fragmentShader=set.shadow.fragmentShader.replace('void main(){',`
varying vec3 vBind;
${EDGE}
void main(){
  if(unlaceEdge(vBind)<0.)discard;
`);
  set.uniforms.uOutlineW.value=.00046;
  const mesh=new THREE.SkinnedMesh(g,applyToonSet(g,set));
  mesh.name=k.name;mesh.frustumCulled=false;
  mesh.bind(rig.skeleton,new THREE.Matrix4());
  mesh.userData.authoredPieces=k.parts;
  mesh.userData.costumePhaseRange=[0,0];
  mesh.userData.waterFirstArmor=true;
  return {name:k.name,mesh,set,geometry:g};
}
