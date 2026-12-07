// Pooled visual effects: particles, blade trails, slash arcs, shock rings, beams.
import { GU, NOISE_GLSL } from '../char/toon.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _m = new THREE.Matrix4();

class Particles {
  constructor(n) {
    this.n = n;
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.s = new Float32Array(n * 2);
    this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.g = new Float32Array(n); this.dr = new Float32Array(n); this.col = new Float32Array(n * 3);
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.p, 3); this.ca = new THREE.BufferAttribute(this.c, 3); this.sa = new THREE.BufferAttribute(this.s, 2);
    for (const a of [this.pa, this.ca, this.sa]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pa); geo.setAttribute('aCol', this.ca); geo.setAttribute('aSize', this.sa);
    this.u = { uScale: { value: 600 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec3 aCol; attribute vec2 aSize; uniform float uScale; varying vec3 vC; varying float vShape;
        void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vC = aCol; vShape = aSize.y;
          gl_PointSize = aSize.x <= 0.0 ? 0.0 : clamp(aSize.x * uScale / max(0.3, -mv.z), 1.0, 380.0); }`,
      fragmentShader: /* glsl */`precision highp float; varying vec3 vC; varying float vShape;
        void main(){ vec2 d = (gl_PointCoord - 0.5) * 2.0; float r = length(d); float a;
          if (vShape > 0.5) { // four-point star flare
            float s = max(0.0, 1.0 - abs(d.x) * 9.0 * (0.25 + abs(d.y))) + max(0.0, 1.0 - abs(d.y) * 9.0 * (0.25 + abs(d.x)));
            a = s * (1.0 - smoothstep(0.6, 1.0, r)) + exp(-r * r * 9.0) * 1.2;
          } else a = exp(-r * r * 4.5) * smoothstep(1.0, 0.75, r);
          // a shoulder on each sprite: the hot core of a flare stays a core, it does not flood the glow pass
          vec3 c = vC * a; c /= 1.0 + max(c.r, max(c.g, c.b)) * 0.42;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.mesh = new THREE.Points(geo, mat); this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 20;
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, grav = 0, drag = 0, shape = 0) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = life; this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.g[i] = grav; this.dr[i] = drag;
    this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b; this.s[i * 2 + 1] = shape;
  }
  update(dt, floorY) {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      if (this.life[i] <= 0) { if (this.s[i * 2] !== 0) this.s[i * 2] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.max[i]);
      const d = Math.max(0, 1 - this.dr[i] * dt);
      this.v[i * 3] *= d; this.v[i * 3 + 1] = this.v[i * 3 + 1] * d - this.g[i] * dt; this.v[i * 3 + 2] *= d;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      if (this.g[i] > 0 && this.p[i * 3 + 1] < floorY + 0.02) { this.p[i * 3 + 1] = floorY + 0.02; this.v[i * 3 + 1] *= -0.35; }
      this.s[i * 2] = this.life[i] <= 0 ? 0 : this.s1[i] + (this.s0[i] - this.s1[i]) * k;
      const f = Math.min(1, k * 2.2);
      this.c[i * 3] = this.col[i * 3] * f; this.c[i * 3 + 1] = this.col[i * 3 + 1] * f; this.c[i * 3 + 2] = this.col[i * 3 + 2] * f;
    }
    this.pa.needsUpdate = true; this.ca.needsUpdate = true; this.sa.needsUpdate = true;
  }
}

