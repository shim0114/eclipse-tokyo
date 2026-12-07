# 調査メモ：プロのキャラクターモデリング工程と、対戦アクションの作り方

2026-12-04 に調べた内容の要約。以後の作業（モデルの見直し、4騎士の戦いの作り込み）で参照する。
本文は要約であり、原文の引用ではない。詳細は末尾の出典を参照。

## A. プロのキャラクターモデリング

### 道具
- 一般的なゲームキャラの流れ：ZBrush（スカルプト）→ Maya／Blender／3ds Max（リトポ・UV・リグ）→ Substance Painter（質感）。服は Marvelous Designer。最後は Unity／Unreal 上で見た目を詰める。
- アニメ調の例：アークシステムワークス（GUILTY GEAR Xrd）は Softimage と Unreal Engine 3。モデリングソフト上でゲームに近いシェーダーをリアルタイム表示し、直した結果をその場で見られるようにしていた。

### 1. どの角度から見ても破綻しないために
- 設定画は三面図で描く。立体として破綻しないように描き、まず素体から描く。
- 「正確な立体」だけではアニメ調の顔は保てない。2Dの顔の輪郭はカメラごとに調整された線なので、固定の3Dメッシュを別の角度から見ると崩れる。
- 対策は大きく3つ。
  - 法線の編集：Xrd は主要な部位すべての法線を手で直して意図しない陰影を消した。顔が最も手作業。陰の出やすさは頂点カラーで部位ごとに制御。
  - 影をマスクで描く：『ウマ娘』は形状どおりの陰影ではアニメ的にならないため、影・ハイライト・リムをマスクで制御。テクスチャ作業の大半がこの調整。
  - カメラに合わせて形を変える：ショットごとに顔を平たくする格子変形（Blender の Flattice など）。Xrd はキーフレームごとにメッシュを変形し、スケールで誇張する。「2Dで考える」＝構図のために正確さを犠牲にする。
- 進め方：開発中に出た「見た目の違和感」をその都度洗い出して対策し、基本仕様を更新し続ける（ウマ娘）。

### 2〜3. どの角度でも魅力を保つ／可愛く魅力的に
- 最終品質は3D上で決まる。リグでシルエットや表情を自由に直せるようにし、ライティング・ポーズ・シルエットの試行回数を増やす（Land-Y 氏）。試行回数の不足が3DCGの課題で、リアルタイムで確認できる環境が鍵。
- キャラごとに専用のライト方向を持たせる（Xrd）。カットシーンではライトもキャラと一緒に動かす。
- 輪郭線は背面法で、線の太さを頂点カラーで制御。髪の束のように面が急に切り替わる所は法線を手で念入りに調整（ウマ娘）。
- 顔の造形は、解剖学的な説得力と、内面を引き出すフォルムの両方。判断できる目を育てるしかない（田島キヨミ氏）。

### 4. 柔らかさ
- DOA「やわらかエンジン」：左右の胸の衝突を実装（以前は見えない壁で、横向きで違和感があった）。衣装ごとに揺れ方を設定（下を固い素材が支えると揺れにくい、など）。設定値の調整が最も手間のかかった作業。2.0 では腕や地面との接触、重力による変形も入れた。
- Kawaii Physics（UE）：元の形を尊重する疑似物理。調整項目が少なく、球・カプセル・平面の当たり判定、骨の長さを保つので破綻しにくい。商用の大作でも使われている。
- 『ウマ娘』：揺れものはエンジニアと仕様から作り直した。手が衣装にめり込む問題は IK と当たり判定の組み合わせで解決。

### このゲームへの当てはめ（提案）
このゲームのモデルはコードで生成しているので、上の道具は使えない。工程の考え方を移す。
1. 全キャラの「ターンテーブル検査」を自動化する：8方向×3高さ＋主要ポーズを一覧に描き出し、違和感を洗い出して仕様に反映する。首の長さのような問題を先に見つける。
2. 顔の陰影を形状任せにしない：顔の影の出方を角度別に制御する（いまは半顔に硬い影が出る場面がある）。
3. カットごとの補正：カットインや勝敗画面など決め絵では、カメラに合わせてポーズ・首・視線・ライトを個別に詰める。
4. 柔らかさ：腕との接触、重力による形の変化、衣装ごとの揺れ設定、頬の柔らかさを順に入れる。

## B. 対戦アクションの作り方（桜井政博氏の公開している考え方）

