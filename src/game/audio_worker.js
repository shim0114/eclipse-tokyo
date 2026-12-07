// Renders sound effects off the main thread. The blade's recipes are physical models and cost up to a tenth of a second each; done here, the game
// never stalls for them. build.mjs puts this file's bundle into the page as text and the engine starts it from a blob; without it (an old browser,
// a page that forbids workers) the engine renders the same effects itself in idle moments.
import { renderSfx } from './audio_sfx.js';

self.onmessage = (e) => {
  const { name, sr, v } = e.data;
  try {
    const x = renderSfx(name, sr, v), chs = (Array.isArray(x) ? x : [x]).map((c) => c.slice());      // (trimmed views of longer buffers: copied tight, then handed over)
    self.postMessage({ name, v, sr, chs }, chs.map((c) => c.buffer));
  } catch (err) { self.postMessage({ name, v, err: String(err) }); }
};
