# Builds src/core/i18n_data.js from translations.tsv (ja, en, zh-Hans, ko; one text of the game per line).
# A line whose first field starts with a place name and a colon ("logo:月蝕") is the wording used only inside an element marked data-i18n="logo".
# Traditional Chinese is converted from the Simplified column (OpenCC, Taiwan phrasing): pip install opencc-python-reimplemented
# usage: python3 tools/i18n/build.py            (from the repository root)
#        python3 tools/i18n/build.py --check    also lists the texts in src/ that have no line in the sheet yet
import sys, os, json, re, subprocess, tempfile
from opencc import OpenCC
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
cc = OpenCC('s2twp')
# Lines whose Traditional wording is set by hand (by the Japanese text): what to change in OpenCC's result.
ZHT = {'斬って奥義を溜める': ('積攢', '累積'), 'チュートリアル': ('教程', '教學'), 'クイックスタート・チュートリアル': ('教程', '教學'),
  '斬る、弾く、弾丸を返す、避ける。東京湾の水上舞台で一段ずつ身につけたら、ミカゲとの手合わせへ。': ('舞臺', '舞台')}
def trad(ja, zh):
    t = cc.convert(zh)
    return t.replace(*ZHT[ja]) if ja in ZHT else t
keys, en, zhs, zht, ko = [], [], [], [], []
templ = []
for n, line in enumerate(open(os.path.join(HERE, 'translations.tsv'), encoding='utf-8')):
    line = line.rstrip('\n')
    if n == 0 or not line.strip(): continue
    p = [x.strip() for x in line.split('\t')]
    if len(p) != 4: sys.exit(f'translations.tsv:{n + 1}: {len(p)} fields')
    if '{n}' in p[0]: templ.append(p); continue          # (a text with a number in it: becomes a rule below)
    keys.append(p[0]); en.append(p[1]); zhs.append(p[2]); zht.append(trad(p[0], p[2])); ko.append(p[3])
