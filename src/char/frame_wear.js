// What stands off the body in the clothes of the new figure — the mini skirt of 私服; the jacket, belt, pockets, strap and
// hardware of レザー. They are laid out as in the first game (heroine_body.js buildCivilianSkirt, leather_outfit.js), but
// nothing here is placed by a number that describes the old figure: every piece is fitted by measuring the body it goes on
// (frame_sculpt.js), so a waist that is smaller and a hip that is fuller are simply followed.
import { makeToonSet, applyToonSet } from './toon.js';
import { buildFrameBodySDF, SHORTS, shortHem } from './frame_sculpt.js';
import { bodyIndex } from './heroine_santa.js';
import { leatherKit } from './leather_outfit.js';

const TAU = Math.PI * 2, S2 = Math.SQRT1_2;
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });

// ------------------------------------------------------------------ 私服: the mini skirt
// A flared mini from the waist to the middle of the thigh. Its band sits on the narrowest of the waist and stands barely
// proud of the knit; down to the fullest line of the hip it lies on her (so the hip is what gives it its shape), and from
// there it falls free and opens — twelve soft folds, deeper toward the hem.
const SKIRT_HEM = 0.72, SKIRT_TOP = 1.128, HIP_LINE = 0.945;
const SKIRT_GLSL = /* glsl */`
uniform vec3 C_BLACK;
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.05; s.gloss = 20.0; s.emis = vec3(0.0); s.rim = 1.25; s.shadow = 0.0;
  float kind = vData.x, u = vData.y, t = vData.z;      // kind: 1 the band · t: 0 at the hip line, 1 at the hem
  vec3 ink = C_BLACK * 1.2 + vec3(0.007, 0.007, 0.009);
  float fold = cos(u * 6.28318 * 12.0), free = smoothstep(0.0, 0.45, t);
  s.base = ink * (1.0 + 0.2 * fold * free);                                   // light on the crest of a fold, dark in its valley
  s.base *= 1.0 - 0.2 * kind;                                                  // the band, a shade deeper
  s.base *= 1.0 - 0.16 * (1.0 - kind) * (1.0 - smoothstep(1.075, 1.098, p.y));      // and the shade it throws on the cloth under it
  s.base *= 1.0 - 0.25 * smoothstep(0.955, 0.985, t);                          // the turned hem
  float seam = (1.0 - smoothstep(0.0011, 0.0024, abs(p.x))) * step(p.z, 0.0);
  s.base *= 1.0 - seam * 0.25;
  gSoftSpec = 1.0;
  if (!gl_FrontFacing) { s.base = ink * 0.42; s.rim = 0.0; }
  return s;
}`;
export function buildFrameSkirt(rig, pal, bodyGeo) {
  const I = rig.index, B = bodyIndex(bodyGeo), N = 96, CZ = -0.034;
  const ys = [SKIRT_TOP + 0.003, SKIRT_TOP, 1.118, 1.098, 1.062, 1.022, 0.983, HIP_LINE, 0.905, 0.865, 0.825, 0.787, 0.752, SKIRT_HEM];      // (the first row is the band's upper edge, turned in to the knit)
  const girth = (y) => B.girth(y, 0.011, 0, CZ, N);
  // the fullest outline of the hip, in every direction: what the free part of the skirt hangs from
  const hip = new Float32Array(N);
  for (const y of [1.0, 0.975, 0.95, 0.925, 0.9]) { const g = girth(y); for (let k = 0; k < N; k++) hip[k] = Math.max(hip[k], g[k]); }
  const pos = [], si = [], sw = [], data = [], ix = [];
  const gl = (x) => (x > 0 ? (I.gluteL !== undefined ? I.gluteL : I.hips) : (I.gluteR !== undefined ? I.gluteR : I.hips));
  // In front the cloth goes with the thighs from just under the band, so a knee brought up carries it instead of coming
  // through it; behind it hangs from the pelvis, and where it lies on the seat it moves with the seat.
  const skin = (x, y, z) => {
    const c = (z - CZ) / (Math.hypot(x, z - CZ) || 1), behind = sst(0.25, -0.5, c);
    const leg = 0.86 * sst(1.06, 0.84, y) * (1 - behind) + 0.3 * sst(0.98, 0.78, y) * behind;
    const seat = 0.5 * behind * sst(1.03, 0.97, y) * sst(0.84, 0.9, y) * sst(0.02, 0.06, Math.abs(x));
    const left = Math.max(0, Math.min(1, 0.5 + x / 0.16));
    return [[I.hips, I.thighL, I.thighR, gl(x)], [Math.max(0, 1 - leg - seat), leg * left, leg * (1 - left), seat]];
  };
  ys.forEach((y, r) => {
    const g = girth(Math.max(y, 0.74)), band = y >= 1.098 ? 1 : 0, t = Math.max(0, (HIP_LINE - y) / (HIP_LINE - SKIRT_HEM));
    for (let j = 0; j <= N; j++) {
      const k = j % N, a = k / N * TAU;
      let rr;
      if (r === 0) rr = g[k] - 0.003;
      else if (y >= HIP_LINE) rr = g[k] + (band ? 0.0042 : 0.004 + 0.006 * sst(1.098, HIP_LINE, y));
      else {
        const pleat = 1 + (0.03 * Math.cos(a * 12) + 0.008 * Math.cos(a * 31 + 1.3)) * sst(0, 0.6, t);
        rr = Math.max((hip[k] + 0.01 + 0.2 * (HIP_LINE - y)) * pleat, g[k] + 0.012);
      }
      const x = Math.sin(a) * rr, z = CZ + Math.cos(a) * rr, s = (band && B.skin(Math.sin(a) * g[k], y, CZ + Math.cos(a) * g[k])) || skin(x, y, z);
      pos.push(x, y, z); si.push(...s[0]); sw.push(...s[1]); data.push(band, j / N, t, 0);
      if (r < ys.length - 1 && j < N) { const q = r * (N + 1) + j; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setAttribute('aData', new THREE.Float32BufferAttribute(data, 4));
  geo.setIndex(ix); geo.computeVertexNormals();
  const set = makeToonSet(SKIRT_GLSL, { skinning: true, aData: true, doubleSide: true, uniforms: { C_BLACK: v3(pal.suit) } });
  set.uniforms.uOutlineW.value = 0.0008;
  const mesh = new THREE.SkinnedMesh(geo, applyToonSet(geo, set));
  mesh.name = 'kaguya-mini-skirt'; mesh.frustumCulled = false; mesh.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh, set, geometry: geo };
}

// ------------------------------------------------------------------ レザー: the jacket, and what the hot pants carry
// The jacket is cut to end above the narrowest of the waist and hang open. Leather is stiff and this jacket is short: it
// does not follow her in under the bust. It is held out by the bust's fullest line and FALLS from there — a little
// inwards, no more — so its hem stands off the ribs and the stomach, and the front hem, carried up over the bust, ends
// higher than the back. (The sides fall from the chest's width the same way, less — her arms hold them in — and the back
// from the shoulder blades.) What shows in the gap under the hem is the ribbed top (frame_suit.js).
export function buildFrameLeatherLayers(rig, pal, lite = false) {
  const { grid, merge, tube, interpolate, jacketPoint, surfaceZ, radialPoint, thighPoint, fromMesh, material, skin, GARMENT } = leatherKit;
  const build = pal.frameShape ? { shape: pal.frameShape } : {};      // (cut for the build of whoever wears it)
  const layers = [], sdf = buildFrameBodySDF(rig, 'leather', build), torso = buildFrameBodySDF(rig, 'leather', Object.assign({ noArms: true }, build));
  // The welt and its inset share the pocket batch. Two rows of saddle
  // stitching run along the folds, in the coordinates of the leather strip.
  const welts = /* glsl */`
#define surface baseWelt
${GARMENT}
#undef surface
Surf surface(vec3 p, vec3 N){
  Surf s=baseWelt(p,N);
  if(vData.w>.5){
    float u=vData.x,v=vData.y;
    float stitch=(line(.107,.014,u)+line(.893,.014,u))*dash(v*37.);
    float fold=strip(.20,.80,u);
    s.base=mix(C_LEATHER*.48,C_LEATHER*1.12,fold);
    s.base+=vec3(.114,.099,.132)*stitch;
    if(vData.w>1.5)s.base=vec3(.163,.051,.132)*(.68+.32*fold);
    s.spec=.18;s.gloss=52.;gCoat=.27;
  }
  return s;
}`;
  const add = (name, mesh, part = 0) => {
    const shader = name === 'leather-jacket-pocket-welts' ? welts : GARMENT;
    const geometry = fromMesh(mesh, sdf, rig), set = material(shader, geometry, pal, { aData: true, doubleSide: true, uniforms: { uPart: { value: part } } });
    set.uniforms.uOutlineW.value = part === 2 ? 0.00025 : 0.00055;
    const item = { name, geometry, set, mesh: skin(geometry, set, rig, name) }; layers.push(item); return item;
  };
  // ---- the jacket's sections, measured off the trunk: [y, half-width, front, back, half the opening (radians)]
  const halfW = (y) => { for (let x = 0.26; x > 0.02; x -= 0.002) for (let z = -0.2; z <= 0.2; z += 0.008) if (torso.eval(x, y, z) < 0) return x; return 0.02; };
  const zFront = (x, y) => { for (let z = 0.3; z > -0.25; z -= 0.003) if (torso.eval(x, y, z) < 0) return z; return -9; };
  const zBack = (x, y) => { for (let z = -0.3; z < 0.25; z += 0.003) if (torso.eval(x, y, z) < 0) return z; return 9; };
  const fit = (y, rx, eF, eB) => {
    let front = 0.02, back = 0.02;
    for (let i = 0; i <= 24; i++) {
      const x = rx * 0.975 * i / 24, f = zFront(x, y), b = zBack(x, y); if (f < -8) continue;
      const bulge = Math.pow(Math.max(1e-4, 1 - Math.pow(x / rx, 2.7)), 1 / 2.7);
      front = Math.max(front, (f + eF + 0.008) / bulge); back = Math.max(back, (-b + eB - 0.008) / Math.sqrt(1 - (x / rx) ** 2));
    }
    return [front, back];
  };
  const HEM = SHORTS.tankHem + 0.008;
  // (the trunk's own section at four heights — what a soft cloth would lie on — and then the fall)
  const close = [[HEM, 0.010], [HEM + 0.027, 0.012], [1.243, 0.013], [1.287, 0.012]].map(([y, ease]) => {
    const rx = halfW(y) + ease, [front, back] = fit(y, rx, 0.011, 0.011); return [y, rx, front, back];
  });
  const bust = close[3], back33 = fit(1.33, 0.155, 0.011, 0.011)[1], full = close.reduce((m, r) => Math.max(m, r[2]), 0);
  const FALL = { front: 0.22, side: 0.25, back: 0.3 }, EDGE = bust[1] * Math.sin(0.64);      // metres in per metre down; how far from the middle the open front's edge hangs
  const low = close.map((r) => {
    const dy = bust[0] - r[0], rx = Math.max(r[1], bust[1] - dy * FALL.side);
    return [r[0], rx, Math.max(r[2], full - dy * FALL.front), Math.max(r[3], back33 - (1.33 - r[0]) * FALL.back), Math.asin(Math.min(0.99, (EDGE - dy * 0.1) / rx))];      // (the edge falls straight too: the opening does not close towards the hem)
  });
  // above the bust it hangs from the shoulder: a straight fall in front (never drawn in to the body), the back fitted
  const profile = [...low,
    [1.33, Math.max(0.155, bust[1] - 0.004), bust[2] * 0.933, back33, 0.68], [1.372, 0.153, bust[2] * 0.754, back33 * 0.93, 0.64],
    [1.421, 0.161, bust[2] * 0.564, back33 * 0.82, 0.55], [1.447, 0.146, bust[2] * 0.452, back33 * 0.65, 0.52], [1.471, 0.064, 0.053, 0.049, 0.47]];
  const rowAt = (y) => {
    const i = Math.max(0, Math.min(profile.length - 2, profile.findIndex((row, k) => k < profile.length - 1 && y >= row[0] && y <= profile[k + 1][0])));
    const t = Math.max(0, Math.min(1, (y - profile[i][0]) / (profile[i + 1][0] - profile[i][0])));
    return profile[i].map((x, k) => x + (profile[i + 1][k] - x) * t);
  };
  // (rows are not evenly spaced in height: v runs on height, so the grid's rows are too)
  const Y0 = profile[0][0], Y1 = profile[profile.length - 1][0];
  // a point of the jacket at height y, `a` round from the middle of the front — with the front hem carried up by the bust
  const LIFT = 0.02, jp = (y, a) => { const p = jacketPoint(rowAt(y), a), c = Math.cos(a); if (y < bust[0] && c > 0) { const k = Math.min(1, c / 0.7); p[1] += LIFT * k * k * (3 - 2 * k) * (bust[0] - y) / (bust[0] - HEM); } return p; };
  add('leather-open-jacket', grid(30, 72, (u, v) => { const y = Y0 + (Y1 - Y0) * v, gap = rowAt(y)[4]; return jp(y, gap + u * (TAU - gap * 2)); }));
  // the lapels: thin folded leather, with a raised fold and a notch
  const lapels = [];
  for (const side of [1, -1]) {
    lapels.push(grid(18, 8, (u, v) => {
      const y = 1.448 - v * 0.154, row = rowAt(y), width = 0.035 + 0.28 * Math.pow(Math.sin(v * Math.PI), 0.75), gap = row[4];
      const a = gap - 0.065 + u * width, p = jacketPoint(row, side > 0 ? a : TAU - a);
      p[2] += 0.003 + 0.0035 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      return p;
    }, side > 0));
  }
  add('leather-jacket-folded-lapels', merge(lapels));
  add('leather-jacket-collar', grid(5, 48, (u, v) => {
    const a = 1.0 + u * (TAU - 2), r = 0.062 + 0.009 * (1 - v);
    return [Math.sin(a) * r, 1.445 + v * 0.026, -0.010 + Math.cos(a) * (0.052 + 0.005 * (1 - v))];
  }));
  const metal = [], dark = [];
  for (const side of [1, -1]) {
    // long narrow sleeves with a little ease and a soft fold at the elbow
    const suffix = side > 0 ? 'L' : 'R', shoulder = rig.baseBind[rig.index['uarm' + suffix]];
    const sleeve = [[-0.049, 0.007], [-0.040, 0.029], [-0.027, 0.041], [-0.009, 0.049], [0.020, 0.0495],
      [0.065, 0.0475], [0.13, 0.0435], [0.215, 0.0385], [0.268, 0.0375], [0.34, 0.0372], [0.432, 0.0305], [0.480, 0.0258]];
    // (the sleeve is never inside the arm it is on: where the arm is fuller than the cut, the sleeve goes round it)
    const armR = (t, a) => {
      const dx = side * S2 * Math.cos(a), dy = S2 * Math.cos(a), dz = Math.sin(a), ox = shoulder.x + side * S2 * t, oy = shoulder.y - S2 * t, oz = shoulder.z;
      let r = 0.006; for (; r < 0.075; r += 0.002) if (sdf.eval(ox + dx * r, oy + dy * r, oz + dz * r) > 0) break;
      let lo = r - 0.002, hi = r; for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (sdf.eval(ox + dx * m, oy + dy * m, oz + dz * m) > 0) hi = m; else lo = m; }
      return hi;
    };
    const point = (u, v) => {
      const [t, rad] = interpolate(sleeve, v), a = u * TAU;
      const crease = 0.0015 * Math.sin(t * 145 + Math.sin(a) * 2) * Math.exp(-Math.pow((t - 0.265) / 0.070, 2));
      const r = (t > 0.03 ? Math.max(rad, Math.min(armR(t, a) + 0.0045, rad + 0.013)) : rad) + crease; return [shoulder.x + side * S2 * (t + Math.cos(a) * r), shoulder.y - S2 * t + S2 * Math.cos(a) * r, shoulder.z + Math.sin(a) * r];
    };
    const rows = 25, cols = 28, stride = 3 * (cols + 1);
    const sleeveMesh = grid(rows, cols, point, side > 0);
    add('leather-sleeve-' + suffix, sleeveMesh);
    // Lay the fold directly on the cut sleeve. Interpolate on its actual
    // triangles, including the small changes where it clears the upper arm.
    const onSleeve = (a, v, relief) => {
      const col = ((a / TAU + 1) % 1) * cols, row = rows * v;
      const i = Math.floor(col), j = Math.floor(row), x = col - i, y = row - j;
      const index = j * stride + 3 * i, p = sleeveMesh.positions;
      const normal = [side * S2 * Math.cos(a), S2 * Math.cos(a), Math.sin(a)];
      return normal.map((n, k) => {
        const o = index + k;
        const base = x + y <= 1
          ? p[o] * (1 - x - y) + p[o + 3] * x + p[o + stride] * y
          : p[o + stride + 3] * (x + y - 1) + p[o + 3] * (1 - y) + p[o + stride] * (1 - x);
        return base + relief * n;
      });
    };
    const welt = (at, mark = 1, width = 10) => {
      const panel = grid(26, width, at, side > 0);
      for (let i = 3; i < panel.data.length; i += 4) panel.data[i] = mark;
      dark.push(panel);
    };
    // A sloping welt rolls from the back of the shoulder towards the
    // jacket's front seam. Only the right one opens into a zip pocket.
    const pocketSide = side < 0;
    const path = (u, t, lift = 0) => {
      const w = (.15 + (pocketSide ? .57 : .32) * Math.pow(Math.sin(Math.PI * t), .65));
      const a = -.27 + 1.97 * t + .03 * Math.sin(Math.PI * t) + w * (u - .5);
      const v = .198 + (pocketSide ? .408 : .366) * t;
      const roll = .0017 + .0028 * Math.sin(Math.PI * u) * Math.sin(Math.PI * t);
      return onSleeve(a, v, roll + lift);
    };
    welt(path);
    if (pocketSide) {
      welt((u, v) => path(.32 + .36 * u, .31 + .49 * v, .0011), 2, 4);
      for (const u of [.31, .69]) {
        const rail = Array.from({length: 17}, (_, i) => path(u, .31 + .49 * i / 16, .0017));
        metal.push(tube(rail, .0012, 5));
      }
      // The cut-out pull lies along the sleeve, with a bevel at the tip.
      metal.push(tube([[.22,.342],[.78,.342],[.78,.377],[.22,.377],[.22,.342]]
        .map(([u, v]) => path(u, v, .0034)), .0021));
      metal.push(tube([[.48,.365],[.52,.423],[.23,.487],[.08,.481],[-.01,.452],[.31,.379],[.48,.365]]
        .map(([u, v]) => path(u, v, .0054)), .0017));
    }
    add('leather-sleeve-cuff-' + suffix, grid(4, 28, (u, v) => {
      const t = 0.460 + v * 0.023, a = u * TAU, r = Math.max(0.0288, armR(t, a) + 0.0052) + (v > 0.85 ? 0.001 : 0);
      return [shoulder.x + side * S2 * (t + Math.cos(a) * r), shoulder.y - S2 * t + S2 * Math.cos(a) * r, shoulder.z + Math.sin(a) * r];
    }, side > 0));
    const zip = [];
    for (let i = 0; i <= 24; i++) { const y = Y0 + (Y1 - Y0) * (i / 24) * 0.72, g = rowAt(y)[4], p = jp(y, side > 0 ? g : TAU - g); p[2] += 0.0026; zip.push(p); }
    metal.push(tube(zip, 0.0017));
    const p = zip[1]; metal.push(tube([[p[0], p[1], p[2] + 0.002], [p[0] + side * 0.003, p[1] - 0.014, p[2] + 0.005], [p[0] - side * 0.003, p[1] - 0.014, p[2] + 0.005], [p[0], p[1], p[2] + 0.002]], 0.0016));
    // a slanted welt pocket, lying on the jacket's own front
    const pocket = [];
    for (let i = 0; i <= 12; i++) {
      const y = HEM + 0.02 + i / 12 * 0.05, x = side * (0.084 + i / 12 * 0.03), row = rowAt(y), a = Math.asin(Math.min(0.999, Math.abs(x) / row[1]));
      const q = jp(y, side > 0 ? a : TAU - a); pocket.push([q[0], q[1], q[2] + 0.0025]);
    }
    dark.push(tube(pocket, 0.004)); metal.push(tube(pocket.map((q) => [q[0], q[1], q[2] + 0.0018]), 0.0011));
  }
  add('leather-jacket-pocket-welts', merge(dark), 3);
  add('leather-jacket-silver-zips', merge(metal), 2);
  // ---- the hot pants: welt pockets behind, the pocket openings in front, loops, a button
  for (const side of [1, -1]) {
    add('denim-rear-pocket-' + side, grid(15, 16, (u, v) => {
      const x = side * (0.086 + (u * 2 - 1) * 0.04 * (1 - v * 0.07)), y = 1.022 - v * 0.041 - 0.010 * (u - 0.5);
      return [x, y, surfaceZ(sdf, x, y, -1)];
    }, side < 0), 1);
    const opening = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20, x = side * (0.058 + 0.088 * t), y = 1.072 - 0.065 * t - 0.008 * Math.sin(t * Math.PI); opening.push([x, y, surfaceZ(sdf, x, y, 1)]); }
    add('denim-front-pocket-' + side, tube(opening, 0.0023), 1);
  }
  const loops = [];
  for (const a of [0.38, -0.38, 1.42, -1.42, 2.60, -2.60]) {
    const side = Math.cos(a) > 0 ? 1 : -1;
    loops.push(grid(7, 3, (u, v) => radialPoint(sdf, 1.070 + v * 0.047, a + (u - 0.5) * 0.085, 0.003 + 0.0015 * Math.sin(v * Math.PI)), side > 0));
  }
  add('denim-belt-loops', merge(loops), 1);
  const button = [], bz = surfaceZ(sdf, 0, 1.094, 1) + 0.002;
  for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU; button.push([Math.cos(a) * 0.0042, 1.094 + Math.sin(a) * 0.0042, bz]); }
  add('denim-waist-button', tube(button, 0.0016), 2);
  // the turned hems, round the outside of each thigh
  for (const side of [1, -1]) {
    add('denim-rolled-hem-' + side, grid(6, 48, (u, v) => {
      const a = -Math.PI * 0.55 + u * Math.PI * 1.10, dir = [side * Math.cos(a), Math.sin(a)], cx = side * 0.098, cz = -0.012;
      let y = SHORTS.hem + 0.012, r = 0.1;
      for (let pass = 0; pass < 3; pass++) {
        const x = cx + dir[0] * r, z = cz + dir[1] * r;
        y = shortHem(x, z) + 0.001 + v * 0.012;
        let outside = 0.19, inside = 0;
        for (let k = 0; k < 16; k++) { const mid = (inside + outside) * 0.5; if (sdf.eval(cx + dir[0] * mid, y, cz + dir[1] * mid) > 0) outside = mid; else inside = mid; }
        r = (inside + outside) * 0.5;
      }
      r += 0.0012 + 0.0010 * Math.sin(v * Math.PI);
      return [cx + dir[0] * r, y, cz + dir[1] * r];
    }, side < 0), 4);
  }
  // a narrow leather belt with its buckle, a slanted tab at the waist, and the one strap round her left thigh
  add('denim-leather-belt', grid(4, 96, (u, v) => radialPoint(sdf, 1.083 + v * 0.024, u * TAU, 0.004)), 3);
  add('shorts-angled-waist-tab', grid(5, 40, (u, v) => { const a = -0.85 + u * 1.58, y = 1.055 + 0.026 * Math.sin(a + 0.25) + (v - 0.5) * 0.015; return radialPoint(sdf, y, a, 0.0075); }), 3);
  const thighAt = (side, y, a, margin) => {      // (as thighPoint, about the middle of this figure's thigh)
    const dx = Math.cos(a), dz = Math.sin(a), cx = side * 0.1, cz = -0.012;
    let inside = 0, outside = 0.2;
    for (let i = 1; i <= 100; i++) { const r = i * 0.002; if (sdf.eval(cx + dx * r, y, cz + dz * r) >= 0) { outside = r; break; } inside = r; }
    for (let i = 0; i < 15; i++) { const r = (inside + outside) * 0.5; if (sdf.eval(cx + dx * r, y, cz + dz * r) >= 0) outside = r; else inside = r; }
    const r = (inside + outside) * 0.5 + margin; return [cx + dx * r, y, cz + dz * r];
  };
  add('shorts-single-thigh-strap', grid(4, 80, (u, v) => thighAt(1, SHORTS.strap + (v - 0.5) * 0.014, u * TAU, 0.0016)), 3);
  const hardware = [], stitches = [];
  const buckleZ = surfaceZ(sdf, 0, 1.095, 1) + 0.008;
  hardware.push(tube([[-0.018, 1.083, buckleZ], [-0.018, 1.109, buckleZ], [0.018, 1.109, buckleZ], [0.018, 1.083, buckleZ], [-0.018, 1.083, buckleZ]], 0.0023));
  hardware.push(tube([[0, 1.095, buckleZ + 0.002], [0.018, 1.095, buckleZ + 0.002]], 0.0014));
  for (const side of [1, -1]) {
    for (const [x, y] of [[0.058, 1.070], [0.144, 1.010], [0.05, 1.010], [0.134, 1.005]]) {
      const px = side * x, z2 = surfaceZ(sdf, px, y, 1) + 0.0015, ring = [];
      for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU; ring.push([px + 0.0027 * Math.cos(a), y + 0.0027 * Math.sin(a), z2]); }
      hardware.push(tube(ring, 0.0011, 5));
    }
    // three eyelets down the side, laced
    for (let k = 0; k < 3; k++) {
      const y = 0.955 + k * 0.024, a = side * Math.PI * 0.44, p = radialPoint(sdf, y, a, 0.0055), ring = [];
      for (let i = 0; i <= 12; i++) { const f = i / 12 * TAU; ring.push([p[0] + side * 0.0015 * Math.sin(f), y + 0.005 * Math.sin(f), p[2] + 0.005 * Math.cos(f)]); }
      hardware.push(tube(ring, 0.0012, 5));
      if (k < 2) { const q = radialPoint(sdf, y + 0.024, a, 0.0055); stitches.push(tube([[p[0], y, p[2]], [q[0], y + 0.024, q[2]]], 0.0013, 5)); }
    }
    const seam = [];
    for (let k = 0; k <= 32; k++) { const t = k / 32, x = side * (0.047 + 0.078 * t), y = 1.017 - 0.010 * (t - 0.5); seam.push([x, y, surfaceZ(sdf, x, y, -1) - 0.002]); }
    stitches.push(tube(seam, 0.0010, 5));
  }
  // a split clasp on the waist tab and on the strap
  for (const [cx, cy, hw, hh, thigh] of [[0.048, 1.066, 0.012, 0.011, 0], [0.1, SHORTS.strap, 0.010, 0.009, 1]]) {
    const zz = (thigh ? thighAt(1, cy, Math.PI / 2, 0.0016)[2] : surfaceZ(sdf, cx, cy, 1)) + 0.005;
    hardware.push(tube([[cx - hw, cy - hh, zz], [cx - hw, cy + hh, zz], [cx + hw, cy + hh, zz], [cx + hw, cy - hh, zz], [cx - hw, cy - hh, zz]], 0.0018));
    hardware.push(tube([[cx - 0.002, cy - hh, zz + 0.001], [cx + 0.002, cy + hh, zz + 0.001]], 0.0011));
  }
  // a crescent stitched on one pocket: a small motif, not a logo
  const crescent = [];
  for (let k = 0; k <= 26; k++) { const a = -1.15 + k / 26 * 4.70, x = -0.108 + 0.014 * Math.cos(a), y = 0.978 + 0.018 * Math.sin(a); crescent.push([x, y, surfaceZ(sdf, x, y, 1) + 0.0025]); }
  stitches.push(tube(crescent, 0.00115, 5));
  for (const [cx, cy, size] of [[-0.08, 0.987, 0.006], [-0.1, 1.009, 0.0035]]) {
    const points = [[cx, cy + size], [cx + size * 0.45, cy], [cx, cy - size], [cx - size * 0.45, cy], [cx, cy + size]];
    hardware.push(tube(points.map(([x, y]) => [x, y, surfaceZ(sdf, x, y, 1) + 0.003]), 0.0011, 5));
  }
  // a chain of links from the belt to the side pocket, on her right
  for (let k = 0; k < 22; k++) {
    const t = k / 21, a = 0.43 + t * 1.36, y = 1.089 - 0.095 * Math.sin(t * Math.PI), p = radialPoint(sdf, y, a, 0.012), points = [];
    const tangent = new THREE.Vector3(Math.cos(a) * 0.16, -0.095 * Math.PI * Math.cos(t * Math.PI), -Math.sin(a) * 0.16).normalize();
    const sideAxis = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    if (k % 2) sideAxis.crossVectors(tangent, sideAxis).normalize();
    for (let j = 0; j <= 12; j++) { const f = j / 12 * TAU; points.push(p.map((val, i) => val + tangent.getComponent(i) * 0.0065 * Math.cos(f) + sideAxis.getComponent(i) * 0.0037 * Math.sin(f))); }
    hardware.push(tube(points, 0.0010, 5));
  }
  add('denim-silver-buckle-rivets-and-chain', merge(hardware), 2);
  add('denim-copper-embroidery-and-lacing', merge(stitches), 5);
  return layers;
}
