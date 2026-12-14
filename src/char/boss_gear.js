// Weapons and props of Mikage's two retainers (Hibana's photon pistols and cat-ear headset, Hozuki's kanabo and horns,
// photon mines, paper-lantern bombs). Every prop is modelled from primitives that are merged into ONE mesh and drawn with
// the cel shader, so a prop costs one material set (main + outline + shadow) however many parts and colours it has.
import { makeToonSet, applyToonSet } from './toon.js';
import { GRIP } from './hands.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const f4 = (x) => (+x).toFixed(4);
const v3 = (c) => `vec3(${c.map(f4).join(',')})`;
const HP = Math.PI / 2;

// ---------------------------------------------------------------- merged, multi-colour toon meshes
// A Kit collects transformed primitives. Per vertex it keeps: the true (smoothed) normal for the outline hull, a shading
// normal (aSN: flat on hard-edged parts, so facets stay crisp while the outline stays closed), and aData = (material slot,
// free value, outline scale, 0).
export class Kit {
  constructor() { this.P = []; this.N = []; this.S = []; this.D = []; this.I = []; this.n = 0; }
  // o: { at:[x,y,z], rot:[x,y,z,order?] (rad), scale:number|[x,y,z], facet:bool (flat faces), hard:bool (keep the primitive's own
  //      hard edges for shading), ow: outline scale, v: free per-part value (the geometry may also carry a per-vertex 'kv') }
  add(geo, id, o = {}) {
    let g = geo;
    if (o.facet) { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); }
    const sc = o.scale === undefined ? [1, 1, 1] : typeof o.scale === 'number' ? [o.scale, o.scale, o.scale] : o.scale;
    const r = o.rot || [0, 0, 0], at = o.at || [0, 0, 0];
    _e.set(r[0], r[1], r[2], r[3] || 'XYZ'); _q.setFromEuler(_e);
    _m.compose(_p.set(at[0], at[1], at[2]), _q, _s.set(sc[0], sc[1], sc[2]));
    g.applyMatrix4(_m);
    const pos = g.attributes.position.array, nor = g.attributes.normal.array, nv = pos.length / 3;
    const kv = g.attributes.kv ? g.attributes.kv.array : null;
    let on = nor;
    if (o.facet || o.hard) {
      // outline normals: the average of the distinct face normals that meet at a point
      on = new Float32Array(nv * 3);
      const map = new Map(), keys = new Array(nv);
      for (let i = 0; i < nv; i++) {
        const k = Math.round(pos[i * 3] * 2e4) + ',' + Math.round(pos[i * 3 + 1] * 2e4) + ',' + Math.round(pos[i * 3 + 2] * 2e4);
        keys[i] = k;
        let a = map.get(k); if (!a) map.set(k, a = { n: [], s: [0, 0, 0] });
        const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
        let dup = false; for (const q of a.n) if (q[0] * nx + q[1] * ny + q[2] * nz > 0.999) { dup = true; break; }
        if (!dup) { a.n.push([nx, ny, nz]); a.s[0] += nx; a.s[1] += ny; a.s[2] += nz; }
      }
      for (let i = 0; i < nv; i++) { const s = map.get(keys[i]).s, l = Math.hypot(s[0], s[1], s[2]) || 1; on[i * 3] = s[0] / l; on[i * 3 + 1] = s[1] / l; on[i * 3 + 2] = s[2] / l; }
    }
    const ow = o.ow !== undefined ? o.ow : 1, v = o.v || 0;
    for (let i = 0; i < nv; i++) {
      this.P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      this.N.push(on[i * 3], on[i * 3 + 1], on[i * 3 + 2]);
      this.S.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      this.D.push(id, kv ? kv[i] : v, ow, 0);
    }
    if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) this.I.push(ix[i] + this.n); }
    else for (let i = 0; i < nv; i++) this.I.push(this.n + i);
    this.n += nv;
    return this;
  }
  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    geo.setAttribute('aSN', new THREE.Float32BufferAttribute(this.S, 3));
    geo.setAttribute('aData', new THREE.Float32BufferAttribute(this.D, 4));
    geo.setIndex(this.I);
    return geo;
  }
}

// mats: [{ c:[r,g,b], spec, gloss, metal, emis:[r,g,b], pulse:bool, heat:number }] indexed by the material slot.
// `extra` is GLSL that may refine `s` (it sees p = position in the prop's own space, id, vv = free value, pul, uHeat).
export function kitSurf(mats, extra = '', decl = '') {
  let body = '';
  mats.forEach((m, i) => {
    body += `  ${i ? 'else ' : ''}if (id < ${i}.5) { s.base = ${v3(m.c)}; s.spec = ${f4(m.spec || 0)}; s.gloss = ${f4(m.gloss || 40)}; gMetal = ${f4(m.metal || 0)};`;
    if (m.emis) body += ` s.emis = ${v3(m.emis)} * ${m.pulse ? 'pul' : '1.0'}${m.heat ? ` * (1.0 + uHeat * ${f4(m.heat)})` : ''};`;
    body += ' }\n';
  });
  return /* glsl */`
uniform float uHeat;
${decl}
Surf surface(vec3 p, vec3 N){
  Surf s; s.base = vec3(1.0); s.skin = 0.0; s.spec = 0.0; s.gloss = 40.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float id = vData.x, vv = vData.y;
  float pul = 0.82 + 0.18 * sin(uTime * 6.0 + p.y * 24.0);
${body}${extra}
  return s;
}`;
}

// one mesh from a kit. Returns { mesh, set, geo }
export function kitMesh(kit, mats, o = {}) {
  const geo = o.geo || kit.build();
  const set = makeToonSet(kitSurf(mats, o.glsl || '', o.decl || ''), { aData: true, sNormal: true, outline: o.outline, shadow: o.shadow, uniforms: Object.assign({ uHeat: { value: 0 } }, o.uniforms || {}) });
  set.uniforms.uOutlineW.value = o.outlineW || 0.0012;
  // each instance needs its own index groups, so shared geometry is wrapped
  const g = new THREE.BufferGeometry();
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(geo.index);
  const mesh = new THREE.Mesh(g, applyToonSet(g, set));
  mesh.frustumCulled = false;
  return { mesh, set, geo };
}
export function disposeSet(set) { set.main.dispose(); if (set.outline) set.outline.dispose(); if (set.shadow) set.shadow.dispose(); }

const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cyl = (rt, rb, h, seg = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
const Tor = (r, t, rs = 6, ts = 16) => new THREE.TorusGeometry(r, t, rs, ts);
const Sph = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);

