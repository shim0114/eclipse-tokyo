# ECLIPSE TOKYO — OpenGame Edition

**[Play on OpenGame](https://opengame.io/g/f63x59wciq)** · [日本語](README.ja.md) · [Main edition](https://github.com/shim0114/eclipse-tokyo/tree/main)

Version 1.1 · Updated December 27, 2026 (first released December 17) · [Game Jam #1](https://opengame.io/jam/1)

Start with **Lunar Tide**, the quick start and tutorial on Tokyo Bay. Learn to slash, parry, send bullets back and dodge, one step at a time, then cross blades with Mikage. Parry the white flash and dodge red strikes at the last moment to slow time. The six-act story follows Kaguya from Shibuya to the Moon.

Play on a desktop or laptop with 3D graphics. The game supports keyboard and mouse or a controller.

## Play the archived release

[Download the OpenGame Edition ZIP](https://github.com/shim0114/eclipse-tokyo/archive/refs/heads/opengame-edition.zip), extract it, and open [index.html](index.html) in a desktop browser with WebGL enabled. Select **Lunar Tide** for a quick start. No build step is required. The archive is version 1.0. Play 1.1 on OpenGame, or build it as described below.

This branch preserves [OpenGame version 1.0](https://opengame.io/g/f63x59wciq#updates) from before the voice tests. It includes the original music and sound effects. The game is a single HTML file recovered from the published release. Only the two scripts OpenGame injects when serving it were removed. The original upload ZIP and the exact source commit remain unverified.

## Develop the OpenGame Edition

The editable [source](src/) was restored by comparing [site revision 46](https://github.com/shim0114/eclipse-tokyo/tree/a236841780b80381367b7d7c5f99690ae47a9b9f) with the published game. The minified build of the [restored source](https://github.com/shim0114/eclipse-tokyo/tree/779b8815e42f9d6ffa704ffab840578f7104dbe1) matches all 7,836,502 bytes of the archive.

`src/` holds the live version, **1.1**. **Lunar Tide** became five steps that each teach one move, followed by a bout with Mikage. Section 4 of the [change log](notes/SESSION_CHANGES_ALPHA.md) lists the changes and the checks (in Japanese).

Use Node.js 24. If you have already extracted the ZIP, run the last two commands from its root directory.

```sh
git clone --single-branch --branch opengame-edition https://github.com/shim0114/eclipse-tokyo.git
cd eclipse-tokyo
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). Save your changes and refresh the browser to rebuild. The build writes to `dist/index.html` and leaves the archived `index.html` at the repository root untouched.

| Area | Files |
| --- | --- |
| Main loop and interface | [src/main.js](src/main.js) · [src/index.html](src/index.html) |
| Combat and Lunar Tide | [player.js](src/game/player.js) · [moon_run.js](src/game/moon_run.js) · [moon_lessons.js](src/game/moon_lessons.js) · [moon_rewind.js](src/game/moon_rewind.js) · [skirmish.js](src/game/skirmish.js) |
| Characters, stages and effects | [src/char/](src/char/) · [src/world/](src/world/) · [src/fx/](src/fx/) |
| Music and sound effects | [audio_songs.js](src/game/audio_songs.js) · [audio_sfx.js](src/game/audio_sfx.js) · [audio.js](src/game/audio.js) |
| OpenGame pause, mute and fullscreen | [opengame.js](src/game/opengame.js) |
| Inaba on the loading screen | [loading-art.mjs](tools/loading-art.mjs) · [loading.css](src/game/loading.css) |

- `npm run build` produces a readable build. Use `npm run build:min` for the minified game or `npm run build:all` to include a character preview in `dist/preview.html`.
- `npm test` runs checks for combat, languages, audio settings and other systems.
- `npm run verify:release` builds the minified game, checks the archive's SHA-256 and compares the two files byte for byte. It reports a mismatch for version 1.1. To compare with 1.0, check out the [restored source](https://github.com/shim0114/eclipse-tokyo/tree/779b8815e42f9d6ffa704ffab840578f7104dbe1).
- `opengame.json` configures the OpenGame CLI, so `opengame deploy .` uploads the minified build in `dist/`. Section 4 of the [change log](notes/SESSION_CHANGES_ALPHA.md) has the steps (in Japanese).

Only translation edits require Python 3 with `opencc-python-reimplemented==0.1.7`. Update the [translation sheet](tools/i18n/translations.tsv) and run `npm run i18n` to regenerate the dictionary and list potential missing entries.

## Related source snapshots

Both site revisions below still have the five-wave encounter of 1.0. Their builds differ from the OpenGame release.

| Site revision | Loading screen | Source |
| --- | --- | --- |
| 45 | A runner crosses the bay skyline | [Browse](https://github.com/shim0114/eclipse-tokyo/tree/10b4dd906c79b07ebee5a6b3a2dbc68b63bfe0b6) · [ZIP](https://github.com/shim0114/eclipse-tokyo/archive/10b4dd906c79b07ebee5a6b3a2dbc68b63bfe0b6.zip) |
| 46 | Inaba hovers along the progress bar and winks | [Browse](https://github.com/shim0114/eclipse-tokyo/tree/a236841780b80381367b7d7c5f99690ae47a9b9f) · [ZIP](https://github.com/shim0114/eclipse-tokyo/archive/a236841780b80381367b7d7c5f99690ae47a9b9f.zip) |

[Compare 45 and 46](https://github.com/shim0114/eclipse-tokyo/compare/10b4dd906c79b07ebee5a6b3a2dbc68b63bfe0b6...a236841780b80381367b7d7c5f99690ae47a9b9f) · [Release and reference checksums](notes/SESSION_CHANGES_ALPHA.md)
