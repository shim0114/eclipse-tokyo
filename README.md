<h1 align="center">Eclipse Tokyo (月蝕トーキョー)</h1>

<p align="center">
    <b>A 3D sword-action game in one HTML file</b><br>
    (every character, city, motion and sound is written in code: no asset files)
</p>

<p align="center">
    <b>🌙 Alpha: plays in your browser, nothing to install 🌙</b>
</p>

<p align="center">
    <a href="https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL">
      <img alt="Play the Alpha" src="https://img.shields.io/badge/%E2%96%B6%20Play-Alpha-d9ff58.svg">
    </a>
    <a href="docs/media/eclipse-tokyo-alpha-trailer-1080p.mp4?raw=true">
      <img alt="Download the trailer with sound" src="https://img.shields.io/badge/%F0%9F%8E%A5%20Trailer-with%20sound-b31b1b.svg">
    </a>
    <a href="#-made-with-claude-the-skills-are-here">
      <img alt="Claude skills in this repository" src="https://img.shields.io/badge/%F0%9F%9B%A0%20Claude%20Skills-4%20included-8a63d2.svg">
    </a>
    <a href="README.ja.md">
      <img alt="README in Japanese" src="https://img.shields.io/badge/%F0%9F%8C%90%20README-%E6%97%A5%E6%9C%AC%E8%AA%9E-blue.svg">
    </a>
    <a href="https://claude.ai/artifact/CyjqtkvLjsEodbUcUfVP6B">
      <img alt="Play the Beta, the earlier version" src="https://img.shields.io/badge/Beta-earlier%20version-lightgrey.svg">
    </a>
</p>

<p align="center">
  <a href="https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL">
    <img src="docs/media/trailer.webp" alt="The title screen, then a duel with each of the five knights" width="800">
  </a>
</p>

<p align="center">
  <sub>Silent preview. <a href="docs/media/eclipse-tokyo-alpha-trailer-1080p.mp4?raw=true">Download the trailer with sound</a> (1080p mp4, 42 s, 47 MB)</sub>
</p>

Tokyo is locked down by the Lunar Empire. As Kaguya, cut your way from rainy Shibuya to the Pillar of Heaven, or duel
five knights one on one. The whole game is one HTML file of about 3 MB on three.js r128, made by vibe-coding with
Claude.

## 🛠 Made with Claude: the skills are here

Claude writes this game by following four skills. They are in [`.claude/skills/`](.claude/skills/), with the project's
rules in [`CLAUDE.md`](CLAUDE.md). Use them as they are, or as a pattern for your own game.

| Skill | What it does |
| --- | --- |
| [`headless-checks`](.claude/skills/headless-checks/SKILL.md) | Checks a change on the built page: stills, measurements, automatic fights |
| [`add-translations`](.claude/skills/add-translations/SKILL.md) | Adds or changes on-screen text in five languages |
| [`film-demo-video`](.claude/skills/film-demo-video/SKILL.md) | Films the game into a video with sound: every video on this page |
| [`release-edition`](.claude/skills/release-edition/SKILL.md) | Build, test, change log, publish |

## ⚔️ Actions

<p align="center">
  <img src="docs/media/moves.webp" alt="The training: slash, charged slash, dodge, parry, bullet return, Hazy Flash, ultimate" width="720">
</p>

Slash, charged slash, dodge, parry, bullet return, Hazy Flash, ultimate. **A white glint can be parried. Red cannot be
blocked: move.** Dodge at the last instant and time slows. The story opens with this training.

[Download the full video with sound](docs/media/eclipse-tokyo-alpha-moves-1080p.mp4?raw=true) (1080p mp4, 27 s, 47 MB)

## 🗺 Three ways to play

<p align="center">
  <img src="docs/media/modes.webp" alt="Story in Shibuya, Endless in Asakusa, a 1 vs 1 duel" width="720">
</p>

- **Story**: five acts across Tokyo. Shibuya, Akihabara, Asakusa, Tokyo Tower, the Pillar of Heaven.
- **Endless**: wave after wave through the same five wards, until you fall.
- **1 vs 1**: duel one of five knights. Each has three forms.

[Download the full video with sound](docs/media/eclipse-tokyo-alpha-modes-1080p.mp4?raw=true) (1080p mp4, 52 s, 46 MB)

## 👘 Dress-up

<p align="center">
  <img src="docs/media/dressup.webp" alt="The character room: outfits, hair, eyes and the blade's light" width="720">
</p>

Ten outfits (one of them seasonal), four suit colours, two haircuts, 15 hair colours, 17 eye colours, seven blade
lights. Turn her round. Touch her and she answers.

[Download the full video with sound](docs/media/eclipse-tokyo-alpha-dressup-1080p.mp4?raw=true) (1080p mp4, 25 s, 46 MB)

## Build

Node 18 or later.

```sh
npm install --omit=dev
npm run build        # dist/index.html, readable
npm run build:min    # dist/index.html, minified: the file that is published
```

Open the file. It needs no server.

## What is where

| Path | What it is |
| --- | --- |
| `src/` | The game: `char/` characters and animation, `game/` combat, modes and sound, `world/` stages, `fx/` effects |
| `tools/checks/` | Headless probes: stills, measurements, automatic fights |
| `tools/film/` | Films the game frame by frame, with its sound |
| `tools/i18n/` | The translation sheet and its build script |
| `docs/` | The built game (`index.html`) and the videos (`media/`) |
| `notes/` | Change log and design notes, in Japanese |

The game speaks 日本語, English, 简体中文, 繁體中文 and 한국어. The translations were written by machine.

## Beta

The earlier version: [play the Beta](https://claude.ai/artifact/CyjqtkvLjsEodbUcUfVP6B).

## Credits and licence

- three.js r128: MIT, © three.js authors (`vendor/three.min.js`).
- Fonts (SIL Open Font License): Chakra Petch and Dela Gothic One travel inside the page (`vendor/fonts/`). Mochiy Pop
  One, Yuji Boku, Zen Antique and Zen Kaku Gothic New load from Google Fonts. The game works without them.
- esbuild (build), Playwright and Fontsource (checks and filming).

Characters, designs, code and music in this repository are original to this project. No licence has been chosen for them
yet: until a `LICENSE` file is added, all rights are reserved.