// ---------------------------------------------------------------- Hibana: twin photon pistols
// Authored in hand space (origin = wrist, +X = along the forearm = the barrel, +Y = back of the hand, +Z = thumb side = the
// top of the gun). The grip passes through the fist exactly where the katana hilt would.
export const PISTOL_MUZZLE = [GRIP[0] + 0.212, GRIP[1], 0.087];
const PISTOL_MATS = [
  { c: [0.085, 0.09, 0.125], spec: 0.5, gloss: 60 },                       // 0 black polymer
  { c: [.095, .143, .217], spec: 0.55, gloss: 70 },                           // 1 ink shell
  { c: [0.35, 0.95, 1.0], emis: [0.5, 2.0, 2.5], pulse: true, heat: 1.6 }, // 2 photon glow
  { c: [.953, .695, .315], spec: 0.9, gloss: 60, metal: 1 },                // 3 steel
  { c: [0.96, 0.97, 1.0], spec: 0.4, gloss: 50 },                          // 4 white
];
let pistolGeo = null;
function pistolGeometry() {
  if (pistolGeo) return pistolGeo;
  const k = new Kit(), gx = GRIP[0], gy = GRIP[1];
  // grip: an oval post through the fist, raked back; magazine plate under the fist
  k.add(Cyl(0.0136, 0.0150, 0.1, 12), 0, { at: [gx - 0.003, gy, -0.008], rot: [HP, 0.12, 0, 'YXZ'], scale: [1, 1, 0.8] });
  k.add(Box(0.042, 0.027, 0.012), 1, { at: [gx - 0.011, gy, -0.063], rot: [0, 0.12, 0], hard: true });
  k.add(Box(0.03, 0.0285, 0.0036), 2, { at: [gx - 0.011, gy, -0.0585], rot: [0, 0.12, 0], hard: true, ow: 0 });
  // frame and slide sit on top of the fist
  k.add(Box(0.196, 0.0265, 0.019), 0, { at: [gx + 0.033, gy, 0.0655], hard: true });
  k.add(Box(0.18, 0.031, 0.028), 1, { at: [gx + 0.027, gy, 0.089], hard: true });
  k.add(Box(0.03, 0.031, 0.02), 1, { at: [gx - 0.07, gy, 0.0835], rot: [0, 0.5, 0], hard: true });       // sloped tail of the slide
  k.add(Box(0.012, 0.021, 0.007), 0, { at: [gx - 0.052, gy, 0.1055], hard: true });                      // rear sight
  k.add(Box(0.012, 0.006, 0.008), 0, { at: [gx + 0.104, gy, 0.1055], hard: true });                      // front sight
  k.add(Box(0.118, 0.0326, 0.0032), 2, { at: [gx + 0.03, gy, 0.0795], hard: true, ow: 0 });              // light line along both sides
  for (let i = 0; i < 3; i++) k.add(Box(0.007, 0.0322, 0.013), 0, { at: [gx - 0.03 + i * 0.016, gy, 0.0925], rot: [0, -0.3, 0], hard: true, ow: 0 });   // cocking serrations
  // octagonal barrel, emitter
  k.add(Cyl(0.0132, 0.0142, 0.078, 8), 3, { at: [gx + 0.154, gy, 0.087], rot: [0, 0, -HP], facet: true });
  k.add(Tor(0.0136, 0.0042, 6, 14), 2, { at: [gx + 0.196, gy, 0.087], rot: [0, HP, 0] });
  k.add(Cyl(0.0085, 0.0085, 0.02, 10), 2, { at: [gx + 0.2, gy, 0.087], rot: [0, 0, -HP], ow: 0 });
  for (const m of [1, -1]) k.add(Box(0.03, 0.004, 0.012), 1, { at: [gx + 0.182, gy + m * 0.0155, 0.087], hard: true });   // emitter prongs
  // under-barrel energy cell (it also lobs her photon mines)
  k.add(Box(0.088, 0.023, 0.025), 0, { at: [gx + 0.098, gy, 0.0435], hard: true });
  k.add(Box(0.052, 0.0246, 0.009), 2, { at: [gx + 0.096, gy, 0.045], hard: true, ow: 0 });
  k.add(Cyl(0.0095, 0.0095, 0.012, 8), 3, { at: [gx + 0.146, gy, 0.0435], rot: [0, 0, -HP], facet: true });
  // arcade-token charm on the magazine
  k.add(Tor(0.008, 0.0018, 5, 10), 4, { at: [gx - 0.03, gy, -0.076], rot: [HP, 0, 0], ow: 0.5 });
  k.add(Cyl(0.0125, 0.0125, 0.0035, 5), 1, { at: [gx - 0.033, gy, -0.094], rot: [0, 0.3, 0], facet: true, ow: 0.6 });
  pistolGeo = k.build();
  return pistolGeo;
}
// side: 'R' | 'L'. The mesh is parented to the hand bone. spin (rad) twirls it about the trigger finger.
export function buildPistol(rig, side) {
  const km = kitMesh(null, PISTOL_MATS, { geo: pistolGeometry(), outlineW: 0.001 });
  const m = side === 'L' ? 1 : -1, S2 = Math.SQRT1_2;
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(m * S2, -S2, 0), new THREE.Vector3(m * S2, S2, 0), new THREE.Vector3(0, 0, 1));
  const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(basis);
  // spin pivot: an axis across the gun (hand-space Y) through the trigger guard
  const pivot = new THREE.Group(); pivot.position.set(GRIP[0] + 0.03, GRIP[1], 0.05);
  km.mesh.position.set(-(GRIP[0] + 0.03), -GRIP[1], -0.05);
  pivot.add(km.mesh); holder.add(pivot);
  rig.b('hand' + side).add(holder);
  const muzzleLocal = new THREE.Vector3(PISTOL_MUZZLE[0], PISTOL_MUZZLE[1], PISTOL_MUZZLE[2]);
  return {
    mesh: km.mesh, set: km.set, holder, pivot, side,
    setSpin(a) { pivot.rotation.y = a; },
    muzzle(out) { return out.copy(muzzleLocal).applyMatrix4(km.mesh.matrixWorld); },
    dir(out) { return out.set(1, 0, 0).transformDirection(km.mesh.matrixWorld); },
  };
}

