// Standalone duel archive. Flow keeps ownership of story scenes; this controller
// owns its temporary arena, live selection preview, match and real local records.
import { RivalBoss } from './boss_rival.js';
import { DUELISTS, duelistById, duelTime } from './duel_roster.js';
import { buildDuelArena } from '../world/duel_arena.js';
import { GU } from '../char/toon.js';
import { FACE } from '../char/face_tex.js';
import { hasEstablish, establishShot, establishSide } from './duel_establish.js';
import css from './duels.css';

const STORE = 'eclipse.opengame.duels.v4';
const PREVIOUS_STORES = ['eclipse.opengame.duels.v3', 'eclipse.opengame.duels.v2', 'eclipse.opengame.duels.v1'];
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
  // Keep retired records intact when saving another duel. They never
  // participate in the visible roster, completion count or story progress.
  const storedOpponents = [...DUELISTS, { id: 'emperor' }];
  for (const difficulty of ['easy', 'normal', 'hard']) for (const d of storedOpponents) {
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
  get mikageWins() { return this.G.meta.d.st.mikage ?? this.G.meta.d.st.clear ?? 0; }
  completedCount() { return DUELISTS.filter((d) => d.legacy ? this.mikageWins > 0 : Object.keys(this.records).some((key) => key.endsWith(':' + d.id) && this.records[key].wins > 0)).length; }
  diff(id = this.id) { return duelistById(id).difficulty || this.G.pendingDiff || this.G.diff.name || 'normal'; }
  record(id = this.id, diff = this.diff(id)) { return this.records[diff + ':' + id] || { wins: 0, attempts: 0, clean: 0, bestTime: null, last: null }; }
  save() { try { localStorage.setItem(STORE, JSON.stringify(this.records)); } catch (_) { /* the match still works without storage */ } }
  applyPending() { const G = this.G; if (this.savedDifficulty) { G.setDiff(this.savedDifficulty); this.savedDifficulty = null; } if (G.pendingDiff) { G.setDiff(G.pendingDiff); G.pendingDiff = null; } }
  makeUI() {
    const select = document.createElement('section'); select.id = 'duel-select'; select.className = 'duel-screen hidden'; select.setAttribute('role', 'dialog'); select.setAttribute('aria-modal', 'true'); select.setAttribute('aria-labelledby', 'duel-heading');
    select.innerHTML = `<header class="duel-top"><button class="duel-back" data-back aria-label="ロビーへ戻る">← <span>LOBBY</span></button><div><span class="duel-eyebrow">DUEL</span><h1 id="duel-heading">一騎討ち</h1></div><span class="duel-fixed"></span></header>
      <aside class="duel-roster"><div class="duel-roster-top"><span>対戦相手を選ぶ</span><button data-records aria-pressed="false">戦績</button></div><div data-list></div><p class="duel-roster-foot">下の相手ほど手ごわくなります。<br>アストレアの難易度は「修羅」です。</p></aside>
      <div class="duel-character-label" aria-hidden="true"><span data-big-en></span><i data-big-number></i></div>
      <article class="duel-detail"><div class="duel-detail-top"><span data-school></span><span data-age></span></div><div class="duel-name"><small data-title></small><h2 data-name></h2></div><p class="duel-style" data-style></p><p class="duel-description" data-description></p><div class="duel-location"><span>LOCATION</span><strong data-location></strong><small data-location-en></small></div><div class="duel-record-mini"><span>BEST CLEAR <b data-best>—</b></span><span>WIN <b data-wins>0</b></span><span>NO HIT <b data-clean>0</b></span></div><div class="duel-start-row"><button class="duel-start sortie" data-start>この相手に挑む <span>↗</span></button><span class="duel-difficulty" data-difficulty></span></div></article>
      <section id="duel-records" class="duel-record-sheet hidden" data-record-sheet aria-label="決闘の戦績"><div class="duel-record-heading"><div><span class="duel-eyebrow">YOUR DUEL RECORDS</span><h2>剣の記録</h2></div><button data-record-close aria-label="戦績を閉じる">×</button></div><p data-record-diff></p><div data-record-table></div><p class="duel-record-note">ミカゲの勝利数は物語と一騎討ちの合計です。他の相手の戦績は難易度ごとに記録します。</p></section>`;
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
      row.innerHTML = d.legacy ? `<strong>${d.name}</strong><span>${this.mikageWins}</span><span>—</span><span>—</span>` : `<strong>${d.name}</strong><span>${r.wins}</span><span>${duelTime(r.bestTime)}</span><span>${r.clean}</span>`; table.appendChild(row);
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
    this.selectEl.querySelector('.duel-roster-card.selected')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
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
    if (boss.h) { boss.h.setExpression(FACE.soft); boss.h.bladeTarget = 0; boss.h.bladeOn = 0; }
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
    for (const b of e.querySelectorAll('[data-duelist]')) { const active = b.dataset.duelist === d.id; b.classList.toggle('selected', active); b.setAttribute('aria-pressed', String(active)); b.querySelector('.duel-card-check').textContent = (b.dataset.duelist==='mikage' ? this.mikageWins : this.record(b.dataset.duelist).wins) ? '✓' : ''; }
    set('big-en', d.en); set('big-number', d.mark); set('school', d.school); set('age', d.ageLabel || `${d.age}歳`); set('title', d.title); set('name', d.name); set('style', d.style); set('description', d.desc); set('location', d.arenaName); set('location-en', d.arenaEn); set('best', duelTime(r.bestTime)); set('wins', r.wins); set('clean', r.clean); set('difficulty', d.legacy ? '物語・第五幕' : `難易度 ${DIFF_NAMES[this.diff()] || this.diff()}${d.difficulty ? ' 固定' : ''}`);
    e.querySelector('[data-start]').innerHTML = d.legacy ? 'ミカゲに挑む <span>↗</span>' : 'この相手に挑む <span>↗</span>';
  }
  start(id = this.id, again = false, rehearsal = false) {
    const G = this.G, p = G.player, d = duelistById(id); this.id = d.id;
    this.dragonOnly = rehearsal === true && d.id === 'nagi';
    this.mirrors = rehearsal === 'mirrors' && d.id === 'shizuru';
    this.practice = this.dragonOnly || this.mirrors;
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
    G.hud.maxCombo = 0; G.hud.breakCombo(); G.hud.show(true); if(this.dragonOnly) G.hud.objective('黒龍戦', 'ナギ / 紫蝕', '降りてくる影を見たら、赤い円の外へ');
    else if(this.mirrors) G.hud.objective('分身戦', 'シズル / 水鏡', '白い閃きに合わせて弾く');
    else G.hud.objective('DUEL ' + d.mark, d.name + ' / ' + d.arenaName, '白い閃きは弾く · 赤い予兆は回避');
    const boss = new RivalBoss(G, 0, 4.7, d); this.boss = boss; G.enemies.push(boss); G.flow.boss = boss; boss.place(0,4.7,Math.PI);
    G.cam.stopCine(); G.cam.snapBehind(0); G.cam.pitch=.25; G.cam.focus=boss.pos.clone(); G.cam.focusW=.8; G.cam.dist=G.cam.distT=5.2; G.cam.target.set(0,1.28,-5.4);
    // (when the duel opens on the place, her first line comes as the camera starts down and her name as it arrives)
    if (this.practice) {
      // Preserve the final phase share of the full duel, represented as one bar.
      boss.hp=boss.maxHp=Math.ceil(boss.maxHp*d.phaseThresholds[1]);
      this.intro=.81;
      if(this.mirrors)G.hud.boss('シズル・水鏡','SHIZURU');
      else G.hud.boss('黒龍・紫蝕','NAGI');
      G.hud.setBoss(1,1);
    } else if (again || G.noEstablish || !hasEstablish(d.arena) || !this.openOnThePlace(d, boss)) { G.hud.boss(boss.name,boss.en); G.hud.setBoss(1,1); G.hud.say(d.name,d.opening,3.5); }
    G.audio.music('boss'); G.input.wantLock = true; G.input.flush();
    if(this.practice)return; // rehearsal has no effect on duel records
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
    if (p.dead && (this.screen === 'intro' || this.screen === 'fight')) { this.finish(false); return; }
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
        this.screen='fight'; G.cinematic=false; p.control=true; p.invuln=.35; this.boss.begin();
        if(this.practice){
          this.boss.duelPhase(2);
          if(this.mirrors)this.boss.art.firstMirror=true;
          return;
        }
        G.hud.toast('開 戦');
        // What the player has to know about this opponent before the first exchange, in one line from イナバ (duel_roster.js
        // `brief`): it follows the knight's own opening line. Not on a retry: who fights again has heard it.
        { const d = duelistById(this.id); if (d.brief && !this.again) G.hud.say('イナバ', d.brief, 5.4); }
      }
      return;
    }
    if (this.screen === 'fight') {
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
  // (the match is ended by update(), at the top of the next frame: she may fall under a loop that is still walking the arena's
  // hazards, and finish() clears them)
  onPlayerDead() { return this.on && (this.screen === 'fight' || this.screen === 'intro'); }
  finish(won) {
    if (this.screen !== 'fight' && this.screen !== 'intro') return;
    this.closeOpening();
    const G = this.G, p = G.player, d = duelistById(this.id), base = this.baseStats;
    const match = {won,time:this.elapsed,parries:Math.max(0,p.stats.parry-base.parry),hits:Math.max(0,p.stats.hitsTaken-base.hitsTaken),perfect:Math.max(0,p.stats.perfect-base.perfect)};
    const key=this.matchDifficulty+':'+this.id, old=this.record(this.id,this.matchDifficulty), best=won&&(!old.bestTime||match.time<old.bestTime);
    if(!this.practice){
      this.records[key]={attempts:old.attempts,wins:old.wins+(won?1:0),clean:old.clean+(won&&match.hits===0?1:0),bestTime:best?match.time:old.bestTime,last:match};this.save();
      if(won){G.meta.count('duelWin');if(match.hits===0)G.meta.count('duelClean');}
    }
    const dragonWin = won && !!this.boss?.dragonActive;
    const poseDelay = dragonWin ? 2.14 : 0;
    const portraitFovScale = G.cam.cam.aspect < 1 ? 1 + (1 - G.cam.cam.aspect) * .8 : 1;
    const lastCamera = dragonWin ? { pos:G.cam.cam.position.toArray(), tgt:G.cam.target.toArray(), fov:G.cam.cam.fov/portraitFovScale } : null;
    // (lost: she is given the time to sink to her knees before the card comes in)
    this.screen='ending';this.resultDelay=won?poseDelay+1.9:1.6;this.winDelay=poseDelay;G.state='duel-result';G.cinematic=true;G.input.wantLock=false;G.input.exitLock();G.flow.stopAll();G.worldFreeze=false;G.playerFrozen=false;G.slowT=0;G.timeScale=1;
    p.control=false;p.invuln=99;p.target=null;G.curTarget=null;G.reticle.visible=false;G.hud.boss(null);G.hud.bars(false);G.hud.prompt(false);G.hud.show(false);G.hud.clearSay();G.projectiles.length=0;G.stage.clearTele();
    if ($('cutin')) $('cutin').classList.remove('show'); G.endCutin?.();
    G.post.u.uSpeed.value=0;G.post.u.uImpact.value=0;
    if(this.boss){this.boss.hazards?.clear();this.boss.art?.onEnd?.(won);this.boss.clearAttack();this.boss.str=null;this.boss.sig=false;this.boss.hittable=false;this.boss.targetable=false;this.boss.vel.set(0,0,0);if(!won){this.boss.state='wait';this.boss.anim?.play('stand',{blend:.3,force:true});this.boss.h?.setExpression(FACE.neutral);}}
    p.vel.set(0,0,0);
    if(won) {
      p.setState('idle'); p.combat=false;
      p.anim.lookW=0; p.h.gazeTarget=null;
      p.trail.clear(); p.trail2.clear();
      p.anim.play(dragonWin?'ready':'victory',{blend:.25,force:true});
      p.h.setExpression(FACE.soft);
    }
    const who=won?p:this.boss, pos=who.pos.clone(), yaw=who.yaw, cameraYaw=yaw+.25;
    const largeShot=!won&&this.boss.dragonActive;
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
    if(!won&&!largeShot){
      // Lost to a knight: Kaguya is on her knees and the knight stands over her, blade lowered, looking down at her.
      // The two are set where there is room to film them (under the cut), and seen from behind Kaguya's shoulder.
      const t=this.defeatTableau(p,this.boss), gy=G.stage.groundY||0;
      victoryShot=clearOfCard({pos:[t.px-t.ux*1.9-t.uz*1.25,gy+1.35,t.pz-t.uz*1.9+t.ux*1.25],tgt:[t.px+t.ux*t.D*.55,gy+.85,t.pz+t.uz*t.D*.55],fov:40});
    } else if(!won) victoryShot=clearOfCard({pos:[pos.x+Math.sin(cameraYaw)*12,pos.y+5.5,pos.z+Math.cos(cameraYaw)*12],tgt:[pos.x,pos.y+2.5,pos.z],fov:48});
    // Keep the hilt and both hands clear of the card as the light recedes.
    const wonShot=(t)=>{
      let k=Math.max(0,Math.min(1,t/2.3));k=k*k*(3-2*k);
      const a=yaw-.73+.39*k+.035*Math.sin(Math.max(0,t-2.3)*.36),d=2.81+.39*k;
      return clearOfCard({pos:[pos.x+Math.sin(a)*d,pos.y+.82+.18*k,pos.z+Math.cos(a)*d],tgt:[pos.x,pos.y+1.3-.14*k,pos.z],fov:31+6*k});
    };
    G.cam.play((t)=>{
      if(won)victoryShot=wonShot(Math.max(0,t-poseDelay));
      if(!lastCamera)return victoryShot;
      let k=Math.max(0,Math.min(1,(t-1.65)/.95));k=k*k*(3-2*k);
      return {pos:lastCamera.pos.map((v,i)=>v+(victoryShot.pos[i]-v)*k),tgt:lastCamera.tgt.map((v,i)=>v+(victoryShot.tgt[i]-v)*k),fov:lastCamera.fov+(victoryShot.fov-lastCamera.fov)*k};
    });
    G.audio.music('calm');
    const set=(key,v)=>{this.resultEl.querySelector(`[data-${key}]`).textContent=v;};this.resultEl.style.setProperty('--duelist-accent',d.accent);
    set('outcome-en',won?'DUEL COMPLETE':'TRY AGAIN');set('outcome',won?'勝 負 あ り':'もう一太刀。');set('result-opponent',`${d.name} / ${d.arenaName} / ${DIFF_NAMES[this.matchDifficulty]||this.matchDifficulty}`);set('result-time',duelTime(match.time));set('result-parries',match.parries);set('result-hits',match.hits);set('result-perfect',match.perfect);
    if(this.dragonOnly){
      set('result-opponent','黒龍・紫蝕 / '+d.arenaName);
      set('result-message',won?'黒龍を鎮めた。':'飛び上がったら、着地点を見てから回避。');
    }else if(this.mirrors){
      set('result-opponent','シズル・水鏡 / '+d.arenaName);
      set('result-message',won?'分身戦に勝利。':'次に動く分身の、剣先を見て。');
    }else set('result-message',won?(match.hits===0?'無傷の勝利。見事な剣です。':best?'自己最速を更新しました。':`これで ${this.records[key].wins} 勝。次の一太刀へ。`):d.advice);
    this.resultEl.querySelector('[data-next]').classList.toggle('hidden',!won);
    G.input.flush();
  }
  // Match the story's victory motion and its 1.1 s blade-off cue. The
  // dragon falls first, so the same gesture starts as the lens comes back.
  winPose(dt) {
    const {player:p,audio}=this.G;
    if (this.winDelay>0) {
      this.winDelay=Math.max(0,this.winDelay-dt);
      if (!this.winDelay) p.anim.play('victory',{blend:.25,force:true});
    }
    if (p.anim.name==='victory') {
      if (p.anim.time>=1.1 && p.h.bladeTarget) {
        p.h.bladeTarget=0;
        p.h.setExpression(FACE.smile);
      }
      if (p.anim.done) p.anim.play('stand',{blend:.32});
    }
    // Result mode runs the skeleton directly, bypassing Player.update.
    // Release the blade's light and hum along with its visible mesh.
    if (p.anim.name==='victory'||this.winDelay>0) {
      const k=p.h.bladeOn>.001?p.h.bladeOn:0;
      p.h.bladeWorld(p.bladeBase,p.bladeTip);
      GU.uBladePos.value.copy(p.bladeBase).lerp(p.bladeTip,.5);
      GU.uBladeInt.value=k;
      audio.setHum(.32*k);
    }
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
  retry() { this.start(this.id, true, this.mirrors?'mirrors':this.dragonOnly); }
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
