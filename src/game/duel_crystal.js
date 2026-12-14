import { knightLane } from '../fx/knight_lane.js';
// Tsubaki's crimson crystal.
// One crystal is one thing from its warning to its end: a ring on the floor where it will come up, the shard that comes up
// there (it cuts whoever stands on the ring), the shard standing where it rose (it cuts whoever walks into it), and its
// breaking. The garden keeps them across her arts: a crystal she left is still standing when she is three cuts into
// something else. It is emptied when her poise breaks, when she changes form and when the duel ends; crystals that have
// only been announced are taken back when her last cut is turned.
// Where they come up is drawn, not laid out (scatter): thick around a centre and thinning with distance, with a wide tail.
// All damage goes through DuelHazards.impact, that is through Player.tryHit: a roll passes through a crystal as through a cut.
import { RubyCut, rubyGlass, rubyCaustic } from '../fx/ruby.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
// radius: the ring, and the cut as it comes up. touch: how near its foot is too near, once it stands. rise: seconds to full height.
export const CRYSTAL = { radius: .68, touch: .46, rise: .11, cut: .16, most: 44 };
const WARN = 0xec4262;

// ---- where they come up
// n sites around (cx, cz): the distance of each is drawn from a normal fall-off of width sigma, and one draw in four from
// one 2.3 times as wide (the tail: now and then one comes up far out). No two closer than gap — a body passes between any
// two rings — none inside keep of the centre, none off the floor. o.fixed: sites that are there whatever is drawn
// (the one under her opponent's feet). Each site carries r, its distance from the centre: the bloom travels outward by it.
export function scatter(stage, cx, cz, n, o = {}) {
  const sigma = o.sigma ?? 3.3, gap = o.gap ?? 2.15, keep = o.keep ?? 1.3, lim = stage.arena - .9;
  const out = (o.fixed || []).map((q) => ({ x: q.x, z: q.z, fixed: true }));
  const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()); };
  for (let tries = 0; out.length < n && tries < n * 40; tries++) {
    const r = Math.abs(gauss()) * sigma * (Math.random() < .25 ? 2.3 : 1), a = Math.random() * TAU;
    if (r < keep) continue;
    const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
    if (Math.hypot(x - stage.cx, z - stage.cz) > lim) continue;
    if (out.some((q) => Math.hypot(q.x - x, q.z - z) < gap)) continue;
    out.push({ x, z });
  }
  for (const q of out) q.r = Math.hypot(q.x - cx, q.z - cz);
  return out;
}

