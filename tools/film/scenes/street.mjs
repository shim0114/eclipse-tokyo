// A street fight filmed for its speed: a stretch of the story's fighting in one ward, fought by a scripted hand that uses
// everything she has — the dash cut through the line (朧一閃), parries and the riposte that follows, shots sent back,
// rolls begun late enough to slow time (月影). The game's own autopilot (act.mjs) only walks up and cuts.
//   ACT (1 Shibuya, 2 Akihabara, 3 Asakusa, 4 Tokyo Tower), FROM (w0, w1, ...: the wave the act is entered at, as the
//   Story panel's scene list enters it)
//   COURSE (shibuya | akiba | asakusa | moon) with WAVE, in place of ACT: one wave of a city course (skirmish.js). In this
//   edition only "moon" (Lunar Tide) has a button in the lobby; the other courses open by address only (#skirmish).
//   SKIP: frames run before the first picture      GOD=0: she can be hurt
//   HAND (json): { roll: the first white cut and every n-th after it are rolled through instead of parried (0 = never),
//                  show: ["roll", "parry"] = after her first kill she cuts only in answer until she has shown these, in
//                  this order — which run of a fight brings a blow she can answer is otherwise left to chance,
//                  dash: 0/1, ult: 0/1, wait: 1 = she holds her cut while a blow is on its way to her (and answers it),
//                  reach: metres at which she starts to cut, far: metres from which she dashes }
// The log gives the frames to cut by: "parry", "perfect roll", "dash", "kill".
const E = process.env, ACT = +(E.ACT || 0), FROM = E.FROM || 'w0', COURSE = E.COURSE || 'shibuya', WAVE = +(E.WAVE || 0);
const HAND = Object.assign({ roll: 3, dash: 1, ult: 0, wait: 1, show: [], reach: 3.1, far: 3.6 }, JSON.parse(E.HAND || '{}'));
const S = { seen: 0 };
export default { name: ACT ? `street_act${ACT}_${FROM}` : `street_${COURSE}`, secs: +(E.SECS || 14),
  async setup(page, api) {
    await page.evaluate(() => { G.flow.enterLobby(true); });
    await api.wait(1800);
    await page.evaluate(({ HAND, GOD }) => {
      const P = window.__street = { t: 0, n: 0, held: {}, guard: -1, tap: {}, lastRoll: -9, lastDash: -9, cues: 0, todo: [...HAND.show], events: [], st: { parry: 0, perfect: 0, kills: 0, wave: -1 } };
      const inp = G.input, set = (k, v) => { if (!!P.held[k] !== !!v) { inp._set(k, 'film', !!v); P.held[k] = !!v; } };
      const say = (t) => P.events.push(`${t} at frame ${P.n}`);
      G.dbgHook = () => {
        const p = G.player, dt = G.fixedDt || 1 / 30; P.n++;
        if (GOD && p) p.hp = p.maxHp;
        if (G.state !== 'play' || !p || !p.control || G.cinematic) { for (const k of ['attack', 'guard', 'dodge', 'skill', 'ult']) set(k, false); inp.move.x = 0; inp.move.y = 0; return; }
        P.t += dt;
        if (p.stats.parry !== P.st.parry) { P.st.parry = p.stats.parry; say('parry'); if (P.todo[0] === 'parry') P.todo.shift(); }
        if (p.stats.perfect !== P.st.perfect) { P.st.perfect = p.stats.perfect; say('perfect roll'); if (P.todo[0] === 'roll') P.todo.shift(); }
        const showing = P.todo.length > 0 && P.st.kills >= 1;      // (she has something to show yet: she cuts only in answer)
        if (G.stats && G.stats.kills !== P.st.kills) { P.st.kills = G.stats.kills; say(`kill ${G.stats.kills}`); }
        const foes = G.enemies.filter((e) => e.alive && e.hittable !== false);
        // ---- what is coming at her: a white cut whose glint has shown (answered with the guard, or — every HAND.roll-th —
        // with a roll begun late), a red blow (a roll, late), a shot about to arrive (the guard)
        let guard = false, roll = false, away = null, coming = null;
        for (const e of foes) {
          if (!(e.state === 'wind' || e.state === 'strike') || e.hitDone) { e._seen = false; continue; }
          const d = e.hitDist ? e.hitDist() : Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
          if (d < 4.4 && !coming) coming = e;      // (somebody near her has begun a blow: she lets it come and answers it)
          // (seconds until the blow lands: the rest of the wind-up, then the swing's own lead — enemies.js)
          const lead = e.atk === 'heavy' ? 0.14 : e.atk === 'thrust' ? 0.02 : e.atk === 'strike' ? 0.11 : 0.08, left = e.state === 'wind' ? Math.max(0, (e.windDur || 0) - e.t) + lead : lead - e.t;
          if (e.atk === 'heavy') { if (left < 0.17 && d < 4.2) { roll = true; away = e; } continue; }
          if (!e.cueFired || d > 3.6) continue;
          if (!e._seen) { e._seen = true; e._roll = P.todo.length ? P.todo[0] === 'roll' : HAND.roll > 0 && P.cues++ % HAND.roll === 0; }
          // (a roll counts as a perfect one only if the blow still reaches her as it begins: she rolls at the last moment)
          if (e._roll) { if (left < 0.17) { roll = true; away = e; } } else guard = true;
        }
        for (const b of G.projectiles) { if (b.dead || b.owner !== 'enemy') continue; const bx = p.pos.x - b.pos.x, bz = p.pos.z - b.pos.z; if (Math.hypot(bx, bz) < 3.0 && bx * b.vel.x + bz * b.vel.z > 0) guard = true; }
        if (guard && P.t >= P.guard) P.guard = P.t + 0.34;
        const guarding = P.t < P.guard;
        // ---- whom she goes for: the one she is on while it stands, else the nearest
        let tg = P.tg && P.tg.alive ? P.tg : null, best = 1e9;
        if (!tg) { for (const e of foes) { const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z); if (d < best) { best = d; tg = e; } } P.tg = tg; }
        let mx = 0, mz = 0; const fy = G.cam.forwardYaw;
        const dx = tg ? tg.pos.x - p.pos.x : 0, dz = tg ? tg.pos.z - p.pos.z : 0, d = tg ? Math.hypot(dx, dz) || 1e-3 : 99;
        if (tg && d > HAND.reach - 0.9 && !(HAND.wait && coming)) { mx = dx / d; mz = dz / d; }
        // ---- the roll: across the blow, past the one who strikes
        if (roll && P.t - P.lastRoll > 0.5 && !guarding && p.state !== 'dodge') {
          const ex = away.pos.x - p.pos.x, ez = away.pos.z - p.pos.z, el = Math.hypot(ex, ez) || 1e-3, sd = (P.side = -(P.side || 1));
          mx = -ez / el * sd + ex / el * 0.3; mz = ex / el * sd + ez / el * 0.3; P.tap.dodge = 2; P.lastRoll = P.t; P.tg = away;
        }
        const m = Math.hypot(mx, mz);
        if (m > 0.05) { const rel = Math.atan2(mx, mz) - fy; inp.move.x = -Math.sin(rel); inp.move.y = -Math.cos(rel); } else { inp.move.x = 0; inp.move.y = 0; }
        // ---- the dash cut: whenever it is ready and somebody stands far enough off to be run through
        const slowed = G.slowT > 0;
        if (HAND.dash && tg && p.skillCD <= 0 && !guarding && !roll && !(showing && !slowed) && p.state !== 'dodge' && P.t - P.lastDash > 0.8 && d > HAND.far && d < 10.5) { P.tap.skill = 2; P.lastDash = P.t; say('dash'); }
        if (HAND.ult && p.ult >= p.ultMax && G.canUlt() && foes.filter((e) => Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 7).length >= 3 && !guarding) { P.tap.ult = 2; say('ultimate'); }
        const dash = (P.tap.skill || 0) > 0, rolling = (P.tap.dodge || 0) > 0;
        set('dodge', rolling); if (P.tap.dodge) P.tap.dodge--;
        set('skill', dash); if (P.tap.skill) P.tap.skill--;
        set('ult', (P.tap.ult || 0) > 0); if (P.tap.ult) P.tap.ult--;
        set('guard', guarding && !rolling);
        // ---- the cut: when the one she is on is in reach (after a perfect roll, from further off: the game carries her)
        // (wait: while a blow is on its way she holds her cut, so that the blow is parried or rolled through and not just
        // cut short — unless the riposte is hers already, or time is slowed)
        const hold = (showing || (HAND.wait && coming)) && !slowed && !(p.riposteT > 0) && !p.riposte;
        set('attack', !!tg && !guarding && !dash && !rolling && !hold && d < (slowed ? 7 : HAND.reach) && Math.floor(P.t * 8) % 2 === 1);
      };
    }, { HAND, GOD: E.GOD !== '0' });
  },
  // (the fight is entered on the film's clock, as the other scenes enter their menus: see mode.mjs)
  async ready(page, api) {
    await page.evaluate(({ ACT, FROM, COURSE, WAVE }) => { if (ACT) G.flow.jumpTo(ACT, FROM); else { G.skirmish.start(COURSE); const sk = G.skirmish; sk.waveIndex = WAVE; sk.cleared = WAVE; } }, { ACT, FROM, COURSE, WAVE });
    await api.skip(+(E.SKIP || 0));
  },
  async frame(page, f, api) {
    if (E.MIX_FREEZE && f === +E.MIX_FREEZE) await api.freezeMix();      // (a music-only run that becomes a cut's bed)
    const st = await page.evaluate((k) => { const P = window.__street; return { ev: P.events.slice(k), n: P.n }; }, S.seen);
    if (S.n0 === undefined) S.n0 = st.n - f;      // (the hook's count of game frames at picture 0)
    for (const e of st.ev) console.log(`   ${e.replace(/ at frame (\d+)$/, (m, n) => ` at frame ${+n - S.n0 - 1}`)}`); S.seen += st.ev.length;
    if (f % 30 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => { const p = G.player, sk = G.skirmish; return `${G.state}/${G.mode || 'story'} act ${G.act} cine ${!!G.cinematic} ctrl ${!!p.control} p ${p.state} php ${(p.hp / p.maxHp).toFixed(2)} ult ${Math.round(p.ult)} foes ${G.enemies.filter((e) => e.alive).length} combo ${G.hud.combo} parry ${p.stats.parry} perfect ${p.stats.perfect}`; }));
  } };
