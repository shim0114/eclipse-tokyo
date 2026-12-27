import {districtView} from './district_view.js';
import { MoonRun, BOUT, stepName } from './moon_run.js';
import { TankBoss } from './boss_tank.js';
import { YataBoss } from './boss_yata.js';
// The city courses and two single-encounter boss stages share the retry and result flow.
import { spawnEnemy } from './enemies.js';
import { prewarmAndroidKind } from '../char/android.js';
import './enemy_shield.js';
import './enemy_heavy.js';
import { FACE } from '../char/face_tex.js';
import { duelTime } from './duel_roster.js';
import css from './skirmish.css';

const troop = (n, at = 0, r = 8.5) => ({ k: 'trooper', n, at, r, gap: 2.2 });
const unit = (k, n = 1, at = 0, r = 11) => ({ k, n, at, r, gap: 3.2 });
const enemyNames = { rival:'ミカゲ', ninja:'忍機', tank:'土蜘蛛', yata:'八咫烏', trooper: '刀兵', gunner: '銃兵', shield: '盾兵', elite: '近衛機', heavy: '重装機' };
const countWave = (w) => w.groups.reduce((sum, group) => sum + group.n, 0);
const steps = (c) => c.waves.filter((w) => !w.bout).length;      // (the bout that closes 月下演武 is not counted among its steps)
const COURSE_DATA = [
  { id: 'moon', stage: 6, number: '00', name:'月下演武', en:'LUNAR TIDE', accent:'#c7b6ff',
    summary: 'QUICK START · TUTORIAL',
    description: '斬る、弾く、弾丸を返す、避ける。東京湾の水上舞台で一段ずつ身につけたら、ミカゲとの手合わせへ。',
    hint: '白い光に合わせてパリィ。赤い攻撃は直前に回避。',
    waves: [      // (what each of them teaches: moon_run.js)
      { name: '初太刀', groups: [troop(3, 0, 6.4)] },
      { name: '白刃の閃き', groups: [unit('elite', 1, 0, 6.4)] },
      { name: '弾丸返し', groups: [unit('gunner', 1, 13, 7.6)] },
      { name: '大槌の隙', groups: [unit('heavy', 1, 0, 6.45)] },
      { name: '乱れ波', groups: [troop(3, 0, 6.85), unit('gunner', 1, 34, 11.5), unit('elite', 1, -6, 9.6), unit('heavy', 1, 8, 10.5)] },
      { name: '月下の手合わせ', bout: true, groups: [unit('rival', 1, 0, 6.9)] },
    ] },
  { id: 'shibuya', stage: 1, number: '01', name: '渋谷・交差点突破', en: 'SCRAMBLE SWEEP', accent: '#c9df96',
    summary: '刀兵をまとめて斬り、包囲の隙間を駆け抜ける。',
    description: '近接中心の三連戦。広い交差点で連撃と回避を使い、最後に近衛機の守りを崩す。',
    hint: '刀兵の白い閃きは弾けます。囲まれそうなら回避で外へ。近衛機には弾きからの返し刃を。',
    waves: [
      { name: '先遣隊', groups: [troop(4)], tip: '刀兵が正面に接近。五連撃をつなげて、一団を切り崩そう。' },
      { name: '銃線を抜けて', groups: [troop(4), unit('gunner', 1, 48, 12)], tip: '奥の銃兵に注意。弾を弾き返すか、回避で距離を詰めよう。' },
      { name: '交差点の守り手', groups: [troop(4), unit('elite', 1, -42, 10)], tip: '近衛機は正面の守りが固い。弾いて崩すか、技能で背後を取ろう。' },
    ] },
  { id: 'akiba', stage: 2, number: '02', name: '秋葉原・ネオン防衛線', en: 'NEON FRONTLINE', accent: '#9ed4d9',
    summary: '刀と銃の混成部隊を、四つの波で切り崩す。',
    description: '銃兵と盾兵を加えた市街戦。攻撃の順を見極め、射線の外から一人ずつ仕留める。',
    hint: '銃兵の狙いを見て動こう。盾の正面は溜め斬りで崩し、射線を横切るときは回避を。',
    waves: [
      { name: 'ネオン通り', groups: [troop(4)], tip: 'まずは刀兵四体。連撃と回避で、間合いをつかもう。' },
      { name: '二つの射線', groups: [troop(3, -18), unit('gunner', 2, 30, 12)], tip: '銃兵は交互に狙う。射撃の白い閃きを見て弾き返そう。' },
      { name: '盾列突破', groups: [unit('shield', 1, 0, 8), troop(3, -35), unit('gunner', 1, 45, 12)], tip: '盾兵が前進。長押しの溜め斬りか、盾打ちの弾きで体勢を崩そう。' },
      { name: '最終防衛線', groups: [unit('elite', 1, 0, 10), troop(3, -35), unit('gunner', 2, 40, 12.5)], tip: '最後の六体。奥義が溜まっていれば、密集した刀兵と銃兵をまとめて。' },
    ] },
  { id: 'asakusa', stage: 3, number: '03', name: '浅草・灯籠通り', en: 'LANTERN PATROL', accent: '#e6b49a',
    summary: '大きな一撃を見切り、灯りの道を取り戻す。',
    description: '刀兵、盾兵、重装機との四連戦。赤い予兆を避け、振り切った後の隙へ斬り込む。',
    hint: '重装機の赤い攻撃は受けられません。予兆の外へ回避して、振り下ろした直後を狙おう。',
    waves: [
      { name: '参道の足音', groups: [troop(4)], tip: '参道の刀兵を迎え撃とう。正面の一団から確実に。' },
      { name: '閉ざされた盾', groups: [unit('shield', 1, 22, 8), troop(3, -25)], tip: '盾兵と刀兵の混成。刀兵を先に倒せば、盾兵の動きが見やすくなる。' },
      { name: '大槌の予兆', groups: [unit('heavy', 1, 0, 11), troop(3, -40), unit('gunner', 1, 45, 13)], tip: '赤い大槌は回避。槌を振り切った隙に攻め、離れた銃兵にも注意しよう。' },
      { name: '灯りを取り戻せ', groups: [unit('elite', 1, 30, 10), troop(4, -18), unit('gunner', 1, 52, 13)], tip: 'これが最後の一団。近衛機の閃きを弾き、残った刀兵を斬り払おう。' },
    ] },
  { id:'tank', Boss:TankBoss, stage:1, number:'04', name:'渋谷・土蜘蛛', en:'TSUCHIGUMO', accent:'#ffb6a5',
    summary:'雨の交差点で、六本脚の大型機と一騎討ち。',
    description:'正面の装甲は硬い。白い光に合わせて前脚を弾くと、路面に突き刺さる。その脚を狙おう。',
    hint:'赤い帯が走ったら、横へ回避。',
    waves:[{name:'多脚戦機',groups:[unit('tank')]}]},
  { id:'yata', Boss:YataBoss, stage:4, number:'05', name:'紅ノ塔・八咫烏', en:'YATAGARASU', accent:'#8addff',
    summary:'東京タワーの上空から、守護機が急降下する。',
    description:'高く飛んでいる間は刃が届かない。低空に降りた瞬間に距離を詰めよう。',
    hint:'翼が光ったら、すれ違う瞬間に弾く。',
    waves:[{name:'紅塔守護機',groups:[unit('yata')]}]},
];
export const SKIRMISH_COURSES = COURSE_DATA.map((course) => ({ ...course, enemies: course.waves.reduce((sum, w) => sum + countWave(w), 0) }));
export const skirmishCourse = (id) => SKIRMISH_COURSES.find((course) => course.id === id) || SKIRMISH_COURSES[0];

