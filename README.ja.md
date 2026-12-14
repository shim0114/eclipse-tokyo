<h1 align="center">月蝕トーキョー　Eclipse Tokyo</h1>
<p align="center"><strong>Astra 6.3</strong> · HTMLファイルひとつで遊べる3D剣戟アクション</p>
<p align="center">
  <a href="https://eclipse-tokyo-afterglow.funnypenny1.chatgpt.site/"><strong>▶ ブラウザで遊ぶ</strong></a>  ·
  <a href="README.md">English</a>  ·
  <a href="https://github.com/shim0114/eclipse-tokyo/tree/f08bdffc2018003dfe02439a749d45c9fbbe3615">旧版 Fable 5.2</a>
</p>

[![月蝕を背に構えるカグヤ。クリックでゲームを開きます。](docs/media/astra-eclipse.jpg)](https://eclipse-tokyo-afterglow.funnypenny1.chatgpt.site/)

月が欠けきった瞬間、カグヤが斬り込む。渋谷や秋葉原を駆け抜けるストーリーのほか、ミカゲとの一騎討ちに直接挑めます。第三形態の大技「蝕ノ太刀」は、七撃すべてを弾けます。

## すぐに試す

- **ミカゲと戦う**　タイトル画面の右矢印を一度押し、「対決」を選びます。
- **奥義を使う**　「ゲーム開始」から「月下演武」を選ぶと、奥義ゲージが満タンで始まります。敵が近づいたところで **Q** を押してください。

| 移動 | 攻撃 | 防御・弾き | 回避 | 突進斬り | 奥義 |
| --- | --- | --- | --- | --- | --- |
| WASD | J | K | Space | E | Q |

タッチ操作とゲームパッドにも対応。表示言語は日本語、英語、中国語（簡体字・繁体字）、韓国語です。

## 新旧のバージョン

Claude Fable 5.2で作った初代を、GPT-6.3 Astraでリメイクしました。キャラクターや街の造形、弾きと反撃のテンポ、月蝕から斬撃に入る奥義の演出に手を入れています。

| 版 | ゲーム | ソースと制作記録 |
| --- | --- | --- |
| Astra 6.3 | [リメイク版を遊ぶ](https://eclipse-tokyo-afterglow.funnypenny1.chatgpt.site/) | [現在のコード](src/) ・ [制作ノート](notes/ASTRA_6_3.md) |
| Fable 5.2 ・ Alpha 16 | [旧版を遊ぶ](https://claude.ai/artifact/StXe8pLTTrnpY9w539RQvL) | [旧版のREADME・コード・動画](https://github.com/shim0114/eclipse-tokyo/blob/f08bdffc2018003dfe02439a749d45c9fbbe3615/README.ja.md) ・ [旧版のClaudeスキル](.claude/skills/) |

[さらに前のBeta版](https://claude.ai/artifact/CyjqtkvLjsEodbUcUfVP6B) ・ [Alpha版の動画集](docs/demo.html)

## ビルドとテスト

[docs/index.html](docs/index.html) をダウンロードし、WebGL対応ブラウザで開くと遊べます。ソースからビルドする場合はNode.js 22以降を使います。

```sh
npm ci
npm run build:min
npm run check:combat
node tools/check-action.mjs
node tools/check-clash.mjs
```

出力先は `dist/index.html` です。`npm run pages` を実行すると、リポジトリ内の `docs/index.html` も更新します。どちらのコマンドも公開サイトへのデプロイは行いません。

- [src/](src/) にキャラクター、モーション、戦闘、ステージ、エフェクトのコードがあります。
- [tools/render/](tools/render/) はLinuxでの描画確認用、[tools/blender/](tools/blender/) は立体モデルの生成用です。
- [tools/i18n/](tools/i18n/) の翻訳表から言語データを再生成するには、Pythonと `opencc-python-reimplemented` が必要です。

## クレジットとライセンス

- [three.js r128](vendor/three.min.js) © three.js authors、MITライセンス
- [同梱フォントとライセンス](vendor/fonts/)　Chakra Petch、Dela Gothic One、Yuji Boku、Zen Antique、Zen Kaku Gothic New。いずれもSIL Open Font License
- ビルドと検証にesbuild、Playwright、Fontsourceを使用

このプロジェクト独自のキャラクター、デザイン、コード、音楽については、別途ライセンスを定めるまですべての権利を留保します。