# ---- text built round numbers and names. $1: the captured text as it is; %1: the captured text, translated.
R = [
 (r'肌のトーン (\d+)', 'Skin tone $1', '肤色 $1', '피부 톤 $1'),
 ('ストーリー：第(\\d+)幕「(.+?)」の続きから', 'Story: resume Act $1, %2', '剧情：继续第$1幕“%2”', '스토리: 제$1막 ‘%2’ 이어하기'),
 ('ストーリー：第(\\d+)幕「(.+?)」をはじめる', 'Story: start Act $1, %2', '剧情：开始第$1幕“%2”', '스토리: 제$1막 ‘%2’ 시작'),
 ('ACT (\\d+) / (.+)', 'ACT $1 / %2', '第$1幕 / %2', '제$1막 / %2'),
 ('月片を(\\d+)個、受け取りました。', 'Received $1 Moon Shards.', '已领取 $1 枚月片。', '월편 $1개를 받았습니다.'),
 ('全幕クリア 勲 (\\d+)', 'All acts cleared · Honors $1', '全幕通关 · 功勋 $1', '전 막 클리어 · 공훈 $1'),
 ('勲 (\\d+)', 'Honors $1', '功勋 $1', '공훈 $1'),
 ('(.+?)と対決', 'Challenge %1', '挑战%1', '%1 대결'),
 ('(.+?) · 物語', '%1 · Story', '%1 · 剧情', '%1 · 스토리'),
 ('(.+?)をクリアしました。', 'Cleared %1.', '已通关%1。', '%1 클리어.'),
 ('(土蜘蛛|ヒバナ|ホオズキ|八咫烏|ミカゲ) 撃破', 'Defeated %1', '已击败%1', '%1 격파'),
 ('(\\d+)（主 (\\d+)）', '$1 (bosses $2)', '$1（首领 $2）', '$1 (보스 $2)'),
 ('無限月蝕 — (.+?) (\\d+) 周目', 'Endless Eclipse — %1 · Lap $2', '无限月蚀 — %1 · 第$2轮', '무한 월식 — %1 · $2회차'),
 ('(決闘|精鋭|総攻撃) (主まで .+)', '%1 · %2', '%1 · %2', '%1 · %2'),
 ('第 (\\d+) 波 (.+?) 新記録', 'Wave $1 · %2 · New record', '第$1波 · %2 · 新纪录', '제$1웨이브 · %2 · 신기록'),
 ('([一二三四五]ノ段) — (.+)', '%1 — %2', '%1 — %2', '%1 — %2'),
 ('([一二三四五]ノ段) · 残り (\\d+) · (.+)', '%1 · $2 left · %3', '%1 · 剩余 $2 · %3', '%1 · 남은 수 $2 · %3'),
 ('WAVE (\\d+) / (\\d+) — (.+)', 'WAVE $1 / $2 — %3', '第$1 / $2波 — %3', '웨이브 $1 / $2 — %3'),
 ('WAVE (\\d+)/(\\d+) · 残り (\\d+) · (.+)', 'WAVE $1/$2 · $3 left · %4', '第$1/$2波 · 剩余 $3 · %4', '웨이브 $1/$2 · 남은 수 $3 · %4'),
 ('肌の色 (\\d+)', 'Skin tone $1', '肤色 $1', '피부색 $1'),
 ('(髪|毛先|瞳|衣装|白地|差し色)の色', '%1 color', '%1颜色', '%1 색상'),
 ('全幕クリア\\s+勲 (.+)', 'All acts cleared · Honors $1', '全幕通关 · 功勋 $1', '전 막 클리어 · 공훈 $1'),
 (r'(\d+)連弾き — 体勢崩し', '$1 parries in a row — Posture Break', '$1连弹反 — 破势', '$1연속 튕겨내기 — 자세 붕괴'),
 (r'打ち返し (\d+)往復', 'Rally: $1 returns', '对打 $1个来回', '받아치기 $1왕복'),
 (r'打ち返し (\d+)往復 — 受け損ねた', 'Rally: $1 returns — she missed the catch', '对打 $1个来回 — 她没接住', '받아치기 $1왕복 — 받아내지 못했다'),
 (r'反射成功 — 結界 あと (\d+) 回', 'Reflected — barrier: $1 left', '反射成功 — 结界 还剩 $1 次', '반사 성공 — 결계 앞으로 $1회'),
 (r'(.+) — 結界 あと (\d+) 回', '%1 — barrier: $2 left', '%1 — 结界 还剩 $2 次', '%1 — 결계 앞으로 $2회'),
 (r'(.+) — 3 回反射で結界崩壊', '%1 — 3 reflections break the barrier', '%1 — 反射 3 次结界崩溃', '%1 — 3회 반사로 결계 붕괴'),
 (r'難易度：(.+?)\s*／\s*基礎能力・太刀固定', 'Difficulty: %1 / base stats, blade fixed', '难度：%1 ／ 基础能力·太刀固定', '난이도: %1 / 기초 능력·태도 고정'),
 (r'(\d+)歳', 'Age $1', '$1岁', '$1세'),
 (r'難易度 (.+?)\s*· 三形態', 'Difficulty: %1 · three forms', '难度 %1 · 三形态', '난이도 %1 · 3형태'),
 (r'第(\d)形態 / 3\s+·\s+(.+?)\s+·\s+弾き (\d+)\s+·\s+被弾 (\d+)', 'Form $1 / 3  ·  %2  ·  Parries $3  ·  Hits taken $4', '第$1形态 / 3  ·  %2  ·  弹反 $3  ·  被击 $4', '제$1형태 / 3  ·  %2  ·  튕겨내기 $3  ·  피격 $4'),
 (r'これで (\d+) 勝。次の一太刀へ。', 'That makes $1 wins. On to the next cut.', '这样就是 $1 胜。向下一刀迈进。', '이것으로 $1승. 다음 한 칼로.'),
 (r'\+(\d+)（うち段位 \+(\d+)）\s*所持 ◆ (\d+)', '+$1 (rank bonus +$2)  Held ◆ $3', '+$1（其中段位 +$2） 持有 ◆ $3', '+$1 (그중 단위 +$2)  보유 ◆ $3'),
 (r'(\d+) 波 · (\d+) 体', '$1 waves · $2 enemies', '$1 波 · $2 体', '$1 웨이브 · $2기'),
 (r'第 (\d+) 波 突破', 'Wave $1 cleared', '第 $1 波 突破', '제 $1 웨이브 돌파'),
 (r'第 (\d+) 波', 'Wave $1', '第 $1 波', '제 $1 웨이브'),
 (r'第 (\d+) 波\s+(.+)', 'Wave $1  %2', '第 $1 波 %2', '제 $1 웨이브 %2'),
 (r'主まで (\d+) 新記録', '$1 to the lord · New record', '距离主出现 $1 · 新纪录', '주인까지 $1 · 신기록'),
 (r'主まで (\d+)', '$1 to the lord', '距离主出现 $1', '주인까지 $1'),
 (r'(\d+) 撃破', '$1 kills', '击破 $1', '$1 격파'),
 (r'無傷\s*◆ \+(\d+)', 'No damage  ◆ +$1', '无伤 ◆ +$1', '무상 ◆ +$1'),
 (r'無限月蝕 — (.+)', 'Endless Eclipse — %1', '无限月蚀 — %1', '무한 월식 — %1'),
 (r'(\d+) 周目', 'Lap $1', '第 $1 周目', '$1회차'),
 (r'（主 (\d+)）', '(lords $1)', '（主 $1）', '(주인 $1)'),
 (r'\+(\d+)\s+所持 ◆ (\d+)', '+$1  Held ◆ $2', '+$1 持有 ◆ $2', '+$1  보유 ◆ $2'),
 (r'次の一つまで あと ◆ (\d+)', '◆ $1 until the next one', '距离下一个还差 ◆ $1', '다음 하나까지 앞으로 ◆ $1'),
 (r'斬 \+(\d+)%', 'Slash +$1%', '斩 +$1%', '베기 +$1%'),
 (r'あと (\d+)', '$1 to go', '还差 $1', '앞으로 $1'),
 (r'カグヤ様、本日の補給が届きました！ 月片 ◆ \+(\d+) です。', "Lady Kaguya, today's supply has arrived! Moon Shards ◆ +$1.", '辉夜大人，今日的补给到了！月片 ◆ +$1。', '카구야 님, 오늘의 보급이 도착했어요! 월편 ◆ +$1입니다.'),
 (r'勲の褒美、月片 ◆ \+(\d+) をお預かりしています！', "I'm holding your honor reward: Moon Shards ◆ +$1!", '功勋的奖励，月片 ◆ +$1，我替您保管着！', '공훈의 포상, 월편 ◆ +$1을 맡아 두고 있어요!'),
 (r'(\d+) 日目', 'Day $1', '第 $1 天', '$1일차'),
 (r'物語モード：第(\d+)幕「(.+?)」の続きから', 'Story Mode: continue Act $1, "%2"', '故事模式：从第$1幕“%2”继续', "스토리 모드: 제$1막 '%2'부터 이어서"),
 (r'物語モード：第(\d+)幕「(.+?)」をはじめる', 'Story Mode: begin Act $1, "%2"', '故事模式：开始第$1幕“%2”', "스토리 모드: 제$1막 '%2' 시작"),
 (r'第(\d+)幕「(.+?)」の続きから', 'Continue: Act $1, %2', '继续：第$1幕“%2”', "이어서: 제$1막 '%2'"),
 (r'第(\d+)幕「(.+?)」から', 'Act $1: %2', '第$1幕“%2”', "제$1막 '%2'"),
 (r'第(\d+)幕「(.+?)」から、物語を再開。', 'Resume the story from Act $1, "%2".', '从第$1幕“%2”起，继续故事。', "제$1막 '%2'부터 스토리를 재개."),
 (r'本日の補給：月片 (\d+) を受け取れます', 'Daily Supply: $1 Moon Shards available', '今日补给：可领取月片 $1', '오늘의 보급: 월편 $1 수령 가능'),
 (r'決闘の戦績：(\d+)人中(\d+)人に勝利', 'Duel records: defeated $2 of $1', '决斗战绩：$1人中战胜$2人', '결투 전적: $1명 중 $2명에게 승리'),
 (r'(\d+) / (\d+) 人に勝利', 'Defeated $1 / $2', '战胜 $1 / $2 人', '$1 / $2명에게 승리'),
 (r'一対一決闘：(\d+)人の騎士、各三つの形態', 'One-on-One Duel: $1 knights, three forms each', '一对一决斗：$1位骑士，各有三种形态', '1대1 결투: $1명의 기사, 각 3형태'),
 (r'月を斬った者\s+勲 (.+)', 'One Who Cut the Moon · Honors $1', '斩月者 功勋 $1', '달을 벤 자 · 공훈 $1'),
 (r'月読流 継承者\s+勲 (.+)', 'Heir of the Tsukuyomi Style · Honors $1', '月读流 继承者 功勋 $1', '츠쿠요미류 계승자 · 공훈 $1'),
 (r'絆 (\d+)', 'Bond $1', '羁绊 $1', '인연 $1'),
 (r'勲「(.+?)」\s+◆ \+(\d+)', 'Honor "%1"  ◆ +$2', '功勋“%1” ◆ +$2', "공훈 '%1' ◆ +$2"),
 (r'勲 (\d+) / (\d+)\s*｜\s*月片は戦いの記録。能力値は常に初期性能です。', 'Honors $1 / $2 | Moon Shards are a record of your fights. Stats are always the base stats.', '功勋 $1 / $2 ｜ 月片是战斗的记录。能力值始终为初始性能。', '공훈 $1 / $2 ｜ 월편은 전투의 기록. 능력치는 항상 초기 성능입니다.'),
 (r'難易度 (.+?) 固定', 'Difficulty: %1 (fixed)', '难度 %1 固定', '난이도 %1 고정'),
 (r'難易度 (.+)', 'Difficulty: %1', '难度 %1', '난이도 %1'),
 (r'(\d+:\d\d(?:\.\d+)?)\s+·\s+弾き (\d+)\s+·\s+被弾 (\d+)', '$1  ·  Parries $2  ·  Hits taken $3', '$1  ·  弹反 $2  ·  被击 $3', '$1  ·  튕겨내기 $2  ·  피격 $3'),
 (r'一対一決闘：(\d+)人の騎士', 'One-on-One Duel: $1 knights', '一对一决斗：$1位骑士', '1대1 결투: $1명의 기사'),
 (r'(\d+)体', '$1 units', '$1体', '$1기'),
 (r'(\d+)/(\d+) 波 制圧 · 次の一団に備えよう', 'Wave $1/$2 secured · brace for the next group', '$1/$2 波 制压 · 准备迎接下一队', '$1/$2 웨이브 제압 · 다음 무리에 대비하자'),
 (r'(\d+)/(\d+) 波を制圧。(.*)', 'Wave $1/$2 secured. %3', '$1/$2 波制压。%3', '$1/$2 웨이브 제압. %3'),
 (r'訓練 (\d+) / (\d+)', 'Training $1 / $2', '训练 $1 / $2', '훈련 $1 / $2'),
 (r'(.+?)\s+耐久 残り(\d+)秒', '%1  Endurance: $2 s left', '%1 持久 剩余$2秒', '%1 내구 남은 $2초'),
 (r'(近衛剣聖|紅晶の騎士|水鏡の剣姫|黒冠の剣王|超越者|近衛銃姫|近衛鬼姫) (ミカゲ|ツバキ|シズル|ナギ|アストレア|ヒバナ|ホオズキ)', '%2, %1', '%1 %2', '%1 %2'),
]
for s, e, z, k in templ:
    R.append((re.escape(s).replace(r'\{n\}', r'(\d+)'), e.replace('{n}', '$1'), z.replace('{n}', '$1'), k.replace('{n}', '$1')))
