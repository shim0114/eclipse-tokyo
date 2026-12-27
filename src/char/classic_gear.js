// Restored hard parts from 545b1126, fitted to the current body controls.
// Hard parts of the lunar frame that stand off the body (so they are meshes of their own, each riding one bone): the layered guard
// on the left shoulder, the cells on the belt, the fin on the right bracer. Sculpted as distance fields in bind space, like the body,
// and lit as real materials (toon.js gReal).
import { SDF, meshSDF } from '../core/sdf.js';
import { SUIT_SHOULDER } from './suit_body.js';
import { applyToonSet, solidSurf } from './toon.js';
import { prepareBodyMorph } from './heroine_body.js';
import { classicToonSet, wearsLuna } from './classic_body.js';

const S2 = Math.SQRT1_2;
const SH = [SUIT_SHOULDER, 1.408, -0.012];
const PK = 0.8;      // the shoulder guard's size against the first sculpt of it: a size down — a dome that big made her broad
function geoFromMesh(mesh) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  return geo;
}
// an ellipsoid's distance, near enough (centre c, radii r), in a frame given by three axes
const ell = (x, y, z, rx, ry, rz) => { const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k0 * (k0 - 1) / (k1 + 1e-9); };
const cache = new Map();
function cached(key, make) { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); }

const HEAD = /* glsl */`
uniform vec3 C_BLACK, C_WHITE, C_GOLD, C_VIOLET, E_GLOW;
float aastep(float e, float v){ float w = fwidth(v) * 0.8 + 1e-5; return smoothstep(e - w, e + w, v); }
float band(float a, float b, float v){ return aastep(a, v) * (1.0 - aastep(b, v)); }
Surf plateSurf(float gold, float lum, float dark, float ink, float h){
  Surf s; s.skin = 0.0; s.spec = 0.0; s.gloss = 40.0; s.rim = 1.0; s.shadow = 0.0;
  vec3 base = C_WHITE * 0.93; float rough = 0.3;
  gCoat = 0.3 * (1.0 - max(max(gold, dark), lum));
  base = mix(base, vec3(0.045, 0.04, 0.06), dark); rough = mix(rough, 0.42, dark);
  base = mix(base, C_GOLD, gold); rough = mix(rough, 0.28, gold); gMetal = gold * (1.0 - lum);
  base = mix(base, base * 0.25, ink);
  base = mix(base, C_VIOLET, clamp(lum, 0.0, 1.0));
  s.base = base; s.emis = E_GLOW * lum * (0.8 + 0.2 * sin(uTime * 2.0)) * 0.85 * uSuitGlow;
  gReal = 1.0; gRough = rough; gF0 = 0.05; gH = h;
  return s;
}
`;

// ---- left shoulder: two overlapping plates and a low crest ----
function pauldronGeo() {
  return cached('pauldron', () => {
    const s = new SDF(); s.slack = 0.006;
    const f = (x, y, z) => {
      const qx = (x - SH[0]) / PK, qy = (y - SH[1]) / PK, qz = (z - SH[2]) / PK;      // (sculpted at full size, worn at PK of it)
      const t = (qx - qy) * S2, n = (qx + qy) * S2;
      // upper plate
      const e1 = ell(t - 0.012, n - 0.004, qz, 0.074, 0.06, 0.064);
      let d1 = Math.abs(e1 + 0.0028) - 0.0028;
      d1 = Math.max(d1, -(n + 0.014 + 0.22 * t), t - 0.074);
      // lower plate, tucked under it
      const e2 = ell(t - 0.062, n + 0.002, qz, 0.058, 0.0515, 0.0565);
      let d2 = Math.abs(e2 + 0.0026) - 0.0026;
      d2 = Math.max(d2, -(n + 0.01), 0.034 - t, t - 0.118);
      // crest along the top
      const cx = Math.max(-0.012 - t, t - 0.07, 0), cn = n - (0.058 - 0.5 * Math.max(0, t - 0.02) * Math.max(0, t - 0.02) / 0.05), cd = Math.hypot(cx, cn, qz) - 0.0048;
      const a = Math.min(d1, d2);
      const k = 0.006, hh = Math.max(k - Math.abs(a - cd), 0) / k;
      return (Math.min(a, cd) - hh * hh * k * 0.25) * PK;
    };
    s.fn(f, [SH[0] + 0.03, SH[1] - 0.02, SH[2]], 0.14, { k: 0 });
    return geoFromMesh(meshSDF(s, [0.08, 1.27, -0.09], [0.29, 1.5, 0.07], 0.0028));
  });
}
const PAULDRON_SURF = HEAD + /* glsl */`
Surf surface(vec3 p, vec3 N){
  vec3 q = (p - vec3(${SH[0]}, ${SH[1]}, ${SH[2]})) / ${PK.toFixed(3)};
  float t = dot(q, vec3(0.70711, -0.70711, 0.0)), n = dot(q, vec3(0.70711, 0.70711, 0.0)), f = q.z;
  float low = aastep(0.076, t);                                   // the lower plate
  float rim1 = (1.0 - aastep(0.007, n + 0.014 + 0.22 * t)) * (1.0 - low);
  float rim2 = (1.0 - aastep(0.006, n + 0.01)) * low;
  float gold = max(rim1, rim2);
  float crest = (1.0 - aastep(0.0026, abs(f))) * aastep(0.036, n) * (1.0 - low) * band(-0.006, 0.066, t);
  float ink = band(0.0285, 0.0305, abs(f)) * aastep(0.012, n) * (1.0 - low) + band(0.0185, 0.0205, abs(f)) * low * aastep(0.006, n);
  float dark = low * band(0.096, 0.104, t) * step(abs(f), 0.03);
  float lumL = low * band(0.0985, 0.1015, t) * step(abs(f), 0.026);
  return plateSurf(gold, crest + lumL, dark * (1.0 - lumL), ink, 0.0);
}`;