export class CrystalGarden {
  constructor(boss, hazards) {
    this.b = boss; this.G = boss.G; this.hazards = hazards; this.items = []; this.lanes = []; this.clock = 0; this.soundAt = -1;
    this.root = new THREE.Group(); this.root.name = 'tsubaki-crystal-garden'; this.G.scene.add(this.root);
    this.geo=new RubyCut().add({peak:.39}).geometry();
    this.ringGeo = new THREE.RingGeometry(.935, 1, 56); this.fillGeo = new THREE.CircleGeometry(1, 40);
    this.material=rubyGlass();
    this.caustic=rubyCaustic();
    this.poolGeo=new THREE.PlaneGeometry(2.49,2.49);
    this.poolGeo.rotateX(-Math.PI/2);
    // Keep the optical edges, but dim the entire solid if it would cover her.
    this.veil=rubyGlass(.131);
  }
  flat(geometry, color, opacity) {
    const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; return m;
  }
  // o: { x, z, warn (seconds until it comes up), life (seconds it stands), damage (coming up), touch (walked into),
  //      size, quiet (no ring: something else — her lane — is its warning) }
  plant(o) {
    if (this.items.length >= CRYSTAL.most) return null;
    const g = this.G.stage.groundY || 0, root = new THREE.Group(), body = new THREE.Group(), size = o.size || (.78 + Math.random() * .62);
    root.position.set(o.x, g, o.z); body.rotation.y = Math.random() * TAU; body.visible = false; root.add(body);
    // no two alike: the height and lean of the main shard, and how many lesser ones stand round it and how they lean, are drawn
    const meshes = [], lean = Math.random() * .24, to = Math.random() * TAU, shard = (w, h, x, z, tx, tz) => {
      const m = new THREE.Mesh(this.geo, this.material); m.scale.set(w, h, w * (.85 + Math.random() * .3)); m.position.set(x, h * .66, z); m.rotation.set(tx, Math.random() * TAU, tz);
      body.add(m); meshes.push(m);
    };
    shard((.2 + Math.random() * .08) * size, Math.min(1.75, (.95 + Math.random() * .5) * size), 0, 0, Math.cos(to) * lean, Math.sin(to) * lean);
    for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
      const a = Math.random() * TAU, d = (.2 + Math.random() * .2) * size, out = .18 + Math.random() * .34;
      shard((.09 + Math.random() * .06) * size, (.34 + Math.random() * .42) * size, Math.sin(a) * d, Math.cos(a) * d, Math.cos(a) * out, -Math.sin(a) * out);
    }
    const pool=new THREE.Mesh(this.poolGeo,this.caustic);
    pool.position.y=.017;pool.scale.set(size,1,size);pool.renderOrder=-1;body.add(pool);
    let fill = null, ring = null, timer = null;
    if (!o.quiet) {
      fill = this.flat(this.fillGeo, WARN, .07); fill.scale.setScalar(CRYSTAL.radius); fill.position.y = .028; root.add(fill);
      ring = this.flat(this.ringGeo, WARN, .6); ring.scale.setScalar(CRYSTAL.radius); ring.position.y = .034; root.add(ring);
      timer = this.flat(this.ringGeo, WARN, .55); timer.position.y = .04; root.add(timer);      // (closes on the middle: the time left)
    }
    this.root.add(root);
    const item = { root, body, meshes, veiled: false, fill, ring, timer, size, age: 0, warn: Math.max(o.quiet ? .05 : .6, o.warn ?? 1), life: o.life ?? 3, damage: o.damage || 90, touch: o.touch || 0,
      up: false, cut: false, nextTouch: 0, gone: false };
    this.items.push(item); return item;
  }
  // her line, drawn before she takes it: from (x, z) along yaw. Shown for delay (the warning) and hold (while she is on it).
  lane(o) {
    const root = new THREE.Group(), length = o.length, width = o.width;
    root.position.set(o.x, (this.G.stage.groundY || 0) + .035, o.z); root.rotation.y = o.yaw;
    this.root.add(root);
    const lane = { root, length, width, age: 0, delay: o.delay, hold: o.hold || .3 };
    lane.light = knightLane(lane, 2, this.b);
    this.lanes.push(lane); return lane;
  }
  dispose3(root) { root.traverse((o) => { if (o.material && o.material !== this.material && o.material !== this.caustic && o.material !== this.veil) o.material.dispose(); if (o.geometry && ![this.geo, this.poolGeo, this.ringGeo, this.fillGeo].includes(o.geometry)) o.geometry.dispose(); }); this.root.remove(root); }
  noise(name, volume, pitch) { if (this.clock - this.soundAt < .07) return; this.soundAt = this.clock; this.G.audio.sfx(name, volume, pitch); }
  shatter(a, loud = true) {
    if (a.gone) return; a.gone = true;
    if (a.up) { this.G.vfx.burst(V(a.root.position.x, a.root.position.y + .6 * a.size, a.root.position.z), 12, { speed: 3.4, color: [2.6, .38, .66], life: .24, grav: 4 }); if (loud) this.noise('break', .22, 1.3 + Math.random() * .25); }
    this.dispose3(a.root);
  }
  update(dt) {
    this.clock += dt; this.material.uniforms.uGlow.value = 1.12 + .124 * Math.sin(this.clock * 4.21);
    const p = this.G.player, hit = p.hitPos || p.pos, pr = p.radius || .3;
    const eye = this.G.cam?.cam?.position, ex = eye ? eye.x : p.pos.x, ez = eye ? eye.z : p.pos.z, sx = p.pos.x - ex, sz = p.pos.z - ez, sl = sx * sx + sz * sz || 1;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const a = this.items[i]; a.age += dt;
      if (a.age < a.warn) {
        if (a.fill) { const k = a.age / a.warn; a.fill.material.opacity = .07 + .11 * k; a.ring.material.opacity = .5 + .4 * Math.sin(k * Math.PI * .5); a.timer.scale.setScalar(CRYSTAL.radius * (1 - .8 * k)); }
        continue;
      }
      const stood = a.age - a.warn, d = Math.hypot(hit.x - a.root.position.x, hit.z - a.root.position.z);
      if (!a.up) {
        a.up = true; if (a.fill) a.fill.visible = a.ring.visible = a.timer.visible = false;
        this.G.vfx.burst(V(a.root.position.x, a.root.position.y + .25, a.root.position.z), 7, { speed: 3, color: [2.4, .4, .65], life: .2, grav: 5 }); this.noise('shard', .3, .8 + Math.random() * .3);
      }
      { // in the way of the camera's view of her?
        const cx = a.root.position.x - ex, cz = a.root.position.z - ez, t = clamp((cx * sx + cz * sz) / sl, 0, 1.06), off = Math.hypot(cx - sx * t, cz - sz * t);
        const veiled = off < .75 + .3 * a.size && t < 1.04;
        if (veiled !== a.veiled) { a.veiled = veiled; for (const m of a.meshes) m.material = veiled ? this.veil : this.material; }
        a.body.visible = Math.hypot(cx, cz) > 2.1;      // (right at the lens it is not drawn at all)
      }
      const left = a.life - stood, grow = clamp(stood / CRYSTAL.rise), k = 1 - (1 - grow) * (1 - grow);
      a.body.scale.set(1, Math.max(.03, k * (left < .3 ? .55 + .45 * clamp(left / .3) : 1)), 1);
      if (!a.cut && stood < CRYSTAL.cut) {
        if (d < CRYSTAL.radius + pr) { const r = this.hazards.impact(a.damage, a.root.position, { unblockable: true, knock: 5.5 }); if (r !== 'immune' && r !== 'pending' && r !== 'invuln') a.cut = true; }
      } else if (a.touch && stood > .3 && a.age >= a.nextTouch && d < CRYSTAL.touch * Math.sqrt(a.size) + pr) {
        const r = this.hazards.impact(a.touch, a.root.position, { unblockable: true, knock: 7 }); if (r !== 'immune' && r !== 'pending') a.nextTouch = a.age + .9;
      }
      if (left <= 0) { this.shatter(a); this.items.splice(i, 1); }
    }
    for (let i = this.lanes.length - 1; i >= 0; i--) {
      const l = this.lanes[i]; l.age += dt;
      l.light.update();
      if (l.age > l.delay + l.hold + .2) { this.dispose3(l.root); this.lanes.splice(i, 1); }
    }
  }
  standing() { return this.items.reduce((n, a) => n + (a.up ? 1 : 0), 0); }
  // what has only been announced is taken back (her last cut was turned)
  clearPending() {
    for (let i = this.items.length - 1; i >= 0; i--) if (!this.items[i].up) { this.shatter(this.items[i]); this.items.splice(i, 1); }
    for (const l of this.lanes) this.dispose3(l.root); this.lanes.length = 0;
  }
  clear() { const any = this.items.some((a) => a.up); for (const a of this.items) this.shatter(a, false); this.items.length = 0; for (const l of this.lanes) this.dispose3(l.root); this.lanes.length = 0; if (any) this.noise('break', .3, 1.2); }
  dispose() {
    if (this.disposed) return; this.disposed = true; for (const a of this.items) this.shatter(a, false); this.items.length = 0; for (const l of this.lanes) this.dispose3(l.root); this.lanes.length = 0;
    for (const g of [this.geo, this.poolGeo, this.ringGeo, this.fillGeo]) g.dispose(); this.material.dispose(); this.caustic.dispose(); this.veil.dispose(); this.root.parent?.remove(this.root);
  }
}
