---
name: film-demo-video
description: Film Eclipse Tokyo into a video with sound - a demo reel, a trailer cut, or one move as a clip. Use when asked for a video of the game, to re-cut or shorten the demo, or to capture a scene in a given language or resolution.
---

# Filming the game

## Why it is done frame by frame

Headless WebGL is software-rendered: one 1080p picture takes about two seconds. A screen recording would be a slideshow.
So the film kit (`tools/film/`) takes over time itself:

- `clock.js` (an init script) replaces the page's clock. Timers, animation frames, `performance.now` and CSS animations
  and transitions move only when the film says so.
- `film.mjs` advances the page by exactly one frame (1/30 s), saves the picture as a JPEG (quality 92), and repeats.
  However slow the renderer, the result plays at 30 fps.
- Sound: the game's own audio engine is started on an `OfflineAudioContext` (48 kHz) and driven by the same clock. At the
  end it is rendered to `sound.wav`, exactly as long as the pictures.
- `Math.random` is seeded when filming starts (`SEED=` or `--seed=`).
- The page's Google Fonts are answered from local copies (`node_modules/@fontsource`), so the typefaces are the real ones.

Defaults of `film.mjs`: 1920x1080, 30 fps, English, **Dynamic Mode off**, quality high. Change with
`--w --h --fps --lang=ja|en|zh-Hans|zh-Hant|ko --dynamic=true --quality`. `--ranges=a-b,c-d` takes pictures of those
frames only (the rest of a long take runs unseen, with its sound); `--resume=1` carries on a take that was cut short.

Needs: the dev dependencies (`npm install`, `npx playwright install chromium`), ffmpeg, Python 3 with numpy (Pillow for
contact sheets), and a built page (`npm run build:min`).

## The pieces

| File | Role |
| --- | --- |
| `film.mjs` | `node tools/film/film.mjs <html> <scene.mjs> <out dir> [options]` → `f00000.jpg …` and `sound.wav` |
| `scenes/*.mjs` | One scene each: what happens, frame by frame |
| `bot.js` | The player during fights (`window.__bot`) |
| `takes.sh` | The list of takes of the current films, with every setting |
| `plans/demo-en.json` | The trailer's cut: which frames of which take, in what order, and the sound layout |
| `plans/moves-en.json`, `modes-en.json`, `dress-en.json` | The cuts of the other three films (the moves, the three modes, the character room) |
| `assemble.py`, `mixaudio.py` | Plan → mp4 |
| `captions.py` | A scene's `caption` (and `sub`) in a plan → a label burnt into its pictures |
| `gif.py`, `plans/gif-*.json`, `modes-gif-en.json` | Plan → silent looping GIF or animated WebP |
| `fit.py` | A finished video → a copy under a size limit |
| `util/` | `sheet.py` contact sheets; `onsets.py`, `envcmp.py`, `wavcmp.py`, `xcorr.py` compare two takes' sound |

### A scene

```js
export default {
  name: 'my_scene', secs: 6,
  store: { sel, selV: 2 },               // optional: values put in the game's saved settings before the page loads
  async setup(page, api) { … },          // real time, before filming: get the game where the scene starts
  async ready(page, api) { await api.skip(20); },   // on the film's clock, before the first picture
  async frame(page, f, api) { … },       // before each frame f; return 'stop' to end the take here
};
```

`api`: `W H FPS opt`, `wait(ms)`, `skip(n)` (run n frames without filming; the sound's clock runs too),
`cursor(x, y)` (a pointer drawn on the page — the film has no real one), `centre(selector)`, `press(x, y)` (a real click),
`freezeMix()` (from now on nothing in the game pulls at the music: for a music-only run).
Menus are clicked for real, so what the film shows is what a player can do.

The scenes that exist, all set by environment variables (read the top of each file):

- `open.mjs` — title, a press, lobby, duel select, the arena's opening view, the fight until `AFTER` frames after the
  heroine's first cut lands. It stops itself and logs `first cut lands at frame N`.
- `hl.mjs` — one knight's signature move. `KNIGHT`, `PHASE` (0–2, reached by her health as in the game), `MOVE` (a method
  of her art, `summon` for Mikage, `phase` to film the change of form itself, `free`), `DIST`, `CENTER=1` (knight at the
  middle of the arena), `PRE` (frames between the trigger and the first picture), `LEAD` (pictures before the trigger),
  `BOT` (JSON), `STEPS` (change the bot at given frames), `ROLLS`, `HOLDS` (the cut button held for n frames: a charged
  cut), `THEN` (a second move, set off on the frame the first is over, with `THEN_BOT` and `THEN_STEPS`), `STOP_HIT` (end
  n frames after her cut lands), `TRACE=1` (log positions every 6 frames).
