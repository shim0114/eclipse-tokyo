// Cropped leather jacket with tailored charcoal hot pants. Angled panels,
// small welt pockets and gunmetal hardware follow the same body controls.
import { meshSDF } from '../core/sdf.js';
import { buildHeroineBodySDF, skinWeightsFromSDF } from './heroine_body.js';
import { makeToonSet, applyToonSet } from './toon.js';

const S2 = Math.SQRT1_2;
const DENIM = [.075, .090, .120];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); };
const band = (a, b, x, w=.003) => smooth(a-w,a+w,x)*(1-smooth(b-w,b+w,x));
const u3 = value => ({ value: new THREE.Vector3(...value) });
const cache = new Map();
// The sculpt and material use the same hem. The back has full seated coverage;
// the small rise at the sides follows the thigh instead of cutting a flat line.
const SHORTS = Object.freeze({hem:.796, sideRise:.017, frontRise:.002});
function shortHem(x,z){return SHORTS.hem+SHORTS.sideRise*smooth(.025,.17,Math.abs(x))+SHORTS.frontRise*smooth(-.03,.08,z);}

function bodySDF(rig) {
  const sdf = buildHeroineBodySDF(rig, true);
  sdf.slack = .022;
  // Low block heels, rather than the narrow heel of the dress shoes.
  for (const side of [1,-1]) sdf.box([side*.092,.044,-.047],[.021,.030,.023],.003,
    {bone:rig.index[side>0?'footL':'footR'],k:.008});
  sdf.post = (x,y,z,d) => {
    if (Math.abs(d)>.035) return d;
    const ax=Math.abs(x), qx=ax-.15, qy=y-1.408, t=(qx-qy)*S2;
    const arm=Math.hypot(qx-S2*t,qy+S2*t,z+.012);
    if (t>-.045&&arm<.077) return d-.002*band(-.045,.483,t);
    if (y<1.113) {
      // The two thigh fields previously blended into one low bridge. A small
      // rounded inseam separates the openings of short shorts, without widening
      // the hips, moving the joints or changing the outer body silhouette.
      if(ax<.045&&y<.868&&y>.67){
        const qx=x/.022,qy=(y-.713)/.126,qz=(z+.008)/.18;
        const k0=Math.hypot(qx,qy,qz),k1=Math.hypot(qx/.022,qy/.126,qz/.18);
        const cut=k0*(k0-1)/Math.max(k1,.0001);
        d=Math.max(d,-cut*(1-smooth(.842,.868,y))-.035*smooth(.842,.868,y));
      }
      const edge=shortHem(x,z),jean=band(edge,1.113,y,.003);
      const inseam=1-.94*(1-smooth(.025,.06,ax))*(1-smooth(.79,.85,y));
      const ease=.0025*inseam;
      const hem=.0028*band(edge,edge+.012,y,.002)*inseam;
      const waistband=.0028*band(1.076,1.111,y,.002);
      return d-jean*ease-hem-waistband-.003*(1-smooth(.245,.25,y));
    }
    const front=smooth(-.025,.025,z), neckline=1.438+(1.385+.052*smooth(.025,.087,ax)-1.438)*front;
    return d-.0028*band(1.138,neckline,y,.002)*(1-smooth(.145,.18,ax));
  };
  return sdf;
}

const COMMON = /* glsl */`
uniform vec3 C_SKIN, C_LEATHER, C_TOP, C_DENIM;
float shortHem(vec3 p){return ${SHORTS.hem.toFixed(3)}+${SHORTS.sideRise.toFixed(3)}*smoothstep(.025,.17,abs(p.x))+${SHORTS.frontRise.toFixed(3)}*smoothstep(-.03,.08,p.z);}
float line(float c,float w,float v){float a=max(fwidth(v),0.00012);return 1.0-smoothstep(w-a,w+a,abs(v-c));}
float strip(float a,float b,float v){float w=max(fwidth(v),0.00015);return smoothstep(a-w,a+w,v)*(1.0-smoothstep(b-w,b+w,v));}
float dash(float x){return smoothstep(.28,.38,fract(x));}
vec3 denim(vec3 p){
  float front=smoothstep(-.04,.035,p.z);
  float diagonal=(p.x+p.y*.72)*1900.0;
  float thread=sin(diagonal)*(1.0-smoothstep(.6,1.7,fwidth(diagonal)));
  float grain=vnoise(p.xy*1450.0)*.018;
  float ax=abs(p.x), side=smoothstep(.09,.135,ax)*(1.0-smoothstep(.018,.070,p.z));
  float taper=smoothstep(.04,.075,ax-.12*(1.04-p.y));
  vec3 cloth=mix(C_DENIM,C_DENIM*.38,side*.82);
  cloth=mix(cloth,C_DENIM*1.45+vec3(.018),taper*front*.42);
  gH=thread*.00004;
  return cloth*(.98+thread*.018+grain);
}
`;

