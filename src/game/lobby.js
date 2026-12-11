// The lobby: where she waits between sorties. She has the screen; this file is what she says and does there, what a touch on her
// does, and what the edges of the screen show (the numbers themselves live in meta.js).
import { $, showPanel, shown } from './hud.js';
import { FACE } from '../char/face_tex.js';
import { GIFT, FEATS } from './meta.js';
import { LobbyMotion, pickLobbyZone, insideHeadStroke } from './lobby_motion.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const STORY_ACTS = [null, '渋谷', '秋葉原', '浅草', '東京タワー', '天ノ柱'];

// ---------------------------------------------------------------- what she says
// [text, face, seconds]. Her voice: a princess who fell to earth — cool, proud, softer than she lets on; likes the rain and
// stall ramen, has a sister whose scolding she cannot stand. イナバ is the drone at her shoulder, earnest and formal.
const L = {
  hello: {
    morning: [['おはよう。……地上の朝は、明るすぎるわね。', FACE.soft], ['朝から来るなんて、感心ね。——支度はできているわ。', FACE.smile]],
    day: [['昼間から熱心ね。——いいわ、付き合ってあげる。', FACE.soft], ['来たのね。ちょうど、刀の手入れが済んだところよ。', FACE.smile]],
    evening: [['日が落ちるわ。月が出る前に、支度を済ませましょう。', FACE.soft], ['夕方の雨は、少し冷えるわね。……平気よ。', FACE.neutral]],
    night: [['いい夜ね。雨の匂いがする。……斬りに行くには、ちょうどいいわ。', FACE.soft], ['今夜も月が出ているわ。——あれを、斬りに行くのよ。', FACE.neutral]],
    late: [['こんな時間まで起きているの？ ……人のことは、言えないけれど。', FACE.soft], ['夜更かしね。——眠れないなら、少し付き合ってあげる。', FACE.smile]],
  },
  first: [['待っていたわ。——べつに、心配していたわけではないけれど。', FACE.soft]],
  defeat: [['……さっきのは、足が滑っただけ。次は斬るわ。', FACE.neutral], ['負けは負け。——でも、同じ手は二度と食わない。', FACE.battle], ['少し、熱くなりすぎたわね。……もう一度よ。', FACE.soft]],
  clear: [['関所が一つ、開いたわね。この調子で行きましょう。', FACE.smile], ['……ふう。悪くない太刀筋だったでしょう？', FACE.smile]],
  allClear: [['姉さまの仮面を割った、あの感触。……忘れられないわ。', FACE.soft]],
  record: [['第 {n} 波。……自分でも、少し驚いているわ。', FACE.smile], ['新記録ね。——まだ、斬れるわよ。', FACE.smile]],
  endless: [['終わりのない夜も、悪くないわ。斬った数だけ、強くなれるもの。', FACE.soft]],
  idle: [
    ['……雨、やまないわね。嫌いじゃないけれど。', FACE.soft],
    ['月には雨が降らないの。だから、この音が珍しくて。', FACE.soft],
    ['屋台のラーメン、また食べに行きたいわ。イナバは見ているだけだけれど。', FACE.smile],
    ['姉さまは、いつも正しい。……だから厄介なのよ。', FACE.neutral],
    ['〈朧月〉の手入れは済んでいるわ。いつでも出られる。', FACE.neutral],
    ['この街のネオン、嫌いじゃないわ。月より、ずっと近いもの。', FACE.soft],
    ['じっと見ていても、何も出ないわよ。……出撃する？', FACE.cat],
    ['封鎖が解けたら、この交差点も人で埋まるのかしら。……見てみたいわ。', FACE.soft],
  ],
  weapon: [['〈朧月〉があれば十分よ。あとは、太刀筋を磨くだけ。', FACE.soft], ['一対一なら、言い訳はできない。——それでいいわ。', FACE.smile]],
  act: {
    2: [['電脳街の看板、まだ目がちかちかするわ。', FACE.neutral]],
    3: [['浅草の雨音、少し懐かしかったわ。', FACE.soft]],
    4: [['紅ノ塔の上は、風が強かったわね。髪が大変だったわ。', FACE.soft]],
    5: [['〈天ノ柱〉は、すぐそこよ。——姉さまが待っている。', FACE.neutral]],
  },
  duel: [['間合いを見て。一太刀ごとに、相手の癖が見えるわ。', FACE.neutral], ['姉さまとの立ち合い、もう一度できるかしら。', FACE.soft], ['勝ちを急がず、相手の呼吸を読む。それだけよ。', FACE.soft]],
  // the closer she lets you, the more she lets slip: [bond level needed, line]
  close: [
    [3, ['……あなたが来ると、雨の音が少しやわらぐの。気のせいでしょうけれど。', FACE.soft]],
    [4, ['月にいた頃は、こんなふうに誰かを待つことなんて、なかったわ。', FACE.soft]],
    [5, ['今度、屋台に付き合いなさい。——命令ではなくて、お願いよ。', FACE.smile]],
    [6, ['全部終わったら……この街を、ゆっくり歩いてみたいの。あなたと。', FACE.smileClosed]],
    [7, ['姉さまにも、いつか紹介するわ。……覚悟しておいて。小言が長いから。', FACE.smile]],
  ],
  tap: {
    head: [['……ふふ。少し、気が抜けてしまうわね。', FACE.smileClosed], ['髪が乱れるでしょう。……優しくしてね。', FACE.smile], ['……ありがとう。少し落ち着いたわ。', FACE.smileClosed], ['イナバが見ているわよ。', FACE.smileClosed], ['……悪くないわね、こういうのも。', FACE.smileClosed]],
    face: [['ちょっと、近いわ。', FACE.surprised], ['……頬をつつくのは、不敬よ。', FACE.neutral], ['顔に何か付いている？ ——付いていないなら、手を引きなさい。', FACE.cat]],
    chest: [['わっ……急に触れたら、驚くでしょう。', FACE.surprised], ['……近いわ。少し、落ち着いて。', FACE.surprised], ['もう……目を見て、話して。', FACE.soft]],
    cloth: [['……どうしたの？ 出かける準備なら、できているわ。', FACE.soft], ['服に何か付いていた？ ……ありがとう。', FACE.soft]],
    ears: [['耳は飾りよ。……引っ張らないで。', FACE.surprised], ['それ、イナバとお揃いなの。似合うでしょう？', FACE.smile]],
    arm: [['なに？ 用があるなら、口で言いなさい。', FACE.neutral], ['肩が凝っているように見える？ ……少しだけね。', FACE.soft]],
    hand: [['手は、刀を握るためにあるの。……今は、空いているけれど。', FACE.soft], ['握手？ 地上の挨拶ね。——いいわ。', FACE.smile]],
    sword: [['〈朧月〉が気になる？ ——刃には、触れないで。', FACE.neutral], ['光刃は、月の光を束ねたものよ。熱くはないわ。……斬れるけれど。', FACE.cat]],
    much: [['しつこいわよ。……斬られたいの？', FACE.battle], ['もう。——そんなに構ってほしいなら、出撃に付き合いなさい。', FACE.cat]],
  },
  bondUp: [['……少しは、あなたのことが分かってきた気がするわ。', FACE.smile], ['不思議ね。前より、話しやすいもの。', FACE.smileClosed]],
};
const INABA = {
  gift: (n) => `カグヤ様、本日の補給が届きました！ 月片 ◆ +${n} です。`,
  feat: (n) => `勲の褒美、月片 ◆ +${n} をお預かりしています！`,
};

