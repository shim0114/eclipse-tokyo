// ACT 4 boss — Tower Guardian "YATAGARASU" (Tokyo Tower): a three-legged war-crow that fights from the air.
// (boss contract: see boss_hibana.js)
//
// The heroine's sword only reaches what is near the ground, so the fight is built around where the machine is:
//   sortie  (ascend -> short orbit -> ONE attack from the air: feather volley, bombing run, strafing laser, dive strike)
//   low     (hover at sword height)     -> a talon swipe; this is where it is cut down
//   grounded / overheat / stagger / broken -> on its feet or on its belly, helpless for a while
// Every sortie ends within sword reach (low hover, talons in the ground, or an overheated landing), and `airT` enforces it:
// the machine is never above REACH for longer than AIR_HARD seconds plus the drop (under 8 s), whatever it was doing.
//
// Three forms (66 %, 33 %). What each adds:
//   form 1   dive (a parry knocks it out of the air), feather fans, bombing run, strafing laser, talon swipe in the low hover.
//            One time in three the dive that was not parried is followed by a talon rake on the ground.
//   form 2   天照・紅蓮輪 (the wheel of fire) opens it. Strings: dive -> rake -> rake, the second on a later beat (each needs its
//            own parry; all of them parried break its poise). 翼刃 wing-blade pass: it runs the length of the arena at
//            sword height, one wing on the road — white, a parry brings it down like a parried dive. 羽刃の陣: a rank of
//            eleven feather blades abreast, wider than a sidestep — turn the one that comes at her or go through the rank.
//   form 3   日輪・天岩戸 (the sun disc) opens it: eight rays from the middle of the arena, three times, each volley turned
//            half a gap from the last. Two ranks of blades, two wing passes (there and back), the second rake delayed
//            by anything between 0.55 and 1.05 s. The furnace in its breast and the sun wheel on its back burn openly.
// white glint = the blow can be parried, red = get out of the way (laser, bombs, buffet, the wheel).
//   The white glint only ever comes from Enemy.cueParry / cuePoint, PARRY_LEAD before the blow: on the talons for the
//   dive and the swipe, on the blade of each feather flight that reaches her first (tickFeatherCue). Same timing as everywhere else.
// Parried feathers fly back up at it and hurt its poise; a parried dive knocks it out of the air.
import { Enemy, PARRY_LEAD } from './enemies.js';
import { YataModel } from '../char/mech_yata.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V();
const UP = V(0, 1, 0);
const angDiff = (a, b) => ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

const ALT_HIGH = 6.8, ALT_LOW = 2.3, ALT_STAND = 2.2, ALT_CRASH = 0.95, REACH = 3.3, BROKEN_T = 4.6;
const AIR_HARD = 6.9;   // seconds above REACH after which it breaks off whatever it is doing and comes down
const RED = [3, 0.5, 0.4], BOLT = [1.7, 0.35, 0.25];

