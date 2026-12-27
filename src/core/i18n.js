// Language layer. The game's own text stays Japanese in the code (so nothing that compares names or labels changes);
// what the page shows is translated on its way to the screen. Every text node and a few attributes are watched, the
// Japanese that the game wrote is remembered per node, and the node shows the chosen language's wording of it.
// A text with no known wording is left as it is (and listed in window.__i18nMiss for the build tools).
import { I18N } from './i18n_data.js';

export const LANGS = [['ja', '日本語'], ['en', 'English'], ['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文'], ['ko', '한국어']];
const COL = { en: 'en', 'zh-Hans': 'zhs', 'zh-Hant': 'zht', ko: 'ko' };
const RULE_COL = { en: 1, 'zh-Hans': 2, 'zh-Hant': 3, ko: 4 };
const JP = /[々-〇぀-ヿ㐀-鿿ｦ-ﾟ]/;       // kana and kanji: "this is Japanese wording"
const WORD = /[A-Za-z0-9À-ɏ가-힣]/;                     // a letter that wants a space beside another
const norm = (s) => s.replace(/\s+/g, ' ').trim();
// These counters are authored in English even in the Japanese source. Match
// a whole label, with digit-only slots, so key bindings and names survive.
const LABEL_HEADS = new Set(Object.keys(I18N.labels).map(key => key[0]));
const COUNTER_PREFIX = /^(ACT \d+(?= \/ )|WAVE \d+ ?\/ ?\d+(?=\s))/;
function label(s) {
  const key = s.trim();
  if (!LABEL_HEADS.has(key[0])) return s;
  const row = I18N.labels[key] || I18N.labels[key.replace(/\d+/g, '{n}')];
  if (!Array.isArray(row)) return s;
  const numbers = key.match(/\d+/g) || [];
  let i = 0;
  return s.replace(key, () => row[RULE_COL[lang] || 0].replace(/\{n\}/g, () => numbers[i++] ?? '{n}'));
}
const ATTRS = ['title', 'aria-label', 'placeholder'];
const INLINE = new Set(['B', 'I', 'EM', 'STRONG', 'SPAN', 'SMALL', 'KBD', 'A', 'U', 'S', 'MARK', 'CODE', 'LABEL']);
// full-width punctuation that the Japanese sets without spaces, for the languages that space their words
const PUNCT = [[/……/g, '…'], [/、/g, ', '], [/。/g, '. '], [/「/g, ' “'], [/」/g, '” '], [/『/g, ' “'], [/』/g, '” '], [/：/g, ': '], [/（/g, ' ('], [/）/g, ') '],
  [/！/g, '! '], [/？/g, '? '], [/・/g, ' · '], [/　/g, ' '], [/／/g, ' / '], [/～/g, '~'], [/｜/g, ' | '], [/＋/g, '+'], [/％/g, '%']];

// Concise English wording for the OpenGame controls and the first five waves.
const english = {
  "刀": "Katana",
  "操作ガイド": "Controls",
  "近づいて連続で斬る": "Move in and chain slashes",
  "出現する光の輪を確認しよう": "Watch for glowing rings where enemies appear",
  "白刃の閃き": "Flash of Steel",
  "大槌の隙": "The Hammer Falls",
  "月下の手合わせ": "Moonlit Duel",
  "体勢が崩れた！ 反撃しよう": "Staggered! Strike now",
  "隙を突いて反撃": "Counterattack now",
  "移動（タッチ：左のスティック）": "Move",
  "カメラ（タッチ：右側をドラッグ）": "Rotate the camera",
  "斬る。連打で五連撃、長押しで溜め斬り": "Press repeatedly for a five-hit combo. Hold to charge a slash.",
  "受け流し。刃が白く光った瞬間に押すと弾く。赤い予兆は弾けない": "Hold to guard. Press on a white flash to parry. Dodge red attacks.",
  "回避。紙一重で避けると、時が遅くなる": "Dodge at the last moment to slow time.",
  "朧一閃：突進して斬る": "Hazy Flash dashes through enemies and slashes them.",
  "弾いた直後の一撃は威力が上がる": "Your first strike after a parry deals extra damage.",
  "画面に触れると表示が戻ります": "Click to show the menu",
  "カグヤをドラッグして後ろ姿も確認できます。": "Drag to rotate Kaguya.",
  "衣装と髪型": "Hair & Colors",
  "髪型": "Hairstyle",
  "画質の変更は、次の場面（再挑戦・次の幕）から完全に反映されます。": "All graphics changes take effect in the next scene.",
};
const DEFAULT_LANG = 'en';
let lang = DEFAULT_LANG, map = null, first = null, rules = [], store = null, observer = null;
const cache = new Map(), listeners = new Set();
const miss = new Set(), composed = new Map();
if (typeof window !== 'undefined') { window.__i18nMiss = miss; window.__i18nComposed = composed; }

