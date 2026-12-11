// 月蝕トーキョー — boot, main loop, shared game services.
import { DuelForms } from './game/duel_forms.js';
import { DEFAULT_LOOK, START_LOOK, LOOK_PRESETS, SKINS, randomLook, normalizeOutfit, selectOutfitLook, migrateLookV11, outfitColourway, selectOutfitColourway } from './char/palettes.js';
import { GU, TOON_AUX } from './char/toon.js';
import { ensureModelArt, modelArtStep, modelArtCount, studioShot, keyVisualStep, keyVisualsLeft } from './world/model_art.js';
import { URBAN, paintUrbanLive, setUrbanPhoto } from './world/urban_art.js';
import { trunkOf } from './char/rival_atelier.js';
import { frameBodyGeometry } from './char/frame_suit.js';
import { heroineBodyGeometry } from './char/heroine_body.js';
import { RIVAL_SHAPE, setNewFigure } from './char/rival_costumes.js';
import { HibanaModel, HozukiModel } from './char/boss_models.js';
import { initI18n, setLang, getLang, onLang, LANGS, t as tr } from './core/i18n.js';
import { setDynamic, BODY_MODE } from './char/body_mode.js';
import { SelfShadow } from './char/selfshadow.js';
const _auxHid = [];
import { Post } from './fx/post.js';
import { VFX } from './fx/vfx.js';
import { Input } from './game/input.js';
import { AudioSys } from './game/audio.js';
import { Hud, showPanel, shown, $ } from './game/hud.js';
import { UiNav } from './game/uinav.js';
import { Lobby } from './game/lobby.js';
import { CharacterStudio } from './game/character_studio.js';
import { loadSel, Custom, lookOf, DEFAULT_SEL } from './game/custom.js';
import { DuelMode } from './game/duels.js';
import { SkirmishMode } from './game/skirmish.js';
import { GameCamera } from './game/camera.js';
import { Player } from './game/player.js';
import { prewarmAndroid } from './char/android.js';
import { PlanarReflection } from './world/stage1.js';
import { Flow, DISTRICTS_READY } from './game/flow.js';
import { FACE } from './char/face_tex.js';
import { Companion } from './char/companion.js';
import { spawnEnemy } from './game/enemies.js';
import { Director } from './game/director.js';
import { Meta } from './game/meta.js';
import { RivalBoss } from './game/boss_rival.js';
import { HUD_PORTRAIT, ULT_PORTRAIT, configurePortraitCamera, posePortrait, withPortraitPose, portraitLight, cutinCamera } from './game/portrait_pose.js';
import { compileClip } from './char/anim.js';
import { POSE_STAND, POSE_READY } from './char/clips_heroine.js';

// pr: pixel-ratio cap; refl: mirror-pass size (0 = off), reflEvery: frames between mirror refreshes; msaa: samples (WebGL2);
// fxaa: final edge pass (true | 'gl1' = only where MSAA is unavailable), sharp: detail sharpening in that pass.
// The world kit reads the preset name too (texture sizes, light count, rain density): see QTAB in world/realkit.js.
const QUAL = {
  ultra: { label: '最高', pr: 2.0, refl: 1.0, reflEvery: 1, ghosts: 4, msaa: 4, fxaa: true, sharp: 0.3, self: 2048 },
  high: { label: '高', pr: 1.5, refl: 0.5, reflEvery: 2, ghosts: 4, msaa: 4, fxaa: true, sharp: 0.22, self: 1024 },
  mid: { label: '中', pr: 1.25, refl: 0.33, reflEvery: 3, ghosts: 3, msaa: 2, fxaa: 'gl1', sharp: 0.15, self: 768 },
  low: { label: '低', pr: 1.0, refl: 0, reflEvery: 3, ghosts: 2, msaa: 2, fxaa: false, focus: 0 },      // (focus 0: the portrait focus of the lobby is left out)
};
const store = { get(k, d) { try { const v = localStorage.getItem('gessyoku.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('gessyoku.' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } } };
initI18n(store);                                   // the page's language: the saved choice, else the browser's (core/i18n.js)
setDynamic(store.get('dynamic', true) !== false);   // Dynamic Mode (char/body_mode.js); characters built from here on follow it
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

const G = {
  time: 0, rawTime: 0, timeScale: 1, slowT: 0, slowScale: 1, hitStopT: 0, impactT: 0,
  enemies: [], projectiles: [], tokens: { melee: 0, ranged: 0 }, tokenMax: { melee: 2, ranged: 2 },
  diff: { hp: 1, dmg: 1, aggro: 1, heal: 0.75, aura: 0.36, chip: 0.25, grace: 0.75, gap: 1.1, blind: 2.4, mercy: 1.2, keen: 0.36, keenAura: 0, name: 'normal' }, state: 'boot', cinematic: false, paused: false, pxScale: 600,
  stats: null, act: 1, checkpoint: null,
};
window.__G = G;
G.dir = new Director(G);          // who may attack, and when (director.js)

function progress(p, text) { const l = $('loading'); l.style.setProperty('--p', p); if (text) $('load-t').textContent = text; }

async function boot(hot) {
  progress(0.05, '月光を集めています…');
  try { await Promise.race([Promise.all([document.fonts.load('400 40px "Zen Antique"'), document.fonts.load('700 40px "Zen Kaku Gothic New"'), document.fonts.load('600 20px "Chakra Petch"'), document.fonts.load('400 40px "Dela Gothic One"'), document.fonts.load('700 20px "Chakra Petch"'), document.fonts.load('400 40px "Yuji Boku"')]), sleep(2200)]); } catch (e) { /* fonts optional */ }
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, stencil: true, powerPreference: 'high-performance' }); } catch (e) { $('load-t').textContent = 'この端末ではWebGLを開始できませんでした。別のブラウザでお試しください。'; return; }
  const isTouch = matchMedia('(pointer: coarse)').matches;
  if (isTouch) document.body.classList.add('touch');
  G.qname = store.get('quality', isTouch ? 'mid' : 'high'); if (!QUAL[G.qname]) G.qname = 'high';
  G.quality = QUAL[G.qname];
  G.renderer = renderer;
  renderer.autoClear = false;
  renderer.setPixelRatio(1);
  $('stage').appendChild(renderer.domElement);
  G.scene = new THREE.Scene();
  G.camera = new THREE.PerspectiveCamera(52, 1, 0.08, 2000);
  G.camera.layers.enable(1);
  G.post = new Post(renderer); G.post.setQuality(G.quality);
  G.refl = new PlanarReflection(renderer, G.quality.refl || 0.33);
  G.refl.enabled = G.quality.refl > 0;
  G.vfx = new VFX(G.scene);
  G.audio = new AudioSys(); G.audio.vol = store.get('vol', 0.8);
  G.hud = new Hud(G);
  G.meta = new Meta(G, store);      // records, bond and fixed base combat values
  G.vfx.onGlint = (pos, lead, tag) => { G.hud.cue(pos, lead, tag); if (G.player) G.player.onCue(lead, tag); };      // (the player keeps count of glints: a keen blade wants one press for each)
  G.input = new Input(renderer.domElement);
  if (isTouch) G.input.touch = true;
  G.cam = new GameCamera(G.camera);
  resize();
  window.addEventListener('resize', resize); window.addEventListener('resize', () => G.fitModes && G.fitModes());
  await sleep(30);
  progress(0.2, '東京を封鎖しています…');
  G.flow = new Flow(G);
  await sleep(30);
  G.flow.loadStage(1);
  progress(0.4, '剣姫を編成中…');
  await sleep(40);
  G.player = new Player(G);
  G.player.h.jiggleGain = G.jiggle;
  G.player.place(0, 0, 0);
  G.companion = new Companion(G.scene);
  // target marker on the ground
  G.reticle = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 48, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: GU.uTime }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; uniform float uTime; varying vec2 vP; void main(){ float a = atan(vP.y, vP.x); float seg = step(0.35, fract(a * 1.2732 + uTime * 0.5)); gl_FragColor = vec4(vec3(1.3, 0.5, 0.9) * seg * 1.3, 1.0); }' }));
  G.reticle.rotation.x = -Math.PI / 2; G.reticle.layers.set(1); G.reticle.visible = false; G.scene.add(G.reticle);
  progress(0.72, '決闘の舞台を準備しています…');
  await sleep(40);
  prewarmAndroid();
  progress(0.88, '光刃を点火…');
  await sleep(30);
  G.duels = new DuelMode(G);
  G.skirmish = new SkirmishMode(G);
  G.lobby = new Lobby(G);
  G.studio = new CharacterStudio(G);
  G.custom = new Custom(G, store);
  G.custom.onClose = () => showModes(true);
  wireUI();
  renderPortraits();
  // compile shaders with one hidden frame
  G.flow.titleScene();
  frame(performance.now());
  progress(1, '出撃準備完了');
  await sleep(350);
  $('loading').classList.add('out');
  setTimeout(() => $('loading').classList.add('hidden'), 900);
  $('splash').classList.remove('hidden');
  G.state = 'title';
  G.refreshTitle();
  if (hot && hot.act > 1) G.resumeAct = hot.act;
  $('splash-go').textContent = isTouch ? '画面をタップ' : 'クリック、またはキーを押す';
  $('title-foot').innerHTML = isTouch ? '<b>左</b>：移動　<b>右</b>：視点　ボタンで斬撃・回避・受け流し' : '<b>WASD</b> 移動　<b>J/左クリック</b> 斬撃　<b>SPACE</b> 回避　<b>K/右クリック</b> 受け流し　<b>E</b> 朧一閃　<b>Q</b> 奥義';
  if (location.hash === '#viewer') { G.flow.enterLobby(true); G.flow.openViewer(); }
  if (location.hash === '#studio') { G.flow.enterLobby(true); G.studio.open(); }
  if (location.hash === '#lobby') G.flow.enterLobby(true);
  if (location.hash === '#duels') { G.flow.enterLobby(true); G.duels.open(); }
  if (location.hash === '#skirmish') { G.flow.enterLobby(true); G.skirmish.open(); }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  G.w = w; G.h = h;
  const pr = Math.min(window.devicePixelRatio || 1, G.quality.pr);
  G.renderer.setSize(w, h, false);
  G.renderer.domElement.style.width = w + 'px'; G.renderer.domElement.style.height = h + 'px';
  G.renderer.setPixelRatio(pr);
  G.renderer.setSize(w, h, false);
  G.post.setSize(w, h, pr);
  if (G.refl) G.refl.setSize(G.post.w, G.post.h);
  G.camera.aspect = w / h; G.camera.updateProjectionMatrix();
  G.pr = pr;
}

