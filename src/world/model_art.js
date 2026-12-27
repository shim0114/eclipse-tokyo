// 秋葉原 (Alpha) — the faces on the electric town's boards are figures of the game's own make, not drawings of them: four
// invented idols built on the heroine's figure, the ward's knight, and the wanted heroine as the player has dressed her.
// Each is built once, posed, photographed alone on a clear ground (main.js G.modelShot) and let go; the posters set the
// photograph where the drawn girl was (moe_art.js setMoeModels / drawGirl).
import { Heroine } from '../char/heroine.js';
import { PAL_MIKAGE, lookPalette } from '../char/palettes.js';
import { Animator } from '../char/anim.js';
import { heroineClips } from '../char/clips_heroine.js';
import { FACE } from '../char/face_tex.js';
import { duelistById } from '../game/duel_roster.js';
import { MOE_ADS } from './moe_art.js';
import { setUrbanPhoto } from './urban_art.js';

// The shot a poster is laid out for is a face: head and shoulders, cut at the chest. Where the head comes in the picture
// (its middle `headY` down it, the head itself `head` of its height) goes with the picture: moe_art.js sets it by that.
const SHOT = { w: 384, h: 512, fov: 24, dist: 1.25, drop: 0.08, headH: 0.25 };

// ONE FIGURE TO ONE AD. Every illustrated ad of the ward has a character of its own (moe_art.js: her hair, its colours, her
// eyes, what she wears, how she smiles); the figure photographed for an ad is built from that ad's own description, so no
// face stands on two different boards. The ad's drawing stays where no figure is made: the cat-eared ambassador in yellow
// (a figure has no cat ears), the masked lord of the edict, and whatever a slower device has no time for.
const hsl = ([h, s, l]) => { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join(''); };
// which of the six cuts each wears (chosen so that the ones sharing a cut are far apart in colour)
const CUT = { idol: 'twin', vt: 'twin', maid: 'hime', event: 'hime', cos: 'hime', game: 'silk', manga: 'silk', novel: 'silk', drink: 'silk', anime: 'bob', pc: 'bob', ramen: 'bob', vr: 'bob', figure: 'pony', denpa: 'pony', arcade: 'pony', card: 'kiri', karaoke: 'kiri' };
// (the suit of the figure nearest what she wears in the drawing; a few by name, so that no cut of suit is worn by many)
const SUIT = { idol: 2, maid: 8, mage: 9, hoodie: 2, sailor: 2, tech: 9, kimono: 8 }, SUIT_OF = { pc: 2, denpa: 2, vr: 2, anime: 9, manga: 4 };
const EXPR = { open: 'grin', smile: 'smile', cat: 'cat', wink: 'wink', grin: 'grin', calm: 'soft' };
// the order they are made in: the boards a visitor meets first, first (a device short of time stops part way down)
const ORDER = ['tsubaki', 'wanted', 'denpa', 'idol', 'maid', 'game', 'arcade', 'anime', 'card', 'figure', 'pc', 'vt', 'karaoke', 'manga', 'event', 'cos', 'novel', 'drink', 'ramen', 'vr'];
const CAST = {};
MOE_ADS.forEach((ad, k) => {
  const g = ad.girl; if (!g || ad.id === 'hibana' || ad.id === 'edict' || !ORDER.includes(ad.id)) return;
  const yaw = (g.tilt >= 0 ? 1 : -1) * (12 + (k % 3) * 3);
  if (ad.id === 'tsubaki') { CAST[ad.id] = { duel: 'tsubaki', face: 'soft', yaw: 14 }; return; }      // (the ward's keeper: the knight herself)
  if (ad.id === 'wanted') { CAST[ad.id] = { player: true, face: 'battle', yaw: 8, dist: 1.6, drop: 0.0 }; return; }      // (the heroine as the player has dressed her; drawn back, so the notice shows her ears to their tips)
  CAST[ad.id] = { face: EXPR[g.expr] || 'smile', yaw,
    look: { outfit: 'frame', hair: CUT[ad.id] || 'silk', hairCol: hsl(g.hair.c), tipCol: hsl(g.hair.tip || g.hair.c), eyeCol: hsl(g.eye.c), suitStyle: SUIT_OF[ad.id] ?? SUIT[g.fit] ?? 2, suitCol: hsl(g.c1), subCol: hsl(g.c2), accCol: hsl(g.hair.tip || g.c2), ears: false } };
});

