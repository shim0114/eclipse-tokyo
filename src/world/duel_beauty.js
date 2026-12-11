// The look of the four new duel locations: light, reflection, atmosphere.
// The architecture is built elsewhere (duel_otherworlds.js, duel_scenery.js, duel_landmarks.js); this pass gives each place its
// lighting design. Rules kept from the combat contract:
//   - nothing red and nothing pure white lies under the fighters (red = an unblockable warning, white = a parry glint);
//   - the playable disc stays readable: the strong light lives at the rim and beyond, the floor only reflects it;
//   - every effect is a few draw calls and costs no CPU per particle (motion is in the vertex shader).
import { GU } from '../char/toon.js';
import { KU, KIT_GLSL, registerMat, hex3 } from './realkit.js';
import { NeonLines } from './kit_neon.js';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const NOISE = /* glsl */`
float bh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bh(i), bh(i + vec2(1.0, 0.0)), f.x), mix(bh(i + vec2(0.0, 1.0)), bh(i + vec2(1.0, 1.0)), f.x), f.y); }
float bfbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * bn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
`;

// ------------------------------------------------------------------ particles: one draw call, all motion in the shader
// mode 0 rise (embers, droplets), 1 drift (dust in light), 2 fall (shards), 3 orbit (stars round the arena)
function particles(kit, o) {
  const q = kit.q.tex >= 1 ? 1 : (kit.q.lights >= 8 ? 0.6 : 0.4);
  const n = Math.max(24, Math.round(o.count * q));
  const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = kit.rnd(TAU), r = o.r0 + (o.r1 - o.r0) * Math.sqrt(kit.rnd());
    const sector = o.sector ? o.sector[0] + kit.rnd(o.sector[1]) : a;
    pos[i * 3] = Math.sin(sector) * r + (o.cx || 0); pos[i * 3 + 1] = kit.rnd(o.y0, o.y1); pos[i * 3 + 2] = Math.cos(sector) * r + (o.cz || 0);
    seed[i * 4] = kit.rnd(); seed[i * 4 + 1] = kit.rnd(); seed[i * 4 + 2] = kit.rnd(); seed[i * 4 + 3] = kit.rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const u = {
    uTime: KU.uTime, uPx: KU.uPx, uFogDensity: KU.uFogDensity,
    uCol: { value: new THREE.Vector3(...o.col) }, uCol2: { value: new THREE.Vector3(...(o.col2 || o.col)) },
    uSize: { value: o.size || 0.05 }, uRise: { value: o.rise || 0.6 }, uSway: { value: o.sway || 0.4 },
    uY0: { value: o.y0 }, uH: { value: o.y1 - o.y0 }, uMode: { value: o.mode || 0 }, uGain: { value: 1 },
    uTw: { value: o.twinkle === undefined ? 1 : o.twinkle },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`attribute vec4 aSeed; uniform float uTime, uPx, uFogDensity, uSize, uRise, uSway, uY0, uH, uMode, uGain, uTw;
      uniform vec3 uCol, uCol2; varying vec3 vC; varying float vSharp;
      void main(){
        vec3 p = position; float t = uTime * (0.55 + aSeed.x * 0.9); float life = 1.0;
        if (uMode < 0.5) {
          float y = mod(position.y - uY0 + t * uRise, uH); p.y = uY0 + y; float k = y / uH;
          life = smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(0.55, 1.0, k));
          p.x += sin(t * 0.9 + aSeed.y * 6.283) * uSway + sin(t * 2.7 + aSeed.z * 9.0) * uSway * 0.35;
          p.z += cos(t * 0.8 + aSeed.z * 6.283) * uSway;
        } else if (uMode < 1.5) {
          p += vec3(sin(t * 0.31 + aSeed.y * 6.283), sin(t * 0.23 + aSeed.w * 6.283) * 0.45, cos(t * 0.27 + aSeed.z * 6.283)) * uSway;
        } else if (uMode < 2.5) {
          float y = mod(uY0 + uH - position.y + t * uRise, uH); p.y = uY0 + uH - y; float k = y / uH;
          life = smoothstep(0.0, 0.1, k) * (1.0 - smoothstep(0.75, 1.0, k));
          p.x += sin(t * 1.3 + aSeed.y * 6.283) * uSway; p.z += cos(t * 1.1 + aSeed.z * 6.283) * uSway;
        } else {
          float r = length(position.xz), a = atan(position.z, position.x) + t * uRise / max(r, 1.0);
          p.x = cos(a) * r; p.z = sin(a) * r; p.y += sin(t * 0.5 + aSeed.y * 6.283) * uSway;
        }
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float d = max(-mv.z, 0.3);
        float tw = mix(1.0, 0.45 + 0.55 * sin(uTime * (2.5 + aSeed.w * 6.0) + aSeed.x * 40.0), uTw);
        float px = uSize * (0.55 + aSeed.w * 0.9) * uPx / d;
        float ps = clamp(px, 1.5, 22.0);
        vSharp = clamp(px / 3.0, 0.0, 1.0);
        vC = mix(uCol, uCol2, aSeed.z) * max(tw, 0.0) * life * uGain * exp(-uFogDensity * d * 0.5) * min(1.0, px * px / (ps * ps) + 0.25);
        gl_PointSize = ps; }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vC; varying float vSharp;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0;
        float a = exp(-r * r * mix(3.0, 7.0, vSharp)) * smoothstep(1.0, 0.7, r);
        gl_FragColor = vec4(vC * a, 1.0); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 7; pts.name = 'duel-particles';
  kit.root.add(pts); kit.fx.push(pts);
  return { mesh: pts, u };
}

// ------------------------------------------------------------------ an emissive shader surface that shares the kit's fog
function emissive(kit, geometry, fragmentBody, extra = {}, o = {}, o2 = {}) {
  o = Object.assign({}, o, o2);
  const u = Object.assign({}, KU, extra);
  const mat = registerMat(new THREE.ShaderMaterial({
    uniforms: u, transparent: !!o.blend, depthWrite: !o.blend, side: o.side || THREE.FrontSide,
    blending: o.blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending, extensions: { derivatives: true },
    vertexShader: /* glsl */`varying vec3 vW, vN; varying vec2 vUv;
      void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vW = p.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vW, vN; varying vec2 vUv;
      ${KIT_GLSL}
      ${NOISE}
      ${o.uniforms || ''}
      void main(){ ${fragmentBody} }`,
  }));
  const mesh = new THREE.Mesh(geometry, mat); mesh.frustumCulled = false;
  if (o.order !== undefined) mesh.renderOrder = o.order;
  if (o.fx) kit.fx.push(mesh);
  kit.root.add(mesh);
  return { mesh, u };
}

// a faceted crystal: a hexagonal prism with a pointed crown, leaning out of the ground
function crystalGeometry(r, h, lean, yaw, x, y, z, tip = 0.35) {
  const g = new THREE.CylinderGeometry(r * 0.82, r, h, 6, 1, false);
  g.translate(0, h / 2, 0);
  const crown = new THREE.ConeGeometry(r * 0.82, h * tip, 6, 1, false);
  crown.translate(0, h + h * tip / 2, 0);
  const merged = mergeGeometries([g, crown]); g.dispose(); crown.dispose();
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean, yaw, lean * 0.4, 'YXZ'));
  m.setPosition(x, y, z); merged.applyMatrix4(m);
  return merged.toNonIndexed();
}
function mergeGeometries(list) {
  let count = 0; for (const g of list) count += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2); let o = 0;
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++, o++) {
      pos[o * 3] = p.getX(i); pos[o * 3 + 1] = p.getY(i); pos[o * 3 + 2] = p.getZ(i);
      nor[o * 3] = n.getX(i); nor[o * 3 + 1] = n.getY(i); nor[o * 3 + 2] = n.getZ(i);
      if (t) { uv[o * 2] = t.getX(i); uv[o * 2 + 1] = t.getY(i); }
    }
    if (g !== g0) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
function flatNormals(g) { g.computeVertexNormals(); return g; }

// a point given in a combat landmark's own frame (duel_combat_landmarks.js), for each of the eight
function atLandmarks(kit, local, fn) {
  for (const g of kit.combatLandmarks || []) { g.updateMatrix(); const p = new THREE.Vector3(...local).applyMatrix4(g.matrix); fn(p, g); }
}

// ================================================================== 1 · 黒焔の煉獄 — molten moat, crimson crystal, embers
function purgatory(kit, st) {
  // the furnace fires keep their shape but not their glare: the light of this place is the moat and the crystal
  for (const L of kit.lights) if (L.c[0] > 0.8 && L.c[2] < 0.12) L.i *= 0.55;
  Object.assign(kit.mood, { zen: 0x050206, hor: 0x2b0e12, glow: 0x642114, ambSky: [0.045, 0.026, 0.04], ambGnd: [0.07, 0.03, 0.02], expo: 1.04, fog: 0.0042, wet: 1.0, mist: 0.012, mistCol: 0x2a0d0a });
  // the moat: slow molten rock round the arena, crusted, brightening where it flows
  const ring = new THREE.RingGeometry(19.0, 27.5, 160, 6); ring.rotateX(-Math.PI / 2); ring.translate(0, -0.42, 0);
  const lava = emissive(kit, ring, /* glsl */`
    vec2 p = vW.xz; float r = length(p), a = atan(p.y, p.x);
    vec2 q = vec2(a * 9.0 + uTime * 0.035, r * 0.75 - uTime * 0.16);
    float n = bfbm(q), n2 = bfbm(q * 2.3 + vec2(uTime * 0.05, 3.1));
    float crust = smoothstep(0.42, 0.62, n + 0.15 * n2);
    float hot = pow(clamp(1.0 - crust, 0.0, 1.0), 1.6) * (0.75 + 0.5 * n2);
    vec3 molten = mix(vec3(1.05, 0.24, 0.04), vec3(1.9, 0.9, 0.24), smoothstep(0.35, 0.9, n2)) * hot * uHeat;
    vec3 crustCol = vec3(0.035, 0.02, 0.022) * (0.6 + 0.8 * n) + vec3(0.25, 0.05, 0.01) * smoothstep(0.62, 0.48, n) * uHeat;
    vec3 col = mix(molten, crustCol, crust);
    float edge = smoothstep(19.0, 19.6, r) * (1.0 - smoothstep(26.0, 27.5, r));
    col *= edge; col += vec3(0.7, 0.17, 0.03) * (1.0 - smoothstep(19.0, 19.9, r)) * uHeat * 0.7;
    gl_FragColor = vec4(kitFog(col, vW), 1.0);`,
  { uHeat: { value: 1 } }, {}, { uniforms: 'uniform float uHeat;' });
  // the rim glow it throws on the polished floor (and on the fighters' outlines through the rims)
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; kit.light(Math.sin(a) * 20.5, 0.6, Math.cos(a) * 20.5, 0xff7a2a, 55, 16, { key: 2, bake: false }); }
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16; kit.glow([Math.sin(a) * 21, 0.2, Math.cos(a) * 21], 0xc84a18, 2.0, 0, 2); }

  // crimson crystal: great clusters beyond the moat, lit from inside
  // crimson crystal breaking out of the molten moat between the furnaces, lit from inside
  const geos = [], spots = [];
  for (let i = 0; i < 8; i++) { const a = (i + 0.63) * TAU / 8, r = 22.6 + (i % 2) * 1.3; spots.push([Math.sin(a) * r, Math.cos(a) * r, i % 3 === 0 ? 0.78 : 0.58]); }
  // and a little crimson crystal breaking out at the foot of each grave of swords
  atLandmarks(kit, [1.0, -0.6, 1.1], (p, g) => { for (let i = 0; i < 3; i++) geos.push(crystalGeometry(kit.rnd(0.22, 0.4), kit.rnd(1.2, 2.6), kit.rnd(0.2, 0.6), g.rotation.y + kit.rnd(-1.2, 1.2), p.x + kit.rnd(-0.7, 0.7), p.y, p.z + kit.rnd(-0.7, 0.7), 0.35)); });
  for (const [x, z, s] of spots) {
    const k = 3 + Math.floor(kit.rnd(3)), out = Math.atan2(x, z);
    for (let i = 0; i < k + 2; i++) {
      const h = s * kit.rnd(i === 0 ? 9 : 3.5, i === 0 ? 14 : 8), r = s * kit.rnd(0.7, 1.6);
      const lean = (i ? kit.rnd(0.15, 0.55) : kit.rnd(0.05, 0.2));
      geos.push(crystalGeometry(r, h, lean, out + kit.rnd(-0.9, 0.9), x + kit.rnd(-2.2, 2.2) * s, -1.0, z + kit.rnd(-2.2, 2.2) * s, kit.rnd(0.25, 0.42)));
    }
    kit.glow([x, 5 * s, z], 0xd83a74, 3.2 * s, 0, 3);
  }
  for (let i = 0; i < 3; i++) { const [x, z] = spots[i * 3]; kit.light(x * 0.9, 4, z * 0.9, 0xff3f78, 55, 20, { key: 2, bake: false }); }
  const crystals = mergeGeometries(geos); geos.forEach((g) => g.dispose()); flatNormals(crystals);
  const crystal = emissive(kit, crystals, /* glsl */`
    vec3 N = normalize(vN), Vd = normalize(cameraPosition - vW); float f = 1.0 - abs(dot(N, Vd));
    float facet = 0.55 + 0.45 * abs(dot(N, normalize(vec3(0.3, 0.8, -0.4))));
    float inner = pow(1.0 - f, 2.0);
    float vein = smoothstep(0.62, 0.9, bn(vW.xy * 0.35 + vW.zy * 0.21 + uTime * 0.04));
    float pulse = 0.85 + 0.15 * sin(uTime * 1.1 + vW.y * 0.4);
    vec3 deep = vec3(0.32, 0.015, 0.09), glow = vec3(1.9, 0.22, 0.62), hotc = vec3(2.6, 1.1, 1.4);
    vec3 col = mix(deep, glow, inner * 0.55 + vein * 0.5) * facet * pulse * uGlow;
    col += hotc * pow(f, 4.0) * 0.9 * uGlow;
    col += kitSky(reflect(-Vd, N)) * 0.25;
    gl_FragColor = vec4(kitFog(col, vW), 1.0);`, { uGlow: { value: 1 } }, {}, { uniforms: 'uniform float uGlow;' });

  // embers rising off the moat, ash drifting through the light, and a few crystal motes near the fighters
  const embers = particles(kit, { count: 900, r0: 17, r1: 34, y0: -0.3, y1: 16, mode: 0, rise: 1.1, sway: 0.9, size: 0.07, col: [2.4, 0.9, 0.2], col2: [2.6, 1.6, 0.5] });
  const ash = particles(kit, { count: 260, r0: 6, r1: 30, y0: 0.2, y1: 10, mode: 2, rise: 0.25, sway: 0.7, size: 0.05, col: [0.5, 0.36, 0.33], col2: [0.85, 0.5, 0.4], twinkle: 0.3 });
  const motes = particles(kit, { count: 120, r0: 9, r1: 17, y0: 0.4, y1: 4.5, mode: 1, sway: 0.8, size: 0.045, col: [1.4, 0.3, 0.55], col2: [1.8, 0.7, 0.9] });
  // heat shafts falling through the broken vault
  for (const [x, z, k] of [[-9, 26, 1], [11, 30, 0.8], [0, -30, 0.6]]) kit.cones.add([x * 0.4, 46, z * 0.4], [x / 46, -1, z / 46], 52, 8, [1.0, 0.42, 0.18], 0.06 * k, 16);

  st.beautyFloor = { gloss: 0.85, dark: 0.55, glow: [1.6, 0.62, 0.32], glowK: 0.42, f0: 0.1, rough: 0.75 };
  // the molten fullers of the planted swords (duel_combat_landmarks.js) throw a little light on the moat
  atLandmarks(kit, [-0.2, 2.9, 0.4], (p) => kit.glow([p.x, p.y, p.z], 0xff8a3a, 1.5, 0, 2));
  st.rims = { key: [1.04, 0.86, 0.82], rim: [1.2, 0.32, 0.52], rim2: [1.05, 0.55, 0.22], shade: [0.55, 0.45, 0.62] };
  return {
    update(dt, t, phase) { lava.u.uHeat.value = 1 + 0.18 * phase + 0.06 * Math.sin(t * 0.9); crystal.u.uGlow.value = 1 + 0.2 * phase; embers.u.uGain.value = 1 + 0.35 * phase; },
  };
}

// ================================================================== 2 · 透晶都市 — a city of glass over still water
function glass(kit, st) {
  Object.assign(kit.mood, { zen: 0x020611, hor: 0x0a2534, glow: 0x0f3c4c, ambSky: [0.028, 0.05, 0.07], ambGnd: [0.016, 0.03, 0.04], expo: 1.06, fog: 0.0033, wet: 1.0, mist: 0.008, mistCol: 0x0a2733 });
  // aurora: two moving curtains far above the towers
  const band = new THREE.CylinderGeometry(190, 190, 90, 128, 1, true); band.translate(0, 70, 0);
  const aurora = emissive(kit, band, /* glsl */`
    float a = atan(vW.z, vW.x), y = (vW.y - 25.0) / 90.0;
    float curtain = bfbm(vec2(a * 6.0 + uTime * 0.03, uTime * 0.05)) ;
    float folds = 0.5 + 0.5 * sin(a * 38.0 + curtain * 9.0 + uTime * 0.15);
    float shape = smoothstep(0.0, 0.25, y) * (1.0 - smoothstep(0.35, 1.0, y)) * smoothstep(0.35, 0.75, curtain);
    vec3 col = mix(vec3(0.05, 0.9, 0.7), vec3(0.45, 0.25, 1.1), smoothstep(0.2, 0.8, y)) * shape * (0.45 + 0.55 * folds) * uAur;
    gl_FragColor = vec4(col * 0.55, 1.0);`, { uAur: { value: 1 } }, { blend: 'add', side: THREE.BackSide, order: 95 }, { uniforms: 'uniform float uAur;' });
  // glass spires: prisms of tinted glass with light running up their edges
  const lines = new NeonLines(), prisms = [];
  for (let i = 0; i < 14; i++) {
    const a = (i + 0.5) * TAU / 14 + kit.rnd(-0.12, 0.12), r = kit.rnd(34, 62), x = Math.sin(a) * r, z = Math.cos(a) * r;
    const h = kit.rnd(18, 58), w = kit.rnd(2.5, 5.5), yaw = kit.rnd(TAU);
    if (kit.approach && z < -20 && Math.abs(x) < 20) continue;      // (none stands in the gate)
    const g = new THREE.CylinderGeometry(w * 0.55, w, h, 4, 1, true); g.rotateY(yaw); g.translate(x, h / 2 - 1, z); prisms.push(g);
    (st.spires = st.spires || []).push({ x, z, top: h - 1, w: w * 0.55, yaw });
    for (let k = 0; k < 4; k++) {
      const f = yaw + k * Math.PI / 2, sx = Math.sin(f), sz = Math.cos(f);
      lines.line([[x + sx * w, -1, z + sz * w], [x + sx * w * 0.55, h - 1, z + sz * w * 0.55]], { col: k % 2 ? 0x76fff2 : 0xc9f4ff, r: 0.05, gain: 1.1, mode: k === 0 ? 3 : 0, speed: 0.5, dash: 6 });
    }
    lines.line([0, 1, 2, 3].map((k) => { const f = yaw + k * Math.PI / 2; return [x + Math.sin(f) * w * 0.55, h - 1, z + Math.cos(f) * w * 0.55]; }), { col: 0xc9f4ff, r: 0.05, gain: 1.0, closed: true });
    kit.glow([x, h, z], 0x8af3ff, 2.2, 0, 2);
  }
  const prismGeo = mergeGeometries(prisms); prisms.forEach((g) => g.dispose());
  const spireFx = emissive(kit, prismGeo, /* glsl */`
    vec3 N = normalize(vN), Vd = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(N, Vd)), 3.0);
    vec3 refl = kitSky(reflect(-Vd, N));
    float floors = smoothstep(0.92, 1.0, fract(vW.y * 0.33)) * 0.6;
    float lit = step(0.72, bh(floor(vec2(vW.y * 0.33, atan(vW.z, vW.x) * 40.0)))) * 0.5;
    vec3 col = vec3(0.02, 0.07, 0.09) + refl * 0.8 + vec3(0.25, 0.9, 1.0) * (f * 0.7 + floors * 0.25 + lit * 0.35);
    gl_FragColor = vec4(kitFog(col, vW), 0.55 + f * 0.4);`, {}, { blend: 'alpha', side: THREE.DoubleSide, order: 3 });
  spireFx.mesh.name = 'glass-spires';
  const lineMesh = lines.build(); kit.root.add(lineMesh);
  // (no rings of light on the water: the lines of this place are straight — blades of light, the screens' frames)
  const ringLines = new NeonLines();
  // blades of light standing in the water between the barrier and the gates
  for (let i = 0; i < 20; i++) {
    const a = (i + 0.5) * TAU / 20, r = 20.5 + (i % 3) * 0.8, h = 4.5 + (i % 4) * 1.6, x = Math.sin(a) * r, z = Math.cos(a) * r;
    ringLines.line([[x, -0.4, z], [x, h, z]], { col: i % 2 ? 0x6ff7ea : 0xbfeaff, r: 0.045, gain: 1.2, mode: 3, speed: 0.6 + (i % 3) * 0.2, dash: 2.2 });
    kit.glow([x, h + 0.2, z], 0x9ef6ff, 0.9, 0, 2);
  }
  kit.root.add(ringLines.build());
  atLandmarks(kit, [0, 3.2, 0.5], (p) => kit.glow([p.x, p.y, p.z], 0x7ff0ff, 1.6, 0, 2));
  // moon halo and moonlight
  kit.glow([-110, 100, 90], 0xbdf2ff, 70, 0, 8);
  for (const [x, z] of [[-14, 8], [10, -12], [4, 16]]) kit.cones.add([x - 40, 70, z + 40], [40 - x * 0, -70, -40], 82, 7, [0.55, 0.9, 1.0], 0.045, 16);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.2; kit.light(Math.sin(a) * 19, 1.2, Math.cos(a) * 19, i % 2 ? 0x46e6d8 : 0x7fb6ff, 40, 15, { key: 2, bake: false }); }
  const drops = particles(kit, { count: 520, r0: 3, r1: 30, y0: 0.0, y1: 9, mode: 0, rise: 0.22, sway: 0.25, size: 0.045, col: [0.55, 1.6, 1.8], col2: [1.3, 1.9, 2.0] });
  const sparks = particles(kit, { count: 220, r0: 16, r1: 45, y0: 2, y1: 30, mode: 1, sway: 1.5, size: 0.08, col: [0.4, 1.0, 1.2], col2: [0.9, 0.8, 1.6] });
  st.beautyFloor = { gloss: 1.0, dark: 0.36, glow: [0.35, 1.45, 1.6], glowK: 0.45, f0: 0.28, rough: 0.18, ripple: 1 };
  st.rims = { key: [0.9, 0.98, 1.08], rim: [0.3, 1.05, 1.0], rim2: [0.62, 0.55, 1.15], shade: [0.5, 0.58, 0.74] };
  return { update(dt, t, phase) { aurora.u.uAur.value = 1 + 0.35 * phase; drops.u.uGain.value = 1 + 0.3 * phase; sparks.u.uGain.value = 1 + 0.5 * phase; } };
}

// ================================================================== 3 · 白灰の廃城 — a fallen castle hall in a winter forest, a storm over it
// The pale stone castle (duel_scenery.js) stays the subject: cold moonlight through what is left of its windows, white ash
// falling, fires still burning in the rubble, lightning in the clouds beyond the broken roof. The floor keeps its wet gloss.
function ruins(kit, st) {
  Object.assign(kit.mood, { zen: 0x050a14, hor: 0x1d2a36, glow: 0x223044, ambSky: [0.05, 0.06, 0.085], ambGnd: [0.03, 0.03, 0.04], expo: 1.12, fog: 0.0042, wet: 0.95, mist: 0.014, mistCol: 0x18222d });
  // what fell: two great vault ribs and a toppled pier lying where the roof came down, all outside the fighting circle
  const masonry = kit.batch('ruin-stone'), pale = { col: 0xb3b5ac, rough: 0.78, emis: 0.03 }, dark = { col: 0x6f7a76, rough: 0.86, emis: 0.02 };
  for (const [x, z, yaw, len, tiltZ] of [[-21.5, 9, 0.9, 11, 0.16], [20.5, -11, -0.7, 9.5, -0.12], [-6, 23.5, 1.45, 8, 0.08]]) {
    masonry.at(x, 0.55, z, yaw, 1, 0, tiltZ);
    for (let i = 0; i < 6; i++) { const t = i / 5, w = len / 6 * 0.96; masonry.box(-len / 2 + (i + 0.5) * len / 6, 0.12 * Math.sin(t * 3.1), 0, w, 1.05 - t * 0.2, 1.3, i % 2 ? dark : pale); }
    masonry.pop();
    for (let i = 0; i < 9; i++) { const a = kit.rnd(TAU), r = kit.rnd(1.2, 3.4), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (Math.hypot(px, pz) < 19.4) continue;
      const w = kit.rnd(0.5, 1.4), h = kit.rnd(0.35, 0.9); masonry.at(px, h * 0.45, pz, kit.rnd(TAU), 1, kit.rnd(-0.3, 0.3), kit.rnd(-0.3, 0.3)); masonry.box(0, 0, 0, w, h, kit.rnd(0.5, 1.2), kit.pick([pale, dark])); masonry.pop(); }
  }
  // moonlight: from high behind the rear shell, down through the broken ribs onto three pools on the floor
  const beams = [[[-14, 30, 30], [-6.5, 0, 4.5]], [[-4, 28, 36], [0.5, 0, -2.5]], [[8, 26, 33], [7, 0, 5]]];
  for (const [a, t] of beams) {
    const d = V(t[0] - a[0], t[1] - a[1], t[2] - a[2]), len = d.length(); d.normalize();
    kit.cones.add(a, [d.x, d.y, d.z], len * 1.05, 3.2, [0.55, 0.68, 0.95], 0.06, 16);
  }
  kit.light(-9, 26, 30, 0xb8cdf0, 120, 60, { key: 2, bake: false });
  // fires that have not gone out: in the rubble beyond the circle, never on the fighting floor
  // (on open ground between 19.5 and 22 m: seen from the fight, never inside the barrier)
  const fires = [[-16.2, -12.6], [17.4, 10.4], [-19.6, 9.2], [12.8, -16.8], [-6.4, -20.4], [-14.2, 15.6], [8.6, 19.6]];
  const flameGeo = [];
  for (const [x, z] of fires) {
    const h = 2.4 + kit.rnd(1.2), w = 1.05 + kit.rnd(0.5);
    for (const yaw of [0, Math.PI / 2]) { const g = new THREE.PlaneGeometry(w * 2, h, 1, 1); g.translate(0, h / 2, 0); g.rotateY(yaw + kit.rnd(0.4)); g.translate(x, 0.05, z); flameGeo.push(g); }
    kit.glow([x, 0.9, z], 0xff8a3c, 2.4, 0.6, 3);
  }
  const flameMerged = mergeGeometries(flameGeo); flameGeo.forEach((g) => g.dispose());
  const flames = emissive(kit, flameMerged, /* glsl */`
    vec2 c = vUv; float n = bfbm(vec2(c.x * 2.6 + vW.x * 0.7 + vW.z * 0.3, c.y * 1.8 - uTime * 2.3));
    float body = (1.0 - smoothstep(0.0, 0.5, abs(c.x - 0.5) * (1.3 + c.y * 1.9))) * (1.0 - c.y);
    float f = smoothstep(0.22, 0.72, body * (0.7 + 0.9 * n));
    vec3 col = mix(vec3(1.2, 0.26, 0.05), vec3(2.3, 1.25, 0.42), f * f) * f;
    gl_FragColor = vec4(col, 1.0);`, {}, { blend: 'add', side: THREE.DoubleSide, order: 8 });
  flames.mesh.name = 'castle-fires';
  const fireA = kit.light(-16.2, 1.6, -12.6, 0xff9248, 38, 12, { key: 1, bake: false }), fireB = kit.light(17.4, 1.6, 10.4, 0xff9248, 38, 12, { key: 1, bake: false });
  const embers = particles(kit, { count: 260, r0: 20, r1: 32, y0: 0.2, y1: 11, mode: 0, rise: 0.9, sway: 0.7, size: 0.04, col: [1.7, 0.62, 0.18], col2: [1.9, 1.0, 0.35], twinkle: 0.7 });
  // white ash, falling like the snow of the forest around the castle
  const ash = particles(kit, { count: 620, r0: 0, r1: 27, y0: 0, y1: 18, mode: 2, rise: 0.24, sway: 1.35, size: 0.048, col: [0.78, 0.8, 0.86], col2: [0.62, 0.64, 0.7], twinkle: 0.15 });
  const dust = particles(kit, { count: 260, r0: 0, r1: 20, y0: 0.2, y1: 12, mode: 1, sway: 1.0, size: 0.03, col: [0.55, 0.65, 0.95], col2: [0.9, 0.9, 1.0], twinkle: 0.4 });
  // lightning beyond the walls: a few fixed bolts, each shown only for the instant of its flash
  const bolts = [];
  for (let k = 0; k < 3; k++) {
    const ang = [-0.55, 0.35, 2.6][k], dist = [150, 170, 160][k], bx = Math.sin(ang) * dist, bz = Math.cos(ang) * dist, top = 112, bottom = 34;
    const pts = [[0, top, 0]]; let x = 0;
    for (let i = 1; i <= 14; i++) { x += kit.rnd(-1, 1) * 6; pts.push([x, top - (top - bottom) * i / 14, kit.rnd(-1, 1) * 3]); }
    const branch = [pts[5]]; let bxx = pts[5][0]; for (let i = 1; i <= 6; i++) { bxx += 4 + kit.rnd(4); branch.push([bxx, pts[5][1] - i * 5.5, kit.rnd(-1, 1) * 2]); }
    const pos = [], uv = [], idx = [];
    const ribbon = (list, w0) => {
      for (let i = 0; i < list.length; i++) {
        const [px, py, pz] = list[i], w = w0 * (1 - 0.6 * i / list.length), base = pos.length / 3;
        pos.push(px - w, py, pz, px + w, py, pz); uv.push(0, i / list.length, 1, i / list.length);
        if (i < list.length - 1) idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    };
    ribbon(pts, 1.5); ribbon(branch, 0.9);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.rotateY(Math.atan2(-bx, -bz) + Math.PI); g.translate(bx, 0, bz);
    const b = emissive(kit, g, /* glsl */`
      float core = 1.0 - abs(vUv.x - 0.5) * 2.0; core = pow(max(core, 0.0), 2.2);
      gl_FragColor = vec4(vec3(1.7, 1.6, 2.6) * core * uFlash, 1.0);`, { uFlash: { value: 0 } }, { blend: 'add', side: THREE.DoubleSide, order: 96 }, { uniforms: 'uniform float uFlash;' });
    b.mesh.visible = false; b.mesh.name = 'storm-bolt-' + k; bolts.push(b);
  }
  st.beautyFloor = { gloss: 0.8, dark: 0.55, glow: [0.5, 0.58, 0.82], glowK: 0.15, f0: 0.12, rough: 0.6, puddles: 1, poolKind: 1,
    pools: [[-6.5, 4.5, 4.4, 1.0, 0.42, 0.56, 0.95], [0.5, -2.5, 4.0, 0.9, 0.42, 0.56, 0.95], [7, 5, 3.8, 0.85, 0.42, 0.56, 0.95]] };
  st.rims = { key: [0.86, 0.92, 1.08], rim: [0.6, 0.68, 1.12], rim2: [1.12, 0.62, 0.32], shade: [0.46, 0.5, 0.68] };
  const g0 = new THREE.Color(kit.mood.glow), bolt = kit.light(0, 40, 60, 0xc9c6ff, 170, 110, { key: 3, bake: false }); bolt.on = 0;
  let flash = 0, next = 3, which = 0, rumble = -1;
  return {
    update(dt, t, phase) {
      // the storm grows with her: rare in the dress, frequent in the armour, constant over the dragon
      next -= dt; if (kit.forceFlash) { kit.forceFlash = false; next = 0; }
      if (next <= 0) { flash = 1; which = (which + 1 + (Math.random() * 2 | 0)) % bolts.length; next = [7, 4.5, 2.6][phase] + Math.random() * [6, 4, 2.5][phase]; rumble = 0.35 + Math.random() * 0.5; }
      if (rumble > 0) { rumble -= dt; if (rumble <= 0) kit.G?.audio?.sfx?.('bigExplode', 0.16 + 0.06 * phase, 0.32); }
      flash = Math.max(0, flash - dt * 2.6);
      const f = kit.holdFlash ? 1 : flash > 0 ? flash * flash * (0.55 + 0.45 * Math.sin(t * 47)) * (flash > 0.62 || flash < 0.4 ? 1 : 0.3) : 0;
      KU.uSkyGlow.value.setRGB(g0.r + f * 0.55, g0.g + f * 0.5, g0.b + f * 0.85);
      if (st.skyU) {
        if (!st.skyBase) st.skyBase = [st.skyU.uCloudLit.value.clone(), st.skyU.uCloudDark.value.clone()];
        st.skyU.uCloudLit.value.copy(st.skyBase[0]).multiplyScalar(1 + f * 1.8); st.skyU.uCloudDark.value.copy(st.skyBase[1]).multiplyScalar(1 + f * 2.6);
      }
      bolt.on = f;
      bolts.forEach((b, i) => { b.mesh.visible = i === which && f > 0.02; b.u.uFlash.value = f * 1.6; });
      fireA.on = 0.75 + 0.25 * Math.sin(t * 11.3) * Math.sin(t * 7.1); fireB.on = 0.75 + 0.25 * Math.sin(t * 9.7 + 1.0) * Math.sin(t * 6.3);
      ash.u.uGain.value = 1 + 0.15 * phase; embers.u.uGain.value = 1 + 0.35 * phase; dust.u.uGain.value = 1;
      if (st.floorU) st.floorU.uVein.value = [0, 0.26, 0.55][phase] * (0.8 + 0.2 * Math.sin(t * 1.3));
    },
  };
}

// ================================================================== 4 · 界外の星廊 — the ivory hall in a pale sky, under its constellations
// The white space is the place (the original veils and membranes stay). Its floor is polished enough to hold the pillars and
// the great balance; straight-lined constellations hang round it, and motes of light drift through.
function astral(kit, st) {
  // Constellations, not halos: stars joined by straight lines, high round the hall (and a small triangle of three over each
  // floating crystal). The lines are drawn once; the stars twinkle.
  const sky = new NeonLines();
  const figures = 9;
  for (let f = 0; f < figures; f++) {
    const a0 = (f + 0.35) * TAU / figures + kit.rnd(-0.15, 0.15), r0 = kit.rnd(30, 46), y0 = kit.rnd(9, 24), n = 4 + Math.floor(kit.rnd(3));
    const pts = []; let a = a0, y = y0;
    for (let k = 0; k < n; k++) { pts.push([Math.sin(a) * r0, y, Math.cos(a) * r0]); a += kit.rnd(0.05, 0.12) * (k % 2 ? 1 : -0.6) + 0.06; y += kit.rnd(-2.6, 3.2); }
    sky.line(pts, { col: f % 3 ? 0xe9c27a : 0xc2b4ec, r: 0.035, gain: 0.85 });
    if (f % 3 === 0) sky.line([pts[0], pts[2]], { col: 0xe9c27a, r: 0.025, gain: 0.6 });
    pts.forEach((p, k) => kit.glow(p, k === 0 ? 0xf3dca4 : 0xd8cdf2, k === 0 ? 1.1 : 0.7, 0.35, 2));
  }
  atLandmarks(kit, [0, 0, 0], (p, g) => {
    const tri = [[-1.6, 7.4, 0.3], [1.3, 8.6, -0.2], [0.2, 9.9, 0.4]].map((q) => new THREE.Vector3(...q).applyMatrix4(g.matrix).toArray());
    sky.line(tri, { col: 0xe9c27a, r: 0.025, gain: 0.7, closed: true });
    for (const q of tri) kit.glow(q, 0xf0d9a6, 0.55, 0.4, 2);
  });
  kit.root.add(sky.build());
  const motes = particles(kit, { count: 420, r0: 5, r1: 40, y0: 0.3, y1: 24, mode: 3, rise: 0.4, sway: 0.5, size: 0.05, col: [1.5, 1.15, 0.55], col2: [1.1, 1.0, 1.5], twinkle: 0.8 });
  st.beautyFloor = { gloss: 0.7, dark: 1.0, glow: [1.3, 0.98, 0.42], glowK: 0.32, f0: 0.035, rough: 0.3 };
  st.rims = { key: [1.04, 1.0, 1.04], rim: [1.0, 0.86, 0.58], rim2: [0.7, 0.66, 1.05], shade: [0.6, 0.58, 0.74] };
  return { update(dt, t, phase) { motes.u.uGain.value = 1 + 0.3 * phase; } };
}

export function beautifyDuelArena(kit, id, st) {
  const f = { purgatory, glass, ruins, astral }[id];
  if (!f) return null;
  return f(kit, st);
}
