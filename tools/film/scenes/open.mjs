// The opening, in one take: the title screen, a press, the lobby, the duel select, the arena's opening view, and the fight
// until a second after the heroine's first cut lands. (The take stops itself there.)
const K = process.env.KNIGHT || 'shizuru', E = process.env;
const T0 = +(E.T0 || 45);                               // the press on the title screen
const T = { duels: [T0 + 26, T0 + 48, T0 + 52], pick: [T0 + 76, T0 + 94, T0 + 98], start: [T0 + 124, T0 + 142, T0 + 147] };
const AFTER = +(E.AFTER || 30);                         // pictures after the first cut lands
const S = { pos: [0, 0], from: null, to: null, hit: -1 };
export default { name: 'open_' + K, secs: +(E.SECS || 24),
  async setup(page, api) {
    await api.wait(2500);
    await page.evaluate((after) => { G.noEstablish = false; G.dbgHook = () => window.__bot.frame(); window.__bot.opts = { dist: 2.5, attack: 1, react: 0.10, attackAfter: after }; window.__bot.on = true; }, +(E.ATTACK_AFTER || 1.8));
    // KEEP_TITLE: the title's music is kept through the lobby and the duel select (the game goes over to its menu piece
    // there) — for the music-only run that is laid under a whole film, so that its music changes once: when the duel begins
    if (E.KEEP_TITLE) await page.evaluate(() => { const A = G.audio, music = A.music.bind(A); A.music = (id, ...a) => (id === 'calm' ? undefined : music(id, ...a)); });
    S.pos = [api.W * .46, api.H * .62];
  },
  async ready(page, api) { await api.skip(20); },
  async frame(page, f, api) {
    const glide = async (sel, [f0, f1, fc]) => {
      if (f === f0) { S.from = S.pos; S.to = await api.centre(sel); if (!S.to) console.log('no element', sel); }
      if (f >= f0 && f <= f1 && S.to) { const k = (f - f0) / (f1 - f0), e = k * k * (3 - 2 * k); S.pos = [S.from[0] + (S.to[0] - S.from[0]) * e, S.from[1] + (S.to[1] - S.from[1]) * e]; await api.cursor(...S.pos); }
      if (f === fc && S.to) { if (S.to[1] > api.H - 4 || S.to[0] > api.W - 4) { console.log('   (off screen, clicked by script)', sel); await page.evaluate((sel) => document.querySelector(sel).click(), sel); } else await api.press(...S.pos); }
    };
    // STOP_AT (a frame): a sound-only run that carries the music on past the filmed take's end — from that frame nothing in the game pulls at the mix
    if (E.STOP_AT && f === +E.STOP_AT) await page.evaluate(() => { const A = G.audio, t = A.now(); window.__bot.on = false; window.__bot.release();
      A.frame = () => {}; for (const k of ['duck', 'dip', 'sting', 'music']) if (typeof A[k] === 'function') A[k] = () => {};
      for (const g of [A.musDip, A.musState, A.musDuck, A.musHall, A.musPlate]) { try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(1, t, 0.08); } catch (e) {} }
      try { A.musLP.frequency.cancelScheduledValues(t); A.musLP.frequency.setTargetAtTime(20000, t, 0.08); A.musHP.frequency.setTargetAtTime(20, t, 0.08); } catch (e) {} });
    if (f === T0) await page.evaluate(() => G.flow.enterLobby());          // (what a press on the title screen does)
    if (f === T0 + 14) await api.cursor(...S.pos);
    await glide('#m-duels', T.duels);
    await glide(`[data-duelist="${K}"]`, T.pick);
    await glide('[data-start]', T.start);
    if (f === T.start[2] + 8) await page.evaluate(() => { const c = document.getElementById('film-cursor'); if (c) c.style.display = 'none'; });
    if (f > T.start[2] + 60) {
      const st = await page.evaluate(() => { const b = G.duels.boss; return b ? [b.hp / b.maxHp, G.player.hp / G.player.maxHp, !!G.player.control, b.state] : null; });
      if (st && S.hit < 0 && st[0] < 0.9995) { S.hit = f; console.log(`   first cut lands at frame ${f} (${(f / 30).toFixed(2)} s); fight began at frame ${S.ctrl}`); }
      if (st && st[2] && S.ctrl === undefined) { S.ctrl = f; console.log(`   control at frame ${f}`); }
      if (!E.STOP_AT && S.hit >= 0 && f >= S.hit + AFTER) return 'stop';
      if (f % 30 === 0 && st) console.log('   t', (f / 30).toFixed(1), `boss ${st[3]} hp ${st[0].toFixed(3)} php ${st[1].toFixed(2)}`);
    }
  } };
