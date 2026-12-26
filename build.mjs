// Bundles src/<entry>.js and inlines it into an HTML template.
// usage: node build.mjs [game] [preview] [--minify] [--pages]
import { loadingStyles } from './tools/loading-art.mjs';
import { jpFonts } from './tools/font-pack.mjs';
import esbuild from 'esbuild';
import fs from 'fs';

const flags = process.argv.slice(2).filter((a) => a.startsWith('--')), targets = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const all = {
  preview: { entry: 'src/preview.js', template: 'src/preview.html', out: 'dist/preview.html' },
  game: { entry: 'src/main.js', template: 'src/index.html', out: 'dist/index.html', worker: 'src/game/audio_worker.js' },
};
// --minify (or MINIFY=1): the build that is published.  --pages: also copy the game to docs/index.html (GitHub Pages serves /docs).
const minify = process.env.MINIFY === '1' || flags.includes('--minify'), pages = flags.includes('--pages');
// A brace too many in a style sheet does not fail anywhere: the browser quietly throws away the rule that follows it. (One
// stray `}` after the cut-in's media block once cost every panel its z-index, and the panels opened underneath the lobby.)
// So the build refuses a sheet whose braces do not pair up, and says where.
function cssBraces(css, label, firstLine = 1) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''));
  let depth = 0, line = firstLine;
  for (const ch of body) {
    if (ch === '\n') line++;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth < 0) throw new Error(`${label}: a closing brace with nothing open, line ${line}`);
  }
  if (depth) throw new Error(`${label}: ${depth} block(s) never closed`);
}
fs.mkdirSync('dist', { recursive: true });
// The two Latin faces the screens are drawn in, and the kana of the logo, travel inside the page (SIL OFL; the licences are
// beside the files in vendor/fonts): a page that cannot reach a font server keeps its lettering.
const face = (family, weight, file, range) => `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync('vendor/fonts/' + file).toString('base64')}) format('woff2');unicode-range:${range}}`;
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const fonts = [face('Dela Gothic One', 400, 'dela-gothic-one-latin.woff2', LATIN), face('Dela Gothic One', 400, 'dela-gothic-one-kana.woff2', 'U+3001-3002,U+300C-300D,U+3041-3096,U+30A1-30FC,U+6708,U+8755,U+6771,U+4EAC,U+5149,U+5203,U+59EB'),
  ...[500, 600, 700].map((w) => face('Chakra Petch', w, `chakra-petch-latin-${w}.woff2`, LATIN))].join('\n');
for (const name of (targets.length ? targets : Object.keys(all))) {
  const t = all[name];
  if (!fs.existsSync(t.entry)) continue;
  const r = await esbuild.build({ entryPoints: [t.entry], bundle: true, format: 'iife', write: false, minify, target: 'es2019', legalComments: 'none', charset: 'utf8', loader: { '.css': 'text' } });
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const template = fs.readFileSync(t.template, 'utf8');
  for (const m of template.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) cssBraces(m[1], t.template, template.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length);
  for (const f of fs.readdirSync('src/game').filter((n) => n.endsWith('.css'))) cssBraces(fs.readFileSync('src/game/' + f, 'utf8'), 'src/game/' + f);
  let html = template.replace('/*__BUNDLE__*/', () => js).replace('/*__FONTS__*/', () => fonts + jpFonts());
  if (name === 'game') {
    html = html.replace('/*__BATTLE__*/', () => fs.readFileSync('src/game/battle.css', 'utf8'));
    html = html.replace('/*__LOADING__*/', () => loadingStyles(fs.readFileSync('src/game/loading.css', 'utf8')));
    html = html.replace('/*__NIGHT__*/', () => fs.readFileSync('src/game/night.css', 'utf8'));
  }
  // Keep the distributed game genuinely portable: r128 ships with the source.
  // Fonts can fall back locally; rendering must never depend on a CDN request.
  const three = fs.readFileSync('vendor/three.min.js', 'utf8').replace(/<\/script/gi, '<\\/script');
  html = html.replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js"><\/script>/, () => `<script>${three}</script>`);
  if (t.worker) {       // a second, small bundle carried in the page as text: the engine starts a worker from it (sound effects rendered off the main thread)
    const w = await esbuild.build({ entryPoints: [t.worker], bundle: true, format: 'iife', write: false, minify, target: 'es2019', legalComments: 'none' });
    html = html.replace('/*__WORKER__*/', () => w.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
  }
  fs.writeFileSync(t.out, html);
  console.log(`${t.out}: ${(html.length / 1024).toFixed(1)} KB`);
  if (pages && name === 'game') { fs.mkdirSync('docs', { recursive: true }); fs.copyFileSync(t.out, 'docs/index.html'); console.log('docs/index.html: copied'); }
}
