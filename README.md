<h1 align="center">Eclipse Tokyo (月蝕トーキョー)</h1>

<p align="center">
    <b>A 3D sword-action game in one HTML file</b><br>
    (every character, city, motion and sound is written in code: no asset files)
</p>

<p align="center">
    <b>🌙 Opus 5.6: plays in your browser, nothing to install 🌙</b>
</p>

<p align="center">
    <a href="https://claude.ai/artifact/67DNDN2VTnVJnSBueRRadS">
      <img alt="Play the browser edition (Opus 5.6)" src="https://img.shields.io/badge/%E2%96%B6%20Play-Opus%205.6-d9ff58.svg">
    </a>
    <a href="https://opengame.io/g/f63x59wciq">
      <img alt="Play the OpenGame Edition" src="https://img.shields.io/badge/%E2%96%B6%20Play-OpenGame%20Edition-c7b6ff.svg">
    </a>
    <a href="docs/media/eclipse-tokyo-astra-main-1080p.mp4?raw=true">
      <img alt="Download the main video with sound" src="https://img.shields.io/badge/%F0%9F%8E%A5%20Video-with%20sound-b31b1b.svg">
    </a>
    <a href="README.ja.md">
      <img alt="README in Japanese" src="https://img.shields.io/badge/%F0%9F%8C%90%20README-%E6%97%A5%E6%9C%AC%E8%AA%9E-blue.svg">
    </a>
</p>

<div align="center">
  <table>
    <tr>
      <td width="829">
        <video src="https://github.com/user-attachments/assets/c7755b25-5a8e-4bac-9e72-094cfb582abd"></video>
      </td>
    </tr>
  </table>
</div>

<p align="center">
  <sub>Preview, filmed in the Astra 6.3 edition. <a href="docs/media/eclipse-tokyo-astra-main-1080p.mp4?raw=true">Download the main video with sound</a> (1080p mp4, 36 s, 47 MB)</sub>
</p>

The moon goes dark, and Kaguya draws her blade. Tokyo is locked down by the Lunar Empire: cut your way from rainy
Shibuya up the Pillar of Heaven, or go straight to a duel with one of five knights. The whole game is one HTML file of
under 8 MB with three.js r128 inside it. It was first built with Claude Fable 5.2 and remade by GPT-6.3 Astra. In this
edition, Claude Opus 5.6 rebuilt Lunar Tide.

## 🌙 Four editions

