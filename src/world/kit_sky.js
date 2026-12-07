// Realistic city kit — the sky over an occupied city: low overcast lit from below by the districts, the eclipsed moon
// behind the veil, the orbital elevator as a thread of light, sweeping searchlights and imperial patrol craft.
import { NOISE_GLSL } from '../char/toon.js';
import { KU, KIT_GLSL, registerMat, Batch, stdMaterial, GlowSet, ConeSet, hex3 } from './realkit.js';

// o: { moonDir, moonSize, moonCol, eclipse, cloud (relief 0..1), cloudLit / cloudDark (multipliers on the mean sky colour for
//      bright bellies and dark gaps), pillar (0..1), pillarDir (where the keep stands), pillarW (1 = a stem 1.5 degrees wide; default 4), pillarTop (sine of the elevation where the cloud has swallowed it), hot: [[dirx, dirz, strength, sharp, colour], x3] }
export function makeKitSky(o = {}) {
  const hot = o.hot || [];
  const u = Object.assign({}, KU, {
    uCloudLit: { value: new THREE.Color(o.cloudLit || 0xffe9dc).multiplyScalar(o.cloudGain || 1.45) }, uCloudDark: { value: new THREE.Color(o.cloudDark || 0x6a7694) },
    uMoonDir: { value: (o.moonDir || new THREE.Vector3(0.1, 0.5, 0.86)).clone().normalize() }, uMoonCol: { value: new THREE.Color(o.moonCol || 0xfff0f4) },
    uMoonSize: { value: o.moonSize || 0.07 }, uEclipse: { value: o.eclipse !== undefined ? o.eclipse : 0.4 }, uCloud: { value: o.cloud !== undefined ? o.cloud : 0.85 },
    uPillar: { value: o.pillar !== undefined ? o.pillar : 1 }, uPillarGlow: { value: o.pillarGlow || 0 }, uPillarW: { value: o.pillarW || 4.0 }, uPillarTop: { value: o.pillarTop || 0.46 }, uPillarDir: { value: (o.pillarDir || new THREE.Vector3(0.75, 0, -0.66)).clone().normalize() },
    uHot: { value: [0, 1, 2].map((i) => { const h = hot[i]; if (!h) return new THREE.Vector4(1, 0, 0, 4); const l = Math.hypot(h[0], h[1]) || 1; return new THREE.Vector4(h[0] / l, h[1] / l, h[2], h[3]); }) },
    uHotCol: { value: [0, 1, 2].map((i) => new THREE.Color(hot[i] ? hot[i][4] : 0x000000)) },
  });
  const mat = registerMat(new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, extensions: { derivatives: true },
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      precision highp float; varying vec3 vDir;
      uniform vec3 uCloudLit, uCloudDark, uMoonDir, uMoonCol, uPillarDir; uniform float uMoonSize, uEclipse, uCloud, uPillar, uPillarW, uPillarTop, uPillarGlow;
      uniform vec4 uHot[3]; uniform vec3 uHotCol[3];
      ${KIT_GLSL}
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y, hp = max(h, 0.0);
        // kitSky() is the mean colour of the overcast (and what distance fades to); the dome adds the relief around it
        vec3 col = kitSky(d);
        vec2 dh = normalize(d.xz + vec2(1e-5));
        vec3 hotC = vec3(0.0);
        for (int i = 0; i < 3; i++) { float a = max(dot(dh, uHot[i].xy), 0.0); hotC += uHotCol[i] * (pow(a, uHot[i].w) * uHot[i].z); }
        col += hotC * exp(-hp * 4.0);
        // the cloud deck seen from below: thick bellies catch the city's light, the gaps between them fall darker and bluer
        vec2 cp = d.xz / (hp + 0.16);
        float c1 = fbm(cp * 0.45 + vec2(uTime * 0.005, 0.0)), c2 = fbm(cp * 1.5 - vec2(0.0, uTime * 0.008) + 3.1), c3 = fbm(cp * 4.4 + 7.7);
        float dens = smoothstep(0.3, 0.72, c1 * 0.62 + c2 * 0.28 + c3 * 0.1);
        float relief = smoothstep(-0.02, 0.1, h) * uCloud;
        vec3 sky = col * mix(vec3(1.0), mix(uCloudDark, uCloudLit, dens), relief);
        // the moon behind the veil
        float md = dot(d, uMoonDir), ang = acos(clamp(md, -1.0, 1.0));
        vec3 mx = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), my = cross(mx, uMoonDir);
        vec2 mp = vec2(dot(d, mx), dot(d, my)) / uMoonSize;
        float disc = smoothstep(1.0, 0.9, length(mp));
        float crater = fbm(mp * 3.0 + 4.0) * 0.5 + fbm(mp * 9.0) * 0.25;
        vec3 moon = uMoonCol * (0.8 + 0.4 * crater) * (1.0 - 0.3 * dot(mp, mp));
        float ecl = smoothstep(1.25, 0.7, length(mp - vec2(1.9 - uEclipse * 1.75, 0.25)));        // soft penumbra, copper umbra
        moon = mix(moon, vec3(0.36, 0.08, 0.07) * (0.4 + crater), ecl);
        float veil = clamp(uCloud * (0.2 + 0.95 * dens * (0.6 + 0.6 * c3)), 0.0, 0.94);
        sky = mix(sky, moon * 1.5, disc * (1.0 - veil));
        // halo: moonlight soaking into the overcast around the disc
        sky += uMoonCol * (exp(-ang * 7.0) * 0.16 + exp(-ang * 26.0) * 0.3) * (1.0 - 0.55 * uEclipse) * (0.45 + 0.55 * dens);
        float cover = uCloud * dens;
        // the keep: the orbital elevator <Ame-no-Hashira> standing over the castle town — three strands tied by ring girders
        // on a flared base, running lights, the lift's lamp climbing; the overcast swallows it and only a thread of light goes on
        if (uPillar > 0.0) {
          vec3 pd = normalize(vec3(uPillarDir.x, 0.0, uPillarDir.z)); vec3 side = vec3(-pd.z, 0.0, pd.x);
          float lxz = max(length(d.xz), 1e-3), ax = dot(d, pd) / lxz, off = dot(d, side) / lxz;
          if (ax > 0.0 && h > -0.03 && abs(off) < 0.24) {
            float s = off / uPillarW, as = abs(s), aa = fwidth(off) / uPillarW * 1.2 + 1e-5, e = max(h, 0.0), ah = fwidth(h) * 1.2 + 1e-5;
            float strand = max(1.0 - smoothstep(0.0034 - aa, 0.0034 + aa, as), 1.0 - smoothstep(0.0026 - aa, 0.0026 + aa, abs(as - 0.0105)));
            float lvl = e / 0.042, fl = abs(fract(lvl) - 0.5) * 0.042;
            float girder = (1.0 - smoothstep(0.0022 - ah, 0.0022 + ah, fl)) * (1.0 - smoothstep(0.0135 - aa, 0.0135 + aa, as));
            float wb = 0.0135 + 0.07 * exp(-e / 0.03);
            float base = (1.0 - smoothstep(wb - aa, wb + aa, as)) * (1.0 - smoothstep(0.05, 0.11, e));
            float mask = max(max(strand, girder), base);
            float vis = (1.0 - smoothstep(uPillarTop - 0.26, uPillarTop, e)) * (1.0 - 0.5 * cover * smoothstep(0.1, 0.3, e)) * uPillar;
            vec3 body = col * 0.2 + uSkyGlow * exp(-e * 9.0) * 0.55 + vec3(0.02, 0.022, 0.03) * strand * (1.0 - smoothstep(0.0, 0.0034, as));
            body += vec3(1.0, 0.72, 0.42) * base * step(0.62, kHash2(floor(vec2(s * 1400.0, e * 900.0)))) * 0.3;         // lit floors of the base
            sky = mix(sky, body, mask * vis);
            vec2 q = vec2(as - 0.0105, fl / uPillarW);
            vec3 lights = vec3(0.55, 0.85, 1.4) * (1.0 - smoothstep(0.0007, 0.0015 + aa, length(q))) * 1.6;                 // running lights
            lights += vec3(1.6, 0.2, 0.16) * (1.0 - smoothstep(0.0008, 0.0017 + aa, length(vec2(as - 0.0135, fl / uPillarW)))) * step(0.5, fract(floor(lvl) * 0.3334)) * step(0.4, fract(uTime * 0.6));
            float le = fract(uTime * 0.012) * 0.46;
            lights += vec3(1.5, 1.2, 0.8) * exp(-sq((e - le) / (0.003 * uPillarW))) * (1.0 - smoothstep(0.003, 0.0042 + aa, as));   // the lift on its way up
            // guide lights running up the strands in dashes
            float dash = step(0.5, fract(e / 0.0105 - uTime * 0.25)) * (1.0 - smoothstep(0.0, 0.0011 + aa, min(as, abs(as - 0.0105))));
            lights += vec3(0.4, 0.7, 1.2) * dash * 0.55;
            sky += lights * vis;
            // neon wards: pulses of light climb the strands and the wet air round the stem glows with them
            float climb = fract(e * 7.0 - uTime * 0.2);
            sky += vec3(0.3, 0.7, 1.6) * (uPillarGlow * (exp(-sq(s / 0.017)) * (0.07 + 0.3 * exp(-climb * 7.0)) + exp(-sq(s / 0.0045)) * 0.9 * exp(-climb * 12.0)) * (1.0 - smoothstep(uPillarTop - 0.2, uPillarTop + 0.04, e)) * uPillar);
            // where it enters the cloud its lamps soak the overcast; above, a bead-strung thread
            sky += vec3(0.4, 0.5, 0.9) * exp(-sq(s / 0.035)) * exp(-sq((e - uPillarTop + 0.1) / 0.1)) * 0.11 * uPillar * (0.4 + 0.6 * dens);
            float w = min(aa * uPillarW + 0.0009, 0.02);
            float line = (1.0 - smoothstep(w * 0.5, w * 1.5, abs(off))) * smoothstep(uPillarTop - 0.16, uPillarTop - 0.02, e) * (1.0 - smoothstep(0.9, 0.98, h));
            sky += vec3(0.7, 0.82, 1.35) * line * (0.5 + 0.5 * step(0.8, fract(h * 22.0 - uTime * 0.3))) * uPillar * (1.0 - 0.75 * cover);
          }
        }
        gl_FragColor = vec4(sky, 1.0);
      }`,
  }));
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  // drawn after every other opaque thing, at the far plane with the depth test on: only the sky that is actually seen gets shaded
  mesh.frustumCulled = false; mesh.renderOrder = 90; mesh.scale.setScalar(900);
  return { mesh, u };
}

// ------------------------------------------------------------------ searchlights sweeping the cloud base
// list: [{ p: [x,y,z], az, el, amp, speed, len, col }]
export function makeSearchlights(list) {
  const N = 6, pos = [], ab = [], base = [], ang = [], col = [], idx = [];
  let n = 0;
  for (const s of list) {
    const c = hex3(s.col || 0xbfd0ff), b0 = n;
    for (let k = 0; k <= N; k++) for (const sd of [-1, 1]) {
      pos.push(s.p[0], s.p[1], s.p[2]); ab.push(k / N, sd, s.len || 320); base.push(s.p[0], s.p[1], s.p[2]); ang.push(s.az, s.el, s.amp || 0.5, s.speed || 0.12); col.push(c[0], c[1], c[2]); n++;
    }
    for (let k = 0; k < N; k++) { const i = b0 + k * 2; idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(ab, 3));
  g.setAttribute('aAng', new THREE.Float32BufferAttribute(ang, 4)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: KU.uTime, uKitFog: KU.uKitFog }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec3 aB; attribute vec4 aAng; attribute vec3 aCol; uniform float uTime; uniform vec4 uKitFog; varying vec2 vB; varying vec3 vC;
      void main(){
        float az = aAng.x + sin(uTime * aAng.w + aAng.x * 7.0) * aAng.z, el = aAng.y + 0.1 * sin(uTime * aAng.w * 0.7 + aAng.x * 3.0);
        vec3 dir = vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
        vec3 c = position + dir * (aB.x * aB.z);
        vec3 sd = normalize(cross(dir, cameraPosition - c));
        vec3 p = c + sd * aB.y * mix(0.9, 15.0, aB.x);
        // the beam dies where it enters the cloud
        float inCloud = smoothstep(uKitFog.y + uKitFog.z * 0.6, uKitFog.y, c.y);
        vB = vec2(aB.x, aB.y); vC = aCol * inCloud;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`precision highp float; varying vec2 vB; varying vec3 vC;
      void main(){ float a = pow(clamp(1.0 - abs(vB.y), 0.0, 1.0), 1.6) * pow(clamp(1.0 - vB.x, 0.0, 1.0), 0.8) * (0.25 + 0.75 * smoothstep(0.0, 0.03, vB.x)); gl_FragColor = vec4(vC * a * 0.3, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 4;
  return mesh;
}

// ------------------------------------------------------------------ imperial patrol craft (a slow dark hull with running lights and a search beam)
// path(t) -> [x, y, z]; returns { group, update(t) }
export function makePatrolCraft(o = {}) {
  const b = new Batch(), hull = { col: 0x16171d, rough: 0.34, metal: 0.85 }, trim = { col: 0x2a2c36, rough: 0.4, metal: 0.8 };
  // hull: a long keel with a wedge prow, two outriggers, a dorsal fin
  b.box(0, 0, 0, 2.6, 1.1, 9, hull); b.box(0, 0.45, -0.8, 1.9, 0.6, 5.2, trim);
  b.quad([-1.3, -0.55, 4.5], [1.3, -0.55, 4.5], [0.25, -0.2, 8.2], [-0.25, -0.2, 8.2], hull);
  b.quad([-1.3, 0.55, 4.5], [-0.25, 0.1, 8.2], [0.25, 0.1, 8.2], [1.3, 0.55, 4.5], hull);
  b.quad([-1.3, -0.55, 4.5], [-0.25, -0.2, 8.2], [-0.25, 0.1, 8.2], [-1.3, 0.55, 4.5], hull);
  b.quad([1.3, -0.55, 4.5], [1.3, 0.55, 4.5], [0.25, 0.1, 8.2], [0.25, -0.2, 8.2], hull);
  for (const s of [-1, 1]) { b.box(s * 3.1, -0.15, -1.2, 1.1, 0.7, 5.4, hull); b.box(s * 1.9, -0.1, -1.0, 1.6, 0.22, 2.2, trim); b.box(s * 3.1, -0.15, -4.1, 0.8, 0.5, 0.5, { col: 0xff5a3c, emis: 5, rough: 0.5 }); }
  b.box(0, 1.1, -3.2, 0.18, 1.5, 2.4, hull);
  b.box(0, -0.58, 1.0, 1.4, 0.06, 5.6, { col: 0xff2a3a, emis: 2.5, rough: 0.5 });           // crimson keel strip
  b.box(0, -0.75, 3.4, 0.7, 0.35, 0.7, trim);                                                // searchlight turret
  const mesh = b.build(stdMaterial({ detN: 0.25, detA: 0.5, doubleSide: true }));
  const group = new THREE.Group(); group.add(mesh);
  const glows = new GlowSet();
  glows.add([-3.1, -0.1, 1.6], [1.0, 0.12, 0.1], 3.2, 0.9, 2); glows.add([3.1, -0.1, 1.6], [0.2, 1.0, 0.4], 3.2, 0.9, 2);
  glows.add([0, 1.9, -3.2], [1.0, 1.0, 1.0], 2.6, 1.6, 2); glows.add([0, -0.8, 3.4], [0.8, 0.88, 1.0], 5.5, 0, 3);
  group.add(glows.build());
  const cones = new ConeSet(); cones.add([0, -0.9, 3.4], [0, -1, 0.28], o.beam || 70, (o.beam || 70) * 0.13, [0.62, 0.7, 0.9], 0.5, 12);
  const cone = cones.build(); group.add(cone);
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
  const path = o.path;
  return {
    group, cone,
    update(t) { const a = path(t), c = path(t + 0.4); p0.set(a[0], a[1], a[2]); p1.set(c[0], c[1], c[2]); group.position.copy(p0); group.lookAt(p1); group.rotateZ(Math.sin(t * 0.21) * 0.08); },
  };
}