const BODY = COMMON + /* glsl */`
Surf surface(vec3 p,vec3 N){
  Surf s;s.base=C_SKIN;s.skin=1.0;s.spec=.022;s.gloss=30.0;s.emis=vec3(0.0);s.rim=.8;s.shadow=0.0;
  float ax=abs(p.x);vec3 q=vec3(ax,p.y,p.z)-vec3(.15,1.408,-.012);
  vec3 ad=vec3(.70710678,-.70710678,0.0);float t=dot(q,ad),r=length(q-ad*t);
  if(t>-.045&&r<.080){
    float sleeve=1.0-smoothstep(.477,.484,t);
    s.base=mix(C_SKIN,C_LEATHER*.78,sleeve);s.skin=1.0-sleeve;s.spec=mix(.022,.10,sleeve);s.gloss=45.0;
  }else if(p.y<1.113){
    float edge=shortHem(p),jean=strip(edge,1.113,p.y);
    s.skin=1.0-jean;s.base=mix(C_SKIN,denim(p),jean);s.spec=mix(.022,.008,jean);s.gloss=24.0;
    float front=smoothstep(-.025,.025,p.z);
    float belt=strip(1.076,1.113,p.y);
    s.base*=1.0-belt*.18;
    float stitching=(line(1.081,.00065,p.y)+line(1.107,.00065,p.y))*dash(p.x*340.0);
    float fly=line(.009,.00065,ax)*strip(.968,1.075,p.y)*front*dash(p.y*330.0);
    float sideSeam=line(-.008,.001,p.z)*step(.096,ax)*strip(edge+.018,1.075,p.y);
    float yoke=line(1.038-.20*ax,.0010,p.y)*(1.0-front)*dash(p.x*300.0);
    yoke+=line(0.0,.0012,p.x)*strip(edge+.012,1.038,p.y)*(1.0-front)*dash(p.y*320.0);
    float dart=line(.058+.16*(1.035-p.y),.0010,ax)*strip(edge+.02,1.04,p.y)*front;
    s.base=mix(s.base,vec3(.34,.38,.45),clamp(stitching*.40+fly*.35+sideSeam*.30+yoke*.40+dart*.42,0.0,1.0));
    float hem=strip(edge,edge+.012,p.y);s.base=mix(s.base,C_DENIM*.48,hem*.85);
    s.base=mix(s.base,vec3(.39,.42,.48),line(edge+.009,.00065,p.y)*dash(p.x*420.0)*jean*.65);
    gH*=jean;
    if(p.y<.249){
      s.base=C_LEATHER*.75;s.skin=0.0;s.spec=.20;s.gloss=55.0;gH=0.0;
      float sole=1.0-smoothstep(.018,.025,p.y);s.base*=1.0-sole*.45;
      s.base*=1.0-line(.239,.0012,p.y)*.4;
      float zip=line(.113,.0013,ax)*strip(.09,.226,p.y)*step(-.022,p.z);
      s.base=mix(s.base,vec3(.55,.59,.64),zip*.5);gMetal=zip*.6;
    }
  }else{
    float front=smoothstep(-.025,.025,p.z);
    float neck=mix(1.438,1.385+.052*smoothstep(.025,.087,ax),front);
    float top=strip(1.138,neck,p.y)*(1.0-smoothstep(.145,.18,ax));
    float phase=p.x*570.0,rib=cos(phase)*(1.0-smoothstep(.5,1.8,fwidth(phase)));
    vec3 fabric=C_TOP*(.95+rib*.045);
    float binding=line(neck-.003,.0022,p.y)+line(1.144,.0025,p.y);
    fabric*=1.0-clamp(binding,0.0,1.0)*.10;
    s.base=mix(C_SKIN,fabric,top);s.skin=1.0-top;s.spec=mix(.022,.032,top);gH=rib*top*.00012;
    s.shadow-=1.2*smoothstep(-.0012,.0012,p.y-(1.51+4.5*ax*ax))*step(-.012,p.z);
  }
  return s;
}`;

