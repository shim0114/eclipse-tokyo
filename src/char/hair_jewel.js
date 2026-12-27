// Kaguya's hairpin. Millimetres in the tangent plane of her temple. Each part is
// batched once: one draw for everything fixed, one for the swinging pendant.
const JEWEL = /* glsl */`
Surf surface(vec3 p, vec3 N) {
  Surf s;
  float glass = min(vData.x, 1.0), petal = step(1.5, vData.x);
  float facet = 0.5 + 0.5 * dot(N, vec3(-0.68, 0.64, 0.35));
  vec3 crystal = mix(vec3(0.28, 0.13, 0.59), vec3(0.79, 0.70, 1.0), smoothstep(0.17, 0.92, facet));
  crystal = mix(crystal, mix(vec3(0.49,0.31,0.72),vec3(1.0,0.85,0.93),facet), petal);
  vec3 v=normalize(cameraPosition-vW);
  vec3 r=reflect(-v,N);
  // Two long softboxes on the filigree. A broad bounce and a much finer
  // moving edge keep the gold trim visible when the bloom subsides.
  float band=r.y+.26*r.x;
  float edge=1.-smoothstep(.028,.137+fwidth(band),abs(band-.35));
  vec3 gold=mix(vec3(.65,.36,.18),vec3(1.16,.884,.553),smoothstep(-.63,.19,band));
  gold+=edge*vec3(.52,.52,.51);
  if(vData.x>2.5){
    // The internal reflection is fixed to the lozenge. Surface light
    // travels across separated facets as the earring turns.
    vec2 uv=vData.zw;
    float glint=smoothstep(.54,.92,abs(.77*r.x-.33*r.z+.47*r.y));
    float inside=smoothstep(-.2,.91,-uv.y+.25*uv.x+.23*r.x);
    crystal=mix(vec3(.106,.052,.36),vec3(.579,.298,1.02),.12+.56*facet+.17*vData.y);
    crystal+=inside*vec3(.106,.29,.4)+glint*vec3(.54,.63,.82)+edge*vec3(.16,.164,.18);
  }
  s.base = mix(gold, crystal, glass);
  gSelf = 0.15;
  gMetal = (1.0 - glass) * 0.83;
  s.skin = 0.0; s.spec = 0.26; s.gloss = 68.0; s.rim = 0.46; s.shadow = 0.12;
  s.emis = mix(vec3(0.14, 0.09, 0.065), crystal * (0.33 - petal*0.17) + vec3(0.06, 0.012, 0.16), glass);
  return s;
}
`;

