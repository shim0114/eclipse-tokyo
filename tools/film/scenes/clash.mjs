// An exchange with a knight that opens with the heroine's ultimate: the eclipse cut-in and its three cuts, then the knight's
// strings one after another, each answered by the film's player (bot.js) — parries and the riposte, a late roll (月影), the
// dash cut, her stance broken and the cuts that follow. Between beats the knight is held; BEATS sets each one off.
//   KNIGHT (default mikage), PHASE (the form she is in, 0..2, reached by her health as in hl.mjs), DIST (metres between them)
//   BEATS (json), in order. A beat begins GAP frames after the one before it is over (the knight idle again, the heroine free):
//     "ult"                                 the ultimate (her gauge is filled for it)
//     {"str": "oboro"}                      one of Mikage's strings by name (boss_rival.js STRINGS), or written out:
//     {"str": [["a2", 0.5, "tp"], ["red", 0.8]], "poise": 100, "gap": 4}
//                                           [swing, seconds after the blow before it, "tp" = out of the shadow]; poise: hers is
//                                           set to that first; gap: this beat's own GAP
//     {"move": "skyBloom"}                  a move of another knight's art (as MOVE in hl.mjs)
//     {"wait": 20}                          nothing for that many frames
//     "free"                                from here she fights as she likes
//   BOT (json): the player's options from the first beat on. LEAD: pictures before the first beat. AFTER: pictures after the
//   last beat is over (then the take stops itself). STOP_BREAK: the take ends that many pictures after her stance first breaks.
// The log gives the frames to cut by: "beat n (...) at frame f", "parry", "perfect roll", "riposte", "stance broken".
const E = process.env, K = E.KNIGHT || 'mikage', PH = +(E.PHASE || 1), DIST = +(E.DIST || 3.2);
const BEATS = JSON.parse(E.BEATS || '["ult",{"str":"oboro"},{"str":[["a2",0.5,"tp"],["a1",0.8,"tp"],["red",0.8]],"poise":100}]');
const BOT = JSON.parse(E.BOT || '{"dist":2.4,"attack":1,"react":0.10,"late":0.17,"skill":1,"chase":1}');
const LEAD = +(E.LEAD || 8), GAP = +(E.GAP || 8), AFTER = +(E.AFTER || 45);
const S = { seen: 0 };
export default { name: `clash_${K}`, secs: +(E.SECS || 20),
  async setup(page, api) {
    await page.evaluate(() => { G.noEstablish = true; G.flow.enterLobby(true); });
    await api.wait(1800);
    await page.evaluate((k) => { G.noRender = true; G.duels.start(k); }, K);
    await page.waitForFunction("G.state === 'play' && G.player.control && !G.cinematic && !!(G.duels.boss || G.enemies.find((e) => e.duel) || (G.flow.boss && G.flow.boss.alive))", null, { timeout: 240000 });
    await page.evaluate(({ BEATS, BOT, GAP }) => {
      G.noRender = true; window.__hold = true;
      const knight = () => G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss, Bt = window.__bot;
      // the director: one beat at a time. A beat is over when, having been seen at work, the knight stands idle and the
      // heroine is her own again for `gap` frames.
      const D = window.__dir = { on: false, i: -1, n: 0, cur: null, free: 0, over: -1, events: [], st: { parry: 0, perfect: 0, broken: false, rip: false } };
      const say = (t) => D.events.push(`${t} at frame ${D.n}`);
      D.step = () => {
        const b = knight(), p = G.player; D.n++;
        if (p.stats.parry !== D.st.parry) { D.st.parry = p.stats.parry; say('parry'); }
        if (p.stats.perfect !== D.st.perfect) { D.st.perfect = p.stats.perfect; say('perfect roll'); }
        const broken = b.broken > 0; if (broken && !D.st.broken) say('stance broken'); D.st.broken = broken;
        const rip = !!p.riposte; if (rip && !D.st.rip) say('riposte'); D.st.rip = rip;
        const busy = !!G.cinematic || !p.control || p.state === 'ult' || b.state !== 'idle' || !!b.str || !!(b.art && b.art.active) || broken;
        D.free = busy ? 0 : D.free + 1;
        const c = D.cur;
        if (c) {
          c.age++;
          if (c.wait !== undefined) { if (c.age >= c.wait) D.cur = null; }
          else { if (busy) c.seen = true; if (c.seen ? D.free >= (c.gap ?? GAP) : c.age > 45) { if (!c.seen) say(`beat ${D.i} never began`); D.cur = null; } }
          if (D.cur) return;
        }
        if (D.over >= 0) return;
        if (++D.i >= BEATS.length) { D.over = D.n; say('the last beat is over'); return; }
        const q = BEATS[D.i], cur = D.cur = { age: 0, seen: false };
        Bt.opts = BOT;
        if (q === 'ult') { p.ult = p.ultMax; p.syncHud(); Bt.taps.ult = 3; say(`beat ${D.i} (the ultimate)`); }
        else if (q === 'free') { window.__hold = false; b.cool = 0; cur.wait = 0; say(`beat ${D.i} (she is free)`); }
        else if (q.wait !== undefined) { cur.wait = q.wait; say(`beat ${D.i} (wait ${q.wait})`); }
        else { if (q.gap !== undefined) cur.gap = q.gap; if (q.poise !== undefined) b.poise = q.poise; b.cool = 0;
          if (q.str) { b.yaw = b.dirP ? b.dirP() : b.yaw; b.startString(q.str); say(`beat ${D.i} (string ${typeof q.str === 'string' ? q.str : q.str.map((s) => s[0] + (s[2] ? '*' : '')).join(' ')})`); }
          else { b.art[q.move](); say(`beat ${D.i} (move ${q.move})`); } }
      };
      // (the log says how each of her blows ended: parried, dodged, hit, miss — and from how far it was struck)
      const b0 = knight();
      if (b0.doHit) { const hit = b0.doHit.bind(b0); b0.doHit = (n) => { const r = hit(n), s = b0.str && b0.str[b0.si]; if (D.on) say(`her ${s && s.sw.red ? 'red blow' : 'cut'} ${r} (${b0.dist().toFixed(1)} m)`); return r; }; }
      // while she is held she does not slip away after three cuts in an opening (her answer from afar would run into the next beat)
      if (b0.evade) { const evade = b0.evade.bind(b0); b0.evade = () => { if (window.__hold) b0.hitN = 0; else evade(); }; }
      G.dbgHook = () => { const b = knight(), p = G.player; if (b && window.__hold) { if (b.state === 'idle') b.cool = Math.max(b.cool, 1); p.hp = p.maxHp; } if (D.on) D.step(); Bt.frame(); };
    }, { BEATS, BOT, GAP });
  },
  async ready(page, api) {
    const boss = "(G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss)";
    const until = async (cond, label) => { for (let i = 0; i < 80; i++) { await api.skip(15); if (await page.evaluate(cond)) return true; } console.log('   never:', label, await page.evaluate(`${boss}.state + ' ph ' + ${boss}.phase + ' cine ' + !!G.cinematic`)); return false; };
    await api.skip(30);
    // the forms before the one filmed, reached the way the game reaches them
    for (let n = 1; n <= PH; n++) {
      await page.evaluate(`${boss}.hp = Math.min(${boss}.hp, ${boss}.maxHp * ${n === 1 ? .58 : .28})`);
      await until(`${boss}.phase >= ${n} && !G.cinematic && G.player.control && ${boss}.state === 'idle'`, 'form ' + n);
      await api.skip(20);
    }
    // the two of them face to face, the camera behind the heroine; the player stands ready and waits for the first beat
    console.log('   placed:', await page.evaluate(({ boss, DIST }) => { const b = (0, eval)(boss), p = G.player, a = b.yaw = b.dirP ? b.dirP() : b.yaw; const s = G.stage, cx = s.cx ?? 0, cz = s.cz ?? 0;
      const px = b.pos.x + Math.sin(a) * DIST, pz = b.pos.z + Math.cos(a) * DIST; if (Math.hypot(px - cx, pz - cz) < (s.arena || 14) - 1.5) { p.pos.x = px; p.pos.z = pz; }
      p.yaw = Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z); G.cam.snapBehind?.(p.yaw);
      window.__bot.opts = { hold: 1, attack: 0 }; window.__bot.on = true;
      return `arena ${s.arena} knight-heroine ${Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z).toFixed(1)} m, knight hp ${(b.hp / b.maxHp).toFixed(2)} poise ${Math.round(b.poise)}/${b.maxPoise} form ${b.phase}`; }, { boss, DIST }));
    await api.skip(24);
    await page.evaluate(() => { G.noRender = false; });
  },
  async frame(page, f, api) {
    if (f === LEAD) await page.evaluate(() => { window.__dir.on = true; });
    // STOP_AT (a frame): a sound-only run that carries the music on past the filmed take's end — from that frame nothing in
    // the game pulls at the mix, and the two of them stand (see open.mjs)
    if (E.STOP_AT && f === +E.STOP_AT) { await api.freezeMix(); await page.evaluate(() => { window.__dir.on = false; window.__hold = true; window.__bot.on = false; window.__bot.release(); }); }
    const st = await page.evaluate((k) => { const D = window.__dir; return { ev: D.events.slice(k), over: D.over, n: D.n }; }, S.seen);
    for (const e of st.ev) { const at = LEAD + +e.match(/ at frame (\d+)$/)[1] - 1; console.log(`   ${e.replace(/ at frame \d+$/, ` at frame ${at}`)}`); if (/^stance broken/.test(e)) S.broke = S.broke ?? at; } S.seen += st.ev.length;
    if (!E.STOP_AT && st.over >= 0 && st.n >= st.over + AFTER) return 'stop';
    if (!E.STOP_AT && E.STOP_BREAK && S.broke !== undefined && f >= S.broke + +E.STOP_BREAK) return 'stop';
    if (f % 30 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => { const b = G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss, p = G.player; return `${G.state} cine ${!!G.cinematic} ctrl ${!!p.control} p ${p.state} ult ${Math.round(p.ult)} combo ${G.hud.combo} | knight ${b.state} form ${b.phase} hp ${(b.hp / b.maxHp).toFixed(3)} poise ${Math.round(b.poise)} broken ${(b.broken || 0).toFixed(1)}`; }));
  } };
