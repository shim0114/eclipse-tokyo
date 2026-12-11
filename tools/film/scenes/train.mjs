// The training ("Combat Training", ten lessons at the Shibuya crossing), played through by a scripted hand: every lesson's
// card, the move it asks for, its tick. The whole take is long: film it small first (--every), read the lessons' frames
// off the log, and film only those stretches at full size (--ranges).
// BEAT: seconds a lesson's card is left to be read before the hand moves; NOW: seconds the frozen "Now!" cue is held.
const E = process.env, BEAT = +(E.BEAT || 1.0), NOW = +(E.NOW || 0.8);
const S = { seen: 0 };
export default { name: 'train', secs: +(E.SECS || 130),
  async setup(page, api) {
    await api.wait(1200);
    await page.evaluate(({ BEAT, NOW }) => {
      const T = window.__tut = { step: 0, t: 0, n: 0, stepAt: 0, doneAt: -1, held: {}, down: {}, events: [], sub: 0, mark: -9, frozeAt: -9, wasFrozen: false, perf0: 0, parry0: 0, parryN: 0, parryAt: -9 };
      const inp = G.input;
      const set = (k, v) => { if (!!T.held[k] !== !!v) { inp._set(k, 'film', !!v); T.held[k] = !!v; } };
      const press = (k, secs = 0.07) => { T.down[k] = T.t + secs; };
      const go = (dx, dz, pace = 1) => { const m = Math.hypot(dx, dz); if (m < 1e-3) return; const rel = Math.atan2(dx, dz) - G.cam.forwardYaw; inp.move.x = -Math.sin(rel) * pace; inp.move.y = -Math.cos(rel) * pace; };
      G.dbgHook = () => {
        const p = G.player, flow = G.flow, dt = G.fixedDt || 1 / 30; T.t += dt; T.n++;
        const ui = flow.tutUI;
        if (ui && !ui.__film) { ui.__film = 1; const show = ui.show.bind(ui), done = ui.complete.bind(ui);
          ui.show = (n, ...a) => { T.step = n; T.stepAt = T.t; T.sub = 0; T.mark = -9; T.perf0 = p.stats.perfect; T.parry0 = p.stats.parry; T.events.push(`lesson ${n} at frame ${T.n}`); return show(n, ...a); };
          ui.complete = (...a) => { T.doneAt = T.t; T.events.push(`lesson ${T.step} done at frame ${T.n}`); return done(...a); }; }
        inp.move.x = 0; inp.move.y = 0;
        const frozen = !!G.worldFreeze; if (frozen && !T.wasFrozen) { T.frozeAt = T.t; T.events.push(`now-cue (lesson ${T.step}) at frame ${T.n}`); } T.wasFrozen = frozen;
        if (!flow.tutActive || (!p.control && !frozen)) { for (const k of ['attack', 'guard', 'dodge', 'skill', 'ult']) set(k, false); return; }
        const dummy = G.enemies.find((e) => e.tut && e.alive), since = T.t - T.stepAt, done = T.doneAt >= T.stepAt;
        const dx = dummy ? dummy.pos.x - p.pos.x : 0, dz = dummy ? dummy.pos.z - p.pos.z : 1, dd = Math.hypot(dx, dz) || 1e-3;
        if (p.stats.parry !== T.parryN) { T.parryN = p.stats.parry; T.parryAt = T.t; }
        let mash = false, hold = false;
        const slow = G.slowT > 0;
        if (done || since < BEAT) { /* the card is being read, or the lesson is over: she stands */ }
        else if (T.step === 1) { const g = flow.tutGoal; if (g) go(g.x - p.pos.x, g.z - p.pos.z); }
        else if (T.step === 2) { if (dummy) { if (dd > 1.9) go(dx, dz); mash = dd < 3.2; } }
        else if (T.step === 3) {
          // back off a few steps (the crescent flies), turn to the partner, then hold the cut until the blade is full
          if (T.sub === 0) { if (dummy && dd < 5.0) go(-dx, -dz); else { T.sub = 1; T.mark = T.t; } }
          else if (T.sub === 1) { go(dx, dz, 0.35); if (T.t - T.mark > 0.25) T.sub = 2; }
          else if (T.sub === 2) { hold = true; if (p.state === 'charge' && p.charge >= 0.80) { T.sub = 3; T.mark = T.t; } }
          else if (T.sub === 3) { if (T.t - T.mark > 1.2) T.sub = 2; }
        }
        else if (T.step === 4) {
          if (T.sub === 0) { go(-dz, dx); press('dodge'); T.sub = 1; T.mark = T.t; }
          else if (T.sub === 1) { if (T.t - T.mark < 0.2) go(-dz, dx); if (T.t - T.mark > 0.8) { go(dz, -dx); press('dodge'); T.sub = 2; T.mark = T.t; } }
          else if (T.sub === 2) { if (T.t - T.mark < 0.2) go(dz, -dx); if (T.t - T.mark > 1.0) T.sub = 0; }
        }
        else if (T.step === 5) {
          if (frozen) { if (T.t - T.frozeAt > NOW) { go(-dz, dx); press('dodge'); } }
          else if (slow && dummy && p.state !== 'dodge') { if (dd > 1.9) go(dx, dz); mash = dd < 3.2; }      // (time is slowed: she cuts as she likes)
          else if (p.stats.perfect > T.perf0 && dummy && dummy.state === 'strike' && !dummy.hitDone && dummy.hitDist() < 2.6 && p.state !== 'dodge') { go(-dz, dx); press('dodge'); }
        }
        else if (T.step === 6) { if (dummy) set('guard', true), hold = false; }
        else if (T.step === 7) {
          const cue = dummy && dummy.cueFired && (dummy.state === 'wind' || dummy.state === 'strike') && !dummy.hitDone && dummy.hitDist() < 3.4;
          // (the key is held half a second, as a hand does: at the film's 30 steps a second a two-frame tap lets the guard drop on the very frame the blow arrives)
          if (frozen) { if (T.t - T.frozeAt > NOW && !(T.t < (T.down.guard || -1))) press('guard', 0.5); }
          else if (p.stats.parry > T.parry0 && cue && !(T.t < (T.down.guard || -1)) && T.t - T.mark > 0.8) { press('guard', 0.5); T.mark = T.t; }
          else if (dummy && dummy.broken > 0 && dd < 3.2 && T.t - T.parryAt < 1.3) mash = true;                // (the partner's stance is broken: she cuts in, for a moment)
        }
        else if (T.step === 8) {
          let bolt = false; for (const b of G.projectiles) { if (b.dead || b.owner !== 'enemy') continue; const bx = p.pos.x - b.pos.x, bz = p.pos.z - b.pos.z; if (Math.hypot(bx, bz) < 2.7 && bx * b.vel.x + bz * b.vel.z > 0) bolt = true; }
          if (frozen) { if (T.t - T.frozeAt > NOW) press('guard', 0.9); }
          else if (p.stats.parry > T.parry0 && bolt && !(T.t < (T.down.guard || -1))) press('guard', 0.9);
        }
        else if (T.step === 9) { if (T.t - T.mark > 1.6) { press('skill'); T.mark = T.t; } }
        else if (T.step === 10) { if (since > BEAT + 0.4 && T.t - T.mark > 2.0) { press('ult'); T.mark = T.t; } }
        if (T.step !== 6 || done) set('guard', T.t < (T.down.guard || -1));
        for (const k of ['dodge', 'skill', 'ult']) set(k, T.t < (T.down[k] || -1));
        set('attack', hold || (mash && Math.floor(T.t * 7) % 2 === 1));
      };
    }, { BEAT, NOW });
  },
  // (the lobby is entered on the film's clock, as in mode.mjs, and the training from there. The title screen is put away by
  // a timer of its own; entered in real time on a busy machine, that timer had not run when filming began, and the title
  // screen then lay over the whole take.)
  async ready(page, api) { await page.evaluate(() => G.flow.enterLobby(true)); await api.skip(45); await page.evaluate(() => G.flow.startTraining()); await api.skip(+(E.SKIP || 20)); },
  async frame(page, f, api) {
    // MIX_FREEZE (a frame): from there the music is left alone (a music-only run that becomes a cut's bed)
    if (E.MIX_FREEZE && f === +E.MIX_FREEZE) await api.freezeMix();
    const ev = await page.evaluate((k) => window.__tut.events.slice(k), S.seen);
    for (const e of ev) console.log(`   ${e}  (picture ${f})`); S.seen += ev.length;
    if (f % 60 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => { const p = G.player, T = window.__tut, d = G.enemies.find((e) => e.tut && e.alive); return `${G.state} lesson ${T.step} sub ${T.sub} p ${p.state} php ${(p.hp / p.maxHp).toFixed(2)} partner ${d ? d.state : '-'} tut ${!!G.flow.tutActive} freeze ${!!G.worldFreeze} perfect ${p.stats.perfect} parry ${p.stats.parry} block ${p.stats.block}`; }));
    if (E.TRACE && +E.TRACE === (await page.evaluate(() => window.__tut.step))) console.log('   f', f, await page.evaluate(() => { const p = G.player, T = window.__tut, d = G.enemies.find((e) => e.tut && e.alive), b = G.input.b.guard; return `p ${p.state} gT ${(p.guardT || 0).toFixed(2)} guard ${b.down ? 'down' : 'up'} held ${!!T.held.guard} | partner ${d ? d.state + ' t ' + d.t.toFixed(2) + ' cue ' + (d.cueT || 0).toFixed(2) + ' fired ' + !!d.cueFired + ' blow ' + (d.blowT || 0).toFixed(2) + ' dist ' + d.hitDist().toFixed(1) : '-'} | freeze ${!!G.worldFreeze}/${!!G.playerFrozen} ctl ${!!p.control} parry ${p.stats.parry} block ${p.stats.block} hp ${Math.round(p.hp)}`; }));
    if (E.STOP_AFTER && !(await page.evaluate(() => G.flow.tutActive)) && f > 300) { S.over = S.over ?? f; if (f >= S.over + +E.STOP_AFTER) return 'stop'; }
  } };
