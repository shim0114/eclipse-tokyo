// Run with node tools/check-languages.mjs. No browser or additional packages required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t, getLang, setLang, initI18n, LANGS } from '../src/core/i18n.js';
import { I18N } from '../src/core/i18n_data.js';
import { DUELISTS, EMPEROR } from '../src/game/duel_roster.js';

initI18n({ get: (key, fallback) => fallback });
assert.equal(getLang(), 'en', 'English is the default for OpenGame');

let saved = 'ko';
const store = {
  get: () => saved,
  set(k, value) { assert.equal(k, 'lang'); saved = value; }
};
initI18n(store);
assert.equal(getLang(), 'ko');
const probes = [
  ['ja','カグヤ','ミカゲ','決定','オプション'],
  ['en','Kaguya','Mikage','Confirm','Options'],
  ['zh-Hans','辉夜','御影','确定','选项'],
  ['zh-Hant','輝夜','御影','確定','選項'],
  ['ko','카구야','미카게','확인','옵션'],
];
assert.deepEqual(probes.map(row => row[0]), LANGS.map(row => row[0]));
// Check the lines actually spoken in the close-ups as well as the district
// fallback scripts. Both feed the same subtitle element and translation cache.
const dialogue = new Set();
for (const file of ['flow', 'boss_rival', 'boss_hibana', 'boss_hozuki', 'mikage_clash', 'waves', 'duel_phase_scene']) {
  const script = readFileSync(new URL('../src/game/' + file + '.js', import.meta.url), 'utf8');
  for (const line of script.split('\n')) {
    if (!/(?:\.say\(|\.bark\(|\b(?:arrive|after|meet|hint|warn|say):)/.test(line)) continue;
    for (const [, text] of line.matchAll(/'([^']+)'/g)) {
      if (/[ぁ-ゟァ-ヺ]/.test(text)) dialogue.add(text);
    }
  }
}
assert.ok(dialogue.size > 80);
for (const col of ['en','zhs','zht','ko']) {
  assert.equal(I18N.keys.length, I18N[col].length);
  I18N[col].forEach((s,i)=>assert.ok(s.trim(), I18N.keys[i]));
}
for (const [from] of probes) for (const [to,hero,rival,confirm,options] of probes) {
  setLang(from);
  for(const text of ['ミカゲと対決', '天頂デッキ・月直下', 'カグヤ']) t(text);
  setLang(to);
  assert.equal(saved,to);
  assert.equal(t('カグヤ'),hero);
  assert.equal(t('決定'),confirm);
  assert.equal(t('Options'),options);
  assert.equal(t('  カグヤ '),'  '+hero+' ');
  assert.ok(t('ミカゲと対決').includes(rival));
  assert.equal(t('Space'),'Space');
  assert.equal(t('ECLIPSE TOKYO'),'ECLIPSE TOKYO');
  assert.equal(t('SHIZURU'),'SHIZURU');
  assert.equal(t('KeyJ / Space'),'KeyJ / Space');
  const hud = [
    'ACT 01 / 渋谷', 'ACT 4 / 東京タワー', 'ACT 5', 'ACT 2 CLEAR',
    'ALL CLEAR — THANK YOU FOR PLAYING', 'CITY 03', 'TOKYO BAY',
    'DUEL 05', 'TRAINING', 'ENDLESS', 'ENDLESS NIGHT — LAP 23',
    'WAVE CLEAR · HP +160', 'WAVE 3 / 6', 'WAVE 3 / 6 — 先遣隊',
    'WAVE 3 / 6　耐久 残り42秒', 'WAVE 3/6 · 残り 11 · 00:18',
  ];
  for (const message of hud) {
    const out = t(message);
    if (to !== 'en') assert.doesNotMatch(out, /[A-Z]{2,}/, to+' '+message+' -> '+out);
    assert.deepEqual(out.match(/\d+/g), message.match(/\d+/g));
  }
  assert.equal(t('  DUEL 05  '),'  '+t('DUEL 05')+'  ');
  assert.equal(t('WAVE 3 / 6'), {
    ja:'第3波 / 全6波', en:'WAVE 3 / 6', 'zh-Hans':'第3波 / 共6波',
    'zh-Hant':'第3波 / 共6波', ko:'웨이브 3 / 6',
  }[to]);
  if (to === 'ja') continue;
  const wrong = to.startsWith('zh') ? /[ぁ-ゟァ-ヺ가-힣]/ : to === 'ko' ? /[ぁ-ゟァ-ヺ一-龥]/ : /[ぁ-ゟァ-ヺ一-龥가-힣]/;
  const duelText = [...DUELISTS, EMPEROR].flatMap(d => [d.name, d.title, d.style, d.desc, d.advice,
    d.arenaName, d.school, d.opening, ...[d.brief,d.ageLabel].filter(Boolean), ...d.phaseLines, ...d.phaseNames]);
  for (const message of [...hud, ...duelText, ...dialogue]) assert.doesNotMatch(t(message),wrong, to+' '+message+' -> '+t(message));
  for (const text of ['第6幕「静かの海」から','物語・第五幕','ミカゲ撃破','最終決戦','ミカゲと対決','前のモデル','分身戦','読み込み中','飛翔','天頂デッキ・月直下','衣装と髪型','流線','月下演武','斬って奥義を溜める','髪の色','一騎討ち','シズルの最終形態と練習','奥義','鬼灯','朧月・千刃繚乱','渋谷・交差点突破']) {
    assert.doesNotMatch(t(text),wrong, to+' '+text+' -> '+t(text));
  }
}
console.log('PASS: five locales, all 25 source/destination pairs, menu, duel, dynamic labels and '+dialogue.size+' dialogue strings.');
