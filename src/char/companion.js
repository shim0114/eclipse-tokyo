// "Inaba": a palm-sized rabbit-eared navigator drone that follows Kaguya.
import { makeToonSet, applyToonSet, solidSurf } from './toon.js';

const _t = new THREE.Vector3();

export class Companion {
  constructor(scene) {
    const g = new THREE.Group();
    this.sets = [];
    const mk = (geo, surf, outline = true) => { const s = makeToonSet(surf, { outline, shadow: false }); s.uniforms.uOutlineW.value = 0.0014; this.sets.push(s); const m = new THREE.Mesh(geo, applyToonSet(geo, s)); m.frustumCulled = false; return m; };
    const white = solidSurf({ color: [0.96, 0.95, 0.99], spec: 0.5, gloss: 60 });
    const dark = solidSurf({ color: [0.12, 0.11, 0.18], spec: 0.5, gloss: 60 });
    const glow = solidSurf({ color: [0.5, 0.9, 1.0], emis: [1.0, 2.2, 2.8] });
    const pink = solidSurf({ color: [1.0, 0.6, 0.85], emis: [1.6, 0.6, 1.2] });
    const body = mk(new THREE.SphereGeometry(0.085, 18, 14), white); body.scale.set(1, 0.9, 0.95); g.add(body);
    const visor = mk(new THREE.SphereGeometry(0.07, 16, 10, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.3), dark); visor.rotation.x = Math.PI / 2; visor.position.z = 0.022; visor.scale.set(1.0, 1.0, 1.0); g.add(visor);
    this.eyes = [];
    for (const m of [1, -1]) { const e = mk(new THREE.SphereGeometry(0.014, 8, 6), glow, false); e.position.set(m * 0.03, 0.006, 0.083); e.scale.set(1, 1.5, 0.6); g.add(e); this.eyes.push(e); }
    this.ears = [];
    for (const m of [1, -1]) {
      const piv = new THREE.Group(); piv.position.set(m * 0.04, 0.06, -0.01); g.add(piv);
      const ear = mk(new THREE.CylinderGeometry(0.016, 0.022, 0.16, 8), white); ear.position.y = 0.08; piv.add(ear);
      const tip = mk(new THREE.SphereGeometry(0.02, 8, 6), pink, false); tip.position.y = 0.165; piv.add(tip);
      piv.rotation.z = -m * 0.22; this.ears.push({ piv, m, a: 0, v: 0 });
    }
    const tail = mk(new THREE.SphereGeometry(0.028, 8, 6), white); tail.position.set(0, -0.02, -0.085); g.add(tail);
    const ring = mk(new THREE.TorusGeometry(0.1, 0.006, 6, 24), glow, false); ring.rotation.x = Math.PI / 2; ring.position.y = -0.07; g.add(ring); this.ring = ring;
    this.group = g; scene.add(g);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.t = Math.random() * 10; this.talk = 0; this.inited = false;
  }
  setVisible(v) { this.group.visible = v; }
  update(dt, player, camera) {
    this.t += dt; this.talk = Math.max(0, this.talk - dt);
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    // hover off her left shoulder, a little behind
    _t.set(player.pos.x + c * 0.62 - s * 0.35, player.pos.y + 1.72 + Math.sin(this.t * 2.1) * 0.05, player.pos.z - s * 0.62 - c * 0.35);
    if (!this.inited) { this.pos.copy(_t); this.inited = true; }
    const old = this.pos.clone();
    this.pos.lerp(_t, 1 - Math.exp(-dt * 4.5));
    this.vel.subVectors(this.pos, old).multiplyScalar(1 / Math.max(dt, 1e-3));
    const g = this.group;
    g.position.copy(this.pos);
    // face where she is facing, glance at the camera while talking
    let yaw = player.yaw;
    if (this.talk > 0 && camera) yaw = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z);
    let d = ((yaw - g.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    g.rotation.y += d * Math.min(1, dt * 6);
    g.rotation.z = Math.sin(this.t * 1.3) * 0.08;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    for (const e of this.ears) {
      const target = -Math.min(1.0, sp * 0.12) + (this.talk > 0 ? Math.sin(this.t * 18) * 0.25 : 0);
      e.v += ((target - e.a) * 90 - e.v * 9) * Math.min(dt, 0.033); e.a += e.v * Math.min(dt, 0.033);
      e.piv.rotation.x = e.a; e.piv.rotation.z = -e.m * (0.22 + Math.sin(this.t * 2 + e.m) * 0.04);
    }
    const blink = (this.t % 3.4) < 0.1 ? 0.15 : 1;
    for (const e of this.eyes) e.scale.y = 1.5 * blink * (this.talk > 0 ? 1.15 : 1);
    this.ring.rotation.z += dt * 3;
  }
}
