import { astrayaMantle } from '../char/astraya_wings.js';
import { rubyCut,rubyGlass,camelliaCrown } from '../char/bloodstone.js';
// Readable, silhouette-changing second/final forms for the four new rivals — and (a14) for Mikage's two keepers, ヒバナ
// ('neon') and ホオズキ ('oni'), who pass the kind in (boss_hibana.js, boss_hozuki.js; hooks in boss_girl.js).
// Decorations own their resources. Phase uniforms and visibility select authored
// costume layers without replacing the live character, rig or material objects.
import { makeToonSet, applyToonSet, solidSurf } from '../char/toon.js';
import { DuelPhaseFX } from './duel_phase_fx.js';
import { NagiGrip } from './nagi_grip.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const KINDS = { tsubaki: 'scarlet', shizuru: 'water', nagi: 'power', astraya: 'astral' };
const _sp = new THREE.Vector3(), _sv = new THREE.Vector3(), _sq = new THREE.Quaternion(), _sm = new THREE.Matrix4(), _sl = new THREE.Matrix4();
const FLAT = new Set(['water-ribbon', 'water-mirror', 'astral-wing']);
// (the keepers' lights: Hibana's cyan; Hozuki's an orange gold — never the red that marks what cannot be blocked)
const LIGHTS = { scarlet: [1.0, .26, .48], water: [.24, .92, .80], power: [1.0, .08, .52], astral: [.80, .68, 1.0], neon: [.25, .88, 1.0], oni: [1.0, .52, .14] };
const VERTEX = `varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`;
// The light of the knights' implements: a lit filament (hot where it faces the eye, coloured at its edges), a slow breath,
// and packets of light running along every line — more of them, and brighter, in each later form (uPhase). HDR on purpose:
// the bloom draws the halo. The core is the colour desaturated, never pure white (white is the parry glint).
// Broad pieces (ribbons, mirror panes, wing panes) are flat (uFlat): a face turned to the eye would otherwise be white-hot
// over its whole area, so they keep their colour, with no hot core and fainter packets.
const ENERGY = `uniform vec3 uColor;uniform float uOpacity,uTime,uSoft,uPhase,uFlow,uFlat;varying vec2 vUv;varying vec3 vN,vV;
#ifdef WATER_SILK
uniform mat4 uFaceAnchor;
#endif
void main(){
 float along=mix(vUv.x,vUv.y,uSoft);
 float flow=pow(.5+.5*sin((along*(2.0+uPhase)-uTime*(.42+.14*uPhase))*6.2832),12.0)*uFlow*(1.0-.6*uFlat);
 float core=mix(pow(abs(dot(normalize(vN),normalize(vV))),1.5),.2,uFlat);
 float lum=max(max(uColor.r,uColor.g),uColor.b);vec3 hot=mix(uColor,vec3(lum)*vec3(1.0,.94,.97),.36*(1.0-uFlat));
 float breathe=.86+.14*sin(uTime*1.6-along*5.0);
 vec3 col=(mix(uColor*.8,hot*1.85,core)*breathe+hot*flow*(1.5+.5*uPhase))*(1.0+.2*uPhase)*mix(1.0,.5,uSoft);
 float edge=smoothstep(0.0,.35,sin(clamp(vUv.x,0.0,1.0)*3.141593));
 float opacity=uOpacity*mix(1.0,edge,uSoft)*(.62+.38*core)+flow*.4*uOpacity;
#ifdef WATER_SILK
 // Fade the turning arc where it crosses the eyes, including in close-ups.
 vec3 face=(viewMatrix*uFaceAnchor*vec4(0.,1.624,.083,1.)).xyz;
 vec2 delta=face.xy-vV.xy*face.z/max(.01,vV.z);
 opacity*=smoothstep(.112,.215,length(delta*vec2(1.0,.87)));
#endif
 gl_FragColor=vec4(col,opacity);}`;
// Polished metal for blades, guards, rings and fittings (toon.js microfacet blend): a bright edge that slides with the
// light and a coat that catches the arena. Cloth keeps the matte cel response.
const METAL = { 'scarlet-silver': [.7, .55, .2, .15], 'scarlet-gold': [.78, .55, .24, .2], 'water-silver': [.72, .55, .17, .2],
  'water-pearl': [.0, .45, .3, .65], 'royal-blackened-steel': [.5, .62, .16, .5], 'royal-engraved-silver': [.72, .55, .2, .18], 'astral-gold': [.78, .55, .22, .25],
  'astral-ivory-steel': [.6, .55, .16, .32] };