function batch() {
  const pos = [], nrm = [], data = [], index = [];
  function add(g, glass = 0) {
    const P = g.attributes.position, N = g.attributes.normal;
    const base = pos.length / 3;
    for (let i = 0, count = g.index ? g.index.count : P.count; i < count; ++i) {
      index.push(base + (g.index ? g.index.getX(i) : i));
    }
    for (let j = 0; j < P.count; ++j) {
      pos.push(P.getX(j) * .001, P.getY(j) * .001, P.getZ(j) * .001);
      nrm.push(N.getX(j), N.getY(j), N.getZ(j)); data.push(glass, 0, 0, 0);
    }
  }
  function wire(points, r, glass = 0) {
    const line = new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v)));
    add(new THREE.TubeGeometry(line, points.length * 3, r, 6, false), glass);
  }
  function cut(x, y, z, w, h, glass = 1) {
    if(glass===1 && w>=4.5){
      // Marquis cut in two steps. Keep the table, bevel and pavilion
      // separate so the light turns independently across each facet.
      const points=[[0,1],[-.68,.42],[-1,0],[-.68,-.42],[0,-1],[.68,-.42],[1,0],[.68,.42]];
      const face=(a,b,c)=>{
        const base=pos.length/3;
        const u=b.clone().sub(a),v=c.clone().sub(a),n=u.cross(v).normalize();
        for(const p of [a,b,c]){
          pos.push((x+p.x)*.001,(y+p.y)*.001,(z+p.z)*.001);
          nrm.push(n.x,n.y,n.z);data.push(3,p.z/w,p.x/w,p.y/h);
        }
        index.push(base,base+1,base+2);
      };
      const edge=points.map(([a,b])=>new THREE.Vector3(a*w,b*h,0));
      const top=points.map(([a,b])=>new THREE.Vector3((a*.54-.054)*w,b*.56*h,w*.517));
      const tip=new THREE.Vector3(.05*w,0,-.56*w);
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        face(edge[i],edge[j],top[j]);face(edge[i],top[j],top[i]);
        face(edge[i],tip,edge[j]);
        if(i>0 && i<7)face(top[0],top[i],top[j]);
      }
      return;
    }
    add(new THREE.OctahedronGeometry(1).scale(w, h, w * .72).rotateY(.39).translate(x, y, z), glass);
  }
  function star(x, y, z, r) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 8; ++i) {
      const a = i * Math.PI / 4, rad = (i % 2 ? .31 : 1) * r;
      shape[i ? 'lineTo' : 'moveTo'](rad * Math.cos(a), rad * 1.28 * Math.sin(a));
    }
    shape.closePath();
    add(new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelSize: .58, bevelThickness: .7, bevelSegments: 1 }).translate(x, y, z));
    cut(x, y, z + 2, r * .38, r * .56);
  }
  function blossom(x, y, z, r) {
    for (let i = 0; i < 5; ++i) {
      const a = i * Math.PI * .4 + .24;
      add(new THREE.SphereGeometry(1, 7, 5).scale(r*.29, r*.51, r*.16)
        .translate(0,r*.55,0).rotateX(.20).rotateZ(a).translate(x,y,z), 2);
    }
    cut(x,y,z + 1.2,r*.23,r*.23,0);
  }
  function mesh(h) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(data, 4));
    g.setIndex(index);
    return h._mk(g, JEWEL, { aData: true, hero: true, outline: false, shadow: false,doubleSide:true });
  }
  return { add, wire, cut, star, blossom, mesh };
}