// ---------------------------------------------------------------- Hibana: cat-ear headset
// Authored in head bind space (add the mesh to the heroine's head-local group).
const HEADSET_MATS = [
  { c: [0.085, 0.09, 0.125], spec: 0.5, gloss: 60 },
  { c: [1.0, 0.8, 0.1], spec: 0.55, gloss: 70 },
  { c: [0.35, 0.95, 1.0], emis: [0.45, 1.8, 2.2], pulse: true },
  { c: [0.96, 0.97, 1.0], spec: 0.4, gloss: 50 },
];
export function buildHeadset() {
  const k = new Kit();
  const cy = 1.624, cz = -0.02, rx = 0.109, ry = 0.142;
  const arc = (t) => new THREE.Vector3(Math.cos(t) * rx, cy + 0.012 + Math.sin(t) * ry, cz - 0.012 * Math.sin(t));
  const band = (a0, a1, r, n) => { const pts = []; for (let i = 0; i <= n; i++) pts.push(arc(a0 + (a1 - a0) * i / n)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, r, 6, false); };
  k.add(band(0.16, Math.PI - 0.16, 0.0068, 14), 1, {});
  k.add(band(1.05, Math.PI - 1.05, 0.0092, 6), 0, {});
  for (const m of [1, -1]) {
    const x = m * 0.1035;
    k.add(Cyl(0.034, 0.039, 0.026, 16), 0, { at: [x, cy, cz], rot: [0, 0, -m * HP] });
    k.add(Cyl(0.027, 0.033, 0.009, 16), 1, { at: [x + m * 0.017, cy, cz], rot: [0, 0, -m * HP] });
    k.add(Tor(0.021, 0.0034, 6, 18), 2, { at: [x + m * 0.0215, cy, cz], rot: [0, HP, 0], ow: 0 });
    k.add(Cyl(0.009, 0.009, 0.004, 6), 3, { at: [x + m * 0.0225, cy, cz], rot: [0, 0, -m * HP], facet: true, ow: 0 });
    // yoke between cup and band
    k.add(Box(0.008, 0.04, 0.014), 0, { at: [m * 0.108, cy + 0.03, cz - 0.002], rot: [0, 0, m * 0.1], hard: true });
    // cat ear on the band: yellow shell, glowing inner face
    const t = m > 0 ? 0.98 : Math.PI - 0.98, c = arc(t), nx = Math.cos(t) * ry, ny = Math.sin(t) * rx, nl = Math.hypot(nx, ny), tilt = Math.atan2(-nx / nl, ny / nl);
    k.add(new THREE.ConeGeometry(0.03, 0.06, 4, 1), 1, { at: [c.x + nx / nl * 0.03, c.y + ny / nl * 0.03, c.z], rot: [0, 0, tilt], scale: [1, 1, 0.42], facet: true });
    k.add(new THREE.ConeGeometry(0.018, 0.036, 4, 1), 2, { at: [c.x + nx / nl * 0.024, c.y + ny / nl * 0.024, c.z + 0.0075], rot: [0, 0, tilt], scale: [1, 1, 0.3], facet: true, ow: 0 });
  }
  // boom mic on her right
  k.add(Cyl(0.0022, 0.0026, 0.085, 6), 0, { at: [-0.098, cy - 0.036, cz + 0.045], rot: [1.05, 0, 0.12], ow: 0.6 });
  k.add(Sph(0.006, 8, 6), 2, { at: [-0.093, cy - 0.057, cz + 0.082], ow: 0 });
  return kitMesh(k, HEADSET_MATS, { outlineW: 0.001 });
}

// ---------------------------------------------------------------- Hozuki: kanabo (spiked iron club)
// Authored like the katana: +Y is the shaft, the origin is where the right hand holds it.
export const KANABO = { grip2: -0.25, headBase: 0.3, headTip: 1.2, tip: 1.3 };
const KANABO_MATS = [
  { c: [0.6, 0.07, 0.09], spec: 0.15, gloss: 30 },                                        // 0 handle wrap (pattern below)
  { c: [0.12, 0.105, 0.125], spec: 0.75, gloss: 50, metal: 0.85 },                        // 1 black iron
  { c: [0.96, 0.76, 0.38], spec: 0.9, gloss: 50, metal: 1, emis: [0.1, 0.06, 0.01] },     // 2 gold
  { c: [1.0, 0.42, 0.16], emis: [2.2, 0.55, 0.16], pulse: true, heat: 1.4 },              // 3 ember bands
];
const KANABO_GLSL = /* glsl */`
  if (id < 0.5) {
    // diamond-wrapped cord over ray skin
    float a = atan(p.x, p.z);
    float d1 = abs(fract(p.y * 21.0 + a * 0.95493) - 0.5), d2 = abs(fract(p.y * 21.0 - a * 0.95493) - 0.5);
    float cord = max(smoothstep(0.3, 0.2, d1), smoothstep(0.3, 0.2, d2));
    s.base = mix(vec3(0.07, 0.06, 0.08), s.base, cord);
  } else if (id < 1.5) {
    // forged iron: darker in the hollows between the studs, a hot edge when she is enraged
    s.base *= 0.85 + 0.3 * vnoise(p.xy * 60.0 + p.z * 37.0);
    s.emis += vec3(1.6, 0.3, 0.08) * uHeat * 0.22 * smoothstep(0.3, 1.2, p.y);
  }
`;
export function buildKanabo() {
  const k = new Kit();
  const y0 = 0.26, y1 = 1.2, r0 = 0.04, r1 = 0.085, rad = (y) => r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  // handle, pommel with a ring
  k.add(Cyl(0.0148, 0.0156, 0.64, 14), 0, { at: [0, -0.1, 0] });
  k.add(Cyl(0.021, 0.026, 0.04, 8), 2, { at: [0, -0.435, 0], facet: true });
  k.add(Tor(0.024, 0.0055, 6, 16), 2, { at: [0, -0.478, 0] });
  // collar where the head begins
  k.add(Cyl(0.03, 0.0185, 0.03, 8), 2, { at: [0, 0.205, 0], facet: true });
  k.add(Cyl(0.047, 0.03, 0.045, 8), 2, { at: [0, 0.2425, 0], facet: true });
  // head: a tapering octagonal bar
  k.add(Cyl(r1, r0, y1 - y0, 8), 1, { at: [0, (y0 + y1) / 2, 0], facet: true });
  // studs: a pyramid on every face, row after row
  for (let row = 0; row < 8; row++) {
    const y = 0.365 + row * 0.108, ap = rad(y) * Math.cos(Math.PI / 8), sz = 0.019 + row * 0.0012;
    for (let f = 0; f < 8; f++) {
      const phi = (f + 0.5) * Math.PI / 4;
      k.add(new THREE.ConeGeometry(sz, sz * 2.1, 4, 1, true), 2, { at: [Math.sin(phi) * (ap + sz * 0.85), y, Math.cos(phi) * (ap + sz * 0.85)], rot: [HP, phi, 0, 'YXZ'], facet: true, ow: 0.7 });
    }
  }
  // ember bands
  for (const y of [0.305, 0.743, 1.175]) k.add(Cyl(rad(y + 0.011) + 0.0035, rad(y - 0.011) + 0.0035, 0.022, 8, true), 3, { at: [0, y, 0], facet: true, ow: 0 });
  // crown
  k.add(Cyl(0.074, 0.093, 0.05, 8), 2, { at: [0, y1 + 0.025, 0], facet: true });
  k.add(new THREE.ConeGeometry(0.04, 0.075, 8, 1), 2, { at: [0, y1 + 0.087, 0], facet: true });
  const km = kitMesh(k, KANABO_MATS, { glsl: KANABO_GLSL, outlineW: 0.0013 });
  return Object.assign(km, {
    base: new THREE.Vector3(0, KANABO.headBase, 0), tip: new THREE.Vector3(0, KANABO.tip, 0), mid: new THREE.Vector3(0, 0.85, 0),
    setHeat(v) { km.set.uniforms.uHeat.value = v; },
  });
}