// Keep the preannounced positions inside the arena even when the player stands
// against its edge. A search around the floor resolves both player and peer gaps.
export function skirmishSpawnPlan(G, wave) {
  const st = G.stage, p = G.player.pos, yaw = G.cam.forwardYaw, R = Math.max(5, st.arena - 1.8), points = [];
  const valid = (x, z) => Math.hypot(x - p.x, z - p.z) >= 6 && points.every((q) => Math.hypot(x - q.x, z - q.z) >= 1.65);
  for (const g of wave.groups) for (let i = 0; i < g.n; i++) {
    const a = yaw + g.at * Math.PI / 180, off = (i - (g.n - 1) / 2) * g.gap;
    const wantX = p.x + Math.sin(a) * g.r + Math.cos(a) * off, wantZ = p.z + Math.cos(a) * g.r - Math.sin(a) * off;
    let x = wantX, z = wantZ, dx = x - st.cx, dz = z - st.cz, dist = Math.hypot(dx, dz);
    if (dist > R) { x = st.cx + dx / dist * R; z = st.cz + dz / dist * R; }
    if (!valid(x, z)) {
      let score = Infinity, found = null;
      for (const radius of [R * .42, R * .72, R]) for (let j = 0; j < 64; j++) {
        const angle = yaw + j / 64 * Math.PI * 2, xx = st.cx + Math.sin(angle) * radius, zz = st.cz + Math.cos(angle) * radius;
        if (!valid(xx, zz)) continue;
        const value = (xx - wantX) ** 2 + (zz - wantZ) ** 2;
        if (value < score) { score = value; found = [xx, zz]; }
      }
      if (found) [x, z] = found;
    }
    points.push({ kind: g.k, x, z, at: 1.15 + points.length * .19, spawned: false });
  }
  return points;
}

