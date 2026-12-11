// キャラクター調整: her hair, her eyes, the light of her blade, what she wears — one room for all of it (the wardrobe, the
// viewer and the studio of the first game are gone). She stands where the lobby left her and can be turned and looked at
// closely — and touched: she answers. Made for 月の箱庭 (hako/custom.js) and seated here on this game's player and camera.
import { HAIR_TONES, HAIR_CUTS, EYE_TONES, BLADE_TONES, SUIT_TONES, SUIT_STYLES, SUIT_FALLBACK, suitStyleOf, START_LOOK } from '../char/palettes.js';
import { FACE } from '../char/face_tex.js';
import { $ } from './hud.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V();
export const DEFAULT_SEL = { cut: 'silk', hair: 'yoi', eye: 'sumire', blade: 'sumire', suit: 'kuro', style: 2, blush: 2 };
// 頬の赤み: how much colour her cheeks carry (the key is kept; the number is what the face is painted with — 1: as she was drawn)
// (a8: what was 濃いめ is 普通 now — at half strength 薄め could hardly be told from なし — and 薄め is what she was first drawn with)
export const BLUSH = [{ key: 0, name: 'なし', k: 0 }, { key: 1, name: '薄め', k: 1 }, { key: 2, name: '普通', k: 1.9 }, { key: 3, name: '濃いめ', k: 2.8 }];      // (what she wears unless told otherwise: 流線)
export function selLook(sel) {
  const s = Object.assign({}, DEFAULT_SEL, sel || {}), h = HAIR_TONES[s.hair] || HAIR_TONES.yoi, b = BLADE_TONES[s.blade] || BLADE_TONES.sumire, c = SUIT_TONES[s.suit] || SUIT_TONES.kuro;
  let st = suitStyleOf(s.style); if (st.seasonal && !inSeason()) st = SUIT_FALLBACK;      // (a cut that is gone, or out of season: 流線)
  const style = st.key;
  return { hair: HAIR_CUTS[s.cut] ? s.cut : 'silk', hairCol: h.hairCol, tipCol: h.tipCol, eyeTone: EYE_TONES[s.eye] ? s.eye : 'sumire', bladeCol: b.col, suitCol: st.clothes && !st.tint ? SUIT_TONES.kuro.col : style === 7 && c.china ? c.china : c.col, subCol: '#e9ebf2', suitStyle: style, blush: (BLUSH.find((x) => x.key === +s.blush) || BLUSH[2]).k };
}
// サンタ is for the season only: from the first of December to the twenty-sixth
export const inSeason = () => { const d = new Date(); return d.getMonth() === 11 && d.getDate() <= 26; };
const pick = (a) => a[(Math.random() * a.length) | 0];
const LINES = {
  head: [['……ふふ。少し、気が抜けてしまうわね。', 'smileClosed'], ['髪が乱れるでしょう。……優しくしてね。', 'smile'], ['……ありがとう。少し落ち着いたわ。', 'smileClosed'], ['……悪くないわね、こういうのも。', 'smileClosed']],
  face: [['ちょっと、近いわ。', 'surprised'], ['……頬をつつくのは、不敬よ。', 'neutral'], ['顔に何か付いている？ ——付いていないなら、手を引きなさい。', 'cat']],
  chest: [['わっ……急に触れたら、驚くでしょう。', 'surprised'], ['……近いわ。少し、落ち着いて。', 'surprised'], ['もう……目を見て、話して。', 'soft']],
  hip: [['っ……後ろから触れるのは、不意打ちよ。', 'surprised'], ['……そこは、鞘を提げる場所でもないわ。', 'cat'], ['背を預けたのは、信じているからよ。……手は引きなさい。', 'soft']],
  cloth: [['……どうしたの？ 出かける準備なら、できているわ。', 'soft'], ['服に何か付いていた？ ……ありがとう。', 'soft'], ['この姿、似合っているかしら。', 'smile']],
  arm: [['なに？ 用があるなら、口で言いなさい。', 'neutral'], ['肩が凝っているように見える？ ……少しだけね。', 'soft']],
  hand: [['手は、刀を握るためにあるの。……今は、空いているけれど。', 'soft'], ['握手？ 地上の挨拶ね。——いいわ。', 'smile']],
  sword: [['〈朧月〉が気になる？ ——刃には、触れないで。', 'neutral'], ['光刃は、月の光を束ねたものよ。熱くはないわ。……斬れるけれど。', 'cat']],
  much: [['しつこいわよ。……斬られたいの？', 'battle'], ['もう。——そんなに構ってほしいなら、月を斬りに行きましょう。', 'cat']],
  change: { cut: [['前髪ひとつで、顔つきも変わるものね。', 'smile'], ['……どう？ こういうのも、悪くないでしょう。', 'soft']], hair: [['……髪の色ひとつで、気分も変わるものね。', 'smile'], ['どうかしら。月の下で映える？', 'soft']], eye: [['目を、よく見て。……そんなに近くなくていいわ。', 'cat'], ['この色の瞳も、悪くないでしょう。', 'smile']],
    blade: [['〈朧月〉の光が変わったわ。——斬れ味は、同じよ。', 'neutral'], ['いい光。夜の街に、よく通るわ。', 'smile']], suit: [['月鋼は、どの色でも私の鎧よ。', 'soft']], blush: [['……頬が赤い？ 気のせいよ。', 'cat'], ['顔色ひとつで、印象は変わるものね。', 'soft']], style: [['動きやすいわ。……見すぎよ。', 'cat'], ['線が増えると、少し気恥ずかしいわね。', 'soft']],
    wear: { 7: [['立ち襟は、背筋が伸びるわね。', 'soft'], ['裾が長いと、歩き方まで変わるものね。', 'smile']], 8: [['帯を締めると、気も締まるわ。', 'smile'], ['左前にはしていないわ。……確かめなくていいの。', 'cat']], 9: [['背中の線……あなたの目が追う場所、ということ？', 'cat'], ['走ると光が尾を引くわ。悪くないでしょう。', 'smile']], 11: [['鍛錬は裏切らないわ。……見物は構わないけれど。', 'smile'], ['軽いわね、これ。よく動ける。', 'soft']], 4: [['普段着よ。……これで月を取り返しに行くの？', 'soft'], ['落ち着くわ、この服。', 'smile']], 5: [['風が通るわね、これは。', 'neutral'], ['動きやすいわ。……見すぎよ。', 'cat']], 6: [['季節ものよ。……笑ったら斬るわ。', 'cat'], ['今だけよ。似合うかどうかは、聞かないで。', 'soft']] } },
};

