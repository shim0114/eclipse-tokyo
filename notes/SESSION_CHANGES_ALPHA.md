# OpenGame Edition の公開記録

## 1. Version 1.0 の掲載先を分ける

通常版の更新とは独立して公開先をたどれるように、`opengame-edition` ブランチの `README.md` と `README.ja.md` に、[ゲームへのリンク](https://opengame.io/g/f63x59wciq)、公開日、遊び方、比較用のソースを記載した。通常版と分けて管理し、`main` へのマージは想定していない。

### 確認したこと

- OpenGame の紹介、詳細、更新履歴で、2026年12月17日の Version 1.0、Game Jam #1 への参加、月下演武の五連戦、物語の全六幕を確認した。
- サイト保存版45と46は、各コミットの `src/`、`vendor/`、ビルドスクリプトと依存関係の定義を照合した。両方で `npm run build:min` と `node tools/check-moon-run.mjs` が成功した。

### 提出ファイルとの照合用データ

以下は比較用の2版から生成した `dist/index.html` の値。OpenGame 版の照合結果は第2節に記載した。

| サイト保存版 | バイト数 | SHA-256 |
| --- | ---: | --- |
| [45](https://github.com/shim0114/eclipse-tokyo/tree/10b4dd906c79b07ebee5a6b3a2dbc68b63bfe0b6) | 7,949,008 | `3429e94ccb4a1fa2060e896beebfb4a71d9e41a816af191f7cb2a98a62c42f3e` |
| [46](https://github.com/shim0114/eclipse-tokyo/tree/a236841780b80381367b7d7c5f99690ae47a9b9f) | 7,922,845 | `36f8dc2cf5effe740bc8bc16e0697bbcd08e4be49a952be4a70523ee520b1b52` |

提出時の ZIP を展開した場合は、中の `index.html` を比較する。macOS ならファイルがあるディレクトリで `shasum -a 256 index.html` を実行できる。ビルド方法や追加処理によっても値が変わるため、不一致だけでは元のソースを断定できない。

## 2. OpenGame の配信版を保存（2026年12月27日）

[公開ページ](https://opengame.io/g/f63x59wciq)の「Play now」から、@shim0114 の「ECLIPSE TOKYO — OpenGame Edition」Version 1.0 を2回取得し、HTML がバイト単位で一致することを確認した。

配信時の HTML では、文書型宣言の直後に OpenGame の保存データ用と音声制御用のスクリプトが入る。今回の応答から `data-og-storage` と `data-og-audio` の2要素だけを取り除き、残りのバイト列をそのまま [index.html](../index.html) に保存した。ゲーム側に含まれる OpenGame SDK、ライセンス表記、BGM、効果音は変更していない。後の試遊版で追加したボイスや必殺技の差し替え音は含まない。

| 照合対象 | バイト数 | SHA-256 |
| --- | ---: | --- |
| 取得した配信 HTML | 8,051,658 | `a73b07dc0c29d5d6f48744eb3193bc89f4e398af42aed03a1ea6e9f5bc2f825b` |
| 保存した `index.html` | 7,836,502 | `df1cf1e95f6c6636ad197bc783429d059b1822701714c3d5e3efdb135cf97375` |

配信スクリプトは OpenGame 側の更新で変わる可能性がある。提出時の ZIP や元のソースコミットは入手しておらず、提出ファイルとのバイト単位の一致までは確認していない。