function ribbon(points, width, taper = true) {
  const path = new THREE.CatmullRomCurve3(points.map(p => V(...p))), p = [], uv = [], ix = [];
  const samples = path.getPoints(24);
  for (let i = 0; i < samples.length; i++) {
    const t = i / 24, tangent = path.getTangent(t), side = V(-tangent.y, tangent.x, 0).normalize();
    const w = width * (taper ? Math.pow(Math.max(.002, Math.sin(Math.PI * t)), .58) : 1 - .72 * Math.pow(t, 5));
    for (const sign of [-1, 1]) {
      const q = samples[i].clone().addScaledVector(side, sign * w * .5);
      p.push(q.x, q.y, q.z); uv.push((sign + 1) * .5, t);
    }
    if (i < 24) { const j = i * 2; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

// A hanging standard: a length of cloth below its yard (the origin is the middle of the yard; it hangs down -y), gathered
// into three soft folds that deepen toward the foot, and cut to a swallow tail. aData: x across, y down (0 at the yard).
function standardGeo(width, length) {
  const C = 12, R = 22, p = [], uv = [], d = [], ix = [];
  for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) {
    const u = c / C, t = r / R, e = Math.abs(u * 2 - 1);
    const len = length * (1 - .17 * (1 - e)), w = width * (1 + .07 * t);
    p.push((u - .5) * w, -t * len, Math.sin(u * Math.PI * 3) * .012 * (.2 + .8 * t) + Math.sin(u * Math.PI) * .007);
    uv.push(u, t); d.push(u, t, 1, 0);
    if (r < R && c < C) { const k = r * (C + 1) + c; ix.push(k, k + C + 1, k + 1, k + 1, k + C + 1, k + C + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aData', new THREE.Float32BufferAttribute(d, 4));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Nagi's mantle: cloth below its yoke (the origin is the middle of the yoke; it hangs down -y), gathered at the yoke and
// falling in four folds that deepen toward the hem; the hem is raked, longer toward the outside (u = 1), and cut in shallow
// scallops; it is narrow at the yoke and opens to its full width below. aData: x across, y down (0 at the yoke).
function mantleGeo(width, length) {
  const C = 24, R = 28, p = [], uv = [], d = [], ix = [];
  for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) {
    const u = c / C, t = r / R;
    const len = length * (.72 + .28 * u) * (1 - .04 * (.5 + .5 * Math.cos(u * Math.PI * 8)) * t), w = width * (.52 + .98 * Math.pow(t, .8));
    const fold = Math.sin(u * Math.PI * 4 + .5) * (.007 + .034 * t) + Math.sin(u * Math.PI) * .014 * t;
    p.push((u - .5) * w + .030 * t, -t * len, fold - .060 * t * t);
    uv.push(u, t); d.push(u, t, 1, 0);
    if (r < R && c < C) { const k = r * (C + 1) + c; ix.push(k, k + C + 1, k + 1, k + 1, k + C + 1, k + C + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aData', new THREE.Float32BufferAttribute(d, 4));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Black velvet outside, plum silk inside (the side toward her), a silver line inside the edge of both.
const MANTLE_SURF = /* glsl */`
float mtA(float e, float v){ float w = fwidth(v) * 0.8 + 1e-5; return smoothstep(e - w, e + w, v); }
float mtB(float a, float b, float v){ return mtA(a, v) * (1.0 - mtA(b, v)); }
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.05; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float u = vData.x, t = vData.y, e = abs(u * 2.0 - 1.0);
  // (the folds are drawn as well as modelled: the valleys of black cloth under a flat light would not show otherwise)
  float fold = 0.5 + 0.5 * sin(u * 12.566 + 0.5), deep = mix(1.0, mix(0.62, 1.22, fold), 0.25 + 0.75 * t);
  vec3 velvet = vec3(0.078, 0.064, 0.108) * deep * mix(1.1, 0.9, t);
  if (gl_FrontFacing) velvet = vec3(0.165, 0.032, 0.128) * mix(0.8, 1.15, 1.0 - fold) * mix(1.05, 0.85, t);
  float line = max(mtB(0.895, 0.925, e) * mtA(0.02, t) * (1.0 - mtA(0.962, t)), mtB(0.940, 0.962, t) * (1.0 - mtA(0.925, e)));
  s.base = mix(velvet, vec3(0.60, 0.61, 0.69), line); s.spec = mix(0.05, 0.5, line); s.gloss = mix(30.0, 60.0, line); gMetal = line * 0.6;
  return s;
}`;
// Its cloth: crimson velvet, a gilt line inside the edge all the way round, and three gilt lozenges down the middle. The
// device is woven into the cloth (drawn here), so it folds and swings with it.
const STANDARD_SURF = /* glsl */`
float stA(float e, float v){ float w = fwidth(v) * 0.8 + 1e-5; return smoothstep(e - w, e + w, v); }
float stB(float a, float b, float v){ return stA(a, v) * (1.0 - stA(b, v)); }
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.05; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float u = vData.x, t = vData.y, e = abs(u * 2.0 - 1.0);
  vec3 velvet = vec3(0.185, 0.022, 0.066) * mix(1.04, 0.78, t);
  float gilt = max(stB(0.80, 0.87, e) * stB(0.022, 0.977, t), max(stB(0.966, 0.977, t), stB(0.022, 0.033, t)) * (1.0 - stA(0.87, e)));
  for (int i = 0; i < 3; i++) {
    vec2 q = vec2((u - 0.5) * 0.15, (t - 0.2 - 0.235 * float(i)) * 0.54);
    float dd = abs(q.x) / 0.027 + abs(q.y) / 0.038;
    gilt = max(gilt, max(stB(0.8, 1.0, dd), 1.0 - stA(0.3, dd)));
  }
  s.base = mix(velvet, vec3(0.83, 0.67, 0.43), gilt); s.spec = mix(0.05, 0.5, gilt); s.gloss = mix(30.0, 56.0, gilt); gMetal = gilt * 0.6;
  return s;
}`;

function panel(points, depth = 0) {
  const p = [], uv = [], ix = [];
  for (let i = 0; i < points.length; i++) { p.push(...points[i]); uv.push(i % 2, i / (points.length - 1)); }
  const triangles=THREE.ShapeUtils.triangulateShape(points.map(q=>new THREE.Vector2(q[0],q[1])),[]);
  for(const t of triangles)ix.push(...t);
  if (depth) {
    const n = points.length;
    for (let i = 0; i < n; i++) { p.push(points[i][0], points[i][1], points[i][2] - depth); uv.push(i % 2, i / (n - 1)); }
    for(const t of triangles)ix.push(n+t[0],n+t[2],n+t[1]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(i, j, n + i, j, n + j, n + i); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

// Square tiles on a grid, for things drawn in pixels (Hibana's wings and crown). rows: strings, top row first; a cell is
// drawn where its character is `pick`. The grid starts at the origin and runs to +x (or -x: sd) and up; `hang` hangs it below
// the origin instead. u runs along the columns, so the light that travels a line travels from the root to the tip.
function tiles(rows, pitch, gap, sd = 1, pick = '#', hang = false) {
  const p = [], uv = [], ix = [], n = rows.length, m = rows[0].length, h = (pitch - gap) / 2;
  for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
    if (rows[r][c] !== pick) continue;
    const x = sd * (c + .5) * pitch, y = (n - 1 - r + .5) * pitch - (hang ? n * pitch : 0), k = p.length / 3, u = (c + .5) / m, v = r / n;
    p.push(x - h, y - h, 0, x + h, y - h, 0, x + h, y + h, 0, x - h, y + h, 0); uv.push(u, v, u, v, u, v, u, v); ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// The same tiles set round a circle (radius R, about y), facing out: heights[k] tiles stand in column k.
function tileRing(heights, R, pitch, gap) {
  const p = [], uv = [], ix = [], n = heights.length, h = (pitch - gap) / 2;
  for (let c = 0; c < n; c++) for (let r = 0; r < heights[c]; r++) {
    const a = c / n * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), tx = cz, tz = -sx, y = (r + .5) * pitch, k = p.length / 3, u = c / n;
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(sx * R + tx * h * e, y + h * f, cz * R + tz * h * e);
    uv.push(u, 0, u, 0, u, 1, u, 1); ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

function needleBlade(base, tip) {
  // A curved, constant-width section avoids triangulating a concave five-point
  // silhouette as a fan (which created a broad triangle beside the thin blade).
  const p=[],uv=[],ix=[],steps=36,section=4,length=tip.y-base;
  for(let i=0;i<=steps;i++){
    const t=i/steps,taper=t<.88?1:Math.max(0,(1-t)/.12);
    const x=tip.x*t*t,y=base+length*t;
    for(let j=0;j<section;j++){
      const a=j/section*Math.PI*2;p.push(x+Math.cos(a)*.004*taper,y,Math.sin(a)*.0025*taper);uv.push(j/section,t);
      if(i<steps){const k=i*section+j,n=i*section+(j+1)%section;ix.push(k,n,k+section,n,n+section,k+section);}
    }
  }
  ix.push(0,2,1,0,3,2);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}

export class DuelForms {
  constructor(boss, kind = '') {
    this.boss = boss; this.h = boss.h; this.kind = kind || KINDS[boss.duel?.id] || '';
    this.phase = 0; this.time = 0; this.burst = 0; this.disposed = false;
    this.ownedRoots = []; this.geometries = new Set(); this.materials = new Set();
    this.sets = new Map(); this.energy = new Map(); this.parts = []; this.waves = []; this.orbits = []; this.bits = []; this.swings = [];
    this.float = this.anchor(this.h.group, 'form-float');
    this.head = this.anchor(this.h._headLocalGroup(), 'form-head');
    this.chest = this.bind('chest');
    if (this.kind === 'scarlet') this.buildScarlet();
    if (this.kind === 'water') this.buildWater();
    if (this.kind === 'power') this.buildPower();
    if (this.kind === 'astral') this.buildAstral();
    this.spins = []; this.flick = [];
    if (this.kind) this.buildAscension();
    if (this.kind === 'neon') this.buildNeon();
    if (this.kind === 'oni') this.buildOni();
    this.batchRigids();
    if (this.kind) {
      // (pale: a ring round her at a change must never read as a red warning)
      const L = LIGHTS[this.kind]; this.pulse = this.mesh(new THREE.TorusGeometry(.55, .015, 6, 72), this.glow('transition', [L[0] * .5 + .45, L[1] * .5 + .45, L[2] * .5 + .45], .3), this.float);
      this.pulse.position.y = 1.0; this.pulse.rotation.x = Math.PI / 2; this.pulse.visible = false;
    }
    this.setPhase(0);
  }

  anchor(parent, name) {
    const g = new THREE.Group(); g.name = name; parent.add(g); this.ownedRoots.push(g); return g;
  }
  batchRigids() {
    // Static pieces that share a material, parent and phase are one draw. Moving
    // silk and orbiting implements retain their own nodes and animation data.
    const moving=new Set([...this.waves.map(x=>x.mesh),...this.orbits.map(x=>x.mesh),...this.spins.map(x=>x.node)]);
    const parents=new Set();for(const root of this.ownedRoots)root.traverse(n=>{if(n.isGroup)parents.add(n);});
    for(const parent of parents){
      const buckets=new Map();
      for(const m of parent.children.slice()){
        if(!m.isMesh||moving.has(m)||m.name==='duel-form-water-needle-blade')continue;
        const material=Array.isArray(m.material)?(m.material.length===1?m.material[0]:null):m.material;
        if(!material)continue;
        const phase=this.parts.find(p=>p.node===m),key=material.uuid+'/'+(phase?.minPhase??'all')+'/'+(phase?.maxPhase??2);
        if(!buckets.has(key))buckets.set(key,{material,phase,list:[]});buckets.get(key).list.push(m);
      }
      for(const {material,phase,list}of buckets.values()){
        if(list.length<2)continue;
        const p=[],n=[],uv=[],ix=[];
        for(const m of list){
          m.updateMatrix();const g=m.geometry.clone().applyMatrix4(m.matrix),a=g.attributes.position,normal=g.attributes.normal,tex=g.attributes.uv,off=p.length/3;
          for(let i=0;i<a.count;i++){p.push(a.getX(i),a.getY(i),a.getZ(i));n.push(normal.getX(i),normal.getY(i),normal.getZ(i));uv.push(tex?.getX(i)||0,tex?.getY(i)||0);}
          if(g.index)for(const i of g.index.array)ix.push(i+off);else for(let i=0;i<a.count;i++)ix.push(i+off);
          g.dispose();parent.remove(m);m.geometry.dispose();this.geometries.delete(m.geometry);
        }
        this.parts=this.parts.filter(p=>!list.includes(p.node));
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
        const m=this.mesh(g,material,parent,phase?.minPhase??null,phase?.maxPhase??2);m.userData.authoredPieces=list.length;
      }
    }
  }
  bind(bone) {
    const g = this.anchor(this.h.rig.b(bone), 'form-' + bone), p = (this.h.rig.baseBind || this.h.rig.bind)[this.h.rig.index[bone]];
    g.position.set(-p.x, -p.y, -p.z); return g;
  }
  glow(name, color, opacity) {
    if (this.energy.has(name)) return this.energy.get(name);
    const m = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: ENERGY,
      uniforms: { uColor: { value: V(...color) }, uOpacity: { value: opacity }, uTime: { value: 0 }, uSoft: { value: name.startsWith('silk') || name.startsWith('flame') ? 1 : 0 }, uPhase: { value: 0 }, uFlow: { value: name === 'transition' || name === 'astral-pane' ? 0 : 1 }, uFlat: { value: FLAT.has(name) ? 1 : 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: name.startsWith('silk') ? THREE.NormalBlending : THREE.AdditiveBlending });
    m.userData.opacity = opacity; this.materials.add(m); this.energy.set(name, m); return m;
  }
  solid(name, color, emission = [0, 0, 0], cloak = false) {
    if (this.sets.has(name)) return this.sets.get(name);
    let surf = solidSurf({ color, emis: emission, spec: cloak ? .05 : .4, gloss: cloak ? 30 : 64 });
    const mt = METAL[name];
    if (mt) surf = surf.replace('return s;', `gMetal=${mt[0].toFixed(2)};gReal=${mt[1].toFixed(2)};gRough=${mt[2].toFixed(2)};gCoat=${mt[3].toFixed(2)};return s;`);
    if (cloak) surf = surf.replace('return s;', name==='royal-lined-mantle'?'if(!gl_FrontFacing)s.base=vec3(.115,.025,.095);return s;':name==='torn-cloak'?'if(!gl_FrontFacing)s.base=vec3(.13,.012,.10);return s;':'if(!gl_FrontFacing)s.base=vec3(.27,.018,.045);return s;');
    const set = makeToonSet(surf, { outline: false, shadow: false, doubleSide: true });
    this.materials.add(set.main); this.sets.set(name, set); return set;
  }
  mesh(geometry, material, parent, minPhase = null, maxPhase = 2) {
    this.geometries.add(geometry);
    const m = new THREE.Mesh(geometry, material.main ? applyToonSet(geometry, material) : material);
    m.name = 'duel-form-' + this.kind; m.frustumCulled = false; parent.add(m);
    if (minPhase !== null) this.parts.push({ node: m, minPhase, maxPhase });
    return m;
  }
  group(parent, minPhase, maxPhase = 2, name = '') {
    const g = new THREE.Group(); g.name = name; parent.add(g); this.parts.push({ node: g, minPhase, maxPhase }); return g;
  }
  line(points, material, parent, radius = .003, minPhase = null) {
    return this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => V(...p))), 24, radius, 5, false), material, parent, minPhase);
  }
  waving(mesh, amount, seed = 0) {
    this.waves.push({ mesh, base: mesh.geometry.attributes.position.array.slice(), amount, seed }); return mesh;
  }
  crest(points, width, material, parent, phase, seed = 0) {
    const g = this.group(parent, phase);
    this.waving(this.mesh(ribbon(points, width, false), material, g), .012, seed);
    return g;
  }

  weaponRoot(name) {
    this.weapon = this.anchor(this.h.sword.group, name);
    this.oldBladeVisible = this.h.sword.blade.visible;
    return this.weapon;
  }

  // ---- each later form changes her as much as Mikage's do: a new silhouette (crown, wings, ribbons, horns), her hair's
  // under-colour taking her light, and an aura that rises off her. All visual; nothing here touches a hitbox.
  spin(node, speed, axis = 'y') { this.spins.push({ node, speed, axis, base: node.rotation[axis] }); return node; }
  buildAscension() {
    const k = this.kind, L = LIGHTS[k];
    if (k === 'scarlet') camelliaCrown(this);
    if (k === 'water') {
      const ribbonMat = this.glow('water-ribbon', [.14, .74, .70], .34), mirror = this.glow('water-mirror', [.26, .58, .78], .22), rim = this.glow('water-mirror-rim', [.30, .86, .92], .5);
      ribbonMat.defines.WATER_SILK=1;
      ribbonMat.uniforms.uFaceAnchor={value:this.head.matrixWorld};
      // 流転: water ribbons spiral round her and keep turning
      for (let r = 0; r < 3; r++) {
        const pts = []; for (let i = 0; i <= 18; i++) { const t = i / 18, a = t * Math.PI * 2.4 + r * 2.1, rad = .44 + .08 * Math.sin(t * 6 + r); pts.push([Math.sin(a) * rad, .25 + t * 1.5, Math.cos(a) * rad]); }
        const holder = this.group(this.float, r < 2 ? 1 : 2); this.spin(holder, (r % 2 ? -1 : 1) * (.55 + r * .15));
        this.waving(this.mesh(ribbon(pts, .07), ribbonMat, holder), .02, r);
      }
      // 鏡花水月: mirror shards turn about her at the height of her heart, each a flat diamond with a bright rim
      const ring = this.group(this.float, 2); ring.position.y = 1.18; this.spin(ring, .42);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2, x = Math.sin(a) * .7, z = Math.cos(a) * .7, y = (i % 2 ? .16 : -.12);
        const pts = [[0, .16, 0], [.07, 0, 0], [0, -.16, 0], [-.07, 0, 0]];
        const shard = this.group(ring, 2); shard.position.set(x, y, z); shard.rotation.y = a; shard.rotation.z = (i % 3 - 1) * .3;
        this.mesh(panel(pts), mirror, shard); for (let j = 0; j < 4; j++) this.line([pts[j], pts[(j + 1) % 4]], rim, shard, .003);
      }
    }
    if (k === 'power') {
      // 黒冠: five blades of blackened steel stand on her tiara, behind its stones — the middle one tallest, the outer ones
      // leaning out. (A ring of spikes sat in her hair before, and two horns swept back from her temples; both are gone.)
      const steel = this.solid('royal-blackened-steel', [.11, .1, .13], [.02, 0, .03]);
      const crown = this.group(this.head, 1, 2, 'black-crown');
      for (let i = -2; i <= 2; i++) {
        const n = Math.abs(i), hgt = [.053, .041, .029][n];
        const blade = this.mesh(new THREE.OctahedronGeometry(1, 0), steel, crown);
        blade.scale.set(.0108, hgt * .60, .0036); blade.rotation.set(-.14, 0, -i * .17);
        blade.position.set(i * .0262 + i * hgt * .05, 1.7445 + (.014 - n * .005) + hgt * .40, -.0015);
      }
    }
    if (k === 'astral') this.angel=astrayaMantle(this);
  }
  // ---- ヒバナ (a14). 第二形態「ボーナスステージ」: wings drawn in pixels open from her shoulder blades, and a gunsight turns
  // behind her head. 最終形態「ラストステージ」: a second pair of wings under the first, a second ring round the sight, the
  // crown of the top score turning over her head, and a ring of tiles running round her hips. All light, nothing solid.
  buildNeon() {
    // (the tiles are plates of lit plastic, not light: against Akihabara's signs a glow the colour of the signs is lost, and
    //  bright enough to be seen it washed her out. Only the thin lines — the sight, the hoop — are light.)
    const tile = this.solid('neon-tile', [.10, .78, 1.0], [.07, .46, .66]), tileHot = this.solid('neon-tile-hot', [1.0, .82, .16], [.55, .38, .04]), edge = this.glow('neon-edge', [.4, 1.0, 1.25], .85);
    const WING = ['.....##o', '...####.', '.#####.o', '#####...', '###..o..', '#.......'];
    const WING2 = ['###...', '.###..', '..##o.', '...#.o'];
    for (const sd of [-1, 1]) {
      const w1 = this.group(this.chest, 1); w1.position.set(sd * .15, 1.33, -.17); w1.rotation.set(0, sd * .3, sd * .2);
      this.mesh(tiles(WING, .064, .01, sd, '#'), tile, w1); this.mesh(tiles(WING, .064, .01, sd, 'o'), tileHot, w1);
      const w2 = this.group(this.chest, 2); w2.position.set(sd * .15, 1.27, -.165); w2.rotation.set(0, sd * .46, -sd * .1);
      this.mesh(tiles(WING2, .058, .009, sd, '#', true), tile, w2); this.mesh(tiles(WING2, .058, .009, sd, 'o', true), tileHot, w2);
    }
    // the gunsight: a ring with four ticks, turning; in the last form a second ring of dots turns the other way round it
    const sight = this.group(this.head, 1); sight.position.set(0, 1.635, -.14);
    const r1 = new THREE.Group(); sight.add(r1); this.spin(r1, .7, 'z');
    this.mesh(new THREE.TorusGeometry(.21, .0045, 6, 64), edge, r1);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), sn = Math.sin(a); this.line([[c * .165, sn * .165, 0], [c * .21, sn * .21, 0], [c * .27, sn * .27, 0]], edge, r1, .0055); }
    const r2 = this.group(sight, 2); this.spin(r2, -.45, 'z');
    const dots = tileRing(new Array(16).fill(0).map((_, i) => (i % 2 ? 0 : 1)), .33, .03, .005); dots.rotateX(Math.PI / 2);
    this.mesh(dots, tile, r2);
    // the crown of the top score
    const crown = this.group(this.head, 2); crown.position.set(0, 1.83, -.005); this.spin(crown, .9, 'y');
    this.mesh(tileRing([3, 1, 2, 1, 3, 1, 2, 1, 3, 1, 2, 1], .088, .031, .005), tileHot, crown);
    // the ring round her hips
    const tilt = this.group(this.float, 2); tilt.position.y = .98; tilt.rotation.x = .2;
    const orb = new THREE.Group(); tilt.add(orb); this.spin(orb, 1.15, 'y');
    const hoop = new THREE.TorusGeometry(.48, .0038, 6, 72); hoop.rotateX(Math.PI / 2); this.mesh(hoop, edge, orb);
    const beads = tileRing(new Array(24).fill(0).map((_, i) => (i % 3 === 0 ? 1 : 0)), .48, .046, .008); beads.translate(0, -.023, 0); this.mesh(beads, tile, orb);
  }
  // ---- ホオズキ (a14). 第二形態「鬼火」: her horns take fire, will-o'-the-wisps circle her, and a ring of fire runs through
  // the thunder drums. 最終形態「鬼神」: the horns' fire stands twice as tall, more wisps, and the ring grows the flames of a
  // wrathful god's halo (火焔光背) with lightning running from drum to drum.
  buildOni() {
    const ember = this.glow('oni-ember', [1.0, .46, .10], .5), hoop = this.glow('oni-ring', [.9, .4, .08], .36), bolt = this.glow('oni-bolt', [1.0, .88, .55], .9), flame = this.glow('flame-oni', [1.0, .5, .13], .62), halo = this.glow('flame-oni-halo', [1.0, .44, .10], .5);
    halo.uniforms.uFlow.value = .3;      // (at full strength the travelling light banded every tongue like a tiger's tail)
    const up = V(0, 1, 0);
    for (const sd of [-1, 1]) {
      const tip = V(sd * .155, 1.975, .097), d = V(sd * .11, .96, -.24).normalize();      // the point of her horn, and the way it runs (boss_models.js scales the horns)
      for (const [ph, len, rad] of [[1, .16, .017], [2, .3, .022]]) {
        const g = this.group(this.head, ph, ph);
        const cone = this.mesh(new THREE.ConeGeometry(rad, len, 10, 1, true), ember, g); cone.position.copy(tip).addScaledVector(d, len / 2 - .035); cone.quaternion.setFromUnitVectors(up, d);
        for (const turn of [0, Math.PI / 2]) {      // a tongue of flame off the point, in two crossed sheets
          const t = new THREE.Group(); g.add(t); t.position.copy(tip).addScaledVector(d, len * .45); t.rotation.y = turn;
          this.waving(this.mesh(ribbon([[0, 0, 0], [sd * .012, len * .45, 0], [-sd * .01, len * .9, 0], [sd * .014, len * 1.35, 0]], .05 + len * .09), flame, t), .016, sd + ph + turn);
        }
      }
    }
    // 鬼火
    const wisp = (holder, a, R, y, seed) => {
      const core = this.mesh(new THREE.OctahedronGeometry(.05, 1), ember, holder); core.position.set(Math.sin(a) * R, y, Math.cos(a) * R); core.scale.set(1, 1.35, 1);
      const pts = []; for (let k = 0; k <= 7; k++) { const b = a - k * .13; pts.push([Math.sin(b) * R, y + .02 + .05 * Math.sin(k * .9 + seed) * (k / 7), Math.cos(b) * R]); }
      this.mesh(ribbon(pts, .11), flame, holder);
    };
    const o1 = this.group(this.float, 1); this.spin(o1, 1.35, 'y');
    for (let i = 0; i < 3; i++) wisp(o1, i / 3 * Math.PI * 2, .62, [1.0, 1.32, 1.6][i], i);
    const o2 = this.group(this.float, 2); this.spin(o2, -.9, 'y');
    for (let i = 0; i < 3; i++) wisp(o2, i / 3 * Math.PI * 2 + 1, .82, [.75, 1.5, 1.15][i], i + 3);
    // the drums (boss_models.js HozukiModel: an arc of five, radius 0.66, in a group that floats behind her)
    const dg = this.boss.m && this.boss.m.drumG; if (!dg) return;
    const drum = this.anchor(dg, 'form-drums'), R = .66, da = (i) => (i - 2) * .62;
    const ring = this.group(drum, 1); ring.position.z = -.03;
    this.mesh(new THREE.TorusGeometry(R, .008, 6, 80), hoop, ring);
    // tongues of flame standing off the ring, each a soft spindle (five over the drums in the second form; in the last, the
    // whole ring of a 火焔光背 — long over the drums, short between, none straight below her where her legs are)
    const tongue = (holder, a, r, len, w, seed) => {
      const g = new THREE.Group(); holder.add(g); g.position.set(Math.sin(a) * r, Math.cos(a) * r, 0); g.rotation.z = -a;
      const m = this.mesh(ribbon([[0, 0, 0], [w * .18, len * .35, 0], [-w * .1, len * .7, 0], [w * .06, len, 0]], w), halo, g);
      if (seed !== undefined) this.waving(m, .022, seed);
    };
    const f1 = this.group(drum, 1, 1); f1.position.z = -.04;
    for (let i = 0; i < 5; i++) tongue(f1, da(i), R + .13, .22, .1, i);
    const f2 = this.group(drum, 2); f2.position.z = -.04;
    for (let i = 0; i < 17; i++) { const a = (-146 + i * 18.25) * Math.PI / 180; if (i % 2) tongue(f2, a, R + .02, .26, .1); else tongue(f2, a, R + .13, .44, .14, i); }
    // lightning from drum to drum: two drawings of it, shown by turns
    const arcs = this.group(drum, 2); arcs.position.z = .09;
    for (let v = 0; v < 2; v++) {
      const g = new THREE.Group(); arcs.add(g); this.flick.push({ node: g, seed: v * 2.4, rate: 23 + v * 6 });
      for (let i = 0; i < 4; i++) {
        const A = [Math.sin(da(i)) * R, Math.cos(da(i)) * R], B = [Math.sin(da(i + 1)) * R, Math.cos(da(i + 1)) * R], nx = -(B[1] - A[1]), ny = B[0] - A[0];
        let last = [A[0], A[1], 0];
        for (let k = 1; k <= 4; k++) { const t = k / 4, j = k < 4 ? Math.sin(i * 7.3 + k * 4.1 + v * 2.9) * .16 : 0, q = [A[0] + (B[0] - A[0]) * t + nx * j, A[1] + (B[1] - A[1]) * t + ny * j, 0]; this.line([last, q], bolt, g, .0065); last = q; }
      }
    }
  }
  // the under-colour of her hair takes her light in the later forms (Mikage's does the same with the eclipse)
  hairGlow(phase) {
    const L = LIGHTS[this.kind]; if (!L) return;
    for (const set of this.h.sets || []) {
      const u = set && set.uniforms; if (!u || !u.C_HAIR_IN) continue;
      if (!u.__hairBase) u.__hairBase = [u.C_HAIR_IN.value.clone(), u.C_HAIR_IN2 ? u.C_HAIR_IN2.value.clone() : null];
      const [a, b] = u.__hairBase, k = phase < 1 ? phase * .55 : .55 + .45 * (phase-1);
      u.C_HAIR_IN.value.copy(a).lerp(V(L[0] * .95, L[1] * .95, L[2] * .95), k);
      if (u.C_HAIR_IN2 && b) u.C_HAIR_IN2.value.copy(b).lerp(V(Math.min(1, L[0] * 1.2 + .2), Math.min(1, L[1] * 1.2 + .2), Math.min(1, L[2] * 1.2 + .2)), k);
    }
  }
  buildScarlet() {
    const pale=this.solid('scarlet-silver',[.73,.65,.67]);
    const gold=this.solid('scarlet-gold',[.83,.67,.43]);
    const edge=this.glow('scarlet-edge',[1,.25,.46],.48);
    const root=this.weaponRoot('scarlet-longsword'),base=this.h.sword.baseLocal.y,tip=this.h.sword.tipLocal;
    const points=[[-.027,base,.009],[.027,base,.009],[.034,base+.14,.009],[.021,tip.y-.16,.009],[tip.x,tip.y,.009],[-.021,tip.y-.16,.009],[-.034,base+.14,.009]];
    this.mesh(panel(points,.018),pale,root);
    this.line([[0,base+.02,.020],[0,base+.26,.020],[-.014,tip.y-.15,.020],[tip.x,tip.y-.025,.009]],edge,root,.0018);
    this.line([[-.105,base+.018,0],[-.069,base-.014,0],[0,base-.028,0],[.069,base-.014,0],[.105,base+.018,0]],gold,root,.008);
    this.ruby=rubyGlass(this);
    const gem=this.mesh(rubyCut(true),this.ruby,root);gem.position.set(0,base-.024,.018);gem.scale.set(.016,.022,.012);
    // 紅晶: crimson crystal grows along both edges of the blade — none in the first form, the lower half in the second,
    // the whole blade in the last. Glassy facets with a lit core, so the sword itself shows how far the fight has gone.
    for(let i=0;i<12;i++){
      const t=.114+i*.068,y=base+(tip.y-base)*t,side=i%2?1:-1,w=.026*(1-t*.45),form=i<5?1:2;
      const c=this.mesh(rubyCut(false,-side*.46,.17),this.ruby,root,form);
      c.position.set(side*(w+.009),y,.006);
      c.scale.set(.013+.012*(1-t),.04+.041*(1-t),.014);
      c.rotation.z=-side*.574;
    }
    // A rose-shaped buckler sits on the left forearm. It is equipment, with a
    // raised central boss, a bevel, five petals and an open gilded lattice.
    const shield=this.bind('farmL'),cx=.397,cy=1.164,cz=.066,outline=[];
    // (a hand's breadth smaller than it was: carried at her hip it added the width of a second hip)
    const BK=.78;
    for(let i=0;i<30;i++){const a=i/30*Math.PI*2,r=.105*BK*(1+.14*Math.cos(a*5));outline.push([cx+Math.sin(a)*r,cy+Math.cos(a)*r*1.15,cz]);}
    this.mesh(panel(outline,.011),pale,shield);this.line([...outline,outline[0]],gold,shield,.003);
    for(let petal=0;petal<5;petal++){
      const a=petal/5*Math.PI*2,pts=[];
      for(let i=0;i<=24;i++){const t=i/24*Math.PI*2,r=(.039+.033*Math.cos(t))*BK;pts.push([cx+Math.sin(a)*r+Math.cos(a)*Math.sin(t)*.021*BK,cy+Math.cos(a)*r-Math.sin(a)*Math.sin(t)*.021*BK,cz+.015]);}
      this.line(pts,gold,shield,.002);
    }
    const rose=this.mesh(rubyCut(true),this.ruby,shield);rose.position.set(cx,cy,cz+.030);rose.scale.set(.021,.028,.014);
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      const tilt=this.mesh(rubyCut(true),this.ruby,shield);
      tilt.position.set(cx+.037*Math.sin(a),cy+.037*Math.cos(a),cz+.016);
      tilt.rotation.z=-a;tilt.scale.set(.009,.016,.008);
    }
    for(let j=0;j<3;j++){
      const ring=this.mesh(new THREE.TorusGeometry((.041+j*.020)*BK,.0016,5,48),j===1?edge:gold,shield,j===2?1:0);
      ring.position.set(cx,cy,cz+.019+j*.001);
    }
    // Mount the face on the outer forearm, rather than edge-on to the resting
    // pose. It still follows the forearm normally through combat animations.
    const carriage=new THREE.Group();carriage.position.set(cx,cy,cz);carriage.quaternion.setFromAxisAngle(V(Math.SQRT1_2,-Math.SQRT1_2,0),-1.136);
    shield.add(carriage);for(const child of shield.children.slice())if(child!==carriage){child.position.sub(V(cx,cy,cz));carriage.add(child);}
    // 旗指物: one heraldic standard behind her sword shoulder (it replaces the symmetrical floating shoulder blades). A short
    // gilt yard on a bracket from her backplate, and a swallow-tailed length of velvet hanging from it in folds. The cloth
    // hangs from the yard and swings there (swingStep), so from every side it reads as cloth and not as a board.
    const yard=[[-.284,1.466,-.178],[-.156,1.472,-.170]];
    this.line(yard,gold,this.chest,.0046);
    for(const q of yard){const f=this.mesh(new THREE.OctahedronGeometry(.0105),gold,this.chest);f.position.set(...q);f.scale.set(1.5,1,1);}
    this.line([[-.165,1.471,-.171],[-.125,1.44,-.135],[-.095,1.40,-.108]],gold,this.chest,.0042);
    const hang=this.group(this.chest,0,2,'scarlet-standard');hang.position.set(-.22,1.469,-.174);hang.rotation.set(.07,0,.035);
    let cloth=this.sets.get('scarlet-standard');
    if(!cloth){cloth=makeToonSet(STANDARD_SURF,{outline:false,shadow:false,doubleSide:true,aData:true});this.materials.add(cloth.main);this.sets.set('scarlet-standard',cloth);}
    this.waving(this.mesh(standardGeo(.118,.56),cloth,hang),.016,.4);
    this.swings.push({node:hang,rest:[.07,.035],a:[.07,.035],v:[0,0],prev:null,gain:[.11,.1],lim:[-.1,.8,.5],zero:true});
    for(const side of[-1,1]){
      this.line([[side*.012,1.745,.004],[side*.036,1.802,-.002],[side*.057,1.752,-.005]],gold,this.head,.0021,1);
      for(let j=0;j<2;j++){
        const x=side*(.115+j*.04),y=1.30-j*.14;
        this.crest([[x,y,-.19],[x+side*.045,y-.16,-.25],[x+side*.08,y-.35,-.30]],.045,pale,this.chest,j+1,j+side);
      }
    }
  }

  buildWater() {
    const silver=this.solid('water-silver',[.60,.79,.82]);
    const pearl=this.solid('water-pearl',[.78,.93,.89]);
    const light=this.glow('water-edge',[.30,1.0,.87],.45);
    const silk=this.glow('silk-water',[.18,.70,.66],.30);
    const root=this.weaponRoot('shizuru-water-needle'),base=this.h.sword.baseLocal.y,tip=this.h.sword.tipLocal;
    // The slender blade is only 8 mm across. It shares the original endpoints,
    // so the white parry cue and swept hit test agree with the visible sword.
    const needle=this.mesh(needleBlade(base,tip),silver,root);needle.name='duel-form-water-needle-blade';
    const edgePoints=[];for(let i=0;i<=24;i++){const t=i/24;edgePoints.push([tip.x*t*t,base+(tip.y-base)*t,.0026*(1-t*.85)]);}
    this.line(edgePoints,light,root,.0008);
    const guard=this.mesh(new THREE.TorusGeometry(.032,.0027,6,48),silver,root);guard.rotation.x=Math.PI/2;guard.position.y=base-.012;guard.scale.x=.7;
    this.line([[-.023,base-.016,0],[-.040,base-.11,.018],[-.013,base-.20,.016]],silver,root,.002);
    const hip=this.bind('hips');
    // The long, narrow lacquer sheath and its cord are carried at the obi.
    const sheath=[[.155,1.079,-.02],[.224,.887,-.077],[.322,.636,-.13],[.395,.435,-.178]];
    this.line(sheath,silver,hip,.0090);this.line(sheath.map(p=>[p[0],p[1],p[2]+.008]),light,hip,.0013);
    for(let j=0;j<3;j++){
      const f=.08+j*.12,x=.155+.24*f,y=1.079-.644*f,z=-.02-.158*f;
      const r=this.mesh(new THREE.TorusGeometry(.0105,.002,5,20),silver,hip);r.position.set(x,y,z);r.rotation.z=-.35;r.rotation.x=Math.PI/2;
    }
    this.line([[.153,1.10,.025],[.195,1.036,.085],[.214,.96,.065],[.198,.91,.035]],silver,hip,.0023);
    for(let i=0;i<5;i++)this.line([[.198+i*.003,.917,.036],[.208+i*.003,.864,.045],[.20+i*.004,.828,.044]],silk,hip,.0013);
    // A folded silver-and-jade fan tucks into the other side of the obi.
    const fan=this.group(hip,0),fc=[-.162,1.064,.076],arc=[];
    for(let i=0;i<=8;i++){const a=-1.1+i/8*1.4,p=[fc[0]+Math.sin(a)*.112,fc[1]+Math.cos(a)*.112,fc[2]-.016];arc.push(p);this.line([fc,p],silver,fan,.0014);}
    this.mesh(panel([fc,...arc]),pearl,fan);this.line(arc,light,fan,.0020);
    // Silk and water follow different arcs rather than a second suit of plates.
    this.crest([[-.075,1.13,-.16],[-.20,1.04,-.24],[-.31,.76,-.29],[-.25,.38,-.29]],.095,silk,this.chest,0,-1);
    for(const side of[-1,1]){
      this.line([[side*.09,1.12,-.148],[side*.24,.94,-.235],[side*.30,.65,-.305],[side*.18,.34,-.285]],light,this.chest,.0011,0);
      for(let i=0;i<2;i++){
        const ring=this.mesh(new THREE.TorusGeometry(.115+i*.035,.0018,5,60,Math.PI*1.55),light,this.float,i+1);
        ring.position.set(side*(.30+i*.065),1.05-i*.18,-.29);ring.rotation.set(.25,side*.45,side*.38);
        this.orbits.push({mesh:ring,z:ring.rotation.z,speed:side*(.10+i*.04)});
      }
      const prong=this.mesh(new THREE.OctahedronGeometry(.010),silver,this.head,1);prong.position.set(side*.103,1.704,.008);prong.scale.set(.45,2.4,.4);
      for(let i=0;i<3;i++){
        const drop=this.mesh(new THREE.OctahedronGeometry(.006),light,this.head,2);drop.position.set(side*(.095+i*.006),1.685-i*.021,.011);drop.scale.set(.55,1.7,.55);
      }
    }
  }

  buildPower() {
    if (this.h.hands?.[1]) this.grip = new NagiGrip(this.h);
    const black=this.solid('royal-blackened-steel',[.080,.082,.106],[.003,.001,.007]);
    const silver=this.solid('royal-engraved-silver',[.60,.61,.69]);
    const edge=this.glow('royal-amethyst-inlay',[.80,.055,.43],.48);
    const velvet=this.solid('royal-lined-mantle',[.035,.028,.052],[0,0,0],true);
    this.weaponRoot('obsidian-greatsword');
    const base=this.h.sword.baseLocal.y,tip=this.h.sword.tipLocal;
    this.swordBody=this.group(this.weapon,0);
    const outline=[[-.056,base,.016],[.056,base,.016],[.074,base+.15,.016],
      [.045,tip.y-.24,.016],[tip.x,tip.y,.016],[-.045,tip.y-.24,.016],[-.074,base+.15,.016]];
    this.mesh(panel(outline,.030),black,this.swordBody);
    // Narrow polished cutting facets surround a broad black fuller.
    for(const sign of[-1,1]){
      this.mesh(panel([[sign*.056,base,.020],[sign*.074,base+.15,.020],[sign*.045,tip.y-.24,.020],
        [tip.x,tip.y,.020],[sign*.032,tip.y-.24,.024],[sign*.061,base+.15,.024],[sign*.044,base,.024]],.004),silver,this.swordBody);
      for(const face of[.023,-.019])this.line([[sign*.006,base+.08,face],[sign*.010,base+.29,face],[sign*.006,tip.y-.17,face]],edge,this.swordBody,.0016);
    }
    this.line([[-.139,base+.031,0],[-.106,base+.040,0],[-.060,base+.003,0],[0,base-.020,0],
      [.060,base+.003,0],[.106,base+.040,0],[.139,base+.031,0]],silver,this.swordBody,.008);
    const seal=this.mesh(new THREE.OctahedronGeometry(.012),edge,this.swordBody);seal.position.set(0,base-.017,.023);seal.scale.set(.7,1.35,.6);
    // One mantle, worn off the left shoulder (her sword arm stays clear): a yoke under the pauldron and a length of black
    // velvet hanging from it in folds to the back of the knee, lined in plum. It hangs and swings there (swingStep), so it
    // reads as cloth from every side. (Two stiff bands stood in for it before: from behind they were planks.)
    const yoke=[[.004,1.424,-.112],[.105,1.428,-.121],[.214,1.410,-.112]];
    this.line(yoke,black,this.chest,.0042,1);
    for(const q of[yoke[0],yoke[2]]){const f=this.mesh(new THREE.OctahedronGeometry(.0085),silver,this.chest,1);f.position.set(...q);f.scale.set(1.3,1,1);}
    const hang=this.group(this.chest,1,2,'royal-half-mantle');hang.position.set(.109,1.422,-.119);hang.rotation.set(.085,0,-.045);
    let cloth=this.sets.get('royal-mantle-cloth');
    if(!cloth){cloth=makeToonSet(MANTLE_SURF,{outline:false,shadow:false,doubleSide:true,aData:true});this.materials.add(cloth.main);this.sets.set('royal-mantle-cloth',cloth);}
    this.waving(this.mesh(mantleGeo(.25,.80),cloth,hang),.017,.9);
    this.swings.push({node:hang,rest:[.085,-.045],a:[.085,-.045],v:[0,0],prev:null,gain:[.10,.085],lim:[-.04,.85,.42]});
    const crest=this.group(this.head,1);
    const arch=[];for(let i=0;i<=24;i++){const x=(i/24-.5)*.135;arch.push([x,1.734+.027*(1-Math.pow(x/.0675,2)),.006]);}
    this.line(arch,silver,crest,.0025);
  }

  buildAstral() {
    const gold = this.solid('astral-gold', [.82,.72,.48], [.14,.10,.04]);
    const light = this.glow('astral-light', [.95,.85,1.08], .28);
    // A slender ivory-steel blade with a gold crescent guard and a lavender star: warm gold light along its edge.
    const root=this.weaponRoot('astral-star-blade'),base=this.h.sword.baseLocal.y,tip=this.h.sword.tipLocal;
    const ivory=this.solid('astral-ivory-steel',[.84,.82,.92]),edgeGold=this.glow('astral-edge',[1.0,.74,.36],.5),star=this.glow('astral-star',[.8,.66,1.0],.6);
    this.mesh(panel([[-.021,base,.008],[.021,base,.008],[.027,base+.12,.008],[.015,tip.y-.12,.008],[tip.x,tip.y,.008],[-.015,tip.y-.12,.008],[-.027,base+.12,.008]],.013),ivory,root);
    this.line([[0,base+.03,.016],[0,base+.3,.016],[tip.x*.5,tip.y-.12,.016],[tip.x,tip.y-.02,.009]],edgeGold,root,.0015);
    this.line([[-.092,base+.02,0],[-.055,base-.012,0],[0,base-.026,0],[.055,base-.012,0],[.092,base+.02,0]],gold,root,.0055);
    for(const side of[-1,1]){const tipG=this.mesh(new THREE.OctahedronGeometry(.007),star,root);tipG.position.set(side*.094,base+.024,0);tipG.scale.y=1.5;}
    const starGem=this.mesh(new THREE.OctahedronGeometry(.016),star,root);starGem.position.set(0,base-.022,.016);starGem.scale.set(.8,1.4,.6);
    const halo=this.mesh(new THREE.TorusGeometry(.05,.0016,5,48),edgeGold,root,2);halo.position.set(0,base+.06,0);halo.rotation.x=Math.PI/2;
    const radii = [.30, .40, .46, .52, .34, .43];
    for (let i = 0; i < 6; i++) {
      const ring = this.mesh(new THREE.TorusGeometry(radii[i], i < 2 ? .006 : .0035, 6, 96), i < 2 ? gold : light, this.float, i === 0 ? 0 : i === 1 ? 1 : 2);
      ring.position.set(0, 1.46, -.43 - i * .013); ring.rotation.set(i > 3 ? .42 : -.08, i > 3 ? (i % 2 ? -.65 : .65) : .12, i * .23);
      this.orbits.push({ mesh: ring, z: ring.rotation.z, speed: (i % 2 ? -1 : 1) * (.035 + i * .009) });
    }
    // A floating celestial instrument, with a jewel held inside an open gimbal.
    // It reads as an implement belonging to the sovereign, not armour.
    const staff=this.group(this.float,0),sx=.40,sy=1.20,sz=.02;
    this.line([[sx,.35,sz],[sx,.88,sz],[sx,sy-.12,sz]],gold,staff,.0043);
    for(let j=0;j<3;j++){
      const ring=this.mesh(new THREE.TorusGeometry(.102+j*.013,.0028,6,64),gold,staff);ring.position.set(sx,sy,sz);ring.rotation.set(j*.61,j*.72,j*.38);
      this.orbits.push({mesh:ring,z:ring.rotation.z,speed:j%2?-.06:.06});
    }
    const orb=this.mesh(new THREE.OctahedronGeometry(.040),light,staff);orb.position.set(sx,sy,sz);orb.scale.set(.6,1.4,.6);
    for(const side of[-1,1]){
      this.line([[sx,sy+.13,sz],[sx+side*.068,sy+.175,sz],[sx+side*.095,sy+.14,sz],[sx+side*.08,sy+.09,sz]],gold,staff,.002);
      this.line([[sx+side*.07,sy-.08,sz],[sx+side*.06,sy-.22,sz+.01],[sx+side*.02,sy-.31,sz+.02]],gold,staff,.0018);
      const drop=this.mesh(new THREE.OctahedronGeometry(.010),light,staff);drop.position.set(sx+side*.02,sy-.32,sz+.02);drop.scale.y=1.6;
    }
    for(let i=0;i<7;i++){
      const a=i/6*Math.PI,x=Math.cos(a)*.11,y=1.72+Math.sin(a)*.061;
      const jewel=this.mesh(new THREE.OctahedronGeometry(.007),gold,this.head);jewel.position.set(x,y,.008);jewel.scale.set(.55,1.45,.5);
      if(i%2===0)this.line([[x,y,.011],[x,1.68+Math.sin(a)*.05,.015]],gold,this.head,.0011);
    }

  }

  setPhase(value) {
    if (this.disposed) return;
    this.finishUnfold();
    this.phaseFx?.dispose(); this.phaseFx = null;
    const phase = Math.max(0, Math.min(2, Math.floor(Number.isFinite(value) ? value : 0)));
    if (phase > this.phase) this.burst = 1;
    if (phase === 0) this.burst = 0;
    this.phase = phase;
    this.applyAppearance(phase);
    this.update(0);
  }
  applyAppearance(phase) {
    this.visualPhase = phase;
    for (const layer of this.h.garments || []) {
      const range = layer.mesh.userData.costumePhaseRange;
      if (range) {
        layer.mesh.visible = phase >= range[0] && phase <= range[1];
        const release=layer.set?.uniforms?.uArmorRelease;
        if(release) release.value=0;
        else installSeam(layer.set, LIGHTS[this.kind]);
      }
    }
    for (const set of this.h.sets || []) if (set.uniforms?.uCostumePhase) set.uniforms.uCostumePhase.value = phase;
    for (const p of this.parts) p.node.visible = phase >= p.minPhase && phase <= p.maxPhase;
    this.hairGlow(phase);
  }
  transitionTo(value) {
    const previous = this.phase;
    this.setPhase(value);
    if (this.disposed || this.phase <= previous || !LIGHTS[this.kind]) return;
    const parts = [], seams = [], plates = [], affected = new Set();
    for (const p of this.parts) {
      const was = previous>=p.minPhase && previous<=p.maxPhase;
      if (was!==p.node.visible) affected.add(p.node);
    }
    for (const n of affected) {
      // A nested part inherits its parent's unfolding motion. Scale merged
      // meshes around their own centre, never around a remote bone origin.
      let a=n.parent; while(a && !affected.has(a)) a=a.parent;
      if (a) continue;
      const centre=V();
      if (n.geometry) {
        if (!n.geometry.boundingSphere) n.geometry.computeBoundingSphere();
        centre.copy(n.geometry.boundingSphere.center).multiply(n.scale).applyQuaternion(n.quaternion);
      } else if (n.position.lengthSq()<.0001) {
        n.updateWorldMatrix(true,true);
        const box = new THREE.Box3().setFromObject(n);
        if (!box.isEmpty()) n.parent.worldToLocal(box.getCenter(centre)).sub(n.position);
      }
      parts.push({n,centre,show:n.visible,size:n.scale.clone(),origin:n.position.clone(),
        delay:.07 + .24*Math.min(1,Math.max(0,(n.position.y+centre.y)/1.7))});
    }
    for (const {mesh,set} of this.h.garments||[]) {
      const range=mesh.userData.costumePhaseRange;
      if (!range) continue;
      const was=previous>=range[0] && previous<=range[1];
      if (was===mesh.visible) continue;
      if(set?.uniforms?.uArmorRelease) plates.push({mesh,release:set.uniforms.uArmorRelease});
      else if(set?.uniforms?.uSeam) seams.push({uniform:set.uniforms.uSeam.value,sign:mesh.visible?1:-1});
      else continue;
      mesh.visible=true;
    }
    this.unfold={previous,parts,seams,plates};
    this.phaseFx = new DuelPhaseFX(this.boss, this.kind, this.phase);
    this.unfoldStep(0);
  }
  unfoldStep(t) {
    const {previous,parts,seams,plates}=this.unfold;
    if(t>=.98){this.finishUnfold(); return;}
    const k=phaseEase((t-.03)/.84);
    // Plate motion and the final glint are driven by the scene clock in every render pass.
    for(const {mesh,release} of plates) { release.value=t; mesh.visible=t<.84; }
    for(const {uniform,sign} of seams) uniform.set(-.19+2.36*k,sign);
    for(const {n,show,origin,size,centre,delay} of parts) {
      const a=phaseEase((t-delay)/.63), weight=show?a:1-a;
      n.visible=weight>.003;
      n.scale.copy(size).multiplyScalar(Math.max(.001,weight));
      n.position.copy(origin).addScaledVector(centre,1-weight);
    }
    const value=previous+(this.phase-previous)*k;
    this.visualPhase=k<.5?previous:this.phase;
    this.hairGlow(value);
    for(const set of this.h.sets||[]) if(set.uniforms?.uCostumePhase) set.uniforms.uCostumePhase.value=value;
  }
  finishUnfold() {
    if(!this.unfold) return;
    for(const {n,origin,size} of this.unfold.parts) { n.scale.copy(size); n.position.copy(origin); }
    for(const {uniform} of this.unfold.seams) uniform.set(0,0);
    this.unfold=null;
    this.applyAppearance(this.phase);
  }
  // The standard on its yard is a damped pendulum in her chest's frame: it trails behind the way she moves or turns and
  // settles in a swing or two. It can swing well away from her back and only a little toward it.
  swingStep(s, dt) {
    const n = s.node; if (!n.visible || dt <= 0) { s.prev = null; return; }
    n.parent.updateWorldMatrix(true, false);
    _sp.setFromMatrixPosition(_sm.multiplyMatrices(n.parent.matrixWorld, _sl.makeTranslation(n.position.x, n.position.y, n.position.z)));
    if (!s.prev) { s.prev = _sp.clone(); return; }
    _sv.subVectors(_sp, s.prev).divideScalar(Math.max(dt, 1 / 240)); s.prev.copy(_sp);
    if (_sv.lengthSq() > 144) _sv.setLength(12);                                  // (a cut or a teleport is not a gust)
    _sv.applyQuaternion(_sq.setFromRotationMatrix(_sm.extractRotation(n.parent.matrixWorld)).invert());
    const want = [Math.max(s.lim[0], Math.min(s.lim[1], s.rest[0] + _sv.z * s.gain[0])), Math.max((s.zero ? 0 : s.rest[1]) - s.lim[2], Math.min((s.zero ? 0 : s.rest[1]) + s.lim[2], s.rest[1] - _sv.x * s.gain[1]))];
    for (let k = Math.ceil(dt * 90), h = dt / k, i = 0; i < k; i++) for (let j = 0; j < 2; j++) {
      s.v[j] += ((want[j] - s.a[j]) * 58 - s.v[j] * 6.5) * h; s.a[j] += s.v[j] * h;
    }
    n.rotation.x = s.a[0]; n.rotation.z = s.a[1];
  }
  update(dt) {
    if (this.disposed) return;
    const delta = Math.max(0, Math.min(.1, Number.isFinite(dt) ? dt : 0));
    if (this.phaseFx && !this.phaseFx.update(delta)) this.phaseFx = null;
    this.time += delta; this.burst = Math.max(0, this.burst - delta * 1.55);
    this.angel?.(delta);
    if(this.ruby){
      const u=this.ruby.uniforms;
      u.time.value=this.time;u.form.value=this.phase;
      u.wave.value=this.unfold?1-this.burst:0;
    }
    for (const m of this.energy.values()) { m.uniforms.uTime.value = this.time; m.uniforms.uPhase.value = this.phase + this.burst * .8; }
    for (const o of this.orbits) o.mesh.rotation.z = o.z + this.time * o.speed;
    for (const sp of this.spins) sp.node.rotation[sp.axis] = sp.base + this.time * sp.speed;
    for (const f of this.flick) f.node.visible = Math.sin(this.time * f.rate + f.seed) + .6 * Math.sin(this.time * f.rate * 2.7 + f.seed * 3.1) > .25;
    // an aura rises off her in the later forms (and pours off her at a change)
    const G = this.boss.G, rate = (this.visualPhase === 1 ? 5 : this.visualPhase === 2 ? 12 : 0) + this.burst * 40;
    if (!this.boss.aura && this.kind && delta > 0 && rate > 0 && G?.vfx && this.boss.alive && this.h.group.visible && !this.boss.dragonActive && Math.random() < delta * rate) {
      const L = LIGHTS[this.kind], pp = this.boss.pos;
      G.vfx.motes(V(pp.x, pp.y + .4 + Math.random() * 1.2, pp.z), .5 + this.burst * .5, 1, [L[0] * 2.2, L[1] * 2.2, L[2] * 2.2]);
    }
    for (const b of this.bits) { b.group.position.copy(b.position); b.group.position.y += Math.sin(this.time * 1.25 + b.seed) * .025; b.group.rotation.y = Math.sin(this.time * .8 + b.seed) * .12; }
    for (const sw of this.swings) this.swingStep(sw, delta);
    for (const w of this.waves) {
      if (!w.mesh.parent.visible) continue;
      const p = w.mesh.geometry.attributes.position, uv = w.mesh.geometry.attributes.uv;
      for (let i = 0; i < p.count; i++) { const t = uv.getY(i); p.setZ(i, w.base[i * 3 + 2] + Math.sin(this.time * 2.0 - t * 6 + w.seed) * w.amount * t * t); }
      p.needsUpdate = true; w.mesh.geometry.computeVertexNormals();
    }
    if (this.unfold) this.unfoldStep(this.phaseFx?.age ?? 1);
    if (this.pulse) {
      this.pulse.visible = !this.phaseFx && this.burst > .001;
      this.pulse.scale.setScalar(.7 + (1 - this.burst) * 1.8);
      this.pulse.material.uniforms.uOpacity.value = this.burst * .28;
    }
    if (this.weapon) {
      this.h.sword.blade.visible = false;
      this.weapon.visible = (this.h.bladeOn ?? 1) > .01;
    }
    for (const set of this.h.sets || []) if (set.uniforms?.uFormGlow) set.uniforms.uFormGlow.value = 1 + this.phase * .32 + this.burst * .42;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.grip?.dispose();
    this.finishUnfold();
    this.phaseFx?.dispose(); this.phaseFx = null;
    for (const root of this.ownedRoots) root.parent?.remove(root);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    if (this.weapon) this.h.sword.blade.visible = this.oldBladeVisible;
  }
}

function phaseEase(x) { x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x); }

// Identical world-height cut in the colour, outline and projected shadow
// passes. The incoming and outgoing layers overlap slightly at the lit seam.
function installSeam(set, color) {
  if(!set?.uniforms || set.uniforms.uSeam || !color) return;
  set.uniforms.uSeam={value:new THREE.Vector2()};
  set.uniforms.uSeamColor={value:V(...color)};
  for(const mat of [set.main,set.outline,set.shadow]) {
    if(!mat?.fragmentShader?.includes('varying float vH;')) continue;
    mat.fragmentShader=mat.fragmentShader.replace('void main(){',`
uniform vec2 uSeam;
uniform vec3 uSeamColor;
void main(){
  float seamDistance = (vH-uSeam.x)*uSeam.y;
  if (seamDistance > 0.018) discard;
`);
    if(mat===set.main) mat.fragmentShader=mat.fragmentShader.replace('col = dissolveEdge(col);',`
  col = dissolveEdge(col);
  float front=abs(seamDistance);
  col += abs(uSeam.y)*((uSeamColor*1.68+.32)*(1.-smoothstep(.0,.018,front))
        +uSeamColor*.48*exp(-front*22.));
`);
    mat.needsUpdate=true;
  }
}
