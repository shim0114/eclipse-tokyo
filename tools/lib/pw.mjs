// Finds Playwright for the check tools and the film kit: the repository's own install first (`npm install`), then the
// folder named by PLAYWRIGHT_DIR (a Playwright package that lives somewhere else on this machine).
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// The game's web fonts as local files (the @fontsource packages are devDependencies): the tools that need real typefaces
// answer the page's Google Fonts requests from here.
export const FONTS = path.join(ROOT, 'node_modules', '@fontsource');
function load() {
  const tried = [];
  for (const p of ['playwright', process.env.PLAYWRIGHT_DIR].filter(Boolean)) {
    try { return require(p); } catch (e) { tried.push(p); }
  }
  throw new Error(`Playwright not found (tried: ${tried.join(', ')}). Run \`npm install\` and \`npx playwright install chromium\` in the repository root, or set PLAYWRIGHT_DIR.`);
}
export const { chromium } = load();