// ---- belt: a cell behind each hip and a mount for the tails at the back ----
// (re: on the new figure — a14. Its hips stand 3 to 5 cm further out than the sculpt these were cut for (0.18 from her axis
//  where the cells sit, 0.14 at the small of the back), so the same pieces are set out to that surface: BELT_RE.)
const BELT_RE = { k: 1.29, dz: -0.028 };
function beltGeo(re = false) {
  return cached(re ? 'belt-re' : 'belt', () => {
    const s = new SDF(); s.slack = 0.004;
    const k = re ? BELT_RE.k : 1, dz = re ? BELT_RE.dz : 0, out = (x, z) => [x * k, 0.004 + (z - 0.004) * k];
    for (const m of [1, -1]) {
      const a = out(0.118, -0.078), b = out(0.124, -0.084);
      s.box([m * a[0], 1.018, a[1]], [0.017, 0.027, 0.011], 0.004, { k: 0, rot: [0, m * -0.95, 0] });
      s.box([m * b[0], 1.018, b[1]], [0.009, 0.019, 0.006], 0.003, { k: 0.004, rot: [0, m * -0.95, 0] });
    }
    s.box([0, 1.022, -0.118 + dz], [0.03, 0.017, 0.007], 0.004, { k: 0 });
    s.box([0, 1.022, -0.126 + dz], [0.015, 0.009, 0.004], 0.003, { k: 0.004 });
    return geoFromMesh(meshSDF(s, re ? [-0.21, 0.97, -0.19] : [-0.17, 0.97, -0.15], re ? [0.21, 1.07, -0.03] : [0.17, 1.07, -0.03], 0.0025));
  });
}
const BELT_SURF = HEAD + /* glsl */`
Surf surface(vec3 p, vec3 N){
  float ax = abs(p.x);
  float cell = step(0.06, ax);
  float cap = cell * aastep(1.034, p.y);
  float lumC = cell * band(1.006, 1.012, p.y) * step(p.z, -0.07);
  float back = 1.0 - cell;
  float lumB = back * (1.0 - aastep(0.006, length(vec2(p.x, p.y - 1.022)))) * step(p.z, -0.124);
  float gold = cell * band(1.0315, 1.034, p.y) + back * band(0.0245, 0.0275, ax);
  float dark = (1.0 - cap) * (1.0 - back * step(ax, 0.0245) * 0.0);
  dark = mix(dark, 0.0, back * step(ax, 0.0245) * step(-0.1245, p.z));
  return plateSurf(gold, lumC + lumB, dark * (1.0 - min(1.0, lumC + lumB)), 0.0, 0.0);
}`;
const BELT_SURF_RE = BELT_SURF.replace('step(p.z, -0.124)', 'step(p.z, -0.152)').replace('step(-0.1245, p.z)', 'step(-0.1525, p.z)').replace('step(p.z, -0.07)', 'step(p.z, -0.09)');