// the look the game builds her from, for a selection
export const lookOf = (sel) => ({ ...START_LOOK, ...selLook(sel) });
// What the player has chosen, as it was kept. (The suit she starts in became 流線: whoever was still in the old one, 刻印, is
// moved over once — after that it is theirs to choose.)
export function loadSel(store) {
  const sel = Object.assign({}, DEFAULT_SEL, store.get('sel', {})); sel.style = suitStyleOf(sel.style).key;
  if (store.get('selV', 1) < 2) { if (sel.style === 3) { sel.style = 2; if (store.get('sel', null)) store.set('sel', sel); } store.set('selV', 2); }
  return sel;
}

export class Custom {
  constructor(G, store) {
    this.G = G; this.store = store; this.on = false; this.yaw = 0; this.base = 0; this.face = false; this.sayT = 0; this.reactAt = 0; this.taps = 0; this.tapT = 0; this.drag = null;
    G.sel = loadSel(store);
    this._chips();
    $('cu-done').addEventListener('click', () => this.close());
    $('cu-view').addEventListener('click', () => { this.face = !this.face; $('cu-view').textContent = this.face ? '全身を見る' : '顔を見る'; G.audio.sfx('ui', 0.5); });
    $('cu-reset').addEventListener('click', () => { G.sel = Object.assign({}, DEFAULT_SEL); this._apply(); G.audio.sfx('ui', 0.5); });
    const el = G.renderer.domElement;
    el.addEventListener('pointerdown', (e) => { if (this.on) this.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, t: performance.now(), moved: 0, id: e.pointerId }; });
    window.addEventListener('pointermove', (e) => { const d = this.drag; if (!d || !this.on || e.pointerId !== d.id) return; const dx = e.clientX - d.lx; d.lx = e.clientX; d.moved += Math.abs(dx) + Math.abs(e.clientY - d.y) * 0.2; if (d.moved > 7) this.yaw += dx * 0.009; });
    const up = (e) => { const d = this.drag; if (!d || e.pointerId !== d.id) return; this.drag = null; if (this.on && d.moved <= 7 && performance.now() - d.t < 500) this.tap(e.clientX, e.clientY); };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', () => { this.drag = null; });
  }
  _chips() {
    const mk = (k, key, name, sw) => `<button type="button" class="chip${sw ? '' : ' nos'}" data-k="${k}" data-v="${key}">${sw ? `<i style="background:${sw}"></i>` : ''}${name}</button>`;
    const eyeSw = (key) => { const t = EYE_TONES[key]; if (!t.pair) return `linear-gradient(180deg, ${t.deep}, ${t.mid} 45%, ${t.pale})`; const a = EYE_TONES[t.pair[0]], b = EYE_TONES[t.pair[1]]; return `linear-gradient(90deg, ${a.mid} 50%, ${b.mid} 50%)`; };
    const rows = {
      cut: Object.keys(HAIR_CUTS).map((k) => mk('cut', k, HAIR_CUTS[k].name, '')),
      hair: Object.keys(HAIR_TONES).map((k) => mk('hair', k, HAIR_TONES[k].name, `linear-gradient(160deg, ${HAIR_TONES[k].hairCol} 55%, ${HAIR_TONES[k].tipCol} 55%)`)),
      eye: Object.keys(EYE_TONES).filter((k) => !EYE_TONES[k].hidden).map((k) => mk('eye', k, EYE_TONES[k].name, eyeSw(k))),
      blade: Object.keys(BLADE_TONES).map((k) => mk('blade', k, BLADE_TONES[k].name, `radial-gradient(circle, #fff 22%, ${BLADE_TONES[k].col} 60%)`)),
      suit: Object.keys(SUIT_TONES).map((k) => mk('suit', k, SUIT_TONES[k].name, SUIT_TONES[k].col)),
      blush: BLUSH.map((x) => mk('blush', x.key, x.name, '')),
      style: SUIT_STYLES.filter((s) => !s.seasonal || inSeason()).map((s) => mk('style', s.key, `<span>${s.name}</span>` + (s.note ? `<small>${s.note}</small>` : '') + (s.seasonal ? '<small>期間限定</small>' : ''), '')),
    };
    document.querySelectorAll('#custom .chips').forEach((box) => { box.innerHTML = rows[box.dataset.k].join(''); });
    $('custom').addEventListener('click', (e) => {
      const c = e.target.closest('.chip'); if (!c) return;
      const k = c.dataset.k, v = k === 'style' || k === 'blush' ? +c.dataset.v : c.dataset.v; if (this.G.sel[k] === v) return;
      this.G.sel[k] = v; this._apply(); this.G.audio.sfx('uiOk', 0.5);
      const said = k === 'style' && LINES.change.wear[v] ? LINES.change.wear[v] : LINES.change[k]; if (said) this.speak(pick(said));
    });
    this._mark();
  }
  _mark() { const s = this.G.sel; document.querySelectorAll('#custom .chip').forEach((c) => c.classList.toggle('on', String(s[c.dataset.k]) === c.dataset.v)); const so = suitStyleOf(s.style); $('cu-suitcol').style.opacity = so.clothes && !so.tint ? 0.35 : 1; }
  // she is built again from the selection, where she stands
  _apply() {
    const G = this.G, p = G.player;
    this.store.set('sel', G.sel); G.look = lookOf(G.sel); G.lookDirty = true;
    p.setLook(G.look); p.anim.play('stand', { blend: 0, force: true });
    this._mark();
  }
  open() {
    const G = this.G, p = G.player;
    if (this.on || G.state !== 'title') return;
    this.on = true; this.yaw = 0; this.face = false; this.base = p.yaw; this.taps = 0; $('cu-view').textContent = '顔を見る';
    G.state = 'viewer'; $('title').classList.add('hidden'); if (G.lobby) G.lobby.leave();
    p.viewPose = 'stand'; p.viewFace = FACE.soft; p.patT = 0; p.anim.play('stand', { blend: 0.3, force: true }); p.h.bladeTarget = 1;
    if (G.flow && G.flow.viewer) G.flow.viewer.dist = 3.1;
    $('custom').classList.remove('hidden');
    // her space -> the world: x to her left... z the way she faced when the room opened
    const bx = p.pos.x, by = p.pos.y, bz = p.pos.z, cy = Math.cos(this.base), sy = Math.sin(this.base);
    const W = (x, y, z) => [bx + x * cy + z * sy, by + y, bz - x * sy + z * cy];
    G.cam.play(() => {
      const t = G.rawTime, F = this.frame(this.face);
      G.focusBlur = this.face ? 12 : 7;
      return this.face ? { pos: W(F.off + Math.sin(t * 0.3) * 0.02, 1.6, F.d), tgt: W(F.off, 1.57, 0), fov: 30 }
        : { pos: W(F.off + Math.sin(t * 0.25) * 0.05, F.side ? 1.0 : 1.3, F.d), tgt: W(F.off, F.side ? 0.86 : 0.62, 0), fov: 30 };
    });
    this.speak(['どこか、変えたいところがあるの？', 'soft'], 0.5);
  }
  // Where she stands on the screen while the list is open. Beside her (a screen wider than 760px: the list is at the right),
  // she is put in the middle of what the list leaves free and far enough off to be clear of it — measured from the list as
  // it is on this screen, so a smaller window moves her over and back instead of letting the list cover her. On a narrow
  // screen the list is a sheet along the bottom and she keeps the middle. d: the camera's distance; off: metres the camera
  // stands to her left of straight on (which puts her to the left on the screen).
  frame(face) {
    const G = this.G, card = (this.card || (this.card = document.querySelector('.cu-card'))).getBoundingClientRect(), asp = G.w / G.h, T = 2 * Math.tan(15 * Math.PI / 180);      // (the height seen, per metre of distance: the lens is 30°)
    const side = G.w > 760 && card.width > 0 && card.left > G.w * 0.22;
    const free = side ? (card.left - 10) / G.w : 1, need = face ? 0.66 + 0.3 * Math.min(1, Math.max(0, (1.3 - asp) / 0.5)) : 1.12;      // the free strip's share of the width; the width she takes in metres (her head, her hair and the start of her shoulders — more of her on a tall screen, which shows her arms too — or all of her with the blade out)
    const d = Math.max(face ? 1.02 : side ? 4.25 : 5.2, need / (free * 0.94 * asp * T));
    return { d, side, off: side ? (0.5 - free / 2) * d * T * asp : 0 };
  }
  close() {
    const G = this.G, p = G.player;
    if (!this.on) return;
    this.on = false; $('custom').classList.add('hidden'); $('cu-say').classList.remove('on'); this.sayT = 0;
    G.audio.sfx('uiOk', 0.6);
    $('title').classList.remove('hidden');
    // a changed look also changes her HUD portrait and cut-in
    if (G.lookDirty) { G.lookDirty = false; p.viewPose = null; try { G.renderPortraits(); } catch (e) { /* keep the old portrait */ } }
    p.viewPose = null; G.flow.lobbyOn = true; G.flow.titleScene(); if (G.lobby) G.lobby.enter(true);
    if (this.onClose) this.onClose();
  }
  speak(line, delay = 0) {
    const G = this.G, f = FACE[line[1]] !== undefined ? FACE[line[1]] : FACE.neutral;
    setTimeout(() => {
      if (!this.on) return;
      const text = G.t ? G.t(line[0]) : line[0];
      $('cu-say-t').textContent = text; $('cu-say').classList.add('on'); this.sayT = 2.6 + text.length * (/[぀-ヿ一-鿿가-힯]/.test(text) ? 0.07 : 0.035);
      G.player.viewFace = f; G.player.h.setExpression(f);
    }, delay * 1000);
  }
  // which part of her is under a point on the screen
  zone(x, y) {
    const G = this.G, H = G.player, h = H.h, cam = G.camera, r = G.renderer.domElement.getBoundingClientRect();
    const scr = (v) => { _b.copy(v).project(cam); return [r.left + (_b.x * 0.5 + 0.5) * r.width, r.top + (-_b.y * 0.5 + 0.5) * r.height, _b.z]; };
    const P = (n, dx = 0, dy = 0, dz = 0) => { const b = h.rig.b(n); if (!b) return null; b.getWorldPosition(_a); _a.x += dx; _a.y += dy; _a.z += dz; return scr(_a); };      // a bone's place on the screen
    const ppm = (() => { const a = P('chest'), b = P('chest', 0, 0.1, 0); return Math.hypot(a[0] - b[0], a[1] - b[1]) * 10; })();      // pixels in a metre, where she stands
    const fx = Math.sin(H.yaw), fz = Math.cos(H.yaw);
    h.rig.b('hips').getWorldPosition(_a); const cdx = cam.position.x - _a.x, cdz = cam.position.z - _a.z, seen = (fx * cdx + fz * cdz) / (Math.hypot(cdx, cdz) || 1);      // 1: she faces the camera · -1: her back is to it
    this.pts = { bustL: P('bustL'), bustR: P('bustR'), gluteL: P('gluteL'), gluteR: P('gluteR') };
    // (from behind or beside, the seat is its own place; from the front the same spot is her clothes)
    const Z = [['head', P('head', 0, 0.2, 0), 0.085], ['face', P('head', fx * 0.06, 0.1, fz * 0.06), 0.068], ['chest', P('chest', fx * 0.07, 0.03, fz * 0.07), 0.115],
      ['hand', P('handL'), 0.075], ['hand', P('handR'), 0.075], ['arm', P('farmL'), 0.07], ['arm', P('farmR'), 0.07], ['arm', P('uarmL', 0, -0.1, 0), 0.07], ['arm', P('uarmR', 0, -0.1, 0), 0.07],
      ...(seen < 0.3 ? [['cloth', P('hips', 0, 0.11, 0), 0.11], ['hip', P('hips', -fx * 0.08, -0.04, -fz * 0.08), 0.17]] : [['cloth', P('hips', 0, 0.04, 0), 0.19]]), ['cloth', P('spine', 0, 0.02, 0), 0.12], ['cloth', P('shinL', 0, 0.2, 0), 0.23], ['cloth', P('shinR', 0, 0.2, 0), 0.23], ['cloth', P('shinL', 0, -0.2, 0), 0.22], ['cloth', P('shinR', 0, -0.2, 0), 0.22]];
    let best = null, bd = 1;
    for (const [name, sp, rad] of Z) { if (!sp || sp[2] > 1) continue; const d = Math.hypot(sp[0] - x, sp[1] - y) / (rad * ppm); if (d < bd) { bd = d; best = name; } }
    if (h.bladeWorld && h.bladeOn > 0.5) { h.bladeWorld(_a, _c); _a.lerp(_c, 0.55); const s = scr(_a), d = Math.hypot(s[0] - x, s[1] - y) / (0.09 * ppm); if (d < bd) { bd = d; best = 'sword'; } }
    return best;
  }
  // What is soft answers a touch as flesh does: pressed in and a little up, it comes back past where it was and settles.
  // The side that was touched moves more. (The springs are the ones that move her when she runs: char/jiggle.js.)
  bounce(where, x, y) {
    const h = this.G.player.h, J = h.jiggles, pts = this.pts; if (!J || !pts || !J.length) return;
    const pair = where === 'chest' ? [[0, pts.bustL], [1, pts.bustR]] : [[2, pts.gluteL], [3, pts.gluteR]];
    const d = pair.map(([, sp]) => (sp ? Math.hypot(sp[0] - x, sp[1] - y) : 1e9)), near = d[0] <= d[1] ? 0 : 1;
    pair.forEach(([i], k) => { const g = k === near ? 1 : 0.55; if (J[i] && J[i].impulse) J[i].impulse({ x: (i % 2 ? -1 : 1) * 0.06 * g, y: 0.2 * g, z: (where === 'chest' ? -0.5 : 0.56) * g }, where === 'chest' ? 0.6 : 0.68); });
  }
  tap(x, y) {
    const where = this.zone(x, y); if (!where) return;
    if (where === 'chest' || where === 'hip') this.bounce(where, x, y);      // (at once, whatever she has to say about it)
    const G = this.G, now = performance.now(); if (now - this.reactAt < 650) return;
    this.reactAt = now; if (now - this.tapT > 9000) this.taps = 0; this.tapT = now; this.taps++;
    if (this.taps >= 6) { this.taps = 2; this.speak(pick(LINES.much)); G.player.patT = 0; return; }
    this.speak(pick(LINES[where]));
    if (where === 'face' || where === 'chest' || where === 'hip' || where === 'head') G.player.patT = 3;      // (she colours: player.js holds the blush while this runs)
    G.audio.sfx(where === 'head' ? 'heal' : 'ui', where === 'head' ? 0.3 : 0.5, where === 'head' ? 1.3 : 1);
  }
  // her turn, the words by her head
  update(dt) {
    if (!this.on) return;
    const G = this.G, H = G.player;
    H.yaw = H.yawT = this.base + this.yaw;
    const wide = this.frame(false).side;
    const say = $('cu-say');
    if (this.sayT > 0) {
      this.sayT -= dt; if (this.sayT <= 0) { say.classList.remove('on'); H.viewFace = FACE.soft; H.h.setExpression(FACE.soft); }
      const b = H.h.rig.b('head'); b.getWorldPosition(_a); _a.y += 0.3; _a.project(G.camera);
      const x = (_a.x * 0.5 + 0.5) * G.w, y = (-_a.y * 0.5 + 0.5) * G.h;
      // (beside the list, the bubble keeps clear of it: on her other side when there is no room between)
      const card = wide ? (this.card || (this.card = document.querySelector('.cu-card'))).getBoundingClientRect().left : G.w;
      say.style.maxWidth = ''; let sw = say.offsetWidth || 240, bx = x + 46;
      if (bx + sw > card - 10) { say.style.maxWidth = Math.max(150, Math.round(x - 46 - 14)) + 'px'; sw = say.offsetWidth || 200; bx = Math.min(x - 46 - sw, card - 10 - sw); }
      say.style.transform = `translate(${Math.round(Math.max(8, Math.min(G.w - sw - 8, bx)))}px, ${Math.round(Math.max(8, y - 34))}px)`;
    }
  }
}