export class Lobby {
  constructor(G) {
    this.G = G; this.on = false; this.t = 0; this.sayT = 0; this.idleT = 9; this.ctx = null;
    this.yaw = 0; this.yawT = 0; this.yawHold = 0; this.taps = 0; this.tapT = 0; this.typeN = 0; this.text = ''; this.queue = [];
    this.drag = null; this.motion = new LobbyMotion(G); this.reactAt = -Infinity;
    // How near the camera stands: 0 the close portrait, 1 drawn back and low — her from above the knee, and the street up to
    // its roofs over her. The wheel (or two fingers) sets it; flow.js's lobby camera reads `zoom`. It is kept between visits.
    this.zoom = this.zoomT = 0; this.pts = new Map(); this.pinch = 0; this.zoomShown = -1;      // (she is met close, as she always was; where the wheel leaves the camera is kept)
    try { const v = localStorage.getItem('gessyoku.lobbyZoom'), z = +v; if (v !== null && v !== '' && z >= 0 && z <= 1) this.zoom = this.zoomT = z; } catch (e) { /* it starts close */ }
    const keepZoom = () => { try { localStorage.setItem('gessyoku.lobbyZoom', this.zoomT.toFixed(2)); } catch (e) { /* not kept */ } };
    const spread = () => { const [a, b] = [...this.pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    window.addEventListener('wheel', (e) => {
      if (!this.active() || e.ctrlKey) return;
      e.preventDefault(); this.zoomT = Math.max(0, Math.min(1, this.zoomT + Math.max(-100, Math.min(100, e.deltaY * (e.deltaMode === 1 ? 33 : 1))) * 0.0025)); keepZoom();
    }, { passive: false });
    const el = document.getElementById('stage');
    el.addEventListener('pointerdown', (e) => {
      if (!this.active() || e.button > 0 || this.drag) return;
      const hit = this.pickAt(e.clientX, e.clientY);
      this.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), id: e.pointerId, moved: 0, stroked: false, pet: hit?.where === 'head', hit };
      el.setPointerCapture?.(e.pointerId);
    });
    // two fingers: apart brings the camera in, together draws it back (and neither turns nor touches her)
    el.addEventListener('pointerdown', (e) => { if (!this.active()) return; this.pts.set(e.pointerId, [e.clientX, e.clientY]); if (this.pts.size === 2) { this.drag = null; this.pinch = Math.max(1, spread()); this.pinchZ = this.zoomT; } });
    window.addEventListener('pointermove', (e) => {
      if (!this.pts.has(e.pointerId)) return; this.pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pts.size === 2 && this.pinch) this.zoomT = Math.max(0, Math.min(1, this.pinchZ - (spread() / this.pinch - 1) * 0.9));
    });
    const lift = (e) => { if (!this.pts.delete(e.pointerId)) return; if (this.pts.size < 2 && this.pinch) { this.pinch = 0; keepZoom(); } };
    window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
    window.addEventListener('pointermove', (e) => {
      const d = this.drag; if (!d || e.pointerId !== d.id || this.pinch) return;
      if (!this.active()) { this.drag = null; return; }
      const dx = e.clientX - d.lx, dy = e.clientY - d.ly;
      d.moved += Math.hypot(dx, dy); d.lx = e.clientX; d.ly = e.clientY;
      if (d.pet) {
        if (insideHeadStroke(G.player.h, G.camera, el.getBoundingClientRect(), e.clientX, e.clientY)) {
          if (d.moved > 12 && performance.now() - d.t > 100) {
            if (!d.stroked) { this.respond('head', true); d.stroked = true; }
            this.motion.stroke(dx);
          }
        }
        return;
      }
      // Drag away from the crown to inspect the silhouette. A tap does not turn
      // her, and a stroke never accidentally becomes a camera rotation.
      if (d.moved > 7) { this.yawT = Math.max(-Math.PI, Math.min(Math.PI, this.yawT + dx * .006)); this.yawHold = 5; }
    });
    const up = (e) => {
      const d = this.drag; if (!d || e.pointerId !== d.id) return; this.drag = null;
      if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
      if (!this.active() || d.stroked || d.moved > 8 || performance.now() - d.t > 550) return;
      if ($('title').classList.contains('bare')) { this.bare(false); return; }
      this.tap(e.clientX, e.clientY);
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', () => { this.drag = null; });
  }
  // she is on show: the lobby is up and nothing lies over it
  active() { const G = this.G; return this.on && !G.studio?.on && !G.duels?.visible && !G.skirmish?.visible && G.state === 'title' && shown('title') && !['p-shop', 'p-opt', 'p-how', 'p-gift', 'p-feats', 'p-custom', 'p-story'].some(shown); }
  enter(quiet) {
    const G = this.G, t = $('title');
    this.on = true; this.t = 0; this.yaw = this.yawT = 0; this.taps = 0; this.idleT = 14 + Math.random() * 8; this.queue.length = 0;
    this.motion.reset(); this.drag = null; this.reactAt = -Infinity;
    this.hush();
    t.classList.remove('bare'); t.classList.remove('enter'); void t.offsetWidth; t.classList.add('enter');
    this.draw();
    if (quiet) { this.ctx = null; return; }
    // Let the character and lobby arrive first. Supply is discoverable from its live menu badge.
    this.greet();
  }
  leave() { this.on = false; this.suspendMotion(); this.hush(); this.queue.length = 0; $('title').classList.remove('bare'); showPanel('p-gift', false); }
  suspendMotion() { this.drag = null; this.motion.suspend(); }
  pose(dt) { this.motion.pose(dt); }
  greet() {
    const G = this.G, M = G.meta, c = this.ctx || G.lobbyCtx; G.lobbyCtx = null; this.ctx = null;
    let l;
    if (c && c.kind === 'record') { l = pick(L.record).slice(); l[0] = l[0].replace('{n}', c.n); }
    else if (c && c.kind === 'defeat') l = pick(L.defeat);
    else if (c && c.kind === 'allClear') l = pick(L.allClear);
    else if (c && c.kind === 'clear') l = pick(L.clear);
    else if (c && c.kind === 'endless') l = pick(L.endless);
    else if (c && c.kind === 'first') l = pick(L.first);
    else { const h = new Date().getHours(); l = pick(L.hello[h < 5 ? (h < 1 ? 'night' : 'late') : h < 10 ? 'morning' : h < 17 ? 'day' : h < 21 ? 'evening' : 'night']); }
    this.say(l, 0.9);
  }
  // ---------------------------------------------------------------- the daily supply
  gift() {
    const G = this.G, g = G.meta.d.gift, box = $('gift-list'), due = G.meta.giftDue(); box.textContent = '';
    // n points to the next reward; after day seven it wraps to zero.
    const claimed = due ? g.n : (g.n === 0 ? GIFT.length : g.n);
    GIFT.forEach((n, i) => {
      const isClaimed = i < claimed, isToday = due && i === g.n;
      const c = document.createElement('div'); c.className = 'gbox' + (isClaimed ? ' got' : isToday ? ' now' : '');
      c.innerHTML = '<small></small><b></b><em></em>'; c.querySelector('small').textContent = `${i + 1} 日目`; c.querySelector('b').textContent = '◆ ' + n; c.querySelector('em').textContent = isClaimed ? '受取済' : isToday ? '本日' : !due && i === g.n ? '次回' : '';
      box.appendChild(c);
    });
    $('gift-note').textContent = due ? 'イナバが今日の月片を届けに来ました。七日でひと回り。来なかった日があっても、続きから受け取れます。' : '本日の補給は受け取り済みです。次の日も、イナバが月片を用意して待っています。';
    $('gift-take-t').textContent = due ? '受け取る' : '閉じる';
    $('gift-take-s').textContent = due ? 'RECEIVE' : 'CLOSE';
    $('gift-later').classList.toggle('hidden', !due);
    showPanel('p-gift', true); G.audio.sfx('boonOpen', 0.7);
  }

