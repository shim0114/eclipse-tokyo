// Hard parts of the lunar frame that stand off the body (so they are meshes of their own, each riding one bone): the layered guard
// on the left shoulder, the cells on the belt, the fin on the right bracer. Sculpted as distance fields in bind space, like the body,
// and lit as real materials (toon.js gReal).
import { SDF, meshSDF } from '../../core/sdf.js';
import { SUIT_SHOULDER } from './suit_body.js';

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
function beltGeo() {
  return cached('belt', () => {
    const s = new SDF(); s.slack = 0.004;
    for (const m of [1, -1]) {
      s.box([m * 0.118, 1.018, -0.078], [0.017, 0.027, 0.011], 0.004, { k: 0, rot: [0, m * -0.95, 0] });
      s.box([m * 0.124, 1.018, -0.084], [0.009, 0.019, 0.006], 0.003, { k: 0.004, rot: [0, m * -0.95, 0] });
    }
    s.box([0, 1.022, -0.118], [0.03, 0.017, 0.007], 0.004, { k: 0 });
    s.box([0, 1.022, -0.126], [0.015, 0.009, 0.004], 0.003, { k: 0.004 });
    return geoFromMesh(meshSDF(s, [-0.17, 0.97, -0.15], [0.17, 1.07, -0.03], 0.0025));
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

export function buildSuitGear(h) {
  const P = h.pal, u3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
  const uni = () => ({ C_BLACK: u3(P.suit), C_WHITE: u3(P.white), C_GOLD: u3(P.gold), C_VIOLET: u3(P.accent), E_GLOW: u3(P.glow) });
  const add = (bone, geo, surf) => {
    const g = new THREE.BufferGeometry();
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(geo.index);
    const m = h._mk(g, surf, { uniforms: uni(), outlineW: 0.0011, doubleSide: true });
    const bp = h.rig.bind[h.rig.index[bone]];   // the bone's place in the bind pose (bones are unrotated there)
    m.position.set(-bp.x, -bp.y, -bp.z);
    h.rig.b(bone).add(m);
    return m;
  };
  return [add('uarmL', pauldronGeo(), PAULDRON_SURF), add('hips', beltGeo(), BELT_SURF), add('farmR', finGeo(), FIN_SURF)];
}