rules = [[r, e, z, cc.convert(z), k] for r, e, z, k in R]
# Whole labels only. Each {n} is a numeric field, in source order.
labels = {}
for line in open(os.path.join(HERE, 'labels.tsv'), encoding='utf-8').read().splitlines()[1:]:
    if not line.strip(): continue
    src, ja, english, zh, kr = line.split('\t')
    if any(x.count('{n}') != src.count('{n}') for x in (ja, english, zh, kr)):
        sys.exit(f'labels.tsv: mismatched counters for {src}')
    labels[src] = [ja, english, zh, trad(ja, zh), kr]
js = '// GENERATED by tools/i18n/build.py from tools/i18n/translations.tsv. Do not edit by hand.\n'
js += 'export const I18N = ' + json.dumps({'keys': keys, 'en': en, 'zhs': zhs, 'zht': zht, 'ko': ko, 'rules': rules, 'labels': labels}, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'src', 'core', 'i18n_data.js'), 'w', encoding='utf-8').write(js)
print(len(keys), 'texts,', len(rules), 'rules,', len(js.encode('utf-8')) // 1024, 'KB')
if '--check' in sys.argv:
    folder = tempfile.TemporaryDirectory()
    tmp = os.path.join(folder.name, 'now.json')
    subprocess.run([sys.executable, os.path.join(HERE, 'extract.py'), os.path.join(ROOT, 'src'), tmp], check=True, stdout=subprocess.DEVNULL)
    have = set(keys) | {t[0] for t in templ}
    lack = [x for x in json.load(open(tmp, encoding='utf-8')) if ' '.join(x['s'].split()) not in have]
    folder.cleanup()
    print(len(lack), 'texts in src/ without a line in the sheet:')
    for x in lack: print('  ', x['in'], '|', x['s'])
