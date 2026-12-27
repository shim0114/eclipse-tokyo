// The lobby handles the inspection camera, post-mission lines and daily supplies.
import { $, showPanel, shown } from './hud.js';
import { FACE } from '../char/face_tex.js';
import { GIFT, FEATS } from './meta.js';
import { LobbyMotion } from './lobby_motion.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const STORY_ACTS = [null, '渋谷', '秋葉原', '浅草', '東京タワー', '天ノ柱', '静かの海'];

// ---------------------------------------------------------------- what she says
const L = {
  defeat:[['ちょっと焦った。次は引きつけてからね。',FACE.neutral],['もう一本。次は取るわ。',FACE.battle]],
  clear:[['道は開いたわ。次、行くわよ。',FACE.smile]],
  allClear:[['封鎖解除。イナバ、やったわね。',FACE.smile]],
  record:[['第{n}波まで突破。新記録ね。',FACE.smile]],
  endless:[['もう一回？　じゃ、水をひと口だけ。',FACE.soft]],
};
const INABA = {
  gift: (n) => `月片を${n}個、受け取りました。`,
};

export class Lobby {
  constructor(G) {
    this.G = G; this.on = false; this.t = 0; this.sayT = 0;
    this.yaw = 0; this.yawT = 0; this.yawHold = 0; this.typeN = 0; this.text = ''; this.queue = [];
    this.drag = null; this.motion = new LobbyMotion(G);
    // How near the camera stands: 0 the close portrait, 1 drawn back and low — her from above the knee, and the street up to
    // its roofs over her. The wheel (or two fingers) sets it; flow.js's lobby camera reads `zoom`. It is kept between visits.
    this.zoom = this.zoomT = 0; this.pts = new Map(); this.pinch = 0; this.zoomShown = -1;      // (she is met close, as she always was; where the wheel leaves the camera is kept)
    try { const v = localStorage.getItem('eclipse.opengame.lobbyZoom'), z = +v; if (v !== null && v !== '' && z >= 0 && z <= 1) this.zoom = this.zoomT = z; } catch (e) { /* it starts close */ }
    const keepZoom = () => { try { localStorage.setItem('eclipse.opengame.lobbyZoom', this.zoomT.toFixed(2)); } catch (e) { /* not kept */ } };
    const spread = () => { const [a, b] = [...this.pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    window.addEventListener('wheel', (e) => {
      if (!this.active() || e.ctrlKey) return;
      e.preventDefault(); this.zoomT = Math.max(0, Math.min(1, this.zoomT + Math.max(-100, Math.min(100, e.deltaY * (e.deltaMode === 1 ? 33 : 1))) * 0.0025)); keepZoom();
    }, { passive: false });
    const el = document.getElementById('stage');
    // One pointer rotates the view. A second switches to pinch zoom.
    el.addEventListener('pointerdown', (e) => {
      if (!this.active() || e.button > 0) return;
      this.pts.set(e.pointerId, [e.clientX, e.clientY]);
      el.setPointerCapture?.(e.pointerId);
      if (this.pts.size === 1) this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 };
      else { this.drag = null; this.pinch = Math.max(1, spread()); this.pinchZ = this.zoomT; }
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.pts.has(e.pointerId)) return;
      if (!this.active()) { this.clearDrag(); return; }
      this.pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pts.size === 2 && this.pinch) {
        this.zoomT = Math.max(0, Math.min(1, this.pinchZ - (spread() / this.pinch - 1) * 0.9));
        return;
      }
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x;
      d.moved += Math.hypot(dx, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY;
      if (d.moved > 7) { this.yawT = Math.max(-Math.PI, Math.min(Math.PI, this.yawT + dx * .006)); this.yawHold = 5; }
    });
    const lift = (e) => {
      if (!this.pts.delete(e.pointerId)) return;
      if (this.pts.size < 2 && this.pinch) { this.pinch = 0; keepZoom(); }
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      this.drag = null;
      if (e.type === 'pointerup' && d.moved <= 7 && this.active() && $('title').classList.contains('bare')) this.bare(false);
    };
    window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
  }
  clearDrag() { this.drag = null; this.pinch = 0; this.pts.clear(); }
  // she is on show: the lobby is up and nothing lies over it
  active() { const G = this.G; return this.on && !G.studio?.on && !G.duels?.visible && !G.skirmish?.visible && G.state === 'title' && shown('title') && !['p-shop', 'p-opt', 'p-how', 'p-gift', 'p-feats', 'p-custom', 'p-story'].some(shown); }
  enter(quiet) {
    const G = this.G, t = $('title');
    this.on = true; this.t = 0; this.yaw = this.yawT = 0; this.queue.length = 0;
    this.motion.reset(); this.clearDrag();
    this.hush();
    t.classList.remove('bare'); t.classList.remove('enter'); void t.offsetWidth; t.classList.add('enter');
    this.draw();
    const result = G.lobbyCtx; G.lobbyCtx = null;
    if (!quiet && result) this.greet(result);
  }
  leave() { this.on = false; this.suspendMotion(); this.hush(); this.queue.length = 0; $('title').classList.remove('bare'); showPanel('p-gift', false); }
  suspendMotion() { this.clearDrag(); this.motion.suspend(); }
  pose(dt) { this.motion.pose(dt); }
  greet(c) {
    if (!['record', 'defeat', 'allClear', 'clear', 'endless'].includes(c.kind)) return;
    const line = pick(L[c.kind]).slice();
    if (c.kind === 'record') line[0] = line[0].replace('{n}', c.n);
    this.say(line, 0.9);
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
    $('gift-note').textContent = due ? '補給は7日分で一巡します。間が空いても続きから受け取れます。' : '本日の補給は受け取り済みです。';
    $('gift-take-t').textContent = due ? '受け取る' : '閉じる';
    $('gift-take-s').textContent = due ? 'RECEIVE' : 'CLOSE';
    $('gift-later').classList.toggle('hidden', !due);
    showPanel('p-gift', true); G.audio.sfx('boonOpen', 0.7);
  }