// ------------------------------------------------------------------ services
// Difficulty. Enemies and bosses are tuned at 'normal' and read these, never write them:
//   hp    multiplies enemy / boss health           dmg  multiplies every enemy blow and shot
//   aggro quickens enemies (divide cool-downs and idle gaps by it; 1.3 = a quarter less waiting)
//   heal  multiplies what she gets back between waves and before a boss
//   aura  seconds after a parry during which following blows are turned aside without a new press (bursts, volleys)
//   chip  share of a blow that gets through a held guard
//   grace seconds after a parry during which one more blow, unanswered, is caught on the blade (chip) instead of landing
// gap / blind / mercy: the crowd's manners (director.js) — seconds between one attack starting and the next, how much longer an attack
// from out of sight has to wait, how long everybody holds off after she is hit.
// keen / keenAura: the last duel. Her sister's blade is turned only by the press that answers its glint, each cut its own (player.js
// KEEN_LOCK). keen: how long before the cut that press may come (the glint is 0.35 ahead: at hard a press made with the flash itself is
// too soon). keenAura: how long the afterglow of a parry still helps against her — only on the easy setting.
const DIFFS = {
  easy: { label: '月見（易）', hp: 0.8, dmg: 0.7, aggro: 0.8, heal: 1.2, aura: 0.62, chip: 0.15, grace: 1.0, gap: 1.5, blind: 4.0, mercy: 1.8, keen: 0.4, keenAura: 0.32 },
  normal: { label: '剣姫（標準）', hp: 1, dmg: 1, aggro: 1, heal: 0.75, aura: 0.36, chip: 0.25, grace: 0.75, gap: 1.1, blind: 2.4, mercy: 1.2, keen: 0.36, keenAura: 0 },
  hard: { label: '修羅（難）', hp: 1.25, dmg: 1.35, aggro: 1.3, heal: 0.4, aura: 0.24, chip: 0.4, grace: 0, gap: 0.7, blind: 1.2, mercy: 0.7, keen: 0.26, keenAura: 0 },
};
G.setDiff = (k) => { const d = DIFFS[k] || DIFFS.normal; G.diff = Object.assign({}, d, { name: DIFFS[k] ? k : 'normal' }); };
G.setDiff(store.get('diff', 'normal'));
// progress: the act she last reached is remembered, and the title offers to go on from there
G.saveAct = (n) => { store.set('act', n >= 2 && n <= 5 ? n : 1); G.markProg('reach', n); };
// How far the story has been taken, ever: reach — the furthest act entered; boss — the furthest act whose keeper was met;
// clear — the furthest act won. (The act to go on from, above, goes back to 1 after the ending; this never goes back.)
// The story's chooser offers every place this covers. An older save had only the act to go on from: what lies before it counts.
G.prog = (() => {
  const p = Object.assign({ reach: 1, boss: 0, clear: 0 }, store.get('prog', {})), a = +store.get('act', 1) || 1;
  for (const k of ['reach', 'boss', 'clear']) p[k] = Math.max(0, Math.min(5, p[k] | 0));
  p.reach = Math.max(1, p.reach, a); p.boss = Math.max(p.boss, a - 1); p.clear = Math.max(p.clear, a - 1);
  return p;
})();
G.markProg = (k, n) => { n |= 0; if (G.mode || !(n >= 1 && n <= 5) || G.prog[k] >= n) return; G.prog[k] = n; if (k !== 'reach') G.prog.reach = Math.max(G.prog.reach, n); if (k === 'clear') G.prog.boss = Math.max(G.prog.boss, n); store.set('prog', G.prog); };
G.sceneOpen = (act, from) => !!store.get('skip', false) || (from === 'boss' ? act <= G.prog.boss : act <= G.prog.reach);
G.refreshTitle = () => {
  const a = +store.get('act', 1), cont = a >= 2 && a <= 5;
  G.resumeAct = cont ? a : 0;
  if (G.lobby && G.meta) G.lobby.draw();      // (the lobby's plates show the rest: lobby.js)
};
G.tutDone = !!store.get('tut', false);
G.markTut = () => { G.tutDone = true; store.set('tut', true); };
G.jiggle = store.get('jiggle', 1);
// (under review: how large the heroine's eyes are — across, up; 1 = as they were)
const EYE_SIZES = { 0: [1, 1], s96: [.96, .96], s93: [.93, .93], s90: [.9, .9], h93: [1, .93] };
G.eyeKey = store.get('eyeSize', 0); if (!EYE_SIZES[G.eyeKey]) G.eyeKey = 0;
G.eyeSize = EYE_SIZES[G.eyeKey];
G.setEyeSize = (k) => { if (!EYE_SIZES[k]) return; G.eyeKey = k; G.eyeSize = EYE_SIZES[k]; store.set('eyeSize', k); if (G.player) G.player.h.setEyeSize(G.eyeSize[0], G.eyeSize[1]); };
// the player's chosen look (customiser); a new player starts in START_LOOK (palettes.js), and 「初期の姿に戻す」 puts it back
// (Alpha: her look is what キャラクター調整 holds — game/custom.js; the first game's wardrobe and studio are not offered)
G.sel = loadSel(store);
G.look = lookOf(G.sel);
G.dynamic = store.get('dynamic', true) !== false;
G.setDynamic = (on) => { G.dynamic = !!on; store.set('dynamic', G.dynamic); setDynamic(G.dynamic); document.body.classList.toggle('dyn-off', !G.dynamic); };
document.body.classList.toggle('dyn-off', !G.dynamic);
G.t = tr; G.setLang = setLang; G.getLang = getLang; G.bodyMode = BODY_MODE;
G.lab = { trunkOf, frameBodyGeometry, heroineBodyGeometry, RIVAL_SHAPE, setNewFigure, ensureModelArt, modelArtCount, studioShot, URBAN, paintUrbanLive, setUrbanPhoto, keyVisualsLeft,
  keyVisuals() { let k, n = 0; while ((k = keyVisualStep(G))) { n++; if (G.stage && G.stage.kvRefresh) G.stage.kvRefresh(k); } return n; },
  // one of Mikage's two retainers stands where Kaguya stands in the lobby, to be looked at ('hibana' | 'hozuki' | nothing: she leaves)
  retainer(kind, clip, yaw = 0) {
    if (this.ret) { if (this.ret.forms) this.ret.forms.dispose(); this.ret.dispose(); this.ret = null; this.retTick = null; }
    G.player.h.setVisible(!kind); if (G.companion) G.companion.setVisible(!kind);
    if (!kind) return null;
    const m = this.ret = new (kind === 'hozuki' ? HozukiModel : HibanaModel)(G.scene, { faceRes: 1024, lite: this.retLite, shape: this.retShape }), pos = G.player.pos.clone();      // (to compare — retLite: true / false forces the coarse or the full build; retShape: another build, e.g. { thigh: 0.8 })
    m.anim.play(clip || (kind === 'hozuki' ? 'hzStand' : 'hbEasy'), { blend: 0, force: true });
    this.retTick = (dt) => { G.player.h.setVisible(false); if (G.companion) G.companion.setVisible(false); m.place(pos, G.player.yaw + yaw); m.pose(dt); m.h.update(dt, pos.y); if (m.forms) m.forms.update(dt); };
    return m;
  },
  // her later forms, on the one standing there (0 | 1 | 2)
  retForm(n) { const m = this.ret; if (!m) return -1; if (!m.forms) m.forms = new DuelForms({ h: m.h, m, G, pos: G.player.pos, alive: true }, m instanceof HozukiModel ? 'oni' : 'neon'); m.forms.setPhase(n); return m.forms.phase; } };      // (measuring and comparing, from the console and the headless checks)
