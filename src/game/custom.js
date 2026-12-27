// OpenGame appearance controls. Keep the suit fixed when loading other saved looks.
import { HAIR_TONES, HAIR_CUTS, EYE_TONES, BLADE_TONES, SUIT_TONES, SUIT_FALLBACK, START_LOOK } from '../char/palettes.js';
import { FACE } from '../char/face_tex.js';
import { $ } from './hud.js';

export const DEFAULT_SEL = Object.freeze({ cut: 'silk', hair: 'yoi', eye: 'sumire', blade: 'sumire', suit: 'kuro', style: 13 });
const options = { cut: HAIR_CUTS, hair: HAIR_TONES, eye: EYE_TONES, blade: BLADE_TONES, suit: SUIT_TONES };
function cleanSel(sel) {
  const result = { ...DEFAULT_SEL };
  for (const [key, choices] of Object.entries(options)) {
    const v = sel?.[key];
    if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(choices, v) && !choices[v].hidden) result[key] = v;
  }
  return result;
}
export const loadSel = (store) => cleanSel(store.get('sel', null));
export function selLook(sel) {
  const s = cleanSel(sel), h = HAIR_TONES[s.hair];
  return {
    hair: s.cut, hairCol: h.hairCol, tipCol: h.tipCol, eyeTone: s.eye,
    bladeCol: BLADE_TONES[s.blade].col, suitCol: SUIT_TONES[s.suit].col,
    subCol: '#e9ebf2', suitStyle: DEFAULT_SEL.style, blush: 0,
  };
}
export const lookOf = (sel) => ({ ...START_LOOK, ...selLook(sel) });

export class Custom {
  constructor(G, store) {
    this.G = G; this.store = store; this.on = false; this.yaw = 0; this.base = 0; this.face = false; this.drag = null;
    G.sel = loadSel(store);
    this._chips();
    $('cu-done').addEventListener('click', () => this.close());
    $('cu-view').addEventListener('click', () => { this.face = !this.face; $('cu-view').textContent = this.face ? '全身を見る' : '顔を見る'; G.audio.sfx('ui', 0.5); });
    $('cu-reset').addEventListener('click', () => { G.sel = Object.assign({}, DEFAULT_SEL); this._apply(); G.audio.sfx('ui', 0.5); });
    const el = G.renderer.domElement;
    el.addEventListener('pointerdown', (e) => {
      if (!this.on || this.drag || e.button > 0) return;
      this.drag = { x: e.clientX, id: e.pointerId };
      el.setPointerCapture?.(e.pointerId);
    });
    window.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!this.on || e.pointerId !== d?.id) return;
      this.yaw += (e.clientX - d.x) * .009;
      d.x = e.clientX;
    });
    const up = (e) => { if (e.pointerId === this.drag?.id) this.drag = null; };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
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
    };
    document.querySelectorAll('#custom .chips').forEach((box) => {
      const row = rows[box.dataset.k];
      if (row) box.innerHTML = row.join('');
      else box.closest('.cu-row')?.remove();
    });
    $('custom').addEventListener('click', (e) => {
      const c = e.target.closest('.chip'); if (!c) return;
      const k = c.dataset.k, v = c.dataset.v;
      if (!Object.prototype.hasOwnProperty.call(options, k) || this.G.sel[k] === v) return;
      this.G.sel[k] = v; this._apply(); this.G.audio.sfx('uiOk', 0.5);
    });
    this._mark();
  }
  _mark() {
    const s = this.G.sel;
    document.querySelectorAll('#custom .chip').forEach((c) => {
      const selected = s[c.dataset.k] === c.dataset.v;
      c.classList.toggle('on', selected);
      c.setAttribute('aria-pressed', String(selected));
    });
    $('wear-name').textContent = SUIT_FALLBACK.name;
  }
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
    this.on = true; this.yaw = 0; this.face = false; this.base = p.yaw; $('cu-view').textContent = '顔を見る';
    G.state = 'viewer'; $('title').classList.add('hidden'); if (G.lobby) G.lobby.leave();
    p.viewPose = 'stand'; p.viewFace = FACE.soft; p.anim.play('stand', { blend: 0.3, force: true }); p.h.bladeTarget = 1;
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
    this.on = false; this.drag = null; $('custom').classList.add('hidden');
    G.audio.sfx('uiOk', 0.6);
    $('title').classList.remove('hidden');
    // a changed look also changes her HUD portrait and cut-in
    if (G.lookDirty) { G.lookDirty = false; p.viewPose = null; try { G.renderPortraits(); } catch (e) { /* keep the old portrait */ } }
    p.viewPose = null; G.flow.lobbyOn = true; G.flow.titleScene(); if (G.lobby) G.lobby.enter(true);
    if (this.onClose) this.onClose();
  }
  update() {
    if (!this.on) return;
    const p = this.G.player;
    p.yaw = p.yawT = this.base + this.yaw;
  }
}