export function addHairJewel(h, parent) {
  const pin = batch(), drop = batch();
  // A crescent with a narrow inlaid vein, its lower tip swept out to hold the chain.
  const shape = new THREE.Shape(), R = 26, r = 24, offset = 8;
  const xi = (R * R - r * r + offset * offset) / (2 * offset);
  const a0 = Math.acos(xi / R), a1 = Math.acos((xi - offset) / r);
  shape.absarc(0, 0, R, a0, 2 * Math.PI - a0, false);
  shape.absarc(offset, 0, r, 2 * Math.PI - a1, a1, true);
  shape.closePath();
  const angle = 2.28;
  pin.add(new THREE.ExtrudeGeometry(shape, { depth: 2, bevelThickness: 1.1, bevelSize: .72, bevelSegments: 1, curveSegments: 16 }).rotateZ(angle));
  const vein = [[-9, 22], [-19, 11], [-22, -1], [-17, -14], [-2, -23], [12, -22]]
    .map(([x,y]) => [x*Math.cos(angle)-y*Math.sin(angle), y*Math.cos(angle)+x*Math.sin(angle), 3.1]);
  pin.wire(vein, .69, 1);
  pin.wire([[-18, 7, 1], [-9, 1, 1.5], [0, -6, 2], [8, -18, 3]], .94);
  pin.cut(-16, 7, 1, 1.6, 4.0, 0); pin.cut(-11, 8, 1, 1.3, 3.2, 0);
  pin.blossom(-3, -3, 3.5, 8.5);
  pin.blossom(16, -16, 4.4, 4.5);
  pin.wire([[11, -21, 1], [21, -19, 1], [28, -10, 3]], 1.25);
  pin.cut(28, -10, 3, 3.5, 4.5, 0);
  pin.wire([[-9,-24,0],[-1,-47,0],[8,-55,0],[15,-39,0],[17,-17,0]], .78);
  for (const [x,y] of [[-4,-39],[2,-51],[8,-55],[14,-43]]) pin.cut(x,y,0,1.64,2.42,0);
  // The invisible end of the actual pin runs back into the hair.
  pin.add(new THREE.CylinderGeometry(2.2, 1.3, 22, 6).rotateX(Math.PI / 2).translate(7, -19, -10));
  // Tsumami petals. Each folded wing has a raised satin rib and two gold edges.
  for(let j=0;j<7;j++){
    const a=.15+j*.37,wide=j%2?6.1:7.8,length=j%2?36:47;
    const point=(t,u)=>{
      const r=t*length, w=Math.pow(Math.sin(t*Math.PI),.8)*wide;
      return [20+r*Math.cos(a)-w*u*Math.sin(a),2+r*Math.sin(a)+w*u*Math.cos(a),-1+r*.09+6*(1-u*u)*Math.sin(t*Math.PI)+2*Math.sin(a)];
    };
    let g=new THREE.PlaneGeometry(1,1,4,10),p=g.attributes.position;
    for(let i=0;i<p.count;i++)p.setXYZ(i,...point(Math.floor(i/5)/10,i%5*.5-1));
    g.computeVertexNormals();pin.add(g,j%2?1:2);
    for(const u of [-1,1])pin.wire(Array.from({length:8},(_,k)=>point(k/7,u)),.58);
    if(!(j%2))pin.wire(Array.from({length:7},(_,k)=>point(k/7,0)),.54);
  }
  pin.blossom(19,2,6,12);pin.star(18,3,7,5);
  pin.wire([[21,6,3],[39,2,4],[56,8,4],[63,17,4]],.85);
  pin.cut(62,17,4,2.2,4.3,1);
  const fixed = pin.mesh(h);
  fixed.position.set(.077, 1.688, .079);
  fixed.rotation.set(-.29, .76, 0, 'YXZ');
  parent.add(fixed);
  const pivot = new THREE.Group();
  pivot.position.set(.028, -.010, .003).applyQuaternion(fixed.quaternion).add(fixed.position);
  parent.add(pivot);
  drop.wire([[0, 0, 0], [0, -9, 0], [0, -14, 0]], .88);
  drop.wire([[0, -6, 0], [-8, -21, 0], [0, -39, 0], [8, -21, 0], [0, -6, 0]], 1.02);
  drop.cut(0, -22, .8, 6.3, 14.8);
  drop.wire([[0, -39, 0], [0, -46, 0], [0, -62, 0]], .88);
  drop.cut(0, -48, 0, 2.0, 3.2, 0);
  drop.star(0, -66, 0, 6.8);
  drop.wire([[0, 0, 0], [12, -22, -2], [15, -47, -3], [17,-86,-5]], .66);
  for (const [x,y,z] of [[9,-14,-1],[14,-35,-2],[16,-66,-4],[17,-86,-5]]) drop.cut(x, y, z, 1.8, 3.6, 0);
  const pendant = drop.mesh(h);
  pendant.rotation.y = .54;
  pivot.add(pendant);
  return pivot;
}

// Paired pendant earrings in the same setting as the pin. Each rotates from
// its clasp, leaving the broad temple locks free to move in front of it.
export function addEarring(h, parent, side) {
  const parts = batch();
  parts.cut(0,0,-.7,2.85,3.1,0);
  parts.cut(0,.18,1,1.91,2.23);
  parts.wire([[0,0,0], [0,-11,0], [0,-20,0]], .83);
  parts.cut(0,-10,0,2.1,3.35,0);
  parts.wire([[0,-18,0], [-7,-31,0], [0,-46,0], [7,-31,0], [0,-18,0]], 1.03);
  parts.cut(0,-31,.85,5.1,11.5);
  parts.cut(0,-46,0,1.95,3.45,0);
  const e = parts.mesh(h);
  e.position.set(.082*side, 1.584, .004);
  parent.add(e);
  return e;
}