function spaced() { return lang === 'en' || lang === 'ko'; }
function tidy(s) {                                   // spacing after the pieces were put together
  if (!spaced()) return s;
  for (const [re, to] of PUNCT) s = s.replace(re, to);
  return s.replace(/\s+/g, ' ').replace(/ ([,.!?:;”)])/g, '$1').replace(/([“(]) /g, '$1').trim();
}
function build() {
  cache.clear(); map = new Map(); first = new Map(); rules = [];
  const col = I18N[COL[lang]]; if (!col) return;
  I18N.keys.forEach((k, i) => { const key = norm(k); if (!key || !col[i]) return; if (!map.has(key)) map.set(key, col[i]); });
  if (lang === 'en') for (const [key, value] of Object.entries(english)) map.set(key, value);
  if (lang === 'ko') map.set('刀', '카타나');
  for (const k of map.keys()) { const c = k[0]; let l = first.get(c); if (!l) first.set(c, l = []); l.push(k); }
  for (const l of first.values()) l.sort((a, b) => b.length - a.length);
  const rc = RULE_COL[lang];
  rules = I18N.rules.map((r) => [new RegExp('^(?:' + r[0] + ')$'), r[rc]]);
}
function byRule(s) {
  for (const [re, tpl] of rules) {
    const m = re.exec(s); if (!m) continue;
    return tidy(tpl.replace(/([$%])(\d)/g, (_, kind, n) => { const v = m[+n] ?? ''; return kind === '$' ? v : word(v); }));
  }
  return null;
}
// A text that is several known wordings in a row ("ツバキ　第二形態"): every stretch of Japanese in it has to be known,
// or the whole text stays as it is. Numbers, Latin letters and symbols pass through.
function compose(s) {
  const out = []; let i = 0, hits = 0; const n = s.length;
  while (i < n) {
    const c = s[i], list = first.get(c); let hit = null;
    if (list) for (const k of list) {
      if (!s.startsWith(k, i)) continue;
      if (k.length === 1 && JP.test(k) && ((i > 0 && JP.test(s[i - 1])) || (i + 1 < n && JP.test(s[i + 1])))) continue;   // one kanji inside a longer word is not that word
      hit = k; break;
    }
    if (hit) { out.push([1, map.get(hit)]); i += hit.length; hits++; continue; }
    if (JP.test(c)) return null;
    if (out.length && out[out.length - 1][0] === 0) out[out.length - 1][1] += c; else out.push([0, c]);
    i++;
  }
  if (!hits) return null;
  let r = '';
  for (const [, piece] of out) { if (spaced() && r && WORD.test(r[r.length - 1]) && WORD.test(piece[0])) r += ' '; r += piece; }
  return tidy(r);
}
function word(s, ctx) {                              // s: one text, already trimmed; ctx: where it stands (data-i18n), for a wording of its own there
  if (!JP.test(s)) return label(s);
  const key = norm(s);
  let o = ctx ? map.get(ctx + ':' + key) : undefined; if (o !== undefined) return o;
  o = map.get(key); if (o !== undefined) return o;
  o = cache.get(key); if (o !== undefined) return o;
  o = byRule(key);
  if (o == null) { o = compose(key); if (o != null) composed.set(key, o); }
  if (o == null) { miss.add(key); o = s; }
  if (cache.size > 6000) cache.clear();
  cache.set(key, o); return o;
}
/** The chosen language's wording of a Japanese text of the game (the text itself when there is none). */
export function t(text, ctx) {
  if (!text || typeof text !== 'string') return text;
  if (!JP.test(text)) return label(text);
  if (lang === 'ja') return text.replace(COUNTER_PREFIX, label);
  if (!map) build();
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  return m[1] + word(m[2], ctx) + m[3];
}