const GARMENT = COMMON + /* glsl */`
uniform float uPart;
Surf surface(vec3 p,vec3 N){
  Surf s;s.skin=0.0;s.spec=.10;s.gloss=44.0;s.emis=vec3(0.0);s.rim=.8;s.shadow=0.0;
  float u=vData.x,v=vData.y;
  if(uPart<.5){
    float detail=1.0-smoothstep(.4,1.2,length(fwidth(p))*1600.0);
    float grain=.5+(vnoise(p.xy*1600.0+p.z*210.0)-.5)*detail;
    s.base=C_LEATHER*(.91+grain*.13);gH=(grain-.5)*.000025;
    float edge=max(line(.015,.006,u),line(.985,.006,u));
    s.base*=1.0-edge*.22;
    float seam=(line(.034,.0018,u)+line(.966,.0018,u))*dash(v*110.0);
    s.base=mix(s.base,C_LEATHER*1.8+vec3(.013),seam*.45);
    if(!gl_FrontFacing)s.base=C_LEATHER*.65;
  }else if(uPart<1.5){
    s.base=denim(p)*.72;s.spec=.06;s.gloss=38.0;
    float border=max(line(.035,.003,u),line(.965,.003,u));
    border=max(border,line(.945,.003,v));
    float stitch=border*dash((u+v)*82.0);
    float dart=line(.30+.10*(u-.5),.008,v)*dash(u*70.0);
    s.base=mix(s.base,vec3(.33,.37,.44),clamp(stitch*.48+dart*.24,0.0,1.0));
    s.base*=1.0-line(.012,.012,v)*.16;
  }else if(uPart<2.5){
    s.base=vec3(.48,.54,.62);s.spec=.70;s.gloss=75.0;gMetal=.88;gRough=.25;gReal=.35;
  }else if(uPart<3.5){
    s.base=C_LEATHER*.55;s.spec=.08;s.gloss=34.0;
  }else if(uPart<4.5){
    s.base=C_DENIM*.43;s.spec=.12;s.gloss=46.0;
    float hemStitch=(line(.16,.016,v)+line(.84,.016,v))*dash(u*84.0);
    s.base=mix(s.base,vec3(.33,.38,.47),hemStitch*.55);
  }else{
    s.base=vec3(.37,.42,.51);s.spec=.18;s.gloss=44.0;
  }
  return s;
}`;

function material(surface, geometry, pal, options={}) {
  geometry.setAttribute('aClothBind',geometry.attributes.position.clone());
  const set=makeToonSet(surface,{skinning:true,bump:true,...options,uniforms:{
    C_SKIN:u3(pal.skin),C_LEATHER:u3(pal.suit),C_TOP:u3(pal.white),C_DENIM:u3(pal.denim||DENIM),...(options.uniforms||{}),
  }});
  for(const m of [set.main,set.outline,set.shadow])if(m)m.vertexShader='attribute vec3 aClothBind;\n'+m.vertexShader.replace('vBind = position;','vBind = aClothBind;');
  return set;
}
function fromMesh(mesh, sdf, rig) {
  const geometry=new THREE.BufferGeometry(),weights=skinWeightsFromSDF(sdf,{positions:mesh.positions,count:mesh.positions.length/3},rig.bones.length,.05);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(mesh.positions,3));
  geometry.setAttribute('skinIndex',new THREE.BufferAttribute(weights.idx,4));
  geometry.setAttribute('skinWeight',new THREE.BufferAttribute(weights.wts,4));
  geometry.setIndex(ArrayBuffer.isView(mesh.indices)?new THREE.BufferAttribute(mesh.indices,1):mesh.indices);
  if(mesh.normals)geometry.setAttribute('normal',new THREE.Float32BufferAttribute(mesh.normals,3));else geometry.computeVertexNormals();
  if(mesh.data)geometry.setAttribute('aData',new THREE.Float32BufferAttribute(mesh.data,4));
  return geometry;
}
function skin(geometry,set,rig,name){
  const mesh=new THREE.SkinnedMesh(geometry,applyToonSet(geometry,set));
  mesh.name=name;mesh.frustumCulled=false;mesh.bind(rig.skeleton,new THREE.Matrix4());return mesh;
}
export function buildLeatherBody(rig,pal,lite=false){
  const step=lite?.0085:.005,key='body-'+step;
  if(!cache.has(key)){
    const sdf=bodySDF(rig),mesh=meshSDF(sdf,[-.62,-.014,-.215],[.62,1.6,.215],step);
    cache.set(key,fromMesh(mesh,sdf,rig));
  }
  const geometry=cache.get(key).clone(),set=material(BODY,geometry,pal);
  return {mesh:skin(geometry,set,rig,'leather-denim-body'),set};
}

