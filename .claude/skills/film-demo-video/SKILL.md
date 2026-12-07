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
`--w --h --fps --lang=ja|en|zh-Hans|zh-Hant|ko --dynamic=true --quality`.

Needs: the dev dependencies (`npm install`, `npx playwright install chromium`), ffmpeg, Python 3 with numpy (Pillow for
contact sheets), and a built page (`npm run build:min`).

## The pieces

| File | Role |
| --- | --- |
| `film.mjs` | `node tools/film/film.mjs <html> <scene.mjs> <out dir> [options]` → `f00000.jpg …` and `sound.wav` |
| `scenes/*.mjs` | One scene each: what happens, frame by frame |
| `bot.js` | The player during fights (`window.__bot`) |
| `takes.sh` | The list of takes of the current demo, with every setting |
| `plans/demo-en.json` | The cut: which frames of which take, in what order, and the sound layout |
| `assemble.py`, `mixaudio.py` | Plan → mp4 |
| `gif.py`, `plans/gif-en*.json` | Plan → silent looping GIF or animated WebP |
| `fit.py` | A finished video → a copy under a size limit |
| `util/` | `sheet.py` contact sheets; `onsets.py`, `envcmp.py`, `wavcmp.py`, `xcorr.py` compare two takes' sound; `getlook.mjs` saves a look for a scene to start from |

### A scene

```js
export default {
  name: 'my_scene', secs: 6,
  store: { look, lookV: 6 },             // optional: values put in the game's saved settings before the page loads
  async setup(page, api) { … },          // real time, before filming: get the game where the scene starts
  async ready(page, api) { await api.skip(20); },   // on the film's clock, before the first picture
  async frame(page, f, api) { … },       // before each frame f; return 'stop' to end the take here
};
```

`api`: `W H FPS opt`, `wait(ms)`, `skip(n)` (run n frames without filming; the sound's clock runs too),
`cursor(x, y)` (a pointer drawn on the page — the film has no real one), `centre(selector)`, `press(x, y)` (a real click).
Menus are clicked for real, so what the film shows is what a player can do.

The scenes that exist, all set by environment variables (read the top of each file):

- `open.mjs` — title, a press, lobby, duel select, the arena's opening view, the fight until `AFTER` frames after the
  heroine's first cut lands. It stops itself and logs `first cut lands at frame N`.
- `hl.mjs` — one knight's signature move. `KNIGHT`, `PHASE` (0–2, reached by her health as in the game), `MOVE` (a method
  of her art, `summon` for Mikage, `phase` to film the change of form itself, `free`), `DIST`, `CENTER=1` (knight at the
  middle of the arena), `PRE` (frames between the trigger and the first picture), `LEAD` (pictures before the trigger),
  `BOT` (JSON), `STEPS` (change the bot at given frames), `ROLLS`, `STOP_HIT` (end n frames after her cut lands),
  `TRACE=1` (log positions every 6 frames).
- `outfit.mjs` — the wardrobe: `ORDER=knit,leather,santa`, `GAP` frames between outfits, `FIRST`.
- `title.mjs` — the title screen, starting from a saved look (`looks/santa.json`).
- `bgm.mjs` — a duel's music alone, from song time `AT`. `s12.mjs` — an older, longer opening, kept for reference.

### The bot

`bot.js` answers white glints with the guard just after they flash, keeps out of red lanes, rings, fields and crystals
(or rolls through), and cuts when it is safe. Options (`window.__bot.opts`, or `BOT=` for `hl.mjs`): `dist`, `strafe`,
`attack` (0/1), `attackAfter` (seconds into the fight), `react`, `hold` (stand still), `dodge` (0 = never roll), `walk`,
`laneMargin`, `laneWarn`, `laneRoll`, `home`. For a clip that reads well, give the heroine something to do the whole
time: a take where she stands and waits looks dead.

## Making or changing the demo

