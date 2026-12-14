<h1 align="center">月蝕トーキョー (Eclipse Tokyo)</h1>

<p align="center">
    <b>HTML ファイル 1 つで動く 3D 剣戟アクション</b><br>
    (キャラクターも街もモーションも音も、すべてコードで生成。素材ファイルなし)
</p>

<p align="center">
    <b>🌙 Astra 6.3:ブラウザでそのまま遊べます 🌙</b>
</p>

<p align="center">
    <a href="https://eclipse-tokyo-afterglow.funnypenny1.chatgpt.site/">
      <img alt="Astra 6.3 を遊ぶ" src="https://img.shields.io/badge/%E2%96%B6%20Play-Astra%206.3-d9ff58.svg">
    </a>
    <a href="docs/media/eclipse-tokyo-astra-main-1080p.mp4?raw=true">
      <img alt="音つきのメイン動画をダウンロード" src="https://img.shields.io/badge/%F0%9F%8E%A5%20%E5%8B%95%E7%94%BB-%E9%9F%B3%E3%81%A4%E3%81%8D-b31b1b.svg">
    </a>
    <a href="#-2-つの版とclaude-のスキル">
      <img alt="このリポジトリにある Claude のスキル" src="https://img.shields.io/badge/%F0%9F%9B%A0%20Claude%20Skills-4%20%E3%81%A4%E5%85%AC%E9%96%8B-8a63d2.svg">
    </a>
    <a href="README.md">
      <img alt="README in English" src="https://img.shields.io/badge/%F0%9F%8C%90%20README-English-blue.svg">
    </a>
    <a href="https://github.com/shim0114/eclipse-tokyo/tree/20261212-claude-fable-5.2">
      <img alt="初代の Fable 5.2 版" src="https://img.shields.io/badge/Fable%205.2-%E5%88%9D%E4%BB%A3-lightgrey.svg">
    </a>
</p>

<div align="center">
  <table>
    <tr>
      <td width="829">
        <video src="https://github.com/user-attachments/assets/59765435-0771-442a-a654-3ac302dcda2b"></video>
      </td>
    </tr>
  </table>
</div>

<p align="center">
  <sub>プレビューです。<a href="docs/media/eclipse-tokyo-astra-main-1080p.mp4?raw=true">音つきのメイン動画をダウンロード</a> (1080p mp4・36 秒・47 MB)</sub>
</p>

月が欠けきった瞬間、カグヤが斬り込む。月面帝政に封鎖された東京を、雨の渋谷から〈天ノ柱〉の上まで斬り進みます。
五人の騎士との一騎討ちに直接挑むこともできます。ゲーム全体が 8 MB 未満の HTML ファイル 1 つ(three.js r128 を同梱)。
Claude Fable 5.2 で作った初代を、GPT-6.3 Astra でリメイクした版です。

## 🛠 2 つの版と、Claude のスキル

