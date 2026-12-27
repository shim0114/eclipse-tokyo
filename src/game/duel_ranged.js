// Shizuru: read the curved shots, return three, then close in during the opening.
// Health is changed only by the normal Enemy.takeHit path, never by a return shot.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RETURNS = 3, OPEN_TIME = 4.2, ARRIVAL_GAP = .72;
const COLOR = 0xa5def7, LIGHT = [.75, 2.1, 2.8];
const FORMS = ['白雨の弧', '側弦の反照', '万象の航路'];

// [appearance time, source: 0 = caster / +/-1 = a visible flank, curve, charge].
// Later forms introduce new source arrangements, not just faster versions.
const PATTERNS = [
  [
    { name: '弧光三連', shots: [[0, 0, 1.55, .9], [.9, 0, -1.55, .9], [1.8, 0, .65, .95]] },
    { name: '静水の間', shots: [[0, 0, -.9, .85], [.65, 0, .9, .95], [1.9, 0, 1.7, 1.15]] },
  ],
  [
    { name: '左右の反照', shots: [[0, -1, -1.25, .9], [.8, 1, 1.25, .9], [1.7, -1, -1.7, .95], [2.55, 1, 1.7, 1]] },
    { name: '水鏡交差', shots: [[0, -1, -1.4, .85], [.9, 0, .8, .95], [2.1, 1, 1.4, 1.1], [3, 0, -1.7, .85]] },
  ],
  [
    { name: '三方・白雨航路', shots: [[0, -1, -1.6, .85], [.75, 0, 1.8, .85], [1.6, 1, 1.6, .9], [2.8, 0, -1.8, 1.1], [3.7, -1, -.8, .9]] },
    { name: '終式・静水五連', shots: [[0, 1, 1.8, .85], [.7, -1, -1.8, .85], [1.6, 0, .6, 1.05], [2.75, 1, 1.2, .9], [3.7, 0, -1.7, 1.05]] },
  ],
];

// Compensate the sinusoidal sideways bend so a shot still crosses its locked
// target. It never homes after appearing; moving away is a valid answer.
function curvedAim(from, target, speed, curve) {
  const dx = target[0] - from[0], dz = target[1] - from[1], distance = Math.hypot(dx, dz) || .1;
  let travel = distance, bend = 0;
  for (let i = 0; i < 4; i++) {
    const time = travel / speed;
    bend = curve * Math.sin(time * 1.45) * Math.min(1, time / .5);
    bend = Math.max(-distance * .8, Math.min(distance * .8, bend));
    travel = Math.sqrt(distance * distance - bend * bend);
  }
  const scale = 1 / distance;
  return { target: [from[0] + (travel * dx - bend * dz) * scale,
    from[1] + (bend * dx + travel * dz) * scale], flight: travel / speed };
}

export class RangedDuel {
  constructor(boss, hazards) {
    this.boss = boss; this.G = boss.G; this.hazards = hazards;
    this.reflections = 0; this.exposed = false; this.warned = false;
    this.epoch = 0; this.pattern = 0; this.cast = 0; this.castEnd = 0;
    this.time = 0; this.messageCD = 0; this.nextArrival = 0;
    this.started = false; this.stepUsed = false; this.disposed = false;
    boss.dmgMul = 0;
    this.buildBarrier();
  }

