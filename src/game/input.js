// Unified input: keyboard + mouse, touch (virtual stick, look zone, buttons), gamepad.
// A button is held by its sources (a key, a mouse button, a finger, a pad button). A release that never arrives — the mouse let go
// outside the frame, a finger the system took away, a key released while another window had the focus — must not leave it held
// for good: a button that stays held never "presses" again, so every attack, dodge and skill would be dead until the page is
// reloaded. Hence: every fresh press counts as a press whatever is held (_set's `fresh`), and what is held is checked against what
// the browser reports — no mouse button down, no finger on the glass, no focus — and let go when the two disagree.
const BTN = ['attack', 'dodge', 'guard', 'skill', 'ult', 'pause'];
const PTR = /^p-?\d+$/;      // a source that is a pointer (a finger or the mouse on a pad button): 'p' + its id
const KEYMAP = {
  KeyJ: 'attack', KeyK: 'guard', Space: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyE: 'skill', KeyQ: 'ult', KeyR: 'ult', KeyL: 'guard',
  Escape: 'pause', KeyP: 'pause', Enter: 'attack',
};

export class Input {
  constructor(el) {
    this.el = el;
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.b = {};
    for (const n of BTN) this.b[n] = { down: false, pressed: false, released: false, t: 0, _src: {} };
    this.keys = {};
    this.touch = false;
    this.locked = false;
    this.enabled = true;
    this.anyPress = false;
    this._stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
    this._lookId = -1; this._lx = 0; this._ly = 0;
    this._mouseLook = false;
    this.wantLock = true; this._ownExit = 0;
    this.canLock = null;      // () => may the pointer be taken now? (the game says: only in a fight — never in the lobby, where a click on her is a touch)
    this._ptr = {};      // pointer id -> 'mouse' | 'touch' | 'pen', for the pointers that hold a pad button
    const kd = (e) => {
      // Native form controls in the character studio keep their own keyboard behavior.
      // Without this, Arrow keys and Tab would be eaten by the combat bindings.
      if (e.target && e.target.closest && e.target.closest('#character-studio') && e.code !== 'Escape') return;
      if (e.repeat) {
        // (a key still held when the focus comes back only repeats: take it as held again)
        if (!this.keys[e.code]) { this.keys[e.code] = true; const h = KEYMAP[e.code]; if (h && h !== 'pause') this._set(h, 'k' + e.code, true); }
        if (KEYMAP[e.code] || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
        return;
      }
      this.keys[e.code] = true; this.anyPress = true;
      const n = KEYMAP[e.code];
      if (n) { this._set(n, 'k' + e.code, true, true); e.preventDefault(); }
      if (e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
    };
    const ku = (e) => { this.keys[e.code] = false; const n = KEYMAP[e.code]; if (n) this._set(n, 'k' + e.code, false); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    window.addEventListener('blur', () => this.releaseAll());
    window.addEventListener('pagehide', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // what the mouse holds is whatever the browser says is down: a release that happened where no event reached us is noticed
    // at the next mouse event of any kind
    const syncMouse = (e) => {
      const bt = e.buttons; if (bt === undefined) return;
      if (!(bt & 1) && this.b.attack._src.m0) this._set('attack', 'm0', false);
      if (!(bt & 2) && this.b.guard._src.m2) this._set('guard', 'm2', false);
      if (!(bt & 4)) this._mouseLook = false;
      if (!bt) this._dragLook = false;
    };
    el.addEventListener('mousedown', (e) => {
      if (this.touch) return;
      this.anyPress = true;
      if (e.button === 0) { this._set('attack', 'm0', true, true); if (this.wantLock && this.enabled && !this.locked && (!this.canLock || this.canLock()) && el.requestPointerLock) { try { const p = el.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* refused */ } } }
      if (e.button === 2) this._set('guard', 'm2', true, true);
      if (e.button === 1) { this._mouseLook = true; e.preventDefault(); }
      this._dragLook = true;   // if the pointer could not be locked, dragging with a button held still turns the camera
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this._set('attack', 'm0', false);
      if (e.button === 2) this._set('guard', 'm2', false);
      if (e.button === 1) this._mouseLook = false;
      if (!e.buttons) this._dragLook = false;
      syncMouse(e);
    });
    window.addEventListener('mousemove', (e) => {
      syncMouse(e);
      if (this.locked || this._mouseLook || (this._dragLook && e.buttons)) { this.look.x += e.movementX || 0; this.look.y += e.movementY || 0; }
    });
    // (the player leaving the lock — Esc — pauses the game; the game letting the pointer go to show a panel does not)
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked; this.locked = document.pointerLockElement === el;
      if (this.locked || !was) return;
      const own = this._ownExit > 0 && performance.now() - this._ownExit < 2000; this._ownExit = 0;
      if (!own && this.onUnlock) this.onUnlock();
    });
    // touch: virtual stick
    const stick = document.getElementById('stick'), base = stick && stick.querySelector('.base'), knob = stick && stick.querySelector('.knob');
    const setTouch = () => { if (!this.touch) { this.touch = true; document.body.classList.add('touch'); } };
    window.addEventListener('touchstart', setTouch, { passive: true, once: true });
    if (stick) {
      stick.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        setTouch(); this.anyPress = true;
        const r = stick.getBoundingClientRect();
        this._stick.id = e.pointerId; this._stick.ox = e.clientX; this._stick.oy = e.clientY; this._stick.x = 0; this._stick.y = 0;
        base.style.display = knob.style.display = 'block';
        base.style.left = knob.style.left = (e.clientX - r.left) + 'px'; base.style.top = knob.style.top = (e.clientY - r.top) + 'px';
        stick.setPointerCapture(e.pointerId); e.preventDefault();
      });
      stick.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this._stick.id) return;
        const r = stick.getBoundingClientRect();
        let dx = e.clientX - this._stick.ox, dy = e.clientY - this._stick.oy;
        const l = Math.hypot(dx, dy), M = 56;
        if (l > M) { dx *= M / l; dy *= M / l; }
        this._stick.x = dx / M; this._stick.y = dy / M;
        knob.style.left = (this._stick.ox + dx - r.left) + 'px'; knob.style.top = (this._stick.oy + dy - r.top) + 'px';
      });
      const end = (e) => { if (e.pointerId !== this._stick.id) return; this._stick.id = -1; this._stick.x = this._stick.y = 0; base.style.display = knob.style.display = 'none'; };
      stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    }
    const lz = document.getElementById('lookzone');
    if (lz) {
      lz.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; setTouch(); this._lookId = e.pointerId; this._lx = e.clientX; this._ly = e.clientY; lz.setPointerCapture(e.pointerId); });
      lz.addEventListener('pointermove', (e) => { if (e.pointerId !== this._lookId) return; this.look.x += (e.clientX - this._lx) * 2.2; this.look.y += (e.clientY - this._ly) * 2.2; this._lx = e.clientX; this._ly = e.clientY; });
      const end = (e) => { if (e.pointerId === this._lookId) this._lookId = -1; };
      lz.addEventListener('pointerup', end); lz.addEventListener('pointercancel', end);
    }
    document.querySelectorAll('[data-btn]').forEach((b) => {
      const n = b.dataset.btn;
      b.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') setTouch(); this.anyPress = true; this._ptr[e.pointerId] = e.pointerType; this._set(n, 'p' + e.pointerId, true, true); b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (err) { /* */ } e.preventDefault(); e.stopPropagation(); });
      const up = (e) => { this._set(n, 'p' + e.pointerId, false); b.classList.remove('down'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    // The same releases, heard at the window as well (a button that is hidden or switched off while a finger is on it may never
    // hear its own), and the plain facts: a pointer that is up holds nothing; with no finger on the glass, no finger holds anything.
    const ptrUp = (e) => { this.releasePointer(e.pointerId); };
    window.addEventListener('pointerup', ptrUp, true); window.addEventListener('pointercancel', ptrUp, true);
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && e.buttons === 0 && this._ptr[e.pointerId]) this.releasePointer(e.pointerId); }, { capture: true, passive: true });
    const noFinger = (e) => { if (!e.touches || e.touches.length === 0) this.releaseTouches(); };
    window.addEventListener('touchend', noFinger, { capture: true, passive: true }); window.addEventListener('touchcancel', noFinger, { capture: true, passive: true });
    this.rumble = 0; this.padInUse = false; this.actuator = null;
    this._padPrev = {}; this._padOff = false; this.padB = null; this.padAx = [0, 0];
  }
  // fresh: a real press just happened (a key went down, a button was clicked, a finger landed). It counts as a press even if the
  // button is already held by something — including by this very source, whose release was then evidently lost.
  _set(name, src, v, fresh) {
    const b = this.b[name]; if (!b) return;
    const was = b.down;
    if (v) b._src[src] = true; else delete b._src[src];
    b.down = false; for (const k in b._src) { b.down = true; break; }
    if (v && (!was || fresh)) { this.padInUse = src[0] === 'g'; b.pressed = true; if (!was) b.t = 0; }
    if (!b.down && was) b.released = true;
  }
  // every source whose name passes the test lets go
  _drop(test) { for (const n of BTN) for (const k of Object.keys(this.b[n]._src)) if (test(k)) this._set(n, k, false); }
  releasePointer(id) {
    this._drop((k) => k === 'p' + id); delete this._ptr[id];
    if (this._stick.id === id) this._endStick();
    if (this._lookId === id) this._lookId = -1;
    this._padLook();
  }
  releaseTouches() {
    this._drop((k) => PTR.test(k) && this._ptr[k.slice(1)] !== 'mouse');
    for (const id of Object.keys(this._ptr)) if (this._ptr[id] !== 'mouse') delete this._ptr[id];
    if (this._stick.id >= 0) this._endStick();
    this._lookId = -1;
    this._padLook();
  }
  // the pad's buttons look pressed only while a pointer holds them
  _padLook() { for (const b of document.querySelectorAll('[data-btn].down')) { let held = false; for (const k in this.b[b.dataset.btn]._src) if (PTR.test(k)) held = true; if (!held) b.classList.remove('down'); } }
  _endStick() {
    this._stick.id = -1; this._stick.x = this._stick.y = 0;
    const st = document.getElementById('stick'); if (st) for (const c of st.children) c.style.display = 'none';
  }
  // nothing is held: the window lost the focus, the tab was hidden, a panel took the screen
  releaseAll() {
    this.padInUse = false;
    this.keys = {};
    this._drop(() => true); this._ptr = {};
    this._mouseLook = false; this._dragLook = false; this._padPrev = {};
    if (this._stick.id >= 0) this._endStick();
    this._lookId = -1;
    for (const b of document.querySelectorAll('[data-btn].down')) b.classList.remove('down');
  }
  exitLock() { if (this.locked && document.exitPointerLock) { this._ownExit = performance.now(); document.exitPointerLock(); } }
  // A shared pulse per stroke, never one per victim. The high motor marks
  // the edge of the cut, the low motor only comes up for a heavy contact.
  feedback(duration, strong, weak) {
    if (!this.rumble || !this.padInUse || !this.actuator || document.hidden) return;
    try {
      this.actuator.playEffect('dual-rumble', {
        duration, strongMagnitude: strong*this.rumble, weakMagnitude: weak*this.rumble
      })?.catch(() => {});
    } catch { /* Pad detached or this platform does not expose its motors. */ }
  }
  // call once per frame before game logic
  poll(dt) {
    const k = this.keys;
    let x = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), y = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0);
    if (this._stick.id >= 0) { x = this._stick.x; y = this._stick.y; }
    // gamepad
    // (in a frame the page around it may not allow gamepads: the call then throws — once is enough to stop asking)
    let pads = [];
    if (!this._padOff && navigator.getGamepads) { try { pads = navigator.getGamepads() || []; } catch (e) { this._padOff = true; } }
    this.padB = null;      // (the pad as it is this frame, for the menus: uinav.js)
    // (the first thing the browser lists is not always a gamepad — some headsets and keyboards show up there with no buttons:
    // take the one with the standard layout, else the first that has sticks and buttons at all)
    let pad = null;
    for (const g of pads) { if (!g || !g.connected || !g.buttons || g.buttons.length < 4 || !g.axes || g.axes.length < 2) continue; if (g.mapping === 'standard') { pad = g; break; } if (!pad) pad = g; }
    if (this.padIndex !== pad?.index) {
      this._drop(k => k[0] === 'g');
      this._padPrev = {}; this.padInUse = false;
      this.padIndex = pad?.index;
    }
    this.actuator = pad?.vibrationActuator?.playEffect ? pad.vibrationActuator : null;
    for (const gp of pad ? [pad] : []) {
      const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
      const gx = dz(gp.axes[0] || 0), gy = dz(gp.axes[1] || 0);
      this.padB = gp.buttons; this.padAx = [gx, gy];
      if (gx || gy) { x = gx; y = gy; }
      this.look.x += dz(gp.axes[2] || 0) * 900 * dt; this.look.y += dz(gp.axes[3] || 0) * 600 * dt;
      const map = { 2: 'attack', 0: 'dodge', 1: 'guard', 3: 'skill', 5: 'ult', 7: 'ult', 4: 'guard', 9: 'pause' };
      for (const bi in map) {
        const d = !!(gp.buttons[bi] && gp.buttons[bi].pressed);
        if (d !== !!this._padPrev[bi]) { this._set(map[bi], 'g' + bi, d, d); this._padPrev[bi] = d; if (d) this.anyPress = true; }
      }
      break;
    }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    this.move.x = x; this.move.y = y;
    if (k.ArrowLeft) this.look.x -= 520 * dt;
    if (k.ArrowRight) this.look.x += 520 * dt;
    if (k.ArrowUp) this.look.y -= 300 * dt;
    if (k.ArrowDown) this.look.y += 300 * dt;
    for (const n of BTN) if (this.b[n].down) this.b[n].t += dt;
  }
  // call at end of frame
  flush() {
    for (const n of BTN) { this.b[n].pressed = false; this.b[n].released = false; }
    this.look.x = 0; this.look.y = 0; this.anyPress = false;
  }
}
