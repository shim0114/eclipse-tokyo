# 3D描画テスト

Linux、Node 24、Mesa EGL、GLES 3 を使う。ゲームのビルドやブラウザでのプレイにこのツールの依存は不要。ルートで通常の依存を入れたあと、必要な場合のみ実行する。

```sh
npm install --prefix tools/render --no-package-lock
node --no-warnings tools/render/ward.mjs stage1 akiba
W=640 SHOT=2 OFFSET_SECONDS=6 LITE=1 node --no-warnings tools/render/ward.mjs akiba
W=960 F=12,18,30,56,71,116,144,162,180 node --no-warnings tools/render/ultimate.mjs
FRAMES_DIR=out/portrait W=432 H=768 node --expose-gc --no-warnings tools/render/ultimate.mjs
FRAMES_DIR=out/arrival W=768 F=100,162,255,340 node --expose-gc --no-warnings tools/render/arrivals.mjs
DRY=1 LITE=1 F=1250 node --expose-gc --no-warnings tools/render/arrivals.mjs
```

出力は out/frames。街は実際の街歩き視点を使う。FALLBACK=1 で広告の読み込み前も確認できる。LITE は軽量モデルのチェック用で、端末の性能を再現するものではない。

戦闘は毎秒60ステップで、カグヤをミカゲの正面に置き、必殺技を発動させる。技の進行、カメラ、演技、ヒット、納刀はゲーム本体のロジックを使用。相手の行動選択は固定し、DOM、振動、音声出力などは省く。DRY=1 でフレーム保存を省略できる。

GL ラッパーはこのプロジェクトの Three.js で使う処理のみを対象とする。ブラウザの文字レイアウト、実際の音量、実機の描画速度とタッチ操作は別途プレイで確認する。

解像度とアスペクト比を変えて比較するときは `FRAMES_DIR=out/portrait` のように出力先を分ける。動画用に全コマを書き出す場合は以下の例を使う。一度に複数の解像度を実行すると大きなメモリが必要になる。

```sh
LP_NUM_THREADS=4 W=1152 F=$(seq -s, 0 335) node --expose-gc --no-warnings tools/render/ultimate.mjs
```

「残心」は60 Hzで全336コマ。130で水墨、142で戦闘に戻る。接触は154、162、168、174、180、186、201。265で納刀し、267でダメージを確定する。最後は追従カメラに戻る。
HZ で更新速度、QUIET=1 で動きを減らす設定、PREWARM=1 でタイトル待機中の準備を模擬する。MULTI=1 で巻き込み範囲、CANCEL=175 で連撃中の中断と復帰を検証できる。
音声を確認するには tools/check-audio-switches.mjs 冒頭の試験用依存を入れ、node tools/render/ending_audio.mjs を実行する。出力は48 kHzのステレオ float32。既定では SE.f32、BGM=1 で BGM.f32。
街の確認には stage1 の 0 と 2、akiba の 0 と 3 を使う。秋葉原の高架を動かすときは電気街の両側で列車が建物に重ならないことも確認する。

```sh
node tools/render/signals.mjs
N=32 W=704 FOLLOW=1 node --no-warnings tools/render/sky.mjs stage1 akiba tower
N=32 W=704 FOLLOW=1 LOW=1 node --no-warnings tools/render/sky.mjs stage1 akiba tower
```

`signals` は現在のシェーダーの広告選択と時計を抜き出し、10分相当を GLES で実行する。秋葉原は切り替え途中の広告も含めて重複を検出する。渋谷は面ごとの番組の割り当てを検査する。

`sky` は追従カメラの見通しを不透明な三角形から推定する。空の面積の分母は画面全体。標準の引きは5.2 m、角度はステージごとの値を使用。ターゲットの位置や距離で値は変わる。透明なオブジェクトや技の演出は計算から外れているので、空の見え方は実際の画面でも必ず確認する。
