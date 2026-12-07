// Shizuru's first form wears a light harness over her kimono: one owned skinned layer, shed in the second form.
// Every plate LIES on what is under it — the silk of her bodice, her sash, her skirt, her arms and legs — a few millimetres
// thick. (It was a broad cuirass of its own, 3 cm wider than her and 6 cm deeper, three waist lames, four tassets out to
// 24 cm, three lames on each shoulder and plates that stood 3 to 5 cm in front of her knees and shins: in it she read as a
// different, much heavier woman than the one who steps out of it. The second form is the figure; the harness now keeps it.)
import { Atelier, V, ease, grid, loft, plate, refine, limbsOf } from './rival_atelier.js';
import { GEAR_GLOW } from './gear_glow.js';
const SURF=/* glsl */`
uniform vec3 C_BASE,C_LIGHT,C_ACCENT;
uniform float uFormGlow,uCostumePhase;
${GEAR_GLOW}
Surf surface(vec3 p,vec3 N){
  Surf s;s.skin=0.0;s.spec=.48;s.gloss=78.0;s.emis=vec3(0.0);s.rim=.86;s.shadow=0.0;
  float id=vData.x,u=vData.y,v=vData.w;
  vec3 steel=mix(C_LIGHT,vec3(.51,.71,.76),.23);
  s.base=steel;gMetal=.58;gReal=.30;gRough=.25;gCoat=.28;
  if(id<.5){s.base=mix(C_BASE,vec3(.03,.13,.18),.3);s.spec=.36;gMetal=.42;}
  else if(id<1.5){s.base=steel;}
  else if(id<2.5){s.base=mix(C_LIGHT,vec3(.72,.88,.85),.3);s.spec=.64;gMetal=.74;gRough=.16;gReal=.5;}
  else if(id<3.5){s.base=mix(C_ACCENT,vec3(.84,1.0,.96),.18);s.emis=gearGlow(C_ACCENT,1.1*uFormGlow,p,N);s.spec=.6;gMetal=.25;gCoat=.45;}
  else{s.base=mix(C_BASE,C_LIGHT,.10);s.spec=.08;gMetal=.04;gRough=.65;}
  return s;
}`;
export function buildWaterHeavyRegalia(rig,pal,bodyGeo,base){
  const I=rig.index,PI=Math.PI,bone=name=>()=>[[I[name],0,0,0],[1,0,0,0]];
  const torso=(x,y)=>{const c=ease(1.16,1.30,y),h=1-ease(1.08,1.16,y);return [[I.spine,I.chest,I.hips,0],[(1-c)*(1-h),c,(1-c)*h,0]];};   // (as the silk under it: rival_costumes.js)
  const k=new Atelier(rig,pal,SURF,{C_BASE:{value:V(...pal.suit)},C_LIGHT:{value:V(...pal.white)},C_ACCENT:{value:V(...pal.accent)},uFormGlow:{value:1},uCostumePhase:{value:0}},'shizuru-first-form-tide-armour');
  const limb=limbsOf(bodyGeo);
  // a plate that lies on a curved surface: outline flat in two coordinates of it, cut finely, bent on; a bright line round it
  const lay=(outline,at,slot,w,{depth=.003,bulge=.002,lift=.0012,rim=2,rimR=.0012,passes=2}={})=>{
    const g=refine(plate(outline.map(q=>[q[0],q[1],0]),depth,bulge),passes),a=g.attributes.position;
    for(let i=0;i<a.count;i++){const q=at(a.getX(i),a.getY(i),a.getZ(i)+lift);a.setXYZ(i,q[0],q[1],q[2]);}
    g.computeVertexNormals();k.add(g,slot,w);
    if(rim!==null){const n=outline.length,loop=[];for(let i=0;i<n;i++){const A=outline[i],B=outline[(i+1)%n];for(let j=0;j<4;j++){const t=j/4;loop.push(at(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,lift+depth*.7));}}k.line(loop,rim,w,rimR,true);}
  };
  const seam=(points,w,r=.0015)=>k.line(points,3,w,r);
  // ---- the chest: a plate over each breast and one down the back, on the silk
  const F=base.bodice.front,B=base.bodice.back;
  for(const s of [-1,1]){
    lay([[.012,1.186],[.088,1.200],[.141,1.288],[.121,1.362],[.042,1.374],[.012,1.304]].map(q=>[s*q[0],q[1]]),F,1,torso);
    seam([[.024,1.210],[.052,1.262],[.062,1.318],[.094,1.350]].map(q=>F(s*q[0],q[1],.0056)),torso);
  }
  lay([[-.105,1.372],[.105,1.372],[.128,1.292],[.098,1.196],[0,1.176],[-.098,1.196],[-.128,1.292]],B,0,torso,{rim:2});
  // a low gorget leaves the face and the kimono's collar readable
  k.add(loft([[1.394,.067,.062,.061],[1.439,.058,.054,.054]],.42,PI*2-.42,0,7,46),1,torso);
  k.gem(F(0,1.352,.006),.009,3,torso,1.35);
  // ---- the waist: one band of steel on the sash, open behind
  {const O=base.obi,band=(u,v)=>O.at((u*2-1)*1.5,1.106+v*.044,.0024+.0012*Math.sin(v*PI));
    k.add(grid(4,44,band),1,torso);
    for(const v of [0,1]){const p=[];for(let j=0;j<=44;j++)p.push(O.at((j/44*2-1)*1.5,1.106+v*.044,.0036));k.line(p,2,torso,.0012);}
    k.gem(O.front(0,1.128,.006),.007,3,torso,1.3);}
  // ---- two tassets on the skirt, one over each thigh; none at the sides (the hip line stays hers)
  for(const s of [-1,1]){
    const a0=s*.66,on=(c,y,h)=>base.skirt.at(a0+c/.175,y,h);
    lay([[-.046,1.070],[.046,1.070],[.052,.985],[.034,.880],[0,.832],[-.034,.880],[-.052,.985]],on,1,base.skirtWeight,{depth:.003,lift:.0042});
    seam([on(0,1.045,.0092),on(0,.95,.0092),on(0,.862,.0088)],base.skirtWeight);
  }
  // ---- the arm: one small cap on the shoulder, a close bracer with one blade on it
  for(const s of [-1,1]){
    const sd=s>0?'L':'R',S=rig.baseBind[I['uarm'+sd]],arm=bone('uarm'+sd),farm=bone('farm'+sd),A=limb.arm(s,S);
    k.add(grid(8,26,(u,v)=>A(.004+v*.078,-.30+u*PI*1.25,.0035+.0025*Math.sin(v*PI))),1,arm);
    {const lip=[];for(let q=0;q<=22;q++)lip.push(A(.082,-.30+q/22*PI*1.25,.0046));k.line(lip,2,arm,.0013);}
    k.add(grid(16,36,(u,v)=>A(.278+v*.180,u*PI*2,.0028)),0,farm);
    for(const t of [.280,.456]){const p=[];for(let j=0;j<36;j++)p.push(A(t,j/36*PI*2,.0038));k.line(p,2,farm,.0012,true);}
    const fore=(c,t,h)=>A(t,1.32+c/.036,.0028+h);
    lay([[-.022,.290],[.022,.290],[.024,.352],[.013,.426],[0,.448],[-.013,.426],[-.024,.352]],fore,1,farm,{lift:.0006});
    seam([fore(0,.305,.0052),fore(0,.37,.0052),fore(0,.43,.0048)],farm,.0013);
    // ---- the leg: a knee plate and a greave, on the leg
    const thigh='thigh'+sd,shin=bone('shin'+sd),Lg=limb.leg(s);
    const kneeW=(x,y)=>{const f=.7*ease(.525,.60,y);return [[I['shin'+sd],I[thigh],0,0],[1-f,f,0,0]];};
    lay([[-.030,.612],[.030,.612],[.034,.558],[.020,.506],[0,.488],[-.020,.506],[-.034,.558]],Lg,1,kneeW,{depth:.0035,lift:.0016});
    k.gem(Lg(0,.556,.0062),.0065,3,kneeW,1.4);
    lay([[-.025,.470],[0,.484],[.025,.470],[.024,.36],[.017,.245],[0,.200],[-.017,.245],[-.024,.36]],Lg,1,shin,{depth:.0032,lift:.0016});
    seam([Lg(0,.455,.0058),Lg(0,.34,.0058),Lg(0,.225,.0054)],shin,.0014);
  }
  const layer=k.finish();layer.mesh.userData.costumePhaseRange=[0,0];layer.mesh.userData.waterFirstArmor=true;return layer;
}
