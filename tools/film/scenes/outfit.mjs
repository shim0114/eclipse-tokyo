// Scene 4: the wardrobe. From the lobby into the wardrobe, outfits one after another, Santa last.
const ORDER = (process.env.ORDER || 'knit,leather,kimono,qipao,santa').split(',');
const KEYS = ['knit', 'leather', 'kimono', 'qipao', 'santa', 'lunaClassic', 'moonClassic'];
const GAP = +(process.env.GAP || 34), FIRST = +(process.env.FIRST || 84);
const S = { pos: [0, 0], from: null, to: null };
export default { name: 'outfit', secs: +(process.env.SECS || (FIRST + ORDER.length * GAP + 50) / 30),
  async setup(page, api) {
    await page.evaluate(() => { G.flow.enterLobby(true); });
    await api.wait(3500);
    S.pos = [api.W * .70, api.H * .45];
  },
  async ready(page, api) { await api.skip(24); await api.cursor(...S.pos); },
  async frame(page, f, api) {
    const glide = async (sel, f0, f1, fc) => {
      if (f === f0) { S.from = S.pos; S.to = await api.centre(sel); if (!S.to) console.log('no element', sel); }
      if (f >= f0 && f <= f1 && S.to) { const k = (f - f0) / (f1 - f0), e = k * k * (3 - 2 * k); S.pos = [S.from[0] + (S.to[0] - S.from[0]) * e, S.from[1] + (S.to[1] - S.from[1]) * e]; await api.cursor(...S.pos); }
      if (f === fc && S.to) { if (S.to[1] > api.H - 4 || S.to[1] < 0) { console.log('   (off screen, clicked by script)', sel); await page.evaluate((sel) => document.querySelector(sel).click(), sel); } else await api.press(...S.pos); }
    };
    await glide('#m-custom', 14, 34, 38);
    for (let i = 0; i < ORDER.length; i++) { const f0 = FIRST + i * GAP - 16; await glide(`#c-outfit .chip:nth-child(${KEYS.indexOf(ORDER[i]) + 1})`, f0, f0 + 12, f0 + 16); }
    if (f % 30 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => `${G.state} outfit ${G.look.outfit}`));
  } };
