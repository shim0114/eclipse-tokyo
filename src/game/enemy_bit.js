// 自爆蜂 — loitering munitions that come in packs. They circle her, then one at a time (as many as there are melee tokens)
// lock on and fly into the ground where she stands.
//   lock 0.8 s: the bit stops, its warhead flares, a red disc (r 1.7) appears under her and a thin red line joins the two;
//   dive ~0.3 s at 24 m/s; the blast is unblockable: 60. One sword blow kills a bit, and a bit killed while it locks is defused.
// Kill them first (wide swings and 朧一閃 clear a pack) or keep moving.
import { Enemy, registerEnemy } from './enemies.js';
import { makeBitModel } from '../char/mech_bit.js';
import { makeBlob } from '../char/android.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V();
const rand = (a, b) => a + Math.random() * (b - a);
const BLAST_R = 1.7, LOCK = 0.8, DIVE_V = 24;

export class BitEnemy extends Enemy {
  constructor(G, x, z) {
    super(G, 'bit', x, z);
    this.hp = this.maxHp = 30 * G.diff.hp; this.poise = this.maxPoise = 10; this.radius = 0.4; this.hitHeight = 1.5;
    this.glow = [1.0, 0.3, 0.1];
    const M = makeBitModel(); this.M = M; this.inst = M.inst; this.group = M.group; this.mesh = M.mesh;
    this.group.scale.setScalar(1.25); this.group.rotation.order = 'YXZ'; G.scene.add(this.group);
    this.blob = makeBlob(0.4); G.scene.add(this.blob);
    this.alt = 1.5; this.pitch = 0; this.hover = Math.random() * 6;
    this.orbA = Math.atan2(x - G.player.pos.x, z - G.player.pos.z); this.orbR = rand(5.5, 8.5); this.orbDir = Math.random() < 0.5 ? 1 : -1;
    this.cool = rand(1.6, 4.6); this.tgt = V(); this.from = V();
    this.inst.setDissolve(1);
    this.spawnFx(); this.sync();
  }
  sync(dt = 0) {
    const g = this.group;
    g.position.set(this.pos.x, this.pos.y + this.alt + Math.sin(this.hover) * 0.12, this.pos.z); const dive=this.state==='dive'?Math.min(1,this.t/this.diveT):0;
    const tuck=dive*dive*(3-2*dive);
    // Follow the actual lock, independently of its flashing warning light.
    const fold=this.state==='lock'?Math.min(this.t/LOCK,1):this.state==='dive'?1:0;
    this.M.articulate(dt,fold);
    g.rotation.set(this.pitch-.085*Math.sin(Math.PI*dive),this.yaw,Math.sin(this.hover*.7)*.15+tuck*Math.PI*2);
    this.blob.position.set(this.pos.x, this.pos.y + 0.02, this.pos.z); this.blob.visible = this.alive;
    this.hitHeight = this.alt;
  }
  onHit(o) { super.onHit(o); }
  kill(o) { super.kill(o); this.disc = null; }
  // it goes off: no kill is scored for a bit that reaches the ground
  detonate() {
    const G = this.G, p = G.player, t = this.tgt;
    this.alive = false; this.hittable = false; this.targetable = false; this.dropToken(); this.clearTeles(); this.disc = null;
    this.set('dead'); this.blown = true;
    _a.set(t.x, this.pos.y + 0.3, t.z);
    G.vfx.burst(_a, 22, { speed: 9, color: [2.8, 1.2, 0.5] }); G.vfx.flare(_a, 3.4, [3, 1.8, 0.8], 0.14); G.vfx.ring(_a.setY(this.pos.y + 0.06), 0.3, BLAST_R + 0.5, [2.8, 1.0, 0.4], 0.35);
    G.audio.sfx('explode', 0.6, 1.2 + Math.random() * 0.3); G.cam.shake(0.22);
    if (Math.hypot(p.hitPos.x - t.x, p.hitPos.z - t.z) < BLAST_R) p.tryHit({ dmg: 60 * G.diff.dmg, from: _a, unblockable: true, knock: 7, owner: this });
  }
  update(dt) {
    const G = this.G, p = G.player, I = this.inst;
    this.t += dt; this.cool -= dt; this.hover += dt * 4;
    const d = this.dist(), dirP = this.dirP();
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); I.setFlash(1, 1, 1, this.flash * 0.85); }
    const E = I.emis;
    switch (this.state) {
      case 'spawn': {
        I.setDissolve(Math.max(0, 1 - this.t / 0.6));
        if (this.t > 0.7) { this.hittable = this.targetable = true; this.set('fly'); }
        break;
      }
      case 'fly': {
        // a loose ring around her; each bit keeps its own radius and direction
        this.orbA += this.orbDir * dt * 0.85;
        const tx = p.pos.x + Math.sin(this.orbA) * this.orbR, tz = p.pos.z + Math.cos(this.orbA) * this.orbR;
        const dx = tx - this.pos.x, dz = tz - this.pos.z, dl = Math.hypot(dx, dz) || 1, sp = Math.min(7.5, dl * 3);
        this.vel.x += (dx / dl * sp - this.vel.x) * Math.min(1, dt * 4); this.vel.z += (dz / dl * sp - this.vel.z) * Math.min(1, dt * 4);
        this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.inside();
        this.turn(dirP, 6, dt); this.pitch += (0.1 - this.pitch) * Math.min(1, dt * 5);
        this.alt += (1.55 + Math.sin(this.hover * 0.5) * 0.25 - this.alt) * Math.min(1, dt * 3);
        E.w += (0.6 - E.w) * Math.min(1, dt * 6);
        if (this.cool <= 0 && d < 11 && this.takeToken('melee')) {
          this.set('lock');
          this.tgt.set(p.pos.x + p.vel.x * 0.2, p.pos.y, p.pos.z + p.vel.z * 0.2);
          this.disc = this.tele(this.tgt.x, this.tgt.z, BLAST_R, LOCK + 0.35);
          G.audio.sfx('warn', 0.45, 1.9);
          if (!G.toldBit) { G.toldBit = 1; G.hud.say('イナバ', '自爆蜂です！ 赤い円に突っ込んできます——先に斬るか、円から出て！', 4.0); }
        }
        break;
      }
      case 'lock': {
        this.vel.multiplyScalar(Math.exp(-dt * 6)); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
        const yawT = Math.atan2(this.tgt.x - this.pos.x, this.tgt.z - this.pos.z);
        this.turn(yawT, 12, dt);
        const hd = Math.hypot(this.tgt.x - this.pos.x, this.tgt.z - this.pos.z);
        this.pitch += (Math.atan2(this.alt - 0.4, Math.max(0.5, hd)) - this.pitch) * Math.min(1, dt * 8);
        this.alt += (2.2 - this.alt) * Math.min(1, dt * 4);
        const k = Math.min(1, this.t / LOCK);
        E.w = 1 + k * 2.2 + (Math.sin(this.t * 40) > 0 ? 0.6 : 0);
        if (this.disc) this.disc.w = k * 0.8;
        _a.copy(this.group.position); _b.set(this.tgt.x, this.pos.y + 0.1, this.tgt.z);
        G.vfx.beam(_a, _b, 0.03 + 0.04 * k, [1.9, 0.22, 0.16], 0.4 + 0.4 * k);
        if (this.t >= LOCK) { this.set('dive'); this.from.set(this.pos.x, this.alt, this.pos.z); this.diveT = Math.max(0.12, Math.hypot(hd, this.alt) / DIVE_V); G.audio.sfx('skill', 0.4, 1.7); }
        break;
      }
      case 'dive': {
        const k = Math.min(1, this.t / this.diveT);
        this.pos.x = this.from.x + (this.tgt.x - this.from.x) * k; this.pos.z = this.from.z + (this.tgt.z - this.from.z) * k;
        this.alt = this.from.y + (0.35 - this.from.y) * k;
        E.w = 3.4;
        if (this.disc) this.disc.w = 0.8 + 0.2 * k;
        _a.copy(this.group.position);
        _b.set(this.pos.x,this.pos.y+this.alt,this.pos.z);
        G.vfx.beam(_a,_b,.111,[2.6,.49,.1],.9);
        if(dt>0&&this.t>=(this.moteT||0)){
          G.vfx.glow(_a,.46,[2.8,.8,.24],.164);
          this.moteT=this.t+.016;
        }
        if (k >= 1) { this.sync(dt); this.detonate(); return; }
        break;
      }
      case 'dead': {
        if (this.blown) { I.setDissolve(1); this.blob.visible = false; if (this.t > 0.1) this.remove = true; return; }
        I.setDissolve(Math.min(1, this.t / 0.45)); this.alt = Math.max(0.2, this.alt - dt * 3); this.pitch += dt * 6;
        this.physics(dt); this.sync(dt);
        if (this.t > 0.5) this.remove = true;
        return;
      }
      default: break;
    }
    this.sync(dt);
    if (this.beamT > 0) { this.beamT -= dt; _a.set(this.pos.x, this.pos.y, this.pos.z); _b.set(this.pos.x, this.pos.y + 16, this.pos.z); G.vfx.beam(_a, _b, 0.5 * (this.beamT / 0.5), this.glow.map((v) => v * 1.5), this.beamT / 0.5); }
  }
  inside() { const st = this.G.stage, dx = this.pos.x - st.cx, dz = this.pos.z - st.cz, dd = Math.hypot(dx, dz), R = st.arena - 0.5; if (dd > R) { this.pos.x = st.cx + dx / dd * R; this.pos.z = st.cz + dz / dd * R; } }
  breakPoise() { this.poise = this.maxPoise; }
  dispose() { this.G.scene.remove(this.group); this.G.scene.remove(this.blob); this.mesh.skeleton.dispose(); this.clearTeles(); }
}
registerEnemy('bit', (G, x, z) => new BitEnemy(G, x, z));