export class BladeTrail {
  constructor(color = [0.7, 0.42, 1.0], max = 26) {
    this.max = max; this.samples = []; this.sub = 3;
    const nv = (max * this.sub + 1) * 2;
    this.pos = new Float32Array(nv * 3); this.uv = new Float32Array(nv * 2);
    const idx = [];
    for (let i = 0; i < max * this.sub; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.pos, 3); this.pa.setUsage(THREE.DynamicDrawUsage);
    this.ua = new THREE.BufferAttribute(this.uv, 2); this.ua.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pa); geo.setAttribute('uv', this.ua); geo.setIndex(idx);
    this.u = { uCol: { value: new THREE.Vector3(...color) }, uAlpha: { value: 1 }, uTime: GU.uTime };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`precision highp float; uniform vec3 uCol; uniform float uAlpha, uTime; varying vec2 vUv; ${NOISE_GLSL}
        void main(){ float age = clamp(vUv.x, 0.0, 1.0); float y = clamp(vUv.y, 0.0, 1.0);
          float n = vnoise(vec2(age * 9.0 - uTime * 2.0, y * 5.0));
          float a = pow(1.0 - age, 1.6) * (0.12 + 0.88 * pow(y, 2.2)) * (0.65 + 0.5 * n);
          a *= smoothstep(0.0, 0.06, y) * smoothstep(1.0, 0.985, y) + pow(y, 14.0) * 1.5 * (1.0 - age);
          vec3 c = mix(uCol * 1.5, vec3(2.2, 2.0, 2.4), pow(y, 6.0) * (1.0 - age));
          gl_FragColor = vec4(c * a * uAlpha, 1.0); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 15;
    this.life = 0.16; this.active = 1;
  }
  push(base, tip, t) {
    this.samples.unshift({ b: base.clone(), t: tip.clone(), time: t });
    if (this.samples.length > this.max) this.samples.pop();
  }
  clear() { this.samples.length = 0; }
  update(now) {
    const S = this.samples;
    while (S.length && now - S[S.length - 1].time > this.life) S.pop();
    const n = S.length;
    let vi = 0;
    const P = this.pos, U = this.uv, sub = this.sub;
    const put = (b, t, age) => { P[vi * 3] = b.x; P[vi * 3 + 1] = b.y; P[vi * 3 + 2] = b.z; U[vi * 2] = age; U[vi * 2 + 1] = 0; vi++; P[vi * 3] = t.x; P[vi * 3 + 1] = t.y; P[vi * 3 + 2] = t.z; U[vi * 2] = age; U[vi * 2 + 1] = 1; vi++; };
    if (n >= 2) {
      for (let i = 0; i < n - 1; i++) {
        const s0 = S[Math.max(0, i - 1)], s1 = S[i], s2 = S[i + 1], s3 = S[Math.min(n - 1, i + 2)];
        for (let k = 0; k < sub; k++) {
          const u = k / sub;
          _a.copy(s1.b).lerp(s2.b, u);
          // catmull-rom on the tip for smooth arcs
          const u2 = u * u, u3 = u2 * u;
          _b.set(0, 0, 0).addScaledVector(s0.t, -0.5 * u3 + u2 - 0.5 * u).addScaledVector(s1.t, 1.5 * u3 - 2.5 * u2 + 1).addScaledVector(s2.t, -1.5 * u3 + 2 * u2 + 0.5 * u).addScaledVector(s3.t, 0.5 * u3 - 0.5 * u2);
          // keep blade length consistent
          const len = s1.b.distanceTo(s1.t) * (1 - u) + s2.b.distanceTo(s2.t) * u;
          _c.subVectors(_b, _a).setLength(len); _b.copy(_a).add(_c);
          const age = ((now - s1.time) * (1 - u) + (now - s2.time) * u) / this.life;
          put(_a, _b, Math.min(1, age));
        }
      }
      put(S[n - 1].b, S[n - 1].t, Math.min(1, (now - S[n - 1].time) / this.life));
    }
    this.mesh.geometry.setDrawRange(0, Math.max(0, (vi / 2 - 1) * 6));
    this.pa.needsUpdate = true; this.ua.needsUpdate = true;
  }
}

export class VFX {
  constructor(scene) {
    this.scene = scene;
    this.parts = new Particles(900);
    scene.add(this.parts.mesh);
    // slash arcs
    const arcGeo = (() => {
      const seg = 32, pos = [], uv = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, a = (u - 0.5) * Math.PI * 0.92;
        // crescent: thick in the middle, pinched at both ends
        const w = 0.2 * Math.sin(u * Math.PI);
        for (let j = 0; j < 2; j++) { const r = j ? 1.0 : 1.0 - w; pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); uv.push(u, j); }
      }
      for (let i = 0; i < seg; i++) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
    })();
    this.arcs = [];
    for (let i = 0; i < 14; i++) {
      const u = { uCol: { value: new THREE.Vector3(0.7, 0.4, 1) }, uK: { value: 0 }, uTime: GU.uTime, uSeed: { value: Math.random() * 10 } };
      const m = new THREE.Mesh(arcGeo, new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`precision highp float; uniform vec3 uCol; uniform float uK, uTime, uSeed; varying vec2 vUv; ${NOISE_GLSL}
          void main(){ float u = clamp(vUv.x, 0.0, 1.0), v = clamp(vUv.y, 0.0, 1.0);
            float head = smoothstep(uK * 1.6 - 0.9, uK * 1.6, u) * (1.0 - smoothstep(uK * 1.6 + 0.02, uK * 1.6 + 0.12, u));
            float n = vnoise(vec2(u * 18.0 + uSeed, v * 3.0 - uK * 3.0));
            float body = pow(v, 1.6) * (0.45 + 0.7 * n) + pow(v, 9.0) * 1.4;
            float ends = smoothstep(0.0, 0.12, u) * smoothstep(1.0, 0.88, u);
            float a = body * head * ends * (1.0 - uK * uK);
            vec3 c = mix(uCol * 1.3, vec3(2.0, 1.9, 2.2), pow(v, 10.0));
            gl_FragColor = vec4(c * a * 0.7, 1.0); }`,
      }));
      m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 16;
      scene.add(m); this.arcs.push({ m, u, t: 0, dur: 0, s0: 1, s1: 1 });
    }
    this.arcI = 0;
    // rings
    const ringGeo = new THREE.RingGeometry(0.72, 1.0, 56, 1);
    this.rings = [];
    for (let i = 0; i < 14; i++) {
      const u = { uCol: { value: new THREE.Vector3(1, 1, 1) }, uK: { value: 0 }, uTime: GU.uTime };
      const m = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: /* glsl */`varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`precision highp float; uniform vec3 uCol; uniform float uK, uTime; varying vec2 vP; ${NOISE_GLSL}
          void main(){ float r = length(vP); float t = clamp((r - 0.72) / 0.28, 0.0, 1.0); float ang = atan(vP.y, vP.x);
            float n = vnoise(vec2(ang * 7.0, uTime * 3.0));
            float a = pow(t, 2.0) * smoothstep(1.0, 0.92, t) * (0.6 + 0.6 * n) * (1.0 - uK);
            gl_FragColor = vec4(uCol * a * 1.1, 1.0); }`,
      }));
      m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 14;
      scene.add(m); this.rings.push({ m, u, t: 0, dur: 0, r0: 0, r1: 1 });
    }
    this.ringI = 0;
    // beams
    this.beamN = 40;
    const bp = new Float32Array(this.beamN * 4 * 3), bu = new Float32Array(this.beamN * 4 * 2), bc = new Float32Array(this.beamN * 4 * 4);
    const bi = [];
    for (let i = 0; i < this.beamN; i++) { const b = i * 4; bi.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); bu.set([0, 0, 0, 1, 1, 0, 1, 1], i * 8); }
    const bg = new THREE.BufferGeometry();
    this.bpa = new THREE.BufferAttribute(bp, 3); this.bpa.setUsage(THREE.DynamicDrawUsage);
    this.bca = new THREE.BufferAttribute(bc, 4); this.bca.setUsage(THREE.DynamicDrawUsage);
    bg.setAttribute('position', this.bpa); bg.setAttribute('uv', new THREE.BufferAttribute(bu, 2)); bg.setAttribute('aCol', this.bca); bg.setIndex(bi);
    this.beamMesh = new THREE.Mesh(bg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec4 aCol; varying vec2 vUv; varying vec4 vC; void main(){ vUv = uv; vC = aCol; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; varying vec4 vC;
        void main(){ float y = abs(vUv.y - 0.5) * 2.0; float core = exp(-y * y * 28.0); float halo = exp(-y * y * 3.5) * 0.45;
          float ends = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
          gl_FragColor = vec4((vC.rgb * halo + mix(vC.rgb, vec3(1.0), 0.75) * core * 1.8) * vC.a * ends, 1.0); }`,
    }));
    this.beamMesh.frustumCulled = false; this.beamMesh.layers.set(1); this.beamMesh.renderOrder = 17;
    scene.add(this.beamMesh);
    this.beams = []; // per-frame list
    this.trails = [];
    this.camPos = new THREE.Vector3();
  }
  addTrail(tr) { this.trails.push(tr); this.scene.add(tr.mesh); }
  // ------- particle helpers
  sparks(pos, dir, n, o = {}) {
    const sp = o.speed || 7, spread = o.spread !== undefined ? o.spread : 0.6, c = o.color || [1.6, 1.0, 2.6], life = o.life || 0.4, size = o.size || 0.07, g = o.grav !== undefined ? o.grav : 9;
    for (let i = 0; i < n; i++) {
      let x = dir.x + (Math.random() * 2 - 1) * spread, y = dir.y + (Math.random() * 2 - 1) * spread, z = dir.z + (Math.random() * 2 - 1) * spread;
      const l = Math.hypot(x, y, z) || 1, s = sp * (0.35 + Math.random() * 0.9);
      this.parts.emit(pos.x, pos.y, pos.z, x / l * s, y / l * s, z / l * s, life * (0.5 + Math.random() * 0.8), size * (0.6 + Math.random() * 0.8), 0.0, c[0], c[1], c[2], g, o.drag || 1.5, 0);
    }
  }
  burst(pos, n, o = {}) {
    const sp = o.speed || 6, c = o.color || [1.6, 1.0, 2.6], life = o.life || 0.5, size = o.size || 0.09;
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1);
      const s = sp * (0.3 + Math.random());
      this.parts.emit(pos.x, pos.y, pos.z, Math.sin(ph) * Math.cos(th) * s, Math.abs(Math.cos(ph)) * s * (o.up || 1), Math.sin(ph) * Math.sin(th) * s, life * (0.5 + Math.random()), size * (0.5 + Math.random()), 0, c[0], c[1], c[2], o.grav !== undefined ? o.grav : 8, o.drag || 1.2, 0);
    }
  }
  flare(pos, size = 1.2, color = [2, 1.6, 2.6], life = 0.14) { this.parts.emit(pos.x, pos.y, pos.z, 0, 0, 0, life, size, size * 1.6, color[0], color[1], color[2], 0, 0, 1); }
  // parry cue: a white star pops on the weapon, and a ring closes on it as the blow arrives
  glint(pos, lead = 0.34, tag) {       // tag: passed on to the HUD's cue ('keen': her sister's blade)
    // kept modest: the scene's glow would swell anything brighter into a ball that hides the swing (the HUD copy carries the timing)
    this.parts.emit(pos.x, pos.y, pos.z, 0, 0, 0, 0.26, 1.1, 0.3, 1.9, 1.9, 2.2, 0, 0, 1);
    this.parts.emit(pos.x, pos.y, pos.z, 0, 0, 0, 0.1, 0.36, 0.6, 0.7, 0.8, 1.1, 0, 0, 0);
    _d.subVectors(this.camPos, pos).normalize();
    this.ring(pos, 0.7, 0.1, [1.15, 1.15, 1.45], Math.max(0.14, lead), false, _d).lin = true;    if (this.onGlint) this.onGlint(pos, Math.max(0.14, lead), tag);   // the HUD draws the same cue over the picture, where no bloom or grade can change it
  }
  glow(pos, size = 1.0, color = [1.4, 0.9, 2.2], life = 0.25, vy = 0) { this.parts.emit(pos.x, pos.y, pos.z, 0, vy, 0, life, size, size * 0.4, color[0], color[1], color[2], 0, 0, 0); }
  motes(center, radius, n, color = [1.2, 0.8, 2.0]) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = radius * (0.4 + Math.random() * 0.6), y = Math.random() * 1.6;
      const x = center.x + Math.cos(a) * r, z = center.z + Math.sin(a) * r;
      this.parts.emit(x, center.y + y, z, -Math.cos(a) * r * 2.2, (1.1 - y) * 1.5, -Math.sin(a) * r * 2.2, 0.42, 0.05, 0.1, color[0], color[1], color[2], 0, 0, 0);
    }
  }
  // ------- arcs / rings / beams
  // center, normal (plane normal), dir (mid direction in plane), radius
  arc(center, normal, dir, radius, color = [0.7, 0.4, 1.0], dur = 0.2, grow = 1.25) {
    const a = this.arcs[this.arcI]; this.arcI = (this.arcI + 1) % this.arcs.length;
    const x = _a.copy(dir).addScaledVector(normal, -dir.dot(normal)).normalize();
    const z = _b.copy(normal).normalize();
    const y = _c.crossVectors(z, x);
    _m.makeBasis(x, y, z);
    a.m.quaternion.setFromRotationMatrix(_m); a.m.position.copy(center);
    a.t = 0; a.dur = dur; a.s0 = radius * 0.86; a.s1 = radius * grow; a.u.uCol.value.set(color[0], color[1], color[2]); a.u.uSeed.value = Math.random() * 10;
    a.m.visible = true; a.m.scale.setScalar(a.s0); a.vel = null;
    return a;
  }
  ring(pos, r0, r1, color = [1, 0.7, 1.6], dur = 0.4, flat = true, normal = null) {
    const g = this.rings[this.ringI]; this.ringI = (this.ringI + 1) % this.rings.length;
    g.m.position.copy(pos);
    if (flat) g.m.rotation.set(-Math.PI / 2, 0, 0);
    else if (normal) { g.m.quaternion.setFromUnitVectors(_a.set(0, 0, 1), _b.copy(normal).normalize()); }
    g.t = 0; g.dur = dur; g.r0 = r0; g.r1 = r1; g.lin = false; g.u.uCol.value.set(color[0], color[1], color[2]); g.m.visible = true; g.m.scale.setScalar(r0);
    return g;
  }
  // immediate-mode beam for this frame
  beam(a, b, width, color, alpha = 1) { if (this.beams.length < this.beamN) this.beams.push([a.x, a.y, a.z, b.x, b.y, b.z, width, color[0], color[1], color[2], alpha]); }
  update(dt, now, camera, floorY, pxScale) {
    this.camPos.setFromMatrixPosition(camera.matrixWorld);
    this.parts.u.uScale.value = pxScale;
    this.parts.update(dt, floorY);
    for (const a of this.arcs) {
      if (!a.m.visible) continue;
      a.t += dt; const k = a.t / a.dur;
      if (k >= 1) { a.m.visible = false; continue; }
      a.u.uK.value = k; a.m.scale.setScalar(a.s0 + (a.s1 - a.s0) * (1 - (1 - k) * (1 - k)));
      if (a.vel) a.m.position.addScaledVector(a.vel, dt);
    }
    for (const g of this.rings) {
      if (!g.m.visible) continue;
      g.t += dt; const k = g.t / g.dur;
      if (k >= 1) { g.m.visible = false; continue; }
      // timing rings close at a steady pace and stay bright; the others burst and fade
      if (g.lin) { g.u.uK.value = k * 0.45; g.m.scale.setScalar(g.r0 + (g.r1 - g.r0) * k); }
      else { g.u.uK.value = k; g.m.scale.setScalar(g.r0 + (g.r1 - g.r0) * (1 - Math.pow(1 - k, 3))); }
    }
    for (const tr of this.trails) tr.update(now);
    // beams
    const P = this.bpa.array, C = this.bca.array;
    let i = 0;
    for (; i < this.beams.length; i++) {
      const B = this.beams[i];
      _a.set(B[0], B[1], B[2]); _b.set(B[3], B[4], B[5]);
      _c.subVectors(_b, _a); _d.addVectors(_a, _b).multiplyScalar(0.5).sub(this.camPos);
      _d.cross(_c).normalize().multiplyScalar(B[6] * 0.5);
      const o = i * 12;
      P[o] = _a.x - _d.x; P[o + 1] = _a.y - _d.y; P[o + 2] = _a.z - _d.z; P[o + 3] = _a.x + _d.x; P[o + 4] = _a.y + _d.y; P[o + 5] = _a.z + _d.z;
      P[o + 6] = _b.x - _d.x; P[o + 7] = _b.y - _d.y; P[o + 8] = _b.z - _d.z; P[o + 9] = _b.x + _d.x; P[o + 10] = _b.y + _d.y; P[o + 11] = _b.z + _d.z;
      for (let k = 0; k < 4; k++) { C[i * 16 + k * 4] = B[7]; C[i * 16 + k * 4 + 1] = B[8]; C[i * 16 + k * 4 + 2] = B[9]; C[i * 16 + k * 4 + 3] = B[10]; }
    }
    this.beamMesh.geometry.setDrawRange(0, this.beams.length * 6);
    this.bpa.needsUpdate = true; this.bca.needsUpdate = true;
    this.beams.length = 0;
  }
  clearAll() {
    for (const a of this.arcs) a.m.visible = false;
    for (const g of this.rings) g.m.visible = false;
    this.parts.life.fill(0);
    for (const t of this.trails) t.clear();
  }
}
