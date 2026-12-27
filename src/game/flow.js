import {zanshinSequence,endZanshin} from './zanshin.js';
// Game flow: stages, waves, cinematics, ultimate sequence, results. Scripted with generator coroutines.
import { GU } from '../char/toon.js';
import { moonBay } from '../world/moon_bay.js';
import { HibanaBoss } from './boss_hibana.js';
import { HozukiBoss } from './boss_hozuki.js';
import { YataBoss } from './boss_yata.js';
import { endlessWave, WAVES, runWave } from './waves.js';
import { TankBoss } from './boss_tank.js';
import { RivalBoss } from './boss_rival.js';
import { EmperorBoss } from './boss_emperor.js';
import { EMPEROR } from './duel_roster.js';
import { establishShot, establishSide } from './duel_establish.js';
import { arriveInWard, storyFlight, SEA_REVEAL } from './story_flights.js';
import { imperialSea } from '../world/imperial_sea.js';
import { FACE } from '../char/face_tex.js';
import { showPanel, $ } from './hud.js';
import { tutorial } from './tutorial.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V();
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Cache slot 6 belongs to Lunar Tide (the skirmish at the bay). Story
// chapter 6 uses its own stage, even when switching directly from the bay.
const SEA_STAGE = 7;

// The three wards between Shibuya and the pillar (false = act 1 leads straight to the pillar; kept as a development switch).
export const DISTRICTS_READY = true;
// a checkpoint's `from`: undefined = the act's opening, 'w2' = its third wave, 'boss' = its boss
const waveFrom = (from) => (typeof from === 'string' && /^w\d+$/.test(from) ? +from.slice(1) : -1);
// The castle town at the foot of the pillar: three wards, each kept by one of Mikage's retainers.
const DISTRICTS = {
  2: {
    title: '秋葉原・電脳街', card: '電脳街', cardEn: 'ACT 2 — AKIHABARA, THE ELECTRIC WARD', music: 'akiba',
    arrive: [['イナバ', 'ここが秋葉原……〈天ノ柱〉の城下、一番外側の「電脳街」です。', 3.4], ['カグヤ', 'こんなに明るいのに……人は？', 2.25], ['イナバ', '関所で足止めです。家に帰れない人が、駅に大勢……。', 3.2]],
    Boss: HibanaBoss, bossCard: 'ヒバナ', bossEn: 'IMPERIAL GUNNER — HIBANA',
    meet: [['？？？', 'はーい、そこまで！ 電脳街の関所は、通行止めでーす。', 3.2], ['カグヤ', '……ヒバナ。姉さまの鉄砲玉が、門番ごっこ？', 3.0], ['ヒバナ', 'ごっこじゃないよ、姫ちゃん。師匠に「通すな」って言われてるの。——だから、遊ぼ？', 3.8]],
    hint: '白い弾は弾き返せます。赤い円から出て！',
    after: [['カグヤ', '関所、一つ。——次は浅草。あの人が待っているわね。', 3.4]],
    clear: '電脳街、突破',
  },
  3: {
    title: '浅草・提灯街', card: '提灯街', cardEn: 'ACT 3 — ASAKUSA, THE LANTERN WARD', music: 'asakusa',
    arrive: [['イナバ', '浅草、提灯街。帝政の紋を入れた提灯が、通り一面に……。', 3.4], ['カグヤ', '祭りの夜みたい。——主が誰か、灯りを見ればわかるわ。', 3.2]],
    Boss: HozukiBoss, bossCard: 'ホオズキ', bossEn: 'IMPERIAL ONI PRINCESS — HOZUKI',
    meet: [['？？？', 'よう来たな、姫様。祭りの夜に、ええ客や。', 3.2], ['カグヤ', 'ホオズキ。稽古の続きを、しに来たわ。', 3.0], ['ホオズキ', 'はは、あの泣き虫が言うようになった。——ほな、この金棒、受けてみい！', 3.8]],
    hint: '太鼓に合わせて弾いて。最後の一打で体勢を崩せます！',
    after: [['カグヤ', '……ええ。任せて、ホオズキ。', 2.8], ['イナバ', 'カグヤ様、紅ノ塔はもう見えています。——行きましょう！', 3.2]],
    clear: '提灯街、突破',
  },
  4: {
    title: '東京タワー・紅ノ塔', card: '紅ノ塔', cardEn: 'ACT 4 — TOKYO TOWER, THE CRIMSON KEEP-GATE', music: 'tower',
    arrive: [['イナバ', '東京タワー。今は城下を閉ざす結界の炉心、「紅ノ塔」です。', 3.4], ['カグヤ', 'あの結界を破れば、〈天ノ柱〉への道が開く。——行くわよ。', 3.4]],
    Boss: YataBoss, bossCard: '八咫烏', bossEn: 'TOWER GUARDIAN — YATAGARASU',
    meet: [['イナバ', '上です、カグヤ様！ 塔の守護機……〈八咫烏〉、起動しています！', 3.4], ['カグヤ', '烏が三本脚で、塔の番。——羽ごと斬り落とすわ。', 3.2]],
    hint: '白く光って降りてきたら、弾いて地面に落とせます！',
    after: [['イナバ', '結界、消失！ 〈天ノ柱〉への道が開きました！', 3.2], ['カグヤ', '……待っていて、姉さま。', 2.8]],
    clear: '紅ノ塔、陥落',
  },
};

// the endless night's wards, in the order the road takes them (DISTRICTS has the three in the middle)
const WARDS = {
  1: { name: '雨の渋谷', music: 'battle', Boss: TankBoss, boss: '土蜘蛛', bossEn: 'ASSAULT PLATFORM — TSUCHIGUMO' },
  2: { name: '秋葉原・電脳街', music: 'akiba', Boss: HibanaBoss, boss: 'ヒバナ', bossEn: 'IMPERIAL GUNNER — HIBANA' },
  3: { name: '浅草・提灯街', music: 'asakusa', Boss: HozukiBoss, boss: 'ホオズキ', bossEn: 'IMPERIAL ONI PRINCESS — HOZUKI' },
  4: { name: '東京タワー・紅ノ塔', music: 'tower', Boss: YataBoss, boss: '八咫烏', bossEn: 'TOWER GUARDIAN — YATAGARASU' },
  5: { name: '軌道エレベーター〈天ノ柱〉', music: 'battle', Boss: RivalBoss, boss: 'ミカゲ', bossEn: 'IMPERIAL BLADE SAINT — MIKAGE' },
};

