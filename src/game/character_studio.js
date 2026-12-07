import css from './character_studio.css';
import { DEFAULT_LOOK, LOOK_PRESETS, SKINS, normalizeOutfit, selectOutfitLook, cleanOutfitColours, migrateLookV11 } from '../char/palettes.js';
import { FACE } from '../char/face_tex.js';
import { GU } from '../char/toon.js';

// A live editor for the same rig used by the game. Poses are added between the
// animator and heroine update; the ordinary skinning/strand/spring pass is retained.
const KEY = 'gessyoku.characterStudio.v1';
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PARAMS = {
  headYaw: [-45, 45, 1, 0], headPitch: [-25, 25, 1, 0], headRoll: [-20, 20, 1, 0],
  eyeOpen: [0, 1, .01, 1], mouthOpen: [0, 1, .01, 0], browY: [-1, 1, .01, 0], browShape: [-1, 1, .01, 0],
  bodyShift: [-1, 1, .01, 0], bodyTilt: [-12, 12, .5, 0], blush: [0, 1, .01, .5],
  breathAmount: [0, 3, .05, .85], breathSpeed: [.3, 2.5, .05, 1],
  secondaryGain: [0, 3, .05, .7], softness: [0, 1, .01, .4], asymmetry: [0, 1, .01, .2],
  hairSway: [0, 2, .05, .5], lightAzimuth: [-90, 90, 1, -30], lightElevation: [10, 85, 1, 55],
  lightIntensity: [.4, 1.5, .01, 1], lightFill: [.2, 1, .01, .65], orbit: [-180, 180, 1, 0], zoom: [.7, 1.45, .01, 1],
};
const DEFAULTS = Object.fromEntries(Object.entries(PARAMS).map(([k, a]) => [k, a[3]]));
const FLAGS = { idle: true, blink: true, halfEye: false, lipSync: false, sweep: false, turntable: false };
const LIGHT_KEYS = ['uLightDir', 'uLightCol', 'uShadeCol', 'uRimCol', 'uRimDir', 'uRimCol2', 'uRimDir2'];
const LOOK_ENUMS = { hair: ['silk', 'hime', 'twin', 'pony', 'bob'], eyes: ['normal', 'tare', 'tsuri'] };
const LOOK_COLS = ['hairCol', 'tipCol', 'eyeCol', 'suitCol', 'subCol', 'accCol'];
const LIGHT_TINTS = { studio: [1, .98, 1.02], moon: [.86, .91, 1.15], warm: [1.12, .96, .82] };
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name) => {
  const paths = {
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    play: '<path d="m8 5 11 7-11 7Z"/>',
    reset: '<path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/>',
    save: '<path d="M5 3h12l4 4v14H3V3h2Zm2 0v6h10V3M7 21v-8h10v8"/>',
    import: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
    export: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v5h16v-5"/>',
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.reset}</svg>`;
};

function cleanLook(value, fallback = {}) {
  const out = { ...fallback };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [k, a] of Object.entries(LOOK_ENUMS)) if (a.includes(value[k])) out[k] = value[k];
  const outfit = normalizeOutfit(value.outfit, null);
  if (outfit !== null) out.outfit = outfit;
  for (const k of LOOK_COLS) if (/^#[0-9a-f]{6}$/i.test(value[k])) out[k] = value[k];
  const outfitColours = cleanOutfitColours(value.outfitColours);
  if (Object.keys(outfitColours).length) out.outfitColours = outfitColours;
  const customColours = cleanOutfitColours(value.customColours);      // (the player's own colourway of a garment, kept while its designed colours are on)
  if (Object.keys(customColours).length) out.customColours = customColours;
  if (typeof value.ears === 'boolean') out.ears = value.ears;
  for (const k of ['bust', 'hip', 'waist']) if (Number.isFinite(value[k])) out[k] = clamp(value[k], 0, 1);
  if (Number.isInteger(value.skin)) out.skin = clamp(value.skin, 0, SKINS.length - 1);
  return out;
}

export class CharacterStudio {
  constructor(G) {
    this.G = G; this.isOpen = false; this.t = .7; this.clock = 0; this.view = 'portrait'; this.expression = 'soft';
    this.params = { ...DEFAULTS }; this.flags = { ...FLAGS }; this.dirty = false; this.panelTab = 'pose';
    this.restoreSaved();
    if (!document.getElementById('character-studio-style')) {
      const style = document.createElement('style'); style.id = 'character-studio-style'; style.textContent = css; document.head.appendChild(style);
    }
    this.build();
    document.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.close(); return; }
      if (e.key === 'Tab') {
        const a = [...this.el.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled])')].filter((x) => x.getClientRects().length && x.tabIndex >= 0);
        const first = a[0], last = a[a.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }, true);
  }

  restoreSaved() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (data && data.version === 1) {
        if (data.look) {
          const migrated = migrateLookV11(data.look);
          if (JSON.stringify(migrated) !== JSON.stringify(data.look)) {
            data.look = migrated;
            try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) { /* Keep loading when storage is full. */ }
          }
        }
        this.acceptSettings(data, false);
      }
    } catch (_) { /* A malformed previous preset must never stop the game. */ }
  }

  get on() { return this.isOpen; }

  acceptSettings(data, applyLook = true) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('preset');
    if (data.version !== undefined && data.version !== 1) throw new Error('version');
    const src = data.params || {};
    for (const [k, [min, max]] of Object.entries(PARAMS)) if (Number.isFinite(src[k])) this.params[k] = clamp(src[k], min, max);
    for (const k of Object.keys(FLAGS)) if (typeof data.flags?.[k] === 'boolean') this.flags[k] = data.flags[k];
    if (['soft', 'neutral', 'smile', 'battle', 'cat', 'surprised'].includes(data.expression)) this.expression = data.expression;
    if (['portrait', 'face', 'full', 'side'].includes(data.view)) this.view = data.view;
    if (Object.prototype.hasOwnProperty.call(LIGHT_TINTS, data.lightStyle)) { this.lightStyle = data.lightStyle; this.lightTint = LIGHT_TINTS[data.lightStyle]; }
    if (applyLook && data.look) this.setLook(cleanLook(data.look));
  }

  build() {
    const el = this.el = document.createElement('section');
    el.id = 'character-studio'; el.className = 'cs hidden'; el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cs-title');
    const slider = (key, label, unit = '') => {
      const [min, max, step] = PARAMS[key];
      return `<label class="cs-slider" for="cs-${key}"><span>${label}</span><output for="cs-${key}" data-output="${key}"></output><input type="range" id="cs-${key}" data-param="${key}" min="${min}" max="${max}" step="${step}" aria-label="${label}" data-unit="${unit}"></label>`;
    };
    const toggle = (key, label) => `<button type="button" class="cs-toggle" data-flag="${key}" aria-pressed="false"><i aria-hidden="true"></i>${label}</button>`;
    const bodySlider = (key, label) => `<label class="cs-slider" for="cs-body-${key}"><span>${label}</span><output for="cs-body-${key}" data-body-output="${key}"></output><input type="range" id="cs-body-${key}" data-body="${key}" min="0" max="1" step=".01" aria-label="${label}"></label>`;
    el.innerHTML = `
      <div class="cs-preview-hit" aria-hidden="true"></div>
      <header class="cs-top"><div class="cs-heading"><span class="cs-kicker">AGENT / KAGUYA</span><h2 id="cs-title">CHARACTER <em>STUDIO</em></h2></div><button class="cs-close" type="button" data-action="close">${icon('close')}<span>ロビーへ</span><kbd>ESC</kbd></button></header>
      <div class="cs-preview-label"><span class="cs-live">LIVE PREVIEW</span><strong>カグヤ</strong><small>月読流 継承者</small></div>
      <nav class="cs-camera" aria-label="カメラの画角"><div class="cs-view-buttons"><button type="button" data-view="portrait">上半身</button><button type="button" data-view="face">顔</button><button type="button" data-view="full">全身</button><button type="button" data-view="side">横顔</button></div><div class="cs-camera-tools">${toggle('turntable', '自動回転')}<button type="button" class="cs-camera-reset" data-action="camera-reset">${icon('reset')}画角を戻す</button></div><p>ドラッグで回転 · ホイールでズーム</p></nav>
      <aside class="cs-panel">
        <div class="cs-panel-head"><div><span class="cs-kicker">LIVE PARAMETERS</span><h3>キャラクター調整</h3></div><button type="button" class="cs-play" data-flag="idle" aria-pressed="true">${icon('pause')}<span>一時停止</span></button></div>
        <div class="cs-tabs" role="tablist" aria-label="調整の種類"><button type="button" role="tab" data-tab="pose" id="cs-tab-pose" aria-controls="cs-pane-pose">表情・姿勢</button><button type="button" role="tab" data-tab="motion" id="cs-tab-motion" aria-controls="cs-pane-motion">動き・光</button><button type="button" role="tab" data-tab="look" id="cs-tab-look" aria-controls="cs-pane-look">外観</button></div>
        <div class="cs-scroll">
          <section class="cs-pane" data-pane="pose" id="cs-pane-pose" role="tabpanel" aria-labelledby="cs-tab-pose">
            <div class="cs-section"><div class="cs-section-title"><h4>顔の向き</h4><span>HEAD</span></div>${slider('headYaw', '左右', '°')}${slider('headPitch', '上下', '°')}${slider('headRoll', '傾き', '°')}<div class="cs-toggle-row">${toggle('sweep', '角度を連続確認')}</div></div>
            <div class="cs-section"><div class="cs-section-title"><h4>目・口・眉</h4><span>EXPRESSION</span></div><div class="cs-expression-pills"><button type="button" data-expression="neutral">標準</button><button type="button" data-expression="smile">微笑み</button><button type="button" data-expression="battle">凛と</button><button type="button" data-expression="worried">困り眉</button></div>${slider('eyeOpen', '目の開き')}${slider('mouthOpen', '口の開き')}${slider('browY', '眉の上下')}${slider('browShape', '眉の形')}<div class="cs-endpoints"><span>困り眉</span><span>怒り眉</span></div><div class="cs-toggle-row">${toggle('blink', '瞬き')}${toggle('halfEye', '半目')}${toggle('lipSync', '口パク')}</div>${slider('blush', '頬の赤み')}</div>
            <div class="cs-section"><div class="cs-section-title"><h4>姿勢</h4><span>BODY</span></div>${slider('bodyShift', '体重移動')}${slider('bodyTilt', '体の傾き', '°')}</div>
          </section>
          <section class="cs-pane" data-pane="motion" id="cs-pane-motion" role="tabpanel" aria-labelledby="cs-tab-motion" hidden>
            <div class="cs-section"><div class="cs-section-title"><h4>呼吸と揺れ</h4><span>MOTION</span></div>${slider('breathAmount', '呼吸の大きさ')}${slider('breathSpeed', '呼吸の速さ', '×')}${slider('secondaryGain', '胸・腰の揺れ')}${slider('softness', '揺れの柔らかさ')}${slider('asymmetry', '左右のずれ')}${slider('hairSway', '髪の揺れ')}<p class="cs-note">呼吸と揺れの設定は、ロビーにも反映されます。体重移動に合わせて髪・胸・腰・衣装が自然に追従します。</p><div class="cs-expression-pills"><button type="button" data-motion="natural">ナチュラル</button><button type="button" data-motion="soft">やわらか</button><button type="button" data-motion="still">静止確認</button></div></div>
            <div class="cs-section"><div class="cs-section-title"><h4>ライティング</h4><span>LIGHTING</span></div><div class="cs-expression-pills"><button type="button" data-light="studio">スタジオ</button><button type="button" data-light="moon">月光</button><button type="button" data-light="warm">夕映え</button></div>${slider('lightAzimuth', '光の方向', '°')}${slider('lightElevation', '光の高さ', '°')}${slider('lightIntensity', '主光の明るさ')}${slider('lightFill', '影の明るさ')}</div>
          </section>
          <section class="cs-pane" data-pane="look" id="cs-pane-look" role="tabpanel" aria-labelledby="cs-tab-look" hidden>
            <div class="cs-section"><div class="cs-section-title"><h4>スタイル</h4><span>APPEARANCE</span></div><div class="cs-look-presets"></div><label class="cs-select">ヘアスタイル<select data-look="hair"><option value="silk">シルクロング</option><option value="hime">姫カット</option><option value="twin">ツインテール</option><option value="pony">ポニーテール</option><option value="bob">ボブ</option></select></label><label class="cs-select">衣装<select data-look="outfit"><option value="knit">宵の私服 / リブニット</option><option value="leather">レザージャケット / ホットパンツ</option><option value="kimono">着物 / 裾まで・無地の絹</option><option value="qipao">チャイナドレス / スリットと背中の開き</option><option value="santa">サンタ / ベルベットと白いファー</option><option value="lunaClassic">月鋼</option><option value="moonClassic">月衣</option></select></label><label class="cs-select">目の形<select data-look="eyes"><option value="normal">標準</option><option value="tare">たれ目</option><option value="tsuri">つり目</option></select></label><button type="button" class="cs-toggle" data-look-ears aria-pressed="false"><i aria-hidden="true"></i>月兎のリボン</button></div>
            <div class="cs-section"><div class="cs-section-title"><h4>カラー</h4><span>PALETTE</span></div><div class="cs-colors">${[['hairCol', '髪'], ['tipCol', '毛先'], ['eyeCol', '瞳'], ['suitCol', '衣装'], ['subCol', '白地'], ['accCol', '差し色']].map(([k, n]) => `<label><input type="color" data-color="${k}" aria-label="${n}の色"><span>${n}</span></label>`).join('')}</div><div class="cs-skin-label">肌のトーン</div><div class="cs-skins">${SKINS.map((c, i) => `<button type="button" data-skin="${i}" style="--swatch:rgb(${c.map((v) => Math.round(v * 255)).join(',')})" aria-label="肌のトーン ${i + 1}" aria-pressed="false"></button>`).join('')}</div></div>
            <div class="cs-section"><div class="cs-section-title"><h4>シルエット</h4><span>PROPORTION</span></div>${bodySlider('bust', '胸のボリューム')}${bodySlider('hip', 'ヒップ・骨盤の幅')}${bodySlider('waist', 'ウエストの幅')}<div class="cs-endpoints"><span>細め</span><span>ゆったり</span></div><p class="cs-note">ヒップを変えると骨盤・脚の付け根・衣装も一緒に整います。ウエストは独立して調整できます。</p><p class="cs-note">外観はロビー・戦闘にも反映されます。表情・姿勢・照明はプレビュー専用です。</p></div>
          </section>
        </div>
        <footer class="cs-footer"><div class="cs-save-status" aria-live="polite" role="status">準備完了</div><div class="cs-footer-main"><button type="button" class="cs-reset" data-action="reset">${icon('reset')}リセット</button><button type="button" class="cs-save" data-action="save">${icon('save')}設定を保存</button></div><div class="cs-file-actions"><button type="button" data-action="export">${icon('export')}JSON 書き出し</button><button type="button" data-action="import">${icon('import')}読み込み</button></div><input type="file" accept="application/json,.json" class="hidden" id="cs-import-file" aria-label="キャラクター設定を読み込み"></footer>
      </aside>`;
    el.querySelector('.cs-look-presets').innerHTML = LOOK_PRESETS.map((p, i) => `<button type="button" data-preset="${i}"><i style="--preset:${escape(p.look.hairCol || DEFAULT_LOOK.hairCol)}"></i>${escape(p.name)}</button>`).join('');
    document.body.appendChild(el);
    el.querySelector('.cs-tabs').addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const tabs = [...el.querySelectorAll('[data-tab]')], current = tabs.findIndex((b) => b === e.target);
      if (current < 0) return;
      e.preventDefault(); e.stopPropagation();
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (current + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      this.panelTab = tabs[next].dataset.tab; this.sync(); tabs[next].focus();
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.action) this.action(b.dataset.action);
      else if (b.dataset.flag) { const k = b.dataset.flag; this.flags[k] = !this.flags[k]; this.markDirty(); this.sync(); }
      else if (b.dataset.tab) { this.panelTab = b.dataset.tab; this.sync(); }
      else if (b.dataset.view) { this.view = b.dataset.view; this.params.orbit = 0; this.params.zoom = 1; this.sync(); }
      else if (b.dataset.expression) this.setExpression(b.dataset.expression);
      else if (b.dataset.motion) this.motionPreset(b.dataset.motion);
      else if (b.dataset.light) this.lightPreset(b.dataset.light);
      else if (b.dataset.preset) { const p = LOOK_PRESETS[+b.dataset.preset]; if (p) { this.setLook({ ...p.look }); this.sync(); } }
      else if (b.dataset.skin !== undefined) { this.setLook({ ...this.G.look, skin: +b.dataset.skin }); this.sync(); }
      else if (b.hasAttribute('data-look-ears')) { this.setLook({ ...this.G.look, ears: !this.look().ears }); this.sync(); }
    });
    el.addEventListener('input', (e) => {
      const x = e.target;
      if (x.dataset.param) { this.params[x.dataset.param] = +x.value; this.markDirty(); this.syncValue(x.dataset.param); }
      else if (x.dataset.color) { this.queueLook({ ...this.G.look, [x.dataset.color]: x.value }); }
      else if (x.dataset.body) {
        const k = x.dataset.body; this.G.look = { ...this.G.look, [k]: +x.value }; const l = this.look(); this.G.player.h.setBody(l.bust, l.hip, l.waist);
        x.style.setProperty('--range', `${Math.round(+x.value * 100)}%`);
        el.querySelector(`[data-body-output="${k}"]`).textContent = (+x.value).toFixed(2); this.markDirty();
      }
    });
    el.addEventListener('change', (e) => { if (e.target.dataset.look) { const k = e.target.dataset.look; this.setLook(k === 'outfit' ? selectOutfitLook(this.G.look, e.target.value) : { ...this.G.look, [k]: e.target.value }); this.sync(); } });
    el.querySelector('#cs-import-file').addEventListener('change', async (e) => {
      const file = e.target.files?.[0]; if (!file) return;
      try {
        if (file.size > 65536) throw new Error('size');
        const data = JSON.parse(await file.text());
        if (!data.params && !data.look) throw new Error('empty');
        this.acceptSettings(data); this.markDirty(); this.sync(); this.message('プリセットを読み込みました');
      } catch (_) { this.message('設定を読み込めません。JSON ファイルを確認してください。', true); }
      e.target.value = '';
    });
    const hit = el.querySelector('.cs-preview-hit');
    hit.addEventListener('pointerdown', (e) => { this.drag = { x: e.clientX, orbit: this.params.orbit, id: e.pointerId }; this.flags.turntable = false; hit.setPointerCapture(e.pointerId); });
    hit.addEventListener('pointermove', (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const a = this.drag.orbit - (e.clientX - this.drag.x) * .35;
      this.params.orbit = ((a + 180) % 360 + 360) % 360 - 180; this.sync();
    });
    hit.addEventListener('pointerup', () => { this.drag = null; }); hit.addEventListener('pointercancel', () => { this.drag = null; });
    hit.addEventListener('wheel', (e) => { e.preventDefault(); this.params.zoom = clamp(this.params.zoom + e.deltaY * .0007, .7, 1.45); }, { passive: false });
    this.sync();
  }

  look() { return { ...DEFAULT_LOOK, ...this.G.look, outfit: normalizeOutfit(this.G.look?.outfit) }; }
  markDirty() { this.dirty = true; this.message('未保存の変更あり'); }
  message(text, error = false) { const o = this.el?.querySelector('.cs-save-status'); if (o) { o.textContent = text; o.classList.toggle('error', error); } }
  syncValue(k) {
    const v = this.params[k], x = this.el.querySelector(`[data-param="${k}"]`), out = this.el.querySelector(`[data-output="${k}"]`);
    if (!x) return; x.value = v; out.textContent = (PARAMS[k][2] >= 1 ? Math.round(v) : v.toFixed(2)) + (x.dataset.unit || '');
    x.style.setProperty('--range', `${(v - PARAMS[k][0]) / (PARAMS[k][1] - PARAMS[k][0]) * 100}%`);
  }
  sync() {
    if (!this.el) return;
    for (const k of Object.keys(PARAMS)) this.syncValue(k);
    for (const b of this.el.querySelectorAll('[data-flag]')) {
      const k = b.dataset.flag; b.setAttribute('aria-pressed', String(!!this.flags[k])); b.classList.toggle('on', !!this.flags[k]);
      if (k === 'idle') b.innerHTML = icon(this.flags.idle ? 'pause' : 'play') + `<span>${this.flags.idle ? '一時停止' : '再生'}</span>`;
    }
    for (const b of this.el.querySelectorAll('[data-tab]')) { const on = b.dataset.tab === this.panelTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
    for (const p of this.el.querySelectorAll('[data-pane]')) p.hidden = p.dataset.pane !== this.panelTab;
    for (const b of this.el.querySelectorAll('[data-view]')) { b.classList.toggle('on', b.dataset.view === this.view); b.setAttribute('aria-pressed', String(b.dataset.view === this.view)); }
    const l = this.look();
    for (const x of this.el.querySelectorAll('[data-look]')) x.value = l[x.dataset.look];
    for (const x of this.el.querySelectorAll('[data-color]')) x.value = l[x.dataset.color];
    for (const x of this.el.querySelectorAll('[data-body]')) { x.value = l[x.dataset.body] ?? .5; x.style.setProperty('--range', `${Math.round(+x.value * 100)}%`); this.el.querySelector(`[data-body-output="${x.dataset.body}"]`).textContent = (+x.value).toFixed(2); }
    for (const b of this.el.querySelectorAll('[data-skin]')) b.setAttribute('aria-pressed', String(+b.dataset.skin === l.skin));
    const ear = this.el.querySelector('[data-look-ears]'); ear.setAttribute('aria-pressed', String(l.ears)); ear.classList.toggle('on', !!l.ears);
  }

  open() {
    if (this.isOpen || !this.G.player || this.G.state !== 'title') return;
    const G = this.G, p = G.player;
    G.lobby?.suspendMotion();
    this.isOpen = true; this.previousFocus = document.activeElement; this.baseYaw = p.yaw; this.clock = 0;
    this.saved = { viewPose: p.viewPose, breath: p.anim.breath, sway: p.anim.sway, speed: p.anim.speed, expr: p.h.expr, focusBlur: G.focusBlur };
    this.lightSaved = Object.fromEntries(LIGHT_KEYS.map((k) => [k, GU[k].value.clone()]));
    p.viewPose = 'stand'; p.anim.play('stand', { blend: .25, force: true });
    G.lobby?.hush(); if (G.lobby) G.lobby.queue.length = 0;
    this.wrapAnimator(); this.wrapHeroine();
    this.el.classList.remove('hidden'); document.body.classList.add('studio-open');
    this.sync(); this.message(this.dirty ? '未保存の変更あり' : 'プレビューの準備完了');
    this.el.querySelector('[data-action="close"]').focus();
  }

  close() {
    if (!this.isOpen) return;
    this.flushLook(); this.isOpen = false;
    const G = this.G, p = G.player;
    this.unwrapHeroine();
    if (this.animOwner && this.animOriginal) this.animOwner.update = this.animOriginal;
    this.animOwner = null; this.animOriginal = null;
    p.viewPose = this.saved.viewPose; p.anim.breath = this.saved.breath; p.anim.sway = this.saved.sway; p.anim.speed = this.saved.speed;
    p.h.setExpression(this.saved.expr); p.h.blush = 0; p.h.talk = 0; p.h.studioFace = null;
    p.anim.play(p.viewPose || 'stand', { force: true, blend: .3 }); p.anim.update(0); p.h.resetSoft();
    for (const k of LIGHT_KEYS) GU[k].value.copy(this.lightSaved[k]); G.focusBlur = this.saved.focusBlur;
    this.el.classList.add('hidden'); document.body.classList.remove('studio-open'); this.drag = null;
    if (G.lobby) { G.lobby.idleT = 10; G.lobby.draw(); }
    this.previousFocus?.focus?.();
  }

  wrapAnimator() {
    const A = this.G.player.anim, owner = this;
    this.animOwner = A; this.animOriginal = A.update;
    A.update = function(dt) {
      if (!owner.isOpen) return owner.animOriginal.call(this, dt);
      this.breath = 0; this.sway = 0; this.lookYaw = this.lookPitch = this.lookW = 0;
      // Add torso changes before the normal IK solve, so the feet stay planted
      // and the hands follow the chest. Restore additive channels immediately,
      // since setLook() can also call update(0) outside the ordinary frame loop.
      const v = owner.params, br = Math.sin(owner.t * 1.9 * v.breathSpeed) * v.breathAmount;
      const channels = [0, 6, 8, 9, 11], values = channels.map((i) => this.add[i]);
      this.add[0] += v.bodyShift * .075; this.add[6] -= br * .35; this.add[9] -= br * .9;
      this.add[8] += v.bodyTilt * .6; this.add[11] += v.bodyTilt * .4;
      owner.G.player.turn(owner.baseYaw);
      const out = owner.animOriginal.call(this, owner.flags.idle ? dt : 0);
      channels.forEach((i, j) => this.add[i] = values[j]);
      owner.pose(); return out;
    };
  }

  wrapHeroine() {
    const h = this.G.player.h;
    if (h === this.heroOwner) return;
    this.unwrapHeroine();
    const owner = this; this.heroOwner = h; this.heroOriginal = h.update;
    this.heroSaved = { gain: h.jiggleGain, secondaryMotion: h.secondaryMotion ? { ...h.secondaryMotion } : undefined, jiggles: h.jiggles.map((j) => ({ freq: j.freq, damp: j.damp, soft: j.soft, max: j.max, move: j.move, drive: j.drive.clone() })), wind: h.hair?.wind.clone(), expr: h.expr };
    h.update = function(dt, floorY) {
      if (!owner.isOpen) return owner.heroOriginal.call(this, dt, floorY);
      owner.faceAndMotion(this);
      return owner.heroOriginal.call(this, owner.flags.idle ? dt : 0, floorY);
    };
  }

  unwrapHeroine() {
    const h = this.heroOwner, saved = this.heroSaved;
    if (!h) return;
    h.update = this.heroOriginal; h.studioFace = null;
    if (saved) {
      h.jiggleGain = saved.gain;
      h.secondaryMotion = saved.secondaryMotion;
      for (let i = 0; i < h.jiggles.length; i++) { const s = saved.jiggles[i]; for (const k of ['freq', 'damp', 'soft', 'max', 'move']) h.jiggles[i][k] = s[k]; h.jiggles[i].drive.copy(s.drive); }
      if (h.hair && saved.wind) h.hair.wind.copy(saved.wind);
    }
    this.heroOwner = null; this.heroOriginal = null; this.heroSaved = null;
  }

  pose() {
    const p = this.G.player, h = p.h, rig = h.rig, v = this.params, t = this.t;
    p.turn(this.baseYaw);
    const br = Math.sin(t * 1.9 * v.breathSpeed) * v.breathAmount;
    const yaw = v.headYaw + (this.flags.sweep ? Math.sin(t * .62) * 28 : 0);
    rig.setEuler('neck', v.headPitch * .32 + br * .15, yaw * .32, v.headRoll * .3);
    rig.setEuler('head', v.headPitch * .68 + br * .25, yaw * .68, v.headRoll * .7);
    h.group.updateMatrixWorld(true);
  }

  faceAndMotion(h) {
    const p = this.params, f = this.flags, t = this.t;
    let eye = p.eyeOpen;
    if (f.halfEye) eye *= .45;
    if (f.blink) { const a = t % 4.1; if (a < .2) eye *= Math.abs(a - .1) * 10; }
    const talk = f.lipSync ? (.16 + .65 * Math.abs(Math.sin(t * 10.7))) * (.7 + .3 * Math.sin(t * 3.1)) : 0;
    h.studioFace = { eyeOpen: clamp(eye, 0, 1), mouthOpen: Math.max(p.mouthOpen, talk), browY: p.browY, browShape: p.browShape };
    h.setExpression(FACE[this.expression] ?? FACE.soft); h.blush = p.blush; h.talk = 0;
    if (h.setSecondaryMotion) h.setSecondaryMotion({ gain: p.secondaryGain, softness: p.softness, asymmetry: p.asymmetry });
    else { h.jiggleGain = p.secondaryGain; for (let i = 0; i < 2; i++) { h.jiggles[i].freq = 3.5 - p.softness * 1.7 + i * p.asymmetry * .4; h.jiggles[i].damp = .35 - p.softness * .16; } }
    const br = Math.sin(t * 1.9 * p.breathSpeed) * p.breathAmount;
    for (let i = 0; i < 2; i++) h.jiggles[i].drive.set(0, br * .0015, br * .0018);
    if (h.hair) h.hair.wind.set(Math.sin(t * .8) * p.hairSway * .3, 0, Math.cos(t * .45) * p.hairSway * .14);
  }

  update(dt) {
    if (!this.isOpen) return;
    if (this.G.state !== 'title') { this.close(); return; }
    this.clock += Math.min(dt, .08); if (this.flags.idle) this.t += Math.min(dt, .08);
    if (this.G.player.h !== this.heroOwner) this.wrapHeroine();
    if (this.flags.turntable) this.params.orbit = ((this.params.orbit + dt * 13 + 180) % 360) - 180;
    const p = this.params, yaw = this.baseYaw + p.lightAzimuth * DEG, el = p.lightElevation * DEG;
    GU.uLightDir.value.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    const tint = this.lightTint || [1.0, .98, 1.02]; GU.uLightCol.value.setRGB(tint[0] * p.lightIntensity, tint[1] * p.lightIntensity, tint[2] * p.lightIntensity);
    GU.uShadeCol.value.setRGB(p.lightFill * .95, p.lightFill * .94, p.lightFill * 1.08);
    GU.uRimCol.value.setRGB(.52, .38, .78); GU.uRimCol2.value.setRGB(.3, .6, .74);
    GU.uRimDir.value.set(Math.sin(this.baseYaw + 2.3), .3, Math.cos(this.baseYaw + 2.3)).normalize();
    GU.uRimDir2.value.set(Math.sin(this.baseYaw - 2), .35, Math.cos(this.baseYaw - 2)).normalize();
    this.G.focusBlur = 14;
  }

  cameraOverride() {
    if (!this.isOpen) return null;
    const p = this.G.player, v = this.params, w = this.G.w || innerWidth, h = this.G.h || innerHeight;
    const shape = { portrait: [2.5, 1.37, 34], face: [1.12, 1.63, 27], full: [3.65, 1, 36], side: [2.5, 1.37, 34] }[this.view];
    const angle = this.baseYaw + v.orbit * DEG + (this.view === 'side' ? Math.PI * .46 : 0);
    const d = shape[0] * v.zoom, height = shape[1], narrow = w <= 720 && !(w > h && h <= 520);
    const panel = this.el.querySelector('.cs-panel').getBoundingClientRect();
    // Compose into the remaining preview rectangle, keeping both the head and
    // feet clear of the header, panel, and camera controls in portrait layouts.
    const top = narrow ? 72 : 92, bottom = narrow ? Math.max(top + 90, panel.top - 48) : h - 24;
    const rightEdge = narrow ? w : Math.max(100, panel.left - 16);
    const fraction = clamp((bottom - top) / h, .18, 1);
    const tan = Math.tan(shape[2] * DEG / 2) / fraction;
    const fov = Math.atan(tan) * 2 / DEG;
    const right = d * tan * (w / h) * (1 - rightEdge / w);
    const up = d * tan * ((top + bottom) / h - 1);
    const rx = Math.cos(angle), rz = -Math.sin(angle);
    const x = p.pos.x, z = p.pos.z, y = p.pos.y + height;
    // GameCamera's cine path applies its own portrait correction. Compensate
    // here because this shot already accounts for the mobile bottom panel.
    const portraitCorrection = w / h < 1 ? 1 + (1 - w / h) * .8 : 1;
    return { pos: [x + Math.sin(angle) * d + rx * right, y + up + .015, z + Math.cos(angle) * d + rz * right], tgt: [x + rx * right, y + up, z + rz * right], fov: fov / portraitCorrection };
  }

  setExpression(name) {
    this.expression = name === 'worried' ? 'soft' : name;
    Object.assign(this.params, { eyeOpen: 1, mouthOpen: 0, browY: 0, browShape: name === 'worried' ? -.75 : name === 'battle' ? .65 : 0 });
    this.flags.halfEye = false; this.markDirty(); this.sync();
  }
  motionPreset(name) {
    const a = { natural: [.85, 1, .7, .4, .2, .5], soft: [1.25, .8, 1.3, .7, .35, .8], still: [0, 1, 0, .4, 0, 0] }[name];
    ['breathAmount', 'breathSpeed', 'secondaryGain', 'softness', 'asymmetry', 'hairSway'].forEach((k, i) => this.params[k] = a[i]);
    this.markDirty(); this.sync();
  }
  lightPreset(name) {
    const a = { studio: [-30, 55, 1, .65, [1, .98, 1.02]], moon: [-52, 42, .9, .46, [.86, .91, 1.15]], warm: [35, 28, 1.1, .6, [1.12, .96, .82]] }[name];
    ['lightAzimuth', 'lightElevation', 'lightIntensity', 'lightFill'].forEach((k, i) => this.params[k] = a[i]); this.lightTint = a[4]; this.lightStyle = name;
    this.markDirty(); this.sync();
  }
  queueLook(look) { this.G.look = cleanLook(look); this.markDirty(); clearTimeout(this.lookTimer); this.lookTimer = setTimeout(() => this.setLook(this.G.look), 160); }
  flushLook() { if (this.lookTimer) { clearTimeout(this.lookTimer); this.lookTimer = null; this.setLook(this.G.look); } }
  setLook(look) {
    clearTimeout(this.lookTimer); this.lookTimer = null;
    this.unwrapHeroine(); this.G.look = cleanLook(look); this.G.lookDirty = true;
    this.G.player.setLook(this.G.look);
    if (this.isOpen) this.wrapHeroine(); this.markDirty();
  }

  data() { return { version: 1, name: 'カグヤ / Character Studio', params: { ...this.params }, flags: { ...this.flags }, expression: this.expression, view: this.view, lightStyle: this.lightStyle || 'studio', look: { ...this.G.look } }; }
  action(name) {
    if (name === 'close') { this.close(); return; }
    if (name === 'camera-reset') { this.params.orbit = 0; this.params.zoom = 1; this.flags.turntable = false; this.sync(); return; }
    if (name === 'reset') {
      this.params = { ...DEFAULTS }; this.flags = { ...FLAGS }; this.expression = 'soft'; this.lightTint = null; this.lightStyle = 'studio'; this.view = 'portrait';
      this.markDirty(); this.sync(); this.message('表情・動き・光を初期値に戻しました'); return;
    }
    this.flushLook();
    if (name === 'save') {
      try { localStorage.setItem(KEY, JSON.stringify(this.data())); localStorage.setItem('gessyoku.look', JSON.stringify(this.G.look)); this.dirty = false; this.message('保存しました · この端末で次回も使えます'); }
      catch (_) { this.message('保存できません。JSON 書き出しをご利用ください。', true); }
    } else if (name === 'export') {
      const blob = new Blob([JSON.stringify(this.data(), null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'kaguya-character-preset.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
      this.message('設定を JSON に書き出しました');
    } else if (name === 'import') this.el.querySelector('#cs-import-file').click();
  }
}
