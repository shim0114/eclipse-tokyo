// Scene 3: one knight's signature move. KNIGHT, PHASE (0..2, reached the game's own way: by her health), MOVE (a method
// of her art, or 'summon' for Mikage, or 'phase' = film the change into PHASE itself), DIST, SECS, PRE (frames between the
// trigger and the first picture), BOT (json options for the player)
const E = process.env, K = E.KNIGHT || 'tsubaki', PH = +(E.PHASE || 0), MOVE = E.MOVE || 'skyBloom', DIST = +(E.DIST || 6), PRE = +(E.PRE || 0);
const BOT = JSON.parse(E.BOT || '{"dist":5,"attack":0}');
const LEAD = +(E.LEAD || 0);       // pictures taken before the move is set off (she stands ready; then she begins)
const S = {};
const STEPS = JSON.parse(E.STEPS || '[]'), ROLLS = JSON.parse(E.ROLLS || '[]');
// THEN: a second move of her art, set off on the frame the first one is over (her recovery is skipped: one art runs into the
// next). THEN_BOT: the player's options from that frame; THEN_STEPS: [[frames after it, {bot options}], ...]
// HOLDS: [[frame after the move was set off, frames], ...] — the cut button held down that long (a charged crescent)
const HOLDS = JSON.parse(E.HOLDS || '[]');
const THEN = E.THEN || '', THEN_BOT = E.THEN_BOT ? JSON.parse(E.THEN_BOT) : null, THEN_STEPS = JSON.parse(E.THEN_STEPS || '[]');
export default { name: `hl_${K}_${MOVE}`, secs: +(E.SECS || 6),
  async setup(page, api) {
    await page.evaluate(() => { G.noEstablish = true; G.flow.enterLobby(true); });
    await api.wait(1800);
    await page.evaluate((k) => { G.noRender = true; G.duels.start(k); }, K);
    await page.waitForFunction("G.state === 'play' && G.player.control && !G.cinematic && !!(G.duels.boss || G.enemies.find((e) => e.duel) || (G.flow.boss && G.flow.boss.alive))", null, { timeout: 240000 });
    await page.evaluate(() => { G.noRender = true; window.__hold = true;
      G.dbgHook = () => { const b = G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss, p = G.player; if (b && window.__hold) { if (b.state === 'idle') b.cool = Math.max(b.cool, 1); p.hp = p.maxHp; } window.__bot.frame(); }; });
  },
  async ready(page, api) {
    const boss = "(G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss)";
    const until = async (cond, label) => { for (let i = 0; i < 80; i++) { await api.skip(15); if (await page.evaluate(cond)) return true; } console.log('   never:', label, await page.evaluate(`${boss}.state + ' ph ' + ${boss}.phase + ' cine ' + !!G.cinematic`)); return false; };
    await api.skip(30);
    // the forms before the one filmed, reached the way the game reaches them
    const upto = MOVE === 'phase' ? PH - 1 : PH;
    for (let n = 1; n <= upto; n++) {
      await page.evaluate(`${boss}.hp = Math.min(${boss}.hp, ${boss}.maxHp * ${n === 1 ? .58 : .28})`);
      await until(`${boss}.phase >= ${n} && !G.cinematic && G.player.control && ${boss}.state === 'idle'`, 'form ' + n);
      await api.skip(20);
    }
    // stand her and the heroine facing each other, the camera behind the heroine
    console.log('   placed:', await page.evaluate(({ boss, DIST, CENTER }) => { const b = (0, eval)(boss), p = G.player, a = b.yaw = b.dirP ? b.dirP() : b.yaw; const s = G.stage, cx = s.cx ?? 0, cz = s.cz ?? 0;
      if (CENTER) {      // CENTER: the heroine DIST from the middle of the arena (for a move the knight makes from the middle), the knight at the middle
        let ux = p.pos.x - cx, uz = p.pos.z - cz; const ul = Math.hypot(ux, uz); if (ul < .5) { ux = 0; uz = -1; } else { ux /= ul; uz /= ul; }
        const r = Math.min(DIST, (s.arena || 14) - 1.6); p.pos.x = cx + ux * r; p.pos.z = cz + uz * r; p.vel?.set(0, 0, 0);
        p.yaw = Math.atan2(cx - p.pos.x, cz - p.pos.z); G.cam.snapBehind?.(p.yaw);
        return `arena ${s.arena} centre ${cx.toFixed(1)},${cz.toFixed(1)} heroine ${Math.hypot(p.pos.x - cx, p.pos.z - cz).toFixed(1)} m from it`; }
      const px = b.pos.x + Math.sin(a) * DIST, pz = b.pos.z + Math.cos(a) * DIST; if (Math.hypot(px - cx, pz - cz) < (s.arena || 14) - 1.5) { p.pos.x = px; p.pos.z = pz; }
      p.yaw = Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z); G.cam.snapBehind?.(p.yaw); return `arena ${s.arena} boss-heroine ${Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z).toFixed(1)} m`; }, { boss, DIST, CENTER: !!E.CENTER }));
    await api.skip(24);
    S.go = () => page.evaluate(({ boss, MOVE, PH, BOT }) => { const b = (0, eval)(boss); window.__hold = false; window.__bot.opts = BOT; window.__bot.on = true; b.cool = 0;
      if (MOVE === 'phase') b.hp = Math.min(b.hp, b.maxHp * (PH === 1 ? .58 : .28));
      else if (MOVE === 'summon') b.startSummon();
      else if (MOVE !== 'free') b.art[MOVE](); }, { boss, MOVE, PH, BOT });
    await page.evaluate(() => { G.noRender = false; });
    if (!LEAD) await S.go();
    if (PRE) await api.skip(PRE);
  },
  async frame(page, f) {
    if (LEAD && f === LEAD) await S.go();
    // the heroine's part, by the frame after the move was set off: STEPS [[frame, {bot options}], ...], ROLLS [frame, ...]
    for (const [at, o] of STEPS) if (f === LEAD + at) await page.evaluate((o) => { window.__bot.opts = o; }, o);
    if (THEN && S.then === undefined && f > LEAD + 20 && await page.evaluate(() => { const b = G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss; return !b.art.active; })) {
      S.then = f; console.log(`   the first move is over at frame ${f} (${(f / 30).toFixed(2)} s): ${THEN} begins`);
      await page.evaluate(({ THEN, THEN_BOT }) => { const b = G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss; b.cool = 0; b.art[THEN](); if (THEN_BOT) window.__bot.opts = THEN_BOT; }, { THEN, THEN_BOT });
    }
    if (S.then !== undefined) for (const [at, o] of THEN_STEPS) if (f === S.then + at) await page.evaluate((o) => { window.__bot.opts = o; }, o);
    for (const [at, n] of HOLDS) if (f === LEAD + at) await page.evaluate((n) => { window.__bot.hold = n; }, n);
    if (ROLLS.includes(f - LEAD)) await page.evaluate(() => { window.__bot.taps.dodge = 2; window.__bot.lastDodge = window.__bot.t; });
    // STOP_HIT (frames): the take ends that long after the heroine's first cut lands on the knight
    if (E.STOP_HIT && f > LEAD && (!THEN || S.then !== undefined)) { const hp = await page.evaluate(() => { const b = G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss; return b.hp / b.maxHp; });
      if (S.hp0 === undefined) S.hp0 = hp;
      if (S.hit === undefined && hp < S.hp0 - 1e-4) { S.hit = f; console.log(`   first cut lands at frame ${f} (${(f / 30).toFixed(2)} s)`); }
      if (S.hit !== undefined && f >= S.hit + +E.STOP_HIT) return 'stop'; }
    if (E.TRACE && f % 6 === 0) console.log('   f', f, await page.evaluate(() => { const b = G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss, p = G.player; const sp = Math.hypot(p.vel.x, p.vel.z); return `p ${p.state} v ${sp.toFixed(1)} d ${Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z).toFixed(1)} php ${(p.hp / p.maxHp).toFixed(2)} boss ${b.state} hp ${(b.hp / b.maxHp).toFixed(3)} lanes ${(b.art?.spectacle?.items || []).filter((i) => i.kind === 'lane' && i.age < i.delay + i.duration).length}`; }));
    if (f % 30 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => { const b = G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss; return `${G.state} cine ${!!G.cinematic} ctrl ${!!G.player?.control} boss ${b ? b.state + ' ph ' + b.phase + ' art ' + (b.art?.active?.kind || '-') + ' hp ' + (b.hp / b.maxHp).toFixed(2) : '-'} php ${(G.player.hp / G.player.maxHp).toFixed(2)} pstate ${G.player.state}`; }));
  } };
