// Combat training: ten short, hands-on lessons run by the companion drone before the first real fight.
// Every lesson waits for the player to actually do the move; the two timing lessons (perfect dodge, parry)
// and the bullet lesson first freeze the world at the exact moment so the timing can be felt, then let the player try it live.
import { spawnEnemy } from './enemies.js';
import { $ } from './hud.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V();

const KEYS = {
  move: { kb: ['W', 'A', 'S', 'D'], touch: ['画面の左側をドラッグ'], pad: ['左スティック'], label: '移動' },
  look: { kb: ['マウス', '← →'], touch: ['画面の右側をドラッグ'], pad: ['右スティック'], label: '視点' },
  attack: { kb: ['J', '左クリック'], touch: ['斬'], pad: ['X / □'], label: '斬撃', btn: 'b-atk' },
  hold: { kb: ['J', '左クリック'], touch: ['斬'], pad: ['X / □'], label: '長押し', btn: 'b-atk' },
  dodge: { kb: ['SPACE'], touch: ['避'], pad: ['A / ×'], label: '回避', btn: 'b-dodge' },
  guard: { kb: ['K', '右クリック'], touch: ['受'], pad: ['B / ○'], label: '受け流し', btn: 'b-guard' },
  skill: { kb: ['E'], touch: ['閃'], pad: ['Y / △'], label: '朧一閃', btn: 'b-skill' },
  ult: { kb: ['Q'], touch: ['奥義'], pad: ['RB / R1'], label: '奥義', btn: 'b-ult' },
};

class TutUI {
  constructor(G) { this.G = G; this.onSkip = null; $('tut-skip').addEventListener('click', () => { if (this.onSkip) this.onSkip(); }); }
  device() {
    if (this.G.input.touch) return 'touch';
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) if (gp && gp.connected) return 'pad';
    return 'kb';
  }
  keyHtml(k) { const d = KEYS[k]; return `<span>${d.label}</span>` + d[this.device()].map((s) => `<kbd>${s}</kbd>`).join(''); }
  show(n, total, title, text, keys, goal) {
    const el = $('tut');
    el.classList.remove('hidden', 'ok'); $('hud').classList.add('tutoring');
    $('tut-n').textContent = `訓練 ${n} / ${total}`;
    $('tut-t').textContent = title; $('tut-x').textContent = text;
    $('tut-k').innerHTML = keys.map((k) => `<div>${this.keyHtml(k)}</div>`).join('');
    $('tut-skip').textContent = this.device() === 'kb' ? 'スキップ [TAB]' : 'スキップ';
    const pg = $('tut-p'); pg.innerHTML = '';
    for (let i = 0; i < goal; i++) pg.appendChild(document.createElement('i'));
    this.goal = goal;
    this.highlight(keys);
    el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  }
  text(t) { $('tut-x').textContent = t; }
  progress(k) { const c = $('tut-p').children; for (let i = 0; i < c.length; i++) c[i].classList.toggle('on', i < k); }
  complete() { this.progress(this.goal); $('tut').classList.add('ok'); this.highlight([]); }
  highlight(keys) {
    document.querySelectorAll('.ab.hl').forEach((b) => b.classList.remove('hl'));
    for (const k of keys) { const id = KEYS[k].btn; if (id) $(id).classList.add('hl'); }
  }
  // the big "now!" cue used while the world is frozen
  now(key, text) {
    const el = $('tut-now');
    if (!key) { el.classList.add('hidden'); return; }
    $('tut-now-k').textContent = KEYS[key][this.device()][0];
    $('tut-now-t').textContent = text;
    el.classList.remove('hidden');
  }
  hide() { $('tut').classList.add('hidden'); $('tut-now').classList.add('hidden'); $('hud').classList.remove('tutoring'); this.highlight([]); }
}

