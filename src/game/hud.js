// DOM HUD: bars, combo, damage numbers, toasts, dialogue, cards and panels.
import { BattleReadout } from './battle_readout.js';
import { ENEMY_INFO } from './enemy_info.js';
const $ = (id) => document.getElementById(id);

// ---- the title card: a name (or its small line) too long for one column ----
// Left to the page, such a text breaks wherever the window ends ("Asakusa · Lantern" / "Street") and starts at the very top of
// the screen. Here it is set in columns of its own, their tops level: parted at its joints first (CARD_CUTS: the "·" of a
// ward's name and a quoted part; the dash and the comma of the small line — the "·" and the dash are not shown where a column
// ends on them), else between two words where the columns come out most even; and the letters are made smaller, if they
// must be, until the columns keep clear of the top and the bottom of the window (CARD_ROOM: the share of its height they
// may take). A text that fits in one column is left exactly as it was. A text with no joint and no space (a long name in
// kanji) is never broken: it stays one column, smaller.
const CARD_ROOM = 0.72, CARD_SMALLEST = 0.7;         // (letters smaller than this share of their size: another column instead)
const CARD_CUTS = { k: [[/\s*[·・]\s*/g, '\n'], [/\s+(?=")|\s*(?=[“〈《「『（(])/g, '\n']], s: [[/\s+[—–]\s+/g, '\n'], [/,\s+/g, ',\n']] };
function cardColumns(el, cuts) {
  if (!getComputedStyle(el).writingMode.startsWith('vertical')) return;
  const text = el.textContent.trim(), room = el.closest('.layer').clientHeight, wide = el.offsetWidth;
  el.style.whiteSpace = 'nowrap';
  const fits = el.offsetWidth >= wide - 1 && el.scrollHeight <= room;                    // (one column, and inside the window)
  el.style.whiteSpace = '';
  if (fits || !text) return;
  el.setAttribute('data-noi18n', '');                                                    // (the columns hold the wording as the player reads it)
  const col = (t) => { const e = document.createElement('span'); e.className = 'col'; e.textContent = t; return e; };
  const len = (parts) => { el.textContent = ''; el.append(...parts.map(col)); return el.scrollHeight; };          // (the columns as given, and how long the longest is)
  const halve = (t) => { const w = t.split(' '); let best = null; for (let i = 1; i < w.length; i++) { const p = [w.slice(0, i).join(' '), w.slice(i).join(' ')], l = len(p); if (!best || l < best.l) best = { p, l }; } return best && best.p; };
  const part = (t) => { for (const [re, to] of cuts) { const p = t.replace(re, to).split('\n').filter(Boolean); if (p.length > 1) return p; } return halve(t); };
  let parts = part(text) || [text], l = len(parts);
  for (let n = 0; n < 3 && l * CARD_SMALLEST > room * CARD_ROOM; n++) {                  // (still far too long: its longest column is parted again)
    const i = parts.map((p, j) => [len([p]), j]).sort((a, b) => b[0] - a[0])[0][1], p = part(parts[i]);
    if (!p) break;
    parts.splice(i, 1, ...p); l = len(parts);
  }
  len(parts);
  if (l > room * CARD_ROOM) el.style.fontSize = `${(parseFloat(getComputedStyle(el).fontSize) * room * CARD_ROOM / l).toFixed(1)}px`;
}
const _v = new THREE.Vector3();
const quietHud = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const motions = new WeakMap();
// Keep one animation per element. Replacing it does not require measuring
// the DOM mid-combat, including hits that also pay shards and display a toast.
function pulse(el, keys, duration, message = false) {
  motions.get(el)?.cancel();
  if (!el.animate) {
    if (message) el.classList.add(el.id === 'toast' ? 'show' : 'on');
    return;
  }
  if (quietHud?.matches) {
    if (!message) return;
    keys = keys.map(({ opacity, offset }) => ({ opacity, offset }));
  }
  motions.set(el, el.animate(keys, { duration, easing: 'ease-out' }));
}


const RANKS = ['', '閃', '煌', '極', '月華'];
export class Hud {
  constructor(G) {
    this.G = G;
    this.el = $('hud');
    this.dmgLayer = $('dmg');
    this.pool = [];
    for (let i = 0; i < 36; i++) { const d = document.createElement('div'); d.className = 'dn'; d.style.opacity = 0; this.dmgLayer.appendChild(d); this.pool.push({ el: d, t: 0, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, active: false }); }
    this.pi = 0;
    this.beat = 0; this.skillWaiting = false;
    this.combo = 0; this.comboT = 0; this.maxCombo = 0; this.shT = 0; this.shAcc = 0;
    this.sayQ = []; this.sayT = 0; this.sayCur = null;
    this.hpLag = 1; this.bossLag = 1;
    this.rank = '';
    this.promptOn = false;
    this.readout = new BattleReadout(this);
    this.seen = new Set(); this.introQ = []; this.introT = 0;
    this.cues = []; this.cueI = 0;
    const cl = $('cues');
    if (cl) for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.className = 'cu'; const st = document.createElement('i'), rg = document.createElement('b'); d.appendChild(rg); d.appendChild(st); cl.appendChild(d); this.cues.push({ el: d, star: st, ring: rg, on: false, t0: 0, lead: 0.35, x: 0, y: 0, z: 0 }); }
    this.warn = [];
    const wl = $('warn');
    if (wl) for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.className = 'wa'; wl.appendChild(d); this.warn.push({ el: d, on: false, red: false }); }
  }
  // The parry cue over the picture: called by the effects system whenever a glint fires in the world (weapons and shots alike).
  cue(pos, lead, tag) {
    if (!this.cues.length) return;
    const c = this.cues[this.cueI]; this.cueI = (this.cueI + 1) % this.cues.length;
    c.on = true; c.t0 = this.G.time; c.lead = lead; c.x = pos.x; c.y = pos.y; c.z = pos.z;
    // Keep the one real glint clock. A reflection behind the camera gets
    // the very same contracting ring, inset on the edge it attacks from.
    const b = this.G.flow?.boss;
    const source = tag === 'keen' && b?.duel?.id === 'shizuru' && b.art?.step?.actor;
    c.flank = !!source;
    if (c.flank) { c.fx = source.pos.x; c.fz = source.pos.z; }
    if (c.tag !== tag) { c.tag = tag; c.el.classList.toggle('keen', tag === 'keen'); }      // her sister's blade: a gold ring — each cut wants its own press
  }
  cueMarks(camera, w, h) {
    const G = this.G, play = G.state === 'play' && !G.cinematic;
    for (const c of this.cues) {
      if (!c.on) continue;
      const k = (G.time - c.t0) / c.lead;                        // game time: the ring holds still in a freeze and crawls in slow motion
      _v.set(c.x, c.y, c.z).project(camera);
      if (!play || k > 1.3 || k < 0) { c.on = false; c.flank = false; c.el.style.opacity = 0; continue; }
      if (c.flank && G.player) {
        const x = 1 - Math.min(.36, Math.max(.15, 114/w));
        const y = 1 - Math.min(.48, Math.max(.30, 122/h));
        if (_v.z > 1 || _v.z < -1 || Math.abs(_v.x) > x || Math.abs(_v.y) > y) {
          // Use ground direction in camera space. A point directly behind the
          // camera otherwise gets projected to the top or the wrong side.
          const dx = c.fx - G.player.pos.x, dz = c.fz - G.player.pos.z;
          const m = camera.matrixWorld.elements;
          const side = dx*m[0] + dz*m[2], front = -dx*m[8] - dz*m[10];
          const span = Math.max(.001, Math.abs(side)/(w*x), Math.abs(front)/(h*y));
          _v.x = side/(w*span); _v.y = front/(h*span);
        }
      } else if (_v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) {
        c.el.style.opacity = 0; continue;
      }
      const kk = Math.min(1, k);
      c.el.style.transform = `translate(${((_v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
      c.el.style.opacity = k > 1 ? (1 - (k - 1) / 0.3).toFixed(2) : 1;
      c.ring.style.transform = `scale(${(1 - 0.82 * kk).toFixed(3)})`;
      c.star.style.transform = `scale(${(k < 0.12 ? 0.5 + k / 0.12 * 0.9 : 1.4 - 0.45 * kk).toFixed(3)}) rotate(${(kk * 40).toFixed(1)}deg)`;
    }
  }
  // Arrows on the edge of the screen for attacks that start outside the frame: a machine about to strike, a shot on its way.
  threats(dt, camera, w, h) {
    const G = this.G, p = G.player, W = this.warn;
    let n = 0;
    const put = (x, y, z, red) => {
      if (n >= W.length) return;
      _v.set(x, y, z).project(camera);
      const behind = _v.z > 1;
      let sx = _v.x, sy = _v.y;
      if (behind) { sx = -sx; sy = -sy; }
      if (!behind && Math.abs(sx) < 0.9 && Math.abs(sy) < 0.86) return;        // already in view: the glint itself is the cue
      if (behind) { const m = Math.max(Math.abs(sx), Math.abs(sy)) || 1; sx /= m; sy /= m; if (Math.abs(sy) > 0.7) sy = -0.7; }   // from behind: the bottom corners and sides
      const m = Math.max(Math.abs(sx) / 0.88, Math.abs(sy) / 0.8, 1e-3); sx /= m; sy /= m;
      const a = W[n++], px = (sx * 0.5 + 0.5) * w, py = (-sy * 0.5 + 0.5) * h;
      a.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${Math.atan2(sx * w, sy * h).toFixed(3)}rad)`;
      if (a.red !== red) { a.el.classList.toggle('red', red); a.red = red; }
      if (!a.on) { a.el.style.opacity = 1; a.on = true; }
    };
    if (G.state === 'play' && !G.cinematic && p && p.alive !== false) {
      for (const e of G.enemies) {
        if (!e.alive) continue;
        if (e.cueFired && !e._cueSeen) { e._cueSeen = true; e._cueAt = G.time; } else if (!e.cueFired) e._cueSeen = false;
        const soon = e.cueT > 0 && e.cueT < 0.45, now = e.cueFired && G.time - (e._cueAt || 0) < 0.42;
        const source = e.duel?.id === 'shizuru' && e.art?.step?.actor;
        if (source) {
          if (soon) put(source.pos.x, source.pos.y + 1.1, source.pos.z, false);
        } else if (soon || now) put(e.pos.x, e.pos.y + (e.hitHeight || 1.1), e.pos.z, false);
      }
      for (const b of G.projectiles) {
        if (b.dead || b.owner !== 'enemy') continue;
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, d = Math.hypot(dx, dz), sp = b.speed || 1;
        if (d / sp > 0.9 || d < 0.6) continue;
        if ((b.vel.x * dx + b.vel.z * dz) / (sp * d) < 0.8) continue;           // not coming her way
        put(b.pos.x, b.pos.y, b.pos.z, !!b.unblockable);
      }
    }
    for (let i = n; i < W.length; i++) if (W[i].on) { W[i].el.style.opacity = 0; W[i].on = false; }
  }
  show(v) { this.el.classList.toggle('hidden', !v); }
  objective(act, title, wave) { if (act !== undefined) $('obj-act').textContent = act; if (title !== undefined) $('obj-ttl').textContent = title; if (wave !== undefined) $('obj-wave').textContent = wave; }
  setHP(k) { this.readout.hero(k); $('hp-fill').style.transform = `scaleX(${Math.max(0, k)})`; this.hpK = k; const low = k > 0 && k < 0.28; if (low !== this.lowOn) { this.lowOn = low; $('status').classList.toggle('low', low); this.el.classList.toggle('lowhp', low); } }
  setUlt(k) { $('ult-fill').style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; const full = k >= 1; $('ultbar').classList.toggle('full', full); this.readout.art = k; }
  setCooldown(id, k) {
    const button = $(id);
    if (id === 'b-skill') {
      if (!this.skillWaiting && k <= 0) return;
      if (this.skillWaiting !== (k > 0)) {
        this.skillWaiting = k > 0;
        button.classList.toggle('refilled', !this.skillWaiting && this.G.state === 'play' && !this.G.cinematic);
      }
    }
    const e = button.querySelector('.cd');
    if (e) e.style.transform = `scaleY(${Math.max(0, Math.min(1, k))})`;
  }
  boss(name, en) { $('boss').classList.toggle('hidden', !name); this.el.classList.toggle('bossing', !!name); if (name) { $('boss-name').textContent = name; $('boss-en').textContent = en || ''; this.bossLag = 1; this.setBoss(1,1); $('boss-hp').style.transform = 'scaleX(1)'; $('boss-lag').style.transform = 'scaleX(1)'; } }
  setBoss(k, br) { k = this.readout.enemy(k,br); $('boss-hp').style.transform = `scaleX(${Math.max(0, k)})`; this.bossK = k; $('boss-br').style.transform = `scaleX(${Math.max(0, Math.min(1, br))})`; }
  toast(text, long) {
    const t = $('toast');
    t.textContent = text;
    t.classList.toggle('long', !!long);
    pulse(t, [
      { opacity: 0, transform: 'translateX(-50%) scale(1.18)', offset: 0 },
      { opacity: 1, transform: 'translateX(-50%)', offset: .08 },
      { opacity: 1, offset: .78 }, { opacity: 0, offset: 1 },
    ], long ? 1700 : 1100, true);
  }
  hit(n = 1) {
    const last = this.combo;
    this.combo += n;
    this.comboLife = this.comboT = 3 + (this.G.pow ? this.G.pow.comboT : 0);
    this.maxCombo = Math.max(this.combo, this.maxCombo);
    // An entire crowd may be struck on the same frame. Preserve every hit,
    // but paint the total once, with the strongest accent it crossed.
    const fifth = Math.floor(this.combo / 5) > Math.floor(last / 5);
    const tenth = Math.floor(this.combo / 10) > Math.floor(last / 10);
    this.beat = Math.max(this.beat, tenth ? 3 : fifth ? 2 : 1);
    const r = this.combo >= 80 ? '月華' : this.combo >= 50 ? '極' : this.combo >= 25 ? '煌' : this.combo >= 10 ? '閃' : '';
    if (r !== this.rank) {
      const up = RANKS.indexOf(r) > RANKS.indexOf(this.rank);
      this.rank = r;
      this.rankText();
      if (r && up) {
        this.G.audio.sfx('rankUp', 0.8, 1 + 0.06 * RANKS.indexOf(r));
        if (r === '月華' && this.G.meta) this.G.meta.count('gekka');
        pulse($('combo-rk'), [{ transform: 'translateX(-18px) scale(1.2)', color: '#fff' }, { transform: 'none' }], 320);
        this.beat = 3;
      }
    }
  }
  paintCombo() {
    const root = $('combo'), numeral = $('combo-n'), beat = this.beat;
    this.beat = 0;
    root.classList.add('on');
    root.classList.toggle('hot', this.combo >= 5);
    root.classList.toggle('ranked', !!this.rank);
    numeral.textContent = this.combo;
    this.readout.combo(this.bonus());
    if (beat < 0) {
      pulse(numeral, [{ transform: 'translateY(5px)', color: '#ff8499' }, { transform: 'none' }], 265);
      return;
    }
    const power = beat === 3 ? 1.36 : beat === 2 ? 1.25 : 1.12;
    pulse(numeral, [
      { transform: `skewX(-${beat * 3}deg) scale(${power})`, color: '#fff' },
      { transform: 'scale(.965,1.02)', offset: .52 }, { transform: 'none' },
    ], 103 + 33 * beat);
  }
  // what the chain adds to every cut, in per cent (player.js applies the same; 連華 — a boon — makes it grow faster and further)
  bonus() { const b = this.G.pow && this.G.pow.bloom; return Math.round((b ? Math.min(0.8, this.combo * 0.009) : Math.min(0.5, this.combo * 0.006)) * 100); }
  // the rank a chain of hits has reached, and what it is paying: shards (see meta.js) — the cuts themselves bite deeper with every hit
  rankText() { $('combo-rk').textContent = this.readout.text.ranks[RANKS.indexOf(this.rank)] || ''; }
  // she was hit: the chain falls back to the rank below instead of to nothing (it still dies if no blow lands for a while)
  dropTier() {
    const c = this.combo, to = c >= 80 ? 50 : c >= 50 ? 25 : c >= 25 ? 10 : 0;
    if (!to) { this.breakCombo(); return; }
    this.combo = to; this.rank = RANKS[to >= 50 ? 3 : to >= 25 ? 2 : 1]; this.rankText();
    this.beat = -1;
  }
  // moon shards: the purse, what was just gained, and how far the next strength is
  shards(total, add, next) {
    $('sh-n').textContent = total;
    if (next !== undefined) $('sh-next').textContent = next < 0 ? '' : next === 0 ? '交換できる' : 'あと ' + next;
    if (add > 0) { this.shAcc = (this.shT > 0 ? this.shAcc : 0) + add; this.shT = 1.1; const p = $('sh-pop'); p.textContent = '+' + this.shAcc; pulse(p, [
      { opacity: 0, transform: 'translateY(8px)', offset: 0 }, { opacity: 1, transform: 'none', offset: .15 },
      { opacity: 1, offset: .75 }, { opacity: 0, transform: 'translateY(-6px)', offset: 1 },
    ], 1100, true); }
  }
  breakCombo() { this.beat = 0; this.combo = 0; this.comboT = 0; this.rank = ''; $('combo').classList.remove('on'); $('combo-rk').textContent = ''; }
  damage(pos, amount, kind = '') {
    const p = this.pool[this.pi]; this.pi = (this.pi + 1) % this.pool.length;
    p.active = true; p.t = 0; p.life = 0.75; p.x = pos.x; p.y = pos.y; p.z = pos.z; p.vx = (Math.random() - 0.5) * 70; p.vy = -90 - Math.random() * 40;
    p.el.className = 'dn ' + kind; p.el.textContent = typeof amount === 'number' ? Math.round(amount) : amount; p.ox = 0; p.oy = 0;
  }
  say(who, text, dur = 3.2) { this.sayQ.push({ who, text, dur }); }
  clearSay() { this.sayQ.length = 0; this.sayT = 0; this.sayCur = null; $('say').classList.remove('on'); }
  card(k, s, boss = false) {
    this.cardSource = [k, s];
    this.refreshCard();
    const c = $('card');
    c.classList.toggle('boss', boss); c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
  }
  refreshCard() {
    if (!this.cardSource) return;
    const [k, s] = this.cardSource, K = $('card-k'), S = $('card-s');
    for (const [el, t] of [[K, k], [S, s]]) { el.removeAttribute('data-noi18n'); el.style.fontSize = ''; el.textContent = t; }
    // (once the page has put the name into the player's language — it does so before this runs — a text too long for one column
    // is set in columns)
    queueMicrotask(() => { cardColumns(K, CARD_CUTS.k); cardColumns(S, CARD_CUTS.s); });
  }
  bars(on,lowCaption=false) {
    $('bars').classList.toggle('on', on);
    document.body.classList.toggle('cine', !!on);
    document.body.classList.toggle('cine-low-caption', !!on && lowCaption);
  }
  prompt(on, k = 0, remaining = 0) {
    if (on !== this.promptOn) {
      $('prompt').classList.toggle('hidden', !on);
      document.body.classList.toggle('qte', !!on);
      this.promptOn = on;
    }
    if (on) this.readout.lock(k, remaining);
  }
  target(e, camera, w, h) {
    const el = $('tgt');
    if (!e || e.isBoss) { if (this.tgtOn) { el.style.opacity = 0; this.tgtOn = false; } return; }
    _v.set(e.pos.x, e.pos.y + (e.hitHeight || 1.1) + 0.95, e.pos.z).project(camera);
    if (_v.z > 1) { el.style.opacity = 0; this.tgtOn = false; return; }
    el.style.transform = `translate(${((_v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
    $('tgt-i').style.transform = `scaleX(${Math.max(0, e.hp / e.maxHp)})`;
    if (!this.tgtOn) { el.style.opacity = 1; this.tgtOn = true; }
  }
  update(dt, camera, w, h) {
    this.readout.update();
    const boss=this.G.flow?.boss;
    const tide=boss?.kind==='emperor' && boss.state==='flight';
    if (this.tide!==tide) { this.tide=tide; this.el.classList.toggle('tide',tide); }
    // lagging bars
    if (this.hpK !== undefined) { this.hpLag += (this.hpK - this.hpLag) * Math.min(1, dt * 2.5); $('hp-lag').style.transform = `scaleX(${Math.max(0, this.hpLag)})`; }
    if (this.bossK !== undefined) { this.bossLag += (this.bossK - this.bossLag) * Math.min(1, dt * 2.0); $('boss-lag').style.transform = `scaleX(${Math.max(0, this.bossLag)})`; }
    if (this.comboT > 0) {
      if (this.beat) this.paintCombo();
      this.comboT -= dt;
      if (this.comboT <= 0) this.breakCombo();
      else $('combo').style.setProperty('--chain-time', (this.comboT / this.comboLife).toFixed(3));
    }
    if (this.shT > 0) this.shT -= dt;
    // dialogue queue
    if (this.sayCur) { this.sayT -= dt; if (this.sayT <= 0) { this.sayCur = null; $('say').classList.remove('on'); this.sayGap = 0.25; } }
    else if (this.sayQ.length) { this.sayGap = (this.sayGap || 0) - dt; if (this.sayGap <= 0) { const s = this.sayQ.shift(); this.sayCur = s; this.sayT = s.dur; if (s.who === 'イナバ' && this.G.companion) this.G.companion.talk = s.dur; this.G.speak && this.G.speak(s.who, Math.min(s.dur - 0.25, 0.3 + s.text.length * 0.085)); this.G.audio.sfx('text', 1); $('say-who').textContent = s.who; $('say-txt').textContent = s.text; $('say').classList.add('on'); } }
    this.cueMarks(camera, w, h);
    this.threats(dt, camera, w, h);
    // a kind of machine she has not met yet is announced once per run
    const G = this.G;
    if (G.state === 'play' && !G.cinematic) for (const e of G.enemies) { if (e.alive && !e.isBoss && !this.seen.has(e.kind)) { this.seen.add(e.kind); if (ENEMY_INFO[e.kind]) this.introQ.push(ENEMY_INFO[e.kind]); } }
    if (this.introT > 0) { this.introT -= dt; if (this.introT <= 0) $('intro').classList.remove('on'); }
    else if (this.introQ.length && G.state === 'play' && !G.cinematic) { const i = this.introQ.shift(); $('intro-n').textContent = i.name; $('intro-t').textContent = i.tip; $('intro').classList.add('on'); this.introT = 5.2; G.audio.sfx('ui'); }
    // damage numbers
    for (const p of this.pool) {
      if (!p.active) continue;
      p.t += dt;
      if (p.t >= p.life) { p.active = false; p.el.style.opacity = 0; continue; }
      _v.set(p.x, p.y, p.z).project(camera);
      if (_v.z > 1) { p.el.style.opacity = 0; continue; }
      p.ox += p.vx * dt; p.vy += 260 * dt; p.oy += p.vy * dt;
      const sx = (_v.x * 0.5 + 0.5) * w + p.ox, sy = (-_v.y * 0.5 + 0.5) * h + p.oy;
      const k = p.t / p.life, sc = k < 0.12 ? 1.7 - k / 0.12 * 0.7 : 1;
      p.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%) scale(${sc.toFixed(2)})`;
      p.el.style.opacity = k > 0.7 ? (1 - (k - 0.7) / 0.3).toFixed(2) : 1;
    }
  }
}

export function showPanel(id, on) { $(id).classList.toggle('hidden', !on); }
export function shown(id) { const e = $(id); return !!e && !e.classList.contains('hidden'); }
export { $ };
