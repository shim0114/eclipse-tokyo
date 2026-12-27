// Realistic city kit — putting a district together: ground + light map, rain, the arena's barrier fence, the environment
// picture for reflective surfaces, quality switching, and the stage object the game flow expects.
import { GU } from '../char/toon.js';
import { KU, makeKitRain, captureEnv } from './realkit.js';
import { bakeLightmap, makeGround } from './kit_ground.js';

// energy fence at the arena edge: only shows where the player comes near it
export function makeBarrierWall(arena, h = 7) {
  const u = { uTime: KU.uTime, uPlayer: { value: new THREE.Vector3() } };
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(arena, arena, h, 96, 1, true), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`precision highp float; uniform float uTime; uniform vec3 uPlayer; varying vec3 vW; varying vec2 vUv;
      void main(){ float d = length(vW.xz - uPlayer.xz); float near = smoothstep(9.0, 1.5, d);
        vec2 g = vec2(vUv.x * 150.0, vW.y * 1.4); vec2 f = abs(fract(g) - 0.5);
        float hex = smoothstep(0.42, 0.5, max(f.x, f.y));
        float scan = 0.5 + 0.5 * sin(vW.y * 6.0 - uTime * 4.0);
        float a = near * (hex * 0.9 + 0.08 + scan * 0.1) * smoothstep(7.0, 0.0, vW.y);
        gl_FragColor = vec4(vec3(1.0, 0.22, 0.28) * a * 1.4, 1.0); }`,
  }));
  wall.position.y = h / 2; wall.layers.set(1); wall.renderOrder = 7;
  return { mesh: wall, u };
}

// o: { name, arena, painter, ground: {...}, sky, facades, facadeOpts, signs, toon(GU), rain: { box, alpha }, envGain, wet }
export function assembleStage(kit, o) {
  const G = kit.G, root = kit.root;
  const st = { root, name: o.name, arena: o.arena || 23, groundY: 0, cx: 0, cz: 0, wet: o.wet !== false, kit, sky: o.sky };
  if (o.sky) root.add(o.sky.mesh);
  if (o.facades) o.facades.build(root, o.facadeOpts || {});
  if (o.signs && o.signs.n) root.add(o.signs.build());
  kit.finish();
  // ground: painted layout + baked light of every static lamp and sign
  const tex = o.painter.finish();
  const lm = bakeLightmap(kit.lights, o.painter.size, kit.q.lm);
  const ground = makeGround(kit, Object.assign({ size: o.painter.size, tA: tex.tA, tS: tex.tS, lm, arena: st.arena + 0.6 }, o.ground || {}));
  root.add(ground.mesh); st.ground = ground;
  st.tele = ground.tele; st.addTele = ground.addTele; st.freeTele = ground.freeTele; st.clearTele = ground.clearTele; st.setReflection = ground.setReflection;
  const dyn = kit.lights.filter((L) => L.dyn);
  // weather
  const rainMax = 3400, rain = makeKitRain(rainMax, (o.rain && o.rain.box) || [36, 24, 36]);
  if (o.rain && o.rain.alpha !== undefined) rain.u.uAlpha.value = o.rain.alpha;
  rain.mesh.geometry.setDrawRange(0, Math.round(rainMax * Math.min(1, kit.q.rain / 1.3)) * 2);
  root.add(rain.mesh); st.rain = rain;
  const wall = makeBarrierWall(st.arena + 0.6); root.add(wall.mesh);
  kit.onQuality = (q) => {
    ground.setQuality(q, G.quality.refl > 0);
    if (o.facades) o.facades.setQuality(q);
    rain.mesh.geometry.setDrawRange(0, Math.round(rainMax * Math.min(1, q.rain / 1.3)) * 2);
    if (kit.coneMesh) kit.coneMesh.visible = q.cones;
    if (o.onQuality) o.onQuality(q, G.qname);
  };
  st.applyMood = () => {
    if (o.toon) o.toon(GU);
    kit.apply();
    if (st.envTex) { GU.uEnvMap.value = st.envTex; GU.uEnvGain.value = o.envGain || 1.25; }
  };
  st.update = (dt, t) => {
    kit.update(dt, t);
    const cam = G.camera;
    rain.u.uCenter.value.copy(cam.position);
    wall.u.uPlayer.value.copy(G.player ? G.player.pos : cam.position);
    ground.setDyn(dyn);
    if (o.update) o.update(dt, t);
  };
  // the district as reflective surfaces see it
  try {
    kit.apply();
    st.envTex = captureEnv(G.renderer, root, new THREE.Vector3(0, 2.4, 0), [rain.mesh, wall.mesh].concat(kit.fx), kit.q.env / 2, kit.q.env);
  } catch (e) { console.warn('[kit] environment capture failed', e); st.envTex = null; }
  st.dispose = () => { const t = st.envTex; if (t && t.userData && t.userData.rt) { t.userData.rt.dispose(); st.envTex = null; } if (o.dispose) o.dispose(); };
  return st;
}
