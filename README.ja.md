<h1 align="center">月蝕トーキョー (Eclipse Tokyo)</h1>

<p align="center">
    <b>HTML ファイル 1 つで動く 3D 剣戟アクション</b><br>
    (キャラクターも街もモーションも音も、すべてコードで生成。素材ファイルなし)
</p>

<p align="center">
    <b>🌙 Alpha 版:ブラウザでそのまま遊べます 🌙</b>
</p>

<p align="center">
    <a href="https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL">
      <img alt="Alpha 版を遊ぶ" src="https://img.shields.io/badge/%E2%96%B6%20Play-Alpha-d9ff58.svg">
    </a>
    <a href="docs/media/eclipse-tokyo-alpha-trailer-1080p.mp4?raw=true">
      <img alt="音つきの PV をダウンロード" src="https://img.shields.io/badge/%F0%9F%8E%A5%20PV-%E9%9F%B3%E3%81%A4%E3%81%8D-b31b1b.svg">
    </a>
    <a href="#-claude-で作ったゲームスキルもここにあります">
      <img alt="このリポジトリにある Claude のスキル" src="https://img.shields.io/badge/%F0%9F%9B%A0%20Claude%20Skills-4%20%E3%81%A4%E5%85%AC%E9%96%8B-8a63d2.svg">
    </a>
    <a href="README.md">
      <img alt="README in English" src="https://img.shields.io/badge/%F0%9F%8C%90%20README-English-blue.svg">
    </a>
    <a href="https://claude.ai/artifact/CyjqtkvLjsEodbUcUfVP6B">
      <img alt="以前の Beta 版を遊ぶ" src="https://img.shields.io/badge/Beta-%E4%BB%A5%E5%89%8D%E3%81%AE%E7%89%88-lightgrey.svg">
    </a>
</p>

<p align="center">
  <a href="https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL">
    <img src="docs/media/trailer.webp" alt="タイトル画面から、五人の騎士との一騎討ちへ" width="800">
  </a>
</p>

<p align="center">
  <sub>音なしのプレビューです。<a href="docs/media/eclipse-tokyo-alpha-trailer-1080p.mp4?raw=true">音つきの PV をダウンロード</a> (1080p mp4・42 秒・47 MB)</sub>
</p>

月面帝政に封鎖された東京。カグヤとなって、雨の渋谷から〈天ノ柱〉まで斬り進みます。五人の騎士との一騎討ちもあります。
ゲーム全体が約 3 MB の HTML ファイル 1 つ(three.js r128)。Claude とのバイブコーディングで作りました。

## 🛠 Claude で作ったゲーム:スキルもここにあります

このゲームは、Claude が 4 つのスキルに従って書いています。スキルは [`.claude/skills/`](.claude/skills/) に、
プロジェクトの決まりは [`CLAUDE.md`](CLAUDE.md) にあります。そのまま使っても、自分のゲームの型にしても構いません。

| スキル | 内容 |
| --- | --- |
| [`headless-checks`](.claude/skills/headless-checks/SKILL.md) | ビルドしたページで変更を確かめる:静止画・計測・自動対戦 |
| [`add-translations`](.claude/skills/add-translations/SKILL.md) | 画面の文言を 5 言語で追加・変更する |
| [`film-demo-video`](.claude/skills/film-demo-video/SKILL.md) | ゲームを音つきの動画に撮る(このページの動画はすべてこれ) |
| [`release-edition`](.claude/skills/release-edition/SKILL.md) | ビルド、テスト、変更記録、公開 |

## ⚔️ アクション

<p align="center">
  <img src="docs/media/moves.webp" alt="訓練:斬撃、溜め斬り、回避、弾き、弾丸返し、朧一閃、奥義" width="720">
</p>

斬撃、溜め斬り、回避、弾き、弾丸返し、朧一閃、奥義。**白い閃きは弾ける。赤は受けられない、避ける。**
紙一重で避けると時間が遅くなります。ストーリーはこの訓練から始まります。

[音つきの動画をダウンロード](docs/media/eclipse-tokyo-alpha-moves-1080p.mp4?raw=true) (1080p mp4・27 秒・47 MB)

## 🗺 3 つの遊び方

<p align="center">
  <img src="docs/media/modes.webp" alt="渋谷のストーリー、浅草の無限、1 vs 1 の決闘" width="720">
</p>

- **ストーリー**:東京を巡る全 5 幕。渋谷、秋葉原、浅草、東京タワー、〈天ノ柱〉。
- **無限**:同じ 5 つの街を巡りながら、倒れるまで続く波状戦。
- **1 vs 1**:五人の騎士から一人を選んで一騎討ち。騎士はそれぞれ 3 つの形態を持ちます。

[音つきの動画をダウンロード](docs/media/eclipse-tokyo-alpha-modes-1080p.mp4?raw=true) (1080p mp4・52 秒・46 MB)

## 👘 着せ替え

<p align="center">
  <img src="docs/media/dressup.webp" alt="キャラクター調整:衣装、髪、瞳、刃の光" width="720">
</p>

衣装 10 着(うち 1 着は期間限定)、スーツの色 4 色、髪型 2 種、髪色 15 色、瞳 17 色、刃の光 7 色。回して眺められます。
触ると返事をします。

[音つきの動画をダウンロード](docs/media/eclipse-tokyo-alpha-dressup-1080p.mp4?raw=true) (1080p mp4・25 秒・46 MB)

## ビルド

Node 18 以降。

```sh
npm install --omit=dev
npm run build        # dist/index.html(読める形)
npm run build:min    # dist/index.html(圧縮版:公開しているファイル)
```

できたファイルを開くだけです。サーバーは要りません。

## どこに何があるか

| 場所 | 中身 |
| --- | --- |
| `src/` | ゲーム本体:`char/` キャラクターとモーション、`game/` 戦闘・モード・音、`world/` ステージ、`fx/` エフェクト |
| `tools/checks/` | ヘッドレスでの確認ツール:静止画・計測・自動対戦 |
| `tools/film/` | ゲームを 1 コマずつ、音と一緒に撮る道具 |
| `tools/i18n/` | 翻訳表と、そのビルドスクリプト |
| `docs/` | ビルド済みのゲーム (`index.html`) と動画 (`media/`) |
| `notes/` | 変更記録と設計メモ |

対応言語は 日本語 / English / 简体中文 / 繁體中文 / 한국어。翻訳は機械翻訳です。

## Beta 版

以前の版はこちら:[Beta 版を遊ぶ](https://claude.ai/artifact/CyjqtkvLjsEodbUcUfVP6B)

## クレジットとライセンス

- three.js r128:MIT、© three.js authors (`vendor/three.min.js`)
- フォント (SIL Open Font License):Chakra Petch と Dela Gothic One はページに同梱 (`vendor/fonts/`)。Mochiy Pop One、
  Yuji Boku、Zen Antique、Zen Kaku Gothic New は Google Fonts から読み込みます。無くても動きます。
- esbuild(ビルド)、Playwright と Fontsource(確認と撮影)

このリポジトリのキャラクター、デザイン、コード、音楽は、このプロジェクトのオリジナルです。ライセンスはまだ決めていません。
`LICENSE` ファイルを置くまでは、すべての権利を留保します。