| Edition | Play | Source |
| --- | --- | --- |
| **Opus 5.6** (the latest browser edition): Claude Opus 5.6 rebuilt Lunar Tide as five lessons and a bout with Mikage | [Play in your browser](https://claude.ai/artifact/67DNDN2VTnVJnSBueRRadS) | [`20261227-claude-opus-5.6`](https://github.com/shim0114/eclipse-tokyo/tree/20261227-claude-opus-5.6) · [change log in Japanese](notes/SESSION_CHANGES_ALPHA.md) |
| **OpenGame Edition** (1.1): the edition published on OpenGame, entered in its Game Jam #1. It has the new Lunar Tide too | [Play on OpenGame](https://opengame.io/g/f63x59wciq) | [`opengame-edition`](https://github.com/shim0114/eclipse-tokyo/tree/opengame-edition) |
| **Astra 6.3**: the remake by GPT-6.3 Astra (characters, city, the timing of combat, the eclipse that opens the ultimate) | — | [`20261214-gpt-6.3-astra`](https://github.com/shim0114/eclipse-tokyo/tree/20261214-gpt-6.3-astra) · [its last revision, 46](https://github.com/shim0114/eclipse-tokyo/tree/ef64cd829fdd1b7c3f934d0f0c70491359466d5c) · [notes in Japanese](notes/ASTRA_6_3.md) |
| **Fable 5.2** (Alpha 16): the original, by Claude Fable 5.2 | — | [`20261212-claude-fable-5.2`](https://github.com/shim0114/eclipse-tokyo/tree/20261212-claude-fable-5.2) |

## ⚔️ Actions

<div align="center">
  <table>
    <tr>
      <td width="749">
        <video src="https://github.com/user-attachments/assets/6dc0d4de-8d0f-44b4-ad5b-27a66a7e4470"></video>
      </td>
    </tr>
  </table>
</div>

Slash, charged slash, dodge, parry, bullet return, Hazy Flash, ultimate. **A white glint can be parried. Red cannot be
blocked: move.** Dodge at the last instant and time slows. The story opens with this training.

| Move | Slash | Guard / parry | Dodge | Hazy Flash | Ultimate |
| --- | --- | --- | --- | --- | --- |
| WASD | J | K | Space | E | Q |

Touch controls and gamepads work too.

[Download the full video with sound](docs/media/eclipse-tokyo-astra-moves-1080p.mp4?raw=true) (1080p mp4, 28 s, 47 MB)

## 🗺 Four ways to play


<div align="center">
  <table>
    <tr>
      <td width="749">
        <video src="https://github.com/user-attachments/assets/93999756-ff10-4622-a6bd-07e51a068491"></video>
      </td>
    </tr>
  </table>
</div>

- **Story**: six acts. Shibuya, Akihabara, Asakusa, Tokyo Tower, the Pillar of Heaven, the Sea of Tranquility.
- **Lunar Tide**: the quick start and the tutorial. Learn to slash, parry, send bullets back and dodge, one step at a time
  on Tokyo Bay, then cross blades with Mikage.
- **Endless**: wave after wave through the wards, until you fall.
- **1 vs 1**: duel one of five knights. Each has three forms.

[Download the full video with sound](docs/media/eclipse-tokyo-astra-modes-1080p.mp4?raw=true) (1080p mp4, 47 s, 47 MB)

## 👘 Dress-up

<div align="center">
  <table>
    <tr>
      <td width="749">
        <video src="https://github.com/user-attachments/assets/64e087bc-c396-44bf-b472-4af85faeab21"></video>
      </td>
    </tr>
  </table>
</div>

Eleven outfits (one of them seasonal), four suit colors, two haircuts, 15 hair colors, 17 eye colors, seven blade
lights. Turn her round. Touch her, and she answers.

[Download the full video with sound](docs/media/eclipse-tokyo-astra-dressup-1080p.mp4?raw=true) (1080p mp4, 27 s, 19 MB)

## Build

Node 22 or later.

```sh
npm ci --omit=dev
npm run build        # dist/index.html, readable
npm run build:min    # dist/index.html, minified: the file that is published
```

Open the file. It needs no server. `npm run pages` also refreshes the copy in `docs/`; neither command deploys the
hosted game.

## What is where

| Path | What it is |
| --- | --- |
| `src/` | The game: `char/` characters and animation, `game/` combat, modes and sound, `world/` stages, `fx/` effects |
| `tools/checks/`, `tools/check-*.mjs` | Headless probes: stills, measurements, automatic fights |
| `tools/film/` | Films the game frame by frame, with its sound |
| `tools/render/`, `tools/blender/` | Offscreen rendering checks (Linux) and the scripts that generate meshes |
| `tools/i18n/` | The translation sheets and their build script (Python with `opencc-python-reimplemented`) |
| `docs/` | The built game (`index.html`) and the videos (`media/`) |
| `notes/` | Change log and design notes, in Japanese |

The game speaks 日本語, English, 简体中文, 繁體中文 and 한국어. The translations were written by machine.

## Earlier editions

- GPT-6.3 Astra: its [README, source and videos](https://github.com/shim0114/eclipse-tokyo/tree/20261214-gpt-6.3-astra).
- Fable 5.2 (Alpha 16), the original, and the Beta before it: their
  [README, source and videos](https://github.com/shim0114/eclipse-tokyo/tree/20261212-claude-fable-5.2).

## Credits and licence

- three.js r128: MIT, © three.js authors (`vendor/three.min.js`).
- Fonts (SIL Open Font License), all inside the page (`vendor/fonts/`, with their licences): Chakra Petch, Dela Gothic
  One, Yuji Boku, Zen Antique and Zen Kaku Gothic New.
- esbuild (build), Playwright and Fontsource (checks and filming).

Characters, designs, code and music in this repository are original to this project. No licence has been chosen for them
yet: until a `LICENSE` file is added, all rights are reserved.
