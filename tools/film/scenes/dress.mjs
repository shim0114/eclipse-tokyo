// The character room: from the lobby into it with the pointer, then one change after another — outfits, hair, eyes, the
// blade's light — a drag that turns her round, a touch that she answers, and back to the lobby in what she now wears.
// STEPS: the list (json) of what the pointer does, in order:
//   "style:7"  a chip of the room, as <row>:<value> (rows: cut, hair, eye, blush, blade, style, suit — the values are the
//              chips' data-v: see src/char/palettes.js)
//   "#cu-view" a button of the room, by selector ("#cu-view": her face / all of her; "#cu-done": back to the lobby)
//   "turn:0.6" a drag across her that turns her by that many turns        "touch:head" a touch on her head ("hand", "sword", ...)
// GAP: pictures per step. FIRST: the picture at which the first step begins.
const E = process.env, GAP = +(E.GAP || 26), FIRST = +(E.FIRST || 70);
const STEPS = JSON.parse(E.STEPS || '["style:7","style:8","hair:ginfuji","cut:kiri","#cu-view","eye:kogane","eye:oddD","#cu-view","style:5","blade:shinku","turn:1","style:4","turn:-1","hair:aka","style:12","suit:shiro","touch:head","suit:enji","style:9","style:11","style:6","#cu-done"]');
const LONG = { turn: 46, touch: 44, '#cu-view': 30, '#cu-done': 40 };      // steps that take longer than a chip
const S = { pos: [0, 0], from: null, to: null, at: [] };
{ let t = FIRST; for (const s of STEPS) { S.at.push(t); t += LONG[s.split(':')[0]] || LONG[s] || GAP; } S.end = t; }
export default { name: 'dress', secs: +(E.SECS || (S.end + 30) / 30),
  async setup(page, api) {
    await api.wait(2500);
    S.pos = [api.W * .62, api.H * .40];
  },
  // (the lobby is entered on the film's clock: see mode.mjs)
  async ready(page, api) { await page.evaluate(() => G.flow.enterLobby(true)); await api.skip(75); await api.cursor(...S.pos); },
  async frame(page, f, api) {
    const move = async (to, f0, f1) => { if (f === f0) { S.from = S.pos; S.to = to; } if (f >= f0 && f <= f1 && S.to) { const k = (f - f0) / (f1 - f0), e = k * k * (3 - 2 * k); S.pos = [S.from[0] + (S.to[0] - S.from[0]) * e, S.from[1] + (S.to[1] - S.from[1]) * e]; await api.cursor(...S.pos); } };
    const glide = async (sel, f0, f1, fc) => {
      if (f === f0) { const c = await api.centre(sel); if (!c) console.log('no element', sel); S.next = c; }
      if (S.next) await move(S.next, f0, f1);
      if (f === fc && S.next) { if (S.next[1] > api.H - 4 || S.next[1] < 0 || S.next[0] > api.W - 4) { console.log('   (off screen, clicked by script)', sel); await page.evaluate((sel) => document.querySelector(sel).click(), sel); } else await api.press(...S.pos); }
    };
    // where a part of her is on the screen
    const part = (bone, up = 0) => page.evaluate(({ bone, up }) => { const v = new THREE.Vector3(); G.player.rig.b(bone).getWorldPosition(v); v.y += up; v.project(G.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, { bone, up });
    await glide('#m-char', 12, 30, 34);
    for (let i = 0; i < STEPS.length; i++) {
      const s = STEPS[i], t = S.at[i], [kind, val] = s.split(':');
      if (f < t - 1 || f > t + 60) continue;
      if (s.startsWith('#')) await glide(s, t, t + 12, t + 16);
      else if (kind === 'turn') {
        // press beside her waist, draw the pointer across her, let go
        if (f === t) { const c = await part('hips'), n = +val || 1, x0 = c[0] - Math.sign(n) * api.W * .09; S.drag = { a: [x0, c[1]], b: [x0 + n * api.W * .21, c[1]] }; }
        if (S.drag) { await move(S.drag.a, t, t + 10);
          if (f === t + 12) await page.mouse.down();
          if (f > t + 12 && f < t + 38) { const k = (f - t - 12) / 26, e = k * k * (3 - 2 * k); S.pos = [S.drag.a[0] + (S.drag.b[0] - S.drag.a[0]) * e, S.drag.a[1]]; await api.cursor(...S.pos); }
          if (f === t + 38) { await page.mouse.up(); S.drag = null; } }
      } else if (kind === 'touch') {
        if (f === t) S.touch = await part(val === 'head' ? 'head' : val === 'hand' ? 'handL' : val === 'sword' ? 'handR' : 'chest', val === 'head' ? 0.12 : 0);
        if (S.touch) { await move(S.touch, t, t + 12); if (f === t + 16) { await api.press(...S.pos); S.touch = null; } }
      } else await glide(`#custom .chips[data-k="${kind}"] .chip[data-v="${val}"]`, t, t + 12, t + 16);
    }
    if (f % 30 === 0) console.log('   t', (f / 30).toFixed(1), await page.evaluate(() => `${G.state} sel ${JSON.stringify(G.sel)}`));
  } };
