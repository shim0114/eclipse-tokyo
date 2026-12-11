// Standalone duel archive. Flow keeps ownership of story scenes; this controller
// owns its temporary arena, live selection preview, match and real local records.
import { RivalBoss } from './boss_rival.js';
import { DUELISTS, duelistById, duelTime } from './duel_roster.js';
import { buildDuelArena } from '../world/duel_arena.js';
import { FACE } from '../char/face_tex.js';
import { hasEstablish, establishShot, establishSide } from './duel_establish.js';
import css from './duels.css';

const STORE = 'gessyoku.duels.v4';
const PREVIOUS_STORES = ['gessyoku.duels.v3', 'gessyoku.duels.v2', 'gessyoku.duels.v1'];
const $ = (id) => document.getElementById(id);
const DIFF_NAMES = { easy: '優しめ', normal: '標準', hard: '修羅' };
const n = (v) => Number.isFinite(v) && v >= 0 ? v : 0;
const conceal = (id, yes = true) => { const e = $(id); if (e) e.classList.toggle('hidden', yes); };

function readRecords() {
  let raw, previousRules = false;
  try {
    let saved = localStorage.getItem(STORE);
    previousRules = saved === null;
    if (previousRules) for (const key of PREVIOUS_STORES) { saved = localStorage.getItem(key); if (saved !== null) break; }
    raw = JSON.parse(saved || '{}');
  } catch (_) { return {}; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result = {};
  for (const difficulty of ['easy', 'normal', 'hard']) for (const d of DUELISTS) {
    // Revised duels start a fresh leaderboard. Mikage keeps the original rules
    // and results; all earlier stores are retained without modification.
    if (previousRules && !d.legacy) continue;
    const key = difficulty + ':' + d.id, r = raw[key];
    if (!r || typeof r !== 'object') continue;
    result[key] = { wins: Math.floor(n(r.wins)), attempts: Math.floor(n(r.attempts)), clean: Math.floor(n(r.clean)), bestTime: n(r.bestTime) || null,
      last: r.last && typeof r.last === 'object' ? { won: !!r.last.won, time: n(r.last.time), parries: Math.floor(n(r.last.parries)), hits: Math.floor(n(r.last.hits)), perfect: Math.floor(n(r.last.perfect)) } : null };
  }
  return result;
}

export class DuelMode {
  constructor(G) {
    this.G = G; this.roster = DUELISTS; this.id = 'mikage'; this.screen = null; this.arena = null; this.boss = null;
    this.records = readRecords(); this.elapsed = 0; this.matchDifficulty = null; this.recordView = false;
    if (!$('duel-style')) { const style = document.createElement('style'); style.id = 'duel-style'; style.textContent = css; document.head.appendChild(style); }
    this.makeUI();
  }
  get on() { return this.G.mode === 'duel'; }
  get visible() { return this.screen === 'select' || this.screen === 'result'; }
  get isOpen() { return this.screen === 'select'; }
  completedCount() { return DUELISTS.filter((d) => d.legacy ? (this.G.meta.d.st.clear || 0) > 0 : Object.keys(this.records).some((key) => key.endsWith(':' + d.id) && this.records[key].wins > 0)).length; }
  diff(id = this.id) { return duelistById(id).difficulty || this.G.pendingDiff || this.G.diff.name || 'normal'; }
  record(id = this.id, diff = this.diff(id)) { return this.records[diff + ':' + id] || { wins: 0, attempts: 0, clean: 0, bestTime: null, last: null }; }
  save() { try { localStorage.setItem(STORE, JSON.stringify(this.records)); } catch (_) { /* the match still works without storage */ } }
  applyPending() { const G = this.G; if (this.savedDifficulty) { G.setDiff(this.savedDifficulty); this.savedDifficulty = null; } if (G.pendingDiff) { G.setDiff(G.pendingDiff); G.pendingDiff = null; } }
  makeUI() {
    const select = document.createElement('section'); select.id = 'duel-select'; select.className = 'duel-screen hidden'; select.setAttribute('role', 'dialog'); select.setAttribute('aria-modal', 'true'); select.setAttribute('aria-labelledby', 'duel-heading');
    select.innerHTML = `<header class="duel-top"><button class="duel-back" data-back aria-label="ロビーへ戻る">← <span>LOBBY</span></button><div><span class="duel-eyebrow">THE DUEL ARCHIVE</span><h1 id="duel-heading">五華一閃</h1></div><span class="duel-fixed">一対一 / 基礎能力</span></header>
      <aside class="duel-roster"><div class="duel-roster-top"><span>対戦相手を選ぶ</span><button data-records aria-pressed="false">戦績</button></div><div data-list></div><p class="duel-roster-foot">上から順に、強さが上がります。<br>超越者は修羅固定。</p></aside>
      <div class="duel-character-label" aria-hidden="true"><span data-big-en></span><i data-big-number></i></div>
      <article class="duel-detail"><div class="duel-detail-top"><span data-school></span><span data-age></span></div><div class="duel-name"><small data-title></small><h2 data-name></h2></div><p class="duel-style" data-style></p><p class="duel-description" data-description></p><div class="duel-location"><span>LOCATION</span><strong data-location></strong><small data-location-en></small></div><div class="duel-record-mini"><span>BEST CLEAR <b data-best>—</b></span><span>WIN <b data-wins>0</b></span><span>NO HIT <b data-clean>0</b></span></div><div class="duel-start-row"><button class="duel-start sortie" data-start>この相手に挑む <span>↗</span></button><span class="duel-difficulty" data-difficulty></span></div></article>
      <section id="duel-records" class="duel-record-sheet hidden" data-record-sheet aria-label="決闘の戦績"><div class="duel-record-heading"><div><span class="duel-eyebrow">YOUR DUEL RECORDS</span><h2>剣の記録</h2></div><button data-record-close aria-label="戦績を閉じる">×</button></div><p data-record-diff></p><div data-record-table></div><p class="duel-record-note">現在の技構成の戦績を難易度別に記録。旧版の記録は端末に保持しています。ミカゲは原作決戦のクリア回数。一時停止中は計測しません。</p></section>`;
    document.body.appendChild(select); this.selectEl = select;
    const veil = document.createElement('div'); veil.className = 'duel-record-veil hidden'; veil.setAttribute('aria-hidden', 'true'); select.insertBefore(veil, select.querySelector('[data-record-sheet]')); this.recordVeil = veil; veil.addEventListener('click', () => this.showRecords(false));
    const list = select.querySelector('[data-list]');
    for (const d of DUELISTS) {
      const button = document.createElement('button'); button.className = 'duel-roster-card'; button.dataset.duelist = d.id; button.style.setProperty('--duelist-accent', d.accent); button.setAttribute('aria-pressed', 'false');
      button.innerHTML = `<span class="duel-card-number">${d.mark}</span><span class="duel-card-copy"><small>${d.title}</small><strong>${d.name}</strong><em>${d.school}</em></span><span class="duel-card-check" aria-hidden="true"></span>`;
      button.addEventListener('click', () => this.select(d.id)); list.appendChild(button);
    }
    select.querySelector('[data-start]').addEventListener('click', () => this.start(this.id));
    select.querySelector('[data-back]').addEventListener('click', () => this.leave());
    select.querySelector('[data-records]').addEventListener('click', () => this.showRecords(!this.recordView));
    select.querySelector('[data-record-close]').addEventListener('click', () => this.showRecords(false));

    const result = document.createElement('section'); result.id = 'duel-result'; result.className = 'duel-screen duel-results hidden'; result.setAttribute('role', 'dialog'); result.setAttribute('aria-modal', 'true'); result.setAttribute('aria-labelledby', 'duel-result-heading');
    result.innerHTML = `<article class="duel-result-card"><span class="duel-eyebrow" data-outcome-en></span><h1 id="duel-result-heading" data-outcome></h1><p data-result-opponent></p><div class="duel-result-line"></div><div class="duel-result-stats"><div><small>TIME</small><strong data-result-time></strong></div><div><small>弾き</small><strong data-result-parries></strong></div><div><small>被弾</small><strong data-result-hits></strong></div><div><small>見切り</small><strong data-result-perfect></strong></div></div><p class="duel-result-message" data-result-message></p><div class="duel-result-actions"><button class="duel-start sortie" data-retry>もう一度 <span>↻</span></button><button class="duel-secondary" data-next>次の剣士へ →</button><button class="duel-secondary" data-select>相手を選び直す</button><button class="duel-secondary" data-lobby>ロビーへ戻る</button></div></article>`;
    document.body.appendChild(result); this.resultEl = result;
    result.querySelector('[data-retry]').addEventListener('click', () => this.retry());
    result.querySelector('[data-next]').addEventListener('click', () => { const i = DUELISTS.findIndex((d) => d.id === this.id); this.id = DUELISTS[(i + 1) % DUELISTS.length].id; this.open(); });
    result.querySelector('[data-select]').addEventListener('click', () => this.open());
    result.querySelector('[data-lobby]').addEventListener('click', () => this.leave());
    // the name of the place, over the opening view of it (openOnThePlace)
    const place = document.createElement('div'); place.id = 'duel-place'; place.className = 'duel-place hidden'; place.setAttribute('aria-hidden', 'true');
    place.innerHTML = '<span data-place-mark></span><strong data-place></strong><em data-place-en></em>';
    document.body.appendChild(place); this.placeEl = place;
  }
  // The duel opens on the place (duel_establish.js): one take of her arena that comes down behind カグヤ and is then the
  // camera of the fight. Not on a retry: who fights again has seen it. Any action button (a tap, on a touch screen) runs
  // what is left of it in under half a second.
  openOnThePlace(d, boss) {
    const G = this.G, cam = G.cam, p = G.player, side = establishSide(d.arena);
    // the follow camera is put where it will hold once the fight is on (camera.js: off the line between the two, its
    // target nudged from her toward the knight), so that the take can end on it exactly
    const dx = boss.pos.x - p.pos.x, dz = boss.pos.z - p.pos.z, k = Math.min(.28, .7 / Math.max(Math.hypot(dx, dz), .5)) * cam.focusW;
    cam.yaw = Math.atan2(-dx, -dz) + side * .38; cam.focusSide = side; cam.pitch = .27; cam.idle = 9;
    cam.target.set(p.pos.x + dx * k, p.pos.y + cam.height, p.pos.z + dz * k);
    const shot = establishShot(d.arena, cam.followPose(G), G.camera.aspect); if (!shot) return false;
    this.shot = shot; this.introT = 0; this.said = false; this.skipAsked = false; this.skipped = false;
    cam.play(shot.fn); G.hud.bars(true); G.post.u.uFade.value.set(0, 0, 0, 1);
    const c = this.placeEl; c.style.setProperty('--duelist-accent', d.accent);
    c.querySelector('[data-place]').textContent = d.arenaName; c.querySelector('[data-place-en]').textContent = d.arenaEn; c.querySelector('[data-place-mark]').textContent = 'DUEL ' + d.mark;
    c.classList.remove('hidden', 'on'); void c.offsetWidth; c.classList.add('on');
    this._tapSkip = (e) => { if (e.pointerType === 'touch') this.skipAsked = true; }; window.addEventListener('pointerdown', this._tapSkip);
    return true;
  }
  // (also when the duel is left or decided while it runs)
  closeOpening() {
    if (!this.shot) return;
    const G = this.G; this.shot = null; this.placeEl.classList.remove('on'); this.placeEl.classList.add('hidden');
    G.post.u.uFade.value.w = 0; G.hud.bars(false); G.cam.stopCine();
    if (this._tapSkip) { window.removeEventListener('pointerdown', this._tapSkip); this._tapSkip = null; }
  }
  hideUI() { conceal('duel-select'); conceal('duel-result'); conceal('duel-records'); this.recordVeil.classList.add('hidden'); }
  showRecords(on) {
    const was = this.recordView;
    if (on && !was) this._recordFocus = document.activeElement;
    this.recordView = !!on; this.selectEl.querySelector('[data-record-sheet]').classList.toggle('hidden', !on); this.recordVeil.classList.toggle('hidden', !on);
    this.selectEl.querySelector('[data-records]').setAttribute('aria-pressed', String(!!on));
    if (!on) { if (was && this._recordFocus && this._recordFocus.isConnected) this._recordFocus.focus(); return; }
    if (!was) this.selectEl.querySelector('[data-record-close]').focus();
    this.selectEl.querySelector('[data-record-diff]').textContent = `難易度：${DIFF_NAMES[this.diff()] || this.diff()}　／　基礎能力・太刀固定`;
    const table = this.selectEl.querySelector('[data-record-table]');
    table.innerHTML = '<div class="duel-record-row duel-record-columns"><span>剣士</span><span>勝利</span><span>最速</span><span>無傷</span></div>';
    for (const d of DUELISTS) {
      const r = this.record(d.id), row = document.createElement('div'); row.className = 'duel-record-row';
      row.innerHTML = d.legacy ? `<strong>${d.name} · 原作</strong><span>${this.G.meta.d.st.clear || 0}</span><span>—</span><span>—</span>` : `<strong>${d.name}</strong><span>${r.wins}</span><span>${duelTime(r.bestTime)}</span><span>${r.clean}</span>`; table.appendChild(row);
    }
  }
  // clearWorld needs the old stage while opponents release their telegraphs.
  clear() {
    const G = this.G; this.closeOpening(); G.flow.stopAll(); G.flow.clearWorld(); this.boss = null; this.previewId = null;
    if (this.arena) { G.scene.remove(this.arena.root); if (G.stage === this.arena) G.stage = null; this.arena.dispose(); this.arena = null; }
  }
  installArena(d) {
    const G = this.G; if (G.stage) G.stage.root.visible = false;
    const stage = buildDuelArena(G, d.arena); this.arena = stage; G.stage = stage; G.scene.add(stage.root); stage.applyMood();
    if (G.refl) { G.refl.enabled = G.quality.refl > 0; G.refl.fresh = false; }
  }
  open(view = '') {
    const G = this.G;
    if (G.mode === 'skirmish') G.skirmish.leave();
    G.flow.leaveEndless();
    if (G.studio && G.studio.isOpen) G.studio.close();
    this.applyPending();
    if (G.meta.run) G.meta.endRun();
    G.meta.recalc(); G.flow.closePanels(); G.flow.lobbyOn = false;
    if (G.lobby) G.lobby.leave();
    G.state = 'duel-select'; G.mode = 'duel'; G.input.wantLock = false; G.input.exitLock();
    if (G.companion) G.companion.setVisible(false);
    for (const id of ['title', 'viewerui', 'splash']) conceal(id);
    this.hideUI(); this.screen = 'select'; this.recordView = false;
    this.select(this.id); conceal('duel-select', false); this.showRecords(view === 'records');
    G.input.flush();
  }
  select(id) {
    if (this.screen !== 'select') return;
    const G = this.G, d = duelistById(id);
    if (d.id === this.previewId && this.boss && this.arena && this.boss.alive && G.state === 'duel-select') { this.draw(); return; }
    this.id = d.id; this.clear(); this.installArena(d);
    G.state = 'duel-select'; G.cinematic = true; G.hud.show(false); G.player.control = false; G.player.h.setVisible(false);
    if (G.companion) G.companion.setVisible(false); G.reticle.visible = false;
    const boss = new RivalBoss(G, 0, 0, d); this.boss = boss; this.previewId = d.id; G.enemies.push(boss); boss.place(0, 0, 0.12);
    boss.h.setExpression(FACE.soft); boss.h.bladeTarget = 0; boss.h.bladeOn = 0;
    // A calm full figure against her own location. The menu never substitutes a portrait for the model.
    G.cam.play((t) => {
      const narrow = G.camera.aspect < 1.1, yaw = .23 + Math.sin(t * .12) * .045, distance = narrow ? 4.2 : 3.55;
      const lift = G.camera.aspect < .85 ? .66 : 0;
      return { pos: [Math.sin(yaw)*distance,1.45-lift,Math.cos(yaw)*distance], tgt: [narrow ? .0 : .08,1.05-lift,0], fov: narrow ? 35 : 32 };
    });
    G.audio.music('calm'); this.draw();
  }
  draw() {
    const d = duelistById(this.id), e = this.selectEl, r = this.record(), set = (key, v) => { e.querySelector(`[data-${key}]`).textContent = v; };
    e.style.setProperty('--duelist-accent', d.accent);
    e.querySelector('.duel-record-mini').classList.toggle('hidden', !!d.legacy);
    for (const b of e.querySelectorAll('[data-duelist]')) { const active = b.dataset.duelist === d.id; b.classList.toggle('selected', active); b.setAttribute('aria-pressed', String(active)); b.querySelector('.duel-card-check').textContent = this.record(b.dataset.duelist).wins ? '✓' : ''; }
    set('big-en', d.en); set('big-number', d.mark); set('school', d.school); set('age', d.ageLabel || `${d.age}歳`); set('title', d.title); set('name', d.name); set('style', d.style); set('description', d.desc); set('location', d.arenaName); set('location-en', d.arenaEn); set('best', duelTime(r.bestTime)); set('wins', r.wins); set('clean', r.clean); set('difficulty', d.legacy ? '原作の決戦' : `難易度 ${DIFF_NAMES[this.diff()] || this.diff()}${d.difficulty ? ' 固定' : ''}`);
    e.querySelector('[data-start]').innerHTML = d.legacy ? '最初のミカゲに挑む <span>↗</span>' : 'この相手に挑む <span>↗</span>';
  }
  start(id = this.id, again = false) {
    const G = this.G, p = G.player, d = duelistById(id); this.id = d.id;
    if (d.legacy) { this.applyPending(); G.flow.skipToMikage(); return; }
    if (G.mode === 'skirmish') G.skirmish.leave();
    G.flow.leaveEndless();
    this.applyPending(); if (d.difficulty) { this.savedDifficulty = G.diff.name; G.setDiff(d.difficulty); } if (G.meta.run) G.meta.endRun(); G.meta.recalc();
    G.state = 'duel-select'; G.flow.closePanels(); this.hideUI(); this.clear(); this.installArena(d);
    if (G.lobby) G.lobby.leave(); G.flow.lobbyOn = false;
    for (const key of ['title', 'viewerui', 'splash']) conceal(key);
    G.flow.syncSculpt(); p.setWeapon('katana'); p.reset(); p.vel.set(0,0,0); p.ult = 50; p.skillCD = 0; p.target = null; p.lockOn = false;
    p.place(0,-5.4,0); p.combat = true; p.control = false; p.invuln = 99; p.h.setVisible(true); p.h.bladeTarget = 1; p.h.setExpression(FACE.battle); p.syncHud();
    if (G.companion) G.companion.setVisible(false);
    G.mode = 'duel'; G.state = 'play'; G.act = 0; G.cinematic = true; G.worldFreeze = false; G.playerFrozen = false; G.resumeAct = 0;
    this.screen = 'intro'; this.elapsed = 0; this.hudClock = 0; this.intro = 1.35; this.matchDifficulty = G.diff.name; this.again = again;
    this.baseStats = Object.assign({}, p.stats);
    G.stats = { kills: 0, t0: G.rawTime, hits0: p.stats.hitsTaken, tech0: p.stats.perfect + p.stats.parry };
    G.hud.maxCombo = 0; G.hud.breakCombo(); G.hud.show(true); G.hud.objective('DUEL ' + d.mark, d.name + ' / ' + d.arenaName, '白い閃きは弾く · 赤い予兆は回避');
    const boss = new RivalBoss(G,0,4.7,d); this.boss = boss; G.enemies.push(boss); G.flow.boss = boss; boss.place(0,4.7,Math.PI);
    G.cam.stopCine(); G.cam.snapBehind(0); G.cam.pitch=.25; G.cam.focus=boss.pos.clone(); G.cam.focusW=.8; G.cam.dist=G.cam.distT=5.2; G.cam.target.set(0,1.28,-5.4);
    // (when the duel opens on the place, her first line comes as the camera starts down and her name as it arrives)
    if (again || G.noEstablish || !hasEstablish(d.arena) || !this.openOnThePlace(d, boss)) { G.hud.boss(boss.name,boss.en); G.hud.setBoss(1,1); G.hud.say(d.name,d.opening,3.5); }
    G.audio.music('boss'); G.input.wantLock = true; G.input.flush();
    const key = this.matchDifficulty + ':' + d.id, r = this.record(d.id,this.matchDifficulty);
    this.records[key] = Object.assign({},r,{attempts:r.attempts+1}); this.save();
  }
  update(dt) {
    if (!this.on || this.G.paused) return;
    const G = this.G, p = G.player;
    if (this.screen === 'select') {
      if (this.boss) this.boss.sync(dt);
      if (this._shownDiff !== this.diff()) { this._shownDiff = this.diff(); this.draw(); if (this.recordView) this.showRecords(true); }
      return;
    }
    if (this.screen === 'intro') {
      this.intro -= dt;
      if (this.shot) {
        const s = this.shot, b = G.input.b, d = duelistById(this.id); this.introT += dt; s.advance(dt); this.intro = s.left;
        G.post.u.uFade.value.w = Math.max(0, 1 - this.introT / .45);
        if (!this.skipped && this.introT > .5 && (this.skipAsked || b.dodge.pressed || b.guard.pressed || b.skill.pressed || (b.attack.pressed && (G.input.locked || G.input.touch)))) { this.skipped = true; s.skip(.4); this.intro = s.left; }
        if (!this.said && (this.introT >= s.sayAt || this.skipped)) { this.said = true; G.hud.say(d.name, d.opening, 3.5); }
        if (this.introT >= s.cardOut || this.skipped) this.placeEl.classList.remove('on');
      }
      if (this.intro <= 0) {
        if (this.shot) { this.closeOpening(); G.hud.boss(this.boss.name, this.boss.en); G.hud.setBoss(1, 1); }      // (her name and her bar come up as the bars lift)
        this.screen='fight'; G.cinematic=false; p.control=true; p.invuln=.35; this.boss.begin(); G.hud.toast('開 戦');
        // What the player has to know about this opponent before the first exchange, in one line from イナバ (duel_roster.js
        // `brief`): it follows the knight's own opening line. Not on a retry: who fights again has heard it.
        { const d = duelistById(this.id); if (d.brief && !this.again) G.hud.say('イナバ', d.brief, 5.4); }
      }
      return;
    }
    if (this.screen === 'fight') {
      if (p.dead) { this.finish(false); return; }
      if (this.boss && !this.boss.alive) { if (!G.flow.ultActive) this.finish(true); return; }
      this.elapsed += dt;
      if (this.elapsed > 4 && (this.hudClock -= dt) <= 0) {
        this.hudClock = .1;
        G.hud.objective(undefined, undefined, `${duelTime(this.elapsed)}  ·  弾き ${p.stats.parry-this.baseStats.parry}  ·  被弾 ${p.stats.hitsTaken-this.baseStats.hitsTaken}`);
      }
      return;
    }
    if (this.screen === 'ending' || this.screen === 'result') {
      p.anim.update(dt); p.h.update(dt,p.pos.y); p.h.updateGhosts(dt);
      if (this.boss) this.boss.sync(dt);
      this.winPose(dt);
      if (this.screen === 'ending' && (this.resultDelay-=dt) <= 0) { this.screen='result'; conceal('duel-result',false); }
    }
  }
  onPlayerDead() { if (this.on && (this.screen === 'fight' || this.screen === 'intro')) { this.finish(false); return true; } return false; }
  finish(won) {
    if (this.screen !== 'fight' && this.screen !== 'intro') return;
    this.closeOpening();
    const G = this.G, p = G.player, d = duelistById(this.id), base = this.baseStats;
    const match = {won,time:this.elapsed,parries:Math.max(0,p.stats.parry-base.parry),hits:Math.max(0,p.stats.hitsTaken-base.hitsTaken),perfect:Math.max(0,p.stats.perfect-base.perfect)};
    const key=this.matchDifficulty+':'+this.id, old=this.record(this.id,this.matchDifficulty), best=won&&(!old.bestTime||match.time<old.bestTime);
    this.records[key]={attempts:old.attempts,wins:old.wins+(won?1:0),clean:old.clean+(won&&match.hits===0?1:0),bestTime:best?match.time:old.bestTime,last:match};this.save();
    if(won){G.meta.count('duelWin');if(match.hits===0)G.meta.count('duelClean');}
    const dragonWin = won && !!this.boss?.dragonActive;
    const portraitFovScale = G.cam.cam.aspect < 1 ? 1 + (1 - G.cam.cam.aspect) * .8 : 1;
    const lastCamera = dragonWin ? { pos:G.cam.cam.position.toArray(), tgt:G.cam.target.toArray(), fov:G.cam.cam.fov/portraitFovScale } : null;
    // (lost: she is given the time to sink to her knees before the card comes in)
    this.screen='ending';this.resultDelay=dragonWin?2.85:won?1.9:1.6;this.winT=won?0:-1;G.state='duel-result';G.cinematic=true;G.input.wantLock=false;G.input.exitLock();G.flow.stopAll();G.worldFreeze=false;G.playerFrozen=false;G.slowT=0;G.timeScale=1;
    p.control=false;p.invuln=99;p.target=null;G.curTarget=null;G.reticle.visible=false;G.hud.boss(null);G.hud.bars(false);G.hud.prompt(false);G.hud.show(false);G.hud.clearSay();G.projectiles.length=0;G.stage.clearTele();
    if ($('cutin')) $('cutin').classList.remove('show'); G.endCutin?.();
    G.post.u.uSpeed.value=0;G.post.u.uImpact.value=0;
    if(this.boss){this.boss.hazards?.clear();this.boss.art?.onEnd?.(won);this.boss.clearAttack();this.boss.str=null;this.boss.sig=false;this.boss.hittable=false;this.boss.targetable=false;this.boss.vel.set(0,0,0);if(!won){this.boss.state='wait';this.boss.anim.play('stand',{blend:.3,force:true});this.boss.h.setExpression(FACE.neutral);}}
    if(won){p.setState('idle');p.anim.play('triumph',{blend:.2,force:true});p.h.setExpression(FACE.soft);p.h.bladeTarget=1;}p.vel.set(0,0,0);
    const who=won?p:this.boss, pos=who.pos.clone(), yaw=who.yaw, cameraYaw=yaw+.25;
    const dragonShot=!won&&!!this.boss.dragonActive;
    // The result card stands at the right of a wide screen and at the foot of a tall one. Whoever is in the picture
    // stands clear of it: the camera is trucked to the right (they sit left of centre) or lowered (they sit high).
    const aspect=G.cam.cam.aspect, clearOfCard=(shot)=>{
      const a=shot.pos,b=shot.tgt,vx=b[0]-a[0],vz=b[2]-a[2],D=Math.hypot(vx,b[1]-a[1],vz),lv=Math.hypot(vx,vz)||1;
      const half=Math.tan(shot.fov*portraitFovScale*Math.PI/360)*D;
      if(aspect>=1){const k=half*aspect*.4;for(const q of [a,b]){q[0]+=-vz/lv*k;q[2]+=vx/lv*k;}}
      else{const k=half*.46;a[1]-=k;b[1]-=k;}
      return shot;
    };
    let victoryShot;
    if(!won&&!dragonShot){
      // Lost to a knight: Kaguya is on her knees and the knight stands over her, blade lowered, looking down at her.
      // The two are set where there is room to film them (under the cut), and seen from behind Kaguya's shoulder.
      const t=this.defeatTableau(p,this.boss), gy=G.stage.groundY||0;
      victoryShot=clearOfCard({pos:[t.px-t.ux*1.9-t.uz*1.25,gy+1.35,t.pz-t.uz*1.9+t.ux*1.25],tgt:[t.px+t.ux*t.D*.55,gy+.85,t.pz+t.uz*t.D*.55],fov:40});
    } else if(!won) victoryShot=clearOfCard({pos:[pos.x+Math.sin(cameraYaw)*12,pos.y+5.5,pos.z+Math.cos(cameraYaw)*12],tgt:[pos.x,pos.y+2.5,pos.z],fov:48});
    // Won: the blade is flicked clean and goes up onto her shoulder (clips_heroine.js 決め). The camera starts low at her
    // sword side and comes round to her front as she settles, then keeps a slow drift — she is not left standing in a still.
    const wonShot=(t)=>{
      let k=Math.max(0,Math.min(1,t/2.3));k=k*k*(3-2*k);
      const a=yaw-.98+.58*k+Math.max(0,t-2.3)*.01,d=2.5+.7*k;
      return clearOfCard({pos:[pos.x+Math.sin(a)*d,pos.y+.82+.18*k,pos.z+Math.cos(a)*d],tgt:[pos.x,pos.y+1.3-.14*k,pos.z],fov:31+6*k});
    };
    if(won)victoryShot=wonShot(9);
    G.cam.play((t)=>{
      if(won&&!lastCamera)return wonShot(t);
      if(!lastCamera)return victoryShot;
      let k=Math.max(0,Math.min(1,(t-1.65)/.95));k=k*k*(3-2*k);
      return {pos:lastCamera.pos.map((v,i)=>v+(victoryShot.pos[i]-v)*k),tgt:lastCamera.tgt.map((v,i)=>v+(victoryShot.tgt[i]-v)*k),fov:lastCamera.fov+(victoryShot.fov-lastCamera.fov)*k};
    });
    G.audio.music('calm');
    const set=(key,v)=>{this.resultEl.querySelector(`[data-${key}]`).textContent=v;};this.resultEl.style.setProperty('--duelist-accent',d.accent);
    set('outcome-en',won?'DUEL COMPLETE':'TRY AGAIN');set('outcome',won?'勝 負 あ り':'もう一太刀。');set('result-opponent',`${d.name} / ${d.arenaName} / ${DIFF_NAMES[this.matchDifficulty]||this.matchDifficulty}`);set('result-time',duelTime(match.time));set('result-parries',match.parries);set('result-hits',match.hits);set('result-perfect',match.perfect);
    set('result-message',won?(match.hits===0?'無傷の勝利。見事な剣です。':best?'自己最速を更新しました。':`これで ${this.records[key].wins} 勝。次の一太刀へ。`):d.advice);
    this.resultEl.querySelector('[data-next]').classList.toggle('hidden',!won);
    G.input.flush();
  }
  // A duel won: when the blade lands on her shoulder its light goes out over the floor, and she looks up with a wink.
  winPose(dt) {
    if (!(this.winT >= 0)) return;
    const G = this.G, p = G.player, t0 = this.winT, t = this.winT += dt, at = (s) => t0 < s && t >= s;
    if (p.anim.done && p.anim.name === 'triumph') p.anim.play('triumphIdle', { blend: .45 });
    const c = p.h.pal?.glow || [1.7, .95, 3.2], gy = G.stage?.groundY || 0;
    if (at(.5)) { G.audio.sfx('swing', .5, 1.5); G.vfx.sparks(new THREE.Vector3(p.pos.x, gy + .5, p.pos.z), new THREE.Vector3(0, 1, 0), 10, { speed: 5, color: c }); }
    if (at(1.22)) {
      const s = new THREE.Vector3(p.pos.x, gy + 1.45, p.pos.z);
      G.audio.sfx('glint', .7, 1.1); G.audio.sfx('koto', .5, 1.2);
      G.vfx.flare(s, 1.5, c, .2); G.vfx.burst(s, 22, { speed: 3.2, color: c, grav: 0, life: .9 });
      G.vfx.ring(new THREE.Vector3(p.pos.x, gy + .06, p.pos.z), .3, 3.4, c, .7); G.vfx.ring(new THREE.Vector3(p.pos.x, gy + .09, p.pos.z), .2, 2.1, [1.6, 1.6, 1.9], .5);
      p.h.setExpression(FACE.wink);
    }
    if (at(2.3)) p.h.setExpression(FACE.smile);
    if (t > 2.6 && Math.floor(t0 * .7) !== Math.floor(t * .7)) G.vfx.motes?.(new THREE.Vector3(p.pos.x, gy + 1.0, p.pos.z), 1.6, 5, c);
  }
  // The picture of a lost duel: she kneels where she fell — drawn in from the rim of the arena if she fell there — and
  // the knight stands a little over two metres in front of her, facing her, her blade lowered and her eyes on her.
  defeatTableau(p, b) {
    const st=this.G.stage, gy=st.groundY||0, rim=(x,z)=>Math.hypot(x-st.cx,z-st.cz), D=2.3;
    let px=p.pos.x, pz=p.pos.z; const lim=st.arena-4.8, r=rim(px,pz);
    if(r>lim){px=st.cx+(px-st.cx)/r*lim;pz=st.cz+(pz-st.cz)/r*lim;}
    let dx=b.pos.x-px, dz=b.pos.z-pz, d=Math.hypot(dx,dz);
    if(d<.3){dx=Math.sin(p.yaw);dz=Math.cos(p.yaw);d=1;}
    let ux=dx/d, uz=dz/d;
    if(rim(px+ux*D,pz+uz*D)>st.arena-2.2){const cx=st.cx-px,cz=st.cz-pz,cl=Math.hypot(cx,cz)||1;ux=cx/cl;uz=cz/cl;}
    p.place(px,pz,Math.atan2(ux,uz));
    b.place(px+ux*D,pz+uz*D,Math.atan2(-ux,-uz)); b.vel.set(0,0,0);
    b.h.bladeTarget=1; b.h.gazeTarget=new THREE.Vector3(px,gy+.95,pz);
    return {px,pz,ux,uz,D};
  }
  retry() { this.start(this.id, true); }
  back() {
    if (this.screen === 'select') { if(this.recordView)this.showRecords(false);else this.leave();return true; }
    if (this.screen === 'result' || this.screen === 'ending') { this.open();return true; }
    return false;
  }
  leave() {
    const G=this.G;this.hideUI();this.screen=null;G.mode=null;G.state='title';G.input.wantLock=false;this.applyPending();this.clear();
    G.player.h.setVisible(true);G.player.invuln=0;if(G.companion)G.companion.setVisible(true);
    G.flow.toTitle();
  }
}