G.setJiggle = (v) => { G.jiggle = v; store.set('jiggle', v); if (G.player) G.player.h.jiggleGain = v; for (const e of G.enemies) if (e.h && e.h.jiggles) e.h.jiggleGain = v; };
G.hitStop = (d) => { G.hitStopT = Math.max(G.hitStopT, d); };
G.slowMo = (scale, dur) => { G.slowScale = scale; G.slowT = dur; };
G.canUlt = () => G.state === 'play' && !G.cinematic && G.enemies.some((e) => e.alive);
G.onEnemyKilled = (e) => { if (G.stats) G.stats.kills++; G.player.gainUlt(e.isBoss ? 0 : 4); if (G.meta && G.state === 'play') G.meta.onKill(e); if (G.flow) G.flow.onKill(e); };
G.onPlayerDead = () => { if (G.flow) G.flow.onPlayerDead(); };
G.collidePlayer = (p) => {
  const st = G.stage;
  for (const e of G.enemies) {
    if (!e.alive || !e.hittable) continue;
    if (p.state === 'dodge' && !e.isBoss) continue;
    if (p.state === 'skill') continue;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz), R = e.radius * (e.isBoss ? 0.85 : 1) + 0.36;
    if (d < R && d > 1e-4) { p.pos.x = e.pos.x + dx / d * R; p.pos.z = e.pos.z + dz / d * R; }
  }
  const dx = p.pos.x - st.cx, dz = p.pos.z - st.cz, d = Math.hypot(dx, dz), R = st.arena - 0.45;
  if (d > R) { p.pos.x = st.cx + dx / d * R; p.pos.z = st.cz + dz / d * R; }
};
G.spawnBolt = (pos, dir, speed, dmg, owner, color, o = {}) => {
  G.projectiles.push({ pos: pos.clone(), vel: dir.clone().multiplyScalar(speed), speed, dmg, shooter: owner, owner: 'enemy', color, life: o.life || 3, cuttable: true, homing: o.homing || 0, size: o.size || 0.26, dead: false, t: 0 });
};
G.spawnCrescent = (pos, yaw, dmg, o = {}) => {
  const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const col = o.color || [0.75, 0.45, 1.0];
  const arc = G.vfx.arc(pos, new THREE.Vector3(0, 1, 0), dir, o.radius || 1.9, col, o.life || 0.8, 1.7);
  arc.vel = dir.clone().multiplyScalar(o.speed || 21);
  G.projectiles.push({ pos: pos.clone(), vel: dir.clone().multiplyScalar(o.speed || 21), speed: o.speed || 21, dmg, owner: o.owner || 'player', shooter: o.shooter || null, color: col, life: o.life || 0.8, pierce: true, wide: o.radius || 1.9, crescent: true, hitSet: new Set(), dead: false, t: 0, size: 0.4, cuttable: false });
};

function updateProjectiles(dt) {
  const P = G.projectiles, p = G.player;
  for (let i = P.length - 1; i >= 0; i--) {
    const b = P[i];
    b.t += dt; b.life -= dt;
    if (b.homing && b.owner === 'enemy') {
      _v.set(p.pos.x, p.pos.y + 1.1, p.pos.z).sub(b.pos).normalize();
      _v2.copy(b.vel).normalize().lerp(_v, Math.min(1, b.homing * dt)).normalize();
      b.vel.copy(_v2).multiplyScalar(b.speed);
    }
    b.pos.addScaledVector(b.vel, dt);
    if (!b.crescent) {
      _v.copy(b.vel).normalize();
      _v2.copy(b.pos).addScaledVector(_v, -Math.min(1.4, b.speed * 0.06));
      G.vfx.beam(_v2, b.pos, b.size, b.color, 1);
      if (b.homing) G.vfx.glow(b.pos, b.size * 2.4, b.color.map((c) => c * 1.5), 0.06);
    }
    const st = G.stage;
    if (b.life <= 0 || Math.hypot(b.pos.x - st.cx, b.pos.z - st.cz) > st.arena + 14 || b.pos.y < st.groundY - 0.2) b.dead = true;
    // slow shots (drone orbs, crescent waves) glint when they come within parry reach
    if (!b.dead && b.owner === 'enemy' && !b.cued && b.speed < 16) {
      const dd = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) - (b.wide || 0.55);
      if (dd < b.speed * 0.4) { b.cued = true; G.vfx.glint(b.pos, Math.max(0.15, dd / b.speed)); G.audio.sfx('glint', 0.7, 1.12); }
    }
    if (!b.dead && b.owner === 'enemy' && !b.hitP) {   // a wave that has already struck her passes on without striking again
      const dx = b.pos.x - p.hitPos.x, dz = b.pos.z - p.hitPos.z;
      if (Math.hypot(dx, dz) < (b.wide || 0.55) + b.size * 0.5 && Math.abs(b.pos.y - (p.pos.y + 1.0)) < 1.3) {
        _v.copy(b.pos).addScaledVector(b.vel, -0.05);
        const r = p.tryHit({ dmg: b.dmg, from: _v, projectile: b, owner: b.shooter, knock: 3.5 });
        if (r === 'parried') {
          // send it back
          b.owner = 'player'; b.dmg *= 3.2; b.reflected = true; b.color = [0.9, 0.55, 1.6]; b.speed *= 1.7; b.homing = 0; b.life = 2.5;
          const s = b.shooter;
          if (s && s.alive) _v.set(s.pos.x, s.pos.y + (s.hitHeight || 1.1), s.pos.z).sub(b.pos).normalize(); else _v.copy(b.vel).normalize().negate();
          b.vel.copy(_v).multiplyScalar(b.speed);
          if (b.crescent) b.dead = true;
        } else if (r === 'hit' || r === 'blocked') { if (!b.crescent) b.dead = true; else if (!b.hitP) b.hitP = true; G.vfx.sparks(b.pos, _v.set(0, 1, 0), 8, { speed: 5, color: b.color.map((c) => c * 1.5) }); }
      }
    } else if (!b.dead && b.owner === 'player') {
      for (const e of G.enemies) {
        if (!e.alive || !e.hittable) continue;
        if (b.hitSet && b.hitSet.has(e)) continue;
        const dx = b.pos.x - e.pos.x, dz = b.pos.z - e.pos.z;
        if (Math.hypot(dx, dz) < e.radius + (b.wide || 0.45)) {
          const res = e.takeHit({ dmg: b.dmg, from: _v.copy(b.pos).addScaledVector(b.vel, -0.1), poise: (b.reflected ? 30 : 22) / (b.reflected && e.poiseMul ? e.poiseMul : 1), heavy: true });
          if (res !== 'none') {
            _v.set(e.pos.x, e.pos.y + (e.hitHeight || 1.1), e.pos.z);
            G.vfx.sparks(_v, _v2.set(0, 1, 0), 14, { speed: 9, color: [1.9, 1.1, 3.0] }); G.vfx.flare(_v, 2, [2.2, 1.6, 3.0], 0.12);
            G.audio.sfx('hitBig', 0.8); G.cam.shake(0.25); G.hitStop(0.04);
            if (res !== 'blocked') { G.hud.hit(1); p.gainUlt(2.5); }
          }
          if (b.pierce) b.hitSet.add(e); else { b.dead = true; break; }
        }
      }
    }
    if (b.dead) P.splice(i, 1);
  }
}

// in a crowd the camera stands back a little (up to 1.5 m with six or more machines close by), so more of the ring is in the picture
function crowdBack() {
  const p = G.player; let n = 0;
  for (const e of G.enemies) if (e.alive && !e.isBoss && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 9.5) n++;
  return Math.min(1.5, Math.max(0, n - 2) * 0.38);
}
function separateEnemies() {
  const E = G.enemies;
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
    const a = E[i], b = E[j];
    if (!a.alive || !b.alive) continue;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), R = a.radius + b.radius + 0.25;
    if (d < R && d > 1e-4) { const k = (R - d) / d * 0.5, wa = a.isBoss ? 0 : b.isBoss ? 2 : 1, wb = b.isBoss ? 0 : a.isBoss ? 2 : 1; a.pos.x -= dx * k * wa; a.pos.z -= dz * k * wa; b.pos.x += dx * k * wb; b.pos.z += dz * k * wb; }
  }
}