| 版 | 遊ぶ | ソース |
| --- | --- | --- |
| **Astra 6.3**:GPT-6.3 Astra によるリメイク(キャラクターと街の造形、攻防のテンポ、月蝕から入る奥義の演出) | [リメイク版を遊ぶ](https://eclipse-tokyo-afterglow.funnypenny1.chatgpt.site/) | このブランチ ・ [制作ノート](notes/ASTRA_6_3.md) |
| **Fable 5.2** (Alpha 16):Claude Fable 5.2 による初代 | [初代を遊ぶ](https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL) | [`20261212-claude-fable-5.2`](https://github.com/shim0114/eclipse-tokyo/tree/20261212-claude-fable-5.2) |

初代は、Claude が 4 つのスキルに従って書きました。スキルは今も [`.claude/skills/`](.claude/skills/) に、
プロジェクトの決まりは [`CLAUDE.md`](CLAUDE.md) にあります。そのまま使っても、自分のゲームの型にしても構いません。

| スキル | 内容 |
| --- | --- |
| [`headless-checks`](.claude/skills/headless-checks/SKILL.md) | ビルドしたページで変更を確かめる:静止画・計測・自動対戦 |
| [`add-translations`](.claude/skills/add-translations/SKILL.md) | 画面の文言を 5 言語で追加・変更する |
| [`film-demo-video`](.claude/skills/film-demo-video/SKILL.md) | ゲームを音つきの動画に撮る(このページの動画はすべてこれ) |
| [`release-edition`](.claude/skills/release-edition/SKILL.md) | ビルド、テスト、変更記録、公開 |

## ⚔️ アクション

<div align="center">
  <table>
    <tr>
      <td width="749">
        <video src="https://github.com/user-attachments/assets/9e8cd15d-9405-4f24-9ecc-aa04b8181d1a"></video>
      </td>
    </tr>
  </table>
</div>

斬撃、溜め斬り、回避、弾き、弾丸返し、朧一閃、奥義。**白い閃きは弾ける。赤は受けられない、避ける。**
紙一重で避けると時間が遅くなります。ストーリーはこの訓練から始まります。

| 移動 | 斬撃 | 防御・弾き | 回避 | 朧一閃 | 奥義 |
| --- | --- | --- | --- | --- | --- |
| WASD | J | K | Space | E | Q |

タッチ操作とゲームパッドにも対応しています。

[音つきの動画をダウンロード](docs/media/eclipse-tokyo-astra-moves-1080p.mp4?raw=true) (1080p mp4・28 秒・47 MB)

## 🗺 4 つの遊び方

<div align="center">
  <table>
    <tr>
      <td width="749">
        <video src="https://github.com/user-attachments/assets/0b2a8d07-57b1-44a6-b1a3-9f09c6b96f51"></video>
      </td>
    </tr>
  </table>
</div>

- **ストーリー**:全 6 幕。渋谷、秋葉原、浅草、東京タワー、〈天ノ柱〉、静かの海。
- **月下演武**:東京湾での三連戦。最初から奥義が使えます。
- **無限**:街を巡りながら、倒れるまで続く波状戦。
- **1 vs 1**:五人の騎士から一人を選んで一騎討ち。騎士はそれぞれ 3 つの形態を持ちます。

[音つきの動画をダウンロード](docs/media/eclipse-tokyo-astra-modes-1080p.mp4?raw=true) (1080p mp4・54 秒・47 MB)

## 👘 着せ替え

<div align="center">
  <table>
    <tr>
      <td width="749">
        <video src="https://github.com/user-attachments/assets/64e087bc-c396-44bf-b472-4af85faeab21"></video>
      </td>
    </tr>
  </table>
</div>

衣装 11 着(うち 1 着は期間限定)、スーツの色 4 色、髪型 2 種、髪色 15 色、瞳 17 色、刃の光 7 色。回して眺められます。
触ると返事をします。

[音つきの動画をダウンロード](docs/media/eclipse-tokyo-astra-dressup-1080p.mp4?raw=true) (1080p mp4・27 秒・19 MB)

## ビルド

Node 22 以降。

```sh
npm ci --omit=dev
npm run build        # dist/index.html(読める形)
npm run build:min    # dist/index.html(圧縮版:公開しているファイル)
```

できたファイルを開くだけです。サーバーは要りません。`npm run pages` は `docs/` の写しも更新します。
どのコマンドも、公開サイトへのデプロイは行いません。

## どこに何があるか

| 場所 | 中身 |
| --- | --- |
| `src/` | ゲーム本体:`char/` キャラクターとモーション、`game/` 戦闘・モード・音、`world/` ステージ、`fx/` エフェクト |
| `tools/checks/`、`tools/check-*.mjs` | ヘッドレスでの確認ツール:静止画・計測・自動対戦 |
| `tools/film/` | ゲームを 1 コマずつ、音と一緒に撮る道具 |
| `tools/render/`、`tools/blender/` | 画面外での描画確認(Linux)と、立体モデルを生成するスクリプト |
| `tools/i18n/` | 翻訳表と、そのビルドスクリプト(Python と `opencc-python-reimplemented`) |
| `docs/` | ビルド済みのゲーム (`index.html`) と動画 (`media/`) |
| `notes/` | 変更記録と設計メモ |

対応言語は 日本語 / English / 简体中文 / 繁體中文 / 한국어。翻訳は機械翻訳です。

## 以前の版

- 初代の Fable 5.2 版 (Alpha 16):[遊ぶ](https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL)、
  または [README・コード・動画を見る](https://github.com/shim0114/eclipse-tokyo/tree/20261212-claude-fable-5.2)
- さらに前の Beta 版:[Beta 版を遊ぶ](https://claude.ai/artifact/CyjqtkvLjsEodbUcUfVP6B)

## クレジットとライセンス

- three.js r128:MIT、© three.js authors (`vendor/three.min.js`)
- フォント (SIL Open Font License):すべてページに同梱 (`vendor/fonts/`、ライセンス文書つき)。Chakra Petch、
  Dela Gothic One、Yuji Boku、Zen Antique、Zen Kaku Gothic New
- esbuild(ビルド)、Playwright と Fontsource(確認と撮影)

このリポジトリのキャラクター、デザイン、コード、音楽は、このプロジェクトのオリジナルです。ライセンスはまだ決めていません。
`LICENSE` ファイルを置くまでは、すべての権利を留保します。
