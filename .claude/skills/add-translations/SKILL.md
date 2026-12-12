---
name: add-translations
description: Add or change on-screen text in Eclipse Tokyo so it appears correctly in Japanese, English, Simplified Chinese, Traditional Chinese and Korean. Use whenever a change adds, rewords or removes text the player can see, or when a translation is reported as wrong or cut off.
---

# Adding and changing translations

## How it works

- The game's strings **stay Japanese in the source**. Nothing in the game logic compares translated text.
- `src/core/i18n.js` watches the page (`MutationObserver`) and, when the chosen language is not Japanese, swaps each piece
  of Japanese text for its wording in that language just before it is shown. It also translates the `title`,
  `aria-label` and `placeholder` attributes.
- The wordings come from `tools/i18n/translations.tsv`. `tools/i18n/build.py` turns the sheet into
  `src/core/i18n_data.js` (generated; never edit it by hand).
- Language codes: `ja`, `en`, `zh-Hans`, `zh-Hant`, `ko`. Traditional Chinese is not in the sheet: it is converted from
  the Simplified column (OpenCC `s2twp`, Taiwan phrasing).

For each text the lookup goes: a context line (see below) → the exact text → a rule for text built round numbers or
names → a composition of known pieces ("ツバキ / 黒焔の煉獄"). A text that matches none of these is **shown in Japanese**
and recorded in `window.__i18nMiss`.

## Steps

1. Write the new text in Japanese in the source, as usual.
2. List what is missing:
   ```sh
   pip install opencc-python-reimplemented     # once
   npm run i18n                                # = python3 tools/i18n/build.py --check
   ```
   It prints every text in `src/` that has no line in the sheet.
3. Add one line per text to `tools/i18n/translations.tsv`: four tab-separated fields, `ja`, `en`, `zh-Hans`, `ko`.
   - The key is the text **as the page holds it**: one text node. A template string is cut at every `${...}` and at
     every HTML tag, and each piece is trimmed. A string like `<b>月片</b>を得た` would be two keys: `月片` and `を得た`.
   - A number inside the text: write `{n}` in all four fields (`第 {n} 波。……` → `Wave {n}. …`).
   - Text built from several numbers or from names needs a rule: add it to the list `R` in `tools/i18n/build.py`
     (a regular expression, then en, zh-Hans, ko). `$1` puts the captured text in as it is; `%1` puts it in translated.
   - Removing a text from the game: delete its line too.
4. `npm run i18n` again until it lists nothing you care about, then `npm run build`.
5. Look at it. Stills of the main screens in one language, plus the texts that had no wording:
   ```sh
   node tools/checks/lang_shots.mjs dist/index.html out/shots en --screens=splash,lobby,opt,duels,fight,pause,how,studio,records
   node tools/checks/harvest.mjs dist/index.html en       # walks the other modes and lists texts with no wording
   GLANG=en node tools/checks/soak.mjs dist/index.html nagi mixed --secs=150     # prints I18N-MISS at the end
   ```
   Open the stills: is the wording there, and does it fit its box? English and Korean run longer than kana.

## Special cases

- **Wording for one place only (context lines).** A line whose key starts with `name:` is used only inside an element
  marked `data-i18n="name"`. The title logo uses this: `logo:月蝕` → `ECLIPSE`, `logo:トーキョー` → `TOKYO`, inside
  `<h1 data-i18n="logo">`. The logo's typeface (Dela Gothic One) has no Simplified-only glyphs and no Hangul, so the
  logo line gives 月蝕東京 for both Chinese variants, and Korean falls back to the device's heaviest Korean face.
- **Text that must not be translated:** put `data-noi18n` on the element (everything inside is left alone).
- **Text typed out letter by letter** (the lobby's speech bubble): translate the whole line first with `G.t(text)` and
  type the result; the container carries `data-noi18n`. A half-typed sentence can never be looked up.
- **Scenery stays Japanese:** shop signs and painted textures (`src/world/`, `src/char/mech_tex.js`) are part of the
  picture and are not extracted.
- **The title card of a stage or a boss** (`hud.card`) is set down the page in every language. A name that does not fit
  one column (a long English name; most names on a phone) is set in columns by `cardColumns` in `src/game/hud.js`: parted
  at its `·`, before a quoted part, or between two words, and made smaller until the columns keep clear of the top and
  the bottom of the window. After adding or rewording a stage's or a boss's name, run
  `node tools/checks/card_shots.mjs dist/index.html out/card --langs=en,ja,zh-Hans,ko --sizes=1920x1080,844x390` and
  read where each name parts.
- **Text that does not fit:** first try a shorter wording. If the box is the problem, the language block near the end of
  the styles in `src/index.html` holds per-language rules (`html[lang="en"] …`). Translated text carries `data-tr`, which
  is how English and Korean get tighter letter-spacing than kana. Per-language font stacks are set there too.
- **A different layout for one language** is done in the same block. The English title logo is set across the top-right
  corner (`html[lang="en"] #splash …`) because Latin letters lie on their side in the vertical logo; the other languages
  keep the vertical one.
- **A new language** means: a column in the sheet and in `build.py`, an entry in `LANGS`, `COL` and `RULE_COL` in
  `i18n.js`, a case in `detectLang()`, and a font stack in `index.html`.

## Words already settled

Keep these the same everywhere: 弾き Parry · 体勢崩し Posture Break · 回避 Dodge · 奥義 Ultimate · 月片 Moon Shards ·
絆 Bond · 勲 Honors · 決闘 Duel · 無限月蝕 Endless Eclipse · カグヤ Kaguya · イナバ Inaba · ツバキ Tsubaki ·
シズル Shizuru · ナギ Nagi · アストレア Astraea · ミカゲ Mikage. Search the sheet before inventing a term.

## What to say when done

The translations in the sheet were written by machine. Say so, and say that no native speaker has read them unless one
has. Report the number of texts with no wording per language that you checked (it should be 0), and which screens you
looked at as stills.