  buildBarrier() {
    const root = this.visual = new THREE.Group(); root.name = 'shizuru-barrier';
    const material = (opacity, color = COLOR) => new THREE.MeshBasicMaterial({ color, transparent: true,
      opacity, depthWrite: false, side: THREE.DoubleSide });
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material(.045));
    this.shell.scale.set(.76, 1.03, .76); this.shell.position.y = 1.01; root.add(this.shell);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(.85, .018, 6, 64), material(.8));
    this.ring.rotation.x = Math.PI / 2; this.ring.position.y = .055; root.add(this.ring);
    this.counter = new THREE.Group(); this.counter.position.y = 2.09; root.add(this.counter);
    this.pearls = [];
    const pearlGeometry = new THREE.SphereGeometry(.063, 12, 8);
    for (let i = 0; i < RETURNS; i++) {
      const pearl = new THREE.Mesh(pearlGeometry, material(.95));
      pearl.position.x = (i - 1) * .22; this.counter.add(pearl); this.pearls.push(pearl);
    }
    root.visible = false; this.G.scene.add(root);
  }

  paint() {
    const b = this.boss, visible = b.alive && b.state !== 'wait' && b.state !== 'dead';
    this.visual.visible = visible; if (!visible) return;
    this.visual.position.copy(b.pos);
    if (this.G.camera) this.counter.quaternion.copy(this.G.camera.quaternion);
    const returning = this.exposed && this.warned;
    this.shell.visible = !this.exposed || returning;
    this.shell.material.opacity = this.exposed ? .025 + .035 * Math.abs(Math.sin(this.time * 10)) : .035 + .012 * Math.sin(this.time * 2);
    this.ring.material.opacity = this.exposed ? (returning ? .45 + .4 * Math.abs(Math.sin(this.time * 10)) : .12) : .7;
    this.ring.rotation.z = this.time * .16;
    for (let i = 0; i < this.pearls.length; i++) {
      const remaining = i >= this.reflections;
      this.pearls[i].material.opacity = remaining ? .95 : .15;
      this.pearls[i].scale.setScalar(remaining ? 1 : .52);
    }
  }

  say(text) { this.G.hud.toast(text); }
  still() { this.boss.vel.set(0, 0, 0); this.boss.hitN = 0; }

  retreat(dt, speed) {
    const b = this.boss, st = this.G.stage;
    let x = b.pos.x - this.G.player.pos.x, z = b.pos.z - this.G.player.pos.z;
    const length = Math.hypot(x, z) || 1; x /= length; z /= length;
    const cx = b.pos.x - st.cx, cz = b.pos.z - st.cz, radial = Math.hypot(cx, cz);
    // Slide along the edge, with a little inward motion, instead of sticking to it.
    if (radial > st.arena - 2 && radial > .1) {
      const side = b.strafe || 1;
      x = -cz / radial * side - cx / radial * .55;
      z = cx / radial * side - cz / radial * .55;
    }
    b.move(Math.atan2(x, z), speed, dt);
  }

  choose(distance) {
    const b = this.boss;
    if (this.disposed || !b.alive || this.exposed) return true;
    if (distance < 5.2 && !this.stepUsed) {
      this.stepUsed = true; b.set('artRangedStep'); b.anim.play('run', { blend: .16, speed: .7 });
      return true;
    }
    this.stepUsed = false;
    const phase = Math.max(0, Math.min(2, b.phase || 0));
    const patterns = PATTERNS[phase], pattern = patterns[this.pattern++ % patterns.length];
    const epoch = this.epoch, cast = ++this.cast;
    this.castEnd = pattern.shots[pattern.shots.length - 1][0] + 3.2;
    b.nAtk++; b.hitN = 0; b.set('artRangedCast'); this.still();
    b.anim.play('charge', { blend: .16, force: true });
    this.G.audio.sfx('charge', .6, 1.15);
    this.say(`${pattern.name} — 結界 あと ${RETURNS - this.reflections} 回`);
    for (const [at, side, curve, charge] of pattern.shots) this.hazards.schedule(at, () => {
      if (!this.disposed && b.alive && !this.exposed && epoch === this.epoch && cast === this.cast)
        this.fire(side, curve, charge, phase);
    });
    return true;
  }

  fire(side, curve, charge, phase) {
    const b = this.boss, p = this.G.player, st = this.G.stage;
    const target = [p.pos.x, p.pos.z];
    let from = [b.pos.x, b.pos.z];
    if (side) {
      // Both flank sources remain in the forward half of the player's view of
      // the boss, and have the same generous, visible charging period.
      const dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      from = [p.pos.x + dx / d * 5.1 + dz / d * side * 4.5,
        p.pos.z + dz / d * 5.1 - dx / d * side * 4.5];
      const x = from[0] - st.cx, z = from[1] - st.cz, r = Math.hypot(x, z), limit = st.arena - 1.1;
      if (r > limit) from = [st.cx + x / r * limit, st.cz + z / r * limit];
    }
    const speed = 8.5 + phase * .5;
    const distance = Math.hypot(target[0] - from[0], target[1] - from[1]);
    curve = Math.sign(curve) * Math.min(Math.abs(curve), distance * .28);
    const aim = curvedAim(from, target, speed, curve), now = this.hazards.clock;
    const delay = Math.max(charge, this.nextArrival - now - aim.flight);
    this.nextArrival = now + delay + aim.flight + ARRIVAL_GAP;
    const epoch = this.epoch;
    this.hazards.addShot({ from, target: aim.target, curve, delay, speed,
      damage: 87 * (b.duel?.damage || 1), color: COLOR, radius: .22,
      life: Math.max(2, aim.flight + 1.15), parryable: true,
      onParry: shot => {
        if (this.disposed || this.exposed || epoch !== this.epoch) return;
        this.hazards.reflectShot(shot, () => this.returned(epoch));
      },
    });
    this.castEnd = Math.max(this.castEnd, b.t + delay + aim.flight + .85);
    b.anim.play(side < 0 ? 'a1' : 'a2', { blend: .1, force: true, speed: .75 });
    this.G.audio.sfx('crescent', .55, 1.2 + phase * .08);
    p.onCue?.(delay + aim.flight);
  }

  returned(epoch) {
    const b = this.boss;
    if (this.disposed || !b.alive || this.exposed || epoch !== this.epoch) return;
    this.reflections++;
    const point = V(b.pos.x, b.pos.y + 1.15, b.pos.z);
    this.G.vfx.ring(point, .25, 1, LIGHT, .35);
    this.G.audio.sfx('clash', .65, 1.25 + this.reflections * .12);
    if (this.reflections >= RETURNS) this.openBarrier();
    else this.say(`反射成功 — 結界 あと ${RETURNS - this.reflections} 回`);
    this.paint();
  }

  openBarrier() {
    const b = this.boss;
    this.exposed = true; this.warned = false; this.epoch++; this.cast++;
    this.hazards.clear(); b.clearAttack(); b.str = null; b.sig = false; b.dashN = 0;
    b.poise = b.maxPoise; b.broken = 0; b.dmgMul = 1; this.still();
    b.toRecover(OPEN_TIME, true); b.blockCD = OPEN_TIME;
    b.anim.play('hit', { blend: .08, force: true, speed: .75 });
    this.G.vfx.flare(V(b.pos.x, b.pos.y + 1, b.pos.z), 2.5, LIGHT, .28);
    this.G.audio.sfx('break', .8, 1.15);
    this.say('結界崩壊 — 4.2 秒間、斬り込め');
  }

  closeBarrier() {
    const b = this.boss;
    this.exposed = false; this.reflections = 0; this.warned = false;
    this.epoch++; this.cast++; this.nextArrival = this.hazards.clock;
    b.dmgMul = 0; b.broken = 0; b.poise = b.maxPoise; this.still();
    b.set('idle'); b.cool = 1.2; b.recOpen = false;
    b.anim.play('ready', { blend: .2, force: true });
    this.say('結界再展開 — 青白い弾を 3 回反射');
  }

  update(dt) {
    if (this.disposed) return false;
    const b = this.boss;
    this.time += dt; this.messageCD = Math.max(0, this.messageCD - dt); this.paint();
    if (!b.alive || b.state === 'wait' || b.state === 'dead' || this.G.cinematic) return false;
    if (!this.started) { this.started = true; this.say('結界の珠は 3 個 — 青白い弾を弾き返す'); }
    if (this.exposed) {
      this.still(); b.dmgMul = 1; b.recOpen = true;
      if (!this.warned && b.t >= OPEN_TIME - 1) { this.warned = true; this.say('結界復帰まで 1 秒'); }
      if (b.t >= OPEN_TIME) this.closeBarrier();
      return true;
    }
    b.dmgMul = 0;
    const distance = b.dist(); b.turn(b.dirP(), 5, dt);
    if (b.state === 'idle') {
      if (distance < 7.1) this.retreat(dt, 2.5);
      else if (distance > 10.4) b.move(b.dirP(), 2.2, dt);
      else b.move(b.dirP() + (b.strafe || 1) * Math.PI / 2, .7, dt);
      b.anim.play(distance < 7.1 || distance > 10.4 ? 'run' : 'ready', { blend: .18, speed: .65 });
      if (b.cool <= 0) this.choose(distance);
      return true;
    }
    if (b.state === 'artRangedStep') {
      this.retreat(dt, 3.2);
      if (b.t >= .75) { b.set('idle'); b.cool = .1; }
      return true;
    }
    if (b.state === 'artRangedCast') {
      if (distance < 4.2) this.retreat(dt, 1.2);
      if (b.t >= this.castEnd) { b.set('idle'); b.cool = .8; b.anim.play('ready', { blend: .2 }); }
      return true;
    }
    if (b.state === 'recover') {
      b.recOpen = false;
      if (b.t >= b.recT) { b.set('idle'); b.cool = .6; }
      return true;
    }
    return false;
  }

  blocks() { return !this.exposed; }
  onBlocked() {
    this.boss.poise = this.boss.maxPoise;
    if (this.messageCD <= 0) { this.say('結界は斬れない — 青白い弾を反射'); this.messageCD = 4; }
    return true;
  }
  onHit() { this.still(); return true; }
  onParried() { return true; } // The projectile's onParry owns return credit.
  onBreak() {
    // A close-range poise break cannot bypass the barrier, or shorten/extend
    // the four-second reward by invoking the inherited evade behavior.
    this.boss.poise = this.boss.maxPoise; this.boss.broken = 0; this.still();
    return true;
  }
  onPhase(phase) {
    const b = this.boss;
    this.hazards.clear(); this.epoch++; this.cast++; this.pattern = 0;
    this.exposed = false; this.reflections = 0; this.warned = false; this.stepUsed = false;
    this.nextArrival = this.hazards.clock; b.dmgMul = 0; b.recOpen = false;
    b.poise = b.maxPoise; b.broken = 0; this.still();
    this.say(`${FORMS[Math.max(0, Math.min(2, phase))]} — 3 回反射で結界崩壊`);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.epoch++; this.hazards.clear(); this.G.scene.remove(this.visual);
    const geometries = new Set(), materials = new Set();
    this.visual.traverse(o => { if (o.isMesh) { geometries.add(o.geometry); materials.add(o.material); } });
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
    this.boss.dmgMul = 1;
  }
}
