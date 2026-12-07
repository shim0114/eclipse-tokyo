// The montage's music: the duel theme alone, from a duel that is only standing (nothing in the game pulls at the mix).
// AT: the song time (seconds after the duel began) at which the take starts, so it can carry on from another take's music.
const E = process.env, K = E.KNIGHT || 'shizuru', AT = +(E.AT || 10);
export default { name: 'bgm', secs: +(E.SECS || 28), preroll: AT + 5,
  async setup(page, api) {
    await page.evaluate(() => { G.noEstablish = true; G.flow.enterLobby(true); });
    await api.wait(1800);
    await page.evaluate((k) => { G.noRender = true; G.duels.start(k); }, K);
    await page.waitForFunction("G.state === 'play' && G.player.control && !G.cinematic && !!G.duels.boss", null, { timeout: 240000 });
    await page.evaluate(() => { G.dbgHook = () => { const b = G.duels.boss, p = G.player; if (b) { if (b.state === 'idle') b.cool = Math.max(b.cool, 1); p.hp = p.maxHp; } }; });
  },
  async ready(page, api) { await api.skip(Math.round(AT * api.FPS)); console.log('   song', await page.evaluate(() => `${G.audio.curId} phase ${G.audio.pl?.phase} intensity ${G.audio.I.toFixed(2)} at ${G.audio.vt.toFixed(3)} s`)); } };