const $ = (id) => document.getElementById(id);
const conceal = (id, on = true) => { const e = $(id); if (e) e.classList.toggle('hidden', on); };
const DIFF_NAMES = { easy: '優しめ', normal: '標準', hard: '修羅' };
// Keep the records of the three-wave and five-wave courses intact, but rank the five steps separately. That the course was
// cleared before still counts; its times do not compare.
const STORE = 'eclipse.opengame.skirmish.v1';
const MOON_STORE = 'lunar-steps.skirmish.v1', MOON_BEFORE = 'lunar-five-v2-guard.skirmish.v1';
const num = (v) => Number.isFinite(v) && v >= 0 ? v : 0;
function loadStore(store) {
  try {
    const source = JSON.parse(localStorage.getItem(store) || '{}');
    if (source && typeof source === 'object' && !Array.isArray(source)) return source;
  } catch (_) { /* storage is optional */ }
  return {};
}
function readRecords() {
  const city = loadStore(STORE), moon = loadStore(MOON_STORE), out = {};
  for (const [key, r] of Object.entries(loadStore(MOON_BEFORE))) if (r && typeof r === 'object') moon[key] ??= { ...r, bestTime: null, last: null };
  for (const diff of ['easy', 'normal', 'hard']) for (const c of SKIRMISH_COURSES) {
    const key = diff + ':' + c.id, r = (c.id === 'moon' ? moon : city)[key]; if (!r || typeof r !== 'object') continue;
    out[key] = { clears: Math.floor(num(r.clears)), attempts: Math.floor(num(r.attempts)), bestTime: num(r.bestTime) || null, bestCombo: Math.floor(num(r.bestCombo)),
      last: r.last && typeof r.last === 'object' ? { won: !!r.last.won, time: num(r.last.time), kills: Math.floor(num(r.last.kills)), hits: Math.floor(num(r.last.hits)), parries: Math.floor(num(r.last.parries)), waves: Math.floor(num(r.last.waves)) } : null };
  }
  return out;
}