- 面白さの基本は「リスクとリターン」。危険に近づくほど見返りが大きい関係を作る。両者はおおむね比例させる。
- 格闘ゲームは駆け引きの連続。攻める側にも守る側にもリスクがあり、長所と短所が入れ替わり続けることで駆け引きが生まれる。移動・間合い・投げなどが幅を広げる。
- 良いゲームは、プレイヤーが自分でリスクの大きさを選べる。
- 難易度は対象を決めて意図的に設計する。慣れた人の感覚ではなく客観的に見る。
- 攻撃モーション：予備動作・攻撃・戻りの3部。3Dは補間でもっさりするので誇張する。大きく引き、ぎりぎりまで溜めて一気に動かす。中割りは1フレーム。当たりはその直後。戻りは出よりも長く、同じ軌道の逆再生にしない。
- ヒットストップの8つの工夫：やられ側を強く揺らす／判定は動かさない／地上は横、空中は縦に揺らす／揺れを徐々に弱める／長さを調整する／やられポーズへ中割りを入れる／攻撃側を少しだけ進ませる／カメラ距離で揺れ幅を変える。
- 調整しやすさ：大きさ・重さ・速さなどの数値を表にまとめ、すぐ変えられるようにする。

### 4騎士の戦いへの当てはめ（提案）
- 騎士ごとに「プレイヤーが選ぶリスク」を1つ決めて、それを軸に技を整理する。
  - ツバキ：近くで連撃を最後まで弾くか、離れて結晶に追い込まれるか。
  - シズル：居合や分身を「待って見切る」か、先に動いて抜かれるか。
  - ナギ：重い一撃を弾いて大きな隙を取るか、避けて安全に削るか。
  - アストレア：安全地帯へ逃げるか、危険な位置に残って反撃を取るか。
- 大技ほど予備動作を長く、見返りを大きく。各技の出・当たり・戻りを表にして、比例しているか点検する。
- 騎士の攻撃モーションを「引く→溜める→一気に」に寄せ、ヒットストップの8項目を点検する。

## 出典
- GUILTY GEAR Xrd のアートスタイル（GDC 2015 配布資料）: https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf
- 同講演の日本語記事（GAME Watch）: https://game.watch.impress.co.jp/docs/news/20150307_691725.html
- 『ウマ娘』3Dキャラモデル制作のノウハウ（GAME Watch）: https://game.watch.impress.co.jp/docs/kikaku/1366154.html
- Land-Y 氏『七尾の狐』（CGWORLD）: https://cgworld.jp/feature/201708-cgw229T2-landy-2.html
- 三面図と素体（CGWORLD、MUGENUP の事例）: https://cgworld.jp/article/202302-hs-mugenup.html
- フェイシャルモデリング（CGWORLD、田島キヨミ氏）: https://cgworld.jp/feature/1511-modeling.html
- Flattice（80.lv）: https://80.lv/articles/create-perfect-anime-faces-at-extreme-angles-with-this-blender-tool
- 線画からのリグ最適化（arXiv）: https://arxiv.org/pdf/2609.00732
- キャラ制作の道具立て（80.lv）: https://80.lv/articles/a-detailed-breakdown-of-making-a-sci-fi-ninja-with-zbrush-and-maya
- DOA5 やわらかエンジン 開発者インタビュー（ファミ通）: https://www.famitsu.com/news/201502/12071510.html
- やわらかエンジン2.0（公式）: https://www.gamecity.ne.jp/doax3/yawaraka.html?name=3
- Kawaii Physics（Unreal Engine フォーラム）: https://forums.unrealengine.com/t/kawaii-physics/132732
- 桜井政博氏「リスクとリターン」講演の再録（電ファミニコゲーマー）: https://news.denfaminicogamer.jp/kikakuthetower/171130b/2
- 桜井政博氏「モーション制作の極意」（ファミ通）: https://www.famitsu.com/news/201904/22174831.html
- ヒットストップの8つの工夫（Nintendo Wire のまとめ）: https://nintendowire.com/news/2022/12/12/this-week-in-sakurai-12-5-12-11-fine-tuning-hit-stop-and-cheating-the-system/


---

## C. ステージ全景のカット（エスタブリッシング・ショット）の作り方

決闘の冒頭に、ステージ全体を見せるカットを入れるために調べた（2026-12-04）。出典はこの節の末尾。

### プロのやり方
- **役割**：エスタブリッシング・ショットは「場面の最初に、観客に場所を分からせる」ためのもの。画面サイズ（広い絵）ではなく役割で決まる。ふつうはワイドか超ワイド。
- **長さ**：数秒。場所が伝われば十分で、長居しない。
- **カメラの動きと組み合わせる**：
  - プッシュイン（寄っていく）＝期待を高める。
  - クレーン／ブーム（高い所から降りる）＝場面に引き込み、勢いをつける。スケールを見せる。
  - ティルト（縦に振る）＝高さを見せる。ボスの登場にはゆっくりしたティルトが使われる。
  - パン（横に振る）＝地形やボスのステージを見せる。
  - オービット（回り込む）＝場所全体を見せる、ドローン空撮の定番。