export class Flow {
  constructor(G) {
    this.G = G; this.cos = []; this.boss = null; this.stages = {}; this.ultLines = []; this.resultNext = false;
    this.viewer = { yaw: 0.5, pitch: 0.12, dist: 3.1, drag: false, lx: 0, ly: 0 };
    this._viewerInput();
  }
  // ------------------------------------------------------------ coroutine plumbing
  run(gen) { const c = { gen, wait: 0, cond: null }; this.cos.push(c); return c; }
  update(raw, dt) {
    for (let i = 0; i < this.cos.length; i++) {
      const c = this.cos[i];
      if (c.dead) continue;
      if (c.cond) { if (!c.cond()) continue; c.cond = null; }
      if (c.wait > 0) { c.wait -= raw; if (c.wait > 0) continue; }
      let r;
      try { r = c.gen.next(raw); } catch (e) { console.error('flow error', e); c.dead = true; this.recover(); continue; }
      if (r.done) c.dead = true;
      else if (typeof r.value === 'number') c.wait = r.value;
      else if (typeof r.value === 'function') c.cond = r.value;
    }
    this.cos = this.cos.filter((c) => !c.dead);
    // ultimate slash lines
    for (let i = this.ultLines.length - 1; i >= 0; i--) {
      const l = this.ultLines[i]; l.t += raw;
      const k = l.t / l.dur;
      if (k >= 1) { this.ultLines.splice(i, 1); continue; }
      const w = l.hold ? 0.12 + 0.06 * Math.sin(l.t * 50) : 0.5 * (1 - k) + 0.05;
      const intensity=l.hold ? 1 : 1-k*k;
      const fade=l.cut && l.hold ? .55*(1-k)*(1-k) : 1;
      const a=l.quick?_a.copy(l.a).lerp(l.b,.86*k*k):l.a;
      const b=l.quick?_b.copy(l.a).lerp(l.b,Math.min(1,.2+2.06*k)):l.b;
      this.G.vfx.beam(a,b,w*(l.quick?.31:l.cut?.57:1),l.col,intensity*fade);
    }
  }
  clearLunar() { this.lunar?.restore(); this.lunar=null; }
  stopAll() { endZanshin(this); this.clearLunar(); this.G.opening?.cancel(); if(this.G.player?.trail)this.G.player.trail.cinemaClock=false; this.cos.length = 0; this.ultLines.length = 0; this.ultActive = false; this.G.lensGaze = null; }
  // A script broke off in the middle (it should not; if it does, it is logged above). Whatever it was holding — the letterbox,
  // a frozen world, her controls — is given back: the scene may be the poorer for it, but she is never left unable to move,
  // and the pause menu still leads out.
  recover() {
    endZanshin(this);
    this.clearLunar();
    const G = this.G, p = G.player;
    if(p?.trail)p.trail.cinemaClock=false;
    if (G.state !== 'play') return;
    G.cinematic = false; G.worldFreeze = false; G.playerFrozen = false; this.ultActive = false; G.lensGaze = null;
    G.hud.bars(false); G.hud.prompt(false); G.cam.stopCine(); $('cutin').classList.remove('show'); G.endCutin?.();
    if (!p.dead) { p.control = true; p.h.setVisible(true); p.exprLock = 0; if (p.invuln > 3) p.invuln = 1; if (p.state === 'ult') { p.setState('idle'); p.anim.play('ready', { blend: 0.2 }); } }
    if (!G.meta.pick) showPanel('p-boon', false);
  }
  // ------------------------------------------------------------ stages
  loadStage(n) {
    const G = this.G;
    if (G.stage) G.stage.root.visible = false;
    // a stage built for another quality preset is built again (its textures, mirror ground and neon are sized by the preset)
    const old = this.stages[n];
    if (old && old.builtQ !== G.qname) { if (G.stage === old) G.stage = null; this.disposeStage(n); }
    this.buildStage(n);
    if (G.refl) G.refl.enabled = G.quality.refl > 0;
    G.stage = this.stages[n]; G.stage.root.visible = true; G.stage.applyMood();
    GU.uGroundY.value = G.stage.groundY;
    if (G.stage.clearTele) G.stage.clearTele();
    if (G.stage.reset) G.stage.reset();
    // only the district she stands in is kept: a ward's textures are tens of megabytes
    for (const k in this.stages) if (+k !== n) this.disposeStage(+k);
  }
  // 1 Shibuya, 2 Akihabara, 3 Asakusa, 4 Tokyo Tower, 5 the orbital elevator.
  // The title (0) and Lunar Tide (6) share the bay but have separate scenery caches.
  buildStage(n) {
    if (this.stages[n]) return;
    const st = n === SEA_STAGE ? imperialSea(this.G) : moonBay(this.G,n===6?0:n,n===0);
    st.builtQ = this.G.qname;
    st.root.visible = false; this.G.scene.add(st.root); this.stages[n] = st;
  }
  // build the next ward while a card covers the screen, then hand the shared lighting back to the current one
  prebuildStage(n) {
    if (this.stages[n] || n < 1 || (n > 5 && n !== SEA_STAGE)) return;
    try { this.buildStage(n); } catch (e) { console.warn('[flow] stage prebuild failed', e); this.stages[n] = null; }
    if (this.G.stage && this.G.stage.applyMood) this.G.stage.applyMood();
  }
  disposeStage(n) {
    const st = this.stages[n];
    if (!st || st === this.G.stage) return;
    this.stages[n] = null;
    this.G.scene.remove(st.root);
    if (n === SEA_STAGE) { st.dispose(); return; }
    const seen = new Set();
    // textures made from a canvas or from data come back by themselves if something still uses them;
    // render targets (mirror, environment) do not, and are left alone
    const tex = (t) => { if (!t || !t.isTexture || seen.has(t)) return; seen.add(t); const im = t.image; if (im && (im.data || (typeof HTMLCanvasElement !== 'undefined' && im instanceof HTMLCanvasElement))) t.dispose(); };
    st.root.traverse((o) => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      if (o.isInstancedMesh && o.dispose) o.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) {
        if (seen.has(m)) continue; seen.add(m);
        for (const k in m) tex(m[k]);
        if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (Array.isArray(v)) v.forEach(tex); else tex(v); }
        m.dispose();
      }
    });
    if (st.dispose) { try { st.dispose(); } catch (e) { /* the stage's own clean-up is optional */ } }
  }
  clearWorld() {
    const G = this.G;
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0; G.projectiles.length = 0; G.tokens.melee = 0; G.tokens.ranged = 0; if (G.dir) G.dir.reset();
    this.boss = null; G.vfx.clearAll(); G.hud.boss(null); G.hud.clearSay(); G.hud.prompt(false);
    G.worldFreeze = false; G.playerFrozen = false; G.cinematic = false; G.slowT = 0; G.timeScale = 1; G.hitStopT = 0;
    G.post.u.uFade.value.set(0, 0, 0, 0); G.post.u.uSpeed.value = 0; G.post.u.uImpact.value = 0;
    $('cutin').classList.remove('show'); G.endCutin?.(); G.hud.bars(false);
    if (G.stage && G.stage.clearTele) G.stage.clearTele();
    G.cam.stopCine(); G.cam.focusW = 0; G.cam.zoomK = 1;
    G.player.h.setVisible(true); G.player.winMul = 1; G.player.viewPose = null;
    if (this.tutUI) this.tutUI.hide();
    this.tutActive = false;
  }
  // ------------------------------------------------------------ title / viewer
  // The street she waits in, for the title and for the lobby after it. `this.lobbyOn` says which: the title looks at her from
  // across the Scramble, drifting; the lobby stands close, on a long lens, with the street out of focus behind her.
  titleScene() {
    const G = this.G, p = G.player;
    this.stopAll(); this.clearWorld(); this.loadStage(0);
    G.state = 'title'; G.hud.show(false);
    this.syncSculpt();
    // she stands in the middle of the Scramble with her back to the wall of screens; the camera is low, so they tower over her
    const PX = 0, PZ = -2, YAW = Math.PI - 0.18;
    p.reset(); p.combat = false; p.control = false; p.place(PX, PZ, YAW); p.h.bladeTarget = 1; p.h.setExpression(FACE.soft);
    p.anim.play('stand', { blend: 0, force: true });
    // her light here is a portrait's: the key from the camera's side and above (the street's own comes from behind her and
    // leaves her face in its shade), the two neon rims from behind, one to each shoulder
    const U = GU;
    U.uLightDir.value.set(-0.5, 0.62, -0.6).normalize(); U.uLightCol.value.setRGB(0.94, 0.92, 0.96); U.uShadeCol.value.setRGB(0.6, 0.57, 0.84);
    U.uRimDir.value.set(0.82, 0.25, 0.5).normalize(); U.uRimDir2.value.set(-0.8, 0.2, 0.55).normalize();
    U.uRimCol.value.multiplyScalar(0.6); U.uRimCol2.value.multiplyScalar(0.6);      // (a portrait wants them as an edge of colour, not as lamps: at the street's strength they burn out her white plates)
    let t0 = G.rawTime;
    const title = (t) => G.opening.sample(t);
    let entryPose;
    // the lobby: a portrait of her, a little from her left; the pointer moves the camera a hand's width (what gives the picture
    // its depth), and a drag turns her (lobby.js).
    //
    // The wheel (two fingers on a touch screen) draws the camera back: lobby.js keeps `zoom`, and three pictures lie along it —
    //   0    the close portrait, exactly as it has always been (CLOSE: the camera itself; this size is the one that was liked)
    //   0.5  from above the knee, the street behind her legible
    //   1    drawn back and LOW with a wide lens: she stands small at the left and the street stands over her, up to its
    //        roofs and the top of the great screen, with nothing blurred (this one is for looking at the town).
    // The two drawn-back pictures are written as what they must SHOW, not as where the camera is: [lens, camera height, the
    // height of her that comes at the buttons' top edge, where the top of her head comes (−1 bottom … 1 top), how far left of
    // the middle she stands (of the half width), the angle round her, blur]. Their camera is solved from that every frame:
    // the buttons change size with the window, and what shows of her must not. (A lens here is the one the picture is SEEN
    // through: camera.js widens every lens on an upright screen, so that share is taken back out of what is handed to it.)
    const HEAD = 1.67;
    const CLOSE = { land: { F: 25, hc: 1.38, d: 2.14, ty: 1.35, off: .10, a: .185, blur: 5.7 }, tall: { F: 29, hc: 1.36, d: 2.29, ty: 1.20, off: 0, a: .19, blur: 5.5 } };
    const SHOTS = { land: [[40, 0.92, 0.46, 0.42, 0.06, 0.25, 4.5], [62, 0.3, 0.44, 0.24, 0.36, 0.20, 0]], tall: [[58, 0.95, 0.46, 0.26, 0, 0.25, 4.5], [80, 0.32, 0.44, 0.0, 0, 0.2, 0]] };
    const par = { x: 0, y: 0 }, lay = { w: 0, h: 0, yb: -0.6, t: -9 };
    const edge = (t) => {      // the buttons' top edge in the picture (−1 … 1), with a little air over it; on a phone held upright her words stand over the buttons, and she over them
      if (lay.w !== G.w || lay.h !== G.h || t - lay.t > 0.5) {
        const m = $('lb-modes'), r = m && !m.classList.contains('hidden') ? m.getBoundingClientRect() : null, H = window.innerHeight;
        if (r && r.height > 0 && H > 0) lay.yb = Math.max(-0.92, Math.min(-0.2, 1 - 2 * (r.top - (window.innerWidth <= 620 ? 104 : 10)) / H));
        lay.w = G.w; lay.h = G.h; lay.t = t;
      }
      return lay.yb;
    };
    // how far back, so that `hb` comes at the buttons' edge and the top of her head at `yt` — and never so near that a narrow
    // window cuts her shoulders; then the tilt that puts `hb` on that edge
    const solve = ([F, hc, hb, yt, side, a, blur], yb, asp) => {
      const T = Math.tan(F * Math.PI / 360), ab = Math.atan(yb * T), tD = Math.tan(Math.atan(yt * T) - ab), u = HEAD - hc, v = hb - hc;
      const d = Math.max(((u - v) + Math.sqrt(Math.max(0, (u - v) * (u - v) - 4 * tD * tD * u * v))) / (2 * tD), 0.4 / (T * asp));
      return { F, hc, d, ty: hc + d * Math.tan(Math.atan2(v, d) - ab), off: side * d * T * asp, a, blur };
    };
    const KEYS = ['F', 'hc', 'd', 'ty', 'off', 'a', 'blur'];
    const lobby = (t) => {
      const asp = G.w / G.h, land = asp > 1.05, Lb = G.lobby, wide = asp < 1 ? 1 + (1 - asp) * 0.8 : 1, kind = land ? 'land' : 'tall', yb = edge(t);
      const z = Math.max(0, Math.min(1, Lb ? Lb.zoom : 0)) * 2, i = z >= 1 ? 1 : 0, f = Math.min(1, z - i), e = f * f * (3 - 2 * f);
      const C = CLOSE[kind], A = i ? solve(SHOTS[kind][0], yb, asp) : Object.assign({}, C, { F: C.F * wide }), B = solve(SHOTS[kind][i], yb, asp), S = G.dbgShot ? solve(G.dbgShot, yb, asp) : {};
      if (!G.dbgShot) for (const key of KEYS) S[key] = lerp(A[key], B[key], e);
      const k = Math.min(1, G.rawDt ? G.rawDt * 3 : 0.05); par.x += ((G.ptr.x || 0) - par.x) * k; par.y += ((G.ptr.y || 0) - par.y) * k;
      const a = S.a + Math.sin(t * 0.13) * 0.018 - par.x * 0.035, ox = -Math.cos(a) * S.off, oz = Math.sin(a) * S.off;
      p.yaw = p.yawT = YAW + (Lb ? Lb.yaw : 0);
      lobby.blur = S.blur;
      return { pos: [PX - Math.sin(a) * S.d + ox, S.hc + par.y * 0.025, PZ - Math.cos(a) * S.d + oz], tgt: [PX + ox, S.ty + Math.sin(t * 0.21) * 0.004, PZ + oz], fov: S.F / wide };
    };
    this.lobbyT = this.lobbyOn ? -9 : null;      // when the lobby took over from the title (-9: it was there from the start)
    G.cam.play(() => {
      const studioCamera = G.studio && G.studio.cameraOverride();
      if (studioCamera) return studioCamera;
      const t = G.rawTime - t0;
      if (this.lobbyOn && this.lobbyT === null) {
        this.lobbyT=t;entryPose=title(t);G.opening.cancel();
      }
      if (this.lobbyT === null) { G.focusBlur = Math.max(.55,2.05-1.5*G.opening.s.dist); return title(t); }
      // coming in from the title: the camera walks up to her
      const k = ease(Math.min(1, (t - this.lobbyT) / 1.24)), B = lobby(t);
      G.focusBlur = lerp(2, lobby.blur, k);
      if (k >= 1) return B;
      const A = entryPose || title(t);
      const around=(p)=>Math.atan2(PX-p[0],PZ-p[2]), range=p=>Math.hypot(PX-p[0],PZ-p[2]);
      const start=around(A.pos),arc=around(B.pos)-start,a=start+k*Math.atan2(Math.sin(arc),Math.cos(arc));
      const r=lerp(range(A.pos),range(B.pos),k);
      const v=L3(A.tgt,B.tgt,k),pos=[PX-r*Math.sin(a),lerp(A.pos[1],B.pos[1],k),PZ-r*Math.cos(a)];
      return {pos,tgt:v,roll:(A.roll||0)*(1-k),fov:lerp(A.fov,B.fov,k)};
    });
    G.audio.music('title');
  }
  // from the title into the lobby (quiet: without the day's supply and her greeting — the test tools come in this way)
  enterLobby(quiet) {
    const G = this.G, sp = $('splash');
    if (G.state !== 'title') return;
    this.lobbyOn = true;
    if (sp && !sp.classList.contains('hidden')) { sp.classList.add('out'); setTimeout(() => { if(this.lobbyOn||G.state!=='title')sp.classList.add('hidden'); sp.classList.remove('out'); }, 480); G.audio.sfx('uiOk'); }
    $('title').classList.remove('hidden');
    if (G.refreshTitle) G.refreshTitle();
    G.lobby.enter(quiet); G.fitModes?.();
  }
  openViewer() {
    const G = this.G, p = G.player, vw = this.viewer;
    G.state = 'viewer'; $('title').classList.add('hidden'); $('viewerui').classList.remove('hidden'); if (G.lobby) G.lobby.leave(); G.focusBlur = 8;
    const poses = [['stand', '立ち'], ['ready', '構え'], ['run', '走り'], ['a4', '回転斬り'], ['guard', '受け'], ['ultA', '奥義'], ['victory', '納刀']];
    const faces = [[FACE.soft, '微笑'], [FACE.neutral, '凛'], [FACE.battle, '戦'], [FACE.smile, '笑顔'], [FACE.wink, 'ウインク'], [FACE.smileClosed, 'にこ'], [FACE.cat, 'ω'], [FACE.grin, 'にっ'], [FACE.surprised, '驚']];
    const mk = (el, items, cur, fn) => { el.innerHTML = ''; for (const [k, l] of items) { const b = document.createElement('button'); b.className = 'chip' + (k === cur ? ' on' : ''); b.textContent = l; b.addEventListener('click', () => { fn(k); for (const c of el.children) c.classList.remove('on'); b.classList.add('on'); G.audio.sfx('ui'); }); el.appendChild(b); } };
    p.viewPose = 'stand';
    mk($('v-pose'), poses, 'stand', (k) => { p.viewPose = k; p.anim.play(k, { blend: 0.3, force: true }); p.h.bladeTarget = k === 'victory' ? 0 : 1; });
    p.viewFace = FACE.soft;
    mk($('v-face'), faces, FACE.soft, (k) => { p.viewFace = k; p.patT = 0; p.h.setExpression(k); });
    mk($('v-cam'), [[3.1, '全身'], [1.7, '上半身'], [0.86, '顔']], 3.1, (k) => { vw.distT = k; });
    vw.distT = vw.dist = 3.1; vw.yaw = 0.5; vw.pitch = 0.12;
    // The viewer turns round HER — wherever the title left her standing, whichever way she faces — and she starts out facing it.
    const bx = p.pos.x, bz = p.pos.z, by = p.pos.y, cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    const W = (x, y, z) => [bx + x * cy + z * sy, by + y, bz - x * sy + z * cy];           // her space -> the world
    // Where on the screen she can be seen whole: the largest free rectangle beside whatever is open (the customiser or her
    // profile on one side or along the bottom, the pose chips and buttons in the lower left). She is centred in it and stood
    // back until she fits it — on a phone held upright that is the top half, above the customiser's sheet.
    const fit = { t: -1, fx: 0.5, fy: 0.5, k: 1, tan: Math.tan(17 * Math.PI / 180) };
    const rect = (el) => { if (!el || el.classList.contains('hidden')) return null; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 ? r : null; };
    const frame = () => {
      const now = performance.now(); if (now - fit.t < 180) return fit; fit.t = now;
      const sw = innerWidth, sh = innerHeight, asp = sw / sh, ui = $('viewerui');
      fit.tan = Math.tan(17 * Math.PI / 180 * (asp < 1 ? 1 + (1 - asp) * 0.8 : 1));      // (the camera widens its lens on an upright screen: camera.js)
      const base = 3.1 * fit.tan;                                                           // half the height the full-length view shows at her distance
      let R = 1, B = 1;
      for (const r of [rect($('cust')), rect(ui.querySelector('.prof'))]) { if (!r) continue; if (r.width > sw * 0.7) B = Math.min(B, r.top / sh); else R = Math.min(R, r.left / sw); }
      const vb = rect(ui.querySelector('.vb')), cand = [[0, R, 0, B]];
      if (vb) { cand.length = 0; cand.push([0, R, 0, Math.min(B, vb.top / sh)], [Math.min(R, vb.right / sw), R, 0, B]); }
      let best = null;
      for (const c of cand) {
        const w = c[1] - c[0], h = c[3] - c[2]; if (w < 0.05 || h < 0.05) continue;
        const k = Math.max(1, 1.05 / h / base, 0.68 / (asp * w) / base);      // stand back until 2.1 m of height (ears to heels) and 1.35 m of width (the blade) fit the rectangle
        if (!best || k < best.k) best = { k, fx: (c[0] + c[1]) / 2, fy: (c[2] + c[3]) / 2 };
      }
      if (best) { fit.fx = best.fx; fit.fy = best.fy; fit.k = best.k; }
      return fit;
    };
    let ks = 0, ox = 0, oy = 0;
    G.cam.play(() => {
      if (vw.distT !== undefined) { vw.dist += (vw.distT - vw.dist) * 0.12; if (Math.abs(vw.distT - vw.dist) < 0.004) vw.distT = undefined; }
      G.focusBlur = lerp(13, 6, Math.min(1, Math.max(0, (vw.dist - 0.86) / 2.2)));      // (the closer the lens, the softer the street behind her)
      let ty = vw.dist < 1.4 ? lerp(1.6, 1.42, Math.max(0, (vw.dist - 0.8) / 0.6)) : lerp(1.42, 0.95, Math.min(1, (vw.dist - 1.4) / 2.6));
      const f = frame(), ease = ks ? 0.14 : 1;
      ks += (f.k - ks) * ease;
      // squeezed into a smaller rectangle, the full-length view is centred on her middle (head to heel) instead of leaving headroom for text
      ty += (0.97 - ty) * Math.min(1, Math.max(0, (ks - 1) * 12)) * Math.min(1, Math.max(0, vw.dist - 1.7));
      const dist = vw.dist * ks, hh = dist * f.tan, cp = Math.cos(vw.pitch);
      ox += ((1 - 2 * f.fx) * hh * (G.w / G.h) - ox) * ease; oy += ((1 - 2 * f.fy) * hh - oy) * ease;      // the camera steps aside / down by this much, so she sits at the rectangle's centre
      const rx = Math.cos(vw.yaw), rz = -Math.sin(vw.yaw), py = Math.max(0.12, ty - oy + Math.sin(vw.pitch) * dist);
      return { pos: W(Math.sin(vw.yaw) * cp * dist + rx * ox, py, Math.cos(vw.yaw) * cp * dist + 0.15 + rz * ox), tgt: W(rx * ox, ty - oy, 0.15 + rz * ox), fov: 34 };
    });
  }
  closeViewer() {
    const G = this.G;
    $('viewerui').classList.add('hidden'); $('title').classList.remove('hidden');
    if (G.closeCust) G.closeCust();
    // a changed look also changes her HUD portrait and cut-in
    if (G.lookDirty) { G.lookDirty = false; G.player.viewPose = null; try { G.renderPortraits(); } catch (e) { /* keep the old portrait */ } }
    this.lobbyOn = true; this.titleScene();
    if (G.lobby) G.lobby.enter(true);
  }
  _viewerInput() {
    const G = this.G, vw = this.viewer;
    const el = document.getElementById('stage');
    el.addEventListener('pointerdown', (e) => { if (G.state !== 'viewer') return; vw.drag = true; vw.lx = e.clientX; vw.ly = e.clientY; vw.dx = e.clientX; vw.dy = e.clientY; vw.dt = performance.now(); });
    window.addEventListener('pointermove', (e) => { if (G.state !== 'viewer' || !vw.drag) return; vw.yaw -= (e.clientX - vw.lx) * 0.008; vw.pitch = Math.min(0.62, Math.max(-0.04, vw.pitch + (e.clientY - vw.ly) * 0.005)); vw.lx = e.clientX; vw.ly = e.clientY; });
    window.addEventListener('pointerup', (e) => {
      const was = vw.drag; vw.drag = false;
      // a tap (not a drag) on her head: she lets herself be patted
      if (!was || G.state !== 'viewer' || Math.hypot(e.clientX - vw.dx, e.clientY - vw.dy) > 7 || performance.now() - vw.dt > 400) return;
      const p = G.player, r = el.getBoundingClientRect();
      p.h.rig.b('head').getWorldPosition(_a); _a.y += 0.1; _b.copy(_a); _b.y += 0.13;
      _a.project(G.camera); _b.project(G.camera);
      const hx = r.left + (_a.x * 0.5 + 0.5) * r.width, hy = r.top + (0.5 - _a.y * 0.5) * r.height, rad = Math.abs(_b.y - _a.y) * 0.5 * r.height * 1.25;
      if (_a.z < 1 && Math.hypot(e.clientX - hx, e.clientY - hy) < Math.max(26, rad)) this.pat();
    });
    el.addEventListener('wheel', (e) => { if (G.state !== 'viewer') return; vw.distT = undefined; vw.dist = Math.min(4.4, Math.max(0.8, vw.dist + e.deltaY * 0.002)); e.preventDefault(); }, { passive: false });
  }
  pat() {
    const G = this.G, p = G.player, el = $('v-say');
    const LINES = ['……ふふ、くすぐったいわ。', '髪が乱れるでしょう。……もう一度だけよ。', 'な、なに？ 急に。', 'イナバが見ているわよ。', '……悪くないわね、こういうのも。'];
    this.patN = ((this.patN || 0) + 1) % LINES.length;
    p.patT = 2.4; p.h.setExpression(this.patN === 2 ? FACE.surprised : FACE.smileClosed); p.h.talk = 0.9;
    G.audio.sfx('heal', 0.5, 1.3);
    if (el) { el.textContent = LINES[this.patN]; el.classList.add('on'); clearTimeout(this.patTm); this.patTm = setTimeout(() => el.classList.remove('on'), 2400); }
  }
  // ------------------------------------------------------------ game start / end
  // Every panel shut and nothing paused. Whatever was open when a run is started, started again or left — a pause that began
  // behind another panel, the armoury — must not lie over the next scene, or hold its flow still.
  closePanels() {
    const G = this.G;
    for (const id of ['p-over', 'p-result', 'p-pause', 'p-how', 'p-opt', 'p-story', 'p-endless', 'p-boon', 'p-shop', 'p-gift', 'route']) showPanel(id, false);
    if (G.paused && G.togglePause) G.togglePause(false);
    G.paused = false;
    if (G.meta) { G.meta.pick = null; G.meta.shopBack = null; }
  }
  leaveEndless() {
    const G = this.G;
    if (G.mode !== 'endless') return;
    if (G.meta.run) G.meta.endRun();
    G.mode = null;
    // A ward's escalating damage/aggression belongs to that endless run only.
    G.setDiff(G.diff.name);
  }
  startGame(act) {
    const G = this.G;
    if (G.mode === 'duel') G.duels.leave();
    if (G.mode === 'skirmish') G.skirmish.leave();
    this.leaveEndless();
    this.closePanels();
    $('title').classList.add('hidden'); if (G.lobby) G.lobby.leave();
    this.stopAll();
    G.resumeAct = 0;
    G.input.wantLock = true;
    if (act <= 1) this.run(this.act1());
    else this.run(this['act' + act]());
  }
  // options: jump straight to the duel with Mikage (from the title or mid-game)
  skipToMikage() {
    const G = this.G, p = G.player;
    if (G.mode === 'duel') G.duels.leave();
    if (G.mode === 'skirmish') G.skirmish.leave();
    this.leaveEndless();
    this.closePanels();
    $('title').classList.add('hidden'); $('viewerui').classList.add('hidden'); $('splash').classList.add('hidden'); if (G.lobby) G.lobby.leave();
    this.stopAll(); this.clearWorld();
    G.resumeAct = 0; G.input.wantLock = true;
    p.reset(); p.ult = 50; p.skillCD = 0; p.syncHud(); G.hud.breakCombo();
    this.run(this.act5('single'));
  }
  // jump to any act (options / testing): from = undefined | 'boss'
  jumpTo(act, from) {
    const G = this.G, p = G.player;
    if (G.mode === 'duel') G.duels.leave();
    if (G.mode === 'skirmish') G.skirmish.leave();
    this.leaveEndless();
    this.closePanels();
    $('title').classList.add('hidden'); $('viewerui').classList.add('hidden'); $('splash').classList.add('hidden'); if (G.lobby) G.lobby.leave();
    this.stopAll(); this.clearWorld();
    G.resumeAct = 0; G.input.wantLock = true; G.tutDone = true;
    p.reset(); p.ult = 50; p.skillCD = 0; p.syncHud(); G.hud.breakCombo();
    this.run(this['act' + act](from));
  }
  // training on its own, from the title menu
  startTraining() {
    const G = this.G;
    if (G.mode === 'duel') G.duels.leave();
    if (G.mode === 'skirmish') G.skirmish.leave();
    this.leaveEndless();
    this.closePanels();
    $('title').classList.add('hidden'); if (G.lobby) G.lobby.leave();
    this.stopAll();
    G.input.wantLock = true;
    this.run(this.trainingOnly());
  }
  *trainingOnly() {
    const G = this.G, p = G.player;
    this.beginAct(1, '戦闘訓練', '');
    G.checkpoint = { act: 1 };
    p.place(0, -7, 0); G.cam.snapBehind(0); G.cam.pitch = 0.18; p.h.setExpression(FACE.battle);
    G.post.u.uFade.value.set(0, 0, 0, 1);
    G.audio.music('calm');
    this.run(this.fade(0, 0.8));
    yield 0.4;
    yield* tutorial(this, { solo: true });
    yield* this.fade(1, 0.6);
    this.toTitle();
    G.post.u.uFade.value.set(0, 0, 0, 0);
  }
  resetStats() {
    const G = this.G, p = G.player;
    G.stats = { kills: 0, t0: G.rawTime, hits0: p.stats.hitsTaken, tech0: p.stats.perfect + p.stats.parry };
    G.hud.maxCombo = 0; G.hud.breakCombo();
  }
  toTitle() {
    const G = this.G;
    if (G.mode === 'duel') { G.duels.leave(); return; }
    if (G.mode === 'skirmish') { G.skirmish.leave(); return; }
    this.leaveEndless();
    this.closePanels();
    G.input.exitLock();
    this.lobbyOn = true; $('splash').classList.add('hidden');
    this.titleScene();
    if (G.refreshTitle) G.refreshTitle();
    $('title').classList.remove('hidden');
    if (G.lobby) G.lobby.enter();
  }
  retry() {
    const G = this.G, cp = G.checkpoint || { act: 1 };
    if (G.mode === 'duel') { G.duels.retry(); return; }
    if (G.mode === 'skirmish') { G.skirmish.retry(); return; }
    if (G.mode === 'endless') { this.startEndless(); return; }
    G.lobbyCtx = null;      // (she got up again: the fall is not what she will talk about)
    this.closePanels();
    this.stopAll(); this.clearWorld();
    G.player.reset(); G.player.ult = Math.min(G.player.ult, 50); G.player.syncHud(); G.hud.breakCombo();
    this.run(this['act' + cp.act](cp.from));
  }
  onKill(e) { /* reserved for per-kill scripting */ }
  onPlayerDead() {
    const G = this.G;
    if (G.duels?.onPlayerDead()) return;
    if (G.skirmish?.onPlayerDead()) return;
    if (G.mode === 'endless') { this.run(this.endlessOver()); return; }
    G.lobbyCtx = { kind: 'defeat' };
    this.run((function* () { yield 1.7; G.input.exitLock(); showPanel('p-over', true); })());
  }
  drawResultShards() {
    const G = this.G, M = G.meta, g = M.nextGoal();
    $('rs-shards').textContent = `+${(G.stats && G.stats.shards) || 0}（うち段位 +${this.rsBonus || 0}）　所持 ◆ ${M.d.shards}`;
    $('rs-goal').textContent = '月光刀・初期性能固定。勲と記録を積み重ねよう。';
    $('rs-shop').classList.remove('cont');
  }
  // ------------------------------------------------------------ the endless night
  // The night walks the castle town ward by ward: nine waves in a ward (waves.js endlessWave — a hold-out, an elite guard, a duel
  // and an all-out attack among them), then the ward's keeper, then on to the next ward; after the pillar it starts again from
  // Shibuya, harder. After every wave some health comes back and she takes one of three boons (meta.js); a keeper pays in the
  // rarest. It ends when she falls: the count of waves is the score, and going again takes one press.
  startEndless() {
    const G = this.G;
    if (G.mode === 'duel') G.duels.leave();
    if (G.mode === 'skirmish') G.skirmish.leave();
    if (G.meta.run) G.meta.endRun();
    this.closePanels();
    $('title').classList.add('hidden'); if (G.lobby) G.lobby.leave();
    this.stopAll(); this.clearWorld();
    G.input.wantLock = true;
    this.run(this.endless());
  }
  // the further into the night, the harder its machines strike and the less they wait (their numbers and health: waves.js)
  nightScale(ward) {
    const G = this.G, lap = Math.floor(ward / 5);
    G.setDiff(G.diff.name);
    G.diff.dmg *= 1 + 0.05 * ward + 0.1 * lap; G.diff.aggro *= 1 + 0.03 * Math.min(ward, 10);
  }
  *endless() {
    const G = this.G, p = G.player, M = G.meta, hud = G.hud;
    G.mode = 'endless'; M.startRun();
    G.checkpoint = null;
    p.reset(); p.ult = 30; p.skillCD = 0;
    const dbg = G.dbgEndless || {}, ward0 = dbg.ward || 0;      // (testing: start in a later ward / at a later wave of it)
    let w = 1 + ward0 * 10 + ((dbg.i || 1) - 1);
    for (let ward = ward0; !p.dead; ward++) {
      const n = ward % 5 + 1;
      yield* this.endlessWard(n, ward, ward === ward0);
      if (ward === 0 && M.d.up.seed > 0) { yield 0.3; yield* M.pickBoon(this, 'seed'); yield 0.3; }
      for (let i = ward === ward0 ? dbg.i || 1 : 1; i <= 10 && !p.dead; i++, w++) {
        M.run.wave = w; this.nightScale(ward); M.waveStart();
        let spec = null;
        if (i === 10) yield* this.endlessBoss(n, ward, w);
        else {
          spec = endlessWave(w, i, n, Math.floor(ward / 5));
          if (spec.tag) { hud.toast(spec.tag); G.audio.sfx('alarm', 0.5); }
          yield* this.wave(spec, `第 ${w} 波` + (spec.tag && !spec.hold ? `　${spec.tag}` : '') + `　主まで ${10 - i}` + (M.d.best >= w ? '' : '　新記録'));
        }
        if (p.dead) return;
        // ---- what a cleared wave pays
        M.run.cleared = w;
        const boss = i === 10, clean = p.stats.hitsTaken === M.run.hits0;
        hud.toast(boss ? `${WARDS[n].boss} 撃破` : `第 ${w} 波 突破`); G.audio.sfx(boss ? 'waveBoss' : 'waveClear', 0.8);
        p.heal(p.maxHp * (boss ? 0.6 : spec.tag ? 0.25 : 0.12));
        if (boss) M.gain(100 + 100 * (ward + 1), true);
        yield 0.9;
        if (p.dead) return;
        if (clean) { const got = M.gain(6 + 2 * w + (boss ? 80 : 0), true); M.count('clean'); hud.toast(`無傷　◆ +${got}`); G.audio.sfx('clean', 0.8); yield 0.8; }
        M.checkFeats();
        yield* M.pickBoon(this, boss ? 'boss' : spec.elite ? 'elite' : 'wave');
        yield 0.5;
      }
    }
  }
  // arrive in a ward (the first one straight away; the others by the road through the castle town, which hides the building of it)
  *endlessWard(n, ward, first) {
    const G = this.G, p = G.player, M = G.meta, hud = G.hud, cam = G.cam, lap = Math.floor(ward / 5), W = WARDS[n];
    if (!first) { yield* this.fade(1, 0.6); yield* this.route(n); }
    this.beginAct(n, '無限月蝕', '');
    hud.objective('ENDLESS', `無限月蝕 — ${W.name}` + (lap ? `　${lap + 1} 周目` : ''), '');
    G.checkpoint = null; G.cinematic = false;
    const st = G.stage;
    if (st.setAltitude) { st.setAltitude(0.3); st.climb = 0.01; st.altMax = 0.8; }
    p.place(st.cx, st.cz - (n === 5 ? 5 : 7), 0); cam.snapBehind(0); cam.pitch = 0.18; p.h.setExpression(FACE.battle);
    G.post.u.uFade.value.set(0, 0, 0, 1);
    this.run(this.fade(0, 0.6));
    G.audio.music(W.music);
    hud.shards(M.d.shards, 0, M.nextGoal());
    hud.card(W.name, lap ? `ENDLESS NIGHT — LAP ${lap + 1}` : 'ENDLESS NIGHT');
    yield 0.7;
  }
  // the ward's keeper, without its story: it comes in on the far side, the fight starts at once, and it ends without a scene
  *endlessBoss(n, ward, w) {
    const G = this.G, p = G.player, M = G.meta, hud = G.hud, cam = G.cam, st = G.stage, W = WARDS[n];
    hud.objective(undefined, undefined, `第 ${w} 波　${W.boss}` + (M.d.best >= w ? '' : '　新記録'));
    G.audio.music(null); G.audio.sfx('alarm');
    hud.toast('主、来たる', true);
    if (st.setAltitude) { st.altMax = 1; st.climb = 0.09; yield () => st.alt >= 0.985 || p.dead; st.climb = 0; st.setAltitude(1); cam.shake(0.5); G.audio.sfx('stomp', 0.8); }
    else yield 1.3;
    if (p.dead) return;
    const R = n === 1 ? 9 : 11, far = Math.hypot(p.pos.x - st.cx, p.pos.z - (st.cz + R)) > 7.5 ? 1 : -1;
    const bx = st.cx, bz = st.cz + far * R;
    const boss = new W.Boss(G, bx, bz); G.enemies.push(boss); this.boss = boss;
    boss.place(bx, bz, far > 0 ? Math.PI : 0);
    boss.hp = boss.maxHp = boss.maxHp * (0.8 + 0.2 * ward);
    if (n === 1) {
      // the spider falls out of the sky (she is pushed clear of where it lands)
      let fall = 46, t = 0;
      const tele = st.addTele(bx, bz, 6);
      while (fall > 0) { const dt2 = yield null; t += dt2; fall = Math.max(0, 46 - 62 * t * t); boss.jumpY = fall; tele.w = Math.min(1, t / 0.86); for (const l of boss.legs) { boss.homeWorld(l, l.cur); l.cur.y += fall; } }
      boss.jumpY = 0; st.freeTele(tele);
      for (const l of boss.legs) boss.homeWorld(l, l.cur);
      _a.set(bx, st.groundY + 0.1, bz);
      G.vfx.ring(_a, 1, 12, [2.6, 0.8, 0.6], 0.7); G.vfx.ring(_a, 0.5, 6, [3, 2.4, 2.0], 0.4); G.vfx.burst(_a, 90, { speed: 14, color: [2.2, 1.4, 1.0] });
      G.audio.sfx('bigExplode'); cam.shake(1); G.post.u.uImpact.value = 1; G.impactT = 0.06;
      boss.hullY = 1.0;
      const dx = p.pos.x - bx, dz = p.pos.z - bz, d = Math.hypot(dx, dz);
      if (d < 6.5) { const a = d > 0.1 ? Math.atan2(dx, dz) : Math.PI, nx = bx + Math.sin(a) * 7, nz = bz + Math.cos(a) * 7; p.h.shiftSoft(nx - p.pos.x, 0, nz - p.pos.z); p.pos.x = nx; p.pos.z = nz; p.vel.set(Math.sin(a) * 5, 0, Math.cos(a) * 5); }
    } else {
      G.audio.sfx('teleport'); if (boss.h && boss.h.spawnGhost) boss.h.spawnGhost(0.8, [1.6, 0.5, 0.4], 1.2);
      _a.set(bx, st.groundY + 0.1, bz); G.vfx.ring(_a, 0.3, 4, [3, 1.0, 0.6], 0.6);
    }
    hud.card(W.boss, W.bossEn, true);
    G.audio.music('boss');
    yield 1.2;
    if (p.dead) return;
    hud.boss(boss.name, boss.en);
    boss.begin();
    yield () => !boss.alive || p.dead;
    if (p.dead) return;
    yield () => !this.ultActive;
    G.audio.music(null); G.slowMo(0.25, 1.4);
    if (boss.phantomOut) yield* boss.phantomOut(); else yield () => boss.remove || !G.enemies.includes(boss);
    this.boss = null; hud.boss(null);
    cam.zoomK = 1;
    M.d.boss[n - 1]++; M.run.bosses++; M.dirty++;
    yield 0.5;
    G.audio.music(W.music);
  }
  *endlessOver() {
    const G = this.G, M = G.meta;
    yield 1.5;
    const r = M.endRun() || { cleared: 0, kills: 0, shards: 0, bosses: 0, build: [] };
    G.setDiff(G.diff.name);
    this.enRun = r;
    G.lobbyCtx = r.record ? { kind: 'record', n: r.cleared } : { kind: r.cleared >= 5 ? 'endless' : 'defeat' };
    $('en-title').textContent = r.record ? '新記録' : '無限モードの記録';
    $('en-wave').textContent = `第 ${r.cleared} 波`;
    $('en-best').textContent = `第 ${M.d.best} 波`;
    $('en-kills').textContent = r.kills + (r.bosses ? `（主 ${r.bosses}）` : '');
    const bl = $('en-build'); bl.textContent = '';
    for (const b of r.build || []) { const sp = document.createElement('span'); sp.className = 't-' + b.t + (b.pact ? ' pact' : ''); sp.textContent = b.name + (b.n > 1 ? '×' + b.n : ''); bl.appendChild(sp); }
    this.drawEndlessGoal();
    G.input.exitLock(); if (r.record) G.audio.sfx('rank');
    showPanel('p-endless', true);
  }
  drawEndlessGoal() {
    const M = this.G.meta, g = M.nextGoal(), r = this.enRun || { shards: 0 };
    $('en-shards').textContent = `+${r.shards}　所持 ◆ ${M.d.shards}`;
    $('en-goal').textContent = g < 0 ? '' : g === 0 ? '月片で交換できるものがある。' : `次の一つまで あと ◆ ${g}`;
    $('en-shop').classList.toggle('cont', g === 0);
  }
  // the quality preset decides how finely she is sculpted and how large her face textures are: a change made in the options
  // is taken up at the next safe moment (the title, the start of an act, a retry)
  syncSculpt() {
    const G = this.G, p = G.player;
    if (p && p.h && p.builtFor !== G.qname) p.setLook(G.look);
  }
  beginAct(n, title, sub, stage = n) {
    const G = this.G, p = G.player;
    this.syncSculpt();
    this.clearWorld(); this.loadStage(stage);
    G.act = n; G.state = 'play'; G.hud.show(true);
    p.combat = true; p.control = true; p.h.bladeTarget = 1;
    this.resetStats();
    G.hud.objective(`ACT ${n}`, title, sub || '');
    p.syncHud();
  }
  // one wave (see waves.js), then what she gets back for clearing it
  *wave(spec, label) {
    yield* runWave(this, Array.isArray(spec) ? { list: spec } : spec, label);
  }
  // all the waves of an act, with their story lines and the breather between them
  // (a defeat sends her back to the wave she fell in, not to the start of the act)
  *waves(n, start = 0) {
    const G = this.G, W = WAVES[n] || [];
    for (let i = Math.min(start, Math.max(0, W.length - 1)); i < W.length; i++) {
      const w = W[i];
      G.checkpoint = { act: n, from: 'w' + i };
      if (w.say) G.hud.say(w.say[0], w.say[1], w.say[2] || 3.2);
      yield* this.wave(w, `WAVE ${i + 1} / ${W.length}`);
      if (G.player.dead) yield () => false;      // (she fell before the last of them did: the act waits here for the retry)
      const heal = (w.heal !== undefined ? w.heal : 150) * (G.diff.heal || 1);
      if (heal > 0) G.player.heal(heal);
    }
  }
  *results(title, en) {
    const G = this.G, p = G.player, s = G.stats;
    const time = G.rawTime - s.t0, hits = p.stats.hitsTaken - s.hits0, tech = p.stats.perfect + p.stats.parry - s.tech0;
    let score = 0;
    score += Math.max(0, 40 - hits * 5) + Math.min(30, G.hud.maxCombo * 0.6) + Math.min(20, tech * 4) + Math.max(0, 10 - Math.max(0, time - 180) / 30);
    const rank = score >= 82 ? '月華' : score >= 62 ? '極' : score >= 42 ? '煌' : '閃';
    $('rs-title').textContent = title; $('rs-en').textContent = en; $('rs-rank').textContent = rank;
    $('rs-kills').textContent = s.kills; $('rs-combo').textContent = G.hud.maxCombo; $('rs-hits').textContent = hits; $('rs-tech').textContent = tech;
    $('rs-time').textContent = `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;
    // the act's rank pays a bonus on top of what the fighting earned
    this.rsBonus = G.meta.gain({ 月華: 300, 極: 200, 煌: 120, 閃: 60 }[rank], true);
    G.meta.bondGain(3); G.lobbyCtx = { kind: G.act === 6 ? 'allClear' : 'clear' };
    this.drawResultShards();
    G.input.exitLock(); G.audio.sfx('rank'); if (G.audio.sting) G.audio.sting('results');
    this.resultNext = false; showPanel('p-result', true);
    yield () => this.resultNext;
    showPanel('p-result', false);
  }
  // the road through the castle town, shown between acts (the screen is already black)
  *route(next) {
    const G = this.G, el = $('route');
    if (!el) return;
    const stops = el.querySelectorAll('.st');
    stops.forEach((n, i) => { n.classList.toggle('done', i + 1 < next); n.classList.toggle('next', i + 1 === next); });
    el.style.setProperty('--prog', String((next - 1) / Math.max(1,stops.length - 1)));
    showPanel('route', true); G.audio.sfx('koto', 0.7, 0.8);
    yield 0.15;                      // let the card paint: the build below holds the frame for a moment
    this.prebuildStage(next === 6 ? SEA_STAGE : next);
    yield null;
    let t = 0; while (t < 3.2 && !G.input.anyPress) t += yield null;
    showPanel('route', false);
    yield 0.4;
  }
  *fade(to, dur, col = [0, 0, 0]) {
    const G = this.G, f = G.post.u.uFade.value, from = f.w;
    f.set(col[0], col[1], col[2], from);
    let t = 0;
    while (t < dur) { t += yield null; f.w = lerp(from, to, Math.min(1, t / dur)); }
    f.w = to;
  }
  // ------------------------------------------------------------ ACT 1
  *act1(from) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam;
    this.beginAct(1, '雨の渋谷・第七封鎖区', '');
    G.checkpoint = { act: 1, from };
    p.place(0, -7, 0);
    cam.snapBehind(0); cam.pitch = 0.18;
    const w0 = waveFrom(from);
    if (w0 >= 0) { G.audio.music('battle'); yield 0.4; yield* this.waves(1, w0); G.checkpoint = { act: 1, from: 'boss' }; G.markProg('boss', 1); }
    else if (from !== 'boss') {
      // ---- arrival
      G.cinematic = true; hud.bars(true,true); p.h.bladeTarget = 0; p.h.bladeOn = 0; p.combat = false; p.h.setExpression(FACE.neutral);
      G.post.u.uFade.value.set(0, 0, 0, 1);
      G.audio.music('calm');
      this.run(this.fade(0, 1.6));
      arriveInWard(G, 1);
      yield 2.05;
      hud.say('イナバ', '東京全域に封鎖命令。発令したのはミカゲ様です。', 3.45);
      yield 3.85;
      hud.say('カグヤ', '……これが、地上の雨。悪くないわ。', 3.0);
      yield 3.6;
      hud.say('イナバ', 'カグヤ様、のんびりしてる場合じゃないです！ 機兵反応、四方から！', 3.2);
      yield 2.4;
      p.h.bladeTarget = 1; G.audio.sfx('ignite'); p.combat = true; p.h.setExpression(FACE.battle);
      p.rig.b('handR').getWorldPosition(_a); G.vfx.flare(_a, 2.2, [2.2, 1.6, 3.0], 0.25);
      yield 0.9;
      if (!G.tutDone) {
        // first sortie: Inaba walks her through the moves before the patrol arrives
        cam.stopCine(); cam.snapBehind(0); G.cinematic = false; hud.bars(false);
        yield* tutorial(this);
        hud.objective('ACT 1', '雨の渋谷・第七封鎖区', '');
        this.resetStats();
        G.cinematic = true; hud.bars(true);
        cam.play(() => ({ pos: [p.pos.x + Math.sin(p.yaw + 0.5) * 2.6, 1.45, p.pos.z + Math.cos(p.yaw + 0.5) * 2.6], tgt: [p.pos.x, 1.38, p.pos.z], fov: 34 }));
        yield 0.3;
      }
      hud.card('雨の渋谷', 'ACT 1 — SHIBUYA LOCKDOWN');
      G.audio.music('battle');
      yield 1.2;
      cam.stopCine(); cam.snapBehind(p.yaw); G.cinematic = false; hud.bars(false);
      yield* this.waves(1);
      G.checkpoint = { act: 1, from: 'boss' }; G.markProg('boss', 1);
    } else { G.audio.music('battle'); }
    // ---- boss
    p.heal(350 * (G.diff.heal || 1));
    hud.objective(undefined, undefined, '');
    yield 0.8;
    G.audio.music(null); G.audio.sfx('alarm');
    hud.say('イナバ', '上空に大型反応……多脚戦機です！ 落ちてきます、離れて！', 3.0);
    yield 1.4;
    const boss = new TankBoss(G, 0, 9); G.enemies.push(boss); this.boss = boss;
    boss.place(0, 9, Math.PI);
    G.cinematic = true; hud.bars(true);
    const px = p.pos.x, pz = p.pos.z;
    let fall = 46;
    const tele = G.stage.addTele(0, 9, 6);
    cam.play((t) => ({ pos: [px + 3.5, 1.2, pz - 5.5], tgt: [0, Math.max(2.0, fall * 0.8), 9], fov: 48 }));
    let t = 0;
    while (fall > 0) { const dt2 = yield null; t += dt2; fall = Math.max(0, 46 - 62 * t * t); boss.jumpY = fall; tele.w = Math.min(1, t / 0.86); for (const l of boss.legs) { boss.homeWorld(l, l.cur); l.cur.y += fall; } }
    boss.jumpY = 0; G.stage.freeTele(tele);
    for (const l of boss.legs) boss.homeWorld(l, l.cur);
    _a.set(0, 0.1, 9);
    G.vfx.ring(_a, 1, 12, [2.6, 0.8, 0.6], 0.7); G.vfx.ring(_a, 0.5, 6, [3, 2.4, 2.0], 0.4); G.vfx.burst(_a, 90, { speed: 14, color: [2.2, 1.4, 1.0] });
    G.audio.sfx('bigExplode'); cam.shake(1); G.post.u.uImpact.value = 1; G.impactT = 0.06;
    boss.hullY = 1.0;
    if (Math.hypot(p.pos.x, p.pos.z - 9) < 6) { p.pos.z = 9 - 7; p.place(p.pos.x, p.pos.z, 0); }
    yield 0.5;
    cam.play((tt) => { const k = ease(Math.min(1, tt / 2.2)); return { pos: [lerp(7, -5, k), lerp(1.0, 2.4, k), lerp(1.5, 0.5, k)], tgt: [0, 2.4, 9], fov: 44 }; });
    yield 0.4;
    G.audio.sfx('alarm', 0.8); boss.eyeCharge = 1;
    hud.card('土蜘蛛', 'ASSAULT PLATFORM — TSUCHIGUMO', true);
    yield 1.9;
    boss.eyeCharge = 0;
    hud.boss(boss.name, boss.en);
    G.audio.music('boss');
    cam.stopCine(); cam.snapBehind(p.dirTo(boss.pos)); G.cinematic = false; hud.bars(false);
    boss.state = 'idle'; boss.hittable = true; boss.targetable = true; boss.cool = 1.2;
    hud.say('カグヤ', '大きいだけの鉄屑ね。——脚から落とす。', 3.0);
    hud.say('イナバ', '脚が地面に刺さったらチャンスです。赤い円には入らないで！', 6.6);
    yield () => !boss.alive || p.dead;
    if (p.dead) return;      // (she fell first: a crescent of hers that lands afterwards does not turn the defeat into a win)
    yield () => !this.ultActive;
    G.slowMo(0.25, 1.4); G.audio.music(null);
    yield () => boss.remove || !G.enemies.includes(boss);
    this.boss = null; hud.boss(null);
    yield 0.6;
    G.audio.music('calm');
    p.control = false; p.combat = false; p.anim.play('victory', { blend: 0.25, force: true }); p.h.setExpression(FACE.smile); p.exprLock = 99;
    G.cinematic = true; hud.bars(true);
    const yy = p.yaw;
    cam.play((tt) => { const k = ease(Math.min(1, tt / 3)); const a = yy + lerp(0.9, 0.2, k); return { pos: [p.pos.x + Math.sin(a) * lerp(3.4, 2.5, k), 1.25, p.pos.z + Math.cos(a) * lerp(3.4, 2.5, k)], tgt: [p.pos.x, 1.3, p.pos.z], fov: 36 }; });
    hud.say('カグヤ', '封鎖線、一つ。——この先が、姉さまの城下町ね。', 3.2);
    yield 1.1; p.h.bladeTarget = 0;
    yield 2.4;
    hud.say('イナバ', '秋葉原、浅草、紅ノ塔……関所を三つ抜けないと、〈天ノ柱〉には入れません！', 3.8);
    yield 4.0;
    G.markProg('clear', 1);
    yield* this.results('第七封鎖区、突破', 'ACT 1 CLEAR');
    p.exprLock = 0;
    yield* this.fade(1, 0.8);
    if (DISTRICTS_READY) { yield* this.route(2); this.run(this.act2()); } else this.run(this.act5());
  }
  // ------------------------------------------------------------ ACTS 2-4: the castle town below the pillar
  // One script drives the three districts; what differs is in DISTRICTS (stage, waves, boss, words).
  *district(n, from) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, D = DISTRICTS[n];
    this.beginAct(n, D.title, '');
    G.checkpoint = { act: n, from }; G.saveAct(n);
    const st = G.stage;
    p.place(st.cx, st.cz - 7, 0);
    cam.snapBehind(0); cam.pitch = 0.17;
    G.post.u.uFade.value.set(0, 0, 0, 1);
    this.run(this.fade(0, 1.4));
    const w0 = waveFrom(from);
    if (w0 >= 0) { G.audio.music(D.music || 'battle'); yield 0.6; yield* this.waves(n, w0); G.checkpoint = { act: n, from: 'boss' }; G.markProg('boss', n); }
    else if (from !== 'boss') {
      G.cinematic = true; hud.bars(true,true); p.h.setExpression(FACE.neutral);
      G.audio.music('calm');
      arriveInWard(G, n);
      yield 2.05;
      for (const [who, text, dur] of D.arrive) { hud.say(who, text, dur); yield dur + 0.4; }
      hud.card(D.card, D.cardEn);
      G.audio.music(D.music || 'battle');
      yield 1.6;
      cam.stopCine(); cam.snapBehind(0); G.cinematic = false; hud.bars(false);
      yield* this.waves(n);
      G.checkpoint = { act: n, from: 'boss' }; G.markProg('boss', n);
    }
    // ---- the district's keeper
    p.heal(400 * (G.diff.heal || 1));
    hud.objective(undefined, undefined, '');
    G.audio.music(null);
    yield 0.8;
    G.cinematic = true; hud.bars(true);
    const boss = new D.Boss(G, st.cx, st.cz + 11); G.enemies.push(boss); this.boss = boss;
    boss.place(st.cx, st.cz + 11, Math.PI);
    p.place(st.cx, st.cz - 1.5, 0);
    p.anim.play('ready', { blend: 0.3 });
    if (boss.intro) yield* boss.intro(this);
    else {
      cam.play((t) => { const k = ease(Math.min(1, t / 3.2)); return { pos: [st.cx + lerp(3.4, 1.8, k), st.groundY + lerp(1.1, 1.6, k), st.cz + lerp(15, 7.6, k)], tgt: [st.cx, st.groundY + 1.5, st.cz + 11], fov: lerp(30, 36, k) }; });
      yield 0.8;
      for (const [who, text, dur] of D.meet) { hud.say(who, text, dur); yield dur + 0.4; }
    }
    hud.card(D.bossCard, D.bossEn, true);
    G.audio.music('boss');
    yield 2.0;
    hud.boss(boss.name, boss.en);
    cam.stopCine(); cam.snapBehind(p.dirTo(boss.pos)); G.cinematic = false; hud.bars(false);
    boss.begin();
    if (D.hint) hud.say('イナバ', D.hint, 7.0);
    yield () => !boss.alive || p.dead;
    if (p.dead) return;
    yield () => !this.ultActive;
    G.audio.music(null);
    if (boss.deathScene) yield* boss.deathScene(this);
    else { G.slowMo(0.25, 1.4); yield () => boss.remove || !G.enemies.includes(boss); }
    this.boss = null; hud.boss(null);
    // ---- after the fight
    G.audio.music('calm');
    p.invuln = 0; p.setState('idle');
    p.control = false; p.combat = false; p.anim.play('victory', { blend: 0.25, force: true }); p.h.setExpression(FACE.smile); p.exprLock = 99;
    G.cinematic = true; hud.bars(true);
    const yy = p.yaw;
    cam.play((tt) => { const k = ease(Math.min(1, tt / 3)); const a = yy + lerp(0.9, 0.2, k); return { pos: [p.pos.x + Math.sin(a) * lerp(3.4, 2.5, k), st.groundY + 1.25, p.pos.z + Math.cos(a) * lerp(3.4, 2.5, k)], tgt: [p.pos.x, st.groundY + 1.3, p.pos.z], fov: 36 }; });
    for (const [who, text, dur] of D.after) { hud.say(who, text, dur); yield dur + 0.3; }
    p.h.bladeTarget = 0;
    yield 1.2;
    G.markProg('clear', n);
    yield* this.results(D.clear, `ACT ${n} CLEAR`);
    p.exprLock = 0;
    yield* this.fade(1, 0.8);
    yield* this.route(n + 1);
    this.run(this['act' + (n + 1)]());
  }
  *act2(from) { yield* this.district(2, from); }
  *act3(from) { yield* this.district(3, from); }
  *act4(from) { yield* this.district(4, from); }

  // ------------------------------------------------------------ ACT 5 (the keep: orbital elevator, then Mikage)
  *act5(from) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam;
    this.beginAct(5, '軌道エレベーター〈天ノ柱〉', '');
    // A standalone rematch uses the full mask/clash script but must not
    // overwrite a story save, including on defeat and retry.
    const single = from === 'single';
    G.checkpoint = { act: 5, from };
    if (!single) G.saveAct(5);
    const st = G.stage;
    p.place(0, -5, 0);
    cam.snapBehind(0); cam.pitch = 0.16;
    G.post.u.uFade.value.set(0, 0, 0, 1);
    this.run(this.fade(0, 1.4));
    const w0 = waveFrom(from);
    if (w0 >= 0) {
      st.setAltitude(Math.min(0.7, 0.2 * w0)); st.climb = 0.016; st.altMax = 0.8;
      G.audio.music('battle'); yield 0.6; yield* this.waves(5, w0); G.checkpoint = { act: 5, from: 'boss' }; G.markProg('boss', 5);
    } else if (!single && from !== 'boss') {
      st.setAltitude(0.0); st.climb = 0.016; st.altMax = 0.8;
      G.cinematic = true; hud.bars(true,true); p.h.setExpression(FACE.neutral);
      G.audio.music('calm');
      arriveInWard(G, 5);
      yield 2.05;
      hud.say('イナバ', '昇降リフト、上昇開始。天頂デッキまで……迎撃機、来ます！', 3.6);
      yield 3.4;
      hud.card('天ノ柱', 'ACT 5 — ORBITAL ELEVATOR');
      G.audio.music('battle');
      yield 1.6;
      cam.stopCine(); cam.snapBehind(0); G.cinematic = false; hud.bars(false);
      yield* this.waves(5);
      G.checkpoint = { act: 5, from: 'boss' }; G.markProg('boss', 5);
    } else { st.setAltitude(0.8); }
    // ---- arrival at the zenith deck
    p.heal(400 * (G.diff.heal || 1));
    hud.objective(undefined, undefined, '');
    st.altMax = 1; st.climb = 0.07;
    G.audio.music(null);
    yield () => st.alt >= 0.985;
    st.climb = 0; st.setAltitude(1);
    cam.shake(0.5); G.audio.sfx('stomp', 0.8);
    hud.objective('ACT 5', '天頂デッキ・月直下', '');
    yield 0.8;
    // ---- dock above the courtyard and descend toward the moonlit keep
    const replayDeck = single || from === 'boss';
    G.cinematic = true; hud.bars(true,!replayDeck);
    p.place(0, -1.5, 0);
    p.anim.play('ready', { blend: 0.3 });
    if (replayDeck) cam.play((t) => {
      const k=ease(Math.min(1,t/2.49)),pitch=1.498-1.37*k;
      const x=-2.51+.7*k,y=.69+.18*k,z=-7.2+.51*k;
      return { pos:[x,y,z],tgt:[x+2.81*Math.cos(pitch),y+31*Math.sin(pitch),z+31*Math.cos(pitch)],fov:55-7*k };
    });
    else cam.play(storyFlight('keep', G.camera.aspect));
    yield .46;
    hud.say('イナバ', '正面、ミカゲ様です。', 1.76);
    yield 2.05;
    // Her greeting comes over a wide shot. Stay on one side of the sisters' eyeline.
    const boss = new RivalBoss(G, 0, 11); G.enemies.push(boss); this.boss = boss;
    boss.place(0, 11, Math.PI);
    boss.h.setExpression(FACE.soft);
    boss.h.bladeTarget = 0;
    cam.play((t) => {
      const k = ease(Math.min(1,t/2.86));
      return {pos:[1.56-.52*k, .89+.28*k, 5.39+1.49*k],tgt:[.04,1.18,11],fov:34-2*k};
    });
    G.audio.sfx('teleport');
    _a.set(0, st.groundY + .1, 11); G.vfx.ring(_a, .3, 4, [3, 1.0, .6], .6);
    yield .48;
    hud.say('ミカゲ', '——そこまでよ、カグヤ。', 2.18);
    yield 2.62;
    cam.play((t) => {
      const k = ease(Math.min(1, t/3.2));
      return {pos:[.72-.23*k,1.61,-.02-.16*k],tgt:[.105,1.532,-1.5],fov:28};
    });
    p.h.setExpression(FACE.neutral); p.exprLock = 3.47;
    hud.say('カグヤ', '姉さま、関所を開けて。みんなを家に帰して。', 2.92);
    yield 3.22;
    // Portrait on a longer lens. Her eyes meet Kaguya's before the smile fades.
    boss.h.blinkT = .74;
    cam.play((t) => {
      const k = ease(Math.min(1,t/3.68));
      return {pos:[.371-.206*k,1.651-.039*k,9.496+.19*k],tgt:[.097-.02*k,1.572+.008*k,10.966],fov:23.8-1.95*k};
    });
    yield .31;
    hud.say('ミカゲ', '私が封鎖を解けば、帝は月から軍を送る。東京を戦場にする気？', 3.62);
    yield 3.94;
    // Hold on Kaguya as she offers her sister a way to keep the fight off the streets.
    cam.play((t) => {
      const k = ease(Math.min(1,t/3.2));
      return {pos:[.43-.18*k,1.51+.04*k,-.09-.20*k],tgt:[.06,1.534,-1.5],fov:26-2*k};
    });
    p.h.setExpression(FACE.battle); p.exprLock = 3.4;
    hud.say('カグヤ', 'だから、ここで食い止めるの。姉さまと私で。', 2.94);
    yield 3.25;
    boss.h.blinkT = .01;
    yield .105;
    boss.h.setExpression(FACE.neutral);
    cam.play((t) => {
      const k = ease(Math.min(1,t/5.9));
      return {pos:[.56+.32*k,1.574-.325*k,9.29-1.11*k],tgt:[.044,1.474-.22*k,11],fov:26.5+6*k};
    });
    hud.say('ミカゲ', '二人とも倒れたら、誰が東京を守るの？', 2.79);
    yield 3.1;
    boss.h.bladeTarget = 1;
    hud.say('ミカゲ', '——最後の関所は、この私。', 2.02);
    yield 2.33;
    boss.h.setExpression(FACE.battle);
    hud.card('ミカゲ', 'IMPERIAL BLADE SAINT — MIKAGE', true);
    G.audio.music('boss');
    yield 2.0;
    hud.boss(boss.name, boss.en);
    cam.stopCine(); cam.snapBehind(p.dirTo(boss.pos)); G.cinematic = false; hud.bars(false);
    boss.begin();
    hud.say('イナバ', '白く光るまで待って！　最後の一撃を弾けば隙ができます。', 5.2);
    yield () => !boss.alive;
    yield () => !this.ultActive;
    if (p.dead) return;
    G.meta.count('mikage');
    if (G.diff.name === 'hard') G.meta.count('shura');
    G.meta.save();
    if (!single) {
      G.markProg('clear', 5);
      G.saveAct(6);
    }
    G.audio.music(null);
    yield* boss.deathScene(this);
    this.boss = null; hud.boss(null);
    if (single) {
      yield* this.results('ミカゲ撃破', 'DUEL COMPLETE');
      yield* this.fade(1, .8);
      G.checkpoint = null;
      this.toTitle();
      return;
    }
    // Reframe the pillar as a launch point. Match the pale sky across
    // the fade with the Earth rising over the water in the next shot.
    hud.say('カグヤ', '姉さま、ここをお願い。帝には私が会いに行く。', 3.08);
    p.h.setExpression(FACE.battle);
    cam.play(t => {
      const k = ease(Math.min(1, t / 3.7));
      return {pos:[p.pos.x - 2.1, .62 + .46*k, p.pos.z - 4.7 - k],
        tgt:[p.pos.x + .23 + 1.5*k, 1.38 + 4.15*k, p.pos.z + 2.63*k], fov:38 + 11*k};
    });
    yield 2.72;
    G.audio.music(null);
    G.audio.sfx('teleport', .76, .81);
    yield* this.fade(1, .94, [.82,.89,1]);
    yield* this.route(6);
    yield* this.act6('arrival');
  }
  // ------------------------------------------------------------ ACT 6 (Sea of Tranquility)
  *act6(from) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, d = EMPEROR;
    const arrival = from === 'arrival', rematch = from === 'boss';
    const charge = arrival ? Math.max(50,p.ult) : 50;
    const tally = arrival ? G.stats : null, priorCombo = hud.maxCombo;
    this.beginAct(6, d.arenaName, '', SEA_STAGE);
    if (tally) { G.stats = tally; hud.maxCombo = priorCombo; } // one rank for both battles
    G.checkpoint = {act:6, from:'boss'};
    G.saveAct(6); G.markProg('boss', 6);
    p.reset(); p.place(0,-5.4,0);
    p.ult = charge; p.skillCD = 0; p.control = false; p.invuln = 99; p.exprLock = 0;
    p.h.setExpression(FACE.battle); p.h.bladeTarget = 1; p.syncHud();
    G.cinematic = true; hud.bars(true);
    const boss = new EmperorBoss(G,0,4.7,d);
    this.boss = boss; G.enemies.push(boss); boss.place(0,4.7,Math.PI);
    boss.holdDefeat = true;
    // Match the end of the crane shot to combat, including the wider
    // follow distance used to keep the emperor's staff in frame.
    const side = establishSide(d.arena);
    cam.snapBehind(0); cam.yaw += .38*side; cam.focusSide = side; cam.pitch = .012;
    cam.focus = boss.pos.clone(); cam.focusW = .9; cam.dist = cam.distT = 7.65;
    cam.target.set(0,2.49,p.pos.z + .63);
    const wash = arrival ? [.82,.89,1] : [0,0,0];
    G.post.u.uFade.value.set(...wash,1);
    this.run(this.fade(0, rematch ? .47 : 1.1, wash));
    G.audio.music('boss');
    const shot = establishShot(d.arena, cam.followPose(G), G.camera.aspect);
    if (rematch) {
      cam.play(() => cam.followPose(G));
      yield .76;
    } else {
      // Let the Earth and the full imperial seal read before the title.
      // Join the existing waterline track at its first pose.
      cam.play(storyFlight(6, G.camera.aspect, shot.fn()));
      yield SEA_REVEAL;
      cam.play(shot.fn);
      hud.card(d.arenaName, 'ACT 6');
      while (shot.left > 2.01) shot.advance(yield null);
      cam.play(t => {
        const k = ease(Math.min(1,t/3.45)), r = 8.51 - 2.72*k;
        return {pos:[2.18-1.62*k,2.27+2.36*k,4.7-r],tgt:[0,6.66+.82*k,4.7],fov:42-9*k};
      });
      hud.say(d.name, d.opening, 3.05);
      yield 3.42;
      cam.play(t => {
        const k = ease(Math.min(1,t/3.52));
        return {pos:[.67-.22*k,1.43+.09*k,-3.4-.31*k],tgt:[.04,1.464,-5.4],fov:28-3*k};
      });
      hud.say('カグヤ', '兵を引いて。月に攻め込む者は、私たちが止める。', 3.24);
      yield 3.58;
      hud.card(d.name, d.en, true);
      cam.play(shot.fn);
      while (shot.left > 0) shot.advance(yield null);
    }
    cam.stopCine(); hud.bars(false); hud.boss(d.name,d.en);
    G.cinematic = false; p.control = true; p.invuln = .35; G.input.flush();
    boss.begin();
    if (!rematch) hud.say('イナバ',d.brief,4.33);
    yield () => !boss.alive || p.dead;
    if (p.dead) return;
    yield () => !this.ultActive;
    // Save before the epilogue so leaving during the last camera move
    // can't lose the win. The rank appears after the fleet withdraws.
    G.meta.count('clear'); G.meta.save();
    G.markProg('clear',6); G.checkpoint = null; G.saveAct(1);
    G.cinematic = true; hud.bars(true); hud.clearSay(); hud.boss(null);
    G.projectiles.length = 0; p.target = null; p.control = false; p.invuln = 99;
    p.setState('ult'); p.vel.set(0,0,0); p.anim.play('ready',{blend:.17,force:true});
    G.audio.music(null); G.slowMo(.4, .69);
    p.face(p.dirTo(boss.pos));
    const {x,z} = boss.pos, az = boss.yaw;
    cam.play(t => {
      const k = ease(Math.min(1,t/4.08)), r = 12.4 + 2.18*k, a = az + .82 - .32*k;
      return {pos:[x+Math.sin(a)*r,2.17+1.62*k,z+Math.cos(a)*r],tgt:[x,5.69-.32*k,z],fov:43+6*k};
    });
    yield .61;
    hud.say(d.name,'全軍、帰還せよ。地上はお前たちに任せる。',3.18);
    yield 3.24;
    boss.holdDefeat = false; this.boss = null;
    G.audio.sfx('koto', .79, .76); G.audio.music('calm');
    G.vfx.motes(V(x,.41,z), 3.5, 58, [1.9,1.28,.53]);
    G.vfx.ring(V(x,.08,z), .46, 6.36, [.52,1.28,1.74], 1.13);
    yield 1.32;
    boss.remove = true;
    p.combat = false; p.anim.play('victory',{blend:.25,force:true});
    p.h.setExpression(FACE.soft); p.exprLock = 99;
    const yaw = p.yaw;
    cam.play(t => {
      const k = ease(Math.min(1,t/5.04)), a = yaw-.75+.67*k, r = 3.36-1.47*k;
      return {pos:[p.pos.x+Math.sin(a)*r,1.14+.36*k,p.pos.z+Math.cos(a)*r],
        tgt:[p.pos.x,1.24+.23*k,p.pos.z],fov:36-7*k};
    });
    yield 1.1; p.h.bladeTarget = 0;
    hud.say('イナバ','カグヤ様、渋谷の電車が動きました！',2.72);
    yield 3.01;
    p.h.setExpression(FACE.smile);
    hud.say('カグヤ','じゃあ、私たちも帰ろうか。',2.24);
    yield 2.61;
    // The last picture is home across the water. Cut on the change
    // of angle so she faces Earth wherever the last exchange took place.
    p.place(p.pos.x, p.pos.z, Math.atan2(.34,1));
    cam.play(t => {
      const k = ease(Math.min(1,t/5.17));
      return {pos:[p.pos.x-.82-1.84*k,.66+.26*k,p.pos.z-3.81-3.14*k],
        tgt:[p.pos.x-.14+.08*k,1.58+1.21*k,p.pos.z+2*k],fov:45+14*k};
    });
    yield 2.35;
    yield* this.results('東京・封鎖解除', 'ALL CLEAR — THANK YOU FOR PLAYING');
    yield* this.fade(1, 1.0);
    p.exprLock = 0;
    this.toTitle();
  }
  // ------------------------------------------------------------ ultimate: 朧月・千刃繚乱
  runUlt() { this.run(this.ultSeq()); }
  *ultSeq() { yield* zanshinSequence(this); }
}
