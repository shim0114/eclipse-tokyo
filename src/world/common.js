// Shared environment building blocks: sky dome, neon sign atlas, instanced towers, rain, holograms, glow sprites.
import { GU, NOISE_GLSL } from '../char/toon.js';

export const FONT_DISPLAY = '"Zen Antique", "Shippori Mincho B1", "Hiragino Mincho ProN", "Yu Mincho", serif';
export const FONT_UI = '"Chakra Petch", "Zen Kaku Gothic New", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
export const FONT_JP = '"Zen Kaku Gothic New", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------------ sky
export function makeSky(opt = {}) {
  const u = {
    uTime: GU.uTime,
    uTop: { value: new THREE.Color(opt.top || 0x05040f) },
    uMid: { value: new THREE.Color(opt.mid || 0x1a1038) },
    uHorizon: { value: new THREE.Color(opt.horizon || 0x7a2a8a) },
    uGlow: { value: new THREE.Color(opt.glow || 0xff5fa8) },
    uMoonDir: { value: (opt.moonDir || new THREE.Vector3(-0.35, 0.42, 0.84)).clone().normalize() },
    uMoonSize: { value: opt.moonSize || 0.09 },
    uMoonCol: { value: new THREE.Color(opt.moonCol || 0xfff0ff) },
    uStars: { value: opt.stars !== undefined ? opt.stars : 0.55 },
    uCloud: { value: opt.cloud !== undefined ? opt.cloud : 0.7 },
    uAlt: { value: 0 }, // 0 ground .. 1 orbit
    uEclipse: { value: opt.eclipse || 0 },
    uPillar: { value: opt.pillar !== undefined ? opt.pillar : 1 },
    uPillarDir: { value: (opt.pillarDir || new THREE.Vector3(0.75, 0, -0.66)).clone().normalize() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      precision highp float; varying vec3 vDir;
      uniform float uTime, uMoonSize, uStars, uCloud, uAlt, uEclipse, uPillar;
      uniform vec3 uTop, uMid, uHorizon, uGlow, uMoonDir, uMoonCol, uPillarDir;
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        // base gradient
        vec3 col = mix(uMid, uTop, smoothstep(0.0, 0.75, h));
        float hz = exp(-max(h, 0.0) * mix(5.5, 16.0, uAlt));
        col = mix(col, uHorizon, hz * mix(0.85, 0.5, uAlt));
        col += uGlow * exp(-max(h, 0.0) * 14.0) * mix(0.55, 0.15, uAlt);
        // below the horizon: city haze (or the planet when in orbit)
        if (h < 0.0) {
          vec3 below = mix(uHorizon * 0.6, vec3(0.02, 0.02, 0.05), smoothstep(0.0, -0.4, h));
          // planet lights when high up
          vec2 gp = d.xz / max(-h, 0.04);
          float lights = step(0.86, vnoise(gp * 5.0)) * vnoise(gp * 0.7) * smoothstep(-0.02, -0.25, h);
          below += uAlt * vec3(1.0, 0.72, 0.45) * lights * 0.9;
          float cl = fbm(gp * 0.35 + uTime * 0.004);
          below = mix(below, vec3(0.16, 0.15, 0.3), uAlt * smoothstep(0.45, 0.8, cl) * 0.8 * smoothstep(-0.01, -0.2, h));
          col = mix(col, below, smoothstep(0.0, -0.03, h));
          // atmosphere rim
          col += uAlt * vec3(0.25, 0.55, 1.0) * exp(-abs(h) * 30.0) * 1.2;
        }
        // stars
        vec3 sd = d * 190.0;
        vec3 cell = floor(sd);
        float sh = hash31(cell);
        float star = step(0.9965, sh) * smoothstep(0.45, 0.0, length(fract(sd) - 0.5));
        float tw = 0.6 + 0.4 * sin(uTime * 2.0 + sh * 80.0);
        col += vec3(0.9, 0.9, 1.0) * star * tw * uStars * (0.3 + uAlt * 1.4) * smoothstep(0.02, 0.25, h + uAlt * 0.2) * 2.2;
        // clouds (lit from the city below)
        if (h > 0.0 && uCloud > 0.0) {
          vec2 cp = d.xz / (h + 0.18) * 1.3;
          float c = fbm(cp + vec2(uTime * 0.012, 0.0));
          float m = smoothstep(0.42, 0.78, c) * uCloud * (1.0 - uAlt);
          vec3 cc = mix(uHorizon * 0.55, uGlow * 0.5, smoothstep(0.5, 0.9, c)) * (0.4 + 0.6 * exp(-h * 3.0));
          col = mix(col, cc, m * 0.55 * smoothstep(0.0, 0.12, h));
        }
        // moon
        float md = dot(d, uMoonDir);
        float ang = acos(clamp(md, -1.0, 1.0));
        float disc = smoothstep(uMoonSize, uMoonSize * 0.965, ang);
        vec3 mx = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), my = cross(mx, uMoonDir);
        vec2 mp = vec2(dot(d, mx), dot(d, my)) / uMoonSize;
        float crater = fbm(mp * 3.0 + 4.0) * 0.5 + fbm(mp * 9.0) * 0.25;
        vec3 moon = uMoonCol * (0.78 + 0.4 * crater) * (1.0 - 0.35 * dot(mp, mp));
        // eclipse shadow sliding over the disc
        float ecl = smoothstep(1.05, 0.9, length(mp - vec2(1.9 - uEclipse * 1.75, 0.25)));
        moon = mix(moon, vec3(0.5, 0.08, 0.12) * (0.5 + crater), ecl);
        col = mix(col, moon * 1.6, disc);
        col += uMoonCol * (exp(-ang * 9.0) * 0.35 + exp(-ang * 40.0) * 0.5) * (1.0 - disc) * (1.0 - 0.6 * uEclipse);
        // imperial fleet silhouettes crossing the moon
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          vec2 sp = mp - vec2(fract(uTime * 0.006 + fi * 0.37) * 5.0 - 2.5, -0.35 + fi * 0.32);
          float ship = smoothstep(0.02, 0.0, abs(sp.y) - 0.035 * smoothstep(0.42, 0.0, abs(sp.x))) * step(abs(sp.x), 0.42);
          col = mix(col, vec3(0.02, 0.01, 0.04), ship * 0.9);
          col += vec3(1.5, 0.3, 0.3) * smoothstep(0.012, 0.0, length(sp - vec2(-0.3, 0.0))) * 1.5;
        }
        // orbital elevator: a thread of light rising from the horizon
        if (uPillar > 0.0) {
          vec3 pd = normalize(vec3(uPillarDir.x, 0.0, uPillarDir.z));
          vec3 side = vec3(-pd.z, 0.0, pd.x);
          float ax = dot(normalize(vec3(d.x, 0.0, d.z)), pd);
          float off = dot(d, side) / max(length(d.xz), 1e-3);
          float line = exp(-abs(off) * 520.0) * step(0.0, ax) * step(0.0, h);
          float beads = 0.55 + 0.45 * step(0.82, fract(h * 26.0 - uTime * 0.35));
          col += vec3(0.75, 0.85, 1.4) * line * beads * uPillar * 1.6;
          col += vec3(0.4, 0.5, 1.0) * exp(-abs(off) * 60.0) * step(0.0, ax) * step(0.0, h) * 0.12 * uPillar;
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return { mesh, u };
}

// ------------------------------------------------------------------ neon sign atlas
const SIGNS_V = [
  ['居酒屋 月兎', '#ff4d7a', '#1a0612'], ['カラオケ', '#4de3ff', '#06121a'], ['ラーメン満月', '#ffb23d', '#1a0e04'], ['電脳街', '#b07bff', '#0e061a'],
  ['ホテル銀河', '#ff6ad5', '#1a0616'], ['喫茶かぐや', '#fff1b8', '#141006'], ['サイバー義体', '#5dffb0', '#04140c'], ['月面直送', '#ffffff', '#b0124a'],
  ['焼肉 流星', '#ff5a3c', '#160604'], ['薬 クスリ', '#3dff7a', '#04160a'], ['麻雀 天和', '#ffd23d', '#161004'], ['占い 星詠', '#c9a2ff', '#0c0616'],
];
const SIGNS_H = [
  ['TOKYO-07', '#4de3ff', '#040c14'], ['軌道エレベーター 天ノ柱 →', '#ffffff', '#0a2a5a'], ['24時間営業', '#ff4d7a', '#14040a'], ['ルナ・コーラ', '#ff3d5a', '#fff5f0'],
  ['月見酒場', '#ffb23d', '#140a04'], ['電子ペット専門店', '#5dffb0', '#04140c'], ['SUSHI 寿司', '#ffffff', '#a0101e'], ['深夜シネマ', '#b07bff', '#0a0614'],
  ['封鎖中  KEEP OUT  立入禁止', '#ffd23d', '#1a1404'], ['月面帝政 統制区域', '#ff5a4a', '#160404'],
];
export function makeSignAtlas() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 2048;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 2048);
  const rects = { v: [], h: [] };
  // vertical signs: 12 cells of 160x1000 (two rows of 6 would not fit; use 12 across at 170px)
  SIGNS_V.forEach((s, i) => {
    const w = 168, h = 1000, px = i * 170 + 2, py = 4;
    x.save(); x.translate(px, py);
    x.fillStyle = s[2]; x.fillRect(0, 0, w, h);
    x.strokeStyle = s[1]; x.lineWidth = 8; x.shadowColor = s[1]; x.shadowBlur = 24; x.strokeRect(10, 10, w - 20, h - 20);
    x.shadowBlur = 30; x.fillStyle = s[1];
    const chars = [...s[0].replace(/ /g, '')];
    const fs = Math.min(128, (h - 90) / chars.length);
    x.font = `700 ${fs}px ${i % 3 === 0 ? FONT_DISPLAY : FONT_JP}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    chars.forEach((ch, k) => { const yy = 55 + fs * (k + 0.5) + (h - 110 - fs * chars.length) / 2; x.fillText(ch, w / 2, yy); x.fillText(ch, w / 2, yy); });
    x.restore();
    rects.v.push([px / 2048, 1 - (py + h) / 2048, w / 2048, h / 2048]);
  });
  SIGNS_H.forEach((s, i) => {
    const w = 1000, h = 196, px = (i % 2) * 1020 + 4, py = 1020 + Math.floor(i / 2) * 204;
    x.save(); x.translate(px, py);
    x.fillStyle = s[2]; x.fillRect(0, 0, w, h);
    x.strokeStyle = s[1]; x.lineWidth = 8; x.shadowColor = s[1]; x.shadowBlur = 24; x.strokeRect(10, 10, w - 20, h - 20);
    x.shadowBlur = 28; x.fillStyle = s[1];
    let fs = 120; x.font = `700 ${fs}px ${i % 2 ? FONT_DISPLAY : FONT_UI}`;
    while (x.measureText(s[0]).width > w - 80 && fs > 30) { fs -= 6; x.font = `700 ${fs}px ${i % 2 ? FONT_DISPLAY : FONT_UI}`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s[0], w / 2, h / 2 + 4); x.fillText(s[0], w / 2, h / 2 + 4);
    x.restore();
    rects.h.push([px / 2048, 1 - (py + h) / 2048, w / 2048, h / 2048]);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4;
  return { texture: tex, rects };
}

// Batched neon signs. add(pos, right(Vector3 unit), width, height, rect, gain)
export class SignBatch {
  constructor(atlas) {
    this.atlas = atlas; this.pos = []; this.uv = []; this.gain = []; this.idx = []; this.n = 0;
  }
  add(center, right, w, h, rect, gain = 1.6, seed = 0) {
    const up = new THREE.Vector3(0, 1, 0);
    const c = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    for (const [sx, sy, u, v] of c) {
      const p = center.clone().addScaledVector(right, sx * w / 2).addScaledVector(up, sy * h / 2);
      this.pos.push(p.x, p.y, p.z); this.uv.push(rect[0] + rect[2] * u, rect[1] + rect[3] * v); this.gain.push(gain, seed);
    }
    const b = this.n * 4; this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++;
  }
  addDouble(center, right, w, h, rect, gain, seed) {
    this.add(center, right, w, h, rect, gain, seed);
    this.add(center, right.clone().negate(), w, h, rect, gain, seed);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aGain', new THREE.Float32BufferAttribute(this.gain, 2));
    g.setIndex(this.idx);
    const m = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: this.atlas.texture }, uTime: GU.uTime, uFogCol: GU.uFogCol, uFogDensity: GU.uFogDensity },
      side: THREE.FrontSide,
      vertexShader: /* glsl */`attribute vec2 aGain; varying vec2 vUv; varying vec2 vG; varying vec3 vW; void main(){ vUv = uv; vG = aGain; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tMap; uniform float uTime, uFogDensity; uniform vec3 uFogCol; varying vec2 vUv; varying vec2 vG; varying vec3 vW;
        void main(){ vec3 c = texture2D(tMap, vUv).rgb;
          float sd = floor(vG.y + 0.5);
          float fl = 1.0 - 0.6 * step(0.985, fract(sin(floor(uTime * 14.0) * 12.9898 + sd * 78.233) * 43758.5453)) * step(0.5, fract(sd * 0.731));
          c = c * vG.x * fl;
          float fog = 1.0 - exp(-uFogDensity * 0.6 * length(cameraPosition - vW));
          gl_FragColor = vec4(mix(c, uFogCol, fog), 1.0); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
    return mesh;
  }
}

// ------------------------------------------------------------------ instanced towers
export function makeTowers(list) {
  // list: [{x, z, w, d, h, seed, style}]
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const n = list.length;
  const dim = new Float32Array(n * 3), seed = new Float32Array(n * 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: GU.uTime, uFogCol: GU.uFogCol, uFogDensity: GU.uFogDensity },
    vertexShader: /* glsl */`
      attribute vec3 aDim; attribute vec2 aSeed;
      varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec2 vSeed; varying vec3 vDim;
      void main(){ vL = position * aDim; vN = normal; vSeed = aSeed; vDim = aDim;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime, uFogDensity; uniform vec3 uFogCol;
      varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec2 vSeed; varying vec3 vDim;
      ${NOISE_GLSL}
      void main(){
        float s = floor(vSeed.x + 0.5) * 0.173;
        vec3 body = mix(vec3(0.028, 0.03, 0.055), vec3(0.06, 0.05, 0.09), hash11(s * 3.1));
        vec3 col = body;
        if (abs(vN.y) < 0.5) {
          vec2 uv = abs(vN.x) > 0.5 ? vec2(vL.z, vL.y) : vec2(vL.x, vL.y);
          float fh = mix(3.2, 4.2, hash11(s * 5.7)), ww = mix(1.6, 3.4, hash11(s * 9.3));
          vec2 g = vec2(uv.x / ww, uv.y / fh);
          vec2 id = floor(g), f = fract(g);
          float win = step(0.12, f.x) * step(f.x, 0.88) * step(0.28, f.y) * step(f.y, 0.82);
          float r = hash21(id + s * 17.0);
          float litP = mix(0.2, 0.62, hash11(s * 1.9));
          float lit = step(1.0 - litP, r);
          float fl = 0.85 + 0.15 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);
          vec3 wc = mix(vec3(1.0, 0.78, 0.5), vec3(0.55, 0.8, 1.0), step(0.55, hash21(id.yx + s)));
          wc = mix(wc, vec3(1.0, 0.45, 0.8), step(0.9, hash21(id + 3.3 + s)));
          col += wc * win * lit * fl * mix(0.5, 1.5, hash21(id * 1.7 + s)) * 0.9;
          col += body * 1.2 * win * (1.0 - lit);
          // neon bands every few floors
          float bandEvery = floor(mix(5.0, 11.0, hash11(s * 7.7)));
          float band = step(mod(id.y, bandEvery), 0.5) * step(f.y, 0.2) * step(0.3, hash11(s * 2.3));
          vec3 nc = mix(vec3(1.0, 0.25, 0.65), vec3(0.2, 0.85, 1.0), hash11(s * 4.4));
          nc = mix(nc, vec3(0.7, 0.4, 1.0), step(0.66, hash11(s * 8.8)));
          col += nc * band * 2.0;
          // corner strips
          float edge = step(vDim.x * 0.5 - 0.25, abs(uv.x)) * step(0.55, hash11(s * 6.1));
          col += nc * edge * 1.6 * step(2.0, vL.y);
          // street-level glow
          col += nc * exp(-vL.y * 0.22) * 0.35;
          // crown light
          col += nc * smoothstep(vDim.y - 1.2, vDim.y - 0.2, vL.y) * 1.2 * step(0.4, hash11(s * 3.9));
        } else {
          col = body * 0.6;
        }
        float dist = length(cameraPosition - vW);
        float fog = 1.0 - exp(-uFogDensity * 0.55 * dist);
        fog = clamp(fog + clamp(vSeed.y, 0.0, 1.0) * 0.6, 0.0, 1.0);
        gl_FragColor = vec4(mix(col, uFogCol, fog), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((b, i) => {
    e.set(0, b.rot || 0, 0); q.setFromEuler(e);
    m.compose(new THREE.Vector3(b.x, b.y || 0, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
    mesh.setMatrixAt(i, m);
    dim[i * 3] = b.w; dim[i * 3 + 1] = b.h; dim[i * 3 + 2] = b.d;
    seed[i * 2] = b.seed; seed[i * 2 + 1] = b.far || 0;
  });
  geo.setAttribute('aDim', new THREE.InstancedBufferAttribute(dim, 3));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 2));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ rain
export function makeRain(count = 1400, box = [34, 22, 34]) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 2 * 3), a = new Float32Array(count * 2 * 2);
  const r = rng(77);
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * box[0], y = r() * box[1], z = (r() - 0.5) * box[2], sp = 0.8 + r() * 0.5;
    for (let k = 0; k < 2; k++) { pos.set([x, y, z], (i * 2 + k) * 3); a.set([k, sp], (i * 2 + k) * 2); }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(a, 2));
  const u = { uTime: GU.uTime, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...box) }, uAlpha: { value: 0.32 }, uTimeScale: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec2 aEnd; uniform float uTime; uniform vec3 uCenter, uBox; varying float vA;
      void main(){
        vec3 p = position;
        float fall = uTime * 19.0 * aEnd.y;
        p.y = mod(p.y - fall, uBox.y);
        p.x += -0.06 * (uBox.y - p.y);
        vec3 o = uCenter - uBox * vec3(0.5, 0.0, 0.5);
        p.xz = mod(p.xz - o.xz, uBox.xz) + o.xz;
        p.y += uCenter.y - 2.0;
        p.y += aEnd.x * 0.75 * aEnd.y; p.x += aEnd.x * 0.045;
        vA = 1.0 - aEnd.x * 0.7;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`precision highp float; uniform float uAlpha; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.62, 0.72, 1.0) * uAlpha * vA, 1.0); }`,
  });
  const mesh = new THREE.LineSegments(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, u };
}

// ------------------------------------------------------------------ hologram material
export function holoMaterial(color = 0x55ddff, gain = 1.2) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: GU.uTime, uCol: { value: new THREE.Color(color) }, uGain: { value: gain } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying vec3 vW; varying vec3 vN; varying vec2 vUv; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`precision highp float; uniform float uTime, uGain; uniform vec3 uCol; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main(){ float scan = 0.55 + 0.45 * sin(vW.y * 9.0 - uTime * 3.0);
        float fr = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float fl = 0.85 + 0.15 * sin(uTime * 23.0) * sin(uTime * 7.3);
        gl_FragColor = vec4(uCol * (0.22 + 0.5 * scan + 0.8 * fr * fr) * uGain * fl, 1.0); }`,
  });
}

// ------------------------------------------------------------------ additive glow sprites (batched points)
export function makeGlows(list) {
  // list: [{p:[x,y,z], c:[r,g,b], s: size(m), blink}]
  const n = list.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n * 2);
  list.forEach((g, i) => { pos.set(g.p, i * 3); col.set(g.c, i * 3); sz[i * 2] = g.s; sz[i * 2 + 1] = g.blink || 0; });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: GU.uTime, uScale: { value: 600 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`attribute vec3 aCol; attribute vec2 aSize; uniform float uTime, uScale; varying vec3 vC;
      void main(){ vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        float b = aSize.y > 0.0 ? step(0.5, fract(uTime * aSize.y + position.x * 0.13)) : 1.0;
        vC = aCol * b; gl_PointSize = min(256.0, aSize.x * uScale / max(0.5, -mv.z)); }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = exp(-r * r * 5.0) + 0.35 * exp(-r * 2.2); a *= smoothstep(1.0, 0.7, r); gl_FragColor = vec4(vC * a, 1.0); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}