  giftTake() {
    const G = this.G, n = G.meta.giftTake();
    showPanel('p-gift', false);
    if (n > 0) { G.audio.sfx('shard', 0.9, 1.2); G.audio.sfx('buy', 0.7); this.say([INABA.gift(n), null, 3.8, 'イナバ'], 0.2); this.ctx = { kind: 'first' }; this.greetAfter = true; }
    this.draw();
  }
  // ---------------------------------------------------------------- speech
  // l: [text, face, seconds?, who?]. Lines wait their turn; `delay` holds the first one back a moment.
  say(l, delay = 0) { this.queue.push({ l, delay }); }
  hush() { $('title')?.classList.remove('speaking'); this.sayT = 0; this.text = ''; const s = $('lb-say'); if (s) s.classList.remove('on'); }
  speak(l) {
    const G = this.G, p = G.player, text = l[0], who = l[3] || 'カグヤ';
    // the line is typed out letter by letter, so it is put into the page's language here (a half-typed line has no wording)
    const shown = G.t ? G.t(text) : text, per = shown !== text && /^(en|ko)$/.test(G.getLang()) ? 0.05 : 0.11;
    const dur = l[2] || Math.max(2.6, 1.3 + shown.length * per);
    this.text = shown; this.typeN = 0; this.sayT = dur;
    $('lb-who').textContent = who; $('lb-txt').textContent = '';
    const s = $('lb-say'); s.classList.toggle('inaba', who !== 'カグヤ'); s.classList.add('on'); $('title').classList.add('speaking');
    if (who === 'カグヤ') { p.h.talk = Math.min(dur - 0.4, 0.6 + text.length * 0.07); if (l[1] !== null && l[1] !== undefined) { p.h.setExpression(l[1]); p.idleFaceT = dur + 1.5; } }
    else if (G.companion) G.companion.talk = Math.min(dur, 2.4);
    G.audio.sfx('ui', 0.35, who === 'カグヤ' ? 1.25 : 1.7);
  }
  // ---------------------------------------------------------------- a touch on her
  pickAt(x, y) {
    return pickLobbyZone(this.G.player.h, this.G.camera, document.getElementById('stage').getBoundingClientRect(), x, y);
  }
  tap(x, y) {
    if (!this.active()) return;
    const hit = this.pickAt(x, y);
    if (hit) this.respond(hit.where);
  }
  respond(where, stroking = false) {
    const G = this.G, p = G.player, h = p.h, now = performance.now();
    // A gesture gives one response. Tap spam cannot stack spring energy, blush
    // timers or bond rewards; a sustained stroke stays fluid without new lines.
    if (now - this.reactAt < 650 || !L.tap[where]) return;
    this.reactAt = now;
    if (now - this.tapT > 9000) this.taps = 0;
    this.tapT = now; if (!stroking) this.taps++;
    this.queue.length = 0;
    if (this.taps >= 6) { this.taps = 2; this.speak(pick(L.tap.much)); h.blush = 0; return; }
    this.speak(pick(L.tap[where])); this.idleT = 16 + Math.random() * 8;
    this.motion.react(where);
    if (['head', 'chest', 'face'].includes(where)) {
      p.fidgetT = Math.max(p.fidgetT || 0, 5);
      if (p.anim.cur && !p.anim.cur.loop) p.anim.play('stand', { blend: .28, force: true });
    }
    if (where === 'head') {
      G.audio.sfx('heal', .3, 1.3);
      const up = G.meta.pat();
      if (up > 0) { this.say(pick(L.bondUp), 0.3); G.audio.sfx('rankUp', 0.6); }
      if (up) this.draw();
    } else if (where === 'ears' && h.headRibbon) { const a = h._ah; if (a) for (const e of a.list) { e.vx = Math.min(2, e.vx + 1.2); e.vz += (Math.random() - .5) * 1.5; } }
  }
  bare(on) { $('title').classList.toggle('bare', on); if (on) this.hush(); this.G.audio.sfx('ui', 0.6); }
  // ---------------------------------------------------------------- the edges of the screen
  draw() {
    const G = this.G, M = G.meta, d = M.d;
    const count = G.duels?.roster?.length || 5, complete = G.duels?.completedCount?.() || 0;
    const act = G.resumeAct || 1;
    $('m-start-t').textContent = G.resumeAct ? '続きから' : '物語へ';
    $('m-start').setAttribute('aria-label', `物語モード：第${act}幕「${STORY_ACTS[act]}」${G.resumeAct ? 'の続きから' : 'をはじめる'}`);
    $('lb-weapon').textContent = '月光刀 / FIXED';
    $('lb-mission-act').textContent = `ACT ${String(act).padStart(2, '0')} / ${STORY_ACTS[act]}`;
    $('lb-mission-name').textContent = '物語モード';
    $('m-start-s').textContent = `第${act}幕「${STORY_ACTS[act]}」${G.resumeAct ? 'の続きから' : 'から'}`;
    if (G.fitModes) G.fitModes();
    $('lb-sh').textContent = d.shards.toLocaleString('en-US');
    const supplyDue = M.giftDue();
    $('lb-dot-gift').classList.toggle('hidden', !supplyDue);
    $('m-gift').classList.toggle('supply-ready', supplyDue);
    $('m-gift-s').textContent = supplyDue ? `◆ ${GIFT[d.gift.n % GIFT.length]}` : '受取済';
    $('m-gift').setAttribute('aria-label', supplyDue ? `本日の補給：月片 ${GIFT[d.gift.n % GIFT.length]} を受け取れます` : '本日の補給：受け取り済み');
    $('m-shop').setAttribute('aria-label', `決闘の戦績：${count}人中${complete}人に勝利`);
    $('m-shop').title = `${complete} / ${count} 人に勝利`;
    $('lb-dot-shop').classList.add('hidden');
    $('m-endless-s').textContent = '倒れるまで戦う';
    $('m-duels').setAttribute('aria-label', `一対一決闘：${count}人の騎士`);
    $('lb-dot-feats').classList.toggle('hidden', !M.newPay);
    const done = FEATS.filter((f) => d.feats[f.k]).length;
    $('lb-rank').textContent = d.st.clear > 0 ? `月を斬った者　勲 ${done}` : `月読流 継承者　勲 ${done}`;
    const [bl, bk] = M.bond(); $('lb-bond-n').textContent = '絆 ' + bl; $('lb-bond-b').style.width = Math.round(bk * 100) + '%';
    const f = M.nextFeat(), nw = $('m-news');
    nw.classList.toggle('none', !f);
    if (f) { $('lb-news-t').textContent = f.name; $('lb-news-desc').textContent = f.desc; $('lb-news-n').textContent = f.n ? `${f.cur} / ${f.n}` : `◆ ${f.pay}`; $('lb-news-b').style.width = (f.n ? Math.round(f.cur / f.n * 100) : 0) + '%'; }
  }
  // ---------------------------------------------------------------- once a frame
  update(dt) {
    const G = this.G, p = G.player;
    if (!this.on || G.state !== 'title') return;
    this.t += dt;
    // her turn follows the drag, and comes back to the front when left alone
    if (this.yawHold > 0 && !this.drag) this.yawHold -= dt;
    if (this.yawHold <= 0) this.yawT += (0 - this.yawT) * Math.min(1, dt * 1.6);
    this.yaw += (this.yawT - this.yaw) * Math.min(1, dt * 9);
    this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 6); if (Math.abs(this.zoomT - this.zoom) < 0.0015) this.zoom = this.zoomT;
    if (Math.abs(this.zoom - this.zoomShown) > 0.004 || (this.zoom === this.zoomT && this.zoomShown !== this.zoom)) { this.zoomShown = this.zoom; $('title').style.setProperty('--lz', this.zoom.toFixed(3)); }
    // speech: one line at a time, typed out
    if (this.sayT > 0) {
      this.sayT -= dt;
      if (this.typeN < this.text.length) { this.typeN = Math.min(this.text.length, this.typeN + dt * (this.text.length > 40 ? 60 : 34)); $('lb-txt').textContent = this.text.slice(0, Math.ceil(this.typeN)); }
      if (this.sayT <= 0) { this.hush(); if (this.greetAfter) { this.greetAfter = false; this.greet(); } }
    } else if (this.queue.length && this.active()) {
      const q = this.queue[0]; q.delay -= dt;
      if (q.delay <= 0) { this.queue.shift(); this.speak(q.l); }
    } else if (this.active() && !$('title').classList.contains('bare')) {
      // left to herself she says something now and then
      this.idleT -= dt;
      if (this.idleT <= 0) { this.idleT = 20 + Math.random() * 14; this.speak(this.chatter()); }
    }
  }
  chatter() {
    const G = this.G, M = G.meta, d = M.d, bl = M.bond()[0], r = Math.random();
    const act = Math.max(+(G.resumeAct || 0), d.st.clear > 0 ? 5 : 0);
    if (r < .16) return pick(L.duel);
    if (r < 0.3) return pick(L.weapon);
    if (r < 0.46 && d.st.clear > 0) return pick(L.allClear);
    if (r < 0.46 && L.act[act]) return pick(L.act[act]);
    const close = L.close.filter((c) => c[0] <= bl);
    if (r < 0.66 && close.length) return pick(close)[1];
    return pick(L.idle);
  }
}
