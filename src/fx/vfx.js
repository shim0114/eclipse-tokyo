import { CutSparks } from './cut_sparks.js';
import { lunarCrown } from './lunar_crown.js';
import { addStrikeLight,stepStrikeLights,clearStrikeLights } from '../fx/impact_light.js';
import {moonFlower} from './moon_flower.js';
import {Echoes} from './astral_ink.js';
// Pooled visual effects: particles, blade trails, slash arcs, shock rings, beams.
import { NOISE_GLSL } from '../char/toon.js';
import { silkBlend, silkGLSL, particleVertex, particleFragment } from './lunar_light.js';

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
    this.va = new THREE.BufferAttribute(this.v, 3);
    geo.setAttribute('aVelocity', this.va);
    this.dynamic = [this.pa, this.ca, this.sa, this.va];
    for (const a of this.dynamic) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pa); geo.setAttribute('aCol', this.ca); geo.setAttribute('aSize', this.sa);
    this.u = { uScale: { value: 600 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: particleVertex, fragmentShader: particleFragment,
    });
    this.mesh = new THREE.Points(geo, mat); this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 20; this.mesh.visible = false;
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, grav = 0, drag = 0, shape = 0) {
    this.mesh.visible = true;
    const i = this.next; this.next = (this.next + 1) % this.n;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = life; this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.g[i] = grav; this.dr[i] = drag;
    this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b; this.s[i * 2 + 1] = shape;
  }
  update(dt, floorY) {
    if (!this.mesh.visible) return;
    let count = 0;
    const n = this.n;
    for (let i = 0; i < n; i++) {
      if (this.life[i] <= 0) { if (this.s[i * 2] !== 0) this.s[i * 2] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.max[i]);
      // Exact constant-gravity, linear-drag integration between bounces.
      // Curved glints trace the same path at 30, 60 and 144 Hz.
      const drag = this.dr[i];
      const tau = drag ? -Math.expm1(-drag*dt)/drag : dt;
      const grav = drag ? (dt-tau)/drag : .5*dt*dt;
      const d = 1 - drag*tau;
      this.p[i * 3] += this.v[i * 3] * tau; this.p[i * 3 + 1] += this.v[i * 3 + 1] * tau - this.g[i]*grav; this.p[i * 3 + 2] += this.v[i * 3 + 2] * tau;
      this.v[i * 3] *= d; this.v[i * 3 + 1] = this.v[i * 3 + 1] * d - this.g[i] * tau; this.v[i * 3 + 2] *= d;
      if (this.life[i] > 0) count = i + 1;
      if (this.g[i] > 0 && this.p[i * 3 + 1] < floorY + 0.02) { this.p[i * 3 + 1] = floorY + 0.02; this.v[i * 3 + 1] *= -0.35; }
      this.s[i * 2] = this.life[i] <= 0 ? 0 : this.s1[i] + (this.s0[i] - this.s1[i]) * k;
      const f = Math.min(1, k * 2.2);
      this.c[i * 3] = this.col[i * 3] * f; this.c[i * 3 + 1] = this.col[i * 3 + 1] * f; this.c[i * 3 + 2] = this.col[i * 3 + 2] * f;
    }
    this.mesh.visible = count > 0;
    this.mesh.geometry.setDrawRange(0,count);
    if (count) for (const a of this.dynamic) {
      a.updateRange.count = count*a.itemSize;
      a.needsUpdate = true;
    }
  }
}

// Cubic Hermite over actual sample times. One-sided tangents at the ends
// prevent the sudden kink of duplicating the first and last positions.
function pathPoint(out, a, b, c, d, sec, k0, k1, k2, k3) {
  return out.copy(b).multiplyScalar(k0).addScaledVector(c, k1)
    .addScaledVector(sec.subVectors(c,a), k2).addScaledVector(sec.subVectors(d,b), k3);
}

