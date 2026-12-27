// Node without any extra dependencies checks saved settings and translations.
// For actual stereo Web Audio output, install ONLY in the ignored test folder:
// npm install --prefix out/audio-test --no-save --no-package-lock --ignore-scripts node-web-audio-api@2.3.0 linkedom@0.18.12
// node tools/check-audio-switches.mjs --render --dom
import assert from 'node:assert/strict';
import { AudioSys } from '../src/game/audio.js';
import { setLang, t, getLang, LANGS, onLang } from '../src/core/i18n.js';

function saves(vol) {
  const data = new Map();
  if (vol !== undefined) data.set('vol', vol);
  return {
    get: (k, fallback) => data.has(k) ? structuredClone(data.get(k)) : fallback,
    set: (k, value) => data.set(k, structuredClone(value)),
  };
}

for (const old of [undefined, 0, .4, .8, 1.1]) {
  const store = saves(old);
  const audio = new AudioSys(store);
  assert.equal(audio.vol, old || .8);
  assert.deepEqual(audio.channels, { bgm: old !== 0, se: old !== 0 });
  for (const bgm of [false, true]) for (const se of [true, false]) {
    audio.setChannel('se', se);
    audio.setChannel('bgm', bgm);
    audio.setVolume(.4);
    const reload = new AudioSys(store);
    assert.deepEqual(reload.channels, { bgm, se });
    assert.equal(reload.vol, .4);
  }
}
for (const [lang, se, bgm, on, off] of [
  ['ja', '効果音（SE）', 'BGM', 'オン', 'オフ'],
  ['en', 'Sound effects', 'Music', 'ON', 'OFF'],
  ['zh-Hans', '音效', '背景音乐', '开', '关'],
  ['zh-Hant', '音效', '背景音樂', '開', '關'],
  ['ko', '효과음', '배경 음악', '켜기', '끄기'],
]) {
  setLang(lang, false);
  assert.deepEqual(['効果音（SE）', 'BGM', 'ON', 'OFF'].map(s => t(s)), [se, bgm, on, off]);
}
console.log('PASS legacy volume, separate switches before audio unlock, reload and 5 locales');

if (process.argv.includes('--render')) {
  const { OfflineAudioContext } = await import('../out/audio-test/node_modules/node-web-audio-api/index.js');
  const rate = 48000;
  for (const source of ['se', 'bgm', 'both']) {
    const ctx = new OfflineAudioContext(2, rate * 2.4, rate);
    const a = new AudioSys(saves(source === 'both' ? 0 : .8));
    a.init(ctx);
    assert.equal(a.ctx, ctx);
    const music = source !== 'se', effects = source !== 'bgm';
    if (effects) {
      a.amb.set('akiba', 0, 0, 1);
      a.setHum(1, 12);
      a.sfx('ui');
      a.sfx('koto');
      a.sfx('parry');
    }
    if (music) { a.music('title'); a.sting('clear'); }
    for (let frame = 0; frame < 144; frame++) {
      a.vt = frame / 60;
      if (source === 'both') {
        if (frame === 24) { a.setChannel('se', true); a.sfx('koto'); }
        if (frame === 54) a.setChannel('se', false);
        if (frame === 78) a.setChannel('bgm', true);
        if (frame === 108) a.setChannel('bgm', false);
      } else {
        // The opposite channel stays open. Even the delayed signal from the
        // muted one must not be able to get to the speakers through it.
        if (frame === 30) a.setChannel(source, false);
        if (frame === 78) a.setChannel(source, true);
        if (frame === 108) {
          a.setChannel(source, false);
          a.vt += .005; a.setChannel(source, true);
          a.vt += .005; a.setChannel(source, false);
        }
      }
      if (frame === 33) a.duck(.12);
      if (frame === 43 && music) a.music('battle', .25);
      if (frame === 52 && effects) a.sfx('ultEnd');
      if (frame === 57) a.duck(.42);
      if (frame === 84 && effects) a.sfx('parry');
      a._tick();
    }
    assert.ok(!a.lastErr && !a._w1);
    const output = await ctx.startRendering();
    function windowPeak(from, to) {
      let peak = 0;
      for (let ch = 0; ch < 2; ch++) {
        const samples = output.getChannelData(ch);
        for (let i = Math.round(from*rate); i < Math.round(to*rate); i++) peak = Math.max(peak, Math.abs(samples[i]));
      }
      return peak;
    }
    assert.equal(windowPeak(.1,.37) < .000001, source === 'both');
    assert.equal(windowPeak(.72,.88) > .001, source === 'both');
    assert.ok(windowPeak(1.12,1.26) < .000001);
    assert.ok(windowPeak(1.42,1.75) > .001);
    assert.ok(windowPeak(2.05,2.4) < .000001);
    console.log('PASS 48 kHz stereo', source, 'muted peaks', windowPeak(1.12,1.26), windowPeak(2.05,2.4));
  }
}

if (process.argv.includes('--dom')) {
  // Run the actual menu wiring from the game against its own HTML. Omit
  // startup and 3D rendering. CSS and controller focus still need a browser.
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const { parseHTML, NodeFilter } = await import('../out/audio-test/node_modules/linkedom/esm/index.js');
  const src = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
  const page = src('index.html'), main = src('main.js');
  const script = main.slice(main.indexOf('function chips('), main.indexOf('function renderPortraits()'));
  const store = saves(0);
  const { document, window } = parseHTML(page);
  Object.assign(globalThis, { window, document, NodeFilter, MutationObserver: window.MutationObserver });
  const $ = id => document.getElementById(id);
  const G = { audio: new AudioSys(store), input: {}, diff: { name: 'normal' } };
  runInNewContext(script + '\nwireUI()', {
    $, G, store, window, document, getLang, LANGS, onLang, setLang, QUAL: {}, DIFFS: {},
    uiBack() {}, UiNav: class {}, showPanel: (id, on) => $(id).classList.toggle('hidden', !on),
  });
  const check = (id, selected) => {
    const group = $(id+'-chips'), buttons = [...group.children];
    assert.equal(buttons.length, id === 'vol' ? 3 : 2);
    assert.ok($(group.getAttribute('aria-labelledby')).textContent);
    for (const [index, b] of buttons.entries()) {
      if (id !== 'vol') assert.equal(b.textContent.trim(), t(index ? 'OFF' : 'ON'));
      assert.equal(b.classList.contains('on'), index === selected);
      assert.equal(b.getAttribute('aria-pressed'), String(index === selected));
    }
  };
  for (const [lang] of LANGS) {
    setLang(lang, false);
    for (const entry of ['m-opt', 'pz-opt']) {
      $(entry).click();
      assert.ok(!$('p-opt').classList.contains('hidden'));
      assert.equal($('se-label').textContent.trim(), t('効果音（SE）'));
      assert.equal($('bgm-label').textContent.trim(), t('BGM'));
      check('se', 1); check('bgm', 1);
      for (const [id, state] of [['se', 0], ['bgm', 0], ['se', 1], ['bgm', 1]]) {
        $(id+'-chips').children[state].click();
        check(id, state);
        assert.equal(G.audio.channels[id], state === 0);
        assert.deepEqual(new AudioSys(store).channels, G.audio.channels);
      }
      $('vol-chips').children[2].click();
      check('vol', 2); check('se', 1); check('bgm', 1);
      assert.equal(new AudioSys(store).vol, 1.1);
      document.querySelector('[data-close="p-opt"]').click();
      assert.ok($('p-opt').classList.contains('hidden'));
    }
  }
  console.log('PASS DOM menu clicks via lobby and pause, 5 locales, selected buttons and saved values');
}
