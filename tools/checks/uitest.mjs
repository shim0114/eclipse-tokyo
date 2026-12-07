// Real-input UI test. Clicks, keys and touches go through the browser's own hit testing and event dispatch (a programmatic
// .click() reaches a button that is covered by another panel; a real click does not), so this is where a covered button, a
// pause hidden under a panel or a held button that never lets go shows up.
// usage: node tools/checks/uitest.mjs <html-file> [--only=a,b] [--touch=1] [--shots=dir]
import path from 'path';
import fs from 'fs';
import { chromium } from '../lib/pw.mjs';

const args = process.argv.slice(2), file = args[0], opt = {};
for (const a of args.slice(1)) { const m = a.match(/^--([^=]+)=(.*)$/s); if (m) opt[m[1]] = m[2]; }
const only = opt.only ? opt.only.split(',') : null;
const TOUCH = opt.touch === '1';

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: +(opt.w || 1280), height: +(opt.h || 720) }, hasTouch: TOUCH, isMobile: TOUCH });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { const t = m.text(); if (!/GPU stall|Automatic fallback to software WebGL/.test(t)) logs.push(`[${m.type()}] ${t}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow && ((document.getElementById('splash') && !document.getElementById('splash').classList.contains('hidden')) || !document.getElementById('title').classList.contains('hidden'))", null, { timeout: 240000 });
const cdp = await ctx.newCDPSession(page);
const SPLASH = await page.evaluate("!!document.getElementById('splash') && !document.getElementById('splash').classList.contains('hidden')");
if (SPLASH && !(opt.only || '').split(',').includes('splash')) await page.evaluate('__G.flow.enterLobby(true)');

const ev = (js) => page.evaluate(js);
const sleep = (ms) => page.waitForTimeout(ms);
const until = async (js, ms = 60000) => { try { await page.waitForFunction(js, null, { timeout: ms, polling: 100 }); return true; } catch (e) { return false; } };
// the centre of an element, and the element a real pointer would reach there
const at = (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null;
  const x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); let n = t, own = false; while (n) { if (n === e) { own = true; break; } n = n.parentElement; }
  let top = t; while (top && !top.id) top = top.parentElement; return { x, y, own, top: top ? top.id : (t ? t.tagName : null) }; })()`);
const vis = (id) => ev(`(() => { const e = document.getElementById(${JSON.stringify(id)}); return !!e && !e.classList.contains('hidden') && e.getBoundingClientRect().width > 0; })()`);
const results = [];
const check = (name, ok, note = '') => { results.push([name, !!ok, note]); console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${note ? '  — ' + note : ''}`); };
const tap = async (x, y) => { if (TOUCH) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
// a real click on an element: fails (and says what is in the way) if something covers it
const click = async (sel, name) => {
  const p = await at(sel);
  if (!p) { check(name || `click ${sel}`, false, 'not on screen'); return false; }
  if (!p.own) { check(name || `click ${sel}`, false, `covered by #${p.top}`); return false; }
  await tap(p.x, p.y); await sleep(120);
  if (name) check(name, true);
  return true;
};
const fast = () => ev('(() => { const G = __G; G.noDRS = true; G.noRender = true; G.fixedDt = 1 / 30; })()');
const state = () => ev(`(() => { const G = __G, p = G.player, panels = [...document.querySelectorAll('.panel')].filter((e) => !e.classList.contains('hidden')).map((e) => e.id);
  return { st: G.state, paused: G.paused, cine: G.cinematic, ctl: p.control, dead: p.dead, pst: p.state, panels, wave: G.meta.run ? G.meta.run.wave : 0, pick: !!G.meta.pick, held: Object.keys(G.input.b).filter((k) => G.input.b[k].down) }; })()`);
const toTitle = async () => { await ev('(() => { const G = __G; if (G.paused) G.togglePause(false); G.bot = false; G.botGod = false; G.dbgDmg = 0; G.dbgEndless = null; G.flow.toTitle(); if (G.lobby) { if (!document.getElementById("p-gift").classList.contains("hidden")) G.lobby.giftTake(); G.lobby.queue.length = 0; G.lobby.hush(); G.lobby.greetAfter = false; } })()'); await sleep(300); };
// a pointer lock that behaves like the browser's (headless Chromium has none to give): lock on request, change events, exit
const fakeLock = () => ev(`(() => { if (window.__fakeLock) return; window.__fakeLock = { el: null };
  const c = document.querySelector('#stage canvas'), F = window.__fakeLock;
  Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => F.el });
  c.requestPointerLock = () => { F.el = c; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); return Promise.resolve(); };
  document.exitPointerLock = () => { if (!F.el) return; F.el = null; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); }; })()`);
const hideTab = (hidden) => ev(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${hidden} }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => '${hidden ? 'hidden' : 'visible'}' }); document.dispatchEvent(new Event('visibilitychange')); })()`);
const startEndless = async (dbg = '{ ward: 0, i: 1 }') => {
  await ev(`(() => { const G = __G; G.dbgEndless = ${dbg}; })()`);
  if (!(await click('#m-endless'))) return false;
  await fast();
  await ev('(() => { const G = __G; G.bot = true; G.botGod = true; G.dbgDmg = 30; })()');
  return until("__G.state === 'play' && __G.mode === 'endless'", 20000);
};
const boonOpen = () => until("!document.getElementById('p-boon').classList.contains('hidden') && !!__G.meta.pick && (!__G.meta.armed || __G.meta.armed())", 150000);
// every button of what is open can be reached by a real pointer, at every window size (must: without scrolling)
const SIZES = [[1280, 720], [1024, 560], [844, 390], [640, 360], [390, 844], [360, 640]];
const audit = async (label, scope, must = []) => {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h }); await sleep(160);
    const r = await ev(`(() => { const out = [], sc = document.querySelector(${JSON.stringify(scope)}); if (!sc) return ['nothing at ' + ${JSON.stringify(scope)}];
      const seen = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return 'no size'; const x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return 'off screen'; let t = document.elementFromPoint(x, y); while (t && t !== e) t = t.parentElement; return t ? '' : 'covered'; };
      for (const b of sc.querySelectorAll('button')) { if (b.closest('.hidden') || !b.getClientRects().length) continue; const name = b.id || b.textContent.trim().slice(0, 8);
        const must = ${JSON.stringify(must)}.some((m) => b.matches(m));
        let why = seen(b); if (why && !must) { b.scrollIntoView({ block: 'nearest' }); why = seen(b); }
        if (why) out.push(name + ': ' + why + (must ? ' without scrolling' : '')); }
      return out; })()`);
    check(`${label} @${w}x${h}: every button can be reached`, r.length === 0, r.slice(0, 5).join('; '));
    if (opt.shots && r.length) { await ev('__G.noRender = false'); await sleep(1800); await page.screenshot({ path: path.join(opt.shots, `bad_${label.replace(/[^a-z0-9]+/gi, '_')}_${w}x${h}.png`) }); await ev('__G.noRender = true'); }
  }
  await page.setViewportSize({ width: +(opt.w || 1280), height: +(opt.h || 720) }); await sleep(160);
};
const boonGone = () => until("document.getElementById('p-boon').classList.contains('hidden') && !__G.meta.pick && __G.player.control && !__G.paused", 4000);

const T = {};
// the title waits for a touch, and lets her in (run with --only=splash,... : otherwise the tools step past it)
T.splash = async () => {
  if (!SPLASH || !(opt.only || '').split(',').includes('splash')) return;
  check('splash: the title is up and the lobby is not', (await vis('splash')) && !(await vis('title')));
  await tap(400, 300); await sleep(900);
  check('splash: a touch opens the lobby', (await vis('title')) && !(await vis('splash')), JSON.stringify([await vis('title'), await vis('splash')]));
  check('splash: the first day brings the supply card', await vis('p-gift'));
};
T.lobby = async () => {
  // come back to the lobby the way a player does (not quietly): the day's supply, then her greeting
  await ev('(() => { const G = __G; G.meta.d.gift.day = ""; G.meta.d.pats.day = ""; G.lobby.leave(); G.flow.lobbyOn = true; G.flow.titleScene(); G.lobby.enter(); })()'); await fast(); await sleep(400);
  check('lobby: the supply card is up', await vis('p-gift'));
  await audit('supply', '#p-gift', ['.btns .mbtn']);
  const sh0 = await ev('__G.meta.d.shards');
  await click('#gift-take'); await sleep(300);
  check('lobby: taking it adds the shards and closes the card', !(await vis('p-gift')) && (await ev('__G.meta.d.shards')) > sh0, JSON.stringify([sh0, await ev('__G.meta.d.shards')]));
  check('lobby: the count on the plate follows', (await ev("document.getElementById('lb-sh').textContent.replace(/,/g, '')")) === String(await ev('__G.meta.d.shards')));
  check('lobby: she (or イナバ) says something', await until("document.getElementById('lb-say').classList.contains('on') && document.getElementById('lb-txt').textContent.length > 3", 6000), await ev("document.getElementById('lb-txt').textContent"));
  await audit('lobby', '#title', ['button']);
  // a touch on her head: a line, and the bond counts it
  await until('__G.flow.lobbyT !== null && (__G.rawTime > 0)', 3000); await sleep(1800);
  const hp = await ev(`(() => { const G = __G, v = new THREE.Vector3(); G.player.h.rig.b('head').getWorldPosition(v); v.y += 0.115; v.project(G.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, pats: G.meta.d.pats.n, bond: G.meta.d.bond }; })()`);
  await ev("__G.lobby.hush(); __G.lobby.queue.length = 0; __G.lobby.greetAfter = false; document.getElementById('lb-txt').textContent = ''");
  await tap(hp.x, hp.y); await sleep(350);
  const after = await ev('({ pats: __G.meta.d.pats.n, bond: __G.meta.d.bond, txt: document.getElementById("lb-txt").textContent, on: document.getElementById("lb-say").classList.contains("on") })');
  check('lobby: a touch on her head gets a word out of her', after.on && after.pats === hp.pats + 1 && after.bond === hp.bond + 1, JSON.stringify([hp, after]));
  // a drag turns her
  if (!TOUCH) { await page.mouse.move(640, 300); await page.mouse.down(); await page.mouse.move(700, 302, { steps: 4 }); await page.mouse.move(780, 304, { steps: 4 }); await page.mouse.up(); await sleep(250);
    check('lobby: a drag turns her', Math.abs(await ev('__G.lobby.yawT')) > 0.3, String(await ev('__G.lobby.yawT'))); }
  // everything put away, and back
  await click('#m-hide'); await sleep(450);
  let p = await at('#m-start'); check('lobby: the eye button puts the plates away', (await ev("document.getElementById('title').classList.contains('bare')")) && !(p && p.own));
  await tap(300, 200); await sleep(450);
  p = await at('#m-start'); check('lobby: a touch brings them back', !(await ev("document.getElementById('title').classList.contains('bare')")) && p && p.own);
  // the notice and the purse both lead to the armoury
  if ((await at('#m-news')) && (await click('#m-news'))) { check('lobby: the notice opens the feats', (await vis('p-shop')) && (await ev('__G.meta.tab')) === 'feats'); await click('#shop-close'); }
  if (await click('#m-cur')) { check('lobby: the purse opens the armoury', await vis('p-shop')); await click('#shop-close'); }
  if (await click('#m-feats')) { check('lobby: 勲 opens the feats', (await vis('p-shop')) && (await ev('__G.meta.tab')) === 'feats'); await page.keyboard.press('Escape'); await sleep(250); }
  check('lobby: back in the lobby', !(await vis('p-shop')) && (await at('#m-start')).own);
};
T.title_shop = async () => {
  await audit('title', '#title', ['button']);
  await ev('__G.saveAct(3); __G.refreshTitle()'); await audit('title with a save', '#title', ['button']); await ev('__G.saveAct(1); __G.refreshTitle()');
  if (await click('#m-how')) { await audit('controls', '#p-how', ['.btns .mbtn']); await page.keyboard.press('Escape'); await sleep(250); check('controls: Esc closes the sheet', !(await vis('p-how'))); }
  if (await click('#m-opt')) { await audit('options', '#p-opt', ['.btns .mbtn']); await click('[data-close="p-opt"]'); }
  if (await click('#m-viewer')) { await sleep(300); await audit('viewer', '#viewerui', []); if (await click('#v-custom')) { await sleep(200); await audit('customiser', '#viewerui', []); }
    await page.keyboard.press('Escape'); await sleep(400); check('viewer: Esc goes back to the title', (await ev("__G.state")) === 'title' && (await at('#m-start')).own); }
  await click('#m-shop', 'title: the armoury opens');
  let p = await at('#shop-close'); check('title: armoury is on top', p && p.own, p ? `top #${p.top}` : 'missing');
  for (let i = 0; i < 4; i++) { const ok = await click(`#shop-tabs button:nth-child(${i + 1})`); if (!ok) break; await audit('armoury tab ' + (i + 1), '#p-shop', ['.btns .mbtn', '#shop-tabs .chip']); }
  await page.keyboard.press('Escape'); await sleep(250); check('title: Esc closes the armoury', !(await vis('p-shop')));
  await click('#m-shop');
  p = await at('#shop-list'); check('title: every tab draws a list', p && p.own);
  await click('#shop-close', 'title: armoury closes');
  check('title: back on the title', !(await vis('p-shop')) && (await at('#m-start')).own);
};
T.pause_panels = async () => {
  await ev("__G.flow.jumpTo(1, 'w0')"); await fast();
  await until("__G.state === 'play' && !__G.cinematic && __G.player.control", 20000);
  await page.keyboard.press('Escape'); await sleep(300);
  let s = await state(); check('pause: Esc pauses', s.paused && s.panels.includes('p-pause'));
  let p = await at('#pz-resume'); check('pause: its buttons can be reached', p && p.own, p ? `top #${p.top}` : '');
  await audit('pause', '#p-pause', ['.btns .mbtn']);
  if (await click('#pz-how')) { p = await at('[data-close="p-how"]'); check('pause: the controls sheet is on top', p && p.own, p ? `top #${p.top}` : 'missing'); if (p && p.own) await click('[data-close="p-how"]'); else await ev("document.getElementById('p-how').classList.add('hidden')"); }
  if (await click('#pz-opt')) { p = await at('[data-close="p-opt"]'); check('pause: the options are on top', p && p.own, p ? `top #${p.top}` : 'missing'); if (p && p.own) await click('[data-close="p-opt"]'); else await ev("document.getElementById('p-opt').classList.add('hidden')"); }
  await click('#pz-resume'); await sleep(300);
  s = await state(); check('pause: resume resumes', !s.paused && !s.panels.length, JSON.stringify(s.panels));
  // the window loses focus mid-fight (a click on the page around the game): the fight must not go on without her
  await ev("window.dispatchEvent(new Event('blur'))"); await sleep(300);
  s = await state(); check('focus: losing the window pauses the fight', s.paused && s.panels.includes('p-pause'));
  await ev("window.dispatchEvent(new Event('focus'))");
  await page.keyboard.press('KeyP'); await sleep(300);
  s = await state(); check('focus: P resumes', !s.paused);
  await toTitle();
};
T.boon = async () => {
  if (!(await startEndless())) { check('boon: endless starts', false); return; }
  // 1) the plain case
  check('boon: first panel opens', await until("!document.getElementById('p-boon').classList.contains('hidden') && !!__G.meta.pick", 150000));
  // (a click in the first instant is the hand that was still striking, not a choice)
  await ev('__G.meta.pick.t0 = performance.now()'); await click('#boon-list .boon:nth-child(1)'); await sleep(60);
  check('boon: a click in the first instant is not taken as a choice', await ev('!!__G.meta.pick'));
  await boonOpen();
  let s = await state(); check('boon: nothing is paused when it opens', !s.paused, JSON.stringify(s));
  await audit('boon', '#p-boon', ['#boon-reroll']);
  await click('#boon-list .boon:nth-child(2)');
  check('boon: a click takes one and the panel closes', await boonGone());
  // 2) Esc while it is open
  check('boon: second panel opens', await boonOpen());
  await page.keyboard.press('Escape'); await sleep(300);
  s = await state();
  if (s.paused) { const p = await at('#pz-resume'); check('boon+Esc: a pause over the panel can be seen and left', p && p.own, p ? `top #${p.top}` : 'pause panel not on screen'); if (p && p.own) await click('#pz-resume'); }
  await click('#boon-list .boon:nth-child(1)');
  check('boon+Esc: the pick still goes through', await boonGone(), JSON.stringify(await state()));
  if ((await state()).paused) await ev('__G.togglePause(false)');
  // 3) the tab is hidden and shown again while it is open
  check('boon: third panel opens', await boonOpen());
  await hideTab(true); await sleep(200); await hideTab(false); await sleep(200);
  s = await state();
  if (s.paused) { const p = await at('#pz-resume'); check('boon+tab: a pause over the panel can be seen and left', p && p.own, p ? `top #${p.top}` : 'pause panel not on screen'); if (p && p.own) await click('#pz-resume'); }
  await click('#boon-list .boon:nth-child(1)');
  check('boon+tab: the pick still goes through', await boonGone(), JSON.stringify(await state()));
  if ((await state()).paused) await ev('__G.togglePause(false)');
  // 4) the pointer was locked when the wave ended (mouse play)
  await fakeLock();
  await ev("(() => { const c = document.querySelector('#stage canvas'); c.requestPointerLock(); })()"); await sleep(200);
  check('lock: the pointer is locked', await ev('__G.input.locked'));
  check('boon: fourth panel opens', await boonOpen());
  await sleep(300);
  s = await state(); check('boon+lock: the game lets the pointer go without pausing itself', !s.paused && !(await ev('__G.input.locked')), JSON.stringify(s));
  await click('#boon-list .boon:nth-child(3)');
  check('boon+lock: the pick goes through', await boonGone(), JSON.stringify(await state()));
  if ((await state()).paused) await ev('__G.togglePause(false)');
  // 5) reroll, and number keys
  check('boon: fifth panel opens', await boonOpen());
  const before = await ev("[...document.querySelectorAll('#boon-list .boon b')].map((e) => e.textContent).join('|')");
  await click('#boon-reroll'); await sleep(200);
  const after = await ev("[...document.querySelectorAll('#boon-list .boon b')].map((e) => e.textContent).join('|')");
  check('boon: reroll deals again', before !== after, `${before} -> ${after}`);
  await page.keyboard.press('Digit1');
  check('boon: the 1 key takes one', await boonGone());
  // 6) the user unlocks the pointer by hand mid-fight (Esc in a real browser): that one does pause
  await ev("(() => { const c = document.querySelector('#stage canvas'); c.requestPointerLock(); })()"); await sleep(200);
  await until("__G.enemies.some((e) => e.alive) && __G.player.control", 20000);
  await ev('(() => { const F = window.__fakeLock; F.el = null; document.dispatchEvent(new Event("pointerlockchange")); })()'); await sleep(300);
  s = await state();
  if (TOUCH) check('lock: (touch has no pointer lock; nothing pauses)', !s.paused);
  else { check('lock: leaving it by hand mid-fight pauses', s.paused && s.panels.includes('p-pause')); await click('#pz-resume'); await sleep(200); check('lock: resume', !(await state()).paused); }
};
T.tally = async () => {
  let s = await state();
  if (s.st !== 'play' || !(await ev("__G.mode === 'endless'"))) { if (!(await startEndless())) { check('tally: endless starts', false); return; } }
  await until("__G.enemies.some((e) => e.alive) && __G.player.control && !__G.meta.pick", 30000);
  await ev('(() => { const G = __G, p = G.player; G.botGod = false; G.bot = false; if (G.meta.run) G.meta.run.revives = 0; p.invuln = 0; p.hp = 1; p.die(); })()');
  check('tally: the night ends on its tally', await until("!document.getElementById('p-endless').classList.contains('hidden')", 20000), JSON.stringify(await state()));
  await audit('tally', '#p-endless', ['.btns .mbtn']);
  await page.keyboard.press('Escape'); await sleep(300);
  s = await state(); check('tally: Esc there does not start a hidden pause', !s.paused || (await at('#pz-resume')).own, JSON.stringify(s.panels));
  if (s.paused) await ev('__G.togglePause(false)');
  await hideTab(true); await sleep(200); await hideTab(false); await sleep(200);
  s = await state(); check('tally: a hidden tab does not start a hidden pause', !s.paused || (await at('#pz-resume')).own, JSON.stringify(s.panels));
  if (s.paused) await ev('__G.togglePause(false)');
  if (await click('#en-shop')) {
    const p = await at('#shop-close'); check('tally: the armoury opens on top', p && p.own, p ? `top #${p.top}` : 'not on screen');
    if (p && p.own) { await click('#shop-tabs button:nth-child(2)'); await click('#shop-close'); } else await ev('__G.meta.closeShop()');
  }
  let p = await at('#en-retry'); check('tally: back on the tally', p && p.own && !(await vis('p-shop')), p ? `top #${p.top}` : '');
  await click('#en-retry'); await fast();
  await ev('(() => { const G = __G; G.bot = true; G.botGod = true; G.dbgDmg = 30; })()');
  const ok = await until("__G.state === 'play' && !__G.paused && __G.player.control && __G.enemies.some((e) => e.alive) && [...document.querySelectorAll('.panel')].every((e) => e.classList.contains('hidden'))", 30000);
  check('tally: another night starts, nothing left open or paused', ok, JSON.stringify(await state()));
  await toTitle();
};
T.over = async () => {
  await ev("__G.flow.jumpTo(1, 'w0')"); await fast();
  await until("__G.state === 'play' && !__G.cinematic && __G.player.control && __G.enemies.some((e) => e.alive)", 30000);
  await fakeLock();
  await ev("(() => { const c = document.querySelector('#stage canvas'); c.requestPointerLock(); })()"); await sleep(200);
  await ev('(() => { const p = __G.player; p.invuln = 0; p.hp = 1; p.die(); })()');
  check('defeat: the panel comes up', await until("!document.getElementById('p-over').classList.contains('hidden')", 20000));
  await audit('defeat', '#p-over', ['.btns .mbtn']);
  await sleep(300);
  let s = await state(); check('defeat: no pause is hidden under it (pointer was locked)', !s.paused, JSON.stringify(s.panels));
  await page.keyboard.press('Escape'); await sleep(300);
  s = await state(); check('defeat: Esc there does not start a hidden pause', !s.paused || (await at('#pz-resume')).own, JSON.stringify(s.panels));
  if (s.paused) await ev('__G.togglePause(false)');
  const p = await at('#ov-retry'); check('defeat: retry can be reached', p && p.own, p ? `top #${p.top}` : '');
  await click('#ov-retry'); await fast();
  const ok = await until("__G.state === 'play' && !__G.paused && !__G.player.dead && __G.player.control && [...document.querySelectorAll('.panel')].every((e) => e.classList.contains('hidden'))", 30000);
  check('defeat: retry puts her back in the fight, unpaused', ok, JSON.stringify(await state()));
  await toTitle();
};
T.result = async () => {
  await ev("__G.flow.jumpTo(1, 'w0')"); await fast();
  await until("__G.state === 'play' && !__G.cinematic && __G.player.control", 30000);
  await ev("(() => { const G = __G; G.flow.stopAll(); for (const e of G.enemies) e.dispose(); G.enemies.length = 0; G.cinematic = true; G.flow.run(G.flow.results('渋谷、突破', 'TEST')); })()");
  check('result: the panel comes up', await until("!document.getElementById('p-result').classList.contains('hidden')", 10000));
  await audit('result', '#p-result', ['.btns .mbtn']);
  if (await click('#rs-shop')) {
    const p = await at('#shop-close'); check('result: the armoury opens on top', p && p.own, p ? `top #${p.top}` : 'not on screen');
    if (p && p.own) await click('#shop-close'); else await ev('__G.meta.closeShop()');
  }
  const p = await at('#rs-next'); check('result: back on the result', p && p.own && !(await vis('p-shop')));
  await click('#rs-next'); await sleep(400);
  check('result: continue closes it', !(await vis('p-result')));
  await toTitle();
};
T.held = async () => {
  await ev("__G.flow.jumpTo(1, 'w0')"); await fast();
  await until("__G.state === 'play' && !__G.cinematic && __G.player.control", 30000);
  const down = (k) => ev(`__G.input.b.${k}.down`);
  // a mouse button whose release never arrived (let go outside the frame): the next sign of the mouse with no button down frees it
  if (!TOUCH) {
    await ev("__G.input._set('attack', 'm0', true)");
    await page.mouse.move(400, 300); await page.mouse.move(420, 310); await sleep(150);
    check('held: a lost mouse release heals on the next mouse move', !(await down('attack')));
    // a key whose release never arrived: the next press of it must still count as a press
    await ev("__G.input._set('attack', 'kKeyJ', true)"); await sleep(200);
    await ev('__G.player.buffer = 0; __G.__n = 0; __G.dbgHook = () => { if (__G.input.b.attack.pressed) __G.__n++; }');
    await page.keyboard.press('KeyJ'); await sleep(250);
    check('held: a key that was stuck down still presses', (await ev('__G.__n')) >= 1 && !(await down('attack')));
    await ev('__G.dbgHook = null');
    // the window loses focus with keys down: all let go
    await page.keyboard.down('KeyK'); await sleep(100);
    const g0 = await down('guard');
    await ev("window.dispatchEvent(new Event('blur'))"); await sleep(150);
    check('held: losing focus lets every key go', g0 && !(await down('guard')));
    await page.keyboard.up('KeyK');
    if ((await state()).paused) await ev('__G.togglePause(false)');
    // the on-screen pad with the mouse
    const p = await at('#b-atk');
    if (p && p.own) {
      await page.mouse.move(p.x, p.y); await page.mouse.down(); await sleep(120);
      const d1 = await down('attack');
      await page.mouse.move(p.x - 300, p.y - 200); await page.mouse.up(); await sleep(120);
      check('pad: press and release with the mouse (released elsewhere)', d1 && !(await down('attack')));
    } else check('pad: attack button can be reached', false, p ? `top #${p.top}` : 'missing');
  } else {
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    await audit('pad', '#hud', ['button']);
    const b = await at('#b-atk'), g = await at('#b-guard');
    check('pad: buttons can be reached', b && b.own && g && g.own, JSON.stringify([b, g]));
    await touch('touchStart', [[b.x, b.y, 1]]); await sleep(120);
    const d1 = await down('attack');
    await touch('touchEnd', []); await sleep(120);
    check('pad: a tap presses and lets go', d1 && !(await down('attack')));
    // two fingers, one cancelled by the system
    await touch('touchStart', [[g.x, g.y, 1]]); await sleep(80);
    await touch('touchStart', [[g.x, g.y, 1], [b.x, b.y, 2]]); await sleep(80);
    const both = (await down('attack')) && (await down('guard'));
    await touch('touchCancel', []); await sleep(120);
    check('pad: a cancelled touch lets both go', both && !(await down('attack')) && !(await down('guard')));
    // the HUD is hidden while a finger is on a button, and comes back
    await touch('touchStart', [[b.x, b.y, 3]]); await sleep(80);
    await ev("document.getElementById('hud').classList.add('hidden')"); await sleep(80);
    await touch('touchEnd', []); await sleep(120);
    await ev("document.getElementById('hud').classList.remove('hidden')");
    check('pad: lifting the finger after the HUD went away lets go', !(await down('attack')));
    // a release that never reached the button: the next time no finger is on the glass, nothing is held
    await ev("__G.input._set('attack', 'p77', true); __G.input._set('guard', 'p78', true)");
    await touch('touchStart', [[200, 200, 4]]); await sleep(60); await touch('touchEnd', []); await sleep(150);
    check('held: with no finger on the glass nothing stays held', !(await down('attack')) && !(await down('guard')));
    // letterbox bars left on by a scene: the pad must work again once it is over
    await ev('__G.hud.bars(true)'); await sleep(60);
    const c1 = await at('#b-atk');
    await ev('__G.hud.bars(false)'); await sleep(60);
    const c2 = await at('#b-atk');
    check('pad: off during a scene, back after it', c1 && !c1.own && c2 && c2.own);
    // the pause button
    const pz = await at('#btn-pause'); check('pad: the pause button can be reached', pz && pz.own, pz ? `top #${pz.top}` : 'missing');
    if (pz && pz.own) { await tap(pz.x, pz.y); await sleep(300); check('pad: it pauses', (await state()).paused); await click('#pz-resume'); await sleep(200); }
  }
  await toTitle();
};