- **構図**：
  - 超ワイドでは人物を小さく置き、周囲の大きさを感じさせる。
  - 前景に物を置いて奥行きの層を作る（水面、岩、草など）。
  - 導線（道、建物の縁など）で視線を主題へ導く。
  - 枠（門、橋、木など）で主題を囲む。
  - 主題は中央に置かず、画面の3分の1ほどに収める。大きな形と小さな形を対比させる（北斎の波と富士）。
- **ローアングル**：下から見上げると、対象が威圧的に見える。
- **位置関係**：全景で、向かい合う2人の位置関係を先に見せる。以後のカットはその向きを保つ（イマジナリーライン）。
- **題字**：場所名や人物名の字幕（タイトルカード）は、出す長さが肝心。長いと没入を切る。

### 流行っている作り方
- **ドローン／FPV風の動き**：空撮は場所を見せる定番になった。回り込み、降下しながらの回り込み、隙間を抜けて見せる、引いて見せる、などの型がある。FPVは空撮からそのまま場面の中へ入り、カットを感じさせない。
- **途切れないカメラ**：近年のアクションゲームでは、演出からプレイへカットなしでつなぐ作りが評価されている（God of War の一続きのカメラ）。
- **ボスの題字**：ボス登場時に名前と異名を出す演出は広く使われている。

### このゲームへの当てはめ
- 4つのステージは、見せ場の建造物をリングの外に置いてある。プレイ中のカメラはカグヤの肩越しなので、全体は映らない。
- 冒頭にワンカットで全景を入れる。約2.4秒、超ワイドで場所を見せ（カメラはゆっくり流す）、そのまま約1.8秒でカグヤの背後へ降りて、プレイのカメラになる。カットは割らない。
- 上から見下ろすと床ばかりになり、建造物と空が入らない（試した）。低い位置から広角で見上げる構図を基本にした。濡れた床の映り込みが前景になる。
- 建造物を画面の左、月を右上、カグヤを右手前、騎士を中央奥に置く（主題を中央に置かない、2人の位置関係を見せる）。
- 4人で動きを変える：ツバキ＝横移動（パララックス）、シズル＝ティルトダウン、ナギ＝回り込み、アストレア＝ブームダウンして月蝕を見上げる。
- 場所名は左下に約2秒。騎士の最初の台詞は、場所名が消えてから出す。
- 再戦では流さない。ボタンで短縮できる。

### 出典（C）
- No Film School「Don't Let Your Establishing Shot Be an Afterthought」: https://nofilmschool.com/good-establishing-shot
- StudioBinder「Establishing Shot」: https://www.studiobinder.com/camera-shots/framing/establishing-shot/
- StudioBinder「Extreme Wide Shot」: https://www.studiobinder.com/blog/extreme-wide-shot/
- PremiumBeat「Create Better Establishing Shots with These Photography Techniques」: https://www.premiumbeat.com/blog/create-better-establishing-shots-using-photography
- PremiumBeat「Stylize Your Storytelling with Character Title Cards」: https://www.premiumbeat.com/blog/stylize-video-with-character-title-cards
- Epic Games（UEFN ドキュメント）「シネマティックスを作成する 3：カメラの動きとフレーミング」: https://dev.epicgames.com/documentation/ja-jp/uefn/making-cinematics-3-camera-movement-and-framing-in-unreal-editor-for-fortnite
- Game Developer「Cutting to the Chase: Cinematic Construction for Gamers」: https://gamedeveloper.com/design/cutting-to-the-chase-cinematic-construction-for-gamers
- PlayStation Blog「Fighting a God: Behind the Scenes of God of War's First Boss Battle」: https://blog.playstation.com/2018/08/16/fighting-a-god-behind-the-scenes-of-god-of-wars-first-boss-battle/
- CGWORLD 赤井紀文「情報を全部描き込んだのに、なぜか見づらい画面になった！」: https://cgworld.jp/regular/vol2.html
- Drone U「14 Types of Shots in Drone Cinematography」: https://www.thedroneu.com/blog/types-of-shots-in-drone-cinematography/
- In Depth Cine「FPV Drones Are Changing Filmmaking」: https://www.indepthcine.com/videos/fpv-drones
- TV Tropes「Boss Banner」: https://tvtropes.org/pmwiki/pmwiki.php/Main/BossBanner
