// Scene 1 + 2 in one take: the lobby, the duel select, the opening view of the arena, the first exchanges.
const K = process.env.KNIGHT || 'tsubaki';
const T = { duels: [52, 80, 86], pick: [116, 136, 140], start: [172, 192, 197] };
const S = { pos: [1180, 640], from: null, to: null };
export default { name: 's12_' + K, secs: +(process.env.SECS || 19),
  async setup(page, api) {
    await page.evaluate(() => { G.noEstablish = false; G.flow.enterLobby(true); });
    await api.wait(3500);
    await page.evaluate(() => { G.dbgHook = () => window.__bot.frame(); window.__bot.opts = { dist: 2.5, attack: 1, react: 0.10 }; window.__bot.on = true; });
    S.pos = [api.W * .62, api.H * .60];
  },
  async ready(page, api) { await api.skip(24); await api.cursor(...S.pos); },
  async frame(page, f, api) {
    const glide = async (sel, [f0, f1, fc]) => {
      if (f === f0) { S.from = S.pos; S.to = await api.centre(sel); if (!S.to) console.log('no element', sel); }
      if (f >= f0 && f <= f1 && S.to) { const k = (f - f0) / (f1 - f0), e = k * k * (3 - 2 * k); S.pos = [S.from[0] + (S.to[0] - S.from[0]) * e, S.from[1] + (S.to[1] - S.from[1]) * e]; await api.cursor(...S.pos); }
      if (f === fc && S.to) { if (S.to[1] > api.H - 4 || S.to[0] > api.W - 4) { console.log('   (off screen, clicked by script)', sel); await page.evaluate((sel) => document.querySelector(sel).click(), sel); } else await api.press(...S.pos); }
    };
    await glide('#m-duels', T.duels);
    await glide(`[data-duelist="${K}"]`, T.pick);
    await glide('[data-start]', T.start);
    if (f === T.start[2] + 8) await page.evaluate(() => { const c = document.getElementById('film-cursor'); if (c) c.style.display = 'none'; });
    // FREEZE (a frame): from there the music is left alone — nothing in the game pulls at the mix any more (for a music-only take that carries on)
    if (process.env.FREEZE && f === +process.env.FREEZE) await page.evaluate(() => { const A = G.audio, t = A.now(); window.__bot.on = false; window.__bot.release();
      A.frame = () => {}; for (const k of ['duck', 'dip', 'sting', 'music']) if (typeof A[k] === 'function') A[k] = () => {};
      for (const g of [A.musDip, A.musState, A.musDuck, A.musHall, A.musPlate]) { try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(1, t, 0.08); } catch (e) {} }
      try { A.musLP.frequency.cancelScheduledValues(t); A.musLP.frequency.setTargetAtTime(20000, t, 0.08); A.musHP.frequency.setTargetAtTime(20, t, 0.08); } catch (e) {} });
    if (f % 30 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => { const b = G.duels.boss; return `${G.state}/${G.duels.screen || ''} cine ${!!G.cinematic} ctrl ${!!G.player?.control} boss ${b ? b.state + ' hp ' + (b.hp / b.maxHp).toFixed(2) : '-'} php ${G.player ? (G.player.hp / G.player.maxHp).toFixed(2) : ''}`; }));
  } };