export class BladeTrail {
  constructor(color = [0.7, 0.42, 1.0], max = 56) {
    // External callers read the newest tip positions for slash orientation.
    this.max = max; this.samples = []; this.sub = 8;
    this.pool = Array.from({length:max}, () => ({ b:new THREE.Vector3(), t:new THREE.Vector3(), time:0, len:0 }));
    this.poolIndex = 0; this.crumb = 0;
    const nv = (max * this.sub + 1) * 2;
    this.pos = new Float32Array(nv * 3); this.uv = new Float32Array(nv * 2);
    const idx = [];
    for (let i = 0; i < max * this.sub; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.pos, 3); this.pa.setUsage(THREE.DynamicDrawUsage);
    this.ua = new THREE.BufferAttribute(this.uv, 2); this.ua.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pa); geo.setAttribute('uv', this.ua); geo.setIndex(idx);
    this.u = { uCol: { value: new THREE.Vector3(...color) }, uAlpha: { value: 1 }, uTime: { value: 0 } };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.u, ...silkBlend,
      vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`precision highp float; uniform vec3 uCol; uniform float uAlpha, uTime; varying vec2 vUv;
        ${NOISE_GLSL}
        ${silkGLSL}
        void main(){
          vec2 p = clamp(vUv,0.,1.);
          float w = (1.-p.x)*(1.-p.x*.55);
          gl_FragColor = silk(uCol,p.x,p.y,uAlpha*w,-uTime*2.,.32);
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 15;
    this.life = 0.16;
    this.cineActive = false;
    this.clear();
  }
  // During the ultimate, world time stops but the performer still moves.
  // Defer her newest pose until the VFX tick supplies its real interval.
  set cinemaClock(on) {
    if (this.cineActive === !!on) return;
    this.clear();
    this.cineActive = !!on;
    this.u.uAlpha.value = on ? .89 : 0;
  }
  get cinemaClock() { return this.cineActive; }
  push(base, tip, t) {
    if (this.cineActive) {
      this.cineBase=base; this.cineTip=tip;
      return;
    }
    this.sample(base,tip,t);
  }
  sample(base, tip, t) {
    const S = this.samples, head = S[0];
    // A teleport must not paint a streak through the entire arena.
    if (head && (t < head.time || t-head.time > this.life || base.distanceToSquared(head.b) > 9)) this.clear();
    if (S.length && this.parts && this.u.uAlpha.value > .46) {
      const d = head.t.distanceTo(tip), dt = t - head.time;
      // Light fragments are emitted per metre, never per frame. Match their
      // tangents to the tip and keep the largest burst to five particles.
      if (dt > 0 && d > 6*dt) {
        const col = this.u.uCol.value;
        _d.subVectors(tip,head.t).multiplyScalar(1/d);
        let x = .38-this.crumb;
        for (let n = 0; x <= d && n < 5; x += .38, n++) {
          _a.copy(head.t).addScaledVector(_d,x);
          const v = 1.6+Math.random()*1.6;
          this.parts.emit(_a.x,_a.y,_a.z, _d.x*v,_d.y*v+.55,_d.z*v,
            .17+.12*Math.random(), .045+.035*Math.random(),0, col.x*1.2,col.y*1.4,col.z*1.75, 4,2,2);
        }
        this.crumb = (this.crumb + d) % .38;
      }
    }
    // Coalesce time-stopped and very high refresh samples. Keep the newest
    // position exact while leaving space for a complete tail at normal speed.
    let item;
    if (S.length && (head.time === t || (S.length>1 && head.time-S[1].time < this.life / Math.max(1,this.max-3)))) item = head;
    else {
      item = this.pool[this.poolIndex];
      this.poolIndex = (this.poolIndex + 1) % this.max;
      if (S.length === this.max) S.pop();
      S.unshift(item);
    }
    item.b.copy(base); item.t.copy(tip); item.len = base.distanceTo(tip); item.time = t;
  }
  clear() {
    this.samples.length = 0; this.crumb = 0; this.mesh.geometry.setDrawRange(0,0);
    this.cineTime = 0; this.cineBase = this.cineTip = null;
  }
  put(i, b, tip, age) {
    const n = i*6, k = i*4, u = this.uv;
    b.toArray(this.pos,n); tip.toArray(this.pos,n+3);
    u[k] = u[k+2] = age; u[k+1] = 0; u[k+3] = 1;
  }
  update(now,dt=0) {
    if (this.cineActive) {
      now = this.cineTime += dt;
      this.u.uAlpha.value = .89;
      if (this.cineBase) this.sample(this.cineBase,this.cineTip,now);
      this.cineTime = now;
      this.cineBase = this.cineTip = null;
    }
    const S = this.samples, geo = this.mesh.geometry;
    // Keep one sample behind the tail: the strip always ends at exactly
    // zero opacity, even if presentation intervals are uneven.
    while (S.length>1 && now - S[S.length-2].time >= this.life) S.pop();
    if (S.length === 1 && now-S[0].time >= this.life) S.pop();
    if (S.length < 2 || this.u.uAlpha.value < .004) { geo.setDrawRange(0,0); return; }
    this.u.uTime.value = now; // stop the fibre motion with the action
    let i = 0;
    this.put(i++,S[0].b,S[0].t,(now-S[0].time)/this.life);
    for (let j=0;j<S.length-1;j++) {
      const a=S[Math.max(0,j-1)], b=S[j], c=S[j+1], d=S[Math.min(S.length-1,j+2)];
      const span=b.time-c.time;
      if (span<=0) continue;
      const end = Math.min(1, (b.time-now+this.life)/span);
      const sub = Math.max(1,Math.min(this.sub,Math.ceil(Math.max(span*158,b.t.distanceTo(c.t)*4)*end)));
      const ts = span/(a.time-c.time), te = span/(b.time-d.time);
      for (let k=1; k<=sub; k++) {
        const u=end*k/sub, w=u*u*(3-2*u), s=ts*u*(1-u)*(1-u), e=-te*u*u*(1-u);
        pathPoint(_a,a.b,b.b,c.b,d.b,_c,1-w,w,s,e);
        pathPoint(_b,a.t,b.t,c.t,d.t,_c,1-w,w,s,e);
        // The tip follows a curved trajectory about a moving base, so the
        // apparent blade length never shrinks between two sampled poses.
        _c.subVectors(_b,_a).setLength(b.len+(c.len-b.len)*u); _b.copy(_a).add(_c);
        this.put(i++,_a,_b,Math.min(1,(now-b.time+u*span)/this.life));
      }
    }
    geo.setDrawRange(0,Math.max(0,(i-1)*6));
    this.pa.updateRange.count = i*6; this.ua.updateRange.count = i*4;
    this.pa.needsUpdate = true; this.ua.needsUpdate = true;
  }
}

export class VFX {
  constructor(scene) {
    this.scene = scene;
    this.ultimate = moonFlower();
    scene.add(this.ultimate.mesh);
    this.crown=lunarCrown();scene.add(this.crown.mesh);
    this.echoes=new Echoes(scene);
    this.cuts=new CutSparks(scene);
    this.parts = new Particles(900);
    scene.add(this.parts.mesh);
    // slash arcs
    const arcGeo = (() => {
      const seg = 64, pos = [], uv = [], idx = [];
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
      const u = { uCol: { value: new THREE.Vector3(0.7, 0.4, 1) }, uK: { value: 0 }, uSeed: { value: Math.random() * 10 } };
      const m = new THREE.Mesh(arcGeo, new THREE.ShaderMaterial({
        uniforms: u, ...silkBlend,
        vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`precision highp float; uniform vec3 uCol; uniform float uK, uSeed; varying vec2 vUv;
          ${NOISE_GLSL}
          ${silkGLSL}
          void main(){
            float x = clamp(vUv.x,0.,1.), y = clamp(vUv.y,0.,1.);
            float sweep = 1.65*uK-.02;
            float age = clamp(sweep-x,0.,1.);
            float head = (1.-smoothstep(sweep,sweep+.09,x))*(1.-smoothstep(.0,.83,age));
            float ends = smoothstep(0.,.075,x)*(1.-smoothstep(.91,1.,x));
            float weight = head*ends*(1.-uK*uK);
            float crest = 1.-smoothstep(.0,.21,age);
            gl_FragColor = silk(uCol,age,y,weight,uSeed-2.*uK,crest*.85);
          }`,
      }));
      m.visible = false; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 16;
      scene.add(m); this.arcs.push({ m, u, t: 0, dur: 0, s0: 1, s1: 1 });
    }
    this.arcI = 0;
    // rings
    const ringGeo = new THREE.RingGeometry(0.72, 1.0, 96, 1);
    this.rings = [];
    for (let i = 0; i < 14; i++) {
      const u = { uCol: { value: new THREE.Vector3(1, 1, 1) }, uK: { value: 0 }, uCue: { value: 0 } };
      const m = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: /* glsl */`varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`precision highp float; uniform vec3 uCol; uniform float uK, uCue; varying vec2 vP;
          void main(){
            float t = clamp((length(vP)-.72)/.28,0.,1.);
            if (uCue>.5) {
              gl_FragColor=vec4(uCol*t*t*(1.-smoothstep(.92,1.,t))*(1.-uK)*1.1,1.);
              return;
            }
            float angle = atan(vP.y,vP.x)+uK*.37;
            float edge = t-.89;
            float outer = .8/(1.+edge*edge*125.)+.13*t*t;
            float inner = t-.47-.06*sin(angle*6.);
            float ripples = .36*smoothstep(-.45,.42,sin(angle*12.))/(1.+inner*inner*380.);
            float wake = t-.24;
            float ticks = .29*smoothstep(.86,.99,cos(angle*48.)) / (1.+wake*wake*74.);
            float rim = (outer+ripples+ticks)*smoothstep(.01,.18,t)*(1.-smoothstep(.92,1.,t));
            gl_FragColor = vec4(uCol*rim*(1.-uK),1.);
          }`,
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
    this.beamTime = { value: 0 };
    this.beamMesh = new THREE.Mesh(bg, new THREE.ShaderMaterial({
      uniforms: { uTime: this.beamTime },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec4 aCol; varying vec2 vUv; varying vec4 vC; void main(){ vUv = uv; vC = aCol; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; varying vec4 vC; uniform float uTime;
        void main(){
          float y = abs(vUv.y - 0.5) * 2.0;
          float ends = smoothstep(0.0, .03, vUv.x) * (1.0-smoothstep(.97, 1.0, vUv.x));
          float halo = exp(-y * y * 3.5) * 0.45;
          vec3 light = vC.rgb * halo;
          if (vC.b - max(vC.r,vC.g) > .38) {
            // A tight cyan thread with violet light splitting away behind the dash.
            float whorl = .19*sin(vUv.x*9.-uTime*5.)+.05*cos(vUv.x*17.+uTime*11.);
            float d = y - (.22 + .48*(1.-vUv.x) + whorl);
            light += vec3(.40,1.14,1.86)*exp(-74.*y*y) + vC.rgb*(.58/(1.+d*d*550.));
          } else {
            light += mix(vC.rgb,vec3(1.),.75)*exp(-y*y*28.)*1.8;
          }
          gl_FragColor = vec4(light*vC.a*ends,1.);
        }`,
    }));
    this.beamMesh.frustumCulled = false; this.beamMesh.layers.set(1); this.beamMesh.renderOrder = 17;
    scene.add(this.beamMesh);
    this.beams = Array.from({ length: this.beamN }, () => new Float32Array(11));
    this.beamCount = 0;
    this.trails = [];
    this.camPos = new THREE.Vector3();
  }
  addTrail(tr) { tr.parts = this.parts; this.trails.push(tr); this.scene.add(tr.mesh); }
  lunarField(center, floor, yaw) { this.ultimate.begin(center, floor, yaw); }
  lunarCrown(p,yaw,quiet) { this.crown.begin(p,yaw,quiet); }
  lunarDetonate(center, floor, yaw) { this.ultimate.burst(center, floor, yaw); }
  // ------- particle helpers
  sparks(pos, dir, n, o = {}) {
    const sp = o.speed || 7, spread = o.spread !== undefined ? o.spread : 0.6, c = o.color || [1.6, 1.0, 2.6], life = o.life || 0.4, size = o.size || 0.07, g = o.grav !== undefined ? o.grav : 9;
    for (let i = 0; i < n; i++) {
      let x = dir.x + (Math.random() * 2 - 1) * spread, y = dir.y + (Math.random() * 2 - 1) * spread, z = dir.z + (Math.random() * 2 - 1) * spread;
      const l = Math.hypot(x, y, z) || 1, s = sp * (0.35 + Math.random() * 0.9);
      this.parts.emit(pos.x, pos.y, pos.z, x / l * s, y / l * s, z / l * s, life * (0.5 + Math.random() * 0.8), size * (0.6 + Math.random() * 0.8), 0.0, c[0], c[1], c[2], g, o.drag || 1.5, sp >= 5 && i % 3 !== 0 ? 2 : 0);
    }
  }
  burst(pos, n, o = {}) {
    const sp = o.speed || 6, c = o.color || [1.6, 1.0, 2.6], life = o.life || 0.5, size = o.size || 0.09;
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1);
      const s = sp * (0.3 + Math.random());
      this.parts.emit(pos.x, pos.y, pos.z, Math.sin(ph) * Math.cos(th) * s, Math.abs(Math.cos(ph)) * s * (o.up || 1), Math.sin(ph) * Math.sin(th) * s, life * (0.5 + Math.random()), size * (0.5 + Math.random()), 0, c[0], c[1], c[2], o.grav !== undefined ? o.grav : 8, o.drag || 1.2, sp >= 5 && i % 3 === 0 ? 2 : 0);
    }
  }
  flare(pos, size = 1.2, color = [2, 1.6, 2.6], life = 0.14) {
    addStrikeLight(pos,size,color,life);
    // Retain the broad original warning star on red wind-ups.
    const warning = color[0] > 2.5 * Math.max(color[1],color[2]);
    this.parts.emit(pos.x, pos.y, pos.z, 0, 0, 0, life, size, size * 1.6, color[0], color[1], color[2], 0, 0, warning ? 1 : 3);
  }
  parry(pos, size = 2.4, life = .18) {
    addStrikeLight(pos,size,[2.7,1.78,.59],life);
    this.parts.emit(pos.x,pos.y,pos.z,0,0,0,life,size,size*1.55,2.7,1.78,.59,0,0,4);
  }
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
  beam(a, b, width, color, alpha = 1) {
    if (this.beamCount >= this.beamN || width <= 0 || alpha <= 0) return;
    const B = this.beams[this.beamCount++];
    B[0] = a.x; B[1] = a.y; B[2] = a.z; B[3] = b.x; B[4] = b.y; B[5] = b.z;
    B[6] = width; B[7] = color[0]; B[8] = color[1]; B[9] = color[2]; B[10] = alpha;
  }
  update(dt, now, camera, floorY, pxScale, strikeDt = dt, rawDt = strikeDt) {
    stepStrikeLights(dt);
    this.cuts.step(strikeDt,camera);
    this.camPos.setFromMatrixPosition(camera.matrixWorld);
    this.parts.u.uScale.value = pxScale;
    this.parts.update(dt, floorY);this.echoes.step(dt); this.ultimate.step(dt);
    this.crown.step(rawDt);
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
      g.u.uCue.value = g.lin ? 1 : 0;
      if (g.lin) { g.u.uK.value = k * 0.45; g.m.scale.setScalar(g.r0 + (g.r1 - g.r0) * k); }
      else { g.u.uK.value = k; g.m.scale.setScalar(g.r0 + (g.r1 - g.r0) * (1 - Math.pow(1 - k, 3))); }
    }
    for (const tr of this.trails) tr.update(tr.bladeClock ?? now,dt);
    // beams
    this.beamMesh.geometry.setDrawRange(0, this.beamCount * 6);
    if (this.beamCount === 0) return;
    this.beamTime.value = now;
    const P = this.bpa.array, C = this.bca.array;
    let i = 0;
    for (; i < this.beamCount; i++) {
      const B = this.beams[i];
      _a.set(B[0], B[1], B[2]); _b.set(B[3], B[4], B[5]);
      _c.subVectors(_b, _a); _d.addVectors(_a, _b).multiplyScalar(0.5).sub(this.camPos);
      _d.cross(_c).normalize().multiplyScalar(B[6] * 0.5);
      const o = i * 12;
      P[o] = _a.x - _d.x; P[o + 1] = _a.y - _d.y; P[o + 2] = _a.z - _d.z; P[o + 3] = _a.x + _d.x; P[o + 4] = _a.y + _d.y; P[o + 5] = _a.z + _d.z;
      P[o + 6] = _b.x - _d.x; P[o + 7] = _b.y - _d.y; P[o + 8] = _b.z - _d.z; P[o + 9] = _b.x + _d.x; P[o + 10] = _b.y + _d.y; P[o + 11] = _b.z + _d.z;
      for (let k = 0; k < 4; k++) { C[i * 16 + k * 4] = B[7]; C[i * 16 + k * 4 + 1] = B[8]; C[i * 16 + k * 4 + 2] = B[9]; C[i * 16 + k * 4 + 3] = B[10]; }
    }
    this.bpa.updateRange.count = i * 12; this.bca.updateRange.count = i * 16;
    this.bpa.needsUpdate = true; this.bca.needsUpdate = true;
    this.beamCount = 0;
  }
  clearAll() {
    clearStrikeLights();
    this.cuts.clear();
    this.echoes.clear(); this.ultimate.mesh.visible = false;
    this.crown.mesh.visible=false;
    for (const a of this.arcs) a.m.visible = false;
    for (const g of this.rings) g.m.visible = false;
    this.parts.life.fill(0); this.parts.s.fill(0); this.parts.mesh.visible = false;
    this.beamCount = 0; this.beamMesh.geometry.setDrawRange(0,0);
    for (const t of this.trails) { t.cinemaClock = false; t.clear(); }
  }
}