// ---------------------------------------------------------------- Hozuki: oni horns
// Authored in head bind space. Two curved horns rising through the fringe, lacquer red to a glowing gold tip.
const HORN_MATS = [{ c: [0.62, 0.08, 0.1], spec: 0.7, gloss: 60 }, { c: [0.96, 0.76, 0.38], spec: 0.9, gloss: 50, metal: 1 }];
const HORN_GLSL = /* glsl */`
  if (id < 0.5) {
    float ridge = 0.5 + 0.5 * sin(vv * 46.0);
    vec3 c = mix(vec3(0.5, 0.05, 0.08), vec3(0.95, 0.16, 0.1), smoothstep(0.05, 0.6, vv));
    c *= 0.86 + 0.14 * ridge;
    float tip = smoothstep(0.72, 0.95, vv);
    s.base = mix(c, vec3(1.0, 0.82, 0.45), tip);
    s.emis = vec3(1.5, 0.5, 0.12) * tip * (0.5 + uHeat * 1.2) + vec3(1.2, 0.2, 0.05) * uHeat * 0.3 * ridge;
    s.spec = 0.7;
  }
`;
function hornGeo(m) {
  const N = 16, R = 10, pos = [], nor = [], kv = [], idx = [];
  const B = [m * 0.047, 1.69, 0.05], C1 = [m * 0.058, 0.08, 0.066], C2 = [m * 0.072, 0.178, 0.036];
  const P = (t) => { const u = 1 - t; return new THREE.Vector3(B[0] + 2 * u * t * C1[0] + t * t * C2[0], B[1] + 2 * u * t * C1[1] + t * t * C2[1], B[2] + 2 * u * t * C1[2] + t * t * C2[2]); };
  const ref = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i <= N; i++) {
    const t = i / N, c = P(t), T = P(Math.min(1, t + 0.01)).sub(P(Math.max(0, t - 0.01))).normalize();
    const n1 = new THREE.Vector3().crossVectors(T, ref).normalize(), n2 = new THREE.Vector3().crossVectors(T, n1);
    const r = 0.0235 * Math.pow(1 - t, 0.8) + 0.0012;
    for (let j = 0; j < R; j++) {
      const a = j / R * Math.PI * 2, cx = Math.cos(a), sx = Math.sin(a);
      const nx = n1.x * cx + n2.x * sx, ny = n1.y * cx + n2.y * sx, nz = n1.z * cx + n2.z * sx;
      pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r); nor.push(nx, ny, nz); kv.push(t);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R, c = a + R, d = b + R; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('kv', new THREE.Float32BufferAttribute(kv, 1)); g.setIndex(idx);
  return g;
}
export function buildHorns() {
  const k = new Kit();
  for (const m of [1, -1]) {
    k.add(hornGeo(m), 0, {});
    k.add(Tor(0.0235, 0.005, 6, 14), 1, { at: [m * 0.0596, 1.709, 0.0643], rot: [-(HP - 0.65), m * 0.42, 0], ow: 0.6 });   // gold ferrule at the root
  }
  const km = kitMesh(k, HORN_MATS, { glsl: HORN_GLSL, outlineW: 0.001 });
  return Object.assign(km, { setHeat(v) { km.set.uniforms.uHeat.value = v; } });
}

// ---------------------------------------------------------------- Hibana: photon mine
const MINE_MATS = [
  { c: [1.0, 0.8, 0.1], spec: 0.6, gloss: 70 },
  { c: [0.085, 0.09, 0.125], spec: 0.5, gloss: 60 },
  { c: [0.35, 0.95, 1.0], emis: [0.5, 2.0, 2.5], pulse: true },
];
const MINE_GLSL = /* glsl */`
  if (id > 1.5) { vec3 hot = vec3(3.0, 0.5, 0.35); s.emis = mix(s.emis, hot, uHeat); s.base = mix(s.base, vec3(1.0, 0.3, 0.25), uHeat); }
`;
let mineGeo = null;
export function buildMine() {
  if (!mineGeo) {
    const k = new Kit();
    k.add(new THREE.IcosahedronGeometry(0.105, 0), 0, { facet: true });
    k.add(Tor(0.103, 0.016, 6, 16), 1, { rot: [HP, 0, 0] });
    for (const m of [1, -1]) { k.add(Cyl(0.03, 0.045, 0.03, 8), 1, { at: [0, m * 0.1, 0], rot: [m > 0 ? 0 : Math.PI, 0, 0], facet: true }); k.add(Sph(0.03, 8, 6), 2, { at: [0, m * 0.118, 0], ow: 0 }); }
    for (let i = 0; i < 4; i++) { const a = i * HP + 0.4; k.add(Sph(0.02, 6, 5), 2, { at: [Math.sin(a) * 0.112, 0, Math.cos(a) * 0.112], ow: 0 }); }
    mineGeo = k.build();
  }
  const km = kitMesh(null, MINE_MATS, { geo: mineGeo, glsl: MINE_GLSL, outlineW: 0.0013 });
  return Object.assign(km, { setHeat(v) { km.set.uniforms.uHeat.value = v; } });
}