- `train.mjs` — the game's own training, all ten lessons, played by a scripted hand. It logs `lesson n at frame …` and
  `now-cue`; `BEAT` and `NOW` are the pauses that let a card and a cue be read.
- `act.mjs` — a stretch of the story: `ACT`, `FROM` (unset = the act's arrival, `w0`…, `boss`), the game's autopilot on
  the street (`AUTO`, `GOD`), `SKIP`.
- `mode.mjs` — from the lobby into a mode with the pointer: `MODE=story` (the Story panel), `endless`
  (`ENDLESS='{"ward":2,"i":3}'` starts the night at a later ward and wave), `duel` (`VISIT` = the knights the pointer
  visits; the last is fought).
- `dress.mjs` — the character room: `STEPS` is the list of what the pointer does (chips as `row:value`, buttons by
  selector, `turn:1`, `touch:head`), `GAP` frames per step.
- `title.mjs` — the title screen; `SEL` (JSON) is what she wears on it.
- `bgm.mjs` — a duel's music alone, from song time `AT`. `s12.mjs` — an older, longer opening, kept for reference.
- `MIX_FREEZE=<frame>` (act, train, mode): from that frame the music is left alone — for the music-only run of a take.

### The bot

`bot.js` answers white glints with the guard just after they flash, keeps out of red lanes, rings, fields and crystals
(or rolls through), and cuts when it is safe. Options (`window.__bot.opts`, or `BOT=` for `hl.mjs`): `dist`, `strafe`,
`attack` (0/1), `attackAfter` (seconds into the fight), `react`, `hold` (stand still), `dodge` (0 = never roll), `walk`,
`laneMargin`, `laneWarn`, `laneRoll`, `home`; `window.__bot.hold = n` keeps the cut button down for n frames. For a clip
that reads well, give the heroine something to do the whole time: a take where she stands and waits looks dead.

## Making or changing a film

There are four films, one plan each: the trailer (`plans/demo-en.json`), the moves (`moves-en.json`), the three modes
(`modes-en.json`) and the character room (`dress-en.json`).

1. **Look before filming.** Preview a take small and sparse, then make a contact sheet and look at it:
   ```sh
   ONLY=nagi OUT=out/preview FILMOPT="--w=960 --h=540 --every=3" tools/film/takes.sh
   python3 tools/film/util/sheet.py out/preview/hl4_nagi out/nagi.jpg 0 185 6
   ```
   A full-size take costs minutes; a wrong one costs them twice. A long take is filmed only where the cut uses it
   (`--ranges`, set in `takes.sh`): preview all of it first (`RANGES=0`), read the frames off the log and the sheet, then
   set the ranges, with twenty frames to spare on each side.
2. **Film the takes** (`tools/film/takes.sh`; `ONLY=` a take, or a film: `trailer`, `moves`, `modes`, `dress`; `REDO=1`
   to replace). The whole list is about 5,300 pictures: two and a half hours one take at a time (1.6 s a picture).
   Two takes side by side on two cores take about 2.3 s a picture each, which saves little; a third browser ran an
   8 GB machine out of memory.
3. **Read the logs** (`<out>/<take>.log`): the frame count of each take, `first cut lands at frame N`,
   `lesson n at frame …  (picture p)`, and any `ERRORS`.
4. **Edit the plan.** Per scene: `frames: [a, b]` (b not included), its sound `file` with `start` (seconds into the
   take, = a/30), `fin`/`fout` fades, `vfade_in`/`vfade_out` picture fades, and optionally `caption` and `sub` (a label
   burnt into that scene's pictures). `beds`: music laid under a run of scenes — see below. Two scenes whose ranges touch
   (`[372, 432]` then `[432, 560]`) join without a seam: that is how a caption comes on in the middle of a shot.
   `python3 tools/film/util/cuts.py <plan> out/cuts.jpg` shows the first, middle and last picture of every scene.
5. **Assemble:**
   ```sh
   python3 tools/film/assemble.py tools/film/plans/demo-en.json out/eclipse-tokyo-alpha-trailer-1080p.mp4
   ```
   Each scene is encoded once to its own file (same settings), joined with `-c copy`, and the sound is muxed with
   `-c:v copy`. Changing one scene's frames re-encodes only that scene; changing only the sound re-encodes no pictures.
   A scene whose take was filmed again is re-encoded too (its file in `<out>.work/` is older than the take's pictures).
   Loudness is normalised to −15 LUFS, AAC 192 kb/s. Video: x264 `crf 19` with a 22 Mb/s rate limit, which a scene of
   a few seconds can still exceed. This game's rain, grain and glow are costly: count on 2.6 to 3.5 MB per second (the
   character room, mostly still, 1.9).
6. **Check the result**: stills pulled back out of the mp4 on both sides of every join
   (`ffmpeg -ss <t> -i x.mp4 -frames:v 1 …`: put `-ss` before `-i`), the duration, the loudness
   (`-af ebur128`), and the sound's level in the half second before and after each join.

## The copies that are kept and shown

A master is too large to keep: the trailer (42 s) is 114 MB, the modes film (50 s) 129 MB, the moves (27 s) 95 MB.
GitHub refuses a file over 100 MiB and warns over 50 MiB. `fit.py` re-encodes a finished video to stay under a size
(two-pass, at the bitrate the size allows), scaled down if asked:

```sh
python3 tools/film/fit.py out/eclipse-tokyo-alpha-trailer-1080p.mp4 docs/media/eclipse-tokyo-alpha-trailer-1080p.mp4 --mb=48 --audio=192
python3 tools/film/fit.py out/eclipse-tokyo-alpha-trailer-1080p.mp4 out/trailer-720p.mp4 --mb=9.5 --h=720
```

At 48 MB the trailer keeps 8.8 Mb/s for its pictures, the modes film 7.4 Mb/s and the moves 13.8 Mb/s: a little softer
than the master in fine texture, close otherwise. The character room (25 s, 46 MB) is kept as assembled. A copy for a
site's upload box has to be far smaller: look up the site's current limit and aim a little under it. At 9.5 MB and
720p the four films are left with 1.3 to 2.9 Mb/s for their pictures: the lettering and the figures hold, the rain and
the grain go soft, most of all in the longest film.

## A silent looping picture (GIF or animated WebP)

A README shows a GIF or an animated WebP moving without a click; it does not play a video file kept in the repository
(only one uploaded through the web editor). `gif.py` reads the same kind of plan (take folder + frame range per scene,
captions included; `--captions=0` leaves them out) and writes either, by the output's extension.

```sh
python3 tools/film/gif.py tools/film/plans/gif-en.json docs/media/trailer.webp --w=960 --fps=15 --q=45
```

That is the picture at the top of the README: the title and the five knights, 407 pictures, 27 s, 8.3 MB, a few
minutes to encode. The other three films' pictures are made the same way, from their own plans (`moves-en.json`,
`dress-en.json`; `modes-gif-en.json` is the modes film cut shorter): the moves at 720 px and `--q=40` (328 pictures,
27 s, 7.8 MB), the modes at 800 px and `--q=40` (426 pictures, 36 s, 7.8 MB), the character room at 800 px (301
pictures, 25 s, 3.7 MB). Wet streets cost the most: the moves at 800 px and `--q=45` were 10.2 MB, the whole modes film
12.5 MB. Prefer WebP whenever the place that shows it accepts it: full colour, and a fraction of a GIF's size. Every
one of them is loaded by everybody who opens the page, so add them up (28 MB here). Do not begin a range inside a fade
from black: a lossy animated WebP shows those pictures as blocks.

A GIF, for the places that only take GIFs:

```sh
python3 tools/film/gif.py tools/film/plans/gif-en-short.json out/eclipse_tokyo.gif \
  --w=400 --fps=12 --colors=224 --dither=bayer:bayer_scale=5 --pre=hqdn3d=3:2:6:4
```

- **GIFs of this game are heavy.** The 13 s teaser (158 pictures at 12 fps) is 5.6 MB at 400 px wide and 7.8 MB at
  480 px; the five highlights at 640 px and 15 fps were 31 MB. The light denoise and a slightly smaller palette each
  take off roughly a tenth; sword fights at 10 fps look choppy.
- A GIF's frame time is a whole number of hundredths of a second: `--fps=12` is written as 80 ms a picture and plays
  4 % fast. 10, 20 and 25 are exact. A `--fps` that divides 30 keeps the pictures evenly spaced (15, 10); 12 alternates
  steps of 2 and 3 pictures.
- **Shortening a cinematic: cut at its own camera cuts.** Find them by the difference between neighbouring frames
  (Nagi's change of form cuts at frames 52, 149 and 180). A range that runs a few frames past a camera cut shows as a
  flash.
- `plans/gif-en.json` keeps the trailer's ranges for the five knights; `plans/gif-en-short.json` is the tight one. Both
  start with the `title` take (`ONLY=gif_title tools/film/takes.sh`).
- Check the result by pulling frames back out (Pillow reads both: `Image.open(x).n_frames`, `seek(i)`), and its frame
  count, size and loop flag. Sites that take GIFs have limits on size and frame count; look them up.

## Sound: one piece of music under a whole film

Cutting between takes cuts their music too, and music that restarts every four seconds is the first thing a viewer
notices. A film that is cut from several takes therefore uses **stems**:

- `--stem=sfx` writes only the effects and the place's ambience; `--stem=music` only the music; `--stem=sfxnoamb` effects
  without ambience. `--audioonly=1` renders no pictures (a minute for a take that needs twenty with them).
- Every take that is cut up is filmed with `--stem=sfx`, so each scene has only its own effects.
- The music is one **bed** from a music-only run of the film's first take, carried on past that take's end (a longer
  `SECS`): the same scene, the same seed, so the music is the game's own, at the place the pictures are.
  - The trailer: `open_music` runs the opening again with `KEEP_TITLE=1` (the title's piece stays through the lobby and
    the duel select, where the game would go over to its menu piece) and `STOP_AT=<the opening take's frame count>` (from
    there nothing pulls at the mix: no ducking, no stings). The bed lies under the whole film from `offset` 0, and the
    music changes once: when the duel begins.
  - The modes film: `shibuya_music` is the Shibuya take's music with `MIX_FREEZE` set after the street's piece has come
    in. The game changes from the arrival's quiet piece to the street's as the act's card appears (12.4 s into the
    take): `offset` = 12.4 − the card's place in the film, so the change falls on the card in the film too.
  - The moves: `train_music`, the training's quiet piece with the mix frozen early.
- A bed starts `xfade` seconds early (a 30 ms overlap, not a click) where its file reaches back that far. If the take
  before it ends with its music ducked by the game, bring the bed up from that level with `"rise": [seconds, level]`.
- A take that is used whole (the character room) keeps its own full mix: no stems, no bed.

Film a scene's effects **in the same run as its pictures**. A second run of the same scene with the same seed is not
guaranteed to play out the same, and effects from a different fight will not match the blades on screen. For the same
reason, do not plan on splicing pictures from two runs of one scene.

## Traps

- **Frame numbers in the plan belong to the takes they were read from.** After filming a take again, read its log and
  update the plan (`frames`, `start`, and a bed's `offset`).
- **No two runs are the same, picture for picture.** The rain, the grain and the idle sway differ every time, a duel
  plays out differently (the opening's first cut landed at frame 381, 389 and 395 in three runs), and even the scripted
  training moved: in one run its second lesson ended four frames later, and every lesson after it with it. Read the
  frames off the log of the take that is in the cut.
- **`--resume=1` carries a take on only when it can prove it is the same run**: for a take in ranges, the last picture
  before the gap must come out nearly the same again. When it does not, `takes.sh` films the take from the start — a
  long take interrupted late is lost. Keep takes short enough that this does not hurt.
- **Do not rebuild `dist/` while takes are being filmed.** Every take loads the page when it starts.
- **Menus are entered on the film's clock** (`ready()`, then `api.skip`). The title screen is put away by a timer of
  its own; entered in real time on a busy machine, that timer had not run when filming began, and the title screen lay
  over the whole take (it happened to the story menu and to the training). Look at a take's first picture before
  letting a long one run: a first range `0-3` costs nothing.
- **`api.skip()` must advance the sound's clock** (it does: `A.vt`). When it did not, every sound from the run-up landed
  on the first frame of the take.
- **At small preview sizes a button can be off-screen.** The scenes then click it by script and log
  `(off screen, clicked by script)`; at full size it is a real click.
- **A caption needs a free corner.** The default place (lower left, over the heroine's health bar) is taken in a duel's
  opening view by the arena's own card: leave that scene without a caption, or give it its own `caption_at`.
- **Mikage** is the legacy knight: she is started through the old flow and her object is `G.flow.boss`. `hl.mjs` handles
  it; a new scene must too.
- **The title logo follows the language** (`--lang`): English shows ECLIPSE TOKYO.
- **Sizes for social sites change;** check the site's current limits before choosing a size and length.

## What to tell the user

You have looked at stills and numbers, not at the video playing, and you have not heard it. Say so. List what you did
check (contact sheets, frame counts, join levels, logs free of errors) and ask them to watch the joins and listen to the
music carrying across the cuts.