1. **Look before filming.** Preview a take small and sparse, then make a contact sheet and look at it:
   ```sh
   ONLY=nagi OUT=out/preview FILMOPT="--w=960 --h=540 --every=3" tools/film/takes.sh
   python3 tools/film/util/sheet.py out/preview/hl4_nagi out/nagi.jpg 0 185 6
   ```
   A full-size take costs minutes; a wrong one costs them twice.
2. **Film the takes** (`tools/film/takes.sh`; `ONLY=` for some, `REDO=1` to replace). One browser at a time on a two-core
   machine. The full list is close to an hour.
3. **Read the logs** (`<out>/<take>.log`): the frame count of each take, `first cut lands at frame N`, and any `ERRORS`.
4. **Edit the plan** (`plans/demo-en.json`). Per scene: `frames: [a, b]` (b not included), its sound `file` with
   `start` (seconds into the take, = a/30), `fin`/`fout` fades, `vfade_in`/`vfade_out` picture fades. `beds`: music laid
   under a run of scenes — see below.
5. **Assemble:**
   ```sh
   python3 tools/film/assemble.py tools/film/plans/demo-en.json out/eclipse-tokyo-demo-en.mp4
   ffmpeg -i out/eclipse-tokyo-demo-en.mp4 -vf scale=1280:720:flags=lanczos -c:v libx264 -preset slow -crf 21 -c:a copy -movflags +faststart out/eclipse-tokyo-demo-en-720p.mp4
   ```
   Each scene is encoded once to its own file (same settings), joined with `-c copy`, and the sound is muxed with
   `-c:v copy`. Changing one scene's frames re-encodes only that scene; changing only the sound re-encodes no pictures.
   Loudness is normalised to −15 LUFS, AAC 192 kb/s. Video: x264 `crf 19`, capped at 22 Mb/s (about 2.6 MB per second).
6. **Check the result** with contact sheets across each join, the duration, and the sound's level at the joins.

## A copy that fits an upload limit

`fit.py` re-encodes a finished video to stay under a size (two-pass, at the bitrate the size allows), scaled down if
asked:

```sh
python3 tools/film/assemble.py tools/film/plans/clip-en.json out/clip-en-1080p.mp4
python3 tools/film/fit.py out/clip-en-1080p.mp4 out/clip-en-720p.mp4 --mb=9.5 --h=720
```

The full video kept in the repository (`docs/media/eclipse-tokyo-demo-en-1080p.mp4`) is made the same way, at full size:
`fit.py out/eclipse-tokyo-demo-en.mp4 docs/media/eclipse-tokyo-demo-en-1080p.mp4 --mb=48 --audio=192`. The 1080p master
is 106 MB; GitHub refuses a file over 100 MiB and warns over 50 MiB, so the copy is held to 48 MB (9.3 Mb/s for the
pictures: a little softer than the master in fine texture, close otherwise).

`plans/clip-en.json` (21 s) and `plans/clip-en-short.json` (13 s) are the title plus the five knights, with one piece of
music under everything (the bed starts under the first scene; scenes cut from the middle of a take read their sound
from `start` = first frame / 30). At 720p, 21 s in 9.5 MB leaves about 3.5 Mb/s for the pictures: fine in motion, a
little soft in the darkest scene. Look up the site's current limit, and aim a little under it.

## A silent looping picture (GIF or animated WebP)

A README shows a GIF or an animated WebP moving without a click; it does not play a video file kept in the repository
(only one uploaded through the web editor). `gif.py` reads the same kind of plan (take folder + frame range per scene)
and writes either, by the output's extension.

The moving preview in the README is a WebP at the video's full size:

```sh
python3 tools/film/gif.py tools/film/plans/gif-en.json docs/media/demo-preview.webp --w=1280 --fps=12 --q=45
```

That is 253 pictures, 21 s, 8.8 MB, and takes about three minutes to encode (15 fps at `--q=50` is 11.6 MB). Prefer WebP
whenever the place that shows it accepts it: full colour, and a fraction of a GIF's size. A GIF, for the places that
only take GIFs:

