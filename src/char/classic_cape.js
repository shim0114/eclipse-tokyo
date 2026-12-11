// Original four lunar tails and eight moon petals, restored from 545b1126.
// The current SoftSystem and Heroine._fitSoftToBody own physics and body fitting.
import { SoftSystem } from './soft.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { wearsLuna } from './classic_body.js';
const DEG = Math.PI / 180;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const CAPE_SURF = /* glsl */`
uniform vec3 uCapeOut, uCapeOut2, uCapeIn, uCapeIn2, C_GOLD, C_VIOLET;
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.0; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float t = vData.x, inner = vData.y, ac = abs(vData.w);
  vec3 outer = mix(uCapeOut, uCapeOut2, smoothstep(0.55, 1.0, t));
  float edge = smoothstep(0.80, 0.86, ac);
  outer = mix(outer, C_GOLD, edge);
  float line = smoothstep(0.62, 0.66, ac) * (1.0 - smoothstep(0.69, 0.73, ac)) * step(0.08, t);
  outer = mix(outer, C_VIOLET, line);
  vec2 lq = abs(fract(vec2(vData.w * 4.4, t * 21.0)) - 0.5); float ld = abs(lq.x + lq.y - 0.5);
  outer = mix(outer, outer * vec3(0.88, 0.85, 0.97), (1.0 - smoothstep(0.02, 0.05, ld)) * (1.0 - smoothstep(0.52, 0.6, ac)) * 0.4);
  float hair2 = smoothstep(0.745, 0.76, ac) * (1.0 - smoothstep(0.765, 0.78, ac)) * step(0.08, t);
  outer = mix(outer, C_GOLD, hair2 * 0.8);
  vec3 innerC = mix(uCapeIn, uCapeIn2, smoothstep(0.2, 1.0, t));
  float star = step(0.965, hash21(floor(vec2(vData.w * 9.0 + 20.0, t * 46.0))));
  float tw = 0.6 + 0.4 * sin(uTime * 3.0 + t * 40.0 + vData.w * 9.0);
  s.base = mix(outer, innerC, inner);
  s.spec = mix(0.5 * edge, 0.0, inner);
  s.emis = inner * (innerC * 0.35 + vec3(2.4, 2.1, 2.4) * star * tw) + (1.0 - inner) * line * C_VIOLET * 1.0;
  return s;
}
`;

const RIBBON_SURF = /* glsl */`
uniform vec3 uRib1, uRib2, C_GOLD;
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.25; s.gloss = 40.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float t = vData.x, ac = abs(vData.w);
  vec3 c = mix(uRib1, uRib2, smoothstep(0.3, 1.0, t));
  c = mix(c, C_GOLD, smoothstep(0.78, 0.84, ac));
  s.base = c; s.emis = c * 0.18 * smoothstep(0.5, 1.0, t);
  return s;
}
`;

