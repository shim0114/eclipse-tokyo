# OpenGame Edition の公開記録

## 1. Version 1.0 の掲載先を分ける

通常版の更新とは独立して公開先をたどれるように、`opengame-edition` ブランチの `README.md` と `README.ja.md` に、[ゲームへのリンク](https://opengame.io/g/f63x59wciq)、公開日、遊び方、比較用のソースを記載した。公開記録専用のブランチで、`main` へのマージは想定していない。

### 確認したこと

- OpenGame の紹介、詳細、更新履歴で、2026年12月17日の Version 1.0、Game Jam #1 への参加、月下演武の五連戦、物語の全六幕を確認した。
- サイト保存版45と46は、各コミットの `src/`、`vendor/`、ビルドスクリプトと依存関係の定義を照合した。両方で `npm run build:min` と `node tools/check-moon-run.mjs` が成功した。

### 提出ファイルとの照合用データ

以下は比較用の2版から生成した `dist/index.html` の値。OpenGame が配信するファイルの値は未確認。

| サイト保存版 | バイト数 | SHA-256 |
| --- | ---: | --- |
| [45](https://github.com/shim0114/eclipse-tokyo/tree/10b4dd906c79b07ebee5a6b3a2dbc68b63bfe0b6) | 7,949,008 | `3429e94ccb4a1fa2060e896beebfb4a71d9e41a816af191f7cb2a98a62c42f3e` |
| [46](https://github.com/shim0114/eclipse-tokyo/tree/a236841780b80381367b7d7c5f99690ae47a9b9f) | 7,922,845 | `36f8dc2cf5effe740bc8bc16e0697bbcd08e4be49a952be4a70523ee520b1b52` |

提出時の ZIP を展開した場合は、中の `index.html` を比較する。macOS ならファイルがあるディレクトリで `shasum -a 256 index.html` を実行できる。ビルド方法や追加処理によっても値が変わるため、不一致だけでは元のソースを断定できない。

### 未確認のこと

提出時の ZIP、HTML、元のコミットは未確認。ブラウザーの 3D 描画が開始できず、OpenGame 上のロード画面、操作、音は確認できていない。
