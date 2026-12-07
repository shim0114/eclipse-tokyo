// Prints the saved look (JSON) of the heroine after the Santa outfit is chosen in the wardrobe: the title scene starts from it.
// usage: node tools/film/util/getlook.mjs [html] > tools/film/looks/santa.json
import path from 'path';
import { pathToFileURL } from 'url';
import { chromium } from '../../lib/pw.mjs';
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'dist/index.html')).href);
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.noRender = true; G.flow.enterLobby(true); });
await page.waitForTimeout(1500);
await page.evaluate(() => { document.getElementById('m-custom').click(); });
await page.waitForTimeout(1200);
await page.evaluate(() => { document.querySelector('#c-outfit .chip:nth-child(5)').click(); });
await page.waitForTimeout(800);
console.log(await page.evaluate(() => JSON.stringify(G.look)));
await browser.close();