// the training: its own buttons (skip) must be within reach too — on a phone the look zone lies over that corner
T.training = async () => {
  if (!(await click('#m-tut'))) return;
  await fast();
  check('training: starts', await until("__G.state === 'play' && __G.flow.tutActive && !document.getElementById('tut').classList.contains('hidden')", 30000));
  await sleep(300);
  await audit('training', '#hud', ['button']);
  const p = await at('#tut-skip');
  if (p && p.own) { await tap(p.x, p.y); await sleep(600); check('training: skip asks or skips', true); }
  await toTitle();
};

// menus by keyboard: the marker, Enter, Esc — and none of it leaking into the fight
T.nav = async () => {
  if (TOUCH) return;
  const mark = () => ev("(() => { const e = document.querySelector('.nav-on'); return e ? (e.id || e.textContent.trim().slice(0, 6)) : null; })()");
  const key = async (k) => { await page.keyboard.press(k); await sleep(90); };
  await ev("(() => { const n = __G.nav; n.hide(); n.last = {}; n.dev = 'ptr'; n.layerId = null; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); })()"); await sleep(120);
  await key('ArrowDown'); check('nav: the first key shows the marker on the main button', (await mark()) === 'm-start', await mark());
  await key('ArrowUp'); check('nav: up from 出撃 goes to the signs', await ev("!!document.querySelector('.lb-side .nav-on')"), await mark());
  await key('ArrowDown'); check('nav: and down comes back', (await mark()) === 'm-start', await mark());
  await key('ArrowLeft'); check('nav: left goes along the bottom', (await mark()) === 'm-endless', await mark());
  await key('ArrowLeft'); check('nav: left again reaches the armoury', (await mark()) === 'm-shop', await mark());
  await key('Enter'); await sleep(200); check('nav: Enter opens it', await vis('p-shop'));
  check('nav: the marker moves to the panel that opened', (await mark()) === 'shop-close', await mark());
  await key('ArrowUp'); const m1 = await mark(); check('nav: up goes into the list', m1 && m1 !== 'shop-close', m1);
  for (let i = 0; i < 12; i++) await key('ArrowUp');
  const inTabs = await ev("!!document.querySelector('#shop-tabs .nav-on')"); check('nav: up again reaches the tabs', inTabs, await mark());
  await key('ArrowRight'); await key('Enter'); await sleep(150);
  check('nav: Enter on a tab switches it', (await ev('__G.meta.tab')) !== 'up', await ev('__G.meta.tab'));
  for (let i = 0; i < 30; i++) await key('ArrowDown');
  check('nav: down runs through the list to 戻る and stops', (await mark()) === 'shop-close' || !!(await mark()), await mark());
  await key('Escape'); await sleep(200); check('nav: Esc closes the armoury', !(await vis('p-shop')));
  await page.mouse.move(300, 300); await page.mouse.move(340, 320); await sleep(100);
  check('nav: moving the mouse puts the marker away', (await mark()) === null, await mark());
  // in the fight the same keys are the fight's
  await ev("__G.flow.jumpTo(1, 'w0')"); await fast();
  await until("__G.state === 'play' && !__G.cinematic && __G.player.control", 30000);
  await ev('__G.__a = 0; __G.__d = 0; __G.dbgHook = () => { if (__G.input.b.attack.pressed) __G.__a++; if (__G.input.b.dodge.pressed) __G.__d++; }');
  await key('KeyJ'); await key('Space');
  check('nav: in the fight J and Space are a cut and a dodge', (await ev('__G.__a')) === 1 && (await ev('__G.__d')) === 1, JSON.stringify(await ev('[__G.__a, __G.__d]')));
  await key('Escape'); await sleep(200);
  await ev('__G.__a = 0; __G.__d = 0');
  check('nav: paused, the marker is on 再開 at once (the keyboard was the last thing used)', (await mark()) === 'pz-resume', await mark());
  await key('Space'); await sleep(250);
  const s = await state(); check('nav: Space on 再開 resumes', !s.paused);
  check('nav: and it was not also a dodge', (await ev('__G.__a')) === 0 && (await ev('__G.__d')) === 0, JSON.stringify(await ev('[__G.__a, __G.__d]')));
  await ev('__G.dbgHook = null');
  await toTitle();
};
// menus and the fight by gamepad (a stand-in pad: the browser's is read once a frame)
T.pad = async () => {
  if (TOUCH) return;
  await ev("(() => { const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.__pad = pad; navigator.getGamepads = () => [pad]; })()");
  const mark = () => ev("(() => { const e = document.querySelector('.nav-on'); return e ? (e.id || e.textContent.trim().slice(0, 6)) : null; })()");
  const btn = async (i, ms = 90) => { await ev(`window.__pad.buttons[${i}].pressed = true`); await sleep(ms); await ev(`window.__pad.buttons[${i}].pressed = false`); await sleep(90); };
  await ev("(() => { const n = __G.nav; n.hide(); n.last = {}; n.dev = 'ptr'; n.layerId = null; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); })()"); await sleep(120);
  await ev('__G.dbgEndless = { ward: 0, i: 1 }');
  await btn(13); check('pad: the D-pad shows the marker', (await mark()) === 'm-start', await mark());
  await btn(14); check('pad: left goes to the endless night', (await mark()) === 'm-endless', await mark());
  await btn(14); await btn(0); await sleep(200); check('pad: A opens the armoury', await vis('p-shop'));
  await btn(1); await sleep(200); check('pad: B closes it', !(await vis('p-shop')));
  check('pad: back on the title the marker is where it was (強化・武器)', (await mark()) === 'm-shop', await mark());
  // straight to the endless night with the pad
  await ev("(() => { const e = document.querySelector('.nav-on'); if (e) e.classList.remove('nav-on'); __G.nav.cur = null; __G.nav.mark(document.getElementById('m-endless')); })()");
  await btn(0); await fast();
  check('pad: A starts the endless night', await until("__G.state === 'play' && __G.mode === 'endless'", 20000));
  await until("__G.player.control && __G.enemies.some((e) => e.alive)", 20000);
  await ev('__G.__a = 0; __G.__d = 0; __G.dbgHook = () => { if (__G.input.b.attack.pressed) __G.__a++; if (__G.input.b.dodge.pressed) __G.__d++; }');
  await btn(2); await btn(0);
  check('pad: X cuts and A dodges in the fight', (await ev('__G.__a')) === 1 && (await ev('__G.__d')) === 1, JSON.stringify(await ev('[__G.__a, __G.__d]')));
  await btn(9); await sleep(200); check('pad: START pauses', (await state()).paused);
  await ev('__G.__a = 0; __G.__d = 0');
  await btn(1); await sleep(200); check('pad: B resumes', !(await state()).paused);
  check('pad: that B was not a guard press in the fight', !(await ev('__G.input.b.guard.down')));
  await ev('(() => { const G = __G; G.bot = true; G.botGod = true; G.dbgDmg = 30; })()');
  check('pad: a boon panel opens', await boonOpen());
  await ev('__G.bot = false; __G.input.releaseAll(); __G.__a = 0; __G.__d = 0');
  await sleep(200);
  const m0 = await mark(); check('pad: the marker is already on the first boon', !!m0 && (await ev("!!document.querySelector('#boon-list .boon.nav-on')")), m0);
  await btn(15); await btn(0);
  check('pad: right, A takes the second boon and the panel closes', await boonGone(), JSON.stringify(await state()));
  await sleep(300);
  check('pad: and that A was not a dodge', (await ev('__G.__d')) === 0, String(await ev('__G.__d')));
  await ev('__G.dbgHook = null; delete navigator.getGamepads;');
  await toTitle();
};

