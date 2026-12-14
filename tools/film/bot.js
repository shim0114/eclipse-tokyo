// The film's player: answers glints, keeps out of drawn hazards, rolls through what cannot be parried, cuts when it is safe.
// window.__bot.on = true; options in __bot.opts: { dist, strafe, attack (0/1), react, hold (stand still) }
// window.__bot.hold = n: the cut button is kept down for n frames (a charged crescent)
(() => {
  const B = window.__bot = { on: false, t: 0, queue: [], guardUntil: -1, held: {}, opts: {}, taps: {}, lastDodge: -9, note: '' };
  const set = (k, v) => { const inp = window.G.input; if (!!B.held[k] !== v) { inp._set(k, 'film', v); B.held[k] = v; } };
  B.release = () => { for (const k of ['attack', 'guard', 'dodge', 'skill', 'ult']) set(k, false); const m = window.G.input.move; m.x = 0; m.y = 0; };
  B.frame = () => {
    const G = window.G, p = G.player, dt = G.fixedDt || 1 / 30;
    if (!B.on || G.state !== 'play' || !p) return;
    const boss = G.duels.boss || G.enemies.find((e) => e.duel) || (G.flow.boss && G.flow.boss.alive ? G.flow.boss : null);
    B.t += dt;
    if (!boss || G.cinematic || !p.control) { B.release(); B.wasPending = false; return; }
    const o = B.opts, inp = G.input;
    B.fight = (B.fight || 0) + dt;                 // seconds she has had control in this fight
    // ---- white glints: the guard goes up a moment after the glint
    const pending = boss.cueT > 0;
    if (pending && !B.wasPending) B.queue.push(B.t + boss.cueT + (o.react ?? 0.10));
    B.wasPending = pending;
    if (boss.blades) for (const bl of boss.blades) if (bl.lock && !bl._film) { bl._film = 1; if (!B.queue.some((q) => Math.abs(q - (B.t + 0.14)) < 0.2)) B.queue.push(B.t + 0.14); }
    for (let i = B.queue.length - 1; i >= 0; i--) if (B.t >= B.queue[i] - 1e-6) { B.queue.splice(i, 1); B.guardUntil = B.t + 0.07; }
    const guarding = B.t < B.guardUntil;
    // ---- where to stand
    const dx = boss.pos.x - p.pos.x, dz = boss.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1e-3;
    let mx = 0, mz = 0, dodge = 0, danger = 0;
    const want = o.dist ?? 2.5;
    if (!o.hold) { if (d > want + .35) { mx += dx / d; mz += dz / d; } else if (d < want - 1.3) { mx -= dx / d; mz -= dz / d; } }
    if (o.strafe) { mx += -dz / d * o.strafe; mz += dx / d * o.strafe; }
    const push = (px, pz, w) => { mx += px * w; mz += pz * w; danger = Math.max(danger, w); };
    const art = boss.art;
    // lanes and rings (Astraea)
    for (const it of art?.spectacle?.items || []) {
      if (it.kind === 'lane' && it.age < it.delay + it.duration) {
        const s = Math.sin(it.yaw), c = Math.cos(it.yaw), rx = p.pos.x - it.x, rz = p.pos.z - it.z, lat = rx * c - rz * s, m = it.width + (o.laneMargin ?? 1.1);
        // laneWarn: she may stand on a drawn lane until it is that close to cutting (seconds); without it she keeps off every lane
        const left = it.delay - it.age, warn = o.laneWarn;
        if (Math.abs(lat) < m && (warn === undefined || left < warn)) { const sg = lat >= 0 ? 1 : -1; push(c * sg, -s * sg, 3); }
        else if (warn !== undefined && Math.abs(lat) < m && left < warn + 0.4) danger = Math.max(danger, 1);      // (no new cut begun that would hold her on it)
        if (left < (o.laneRoll ?? 0.2) && Math.abs(lat) < it.width + (o.laneRoll ? .5 : .3)) dodge = 1;       // (laneRoll: she rolls off the lane that early, instead of stepping)
      } else if (it.kind === 'pulse' && it.age >= it.delay && !it.hit) {
        const dd = Math.hypot(p.pos.x - it.x, p.pos.z - it.z), gap = dd - it.travel;
        if (gap > 0 && gap < it.speed * 0.13) { dodge = 2; mx = (it.x - p.pos.x) / (dd || 1); mz = (it.z - p.pos.z) / (dd || 1); }
      }
    }
    // red circles and waves (every knight)
    for (const f of art?.hazards?.fields || []) {
      const fx = f.x ?? f.root?.position.x, fz = f.z ?? f.root?.position.z, r = f.r ?? f.radius ?? 3, age = f.age ?? 0, delay = f.delay ?? 1;
      if (fx === undefined || age > delay + (f.duration ?? .3)) continue;
      const rx = p.pos.x - fx, rz = p.pos.z - fz, dd = Math.hypot(rx, rz) || 1e-3;
      if (dd < r + 1.0) { push(rx / dd, rz / dd, 3); if (delay - age < 0.2 && dd < r + .2) dodge = 1; }
    }
    for (const w of art?.hazards?.waves || []) {
      const yaw = w.yaw ?? w.root?.rotation.y ?? 0, wx = w.x ?? w.root?.position.x, wz = w.z ?? w.root?.position.z, width = w.width ?? 1;
      if (wx === undefined) continue;
      const s = Math.sin(yaw), c = Math.cos(yaw), rx = p.pos.x - wx, rz = p.pos.z - wz, lat = rx * c - rz * s, along = rx * s + rz * c;
      if (along > -1 && Math.abs(lat) < width + 1.2) { const sg = lat >= 0 ? 1 : -1; push(c * sg, -s * sg, 3); }
    }
    // crystals about to come up, and standing ones (Tsubaki)
    for (const it of art?.garden?.items || []) {
      if (it.gone) continue;
      const cx = it.root.position.x, cz = it.root.position.z, r = (it.size || 1) * 1.15 + .9, rx = p.pos.x - cx, rz = p.pos.z - cz, dd = Math.hypot(rx, rz) || 1e-3;
      if (dd < r) { push(rx / dd, rz / dd, it.up ? 1.5 : 3); if (!it.up && it.warn - it.age < 0.18 && dd < (it.size || 1) * 1.15 + .15) dodge = 1; }
    }
    for (const ln of art?.garden?.lanes || []) {
      const yaw = ln.root.rotation.y, s = Math.sin(yaw), c = Math.cos(yaw), rx = p.pos.x - ln.root.position.x, rz = p.pos.z - ln.root.position.z, lat = rx * c - rz * s;
      if (ln.age < ln.delay + ln.hold && Math.abs(lat) < 1.9) { const sg = lat >= 0 ? 1 : -1; push(c * sg, -s * sg, 3); }
    }
    // the big circle under Mikage's finisher
    if (boss.teleBig) { const rx = p.pos.x - boss.pos.x, rz = p.pos.z - boss.pos.z, dd = Math.hypot(rx, rz) || 1e-3; if (dd < 9) push(rx / dd, rz / dd, 4); }
    // the red blow inside Mikage's strings (a disc on the ground that follows her aim): with `late` (seconds) she stays in it
    // and rolls that long before it lands, past Mikage's side — a roll begun that late is a perfect one (月影: time slows)
    let late = false;
    if (o.late && boss.tele4 && boss.str) {
      const t4 = boss.tele4, left = boss.nextHit - boss.sT, dd = Math.hypot(p.pos.x - t4.x, p.pos.z - t4.y);
      if (dd < (t4.z || 2.5) + .4) { danger = Math.max(danger, 1); if (left < o.late) { late = true; dodge = 1; const sd = o.side || 1; mx = -dz / d * sd + dx / d * .35; mz = dx / d * sd + dz / d * .35; } }
    }
    // home: between dangers she comes back to where she stood when the move began (she holds her ground and slips each cut)
    if (o.home) { if (!B.home || B.homeFor !== o) { B.home = [p.pos.x, p.pos.z]; B.homeFor = o; } if (!danger) { const hx = B.home[0] - p.pos.x, hz = B.home[1] - p.pos.z, hd = Math.hypot(hx, hz); if (hd > 0.35) { mx += hx / hd; mz += hz / hd; } } }
    // ---- move (camera-relative input)
    const m = Math.hypot(mx, mz), fy = G.cam.forwardYaw;
    const pace = o.walk ?? 1;                    // (walk: how far the stick is pushed; below 1 she walks)
    if (m > 0.05) { const rel = Math.atan2(mx, mz) - fy; inp.move.x = -Math.sin(rel) * pace; inp.move.y = -Math.cos(rel) * pace; } else { inp.move.x = 0; inp.move.y = 0; }
    // ---- roll through what cannot be parried
    const canDodge = B.t - B.lastDodge > 0.55;
    if (dodge && canDodge && !guarding && (o.dodge ?? 1)) { B.lastDodge = B.t; B.taps.dodge = 2; }
    set('dodge', (B.taps.dodge || 0) > 0); if (B.taps.dodge) B.taps.dodge--;
    set('guard', guarding);
    // ---- cut when nothing is coming
    const open = boss.broken > 0 || (boss.state === 'recover' && boss.recOpen);
    const soon = B.queue.some((q) => q - B.t < 0.45) || (pending && boss.cueT < 0.5);
    // (chase: while time is slowed by a perfect roll she cuts from further off — the game carries her to the knight)
    const slowed = !!o.chase && G.slowT > 0 && p.state !== 'dodge';
    // (answer: she cuts only in answer — the riposte a parry has earned, or while the knight reels. Cuts thrown at a knight
    // who stands ready are caught on her guard, and Mikage answers a few of those with a counter of her own)
    const earned = !o.answer || p.riposteT > 0 || !!p.riposte || boss.state === 'hit';
    const wantCut = (o.attack ?? 1) && B.fight >= (o.attackAfter ?? 0) && !guarding && (!danger || slowed) && d < (slowed ? 7 : 3.3) && (open || slowed || (!soon && !pending && earned));
    // skill: the dash cut (朧一閃) whenever it is ready and she has an opening for it — the knight's stance broken or her string
    // over, time slowed by a roll, or (skill: 2) nothing coming and the knight out of the blade's reach. `B.taps.skill` (set
    // by a scene) presses it once, as `B.taps.dodge` does a roll.
    if (o.skill && p.skillCD <= 0 && !guarding && !late && p.state !== 'dodge' && B.t - (B.lastSkill ?? -9) > 1 && (open || slowed || (o.skill === 2 && !soon && !pending && d > 4.2))) { B.taps.skill = 2; B.lastSkill = B.t; }
    const dash = (B.taps.skill || 0) > 0;      // (the cut button is left alone on those frames: a press of it takes the dash back)
    set('skill', dash); if (B.taps.skill) B.taps.skill--;
    // (hold: the cut button kept down for that many frames, whatever else she is doing — a charged crescent; set by the scene)
    if (B.hold > 0) { B.hold--; set('attack', true); } else set('attack', !!wantCut && !dash && Math.floor(B.t * 8) % 2 === 1);
    if (o.ult && G.canUlt() && p.ult >= (p.ultMax || 100) && open) { B.taps.ult = 2; }
    set('ult', (B.taps.ult || 0) > 0); if (B.taps.ult) B.taps.ult--;
  };
})();