  giftTake() {
    const G = this.G, n = G.meta.giftTake();
    showPanel('p-gift', false);
    if (n > 0) { G.audio.sfx('shard', 0.9, 1.2); G.audio.sfx('buy', 0.7); this.say([INABA.gift(n), null, 3.8, 'イナバ'], 0.2); }
    this.draw();
  }
  // ---------------------------------------------------------------- speech
  // l: [text, face, seconds?, who?]. Lines wait their turn; `delay` holds the first one back a moment.
  say(l, delay = 0) { this.queue.push({ l, delay }); }
  hush() { $('title')?.classList.remove('speaking'); this.sayT = 0; this.text = ''; this.lineSource = ''; $('lb-txt').textContent = ''; const s = $('lb-say'); if (s) s.classList.remove('on'); }
  refreshSpeech() {
    if (!this.text || !this.lineSource) return;
    const progress = Math.min(1, this.typeN / this.text.length);
    this.text = this.G.t(this.lineSource);
    this.typeN = progress * this.text.length;
    $('lb-txt').textContent = this.text.slice(0, Math.ceil(this.typeN));
  }
  speak(l) {
    const G = this.G, p = G.player, text = l[0], who = l[3] || 'カグヤ';
    // the line is typed out letter by letter, so it is put into the page's language here (a half-typed line has no wording)
    const shown = G.t ? G.t(text) : text, per = shown !== text && /^(en|ko)$/.test(G.getLang()) ? 0.05 : 0.11;
    const dur = l[2] || Math.max(2.6, 1.3 + shown.length * per);
    this.lineSource = text; this.text = shown; this.typeN = 0; this.sayT = dur;
    $('lb-who').textContent = who; $('lb-txt').textContent = '';
    const s = $('lb-say'); s.classList.toggle('inaba', who !== 'カグヤ'); s.classList.add('on'); $('title').classList.add('speaking');
    if (who === 'カグヤ') { p.h.talk = Math.min(dur - 0.4, 0.6 + text.length * 0.07); if (l[1] !== null && l[1] !== undefined) { p.h.setExpression(l[1]); p.idleFaceT = dur + 1.5; } }
    else if (G.companion) G.companion.talk = Math.min(dur, 2.4);
    G.audio.sfx('ui', 0.35, who === 'カグヤ' ? 1.25 : 1.7);
  }
  bare(on) { $('title').classList.toggle('bare', on); if (on) this.hush(); this.G.audio.sfx('ui', 0.6); }
  // ---------------------------------------------------------------- the edges of the screen
  draw() {
    const G = this.G, M = G.meta, d = M.d;
    const count = G.duels?.roster?.length || 5, complete = G.duels?.completedCount?.() || 0;
    const act = G.resumeAct || 1;
    $('m-start-t').textContent = G.resumeAct ? '続きから' : 'はじめから';
    $('m-start').setAttribute('aria-label', `ストーリー：第${act}幕「${STORY_ACTS[act]}」${G.resumeAct ? 'の続きから' : 'をはじめる'}`);
    $('lb-weapon').textContent = '月光刀 / FIXED';
    $('lb-mission-act').textContent = `ACT ${String(act).padStart(2, '0')} / ${STORY_ACTS[act]}`;
    $('lb-mission-name').textContent = 'ストーリー';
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
    $('m-duels').setAttribute('aria-label', `一対一決闘：対戦相手${count}人`);
    $('lb-dot-feats').classList.toggle('hidden', !M.newPay);
    const done = FEATS.filter((f) => d.feats[f.k]).length;
    $('lb-rank').textContent = G.prog?.clear >= 6 ? `全幕クリア　勲 ${done}` : `勲 ${done}`;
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
      if (this.sayT <= 0) this.hush();
    } else if (this.queue.length && this.active()) {
      const q = this.queue[0]; q.delay -= dt;
      if (q.delay <= 0) { this.queue.shift(); this.speak(q.l); }
    }
  }
}