```sh
python3 tools/film/gif.py tools/film/plans/gif-en-short.json out/eclipse-tokyo-demo-short.gif \
  --w=480 --fps=15 --colors=224 --dither=bayer:bayer_scale=5 --pre=hqdn3d=3:2:6:4
```

- **GIFs of this game are heavy.** Measured on the five highlights (21 s, 15 fps): 640 px wide = 31 MB, 480 px = 16–18 MB,
  480 px at 10 fps = 11–12 MB. A GIF meant to be embedded should be short: about 13 s at 480 px and 15 fps is 10 MB.
  The light denoise and a slightly smaller palette each take off roughly a tenth; sword fights at 10 fps look choppy.
- A `--fps` that divides 30 keeps the pictures evenly spaced (15, 10); 12 alternates steps of 2 and 3 pictures.
- **Shortening a cinematic: cut at its own camera cuts.** Find them by the difference between neighbouring frames
  (Nagi's change of form cuts at frames 52, 149 and 180). A range that runs a few frames past a camera cut shows as a
  flash.
- `plans/gif-en.json` keeps the demo's full ranges (21 s); `plans/gif-en-short.json` is the tight one. Both start with
  the `title` take (`ONLY=gif_title tools/film/takes.sh`).
- Check the result by pulling frames back out of the GIF (`ffmpeg -i x.gif -vf "select='not(mod(n,13))',tile=6x3"`),
  and its frame count, size and loop flag. Sites that take GIFs have limits on size and frame count; look them up.

## Sound: one piece of music under several scenes

Cutting between takes cuts their music too, and music that restarts every four seconds is the first thing a viewer
notices. The demo therefore uses **stems**:

- `--stem=sfx` writes only the effects and the place's ambience; `--stem=music` only the music; `--stem=sfxnoamb` effects
  without ambience. `--audioonly=1` renders no pictures (fast).
- The highlights are filmed with `--stem=sfx`, so each has only its own effects.
- The music is the opening's, carried on: run the opening scene again, sound only, with `--stem=music` and
  `STOP_AT=<the opening take's frame count>` and a longer `SECS`. The song's timeline depends only on the frame at which
  the duel was started, so this is the same music at the same place; from `STOP_AT` on, the scene stops the game from
  pulling at the mix (ducking, stings). In the plan, that file is a bed with `offset` = the opening's frames / 30,
  `from` the first highlight `to` the last. `takes.sh` does this for `open_music` and prints the offset.
- A bed starts `xfade` seconds early (a 30 ms overlap, not a click). If the take before it ends with its music ducked by
  the game, bring the bed up from that level with `"rise": [seconds, level]`.

Film a highlight's effects **in the same run as its pictures**. A second run of the same scene with the same seed is not
guaranteed to play out the same (Nagi's and Astraea's takes repeated exactly; Tsubaki's and Shizuru's did not), and
effects from a different fight will not match the blades on screen. For the same reason, do not plan on splicing pictures
from two runs of one scene.

## Traps

- **Frame numbers in the plan belong to the takes they were read from.** After filming a take again, read its log and
  update the plan (`frames`, `start`, and the bed `offset` if the opening's length changed).
- **`api.skip()` must advance the sound's clock** (it does: `A.vt`). When it did not, every sound from the run-up landed
  on the first frame of the take.
- **At small preview sizes a button can be off-screen.** The scenes then click it by script and log
  `(off screen, clicked by script)`; at full size it is a real click.
- **Mikage** is the legacy knight: she is started through the old flow and her object is `G.flow.boss`. `hl.mjs` handles
  it; a new scene must too.
- **The title logo follows the language** (`--lang`): English shows ECLIPSE TOKYO.
- **Sizes for social sites change;** check the site's current limits before choosing a size and length, and keep a 720p
  copy.

## What to tell the user

You have looked at stills and numbers, not at the video playing, and you have not heard it. Say so. List what you did
check (contact sheets, frame counts, join levels, logs free of errors) and ask them to watch the joins and listen to the
music carrying across the cuts.
