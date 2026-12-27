// 結界灯籠 — barrier projector: a hovering lantern that keeps to the back of the line.
//   barrier   it ties itself to the two nearest machines (a cyan beam, the machine glows cyan): blows on them do 15 %
//             and do not stagger them. Kill the lantern and the barrier fails: the machines it held are stunned.
//   曲射      every 6-8 s it lobs one shell: a red disc (r 2.5) fills for 1.4 s where she stands, then bursts: 80, unblockable.
// It has little armour and no weapon for close quarters: the priority target.
import { Enemy, registerEnemy } from './enemies.js';
import { makeToroModel } from '../char/mech_toro.js';
import { makeBlob } from '../char/android.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V();
const rand = (a, b) => a + Math.random() * (b - a);
const CY = [0.5, 2.0, 2.6], LINK_R = 15, SHELL_R = 2.5, SHELL_T = 1.4;

export class ToroEnemy extends Enemy {
  constructor(G, x, z) {
    super(G, 'toro', x, z);
    this.hp = this.maxHp = 260 * G.diff.hp; this.poise = this.maxPoise = 40; this.radius = 0.7; this.hitHeight = 1.6;
    this.glow = [0.3, 0.95, 1.0];
    const M = makeToroModel(); this.M = M; this.inst = M.inst; this.group = M.group; this.mesh = M.mesh;
    G.scene.add(this.group);
    this.blob = makeBlob(0.8); G.scene.add(this.blob);
    this.links = []; this.linkT = 0; this.pulseT = 0; this.hover = Math.random() * 6; this.spin = 0; this.stun = 0;
    this.cool = rand(4, 6); this.shell = null;
    this.inst.setDissolve(1);
    this.spawnFx(); this.sync(0);
  }
  sync(dt) {
    const g = this.group;
    g.position.set(this.pos.x, this.pos.y + this.hitHeight + Math.sin(this.hover) * 0.1, this.pos.z); g.rotation.y = this.yaw;
    const d=1-Math.exp(-dt*7), load=!!this.links.length && this.alive;
    this.linkGlow=(this.linkGlow||0)+((load?1:0)-(this.linkGlow||0))*d;
    this.M.articulate(dt, this.linkGlow);
    this.spin += dt*(.8+1.8*this.linkGlow);
    this.M.ring.rotation.set(.129*Math.sin(this.hover*.78),this.spin,this.linkGlow*.15*Math.cos(this.hover*.5),'YXZ');
    if(load&&dt>0&&this.G.time>=(this.moteT||0)){
      this.moteT=this.G.time+.078;
      _a.set(0,0,.625).applyQuaternion(this.M.ring.quaternion).add(this.M.ring.position)
        .applyQuaternion(g.quaternion).add(g.position);
      this.G.vfx.glow(_a,.135,CY,.39,.42);
    }
    this.blob.position.set(this.pos.x, this.pos.y + 0.02, this.pos.z); this.blob.visible = this.alive;
  }
  core(out) { return out.set(this.pos.x, this.pos.y + this.hitHeight + 0.2, this.pos.z); }
  onHit(o) { super.onHit(o); this.stun = 0.4; }
  breakPoise() { this.poise = this.maxPoise; this.stun = 1.2; }
  // a blow on a machine under the barrier
  wardHit(e, o) {
    const G = this.G;
    _a.set(e.pos.x, e.pos.y + (e.hitHeight || 1.1), e.pos.z);
    G.vfx.flare(_a, 1.8, CY, 0.12); G.vfx.ring(_a, 0.3, 1.3, CY, 0.25, false, _b.set(o.from.x - e.pos.x, 0, o.from.z - e.pos.z));
    G.audio.sfx('clash', 0.7, 1.5);
    if (!G.toldToro) { G.toldToro = 1; G.hud.say('イナバ', '結界で守られています！ 先に、後ろの灯籠を壊してください！', 4.0); }
  }
  relink() {
    const G = this.G;
    const C = [];
    for (const e of G.enemies) {
      if (e === this || !e.alive || e.isBoss || e.kind === 'toro' || e.kind === 'bit' || e.state === 'spawn') continue;
      if (e.ward && e.ward !== this && e.ward.alive && e.ward.links.indexOf(e) >= 0) continue;
      const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      if (d < (this.links.indexOf(e) >= 0 ? LINK_R + 2.5 : LINK_R)) C.push([d - (this.links.indexOf(e) >= 0 ? 3 : 0), e]);
    }
    C.sort((a, b) => a[0] - b[0]);
    this.links = C.slice(0, 2).map((c) => c[1]);
    for (const e of this.links) e.ward = this;
  }
  kill(o) {
    const G = this.G, L = this.links;
    super.kill(o);
    if (this.shell) { this.untele(this.shell.tl); this.shell = null; }
    // the barrier fails: what it held is thrown down
    let n = 0;
    for (const e of L) { if (!e.alive) continue; n++; e.ward = null; e.poise = 0; e.breakPoise(); _a.set(e.pos.x, e.pos.y + 1.2, e.pos.z); G.vfx.burst(_a, 14, { speed: 6, color: CY }); }
    this.links = [];
    if (n) G.hud.toast('結界消失');
  }
  update(dt) {
    const G = this.G, p = G.player, I = this.inst;
    this.t += dt; this.cool -= dt; this.hover += dt * 2.2;
    const d = this.dist(), dirP = this.dirP();
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); I.setFlash(1, 1, 1, this.flash * 0.85); }
    if (this.state === 'spawn') {
      I.setDissolve(Math.max(0, 1 - this.t / 0.7));
      if (this.t > 0.8) { this.hittable = this.targetable = true; this.set('float'); }
    } else if (this.state === 'dead') {
      I.setDissolve(Math.min(1, this.t / 0.6)); this.hitHeight = Math.max(0.6, this.hitHeight - dt * 1.6); this.group.rotation.z += dt * 0.8;
      this.physics(dt); this.sync(dt);
      if (this.t > 0.7) this.remove = true;
      return;
    } else {
      // ---- station: behind its own line, a dozen metres from her
      if (this.stun > 0) { this.stun -= dt; this.group.rotation.z = Math.sin(this.t * 30) * 0.12; }
      else {
        this.group.rotation.z *= Math.exp(-dt*6.3);
        let cx = 0, cz = 0, n = 0;
        for (const e of G.enemies) if (e !== this && e.alive && e.kind !== 'toro' && e.kind !== 'bit') { cx += e.pos.x; cz += e.pos.z; n++; }
        // behind its own line as she sees it: past the middle of the others, never nearer to her than ten metres
        let ax = this.pos.x - p.pos.x, az = this.pos.z - p.pos.z, back = 10;
        if (n) { const bx = cx / n - p.pos.x, bz = cz / n - p.pos.z, bl = Math.hypot(bx, bz); if (bl > 2.5) { ax = bx; az = bz; back = Math.max(10, bl + 5); } }
        const al = Math.hypot(ax, az) || 1;
        const st = G.stage;
        let tx = p.pos.x + ax / al * back, tz = p.pos.z + az / al * back;
        const dx0 = tx - st.cx, dz0 = tz - st.cz, dd = Math.hypot(dx0, dz0), RR = st.arena - 1.6;
        if (dd > RR) { tx = st.cx + dx0 / dd * RR; tz = st.cz + dz0 / dd * RR; }
        const dx = tx - this.pos.x, dz = tz - this.pos.z, dl = Math.hypot(dx, dz);
        if (dl > 0.6) this.move(Math.atan2(dx, dz), Math.min(d < 8 ? 3.6 : 2.8, dl * 1.5), dt);
        this.turn(dirP, 3, dt);
      }
      // ---- the barrier
      this.linkT -= dt; if (this.linkT <= 0) { this.linkT = 0.4; this.relink(); }
      this.pulseT -= dt; const pulse = this.pulseT <= 0; if (pulse) this.pulseT = 0.55;
      this.core(_a);
      for (const e of this.links) {
        if (!e.alive) continue;
        _b.set(e.pos.x, e.pos.y + (e.hitHeight || 1.1), e.pos.z);
        G.vfx.beam(_a, _b, 0.07 + 0.03 * Math.sin(this.t * 20), CY, 0.75);
        if (pulse) { _c.set(e.pos.x, e.pos.y + 0.07, e.pos.z); G.vfx.ring(_c, e.radius + 0.75, e.radius + 0.35, CY, 0.5).lin = true; }
      }
      I.emis.w = this.links.length ? 1.3 + 0.3 * Math.sin(this.t * 9) : 0.7; I.emis.y = this.links.length ? 1.5 : 0.4;
      // ---- the shell
      if (!this.shell && this.cool <= 0 && d < 17 && this.stun <= 0 && this.takeToken('ranged')) {
        const st = G.stage;
        let x = p.pos.x + p.vel.x * 0.4, z = p.pos.z + p.vel.z * 0.4;
        const dx = x - st.cx, dz = z - st.cz, dd = Math.hypot(dx, dz), RR = st.arena - 1;
        if (dd > RR) { x = st.cx + dx / dd * RR; z = st.cz + dz / dd * RR; }
        this.shell = { x, z, t: 0, tl: this.tele(x, z, SHELL_R, SHELL_T), ox: this.pos.x, oy: this.pos.y + this.hitHeight, oz: this.pos.z };
        G.audio.sfx('shot', 0.7, 0.5); this.core(_a); G.vfx.flare(_a, 1.6, [2.6, 1.4, 0.5], 0.1);
      }
    }
    this.tickShell(dt);
    this.physics(dt);
    this.sync(dt);
    if (this.beamT > 0) { this.beamT -= dt; _a.set(this.pos.x, this.pos.y, this.pos.z); _b.set(this.pos.x, this.pos.y + 16, this.pos.z); G.vfx.beam(_a, _b, 0.9 * (this.beamT / 0.5), this.glow.map((v) => v * 1.5), this.beamT / 0.5); }
  }
  tickShell(dt) {
    const m = this.shell; if (!m) return;
    const G = this.G, p = G.player, gy = G.stage.groundY;
    m.t += dt; const k = Math.min(1, m.t / SHELL_T);
    if (m.tl) m.tl.w = k;
    // the shell: up and over, an ember with a tail
    const bx = m.ox + (m.x - m.ox) * k, bz = m.oz + (m.z - m.oz) * k, by = m.oy + (gy + 0.2 - m.oy) * k + Math.sin(k * Math.PI) * 9;
    _a.set(bx, by, bz); _b.set(bx - (m.x - m.ox) * 0.04, by - Math.cos(k * Math.PI) * 1.2, bz - (m.z - m.oz) * 0.04);
    G.vfx.beam(_a, _b, 0.3, [2.8, 1.2, 0.5], 1); G.vfx.glow(_a, 0.5, [3, 1.4, 0.5], 0.06);
    if (m.t >= SHELL_T) {
      _a.set(m.x, gy + 0.3, m.z);
      G.vfx.burst(_a, 26, { speed: 9, color: [2.8, 1.4, 0.6] }); G.vfx.flare(_a, 4, [3, 2, 1], 0.14); G.vfx.ring(_a.setY(gy + 0.06), 0.4, SHELL_R + 0.7, [2.8, 1.2, 0.5], 0.4);
      G.audio.sfx('explode', 0.8, 0.9 + Math.random() * 0.3); G.cam.shake(0.3);
      if (Math.hypot(p.hitPos.x - m.x, p.hitPos.z - m.z) < SHELL_R) p.tryHit({ dmg: 80 * G.diff.dmg, from: _a, unblockable: true, knock: 8, owner: this });
      this.untele(m.tl); this.shell = null; this.dropToken(); this.cool = rand(6, 8) / this.rate();
    }
  }
  dispose() { this.G.scene.remove(this.group); this.G.scene.remove(this.blob); this.mesh.skeleton.dispose(); this.clearTeles(); }
}
registerEnemy('toro', (G, x, z) => new ToroEnemy(G, x, z));