// ---------------------------------------------------------------- Hozuki: paper-lantern bomb
const LANTERN_MATS = [
  { c: [1.0, 0.36, 0.16], emis: [0.95, 0.3, 0.1] },      // 0 paper (lit from inside; pattern below)
  { c: [0.1, 0.085, 0.1], spec: 0.5, gloss: 50 },        // 1 lacquered hoops
  { c: [0.96, 0.76, 0.38], spec: 0.9, gloss: 50, metal: 1 },   // 2 gold
];
const LANTERN_GLSL = /* glsl */`
  if (id < 0.5 && vv > 0.5) { s.base = vec3(0.8, 0.1, 0.1); s.emis = vec3(0.25, 0.03, 0.02); }
  else if (id < 0.5) {
    float rib = smoothstep(0.34, 0.5, abs(fract(p.y * 21.0) - 0.5));
    float fl = 0.86 + 0.14 * sin(uTime * 11.0 + uSeed * 6.0) * sin(uTime * 7.3 + uSeed);
    float core = 1.0 - smoothstep(0.0, 0.3, abs(p.y + 0.03));
    vec3 paper = mix(vec3(1.0, 0.3, 0.12), vec3(1.0, 0.62, 0.25), core);
    // the imperial crescent, brushed on the front and the back
    vec2 q = vec2(p.x, p.y - 0.005);
    float cres = (1.0 - smoothstep(0.086, 0.094, length(q))) * smoothstep(0.066, 0.074, length(q - vec2(0.034, 0.016)));
    paper = mix(paper, vec3(0.16, 0.02, 0.05), cres * step(0.06, abs(p.z)));
    paper *= 1.0 - rib * 0.3;
    s.base = paper;
    s.emis = paper * (0.75 + 0.5 * core) * fl * (1.0 + uHeat * 2.4) + vec3(2.5, 1.6, 0.6) * uHeat * uHeat;
    s.rim = 0.3;
  }
`;
let lanternGeo = null;
export function buildLantern() {
  if (!lanternGeo) {
    const k = new Kit();
    const pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, y = -0.24 + t * 0.48, u = (y / 0.24); pts.push(new THREE.Vector2(0.085 + 0.135 * Math.pow(Math.max(0, 1 - u * u), 0.62), y)); }
    k.add(new THREE.LatheGeometry(pts, 20), 0, {});
    for (const m of [1, -1]) {
      k.add(Cyl(0.088, 0.088, 0.035, 14), 1, { at: [0, m * 0.255, 0] });
      k.add(Tor(0.088, 0.006, 5, 16), 2, { at: [0, m * 0.238, 0], rot: [HP, 0, 0], ow: 0.5 });
    }
    k.add(Tor(0.04, 0.005, 5, 12), 1, { at: [0, 0.305, 0], ow: 0.6 });          // carrying loop
    k.add(Cyl(0.004, 0.004, 0.1, 5), 2, { at: [0, -0.32, 0], ow: 0.5 });         // tassel cord
    k.add(new THREE.ConeGeometry(0.022, 0.09, 6, 1), 0, { at: [0, -0.4, 0], rot: [Math.PI, 0, 0], v: 1 });
    lanternGeo = k.build();
  }
  const km = kitMesh(null, LANTERN_MATS, { geo: lanternGeo, glsl: LANTERN_GLSL, decl: 'uniform float uSeed;', outlineW: 0.0014, uniforms: { uSeed: { value: Math.random() * 10 } } });
  return Object.assign(km, { setHeat(v) { km.set.uniforms.uHeat.value = v; } });
}