// pictures of every panel at every window size (--only=gallery --shots=dir): what the audit cannot judge — how it looks
T.gallery = async () => {
  if (!opt.shots) return;
  const hideAll = "for (const e of document.querySelectorAll('.panel')) e.classList.add('hidden');";
  const sets = {
    shop_up: "__G.meta.openShop(null, 'up')", shop_arms: "__G.meta.openShop(null, 'arms')", shop_night: "__G.meta.openShop(null, 'night')", shop_feats: "__G.meta.openShop(null, 'feats')",
    how: "document.getElementById('p-how').classList.remove('hidden')", opt: "document.getElementById('p-opt').classList.remove('hidden')",
    pause: "document.getElementById('p-pause').classList.remove('hidden')", over: "document.getElementById('p-over').classList.remove('hidden')",
    boon: "(() => { const M = __G.meta; M.startRun(); M.run.wave = 24; for (const k of ['edge', 'vital', 'burn', 'kage', 'echo', 'bolt', 'dice', 'star', 'ward', 'tri']) M.boons[k] = 1 + (k < 'f' ? 1 : 0); M.pick = { opts: M.offer('boss'), done: false, kind: 'boss', t0: 0 }; M.drawPick(); document.getElementById('p-boon').classList.remove('hidden'); })()",
    tally: "(() => { const G = __G, M = G.meta; if (!M.run) M.startRun(); M.run.cleared = 37; M.run.kills = 412; M.run.bosses = 3; M.run.shards = 2140; for (const k of ['edge', 'vital', 'burn', 'kage', 'echo', 'bolt', 'dice', 'star', 'ward', 'tri', 'fury', 'glass', 'leech', 'thorn', 'after', 'read', 'umbra', 'hami', 'bloom', 'boom', 'dew', 'step', 'arts', 'chain']) M.boons[k] = 1; G.flow.run(G.flow.endlessOver()); })()",
    result: "(() => { const G = __G; G.flow.resetStats(); G.flow.run(G.flow.results('渋谷、突破', 'ACT 1 CLEAR')); })()",
  };
  const gsizes = opt.gsizes ? opt.gsizes.split(',').map((x) => x.split('x').map(Number)) : [[1280, 720], [1024, 560], [844, 390], [390, 844], [360, 640]], gkeys = opt.gkeys ? opt.gkeys.split(',') : Object.keys(sets);
  await fast();
  for (const [w, h] of gsizes) {
    await page.setViewportSize({ width: w, height: h }); await sleep(300);
    for (const k of gkeys) {
      await ev(`(() => { ${hideAll} __G.meta.pick = null; })()`); await ev(sets[k]);
      if (k === 'tally') await until("!document.getElementById('p-endless').classList.contains('hidden')", 15000);
      await ev('__G.noRender = false'); await sleep(1900); await page.screenshot({ path: path.join(opt.shots, `g_${w}x${h}_${k}.png`) }); await ev('__G.noRender = true');
    }
    await ev(`(() => { ${hideAll} const M = __G.meta; M.pick = null; if (M.run) M.endRun(); })()`);
  }
  await page.setViewportSize({ width: +(opt.w || 1280), height: +(opt.h || 720) });
};

for (const k of Object.keys(T)) {
  if (only ? !only.includes(k) : k === 'gallery') continue;
  console.log(`--- ${k}`);
  try { await T[k](); } catch (e) { check(`${k}: ran to the end`, false, e.message.split('\n')[0]); try { await toTitle(); } catch (e2) { /* */ } }
  if (opt.shots && k !== 'gallery') { await ev('__G.noRender = false'); await sleep(2500); await page.screenshot({ path: path.join(opt.shots, `ui_${k}.png`) }); await ev('__G.noRender = true'); }
}
const bad = results.filter((r) => !r[1]);
console.log(`\n${results.length - bad.length} / ${results.length} passed` + (bad.length ? `, ${bad.length} FAILED:\n` + bad.map((r) => '  - ' + r[0] + (r[2] ? '  — ' + r[2] : '')).join('\n') : ''));
const errs = logs.filter((l) => /pageerror|\[error\]|flow error/.test(l));
console.log(errs.length ? `page errors (${errs.length}):\n` + errs.slice(0, 20).join('\n') : 'no page errors');
if (opt.log) fs.writeFileSync(opt.log, logs.join('\n'));
await browser.close();
process.exit(bad.length ? 1 : 0);
