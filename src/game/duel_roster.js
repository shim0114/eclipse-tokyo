// Five adult rivals, ordered by threat. Mikage uses the original encounter.
export const DUELISTS = [
  {
    "id": "mikage",
    "name": "ミカゲ",
    "title": "近衛剣聖",
    "en": "MIKAGE",
    "age": 29,
    "school": "月読流・終伝",
    "style": "原点の剣聖。そのままの真剣勝負。",
    "arena": "moon",
    "arenaName": "原作・最終決戦",
    "arenaEn": "THE ORIGINAL MIKAGE ENCOUNTER",
    "desc": "最初の姿、最初の衣装、最初の三形態。仮面、鍔迫り合い、皆既蝕まで、原作の決戦にそのまま挑む。",
    "advice": "最初のミカゲ戦へ。白い閃きを一太刀ずつ弾き、赤い予兆を回避する。",
    "accent": "#d7a8b3",
    "mark": "01",
    "hp": 11000,
    "poise": 220,
    "speed": 4.7,
    "pace": 1,
    "damage": 1,
    "reach": 1,
    "guardCount": 2,
    "dashWeight": 0.57,
    "dashCount": 3,
    "dashWind": 0.72,
    "recovery": 1,
    "look": {
      "ears": false,
      "skin": 0,
      "eyes": "tsuri",
      "bust": 0.5,
      "hip": 0.5,
      "waist": 0.5,
      "hair": "hime",
      "outfit": "moonClassic",
      "hairCol": "#cccee6",
      "tipCol": "#ff4d52",
      "eyeCol": "#d82a3a",
      "suitCol": "#30121c",
      "subCol": "#f2ebeb",
      "accCol": "#ff474d"
    },
    "opening": "おいで、カグヤ。今日は、最後まで付き合うわ。",
    "lines": [
      "その癖、まだ直っていないのね。",
      "——もっと。",
      "迷いは、刃に出るものよ。"
    ],
    "phaseLines": [
      "いいわ。ここからが、奥伝。",
      "見せてあげる。月読流・終伝。"
    ],
    "counter": [
      [
        "a2",
        0.48
      ],
      [
        "a3",
        0.68
      ]
    ],
    "strings": [
      [
        [
          "a1",
          0.5
        ],
        [
          "a2",
          0.3
        ],
        [
          "a3",
          0.62
        ]
      ],
      [
        [
          "a1",
          0.5
        ],
        [
          "a3",
          0.9
        ],
        [
          "a2",
          0.3
        ]
      ],
      [
        [
          "a1",
          0.5
        ],
        [
          "a2",
          0.3
        ],
        [
          "red",
          0.88
        ],
        [
          "a3",
          0.66
        ]
      ],
      [
        [
          "a1",
          0.48
        ],
        [
          "a2",
          0.29
        ],
        [
          "a4",
          0.66
        ],
        [
          "a3",
          0.77
        ],
        [
          "a1",
          0.84
        ]
      ],
      [
        [
          "a1",
          0.48
        ],
        [
          "a2",
          0.29
        ],
        [
          "red",
          0.88
        ],
        [
          "a4",
          0.68
        ],
        [
          "a3",
          1.02
        ],
        [
          "red",
          0.92
        ],
        [
          "a2",
          0.66
        ]
      ]
    ],
    "signature": [
      [
        "a1",
        0.95
      ],
      [
        "a2",
        0.72
      ],
      [
        "a1",
        0.5
      ],
      [
        "a2",
        0.5
      ],
      [
        "a3",
        1
      ],
      [
        "a2",
        0.3
      ],
      [
        "a3",
        0.78
      ]
    ],
    "signatureName": "終伝・蝕ノ太刀 — 七連",
    "rank": 1,
    "legacy": true,
    "phaseNames": [
      "仮面",
      "蝕",
      "皆既蝕"
    ]
  },
  {
    "id": "tsubaki",
    "name": "ツバキ",
    "title": "紅晶の騎士",
    "en": "TSUBAKI",
    "age": 27,
    "school": "紅晶騎士剣",
    "style": "一条の線で地を裂き、空から紅晶を蒔く。",
    "arena": "purgatory",
    "arenaName": "黒焔の煉獄",
    "arenaEn": "THE FALLEN FURNACE",
    "desc": "薔薇の冠、紅晶の胸甲、儀礼盾と旗を纏う西洋の剣士。一直線に駆け抜けた跡には紅晶が立ち並び、空へ上がれば地に紅晶を蒔いて降ってくる。紅晶の生える場所は毎回違い、しばらく残る。その間も剣を止めない。",
    "advice": "白い閃きを弾き切って体勢を崩す。隙はその時だけで、連撃の後は跳んで離れる。赤い直線は彗星の通り道、横へ外れる。空へ上がったら赤い円の外へ、最後に降りてくる大きな円からも離れる。残った紅晶には触れるな。",
    "accent": "#ff5d85",
    "mark": "02",
    "hp": 12500,
    "poise": 235,
    "speed": 5.2,
    "pace": 1.06,
    "damage": 1.08,
    "reach": 1.12,
    "guardCount": 2,
    "dashWeight": 0.24,
    "dashCount": 1,
    "dashWind": 0.9,
    "recovery": 0.94,
    "look": {
      "ears": false,
      "skin": 0,
      "eyes": "tsuri",
      "bust": 0.52,
      "hip": 0.49,
      "waist": 0.4,
      "hair": "silk",
      "outfit": "dress",
      "hairCol": "#b92b34",
      "tipCol": "#e95448",
      "eyeCol": "#bd3443",
      "suitCol": "#381129",
      "subCol": "#f5e4df",
      "accCol": "#ff5d85"
    },
    "opening": "一太刀を、大切に。参ります。",
    "lines": [
      "まだ、早い。",
      "剣先から目を逸らさないで。",
      "……受け止めてみなさい。"
    ],
    "phaseLines": [
      "紅晶よ、刃に応えて。",
      "この剣に、すべてを。"
    ],
    "counter": [
      [
        "a3",
        0.86
      ]
    ],
    "strings": [
      [
        [
          "a3",
          0.91
        ],
        [
          "a1",
          0.42
        ],
        [
          "a3",
          1.16
        ]
      ],
      [
        [
          "a1",
          0.66
        ],
        [
          "red",
          1.08
        ],
        [
          "a3",
          0.79
        ]
      ],
      [
        [
          "a2",
          0.6
        ],
        [
          "a3",
          1.05
        ],
        [
          "a2",
          0.34
        ]
      ],
      [
        [
          "a3",
          0.9
        ],
        [
          "a4",
          0.76
        ],
        [
          "red",
          1.13
        ],
        [
          "a3",
          0.83
        ]
      ],
      [
        [
          "a1",
          0.7
        ],
        [
          "a3",
          1.12
        ],
        [
          "a2",
          0.34
        ],
        [
          "red",
          1.03
        ],
        [
          "a3",
          0.94
        ]
      ]
    ],
    "signature": [
      [
        "a3",
        1.05
      ],
      [
        "a1",
        0.44
      ],
      [
        "a3",
        1.16
      ],
      [
        "a2",
        0.34
      ],
      [
        "a3",
        1.06
      ]
    ],
    "signatureName": "聖紅・薔薇の剣",
    "rank": 2,
    "costume": "crimson",
    "portrait": "crimson",
    "combatStyle": "scarlet",
    "phaseNames": [
      "紅晶",
      "薔薇冠",
      "聖紅の剣"
    ],
    "phaseThresholds": [
      0.66,
      0.33
    ]
  },
  {
    "id": "shizuru",
    "name": "シズル",
    "title": "水鏡の剣姫",
    "en": "SHIZURU",
    "age": 28,
    "school": "水鏡流・細刃",
    "style": "鏡の向こうから、次の刃が来る。",
    "arena": "glass",
    "arenaName": "透晶都市",
    "arenaEn": "THE TRANSLUCENT CITY",
    "desc": "白銀の重甲と極細の剣を纏う、水鏡の騎士。初めから五〜六連の速剣で迫り、第二形態では鎧を脱いで七〜八連へ。最終形態は二体の分身が常に傍らに立ち、本体と交互に斬り込む。",
    "advice": "白く閃いた刃を一太刀ずつ弾いて体勢を削る。連撃の後は水を渡って離れるので、隙は体勢を崩した時だけ。最終形態の分身は、体勢を崩せば一緒に動きを止める。",
    "accent": "#51e6d2",
    "mark": "03",
    "hp": 13900,
    "poise": 245,
    "speed": 6.1,
    "pace": 1.13,
    "damage": 1.12,
    "reach": 1.06,
    "guardCount": 1,
    "dashWeight": 0.34,
    "dashCount": 1,
    "dashWind": 0.72,
    "recovery": 0.86,
    "look": {
      "ears": false,
      "skin": 1,
      "eyes": "tare",
      "bust": 0.5,
      "hip": 0.46,
      "waist": 0.43,
      "hair": "twin",
      "outfit": "dress",
      "hairCol": "#cbc8d8",
      "tipCol": "#a9a0ba",
      "eyeCol": "#7b9fac",
      "suitCol": "#102d48",
      "subCol": "#e9f8f4",
      "accCol": "#51e6d2"
    },
    "opening": "一本、お願いしましょう。焦らず、あなたの間合いで。",
    "lines": [
      "そこにも、流れがあります。",
      "まだ、追えますか。",
      "今度は、こちらです。"
    ],
    "phaseLines": [
      "鎧は、もう要りません。流れを追えますか。",
      "映る刃は、一つではありません。"
    ],
    "counter": [
      [
        "a2",
        0.47
      ],
      [
        "a3",
        0.86
      ]
    ],
    "strings": [
      [
        [
          "a1",
          0.6
        ],
        [
          "a2",
          0.32
        ],
        [
          "a3",
          0.86
        ]
      ],
      [
        [
          "a2",
          0.54
        ],
        [
          "a3",
          1.03
        ],
        [
          "a1",
          0.38
        ]
      ],
      [
        [
          "a1",
          0.52
        ],
        [
          "red",
          0.95
        ],
        [
          "a2",
          0.64
        ]
      ],
      [
        [
          "a2",
          0.56
        ],
        [
          "a1",
          0.33
        ],
        [
          "a3",
          0.96
        ],
        [
          "a2",
          0.42
        ]
      ],
      [
        [
          "a1",
          0.56
        ],
        [
          "a2",
          0.32
        ],
        [
          "a3",
          1.04
        ],
        [
          "red",
          0.88
        ],
        [
          "a2",
          0.64
        ]
      ]
    ],
    "signature": [
      [
        "a1",
        0.8
      ],
      [
        "a2",
        0.38
      ],
      [
        "a3",
        0.98
      ],
      [
        "a1",
        0.43
      ],
      [
        "a3",
        0.94
      ]
    ],
    "signatureName": "秘剣・鏡花水月",
    "rank": 3,
    "costume": "naval",
    "portrait": "naval",
    "combatStyle": "water",
    "phaseNames": [
      "水鏡",
      "流転",
      "鏡花水月"
    ],
    "phaseThresholds": [
      0.66,
      0.33
    ]
  },
  {
    "id": "nagi",
    "name": "ナギ",
    "title": "黒冠の剣王",
    "en": "NAGI",
    "age": 26,
    "school": "黒曜流・破城",
    "style": "黒いドレスから重甲冑へ。封じた力が、やがて黒龍へ至る。",
    "arena": "ruins",
    "arenaName": "白灰の廃城",
    "arenaEn": "THE RUINED WHITE CASTLE",
    "desc": "淡金の髪を下ろし、赤紫を差した黒いドレスで迎える剣王。第二形態では縁の擦れた重い黒甲冑に黒い冠、片肩に外套を掛け、第三形態で黒龍となる。重剣から爪、尾、息吹へ、封じた力を解き放つ。",
    "advice": "剣の形態の隙は、弾いて体勢を崩した時だけ。弾かれても一跳びで離れて構え直す。黒龍は双爪を弾き切ると大きな隙が生まれ、体勢を崩して伏せた胸元へ斬り込める。息吹は赤い扇の横へ抜ける。",
    "accent": "#c63cce",
    "mark": "04",
    "hp": 15800,
    "poise": 570,
    "speed": 5.7,
    "pace": 1.1,
    "damage": 1.65,
    "reach": 1.23,
    "guardCount": 2,
    "dashWeight": 0.82,
    "dashCount": 2,
    "dashWind": 0.78,
    "recovery": 0.93,
    "look": {
      "ears": false,
      "skin": 1,
      "eyes": "tsuri",
      "bust": 0.42,
      "hip": 0.45,
      "waist": 0.42,
      "hair": "bob",
      "outfit": "dress",
      "hairCol": "#d8cfad",
      "tipCol": "#b6a887",
      "eyeCol": "#c6a947",
      "suitCol": "#181820",
      "subCol": "#777686",
      "accCol": "#c63cce"
    },
    "opening": "……この距離で、いい。始めよう。",
    "brief": "カグヤ様、ナギは高エネルギーを蓄えています。剣は見た目より遠くまで届きます！",
    "lines": [
      "届くよ。",
      "次は、後ろ。",
      "……いい反応だ。"
    ],
    "phaseLines": [
      "この鎧が、まだ抑えている。",
      "封を解く。……この姿で、応えよう。"
    ],
    "counter": [
      [
        "a2",
        0.48
      ],
      [
        "a3",
        0.73
      ]
    ],
    "strings": [
      [
        [
          "a3",
          0.73
        ],
        [
          "a2",
          0.38
        ]
      ],
      [
        [
          "a1",
          0.52
        ],
        [
          "a3",
          0.92
        ],
        [
          "a2",
          0.34
        ]
      ],
      [
        [
          "a2",
          0.58
        ],
        [
          "red",
          0.94
        ],
        [
          "a3",
          0.72
        ]
      ],
      [
        [
          "a3",
          0.76
        ],
        [
          "a1",
          0.38
        ],
        [
          "a2",
          0.34
        ],
        [
          "a3",
          0.88
        ]
      ],
      [
        [
          "a1",
          0.56
        ],
        [
          "a3",
          0.94
        ],
        [
          "a2",
          0.34
        ],
        [
          "red",
          0.93
        ],
        [
          "a3",
          0.77
        ]
      ]
    ],
    "signature": [
      [
        "a3",
        0.88
      ],
      [
        "a2",
        0.4
      ],
      [
        "a1",
        0.72
      ],
      [
        "a2",
        0.34
      ],
      [
        "a3",
        1.02
      ]
    ],
    "signatureName": "紫蝕・黒龍の咆哮",
    "rank": 4,
    "costume": "obsidian",
    "portrait": "obsidian",
    "combatStyle": "power",
    "phaseNames": [
      "宵衣",
      "黒冠の甲冑",
      "黒龍・紫蝕"
    ],
    "phaseThresholds": [
      0.66,
      0.33
    ]
  },
  {
    "id": "astraya",
    "name": "アストレア",
    "title": "超越者",
    "en": "ASTRAEA",
    "age": 30,
    "school": "天律・界外",
    "style": "世界そのものが、敵になる。",
    "arena": "astral",
    "arenaName": "界外の星廊",
    "arenaEn": "BEYOND THE CELESTIAL LAW",
    "desc": "天球儀と光環を纏う、時空の支配者。翼から世界へ波動を走らせ、記録した位置への斬撃を凍結し、順序を変えて解放する。転移する本人と、切り裂かれる世界の両方を読む三形態の決戦。",
    "advice": "修羅固定。光の切断線は一撃必殺、翼の波動は3発で敗北。翼の収束を見て波の境界を回避し、転移後の白い閃きは弾く。",
    "accent": "#b6a6ff",
    "mark": "05",
    "hp": 18000,
    "poise": 310,
    "speed": 5.9,
    "pace": 1.17,
    "damage": 1.36,
    "reach": 1.19,
    "guardCount": 1,
    "dashWeight": 0.68,
    "dashCount": 4,
    "dashWind": 0.64,
    "recovery": 0.78,
    "look": {
      "ears": false,
      "skin": 1,
      "eyes": "normal",
      "bust": 0.47,
      "hip": 0.48,
      "waist": 0.4,
      "hair": "silk",
      "outfit": "dress",
      "hairCol": "#e0e1ee",
      "tipCol": "#b6cde7",
      "eyeCol": "#9cbfe3",
      "suitCol": "#211d39",
      "subCol": "#fff2dd",
      "accCol": "#b6a6ff"
    },
    "opening": "さあ。あなたの剣で、天の理を越えて。",
    "brief": "カグヤ様、アストレアは時を司ります。体勢を崩しても時を巻き戻されて、ダウンは取れません！",
    "lines": [
      "その場所は、もう安全ではありません。",
      "次は、時間の隙間から。",
      "まだ、膝をつかないのですね。"
    ],
    "phaseLines": [
      "距離も時も、ここでは私のもの。",
      "生き残れる道を、選びなさい。"
    ],
    "counter": [
      [
        "a2",
        0.48
      ],
      [
        "a3",
        0.74
      ]
    ],
    "strings": [
      [
        [
          "a1",
          0.62
        ],
        [
          "a2",
          0.3
        ],
        [
          "a3",
          0.88
        ]
      ],
      [
        [
          "a2",
          0.6
        ],
        [
          "a1",
          0.3
        ],
        [
          "red",
          0.91
        ]
      ],
      [
        [
          "a3",
          0.9
        ],
        [
          "a2",
          0.35
        ],
        [
          "a4",
          0.72
        ]
      ],
      [
        [
          "a1",
          0.62
        ],
        [
          "a2",
          0.3
        ],
        [
          "a3",
          0.86,
          "tp"
        ],
        [
          "red",
          0.9
        ]
      ],
      [
        [
          "a3",
          0.94,
          "tp"
        ],
        [
          "a2",
          0.32
        ],
        [
          "a1",
          0.68
        ],
        [
          "red",
          1.0
        ],
        [
          "a3",
          0.85
        ]
      ],
      [
        [
          "a1",
          0.64
        ],
        [
          "a2",
          0.3
        ],
        [
          "a4",
          0.72
        ],
        [
          "red",
          0.94
        ],
        [
          "a3",
          0.94,
          "tp"
        ],
        [
          "a2",
          0.38
        ]
      ],
      [
        [
          "a3",
          0.94,
          "tp"
        ],
        [
          "a2",
          0.3
        ],
        [
          "a1",
          0.66
        ],
        [
          "red",
          0.95
        ],
        [
          "a4",
          0.75
        ],
        [
          "a3",
          0.92,
          "tp"
        ]
      ]
    ],
    "signature": [
      [
        "a1",
        1.12
      ],
      [
        "a2",
        0.38
      ],
      [
        "a3",
        0.92
      ],
      [
        "a2",
        0.32
      ],
      [
        "a1",
        0.84,
        "tp"
      ],
      [
        "a2",
        0.38
      ],
      [
        "a3",
        1.02
      ],
      [
        "a1",
        0.44
      ],
      [
        "a2",
        0.32
      ],
      [
        "a3",
        1.1
      ]
    ],
    "signatureName": "天律・十閃",
    "ageLabel": "年齢不詳",
    "rank": 5,
    "costume": "astral",
    "combatStyle": "transcendent",
    "difficulty": "hard",
    "transcendent": true,
    "phaseThresholds": [
      0.66,
      0.33
    ],
    "phaseNames": [
      "星律",
      "因果反転",
      "天墜"
    ],
    "signatureCooldown": 24
  }
];

export const duelistById = id => DUELISTS.find(d => d.id === id) || DUELISTS[0];
export function duelTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const total = Math.floor(seconds), min = Math.floor(total / 60), sec = total % 60;
  return String(min).padStart(2, '0') + ':' + String(sec).padStart(2, '0') + '.' + Math.floor((seconds - total) * 10);
}