// Small mesh builders keep every seam, pocket and piece of hardware in the
// same authored bind space, so the shared body morph moves it coherently.
function grid(rows,cols,point,reverse=false){
  const positions=[],data=[],indices=[];
  for(let r=0;r<=rows;r++)for(let j=0;j<=cols;j++){
    const p=point(j/cols,r/rows);positions.push(...p);data.push(j/cols,r/rows,1,0);
    if(r<rows&&j<cols){const k=r*(cols+1)+j;
      if(reverse)indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);
      else indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    }
  }
  return {positions,data,indices};
}
function merge(parts){
  const positions=[],data=[],indices=[];
  for(const p of parts){const offset=positions.length/3;positions.push(...p.positions);data.push(...p.data);indices.push(...p.indices.map(i=>i+offset));}
  return {positions,data,indices};
}
function tube(points,radius=.0018,sides=6){
  return grid(points.length-1,sides,(u,v)=>{
    const i=Math.round(v*(points.length-1)),p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const tangent=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const normal=new THREE.Vector3(0,0,1);if(Math.abs(tangent.z)>.9)normal.set(1,0,0);
    const axis=new THREE.Vector3().crossVectors(tangent,normal).normalize(),other=new THREE.Vector3().crossVectors(tangent,axis);
    const angle=u*Math.PI*2;return p.map((x,k)=>x+radius*(axis.getComponent(k)*Math.cos(angle)+other.getComponent(k)*Math.sin(angle)));
  });
}
function interpolate(profile,v){
  const f=v*(profile.length-1),i=Math.min(profile.length-2,Math.floor(f)),t=f-i;
  return profile[i].map((value,k)=>value+(profile[i+1][k]-value)*t);
}
function jacketPoint(row,a){
  const [y,rx,front,back]=row,x=Math.sin(a)*rx,c=Math.cos(a);
  const bulge=Math.pow(Math.max(0,1-Math.pow(Math.abs(x)/rx,2.7)),1/2.7);
  return [x,y,(c>0?front*bulge:c*back)-.008];
}
function surfaceZ(sdf,x,y,side){
  let outside=side*.32,inside=outside;
  for(let i=1;i<=80;i++){inside=side*(.32-i*.0045);if(sdf.eval(x,y,inside)<0)break;outside=inside;}
  for(let i=0;i<17;i++){const m=(outside+inside)*.5;if(sdf.eval(x,y,m)>0)outside=m;else inside=m;}
  return (outside+inside)*.5+side*.003;
}
function radialPoint(sdf,y,a,margin=.003){
  const sx=Math.sin(a),cz=Math.cos(a);let outside=.30,inside=0;
  for(let i=0;i<20;i++){const r=(outside+inside)*.5;if(sdf.eval(sx*r,y,cz*r)>0)outside=r;else inside=r;}
  const r=(outside+inside)*.5+margin;return [sx*r,y,cz*r];
}
function thighPoint(sdf,side,y,a,margin=.002){
  const dx=Math.cos(a),dz=Math.sin(a),cx=side*.092,cz=-.008;
  let inside=0,outside=.16;
  for(let i=1;i<=80;i++){const r=i*.002;if(sdf.eval(cx+dx*r,y,cz+dz*r)>=0){outside=r;break;}inside=r;}
  for(let i=0;i<15;i++){const r=(inside+outside)*.5;if(sdf.eval(cx+dx*r,y,cz+dz*r)>=0)outside=r;else inside=r;}
  const r=(inside+outside)*.5+margin;return [cx+dx*r,y,cz+dz*r];
}

