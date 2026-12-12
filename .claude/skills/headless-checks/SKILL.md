---
name: headless-checks
description: Check a change to Eclipse Tokyo by driving the built page in headless Chromium - automatic duels, stills, measurements. Use before saying a change works, and whenever a picture or a number is needed from the running game.
---

# Headless checks

The game is one HTML file with no test suite beyond `npm run check:combat`. A change is checked by opening the **built
page** in headless Chromium (Playwright) and either letting a scripted player fight, taking stills, or reading values out
of the running game. The tools for that live in `tools/checks/`. Each begins with a comment: what it measures, how to call
it. Read that comment before running a tool.

## Setup

```sh
npm install                       # Playwright and the web fonts are devDependencies
npx playwright install chromium
npm run build                     # the tools take the built page as their first argument
mkdir -p out                      # the tools write where they are told; out/ is git-ignored
```

If Playwright lives elsewhere on the machine, set `PLAYWRIGHT_DIR` to its package folder (`tools/lib/pw.mjs` looks there).

Check the readable build while working. Before a release, run the same checks on the minified build
(`npm run build:min`): that is the file people get.

## What to run for which change

| The change touches | Run |
| --- | --- |
| A knight's moves, timing, AI | `soak.mjs <html> <knight> mixed --secs=150` (all three forms, no errors), `pace_probe.mjs`, `parry_probe.mjs` if parry windows could move |
| One move's look | `move_shots.mjs --knight=.. --move=..` then `sheet.py`; `seq.mjs` / `strip.mjs` for feet and turns |
| A pose, a costume, a body | `pose_sheet.mjs`, and the measuring tools: `girth.mjs`, `profile.mjs`, `limb.mjs`, `rig_dims.mjs`, `probe_tip.mjs`, `probe_head.mjs` |
| How much she moves when standing | `motion_probe.mjs`, `idle_amp.mjs` |
| Dynamic Mode, soft-body motion | `dyn_probe.mjs` (travel on / off / on again, and the build in use) |
| Menus, panels, buttons | `uitest.mjs` (real clicks, keys and touches), `layers_test.mjs` (what is drawn over what) |
| The character room (`#custom`; her choices are saved as `gessyoku.sel`) | No probe of its own yet. `tools/film/scenes/dress.mjs` works it through its own chips: a sparse run is a quick look (`node tools/film/film.mjs dist/index.html tools/film/scenes/dress.mjs out/room --ranges=60-700 --every=8 --nosound=1`) |
| The Beta's wardrobe, customiser and studio (their code is still in the page, but in the Alpha no button leads to them) | `default_ui.mjs`, `santa_ui.mjs`, `way_test.mjs`, `flip_test.mjs` |
| On-screen text, languages | `lang_shots.mjs <html> <prefix> <lang>`, `harvest.mjs <html> <lang>`, `splash_shots.mjs` (see the add-translations skill) |
| The title card of a stage or a boss (`hud.card`: how a long name is set in columns) | `card_shots.mjs <html> <prefix> --langs=en,ja --sizes=1920x1080,844x390 [--behind=endless]`: per name the letters of each column, where each starts and ends, the size; `!!` marks a card to look at |
| The ultimate's camera | `ult_shots.mjs` |
| Anything at all | `shot.mjs` (a general screenshot tool with `--eval` and `--steps`), `npm run check:combat` |

`uitest.mjs` was written for the Beta's lobby. On the Alpha, its steps for that lobby's furniture (the daily supply, the
armoury, the signs, the order in which the arrow keys walk the menu) report `not on screen` or another button: 29 of
135 steps on the Alpha's first build. Read those as steps to rewrite for the new lobby, not as bugs. Its pause,
game-over and held-button sections pass as they are, and `layers_test.mjs` runs clean.

Knight keys: `tsubaki`, `shizuru`, `nagi`, `astraya` (Astraea; the key keeps the old spelling), `mikage`.
`soak.mjs` personas: `aggro`, `turtle`, `distant`, `evasive`, `mixed`.

The lobby-touch tools (`repro_touch.mjs`, `dump_touch.mjs`, `seq_touch.mjs`, `diff_dump.py`) were written for one bug hunt
(does touching her in the lobby change the next fight?). Keep them as a pattern for "does A change B" questions: run the
same start with and without A, dump every plain value, diff, and subtract the run-to-run noise.

## Writing a new probe

Copy the top of an existing tool. The traps, all of which have cost time before:

- **The game object is `window.__G`.** The tools alias it (`window.G = window.__G`). Wait for
  `__G.state === 'title' && __G.flow` before touching anything.
- **Answer the Google Fonts request.** The page asks `https://fonts.googleapis.com/` for its fonts; offline, the load
  hangs. Route it: `page.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }))`.
  When the typeface matters (titles, layout), serve the real fonts from `node_modules/@fontsource` the way
  `splash_shots.mjs` does.
- **Language follows the browser on a first visit**, and headless Chromium says `en-US`, so a fresh page is in English.
  Set it before the page loads: `localStorage['gessyoku.lang'] = JSON.stringify('ja')` in an init script
  (`GLANG=ja` does this for `soak.mjs`). Other saved keys: `gessyoku.dynamic`, `gessyoku.tut`, `gessyoku.quality`,
  `gessyoku.sel` (the character room's choices), `gessyoku.look` (the Beta's wardrobe).
- **Launch flags:** `--enable-unsafe-swiftshader --ignore-gpu-blocklist`. WebGL is software-rendered: a 1080p picture
  takes about two seconds. On a two-core machine run one browser at a time.
- **Skip the drawing when only the logic matters:** `G.noRender = true`, and step the game with a fixed `G.fixedDt`.
  `G.dbgHook` is called every frame (hold the knight still with `b.cool`, keep the player alive, drive a bot).
- **Getting into a fight:** `G.flow.enterLobby(true)`, then `G.duels.start('<knight>')`, then wait for
  `G.state === 'play' && G.player.control && !G.cinematic`. The knight is `G.duels.boss` (Mikage, the legacy knight:
  `G.flow.boss` or `G.enemies.find(e => e.duel)`). Her forms are reached the game's own way, by her health
  (below 58 % and 28 %). A move can be set off directly: `b.art.<move>()`.
- **A scripted `.click()` reaches a button that is covered by another panel; a real click does not.** For anything about
  whether a player can press something, use real mouse and touch events (`uitest.mjs` does).
- **Translations:** texts with no wording collect in `window.__i18nMiss`; read it at the end of a run.

## Reporting

These checks give stills and numbers from a software renderer. Report them as that:

- what was run, on which build (readable or minified), and the numbers or what the stills show;
- what was **not** checked — motion as it plays, sound, real GPUs, phones, a native speaker's reading of a translation.

Do not write "works" for something only inferred from the code.