// ---- the studio: one figure, posed and lit for one picture (the boards of 秋葉原 below; the key visuals of 渋谷's great
// screens — urban_art.js). spec: { look | duel | player, face, clip, at (seconds into the clip), blade (her sword drawn),
// unarmed (no hilt in her hand), yaw, pitch, dist, fov, w, h, aim ('head': the camera looks `drop` below the middle of her
// head; a number: that height above her feet), tx (sideways), light (see G.modelShot) }. The picture comes back with where her head is in it.
export function studioShot(G, spec) {
  let h = null;
  try {
    const d = spec.duel ? duelistById(spec.duel) : null, look = d ? d.look : spec.player ? Object.assign({}, G.look, spec.player === true ? { ears: true } : spec.player) : spec.look;
    h = new Heroine(G.scene, d ? lookPalette(look, PAL_MIKAGE) : lookPalette(look), { look, isAdModel: !spec.player, costume: d?.costume, portrait: d?.portrait, weapon: 'katana', lite: spec.lite !== false, faceRes: spec.faceRes || 256 });
    h.group.position.set(0, 0, 0); h.bladeTarget = spec.blade ? 1 : 0; h.bladeOn = spec.blade ? 1 : 0;
    if (spec.unarmed && h.sword) h.sword.group.visible = false;      // (a model, a singer: no hilt in her hand)
    const anim = new Animator(h, heroineClips()); anim.play(spec.clip || 'stand', { blend: 0 });
    h.setExpression(FACE[spec.face] ?? FACE.smile);
    const steps = Math.max(14, Math.round((spec.at || 0) * 30)), dt = spec.at ? spec.at / steps : 1 / 24;
    for (let i = 0; i < steps; i++) { anim.update(dt); h.update(dt, 0); }      // (the pose is reached; her hair and cloth come to rest, or trail)
    const head = new THREE.Vector3(); h.group.updateMatrixWorld(true); h.rig.b('head').getWorldPosition(head);
    const W = spec.w || SHOT.w, H = spec.h || SHOT.h, fov = spec.fov || SHOT.fov, dist = spec.dist || SHOT.dist, drop = spec.drop ?? SHOT.drop, span = 2 * dist * Math.tan(fov * Math.PI / 360);
    const ty = typeof spec.aim === 'number' ? spec.aim : head.y + 0.085 - drop;
    const cv = G.modelShot(h, { w: W, h: H, fov, dist, yaw: spec.yaw, pitch: spec.pitch, ty, tx: spec.tx, light: spec.light });
    cv.headY = 0.5 - (head.y + 0.085 - ty) / span; cv.head = SHOT.headH / span;
    return cv;
  } catch (e) { console.warn('[studio] shot failed', e); return null; }
  finally { if (h) { try { h.dispose(); } catch (e) { /* already gone */ } } }
}

// ---- 渋谷's key visuals: four figures photographed for the boards of the crossing (urban_art.js) — the model of a fashion
// house, the sword-bearer of a drama, a singer, and one face for a board about eyes. None is the heroine, nor any knight.
// They are made one at a time once the street stands (main.js asks while the title or the lobby is up), the boards that
// are seen first, first; a slow device makes none, and its boards keep their drawings.
const LK = (st, hair, hc, tc, ec, sc, sub, acc) => ({ outfit: 'frame', hair, hairCol: hc, tipCol: tc, eyeCol: ec, suitStyle: st, suitCol: sc, subCol: sub, accCol: acc, ears: false });
const KV = {
  yoi: { look: LK(5, 'silk', '#e4e6ee', '#b9c0dc', '#6f8fd8', '#15151a', '#2a2a30', '#c9c9d2'), clip: 'stand', face: 'half', unarmed: true, yaw: -36, pitch: -0.11, dist: 2.35, aim: 1.2, fov: 30, w: 640, h: 960, faceRes: 512 },
  yami: { look: LK(2, 'pony', '#121218', '#e5132b', '#ff5a4a', '#0e0e12', '#e5132b', '#e5132b'), clip: 'cutin', at: 0.5, blade: true, face: 'battle', yaw: 10, dist: 3.0, aim: 1.3, fov: 28, w: 640, h: 960, faceRes: 512,
    light: { dir: [0.2, 0.5, 0.84], col: [0.96, 0.92, 0.94], shade: [0.34, 0.22, 0.36], rim: [1.7, 0.25, 0.22], rim2: [1.4, 0.2, 0.26] } },
  signal: { look: LK(5, 'twin', '#ff6fae', '#ffd0e6', '#3fd0e0', '#16161c', '#ff6fae', '#ffe14a'), clip: 'preen', at: 0.8, face: 'wink', unarmed: true, yaw: -16, dist: 1.42, aim: 1.47, fov: 28, w: 640, h: 800, faceRes: 512 },
  beauty: { look: LK(4, 'hime', '#17141d', '#2c2638', '#f0c060', '#e8e2d6', '#3a2620', '#d8b060'), clip: 'stand', face: 'half', unarmed: true, yaw: -14, dist: 0.62, drop: 0.02, fov: 24, w: 640, h: 640, faceRes: 1024, lite: false },
};
const KV_ORDER = ['yoi', 'yami', 'signal', 'beauty'], KVP = {}, KV_FAILED = {};
export const keyVisualsLeft = (G) => (!G.modelShot || G.qname === 'low' ? 0 : KV_ORDER.filter((k) => !KVP[k] && !KV_FAILED[k]).length);
// One photograph more: its key (the stage paints the boards that use it again), or '' when none is left to take.
export function keyVisualStep(G) {
  if (!G.modelShot || G.qname === 'low') return '';
  for (const k of KV_ORDER) {
    if (KVP[k] || KV_FAILED[k]) continue;
    const t0 = performance.now(), sp = Object.assign({}, KV[k]);
    if (G.qname === 'mid') { sp.w = Math.round(sp.w * 0.75); sp.h = Math.round(sp.h * 0.75); sp.faceRes = Math.min(512, sp.faceRes); sp.lite = true; }      // (a phone: smaller pictures off the coarser sculpt)
    const cv = studioShot(G, sp); if (cv) { KVP[k] = cv; setUrbanPhoto(k, cv); } else KV_FAILED[k] = true;
    if (G.dbgArt) console.log(`[key visual] ${k} ${(performance.now() - t0) | 0}ms`);
    return k;
  }
  return '';
}