// ---- the page ----
const SRC = new WeakMap(), OUT = new WeakMap(), ASRC = new WeakMap();
const skipped = (el) => !el || !!el.closest('[data-noi18n],script,style,textarea');
function needsLead(n, o) {                           // a sentence cut by tags: its pieces need a space between them
  if (!spaced() || !o || !WORD.test(o[0]) || n.parentElement?.id === 'cu-say-t') return false;
  let prev = n.previousSibling;
  if (!prev) { const p = n.parentNode; if (p && p.nodeType === 1 && INLINE.has(p.tagName)) prev = p.previousSibling; }
  if (!prev) return false;
  if (prev.nodeType === 1) return prev.tagName !== 'BR' && INLINE.has(prev.tagName) && !!prev.textContent;
  return prev.nodeType === 3 && /\S$/.test(prev.nodeValue || '');
}
function doText(n) {
  const v = n.nodeValue;
  if (OUT.get(n) !== v || !SRC.has(n)) SRC.set(n, v);                    // the game wrote this
  const src = SRC.get(n);
  let o = src;
  if (src && (lang !== 'ja' && JP.test(src) || LABEL_HEADS.has(src.trimStart()[0])) && !skipped(n.parentElement)) {
    o = t(src, n.parentElement.closest('[data-i18n]')?.getAttribute('data-i18n'));
    if (o !== src && needsLead(n, o.trimStart()) && !/^\s/.test(o)) o = ' ' + o;
  }
  OUT.set(n, o);
  if (o !== v) n.nodeValue = o;
  if (lang !== 'ja' && o !== src) n.parentElement?.setAttribute('data-tr', '');           // (styles: translated wording is set tighter than kana)
}
function doAttr(el, a) {
  let rec = ASRC.get(el); if (!rec) ASRC.set(el, rec = {});
  const v = el.getAttribute(a); if (v == null) { delete rec[a]; return; }
  const r = rec[a];
  if (!r || r[1] !== v) rec[a] = [v, v];
  const src = rec[a][0], o = !skipped(el) ? t(src) : src;
  rec[a][1] = o;
  if (o !== v) el.setAttribute(a, o);
}
function walk(root) {
  if (!root) return;
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = []; for (let n = w.nextNode(); n; n = w.nextNode()) list.push(n);
  for (const n of list) doText(n);
  const el = root.nodeType === 9 ? root.documentElement : root;
  for (const a of ATTRS) { if (el.hasAttribute?.(a)) doAttr(el, a); el.querySelectorAll?.('[' + a + ']').forEach((e) => doAttr(e, a)); }
}
function watch(on) {
  if (!on) { observer?.disconnect(); return; }
  if (!observer) observer = new MutationObserver((recs) => {
    for (const r of recs) {
      if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'childList') { for (const n of r.addedNodes) walk(n); }
      else if (ATTRS.includes(r.attributeName)) doAttr(r.target, r.attributeName);
      else walk(r.target);
    }
  });
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS, 'data-noi18n', 'data-i18n'] });
}

export function getLang() { return lang; }
export function onLang(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** The language to start in when the player has not chosen one: the browser's, English for any other. */
export function detectLang() {
  const l = String((typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'en').toLowerCase();
  if (l.startsWith('ja')) return 'ja';
  if (l.startsWith('ko')) return 'ko';
  if (l.startsWith('zh')) return !l.includes('hans') && /tw|hk|mo|hant/.test(l) ? 'zh-Hant' : 'zh-Hans';
  return 'en';
}
export function setLang(l, save = true) {
  if (!LANGS.some((x) => x[0] === l)) l = DEFAULT_LANG;
  lang = l; build();
  if (save) store?.set('lang', l);
  if (typeof document === 'undefined') return;
  document.documentElement.lang = l;
  watch(false);
  document.querySelectorAll('[data-tr]').forEach((e) => e.removeAttribute('data-tr'));
  walk(document);
  watch(true);
  for (const fn of listeners) fn(l);
}
// The OpenGame edition always starts in English until the user chooses another language.
export function initI18n(st) {
  store = st;
  setLang(st?.get('lang', DEFAULT_LANG), false);
}
