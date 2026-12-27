import {warmMerch} from './world/merch.js';
import { opening } from './game/opening.js';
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
import { prepareZanshin, drawZanshin } from './fx/zanshin_grade.js';
import { afterZanshinPose } from './game/zanshin.js';
import { warmZanshin, updateZanshinSound } from './game/zanshin_sound.js';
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
import { HUD_PORTRAIT, ULT_PORTRAIT, configurePortraitCamera, posePortrait, withPortraitPose, portraitLight } from './game/portrait_pose.js';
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

// These checkpoints count completed boot tasks. Let the browser commit each
// new state before starting the next synchronous mesh or shader build.
async function progress(percent, text) {
  eclipseLoading.progress(percent, text);
  if (document.hidden) return;
  await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

async function boot(hot) {
  await progress(12, '読み込み中');
  try { await Promise.race([Promise.all([document.fonts.load('400 40px "Zen Antique"'), document.fonts.load('700 40px "Zen Kaku Gothic New"'), document.fonts.load('600 20px "Chakra Petch"'), document.fonts.load('400 40px "Dela Gothic One"'), document.fonts.load('700 20px "Chakra Petch"'), warmMerch()]), sleep(2200)]); } catch (e) { /* fonts optional */ }
  await progress(16);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, stencil: true, powerPreference: 'high-performance' }); } catch (e) { eclipseLoading.fail('この端末ではWebGLを開始できませんでした。別のブラウザでお試しください。'); return; }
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
  G.audio = new AudioSys(store);
  G.hud = new Hud(G);
  G.meta = new Meta(G, store);      // records, bond and fixed base combat values
  // Before the lunar chapter, a Mikage victory was counted as a full clear.
  if (G.meta.d.st.mikage == null) G.meta.d.st.mikage = G.meta.d.st.clear;
  G.vfx.onGlint = (pos, lead, tag) => { G.hud.cue(pos, lead, tag); if (G.player) G.player.onCue(lead, tag); };      // (the player keeps count of glints: a keen blade wants one press for each)
  G.input = new Input(renderer.domElement);
  if (isTouch) G.input.touch = true;
  G.cam = new GameCamera(G.camera);
  resize();
  window.addEventListener('resize', resize); window.addEventListener('resize', () => G.fitModes && G.fitModes());
  await progress(21, '街を読み込み中');
  G.flow = new Flow(G);
  await progress(26);
  G.flow.loadStage(0);
  await progress(43, '人物を読み込み中');
  G.player = new Player(G);
  G.player.h.jiggleGain = G.jiggle;
  G.player.place(0, 0, 0);
  await progress(62);
  G.companion = new Companion(G.scene);
  // target marker on the ground
  G.reticle = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 48, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: GU.uTime }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; uniform float uTime; varying vec2 vP; void main(){ float a = atan(vP.y, vP.x); float seg = step(0.35, fract(a * 1.2732 + uTime * 0.5)); gl_FragColor = vec4(vec3(1.3, 0.5, 0.9) * seg * 1.3, 1.0); }' }));
  G.reticle.rotation.x = -Math.PI / 2; G.reticle.layers.set(1); G.reticle.visible = false; G.scene.add(G.reticle);
  await progress(69, '舞台を読み込み中');
  prewarmAndroid();
  await progress(78);
  G.duels = new DuelMode(G);
  G.skirmish = new SkirmishMode(G);
  G.opening=opening(G);
  G.lobby = new Lobby(G);
  G.studio = new CharacterStudio(G);
  G.custom = new Custom(G, store);
  G.custom.onClose = () => showModes(true);
  wireUI();
  await progress(85, '描画の準備中');
  renderPortraits();
  await progress(92);
  // compile shaders with one hidden frame
  G.flow.titleScene();
  await progress(96);
  frame(performance.now());
  eclipseLoading.progress(100, '準備完了');
  // Inaba winks once the progress marker has reached the end of the bar.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) await sleep(240);
  $('loading').classList.add('arrived');
  await sleep(reduced ? 200 : 380);
  $('loading').classList.add('hidden');
  $('splash').classList.remove('entering');
  $('splash-go').disabled = false;
  G.state = 'title';
  G.refreshTitle();
  prepareZanshin(G);
  if (hot && hot.act > 1) G.resumeAct = hot.act;
  if (location.hash.startsWith('#cast/')) G.opening.actors.show(location.hash.slice(6));
  if (location.hash === '#moon') { G.flow.enterLobby(true); G.skirmish.start('moon'); }
  if (location.hash === '#viewer') { G.flow.enterLobby(true); G.flow.openViewer(); }
  if (location.hash === '#studio') { G.flow.enterLobby(true); G.studio.open(); }
  if (location.hash === '#lobby') G.flow.enterLobby(true);
  const duel = /^#duels(?:\/([a-z]+))?$/.exec(location.hash);
  // Old links to the emperor now lead to the story chooser. A bookmark
  // doesn't lift the same progress gate that applies in the lobby.
  if (location.hash === '#story' || location.hash === '#story/emperor' || duel?.[1] === 'emperor') {
    G.flow.enterLobby(true); G.openStory();
    if (location.hash !== '#story') $('st-scenes').lastElementChild?.scrollIntoView?.({block:'nearest'});
  } else if (duel) {
    G.flow.enterLobby(true);
    if (G.duels.roster.some(d => d.id === duel[1])) G.duels.id = duel[1];
    G.duels.open();
  }
  const street=/^#city\/(shibuya|akiba|asakusa|yata|moon|tank)$/.exec(location.hash);
  if(street){G.flow.enterLobby(true);G.skirmish.id=street[1];G.skirmish.open();G.skirmish.walk.open();}
  if (location.hash === '#skirmish') { G.flow.enterLobby(true); G.skirmish.open(); }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  G.w = w; G.h = h;
  const pixels = {low: 960*600, mid: 1440*900, high: 2048*1296, ultra: 3840*2160};
  const pr = Math.min(window.devicePixelRatio || 1, G.quality.pr, Math.sqrt(pixels[G.qname] / Math.max(1,w*h)));
  G.renderer.setSize(w, h, false);
  G.renderer.domElement.style.width = w + 'px'; G.renderer.domElement.style.height = h + 'px';
  G.renderer.setPixelRatio(pr);
  G.renderer.setSize(w, h, false);
  G.post.setSize(w, h, pr);
  if (G.refl) G.refl.setSize(G.post.w, G.post.h);
  G.coverDrawn = false; G.refl.fresh = false; G.camera.aspect = w / h; G.camera.updateProjectionMatrix();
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
// keen / keenAura: the duel at the pillar. Her sister's blade is turned only by the press that answers its glint, each cut its own (player.js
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
const SCENES = [[1, '渋谷', '土蜘蛛'], [2, '秋葉原', 'ヒバナ'], [3, '浅草', 'ホオズキ'], [4, '東京タワー', '八咫烏'], [5, '天ノ柱', 'ミカゲ'], [6, '静かの海', '月の帝']];
const LAST_ACT = SCENES.length;
G.saveAct = (n) => { store.set('act', n >= 2 && n <= LAST_ACT ? n : 1); G.markProg('reach', n); };
// How far the story has been taken, ever: reach — the furthest act entered; boss — the furthest act whose keeper was met;
// clear — the furthest act won. (The act to go on from, above, goes back to 1 after the ending; this never goes back.)
// The story's chooser offers every place this covers. An older save had only the act to go on from: what lies before it counts.
G.prog = (() => {
  const p = Object.assign({ reach: 1, boss: 0, clear: 0 }, store.get('prog', {})), a = Math.max(1, Math.min(LAST_ACT, store.get('act', 1) | 0));
  for (const k of ['reach', 'boss', 'clear']) p[k] = Math.max(0, Math.min(LAST_ACT, p[k] | 0));
  p.reach = Math.max(1, p.reach, a); p.boss = Math.max(p.boss, a - 1); p.clear = Math.max(p.clear, a - 1);
  // Players who cleared the former final chapter already earned access
  // to the new one. Its opening and its boss both start on the lunar sea.
  if (p.clear >= 5) p.reach = p.boss = LAST_ACT;
  return p;
})();
G.markProg = (k, n) => { n |= 0; if (G.mode || !(n >= 1 && n <= LAST_ACT) || G.prog[k] >= n) return; G.prog[k] = n; if (k !== 'reach') G.prog.reach = Math.max(G.prog.reach, n); if (k === 'clear') G.prog.boss = Math.max(G.prog.boss, n); store.set('prog', G.prog); };
G.sceneOpen = (act, from) => !!store.get('skip', false) || (from === 'boss' ? act <= G.prog.boss : act <= G.prog.reach);
G.refreshTitle = () => {
  const a = +store.get('act', 1), cont = a >= 2 && a <= LAST_ACT;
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
G.canUlt = () => G.state === 'play' && !G.cinematic && G.enemies.some((e) => e.alive && e.hittable && Math.hypot(e.pos.x - G.player.pos.x, e.pos.z - G.player.pos.z) < 18);
G.onEnemyKilled = (e) => {
  // What a keeper still had in the air goes out with it. (The spider has no death scene to clear it: a volley already on its way
  // could kill her after the win.)
  if (e.isBoss) for (const b of G.projectiles) if (b.owner === 'enemy') b.dead = true;
  if (G.stats) G.stats.kills++; G.player.gainUlt(e.isBoss ? 0 : 4); if (G.meta && G.state === 'play') G.meta.onKill(e); if (G.flow) G.flow.onKill(e);
};
G.onPlayerDead = () => { if (G.flow) G.flow.onPlayerDead(); };
G.collidePlayer = (p) => {
  const st = G.stage;
  for (const e of G.enemies) {
    if (!e.alive || !e.hittable) continue;
    if (p.state === 'dodge' && !e.isBoss) continue;
    if (p.state === 'skill') continue;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz), R = e.radius * (e.isBoss ? 0.85 : 1) + 0.36;
    if (d < R && d > 1e-4) { p.pos.x = e.pos.x + dx / d * R; p.pos.z = e.pos.z + dz / d * R; }
    else if (d <= 1e-4 && (e.dragonActive || e.kind === 'emperor')) {
      // A direct landing can leave both roots coincident. Give the runner
      // room on the inside if the emperor came down on the arena rim.
      const yaw = e.kind === 'emperor' ? Math.atan2(st.cx - e.pos.x, st.cz - e.pos.z) : e.yaw;
      p.pos.x = e.pos.x + Math.sin(yaw) * R;
      p.pos.z = e.pos.z + Math.cos(yaw) * R;
    }
  }
  const dx = p.pos.x - st.cx, dz = p.pos.z - st.cz, d = Math.hypot(dx, dz), R = st.arena - 0.45;
  if (d > R) { p.pos.x = st.cx + dx / d * R; p.pos.z = st.cz + dz / d * R; }
};
G.spawnBolt = (pos, dir, speed, dmg, owner, color, o = {}) => {
  G.projectiles.push({ pos: pos.clone(), vel: dir.clone().multiplyScalar(speed), speed, dmg, shooter: owner, owner: 'enemy', color, life: o.life || 3, cuttable: !o.mild, homing: o.homing || 0, size: o.size || 0.26, cued: !!o.cued, mild: !!o.mild, dead: false, t: 0 });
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
        const r = p.tryHit({ dmg: b.mild ? 0 : b.dmg, from: _v, projectile: b, owner: b.shooter, knock: 3.5 });      // (mild: a practice shot, moon_run.js)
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
          const res = e.takeHit({ dmg: b.dmg, from: _v.copy(b.pos).addScaledVector(b.vel, -0.1), poise: (b.reflected ? 30 : 22) / (b.reflected && e.poiseMul ? e.poiseMul : 1), heavy: true, home: b.shooter === e });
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
let last = 0, drsT = 0, nFrame = 0, slowFrames = 0, headroom = 0;
function adaptBudget(raw) {
  if (G.noDRS || G.fixedDt || G.cinematic || G.noRender || document.hidden) return;
  // Count slow frames instead of letting one loading hitch soften a whole scene.
  nFrame++; drsT += raw;
  if (raw > .0215) slowFrames++;
  if (drsT < 1.15) return;
  const pressure = slowFrames / nFrame, mean = drsT / nFrame;
  drsT = nFrame = slowFrames = 0;
  const post=G.post, prev=post.scale;
  headroom = pressure < .04 && mean < .0175 ? headroom+1 : 0;
  const floor = G.state === 'title' ? .7 : .56;
  let scale = prev;
  if (pressure > .22) scale = Math.max(floor,prev - (pressure > .7 ? .16 : .08));
  else if (headroom >= 3) { scale=Math.min(1,prev+.08); headroom=0; }
  if (Math.abs(prev-scale) < .01) return;
  post.setScale(scale);
  if(G.refl){ G.refl.setSize(post.w,post.h); G.refl.fresh=false; }
}
function frame(now) {
  if (!frame.started) { frame.started = true; last = now; requestAnimationFrame(frame); }
  else requestAnimationFrame(frame);
  let raw = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;
  if (G.fixedDt) raw = G.fixedDt;
  const inp = G.input, post = G.post, pu = post.u;
  inp.poll(raw); G.rawDt = raw;
  // (the menus look at the pad first: the press that lets her in from the title page is then already spent when the lobby opens)
  if (G.nav && G.nav.update(raw)) inp.flush();      // (a pad press that worked a menu is not also a dodge)
  if (shown('splash') && !$('splash-go').disabled && !shown('p-opt') && !shown('p-how') && !shown('tb-lang-menu') && inp.anyPress && !document.activeElement?.closest('#lens,#cast') && G.state === 'title' && !$('splash').classList.contains('out')) { G.flow.enterLobby(); inp.flush(); }      // (a pad button, a key: the title lets her in)
  if (G.bot) bot(raw);
  if (G.dbgHook) G.dbgHook();
  if (inp.b.pause.pressed) uiBack();
  if (G.paused && !shown('p-pause')) togglePause(false);      // (a pause is only ever one that can be seen — and left)
  if (G.paused) { inp.flush(); if (!G.coverDrawn) render(raw); return; }
  if(G.audio?.ctx)warmZanshin(G);
  G.rawTime += raw;
  // time scaling
  if (G.slowT > 0) { G.slowT -= raw; G.timeScale += (G.slowScale - G.timeScale) * Math.min(1, raw * 14); } else G.timeScale += (1 - G.timeScale) * Math.min(1, raw * 5);
  // Spend only the portion of this frame that the strike actually stopped.
  // Rounding each freeze up by a frame used to tax every hit in a combo.
  const held = Math.min(raw, Math.max(0, G.hitStopT)), free = raw - held;
  G.hitStopT -= held;
  let dt = free * G.timeScale + held * .02;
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
    // Keep the player on the input clock during her perfect evade. Boss
    // breaks and authored slow motion keep their original relative speed.
    // (evenSlow: a lesson's decisive moment goes by slowly for both of them, so that the timing learnt is the real one — moon_lessons.js)
    const tempo = p.moonT > 0 && G.slowT > 0 ? 1 : G.evenSlow ? G.timeScale :
      Math.min(1, G.timeScale * (G.timeScale < .95 ? 3.4 : 1));
    const pdt = p.state === 'ult' || G.worldFreeze ? raw : free * tempo + held * .02;
    if (p.state !== 'ult' && p.trail.cinemaClock) p.trail.cinemaClock = false;
    p.update(G.playerFrozen ? 0 : pdt, raw);
    if(G.flow.zanshin)afterZanshinPose(G);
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
    G.flow.lunar?.recoil();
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
    if (f) { cam.focus = cam.focus || new THREE.Vector3(); cam.focus.lerp(f.pos, cam.focusW > 0.01 ? -Math.expm1(-raw*6.35) : 1); cam.focusW += ((f.isBoss ? 0.9 : 0.55) - cam.focusW) * -Math.expm1(-raw*3.1); cam.distT = f.dragonActive ? 11.6 : f.isBoss ? (f.kind === 'tank' ? 8.0 : f.kind === 'emperor' ? cam.throneDistance(G.player.pos, f.pos) : 5.2) : 4.7 + crowdBack(); }
    else { cam.focusW += (0 - cam.focusW) * -Math.expm1(-raw*3.1); cam.distT = 3.8; if(cam.focusW < .006){cam.focusW=0; cam.focus=null;} }
  }
  cam.update(dt, raw, G.player, G.state === 'play' && !G.cinematic ? inp : null, G);
  G.camera.updateMatrixWorld();
  G.pxScale = post.h / (2 * Math.tan(G.camera.fov * Math.PI / 360));
  const fxDt = G.worldFreeze ? raw : free * G.timeScale + held * .3;
  G.vfx.update(fxDt, G.time, G.camera, G.stage ? G.stage.groundY : 0, G.pxScale,
    G.player.moonT > 0 ? free + held * .3 : fxDt,raw);
  G.hud.update(raw, G.camera, G.w, G.h);
  if (G.lab.retTick) G.lab.retTick(dt);
  if (G.audio.frame) G.audio.frame(G, raw);   // adaptive audio reads the game state once a frame (stage, fight, boss phase, slow motion)
  G.hud.target(G.state === 'play' ? G.curTarget : null, G.camera, G.w, G.h);
  pu.uDash.value.set(cam.speedLines,cam.drift);
  // post fx decay
  pu.uCA.value = Math.max(G.timeScale < 0.9 ? 0.012 : 0, pu.uCA.value - raw * 0.12);
  pu.uRadial.value = Math.max(0, pu.uRadial.value - raw * 3.2);
  pu.uFlash.value.w = Math.max(0, pu.uFlash.value.w - raw * 2.6);
  if (G.impactT > 0) { G.impactT -= raw; if (G.impactT <= 0) pu.uImpact.value = 0; }
  pu.uMono.value += ((G.timeScale < 0.9 && !G.cinematic ? 0.55 : 0) - pu.uMono.value) * Math.min(1, raw * 8);
  pu.uTint.value.set(1, 1, 1).lerp(_v.set(0.86, 0.82, 1.18), pu.uMono.value);
  inp.flush();
  render(raw);
  adaptBudget(raw);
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
  G.coverDrawn = true;
  const z=G.flow.zanshin;
  if(z && z.j<142 && !z.plain) {
    try { drawZanshin(G,z); return; }
    catch(e){ z.plain=true; console.warn('Zanshin portrait',e); }
  }
  const st = G.stage;
  if (st && st.setReflection) {
    // the mirror pass is refreshed every other frame (every third on medium); its projection matrix is kept with it
    render.n = (render.n || 0) + 1;
    if (G.refl.enabled && (render.n % ((G.quality.reflEvery || 3) + (G.post.scale < .8 ? 1 : 0)) === 0 || !G.refl.fresh)) {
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
  if(z && !z.plain) {
    try { drawZanshin(G,z); return; }
    catch(e){ z.plain=true; console.warn('Zanshin composite',e); }
  }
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
  if (on) { G.player.clearInputs(); G.input.exitLock(); G.audio.duck(0.12); } else G.audio.duck(G.audio.songName === 'title' ? 0.55 : 0.42);
  if(G.flow?.zanshin)updateZanshinSound(G,G.flow.zanshin);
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
  const select = (b, active) => {
    b.classList.toggle('on', active);
    if (el.hasAttribute('aria-labelledby')) b.setAttribute('aria-pressed', String(active));
  };
  for (const [k, label] of items) {
    const b = document.createElement('button');
    b.className = 'chip'; b.textContent = label; select(b, k === cur);
    b.addEventListener('click', () => {
      onPick(k);
      if (b.isConnected) for (const c of el.children) select(c, c === b);
      G.audio.sfx('ui');
    });
    el.appendChild(b);
  }
}
function wireUI() {
  const A = G.audio;
  const click = (id, fn) => $(id).addEventListener('click', (e) => { A.init(); A.sfx('uiOk'); fn(e); });
  click('m-moon', () => G.skirmish.start('moon'));
  click('cover-how', () => showPanel('p-how', true));
  if (document.fullscreenEnabled) click('tb-full', async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { $('tb-full').classList.add('hidden'); }
  }); else $('tb-full').classList.add('hidden');
  click('m-char', () => G.custom.open());
  click('return-cast', () => {
    if(G.state!=='title'||G.custom.on)return;
    G.lobby.leave();G.flow.lobbyOn=false;
    $('title').classList.add('hidden');
    $('splash').classList.remove('hidden','out');
    G.opening.home();G.flow.titleScene();
    G.input.flush();
  });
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
        b.textContent = from ? (act <= P.boss || (act === LAST_ACT && !b.disabled) ? keeper : '番人') : 'はじめ';      // (a keeper not met yet keeps her name)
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
  $('splash-go').addEventListener('click', (ev) => { if ($('splash-go').disabled || ev.target.closest('#cover-how')) return; A.init(); if (G.state === 'title' && !$('splash').classList.contains('out')) G.flow.enterLobby(); });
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
  const power = store.get('rumble', globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 0 : .58);
  G.input.rumble = [0,.58,1].includes(power) ? power : 0;
  chips($('rumble-chips'), [[0, '無'], [.58, '標準'], [1, '強']], G.input.rumble, v => {
    G.input.rumble = v; store.set('rumble', v);
    G.input.feedback(48, .36, .54);
  });
  for (const channel of ['se', 'bgm']) {
    chips($(channel + '-chips'), [[true, 'ON'], [false, 'OFF']], A.channels[channel], v => A.setChannel(channel, v));
  }
  chips($('vol-chips'), [[0.4, '小'], [0.8, '中'], [1.1, '大']], A.vol, v => A.setVolume(v));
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
    chips($('lang-chips'), LANGS, getLang(), (l) => setLang(l));
    $('tb-lang-t').textContent = langName(); langMenu.textContent = '';
    for (const [k, label] of LANGS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (k === getLang()) b.className = 'on'; b.addEventListener('click', () => { A.init(); A.sfx('ui'); setLang(k); langMenu.classList.add('hidden'); }); langMenu.appendChild(b); }
  };
  drawLang();
  onLang(() => {
    drawLang();
    G.lobby?.refreshSpeech();
    G.hud?.refreshCard();
    G.fitModes?.();
  });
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
    });
  } catch (e) { console.warn('portrait failed', e); }
  finally { GU.uFogDensity.value = saveLight; }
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
// While the first ward's result card is up — nothing on the screen is moving — the faces for
// the next ward's boards are photographed, one every so often, so that ward's loading screen has little left to do.
// And while the first page or the lobby is up, the photographs for 渋谷's own boards (its key visuals) are taken the same
// way, one at a time with a breath between; each board that carries one is painted again as its photograph comes.
let kvTick = 0;
setInterval(() => {
  if (G.paused) return;
  if (G.state === 'title' && G.stage && G.stage.kvRefresh && keyVisualsLeft(G)) { if (++kvTick > 2 && kvTick % 2) { const k = keyVisualStep(G); if (k) G.stage.kvRefresh(k); } return; }
  if (G.mode || (G.act | 0) > 1) return;
  const up = (id) => { const e = $(id); return e && !e.classList.contains('hidden'); };
  if (up('p-result')) modelArtStep(G);
}, 320);
G.togglePause = togglePause; G.uiBack = uiBack; G.modalOpen = modalOpen;
// the cut-in is over (or was cut short): the world is drawn again and her hair and sleeves get back their own wind
G.endCutin = () => { for(const part of G.player?.h?.softs||[])part.transport=0; if(G.cutinOn && G.player){ const h = G.player.h; h.mouthOverride = null; h.studioFace = null; h.gazeTarget = null; } G.cutinOn = false; G.cutinAge=0; const w = G.cutinWinds; G.cutinWinds = null; if (w && G.player) G.player.h.softs.forEach((s, i) => { if (w[i]) s.wind.copy(w[i]); }); };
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
G.dbgAct = (n, from) => G.flow.jumpTo(n, from);   // jump to act n (1-6); from = 'boss' starts at its boss
G.dbgSpawn = () => {
  G.flow.stopAll(); G.cam.stopCine(); G.state = 'title';
  const mk = (k, x) => { const e = spawnEnemy(G, k, x, 0); e.yaw = 0; e.update = function (dt) { this.t += dt; if (this.model) { this.model.setDissolve(0); this.sync(dt); } else if (this.sync) { for (const s of this.sets) s.uniforms.uDissolve.value = 0; this.sync(dt); } }; return e; };
  mk('trooper', -1.4); mk('gunner', 0.2); mk('drone', 1.6); mk('elite', -3.2);
  const r = new RivalBoss(G, 3.2, 0); r.place(3.2, 0, 0); r.anim.play('ready', { blend: 0 }); r.update = function (dt) { this.sync(dt); }; G.enemies.push(r); G.dbgRival = r;
  G.player.place(0, -6, 0);
};
G.photo = (pos, tgt, fov = 40) => G.cam.play(() => ({ pos, tgt, fov }));

// ------------------------------------------------------------------ start (hot-reload aware)
const start = (data) => boot(data || {}).catch((e) => { console.error(e); eclipseLoading.fail('起動に失敗しました：' + (e && e.message ? e.message : e)); });
if (window.claude && window.claude.hot) {
  window.claude.hot.snapshot(() => ({ act: G.act || 1 }));
  if (window.claude.hot.ready) window.claude.hot.ready(start); else start(window.claude.hot.data || {});
} else start({});