// ================================================================ round 2: boss regalia
// children of the returned group are authored in model bind space and follow `bone`
// (authored joints: baseBind on the shared rig; Mikage's own rig — mikage_original — keeps only bind, which is the same thing there)
export function bindGroup(rig, bone) { const g = new THREE.Group(), b = (rig.baseBind || rig.bind)[rig.index[bone]]; g.position.set(-b.x, -b.y, -b.z); rig.b(bone).add(g); return g; }
// one more mesh of a kit mesh (same geometry buffers, same material set)
export function kitClone(km) {
  const g = new THREE.BufferGeometry();
  for (const k in km.geo.attributes) g.setAttribute(k, km.geo.attributes[k]);
  g.setIndex(km.geo.index);
  const mesh = new THREE.Mesh(g, applyToonSet(g, km.set)); mesh.frustumCulled = false;
  return mesh;
}
const Cone = (r, h, seg = 4) => new THREE.ConeGeometry(r, h, seg, 1);
// a closed lathe shell (outer wall up, inner wall down) open over `gap` radians at the front (+Z)
function shell(pro, th, seg = 22, gap = 0) {
  const pts = pro.map((p) => new THREE.Vector2(p[0], p[1]));
  for (let i = pro.length - 1; i >= 0; i--) pts.push(new THREE.Vector2(Math.max(0.001, pro[i][0] - th), pro[i][1]));
  pts.push(pts[0].clone());
  return new THREE.LatheGeometry(pts, seg, gap / 2, Math.PI * 2 - gap);
}
// a flat crescent (horns up), extruded: outer radius R, the bite is a circle of radius r whose centre sits `up` above
function crescentGeo(R, r, up, depth) {
  const sh = new THREE.Shape(), N = 40, pts = [];
  // intersection of the two circles
  const d = up, a = (d * d + R * R - r * r) / (2 * d), hh = Math.sqrt(Math.max(1e-6, R * R - a * a));
  const a0 = Math.atan2(a, hh), a1 = Math.atan2(a, -hh);                 // on the outer circle (angles from +X)
  const b0 = Math.atan2(a - d, hh), b1 = Math.atan2(a - d, -hh);         // on the bite circle
  for (let i = 0; i <= N; i++) { const t = a0 - (a0 - (a1 - Math.PI * 2)) * i / N; pts.push([Math.cos(t) * R, Math.sin(t) * R]); }   // the long way round, underneath
  for (let i = 1; i < N; i++) { const t = (b1 - Math.PI * 2) + ((b0) - (b1 - Math.PI * 2)) * i / N; pts.push([Math.cos(t) * r, d + Math.sin(t) * r]); }
  sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// ---------------------------------------------------------------- Hibana: gun-bits (floating photon pods; +Z is the muzzle)
let bitGeo = null;
export function buildGunBit(shared) {
  if (!bitGeo) {
    const k = new Kit();
    k.add(Cyl(0.05, 0.07, 0.3, 6), 1, { rot: [HP, 0, 0], facet: true });                             // shell
    k.add(Cyl(0.072, 0.072, 0.05, 6), 0, { at: [0, 0, -0.06], rot: [HP, 0, 0], facet: true });
    k.add(Cone(0.05, 0.11, 6), 0, { at: [0, 0, 0.205], rot: [HP, 0, 0], facet: true });               // nose
    k.add(Sph(0.03, 8, 6), 2, { at: [0, 0, 0.245], ow: 0 });                                          // lens
    k.add(Tor(0.085, 0.014, 6, 16), 2, { at: [0, 0, -0.15], ow: 0 });                                 // thruster ring
    k.add(Box(0.3, 0.014, 0.12), 0, { at: [0, 0, -0.05], hard: true });                               // wings
    for (const m of [1, -1]) {
      k.add(Box(0.07, 0.02, 0.2), 1, { at: [m * 0.17, 0, -0.03], hard: true });
      k.add(Box(0.012, 0.022, 0.16), 2, { at: [m * 0.207, 0, -0.03], hard: true, ow: 0 });
      k.add(Cone(0.03, 0.07, 4), 1, { at: [m * 0.045, 0.085, -0.04], rot: [0, 0, -m * 0.3], scale: [1, 1, 0.45], facet: true });   // cat ears
    }
    bitGeo = k.build();
  }
  const km = shared ? { mesh: kitClone(shared), set: shared.set, geo: shared.geo } : kitMesh(null, PISTOL_MATS, { geo: bitGeo, outlineW: 0.0012 });
  return km;
}
// ---------------------------------------------------------------- Hibana: stage jacket (bind space, rides the chest): a great
// stand-up collar open at the throat, the hood thrown back with its own cat ears, a power pack between the shoulders
const JACKET_MATS = [
  { c: [0.085, 0.09, 0.125], spec: 0.5, gloss: 60 },                       // 0 black
  { c: [1.0, 0.8, 0.1], spec: 0.5, gloss: 60 },                            // 1 yellow
  { c: [0.35, 0.95, 1.0], emis: [0.45, 1.8, 2.2], pulse: true },           // 2 cyan light
  { c: [0.96, 0.97, 1.0], spec: 0.4, gloss: 50 },                          // 3 white lining
];
export function buildHibanaJacket() {
  const k = new Kit();
  k.add(shell([[0.125, 1.395], [0.15, 1.44], [0.19, 1.52], [0.205, 1.575]], 0.014, 22, 1.5), 1, { at: [0, 0, -0.012], scale: [1, 1, 0.92] });
  k.add(shell([[0.193, 1.52], [0.209, 1.578], [0.212, 1.588]], 0.02, 22, 1.5), 2, { at: [0, 0, -0.012], scale: [1, 1, 0.92], ow: 0 });   // lit rim
  k.add(Sph(0.11, 14, 10), 1, { at: [0, 1.5, -0.165], scale: [1.35, 0.95, 0.75] });                 // hood, down
  k.add(Sph(0.09, 12, 8), 3, { at: [0, 1.535, -0.13], scale: [1.3, 0.6, 0.7] });                    // its lining
  for (const m of [1, -1]) k.add(Cone(0.035, 0.085, 4), 1, { at: [m * 0.085, 1.585, -0.2], rot: [-0.5, 0, -m * 0.35], scale: [1, 1, 0.5], facet: true });
  k.add(Box(0.15, 0.17, 0.05), 0, { at: [0, 1.31, -0.135], hard: true });                           // pack
  k.add(Box(0.09, 0.11, 0.012), 2, { at: [0, 1.31, -0.163], hard: true, ow: 0 });
  for (const m of [1, -1]) { k.add(Cyl(0.02, 0.02, 0.2, 8), 3, { at: [m * 0.1, 1.31, -0.14] }); k.add(Sph(0.022, 8, 6), 2, { at: [m * 0.1, 1.415, -0.14], ow: 0 }); }
  return kitMesh(k, JACKET_MATS, { outlineW: 0.0012 });
}
// puffed shoulder of the jacket: one per upper arm (bind space; m = +1 left, -1 right)
export function buildHibanaShoulder(m, shared) {
  if (shared) return { mesh: kitClone(shared), set: shared.set, geo: shared.geo };
  const k = new Kit();
  k.add(Sph(0.085, 12, 9), 1, { at: [m * 0.175, 1.39, -0.012], scale: [1.05, 1.0, 1.1] });
  k.add(Tor(0.062, 0.014, 6, 16), 0, { at: [m * 0.222, 1.335, -0.012], rot: [HP, 0, m * Math.PI / 4, 'ZYX'] });
  k.add(Tor(0.064, 0.006, 5, 16), 2, { at: [m * 0.212, 1.347, -0.012], rot: [HP, 0, m * Math.PI / 4, 'ZYX'], ow: 0 });
  return kitMesh(k, JACKET_MATS, { outlineW: 0.0012 });
}
// coat-tails: two long swallow tails; origin = where they hang from (small of the back), they hang along -Y
export function buildCoatTails() {
  const k = new Kit();
  for (const m of [1, -1]) {
    k.add(Box(0.13, 0.5, 0.012), 1, { at: [m * 0.085, -0.25, 0], rot: [0, 0, m * 0.1], hard: true });
    k.add(Box(0.1, 0.44, 0.014), 0, { at: [m * 0.085, -0.25, 0.004], rot: [0, 0, m * 0.1], hard: true, ow: 0 });
    k.add(Cone(0.075, 0.2, 4), 1, { at: [m * 0.112, -0.59, 0], rot: [Math.PI, Math.PI / 4, m * 0.1], scale: [1, 1, 0.12], facet: true });
    k.add(Box(0.012, 0.52, 0.016), 2, { at: [m * 0.152, -0.26, 0], rot: [0, 0, m * 0.1], hard: true, ow: 0 });
  }
  k.add(Box(0.26, 0.05, 0.03), 0, { at: [0, 0, 0], hard: true });
  return kitMesh(k, JACKET_MATS, { outlineW: 0.0012 });
}

// ---------------------------------------------------------------- Hozuki: the thunder god's drum ring
// Five taiko on a hoop that floats behind her shoulders. Origin = centre of the hoop; drums face +Z. vv = drum index.
const DRUM_MATS = [
  { c: [0.72, 0.09, 0.08], spec: 0.5, gloss: 50 },                                   // 0 vermilion lacquer
  { c: [0.95, 0.9, 0.78], spec: 0.1, gloss: 20 },                                    // 1 drum skin (crest below)
  { c: [0.96, 0.76, 0.38], spec: 0.9, gloss: 50, metal: 1, emis: [0.1, 0.06, 0.01] },   // 2 gold
  { c: [0.1, 0.085, 0.1], spec: 0.5, gloss: 50 },                                    // 3 black iron hoop
];
export const DRUM_N = 5, DRUM_R = 0.66;
export const drumAngle = (i) => (i - (DRUM_N - 1) / 2) * 0.62;                         // from straight up, fanning to both sides
const DRUM_GLSL = /* glsl */`
  float bt = vv < 0.5 ? uBeatA.x : vv < 1.5 ? uBeatA.y : vv < 2.5 ? uBeatA.z : vv < 3.5 ? uBeatA.w : uBeatB;
  if (id > 0.5 && id < 1.5) {
    // three-comma crest in vermilion, lit from behind like a lantern when the drum is struck
    float a = ${f4(DRUM_R)}, ang = (vv - 2.0) * 0.62;
    vec2 q = p.xy - vec2(sin(ang), cos(ang)) * a;
    float r = length(q) / 0.15, th = atan(q.y, q.x) + uHeat * 0.0;
    float arm = fract((th + r * 2.6) / 2.0944);
    float com = smoothstep(0.52, 0.42, r) * smoothstep(0.12, 0.2, r) * smoothstep(0.5, 0.4, arm) * smoothstep(0.02, 0.1, arm);
    s.base = mix(s.base, vec3(0.74, 0.1, 0.08), com);
    s.base = mix(s.base, vec3(0.12, 0.09, 0.1), smoothstep(0.9, 0.96, r));
    s.emis = vec3(1.0, 0.5, 0.2) * (0.16 + uHeat * 0.25) + vec3(2.8, 1.5, 0.5) * bt * (1.0 - r * 0.5);
  } else if (id < 0.5) { s.emis = vec3(1.6, 0.25, 0.06) * (bt * 0.5 + uHeat * 0.25); }
  else if (id > 1.5 && id < 2.5) { s.emis += vec3(1.6, 0.9, 0.2) * bt; }
`;
export function buildDrumRing() {
  const k = new Kit();
  const a0 = drumAngle(0) - 0.2, a1 = drumAngle(DRUM_N - 1) + 0.2;
  const hoop = new THREE.TorusGeometry(DRUM_R, 0.016, 6, 40, a1 - a0); hoop.rotateZ(Math.PI / 2 - a1);   // arc over the top
  k.add(hoop, 3, {});
  for (let i = 0; i < DRUM_N; i++) {
    const a = drumAngle(i), x = Math.sin(a) * DRUM_R, y = Math.cos(a) * DRUM_R;
    k.add(Cyl(0.15, 0.15, 0.13, 18), 0, { at: [x, y, 0], rot: [HP, 0, 0], v: i });
    k.add(Cyl(0.132, 0.132, 0.136, 18), 1, { at: [x, y, 0], rot: [HP, 0, 0], v: i, ow: 0 });
    for (const m of [1, -1]) k.add(Tor(0.15, 0.013, 6, 20), 2, { at: [x, y, m * 0.058], v: i, ow: 0.6 });
    for (let j = 0; j < 8; j++) { const b = j / 8 * Math.PI * 2; k.add(Sph(0.013, 6, 4), 2, { at: [x + Math.cos(b) * 0.15, y + Math.sin(b) * 0.15, 0.03], v: i, ow: 0 }); }
  }
  // tassels at both ends of the hoop
  for (const a of [a0, a1]) { const x = Math.sin(a) * DRUM_R, y = Math.cos(a) * DRUM_R; k.add(Sph(0.03, 8, 6), 2, { at: [x, y, 0], v: 9 }); k.add(Cone(0.03, 0.16, 6), 0, { at: [x, y - 0.11, 0], rot: [Math.PI, 0, 0], v: 9 }); }
  const km = kitMesh(k, DRUM_MATS, { glsl: DRUM_GLSL, decl: 'uniform vec4 uBeatA; uniform float uBeatB;', outlineW: 0.0014, uniforms: { uBeatA: { value: new THREE.Vector4() }, uBeatB: { value: 0 } } });
  const beat = [0, 0, 0, 0, 0];
  return Object.assign(km, {
    beat,
    hit(i, v = 1) { beat[i] = v; },
    tick(dt) { for (let i = 0; i < 5; i++) beat[i] = Math.max(0, beat[i] - dt * 3.2); km.set.uniforms.uBeatA.value.set(beat[0], beat[1], beat[2], beat[3]); km.set.uniforms.uBeatB.value = beat[4]; },
    setHeat(v) { km.set.uniforms.uHeat.value = v; },
  });
}
// ---------------------------------------------------------------- sode: great lamellar shoulder guards (bind space, one per
// upper arm; m = +1 left, -1 right). mats: [lacquer, trim, cord]
export function buildSode(m, mats, shared) {
  if (shared) return { mesh: kitClone(shared), set: shared.set, geo: shared.geo };
  const k = new Kit(), c = Math.SQRT1_2, S = [m * 0.15, 1.408, -0.012], rz = -m * Math.PI / 4;
  const P = (al, out) => [S[0] + m * c * al + m * c * out, S[1] - c * al + c * out, S[2]];
  k.add(Box(0.13, 0.03, 0.25), 1, { at: P(0.0, 0.085), rot: [0, 0, rz], hard: true });
  for (let i = 0; i < 4; i++) {
    k.add(Box(0.082, 0.02, 0.25 + i * 0.012), 0, { at: P(0.035 + i * 0.07, 0.078 - i * 0.004), rot: [0, 0, rz - m * 0.12], hard: true });
    k.add(Box(0.012, 0.024, 0.254 + i * 0.012), 1, { at: P(0.072 + i * 0.07, 0.076 - i * 0.004), rot: [0, 0, rz - m * 0.12], hard: true, ow: 0 });
    for (const z of [-0.07, 0, 0.07]) k.add(Sph(0.009, 6, 4), 2, { at: [P(0.035 + i * 0.07, 0.092 - i * 0.004)[0], P(0.035 + i * 0.07, 0.092 - i * 0.004)[1], S[2] + z], ow: 0 });
  }
  return kitMesh(k, mats, { outlineW: 0.0012 });
}
export const SODE_HOZUKI = [{ c: [0.7, 0.085, 0.08], spec: 0.6, gloss: 60 }, { c: [0.96, 0.76, 0.38], spec: 0.9, gloss: 50, metal: 1 }, { c: [1.0, 0.45, 0.16], emis: [1.2, 0.35, 0.1] }];
export const SODE_MIKAGE = [{ c: [0.9, 0.9, 0.96], spec: 0.8, gloss: 70 }, { c: [0.93, 0.76, 0.46], spec: 0.9, gloss: 50, metal: 1 }, { c: [1.0, 0.25, 0.25], emis: [1.6, 0.3, 0.25] }];
// ---------------------------------------------------------------- Hozuki: sacred rope belt with a great bow at the back
// (bind space, rides the hips)
const ROPE_MATS = [{ c: [0.92, 0.8, 0.5], spec: 0.1, gloss: 20 }, { c: [0.96, 0.76, 0.38], spec: 0.9, gloss: 50, metal: 1 }, { c: [0.97, 0.96, 0.93], spec: 0.1, gloss: 20 }];
const ROPE_GLSL = /* glsl */`
  if (id < 0.5) { float tw = fract((atan(p.x, p.z) * 5.0 + p.y * 34.0) ); s.base *= 0.74 + 0.26 * smoothstep(0.0, 0.5, abs(tw - 0.5) * 2.0); }
`;
export function buildRopeBelt() {
  const k = new Kit(), y = 1.075;
  k.add(Tor(0.158, 0.036, 8, 28), 0, { at: [0, y, -0.004], rot: [HP, 0, 0], scale: [1, 1, 0.86] });
  for (const m of [1, -1]) {
    k.add(Tor(0.085, 0.03, 8, 18), 0, { at: [m * 0.1, y + 0.05, -0.19], rot: [0.25, m * 0.5, m * 0.5] });        // bow loops
    k.add(Cyl(0.026, 0.034, 0.3, 8), 0, { at: [m * 0.055, y - 0.17, -0.19], rot: [0.12, 0, m * 0.14] });          // hanging ends
    k.add(Sph(0.04, 8, 6), 1, { at: [m * 0.074, y - 0.33, -0.2] });
  }
  k.add(Sph(0.052, 10, 8), 1, { at: [0, y, -0.175] });
  for (let i = -1; i <= 1; i++) for (let j = 0; j < 3; j++) k.add(Box(0.05, 0.05, 0.004), 2, { at: [i * 0.085 + (j % 2 ? 0.014 : -0.014), y - 0.055 - j * 0.046, 0.142 - Math.abs(i) * 0.03], rot: [0, i * 0.5, 0.78], hard: true, ow: 0.5 });   // paper streamers
  return kitMesh(k, ROPE_MATS, { glsl: ROPE_GLSL, outlineW: 0.0012 });
}

// ---------------------------------------------------------------- Mikage: crescent halo, blade wings, crest
// uHeat 0 = silver and crimson (the emperor's saint), 1 = the eclipse (black iron, blood light)
const HALO_MATS = [
  { c: [0.9, 0.91, 0.97], spec: 0.9, gloss: 70, metal: 0.6 },             // 0 silver
  { c: [1.0, 0.3, 0.28], emis: [2.0, 0.35, 0.3], pulse: true },           // 1 crimson light
  { c: [0.93, 0.76, 0.46], spec: 0.9, gloss: 50, metal: 1 },              // 2 gold
];
const HALO_GLSL = /* glsl */`
  if (id < 0.5) { s.base = mix(s.base, vec3(0.05, 0.03, 0.05), uHeat); s.emis = vec3(1.4, 0.06, 0.04) * uHeat * (0.25 + 0.75 * smoothstep(0.55, 1.0, vv)); }
  else if (id < 1.5) { s.emis *= 1.0 + uHeat * 1.6; s.emis = mix(s.emis, vec3(3.2, 0.12, 0.1), uHeat * 0.6); }
  else { s.base = mix(s.base, vec3(0.45, 0.05, 0.05), uHeat); }
`;
export function buildHalo() {
  const k = new Kit();
  k.add(crescentGeo(0.8, 0.74, 0.2, 0.014), 0, { hard: true, v: 0.8 });
  k.add(crescentGeo(0.728, 0.7, 0.12, 0.018), 1, { ow: 0 });
  k.add(Tor(0.56, 0.008, 5, 48), 2, { ow: 0.5 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.add(Cone(0.016, 0.07, 4), i % 3 ? 2 : 1, { at: [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0], rot: [0, 0, a - HP], scale: [1, 1, 0.4], facet: true, ow: i % 3 ? 0.5 : 0 }); }
  const km = kitMesh(k, HALO_MATS, { glsl: HALO_GLSL, outlineW: 0.0013 });
  return Object.assign(km, { setHeat(v) { km.set.uniforms.uHeat.value = v; } });
}
// one wing blade: hilt at the origin, the blade runs along +Y
export function buildWingBlade(shared) {
  if (shared) return { mesh: kitClone(shared), set: shared.set, geo: shared.geo };
  const k = new Kit();
  k.add(Cone(0.05, 0.92, 4), 0, { at: [0, 0.62, 0], scale: [1, 1, 0.22], facet: true, v: 1 });
  k.add(Cone(0.05, 0.16, 4), 0, { at: [0, 0.08, 0], rot: [Math.PI, 0, 0], scale: [1, 1, 0.22], facet: true, v: 0.6 });
  k.add(Box(0.008, 0.78, 0.016), 1, { at: [0, 0.56, 0], hard: true, ow: 0 });
  k.add(Box(0.15, 0.02, 0.03), 2, { at: [0, 0.0, 0], hard: true });
  k.add(Cyl(0.012, 0.014, 0.14, 6), 2, { at: [0, -0.08, 0], facet: true });
  const km = kitMesh(k, HALO_MATS, { glsl: HALO_GLSL, outlineW: 0.0012 });
  return km;
}
// crescent crest worn above the mask (head bind space)
export function buildCrest() {
  const k = new Kit();
  k.add(crescentGeo(0.085, 0.074, 0.03, 0.006), 2, { at: [0, 1.775, 0.082], rot: [-0.3, 0, 0], hard: true });
  k.add(Sph(0.012, 8, 6), 1, { at: [0, 1.722, 0.097], ow: 0 });
  const km = kitMesh(k, HALO_MATS, { glsl: HALO_GLSL, outlineW: 0.001 });
  return Object.assign(km, { setHeat(v) { km.set.uniforms.uHeat.value = v; } });
}
