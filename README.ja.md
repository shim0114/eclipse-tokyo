# 月蝕トーキョー — OpenGame Edition

**[OpenGame で遊ぶ](https://opengame.io/g/f63x59wciq)** · [English](README.md) · [通常版の開発ブランチ](https://github.com/shim0114/eclipse-tokyo/tree/main)

Version 1.1　｜　2026年12月27日更新（初公開は12月17日）　｜　[Game Jam #1](https://opengame.io/jam/1) 参加作品

東京湾の「月下演武」は、クイックスタートとチュートリアルを兼ねています。斬る、弾く、弾丸を返す、避けるを一段ずつ覚え、五段目の実戦のあとにミカゲと手合わせします。白く光ったら弾き、赤い攻撃は直前でかわすと時間がゆっくり流れます。物語は渋谷から月へ続く全六幕です。

3D 描画に対応したパソコンで遊べます。キーボードとマウスのほか、コントローラーにも対応しています。

## 1.0 の保存版を手元で遊ぶ

[OpenGame 版の ZIP をダウンロード](https://github.com/shim0114/eclipse-tokyo/archive/refs/heads/opengame-edition.zip)して展開し、[index.html](index.html) を WebGL 対応のパソコンのブラウザーで開きます。ビルドは不要です。すぐに戦闘を始めるには「Lunar Tide（月下演武）」を選びます。1.1 は OpenGame か、次の手順のビルドで遊べます。

このブランチには、ボイス追加前の [OpenGame Version 1.0](https://opengame.io/g/f63x59wciq#updates) を保存しています。BGM と効果音は当時のままです。公開版の HTML から、OpenGame が配信時に挿入するスクリプト2本だけを除きました。提出時の ZIP と元のソースコミットは未確認です。

## 開発を始める

[サイト保存版46](https://github.com/shim0114/eclipse-tokyo/tree/a236841780b80381367b7d7c5f99690ae47a9b9f) と公開版を照合し、OpenGame 専用の変更を [src/](src/) に復元しました。[復元時のソース](https://github.com/shim0114/eclipse-tokyo/tree/779b8815e42f9d6ffa704ffab840578f7104dbe1)から作った圧縮ビルドは、ルートの保存版と全 7,836,502 バイトが一致します。

今の `src/` は公開中の **1.1** です。「月下演武」を、動きを一つずつ覚える五段の稽古とミカゲとの手合わせに組み直しました。変更点と確認結果は[記録の第4節](notes/SESSION_CHANGES_ALPHA.md)にあります。

Node.js 24 を推奨します。ZIP を展開済みなら、そのフォルダで最後の2行を実行します。

```sh
git clone --single-branch --branch opengame-edition https://github.com/shim0114/eclipse-tokyo.git
cd eclipse-tokyo
npm ci
npm run dev
```

[http://127.0.0.1:5173/](http://127.0.0.1:5173/) を開きます。ソースを保存してブラウザーを更新すると再ビルドされます。出力先は `dist/index.html` です。ルートの `index.html` は比較用に残ります。

| 変更したい箇所 | 編集するファイル |
| --- | --- |
| 起動・ゲームループ・画面 | [src/main.js](src/main.js) ・ [src/index.html](src/index.html) |
| 剣の操作・月下演武 | [player.js](src/game/player.js) ・ [moon_run.js](src/game/moon_run.js) ・ [moon_lessons.js](src/game/moon_lessons.js) ・ [moon_rewind.js](src/game/moon_rewind.js) ・ [skirmish.js](src/game/skirmish.js) |
| キャラクター・ステージ・演出 | [src/char/](src/char/) ・ [src/world/](src/world/) ・ [src/fx/](src/fx/) |
| BGM・効果音 | [audio_songs.js](src/game/audio_songs.js) ・ [audio_sfx.js](src/game/audio_sfx.js) ・ [audio.js](src/game/audio.js) |
| OpenGame の一時停止・消音・全画面 | [opengame.js](src/game/opengame.js) |
| ロード画面のイナバ | [loading-art.mjs](tools/loading-art.mjs) ・ [loading.css](src/game/loading.css) |

- `npm run build` で開発版、`npm run build:min` で圧縮版を生成します。`npm run build:all` ではキャラクター確認用の `dist/preview.html` も生成します。
- `npm test` で戦闘、言語切り替え、音声設定などを検証します。
- `npm run verify:release` で圧縮版を作り直し、保存版の SHA-256 と両ファイルの全バイトを照合します。1.1 の変更が入った今のソースでは不一致になります。照合するときは[復元時のソース](https://github.com/shim0114/eclipse-tokyo/tree/779b8815e42f9d6ffa704ffab840578f7104dbe1)を使います。
- `opengame.json` は OpenGame の CLI の設定です。`opengame deploy .` は `dist/` の圧縮版を送ります。手順は[記録の第4節](notes/SESSION_CHANGES_ALPHA.md)にあります。

翻訳を編集するときだけ、Python 3 と `opencc-python-reimplemented==0.1.7` を用意します。[翻訳表](tools/i18n/translations.tsv) などを更新して `npm run i18n` を実行すると、辞書が再生成され、翻訳表にない候補が表示されます。

## 比較用のソース

次の2版の「月下演武」は、1.0 と同じく五連戦です。どちらのビルドも OpenGame 版とは異なります。

| サイト保存版 | ロード画面 | ソース |
| --- | --- | --- |
| 45 | 東京湾の街並みを背景にキャラクターが走る | [コードを見る](https://github.com/shim0114/eclipse-tokyo/tree/10b4dd906c79b07ebee5a6b3a2dbc68b63bfe0b6) ・ [ZIP](https://github.com/shim0114/eclipse-tokyo/archive/10b4dd906c79b07ebee5a6b3a2dbc68b63bfe0b6.zip) |
| 46 | イナバが進捗バーに沿って浮遊し、最後にウインクする | [コードを見る](https://github.com/shim0114/eclipse-tokyo/tree/a236841780b80381367b7d7c5f99690ae47a9b9f) ・ [ZIP](https://github.com/shim0114/eclipse-tokyo/archive/a236841780b80381367b7d7c5f99690ae47a9b9f.zip) |

[45 と 46 の差分](https://github.com/shim0114/eclipse-tokyo/compare/10b4dd906c79b07ebee5a6b3a2dbc68b63bfe0b6...a236841780b80381367b7d7c5f99690ae47a9b9f) ・ [照合用の記録](notes/SESSION_CHANGES_ALPHA.md)