// ---- right bracer: a swept fin along its spine ----
function finGeo() {
  return cached('fin', () => {
    const s = new SDF(); s.slack = 0.004;
    const f = (x, y, z) => {
      const qx = -x - SH[0], qy = y - SH[1], qz = z - SH[2];
      const t = (qx - qy) * S2, n = (qx + qy) * S2;
      // a thin blade standing on the outer side of the forearm, tallest near the elbow and swept back past it
      const top = 0.036 + 0.03 * Math.max(0, Math.min(1, (0.42 - t) / 0.13)) + 0.6 * Math.min(0, t - 0.31);
      const dn = Math.max(n - top, 0.024 - n), dt = Math.max(0.268 + 0.9 * Math.max(0, n - 0.036) - t, t - 0.446), df = Math.abs(qz) - (0.0026 + 0.0022 * Math.max(0, 1 - (n - 0.03) / 0.03));
      const o = Math.hypot(Math.max(dn, 0), Math.max(dt, 0), Math.max(df, 0));
      return o + Math.min(Math.max(dn, dt, df), 0) - 0.0012;
    };
    s.fn(f, [-(SH[0] + 0.36 * S2), SH[1] - 0.36 * S2, SH[2]], 0.13, { k: 0 });
    return geoFromMesh(meshSDF(s, [-0.5, 1.02, -0.03], [-0.3, 1.26, 0.006], 0.0022));
  });
}
const FIN_SURF = HEAD + /* glsl */`
Surf surface(vec3 p, vec3 N){
  vec3 q = vec3(-p.x, p.y, p.z) - vec3(${SH[0]}, ${SH[1]}, ${SH[2]});
  float t = dot(q, vec3(0.70711, -0.70711, 0.0)), n = dot(q, vec3(0.70711, 0.70711, 0.0));
  float top = 0.036 + 0.03 * clamp((0.42 - t) / 0.13, 0.0, 1.0) + 0.6 * min(0.0, t - 0.31);
  float edge = aastep(top - 0.0045, n);
  float ink = band(0.3995, 0.4012, t + 0.6 * (n - 0.03)) + band(0.3495, 0.3512, t + 0.6 * (n - 0.03));
  float dark = (1.0 - aastep(0.031, n));
  return plateSurf(0.0, edge, dark * (1.0 - edge), ink * (1.0 - edge) * (1.0 - dark), 0.0);
}`;