export class SkirmishMode {
  constructor(G) {
    this.G = G; this.id = 'shibuya'; this.courses = SKIRMISH_COURSES; this.screen = null; this.previewId = null;
    this.records = readRecords(); this.elapsed = 0; this.waveIndex = 0; this.cleared = 0; this.plan = []; this.waveEnemies = [];
    if (!$('skirmish-style')) { const style = document.createElement('style'); style.id = 'skirmish-style'; style.textContent = css; document.head.appendChild(style); }
    this.makeUI();
    this.tide = new MoonRun(this);
  }
  get on() { return this.G.mode === 'skirmish'; }
  get visible() { return this.screen === 'select' || this.screen === 'result'; }
  get isOpen() { return this.screen === 'select'; }
  get course() { return skirmishCourse(this.id); }
  diff() { return this.G.pendingDiff || this.G.diff.name; }
  record(id = this.id, diff = this.diff()) { return this.records[diff + ':' + id] || { clears: 0, attempts: 0, bestTime: null, bestCombo: 0, last: null }; }
  save() {
    const store = this.id === 'moon' ? MOON_STORE : STORE;
    const key = this.matchDifficulty + ':' + this.id;
    const records = loadStore(store);
    records[key] = this.records[key];
    try { localStorage.setItem(store, JSON.stringify(records)); } catch (_) { /* storage is optional */ }
  }
  completedCount() { return this.courses.filter((c) => Object.entries(this.records).some(([key, r]) => key.endsWith(':' + c.id) && r.clears > 0)).length; }
  applyPending() { const G = this.G; G.setDiff(G.pendingDiff || G.diff.name); G.pendingDiff = null; }
  makeUI() {
    const e = document.createElement('section'); e.id = 'skirmish-select'; e.className = 'skirmish-screen hidden'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-labelledby', 'skirmish-heading');
    e.innerHTML = `<header class="sk-top"><button class="sk-back" data-back>ロビーへ</button><div><span class="sk-eyebrow">CITY OPERATIONS</span><h1 id="skirmish-heading">市街戦</h1></div><button type="button" data-walk>街を見る</button></header>
      <aside class="sk-courses"><div class="sk-section-label">出撃する区画を選ぶ</div><div data-courses></div><p class="sk-course-note">市街戦では一団を倒すたびに体力が回復します。土蜘蛛と八咫烏は一騎討ちです。</p></aside>
      <article class="sk-detail"><span class="sk-eyebrow" data-en></span><h2 data-name></h2><p class="sk-summary" data-summary></p><p class="sk-description" data-description></p><div class="sk-facts"><span><b data-waves></b> <span data-unit>WAVES</span></span><span><b data-enemies></b> ENEMIES</span><span data-benefit>波間回復 <b>16%</b></span></div><ol class="sk-wave-list" data-wave-list></ol><p class="sk-tip" data-tip></p><div class="sk-best"><span>BEST CLEAR <b data-best>—</b></span><span>CLEAR <b data-clears>0</b></span><span>MAX COMBO <b data-combo>0</b></span></div><button class="sk-primary" data-start>この区画に出撃</button><div class="sk-footer"><span data-controls>J 攻撃 / K 弾き / Space 回避</span><b data-diff></b></div></article>`;
    document.body.appendChild(e); this.selectEl = e; this.walk=districtView(this);
    for (const c of this.courses) {
      const b = document.createElement('button'); b.className = 'sk-course'; b.dataset.course = c.id; b.style.setProperty('--sk-accent', c.accent); b.setAttribute('aria-pressed', 'false');
      b.innerHTML = `<span class="sk-course-number">${c.number}</span><span class="sk-course-copy"><small>${c.en}</small><strong>${c.name}</strong><em>${c.Boss?'大型機との対決':c.id==='moon'?'TUTORIAL':c.waves.length+' 波 · '+c.enemies+' 体'}</em></span><span class="sk-course-clear"></span>`;
      b.addEventListener('click', () => this.select(c.id)); e.querySelector('[data-courses]').appendChild(b);
    }
    e.querySelector('[data-start]').addEventListener('click', () => this.start()); e.querySelector('[data-back]').addEventListener('click', () => this.leave());
    const result = document.createElement('section'); result.id = 'skirmish-result'; result.className = 'skirmish-screen sk-result-screen hidden'; result.setAttribute('role', 'dialog'); result.setAttribute('aria-modal', 'true'); result.setAttribute('aria-labelledby', 'sk-result-heading');
    result.innerHTML = `<article class="sk-result-card"><span class="sk-eyebrow" data-result-en></span><h1 id="sk-result-heading" data-outcome data-i18n="result"></h1><p data-result-course></p><div class="sk-result-stats"><div><small>TIME</small><strong data-time></strong></div><div><small>撃破</small><strong data-kills></strong></div><div><small>最大連撃</small><strong data-max-combo></strong></div><div><small>被弾 / 弾き</small><strong data-hits></strong></div></div><p class="sk-result-message" data-message></p><div class="sk-result-actions"><button class="sk-primary" data-retry>再挑戦</button><button class="sk-secondary" data-next>次の区画へ</button><button class="sk-secondary" data-select>区画を選び直す</button><button class="sk-secondary" data-lobby>ロビーへ戻る</button></div></article>`;
    document.body.appendChild(result); this.resultEl = result;
    result.querySelector('[data-retry]').addEventListener('click', () => this.retry()); result.querySelector('[data-select]').addEventListener('click', () => this.open()); result.querySelector('[data-lobby]').addEventListener('click', () => this.leave());
    result.querySelector('[data-next]').addEventListener('click', () => {
      if (this.id === 'moon') { this.leave(); this.G.openStory(); return; }
      const i = this.courses.findIndex((c) => c.id === this.id);
      this.id = this.courses[(i + 1) % this.courses.length].id;
      this.open();
    });
  }
  hideUI() { this.walk.close(); conceal('skirmish-select'); conceal('skirmish-result'); }
  clear() {
    this.tide.close();
    const G = this.G; G.flow.stopAll(); G.flow.clearWorld(); this.plan.length = 0; this.waveEnemies.length = 0; this.previewId = null;
    G.tokenMax.melee = 2; G.tokenMax.ranged = 2; G.captain = null;
  }
  prepare() {
    const G = this.G;
    if (G.mode === 'duel') G.duels.leave();
    G.flow.leaveEndless();
    if (G.studio?.isOpen) G.studio.close();
    this.applyPending(); if (G.meta.run) G.meta.endRun(); G.meta.boons = {}; G.meta.recalc(); G.player.setWeapon('katana');
    if (G.lobby) G.lobby.leave(); G.flow.closePanels(); G.flow.lobbyOn = false;
    for (const id of ['title', 'viewerui', 'splash']) conceal(id);
  }
  open() {
    const G = this.G; this.prepare(); this.hideUI(); G.state = 'skirmish-select'; G.mode = 'skirmish'; this.screen = 'select';
    G.input.wantLock = false; G.input.exitLock(); this.select(this.id); conceal('skirmish-select', false); this.showChosen(); G.input.flush();
  }
  // (on a phone the districts are a row, or a column, longer than the screen)
  showChosen() { this.selectEl.querySelector('.sk-course.selected')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
  select(id) {
    if (this.screen !== 'select') return;
    const G = this.G, p = G.player, c = skirmishCourse(id); this.id = c.id;
    if (this.previewId !== c.id) {
      this.clear(); G.flow.loadStage(c.stage); G.flow.syncSculpt(); this.previewId = c.id;
      p.reset(); p.target = null; p.h.gazeTarget = null; p.control = false; p.combat = false; p.h.bladeTarget = 0; p.place(G.stage.cx - 1.3, G.stage.cz - 3, Math.PI + .16); p.h.setExpression(FACE.soft); p.anim.play('stand', { blend: .2, force: true });
      G.cinematic = true; G.hud.show(false); G.reticle.visible = false; if (G.companion) G.companion.setVisible(false);
      G.cam.play((t) => {
        const st = G.stage, portrait = G.camera.aspect < .85, yaw = -.25 + Math.sin(t * .08) * .06;
        return { pos: [st.cx + Math.sin(yaw) * 8.5, portrait ? 2.0 : 2.7, st.cz - 10], tgt: [st.cx - .5, portrait ? .5 : 1.8, st.cz + 1], fov: portrait ? 47 : 44 };
      });
      G.audio.music('calm');
    }
    G.state = 'skirmish-select'; this.draw(); this.showChosen();
  }
  draw() {
    const c = this.course, r = this.record(), e = this.selectEl, set = (k, v) => { e.querySelector(`[data-${k}]`).textContent = v; };
    e.style.setProperty('--sk-accent', c.accent);
    for (const b of e.querySelectorAll('[data-course]')) { const active = b.dataset.course === c.id; b.classList.toggle('selected', active); b.setAttribute('aria-pressed', String(active)); b.querySelector('.sk-course-clear').textContent = this.record(b.dataset.course).clears > 0 ? '✓' : ''; }
    set('benefit',c.Boss?'奥義使用可':c.id==='moon'?'できるまで何度でも':'波間回復 16%');
    set('en', c.en); set('name', c.name); set('summary', c.summary); set('description', c.description); set('waves', steps(c)); set('unit', c.id === 'moon' ? 'LESSONS' : 'WAVES'); set('enemies', c.enemies); set('tip', c.hint); set('best', duelTime(r.bestTime)); set('clears', r.clears); set('combo', r.bestCombo); set('controls', this.G.input.touch ? '画面のボタンで攻撃・弾き・回避' : 'J 攻撃 / K 弾き / Space 回避'); set('diff', `難易度 ${DIFF_NAMES[this.diff()] || this.diff()}`);
    e.querySelector('[data-wave-list]').classList.toggle('steps', c.id === 'moon'); e.querySelector('[data-wave-list]').innerHTML = c.waves.map((w, i) => `<li><span>${w.bout ? 'VS' : String(i + 1).padStart(2, '0')}</span><div><strong>${w.name}</strong><small>${w.groups.map((g) => `${enemyNames[g.k]} ${g.n}`).join(' · ')}</small></div><b>${countWave(w)}体</b></li>`).join('');
  }
  // from: the wave to begin with (月下演武 only: lost to Mikage, she is fought again, not the steps before her)
  start(id = this.id, from = 0) {
    const G = this.G, p = G.player; this.id = skirmishCourse(id).id; this.prepare(); this.hideUI(); this.clear();
    const c = this.course; G.flow.loadStage(c.stage); G.flow.syncSculpt();
    if(c.Boss && G.stage.setAltitude){ G.stage.climb=0; G.stage.altMax=1; G.stage.setAltitude(1); }
    if (!c.Boss) for (const kind of new Set(c.waves.flatMap((w) => w.groups.map((g) => g.k)))) {
      if (kind !== 'rival') prewarmAndroidKind(kind);
    }
    G.state = 'play'; G.mode = 'skirmish'; G.act = c.id === 'moon' ? 1 : c.stage; G.resumeAct = 0; G.cinematic = false; G.worldFreeze = false; G.playerFrozen = false;
    p.reset(); p.setWeapon('katana'); p.place(G.stage.cx, G.stage.cz - 5, 0); p.ult = c.Boss || c.id === 'moon' ? p.ultMax : 50; p.skillCD = 0; p.target = null; p.exprLock = 0; p.combat = true; p.control = true; p.invuln = .5; p.h.setExpression(FACE.battle); p.h.setVisible(true); p.h.bladeTarget = 1; p.syncHud();
    if (G.companion) G.companion.setVisible(true);
    G.flow.resetStats(); G.hud.show(true); G.hud.objective(c.id === 'moon' ? 'TUTORIAL' : 'CITY ' + c.number, c.name, c.Boss ? c.hint : '出現する光の輪を確認しよう');
    G.cam.stopCine(); G.cam.snapBehind(0); G.cam.pitch = c.id === 'moon' ? .085 : .24; G.cam.focusW = 0; G.cam.dist = G.cam.distT = 5.1; G.cam.target.set(p.pos.x, p.pos.y + 1.28, p.pos.z);
    G.audio.music(c.Boss?'boss':'battle'); G.input.wantLock = true; G.input.flush();
    this.screen = 'intro'; this.intro = .7; this.elapsed = 0; this.clockTick = 0; this.waveIndex = this.cleared = from; this.matchDifficulty = G.diff.name; this.baseStats = { ...p.stats };
    if (from) { const was = this.tide.lessons.before; this.elapsed = was.elapsed; G.stats.kills = was.kills; this.baseStats.hitsTaken -= was.hits; this.baseStats.parry -= was.parries; }
    if (this.id === 'moon') this.tide.start(from);
    const key = this.matchDifficulty + ':' + this.id, r = this.record(this.id, this.matchDifficulty); this.records[key] = { ...r, attempts: r.attempts + 1 }; this.save();
    if(c.Boss)this.beginMachine(c);
  }
  beginMachine(c){
    const G=this.G,st=G.stage;
    const x=st.cx,z=st.cz+Math.min(7,st.arena*.44);
    const boss=new c.Boss(G,x,z);
    boss.place(x,z,Math.PI);
    G.flow.boss=boss;G.enemies.push(boss);
    boss.begin();
    if(c.id==='yata'){boss.alt=4.8;boss.M.snap('hover');boss.sync(0);}
    G.cam.dist=G.cam.distT=7.55;
    this.plan=[{spawned:true}];this.waveEnemies=[boss];this.waveClock=0;
    this.arrivalPaused=false;this.screen='fight';
    G.hud.boss(boss.name,boss.en);G.hud.say('イナバ',c.hint,4.4);
    G.audio.sfx('alarm',.34,1.24);
  }
  beginWave() {
    const G = this.G, wave = this.course.waves[this.waveIndex];
    // Remove only finished enemies; no active opponent is silently cleared.
    for (let i = G.enemies.length - 1; i >= 0; i--) if (!G.enemies[i].alive) { G.enemies[i].dispose(); G.enemies.splice(i, 1); }
    G.captain = null; G.tokens.melee = G.tokens.ranged = 0; G.tokenMax.melee = 2; G.tokenMax.ranged = 1; G.dir.reset();
    this.waveEnemies = []; this.plan = skirmishSpawnPlan(G, wave);
    if (this.id === 'moon') { this.tide.wave(); G.hud.objective(wave.bout ? 'TOKYO BAY' : 'TUTORIAL'); }
    this.waveClock = 0; this.arrivalPaused = false; this.screen = 'fight';
    G.hud.toast(this.id !== 'moon' ? `WAVE ${this.waveIndex + 1} / ${this.course.waves.length} — ${wave.name}` : wave.bout ? wave.name : `${stepName(this.waveIndex)} — ${wave.name}`);
    if (this.id !== 'moon') G.hud.say('イナバ', wave.tip, 4.4);
    G.audio.sfx('alarm', this.id === 'moon' ? .115 : .35, 1.3);
    for (const q of this.plan) { const at = new THREE.Vector3(q.x, G.stage.groundY + .05, q.z); const ring = G.vfx.ring(at, .28, .92, [.6, 1.25, 1.7], q.at); if (ring) ring.lin = true; }
    this.updateObjective();
  }
  updateObjective() {
    const pending = this.plan.filter((q) => !q.spawned).length, alive = this.waveEnemies.filter((e) => e.alive).length;
    if(this.course.Boss){
      this.G.hud.objective(undefined,undefined,duelTime(this.elapsed));
      return;
    }
    const count = this.id !== 'moon' ? `WAVE ${this.waveIndex + 1}/${this.course.waves.length} · ` : this.waveIndex < BOUT ? stepName(this.waveIndex) + ' · ' : '';
    this.G.hud.objective(undefined, undefined, count + (count ? `残り ${pending + alive} · ` : '') + duelTime(this.elapsed));
  }
  update(raw) {
    if (!this.on || this.G.paused) return;
    const G = this.G, p = G.player;
    if (this.screen === 'select' || this.screen === 'ending' || this.screen === 'result') {
      p.anim.update(raw); p.h.update(raw, p.pos.y); p.h.updateGhosts(raw);
      if (this.screen === 'select' && this._shownDiff !== this.diff()) { this._shownDiff = this.diff(); this.draw(); }
      if (this.screen === 'ending' && (this.resultDelay -= raw) <= 0) { this.screen = 'result'; conceal('skirmish-result', false); }
      return;
    }
    if (p.dead && this.id === 'moon' && this.screen === 'fight' && this.tide.lessons.fell(raw)) return;      // (a step is not lost: time is turned back)
    if (p.dead) { this.finish(false); return; }
    if (this.screen === 'intro') { this.intro -= raw; if (this.intro <= 0) this.beginWave(); return; }
    if (this.screen === 'rest') {
      this.elapsed += raw; this.rest -= raw;
      if (this.rest <= 0 && !G.flow.ultActive) { this.waveIndex++; this.beginWave(); }
      return;
    }
    if (this.screen !== 'fight') return;
    if (this.id === 'moon') { if (this.tide.lessons.frame(raw)) return; this.tide.frame(); }
    const complete = this.plan.length > 0 && this.plan.every((q) => q.spawned) && this.waveEnemies.every((e) => !e.alive);
    if (complete) {
      if (G.flow.ultActive) return;
      if(this.course.Boss && !this.waveEnemies[0].remove && G.enemies.includes(this.waveEnemies[0]))return;
      if (this.id === 'moon' && !this.tide.cleared(raw)) return;
      this.cleared++;
      if (this.cleared === this.course.waves.length) { this.finish(true); return; }
      G.projectiles.length = 0; if (G.stage.clearTele) G.stage.clearTele(); p.target = null;
      const before = p.hp; p.heal(p.maxHp * .16); const recovered = Math.round(p.hp - before);
      if (this.id === 'moon') { if (recovered > 0) G.hud.toast(`HP +${recovered}`); G.hud.objective(undefined, undefined, duelTime(this.elapsed)); }
      else { G.hud.toast(recovered > 0 ? `WAVE CLEAR · HP +${recovered}` : 'WAVE CLEAR'); G.hud.objective(undefined, undefined, `${this.cleared}/${this.course.waves.length} 波 制圧 · 次の一団に備えよう`); }
      if (G.audio.sting) G.audio.sting('clear'); this.screen = 'rest';
      this.rest = this.id === 'moon' ? 1.35 : 2.2;
      this.tide.hide();
      return;
    }
    this.elapsed += raw;
    // While an ultimate owns the world, the arrival clock also pauses. New
    // enemies therefore never materialize unseen halfway through its camera cut.
    if (!G.worldFreeze && !G.flow.ultActive) {
      if (this.arrivalPaused) {
        // The cinematic may have outlasted a marker. Reannounce unspawned foes
        // after control returns, rather than dropping them into view at once.
        for (const q of this.plan) if (!q.spawned) {
          q.at = Math.max(q.at, this.waveClock + 1.15);
          G.vfx.ring(new THREE.Vector3(q.x, G.stage.groundY + .05, q.z), .28, .92, [.6, 1.25, 1.7], q.at - this.waveClock);
        }
        this.arrivalPaused = false;
      }
      this.waveClock += raw;
      for (const q of this.plan) if (!q.spawned && this.waveClock >= q.at) {
        q.spawned = true;
        const e = this.id === 'moon' ? this.tide.spawn(q) : spawnEnemy(G, q.kind, q.x, q.z);
        if (this.id !== 'moon') e.cool = Math.max(e.cool, .8);
        this.waveEnemies.push(e);
      }
    } else this.arrivalPaused = true;
    if ((this.clockTick -= raw) <= 0) { this.clockTick = .15; this.updateObjective(); }
  }
  // She may fall in the middle of the frame, under a loop that is still walking the enemies or the shots. Nothing is put away
  // there: update() sees that she is down at the top of the next frame and ends the match, as it does for a win.
  onPlayerDead() { return this.on && ['intro', 'fight', 'rest'].includes(this.screen); }
  finish(won) {
    if (!['intro', 'fight', 'rest'].includes(this.screen)) return;
    const G = this.G, p = G.player, c = this.course, base = this.baseStats;
    const match = { won, time: this.elapsed, kills: G.stats?.kills || 0, hits: Math.max(0, p.stats.hitsTaken - base.hitsTaken), parries: Math.max(0, p.stats.parry - base.parry), waves: this.cleared };
    const combo = G.hud.maxCombo || 0, key = this.matchDifficulty + ':' + this.id, old = this.record(this.id, this.matchDifficulty), best = won && (!old.bestTime || match.time < old.bestTime);
    this.records[key] = { ...old, clears: old.clears + (won ? 1 : 0), bestTime: best ? match.time : old.bestTime, bestCombo: Math.max(old.bestCombo, combo), last: match }; this.save();
    if (won) { G.meta.count('skirmishClear'); if (!match.hits) G.meta.count('skirmishClean'); }
    this.hideUI(); this.clear(); this.screen = 'ending'; this.resultDelay = .75;
    G.state = 'skirmish-result'; G.cinematic = true; G.input.wantLock = false; G.input.exitLock(); p.control = false; p.invuln = 99; p.target = null; p.vel.set(0, 0, 0); G.curTarget = null; G.reticle.visible = false; G.hud.show(false);
    if (G.companion) G.companion.setVisible(false);
    if (won) { p.setState('idle'); p.anim.play('victory', { blend: .25, force: true }); p.h.setExpression(FACE.soft); p.h.bladeTarget = 0; }
    const at = p.pos.clone(), yaw = p.yaw + .2;
    G.cam.play(() => ({ pos: [at.x + Math.sin(yaw) * 3.5, at.y + 1.5, at.z + Math.cos(yaw) * 3.5], tgt: [at.x + .1, at.y + (won ? 1.1 : .75), at.z], fov: 37 }));
    G.audio.music('calm');
    const set = (k, v) => { this.resultEl.querySelector(`[data-${k}]`).textContent = v; }; this.resultEl.style.setProperty('--sk-accent', c.accent);
    set('result-en', won ? 'OPERATION COMPLETE' : 'TRY AGAIN'); set('outcome', won ? '区画制圧' : '敗北'); set('result-course', `${c.name} / ${DIFF_NAMES[this.matchDifficulty] || this.matchDifficulty}`); set('time', duelTime(match.time)); set('kills', `${match.kills} / ${c.enemies}`); set('max-combo', combo); set('hits', `${match.hits} / ${match.parries}`);
    set('message', won ? (match.hits === 0 ? '無傷でクリア！' : best ? '最速記録を更新しました。' : '敵をすべて倒しました。') : `${this.cleared}/${c.waves.length} 波を制圧。${c.hint}`);
    if(c.Boss){
      set('outcome',won?'撃破':'敗北');
      set('message',won?(best?'最速記録を更新しました。':c.name+'をクリアしました。'):c.hint);
    }
    this.tide.result(won);
    this.resultEl.querySelector('[data-next]').classList.toggle('hidden', !won); G.input.flush();
  }
  retry() { this.start(this.id, this.id === 'moon' && this.waveIndex === BOUT && this.cleared === BOUT ? BOUT : 0); }
  back() { if(this.walk.close())return true; if (this.screen === 'select') { this.leave(); return true; } if (this.screen === 'result' || this.screen === 'ending') { this.open(); return true; } return false; }
  leave() {
    const G = this.G; this.hideUI(); this.screen = null; G.mode = null; G.state = 'title'; this.applyPending(); this.clear(); G.input.wantLock = false;
    G.player.invuln = 0; G.player.h.setVisible(true); if (G.companion) G.companion.setVisible(true); G.flow.toTitle();
  }
}
