// Menus without a pointer. Whatever lies on top — a panel, the title, the viewer — can be worked from the keyboard or a gamepad:
// arrows / WASD / the D-pad / the left stick move a marker over its buttons, Enter / Space / pad A press the marked one,
// Esc / P / pad B go back (main.js uiBack). The marker shows for whoever last used keys or a pad, and a panel that comes up
// then has it at once; moving the mouse puts it away again.
// (Keys the marker takes are not passed on to the fight: Space on 「再開」 must not also be a dodge.)
import { shown } from './hud.js';

// topmost first — the same order the stylesheet stacks them in
const LAYERS = ['p-how', 'p-opt', 'p-story', 'p-pause', 'p-shop', 'p-gift', 'p-boon', 'p-endless', 'p-over', 'p-result', 'duel-records', 'duel-result', 'duel-select', 'skirmish-result', 'skirmish-select', 'viewerui', 'title'];
const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
const OK = { Enter: 1, NumpadEnter: 1, Space: 1 };      // (not J: the key most hammered in a fight must not take a boon when its panel comes up)

export class UiNav {
  constructor(G, back) {
    this.G = G; this.back = back;
    this.cur = null; this.on = false; this.layerId = null; this.px = 0; this.py = 0;
    this.dev = 'ptr';      // what the player last used: 'ptr' | 'key' | 'pad'
    this.last = {};        // layer id -> the button the marker was on when the layer was left (back from the armoury: on 強化 again)
    this.keyT = 0; this.padT = 0; this.padDir = null; this.padA = false; this.padB = false;
    window.addEventListener('keydown', (e) => this.key(e), true);
    const away = () => { this.dev = 'ptr'; this.hide(); };
    window.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || e.movementX || e.movementY) away(); }, { passive: true });
    window.addEventListener('pointerdown', away, { passive: true, capture: true });
  }
  layer() { if (this.G.studio && this.G.studio.isOpen) return null; for (const id of LAYERS) if (shown(id)) { const e = document.getElementById(id); return e.classList.contains('bare') ? null : e; } return null; }      // The studio uses native Tab/range controls instead of the game-menu cursor.
  items(layer) {
    const out = [];
    for (const b of layer.querySelectorAll('button')) {
      if (b.disabled || b.closest('.hidden')) continue;
      const r = b.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      out.push(b);
    }
    return out;
  }
  mark(el) {
    for (const e of document.querySelectorAll('.nav-on')) if (e !== el) e.classList.remove('nav-on');      // (one marker, wherever the last one was left)
    this.cur = el; this.on = !!el;
    if (el) { el.classList.add('nav-on'); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = el.getBoundingClientRect(); this.px = r.left + r.width / 2; this.py = r.top + r.height / 2; }
  }
  // the marked button was drawn again (the armoury redraws its rows after every purchase): the marker stays where it was
  remark(layer) {
    const list = this.items(layer); let best = null, bd = 1e9;
    for (const b of list) { const r = b.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - this.px, r.top + r.height / 2 - this.py); if (d < bd) { bd = d; best = b; } }
    this.mark(best || this.first(layer, list));
  }
  hide() { if (this.cur || this.on) for (const e of document.querySelectorAll('.nav-on')) e.classList.remove('nav-on'); this.cur = null; this.on = false; }
  // where the marker starts: the button last clicked if it is still there, else the panel's main button
  first(layer, list) {
    const a = document.activeElement;
    if (a && list.includes(a)) return a;
    return list.find((b) => b.matches('.boon, .sortie, .st-go, .md.main, .sk-primary')) || list.find((b) => b.matches('.mbtn')) || list[0] || null;
  }
  current(layer, list) {
    if (this.cur && list.includes(this.cur)) return this.cur;
    return null;
  }
  move(dx, dy) {
    const layer = this.layer(); if (!layer) return false;
    const list = this.items(layer); if (!list.length) return true;
    const cur = this.current(layer, list);
    if (!cur) { this.mark(this.first(layer, list)); return true; }
    const r0 = cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bs = 1e9, far = null, fs = -1e9;
    for (const b of list) {
      if (b === cur) continue;
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      // along the way pressed: the gap between the two boxes; across it: how far their centres are apart, less what overlaps
      const along = (x - cx) * dx + (y - cy) * dy;
      const across = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx);
      const half = dx ? (r.height + r0.height) / 2 : (r.width + r0.width) / 2, off = Math.max(0, across - half * 0.5);
      if (along > 3) { const s = along + off * 3; if (s < bs) { bs = s; best = b; } }
      else { const s = -along - off * 3; if (s > fs) { fs = s; far = b; } }      // (nothing further that way: wrap round to the far end)
    }
    this.mark(best || far || cur);
    return true;
  }
  step(n) {
    const layer = this.layer(); if (!layer) return false;
    const list = this.items(layer); if (!list.length) return true;
    const cur = this.current(layer, list);
    this.mark(cur ? list[(list.indexOf(cur) + n + list.length) % list.length] : this.first(layer, list));
    return true;
  }
  press() {
    const layer = this.layer(); if (!layer) return false;
    const list = this.items(layer), cur = this.current(layer, list);
    if (!cur) { this.mark(this.first(layer, list)); return true; }      // (the first press only shows where the marker is)
    cur.click();
    return true;
  }
  key(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!e.repeat) this.dev = 'key';
    const layer = this.layer(); if (!layer) { if (this.on) this.hide(); return; }
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') && t.type !== 'range' && t.type !== 'color') return;
    const d = DIRS[e.code];
    let used = false;
    if (d) { const now = performance.now(); if (!e.repeat || now - this.keyT > 110) { this.keyT = now; this.move(d[0], d[1]); } used = true; }
    else if (e.code === 'Tab') { if (!e.repeat) this.step(e.shiftKey ? -1 : 1); used = true; }
    else if (OK[e.code]) { if (!e.repeat) this.press(); used = true; }
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  // once a frame, after the input has been read: the gamepad. Returns true when it took something (the frame's presses are then
  // not the fight's).
  update(dt) {
    const inp = this.G.input, B = inp.padB, layer = this.layer();
    const ax = inp.padAx || [0, 0], dn = (i) => !!(B && B[i] && B[i].pressed);
    let dir = null;
    if (dn(12) || ax[1] < -0.6) dir = 'u'; else if (dn(13) || ax[1] > 0.6) dir = 'd'; else if (dn(14) || ax[0] < -0.6) dir = 'l'; else if (dn(15) || ax[0] > 0.6) dir = 'r';
    const a = dn(0), b = dn(1);
    if (B && (dir || a || b || dn(2) || dn(3) || dn(9))) this.dev = 'pad';
    // the layer on top changed: the marker goes with it (for whoever is not using a pointer), back to where it was there if it can
    const id = layer ? layer.id : null;
    if (id !== this.layerId) {
      if (this.cur && this.layerId) this.last[this.layerId] = this.cur;
      this.hide();
      if (layer && this.dev !== 'ptr') { const list = this.items(layer), was = this.last[id]; this.mark(was && list.includes(was) ? was : this.first(layer, list)); }
      this.layerId = id;
    } else if (layer && this.on && this.cur && (!this.cur.isConnected || this.cur.disabled)) this.remark(layer);
    let used = false;
    if (layer && B) {
      if (dir) {
        if (dir !== this.padDir) { this.padT = 0.34; used = true; } else { this.padT -= dt; if (this.padT <= 0) { this.padT = 0.13; used = true; } }
        if (used) this.move(dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dir === 'u' ? -1 : dir === 'd' ? 1 : 0);
      }
      if (a && !this.padA) { this.press(); used = true; }
      if (b && !this.padB) { this.back(); used = true; }
      if (a || b) used = true;      // (held over a menu: not a dodge, not a guard)
    }
    this.padDir = dir; this.padA = a; this.padB = b;
    return used;
  }
}