// Store source geometry in bind space. Each wearer gets writable positions and
// normals; using skinned attachments keeps the armour fitted when the pelvis or
// waist is changed, and lets the current rig supply the animation.
export function buildClassicGear(h, bowGeometry) {
  const rig = h.rig, P = h.pal, out = [];
  const u3 = color => ({ value: new THREE.Vector3(...color) });
  const uniforms = () => ({ C_BLACK: u3(P.suit), C_WHITE: u3(P.white), C_GOLD: u3(P.gold), C_VIOLET: u3(P.accent), E_GLOW: u3(P.glow) });
  const add = (name, source, surface, bone, zone, options = {}) => {
    const geometry = source.clone();
    const n = geometry.attributes.position.count;
    const indices = new Uint16Array(n * 4), weights = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { indices[i * 4] = rig.index[bone]; weights[i * 4] = 1; }
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    geometry.setAttribute('aClothBind', source.attributes.position);
    const set = classicToonSet(surface, geometry, { skinning: true, doubleSide: true, uniforms: uniforms(), ...options });
    set.uniforms.uOutlineW.value = options.outlineW || 0.0011;
    const mesh = new THREE.SkinnedMesh(geometry, applyToonSet(geometry, set));
    mesh.name = name; mesh.userData.lobbyZone = zone; mesh.frustumCulled = false;
    mesh.bind(rig.skeleton, new THREE.Matrix4());
    h.group.add(mesh); h.sets.push(set); h._ownGeo.push(geometry);
    h.bodyMorphs.push(prepareBodyMorph(mesh)); out.push(mesh);
    return mesh;
  };
  if (wearsLuna(h)) {
    add('classic-lunar-pauldron', pauldronGeo(), PAULDRON_SURF, 'uarmL', 'arm');
    add('classic-lunar-belt-cells', beltGeo(!!h.lunaRe), h.lunaRe ? BELT_SURF_RE : BELT_SURF, 'hips', 'cloth');
    add('classic-lunar-bracer-fin', finGeo(), FIN_SURF, 'farmR', 'arm');
    return out;
  }
  const K = [0, 1.4545, 0.0335];
  const collar = cached('moon-collar', () => bowGeometry(K,
    [{ a: 14, L: 0.05, H: 0.0175 }, { a: 166, L: 0.05, H: 0.0175 }, { a: -68, L: 0.056, H: 0.0105 }, { a: -112, L: 0.056, H: 0.0105 }],
    { curve: -2.2, knot: 0.0078, thick: 0.0018, round: 0.0018, h: 0.0016 }));
  const v3 = color => `vec3(${color.map(value => (+value).toFixed(4)).join(',')})`;
  add('classic-moon-collar-bow', collar, /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.3; s.gloss = 40.0; s.rim = 1.0; s.shadow = 0.0;
  vec3 d = p - ${v3(K)};
  float r = length(d.xy);
  s.base = mix(${v3(P.ribbon)}, ${v3(P.ribbon2)}, smoothstep(0.02, 0.06, r));
  float knot = 1.0 - smoothstep(0.0072, 0.0084, length(d));
  s.base = mix(s.base, vec3(0.95, 0.78, 0.45), knot); gMetal = knot;
  s.emis = s.base * 0.16;
  return s;
}`, 'chest', 'body', { outlineW: 0.0009 });
  const obi = cached('moon-obi-bow', () => {
    const s = new SDF(); s.slack = 0.004;
    s.sphere([0, 1.13, -0.094], 0.021, { k: 0 });
    for (const m of [1, -1]) {
      s.ellipsoid([m * 0.062, 1.148, -0.098], [0.056, 0.036, 0.013], { k: 0.012, rot: [0.25, m * 0.35, m * 0.42] });
      s.ellipsoid([m * 0.06, 1.146, -0.098], [0.038, 0.02, 0.03], { k: 0.01, op: 1, rot: [0.25, m * 0.35, m * 0.42] });
    }
    return geoFromMesh(meshSDF(s, [-0.14, 1.07, -0.14], [0.14, 1.21, -0.06], 0.003));
  });
  add('classic-moon-obi-bow', obi, solidSurf({ color: P.ribbon, spec: 0.3, gloss: 40, emis: P.ribbon.map(value => value * 0.14) }), 'spine', 'cloth');
  return out;
}

// The headset is an accessory of the restored clothes. It rides the current
// head group, so silk, ponytail, twin-tail and bob hair remain independent.
export function buildClassicHeadset(h, headGroup) {
  const white = solidSurf({ color: [0.95, 0.94, 0.98], spec: 0.4, gloss: 50 });
  const gold = solidSurf({ color: h.pal.gold, spec: 0.65, gloss: 48 });
  const glow = solidSurf({ color: h.pal.gem, emis: h.pal.gemE.map(value => value * 0.42) });
  for (const m of [1, -1]) {
    const cup = new THREE.LatheGeometry([[0, 0], [0.0165, 0], [0.0195, 0.0018], [0.0205, 0.0045], [0.0195, 0.0072], [0.0165, 0.009], [0.012, 0.0102], [0, 0.0102]].map(q => new THREE.Vector2(...q)), 28);
    const c = h._mk(cup, white, { outlineW: 0.0009 });
    c.rotation.z = -m * Math.PI / 2;
    c.position.set(m * 0.0905, 1.618, -0.018); headGroup.add(c);
    const ring = h._mk(new THREE.TorusGeometry(0.0118, 0.002, 8, 28), glow, { outline: false });
    ring.rotation.y = Math.PI / 2; ring.position.set(m * 0.1004, 1.618, -0.018); headGroup.add(ring);
    const hub = h._mk(new THREE.CylinderGeometry(0.005, 0.0062, 0.004, 14), gold, { outline: false });
    hub.rotation.z = Math.PI / 2; hub.position.set(m * 0.1016, 1.618, -0.018); headGroup.add(hub);
    const shape = new THREE.Shape();
    shape.moveTo(-0.010, -0.006); shape.quadraticCurveTo(0.004, -0.010, 0.013, -0.004); shape.quadraticCurveTo(0.023, 0.02, 0.019, 0.05); shape.quadraticCurveTo(0.011, 0.031, -0.002, 0.016); shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.0042, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 10 });
    const fin = h._mk(geometry, white, { outlineW: 0.0009 });
    fin.position.set(m * 0.0945 - 0.0021, 1.626, -0.024);
    fin.rotation.set(0, Math.PI / 2, 0); fin.rotateZ(0.7); headGroup.add(fin);
  }
}