export class YataBoss extends Enemy {
  constructor(G, x, z) {
    super(G, 'yata', x, z);
    this.isBoss = true; this.name = '紅塔守護機 八咫烏'; this.en = 'TOWER GUARDIAN "YATAGARASU"';
    this.hp = this.maxHp = 13000 * G.diff.hp; this.poise = this.maxPoise = 300; this.poiseMul = 0.36;
    this.radius = 0.35; this.hitHeight = 8; this.glow = [1.0, 0.25, 0.2];
    this.M = new YataModel(); G.scene.add(this.M.root); G.scene.add(this.M.blob);
    this.alt = 18; this.pitch = 0; this.roll = 0; this.vx = 0; this.vz = 0; this.va = 0;
    this.state = 'wait'; this.hittable = false; this.targetable = false;
    this.phase = 0; this.heat = 0; this.airT = 0; this.swN = 0; this.lastAtk = null; this.sigCD = 0; this.lowT = 0; this.sub = 0; this.n = 0;
    this.teles = []; this.bombs = []; this.orbA = Math.random() * 6.28; this.orbDir = Math.random() < 0.5 ? 1 : -1;
    this.cb = 0.45; this.fth = []; this.rail = null; this.fan = null; this.blow = null; this.blowT = -9; this.beamHitT = 0; this.told = {}; this.strafe = 1; this.noDive = 0; this.cuePos = null;
    this.sync(0);
  }
  // ------------------------------------------------------------ contract
  place(x, z, yaw) { this.pos.set(x, this.G.stage.groundY, z); this.yaw = yaw; this.alt = 18; this.M.snap('fold'); this.sync(0); }
  begin() {
    const M = this.M;
    if (this.alt > 11) this.alt = ALT_HIGH;
    this.hittable = true; this.targetable = true; this.cool = 1.0; this.airT = 0;
    M.em.eye = 1; M.em.thrust = 1; M.em.core = this.cb; M.em.weapon = 0.15;
    this.go('cruise');
  }
  go(s) { this.set(s); this.sub = 0; this.n = 0; }
  // ------------------------------------------------------------ being hit
  get reachable() { return this.alt <= REACH; }
  takeHit(o) {
    const G = this.G;
    if (!this.alive || !this.hittable) return 'none';
    const ult = !!(G.flow && G.flow.ultActive);
    if (!ult && !o.reflected) {
      // sword blows start at her feet (from === player.pos); bolts and waves carry their own position
      if (o.from === G.player.pos) { if (!this.reachable) return 'none'; }
      else if (Math.abs(o.from.y - (this.pos.y + this.alt)) > 2.2) return 'none';
    }
    return super.takeHit(o);
  }
  onHit(o) {
    const G = this.G;
    _a.set(this.pos.x + rand(-0.8, 0.8), this.pos.y + this.alt + rand(-0.4, 0.3), this.pos.z + rand(-0.8, 0.8));
    G.vfx.sparks(_a, UP, 5, { speed: 5, color: [2.4, 1.6, 0.8], size: 0.06 });
    // it does not hang there to be cut to pieces: a few blows into its low hover and it answers with the wing buffet
    if (this.state === 'low' && this.alive) { this.lowHits = (this.lowHits || 0) + 1; if (this.lowHits >= (this.phase ? 6 : 8) && this.lowT > 0.6) { this.lowHits = 0; this.clearAttack(); this.go('buffet'); } }
  }
  onParried() {
    const G = this.G;
    if (!this.alive || this.state === 'broken' || this.state === 'dead') return;
    const blow = G.time - this.blowT < 0.5 ? this.blow : (this.state === 'dive' ? 'dive' : this.state === 'swipe' ? 'swipe' : this.state === 'rake' ? 'rake' : this.state === 'pass' ? 'pass' : null);
    if (blow === 'rake') {
      // a rake turned aside: it reels but the string goes on; the last one parried leaves it open
      this.poise -= 75; this.rakeParried = (this.rakeParried || 0) + 1;
      if (this.poise <= 0) { this.breakPoise(); return; }
      const yaw = this.dirP() + Math.PI; this.vx = Math.sin(yaw) * 4; this.vz = Math.cos(yaw) * 4;
      G.audio.sfx('break', 0.5, 1.3); G.cam.shake(0.35);
    } else if (blow === 'dive' || blow === 'pass') {
      // knocked out of its stoop: it tumbles past her and ploughs into the ground
      this.poise -= 110; this.clearAttack();
      if (this.poise <= 0) { this.breakPoise(); return; }
      this.go('stagger');
      const u = (blow === 'pass' ? this.pu : this.diveU) || _a.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      this.vx = u.x * 11; this.vz = u.z * 11; this.va = 3;
      G.audio.sfx('break', 0.7); G.cam.shake(0.6); G.slowMo(0.4, 0.5);
      this.say('stagger', 'イナバ', '弾きました！ 墜ちます——今です！', 2.6);
    } else if (blow === 'swipe') {
      this.poise -= 85;
      if (this.poise <= 0) { this.breakPoise(); return; }
      this.clearAttack(); this.go('flinch');
      const yaw = this.dirP() + Math.PI; this.vx = Math.sin(yaw) * 6; this.vz = Math.cos(yaw) * 6;
    }
  }
  breakPoise() {
    const G = this.G;
    if (this.state === 'dead') return;
    this.broken = BROKEN_T; this.poise = this.maxPoise; this.clearAttack();
    this.go('broken'); this.fell = false;
    G.audio.sfx('break'); G.audio.sfx('explode', 0.7); G.cam.shake(0.7); G.slowMo(0.35, 0.8);
    G.hud.toast('体勢崩し');
    _a.set(this.pos.x, this.pos.y + this.alt, this.pos.z); G.vfx.burst(_a, 40, { speed: 10, color: [2.4, 2.0, 1.0] }); G.vfx.flare(_a, 4, [2.8, 2.2, 1.2], 0.2);
  }
  clearAttack() {
    for (const t of this.teles) this.G.stage.freeTele(t);
    this.teles.length = 0; this.cancelBlow(); this.dropToken();
    this.M.featherGlow = null;
  }
  kill(o) {
    const G = this.G;
    this.alive = false; this.hittable = false; this.targetable = false; this.clearAttack();
    for (const b of this.bombs) G.stage.freeTele(b.tl); this.bombs.length = 0;
    this.go('dead'); this.fell = false; this.boomT = 0; this.boomed = false;
    G.onEnemyKilled(this);
  }
  // where the parry glint shows: on the talons, or on the feather blade that is about to reach her
  cuePoint(out) { const b = this.cuePos; if (b && !b.dead) return out.copy(b.pos); return this.M.talon(out); }
  say(key, who, text, dur) { if (this.told[key]) return; this.told[key] = 1; this.G.hud.say(who, text, dur); }
  tele(x, z, r) { const t = this.G.stage.addTele(x, z, r); this.teles.push(t); return t; }
  untele(t) { this.G.stage.freeTele(t); const i = this.teles.indexOf(t); if (i >= 0) this.teles.splice(i, 1); }
  inArena(x, z, margin, out) {
    const st = this.G.stage, dx = x - st.cx, dz = z - st.cz, d = Math.hypot(dx, dz), R = Math.max(2, st.arena - margin);
    if (d > R) { x = st.cx + dx / d * R; z = st.cz + dz / d * R; }
    return out.set(x, st.groundY, z);
  }
  // ------------------------------------------------------------ flight
  // steer towards a point and a height; face along the path unless a heading is given
  fly(tx, tz, ta, sp, dt, face, turn = 3.5) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    const want = Math.min(sp, d * 2.4);
    const k = Math.min(1, dt * 3.4);
    this.vx += ((d > 1e-3 ? dx / d * want : 0) - this.vx) * k; this.vz += ((d > 1e-3 ? dz / d * want : 0) - this.vz) * k;
    this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
    this.va += (clamp((ta - this.alt) * 2.6, -10, 10) - this.va) * Math.min(1, dt * 4.5); this.alt += this.va * dt;
    const sp2 = Math.hypot(this.vx, this.vz);
    const yawT = face !== undefined ? face : (sp2 > 1.2 ? Math.atan2(this.vx, this.vz) : this.yaw);
    const dy = angDiff(this.yaw, yawT);
    this.yaw += dy * Math.min(1, dt * turn);
    const fwd = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw), side = this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw);
    this.attitude(clamp(fwd * 0.022 - this.va * 0.035, -0.5, 0.55), clamp(-dy * 0.7 - side * 0.03, -0.6, 0.6), dt);
    return d;
  }
  attitude(p, r, dt, k = 4) { this.pitch += (p - this.pitch) * Math.min(1, dt * k); this.roll += (r - this.roll) * Math.min(1, dt * k); }
  settle(ta, dt) { this.vx *= Math.exp(-dt * 5); this.vz *= Math.exp(-dt * 5); this.pos.x += this.vx * dt; this.pos.z += this.vz * dt; this.va += (clamp((ta - this.alt) * 4, -8, 8) - this.va) * Math.min(1, dt * 6); this.alt += this.va * dt; this.attitude(0, 0, dt); }
  sync(dt) {
    const M = this.M, gy = this.G.stage.groundY;
    M.root.position.set(this.pos.x, gy + this.alt, this.pos.z);
    const onWing=this.state==='dive'||this.state==='pass'||this.state==='swipe'||this.state==='cruise';
    const crossSpeed=this.vx*Math.cos(this.yaw)-this.vz*Math.sin(this.yaw);
    const k=onWing?Math.max(-.15,Math.min(.15,-crossSpeed*.009)):0;
    this.trimRoll=(this.trimRoll||0)+(k-(this.trimRoll||0))*(1-Math.exp(-dt*6));
    M.root.rotation.set(this.pitch, this.yaw, this.roll+this.trimRoll);
    M.update(dt);
    M.root.updateMatrixWorld(true);
    if(dt>0 && this.alive && onWing && Math.hypot(this.vx,this.vz,this.va)>6){
      if(!this.vortices)this.vortices=[V(),V()];
      for(let i=0;i<2;i++){
        const point=M.wingTip(i?'L':'R',_a),prev=this.vortices[i];
        if(this.flowing&&prev.distanceToSquared(point)<6.25){
          this.G.vfx.beam(prev,point,.073,[.55,1.19,1.51],.62);
          if(this.G.time>=(this.nextMist||0))this.G.vfx.glow(point,.23,[.33,.97,1.24],.26,.23);
        }
        prev.copy(point);
      }
      if(this.G.time>=(this.nextMist||0))this.nextMist=this.G.time+.029;
      this.flowing=true;
    }else if(dt>0)this.flowing=false;
    const h = Math.max(0, this.alt - 1);
    M.blob.position.set(this.pos.x, gy + 0.03, this.pos.z); M.blob.scale.setScalar(2.6 + h * 0.3); M.blobU.uA.value = 0.6 / (1 + h * 0.16);
    this.hitHeight = this.alt; this.radius = this.reachable && this.state !== 'wait' ? 1.9 : 0.35;
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); M.set.uniforms.uFlash.value.set(1, 1, 1, this.flash * 0.6); }
  }
  // ------------------------------------------------------------ update
  update(dt) {
    const G = this.G, p = G.player, M = this.M, st = G.stage;
    this.t += dt; this.cool -= dt; this.sigCD -= dt; this.beamHitT -= dt;
    const d = this.dist(), dirP = this.dirP();
    const fast = 1 + this.phase * 0.2;
    this.tickBombs(dt);
    if (this.alive) this.tickReflected(dt);
    // the air clock: how long it has been above sword reach. Past AIR_HARD it breaks off and comes down, no matter what
    // (the sortie planner in chooseHigh keeps it from getting that far; a dive is short and ends in the ground by itself)
    this.airT = this.alive && this.state !== 'wait' && this.alt > REACH ? this.airT + dt : 0;
    if (this.airT > AIR_HARD) {
      const s = this.state;
      if (s === 'signature') this.endSignature();
      else if (s === 'cruise' || s === 'ascend' || s === 'volley' || s === 'laser' || s === 'bombs' || (s === 'pass' && this.sub < 2)) this.endHigh();
    }
    // head follows the heroine
    if (this.alive && this.state !== 'wait' && this.state !== 'broken' && this.state !== 'stagger') M.look(angDiff(this.yaw, dirP), Math.atan2(this.alt + 0.4 - 1.2, Math.max(2, d)) - this.pitch);
    else M.look(0, 0);
    // forms: at two thirds and at one third of its health
    if (this.phase < 2 && this.alive && this.hp <= this.maxHp * (this.phase === 0 ? 0.66 : 0.33) && (this.state === 'cruise' || this.state === 'low' || this.state === 'grounded' || this.state === 'descend' || this.state === 'ascend' || this.state === 'flinch')) { this.clearAttack(); this.go('roar'); }
    switch (this.state) {
      case 'wait': break;
      case 'cruise': {
        // high orbit around her, out of sword reach
        // (a slow drift: the camera has to be able to keep it in frame)
        this.orbA += this.orbDir * dt * 0.24 * fast;
        this.inArena(p.pos.x + Math.sin(this.orbA) * 11.5, p.pos.z + Math.cos(this.orbA) * 11.5, 2.5, _a);
        this.fly(_a.x, _a.z, ALT_HIGH + Math.sin(this.t * 0.9) * 0.4, 7 * fast, dt);
        M.pose('glide', 4); M.flap(0.13, 0.75); M.throttleT = 0.65; M.em.weapon = this.phase ? 0.7 : 0.15;
        if (this.cool <= 0) this.chooseHigh();
        break;
      }
      case 'descend': {
        const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
        this.inArena(p.pos.x + Math.sin(a) * 4.6, p.pos.z + Math.cos(a) * 4.6, 3, _a);
        this.fly(_a.x, _a.z, ALT_LOW, 11, dt, dirP);
        M.pose('hover', 4); M.flap(0.2, 1.2); M.throttleT = 0.9;
        // the low window: lowT runs through the hover and the swipes alike
        if (this.alt < ALT_LOW + 0.5 || this.t > 2.4) { this.go('low'); this.lowHits = 0; this.lowT = this.phase ? 4.9 : 5.3; this.cool = this.phase ? 1.2 : 1.8; this.swN = 0; this.strafe = Math.random() < 0.5 ? 1 : -1; }
        break;
      }
      case 'low': {
        // hover at sword height, drifting around her: the opening
        this.lowT -= dt;
        const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z) + this.strafe * 0.35;
        this.inArena(p.pos.x + Math.sin(a) * 4.4, p.pos.z + Math.cos(a) * 4.4, 3, _a);
        this.fly(_a.x, _a.z, ALT_LOW + Math.sin(this.t * 2.1) * 0.12, 3.2, dt, dirP);
        M.pose('hover', 5); M.flap(0.22, 1.25); M.throttleT = 0.95;
        // one rake of the talons per window (two in the second form): she gets her cuts in first
        // (from the second form it sets down instead and rakes twice, on two beats: see upRake)
        if (this.cool <= 0 && d < 5.6 && this.lowT > 1.5 && this.swN < 1) { this.swN++; this.go(this.phase >= 1 ? 'rake' : 'swipe'); break; }
        if (this.lowT <= 0) this.leaveGround(d, this.phase ? 0.6 : 0.4);
        break;
      }
      case 'ascend': {
        const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
        this.inArena(p.pos.x + Math.sin(a) * 10, p.pos.z + Math.cos(a) * 10, 2.5, _a);
        this.fly(_a.x, _a.z, ALT_HIGH, 8, dt);
        M.pose('glide', 3.5); M.flap(0.3, 1.4); M.throttleT = 1;
        if (this.alt > ALT_HIGH - 1.4 || this.t > 2.2) { this.go('cruise'); this.cool = rand(0.7, 1.1) / fast; }
        break;
      }
      case 'swipe': this.upSwipe(dt, d, dirP); break;
      case 'dive': this.upDive(dt, d, dirP); break;
      case 'rake': this.upRake(dt, d, dirP); break;
      case 'pass': this.upPass(dt, d, dirP); break;
      case 'grounded': {
        // talons in the ground after a strike
        this.settle(ALT_STAND, dt);
        M.pose('stand', 6); M.flap(0, 1); M.throttleT = 0.12;
        if (this.t >= this.recT) this.leaveGround(d, d < 6.5 ? (this.phase ? 0.5 : 0.28) : 0);
        break;
      }
      case 'volley': this.upVolley(dt, d, dirP); break;
      case 'laser': this.upLaser(dt, d, dirP); break;
      case 'bombs': this.upBombs(dt, d, dirP); break;
      case 'buffet': this.upBuffet(dt, d, dirP); break;
      case 'signature': this.upSignature(dt, d, dirP); break;
      case 'overheat': {
        // vents on the ground after the big attacks. It does not land across the arena from her: it drops to sword
        // height at once and limps over (at most a couple of seconds), so the opening is one she can actually use
        if (this.alt > ALT_STAND + 0.25 && this.sub === 0) {
          this.n += dt;
          const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
          this.inArena(p.pos.x + Math.sin(a) * Math.min(d, 4.2), p.pos.z + Math.cos(a) * Math.min(d, 4.2), 4, _a);
          const far = Math.hypot(_a.x - this.pos.x, _a.z - this.pos.z) > 2.2 && this.n < 1.9;
          this.fly(_a.x, _a.z, far ? 2.9 : ALT_STAND, 9, dt, far ? undefined : this.yaw); M.pose('hover', 4); M.flap(0.25, 1.5); M.throttleT = 0.4; this.t = 0;
        }
        else {
          if (this.sub === 0) { this.sub = 1; this.t = 0; G.audio.sfx('teleport', 0.7, 0.5); G.audio.sfx('stomp', 0.5); G.cam.shake(0.3); this.say('heat', 'イナバ', '過熱で降りました！ 排熱が終わるまで動けません！', 3.2); }
          this.settle(ALT_STAND - 0.25, dt);
          M.pose('crash', 3); M.flap(0, 1); M.throttleT = 0; M.em.core = 1.7; M.em.weapon = 0.05;
          if (Math.random() < dt * 26) { M.part(Math.random() < 0.5 ? 'nozL' : 'nozR', _a); G.vfx.glow(_a, 0.9, [1.2, 1.1, 1.3], 0.7, 2.4); }
          if (Math.random() < dt * 8) { _a.set(this.pos.x + rand(-1, 1), this.pos.y + this.alt + 0.5, this.pos.z + rand(-1, 1)); G.vfx.sparks(_a, UP, 2, { speed: 3, color: [2.4, 1.2, 0.5], size: 0.05 }); }
          if (this.t >= this.ohT) { this.heat = 0; M.em.core = this.cb; this.go('ascend'); }
        }
        break;
      }
      case 'flinch': { this.settle(ALT_LOW, dt); M.pose('hover', 5); M.flap(0.3, 1.6); this.roll = Math.sin(this.t * 22) * 0.12 * Math.max(0, 1 - this.t); if (this.t > 0.9) { this.go('low'); this.lowT = Math.max(this.lowT, 1.6); this.cool = 1.2; } break; }
      case 'stagger': {
        // parried out of a dive: skids along the ground, then lies there
        this.vx *= Math.exp(-dt * 2.2); this.vz *= Math.exp(-dt * 2.2);
        this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
        if (this.sub === 0) {
          this.va -= 26 * dt; this.alt += this.va * dt; this.roll += dt * 7; this.pitch += (0.3 - this.pitch) * Math.min(1, dt * 5);
          M.pose('crash', 9); M.flap(0, 1); M.throttleT = 0;
          if (this.alt <= ALT_CRASH) { this.alt = ALT_CRASH; this.sub = 1; this.t = 0; this.crashFx(0.7); }
        } else {
          this.roll += (0.22 - this.roll) * Math.min(1, dt * 8); this.pitch += (0.1 - this.pitch) * Math.min(1, dt * 6);
          M.limp = 1; M.em.core = 1.3;
          if (Math.random() < dt * 12) this.sparkBody();
          if (this.t > 3.0) { M.limp = 0; M.em.core = this.cb; this.go('ascend'); }
        }
        break;
      }
      case 'broken': {
        // poise broken: crash landing, helpless
        this.vx *= Math.exp(-dt * 3); this.vz *= Math.exp(-dt * 3); this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
        M.pose('crash', 8); M.flap(0, 1); M.throttleT = 0; M.limp = 1; M.em.core = 1.9; M.em.weapon = 0.05;
        if (!this.fell) {
          this.va -= 24 * dt; this.alt += this.va * dt; this.roll += dt * 5;
          if (this.alt <= ALT_CRASH) { this.alt = ALT_CRASH; this.fell = true; this.crashFx(1); }
        } else {
          this.broken -= dt;
          this.roll += (-0.2 - this.roll) * Math.min(1, dt * 8); this.pitch += (0.12 - this.pitch) * Math.min(1, dt * 6);
          if (Math.random() < dt * 18) this.sparkBody();
          if (this.broken <= 0) { this.broken = 0; M.limp = 0; M.em.core = this.cb; this.poise = this.maxPoise; this.go('ascend'); }
        }
        break;
      }
      case 'roar': {
        // second form: the wings go red-hot. It does it low (still within her reach), a few steps back so she sees it whole
        if (this.n === 0) { this.n = 1; const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); this.roarAt = this.inArena(p.pos.x + Math.sin(a) * Math.max(d, 6.5), p.pos.z + Math.cos(a) * Math.max(d, 6.5), 3, V()); }
        this.fly(this.roarAt.x, this.roarAt.z, 2.8, 6, dt, dirP);
        M.pose('roar', 5); M.flap(0.35, 1.8); M.throttleT = 1; M.em.eye = 2.6; M.em.weapon = 1.6; M.em.core = 1.2;
        if (this.sub === 0 && this.t > 0.5) {
          this.sub = 1; this.phase++; this.cb = 0.45 + 0.45 * this.phase; M.haloSpin = 0.35 + 0.9 * this.phase; this.sigCD = 0;
          G.audio.sfx('alarm'); G.audio.sfx('laserCharge', 0.7, 0.6); G.hud.toast(this.phase === 1 ? '第二形態' : '最終形態'); G.cam.shake(0.7);
          _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z); G.vfx.ring(_a, 1, 12, [3, 0.5, 0.4], 0.8);
          _a.y = this.pos.y + this.alt; G.vfx.flare(_a, 6, RED, 0.3); G.vfx.burst(_a, 50, { speed: 12, color: [2.8, 0.8, 0.5], grav: 0, life: 0.8 });
          G.hud.say('イナバ', this.phase === 1 ? '出力が跳ね上がりました！ 翼が赤熱してます……大技のあとは必ず降ります、そこを！' : '炉心が剥き出しです……日輪が来ます！ 光条の間へ、止まらないで！', 4.2);
        }
        if (this.t > 2.0) { M.em.eye = 1.4; M.em.core = this.cb; this.poise = this.maxPoise; this.go('signature'); }
        break;
      }
      case 'dead': this.upDead(dt); break;
      default: break;
    }
    // keep inside the barrier (a little slack in the air for the strafing runs)
    const dx = this.pos.x - st.cx, dz = this.pos.z - st.cz, dd = Math.hypot(dx, dz), R = st.arena + lerp(-2.4, 1.5, clamp((this.alt - 2.5) / 3, 0, 1));
    if (dd > R && this.state !== 'wait') { this.pos.x = st.cx + dx / dd * R; this.pos.z = st.cz + dz / dd * R; }
    if (this.alive && this.alt < ALT_CRASH) this.alt = ALT_CRASH;
    this.sync(dt);
    if (this.alive) this.tickFeatherCue();
    this.tickCue(dt);
    if (this.alive && this.state !== 'wait') G.hud.setBoss(this.hp / this.maxHp, this.broken > 0 ? this.broken / BROKEN_T : this.poise / this.maxPoise);
  }
  sparkBody() { const G = this.G; _a.set(this.pos.x + rand(-1.6, 1.6), this.pos.y + this.alt + rand(-0.3, 0.6), this.pos.z + rand(-1.6, 1.6)); G.vfx.sparks(_a, UP, 3, { speed: 4, color: [2.4, 2.0, 0.8] }); }
  crashFx(k) {
    const G = this.G;
    _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z);
    G.vfx.ring(_a, 1, 8 * k + 2, [2.6, 1.2, 0.6], 0.55); G.vfx.burst(_a, Math.round(50 * k) + 10, { speed: 11, color: [2.4, 1.5, 0.8] });
    G.audio.sfx('stomp', 0.9); G.audio.sfx('explode', 0.5 * k + 0.2, 0.8); G.cam.shake(0.5 + 0.4 * k);
  }
  // ------------------------------------------------------------ choosing
  // one attack per sortie, and only one it has the time for: `left` is what remains of its time aloft
  chooseHigh() {
    const G = this.G, left = AIR_HARD - 0.3 - this.airT;
    const need = { dive: 1.6, volley: this.phase ? 4.3 : 3.9, bombs: 4.2, laser: this.phase ? 3.9 : 4.3, pass: 2.0 };
    const w = { dive: 4, volley: 3, bombs: 2, laser: 2, pass: this.phase ? 3 : 0 };
    if (w[this.lastAtk]) w[this.lastAtk] *= 0.2;
    if (this.noDive >= 2) { w.volley = 0; w.bombs = 0; w.laser = 0; w.pass *= 0.5; }   // the stoop is her opening: never more than two sorties without one (or a wing pass, which opens it the same way)
    let tot = 0; for (const k in w) { if (need[k] > left) w[k] = 0; tot += w[k]; }
    if (tot <= 0) { this.go('descend'); return; }
    let r = Math.random() * tot, a = 'dive'; for (const k in w) { if (w[k] <= 0) continue; a = k; r -= w[k]; if (r <= 0) break; }
    this.lastAtk = a; this.noDive = a === 'dive' || a === 'pass' ? 0 : this.noDive + 1; this.go(a);
    G.audio.sfx('warn', 0.6, 0.75);
  }
  // after an attack from the air it always comes down: overheated -> lands and vents; otherwise the low hover
  endHigh() {
    this.clearAttack();
    if (this.heat >= 1) { this.go('overheat'); this.ohT = 3.6; return; }
    this.go('descend');
  }
  // second form: straight on into a stoop if there is time aloft left for one
  followDive(chance) {
    if (!this.phase || this.heat >= 1 || this.airT > AIR_HARD - 1.7 || Math.random() >= chance) return false;
    this.clearAttack(); this.lastAtk = 'dive'; this.noDive = 0; this.go('dive'); return true;
  }
  // leaving the ground or the low hover: the wheel if it is due, a wing buffet, or back up
  leaveGround(d, pBuffet) {
    if (this.phase && this.sigCD <= 0) { this.go('signature'); return; }
    if (d < 7 && Math.random() < pBuffet) this.go('buffet'); else this.go('ascend');
  }
  // ------------------------------------------------------------ talon swipe (low hover, blockable)
  upSwipe(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M;
    const W = this.phase ? 0.5 : 0.62, HIT = W + 0.12;
    this.lowT -= dt;
    if (this.sub === 0) {
      // the only light on the talons is the parry glint itself (cueParry), PARRY_LEAD before they land.
      // swT runs in step with the cue timer (both count this frame), so glint-to-blow is PARRY_LEAD at any frame rate
      this.sub = 1; this.t = 0; this.swT = 0;
      this.cuePos = null; this.cueParry(HIT - PARRY_LEAD);
      G.audio.sfx('warn', 0.5, 1.1);
    }
    if (this.sub < 3) this.swT += dt;
    if (this.sub === 1) {
      const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
      this.fly(p.pos.x + Math.sin(a) * 4.6, p.pos.z + Math.cos(a) * 4.6, ALT_LOW + 0.75, 4, dt, dirP, 6);
      M.pose('swipeUp', 9); M.flap(0.3, 1.8);
      if (this.swT >= W) { this.sub = 2; this.t = 0; this.swYaw = dirP; this.vx = Math.sin(dirP) * 22; this.vz = Math.cos(dirP) * 22; G.audio.sfx('eSwing', 0.9, 0.7); }
    } else if (this.sub === 2) {
      // rake forward and down
      this.pos.x += this.vx * dt; this.pos.z += this.vz * dt; this.vx *= Math.exp(-dt * 9); this.vz *= Math.exp(-dt * 9);
      if (this.dist() < 2.3) { this.vx = 0; this.vz = 0; }
      this.va += (clamp((ALT_LOW - 0.25 - this.alt) * 8, -9, 9) - this.va) * Math.min(1, dt * 10); this.alt += this.va * dt;
      this.attitude(-0.25, 0, dt, 10);
      M.pose('swipe', 24);
      if (this.swT >= HIT) {
        this.sub = 3; this.t = 0; this.blow = 'swipe'; this.blowT = G.time;
        M.talon(_a); _c.set(Math.sin(this.swYaw), 0, Math.cos(this.swYaw));
        G.vfx.arc(_a, _d.set(0.2, 1, 0).normalize(), _c, 2.6, [1.6, 0.5, 0.4], 0.22, 1.2);
        if (this.hitDist() < 3.9 && Math.abs(angDiff(this.swYaw, this.hitDirP())) < 1.15) {
          const r = p.tryHit({ dmg: 55 * G.diff.dmg, from: this.pos, owner: this, knock: 6 });
          if (r === 'parried') this.onParried();
        }
      }
    } else {
      this.settle(ALT_LOW, dt);
      M.pose('hover', 5); M.flap(0.2, 1.2);
      if (this.t >= 0.55) {
        if (this.state !== 'swipe') return;
        if (this.phase && this.swN < 2 && this.lowT > 1.8 && Math.random() < 0.5) { this.swN++; this.sub = 0; return; }   // a one-two
        this.set('low'); this.cool = rand(1.0, 1.5);
      }
    }
  }
  // ------------------------------------------------------------ dive talon strike (blockable; a parry knocks it down)
  upDive(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M;
    const W = this.phase ? 0.78 : 0.98, D = 0.6;
    if (this.sub === 0) { this.sub = 1; this.t = 0; G.audio.sfx('skill', 0.6, 0.45); }
    if (this.sub === 1) {
      // rear up, wings swept: the tell
      const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
      this.inArena(p.pos.x + Math.sin(a) * 13, p.pos.z + Math.cos(a) * 13, 0, _a);
      this.fly(_a.x, _a.z, 7.2, 9, dt, dirP, 6);
      this.attitude(0.35, 0, dt, 3);
      M.pose('dive', 4.5); M.flap(0.08, 2.2); M.throttleT = 1; M.em.eye = 2.2;
      // pale aim line from the talons to her
      M.talon(_a); _b.set(p.pos.x, p.pos.y + 1.0, p.pos.z);
      G.vfx.beam(_a, _b, 0.04 + 0.04 * (this.t / W), [0.9, 1.0, 1.6], 0.26 + 0.16 * Math.sin(this.t * 30));
      if (this.t >= W) {
        this.sub = 2; this.t = dt;   // (this frame counts, as it does for the cue timer: the talons land PARRY_LEAD after the glint)
        this.from = V(this.pos.x, this.alt, this.pos.z); this.tgt = V(p.pos.x, 0, p.pos.z);
        this.cuePos = null; this.cueParry(D - PARRY_LEAD);
        G.audio.sfx('eSwing', 1, 0.5); G.audio.sfx('skill', 0.7, 0.7);
      }
    } else if (this.sub === 2) {
      const k = Math.min(1, this.t / D);
      if (k < 0.55) this.tgt.set(p.pos.x, 0, p.pos.z);
      // body stops short so the talons, not the hull, land on her
      const ux = this.tgt.x - this.from.x, uz = this.tgt.z - this.from.z, ul = Math.hypot(ux, uz) || 1;
      this.diveU = (this.diveU || V()).set(ux / ul, 0, uz / ul);
      const ex = this.tgt.x - ux / ul * 2.0, ez = this.tgt.z - uz / ul * 2.0, e = k * k;
      const nx = lerp(this.from.x, ex, e), nz = lerp(this.from.z, ez, e), na = lerp(this.from.y, ALT_STAND + 0.2, Math.pow(k, 1.4));
      if (dt > 0) { this.vx = (nx - this.pos.x) / dt; this.vz = (nz - this.pos.z) / dt; }
      this.pos.x = nx; this.pos.z = nz; this.alt = na;
      this.yaw = Math.atan2(ux, uz); this.attitude(lerp(0.75, 0.1, k * k), 0, dt, 12);
      M.pose(k > 0.75 ? 'grab' : 'dive', k > 0.75 ? 20 : 6); M.flap(0, 1); M.throttleT = 1;
      if (k >= 1) {
        this.blow = 'dive'; this.blowT = G.time; this.va = 0;
        const sx = this.tgt.x, sz = this.tgt.z;
        _a.set(sx, this.pos.y + 0.08, sz);
        G.vfx.ring(_a, 0.5, 4.6, [2.6, 1.6, 1.2], 0.45); G.vfx.burst(_a, 34, { speed: 10, color: [2.2, 1.6, 1.2] });
        G.audio.sfx('stomp', 0.9, 1.1); G.cam.shake(0.6);
        this.go('grounded'); this.recT = this.phase ? 1.3 : 1.75; this.vx *= 0.15; this.vz *= 0.15;
        if (Math.hypot(p.hitPos.x - sx, p.hitPos.z - sz) < 2.4) {
          const r = p.tryHit({ dmg: 135 * G.diff.dmg, from: this.pos, owner: this, knock: 10 });
          if (r === 'parried') this.onParried();
        }
        // not turned aside: its talons are in the road, and it rakes with them before it lets go (always, from the second form)
        if (this.state === 'grounded' && (this.phase >= 1 || Math.random() < 0.34)) this.go('rake');
      }
    }
  }
  // ------------------------------------------------------------ talon rakes on the ground after a dive (white, in a string)
  upRake(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M;
    const N = this.phase >= 1 ? 2 : 1;
    if (this.sub === 0) { this.sub = 1; this.t = 0; this.rk = 0; this.rakeParried = 0; this.armRake(0.8); }
    this.vx *= Math.exp(-dt * 6); this.vz *= Math.exp(-dt * 6); this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
    this.va += (clamp((ALT_STAND + 0.2 - this.alt) * 4, -8, 8) - this.va) * Math.min(1, dt * 6); this.alt += this.va * dt;
    if (!this.cueFired) this.turn(dirP, 6, dt);
    M.throttleT = 0.3; M.em.eye = 2.0;
    if (this.sub === 1) {
      // one leg comes up and back; the rake itself fills the last tenth of a second
      const go = this.blowT > 0 && this.blowT < 0.12;
      M.pose(go ? 'swipe' : 'swipeUp', go ? 24 : 7); M.flap(0.22, 1.7); this.attitude(go ? -0.2 : 0.16, 0, dt, 9);
      if (go && this.dist() > 2.4) { this.pos.x += Math.sin(this.yaw) * 16 * dt; this.pos.z += Math.cos(this.yaw) * 16 * dt; }
    } else {
      M.pose('stand', 6); M.flap(0.1, 1.2); this.attitude(0, 0, dt, 6);
      if (this.t > 0.2) {
        if (this.rk < N) { this.sub = 1; this.t = 0; this.armRake(this.phase >= 2 ? rand(0.55, 1.05) : 0.75); }
        else {
          // spent. Every rake of the string turned aside: it is left reeling on its feet for longer
          const all = this.rakeParried >= N;
          this.go('grounded'); this.recT = all ? 2.4 : 1.1; M.em.eye = 1.2;
          if (all) { G.audio.sfx('break', 0.7); this.say('rakes', 'イナバ', '全部弾きました！ 立て直す前に！', 2.6); }
        }
      }
    }
  }
  armRake(delay) { this.cuePos = null; this.cueBlow(Math.max(0.05, delay - PARRY_LEAD), this.rakeHit); this.G.audio.sfx('warn', 0.5, 1.15); }
  rakeHit() {
    const G = this.G, p = G.player, M = this.M;
    this.rk++; this.blow = 'rake'; this.blowT = G.time; this.sub = 2; this.t = 0;
    M.talon(_a); _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    G.vfx.arc(_a, _d.set(this.rk % 2 ? 0.25 : -0.25, 1, 0).normalize(), _c, 2.8, [1.7, 0.5, 0.4], 0.22, 1.2);
    G.audio.sfx('eSwing', 0.9, this.rk === 1 ? 0.8 : 0.65);
    if (this.hitDist() < 4.1 && Math.abs(angDiff(this.yaw, this.hitDirP())) < 1.2) {
      const r = p.tryHit({ dmg: (this.rk === 1 ? 65 : 95) * G.diff.dmg, from: this.pos, owner: this, knock: this.rk === 1 ? 6 : 9 });
      if (r === 'parried') this.onParried();
    }
  }
  // ------------------------------------------------------------ 翼刃: a low run with one wing on the road (white; a parry brings it down)
  upPass(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M, gy = this.pos.y;
    if (this.sub === 0) {
      let ux = p.pos.x - this.pos.x, uz = p.pos.z - this.pos.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      this.pu = (this.pu || V()).set(ux, 0, uz);
      this.pA = this.inArena(p.pos.x - ux * 13.5, p.pos.z - uz * 13.5, 1.0, this.pA || V());
      this.sub = 1; this.t = 0; G.audio.sfx('charge', 0.8, 0.9);
      this.say('pass', 'イナバ', '翼の刃で地面を薙いできます！ 白く光ったら、弾いて撃ち落として！', 3.6);
    }
    const u = this.pu;
    if (this.sub === 1) {
      // line up low at the barrier; the lane it will cut lies pale on the road and follows her until it commits
      const far = Math.hypot(this.pA.x - this.pos.x, this.pA.z - this.pos.z);
      let ux = p.pos.x - this.pos.x, uz = p.pos.z - this.pos.z; const ul = Math.hypot(ux, uz) || 1; if (ul > 5) u.set(ux / ul, 0, uz / ul);
      const yawP = Math.atan2(u.x, u.z);
      this.fly(this.pA.x, this.pA.z, 2.5, 16, dt, yawP, 6);
      M.pose('pass', 5); M.flap(0.14, 1.2); M.throttleT = 0.9; M.em.weapon = 0.4 + 2.0 * Math.min(1, this.t / 0.9); M.em.eye = 2.2;
      for (const s of [-1, 1]) { _a.set(this.pos.x + u.z * s * 3.2, gy + 0.1, this.pos.z - u.x * s * 3.2); _b.set(_a.x + u.x * 30, _a.y, _a.z + u.z * 30); G.vfx.beam(_a, _b, 0.12, [1.3, 1.4, 2.0], 0.3 + 0.2 * Math.sin(this.t * 30)); }
      if ((this.t >= 0.9 && far < 3.5) || this.t > 1.6) {
        this.sub = 2; this.t = 0; this.pHit = false; this.pRun = 0;
        const L = Math.max(4, (p.pos.x - this.pos.x) * u.x + (p.pos.z - this.pos.z) * u.z);
        const tArr = Math.max(PARRY_LEAD + 0.15, L / 24); this.pV = L / tArr;
        this.cuePos = null; this.cueBlow(tArr - PARRY_LEAD, this.passHit);
        G.audio.sfx('skill', 0.8, 0.6); G.audio.sfx('eSwing', 1, 0.5);
      }
    } else if (this.sub === 2) {
      const step = this.pV * dt; this.pRun += step;
      this.pos.x += u.x * step; this.pos.z += u.z * step; this.vx = u.x * this.pV; this.vz = u.z * this.pV;
      this.va += (clamp((1.6 - this.alt) * 8, -9, 9) - this.va) * Math.min(1, dt * 10); this.alt += this.va * dt;
      this.yaw = Math.atan2(u.x, u.z); this.attitude(0.04, -0.42, dt, 10);
      M.pose('pass', 10); M.flap(0, 1); M.throttleT = 1; M.em.weapon = 2.8;
      // the low wing scores the road
      M.wingTip('R', _a); _a.y = gy + 0.08; G.vfx.sparks(_a, UP, 2, { speed: 6, spread: 0.8, color: [3, 1.4, 0.6], size: 0.06 });
      M.wingTip('L', _b); G.vfx.beam(_a, _b.setY(Math.max(_b.y, gy + 0.3)), 0.2, [1.9, 1.9, 2.5], 0.45);   // (pale: this one can be parried)
      if ((this.pHit && this.t > this.pEnd) || this.pRun > 34) {
        M.em.weapon = this.phase ? 0.7 : 0.15; M.em.eye = 1.4; this.heat += 0.2;
        if (this.phase >= 2 && this.n === 0) { this.n = 1; this.sub = 0; }   // and back again
        else this.go('descend');
      }
    }
  }
  passHit() {
    const G = this.G, p = G.player, u = this.pu;
    this.pHit = true; this.pEnd = this.t + 0.5; this.blow = 'pass'; this.blowT = G.time;
    const px = p.hitPos.x - this.pos.x, pz = p.hitPos.z - this.pos.z, along = px * u.x + pz * u.z, lat = Math.abs(px * u.z - pz * u.x);
    _a.set(this.pos.x, this.pos.y + 1.2, this.pos.z); G.vfx.arc(_a, UP, _c.set(u.x, 0, u.z), 4.5, [1.8, 0.6, 0.45], 0.25, 1.15);
    if (lat < 3.6 && Math.abs(along) < 3.2) {
      const r = p.tryHit({ dmg: 105 * G.diff.dmg, from: this.pos, owner: this, knock: 9 });
      if (r === 'parried') this.onParried();
    }
  }
  // ------------------------------------------------------------ 日輪・天岩戸: third-form signature, the sun disc (red rays to dodge between)
  upSun(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M, st = G.stage, gy = this.pos.y;
    const CH = 1.2, WARN = 0.9, BURN = 0.45, N = 8, VOL = 3, R = st.arena + 0.5, ALT = Math.min(7.6, (st.ceiling || 25) - 4), GAP = Math.PI * 2 / N;
    if (this.sub === 0) {
      // the first volley puts a ray straight through her, the next ones are turned half a gap each time
      this.sub = 1; this.t = 0; this.n = 0; this.sa = Math.atan2(p.pos.x - st.cx, p.pos.z - st.cz); this.sunHit = false; this.sunLit = false;
      G.hud.toast('日輪・天岩戸'); G.audio.sfx('ultStart', 0.8); G.audio.sfx('laserCharge', 0.9, 0.6);
      this.hub = this.tele(st.cx, st.cz, 1.7);
      _a.set(st.cx, gy + 0.1, st.cz); G.vfx.ring(_a, 0.5, 9, [3, 1.2, 0.4], 0.9);
      this.say('sun', 'イナバ', '日輪です！ 光条は斬れません——光と光の間へ、三度！', 3.8);
    }
    const atHub = Math.hypot(st.cx - this.pos.x, st.cz - this.pos.z) < 2.0;
    this.fly(st.cx, st.cz, ALT, this.sub === 1 ? 13 : 5, dt, atHub || this.sub === 2 ? dirP : undefined, 4);
    M.pose(atHub || this.sub === 2 ? 'sun' : 'roar', 5); M.flap(atHub ? 0.1 : 0.3, atHub ? 0.9 : 1.6); M.throttleT = 1; M.em.eye = 2.6; M.em.core = 2.6;
    // the disc itself: the wheel on its back burns
    M.halo(_c); G.vfx.glow(_c, 3.2 + Math.sin(this.t * 9) * 0.4, [3, 1.5, 0.45], 0.07);
    const ray = (a, w, col, al) => { _a.set(st.cx + Math.sin(a) * 1.6, gy + 0.12, st.cz + Math.cos(a) * 1.6); _b.set(st.cx + Math.sin(a) * R, gy + 0.12, st.cz + Math.cos(a) * R); G.vfx.beam(_a, _b, w, col, al); };
    if (this.sub === 1) {
      const k = Math.min(1, this.t / CH);
      if (this.hub) this.hub.w = k;
      M.em.weapon = 0.4 + 2.2 * k;
      for (let i = 0; i < N; i++) ray(this.sa + i * GAP, 0.12 + 0.2 * k, [1.9, 0.25, 0.14], 0.3 + 0.25 * Math.sin(this.t * 40));
      if ((this.t >= CH && atHub) || this.t > CH + 0.7) { this.sub = 2; this.t = 0; this.sunHit = false; G.cam.shake(0.4); }
    } else if (this.sub === 2) {
      M.em.weapon = 2.8;
      if (this.t < WARN) {
        // warning: the rays lie thin and red where they will burn
        const k = this.t / WARN;
        for (let i = 0; i < N; i++) ray(this.sa + i * GAP, 0.2 + 0.55 * k, [1.9, 0.22, 0.14], 0.45 + 0.3 * Math.sin(this.t * 40));
      } else {
        if (!this.sunLit) { this.sunLit = true; G.audio.sfx('laser', 0.9, 0.9 + this.n * 0.12); G.cam.shake(0.45); G.post.u.uImpact.value = 1; G.impactT = 0.04; }
        for (let i = 0; i < N; i++) { const a = this.sa + i * GAP; ray(a, 1.5 + Math.sin(this.t * 60) * 0.12, [3, 0.9, 0.3], 1); ray(a, 0.4, [3, 2.7, 2.2], 1); }
        for (let i = 0; i < 3; i++) { const a = this.sa + ((Math.random() * N) | 0) * GAP, r = rand(2, R); _e.set(st.cx + Math.sin(a) * r, gy + 0.05, st.cz + Math.cos(a) * r); G.vfx.sparks(_e, UP, 1, { speed: 5, color: [3, 1.4, 0.6], size: 0.06 }); }
        M.mouth(_c); _d.set(st.cx, gy + 0.05, st.cz); G.vfx.beam(_c, _d, 0.8, [3, 1.2, 0.4], 1);
        // hit test: her angle from the hub against the nearest ray
        const px = p.hitPos.x - st.cx, pz = p.hitPos.z - st.cz, pr = Math.hypot(px, pz);
        if (!this.sunHit) {
          let hit = pr < 1.7;
          if (!hit) { let da = (Math.atan2(px, pz) - this.sa) % GAP; if (da < 0) da += GAP; if (da > GAP / 2) da -= GAP; hit = Math.abs(da) * pr < 1.0; }
          if (hit) { const r = p.tryHit({ dmg: 100 * G.diff.dmg, from: _e.set(st.cx, gy, st.cz), unblockable: true, knock: 9, owner: this, noStagger: true }); if (r !== 'dodged' && r !== 'invuln') this.sunHit = true; }
        }
        if (this.t >= WARN + BURN) {
          this.n++; this.t = 0; this.sunHit = false; this.sunLit = false; this.sa += GAP / 2;
          if (this.n >= VOL) { M.em.core = this.cb; this.endSignature(); }
        }
      }
    }
  }
  // ------------------------------------------------------------ feather-blade volley (bolts: parry sends them back)
  upVolley(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M;
    const fans = this.phase ? 3 : 2, per = this.phase ? 7 : 5;
    const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
    this.inArena(p.pos.x + Math.sin(a) * 12.5, p.pos.z + Math.cos(a) * 12.5, 1.5, _a);
    this.fly(_a.x, _a.z, 5.3, 7, dt, dirP, 5);
    M.throttleT = 0.9;
    if (this.sub === 0) {
      M.pose('hover', 4); M.flap(0.2, 1.3);
      if (this.t > 0.5 || Math.hypot(_a.x - this.pos.x, _a.z - this.pos.z) < 3) { this.sub = 1; this.t = 0; this.wall = this.phase >= 1 && Math.random() < 0.55; G.audio.sfx('charge', 0.8, this.wall ? 0.6 : 0.8); if (this.wall) this.say('wall', 'イナバ', '羽根が横一列に……！ 一枚を弾くか、回避で列をくぐって！', 3.4); }
    } else if (this.sub === 1) {
      // wings up, the blades light one after another
      const CH = this.phase ? 0.7 : 0.85;
      M.pose('volley', 5); M.flap(0.06, 1.3); M.em.weapon = 0.3 + 2.4 * Math.min(1, this.t / CH);
      if (this.t >= CH) { this.sub = 2; this.t = 0; this.n = 0; this.shots = 0; this.shotT = 0; }
    } else if (this.wall) {
      // 羽刃の陣: a rank of eleven blades abreast, slower than a fan and wider than a sidestep. The blade on course for her
      // glints PARRY_LEAD before it arrives (tickFeatherCue picks it); turn that one — or dodge through the rank.
      M.pose('volley', 5); M.flap(0.06, 1.3);
      this.shotT -= dt;
      const rows = this.phase >= 2 ? 2 : 1;
      if (this.n < rows && this.shotT <= 0) {
        _a.set(this.pos.x, this.pos.y + this.alt - 0.2, this.pos.z);   // launched from along the wings
        const tx = p.pos.x, tz = p.pos.z, sxn = Math.cos(dirP), szn = -Math.sin(dirP);
        _b.set(tx, p.pos.y + 1.0, tz).sub(_a).normalize();
        const row = [];
        for (let j = -5; j <= 5; j++) {
          _c.set(_a.x + sxn * j * 1.15, _a.y, _a.z + szn * j * 1.15);
          G.spawnBolt(_c, _b, 11, 30 * G.diff.dmg, this, BOLT, { size: 0.34, life: 3.4 });
          const fb = G.projectiles[G.projectiles.length - 1]; fb.cued = true; row.push(fb);
        }
        this.fth.push({ list: row, v0: 11, cued: false });
        G.audio.sfx('shot', 0.8, 0.9); G.audio.sfx('eSwing', 0.7, 1.3); G.vfx.flare(_a, 2.2, [2.6, 0.8, 0.5], 0.1);
        this.n++; this.shotT = 1.25; M.em.weapon = 2.6;
      }
      if (this.n >= rows && this.shotT <= 0.45) { M.em.weapon = this.phase ? 0.7 : 0.15; this.heat += 0.22; this.wall = false; this.endHigh(); }
    } else {
      M.pose('volley', 5); M.flap(0.06, 1.3);
      this.shotT -= dt;
      if (this.n < fans && this.shotT <= 0) {
        // one blade per tick, alternating wings, the fan spread sideways across her path. The blade that will reach her
        // first glints, PARRY_LEAD before it does (tickFeatherCue -> cueParry, like the talons): "press when it shines"
        // catches it, and the rest of the fan arrives inside the parry aura
        const j = this.shots, sd = j % 2 ? 'L' : 'R';
        M.featherTip(sd, 2 + ((j * 5) % 10), _a);
        const lead = 0.3, px = p.pos.x + p.vel.x * lead, pz = p.pos.z + p.vel.z * lead;
        const off = (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.62, sxn = Math.cos(dirP), szn = -Math.sin(dirP);
        _b.set(px + sxn * off, p.pos.y + 1.0, pz + szn * off).sub(_a).normalize();
        G.spawnBolt(_a, _b, 15, 25 * G.diff.dmg, this, BOLT, { size: 0.3, life: 3.2 });
        const fb = G.projectiles[G.projectiles.length - 1]; fb.cued = true;   // (no slow-bolt glint from the projectile loop: one cue per fan, below)
        if (j === 0) { this.fan = { list: [], v0: 15, cued: false }; this.fth.push(this.fan); }
        this.fan.list.push(fb);
        G.audio.sfx('shot', 0.6, 1.25 + j * 0.04); G.vfx.flare(_a, 1.0, [2.6, 0.8, 0.5], 0.08);
        this.shots++; this.shotT = 0.05;
        if (this.shots >= per) { this.shots = 0; this.n++; this.shotT = this.phase ? 0.6 : 0.9; M.em.weapon = 0.6; }
        else M.em.weapon = 2.6;
      }
      if (this.n >= fans && this.shotT <= 0.3) { M.em.weapon = this.phase ? 0.7 : 0.15; this.heat += 0.22; this.endHigh(); }
    }
  }
  // ---- the feather blades' parry cue. Every blade in the air belongs to a flight (one fan, or one rank). Of each flight the
  // blade that is on course for her and will be the first to arrive glints, through the same Enemy.cueParry / cuePoint as
  // every blade in the game — and from that glint on the flight is PACED to her: the blade lands PARRY_LEAD later, to the
  // frame, whether she runs at it, stands or backs away (the rest of the flight keeps its place behind it and arrives
  // inside the parry aura). So it is timed like a sword blow: press when it shines.
  tickFeatherCue() {
    const G = this.G, p = G.player, F = this.fth, dt = G.dt || 0.016, hx = p.hitPos.x, hz = p.hitPos.z;
    for (let i = F.length - 1; i >= 0; i--) {
      const g = F[i]; let best = null, bt = 1e9, live = 0;
      for (const q of g.list) {
        if (q.dead || q.owner !== 'enemy') continue; live++;
        if (g.cued) continue;
        const rx = hx - q.pos.x, rz = hz - q.pos.z, hs = Math.hypot(q.vel.x, q.vel.z) || 1, al = (rx * q.vel.x + rz * q.vel.z) / hs;
        if (al < 0 || Math.abs(rx * q.vel.z - rz * q.vel.x) / hs > 0.85) continue;   // gone past her, or not on course for her
        // (half of her own speed towards the blade is counted, so the pacing has little to do whether she runs on or stops)
        const tti = (al - 0.66) / Math.max(1, hs - 0.5 * (p.vel.x * q.vel.x + p.vel.z * q.vel.z) / hs);
        if (tti < bt) { bt = tti; best = q; }
      }
      if (!live) { if (this.rail && this.rail.g === g) this.rail = null; F.splice(i, 1); continue; }
      if (best && !this.rail && bt <= PARRY_LEAD + dt) {
        g.cued = true; this.rail = { b: best, g, T: PARRY_LEAD + dt }; this.cuePos = best;
        if (this.cueT > 0) { G.vfx.glint(best.pos, PARRY_LEAD); G.audio.sfx('glint', 0.9); }   // (its own cue is spoken for: a stoop straight out of the volley)
        else this.cueParry(1e-4);
      }
    }
    const r = this.rail;
    if (!r) return;
    const b = r.b;
    if (!b.dead && b.owner === 'enemy' && r.T > 1e-5) {
      // the timed blade covers what is left of its way in what is left of the lead; its flight keeps formation with it
      const rx = hx - b.pos.x, rz = hz - b.pos.z, hs = Math.hypot(b.vel.x, b.vel.z) || 1, al = (rx * b.vel.x + rz * b.vel.z) / hs, lat = Math.abs(rx * b.vel.z - rz * b.vel.x) / hs;
      const f = clamp((al - Math.sqrt(Math.max(0.02, 0.4356 - lat * lat))) / Math.max(r.T, dt), 6, 30) / hs;
      r.T -= dt;
      for (const q of r.g.list) if (!q.dead && q.owner === 'enemy') { q.vel.multiplyScalar(f); q.speed *= f; }
    } else {
      // landed, turned or gone by: the rest of the flight goes on at its own speed
      this.rail = null;
      for (const q of r.g.list) if (!q.dead && q.owner === 'enemy' && q.speed > 0) { q.vel.multiplyScalar(r.g.v0 / q.speed); q.speed = r.g.v0; }
    }
  }
  // ------------------------------------------------------------ strafing laser (unblockable: red line on the ground)
  upLaser(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M, gy = this.pos.y;
    const TEL = this.phase ? 0.8 : 1.0, SP = this.phase ? 16 : 13, ALT = 6.0;
    if (this.sub === 0) {
      // the run goes through where she stands now, from the machine's side to the far barrier
      let ux = p.pos.x - this.pos.x, uz = p.pos.z - this.pos.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      this.lu = V(ux, 0, uz);
      this.lA = this.inArena(p.pos.x - ux * 12, p.pos.z - uz * 12, 0.5, V()); this.lB = this.inArena(p.pos.x + ux * 12, p.pos.z + uz * 12, 0.5, V());
      this.lLen = Math.hypot(this.lB.x - this.lA.x, this.lB.z - this.lA.z);
      this.sub = 1; this.t = 0; this.ls = 0;
      G.audio.sfx('laserCharge', 0.9, this.n ? 1.3 : 1);
    }
    const A = this.lA, B = this.lB, u = this.lu, yawL = Math.atan2(u.x, u.z);
    if (this.sub === 1) {
      // take station above the start, mouth open: the warning line burns in
      this.fly(A.x - u.x * 3.2, A.z - u.z * 3.2, ALT, 14, dt, yawL, 6);
      M.pose('laser', 5); M.flap(0.12, 1); M.throttleT = 0.8; M.em.weapon = 0.4 + 2.2 * Math.min(1, this.t / TEL); M.em.eye = 2.2;
      const k = Math.min(1, this.t / TEL);
      _a.set(A.x, gy + 0.1, A.z); _b.set(B.x, gy + 0.1, B.z);
      G.vfx.beam(_a, _b, 0.2 + 0.55 * k, [1.9, 0.2, 0.16], 0.4 + 0.3 * Math.sin(this.t * 40));
      M.mouth(_c); G.vfx.glow(_c, 0.4 + k * 1.2, RED, 0.07);
      if (this.t >= TEL && Math.hypot(A.x - u.x * 3.2 - this.pos.x, A.z - u.z * 3.2 - this.pos.z) < 5) { this.sub = 2; this.t = 0; this.ls = 0; this.lPrev = V(A.x, gy, A.z); G.audio.sfx('laser', 0.9); }
      else if (this.t > TEL + 0.8) { this.sub = 2; this.t = 0; this.ls = 0; this.lPrev = V(A.x, gy, A.z); G.audio.sfx('laser', 0.9); }
    } else if (this.sub === 2) {
      this.ls = Math.min(this.lLen, this.ls + SP * dt);
      const gx = A.x + u.x * this.ls, gz = A.z + u.z * this.ls;
      this.fly(gx - u.x * 3.2, gz - u.z * 3.2, ALT, SP + 4, dt, yawL, 8);
      M.pose('laser', 6); M.flap(0.1, 1); M.throttleT = 1; M.em.weapon = 2.8;
      M.mouth(_c); _d.set(gx, gy + 0.05, gz);
      G.vfx.beam(_c, _d, 0.7 + Math.sin(this.t * 60) * 0.1, RED, 1); G.vfx.beam(_c, _d, 0.22, [3, 2.6, 2.4], 1);
      _e.set(gx - u.x * Math.min(this.ls, 3.5), gy + 0.08, gz - u.z * Math.min(this.ls, 3.5)); G.vfx.beam(_e, _d, 1.1, [3, 0.9, 0.3], 0.55);
      _b.set(B.x, gy + 0.1, B.z); G.vfx.beam(_d, _b, 0.25, [1.9, 0.2, 0.16], 0.35);
      for (let i = 0; i < 2; i++) G.vfx.sparks(_d, UP, 1, { speed: 5, color: [3, 1.2, 0.6], size: 0.06 });
      G.vfx.flare(_d, 1.6, [3, 1.0, 0.5], 0.06); G.cam.shake(0.06);
      // swept hit test: her distance to the stretch of ground burned this frame
      const sx = this.lPrev.x, sz = this.lPrev.z, ex = gx - sx, ez = gz - sz, el = Math.hypot(ex, ez);
      const px = p.hitPos.x - sx, pz = p.hitPos.z - sz;
      const al = el > 1e-5 ? clamp((px * ex + pz * ez) / (el * el), 0, 1) : 0;
      if (Math.hypot(px - ex * al, pz - ez * al) < 1.0 && this.beamHitT <= 0) { const r = p.tryHit({ dmg: 110 * G.diff.dmg, from: _e.set(sx - u.x, gy, sz - u.z), unblockable: true, knock: 7, owner: this, noStagger: true }); if (r !== 'dodged' && r !== 'invuln') this.beamHitT = 0.6; }
      this.lPrev.set(gx, gy, gz);
      if (this.ls >= this.lLen) {
        M.em.weapon = this.phase ? 0.7 : 0.15; M.em.eye = 1.4;
        this.heat += 0.4;
        if (!this.followDive(0.5)) this.endHigh();
      }
    }
  }
  // ------------------------------------------------------------ bombing run (unblockable: warning discs)
  upBombs(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M;
    const N = this.phase ? 6 : 4;
    if (this.sub === 0) {
      let ux = p.pos.x - this.pos.x, uz = p.pos.z - this.pos.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      this.bu = V(ux, 0, uz); this.bEnd = this.inArena(p.pos.x + ux * 13, p.pos.z + uz * 13, 0, V());
      this.sub = 1; this.t = 0; this.shotT = 0; this.n = 0;
    }
    this.fly(this.bEnd.x, this.bEnd.z, 7.4, this.phase ? 12 : 10.5, dt, undefined, 5);
    M.pose('bomb', 4); M.flap(0.1, 0.9); M.throttleT = 1;
    this.shotT -= dt;
    if (this.n < N && this.shotT <= 0 && (this.dist() < 8.5 || this.t > 1.6)) {
      this.shotT = this.phase ? 0.26 : 0.32;
      const r = this.n === 0 ? 0 : rand(0.6, 2.6), a = Math.random() * 6.28;
      this.inArena(p.pos.x + p.vel.x * 0.45 + Math.cos(a) * r, p.pos.z + p.vel.z * 0.45 + Math.sin(a) * r, 1, _a);
      this.dropBomb(_a.x, _a.z, 1.2 + this.n * 0.05);
      this.n++;
    }
    const left = Math.hypot(this.bEnd.x - this.pos.x, this.bEnd.z - this.pos.z);
    if ((this.n >= N && (left < 3 || this.t > 3.0)) || this.t > 3.6) {
      this.heat += 0.3;
      // second form: it stoops on her while its own bombs are still falling
      if (!this.followDive(0.6)) this.endHigh();
    }
  }
  dropBomb(x, z, dur) {
    const G = this.G;
    if (this.bombs.length >= 5) return;
    const tl = G.stage.addTele(x, z, 2.4);
    this.bombs.push({ x, z, t: 0, dur, tl, ox: this.pos.x, oy: this.pos.y + this.alt - 0.6, oz: this.pos.z });
    G.audio.sfx('shot', 0.5, 0.5);
    _a.set(this.pos.x, this.pos.y + this.alt - 0.6, this.pos.z); G.vfx.flare(_a, 1.0, [2.6, 1.4, 0.5], 0.08);
  }
  tickBombs(dt) {
    const G = this.G, p = G.player, gy = G.stage.groundY;
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const m = this.bombs[i]; m.t += dt; const k = Math.min(1, m.t / m.dur); m.tl.w = k;
      // the bomb itself: a falling ember with a tail
      const e = k * k, bx = lerp(m.ox, m.x, k), bz = lerp(m.oz, m.z, k), by = lerp(m.oy, gy + 0.2, e);
      _a.set(bx, by, bz); _b.set(bx - (m.x - m.ox) * 0.05, by + 0.9 + k, bz - (m.z - m.oz) * 0.05);
      G.vfx.beam(_a, _b, 0.3, [2.8, 1.2, 0.5], 1); G.vfx.glow(_a, 0.55, [3, 1.4, 0.5], 0.06);
      if (m.t >= m.dur) {
        _a.set(m.x, gy + 0.3, m.z);
        G.vfx.burst(_a, 26, { speed: 9, color: [2.8, 1.4, 0.6] }); G.vfx.flare(_a, 4, [3, 2, 1], 0.14); G.vfx.ring(_a.setY(gy + 0.06), 0.4, 3.1, [2.8, 1.2, 0.5], 0.4);
        G.audio.sfx('explode', 0.8, 0.9 + Math.random() * 0.3); G.cam.shake(0.3);
        if (this.alive && Math.hypot(p.hitPos.x - m.x, p.hitPos.z - m.z) < 2.4) p.tryHit({ dmg: 80 * G.diff.dmg, from: _a, unblockable: true, knock: 8, owner: this });
        G.stage.freeTele(m.tl); this.bombs.splice(i, 1);
      }
    }
  }
  // ------------------------------------------------------------ wing buffet (grounded, unblockable shockwave)
  upBuffet(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.M;
    const W = this.phase ? 1.05 : 1.25, R = 6.0;
    if (this.sub === 0) {
      // touch down near her
      const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
      this.inArena(p.pos.x + Math.sin(a) * 3.6, p.pos.z + Math.cos(a) * 3.6, 3.5, _a);
      this.fly(_a.x, _a.z, ALT_STAND, 7, dt, dirP, 6);
      M.pose('stand', 5); M.flap(0.15, 1.2); M.throttleT = 0.4;
      if ((this.alt < ALT_STAND + 0.3 && Math.hypot(_a.x - this.pos.x, _a.z - this.pos.z) < 2.2) || this.t > 1.3) {
        this.sub = 1; this.t = 0; this.bt = this.tele(this.pos.x, this.pos.z, R);
        G.audio.sfx('warn', 0.8, 0.6); G.audio.sfx('charge', 0.7, 0.6);
        _a.set(this.pos.x, this.pos.y + this.alt + 1.2, this.pos.z); G.vfx.flare(_a, 3.2, [3, 0.3, 0.3], 0.3);
      }
    } else if (this.sub === 1) {
      this.settle(ALT_STAND + 0.25 * Math.min(1, this.t / W), dt);
      this.turn(dirP, 1.5, dt);
      M.pose('buffetUp', 4.5); M.flap(0, 1); M.throttleT = 0.3; M.em.weapon = 0.3 + 1.6 * (this.t / W);
      this.bt.x = this.pos.x; this.bt.y = this.pos.z; this.bt.w = Math.min(1, this.t / W);
      if (this.t >= W) {
        this.sub = 2; this.t = 0; this.untele(this.bt);
        M.pose('buffetDown', 26); M.em.weapon = this.phase ? 0.7 : 0.15;
        _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z);
        G.vfx.ring(_a, 1, R + 1.6, [2.8, 0.7, 0.5], 0.55); G.vfx.ring(_a, 0.5, R * 0.62, [3, 2.2, 1.8], 0.35); G.vfx.burst(_a, 70, { speed: 14, color: [2.4, 1.3, 0.8] });
        for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; _b.set(this.pos.x + Math.sin(a) * 2.4, this.pos.y + 0.4, this.pos.z + Math.cos(a) * 2.4); G.vfx.sparks(_b, _c.set(Math.sin(a), 0.15, Math.cos(a)), 3, { speed: 17, spread: 0.2, color: [1.6, 1.5, 2.0], grav: 2, life: 0.5 }); }
        G.audio.sfx('bigExplode', 0.75, 1.2); G.audio.sfx('eSwing', 1, 0.4); G.cam.shake(0.95); G.post.u.uImpact.value = 1; G.impactT = 0.05;
        if (this.hitDist() < R) p.tryHit({ dmg: 115 * G.diff.dmg, from: this.pos, unblockable: true, knock: 13, owner: this });
      }
    } else {
      // spent: wings down, on its feet
      this.settle(ALT_STAND, dt);
      if (this.t > 0.35) M.pose('stand', 3);
      M.throttleT = 0.1;
      if (this.t >= (this.phase ? 1.75 : 2.15)) { this.heat += 0.15; this.leaveGround(d, 0); }
    }
  }
  // ------------------------------------------------------------ second-form signature: a wheel of fire turning on the arena's centre
  upSignature(dt, d, dirP) {
    if (this.phase >= 2) { this.upSun(dt, d, dirP); return; }
    const G = this.G, p = G.player, M = this.M, st = G.stage, gy = this.pos.y;
    const CH = 1.5, DUR = 3.9, R = st.arena + 0.5, ALT = Math.min(7.6, (st.ceiling || 25) - 4);
    if (this.sub === 0) {
      // announced at once: the line it will burn is already turning while it climbs to the hub
      this.sub = 1; this.t = 0; this.wa = Math.atan2(p.pos.x - st.cx, p.pos.z - st.cz) + 1.25; this.wd = Math.random() < 0.5 ? 1 : -1; this.wPrev = this.wa; this.n = 0; this.shotT = 1.2;
      G.hud.toast('天照・紅蓮輪'); G.audio.sfx('ultStart', 0.8); G.audio.sfx('laserCharge', 0.9, 0.7);
      this.hub = this.tele(st.cx, st.cz, 1.7);   // the hub of the wheel is no shelter
      _a.set(st.cx, gy + 0.1, st.cz); G.vfx.ring(_a, 0.5, 9, RED, 0.9);
      this.say('wheel', 'イナバ', '炉心直結の照射です！ 光の輪は斬れません——くぐって避けて！', 3.6);
    }
    const atHub = Math.hypot(st.cx - this.pos.x, st.cz - this.pos.z) < 2.0;
    this.fly(st.cx, st.cz, ALT, this.sub === 1 ? 13 : 6, dt, atHub || this.sub === 2 ? this.wa : undefined, 5);   // the body turns with the wheel
    M.pose(atHub || this.sub === 2 ? 'laser' : 'roar', 5); M.flap(atHub ? 0.16 : 0.3, atHub ? 1.1 : 1.6); M.throttleT = 1; M.em.eye = 2.4;
    const sx = Math.sin(this.wa), sz = Math.cos(this.wa);
    _a.set(st.cx - sx * R, gy + 0.12, st.cz - sz * R); _b.set(st.cx + sx * R, gy + 0.12, st.cz + sz * R);
    M.mouth(_c); _d.set(st.cx, gy + 0.05, st.cz);
    if (this.sub === 1) {
      // charge: the line it will burn turns slowly, harmless
      const k = Math.min(1, this.t / CH);
      this.wa += this.wd * dt * 0.35; if (this.hub) this.hub.w = k;
      G.vfx.beam(_a, _b, 0.2 + 0.5 * k, [1.9, 0.2, 0.16], 0.4 + 0.3 * Math.sin(this.t * 40));
      G.vfx.glow(_c, 0.5 + k * 1.6, RED, 0.07); M.em.weapon = 0.4 + 2.4 * k;
      if ((this.t >= CH && atHub) || this.t > CH + 0.7) { this.sub = 2; this.t = 0; this.wPrev = this.wa; G.audio.sfx('laser', 1, 0.8); G.cam.shake(0.5); }
    } else if (this.sub === 2) {
      const k = this.t / DUR, w = lerp(0.75, 1.4, Math.min(1, this.t / 1.8)) * (this.t > DUR - 0.5 ? Math.max(0.2, (DUR - this.t) / 0.5) : 1);
      this.wPrev = this.wa; this.wa += this.wd * w * dt;
      M.em.weapon = 2.8;
      G.vfx.beam(_c, _d, 0.9 + Math.sin(this.t * 55) * 0.12, RED, 1); G.vfx.beam(_c, _d, 0.28, [3, 2.6, 2.4], 1);
      G.vfx.beam(_a, _b, 1.25 + Math.sin(this.t * 60) * 0.12, [3, 0.6, 0.35], 1); G.vfx.beam(_a, _b, 0.35, [3, 2.6, 2.3], 1);
      // where it is about to be
      const pa = this.wa + this.wd * 0.5; _e.set(st.cx - Math.sin(pa) * R, gy + 0.1, st.cz - Math.cos(pa) * R); _b.set(st.cx + Math.sin(pa) * R, gy + 0.1, st.cz + Math.cos(pa) * R);
      G.vfx.beam(_e, _b, 0.12, [1.9, 0.2, 0.16], 0.4);
      for (let i = 0; i < 3; i++) { const r = rand(-R, R); _e.set(st.cx + sx * r, gy + 0.05, st.cz + sz * r); G.vfx.sparks(_e, UP, 1, { speed: 5, color: [3, 1.2, 0.6], size: 0.06 }); }
      G.vfx.flare(_d, 2.6, [3, 1.2, 0.6], 0.06); G.cam.shake(0.07);
      // hit test in polar form: within the beam's width of the turning diameter (or swept by it this frame)
      const px = p.hitPos.x - st.cx, pz = p.hitPos.z - st.cz, pr = Math.hypot(px, pz);
      if (this.beamHitT <= 0) {
        let hit = pr < 1.6;
        if (!hit) {
          const pang = Math.atan2(px, pz), half = 0.95 / pr;
          const mod = (v) => { v = ((v + Math.PI / 2) % Math.PI + Math.PI) % Math.PI - Math.PI / 2; return v; };   // the line has no direction: fold to +-90 deg
          const d0 = mod(pang - this.wPrev), d1 = mod(pang - this.wa);
          hit = Math.abs(d1) < half || (Math.abs(d0) < 0.6 && Math.abs(d1) < 0.6 && d0 * d1 < 0);
        }
        if (hit) { const r = p.tryHit({ dmg: 105 * G.diff.dmg, from: _e.set(p.hitPos.x - sz * this.wd, gy, p.hitPos.z + sx * this.wd), unblockable: true, knock: 9, owner: this, noStagger: true }); if (r !== 'dodged' && r !== 'invuln') this.beamHitT = 1.0; }
      }
      // and it keeps shelling her
      this.shotT -= dt;
      if (this.shotT <= 0 && this.t < DUR - 1.2) { this.shotT = 1.5; this.inArena(p.pos.x + p.vel.x * 0.4, p.pos.z + p.vel.z * 0.4, 1, _e); this.dropBomb(_e.x, _e.z, 1.25); }
      if (this.t >= DUR) this.endSignature();
    }
  }
  // the wheel always ends on the ground: spent, vents open
  endSignature() {
    const M = this.M;
    M.em.weapon = 0.7; M.em.eye = 1.4; this.sigCD = 36; this.heat = 1; this.hub = null;
    this.clearAttack(); this.go('overheat'); this.ohT = 4.6;
  }
  // ------------------------------------------------------------ parried feathers come home
  tickReflected(dt) {
    const G = this.G, P = G.projectiles;
    const bx = this.pos.x, by = this.pos.y + this.alt, bz = this.pos.z;
    for (let i = 0; i < P.length; i++) {
      const b = P[i];
      if (b.dead || !b.reflected || b.shooter !== this) continue;
      _a.set(bx - b.pos.x, by - b.pos.y, bz - b.pos.z); const dist = _a.length();
      if (dist < 1.7 + b.speed * dt) {
        b.dead = true;
        const res = this.takeHit({ dmg: b.dmg * 1.5, from: b.pos, poise: 20 / this.poiseMul, heavy: true, reflected: true });
        if (res !== 'none') {
          _b.set(bx, by, bz); G.vfx.sparks(_b, UP, 14, { speed: 9, color: [1.9, 1.1, 3.0] }); G.vfx.flare(_b, 2.2, [2.2, 1.6, 3.0], 0.12);
          G.audio.sfx('hitBig', 0.8); G.cam.shake(0.22); G.hud.hit(1); G.player.gainUlt(2.5);
          this.say('reflect', 'イナバ', '羽根を弾き返せば、空の上でも届きます！', 3.0);
        }
      } else {
        // keep it on target even if the machine moves
        _a.multiplyScalar(1 / dist); _b.copy(b.vel).normalize().lerp(_a, Math.min(1, dt * 7)).normalize(); b.vel.copy(_b).multiplyScalar(b.speed);
      }
    }
  }
  // ------------------------------------------------------------ death: falls, burns, goes up
  upDead(dt) {
    const G = this.G, M = this.M;
    M.pose('crash', 6); M.flap(0, 1); M.throttleT = 0; M.limp = 1; M.em.weapon = 0; M.em.eye = 0.4 + 0.6 * (Math.sin(this.t * 31) > 0 ? 1 : 0); M.em.core = 2.2;
    this.vx *= Math.exp(-dt * 2); this.vz *= Math.exp(-dt * 2); this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
    if (!this.fell) {
      this.va -= 16 * dt; this.alt += this.va * dt; this.roll += dt * 4.5; this.pitch += (0.5 - this.pitch) * Math.min(1, dt * 3);
      if (Math.random() < dt * 30) { _a.set(this.pos.x + rand(-1, 1), this.pos.y + this.alt + rand(-0.3, 0.5), this.pos.z + rand(-1, 1)); G.vfx.glow(_a, 0.9, [3, 1.2, 0.4], 0.5, 1.5); }
      if (this.alt <= ALT_CRASH) { this.alt = ALT_CRASH; this.fell = true; this.t = 0; this.crashFx(1.2); G.post.u.uImpact.value = 1; G.impactT = 0.05; }
      return;
    }
    this.roll += (0.3 - this.roll) * Math.min(1, dt * 8); this.pitch += (0.15 - this.pitch) * Math.min(1, dt * 6);
    // chain of secondary explosions along the hull and wings
    this.boomT -= dt;
    if (this.boomT <= 0 && this.t < 2.3) {
      this.boomT = rand(0.14, 0.3);
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), lx = rand(-4, 4), lz = rand(-2, 2);
      _a.set(this.pos.x + lx * c + lz * s, this.pos.y + this.alt + rand(-0.2, 0.9), this.pos.z - lx * s + lz * c);
      G.vfx.burst(_a, 16, { speed: 8, color: [2.6, 1.4, 0.6] }); G.vfx.flare(_a, 3.2, [3, 1.8, 0.8], 0.15);
      G.audio.sfx('explode', 0.6, 0.8 + Math.random() * 0.5); G.cam.shake(0.25);
    }
    if (this.t > 2.4 && !this.boomed) {
      this.boomed = true;
      _a.set(this.pos.x, this.pos.y + 1.2, this.pos.z);
      G.vfx.burst(_a, 130, { speed: 17, color: [2.8, 1.6, 0.8], life: 0.9, size: 0.14 }); G.vfx.flare(_a, 15, [3, 2.4, 2.0], 0.3);
      G.vfx.ring(_a.setY(this.pos.y + 0.1), 1, 17, [3, 1.6, 0.8], 0.9); G.vfx.ring(_a, 0.5, 9, [3, 2.4, 2.0], 0.5);
      G.audio.sfx('bigExplode'); G.cam.shake(1); G.post.u.uFlash.value.set(1, 0.95, 0.9, 0.9); G.post.u.uImpact.value = 1; G.impactT = 0.08;
    }
    if (this.t > 2.4) { M.set.uniforms.uDissolve.value = Math.min(1, (this.t - 2.4) / 0.7); M.blobU.uA.value = 0; for (const f of M.flames) f.core.visible = f.haze.visible = false; }
    if (this.t > 3.2) this.remove = true;
  }
  // ------------------------------------------------------------ camera help: keep a flyer in frame
  // The battle camera frames the pair on the ground. While the machine is up, pull back, aim higher and tilt up so it
  // sits in the upper half of the picture (below the boss bar); everything eases back when it comes down.
  drawFx(raw) {
    const G = this.G, cam = G.cam, p = G.player;
    if (this.camH0 === undefined) this.camH0 = cam.height;
    if (!this.alive || this.state === 'wait' || G.state !== 'play' || G.cinematic) { if (!this.alive) cam.height += (this.camH0 - cam.height) * Math.min(1, raw * 3); return; }
    const hi = clamp((this.alt - 2.6) / 3.4, 0, 1);
    cam.zoomK += (1.6 + 0.3 * hi - cam.zoomK) * Math.min(1, raw * 2);
    cam.height += (this.camH0 + 1.35 * hi - cam.height) * Math.min(1, raw * 2.5);
    if (cam.idle > 0.8) {
      const cp = G.camera.position, hd = Math.hypot(this.pos.x - cp.x, this.pos.z - cp.z);
      const elev = Math.atan2(this.pos.y + this.alt - cp.y, Math.max(3, hd));
      // tilt up towards it (and undo the camera's own pull back to its default pitch)
      const want = clamp(0.21 - elev, -0.12, 0.27), b = Math.min(1, raw * 0.9);
      const next = cam.pitch + (want - cam.pitch) * Math.min(1, raw * 2.6);
      cam.pitch = clamp((next - b * 0.27) / (1 - b), -0.12, 1.05);
      // swing round behind her faster than the default framing does
      const pd = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
      if (pd > 3.5 && hi > 0.2) {
        const base = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), off = angDiff(base, cam.yaw);
        cam.yaw += angDiff(cam.yaw, base + (off >= 0 ? 0.3 : -0.3)) * Math.min(1, raw * 2.2 * hi);
      }
    }
  }
  // ------------------------------------------------------------ entrance: it lets go of the tower and comes down
  *intro(flow) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage, M = this.M, gy = st.groundY;
    const px = p.pos.x, pz = p.pos.z;
    // perch: on the tower if the stage says where (st.perch = {x, y, z}), else high over the far side of the arena
    const pc = st.perch || { x: st.cx, y: 21, z: st.cz + 16 };
    const face = Math.atan2(px - pc.x, pz - pc.z);
    this.state = 'wait'; this.pos.x = pc.x; this.pos.z = pc.z; this.alt = pc.y - gy; this.yaw = face; this.pitch = 0.12; this.roll = 0;
    M.snap('fold'); M.em.eye = 0; M.em.thrust = 0; M.em.core = 0.12; M.em.weapon = 0; M.throttleT = 0; M.flap(0, 1);
    // 1. she looks up: a shape on the tower opens its eyes
    cam.play((t) => { const k = ease(Math.min(1, t / 3.4)); return { pos: [px + 2.2, gy + 1.15, pz - 3.4], tgt: [lerp(px, pc.x, 0.25 + 0.75 * k), lerp(gy + 2.5, gy + this.alt, k), lerp(pz, pc.z, 0.25 + 0.75 * k)], fov: lerp(46, 22, k) }; });
    G.audio.sfx('alarm', 0.7);
    yield 0.9;
    hud.say('イナバ', '上です、カグヤ様！ 塔の守護機……〈八咫烏〉、起動しています！', 3.4);
    yield 1.5;
    M.em.eye = 3.2; M.em.core = 0.6; G.audio.sfx('laserCharge', 0.6, 1.4);
    M.eye(_a); G.vfx.flare(_a, 3, RED, 0.3);
    yield 1.3;
    // 2. the clamps blow; it drops, lights its engines and swoops down the length of the arena
    for (let i = 0; i < 4; i++) { _a.set(this.pos.x + rand(-1.5, 1.5), gy + this.alt + rand(-0.5, 0.5), this.pos.z + rand(-1, 1)); G.vfx.burst(_a, 12, { speed: 7, color: [2.6, 1.6, 0.8] }); }
    G.audio.sfx('explode', 0.6, 1.3); G.audio.sfx('skill', 0.8, 0.4);
    M.em.eye = 1.6; M.em.thrust = 1;
    const P0 = V(pc.x, this.alt, pc.z), P2 = V(px + Math.sin(face + Math.PI) * 8.5, 5.0, pz + Math.cos(face + Math.PI) * 8.5), C = V(lerp(pc.x, P2.x, 0.55), 1.2, lerp(pc.z, P2.z, 0.55));
    const side = V(Math.cos(face), 0, -Math.sin(face));
    cam.play(() => ({ pos: [px + side.x * 3.4 + Math.sin(face) * 2.6, gy + 0.9, pz + side.z * 3.4 + Math.cos(face) * 2.6], tgt: [this.pos.x, gy + this.alt + 0.3, this.pos.z], fov: 46 }));
    let t = 0; const DUR = 2.5;
    while (t < DUR) {
      const dt = yield null; t += dt;
      const k = Math.min(1, t / DUR), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, q = 1 - e;
      const x = q * q * P0.x + 2 * q * e * C.x + e * e * P2.x, y = q * q * P0.y + 2 * q * e * C.y + e * e * P2.y, z = q * q * P0.z + 2 * q * e * C.z + e * e * P2.z;
      const vy = dt > 0 ? (y - this.alt) / dt : 0;
      this.pos.x = x; this.pos.z = z; this.alt = y;
      this.pitch += (clamp(-vy * 0.05, -0.35, 0.8) - this.pitch) * Math.min(1, dt * 6);
      M.pose(k < 0.18 ? 'fold' : k < 0.72 ? 'dive' : 'grab', k < 0.72 ? 5 : 9); M.throttleT = k > 0.15 ? 1 : 0; M.flap(k > 0.75 ? 0.25 : 0, 1.6);
    }
    _a.set(this.pos.x, gy + 0.1, this.pos.z); G.vfx.ring(_a, 1, 11, [1.4, 1.2, 1.9], 0.7); G.vfx.burst(_a, 50, { speed: 12, color: [1.5, 1.4, 2.0], up: 0.4 });
    G.audio.sfx('stomp', 0.8, 0.7); cam.shake(0.7);
    // 3. it spreads its wings over her and screams
    cam.play((tt) => { const k = ease(Math.min(1, tt / 3.6)); return { pos: [px - side.x * lerp(3.6, 2.4, k) - Math.sin(face) * 1.5, gy + lerp(0.7, 1.1, k), pz - side.z * lerp(3.6, 2.4, k) - Math.cos(face) * 1.5], tgt: [this.pos.x, gy + this.alt - 0.2, this.pos.z], fov: lerp(52, 44, k) }; });
    M.pose('roar', 5); M.flap(0.3, 1.5); M.em.eye = 2.8; M.em.weapon = 1.2;
    t = 0;
    while (t < 0.5) { const dt = yield null; t += dt; this.pitch += (-0.15 - this.pitch) * Math.min(1, dt * 4); }
    G.audio.sfx('alarm', 0.9); G.audio.sfx('laserCharge', 0.7, 0.55);
    _a.set(this.pos.x, gy + this.alt, this.pos.z); G.vfx.flare(_a, 7, RED, 0.3); G.vfx.ring(_a.setY(gy + 0.1), 1, 14, RED, 0.9);
    hud.say('カグヤ', '烏が三本脚で、塔の番。——羽ごと斬り落とすわ。', 3.2);
    t = 0;
    while (t < 3.3) { const dt = yield null; t += dt; this.alt += (5.0 + Math.sin(t * 2) * 0.15 - this.alt) * Math.min(1, dt * 3); this.pitch += (0 - this.pitch) * Math.min(1, dt * 3); if (t > 1.6) { M.pose('hover', 3); M.flap(0.2, 1.2); M.em.eye = 1.2; M.em.weapon = 0.15; } }
    // hold a wide shot for the name card
    cam.play((tt) => { const k = ease(Math.min(1, tt / 2.4)); return { pos: [px + side.x * lerp(2.6, 3.4, k) + Math.sin(face) * 4.5, gy + 1.5, pz + side.z * lerp(2.6, 3.4, k) + Math.cos(face) * 4.5], tgt: [lerp(px, this.pos.x, 0.7), gy + lerp(2.2, 3.4, k), lerp(pz, this.pos.z, 0.7)], fov: 50 }; });
    this.vx = 0; this.vz = 0; this.va = 0;
  }
  // defeat: the camera stays on the wreck while it burns out (the fall and the explosions run in update)
  *deathScene(flow) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage, gy = st.groundY;
    G.cinematic = true; p.control = false; hud.bars(true); G.projectiles.length = 0;
    G.slowMo(0.25, 1.2);
    const a0 = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) + 0.7;
    cam.play((t) => { const k = Math.min(1, t / 5), a = a0 - k * 0.6, r = lerp(10.5, 8.5, k); return { pos: [this.pos.x + Math.sin(a) * r, gy + lerp(2.4, 1.6, k), this.pos.z + Math.cos(a) * r], tgt: [this.pos.x, gy + Math.max(0.8, this.alt * 0.8), this.pos.z], fov: 44 }; });
    yield () => this.remove || !G.enemies.includes(this);
    yield 0.5;
    p.control = true; cam.zoomK = 1; if (this.camH0 !== undefined) cam.height = this.camH0;
    this.remove = true;
  }
  dispose() {
    const G = this.G;
    G.scene.remove(this.M.root); G.scene.remove(this.M.blob); this.M.dispose();
    for (const t of this.teles) G.stage.freeTele(t); for (const b of this.bombs) G.stage.freeTele(b.tl);
    this.teles.length = 0; this.bombs.length = 0;
    if (G.cam) { G.cam.zoomK = 1; if (this.camH0 !== undefined) G.cam.height = this.camH0; }
  }
}