// ------------------------------------------------------------------ main loop
let last = 0, fAcc = 0, fN = 0, drsT = 0;
function frame(now) {
  if (!frame.started) { frame.started = true; last = now; requestAnimationFrame(frame); }
  else requestAnimationFrame(frame);
  let raw = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;
  if (G.fixedDt) raw = G.fixedDt;
  const inp = G.input, post = G.post, pu = post.u;
  inp.poll(raw); G.rawDt = raw;
  if (shown('splash') && inp.anyPress && G.state === 'title' && !$('splash').classList.contains('out')) { G.flow.enterLobby(); inp.flush(); }      // (a pad button, a key: the title lets her in)
  if (G.nav && G.nav.update(raw)) inp.flush();      // (a pad press that worked a menu is not also a dodge)
  if (G.bot) bot(raw);
  if (G.dbgHook) G.dbgHook();
  if (inp.b.pause.pressed) uiBack();
  if (G.paused && !shown('p-pause')) togglePause(false);      // (a pause is only ever one that can be seen — and left)
  if (G.paused) { inp.flush(); render(raw); return; }
  G.rawTime += raw;
  // time scaling
  if (G.slowT > 0) { G.slowT -= raw; G.timeScale += (G.slowScale - G.timeScale) * Math.min(1, raw * 14); } else G.timeScale += (1 - G.timeScale) * Math.min(1, raw * 5);
  let dt = raw * G.timeScale;
  let frozen = false;
  if (G.hitStopT > 0) { G.hitStopT -= raw; dt = raw * 0.02; frozen = true; }
  if (G.worldFreeze) dt = 0;
  G.time += dt; G.dt = dt;
  GU.uTime.value = G.rawTime;
  if (G.state !== frame.st) { frame.st = G.state; document.body.classList.toggle('playing', G.state === 'play'); }      // (the page knows when a fight is on: the top-right bar makes room for the pause button)
  // flow / scripted events use unscaled time
  if (G.duels) G.duels.update(raw);
  if (G.skirmish) G.skirmish.update(raw);
  G.flow.update(raw, dt);
  if (G.studio) G.studio.update(raw);
  if (G.state === 'play' || G.state === 'title' || G.state === 'viewer') {
    const p = G.player;
    // the heroine keeps most of her speed while the world is slowed (月影)
    const pdt = frozen ? dt : (G.worldFreeze ? raw : raw * Math.min(1, G.timeScale * (G.timeScale < 0.95 ? 3.4 : 1)));
    p.update(G.playerFrozen ? 0 : pdt, raw);
    p.drawFx(raw);
    if (G.state === 'play') G.dir.update(dt);
    G.meta.update(raw);
    if (G.state === 'title' && G.lobby) G.lobby.update(raw);
    if (G.custom && G.custom.on) G.custom.update(raw);
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      e.update(dt);
      if (e.drawFx) e.drawFx(raw);
      if (e.remove) { e.dispose(); G.enemies.splice(i, 1); }
    }
    separateEnemies();
    updateProjectiles(dt);
    G.companion.update(raw, p, G.camera);
    // lock-on marker + target health
    const tg = G.state === 'play' && !G.cinematic ? (p.target && p.target.alive ? p.target : p.pickTarget(p.yaw, 9, 1.4)) : null;
    if (tg && !tg.isBoss) { G.reticle.visible = true; G.reticle.position.set(tg.pos.x, tg.pos.y + 0.03, tg.pos.z); G.reticle.scale.setScalar(tg.radius + 0.35); } else G.reticle.visible = false;
    G.curTarget = tg;
  }
  if (G.stage && G.stage.update) G.stage.update(dt, G.rawTime);
  // camera focus
  const cam = G.cam;
  if (G.state === 'play' && !G.cinematic) {
    let f = G.flow.boss && G.flow.boss.alive ? G.flow.boss : (G.player.target && G.player.target.alive ? G.player.target : G.player.pickTarget(G.player.yaw, 12, Math.PI));
    if (f) { cam.focus = cam.focus || new THREE.Vector3(); cam.focus.lerp(f.pos, cam.focusW > 0.01 ? Math.min(1, raw * 6) : 1); cam.focusW += ((f.isBoss ? 0.9 : 0.55) - cam.focusW) * Math.min(1, raw * 3); cam.distT = f.dragonActive ? 11.6 : f.isBoss ? (f.kind === 'tank' ? 8.0 : 5.2) : 4.7 + crowdBack(); }
    else { cam.focusW += (0 - cam.focusW) * Math.min(1, raw * 3); cam.distT = 4.1; }
  }
  cam.update(dt, raw, G.player, G.state === 'play' && !G.cinematic ? inp : null, G);
  G.camera.updateMatrixWorld();
  G.pxScale = post.h / (2 * Math.tan(G.camera.fov * Math.PI / 360));
  G.vfx.update(frozen ? raw * 0.3 : (G.worldFreeze ? raw : dt), G.time, G.camera, G.stage ? G.stage.groundY : 0, G.pxScale);
  G.hud.update(raw, G.camera, G.w, G.h);
  if (G.lab.retTick) G.lab.retTick(dt);
  if (G.audio.frame) G.audio.frame(G, raw);   // adaptive audio reads the game state once a frame (stage, fight, boss phase, slow motion)
  G.hud.target(G.state === 'play' ? G.curTarget : null, G.camera, G.w, G.h);
  // post fx decay
  pu.uCA.value = Math.max(G.timeScale < 0.9 ? 0.012 : 0, pu.uCA.value - raw * 0.12);
  pu.uRadial.value = Math.max(0, pu.uRadial.value - raw * 3.2);
  pu.uFlash.value.w = Math.max(0, pu.uFlash.value.w - raw * 2.6);
  if (G.impactT > 0) { G.impactT -= raw; if (G.impactT <= 0) pu.uImpact.value = 0; }
  pu.uMono.value += ((G.timeScale < 0.9 && !G.cinematic ? 0.55 : 0) - pu.uMono.value) * Math.min(1, raw * 8);
  pu.uTint.value.set(1, 1, 1).lerp(_v.set(0.86, 0.82, 1.18), pu.uMono.value);
  inp.flush();
  render(raw);
  // dynamic resolution
  fAcc += raw; fN++; drsT += raw;
  if (drsT > 1.2 && !G.noDRS) {
    const avg = fAcc / fN; fAcc = 0; fN = 0; drsT = 0;
    if (avg > 1 / 44 && post.scale > 0.55) post.setScale(Math.max(0.55, post.scale - 0.1));
    else if (avg < 1 / 57 && post.scale < 1) post.setScale(Math.min(1, post.scale + 0.05));
    if (G.refl) G.refl.setSize(post.w, post.h);
  }
}
// test-only autopilot (enabled from the console with __G.bot = true)
function bot(dt) {
  const inp = G.input, p = G.player;
  if (G.state !== 'play') return;
  bot.t = (bot.t || 0) + dt;
  const e = p.pickTarget(p.yaw, 60, Math.PI);
  inp.move.x = 0; inp.move.y = 0;
  if (e) {
    const fy = G.cam.forwardYaw, want = Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z), rel = want - fy;
    const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - e.radius;
    if (d > 2.2) { inp.move.x = -Math.sin(rel); inp.move.y = -Math.cos(rel); }
    const ph = Math.floor(bot.t * 7) % 2;
    if (d < 3.4) { if (ph !== bot.ph) inp._set('attack', 'bot', ph === 1); }
    else inp._set('attack', 'bot', false);
    bot.ph = ph;
    if (Math.random() < dt * (G.botDodge || 0.5)) { inp._set('dodge', 'bot', true); setTimeout(() => inp._set('dodge', 'bot', false), 60); }
    if (p.skillCD <= 0 && d > 4 && Math.random() < dt * 2) { inp._set('skill', 'bot', true); setTimeout(() => inp._set('skill', 'bot', false), 60); }
    if (p.ult >= p.ultMax && Math.random() < dt * 2) { inp._set('ult', 'bot', true); setTimeout(() => inp._set('ult', 'bot', false), 60); }
    if (G.hud.promptOn) inp._set('attack', 'bot', ph === 1);
  }
  if (G.botGod) p.hp = Math.max(p.hp, 400);
}
function render(raw) {
  if (G.noRender) return;
  // while the cut-in is up the world under it is frozen and hidden: only her portrait is drawn (its last frame stays on screen)
  if (G.cutinOn && G.state === 'play' && document.getElementById('cutin').classList.contains('show')) { try { cutinLive(); return; } catch (e) { console.warn('live cut-in failed', e); G.cutinOn = false; } }
  const st = G.stage;
  if (st && st.setReflection) {
    // the mirror pass is refreshed every other frame (every third on medium); its projection matrix is kept with it
    render.n = (render.n || 0) + 1;
    if (G.refl.enabled && (render.n % (G.quality.reflEvery || 3) === 0 || !G.refl.fresh)) {
      // the reflection is drawn without the characters' outlines and ground shadows: two full draws of every toon mesh saved
      for (const m of TOON_AUX) if (m.visible) { m.visible = false; _auxHid.push(m); }
      G.refl.render(G.scene, G.camera, st.groundY); G.refl.fresh = true;
      for (const m of _auxHid) m.visible = true; _auxHid.length = 0;
    }
    st.setReflection(G.refl);
  }
  // her own shadow on herself (selfshadow.js): drawn from the key light every frame she is on screen
  const sz = G.quality.self || 0;
  if (sz && G.player && G.player.h.group.visible) {
    if (!G.self || G.self.size !== sz) { if (G.self) G.self.dispose(); G.self = new SelfShadow(G.renderer, sz); }
    G.player.rig.b('hips').getWorldPosition(_selfC); _selfC.y += 0.05;
    G.self.render(G.scene, G.player.h, _selfC);
  } else if (G.self) G.self.off();
  // ink lines keep their weight on the screen whatever the lens (toon.js uOutlineK): full width at the fight's 43 degrees and wider
  GU.uOutlineK.value = Math.min(1, Math.max(0.5, Math.tan(G.camera.fov * Math.PI / 360) / 0.394));
  // portrait focus: on the title, in the lobby and in the viewer the street behind her goes out of focus (post.js)
  const pf = G.post.portrait || (G.post.portrait = { blur: 0, split: portraitSplit });
  const want = G.quality.focus === 0 ? 0 : (G.state === 'title' || G.state === 'viewer') && G.player.h.group.visible ? (G.focusBlur !== undefined ? G.focusBlur : 12) : 0;
  pf.blur += (want - pf.blur) * Math.min(1, raw * 4); if (Math.abs(want - pf.blur) < 0.02) pf.blur = want;
  G.post.render(G.scene, G.camera, G.rawTime);
}
const _selfC = new THREE.Vector3();
// post.js portrait: 0 — her (and her companion) out of the picture; 1 — only them in it; 2 — as it was
const _pfHid = [];
let _pfC = true, _pfH = true;
function portraitSplit(k) {
  const h = G.player.h, c = G.companion;
  // (she is put back as she WAS: the focus takes a second to fade when the lobby is left, and while it faded this used to
  //  show her again on a screen that had just hidden her — she stood behind the knight on the 1 vs 1 page)
  if (k === 0) { _pfH = h.group.visible; h.setVisible(false); if (c && c.group) { _pfC = c.group.visible; c.group.visible = false; } return; }
  if (k === 1) {
    h.setVisible(_pfH); if (c && c.group) c.group.visible = _pfC;
    const keep = new Set([h.group]); for (const s of h.softs) keep.add(s.mesh); if (c && c.group) keep.add(c.group);
    for (const o of G.scene.children) if (o.visible && !keep.has(o)) { o.visible = false; _pfHid.push(o); }
    return;
  }
  for (const o of _pfHid) o.visible = true; _pfHid.length = 0;
}