let ART = null, artKey = '';
const FAILED = {};
function photograph(G, id) {
  const c = CAST[id]; let h = null; const T = [performance.now()], lap = () => T.push(performance.now());
  try {
    const d = c.duel ? duelistById(c.duel) : null, look = d ? d.look : c.player ? Object.assign({}, G.look, { ears: true }) : c.look;
    // (the coarser sculpt: a board is seen from across a street)
    h = new Heroine(G.scene, d ? lookPalette(look, PAL_MIKAGE) : lookPalette(look), { look, isAdModel: !c.player, costume: d?.costume, portrait: d?.portrait, weapon: 'katana', lite: true, faceRes: 256 });
    lap(); h.group.position.set(0, 0, 0); h.bladeTarget = 0; h.bladeOn = 0;
    const anim = new Animator(h, heroineClips()); anim.play('stand', { blend: 0 });
    h.setExpression(FACE[c.face] ?? FACE.smile);
    for (let i = 0; i < 14; i++) { anim.update(1 / 24); h.update(1 / 24, 0); }      // (her hair comes to rest)
    lap(); const head = new THREE.Vector3(); h.group.updateMatrixWorld(true); h.rig.b('head').getWorldPosition(head);
    const dist = c.dist || SHOT.dist, drop = c.drop ?? SHOT.drop, span = 2 * dist * Math.tan(SHOT.fov * Math.PI / 360);
    const cv = G.modelShot(h, { w: SHOT.w, h: SHOT.h, fov: SHOT.fov, dist, yaw: c.yaw, ty: head.y + 0.085 - drop });
    lap(); cv.headY = 0.5 - drop / span; cv.head = SHOT.headH / span;
    if (G.dbgArt) console.log(`[model art] ${id}: build ${(T[1] - T[0]) | 0} settle ${(T[2] - T[1]) | 0} shot ${(T[3] - T[2]) | 0}`);
    // the photograph ends at the chest: it is let fade there, so a poster that shows its lower edge shows no cut
    const x = cv.getContext('2d'), g = x.createLinearGradient(0, SHOT.h * 0.84, 0, SHOT.h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, SHOT.h * 0.84, SHOT.w, SHOT.h * 0.16); x.globalCompositeOperation = 'source-over';
    return cv;
  } catch (e) { console.warn('[model art] ' + id + ' failed', e); FAILED[id] = true; return null; }
  finally { if (h) { try { h.dispose(); } catch (e) { /* already gone */ } } }
}
// One figure more, if any is still to be photographed (true: there was one). The road calls this a figure at a time while
// a result card is up (flow.js), so that the ward's loading screen has little left to do; ensureModelArt does what is left.
export function modelArtStep(G) {
  // (low quality: the boards keep their drawings — six figures built for a loading screen is a lot to ask of that device)
  if (!G.modelShot || G.qname === 'low' || G.state !== 'play' && G.state !== 'title') return false;
  const key = JSON.stringify(G.look || {}); ART = ART || {};
  const n = G.qname === 'high' ? ORDER.length : 10;      // (the middle quality makes the first ten; the rest keep their drawings)
  for (let i = 0; i < n; i++) {
    const id = ORDER[i]; if (!CAST[id] || FAILED[id] || (ART[id] && (id !== 'wanted' || artKey === key))) continue;      // (only the wanted notice changes with what the player wears)
    const cv = photograph(G, id); if (cv) ART[id] = cv; if (id === 'wanted') artKey = key;
    return true;
  }
  return false;
}
export const modelArtCount = () => (ART ? Object.keys(ART).length : 0);
export function ensureModelArt(G) {
  if (!G.modelShot || G.qname === 'low') return null;
  const t0 = performance.now(); let n = 0; while (n < 40 && modelArtStep(G)) n++;
  if (n) console.log(`[model art] ${n} figures ${(performance.now() - t0) | 0}ms`);
  return ART;
}