// o.solo: launched from the title menu (the caller returns to the title afterwards)
export function* tutorial(flow, o = {}) {
  const G = flow.G, p = G.player, hud = G.hud, inp = G.input, st = G.stage;
  const ui = flow.tutUI || (flow.tutUI = new TutUI(G));
  let skip = false;
  ui.onSkip = () => { skip = true; };
  flow.tutActive = true;
  hud.objective('TRAINING', '戦闘訓練', 'イナバの特別講習');
  p.winMul = 1.3; p.combat = true; p.control = true; p.h.bladeTarget = 1;
  const TOTAL = 10;
  let stepN = 0, dummy = null;

  const tick = () => { if (inp.keys.Tab) skip = true; if (p.hp < 600) p.heal(400); if (dummy && dummy.alive && dummy.immortal) dummy.hp = Math.min(dummy.maxHp, dummy.hp + dummy.maxHp * 0.01); };
  function* wait(sec) { let t = 0; while (t < sec && !skip) { tick(); t += yield null; } }
  function* until(cond, each) { while (!skip && !cond()) { tick(); if (each) each(); yield null; } }
  const begin = (title, text, keys, goal = 1) => { stepN++; hud.clearSay(); ui.show(stepN, TOTAL, title, text, keys, goal); G.audio.sfx('ui', 1.1); if (dummy && dummy.alive) dummy.cool = Math.max(dummy.cool, 2.4); };
  function* cleared(line) { ui.complete(); G.audio.sfx('koto', 0.8); if (line) hud.say('イナバ', line, 2.4); yield* wait(1.15); }
  const say = (t, d = 3.4) => hud.say('イナバ', t, d);
  const ahead = (dist, side = 0) => [p.pos.x + Math.sin(p.yaw) * dist + Math.cos(p.yaw) * side, p.pos.z + Math.cos(p.yaw) * dist - Math.sin(p.yaw) * side];
  const inArena = (x, z) => { const dx = x - st.cx, dz = z - st.cz, d = Math.hypot(dx, dz), R = st.arena - 3; return d > R ? [st.cx + (dx / d) * R, st.cz + (dz / d) * R] : [x, z]; };
  // send a training partner away quietly (it dissolves, no kill effects)
  const retire = (e) => { if (!e || !e.alive) return; e.alive = false; e.hittable = false; e.targetable = false; e.dropToken(); if (e.model && e.model.setCharge) e.model.setCharge(0); e.set('dead'); };
  // freeze the world on the frame an attack is about to land, and wait for the right button
  function* freezeFor(btn, cueKey, cueText) {
    G.worldFreeze = true; G.playerFrozen = true;
    ui.now(cueKey, cueText); G.audio.sfx('warn', 0.7, 1.5);
    // swing the camera a little to the side so the blade about to land is in plain view, and dim the street
    const cam = G.cam, fade = G.post.u.uFade.value;
    const want = Math.atan2(p.pos.x - dummy.pos.x, p.pos.z - dummy.pos.z) + 0.7;
    yield* until(() => inp.b[btn].pressed, () => {
      let d = ((want - cam.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      cam.yaw += d * 0.1; cam.pitch += (0.24 - cam.pitch) * 0.1; cam.zoomK += (0.82 - cam.zoomK) * 0.1; cam.idle = 0;
      fade.set(0.03, 0.0, 0.1, Math.min(0.4, fade.w + 0.04));
    });
    fade.w = 0; cam.zoomK = 1;
    if (btn === 'guard' && !skip) p.face(p.dirTo(dummy.pos), true);   // make sure the blade is between them
    G.worldFreeze = false; G.playerFrozen = false; ui.now(null);
  }

  say('カグヤ様、地上での実戦は初めてですよね。出撃の前に、戦い方をひととおり確認しましょう！', 3.6);
  yield* wait(1.0);

  // ---- 1. move + camera
  if (!skip) {
    begin('移動と視点', ui.device() === 'kb' ? '光の柱まで走る。\n視点はマウス（画面をクリックで操作開始・ESCで解除）' : '光の柱まで走る。視点は自由に回せます', ['move', 'look'], 2);
    const marks = [inArena(...ahead(6.5, 3.5)), null];
    for (let i = 0; i < 2 && !skip; i++) {
      if (i === 1) marks[1] = inArena(...ahead(5.5, -6));
      const [mx, mz] = marks[i];
      flow.tutGoal = { x: mx, z: mz };
      let rt = 0;
      yield* until(() => Math.hypot(p.pos.x - mx, p.pos.z - mz) < 1.5, () => {
        _a.set(mx, st.groundY + 0.05, mz); _b.set(mx, st.groundY + 7, mz);
        G.vfx.beam(_a, _b, 0.5, [1.6, 1.3, 0.5], 0.55);
        rt -= G.dt || 0.016; if (rt <= 0) { rt = 0.75; G.vfx.ring(_a, 0.3, 1.6, [2.0, 1.6, 0.6], 0.7); }
      });
      if (skip) break;
      _a.set(mx, st.groundY + 0.05, mz); G.vfx.ring(_a, 0.4, 3.2, [2.2, 1.8, 1.0], 0.45); G.audio.sfx('heal', 0.6);
      ui.progress(i + 1);
    }
    flow.tutGoal = null;
    if (!skip) yield* cleared('いい足運びです！');
  }

  // ---- the sparring partner
  if (!skip) {
    const [dx, dz] = inArena(...ahead(4.2));
    dummy = spawnEnemy(G, 'trooper', dx, dz);
    dummy.tut = { mode: 'idle', wind: 0.8, cool: 1.5 }; dummy.immortal = true; dummy.maxHp = dummy.hp = 900;
    say('訓練用の機兵を出します。遠慮はいりません！', 2.6);
    yield* until(() => dummy.state !== 'spawn');
  }

  // ---- 2. combo
  if (!skip) {
    begin('斬撃・五連', '斬撃をテンポよく押し続けて、五連撃を最後まで決める', ['attack'], 5);
    let best = 0;
    yield* until(() => p.state === 'attack' && p.combo === 4 && p.hitIdx > 0, () => {
      const cur = p.state === 'attack' ? p.combo + 1 : 0;
      if (cur !== best) { best = cur; ui.progress(cur); }
    });
    if (!skip) yield* cleared('お見事！ 五撃目は敵を吹き飛ばします。');
  }

  // ---- 3. charged slash
  if (!skip) {
    begin('溜め斬り「月牙」', '斬撃を押したまま溜め、刃が強く光ったら離す。\n三日月の斬撃が飛ぶ', ['hold'], 1);
    let warned = 0;
    yield* until(() => p.state === 'heavy' && p.heavyFull, () => {
      if (p.state === 'heavy' && !p.heavyFull && p.t < 0.05 && G.rawTime - warned > 2.5) { warned = G.rawTime; ui.text('少し早いです。\n刃が強く光るまで押し続けて、それから離す'); }
    });
    if (!skip) yield* cleared('遠くの敵にも届きます！');
  }

  // ---- 4. dodge
  if (!skip) {
    begin('回避', '回避で二度、身をかわす。\n移動しながら押すと、その方向へ跳ぶ', ['dodge'], 2);
    let n = 0, was = false;
    yield* until(() => n >= 2, () => { const d = p.state === 'dodge'; if (d && !was) { n++; ui.progress(n); } was = d; });
    if (!skip) yield* cleared();
  }

  // ---- 5. perfect dodge
  if (!skip) {
    begin('紙一重回避「月影」', '攻撃が当たる瞬間に回避する。\nまずは合図に合わせて', ['dodge'], 2);
    say('ここからは機兵が斬りかかってきます。当たる寸前で止めますから、合図で回避を！', 3.6);
    dummy.tut.mode = 'attack'; dummy.cool = 1.0;
    let got = 0;
    // assisted
    while (!skip && got < 1) {
      const before = p.stats.perfect;
      yield* until(() => p.stats.perfect > before || (dummy.state === 'strike' && !dummy.hitDone && dummy.hitDist() < 2.6 && p.state !== 'dodge'));
      if (skip) break;
      if (p.stats.perfect > before) { got = 1; break; }   // she did it on her own before the cue
      yield* freezeFor('dodge', 'dodge', '今だ！ 回避');
      yield* until(() => p.stats.perfect > before || dummy.state !== 'strike');
      if (p.stats.perfect > before) got = 1;
    }
    if (!skip) {
      ui.progress(1);
      say('それが「月影」です！ 時が遅くなっている間は、斬り放題ですよ。', 3.2);
      yield* wait(2.6);
      ui.text('今度は合図なし。\n敵の武器が光りきって、振り下ろす瞬間に回避');
      let tries = 0, base = p.stats.perfect, inStrike = false;
      yield* until(() => p.stats.perfect > base || tries >= 4, () => {
        const s = dummy.state === 'strike';
        if (inStrike && !s) tries++;
        inStrike = s;
      });
      if (!skip) yield* cleared(p.stats.perfect > base ? '完璧です！ もう教えることがありません！' : '大丈夫、実戦で身体が覚えます。早めに避けるだけでも十分ですよ。');
    }
  }

  // ---- 6. guard
  if (!skip) {
    begin('受け流し', '押し続けて、敵の攻撃を刃で受け止める', ['guard'], 1);
    dummy.tut.mode = 'attack';
    const base = p.stats.block + p.stats.parry;
    yield* until(() => p.stats.block + p.stats.parry > base);
    if (!skip) yield* cleared('受けている間は、ほとんど傷を負いません。');
  }

  // ---- 7. parry
  if (!skip) {
    begin('弾き', '敵の刃が白く光ったら、受け流しを押す。\n弾き返して、敵の体勢を崩せる。まずは合図に合わせて', ['guard'], 2);
    let got = 0;
    while (!skip && got < 1) {
      const blk = p.stats.block, before = p.stats.parry;
      dummy.cueFired = false;
      yield* until(() => p.stats.parry > before || (dummy.cueFired && (dummy.state === 'wind' || dummy.state === 'strike') && !dummy.hitDone && !inp.b.guard.down && dummy.hitDist() < 3.4), () => { if (p.stats.block > blk) ui.text('押しっぱなしでは弾けません。\n一度離して、刃が光ったら押す'); });
      if (skip) break;
      if (p.stats.parry > before) { got = 1; break; }
      yield* freezeFor('guard', 'guard', '今だ！ 受け流し');
      yield* until(() => p.stats.parry > before || (dummy.state !== 'strike' && dummy.state !== 'wind'));
      if (p.stats.parry > before) got = 1;
    }
    if (!skip) {
      ui.progress(1);
      say('弾かれた敵は隙だらけ。そのまま斬り込めます！', 3.0);
      yield* wait(2.4);
      ui.text('今度は合図なし。\n押しっぱなしではなく、刃が光ったら押す');
      let tries = 0, base = p.stats.parry, inStrike = false;
      yield* until(() => p.stats.parry > base || tries >= 4, () => {
        const s = dummy.state === 'strike';
        if (inStrike && !s) tries++;
        inStrike = s;
      });
      if (!skip) yield* cleared(p.stats.parry > base ? 'お見事です！' : '難しければ、押し続けて受けるだけでも大丈夫です。');
    }
  }

  // ---- 8. sending bullets back
  if (!skip) {
    retire(dummy);
    const [gx, gz] = inArena(...ahead(9.5));
    dummy = spawnEnemy(G, 'gunner', gx, gz);
    dummy.tut = { mode: 'attack', cool: 1.7 }; dummy.immortal = true; dummy.maxHp = dummy.hp = 900;
    begin('弾丸返し', '弾が届く瞬間に受け流しを押すと、撃った相手へ跳ね返る。\nまずは合図に合わせて', ['guard'], 2);
    dummy.cool = 2.2;
    say('銃兵の弾は、受け流しを押しっぱなしだと「受ける」だけ。届く瞬間に押すと、撃ち返せます！', 3.8);
    // an enemy bolt about a tenth of a second from her
    const incoming = () => {
      for (const b of G.projectiles) {
        if (b.dead || b.owner !== 'enemy') continue;
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z;
        if (Math.hypot(dx, dz) < 2.7 && dx * b.vel.x + dz * b.vel.z > 0) return b;
      }
      return null;
    };
    let got = 0;
    while (!skip && got < 1) {
      const blk = p.stats.block, before = p.stats.parry;
      yield* until(() => p.stats.parry > before || (!!incoming() && !inp.b.guard.down), () => { if (p.stats.block > blk) ui.text('押しっぱなしでは返せません。\n一度離して、合図が出たら押す'); });
      if (skip) break;
      if (p.stats.parry > before) { got = 1; break; }
      yield* freezeFor('guard', 'guard', '今だ！ 受け流し');
      const t1 = G.rawTime;
      yield* until(() => p.stats.parry > before || G.rawTime - t1 > 0.6);
      if (p.stats.parry > before) got = 1;
    }
    if (!skip) {
      ui.progress(1);
      say('お見事！ 三連射の残りも、構えたまま弾き返せます。', 3.0);
      yield* wait(2.4);
      ui.text('今度は合図なし。銃口が光ったら、すぐ押す。\n早く構えすぎると、受けるだけになる');
      let tries = 0, base = p.stats.parry, firing = false;
      yield* until(() => p.stats.parry > base || tries >= 3, () => {
        const f = dummy.state === 'fire';
        if (firing && !f) tries++;
        firing = f;
      });
      if (!skip && p.stats.parry <= base) yield* wait(0.7);   // let the last burst land or be turned
      if (!skip) yield* cleared(p.stats.parry > base ? '完璧です！ 銃兵はもう怖くありませんね。' : '「撃たれた瞬間に押す」と覚えておけば大丈夫。弾は斬撃で斬り払うこともできますよ。');
    }
  }

  // ---- 9. dash skill
  if (!skip) {
    dummy.tut.mode = 'idle';
    begin('朧一閃', '敵陣を駆け抜ける突進斬り。\n使ったあとは少しの間、再使用できない', ['skill'], 1);
    p.skillCD = 0;
    yield* until(() => p.state === 'skill');
    if (!skip) yield* cleared('囲まれたときの切り札です！');
  }

  // ---- 10. ultimate
  if (!skip) {
    begin('奥義', '斬って、避けて、弾くと月光ゲージが溜まる。\n満ちたら解き放つ', ['ult'], 1);
    p.ult = p.ultMax; p.syncHud();
    dummy.immortal = false; dummy.hp = Math.min(dummy.hp, 300);
    say('月光ゲージを満たしておきました。さあ、とっておきを！', 3.0);
    yield* until(() => p.state === 'ult' || flow.ultActive, () => { if (!dummy.alive && p.state !== 'ult' && !flow.ultActive) { p.ult = p.ultMax; const [x, z] = inArena(...ahead(4.2)); dummy = spawnEnemy(G, 'trooper', x, z); dummy.tut = { mode: 'idle', wind: 0.8, cool: 1.5 }; } });
    if (!skip) { ui.complete(); yield* until(() => !flow.ultActive && p.state !== 'ult'); }
  }

  // ---- wrap up
  G.worldFreeze = false; G.playerFrozen = false; p.winMul = 1;
  ui.hide(); hud.clearSay();
  for (const e of G.enemies) if (e.tut && e.alive) { e.immortal = false; e.takeHit({ dmg: 1e6, from: p.pos, poise: 0 }); }
  flow.tutActive = false;
  G.markTut();
  if (!skip) {
    hud.card('訓練完了', 'TRAINING COMPLETE');
    G.audio.sfx('rank');
    hud.say('イナバ', o.solo ? '以上です！ いつでも復習に来てくださいね。' : '準備は万全ですね。——来ます、本物の機兵です！', 2.8);
    yield 2.2;
  } else yield 0.3;
  p.heal(p.maxHp); p.ult = o.solo ? 0 : Math.min(p.ult, 30); p.skillCD = 0; p.syncHud();
  hud.breakCombo();
}
