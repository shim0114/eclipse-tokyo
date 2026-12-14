// From the lobby into one of its modes, with the pointer: MODE=moon (Lunar Tide), MODE=story (the Story panel, a look at its
// acts, then "From the start"), MODE=endless, MODE=duel (the duel select: the pointer visits the knights named in VISIT, the
// last one is fought). AFTER: pictures after the last press (story), or SECS decides. ENDLESS='{"ward":2,"i":3}': the endless night
// begun at a later ward and wave (the game's own testing switch: for a cut that shows a later part of the night).
const E = process.env, MODE = E.MODE || 'story', T0 = +(E.T0 || 20), AFTER = +(E.AFTER || 14);
const VISIT = (E.VISIT || 'tsubaki,astraya,nagi').split(',');
const S = { pos: [0, 0], from: null, to: null, last: -1 };
export default { name: 'mode_' + MODE, secs: +(E.SECS || 12),
  async setup(page, api) {
    await page.evaluate(({ ENDLESS }) => { G.noEstablish = false; if (ENDLESS) G.dbgEndless = JSON.parse(ENDLESS); }, { ENDLESS: E.ENDLESS || '' });
    await api.wait(2500);
    S.pos = [api.W * .56, api.H * .46];
  },
  // (the lobby is entered on the film's clock: the title's fade-out and its timer then run in film time. Entered in real
  // time on a loaded machine, the title could still be half on the screen when filming began, and stayed there.)
  async ready(page, api) { await page.evaluate(() => G.flow.enterLobby(true)); await api.skip(75); await api.cursor(...S.pos); },
  async frame(page, f, api) {
    const glide = async (sel, f0, f1, fc) => {
      if (f === f0) { S.from = S.pos; S.to = await api.centre(sel); if (!S.to) console.log('no element', sel); }
      if (f >= f0 && f <= f1 && S.to) { const k = (f - f0) / (f1 - f0), e = k * k * (3 - 2 * k); S.pos = [S.from[0] + (S.to[0] - S.from[0]) * e, S.from[1] + (S.to[1] - S.from[1]) * e]; await api.cursor(...S.pos); }
      if (f === fc && S.to) { if (S.to[1] > api.H - 4 || S.to[0] > api.W - 4 || S.to[1] < 0) { console.log('   (off screen, clicked by script)', sel); await page.evaluate((sel) => document.querySelector(sel).click(), sel); } else await api.press(...S.pos); S.last = f; }
    };
    if (E.MIX_FREEZE && f === +E.MIX_FREEZE) await api.freezeMix();      // (a music-only run that becomes a cut's bed)
    const hide = async (at) => { if (f === at) await page.evaluate(() => { const c = document.getElementById('film-cursor'); if (c) c.style.display = 'none'; }); };
    if (MODE === 'story') {
      await glide('#m-start', T0, T0 + 20, T0 + 24);
      await glide('#st-new', T0 + 70, T0 + 88, T0 + 92);
      if (S.last === T0 + 92 && f >= S.last + AFTER) return 'stop';
    } else if (MODE === 'moon') {
      // Lunar Tide: the button starts it at once (three waves on Tokyo Bay, the ultimate ready). The game's autopilot plays,
      // and lets the ultimate go when the first wave is on her
      await glide('#m-moon', T0, T0 + 20, T0 + 24);
      await hide(T0 + 34);
      if (f === T0 + 40) await page.evaluate((god) => { G.bot = true; G.botGod = god; }, E.GOD !== '0');
    } else if (MODE === 'endless') {
      await glide('#m-endless', T0, T0 + 20, T0 + 24);
      await hide(T0 + 34);
      if (f === T0 + 40) await page.evaluate((god) => { G.bot = true; G.botGod = god; }, E.GOD !== '0');
    } else {
      await glide('#m-duels', T0, T0 + 20, T0 + 24);
      let t = T0 + 50;
      for (const k of VISIT) { await glide(`[data-duelist="${k}"]`, t, t + 14, t + 17); t += 34; }
      await glide('[data-start]', t + 6, t + 22, t + 26);
      await hide(t + 34);
      if (f === t + 30) await page.evaluate((o) => { G.dbgHook = () => window.__bot.frame(); window.__bot.opts = o; window.__bot.on = true; }, JSON.parse(E.BOT || '{"dist":2.5,"attack":1,"react":0.10,"attackAfter":1.2}'));
    }
    if (f % 30 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => { const b = G.duels.boss, p = G.player; return `${G.state}/${G.mode || ''} cine ${!!G.cinematic} ctrl ${!!(p && p.control)} foes ${G.enemies.filter((e) => e.alive).length} boss ${b ? b.state + ' hp ' + (b.hp / b.maxHp).toFixed(2) : '-'} php ${p ? (p.hp / p.maxHp).toFixed(2) : ''}`; }));
  } };
