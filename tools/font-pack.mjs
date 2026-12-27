// Normal builds only read the vendored subsets. After editing the Japanese text,
// run "node tools/font-pack.mjs --refresh" with fonttools[woff] in PYTHON.
import { readFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const fonts = [
  ['Zen Antique', 'zen-antique', 400],
  ['Zen Kaku Gothic New', 'zen-kaku-gothic-new', 700],
];
const file = name => resolve(root, 'vendor/fonts', name);
const license = family => file('OFL-' + family.replaceAll(' ', '') + '.txt');
const subset = (id, weight) => file(id + '-game-' + weight + '.woff2');

export function jpFonts() {
  return fonts.map(([family, id, weight]) => {
    const data = readFileSync(subset(id, weight)).toString('base64');
    const notice = readFileSync(license(family), 'utf8')
      .replaceAll('http://scripts.sil.org/OFL', 'https://openfontlicense.org/');
    // Carry copyright and permission notices into the standalone file too.
    return `/* ${notice} */\n@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${data}) format('woff2')}`;
  }).join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv.includes('--refresh')) {
  const extra = '月下演武 すぐに戦闘 ゲーム開始 朧月・千刃繚乱 月蝕トーキョー 奥義満タン 三連戦 月影の水庭 満月の舞台で三波を迎え撃つ。波紋 残月 花吹雪 奥義が使えます 敵が現れたら奥義で一掃しよう。白い閃きを弾き、反撃しよう。最後の一団。大槌の赤い予兆は回避しよう。音声 全画面 操作 戦闘開始 照準に向かって進む 月煌 湾岸 東京湾 鏡花水月 旋風 刀雨 鬼神 月を映す水面で、刀兵と近衛機を倒す。';
  // The Japanese package already includes the Latin alphabet, numerals and punctuation.
  // Keep ASCII space so document.fonts.load() preloads the files before signs are drawn.
  const pack = String.raw`
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
src, dest, extra = sys.argv[1:]
text = extra + ''.join(f.read_text(encoding='utf8') for f in Path('src').rglob('*')
    if f.suffix in ('.js', '.html', '.css') and f.name != 'i18n_data.js')
text += ''.join(row.split('\t')[0] for row in Path('tools/i18n/translations.tsv').read_text(encoding='utf8').splitlines())
text += ''.join(row.split('\t')[1] for row in Path('tools/i18n/labels.tsv').read_text(encoding='utf8').splitlines())
wanted = set(map(ord, text)) | set(range(32, 127)) | set(range(0x3041, 0x30ff)) | set(range(0xff01, 0xff5f))
font = TTFont(src, recalcTimestamp=False)
# The packages disagree on the Unicode code for the wave dash and the horizontal bar.
for table in font['cmap'].tables:
    if table.isUnicode():
        for target, fallback in [('〜','～'),('〜','~'),('～','〜'),('―','—')]:
            if ord(fallback) in table.cmap:
                table.cmap.setdefault(ord(target), table.cmap[ord(fallback)])
options = subset.Options()
options.hinting = False
options.layout_features = ['kern','liga','vert','vrt2']
options.drop_tables += ['BASE']
s = subset.Subsetter(options=options)
s.populate(unicodes=wanted)
s.subset(font)
font.flavor = 'woff2'
font.save(dest)
actual = TTFont(dest).getBestCmap()
missing = set(extra + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') - set(map(chr, actual))
if missing:
    raise ValueError('Missing required glyphs: ' + ''.join(sorted(missing)))
print(Path(dest).name, len(actual), 'code points,', Path(dest).stat().st_size, 'bytes')
`;
  for (const [family, id, weight] of fonts) {
    const pkg = resolve(root, 'node_modules/@fontsource', id);
    const src = resolve(pkg, 'files', id + '-japanese-' + weight + '-normal.woff2');
    execFileSync(process.env.PYTHON || 'python3', ['-c', pack, src, subset(id, weight), extra], { cwd: root, stdio: 'inherit' });
    copyFileSync(resolve(pkg, 'LICENSE'), license(family));
  }
}
