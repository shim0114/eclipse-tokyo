// 宵藤 — the waxing moon at the throat and waist, with its broken orbit continuing in the two falls of silk.
// One skinned batch for the settings and one moving mesh for the streamers and the folded train.
import { makeToonSet, applyToonSet } from './toon.js';
import { buildFrameBodySDF } from './frame_sculpt.js';
import { prepareBodyMorph, skinWeightsFromSDF } from './heroine_body.js';
import { tailor } from './tailoring.js';
import { SUIT_VARIANT } from './frame_suit.js';
import { SoftSystem } from './soft.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pi = Math.PI, tau = 2 * pi;
const uniforms = p => ({
  uSilk: { value: V(...p.suit) }, uIris: { value: V(...p.accent) },
  uPearl: { value: V(...p.white) }, uChampagne: { value: V(...p.gold).lerp(V(1, .91, .77), .52) },
});

const SETTINGS = /* glsl */`
uniform vec3 uSilk, uIris, uPearl, uChampagne;
Surf surface(vec3 p, vec3 N) {
  Surf s; s.skin = 0.0; s.spec = 0.58; s.gloss = 50.0; s.emis = vec3(0.0); s.rim = 0.55; s.shadow = 0.0;
  float id = vData.x;
  if (id < 0.5) {
    s.base = uChampagne*vec3(.779,.615,.519);gMetal=.834;s.emis=.049*uChampagne;
    s.spec=.41;s.rim=.278;
  } else if (id < 1.5) {
    // Dark lower facets return the violet of the enamel. The crown
    // picks up a second, narrow strip of sky when her neck turns.
    vec3 V = normalize(cameraPosition - vW);
    vec3 R=reflect(-V,N);
    float sky=smoothstep(-.62,.84,R.y+.17*R.x);
    vec3 garnet=mix(vec3(.059,.014,.156),uIris,.236);
    s.base=mix(garnet*.41,uIris*.7,sky);
    s.emis=mix(garnet*.19,vec3(.072,.174,.366),pow(sky,6.))*min(uSuitGlow,1.36);
    s.spec=.313; s.gloss=89.; gSoftSpec=.32; s.rim=.21;
  } else if (id < 2.5) {
    s.base = mix(uPearl, uIris, 0.08); s.spec = 0.37; gSoftSpec = 0.75;
  } else {
    s.base = mix(vec3(0.085, 0.067, 0.145), uSilk, 0.26); s.spec = 0.17;
  }
  if(id>3.5){
    if(id<4.5){s.base=vec3(.68,.79,.891);gMetal=.74;gRough=.24;s.spec=.72;}
    else{s.base=id<5.5?vec3(.66,.064,.109):vec3(.101,.475,.74);s.emis=.126*s.base;}
  }
  // Warm transmitted light at the bevel and a cold, narrow sky reflection.
  vec3 eye=normalize(cameraPosition-vW);
  float glint=clamp(reflect(-eye,N).y*.5+.5,0.,1.);
  float fres=pow(1.-clamp(abs(dot(N,eye)),0.,1.),3.);
  if((id>.5&&id<1.5)||id>4.5){
    float strip=1.-smoothstep(.011,.049,abs(glint-.72));
    s.base*=.65+.36*glint;
    s.emis+=vec3(.68,.88,1.)*(.26*fres+.516*strip)+vec3(.072,.015,.098)*(1.-glint);
  }else if (id<.5||abs(id-4.)<.4){
    float reflection=smoothstep(.391,.449,glint)*(1.-smoothstep(.71,.773,glint));
    s.base*=.451+.334*glint+.753*reflection;
    s.emis+=vec3(.164,.119,.08)*fres;
  }
  return s;
}
`;