// ------------------------------------------------------------------ UI
// Panels that take the screen from the fight (a boon to choose, a tally, the armoury). While one is open nothing is paused:
// there is nothing to pause, and a pause that started under it could not be seen — and would freeze the flow that closes it.
const MODALS = ['p-boon', 'p-endless', 'p-over', 'p-result', 'p-shop'];
const modalOpen = () => MODALS.some(shown) || !!G.duels?.visible || !!G.skirmish?.visible;
function togglePause(force, why) {
  const on = force !== undefined ? force : !G.paused;
  if (on && (G.state !== 'play' || modalOpen())) return;
  G.paused = on; showPanel('p-pause', on);
  $('pz-note').textContent = on && why ? why : '';
  if (!on) { showPanel('p-opt', false); showPanel('p-how', false); }
  $('pz-skip').classList.toggle('hidden', !(G.flow && G.flow.tutActive));
  if (on) { G.input.exitLock(); G.audio.duck(0.12); } else G.audio.duck(G.audio.songName === 'title' ? 0.55 : 0.42);
}
// Esc / P / the pad's start button: whatever lies on top closes; with nothing open, the fight pauses
function uiBack() {
  if (!$('tb-lang-menu').classList.contains('hidden')) { $('tb-lang-menu').classList.add('hidden'); return; }
  if (G.custom && G.custom.on) { G.custom.close(); return; }
  if (G.studio && G.studio.isOpen) { G.studio.close(); return; }
  for (const id of ['p-how', 'p-opt', 'p-story']) if (shown(id)) { showPanel(id, false); G.audio.sfx('ui'); return; }
  if (shown('p-gift')) { showPanel('p-gift', false); return; }
  if (G.state === 'title' && $('title').classList.contains('bare')) { G.lobby.bare(false); return; }
  if (shown('p-shop')) { G.meta.closeShop(); G.audio.sfx('ui'); return; }
  if (G.duels?.visible) { G.duels.back(); return; }
  if (G.skirmish?.visible) { G.skirmish.back(); return; }
  if (G.paused) { togglePause(false); return; }
  if (G.state === 'viewer') { G.flow.closeViewer(); G.audio.sfx('ui'); return; }
  if (G.state === 'play') togglePause(true);
}
// the lobby's four buttons (they stand there from the moment the lobby opens: no button comes before them)
function showModes(on) {
  $('lb-modes').classList.toggle('hidden', !on);
  $('title').classList.toggle('modes', on);
  if (on && G.fitModes) G.fitModes();
}
// The last guard of those four: no label is ever cut short. Where a label — in the language now showing — is wider than its
// button leaves it, all four are set smaller together; where a small line does not fit, the small lines are left out.
function fitModes() {
  // (a14: the deck's rows are of different sizes, so each row is fitted by itself — the two tiles together, to stay a pair)
  const row = $('lb-modes'), T = $('title'); if (!row || row.classList.contains('hidden') || T.classList.contains('hidden')) return;
  for (const group of [['.md.main'], ['.md.tile'], ['.md.dress']]) {
    const btns = [...row.querySelectorAll(group[0])]; if (!btns.length) continue;
    const labels = btns.map((b) => b.querySelector('span')), subs = btns.map((b) => b.querySelector('small')).filter(Boolean);
    for (const b of btns) b.classList.remove('nosub'); for (const l of labels) l.style.fontSize = '';
    if (subs.some((m) => m.offsetParent && m.scrollWidth > m.clientWidth + 0.5)) for (const b of btns) b.classList.add('nosub');
    let k = 1; for (const l of labels) if (l.scrollWidth > l.clientWidth + 0.5) k = Math.min(k, l.clientWidth / l.scrollWidth);
    if (k < 1) { const f = parseFloat(getComputedStyle(labels[0]).fontSize) * k * 0.98; for (const l of labels) l.style.fontSize = f.toFixed(1) + 'px'; }
  }
}
let fitT = 0; G.fitModes = () => { clearTimeout(fitT); fitT = setTimeout(fitModes, 70); };      // (after the page has put the words in their language)
function chips(el, items, cur, onPick) {
  el.innerHTML = '';
  for (const [k, label] of items) { const b = document.createElement('button'); b.className = 'chip' + (k === cur ? ' on' : ''); b.textContent = label; b.addEventListener('click', () => { onPick(k); if (b.isConnected) { for (const c of el.children) c.classList.remove('on'); b.classList.add('on'); } G.audio.sfx('ui'); }); el.appendChild(b); }
}
function wireUI() {
  const A = G.audio;
  const click = (id, fn) => $(id).addEventListener('click', (e) => { A.init(); A.sfx('uiOk'); fn(e); });
  click('m-char', () => G.custom.open());
  click('m-start', () => openStory());
  click('m-duels', () => G.duels.open());
  click('m-skirmish', () => G.skirmish.open());
  click('m-tut', () => G.flow.startTraining());
  click('m-viewer', () => G.flow.openViewer());
  click('m-studio', () => G.studio.open());
  click('pz-skip', () => { togglePause(false); if (G.flow.tutUI && G.flow.tutUI.onSkip) G.flow.tutUI.onSkip(); });
  click('m-how', () => showPanel('p-how', true));
  click('m-opt', () => openOptions());
  click('pz-opt', () => openOptions());
  function openOptions() { $('opt-note').classList.remove('warn'); $('opt-note').textContent = ''; showPanel('p-opt', true); }
  // ストーリー: the lobby's first button opens this. From the start, from where it was left, or from any place already reached
  // (each act, and its keeper once she has been met). 場面スキップ — it used to stand in the options — opens the places not
  // reached yet as well.
  const SCENES = [[1, '渋谷', '土蜘蛛'], [2, '秋葉原', 'ヒバナ'], [3, '浅草', 'ホオズキ'], [4, '東京タワー', '八咫烏'], [5, '天ノ柱', 'ミカゲ']];
  function drawStory() {
    const cont = G.resumeAct >= 2, box = $('st-scenes'), P = G.prog; box.innerHTML = '';
    $('st-cont').classList.toggle('hidden', !cont); $('st-new').classList.toggle('sub', cont); $('st-main').classList.toggle('one', !cont);
    if (cont) $('st-cont-s').textContent = `第${G.resumeAct}幕「${SCENES[G.resumeAct - 1][1]}」の続きから`;
    for (const [act, name, keeper] of SCENES) {
      if (!DISTRICTS_READY && act >= 2 && act <= 4) continue;
      const row = document.createElement('div'); row.className = 'row';
      const head = document.createElement('span'); head.innerHTML = `<span>第${act}幕</span><b></b>`; head.querySelector('b').textContent = name;
      const cs = document.createElement('span'); cs.className = 'chips';
      for (const from of ['', 'boss']) {
        const b = document.createElement('button'); b.className = 'chip' + (from ? (act <= P.clear ? ' done' : '') : ''); b.disabled = !G.sceneOpen(act, from);
        b.textContent = from ? (act <= P.boss ? keeper : '番人') : 'はじめ';      // (a keeper not met yet keeps her name)
        b.addEventListener('click', () => { A.init(); A.sfx('uiOk'); showPanel('p-story', false); G.flow.jumpTo(act, from || undefined); });
        cs.appendChild(b);
      }
      row.append(head, cs); box.appendChild(row);
    }
    chips($('st-skip'), [[false, 'OFF'], [true, 'ON']], !!store.get('skip', false), (v) => { store.set('skip', !!v); drawStory(); });
  }
  function openStory() { drawStory(); showPanel('p-story', true); }
  click('st-cont', () => { showPanel('p-story', false); G.flow.startGame(G.resumeAct || 1); });
  click('st-new', () => { showPanel('p-story', false); store.set('act', 1); G.refreshTitle(); G.flow.startGame(1); });
  G.openStory = openStory;
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { showPanel(b.dataset.close, false); A.sfx('ui'); }));
  click('btn-pause', () => togglePause(true));
  click('pz-resume', () => togglePause(false));
  click('pz-how', () => showPanel('p-how', true));
  click('pz-title', () => { togglePause(false); G.flow.toTitle(); });
  click('m-endless', () => G.flow.startEndless());
  click('m-shop', () => G.duels.open('records'));
  click('m-cur', () => G.meta.openShop(null, 'feats'));
  click('m-feats', () => G.meta.openShop(null, 'feats'));
  click('m-news', () => G.meta.openShop(null, 'feats'));
  click('m-hide', () => G.lobby.bare(true));
  click('m-gift', () => G.lobby.gift());
  click('gift-take', () => G.lobby.giftTake());
  $('splash').addEventListener('pointerdown', () => { A.init(); if (G.state === 'title' && !$('splash').classList.contains('out')) G.flow.enterLobby(); });
  click('rs-shop', () => G.meta.openShop(() => G.flow.drawResultShards()));
  click('en-retry', () => G.flow.startEndless());
  click('en-shop', () => G.meta.openShop(() => G.flow.drawEndlessGoal()));
  click('en-title-b', () => G.flow.toTitle());
  click('ov-retry', () => G.flow.retry());
  click('ov-title', () => G.flow.toTitle());
  click('rs-next', () => { G.flow.resultNext = true; });
  click('v-back', () => G.flow.closeViewer());
  // ---- customiser (lives in the viewer)
  click('m-custom', () => { G.flow.openViewer(); openCust(true); });
  click('v-custom', () => openCust($('cust').classList.contains('hidden')));
  click('c-close', () => openCust(false));
  const openCust = (on) => { $('cust').classList.toggle('hidden', !on); $('viewerui').classList.toggle('custom', on); if (on) drawCust(); };
  G.closeCust = () => openCust(false);
  let lookT = 0;
  const applyLook = (now) => {
    G.look = { ...G.look, outfit: normalizeOutfit(G.look.outfit) };
    store.set('look', G.look); G.lookDirty = true;
    clearTimeout(lookT);
    const go = () => { const p = G.player, pose = p.viewPose; p.setLook(G.look); if (pose) p.anim.play(pose, { blend: 0, force: true }); };
    if (now) go(); else lookT = setTimeout(go, 140);
  };
  const L = () => Object.assign({}, DEFAULT_LOOK, G.look);
  const setL = (k, v, now = true) => { G.look = k === 'outfit' ? selectOutfitLook(G.look, v) : { ...G.look, [k]: v }; applyLook(now); if (k === 'outfit') drawCust(); };
  const COLS = [['hairCol', '髪'], ['tipCol', '毛先'], ['eyeCol', '瞳'], ['suitCol', '衣装'], ['subCol', '白地'], ['accCol', '差し色']];
  // 配色: the garment she is wearing in the colours it was designed in, or in the player's own (kept aside while the
  // designed ones are on, so nothing chosen is lost). A colour picked by hand makes the look the player's own again.
  const drawWay = () => {
    const way = outfitColourway(G.look);
    $('c-way-row').classList.toggle('hidden', !way);
    if (!way) return;
    const items = [['original', '元の色']]; if (way.custom) items.push(['custom', 'カスタム']);
    chips($('c-way'), items, way.original ? 'original' : 'custom', (k) => { const next = selectOutfitColourway(G.look, k); if (next !== G.look) { G.look = next; applyLook(true); drawCust(); } });
  };
  const drawCust = () => {
    const l = L();
    drawWay();
    chips($('c-preset'), LOOK_PRESETS.map((p, i) => [i, p.name]).concat([['rnd', 'おまかせ']]), -1, (i) => { G.look = i === 'rnd' ? randomLook() : Object.assign({}, LOOK_PRESETS[i].look); applyLook(true); drawCust(); });
    chips($('c-hair'), [['silk', '絹髪ロング'], ['hime', '姫カット'], ['twin', 'ツインテール'], ['pony', 'ポニーテール'], ['bob', 'ボブ']], l.hair, (k) => setL('hair', k));
    chips($('c-outfit'), [['knit', '宵の私服'], ['leather', 'レザージャケット'], ['kimono', '着物'], ['qipao', 'チャイナドレス'], ['santa', 'サンタ'], ['lunaClassic', '月鋼'], ['moonClassic', '月衣']], l.outfit, (k) => setL('outfit', k));
    chips($('c-ears'), [[true, 'あり'], [false, 'なし']], !!l.ears, (k) => setL('ears', k));
    chips($('c-eyes'), [['tare', 'たれ目'], ['normal', '標準'], ['tsuri', 'つり目']], l.eyes, (k) => setL('eyes', k));
    const cw = $('c-cols'); cw.innerHTML = '';
    for (const [k, label] of COLS) {
      const lab = document.createElement('label'), inp = document.createElement('input');
      inp.type = 'color'; inp.value = l[k]; inp.setAttribute('aria-label', label + 'の色');
      inp.addEventListener('input', () => { setL(k, inp.value, false); drawWay(); });
      lab.appendChild(inp); lab.appendChild(document.createTextNode(label)); cw.appendChild(lab);
    }
    const sk = $('c-skin'); sk.innerHTML = '';
    SKINS.forEach((c, i) => { const b = document.createElement('button'); b.className = 'chip sw' + (i === l.skin ? ' on' : ''); b.style.background = `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`; b.setAttribute('aria-label', '肌の色 ' + (i + 1)); b.addEventListener('click', () => { A.sfx('ui'); setL('skin', i); drawCust(); }); sk.appendChild(b); });
    $('c-bust').value = Math.round(l.bust * 100); $('c-hip').value = Math.round(l.hip * 100); $('c-waist').value = Math.round((l.waist ?? 0.5) * 100);
  };
  // Build sliders update the sculpt and its rig together without rebuilding the scene.
  for (const [id, k] of [['c-bust', 'bust'], ['c-hip', 'hip'], ['c-waist', 'waist']]) $(id).addEventListener('input', () => {
    G.look = Object.assign({}, G.look, { [k]: +$(id).value / 100 }); store.set('look', G.look); G.lookDirty = true;
    const l = L(); G.player.h.setBody(l.bust, l.hip, l.waist ?? 0.5);
  });
  click('c-reset', () => { G.look = { ...START_LOOK }; applyLook(true); drawCust(); });
  chips($('q-chips'), Object.keys(QUAL).map((k) => [k, QUAL[k].label]), G.qname, (k) => { G.qname = k; G.quality = QUAL[k]; store.set('quality', k); const stQ = G.stage && QUAL[G.stage.builtQ];
    G.refl.enabled = G.quality.refl > 0 || (G.state !== 'title' && !!stQ && stQ.refl > 0);   // a ground built with a mirror keeps it until the stage is next loaded
    if (G.quality.refl) G.refl.sizeK = G.quality.refl; G.post.scale = 1; G.post.w = 0; G.post.setQuality(G.quality); resize();
    if (G.state === 'title') { G.flow.syncSculpt(); renderPortraits(); G.flow.titleScene(); }
    const note = $('opt-note'); if (note && G.state !== 'title') { note.textContent = '画質の変更は、次の場面（再挑戦・次の幕）から完全に反映されます。'; note.classList.add('warn'); }
  });
  chips($('vol-chips'), [[0, '無'], [0.4, '小'], [0.8, '中'], [1.1, '大']], G.audio.vol, (v) => { A.setVolume(v); store.set('vol', v); });
  // difficulty: offered in the options and again on the defeat panel (the next attempt uses it)
  const drawDiff = () => { for (const id of ['diff-chips', 'ov-diff']) chips($(id), Object.keys(DIFFS).map((k) => [k, DIFFS[k].label]), G.pendingDiff || G.diff.name, (k) => {
    if (['duel', 'skirmish'].includes(G.mode) && (G.state === 'play' || (G.mode === 'duel' && G.duels.savedDifficulty))) {
      G.pendingDiff = k;
      $('opt-note').textContent = G.mode === 'duel' && G.duels.savedDifficulty ? '超越者は修羅固定です。選んだ難易度は、ほかの戦闘に適用されます。' : '選んだ難易度は、次の挑戦から適用されます。';
    } else { G.pendingDiff = null; G.setDiff(k); }
    store.set('diff', k); drawDiff();
  }); };
  drawDiff();
  // body sway strength: the same setting is offered in the pause menu and in the viewer
  const JIG = [[0, '切'], [1, '標準'], [1.5, '強']];
  const drawJig = () => { for (const id of ['jig-chips', 'v-jig']) chips($(id), JIG, G.jiggle, (v) => { G.setJiggle(v); drawJig(); }); };
  // the heroine's eye size (candidates under review)
  const EYEC = [[0, '現行'], ['s96', '96%'], ['s93', '93%'], ['s90', '90%'], ['h93', '縦だけ93%']];
  const drawEye = () => chips($('eye-chips'), EYEC, G.eyeKey, (v) => { G.setEyeSize(v); drawEye(); });
  if ($('eye-chips')) drawEye();
  drawJig();
  // Dynamic Mode: off holds the soft parts still and draws every character with the same modest build (for footage)
  const drawDyn = () => { chips($('dyn-chips'), [[true, 'ON'], [false, 'OFF']], G.dynamic, (v) => { G.setDynamic(v); drawDyn(); }); $('jig-row').classList.toggle('off', !G.dynamic); };
  drawDyn();
  // the language: in the options, and always at the top right of the screen
  const langMenu = $('tb-lang-menu'), langName = () => (LANGS.find((x) => x[0] === getLang()) || LANGS[0])[1];
  const drawLang = () => {
    chips($('lang-chips'), LANGS, getLang(), (l) => { setLang(l); drawLang(); });
    $('tb-lang-t').textContent = langName(); langMenu.textContent = '';
    for (const [k, label] of LANGS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (k === getLang()) b.className = 'on'; b.addEventListener('click', () => { A.init(); A.sfx('ui'); setLang(k); langMenu.classList.add('hidden'); drawLang(); if (G.lobby && G.state === 'title') G.lobby.draw(); }); langMenu.appendChild(b); }
  };
  drawLang(); onLang(() => { $('tb-lang-t').textContent = langName(); for (const b of langMenu.children) b.classList.toggle('on', b.textContent === langName()); if (G.fitModes) G.fitModes(); });
  $('tb-lang').addEventListener('click', (e) => { A.init(); A.sfx('ui'); langMenu.classList.toggle('hidden'); e.stopPropagation(); });
  window.addEventListener('pointerdown', (e) => { if (!langMenu.classList.contains('hidden') && !e.target.closest('.tb-lang')) langMenu.classList.add('hidden'); }, true);
  G.nav = new UiNav(G, uiBack);
  G.input.canLock = () => G.state === 'play' && !G.paused && !modalOpen();
  // (her own way out of the pointer lock — Esc — is a pause; the game giving the pointer back for a panel is not: input.js)
  G.input.onUnlock = () => { if (G.state === 'play' && !G.paused && !G.cinematic && !G.input.touch) togglePause(true); };
  window.addEventListener('pointerdown', () => A.init(), { once: false, passive: true });
  window.addEventListener('keydown', () => A.init(), { passive: true });
  // The game usually runs in a frame inside another page. When the keyboard's focus goes to that page (a click outside the
  // frame) or the tab is put away, keys no longer arrive: the fight does not go on without her — it pauses, where that can be seen.
  const away = () => { if (G.state === 'play' && !G.paused) togglePause(true, '操作がこの画面の外へ移ったので、止めておきました。'); };
  window.addEventListener('blur', away);
  window.addEventListener('pagehide', away);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { away(); if (!G.paused) A.duck(0.05); }
    else if (!G.paused) A.duck(A.songName === 'title' ? 0.55 : 0.42);
  });
}

