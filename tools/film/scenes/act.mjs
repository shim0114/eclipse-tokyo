// A stretch of the story: ACT (1..5) from its arrival (FROM unset), from a wave (FROM=w0, w1, ...) or from its keeper
// (FROM=boss). On the street the game's own autopilot plays (AUTO=1; GOD=1 keeps her alive); against a keeper the film's
// player can be used instead (BOT = its options, as in hl.mjs). SKIP: frames run before the first picture.
const E = process.env, ACT = +(E.ACT || 1), FROM = E.FROM || '', AUTO = E.AUTO !== '0', BOT = E.BOT ? JSON.parse(E.BOT) : null;
export default { name: `act${ACT}${FROM ? '_' + FROM : ''}`, secs: +(E.SECS || 14),
  async setup(page, api) {
    await page.evaluate(() => { G.flow.enterLobby(true); });
    await api.wait(1800);
  },
  async ready(page, api) {
    await page.evaluate(({ ACT, FROM, AUTO, GOD, BOT, AUTO_FROM }) => {
      G.flow.jumpTo(ACT, FROM || undefined);
      if (BOT) { G.dbgHook = () => window.__bot.frame(); window.__bot.opts = BOT; window.__bot.on = true; }
      else if (AUTO && !AUTO_FROM) { G.bot = true; G.botGod = GOD; }
    }, { ACT, FROM, AUTO, GOD: E.GOD !== '0', BOT, AUTO_FROM: +(E.AUTO_FROM || 0) });
    await api.skip(+(E.SKIP || 0));
  },
  async frame(page, f, api) {
    // MIX_FREEZE (a frame): from there the music is left alone (a music-only run that becomes a cut's bed)
    if (E.MIX_FREEZE && f === +E.MIX_FREEZE) await api.freezeMix();
    // AUTO_FROM (a frame): the autopilot takes over from there (before it she stands as the game left her)
    if (E.AUTO_FROM && f === +E.AUTO_FROM) await page.evaluate((god) => { G.bot = true; G.botGod = god; }, E.GOD !== '0');
    if (f % 30 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => { const b = G.flow.boss, p = G.player; return `${G.state} act ${G.act} cine ${!!G.cinematic} ctrl ${!!p.control} foes ${G.enemies.filter((e) => e.alive).length} boss ${b ? (b.name || 'boss') + ' ' + b.state + ' hp ' + (b.hp / b.maxHp).toFixed(2) : '-'} php ${(p.hp / p.maxHp).toFixed(2)} combo ${G.hud.combo} pstate ${p.state}`; }));
  } };