// All positions are in the same bind space as frame_sculpt. The choker follows the neck and the setting below it blends
// into chest weights as it descends. The same distance field also accommodates changes to her proportions.
function settingsGeometry(h) {
  const { rig, lite } = h;
  const st=h.pal.suitStyle|0;
  const sdf=buildFrameBodySDF(rig,SUIT_VARIANT[st]||'suit');
  const P = [], N = [], D = [], IX = [];
  const GOLD = 0, STONE = 1, PEARL = 2, ENAMEL = 3;
  const put = (g, id) => {
    const base = P.length / 3, a = g.attributes;
    for (let i = 0; i < a.position.count; ++i) {
      P.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
      N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      D.push(id, 0, 1, 0);
    }
    for (let i = 0, n = g.index ? g.index.count : a.position.count; i < n; ++i) IX.push(base + (g.index ? g.index.array[i] : i));
    g.dispose();
  };
  const wire = (points, radius, id = GOLD, closed = false) => {
    const path = new THREE.CatmullRomCurve3(points, closed);
    const segs = Math.max(6, Math.ceil(points.length * (lite ? 1 : 1.5)));
    put(new THREE.TubeGeometry(path, segs, radius, lite ? 4 : 6, closed), id);
  };
  const bead = (pt, r, id = PEARL) => put(new THREE.SphereGeometry(r, lite ? 7 : 10, lite ? 4 : 7).translate(...pt.toArray()), id);
  const orbit = (n, at) => Array.from({ length: n }, (_, i) => at(tau * i / n));
  const cut = (pt, width, height, depth, tilt = 0, yaw = 0, roll = 0) => {
    // Truncated lozenge, cut from eight planes per tier. The shallow
    // table, pavilion and girdle use hard normals instead of a single tip.
    const tier=(r,z)=>Array.from({length:8},(_,k)=>{
      const a=k*pi/4,s=Math.sin(a),c=Math.cos(a);
      const n=(k%2)?.799:1;
      return V(width*r*s*n,height*r*c*n,depth*z)
        .applyEuler(new THREE.Euler(tilt,yaw,roll,'YXZ')).add(pt);
    });
    const jewel=(levels,id)=>{
      const v=[];
      for(let j=1;j<levels.length;j++)for(let i=0;i<8;i++){
        const a=levels[j-1],b=levels[j],k=(i+1)%8;
        // A collapsed end ring needs one triangle, a bevel needs two.
        if(!b[i].equals(b[k]))for(const u of [a[i],b[i],b[k]])v.push(u.x,u.y,u.z);
        if(!a[i].equals(a[k]))for(const u of [b[k],a[k],a[i]])v.push(u.x,u.y,u.z);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
      g.computeVertexNormals();put(g,id);
    };
    jewel([tier(0,-1),tier(1.345,-.14),tier(1.29,.288),tier(1,.515),tier(0,.416)],GOLD);
    jewel([tier(1.044,.367),tier(.936,.746),tier(.467,1.258),tier(0,1.258)],STONE);
  };
  // Fit every ring to the SAME triangles that are visible on the suit. On a
  // bend the setting inherits the three vertices' joint weights, including
  // the split between the left and right sides. Its skirt enters the cloth.
  const anchors = [];
  const inlay = (y0, w, hgt, metal=GOLD, jewel=STONE) => {
    const body=h.body.mesh.geometry, p=body.attributes.position, idx=body.index.array;
    const tris=[];
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j];
      if(p.getZ(a)<0 || Math.abs(p.getX(a))>w+.023 || Math.abs(p.getY(a)-y0)>hgt+.023)continue;
      const b=idx[j+1],c=idx[j+2],x=p.getX(a),y=p.getY(a),u=p.getX(b)-x,v=p.getY(b)-y,r=p.getX(c)-x,s=p.getY(c)-y;
      const det=u*s-v*r;
      if(Math.abs(det)>1e-11)tris.push({a,b,c,x,y,u,v,r,s,det});
    }
    function contact(x,y) {
      let best;
      for(const t of tris) {
        const dx=x-t.x,dy=y-t.y,B=(dx*t.s-dy*t.r)/t.det,C=(dy*t.u-dx*t.v)/t.det,A=1-B-C;
        if(Math.min(A,B,C)<-1e-5)continue;
        const z=A*p.getZ(t.a)+B*p.getZ(t.b)+C*p.getZ(t.c);
        if(!best||z>best.z)best={z,tri:[t.a,t.b,t.c],bary:[A,B,C]};
      }
      return best;
    }
    const points=[[0,1],[-1,0],[0,-1],[1,0],[0,1]];
    const steps=lite?6:10;
    const rise=(x,y,layer)=>{
      const hit=contact(x,y);if(hit)return {point:V(x,y,hit.z+layer),hit};
      let lo=0,hi=.23;
      for(let i=0;i<13;i++){const z=(lo+hi)/2;if(sdf.eval(x,y,z)>0)hi=z;else lo=z;}
      return {point:V(x,y,hi+layer)};
    };
    const rows=[[1.04,-.0035,3],[1.04,.00045,3],[.969,.00135,metal],[.81,.00174,metal],[.765,.00126,3],[.71,.00245,jewel],[.43,.00383,jewel],[.07,.00472,jewel],[0,.00475,jewel]];
    for(let k=0;k<4;k++){
      const [x0,v0]=points[k],[x1,v1]=points[k+1];
      const rings=rows.map(([s,z])=>Array.from({length:steps+1},(_,i)=>{
        const u=i/steps;
        return rise(((1-u)*x0+u*x1)*w*s,y0+((1-u)*v0+u*v1)*hgt*s,z);
      }));
      for(let j=1;j<rings.length;j++){
        const geo=new THREE.PlaneGeometry(1,1,steps,1);
        for(let col=0;col<=steps;col++)for(let row=0;row<2;row++){
          const n=col+row*(steps+1),{point,hit}=rings[j-1+row][col];
          geo.attributes.position.setXYZ(n,point.x,point.y,point.z);
          if(hit)anchors.push({n:P.length/3+n,...hit});
        }
        geo.computeVertexNormals();put(geo,rows[j][2]);
      }
    }
  };
  if(st!==2)tailor(st,sdf,put,wire,bead,inlay);
  else {
  inlay(1.307,.0128,.0288);
  // Chamfered enamel collar with a double gold rim. Its bottom dips at the clasp.
  const collar = (a, u) => {
    const front = Math.max(0, Math.cos(a));
    const y = 1.493 - u * (.03 + .011 * front ** 6);
    return V(.044 * Math.sin(a), y, -.014 + .045 * Math.cos(a) + (y - 1.47) * .15);
  };
  wire(orbit(28, a => collar(a, 0)), .00145, GOLD, true);
  wire(orbit(28, a => collar(a, 1)), .00185, GOLD, true);
  const band = new THREE.CylinderGeometry(1, 1, 1, 40, 4, true);
  for (let i = 0; i < band.attributes.uv.count; ++i) {
    const p = collar(band.attributes.uv.getX(i) * tau, 1 - band.attributes.uv.getY(i));
    band.attributes.position.setXYZ(i, p.x, p.y, p.z);
  }
  band.computeVertexNormals(); put(band, ENAMEL);
  for (const sign of [-1, 1]) {
    for (let i = 1; i < 6; ++i) bead(collar(sign * .235 * i, .5), i % 2 ? .0017 : .00245);
    wire([V(sign * .014, 1.467, .032), V(sign * .036, 1.451, .021), V(sign * .066, 1.443, .011), V(sign * .095, 1.431, .011)], .0012);
  }
  cut(V(0, 1.468, .035), .009, .013, .005);
  // Upturned crescent, thicker at its low point, with an inset drop stone at the focus.
  const setting = (origin, tilt, yaw, scale) => {
    const place = (x, y, z) => V(x, y, z).multiplyScalar(scale).applyEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')).add(origin);
    const arc = new THREE.PlaneGeometry(1, 1, 22, 4);
    const p = arc.attributes.position, uv = arc.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const t = uv.getX(i), a = (t - .5) * 3.78, w = Math.sin(t * pi), f = uv.getY(i);
      const r = .023 - .008 * (1 - f) * w;
      const v = place(r * Math.sin(a), -r * Math.cos(a), .004 * Math.sin(f * pi) * w);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    arc.computeVertexNormals(); put(arc, GOLD);
    wire(orbit(24,a=>place(.021*Math.sin(a),.021*Math.cos(a),-.001)),.000843*scale,GOLD,true);
    for(const sign of [-1,1])bead(place(.021*sign,.006,.001),.001927*scale,PEARL);
    cut(place(0, .002, .002), .009 * scale, .014 * scale, .005 * scale, tilt, yaw);
    bead(place(0, -.024, .001), .0027 * scale);
  };
  // Twin stays attach the crescent to both edges of the collar.
  for(const m of [-1,1]){
    wire([collar(m*.32,.84), V(m*.012,1.454,.0325), V(m*.006,1.445,.042), V(0,1.436,.051)],.00128);
    wire([V(m*.005,1.44,.046),V(m*.016,1.437,.048),V(m*.022,1.435,.049)],.00098);
  }
  wire([V(0,1.431,.052),V(0,1.420,.061),V(0,1.413,.067)],.0014);
  setting(V(0, 1.433, .051), -.72, 0, 1.05);

  // Two overlapping lacquer petals with a gilded edge on the left arm. Bend the setting around the
  // arm in its own cylindrical coordinates so it still reads from the rear, even in a deep bow.
  const shoulder = (t, angle, r) => V(.141 + Math.SQRT1_2 * (t + r * Math.cos(angle)),
    1.408 + Math.SQRT1_2 * (-t + r * Math.cos(angle)), -.012 + r * Math.sin(angle));
  const patch = (cols, rows, point, id) => {
    const plate = new THREE.PlaneGeometry(1, 1, cols, rows), uv = plate.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const pt = point(uv.getX(i), uv.getY(i));
      plate.attributes.position.setXYZ(i, pt.x, pt.y, pt.z);
    }
    plate.computeVertexNormals(); put(plate, id);
  };
  for (const j of [1, 0]) {
    const point = (u, v) => {
      const a = (u - .5) * (4.2 + v * .31);
      const w = .5 + .5 * Math.cos(a * 3);
      const edge = .059 + j * .04 - .014 * w;
      const t = edge + (.052 - .01 * j + .026 * (1 - w)) * v;
      return shoulder(t, a, .044 + (.008 - .002 * j) * v + .004 * (1 - j));
    };
    patch(lite ? 18 : 30, 5, point, PEARL);
    for (const v of [0, 1]) wire(Array.from({ length: 21 }, (_, i) => point(i / 20, v)), .0025);
    for (const u of [0, 1]) wire([point(u,0), point(u,.5), point(u,1)], .0015);
  }
  // A five-petalled sakura picked out in gold around the centre stone.
  for (let j = 0; j < 5; j++) {
    const point = (u, v) => {
      const a = tau * j / 5 + .31 + (u-.5) * (.15 + .92 * Math.sin(Math.pow(v, .75) * pi));
      const d = .003 + v * .021;
      return shoulder(.088 + d * Math.cos(a), .74 + d * Math.sin(a) / .055, .057 + .002 * Math.sin(v * pi));
    };
    patch(3,6,point, j%2 ? PEARL : STONE);
    for (const u of [0, 1]) wire(Array.from({ length: 6 }, (_, k) => point(u, k / 5)), .0011);
  }
  bead(shoulder(.088, .74, .058), .005, GOLD);

  // A clasp under the corset and twin festoons over the right hip, laid against the curved shell of the suit.
  const shell = (a, y, out) => {
    const x = Math.sin(a), z = Math.cos(a);
    let lo = 0, hi = .24;
    for (let i = 0; i < 11; ++i) {
      const r = (lo + hi) / 2;
      if (sdf.eval(x * r, y, z * r) > 0) hi = r; else lo = r;
    }
    return V(x * (hi + out), y, z * (hi + out));
  };
  const waist = (a, side) => shell(a, 1.056 + .027 * Math.sin(a) + side * .014, .006);
  for (const edge of [-1, 1]) wire(orbit(52, a => waist(a, edge)), .0021, GOLD, true);
  const hip = (t, lift) => shell(-2.35 * t, 1.056 - .025 * t - lift * Math.sin(pi * t), .009);
  for (const lift of [.072, .041]) wire(Array.from({ length: 24 }, (_, i) => hip(i / 23, lift)), .0015);
  for (let i = 1; i < 8; ++i) bead(hip(i / 8, .072), i === 4 ? .0055 : .0033, i % 2 ? GOLD : PEARL);
  setting(V(0, 1.057, .101), -.18, 0, 1.4);
  for (const m of [-1, 1]) {
    const pt = V(.139 * m, 1.017, -.097);
    for (const d of [-.08, .08]) {
      const angle = m * (2.18 + d);
      wire(Array.from({ length: 7 }, (_, k) => shell(angle,
        1.018 + (1.056 + .027 * Math.sin(angle) - 1.018) * k / 6, .006)), .0017);
    }
    cut(pt, .02, .035, .011, -.56, 2.34 * m);
  }
  // A folded asymmetric peplum. Each gore overlaps the next and has a raised
  // hem and an enamel reverse. The lower edges follow the nearest thigh bone.
  for(let m of [-1,1])for(let layer=0;layer<2;layer++)for(let j=0;j<4;j++){
    const center=.95+j*.53+.15*layer;
    const length=(.175+.056*j+.029*m)*(layer?.67:1);
    const at=(u,v)=>{
      const a=m*(center+(u-.5)*(.51+.23*v)-.18*v);
      const pleat=Math.sin(Math.PI*u);
      const spread=.02*v+.031*pleat*v+.025*v*v+.014*layer+.022*Math.sin(v*3.14);
      const y=1.058+.027*Math.sin(a)-v*length*(.83+.17*pleat+.18*(u-.5));
      const rx=.145+.048*Math.min(1,4*v)+spread;
      const rz=.098+.048*Math.min(1,3*v)+spread;
      return V(rx*Math.sin(a),y,(rz+(Math.cos(a)<0?.036:0))*Math.cos(a)-.018*v);
    };
    patch(8,10,at,layer?(j%2?PEARL:STONE):ENAMEL);
    wire(Array.from({length:11},(_,i)=>at(i/10,.996)),.0021);
    wire(Array.from({length:9},(_,i)=>at(.014,i/8)),.0014);
    if(!layer){wire(Array.from({length:11},(_,i)=>at(i/10,.89)),.0011,STONE);}
    if(layer&&j===0)cut(at(.52,.86),.009,.016,.005,0,m*.71);
  }
  // A three-dimensional blossom at the belt and a constellation chain.
  const flower=V(.151,1.052,.049);
  for(let i=0;i<9;i++){
    const a=i*tau/9;
    put(new THREE.SphereGeometry(1,9,7).scale(.011,.024,.005).translate(0,.02,0).rotateX(.26).rotateZ(a).rotateY(.77).translate(...flower.toArray()),i%2?PEARL:STONE);
  }
  cut(flower,.013,.017,.014,0,.7);
  for(let m of [-1,1]){
    const pt=(a)=>V(m*(.052+.044*a),1.399-.033*Math.sin(Math.PI*a),.073+.032*Math.sin(Math.PI*a));
    wire(Array.from({length:16},(_,i)=>pt(i/15)),.00118);
    for(let j=1;j<5;j++)bead(pt(j/5),.0026,j%2?PEARL:STONE);
  }
  }
  const g = new THREE.BufferGeometry();
  const sw = skinWeightsFromSDF(sdf, { positions: P, count: P.length / 3 }, rig.bones.length, .05);
  if(anchors.length){
    const {skinIndex,skinWeight}=h.body.mesh.geometry.attributes;
    for(const {n,tri,bary} of anchors){
      const weighted=new Map();
      for(let i=0;i<3;i++)for(let j=0;j<4;j++){
        const offset=4*tri[i]+j,bone=skinIndex.array[offset],weight=skinWeight.array[offset]*bary[i];
        if(weight>0)weighted.set(bone,(weighted.get(bone)||0)+weight);
      }
      const joints=[...weighted].sort((a,b)=>b[1]-a[1]).slice(0,4);
      const sum=joints.reduce((s,e)=>s+e[1],0);
      if(sum>0)for(let j=0;j<4;j++){sw.idx[4*n+j]=joints[j]?.[0]||0;sw.wts[4*n+j]=(joints[j]?.[1]||0)/sum;}
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aData', new THREE.Float32BufferAttribute(D, 4));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(sw.idx, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw.wts, 4));
  g.setIndex(IX);
  return g;
}

export function buildStreamlineJewels(h) {
  const geo = settingsGeometry(h);
  const set = makeToonSet(SETTINGS, { skinning: true, hero: true, doubleSide: true, aData: true,
    outline: false, shadow: false, uniforms: uniforms(h.pal) });
  const mesh = new THREE.SkinnedMesh(geo, applyToonSet(geo, set));
  mesh.name = 'yoi-settings-'+h.pal.suitStyle; mesh.userData.lobbyZone = 'cloth'; mesh.frustumCulled = false;
  mesh.bind(h.rig.skeleton, new THREE.Matrix4());
  h.group.add(mesh); h.sets.push(set); h._ownGeo.push(geo); h.bodyMorphs.push(prepareBodyMorph(mesh));
  return mesh;
}

const SILK = /* glsl */`
uniform vec3 uSilk, uIris, uPearl, uChampagne;
float thread(float d, float w) {
  float aa = fwidth(d) * 0.68 + 0.0001;
  return 1.0 - smoothstep(w-aa, w+aa, abs(d));
}
Surf surface(vec3 p, vec3 N) {
  Surf s; s.skin = 0.0; s.gloss = 30.0; s.rim = 0.7; s.shadow = 0.0;
  float id = floor((vData.w+2.0) * 0.25);
  float x = vData.w - id * 4.0, ax = abs(x), t = vData.x;
  float dark = clamp(abs(id - 1.0), 0.0, 1.0);
  float inside = vData.y;
  float fold = 0.5 + 0.5 * cos(x * 6.2 + 1.6 * sin(4.7 * t + id));
  vec3 lightSilk = mix(uPearl, uIris, 0.4 + 0.30 * t * t);
  vec3 deepSilk = mix(uSilk * 1.25, uIris, 0.32 + 0.46 * t * t);
  vec3 silk = mix(lightSilk, deepSilk, abs(dark - inside));
  silk *= 0.85 + 0.15 * fold;
  // Fine double selvage, a waxing moon over a drop of gold, and the fine line that trails from it.
  float trim = thread(1.0-ax, 0.084) + thread(ax-0.77, 0.022);
  vec2 q = vec2(x, (t-0.70) * 9.5);
  float moon = thread(length(q), 0.42) * (1.0-thread(length(q-vec2(0.128,-0.128)), 0.355));
  float drop = thread(abs(x) + abs(t-0.796)*4.6, 0.183);
  float line = thread(x, 0.03) * smoothstep(0.08,0.2,t) * (1.0 - smoothstep(0.5,0.65,t));
  float gold = clamp(trim + moon + drop + line, 0.0, 1.0);
  if (id > 2.5) {
    // The short back panel has a single moon seal and two folded lapels.
    float lapel = ax - (.44 + .52 * (1.0 - smoothstep(.09,.61,t)));
    float seam = thread(lapel,.014) * smoothstep(.08,.21,t);
    vec2 seal = vec2(x, (t-.51)*1.92);
    float crest = thread(length(seal),.233) * (1.0-thread(length(seal-vec2(.073,-.044)),.20));
    float star = thread(abs(seal.x-.102)+abs(seal.y+.056)*.74,.07);
    silk = mix(uSilk * 1.43, uIris, .07 + .46*t*t + .17*smoothstep(.0,.036,lapel));
    silk *= .92 + .08 * cos(x * 16.0 - t * 3.6);
    silk = mix(silk,mix(uIris,uPearl,.27),inside*.64);
    gold = clamp(seam + crest + star + thread(1.0-ax,.038),0.0,1.0);
  } else if (id > 1.5) { silk = mix(uIris, uPearl, t*0.52); gold = thread(1.0-ax, 0.15); }
  float irid=pow(1.-abs(clamp(dot(normalize(cameraPosition-vW),N),-1.,1.)),1.65);
  float spray=.5+.5*cos(x*8.+t*23.+1.46*sin(t*12.+x*.4));
  silk+=irid*mix(vec3(.122,.073,.215),vec3(.105,.227,.35),spray);
  s.base = mix(silk, uChampagne, gold);
  gMetal = gold * 0.55; gSoftSpec = 0.85;
  s.spec = 0.14 + gold * 0.28;
  s.emis = uIris * t * t * (0.05 + 0.14 * dark) + uChampagne * gold * 0.15;
  return s;
}
`;

export function buildStreamlineSilk(h) {
  const hips = h.rig.b('hips'), strands = [];
  // The top two rows stay under the buckles. From there the silk clears the hip before catching the wind.
  for (const [m, len, width, spread] of [[1, .715, .142, .096], [-1, .48, .112, .079], [1, .58, .032, .178]]) {
    const n = h.lite ? 13 : 17, rest = [], narrow = width < .05;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), d = t * len, k = 1 - Math.exp(-d * 18);
      rest.push(h._boneLocal('hips', [m * (.133 + k * (narrow ? .115 : .064) + t * spread), 1.018 - d,
        -.091 - .085 * k - .094 * t + (narrow ? .038 : 0) * k]));
    }
    strands.push({
      bone: hips, rest, normal: V(m * .46, 0, -1).normalize(), width, thick: .004,
      profile: t => (.29 + .71 * Math.min(1, t * 4) + .12 * t) * (1 - .98 * Math.pow(Math.max(0, (t - .74) / .26), 1.4)),
      stiff0: .56, stiff1: narrow ? .003 : .006, stiffPow: 3.65, damping: .935,
      radius: narrow ? .012 : .028, pin: 2, bend: .64, gravityScale: narrow ? .48 : .76, carry: .38,
      keep: { point: h._boneLocal('hips', [m * .04, .96, -.032]), normal: V(m * .6, 0, -.8) },
      tipExt: .008, outline: narrow ? .44 : 1,
    });
  }
  // Twin suspension lines let one side of the train lift independently with each stride. Each follows
  // its own leg and both are tied together across the grain, using the same constraints as the qipao.
  const panel = m => {
    const rest = [];
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      rest.push(h._boneLocal('hips', [m*.088, 1.052 - t*.365, -.074 - .118*(1-Math.exp(-6.7*t)) - .043*t]));
    }
    return {
      bone: hips, rest, normal: V(0,0,-1), width: .176, thick: .004,
      stiff0: .46, stiff1: .014, stiffPow: 3.1, damping: .92, carry: .68, pin: 3, radius: .014,
      side: { axis: V(1,0,0), k: .24 }, bend: .42, gravityScale: .88, outline: .58,
    };
  };
  const a = panel(-1), b = panel(1);
  a.sheet = { mate: b, span: .176,
    half: t => (.114 + .052*(1-Math.exp(-7*t))) * (1-.98*Math.pow(Math.max(0,(t-.38)/.62),1.52)),
    off: (x,t) => -.043 * Math.pow(x/.163, 4) * (1-t) + .006 * Math.cos(x*67+t*3) * t,
  };
  strands.push(a,b);
  const col = (p, r) => ({ bone: hips, local: h._boneLocal('hips', p), r, w: V(0, 0, 0) });
  const colliders = h._colliders().concat([1, -1].flatMap(m => [col([m * .074, .935, -.072], .121), col([m * .105, .87, -.02], .108)]));
  // Thread already defines the edge. An inverted hull on silk this thin can show through a folded hem.
  const set = makeToonSet(SILK, { hero: true, aData: true, outline: false, uniforms: uniforms(h.pal) });
  h.sets.push(set);
  const cloth = new SoftSystem(strands, [set.main, set.shadow], { hz:h.lite?60:120, ring: h.lite ? 12 : 16, gravity: -7, colliders, strandId: true });
  cloth.wind.set(.82, .15, -.48);
  cloth.mesh.name = 'streamline-silk'; applyToonSet(cloth.geometry, set); h.scene.add(cloth.mesh);
  return cloth;
}