// render the heroine into small images for the HUD portrait and the ultimate cut-in
function renderPortraits() {
  const r = G.renderer, p = G.player, h = p.h;
  const shot = (spec) => {
    const { w, h: hh, fov } = spec;
    const rt = new THREE.WebGLRenderTarget(w, hh, { format: THREE.RGBAFormat, stencilBuffer: true });
    const cam = new THREE.PerspectiveCamera(fov, w / hh, 0.05, 50);
    const stage = G.stage.root, companion = G.companion?.group;
    const vis = stage.visible, companionVis = companion?.visible;
    const target = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha();
    const buf = new Uint8Array(w * hh * 4);
    let undoLight = () => {};
    try {
      posePortrait(p, spec); configurePortraitCamera(cam, spec);
      if (spec.light) { const A = new THREE.Vector3(), B = new THREE.Vector3(); h.bladeWorld(A, B); undoLight = portraitLight(spec, GU, A.lerp(B, .35)); h.syncFaceLight(); }
      stage.visible = false; if (companion) companion.visible = false;
      r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(true, true, true); r.render(G.scene, cam);
      r.readRenderTargetPixels(rt, 0, 0, w, hh, buf);
    } finally {
      undoLight();
      r.setRenderTarget(target); r.setClearColor(clear, alpha); stage.visible = vis;
      if (companion) companion.visible = companionVis; rt.dispose();
    }
    const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); const id = x.createImageData(w, hh);
    for (let y = 0; y < hh; y++) id.data.set(buf.subarray((hh - 1 - y) * w * 4, (hh - y) * w * 4), y * w * 4);
    x.putImageData(id, 0, 0);
    return c;
  };
  const saveLight = GU.uFogDensity.value; GU.uFogDensity.value = 0;
  try {
    withPortraitPose(p, () => {
      const a = shot(HUD_PORTRAIT);
      $('portrait').style.backgroundImage = `url(${a.toDataURL()})`;
      const b = shot(ULT_PORTRAIT), cv = $('cutin-cv'); cv.width = b.width; cv.height = b.height;
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(b, 0, 0);
    });
  } catch (e) { console.warn('portrait failed', e); }
  finally { GU.uFogDensity.value = saveLight; }
}
// The cut-in drawn live: her pose, springs, hair and cloth as they move this frame, in the portrait's own camera and
// light, with nothing else of the world in it — into the cut-in's canvas, over the eclipse. (A phone draws it smaller.)
const _ci = { rt: null, cam: new THREE.PerspectiveCamera(30, .75, .05, 50), buf: null, img: null, w: 0, h: 0, cost: 0, skip: false, hid: [], mid: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() };
function cutinLive() {
  // a device that takes too long over it draws her every other frame (the band keeps the last picture between)
  if (_ci.cost > 18 && (_ci.skip = !_ci.skip)) return;
  const t0 = performance.now();
  const r = G.renderer, p = G.player, h = p.h, spec = ULT_PORTRAIT, cv = $('cutin-cv');
  const k = G.qname === 'high' ? 1 : .72, w = Math.round(spec.w * k), hh = Math.round(spec.h * k);
  if (!_ci.rt || _ci.w !== w || _ci.h !== hh) {
    if (_ci.rt) _ci.rt.dispose();
    _ci.rt = new THREE.WebGLRenderTarget(w, hh, { format: THREE.RGBAFormat, stencilBuffer: true }); _ci.buf = new Uint8Array(w * hh * 4); _ci.w = w; _ci.h = hh; _ci.img = null;
  }
  if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; _ci.img = null; }
  const ctx = cv.getContext('2d'); if (!_ci.img) _ci.img = ctx.createImageData(w, hh);
  const cam = cutinCamera(h, _ci.cam, spec, w / hh);
  const keep = new Set([h.group]); for (const s of h.softs) keep.add(s.mesh);
  for (const o of G.scene.children) if (o.visible && !keep.has(o)) { o.visible = false; _ci.hid.push(o); }
  const target = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha();
  const fog = GU.uFogDensity.value, ok = GU.uOutlineK.value;
  let undoLight = () => {};
  try {
    GU.uFogDensity.value = 0; GU.uOutlineK.value = Math.min(1, Math.max(.5, Math.tan(spec.fov * Math.PI / 360) / .394));
    // (the portrait's lights are in her frame: wherever she faces in the world, she is lit as in the portrait)
    h.bladeWorld(_ci.a, _ci.b); undoLight = portraitLight(spec, GU, _ci.mid.copy(_ci.a).lerp(_ci.b, .35), h.group.quaternion); h.syncFaceLight();
    // her shadow on herself from the portrait's key light
    if (G.self) { G.player.rig.b('hips').getWorldPosition(_selfC); _selfC.y += .05; G.self.render(G.scene, h, _selfC); }
    r.setRenderTarget(_ci.rt); r.setClearColor(0x000000, 0); r.clear(true, true, true); r.render(G.scene, cam);
    r.readRenderTargetPixels(_ci.rt, 0, 0, w, hh, _ci.buf);
  } finally {
    undoLight(); GU.uFogDensity.value = fog; GU.uOutlineK.value = ok;
    r.setRenderTarget(target); r.setClearColor(clear, alpha);
    for (const o of _ci.hid) o.visible = true; _ci.hid.length = 0;
  }
  const d = _ci.img.data, buf = _ci.buf, row = w * 4;
  for (let y = 0; y < hh; y++) d.set(buf.subarray((hh - 1 - y) * row, (hh - y) * row), y * row);
  ctx.putImageData(_ci.img, 0, 0);
  const cost = performance.now() - t0; _ci.cost = _ci.cost ? _ci.cost * .7 + cost * .3 : cost;
}
// ---- The turntable (a development check, as a modeller turns a figure on a stand): one character alone, in the pose she
// is in, drawn from a ring of angles — whole figure, then head and shoulders, then the face from above and below — into
// one sheet laid over the page. The light keeps its place relative to each camera, so every angle is lit alike and what
// differs between them is her shape. G.dbgSheet(h, { extra: [objects drawn with her], cell: px, scale: her scale }).
G.dbgSheet = (h, o = {}) => {
  const r = G.renderer, cell = o.cell || 240, cw = cell, chF = Math.round(cell * 1.9), chB = cell, sc = o.scale || h.group.scale.y || 1;
  // (figure: the top row only; views: one row of chosen views of the head instead — [yaw°, pitch, distance, height above the head joint, fov])
  const yaws = o.yaws || [0, 30, 60, 90, 135, 180, -135, -90, -60, -30], N = o.views ? o.views.length : yaws.length, W = cw * N, H = o.views ? chB : o.figure ? chF : chF + chB * 2;
  const rt = new THREE.WebGLRenderTarget(W, H, { format: THREE.RGBAFormat, stencilBuffer: true }), buf = new Uint8Array(W * H * 4);
  const cam = new THREE.PerspectiveCamera(30, 1, .05, 80), tgt = new THREE.Vector3(), hd = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  h.group.updateMatrixWorld(true); h.rig.b('head').getWorldPosition(hd);
  // (chosen views of the head are taken round the way her head faces, not her body)
  const hf = new THREE.Vector3(0, 0, 1).applyQuaternion(h.rig.b('head').getWorldQuaternion(new THREE.Quaternion()));
  const base = h.group.position, yaw0 = o.views ? Math.atan2(hf.x, hf.z) : h.group.rotation.y, top = hd.y - base.y + .2 * sc;
  const keep = new Set([h.group, ...(o.extra || [])]); for (const s of h.softs) keep.add(s.mesh);
  const hid = []; for (const ob of G.scene.children) if (ob.visible && !keep.has(ob)) { ob.visible = false; hid.push(ob); }
  const target = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), fog = GU.uFogDensity.value, ok = GU.uOutlineK.value;
  const own = !!(G.self && G.player && h === G.player.h), hips = new THREE.Vector3(), selfOn = GU.uSelfOn.value, selfM = GU.uSelfMat.value.clone();
  const spec = { light: { dir: [-.35, .72, .6], col: [1.0, .98, .97], shade: [.6, .57, .78], rim: [.5, .45, .7], rimDir: [-.8, .25, -.55], rim2: [.35, .5, .7], rim2Dir: [.9, .15, -.4], blade: [0, 0, 0], bladeInt: 0 } };
  const view = (col, row, x0, y0, w, hh, a, pitch, dist, ty, fov) => {
    const ya = yaw0 + a * Math.PI / 180, cp = Math.cos(pitch), d = dist * sc;
    tgt.set(base.x, base.y + ty, base.z); cam.fov = fov; cam.aspect = w / hh;
    cam.position.set(tgt.x + Math.sin(ya) * cp * d, tgt.y + Math.sin(pitch) * d, tgt.z + Math.cos(ya) * cp * d); cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const undo = portraitLight(spec, GU, tgt, q.setFromAxisAngle(Y, ya)); h.syncFaceLight?.();
    // her shadow on herself is drawn again for this light (selfshadow.js); the others have none of their own in the game
    if (own) { h.rig.b('hips').getWorldPosition(hips); hips.y += .05; G.self.render(G.scene, h, hips); r.setRenderTarget(rt); r.setScissorTest(true); } else GU.uSelfOn.value = 0;
    GU.uOutlineK.value = Math.min(1, Math.max(.5, Math.tan(fov * Math.PI / 360) / .394));
    r.setViewport(x0, y0, w, hh); r.setScissor(x0, y0, w, hh); r.render(G.scene, cam); undo();
  };
  try {
    GU.uFogDensity.value = 0; r.setRenderTarget(rt); r.setScissorTest(true); r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setClearColor(o.bg ?? 0x3a3c48, 1); r.clear(true, true, true);
    if (o.views) o.views.forEach((v, i) => view(i, 0, i * cw, 0, cw, chB, v[0], v[1], v[2], hd.y - base.y + (v[3] || 0) * sc, v[4] || 24));
    else yaws.forEach((a, i) => {
      view(i, 0, i * cw, o.figure ? 0 : chB * 2, cw, chF, a, .06, (o.tall || top) * 2.15 / sc, (o.tall || top) * .5, 30);   // the whole figure
      if (o.figure) return;
      view(i, 1, i * cw, chB, cw, chB, a, .04, 1.25, hd.y - base.y - .05 * sc, 24);                             // head and shoulders
      const [ya, pi] = [[0, .5], [35, .5], [-35, .5], [0, -.45], [35, -.45], [-35, -.45], [90, .5], [180, .5], [0, 1.2], [20, 0]][i];
      view(i, 2, i * cw, 0, cw, chB, ya, pi, i === 9 ? .5 : 1.0, hd.y - base.y + (i === 9 ? .085 : .06) * sc, i === 9 ? 16 : 24);   // the face from above and below; the eyes
    });
    r.readRenderTargetPixels(rt, 0, 0, W, H, buf);
  } finally {
    r.setScissorTest(false); r.setRenderTarget(target); r.setClearColor(clear, alpha); GU.uFogDensity.value = fog; GU.uOutlineK.value = ok;
    for (const ob of hid) ob.visible = true; rt.dispose(); h.syncFaceLight?.(); GU.uSelfOn.value = selfOn; GU.uSelfMat.value.copy(selfM);
  }
  let cv = document.getElementById('dbg-sheet');
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'dbg-sheet'; cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;z-index:99999;background:#3a3c48'; document.body.appendChild(cv); }
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), row = W * 4;
  for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * row, (H - y) * row), y * row);
  ctx.putImageData(img, 0, 0);
  return [W, H];
};
// One character alone, lit as in a portrait, on a clear ground: the photograph a poster is made from (world/model_art.js).
// o: { w, h, fov, dist, yaw (degrees round from her front), pitch, ty (height of what the camera looks at, above her feet),
//      tx (the same, sideways), light (what of the portrait light to change: dir, col, shade, rim, rimDir, rim2, rim2Dir) }
G.modelShot = (h, o = {}) => {
  const r = G.renderer, W = o.w || 384, H = o.h || 512, rt = new THREE.WebGLRenderTarget(W, H, { format: THREE.RGBAFormat, stencilBuffer: true }), buf = new Uint8Array(W * H * 4);
  const cam = new THREE.PerspectiveCamera(o.fov || 24, W / H, .05, 80), tgt = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  h.group.updateMatrixWorld(true);
  const base = h.group.position, ya = h.group.rotation.y + (o.yaw || 0) * Math.PI / 180, pitch = o.pitch || 0, d = o.dist || 1.9, cp = Math.cos(pitch);
  const keep = new Set([h.group]); for (const s of h.softs || []) if (s && s.mesh) keep.add(s.mesh);
  const hid = []; for (const ob of G.scene.children) if (ob.visible && !keep.has(ob)) { ob.visible = false; hid.push(ob); }
  const target = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), fog = GU.uFogDensity.value, ok = GU.uOutlineK.value, selfOn = GU.uSelfOn.value, shA = GU.uShadowAlpha.value;
  const spec = { light: Object.assign({ dir: [-.35, .72, .6], col: [1.0, .98, .97], shade: [.7, .66, .82], rim: [.5, .45, .7], rimDir: [-.8, .25, -.55], rim2: [.35, .5, .7], rim2Dir: [.9, .15, -.4], blade: [0, 0, 0], bladeInt: 0 }, o.light) };
  let undo = () => {};
  try {
    tgt.set(base.x + Math.cos(ya) * (o.tx || 0), base.y + (o.ty ?? 1.4), base.z - Math.sin(ya) * (o.tx || 0));
    cam.position.set(tgt.x + Math.sin(ya) * cp * d, tgt.y + Math.sin(pitch) * d, tgt.z + Math.cos(ya) * cp * d); cam.lookAt(tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    undo = portraitLight(spec, GU, tgt, q.setFromAxisAngle(Y, ya)); h.syncFaceLight?.();
    GU.uSelfOn.value = 0; GU.uShadowAlpha.value = 0; GU.uFogDensity.value = 0; GU.uOutlineK.value = Math.min(1, Math.max(.5, Math.tan(cam.fov * Math.PI / 360) / .394));
    r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(true, true, true); r.render(G.scene, cam);
    r.readRenderTargetPixels(rt, 0, 0, W, H, buf);
  } finally {
    undo(); r.setRenderTarget(target); r.setClearColor(clear, alpha); GU.uFogDensity.value = fog; GU.uOutlineK.value = ok; GU.uSelfOn.value = selfOn; GU.uShadowAlpha.value = shA;
    for (const ob of hid) ob.visible = true; rt.dispose();
  }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), row = W * 4;
  for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * row, (H - y) * row), y * row);
  ctx.putImageData(img, 0, 0); return cv;
};
// While the prologue is being read or the first ward's result card is up — nothing on the screen is moving — the faces for
// the next ward's boards are photographed, one every so often, so that ward's loading screen has little left to do.
// And while the first page or the lobby is up, the photographs for 渋谷's own boards (its key visuals) are taken the same
// way, one at a time with a breath between; each board that carries one is painted again as its photograph comes.
let kvTick = 0;
setInterval(() => {
  if (G.paused) return;
  if (G.state === 'title' && G.stage && G.stage.kvRefresh && keyVisualsLeft(G)) { if (++kvTick > 2 && kvTick % 2) { const k = keyVisualStep(G); if (k) G.stage.kvRefresh(k); } return; }
  if (G.mode || (G.act | 0) > 1) return;
  const up = (id) => { const e = $(id); return e && !e.classList.contains('hidden'); };
  if (up('prologue') || up('p-result')) modelArtStep(G);
}, 320);
G.togglePause = togglePause; G.uiBack = uiBack; G.modalOpen = modalOpen;
G.cutinCamera = (cam) => cutinCamera(G.player.h, cam, ULT_PORTRAIT);
// the cut-in is over (or was cut short): the world is drawn again and her hair and sleeves get back their own wind
G.endCutin = () => { G.cutinOn = false; const w = G.cutinWinds; G.cutinWinds = null; if (w && G.player) G.player.h.softs.forEach((s, i) => { if (w[i]) s.wind.copy(w[i]); }); };
G.renderPortraits = renderPortraits; G.ULT_PORTRAIT = ULT_PORTRAIT;   // (the portrait spec, for tuning from the console)
// (tuning from the console: install a clip on her animator, e.g. G.dbgClip('try', { dur: 1, base: 'stand', keys: [...] }))
G.dbgClip = (name, def) => { G.player.anim.clips[name] = compileClip({ ...def, base: def.base === 'ready' ? POSE_READY : POSE_STAND, name }); return name; };
// whoever a line of dialogue belongs to moves her lips while it plays
G.speak = (who, dur) => {
  if (who === 'カグヤ') G.player.h.talk = dur;
  else { const m = G.enemies.find((e) => e.h && e.name && e.name.indexOf(who) >= 0); if (m) m.h.talk = dur; }   // any anime-model boss: matched by name (ミカゲ, ヒバナ, ホオズキ…)
};
// pointer position (-1..1), used by the title and viewer: her eyes follow the cursor
G.ptr = { x: 0, y: 0, t: -99 };
window.addEventListener('pointermove', (e) => { G.ptr.x = (e.clientX / Math.max(1, innerWidth)) * 2 - 1; G.ptr.y = 1 - (e.clientY / Math.max(1, innerHeight)) * 2; G.ptr.t = G.rawTime || 0; }, { passive: true });
// development helper: line up frozen enemies for inspection
G.dbgEnemy = (kind, x, z, opt) => spawnEnemy(G, kind, x, z, opt);
G.dbgAct = (n, from) => G.flow.jumpTo(n, from);   // jump to act n (1-5); from = 'boss' starts at its boss
G.dbgSpawn = () => {
  G.flow.stopAll(); G.cam.stopCine(); G.state = 'title';
  const mk = (k, x) => { const e = spawnEnemy(G, k, x, 0); e.yaw = 0; e.update = function (dt) { this.t += dt; if (this.model) { this.model.setDissolve(0); this.sync(dt); } else if (this.sync) { for (const s of this.sets) s.uniforms.uDissolve.value = 0; this.sync(dt); } }; return e; };
  mk('trooper', -1.4); mk('gunner', 0.2); mk('drone', 1.6); mk('elite', -3.2);
  const r = new RivalBoss(G, 3.2, 0); r.place(3.2, 0, 0); r.anim.play('ready', { blend: 0 }); r.update = function (dt) { this.sync(dt); }; G.enemies.push(r); G.dbgRival = r;
  G.player.place(0, -6, 0);
};
G.photo = (pos, tgt, fov = 40) => G.cam.play(() => ({ pos, tgt, fov }));

// ------------------------------------------------------------------ start (hot-reload aware)
const start = (data) => boot(data || {}).catch((e) => { console.error(e); $('load-t').textContent = '起動に失敗しました：' + (e && e.message ? e.message : e); });
if (window.claude && window.claude.hot) {
  window.claude.hot.snapshot(() => ({ act: G.act || 1 }));
  if (window.claude.hot.ready) window.claude.hot.ready(start); else start(window.claude.hot.data || {});
} else start({});
