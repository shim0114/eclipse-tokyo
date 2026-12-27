<h1 align="center">月蝕トーキョー (Eclipse Tokyo)</h1>

<p align="center">
    <b>HTML ファイル 1 つで動く 3D 剣戟アクション</b><br>
    (キャラクターも街もモーションも音も、すべてコードで生成。素材ファイルなし)
</p>

<p align="center">
    <b>🌙 Opus 5.6:ブラウザでそのまま遊べます 🌙</b>
</p>

<p align="center">
    <a href="https://claude.ai/artifact/67DNDN2VTnVJnSBueRRadS">
      <img alt="ブラウザ版 (Opus 5.6) を遊ぶ" src="https://img.shields.io/badge/%E2%96%B6%20Play-Opus%205.6-d9ff58.svg">
    </a>
    <a href="https://opengame.io/g/f63x59wciq">
      <img alt="OpenGame Edition を遊ぶ" src="https://img.shields.io/badge/%E2%96%B6%20Play-OpenGame%20Edition-c7b6ff.svg">
    </a>
    <a href="docs/media/eclipse-tokyo-astra-main-1080p.mp4?raw=true">
      <img alt="音つきのメイン動画をダウンロード" src="https://img.shields.io/badge/%F0%9F%8E%A5%20%E5%8B%95%E7%94%BB-%E9%9F%B3%E3%81%A4%E3%81%8D-b31b1b.svg">
    </a>
    <a href="README.md">
      <img alt="README in English" src="https://img.shields.io/badge/%F0%9F%8C%90%20README-English-blue.svg">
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
  <sub>プレビューです(Astra 6.3 版で撮影)。<a href="docs/media/eclipse-tokyo-astra-main-1080p.mp4?raw=true">音つきのメイン動画をダウンロード</a> (1080p mp4・36 秒・47 MB)</sub>
</p>

月が欠けきった瞬間、カグヤが斬り込む。月面帝政に封鎖された東京を、雨の渋谷から〈天ノ柱〉の上まで斬り進みます。
五人の騎士との一騎討ちに直接挑むこともできます。ゲーム全体が 8 MB 未満の HTML ファイル 1 つ(three.js r128 を同梱)。
Claude Fable 5.2 で作った初代を GPT-6.3 Astra でリメイクし、月下演武を Claude Opus 5.6 で作り直した版です。

## 🌙 4 つの版

| 版 | 遊ぶ | ソース |
| --- | --- | --- |
| **Opus 5.6**(最新のブラウザ版):Claude Opus 5.6 が、月下演武を五段の稽古とミカゲとの手合わせに作り直した版 | [ブラウザで遊ぶ](https://claude.ai/artifact/67DNDN2VTnVJnSBueRRadS) | [`20261227-claude-opus-5.6`](https://github.com/shim0114/eclipse-tokyo/tree/20261227-claude-opus-5.6) ・ [変更記録](notes/SESSION_CHANGES_ALPHA.md) |
| **OpenGame Edition** (1.1):OpenGame で公開している版(Game Jam #1 の参加作品)。新しい月下演武も入っています | [OpenGame で遊ぶ](https://opengame.io/g/f63x59wciq) | [`opengame-edition`](https://github.com/shim0114/eclipse-tokyo/tree/opengame-edition) |
| **Astra 6.3**:GPT-6.3 Astra によるリメイク(キャラクターと街の造形、攻防のテンポ、月蝕から入る奥義の演出) | — | [`20261214-gpt-6.3-astra`](https://github.com/shim0114/eclipse-tokyo/tree/20261214-gpt-6.3-astra) ・ [最後の公開版46](https://github.com/shim0114/eclipse-tokyo/tree/ef64cd829fdd1b7c3f934d0f0c70491359466d5c) ・ [制作ノート](notes/ASTRA_6_3.md) |
| **Fable 5.2** (Alpha 16):Claude Fable 5.2 による初代 | — | [`20261212-claude-fable-5.2`](https://github.com/shim0114/eclipse-tokyo/tree/20261212-claude-fable-5.2) |

## ⚔️ アクション

<div align="center">
  <table>
    <tr>
      <td width="749">
        <video src="https://github.com/user-attachments/assets/6dc0d4de-8d0f-44b4-ad5b-27a66a7e4470"></video>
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
        <video src="https://github.com/user-attachments/assets/93999756-ff10-4622-a6bd-07e51a068491"></video>
      </td>
    </tr>
  </table>
</div>

- **ストーリー**:全 6 幕。渋谷、秋葉原、浅草、東京タワー、〈天ノ柱〉、静かの海。
- **月下演武**:クイックスタート兼チュートリアル。東京湾で、斬る、弾く、弾丸を返す、避けるを一段ずつ覚え、最後にミカゲと手合わせします。
- **無限**:街を巡りながら、倒れるまで続く波状戦。
- **1 vs 1**:五人の騎士から一人を選んで一騎討ち。騎士はそれぞれ 3 つの形態を持ちます。

[音つきの動画をダウンロード](docs/media/eclipse-tokyo-astra-modes-1080p.mp4?raw=true) (1080p mp4・47 秒・47 MB)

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

- GPT-6.3 Astra 版:[README・コード・動画を見る](https://github.com/shim0114/eclipse-tokyo/tree/20261214-gpt-6.3-astra)
- 初代の Fable 5.2 版 (Alpha 16) と、さらに前の Beta 版:[README・コード・動画を見る](https://github.com/shim0114/eclipse-tokyo/tree/20261212-claude-fable-5.2)

## クレジットとライセンス

- three.js r128:MIT、© three.js authors (`vendor/three.min.js`)
- フォント (SIL Open Font License):すべてページに同梱 (`vendor/fonts/`、ライセンス文書つき)。Chakra Petch、
  Dela Gothic One、Yuji Boku、Zen Antique、Zen Kaku Gothic New
- esbuild(ビルド)、Playwright と Fontsource(確認と撮影)

このリポジトリのキャラクター、デザイン、コード、音楽は、このプロジェクトのオリジナルです。ライセンスはまだ決めていません。
`LICENSE` ファイルを置くまでは、すべての権利を留保します。
