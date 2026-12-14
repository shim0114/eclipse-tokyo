<h1 align="center">Eclipse Tokyo　月蝕トーキョー</h1>
<p align="center"><strong>Astra 6.3</strong> · A 3D sword action game in a single HTML file</p>
<p align="center">
  <a href="https://eclipse-tokyo-afterglow.funnypenny1.chatgpt.site/"><strong>▶ Play in your browser</strong></a>  ·
  <a href="README.ja.md">日本語</a>  ·
  <a href="https://github.com/shim0114/eclipse-tokyo/tree/f08bdffc2018003dfe02439a749d45c9fbbe3615">Original Fable 5.2 edition</a>
</p>

[![Kaguya draws her blade during the eclipse. Play Eclipse Tokyo in your browser.](docs/media/astra-eclipse.jpg)](https://eclipse-tokyo-afterglow.funnypenny1.chatgpt.site/)

The moon goes dark. Kaguya draws her blade. Fight through Shibuya and Akihabara or go straight to a duel with Mikage. In her third phase, try to parry all seven hits of her signature attack.

## Start playing

- **Duel Mikage** — On the title screen, tap the right arrow once, then choose **Duel**.
- **Try the ultimate** — Choose **Lunar Tide**. You start with a full gauge. Wait for the first enemy to get close and press **Q**.

| Move | Attack | Guard / parry | Dodge | Dash cut | Ultimate |
| --- | --- | --- | --- | --- | --- |
| WASD | J | K | Space | E | Q |

The game also supports touch controls and gamepads. Available in Japanese, English, Simplified Chinese, Traditional Chinese and Korean.

## Editions

The original game was built with Claude Fable 5.2. The GPT-6.3 Astra remake revisits the characters, the city, combat timing and the eclipse sequence. The original game and its development tools remain available.

| Edition | Play | Source |
| --- | --- | --- |
| Astra 6.3 | [Play the remake](https://eclipse-tokyo-afterglow.funnypenny1.chatgpt.site/) | [Current source](src/) · [Development notes in Japanese](notes/ASTRA_6_3.md) |
| Fable 5.2 · Alpha 16 | [Play the original](https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL) | [Original README, source and videos](https://github.com/shim0114/eclipse-tokyo/tree/f08bdffc2018003dfe02439a749d45c9fbbe3615) · [Original Claude skills](.claude/skills/) |

[Earlier Beta](https://claude.ai/artifact/CyjqtkvLjsEodbUcUfVP6B) · [Alpha videos](docs/demo.html)

## Build and test

Open the downloaded [docs/index.html](docs/index.html) in a WebGL-capable browser. To build it from source, use Node.js 22 or newer.

```sh
npm ci
npm run build:min
npm run check:combat
node tools/check-action.mjs
node tools/check-clash.mjs
```

The build writes `dist/index.html`. Run `npm run pages` to refresh the tracked copy in `docs/`. Neither build command deploys the hosted game.

- [src/](src/) contains the characters, animation, combat, environments and effects.
- [tools/render/](tools/render/) contains optional Linux offscreen rendering checks. [tools/blender/](tools/blender/) contains mesh generation scripts.
- [tools/i18n/](tools/i18n/) contains the translation sheets. Regenerating them requires Python and `opencc-python-reimplemented`.

## Credits and licence

- [three.js r128](vendor/three.min.js) © three.js authors, MIT.
- [Bundled fonts and licences](vendor/fonts/) — Chakra Petch, Dela Gothic One, Yuji Boku, Zen Antique and Zen Kaku Gothic New, SIL Open Font License.
- esbuild, Playwright and Fontsource support development and testing.

All rights reserved for the original characters, designs, code and music. No separate licence has been granted for them.