export function buildLeatherLayers(rig,pal,lite=false){
  const layers=[],sdf=bodySDF(rig);
  const add=(name,mesh,part=0)=>{
    const geometry=fromMesh(mesh,sdf,rig),set=material(GARMENT,geometry,pal,{aData:true,doubleSide:true,uniforms:{uPart:{value:part}}});
    set.uniforms.uOutlineW.value=part===2?.00025:.00055;
    const item={name,geometry,set,mesh:skin(geometry,set,rig,name)};layers.push(item);return item;
  };
  const profile=[[1.155,.120,.103,.094,.34],[1.185,.127,.119,.101,.38],[1.23,.152,.165,.113,.53],
    [1.28,.166,.179,.120,.64],[1.33,.164,.167,.117,.68],[1.372,.162,.135,.109,.64],
    [1.421,.170,.101,.096,.55],[1.447,.155,.081,.076,.52],[1.471,.064,.053,.049,.47]];
  add('leather-open-jacket',grid(28,72,(u,v)=>{const row=interpolate(profile,v),gap=row[4];return jacketPoint(row,gap+u*(Math.PI*2-gap*2));}));
  // The lapels are thin folded fabric, with a raised fold and a visible notch.
  const lapels=[];
  for(const side of [1,-1]){
    lapels.push(grid(18,8,(u,v)=>{
      const y=1.448-v*.154;
      const i=profile.findIndex((row,index)=>index<profile.length-1&&y>=row[0]&&y<=profile[index+1][0]);
      const t=(y-profile[i][0])/(profile[i+1][0]-profile[i][0]);
      const row=profile[i].map((x,k)=>x+(profile[i+1][k]-x)*t);
      const width=.035+.28*Math.pow(Math.sin(v*Math.PI),.75),gap=row[4];
      const a=gap-.065+u*width,p=jacketPoint(row,side>0?a:Math.PI*2-a);
      p[2]+=.003+.0035*Math.sin(u*Math.PI)*Math.sin(v*Math.PI);
      return p;
    },side>0));
  }
  add('leather-jacket-folded-lapels',merge(lapels));
  add('leather-jacket-collar',grid(5,48,(u,v)=>{
    const a=1.0+u*(Math.PI*2-2),r=.062+.009*(1-v);
    return [Math.sin(a)*r,1.445+v*.026,-.010+Math.cos(a)*(.052+.005*(1-v))];
  }));
  const metal=[],dark=[];
  for(const side of [1,-1]){
    // Long narrow sleeves have a little ease and a soft elbow fold.
    const suffix=side>0?'L':'R',shoulder=rig.baseBind[rig.index['uarm'+suffix]];
    const sleeve=[[-.049,.007],[-.040,.029],[-.027,.041],[-.009,.050],[.020,.051],
      [.065,.049],[.13,.045],[.215,.040],[.268,.039],[.34,.038],[.432,.031],[.480,.026]];
    const point=(u,v)=>{
      const [t,rad]=interpolate(sleeve,v),a=u*Math.PI*2;
      const crease=.0015*Math.sin(t*145+Math.sin(a)*2)*Math.exp(-Math.pow((t-.265)/.070,2));
      const r=rad+crease;return [shoulder.x+side*S2*(t+Math.cos(a)*r),shoulder.y-S2*t+S2*Math.cos(a)*r,shoulder.z+Math.sin(a)*r];
    };
    add('leather-sleeve-'+suffix,grid(25,28,point,side>0));
    add('leather-sleeve-cuff-'+suffix,grid(4,28,(u,v)=>{
      const t=.460+v*.023,a=u*Math.PI*2,r=.029+(v>.85?.001:0);
      return [shoulder.x+side*S2*(t+Math.cos(a)*r),shoulder.y-S2*t+S2*Math.cos(a)*r,shoulder.z+Math.sin(a)*r];
    },side>0));
    const zip=[];
    for(let i=0;i<=24;i++){
      const row=interpolate(profile,(i/24)*.72),p=jacketPoint(row,side>0?row[4]:Math.PI*2-row[4]);p[2]+=.0026;zip.push(p);
    }
    metal.push(tube(zip,.0017));
    // A small silver pull sits on the lower end of each open zip.
    const p=zip[1];metal.push(tube([[p[0],p[1],p[2]+.002],[p[0]+side*.003,p[1]-.014,p[2]+.005],[p[0]-side*.003,p[1]-.014,p[2]+.005],[p[0],p[1],p[2]+.002]],.0016));
    const pocket=[];
    for(let i=0;i<=12;i++){
      const y=1.18+i/12*.055,x=side*(.080+i/12*.033),z=.127+i/12*.025;
      pocket.push([x,y,z]);
    }
    dark.push(tube(pocket,.004));metal.push(tube(pocket.map(p=>[p[0],p[1],p[2]+.0018]),.0011));
  }
  add('leather-jacket-pocket-welts',merge(dark),3);
  add('leather-jacket-silver-zips',merge(metal),2);
  // Small angled welt pockets replace the broad jeans patches. They follow
  // the rear surface and use the same weights as the garment below them.
  for(const side of [1,-1]){
    add('denim-rear-pocket-'+side,grid(15,16,(u,v)=>{
      const x=side*(.082+(u*2-1)*.038*(1-v*.07));
      const y=1.022-v*.041-.010*(u-.5);
      return [x,y,surfaceZ(sdf,x,y,-1)];
    },side<0),1);
    const opening=[];
    for(let i=0;i<=20;i++){
      const t=i/20,x=side*(.055+.081*t),y=1.072-.065*t-.008*Math.sin(t*Math.PI);
      opening.push([x,y,surfaceZ(sdf,x,y,1)]);
    }
    add('denim-front-pocket-'+side,tube(opening,.0023),1);
  }
  const loops=[];
  for(const a of [.38,-.38,1.42,-1.42,2.60,-2.60]){
    const side=Math.cos(a)>0?1:-1;
    loops.push(grid(7,3,(u,v)=>{
      const y=1.070+v*.047;
      return radialPoint(sdf,y,a+(u-.5)*.085,.003+.0015*Math.sin(v*Math.PI));
    },side>0));
  }
  add('denim-belt-loops',merge(loops),1);
  const button=[];
  const z=surfaceZ(sdf,0,1.094,1)+.002;
  for(let i=0;i<=16;i++){const a=i/16*Math.PI*2;button.push([Math.cos(a)*.0042,1.094+Math.sin(a)*.0042,z]);}
  add('denim-waist-button',tube(button,.0016),2);
  // Folded hems follow the two thighs. Only the visible outer arcs get a
  // separate shell; the shaped SDF hem closes the inner seam without overlap.
  for(const side of [1,-1]){
    add('denim-rolled-hem-'+side,grid(6,48,(u,v)=>{
      const a=-Math.PI*.55+u*Math.PI*1.10;
      const dir=[side*Math.cos(a),Math.sin(a)];
      let y=SHORTS.hem+.012,r=.095;
      for(let pass=0;pass<3;pass++){
        const x=side*.092+dir[0]*r,z=-.008+dir[1]*r;
        y=shortHem(x,z)+.001+v*.012;
        let outside=.17,inside=0;
        for(let k=0;k<16;k++){const mid=(inside+outside)*.5;if(sdf.eval(side*.092+dir[0]*mid,y,-.008+dir[1]*mid)>0)outside=mid;else inside=mid;}
        r=(inside+outside)*.5;
      }
      r+=.0012+.0010*Math.sin(v*Math.PI);
      return [side*.092+dir[0]*r,y,-.008+dir[1]*r];
    },side<0),4);
  }
  // A narrow leather belt, separate buckle, eyelets and rivets make the waist
  // legible from the lobby camera without turning the shorts into armour.
  add('denim-leather-belt',grid(4,96,(u,v)=>radialPoint(sdf,1.083+v*.024,u*Math.PI*2,.004)),3);
  // A second slanted waist tab gives the front a tailored break, while the
  // narrow single thigh strap keeps the bare leg line long and uncluttered.
  add('shorts-angled-waist-tab',grid(5,40,(u,v)=>{
    const a=-.85+u*1.58,y=1.055+.026*Math.sin(a+.25)+(v-.5)*.015;
    return radialPoint(sdf,y,a,.0075);
  }),3);
  add('shorts-single-thigh-strap',grid(4,80,(u,v)=>thighPoint(sdf,1,.736+(v-.5)*.014,u*Math.PI*2,.0020)),3);
  const hardware=[],stitches=[];
  const buckleZ=surfaceZ(sdf,0,1.095,1)+.008;
  hardware.push(tube([[-.018,1.083,buckleZ],[-.018,1.109,buckleZ],[.018,1.109,buckleZ],[.018,1.083,buckleZ],[-.018,1.083,buckleZ]],.0023));
  hardware.push(tube([[0,1.095,buckleZ+.002],[.018,1.095,buckleZ+.002]],.0014));
  for(const side of [1,-1]){
    for(const [x,y]of [[.055,1.070],[.134,1.010],[.046,1.010],[.125,1.005]]){
      const px=side*x,z2=surfaceZ(sdf,px,y,1)+.0015,ring=[];
      for(let i=0;i<=10;i++){const a=i/10*Math.PI*2;ring.push([px+.0027*Math.cos(a),y+.0027*Math.sin(a),z2]);}
      hardware.push(tube(ring,.0011,5));
    }
    // Three side eyelets and their short lacing are a visible, authored detail.
    for(let k=0;k<3;k++){
      const y=.955+k*.024,a=side*Math.PI*.44,p=radialPoint(sdf,y,a,.0055),ring=[];
      for(let i=0;i<=12;i++){const f=i/12*Math.PI*2;ring.push([p[0]+side*.0015*Math.sin(f),y+.005*Math.sin(f),p[2]+.005*Math.cos(f)]);}
      hardware.push(tube(ring,.0012,5));
      if(k<2){const q=radialPoint(sdf,y+.024,a,.0055);stitches.push(tube([[p[0],y,p[2]],[q[0],y+.024,q[2]]],.0013,5));}
    }
    // Fine cool top-stitching follows the welt instead of a denim arcuate.
    const seam=[];
    for(let k=0;k<=32;k++){
      const t=k/32,x=side*(.045+.074*t),y=1.017-.010*(t-.5);
      seam.push([x,y,surfaceZ(sdf,x,y,-1)-.002]);
    }
    stitches.push(tube(seam,.0010,5));
  }
  // A small split clasp on the slanted waist tab and the thigh strap.
  for(const [cx,cy,hw,hh]of [[.048,1.066,.012,.011],[.092,.736,.010,.009]]){
    const zz=surfaceZ(sdf,cx,cy,1)+.005;
    hardware.push(tube([[cx-hw,cy-hh,zz],[cx-hw,cy+hh,zz],[cx+hw,cy+hh,zz],[cx+hw,cy-hh,zz],[cx-hw,cy-hh,zz]],.0018));
    hardware.push(tube([[cx-.002,cy-hh,zz+.001],[cx+.002,cy+hh,zz+.001]],.0011));
  }
  // A crescent of embroidery on one pocket is a small motif, not a printed logo.
  const crescent=[];
  for(let k=0;k<=26;k++){
    const a=-1.15+k/26*4.70,x=-.103+.014*Math.cos(a),y=.978+.018*Math.sin(a);
    crescent.push([x,y,surfaceZ(sdf,x,y,1)+.0025]);
  }
  stitches.push(tube(crescent,.00115,5));
  for(const [cx,cy,size]of [[-.076,.987,.006],[-.096,1.009,.0035]]){
    const points=[[cx,cy+size],[cx+size*.45,cy],[cx,cy-size],[cx-size*.45,cy],[cx,cy+size]];
    hardware.push(tube(points.map(([x,y])=>[x,y,surfaceZ(sdf,x,y,1)+.003]),.0011,5));
  }
  // Interlocked links drape from the belt to the side pocket. The links are
  // merged into one skinned mesh, so every link does not add a draw call.
  for(let k=0;k<22;k++){
    const t=k/21,a=.43+t*1.36,y=1.089-.095*Math.sin(t*Math.PI),p=radialPoint(sdf,y,a,.012),points=[];
    const tangent=new THREE.Vector3(Math.cos(a)*.16,-.095*Math.PI*Math.cos(t*Math.PI),-Math.sin(a)*.16).normalize();
    const sideAxis=new THREE.Vector3(Math.sin(a),0,Math.cos(a));
    if(k%2)sideAxis.crossVectors(tangent,sideAxis).normalize();
    for(let j=0;j<=12;j++){
      const f=j/12*Math.PI*2;points.push(p.map((v,i)=>v+tangent.getComponent(i)*.0065*Math.cos(f)+sideAxis.getComponent(i)*.0037*Math.sin(f)));
    }
    hardware.push(tube(points,.0010,5));
  }
  add('denim-silver-buckle-rivets-and-chain',merge(hardware),2);
  add('denim-copper-embroidery-and-lacing',merge(stitches),5);
  return layers;
}

// (the mesh builders and the garment shader, for the same clothes cut to the new figure: frame_wear.js)
export const leatherKit = { grid, merge, tube, interpolate, jacketPoint, surfaceZ, radialPoint, thighPoint, fromMesh, material, skin, GARMENT };