export function buildClassicCape(h) {
  const luna = wearsLuna(h), hips = h.rig.b('hips');
  const capeY = luna ? 1.018 : 1.09;
  const phis = luna ? [-66, -23, 23, 66] : [-128, -102, -76, -50, 50, 76, 102, 128];
  const strands = phis.map(phiDeg => {
    const phi = phiDeg * DEG, sx = Math.sin(phi), cz = -Math.cos(phi);
    // (re: 月鋼 on the new figure — a14. Its seat stands 0.17 behind her axis where the first sculpt's stood 0.12, and its hips
    //  0.2 to the side: hung from where they were, the tails began inside her and her seat came through them. They are hung
    //  from the new surface (the belt at 1.02: 0.165 behind, 0.18 at the side) and carried out over the seat before they fall.)
    const re = luna && !!h.lunaRe, mid = Math.abs(phiDeg) < 40, kr = re ? (mid ? 1.47 : 1.28) : 1;
    const A = [sx * (luna ? 0.15 : 0.123) * kr, capeY, 0.004 + cz * (luna ? 0.108 : 0.096) * kr];
    const length = luna ? (mid ? 0.56 : 0.3) : 0.36 + 0.3 * Math.pow(Math.cos(phi * 0.62), 2);
    const n = 10, segment = length / (n - 1), rest = [];
    for (let j = 0; j < n; j++) {
      const s = j * segment, flare = re ? (mid ? 0.05 * Math.min(1, s / 0.08) + 0.03 * s : 0.045 * Math.min(1, s / 0.06) + 0.02 * s) : 0.07 * Math.min(1, s / 0.16) + 0.1 * s;
      rest.push(h._boneLocal('hips', [A[0] + sx * flare * 1.15, A[1] - s * 0.97, A[2] + cz * flare * 1.25]));
    }
    return {
      bone: hips, rest, normal: V3(sx, 0, cz), width: luna ? 0.078 : 0.1, thick: 0.007,
      profile: t => (0.82 + 0.75 * t) * Math.pow(Math.min(1, (1 - t) / 0.22), 0.75), thickProfile: () => 1,
      stiff0: 0.5, stiff1: 0.012, stiffPow: 2.2, damping: 0.93, radius: 0.012, pin: 1, tipExt: 0.03, gravityScale: 0.9,
    };
  });
  const P = h.pal, u3 = color => ({ value: new THREE.Vector3(...color) });
  const set = makeToonSet(CAPE_SURF, { aData: true, uniforms: { uCapeOut: u3(P.capeOut), uCapeOut2: u3(P.capeOut2), uCapeIn: u3(P.capeIn), uCapeIn2: u3(P.capeIn2), C_GOLD: u3(P.gold), C_VIOLET: u3(P.accent) } });
  h.sets.push(set);
  let colliders = h._colliders();
  if (luna && h.lunaRe) {      // the new figure's seat and hips, for the tails alone (her hair never comes down to them)
    const c = (p, r) => ({ bone: hips, local: h._boneLocal('hips', p), r, w: V3(0, 0, 0) });
    colliders = colliders.concat([1, -1].flatMap(m => [c([m * 0.078, 0.935, -0.072], 0.118), c([m * 0.07, 0.99, -0.05], 0.115), c([m * 0.095, 0.93, -0.01], 0.118)]));
  }
  h.cape = new SoftSystem(strands, [set.main, set.outline, set.shadow], { ring: 8, gravity: -8.0, colliders });
  h.cape.mesh.name = luna ? 'classic-lunar-four-tails' : 'classic-moon-eight-petals';
  applyToonSet(h.cape.geometry, set); h.scene.add(h.cape.mesh);
  h.softs = [h.hair, h.cape];
  // Only 月衣 has the two obi streamers. 月鋼's original hidden placeholder
  // strand is unnecessary: all current lifecycle code iterates actual softs.
  if (luna) return;
  const spine = h.rig.b('spine');
  const tails = [1, -1].map(m => {
    const rest = [], n = 9, segment = 0.058;
    for (let j = 0; j < n; j++) rest.push(h._boneLocal('spine', [m * (0.02 + j * 0.011), 1.125 - j * segment * 0.92, -0.105 - Math.min(0.105, j * 0.04)]));
    return {
      bone: spine, rest, normal: V3(m * 0.25, 0, -1).normalize(), width: 0.05, thick: 0.005,
      profile: t => (0.7 + 0.5 * t) * Math.pow(Math.min(1, (1 - t) / 0.15), 0.6), thickProfile: () => 1,
      stiff0: 0.35, stiff1: 0.004, stiffPow: 3, damping: 0.94, radius: 0.016, pin: 1, tipExt: 0.03, gravityScale: 0.75,
    };
  });
  const ribbon = makeToonSet(RIBBON_SURF, { aData: true, uniforms: { uRib1: u3(P.ribbon), uRib2: u3(P.ribbon2), C_GOLD: u3(P.gold) } });
  h.sets.push(ribbon);
  h.tails = new SoftSystem(tails, [ribbon.main, ribbon.outline, ribbon.shadow], { ring: 6, gravity: -6.5, colliders: h._colliders() });
  h.tails.mesh.name = 'classic-moon-obi-streamers';
  applyToonSet(h.tails.geometry, ribbon); h.scene.add(h.tails.mesh); h.softs.push(h.tails);
}
