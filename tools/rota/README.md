# 渋谷の変わる画面の番組表(ROTA)を探した道具

`src/world/stage1.js` の `ROTA`(五つの画面それぞれの番組の並びと、切り替えの順)は、ここの探索で決めた。

- `anneal_faces.py <seed> <秒> CMYCSYMS 1234` … 焼きなまし。`CMYCSYMS` は横長の二面(NW と、その一歩先を行く CON)の八歩の並び
  (C 外出禁止 / M ヨイヤミ / Y YOI / S STRIDE)。`1234` は CON・NW・NE・SW が巨大ビジョンの何歩あとに切り替わるか。
  NE は YOI を、SW は NIGHT SIGNAL を流さない(同じ壁に印刷の看板があるため)。`anneal.py` はその制限なしの版。
- `verify.py <BIG 8文字> <NE 16文字> <SW 16文字> [描き直しの遅れ秒]` … 連続時間での検算。静止画の面は切り替えの前 14% から次の絵が
  割り込む、ライブの面は描き直しが遅れる、という実際の動きで、同じ広告が二面に出る瞬間が無いこと、面から面へ移るまでの最短の間を出す。

文字: H HARUKA / G NIGHT SIGNAL / Y YOI / O ORBIT / M ヨイヤミ / K MIKAZUKI / S STRIDE / B TSUKI BEAUTY / C 外出禁止。
採用した表: BIG `YGSBMGOB`、NE `OKGOKHGKSHMOHKGH`、SW `SOMHOKYHKOHKOHYK`。
ゲーム側にも検算がある: ステージを作るときに `rotaCheck()` が走り、二面が重なる並びなら console に警告を出す
(`__G.stage.dbg.rota(t)` / `rotaCheck()` / `rotaLive()`)。
